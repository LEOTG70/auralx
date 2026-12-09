# AuralX

Ad-free music with background play, a sleep timer, Jam rooms and a feed that
stays in your languages. It is a website that installs like an app — and ships
as `muzii.apk` for people who want one.

**No store. No APK required.**

| Platform | How |
| --- | --- |
| Android / desktop Chrome | open the site → **Install** in the banner at the top |
| iPhone / iPad | Safari → Share → **Add to Home Screen** |
| Android (APK) | grab `muzii.apk` from [Releases](../../releases/latest) |

Installed, it gets its own icon, opens full-screen without the browser bar,
keeps playing with the screen off, and keeps working when your connection drops.

## What you get

Ad-free (the worker's ad blocker is on) · background play with lock-screen and
headset controls · sleep timer that pauses rather than stops · an On repeat
station built from what you actually keep playing · Jam rooms with a shareable
six-letter code · your languages, once · never repeats mid-session · shuffle and
repeat · Liked Songs · queue and position survive closing the app · likes and
dislikes stay on your device.

## Stack

- **API** — `worker/` is the Cloudflare Worker the player talks to (catalogue,
  ad-blocked streaming, playlists + import, radio, Jam Durable Objects).
  Vendored from [MNTGXO/Muzii](https://github.com/MNTGXO/Muzii) (MIT) and
  deployable as `auralx-api` — see [worker/README.md](./worker/README.md)
- **Web app** — Next.js (App Router) + Tailwind, PWA manifest + service worker
- **Player** — streamed from the Muzii Cloudflare Worker; a Web Audio synth
  renders anything the edge cannot stream, so the meters never stop
- **API** — `src/app/api/*` proxies the worker (catalogue, search, playlists,
  radio, stream, jam) and keeps your state in Postgres via Drizzle
- **Android** — Kotlin + Jetpack Compose shell in `android/`, MediaSession
  foreground service for background play and lock-screen controls

## Develop

```bash
npm install
cp .env.example .env        # set DATABASE_URL
npx drizzle-kit push
npm run dev                 # http://localhost:3000
```

## Deploy & release

Full runbook in [DEPLOY.md](./DEPLOY.md). Short version:

```bash
git push -u origin main     # Deploy workflow → Cloudflare Workers
git tag v1.4.0 && git push --tags
                            # Android workflow → muzii.apk on the GitHub Release
```

## Alternative UI / build

If you prefer the Apple-Music-style UI with a Bubblewrap TWA APK build (instead of
the Jetpack Compose native Android shell), see the [`apple-ui-twa`][ui-branch]
branch — same backend, different frontend + APK pipeline.

[ui-branch]: https://github.com/LEOTG70/auralx/tree/apple-ui-twa
