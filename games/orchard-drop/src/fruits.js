/**
 * Orchard Drop — 11 Handcrafted Procedural Fruit Tiers
 * Matches our sunlit wooden-crate key art with zero external image dependencies.
 */

export const FRUITS = [
  {
    id: 0,
    name: 'Cherry',
    radius: 17,
    score: 2,
    color: '#D92638',
    light: '#FF6B7A',
    dark: '#8C1120',
    juice: '#FF4757',
    dropWeight: 32,
  },
  {
    id: 1,
    name: 'Strawberry',
    radius: 23,
    score: 4,
    color: '#EF3340',
    light: '#FF7D85',
    dark: '#A81724',
    juice: '#FF5263',
    dropWeight: 28,
  },
  {
    id: 2,
    name: 'Grape',
    radius: 30,
    score: 8,
    color: '#6E44B8',
    light: '#A882E8',
    dark: '#41227A',
    juice: '#8E62DB',
    dropWeight: 22,
  },
  {
    id: 3,
    name: 'Tangerine',
    radius: 37,
    score: 16,
    color: '#FF8A1E',
    light: '#FFC266',
    dark: '#C95600',
    juice: '#FFA23A',
    dropWeight: 13,
  },
  {
    id: 4,
    name: 'Lemon',
    radius: 45,
    score: 32,
    color: '#F5CE22',
    light: '#FFF18A',
    dark: '#BA9200',
    juice: '#FFE047',
    dropWeight: 5,
  },
  {
    id: 5,
    name: 'Green Apple',
    radius: 54,
    score: 64,
    color: '#73C92D',
    light: '#B9F27C',
    dark: '#3D8212',
    juice: '#8FE344',
    dropWeight: 0,
  },
  {
    id: 6,
    name: 'Peach',
    radius: 63,
    score: 128,
    color: '#FF8E82',
    light: '#FFD0C2',
    dark: '#D45258',
    juice: '#FFA79E',
    dropWeight: 0,
  },
  {
    id: 7,
    name: 'Coconut',
    radius: 73,
    score: 256,
    color: '#8D5836',
    light: '#C28A62',
    dark: '#522E17',
    juice: '#F7EFE2',
    dropWeight: 0,
  },
  {
    id: 8,
    name: 'Melon',
    radius: 84,
    score: 512,
    color: '#8CD47E',
    light: '#CEF2BE',
    dark: '#4D9445',
    juice: '#A7E899',
    dropWeight: 0,
  },
  {
    id: 9,
    name: 'Pineapple',
    radius: 96,
    score: 1024,
    color: '#F4AE1D',
    light: '#FFE073',
    dark: '#B56B00',
    juice: '#FFD147',
    dropWeight: 0,
  },
  {
    id: 10,
    name: 'Watermelon',
    radius: 110,
    score: 2048,
    color: '#2E9E47',
    light: '#76DB78',
    dark: '#145C27',
    juice: '#FF4F64',
    dropWeight: 0,
  },
];

export const MAX_DROP_TIER = 4; // Level 1 drops Cherry .. Lemon

export function pickRandomDropTier(level = 1) {
  // Level 1: Tiers 0..4; Level 2-3: unlock Tier 5 (Green Apple); Level 4+: unlock Tier 6 (Peach)
  const maxTier = level >= 4 ? 6 : level >= 2 ? 5 : MAX_DROP_TIER;
  const boost = Math.max(0, level - 1);
  const weights = [];
  let total = 0;

  for (let i = 0; i <= maxTier; i++) {
    let w = FRUITS[i].dropWeight;
    if (i === 5) w = 4 + Math.min(8, (level - 2) * 3);
    if (i === 6) w = 2 + Math.min(6, (level - 4) * 2);
    // Higher levels gradually shift weight from tiny cherries toward bulkier mid-tier fruits
    if (i <= 1) w = Math.max(10, w - boost * 4.5);
    else if (i >= 2 && i <= 4) w = w + boost * 3.2;
    weights.push(w);
    total += w;
  }

  let roll = Math.random() * total;
  for (let i = 0; i <= maxTier; i++) {
    roll -= weights[i];
    if (roll <= 0) return i;
  }
  return 0;
}

/**
 * Bake crisp offscreen sprites (body + texture + leaves/crown) at 2x DPI.
 * Faces are drawn live per-frame so eyes blink and react dynamically!
 */
export function bakeFruitSprites() {
  const sprites = [];
  const dpr = 2;

  for (const fruit of FRUITS) {
    const r = fruit.radius;
    const pad = Math.ceil(r * 0.42) + 8;
    const size = (r + pad) * 2;

    const canvas = document.createElement('canvas');
    canvas.width = size * dpr;
    canvas.height = size * dpr;
    const ctx = canvas.getContext('2d');
    ctx.scale(dpr, dpr);

    const cx = size / 2;
    const cy = size / 2;

    drawFruitBase(ctx, fruit, cx, cy, r);

    sprites.push({
      canvas,
      size,
      half: size / 2,
      radius: r,
    });
  }

  return sprites;
}

function drawFruitBase(ctx, fruit, cx, cy, r) {
  ctx.save();
  ctx.translate(cx, cy);

  // Soft ambient contact tint
  const grad = ctx.createRadialGradient(-r * 0.32, -r * 0.34, r * 0.1, 0, 0, r);
  grad.addColorStop(0, fruit.light);
  grad.addColorStop(0.62, fruit.color);
  grad.addColorStop(1, fruit.dark);

  // Main sphere
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fillStyle = grad;
  ctx.fill();

  // Clip interior textures
  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.clip();

  // Fruit-specific surface details
  if (fruit.id === 1) {
    // Strawberry golden seeds
    ctx.fillStyle = 'rgba(255, 236, 150, 0.85)';
    const seeds = [
      [-0.45, -0.1], [0.45, -0.1], [-0.58, 0.25], [0.58, 0.25],
      [-0.28, 0.48], [0.28, 0.48], [0, 0.65], [-0.35, -0.48], [0.35, -0.48],
    ];
    for (const [sx, sy] of seeds) {
      ctx.beginPath();
      ctx.ellipse(sx * r, sy * r, r * 0.055, r * 0.085, sx * 0.4, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (fruit.id === 2) {
    // Grape velvety bloom cluster dots
    ctx.fillStyle = 'rgba(220, 200, 255, 0.16)';
    ctx.beginPath();
    ctx.arc(-r * 0.22, -r * 0.22, r * 0.48, 0, Math.PI * 2);
    ctx.fill();
  } else if (fruit.id === 3 || fruit.id === 4) {
    // Citrus pores / dimples
    ctx.fillStyle = 'rgba(180, 90, 0, 0.14)';
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2 + 0.3;
      const d = r * (0.58 + (i % 3) * 0.11);
      ctx.beginPath();
      ctx.arc(Math.cos(a) * d, Math.sin(a) * d, r * 0.032, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (fruit.id === 6) {
    // Peach warm golden blush + subtle cleft crease
    const peachGlow = ctx.createRadialGradient(r * 0.3, r * 0.35, r * 0.05, r * 0.2, r * 0.2, r * 0.9);
    peachGlow.addColorStop(0, 'rgba(255, 232, 165, 0.55)');
    peachGlow.addColorStop(1, 'rgba(255, 232, 165, 0)');
    ctx.fillStyle = peachGlow;
    ctx.fillRect(-r, -r, r * 2, r * 2);

    ctx.strokeStyle = 'rgba(196, 62, 74, 0.28)';
    ctx.lineWidth = Math.max(2, r * 0.045);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.92);
    ctx.quadraticCurveTo(r * 0.14, -r * 0.42, 0, -r * 0.15);
    ctx.stroke();
  } else if (fruit.id === 7) {
    // Coconut fibrous rings + creamy inner ring rim
    ctx.strokeStyle = 'rgba(65, 34, 15, 0.28)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 6; i++) {
      const y = -r * 0.65 + i * r * 0.28;
      ctx.beginPath();
      ctx.moveTo(-r, y);
      ctx.quadraticCurveTo(0, y + (i % 2 === 0 ? 8 : -8), r, y);
      ctx.stroke();
    }
    // 3 cute coconut dimples at top
    ctx.fillStyle = 'rgba(56, 28, 12, 0.48)';
    for (const [dx, dy] of [[-0.22, -0.58], [0.22, -0.58], [0, -0.42]]) {
      ctx.beginPath();
      ctx.arc(dx * r, dy * r, r * 0.085, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (fruit.id === 8) {
    // Honeydew netted melon lattice
    ctx.strokeStyle = 'rgba(235, 255, 224, 0.34)';
    ctx.lineWidth = Math.max(1.5, r * 0.025);
    for (let i = -3; i <= 3; i++) {
      ctx.beginPath();
      ctx.moveTo(i * r * 0.36 - r * 0.4, -r);
      ctx.lineTo(i * r * 0.36 + r * 0.4, r);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(i * r * 0.36 + r * 0.4, -r);
      ctx.lineTo(i * r * 0.36 - r * 0.4, r);
      ctx.stroke();
    }
  } else if (fruit.id === 9) {
    // Pineapple golden diamond grid
    ctx.strokeStyle = 'rgba(176, 98, 0, 0.32)';
    ctx.lineWidth = Math.max(2, r * 0.026);
    const step = r * 0.34;
    for (let offset = -r * 2; offset <= r * 2; offset += step) {
      ctx.beginPath();
      ctx.moveTo(offset - r, -r);
      ctx.lineTo(offset + r, r);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(offset + r, -r);
      ctx.lineTo(offset - r, r);
      ctx.stroke();
    }
  } else if (fruit.id === 10) {
    // Watermelon wavy emerald stripes!
    ctx.strokeStyle = 'rgba(16, 84, 34, 0.62)';
    ctx.lineWidth = r * 0.13;
    ctx.lineCap = 'round';
    const stripeXs = [-0.66, -0.33, 0, 0.33, 0.66];
    for (const sx of stripeXs) {
      ctx.beginPath();
      ctx.moveTo(sx * r, -r * 1.05);
      ctx.bezierCurveTo(
        (sx + 0.08) * r, -r * 0.35,
        (sx - 0.08) * r, r * 0.35,
        sx * r, r * 1.05
      );
      ctx.stroke();
    }
  }

  // Rim bounce light at bottom-right
  const rimGrad = ctx.createRadialGradient(r * 0.3, r * 0.42, r * 0.2, 0, 0, r);
  rimGrad.addColorStop(0.65, 'rgba(255,255,255,0)');
  rimGrad.addColorStop(1, 'rgba(255, 250, 230, 0.25)');
  ctx.fillStyle = rimGrad;
  ctx.fillRect(-r, -r, r * 2, r * 2);

  // Crisp glossy specular pill at top-left
  ctx.fillStyle = 'rgba(255, 255, 255, 0.48)';
  ctx.beginPath();
  ctx.ellipse(-r * 0.33, -r * 0.36, r * 0.22, r * 0.11, -0.65, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = 'rgba(255, 255, 255, 0.36)';
  ctx.beginPath();
  ctx.arc(-r * 0.12, -r * 0.56, r * 0.06, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore(); // end interior clip

  // Crisp warm outline
  ctx.beginPath();
  ctx.arc(0, 0, r - 0.75, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(58, 30, 12, 0.36)';
  ctx.lineWidth = Math.max(1.8, Math.min(3.2, r * 0.045));
  ctx.stroke();

  // Toppers (stems, leafy crowns, golden crown for Watermelon!)
  if (fruit.id === 0 || fruit.id === 5) {
    // Stem + single fresh leaf
    ctx.strokeStyle = '#6B3E26';
    ctx.lineWidth = Math.max(2, r * 0.08);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.88);
    ctx.quadraticCurveTo(r * 0.08, -r * 1.18, r * 0.22, -r * 1.24);
    ctx.stroke();

    drawLeaf(ctx, r * 0.04, -r * 0.96, r * 0.34, -0.45);
  } else if (fruit.id === 1) {
    // Strawberry leafy calyx
    for (let i = -2; i <= 2; i++) {
      drawLeaf(ctx, i * r * 0.14, -r * 0.88, r * 0.28, -Math.PI / 2 + i * 0.45);
    }
  } else if (fruit.id === 3 || fruit.id === 4 || fruit.id === 6 || fruit.id === 8) {
    // Single cheerful orchard leaf
    drawLeaf(ctx, r * 0.1, -r * 0.92, r * 0.28, -0.5);
  } else if (fruit.id === 9) {
    // Pineapple leafy crown
    for (let i = -2; i <= 2; i++) {
      drawLeaf(ctx, i * r * 0.13, -r * 0.92, r * (0.34 - Math.abs(i) * 0.04), -Math.PI / 2 + i * 0.35);
    }
  } else if (fruit.id === 10) {
    // Golden Watermelon Crown!!
    ctx.save();
    ctx.translate(0, -r * 0.95);
    ctx.beginPath();
    ctx.moveTo(-r * 0.26, 4);
    ctx.lineTo(-r * 0.31, -r * 0.24);
    ctx.lineTo(-r * 0.12, -r * 0.08);
    ctx.lineTo(0, -r * 0.31);
    ctx.lineTo(r * 0.12, -r * 0.08);
    ctx.lineTo(r * 0.31, -r * 0.24);
    ctx.lineTo(r * 0.26, 4);
    ctx.closePath();

    const crownGrad = ctx.createLinearGradient(0, -r * 0.3, 0, 4);
    crownGrad.addColorStop(0, '#FFF28A');
    crownGrad.addColorStop(0.55, '#F5B800');
    crownGrad.addColorStop(1, '#C97B00');
    ctx.fillStyle = crownGrad;
    ctx.fill();
    ctx.strokeStyle = '#6E3F00';
    ctx.lineWidth = 2.4;
    ctx.lineJoin = 'round';
    ctx.stroke();

    // Emerald crown gem
    ctx.fillStyle = '#2ECC71';
    ctx.beginPath();
    ctx.arc(0, -r * 0.08, r * 0.055, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  ctx.restore();
}

function drawLeaf(ctx, x, y, len, angle) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(len * 0.5, -len * 0.45, len, 0);
  ctx.quadraticCurveTo(len * 0.5, len * 0.45, 0, 0);
  ctx.fillStyle = '#4BB543';
  ctx.fill();
  ctx.strokeStyle = '#256B24';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.restore();
}

/**
 * Draw animated expressive cute face on a fruit body.
 */
export function drawFruitFace(ctx, r, mood, blink) {
  if (r < 15) return;
  const eyeOffsetX = r * 0.26;
  const eyeY = -r * 0.02;
  const eyeR = Math.max(2.1, r * 0.082);

  // Rosy cheeks
  ctx.fillStyle = 'rgba(255, 110, 125, 0.42)';
  ctx.beginPath();
  ctx.ellipse(-eyeOffsetX * 1.25, eyeY + r * 0.14, r * 0.11, r * 0.065, 0, 0, Math.PI * 2);
  ctx.ellipse(eyeOffsetX * 1.25, eyeY + r * 0.14, r * 0.11, r * 0.065, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#331A0E';
  ctx.strokeStyle = '#331A0E';
  ctx.lineCap = 'round';
  ctx.lineWidth = Math.max(1.7, r * 0.052);

  // Eyes
  if (mood === 'happy') {
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.arc(side * eyeOffsetX, eyeY + eyeR * 0.2, eyeR * 1.15, Math.PI * 1.12, Math.PI * 1.88);
      ctx.stroke();
    }
  } else if (blink) {
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(side * eyeOffsetX - eyeR, eyeY);
      ctx.lineTo(side * eyeOffsetX + eyeR, eyeY);
      ctx.stroke();
    }
  } else {
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.arc(side * eyeOffsetX, eyeY, eyeR, 0, Math.PI * 2);
      ctx.fill();
      // Eye sparkle
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(side * eyeOffsetX - eyeR * 0.32, eyeY - eyeR * 0.34, eyeR * 0.38, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#331A0E';
    }
  }

  // Mouth
  const mouthY = eyeY + r * 0.14;
  if (mood === 'surprised') {
    ctx.beginPath();
    ctx.arc(0, mouthY + r * 0.02, Math.max(2.2, r * 0.075), 0, Math.PI * 2);
    ctx.fill();
  } else if (mood === 'worried') {
    ctx.beginPath();
    ctx.arc(0, mouthY + r * 0.1, r * 0.11, Math.PI * 1.18, Math.PI * 1.82);
    ctx.stroke();
  } else {
    // Cheerful smile
    ctx.beginPath();
    ctx.arc(0, mouthY - r * 0.02, r * 0.125, Math.PI * 0.15, Math.PI * 0.85);
    ctx.stroke();
  }
}
