#!/usr/bin/env node
/**
 * 《果园落果》微信小游戏一键配置工具
 * -------------------------------------------------------------------
 * 用法示例：
 *   1) 拿到正式 AppID 后：
 *      npm run setup:wechat -- --appid=wx1234567890abcdef
 *   2) UV 破 100 开通流量主后填入广告位 ID：
 *      npm run setup:wechat -- --rewarded=adunit-xxxx --interstitial=adunit-yyyy
 *   3) 也可以一次性全部填入：
 *      npm run setup:wechat -- --appid=wxXXXX --rewarded=adunit-xxxx --interstitial=adunit-yyyy
 */

import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '..');
const wechatDir = path.join(repoRoot, 'games/orchard-drop/wechat');
const projectConfigPath = path.join(wechatDir, 'project.config.json');
const configJsPath = path.join(wechatDir, 'config.js');

function parseArgs(argv) {
  const out = {};
  for (let i = 0; i < argv.length; i++) {
    const token = argv[i];
    if (!token.startsWith('--')) continue;
    const eq = token.indexOf('=');
    if (eq > 0) {
      out[token.slice(2, eq)] = token.slice(eq + 1);
    } else if (i + 1 < argv.length && !argv[i + 1].startsWith('--')) {
      out[token.slice(2)] = argv[++i];
    } else {
      out[token.slice(2)] = 'true';
    }
  }
  return out;
}

const args = parseArgs(process.argv.slice(2));
const hasAny =
  args.appid !== undefined ||
  args.rewarded !== undefined ||
  args.interstitial !== undefined ||
  args.title !== undefined;

if (!hasAny || args.help) {
  console.log(`用法：
  npm run setup:wechat -- --appid=wx你的小游戏AppID
  npm run setup:wechat -- --rewarded=adunit-激励视频ID --interstitial=adunit-插屏ID
  npm run setup:wechat -- --title=你的新游戏名（若微信号注册名称与「果园落果」不同）
`);
  process.exit(0);
}

let changed = false;

if (args.appid !== undefined) {
  const appid = args.appid.trim();
  if (!/^wx[a-zA-Z0-9]{14,20}$/.test(appid)) {
    console.error(`❌ AppID 格式看起来不正确: "${appid}"（微信小游戏 AppID 通常以 wx 开头，共 18 位）`);
    process.exit(1);
  }
  const proj = JSON.parse(fs.readFileSync(projectConfigPath, 'utf8'));
  proj.appid = appid;
  fs.writeFileSync(projectConfigPath, JSON.stringify(proj, null, 2) + '\n', 'utf8');
  console.log(`✅ 已写入 AppID -> games/orchard-drop/wechat/project.config.json (${appid})`);
  changed = true;
}

let cfg = fs.readFileSync(configJsPath, 'utf8');

if (args.title !== undefined) {
  const title = args.title.trim().replace(/'/g, '');
  cfg = cfg.replace(/gameTitle:\s*'[^']*'/, `gameTitle: '${title}'`);
  console.log(`✅ 已更新游戏标题 -> ${title}`);
  changed = true;
}

if (args.rewarded !== undefined) {
  const id = args.rewarded.trim();
  cfg = cfg.replace(/rewardedAdUnitId:\s*'[^']*'/, `rewardedAdUnitId: '${id}'`);
  console.log(`✅ 已写入激励视频广告位 ID -> ${id || '(清空)'}`);
  changed = true;
}

if (args.interstitial !== undefined) {
  const id = args.interstitial.trim();
  cfg = cfg.replace(/interstitialAdUnitId:\s*'[^']*'/, `interstitialAdUnitId: '${id}'`);
  console.log(`✅ 已写入插屏广告位 ID -> ${id || '(清空)'}`);
  changed = true;
}

// Always force devSimulateAds back to false for safe submission
if (/devSimulateAds:\s*true/.test(cfg)) {
  cfg = cfg.replace(/devSimulateAds:\s*true/, 'devSimulateAds: false');
  console.log('✅ 已自动关闭 devSimulateAds（避免提审被拒）');
  changed = true;
}

if (changed) {
  fs.writeFileSync(configJsPath, cfg, 'utf8');
  if (args['no-pack'] !== 'true') {
    console.log('📦 正在重新打包 releases/orchard-drop-wechat.zip ...');
    execFileSync(process.execPath, [path.join(repoRoot, 'games/orchard-drop/scripts/pack.mjs')], {
      cwd: repoRoot,
      stdio: 'inherit',
    });
  }
  console.log('🎉 配置完成！现在可以直接用微信开发者工具导入，或运行 npm run upload:wechat 上传到微信后台。');
}
