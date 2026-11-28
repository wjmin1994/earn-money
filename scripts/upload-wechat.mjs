#!/usr/bin/env node
/**
 * 《果园落果》微信小游戏官方 miniprogram-ci 一键上传 & 真机预览脚本
 * -------------------------------------------------------------------
 * 前置准备（在微信公众平台 mp.weixin.qq.com 一次性获取）：
 *   1. AppID：开发管理 -> 开发设置 -> AppID(小程序ID)
 *   2. 代码上传密钥：开发管理 -> 开发设置 -> 小程序代码上传 -> 生成并下载 private.wxXXXX.key
 *   3. （若在 GitHub Actions 或本机上传）在「小程序代码上传」处关闭 IP 白名单，或添加当前出口 IP
 *
 * 本地用法：
 *   WECHAT_APPID=wxXXXX WECHAT_PRIVATE_KEY_PATH=./private.wxXXXX.key npm run upload:wechat
 *   WECHAT_APPID=wxXXXX WECHAT_PRIVATE_KEY_PATH=./private.wxXXXX.key npm run preview:wechat
 *
 * 或新建不入库的 .env.wechat.local 文件：
 *   WECHAT_APPID=wxXXXX
 *   WECHAT_PRIVATE_KEY_PATH=./private.wxXXXX.key
 *   WECHAT_VERSION=1.0.0
 *   WECHAT_DESC=首发版本
 */

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '..');
const wechatDir = path.join(repoRoot, 'games/orchard-drop/wechat');

function loadLocalEnv() {
  const envFile = path.join(repoRoot, '.env.wechat.local');
  if (!fs.existsSync(envFile)) return;
  const lines = fs.readFileSync(envFile, 'utf8').split(/\r?\n/);
  for (const raw of lines) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const eq = line.indexOf('=');
    if (eq <= 0) continue;
    const k = line.slice(0, eq).trim();
    const v = line.slice(eq + 1).trim().replace(/^['"]|['"]$/g, '');
    if (!process.env[k]) process.env[k] = v;
  }
}

function preflightAudit() {
  console.log('🔍 正在执行微信小游戏上传前合规自检...');

  const jsFiles = [
    path.join(wechatDir, 'game.js'),
    path.join(wechatDir, 'config.js'),
    path.join(wechatDir, 'open-data-context/index.js'),
    ...fs
      .readdirSync(path.join(wechatDir, 'src'))
      .filter((f) => f.endsWith('.js'))
      .map((f) => path.join(wechatDir, 'src', f)),
  ];

  for (const file of jsFiles) {
    execFileSync(process.execPath, ['--check', file], { stdio: 'inherit' });
    const src = fs.readFileSync(file, 'utf8');
    if (/\b(document|window)\b/.test(src)) {
      throw new Error(`检测到不允许的浏览器 DOM 引用 (document/window): ${path.relative(repoRoot, file)}`);
    }
  }

  const gameJson = JSON.parse(fs.readFileSync(path.join(wechatDir, 'game.json'), 'utf8'));
  if (gameJson.openDataContext !== 'open-data-context') {
    throw new Error('game.json 未正确配置 openDataContext');
  }

  const configText = fs.readFileSync(path.join(wechatDir, 'config.js'), 'utf8');
  if (/devSimulateAds:\s*true/.test(configText)) {
    throw new Error('config.js 中 devSimulateAds 仍为 true！请先改为 false 再上传提审。');
  }

  const shareCover = path.join(wechatDir, 'assets/share-cover.jpg');
  if (!fs.existsSync(shareCover)) {
    throw new Error('缺少微信分享封面图: games/orchard-drop/wechat/assets/share-cover.jpg');
  }

  console.log(`✅ 合规自检通过（已检查 ${jsFiles.length} 个脚本文件、零 DOM 依赖、广告开关安全、分享图完整）`);
}

function resolveAppId() {
  if (process.env.WECHAT_APPID && process.env.WECHAT_APPID.trim()) {
    return process.env.WECHAT_APPID.trim();
  }
  const proj = JSON.parse(fs.readFileSync(path.join(wechatDir, 'project.config.json'), 'utf8'));
  if (proj.appid && proj.appid !== 'touristappid') {
    return proj.appid.trim();
  }
  return '';
}

function resolvePrivateKeyPath() {
  if (process.env.WECHAT_PRIVATE_KEY && process.env.WECHAT_PRIVATE_KEY.trim()) {
    const tmpPath = path.join(os.tmpdir(), `wechat-upload-${Date.now()}.key`);
    fs.writeFileSync(tmpPath, process.env.WECHAT_PRIVATE_KEY.trim() + '\n', { mode: 0o600 });
    return { path: tmpPath, cleanup: () => fs.rmSync(tmpPath, { force: true }) };
  }
  if (process.env.WECHAT_PRIVATE_KEY_PATH && process.env.WECHAT_PRIVATE_KEY_PATH.trim()) {
    const p = path.resolve(repoRoot, process.env.WECHAT_PRIVATE_KEY_PATH.trim());
    if (!fs.existsSync(p)) {
      throw new Error(`找不到代码上传密钥文件: ${p}`);
    }
    return { path: p, cleanup: () => {} };
  }
  return { path: '', cleanup: () => {} };
}

async function main() {
  loadLocalEnv();
  const isCheckOnly = process.argv.includes('--check-only');
  const isPreview = process.argv.includes('--preview');

  preflightAudit();
  if (isCheckOnly) {
    console.log('✅ --check-only 模式检查完成。');
    return;
  }

  const appid = resolveAppId();
  if (!appid || !/^wx[a-zA-Z0-9]{14,20}$/.test(appid)) {
    console.error('❌ 缺少有效的微信小游戏 AppID！');
    console.error('   请设置环境变量 WECHAT_APPID=wx你的AppID，或在 .env.wechat.local 中填写。');
    process.exit(1);
  }

  const keyRef = resolvePrivateKeyPath();
  if (!keyRef.path) {
    console.error('❌ 缺少微信代码上传密钥！');
    console.error('   请从微信公众平台「开发管理 -> 开发设置 -> 小程序代码上传」下载 private.wxXXXX.key，');
    console.error('   并设置 WECHAT_PRIVATE_KEY_PATH=./private.wxXXXX.key（或 WECHAT_PRIVATE_KEY 密钥全文）。');
    process.exit(1);
  }

  let ci;
  try {
    const mod = await import('miniprogram-ci');
    ci = mod.default || mod;
  } catch {
    keyRef.cleanup();
    console.error('❌ 尚未安装微信官方上传工具 miniprogram-ci。');
    console.error('   请先执行：npm install --no-save miniprogram-ci');
    process.exit(1);
  }

  const version = (process.env.WECHAT_VERSION || '1.0.0').trim();
  const desc = (process.env.WECHAT_DESC || `果园落果 v${version} 自动上传`).trim();
  const robot = Number(process.env.WECHAT_ROBOT || 1);

  try {
    const project = new ci.Project({
      appid,
      type: 'miniGame',
      projectPath: wechatDir,
      privateKeyPath: keyRef.path,
      ignores: ['node_modules/**/*', 'WECHAT_LAUNCH_GUIDE.md'],
    });

    const setting = {
      es6: true,
      es7: true,
      minify: true,
      autoPrefixWXSS: false,
    };

    if (isPreview) {
      const qrOut = path.join(repoRoot, 'wechat-preview-qr.jpg');
      console.log(`📱 正在生成微信小游戏真机预览二维码 (AppID: ${appid})...`);
      await ci.preview({
        project,
        desc,
        setting,
        robot,
        qrcodeFormat: 'image',
        qrcodeOutputDest: qrOut,
        onProgressUpdate: (info) => {
          if (info && info.message) console.log(`  [${info.status}] ${info.message}`);
        },
      });
      console.log(`✅ 预览二维码已生成: ${qrOut}（用微信扫码即可真机试玩！）`);
    } else {
      console.log(`🚀 正在上传《果园落果》v${version} 到微信公众平台 (AppID: ${appid})...`);
      const res = await ci.upload({
        project,
        version,
        desc,
        setting,
        robot,
        onProgressUpdate: (info) => {
          if (info && info.message) console.log(`  [${info.status}] ${info.message}`);
        },
      });
      console.log('🎉 上传成功！', res?.subPackageInfo ? JSON.stringify(res.subPackageInfo) : '');
      console.log('👉 下一步：登录 https://mp.weixin.qq.com/ -> 管理 -> 版本管理 -> 在「开发版本」右侧点击「提交审核」！');
    }
  } catch (err) {
    console.error('❌ 上传失败：', err?.message || err);
    if (String(err?.message || '').includes('ip')) {
      console.error('💡 提示：请在微信公众平台「开发管理 -> 开发设置 -> 小程序代码上传」关闭 IP 白名单或添加当前出口 IP。');
    }
    process.exit(1);
  } finally {
    keyRef.cleanup();
  }
}

main();
