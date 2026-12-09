"use client";

import { useMemo } from "react";
import { MediaCard } from "@/components/MediaCard";
import { TrackRow } from "@/components/TrackRow";
import { usePlayer } from "@/lib/playerStore";
import { PlayIcon } from "@/components/icons";
import { useView } from "@/lib/viewStore";
import { useCatalog, uniqueAlbums, uniqueArtists } from "@/lib/hooks";
import { seedToGradient, type MuziiTrack, type MuziiPlaylist } from "@/lib/api";

function Skeleton({ className = "" }: { className?: string }) {
  return <div className={`animate-pulse rounded-md bg-white/5 ${className}`} />;
}

export function HomeView() {
  const play = usePlayer(s => s.play);
  const navigate = useView(s => s.navigate);
  const setTracks = usePlayer(s => s.setTracks);
  const { tracks, playlists, error } = useCatalog();
  const loading = !tracks && !error;

  // "Top songs" = first few catalog tracks (for a real app this would be personalized;
  // here we also add liked tracks to the front if available).
  const likedIds = usePlayer(s => s.likedIds);

  const topSongs = useMemo<MuziiTrack[]>(() => {
    if (!tracks) return [];
    const liked = likedIds.map(id => tracks.find(t => t.id === id)).filter(Boolean) as MuziiTrack[];
    const remainder = tracks.filter(t => !likedIds.includes(t.id));
    return [...liked.slice(0, 3), ...remainder].slice(0, 8);
  }, [tracks, likedIds]);

  const recentlyPlayed = useMemo<MuziiTrack[]>(() => {
    if (!tracks) return [];
    return [...tracks].sort((a, b) => (b.gradientSeed % 50) - (a.gradientSeed % 50)).slice(0, 8);
  }, [tracks]);

  const heroPlaylists: MuziiPlaylist[] = (playlists ?? []).slice(0, 6);

  const madeForYou = heroPlaylists; // re-use worker's curated lists

  const newAlbums = useMemo(() => {
    if (!tracks) return [];
    return uniqueAlbums(tracks).slice(0, 12);
  }, [tracks]);

  const artists = useMemo(() => {
    if (!tracks) return [];
    return uniqueArtists(tracks).slice(0, 8);
  }, [tracks]);

  const handlePlaylistClick = (id: string) => {
    const pl = (playlists ?? []).find(p => p.id === id);
    if (pl && pl.tracks) setTracks(pl.tracks);
    navigate({ name: "playlist", id });
  };

  const currentHour = new Date().getHours();
  const greeting = currentHour < 5 ? "Still up?" : currentHour < 12 ? "Good morning" : currentHour < 18 ? "Good afternoon" : "Good evening";

  if (error) {
    return (
      <div className="flex min-h-[50vh] flex-col items-center justify-center gap-2 px-6 text-center">
        <div className="text-lg font-semibold text-white">Couldn't reach the music service</div>
        <p className="max-w-md text-sm text-white/60">
          AuralX streams from the Cloudflare Worker at muzii.mn-bots.workers.dev.
          Check your connection and reload.
        </p>
        <button
          onClick={() => window.location.reload()}
          className="mt-3 rounded-full bg-[#fa2d48] px-5 py-2 text-sm font-semibold text-white hover:bg-[#ff3d58]"
        >
          Retry
        </button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-10 px-6 py-6 md:px-10 md:py-8">
      <section>
        <h1 className="text-3xl font-bold tracking-tight">{greeting}</h1>
        <p className="mt-1 text-white/60">Pick up where you left off, or try something made for you.</p>

        {loading && (
          <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {[0, 1, 2, 3, 4, 5].map(i => (
              <Skeleton key={i} className="h-16" />
            ))}
          </div>
        )}

        {!loading && (
          <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {heroPlaylists.map(pl => (
            <button
              key={pl.id}
              onClick={() => handlePlaylistClick(pl.id)}
              className="group flex items-center gap-3 overflow-hidden rounded-lg bg-white/5 pr-3 text-left transition-colors hover:bg-white/10"
            >
              <div
                className="h-16 w-16 shrink-0"
                style={{ background: pl.gradient ?? seedToGradient(pl.title.length * 37), backgroundSize: "cover" }}
              />
              <div className="min-w-0 flex-1 truncate font-semibold text-white">{pl.title}</div>
              <div className="flex h-10 w-10 shrink-0 scale-75 items-center justify-center rounded-full bg-[#fa2d48] opacity-0 shadow-lg transition-all group-hover:scale-100 group-hover:opacity-100">
                <PlayIcon size={16} className="text-white" />
              </div>
            </button>
          ))}
          </div>
        )}
      </section>

      {topSongs.length > 0 && (
        <section>
          <div className="mb-4 flex items-end justify-between">
            <h2 className="text-2xl font-bold">Your Top Songs</h2>
            <button
              onClick={() => play(topSongs.map(t => t.id), 0, "Your Top Songs")}
              className="text-sm font-medium text-[#fa2d48] hover:underline"
            >
              Play all
            </button>
          </div>
          <div className="rounded-xl bg-white/[0.03] p-2">
            {topSongs.slice(0, 6).map((t, i) => (
              <TrackRow key={t.id} track={t} index={i} showArtwork queueContext={topSongs.map(x => x.id)} />
            ))}
          </div>
        </section>
      )}

      {recentlyPlayed.length > 0 && (
        <section>
          <h2 className="mb-4 text-2xl font-bold">Recently Played</h2>
          <div className="-mx-1 flex gap-4 overflow-x-auto px-1 pb-2">
            {recentlyPlayed.map(t => (
              <div key={t.id} className="w-40 shrink-0">
                <MediaCard
                  kind="album"
                  id={`album:${t.album}`}
                  title={t.title}
                  subtitle={t.artist}
                  coverUrl={t.artworkUrl}
                  gradientSeed={t.gradientSeed}
                />
              </div>
            ))}
          </div>
        </section>
      )}

      {madeForYou.length > 0 && (
        <section>
          <h2 className="mb-4 text-2xl font-bold">Made for You</h2>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
            {madeForYou.map(pl => (
              <div key={pl.id} onClick={() => handlePlaylistClick(pl.id)}>
                <MediaCard
                  kind="playlist"
                  id={pl.id}
                  title={pl.title}
                  subtitle={pl.description}
                  coverUrl={pl.gradient}
                  gradientSeed={pl.title.length * 13 + 7}
                />
              </div>
            ))}
          </div>
        </section>
      )}

      {newAlbums.length > 0 && (
        <section>
          <h2 className="mb-4 text-2xl font-bold">Albums</h2>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
            {newAlbums.slice(0, 12).map(a => (
              <MediaCard
                key={a.album}
                kind="album"
                id={`album:${a.album}`}
                title={a.album}
                subtitle={`${a.artist}`}
                coverUrl={a.artworkUrl}
                gradientSeed={a.gradientSeed}
                onPlay={() => play(a.tracks.map(t => t.id), 0, a.album)}
              />
            ))}
          </div>
        </section>
      )}

      {artists.length > 0 && (
        <section>
          <h2 className="mb-4 text-2xl font-bold">Artists</h2>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5 xl:grid-cols-6">
            {artists.slice(0, 6).map(a => (
              <MediaCard
                key={a.artist}
                kind="artist"
                id={`artist:${a.artist}`}
                title={a.artist}
                subtitle="Artist"
                coverUrl={a.artworkUrl}
                gradientSeed={a.gradientSeed}
                rounded="full"
                onPlay={() => play(a.tracks.map(t => t.id), 0, a.artist)}
              />
            ))}
          </div>
        </section>
      )}

      <footer className="pb-6 text-xs text-white/40">
        <p>AuralX plays what fits — powered by the Cloudflare Worker with ad-blocking baked in. <span className="text-[#fa2d48]">And never an ad.</span></p>
      </footer>
    </div>
  );
}
