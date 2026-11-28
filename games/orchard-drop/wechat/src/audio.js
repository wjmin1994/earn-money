/**
 * 果园落果 — 微信小游戏零音频文件过程化合成引擎（wx.createWebAudioContext）
 * --------------------------------------------------------------------------
 * - 8 小节温暖木琴循环 BGM（随关卡自动加快 BPM）
 * - 清晰响亮的合成音阶、倒计时警示音、过关和弦与分享奖励音效
 * - 自动兼容旧版客户端（无 WebAudioContext 时安全降级静音，绝不报错）
 */

const MERGE_SCALE = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66, 1318.51, 1567.98];

const BGM_MELODY = [
  659.25, 0, 783.99, 659.25, 587.33, 0, 523.25, 0,
  659.25, 0, 880.0, 783.99, 659.25, 0, 0, 523.25,
  587.33, 659.25, 698.46, 0, 880.0, 0, 783.99, 698.46,
  659.25, 0, 587.33, 0, 587.33, 659.25, 587.33, 0,
  783.99, 0, 1046.5, 880.0, 783.99, 0, 659.25, 587.33,
  523.25, 0, 659.25, 783.99, 880.0, 0, 659.25, 0,
  698.46, 0, 880.0, 783.99, 659.25, 587.33, 523.25, 0,
  587.33, 0, 659.25, 783.99, 587.33, 0, 523.25, 0,
];

const BGM_BASS = [
  130.81, 196.0, 130.81, 196.0,
  110.0, 164.81, 110.0, 164.81,
  87.31, 130.81, 87.31, 130.81,
  98.0, 146.83, 98.0, 146.83,
];

const BGM_CHORDS = [
  [261.63, 329.63, 392.0, 493.88],
  [220.0, 261.63, 329.63, 392.0],
  [174.61, 220.0, 261.63, 329.63],
  [196.0, 246.94, 293.66, 329.63],
];

class SoundEngine {
  constructor({ musicMuted = false, sfxMuted = false, createAudioContext = null } = {}) {
    this.ctx = null;
    this.sfxBus = null;
    this.bgmBus = null;
    this.musicMuted = Boolean(musicMuted);
    this.sfxMuted = Boolean(sfxMuted);
    this.systemMuted = false;
    this.createAudioContext = createAudioContext;
    this.bgmTimer = null;
    this.bgmStep = 0;
    this.bgmStepMs = 283;
    this.lastThudAt = 0;
  }

  unlock() {
    try {
      if (!this.ctx) {
        if (typeof this.createAudioContext === 'function') {
          this.ctx = this.createAudioContext();
        } else if (typeof wx !== 'undefined' && typeof wx.createWebAudioContext === 'function') {
          this.ctx = wx.createWebAudioContext();
        }
        if (!this.ctx) return false;

        this.sfxBus = this.ctx.createGain();
        this.bgmBus = this.ctx.createGain();
        this.sfxBus.connect(this.ctx.destination);
        this.bgmBus.connect(this.ctx.destination);
        this._syncBusGains();
      }
      if (this.ctx.state === 'suspended' && typeof this.ctx.resume === 'function') {
        this.ctx.resume();
      }
      this._ensureBgmLoop();
      return true;
    } catch {
      return false;
    }
  }

  _syncBusGains() {
    if (!this.ctx || !this.sfxBus || !this.bgmBus) return;
    try {
      const now = this.ctx.currentTime;
      const sfxGain = this.systemMuted || this.sfxMuted ? 0.0001 : 0.72;
      const bgmGain = this.systemMuted || this.musicMuted ? 0.0001 : 0.24;
      this.sfxBus.gain.setTargetAtTime(sfxGain, now, 0.03);
      this.bgmBus.gain.setTargetAtTime(bgmGain, now, 0.05);
    } catch {}
  }

  setMusicMuted(flag) {
    this.musicMuted = Boolean(flag);
    this._syncBusGains();
    if (!this.musicMuted) this._ensureBgmLoop();
  }

  setSfxMuted(flag) {
    this.sfxMuted = Boolean(flag);
    this._syncBusGains();
  }

  setSystemMuted(flag) {
    this.systemMuted = Boolean(flag);
    this._syncBusGains();
    try {
      if (this.ctx && this.systemMuted && typeof this.ctx.suspend === 'function') {
        this.ctx.suspend();
      } else if (this.ctx && !this.systemMuted && typeof this.ctx.resume === 'function') {
        this.ctx.resume();
      }
    } catch {}
  }

  setTempo(bpm = 106) {
    const safeBpm = Math.max(92, Math.min(148, bpm));
    const nextMs = Math.round((60 / safeBpm / 2) * 1000);
    if (nextMs === this.bgmStepMs) return;
    this.bgmStepMs = nextMs;
    if (this.bgmTimer) {
      clearInterval(this.bgmTimer);
      this.bgmTimer = null;
      this._ensureBgmLoop();
    }
  }

  _ensureBgmLoop() {
    if (this.bgmTimer || !this.ctx) return;
    this.bgmTimer = setInterval(() => this._tickBgm(), this.bgmStepMs);
  }

  _tickBgm() {
    if (!this.ctx || this.ctx.state !== 'running' || this.musicMuted || this.systemMuted) return;
    try {
      const now = this.ctx.currentTime + 0.02;
      const step = this.bgmStep % 64;
      this.bgmStep += 1;

      if (step % 8 === 0) {
        const chord = BGM_CHORDS[Math.floor(step / 8) % BGM_CHORDS.length];
        for (const freq of chord) {
          this._playBgmTone(freq, now, 1.3, 'sine', 0.085);
        }
      }
      if (step % 2 === 0) {
        const bassFreq = BGM_BASS[Math.floor(step / 2) % BGM_BASS.length];
        this._playBgmTone(bassFreq, now, 0.34, 'triangle', 0.16);
      }
      const melFreq = BGM_MELODY[step];
      if (melFreq > 0) {
        this._playBgmTone(melFreq, now, 0.28, 'triangle', 0.24);
        this._playBgmTone(melFreq * 2, now, 0.1, 'sine', 0.06);
      }
    } catch {}
  }

  _playBgmTone(freq, startAt, dur, type, vol) {
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, startAt);
    gain.gain.setValueAtTime(0.0001, startAt);
    gain.gain.linearRampToValueAtTime(vol, startAt + 0.014);
    gain.gain.exponentialRampToValueAtTime(0.0001, startAt + dur);
    osc.connect(gain);
    gain.connect(this.bgmBus);
    osc.start(startAt);
    osc.stop(startAt + dur + 0.03);
  }

  _canSfx() {
    return !this.sfxMuted && !this.systemMuted && this.ctx && this.ctx.state === 'running';
  }

  _sfxTone(f0, f1, dur, type, vol, delay = 0) {
    if (!this._canSfx()) return;
    try {
      const t = this.ctx.currentTime + delay;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(f0, t);
      if (f1 !== f0) osc.frequency.exponentialRampToValueAtTime(Math.max(40, f1), t + dur);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(vol, t + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      osc.connect(g);
      g.connect(this.sfxBus);
      osc.start(t);
      osc.stop(t + dur + 0.02);
    } catch {}
  }

  playDrop() {
    this._sfxTone(420, 210, 0.1, 'sine', 0.24);
  }

  playThud(intensity = 0.4) {
    if (!this._canSfx()) return;
    const now = Date.now();
    if (now - this.lastThudAt < 45) return;
    this.lastThudAt = now;
    const v = Math.min(0.24, 0.06 + intensity * 0.18);
    this._sfxTone(170, 75, 0.075, 'triangle', v);
  }

  playMerge(tier, combo = 1) {
    const idx = Math.min(MERGE_SCALE.length - 1, tier + Math.min(3, combo - 1));
    const f = MERGE_SCALE[idx];
    this._sfxTone(f, f * 1.01, 0.24, 'triangle', 0.34);
    this._sfxTone(f * 1.5, f * 1.52, 0.16, 'sine', 0.18, 0.03);
  }

  playCountdownTick(secsLeft) {
    const pitch = secsLeft <= 1 ? 1046.5 : secsLeft <= 2 ? 932.33 : 820;
    this._sfxTone(pitch, pitch * 0.92, 0.085, 'triangle', 0.26);
  }

  playSlice() {
    this._sfxTone(940, 260, 0.14, 'sawtooth', 0.14);
  }

  playShake() {
    for (let i = 0; i < 3; i++) {
      this._sfxTone(140 + i * 24, 90, 0.06, 'triangle', 0.16, i * 0.075);
    }
  }

  playSwap() {
    this._sfxTone(440, 660, 0.11, 'sine', 0.2);
  }

  playShareBonus() {
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
      this._sfxTone(f, f, 0.28, 'triangle', 0.26, i * 0.06);
    });
  }

  playFanfare() {
    [523.25, 659.25, 783.99, 1046.5, 1318.51].forEach((f, i) => {
      this._sfxTone(f, f, 0.34, 'triangle', 0.26, i * 0.075);
    });
  }

  playLevelClear() {
    [523.25, 659.25, 783.99, 1046.5, 1318.51, 1567.98].forEach((f, i) => {
      this._sfxTone(f, f, 0.42, 'triangle', 0.28, i * 0.085);
    });
  }

  playGameOver() {
    [392.0, 349.23, 311.13, 261.63].forEach((f, i) => {
      this._sfxTone(f, f * 0.96, 0.28, 'sine', 0.24, i * 0.12);
    });
  }
}

module.exports = { SoundEngine };
