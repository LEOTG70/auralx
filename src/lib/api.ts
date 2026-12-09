// AuralX client — talks to the Muzii Cloudflare Worker that backs the
// catalog, search, playlists, radio, jam, and streaming.
//
// Override with NEXT_PUBLIC_MUZII_API_BASE to point at your own Worker,
// e.g. https://muzii.YOUR-DOMAIN.workers.dev

const DEFAULT_API_BASE = "https://muzii.mn-bots.workers.dev";

export const API_BASE: string =
  (typeof process !== "undefined" && process.env.NEXT_PUBLIC_MUZII_API_BASE) ||
  DEFAULT_API_BASE;

// Public releases page for auralx.apk downloads
export const RELEASES_URL: string =
  (typeof process !== "undefined" && process.env.NEXT_PUBLIC_RELEASES_URL) ||
  "https://github.com/LEOTG70/auralx/releases/latest";

// Canonical site URL (used only server-side for metadata; client uses window.location)
export const SITE_URL: string =
  (typeof process !== "undefined" && process.env.AURALX_URL) ||
  (typeof process !== "undefined" && process.env.NEXT_PUBLIC_SITE_URL) ||
  "";

export interface MuziiTrack {
  id: string;
  title: string;
  artist: string;
  album: string;
  durationSec: number;
  streamUrl: string;
  artworkUrl: string;
  gradientSeed: number;
}

export interface MuziiPlaylist {
  id: string;
  title: string;
  description?: string;
  trackIds: string[];
  gradient?: string;
  tracks?: MuziiTrack[];
}

// ---- Generic fetch wrapper -------------------------------------------------
async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers: {
      "Accept": "application/json",
      ...(init?.headers || {}),
    },
  });
  if (!res.ok) {
    throw new Error(`API ${path} failed: ${res.status}`);
  }
  return res.json() as Promise<T>;
}

// ---- Catalog ---------------------------------------------------------------
let _catalogPromise: Promise<MuziiTrack[]> | null = null;
export function getCatalog(): Promise<MuziiTrack[]> {
  if (!_catalogPromise) {
    _catalogPromise = api<MuziiTrack[]>("/api/catalog").catch((err) => {
      console.warn("catalog fetch failed", err);
      return [];
    });
  }
  return _catalogPromise;
}

// ---- Playlists -------------------------------------------------------------
let _playlistsPromise: Promise<MuziiPlaylist[]> | null = null;
export function getPlaylists(): Promise<MuziiPlaylist[]> {
  if (!_playlistsPromise) {
    _playlistsPromise = api<MuziiPlaylist[]>("/api/playlists").catch((err) => {
      console.warn("playlists fetch failed", err);
      return [];
    });
  }
  return _playlistsPromise;
}

// ---- Search ----------------------------------------------------------------
export function search(q: string): Promise<MuziiTrack[]> {
  if (!q.trim()) return Promise.resolve([]);
  return api<MuziiTrack[]>(`/api/search?q=${encodeURIComponent(q)}`);
}

// ---- Radio -----------------------------------------------------------------
export function getRadio(seed?: string): Promise<MuziiTrack[]> {
  const q = seed ? `?seed=${encodeURIComponent(seed)}` : "";
  return api<MuziiTrack[]>(`/api/radio${q}`).catch(() => []);
}

// ---- Single track ----------------------------------------------------------
const trackCache = new Map<string, MuziiTrack>();
export async function getTrack(id: string): Promise<MuziiTrack | undefined> {
  if (trackCache.has(id)) return trackCache.get(id);
  // Try catalog first
  const catalog = await getCatalog();
  const hit = catalog.find(t => t.id === id);
  if (hit) {
    trackCache.set(id, hit);
    return hit;
  }
  // Otherwise fetch from /api/track/:id
  try {
    const t = await api<MuziiTrack>(`/api/track/${encodeURIComponent(id)}`);
    trackCache.set(id, t);
    return t;
  } catch {
    return undefined;
  }
}

// Batch-hydrate a list of IDs preserving order.
export async function getTracksByIds(ids: string[]): Promise<MuziiTrack[]> {
  const catalog = await getCatalog();
  const byId = new Map(catalog.map(t => [t.id, t]));
  const results: MuziiTrack[] = [];
  const missing: string[] = [];
  for (const id of ids) {
    const t = byId.get(id);
    if (t) results.push(t);
    else missing.push(id);
  }
  // For anything not in catalog, fetch individually
  await Promise.all(missing.map(async (id) => {
    const t = await getTrack(id);
    if (t) {
      const idx = ids.indexOf(id);
      results.splice(idx, 0, t);
    }
  }));
  // Re-sort based on original ids order
  const order = new Map(ids.map((id, i) => [id, i]));
  results.sort((a, b) => (order.get(a.id) ?? 9999) - (order.get(b.id) ?? 9999));
  return results;
}

// ---- Helpers ---------------------------------------------------------------
// Derive a CSS gradient from a gradientSeed (same way the worker/docs describe,
// but we compute it client-side too for consistent artwork backgrounds when
// track artwork is missing or we want a gradient tile).
export function seedToGradient(seed: number): string {
  const hue1 = seed % 360;
  const hue2 = (seed * 7 + 120) % 360;
  return `linear-gradient(135deg, hsl(${hue1}, 70%, 55%) 0%, hsl(${hue2}, 75%, 45%) 100%)`;
}

// The Muzii Worker returns streamUrl values like
//   https://www.soundhelix.com/examples/js/electronic/SoundHelix-Song-N.mp3
// Those /js/electronic/ paths don't exist on SoundHelix (they 500). The real
// working URLs live under /examples/mp3/. Rewrite them here so tracks play.
function fixStreamUrl(raw: string | undefined, id: string): string {
  if (!raw) return streamUrlFor(id);
  if (raw.startsWith("ytmusic://") || raw.startsWith("jiosaavn://")) {
    return streamUrlFor(id);
  }
  // SoundHelix path fix
  if (raw.includes("soundhelix.com/examples/js/")) {
    return raw.replace("/examples/js/", "/examples/").replace(/\/electronic\/?/, "/");
  }
  return raw;
}

// Build a proxied stream URL so audio tags can range-request without issues.
// (Direct streamUrl also works thanks to CORS, but route through our API so
// the ad-blocker service worker can also filter ads before they hit.)
export function streamUrlFor(trackId: string): string {
  return `/api/stream/${encodeURIComponent(trackId)}`;
}

// Resolve the actual playable URL for a track.
export function playableUrl(t: MuziiTrack): string {
  return fixStreamUrl(t.streamUrl, t.id);
}

// ---- Jam -------------------------------------------------------------------
// Jam uses a simple polling API on the worker.
export async function jamGet(code: string): Promise<{ code: string; host?: string; listeners?: number; currentTrackId?: string; positionMs?: number; isPlaying?: boolean; } | null> {
  try {
    return await api(`/api/jam/${encodeURIComponent(code.toUpperCase())}`);
  } catch {
    return null;
  }
}
