"use client";

import clsx from "clsx";
import { Artwork } from "./Artwork";
import { PlayIcon } from "./icons";
import { useView } from "@/lib/viewStore";

interface MediaCardProps {
  kind: "album" | "playlist" | "artist";
  id: string;
  title: string;
  subtitle?: string;
  coverUrl?: string;
  gradientSeed?: number;
  rounded?: "md" | "full";
  onPlay?: () => void;
}

export function MediaCard({ kind, id, title, subtitle, coverUrl, gradientSeed, rounded = "md", onPlay }: MediaCardProps) {
  const navigate = useView(s => s.navigate);

  const handleClick = () => {
    if (kind === "album") navigate({ name: "album", id });
    else if (kind === "playlist") navigate({ name: "playlist", id });
    else if (kind === "artist") navigate({ name: "artist", id });
  };

  return (
    <button
      onClick={handleClick}
      className="group flex w-full flex-col items-start gap-3 rounded-xl bg-white/[0.03] p-3 text-left transition-colors hover:bg-white/[0.07]"
    >
      <div className="relative w-full">
        <Artwork
          src={coverUrl}
          gradientSeed={gradientSeed}
          size={0}
          rounded={rounded === "full" ? "full" : "lg"}
          className={clsx(
            "aspect-square w-full",
            kind === "artist" && "rounded-full",
          )}
        />
        <button
          onClick={(e) => { e.stopPropagation(); onPlay?.(); }}
          className="absolute bottom-2 right-2 flex h-10 w-10 translate-y-2 items-center justify-center rounded-full bg-[#fa2d48] text-white opacity-0 shadow-lg transition-all group-hover:translate-y-0 group-hover:opacity-100 hover:scale-105 hover:bg-[#ff3d58]"
        >
          <PlayIcon size={18} />
        </button>
      </div>
      <div className="w-full min-w-0">
        <div className="truncate text-[15px] font-medium text-white">{title}</div>
        {subtitle && (
          <div className="truncate text-sm text-white/50">{subtitle}</div>
        )}
      </div>
    </button>
  );
}
