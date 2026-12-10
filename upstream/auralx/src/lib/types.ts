export type Mood = "melody" | "pulse" | "ambient" | "warm" | "nocturne";

export type Track = {
  key: string;
  groupId: string;
  source: "worker" | "local";
  title: string;
  artist: string;
  album: string;
  cover: string;
  seconds: number;
  language: string;
  mood: Mood;
  scale: string;
  root: number;
  bpm: number;
  year: number;
  gradientSeed: number;
  /** Playable https URL, or undefined when only the AuralX synth can render it. */
  streamUrl?: string;
};

export type Playlist = {
  id: string;
  title: string;
  description: string;
  gradient: string;
  tracks: Track[];
};

export type EdgeStatus = {
  ok: boolean;
  app: string;
  provider: string;
  chain: string[];
  adblock: string;
};

export type JamRoomState = {
  code: string;
  hostName: string;
  locked: boolean;
  active: boolean;
  queue: string[];
  index: number;
  currentTrack: { id?: string; title?: string; artist?: string } | null;
  positionMs: number;
  members: string[];
  youAreHost?: boolean;
};

export const LANGUAGES: { code: string; label: string; native: string }[] = [
  { code: "en", label: "English", native: "English" },
  { code: "hi", label: "Hindi", native: "हिन्दी" },
  { code: "te", label: "Telugu", native: "తెలుగు" },
  { code: "ta", label: "Tamil", native: "தமிழ்" },
  { code: "es", label: "Spanish", native: "Español" },
];

export function langLabel(code: string): string {
  return LANGUAGES.find((l) => l.code === code)?.native ?? code.toUpperCase();
}

export function fmtTime(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

/** Durations are optional on some sources (live / ytmusic entries return 0). */
export function fmtDur(seconds: number): string {
  return seconds > 0 ? fmtTime(seconds) : "—:—";
}

/** Playback length used for progress + auto-advance when a source reports 0. */
export function effectiveSeconds(track: Track | null, measured?: number): number {
  if (measured && Number.isFinite(measured) && measured > 1) return measured;
  return track?.seconds && track.seconds > 0 ? track.seconds : 240;
}

export type UserState = {
  deviceId: string;
  languages: string[];
  likes: string[];
  dislikes: string[];
  recent: { key: string; at: number }[];
  queue: string[];
  position: number;
  volume: number;
};
