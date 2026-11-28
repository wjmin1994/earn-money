/**
 * 果园落果 — 8 子步 2D 圆形刚体物理引擎（微信小游戏 CommonJS 版）
 */

const { FRUITS, getLevelMaxTier, getLevelRadiusScale } = require('./fruits');

const JAR = {
  width: 420,
  height: 580,
  wallPad: 12,
  floorPad: 12,
  dangerY: 96,
  dropY: 46,
};

let nextBodyId = 1;

class PhysicsWorld {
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
   * 每过一关复利 +30% 难度缩放：diff = 1.3^(level - 1)，同时每关解锁 +1 顶层水果并自适应缩放半径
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

  findFruitAt(x, y) {
    for (let i = this.bodies.length - 1; i >= 0; i--) {
      const b = this.bodies[i];
      const dx = x - b.x;
      const dy = y - b.y;
      if (dx * dx + dy * dy <= (b.r + 8) * (b.r + 8)) {
        return b;
      }
    }
    return null;
  }

  step(dt) {
    const subDt = dt / this.substeps;
    const pendingMerges = [];
    let strongestImpact = 0;

    for (let s = 0; s < this.substeps; s++) {
      for (const b of this.bodies) {
        if (b.merging) continue;

        b.vy += this.gravity * subDt;
        const linearDamp = Math.pow(0.992, subDt * 60);
        b.vx *= linearDamp;
        b.vy *= linearDamp;
        b.omega *= Math.pow(0.95, subDt * 60);

        b.x += b.vx * subDt;
        b.y += b.vy * subDt;
        b.angle += b.omega * subDt;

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
              strongestImpact = Math.max(strongestImpact, impact);
              const sq = Math.min(0.11, (impact / 1800) * 0.14);
              b.scaleX = Math.max(b.scaleX, 1 + sq);
              b.scaleY = Math.min(b.scaleY, 1 - sq);
            }
          }
        }
      }

      const n = this.bodies.length;
      for (let i = 0; i < n; i++) {
        const a = this.bodies[i];
        if (a.merging) continue;
        for (let j = i + 1; j < n; j++) {
          const b = this.bodies[j];
          if (b.merging) continue;

          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const minDist = a.r + b.r;
          const distSq = dx * dx + dy * dy;

          if (distSq < minDist * minDist) {
            if (a.tier === b.tier) {
              a.merging = true;
              b.merging = true;
              pendingMerges.push([a, b]);
              continue;
            }

            const dist = Math.sqrt(distSq) || 0.0001;
            const nx = dx / dist;
            const ny = dy / dist;
            const overlap = (minDist - dist) * 0.85;
            const totalInvMass = a.invMass + b.invMass;

            a.x -= nx * overlap * (a.invMass / totalInvMass);
            a.y -= ny * overlap * (a.invMass / totalInvMass);
            b.x += nx * overlap * (b.invMass / totalInvMass);
            b.y += ny * overlap * (b.invMass / totalInvMass);

            const rvx = b.vx - a.vx;
            const rvy = b.vy - a.vy;
            const velAlongNormal = rvx * nx + rvy * ny;

            if (velAlongNormal < 0) {
              const e = Math.abs(velAlongNormal) > 95 ? this.restitution : 0.02;
              const jImp = (-(1 + e) * velAlongNormal) / totalInvMass;

              a.vx -= jImp * nx * a.invMass;
              a.vy -= jImp * ny * a.invMass;
              b.vx += jImp * nx * b.invMass;
              b.vy += jImp * ny * b.invMass;

              const tx = -ny;
              const ty = nx;
              const velAlongTangent = rvx * tx + rvy * ty;
              const jt = (-velAlongTangent * 0.14) / totalInvMass;

              a.vx -= jt * tx * a.invMass;
              a.vy -= jt * ty * a.invMass;
              b.vx += jt * tx * b.invMass;
              b.vy += jt * ty * b.invMass;

              a.omega -= (jt * 0.035) / a.r;
              b.omega += (jt * 0.035) / b.r;

              a.hasCollided = true;
              b.hasCollided = true;

              const impactSpeed = Math.abs(velAlongNormal);
              if (impactSpeed > 155) {
                strongestImpact = Math.max(strongestImpact, impactSpeed);
                const sq = Math.min(0.08, (impactSpeed / 1600) * 0.1);
                a.scaleX = Math.max(a.scaleX, 1 + sq);
                a.scaleY = Math.min(a.scaleY, 1 - sq);
                b.scaleX = Math.max(b.scaleX, 1 + sq);
                b.scaleY = Math.min(b.scaleY, 1 - sq);
              }
            }
          }
        }
      }
    }

    if (strongestImpact > 170) {
      this.onCollide(Math.min(1, (strongestImpact - 150) / 550));
    }

    if (pendingMerges.length > 0) {
      const removedIds = new Set();
      for (const [a, b] of pendingMerges) {
        removedIds.add(a.id);
        removedIds.add(b.id);
      }
      this.bodies = this.bodies.filter((b) => !removedIds.has(b.id));

      for (const [a, b] of pendingMerges) {
        const mx = (a.x + b.x) * 0.5;
        const my = (a.y + b.y) * 0.5;

        if (a.tier >= this.maxTier) {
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
          this.onMerge(merged, nextTier, mx, my);
        }
      }
    }

    let highestRatio = 0;
    let overflowTriggered = false;

    for (const b of this.bodies) {
      b.age += dt;
      b.scaleX += (1 - b.scaleX) * Math.min(1, dt * 15);
      b.scaleY += (1 - b.scaleY) * Math.min(1, dt * 15);

      if (b.moodTimer > 0) {
        b.moodTimer -= dt;
        if (b.moodTimer <= 0) b.mood = 'idle';
      }

      const settled = b.hasCollided || b.age > 0.95;
      if (settled && b.y - b.r < this.dangerY) {
        b.aboveLineTime += dt;
        const ratio = Math.min(1, b.aboveLineTime / this.dangerGraceSec);
        if (ratio > highestRatio) highestRatio = ratio;
        if (ratio > 0.25) b.mood = 'worried';
        if (b.aboveLineTime >= this.dangerGraceSec) {
          overflowTriggered = true;
        }
      } else {
        b.aboveLineTime = Math.max(0, b.aboveLineTime - dt * 2.5);
        if (b.mood === 'worried') b.mood = 'idle';
      }
    }

    this.maxDangerRatio = highestRatio;
    if (overflowTriggered) {
      this.onDangerOverflow();
    }
  }
}

module.exports = { JAR, PhysicsWorld };
