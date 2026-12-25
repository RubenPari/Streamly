# Streamly

A JustWatch-like web app to search and discover movies and TV shows available in Italy, with a **roulette** that randomly picks what to watch next. Personal/portfolio project — Italian UI, no user accounts (watchlist lives in localStorage).

## Stack

| Layer | Tech |
| --- | --- |
| Frontend | Angular 22 (standalone, signals, zoneless), Tailwind CSS v4, dark poster-centric theme |
| Backend | Elysia on Bun — TMDB proxy (API key stays server-side) |
| Data | [TMDB API](https://developer.themoviedb.org/) (`it-IT`, market `IT`); watch providers powered by JustWatch |
| Deploy | Render: static site (SPA) + web service (API), defined in `render.yaml` |
| CI | GitHub Actions: lint + test + build for both packages |

## Structure

```
client/   Angular SPA (built with Node/npm — not Bun)
server/   Elysia API on Bun
render.yaml   Render blueprint (two services)
```

## Development

Prerequisites: Node 24+, npm, Bun 1.3.9 (see `server/.bun-version`), a TMDB API key (`server/.env`, copy from `server/.env.example`).

```sh
# API (http://localhost:3000)
cd server
bun install
cp .env.example .env   # then fill TMDB_API_KEY
bun run dev

# SPA (http://localhost:4200; /api is proxied to :3000 via proxy.conf.json)
cd client
npm install
npm start
```

## Checks

```sh
cd server && bun run lint && bun test
cd client && npm run lint && npm test -- --watch=false && npm run build
```

## E2E tests

Playwright runs the app against a deterministic local stack: a mock TMDB server (`e2e/mock-tmdb.ts`), the Elysia API pointed at it via `TMDB_BASE_URL`, and the Angular dev server. No TMDB key and no network needed; Playwright starts and stops all three itself (ports 4011, 3000 and 4200 must be free).

```sh
cd e2e
npm install
npx playwright install chromium
npm test
```

## Deployment notes

- The free API web service spins down after 15 min idle; the first request then takes ~1 min. The SPA shows a "server waking up" banner with automatic retry. No keep-alive pings (750 free instance-hours/month).
- The static site is served from Render's CDN and never sleeps; SPA fallback via rewrite `/* -> /index.html`.
- The SPA calls the API on its own origin: the static site rewrites `/api/*` to the API web service (rule listed before the SPA fallback), so cookies are first-party.
- TMDB attribution is required and shown in the footer.

## Workflow

Issues live in GitHub Issues (milestone **MVP**), tracked per `docs/agents/issue-tracker.md`.