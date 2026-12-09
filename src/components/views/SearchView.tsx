"use client";

import { useEffect, useMemo, useState } from "react";
import type { MuziiTrack, MuziiPlaylist } from "@/lib/api";
import { search } from "@/lib/api";
import { TrackRow } from "@/components/TrackRow";
import { MediaCard } from "@/components/MediaCard";
import { SearchIcon, GlobeIcon } from "@/components/icons";
import { usePlayer } from "@/lib/playerStore";
import { useCatalog, uniqueAlbums, uniqueArtists } from "@/lib/hooks";

const LANGUAGES = [
  { code: "en", label: "English" },
  { code: "es", label: "Español" },
  { code: "pt", label: "Português" },
  { code: "fr", label: "Français" },
  { code: "ko", label: "한국어" },
  { code: "ja", label: "日本語" },
];

const CATEGORIES = [
  { title: "Pop", color: "linear-gradient(135deg, #fa2d48, #ff6a00)" },
  { title: "Electronic", color: "linear-gradient(135deg, #667eea, #764ba2)" },
  { title: "Indie", color: "linear-gradient(135deg, #43e97b, #38f9d7)" },
  { title: "Chill", color: "linear-gradient(135deg, #4facfe, #00f2fe)" },
  { title: "Focus", color: "linear-gradient(135deg, #30cfd0, #330867)" },
  { title: "Soul", color: "linear-gradient(135deg, #f093fb, #f5576c)" },
  { title: "Rock", color: "linear-gradient(135deg, #ee0979, #ff6a00)" },
  { title: "Ambient", color: "linear-gradient(135deg, #8e2de2, #4a00e0)" },
];

export function SearchView() {
  const [q, setQ] = useState("");
  const [results, setResults] = useState<MuziiTrack[] | null>(null);
  const [loading, setLoading] = useState(false);
  const languages = usePlayer(s => s.languages);
  const toggleLanguage = usePlayer(s => s.toggleLanguage);
  const play = usePlayer(s => s.play);
  const setTracks = usePlayer(s => s.setTracks);
  const { tracks, playlists } = useCatalog();

  useEffect(() => {
    if (!q.trim()) { setResults(null); return; }
    setLoading(true);
    const handle = setTimeout(() => {
      search(q).then(r => { setResults(r); setLoading(false); }).catch(() => setLoading(false));
    }, 250);
    return () => clearTimeout(handle);
  }, [q]);

  // Group results for artists/albums
  const grouped = useMemo(() => {
    if (!results) return null;
    const byArtist = new Map<string, MuziiTrack[]>();
    const byAlbum = new Map<string, MuziiTrack[]>();
    for (const t of results) {
      if (!byArtist.has(t.artist)) byArtist.set(t.artist, []);
      byArtist.get(t.artist)!.push(t);
      if (!byAlbum.has(t.album)) byAlbum.set(t.album, []);
      byAlbum.get(t.album)!.push(t);
    }
    const artists = Array.from(byArtist.entries()).slice(0, 6).map(([name, ts]) => ({ name, first: ts[0]! }));
    const albums = Array.from(byAlbum.entries()).slice(0, 8).map(([name, ts]) => ({ name, first: ts[0]! }));
    return { tracks: results, artists, albums };
  }, [results]);

  return (
    <div className="flex flex-col px-6 py-6 md:px-10 md:py-8">
      <h1 className="text-3xl font-bold">Search</h1>

      <div className="mt-4 flex items-center gap-3 rounded-xl bg-white/10 px-4 py-2.5 focus-within:bg-white/15">
        <SearchIcon size={18} className="text-white/60" />
        <input
          type="text"
          placeholder="Songs, artists, albums, moods..."
          value={q}
          onChange={(e) => setQ(e.target.value)}
          className="w-full bg-transparent text-white placeholder:text-white/40 focus:outline-none"
        />
      </div>

      <div className="mt-4 rounded-xl bg-white/[0.03] p-4">
        <div className="flex items-center gap-2 text-sm font-semibold text-white">
          <GlobeIcon size={16} />
          <span>Your languages</span>
        </div>
        <p className="mt-1 text-xs text-white/50">Pick what you speak — your feed stays in these, but search reaches everything.</p>
        <div className="mt-3 flex flex-wrap gap-2">
          {LANGUAGES.map(l => {
            const active = languages.includes(l.code);
            return (
              <button
                key={l.code}
                onClick={() => toggleLanguage(l.code)}
                className={
                  "rounded-full px-3 py-1.5 text-sm transition-colors " +
                  (active ? "bg-[#fa2d48] text-white" : "bg-white/10 text-white/70 hover:bg-white/15")
                }
              >
                {l.label}
              </button>
            );
          })}
        </div>
      </div>

      {loading && <div className="mt-6 text-white/60">Searching…</div>}

      {grouped ? (
        <div className="mt-6 space-y-8">
          {grouped.tracks.length > 0 && (
            <section>
              <h2 className="mb-2 text-xl font-bold">Songs</h2>
              <div className="rounded-xl bg-white/[0.03] p-2">
                {grouped.tracks.slice(0, 10).map((t, i) => (
                  <TrackRow key={t.id} track={t} index={i} showArtwork queueContext={grouped.tracks.map(x => x.id)} />
                ))}
              </div>
            </section>
          )}
          {grouped.artists.length > 0 && (
            <section>
              <h2 className="mb-3 text-xl font-bold">Artists</h2>
              <div className="grid grid-cols-3 gap-4 sm:grid-cols-4 lg:grid-cols-6">
                {grouped.artists.map(a => (
                  <MediaCard key={a.name} kind="artist" id={`artist:${a.name}`} title={a.name} subtitle="Artist" coverUrl={a.first.artworkUrl} gradientSeed={a.first.gradientSeed} rounded="full" />
                ))}
              </div>
            </section>
          )}
          {grouped.albums.length > 0 && (
            <section>
              <h2 className="mb-3 text-xl font-bold">Albums</h2>
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
                {grouped.albums.map(a => (
                  <MediaCard key={a.name} kind="album" id={`album:${a.name}`} title={a.name} subtitle={a.first.artist} coverUrl={a.first.artworkUrl} gradientSeed={a.first.gradientSeed} />
                ))}
              </div>
            </section>
          )}
          {grouped.tracks.length === 0 && grouped.artists.length === 0 && (
            <div className="rounded-xl bg-white/[0.03] p-8 text-center text-white/50">
              <p className="text-lg font-medium text-white">No results for "{q}"</p>
              <p className="mt-1 text-sm">Try a different search or add more languages.</p>
            </div>
          )}
        </div>
      ) : !loading && (
        <div className="mt-8">
          <h2 className="mb-4 text-xl font-bold">Browse categories</h2>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {CATEGORIES.map((c, i) => (
              <button
                key={c.title}
                onClick={() => setQ(c.title)}
                className="relative aspect-[16/10] overflow-hidden rounded-xl p-4 text-left text-xl font-bold text-white shadow-md transition-transform hover:scale-[1.02]"
                style={{ background: c.color }}
              >
                <span className="relative z-10">{c.title}</span>
                <div
                  className="absolute -bottom-4 -right-4 h-24 w-24 rotate-12 rounded-lg bg-black/20"
                  aria-hidden
                />
              </button>
            ))}
          </div>

          {playlists && playlists.length > 0 && (
            <>
              <h2 className="mb-3 mt-10 text-xl font-bold">Featured playlists</h2>
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
                {playlists.map(pl => (
                  <MediaCard
                    key={pl.id}
                    kind="playlist"
                    id={pl.id}
                    title={pl.title}
                    subtitle={pl.description}
                    coverUrl={pl.gradient}
                    gradientSeed={pl.id.length * 7 + 3}
                  />
                ))}
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
