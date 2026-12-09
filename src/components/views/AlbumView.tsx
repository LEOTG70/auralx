"use client";

import { useMemo } from "react";
import { formatTime } from "@/lib/data";
import { Artwork } from "@/components/Artwork";
import { TrackRow } from "@/components/TrackRow";
import { usePlayer } from "@/lib/playerStore";
import { PlayIcon, PauseIcon, HeartIcon, ChevronLeftIcon } from "@/components/icons";
import { useView } from "@/lib/viewStore";
import { useCatalog } from "@/lib/hooks";
import { seedToGradient } from "@/lib/api";

export function AlbumView({ id }: { id: string }) {
  const back = useView(s => s.back);
  const play = usePlayer(s => s.play);
  const setTracks = usePlayer(s => s.setTracks);
  const currentTrack = usePlayer(s => s.getCurrentTrack());
  const isPlaying = usePlayer(s => s.isPlaying);
  const { tracks } = useCatalog();

  const albumName = id.startsWith("album:") ? id.slice(6) : id;
  const albumTracks = useMemo(
    () => (tracks ?? []).filter(t => t.album === albumName).sort((a, b) => (a.title < b.title ? -1 : 1)),
    [tracks, albumName],
  );

  const firstTrack = albumTracks[0];
  const artistName = firstTrack?.artist ?? "Various";
  const totalDuration = albumTracks.reduce((a, t) => a + t.durationSec, 0);
  const totalMinutes = Math.floor(totalDuration / 60);
  const trackIds = albumTracks.map(t => t.id);
  const gradient = firstTrack ? seedToGradient(firstTrack.gradientSeed) : "linear-gradient(135deg, #333, #0f0f14)";
  const coverUrl = firstTrack?.artworkUrl;

  const isThisPlaying = isPlaying && !!currentTrack && albumTracks.some(t => t.id === currentTrack.id);

  if (!tracks) {
    return <div className="flex items-center justify-center p-10 text-white/50">Loading…</div>;
  }
  if (albumTracks.length === 0) {
    return <div className="flex items-center justify-center p-10 text-white/50">Album not found.</div>;
  }

  return (
    <div className="flex flex-col">
      <button
        onClick={back}
        className="md:hidden mx-6 mt-4 flex w-fit items-center gap-1 rounded-full bg-white/10 px-3 py-1.5 text-sm hover:bg-white/20"
      >
        <ChevronLeftIcon size={16} /> Back
      </button>

      <div
        className="relative px-6 pb-6 pt-6 md:px-10 md:pt-10"
        style={{ background: `linear-gradient(180deg, ${firstTrack ? `hsl(${firstTrack.gradientSeed % 360}, 70%, 40%)` : "#333"}55 0%, transparent 100%)` }}
      >
        <div className="flex flex-col gap-6 md:flex-row md:items-end">
          <Artwork
            src={coverUrl}
            gradientSeed={firstTrack?.gradientSeed}
            size={0}
            rounded="xl"
            className="aspect-square w-full max-w-[240px] shadow-2xl"
          />
          <div className="flex flex-col gap-4">
            <div className="text-sm font-medium uppercase tracking-wider text-white/70">Album</div>
            <h1 className="text-4xl font-bold tracking-tight md:text-5xl lg:text-6xl">{albumName}</h1>
            <div className="flex items-center gap-2 text-sm">
              <span className="font-semibold">{artistName}</span>
              <span className="text-white/50">· {albumTracks.length} songs, {totalMinutes} min</span>
            </div>
            <div className="mt-2 flex items-center gap-3">
              <button
                onClick={() => {
                  setTracks(albumTracks);
                  play(trackIds, 0, albumName);
                }}
                className="flex h-12 items-center gap-2 rounded-full bg-[#fa2d48] px-6 font-semibold text-white shadow-lg hover:bg-[#ff3d58]"
              >
                {isThisPlaying ? <PauseIcon size={20} /> : <PlayIcon size={20} className="ml-0.5" />}
                {isThisPlaying ? "Pause" : "Play"}
              </button>
              <button className="flex h-12 w-12 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20">
                <HeartIcon size={20} />
              </button>
            </div>
          </div>
        </div>
      </div>

      <div className="px-4 pb-24 md:px-10">
        <div className="rounded-xl bg-white/[0.02] p-2">
          <div className="hidden items-center gap-3 border-b border-white/5 px-4 py-2 text-xs uppercase tracking-wider text-white/40 md:flex">
            <div className="w-6 text-center">#</div>
            <div className="flex-1">Title</div>
            <div className="flex-1">Album</div>
            <div className="w-12 text-right">Time</div>
          </div>
          {albumTracks.map((t, i) => (
            <TrackRow
              key={t.id}
              track={t}
              index={i}
              showArtwork
              queueContext={trackIds}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
