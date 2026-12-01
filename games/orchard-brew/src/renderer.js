/**
 * Orchard Brew — High-DPI 2.5D Café Countertop Canvas Renderer v2
 * ---------------------------------------------------------------
 * Logical coordinate space: 460 x 672
 *  - Top VIP & Rush Order Shelf (y: 10..80)
 *  - Happy Hour / Fever Gauge Bar (y: 86..108)
 *  - Main Wooden Bar Grid w/ Golden Coasters, Conveyor Row & Merge Preview Arcs (y: 114..526)
 *  - Bottom 3-Tray Serving Dock + Dedicated Hold Slot (y: 536..660)
 */

import {
  drawCup,
  drawLockedCrate,
  drawRoundedRectPath,
  drawTray,
  getDrinkById,
  getDrinkShortName,
  getTraySlotCenters,
} from './drinks.js';

export const STAGE_W = 460;
export const STAGE_H = 672;

const VIP_RECT = { x: 16, y: 10, w: 428, h: 70 };
const FEVER_RECT = { x: 16, y: 86, w: 428, h: 22 };
const BOARD_RECT = { x: 16, y: 114, w: 428, h: 412 };
const DOCK_RECT = { x: 16, y: 536, w: 428, h: 124 };

export class BrewRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this._setupCanvas();
  }

  _setupCanvas() {
    this.canvas.width = Math.round(STAGE_W * this.dpr);
    this.canvas.height = Math.round(STAGE_H * this.dpr);
  }

  clientToLogical(clientX, clientY) {
    const rect = this.canvas.getBoundingClientRect();
    const x = ((clientX - rect.left) / rect.width) * STAGE_W;
    const y = ((clientY - rect.top) / rect.height) * STAGE_H;
    return { x, y };
  }

  getGridMetrics(rows, cols) {
    const padX = 14;
    const padY = 14;
    const gap = rows <= 4 ? 11 : 9;
    const availW = BOARD_RECT.w - padX * 2;
    const availH = BOARD_RECT.h - padY * 2;

    const maxCellW = (availW - gap * (cols - 1)) / cols;
    const maxCellH = (availH - gap * (rows - 1)) / rows;

    const cellW = Math.min(maxCellW, maxCellH * 1.34);
    const cellH = Math.min(maxCellH, cellW / 1.3);

    const totalW = cellW * cols + gap * (cols - 1);
    const totalH = cellH * rows + gap * (rows - 1);
    const startX = BOARD_RECT.x + (BOARD_RECT.w - totalW) / 2;
    const startY = BOARD_RECT.y + (BOARD_RECT.h - totalH) / 2;

    return { startX, startY, cellW, cellH, gap };
  }

  getBoardCellRect(r, c, rows, cols) {
    const m = this.getGridMetrics(rows, cols);
    return {
      x: m.startX + c * (m.cellW + m.gap),
      y: m.startY + r * (m.cellH + m.gap),
      w: m.cellW,
      h: m.cellH,
    };
  }

  getBoardSlotPosition(r, c, slotIndex, rows, cols) {
    const rect = this.getBoardCellRect(r, c, rows, cols);
    const { centers, cupRadius } = getTraySlotCenters(rect.x, rect.y - 0.5, rect.w, rect.h - 1.5);
    const slot = centers[Math.max(0, Math.min(5, slotIndex))];
    return { x: slot.x, y: slot.y, r: cupRadius };
  }

  /**
   * 3 regular dock slots on the left (width 94 x 74, gap 8), separated from Hold Slot on right.
   */
  getDockSlotRect(index) {
    const trayW = 94;
    const trayH = 74;
    const gap = 8;
    const startX = DOCK_RECT.x + 10;
    const y = DOCK_RECT.y + 34;
    return {
      x: startX + index * (trayW + gap),
      y,
      w: trayW,
      h: trayH,
    };
  }

  getHoldSlotRect() {
    return {
      x: DOCK_RECT.x + DOCK_RECT.w - 10 - 94,
      y: DOCK_RECT.y + 34,
      w: 94,
      h: 74,
    };
  }

  getVipTargetPoint(vipIdx, vipCount) {
    if (vipIdx < 0 || vipCount <= 0) {
      return { x: STAGE_W / 2, y: VIP_RECT.y + VIP_RECT.h / 2 };
    }
    const cardW = vipCount === 1 ? 182 : 138;
    const gap = 10;
    const leftAreaW = 294;
    const totalW = cardW * vipCount + gap * Math.max(0, vipCount - 1);
    const startX = VIP_RECT.x + 10 + (leftAreaW - totalW) / 2;
    const x = startX + vipIdx * (cardW + gap) + cardW / 2;
    return { x, y: VIP_RECT.y + VIP_RECT.h / 2 };
  }

  hitTestDock(x, y) {
    for (let i = 0; i < 3; i++) {
      const r = this.getDockSlotRect(i);
      const pad = 5;
      if (x >= r.x - pad && x <= r.x + r.w + pad && y >= r.y - pad && y <= r.y + r.h + pad) {
        return i;
      }
    }
    return -1;
  }

  hitTestHold(x, y) {
    const r = this.getHoldSlotRect();
    const pad = 8;
    return x >= r.x - pad && x <= r.x + r.w + pad && y >= r.y - pad && y <= r.y + r.h + pad;
  }

  hitTestBoard(x, y, rows, cols, snapTolerance = 14) {
    const m = this.getGridMetrics(rows, cols);
    if (
      x < m.startX - snapTolerance ||
      x > m.startX + cols * m.cellW + (cols - 1) * m.gap + snapTolerance ||
      y < m.startY - snapTolerance ||
      y > m.startY + rows * m.cellH + (rows - 1) * m.gap + snapTolerance
    ) {
      return null;
    }

    let best = null;
    let bestDist = Infinity;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const rect = this.getBoardCellRect(r, c, rows, cols);
        const cx = rect.x + rect.w / 2;
        const cy = rect.y + rect.h / 2;
        const dx = Math.abs(x - cx);
        const dy = Math.abs(y - cy);
        if (dx <= rect.w / 2 + snapTolerance && dy <= rect.h / 2 + snapTolerance) {
          const dist = Math.hypot(x - cx, y - cy);
          if (dist < bestDist) {
            bestDist = dist;
            best = { r, c };
          }
        }
      }
    }
    return best;
  }

  render(state) {
    const {
      engine,
      effects,
      time,
      lang,
      drag,
      selectedSource, // null | 0 | 1 | 2 | 'hold'
      hoverCell,
      hoverHold,
      preview, // { matchingNeighbors, arcs, willPackCells }
      powerMode,
      swapFirstCell,
      hiddenBoardCells,
      vipPulseTimes,
      holdFreeUnlock,
    } = state;

    const ctx = this.ctx;
    ctx.save();
    ctx.scale(this.dpr, this.dpr);
    ctx.clearRect(0, 0, STAGE_W, STAGE_H);

    const shake = effects.getShakeOffset();
    if (shake.x || shake.y) {
      ctx.translate(shake.x, shake.y);
    }

    // 1. Warm cafe parchment backdrop
    this._drawStageBackdrop(ctx, engine.isFeverActive(), time);

    // 2. Top VIP & Rush Order Shelf
    this._drawVipShelf(ctx, engine, lang, time, vipPulseTimes);

    // 3. Happy Hour / Fever Bar
    this._drawFeverBar(ctx, engine, lang, time);

    // 4. Main Wooden Bar Counter, Conveyor Track, Golden Coasters, Crates, Trays & Merge Preview Arcs
    this._drawCounterBoard(ctx, {
      engine,
      effects,
      time,
      lang,
      drag,
      selectedSource,
      hoverCell,
      preview,
      powerMode,
      swapFirstCell,
      hiddenBoardCells,
    });

    // 5. Bottom Dock (3 Trays) + Hold Slot
    this._drawDockAndHold(ctx, {
      engine,
      effects,
      time,
      lang,
      drag,
      selectedSource,
      hoverHold,
      powerMode,
      holdFreeUnlock,
    });

    // 6. Active animations (conveyor slides, swaps, packs, flying cups, fever stars, particles, popups)
    effects.draw(ctx, time);

    // 7. Dragged tray floating smoothly above everything
    if (drag && drag.active) {
      const draggedTray = drag.source === 'hold' ? engine.holdTray : engine.dock[drag.source];
      if (draggedTray) {
        const m = this.getGridMetrics(engine.rows, engine.cols);
        const dw = m.cellW * 1.04;
        const dh = m.cellH * 1.04;
        const hi =
          hoverHold && drag.source !== 'hold' && engine.holdUnlocked
            ? 'pack'
            : hoverCell && engine.canPlaceAt(hoverCell.r, hoverCell.c)
            ? preview?.willPackCells?.length
              ? 'pack'
              : 'match'
            : 'selected';
        drawTray(ctx, drag.x - dw / 2, drag.y - dh / 2, dw, dh, draggedTray.cups, {
          lifted: true,
          highlight: hi,
          time,
        });
      }
    }

    ctx.restore();
  }

  _drawStageBackdrop(ctx, inFever, time) {
    const bg = ctx.createLinearGradient(0, 0, 0, STAGE_H);
    if (inFever) {
      bg.addColorStop(0, '#FFF5CC');
      bg.addColorStop(0.55, '#FDE09E');
      bg.addColorStop(1, '#F6C275');
    } else {
      bg.addColorStop(0, '#FFF8E8');
      bg.addColorStop(0.55, '#FCEBD0');
      bg.addColorStop(1, '#F5D9AF');
    }
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, STAGE_W, STAGE_H);

    const sun = ctx.createRadialGradient(STAGE_W * 0.5, 24, 10, STAGE_W * 0.5, 24, 300);
    sun.addColorStop(0, inFever ? 'rgba(255, 244, 180, 0.9)' : 'rgba(255, 253, 240, 0.72)');
    sun.addColorStop(1, 'rgba(255, 253, 240, 0)');
    ctx.fillStyle = sun;
    ctx.fillRect(0, 0, STAGE_W, 300);

    if (inFever) {
      // Subtle ambient golden bokeh shimmer during Happy Hour
      ctx.save();
      for (let i = 0; i < 8; i++) {
        const bx = ((i * 73 + time * 18) % (STAGE_W - 40)) + 20;
        const by = ((i * 119 + Math.sin(time * 2 + i) * 18) % (STAGE_H - 60)) + 30;
        const alpha = 0.16 + 0.12 * Math.sin(time * 4 + i);
        ctx.beginPath();
        ctx.arc(bx, by, 5 + (i % 3) * 3, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(255, 215, 70, ${alpha})`;
        ctx.fill();
      }
      ctx.restore();
    }
  }

  _drawVipShelf(ctx, engine, lang, time, vipPulseTimes) {
    const { x, y, w, h } = VIP_RECT;

    drawRoundedRectPath(ctx, x, y + 3, w, h, 18);
    ctx.fillStyle = 'rgba(107, 59, 27, 0.14)';
    ctx.fill();

    const grad = ctx.createLinearGradient(x, y, x, y + h);
    grad.addColorStop(0, '#FFFDF7');
    grad.addColorStop(1, '#F8E8CC');
    drawRoundedRectPath(ctx, x, y, w, h, 18);
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.strokeStyle = 'rgba(158, 93, 46, 0.34)';
    ctx.lineWidth = 2;
    ctx.stroke();

    const vipOrders = engine.vipOrders;
    const vipCount = vipOrders.length;
    const cardW = vipCount === 1 ? 182 : 138;
    const cardH = 54;
    const gap = 10;
    const leftAreaW = 294;
    const totalW = cardW * vipCount + gap * Math.max(0, vipCount - 1);
    const startX = x + 10 + (leftAreaW - totalW) / 2;
    const cardY = y + (h - cardH) / 2;

    vipOrders.forEach((order, idx) => {
      const cx = startX + idx * (cardW + gap);
      const drink = getDrinkById(order.drinkId);
      const pulseAge = vipPulseTimes?.has(idx) ? time - vipPulseTimes.get(idx) : 99;
      const rushUrgent = order.isRush && (order.movesLeft || 0) <= 2;
      const urgentBump = rushUrgent ? 1 + Math.sin(time * 8) * 0.03 : 1;
      const pulseScale =
        (pulseAge < 0.35 ? 1 + Math.sin((pulseAge / 0.35) * Math.PI) * 0.12 : 1) * urgentBump;

      ctx.save();
      ctx.translate(cx + cardW / 2, cardY + cardH / 2);
      ctx.scale(pulseScale, pulseScale);
      ctx.translate(-cardW / 2, -cardH / 2);

      drawRoundedRectPath(ctx, 0, 0, cardW, cardH, 13);
      if (order.isRush) {
        const rg = ctx.createLinearGradient(0, 0, cardW, cardH);
        rg.addColorStop(0, '#FFF8EC');
        rg.addColorStop(1, '#FFE6D6');
        ctx.fillStyle = rg;
      } else {
        ctx.fillStyle = '#FFFFFF';
      }
      ctx.fill();
      ctx.strokeStyle = order.isRush ? '#E64D2E' : drink.body;
      ctx.lineWidth = order.isRush ? 2.4 : 2;
      ctx.stroke();

      drawCup(ctx, 25, cardH / 2, 16.5, order.drinkId, { time, showShadow: false });

      ctx.fillStyle = '#45240E';
      ctx.font = '700 12.5px "Fredoka", "Nunito", system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(getDrinkShortName(order.drinkId, lang), 48, cardH / 2 - 10);

      // Pill badge: Rush 3x + moves left OR standard VIP 2x
      const pillW = cardW - 54;
      drawRoundedRectPath(ctx, 47, cardH / 2 + 1, pillW, 18, 9);
      ctx.fillStyle = order.isRush ? (rushUrgent ? '#DF3528' : '#EB5E1C') : '#F5B922';
      ctx.fill();
      ctx.fillStyle = order.isRush ? '#FFFDF8' : '#4A2406';
      ctx.font = '800 10px "Fredoka", system-ui, sans-serif';
      ctx.textAlign = 'center';
      const badgeTxt = order.isRush
        ? lang === 'zh'
          ? `⚡3倍 · 剩${order.movesLeft}步`
          : `⚡3× · ${order.movesLeft} LEFT`
        : lang === 'zh'
        ? 'VIP 2倍分'
        : 'VIP 2× PTS';
      ctx.fillText(badgeTxt, 47 + pillW / 2, cardH / 2 + 10.5);

      ctx.restore();
    });

    // Divider & Goal Pack Counter
    const divX = x + 312;
    ctx.strokeStyle = 'rgba(158, 93, 46, 0.2)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(divX, y + 12);
    ctx.lineTo(divX, y + h - 12);
    ctx.stroke();

    const goalCx = divX + (x + w - divX) / 2;
    ctx.fillStyle = '#8A5E3C';
    ctx.font = '700 10px "Fredoka", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(lang === 'zh' ? '过关打包' : 'GOAL PACKS', goalCx, y + 19);

    ctx.fillStyle = '#45240E';
    ctx.font = '800 20px "Fredoka", system-ui, sans-serif';
    ctx.fillText(`${Math.min(engine.packsCompleted, engine.config.goal)} / ${engine.config.goal}`, goalCx, y + 40);

    const barW = 86;
    const barH = 6;
    const barX = goalCx - barW / 2;
    const barY = y + 55;
    const ratio = Math.min(1, engine.packsCompleted / Math.max(1, engine.config.goal));
    drawRoundedRectPath(ctx, barX, barY, barW, barH, 3);
    ctx.fillStyle = 'rgba(158, 93, 46, 0.18)';
    ctx.fill();
    if (ratio > 0) {
      drawRoundedRectPath(ctx, barX, barY, Math.max(6, barW * ratio), barH, 3);
      ctx.fillStyle = '#45A83C';
      ctx.fill();
    }
  }

  _drawFeverBar(ctx, engine, lang, time) {
    const { x, y, w, h } = FEVER_RECT;
    const inFever = engine.isFeverActive();
    const fillRatio = inFever ? engine.feverMovesLeft / 3 : engine.feverGauge / 100;

    drawRoundedRectPath(ctx, x, y, w, h, 11);
    ctx.fillStyle = inFever ? '#4E2308' : 'rgba(255, 250, 238, 0.9)';
    ctx.fill();
    ctx.strokeStyle = inFever ? '#F5B922' : 'rgba(158, 93, 46, 0.28)';
    ctx.lineWidth = inFever ? 2 : 1.5;
    ctx.stroke();

    if (fillRatio > 0.01) {
      ctx.save();
      drawRoundedRectPath(ctx, x + 2, y + 2, w - 4, h - 4, 9);
      ctx.clip();
      const fillW = Math.max(14, (w - 4) * fillRatio);
      const fg = ctx.createLinearGradient(x, y, x + w, y);
      if (inFever) {
        fg.addColorStop(0, '#FF6B1A');
        fg.addColorStop(0.5, '#F9C123');
        fg.addColorStop(1, '#FF6B1A');
      } else {
        fg.addColorStop(0, '#F5B922');
        fg.addColorStop(1, '#EB6B1C');
      }
      ctx.fillStyle = fg;
      ctx.fillRect(x + 2, y + 2, fillW, h - 4);

      // Animated shimmer diagonal stripes when Fever is blazing!
      if (inFever) {
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
        ctx.lineWidth = 6;
        const offset = (time * 48) % 24;
        for (let sx = x - 20 + offset; sx < x + fillW + 20; sx += 24) {
          ctx.beginPath();
          ctx.moveTo(sx, y + h);
          ctx.lineTo(sx + 10, y);
          ctx.stroke();
        }
      }
      ctx.restore();
    }

    // Center Fever label
    ctx.font = '800 10.5px "Fredoka", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const text = inFever
      ? lang === 'zh'
        ? `🔥 午后爆单狂欢中 · 剩 ${engine.feverMovesLeft} 步 · 全场 2× + 金星破箱`
        : `🔥 HAPPY HOUR · ${engine.feverMovesLeft} MOVES LEFT · 2× PTS + STAR BLAST`
      : lang === 'zh'
      ? `🔥 爆单狂欢槽 ${Math.round(engine.feverGauge)}%（攒满触发 3 步双倍 + 金星破箱）`
      : `🔥 HAPPY HOUR ${Math.round(engine.feverGauge)}% (FULL = 3 MOVES 2× + STAR)`;

    if (inFever) {
      ctx.lineWidth = 3;
      ctx.strokeStyle = 'rgba(69, 24, 4, 0.72)';
      ctx.strokeText(text, x + w / 2, y + h / 2 + 0.5);
      ctx.fillStyle = '#FFFDF5';
    } else {
      ctx.fillStyle = '#5C3112';
    }
    ctx.fillText(text, x + w / 2, y + h / 2 + 0.5);
  }

  _drawCounterBoard(ctx, state) {
    const {
      engine,
      effects,
      time,
      lang,
      drag,
      selectedSource,
      hoverCell,
      preview,
      powerMode,
      swapFirstCell,
      hiddenBoardCells,
    } = state;

    const { x, y, w, h } = BOARD_RECT;
    const inFever = engine.isFeverActive();

    // Outer wooden frame (glows radiant gold during Happy Hour!)
    drawRoundedRectPath(ctx, x, y + 5, w, h, 24);
    ctx.fillStyle = 'rgba(92, 48, 18, 0.22)';
    ctx.fill();

    const frameGrad = ctx.createLinearGradient(x, y, x, y + h);
    if (inFever) {
      frameGrad.addColorStop(0, '#F0B63A');
      frameGrad.addColorStop(0.5, '#C47727');
      frameGrad.addColorStop(1, '#944D1B');
    } else {
      frameGrad.addColorStop(0, '#C78549');
      frameGrad.addColorStop(0.5, '#A96730');
      frameGrad.addColorStop(1, '#8A4F22');
    }
    drawRoundedRectPath(ctx, x, y, w, h, 24);
    ctx.fillStyle = frameGrad;
    ctx.fill();
    ctx.strokeStyle = inFever ? '#FFE37A' : '#6B3B1B';
    ctx.lineWidth = inFever ? 3 : 2.5;
    ctx.stroke();

    // Inner recessed café countertop
    const inset = 7;
    const innerGrad = ctx.createLinearGradient(x, y + inset, x, y + h - inset);
    innerGrad.addColorStop(0, '#F5DFBA');
    innerGrad.addColorStop(1, '#E9C99B');
    drawRoundedRectPath(ctx, x + inset, y + inset, w - inset * 2, h - inset * 2, 18);
    ctx.fillStyle = innerGrad;
    ctx.fill();
    ctx.strokeStyle = 'rgba(107, 59, 27, 0.25)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Subtle wood grain
    ctx.save();
    drawRoundedRectPath(ctx, x + inset, y + inset, w - inset * 2, h - inset * 2, 18);
    ctx.clip();
    ctx.strokeStyle = 'rgba(158, 93, 46, 0.08)';
    ctx.lineWidth = 1.5;
    for (let gy = y + 26; gy < y + h - 18; gy += 28) {
      ctx.beginPath();
      ctx.moveTo(x + 10, gy);
      ctx.bezierCurveTo(x + w * 0.35, gy - 4, x + w * 0.65, gy + 4, x + w - 10, gy);
      ctx.stroke();
    }

    // Conveyor Belt Track rendered behind the designated Conveyor Row (Lv 6+)!
    if (engine.conveyorRow !== null) {
      const m = this.getGridMetrics(engine.rows, engine.cols);
      const trackY = m.startY + engine.conveyorRow * (m.cellH + m.gap) - 4;
      const trackH = m.cellH + 8;
      const trackX = x + inset;
      const trackW = w - inset * 2;

      const beltGrad = ctx.createLinearGradient(0, trackY, 0, trackY + trackH);
      beltGrad.addColorStop(0, '#6B4226');
      beltGrad.addColorStop(0.14, '#8A5A38');
      beltGrad.addColorStop(0.86, '#7C4F30');
      beltGrad.addColorStop(1, '#5A341B');
      ctx.fillStyle = beltGrad;
      ctx.fillRect(trackX, trackY, trackW, trackH);

      // Top & bottom brass rails
      ctx.fillStyle = '#E8BA73';
      ctx.fillRect(trackX, trackY, trackW, 2.5);
      ctx.fillRect(trackX, trackY + trackH - 2.5, trackW, 2.5);

      // Animated rightward sliding chevrons › › ›
      const step = 30;
      const shift = (time * 26) % step;
      ctx.strokeStyle = 'rgba(255, 226, 172, 0.32)';
      ctx.lineWidth = 2.4;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      for (let cx = trackX - step + shift; cx < trackX + trackW + step; cx += step) {
        const cy = trackY + trackH / 2;
        ctx.beginPath();
        ctx.moveTo(cx - 4, cy - 8);
        ctx.lineTo(cx + 4, cy);
        ctx.lineTo(cx - 4, cy + 8);
        ctx.stroke();
      }
    }
    ctx.restore();

    const matchSet = new Set((preview?.matchingNeighbors || []).map((m) => `${m.r},${m.c}`));
    const willPackMap = new Map((preview?.willPackCells || []).map((p) => [`${p.r},${p.c}`, p]));
    const activeTray =
      drag && drag.active
        ? drag.source === 'hold'
          ? engine.holdTray
          : engine.dock[drag.source]
        : selectedSource === 'hold'
        ? engine.holdTray
        : selectedSource !== null
        ? engine.dock[selectedSource]
        : null;
    const isPlacing = Boolean(activeTray);

    // Draw coaster slots & contents
    for (let r = 0; r < engine.rows; r++) {
      for (let c = 0; c < engine.cols; c++) {
        const rect = this.getBoardCellRect(r, c, engine.rows, engine.cols);
        const key = `${r},${c}`;
        const cell = engine.grid[r][c];
        const isHovered = hoverCell && hoverCell.r === r && hoverCell.c === c;
        const isGolden = engine.isGoldenCell(r, c);
        const isBelt = engine.conveyorRow === r;

        // Coaster base (Golden Coaster vs Belt Coaster vs Standard Cream Coaster)
        drawRoundedRectPath(ctx, rect.x, rect.y, rect.w, rect.h, 13);
        if (isGolden) {
          const gg = ctx.createLinearGradient(rect.x, rect.y, rect.x + rect.w, rect.y + rect.h);
          gg.addColorStop(0, '#FFF5C4');
          gg.addColorStop(0.5, '#FBE082');
          gg.addColorStop(1, '#F2C047');
          ctx.fillStyle = gg;
          ctx.fill();
          ctx.strokeStyle = '#C9840A';
          ctx.lineWidth = 2.2;
          ctx.stroke();

          // Corner 2x star pill on empty or occupied Golden Coaster
          if (!cell) {
            ctx.fillStyle = '#995E04';
            ctx.font = '800 10.5px "Fredoka", system-ui, sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('★ 2×', rect.x + rect.w / 2, rect.y + rect.h / 2);
          }
        } else {
          ctx.fillStyle = isBelt ? 'rgba(255, 246, 224, 0.24)' : 'rgba(255, 250, 238, 0.56)';
          ctx.fill();
          ctx.strokeStyle = isBelt ? 'rgba(255, 224, 170, 0.45)' : 'rgba(138, 94, 60, 0.2)';
          ctx.lineWidth = 1.5;
          ctx.stroke();
        }

        if (cell === null) {
          if (isPlacing && isHovered) {
            // Ghost preview of the tray about to land!
            drawTray(ctx, rect.x, rect.y, rect.w, rect.h, activeTray.cups, {
              alpha: 0.46,
              highlight: willPackMap.size > 0 ? 'pack' : matchSet.size > 0 ? 'match' : 'selected',
              time,
            });
            ctx.save();
            drawRoundedRectPath(ctx, rect.x + 1, rect.y + 1, rect.w - 2, rect.h - 2, 12);
            ctx.setLineDash([6, 4]);
            ctx.strokeStyle = willPackMap.size > 0 ? '#E59A08' : matchSet.size > 0 ? '#3DA836' : '#E68A12';
            ctx.lineWidth = 2.8;
            ctx.stroke();
            ctx.restore();
          } else if (!isGolden && !isBelt) {
            ctx.beginPath();
            ctx.arc(rect.x + rect.w / 2, rect.y + rect.h / 2, 4.5, 0, Math.PI * 2);
            ctx.fillStyle = 'rgba(158, 93, 46, 0.14)';
            ctx.fill();
          }
          continue;
        }

        if (hiddenBoardCells && hiddenBoardCells.has(key)) continue;

        if (cell.type === 'crate') {
          drawLockedCrate(ctx, rect.x, rect.y, rect.w, rect.h, cell.hp, time);
        } else if (cell.type === 'tray') {
          let highlight = null;
          if (powerMode === 'quickPack') {
            highlight = isHovered ? 'target' : 'pack';
          } else if (powerMode === 'swap') {
            if (swapFirstCell && swapFirstCell.r === r && swapFirstCell.c === c) {
              highlight = 'selected';
            } else if (isHovered) {
              highlight = 'match';
            }
          } else if (willPackMap.has(key)) {
            highlight = 'pack';
          } else if (matchSet.has(key)) {
            highlight = 'match';
          }

          const hiddenSlots = effects.getHiddenSlotsForCell(r, c);
          const bounceScale = effects.getCellScale(r, c);
          drawTray(ctx, rect.x, rect.y, rect.w, rect.h, cell.cups, {
            scale: bounceScale,
            highlight,
            hiddenSlotIndices: hiddenSlots,
            time,
          });

          // Tiny crisp golden star corner badge when tray sits on a Golden Coaster
          if (isGolden) {
            drawRoundedRectPath(ctx, rect.x + rect.w - 26, rect.y - 4, 28, 15, 7.5);
            ctx.fillStyle = '#F5B922';
            ctx.fill();
            ctx.strokeStyle = '#FFFDF5';
            ctx.lineWidth = 1.5;
            ctx.stroke();
            ctx.fillStyle = '#4A2406';
            ctx.font = '800 9px "Fredoka", system-ui, sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('★2×', rect.x + rect.w - 12, rect.y + 4);
          }
        }
      }
    }

    // === Feature 1 Visual Overlay: Live Curved Merge Preview Arcs & 6/6 Pack Shimmer ===
    if (isPlacing && hoverCell && engine.canPlaceAt(hoverCell.r, hoverCell.c) && preview) {
      // Curved dashed transfer arrows
      for (const arc of preview.arcs || []) {
        const fromRect = this.getBoardCellRect(arc.fromR, arc.fromC, engine.rows, engine.cols);
        const toRect = this.getBoardCellRect(arc.toR, arc.toC, engine.rows, engine.cols);
        const fx = fromRect.x + fromRect.w / 2;
        const fy = fromRect.y + fromRect.h / 2;
        const tx = toRect.x + toRect.w / 2;
        const ty = toRect.y + toRect.h / 2;
        const mx = (fx + tx) / 2;
        const my = (fy + ty) / 2;
        // Bow control point perpendicular/upward for a crisp readable arc
        const dx = tx - fx;
        const dy = ty - fy;
        const len = Math.max(1, Math.hypot(dx, dy));
        const nx = -dy / len;
        const ny = dx / len;
        const bow = 22;
        const cpx = mx + nx * bow;
        const cpy = my + ny * bow - 8;
        const drink = getDrinkById(arc.drinkId);

        ctx.save();
        // White backing stroke for crisp contrast
        ctx.beginPath();
        ctx.moveTo(fx, fy);
        ctx.quadraticCurveTo(cpx, cpy, tx, ty);
        ctx.strokeStyle = 'rgba(255, 253, 245, 0.88)';
        ctx.lineWidth = 6;
        ctx.lineCap = 'round';
        ctx.stroke();

        // Marching dashed colored arc
        ctx.beginPath();
        ctx.moveTo(fx, fy);
        ctx.quadraticCurveTo(cpx, cpy, tx, ty);
        ctx.strokeStyle = drink.body;
        ctx.lineWidth = 3.2;
        ctx.setLineDash([7, 5]);
        ctx.lineDashOffset = -time * 28;
        ctx.stroke();
        ctx.setLineDash([]);

        // Arrowhead near target end (t = 0.85)
        const tEnd = 0.82;
        const ax = (1 - tEnd) * (1 - tEnd) * fx + 2 * (1 - tEnd) * tEnd * cpx + tEnd * tEnd * tx;
        const ay = (1 - tEnd) * (1 - tEnd) * fy + 2 * (1 - tEnd) * tEnd * cpy + tEnd * tEnd * ty;
        const tanX = 2 * (1 - tEnd) * (cpx - fx) + 2 * tEnd * (tx - cpx);
        const tanY = 2 * (1 - tEnd) * (cpy - fy) + 2 * tEnd * (ty - cpy);
        const ang = Math.atan2(tanY, tanX);

        ctx.translate(ax, ay);
        ctx.rotate(ang);
        ctx.beginPath();
        ctx.moveTo(7, 0);
        ctx.lineTo(-5, -5.5);
        ctx.lineTo(-5, 5.5);
        ctx.closePath();
        ctx.fillStyle = drink.body;
        ctx.fill();
        ctx.strokeStyle = '#FFFDF7';
        ctx.lineWidth = 1.6;
        ctx.stroke();
        ctx.restore();
      }

      // Pulsing "6/6 ★" badge over any cell predicted to complete a 6-pack!
      for (const packCell of preview.willPackCells || []) {
        const rc = this.getBoardCellRect(packCell.r, packCell.c, engine.rows, engine.cols);
        const pulse = 1 + Math.sin(time * 9) * 0.08;
        ctx.save();
        ctx.translate(rc.x + rc.w / 2, rc.y + rc.h / 2);
        ctx.scale(pulse, pulse);

        drawRoundedRectPath(ctx, -34, -12, 68, 24, 12);
        ctx.fillStyle = '#F5B922';
        ctx.fill();
        ctx.strokeStyle = '#FFFDF5';
        ctx.lineWidth = 2.4;
        ctx.stroke();

        ctx.fillStyle = '#4A2406';
        ctx.font = '800 11.5px "Fredoka", system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(lang === 'zh' ? '★ 满6打包' : '★ 6/6 PACK', 0, 0.5);
        ctx.restore();
      }
    }
  }

  _drawDockAndHold(ctx, state) {
    const { engine, effects, time, lang, drag, selectedSource, hoverHold, powerMode } = state;
    const { x, y, w, h } = DOCK_RECT;

    drawRoundedRectPath(ctx, x, y + 3, w, h, 20);
    ctx.fillStyle = 'rgba(107, 59, 27, 0.13)';
    ctx.fill();

    const grad = ctx.createLinearGradient(x, y, x, y + h);
    grad.addColorStop(0, 'rgba(255, 252, 244, 0.94)');
    grad.addColorStop(1, 'rgba(247, 232, 204, 0.94)');
    drawRoundedRectPath(ctx, x, y, w, h, 20);
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.strokeStyle = 'rgba(158, 93, 46, 0.3)';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Dock top caption (left area) & Hold label (right area)
    ctx.fillStyle = '#8A5E3C';
    ctx.font = '700 10px "Fredoka", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const dockHint =
      powerMode === 'quickPack'
        ? lang === 'zh'
          ? '点击上方任意托盘极速打包'
          : 'TAP ANY BOARD TRAY TO PACK'
        : powerMode === 'swap'
        ? lang === 'zh'
          ? '依次点击上方 2 只托盘互换'
          : 'TAP 2 BOARD TRAYS TO SWAP'
        : lang === 'zh'
        ? '拖拽/点击放吧台 · 拖入右侧可暂存'
        : 'DRAG TO BAR · DROP RIGHT TO HOLD';
    ctx.fillText(dockHint, x + 162, y + 17);

    // Subtle divider between Dock (3 trays) and Hold Slot (1 tray)
    const divX = x + w - 112;
    ctx.strokeStyle = 'rgba(158, 93, 46, 0.22)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(divX, y + 14);
    ctx.lineTo(divX, y + h - 14);
    ctx.stroke();

    const holdRect = this.getHoldSlotRect();
    ctx.fillStyle = engine.holdUnlocked ? '#9E5D2E' : '#B5702A';
    ctx.font = '800 10.5px "Fredoka", system-ui, sans-serif';
    ctx.fillText(lang === 'zh' ? '📥 暂存台' : '📥 HOLD', holdRect.x + holdRect.w / 2, y + 17);

    const dockPop = effects.getDockScale();

    // 3 Regular Dock Slots
    for (let i = 0; i < 3; i++) {
      const slotRect = this.getDockSlotRect(i);
      const tray = engine.dock[i];
      const isDragged = drag && drag.active && drag.source === i;
      const isSelected = selectedSource === i && !isDragged;

      drawRoundedRectPath(ctx, slotRect.x, slotRect.y, slotRect.w, slotRect.h, 13);
      ctx.fillStyle = 'rgba(158, 93, 46, 0.08)';
      ctx.fill();
      ctx.save();
      ctx.setLineDash([4, 4]);
      ctx.strokeStyle = isDragged ? 'rgba(235, 107, 28, 0.45)' : 'rgba(158, 93, 46, 0.18)';
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.restore();

      if (!tray || isDragged) continue;

      const liftY = isSelected ? -6 : 0;
      drawTray(ctx, slotRect.x, slotRect.y + liftY, slotRect.w, slotRect.h, tray.cups, {
        scale: (isSelected ? 1.05 : 1) * dockPop,
        highlight: isSelected ? 'selected' : null,
        lifted: isSelected,
        time,
      });
    }

    // Dedicated Hold Slot (right side)
    const isHoldDragged = drag && drag.active && drag.source === 'hold';
    const isHoldSelected = selectedSource === 'hold' && !isHoldDragged;
    const draggingDockOverHold =
      hoverHold && drag && drag.active && drag.source !== 'hold' && engine.holdUnlocked;

    drawRoundedRectPath(ctx, holdRect.x, holdRect.y, holdRect.w, holdRect.h, 13);
    if (!engine.holdUnlocked) {
      ctx.fillStyle = 'rgba(240, 168, 24, 0.14)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(224, 145, 7, 0.65)';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Vector padlock + unlock button pill
      const hcx = holdRect.x + holdRect.w / 2;
      const hcy = holdRect.y + holdRect.h / 2;
      ctx.strokeStyle = '#9E5D2E';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(hcx, hcy - 14, 6.5, Math.PI, 0);
      ctx.stroke();
      drawRoundedRectPath(ctx, hcx - 9, hcy - 13, 18, 13, 3.5);
      ctx.fillStyle = '#9E5D2E';
      ctx.fill();

      drawRoundedRectPath(ctx, hcx - 32, hcy + 6, 64, 20, 10);
      ctx.fillStyle = state.holdFreeUnlock ? '#45A83C' : '#EB6B1C';
      ctx.fill();
      ctx.fillStyle = '#FFFDF7';
      ctx.font = '800 10px "Fredoka", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(
        state.holdFreeUnlock
          ? lang === 'zh'
            ? '免费解锁'
            : 'FREE'
          : lang === 'zh'
          ? '▶ 点此解锁'
          : '▶ UNLOCK',
        hcx,
        hcy + 16.5
      );
    } else {
      ctx.fillStyle = draggingDockOverHold
        ? 'rgba(71, 184, 64, 0.22)'
        : 'rgba(240, 168, 24, 0.12)';
      ctx.fill();
      ctx.save();
      ctx.setLineDash([5, 4]);
      ctx.strokeStyle = draggingDockOverHold ? '#3DA836' : 'rgba(201, 134, 76, 0.55)';
      ctx.lineWidth = draggingDockOverHold ? 2.4 : 1.6;
      ctx.stroke();
      ctx.restore();

      if (engine.holdTray && !isHoldDragged) {
        const liftY = isHoldSelected ? -6 : 0;
        drawTray(ctx, holdRect.x, holdRect.y + liftY, holdRect.w, holdRect.h, engine.holdTray.cups, {
          scale: isHoldSelected ? 1.05 : 1,
          highlight: draggingDockOverHold ? 'pack' : isHoldSelected ? 'selected' : null,
          lifted: isHoldSelected,
          time,
        });
      } else if (!engine.holdTray) {
        ctx.fillStyle = draggingDockOverHold ? '#2C7A26' : '#A4754B';
        ctx.font = '700 10.5px "Fredoka", system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(
          draggingDockOverHold
            ? lang === 'zh'
              ? '松手暂存'
              : 'DROP HERE'
            : lang === 'zh'
            ? '拖入暂存'
            : 'EMPTY',
          holdRect.x + holdRect.w / 2,
          holdRect.y + holdRect.h / 2
        );
      }
    }
  }
}
