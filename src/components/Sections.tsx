"use client";

import { useState } from "react";
import {
  AlertTriangle,
  ArrowUpFromLine,
  Check,
  Download,
  Headphones,
  Minus,
  Share2,
  Smartphone,
  Terminal,
} from "lucide-react";
import { Logo, Wordmark } from "@/components/ui";

export type InstallState = "available" | "installed" | "ios" | "unsupported";

/** Where the release pipeline publishes muzii.apk (see DEPLOY.md). */
const RELEASES =
  (import.meta.env.VITE_RELEASES_URL as string | undefined) ??
  "https://github.com/LEOTG70/auralx/releases/latest";

const FEATURES: { n: string; title: string; body: string; tag: string }[] = [
  {
    n: "01",
    title: "Ad-free",
    body: "No audio ads, no banners, no interruptions. Ever. The player is the product — there is no ad slot to sell.",
    tag: "always",
  },
  {
    n: "02",
    title: "Background play",
    body: "Music keeps going with the screen off. Lock-screen and headset controls work, including pause, skip and the seek bar.",
    tag: "system media session",
  },
  {
    n: "03",
    title: "Sleep timer",
    body: "15, 30, 45 or 60 minutes, or “end of track”. Music pauses rather than stops, so you can pick it back up from the notification whenever you wake.",
    tag: "pauses, never stops",
  },
  {
    n: "04",
    title: "Listens to you",
    body: "Your home screen learns: top songs, recently played, and an On repeat station built from what you actually keep playing.",
    tag: "on-device signal",
  },
  {
    n: "05",
    title: "Keeps the feel",
    body: "Play a melody and you get melodies — not a thumping remix three songs later. Stations respect the mood of the track you started from.",
    tag: "mood-stable",
  },
  {
    n: "06",
    title: "Jam",
    body: "Start a room from whatever is playing and share the code. Everyone hears the same song, at the same second.",
    tag: "6-letter code",
  },
  {
    n: "07",
    title: "Your languages",
    body: "Pick your languages once; the feed stays in them. Search still reaches everything, in every language.",
    tag: "feed filter",
  },
  {
    n: "08",
    title: "Never repeats",
    body: "The same song never comes back mid-session, and different uploads of one song count as one song.",
    tag: "dedupe by recording",
  },
  {
    n: "09",
    title: "Shuffle and repeat",
    body: "Randomise a queue, or loop the whole list or one song. Shuffle keeps your original order intact underneath.",
    tag: "queue control",
  },
  {
    n: "10",
    title: "Liked Songs",
    body: "Everything you've liked, in one place in Library, ready to play — including the albums those likes came from.",
    tag: "library",
  },
  {
    n: "11",
    title: "Picks up where you left off",
    body: "Close the app and your queue and position are still there when you come back. Same device, same session state.",
    tag: "persisted",
  },
  {
    n: "12",
    title: "Yours",
    body: "Likes and dislikes live on your device and shape every station after them. Nothing is sold to anyone.",
    tag: "local first",
  },
];

const ISSUES: { title: string; body: string; severity: "known" | "in progress" }[] = [
  {
    title: "Jam rooms cap at 8 listeners",
    body: "The WebRTC mesh gets unstable past eight peers. Room codes still work fine below that; a relay is on the roadmap.",
    severity: "in progress",
  },
  {
    title: "“End of track” is unavailable on stations",
    body: "Stations are open-ended, so the sleep timer only offers the fixed 15/30/45/60 minute options there.",
    severity: "known",
  },
  {
    title: "Offline cache holds about 200 tracks",
    body: "Everything queued is cached first, then the oldest entries are evicted. Long flights with a 400-track queue will lose the tail.",
    severity: "in progress",
  },
  {
    title: "iOS lock-screen artwork can lag",
    body: "Safari updates the Now Playing artwork one track behind on some iOS builds. Audio and position are always correct.",
    severity: "known",
  },
  {
    title: "muzii.apk does not auto-update",
    body: "The APK track is a work in progress: Android 8.0+ (API 26), built and signed by GitHub Actions on every tag. Install the PWA instead if you want updates pushed automatically.",
    severity: "in progress",
  },
];

export default function Sections({
  installState,
  onInstall,
}: {
  installState: InstallState;
  onInstall: () => void;
}) {
  return (
    <div className="mx-auto max-w-[1440px] px-5 pb-16 sm:px-8 lg:px-12">
      {/* ── what you get: numbered spec sheet ─────────────────────────── */}
      <section id="features" className="scroll-mt-8">
        <div className="flex flex-wrap items-end justify-between gap-6 border-b border-line pb-5">
          <div>
            <p className="label text-[9px]">What you get</p>
            <h2 className="mt-3 font-display text-[clamp(2.1rem,5vw,3.6rem)] font-bold leading-[0.95] tracking-[-0.03em]">
              Twelve things,
              <span className="text-mint"> no asterisks.</span>
            </h2>
          </div>
          <p className="max-w-[38ch] text-[13px] leading-relaxed text-muted">
            Every item below ships in the web app and in the Android build. Nothing here is
            a roadmap item.
          </p>
        </div>

        <div>
          {FEATURES.map((feature) => (
            <div
              key={feature.n}
              className="group grid grid-cols-1 gap-x-8 gap-y-2 border-b border-line py-6 transition-colors hover:bg-panel/50 md:grid-cols-12"
            >
              <div className="flex items-baseline gap-4 md:col-span-5">
                <span className="num text-[13px] text-mint/70 transition-colors group-hover:text-mint">
                  {feature.n}
                </span>
                <h3 className="font-display text-[21px] font-bold leading-tight tracking-[-0.015em] sm:text-[25px]">
                  {feature.title}
                </h3>
              </div>
              <p className="text-[13.5px] leading-relaxed text-muted md:col-span-5">
                {feature.body}
              </p>
              <div className="md:col-span-2 md:text-right">
                <span className="label inline-block rounded-full border border-line px-2.5 py-1 text-[8.5px]">
                  {feature.tag}
                </span>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* ── install ──────────────────────────────────────────────────── */}
      <section id="install" className="mt-24 scroll-mt-8">
        <div className="border-b border-line pb-5">
          <p className="label text-[9px]">Get AuralX on any device</p>
          <h2 className="mt-3 font-display text-[clamp(2.1rem,5vw,3.6rem)] font-bold leading-[0.95] tracking-[-0.03em]">
            No store. <span className="text-mint">No APK required.</span>
          </h2>
        </div>

        <div className="mt-10 grid gap-10 lg:grid-cols-[minmax(0,1fr)_320px]">
          <div className="space-y-8">
            <InstallStep
              n="A"
              icon={<Smartphone size={16} />}
              title="Android or desktop Chrome"
              body="Open the site and tap Install in the banner at the top. It gets its own icon, opens full-screen without the browser bar, and keeps working when your connection drops."
              action={
                <button
                  onClick={onInstall}
                  disabled={installState === "installed"}
                  className="flex items-center gap-2 rounded-full bg-mint px-5 py-2.5 text-[12.5px] font-bold text-ink transition-opacity hover:opacity-90 disabled:opacity-40"
                >
                  {installState === "installed" ? <Check size={15} /> : <Download size={15} />}
                  {installState === "installed" ? "Installed" : "Install AuralX"}
                </button>
              }
              note={
                installState === "unsupported"
                  ? "Your browser doesn't expose an install prompt — use “Add to Home Screen” from the browser menu instead."
                  : "Uses the browser's own install prompt. Nothing is downloaded from a store."
              }
            />

            <InstallStep
              n="B"
              icon={<Share2 size={16} />}
              title="iPhone and iPad"
              body="Open it in Safari, tap the Share button, then Add to Home Screen. iOS doesn't let sites install themselves — this is the only way, and it works exactly the same afterwards."
              action={<ShareSheetMock />}
              note="Full screen, offline cache, lock-screen controls — identical to the Android install once it is on your home screen."
            />

            <InstallStep
              n="C"
              icon={<Terminal size={16} />}
              title="Prefer an APK?"
              body="Every release carries a single muzii.apk: a Kotlin + Jetpack Compose build of the same player, talking to the same Cloudflare Worker, with background play and lock-screen controls. Tag a release and GitHub Actions builds, signs and attaches it — see Known issues below."
              action={
                <div className="flex flex-wrap items-center gap-3">
                  <a
                    href={RELEASES}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center gap-2 rounded-full border border-line px-5 py-2.5 text-[12.5px] font-bold text-text transition-colors hover:border-mint/60"
                  >
                    <ArrowUpFromLine size={15} />
                    muzii.apk · GitHub Releases
                  </a>
                  <span className="label text-[8.5px]">android 8.0+ · signed in ci</span>
                </div>
              }
              note="Built by .github/workflows/android.yml — git tag v1.4.0 && git push --tags produces the APK and attaches it to the release. Same account-free model: likes, dislikes and queue live on the device."
            />
          </div>

          {/* phone mock */}
          <div className="relative mx-auto w-[260px]">
            <div className="relative overflow-hidden rounded-[38px] border border-line bg-gradient-to-b from-raised to-ink p-3 shadow-2xl shadow-black/60">
              <div className="rounded-[30px] border border-line/70 bg-ink px-4 pb-6 pt-16">
                <div className="flex items-start gap-3">
                  <div className="rounded-[14px] border border-line bg-panel p-2">
                    <Logo size={38} />
                  </div>
                  <div className="pt-1">
                    <Wordmark className="text-[15px]" />
                    <p className="text-[9.5px] leading-tight text-muted">
                      Installed · opens full screen
                    </p>
                  </div>
                </div>
                <div className="mt-5 rounded-2xl border border-mint/30 bg-mint/10 p-3">
                  <p className="label text-[8px] text-mint">now playing</p>
                  <p className="mt-1 truncate text-[11px] font-bold text-text">Neon Monsoon</p>
                  <p className="truncate text-[9.5px] text-muted">Kaavya Rao · background play on</p>
                  <div className="mt-2.5 h-1 rounded-full bg-line">
                    <div className="h-1 w-2/3 rounded-full bg-mint" />
                  </div>
                </div>
                <div className="mt-4 flex items-center gap-2 text-[9px] text-muted">
                  <Headphones size={11} /> headset controls work
                  <Minus size={10} className="ml-auto text-line" />
                </div>
              </div>
            </div>
            <p className="label mt-4 text-center text-[8.5px]">
              the installed app · aurora display
            </p>
          </div>
        </div>
      </section>

      {/* ── known issues ─────────────────────────────────────────────── */}
      <section id="issues" className="mt-24 scroll-mt-8">
        <div className="flex flex-wrap items-end justify-between gap-6 border-b border-line pb-5">
          <div>
            <p className="label text-[9px] text-amber">Known issues</p>
            <h2 className="mt-3 font-display text-[clamp(2.1rem,5vw,3.6rem)] font-bold leading-[0.95] tracking-[-0.03em]">
              Shipped, <span className="text-amber">not finished.</span>
            </h2>
          </div>
          <p className="max-w-[36ch] text-[13px] leading-relaxed text-muted">
            AuralX is built in the open. Everything below is reproducible on the current
            build (v1.4.0).
          </p>
        </div>

        <div className="mt-8 grid gap-4 md:grid-cols-2">
          {ISSUES.map((issue) => (
            <div
              key={issue.title}
              className="rounded-2xl border border-line bg-panel/70 p-5 transition-colors hover:border-amber/40"
            >
              <div className="flex items-start gap-3">
                <AlertTriangle size={16} className="mt-0.5 shrink-0 text-amber" />
                <div>
                  <h3 className="text-[15px] font-bold leading-snug">{issue.title}</h3>
                  <p className="mt-2 text-[12.5px] leading-relaxed text-muted">{issue.body}</p>
                  <span className="label mt-3 inline-block rounded-full border border-amber/40 px-2.5 py-1 text-[8px] text-amber">
                    {issue.severity}
                  </span>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* ── footer ───────────────────────────────────────────────────── */}
      <footer className="mt-24 border-t border-line pt-10">
        <div className="flex flex-wrap items-start justify-between gap-10">
          <div className="max-w-[42ch]">
            <div className="flex items-center gap-2.5">
              <Logo size={32} />
              <Wordmark className="text-[22px]" />
            </div>
            <p className="mt-4 text-[13px] leading-relaxed text-muted">
              An ad-free player with background play, Jam rooms and a feed that stays in your
              languages. Runs as a web app, installs like a native app, and ships as
              muzii.apk for people who want one.
            </p>
            <p className="label mt-5 text-[8.5px]">
              edge: cloudflare worker · v1.4.0 · no store, no apk required
            </p>
          </div>

          <div className="flex gap-12">
            <FooterColumn
              title="App"
              links={[
                { label: "Home", href: "#home" },
                { label: "Liked Songs", href: "#liked" },
                { label: "What you get", href: "#features" },
              ]}
            />
            <FooterColumn
              title="Get it"
              links={[
                { label: "Install", href: "#install" },
                { label: "muzii.apk", href: "#install" },
                { label: "Known issues", href: "#issues" },
              ]}
            />
          </div>
        </div>

        <p className="mt-10 border-t border-line pt-6 text-[11px] text-muted/70">
          © {new Date().getFullYear()} AuralX. Every track on this page is synthesised locally
          in your browser — no third-party audio, no tracking pixels, no ad network to block.
        </p>
      </footer>
    </div>
  );
}

function InstallStep({
  n,
  icon,
  title,
  body,
  action,
  note,
}: {
  n: string;
  icon: React.ReactNode;
  title: string;
  body: string;
  action: React.ReactNode;
  note: string;
}) {
  return (
    <div className="grid gap-5 border-t border-line pt-6 sm:grid-cols-[64px_minmax(0,1fr)]">
      <div>
        <div className="flex h-11 w-11 items-center justify-center rounded-full border border-mint/40 bg-mint/10 text-mint">
          {icon}
        </div>
        <p className="label mt-2 text-[9px]">route {n}</p>
      </div>
      <div>
        <h3 className="font-display text-[22px] font-bold leading-tight tracking-[-0.015em]">
          {title}
        </h3>
        <p className="mt-2.5 max-w-[62ch] text-[13.5px] leading-relaxed text-muted">{body}</p>
        <div className="mt-4">{action}</div>
        <p className="mt-3 text-[11.5px] leading-relaxed text-muted/80">{note}</p>
      </div>
    </div>
  );
}

function ShareSheetMock() {
  return (
    <div className="w-full max-w-[320px] rounded-2xl border border-line bg-raised p-3">
      <div className="flex items-center gap-2 border-b border-line pb-2.5">
        <Share2 size={13} className="text-mint" />
        <p className="label text-[8px]">safari · share sheet</p>
      </div>
      <div className="mt-2 flex items-center gap-2.5 rounded-xl border border-mint/40 bg-mint/10 px-3 py-2.5">
        <div className="rounded-lg border border-line bg-panel p-1">
          <Logo size={18} />
        </div>
        <div>
          <p className="text-[11px] font-bold text-text">Add to Home Screen</p>
          <p className="text-[9.5px] text-muted">auralx.app · installs like an app</p>
        </div>
        <Check size={14} className="ml-auto text-mint" />
      </div>
      <p className="mt-2 px-1 text-[10px] leading-relaxed text-muted">
        Scroll the share sheet one row down — it sits under “Copy”.
      </p>
    </div>
  );
}

function FooterColumn({
  title,
  links,
}: {
  title: string;
  links: { label: string; href: string }[];
}) {
  return (
    <div>
      <p className="label text-[9px]">{title}</p>
      <ul className="mt-3 space-y-2">
        {links.map((link) => (
          <li key={link.label}>
            <a
              href={link.href}
              className="text-[12.5px] text-muted transition-colors hover:text-mint"
            >
              {link.label}
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function InstallBanner({
  installState,
  onInstall,
  onDismiss,
}: {
  installState: InstallState;
  onInstall: () => void;
  onDismiss: () => void;
}) {
  const [expanded] = useState(true);
  if (!expanded) return null;

  const copy: Record<InstallState, { label: string; body: string; cta: string }> = {
    available: {
      label: "Install AuralX",
      body: "Tap Install — it gets its own icon, opens full-screen and keeps working offline.",
      cta: "Install",
    },
    installed: {
      label: "AuralX is installed",
      body: "You're running the full-screen app. Music keeps playing in the background.",
      cta: "Installed",
    },
    ios: {
      label: "iPhone? Two taps in Safari",
      body: "Share → Add to Home Screen. iOS doesn't let sites install themselves; it works the same afterwards.",
      cta: "How",
    },
    unsupported: {
      label: "Add AuralX to your home screen",
      body: "Use your browser menu → Install app / Add to Home Screen. It keeps working when your connection drops.",
      cta: "Details",
    },
  };

  const info = copy[installState];

  return (
    <div className="relative z-50 overflow-hidden border-b border-mint/25 bg-gradient-to-r from-mint/15 via-panel to-violet/15">
      <div className="pointer-events-none absolute inset-0 opacity-60">
        <div className="sweep h-full w-1/3 bg-gradient-to-r from-transparent via-mint/15 to-transparent" />
      </div>
      <div className="relative flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-2.5 sm:px-6">
        <span className="label rounded-full border border-mint/40 px-2.5 py-1 text-[8px] text-mint">
          {info.label}
        </span>
        <p className="min-w-0 flex-1 text-[12px] text-text/90">{info.body}</p>
        <div className="flex items-center gap-2">
          <button
            onClick={onInstall}
            className="rounded-full bg-mint px-4 py-1.5 text-[11.5px] font-bold text-ink transition-opacity hover:opacity-90"
          >
            {info.cta}
          </button>
          <a
            href="#install"
            className="rounded-full border border-line px-3.5 py-1.5 text-[11.5px] font-semibold text-muted transition-colors hover:text-text"
          >
            All ways to install
          </a>
          <button
            onClick={onDismiss}
            aria-label="Dismiss install banner"
            className="rounded-full p-1.5 text-muted hover:text-text"
          >
            <Minus size={14} />
          </button>
        </div>
      </div>
    </div>
  );
}
