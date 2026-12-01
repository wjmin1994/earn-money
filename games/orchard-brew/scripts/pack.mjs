#!/usr/bin/env node
/**
 * Multi-Platform HTML5 Game Packager — Orchard Brew (果园茶铺)
 * Builds self-contained bundles & ready-to-upload ZIPs for:
 *   - web (Cloudflare Pages / GitHub Pages)
 *   - itch (itch.io HTML5 embed, English default)
 *   - crazygames (CrazyGames SDK v3, English default)
 *   - gamedistribution (Azerion GameDistribution SDK, English default)
 *   - standalone single-file HTML (instant offline preview, auto zh/en)
 */

import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const gameDir = path.resolve(__dirname, '..');
const repoRoot = path.resolve(gameDir, '../..');
const distDir = path.join(gameDir, 'dist');
const storeKitDir = path.join(gameDir, 'store-kit');

const MODULE_ORDER = [
  path.join(repoRoot, 'packages/platform-sdk/src/index.js'),
  path.join(gameDir, 'src/drinks.js'),
  path.join(gameDir, 'src/audio.js'),
  path.join(gameDir, 'src/engine.js'),
  path.join(gameDir, 'src/effects.js'),
  path.join(gameDir, 'src/renderer.js'),
  path.join(gameDir, 'src/main.js'),
];

function stripModuleSyntax(code) {
  return code
    .replace(/^\s*import\s+[\s\S]*?from\s+['"][^'"]+['"];?\s*$/gm, '')
    .replace(/^\s*export\s+(?=(?:class|function|const|let|var)\b)/gm, '');
}

function buildBundledJS() {
  const parts = MODULE_ORDER.map((file) => {
    const raw = fs.readFileSync(file, 'utf8');
    const rel = path.relative(repoRoot, file);
    return `// === ${rel} ===\n${stripModuleSyntax(raw)}`;
  });
  return `(() => {\n'use strict';\n${parts.join('\n\n')}\n})();\n`;
}

function getPlatformHeadSnippet(platform) {
  if (platform === 'crazygames') {
    return [
      `<script>window.__GAME_PLATFORM__ = 'crazygames'; window.__DEFAULT_LANG__ = 'en';</script>`,
      `<script src="https://sdk.crazygames.com/crazygames-sdk-v3.js"></script>`,
    ].join('\n    ');
  }
  if (platform === 'gamedistribution') {
    const gameId = process.env.GD_GAME_ID || 'REPLACE_WITH_YOUR_GD_GAME_ID';
    return [
      `<script>`,
      `      window.__GAME_PLATFORM__ = 'gamedistribution';`,
      `      window.__DEFAULT_LANG__ = 'en';`,
      `      window.__GD_GAME_ID__ = '${gameId}';`,
      `      window.GD_OPTIONS = {`,
      `        gameId: '${gameId}',`,
      `        onEvent: function (event) {`,
      `          if (window.__GD_EVENT_BRIDGE__) window.__GD_EVENT_BRIDGE__(event.name);`,
      `        }`,
      `      };`,
      `      (function (d, s, id) {`,
      `        var js, fjs = d.getElementsByTagName(s)[0];`,
      `        if (d.getElementById(id)) return;`,
      `        js = d.createElement(s); js.id = id;`,
      `        js.src = 'https://html5.api.gamedistribution.com/main.min.js';`,
      `        fjs.parentNode.insertBefore(js, fjs);`,
      `      }(document, 'script', 'gamedistribution-jssdk'));`,
      `    </script>`,
    ].join('\n    ');
  }
  if (platform === 'itch') {
    return `<script>window.__GAME_PLATFORM__ = 'itch'; window.__DEFAULT_LANG__ = 'en';</script>`;
  }
  return `<script>window.__GAME_PLATFORM__ = 'standalone';</script>`;
}

function renderHtml({ platform, inlineCss, inlineJs, stripExternalFonts = false }) {
  let html = fs.readFileSync(path.join(gameDir, 'index.html'), 'utf8');
  html = html.replace('<!-- PLATFORM_SDK_HEAD -->', getPlatformHeadSnippet(platform));

  if (stripExternalFonts) {
    html = html.replace(/\s*<link[^>]*fonts\.googleapis\.com[^>]*>\s*/g, '\n    ');
    html = html.replace(/\s*<link[^>]*fonts\.gstatic\.com[^>]*>\s*/g, '\n    ');
  }

  if (inlineCss !== null) {
    html = html.replace(
      /<link\s+rel="stylesheet"\s+href="\.\/src\/style\.css"\s*\/>/,
      `<style>\n${inlineCss}\n    </style>`
    );
  } else {
    html = html.replace('./src/style.css', './style.css');
  }

  if (inlineJs !== null) {
    html = html.replace(
      /<script\s+type="module"\s+src="\.\/src\/main\.js"><\/script>/,
      `<script>\n${inlineJs}\n    </script>`
    );
  } else {
    html = html.replace(
      /<script\s+type="module"\s+src="\.\/src\/main\.js"><\/script>/,
      `<script src="./game.bundle.js"></script>`
    );
  }

  return html;
}

function zipDirectory(srcDir, outZip) {
  if (fs.existsSync(outZip)) fs.unlinkSync(outZip);
  try {
    execFileSync('zip', ['-r', '-q', outZip, '.'], { cwd: srcDir });
  } catch {
    execFileSync(
      'python3',
      [
        '-c',
        `import os, sys, zipfile
src, dst = sys.argv[1], sys.argv[2]
with zipfile.ZipFile(dst, 'w', zipfile.ZIP_DEFLATED) as zf:
    for root, _, files in os.walk(src):
        for fn in files:
            full = os.path.join(root, fn)
            zf.write(full, os.path.relpath(full, src))`,
        srcDir,
        outZip,
      ]
    );
  }
}

function main() {
  fs.rmSync(distDir, { recursive: true, force: true });
  fs.mkdirSync(distDir, { recursive: true });

  const css = fs.readFileSync(path.join(gameDir, 'src/style.css'), 'utf8');
  const js = buildBundledJS();

  // 1. Standalone single-file HTML (zero external dependencies for instant preview)
  const standaloneHtml = renderHtml({
    platform: 'standalone',
    inlineCss: css,
    inlineJs: js,
    stripExternalFonts: true,
  });
  fs.writeFileSync(path.join(distDir, 'orchard-brew-standalone.html'), standaloneHtml, 'utf8');

  // 2. Multi-platform builds
  const targets = [
    { name: 'web', platform: 'standalone', makeZip: false },
    { name: 'itch', platform: 'itch', makeZip: true },
    { name: 'crazygames', platform: 'crazygames', makeZip: true },
    { name: 'gamedistribution', platform: 'gamedistribution', makeZip: true },
  ];

  const releasesDir = path.join(gameDir, 'releases');
  fs.rmSync(releasesDir, { recursive: true, force: true });
  fs.mkdirSync(releasesDir, { recursive: true });

  for (const t of targets) {
    const targetDir = path.join(distDir, t.name);
    fs.mkdirSync(targetDir, { recursive: true });
    fs.writeFileSync(path.join(targetDir, 'style.css'), css, 'utf8');
    fs.writeFileSync(path.join(targetDir, 'game.bundle.js'), js, 'utf8');
    fs.writeFileSync(
      path.join(targetDir, 'index.html'),
      renderHtml({ platform: t.platform, inlineCss: null, inlineJs: null }),
      'utf8'
    );

    if (t.name === 'web' && fs.existsSync(storeKitDir)) {
      for (const asset of ['cover-16x9.jpg', 'cover-2x3.jpg', 'icon-1x1.jpg']) {
        const src = path.join(storeKitDir, asset);
        if (fs.existsSync(src)) {
          fs.copyFileSync(src, path.join(targetDir, asset));
        }
      }
    }

    if (t.makeZip) {
      const zipName = `orchard-brew-${t.name}.zip`;
      const zipPath = path.join(distDir, zipName);
      zipDirectory(targetDir, zipPath);
      fs.copyFileSync(zipPath, path.join(releasesDir, zipName));
      const kb = (fs.statSync(zipPath).size / 1024).toFixed(1);
      console.log(`Built ${path.relative(repoRoot, zipPath)} & releases/${zipName} (${kb} KB)`);
    } else {
      console.log(`Built ${path.relative(repoRoot, targetDir)}/`);
    }
  }

  const standaloneKb = (
    fs.statSync(path.join(distDir, 'orchard-brew-standalone.html')).size / 1024
  ).toFixed(1);
  console.log(`Built games/orchard-brew/dist/orchard-brew-standalone.html (${standaloneKb} KB)`);
}

main();
