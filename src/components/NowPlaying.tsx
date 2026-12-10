"use client";

import { useEffect, useRef, useState } from "react";
import {
  Clock3,
  Heart,
  ListMusic,
  Moon,
  Pause,
  Play,
  Repeat,
  Repeat1,
  Shuffle,
  SkipBack,
  SkipForward,
  ThumbsDown,
  Users,
  Volume2,
  VolumeX,
  X,
  Copy,
  Check,
  Radio,
} from "lucide-react";
import type { AudioEngine } from "@/lib/audio";
import { effectiveSeconds, fmtDur, fmtTime, type Track } from "@/lib/types";
import { Artwork, EqBars, Visualizer } from "@/components/ui";

export type SleepMode = "off" | "15" | "30" | "45" | "60" | "track";
export type RepeatMode = "off" | "all" | "one";

export type JamState = {
  code: string;
  name: string;
  listeners: number;
  trackKey: string;
} | null;

export default function NowPlaying({
  engine,
  current,
  playing,
  streaming,
  elapsed,
  volume,
  shuffle,
  repeat,
  liked,
  disliked,
  sleep,
  sleepEndsAt,
  sleepNote,
  jam,
  jamCodeInput,
  onJamCodeInput,
  onToggle,
  onNext,
  onPrev,
  onSeek,
  onVolume,
  onShuffle,
  onRepeat,
  onLike,
  onDislike,
  onSleep,
  onJamCreate,
  onJamJoin,
  onJamLeave,
  onOpenQueue,
}: {
  engine: AudioEngine | null;
  current: Track | null;
  playing: boolean;
  streaming: boolean;
  elapsed: number;
  volume: number;
  shuffle: boolean;
  repeat: RepeatMode;
  liked: boolean;
  disliked: boolean;
  sleep: SleepMode;
  sleepEndsAt: number | null;
  sleepNote: string | null;
  jam: JamState;
  jamCodeInput: string;
  onJamCodeInput: (v: string) => void;
  onToggle: () => void;
  onNext: () => void;
  onPrev: () => void;
  onSeek: (v: number) => void;
  onVolume: (v: number) => void;
  onShuffle: () => void;
  onRepeat: () => void;
  onLike: () => void;
  onDislike: () => void;
  onSleep: (mode: SleepMode) => void;
  onJamCreate: () => void;
  onJamJoin: () => void;
  onJamLeave: () => void;
  onOpenQueue: () => void;
}) {
  const [panel, setPanel] = useState<"none" | "sleep" | "jam">("none");
  const [copied, setCopied] = useState(false);
  const [now, setNow] = useState(Date.now());
  const rootRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (panel === "none" || !sleepEndsAt) return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [panel, sleepEndsAt]);

  useEffect(() => {
    if (!sleepEndsAt) return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [sleepEndsAt]);

  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setPanel("none");
      }
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, []);

  const secondsLeft = sleepEndsAt ? Math.max(0, Math.round((sleepEndsAt - now) / 1000)) : null;
  const progress = current ? Math.min(1, elapsed / current.seconds) : 0;

  return (
    <div
      ref={rootRef}
      className="relative z-40 border-t border-line bg-panel/95 backdrop-blur-xl"
    >
      {(sleepNote || jam) && (
        <div className="flex items-center gap-2 border-b border-line/60 px-4 py-1.5">
          {jam && (
            <span className="label flex items-center gap-1.5 text-[9px] text-violet">
              <Radio size={11} /> Jam {jam.code} · {jam.listeners} listening
            </span>
          )}
          {sleepNote && (
            <span className="label flex items-center gap-1.5 text-[9px] text-amber">
              <Moon size={11} /> {sleepNote}
            </span>
          )}
          <button
            onClick={onJamLeave}
            className="ml-auto text-[10px] text-muted underline-offset-2 hover:text-text hover:underline"
          >
            {jam ? "Leave room" : "Dismiss"}
          </button>
        </div>
      )}

      <div className="grid grid-cols-[1fr_auto] items-center gap-4 px-4 py-3 md:grid-cols-[minmax(0,1fr)_minmax(320px,520px)_minmax(0,1fr)]">
        {/* now playing identity */}
        <div className="flex min-w-0 items-center gap-3">
          <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-lg bg-raised">
            {current && (
              <Artwork
                src={current.cover}
                seed={current.gradientSeed}
                alt=""
                rounded="rounded-lg"
                className="h-full w-full"
              />
            )}
            {playing && (
              <span className="absolute inset-x-0 bottom-0 flex justify-center bg-ink/70 pb-1">
                <EqBars active tone="text-mint" />
              </span>
            )}
          </div>
          <div className="min-w-0">
            <p className="truncate text-[13px] font-bold">
              {current ? current.title : "Nothing playing"}
            </p>
            <p className="truncate text-[11px] text-muted">
              {current ? `${current.artist} · ${current.album}` : "Pick a track to start the session"}
            </p>
            {current && (
              <p className="label mt-0.5 flex items-center gap-1.5 text-[8px]">
                {streaming ? (
                  <>
                    <span className="inline-block h-1.5 w-1.5 rounded-full bg-mint shadow-[0_0_6px_#5ee7c4]" />
                    Muzii edge stream
                  </>
                ) : (
                  <>
                    <EqBars active tone="text-mint" />
                    AuralX Synth live
                  </>
                )}
              </p>
            )}
          </div>
          {current && (
            <div className="ml-2 hidden items-center gap-0.5 lg:flex">
              <button
                onClick={onDislike}
                aria-label="Not for me"
                className={`rounded-md p-1.5 ${disliked ? "text-amber" : "text-muted hover:text-text"}`}
              >
                <ThumbsDown size={15} fill={disliked ? "currentColor" : "none"} />
              </button>
              <button
                onClick={onLike}
                aria-label="Like"
                className={`rounded-md p-1.5 ${liked ? "text-mint" : "text-muted hover:text-text"}`}
              >
                <Heart size={15} fill={liked ? "currentColor" : "none"} />
              </button>
            </div>
          )}
        </div>

        {/* transport */}
        <div className="flex flex-col items-center gap-1.5">
          <div className="flex items-center gap-3">
            <button
              onClick={onShuffle}
              aria-label="Shuffle"
              aria-pressed={shuffle}
              className={`p-1.5 ${shuffle ? "text-mint" : "text-muted hover:text-text"}`}
            >
              <Shuffle size={16} />
            </button>
            <button onClick={onPrev} aria-label="Previous" className="p-1.5 text-text hover:text-mint">
              <SkipBack size={19} fill="currentColor" />
            </button>
            <button
              onClick={onToggle}
              aria-label={playing ? "Pause" : "Play"}
              className="flex h-11 w-11 items-center justify-center rounded-full bg-text text-ink transition-transform hover:scale-[1.06]"
            >
              {playing ? <Pause size={19} fill="currentColor" /> : <Play size={19} fill="currentColor" className="ml-0.5" />}
            </button>
            <button onClick={onNext} aria-label="Next" className="p-1.5 text-text hover:text-mint">
              <SkipForward size={19} fill="currentColor" />
            </button>
            <button
              onClick={onRepeat}
              aria-label="Repeat"
              className={`p-1.5 ${repeat !== "off" ? "text-mint" : "text-muted hover:text-text"}`}
            >
              {repeat === "one" ? <Repeat1 size={16} /> : <Repeat size={16} />}
            </button>
          </div>

          <div className="flex w-full items-center gap-2.5">
            <span className="num w-9 text-right text-[10px] text-muted">{fmtTime(elapsed)}</span>
            <div className="relative h-1 flex-1">
              <div className="absolute inset-x-0 top-1/2 h-1 -translate-y-1/2 rounded-full bg-line" />
              <div
                className="absolute left-0 top-1/2 h-1 -translate-y-1/2 rounded-full bg-mint"
                style={{ width: `${progress * 100}%` }}
              />
              <input
                type="range"
                min={0}
                max={Math.max(5, Math.floor(effectiveSeconds(current)))}
                step={1}
                value={Math.min(Math.floor(elapsed), Math.floor(effectiveSeconds(current)))}
                onChange={(e) => onSeek(Number(e.target.value))}
                aria-label="Seek"
                className="absolute inset-x-0 -top-2 w-full"
              />
            </div>
            <span className="num w-9 text-[10px] text-muted">
              {current ? fmtDur(current.seconds) : "—:—"}
            </span>
          </div>
        </div>

        {/* meters + tools */}
        <div className="col-span-2 flex flex-wrap items-center justify-end gap-1.5 md:col-span-1">
          <Visualizer
            engine={engine}
            active={playing}
            bars={22}
            mirrored={false}
            className="hidden h-8 w-28 lg:block"
          />

          <div className="relative">
            <button
              onClick={() => setPanel(panel === "sleep" ? "none" : "sleep")}
              aria-label="Sleep timer"
              className={`flex items-center gap-1.5 rounded-full border px-2.5 py-1.5 text-[11px] font-semibold transition-colors ${
                sleep !== "off"
                  ? "border-amber/50 bg-amber/10 text-amber"
                  : "border-line text-muted hover:text-text"
              }`}
            >
              <Moon size={14} />
              <span className="num">
                {sleep === "off"
                  ? "Sleep"
                  : sleep === "track"
                    ? "End of track"
                    : secondsLeft !== null
                      ? fmtTime(secondsLeft)
                      : `${sleep}m`}
              </span>
            </button>
            {panel === "sleep" && (
              <Popover title="Sleep timer">
                <p className="mb-2 text-[11px] leading-relaxed text-muted">
                  Music pauses rather than stops — pick it back up from the notification whenever you wake.
                </p>
                <div className="grid grid-cols-3 gap-1.5">
                  {(["15", "30", "45", "60", "track", "off"] as SleepMode[]).map((mode) => (
                    <button
                      key={mode}
                      onClick={() => {
                        onSleep(mode);
                        setPanel("none");
                      }}
                      className={`rounded-lg border px-2 py-2 text-[11px] font-semibold transition-colors ${
                        sleep === mode
                          ? "border-mint/60 bg-mint/15 text-mint"
                          : "border-line text-muted hover:text-text"
                      }`}
                    >
                      {mode === "track" ? "End of track" : mode === "off" ? "Off" : `${mode} min`}
                    </button>
                  ))}
                </div>
              </Popover>
            )}
          </div>

          <div className="relative">
            <button
              onClick={() => setPanel(panel === "jam" ? "none" : "jam")}
              aria-label="Jam"
              className={`flex items-center gap-1.5 rounded-full border px-2.5 py-1.5 text-[11px] font-semibold transition-colors ${
                jam
                  ? "border-violet/60 bg-violet/15 text-violet"
                  : "border-line text-muted hover:text-text"
              }`}
            >
              <Users size={14} />
              <span className="hidden sm:inline">Jam</span>
            </button>
            {panel === "jam" && (
              <Popover title="Jam room">
                {jam ? (
                  <div>
                    <p className="text-[11px] text-muted">Share this code. Everyone hears the same song, at the same second.</p>
                    <div className="mt-2 flex items-center gap-2 rounded-lg border border-violet/40 bg-violet/10 px-3 py-2">
                      <span className="num text-lg font-bold tracking-[0.28em] text-violet">{jam.code}</span>
                      <button
                        onClick={() => {
                          void navigator.clipboard?.writeText(jam.code);
                          setCopied(true);
                          setTimeout(() => setCopied(false), 1600);
                        }}
                        className="ml-auto flex items-center gap-1 rounded-md px-2 py-1 text-[10px] text-muted hover:text-text"
                      >
                        {copied ? <Check size={12} /> : <Copy size={12} />}
                        {copied ? "Copied" : "Copy"}
                      </button>
                    </div>
                    <p className="mt-2 text-[10.5px] text-muted">
                      {jam.listeners} of 8 listeners · capped at 8 for now
                    </p>
                  </div>
                ) : (
                  <div className="space-y-2">
                    <button
                      onClick={onJamCreate}
                      className="w-full rounded-lg bg-mint px-3 py-2 text-[11.5px] font-bold text-ink transition-opacity hover:opacity-90"
                    >
                      Start a room from what&apos;s playing
                    </button>
                    <div className="flex gap-1.5">
                      <input
                        value={jamCodeInput}
                        onChange={(e) => onJamCodeInput(e.target.value.toUpperCase().slice(0, 6))}
                        placeholder="Room code"
                        aria-label="Jam room code"
                        maxLength={8}
                        className="num min-w-0 flex-1 rounded-lg border border-line bg-ink px-2.5 py-2 text-[12px] tracking-[0.18em] text-text placeholder:tracking-normal placeholder:text-muted/60"
                      />
                      <button
                        onClick={onJamJoin}
                        className="rounded-lg border border-line px-3 py-2 text-[11.5px] font-semibold text-muted hover:text-text"
                      >
                        Join
                      </button>
                    </div>
                  </div>
                )}
              </Popover>
            )}
          </div>

          <button
            onClick={onOpenQueue}
            aria-label="Up next"
            className="rounded-full border border-line p-2 text-muted transition-colors hover:text-text"
          >
            <ListMusic size={15} />
          </button>

          <div className="hidden items-center gap-2 xl:flex">
            <button
              onClick={() => onVolume(volume === 0 ? 72 : 0)}
              aria-label={volume === 0 ? "Unmute" : "Mute"}
              className="text-muted hover:text-text"
            >
              {volume === 0 ? <VolumeX size={16} /> : <Volume2 size={16} />}
            </button>
            <input
              type="range"
              min={0}
              max={100}
              value={volume}
              onChange={(e) => onVolume(Number(e.target.value))}
              aria-label="Volume"
              className="w-20"
            />
          </div>
        </div>
      </div>
    </div>
  );
}

function Popover({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="absolute bottom-full right-0 z-50 mb-3 w-[280px] rounded-2xl border border-line bg-raised p-3.5 shadow-2xl shadow-black/50">
      <div className="mb-2 flex items-center gap-2">
        <Clock3 size={13} className="text-mint" />
        <p className="label text-[9px]">{title}</p>
        <X size={12} className="ml-auto text-muted" />
      </div>
      {children}
    </div>
  );
}
