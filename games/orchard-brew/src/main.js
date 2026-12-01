/**
 * Orchard Brew (果园茶铺) — Main Game Controller v2
 * -------------------------------------------------
 * Integrates:
 * - Live Placement Preview Arcs + 6/6 Pack Shimmer
 * - Happy Hour / Fever Gauge (3 moves 2x score + Golden Star crate-breaker)
 * - 5-Step Rush VIP Orders (3x score + free +1 power-up charge)
 * - Hold Slot (unlockable tray stash/swap), Golden Coasters (8-way blast) & Conveyor Belt Row (Lv 6+)
 */

import { PlatformSDK } from '../../../packages/platform-sdk/src/index.js';
import { DRINKS, drawCup, getDrinkName, getDrinkShortName } from './drinks.js';
import { BrewAudio } from './audio.js';
import { BrewEngine, getLevelConfig, getUnlockedDrinkAtLevel } from './engine.js';
import { BrewEffects } from './effects.js';
import { BrewRenderer, STAGE_W } from './renderer.js';

const STORAGE_BEST_KEY = 'orchard_brew_best_v1';
const STORAGE_RANK_KEY = 'orchard_brew_top10_v1';
const STORAGE_PREF_KEY = 'orchard_brew_prefs_v1';
const STORAGE_LANG_KEY = 'orchard_brew_lang_v1';

const I18N = {
  zh: {
    brandTitle: '果园茶铺',
    brandSub: 'ORCHARD BREW · 鲜果打包排序',
    score: '营业额',
    best: '最高分',
    time: '用时',
    stageGoal: '本关目标',
    leaderboardBtn: '★ 排行榜',
    teaMenu: '果茶图鉴',
    howToPlay: '茶铺秘籍',
    tip1: '悬停空位可预览飞杯箭弧与“满6打包”提示，右侧暂存台可暂存托盘',
    tip2: '凑满 6 杯自动出餐：加急单得 3 倍分+送道具，黄金杯垫 8 格破箱',
    tip3: '攒满爆单狂欢槽享 3 步 2 倍分+金星破箱；第 6 关解锁回转传送带',
    pRefreshTitle: '换一批',
    pRefreshDesc: '重刷底部 3 只托盘',
    pRefreshShort: '换一批',
    pPackTitle: '极速打包',
    pPackDesc: '任选一格直接打包',
    pPackShort: '极速打包',
    pSwapTitle: '托盘互换',
    pSwapDesc: '互换两格引发连锁',
    pSwapShort: '互换',
    shareGame: '分享好友',
    shareBadge: '+1 复活',
    shareReady: '已存 1 次',
    pause: '暂停',
    pausedTitle: '已暂停',
    resume: '▶ 继续营业',
    restartRun: '↻ 重新开始',
    reset: '重开',
    bgm: '音乐',
    sfx: '音效',
    langShort: '语言',
    cancel: '取消',
    newBest: '刷新最高纪录!',
    counterFull: '吧台爆满啦!',
    useExtra: '使用复活机会 · 清走 4 盒',
    shareRevive: '分享好友 · 免费复活',
    watchAdRevive: '看广告复活 · 清走 4 盒',
    viewRank: '查看排行榜',
    playAgain: '再来一局',
    stageClearBadge: '营业达标!',
    totalScore: '当前营业额',
    nextGoal: '下关目标',
    newDrinkTag: '解锁新品果茶!',
    rankTitle: '果园茶铺排行榜',
    rankSub: '按营业额排名 · 同分时用时更短者优先',
    lvCol: '关卡',
    dateCol: '日期',
    close: '关闭',
    emptyRank: '暂无记录，完成第一局即可上榜！',
    quickPackPrompt: '点击棋盘上任意托盘直接打包收走',
    swapPrompt1: '请点击棋盘上第 1 只想要互换的托盘',
    swapPrompt2: '请再点击第 2 只托盘完成互换',
    needTrayToast: '棋盘上还没有可以打包的托盘哦',
    needTwoTraysToast: '棋盘上至少需要 2 只托盘才能互换',
    refreshedToast: '已换上一批新鲜果茶托盘!',
    holdUnlockedToast: '📥 备餐暂存台已解锁！拖入托盘即可暂存或互换',
    holdStashedToast: '已存入右侧暂存台!',
    shareSuccessToast: '分享成功！获得 1 次免费复活机会',
    reviveDoneToast: '清走 4 盒托盘，继续营业！',
    adUnavailableToast: '广告暂未就绪，请稍后再试',
    feverStartPopup: '🔥 爆单狂欢! 3步2倍',
    rushPopup: (pts) => `⚡加急3倍! +${pts}`,
    rushBonusPopup: '🎁 加急奖励 +1道具!',
    goldenPopup: '★ 黄金位 2倍!',
    feverTipPopup: '★ 狂欢小费 +80',
    levelText: (lv) => `第 ${lv} 关`,
    mobileLevelText: (lv) => `第${lv}关`,
    boardSpec: (r, c) => `${c}×${r} 吧台`,
    packsUnit: (n) => `${n} 盒`,
    levelClearTitle: (lv) => `第 ${lv} 关通关!`,
    enterLevelBtn: (lv) => `进入第 ${lv} 关 ▶`,
    nextDiffTitle: (lv, cfg) => `第 ${lv} 关 · ${cfg.cols}×${cfg.rows} 吧台 · ${cfg.flavorCount} 种果茶`,
    nextDiffDesc: (cfg) => {
      const tags = [];
      if (cfg.conveyorRow !== null) tags.push('含回转传送带');
      if (cfg.goldenCells.length > 0) tags.push(`${cfg.goldenCells.length} 黄金杯垫`);
      if (cfg.crates.length > 0) tags.push(`${cfg.crates.length} 锁住木箱`);
      tags.push('道具与复活已刷新');
      return tags.join(' · ');
    },
    pauseSub: (t) => `用时 ${t} · 进度已安全保留`,
    bgmState: (on) => (on ? '♪ 音乐 开' : '♪ 音乐 关'),
    sfxState: (on) => (on ? '🔊 音效 开' : '🔇 音效 关'),
    rankSaved: (r) => `第 ${r} 名 · 已写入前十榜单!`,
    vipPopup: (pts) => `VIP 2倍! +${pts}`,
    comboPopup: (c) => `${c}连打包!`,
    unlockCratePopup: '木箱解锁!',
    iceCrackPopup: '破冰!',
    unlockLvTag: (lv) => `第${lv}关解锁`,
    unlockedTag: '已上架',
    adBadgeText: '▶ 广告',
  },
  en: {
    brandTitle: 'ORCHARD BREW',
    brandSub: 'COZY FRUIT-TEA SORT PUZZLE',
    score: 'Score',
    best: 'Best',
    time: 'Time',
    stageGoal: 'Stage Goal',
    leaderboardBtn: '★ Leaderboard',
    teaMenu: 'Tea Menu',
    howToPlay: 'How to Play',
    tip1: 'Hover open coasters for live merge arcs & 6/6 alerts; use Hold slot to stash a tray',
    tip2: 'Pack 6 to serve: 5-step Rush pays 3× + free booster; Gold coaster blasts 8 crates',
    tip3: 'Fill Happy Hour for 3 moves of 2× score + star blast; Lv.6 unlocks Conveyor Belt',
    pRefreshTitle: 'Refresh Dock',
    pRefreshDesc: 'Deal 3 fresh trays',
    pRefreshShort: 'Refresh',
    pPackTitle: 'Quick Pack',
    pPackDesc: 'Pack & clear any 1 tray',
    pPackShort: 'Pack 1',
    pSwapTitle: 'Swap Trays',
    pSwapDesc: 'Swap 2 trays for combos',
    pSwapShort: 'Swap',
    shareGame: 'Share Game',
    shareBadge: '+1 CHANCE',
    shareReady: '1 READY',
    pause: 'Pause',
    pausedTitle: 'PAUSED',
    resume: '▶ Resume',
    restartRun: '↻ Restart Run',
    reset: 'Reset',
    bgm: 'BGM',
    sfx: 'SFX',
    langShort: 'Lang',
    cancel: 'Cancel',
    newBest: 'New High Score!',
    counterFull: 'Counter Full!',
    useExtra: 'Use Extra Chance · Clear 4',
    shareRevive: 'Share · Free 2nd Chance',
    watchAdRevive: 'Watch Ad · Clear 4 Trays',
    viewRank: 'View Leaderboard',
    playAgain: 'Play Again',
    stageClearBadge: 'STAGE CLEAR!',
    totalScore: 'Total Score',
    nextGoal: 'Next Goal',
    newDrinkTag: 'New Drink Unlocked!',
    rankTitle: 'Orchard Brew Top 10',
    rankSub: 'Sorted by Score · Faster time wins ties',
    lvCol: 'Lv',
    dateCol: 'Date',
    close: 'Close',
    emptyRank: 'No records yet — finish a run to claim #1!',
    quickPackPrompt: 'Tap any board tray to pack & clear it',
    swapPrompt1: 'Tap the 1st board tray to swap',
    swapPrompt2: 'Tap a 2nd board tray to swap places',
    needTrayToast: 'No trays on the counter to pack yet',
    needTwoTraysToast: 'Place at least 2 trays to swap',
    refreshedToast: 'Fresh batch of trays served!',
    holdUnlockedToast: '📥 Hold Slot unlocked! Drag any dock tray here to stash or swap',
    holdStashedToast: 'Tray stashed in Hold Slot!',
    shareSuccessToast: 'Thanks for sharing! +1 Free Revive saved',
    reviveDoneToast: 'Cleared 4 trays — back in business!',
    adUnavailableToast: 'Ad unavailable right now, try again shortly',
    feverStartPopup: '🔥 HAPPY HOUR! 3× 2X',
    rushPopup: (pts) => `⚡RUSH 3×! +${pts}`,
    rushBonusPopup: '🎁 RUSH BONUS +1 BOOSTER!',
    goldenPopup: '★ GOLD COASTER 2×!',
    feverTipPopup: '★ FEVER TIP +80',
    levelText: (lv) => `LEVEL ${lv}`,
    mobileLevelText: (lv) => `LV.${lv}`,
    boardSpec: (r, c) => `${c}×${r} Bar`,
    packsUnit: (n) => `${n} Packs`,
    levelClearTitle: (lv) => `Level ${lv} Cleared!`,
    enterLevelBtn: (lv) => `Enter Level ${lv} ▶`,
    nextDiffTitle: (lv, cfg) => `Level ${lv} · ${cfg.cols}×${cfg.rows} Bar · ${cfg.flavorCount} Flavors`,
    nextDiffDesc: (cfg) => {
      const tags = [];
      if (cfg.conveyorRow !== null) tags.push('Conveyor Row');
      if (cfg.goldenCells.length > 0) tags.push(`${cfg.goldenCells.length} Gold Coasters`);
      if (cfg.crates.length > 0) tags.push(`${cfg.crates.length} Crates`);
      tags.push('Power-Ups Refilled');
      return tags.join(' · ');
    },
    pauseSub: (t) => `Time ${t} · Progress safely paused`,
    bgmState: (on) => (on ? '♪ BGM On' : '♪ BGM Off'),
    sfxState: (on) => (on ? '🔊 SFX On' : '🔇 SFX Off'),
    rankSaved: (r) => `Rank #${r} · Saved to Top 10!`,
    vipPopup: (pts) => `VIP 2×! +${pts}`,
    comboPopup: (c) => `${c}× COMBO!`,
    unlockCratePopup: 'UNLOCKED!',
    iceCrackPopup: 'CRACK!',
    unlockLvTag: (lv) => `Lv.${lv}`,
    unlockedTag: 'Unlocked',
    adBadgeText: '▶ AD',
  },
};

function detectInitialLang() {
  try {
    const saved = localStorage.getItem(STORAGE_LANG_KEY);
    if (saved === 'zh' || saved === 'en') return saved;
  } catch {}
  if (typeof window !== 'undefined' && (window.__DEFAULT_LANG__ === 'en' || window.__DEFAULT_LANG__ === 'zh')) {
    return window.__DEFAULT_LANG__;
  }
  const nav = (typeof navigator !== 'undefined' && navigator.language) || 'zh';
  return nav.toLowerCase().startsWith('zh') ? 'zh' : 'en';
}

function formatTime(totalSec) {
  const sec = Math.max(0, Math.floor(totalSec));
  return `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}`;
}

function formatShortDate(ts) {
  const d = new Date(ts);
  return `${String(d.getMonth() + 1).padStart(2, '0')}/${String(d.getDate()).padStart(2, '0')}`;
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

const els = {
  canvas: document.getElementById('gameCanvas'),
  brandTitle: document.getElementById('brandTitle'),
  brandSub: document.getElementById('brandSub'),
  levelBadge: document.getElementById('levelBadge'),
  boardSpecBadge: document.getElementById('boardSpecBadge'),
  scoreValue: document.getElementById('scoreValue'),
  bestValue: document.getElementById('bestValue'),
  timeValue: document.getElementById('timeValue'),
  stageProgressText: document.getElementById('stageProgressText'),
  stageProgressFill: document.getElementById('stageProgressFill'),
  bestComboPill: document.getElementById('bestComboPill'),
  menuCount: document.getElementById('menuCount'),
  teaMenuGrid: document.getElementById('teaMenuGrid'),
  mobileLevelBadge: document.getElementById('mobileLevelBadge'),
  mobileTime: document.getElementById('mobileTime'),
  mobileScore: document.getElementById('mobileScore'),
  mobileBest: document.getElementById('mobileBest'),
  mobileStageBar: document.getElementById('mobileStageBar'),
  mobileRankBtn: document.getElementById('mobileRankBtn'),
  mobilePauseBtn: document.getElementById('mobilePauseBtn'),
  mobileMusicBtn: document.getElementById('mobileMusicBtn'),
  mobileLangBtn: document.getElementById('mobileLangBtn'),
  mobileRestartBtn: document.getElementById('mobileRestartBtn'),
  btnRefresh: document.getElementById('btnRefresh'),
  btnQuickPack: document.getElementById('btnQuickPack'),
  btnSwap: document.getElementById('btnSwap'),
  badgeRefresh: document.getElementById('badgeRefresh'),
  badgeQuickPack: document.getElementById('badgeQuickPack'),
  badgeSwap: document.getElementById('badgeSwap'),
  mBtnRefresh: document.getElementById('mBtnRefresh'),
  mBtnQuickPack: document.getElementById('mBtnQuickPack'),
  mBtnSwap: document.getElementById('mBtnSwap'),
  mBadgeRefresh: document.getElementById('mBadgeRefresh'),
  mBadgeQuickPack: document.getElementById('mBadgeQuickPack'),
  mBadgeSwap: document.getElementById('mBadgeSwap'),
  powerBanner: document.getElementById('powerBanner'),
  powerBannerText: document.getElementById('powerBannerText'),
  powerCancelBtn: document.getElementById('powerCancelBtn'),
  rankBtn: document.getElementById('rankBtn'),
  shareBtn: document.getElementById('shareBtn'),
  shareBtnBadge: document.getElementById('shareBtnBadge'),
  pauseBtn: document.getElementById('pauseBtn'),
  restartBtn: document.getElementById('restartBtn'),
  musicBtn: document.getElementById('musicBtn'),
  muteBtn: document.getElementById('muteBtn'),
  langBtn: document.getElementById('langBtn'),
  langToggleText: document.getElementById('langToggleText'),
  pauseOverlay: document.getElementById('pauseOverlay'),
  pauseTimeText: document.getElementById('pauseTimeText'),
  resumeBtn: document.getElementById('resumeBtn'),
  pauseMusicBtn: document.getElementById('pauseMusicBtn'),
  pauseSfxBtn: document.getElementById('pauseSfxBtn'),
  pauseRestartBtn: document.getElementById('pauseRestartBtn'),
  gameOverModal: document.getElementById('gameOverModal'),
  newBestRibbon: document.getElementById('newBestRibbon'),
  finalScore: document.getElementById('finalScore'),
  finalTime: document.getElementById('finalTime'),
  finalBest: document.getElementById('finalBest'),
  finalRankBadge: document.getElementById('finalRankBadge'),
  useExtraChanceBtn: document.getElementById('useExtraChanceBtn'),
  shareReviveBtn: document.getElementById('shareReviveBtn'),
  reviveBtn: document.getElementById('reviveBtn'),
  gameOverRankBtn: document.getElementById('gameOverRankBtn'),
  playAgainBtn: document.getElementById('playAgainBtn'),
  levelClearModal: document.getElementById('levelClearModal'),
  levelClearTitle: document.getElementById('levelClearTitle'),
  lcTotalScore: document.getElementById('lcTotalScore'),
  lcNextGoal: document.getElementById('lcNextGoal'),
  lcUnlockBox: document.getElementById('lcUnlockBox'),
  lcUnlockCanvas: document.getElementById('lcUnlockCanvas'),
  lcUnlockName: document.getElementById('lcUnlockName'),
  lcDiffTitle: document.getElementById('lcDiffTitle'),
  lcDiffDesc: document.getElementById('lcDiffDesc'),
  nextLevelBtn: document.getElementById('nextLevelBtn'),
  rankModal: document.getElementById('rankModal'),
  rankList: document.getElementById('rankList'),
  closeRankBtn: document.getElementById('closeRankBtn'),
  toastBanner: document.getElementById('toastBanner'),
};

let lang = detectInitialLang();
let bestScore = loadBestScore();
let prefs = loadPrefs();

const engine = new BrewEngine();
const renderer = new BrewRenderer(els.canvas);
const effects = new BrewEffects();
const audio = new BrewAudio({
  musicMuted: prefs.musicMuted,
  sfxMuted: prefs.sfxMuted,
});

const appState = {
  busy: false,
  paused: false,
  adPaused: false,
  gameOver: false,
  levelCleared: false,
  elapsedSec: 0,
  reviveUsedThisLevel: false,
  extraChances: 0,
  sharedThisRun: false,
  powerFree: { refresh: 1, quickPack: 1, swap: 1 },
  powerMode: null,
  swapFirstCell: null,
  selectedSource: null, // null | 0 | 1 | 2 | 'hold'
  drag: {
    active: false,
    pointerId: null,
    source: null, // 0 | 1 | 2 | 'hold'
    startX: 0,
    startY: 0,
    x: 0,
    y: 0,
    moved: false,
    isTouch: false,
  },
  hoverCell: null,
  hoverHold: false,
  hiddenBoardCells: new Set(),
  vipPulseTimes: new Map(),
  previewCacheKey: '',
  previewCacheVal: null,
  boardVersion: 0,
  toastTimer: null,
  lastFrameAt: performance.now(),
  clockTime: 0,
};

const sdk = new PlatformSDK({
  onPause: () => {
    appState.adPaused = true;
    audio.setSystemMuted(true);
  },
  onResume: () => {
    appState.adPaused = false;
    audio.setSystemMuted(false);
    appState.lastFrameAt = performance.now();
  },
  onMute: () => audio.setSystemMuted(true),
  onUnmute: () => audio.setSystemMuted(false),
});

function t(key, ...args) {
  const dict = I18N[lang] || I18N.zh;
  const val = dict[key];
  return typeof val === 'function' ? val(...args) : val ?? key;
}

function loadBestScore() {
  try {
    return Number(localStorage.getItem(STORAGE_BEST_KEY)) || 0;
  } catch {
    return 0;
  }
}

function saveBestScore(val) {
  bestScore = Math.max(bestScore, val);
  try {
    localStorage.setItem(STORAGE_BEST_KEY, String(bestScore));
  } catch {}
}

function loadPrefs() {
  try {
    const raw = JSON.parse(localStorage.getItem(STORAGE_PREF_KEY) || '{}');
    return { musicMuted: Boolean(raw.musicMuted), sfxMuted: Boolean(raw.sfxMuted) };
  } catch {
    return { musicMuted: false, sfxMuted: false };
  }
}

function savePrefs() {
  try {
    localStorage.setItem(
      STORAGE_PREF_KEY,
      JSON.stringify({ musicMuted: audio.musicMuted, sfxMuted: audio.sfxMuted })
    );
  } catch {}
}

function loadTop10() {
  try {
    const arr = JSON.parse(localStorage.getItem(STORAGE_RANK_KEY) || '[]');
    return Array.isArray(arr) ? arr : [];
  } catch {
    return [];
  }
}

function saveRunToTop10(score, level, timeSec) {
  if (score <= 0) return -1;
  const list = loadTop10();
  const entry = { score: Math.round(score), level, timeSec: Math.round(timeSec), at: Date.now() };
  list.push(entry);
  list.sort((a, b) => (b.score !== a.score ? b.score - a.score : a.timeSec - b.timeSec));
  const trimmed = list.slice(0, 10);
  try {
    localStorage.setItem(STORAGE_RANK_KEY, JSON.stringify(trimmed));
  } catch {}
  return trimmed.findIndex((item) => item === entry);
}

function showToast(msg) {
  if (!els.toastBanner) return;
  els.toastBanner.textContent = msg;
  els.toastBanner.classList.remove('hidden');
  clearTimeout(appState.toastTimer);
  appState.toastTimer = setTimeout(() => {
    els.toastBanner.classList.add('hidden');
  }, 2200);
}

function bumpBoardVersion() {
  appState.boardVersion++;
  appState.previewCacheKey = '';
}

function grantLowestPowerup() {
  const keys = ['refresh', 'quickPack', 'swap'];
  keys.sort((a, b) => appState.powerFree[a] - appState.powerFree[b]);
  appState.powerFree[keys[0]] += 1;
  syncPowerUI();
}

// ============================================================
// UI Sync
// ============================================================

function applyLanguageUI() {
  document.documentElement.lang = lang === 'zh' ? 'zh-CN' : 'en';
  document.querySelectorAll('[data-i18n]').forEach((el) => {
    const key = el.getAttribute('data-i18n');
    const val = t(key);
    if (typeof val === 'string') el.textContent = val;
  });
  els.brandTitle.textContent = t('brandTitle');
  els.brandSub.textContent = t('brandSub');
  els.langToggleText.textContent = lang === 'zh' ? 'EN' : '中';
  els.mobileLangBtn.textContent = lang === 'zh' ? 'EN' : '中';
  renderTeaMenu();
  syncHUD();
  syncPowerUI();
  syncAudioUI();
  syncPauseUI();
}

function renderTeaMenu() {
  const unlockedCount = engine.config.flavorCount;
  els.menuCount.textContent = `${unlockedCount} / ${DRINKS.length}`;
  els.teaMenuGrid.innerHTML = '';

  DRINKS.forEach((drink, idx) => {
    const unlocked = idx < unlockedCount;
    const item = document.createElement('div');
    item.className = `menu-item${unlocked ? '' : ' locked'}`;

    const cvs = document.createElement('canvas');
    cvs.width = 56;
    cvs.height = 56;
    drawCup(cvs.getContext('2d'), 28, 28, 22, drink.id, { showShadow: false });

    const info = document.createElement('div');
    info.className = 'menu-item-info';

    const name = document.createElement('span');
    name.className = 'menu-item-name';
    name.textContent = lang === 'zh' ? getDrinkName(drink.id, 'zh') : getDrinkShortName(drink.id, 'en');

    const sub = document.createElement('span');
    sub.className = 'menu-item-sub';
    sub.textContent = unlocked ? t('unlockedTag') : t('unlockLvTag', drink.unlockLevel);

    info.appendChild(name);
    info.appendChild(sub);
    item.appendChild(cvs);
    item.appendChild(info);
    els.teaMenuGrid.appendChild(item);
  });
}

function syncHUD(bumpScore = false) {
  const cfg = engine.config;
  const pct = Math.min(100, Math.round((engine.packsCompleted / Math.max(1, cfg.goal)) * 100));

  if (engine.score > bestScore) saveBestScore(engine.score);

  els.levelBadge.textContent = t('levelText', engine.level);
  els.boardSpecBadge.textContent = t('boardSpec', cfg.rows, cfg.cols);
  els.scoreValue.textContent = engine.score.toLocaleString();
  els.bestValue.textContent = bestScore.toLocaleString();
  els.timeValue.textContent = formatTime(appState.elapsedSec);
  els.stageProgressText.textContent = `${Math.min(engine.packsCompleted, cfg.goal)} / ${cfg.goal}`;
  els.stageProgressFill.style.width = `${pct}%`;
  els.bestComboPill.textContent = `${engine.bestComboRun}× MAX`;

  els.mobileLevelBadge.textContent = t('mobileLevelText', engine.level);
  els.mobileTime.textContent = formatTime(appState.elapsedSec);
  els.mobileScore.textContent = engine.score.toLocaleString();
  els.mobileBest.textContent = bestScore.toLocaleString();
  els.mobileStageBar.style.width = `${pct}%`;
  els.shareBtnBadge.textContent = appState.extraChances > 0 ? t('shareReady') : t('shareBadge');

  const themeIdx = ((engine.level - 1) % 4) + 1;
  document.body.setAttribute('data-level-theme', String(themeIdx));

  audio.setFeverMode(engine.isFeverActive());

  if (bumpScore) {
    els.scoreValue.classList.remove('bump');
    void els.scoreValue.offsetWidth;
    els.scoreValue.classList.add('bump');
    setTimeout(() => els.scoreValue.classList.remove('bump'), 170);
  }
}

function syncPowerUI() {
  const adsOk = sdk.isRewardedAdAvailable();
  const updatePower = (btn, mBtn, badge, mBadge, count) => {
    const canUse = count > 0 || adsOk;
    if (btn) btn.disabled = !canUse;
    if (mBtn) mBtn.disabled = !canUse;
    for (const el of [badge, mBadge]) {
      if (!el) continue;
      if (count > 0) {
        el.textContent = String(count);
        el.classList.remove('ad-badge', 'empty-badge');
      } else if (adsOk) {
        el.textContent = t('adBadgeText');
        el.classList.add('ad-badge');
        el.classList.remove('empty-badge');
      } else {
        el.textContent = '0';
        el.classList.remove('ad-badge');
        el.classList.add('empty-badge');
      }
    }
  };
  updatePower(els.btnRefresh, els.mBtnRefresh, els.badgeRefresh, els.mBadgeRefresh, appState.powerFree.refresh);
  updatePower(els.btnQuickPack, els.mBtnQuickPack, els.badgeQuickPack, els.mBadgeQuickPack, appState.powerFree.quickPack);
  updatePower(els.btnSwap, els.mBtnSwap, els.badgeSwap, els.mBadgeSwap, appState.powerFree.swap);

  els.btnQuickPack.classList.toggle('active', appState.powerMode === 'quickPack');
  els.mBtnQuickPack.classList.toggle('active', appState.powerMode === 'quickPack');
  els.btnSwap.classList.toggle('active', appState.powerMode === 'swap');
  els.mBtnSwap.classList.toggle('active', appState.powerMode === 'swap');

  if (appState.powerMode === 'quickPack') {
    els.powerBannerText.textContent = t('quickPackPrompt');
    els.powerBanner.classList.remove('hidden');
  } else if (appState.powerMode === 'swap') {
    els.powerBannerText.textContent = appState.swapFirstCell ? t('swapPrompt2') : t('swapPrompt1');
    els.powerBanner.classList.remove('hidden');
  } else {
    els.powerBanner.classList.add('hidden');
  }
}

function syncAudioUI() {
  els.musicBtn.classList.toggle('muted', audio.musicMuted);
  els.mobileMusicBtn.classList.toggle('muted', audio.musicMuted);
  els.muteBtn.classList.toggle('muted', audio.sfxMuted);
  els.pauseMusicBtn.textContent = t('bgmState', !audio.musicMuted);
  els.pauseSfxBtn.textContent = t('sfxState', !audio.sfxMuted);
}

function syncPauseUI() {
  els.pauseTimeText.textContent = t('pauseSub', formatTime(appState.elapsedSec));
  els.pauseOverlay.classList.toggle('hidden', !appState.paused);
}

function renderRankList() {
  const list = loadTop10();
  els.rankList.innerHTML = '';
  if (list.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'rank-empty';
    empty.textContent = t('emptyRank');
    els.rankList.appendChild(empty);
    return;
  }
  list.forEach((rec, i) => {
    const row = document.createElement('div');
    row.className = `rank-row${i < 3 ? ' is-top' : ''}`;
    const medal = i === 0 ? '🥇' : i === 1 ? '🥈' : i === 2 ? '🥉' : `${i + 1}`;
    row.innerHTML = `
      <span>${medal}</span>
      <span>${rec.score.toLocaleString()}</span>
      <span>L${rec.level}</span>
      <span>${formatTime(rec.timeSec)}</span>
      <span>${formatShortDate(rec.at)}</span>
    `;
    els.rankList.appendChild(row);
  });
}

// ============================================================
// Core Resolution Loop (Transfers, Packing, Fever, Rush & Conveyor Belt!)
// ============================================================

async function runChainPasses(recentIds, fulfilledOrderIds, shared) {
  let guard = 0;
  while (guard < 48) {
    guard++;

    const completed = engine.findCompletedPacks();
    if (completed.length > 0) {
      for (const pack of completed) {
        shared.comboCount++;
        const info = await performPackAnimation(pack.r, pack.c, shared.comboCount, false);
        if (info?.fulfilledOrderId) fulfilledOrderIds.add(info.fulfilledOrderId);
        if (info?.feverTriggered) {
          shared.feverJustStarted = true;
          celebrateFeverStart();
        }
      }
      continue;
    }

    const step = engine.findBestTransfer(recentIds);
    if (!step) break;

    const result = engine.executeTransfer(step);
    if (!result) break;
    bumpBoardVersion();

    if (result.feverTriggered) {
      shared.feverJustStarted = true;
      celebrateFeverStart();
    }

    recentIds.add(result.dstId);
    const cupAnims = result.fromSlots.map((fromSlot, i) => {
      const toSlot = result.toSlots[i];
      const fromPos = renderer.getBoardSlotPosition(result.fromR, result.fromC, fromSlot, engine.rows, engine.cols);
      const toPos = renderer.getBoardSlotPosition(result.toR, result.toC, toSlot, engine.rows, engine.cols);
      return {
        drinkId: result.drinkId,
        fromX: fromPos.x,
        fromY: fromPos.y,
        toX: toPos.x,
        toY: toPos.y,
        toR: result.toR,
        toC: result.toC,
        toSlot,
        r: fromPos.r,
      };
    });

    await effects.animateCupTransfer({
      cups: cupAnims,
      onLandEach: () => {
        audio.playCupFly(shared.flySoundStep++);
        effects.triggerCellBounce(result.toR, result.toC);
      },
    });

    engine.normalizeTrayAt(result.toR, result.toC);
    await sleep(40);
  }
}

function celebrateFeverStart() {
  audio.playFeverStart();
  audio.setFeverMode(true);
  effects.triggerShake(6, 0.25);
  effects.spawnPackCelebration(STAGE_W / 2, 260, 1, true);
  effects.spawnPopup(STAGE_W / 2, 235, t('feverStartPopup'), '#D95B07', 23);
  sdk.happytime();
}

async function resolveBoardTurn(initialRecentIds = [], isNormalPlacement = false) {
  appState.busy = true;
  const wasInFeverBeforeMove = engine.isFeverActive();
  const recentIds = new Set(initialRecentIds);
  const fulfilledOrderIds = new Set();
  const shared = { comboCount: 0, flySoundStep: 0, feverJustStarted: false };

  try {
    // 1. Resolve immediate placement chains
    await runChainPasses(recentIds, fulfilledOrderIds, shared);

    // 2. Conveyor Belt Row Shift (Lv 6+, only on normal placement if level not yet cleared)
    if (isNormalPlacement && !engine.isLevelCleared() && engine.conveyorRow !== null) {
      const moves = engine.shiftConveyorRow();
      if (moves && moves.length > 0) {
        bumpBoardVersion();
        const r = engine.conveyorRow;
        for (let c = 0; c < engine.cols; c++) {
          appState.hiddenBoardCells.add(`${r},${c}`);
        }
        const slideItems = moves.map((m) => ({
          fromRect: renderer.getBoardCellRect(m.row, m.fromC, engine.rows, engine.cols),
          toRect: renderer.getBoardCellRect(m.row, m.toC, engine.rows, engine.cols),
          wrapped: m.wrapped,
          cups: m.cups,
        }));
        audio.playConveyorSlide();
        await effects.animateConveyorShift(slideItems);
        appState.hiddenBoardCells.clear();

        // Re-run chain resolver in case shifted trays now touch matching neighbors!
        const shiftedIds = moves.map((m) => m.trayId);
        shiftedIds.forEach((id) => recentIds.add(id));
        await runChainPasses(recentIds, fulfilledOrderIds, shared);
      }
    }

    // 3. End-of-turn timers: Rush Order step countdown & Happy Hour Fever move consumption
    if (isNormalPlacement) {
      engine.tickRushOrders(fulfilledOrderIds);
      if (wasInFeverBeforeMove && !shared.feverJustStarted) {
        engine.consumeFeverMove();
      }
    }

    // 4. Refill dock if all 3 regular dock slots are empty
    if (!engine.isLevelCleared() && engine.isDockEmpty()) {
      engine.spawnDockBatch(false);
      effects.triggerDockPop();
      audio.playPickup();
    }

    bumpBoardVersion();
    syncHUD();

    if (engine.isLevelCleared()) {
      await sleep(180);
      openLevelClearModal();
      return;
    }

    if (engine.isBoardFull()) {
      await sleep(220);
      openGameOverModal();
    }
  } finally {
    appState.hiddenBoardCells.clear();
    appState.busy = false;
  }
}

async function performPackAnimation(r, c, comboCount = 1, isQuickPack = false) {
  const cellRect = renderer.getBoardCellRect(r, c, engine.rows, engine.cols);
  const packInfo = engine.executePack(r, c, comboCount, isQuickPack);
  if (!packInfo) return null;
  bumpBoardVersion();

  const targetPt = renderer.getVipTargetPoint(
    packInfo.isVip ? packInfo.vipIdx : -1,
    engine.vipOrders.length
  );

  if (packInfo.isRush) {
    audio.playRushSuccess();
    grantLowestPowerup();
  } else {
    audio.playPackComplete(comboCount, packInfo.isVip || packInfo.isGolden);
  }

  effects.triggerShake(packInfo.isRush || packInfo.isGolden || comboCount >= 2 ? 6 : 3, 0.2);

  const cx = cellRect.x + cellRect.w / 2;
  const cy = cellRect.y + cellRect.h / 2;
  effects.spawnPackCelebration(
    cx,
    cy,
    packInfo.drinkId,
    packInfo.isVip || packInfo.isRush || packInfo.isGolden || comboCount >= 2
  );

  if (packInfo.isGolden) {
    effects.spawnShockwave(cx, cy, 132, '#F5B922');
    effects.spawnPopup(cx, cy - 36, t('goldenPopup'), '#C47A00', 18);
  }

  if (packInfo.isRush) {
    effects.spawnPopup(cx, cy - 10, t('rushPopup', packInfo.scoreGain), '#DF3528', 22);
    effects.spawnPopup(cx, cy + 16, t('rushBonusPopup'), '#2C7A26', 16);
    appState.vipPulseTimes.set(packInfo.vipIdx, appState.clockTime);
    sdk.happytime();
  } else if (packInfo.isVip) {
    effects.spawnPopup(cx, cy - 10, t('vipPopup', packInfo.scoreGain), '#D95B07', 21);
    appState.vipPulseTimes.set(packInfo.vipIdx, appState.clockTime);
  } else {
    effects.spawnPopup(cx, cy - 10, `+${packInfo.scoreGain}`, '#3A8E2E', 20);
  }

  if (comboCount >= 2) {
    effects.spawnPopup(cx, cy - 58, t('comboPopup', comboCount), '#D63447', 22);
    sdk.happytime();
  }

  for (const cr of packInfo.crackedCrates) {
    const crRect = renderer.getBoardCellRect(cr.r, cr.c, engine.rows, engine.cols);
    const crX = crRect.x + crRect.w / 2;
    const crY = crRect.y + crRect.h / 2;
    audio.playCrateCrack(cr.destroyed);
    effects.spawnCrateShatter(crX, crY, !cr.destroyed);
    effects.spawnPopup(
      crX,
      crY - 8,
      cr.destroyed ? t('unlockCratePopup') : t('iceCrackPopup'),
      cr.destroyed ? '#8A4512' : '#1E7EC4',
      16
    );
  }

  syncHUD(true);

  const packPromise = effects.animatePackTray({
    x: cellRect.x,
    y: cellRect.y,
    w: cellRect.w,
    h: cellRect.h,
    cups: packInfo.cupsSnapshot,
    drinkId: packInfo.drinkId,
    targetX: targetPt.x - cellRect.w / 2,
    targetY: targetPt.y - cellRect.h / 2,
  });

  // Fire Happy Hour Golden Star crate-breaker projectile in parallel!
  if (packInfo.feverStarHit) {
    if (packInfo.feverStarHit.bonusTip) {
      effects.spawnPopup(cx, cy + 20, t('feverTipPopup'), '#C47A00', 16);
    } else {
      const targetRect = renderer.getBoardCellRect(
        packInfo.feverStarHit.r,
        packInfo.feverStarHit.c,
        engine.rows,
        engine.cols
      );
      const tx = targetRect.x + targetRect.w / 2;
      const ty = targetRect.y + targetRect.h / 2;
      await Promise.all([
        packPromise,
        effects.animateFeverStar({
          fromX: cx,
          fromY: cy,
          toX: tx,
          toY: ty,
          onImpact: () => {
            audio.playCrateCrack(packInfo.feverStarHit.destroyed);
            effects.spawnCrateShatter(tx, ty, !packInfo.feverStarHit.destroyed);
            effects.spawnPopup(
              tx,
              ty - 8,
              packInfo.feverStarHit.destroyed ? t('unlockCratePopup') : t('iceCrackPopup'),
              packInfo.feverStarHit.destroyed ? '#8A4512' : '#1E7EC4',
              16
            );
          },
        }),
      ]);
      return packInfo;
    }
  }

  await packPromise;
  return packInfo;
}

// ============================================================
// Placement, Hold Slot & Power-Up Actions
// ============================================================

async function placeFromSource(source, r, c) {
  if (appState.busy || appState.paused || appState.gameOver || appState.levelCleared) return;
  const placed = engine.placeTrayFromSource(source, r, c);
  if (!placed) return;

  appState.selectedSource = null;
  appState.hoverCell = null;
  appState.hoverHold = false;
  bumpBoardVersion();
  audio.playPlace();
  effects.triggerCellBounce(r, c);

  await resolveBoardTurn([placed.id], true);
}

async function unlockHoldSlot() {
  audio.unlock();
  if (engine.holdUnlocked || appState.busy || appState.paused || appState.gameOver) return;
  if (!sdk.isRewardedAdAvailable()) {
    engine.holdUnlocked = true;
    audio.playPowerup();
    showToast(t('holdUnlockedToast'));
    return;
  }
  const res = await sdk.showRewardedAd();
  if (res.rewarded) {
    engine.holdUnlocked = true;
    audio.playPowerup();
    showToast(t('holdUnlockedToast'));
  } else {
    syncPowerUI();
    if (!sdk.isRewardedAdAvailable()) {
      engine.holdUnlocked = true;
      audio.playPowerup();
      showToast(t('holdUnlockedToast'));
    } else {
      showToast(t('adUnavailableToast'));
    }
  }
}

function stashDockIntoHold(dockIdx) {
  if (!engine.holdUnlocked || dockIdx === 'hold' || dockIdx === null) return;
  if (engine.stashDockToHold(dockIdx)) {
    appState.selectedSource = null;
    appState.hoverHold = false;
    audio.playHoldStash();
    if (engine.isDockEmpty()) {
      engine.spawnDockBatch(false);
      effects.triggerDockPop();
    }
    bumpBoardVersion();
    showToast(t('holdStashedToast'));
  }
}

async function consumePowerOrAd(key) {
  if (appState.powerFree[key] > 0) {
    appState.powerFree[key] -= 1;
    syncPowerUI();
    return true;
  }
  if (!sdk.isRewardedAdAvailable()) {
    syncPowerUI();
    return false;
  }
  const res = await sdk.showRewardedAd();
  if (res.rewarded) return true;
  syncPowerUI();
  showToast(t('adUnavailableToast'));
  return false;
}

async function triggerRefreshPower() {
  audio.unlock();
  if (appState.busy || appState.paused || appState.gameOver || appState.levelCleared) return;
  cancelPowerMode();
  const ok = await consumePowerOrAd('refresh');
  if (!ok) return;

  engine.refreshDock();
  effects.triggerDockPop();
  bumpBoardVersion();
  audio.playPowerup();
  showToast(t('refreshedToast'));
}

function toggleQuickPackPower() {
  audio.unlock();
  if (appState.busy || appState.paused || appState.gameOver || appState.levelCleared) return;
  if (appState.powerMode === 'quickPack') {
    cancelPowerMode();
    return;
  }
  if (engine.getTrayCellCount() === 0) {
    showToast(t('needTrayToast'));
    return;
  }
  appState.selectedSource = null;
  appState.powerMode = 'quickPack';
  appState.swapFirstCell = null;
  syncPowerUI();
}

function toggleSwapPower() {
  audio.unlock();
  if (appState.busy || appState.paused || appState.gameOver || appState.levelCleared) return;
  if (appState.powerMode === 'swap') {
    cancelPowerMode();
    return;
  }
  if (engine.getTrayCellCount() < 2) {
    showToast(t('needTwoTraysToast'));
    return;
  }
  appState.selectedSource = null;
  appState.powerMode = 'swap';
  appState.swapFirstCell = null;
  syncPowerUI();
}

function cancelPowerMode() {
  appState.powerMode = null;
  appState.swapFirstCell = null;
  syncPowerUI();
}

async function handlePowerBoardTap(r, c) {
  const cell = engine.grid[r]?.[c];
  if (!cell || cell.type !== 'tray') return;

  if (appState.powerMode === 'quickPack') {
    const ok = await consumePowerOrAd('quickPack');
    cancelPowerMode();
    if (!ok) return;

    appState.busy = true;
    await performPackAnimation(r, c, 1, true);
    appState.busy = false;
    await resolveBoardTurn([], false);
    return;
  }

  if (appState.powerMode === 'swap') {
    if (!appState.swapFirstCell) {
      appState.swapFirstCell = { r, c };
      audio.playPickup();
      syncPowerUI();
      return;
    }
    const first = appState.swapFirstCell;
    if (first.r === r && first.c === c) {
      appState.swapFirstCell = null;
      syncPowerUI();
      return;
    }
    const ok = await consumePowerOrAd('swap');
    cancelPowerMode();
    if (!ok) return;

    const aRect = renderer.getBoardCellRect(first.r, first.c, engine.rows, engine.cols);
    const bRect = renderer.getBoardCellRect(r, c, engine.rows, engine.cols);
    const aCups = [...engine.grid[first.r][first.c].cups];
    const bCups = [...engine.grid[r][c].cups];
    const aId = engine.grid[first.r][first.c].id;
    const bId = engine.grid[r][c].id;

    appState.busy = true;
    appState.hiddenBoardCells.add(`${first.r},${first.c}`);
    appState.hiddenBoardCells.add(`${r},${c}`);
    audio.playPowerup();

    await effects.animateSwap({ aRect, bRect, aCups, bCups });

    engine.swapCells(first.r, first.c, r, c);
    appState.hiddenBoardCells.clear();
    bumpBoardVersion();
    effects.triggerCellBounce(first.r, first.c);
    effects.triggerCellBounce(r, c);
    appState.busy = false;

    await resolveBoardTurn([aId, bId], false);
  }
}

// ============================================================
// Modals & Lifecycle
// ============================================================

function openLevelClearModal() {
  appState.levelCleared = true;
  cancelPowerMode();
  audio.playLevelClear();
  sdk.happytime();

  const nextLv = engine.level + 1;
  const nextCfg = getLevelConfig(nextLv);
  const unlockedId = getUnlockedDrinkAtLevel(nextLv);

  els.levelClearTitle.textContent = t('levelClearTitle', engine.level);
  els.lcTotalScore.textContent = engine.score.toLocaleString();
  els.lcNextGoal.textContent = t('packsUnit', nextCfg.goal);
  els.lcDiffTitle.textContent = t('nextDiffTitle', nextLv, nextCfg);
  els.lcDiffDesc.textContent = t('nextDiffDesc', nextCfg);
  els.nextLevelBtn.textContent = t('enterLevelBtn', nextLv);

  if (unlockedId !== null) {
    els.lcUnlockBox.classList.remove('hidden');
    els.lcUnlockName.textContent = getDrinkName(unlockedId, lang);
    const uctx = els.lcUnlockCanvas.getContext('2d');
    uctx.clearRect(0, 0, 96, 96);
    drawCup(uctx, 48, 48, 36, unlockedId, { showShadow: true });
  } else {
    els.lcUnlockBox.classList.add('hidden');
  }

  els.levelClearModal.classList.remove('hidden');
}

async function enterNextLevel() {
  els.levelClearModal.classList.add('hidden');
  await sdk.showMidgameAd();

  engine.loadLevel(engine.level + 1);
  appState.levelCleared = false;
  appState.reviveUsedThisLevel = false;
  appState.powerFree = { refresh: 1, quickPack: 1, swap: 1 };
  appState.selectedSource = null;
  effects.reset();
  effects.triggerDockPop();
  bumpBoardVersion();
  renderTeaMenu();
  syncHUD();
  syncPowerUI();
}

function openGameOverModal() {
  appState.gameOver = true;
  cancelPowerMode();
  audio.playGameOver();
  sdk.gameplayStop();

  const isNewBest = engine.score > 0 && engine.score >= bestScore;
  saveBestScore(engine.score);
  const rankIdx = saveRunToTop10(engine.score, engine.level, appState.elapsedSec);

  els.newBestRibbon.classList.toggle('hidden', !isNewBest);
  els.finalScore.textContent = engine.score.toLocaleString();
  els.finalTime.textContent = formatTime(appState.elapsedSec);
  els.finalBest.textContent = bestScore.toLocaleString();

  if (rankIdx >= 0) {
    els.finalRankBadge.textContent = t('rankSaved', rankIdx + 1);
    els.finalRankBadge.classList.remove('hidden');
  } else {
    els.finalRankBadge.classList.add('hidden');
  }

  const isCrazy = sdk.platform === 'crazygames';
  els.useExtraChanceBtn.classList.toggle('hidden', appState.extraChances <= 0);
  els.shareReviveBtn.classList.toggle('hidden', isCrazy || appState.sharedThisRun || appState.extraChances > 0);
  els.reviveBtn.classList.toggle('hidden', appState.reviveUsedThisLevel || !sdk.isRewardedAdAvailable());
  els.gameOverModal.classList.remove('hidden');
}

function executeRevive() {
  const cleared = engine.reviveClearBoard(4);
  for (const item of cleared) {
    const rect = renderer.getBoardCellRect(item.r, item.c, engine.rows, engine.cols);
    effects.spawnPackCelebration(rect.x + rect.w / 2, rect.y + rect.h / 2, item.drinkId, false);
  }
  appState.gameOver = false;
  els.gameOverModal.classList.add('hidden');
  bumpBoardVersion();
  audio.playPowerup();
  sdk.gameplayStart();
  syncHUD();
  showToast(t('reviveDoneToast'));
}

async function handleShareAction(triggerImmediateRevive = false) {
  audio.unlock();
  const text =
    lang === 'zh'
      ? `我在《果园茶铺》闯到第 ${engine.level} 关，营业额 ${engine.score} 分！快来帮我一起打包果茶吧！`
      : `I reached Level ${engine.level} with ${engine.score} pts in Orchard Brew! Can you beat my score?`;

  let shared = false;
  try {
    if (navigator.share) {
      await navigator.share({ title: t('brandTitle'), text, url: window.location.href });
      shared = true;
    } else if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(`${text} ${window.location.href}`);
      shared = true;
    } else {
      shared = true;
    }
  } catch (err) {
    if (err && err.name === 'AbortError') return;
    shared = true;
  }

  if (!shared) return;
  if (!appState.sharedThisRun) {
    appState.sharedThisRun = true;
    if (triggerImmediateRevive && appState.gameOver) {
      executeRevive();
      return;
    }
    appState.extraChances += 1;
    syncHUD();
  }
  showToast(t('shareSuccessToast'));
}

async function restartRun() {
  els.gameOverModal.classList.add('hidden');
  els.levelClearModal.classList.add('hidden');
  appState.paused = false;
  syncPauseUI();
  cancelPowerMode();

  if (engine.movesCount > 3) {
    await sdk.showMidgameAd();
  }

  engine.startNewRun();
  appState.gameOver = false;
  appState.levelCleared = false;
  appState.elapsedSec = 0;
  appState.reviveUsedThisLevel = false;
  appState.extraChances = 0;
  appState.sharedThisRun = false;
  appState.powerFree = { refresh: 1, quickPack: 1, swap: 1 };
  appState.selectedSource = null;
  appState.hoverCell = null;
  appState.hoverHold = false;
  effects.reset();
  effects.triggerDockPop();
  bumpBoardVersion();
  renderTeaMenu();
  syncHUD();
  syncPowerUI();
  sdk.gameplayStart();
}

function togglePause(forceState) {
  if (appState.gameOver || appState.levelCleared) return;
  const next = typeof forceState === 'boolean' ? forceState : !appState.paused;
  if (next === appState.paused) return;
  appState.paused = next;
  if (appState.paused) {
    sdk.gameplayStop();
  } else {
    appState.lastFrameAt = performance.now();
    sdk.gameplayStart();
  }
  syncPauseUI();
}

// ============================================================
// Pointer Drag-and-Drop, Hold Slot & Tap-to-Place
// ============================================================

function getPointerDragPos(e, isTouch) {
  const pt = renderer.clientToLogical(e.clientX, e.clientY);
  return { x: pt.x, y: isTouch ? pt.y - 44 : pt.y };
}

els.canvas.addEventListener('pointerdown', (e) => {
  audio.unlock();
  if (appState.busy || appState.paused || appState.gameOver || appState.levelCleared) return;

  const isTouch = e.pointerType === 'touch';
  const rawPt = renderer.clientToLogical(e.clientX, e.clientY);

  if (appState.powerMode) {
    const cell = renderer.hitTestBoard(rawPt.x, rawPt.y, engine.rows, engine.cols, 8);
    if (cell) handlePowerBoardTap(cell.r, cell.c);
    return;
  }

  // 1. Check Hold Slot tap / grab
  if (renderer.hitTestHold(rawPt.x, rawPt.y)) {
    if (!engine.holdUnlocked) {
      unlockHoldSlot();
      return;
    }
    // If a dock tray is selected via tap, tapping Hold Slot stashes/swaps it!
    if (appState.selectedSource !== null && appState.selectedSource !== 'hold') {
      stashDockIntoHold(appState.selectedSource);
      return;
    }
    // Otherwise grab the held tray if present
    if (engine.holdTray) {
      try {
        els.canvas.setPointerCapture(e.pointerId);
      } catch {}
      const dragPt = getPointerDragPos(e, isTouch);
      appState.drag = {
        active: true,
        pointerId: e.pointerId,
        source: 'hold',
        startX: rawPt.x,
        startY: rawPt.y,
        x: dragPt.x,
        y: dragPt.y,
        moved: false,
        isTouch,
      };
      appState.hoverCell = renderer.hitTestBoard(dragPt.x, dragPt.y, engine.rows, engine.cols);
      audio.playPickup();
    }
    return;
  }

  // 2. Check Dock Tray grab
  const dockIdx = renderer.hitTestDock(rawPt.x, rawPt.y);
  if (dockIdx !== -1 && engine.dock[dockIdx]) {
    try {
      els.canvas.setPointerCapture(e.pointerId);
    } catch {}
    const dragPt = getPointerDragPos(e, isTouch);
    appState.drag = {
      active: true,
      pointerId: e.pointerId,
      source: dockIdx,
      startX: rawPt.x,
      startY: rawPt.y,
      x: dragPt.x,
      y: dragPt.y,
      moved: false,
      isTouch,
    };
    appState.hoverCell = renderer.hitTestBoard(dragPt.x, dragPt.y, engine.rows, engine.cols);
    appState.hoverHold = renderer.hitTestHold(dragPt.x, dragPt.y);
    audio.playPickup();
    return;
  }

  // 3. Tap-to-place when a Dock or Hold tray is already selected
  if (appState.selectedSource !== null) {
    const cell = renderer.hitTestBoard(rawPt.x, rawPt.y, engine.rows, engine.cols, 10);
    if (cell && engine.canPlaceAt(cell.r, cell.c)) {
      placeFromSource(appState.selectedSource, cell.r, cell.c);
    }
  }
});

els.canvas.addEventListener('pointermove', (e) => {
  if (appState.paused || appState.gameOver || appState.levelCleared) return;

  if (appState.drag.active && e.pointerId === appState.drag.pointerId) {
    const rawPt = renderer.clientToLogical(e.clientX, e.clientY);
    if (Math.hypot(rawPt.x - appState.drag.startX, rawPt.y - appState.drag.startY) > 10) {
      appState.drag.moved = true;
    }
    const dragPt = getPointerDragPos(e, appState.drag.isTouch);
    appState.drag.x = dragPt.x;
    appState.drag.y = dragPt.y;
    appState.hoverCell = renderer.hitTestBoard(dragPt.x, dragPt.y, engine.rows, engine.cols);
    appState.hoverHold = renderer.hitTestHold(rawPt.x, rawPt.y) || renderer.hitTestHold(dragPt.x, dragPt.y);
    return;
  }

  if (e.pointerType !== 'touch' && !appState.busy) {
    const rawPt = renderer.clientToLogical(e.clientX, e.clientY);
    appState.hoverCell = renderer.hitTestBoard(rawPt.x, rawPt.y, engine.rows, engine.cols, 6);
    appState.hoverHold = renderer.hitTestHold(rawPt.x, rawPt.y);
  }
});

function finishPointerDrag(e) {
  if (!appState.drag.active || e.pointerId !== appState.drag.pointerId) return;
  try {
    els.canvas.releasePointerCapture(e.pointerId);
  } catch {}

  const { source, moved, x, y } = appState.drag;
  const droppedOnHold = appState.hoverHold;
  appState.drag.active = false;
  appState.drag.pointerId = null;

  if (moved && source !== 'hold' && droppedOnHold && engine.holdUnlocked) {
    stashDockIntoHold(source);
  } else {
    const targetCell = renderer.hitTestBoard(x, y, engine.rows, engine.cols);
    if (moved && targetCell && engine.canPlaceAt(targetCell.r, targetCell.c)) {
      placeFromSource(source, targetCell.r, targetCell.c);
    } else if (!moved) {
      appState.selectedSource = appState.selectedSource === source ? null : source;
    }
  }
  appState.hoverCell = null;
  appState.hoverHold = false;
}

els.canvas.addEventListener('pointerup', finishPointerDrag);
els.canvas.addEventListener('pointercancel', finishPointerDrag);
els.canvas.addEventListener('pointerleave', () => {
  if (!appState.drag.active) {
    appState.hoverCell = null;
    appState.hoverHold = false;
  }
});

// ============================================================
// Buttons & Keyboard
// ============================================================

els.btnRefresh.addEventListener('click', triggerRefreshPower);
els.mBtnRefresh.addEventListener('click', triggerRefreshPower);
els.btnQuickPack.addEventListener('click', toggleQuickPackPower);
els.mBtnQuickPack.addEventListener('click', toggleQuickPackPower);
els.btnSwap.addEventListener('click', toggleSwapPower);
els.mBtnSwap.addEventListener('click', toggleSwapPower);
els.powerCancelBtn.addEventListener('click', cancelPowerMode);

els.shareBtn.addEventListener('click', () => handleShareAction(false));
els.shareReviveBtn.addEventListener('click', () => handleShareAction(true));
els.useExtraChanceBtn.addEventListener('click', () => {
  if (appState.extraChances > 0 && appState.gameOver) {
    appState.extraChances -= 1;
    executeRevive();
  }
});
els.reviveBtn.addEventListener('click', async () => {
  if (appState.reviveUsedThisLevel || !appState.gameOver) return;
  const res = await sdk.showRewardedAd();
  if (res.rewarded) {
    appState.reviveUsedThisLevel = true;
    executeRevive();
  } else {
    showToast(t('adUnavailableToast'));
  }
});

els.playAgainBtn.addEventListener('click', restartRun);
els.restartBtn.addEventListener('click', restartRun);
els.mobileRestartBtn.addEventListener('click', restartRun);
els.pauseRestartBtn.addEventListener('click', restartRun);
els.nextLevelBtn.addEventListener('click', enterNextLevel);

els.pauseBtn.addEventListener('click', () => togglePause());
els.mobilePauseBtn.addEventListener('click', () => togglePause());
els.resumeBtn.addEventListener('click', () => togglePause(false));

function toggleMusic() {
  audio.unlock();
  audio.setMusicMuted(!audio.musicMuted);
  savePrefs();
  syncAudioUI();
}

function toggleSfx() {
  audio.unlock();
  audio.setSfxMuted(!audio.sfxMuted);
  savePrefs();
  syncAudioUI();
}

els.musicBtn.addEventListener('click', toggleMusic);
els.mobileMusicBtn.addEventListener('click', toggleMusic);
els.pauseMusicBtn.addEventListener('click', toggleMusic);
els.muteBtn.addEventListener('click', toggleSfx);
els.pauseSfxBtn.addEventListener('click', toggleSfx);

function toggleLanguage() {
  lang = lang === 'zh' ? 'en' : 'zh';
  try {
    localStorage.setItem(STORAGE_LANG_KEY, lang);
  } catch {}
  applyLanguageUI();
}

els.langBtn.addEventListener('click', toggleLanguage);
els.mobileLangBtn.addEventListener('click', toggleLanguage);

function openRankModal() {
  renderRankList();
  els.rankModal.classList.remove('hidden');
}

els.rankBtn.addEventListener('click', openRankModal);
els.mobileRankBtn.addEventListener('click', openRankModal);
els.gameOverRankBtn.addEventListener('click', openRankModal);
els.closeRankBtn.addEventListener('click', () => els.rankModal.classList.add('hidden'));
els.rankModal.addEventListener('click', (e) => {
  if (e.target === els.rankModal) els.rankModal.classList.add('hidden');
});

window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    if (!els.rankModal.classList.contains('hidden')) {
      els.rankModal.classList.add('hidden');
      return;
    }
    if (appState.powerMode) {
      cancelPowerMode();
      return;
    }
    togglePause();
  } else if (e.key === 'p' || e.key === 'P') {
    togglePause();
  } else if (e.key === 'm' || e.key === 'M') {
    toggleMusic();
  } else if (!appState.busy && !appState.paused && !appState.gameOver && !appState.levelCleared) {
    if (e.key === '1' && engine.dock[0]) appState.selectedSource = 0;
    else if (e.key === '2' && engine.dock[1]) appState.selectedSource = 1;
    else if (e.key === '3' && engine.dock[2]) appState.selectedSource = 2;
    else if ((e.key === '4' || e.key === 'h' || e.key === 'H') && engine.holdUnlocked && engine.holdTray) {
      appState.selectedSource = 'hold';
    }
  }
});

document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    audio.setSystemMuted(true);
  } else if (!appState.adPaused) {
    audio.setSystemMuted(false);
    appState.lastFrameAt = performance.now();
  }
});

// ============================================================
// Main Render Loop with Cached Live Hover Preview
// ============================================================

let lastRenderedSec = -1;

function getCachedPreview() {
  const activeSrc = appState.drag.active ? appState.drag.source : appState.selectedSource;
  if (activeSrc === null || !appState.hoverCell || appState.busy || appState.powerMode) {
    return null;
  }
  const tray = activeSrc === 'hold' ? engine.holdTray : engine.dock[activeSrc];
  if (!tray || !engine.canPlaceAt(appState.hoverCell.r, appState.hoverCell.c)) return null;

  const key = `${appState.boardVersion}:${activeSrc}:${tray.id}:${appState.hoverCell.r},${appState.hoverCell.c}`;
  if (key !== appState.previewCacheKey) {
    appState.previewCacheKey = key;
    appState.previewCacheVal = engine.previewPlacement(
      appState.hoverCell.r,
      appState.hoverCell.c,
      tray.cups
    );
  }
  return appState.previewCacheVal;
}

function frame(now) {
  const dt = Math.min(0.05, Math.max(0, (now - appState.lastFrameAt) / 1000));
  appState.lastFrameAt = now;

  if (!appState.paused && !appState.adPaused) {
    appState.clockTime += dt;
    effects.update(dt);

    if (!appState.gameOver && !appState.levelCleared) {
      appState.elapsedSec += dt;
      const wholeSec = Math.floor(appState.elapsedSec);
      if (wholeSec !== lastRenderedSec) {
        lastRenderedSec = wholeSec;
        const formatted = formatTime(wholeSec);
        els.timeValue.textContent = formatted;
        els.mobileTime.textContent = formatted;
      }
    }
  }

  renderer.render({
    engine,
    effects,
    time: appState.clockTime,
    lang,
    drag: appState.drag,
    selectedSource: appState.selectedSource,
    hoverCell: appState.hoverCell,
    hoverHold: appState.hoverHold,
    preview: getCachedPreview(),
    powerMode: appState.powerMode,
    swapFirstCell: appState.swapFirstCell,
    hiddenBoardCells: appState.hiddenBoardCells,
    vipPulseTimes: appState.vipPulseTimes,
    holdFreeUnlock: !sdk.isRewardedAdAvailable(),
  });

  requestAnimationFrame(frame);
}

async function boot() {
  document.body.dataset.platform = sdk.platform;
  await sdk.init();
  applyLanguageUI();
  effects.triggerDockPop();
  sdk.gameplayStart();
  appState.lastFrameAt = performance.now();
  requestAnimationFrame(frame);
}

boot();
