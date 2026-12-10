# AuralX API — Cloudflare Worker

This is the backend the player talks to: catalogue, search, streaming with the
built-in ad blocker, playlists + import, radio and Jam rooms (Durable Objects).

It is vendored from **[MNTGXO/Muzii](https://github.com/MNTGXO/Muzii)** —
`worker/` on the `mnbots` branch — under the MIT License
(© 2026 Musammil N). See [LICENSE](./LICENSE). The upstream provider chain
(JioSaavn → YouTube Music → demo) is unchanged; only the Worker name in
`wrangler.toml` differs so it deploys as **`auralx-api`**.

## Endpoints

| Route | What it does |
| --- | --- |
| `GET /health` | `{ ok, app, provider, chain, adblock }` |
| `GET /api/catalog` | the playable catalogue |
| `GET /api/search?q=` | search across every upload |
| `GET /api/track/:id` | one track |
| `GET /api/stream/:id` | proxied audio (range supported, `CORS *`) |
| `GET /api/playlists` | curated playlists with their tracks |
| `POST /api/playlist/import` | `{ input }` → matched tracks + unmatched lines |
| `GET /api/radio` | stations |
| `GET/POST /api/jam` · `/api/jam/:code` | Jam rooms (Durable Object per code) |

## Deploy it

```bash
cd worker
npm ci
npx wrangler deploy        # needs CLOUDFLARE_API_TOKEN + CLOUDFLARE_ACCOUNT_ID
```

Or push to `main` — `.github/workflows/deploy-worker.yml` deploys on any change
under `worker/`, and quietly skips when the Cloudflare secrets are not set.

The first deploy creates the `JamRoom` Durable Object (migration `v1` in
`wrangler.toml`). **Never edit a migration tag** — append new ones.

## Point AuralX at it

AuralX reads one environment variable (`MUZII_API_BASE`), so switching is a
one-liner:

```bash
# server side (src/lib/muzii.ts) + the worker build
MUZII_API_BASE=https://auralx-api.<your-account>.workers.dev
```

Set it in `.env` for local work, in `wrangler.jsonc` → `vars` for the web app,
and as the `MUZII_API_BASE` repository variable for CI. Until you deploy your
own copy, AuralX keeps using the public `https://muzii.mn-bots.workers.dev`.

## Tests

The six suites in `tests/` cover playlist import, playback, provider fallbacks,
radio feel, Spotify import and the stream proxy (upstream `vitest`).

```bash
cd worker && npm i && npx vitest run ../tests
```
