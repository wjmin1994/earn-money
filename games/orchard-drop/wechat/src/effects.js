/**
 * 果园落果 — 果汁粒子、合成水波纹、连击飘字与木箱抖动特效（无 DOM 依赖）
 */

class EffectsManager {
  constructor() {
    this.particles = [];
    this.rings = [];
    this.popups = [];
    this.shakeTime = 0;
    this.shakeMag = 0;
    this.crateTilt = 0;
    this.crateTiltVel = 0;
  }

  reset() {
    this.particles = [];
    this.rings = [];
    this.popups = [];
    this.shakeTime = 0;
    this.shakeMag = 0;
    this.crateTilt = 0;
    this.crateTiltVel = 0;
  }

  triggerShake(magnitude = 5, duration = 0.16) {
    this.shakeMag = Math.max(this.shakeMag, magnitude);
    this.shakeTime = Math.max(this.shakeTime, duration);
  }

  triggerCrateRattle() {
    this.crateTiltVel = (Math.random() < 0.5 ? -1 : 1) * 0.45;
    this.triggerShake(10, 0.36);
  }

  spawnMergeBurst(x, y, radius, color, scoreGain, comboCount = 1) {
    this.rings.push({
      x,
      y,
      r: radius * 0.45,
      maxR: radius * 1.9,
      color,
      alpha: 0.9,
      lineWidth: Math.max(3, radius * 0.09),
    });

    const count = Math.min(24, Math.max(10, Math.round(radius * 0.32)));
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.4;
      const spd = 95 + Math.random() * (145 + radius * 1.6);
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 60,
        r: 3 + Math.random() * 4.5,
        color: i % 4 === 0 ? '#FFFDF5' : color,
        life: 0.45 + Math.random() * 0.25,
        maxLife: 0.7,
        gravity: 480,
      });
    }

    const label = comboCount >= 2 ? `+${scoreGain} ×${comboCount}!` : `+${scoreGain}`;
    this.popups.push({
      x,
      y: y - radius * 0.3,
      vy: -72,
      text: label,
      color: comboCount >= 2 ? '#D9480F' : '#5C3317',
      size: comboCount >= 2 ? 22 : Math.min(23, 15 + radius * 0.1),
      life: 0.95,
      maxLife: 0.95,
    });
  }

  spawnSliceBurst(x, y, radius, color) {
    this.rings.push({
      x,
      y,
      r: radius * 0.3,
      maxR: radius * 2.1,
      color: '#FFFFFF',
      alpha: 0.95,
      lineWidth: 4,
    });
    for (let i = 0; i < 18; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 110 + Math.random() * 190;
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 80,
        r: 3 + Math.random() * 4.5,
        color,
        life: 0.5 + Math.random() * 0.2,
        maxLife: 0.7,
        gravity: 520,
      });
    }
    this.popups.push({
      x,
      y: y - 10,
      vy: -80,
      text: '已切掉!',
      color: '#D9480F',
      size: 20,
      life: 0.85,
      maxLife: 0.85,
    });
  }

  spawnCelebration(x, y, text) {
    const colors = ['#FF595E', '#FFCA3A', '#8AC926', '#1982C4', '#FF924C'];
    for (let i = 0; i < 34; i++) {
      const a = (i / 34) * Math.PI * 2;
      const spd = 120 + Math.random() * 210;
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 110,
        r: 4 + Math.random() * 4,
        color: colors[i % colors.length],
        life: 0.9 + Math.random() * 0.4,
        maxLife: 1.3,
        gravity: 340,
      });
    }
    this.popups.push({
      x,
      y: Math.max(120, y - 34),
      vy: -46,
      text,
      color: '#C95600',
      size: 25,
      life: 1.4,
      maxLife: 1.4,
    });
  }

  update(dt) {
    if (this.shakeTime > 0) {
      this.shakeTime = Math.max(0, this.shakeTime - dt);
      if (this.shakeTime === 0) this.shakeMag = 0;
    }

    const stiffness = 120;
    const damping = 9;
    this.crateTiltVel += (-stiffness * this.crateTilt - damping * this.crateTiltVel) * dt;
    this.crateTilt += this.crateTiltVel * dt;
    if (Math.abs(this.crateTilt) < 0.0005 && Math.abs(this.crateTiltVel) < 0.0005) {
      this.crateTilt = 0;
      this.crateTiltVel = 0;
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.985;
    }

    for (let i = this.rings.length - 1; i >= 0; i--) {
      const g = this.rings[i];
      g.r += (g.maxR - g.r) * Math.min(1, dt * 13);
      g.alpha -= dt * 2.8;
      if (g.alpha <= 0.02) this.rings.splice(i, 1);
    }

    for (let i = this.popups.length - 1; i >= 0; i--) {
      const p = this.popups[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.popups.splice(i, 1);
        continue;
      }
      p.y += p.vy * dt;
      p.vy *= 0.94;
    }
  }

  getShakeOffset() {
    if (this.shakeTime <= 0 || this.shakeMag <= 0) return { x: 0, y: 0 };
    const k = Math.min(1, this.shakeTime * 6);
    return {
      x: (Math.random() - 0.5) * 2 * this.shakeMag * k,
      y: (Math.random() - 0.5) * 2 * this.shakeMag * k,
    };
  }

  draw(ctx) {
    for (const g of this.rings) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, g.alpha);
      ctx.strokeStyle = g.color;
      ctx.lineWidth = g.lineWidth;
      ctx.beginPath();
      ctx.arc(g.x, g.y, g.r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    for (const p of this.particles) {
      const a = Math.min(1, p.life / (p.maxLife * 0.45));
      ctx.save();
      ctx.globalAlpha = Math.max(0, a);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r * Math.max(0.35, a), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    for (const p of this.popups) {
      const progress = 1 - p.life / p.maxLife;
      const alpha = progress < 0.7 ? 1 : 1 - (progress - 0.7) / 0.3;
      const popScale = progress < 0.16 ? 0.7 + (progress / 0.16) * 0.42 : 1.05;
      ctx.save();
      ctx.globalAlpha = Math.max(0, alpha);
      ctx.translate(p.x, p.y);
      ctx.scale(popScale, popScale);
      ctx.font = `800 ${Math.round(p.size)}px "PingFang SC","Microsoft YaHei",sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 5;
      ctx.strokeStyle = '#FFFDF7';
      ctx.lineJoin = 'round';
      ctx.strokeText(p.text, 0, 0);
      ctx.fillStyle = p.color;
      ctx.fillText(p.text, 0, 0);
      ctx.restore();
    }
  }
}

module.exports = { EffectsManager };
