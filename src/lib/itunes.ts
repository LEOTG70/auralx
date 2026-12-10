/**
 * Fast, keyless, CORS-open global catalogue used as a parallel search source.
 *
 * The Muzii worker's JioSaavn/YouTube chain can be slow or degraded from some
 * edge colos (it falls back to a `demo` provider whose /api/stream ids 502).
 * Apple's iTunes Search API answers in ~300ms from anywhere and returns the
 * real songs people type (Bollywood, Tollywood, international…) with a
 * directly playable 30s preview on a global CDN plus real artwork.
 *
 * Every result is mapped to a Track with `source: "local"` on purpose: the
 * player then routes straight to `streamUrl` (the Apple preview) instead of
 * asking the Muzii edge to resolve an unknown id. If a preview ever fails, the
 * built-in Web Audio synth still renders the track using the derived params.
 */
import type { Mood, Track } from "@/lib/types";

type ITResult = {
  trackId?: number;
  collectionId?: number;
  trackName?: string;
  artistName?: string;
  collectionName?: string;
  artworkUrl100?: string;
  previewUrl?: string;
  trackTimeMillis?: number;
  releaseDate?: string;
};

const MOODS: Mood[] = ["melody", "pulse", "ambient", "warm", "nocturne"];
const SCALES = ["major", "minor", "dorian", "pentatonic", "lydian"];

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** Upscale Apple's 100px artwork to a crisp 600px square. */
function hiResArt(url?: string): string {
  if (!url) return "";
  return url.replace(/\/\d+x\d+(bb)?\.(jpg|jpeg|png|webp)/i, "/600x600bb.$2");
}

export function itunesToTrack(r: ITResult): Track {
  const id = String(r.trackId ?? hash(r.trackName ?? "track"));
  const seed = hash(id + "|" + (r.trackName ?? ""));
  const year = r.releaseDate ? Number(r.releaseDate.slice(0, 4)) : NaN;
  return {
    key: `it-${id}`,
    groupId: `it-album-${String(r.collectionId ?? id)}`,
    source: "local",
    title: r.trackName ?? "Untitled",
    artist: r.artistName ?? "Unknown artist",
    album: r.collectionName ?? "Single",
    cover: hiResArt(r.artworkUrl100),
    seconds: Math.max(1, Math.round((r.trackTimeMillis ?? 30000) / 1000)),
    // Apple does not label language; leave blank so the row shows no wrong chip.
    language: "",
    mood: MOODS[seed % MOODS.length],
    scale: SCALES[(seed >>> 3) % SCALES.length],
    root: 48 + (seed % 16),
    bpm: 84 + (seed % 40),
    year: Number.isFinite(year) ? year : new Date().getFullYear(),
    gradientSeed: seed % 360,
    streamUrl: r.previewUrl,
  };
}

export async function searchITunes(q: string, limit = 24): Promise<Track[]> {
  const term = q.trim();
  if (term.length < 2) return [];
  const url = `https://itunes.apple.com/search?term=${encodeURIComponent(
    term
  )}&media=music&entity=song&limit=${limit}`;
  try {
    const res = await fetch(url, {
      headers: { accept: "application/json" },
      signal: AbortSignal.timeout(12000),
    });
    if (!res.ok) return [];
    const json = (await res.json()) as { results?: ITResult[] };
    return (json.results ?? [])
      .filter((r) => Boolean(r.previewUrl) && Boolean(r.trackName))
      .map(itunesToTrack);
  } catch {
    return [];
  }
}
