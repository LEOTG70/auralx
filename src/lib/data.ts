// Lightweight helpers built on top of the Muzii API client.
// Keeps component imports stable.
import type { MuziiTrack } from "./api";
import { seedToGradient } from "./api";

export type Track = MuziiTrack;

export function getArtistName(t: MuziiTrack | undefined): string {
  return t?.artist ?? "Unknown artist";
}

export function getAlbumName(t: MuziiTrack | undefined): string {
  return t?.album ?? "Unknown album";
}

export function getArtwork(t: MuziiTrack | undefined): string | undefined {
  return t?.artworkUrl;
}

export function getColor(t: MuziiTrack | undefined): string {
  if (!t) return "#1c1c22";
  const hue = t.gradientSeed % 360;
  return `hsl(${hue}, 70%, 45%)`;
}

export function getGradient(t: MuziiTrack | undefined): string {
  if (!t) return "linear-gradient(135deg, #333 0%, #1c1c22 100%)";
  return seedToGradient(t.gradientSeed);
}

export function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return "0:00";
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${s.toString().padStart(2, "0")}`;
}

export function trackDuration(t: MuziiTrack | undefined): number {
  return t?.durationSec ?? 0;
}
