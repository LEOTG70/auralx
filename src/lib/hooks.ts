"use client";

import { useEffect, useState } from "react";
import { getCatalog, getPlaylists, type MuziiTrack, type MuziiPlaylist } from "./api";
import { usePlayer } from "./playerStore";

let catalogPromise: Promise<MuziiTrack[]> | null = null;
let playlistsPromise: Promise<MuziiPlaylist[]> | null = null;

export function useCatalog() {
  const setTracks = usePlayer(s => s.setTracks);
  const [tracks, setTracksState] = useState<MuziiTrack[] | null>(null);
  const [playlists, setPlaylistsState] = useState<MuziiPlaylist[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!catalogPromise) catalogPromise = getCatalog();
    if (!playlistsPromise) playlistsPromise = getPlaylists();
    let cancelled = false;
    Promise.all([catalogPromise, playlistsPromise])
      .then(([cat, pls]) => {
        if (cancelled) return;
        // Merge catalog tracks + tracks embedded in playlists (dedup by id).
        const merged = new Map<string, MuziiTrack>();
        for (const t of cat) merged.set(t.id, t);
        for (const pl of pls) {
          for (const t of pl.tracks ?? []) merged.set(t.id, t);
        }
        const all = Array.from(merged.values());
        setTracks(all);
        setTracksState(all);
        setPlaylistsState(pls);
      })
      .catch((err) => {
        if (!cancelled) setError(String(err?.message ?? err));
      });
    return () => { cancelled = true; };
  }, [setTracks]);

  return { tracks, playlists, error };
}

// Helper to group catalog tracks by album (string key)
export function tracksByAlbum(tracks: MuziiTrack[]): Record<string, MuziiTrack[]> {
  const out: Record<string, MuziiTrack[]> = {};
  for (const t of tracks) {
    if (!out[t.album]) out[t.album] = [];
    out[t.album]!.push(t);
  }
  return out;
}

export function tracksByArtist(tracks: MuziiTrack[]): Record<string, MuziiTrack[]> {
  const out: Record<string, MuziiTrack[]> = {};
  for (const t of tracks) {
    if (!out[t.artist]) out[t.artist] = [];
    out[t.artist]!.push(t);
  }
  return out;
}

export function uniqueAlbums(tracks: MuziiTrack[]) {
  const seen = new Set<string>();
  const out: { album: string; artist: string; artworkUrl: string; gradientSeed: number; tracks: MuziiTrack[] }[] = [];
  const byAlbum = tracksByAlbum(tracks);
  for (const [albumName, ts] of Object.entries(byAlbum)) {
    if (seen.has(albumName)) continue;
    seen.add(albumName);
    const first = ts[0]!;
    out.push({
      album: albumName,
      artist: first.artist,
      artworkUrl: first.artworkUrl,
      gradientSeed: first.gradientSeed,
      tracks: ts,
    });
  }
  return out;
}

export function uniqueArtists(tracks: MuziiTrack[]) {
  const seen = new Set<string>();
  const out: { artist: string; artworkUrl: string; gradientSeed: number; tracks: MuziiTrack[] }[] = [];
  const byArtist = tracksByArtist(tracks);
  for (const [artistName, ts] of Object.entries(byArtist)) {
    if (seen.has(artistName)) continue;
    seen.add(artistName);
    const first = ts[0]!;
    out.push({
      artist: artistName,
      artworkUrl: first.artworkUrl,
      gradientSeed: first.gradientSeed,
      tracks: ts,
    });
  }
  return out;
}
