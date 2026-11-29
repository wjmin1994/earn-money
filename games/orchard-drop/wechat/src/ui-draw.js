/**
 * 果园落果 — 微信小游戏全 Canvas UI 渲染器 & 响应式布局 & 按钮命中区管理
 * （零 DOM 依赖，严格适配所有竖屏机型与微信右上角胶囊按钮安全区）
 */

const CONFIG = require('../config');
const { FRUITS, getLevelMaxTier, getScaledRadius, drawFruitFace } = require('./fruits');
const { JAR } = require('./physics');

const FONT_FAMILY = '"PingFang SC","Hiragino Sans GB","Microsoft YaHei",sans-serif';

const LEVEL_THEMES = [
  { skyTop: '#FFF8DF', skyMid: '#FFEAB4', skyBot: '#F8D494', hillBack: '#C8D87B', hillFront: '#A4C35B' },
  { skyTop: '#FFF1DF', skyMid: '#FFD4A8', skyBot: '#F2AE7E', hillBack: '#BDCB6C', hillFront: '#96B54E' },
  { skyTop: '#FFF3DA', skyMid: '#FFE099', skyBot: '#EBAC5E', hillBack: '#B8B85B', hillFront: '#8FA23E' },
  { skyTop: '#F3FCEB', skyMid: '#DFF4BE', skyBot: '#C7E290', hillBack: '#9FD16B', hillFront: '#7AB848' },
];

function rrPath(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w * 0.5, h * 0.5);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function formatCnGoal(n) {
  if (n >= 10000) {
    const w = n / 10000;
    return `${Number(w.toFixed(2))}万`;
  }
  return n.toLocaleString();
}

function computeLayout(platform) {
  const W = platform.width;
  const H = platform.height;
  const menu = platform.menuRect;
  const sidePad = Math.max(10, Math.round(W * 0.03));

  const titleRowY = menu.top;
  const titleRowH = Math.max(30, menu.height);

  const hudY = Math.max(menu.bottom + 8, titleRowY + titleRowH + 8);
  const hudH = 58;
  const hudX = sidePad;
  const hudW = W - sidePad * 2;

  const dockH = 66;
  const bottomSafe = Math.max(10, platform.safeAreaBottom);
  const dockY = H - bottomSafe - dockH;

  const stageTop = hudY + hudH + 10;
  const stageBottom = dockY - 10;
  const availH = Math.max(280, stageBottom - stageTop);
  const availW = Math.min(W - sidePad * 2, 460);

  const framePad = 8;
  const ratio = JAR.width / JAR.height;
  let innerW = availW - framePad * 2;
  let innerH = innerW / ratio;
  if (innerH > availH - framePad * 2) {
    innerH = availH - framePad * 2;
    innerW = innerH * ratio;
  }

  const crateInnerW = Math.floor(innerW);
  const crateInnerH = Math.floor(innerH);
  const crateOuterW = crateInnerW + framePad * 2;
  const crateOuterH = crateInnerH + framePad * 2;
  const crateOuterX = Math.round((W - crateOuterW) * 0.5);
  const crateOuterY = Math.round(stageTop + (availH - crateOuterH) * 0.5);
  const crateInnerX = crateOuterX + framePad;
  const crateInnerY = crateOuterY + framePad;

  const dockW = Math.min(W - sidePad * 2, Math.max(crateOuterW, 336));
  const dockX = Math.round((W - dockW) * 0.5);

  return {
    W,
    H,
    menu,
    sidePad,
    titleRowY,
    titleRowH,
    hudX,
    hudY,
    hudW,
    hudH,
    crateOuterX,
    crateOuterY,
    crateOuterW,
    crateOuterH,
    crateInnerX,
    crateInnerY,
    crateInnerW,
    crateInnerH,
    crateScale: crateInnerW / JAR.width,
    dockX,
    dockY,
    dockW,
    dockH,
  };
}

function wrapTextLines(ctx, text, maxWidth) {
  const lines = [];
  let line = '';
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ctx.measureText(line + ch).width > maxWidth && line.length > 0) {
      lines.push(line);
      line = ch;
    } else {
      line += ch;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function drawBackdrop(ctx, layout, level) {
  const { W, H } = layout;
  const theme = LEVEL_THEMES[(Math.max(1, level) - 1) % LEVEL_THEMES.length];

  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, theme.skyTop);
  bg.addColorStop(0.55, theme.skyMid);
  bg.addColorStop(1, theme.skyBot);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // 顶部柔和阳光晕
  const sun = ctx.createRadialGradient(W * 0.5, 50, 10, W * 0.5, 50, W * 0.65);
  sun.addColorStop(0, 'rgba(255, 253, 240, 0.72)');
  sun.addColorStop(1, 'rgba(255, 253, 240, 0)');
  ctx.fillStyle = sun;
  ctx.fillRect(0, 0, W, H * 0.5);

  // 底部暖意绿丘
  ctx.fillStyle = theme.hillBack;
  ctx.beginPath();
  ctx.ellipse(W * 0.25, H + 12, W * 0.65, 118, 0, Math.PI, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = theme.hillFront;
  ctx.beginPath();
  ctx.ellipse(W * 0.76, H + 18, W * 0.68, 106, 0, Math.PI, Math.PI * 2);
  ctx.fill();
}

function drawTopBrandRow(ctx, layout, hitList) {
  const { titleRowY, titleRowH, sidePad, menu } = layout;
  const maxRight = menu.left - 10;

  ctx.save();
  ctx.font = `800 18px ${FONT_FAMILY}`;
  ctx.fillStyle = '#6B3B1B';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  const titleText = CONFIG.gameTitle;
  const titleW = ctx.measureText(titleText).width;
  ctx.fillText(titleText, sidePad + 2, titleRowY + titleRowH * 0.5);

  // 排行榜快捷金胶囊（位于胶囊左侧安全区）
  const rankX = sidePad + titleW + 10;
  const rankW = 58;
  const rankH = 22;
  const rankY = titleRowY + (titleRowH - rankH) * 0.5;
  if (rankX + rankW < maxRight) {
    rrPath(ctx, rankX, rankY, rankW, rankH, 11);
    ctx.fillStyle = '#FFF3CC';
    ctx.fill();
    ctx.strokeStyle = '#E09A12';
    ctx.lineWidth = 1.4;
    ctx.stroke();

    ctx.font = `800 11px ${FONT_FAMILY}`;
    ctx.fillStyle = '#8F4E00';
    ctx.textAlign = 'center';
    ctx.fillText('★ 排行', rankX + rankW * 0.5, rankY + rankH * 0.5 + 0.5);

    hitList.push({ id: 'open_rank', x: rankX - 4, y: rankY - 4, w: rankW + 8, h: rankH + 8 });
  }
  ctx.restore();
}

function drawHudBar(ctx, layout, state, hitList) {
  const { hudX, hudY, hudW, hudH } = layout;
  ctx.save();

  // 奶白圆角面板
  ctx.shadowColor = 'rgba(112, 62, 22, 0.14)';
  ctx.shadowBlur = 14;
  ctx.shadowOffsetY = 4;
  rrPath(ctx, hudX, hudY, hudW, hudH, 16);
  ctx.fillStyle = 'rgba(255, 250, 238, 0.94)';
  ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.lineWidth = 2;
  ctx.strokeStyle = 'rgba(158, 93, 46, 0.28)';
  ctx.stroke();

  // 底部边缘过关进度条
  const trackX = hudX + 10;
  const trackW = hudW - 20;
  const trackY = hudY + hudH - 5;
  const pct = Math.max(0, Math.min(1, state.stageScore / state.stageTarget));
  rrPath(ctx, trackX, trackY, trackW, 4, 2);
  ctx.fillStyle = 'rgba(158, 93, 46, 0.16)';
  ctx.fill();
  if (pct > 0.005) {
    rrPath(ctx, trackX, trackY, Math.max(6, trackW * pct), 4, 2);
    const pg = ctx.createLinearGradient(trackX, 0, trackX + trackW, 0);
    pg.addColorStop(0, '#F5B922');
    pg.addColorStop(1, '#EB6B1C');
    ctx.fillStyle = pg;
    ctx.fill();
  }

  // 左侧：关卡 + 目标 + 实时得分 + 游戏用时
  const padL = hudX + 10;
  rrPath(ctx, padL, hudY + 8, 42, 16, 8);
  ctx.fillStyle = '#F5B922';
  ctx.fill();
  ctx.font = `800 10px ${FONT_FAMILY}`;
  ctx.fillStyle = '#4A2406';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(`第${state.level}关`, padL + 21, hudY + 16.5);

  ctx.font = `700 10px ${FONT_FAMILY}`;
  ctx.fillStyle = '#875736';
  ctx.textAlign = 'left';
  ctx.fillText(`目标 ${formatCnGoal(state.stageTarget)}`, padL + 47, hudY + 16.5);

  const scoreStr = state.score.toLocaleString();
  ctx.font = `800 19px ${FONT_FAMILY}`;
  ctx.fillStyle = '#4B2810';
  ctx.fillText(scoreStr, padL + 1, hudY + 39);
  const scoreW = ctx.measureText(scoreStr).width;

  const timeText = `⏱ ${state.formatDuration(state.runSeconds)}`;
  ctx.font = `700 10.5px ${FONT_FAMILY}`;
  ctx.fillStyle = '#9E5D2E';
  ctx.fillText(timeText, padL + Math.max(46, scoreW + 8), hudY + 40);

  // 右侧 4 个快捷图标按钮：暂停 / 音乐 / 分享 / 重开
  const btnSz = 30;
  const btnGap = 5;
  const rightBtns = [
    { id: 'restart', icon: '↻', active: false, share: false },
    { id: 'share', icon: '↗', active: false, share: true, dot: !state.shareBonusClaimed },
    { id: 'music', icon: '♪', active: false, off: state.musicMuted },
    { id: 'pause', icon: state.userPaused ? '▶' : '❚❚', active: state.userPaused },
  ];

  let curRightX = hudX + hudW - 10;
  for (const b of rightBtns) {
    curRightX -= btnSz;
    const by = hudY + Math.round((hudH - 4 - btnSz) * 0.5);
    rrPath(ctx, curRightX, by, btnSz, btnSz, 9);
    ctx.fillStyle = b.share ? '#E8F9E6' : b.active ? '#FFE0BE' : '#FFFDF7';
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = b.share ? 'rgba(69,168,60,0.55)' : b.active ? '#EB6B1C' : 'rgba(158,93,46,0.26)';
    ctx.stroke();

    ctx.save();
    if (b.off) ctx.globalAlpha = 0.4;
    ctx.font = `800 ${b.id === 'pause' ? 11 : 14}px ${FONT_FAMILY}`;
    ctx.fillStyle = b.share ? '#246B21' : '#4B2810';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(b.icon, curRightX + btnSz * 0.5, by + btnSz * 0.5 + 0.5);
    ctx.restore();

    if (b.off) {
      ctx.save();
      ctx.strokeStyle = '#C9412A';
      ctx.lineWidth = 2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(curRightX + 7, by + 7);
      ctx.lineTo(curRightX + btnSz - 7, by + btnSz - 7);
      ctx.stroke();
      ctx.restore();
    }

    if (b.dot) {
      ctx.beginPath();
      ctx.arc(curRightX + btnSz - 2, by + 2, 4, 0, Math.PI * 2);
      ctx.fillStyle = '#3DA338';
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = '#FFFFFF';
      ctx.stroke();
    }

    hitList.push({ id: b.id, x: curRightX - 2, y: by - 4, w: btnSz + 4, h: btnSz + 8 });
    curRightX -= btnGap;
  }

  // 下一个水果预览泡（放在图标按钮左侧）
  const nextR = 17;
  const nextCx = curRightX - nextR - 4;
  const nextCy = hudY + (hudH - 4) * 0.5;
  if (nextCx > padL + 116) {
    ctx.beginPath();
    ctx.arc(nextCx, nextCy, nextR, 0, Math.PI * 2);
    ctx.fillStyle = '#FAEDD6';
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = 'rgba(158,93,46,0.28)';
    ctx.stroke();

    const sp = state.sprites[state.nextTier];
    const drawSz = nextR * 1.48;
    ctx.drawImage(sp.canvas, nextCx - drawSz * 0.5, nextCy - drawSz * 0.5, drawSz, drawSz);
    ctx.save();
    ctx.translate(nextCx, nextCy);
    drawFruitFace(ctx, drawSz * 0.34, 'idle', false);
    ctx.restore();

    ctx.font = `700 9px ${FONT_FAMILY}`;
    ctx.fillStyle = '#875736';
    ctx.textAlign = 'right';
    ctx.fillText('下个', nextCx - nextR - 4, nextCy + 0.5);
  }

  ctx.restore();
}

function drawCrateAndWorld(ctx, layout, state, hitList) {
  const {
    crateOuterX,
    crateOuterY,
    crateOuterW,
    crateOuterH,
    crateInnerX,
    crateInnerY,
    crateInnerW,
    crateInnerH,
    crateScale,
  } = layout;

  const tilt = state.effects.crateTilt || 0;
  const cx = crateOuterX + crateOuterW * 0.5;
  const cy = crateOuterY + crateOuterH * 0.5;

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(tilt);
  ctx.translate(-cx, -cy);

  // 木质外框阴影 + 渐变
  ctx.shadowColor = 'rgba(84, 44, 16, 0.32)';
  ctx.shadowBlur = 24;
  ctx.shadowOffsetY = 10;
  rrPath(ctx, crateOuterX, crateOuterY, crateOuterW, crateOuterH, 22);
  const wg = ctx.createLinearGradient(crateOuterX, crateOuterY, crateOuterX + crateOuterW, crateOuterY + crateOuterH);
  wg.addColorStop(0, '#C9864C');
  wg.addColorStop(0.52, '#9E5D2E');
  wg.addColorStop(1, '#6B3B1B');
  ctx.fillStyle = wg;
  ctx.fill();
  ctx.shadowColor = 'transparent';

  // 木箱内部裁剪区
  rrPath(ctx, crateInnerX, crateInnerY, crateInnerW, crateInnerH, 15);
  const ig = ctx.createLinearGradient(0, crateInnerY, 0, crateInnerY + crateInnerH);
  ig.addColorStop(0, '#FFFDF6');
  ig.addColorStop(1, '#FFF6E3');
  ctx.fillStyle = ig;
  ctx.fill();
  ctx.save();
  ctx.clip();

  // 进入 JAR (420x580) 逻辑坐标系绘制物理世界
  const shake = state.effects.getShakeOffset();
  ctx.translate(crateInnerX + shake.x * crateScale, crateInnerY + shake.y * crateScale);
  ctx.scale(crateScale, crateScale);

  // 木板竖向淡纹
  ctx.fillStyle = 'rgba(181, 126, 70, 0.04)';
  for (let x = 24; x < JAR.width; x += 68) {
    ctx.fillRect(x, 0, 26, JAR.height);
  }

  // 顶部掉落区淡暖底
  const dangerY = state.physics.dangerY;
  const topGrad = ctx.createLinearGradient(0, 0, 0, dangerY);
  topGrad.addColorStop(0, 'rgba(247, 198, 120, 0.2)');
  topGrad.addColorStop(1, 'rgba(247, 198, 120, 0)');
  ctx.fillStyle = topGrad;
  ctx.fillRect(0, 0, JAR.width, dangerY);

  // 危险警戒线（按关卡下移）
  const danger = state.physics.maxDangerRatio;
  if (danger > 0.01) {
    const pulse = 0.5 + 0.5 * Math.sin(state.elapsed * 12);
    const glow = ctx.createLinearGradient(0, dangerY - 36, 0, dangerY + 34);
    glow.addColorStop(0, 'rgba(235, 58, 58, 0)');
    glow.addColorStop(0.5, `rgba(235, 58, 58, ${(0.12 + danger * 0.25) * (0.7 + pulse * 0.3)})`);
    glow.addColorStop(1, 'rgba(235, 58, 58, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, dangerY - 36, JAR.width, 70);
  }

  ctx.save();
  ctx.setLineDash([8, 7]);
  ctx.lineWidth = danger > 0.15 ? 3 : 2;
  ctx.strokeStyle = danger > 0.15 ? `rgba(224, 49, 49, ${0.55 + danger * 0.45})` : 'rgba(158, 93, 46, 0.28)';
  ctx.beginPath();
  ctx.moveTo(JAR.wallPad, dangerY);
  ctx.lineTo(JAR.width - JAR.wallPad, dangerY);
  ctx.stroke();
  ctx.restore();

  const isDropWarn = !state.gameOver && !state.levelCleared && state.dropCooldown <= 0 && state.dropTimer <= state.dropWarnAt;

  // 瞄准引导线 + 手持水果
  if (!state.gameOver && !state.levelCleared && !state.sliceMode && state.dropCooldown <= 0) {
    const sprite = state.sprites[state.currentTier];
    const curR = getScaledRadius(state.currentTier, state.level);
    const curScale = curR / sprite.radius;
    const jitterX = isDropWarn ? Math.sin(state.elapsed * 42) * Math.min(3.5, (state.dropWarnAt - state.dropTimer) * 0.9) : 0;
    const drawX = state.aimX + jitterX;

    ctx.save();
    ctx.setLineDash([5, 6]);
    ctx.strokeStyle = isDropWarn ? 'rgba(223, 59, 59, 0.48)' : 'rgba(135, 87, 54, 0.3)';
    ctx.lineWidth = isDropWarn ? 2.4 : 2;
    ctx.beginPath();
    ctx.moveTo(drawX, JAR.dropY + curR * 0.7);
    ctx.lineTo(drawX, JAR.height - JAR.floorPad);
    ctx.stroke();
    ctx.restore();

    if (isDropWarn) {
      const pulse = 0.5 + 0.5 * Math.sin(state.elapsed * 14);
      ctx.save();
      ctx.strokeStyle = `rgba(223, 59, 59, ${0.42 + pulse * 0.48})`;
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(drawX, JAR.dropY, curR + 4 + pulse * 4, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    ctx.save();
    ctx.translate(drawX, JAR.dropY);
    ctx.drawImage(sprite.canvas, -sprite.half * curScale, -sprite.half * curScale, sprite.size * curScale, sprite.size * curScale);
    drawFruitFace(ctx, curR, isDropWarn ? 'worried' : 'idle', !isDropWarn && Math.sin(state.elapsed * 1.4) > 0.97);
    ctx.restore();
  }

  // 所有物理水果
  for (const b of state.physics.bodies) {
    const sp = state.sprites[b.tier];
    const spScale = b.r / sp.radius;
    const blink = Math.sin(state.elapsed * 1.2 + b.blinkPhase) > 0.975;
    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.rotate(b.angle);
    ctx.scale(b.scaleX, b.scaleY);
    ctx.drawImage(sp.canvas, -sp.half * spScale, -sp.half * spScale, sp.size * spScale, sp.size * spScale);
    drawFruitFace(ctx, b.r, b.mood, blink);
    ctx.restore();

    if (state.sliceMode) {
      ctx.save();
      ctx.strokeStyle = 'rgba(235, 107, 28, 0.75)';
      ctx.lineWidth = 2.6;
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r + 3, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  // 右上角自动下落倒计时胶囊（≤5s / 半程变红跳动；切片模式暂停计时期间自动隐藏以免重叠）
  if (!state.gameOver && !state.levelCleared && !state.sliceMode) {
    const secs = Math.max(0, Math.ceil(state.dropTimer));
    const frac = Math.max(0, Math.min(1, state.dropTimer / state.dropTimerMax));
    const pulse = isDropWarn ? 1 + 0.08 * Math.abs(Math.sin(state.elapsed * Math.PI * 2.2)) : 1;

    ctx.save();
    ctx.translate(JAR.width - JAR.wallPad - 42, 24);
    ctx.scale(pulse, pulse);
    rrPath(ctx, -34, -14, 68, 28, 14);
    ctx.fillStyle = isDropWarn ? '#DF3B3B' : 'rgba(255, 251, 242, 0.92)';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = isDropWarn ? '#A11D1D' : 'rgba(158, 93, 46, 0.34)';
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(-19, 0, 8, 0, Math.PI * 2);
    ctx.strokeStyle = isDropWarn ? 'rgba(255,255,255,0.32)' : 'rgba(158,93,46,0.2)';
    ctx.lineWidth = 2.6;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(-19, 0, 8, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * frac);
    ctx.strokeStyle = isDropWarn ? '#FFFFFF' : '#EB6B1C';
    ctx.lineWidth = 2.6;
    ctx.lineCap = 'round';
    ctx.stroke();

    ctx.font = `800 13px ${FONT_FAMILY}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = isDropWarn ? '#FFFFFF' : '#5C3317';
    ctx.fillText(`${secs}秒`, 10, 0.5);
    ctx.restore();

    // 左上角：额外复活护盾或高关卡徽章
    if (state.extraChances > 0) {
      ctx.save();
      ctx.translate(JAR.wallPad + 54, 24);
      rrPath(ctx, -46, -13, 92, 26, 13);
      ctx.fillStyle = '#3D9E38';
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#256B24';
      ctx.stroke();
      ctx.font = `800 11.5px ${FONT_FAMILY}`;
      ctx.fillStyle = '#FFFFFF';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('★ +1 复活', 0, 0.5);
      ctx.restore();
    } else if (state.level >= 2) {
      ctx.save();
      ctx.translate(JAR.wallPad + 48, 24);
      rrPath(ctx, -40, -13, 80, 26, 13);
      ctx.fillStyle = 'rgba(245, 185, 34, 0.92)';
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = 'rgba(186, 120, 5, 0.65)';
      ctx.stroke();
      ctx.font = `800 11.5px ${FONT_FAMILY}`;
      ctx.fillStyle = '#4A2406';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`第${state.level}关 ${state.difficultyFactor.toFixed(1)}×`, 0, 0.5);
      ctx.restore();
    }
  }

  // 新手首次拖动提示条
  if (!state.hasDroppedOnce && !state.showTitle && !state.userPaused && !state.gameOver && !state.levelCleared) {
    rrPath(ctx, JAR.width * 0.5 - 126, JAR.height * 0.27, 252, 34, 17);
    ctx.fillStyle = 'rgba(69, 36, 14, 0.82)';
    ctx.fill();
    ctx.font = `700 13px ${FONT_FAMILY}`;
    ctx.fillStyle = '#FFFAF0';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('左右滑动瞄准，松手下落（10秒倒计时）', JAR.width * 0.5, JAR.height * 0.27 + 17);
  }

  // 粒子、波纹、飘字
  state.effects.draw(ctx);

  ctx.restore(); // 离开木箱裁剪区

  // 切片模式顶部取消提示条（在屏幕坐标中绘制以便精准点击取消）
  if (state.sliceMode && !state.userPaused && !state.gameOver && !state.levelCleared) {
    const bw = Math.min(crateInnerW - 24, 246);
    const bh = 32;
    const bx = Math.round(crateInnerX + (crateInnerW - bw) * 0.5);
    const by = crateInnerY + 12;
    rrPath(ctx, bx, by, bw, bh, 16);
    ctx.fillStyle = '#EB6B1C';
    ctx.fill();
    ctx.font = `800 12.5px ${FONT_FAMILY}`;
    ctx.fillStyle = '#FFFFFF';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('点击任意水果直接切掉', bx + 14, by + bh * 0.5);

    const cancelW = 50;
    const cancelX = bx + bw - cancelW - 6;
    rrPath(ctx, cancelX, by + 5, cancelW, bh - 10, 11);
    ctx.fillStyle = 'rgba(255,255,255,0.28)';
    ctx.fill();
    ctx.font = `800 11.5px ${FONT_FAMILY}`;
    ctx.textAlign = 'center';
    ctx.fillText('取消', cancelX + cancelW * 0.5, by + bh * 0.5);
    hitList.push({ id: 'slice_cancel', x: cancelX - 6, y: by - 4, w: cancelW + 12, h: bh + 8 });
  }

  ctx.restore();
}

function drawPowerUpDock(ctx, layout, state, hitList) {
  const { dockX, dockY, dockW, dockH } = layout;
  const adEnabled = state.adEnabled;

  ctx.save();
  rrPath(ctx, dockX, dockY, dockW, dockH, 16);
  ctx.fillStyle = 'rgba(255, 250, 238, 0.94)';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = 'rgba(158, 93, 46, 0.25)';
  ctx.stroke();

  const items = [
    { id: 'power_shake', key: 'shake', icon: '⇄', title: '摇晃木箱' },
    { id: 'power_slice', key: 'slice', icon: '✂', title: '精准切片', active: state.sliceMode },
    { id: 'power_swap', key: 'swap', icon: '⇅', title: '交换水果' },
  ];

  const pad = 7;
  const gap = 7;
  const bw = (dockW - pad * 2 - gap * 2) / 3;
  const bh = dockH - pad * 2;

  items.forEach((it, idx) => {
    const bx = dockX + pad + idx * (bw + gap);
    const by = dockY + pad;
    const count = state.freeCharges[it.key];

    rrPath(ctx, bx, by, bw, bh, 12);
    ctx.fillStyle = it.active ? '#FFE0BE' : '#FFFDF7';
    ctx.fill();
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = it.active ? '#EB6B1C' : 'rgba(158, 93, 46, 0.24)';
    ctx.stroke();

    // 图标圆底
    rrPath(ctx, bx + bw * 0.5 - 13, by + 5, 26, 24, 8);
    ctx.fillStyle = 'rgba(235, 107, 28, 0.14)';
    ctx.fill();
    ctx.font = `800 14px ${FONT_FAMILY}`;
    ctx.fillStyle = '#C9510D';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(it.icon, bx + bw * 0.5, by + 17.5);

    ctx.font = `800 11.5px ${FONT_FAMILY}`;
    ctx.fillStyle = '#4B2810';
    ctx.fillText(it.title, bx + bw * 0.5, by + bh - 11);

    // 右上角次数/广告角标
    const badgeText = count > 0 ? String(count) : adEnabled ? '▶ 广告' : '过关补';
    const badgeW = count > 0 ? 22 : 46;
    const badgeH = 18;
    const badgeX = bx + bw - badgeW + 3;
    const badgeY = by - 5;
    rrPath(ctx, badgeX, badgeY, badgeW, badgeH, 9);
    ctx.fillStyle = count > 0 ? '#45A83C' : adEnabled ? '#E89B0C' : '#B89B82';
    ctx.fill();
    ctx.font = `800 10px ${FONT_FAMILY}`;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillText(badgeText, badgeX + badgeW * 0.5, badgeY + badgeH * 0.5 + 0.5);

    hitList.push({ id: it.id, x: bx, y: by - 4, w: bw, h: bh + 6 });
  });

  ctx.restore();
}

function drawButton(ctx, x, y, w, h, label, style, hitList, id) {
  const palettes = {
    primary: { top: '#62C44E', bot: '#3D9932', shadow: '#266C1F', text: '#FFFFFF' },
    gold: { top: '#FFCA3A', bot: '#EB9809', shadow: '#B87000', text: '#4A2406' },
    teal: { top: '#2FB5A8', bot: '#1C8C82', shadow: '#11625B', text: '#FFFFFF' },
    cream: { top: '#FFFDF8', bot: '#F5E5C8', shadow: '#C49A6C', text: '#4B2810' },
  };
  const p = palettes[style] || palettes.primary;

  ctx.save();
  rrPath(ctx, x, y + 4, w, h, 14);
  ctx.fillStyle = p.shadow;
  ctx.fill();

  rrPath(ctx, x, y, w, h, 14);
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, p.top);
  g.addColorStop(1, p.bot);
  ctx.fillStyle = g;
  ctx.fill();

  ctx.font = `800 15px ${FONT_FAMILY}`;
  ctx.fillStyle = p.text;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + w * 0.5, y + h * 0.5 + 0.5);
  ctx.restore();

  if (id) hitList.push({ id, x, y, w, h: h + 4 });
}

function drawModalCardFrame(ctx, W, H, cardW, cardH, borderColor = '#9E5D2E') {
  ctx.fillStyle = 'rgba(58, 30, 12, 0.56)';
  ctx.fillRect(0, 0, W, H);

  const cx = Math.round((W - cardW) * 0.5);
  const cy = Math.round((H - cardH) * 0.5);

  ctx.save();
  ctx.shadowColor = 'rgba(45, 20, 6, 0.42)';
  ctx.shadowBlur = 32;
  ctx.shadowOffsetY = 12;
  rrPath(ctx, cx, cy, cardW, cardH, 24);
  ctx.fillStyle = '#FFFDF7';
  ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.lineWidth = 4;
  ctx.strokeStyle = borderColor;
  ctx.stroke();
  ctx.restore();

  return { cx, cy };
}

/**
 * 绘制符合国标 T/CADPA 1-2020 规范的绿色立式 8+ 适龄提示标识
 */
function drawCadpa8Badge(ctx, x, y, w, h, hitList) {
  const r = Math.max(5, Math.round(w * 0.14));
  const greenH = Math.round(h * 0.68);
  const greenColor = '#28A745';

  ctx.save();
  // 外框白底圆角矩形
  rrPath(ctx, x, y, w, h, r);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();

  // 裁剪区域内绘制上方绿色块
  ctx.save();
  rrPath(ctx, x, y, w, h, r);
  ctx.clip();
  ctx.fillStyle = greenColor;
  ctx.fillRect(x, y, w, greenH);
  ctx.restore();

  // 绿色外描边
  rrPath(ctx, x, y, w, h, r);
  ctx.lineWidth = 2;
  ctx.strokeStyle = greenColor;
  ctx.stroke();

  // 白色大号 "8" 与右上角 "+"
  ctx.fillStyle = '#FFFFFF';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `900 ${Math.round(w * 0.52)}px ${FONT_FAMILY}`;
  ctx.fillText('8', x + w * 0.42, y + greenH * 0.42);
  ctx.font = `900 ${Math.round(w * 0.32)}px ${FONT_FAMILY}`;
  ctx.fillText('+', x + w * 0.72, y + greenH * 0.32);

  // 绿色区域底部白色 "CADPA"
  ctx.font = `800 ${Math.max(8, Math.round(w * 0.19))}px ${FONT_FAMILY}`;
  ctx.fillText('CADPA', x + w * 0.5, y + greenH - Math.round(w * 0.15));

  // 下方白底深黑 "适龄提示"
  ctx.fillStyle = '#222222';
  ctx.font = `800 ${Math.max(9, Math.round(w * 0.21))}px ${FONT_FAMILY}`;
  ctx.fillText('适龄提示', x + w * 0.5, y + greenH + (h - greenH) * 0.52);

  ctx.restore();

  if (hitList) {
    hitList.push({ id: 'age_rating', x: x - 4, y: y - 4, w: w + 8, h: h + 8 });
  }
}

function drawTitleOverlay(ctx, layout, state, modalHits) {
  const { W, H } = layout;
  const cardW = Math.min(W - 36, 332);
  const cardH = 416;
  const { cx, cy } = drawModalCardFrame(ctx, W, H, cardW, cardH, '#9E5D2E');

  ctx.save();
  // 顶部水果合家欢图标
  const previewTiers = [1, 3, 10, 6, 4];
  const xs = [-84, -46, 0, 46, 84];
  const sizes = [38, 46, 66, 46, 38];
  previewTiers.forEach((t, i) => {
    const sp = state.sprites[t];
    const sz = sizes[i];
    const px = cx + cardW * 0.5 + xs[i];
    const py = cy + 60 + (i === 2 ? -6 : 6);
    ctx.drawImage(sp.canvas, px - sz * 0.5, py - sz * 0.5, sz, sz);
    ctx.save();
    ctx.translate(px, py);
    drawFruitFace(ctx, sz * 0.34, i === 2 ? 'happy' : 'idle', false);
    ctx.restore();
  });

  ctx.font = `800 28px ${FONT_FAMILY}`;
  ctx.fillStyle = '#6B3B1B';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(CONFIG.gameTitle, cx + cardW * 0.5, cy + 124);

  ctx.font = `700 13px ${FONT_FAMILY}`;
  ctx.fillStyle = '#875736';
  ctx.fillText('1万分进第二关 · 每关难度+30% · 合成大西瓜', cx + cardW * 0.5, cy + 152);

  // 最高分牌
  rrPath(ctx, cx + 26, cy + 172, cardW - 52, 40, 12);
  ctx.fillStyle = '#FAEDD6';
  ctx.fill();
  ctx.font = `700 13px ${FONT_FAMILY}`;
  ctx.fillStyle = '#875736';
  ctx.fillText(`历史最高分：${state.bestScore.toLocaleString()}`, cx + cardW * 0.5, cy + 192);

  drawButton(ctx, cx + 26, cy + 226, cardW - 52, 48, '开始游戏 ▶', 'primary', modalHits, 'start_game');

  // 国标 CADPA 8+ 立式适龄提示标识（宽 46 × 高 58，符合 >= 屏幕短边 1/10 规范）+ 排行榜按钮
  const badgeW = 46;
  const badgeH = 58;
  const badgeX = cx + 26;
  const badgeY = cy + 288;
  drawCadpa8Badge(ctx, badgeX, badgeY, badgeW, badgeH, modalHits);

  const rankX = badgeX + badgeW + 14;
  const rankW = cardW - 52 - badgeW - 14;
  const rankH = 38;
  const rankY = badgeY + Math.round((badgeH - rankH) * 0.5);
  rrPath(ctx, rankX, rankY, rankW, rankH, 14);
  ctx.fillStyle = '#FFF3CC';
  ctx.fill();
  ctx.strokeStyle = '#E09A12';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.font = `800 13.5px ${FONT_FAMILY}`;
  ctx.fillStyle = '#8F4E00';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('★ 查看果园排行榜', rankX + rankW * 0.5, rankY + rankH * 0.5);
  modalHits.push({ id: 'open_rank', x: rankX - 2, y: rankY - 4, w: rankW + 4, h: rankH + 8 });

  // 健康游戏忠告（高对比清晰呈现完整四句）
  ctx.font = `600 10.5px ${FONT_FAMILY}`;
  ctx.fillStyle = '#5E3818';
  ctx.textAlign = 'center';
  ctx.fillText('健康游戏忠告', cx + cardW * 0.5, cy + 364);
  ctx.font = `500 10.2px ${FONT_FAMILY}`;
  ctx.fillStyle = '#6B4322';
  ctx.fillText('抵制不良游戏，拒绝盗版游戏。注意自我保护，谨防受骗上当。', cx + cardW * 0.5, cy + 381);
  ctx.fillText('适度游戏益脑，沉迷游戏伤身。合理安排时间，享受健康生活。', cx + cardW * 0.5, cy + 397);
  ctx.restore();
}

function drawAgeRatingModal(ctx, layout, modalHits) {
  const { W, H } = layout;
  const cardW = Math.min(W - 36, 330);
  const cardH = 380;
  const { cx, cy } = drawModalCardFrame(ctx, W, H, cardW, cardH, '#45A83C');

  ctx.save();
  ctx.font = `800 19px ${FONT_FAMILY}`;
  ctx.fillStyle = '#256B24';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(CONFIG.ageRating.title, cx + cardW * 0.5, cy + 34);

  ctx.font = `500 12.5px ${FONT_FAMILY}`;
  ctx.fillStyle = '#4B2810';
  ctx.textAlign = 'left';
  let y = cy + 66;
  const maxW = cardW - 40;
  for (const para of CONFIG.ageRating.lines) {
    const lines = wrapTextLines(ctx, para, maxW);
    for (const ln of lines) {
      ctx.fillText(ln, cx + 20, y);
      y += 19;
    }
    y += 8;
  }

  drawButton(ctx, cx + 28, cy + cardH - 64, cardW - 56, 44, '我知道了', 'primary', modalHits, 'close_age_modal');
  ctx.restore();
}

function drawPauseModal(ctx, layout, state, modalHits) {
  const { W, H } = layout;
  const cardW = Math.min(W - 48, 300);
  const cardH = 310;
  const { cx, cy } = drawModalCardFrame(ctx, W, H, cardW, cardH, '#9E5D2E');

  ctx.save();
  ctx.font = `800 24px ${FONT_FAMILY}`;
  ctx.fillStyle = '#6B3B1B';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('游戏暂停', cx + cardW * 0.5, cy + 38);

  ctx.font = `700 12px ${FONT_FAMILY}`;
  ctx.fillStyle = '#875736';
  ctx.fillText(
    `第 ${state.level} 关 · 用时 ${state.formatDuration(state.runSeconds)} · ${state.stageScore.toLocaleString()}/${state.stageTarget.toLocaleString()}`,
    cx + cardW * 0.5,
    cy + 68
  );

  drawButton(ctx, cx + 24, cy + 92, cardW - 48, 46, '继续游戏 ▶', 'primary', modalHits, 'resume');

  const halfW = (cardW - 58) * 0.5;
  drawButton(ctx, cx + 24, cy + 152, halfW, 40, state.musicMuted ? '♪ 音乐：关' : '♪ 音乐：开', 'cream', modalHits, 'music');
  drawButton(ctx, cx + 34 + halfW, cy + 152, halfW, 40, state.sfxMuted ? '🔇 音效：关' : '🔊 音效：开', 'cream', modalHits, 'sfx');

  drawButton(ctx, cx + 24, cy + 206, cardW - 48, 40, '重新开始本局', 'cream', modalHits, 'restart');

  ctx.font = `700 12px ${FONT_FAMILY}`;
  ctx.fillStyle = '#28A745';
  ctx.fillText('查看适龄提示说明', cx + cardW * 0.5, cy + 276);
  modalHits.push({ id: 'age_rating', x: cx + 70, y: cy + 260, w: cardW - 140, h: 32 });
  ctx.restore();
}

function drawLevelClearModal(ctx, layout, state, modalHits) {
  const { W, H } = layout;
  const nextLv = state.level + 1;
  const nextGoal = state.getStageTarget(nextLv);
  const nextDiff = state.getDifficultyFactor(nextLv);
  const nextTimer = state.getLevelDropTimer(nextLv);
  const nextMaxTier = getLevelMaxTier(nextLv);
  const newFruit = nextMaxTier > state.maxTier ? FRUITS[nextMaxTier] : null;

  const cardW = Math.min(W - 40, 326);
  const cardH = newFruit ? 404 : 334;
  const { cx, cy } = drawModalCardFrame(ctx, W, H, cardW, cardH, '#F5B922');

  ctx.save();
  rrPath(ctx, cx + cardW * 0.5 - 52, cy + 20, 104, 24, 12);
  ctx.fillStyle = '#FDE5A6';
  ctx.fill();
  ctx.font = `800 11.5px ${FONT_FAMILY}`;
  ctx.fillStyle = '#B87400';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('恭喜过关！', cx + cardW * 0.5, cy + 32.5);

  ctx.font = `800 26px ${FONT_FAMILY}`;
  ctx.fillStyle = '#6B3B1B';
  ctx.fillText(`第 ${state.level} 关通关！`, cx + cardW * 0.5, cy + 68);

  // 两格数据卡
  const boxW = (cardW - 52) * 0.5;
  const boxes = [
    { x: cx + 20, label: '当前总分', val: state.score.toLocaleString() },
    { x: cx + 32 + boxW, label: '下关目标 (+50%)', val: nextGoal.toLocaleString() },
  ];
  for (const bx of boxes) {
    rrPath(ctx, bx.x, cy + 94, boxW, 64, 14);
    ctx.fillStyle = '#FAEDD6';
    ctx.fill();
    ctx.font = `700 11px ${FONT_FAMILY}`;
    ctx.fillStyle = '#875736';
    ctx.fillText(bx.label, bx.x + boxW * 0.5, cy + 114);
    ctx.font = `800 22px ${FONT_FAMILY}`;
    ctx.fillStyle = '#4B2810';
    ctx.fillText(bx.val, bx.x + boxW * 0.5, cy + 141);
  }

  let curY = cy + 170;

  // 新增顶层稀有水果展示卡（每过一关解锁 1 种全新水果！）
  if (newFruit) {
    rrPath(ctx, cx + 20, curY, cardW - 40, 62, 14);
    ctx.fillStyle = '#EBF9E8';
    ctx.fill();
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = 'rgba(69, 168, 60, 0.52)';
    ctx.stroke();

    const sp = state.sprites[newFruit.id];
    const iconX = cx + 54;
    const iconY = curY + 31;
    const drawSz = 48;
    ctx.drawImage(sp.canvas, iconX - drawSz * 0.5, iconY - drawSz * 0.5, drawSz, drawSz);
    ctx.save();
    ctx.translate(iconX, iconY);
    drawFruitFace(ctx, drawSz * 0.34, 'happy', false);
    ctx.restore();

    ctx.textAlign = 'left';
    ctx.font = `800 11px ${FONT_FAMILY}`;
    ctx.fillStyle = '#256B24';
    ctx.fillText(`下关解锁第 ${newFruit.id + 1} 级新水果！`, cx + 88, curY + 21);
    ctx.font = `800 16px ${FONT_FAMILY}`;
    ctx.fillStyle = '#4B2810';
    ctx.fillText(`${newFruit.name}  +${newFruit.score.toLocaleString()}分`, cx + 88, curY + 43);
    ctx.textAlign = 'center';
    curY += 72;
  }

  // 难度升级提示框
  rrPath(ctx, cx + 20, curY, cardW - 40, 64, 14);
  ctx.fillStyle = '#FFF3D6';
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = 'rgba(245, 185, 34, 0.55)';
  ctx.stroke();

  ctx.font = `800 13.5px ${FONT_FAMILY}`;
  ctx.fillStyle = '#C9510D';
  ctx.fillText(`第 ${nextLv} 关 · 难度提升 +30% (${nextDiff.toFixed(1)}×)`, cx + cardW * 0.5, curY + 21);
  ctx.font = `700 11.5px ${FONT_FAMILY}`;
  ctx.fillStyle = '#875736';
  const refillNote = state.adEnabled
    ? `倒计时 ${nextTimer}秒 · 免费道具与广告复活已回满！`
    : `倒计时 ${nextTimer}秒 · 3 个免费道具已全部补满！`;
  ctx.fillText(refillNote, cx + cardW * 0.5, curY + 45);

  drawButton(ctx, cx + 20, curY + 78, cardW - 40, 50, `进入第 ${nextLv} 关 ▶`, 'primary', modalHits, 'next_level');
  ctx.restore();
}

function drawGameOverModal(ctx, layout, state, modalHits) {
  const { W, H } = layout;
  const actions = [];
  if (state.extraChances > 0) {
    actions.push({ id: 'use_extra', label: '★ 使用复活机会（清除顶部）', style: 'primary' });
  } else if (!state.shareBonusClaimed) {
    actions.push({ id: 'share_revive', label: '↗ 分享好友 · 立即复活', style: 'teal' });
  }
  if (state.adRevivesUsed < 1 && state.adEnabled) {
    actions.push({ id: 'ad_revive', label: '▶ 看广告复活（清除顶部）', style: 'gold' });
  }
  actions.push({ id: 'open_rank', label: '★ 查看排行榜', style: 'cream' });
  actions.push({ id: 'play_again', label: '再来一局', style: 'primary' });

  const cardW = Math.min(W - 36, 330);
  const cardH = 192 + actions.length * 52;
  const { cx, cy } = drawModalCardFrame(ctx, W, H, cardW, cardH, '#9E5D2E');

  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  let curY = cy + 34;
  if (state.newBestThisRun && state.score > 0) {
    rrPath(ctx, cx + cardW * 0.5 - 64, cy + 14, 128, 22, 11);
    ctx.fillStyle = '#FDE5A6';
    ctx.fill();
    ctx.font = `800 11px ${FONT_FAMILY}`;
    ctx.fillStyle = '#B87400';
    ctx.fillText(state.lastRunRank > 0 ? `新纪录！历史第 ${state.lastRunRank} 名` : '新纪录！', cx + cardW * 0.5, cy + 25.5);
    curY = cy + 54;
  } else if (state.lastRunRank > 0) {
    rrPath(ctx, cx + cardW * 0.5 - 56, cy + 14, 112, 22, 11);
    ctx.fillStyle = '#FAEDD6';
    ctx.fill();
    ctx.font = `800 11px ${FONT_FAMILY}`;
    ctx.fillStyle = '#8F4E00';
    ctx.fillText(`本次排名：第 ${state.lastRunRank} 名`, cx + cardW * 0.5, cy + 25.5);
    curY = cy + 54;
  }

  ctx.font = `800 24px ${FONT_FAMILY}`;
  ctx.fillStyle = '#6B3B1B';
  ctx.fillText('木箱满啦！', cx + cardW * 0.5, curY);

  const statY = curY + 24;
  const gap = 8;
  const boxW = (cardW - 40 - gap * 2) / 3;
  const boxes = [
    { x: cx + 20, label: `第${state.level}关得分`, val: state.score.toLocaleString() },
    { x: cx + 20 + boxW + gap, label: '本局用时', val: state.formatDuration(state.runSeconds) },
    { x: cx + 20 + (boxW + gap) * 2, label: '历史最高', val: state.bestScore.toLocaleString() },
  ];
  for (const bx of boxes) {
    rrPath(ctx, bx.x, statY, boxW, 60, 12);
    ctx.fillStyle = '#FAEDD6';
    ctx.fill();
    ctx.font = `700 10.5px ${FONT_FAMILY}`;
    ctx.fillStyle = '#875736';
    ctx.fillText(bx.label, bx.x + boxW * 0.5, statY + 19);
    ctx.font = `800 17px ${FONT_FAMILY}`;
    ctx.fillStyle = '#4B2810';
    ctx.fillText(bx.val, bx.x + boxW * 0.5, statY + 43);
  }

  let btnY = statY + 74;
  for (const act of actions) {
    drawButton(ctx, cx + 20, btnY, cardW - 40, 42, act.label, act.style, modalHits, act.id);
    btnY += 52;
  }
  ctx.restore();
}

function drawRankModal(ctx, layout, state, modalHits) {
  const { W, H } = layout;
  const cardW = Math.min(W - 32, 340);
  const cardH = Math.min(H - 80, 488);
  const { cx, cy } = drawModalCardFrame(ctx, W, H, cardW, cardH, '#E09A12');

  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  ctx.font = `800 22px ${FONT_FAMILY}`;
  ctx.fillStyle = '#6B3B1B';
  ctx.fillText('★ 果园排行榜', cx + cardW * 0.5, cy + 32);

  // 个人榜 / 好友榜 切换标签
  const tabW = (cardW - 50) * 0.5;
  const tabY = cy + 54;
  const tabs = [
    { id: 'rank_tab_personal', key: 'personal', label: '个人榜（前10）', x: cx + 20 },
    { id: 'rank_tab_friends', key: 'friends', label: '微信好友榜', x: cx + 30 + tabW },
  ];
  for (const tb of tabs) {
    const active = state.rankTab === tb.key;
    rrPath(ctx, tb.x, tabY, tabW, 32, 16);
    ctx.fillStyle = active ? '#F5B922' : '#FAEDD6';
    ctx.fill();
    ctx.font = `800 12.5px ${FONT_FAMILY}`;
    ctx.fillStyle = active ? '#4A2406' : '#875736';
    ctx.fillText(tb.label, tb.x + tabW * 0.5, tabY + 16.5);
    modalHits.push({ id: tb.id, x: tb.x, y: tabY - 2, w: tabW, h: 36 });
  }

  const listX = cx + 16;
  const listY = tabY + 42;
  const listW = cardW - 32;
  const listH = cardH - 166;

  rrPath(ctx, listX, listY, listW, listH, 14);
  ctx.fillStyle = '#FAF2E3';
  ctx.fill();

  if (state.rankTab === 'friends') {
    const shared = state.platform && state.platform.getSharedCanvas ? state.platform.getSharedCanvas() : null;
    if (shared && shared.width > 0 && shared.height > 0) {
      ctx.drawImage(shared, listX + 4, listY + 4, listW - 8, listH - 8);
    } else {
      ctx.font = `700 13px ${FONT_FAMILY}`;
      ctx.fillStyle = '#875736';
      ctx.fillText('好友榜仅在微信客户端内展示', cx + cardW * 0.5, listY + listH * 0.44);
      ctx.font = `600 11.5px ${FONT_FAMILY}`;
      ctx.fillText('快把游戏分享到微信群，和好友比拼分数与用时！', cx + cardW * 0.5, listY + listH * 0.56);
    }
  } else {
    // 表头
    ctx.font = `700 11px ${FONT_FAMILY}`;
    ctx.fillStyle = '#875736';
    ctx.textAlign = 'center';
    ctx.fillText('名次', listX + 24, listY + 16);
    ctx.textAlign = 'left';
    ctx.fillText('得分', listX + 52, listY + 16);
    ctx.textAlign = 'center';
    ctx.fillText('关卡', listX + listW * 0.53, listY + 16);
    ctx.fillText('用时', listX + listW * 0.74, listY + 16);
    ctx.textAlign = 'right';
    ctx.fillText('日期', listX + listW - 10, listY + 16);

    ctx.strokeStyle = 'rgba(158, 93, 46, 0.16)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(listX + 8, listY + 28);
    ctx.lineTo(listX + listW - 8, listY + 28);
    ctx.stroke();

    const rows = state.rankEntries || [];
    if (rows.length === 0) {
      ctx.textAlign = 'center';
      ctx.font = `700 13px ${FONT_FAMILY}`;
      ctx.fillStyle = '#875736';
      ctx.fillText('暂无上榜记录，完成一局即可计入排名！', cx + cardW * 0.5, listY + listH * 0.52);
    } else {
      const availH = listH - 34;
      const rowH = Math.min(34, Math.floor(availH / Math.min(10, Math.max(6, rows.length))));
      const showCount = Math.min(rows.length, Math.floor(availH / Math.max(24, rowH)));
      const medals = ['#F5B922', '#AEB9C4', '#D6894D'];

      for (let i = 0; i < showCount; i++) {
        const r = rows[i];
        const ry = listY + 32 + i * rowH;
        const rcy = ry + rowH * 0.5;
        const isCurrent = r.id && r.id === state.runRecordId;

        rrPath(ctx, listX + 6, ry + 2, listW - 12, rowH - 4, 9);
        ctx.fillStyle = isCurrent ? '#FFE8B8' : i % 2 === 0 ? '#FFFDF7' : 'rgba(255,253,247,0.55)';
        ctx.fill();

        // 名次
        ctx.textAlign = 'center';
        if (i < 3) {
          ctx.beginPath();
          ctx.arc(listX + 24, rcy, 9.5, 0, Math.PI * 2);
          ctx.fillStyle = medals[i];
          ctx.fill();
          ctx.font = `800 10.5px ${FONT_FAMILY}`;
          ctx.fillStyle = '#FFFFFF';
          ctx.fillText(String(i + 1), listX + 24, rcy + 0.5);
        } else {
          ctx.font = `800 11.5px ${FONT_FAMILY}`;
          ctx.fillStyle = '#875736';
          ctx.fillText(String(i + 1), listX + 24, rcy + 0.5);
        }

        // 得分
        ctx.textAlign = 'left';
        ctx.font = `800 13px ${FONT_FAMILY}`;
        ctx.fillStyle = i === 0 ? '#D9480F' : '#4B2810';
        ctx.fillText(r.score.toLocaleString(), listX + 52, rcy + 0.5);

        // 关卡
        ctx.textAlign = 'center';
        ctx.font = `700 11.5px ${FONT_FAMILY}`;
        ctx.fillStyle = '#6B3B1B';
        ctx.fillText(`第${r.level}关`, listX + listW * 0.53, rcy + 0.5);

        // 游戏用时
        ctx.font = `800 11.5px ${FONT_FAMILY}`;
        ctx.fillStyle = '#9E5D2E';
        ctx.fillText(state.formatDuration(r.durationSec), listX + listW * 0.74, rcy + 0.5);

        // 日期
        ctx.textAlign = 'right';
        ctx.font = `600 10.5px ${FONT_FAMILY}`;
        ctx.fillStyle = '#9E7858';
        ctx.fillText(isCurrent ? '本局' : r.date || '', listX + listW - 10, rcy + 0.5);
      }
    }
  }

  drawButton(ctx, cx + 24, cy + cardH - 58, cardW - 48, 42, '关闭排行榜', 'primary', modalHits, 'close_rank');
  ctx.restore();
}

function drawToast(ctx, layout, toastText) {
  if (!toastText) return;
  const { W, dockY } = layout;
  ctx.save();
  ctx.font = `700 13px ${FONT_FAMILY}`;
  const tw = Math.min(W - 40, ctx.measureText(toastText).width + 32);
  const th = 36;
  const tx = Math.round((W - tw) * 0.5);
  const ty = Math.round(dockY - th - 12);
  rrPath(ctx, tx, ty, tw, th, 18);
  ctx.fillStyle = 'rgba(69, 36, 14, 0.92)';
  ctx.fill();
  ctx.fillStyle = '#FFFAF0';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(toastText, W * 0.5, ty + th * 0.5 + 0.5);
  ctx.restore();
}

module.exports = {
  computeLayout,
  drawBackdrop,
  drawTopBrandRow,
  drawHudBar,
  drawCrateAndWorld,
  drawPowerUpDock,
  drawTitleOverlay,
  drawAgeRatingModal,
  drawPauseModal,
  drawLevelClearModal,
  drawGameOverModal,
  drawRankModal,
  drawToast,
};
