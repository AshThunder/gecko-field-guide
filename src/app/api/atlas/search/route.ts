import { NextRequest, NextResponse } from "next/server";
import { cacheHeaders } from "@/lib/cache";
import { searchSolanaSpecimens } from "@/lib/coingecko";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const q = (request.nextUrl.searchParams.get("q") ?? "").trim();

  if (q.length < 1 || q.length > 80) {
    return NextResponse.json(
      { error: "Provide a search query or Solana mint address (1 to 80 characters)." },
      { status: 400 }
    );
  }

  try {
    const result = await searchSolanaSpecimens(q);
    return NextResponse.json(result, {
      status: 200,
      headers: cacheHeaders(60, 120),
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to search Solana specimens";
    return NextResponse.json(
      { error: "Specimen search temporarily unavailable", detail: message },
      { status: 502 }
    );
  }
}
