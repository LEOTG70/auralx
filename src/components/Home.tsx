"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Clock3,
  Heart,
  Play,
  Radio,
  RefreshCw,
  Shield,
  Sparkles,
  TrendingUp,
  Waves,
} from "lucide-react";
import type { AudioEngine } from "@/lib/audio";
import {
  fmtDur,
  langLabel,
  type EdgeStatus,
  type Playlist,
  type Track,
} from "@/lib/types";
import { AlbumCard, Artwork, TrackRow, Visualizer } from "@/components/ui";

type AlbumGroup = {
  album: string;
  artist: string;
  cover: string;
  gradientSeed: number;
  year: number;
  tracks: Track[];
};

export default function Home({
  tracks,
  refreshing,
  onRefresh,
  heroImage,
  engine,
  currentKey,
  playing,
  likes,
  dislikes,
  recent,
  languages,
  playlists,
  radio,
  edge,
  source,
  onPlayTrack,
  onPlayKeys,
  onLike,
  onDislike,
  onInstall,
}: {
  tracks: Track[];
  refreshing: boolean;
  onRefresh: () => void;
  heroImage: string;
  engine: AudioEngine | null;
  currentKey: string | null;
  playing: boolean;
  likes: string[];
  dislikes: string[];
  recent: { key: string; at: number }[];
  languages: string[];
  playlists: Playlist[];
  radio: Track[];
  edge: EdgeStatus | null;
  source: "worker" | "local";
  onPlayTrack: (track: Track) => void;
  onPlayKeys: (keys: string[]) => void;
  onLike: (track: Track) => void;
  onDislike: (track: Track) => void;
  onInstall: () => void;
}) {
  const [greeting, setGreeting] = useState("Welcome back");

  useEffect(() => {
    const h = new Date().getHours();
    setGreeting(
      h < 5 ? "Still up" : h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening"
    );
  }, []);

  const byKey = useMemo(() => new Map(tracks.map((t) => [t.key, t])), [tracks]);

  const albums = useMemo<AlbumGroup[]>(() => {
    const map = new Map<string, AlbumGroup>();
    tracks.forEach((t) => {
      const existing = map.get(t.album);
      if (existing) existing.tracks.push(t);
      else
        map.set(t.album, {
          album: t.album,
          artist: t.artist,
          cover: t.cover,
          gradientSeed: t.gradientSeed,
          year: t.year,
          tracks: [t],
        });
    });
    return [...map.values()];
  }, [tracks]);

  const unique = useMemo(() => {
    const seen = new Set<string>();
    return tracks.filter((t) => (seen.has(t.groupId) ? false : (seen.add(t.groupId), true)));
  }, [tracks]);

  const topSongs = useMemo(() => {
    const likedFirst = unique.filter((t) => likes.includes(t.key));
    const rest = unique.filter((t) => !likes.includes(t.key) && !dislikes.includes(t.key));
    return [...likedFirst, ...rest].slice(0, 6);
  }, [unique, likes, dislikes]);

  const recentTracks = useMemo(
    () =>
      recent
        .map((r) => byKey.get(r.key))
        .filter((t): t is Track => Boolean(t))
        .slice(0, 6),
    [recent, byKey]
  );

  const inLanguage = (code: string) => unique.filter((t) => t.language === code).slice(0, 6);
  const byMood = (moods: string[]) => unique.filter((t) => moods.includes(t.mood)).slice(0, 6);

  const onRepeatKeys = useMemo(() => {
    const seed = likes.length ? likes : topSongs.map((t) => t.key);
    const rest = unique.filter((t) => !seed.includes(t.key)).map((t) => t.key);
    return [...seed, ...rest].slice(0, 8);
  }, [likes, topSongs, unique]);

  const mosaic = useMemo(
    () =>
      [
        ...new Set(
          onRepeatKeys.map((k) => byKey.get(k)).filter(Boolean)
        ),
      ].slice(0, 4) as Track[],
    [onRepeatKeys, byKey]
  );

  return (
    <div className="mx-auto max-w-[1440px] space-y-14 px-5 pb-24 pt-6 sm:px-8 lg:px-12">
      {/* ── hero ─────────────────────────────────────────────────────── */}
      <section id="home" className="relative overflow-hidden rounded-[28px] grain">
        <img src={heroImage} alt="" className="absolute inset-0 h-full w-full object-cover object-right" />
        <div className="absolute inset-0 bg-gradient-to-r from-ink via-ink/92 to-ink/25" />
        <div className="absolute inset-0 bg-gradient-to-t from-ink via-transparent to-transparent" />

        <div className="relative flex flex-col gap-8 p-8 sm:p-12 lg:p-14">
          <div className="flex flex-wrap items-center gap-2">
            <span className="label text-[9px] text-mint">{greeting}</span>
            <span className="h-px w-10 bg-line" />
            <span className="label text-[9px]">
              {source === "worker" ? "streaming live from the muzii edge" : "offline catalogue · synth render"}
            </span>
            <span className="h-px w-10 bg-line" />
            <span className="label text-[9px]">session · nothing repeats</span>
          </div>

          <h1 className="max-w-[15ch] font-display text-[clamp(2.6rem,7vw,5.6rem)] font-bold leading-[0.92] tracking-[-0.035em]">
            Music that never
            <span className="block text-mint">stops for an ad.</span>
          </h1>

          <p className="max-w-[52ch] text-[15px] leading-relaxed text-muted sm:text-[17px]">
            AuralX streams through the Muzii Cloudflare Worker with its ad blocker switched
            on, plays in the background with the screen off, and installs from this browser —
            no store, no APK required.
          </p>

          <div className="flex flex-wrap items-center gap-3">
            <button
              onClick={() => onPlayKeys(onRepeatKeys)}
              className="group flex items-center gap-3 rounded-full bg-mint px-6 py-3.5 text-[14px] font-bold text-ink transition-transform hover:scale-[1.03]"
            >
              <Play size={17} fill="currentColor" />
              Play the On repeat station
            </button>
            <button
              onClick={onInstall}
              className="flex items-center gap-2 rounded-full border border-line bg-ink/60 px-6 py-3.5 text-[14px] font-bold text-text transition-colors hover:border-mint/50"
            >
              Install AuralX
            </button>
          </div>

          <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-3 rounded-2xl border border-line/70 bg-ink/50 px-4 py-3 backdrop-blur-sm">
            <Waves size={16} className="text-mint" />
            <p className="min-w-[220px] flex-1 text-[11.5px] text-muted">
              Meters run live: streamed tracks play through the worker, everything else is
              rendered by the AuralX synth in your browser.
            </p>
            <Visualizer
              engine={engine}
              active={playing}
              bars={34}
              className="hidden h-8 w-52 sm:block"
            />
            <button
              onClick={onRefresh}
              className={`label flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1 text-[8px] transition-colors ${
                source === "worker"
                  ? "border-mint/30 text-mint hover:border-mint/60"
                  : "border-amber/50 text-amber hover:border-amber"
              }`}
            >
              <RefreshCw size={11} className={refreshing ? "animate-spin" : ""} />
              {source === "worker"
                ? refreshing
                  ? "syncing edge…"
                  : `edge · live · ${tracks.length} tracks`
                : refreshing
                  ? "reconnecting…"
                  : "edge offline — tap to retry"}
            </button>
            <span className="label flex shrink-0 items-center gap-1.5 rounded-full border border-mint/30 px-2.5 py-1 text-[8px] text-mint">
              <Shield size={11} /> ad blocker · {edge?.adblock ?? "local"}
            </span>
          </div>
        </div>
      </section>

      {/* ── on repeat station ────────────────────────────────────────── */}
      <section className="settle">
        <SectionHead icon={<Radio size={15} />} label="On repeat" title="Built from what you keep playing" />
        <div className="mt-5 flex flex-col gap-6 rounded-3xl border border-line bg-panel p-6 sm:flex-row sm:items-center sm:p-8">
          <div className="flex shrink-0 -space-x-6">
            {mosaic.map((track, i) => (
              <Artwork
                key={track.key}
                src={track.cover}
                seed={track.gradientSeed}
                alt=""
                rounded="rounded-2xl"
                className="h-24 w-24 border-2 border-panel shadow-xl shadow-black/40"
              />
            ))}
          </div>
          <div className="min-w-0 flex-1">
            <p className="label text-[9px] text-mint">station · adapts daily</p>
            <h3 className="mt-2 font-display text-2xl font-bold leading-tight">On repeat</h3>
            <p className="mt-2 max-w-[56ch] text-[13.5px] leading-relaxed text-muted">
              Top songs, recently played, and the ones you never skip — weighted toward what
              you actually keep playing. Play a melody and you get melodies: the same song
              never comes back mid-session, and different uploads of one song count as one song.
            </p>
            <div className="mt-4 flex flex-wrap items-center gap-3">
              <button
                onClick={() => onPlayKeys(onRepeatKeys)}
                className="flex items-center gap-2.5 rounded-full bg-text px-5 py-2.5 text-[13px] font-bold text-ink transition-transform hover:scale-[1.03]"
              >
                <Play size={15} fill="currentColor" /> Play station
              </button>
              <span className="num text-[11px] text-muted">
                {onRepeatKeys.length} tracks queued · {tracks.length} in the catalogue
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* ── playlists from the worker ────────────────────────────────── */}
      {playlists.length > 0 && (
        <section className="settle">
          <SectionHead
            icon={<Sparkles size={15} />}
            label="From the Muzii edge"
            title="Playlists, straight from the worker"
          />
          <div className="mt-5 grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
            {playlists.map((playlist) => (
              <button
                key={playlist.id}
                onClick={() => onPlayKeys(playlist.tracks.map((t) => t.key))}
                className="group relative overflow-hidden rounded-2xl border border-line p-5 text-left transition-transform hover:-translate-y-1"
                style={{ background: playlist.gradient }}
              >
                <div className="absolute inset-0 bg-ink/55 transition-opacity group-hover:bg-ink/40" />
                <div className="relative">
                  <p className="label text-[8.5px] text-white/70">playlist · {playlist.id}</p>
                  <h3 className="mt-2 font-display text-[22px] font-bold leading-tight text-white">
                    {playlist.title}
                  </h3>
                  <p className="mt-1.5 max-w-[36ch] text-[12px] leading-relaxed text-white/75">
                    {playlist.description || "Curated on the edge."}
                  </p>
                  <div className="mt-4 flex items-center gap-3">
                    <span className="flex items-center gap-2 rounded-full bg-white px-4 py-2 text-[11.5px] font-bold text-ink">
                      <Play size={13} fill="currentColor" />
                      Play {playlist.tracks.length} tracks
                    </span>
                    <span className="num text-[10.5px] text-white/70">
                      {fmtDur(playlist.tracks.reduce((sum, t) => sum + t.seconds, 0))} total
                    </span>
                  </div>
                </div>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* ── radio ────────────────────────────────────────────────────── */}
      <section className="settle">
        <SectionHead icon={<Radio size={15} />} label="Radio" title="Stations from the worker chain" />
        {radio.length > 0 ? (
          <div className="mt-5 flex gap-5 overflow-x-auto pb-2">
            {radio.map((track) => (
              <AlbumCard
                key={track.key}
                cover={track.cover}
                seed={track.gradientSeed}
                title={track.title}
                subtitle={`${track.artist} · ${fmtDur(track.seconds)}`}
                eyebrow="Live radio"
                onClick={() => onPlayTrack(track)}
              />
            ))}
          </div>
        ) : (
          <div className="mt-4 rounded-2xl border border-dashed border-line px-6 py-8">
            <p className="text-[13px] leading-relaxed text-muted">
              <span className="font-semibold text-text">/api/radio</span> is returning an empty
              list on this build of the worker, so AuralX falls back to the On repeat station
              above. It switches over automatically the moment the worker publishes stations.
            </p>
          </div>
        )}
      </section>

      {/* ── top songs ────────────────────────────────────────────────── */}
      <section id="top" className="settle scroll-mt-28">
        <SectionHead icon={<TrendingUp size={15} />} label="Top songs" title="What you keep coming back to" />
        <div className="mt-4 grid gap-x-8 lg:grid-cols-2">
          {topSongs.map((track, i) => (
            <TrackRow
              key={track.key}
              track={track}
              index={i}
              isCurrent={currentKey === track.key}
              isPlaying={playing}
              liked={likes.includes(track.key)}
              disliked={dislikes.includes(track.key)}
              onPlay={onPlayTrack}
              onLike={onLike}
              onDislike={onDislike}
            />
          ))}
        </div>
      </section>

      {/* ── recently played ──────────────────────────────────────────── */}
      <section id="recent" className="settle scroll-mt-28">
        <SectionHead icon={<Clock3 size={15} />} label="Recently played" title="Picks up where you left off" />
        {recentTracks.length === 0 ? (
          <div className="mt-4 rounded-2xl border border-dashed border-line px-6 py-8">
            <p className="text-[13px] text-muted">
              Nothing yet this session. Play something and it lands here — your queue and
              position survive closing the app.
            </p>
          </div>
        ) : (
          <div className="mt-5 flex gap-5 overflow-x-auto pb-2">
            {recentTracks.map((track) => (
              <AlbumCard
                key={track.key}
                cover={track.cover}
                seed={track.gradientSeed}
                title={track.title}
                subtitle={`${track.artist} · ${langLabel(track.language)}`}
                eyebrow="Played recently"
                onClick={() => onPlayTrack(track)}
              />
            ))}
          </div>
        )}
      </section>

      {/* ── language + mood shelves ──────────────────────────────────── */}
      <Shelf
        label="New in your languages"
        title={languages.length ? languages.map(langLabel).join(" · ") : "Every language"}
        tracks={[
          ...new Map(
            [...inLanguage("te"), ...inLanguage("hi"), ...inLanguage("ta")].map((t) => [t.key, t])
          ).values(),
        ]}
        onPlay={onPlayTrack}
        icon={<Sparkles size={15} />}
      />
      <Shelf
        label="Keeps the feel"
        title="Melodies, not a thumping remix three songs later"
        tracks={byMood(["melody", "warm"])}
        onPlay={onPlayTrack}
        icon={<Waves size={15} />}
      />
      <Shelf
        label="For the night drive"
        title="Nocturnes, low BPM, nothing shouting"
        tracks={byMood(["nocturne", "ambient"])}
        onPlay={onPlayTrack}
        icon={<Clock3 size={15} />}
      />

      {/* ── library ──────────────────────────────────────────────────── */}
      <section id="liked" className="settle scroll-mt-28">
        <SectionHead icon={<Heart size={15} />} label="Library" title="Liked Songs, in one place" />
        <div className="mt-5 grid grid-cols-2 gap-5 sm:grid-cols-3 xl:grid-cols-4">
          {albums.slice(0, 8).map((album) => (
            <AlbumCard
              key={album.album}
              cover={album.cover}
              seed={album.gradientSeed}
              title={album.album}
              subtitle={`${album.artist} · ${album.year}`}
              eyebrow={`${album.tracks.length} tracks`}
              badge={album.tracks.some((t) => likes.includes(t.key)) ? "In Liked Songs" : undefined}
              onClick={() => onPlayKeys(album.tracks.map((t) => t.key))}
            />
          ))}
        </div>
        <div className="mt-6 rounded-2xl border border-line bg-panel p-5">
          <p className="text-[13px] leading-relaxed text-muted">
            <span className="font-bold text-text">{likes.length} liked</span> ·{" "}
            <span className="font-bold text-text">{dislikes.length} marked &ldquo;not for me&rdquo;</span>{" "}
            — both live on this device and shape every station after them.
          </p>
        </div>
      </section>
    </div>
  );
}

function SectionHead({
  icon,
  label,
  title,
}: {
  icon: React.ReactNode;
  label: string;
  title: string;
}) {
  return (
    <div className="flex items-end justify-between gap-6 border-b border-line pb-3">
      <div>
        <p className="label flex items-center gap-2 text-[9px]">
          <span className="text-mint">{icon}</span>
          {label}
        </p>
        <h2 className="mt-2 font-display text-[26px] font-bold leading-tight tracking-[-0.02em] sm:text-[32px]">
          {title}
        </h2>
      </div>
    </div>
  );
}

function Shelf({
  label,
  title,
  tracks,
  onPlay,
  icon,
}: {
  label: string;
  title: string;
  tracks: Track[];
  onPlay: (track: Track) => void;
  icon: React.ReactNode;
}) {
  return (
    <section className="settle">
      <SectionHead icon={icon} label={label} title={title} />
      {tracks.length === 0 ? (
        <p className="mt-4 text-[13px] text-muted">
          Nothing here yet — widen your languages, or search the whole catalogue.
        </p>
      ) : (
        <div className="mt-5 flex gap-5 overflow-x-auto pb-2">
          {tracks.map((track) => (
            <AlbumCard
              key={track.key}
              cover={track.cover}
              seed={track.gradientSeed}
              title={track.title}
              subtitle={`${track.artist} · ${langLabel(track.language)}`}
              eyebrow={track.album}
              onClick={() => onPlay(track)}
            />
          ))}
        </div>
      )}
    </section>
  );
}
