# Orchard Brew（果园茶铺）— CrazyGames & 全平台极简上架指南

所有上传所需素材（**构建包 + 3 张官方尺寸封面图 + 2 条无声 1080p 演示视频 + 英文文案**）已全部配齐，打开浏览器拖进去即可提交审核。**全程免费、无需软著、无需版号、无需自建服务器。**

所有英文标题、简介、玩法与操作说明都在同目录的 [`metadata.json`](./metadata.json) 里，直接复制粘贴！

---

## 0. 已配齐的上传素材清单

### 构建包（位于 `games/orchard-brew/releases/`）
- `releases/orchard-brew-crazygames.zip` → **CrazyGames 专用包**（已集成 SDK v3、默认英文、AdBlock & Basic Launch 无死按钮兜底、隐藏外链分享按钮、适配 `821×462` 至 `1920×1080` 及手机竖屏）
- `releases/orchard-brew-itch.zip` → **itch.io 专用包**（默认英文、免审核秒上线）
- `releases/orchard-brew-gamedistribution.zip` → **GameDistribution 专用包**（填入 Game ID 后重打即可）

### 视觉与视频素材（位于 `games/orchard-brew/store-kit/`）
| 素材用途 | 文件名 | 规格（严格对齐 CrazyGames 2026 标准） |
| :--- | :--- | :--- |
| 横屏封面（16:9） | `cover-16x9.jpg` | `1920×1080` JPG |
| 竖屏封面（2:3） | `cover-2x3.jpg` | `800×1200` JPG |
| 方形图标（1:1） | `icon-1x1.jpg` | `800×800` JPG |
| 横屏预告视频（16:9） | `preview-16x9.mp4` | `1920×1080` H.264、无声、无光标、封面开场、18 秒 |
| 竖屏预告视频（2:3） | `preview-2x3.mp4` | `1080×1620` H.264、无声、无光标、封面开场、18 秒 |

> 以后如果改动代码，只需在仓库根目录运行 `npm run pack:brew` 即可一键重打全平台包。

---

## 第 1 步：CrazyGames 提交流程（高单价・核心主平台）

CrazyGames 采用两阶段上线机制：**Basic Launch**（审核通过后进入 7–21 天冷启动测试，需满足 ≥7 天且 ≥500 次游玩，期间考核留存/时长/CTR，广告暂关闭）→ **Full Launch**（达标自动解锁广告分成，满 €100 月结）。

> 本包已专门适配 Basic Launch 与 AdBlock 环境：当平台未启用激励广告或玩家开了广告拦截时，暂存台自动变为 **FREE 免费解锁**，且所有耗尽道具 / 复活入口会自动隐藏或清晰置灰，不会出现“点不动/假按钮”被 QA 打回的情况。

### 提交步骤
1. 打开 https://developer.crazygames.com 注册/登录开发者账号，点击 **Submit a game**。
2. **Game Build（上传构建包）**：
   - 上传 `games/orchard-brew/releases/orchard-brew-crazygames.zip`。
   - **Supported devices**：勾选 `Desktop` + `Mobile`（横竖屏自适应均已验证）。
   - **SDK**：选择已集成 `CrazyGames HTML5 SDK v3`（内置 `gameplayStart` / `gameplayStop` / `happytime` / `midgame` / `rewarded` / `hasAdblock` / `muteAudio` 联动，支持 `P` 键和 `Esc` 暂停，已阻止空格/方向键/滚轮误翻页）。
3. **Covers & Videos（上传全部 3 图 + 2 视频）**：
   - Landscape cover (16:9)：上传 `store-kit/cover-16x9.jpg`
   - Portrait cover (2:3)：上传 `store-kit/cover-2x3.jpg`
   - Square cover (1:1)：上传 `store-kit/icon-1x1.jpg`
   - Landscape video (16:9)：上传 `store-kit/preview-16x9.mp4`
   - Portrait video (2:3)：上传 `store-kit/preview-2x3.mp4`
4. **Game Information（直接从 `metadata.json` 复制）**：
   - **Title**：`Orchard Brew`
   - **Category**：`Puzzle`（次分类可选 `Casual`）
   - **Tags**：`puzzle`, `sorting`, `merge`, `cozy`, `casual`, `cafe`, `fruit`, `strategy`
   - **Description / Controls**：直接粘贴 `metadata.json` 中的 `longDescription` 与 `controls`。
5. 在 CrazyGames 后台自带的 **QA Tool** 中快速试玩一局（确认小窗显示、静音、`P` 暂停正常），点击 **Submit for Review** 即可！

---

## 第 2 步：itch.io（当天 3 分钟零审核同步上线）

1. 打开 https://itch.io → 右上角头像 → **Upload new project**。
2. 填写：
   - **Title**：`Orchard Brew`
   - **Kind of project**：选 `HTML`
   - **Uploads**：上传 `releases/orchard-brew-itch.zip`，勾选 **`This file will be played in the browser`**。
   - **Embed options**：Viewport 填 `1080 x 680`，勾选 `Mobile friendly` 和 `Fullscreen button`。
   - **Cover image**：上传 `store-kit/cover-16x9.jpg`。
   - **Pricing**：选 `\$0 or donate`。
3. 底部选 **Public** → **Save & view page**，立刻上线！

---

## 第 3 步：GameDistribution（主力长尾分发・吃全网广告）

1. 打开 https://gamedistribution.com/developers 新建游戏，复制平台分配的 32 位 **`Game ID`**。
2. 在仓库根目录执行 1 秒重打命令：
   ```bash
   GD_GAME_ID=你的32位GameID npm run pack:brew
   ```
3. 上传新生成的 `releases/orchard-brew-gamedistribution.zip`，上传 `cover-16x9.jpg` 与 `icon-1x1.jpg`，粘贴 `metadata.json` 英文文案提交审核。

---

## 第 4 步（可选）：Cloudflare Pages 免费托管独立站

1. 登录 https://dash.cloudflare.com → **Workers & Pages** → **Create** → **Pages** → **Connect to Git**，选择 `wjmin1994/earn-money`。
2. 构建配置：
   - **Build command**：`npm run pack:brew`
   - **Build output directory**：`games/orchard-brew/dist/web`
3. 点击 Deploy，即可获得永久免费 HTTPS 试玩链接。

---

## 关于海外收款（满起付线前再配即可）

- **CrazyGames**：满 €100 月结，支持 Payoneer / Wise / 银行电汇。
- **GameDistribution**：满 100 美元/欧元月结，支持银行电汇 / Payoneer 等。
- **itch.io**：支持 Payoneer / PayPal 提现。
- 国内个人开发者推荐使用 **Payoneer（派安盈）**，免费注册、直接绑定国内银行卡结汇。
