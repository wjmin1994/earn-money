/**
 * Rock-Solid 2D Circle Rigid-Body Physics Engine
 * ----------------------------------------------
 * Tuned specifically for Suika / Fruit Merge gameplay:
 * - 8 substeps per fixed 1/60s tick => silky-smooth stacking with zero jitter or tunneling
 * - Real angular spin & tangential rolling friction so fruit faces roll naturally
 * - Fair danger-line grace timer with smooth danger progress [0..1]
 */

import { FRUITS, getLevelMaxTier, getLevelRadiusScale } from './fruits.js';

export const JAR = {
  width: 420,
  height: 580,
  wallPad: 12,
  floorPad: 12,
  dangerY: 96,
  dropY: 46,
};

let nextBodyId = 1;

export class PhysicsWorld {
  constructor(callbacks = {}) {
    this.bodies = [];
    this.gravity = 1580;
    this.substeps = 8;
    this.restitution = 0.18;
    this.dangerGraceSec = 2.4;
    this.dangerY = JAR.dangerY;
    this.maxTier = 10;
    this.radiusScale = 1;
    this.maxDangerRatio = 0;

    this.onMerge = callbacks.onMerge || (() => {});
    this.onSuperHarvest = callbacks.onSuperHarvest || (() => {});
    this.onCollide = callbacks.onCollide || (() => {});
    this.onDangerOverflow = callbacks.onDangerOverflow || (() => {});
  }

  /**
   * Apply compound +30% difficulty scaling per level: diff = 1.3^(level - 1)
   * and unlock +1 top fruit tier per level with automatic proportional radius scaling.
   */
  setDifficulty(level = 1) {
    const diff = Math.pow(1.3, Math.max(0, level - 1));
    this.gravity = Math.min(2550, Math.round(1580 * (1 + (diff - 1) * 0.22)));
    this.restitution = Math.min(0.38, 0.18 + (diff - 1) * 0.065);
    this.dangerGraceSec = Math.max(0.85, 2.4 / diff);
    this.dangerY = JAR.dangerY + Math.min(54, (level - 1) * 10);
    this.maxTier = getLevelMaxTier(level);
    this.radiusScale = getLevelRadiusScale(level);
  }

  reset() {
    this.bodies = [];
    this.maxDangerRatio = 0;
  }

  spawnFruit(tier, x, y, options = {}) {
    const def = FRUITS[tier];
    const r = def.radius * this.radiusScale;
    const minX = JAR.wallPad + r;
    const maxX = JAR.width - JAR.wallPad - r;
    const clampedX = Math.max(minX, Math.min(maxX, x));

    const body = {
      id: nextBodyId++,
      tier,
      x: clampedX,
      y,
      vx: options.vx || 0,
      vy: options.vy || 0,
      angle: options.angle || 0,
      omega: options.omega || 0,
      r,
      mass: r * r * 0.01,
      invMass: 1 / (r * r * 0.01),
      scaleX: options.pop ? 0.45 : 1,
      scaleY: options.pop ? 0.45 : 1,
      age: 0,
      hasCollided: Boolean(options.hasCollided),
      aboveLineTime: 0,
      mood: options.pop ? 'happy' : 'surprised',
      moodTimer: options.pop ? 0.95 : 0.45,
      blinkPhase: Math.random() * 5,
      merging: false,
    };

    this.bodies.push(body);
    return body;
  }

  removeBodyById(id) {
    const idx = this.bodies.findIndex((b) => b.id === id);
    if (idx !== -1) {
      const [removed] = this.bodies.splice(idx, 1);
      return removed;
    }
    return null;
  }

  /**
   * Apply a playful crate-shake impulse to all fruits so stuck pieces settle and merge.
   */
  applyShake() {
    for (const b of this.bodies) {
      const dir = Math.random() < 0.5 ? -1 : 1;
      b.vx += dir * (160 + Math.random() * 190);
      b.vy -= 240 + Math.random() * 200;
      b.omega += dir * (2 + Math.random() * 4);
      b.mood = 'surprised';
      b.moodTimer = 0.65;
    }
  }

  /**
   * Clear the top percentage of fruits (used by Second Chance Revive).
   */
  clearTopFruits(ratio = 0.42) {
    if (this.bodies.length === 0) return [];
    const sorted = [...this.bodies].sort((a, b) => a.y - b.y);
    const count = Math.max(2, Math.ceil(sorted.length * ratio));
    const toRemove = new Set(sorted.slice(0, count).map((b) => b.id));
    const removed = [];
    this.bodies = this.bodies.filter((b) => {
      if (toRemove.has(b.id)) {
        removed.push(b);
        return false;
      }
      b.aboveLineTime = 0;
      return true;
    });
    this.maxDangerRatio = 0;
    return removed;
  }

  findBodyAt(x, y) {
    // Check smallest/topmost hit first
    for (let i = this.bodies.length - 1; i >= 0; i--) {
      const b = this.bodies[i];
      const dx = x - b.x;
      const dy = y - b.y;
      if (dx * dx + dy * dy <= (b.r + 6) * (b.r + 6)) {
        return b;
      }
    }
    return null;
  }

  step(dt) {
    const subDt = dt / this.substeps;
    const pendingMerges = [];

    for (let s = 0; s < this.substeps; s++) {
      // 1. Integrate forces & velocities
      for (const b of this.bodies) {
        if (b.merging) continue;
        b.vy += this.gravity * subDt;

        // Gentle linear & angular air damping for restful stacks
        const damp = Math.pow(0.992, subDt * 60);
        b.vx *= damp;
        b.vy *= damp;
        b.omega *= Math.pow(0.95, subDt * 60);

        b.x += b.vx * subDt;
        b.y += b.vy * subDt;
        b.angle += b.omega * subDt;

        this._resolveWalls(b);
      }

      // 2. Pairwise circle collisions & merge checks
      const len = this.bodies.length;
      for (let i = 0; i < len; i++) {
        const a = this.bodies[i];
        if (a.merging) continue;
        for (let j = i + 1; j < len; j++) {
          const b = this.bodies[j];
          if (b.merging) continue;

          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const minDist = a.r + b.r;
          const distSq = dx * dx + dy * dy;

          if (distSq < minDist * minDist) {
            // Same tier => trigger merge!
            if (a.tier === b.tier) {
              a.merging = true;
              b.merging = true;
              pendingMerges.push([a, b]);
              continue;
            }

            const dist = Math.sqrt(distSq) || 0.0001;
            const nx = dx / dist;
            const ny = dy / dist;
            const overlap = minDist - dist;

            const totalInvMass = a.invMass + b.invMass;
            // Positional correction
            const corr = overlap * 0.85;
            a.x -= nx * corr * (a.invMass / totalInvMass);
            a.y -= ny * corr * (a.invMass / totalInvMass);
            b.x += nx * corr * (b.invMass / totalInvMass);
            b.y += ny * corr * (b.invMass / totalInvMass);

            // Relative velocity
            const rvx = b.vx - a.vx;
            const rvy = b.vy - a.vy;
            const velAlongNormal = rvx * nx + rvy * ny;

            if (velAlongNormal < 0) {
              const e = Math.abs(velAlongNormal) > 95 ? this.restitution : 0.02;
              const jImpulse = (-(1 + e) * velAlongNormal) / totalInvMass;

              const ix = jImpulse * nx;
              const iy = jImpulse * ny;
              a.vx -= ix * a.invMass;
              a.vy -= iy * a.invMass;
              b.vx += ix * b.invMass;
              b.vy += iy * b.invMass;

              // Tangential rolling friction -> visible spin!
              const tx = -ny;
              const ty = nx;
              const vt = rvx * tx + rvy * ty;
              const jt = (-vt * 0.14) / totalInvMass;
              a.vx -= jt * tx * a.invMass;
              a.vy -= jt * ty * a.invMass;
              b.vx += jt * tx * b.invMass;
              b.vy += jt * ty * b.invMass;

              a.omega -= (jt * 0.035) / a.r;
              b.omega += (jt * 0.035) / b.r;

              a.hasCollided = true;
              b.hasCollided = true;

              if (Math.abs(velAlongNormal) > 155) {
                const intensity = Math.min(1, Math.abs(velAlongNormal) / 550);
                this.onCollide(intensity);
                a.scaleX = 1 + intensity * 0.07;
                a.scaleY = 1 - intensity * 0.07;
                b.scaleX = 1 + intensity * 0.07;
                b.scaleY = 1 - intensity * 0.07;
              }
            }
          }
        }
      }
    }

    // 3. Process merges cleanly outside substep loop
    if (pendingMerges.length > 0) {
      const mergedIds = new Set();
      for (const [a, b] of pendingMerges) {
        mergedIds.add(a.id);
        mergedIds.add(b.id);
      }
      this.bodies = this.bodies.filter((b) => !mergedIds.has(b.id));

      for (const [a, b] of pendingMerges) {
        const mx = (a.x + b.x) * 0.5;
        const my = (a.y + b.y) * 0.5;

        if (a.tier >= this.maxTier) {
          // Two top-tier fruits for the current level => SUPER HARVEST!
          this._nudgeNeighbors(mx, my, 175, 220);
          this.onSuperHarvest(mx, my, a.tier);
        } else {
          const nextTier = a.tier + 1;
          const merged = this.spawnFruit(nextTier, mx, my, {
            vx: (a.vx + b.vx) * 0.25,
            vy: Math.min(-45, (a.vy + b.vy) * 0.25),
            angle: (a.angle + b.angle) * 0.5,
            pop: true,
            hasCollided: true,
          });
          this._nudgeNeighbors(mx, my, merged.r + 52, 110);
          this.onMerge(merged, nextTier, mx, my);
        }
      }
    }

    // 4. Update squash-stretch spring, mood timers & danger-line check
    let highestRatio = 0;
    let overflowed = false;

    for (const b of this.bodies) {
      b.age += dt;
      b.scaleX += (1 - b.scaleX) * Math.min(1, dt * 15);
      b.scaleY += (1 - b.scaleY) * Math.min(1, dt * 15);

      if (b.moodTimer > 0) {
        b.moodTimer -= dt;
        if (b.moodTimer <= 0) b.mood = 'idle';
      }

      // Check danger line only for settled/collided fruits
      const eligible = b.hasCollided || b.age > 0.95;
      if (eligible && b.y - b.r < this.dangerY) {
        b.aboveLineTime += dt;
        const ratio = Math.min(1, b.aboveLineTime / this.dangerGraceSec);
        if (ratio > highestRatio) highestRatio = ratio;
        if (ratio > 0.25) b.mood = 'worried';
        if (b.aboveLineTime >= this.dangerGraceSec) {
          overflowed = true;
        }
      } else {
        b.aboveLineTime = Math.max(0, b.aboveLineTime - dt * 2.5);
        if (b.mood === 'worried') b.mood = 'idle';
      }
    }

    this.maxDangerRatio = highestRatio;
    if (overflowed) {
      this.onDangerOverflow();
    }
  }

  _resolveWalls(b) {
    const left = JAR.wallPad + b.r;
    const right = JAR.width - JAR.wallPad - b.r;
    const bottom = JAR.height - JAR.floorPad - b.r;

    if (b.x < left) {
      b.x = left;
      if (b.vx < 0) b.vx = -b.vx * this.restitution;
    } else if (b.x > right) {
      b.x = right;
      if (b.vx > 0) b.vx = -b.vx * this.restitution;
    }

    if (b.y > bottom) {
      const impact = b.vy;
      b.y = bottom;
      if (b.vy > 0) {
        b.vy = Math.abs(b.vy) > 95 ? -b.vy * this.restitution : 0;
        b.vx *= 0.96;
        b.omega = b.vx / Math.max(12, b.r);
        b.hasCollided = true;
        if (impact > 180) {
          const intensity = Math.min(1, impact / 600);
          this.onCollide(intensity);
          b.scaleX = 1 + intensity * 0.1;
          b.scaleY = 1 - intensity * 0.1;
        }
      }
    }
  }

  _nudgeNeighbors(cx, cy, radius, force) {
    for (const b of this.bodies) {
      const dx = b.x - cx;
      const dy = b.y - cy;
      const d = Math.hypot(dx, dy);
      if (d > 1 && d < radius) {
        const factor = 1 - d / radius;
        b.vx += (dx / d) * force * factor;
        b.vy += (dy / d) * force * factor - 35 * factor;
      }
    }
  }
}
