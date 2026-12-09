import { importPlaylist } from "@/lib/muzii";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const body = (await request.json().catch(() => ({}))) as {
    input?: string;
    title?: string;
  };

  const input = (body.input ?? "").trim();
  if (!input) {
    return Response.json(
      { source: "unknown", title: body.title ?? "", tracks: [], unmatched: [], notice: "Paste a playlist link or song list." },
      { status: 400 }
    );
  }

  const imported = await importPlaylist(input);
  if (!imported) {
    return Response.json(
      { source: "unavailable", title: body.title ?? "", tracks: [], unmatched: [], notice: "The Muzii worker did not answer. Try again in a moment." },
      { status: 502 }
    );
  }

  return Response.json({ ...imported, title: body.title ?? imported.title ?? "" });
}
