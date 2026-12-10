import type { Mood, Track } from "@/lib/types";
import { getWorkerCatalog } from "@/lib/muzii";
// Vite port: covers/hero are bundled as inlined asset URLs so the whole player
// ships inside the single built index.html (no external image folder needed).
import coverNeonMonsoon from "@/assets/images/cover-neon-monsoon.jpg";
import coverSlowRadiance from "@/assets/images/cover-slow-radiance.jpg";
import coverCassetteSundays from "@/assets/images/cover-cassette-sundays.jpg";
import coverMareaBaja from "@/assets/images/cover-marea-baja.jpg";
import coverMidnightProtocol from "@/assets/images/cover-midnight-protocol.jpg";
import coverPaperCranes from "@/assets/images/cover-paper-cranes.jpg";
import heroAuroraGlass from "@/assets/images/hero-aurora-glass.jpg";

type SeedInput = {
  key: string;
  groupId: string;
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
};

const COVERS: Record<string, string> = {
  "cover-neon-monsoon.jpg": coverNeonMonsoon,
  "cover-slow-radiance.jpg": coverSlowRadiance,
  "cover-cassette-sundays.jpg": coverCassetteSundays,
  "cover-marea-baja.jpg": coverMareaBaja,
  "cover-midnight-protocol.jpg": coverMidnightProtocol,
  "cover-paper-cranes.jpg": coverPaperCranes,
  "hero-aurora-glass.jpg": heroAuroraGlass,
};

const C = (c: string) => COVERS[c] ?? `images/${c}`;

/**
 * The offline catalogue. It keeps AuralX fully playable when the Muzii worker is
 * unreachable: every entry is rendered live by the Web Audio synth.
 */
const LOCAL_SEEDS: SeedInput[] = [
  // ── Neon Monsoon — Kaavya Rao ────────────────────────────────────────────
  { key: "neon-monsoon", groupId: "neon-monsoon", title: "Neon Monsoon", artist: "Kaavya Rao", album: "Neon Monsoon", cover: C("cover-neon-monsoon.jpg"), seconds: 222, language: "te", mood: "melody", scale: "pentatonic", root: 62, bpm: 92, year: 2025 },
  { key: "rain-on-jubilee-hills", groupId: "rain-on-jubilee-hills", title: "Rain on Jubilee Hills", artist: "Kaavya Rao", album: "Neon Monsoon", cover: C("cover-neon-monsoon.jpg"), seconds: 251, language: "te", mood: "nocturne", scale: "dorian", root: 57, bpm: 84, year: 2025 },
  { key: "hyderabad-after-two", groupId: "hyderabad-after-two", title: "Hyderabad After Two", artist: "Kaavya Rao", album: "Neon Monsoon", cover: C("cover-neon-monsoon.jpg"), seconds: 208, language: "en", mood: "pulse", scale: "minor", root: 55, bpm: 104, year: 2025 },
  { key: "static-and-saris", groupId: "static-and-saris", title: "Static & Saris", artist: "Kaavya Rao", album: "Neon Monsoon", cover: C("cover-neon-monsoon.jpg"), seconds: 242, language: "te", mood: "warm", scale: "major", root: 60, bpm: 88, year: 2025 },
  { key: "neon-monsoon-upload-2", groupId: "neon-monsoon", title: "Neon Monsoon", artist: "Kaavya Rao", album: "Neon Monsoon (Deluxe)", cover: C("cover-neon-monsoon.jpg"), seconds: 224, language: "te", mood: "melody", scale: "pentatonic", root: 62, bpm: 92, year: 2026 },

  // ── Slow Radiance — Ilya Mirov ───────────────────────────────────────────
  { key: "slow-radiance", groupId: "slow-radiance", title: "Slow Radiance", artist: "Ilya Mirov", album: "Slow Radiance", cover: C("cover-slow-radiance.jpg"), seconds: 266, language: "en", mood: "ambient", scale: "lydian", root: 53, bpm: 72, year: 2024 },
  { key: "fog-line", groupId: "fog-line", title: "Fog Line", artist: "Ilya Mirov", album: "Slow Radiance", cover: C("cover-slow-radiance.jpg"), seconds: 231, language: "en", mood: "ambient", scale: "dorian", root: 55, bpm: 68, year: 2024 },
  { key: "everything-warm-eventually", groupId: "everything-warm-eventually", title: "Everything Warm, Eventually", artist: "Ilya Mirov", album: "Slow Radiance", cover: C("cover-slow-radiance.jpg"), seconds: 303, language: "en", mood: "warm", scale: "major", root: 58, bpm: 76, year: 2024 },

  // ── Cassette Sundays — The Marigold Hours ────────────────────────────────
  { key: "cassette-sundays", groupId: "cassette-sundays", title: "Cassette Sundays", artist: "The Marigold Hours", album: "Cassette Sundays", cover: C("cover-cassette-sundays.jpg"), seconds: 195, language: "en", mood: "warm", scale: "major", root: 60, bpm: 98, year: 2023 },
  { key: "chai-aur-cassette", groupId: "chai-aur-cassette", title: "Chai aur Cassette", artist: "The Marigold Hours", album: "Cassette Sundays", cover: C("cover-cassette-sundays.jpg"), seconds: 217, language: "hi", mood: "melody", scale: "pentatonic", root: 59, bpm: 90, year: 2023 },
  { key: "kitchen-radio", groupId: "kitchen-radio", title: "Kitchen Radio", artist: "The Marigold Hours", album: "Cassette Sundays", cover: C("cover-cassette-sundays.jpg"), seconds: 178, language: "en", mood: "pulse", scale: "major", root: 62, bpm: 112, year: 2023 },
  { key: "raat-ke-chaar-baje", groupId: "raat-ke-chaar-baje", title: "Raat Ke Chaar Baje", artist: "The Marigold Hours", album: "Cassette Sundays", cover: C("cover-cassette-sundays.jpg"), seconds: 274, language: "hi", mood: "nocturne", scale: "minor", root: 52, bpm: 78, year: 2023 },

  // ── Marea Baja — Lucía Ferrán ────────────────────────────────────────────
  { key: "marea-baja", groupId: "marea-baja", title: "Marea Baja", artist: "Lucía Ferrán", album: "Marea Baja", cover: C("cover-marea-baja.jpg"), seconds: 216, language: "es", mood: "melody", scale: "minor", root: 57, bpm: 86, year: 2025 },
  { key: "ceniza-y-sal", groupId: "ceniza-y-sal", title: "Ceniza y Sal", artist: "Lucía Ferrán", album: "Marea Baja", cover: C("cover-marea-baja.jpg"), seconds: 247, language: "es", mood: "nocturne", scale: "dorian", root: 55, bpm: 80, year: 2025 },
  { key: "vuelvo-en-octubre", groupId: "vuelvo-en-octubre", title: "Vuelvo en Octubre", artist: "Lucía Ferrán", album: "Marea Baja", cover: C("cover-marea-baja.jpg"), seconds: 202, language: "es", mood: "warm", scale: "major", root: 60, bpm: 94, year: 2025 },

  // ── Midnight Protocol — VANTABLACK ──────────────────────────────────────
  { key: "midnight-protocol", groupId: "midnight-protocol", title: "Midnight Protocol", artist: "VANTABLACK", album: "Midnight Protocol", cover: C("cover-midnight-protocol.jpg"), seconds: 312, language: "en", mood: "pulse", scale: "minor", root: 50, bpm: 122, year: 2026 },
  { key: "cold-start", groupId: "cold-start", title: "Cold Start", artist: "VANTABLACK", album: "Midnight Protocol", cover: C("cover-midnight-protocol.jpg"), seconds: 244, language: "en", mood: "pulse", scale: "minor", root: 52, bpm: 118, year: 2026 },
  { key: "no-signal-bloom", groupId: "no-signal-bloom", title: "No Signal Bloom", artist: "VANTABLACK", album: "Midnight Protocol", cover: C("cover-midnight-protocol.jpg"), seconds: 281, language: "en", mood: "ambient", scale: "dorian", root: 48, bpm: 100, year: 2026 },
  { key: "handshake", groupId: "handshake", title: "Handshake", artist: "VANTABLACK", album: "Midnight Protocol", cover: C("cover-midnight-protocol.jpg"), seconds: 209, language: "en", mood: "pulse", scale: "minor", root: 53, bpm: 128, year: 2026 },

  // ── Paper Cranes — Hana & the Static ─────────────────────────────────────
  { key: "paper-cranes", groupId: "paper-cranes", title: "Paper Cranes", artist: "Hana & the Static", album: "Paper Cranes", cover: C("cover-paper-cranes.jpg"), seconds: 238, language: "ta", mood: "melody", scale: "pentatonic", root: 61, bpm: 82, year: 2024 },
  { key: "kagitha-kuruvi", groupId: "kagitha-kuruvi", title: "காகித குருவி", artist: "Hana & the Static", album: "Paper Cranes", cover: C("cover-paper-cranes.jpg"), seconds: 255, language: "ta", mood: "melody", scale: "pentatonic", root: 59, bpm: 76, year: 2024 },
  { key: "fold-by-fold", groupId: "fold-by-fold", title: "Fold by Fold", artist: "Hana & the Static", album: "Paper Cranes", cover: C("cover-paper-cranes.jpg"), seconds: 191, language: "en", mood: "warm", scale: "major", root: 64, bpm: 96, year: 2024 },
  { key: "static-in-the-hall", groupId: "static-in-the-hall", title: "Static in the Hall", artist: "Hana & the Static", album: "Paper Cranes", cover: C("cover-paper-cranes.jpg"), seconds: 223, language: "ta", mood: "nocturne", scale: "dorian", root: 56, bpm: 70, year: 2024 },
];

export const LOCAL_TRACKS: Track[] = LOCAL_SEEDS.map((t, i) => ({
  ...t,
  source: "local",
  gradientSeed: (i * 37 + 11) % 360,
}));

export const ALBUMS: {
  album: string;
  artist: string;
  cover: string;
  year: number;
  trackKeys: string[];
}[] = [
  { album: "Neon Monsoon", artist: "Kaavya Rao", cover: C("cover-neon-monsoon.jpg"), year: 2025, trackKeys: ["neon-monsoon", "rain-on-jubilee-hills", "hyderabad-after-two", "static-and-saris"] },
  { album: "Midnight Protocol", artist: "VANTABLACK", cover: C("cover-midnight-protocol.jpg"), year: 2026, trackKeys: ["midnight-protocol", "cold-start", "no-signal-bloom", "handshake"] },
  { album: "Slow Radiance", artist: "Ilya Mirov", cover: C("cover-slow-radiance.jpg"), year: 2024, trackKeys: ["slow-radiance", "fog-line", "everything-warm-eventually"] },
  { album: "Paper Cranes", artist: "Hana & the Static", cover: C("cover-paper-cranes.jpg"), year: 2024, trackKeys: ["paper-cranes", "kagitha-kuruvi", "fold-by-fold", "static-in-the-hall"] },
  { album: "Cassette Sundays", artist: "The Marigold Hours", cover: C("cover-cassette-sundays.jpg"), year: 2023, trackKeys: ["cassette-sundays", "chai-aur-cassette", "kitchen-radio", "raat-ke-chaar-baje"] },
  { album: "Marea Baja", artist: "Lucía Ferrán", cover: C("cover-marea-baja.jpg"), year: 2025, trackKeys: ["marea-baja", "ceniza-y-sal", "vuelvo-en-octubre"] },
];

export const HERO_IMAGE = C("hero-aurora-glass.jpg");

/**
 * The bundled offline catalogue. In the original Next app this read the
 * Postgres `tracks` table (seeding it from LOCAL_SEEDS on first run); the
 * portable Vite build ships those same seeds directly so it never throws and
 * every entry is renderable by the Web Audio synth.
 */
export async function getLocalCatalog(): Promise<Track[]> {
  return LOCAL_TRACKS;
}

/**
 * The live catalogue comes from the Muzii worker; the local Postgres catalogue is
 * merged behind it so the feed keeps its languages and the app works offline.
 */
export async function getCatalog(): Promise<{ tracks: Track[]; source: "worker" | "local" }> {
  const [remote, local] = await Promise.all([getWorkerCatalog(), getLocalCatalog()]);
  if (remote && remote.length > 0) {
    const seen = new Set(remote.map((t) => t.key));
    return {
      tracks: [...remote, ...local.filter((t) => !seen.has(t.key))],
      source: "worker",
    };
  }
  return { tracks: local, source: "local" };
}
