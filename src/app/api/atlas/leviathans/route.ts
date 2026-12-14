import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { cacheHeaders } from "@/lib/cache";
import { fetchLeviathanCensus } from "@/lib/coingecko";

export const dynamic = "force-dynamic";

const coinSchema = z.enum(["solana", "bitcoin", "ethereum"]).default("solana");

export async function GET(request: NextRequest) {
  const rawCoin = request.nextUrl.searchParams.get("coin") ?? "solana";
  const parsed = coinSchema.safeParse(rawCoin.toLowerCase());

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid coin parameter. Use solana, bitcoin, or ethereum." },
      { status: 400 }
    );
  }

  try {
    const data = await fetchLeviathanCensus(parsed.data);
    return NextResponse.json(data, {
      status: 200,
      headers: cacheHeaders(120, 300),
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to load Leviathan census";
    return NextResponse.json(
      { error: "Leviathan census temporarily unavailable", detail: message },
      { status: 502 }
    );
  }
}
