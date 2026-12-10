import { getWorkerRadio } from "@/lib/muzii";

export const dynamic = "force-dynamic";

export async function GET() {
  const tracks = await getWorkerRadio();
  return Response.json({
    tracks,
    live: tracks.length > 0,
    note:
      tracks.length > 0
        ? "Live from the Muzii radio chain."
        : "The worker returned no radio stations right now — AuralX falls back to the On repeat station.",
  });
}
