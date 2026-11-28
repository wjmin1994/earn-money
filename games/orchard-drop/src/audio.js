/**
 * Procedural Web Audio Engine — Cozy Sunlit Orchard BGM + Juicy SFX
 * ------------------------------------------------------------------
 * Zero external MP3 files (instant load, zero copyright risk):
 * - Warm looping felt-marimba + Rhodes chords + bouncy bass + soft shaker BGM (106 BPM)
 * - Crisp juicy merge pops, pentatonic combo bells, urgent countdown ticks, and fanfare
 * - Separate Music & SFX toggles + ad-safe & background-tab auto-mute
 */

const PENTATONIC_HZ = [
  523.25, // C5
  587.33, // D5
  659.25, // E5
  783.99, // G5
  880.0,  // A5
  1046.5, // C6
  1174.66,// D6
  1318.51,// E6
  1567.98,// G6
];

// Cozy 64-step (8-bar, 8th-note grid) Orchard Melody in C Major (Hz, 0 = rest)
const BGM_MELODY = [
  // Bar 1 (Cmaj7)
  659.25, 0, 783.99, 659.25, 587.33, 0, 523.25, 0,
  // Bar 2 (Am7)
  659.25, 0, 880.0, 783.99, 659.25, 0, 0, 523.25,
  // Bar 3 (Fmaj7)
  587.33, 659.25, 698.46, 0, 880.0, 0, 783.99, 698.46,
  // Bar 4 (G6)
  659.25, 0, 587.33, 0, 587.33, 659.25, 587.33, 0,
  // Bar 5 (Cmaj7 variation)
  783.99, 0, 1046.5, 880.0, 783.99, 0, 659.25, 587.33,
  // Bar 6 (Am7 variation)
  523.25, 0, 659.25, 783.99, 880.0, 0, 659.25, 0,
  // Bar 7 (Fmaj7)
  698.46, 0, 880.0, 783.99, 659.25, 587.33, 523.25, 0,
  // Bar 8 (G7 -> resolve)
  587.33, 0, 659.25, 783.99, 587.33, 0, 523.25, 0,
];

// Warm bass root/fifth bounce per bar (1 entry per 2 steps)
const BGM_BASS = [
  130.81, 196.0, 130.81, 196.0, // C3 / G3
  110.0, 164.81, 110.0, 164.81, // A2 / E3
  87.31, 130.81, 87.31, 130.81, // F2 / C3
  98.0, 146.83, 98.0, 146.83,   // G2 / D3
];

// Cozy soft pad chords (1 chord per bar of 8 steps)
const BGM_CHORDS = [
  [261.63, 329.63, 392.0, 493.88], // Cmaj7
  [220.0, 261.63, 329.63, 392.0],  // Am7
  [174.61, 220.0, 261.63, 329.63], // Fmaj7
  [196.0, 246.94, 293.66, 329.63], // G6
];

export class SoundEngine {
  constructor({ musicMuted = false, sfxMuted = false } = {}) {
    this.ctx = null;
    this.masterGain = null;
    this.bgmGain = null;
    this.sfxGain = null;
    this.noiseBuffer = null;

    this.musicMuted = Boolean(musicMuted);
    this.sfxMuted = Boolean(sfxMuted);
    this.systemMuted = false;

    this.lastThudAt = 0;
    this._bgmTimer = null;
    this._nextStepTime = 0;
    this._stepIndex = 0;
    this._stepDur = 60 / 106 / 2; // 106 BPM eighth notes
  }

  get isMusicActive() {
    return !this.musicMuted && !this.systemMuted;
  }

  get isSfxActive() {
    return !this.sfxMuted && !this.systemMuted;
  }

  unlock() {
    if (typeof window === 'undefined') return false;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return false;

    if (!this.ctx) {
      this.ctx = new AudioCtx();

      const compressor = this.ctx.createDynamicsCompressor();
      compressor.threshold.value = -14;
      compressor.knee.value = 18;
      compressor.ratio.value = 4;
      compressor.attack.value = 0.005;
      compressor.release.value = 0.12;

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 1.0;

      this.bgmGain = this.ctx.createGain();
      this.bgmGain.gain.value = this.isMusicActive ? 0.52 : 0;

      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = this.isSfxActive ? 0.95 : 0;

      this.bgmGain.connect(compressor);
      this.sfxGain.connect(compressor);
      compressor.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);

      this._createNoiseBuffer();
    }

    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
      // Play a 1-sample silent buffer to guarantee unlock on iOS / Safari
      try {
        const silent = this.ctx.createBuffer(1, 1, 22050);
        const src = this.ctx.createBufferSource();
        src.buffer = silent;
        src.connect(this.ctx.destination);
        src.start(0);
      } catch {}
    }

    this._syncGains();
    this._startBgmLoop();
    return true;
  }

  _createNoiseBuffer() {
    const sampleRate = this.ctx.sampleRate;
    const len = Math.floor(sampleRate * 0.08);
    const buffer = this.ctx.createBuffer(1, len, sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    }
    this.noiseBuffer = buffer;
  }

  _syncGains() {
    if (!this.ctx || !this.bgmGain || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    this.bgmGain.gain.setTargetAtTime(this.isMusicActive ? 0.52 : 0, now, 0.03);
    this.sfxGain.gain.setTargetAtTime(this.isSfxActive ? 0.95 : 0, now, 0.02);
  }

  setMusicMuted(muted) {
    this.musicMuted = Boolean(muted);
    this._syncGains();
    if (!this.musicMuted && this.ctx) {
      this._startBgmLoop();
    }
  }

  setSfxMuted(muted) {
    this.sfxMuted = Boolean(muted);
    this._syncGains();
  }

  setSystemMuted(muted) {
    this.systemMuted = Boolean(muted);
    this._syncGains();
    if (this.ctx) {
      if (this.systemMuted && this.ctx.state === 'running') {
        this.ctx.suspend().catch(() => {});
      } else if (!this.systemMuted && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
    }
  }

  _startBgmLoop() {
    if (this._bgmTimer || !this.ctx) return;
    this._nextStepTime = this.ctx.currentTime + 0.06;
    this._bgmTimer = setInterval(() => this._scheduleBgmSteps(), 85);
  }

  _scheduleBgmSteps() {
    if (!this.ctx || this.ctx.state !== 'running') return;
    const lookAhead = 0.22;

    // Catch up cleanly if tab was backgrounded
    if (this._nextStepTime < this.ctx.currentTime - 0.15) {
      this._nextStepTime = this.ctx.currentTime + 0.05;
    }

    while (this._nextStepTime < this.ctx.currentTime + lookAhead) {
      if (this.isMusicActive) {
        this._playBgmStep(this._stepIndex, this._nextStepTime);
      }
      this._stepIndex = (this._stepIndex + 1) % BGM_MELODY.length;
      this._nextStepTime += this._stepDur;
    }
  }

  _playBgmStep(step, t) {
    // 1. Felt Marimba Melody
    const melHz = BGM_MELODY[step];
    if (melHz > 0) {
      const osc = this.ctx.createOscillator();
      const over = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(melHz, t);
      over.type = 'triangle';
      over.frequency.setValueAtTime(melHz * 2, t);

      const overGain = this.ctx.createGain();
      overGain.gain.setValueAtTime(0.16, t);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(2100, t);

      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.16, t + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.38);

      osc.connect(filter);
      over.connect(overGain).connect(filter);
      filter.connect(gain).connect(this.bgmGain);

      osc.start(t);
      over.start(t);
      osc.stop(t + 0.4);
      over.stop(t + 0.4);
    }

    // 2. Bouncy Warm Bass on every 2nd step (quarter notes)
    if (step % 2 === 0) {
      const bassHz = BGM_BASS[(step / 2) % BGM_BASS.length];
      const bass = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      bass.type = 'sine';
      bass.frequency.setValueAtTime(bassHz, t);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.13, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.42);
      bass.connect(g).connect(this.bgmGain);
      bass.start(t);
      bass.stop(t + 0.44);
    }

    // 3. Soft Cozy Chord Pad on every bar downbeat (every 8 steps)
    if (step % 8 === 0) {
      const chord = BGM_CHORDS[Math.floor(step / 8) % BGM_CHORDS.length];
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(1050, t);
      filter.connect(this.bgmGain);

      for (const hz of chord) {
        const o = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        o.type = 'triangle';
        o.frequency.setValueAtTime(hz, t);
        g.gain.setValueAtTime(0.001, t);
        g.gain.linearRampToValueAtTime(0.036, t + 0.09);
        g.gain.exponentialRampToValueAtTime(0.001, t + this._stepDur * 7.6);
        o.connect(g).connect(filter);
        o.start(t);
        o.stop(t + this._stepDur * 7.8);
      }
    }

    // 4. Airy Soft Shaker on off-beats
    if (step % 2 === 1 && this.noiseBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const hp = this.ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.setValueAtTime(4800, t);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.024, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.045);
      src.connect(hp).connect(g).connect(this.bgmGain);
      src.start(t);
    }
  }

  _tone(type, f1, f2, dur, vol, delay = 0) {
    if (!this.isSfxActive || !this.ctx) return;
    const t = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(f1, t);
    if (f2 !== f1) osc.frequency.exponentialRampToValueAtTime(f2, t + dur);
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(gain).connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + dur + 0.015);
  }

  playDrop() {
    this._tone('sine', 470, 210, 0.095, 0.24);
  }

  playThud(intensity = 0.5) {
    if (!this.isSfxActive || !this.ctx) return;
    const now = performance.now();
    if (now - this.lastThudAt < 55) return;
    this.lastThudAt = now;
    const vol = Math.min(0.22, Math.max(0.04, intensity * 0.18));
    this._tone('triangle', 155 + intensity * 45, 64, 0.07, vol);
  }

  playMerge(tier, combo = 1) {
    if (!this.isSfxActive || !this.ctx) return;
    const idx = Math.min(PENTATONIC_HZ.length - 1, Math.max(0, (tier % 5) + Math.min(4, combo - 1)));
    const freq = PENTATONIC_HZ[idx];
    this._tone('sine', freq * 0.45, freq * 1.18, 0.075, 0.24);
    this._tone('triangle', freq, freq, 0.36, 0.27, 0.015);
    if (tier >= 5 || combo >= 2) {
      this._tone('sine', freq * 1.5, freq * 1.5, 0.4, 0.13, 0.03);
    }
  }

  playTick(secondsLeft = 5) {
    // Crisp wooden clock tick that pitches higher as 5 -> 1 approaches 0
    const urgency = Math.max(0, 6 - secondsLeft);
    const hz = 740 + urgency * 85;
    this._tone('triangle', hz, hz * 0.72, 0.065, 0.2);
  }

  playShareBonus() {
    const notes = [587.33, 783.99, 987.77, 1174.66];
    notes.forEach((f, i) => this._tone('triangle', f, f, 0.34, 0.22, i * 0.065));
  }

  setTempo(bpm = 106) {
    const clamped = Math.max(96, Math.min(138, bpm));
    this._stepDur = 60 / clamped / 2;
  }

  playLevelClear() {
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.51];
    notes.forEach((f, i) => this._tone('triangle', f, f, 0.48, 0.25, i * 0.08));
  }

  playFanfare() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((f, i) => this._tone('triangle', f, f, 0.44, 0.24, i * 0.075));
  }

  playShake() {
    for (let i = 0; i < 4; i++) {
      this._tone('triangle', 115 + i * 20, 66, 0.065, 0.22, i * 0.065);
    }
  }

  playSlice() {
    this._tone('sawtooth', 940, 220, 0.14, 0.16);
  }

  playSwap() {
    this._tone('sine', 490, 490, 0.13, 0.18, 0);
    this._tone('sine', 740, 740, 0.14, 0.18, 0.05);
  }

  playGameOver() {
    const notes = [440, 392, 349.23, 293.66];
    notes.forEach((f, i) => this._tone('triangle', f, f, 0.34, 0.2, i * 0.11));
  }
}
