/**
 * Orchard Drop — Main Game Loop, Controls, Power-Ups & Multi-Platform Monetization
 */

import { PlatformSDK } from '../../../packages/platform-sdk/src/index.js';
import { FRUITS, MAX_DROP_TIER, pickRandomDropTier, bakeFruitSprites, drawFruitFace } from './fruits.js';
import { SoundEngine } from './audio.js';
import { PhysicsWorld, JAR } from './physics.js';
import { EffectsManager } from './effects.js';

const STORAGE_BEST_KEY = 'orchard_drop_best_v1';
const STORAGE_MUTE_KEY = 'orchard_drop_mute_v1';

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
        this.paused = true;
      },
      onResume: () => {
        this.paused = false;
        this.lastFrameTime = performance.now();
      },
      onMute: () => this.sound.setSystemMuted(true),
      onUnmute: () => this.sound.setSystemMuted(false),
    });

    const savedMute = this.sdk.loadData(STORAGE_MUTE_KEY, false);
    this.sound = new SoundEngine(savedMute);

    this.physics = new PhysicsWorld({
      onMerge: (body, tier, x, y) => this.handleMerge(body, tier, x, y),
      onSuperHarvest: (x, y) => this.handleSuperHarvest(x, y),
      onCollide: (intensity) => this.sound.playThud(intensity),
      onDangerOverflow: () => this.triggerGameOver(),
    });

    // Game state
    this.score = 0;
    this.bestScore = Number(this.sdk.loadData(STORAGE_BEST_KEY, 0)) || 0;
    this.newBestThisRun = false;
    this.gameOver = false;
    this.paused = false;
    this.hasDroppedOnce = false;
    this.gameplayStarted = false;

    this.aimX = JAR.width / 2;
    this.currentTier = 0;
    this.nextTier = 1;
    this.dropCooldown = 0;
    this.comboCount = 0;
    this.comboTimer = 0;
    this.revivesUsed = 0;

    this.sliceMode = false;
    this.hoveredBodyId = null;
    this.freeCharges = { shake: 1, slice: 1, swap: 1 };
    this.unlockedTiers = new Set([0, 1, 2, 3, 4]);

    this.keysDown = { left: false, right: false };
    this.pointerDown = false;
    this.lastFrameTime = performance.now();
    this.accumulator = 0;
    this.elapsed = 0;

    this._cacheUI();
    this._buildEvolutionLadder();
    this._bindEvents();
    this._startNewRun(true);

    this.sdk.init();
    this._syncMuteUI();

    requestAnimationFrame((t) => this.loop(t));
  }

  _cacheUI() {
    this.ui = {
      scoreValue: document.getElementById('scoreValue'),
      bestValue: document.getElementById('bestValue'),
      mobileScore: document.getElementById('mobileScore'),
      mobileBest: document.getElementById('mobileBest'),
      nextCanvas: document.getElementById('nextCanvas'),
      mobileNextCanvas: document.getElementById('mobileNextCanvas'),
      nextName: document.getElementById('nextName'),
      dropHint: document.getElementById('dropHint'),
      sliceBanner: document.getElementById('sliceBanner'),
      sliceCancelBtn: document.getElementById('sliceCancelBtn'),
      evolutionGrid: document.getElementById('evolutionGrid'),
      evoCount: document.getElementById('evoCount'),
      btnShake: document.getElementById('btnShake'),
      btnSlice: document.getElementById('btnSlice'),
      btnSwap: document.getElementById('btnSwap'),
      badgeShake: document.getElementById('badgeShake'),
      badgeSlice: document.getElementById('badgeSlice'),
      badgeSwap: document.getElementById('badgeSwap'),
      muteBtn: document.getElementById('muteBtn'),
      muteLabel: document.getElementById('muteLabel'),
      mobileMuteBtn: document.getElementById('mobileMuteBtn'),
      restartBtn: document.getElementById('restartBtn'),
      mobileRestartBtn: document.getElementById('mobileRestartBtn'),
      gameOverModal: document.getElementById('gameOverModal'),
      newBestRibbon: document.getElementById('newBestRibbon'),
      finalScore: document.getElementById('finalScore'),
      finalBest: document.getElementById('finalBest'),
      reviveBtn: document.getElementById('reviveBtn'),
      playAgainBtn: document.getElementById('playAgainBtn'),
    };
  }

  _buildEvolutionLadder() {
    this.evoEls = [];
    this.ui.evolutionGrid.innerHTML = '';

    FRUITS.forEach((fruit, idx) => {
      const item = document.createElement('div');
      item.className = 'evo-item ' + (idx <= MAX_DROP_TIER ? 'unlocked' : 'locked');

      const c = document.createElement('canvas');
      c.width = 60;
      c.height = 60;
      const g = c.getContext('2d');
      const sprite = this.sprites[idx];
      const pad = 4;
      g.drawImage(sprite.canvas, pad, pad, 60 - pad * 2, 60 - pad * 2);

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
    const getCanvasPos = (clientX, clientY) => {
      const rect = this.canvas.getBoundingClientRect();
      return {
        x: ((clientX - rect.left) / rect.width) * JAR.width,
        y: ((clientY - rect.top) / rect.height) * JAR.height,
      };
    };

    const updateAim = (x) => {
      const r = FRUITS[this.currentTier].radius;
      const minX = JAR.wallPad + r + 2;
      const maxX = JAR.width - JAR.wallPad - r - 2;
      this.aimX = Math.max(minX, Math.min(maxX, x));
    };

    this.canvas.addEventListener('pointerdown', (e) => {
      this.sound.unlock();
      if (this.paused || this.gameOver) return;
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
      if (this.paused || this.gameOver) return;
      const pos = getCanvasPos(e.clientX, e.clientY);
      if (this.sliceMode) {
        const hit = this.physics.findBodyAt(pos.x, pos.y);
        this.hoveredBodyId = hit ? hit.id : null;
        return;
      }
      updateAim(pos.x);
    });

    this.canvas.addEventListener('pointerup', (e) => {
      if (this.paused || this.gameOver) return;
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

    // Keyboard controls (desktop friendly + CrazyGames standard)
    window.addEventListener('keydown', (e) => {
      this.sound.unlock();
      if (e.key === 'Escape' && this.sliceMode) {
        this._setSliceMode(false);
        return;
      }
      if (this.paused || this.gameOver) return;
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

    // Power-ups
    this.ui.btnShake.addEventListener('click', () => this._usePowerUp('shake'));
    this.ui.btnSlice.addEventListener('click', () => this._usePowerUp('slice'));
    this.ui.btnSwap.addEventListener('click', () => this._usePowerUp('swap'));
    this.ui.sliceCancelBtn.addEventListener('click', () => this._setSliceMode(false));

    // Utility buttons
    const toggleMute = () => {
      this.sound.unlock();
      this.sound.setUserMuted(!this.sound.userMuted);
      this.sdk.saveData(STORAGE_MUTE_KEY, this.sound.userMuted);
      this._syncMuteUI();
    };
    this.ui.muteBtn.addEventListener('click', toggleMute);
    this.ui.mobileMuteBtn.addEventListener('click', toggleMute);

    const requestRestart = async () => {
      this.sound.unlock();
      if (this.score >= 120) {
        await this.sdk.showMidgameAd();
      }
      this._startNewRun(false);
    };
    this.ui.restartBtn.addEventListener('click', requestRestart);
    this.ui.mobileRestartBtn.addEventListener('click', requestRestart);

    this.ui.playAgainBtn.addEventListener('click', async () => {
      this.sound.unlock();
      await this.sdk.showMidgameAd();
      this._startNewRun(false);
    });

    this.ui.reviveBtn.addEventListener('click', async () => {
      this.sound.unlock();
      if (this.revivesUsed >= 1) return;
      const res = await this.sdk.showRewardedAd('2nd Chance');
      if (res.rewarded) {
        this._performRevive();
      }
    });
  }

  _startNewRun(isInitial = false) {
    this.physics.reset();
    this.effects.reset();
    this.score = 0;
    this.newBestThisRun = false;
    this.gameOver = false;
    this.paused = false;
    this.comboCount = 0;
    this.comboTimer = 0;
    this.dropCooldown = 0;
    this.revivesUsed = 0;
    this._setSliceMode(false);

    this.freeCharges = { shake: 1, slice: 1, swap: 1 };
    this.unlockedTiers = new Set([0, 1, 2, 3, 4]);

    this.currentTier = Math.floor(Math.random() * 3); // Friendly start (Cherry/Strawberry/Grape)
    this.nextTier = pickRandomDropTier();
    this.aimX = JAR.width / 2;

    if (!isInitial) {
      this.gameplayStarted = true;
      this.sdk.gameplayStart();
    }

    this.ui.gameOverModal.classList.add('hidden');
    this._syncScores(false);
    this._syncNextPreview();
    this._syncPowerUpBadges();
    this._syncEvolutionLadder();
  }

  dropCurrentFruit() {
    if (this.dropCooldown > 0 || this.gameOver || this.paused || this.sliceMode) return;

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
      vy: 40,
    });
    this.sound.playDrop();

    this.currentTier = this.nextTier;
    this.nextTier = pickRandomDropTier();
    this.dropCooldown = 0.42;

    // Keep aim within bounds for new fruit radius
    const r = FRUITS[this.currentTier].radius;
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
    this.effects.spawnMergeBurst(x, y, fruit.radius, fruit.juice, pts, this.comboCount);
    this.effects.triggerShake(Math.min(10, 2.5 + tier * 0.65), 0.16);

    // Track newly unlocked big fruits!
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

  handleSuperHarvest(x, y) {
    this._addScore(1000);
    this.sound.playFanfare();
    this.effects.spawnCelebration(x, y, 'SUPER HARVEST +1000!');
    this.effects.triggerShake(13, 0.4);
    this.sdk.happytime();
  }

  _addScore(delta) {
    this.score += delta;
    if (this.score > this.bestScore) {
      this.bestScore = this.score;
      this.newBestThisRun = true;
      this.sdk.saveData(STORAGE_BEST_KEY, this.bestScore);
    }
    this._syncScores(true);
  }

  async _usePowerUp(kind) {
    this.sound.unlock();
    if (this.paused || this.gameOver) return;

    if (kind === 'slice' && this.sliceMode) {
      this._setSliceMode(false);
      return;
    }

    if (kind === 'slice' && this.physics.bodies.length === 0) return;
    if (kind === 'shake' && this.physics.bodies.length === 0) return;

    const hasFree = this.freeCharges[kind] > 0;
    if (hasFree) {
      if (kind === 'slice') {
        // Deduct when slice actually executes
        this._setSliceMode(true);
        return;
      }
      this.freeCharges[kind] -= 1;
      this._syncPowerUpBadges();
      this._triggerPowerAction(kind);
      return;
    }

    // No free charge left -> Rewarded Video Ad!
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
      this.nextTier = tmp === this.currentTier ? pickRandomDropTier() : tmp;
      const r = FRUITS[this.currentTier].radius;
      this.aimX = Math.max(JAR.wallPad + r + 2, Math.min(JAR.width - JAR.wallPad - r - 2, this.aimX));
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
    if (this.gameOver) return;
    this.gameOver = true;
    this._setSliceMode(false);
    this.sound.playGameOver();
    this.sdk.gameplayStop();

    this.ui.finalScore.textContent = this.score.toLocaleString();
    this.ui.finalBest.textContent = this.bestScore.toLocaleString();
    this.ui.newBestRibbon.classList.toggle('hidden', !this.newBestThisRun || this.score === 0);
    this.ui.reviveBtn.classList.toggle('hidden', this.revivesUsed >= 1);
    this.ui.gameOverModal.classList.remove('hidden');
  }

  _performRevive() {
    this.revivesUsed += 1;
    const removed = this.physics.clearTopFruits(0.42);
    for (const b of removed) {
      const f = FRUITS[b.tier];
      this.effects.spawnSliceBurst(b.x, b.y, b.r, f.juice);
    }
    this.gameOver = false;
    this.ui.gameOverModal.classList.add('hidden');
    this.sound.playFanfare();
    this.effects.triggerShake(8, 0.24);
    this.sdk.gameplayStart();
  }

  _syncScores(animate) {
    const s = this.score.toLocaleString();
    const b = this.bestScore.toLocaleString();
    this.ui.scoreValue.textContent = s;
    this.ui.bestValue.textContent = b;
    this.ui.mobileScore.textContent = s;
    this.ui.mobileBest.textContent = b;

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

  _syncEvolutionLadder(justUnlockedTier = -1) {
    this.ui.evoCount.textContent = `${this.unlockedTiers.size} / ${FRUITS.length}`;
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

  _syncMuteUI() {
    const muted = this.sound.userMuted;
    this.ui.muteLabel.textContent = muted ? 'Muted' : 'Sound';
    this.ui.muteBtn.style.opacity = muted ? '0.62' : '1';
    this.ui.mobileMuteBtn.style.opacity = muted ? '0.62' : '1';
  }

  loop(now) {
    const rawDt = Math.min(0.05, Math.max(0, (now - this.lastFrameTime) / 1000));
    this.lastFrameTime = now;

    if (!this.paused) {
      this.elapsed += rawDt;

      if (!this.gameOver) {
        // Keyboard aiming
        const moveSpeed = 320;
        if (this.keysDown.left) this.aimX -= moveSpeed * rawDt;
        if (this.keysDown.right) this.aimX += moveSpeed * rawDt;
        const r = FRUITS[this.currentTier].radius;
        this.aimX = Math.max(JAR.wallPad + r + 2, Math.min(JAR.width - JAR.wallPad - r - 2, this.aimX));

        if (this.dropCooldown > 0) this.dropCooldown = Math.max(0, this.dropCooldown - rawDt);
        if (this.comboTimer > 0) {
          this.comboTimer = Math.max(0, this.comboTimer - rawDt);
          if (this.comboTimer <= 0) this.comboCount = 0;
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

  render() {
    const ctx = this.ctx;
    ctx.save();
    ctx.scale(this.dpr, this.dpr);

    // Clear with soft warm jar interior
    ctx.clearRect(0, 0, JAR.width, JAR.height);

    const shake = this.effects.getShakeOffset();
    ctx.translate(shake.x, shake.y);

    // Subtle wooden plank inner wall tint
    ctx.fillStyle = 'rgba(201, 134, 76, 0.09)';
    ctx.fillRect(0, 0, JAR.wallPad, JAR.height);
    ctx.fillRect(JAR.width - JAR.wallPad, 0, JAR.wallPad, JAR.height);
    ctx.fillRect(0, JAR.height - JAR.floorPad, JAR.width, JAR.floorPad);

    // Top drop zone gentle tint
    ctx.fillStyle = 'rgba(253, 224, 176, 0.28)';
    ctx.fillRect(JAR.wallPad, 0, JAR.width - JAR.wallPad * 2, JAR.dangerY);

    // Danger dashed line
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
    ctx.moveTo(JAR.wallPad + 4, JAR.dangerY);
    ctx.lineTo(JAR.width - JAR.wallPad - 4, JAR.dangerY);
    ctx.stroke();
    ctx.restore();

    // Danger countdown bar when a fruit sits over the line
    if (danger > 0.18 && !this.gameOver) {
      const barW = (JAR.width - 48) * danger;
      ctx.fillStyle = 'rgba(223, 59, 59, 0.18)';
      ctx.fillRect(24, JAR.dangerY - 6, JAR.width - 48, 4);
      ctx.fillStyle = '#DF3B3B';
      ctx.fillRect(24, JAR.dangerY - 6, barW, 4);
    }

    // Aim drop guide & held fruit
    if (!this.gameOver && !this.sliceMode && this.dropCooldown <= 0.08) {
      const curFruit = FRUITS[this.currentTier];
      const sprite = this.sprites[this.currentTier];
      const bob = Math.sin(this.elapsed * 4.2) * 2.5;
      const dropY = JAR.dropY + bob;

      // Soft vertical drop guideline
      ctx.save();
      ctx.setLineDash([5, 6]);
      ctx.strokeStyle = 'rgba(138, 94, 60, 0.28)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(this.aimX, dropY + curFruit.radius + 4);
      ctx.lineTo(this.aimX, JAR.height - JAR.floorPad);
      ctx.stroke();
      ctx.restore();

      // Held fruit preview
      ctx.save();
      ctx.translate(this.aimX, dropY);
      ctx.drawImage(sprite.canvas, -sprite.half, -sprite.half, sprite.size, sprite.size);
      drawFruitFace(ctx, curFruit.radius, 'idle', Math.sin(this.elapsed * 1.4) > 0.97);
      ctx.restore();
    }

    // All physics fruit bodies
    for (const b of this.physics.bodies) {
      const sprite = this.sprites[b.tier];
      const blink = Math.sin(this.elapsed * 1.2 + b.blinkPhase) > 0.975;

      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.rotate(b.angle);
      ctx.scale(b.scaleX, b.scaleY);
      ctx.drawImage(sprite.canvas, -sprite.half, -sprite.half, sprite.size, sprite.size);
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

    // Particles, shockwaves & score popups
    this.effects.draw(ctx);

    ctx.restore();
  }
}

window.addEventListener('DOMContentLoaded', () => {
  new OrchardDropGame();
});
