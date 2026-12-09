# Deploy & release guide

Everything in this repo deploys from GitHub Actions. The same codebase
produces three artifacts:

| Artifact | Source | Output |
|---|---|---|
| Web PWA (Next.js) | `.github/workflows/deploy-pages.yml` or Vercel | URL set via `AURALX_URL` |
| Android APK (TWA) | `.github/workflows/build-apk.yml` | `auralx.apk` on GitHub Releases |
| Self-hosted Muzii Worker | `https://muzii.mn-bots.workers.dev` (default) | Override with `NEXT_PUBLIC_MUZII_API_BASE` |

## Environment variables

All variables are optional — sane defaults are baked in.

| Variable | Where to set | Default | Purpose |
|---|---|---|---|
| `AURALX_URL` | Vercel / CF Pages / GH Pages / repo variables | (current request host) | Canonical public URL of the deployed web app. Used for metadata, manifest, canonical URLs, and as the TWA origin. |
| `NEXT_PUBLIC_MUZII_API_BASE` | Vercel / CF Pages / repo variables | `https://muzii.mn-bots.workers.dev` | Base URL of the Muzii Cloudflare Worker that serves catalog, search, streams. |
| `NEXT_PUBLIC_RELEASES_URL` | Vercel / CF Pages / repo variables | `https://github.com/LEOTG70/auralx/releases/latest` | Where the "Download APK" link points. Shown in the install banner on desktop/Android. |
| `DATABASE_URL` | Vercel / hosting | — | Only needed if you wire up cloud-synced likes/state; the PWA works 100% client-side without it. |

The template lives at `.env.example`. For local dev:

```bash
cp .env.example .env.local
npm run dev
```

## Android signing secrets (GitHub Actions)

In the repo under **Settings → Secrets and variables → Actions**, add:

| Secret | Value |
|---|---|
| `KEYSTORE_BASE64` | `base64 -w 0 auralx.keystore` |
| `KEYSTORE_PASSWORD` | keystore password |
| `KEY_ALIAS` | `auralx` |
| `KEY_PASSWORD` | key password |

Generate the key once:

```bash
keytool -genkey -v \
  -keystore auralx.keystore \
  -alias auralx \
  -keyalg RSA -keysize 2048 -validity 10000
```

**Never commit `auralx.keystore`**. It's already in `.gitignore`.

Under **Variables** (these are public, not secret):

| Variable | Value |
|---|---|
| `AURALX_URL` | Your production URL (e.g. `https://auralx.vercel.app`) |
| `NEXT_PUBLIC_MUZII_API_BASE` | Only set if you self-host the worker |
| `NEXT_PUBLIC_RELEASES_URL` | Auto-defaults to the repo's releases page |

## Cut a release

```bash
git tag v1.0.0
git push origin v1.0.0
```

The `build-apk.yml` workflow will:

1. Build the Next.js app with your env vars injected.
2. Install JDK + Android SDK + Bubblewrap.
3. Generate a TWA that opens `$AURALX_URL`.
4. Sign it with your keystore.
5. Attach `auralx.apk` to the GitHub Release.

After the first APK build, copy the SHA-256 fingerprint from the workflow log
into `public/.well-known/assetlinks.json` and push — this tells Android your
APK and your web app are the same app (removes the URL bar inside the TWA).

## Deploy targets

### Vercel (recommended)

1. Go to <https://vercel.com/new>, import the repo.
2. In **Settings → Environment Variables**, add `AURALX_URL`,
   `NEXT_PUBLIC_MUZII_API_BASE` (if self-hosting the worker), and
   `NEXT_PUBLIC_RELEASES_URL`.
3. Deploy. Set `AURALX_URL` to the Vercel URL or your custom domain.
4. Back in GitHub repo variables, set `AURALX_URL` to the same URL so the APK
   build uses it.

### Cloudflare Pages

- Build command: `npx @cloudflare/next-on-pages`
- Output: `.vercel/output/static`
- Add the same env vars in Pages → Settings.

### GitHub Pages

- Enable Pages (source: GitHub Actions) in repo settings.
- `deploy-pages.yml` handles publishing on pushes to `main`.
- If you don't use a custom domain, set `NEXT_PUBLIC_BASE_PATH=/auralx`
  (separate from `AURALX_URL`).

## Self-host the Muzii Worker

By default the app uses the public worker at `muzii.mn-bots.workers.dev`. If
you want to run your own:

1. Fork the Muzii worker repo (or write your own matching the API in
   `src/lib/api.ts` — endpoints are `/api/catalog`, `/api/playlists`,
   `/api/search?q=`, `/api/radio`, `/api/track/:id`, `/api/stream/:id`).
2. Deploy it to Cloudflare Workers.
3. Set `NEXT_PUBLIC_MUZII_API_BASE` to your worker's URL in Vercel / Pages
   and as a GitHub repo variable.
