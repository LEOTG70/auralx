# AuralX

An Apple-Music-style music streaming PWA with built-in ad blocking, background play,
sleep timer, Jams (listening parties), and curated stations.

- Web app: Next.js 16 (App Router) + TypeScript
- Backend: [muzii.mn-bots.workers.dev](https://muzii.mn-bots.workers.dev) Cloudflare Worker
  (JioSaavn / YouTube Music catalog + search + streaming, ad-blocked at the edge)
- Android APK: Trusted Web Activity (TWA) wrapping the PWA, built via Bubblewrap
- PWA: installable on iOS/Android/desktop, offline shell, background audio

## Features

- 🚫 **Ad-free** — audio ads and banners stripped by the Worker + service worker
- 🎧 **Background play** with lock-screen and headset controls
- ⏱️ **Sleep timer** (15/30/45/60/end-of-track) — pauses, doesn't stop
- 🧠 **Learns what you like** — Top Songs, Recently Played, On Repeat
- 🎵 **Keeps the vibe** — play a melody and you get melodies back
- 🎉 **Jam** rooms with shareable 6-character codes, synced playback
- 🌍 **Language preferences** (feed sticks to your picks; search reaches everything)
- 🔀 Shuffle · Repeat (off/all/one) · Never repeats mid-session
- ❤️ Liked Songs playlist · dislikes skip and shape stations
- 💾 Picks up where you left off (queue + position + likes stored on device)
- 📲 Installable PWA + downloadable APK

---

## 1. Run locally

```bash
npm install
npm run dev
```

Open <http://localhost:3000>.

## 2. Deploy the web app

### Option A — Vercel (recommended, one click)

Push this repo to GitHub, then import it in Vercel. No build config
changes needed — `next build` works out of the box.

### Option B — Cloudflare Pages

```bash
# Build as a static site:
npm run build
# Output is in .next, but use the official @cloudflare/next-on-pages adapter:
npm add -D @cloudflare/next-on-pages
npx @cloudflare/next-on-pages
# publish the .vercel/output/static folder to Pages
```

A ready-to-use workflow is included at `.github/workflows/deploy-pages.yml`.

### Option C — Any Node host

```bash
npm run build
npm start
```

Set the `NEXT_PUBLIC_SITE_URL` env var to your deploy URL if you
change it — the Android APK build needs this.

## 3. Build the Android APK

The APK is a **Trusted Web Activity** (Google's official way to ship a PWA
as a native Android app) generated with [Bubblewrap](https://github.com/GoogleChromeLabs/bubblewrap).
It gives you:

- A native Android icon, full-screen (no browser bar), splash screen
- Background audio via the PWA
- Same 100% codebase as the web app
- ~150 KB APK (not a multi-megabyte Electron/WebView monster)

### Build locally (one-time setup)

You need:
- Node 18+
- JDK 17+ (`apt install default-jdk` / `brew install openjdk@17`)
- Android SDK + command-line tools (`sdkmanager "build-tools;34.0.0" "platforms;android-34"`)

Then:

```bash
# Edit twa-manifest.json to set host to YOUR deploy URL
npx bubblewrap init --manifest=https://YOUR-SITE/manifest.webmanifest
npx bubblewrap build
```

The signed APK is at `app-release-signed.apk`.

### Build in CI (no local setup)

Push to GitHub (public or private). The workflow at
`.github/workflows/build-apk.yml` will:

1. Build the Next.js app
2. Deploy it to GitHub Pages (or you can swap in Vercel)
3. Set up JDK + Android SDK + Bubblewrap
4. Build and sign the APK
5. Upload it as a workflow artifact
6. (On tags) Publish a GitHub Release with the APK attached as `auralx.apk`

To cut a release with the APK attached:

```bash
git tag v1.0.0
git push origin v1.0.0
```

The workflow will build the APK and attach it to a new Release on GitHub.

### Signing

Generate a signing key (once, keep it safe!):

```bash
keytool -genkey -v -keystore auralx.keystore -alias auralx \
  -keyalg RSA -keysize 2048 -validity 10000
```

Add these as GitHub Actions secrets in your repo:

| Secret              | Value                                                |
|---------------------|------------------------------------------------------|
| `KEYSTORE_BASE64`   | `base64 -w 0 auralx.keystore`                        |
| `KEYSTORE_PASSWORD` | keystore password                                    |
| `KEY_ALIAS`         | `auralx`                                             |
| `KEY_PASSWORD`      | key password                                         |

### assetlinks.json (for "Add to Home Screen" from APK)

`public/.well-known/assetlinks.json` is included. Bubblefill in your
signing key fingerprint (SHA-256) after your first build and commit it so
Android can verify the TWA and hide the URL bar.

## 4. Install the app

### Android (APK or PWA)
- **APK**: Download `auralx.apk` from the latest GitHub Release and open it.
- **PWA**: Open the site in Chrome and tap "Install" in the banner.

### iOS
Open in Safari, tap the Share button → **Add to Home Screen**.

### Desktop (Chrome/Edge)
Open the site, click the install icon in the address bar.

## 5. Updating the app

The PWA updates automatically via the service worker.
For Android, bump `twa-manifest.json` version codes and push a new tag —
the APK is rebuilt by CI and users can download the new release.

---

## Repo layout

```
src/                      Next.js app (web UI + API routes)
public/                   Static assets, manifest, service worker, assetlinks
.github/workflows/        CI: deploy web, build APK, release APK
twa-manifest.json         Bubblewrap config for the Android TWA
public/sw.js              Service worker (shell cache + ad-block)
```

## Cloudflare Worker backend

All catalog/search/stream calls proxy through
`https://muzii.mn-bots.workers.dev`. If you want to self-host the Worker,
drop a comment in the repo — it's a single-file TypeScript Worker and
can be pointed at your own JioSaavn / YouTube Music keys.
