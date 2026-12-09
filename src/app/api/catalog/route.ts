import { getCatalog } from "@/lib/catalog";
import { getEdgeStatus } from "@/lib/muzii";

export const dynamic = "force-dynamic";

export async function GET() {
  const [catalog, edge] = await Promise.all([getCatalog(), getEdgeStatus()]);
  return Response.json(
    { source: catalog.source, count: catalog.tracks.length, edge, tracks: catalog.tracks },
    { headers: { "cache-control": "public, max-age=60" } }
  );
}
