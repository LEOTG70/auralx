import { NextRequest } from "next/server";

// Proxies audio requests to the Muzii Cloudflare Worker, and falls back to
// SoundHelix's real MP3 URLs for catalog tracks (the Worker's streamUrl points
// at /examples/js/electronic/ paths that don't actually exist).
export const runtime = "nodejs";

const API_BASE = "https://muzii.mn-bots.workers.dev";

function soundHelixUrl(id: string): string | null {
  // sh-1 ... sh-16 → SoundHelix-Song-1 ... SoundHelix-Song-16
  const m = id.match(/^sh-(\d+)$/i);
  if (!m) return null;
  const n = parseInt(m[1]!, 10);
  if (!Number.isFinite(n) || n < 1 || n > 16) return null;
  return `https://www.soundhelix.com/examples/mp3/SoundHelix-Song-${n}.mp3`;
}

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const range = req.headers.get("range") ?? undefined;

  // 1. If it's a known SoundHelix catalog id, proxy the real MP3 directly.
  const direct = soundHelixUrl(id);

  const tryUrl = async (u: string) => {
    const hdrs: Record<string, string> = { "accept": "audio/*" };
    if (range) hdrs["range"] = range;
    const upstream = await fetch(u, {
      headers: hdrs,
      redirect: "follow",
      cache: "no-store",
    });
    return upstream;
  };

  const buildResponse = (upstream: Response) => {
    const out = new Headers();
    const ct = upstream.headers.get("content-type");
    if (ct) out.set("content-type", ct);
    const cl = upstream.headers.get("content-length");
    if (cl) out.set("content-length", cl);
    const cr = upstream.headers.get("content-range");
    if (cr) out.set("content-range", cr);
    const ar = upstream.headers.get("accept-ranges");
    if (ar) out.set("accept-ranges", ar);
    out.set("access-control-allow-origin", "*");
    out.set("cache-control", "public, max-age=3600");
    return new Response(upstream.body as unknown as BodyInit, {
      status: upstream.status,
      headers: out,
    });
  };

  try {
    if (direct) {
      const upstream = await tryUrl(direct);
      if (upstream.ok || upstream.status === 206) {
        return buildResponse(upstream);
      }
    }

    // 2. Fall back to the Worker's /api/stream/:id (handles ytmusic:// etc.)
    const workerUrl = `${API_BASE}/api/stream/${encodeURIComponent(id)}`;
    const upstream = await tryUrl(workerUrl);
    // If the worker returns JSON error for sh-N tracks, fall back again to
    // SoundHelix direct (just in case we missed an id pattern).
    const ct = upstream.headers.get("content-type") ?? "";
    if (!ct.includes("audio") && direct) {
      const fallback = await tryUrl(direct);
      if (fallback.ok || fallback.status === 206) return buildResponse(fallback);
    }
    return buildResponse(upstream);
  } catch (err) {
    return new Response("Stream unavailable", { status: 502 });
  }
}
