import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { askFieldNaturalist } from "@/lib/mcp-naturalist";

export const dynamic = "force-dynamic";

const naturalistBodySchema = z.object({
  question: z.string().trim().min(2).max(400),
});

export async function POST(request: NextRequest) {
  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON request body." },
      { status: 400 }
    );
  }

  const parsed = naturalistBodySchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Provide a question between 2 and 400 characters." },
      { status: 400 }
    );
  }

  try {
    const response = await askFieldNaturalist(parsed.data.question);
    return NextResponse.json(response, {
      status: 200,
      headers: { "Cache-Control": "no-store" },
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Field naturalist query failed";
    return NextResponse.json(
      { error: "Field naturalist temporarily unavailable", detail: message },
      { status: 502 }
    );
  }
}
