# Zombie Apocalypse Together Guides

English guide site for **Zombie Apocalypse Together** (Steam AppID 5239830), a 1–4 player co-op zombie survival game in Early Access.

- Live domain: https://zombieapocalypsetogether-guide.wiki
- Stack: Next.js 15 static export, MDX content, Pagefind search, Cloudflare Workers static assets
- Every article is game-specific and fact-checked against the Steam store page and official patch notes (v0.1.1–v0.1.3)

## Content

Twenty guides covering the first day and first week, base building and site selection, crafting stations, traps, zombie behavior, herds, co-op roles, weapons, mods, stealth, solo play, Blood Moon defense, loot routes, traders, vehicles, status effects, multiplayer troubleshooting, and FAQ.

Source files live in `content/zombie-apocalypse-together/posts/`. Navigation and hub metadata live in `data/zombie-apocalypse-together/`. Keyword and page-type decisions are recorded in `docs/KEYWORD-OWNERSHIP.md`.

## Development

```bash
npm install
npm run dev        # local dev server
npm run build      # static export to out/
npm run lint       # content + template contract checks
```

## Deployment

Pushes to `main` run `.github/workflows/deploy.yml`, which lints, builds, deploys `out/` as a Cloudflare Worker with static assets (`wrangler.jsonc`), deploys the `www` redirect Worker, and verifies the live commit.

Required repository secrets: `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`.
