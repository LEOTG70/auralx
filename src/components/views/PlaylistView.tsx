"use client";

import { useEffect, useMemo, useState } from "react";
import { formatTime } from "@/lib/data";
import { TrackRow } from "@/components/TrackRow";
import { usePlayer } from "@/lib/playerStore";
import { PlayIcon, PauseIcon, HeartIcon, ChevronLeftIcon, ClockIcon } from "@/components/icons";
import { useView } from "@/lib/viewStore";
import { useCatalog } from "@/lib/hooks";
import type { MuziiTrack, MuziiPlaylist } from "@/lib/api";
import { getPlaylists } from "@/lib/api";
import { Artwork } from "@/components/Artwork";

export function PlaylistView({ id }: { id: string }) {
  const back = useView(s => s.back);
  const play = usePlayer(s => s.play);
  const setTracks = usePlayer(s => s.setTracks);
  const currentTrack = usePlayer(s => s.getCurrentTrack());
  const isPlaying = usePlayer(s => s.isPlaying);
  const { tracks: catalogTracks, playlists } = useCatalog();

  const [apiPlaylist, setApiPlaylist] = useState<MuziiPlaylist | null>(null);

  useEffect(() => {
    if (id === "recent") return;
    let cancelled = false;
    getPlaylists().then(pls => {
      if (cancelled) return;
      const p = pls.find(x => x.id === id);
      setApiPlaylist(p ?? null);
    });
    return () => { cancelled = true; };
  }, [id]);

  const playlistTracks: MuziiTrack[] = useMemo(() => {
    if (id === "recent") {
      return catalogTracks ? [...catalogTracks].reverse().slice(0, 20) : [];
    }
    if (apiPlaylist?.tracks && apiPlaylist.tracks.length) return apiPlaylist.tracks;
    if (apiPlaylist?.trackIds && catalogTracks) {
      const map = new Map(catalogTracks.map(t => [t.id, t]));
      return apiPlaylist.trackIds.map(tid => map.get(tid)).filter(Boolean) as MuziiTrack[];
    }
    return [];
  }, [id, apiPlaylist, catalogTracks]);

  const playlistTitle = id === "recent" ? "Recently Played" : (apiPlaylist?.title ?? playlists?.find(p => p.id === id)?.title ?? "Playlist");
  const playlistDesc = id === "recent" ? "What you've been listening to lately." : (apiPlaylist?.description ?? "");
  const coverGradient = apiPlaylist?.gradient ?? (id === "recent" ? "linear-gradient(135deg,#30cfd0,#330867)" : "linear-gradient(135deg,#fa2d48,#ff6a00)");

  const totalDuration = playlistTracks.reduce((a, t) => a + (t.durationSec || 0), 0);
  const totalMinutes = Math.floor(totalDuration / 60);
  const trackIds = playlistTracks.map(t => t.id);

  const isThisPlaying = isPlaying && !!currentTrack && playlistTracks.some(t => t.id === currentTrack.id);

  const handlePlay = () => {
    setTracks(playlistTracks);
    play(playlistTracks, 0, playlistTitle);
  };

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
        style={{ background: "linear-gradient(180deg, rgba(250,45,72,0.3) 0%, transparent 100%)" }}
      >
        <div className="flex flex-col gap-6 md:flex-row md:items-end">
          <div
            className="aspect-square w-full max-w-[220px] shrink-0 overflow-hidden rounded-xl shadow-2xl"
            style={{ background: coverGradient, backgroundSize: "cover" }}
          />
          <div className="flex flex-col gap-4">
            <div className="text-sm font-medium uppercase tracking-wider text-white/70">Playlist</div>
            <h1 className="text-4xl font-bold tracking-tight md:text-5xl lg:text-6xl">{playlistTitle}</h1>
            {playlistDesc && <p className="text-white/70">{playlistDesc}</p>}
            <div className="flex items-center gap-2 text-sm">
              <span className="font-semibold">AuralX</span>
              <span className="text-white/50">· {playlistTracks.length} songs{totalMinutes > 0 && `, ${totalMinutes} min`}</span>
            </div>
            <div className="mt-2 flex items-center gap-3">
              <button
                onClick={handlePlay}
                disabled={playlistTracks.length === 0}
                className="flex h-12 items-center gap-2 rounded-full bg-[#fa2d48] px-6 font-semibold text-white shadow-lg hover:bg-[#ff3d58] disabled:opacity-40"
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
        {playlistTracks.length > 0 ? (
          <div className="rounded-xl bg-white/[0.02] p-2">
            <div className="hidden items-center gap-3 border-b border-white/5 px-4 py-2 text-xs uppercase tracking-wider text-white/40 md:flex">
              <div className="w-6 text-center">#</div>
              <div className="flex-1">Title</div>
              <div className="flex-1">Album</div>
              <div className="w-12 text-right"><ClockIcon size={14} /></div>
            </div>
            {playlistTracks.map((t, i) => (
              <TrackRow key={`${t.id}-${i}`} track={t} index={i} showArtwork queueContext={trackIds} />
            ))}
          </div>
        ) : (
          <div className="rounded-xl bg-white/[0.03] p-8 text-center text-white/50">Loading playlist…</div>
        )}
      </div>
    </div>
  );
}
