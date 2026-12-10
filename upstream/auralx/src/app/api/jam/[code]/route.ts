import { db } from "@/db";
import { jamRooms } from "@/db/schema";
import { eq } from "drizzle-orm";
import { getJamState, syncJam } from "@/lib/muzii";

export const dynamic = "force-dynamic";

export async function GET(_request: Request, { params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const key = decodeURIComponent(code).toUpperCase();

  const remote = await getJamState(key);
  if (remote) return Response.json({ room: remote, source: "worker" });

  const rows = await db.select().from(jamRooms).where(eq(jamRooms.code, key)).limit(1).catch(() => []);
  if (rows[0]) return Response.json({ room: rows[0], source: "local" });

  return Response.json({ error: "jam-not-found", code: key }, { status: 404 });
}

export async function POST(request: Request, { params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const key = decodeURIComponent(code).toUpperCase();
  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;

  const remote = await syncJam(key, body);
  if (remote) return Response.json({ room: remote, source: "worker" });

  const rows = await db.select().from(jamRooms).where(eq(jamRooms.code, key)).limit(1).catch(() => []);
  if (!rows[0]) return Response.json({ error: "jam-not-found", code: key }, { status: 404 });

  const updated = await db
    .update(jamRooms)
    .set({
      position: typeof body.position === "number" ? Math.floor(body.position) : rows[0].position,
      playing: typeof body.playing === "boolean" ? body.playing : rows[0].playing,
      trackKey: typeof body.trackKey === "string" ? body.trackKey : rows[0].trackKey,
    })
    .where(eq(jamRooms.code, key))
    .returning();

  return Response.json({ room: updated[0], source: "local" });
}
