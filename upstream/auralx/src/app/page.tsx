import { getCatalog, HERO_IMAGE } from "@/lib/catalog";
import { getEdgeStatus, getWorkerPlaylists, getWorkerRadio } from "@/lib/muzii";
import App from "@/components/App";

export const dynamic = "force-dynamic";

export default async function Page() {
  const [catalog, playlists, edge, radio] = await Promise.all([
    getCatalog(),
    getWorkerPlaylists(),
    getEdgeStatus(),
    getWorkerRadio(),
  ]);

  return (
    <App
      tracks={catalog.tracks}
      source={catalog.source}
      playlists={playlists ?? []}
      edge={edge}
      radio={radio}
      heroImage={HERO_IMAGE}
    />
  );
}

export async function generateMetadata() {
  const [catalog, edge] = await Promise.all([getCatalog(), getEdgeStatus()]);
  const title = edge?.ok
    ? "AuralX — ad-free music on the Muzii edge"
    : "AuralX — ad-free music that keeps playing";
  return {
    title,
    description: `${catalog.tracks.length} tracks streaming through the Muzii Cloudflare Worker with its built-in ad blocker. Install from the browser — no store, no APK required.`,
  };
}
