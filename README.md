# earn-money — AI HTML5 Mini-Game Factory

A lightweight, multi-platform HTML5 mini-game studio designed to ship polished, ad-ready casual games to **itch.io**, **GameDistribution**, **CrazyGames**, **Cloudflare Pages**, and (for proven winners) **WeChat / Douyin Mini Games**.

## Games

### 1. Orchard Drop (`games/orchard-drop`)
A cozy, sunlit physics fruit-merge puzzle with 11 handcrafted fruit tiers, expressive animated faces, procedural Web Audio marimba combo chimes, 3 rewarded-ad power-ups (`Shake Crate`, `Juicy Slice`, `Swap Fruit`), and `2nd Chance` revive.

- **Local preview**: `npm run dev:orchard`
- **Build all platform ZIPs**: `npm run pack:orchard` (outputs itch.io, CrazyGames, GameDistribution, and WeChat Mini Game ZIPs under `games/orchard-drop/releases/`)
- **Overseas upload guide & store kit**: [`games/orchard-drop/store-kit/SUBMISSION_GUIDE.md`](games/orchard-drop/store-kit/SUBMISSION_GUIDE.md)
- **WeChat Mini Game native project (`果园落果`)**: [`games/orchard-drop/wechat/WECHAT_LAUNCH_GUIDE.md`](games/orchard-drop/wechat/WECHAT_LAUNCH_GUIDE.md)

## Shared Architecture

- `packages/platform-sdk/src/index.js`: Unified ad & lifecycle adapter supporting `standalone`, `itch`, `crazygames` (SDK v3), `gamedistribution`, and `wechat`.
