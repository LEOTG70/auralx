# Deploy & release guide

Everything in this repo deploys from GitHub Actions. You can push the same
codebase to:

- **Vercel / Netlify / Render** (full Next.js, server-rendered, stream proxy)
- **Cloudflare Pages** via `@cloudflare/next-on-pages`
- **GitHub Pages** (static export — the stream proxy still points to the
  Cloudflare Worker, so playback works even with a static host)
- **Android** as a native APK (TWA) — built by Bubblewrap in CI

## One-time setup in GitHub

1. Push this repo to GitHub.
2. Add these **Actions secrets** (Settings → Secrets and variables → Actions):

   | Secret              | Value                                   |
   |---------------------|-----------------------------------------|
   | `KEYSTORE_BASE64`   | Output of `base64 -w 0 auralx.keystore` |
   | `KEYSTORE_PASSWORD` | keystore password                       |
   | `KEY_ALIAS`         | `auralx`                                |
   | `KEY_PASSWORD`      | key password                            |

3. *(Optional)* Add a **repository variable**:
   - `PRODUCTION_URL` — e.g. `https://auralx.app` (used by the APK workflow
     so the TWA points at your real deploy).
   - `NEXT_PUBLIC_BASE_PATH` — set this to `/your-repo-name` if you deploy
     to GitHub Pages without a custom domain.

## Generate the signing key

```bash
keytool -genkey -v \
  -keystore auralx.keystore \
  -alias auralx \
  -keyalg RSA -keysize 2048 -validity 10000
```

Then encode it to base64 for the secret:

```bash
base64 -w 0 auralx.keystore | pbcopy   # macOS
# or
base64 -w 0 auralx.keystore            # Linux — copy the output
```

After the first APK build, grab the SHA-256 fingerprint from the workflow
log ("SHA-256 cert fingerprint: …") and paste it into
`public/.well-known/assetlinks.json`. Commit that file and re-deploy the
web app — otherwise Android shows the URL bar the first time you open
the APK.

## Cut an APK release

```bash
git tag v1.0.0
git push origin v1.0.0
```

The `build-apk.yml` workflow will:

1. Build the Next.js app.
2. Install JDK + Android SDK + Bubblewrap.
3. Write the keystore from your secret.
4. Generate a TWA pointing at `$PRODUCTION_URL`.
5. Build and sign the APK.
6. Create a GitHub Release with `auralx.apk` attached.

You can also run it on pull requests or manual dispatch to get an
unsigned debug APK from the **Artifacts** section.

## Deploy the web app

### Vercel (easiest)

1. Go to <https://vercel.com/new> and import the repo.
2. Leave all settings at default.
3. After the first deploy, set `PRODUCTION_URL` to your Vercel URL (or
   the custom domain you attach), then push a new tag to build an APK
   that points at it.

### Cloudflare Pages

1. Connect the repo in Cloudflare Pages.
2. Build command: `npx @cloudflare/next-on-pages`.
3. Output directory: `.vercel/output/static`.
4. Add an env var `NODE_VERSION=20`.

### GitHub Pages

The `deploy-pages.yml` workflow handles this. Enable Pages in repo
settings and select "GitHub Actions" as the source. Note that the
`/api/stream/[id]` proxy is a dynamic route — on Pages the client
streams directly from the Cloudflare Worker (`muzii.mn-bots.workers.dev`)
which already supports CORS + Range requests.

## Install the APK on your phone

1. Download `auralx.apk` from the latest GitHub Release.
2. On Android: open it and allow "Install from unknown sources" when prompted.
3. The app opens full-screen, with its own icon, no browser bar, and
   supports background audio + lock-screen controls via the PWA audio
   session.

iOS users can't install APKs — they should open the site in Safari and
tap Share → Add to Home Screen. They get an identical experience.

## Updating the app

- The PWA auto-updates via the service worker when you ship a new build.
- For Android, bump the `appVersionCode` in `twa-manifest.json`, push a
  new tag `v1.1.0`, and distribute the new APK.
