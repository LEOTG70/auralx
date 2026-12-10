import { db } from "@/db";
import { userState } from "@/db/schema";
import { eq } from "drizzle-orm";
import type { UserState } from "@/lib/types";

export const dynamic = "force-dynamic";

const DEFAULTS = {
  languages: ["en", "hi", "te"],
  likes: [],
  dislikes: [],
  recent: [],
  queue: [],
  position: 0,
  volume: 72,
};

function cleanDevice(raw: string | null | undefined): string {
  const value = (raw ?? "").trim().slice(0, 64);
  return value.length > 0 ? value : "anonymous";
}

function normalise(body: Partial<UserState>) {
  return {
    languages: Array.isArray(body.languages) ? body.languages.slice(0, 8) : DEFAULTS.languages,
    likes: Array.isArray(body.likes) ? body.likes.slice(0, 500) : [],
    dislikes: Array.isArray(body.dislikes) ? body.dislikes.slice(0, 500) : [],
    recent: Array.isArray(body.recent) ? body.recent.slice(0, 24) : [],
    queue: Array.isArray(body.queue) ? body.queue.slice(0, 200) : [],
    position: Number.isFinite(body.position) ? Math.max(0, Math.floor(body.position as number)) : 0,
    volume: Number.isFinite(body.volume) ? Math.min(100, Math.max(0, Math.floor(body.volume as number))) : 72,
  };
}

export async function GET(request: Request) {
  const deviceId = cleanDevice(new URL(request.url).searchParams.get("device"));
  try {
    const rows = await db.select().from(userState).where(eq(userState.deviceId, deviceId)).limit(1);
    if (rows.length === 0) {
      return Response.json({ deviceId, ...DEFAULTS, stored: false });
    }
    const row = rows[0];
    return Response.json({
      deviceId,
      languages: row.languages ?? DEFAULTS.languages,
      likes: row.likes ?? [],
      dislikes: row.dislikes ?? [],
      recent: row.recent ?? [],
      queue: row.queue ?? [],
      position: row.position ?? 0,
      volume: row.volume ?? 72,
      stored: true,
    });
  } catch (err) {
    console.error("[auralx] state read failed", err);
    return Response.json({ deviceId, ...DEFAULTS, stored: false, degraded: true });
  }
}

export async function PUT(request: Request) {
  const body = (await request.json()) as Partial<UserState>;
  const deviceId = cleanDevice(body.deviceId);
  const patch = normalise(body);

  try {
    await db
      .insert(userState)
      .values({ deviceId, ...patch })
      .onConflictDoUpdate({
        target: userState.deviceId,
        set: { ...patch, updatedAt: new Date() },
      });
    return Response.json({ deviceId, ...patch, stored: true });
  } catch (err) {
    console.error("[auralx] state write failed", err);
    return Response.json({ deviceId, ...patch, stored: false, degraded: true }, { status: 202 });
  }
}
