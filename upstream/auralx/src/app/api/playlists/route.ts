import { getWorkerPlaylists } from "@/lib/muzii";

export const dynamic = "force-dynamic";

export async function GET() {
  const playlists = await getWorkerPlaylists();
  return Response.json(
    { playlists: playlists ?? [], source: playlists ? "worker" : "unavailable" },
    { headers: { "cache-control": "public, max-age=120" } }
  );
}
