# earn-money — AI HTML5 Mini-Game Factory

A lightweight, multi-platform HTML5 mini-game studio designed to ship polished, ad-ready casual games to **itch.io**, **GameDistribution**, **CrazyGames**, **Cloudflare Pages**, and (for proven winners) **WeChat / Douyin Mini Games**.

## Games

### 1. Orchard Drop (`games/orchard-drop`)
A cozy, sunlit physics fruit-merge puzzle with 11 handcrafted fruit tiers, expressive animated faces, procedural Web Audio marimba combo chimes, 3 rewarded-ad power-ups (`Shake Crate`, `Juicy Slice`, `Swap Fruit`), and `2nd Chance` revive.

- **Local preview**: `npm run dev:orchard`
- **Build all platform ZIPs**: `npm run pack:orchard` (outputs itch.io, CrazyGames, GameDistribution, and WeChat Mini Game ZIPs under `games/orchard-drop/releases/`)
- **Overseas upload guide & store kit**: [`games/orchard-drop/store-kit/SUBMISSION_GUIDE.md`](games/orchard-drop/store-kit/SUBMISSION_GUIDE.md)
- **WeChat Mini Game native project (`果园落果`)**: [`games/orchard-drop/wechat/WECHAT_LAUNCH_GUIDE.md`](games/orchard-drop/wechat/WECHAT_LAUNCH_GUIDE.md)

### 2. Orchard Brew / 果园茶铺 (`games/orchard-brew`)
A cozy sunlit fruit-tea sorting & 6-pack puzzle with 8 handcrafted procedural fruit-tea flavors, live curved merge preview arcs & `6/6 PACK` alerts, automatic flying-cup chain merges, **Happy Hour 2× Fever + Golden Shooting Star**, **5-step Rush VIP 3× orders**, **Hold Slot**, **Golden Coasters** (2× points + 3×3 crate shockwave), **Lv.6+ Conveyor Belt Row**, wooden & frosted orchard crates, bilingual `中文/EN` UI, 3 boosters (`Refresh Dock`, `Quick Pack`, `Swap Trays`), and `2nd Chance` revive.

- **Local preview**: `npm run dev:brew`
- **Build all platform ZIPs**: `npm run pack:brew` (outputs itch.io, CrazyGames, GameDistribution ZIPs & standalone HTML under `games/orchard-brew/releases/` & `dist/`)
- **CrazyGames & multi-platform submission guide (3 covers + 2 silent 1080p videos)**: [`games/orchard-brew/store-kit/SUBMISSION_GUIDE.md`](games/orchard-brew/store-kit/SUBMISSION_GUIDE.md)

## Shared Architecture

- `packages/platform-sdk/src/index.js`: Unified ad & lifecycle adapter supporting `standalone`, `itch`, `crazygames` (SDK v3), `gamedistribution`, and `wechat`.
