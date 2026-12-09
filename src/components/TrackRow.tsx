"use client";

import clsx from "clsx";
import type { MuziiTrack } from "@/lib/api";
import { formatTime } from "@/lib/data";
import { usePlayer } from "@/lib/playerStore";
import { PlayIcon, PauseIcon, HeartIcon } from "./icons";
import { Artwork } from "./Artwork";

interface TrackRowProps {
  track: MuziiTrack;
  index?: number;
  showAlbum?: boolean;
  showArtwork?: boolean;
  showArtist?: boolean;
  queueContext?: string[];
  compact?: boolean;
  highlight?: boolean;
}

export function TrackRow({
  track,
  index,
  showAlbum = true,
  showArtwork = true,
  showArtist = true,
  queueContext,
  compact = false,
  highlight,
}: TrackRowProps) {
  const currentTrack = usePlayer(s => s.getCurrentTrack());
  const isPlaying = usePlayer(s => s.isPlaying);
  const playTrack = usePlayer(s => s.playTrack);
  const togglePlay = usePlayer(s => s.togglePlay);
  const toggleLike = usePlayer(s => s.toggleLike);
  const isLiked = usePlayer(s => s.likedIds.includes(track.id));
  const play = usePlayer(s => s.play);

  const isCurrent = currentTrack?.id === track.id;

  const handleClick = () => {
    if (isCurrent) {
      togglePlay();
    } else {
      playTrack(track);
    }
  };

  return (
    <div
      onClick={handleClick}
      className={clsx(
        "group flex cursor-pointer items-center gap-3 rounded-lg px-2 py-1.5 transition-colors hover:bg-white/5",
        compact ? "py-1" : "py-2",
        isCurrent ? "text-[#fa2d48]" : "text-white",
        highlight && "bg-white/5",
      )}
    >
      {showArtwork ? (
        <div className="relative">
          <Artwork src={track.artworkUrl} size={compact ? 36 : 44} rounded="md" gradientSeed={track.gradientSeed} />
          <div className={clsx(
            "absolute inset-0 flex items-center justify-center rounded-md bg-black/50 opacity-0 transition-opacity",
            "group-hover:opacity-100",
            isCurrent && "opacity-100",
          )}>
            {isCurrent && isPlaying ? (
              <PauseIcon size={18} className="text-white" />
            ) : (
              <PlayIcon size={18} className="text-white" />
            )}
          </div>
        </div>
      ) : index !== undefined ? (
        <div className="flex w-6 shrink-0 items-center justify-center text-sm text-white/50 group-hover:hidden">
          {isCurrent && isPlaying ? (
            <div className="flex items-end gap-[2px] h-4">
              <div className="eq-bar" />
              <div className="eq-bar" />
              <div className="eq-bar" />
              <div className="eq-bar" />
            </div>
          ) : (
            <span>{index + 1}</span>
          )}
        </div>
      ) : null}

      <div className="min-w-0 flex-1">
        <div className={clsx(
          "truncate font-medium",
          compact ? "text-sm" : "text-[15px]",
          isCurrent ? "text-[#fa2d48]" : "text-white",
        )}>
          {track.title}
        </div>
        {showArtist && (
          <div className="truncate text-sm text-white/50 group-hover:text-white/70">
            {track.artist}
          </div>
        )}
      </div>

      {showAlbum && (
        <div className="hidden min-w-0 flex-1 truncate text-sm text-white/50 hover:text-white/70 md:block">
          {track.album}
        </div>
      )}

      <button
        onClick={(e) => { e.stopPropagation(); toggleLike(track.id); }}
        className={clsx(
          "shrink-0 rounded-full p-1.5 text-white/0 hover:text-white/80 group-hover:text-white/40",
          isLiked && "!text-[#fa2d48] hover:!text-[#fa2d48]/80",
        )}
        aria-label={isLiked ? "Unlike" : "Like"}
      >
        <HeartIcon size={16} filled={isLiked} />
      </button>

      <div className="hidden w-12 shrink-0 text-right text-sm text-white/50 tabular-nums sm:block">
        {formatTime(track.durationSec)}
      </div>
    </div>
  );
}
