"use client";

import { useEffect, useRef, useState } from "react";
import { Heart, Play, ThumbsDown } from "lucide-react";
import type { AudioEngine } from "@/lib/audio";
import { fmtDur, fmtTime, langLabel, type Track } from "@/lib/types";

/* ── identity ─────────────────────────────────────────────────────────── */

// Unique paint-server id per instance: several Logos mount at once (desktop
// sidebar, mobile chrome, install mockups) and a shared static gradient id can
// resolve to the copy inside the `display:none` sidebar on small screens.
let logoSeq = 0;

export function Logo({ size = 28 }: { size?: number }) {
  const gid = `ax-mark-${++logoSeq}`;
  return (
    <svg width={size} height={size} viewBox="0 0 128 128" aria-hidden="true" className="shrink-0">
      <defs>
        <linearGradient id={gid} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#5EE7C4" />
          <stop offset="1" stopColor="#8A7BFF" />
        </linearGradient>
      </defs>
      <rect width="128" height="128" rx="30" fill="#12141C" />
      <rect x="6" y="6" width="116" height="116" rx="26" fill="none" stroke="#2C3142" strokeWidth="3" />
      <g fill="none" stroke={`url(#${gid})`} strokeWidth="9" strokeLinecap="round">
        <path d="M22 84 C 38 22, 54 22, 64 64 C 74 106, 90 106, 106 44" />
        <path d="M22 60 C 38 92, 54 92, 64 64 C 74 36, 90 36, 106 84" opacity="0.55" />
      </g>
    </svg>
  );
}

export function Wordmark({ className = "" }: { className?: string }) {
  return (
    <span className={`font-display text-[19px] font-bold tracking-[-0.02em] ${className}`}>
      Aural<span className="text-mint">X</span>
    </span>
  );
}

/* ── artwork with a designed fallback (the worker's gradientSeed) ─────── */

export function Artwork({
  src,
  alt = "",
  seed = 0,
  className = "",
  rounded = "rounded-lg",
}: {
  src?: string;
  alt?: string;
  seed?: number;
  className?: string;
  rounded?: string;
}) {
  const [failed, setFailed] = useState(!src);
  const hue = Math.abs(Math.round(seed)) % 360;

  if (failed) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={`relative overflow-hidden ${rounded} ${className}`}
        style={{
          background: `linear-gradient(145deg, hsl(${hue} 58% 28%), hsl(${(hue + 52) % 360} 52% 11%))`,
        }}
      >
        <svg viewBox="0 0 48 48" className="absolute inset-0 h-full w-full opacity-45">
          <path
            d="M4 30 C 11 14, 18 14, 24 23 C 30 32, 37 32, 44 17"
            fill="none"
            stroke="#5EE7C4"
            strokeWidth="1.4"
            strokeLinecap="round"
          />
          <path
            d="M4 22 C 11 34, 18 34, 24 25 C 30 16, 37 16, 44 29"
            fill="none"
            stroke="#8A7BFF"
            strokeWidth="1.2"
            strokeLinecap="round"
            opacity="0.8"
          />
        </svg>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      loading="lazy"
      onError={() => setFailed(true)}
      className={`object-cover ${rounded} ${className}`}
    />
  );
}

/* ── meters ───────────────────────────────────────────────────────────── */

export function EqBars({ active, tone = "text-mint" }: { active: boolean; tone?: string }) {
  return (
    <span className={`flex h-3.5 items-end gap-[2px] ${tone}`} aria-hidden="true">
      {[0, 1, 2, 3].map((i) => (
        <span
          key={i}
          className={`w-[2px] rounded-full bg-current ${active ? "eq-bar" : ""}`}
          style={{
            height: `${[60, 100, 45, 80][i]}%`,
            animationDelay: `${i * 130}ms`,
            opacity: active ? 1 : 0.35,
          }}
        />
      ))}
    </span>
  );
}

/**
 * Metering display. Driven by the Web Audio analyser when the synth is
 * rendering, and by a procedural envelope while a streamed track plays.
 */
export function Visualizer({
  engine,
  active = false,
  className = "",
  bars = 48,
  mirrored = true,
}: {
  engine: AudioEngine | null;
  active?: boolean;
  className?: string;
  bars?: number;
  mirrored?: boolean;
}) {
  const ref = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let raf = 0;
    let t = 0;

    const draw = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      if (w === 0 || h === 0) {
        raf = requestAnimationFrame(draw);
        return;
      }
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);

      const data = engine?.getLevels() ?? null;
      const gradient = ctx.createLinearGradient(0, h, 0, 0);
      gradient.addColorStop(0, "#5EE7C4");
      gradient.addColorStop(0.65, "#8A7BFF");
      gradient.addColorStop(1, "#8A7BFF");
      ctx.fillStyle = gradient;

      const gap = 3;
      const barW = Math.max(1.5, (w - gap * (bars - 1)) / bars);
      const energy = active || (data ? true : false) ? 1 : 0.55;

      for (let i = 0; i < bars; i++) {
        const sample = data ? data[Math.floor((i / bars) * data.length * 0.72)] / 255 : 0;
        const procedural =
          (0.2 + 0.16 * Math.sin(i * 0.42 + t * 1.6) + 0.1 * Math.sin(i * 0.17 - t * 1.1)) *
          energy;
        const value = Math.max(procedural, Math.pow(sample, 1.15) * 1.1);
        const barH = Math.max(2, value * h);
        const x = i * (barW + gap);
        const y = mirrored ? (h - barH) / 2 : h - barH;
        ctx.fillRect(x, y, barW, barH);
      }

      t += 0.016;
      raf = requestAnimationFrame(draw);
    };

    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [engine, bars, mirrored, active]);

  return <canvas ref={ref} className={className} aria-hidden="true" />;
}

/* ── rows & cards ─────────────────────────────────────────────────────── */

export function TrackRow({
  track,
  index,
  isCurrent,
  isPlaying,
  liked,
  disliked,
  onPlay,
  onLike,
  onDislike,
  dense = false,
}: {
  track: Track;
  index: number;
  isCurrent: boolean;
  isPlaying: boolean;
  liked: boolean;
  disliked: boolean;
  onPlay: (track: Track) => void;
  onLike: (track: Track) => void;
  onDislike: (track: Track) => void;
  dense?: boolean;
}) {
  return (
    <div
      className={`group relative flex items-center gap-3 rounded-xl px-3 py-2 transition-colors ${
        isCurrent ? "bg-raised" : "hover:bg-raised/70"
      }`}
    >
      <button
        onClick={() => onPlay(track)}
        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-ink/60 text-muted transition-colors hover:text-mint"
        aria-label={`Play ${track.title}`}
      >
        <span className="num text-xs tabular-nums group-hover:hidden">
          {isCurrent && isPlaying ? <EqBars active /> : String(index + 1).padStart(2, "0")}
        </span>
        <Play size={15} className="hidden group-hover:block" fill="currentColor" />
      </button>

      {!dense && (
        <Artwork
          src={track.cover}
          seed={track.gradientSeed}
          alt={`${track.album} artwork`}
          className="hidden h-10 w-10 sm:block"
          rounded="rounded-md"
        />
      )}

      <div className="min-w-0 flex-1">
        <p className={`truncate text-[13.5px] font-semibold ${isCurrent ? "text-mint" : "text-text"}`}>
          {track.title}
        </p>
        <p className="truncate text-[11.5px] text-muted">
          {track.artist} · {track.album} ·{" "}
          <span className="font-display tracking-wide">{langLabel(track.language)}</span>
          {track.source === "worker" && (
            <span className="ml-1.5 rounded-full border border-line px-1.5 py-px font-display text-[8px] uppercase tracking-[0.16em] text-mint/80">
              edge
            </span>
          )}
        </p>
      </div>

      <div
        className={`flex items-center gap-1 transition-opacity max-md:opacity-100 ${
          dense ? "hidden" : "opacity-0 focus-within:opacity-100 group-hover:opacity-100"
        }`}
      >
        <button
          onClick={() => onDislike(track)}
          aria-label={`Not for me: ${track.title}`}
          className={`rounded-md p-1.5 transition-colors ${disliked ? "text-amber" : "text-muted hover:text-text"}`}
        >
          <ThumbsDown size={15} fill={disliked ? "currentColor" : "none"} />
        </button>
        <button
          onClick={() => onLike(track)}
          aria-label={`Like ${track.title}`}
          className={`rounded-md p-1.5 transition-colors ${liked ? "text-mint" : "text-muted hover:text-text"}`}
        >
          <Heart size={15} fill={liked ? "currentColor" : "none"} />
        </button>
      </div>

      <span className="num w-10 text-right text-[11.5px] text-muted">{fmtDur(track.seconds)}</span>
    </div>
  );
}

export function AlbumCard({
  cover,
  seed = 0,
  title,
  subtitle,
  eyebrow,
  onClick,
  badge,
}: {
  cover: string;
  seed?: number;
  title: string;
  subtitle: string;
  eyebrow?: string;
  onClick: () => void;
  badge?: string;
}) {
  return (
    <button onClick={onClick} className="group w-[168px] shrink-0 text-left sm:w-[192px]">
      <div className="relative overflow-hidden rounded-2xl bg-panel">
        <Artwork
          src={cover}
          seed={seed}
          alt={`${title} artwork`}
          rounded="rounded-none"
          className="aspect-square w-full transition-transform duration-500 group-hover:scale-[1.06]"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-ink/85 via-transparent to-transparent opacity-80" />
        {badge && (
          <span className="label absolute left-3 top-3 rounded-full bg-ink/80 px-2.5 py-1 text-[9px] text-mint">
            {badge}
          </span>
        )}
        <span className="absolute bottom-3 right-3 flex h-10 w-10 translate-y-2 items-center justify-center rounded-full bg-mint text-ink opacity-0 shadow-lg transition-all duration-300 group-hover:translate-y-0 group-hover:opacity-100">
          <Play size={16} fill="currentColor" />
        </span>
      </div>
      {eyebrow && <p className="label mt-3 text-[9px]">{eyebrow}</p>}
      <p className="mt-1 truncate text-[14px] font-bold leading-tight">{title}</p>
      <p className="truncate text-[12px] text-muted">{subtitle}</p>
    </button>
  );
}

export { fmtTime };
