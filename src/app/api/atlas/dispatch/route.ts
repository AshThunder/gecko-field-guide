import { NextResponse } from "next/server";
import { cacheHeaders } from "@/lib/cache";
import { fetchAtlasSnapshot } from "@/lib/coingecko";
import { buildFieldDispatch } from "@/lib/taxonomy";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const snapshot = await fetchAtlasSnapshot();
    const draft = buildFieldDispatch(snapshot);
    return NextResponse.json(draft, {
      status: 200,
      headers: cacheHeaders(90, 180),
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to compose field dispatch";
    return NextResponse.json(
      { error: "Field dispatch temporarily unavailable", detail: message },
      { status: 502 }
    );
  }
}
