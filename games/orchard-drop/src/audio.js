/**
 * Procedural Web Audio Synthesizer — Cozy Marimba & Juicy Pops
 * Zero external MP3s, instant load, crisp musical combo chimes, ad-safe mute.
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

export class SoundEngine {
  constructor(initialMuted = false) {
    this.ctx = null;
    this.userMuted = initialMuted;
    this.systemMuted = false;
    this.lastThudAt = 0;
  }

  get isMuted() {
    return this.userMuted || this.systemMuted;
  }

  unlock() {
    if (typeof window === 'undefined') return;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    if (!this.ctx) {
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  setUserMuted(muted) {
    this.userMuted = Boolean(muted);
  }

  setSystemMuted(muted) {
    this.systemMuted = Boolean(muted);
    if (this.ctx) {
      if (this.systemMuted && this.ctx.state === 'running') {
        this.ctx.suspend().catch(() => {});
      } else if (!this.systemMuted && !this.userMuted && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
    }
  }

  playDrop() {
    if (this.isMuted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(420, now);
    osc.frequency.exponentialRampToValueAtTime(210, now + 0.085);

    gain.gain.setValueAtTime(0.16, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);

    osc.connect(gain).connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.095);
  }

  playThud(intensity = 0.5) {
    if (this.isMuted || !this.ctx) return;
    const t = performance.now();
    if (t - this.lastThudAt < 55) return;
    this.lastThudAt = t;

    const now = this.ctx.currentTime;
    const vol = Math.min(0.14, Math.max(0.025, intensity * 0.12));
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(145 + intensity * 40, now);
    osc.frequency.exponentialRampToValueAtTime(62, now + 0.06);

    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.065);

    osc.connect(gain).connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.07);
  }

  playMerge(tier, combo = 1) {
    if (this.isMuted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const idx = Math.min(PENTATONIC_HZ.length - 1, Math.max(0, (tier % 5) + Math.min(4, combo - 1)));
    const freq = PENTATONIC_HZ[idx];

    // Juicy bubble pop
    const pop = this.ctx.createOscillator();
    const popGain = this.ctx.createGain();
    pop.type = 'sine';
    pop.frequency.setValueAtTime(freq * 0.45, now);
    pop.frequency.exponentialRampToValueAtTime(freq * 1.15, now + 0.055);
    popGain.gain.setValueAtTime(0.17, now);
    popGain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
    pop.connect(popGain).connect(this.ctx.destination);
    pop.start(now);
    pop.stop(now + 0.075);

    // Warm marimba bell tone
    const bell = this.ctx.createOscillator();
    const bellGain = this.ctx.createGain();
    bell.type = 'triangle';
    bell.frequency.setValueAtTime(freq, now + 0.015);
    bellGain.gain.setValueAtTime(0.2, now + 0.015);
    bellGain.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
    bell.connect(bellGain).connect(this.ctx.destination);
    bell.start(now + 0.015);
    bell.stop(now + 0.35);

    // Subtle fifth harmonic on big merges or combos
    if (tier >= 5 || combo >= 2) {
      const harm = this.ctx.createOscillator();
      const harmGain = this.ctx.createGain();
      harm.type = 'sine';
      harm.frequency.setValueAtTime(freq * 1.5, now + 0.03);
      harmGain.gain.setValueAtTime(0.09, now + 0.03);
      harmGain.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
      harm.connect(harmGain).connect(this.ctx.destination);
      harm.start(now + 0.03);
      harm.stop(now + 0.4);
    }
  }

  playFanfare() {
    if (this.isMuted || !this.ctx) return;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    const now = this.ctx.currentTime;
    notes.forEach((f, i) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, now + i * 0.075);
      gain.gain.setValueAtTime(0.18, now + i * 0.075);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.075 + 0.45);
      osc.connect(gain).connect(this.ctx.destination);
      osc.start(now + i * 0.075);
      osc.stop(now + i * 0.075 + 0.46);
    });
  }

  playShake() {
    if (this.isMuted || !this.ctx) return;
    const now = this.ctx.currentTime;
    for (let i = 0; i < 4; i++) {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(110 + i * 18, now + i * 0.065);
      osc.frequency.exponentialRampToValueAtTime(65, now + i * 0.065 + 0.06);
      gain.gain.setValueAtTime(0.16, now + i * 0.065);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.065 + 0.065);
      osc.connect(gain).connect(this.ctx.destination);
      osc.start(now + i * 0.065);
      osc.stop(now + i * 0.065 + 0.07);
    }
  }

  playSlice() {
    if (this.isMuted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(920, now);
    osc.frequency.exponentialRampToValueAtTime(220, now + 0.14);
    gain.gain.setValueAtTime(0.11, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
    osc.connect(gain).connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.16);
  }

  playSwap() {
    if (this.isMuted || !this.ctx) return;
    const now = this.ctx.currentTime;
    [480, 720].forEach((f, i) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, now + i * 0.05);
      gain.gain.setValueAtTime(0.13, now + i * 0.05);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.05 + 0.14);
      osc.connect(gain).connect(this.ctx.destination);
      osc.start(now + i * 0.05);
      osc.stop(now + i * 0.05 + 0.15);
    });
  }

  playGameOver() {
    if (this.isMuted || !this.ctx) return;
    const notes = [440, 392, 349.23, 293.66];
    const now = this.ctx.currentTime;
    notes.forEach((f, i) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, now + i * 0.12);
      gain.gain.setValueAtTime(0.14, now + i * 0.12);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.12 + 0.34);
      osc.connect(gain).connect(this.ctx.destination);
      osc.start(now + i * 0.12);
      osc.stop(now + i * 0.12 + 0.35);
    });
  }
}
