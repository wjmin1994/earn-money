/**
 * Orchard Brew — Procedural Tea-Bar Web Audio Engine
 * --------------------------------------------------
 * Cozy sunlit café bossa-marimba BGM (F Major, 98 BPM) + tactile ASMR SFX:
 * - Cardboard tray pick-up & counter thud
 * - Sparkling ice-cup transfer clinks ascending pentatonic scale
 * - Crisp lid-snap + café service bell chime on 6-pack completion
 * - Wooden crate crack & shatter
 * - Power-up whoosh, Level Clear fanfare, Game Over gentle cadence
 */

const CUP_PENTATONIC_HZ = [
  523.25, // C5
  587.33, // D5
  698.46, // F5
  783.99, // G5
  880.0,  // A5
  1046.5, // C6
  1174.66,// D6
  1396.91,// F6
  1567.98,// G6
];

// Gentle 64-step (8-bar, 8th-note) Cozy Tea-Shop Melody in F Major
const CAFE_MELODY = [
  // Bar 1 (Fmaj7)
  698.46, 0, 880.0, 0, 783.99, 698.46, 659.25, 0,
  // Bar 2 (Dm7)
  587.33, 0, 698.46, 783.99, 880.0, 0, 0, 698.46,
  // Bar 3 (Bbmaj7)
  587.33, 0, 698.46, 0, 932.33, 880.0, 783.99, 0,
  // Bar 4 (C6)
  659.25, 0, 783.99, 0, 659.25, 587.33, 523.25, 0,
  // Bar 5 (Fmaj7 lift)
  880.0, 0, 1046.5, 0, 880.0, 783.99, 698.46, 0,
  // Bar 6 (Dm7)
  783.99, 0, 880.0, 783.99, 698.46, 587.33, 0, 0,
  // Bar 7 (Gm7)
  587.33, 698.46, 783.99, 0, 880.0, 783.99, 698.46, 0,
  // Bar 8 (C9 -> F resolve)
  659.25, 0, 587.33, 659.25, 698.46, 0, 0, 0,
];

const CAFE_BASS = [
  174.61, 130.81, 174.61, 130.81, // F3 / C3
  146.83, 110.0, 146.83, 110.0,   // D3 / A2
  116.54, 174.61, 116.54, 174.61, // Bb2 / F3
  130.81, 196.0, 130.81, 196.0,   // C3 / G3
];

const CAFE_CHORDS = [
  [349.23, 440.0, 523.25, 659.25], // Fmaj7
  [293.66, 349.23, 440.0, 523.25], // Dm7
  [233.08, 293.66, 349.23, 440.0], // Bbmaj7
  [261.63, 329.63, 392.0, 440.0],  // C6
];

export class BrewAudio {
  constructor({ musicMuted = false, sfxMuted = false } = {}) {
    this.ctx = null;
    this.masterGain = null;
    this.bgmGain = null;
    this.sfxGain = null;
    this.noiseBuffer = null;

    this.musicMuted = Boolean(musicMuted);
    this.sfxMuted = Boolean(sfxMuted);
    this.systemMuted = false;

    this._bgmTimer = null;
    this._nextStepTime = 0;
    this._stepIndex = 0;
    this._baseStepDur = 60 / 98 / 2;  // 98 BPM cozy lounge groove
    this._feverStepDur = 60 / 114 / 2; // 114 BPM energetic Happy Hour
    this._stepDur = this._baseStepDur;
  }

  setFeverMode(active) {
    this._stepDur = active ? this._feverStepDur : this._baseStepDur;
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

      const comp = this.ctx.createDynamicsCompressor();
      comp.threshold.value = -14;
      comp.knee.value = 18;
      comp.ratio.value = 4;
      comp.attack.value = 0.005;
      comp.release.value = 0.12;

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 1.0;

      this.bgmGain = this.ctx.createGain();
      this.bgmGain.gain.value = this.isMusicActive ? 0.44 : 0;

      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = this.isSfxActive ? 0.92 : 0;

      this.bgmGain.connect(comp);
      this.sfxGain.connect(comp);
      comp.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);

      this._createNoiseBuffer();
    }

    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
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
    const sr = this.ctx.sampleRate;
    const len = Math.floor(sr * 0.09);
    const buffer = this.ctx.createBuffer(1, len, sr);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    }
    this.noiseBuffer = buffer;
  }

  _syncGains() {
    if (!this.ctx || !this.bgmGain || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    this.bgmGain.gain.setTargetAtTime(this.isMusicActive ? 0.44 : 0, now, 0.03);
    this.sfxGain.gain.setTargetAtTime(this.isSfxActive ? 0.92 : 0, now, 0.02);
  }

  setMusicMuted(muted) {
    this.musicMuted = Boolean(muted);
    this._syncGains();
    if (!this.musicMuted && this.ctx) this._startBgmLoop();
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
    this._bgmTimer = setInterval(() => this._scheduleBgm(), 85);
  }

  _scheduleBgm() {
    if (!this.ctx || this.ctx.state !== 'running') return;
    const lookAhead = 0.22;
    if (this._nextStepTime < this.ctx.currentTime - 0.15) {
      this._nextStepTime = this.ctx.currentTime + 0.05;
    }
    while (this._nextStepTime < this.ctx.currentTime + lookAhead) {
      if (this.isMusicActive) {
        this._playBgmStep(this._stepIndex, this._nextStepTime);
      }
      this._stepIndex = (this._stepIndex + 1) % CAFE_MELODY.length;
      this._nextStepTime += this._stepDur;
    }
  }

  _playBgmStep(step, t) {
    const mel = CAFE_MELODY[step];
    if (mel > 0) {
      const osc = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(mel, t);
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(1650, t);

      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.14, t + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.42);

      osc.connect(filter).connect(gain).connect(this.bgmGain);
      osc.start(t);
      osc.stop(t + 0.45);
    }

    // Warm bossa bass on quarter notes
    if (step % 2 === 0) {
      const bassHz = CAFE_BASS[(step / 2) % CAFE_BASS.length];
      const bass = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      bass.type = 'sine';
      bass.frequency.setValueAtTime(bassHz, t);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.12, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.46);
      bass.connect(g).connect(this.bgmGain);
      bass.start(t);
      bass.stop(t + 0.48);
    }

    // Rhodes electric piano pad on bar downbeat
    if (step % 8 === 0) {
      const chord = CAFE_CHORDS[(step / 8) % CAFE_CHORDS.length];
      for (const hz of chord) {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(hz, t);
        g.gain.setValueAtTime(0.001, t);
        g.gain.linearRampToValueAtTime(0.035, t + 0.09);
        g.gain.exponentialRampToValueAtTime(0.001, t + this._stepDur * 7.8);
        osc.connect(g).connect(this.bgmGain);
        osc.start(t);
        osc.stop(t + this._stepDur * 8);
      }
    }

    // Soft café brush shaker on offbeats
    if (this.noiseBuffer && (step % 4 === 2 || step % 8 === 7)) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const hp = this.ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.setValueAtTime(4800, t);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.022, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.045);
      src.connect(hp).connect(g).connect(this.bgmGain);
      src.start(t);
    }
  }

  playPickup() {
    if (!this.isSfxActive || !this.ctx) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(340, t);
    osc.frequency.exponentialRampToValueAtTime(520, t + 0.065);
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(0.16, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.08);
    osc.connect(g).connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 0.09);
  }

  playPlace() {
    if (!this.isSfxActive || !this.ctx) return;
    const t = this.ctx.currentTime;
    // Warm wooden counter thud
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(210, t);
    osc.frequency.exponentialRampToValueAtTime(115, t + 0.08);
    g.gain.setValueAtTime(0.24, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.1);
    osc.connect(g).connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 0.11);

    if (this.noiseBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(1100, t);
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.12, t);
      ng.gain.exponentialRampToValueAtTime(0.001, t + 0.05);
      src.connect(bp).connect(ng).connect(this.sfxGain);
      src.start(t);
    }
  }

  playCupFly(stepIndex = 0) {
    if (!this.isSfxActive || !this.ctx) return;
    const t = this.ctx.currentTime;
    const hz = CUP_PENTATONIC_HZ[Math.min(CUP_PENTATONIC_HZ.length - 1, stepIndex)];
    const osc = this.ctx.createOscillator();
    const over = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    const og = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(hz, t);
    osc.frequency.exponentialRampToValueAtTime(hz * 1.06, t + 0.05);

    over.type = 'triangle';
    over.frequency.setValueAtTime(hz * 2.0, t);
    og.gain.setValueAtTime(0.14, t);

    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(0.2, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);

    osc.connect(g);
    over.connect(og).connect(g);
    g.connect(this.sfxGain);

    osc.start(t);
    over.start(t);
    osc.stop(t + 0.2);
    over.stop(t + 0.2);
  }

  playPackComplete(combo = 1, isVip = false) {
    if (!this.isSfxActive || !this.ctx) return;
    const t = this.ctx.currentTime;
    const baseShift = Math.min(4, combo - 1);
    const notes = isVip
      ? [CUP_PENTATONIC_HZ[baseShift], CUP_PENTATONIC_HZ[baseShift + 2], CUP_PENTATONIC_HZ[baseShift + 4], 1567.98]
      : [CUP_PENTATONIC_HZ[baseShift], CUP_PENTATONIC_HZ[baseShift + 2], CUP_PENTATONIC_HZ[baseShift + 3]];

    notes.forEach((hz, idx) => {
      const start = t + idx * 0.055;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(hz, start);
      g.gain.setValueAtTime(0.001, start);
      g.gain.linearRampToValueAtTime(0.24, start + 0.01);
      g.gain.exponentialRampToValueAtTime(0.001, start + 0.34);
      osc.connect(g).connect(this.sfxGain);
      osc.start(start);
      osc.stop(start + 0.36);
    });
  }

  playCrateCrack(destroyed = false) {
    if (!this.isSfxActive || !this.ctx) return;
    const t = this.ctx.currentTime;
    if (this.noiseBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(destroyed ? 750 : 1850, t);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(destroyed ? 0.34 : 0.22, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
      src.connect(bp).connect(g).connect(this.sfxGain);
      src.start(t);
    }
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(destroyed ? 180 : 420, t);
    osc.frequency.exponentialRampToValueAtTime(destroyed ? 68 : 220, t + 0.11);
    g.gain.setValueAtTime(0.11, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
    osc.connect(g).connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 0.13);
  }

  playPowerup() {
    if (!this.isSfxActive || !this.ctx) return;
    const t = this.ctx.currentTime;
    [523.25, 698.46, 1046.5].forEach((hz, i) => {
      const start = t + i * 0.045;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(hz, start);
      g.gain.setValueAtTime(0.001, start);
      g.gain.linearRampToValueAtTime(0.18, start + 0.01);
      g.gain.exponentialRampToValueAtTime(0.001, start + 0.22);
      osc.connect(g).connect(this.sfxGain);
      osc.start(start);
      osc.stop(start + 0.24);
    });
  }

  playLevelClear() {
    if (!this.isSfxActive || !this.ctx) return;
    const t = this.ctx.currentTime;
    const melody = [523.25, 659.25, 783.99, 1046.5, 1396.91];
    melody.forEach((hz, i) => {
      const start = t + i * 0.085;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(hz, start);
      g.gain.setValueAtTime(0.001, start);
      g.gain.linearRampToValueAtTime(0.24, start + 0.015);
      g.gain.exponentialRampToValueAtTime(0.001, start + 0.45);
      osc.connect(g).connect(this.sfxGain);
      osc.start(start);
      osc.stop(start + 0.48);
    });
  }

  playGameOver() {
    if (!this.isSfxActive || !this.ctx) return;
    const t = this.ctx.currentTime;
    const notes = [440, 392, 349.23, 293.66];
    notes.forEach((hz, i) => {
      const start = t + i * 0.12;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(hz, start);
      g.gain.setValueAtTime(0.001, start);
      g.gain.linearRampToValueAtTime(0.17, start + 0.015);
      g.gain.exponentialRampToValueAtTime(0.001, start + 0.28);
      osc.connect(g).connect(this.sfxGain);
      osc.start(start);
      osc.stop(start + 0.3);
    });
  }

  playFeverStart() {
    if (!this.isSfxActive || !this.ctx) return;
    const t = this.ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.51, 1567.98];
    notes.forEach((hz, i) => {
      const start = t + i * 0.045;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(hz, start);
      g.gain.setValueAtTime(0.001, start);
      g.gain.linearRampToValueAtTime(0.22, start + 0.01);
      g.gain.exponentialRampToValueAtTime(0.001, start + 0.34);
      osc.connect(g).connect(this.sfxGain);
      osc.start(start);
      osc.stop(start + 0.36);
    });
  }

  playRushSuccess() {
    if (!this.isSfxActive || !this.ctx) return;
    const t = this.ctx.currentTime;
    [880, 1174.66, 1567.98, 1760].forEach((hz, i) => {
      const start = t + i * 0.05;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(hz, start);
      g.gain.setValueAtTime(0.001, start);
      g.gain.linearRampToValueAtTime(0.22, start + 0.01);
      g.gain.exponentialRampToValueAtTime(0.001, start + 0.32);
      osc.connect(g).connect(this.sfxGain);
      osc.start(start);
      osc.stop(start + 0.34);
    });
  }

  playConveyorSlide() {
    if (!this.isSfxActive || !this.ctx) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(160, t);
    osc.frequency.linearRampToValueAtTime(240, t + 0.16);
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(0.11, t + 0.04);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.21);
    osc.connect(g).connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 0.23);
  }

  playHoldStash() {
    if (!this.isSfxActive || !this.ctx) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(440, t);
    osc.frequency.exponentialRampToValueAtTime(660, t + 0.08);
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(0.17, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.11);
    osc.connect(g).connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 0.12);
  }
}
