/**
 * 果园落果（Orchard Drop）— 微信小游戏主控制器
 * --------------------------------------------------------------------------
 * 完整同步 H5 v4 玩法规则：
 * - 第 1 关 10,000 分过关，后续每关目标分 +50%，综合难度 +30%
 * - 自动下落倒计时（10s 起随关缩短，半程/≤5s 变红警示）
 * - 每过一关自动补满 3 个免费道具 + 刷新 1 次「看广告复活」机会
 * - 分享好友 +1 复活机会、双西瓜超级丰收 +4,096、暂停、音乐/音效独立开关
 */

const {
  FRUITS,
  getLevelMaxTier,
  getLevelRadiusScale,
  getScaledRadius,
  pickRandomDropTier,
  bakeFruitSprites,
} = require('./fruits');
const { PhysicsWorld, JAR } = require('./physics');
const { EffectsManager } = require('./effects');
const { SoundEngine } = require('./audio');
const { WxPlatform } = require('./wx-platform');
const UI = require('./ui-draw');

const STORAGE_BEST_KEY = 'orchard_drop_wx_best_v1';
const STORAGE_RANK_KEY = 'orchard_drop_wx_rank_v1';
const STORAGE_SFX_MUTE_KEY = 'orchard_drop_wx_sfx_mute_v1';
const STORAGE_BGM_MUTE_KEY = 'orchard_drop_wx_bgm_mute_v1';

const BASE_STAGE_GOAL = 10000;
const STAGE_GOAL_GROWTH = 1.5;
const DIFFICULTY_GROWTH = 1.3;
const BASE_DROP_TIMER = 10.0;
const MAX_RANK_ROWS = 10;

function getStageTarget(level) {
  return Math.round(BASE_STAGE_GOAL * Math.pow(STAGE_GOAL_GROWTH, Math.max(0, level - 1)));
}

function getDifficultyFactor(level) {
  return Math.pow(DIFFICULTY_GROWTH, Math.max(0, level - 1));
}

function getLevelDropTimer(level) {
  return Math.max(3.0, Math.round((BASE_DROP_TIMER / getDifficultyFactor(level)) * 10) / 10);
}

function formatDuration(sec) {
  const s = Math.max(0, Math.floor(Number(sec) || 0));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = s % 60;
  const pad = (n) => (n < 10 ? `0${n}` : String(n));
  return h > 0 ? `${h}:${pad(m)}:${pad(r)}` : `${pad(m)}:${pad(r)}`;
}

function formatShortDate(ts) {
  const d = new Date(ts || Date.now());
  return `${d.getMonth() + 1}/${d.getDate()}`;
}

class WeChatOrchardDropApp {
  constructor() {
    this.platform = new WxPlatform({
      onPause: () => {
        this.systemPaused = true;
        this._syncSystemAudioMute();
      },
      onResume: () => {
        this.systemPaused = false;
        this.lastFrameTime = Date.now();
        this._syncSystemAudioMute();
      },
      onMute: () => {
        this.adMuted = true;
        this._syncSystemAudioMute();
      },
      onUnmute: () => {
        this.adMuted = false;
        this._syncSystemAudioMute();
      },
    });

    this.canvas = this.platform.createMainCanvas();
    this.ctx = this.canvas.getContext('2d');
    this.layout = UI.computeLayout(this.platform);

    this.sprites = bakeFruitSprites((w, h) => this.platform.createOffscreenCanvas(w, h));
    this.effects = new EffectsManager();

    const savedBgmMute = Boolean(this.platform.loadData(STORAGE_BGM_MUTE_KEY, false));
    const savedSfxMute = Boolean(this.platform.loadData(STORAGE_SFX_MUTE_KEY, false));
    this.sound = new SoundEngine({ musicMuted: savedBgmMute, sfxMuted: savedSfxMute });

    this.physics = new PhysicsWorld({
      onMerge: (body, tier, x, y) => this._handleMerge(body, tier, x, y),
      onSuperHarvest: (x, y, tier) => this._handleSuperHarvest(x, y, tier),
      onCollide: (intensity) => this.sound.playThud(intensity),
      onDangerOverflow: () => this._triggerGameOver(),
    });

    // 状态字段
    this.showTitle = true;
    this.showAgeModal = false;
    this.showRankModal = false;
    this.rankTab = 'personal'; // 'personal' | 'friends'
    this.rankEntries = this._loadRankEntries();
    this.runRecordId = null;
    this.lastRunRank = 0;

    this.level = 1;
    this.maxTier = getLevelMaxTier(1);
    this.radiusScale = getLevelRadiusScale(1);
    this.stageScore = 0;
    this.stageTarget = getStageTarget(1);
    this.difficultyFactor = 1.0;
    this.levelCleared = false;
    this.levelClearModalReady = false;

    this.score = 0;
    this.runSeconds = 0;
    this.bestScore = Number(this.platform.loadData(STORAGE_BEST_KEY, 0)) || 0;
    this.newBestThisRun = false;
    this.gameOver = false;
    this.userPaused = false;
    this.systemPaused = false;
    this.adMuted = false;
    this.hasDroppedOnce = false;

    this.aimX = JAR.width * 0.5;
    this.currentTier = 0;
    this.nextTier = 1;
    this.dropCooldown = 0;
    this.dropTimerMax = BASE_DROP_TIMER;
    this.dropWarnAt = 5.0;
    this.dropTimer = BASE_DROP_TIMER;
    this.lastTickSec = 6;

    this.comboCount = 0;
    this.comboTimer = 0;

    this.adRevivesUsed = 0;
    this.shareBonusClaimed = false;
    this.extraChances = 0;
    this.sliceMode = false;
    this.freeCharges = { shake: 1, slice: 1, swap: 1 };

    this.touchActiveInCrate = false;
    this.hitList = [];
    this.modalHits = [];
    this.toastText = '';
    this.toastTimer = null;

    this.elapsed = 0;
    this.accumulator = 0;
    this.lastFrameTime = Date.now();

    // 暴露给 ui-draw 的静态方法引用
    this.getStageTarget = getStageTarget;
    this.getDifficultyFactor = getDifficultyFactor;
    this.getLevelDropTimer = getLevelDropTimer;
    this.formatDuration = formatDuration;

    this._startNewRun(true);
    this._bindTouchEvents();
    this._scheduleFrame();
  }

  get paused() {
    return this.showTitle || this.showAgeModal || this.showRankModal || this.userPaused || this.systemPaused;
  }

  get musicMuted() {
    return this.sound.musicMuted;
  }

  get sfxMuted() {
    return this.sound.sfxMuted;
  }

  get adEnabled() {
    return this.platform.isRewardedAdEnabled();
  }

  _syncSystemAudioMute() {
    if (!this.sound) return;
    this.sound.setSystemMuted(this.userPaused || this.systemPaused || this.adMuted);
  }

  _applyLevelConfig(level) {
    this.level = level;
    this.maxTier = getLevelMaxTier(level);
    this.radiusScale = getLevelRadiusScale(level);
    this.stageTarget = getStageTarget(level);
    this.difficultyFactor = getDifficultyFactor(level);
    this.dropTimerMax = getLevelDropTimer(level);
    this.dropWarnAt = Math.min(5.0, this.dropTimerMax * 0.5);

    this.physics.setDifficulty(level);
    this.sound.setTempo(106 + Math.min(26, (level - 1) * 6));
    this._resetDropTimer();
  }

  _resetDropTimer() {
    this.dropTimer = this.dropTimerMax;
    this.lastTickSec = Math.ceil(this.dropWarnAt) + 1;
  }

  _loadRankEntries() {
    const raw = this.platform.loadData(STORAGE_RANK_KEY, []);
    if (!Array.isArray(raw)) return [];
    return raw
      .filter((r) => r && Number(r.score) > 0)
      .sort((a, b) => b.score - a.score || a.durationSec - b.durationSec)
      .slice(0, MAX_RANK_ROWS);
  }

  _recordCurrentRun() {
    if (this.score <= 0) {
      this.lastRunRank = 0;
      return;
    }
    const durationSec = Math.max(1, Math.round(this.runSeconds));
    const entry = {
      id: this.runRecordId,
      score: this.score,
      level: this.level,
      durationSec,
      date: formatShortDate(Date.now()),
    };
    const filtered = this.rankEntries.filter((r) => r.id !== this.runRecordId);
    filtered.push(entry);
    filtered.sort((a, b) => b.score - a.score || a.durationSec - b.durationSec);
    this.rankEntries = filtered.slice(0, MAX_RANK_ROWS);
    this.platform.saveData(STORAGE_RANK_KEY, this.rankEntries);

    const idx = this.rankEntries.findIndex((r) => r.id === this.runRecordId);
    this.lastRunRank = idx >= 0 ? idx + 1 : 0;

    if (this.score >= this.bestScore) {
      this.platform.submitCloudRank({
        score: this.score,
        level: this.level,
        durationSec,
      });
    }
  }

  _startNewRun(keepTitle = false) {
    this.physics.reset();
    this.effects.reset();
    this.showTitle = Boolean(keepTitle);
    this.showAgeModal = false;
    this.showRankModal = false;
    this.score = 0;
    this.runSeconds = 0;
    this.runRecordId = `${Date.now()}_${Math.floor(Math.random() * 10000)}`;
    this.lastRunRank = 0;
    this.stageScore = 0;
    this.levelCleared = false;
    this.levelClearModalReady = false;
    this.newBestThisRun = false;
    this.gameOver = false;
    this.userPaused = false;
    this.comboCount = 0;
    this.comboTimer = 0;
    this.dropCooldown = 0;
    this.adRevivesUsed = 0;
    this.shareBonusClaimed = false;
    this.extraChances = 0;
    this.sliceMode = false;
    this.freeCharges = { shake: 1, slice: 1, swap: 1 };

    this._applyLevelConfig(1);
    this.currentTier = Math.floor(Math.random() * 3);
    this.nextTier = pickRandomDropTier(1);
    this.aimX = JAR.width * 0.5;
    this._syncSystemAudioMute();
  }

  _showToast(msg) {
    this.toastText = msg;
    if (this.toastTimer) clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => {
      this.toastText = '';
    }, 2400);
  }

  _clampAimX(x) {
    const r = getScaledRadius(this.currentTier, this.level);
    this.aimX = Math.max(JAR.wallPad + r + 2, Math.min(JAR.width - JAR.wallPad - r - 2, x));
  }

  _screenToJar(clientX, clientY) {
    const { crateInnerX, crateInnerY, crateScale } = this.layout;
    return {
      x: (clientX - crateInnerX) / crateScale,
      y: (clientY - crateInnerY) / crateScale,
    };
  }

  _isInsideCrate(clientX, clientY) {
    const { crateInnerX, crateInnerY, crateInnerW, crateInnerH } = this.layout;
    return (
      clientX >= crateInnerX &&
      clientX <= crateInnerX + crateInnerW &&
      clientY >= crateInnerY &&
      clientY <= crateInnerY + crateInnerH
    );
  }

  _hitTest(list, x, y) {
    for (let i = list.length - 1; i >= 0; i--) {
      const b = list[i];
      if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) {
        return b.id;
      }
    }
    return null;
  }

  _bindTouchEvents() {
    if (typeof wx === 'undefined' || typeof wx.onTouchStart !== 'function') return;

    wx.onTouchStart((e) => {
      this.sound.unlock();
      const t = e.changedTouches && e.changedTouches[0];
      if (!t) return;
      const x = t.clientX;
      const y = t.clientY;

      // 1. 任何弹窗处于打开状态时，仅响应弹窗内按钮
      if (this.showAgeModal || this.showRankModal || this.showTitle || this.userPaused || this.gameOver || (this.levelCleared && this.levelClearModalReady)) {
        const hitId = this._hitTest(this.modalHits, x, y);
        if (hitId) this._handleButtonAction(hitId);
        return;
      }
      if (this.levelCleared || this.systemPaused) return;

      // 2. 顶部与底部功能按钮
      const uiId = this._hitTest(this.hitList, x, y);
      if (uiId) {
        this._handleButtonAction(uiId);
        return;
      }

      // 3. 木箱区域交互：切片或瞄准
      if (this._isInsideCrate(x, y)) {
        const p = this._screenToJar(x, y);
        if (this.sliceMode) {
          const hitFruit = this.physics.findFruitAt(p.x, p.y);
          if (hitFruit) this._executeSlice(hitFruit);
          return;
        }
        this.touchActiveInCrate = true;
        this._clampAimX(p.x);
      }
    });

    wx.onTouchMove((e) => {
      if (!this.touchActiveInCrate || this.paused || this.gameOver || this.levelCleared || this.sliceMode) return;
      const t = e.changedTouches && e.changedTouches[0];
      if (!t) return;
      const p = this._screenToJar(t.clientX, t.clientY);
      this._clampAimX(p.x);
    });

    const handleTouchRelease = (e) => {
      if (!this.touchActiveInCrate) return;
      this.touchActiveInCrate = false;
      if (this.paused || this.gameOver || this.levelCleared || this.sliceMode) return;
      const t = e.changedTouches && e.changedTouches[0];
      if (t) {
        const p = this._screenToJar(t.clientX, t.clientY);
        this._clampAimX(p.x);
      }
      this._dropCurrentFruit(false);
    };

    wx.onTouchEnd(handleTouchRelease);
    if (typeof wx.onTouchCancel === 'function') {
      wx.onTouchCancel(() => {
        this.touchActiveInCrate = false;
      });
    }
  }

  async _handleButtonAction(id) {
    this.sound.unlock();

    if (id === 'start_game') {
      this.showTitle = false;
      this.lastFrameTime = Date.now();
      return;
    }
    if (id === 'age_rating') {
      this.showAgeModal = true;
      return;
    }
    if (id === 'close_age_modal') {
      this.showAgeModal = false;
      this.lastFrameTime = Date.now();
      return;
    }
    if (id === 'open_rank') {
      this.showRankModal = true;
      this.touchActiveInCrate = false;
      if (this.rankTab === 'friends') {
        this.platform.openFriendRank(560, 520);
      }
      return;
    }
    if (id === 'close_rank') {
      this.showRankModal = false;
      this.lastFrameTime = Date.now();
      return;
    }
    if (id === 'rank_tab_personal') {
      this.rankTab = 'personal';
      return;
    }
    if (id === 'rank_tab_friends') {
      this.rankTab = 'friends';
      this.platform.openFriendRank(560, 520);
      return;
    }
    if (id === 'pause') {
      if (!this.gameOver && !this.levelCleared) {
        this.userPaused = !this.userPaused;
        this.touchActiveInCrate = false;
        this._syncSystemAudioMute();
      }
      return;
    }
    if (id === 'resume') {
      this.userPaused = false;
      this.lastFrameTime = Date.now();
      this._syncSystemAudioMute();
      return;
    }
    if (id === 'music') {
      this.sound.setMusicMuted(!this.sound.musicMuted);
      this.platform.saveData(STORAGE_BGM_MUTE_KEY, this.sound.musicMuted);
      this._showToast(this.sound.musicMuted ? '背景音乐已静音' : '♪ 背景音乐已开启');
      return;
    }
    if (id === 'sfx') {
      this.sound.setSfxMuted(!this.sound.sfxMuted);
      this.platform.saveData(STORAGE_SFX_MUTE_KEY, this.sound.sfxMuted);
      this._showToast(this.sound.sfxMuted ? '游戏音效已关闭' : '游戏音效已开启');
      return;
    }
    if (id === 'restart' || id === 'play_again') {
      if (this.score > 0) this._recordCurrentRun();
      this.userPaused = false;
      if (this.score >= 120) {
        await this.platform.showInterstitialAd();
      }
      this._startNewRun(false);
      return;
    }
    if (id === 'share') {
      this._handleShareBonus(false);
      return;
    }
    if (id === 'share_revive') {
      this._handleShareBonus(true);
      return;
    }
    if (id === 'use_extra') {
      if (this.extraChances > 0 && this.gameOver) {
        this.extraChances -= 1;
        this._performRevive();
      }
      return;
    }
    if (id === 'ad_revive') {
      if (this.adRevivesUsed >= 1 || !this.gameOver) return;
      const res = await this.platform.showRewardedAd('本关复活机会');
      if (res.rewarded) {
        this.adRevivesUsed += 1;
        this._performRevive();
      } else if (res.reason === 'cancelled') {
        this._showToast('看完完整广告才能获得复活哦');
      } else {
        this._showToast('暂无可用广告，稍后再试');
      }
      return;
    }
    if (id === 'next_level') {
      this._advanceToNextLevel();
      return;
    }
    if (id === 'slice_cancel') {
      this.sliceMode = false;
      return;
    }
    if (id === 'power_shake') {
      this._usePowerUp('shake');
      return;
    }
    if (id === 'power_slice') {
      this._usePowerUp('slice');
      return;
    }
    if (id === 'power_swap') {
      this._usePowerUp('swap');
    }
  }

  _dropCurrentFruit(autoDropped = false) {
    if (this.dropCooldown > 0 || this.gameOver || this.levelCleared || this.paused || this.sliceMode) return;
    this.hasDroppedOnce = true;

    this.physics.spawnFruit(this.currentTier, this.aimX, JAR.dropY, {
      vx: (Math.random() - 0.5) * 14,
      vy: autoDropped ? 90 : 40,
    });
    this.sound.playDrop();

    this.currentTier = this.nextTier;
    this.nextTier = pickRandomDropTier(this.level);
    this.dropCooldown = Math.max(0.28, 0.42 / Math.sqrt(this.difficultyFactor));
    this._resetDropTimer();
    this._clampAimX(this.aimX);
  }

  _handleMerge(body, tier, x, y) {
    this.comboCount = this.comboTimer > 0 ? this.comboCount + 1 : 1;
    this.comboTimer = 1.15;

    const fruit = FRUITS[tier];
    const mult = 1 + Math.min(4, this.comboCount - 1) * 0.25;
    const pts = Math.round(fruit.score * mult);
    this._addScore(pts);

    this.sound.playMerge(tier, this.comboCount);
    this.effects.spawnMergeBurst(x, y, body.r, fruit.juice, pts, this.comboCount);
    this.effects.triggerShake(Math.min(10, 2.5 + tier * 0.65), 0.16);
    if (tier >= 5) this.platform.vibrateShort('light');
    if (tier >= 8) {
      this.sound.playFanfare();
      this.effects.spawnCelebration(x, y, `合成${fruit.name}!`);
    }
  }

  _handleSuperHarvest(x, y, tier = this.maxTier) {
    const topFruit = FRUITS[tier] || FRUITS[this.maxTier];
    const bonus = topFruit.score * 2;
    this._addScore(bonus);
    this.sound.playFanfare();
    this.platform.vibrateShort('medium');
    this.effects.spawnCelebration(x, y, `超级大丰收 +${bonus.toLocaleString()}!`);
    this.effects.triggerShake(13, 0.4);
  }

  _addScore(delta) {
    this.score += delta;
    this.stageScore += delta;
    if (this.score > this.bestScore) {
      this.bestScore = this.score;
      this.newBestThisRun = true;
      this.platform.saveData(STORAGE_BEST_KEY, this.bestScore);
    }

    if (!this.levelCleared && !this.gameOver && this.stageScore >= this.stageTarget) {
      this._triggerLevelClear();
    }
  }

  _triggerLevelClear() {
    this.levelCleared = true;
    this.levelClearModalReady = false;
    this.sliceMode = false;
    this.touchActiveInCrate = false;

    this.sound.playLevelClear();
    this.platform.vibrateShort('medium');
    this.effects.spawnCelebration(JAR.width * 0.5, JAR.height * 0.38, `第 ${this.level} 关通关!`);
    this.effects.triggerShake(9, 0.3);

    setTimeout(() => {
      if (this.levelCleared && !this.gameOver) {
        this.levelClearModalReady = true;
      }
    }, 450);
  }

  async _advanceToNextLevel() {
    if (!this.levelCleared) return;
    await this.platform.showInterstitialAd();

    this.physics.reset();
    this.effects.reset();
    this.stageScore = 0;
    this.levelCleared = false;
    this.levelClearModalReady = false;
    this.comboCount = 0;
    this.comboTimer = 0;
    this.dropCooldown = 0;
    this.adRevivesUsed = 0; // 每过一关刷新 1 次看广告复活

    this.freeCharges = {
      shake: Math.max(1, this.freeCharges.shake),
      slice: Math.max(1, this.freeCharges.slice),
      swap: Math.max(1, this.freeCharges.swap),
    };

    const prevMax = this.maxTier;
    this._applyLevelConfig(this.level + 1);
    this.currentTier = pickRandomDropTier(this.level);
    this.nextTier = pickRandomDropTier(this.level);
    this.aimX = JAR.width * 0.5;
    const unlocked = this.maxTier > prevMax ? FRUITS[this.maxTier] : null;
    this._showToast(
      unlocked
        ? `第 ${this.level} 关 · 解锁新水果「${unlocked.name}」！`
        : `第 ${this.level} 关开始 · 难度 ${this.difficultyFactor.toFixed(1)}×`
    );
  }

  async _handleShareBonus(reviveNow = false) {
    const res = await this.platform.shareToFriend({ level: this.level, score: this.score });
    if (!res || !res.shared) {
      this._showToast('分享给微信好友即可获得 +1 复活机会');
      return;
    }

    if (!this.shareBonusClaimed) {
      this.shareBonusClaimed = true;
      this.sound.playShareBonus();
      if (reviveNow && this.gameOver) {
        this._showToast('分享成功！已为你清除顶部水果复活');
        this._performRevive();
        return;
      }
      this.extraChances += 1;
      this._showToast('分享成功！获得 +1 次复活机会');
      this.effects.spawnCelebration(JAR.width * 0.5, JAR.height * 0.35, '+1 复活机会!');
      return;
    }
    this._showToast('感谢分享给好友！');
  }

  async _usePowerUp(kind) {
    if (this.paused || this.gameOver || this.levelCleared) return;
    if (kind === 'slice' && this.sliceMode) {
      this.sliceMode = false;
      return;
    }
    if ((kind === 'slice' || kind === 'shake') && this.physics.bodies.length === 0) {
      this._showToast('木箱里还没有水果哦');
      return;
    }

    if (this.freeCharges[kind] > 0) {
      if (kind === 'slice') {
        this.sliceMode = true;
        return;
      }
      this.freeCharges[kind] -= 1;
      this._triggerPowerAction(kind);
      return;
    }

    if (!this.adEnabled) {
      this._showToast('免费次数已用完，过关自动补满！');
      return;
    }

    const labels = { shake: '摇晃木箱', slice: '精准切片', swap: '交换水果' };
    const res = await this.platform.showRewardedAd(labels[kind]);
    if (!res.rewarded) {
      if (res.reason === 'cancelled') this._showToast('看完完整广告即可使用该道具');
      else this._showToast('暂无可用广告，稍后再试');
      return;
    }

    if (kind === 'slice') {
      this.freeCharges.slice = 1;
      this.sliceMode = true;
    } else {
      this._triggerPowerAction(kind);
    }
  }

  _triggerPowerAction(kind) {
    if (kind === 'shake') {
      this.physics.applyShake();
      this.effects.triggerCrateRattle();
      this.sound.playShake();
      this.platform.vibrateShort('medium');
    } else if (kind === 'swap') {
      const tmp = this.currentTier;
      this.currentTier = this.nextTier;
      this.nextTier = tmp === this.currentTier ? pickRandomDropTier(this.level) : tmp;
      this._clampAimX(this.aimX);
      if (this.dropTimer < this.dropWarnAt) {
        this.dropTimer = Math.min(this.dropTimerMax, this.dropWarnAt + 0.6);
        this.lastTickSec = Math.ceil(this.dropWarnAt) + 1;
      }
      this.sound.playSwap();
    }
  }

  _executeSlice(body) {
    if (this.freeCharges.slice > 0) this.freeCharges.slice -= 1;
    this.physics.removeBodyById(body.id);
    const fruit = FRUITS[body.tier];
    this.effects.spawnSliceBurst(body.x, body.y, body.r, fruit.juice);
    this.effects.triggerShake(6, 0.16);
    this.sound.playSlice();
    this.platform.vibrateShort('light');
    this.sliceMode = false;
  }

  _triggerGameOver() {
    if (this.gameOver || this.levelCleared) return;
    this.gameOver = true;
    this.sliceMode = false;
    this.touchActiveInCrate = false;
    this._recordCurrentRun();
    this.sound.playGameOver();
    this.platform.vibrateShort('heavy');
  }

  _performRevive() {
    const removed = this.physics.clearTopFruits(0.42);
    for (const b of removed) {
      const f = FRUITS[b.tier];
      this.effects.spawnSliceBurst(b.x, b.y, b.r, f.juice);
    }
    this.gameOver = false;
    this._resetDropTimer();
    this.sound.playFanfare();
    this.effects.triggerShake(8, 0.24);
  }

  _update(dt) {
    if (this.paused) return;
    this.elapsed += dt;

    if (!this.gameOver && !this.levelCleared) {
      this.runSeconds += dt;
      if (this.dropCooldown > 0) {
        this.dropCooldown = Math.max(0, this.dropCooldown - dt);
      } else if (!this.sliceMode) {
        this.dropTimer -= dt;
        const secCeil = Math.ceil(this.dropTimer);
        if (this.dropTimer <= this.dropWarnAt && secCeil >= 1 && secCeil < this.lastTickSec) {
          this.lastTickSec = secCeil;
          this.sound.playCountdownTick(secCeil);
        }
        if (this.dropTimer <= 0) {
          this._dropCurrentFruit(true);
        }
      }

      if (this.comboTimer > 0) {
        this.comboTimer -= dt;
        if (this.comboTimer <= 0) this.comboCount = 0;
      }

      this.accumulator += dt;
      const fixedStep = 1 / 60;
      while (this.accumulator >= fixedStep) {
        this.physics.step(fixedStep);
        this.accumulator -= fixedStep;
        if (this.gameOver || this.levelCleared) break;
      }
    }

    this.effects.update(dt);
  }

  _render() {
    const ctx = this.ctx;
    const dpr = this.platform.dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    this.hitList = [];
    this.modalHits = [];

    UI.drawBackdrop(ctx, this.layout, this.level);
    UI.drawTopBrandRow(ctx, this.layout, this.hitList);
    UI.drawHudBar(ctx, this.layout, this, this.hitList);
    UI.drawCrateAndWorld(ctx, this.layout, this, this.hitList);
    UI.drawPowerUpDock(ctx, this.layout, this, this.hitList);

    if (this.showAgeModal) {
      UI.drawAgeRatingModal(ctx, this.layout, this.modalHits);
    } else if (this.showRankModal) {
      UI.drawRankModal(ctx, this.layout, this, this.modalHits);
    } else if (this.showTitle) {
      UI.drawTitleOverlay(ctx, this.layout, this, this.modalHits);
    } else if (this.userPaused) {
      UI.drawPauseModal(ctx, this.layout, this, this.modalHits);
    } else if (this.levelCleared && this.levelClearModalReady) {
      UI.drawLevelClearModal(ctx, this.layout, this, this.modalHits);
    } else if (this.gameOver) {
      UI.drawGameOverModal(ctx, this.layout, this, this.modalHits);
    }

    UI.drawToast(ctx, this.layout, this.toastText);
  }

  _scheduleFrame() {
    const raf =
      typeof requestAnimationFrame === 'function'
        ? requestAnimationFrame
        : (fn) => setTimeout(fn, 16);

    const tick = () => {
      const now = Date.now();
      const dt = Math.min(0.05, Math.max(0, (now - this.lastFrameTime) / 1000));
      this.lastFrameTime = now;
      this._update(dt);
      this._render();
      raf(tick);
    };
    raf(tick);
  }
}

module.exports = { WeChatOrchardDropApp };
