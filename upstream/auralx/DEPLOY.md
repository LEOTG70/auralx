# Ship AuralX

Three artifacts, one repo:

| Artifact | Built by | Output |
| --- | --- | --- |
| Web app (PWA) | `.github/workflows/deploy.yml` | a URL you can install from any browser |
| `muzii.apk` | `.github/workflows/android.yml` | a GitHub Release asset |
| API | already live | `https://muzii.mn-bots.workers.dev` |

---

## 0. One-time repo setup

```bash
git init && git add -A
git commit -m "AuralX: web app + Android shell + release pipeline"
git remote add origin git@github.com:<you>/auralx.git
git push -u origin main
```

Then add these **repository secrets** (Settings → Secrets and variables → Actions):

| Secret | Used by | What it is |
| --- | --- | --- |
| `DATABASE_URL` | web + deploy | Postgres connection string (Neon, Supabase, Cloudflare Postgres…) |
| `CLOUDFLARE_API_TOKEN` | deploy | token with `Workers Scripts: Edit` |
| `CLOUDFLARE_ACCOUNT_ID` | deploy | your CF account id |
| `AURALX_KEYSTORE_BASE64` | android *(optional)* | `base64 -w0 auralx.jks` |
| `AURALX_KEYSTORE_PASSWORD` | android *(optional)* | keystore password |
| `AURALX_KEY_ALIAS` | android *(optional)* | key alias |
| `AURALX_KEY_PASSWORD` | android *(optional)* | key password |

And these **variables** (same page, Variables tab):

| Variable | Value |
| --- | --- |
| `AURALX_URL` | `https://auralx.yourdomain.com/` — where the Android shell points |
| `MUZII_API_BASE` | `https://muzii.mn-bots.workers.dev` |
| `NEXT_PUBLIC_RELEASES_URL` | `https://github.com/<you>/auralx/releases/latest` |

Without a keystore secret the Android job still produces an **installable** APK
(debug-signed). Add the keystore later to publish a properly signed release.

---

## 1. Deploy the web app

### Cloudflare (recommended — same edge as the API)

`wrangler.jsonc` and the workflow are already wired:

```bash
# locally, once, to prove it works:
npm ci
npx @opennextjs/cloudflare@latest build
npx wrangler deploy          # needs CLOUDFLARE_API_TOKEN / CLOUDFLARE_ACCOUNT_ID
```

Or just push to `main`: the **Deploy** workflow type-checks, builds, pushes
`DATABASE_URL` as a Worker secret and calls `wrangler deploy`.
Your app lands on `https://auralx.<account>.workers.dev` — attach a custom domain
in the Cloudflare dashboard afterwards.

### Vercel / Netlify (alternative)

```bash
npx vercel deploy --prod       # or: netlify deploy --prod
```

Set `DATABASE_URL` in the dashboard and add your domain to
`NEXT_PUBLIC_RELEASES_URL` / `AURALX_URL`. The repo also carries a `vercel` job
in `deploy.yml` that runs only when `VERCEL_TOKEN` is set.

### Database

```bash
# any Postgres 14+ works
npx drizzle-kit push           # creates tracks, user_state, jam_rooms
```

The app degrades gracefully: if Postgres is unreachable it serves the in-memory
catalogue and keeps playing.

---

## 2. Cut a release → `muzii.apk` appears

```bash
git tag v1.4.0
git push origin v1.4.0
```

The **Android APK** workflow then:

1. builds the Kotlin + Jetpack Compose project in `android/` (JDK 21, Gradle 8.11),
2. signs it with your release keystore (or the debug key if none is configured),
3. renames the artifact to `muzii.apk`,
4. attaches it to the GitHub Release for `v1.4.0`.

Every run also uploads `muzii.apk` as a workflow artifact, so you can grab a
build from any branch without tagging.

Install on a phone: download `muzii.apk` → allow "install unknown apps" for your
browser → open the file. It is the same player as the web app: background play,
lock-screen and headset controls (MediaSession), offline queue, ad-free edge.

> The Compose shell is a `WebView` host, so the web app is the single source of
> truth. `window.auralx` exposes `getState()` and `command()` to the shell — the
> lock screen reads what is playing and sends play/pause/skip back down.

---

## 3. Verify

```bash
curl -s https://auralx.<account>.workers.dev/api/health
# {"ok":true,"service":"auralx-edge","database":"up","version":"1.4.0"}
```

- open the site on Android/Chrome → the **Install** banner → full-screen app
- iPhone: Safari → Share → **Add to Home Screen**
- Settings → Apps → AuralX → it appears as a real app with its own icon

---

## 4. What runs where

| Concern | Where |
| --- | --- |
| Catalogue + streaming | Muzii Cloudflare Worker (`/api/catalog`, `/api/stream/:id`) |
| Search, playlists, radio, jam codes | proxied through `src/app/api/*` |
| Likes, dislikes, languages, queue, position | Postgres (`src/db/schema.ts`) |
| Offline shell + cache | `public/sw.js`, `public/manifest.webmanifest` |
| Audio when the edge cannot stream | Web Audio synth (`src/lib/audio.ts`) |
| Background play on Android | `PlaybackService` foreground service + MediaSession |

## 5. Local development

```bash
npm install
cp .env.example .env         # set DATABASE_URL
npx drizzle-kit push
npm run dev                  # http://localhost:3000

cd android && gradle :app:assembleDebug   # needs Android SDK 35 + JDK 21
```

`MUZII_API_BASE` overrides the worker URL; point it at a local worker while
developing the API.
