import { getEdgeStatus, streamEndpointFor } from "@/lib/muzii";

export const dynamic = "force-dynamic";

export async function GET() {
  const edge = await getEdgeStatus();
  return Response.json({ edge, base: process.env.MUZII_API_BASE ?? null, checkedAt: Date.now() });
}
