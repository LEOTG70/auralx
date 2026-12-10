/**
 * AuralX — Vite entry / page container.
 *
 * The original Next.js App Router page (`src/app/page.tsx`) resolved the
 * catalogue, playlists, edge status and radio on the server. In this portable
 * build the exact same React application (`@/components/App`) is mounted with
 * the bundled offline catalogue so first paint is instant and playback always
 * works through the Web Audio synth. The remaining edge data (playlists,
 * radio, health) is then fetched straight from the Muzii Cloudflare Worker.
 *
 * `components/App` also reaches the worker directly for the live catalogue and
 * search, and degrades to the offline catalogue + synth when the edge is gone.
 */
import { useEffect, useState } from "react";
import AuralxApp from "@/components/App";
import { HERO_IMAGE, LOCAL_TRACKS } from "@/lib/catalog";
import {
  getEdgeStatus,
  getWorkerPlaylists,
  getWorkerRadio,
} from "@/lib/muzii";
import type { EdgeStatus, Playlist, Track } from "@/lib/types";

export default function App() {
  const [edge, setEdge] = useState<EdgeStatus | null>(null);
  const [playlists, setPlaylists] = useState<Playlist[]>([]);
  const [radio, setRadio] = useState<Track[]>([]);

  useEffect(() => {
    let alive = true;
    void (async () => {
      const [edgeResult, playlistsResult, radioResult] = await Promise.allSettled([
        getEdgeStatus(),
        getWorkerPlaylists(),
        getWorkerRadio(),
      ]);
      if (!alive) return;
      if (edgeResult.status === "fulfilled" && edgeResult.value) {
        setEdge(edgeResult.value);
      }
      if (playlistsResult.status === "fulfilled" && playlistsResult.value) {
        setPlaylists(playlistsResult.value);
      }
      if (radioResult.status === "fulfilled") {
        // Hide the worker's bundled `demo` fallback stations (ids `sh-*` with
        // dead /api/stream routes) — the curated synth catalogue covers play.
        setRadio(
          radioResult.value.filter(
            (t) => !/^sh-\d+$/i.test(t.key) && !/soundhelix\.com/i.test(t.streamUrl ?? "")
          )
        );
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  return (
    <AuralxApp
      tracks={LOCAL_TRACKS}
      source="local"
      playlists={playlists}
      edge={edge}
      radio={radio}
      heroImage={HERO_IMAGE}
    />
  );
}
