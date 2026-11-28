/**
 * 果园落果 — 微信小游戏开放数据域（好友排行榜）
 * --------------------------------------------------------------------------
 * 严格遵循微信小游戏隐私规范：仅在开放数据域内读取 wx.getFriendCloudStorage，
 * 将好友头像、昵称、得分、关卡与游戏用时绘制到 sharedCanvas 供主域展示。
 */

const FONT = '"PingFang SC","Hiragino Sans GB","Microsoft YaHei",sans-serif';
const RANK_KEY = 'orchard_rank';

const sharedCanvas = wx.getSharedCanvas();
const ctx = sharedCanvas.getContext('2d');

let friendRows = [];
let loading = false;
let loadError = '';
const avatarCache = {};

function formatTime(sec) {
  const s = Math.max(0, Math.floor(Number(sec) || 0));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = s % 60;
  const pad = (n) => (n < 10 ? `0${n}` : String(n));
  return h > 0 ? `${h}:${pad(m)}:${pad(r)}` : `${pad(m)}:${pad(r)}`;
}

function rrPath(c, x, y, w, h, r) {
  const rad = Math.min(r, w * 0.5, h * 0.5);
  c.beginPath();
  c.moveTo(x + rad, y);
  c.arcTo(x + w, y, x + w, y + h, rad);
  c.arcTo(x + w, y + h, x, y + h, rad);
  c.arcTo(x, y + h, x, y, rad);
  c.arcTo(x, y, x + w, y, rad);
  c.closePath();
}

function parseEntry(item) {
  const kv = (item.KVDataList || []).find((k) => k.key === RANK_KEY);
  if (!kv || !kv.value) return null;
  try {
    const parsed = JSON.parse(kv.value);
    const wxgame = parsed.wxgame || parsed;
    const score = Number(wxgame.score || parsed.score || 0);
    if (score <= 0) return null;
    return {
      nickname: item.nickname || '果园好友',
      avatarUrl: item.avatarUrl || '',
      score,
      level: Number(parsed.level || 1),
      durationSec: Number(parsed.durationSec || 0),
    };
  } catch {
    return null;
  }
}

function loadAvatar(url, onReady) {
  if (!url) return null;
  if (avatarCache[url]) return avatarCache[url].loaded ? avatarCache[url].img : null;
  const img = wx.createImage();
  const entry = { img, loaded: false };
  avatarCache[url] = entry;
  img.onload = () => {
    entry.loaded = true;
    onReady();
  };
  img.src = url;
  return null;
}

function renderList() {
  const W = sharedCanvas.width || 560;
  const H = sharedCanvas.height || 520;
  ctx.clearRect(0, 0, W, H);

  // 表头
  ctx.fillStyle = '#875736';
  ctx.font = `700 ${Math.round(W * 0.036)}px ${FONT}`;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillText('名次', W * 0.04, 24);
  ctx.fillText('好友', W * 0.17, 24);
  ctx.textAlign = 'center';
  ctx.fillText('用时', W * 0.63, 24);
  ctx.textAlign = 'right';
  ctx.fillText('得分', W * 0.96, 24);

  ctx.strokeStyle = 'rgba(158, 93, 46, 0.18)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(W * 0.03, 44);
  ctx.lineTo(W * 0.97, 44);
  ctx.stroke();

  if (loading) {
    ctx.fillStyle = '#875736';
    ctx.font = `700 ${Math.round(W * 0.045)}px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('正在加载微信好友排行…', W * 0.5, H * 0.48);
    return;
  }

  if (loadError) {
    ctx.fillStyle = '#875736';
    ctx.font = `700 ${Math.round(W * 0.04)}px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(loadError, W * 0.5, H * 0.48);
    return;
  }

  if (friendRows.length === 0) {
    ctx.fillStyle = '#875736';
    ctx.font = `700 ${Math.round(W * 0.042)}px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('暂无好友上榜，快分享给好友一起比拼！', W * 0.5, H * 0.46);
    return;
  }

  const rowH = Math.floor((H - 54) / 7);
  const maxRows = Math.min(7, friendRows.length);

  for (let i = 0; i < maxRows; i++) {
    const row = friendRows[i];
    const y = 52 + i * rowH;
    const cy = y + rowH * 0.5;

    rrPath(ctx, W * 0.02, y + 3, W * 0.96, rowH - 6, 14);
    ctx.fillStyle = i === 0 ? '#FFF3CC' : i % 2 === 0 ? '#FAF0DD' : '#FFFDF7';
    ctx.fill();

    // 名次奖牌
    const medalColors = ['#F5B922', '#B5C2CC', '#D6894D'];
    ctx.textAlign = 'center';
    if (i < 3) {
      ctx.beginPath();
      ctx.arc(W * 0.08, cy, rowH * 0.25, 0, Math.PI * 2);
      ctx.fillStyle = medalColors[i];
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.font = `800 ${Math.round(rowH * 0.3)}px ${FONT}`;
      ctx.fillText(String(i + 1), W * 0.08, cy + 1);
    } else {
      ctx.fillStyle = '#875736';
      ctx.font = `800 ${Math.round(rowH * 0.3)}px ${FONT}`;
      ctx.fillText(String(i + 1), W * 0.08, cy + 1);
    }

    // 头像
    const avR = rowH * 0.3;
    const avX = W * 0.19;
    const img = loadAvatar(row.avatarUrl, renderList);
    ctx.save();
    ctx.beginPath();
    ctx.arc(avX, cy, avR, 0, Math.PI * 2);
    ctx.clip();
    if (img) {
      ctx.drawImage(img, avX - avR, cy - avR, avR * 2, avR * 2);
    } else {
      ctx.fillStyle = '#E8CFAF';
      ctx.fillRect(avX - avR, cy - avR, avR * 2, avR * 2);
    }
    ctx.restore();

    // 昵称 + 关卡
    ctx.textAlign = 'left';
    ctx.fillStyle = '#4B2810';
    ctx.font = `800 ${Math.round(rowH * 0.27)}px ${FONT}`;
    const shortName = row.nickname.length > 6 ? `${row.nickname.slice(0, 6)}…` : row.nickname;
    ctx.fillText(shortName, W * 0.26, cy - rowH * 0.14);
    ctx.fillStyle = '#875736';
    ctx.font = `700 ${Math.round(rowH * 0.21)}px ${FONT}`;
    ctx.fillText(`第${row.level}关`, W * 0.26, cy + rowH * 0.2);

    // 游戏用时
    ctx.textAlign = 'center';
    ctx.fillStyle = '#6B3B1B';
    ctx.font = `700 ${Math.round(rowH * 0.25)}px ${FONT}`;
    ctx.fillText(formatTime(row.durationSec), W * 0.63, cy + 1);

    // 得分
    ctx.textAlign = 'right';
    ctx.fillStyle = i === 0 ? '#D9480F' : '#4B2810';
    ctx.font = `800 ${Math.round(rowH * 0.31)}px ${FONT}`;
    ctx.fillText(row.score.toLocaleString(), W * 0.95, cy + 1);
  }
}

function fetchFriends() {
  loading = true;
  loadError = '';
  renderList();

  if (typeof wx.getFriendCloudStorage !== 'function') {
    loading = false;
    loadError = '请在微信客户端内查看好友排行';
    renderList();
    return;
  }

  wx.getFriendCloudStorage({
    keyList: [RANK_KEY],
    success: (res) => {
      loading = false;
      const raw = (res && res.data) || [];
      friendRows = raw
        .map(parseEntry)
        .filter(Boolean)
        .sort((a, b) => b.score - a.score || a.durationSec - b.durationSec);
      renderList();
    },
    fail: () => {
      loading = false;
      loadError = '暂无法获取好友数据，可先看个人排行';
      renderList();
    },
  });
}

wx.onMessage((msg) => {
  if (!msg || typeof msg !== 'object') return;
  if (msg.type === 'show_friends') {
    if (msg.width && msg.height) {
      sharedCanvas.width = msg.width;
      sharedCanvas.height = msg.height;
    }
    fetchFriends();
  }
});
