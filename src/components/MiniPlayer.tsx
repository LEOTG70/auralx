"use client";

import clsx from "clsx";
import { usePlayer } from "@/lib/playerStore";
import { formatTime } from "@/lib/data";
import { Artwork } from "./Artwork";
import {
  PlayIcon, PauseIcon, SkipBackIcon, SkipForwardIcon,
  HeartIcon, ChevronUpIcon, ShuffleIcon, RepeatIcon, RepeatOneIcon,
} from "./icons";

export function MiniPlayer() {
  const currentTrack = usePlayer(s => s.getCurrentTrack());
  const isPlaying = usePlayer(s => s.isPlaying);
  const currentTime = usePlayer(s => s.currentTime);
  const duration = usePlayer(s => s.duration);
  const shuffle = usePlayer(s => s.shuffle);
  const repeat = usePlayer(s => s.repeat);
  const togglePlay = usePlayer(s => s.togglePlay);
  const next = usePlayer(s => s.next);
  const previous = usePlayer(s => s.previous);
  const toggleLike = usePlayer(s => s.toggleLike);
  const setShuffle = usePlayer(s => s.setShuffle);
  const cycleRepeat = usePlayer(s => s.cycleRepeat);
  const seek = usePlayer(s => s.seek);
  const setShowFullPlayer = usePlayer(s => s.setShowFullPlayer);
  const isLiked = usePlayer(s => currentTrack ? s.likedIds.includes(currentTrack.id) : false);
  const play = usePlayer(s => s.play);
  const queueTracks = usePlayer(s => s.getQueueTracks);

  const progressPct = duration > 0 ? (currentTime / duration) * 100 : 0;

  return (
    <div className="relative flex items-stretch gap-3 border-t border-white/5 bg-[#1a1a20] px-4 py-2 md:h-20">
      <div className="absolute inset-x-0 top-0 h-1 cursor-pointer group">
        <div className="absolute inset-0 bg-white/10" />
        <div
          className="absolute inset-y-0 left-0 bg-white/70 group-hover:bg-[#fa2d48] transition-colors"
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
          aria-label="Seek"
        />
      </div>

      <button
        onClick={() => setShowFullPlayer(true)}
        className="flex min-w-0 flex-1 items-center gap-3 rounded-lg px-1 py-1 text-left hover:bg-white/5 md:flex-none md:w-[300px]"
      >
        {currentTrack ? (
          <>
            <Artwork src={currentTrack.artworkUrl} gradientSeed={currentTrack.gradientSeed} size={48} rounded="md" />
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <div className="truncate text-sm font-medium text-white">{currentTrack.title}</div>
                {isPlaying && (
                  <div className="flex items-end gap-[2px] h-3 shrink-0">
                    <div className="eq-bar" style={{ height: 4 }} />
                    <div className="eq-bar" />
                    <div className="eq-bar" />
                  </div>
                )}
              </div>
              <div className="truncate text-xs text-white/60">{currentTrack.artist}</div>
            </div>
            <button
              onClick={(e) => { e.stopPropagation(); toggleLike(currentTrack.id); }}
              className={clsx(
                "shrink-0 rounded-full p-1.5 hover:bg-white/10",
                isLiked ? "text-[#fa2d48]" : "text-white/0 hover:text-white/80 md:text-white/40",
              )}
              aria-label={isLiked ? "Unlike" : "Like"}
            >
              <HeartIcon size={16} filled={isLiked} />
            </button>
          </>
        ) : (
          <div className="flex items-center gap-3 text-white/50">
            <div className="flex h-12 w-12 items-center justify-center rounded-md bg-white/5">
              <PlayIcon size={20} />
            </div>
            <div>
              <div className="text-sm font-medium text-white">Nothing playing</div>
              <div className="text-xs">Tap play on any song to start listening</div>
            </div>
          </div>
        )}
      </button>

      <div className="hidden flex-1 flex-col items-center justify-center gap-1 md:flex">
        <div className="flex items-center gap-4">
          <button
            onClick={() => setShuffle(!shuffle)}
            className={clsx(
              "rounded-full p-1.5 transition-colors",
              shuffle ? "text-[#fa2d48]" : "text-white/60 hover:text-white",
            )}
            aria-label="Shuffle"
          >
            <ShuffleIcon size={16} />
          </button>
          <button
            onClick={previous}
            className="rounded-full p-1.5 text-white/80 hover:text-white"
            aria-label="Previous"
          >
            <SkipBackIcon size={20} />
          </button>
          <button
            onClick={togglePlay}
            className="flex h-8 w-8 items-center justify-center rounded-full bg-white text-black transition-transform hover:scale-105 active:scale-95"
            aria-label={isPlaying ? "Pause" : "Play"}
          >
            {isPlaying ? <PauseIcon size={18} /> : <PlayIcon size={18} className="ml-[2px]" />}
          </button>
          <button
            onClick={next}
            className="rounded-full p-1.5 text-white/80 hover:text-white"
            aria-label="Next"
          >
            <SkipForwardIcon size={20} />
          </button>
          <button
            onClick={cycleRepeat}
            className={clsx(
              "rounded-full p-1.5 transition-colors",
              repeat !== "off" ? "text-[#fa2d48]" : "text-white/60 hover:text-white",
            )}
            aria-label="Repeat"
          >
            {repeat === "one" ? <RepeatOneIcon size={16} /> : <RepeatIcon size={16} />}
          </button>
        </div>
        <div className="flex w-full max-w-md items-center gap-2 text-[11px] tabular-nums text-white/50">
          <span className="w-9 text-right">{formatTime(currentTime)}</span>
          <div className="group relative h-1 flex-1 cursor-pointer rounded-full bg-white/10">
            <div
              className="absolute inset-y-0 left-0 rounded-full bg-white group-hover:bg-[#fa2d48] transition-colors"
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
              aria-label="Seek"
            />
          </div>
          <span className="w-9">{formatTime(duration)}</span>
        </div>
      </div>

      <div className="flex flex-1 items-center justify-end gap-2 md:hidden">
        <button
          onClick={togglePlay}
          className="flex h-10 w-10 items-center justify-center rounded-full bg-[#fa2d48] text-white"
        >
          {isPlaying ? <PauseIcon size={18} /> : <PlayIcon size={18} className="ml-[1px]" />}
        </button>
        <button
          onClick={() => setShowFullPlayer(true)}
          className="rounded-full p-2 text-white/70 hover:bg-white/10"
          aria-label="Now playing"
        >
          <ChevronUpIcon size={20} />
        </button>
      </div>
    </div>
  );
}
