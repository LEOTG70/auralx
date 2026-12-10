/**
 * Client for the Muzii Cloudflare Worker — the real backing service for AuralX.
 *
 *   GET  /health              → { ok, app, provider, chain, adblock }
 *   GET  /api/catalog         → Track[]
 *   GET  /api/search?q=       → Track[]
 *   GET  /api/playlists       → Playlist[] (with embedded tracks + gradient)
 *   GET  /api/radio           → Track[]
 *   GET  /api/track/:id       → Track
 *   GET  /api/stream/:id      → audio bytes (range supported, CORS *)
 *   POST /api/playlist/import → { source, title, tracks, unmatched }
 *   GET  /api/jam/:code       → JamRoomState
 *   POST /api/jam             → { hostToken, code, state }
 *
 * Every call is defensive: the worker may be cold, rate-limited or offline, and
 * AuralX has to keep working (synth render + bundled catalogue) when it is.
 *
 * NOTE (Vite port): the original read `process.env.MUZII_API_BASE` and passed a
 * Next-only `next: { revalidate }` fetch option. Both are replaced with a Vite
 * env read (`import.meta.env`) and a standard `RequestInit`.
 */
import type { EdgeStatus, JamRoomState, Mood, Playlist, Track } from "@/lib/types";

export const MUZII_BASE =
  (import.meta.env.VITE_MUZII_API_BASE as string | undefined) ??
  "https://muzii.mn-bots.workers.dev";

type RawTrack = {
  id: string;
  title?: string;
  artist?: string;
  album?: string;
  durationSec?: number;
  streamUrl?: string;
  artworkUrl?: string;
  gradientSeed?: number;
  language?: string;
};

type RawPlaylist = {
  id: string;
  title?: string;
  description?: string;
  trackIds?: string[];
  gradient?: string;
  tracks?: RawTrack[];
};

const MOODS: Mood[] = ["melody", "pulse", "ambient", "warm", "nocturne"];
const SCALES = ["major", "minor", "dorian", "pentatonic", "lydian"];

/** Deterministic musical parameters so the synth fallback still fits the track. */
function deriveParams(seed: number) {
  const s = Math.abs(Math.floor(seed)) || 7;
  return {
    mood: MOODS[s % MOODS.length],
    scale: SCALES[(s * 7) % SCALES.length],
    root: 48 + (s % 16),
    bpm: 74 + ((s * 13) % 52),
  };
}

function secondsFrom(raw: RawTrack): number {
  if (raw.durationSec && raw.durationSec > 0) return Math.round(raw.durationSec);
  // some providers fold the duration into the album field ("2:52")
  const m = /^(\d{1,3}):(\d{2})$/.exec((raw.album ?? "").trim());
  if (m) return Number(m[1]) * 60 + Number(m[2]);
  return 0;
}

export function toTrack(raw: RawTrack): Track {
  const seed = Number.isFinite(raw.gradientSeed) ? Number(raw.gradientSeed) : 0;
  const params = deriveParams(seed);
  const stream = raw.streamUrl ?? "";
  return {
    key: String(raw.id),
    groupId: String(raw.id),
    source: "worker",
    title: raw.title ?? "Untitled",
    artist: raw.artist ?? "Unknown artist",
    album: raw.album ?? "Single",
    cover: raw.artworkUrl ?? "",
    seconds: secondsFrom(raw),
    language: raw.language ?? "en",
    mood: params.mood,
    scale: params.scale,
    root: params.root,
    bpm: params.bpm,
    year: new Date().getFullYear(),
    gradientSeed: seed,
    // ytmusic:// entries resolve through the worker's stream endpoint
    streamUrl: /^https?:\/\//.test(stream)
      ? stream
      : `${MUZII_BASE}/api/stream/${encodeURIComponent(String(raw.id))}`,
  };
}

async function workerFetch<T>(
  path: string,
  init?: RequestInit,
  _revalidate = 60
): Promise<T | null> {
  try {
    const res = await fetch(`${MUZII_BASE}${path}`, {
      ...init,
      headers: { accept: "application/json", ...(init?.headers ?? {}) },
      signal: AbortSignal.timeout(9000),
    });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch (err) {
    console.error(`[auralx] muzii ${path} failed`, err);
    return null;
  }
}

export async function getEdgeStatus(): Promise<EdgeStatus | null> {
  return workerFetch<EdgeStatus>("/health", undefined, 30);
}

export async function getWorkerCatalog(): Promise<Track[] | null> {
  const raw = await workerFetch<RawTrack[]>("/api/catalog", undefined, 120);
  if (!Array.isArray(raw) || raw.length === 0) return null;
  return raw.map(toTrack);
}

export async function searchWorker(q: string): Promise<Track[]> {
  const raw = await workerFetch<RawTrack[]>(
    `/api/search?q=${encodeURIComponent(q)}`,
    undefined,
    30
  );
  return Array.isArray(raw) ? raw.map(toTrack) : [];
}

export async function getWorkerTrack(id: string): Promise<Track | null> {
  const raw = await workerFetch<RawTrack>(
    `/api/track/${encodeURIComponent(id)}`,
    undefined,
    300
  );
  return raw && raw.id ? toTrack(raw) : null;
}

export async function getWorkerRadio(): Promise<Track[]> {
  const raw = await workerFetch<RawTrack[]>("/api/radio", undefined, 60);
  return Array.isArray(raw) ? raw.map(toTrack) : [];
}

export async function getWorkerPlaylists(): Promise<Playlist[] | null> {
  const raw = await workerFetch<RawPlaylist[]>("/api/playlists", undefined, 120);
  if (!Array.isArray(raw) || raw.length === 0) return null;
  return raw.map((p) => ({
    id: String(p.id),
    title: p.title ?? "Untitled playlist",
    description: p.description ?? "",
    gradient:
      p.gradient ??
      "linear-gradient(135deg, rgba(94,231,196,0.35), rgba(138,123,255,0.35))",
    tracks: (p.tracks ?? []).map(toTrack),
  }));
}

export async function importPlaylist(input: string): Promise<{
  source?: string;
  title?: string;
  tracks: Track[];
  unmatched: { query: string; reason: string }[];
  notice?: string;
} | null> {
  const raw = await workerFetch<{
    source?: string;
    title?: string;
    tracks?: RawTrack[];
    unmatched?: { query: string; reason: string }[];
    notice?: string;
  }>("/api/playlist/import", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ input }),
  });
  if (!raw) return null;
  return {
    source: raw.source,
    title: raw.title,
    tracks: (raw.tracks ?? []).map(toTrack),
    unmatched: raw.unmatched ?? [],
    notice: raw.notice,
  };
}

export async function createJam(hostName: string): Promise<{
  hostToken: string;
  code: string;
  state: JamRoomState;
} | null> {
  return workerFetch<{ hostToken: string; code: string; state: JamRoomState }>(
    "/api/jam",
    {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ hostName }),
    },
    0
  );
}

export async function getJamState(code: string): Promise<JamRoomState | null> {
  const raw = await workerFetch<JamRoomState | JamRoomState[] | { error: string }>(
    `/api/jam/${encodeURIComponent(code)}`,
    undefined,
    0
  );
  if (!raw || typeof raw !== "object") return null;
  if ("error" in raw) return null;
  if (Array.isArray(raw)) return raw[0] ?? null;
  return raw as JamRoomState;
}

export async function syncJam(
  code: string,
  payload: Record<string, unknown>
): Promise<JamRoomState | null> {
  const raw = await workerFetch<JamRoomState | { error: string }>(
    `/api/jam/${encodeURIComponent(code)}`,
    {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(payload),
    },
    0
  );
  if (!raw || typeof raw !== "object" || "error" in raw) return null;
  return raw as JamRoomState;
}

export function streamEndpointFor(id: string): string {
  return `${MUZII_BASE}/api/stream/${encodeURIComponent(id)}`;
}
