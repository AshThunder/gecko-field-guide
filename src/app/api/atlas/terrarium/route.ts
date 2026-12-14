import { PublicKey } from "@solana/web3.js";
import { NextRequest, NextResponse } from "next/server";
import { cacheHeaders } from "@/lib/cache";
import { fetchWalletTerrarium } from "@/lib/helius";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const address = (request.nextUrl.searchParams.get("address") ?? "").trim();

  if (!address) {
    return NextResponse.json(
      { error: "Missing required Solana wallet address query parameter." },
      { status: 400 }
    );
  }

  try {
    new PublicKey(address);
  } catch {
    return NextResponse.json(
      { error: "Invalid Solana wallet address." },
      { status: 400 }
    );
  }

  try {
    const terrarium = await fetchWalletTerrarium(address);
    return NextResponse.json(terrarium, {
      status: 200,
      headers: cacheHeaders(120, 240),
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to inspect wallet terrarium";
    return NextResponse.json(
      { error: "Wallet terrarium temporarily unavailable", detail: message },
      { status: 502 }
    );
  }
}
