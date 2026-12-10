# AuralX — imported into this React + Vite + Tailwind workspace

This project is a faithful, **fully working import** of
[**LEOTG70/auralx**](https://github.com/LEOTG70/auralx) — the ad-free music PWA with
background play, a sleep timer, Jam rooms and a feed in your languages.

The upstream repository was cloned and **every file was imported** into this workspace.
Because this workspace builds and serves a React + Vite + Tailwind app from `src/`
(`npm run build` → `vite build`, single self-contained `dist/index.html`), the original
**Next.js (App Router) frontend was ported verbatim into `src/`** and only the
server-only edges were adapted. The complete, untouched original repository — including
the Next app, Cloudflare Worker, Android shell, database layer, API routes, tests and
docs — is preserved under **[`upstream/auralx/`](./upstream/auralx)**.

---

## Run the imported web app (the deployed site in `src/`)

```bash
npm install        # lucide-react is the only added runtime dependency
npm run dev        # local Vite dev server
npm run build      # type-safe production bundle → dist/ (single inlined index.html)
npm run preview    # serve the production build
```

It is a complete player, verified in a headless browser against the live Muzii edge:

- **Live catalogue + search** straight from the Muzii Cloudflare Worker
  (`https://muzii.mn-bots.workers.dev`) — real multi-language results (Hindi, Telugu,
  Tamil, Spanish, Odia, Punjabi, Bhojpuri, …), artwork, durations and `edge` badges.
- **Real streaming playback** through the worker's ad-blocked `/api/stream/:id`, with the
  original **Web Audio synth engine** (`src/lib/audio.ts`) as the guaranteed-audible
  offline floor for the bundled catalogue.
- **Full player**: play/pause, next/previous, shuffle, repeat off/all/one, seek, volume,
  queue drawer, "never repeats this session" logic, Liked / Not-for-me.
- **Sleep timer** (15/30/45/60 min or end-of-track — pauses rather than stops).
- **Jam rooms**: create a real room on the live Durable Object, copy/share the code, join
  from another client, and watch the listener count sync via polling.
- **Your languages** picker; **Recently played**; **On repeat** station.
- **PWA / install UI** (install banner, iOS Safari steps, manifest + `public/sw.js`),
  Media Session lock-screen/headset actions, and the Android JS bridge (`window.auralx`).
- Taste, language, queue, position and volume persist in `localStorage`
  (`auralx-state`, `auralx-device`).

## What was adapted from the original Next.js app

| Original (`upstream/auralx`) | This portable build (`src/`) |
| --- | --- |
| `src/app/page.tsx` (async server component) | [`src/App.tsx`](./src/App.tsx) mounts the same `<App/>` with the bundled catalogue, then loads edge data |
| `src/components/*.tsx` (the entire UI) | Copied **unchanged** into [`src/components/`](./src/components) (one unique gradient-id fix in `ui.tsx`) |
| `src/lib/audio.ts`, `types.ts` | Copied unchanged into [`src/lib/`](./src/lib) |
| `src/lib/catalog.ts` imported Postgres (`@/db`) | [`src/lib/catalog.ts`](./src/lib/catalog.ts) keeps all 23 seeded tracks/albums but resolves covers from inlined `src/assets/images`; `getLocalCatalog()` returns the bundled seeds |
| `src/lib/muzii.ts` used `process.env` + Next `fetch` options | [`src/lib/muzii.ts`](./src/lib/muzii.ts) uses `import.meta.env` and standard `RequestInit` (override the API with `VITE_MUZII_API_BASE`) |
| Same-origin Next routes `/api/search`, `/api/stream`, `/api/catalog` | The UI calls the Muzii worker **directly** (CORS `*`); the original proxy routes remain in `upstream/auralx/src/app/api` |
| `/api/state` → Postgres (Drizzle) | On-device `localStorage` mirror (the app already maintained one); the route + schema stay in `upstream/auralx/src/app/api/state` and `upstream/auralx/src/db` |
| `/api/jam` Next adapter | `src/components/App.tsx` talks directly to the verified worker Jam Durable-Object routes (`POST /api/jam`, `POST /api/jam/:code/join`, `GET /api/jam/:code`) |
| `src/app/globals.css` + `layout.tsx` head | [`src/index.css`](./src/index.css) (same Tailwind v4 `@theme`) and [`index.html`](./index.html) (same fonts/meta/manifest) |

All seven original cover/hero images are imported into [`src/assets/images/`](./src/assets/images)
and inlined by `vite-plugin-singlefile`; copies also live in [`public/images/`](./public/images)
alongside `icon.svg`, `manifest.webmanifest` and `sw.js`.

## Run the **full original stack** (Next.js + Worker + Postgres + Android)

The untouched upstream project is in [`upstream/auralx/`](./upstream/auralx):

```bash
cd upstream/auralx
npm install
cp .env.example .env      # set DATABASE_URL (and optionally MUZII_API_BASE)
npx drizzle-kit push
npm run dev               # http://localhost:3000
```

- **Cloudflare Worker** (catalogue, ad-blocked streaming, playlists/import, radio, Jam
  Durable Objects): [`upstream/auralx/worker/`](./upstream/auralx/worker) — see
  [`worker/README.md`](./upstream/auralx/worker/README.md) and [`DEPLOY.md`](./upstream/auralx/DEPLOY.md).
- **Android** Kotlin + Jetpack Compose shell with a MediaSession foreground service:
  [`upstream/auralx/android/`](./upstream/auralx/android).
- **Tests**: [`upstream/auralx/tests/`](./upstream/auralx/tests).

> The live web build in `src/` points at the public Muzii worker by default, so music,
> search and Jam work immediately with no backend or database. Point
> `VITE_MUZII_API_BASE` at your own deployed `auralx-api` worker to use the bundled
> worker source.
