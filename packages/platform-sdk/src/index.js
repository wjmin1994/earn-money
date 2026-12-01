/**
 * Unified Platform SDK Adapter
 * ----------------------------
 * One clean API for all web game portals & mini-game runtimes:
 * - standalone (Cloudflare Pages / GitHub Pages / local preview)
 * - itch (itch.io HTML5 embed)
 * - crazygames (CrazyGames HTML5 SDK v3)
 * - gamedistribution (Azerion GameDistribution HTML5 SDK)
 * - gamepix (GamePix HTML5 SDK)
 * - wechat (WeChat Mini Game stub for future port)
 */

export class PlatformSDK {
  constructor(options = {}) {
    this.platform = (
      options.platform ||
      (typeof window !== 'undefined' && window.__GAME_PLATFORM__) ||
      'standalone'
    ).toLowerCase();

    this.gdGameId = options.gdGameId || (typeof window !== 'undefined' && window.__GD_GAME_ID__) || '';
    this.onPause = options.onPause || (() => {});
    this.onResume = options.onResume || (() => {});
    this.onMute = options.onMute || (() => {});
    this.onUnmute = options.onUnmute || (() => {});

    this.initialized = false;
    this.adActive = false;
    this.adsBlocked = false;
    this.adsDisabled = false;
    this.lastMidgameAt = 0;
    this.midgameCooldownMs = options.midgameCooldownMs ?? 90000;
    this._gdRewardResolve = null;
    this._gdAdResolve = null;
  }

  async init() {
    if (this.initialized) return;
    this.initialized = true;

    this._installScrollGuards();

    if (this.platform === 'crazygames') {
      await this._initCrazyGames();
    } else if (this.platform === 'gamedistribution') {
      this._initGameDistribution();
    }
  }

  /**
   * Required by CrazyGames & most iframe portals: prevent page scroll on Space / Arrow keys / Wheel.
   */
  _installScrollGuards() {
    if (typeof window === 'undefined') return;
    window.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
      },
      { passive: false }
    );
    window.addEventListener(
      'keydown',
      (e) => {
        if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', ' '].includes(e.key)) {
          e.preventDefault();
        }
      },
      { passive: false }
    );
  }

  async _initCrazyGames() {
    try {
      const sdk = window.CrazyGames?.SDK;
      if (!sdk) {
        this.adsDisabled = true;
        return;
      }
      if (typeof sdk.init === 'function') {
        await sdk.init();
      }
      if (sdk.environment === 'disabled') {
        this.adsDisabled = true;
      }
      if (typeof sdk.ad?.hasAdblock === 'function') {
        try {
          this.adsBlocked = Boolean(await sdk.ad.hasAdblock());
        } catch {
          // Ignore adblock probe errors
        }
      }
      if (sdk.game?.settings?.muteAudio) {
        this.onMute();
      }
      sdk.game?.addSettingsChangeListener?.((settings) => {
        if (settings.muteAudio) this.onMute();
        else this.onUnmute();
      });
    } catch {
      this.adsDisabled = true;
    }
  }

  isRewardedAdAvailable() {
    if (this.platform === 'crazygames') {
      return this._isCrazyGamesReady() && !this.adsBlocked && !this.adsDisabled;
    }
    return true;
  }

  _initGameDistribution() {
    // GD_OPTIONS is injected into index.html before main.min.js loads; attach runtime listener
    window.__GD_EVENT_BRIDGE__ = (eventName) => {
      if (eventName === 'SDK_GAME_PAUSE') {
        this.adActive = true;
        this.onPause();
        this.onMute();
      } else if (eventName === 'SDK_GAME_START') {
        this.adActive = false;
        this.onUnmute();
        this.onResume();
        if (this._gdAdResolve) {
          const fn = this._gdAdResolve;
          this._gdAdResolve = null;
          fn({ shown: true });
        }
        if (this._gdRewardResolve) {
          const fn = this._gdRewardResolve;
          this._gdRewardResolve = null;
          fn({ rewarded: false });
        }
      } else if (eventName === 'SDK_REWARDED_WATCH_COMPLETE') {
        if (this._gdRewardResolve) {
          const fn = this._gdRewardResolve;
          this._gdRewardResolve = null;
          fn({ rewarded: true });
        }
      }
    };
    try {
      window.gdsdk?.preloadAd?.('rewarded');
    } catch {
      // Ignore preload errors
    }
  }

  _isCrazyGamesReady() {
    try {
      const env = window.CrazyGames?.SDK?.environment;
      return Boolean(window.CrazyGames?.SDK) && env !== 'disabled';
    } catch {
      return false;
    }
  }

  gameplayStart() {
    try {
      if (this.platform === 'crazygames' && this._isCrazyGamesReady()) {
        window.CrazyGames.SDK.game.gameplayStart();
      }
    } catch {}
  }

  gameplayStop() {
    try {
      if (this.platform === 'crazygames' && this._isCrazyGamesReady()) {
        window.CrazyGames.SDK.game.gameplayStop();
      }
    } catch {}
  }

  happytime() {
    try {
      if (this.platform === 'crazygames' && this._isCrazyGamesReady()) {
        window.CrazyGames.SDK.game.happytime();
      }
    } catch {}
  }

  /**
   * Show an interstitial / midgame ad (respects cooldown to keep UX pleasant).
   */
  async showMidgameAd() {
    const now = Date.now();
    if (now - this.lastMidgameAt < this.midgameCooldownMs) {
      return { shown: false, reason: 'cooldown' };
    }
    this.lastMidgameAt = now;

    if (this.platform === 'crazygames' && this._isCrazyGamesReady()) {
      return new Promise((resolve) => {
        try {
          window.CrazyGames.SDK.ad.requestAd('midgame', {
            adStarted: () => {
              this.adActive = true;
              this.onPause();
              this.onMute();
            },
            adFinished: () => {
              this.adActive = false;
              this.onUnmute();
              this.onResume();
              resolve({ shown: true });
            },
            adError: () => {
              this.adActive = false;
              this.onUnmute();
              this.onResume();
              resolve({ shown: false });
            },
          });
        } catch {
          resolve({ shown: false });
        }
      });
    }

    if (this.platform === 'gamedistribution' && typeof window.gdsdk?.showAd === 'function') {
      return new Promise((resolve) => {
        this._gdAdResolve = resolve;
        try {
          window.gdsdk.showAd();
        } catch {
          this._gdAdResolve = null;
          resolve({ shown: false });
        }
      });
    }

    return { shown: false, reason: 'no_ad_network' };
  }

  /**
   * Show a rewarded video ad.
   * On standalone/itch preview mode, simulates a short 1.5s bonus recharge so players can still enjoy power-ups.
   */
  async showRewardedAd(label = 'Bonus') {
    if (this.platform === 'crazygames' && this._isCrazyGamesReady()) {
      return new Promise((resolve) => {
        try {
          window.CrazyGames.SDK.ad.requestAd('rewarded', {
            adStarted: () => {
              this.adActive = true;
              this.onPause();
              this.onMute();
            },
            adFinished: () => {
              this.adActive = false;
              this.onUnmute();
              this.onResume();
              resolve({ rewarded: true });
            },
            adError: (err) => {
              this.adActive = false;
              this.onUnmute();
              this.onResume();
              const code = typeof err === 'string' ? err : err?.code || '';
              if (code === 'adblock' || code === 'disabled') {
                this.adsBlocked = true;
              }
              resolve({ rewarded: false, reason: code || 'error' });
            },
          });
        } catch {
          resolve({ rewarded: false });
        }
      });
    }

    if (this.platform === 'gamedistribution' && typeof window.gdsdk?.showAd === 'function') {
      return new Promise((resolve) => {
        this._gdRewardResolve = resolve;
        try {
          window.gdsdk.showAd('rewarded');
          setTimeout(() => {
            try {
              window.gdsdk?.preloadAd?.('rewarded');
            } catch {}
          }, 2000);
        } catch {
          this._gdRewardResolve = null;
          resolve({ rewarded: false });
        }
      });
    }

    if (this.platform === 'wechat' && typeof window.wx?.createRewardedVideoAd === 'function') {
      // Ready-to-wire WeChat Mini Game rewarded video hook
      return { rewarded: true, simulated: true };
    }

    // Standalone / itch.io fallback: friendly mini cooldown animation (no fake ad spam)
    this.adActive = true;
    this.onPause();
    await this._showStandaloneBonusOverlay(label);
    this.adActive = false;
    this.onResume();
    return { rewarded: true, simulated: true };
  }

  _showStandaloneBonusOverlay(label) {
    return new Promise((resolve) => {
      if (typeof document === 'undefined') {
        resolve();
        return;
      }
      const overlay = document.createElement('div');
      overlay.className = 'sdk-bonus-overlay';
      overlay.innerHTML = `
        <div class="sdk-bonus-card">
          <div class="sdk-bonus-tag">REWARDED AD SLOT</div>
          <div class="sdk-bonus-title">Charging ${label}…</div>
          <div class="sdk-bonus-sub">On CrazyGames / GameDistribution, a short sponsor video plays here.</div>
          <div class="sdk-bonus-bar"><div class="sdk-bonus-fill"></div></div>
        </div>
      `;
      document.body.appendChild(overlay);
      requestAnimationFrame(() => {
        const fill = overlay.querySelector('.sdk-bonus-fill');
        if (fill) fill.style.width = '100%';
      });
      setTimeout(() => {
        overlay.remove();
        resolve();
      }, 1250);
    });
  }

  /**
   * Cross-platform viral share helper (grants +1 Extra Chance on completion).
   * Supports WeChat Mini Game, CrazyGames inviteLink, native Web Share API, and clipboard fallback.
   */
  async shareGame({ title = 'Orchard Drop', score = 0, bestScore = 0, fallbackUrl = 'https://wjmin1994.github.io/earn-money/' } = {}) {
    let shareUrl = fallbackUrl;
    try {
      if (this.platform === 'crazygames' && this._isCrazyGamesReady() && window.CrazyGames?.SDK?.game?.inviteLink) {
        const link = window.CrazyGames.SDK.game.inviteLink({ ref: 'share', best: String(bestScore) });
        if (link) shareUrl = link;
      } else if (typeof window !== 'undefined' && /^https?:\/\//i.test(window.location?.href || '')) {
        shareUrl = window.location.href.split('#')[0];
      }
    } catch {}

    const headline =
      score > 0
        ? `🍉 I scored ${score.toLocaleString()} in ${title}! Can you grow the Golden Watermelon?`
        : `🍉 Come play ${title} — juicy fruit merge puzzle! Can you grow the Golden Watermelon?`;
    const shareText = `${headline} ${shareUrl}`;

    // 1. WeChat Mini Game hook
    if (this.platform === 'wechat' && typeof window.wx?.shareAppMessage === 'function') {
      try {
        window.wx.shareAppMessage({ title: headline });
        return { shared: true, method: 'wechat', shareText };
      } catch {}
    }

    // 2. Mobile / touch native Web Share sheet
    const isTouch = typeof navigator !== 'undefined' && (navigator.maxTouchPoints > 0 || /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent || ''));
    if (isTouch && typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({ title, text: headline, url: shareUrl });
        return { shared: true, method: 'webshare', shareText };
      } catch (err) {
        if (err && err.name === 'AbortError') {
          return { shared: false, cancelled: true };
        }
      }
    }

    // 3. Clipboard copy (with execCommand fallback for sandboxed iframes)
    let copied = false;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(shareText);
        copied = true;
      }
    } catch {}

    if (!copied && typeof document !== 'undefined') {
      try {
        const ta = document.createElement('textarea');
        ta.value = shareText;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        ta.style.left = '-9999px';
        document.body.appendChild(ta);
        ta.select();
        copied = document.execCommand('copy');
        ta.remove();
      } catch {}
    }

    return { shared: true, method: copied ? 'clipboard' : 'preview', copied, shareText, shareUrl };
  }

  saveData(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {}
  }

  loadData(key, fallback = null) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  }
}
