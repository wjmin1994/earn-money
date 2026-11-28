/**
 * Orchard Drop — Main Game Loop, 10s Auto-Drop Timer, Cozy BGM, Share Extra Chance & SDK
 */

import { PlatformSDK } from '../../../packages/platform-sdk/src/index.js';
import {
  FRUITS,
  MAX_DROP_TIER,
  getLevelMaxTier,
  getLevelRadiusScale,
  getScaledRadius,
  pickRandomDropTier,
  bakeFruitSprites,
  drawFruitFace,
} from './fruits.js';
import { SoundEngine } from './audio.js';
import { PhysicsWorld, JAR } from './physics.js';
import { EffectsManager } from './effects.js';

const STORAGE_BEST_KEY = 'orchard_drop_best_v1';
const STORAGE_SFX_MUTE_KEY = 'orchard_drop_mute_v1';
const STORAGE_BGM_MUTE_KEY = 'orchard_drop_bgm_mute_v1';
const STORAGE_RANK_KEY = 'orchard_drop_rank_v1';

const BASE_STAGE_GOAL = 10000;
const STAGE_GOAL_GROWTH = 1.5;   // +50% score needed each subsequent level
const DIFFICULTY_GROWTH = 1.3;   // +30% difficulty each subsequent level
const BASE_DROP_TIMER = 10.0;    // Level 1 auto-drop countdown (seconds)

function getStageTarget(level) {
  return Math.round(BASE_STAGE_GOAL * Math.pow(STAGE_GOAL_GROWTH, Math.max(0, level - 1)));
}

function getDifficultyFactor(level) {
  return Math.pow(DIFFICULTY_GROWTH, Math.max(0, level - 1));
}

function getLevelDropTimer(level) {
  const diff = getDifficultyFactor(level);
  return Math.max(3.0, Math.round((BASE_DROP_TIMER / diff) * 10) / 10);
}

function formatCompact(n) {
  if (n >= 1000000) return `${(n / 1000000).toFixed(1).replace(/\.0$/, '')}M`;
  if (n >= 1000) return `${(n / 1000).toFixed(1).replace(/\.0$/, '')}k`;
  return String(n);
}

function formatDuration(sec) {
  const total = Math.max(0, Math.floor(Number(sec) || 0));
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function formatShortDate(ts) {
  const d = new Date(ts || Date.now());
  return `${String(d.getMonth() + 1).padStart(2, '0')}/${String(d.getDate()).padStart(2, '0')}`;
}

class OrchardDropGame {
  constructor() {
    this.canvas = document.getElementById('gameCanvas');
    this.ctx = this.canvas.getContext('2d');
    this.crateFrame = document.getElementById('crateFrame');

    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    this.canvas.width = JAR.width * this.dpr;
    this.canvas.height = JAR.height * this.dpr;

    this.sprites = bakeFruitSprites();
    this.effects = new EffectsManager();

    this.sdk = new PlatformSDK({
      onPause: () => {
        this.systemPaused = true;
        this._syncSystemAudioMute();
      },
      onResume: () => {
        this.systemPaused = false;
        this.lastFrameTime = performance.now();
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

    const savedSfxMute = Boolean(this.sdk.loadData(STORAGE_SFX_MUTE_KEY, false));
    const savedBgmMute = Boolean(this.sdk.loadData(STORAGE_BGM_MUTE_KEY, false));
    this.sound = new SoundEngine({ musicMuted: savedBgmMute, sfxMuted: savedSfxMute });

    this.physics = new PhysicsWorld({
      onMerge: (body, tier, x, y) => this.handleMerge(body, tier, x, y),
      onSuperHarvest: (x, y, tier) => this.handleSuperHarvest(x, y, tier),
      onCollide: (intensity) => this.sound.playThud(intensity),
      onDangerOverflow: () => this.triggerGameOver(),
    });

    // Game & Level progression state
    this.level = 1;
    this.maxTier = getLevelMaxTier(1);
    this.radiusScale = getLevelRadiusScale(1);
    this.stageScore = 0;
    this.stageTarget = getStageTarget(1);
    this.difficultyFactor = 1.0;
    this.levelCleared = false;

    this.score = 0;
    this.bestScore = Number(this.sdk.loadData(STORAGE_BEST_KEY, 0)) || 0;
    this.newBestThisRun = false;
    this.gameOver = false;
    this.userPaused = false;
    this.systemPaused = false;
    this.rankModalOpen = false;
    this.adMuted = false;
    this.hasDroppedOnce = false;
    this.gameplayStarted = false;

    // Play duration & Top-10 Leaderboard state
    this.runSeconds = 0;
    this.lastTimeLabel = '00:00';
    this.runRecordId = '';
    this.lastRunRank = 0;
    this.rankEntries = this._loadRankEntries();

    this.aimX = JAR.width / 2;
    this.currentTier = 0;
    this.nextTier = 1;
    this.dropCooldown = 0;
    this.dropTimerMax = BASE_DROP_TIMER;
    this.dropWarnAt = 5.0;
    this.dropTimer = BASE_DROP_TIMER;
    this.lastTickSec = 6;

    this.comboCount = 0;
    this.comboTimer = 0;

    // Revive & Share-for-Extra-Chance state
    this.adRevivesUsed = 0;
    this.shareBonusClaimed = false;
    this.extraChances = 0;

    this.sliceMode = false;
    this.hoveredBodyId = null;
    this.freeCharges = { shake: 1, slice: 1, swap: 1 };
    this.unlockedTiers = new Set([0, 1, 2, 3, 4]);

    this.keysDown = { left: false, right: false };
    this.pointerDown = false;
    this.lastFrameTime = performance.now();
    this.accumulator = 0;
    this.elapsed = 0;
    this.toastTimer = null;

    this._cacheUI();
    this._buildEvolutionLadder();
    this._bindEvents();
    this._startNewRun(true);

    this.sdk.init();
    this._syncAudioUI();

    requestAnimationFrame((t) => this.loop(t));
  }

  get paused() {
    return this.userPaused || this.systemPaused || this.rankModalOpen;
  }

  _syncSystemAudioMute() {
    if (!this.sound) return;
    this.sound.setSystemMuted(this.userPaused || this.systemPaused || this.adMuted);
  }

  _cacheUI() {
    this.ui = {
      levelBadge: document.getElementById('levelBadge'),
      diffBadge: document.getElementById('diffBadge'),
      stageProgressText: document.getElementById('stageProgressText'),
      stageProgressFill: document.getElementById('stageProgressFill'),
      mobileLevelBadge: document.getElementById('mobileLevelBadge'),
      mobileGoal: document.getElementById('mobileGoal'),
      mobileStageBar: document.getElementById('mobileStageBar'),
      scoreValue: document.getElementById('scoreValue'),
      bestValue: document.getElementById('bestValue'),
      timeValue: document.getElementById('timeValue'),
      mobileScore: document.getElementById('mobileScore'),
      mobileTime: document.getElementById('mobileTime'),
      rankBtn: document.getElementById('rankBtn'),
      rankTopTag: document.getElementById('rankTopTag'),
      mobileRankBtn: document.getElementById('mobileRankBtn'),
      nextCanvas: document.getElementById('nextCanvas'),
      mobileNextCanvas: document.getElementById('mobileNextCanvas'),
      nextName: document.getElementById('nextName'),
      dropHint: document.getElementById('dropHint'),
      sliceBanner: document.getElementById('sliceBanner'),
      sliceCancelBtn: document.getElementById('sliceCancelBtn'),
      pauseOverlay: document.getElementById('pauseOverlay'),
      pauseTimeText: document.getElementById('pauseTimeText'),
      pauseBtn: document.getElementById('pauseBtn'),
      pauseLabel: document.getElementById('pauseLabel'),
      mobilePauseBtn: document.getElementById('mobilePauseBtn'),
      resumeBtn: document.getElementById('resumeBtn'),
      pauseMusicBtn: document.getElementById('pauseMusicBtn'),
      pauseSfxBtn: document.getElementById('pauseSfxBtn'),
      pauseRestartBtn: document.getElementById('pauseRestartBtn'),
      evolutionGrid: document.getElementById('evolutionGrid'),
      evoCount: document.getElementById('evoCount'),
      btnShake: document.getElementById('btnShake'),
      btnSlice: document.getElementById('btnSlice'),
      btnSwap: document.getElementById('btnSwap'),
      badgeShake: document.getElementById('badgeShake'),
      badgeSlice: document.getElementById('badgeSlice'),
      badgeSwap: document.getElementById('badgeSwap'),
      shareBtn: document.getElementById('shareBtn'),
      shareBtnLabel: document.getElementById('shareBtnLabel'),
      shareBtnBadge: document.getElementById('shareBtnBadge'),
      mobileShareBtn: document.getElementById('mobileShareBtn'),
      mobileShareDot: document.getElementById('mobileShareDot'),
      musicBtn: document.getElementById('musicBtn'),
      musicLabel: document.getElementById('musicLabel'),
      mobileMusicBtn: document.getElementById('mobileMusicBtn'),
      muteBtn: document.getElementById('muteBtn'),
      muteLabel: document.getElementById('muteLabel'),
      restartBtn: document.getElementById('restartBtn'),
      mobileRestartBtn: document.getElementById('mobileRestartBtn'),
      gameOverModal: document.getElementById('gameOverModal'),
      newBestRibbon: document.getElementById('newBestRibbon'),
      finalScore: document.getElementById('finalScore'),
      finalTime: document.getElementById('finalTime'),
      finalBest: document.getElementById('finalBest'),
      finalRankBadge: document.getElementById('finalRankBadge'),
      useExtraChanceBtn: document.getElementById('useExtraChanceBtn'),
      shareReviveBtn: document.getElementById('shareReviveBtn'),
      reviveBtn: document.getElementById('reviveBtn'),
      gameOverRankBtn: document.getElementById('gameOverRankBtn'),
      playAgainBtn: document.getElementById('playAgainBtn'),
      rankModal: document.getElementById('rankModal'),
      rankList: document.getElementById('rankList'),
      closeRankBtn: document.getElementById('closeRankBtn'),
      levelClearModal: document.getElementById('levelClearModal'),
      levelClearTitle: document.getElementById('levelClearTitle'),
      lcTotalScore: document.getElementById('lcTotalScore'),
      lcNextGoal: document.getElementById('lcNextGoal'),
      lcDiffNote: document.getElementById('lcDiffNote'),
      nextLevelBtn: document.getElementById('nextLevelBtn'),
      toastBanner: document.getElementById('toastBanner'),
    };
  }

  _buildEvolutionLadder() {
    this.evoEls = [];
    this.ui.evolutionGrid.innerHTML = '';

    FRUITS.slice(0, this.maxTier + 1).forEach((fruit, idx) => {
      const item = document.createElement('div');
      item.className = 'evo-item ' + (this.unlockedTiers.has(idx) ? 'unlocked' : 'locked');

      const c = document.createElement('canvas');
      c.width = 68;
      c.height = 68;
      const g = c.getContext('2d');
      const sprite = this.sprites[idx];
      const pad = 4;
      g.drawImage(sprite.canvas, pad, pad, 68 - pad * 2, 68 - pad * 2);

      const label = document.createElement('span');
      label.className = 'evo-name';
      label.textContent = fruit.name;

      item.appendChild(c);
      item.appendChild(label);
      this.ui.evolutionGrid.appendChild(item);
      this.evoEls.push(item);
    });
  }

  _bindEvents() {
    // Unlock Web Audio & start cozy BGM on the very first user gesture anywhere
    const unlockAudio = () => {
      this.sound.unlock();
    };
    window.addEventListener('pointerdown', unlockAudio, { passive: true });
    window.addEventListener('touchstart', unlockAudio, { passive: true });
    window.addEventListener('click', unlockAudio, { passive: true });
    window.addEventListener('keydown', unlockAudio, { passive: true });

    // Auto-mute & pause when browser tab goes to background (portal QA requirement)
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        this.systemPaused = true;
        this._syncSystemAudioMute();
      } else if (!this.sdk.adActive) {
        this.systemPaused = false;
        this.lastFrameTime = performance.now();
        this._syncSystemAudioMute();
      }
    });

    const getCanvasPos = (clientX, clientY) => {
      const rect = this.canvas.getBoundingClientRect();
      return {
        x: ((clientX - rect.left) / rect.width) * JAR.width,
        y: ((clientY - rect.top) / rect.height) * JAR.height,
      };
    };

    const updateAim = (x) => {
      const r = getScaledRadius(this.currentTier, this.level);
      const minX = JAR.wallPad + r + 2;
      const maxX = JAR.width - JAR.wallPad - r - 2;
      this.aimX = Math.max(minX, Math.min(maxX, x));
    };

    this.canvas.addEventListener('pointerdown', (e) => {
      this.sound.unlock();
      if (this.paused || this.gameOver || this.levelCleared) return;
      const pos = getCanvasPos(e.clientX, e.clientY);

      if (this.sliceMode) {
        const hit = this.physics.findBodyAt(pos.x, pos.y);
        if (hit) {
          this._executeSlice(hit);
        }
        return;
      }

      this.pointerDown = true;
      updateAim(pos.x);
      try {
        this.canvas.setPointerCapture(e.pointerId);
      } catch {}
    });

    this.canvas.addEventListener('pointermove', (e) => {
      if (this.paused || this.gameOver || this.levelCleared) return;
      const pos = getCanvasPos(e.clientX, e.clientY);
      if (this.sliceMode) {
        const hit = this.physics.findBodyAt(pos.x, pos.y);
        this.hoveredBodyId = hit ? hit.id : null;
        return;
      }
      updateAim(pos.x);
    });

    this.canvas.addEventListener('pointerup', (e) => {
      if (this.paused || this.gameOver || this.levelCleared) return;
      if (this.sliceMode) return;
      if (this.pointerDown) {
        this.pointerDown = false;
        const pos = getCanvasPos(e.clientX, e.clientY);
        updateAim(pos.x);
        this.dropCurrentFruit();
      }
    });

    this.canvas.addEventListener('pointercancel', () => {
      this.pointerDown = false;
    });

    // Keyboard controls (including P / Escape for Pause & Leaderboard close)
    window.addEventListener('keydown', (e) => {
      this.sound.unlock();
      if (e.key === 'Escape' && this.rankModalOpen) {
        this._closeRankModal();
        return;
      }
      if (e.key === 'Escape' && this.sliceMode) {
        this._setSliceMode(false);
        return;
      }
      if ((e.key === 'p' || e.key === 'P' || e.key === 'Escape') && !e.repeat && !this.gameOver && !this.levelCleared && !this.rankModalOpen) {
        this.setUserPaused(!this.userPaused);
        return;
      }
      if (this.paused || this.gameOver || this.levelCleared) return;
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') this.keysDown.left = true;
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') this.keysDown.right = true;
      if (e.key === ' ' || e.key === 'Enter' || e.key === 'ArrowDown') {
        if (!e.repeat) this.dropCurrentFruit();
      }
    });

    window.addEventListener('keyup', (e) => {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') this.keysDown.left = false;
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') this.keysDown.right = false;
    });

    // Leaderboard modal open / close
    const openRank = () => {
      this.sound.unlock();
      this._openRankModal();
    };
    this.ui.rankBtn.addEventListener('click', openRank);
    this.ui.mobileRankBtn.addEventListener('click', openRank);
    this.ui.gameOverRankBtn.addEventListener('click', openRank);
    this.ui.closeRankBtn.addEventListener('click', () => this._closeRankModal());
    this.ui.rankModal.addEventListener('click', (e) => {
      if (e.target === this.ui.rankModal) this._closeRankModal();
    });

    // Power-ups
    this.ui.btnShake.addEventListener('click', () => this._usePowerUp('shake'));
    this.ui.btnSlice.addEventListener('click', () => this._usePowerUp('slice'));
    this.ui.btnSwap.addEventListener('click', () => this._usePowerUp('swap'));
    this.ui.sliceCancelBtn.addEventListener('click', () => this._setSliceMode(false));

    // Pause / Resume
    const togglePause = () => {
      this.sound.unlock();
      if (this.gameOver || this.levelCleared || this.rankModalOpen) return;
      this.setUserPaused(!this.userPaused);
    };
    this.ui.pauseBtn.addEventListener('click', togglePause);
    this.ui.mobilePauseBtn.addEventListener('click', togglePause);
    this.ui.resumeBtn.addEventListener('click', () => {
      this.sound.unlock();
      this.setUserPaused(false);
    });

    // Share for +1 Extra Chance (during play)
    const handleShareDuringPlay = () => this._handleShareBonus(false);
    this.ui.shareBtn.addEventListener('click', handleShareDuringPlay);
    this.ui.mobileShareBtn.addEventListener('click', handleShareDuringPlay);

    // Separate BGM and SFX toggles
    const toggleMusic = () => {
      this.sound.unlock();
      this.sound.setMusicMuted(!this.sound.musicMuted);
      this.sdk.saveData(STORAGE_BGM_MUTE_KEY, this.sound.musicMuted);
      this._syncAudioUI();
      this._showToast(this.sound.musicMuted ? 'Music Muted' : '♪ Orchard Music ON');
    };
    this.ui.musicBtn.addEventListener('click', toggleMusic);
    this.ui.mobileMusicBtn.addEventListener('click', toggleMusic);
    this.ui.pauseMusicBtn.addEventListener('click', toggleMusic);

    const toggleSfx = () => {
      this.sound.unlock();
      this.sound.setSfxMuted(!this.sound.sfxMuted);
      this.sdk.saveData(STORAGE_SFX_MUTE_KEY, this.sound.sfxMuted);
      this._syncAudioUI();
      this._showToast(this.sound.sfxMuted ? 'Sound Effects Muted' : 'Sound Effects ON');
    };
    this.ui.muteBtn.addEventListener('click', toggleSfx);
    this.ui.pauseSfxBtn.addEventListener('click', toggleSfx);

    const requestRestart = async () => {
      this.sound.unlock();
      if (this.score > 0 && !this.gameOver) {
        this._recordCurrentRun();
      }
      this.setUserPaused(false);
      if (this.score >= 120) {
        await this.sdk.showMidgameAd();
      }
      this._startNewRun(false);
    };
    this.ui.restartBtn.addEventListener('click', requestRestart);
    this.ui.mobileRestartBtn.addEventListener('click', requestRestart);
    this.ui.pauseRestartBtn.addEventListener('click', requestRestart);

    this.ui.playAgainBtn.addEventListener('click', async () => {
      this.sound.unlock();
      await this.sdk.showMidgameAd();
      this._startNewRun(false);
    });

    // Game Over Revive Options:
    // 1. Spend pre-earned Share Extra Chance immediately
    this.ui.useExtraChanceBtn.addEventListener('click', () => {
      this.sound.unlock();
      if (this.extraChances <= 0) return;
      this.extraChances -= 1;
      this._syncShareUI();
      this._performRevive('extra');
    });

    // 2. Share right from Game Over to immediately get +1 Extra Chance & revive
    this.ui.shareReviveBtn.addEventListener('click', () => {
      this.sound.unlock();
      this._handleShareBonus(true);
    });

    // 3. Watch Rewarded Ad for 2nd Chance
    this.ui.reviveBtn.addEventListener('click', async () => {
      this.sound.unlock();
      if (this.adRevivesUsed >= 1) return;
      const res = await this.sdk.showRewardedAd('2nd Chance');
      if (res.rewarded) {
        this.adRevivesUsed += 1;
        this._performRevive('ad');
      }
    });

    // 4. Advance to Next Level after Stage Clear
    this.ui.nextLevelBtn.addEventListener('click', () => {
      this.sound.unlock();
      this._advanceToNextLevel();
    });
  }

  setUserPaused(paused) {
    if ((this.gameOver || this.levelCleared) && paused) return;
    this.userPaused = Boolean(paused);
    this.pointerDown = false;
    this.keysDown.left = false;
    this.keysDown.right = false;

    if (!this.userPaused) {
      this.lastFrameTime = performance.now();
    } else if (this.ui.pauseTimeText) {
      this.ui.pauseTimeText.textContent = `Time ${formatDuration(this.runSeconds)} · Safely frozen`;
    }

    this.ui.pauseOverlay.classList.toggle('hidden', !this.userPaused);
    this.ui.pauseBtn.classList.toggle('is-active', this.userPaused);
    this.ui.mobilePauseBtn.classList.toggle('is-off', this.userPaused);
    this.ui.pauseLabel.textContent = this.userPaused ? 'Resume' : 'Pause';

    this._syncSystemAudioMute();

    if (this.gameplayStarted) {
      if (this.userPaused) this.sdk.gameplayStop();
      else this.sdk.gameplayStart();
    }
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

    // Shift sunlit orchard theme per level (cycles 4 warm palettes)
    const themeIdx = ((level - 1) % 4) + 1;
    document.body.dataset.levelTheme = String(themeIdx);

    if (level >= 2) this.unlockedTiers.add(5);
    if (level >= 4) this.unlockedTiers.add(6);

    if (this.evoEls.length !== this.maxTier + 1) {
      this._buildEvolutionLadder();
    }

    this._resetDropTimer();
    this._syncLevelUI();
  }

  _resetDropTimer() {
    this.dropTimer = this.dropTimerMax;
    this.lastTickSec = Math.ceil(this.dropWarnAt) + 1;
  }

  _startNewRun(isInitial = false) {
    this.physics.reset();
    this.effects.reset();
    this.score = 0;
    this.stageScore = 0;
    this.levelCleared = false;
    this.newBestThisRun = false;
    this.gameOver = false;
    this.userPaused = false;
    this.systemPaused = false;
    this.rankModalOpen = false;
    this.comboCount = 0;
    this.comboTimer = 0;
    this.dropCooldown = 0;

    this.runSeconds = 0;
    this.lastTimeLabel = '';
    this.lastRunRank = 0;
    this.runRecordId = `run_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;

    this.adRevivesUsed = 0;
    this.shareBonusClaimed = false;
    this.extraChances = 0;
    this._setSliceMode(false);

    this.freeCharges = { shake: 1, slice: 1, swap: 1 };
    this.unlockedTiers = new Set([0, 1, 2, 3, 4]);
    this._applyLevelConfig(1);

    this.currentTier = Math.floor(Math.random() * 3);
    this.nextTier = pickRandomDropTier(this.level);
    this.aimX = JAR.width / 2;

    if (!isInitial) {
      this.gameplayStarted = true;
      this.sdk.gameplayStart();
    }

    this.ui.pauseOverlay.classList.add('hidden');
    this.ui.pauseBtn.classList.remove('is-active');
    this.ui.mobilePauseBtn.classList.remove('is-off');
    this.ui.pauseLabel.textContent = 'Pause';
    this.ui.gameOverModal.classList.add('hidden');
    this.ui.rankModal.classList.add('hidden');
    this.ui.levelClearModal.classList.add('hidden');
    this._syncSystemAudioMute();
    this._syncScores(false);
    this._syncTimeUI(true);
    this._syncRankBadge();
    this._syncNextPreview();
    this._syncPowerUpBadges();
    this._syncShareUI();
    this._syncEvolutionLadder();
  }

  dropCurrentFruit(autoDropped = false) {
    if (this.dropCooldown > 0 || this.gameOver || this.levelCleared || this.paused || this.sliceMode) return;

    if (!this.hasDroppedOnce) {
      this.hasDroppedOnce = true;
      this.ui.dropHint.classList.add('hidden');
    }
    if (!this.gameplayStarted) {
      this.gameplayStarted = true;
      this.sdk.gameplayStart();
    }

    this.physics.spawnFruit(this.currentTier, this.aimX, JAR.dropY, {
      vx: (Math.random() - 0.5) * 14,
      vy: autoDropped ? 90 : 40,
    });
    this.sound.playDrop();

    this.currentTier = this.nextTier;
    this.nextTier = pickRandomDropTier(this.level);
    this.dropCooldown = Math.max(0.28, 0.42 / Math.sqrt(this.difficultyFactor));
    this._resetDropTimer();

    const r = getScaledRadius(this.currentTier, this.level);
    this.aimX = Math.max(JAR.wallPad + r + 2, Math.min(JAR.width - JAR.wallPad - r - 2, this.aimX));

    this._syncNextPreview();
  }

  handleMerge(body, tier, x, y) {
    this.comboCount = this.comboTimer > 0 ? this.comboCount + 1 : 1;
    this.comboTimer = 1.15;

    const fruit = FRUITS[tier];
    const mult = 1 + Math.min(4, this.comboCount - 1) * 0.25;
    const pts = Math.round(fruit.score * mult);
    this._addScore(pts);

    this.sound.playMerge(tier, this.comboCount);
    this.effects.spawnMergeBurst(x, y, body.r, fruit.juice, pts, this.comboCount);
    this.effects.triggerShake(Math.min(10, 2.5 + tier * 0.65), 0.16);

    if (!this.unlockedTiers.has(tier)) {
      this.unlockedTiers.add(tier);
      this._syncEvolutionLadder(tier);
      if (tier >= 6) {
        this.sound.playFanfare();
        this.effects.spawnCelebration(x, y, `${fruit.name.toUpperCase()}!`);
        this.sdk.happytime();
      }
    }
  }

  handleSuperHarvest(x, y, tier = this.maxTier) {
    const topFruit = FRUITS[tier] || FRUITS[this.maxTier];
    const bonus = topFruit.score * 2;
    this._addScore(bonus);
    this.sound.playFanfare();
    this.effects.spawnCelebration(x, y, `SUPER HARVEST +${bonus.toLocaleString()}!`);
    this.effects.triggerShake(13, 0.4);
    this.sdk.happytime();
  }

  _addScore(delta) {
    this.score += delta;
    this.stageScore += delta;
    if (this.score > this.bestScore) {
      this.bestScore = this.score;
      this.newBestThisRun = true;
      this.sdk.saveData(STORAGE_BEST_KEY, this.bestScore);
    }
    this._syncScores(true);

    if (!this.levelCleared && !this.gameOver && this.stageScore >= this.stageTarget) {
      this._triggerLevelClear();
    }
  }

  _triggerLevelClear() {
    this.levelCleared = true;
    this._setSliceMode(false);
    this.pointerDown = false;
    this.keysDown.left = false;
    this.keysDown.right = false;

    this.sound.playLevelClear();
    this.effects.spawnCelebration(JAR.width / 2, JAR.height * 0.38, `LEVEL ${this.level} CLEAR!`);
    this.effects.triggerShake(9, 0.3);
    this.sdk.happytime();
    this.sdk.gameplayStop();

    const nextLv = this.level + 1;
    const nextGoal = getStageTarget(nextLv);
    const nextDiff = getDifficultyFactor(nextLv);
    const nextTimer = getLevelDropTimer(nextLv);
    const nextMaxTier = getLevelMaxTier(nextLv);
    const newFruit = nextMaxTier > this.maxTier ? FRUITS[nextMaxTier] : null;
    const fruitNote = newFruit
      ? `New Fruit: ${newFruit.name} (+${newFruit.score.toLocaleString()}) · `
      : '';

    this.ui.levelClearTitle.textContent = `Level ${this.level} Cleared!`;
    this.ui.lcTotalScore.textContent = this.score.toLocaleString();
    this.ui.lcNextGoal.textContent = nextGoal.toLocaleString();
    this.ui.lcDiffNote.innerHTML = `<strong>Level ${nextLv} · Difficulty +30% (${nextDiff.toFixed(1)}×)</strong><span>${fruitNote}Timer ${nextTimer}s · Power-Ups &amp; Ad Revive Refilled!</span>`;
    this.ui.nextLevelBtn.textContent = `Enter Level ${nextLv} ▶`;

    setTimeout(() => {
      if (this.levelCleared && !this.gameOver) {
        this.ui.levelClearModal.classList.remove('hidden');
      }
    }, 450);
  }

  async _advanceToNextLevel() {
    if (!this.levelCleared) return;
    await this.sdk.showMidgameAd();

    this.physics.reset();
    this.effects.reset();
    this.stageScore = 0;
    this.levelCleared = false;
    this.comboCount = 0;
    this.comboTimer = 0;
    this.dropCooldown = 0;
    this.adRevivesUsed = 0; // Refresh Watch-Ad 2nd Chance once per level

    // Reward player by refilling 1 free charge of each power-up for the harder stage!
    this.freeCharges = {
      shake: Math.max(1, this.freeCharges.shake),
      slice: Math.max(1, this.freeCharges.slice),
      swap: Math.max(1, this.freeCharges.swap),
    };

    const prevMax = this.maxTier;
    this._applyLevelConfig(this.level + 1);
    this.currentTier = pickRandomDropTier(this.level);
    this.nextTier = pickRandomDropTier(this.level);
    this.aimX = JAR.width / 2;

    this.ui.levelClearModal.classList.add('hidden');
    this._syncScores(false);
    this._syncNextPreview();
    this._syncPowerUpBadges();
    this._syncEvolutionLadder();
    const unlockedNew = this.maxTier > prevMax ? FRUITS[this.maxTier] : null;
    this._showToast(
      unlockedNew
        ? `Level ${this.level} · New Fruit: ${unlockedNew.name}!`
        : `Level ${this.level} Started · Difficulty ${this.difficultyFactor.toFixed(1)}×!`
    );
    this.sdk.gameplayStart();
  }

  async _handleShareBonus(reviveNow = false) {
    this.sound.unlock();
    const res = await this.sdk.shareGame({
      title: 'Orchard Drop',
      score: this.score,
      bestScore: this.bestScore,
    });
    if (!res || !res.shared) return;

    if (!this.shareBonusClaimed) {
      this.shareBonusClaimed = true;
      this.sound.playShareBonus();

      if (reviveNow && this.gameOver) {
        this._syncShareUI();
        this._showToast(res.copied ? 'Link copied! +1 Extra Chance activated!' : 'Shared! +1 Extra Chance activated!');
        this._performRevive('share');
        return;
      }

      this.extraChances += 1;
      this._syncShareUI();
      this._showToast(res.copied ? 'Link copied! +1 Extra Chance unlocked!' : 'Shared! +1 Extra Chance unlocked!');
      this.effects.spawnCelebration(JAR.width / 2, JAR.height * 0.35, '+1 EXTRA CHANCE!');
      return;
    }

    this._showToast(res.copied ? 'Challenge link copied! Share with friends!' : 'Thanks for sharing Orchard Drop!');
  }

  async _usePowerUp(kind) {
    this.sound.unlock();
    if (this.paused || this.gameOver || this.levelCleared) return;

    if (kind === 'slice' && this.sliceMode) {
      this._setSliceMode(false);
      return;
    }

    if (kind === 'slice' && this.physics.bodies.length === 0) return;
    if (kind === 'shake' && this.physics.bodies.length === 0) return;

    const hasFree = this.freeCharges[kind] > 0;
    if (hasFree) {
      if (kind === 'slice') {
        this._setSliceMode(true);
        return;
      }
      this.freeCharges[kind] -= 1;
      this._syncPowerUpBadges();
      this._triggerPowerAction(kind);
      return;
    }

    const labels = { shake: 'Shake Crate', slice: 'Juicy Slice', swap: 'Swap Fruit' };
    const res = await this.sdk.showRewardedAd(labels[kind]);
    if (!res.rewarded) return;

    if (kind === 'slice') {
      this.freeCharges.slice = 1;
      this._syncPowerUpBadges();
      this._setSliceMode(true);
    } else {
      this._triggerPowerAction(kind);
    }
  }

  _triggerPowerAction(kind) {
    if (kind === 'shake') {
      this.physics.applyShake();
      this.effects.triggerCrateRattle();
      this.sound.playShake();
    } else if (kind === 'swap') {
      const tmp = this.currentTier;
      this.currentTier = this.nextTier;
      this.nextTier = tmp === this.currentTier ? pickRandomDropTier(this.level) : tmp;
      const r = getScaledRadius(this.currentTier, this.level);
      this.aimX = Math.max(JAR.wallPad + r + 2, Math.min(JAR.width - JAR.wallPad - r - 2, this.aimX));
      // Give a fair buffer above red warning threshold when swapping late
      if (this.dropTimer < this.dropWarnAt) {
        this.dropTimer = Math.min(this.dropTimerMax, this.dropWarnAt + 0.6);
        this.lastTickSec = Math.ceil(this.dropWarnAt) + 1;
      }
      this.sound.playSwap();
      this._syncNextPreview();
    }
  }

  _setSliceMode(active) {
    this.sliceMode = active;
    this.hoveredBodyId = null;
    this.ui.btnSlice.classList.toggle('active', active);
    this.ui.sliceBanner.classList.toggle('hidden', !active);
    this.canvas.style.cursor = active ? 'pointer' : 'crosshair';
  }

  _executeSlice(body) {
    if (this.freeCharges.slice > 0) {
      this.freeCharges.slice -= 1;
    }
    this.physics.removeBodyById(body.id);
    const fruit = FRUITS[body.tier];
    this.effects.spawnSliceBurst(body.x, body.y, body.r, fruit.juice);
    this.effects.triggerShake(6, 0.16);
    this.sound.playSlice();
    this._setSliceMode(false);
    this._syncPowerUpBadges();
  }

  triggerGameOver() {
    if (this.gameOver || this.levelCleared) return;
    this.gameOver = true;
    this._setSliceMode(false);
    this.sound.playGameOver();
    this.sdk.gameplayStop();

    this.lastRunRank = this._recordCurrentRun();

    this.ui.finalScore.textContent = this.score.toLocaleString();
    this.ui.finalTime.textContent = formatDuration(this.runSeconds);
    this.ui.finalBest.textContent = this.bestScore.toLocaleString();
    this.ui.newBestRibbon.classList.toggle('hidden', !this.newBestThisRun || this.score === 0);

    if (this.lastRunRank > 0) {
      this.ui.finalRankBadge.textContent = `★ Rank #${this.lastRunRank} · Saved to Top 10!`;
      this.ui.finalRankBadge.classList.remove('hidden');
    } else {
      this.ui.finalRankBadge.classList.add('hidden');
    }

    // Show appropriate Extra Chance / Share / Ad revive buttons
    this.ui.useExtraChanceBtn.classList.toggle('hidden', this.extraChances <= 0);
    this.ui.shareReviveBtn.classList.toggle('hidden', this.shareBonusClaimed || this.extraChances > 0);
    this.ui.reviveBtn.classList.toggle('hidden', this.adRevivesUsed >= 1);

    this.ui.gameOverModal.classList.remove('hidden');
  }

  _loadRankEntries() {
    const raw = this.sdk.loadData(STORAGE_RANK_KEY, []);
    if (!Array.isArray(raw)) return [];
    return raw
      .filter((e) => e && typeof e.score === 'number' && e.score > 0)
      .map((e) => ({
        id: String(e.id || `${e.ts || 0}_${e.score}`),
        score: Math.round(e.score),
        level: Math.max(1, Math.round(e.level || 1)),
        durationSec: Math.max(0, Math.round(e.durationSec || 0)),
        date: String(e.date || formatShortDate(e.ts)),
        ts: Number(e.ts || 0),
      }))
      .sort((a, b) => b.score - a.score || a.durationSec - b.durationSec || a.ts - b.ts)
      .slice(0, 10);
  }

  _recordCurrentRun() {
    if (this.score <= 0) return 0;
    const entry = {
      id: this.runRecordId || `run_${Date.now()}`,
      score: Math.round(this.score),
      level: Math.max(1, this.level),
      durationSec: Math.max(1, Math.round(this.runSeconds)),
      date: formatShortDate(Date.now()),
      ts: Date.now(),
    };
    const next = this.rankEntries.filter((e) => e.id !== entry.id);
    next.push(entry);
    next.sort((a, b) => b.score - a.score || a.durationSec - b.durationSec || a.ts - b.ts);
    this.rankEntries = next.slice(0, 10);
    this.sdk.saveData(STORAGE_RANK_KEY, this.rankEntries);
    this._syncRankBadge();
    const idx = this.rankEntries.findIndex((e) => e.id === entry.id);
    return idx >= 0 ? idx + 1 : 0;
  }

  _syncRankBadge() {
    if (!this.ui || !this.ui.rankTopTag) return;
    if (this.rankEntries.length > 0) {
      this.ui.rankTopTag.textContent = `#1 ${formatCompact(this.rankEntries[0].score)}`;
    } else {
      this.ui.rankTopTag.textContent = 'TOP 10';
    }
  }

  _syncTimeUI(force = false) {
    const label = formatDuration(this.runSeconds);
    if (!force && label === this.lastTimeLabel) return;
    this.lastTimeLabel = label;
    if (this.ui.timeValue) this.ui.timeValue.textContent = label;
    if (this.ui.mobileTime) this.ui.mobileTime.textContent = `⏱ ${label}`;
  }

  _renderRankTable() {
    if (!this.ui.rankList) return;
    this.ui.rankList.innerHTML = '';
    if (!this.rankEntries.length) {
      const empty = document.createElement('div');
      empty.className = 'rank-empty';
      empty.textContent = 'No records yet! Finish a run to save your score, level, and play time.';
      this.ui.rankList.appendChild(empty);
      return;
    }
    this.rankEntries.forEach((entry, i) => {
      const row = document.createElement('div');
      const isCurrent = entry.id === this.runRecordId && this.score > 0;
      row.className = `rank-row${isCurrent ? ' rank-row--current' : ''}`;

      const rankCell = document.createElement('span');
      const badge = document.createElement('span');
      badge.className = `rank-badge${i < 3 ? ` rank-badge--${i + 1}` : ''}`;
      badge.textContent = String(i + 1);
      rankCell.appendChild(badge);

      const scoreCell = document.createElement('span');
      scoreCell.className = 'rank-score';
      scoreCell.textContent = entry.score.toLocaleString();
      if (isCurrent) {
        const tag = document.createElement('span');
        tag.className = 'rank-now-tag';
        tag.textContent = 'NOW';
        scoreCell.appendChild(tag);
      }

      const lvCell = document.createElement('span');
      lvCell.className = 'rank-lv';
      lvCell.textContent = `Lv.${entry.level}`;

      const timeCell = document.createElement('span');
      timeCell.className = 'rank-time';
      timeCell.textContent = formatDuration(entry.durationSec);

      const dateCell = document.createElement('span');
      dateCell.className = 'rank-date';
      dateCell.textContent = entry.date;

      row.append(rankCell, scoreCell, lvCell, timeCell, dateCell);
      this.ui.rankList.appendChild(row);
    });
  }

  _openRankModal() {
    this.rankModalOpen = true;
    this.pointerDown = false;
    this.keysDown.left = false;
    this.keysDown.right = false;
    this._renderRankTable();
    this.ui.rankModal.classList.remove('hidden');
  }

  _closeRankModal() {
    if (!this.rankModalOpen) return;
    this.rankModalOpen = false;
    this.lastFrameTime = performance.now();
    this.ui.rankModal.classList.add('hidden');
  }

  _performRevive() {
    const removed = this.physics.clearTopFruits(0.42);
    for (const b of removed) {
      const f = FRUITS[b.tier];
      this.effects.spawnSliceBurst(b.x, b.y, b.r, f.juice);
    }
    this.gameOver = false;
    this._resetDropTimer();
    this.ui.gameOverModal.classList.add('hidden');
    this.sound.playFanfare();
    this.effects.triggerShake(8, 0.24);
    this.sdk.gameplayStart();
  }

  _showToast(message) {
    if (!this.ui.toastBanner) return;
    this.ui.toastBanner.textContent = message;
    this.ui.toastBanner.classList.remove('hidden');
    if (this.toastTimer) clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => {
      this.ui.toastBanner.classList.add('hidden');
    }, 2600);
  }

  _syncLevelUI() {
    this.ui.levelBadge.textContent = `LEVEL ${this.level}`;
    this.ui.diffBadge.textContent = `${this.difficultyFactor.toFixed(1)}× Speed`;
    this.ui.mobileLevelBadge.textContent = `LV.${this.level}`;
    this.ui.mobileGoal.textContent = formatCompact(this.stageTarget);
    this._syncStageProgress();
  }

  _syncStageProgress() {
    const clamped = Math.min(this.stageScore, this.stageTarget);
    const pct = Math.max(0, Math.min(100, (clamped / this.stageTarget) * 100));
    this.ui.stageProgressText.textContent = `${clamped.toLocaleString()} / ${this.stageTarget.toLocaleString()}`;
    this.ui.stageProgressFill.style.width = `${pct.toFixed(1)}%`;
    this.ui.mobileStageBar.style.width = `${pct.toFixed(1)}%`;
  }

  _syncScores(animate) {
    const s = this.score.toLocaleString();
    const b = this.bestScore.toLocaleString();
    this.ui.scoreValue.textContent = s;
    this.ui.bestValue.textContent = b;
    this.ui.mobileScore.textContent = s;
    this._syncStageProgress();

    if (animate) {
      this.ui.scoreValue.classList.remove('bump');
      void this.ui.scoreValue.offsetWidth;
      this.ui.scoreValue.classList.add('bump');
      setTimeout(() => this.ui.scoreValue.classList.remove('bump'), 150);
    }
  }

  _syncNextPreview() {
    const fruit = FRUITS[this.nextTier];
    const sprite = this.sprites[this.nextTier];
    this.ui.nextName.textContent = fruit.name;

    for (const canvas of [this.ui.nextCanvas, this.ui.mobileNextCanvas]) {
      const g = canvas.getContext('2d');
      g.clearRect(0, 0, canvas.width, canvas.height);
      const pad = canvas.width * 0.14;
      const size = canvas.width - pad * 2;
      g.drawImage(sprite.canvas, pad, pad, size, size);
      g.save();
      g.translate(canvas.width / 2, canvas.height / 2);
      drawFruitFace(g, size * 0.34, 'idle', false);
      g.restore();
    }
  }

  _syncPowerUpBadges() {
    const map = [
      ['shake', this.ui.badgeShake],
      ['slice', this.ui.badgeSlice],
      ['swap', this.ui.badgeSwap],
    ];
    for (const [k, el] of map) {
      const count = this.freeCharges[k];
      if (count > 0) {
        el.textContent = String(count);
        el.classList.remove('ad');
      } else {
        el.textContent = '▶ AD';
        el.classList.add('ad');
      }
    }
  }

  _syncShareUI() {
    const available = !this.shareBonusClaimed;
    this.ui.shareBtn.classList.toggle('claimed', !available);
    if (this.extraChances > 0) {
      this.ui.shareBtnLabel.textContent = 'Extra Chance';
      this.ui.shareBtnBadge.textContent = 'READY ★';
    } else if (this.shareBonusClaimed) {
      this.ui.shareBtnLabel.textContent = 'Share Score';
      this.ui.shareBtnBadge.textContent = 'USED ✓';
    } else {
      this.ui.shareBtnLabel.textContent = 'Share Game';
      this.ui.shareBtnBadge.textContent = '+1 CHANCE';
    }
    this.ui.mobileShareDot.classList.toggle('hidden', !available);
  }

  _syncEvolutionLadder(justUnlockedTier = -1) {
    const activeTotal = this.maxTier + 1;
    let unlockedInStage = 0;
    for (let i = 0; i < activeTotal; i++) {
      if (this.unlockedTiers.has(i)) unlockedInStage += 1;
    }
    this.ui.evoCount.textContent = `${unlockedInStage} / ${activeTotal}`;
    this.evoEls.forEach((el, idx) => {
      const unlocked = this.unlockedTiers.has(idx);
      el.classList.toggle('unlocked', unlocked);
      el.classList.toggle('locked', !unlocked);
      if (idx === justUnlockedTier) {
        el.classList.add('just-unlocked');
        setTimeout(() => el.classList.remove('just-unlocked'), 900);
      }
    });
  }

  _syncAudioUI() {
    const bgmOff = this.sound.musicMuted;
    const sfxOff = this.sound.sfxMuted;
    this.ui.musicLabel.textContent = bgmOff ? 'BGM Off' : 'BGM';
    this.ui.musicBtn.classList.toggle('is-off', bgmOff);
    this.ui.mobileMusicBtn.classList.toggle('is-off', bgmOff);
    this.ui.pauseMusicBtn.textContent = bgmOff ? '♪ BGM Off' : '♪ BGM On';
    this.ui.pauseMusicBtn.classList.toggle('is-off', bgmOff);

    this.ui.muteLabel.textContent = sfxOff ? 'SFX Off' : 'SFX';
    this.ui.muteBtn.classList.toggle('is-off', sfxOff);
    this.ui.pauseSfxBtn.textContent = sfxOff ? '🔇 SFX Off' : '🔊 SFX On';
    this.ui.pauseSfxBtn.classList.toggle('is-off', sfxOff);
  }

  loop(now) {
    const rawDt = Math.min(0.05, Math.max(0, (now - this.lastFrameTime) / 1000));
    this.lastFrameTime = now;

    if (!this.paused) {
      this.elapsed += rawDt;

      if (!this.gameOver && !this.levelCleared) {
        // Track active gameplay duration (freezes when paused, modal open, or stage cleared)
        this.runSeconds += rawDt;
        this._syncTimeUI();

        // Keyboard aiming
        const moveSpeed = 320;
        if (this.keysDown.left) this.aimX -= moveSpeed * rawDt;
        if (this.keysDown.right) this.aimX += moveSpeed * rawDt;
        const r = getScaledRadius(this.currentTier, this.level);
        this.aimX = Math.max(JAR.wallPad + r + 2, Math.min(JAR.width - JAR.wallPad - r - 2, this.aimX));

        if (this.dropCooldown > 0) this.dropCooldown = Math.max(0, this.dropCooldown - rawDt);
        if (this.comboTimer > 0) {
          this.comboTimer = Math.max(0, this.comboTimer - rawDt);
          if (this.comboTimer <= 0) this.comboCount = 0;
        }

        // Dynamic auto-drop countdown (10s Lv.1, +30% faster each level; pauses during Slice Mode)
        if (!this.sliceMode && this.dropCooldown <= 0.08) {
          this.dropTimer = Math.max(0, this.dropTimer - rawDt);
          if (this.dropTimer <= this.dropWarnAt && this.dropTimer > 0) {
            const secLeft = Math.ceil(this.dropTimer);
            if (secLeft < this.lastTickSec && secLeft >= 1) {
              this.lastTickSec = secLeft;
              this.sound.playTick(secLeft);
            }
          }
          if (this.dropTimer <= 0) {
            this.dropCurrentFruit(true);
          }
        }

        // Fixed 60Hz physics accumulator
        this.accumulator += rawDt;
        const fixedDt = 1 / 60;
        let steps = 0;
        while (this.accumulator >= fixedDt && steps < 4) {
          this.physics.step(fixedDt);
          this.accumulator -= fixedDt;
          steps++;
        }
      }

      this.effects.update(rawDt);

      // Gentle crate tilt animation during Shake
      if (Math.abs(this.effects.crateTilt) > 0.0005) {
        this.crateFrame.style.transform = `rotate(${(this.effects.crateTilt * 14).toFixed(2)}deg)`;
      } else {
        this.crateFrame.style.transform = '';
      }
    }

    this.render();
    requestAnimationFrame((t) => this.loop(t));
  }

  _roundedRectPath(ctx, x, y, w, h, r) {
    if (typeof ctx.roundRect === 'function') {
      ctx.roundRect(x, y, w, h, r);
      return;
    }
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  _drawDropTimerHud(ctx) {
    if (this.gameOver || this.levelCleared) return;

    const secs = Math.max(0, Math.ceil(this.dropTimer));
    const isWarn = this.dropTimer <= this.dropWarnAt;
    const frac = Math.max(0, Math.min(1, this.dropTimer / this.dropTimerMax));
    const pulse = isWarn ? 1 + 0.08 * Math.abs(Math.sin(this.elapsed * Math.PI * 2.2)) : 1;

    // Top-right Countdown Pill inside drop zone
    const pillW = 68;
    const pillH = 28;
    const cx = JAR.width - JAR.wallPad - 8 - pillW / 2;
    const cy = 24;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(pulse, pulse);

    ctx.beginPath();
    this._roundedRectPath(ctx, -pillW / 2, -pillH / 2, pillW, pillH, 14);
    ctx.fillStyle = isWarn ? '#DF3B3B' : 'rgba(255, 251, 242, 0.92)';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = isWarn ? '#A11D1D' : 'rgba(158, 93, 46, 0.34)';
    ctx.stroke();

    const ringX = -pillW / 2 + 15;
    ctx.beginPath();
    ctx.arc(ringX, 0, 8, 0, Math.PI * 2);
    ctx.strokeStyle = isWarn ? 'rgba(255, 255, 255, 0.32)' : 'rgba(158, 93, 46, 0.2)';
    ctx.lineWidth = 2.6;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(ringX, 0, 8, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * frac);
    ctx.strokeStyle = isWarn ? '#FFFFFF' : '#EB6B1C';
    ctx.lineWidth = 2.6;
    ctx.lineCap = 'round';
    ctx.stroke();

    ctx.font = '800 13.5px "Fredoka", "Nunito", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = isWarn ? '#FFFFFF' : '#5C3317';
    ctx.fillText(`${secs}s`, 10, 0.5);
    ctx.restore();

    // Top-left Extra Chance Shield Badge (if unlocked via Share) OR Level pill on Level 2+
    if (this.extraChances > 0) {
      const bw = 96;
      const bh = 26;
      const bx = JAR.wallPad + 8 + bw / 2;
      ctx.save();
      ctx.translate(bx, cy);
      ctx.beginPath();
      this._roundedRectPath(ctx, -bw / 2, -bh / 2, bw, bh, 13);
      ctx.fillStyle = '#3D9E38';
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#256B24';
      ctx.stroke();
      ctx.font = '800 11px "Fredoka", "Nunito", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#FFFFFF';
      ctx.fillText('★ +1 CHANCE', 0, 0.5);
      ctx.restore();
    } else if (this.level >= 2) {
      const bw = 72;
      const bh = 26;
      const bx = JAR.wallPad + 8 + bw / 2;
      ctx.save();
      ctx.translate(bx, cy);
      ctx.beginPath();
      this._roundedRectPath(ctx, -bw / 2, -bh / 2, bw, bh, 13);
      ctx.fillStyle = 'rgba(245, 185, 34, 0.92)';
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = 'rgba(186, 120, 5, 0.65)';
      ctx.stroke();
      ctx.font = '800 11.5px "Fredoka", "Nunito", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#4A2406';
      ctx.fillText(`LV.${this.level}`, 0, 0.5);
      ctx.restore();
    }
  }

  render() {
    const ctx = this.ctx;
    ctx.save();
    ctx.scale(this.dpr, this.dpr);

    ctx.clearRect(0, 0, JAR.width, JAR.height);

    const shake = this.effects.getShakeOffset();
    ctx.translate(shake.x, shake.y);

    const dangerY = this.physics.dangerY;

    // Subtle wooden plank inner wall tint
    ctx.fillStyle = 'rgba(201, 134, 76, 0.09)';
    ctx.fillRect(0, 0, JAR.wallPad, JAR.height);
    ctx.fillRect(JAR.width - JAR.wallPad, 0, JAR.wallPad, JAR.height);
    ctx.fillRect(0, JAR.height - JAR.floorPad, JAR.width, JAR.floorPad);

    // Top drop zone tint (soft red alert glow when in final warning half!)
    const isDropWarn = !this.gameOver && !this.levelCleared && !this.sliceMode && this.dropTimer <= this.dropWarnAt;
    const warnFlash = isDropWarn ? 0.5 + 0.5 * Math.sin(this.elapsed * 12) : 0;
    ctx.fillStyle = isDropWarn
      ? `rgba(223, 59, 59, ${0.09 + warnFlash * 0.09})`
      : 'rgba(253, 224, 176, 0.28)';
    ctx.fillRect(JAR.wallPad, 0, JAR.width - JAR.wallPad * 2, dangerY);

    // Danger dashed line (lowers slightly on higher levels!)
    const danger = this.physics.maxDangerRatio;
    const pulse = danger > 0.15 ? 0.5 + 0.5 * Math.sin(this.elapsed * 14) : 0;
    ctx.save();
    ctx.setLineDash([8, 7]);
    ctx.lineWidth = danger > 0.15 ? 3 : 2;
    ctx.strokeStyle =
      danger > 0.15
        ? `rgba(223, 59, 59, ${0.55 + pulse * 0.45})`
        : 'rgba(158, 93, 46, 0.28)';
    ctx.beginPath();
    ctx.moveTo(JAR.wallPad + 4, dangerY);
    ctx.lineTo(JAR.width - JAR.wallPad - 4, dangerY);
    ctx.stroke();
    ctx.restore();

    // Danger countdown bar when a fruit sits over the line
    if (danger > 0.18 && !this.gameOver && !this.levelCleared) {
      const barW = (JAR.width - 48) * danger;
      ctx.fillStyle = 'rgba(223, 59, 59, 0.18)';
      ctx.fillRect(24, dangerY - 6, JAR.width - 48, 4);
      ctx.fillStyle = '#DF3B3B';
      ctx.fillRect(24, dangerY - 6, barW, 4);
    }

    // Aim drop guide & held fruit (with red warning ring & shiver in warning zone!)
    if (!this.gameOver && !this.levelCleared && !this.sliceMode && this.dropCooldown <= 0.08) {
      const sprite = this.sprites[this.currentTier];
      const curR = getScaledRadius(this.currentTier, this.level);
      const curScale = curR / sprite.radius;
      const bob = Math.sin(this.elapsed * 4.2) * 2.5;
      const shiver = isDropWarn && this.dropTimer <= Math.min(3.0, this.dropWarnAt * 0.65) ? Math.sin(this.elapsed * 52) * 2.6 : 0;
      const drawX = this.aimX + shiver;
      const dropY = JAR.dropY + bob;

      // Vertical drop guideline (turns vivid red in warning zone!)
      ctx.save();
      ctx.setLineDash([5, 6]);
      ctx.strokeStyle = isDropWarn
        ? `rgba(223, 59, 59, ${0.48 + warnFlash * 0.42})`
        : 'rgba(138, 94, 60, 0.28)';
      ctx.lineWidth = isDropWarn ? 2.6 : 2;
      ctx.beginPath();
      ctx.moveTo(this.aimX, dropY + curR + 4);
      ctx.lineTo(this.aimX, JAR.height - JAR.floorPad);
      ctx.stroke();
      ctx.restore();

      // Red countdown halo around the held fruit
      if (isDropWarn) {
        const warnFrac = Math.max(0, this.dropTimer / this.dropWarnAt);
        ctx.save();
        ctx.translate(drawX, dropY);
        ctx.beginPath();
        ctx.arc(0, 0, curR + 6, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(223, 59, 59, 0.22)';
        ctx.lineWidth = 4;
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(0, 0, curR + 6, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * warnFrac);
        ctx.strokeStyle = '#DF3B3B';
        ctx.lineWidth = 4;
        ctx.lineCap = 'round';
        ctx.stroke();
        ctx.restore();
      }

      // Held fruit preview
      ctx.save();
      ctx.translate(drawX, dropY);
      ctx.drawImage(sprite.canvas, -sprite.half * curScale, -sprite.half * curScale, sprite.size * curScale, sprite.size * curScale);
      drawFruitFace(
        ctx,
        curR,
        isDropWarn ? 'worried' : 'idle',
        !isDropWarn && Math.sin(this.elapsed * 1.4) > 0.97
      );
      ctx.restore();
    }

    // All physics fruit bodies
    for (const b of this.physics.bodies) {
      const sprite = this.sprites[b.tier];
      const spScale = b.r / sprite.radius;
      const blink = Math.sin(this.elapsed * 1.2 + b.blinkPhase) > 0.975;

      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.rotate(b.angle);
      ctx.scale(b.scaleX, b.scaleY);
      ctx.drawImage(sprite.canvas, -sprite.half * spScale, -sprite.half * spScale, sprite.size * spScale, sprite.size * spScale);
      drawFruitFace(ctx, b.r, b.mood, blink);
      ctx.restore();

      // Slice mode highlight ring
      if (this.sliceMode) {
        const isHovered = b.id === this.hoveredBodyId;
        ctx.save();
        ctx.strokeStyle = isHovered ? '#EB6B1C' : 'rgba(235, 107, 28, 0.42)';
        ctx.lineWidth = isHovered ? 3.5 : 2;
        ctx.setLineDash([6, 4]);
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.r + (isHovered ? 5 : 2), 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    }

    // Drop timer pill & Extra Chance badge
    this._drawDropTimerHud(ctx);

    // Particles, shockwaves & score popups
    this.effects.draw(ctx);

    ctx.restore();
  }
}

window.addEventListener('DOMContentLoaded', () => {
  new OrchardDropGame();
});
