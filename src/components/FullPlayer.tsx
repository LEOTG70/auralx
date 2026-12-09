"use client";

import { useEffect, useState } from "react";
import clsx from "clsx";
import { usePlayer } from "@/lib/playerStore";
import { formatTime } from "@/lib/data";
import { Artwork } from "./Artwork";
import {
  PlayIcon, PauseIcon, SkipBackIcon, SkipForwardIcon,
  HeartIcon, ChevronDownIcon, ShuffleIcon, RepeatIcon, RepeatOneIcon,
  VolumeIcon, VolumeMuteIcon, ListIcon, MoonIcon,
} from "./icons";
import { SleepTimer } from "./SleepTimer";
import { seedToGradient, type MuziiTrack } from "@/lib/api";

export function FullPlayer() {
  const showFullPlayer = usePlayer(s => s.showFullPlayer);
  const setShowFullPlayer = usePlayer(s => s.setShowFullPlayer);
  const currentTrack = usePlayer(s => s.getCurrentTrack());
  const isPlaying = usePlayer(s => s.isPlaying);
  const currentTime = usePlayer(s => s.currentTime);
  const duration = usePlayer(s => s.duration);
  const shuffle = usePlayer(s => s.shuffle);
  const repeat = usePlayer(s => s.repeat);
  const volume = usePlayer(s => s.volume);
  const togglePlay = usePlayer(s => s.togglePlay);
  const next = usePlayer(s => s.next);
  const previous = usePlayer(s => s.previous);
  const toggleLike = usePlayer(s => s.toggleLike);
  const setShuffle = usePlayer(s => s.setShuffle);
  const cycleRepeat = usePlayer(s => s.cycleRepeat);
  const seek = usePlayer(s => s.seek);
  const setVolume = usePlayer(s => s.setVolume);

  const [showQueue, setShowQueue] = useState(false);
  const [showSleep, setShowSleep] = useState(false);
  const queueTracks = usePlayer(s => s.getQueueTracks());
  const currentIndex = usePlayer(s => s.currentIndex);

  const isLiked = currentTrack ? usePlayer(s => s.likedIds.includes(currentTrack?.id ?? "")) : false;

  const progressPct = duration > 0 ? (currentTime / duration) * 100 : 0;

  const bg = currentTrack ? seedToGradient(currentTrack.gradientSeed) : "linear-gradient(135deg, #333, #0f0f14)";

  useEffect(() => {
    if (!showFullPlayer) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setShowFullPlayer(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [showFullPlayer, setShowFullPlayer]);

  if (!showFullPlayer) return null;

  return (
    <div
      className="fixed inset-0 z-50 slide-up flex flex-col text-white"
      style={{ background: bg }}
    >
      <div
        aria-hidden
        className="absolute inset-0 opacity-40"
        style={{
          backgroundImage: currentTrack?.artworkUrl ? `url(${currentTrack.artworkUrl})` : undefined,
          backgroundSize: "cover",
          backgroundPosition: "center",
          filter: "blur(60px) saturate(1.4)",
        }}
      />
      <div className="absolute inset-0 bg-gradient-to-b from-black/20 via-black/20 to-[#0f0f14]" />

      <div className="relative z-10 flex items-center justify-between px-6 py-4 md:px-10 md:py-5">
        <button
          onClick={() => setShowFullPlayer(false)}
          className="flex items-center gap-2 rounded-full bg-white/10 px-3 py-1.5 text-sm backdrop-blur hover:bg-white/20"
        >
          <ChevronDownIcon size={18} />
          <span className="hidden sm:inline">Close</span>
        </button>
        <div className="text-center text-sm font-medium">
          <div className="text-white/70 text-xs uppercase tracking-wider">Now Playing</div>
        </div>
        <div className="flex items-center gap-1">
          <button
            onClick={() => setShowSleep(true)}
            className="rounded-full p-2 hover:bg-white/10"
            aria-label="Sleep timer"
            title="Sleep timer"
          >
            <MoonIcon size={18} />
          </button>
          <button
            onClick={() => setShowQueue(v => !v)}
            className={clsx(
              "rounded-full p-2 hover:bg-white/10",
              showQueue && "bg-white/15",
            )}
            aria-label="Queue"
          >
            <ListIcon size={18} />
          </button>
        </div>
      </div>

      <div className="relative z-10 flex flex-1 flex-col gap-6 overflow-hidden px-6 md:px-10 md:flex-row md:items-center md:gap-16">
        <div className={clsx(
          "flex flex-1 flex-col items-center gap-6 overflow-y-auto pb-4 md:max-w-xl md:items-start md:gap-8",
          showQueue && "hidden md:flex",
        )}>
          {currentTrack ? (
            <div
              className="aspect-square w-full max-w-md overflow-hidden rounded-2xl shadow-2xl md:max-w-lg"
              style={{
                backgroundImage: `url(${currentTrack.artworkUrl})`,
                backgroundSize: "cover",
                backgroundPosition: "center",
                backgroundColor: "#333",
              }}
            />
          ) : (
            <div className="aspect-square w-full max-w-md rounded-2xl bg-white/5 md:max-w-lg" />
          )}
          <div className="flex w-full items-start justify-between gap-4">
            <div className="min-w-0">
              <h2 className="truncate text-2xl font-bold md:text-3xl">{currentTrack?.title ?? "Nothing playing"}</h2>
              <div className="mt-1 truncate text-lg text-white/70">{currentTrack?.artist ?? "—"}</div>
              {currentTrack && (
                <div className="mt-0.5 truncate text-sm text-white/50">{currentTrack.album}</div>
              )}
            </div>
            <button
              onClick={() => currentTrack && toggleLike(currentTrack.id)}
              className={clsx(
                "shrink-0 rounded-full p-3 hover:bg-white/10",
                isLiked ? "text-[#fa2d48]" : "text-white/70",
              )}
              aria-label={isLiked ? "Unlike" : "Like"}
            >
              <HeartIcon size={24} filled={isLiked} />
            </button>
          </div>

          <div className="w-full">
            <div className="relative h-1.5 w-full cursor-pointer rounded-full bg-white/20">
              <div
                className="absolute inset-y-0 left-0 rounded-full bg-white"
                style={{ width: `${progressPct}%` }}
              />
              <input
                type="range"
                min={0}
                max={duration || 0}
                step={0.1}
                value={currentTime}
                onChange={(e) => seek(parseFloat(e.target.value))}
                className="absolute inset-0 w-full h-full cursor-pointer opacity-0"
              />
            </div>
            <div className="mt-2 flex justify-between text-xs tabular-nums text-white/60">
              <span>{formatTime(currentTime)}</span>
              <span>-{formatTime(Math.max(0, duration - currentTime))}</span>
            </div>
          </div>

          <div className="flex w-full items-center justify-between">
            <button
              onClick={() => setShuffle(!shuffle)}
              className={clsx(
                "rounded-full p-2",
                shuffle ? "text-[#fa2d48]" : "text-white/60 hover:text-white",
              )}
            >
              <ShuffleIcon size={20} />
            </button>
            <button
              onClick={previous}
              className="rounded-full p-2 text-white/90 hover:text-white"
            >
              <SkipBackIcon size={28} />
            </button>
            <button
              onClick={togglePlay}
              className="flex h-16 w-16 items-center justify-center rounded-full bg-white text-black transition-transform hover:scale-105 active:scale-95"
            >
              {isPlaying ? <PauseIcon size={32} /> : <PlayIcon size={32} className="ml-[2px]" />}
            </button>
            <button
              onClick={next}
              className="rounded-full p-2 text-white/90 hover:text-white"
            >
              <SkipForwardIcon size={28} />
            </button>
            <button
              onClick={cycleRepeat}
              className={clsx(
                "rounded-full p-2",
                repeat !== "off" ? "text-[#fa2d48]" : "text-white/60 hover:text-white",
              )}
            >
              {repeat === "one" ? <RepeatOneIcon size={20} /> : <RepeatIcon size={20} />}
            </button>
          </div>

          <div className="flex w-full items-center gap-3">
            <button
              onClick={() => setVolume(volume > 0 ? 0 : 0.8)}
              className="text-white/60 hover:text-white"
            >
              {volume === 0 ? <VolumeMuteIcon size={18} /> : <VolumeIcon size={18} />}
            </button>
            <input
              type="range"
              min={0}
              max={1}
              step={0.01}
              value={volume}
              onChange={(e) => setVolume(parseFloat(e.target.value))}
              className="h-1 flex-1"
              aria-label="Volume"
            />
          </div>
        </div>

        {showQueue && (
          <div className="flex w-full flex-1 flex-col overflow-hidden rounded-2xl bg-black/40 p-4 backdrop-blur md:max-w-md md:h-[70vh]">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-lg font-semibold">Up Next</h3>
              <span className="text-sm text-white/60">{queueTracks.length} tracks</span>
            </div>
            <div className="flex-1 overflow-y-auto">
              {queueTracks.length === 0 && (
                <p className="p-4 text-sm text-white/50">Queue is empty. Add songs or tap play on any track.</p>
              )}
              {queueTracks.map((t, i) => (
                <div
                  key={`${t.id}-${i}`}
                  className={clsx(
                    "flex items-center gap-3 rounded-lg p-2",
                    i === currentIndex ? "bg-white/10" : "hover:bg-white/5",
                  )}
                >
                  <Artwork src={t.artworkUrl} gradientSeed={t.gradientSeed} size={40} rounded="md" />
                  <div className="min-w-0 flex-1">
                    <div className={clsx("truncate text-sm font-medium", i === currentIndex ? "text-[#fa2d48]" : "text-white")}>{t.title}</div>
                    <div className="truncate text-xs text-white/60">{t.artist}</div>
                  </div>
                  <div className="text-xs tabular-nums text-white/50">{formatTime(t.durationSec)}</div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {showSleep && <SleepTimer onClose={() => setShowSleep(false)} />}
    </div>
  );
}
