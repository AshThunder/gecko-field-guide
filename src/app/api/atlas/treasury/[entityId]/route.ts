import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { cacheHeaders } from "@/lib/cache";
import { fetchTreasuryEntityDetail } from "@/lib/coingecko";

export const dynamic = "force-dynamic";

const coinSchema = z.enum(["solana", "bitcoin", "ethereum"]).default("solana");
const entityIdSchema = z
  .string()
  .min(1)
  .max(120)
  .regex(/^[a-zA-Z0-9._-]+$/);

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ entityId: string }> }
) {
  const { entityId } = await params;
  const parsedId = entityIdSchema.safeParse(entityId);
  if (!parsedId.success) {
    return NextResponse.json(
      { error: "Invalid treasury entityId parameter." },
      { status: 400 }
    );
  }

  const rawCoin = request.nextUrl.searchParams.get("coin") ?? "solana";
  const parsedCoin = coinSchema.safeParse(rawCoin.toLowerCase());
  if (!parsedCoin.success) {
    return NextResponse.json(
      { error: "Invalid coin parameter. Use solana, bitcoin, or ethereum." },
      { status: 400 }
    );
  }

  try {
    const detail = await fetchTreasuryEntityDetail(parsedId.data, parsedCoin.data);
    return NextResponse.json(detail, {
      status: 200,
      headers: cacheHeaders(180, 360),
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to load treasury detail";
    return NextResponse.json(
      { error: "Treasury detail temporarily unavailable", detail: message },
      { status: 502 }
    );
  }
}
