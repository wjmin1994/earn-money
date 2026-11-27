/**
 * Visual Juice & Particle Effects Engine
 * Juice droplets, merge shockwave rings, bouncy combo ribbons, confetti, screen shake.
 */

export class EffectsManager {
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

  triggerShake(magnitude = 6, duration = 0.22) {
    this.shakeMag = Math.max(this.shakeMag, magnitude);
    this.shakeTime = Math.max(this.shakeTime, duration);
  }

  triggerCrateRattle() {
    this.triggerShake(10, 0.36);
    this.crateTiltVel = (Math.random() < 0.5 ? -1 : 1) * 0.45;
  }

  spawnMergeBurst(x, y, radius, juiceColor, points, combo) {
    // Shockwave ring
    this.rings.push({
      x,
      y,
      r: radius * 0.55,
      maxR: radius * 1.95,
      color: juiceColor,
      alpha: 0.9,
      lineWidth: Math.max(3, radius * 0.1),
    });

    // Glossy juice droplets
    const count = Math.min(26, Math.max(10, Math.round(radius * 0.34)));
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.35;
      const spd = 95 + Math.random() * (140 + radius * 1.8);
      this.particles.push({
        x: x + Math.cos(a) * radius * 0.3,
        y: y + Math.sin(a) * radius * 0.3,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 65,
        r: 3 + Math.random() * Math.min(6, radius * 0.11),
        color: i % 4 === 0 ? '#FFFDF5' : juiceColor,
        life: 0.42 + Math.random() * 0.28,
        maxLife: 0.7,
        kind: 'drop',
      });
    }

    // Score popup
    const label = combo >= 2 ? `+${points}  x${combo}!` : `+${points}`;
    this.popups.push({
      x,
      y: y - radius * 0.35,
      vy: -72,
      text: label,
      color: combo >= 2 ? '#D9480F' : '#5C3317',
      size: combo >= 2 ? 23 : Math.min(24, 15 + radius * 0.1),
      life: 0.95,
      maxLife: 0.95,
    });
  }

  spawnSliceBurst(x, y, radius, juiceColor) {
    this.rings.push({
      x,
      y,
      r: radius * 0.3,
      maxR: radius * 1.7,
      color: '#FFFFFF',
      alpha: 0.95,
      lineWidth: 4,
    });
    for (let i = 0; i < 18; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 80 + Math.random() * 210;
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 50,
        r: 3 + Math.random() * 5,
        color: juiceColor,
        life: 0.45 + Math.random() * 0.25,
        maxLife: 0.7,
        kind: 'drop',
      });
    }
    this.popups.push({
      x,
      y,
      vy: -68,
      text: 'SLICED!',
      color: '#D9480F',
      size: 19,
      life: 0.75,
      maxLife: 0.75,
    });
  }

  spawnCelebration(x, y, title = 'NEW FRUIT!') {
    const colors = ['#FF595E', '#FFCA3A', '#8AC926', '#1982C4', '#FF924C'];
    for (let i = 0; i < 42; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 120 + Math.random() * 260;
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 140,
        r: 4 + Math.random() * 4,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 14,
        color: colors[i % colors.length],
        life: 0.9 + Math.random() * 0.65,
        maxLife: 1.55,
        kind: 'confetti',
      });
    }
    this.popups.push({
      x,
      y: Math.max(120, y - 40),
      vy: -48,
      text: title,
      color: '#C95600',
      size: 25,
      life: 1.45,
      maxLife: 1.45,
    });
  }

  update(dt) {
    // Screen shake decay
    if (this.shakeTime > 0) {
      this.shakeTime = Math.max(0, this.shakeTime - dt);
      if (this.shakeTime <= 0) this.shakeMag = 0;
    }

    // Spring-damper crate tilt
    const springK = 140;
    const damping = 11;
    const acc = -springK * this.crateTilt - damping * this.crateTiltVel;
    this.crateTiltVel += acc * dt;
    this.crateTilt += this.crateTiltVel * dt;

    // Update rings
    for (let i = this.rings.length - 1; i >= 0; i--) {
      const ring = this.rings[i];
      ring.r += (ring.maxR - ring.r) * Math.min(1, dt * 11);
      ring.alpha -= dt * 2.4;
      if (ring.alpha <= 0.02) this.rings.splice(i, 1);
    }

    // Update particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      p.vy += (p.kind === 'confetti' ? 380 : 620) * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.kind === 'confetti') {
        p.vx *= 0.985;
        p.rot += p.vrot * dt;
      }
    }

    // Update popups
    for (let i = this.popups.length - 1; i >= 0; i--) {
      const pop = this.popups[i];
      pop.life -= dt;
      if (pop.life <= 0) {
        this.popups.splice(i, 1);
        continue;
      }
      pop.y += pop.vy * dt;
      pop.vy *= 0.94;
    }
  }

  getShakeOffset() {
    if (this.shakeTime <= 0 || this.shakeMag <= 0) return { x: 0, y: 0 };
    const t = Math.min(1, this.shakeTime * 4);
    const m = this.shakeMag * t;
    return {
      x: (Math.random() - 0.5) * 2 * m,
      y: (Math.random() - 0.5) * 2 * m,
    };
  }

  draw(ctx) {
    // Rings
    for (const ring of this.rings) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, ring.alpha);
      ctx.strokeStyle = ring.color;
      ctx.lineWidth = ring.lineWidth;
      ctx.beginPath();
      ctx.arc(ring.x, ring.y, ring.r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Particles
    for (const p of this.particles) {
      const alpha = Math.min(1, p.life / (p.maxLife * 0.45));
      ctx.save();
      ctx.globalAlpha = Math.max(0, alpha);
      ctx.fillStyle = p.color;
      if (p.kind === 'confetti') {
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillRect(-p.r, -p.r * 0.55, p.r * 2, p.r * 1.1);
      } else {
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r * Math.max(0.35, alpha), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Floating score / combo popups
    for (const pop of this.popups) {
      const progress = 1 - pop.life / pop.maxLife;
      const alpha = progress < 0.7 ? 1 : 1 - (progress - 0.7) / 0.3;
      const bounce = progress < 0.14 ? 0.75 + (progress / 0.14) * 0.4 : 1.05;
      ctx.save();
      ctx.globalAlpha = Math.max(0, alpha);
      ctx.translate(pop.x, pop.y);
      ctx.scale(bounce, bounce);
      ctx.font = `800 ${Math.round(pop.size)}px "Fredoka", "Nunito", system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 5;
      ctx.strokeStyle = '#FFFDF7';
      ctx.lineJoin = 'round';
      ctx.strokeText(pop.text, 0, 0);
      ctx.fillStyle = pop.color;
      ctx.fillText(pop.text, 0, 0);
      ctx.restore();
    }
  }
}
