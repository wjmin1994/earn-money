/**
 * Orchard Brew (果园茶铺) — 8 Handcrafted Procedural Fruit-Tea Drinks & Carrier Art
 * Zero external image dependencies; each flavor has a distinct palette AND unique topping geometry
 * so players (including color-blind users) can distinguish drinks at a glance.
 */

export const DRINKS = [
  {
    id: 0,
    key: 'strawberry',
    nameEn: 'Strawberry Boba',
    nameZh: '草莓啵啵',
    shortEn: 'Berry',
    shortZh: '草莓',
    unlockLevel: 1,
    body: '#F0475B',
    light: '#FF9AA7',
    dark: '#A81C32',
    rim: '#FFE3E8',
    accent: '#4A1E24',
    particle: '#FF6B7D',
  },
  {
    id: 1,
    key: 'lemon',
    nameEn: 'Citrus Fizz',
    nameZh: '青柠气泡',
    shortEn: 'Citrus',
    shortZh: '青柠',
    unlockLevel: 1,
    body: '#F6C91F',
    light: '#FFF394',
    dark: '#BA8B00',
    rim: '#FFFBE0',
    accent: '#FFFFFF',
    particle: '#FFE45E',
  },
  {
    id: 2,
    key: 'grape',
    nameEn: 'Grape Cloud',
    nameZh: '巨峰葡提',
    shortEn: 'Grape',
    shortZh: '葡萄',
    unlockLevel: 1,
    body: '#7F52C8',
    light: '#C5A8FA',
    dark: '#482485',
    rim: '#F1E8FF',
    accent: '#FFFFFF',
    particle: '#A982F0',
  },
  {
    id: 3,
    key: 'mango',
    nameEn: 'Mango Pomelo',
    nameZh: '杨枝甘露',
    shortEn: 'Mango',
    shortZh: '芒果',
    unlockLevel: 2,
    body: '#FF8C24',
    light: '#FFD07A',
    dark: '#C45500',
    rim: '#FFF1D9',
    accent: '#FFF6D1',
    particle: '#FFA742',
  },
  {
    id: 4,
    key: 'matcha',
    nameEn: 'Matcha Grape',
    nameZh: '青提抹茶',
    shortEn: 'Matcha',
    shortZh: '抹茶',
    unlockLevel: 3,
    body: '#55B848',
    light: '#B3EE98',
    dark: '#287324',
    rim: '#E8FAE2',
    accent: '#FFFDF5',
    particle: '#7FE06C',
  },
  {
    id: 5,
    key: 'peach',
    nameEn: 'Peach Oolong',
    nameZh: '蜜桃乌龙',
    shortEn: 'Peach',
    shortZh: '蜜桃',
    unlockLevel: 5,
    body: '#FF93B3',
    light: '#FFD4E3',
    dark: '#C74C75',
    rim: '#FFF0F5',
    accent: '#FF6B93',
    particle: '#FFACC6',
  },
  {
    id: 6,
    key: 'blueberry',
    nameEn: 'Blueberry Brew',
    nameZh: '蓝莓冰萃',
    shortEn: 'Blue Ice',
    shortZh: '蓝莓',
    unlockLevel: 7,
    body: '#328BE8',
    light: '#9BD0FF',
    dark: '#14539E',
    rim: '#E3F3FF',
    accent: '#182C59',
    particle: '#65B5FF',
  },
  {
    id: 7,
    key: 'coco',
    nameEn: 'Coco Mocha',
    nameZh: '椰云生巧',
    shortEn: 'Mocha',
    shortZh: '生巧',
    unlockLevel: 9,
    body: '#8F5838',
    light: '#D29E79',
    dark: '#522C16',
    rim: '#F8ECE3',
    accent: '#FFFDF8',
    particle: '#BA7E58',
  },
];

export function getDrinkById(id) {
  return DRINKS[id] || DRINKS[0];
}

export function getDrinkName(id, lang = 'zh') {
  const d = getDrinkById(id);
  return lang === 'zh' ? d.nameZh : d.nameEn;
}

export function getDrinkShortName(id, lang = 'zh') {
  const d = getDrinkById(id);
  return lang === 'zh' ? d.shortZh : d.shortEn;
}

export function drawRoundedRectPath(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

/**
 * Draw a single top-down 2.5D handcrafted fruit tea cup at (cx, cy) with outer radius r.
 */
export function drawCup(ctx, cx, cy, r, drinkId, opts = {}) {
  const drink = getDrinkById(drinkId);
  const { scale = 1, time = 0, showShadow = true } = opts;

  ctx.save();
  ctx.translate(cx, cy);
  if (scale !== 1) ctx.scale(scale, scale);

  // Soft contact shadow inside the carrier well
  if (showShadow) {
    ctx.beginPath();
    ctx.arc(0, r * 0.14, r * 0.98, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(72, 38, 16, 0.22)';
    ctx.fill();
  }

  // Outer cup paper/plastic collar (gives 2.5D depth)
  const collarGrad = ctx.createLinearGradient(-r, -r, r, r);
  collarGrad.addColorStop(0, '#FFFFFF');
  collarGrad.addColorStop(0.55, drink.rim);
  collarGrad.addColorStop(1, '#DFCBB8');
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fillStyle = collarGrad;
  ctx.fill();
  ctx.lineWidth = Math.max(1, r * 0.085);
  ctx.strokeStyle = 'rgba(92, 50, 22, 0.28)';
  ctx.stroke();

  // Inner drink liquid surface
  const innerR = r * 0.83;
  const liqGrad = ctx.createRadialGradient(-innerR * 0.28, -innerR * 0.3, innerR * 0.1, 0, 0, innerR);
  liqGrad.addColorStop(0, drink.light);
  liqGrad.addColorStop(0.58, drink.body);
  liqGrad.addColorStop(1, drink.dark);

  ctx.beginPath();
  ctx.arc(0, 0, innerR, 0, Math.PI * 2);
  ctx.fillStyle = liqGrad;
  ctx.fill();

  // Signature topping artwork per flavor (distinct silhouettes for instant readability)
  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, innerR * 0.96, 0, Math.PI * 2);
  ctx.clip();

  if (drink.id === 0) {
    // Strawberry Boba: dark boba pearls + ruby strawberry half slice
    const pearls = [
      [-0.36, 0.3],
      [-0.08, 0.44],
      [0.24, 0.34],
      [0.36, 0.04],
    ];
    for (const [px, py] of pearls) {
      ctx.beginPath();
      ctx.arc(px * innerR, py * innerR, innerR * 0.16, 0, Math.PI * 2);
      ctx.fillStyle = '#3F141B';
      ctx.fill();
      ctx.beginPath();
      ctx.arc((px - 0.04) * innerR, (py - 0.05) * innerR, innerR * 0.05, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255,255,255,0.65)';
      ctx.fill();
    }
    // Strawberry slice
    ctx.save();
    ctx.translate(-innerR * 0.12, -innerR * 0.14);
    ctx.rotate(-0.4);
    ctx.beginPath();
    ctx.ellipse(0, 0, innerR * 0.4, innerR * 0.29, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#FFE4E8';
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(0, 0, innerR * 0.27, innerR * 0.18, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#FF596E';
    ctx.fill();
    ctx.restore();
  } else if (drink.id === 1) {
    // Citrus Fizz: translucent lemon wheel + fizzy bubbles
    ctx.beginPath();
    ctx.arc(0, 0, innerR * 0.66, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255, 252, 224, 0.82)';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(0, 0, innerR * 0.54, 0, Math.PI * 2);
    ctx.fillStyle = '#FFE44D';
    ctx.fill();
    // 6 citrus wedges
    ctx.strokeStyle = 'rgba(255, 252, 224, 0.9)';
    ctx.lineWidth = Math.max(1, r * 0.08);
    for (let i = 0; i < 6; i++) {
      const ang = (i * Math.PI) / 3 + 0.2;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(ang) * innerR * 0.56, Math.sin(ang) * innerR * 0.56);
      ctx.stroke();
    }
    // Tiny sparkling bubbles
    const bob = Math.sin(time * 3 + cx) * 0.04;
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.beginPath();
    ctx.arc(innerR * 0.42, (-0.36 + bob) * innerR, innerR * 0.11, 0, Math.PI * 2);
    ctx.arc(-innerR * 0.46, (0.28 - bob) * innerR, innerR * 0.08, 0, Math.PI * 2);
    ctx.fill();
  } else if (drink.id === 2) {
    // Grape Cloud: trio of glossy grapes + light cream crescent
    ctx.beginPath();
    ctx.arc(-innerR * 0.1, -innerR * 0.08, innerR * 0.52, Math.PI * 0.9, Math.PI * 2.1);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
    ctx.lineWidth = Math.max(1.5, innerR * 0.22);
    ctx.lineCap = 'round';
    ctx.stroke();

    const grapes = [
      [-0.22, 0.16],
      [0.2, 0.18],
      [0.0, -0.14],
    ];
    for (const [gx, gy] of grapes) {
      ctx.beginPath();
      ctx.arc(gx * innerR, gy * innerR, innerR * 0.24, 0, Math.PI * 2);
      ctx.fillStyle = '#532596';
      ctx.fill();
      ctx.beginPath();
      ctx.arc((gx - 0.07) * innerR, (gy - 0.07) * innerR, innerR * 0.08, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      ctx.fill();
    }
  } else if (drink.id === 3) {
    // Mango Pomelo: golden mango cubes + creamy sago pearls
    const cubes = [
      [-0.36, -0.28, 0.25],
      [0.06, -0.32, -0.2],
      [-0.14, 0.08, 0.18],
    ];
    for (const [qx, qy, rot] of cubes) {
      ctx.save();
      ctx.translate(qx * innerR, qy * innerR);
      ctx.rotate(rot);
      drawRoundedRectPath(ctx, -innerR * 0.19, -innerR * 0.19, innerR * 0.38, innerR * 0.38, innerR * 0.08);
      ctx.fillStyle = '#FFE05C';
      ctx.fill();
      ctx.strokeStyle = '#D96D00';
      ctx.lineWidth = Math.max(0.8, r * 0.05);
      ctx.stroke();
      ctx.restore();
    }
    ctx.fillStyle = 'rgba(255, 252, 240, 0.85)';
    ctx.beginPath();
    ctx.arc(innerR * 0.34, innerR * 0.24, innerR * 0.1, 0, Math.PI * 2);
    ctx.arc(-innerR * 0.42, innerR * 0.28, innerR * 0.09, 0, Math.PI * 2);
    ctx.fill();
  } else if (drink.id === 4) {
    // Matcha Green Grape: fluffy cream rosette + bright matcha swirl + leaf accent
    ctx.fillStyle = '#FFFDF4';
    for (let i = 0; i < 5; i++) {
      const ang = (i * Math.PI * 2) / 5;
      ctx.beginPath();
      ctx.arc(Math.cos(ang) * innerR * 0.24, Math.sin(ang) * innerR * 0.24, innerR * 0.24, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.beginPath();
    ctx.arc(0, 0, innerR * 0.26, 0, Math.PI * 2);
    ctx.fillStyle = '#FFFDF4';
    ctx.fill();
    // Little green tea leaf on top
    ctx.save();
    ctx.rotate(-0.55);
    ctx.beginPath();
    ctx.ellipse(0, 0, innerR * 0.28, innerR * 0.13, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#39962E';
    ctx.fill();
    ctx.restore();
  } else if (drink.id === 5) {
    // Peach Oolong: cute heart-like peach cheek + cream ring
    ctx.beginPath();
    ctx.arc(0, 0, innerR * 0.62, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(255, 250, 245, 0.72)';
    ctx.lineWidth = Math.max(1.5, innerR * 0.14);
    ctx.stroke();

    ctx.save();
    ctx.translate(0, innerR * 0.06);
    ctx.beginPath();
    ctx.moveTo(0, innerR * 0.34);
    ctx.bezierCurveTo(-innerR * 0.46, innerR * 0.06, -innerR * 0.38, -innerR * 0.42, 0, -innerR * 0.18);
    ctx.bezierCurveTo(innerR * 0.38, -innerR * 0.42, innerR * 0.46, innerR * 0.06, 0, innerR * 0.34);
    ctx.fillStyle = '#FFE3EC';
    ctx.fill();
    ctx.strokeStyle = '#E05780';
    ctx.lineWidth = Math.max(1, r * 0.06);
    ctx.stroke();
    ctx.restore();
  } else if (drink.id === 6) {
    // Blueberry Brew: translucent ice square + dark blueberries
    ctx.save();
    ctx.translate(-innerR * 0.12, -innerR * 0.1);
    ctx.rotate(0.28);
    drawRoundedRectPath(ctx, -innerR * 0.32, -innerR * 0.32, innerR * 0.64, innerR * 0.64, innerR * 0.14);
    ctx.fillStyle = 'rgba(225, 245, 255, 0.62)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = Math.max(1, r * 0.06);
    ctx.stroke();
    ctx.restore();

    const berries = [
      [0.24, 0.22],
      [-0.2, 0.3],
      [0.28, -0.22],
    ];
    for (const [bx, by] of berries) {
      ctx.beginPath();
      ctx.arc(bx * innerR, by * innerR, innerR * 0.17, 0, Math.PI * 2);
      ctx.fillStyle = '#182A5E';
      ctx.fill();
      ctx.beginPath();
      ctx.arc((bx - 0.05) * innerR, (by - 0.05) * innerR, innerR * 0.055, 0, Math.PI * 2);
      ctx.fillStyle = '#8CC4FF';
      ctx.fill();
    }
  } else if (drink.id === 7) {
    // Coco Mocha: creamy latte-art spiral + white coconut ring
    ctx.beginPath();
    ctx.arc(0, 0, innerR * 0.62, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255, 248, 238, 0.85)';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(0, 0, innerR * 0.44, 0, Math.PI * 2);
    ctx.fillStyle = '#733F22';
    ctx.fill();
    // Spiral dot
    ctx.beginPath();
    ctx.arc(0, 0, innerR * 0.2, 0, Math.PI * 2);
    ctx.fillStyle = '#FFF8EE';
    ctx.fill();
    ctx.strokeStyle = '#522C16';
    ctx.lineWidth = Math.max(1, r * 0.07);
    ctx.beginPath();
    ctx.arc(0, 0, innerR * 0.52, 0.3, Math.PI * 1.4);
    ctx.stroke();
  }

  ctx.restore();

  // Crisp sipping straw dot on top-right corner of the cup
  const strawX = innerR * 0.46;
  const strawY = -innerR * 0.46;
  ctx.beginPath();
  ctx.arc(strawX, strawY, r * 0.18, 0, Math.PI * 2);
  ctx.fillStyle = '#FFFDF9';
  ctx.fill();
  ctx.lineWidth = Math.max(1, r * 0.06);
  ctx.strokeStyle = drink.dark;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(strawX, strawY, r * 0.08, 0, Math.PI * 2);
  ctx.fillStyle = drink.dark;
  ctx.fill();

  // Glassy top-left specular crescent highlight
  ctx.beginPath();
  ctx.arc(-innerR * 0.12, -innerR * 0.12, innerR * 0.72, Math.PI * 1.08, Math.PI * 1.48);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
  ctx.lineWidth = Math.max(1.2, r * 0.11);
  ctx.lineCap = 'round';
  ctx.stroke();

  ctx.restore();
}

/**
 * Compute the 6 cup-well center positions (2 rows x 3 cols) inside a tray box (x, y, w, h).
 */
export function getTraySlotCenters(x, y, w, h) {
  const padX = w * 0.1;
  const padY = h * 0.13;
  const innerW = w - padX * 2;
  const innerH = h - padY * 2;
  const cols = 3;
  const rows = 2;
  const cellW = innerW / cols;
  const cellH = innerH / rows;
  const cupRadius = Math.min(cellW, cellH) * 0.42;

  const centers = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      centers.push({
        x: x + padX + cellW * (c + 0.5),
        y: y + padY + cellH * (r + 0.5),
        r: cupRadius,
      });
    }
  }
  return { centers, cupRadius };
}

/**
 * Draw a 6-pack kraft/cream fruit-tea carrier tray with its cups (and optional lid/seal/highlight).
 */
export function drawTray(ctx, x, y, w, h, cups, opts = {}) {
  const {
    scale = 1,
    alpha = 1,
    highlight = null, // 'match' | 'selected' | 'target' | 'pack'
    time = 0,
    lidProgress = 0, // 0..1 snapping dome lid when packing
    lidDrinkId = null,
    hiddenSlotIndices = null,
    lifted = false,
  } = opts;

  ctx.save();
  const cx = x + w / 2;
  const cy = y + h / 2;
  ctx.translate(cx, cy);
  if (scale !== 1) ctx.scale(scale, scale);
  ctx.globalAlpha = alpha;

  const lx = -w / 2;
  const ly = -h / 2;
  const radius = Math.min(w, h) * 0.17;

  // Drop shadow beneath carrier
  ctx.save();
  drawRoundedRectPath(
    ctx,
    lx + (lifted ? 3 : 1),
    ly + (lifted ? 11 : 4.5),
    w,
    h,
    radius
  );
  ctx.fillStyle = lifted ? 'rgba(69, 36, 14, 0.28)' : 'rgba(69, 36, 14, 0.18)';
  ctx.fill();
  ctx.restore();

  // 3D bottom lip of cardboard carrier
  drawRoundedRectPath(ctx, lx, ly + 3, w, h, radius);
  ctx.fillStyle = '#C69765';
  ctx.fill();

  // Main warm cream-kraft tray body
  const bodyGrad = ctx.createLinearGradient(lx, ly, lx, ly + h);
  bodyGrad.addColorStop(0, '#FFFDF7');
  bodyGrad.addColorStop(0.65, '#F6E7CE');
  bodyGrad.addColorStop(1, '#E8CFA8');
  drawRoundedRectPath(ctx, lx, ly, w, h - 1.5, radius);
  ctx.fillStyle = bodyGrad;
  ctx.fill();

  // Border & contextual highlight glow
  ctx.lineWidth = highlight ? 2.8 : 1.6;
  if (highlight === 'match') {
    ctx.strokeStyle = '#47B840';
  } else if (highlight === 'selected') {
    ctx.strokeStyle = '#EB6B1C';
  } else if (highlight === 'target') {
    ctx.strokeStyle = '#E04B5A';
  } else if (highlight === 'pack') {
    ctx.strokeStyle = '#F0A818';
  } else {
    ctx.strokeStyle = 'rgba(138, 94, 60, 0.42)';
  }
  ctx.stroke();

  // Inner embossed rim
  drawRoundedRectPath(ctx, lx + 3.5, ly + 3.5, w - 7, h - 8.5, Math.max(4, radius - 3));
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  // 6 Recessed cup wells & cups
  const { centers, cupRadius } = getTraySlotCenters(lx, ly - 0.5, w, h - 1.5);
  for (let i = 0; i < 6; i++) {
    const slot = centers[i];
    ctx.beginPath();
    ctx.arc(slot.x, slot.y, cupRadius * 0.9, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(158, 108, 62, 0.14)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(158, 108, 62, 0.2)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  for (let i = 0; i < cups.length && i < 6; i++) {
    if (hiddenSlotIndices && hiddenSlotIndices.has(i)) continue;
    const slot = centers[i];
    drawCup(ctx, slot.x, slot.y, cupRadius, cups[i], { time });
  }

  // Highlight pulse ring when matching during drag hover
  if (highlight === 'match') {
    const pulse = 0.5 + 0.5 * Math.sin(time * 8);
    drawRoundedRectPath(ctx, lx - 2, ly - 2, w + 4, h + 3, radius + 2);
    ctx.strokeStyle = `rgba(71, 184, 64, ${0.45 + pulse * 0.45})`;
    ctx.lineWidth = 3;
    ctx.stroke();
  }

  // Sealing lid overlay when packing 6 matching cups!
  if (lidProgress > 0.01) {
    const p = Math.min(1, lidProgress);
    const drink = getDrinkById(lidDrinkId ?? cups[0] ?? 0);
    ctx.save();
    ctx.globalAlpha = Math.min(0.95, p * 1.15);
    const lidScale = 1.18 - 0.18 * p;
    ctx.scale(lidScale, lidScale);

    drawRoundedRectPath(ctx, lx + 1, ly + 1, w - 2, h - 3, radius);
    const lidGrad = ctx.createLinearGradient(lx, ly, lx, ly + h);
    lidGrad.addColorStop(0, '#FFFDF8');
    lidGrad.addColorStop(1, drink.rim);
    ctx.fillStyle = lidGrad;
    ctx.fill();
    ctx.strokeStyle = drink.body;
    ctx.lineWidth = 2.6;
    ctx.stroke();

    // Ribbon stripe across sealed box
    ctx.fillStyle = drink.body;
    ctx.fillRect(lx + 4, -h * 0.11, w - 8, h * 0.22);

    // Center orchard wax seal circle
    const sealR = Math.min(w, h) * 0.23;
    ctx.beginPath();
    ctx.arc(0, 0, sealR, 0, Math.PI * 2);
    ctx.fillStyle = '#F5B922';
    ctx.fill();
    ctx.strokeStyle = '#FFFDF5';
    ctx.lineWidth = 2.2;
    ctx.stroke();

    // Checkmark inside seal
    ctx.beginPath();
    ctx.moveTo(-sealR * 0.4, 0.05 * sealR);
    ctx.lineTo(-sealR * 0.1, sealR * 0.34);
    ctx.lineTo(sealR * 0.44, -sealR * 0.3);
    ctx.strokeStyle = '#5C2C08';
    ctx.lineWidth = 2.6;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.stroke();
    ctx.restore();
  }

  ctx.restore();
}

/**
 * Draw a locked Orchard Wooden Crate (hp=1 wooden, hp=2 frosted ice crate).
 */
export function drawLockedCrate(ctx, x, y, w, h, hp, time = 0) {
  ctx.save();
  const radius = Math.min(w, h) * 0.16;

  // Shadow
  drawRoundedRectPath(ctx, x + 1, y + 4.5, w, h, radius);
  ctx.fillStyle = 'rgba(69, 36, 14, 0.24)';
  ctx.fill();

  // Wooden base
  const woodGrad = ctx.createLinearGradient(x, y, x, y + h);
  woodGrad.addColorStop(0, '#C88547');
  woodGrad.addColorStop(0.5, '#A96730');
  woodGrad.addColorStop(1, '#844A1E');
  drawRoundedRectPath(ctx, x, y, w, h - 1.5, radius);
  ctx.fillStyle = woodGrad;
  ctx.fill();
  ctx.strokeStyle = '#633312';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Horizontal wooden slats
  ctx.strokeStyle = 'rgba(72, 34, 10, 0.35)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(x + 5, y + h * 0.34);
  ctx.lineTo(x + w - 5, y + h * 0.34);
  ctx.moveTo(x + 5, y + h * 0.66);
  ctx.lineTo(x + w - 5, y + h * 0.66);
  ctx.stroke();

  // Diagonal wooden brace
  ctx.save();
  drawRoundedRectPath(ctx, x + 5, y + 5, w - 10, h - 11.5, Math.max(4, radius - 4));
  ctx.clip();
  ctx.strokeStyle = 'rgba(235, 185, 125, 0.35)';
  ctx.lineWidth = Math.min(w, h) * 0.14;
  ctx.beginPath();
  ctx.moveTo(x + 4, y + h - 6);
  ctx.lineTo(x + w - 4, y + 6);
  ctx.stroke();
  ctx.restore();

  // Inner wood border frame
  drawRoundedRectPath(ctx, x + 5, y + 5, w - 10, h - 11.5, Math.max(4, radius - 4));
  ctx.strokeStyle = 'rgba(255, 224, 178, 0.45)';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  // Corner brass rivets
  const inset = 9;
  const rivets = [
    [x + inset, y + inset],
    [x + w - inset, y + inset],
    [x + inset, y + h - inset - 1],
    [x + w - inset, y + h - inset - 1],
  ];
  ctx.fillStyle = '#F5CF7B';
  for (const [rx, ry] of rivets) {
    ctx.beginPath();
    ctx.arc(rx, ry, 2.3, 0, Math.PI * 2);
    ctx.fill();
  }

  // Frost overlay if hp === 2 (iced wooden crate)
  if (hp >= 2) {
    const frostGrad = ctx.createLinearGradient(x, y, x + w, y + h);
    frostGrad.addColorStop(0, 'rgba(215, 246, 255, 0.78)');
    frostGrad.addColorStop(0.5, 'rgba(138, 212, 252, 0.58)');
    frostGrad.addColorStop(1, 'rgba(195, 240, 255, 0.74)');
    drawRoundedRectPath(ctx, x + 1, y + 1, w - 2, h - 3, radius);
    ctx.fillStyle = frostGrad;
    ctx.fill();
    ctx.strokeStyle = '#EAF9FF';
    ctx.lineWidth = 2.2;
    ctx.stroke();

    // Subtle shimmer diagonal
    const shimmer = 0.25 + 0.15 * Math.sin(time * 2.5 + x);
    ctx.strokeStyle = `rgba(255,255,255,${shimmer})`;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(x + w * 0.2, y + h * 0.16);
    ctx.lineTo(x + w * 0.45, y + h * 0.36);
    ctx.stroke();
  }

  // Center lock / HP badge
  const cx = x + w / 2;
  const cy = y + h / 2 - 1;
  const badgeR = Math.min(w, h) * 0.2;

  ctx.beginPath();
  ctx.arc(cx, cy, badgeR, 0, Math.PI * 2);
  ctx.fillStyle = hp >= 2 ? '#2384C7' : '#5A2C0E';
  ctx.fill();
  ctx.strokeStyle = hp >= 2 ? '#E8F9FF' : '#F2C17E';
  ctx.lineWidth = 2;
  ctx.stroke();

  if (hp >= 2) {
    ctx.fillStyle = '#FFFDF8';
    ctx.font = `800 ${Math.round(badgeR * 1.15)}px "Fredoka", system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('2', cx, cy + 1);
  } else {
    // Crisp vector padlock
    const pw = badgeR * 0.9;
    const ph = badgeR * 0.72;
    ctx.strokeStyle = '#FFFDF8';
    ctx.lineWidth = Math.max(1.8, badgeR * 0.16);
    ctx.beginPath();
    ctx.arc(cx, cy - ph * 0.25, pw * 0.34, Math.PI, 0);
    ctx.stroke();
    drawRoundedRectPath(ctx, cx - pw / 2, cy - ph * 0.2, pw, ph, pw * 0.22);
    ctx.fillStyle = '#FFFDF8';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(cx, cy + ph * 0.14, badgeR * 0.12, 0, Math.PI * 2);
    ctx.fillStyle = '#5A2C0E';
    ctx.fill();
  }

  ctx.restore();
}
