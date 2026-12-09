import { NextRequest } from "next/server";

// Node runtime handles the stream proxy (range passthrough to the Cloudflare Worker)
export const runtime = "nodejs";

const API_BASE = "https://muzii.mn-bots.workers.dev";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const url = `${API_BASE}/api/stream/${encodeURIComponent(id)}`;

  const headers = new Headers();
  const range = req.headers.get("range");
  if (range) headers.set("range", range);
  headers.set("accept", "audio/*");

  try {
    const upstream = await fetch(url, {
      headers,
      redirect: "follow",
      cache: "no-store",
    });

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
  } catch (err) {
    return new Response("Stream unavailable", { status: 502 });
  }
}
