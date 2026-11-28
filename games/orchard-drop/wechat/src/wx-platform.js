/**
 * 果园落果 — 微信小游戏原生平台适配层（零 DOM 依赖）
 * --------------------------------------------------------------------------
 * - 屏幕安全区 & 右上角微信胶囊按钮避让计算
 * - 激励视频广告单例（wx.createRewardedVideoAd，严格校验 isEnded 才发奖）
 * - 插屏广告单例（wx.createInterstitialAd，内置防打扰冷却）
 * - 微信好友转发分享（wx.shareAppMessage + onShow 返回检测）
 * - 生命周期暂停静音（wx.onHide / wx.onShow）、触觉微震、本地持久化存储
 */

const CONFIG = require('../config');

class WxPlatform {
  constructor(callbacks = {}) {
    this.onPause = callbacks.onPause || (() => {});
    this.onResume = callbacks.onResume || (() => {});
    this.onMute = callbacks.onMute || (() => {});
    this.onUnmute = callbacks.onUnmute || (() => {});

    this.rewardedAd = null;
    this.interstitialAd = null;
    this._rewardResolver = null;
    this._lastInterstitialAt = 0;

    // 分享返回检测（微信已移除 shareAppMessage 回调，合规做法是 onShow 返回发放）
    this._pendingShare = null;

    this._initSystemInfo();
    this._initLifecycleAndShare();
    this._initAds();
  }

  _initSystemInfo() {
    const winInfo =
      typeof wx !== 'undefined' && typeof wx.getWindowInfo === 'function'
        ? wx.getWindowInfo()
        : typeof wx !== 'undefined' && typeof wx.getSystemInfoSync === 'function'
          ? wx.getSystemInfoSync()
          : { windowWidth: 390, windowHeight: 844, pixelRatio: 2, statusBarHeight: 44 };

    this.width = winInfo.windowWidth || 390;
    this.height = winInfo.windowHeight || 844;
    this.dpr = Math.min(2.5, winInfo.pixelRatio || 2);
    this.statusBarHeight = winInfo.statusBarHeight || 24;
    this.safeAreaBottom =
      winInfo.safeArea && winInfo.safeArea.bottom
        ? Math.max(0, this.height - winInfo.safeArea.bottom)
        : 12;

    let menuRect = null;
    try {
      if (typeof wx !== 'undefined' && typeof wx.getMenuButtonBoundingClientRect === 'function') {
        menuRect = wx.getMenuButtonBoundingClientRect();
      }
    } catch {}

    this.menuRect =
      menuRect && menuRect.width > 0
        ? menuRect
        : {
            top: this.statusBarHeight + 4,
            bottom: this.statusBarHeight + 36,
            left: this.width - 96,
            right: this.width - 10,
            width: 86,
            height: 32,
          };
  }

  createMainCanvas() {
    const canvas = wx.createCanvas();
    canvas.width = Math.round(this.width * this.dpr);
    canvas.height = Math.round(this.height * this.dpr);
    return canvas;
  }

  createOffscreenCanvas(w, h) {
    const c = wx.createCanvas();
    c.width = w;
    c.height = h;
    return c;
  }

  _initLifecycleAndShare() {
    if (typeof wx === 'undefined') return;

    // 开启右上角菜单「转发给朋友 / 分享到朋友圈」
    try {
      wx.showShareMenu({
        withShareTicket: false,
        menus: ['shareAppMessage', 'shareTimeline'],
      });
    } catch {}

    try {
      if (typeof wx.onShareAppMessage === 'function') {
        wx.onShareAppMessage(() => ({
          title: CONFIG.share.defaultTitle,
          imageUrl: CONFIG.share.imageUrl || undefined,
        }));
      }
      if (typeof wx.onShareTimeline === 'function') {
        wx.onShareTimeline(() => ({
          title: CONFIG.share.defaultTitle,
          imageUrl: CONFIG.share.imageUrl || undefined,
        }));
      }
    } catch {}

    try {
      if (typeof wx.onHide === 'function') {
        wx.onHide(() => {
          this.onPause();
          this.onMute();
        });
      }
      if (typeof wx.onShow === 'function') {
        wx.onShow(() => {
          this.onUnmute();
          this.onResume();
          if (this._pendingShare) {
            const pending = this._pendingShare;
            this._pendingShare = null;
            const elapsed = Date.now() - pending.startedAt;
            // 微信规范：返回即给与友好反馈（防止瞬间取消误触，需切出至少 1.2 秒）
            pending.resolve({ shared: elapsed >= 1200, elapsed });
          }
        });
      }
    } catch {}
  }

  _initAds() {
    if (typeof wx === 'undefined') return;
    const { rewardedAdUnitId, interstitialAdUnitId } = CONFIG.ads;

    if (rewardedAdUnitId && typeof wx.createRewardedVideoAd === 'function') {
      try {
        const ad = wx.createRewardedVideoAd({ adUnitId: rewardedAdUnitId });
        ad.onError((err) => {
          console.warn('[WxPlatform] RewardedAd error:', err);
        });
        // 单例仅绑定一次 onClose，杜绝重复回调发奖 Bug
        ad.onClose((res) => {
          this.onUnmute();
          this.onResume();
          const rewarded = Boolean((res && res.isEnded) || res === undefined);
          if (this._rewardResolver) {
            const done = this._rewardResolver;
            this._rewardResolver = null;
            done({ rewarded, reason: rewarded ? 'completed' : 'cancelled' });
          }
        });
        this.rewardedAd = ad;
      } catch (e) {
        console.warn('[WxPlatform] createRewardedVideoAd failed:', e);
      }
    }

    if (interstitialAdUnitId && typeof wx.createInterstitialAd === 'function') {
      try {
        const iad = wx.createInterstitialAd({ adUnitId: interstitialAdUnitId });
        iad.onError((err) => {
          console.warn('[WxPlatform] InterstitialAd error:', err);
        });
        iad.onClose(() => {
          this.onUnmute();
          this.onResume();
        });
        this.interstitialAd = iad;
      } catch (e) {
        console.warn('[WxPlatform] createInterstitialAd failed:', e);
      }
    }
  }

  /**
   * 当前是否已配置真实激励视频广告位（或开启本地开发者模拟）
   */
  isRewardedAdEnabled() {
    return Boolean(this.rewardedAd || CONFIG.ads.devSimulateAds);
  }

  /**
   * 展示激励视频广告（严格遵守微信流量主规范：仅看完完整视频 isEnded=true 才发奖）
   */
  showRewardedAd(label = '奖励') {
    if (this.rewardedAd) {
      return new Promise((resolve) => {
        this._rewardResolver = resolve;
        this.onPause();
        this.onMute();
        this.rewardedAd
          .show()
          .catch(() =>
            this.rewardedAd
              .load()
              .then(() => this.rewardedAd.show())
              .catch(() => {
                this.onUnmute();
                this.onResume();
                if (this._rewardResolver) {
                  const done = this._rewardResolver;
                  this._rewardResolver = null;
                  done({ rewarded: false, reason: 'load_failed' });
                }
              })
          );
      });
    }

    // 仅当开发者主动将 config.js 的 devSimulateAds 设为 true 时用于本地自测
    if (CONFIG.ads.devSimulateAds) {
      return new Promise((resolve) => {
        this.onPause();
        this.onMute();
        if (typeof wx !== 'undefined' && typeof wx.showModal === 'function') {
          wx.showModal({
            title: '激励视频自测模式',
            content: `模拟播放激励视频获取「${label}」？（正式提审前请把 config.js 中 devSimulateAds 改回 false）`,
            confirmText: '看完发奖',
            cancelText: '中途关闭',
            success: (r) => {
              this.onUnmute();
              this.onResume();
              resolve({ rewarded: Boolean(r.confirm), simulated: true });
            },
            fail: () => {
              this.onUnmute();
              this.onResume();
              resolve({ rewarded: false, simulated: true });
            },
          });
        } else {
          setTimeout(() => {
            this.onUnmute();
            this.onResume();
            resolve({ rewarded: true, simulated: true });
          }, 800);
        }
      });
    }

    return Promise.resolve({ rewarded: false, reason: 'not_configured' });
  }

  /**
   * 展示插屏广告（过关 / 重开自然间歇，带冷却时间）
   */
  showInterstitialAd() {
    if (!this.interstitialAd) return Promise.resolve({ shown: false });
    const now = Date.now();
    if (now - this._lastInterstitialAt < (CONFIG.ads.interstitialCooldownMs || 70000)) {
      return Promise.resolve({ shown: false, reason: 'cooldown' });
    }
    this._lastInterstitialAt = now;

    this.onPause();
    this.onMute();
    return this.interstitialAd
      .show()
      .then(() => ({ shown: true }))
      .catch(() => {
        this.onUnmute();
        this.onResume();
        return { shown: false };
      });
  }

  /**
   * 调起微信好友分享
   */
  shareToFriend({ level = 1, score = 0 } = {}) {
    const title =
      score > 0
        ? CONFIG.share.scoreTitleTemplate
            .replace('{level}', String(level))
            .replace('{score}', score.toLocaleString())
        : CONFIG.share.defaultTitle;

    if (typeof wx === 'undefined' || typeof wx.shareAppMessage !== 'function') {
      return Promise.resolve({ shared: true });
    }

    return new Promise((resolve) => {
      this._pendingShare = { startedAt: Date.now(), resolve };
      try {
        wx.shareAppMessage({
          title,
          imageUrl: CONFIG.share.imageUrl || undefined,
        });
      } catch {
        this._pendingShare = null;
        resolve({ shared: false });
      }
      // 开发者工具模拟器不触发 onHide/onShow 时的安全兜底（3 秒后自动完成）
      setTimeout(() => {
        if (this._pendingShare && this._pendingShare.resolve === resolve) {
          this._pendingShare = null;
          resolve({ shared: true, simulatorFallback: true });
        }
      }, 3200);
    });
  }

  vibrateShort(type = 'light') {
    try {
      if (typeof wx !== 'undefined' && typeof wx.vibrateShort === 'function') {
        wx.vibrateShort({ type });
      }
    } catch {}
  }

  loadData(key, fallback) {
    try {
      if (typeof wx !== 'undefined' && typeof wx.getStorageSync === 'function') {
        const v = wx.getStorageSync(key);
        if (v !== '' && v !== undefined && v !== null) return v;
      }
    } catch {}
    return fallback;
  }

  saveData(key, value) {
    try {
      if (typeof wx !== 'undefined' && typeof wx.setStorageSync === 'function') {
        wx.setStorageSync(key, value);
      }
    } catch {}
  }

  /**
   * 将最高分、关卡与本局游戏用时同步到微信云端托管数据（供好友排行榜使用）
   */
  submitCloudRank({ score = 0, level = 1, durationSec = 0 } = {}) {
    if (score <= 0 || typeof wx === 'undefined' || typeof wx.setUserCloudStorage !== 'function') return;
    try {
      const payload = JSON.stringify({
        wxgame: {
          score: Math.round(score),
          update_time: Math.floor(Date.now() / 1000),
        },
        level,
        durationSec: Math.round(durationSec),
      });
      wx.setUserCloudStorage({
        KVDataList: [{ key: 'orchard_rank', value: payload }],
      });
    } catch {}
  }

  /**
   * 通知开放数据域刷新好友排行榜并返回 sharedCanvas（仅真机/开发者工具有效）
   */
  openFriendRank(width, height) {
    try {
      if (typeof wx !== 'undefined' && typeof wx.getOpenDataContext === 'function') {
        const ctx = wx.getOpenDataContext();
        if (ctx && typeof ctx.postMessage === 'function') {
          ctx.postMessage({ type: 'show_friends', width, height });
          return ctx.canvas || null;
        }
      }
    } catch {}
    return null;
  }

  getSharedCanvas() {
    try {
      if (typeof wx !== 'undefined' && typeof wx.getOpenDataContext === 'function') {
        const ctx = wx.getOpenDataContext();
        return (ctx && ctx.canvas) || null;
      }
    } catch {}
    return null;
  }
}

module.exports = { WxPlatform };
