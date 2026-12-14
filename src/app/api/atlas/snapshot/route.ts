import { NextResponse } from "next/server";
import { cacheHeaders } from "@/lib/cache";
import { fetchAtlasSnapshot } from "@/lib/coingecko";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const snapshot = await fetchAtlasSnapshot();
    return NextResponse.json(snapshot, {
      status: 200,
      headers: cacheHeaders(60, 120),
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to load live atlas snapshot";
    return NextResponse.json(
      { error: "Atlas snapshot temporarily unavailable", detail: message },
      { status: 502 }
    );
  }
}
