"use client";

import { useState, useEffect } from "react";
import { XIcon, InstallIcon, ShieldIcon, MusicIcon } from "./icons";
import { usePlayer } from "@/lib/playerStore";
import { RELEASES_URL } from "@/lib/api";

export function InstallBanner() {
  const show = usePlayer(s => s.showInstallBanner);
  const dismiss = usePlayer(s => s.dismissInstallBanner);
  const [isIOS, setIsIOS] = useState(false);
  const [isStandalone, setIsStandalone] = useState(false);
  const [showInstructions, setShowInstructions] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    // Detect iOS
    const ua = window.navigator.userAgent;
    setIsIOS(/iPad|iPhone|iPod/.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1));
    // Standalone / already installed
    setIsStandalone(
      window.matchMedia("(display-mode: standalone)").matches ||
      (window.navigator as any).standalone === true,
    );
  }, []);

  if (!show || isStandalone) return null;

  return (
    <div className="relative border-b border-white/10 bg-gradient-to-r from-[#fa2d48]/20 via-[#ff6a00]/20 to-[#fa2d48]/20 px-4 py-2 text-sm md:px-10">
      <div className="flex items-center gap-3">
        <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#fa2d48] text-white">
          <InstallIcon size={14} />
        </div>
        <div className="min-w-0 flex-1">
          <button
            onClick={() => setShowInstructions(v => !v)}
            className="flex w-full items-center gap-2 text-left text-white"
          >
            <span className="font-semibold">Install AuralX</span>
            <span className="hidden truncate text-white/80 sm:inline">
              {isIOS ? "Tap Share · Add to Home Screen" : "Get the icon, full-screen, offline playback, no browser bar."}
            </span>
            <span className="truncate text-white/80 sm:hidden">Tap for install steps</span>
          </button>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {!isIOS && (
            <a
              href={RELEASES_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="hidden rounded-full bg-white/10 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-white/20 md:inline-block"
            >
              APK
            </a>
          )}
          <div className="hidden items-center gap-1 rounded-full bg-black/30 px-2 py-0.5 text-xs text-white/80 md:flex">
            <ShieldIcon size={12} /> Ad blocker on
          </div>
          <button
            onClick={dismiss}
            className="rounded-full p-1 text-white/70 hover:bg-white/10 hover:text-white"
            aria-label="Dismiss"
          >
            <XIcon size={16} />
          </button>
        </div>
      </div>

      {showInstructions && (
        <div className="mt-3 rounded-lg bg-black/40 p-4 text-xs text-white/80">
          {isIOS ? (
            <div>
              <div className="mb-2 flex items-center gap-2 text-sm font-semibold text-white">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"/><polyline points="16 6 12 2 8 6"/><line x1="12" y1="2" x2="12" y2="15"/></svg>
                Install on iPhone / iPad
              </div>
              <ol className="list-decimal space-y-1 pl-5">
                <li>Open this page in Safari.</li>
                <li>Tap the Share button (square with up arrow) at the bottom.</li>
                <li>Tap <strong>Add to Home Screen</strong>.</li>
                <li>Confirm — AuralX appears on your home screen and works offline.</li>
              </ol>
              <p className="mt-2 text-white/60">iOS doesn't let sites install themselves — this is the only way, and it works exactly the same afterwards.</p>
            </div>
          ) : (
            <div>
              <div className="mb-2 flex items-center gap-2 text-sm font-semibold text-white">
                <InstallIcon size={16} /> Install on Android / Desktop Chrome
              </div>
              <ol className="list-decimal space-y-1 pl-5">
                <li>Open this site in Chrome.</li>
                <li>Look for the install prompt in the address bar, or open the browser menu ⋮</li>
                <li>Tap <strong>Install app</strong> / <strong>Install AuralX</strong>.</li>
              </ol>
              <p className="mt-2 text-white/60">
                Prefer an APK?{" "}
                <a
                  href={RELEASES_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-semibold text-white underline hover:text-[#ff8a9a]"
                >
                  Download auralx.apk
                </a>{" "}
                from the latest release. It's a work in progress.
                Both installs give you: separate icon, full-screen, background play, lock-screen controls, and offline cache.
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
