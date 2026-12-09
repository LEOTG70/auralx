import { streamEndpointFor } from "@/lib/muzii";

export const dynamic = "force-dynamic";

const PASSTHROUGH = [
  "content-type",
  "content-length",
  "content-range",
  "accept-ranges",
  "cache-control",
];

/**
 * Streams audio from the Muzii worker through the AuralX origin so playback is
 * same-origin (works offline via the service worker, no CORS surprises).
 */
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const range = request.headers.get("range");

  try {
    const upstream = await fetch(streamEndpointFor(decodeURIComponent(id)), {
      headers: {
        ...(range ? { range } : {}),
        accept: "audio/*,*/*",
      },
      signal: AbortSignal.timeout(15000),
    });

    if (!upstream.ok || !upstream.body) {
      return Response.json(
        { error: "stream-unavailable", id, upstreamStatus: upstream.status },
        { status: 502 }
      );
    }

    const headers = new Headers();
    PASSTHROUGH.forEach((name) => {
      const value = upstream.headers.get(name);
      if (value) headers.set(name, value);
    });
    headers.set("accept-ranges", headers.get("accept-ranges") ?? "bytes");

    return new Response(upstream.body, { status: upstream.status, headers });
  } catch {
    return Response.json({ error: "stream-unreachable", id }, { status: 504 });
  }
}
