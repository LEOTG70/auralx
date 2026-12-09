"use client";

import { useState } from "react";
import clsx from "clsx";
import { MediaCard } from "@/components/MediaCard";
import { usePlayer } from "@/lib/playerStore";
import { useView } from "@/lib/viewStore";
import { useCatalog, uniqueAlbums, uniqueArtists } from "@/lib/hooks";
import { TrackRow } from "@/components/TrackRow";
import { PlayIcon, HeartIcon } from "@/components/icons";

type Tab = "playlists" | "albums" | "artists" | "songs" | "downloaded";

export function LibraryView() {
  const [tab, setTab] = useState<Tab>("playlists");
  const likedIds = usePlayer(s => s.likedIds);
  const play = usePlayer(s => s.play);
  const setTracks = usePlayer(s => s.setTracks);
  const navigate = useView(s => s.navigate);
  const { tracks, playlists } = useCatalog();

  const tabs: { id: Tab; label: string }[] = [
    { id: "playlists", label: "Playlists" },
    { id: "albums", label: "Albums" },
    { id: "artists", label: "Artists" },
    { id: "songs", label: "Songs" },
    { id: "downloaded", label: "Downloaded" },
  ];

  const likedTracks = tracks ? tracks.filter(t => likedIds.includes(t.id)) : [];
  const albums = tracks ? uniqueAlbums(tracks) : [];
  const artists = tracks ? uniqueArtists(tracks) : [];

  return (
    <div className="flex flex-col px-6 py-6 md:px-10 md:py-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h1 className="text-3xl font-bold">Library</h1>
        <div className="flex flex-wrap gap-2">
          {tabs.map(t => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={clsx(
                "rounded-full px-4 py-1.5 text-sm font-medium transition-colors",
                tab === t.id ? "bg-white text-black" : "bg-white/10 text-white hover:bg-white/15",
              )}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-6">
        {tab === "playlists" && (
          <div>
            <div className="mb-6">
              <button
                onClick={() => navigate({ name: "liked" })}
                className="group flex w-full items-center gap-4 rounded-xl bg-white/[0.04] p-4 text-left transition-colors hover:bg-white/[0.08]"
              >
                <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-[#fa2d48] to-[#ff006e]">
                  <HeartIcon size={32} className="text-white" filled />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-lg font-semibold">Liked Songs</div>
                  <div className="text-sm text-white/60">Playlist · {likedTracks.length} songs</div>
                </div>
                <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#fa2d48] opacity-0 shadow-lg transition-opacity group-hover:opacity-100">
                  <PlayIcon size={20} className="text-white" />
                </div>
              </button>
            </div>

            <h2 className="mb-3 text-xl font-bold">All Playlists</h2>
            {!playlists && <p className="text-white/50">Loading…</p>}
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
              {(playlists ?? []).map(pl => (
                <MediaCard
                  key={pl.id}
                  kind="playlist"
                  id={pl.id}
                  title={pl.title}
                  subtitle={pl.description}
                  coverUrl={pl.gradient}
                  gradientSeed={pl.id.length * 11 + 3}
                  onPlay={() => {
                    if (pl.tracks && pl.tracks.length) {
                      setTracks(pl.tracks);
                      play(pl.tracks, 0, pl.title);
                    }
                  }}
                />
              ))}
            </div>
          </div>
        )}

        {tab === "albums" && (
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
            {albums.map(a => (
              <MediaCard
                key={a.album}
                kind="album"
                id={`album:${a.album}`}
                title={a.album}
                subtitle={`${a.artist}`}
                coverUrl={a.artworkUrl}
                gradientSeed={a.gradientSeed}
                onPlay={() => { setTracks(a.tracks); play(a.tracks, 0, a.album); }}
              />
            ))}
          </div>
        )}

        {tab === "artists" && (
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5 xl:grid-cols-6">
            {artists.map(a => (
              <MediaCard
                key={a.artist}
                kind="artist"
                id={`artist:${a.artist}`}
                title={a.artist}
                subtitle="Artist"
                coverUrl={a.artworkUrl}
                gradientSeed={a.gradientSeed}
                rounded="full"
                onPlay={() => { setTracks(a.tracks); play(a.tracks, 0, a.artist); }}
              />
            ))}
          </div>
        )}

        {tab === "songs" && (
          <div>
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-xl font-bold">Your Liked Songs</h2>
              {likedTracks.length > 0 && (
                <button
                  onClick={() => { setTracks(likedTracks); play(likedTracks, 0, "Liked Songs"); }}
                  className="rounded-full bg-[#fa2d48] px-4 py-1.5 text-sm font-medium text-white hover:bg-[#ff3d58]"
                >
                  Play all
                </button>
              )}
            </div>
            {likedTracks.length > 0 ? (
              <div className="rounded-xl bg-white/[0.03] p-2">
                {likedTracks.map((t, i) => (
                  <TrackRow key={t.id} track={t} index={i} queueContext={likedIds} />
                ))}
              </div>
            ) : (
              <div className="rounded-xl bg-white/[0.03] p-8 text-center text-white/50">
                <HeartIcon size={48} className="mx-auto mb-2 text-white/20" />
                <p className="text-lg font-medium text-white">Songs you like will appear here</p>
                <p className="mt-1 text-sm">Tap the heart on any song to save it.</p>
              </div>
            )}
          </div>
        )}

        {tab === "downloaded" && (
          <div className="rounded-xl bg-white/[0.03] p-8 text-center text-white/60">
            <p className="text-lg font-medium text-white">Works offline, automatically</p>
            <p className="mx-auto mt-2 max-w-md text-sm">
              AuralX caches what you play in the background so you can keep listening when your connection drops.
              No manual downloads needed. Your queue and position are always saved on this device.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
