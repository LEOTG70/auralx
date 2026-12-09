import { getLocalCatalog } from "@/lib/catalog";
import { searchWorker } from "@/lib/muzii";
import { langLabel, type Track } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const q = (new URL(request.url).searchParams.get("q") ?? "").trim();
  if (q.length === 0) return Response.json({ query: q, results: [] });

  // the worker reaches every upload; the local catalogue is the offline fallback
  const [remote, local] = await Promise.all([
    searchWorker(q),
    getLocalCatalog().catch(() => [] as Track[]),
  ]);

  const needle = q.toLowerCase();
  const nearby = local.filter((t) =>
    [t.title, t.artist, t.album, langLabel(t.language)].some((f) => f.toLowerCase().includes(needle))
  );

  const seen = new Set<string>();
  const results = [...remote, ...nearby]
    .filter((t) => (seen.has(t.key) ? false : (seen.add(t.key), true)))
    .slice(0, 24);

  return Response.json({ query: q, results, remoteHits: remote.length });
}
