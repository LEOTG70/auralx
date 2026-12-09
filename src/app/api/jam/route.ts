import { db } from "@/db";
import { jamRooms } from "@/db/schema";
import { desc, eq } from "drizzle-orm";
import { createJam, getJamState, syncJam } from "@/lib/muzii";

export const dynamic = "force-dynamic";

const ALPHABET = "ACDEFHJKLMNPRTUVWXY3479";

function makeCode(): string {
  let out = "";
  for (let i = 0; i < 6; i++) out += ALPHABET[Math.floor(Math.random() * ALPHABET.length)];
  return out;
}

async function localRoom(code: string) {
  const rows = await db.select().from(jamRooms).where(eq(jamRooms.code, code)).limit(1);
  return rows[0] ?? null;
}

export async function GET(request: Request) {
  const code = new URL(request.url).searchParams.get("code")?.toUpperCase();
  if (!code) {
    const rooms = await db.select().from(jamRooms).orderBy(desc(jamRooms.createdAt)).limit(8);
    return Response.json({ rooms, source: "local" });
  }

  const remote = await getJamState(code);
  if (remote) return Response.json({ room: remote, source: "worker" });

  const local = await localRoom(code);
  if (local) return Response.json({ room: local, source: "local" });
  return Response.json({ error: "No room with that code. Check the six characters and try again." }, { status: 404 });
}

export async function POST(request: Request) {
  const body = (await request.json().catch(() => ({}))) as {
    action?: "create" | "join";
    code?: string;
    device?: string;
    name?: string;
    trackKey?: string;
    position?: number;
    playing?: boolean;
    leave?: boolean;
    hostToken?: string;
  };

  const device = (body.device ?? "anonymous").slice(0, 64);
  const name = (body.name ?? "AuralX").slice(0, 48);

  /* ── create: the Muzii worker issues the shareable code ───────────── */
  if (body.action === "create") {
    const remote = await createJam(name);
    const code = remote?.code ?? makeCode();
    const trackKey = body.trackKey ?? "";

    try {
      await db
        .insert(jamRooms)
        .values({
          code,
          name,
          hostDevice: device,
          trackKey,
          position: Math.max(0, Math.floor(body.position ?? 0)),
          playing: body.playing ?? true,
          listeners: remote?.state?.members?.length ?? 1,
        })
        .onConflictDoNothing();
    } catch (err) {
      console.error("[auralx] local jam mirror failed", err);
    }

    return Response.json(
      {
        code,
        hostToken: remote?.hostToken ?? null,
        source: remote ? "worker" : "local",
        room: remote?.state ?? { code, name, listeners: 1, trackKey, members: [name] },
      },
      { status: 201 }
    );
  }

  /* ── join / sync / leave ─────────────────────────────────────────── */
  const code = (body.code ?? "").toUpperCase().trim();
  if (!code) return Response.json({ error: "A Jam code is required." }, { status: 400 });

  const remote = body.leave ? null : await syncJam(code, {
    hostToken: body.hostToken,
    name,
    trackId: body.trackKey,
    positionMs: Math.round((body.position ?? 0) * 1000),
    active: body.playing ?? true,
  });

  if (remote) {
    return Response.json({ room: remote, source: "worker" });
  }

  const room = await localRoom(code);
  if (!room) {
    const state = await getJamState(code);
    if (state) return Response.json({ room: state, source: "worker" });
    return Response.json({ error: "No room with that code." }, { status: 404 });
  }

  const listeners = body.leave
    ? Math.max(1, room.listeners - 1)
    : Math.min(8, room.listeners + (room.hostDevice === device ? 0 : 1));

  const updated = await db
    .update(jamRooms)
    .set({
      listeners,
      position: body.position !== undefined ? Math.floor(body.position) : room.position,
      playing: body.playing ?? room.playing,
      trackKey: body.trackKey ?? room.trackKey,
    })
    .where(eq(jamRooms.code, code))
    .returning();

  return Response.json({ room: updated[0], source: "local" });
}
