import { PublicKey } from "@solana/web3.js";
import { NextResponse } from "next/server";
import { cacheHeaders } from "@/lib/cache";
import { fetchSpecimenDetail } from "@/lib/coingecko";

export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ mint: string }> }
) {
  const { mint } = await params;
  const trimmed = (mint ?? "").trim();

  try {
    const pk = new PublicKey(trimmed);
    if (pk.toBase58() !== trimmed) {
      return NextResponse.json(
        { error: "Invalid Solana token mint address." },
        { status: 400 }
      );
    }
  } catch {
    return NextResponse.json(
      { error: "Invalid Solana token mint address." },
      { status: 400 }
    );
  }

  try {
    const detail = await fetchSpecimenDetail(trimmed);
    return NextResponse.json(detail, {
      status: 200,
      headers: cacheHeaders(60, 180),
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to load specimen telemetry";
    return NextResponse.json(
      { error: "Specimen telemetry temporarily unavailable", detail: message },
      { status: 502 }
    );
  }
}
