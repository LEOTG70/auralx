"use client";

import { useMemo } from "react";
import { formatTime } from "@/lib/data";
import { usePlayer } from "@/lib/playerStore";
import { MediaCard } from "@/components/MediaCard";
import { TrackRow } from "@/components/TrackRow";
import { PlayIcon, ChevronLeftIcon } from "@/components/icons";
import { useView } from "@/lib/viewStore";
import { useCatalog } from "@/lib/hooks";
import { Artwork } from "@/components/Artwork";
import { seedToGradient } from "@/lib/api";

export function ArtistView({ id }: { id: string }) {
  const back = useView(s => s.back);
  const play = usePlayer(s => s.play);
  const setTracks = usePlayer(s => s.setTracks);
  const { tracks } = useCatalog();

  const artistName = id.startsWith("artist:") ? id.slice(7) : id;
  const artistTracks = useMemo(
    () => (tracks ?? []).filter(t => t.artist === artistName),
    [tracks, artistName],
  );

  // "Albums" grouped by album name
  const albums = useMemo(() => {
    const map = new Map<string, typeof artistTracks>();
    for (const t of artistTracks) {
      if (!map.has(t.album)) map.set(t.album, []);
      map.get(t.album)!.push(t);
    }
    return Array.from(map.entries()).map(([album, ts]) => ({
      album,
      first: ts[0]!,
      tracks: ts,
    }));
  }, [artistTracks]);

  if (!tracks) return <div className="flex items-center justify-center p-10 text-white/50">Loading…</div>;
  if (artistTracks.length === 0) return <div className="flex items-center justify-center p-10 text-white/50">Artist not found.</div>;

  const trackIds = artistTracks.map(t => t.id);
  const firstTrack = artistTracks[0]!;
  const bg = seedToGradient(firstTrack.gradientSeed + 50);

  return (
    <div className="flex flex-col">
      <button
        onClick={back}
        className="md:hidden mx-6 mt-4 flex w-fit items-center gap-1 rounded-full bg-white/10 px-3 py-1.5 text-sm hover:bg-white/20"
      >
        <ChevronLeftIcon size={16} /> Back
      </button>

      <div
        className="relative flex flex-col items-center px-6 pb-8 pt-10 text-center md:px-10 md:items-start md:text-left"
        style={{ background: `linear-gradient(180deg, ${bg} 0%, transparent 100%)` }}
      >
        <div
          className="mb-5 h-40 w-40 shrink-0 rounded-full shadow-2xl md:h-48 md:w-48"
          style={{
            backgroundImage: firstTrack.artworkUrl ? `url(${firstTrack.artworkUrl})` : undefined,
            background: firstTrack.artworkUrl ? undefined : seedToGradient(firstTrack.gradientSeed + 13),
            backgroundSize: "cover",
            backgroundPosition: "center",
          }}
        />
        <div className="text-sm uppercase tracking-wider text-white/70">Artist</div>
        <h1 className="mt-1 text-4xl font-bold md:text-6xl">{artistName}</h1>
        <div className="mt-3 text-white/70">{artistTracks.length} songs across {albums.length} albums</div>
        <div className="mt-5 flex items-center gap-3">
          <button
            onClick={() => { setTracks(artistTracks); play(artistTracks, 0, artistName); }}
            className="flex h-11 items-center gap-2 rounded-full bg-[#fa2d48] px-6 font-semibold text-white hover:bg-[#ff3d58]"
          >
            <PlayIcon size={18} className="ml-0.5" /> Play
          </button>
          <button
            onClick={() => {
              const shuffled = [...artistTracks].sort(() => Math.random() - 0.5);
              setTracks(shuffled);
              play(shuffled, 0, artistName);
            }}
            className="flex h-11 items-center gap-2 rounded-full bg-white/10 px-5 font-medium text-white hover:bg-white/20"
          >
            Shuffle
          </button>
        </div>
      </div>

      <div className="px-4 pb-24 md:px-10">
        {albums.length > 1 && (
          <section className="mb-10">
            <h2 className="mb-4 px-2 text-2xl font-bold">Albums</h2>
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
              {albums.map(a => (
                <MediaCard
                  key={a.album}
                  kind="album"
                  id={`album:${a.album}`}
                  title={a.album}
                  subtitle={`${a.tracks.length} songs`}
                  coverUrl={a.first.artworkUrl}
                  gradientSeed={a.first.gradientSeed}
                  onPlay={() => { setTracks(a.tracks); play(a.tracks, 0, a.album); }}
                />
              ))}
            </div>
          </section>
        )}

        <section>
          <h2 className="mb-3 px-2 text-2xl font-bold">Popular</h2>
          <div className="rounded-xl bg-white/[0.02] p-2">
            {artistTracks.slice(0, 8).map((t, i) => (
              <TrackRow key={t.id} track={t} index={i} showArtwork queueContext={trackIds} />
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
