import { pool } from "@/db";

export const dynamic = "force-dynamic";

export async function GET() {
  let database: "up" | "down" = "down";
  try {
    await pool.query("select 1");
    database = "up";
  } catch {
    database = "down";
  }

  return Response.json({
    ok: true,
    service: "auralx-edge",
    runtime: "cloudflare-worker-compatible",
    database,
    time: new Date().toISOString(),
    version: "1.4.0",
  }, { headers: { "cache-control": "no-store" } });
}
