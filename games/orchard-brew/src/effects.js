/**
 * Orchard Brew — Juicy Canvas Animation & Particle Effects v2
 * ------------------------------------------------------------
 * - Staggered parabolic flying cups with drop shadows
 * - Sealing lid snap & fly-to-order pack animation
 * - Smooth twin-arc swap animation
 * - Conveyor belt row sliding animation (with seamless right-to-left wrap)
 * - Happy Hour Golden Star shooting projectile (auto crate-breaker)
 * - Golden Coaster expanding radial shockwave rings
 * - Cell landing squash/stretch springs, wood/ice shatter shards, confetti & popups
 */

import { drawCup, drawTray, getDrinkById } from './drinks.js';

function easeOutCubic(t) {
  return 1 - Math.pow(1 - t, 3);
}

function easeOutBack(t) {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
}

function easeInOutQuad(t) {
  return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
}

function drawStarShape(ctx, x, y, outerR, innerR, points = 5, rot = 0) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.beginPath();
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const a = (i * Math.PI) / points - Math.PI / 2;
    if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  ctx.closePath();
  ctx.restore();
}

export class BrewEffects {
  constructor() {
    this.flyingCups = [];
    this.packingTrays = [];
    this.swappingTrays = [];
    this.conveyorSlides = [];
    this.feverStars = [];
    this.shockwaves = [];
    this.particles = [];
    this.popups = [];
    this.cellSprings = new Map();
    this.dockSpring = 0;
    this.shakeTime = 0;
    this.shakeAmp = 0;
  }

  reset() {
    this.flyingCups = [];
    this.packingTrays = [];
    this.swappingTrays = [];
    this.conveyorSlides = [];
    this.feverStars = [];
    this.shockwaves = [];
    this.particles = [];
    this.popups = [];
    this.cellSprings.clear();
    this.dockSpring = 1;
    this.shakeTime = 0;
    this.shakeAmp = 0;
  }

  triggerDockPop() {
    this.dockSpring = 0.001;
  }

  triggerCellBounce(r, c) {
    this.cellSprings.set(`${r},${c}`, { elapsed: 0, duration: 0.24 });
  }

  getCellScale(r, c) {
    const s = this.cellSprings.get(`${r},${c}`);
    if (!s) return 1;
    const p = Math.min(1, s.elapsed / s.duration);
    return 1 + Math.sin(p * Math.PI) * 0.085 * (1 - p * 0.4);
  }

  triggerShake(amp = 4, duration = 0.18) {
    this.shakeAmp = Math.max(this.shakeAmp, amp);
    this.shakeTime = Math.max(this.shakeTime, duration);
  }

  getShakeOffset() {
    if (this.shakeTime <= 0) return { x: 0, y: 0 };
    const mag = this.shakeAmp * Math.min(1, this.shakeTime / 0.16);
    return {
      x: (Math.random() * 2 - 1) * mag,
      y: (Math.random() * 2 - 1) * mag,
    };
  }

  animateCupTransfer({ cups, onLandEach }) {
    return new Promise((resolve) => {
      if (!cups || cups.length === 0) {
        resolve();
        return;
      }
      let remaining = cups.length;
      cups.forEach((cup, idx) => {
        this.flyingCups.push({
          ...cup,
          delay: idx * 0.045,
          elapsed: 0,
          duration: 0.23,
          landed: false,
          onLand: () => {
            this.spawnCupSparkles(cup.toX, cup.toY, cup.drinkId, 5);
            if (onLandEach) onLandEach(idx, cup);
            remaining--;
            if (remaining <= 0) resolve();
          },
        });
      });
    });
  }

  getHiddenSlotsForCell(r, c) {
    let set = null;
    for (const fc of this.flyingCups) {
      if (!fc.landed && fc.toR === r && fc.toC === c) {
        if (!set) set = new Set();
        set.add(fc.toSlot);
      }
    }
    return set;
  }

  animatePackTray({ x, y, w, h, cups, drinkId, targetX, targetY }) {
    return new Promise((resolve) => {
      this.packingTrays.push({
        x,
        y,
        w,
        h,
        cups,
        drinkId,
        targetX,
        targetY,
        elapsed: 0,
        lidDur: 0.2,
        flyDur: 0.28,
        onDone: resolve,
      });
    });
  }

  animateSwap({ aRect, bRect, aCups, bCups }) {
    return new Promise((resolve) => {
      this.swappingTrays.push({
        aRect,
        bRect,
        aCups,
        bCups,
        elapsed: 0,
        duration: 0.26,
        onDone: resolve,
      });
    });
  }

  /**
   * Animate a whole Conveyor Belt row shifting right by 1 slot (with wrap-around).
   * items: [{ fromRect, toRect, wrapped, cups }]
   */
  animateConveyorShift(items) {
    return new Promise((resolve) => {
      if (!items || items.length === 0) {
        resolve();
        return;
      }
      this.conveyorSlides.push({
        items,
        elapsed: 0,
        duration: 0.24,
        onDone: resolve,
      });
    });
  }

  /**
   * Fire a radiant Golden Orchard Star from packed tray to a locked crate during Happy Hour!
   */
  animateFeverStar({ fromX, fromY, toX, toY, onImpact }) {
    return new Promise((resolve) => {
      this.feverStars.push({
        fromX,
        fromY,
        toX,
        toY,
        elapsed: 0,
        duration: 0.34,
        onDone: () => {
          this.spawnShockwave(toX, toY, 54, '#F5B922');
          if (onImpact) onImpact();
          resolve();
        },
      });
    });
  }

  spawnShockwave(x, y, maxRadius = 110, color = '#F5B922') {
    this.shockwaves.push({
      x,
      y,
      maxRadius,
      color,
      life: 0,
      maxLife: 0.38,
    });
  }

  spawnCupSparkles(x, y, drinkId, count = 6) {
    const drink = getDrinkById(drinkId);
    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count + Math.random() * 0.5;
      const spd = 45 + Math.random() * 75;
      this.particles.push({
        kind: 'dot',
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 20,
        gravity: 220,
        size: 2.5 + Math.random() * 2.5,
        color: i % 2 === 0 ? drink.particle : '#FFFDF5',
        life: 0,
        maxLife: 0.28 + Math.random() * 0.16,
      });
    }
  }

  spawnPackCelebration(x, y, drinkId, grand = false) {
    const drink = getDrinkById(drinkId);
    const palette = grand
      ? ['#F5B922', '#FF6B7D', '#55B848', '#44A8F5', '#FFFDF5']
      : [drink.body, drink.light, '#F5B922', '#FFFDF5'];
    const count = grand ? 26 : 14;
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 75 + Math.random() * (grand ? 195 : 130);
      this.particles.push({
        kind: i % 3 === 0 ? 'confetti' : 'dot',
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 55,
        gravity: 300,
        size: 3.5 + Math.random() * 4,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 10,
        color: palette[i % palette.length],
        life: 0,
        maxLife: 0.52 + Math.random() * 0.34,
      });
    }
  }

  spawnCrateShatter(x, y, icy = false) {
    const colors = icy
      ? ['#E6F9FF', '#99DCFF', '#58B6F0', '#FFFFFF']
      : ['#C88547', '#9E5D2E', '#6B3B1B', '#F2C17E'];
    const count = icy ? 14 : 18;
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 65 + Math.random() * 140;
      this.particles.push({
        kind: 'shard',
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 70,
        gravity: 380,
        size: 4 + Math.random() * 5,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 14,
        color: colors[i % colors.length],
        life: 0,
        maxLife: 0.45 + Math.random() * 0.28,
      });
    }
  }

  spawnPopup(x, y, text, color = '#45240E', size = 20) {
    this.popups.push({
      x,
      y,
      text,
      color,
      size,
      life: 0,
      maxLife: 0.9,
    });
  }

  update(dt) {
    if (this.dockSpring > 0 && this.dockSpring < 1) {
      this.dockSpring = Math.min(1, this.dockSpring + dt * 3.8);
    }

    if (this.shakeTime > 0) {
      this.shakeTime = Math.max(0, this.shakeTime - dt);
      if (this.shakeTime <= 0) this.shakeAmp = 0;
    }

    for (const [key, s] of this.cellSprings.entries()) {
      s.elapsed += dt;
      if (s.elapsed >= s.duration) this.cellSprings.delete(key);
    }

    for (let i = this.flyingCups.length - 1; i >= 0; i--) {
      const fc = this.flyingCups[i];
      fc.elapsed += dt;
      if (fc.elapsed >= fc.delay + fc.duration) {
        fc.landed = true;
        const cb = fc.onLand;
        this.flyingCups.splice(i, 1);
        if (cb) cb();
      }
    }

    for (let i = this.packingTrays.length - 1; i >= 0; i--) {
      const pt = this.packingTrays[i];
      pt.elapsed += dt;
      if (pt.elapsed >= pt.lidDur + pt.flyDur) {
        const cb = pt.onDone;
        this.packingTrays.splice(i, 1);
        if (cb) cb();
      }
    }

    for (let i = this.swappingTrays.length - 1; i >= 0; i--) {
      const sw = this.swappingTrays[i];
      sw.elapsed += dt;
      if (sw.elapsed >= sw.duration) {
        const cb = sw.onDone;
        this.swappingTrays.splice(i, 1);
        if (cb) cb();
      }
    }

    for (let i = this.conveyorSlides.length - 1; i >= 0; i--) {
      const cs = this.conveyorSlides[i];
      cs.elapsed += dt;
      if (cs.elapsed >= cs.duration) {
        const cb = cs.onDone;
        this.conveyorSlides.splice(i, 1);
        if (cb) cb();
      }
    }

    for (let i = this.feverStars.length - 1; i >= 0; i--) {
      const st = this.feverStars[i];
      st.elapsed += dt;
      const p = Math.min(1, st.elapsed / st.duration);
      // Emit subtle golden trail sparks
      if (Math.random() < 0.65) {
        const ep = easeInOutQuad(p);
        const x = st.fromX + (st.toX - st.fromX) * ep;
        const y = st.fromY + (st.toY - st.fromY) * ep - Math.sin(p * Math.PI) * 48;
        this.particles.push({
          kind: 'dot',
          x: x + (Math.random() - 0.5) * 8,
          y: y + (Math.random() - 0.5) * 8,
          vx: (Math.random() - 0.5) * 30,
          vy: (Math.random() - 0.5) * 30,
          gravity: 40,
          size: 3 + Math.random() * 2.5,
          color: Math.random() < 0.5 ? '#FFE566' : '#FFFDF5',
          life: 0,
          maxLife: 0.22,
        });
      }
      if (st.elapsed >= st.duration) {
        const cb = st.onDone;
        this.feverStars.splice(i, 1);
        if (cb) cb();
      }
    }

    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const sw = this.shockwaves[i];
      sw.life += dt;
      if (sw.life >= sw.maxLife) this.shockwaves.splice(i, 1);
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        this.particles.splice(i, 1);
        continue;
      }
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.vrot) p.rot += p.vrot * dt;
    }

    for (let i = this.popups.length - 1; i >= 0; i--) {
      const pop = this.popups[i];
      pop.life += dt;
      if (pop.life >= pop.maxLife) this.popups.splice(i, 1);
    }
  }

  getDockScale() {
    if (this.dockSpring <= 0 || this.dockSpring >= 1) return 1;
    return easeOutBack(this.dockSpring);
  }

  draw(ctx, time = 0) {
    // 0. Expanding Golden Shockwave Rings
    for (const sw of this.shockwaves) {
      const p = sw.life / sw.maxLife;
      const r = 14 + easeOutCubic(p) * sw.maxRadius;
      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 - p);
      ctx.beginPath();
      ctx.arc(sw.x, sw.y, r, 0, Math.PI * 2);
      ctx.strokeStyle = sw.color;
      ctx.lineWidth = 6 * (1 - p * 0.7);
      ctx.stroke();
      ctx.restore();
    }

    // 1. Conveyor Belt Row Slides
    for (const cs of this.conveyorSlides) {
      const p = easeInOutQuad(Math.min(1, cs.elapsed / cs.duration));
      for (const item of cs.items) {
        if (!item.wrapped) {
          const x = item.fromRect.x + (item.toRect.x - item.fromRect.x) * p;
          const y = item.fromRect.y;
          drawTray(ctx, x, y, item.fromRect.w, item.fromRect.h, item.cups, { time });
        } else {
          // Graceful wrap-around: slide off right edge first half, enter from left edge second half
          if (p < 0.5) {
            const lp = p / 0.5;
            const x = item.fromRect.x + lp * (item.fromRect.w * 0.55);
            drawTray(ctx, x, item.fromRect.y, item.fromRect.w, item.fromRect.h, item.cups, {
              alpha: 1 - lp,
              scale: 1 - lp * 0.14,
              time,
            });
          } else {
            const lp = (p - 0.5) / 0.5;
            const x = item.toRect.x - (1 - lp) * (item.toRect.w * 0.55);
            drawTray(ctx, x, item.toRect.y, item.toRect.w, item.toRect.h, item.cups, {
              alpha: lp,
              scale: 0.86 + lp * 0.14,
              time,
            });
          }
        }
      }
    }

    // 2. Swapping trays
    for (const sw of this.swappingTrays) {
      const p = easeInOutQuad(Math.min(1, sw.elapsed / sw.duration));
      const arc = Math.sin(p * Math.PI) * 24;
      const ax = sw.aRect.x + (sw.bRect.x - sw.aRect.x) * p;
      const ay = sw.aRect.y + (sw.bRect.y - sw.aRect.y) * p - arc;
      const bx = sw.bRect.x + (sw.aRect.x - sw.bRect.x) * p;
      const by = sw.bRect.y + (sw.aRect.y - sw.bRect.y) * p + arc * 0.55;
      drawTray(ctx, bx, by, sw.bRect.w, sw.bRect.h, sw.bCups, {
        lifted: true,
        scale: 1 + Math.sin(p * Math.PI) * 0.05,
        time,
      });
      drawTray(ctx, ax, ay, sw.aRect.w, sw.aRect.h, sw.aCups, {
        lifted: true,
        scale: 1 + Math.sin(p * Math.PI) * 0.08,
        time,
      });
    }

    // 3. Packing trays
    for (const pt of this.packingTrays) {
      if (pt.elapsed < pt.lidDur) {
        const lp = easeOutBack(Math.min(1, pt.elapsed / pt.lidDur));
        const bump = 1 + Math.sin(Math.min(1, pt.elapsed / pt.lidDur) * Math.PI) * 0.1;
        drawTray(ctx, pt.x, pt.y, pt.w, pt.h, pt.cups, {
          scale: bump,
          highlight: 'pack',
          lidProgress: Math.min(1, lp),
          lidDrinkId: pt.drinkId,
          time,
        });
      } else {
        const fp = easeOutCubic(Math.min(1, (pt.elapsed - pt.lidDur) / pt.flyDur));
        const curX = pt.x + (pt.targetX - pt.x) * fp;
        const curY = pt.y + (pt.targetY - pt.y) * fp - Math.sin(fp * Math.PI) * 26;
        const sc = 1.05 - 0.55 * fp;
        const al = 1 - Math.max(0, (fp - 0.55) / 0.45);
        drawTray(ctx, curX, curY, pt.w, pt.h, pt.cups, {
          scale: sc,
          alpha: al,
          highlight: 'pack',
          lidProgress: 1,
          lidDrinkId: pt.drinkId,
          lifted: true,
          time,
        });
      }
    }

    // 4. Flying cups
    for (const fc of this.flyingCups) {
      const localT = fc.elapsed - fc.delay;
      if (localT < 0) {
        drawCup(ctx, fc.fromX, fc.fromY, fc.r, fc.drinkId, { time });
        continue;
      }
      const p = Math.min(1, localT / fc.duration);
      const ep = easeInOutQuad(p);
      const x = fc.fromX + (fc.toX - fc.fromX) * ep;
      const groundY = fc.fromY + (fc.toY - fc.fromY) * ep;
      const lift = Math.sin(p * Math.PI) * 34;
      const scale = 1 + Math.sin(p * Math.PI) * 0.24;

      ctx.save();
      ctx.beginPath();
      ctx.ellipse(x, groundY + fc.r * 0.3, fc.r * (0.85 - Math.sin(p * Math.PI) * 0.2), fc.r * 0.45, 0, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(69, 36, 14, ${0.22 - Math.sin(p * Math.PI) * 0.08})`;
      ctx.fill();
      ctx.restore();

      drawCup(ctx, x, groundY - lift, fc.r, fc.drinkId, {
        scale,
        time,
        showShadow: false,
      });
    }

    // 5. Fever Shooting Golden Stars
    for (const st of this.feverStars) {
      const p = Math.min(1, st.elapsed / st.duration);
      const ep = easeInOutQuad(p);
      const x = st.fromX + (st.toX - st.fromX) * ep;
      const y = st.fromY + (st.toY - st.fromY) * ep - Math.sin(p * Math.PI) * 48;

      ctx.save();
      drawStarShape(ctx, x, y, 16, 7.5, 5, time * 10);
      ctx.fillStyle = '#FFD633';
      ctx.fill();
      ctx.strokeStyle = '#FFFDF5';
      ctx.lineWidth = 2.4;
      ctx.stroke();
      ctx.restore();
    }

    // 6. Particles
    for (const p of this.particles) {
      const alpha = Math.max(0, 1 - p.life / p.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(p.x, p.y);
      if (p.rot) ctx.rotate(p.rot);
      ctx.fillStyle = p.color;
      if (p.kind === 'dot') {
        ctx.beginPath();
        ctx.arc(0, 0, p.size * (0.4 + 0.6 * alpha), 0, Math.PI * 2);
        ctx.fill();
      } else if (p.kind === 'confetti') {
        ctx.fillRect(-p.size * 0.6, -p.size * 0.35, p.size * 1.2, p.size * 0.7);
      } else {
        ctx.beginPath();
        ctx.moveTo(-p.size * 0.7, -p.size * 0.3);
        ctx.lineTo(p.size * 0.6, -p.size * 0.45);
        ctx.lineTo(p.size * 0.45, p.size * 0.5);
        ctx.lineTo(-p.size * 0.5, p.size * 0.3);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }

    // 7. Floating Popups
    for (const pop of this.popups) {
      const p = pop.life / pop.maxLife;
      const y = pop.y - easeOutCubic(p) * 44;
      const alpha = p < 0.7 ? 1 : 1 - (p - 0.7) / 0.3;
      const scale = p < 0.16 ? 0.75 + (p / 0.16) * 0.35 : 1.1 - Math.min(0.1, (p - 0.16) * 0.4);

      ctx.save();
      ctx.globalAlpha = Math.max(0, alpha);
      ctx.translate(pop.x, y);
      ctx.scale(scale, scale);
      ctx.font = `800 ${pop.size}px "Fredoka", "Nunito", system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 4.5;
      ctx.strokeStyle = '#FFFDF7';
      ctx.lineJoin = 'round';
      ctx.strokeText(pop.text, 0, 0);
      ctx.fillStyle = pop.color;
      ctx.fillText(pop.text, 0, 0);
      ctx.restore();
    }
  }
}
