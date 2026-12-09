import { getWorkerTrack } from "@/lib/muzii";
import { getLocalCatalog } from "@/lib/catalog";

export const dynamic = "force-dynamic";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const key = decodeURIComponent(id);

  const remote = await getWorkerTrack(key);
  if (remote) return Response.json(remote);

  const local = await getLocalCatalog().catch(() => []);
  const match = local.find((t) => t.key === key);
  if (match) return Response.json(match);

  return Response.json({ error: "track-not-found", id: key }, { status: 404 });
}
