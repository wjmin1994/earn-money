# Orchard Drop — 5 分钟极简上架指南

你只需要按下面顺序，在浏览器里把现成的 ZIP 包和封面图拖进去点发布即可。**全程免费、无需软著、无需版号、无需服务器。**

所有文案（英文标题、简介、操作说明、标签）都在同目录的 [`metadata.json`](./metadata.json) 里，直接复制粘贴！

---

## 0. 直接拿现成 ZIP 包（免敲命令！）

我已经帮你提前打好了可直接上传的 ZIP 包，就在仓库目录 **`games/orchard-drop/releases/`** 里（打开 GitHub 页面点文件 → 右上角 Download 即可）：
- `releases/orchard-drop-itch.zip` → **itch.io** 专用上传包（24 KB）
- `releases/orchard-drop-crazygames.zip` → **CrazyGames** 专用上传包（已接 SDK v3，24 KB）
- `releases/orchard-drop-gamedistribution.zip` → **GameDistribution** 专用上传包（填入 Game ID 后重新打包即可）

如果以后改了代码想重新一键生成全平台包，只需在仓库根目录执行：

```bash
npm run pack:orchard
```

封面素材（全部在 `games/orchard-drop/store-kit/`）：
- 横屏封面 16:9：`cover-16x9.jpg`
- 正方形图标 1:1：`icon-1x1.jpg`

---

## 第 1 步：itch.io（当天 3 分钟秒上线・零审核）

1. 打开 https://itch.io 注册免费账号，点击右上角头像 → **Upload new project**。
2. 填写：
   - **Title**：`Orchard Drop`
   - **Kind of project**：选 `HTML`
   - **Uploads**：上传 `dist/orchard-drop-itch.zip`，勾选 **`This file will be played in the browser`**。
   - **Embed options**：Viewport 建议填 `1080 x 660`，勾选 `Mobile friendly` 和 `Fullscreen button`。
   - **Cover image**：上传 `store-kit/cover-16x9.jpg`。
   - **Pricing**：选 `\$0 or donate`（免费玩 + 接受玩家打赏）。
3. 底部选 **Public** → **Save & view page**，立刻上线！

---

## 第 2 步：GameDistribution（主力长尾广告分成・全网分发）

1. 打开 https://gamedistribution.com/developers 注册开发者账号并新建游戏项目。
2. 拿到平台分配给你的 **`Game ID`**（一串 32 位字符）。
3. 把 `Game ID` 填进构建命令重新打一次 GD 专用包（只需要 1 秒）：
   ```bash
   GD_GAME_ID=你的32位GameID npm run pack:orchard
   ```
4. 上传 `dist/orchard-drop-gamedistribution.zip`，上传 `cover-16x9.jpg` 和 `icon-1x1.jpg`，粘贴 `metadata.json` 中的英文文案并提交审核。
5. 通过后，GameDistribution 会自动把你的游戏同步到全球上千个小游戏站点吃广告分成！

---

## 第 3 步：CrazyGames（高流量・高单价广告分成）

1. 打开 https://developer.crazygames.com 注册免费开发者账号，点击 **Submit a game**。
2. 上传 `dist/orchard-drop-crazygames.zip`（已内置 CrazyGames HTML5 SDK v3：`gameplayStart`、`gameplayStop`、`happytime`、`midgame` 与 `rewarded` 激励广告，并已禁用滚轮/方向键翻页、自动在广告期间静音暂停）。
3. 上传 `cover-16x9.jpg` 作为 16:9 封面，粘贴 `metadata.json` 英文简介和玩法说明，点击提交审核。

---

## 第 4 步（可选）：Cloudflare Pages 免费托管你自己的游戏链接

1. 登录 https://dash.cloudflare.com → **Workers & Pages** → **Create** → **Pages** → **Connect to Git**，选择本仓库 `wjmin1994/earn-money`。
2. 构建配置填：
   - **Build command**：`npm run pack:orchard`
   - **Build output directory**：`games/orchard-drop/dist/web`
3. 点击 Deploy，以后每次我往仓库 push 新游戏或更新，Cloudflare 会自动上线你的公网链接！

---

## 关于海外收款（收益攒够起付线前再配即可）

- **CrazyGames**：满 €100 月结，支持 Payoneer / Wise / 银行电汇。
- **GameDistribution**：满 100 美元/欧元月结，支持银行电汇 / Payoneer 等。
- **itch.io**：支持 Payoneer / PayPal 提现。
- 国内个人开发者推荐使用 **Payoneer（派安盈）**，免费注册、直接绑定国内银行卡结汇。
