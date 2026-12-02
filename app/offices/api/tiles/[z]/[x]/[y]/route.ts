// API route: server-side proxy for Geoapify raster map tiles so GEOAPIFY_API_KEY stays private.
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { getSessionProfile } from "@/controllers/session";
import { fetchGeoapifyTile } from "@/lib/geoapify";

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ z: string; x: string; y: string }> },
) {
  const { user } = await getSessionProfile();
  if (!user) return new NextResponse("Unauthorized", { status: 401 });

  const raw = await params;
  const z = Number(raw.z);
  const x = Number(raw.x);
  const y = Number(raw.y);

  const tile = await fetchGeoapifyTile(z, x, y);
  if (!tile.ok) {
    return new NextResponse(null, { status: tile.status });
  }

  return new NextResponse(tile.bytes, {
    status: 200,
    headers: {
      "Content-Type": tile.contentType,
      "Cache-Control": "public, max-age=86400",
    },
  });
}
