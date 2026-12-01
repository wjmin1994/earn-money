/**
 * Orchard Brew (果园茶铺) — Core Puzzle Engine v2
 * ------------------------------------------------
 * Features:
 * - Deterministic 6-cup tray board & provably terminating auto-sort solver
 * - Live non-mutating placement preview (merge arcs + 6-pack completion forecast)
 * - Happy Hour / Fever Gauge (3 moves of 2x score + Golden Star crate-breaker)
 * - 5-Step Rush VIP Orders (3x score + free +1 power-up charge)
 * - Hold Slot (stash or swap 1 dock tray)
 * - Golden Coasters (2x pack score + 8-way 3x3 crate blast)
 * - Conveyor Belt Row (Lv 6+: slides right 1 cell after placement & triggers chains)
 * - Wooden (hp=1) & Frosted (hp=2) locked orchard crates + Mercy Dealer
 */

export const TRAY_CAPACITY = 6;
const ORTHO_DIRS = [
  [-1, 0],
  [1, 0],
  [0, -1],
  [0, 1],
];
const EIGHT_DIRS = [
  [-1, -1],
  [-1, 0],
  [-1, 1],
  [0, -1],
  [0, 1],
  [1, -1],
  [1, 0],
  [1, 1],
];

const LEVEL_UNLOCK_MAP = {
  2: 3, // Mango Pomelo
  3: 4, // Matcha Grape
  5: 5, // Peach Oolong
  7: 6, // Blueberry Brew
  9: 7, // Coco Mocha
};

const ENDLESS_CRATE_FORMATIONS = [
  [
    [0, 0, 1],
    [0, 3, 1],
    [1, 1, 2],
    [3, 2, 2],
    [4, 0, 1],
    [4, 3, 1],
  ],
  [
    [1, 0, 2],
    [1, 3, 2],
    [3, 0, 1],
    [3, 3, 1],
    [0, 2, 1],
  ],
  [
    [0, 1, 1],
    [0, 2, 1],
    [1, 0, 2],
    [3, 3, 2],
    [4, 1, 1],
    [4, 2, 1],
  ],
];

export function getUnlockedDrinkAtLevel(level) {
  return LEVEL_UNLOCK_MAP[level] ?? null;
}

export function getLevelConfig(level) {
  const lv = Math.max(1, Math.floor(level));
  if (lv === 1) {
    return {
      level: 1,
      rows: 4,
      cols: 4,
      flavorCount: 3,
      goal: 4,
      vipCount: 1,
      maxColorsPerTray: 2,
      minCups: 2,
      maxCups: 4,
      crates: [],
      goldenCells: [],
      conveyorRow: null,
      allowRush: false,
    };
  }
  if (lv === 2) {
    return {
      level: 2,
      rows: 4,
      cols: 4,
      flavorCount: 4,
      goal: 6,
      vipCount: 2,
      maxColorsPerTray: 2,
      minCups: 2,
      maxCups: 4,
      crates: [],
      goldenCells: [[1, 1]],
      conveyorRow: null,
      allowRush: true,
    };
  }
  if (lv === 3) {
    return {
      level: 3,
      rows: 5,
      cols: 4,
      flavorCount: 5,
      goal: 8,
      vipCount: 2,
      maxColorsPerTray: 3,
      minCups: 2,
      maxCups: 4,
      crates: [],
      goldenCells: [[2, 2]],
      conveyorRow: null,
      allowRush: true,
    };
  }
  if (lv === 4) {
    return {
      level: 4,
      rows: 5,
      cols: 4,
      flavorCount: 5,
      goal: 10,
      vipCount: 2,
      maxColorsPerTray: 3,
      minCups: 2,
      maxCups: 4,
      crates: [
        [0, 0, 1],
        [4, 3, 1],
      ],
      goldenCells: [
        [1, 1],
        [3, 2],
      ],
      conveyorRow: null,
      allowRush: true,
    };
  }
  if (lv === 5) {
    return {
      level: 5,
      rows: 5,
      cols: 4,
      flavorCount: 6,
      goal: 12,
      vipCount: 2,
      maxColorsPerTray: 3,
      minCups: 2,
      maxCups: 4,
      crates: [
        [0, 0, 1],
        [0, 3, 1],
        [4, 1, 1],
      ],
      goldenCells: [
        [1, 2],
        [3, 1],
      ],
      conveyorRow: null,
      allowRush: true,
    };
  }
  if (lv === 6) {
    // Introduces signature Conveyor Belt Row in the middle (row 2)!
    return {
      level: 6,
      rows: 5,
      cols: 4,
      flavorCount: 6,
      goal: 14,
      vipCount: 2,
      maxColorsPerTray: 3,
      minCups: 2,
      maxCups: 4,
      crates: [
        [0, 0, 1],
        [0, 3, 1],
        [4, 0, 1],
        [4, 3, 1],
      ],
      goldenCells: [
        [1, 1],
        [3, 2],
      ],
      conveyorRow: 2,
      allowRush: true,
    };
  }
  if (lv === 7) {
    // Frosted double-layer crates (hp=2) + middle Conveyor Row!
    return {
      level: 7,
      rows: 5,
      cols: 4,
      flavorCount: 7,
      goal: 16,
      vipCount: 2,
      maxColorsPerTray: 3,
      minCups: 2,
      maxCups: 4,
      crates: [
        [0, 0, 1],
        [1, 1, 2],
        [3, 2, 2],
        [4, 3, 1],
      ],
      goldenCells: [
        [1, 2],
        [3, 1],
      ],
      conveyorRow: 2,
      allowRush: true,
    };
  }
  if (lv === 8) {
    return {
      level: 8,
      rows: 5,
      cols: 4,
      flavorCount: 7,
      goal: 18,
      vipCount: 2,
      maxColorsPerTray: 3,
      minCups: 2,
      maxCups: 4,
      crates: [
        [0, 1, 2],
        [0, 2, 1],
        [4, 1, 1],
        [4, 2, 2],
      ],
      goldenCells: [
        [1, 1],
        [3, 2],
      ],
      conveyorRow: 2,
      allowRush: true,
    };
  }
  if (lv === 9) {
    return {
      level: 9,
      rows: 5,
      cols: 4,
      flavorCount: 8,
      goal: 20,
      vipCount: 2,
      maxColorsPerTray: 3,
      minCups: 2,
      maxCups: 4,
      crates: [
        [0, 0, 1],
        [0, 3, 1],
        [1, 1, 2],
        [3, 2, 2],
        [4, 0, 1],
      ],
      goldenCells: [
        [1, 2],
        [3, 1],
      ],
      conveyorRow: 2,
      allowRush: true,
    };
  }
  return {
    level: lv,
    rows: 5,
    cols: 4,
    flavorCount: 8,
    goal: 20 + (lv - 9) * 3,
    vipCount: 2,
    maxColorsPerTray: 3,
    minCups: 2,
    maxCups: 5,
    crates: ENDLESS_CRATE_FORMATIONS[(lv - 10) % ENDLESS_CRATE_FORMATIONS.length],
    goldenCells: [
      [1, 1],
      [3, 2],
    ],
    conveyorRow: 2,
    allowRush: true,
  };
}

export function countFlavors(cups) {
  const counts = new Map();
  for (const d of cups) {
    counts.set(d, (counts.get(d) || 0) + 1);
  }
  return counts;
}

export function isPureTray(cups) {
  if (!cups || cups.length === 0) return false;
  const first = cups[0];
  for (let i = 1; i < cups.length; i++) {
    if (cups[i] !== first) return false;
  }
  return true;
}

export function isPackComplete(cups) {
  return cups && cups.length === TRAY_CAPACITY && isPureTray(cups);
}

export function sortCups(cups) {
  const counts = countFlavors(cups);
  return [...cups].sort((a, b) => {
    const diff = (counts.get(b) || 0) - (counts.get(a) || 0);
    if (diff !== 0) return diff;
    return a - b;
  });
}

export function getDominantFlavor(cups) {
  if (!cups || cups.length === 0) return 0;
  const counts = countFlavors(cups);
  let bestId = cups[0];
  let bestCount = -1;
  for (const [id, cnt] of counts.entries()) {
    if (cnt > bestCount) {
      bestCount = cnt;
      bestId = id;
    }
  }
  return bestId;
}

/**
 * Pure grid helper: find the single highest-priority strictly productive orthogonal transfer.
 * Shared by both live resolution AND non-mutating hover preview!
 */
function findBestTransferOnGrid(grid, rows, cols, recentTrayIds, vipOrders) {
  let best = null;
  let bestScore = -1;

  const evalDirection = (r1, c1, src, r2, c2, dst) => {
    const space = TRAY_CAPACITY - dst.cups.length;
    if (space <= 0) return;

    const srcCounts = countFlavors(src.cups);
    const dstCounts = countFlavors(dst.cups);
    const srcPure = srcCounts.size === 1;
    const dstPure = dstCounts.size === 1;

    for (const [drinkId, srcAmt] of srcCounts.entries()) {
      const dstAmt = dstCounts.get(drinkId) || 0;
      if (dstAmt <= 0) continue;

      const moveCount = Math.min(srcAmt, space);
      if (moveCount <= 0) continue;

      let tier = 0;
      let tieBreaker = 0;

      if (dstPure && dst.cups.length + moveCount === TRAY_CAPACITY) {
        tier = 4;
        tieBreaker =
          (srcPure ? 0 : 40) +
          dst.cups.length * 5 +
          (recentTrayIds.has(dst.id) ? 10 : 0) +
          (vipOrders.some((o) => o.drinkId === drinkId) ? 15 : 0);
      } else if (dstPure && !srcPure && moveCount === srcAmt) {
        tier = 3;
        tieBreaker =
          dst.cups.length * 6 +
          moveCount * 3 +
          (srcCounts.size === 2 ? 12 : 0) +
          (recentTrayIds.has(dst.id) ? 6 : 0);
      } else if (dstPure && srcPure && moveCount === srcAmt) {
        const srcSmaller = srcAmt < dstAmt;
        const equalSize = srcAmt === dstAmt;
        const dstPreferred =
          srcSmaller ||
          (equalSize &&
            (recentTrayIds.has(dst.id) && !recentTrayIds.has(src.id)
              ? true
              : !recentTrayIds.has(dst.id) && recentTrayIds.has(src.id)
              ? false
              : dst.id > src.id));
        if (dstPreferred) {
          tier = 2;
          tieBreaker = (dstAmt + srcAmt) * 5 + (recentTrayIds.has(dst.id) ? 8 : 0);
        }
      } else if (!dstPure && !srcPure && moveCount === srcAmt) {
        const revSpace = TRAY_CAPACITY - src.cups.length;
        const revValid = dstAmt <= revSpace;
        let allow = true;
        if (revValid) {
          if (srcAmt > dstAmt) {
            allow = false;
          } else if (srcAmt === dstAmt) {
            if (srcCounts.size === 2 && dstCounts.size > 2) {
              allow = true;
            } else if (dstCounts.size === 2 && srcCounts.size > 2) {
              allow = false;
            } else if (recentTrayIds.has(dst.id) !== recentTrayIds.has(src.id)) {
              allow = recentTrayIds.has(dst.id);
            } else {
              allow = dst.id > src.id;
            }
          }
        }
        if (allow) {
          tier = 1;
          tieBreaker =
            (srcCounts.size === 2 ? 20 : 0) +
            (dstAmt + moveCount) * 4 +
            (recentTrayIds.has(dst.id) ? 5 : 0);
        }
      }

      if (tier > 0) {
        const score = tier * 1000 + tieBreaker;
        if (score > bestScore) {
          bestScore = score;
          best = {
            fromR: r1,
            fromC: c1,
            toR: r2,
            toC: c2,
            srcId: src.id,
            dstId: dst.id,
            drinkId,
            count: moveCount,
            tier,
          };
        }
      }
    }
  };

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const a = grid[r][c];
      if (!a || a.type !== 'tray') continue;
      for (const [nr, nc] of [
        [r, c + 1],
        [r + 1, c],
      ]) {
        if (nr >= rows || nc >= cols) continue;
        const b = grid[nr][nc];
        if (!b || b.type !== 'tray') continue;
        evalDirection(r, c, a, nr, nc, b);
        evalDirection(nr, nc, b, r, c, a);
      }
    }
  }

  return best;
}

export class BrewEngine {
  constructor() {
    this.nextTrayId = 1;
    this._nextOrderId = 1;
    this.level = 1;
    this.config = getLevelConfig(1);
    this.rows = 4;
    this.cols = 4;
    this.grid = [];
    this.dock = [null, null, null];
    this.holdTray = null;
    this.holdUnlocked = false;
    this.goldenCells = new Set();
    this.conveyorRow = null;
    this.vipOrders = [];
    this.feverGauge = 0; // 0..100
    this.feverMovesLeft = 0; // 0..3
    this.score = 0;
    this.packsCompleted = 0;
    this.totalPacksRun = 0;
    this.bestComboRun = 1;
    this.movesCount = 0;
    this._ordersSpawnedLevel = 0;
    this.startNewRun();
  }

  startNewRun() {
    this.score = 0;
    this.totalPacksRun = 0;
    this.bestComboRun = 1;
    this.movesCount = 0;
    this.feverGauge = 0;
    this.feverMovesLeft = 0;
    this.holdTray = null;
    this.holdUnlocked = false;
    this.loadLevel(1);
  }

  loadLevel(level) {
    this.level = level;
    this.config = getLevelConfig(level);
    this.rows = this.config.rows;
    this.cols = this.config.cols;
    this.packsCompleted = 0;
    this._ordersSpawnedLevel = 0;
    this.conveyorRow = this.config.conveyorRow;
    this.holdTray = null;

    this.grid = Array.from({ length: this.rows }, () => Array(this.cols).fill(null));
    for (const [r, c, hp] of this.config.crates) {
      if (r >= 0 && r < this.rows && c >= 0 && c < this.cols) {
        this.grid[r][c] = { type: 'crate', hp };
      }
    }

    this.goldenCells = new Set();
    for (const [gr, gc] of this.config.goldenCells || []) {
      if (gr >= 0 && gr < this.rows && gc >= 0 && gc < this.cols && !this.grid[gr][gc]) {
        this.goldenCells.add(`${gr},${gc}`);
      }
    }

    this.vipOrders = [];
    const used = new Set();
    for (let i = 0; i < this.config.vipCount; i++) {
      const drinkId = this._pickFreshVipDrink(used);
      used.add(drinkId);
      // Introduce a 5-step Rush Order right away on slot 2 in Lv 2+ so players taste the thrill early!
      const isRush = Boolean(this.config.allowRush && i === 1);
      this.vipOrders.push({
        id: this._nextOrderId++,
        drinkId,
        isRush,
        movesLeft: isRush ? 5 : null,
      });
      this._ordersSpawnedLevel++;
    }

    this.dock = [null, null, null];
    this.spawnDockBatch(true);
  }

  isGoldenCell(r, c) {
    return this.goldenCells.has(`${r},${c}`);
  }

  isFeverActive() {
    return this.feverMovesLeft > 0;
  }

  addFever(amount) {
    if (this.isFeverActive()) return false;
    this.feverGauge = Math.min(100, this.feverGauge + amount);
    if (this.feverGauge >= 100) {
      this.feverMovesLeft = 3;
      return true; // Fever just triggered!
    }
    return false;
  }

  consumeFeverMove() {
    if (this.feverMovesLeft > 0) {
      this.feverMovesLeft -= 1;
      if (this.feverMovesLeft === 0) {
        this.feverGauge = 0;
      }
    }
  }

  /**
   * Tick down Rush VIP orders at the end of a move (for orders NOT fulfilled this move).
   */
  tickRushOrders(fulfilledOrderIds = new Set()) {
    const expired = [];
    for (const order of this.vipOrders) {
      if (!order.isRush || fulfilledOrderIds.has(order.id)) continue;
      order.movesLeft = Math.max(0, (order.movesLeft || 1) - 1);
      if (order.movesLeft <= 0) {
        order.isRush = false;
        order.movesLeft = null;
        expired.push(order);
      }
    }
    return expired;
  }

  _pickFreshVipDrink(excludeSet = new Set()) {
    const flavorCount = this.config.flavorCount;
    const candidates = [];
    for (let id = 0; id < flavorCount; id++) {
      if (!excludeSet.has(id)) candidates.push(id);
    }
    if (candidates.length === 0) return Math.floor(Math.random() * flavorCount);

    const boardCounts = this.getBoardFlavorCounts();
    const weighted = [];
    for (const id of candidates) {
      const w = 2 + Math.min(4, boardCounts.get(id) || 0);
      for (let i = 0; i < w; i++) weighted.push(id);
    }
    return weighted[Math.floor(Math.random() * weighted.length)];
  }

  getBoardFlavorCounts() {
    const counts = new Map();
    for (let r = 0; r < this.rows; r++) {
      for (let c = 0; c < this.cols; c++) {
        const cell = this.grid[r][c];
        if (cell && cell.type === 'tray') {
          for (const d of cell.cups) {
            counts.set(d, (counts.get(d) || 0) + 1);
          }
        }
      }
    }
    return counts;
  }

  getEmptyCellCount() {
    let n = 0;
    for (let r = 0; r < this.rows; r++) {
      for (let c = 0; c < this.cols; c++) {
        if (this.grid[r][c] === null) n++;
      }
    }
    return n;
  }

  getTrayCellCount() {
    let n = 0;
    for (let r = 0; r < this.rows; r++) {
      for (let c = 0; c < this.cols; c++) {
        if (this.grid[r][c]?.type === 'tray') n++;
      }
    }
    return n;
  }

  getLockedCrateCoords() {
    const out = [];
    for (let r = 0; r < this.rows; r++) {
      for (let c = 0; c < this.cols; c++) {
        if (this.grid[r][c]?.type === 'crate') out.push({ r, c, hp: this.grid[r][c].hp });
      }
    }
    return out;
  }

  isDockEmpty() {
    return this.dock.every((t) => t === null);
  }

  hasAnyPlayableTray() {
    return !this.isDockEmpty() || this.holdTray !== null;
  }

  isBoardFull() {
    return this.getEmptyCellCount() === 0 && this.hasAnyPlayableTray();
  }

  isLevelCleared() {
    return this.packsCompleted >= this.config.goal;
  }

  spawnDockBatch(isOpening = false) {
    const emptyCount = this.getEmptyCellCount();
    const boardCounts = this.getBoardFlavorCounts();
    const tightBoard = emptyCount <= 4 && boardCounts.size > 0;

    let anchorFlavor = null;
    if (isOpening) {
      anchorFlavor = this.vipOrders[0]?.drinkId ?? 0;
    } else if (tightBoard) {
      let bestScore = -1;
      for (const [id, cnt] of boardCounts.entries()) {
        const mod = cnt % 6;
        const score = mod === 0 ? 6 : mod;
        if (score > bestScore) {
          bestScore = score;
          anchorFlavor = id;
        }
      }
    }

    for (let i = 0; i < 3; i++) {
      const mercyBias =
        (isOpening && i < 2) ||
        (tightBoard && i === 0) ||
        (emptyCount <= 2 && i < 2);
      this.dock[i] = this._generateTray({
        mercyBias,
        preferredFlavor: mercyBias ? anchorFlavor : null,
        boardCounts,
        isOpening,
      });
    }
  }

  refreshDock() {
    const boardCounts = this.getBoardFlavorCounts();
    let bestFlavor = this.vipOrders[0]?.drinkId ?? 0;
    let bestCount = -1;
    for (const [id, cnt] of boardCounts.entries()) {
      if (cnt > bestCount) {
        bestCount = cnt;
        bestFlavor = id;
      }
    }
    for (let i = 0; i < 3; i++) {
      if (this.dock[i] !== null) {
        this.dock[i] = this._generateTray({
          mercyBias: true,
          preferredFlavor: i === 0 ? bestFlavor : null,
          boardCounts,
          isOpening: false,
        });
      }
    }
  }

  _generateTray({ mercyBias, preferredFlavor, boardCounts, isOpening }) {
    const { flavorCount, maxColorsPerTray, minCups, maxCups } = this.config;

    let totalCups = minCups + Math.floor(Math.random() * (maxCups - minCups + 1));
    if (mercyBias) {
      totalCups = Math.min(4, Math.max(2, totalCups));
    }
    if (isOpening) {
      totalCups = 3 + Math.floor(Math.random() * 2);
    }

    let distinctCount = 1;
    const roll = Math.random();
    if (mercyBias) {
      distinctCount = roll < 0.58 ? 1 : 2;
    } else if (maxColorsPerTray <= 2) {
      distinctCount = roll < 0.36 ? 1 : 2;
    } else {
      if (roll < 0.24) distinctCount = 1;
      else if (roll < 0.72) distinctCount = 2;
      else distinctCount = 3;
    }
    distinctCount = Math.min(distinctCount, totalCups, flavorCount);

    const pool = [];
    for (let id = 0; id < flavorCount; id++) {
      let weight = 3;
      if (this.vipOrders.some((o) => o.drinkId === id)) weight += 2;
      if (mercyBias && (boardCounts.get(id) || 0) > 0) weight += 5;
      if (preferredFlavor === id) weight += 8;
      for (let w = 0; w < weight; w++) pool.push(id);
    }

    const chosenFlavors = [];
    if (preferredFlavor !== null && preferredFlavor < flavorCount) {
      chosenFlavors.push(preferredFlavor);
    }
    let guard = 0;
    while (chosenFlavors.length < distinctCount && guard < 60) {
      guard++;
      const pick = pool[Math.floor(Math.random() * pool.length)];
      if (!chosenFlavors.includes(pick)) chosenFlavors.push(pick);
    }

    const cups = [...chosenFlavors];
    while (cups.length < totalCups) {
      const f = chosenFlavors[Math.floor(Math.random() * chosenFlavors.length)];
      cups.push(f);
    }

    return {
      id: this.nextTrayId++,
      cups: sortCups(cups),
    };
  }

  canPlaceAt(r, c) {
    return r >= 0 && r < this.rows && c >= 0 && c < this.cols && this.grid[r][c] === null;
  }

  /**
   * Place a tray from dock slot (0..2) OR Hold Slot ('hold') onto empty board cell (r, c).
   */
  placeTrayFromSource(source, r, c) {
    if (!this.canPlaceAt(r, c)) return null;
    let srcTray = null;
    if (source === 'hold') {
      if (!this.holdUnlocked || !this.holdTray) return null;
      srcTray = this.holdTray;
      this.holdTray = null;
    } else {
      srcTray = this.dock[source];
      if (!srcTray) return null;
      this.dock[source] = null;
    }
    const placed = {
      type: 'tray',
      id: srcTray.id,
      cups: sortCups(srcTray.cups),
    };
    this.grid[r][c] = placed;
    this.movesCount++;
    return placed;
  }

  placeFromDock(dockIndex, r, c) {
    return this.placeTrayFromSource(dockIndex, r, c);
  }

  /**
   * Stash a dock tray into the Hold Slot (or swap with the currently held tray!).
   */
  stashDockToHold(dockIndex) {
    if (!this.holdUnlocked) return false;
    const dockTray = this.dock[dockIndex];
    if (!dockTray) return false;
    const prevHeld = this.holdTray;
    this.holdTray = dockTray;
    this.dock[dockIndex] = prevHeld; // null if empty, or swaps smoothly!
    return true;
  }

  findMatchingNeighbors(r, c, candidateCups) {
    if (!candidateCups || candidateCups.length === 0) return [];
    const set = new Set(candidateCups);
    const matches = [];
    for (const [dr, dc] of ORTHO_DIRS) {
      const nr = r + dr;
      const nc = c + dc;
      if (nr < 0 || nr >= this.rows || nc < 0 || nc >= this.cols) continue;
      const cell = this.grid[nr][nc];
      if (cell && cell.type === 'tray' && cell.cups.some((d) => set.has(d))) {
        matches.push({ r: nr, c: nc });
      }
    }
    return matches;
  }

  /**
   * Non-mutating live hover forecast:
   * Simulates placing `candidateCups` at (r, c) on a cloned board to compute:
   * - `arcs`: initial directional cup transfers involving (r, c) so the UI draws curved arrows
   * - `willPackCells`: any cells that will complete a 6-pack in this cascade (draws pulsing 6/6 star!)
   * - `matchingNeighbors`: adjacent trays sharing any flavor
   */
  previewPlacement(r, c, candidateCups) {
    const matchingNeighbors = this.findMatchingNeighbors(r, c, candidateCups);
    if (!this.canPlaceAt(r, c) || !candidateCups || candidateCups.length === 0 || matchingNeighbors.length === 0) {
      return { matchingNeighbors, arcs: [], willPackCells: [] };
    }

    // Lightweight deep clone of board
    const simGrid = this.grid.map((row) =>
      row.map((cell) => {
        if (!cell) return null;
        if (cell.type === 'crate') return { type: 'crate', hp: cell.hp };
        return { type: 'tray', id: cell.id, cups: [...cell.cups] };
      })
    );
    const virtualId = 999999;
    simGrid[r][c] = { type: 'tray', id: virtualId, cups: sortCups(candidateCups) };

    const recent = new Set([virtualId]);
    const arcs = [];
    const willPackMap = new Map();

    for (let step = 0; step < 12; step++) {
      // Check packs
      let packedAny = false;
      for (let rr = 0; rr < this.rows; rr++) {
        for (let cc = 0; cc < this.cols; cc++) {
          const cell = simGrid[rr][cc];
          if (cell && cell.type === 'tray' && isPackComplete(cell.cups)) {
            willPackMap.set(`${rr},${cc}`, { r: rr, c: cc, drinkId: cell.cups[0] });
            simGrid[rr][cc] = null;
            packedAny = true;
          }
        }
      }
      if (packedAny) continue;

      const tr = findBestTransferOnGrid(simGrid, this.rows, this.cols, recent, this.vipOrders);
      if (!tr) break;

      // Record arcs for visual preview (up to 4 clearest transfer arrows)
      if (arcs.length < 4) {
        const dup = arcs.some(
          (a) => a.fromR === tr.fromR && a.fromC === tr.fromC && a.toR === tr.toR && a.toC === tr.toC && a.drinkId === tr.drinkId
        );
        if (!dup) {
          arcs.push({
            fromR: tr.fromR,
            fromC: tr.fromC,
            toR: tr.toR,
            toC: tr.toC,
            drinkId: tr.drinkId,
            count: tr.count,
          });
        }
      }

      // Apply simulated transfer
      const src = simGrid[tr.fromR][tr.fromC];
      const dst = simGrid[tr.toR][tr.toC];
      let rem = tr.count;
      const nextSrc = [];
      for (let i = src.cups.length - 1; i >= 0; i--) {
        if (src.cups[i] === tr.drinkId && rem > 0) rem--;
        else nextSrc.unshift(src.cups[i]);
      }
      for (let i = 0; i < tr.count; i++) dst.cups.push(tr.drinkId);
      dst.cups = sortCups(dst.cups);
      src.cups = sortCups(nextSrc);
      if (src.cups.length === 0) simGrid[tr.fromR][tr.fromC] = null;
      recent.add(dst.id);
    }

    return {
      matchingNeighbors,
      arcs,
      willPackCells: [...willPackMap.values()],
    };
  }

  findCompletedPacks() {
    const out = [];
    for (let r = 0; r < this.rows; r++) {
      for (let c = 0; c < this.cols; c++) {
        const cell = this.grid[r][c];
        if (cell && cell.type === 'tray' && isPackComplete(cell.cups)) {
          out.push({ r, c, tray: cell, drinkId: cell.cups[0] });
        }
      }
    }
    return out;
  }

  /**
   * Execute packing a completed tray (or quick-packing any tray via power-up).
   * Handles VIP 2x, Rush 3x (+free power-up flag), Golden Coaster 2x (+8-way crate blast),
   * and Happy Hour Fever 2x (+Golden Star random crate crack!).
   */
  executePack(r, c, combo = 1, isQuickPack = false) {
    const cell = this.grid[r][c];
    if (!cell || cell.type !== 'tray') return null;

    const drinkId = isQuickPack ? getDominantFlavor(cell.cups) : cell.cups[0];
    this.grid[r][c] = null;
    this.packsCompleted++;
    this.totalPacksRun++;
    if (combo > this.bestComboRun) this.bestComboRun = combo;

    const vipIdx = this.vipOrders.findIndex((o) => o.drinkId === drinkId);
    const isVip = vipIdx !== -1;
    const matchedOrder = isVip ? this.vipOrders[vipIdx] : null;
    const isRush = Boolean(matchedOrder?.isRush);
    const isGolden = this.isGoldenCell(r, c);
    const inFever = this.isFeverActive();

    const baseScore = isQuickPack ? 120 : 150;
    const comboMult = 1 + (combo - 1) * 0.5;
    const orderMult = isRush ? 3 : isVip ? 2 : 1;
    const goldenMult = isGolden ? 2 : 1;
    const feverMult = inFever ? 2 : 1;
    const scoreGain = Math.round(baseScore * comboMult * orderMult * goldenMult * feverMult);
    this.score += scoreGain;

    let fulfilledOrderId = null;
    if (isVip) {
      fulfilledOrderId = matchedOrder.id;
      const otherIds = new Set(this.vipOrders.map((o) => o.drinkId));
      const nextDrink = this._pickFreshVipDrink(otherIds);
      const hasOtherRush = this.vipOrders.some((o, idx) => idx !== vipIdx && o.isRush);
      const spawnRush = Boolean(this.config.allowRush && !hasOtherRush && Math.random() < 0.42);
      this.vipOrders[vipIdx] = {
        id: this._nextOrderId++,
        drinkId: nextDrink,
        isRush: spawnRush,
        movesLeft: spawnRush ? 5 : null,
      };
      this._ordersSpawnedLevel++;
    }

    // Charge Fever gauge (if not already in Fever)
    const feverTriggered = this.addFever(isVip || combo >= 2 ? 36 : 24);

    // Crack locked crates: 8-way blast on Golden Coaster, 4-way orthogonal normally!
    const dirs = isGolden ? EIGHT_DIRS : ORTHO_DIRS;
    const crackedCrates = [];
    for (const [dr, dc] of dirs) {
      const nr = r + dr;
      const nc = c + dc;
      if (nr < 0 || nr >= this.rows || nc < 0 || nc >= this.cols) continue;
      const neighbor = this.grid[nr][nc];
      if (neighbor && neighbor.type === 'crate') {
        neighbor.hp -= 1;
        const destroyed = neighbor.hp <= 0;
        if (destroyed) {
          this.grid[nr][nc] = null;
          this.score += 50;
        }
        crackedCrates.push({ r: nr, c: nc, destroyed, remainingHp: Math.max(0, neighbor.hp) });
      }
    }

    // During Happy Hour Fever, launch a bonus Golden Star to crack 1 random remaining crate on the board!
    let feverStarHit = null;
    if (inFever) {
      const remainingCrates = this.getLockedCrateCoords();
      if (remainingCrates.length > 0) {
        const pick = remainingCrates[Math.floor(Math.random() * remainingCrates.length)];
        const target = this.grid[pick.r][pick.c];
        target.hp -= 1;
        const destroyed = target.hp <= 0;
        if (destroyed) {
          this.grid[pick.r][pick.c] = null;
          this.score += 50;
        }
        feverStarHit = { r: pick.r, c: pick.c, destroyed, remainingHp: Math.max(0, target.hp) };
      } else {
        this.score += 80;
        feverStarHit = { bonusTip: 80 };
      }
    }

    return {
      r,
      c,
      trayId: cell.id,
      drinkId,
      cupsSnapshot: [...cell.cups],
      combo,
      isVip,
      isRush,
      isGolden,
      inFever,
      feverTriggered,
      feverStarHit,
      vipIdx,
      fulfilledOrderId,
      scoreGain,
      crackedCrates,
    };
  }

  findBestTransfer(recentTrayIds = new Set()) {
    return findBestTransferOnGrid(this.grid, this.rows, this.cols, recentTrayIds, this.vipOrders);
  }

  executeTransfer(step) {
    const src = this.grid[step.fromR][step.fromC];
    const dst = this.grid[step.toR][step.toC];
    if (!src || !dst || src.type !== 'tray' || dst.type !== 'tray') return null;

    const fromSlots = [];
    const remainingSrc = [];
    let taken = 0;

    for (let i = src.cups.length - 1; i >= 0; i--) {
      if (src.cups[i] === step.drinkId && taken < step.count) {
        fromSlots.push(i);
        taken++;
      } else {
        remainingSrc.unshift(src.cups[i]);
      }
    }
    fromSlots.reverse();

    const startDstLen = dst.cups.length;
    const toSlots = [];
    for (let i = 0; i < taken; i++) {
      toSlots.push(startDstLen + i);
      dst.cups.push(step.drinkId);
    }

    src.cups = sortCups(remainingSrc);
    let srcEmptied = false;
    if (src.cups.length === 0) {
      this.grid[step.fromR][step.fromC] = null;
      srcEmptied = true;
    }

    const feverTriggered = this.addFever(8);

    return {
      ...step,
      fromSlots,
      toSlots,
      srcEmptied,
      feverTriggered,
      dstWillPack: isPackComplete(dst.cups),
    };
  }

  normalizeTrayAt(r, c) {
    const cell = this.grid[r]?.[c];
    if (cell && cell.type === 'tray') {
      cell.cups = sortCups(cell.cups);
    }
  }

  /**
   * Conveyor Belt Row shift: rotates all cells in `conveyorRow` right by 1 column (circular wrap).
   * Returns list of moved trays for smooth sliding animation, or null if belt inactive / empty.
   */
  shiftConveyorRow() {
    if (this.conveyorRow === null || this.conveyorRow < 0 || this.conveyorRow >= this.rows) {
      return null;
    }
    const r = this.conveyorRow;
    const row = this.grid[r];
    const hasTray = row.some((cell) => cell && cell.type === 'tray');
    if (!hasTray) return null;

    const moves = [];
    const nextRow = Array(this.cols).fill(null);
    for (let c = 0; c < this.cols; c++) {
      const cell = row[c];
      const nextC = (c + 1) % this.cols;
      nextRow[nextC] = cell;
      if (cell && cell.type === 'tray') {
        moves.push({
          row: r,
          fromC: c,
          toC: nextC,
          wrapped: c === this.cols - 1,
          trayId: cell.id,
          cups: [...cell.cups],
        });
      }
    }
    this.grid[r] = nextRow;
    return moves;
  }

  swapCells(r1, c1, r2, c2) {
    const a = this.grid[r1]?.[c1];
    const b = this.grid[r2]?.[c2];
    if (!a || !b || a.type !== 'tray' || b.type !== 'tray') return false;
    if (r1 === r2 && c1 === c2) return false;
    this.grid[r1][c1] = b;
    this.grid[r2][c2] = a;
    return true;
  }

  reviveClearBoard(maxClear = 4) {
    const trays = [];
    for (let r = 0; r < this.rows; r++) {
      for (let c = 0; c < this.cols; c++) {
        const cell = this.grid[r][c];
        if (cell && cell.type === 'tray') {
          trays.push({
            r,
            c,
            cupsCount: cell.cups.length,
            distinct: countFlavors(cell.cups).size,
            drinkId: getDominantFlavor(cell.cups),
          });
        }
      }
    }
    trays.sort((a, b) => {
      if (b.distinct !== a.distinct) return b.distinct - a.distinct;
      return a.cupsCount - b.cupsCount;
    });
    const cleared = trays.slice(0, maxClear);
    for (const item of cleared) {
      this.grid[item.r][item.c] = null;
    }
    return cleared;
  }
}
