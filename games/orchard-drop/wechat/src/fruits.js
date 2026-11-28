/**
 * 果园落果 — 11 级纯 Canvas 过程化绘制水果 & 动态表情 & 关卡掉落池（无任何 DOM 依赖）
 */

const FRUITS = [
  { id: 0, name: '樱桃', radius: 17, score: 2, color: '#D92638', light: '#FF6B7A', dark: '#8C1120', juice: '#FF4757', dropWeight: 32 },
  { id: 1, name: '草莓', radius: 23, score: 4, color: '#EF3340', light: '#FF7D85', dark: '#A81724', juice: '#FF5263', dropWeight: 28 },
  { id: 2, name: '葡萄', radius: 30, score: 8, color: '#6E44B8', light: '#A882E8', dark: '#41227A', juice: '#8E62DB', dropWeight: 22 },
  { id: 3, name: '橘子', radius: 37, score: 16, color: '#FF8A1E', light: '#FFC266', dark: '#C95600', juice: '#FFA23A', dropWeight: 13 },
  { id: 4, name: '柠檬', radius: 45, score: 32, color: '#F5CE22', light: '#FFF18A', dark: '#BA9200', juice: '#FFE047', dropWeight: 5 },
  { id: 5, name: '青苹果', radius: 54, score: 64, color: '#73C92D', light: '#B9F27C', dark: '#3D8212', juice: '#8FE344', dropWeight: 0 },
  { id: 6, name: '蜜桃', radius: 63, score: 128, color: '#FF8E82', light: '#FFD0C2', dark: '#D45258', juice: '#FFA79E', dropWeight: 0 },
  { id: 7, name: '椰子', radius: 73, score: 256, color: '#8D5836', light: '#C28A62', dark: '#522E17', juice: '#F7EFE2', dropWeight: 0 },
  { id: 8, name: '甜瓜', radius: 84, score: 512, color: '#8CD47E', light: '#CEF2BE', dark: '#4D9445', juice: '#A7E899', dropWeight: 0 },
  { id: 9, name: '菠萝', radius: 96, score: 1024, color: '#F4AE1D', light: '#FFE073', dark: '#B56B00', juice: '#FFD147', dropWeight: 0 },
  { id: 10, name: '大西瓜', radius: 110, score: 2048, color: '#2E9E47', light: '#76DB78', dark: '#145C27', juice: '#FF4F64', dropWeight: 0 },
  { id: 11, name: '黄金南瓜', radius: 114, score: 4096, color: '#F07B19', light: '#FFD07A', dark: '#9C3E00', juice: '#FFAE38', dropWeight: 0 },
  { id: 12, name: '红心火龙果', radius: 118, score: 8192, color: '#E52E7A', light: '#FF85BA', dark: '#8C0E45', juice: '#FF549E', dropWeight: 0 },
  { id: 13, name: '榴莲之王', radius: 122, score: 16384, color: '#B5B024', light: '#E8E36B', dark: '#69660B', juice: '#F5E76E', dropWeight: 0 },
  { id: 14, name: '星空哈密瓜', radius: 126, score: 32768, color: '#3B64CC', light: '#8EB8FF', dark: '#1B3178', juice: '#74A9FF', dropWeight: 0 },
  { id: 15, name: '皇冠芒果', radius: 130, score: 65536, color: '#F24C27', light: '#FFD45E', dark: '#9B1C08', juice: '#FF9A3C', dropWeight: 0 },
  { id: 16, name: '翡翠杨桃', radius: 134, score: 131072, color: '#1AA87A', light: '#7CF2C6', dark: '#0A5E42', juice: '#5AE3B2', dropWeight: 0 },
  { id: 17, name: '红宝石榴', radius: 138, score: 262144, color: '#B5163B', light: '#FF6B8A', dark: '#5E051A', juice: '#E82E58', dropWeight: 0 },
  { id: 18, name: '冰晶雪梨', radius: 142, score: 524288, color: '#4BBCE0', light: '#D9F8FF', dark: '#196C8C', juice: '#9EEAFF', dropWeight: 0 },
  { id: 19, name: '彩虹神果', radius: 146, score: 1048576, color: '#FF70A6', light: '#FFF38A', dark: '#5B3CC4', juice: '#FFCA3A', dropWeight: 0 },
];

const MAX_DROP_TIER = 4;
const BASE_MAX_TIER = 10;

function getLevelMaxTier(level = 1) {
  return Math.min(FRUITS.length - 1, BASE_MAX_TIER + Math.max(0, level - 1));
}

function getLevelRadiusScale(level = 1) {
  const topR = FRUITS[getLevelMaxTier(level)].radius;
  return Math.min(1, 112 / topR);
}

function getScaledRadius(tier, level = 1) {
  return FRUITS[tier].radius * getLevelRadiusScale(level);
}

/**
 * 随关卡提升动态扩大掉落池（Lv.2+ 解锁青苹果，Lv.4+ 解锁蜜桃）并提升中高阶水果权重
 */
function pickRandomDropTier(level = 1) {
  const maxTier = level >= 4 ? 6 : level >= 2 ? 5 : MAX_DROP_TIER;
  const boost = Math.max(0, level - 1);
  const weights = [];
  let total = 0;

  for (let i = 0; i <= maxTier; i++) {
    let w = FRUITS[i].dropWeight;
    if (i === 5) w = 4 + Math.min(8, (level - 2) * 3);
    if (i === 6) w = 2 + Math.min(6, (level - 4) * 2);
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

function drawFruitDecorations(ctx, fruit) {
  const r = fruit.radius;

  if (fruit.id === 0) {
    ctx.strokeStyle = '#5B3418';
    ctx.lineWidth = 2.4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, -r + 2);
    ctx.quadraticCurveTo(4, -r - 8, 9, -r - 6);
    ctx.stroke();
    drawLeaf(ctx, 2, -r - 3, 9, -0.5);
  } else if (fruit.id === 1) {
    ctx.fillStyle = '#FFE484';
    const pts = [[-0.45, -0.2], [0.45, -0.2], [-0.55, 0.25], [0.55, 0.25], [-0.25, 0.55], [0.25, 0.55], [0, -0.52]];
    for (const [px, py] of pts) {
      ctx.beginPath();
      ctx.ellipse(px * r, py * r, 1.5, 2.2, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#43A838';
    ctx.strokeStyle = '#22611D';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    for (let i = 0; i < 5; i++) {
      const a = -Math.PI + (i / 4) * Math.PI;
      const sx = Math.cos(a) * (r * 0.55);
      const sy = -r * 0.82 + Math.sin(a) * 3;
      if (i === 0) ctx.moveTo(sx, sy);
      else ctx.lineTo(sx, sy);
      ctx.lineTo(sx * 0.55, -r - 5);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (fruit.id === 2) {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
    for (const [px, py, br] of [[-0.36, -0.3, 0.26], [0.36, -0.26, 0.24], [0, 0.42, 0.26]]) {
      ctx.beginPath();
      ctx.arc(px * r, py * r, br * r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = '#5B3418';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(0, -r + 2);
    ctx.lineTo(0, -r - 7);
    ctx.stroke();
    drawLeaf(ctx, 1, -r - 4, 11, -0.45);
  } else if (fruit.id === 3) {
    ctx.fillStyle = 'rgba(186, 76, 0, 0.2)';
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * r * 0.72, Math.sin(a) * r * 0.72, 1.5, 0, Math.PI * 2);
      ctx.fill();
    }
    drawLeaf(ctx, 0, -r - 1, 14, -0.5);
  } else if (fruit.id === 4) {
    ctx.fillStyle = '#EBC213';
    ctx.strokeStyle = fruit.dark;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, -r + 1, 6, Math.PI, 0);
    ctx.fill();
    ctx.stroke();
    drawLeaf(ctx, 2, -r - 2, 15, -0.42);
  } else if (fruit.id === 5) {
    ctx.strokeStyle = '#5B3418';
    ctx.lineWidth = 3.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, -r + 5);
    ctx.quadraticCurveTo(3, -r - 9, 7, -r - 11);
    ctx.stroke();
    drawLeaf(ctx, 2, -r - 3, 18, -0.4);
  } else if (fruit.id === 6) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(0, 0, r - 1, 0, Math.PI * 2);
    ctx.clip();
    ctx.strokeStyle = 'rgba(212, 82, 88, 0.25)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(r * 0.22, 0, r * 0.92, Math.PI * 0.65, Math.PI * 1.35);
    ctx.stroke();
    ctx.restore();
    drawLeaf(ctx, 1, -r - 1, 19, -0.45);
    drawLeaf(ctx, -1, -r - 1, 15, -Math.PI + 0.55);
  } else if (fruit.id === 7) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(0, 0, r - 1, 0, Math.PI * 2);
    ctx.clip();
    ctx.strokeStyle = 'rgba(65, 34, 14, 0.35)';
    ctx.lineWidth = 2;
    for (let i = -3; i <= 3; i++) {
      ctx.beginPath();
      ctx.moveTo(-r, i * 16);
      ctx.quadraticCurveTo(0, i * 16 + 8, r, i * 16 - 4);
      ctx.stroke();
    }
    ctx.fillStyle = '#472510';
    for (const [cx, cy] of [[-13, -38], [13, -38], [0, -25]]) {
      ctx.beginPath();
      ctx.ellipse(cx, cy, 6.5, 5, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  } else if (fruit.id === 8) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(0, 0, r - 1, 0, Math.PI * 2);
    ctx.clip();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.32)';
    ctx.lineWidth = 2.2;
    for (let i = -4; i <= 4; i++) {
      ctx.beginPath();
      ctx.moveTo(-r, i * 24);
      ctx.lineTo(r, i * 24 + r * 0.65);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(r, i * 24);
      ctx.lineTo(-r, i * 24 + r * 0.65);
      ctx.stroke();
    }
    ctx.restore();
    ctx.strokeStyle = '#6B421E';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, -r + 3);
    ctx.lineTo(0, -r - 9);
    ctx.moveTo(-9, -r - 9);
    ctx.lineTo(9, -r - 9);
    ctx.stroke();
  } else if (fruit.id === 9) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(0, 0, r - 1, 0, Math.PI * 2);
    ctx.clip();
    ctx.strokeStyle = 'rgba(181, 107, 0, 0.32)';
    ctx.lineWidth = 2.4;
    for (let i = -5; i <= 5; i++) {
      ctx.beginPath();
      ctx.moveTo(-r, i * 26);
      ctx.lineTo(r, i * 26 + r);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(r, i * 26);
      ctx.lineTo(-r, i * 26 + r);
      ctx.stroke();
    }
    ctx.restore();
    const leaves = [[-26, -0.55, 28], [-12, -0.28, 36], [0, 0, 42], [12, 0.28, 36], [26, 0.55, 28]];
    for (const [lx, rot, lh] of leaves) {
      ctx.save();
      ctx.translate(lx * 0.45, -r + 4);
      ctx.rotate(rot);
      ctx.beginPath();
      ctx.moveTo(-7, 0);
      ctx.quadraticCurveTo(0, -lh, 7, 0);
      ctx.closePath();
      ctx.fillStyle = '#3EA836';
      ctx.fill();
      ctx.strokeStyle = '#1E611B';
      ctx.lineWidth = 1.8;
      ctx.stroke();
      ctx.restore();
    }
  } else if (fruit.id === 10) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(0, 0, r - 1, 0, Math.PI * 2);
    ctx.clip();
    ctx.strokeStyle = '#145E26';
    ctx.lineWidth = 9;
    ctx.lineCap = 'round';
    for (let s = -3; s <= 3; s++) {
      ctx.beginPath();
      const xOff = s * 30;
      for (let y = -r - 10; y <= r + 10; y += 14) {
        const wave = Math.sin(y * 0.09 + s) * 6;
        const x = xOff * (1 - (y * y) / (r * r * 3.1)) + wave;
        if (y === -r - 10) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    ctx.restore();

    ctx.save();
    ctx.translate(0, -r + 6);
    ctx.beginPath();
    ctx.moveTo(-26, 0);
    ctx.lineTo(-30, -24);
    ctx.lineTo(-12, -12);
    ctx.lineTo(0, -32);
    ctx.lineTo(12, -12);
    ctx.lineTo(30, -24);
    ctx.lineTo(26, 0);
    ctx.closePath();
    const cg = ctx.createLinearGradient(0, -32, 0, 0);
    cg.addColorStop(0, '#FFF08A');
    cg.addColorStop(0.5, '#F5B922');
    cg.addColorStop(1, '#D48400');
    ctx.fillStyle = cg;
    ctx.fill();
    ctx.strokeStyle = '#8F5100';
    ctx.lineWidth = 2.4;
    ctx.lineJoin = 'round';
    ctx.stroke();
    ctx.fillStyle = '#FF4757';
    ctx.beginPath();
    ctx.arc(0, -9, 4.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  } else if (fruit.id === 11) {
    ctx.save();
    ctx.beginPath(); ctx.arc(0, 0, r - 1, 0, Math.PI * 2); ctx.clip();
    ctx.strokeStyle = 'rgba(156, 62, 0, 0.36)'; ctx.lineWidth = r * 0.06;
    for (const rx of [-0.55, -0.25, 0.25, 0.55]) {
      ctx.beginPath(); ctx.ellipse(rx * r * 0.6, 0, Math.abs(rx) * r * 0.72, r * 1.02, 0, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.restore();
    ctx.strokeStyle = '#4B7A27'; ctx.lineWidth = r * 0.085; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(0, -r + 4); ctx.quadraticCurveTo(-8, -r - 16, 12, -r - 20); ctx.stroke();
    drawLeaf(ctx, 5, -r - 2, 22, -0.35);
  } else if (fruit.id === 12) {
    ctx.save();
    ctx.beginPath(); ctx.arc(0, 0, r - 1, 0, Math.PI * 2); ctx.clip();
    ctx.fillStyle = '#8BE041';
    for (const [sx, sy, rot] of [[-0.58, -0.25, -0.5], [0.58, -0.25, 0.5], [-0.5, 0.35, -0.8], [0.5, 0.35, 0.8], [0, -0.62, 0]]) {
      ctx.save(); ctx.translate(sx * r, sy * r); ctx.rotate(rot);
      ctx.beginPath(); ctx.moveTo(-r * 0.09, r * 0.07); ctx.quadraticCurveTo(0, -r * 0.16, r * 0.09, r * 0.07); ctx.closePath(); ctx.fill();
      ctx.restore();
    }
    ctx.restore();
    for (let i = -2; i <= 2; i++) drawLeaf(ctx, i * r * 0.14, -r * 0.9, r * 0.26, -Math.PI / 2 + i * 0.45);
  } else if (fruit.id === 13) {
    ctx.save();
    ctx.beginPath(); ctx.arc(0, 0, r - 1, 0, Math.PI * 2); ctx.clip();
    ctx.strokeStyle = 'rgba(105, 102, 11, 0.38)'; ctx.lineWidth = 2.6;
    const step = r * 0.28;
    for (let o = -r * 2; o <= r * 2; o += step) {
      ctx.beginPath(); ctx.moveTo(o - r, -r); ctx.lineTo(o + r, r); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(o + r, -r); ctx.lineTo(o - r, r); ctx.stroke();
    }
    ctx.restore();
    for (let i = -2; i <= 2; i++) drawLeaf(ctx, i * r * 0.13, -r * 0.92, r * 0.3, -Math.PI / 2 + i * 0.35);
  } else if (fruit.id === 14) {
    ctx.save();
    ctx.beginPath(); ctx.arc(0, 0, r - 1, 0, Math.PI * 2); ctx.clip();
    ctx.fillStyle = '#FFE87A';
    for (const [sx, sy, sr] of [[-0.45, -0.42, 4.5], [0.46, -0.35, 5], [-0.52, 0.28, 3.8], [0.48, 0.36, 4.2], [0, -0.58, 5.2], [0.14, 0.52, 3.5]]) {
      ctx.beginPath(); ctx.arc(sx * r, sy * r, sr, 0, Math.PI * 2); ctx.fill();
    }
    ctx.strokeStyle = 'rgba(190, 220, 255, 0.28)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(0, 0, r * 0.72, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
    drawRoyalCrown(ctx, r, '#5CE1E6');
  } else if (fruit.id === 15) {
    ctx.save();
    ctx.beginPath(); ctx.arc(0, 0, r - 1, 0, Math.PI * 2); ctx.clip();
    const mg = ctx.createLinearGradient(-r, -r, r, r);
    mg.addColorStop(0, 'rgba(255, 232, 95, 0.7)');
    mg.addColorStop(0.55, 'rgba(255, 110, 40, 0.12)');
    mg.addColorStop(1, 'rgba(180, 20, 10, 0.45)');
    ctx.fillStyle = mg; ctx.fillRect(-r, -r, r * 2, r * 2);
    ctx.restore();
    drawLeaf(ctx, 4, -r - 1, 28, -0.45);
  } else if (fruit.id === 16) {
    ctx.save();
    ctx.beginPath(); ctx.arc(0, 0, r - 1, 0, Math.PI * 2); ctx.clip();
    ctx.strokeStyle = 'rgba(220, 255, 240, 0.48)'; ctx.lineWidth = 3.2;
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); ctx.stroke();
    }
    ctx.restore();
    for (let i = -2; i <= 2; i++) drawLeaf(ctx, i * r * 0.13, -r * 0.92, r * 0.28, -Math.PI / 2 + i * 0.35);
  } else if (fruit.id === 17) {
    ctx.save();
    ctx.beginPath(); ctx.arc(0, 0, r - 1, 0, Math.PI * 2); ctx.clip();
    ctx.fillStyle = 'rgba(255, 180, 200, 0.48)';
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      ctx.beginPath(); ctx.arc(Math.cos(a) * r * 0.62, Math.sin(a) * r * 0.62, 5.2, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
    drawRoyalCrown(ctx, r, '#FF4757');
  } else if (fruit.id === 18) {
    ctx.save();
    ctx.beginPath(); ctx.arc(0, 0, r - 1, 0, Math.PI * 2); ctx.clip();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.56)'; ctx.lineWidth = 2.4;
    for (const [sx, sy, sz] of [[-0.44, -0.34, 10], [0.46, -0.22, 9], [0, 0.52, 8]]) {
      const px = sx * r, py = sy * r;
      ctx.beginPath(); ctx.moveTo(px - sz, py); ctx.lineTo(px + sz, py); ctx.moveTo(px, py - sz); ctx.lineTo(px, py + sz); ctx.stroke();
    }
    ctx.restore();
    ctx.strokeStyle = '#5B3418'; ctx.lineWidth = 4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(0, -r + 5); ctx.quadraticCurveTo(6, -r - 14, 14, -r - 18); ctx.stroke();
    drawLeaf(ctx, 4, -r - 4, 24, -0.4);
  } else if (fruit.id === 19) {
    ctx.save();
    ctx.beginPath(); ctx.arc(0, 0, r - 1, 0, Math.PI * 2); ctx.clip();
    const rg = ctx.createLinearGradient(-r, -r, r, r);
    rg.addColorStop(0, '#FF595E'); rg.addColorStop(0.22, '#FFCA3A');
    rg.addColorStop(0.45, '#8AC926'); rg.addColorStop(0.7, '#1982C4'); rg.addColorStop(1, '#9B5DE5');
    ctx.fillStyle = rg; ctx.fillRect(-r, -r, r * 2, r * 2);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.58)';
    for (const [sx, sy] of [[-0.45, -0.45], [0.48, -0.38], [-0.48, 0.36], [0.44, 0.44]]) {
      ctx.beginPath(); ctx.arc(sx * r, sy * r, 5.5, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
    drawRoyalCrown(ctx, r, '#FF4757');
  }
}

function drawRoyalCrown(ctx, r, gemColor) {
  ctx.save();
  ctx.translate(0, -r + 6);
  ctx.beginPath();
  ctx.moveTo(-28, 0); ctx.lineTo(-32, -26); ctx.lineTo(-13, -13); ctx.lineTo(0, -34);
  ctx.lineTo(13, -13); ctx.lineTo(32, -26); ctx.lineTo(28, 0); ctx.closePath();
  const cg = ctx.createLinearGradient(0, -34, 0, 0);
  cg.addColorStop(0, '#FFF08A'); cg.addColorStop(0.5, '#F5B922'); cg.addColorStop(1, '#D48400');
  ctx.fillStyle = cg; ctx.fill();
  ctx.strokeStyle = '#8F5100'; ctx.lineWidth = 2.4; ctx.lineJoin = 'round'; ctx.stroke();
  ctx.fillStyle = gemColor;
  ctx.beginPath(); ctx.arc(0, -9, 4.5, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

/**
 * 离屏预烘焙全部 20 级水果图元（传入平台 createOffscreenCanvas 工厂，支持 wx.createCanvas）
 */
function bakeFruitSprites(createOffscreenCanvas) {
  const sprites = [];
  const dpr = 2;

  for (const fruit of FRUITS) {
    const r = fruit.radius;
    const pad = Math.ceil(r * 0.42) + 8;
    const size = (r + pad) * 2;

    const canvas = createOffscreenCanvas(size * dpr, size * dpr);
    const ctx = canvas.getContext('2d');
    ctx.scale(dpr, dpr);
    ctx.translate(size / 2, size / 2);

    const grad = ctx.createRadialGradient(-r * 0.32, -r * 0.34, r * 0.1, 0, 0, r);
    grad.addColorStop(0, fruit.light);
    grad.addColorStop(0.58, fruit.color);
    grad.addColorStop(1, fruit.dark);

    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fillStyle = grad;
    ctx.fill();

    drawFruitDecorations(ctx, fruit);

    ctx.save();
    ctx.beginPath();
    ctx.ellipse(-r * 0.34, -r * 0.36, r * 0.28, r * 0.14, -Math.PI / 5, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.34)';
    ctx.fill();
    ctx.restore();

    ctx.beginPath();
    ctx.arc(0, 0, r - 1, 0, Math.PI * 2);
    ctx.strokeStyle = fruit.dark;
    ctx.lineWidth = Math.max(2, r * 0.048);
    ctx.stroke();

    sprites.push({
      canvas,
      size,
      half: size / 2,
      radius: r,
    });
  }

  return sprites;
}

function drawFruitFace(ctx, r, mood = 'idle', blinking = false) {
  const eyeX = r * 0.25;
  const eyeY = -r * 0.04;
  const eyeR = Math.max(2.1, r * 0.095);
  const mouthY = r * 0.14;

  ctx.save();

  ctx.fillStyle = 'rgba(255, 118, 134, 0.42)';
  ctx.beginPath();
  ctx.ellipse(-eyeX * 1.48, eyeY + eyeR * 1.35, eyeR * 1.3, eyeR * 0.72, 0, 0, Math.PI * 2);
  ctx.ellipse(eyeX * 1.48, eyeY + eyeR * 1.35, eyeR * 1.3, eyeR * 0.72, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#3B1E0E';
  ctx.fillStyle = '#3B1E0E';
  ctx.lineCap = 'round';
  ctx.lineWidth = Math.max(1.7, r * 0.055);

  if (mood === 'happy') {
    for (const dir of [-1, 1]) {
      ctx.beginPath();
      ctx.arc(dir * eyeX, eyeY + eyeR * 0.25, eyeR * 1.05, Math.PI * 1.12, Math.PI * 1.88);
      ctx.stroke();
    }
  } else if (blinking) {
    for (const dir of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(dir * eyeX - eyeR, eyeY);
      ctx.lineTo(dir * eyeX + eyeR, eyeY);
      ctx.stroke();
    }
  } else {
    for (const dir of [-1, 1]) {
      ctx.beginPath();
      ctx.arc(dir * eyeX, eyeY, eyeR, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(dir * eyeX - eyeR * 0.3, eyeY - eyeR * 0.32, eyeR * 0.38, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#3B1E0E';
    }
  }

  if (mood === 'surprised') {
    ctx.beginPath();
    ctx.arc(0, mouthY + eyeR * 0.2, Math.max(2, r * 0.075), 0, Math.PI * 2);
    ctx.fill();
  } else if (mood === 'worried') {
    ctx.beginPath();
    ctx.arc(0, mouthY + r * 0.14, r * 0.14, Math.PI * 1.18, Math.PI * 1.82);
    ctx.stroke();
  } else if (mood === 'happy') {
    ctx.beginPath();
    ctx.arc(0, mouthY - r * 0.02, r * 0.18, 0.12 * Math.PI, 0.88 * Math.PI);
    ctx.fill();
  } else {
    ctx.beginPath();
    ctx.arc(0, mouthY - r * 0.04, r * 0.14, 0.16 * Math.PI, 0.84 * Math.PI);
    ctx.stroke();
  }

  ctx.restore();
}

module.exports = {
  FRUITS,
  MAX_DROP_TIER,
  BASE_MAX_TIER,
  getLevelMaxTier,
  getLevelRadiusScale,
  getScaledRadius,
  pickRandomDropTier,
  bakeFruitSprites,
  drawFruitFace,
};
