import { fetchJsonWithRetry, getOrSetCache } from "./cache";
import type { ExitCheckResult } from "./types";

export const USDC_MINT = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";
export const USDT_MINT = "Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB";
export const WSOL_MINT = "So11111111111111111111111111111111111111112";

const STABLE_MINTS = new Set<string>([USDC_MINT, USDT_MINT]);

interface JupiterQuoteResponse {
  inputMint?: string;
  outputMint?: string;
  inAmount?: string;
  outAmount?: string;
  priceImpactPct?: string;
  routePlan?: unknown[];
}

function buildQuoteEndpoints(): { url: string; headers: Record<string, string>; label: string }[] {
  const apiKey = process.env.JUPITER_API_KEY?.trim();
  const endpoints: { url: string; headers: Record<string, string>; label: string }[] = [];

  if (apiKey) {
    endpoints.push({
      url: "https://api.jup.ag/swap/v1/quote",
      headers: {
        accept: "application/json",
        "x-api-key": apiKey,
      },
      label: "Jupiter Swap API",
    });
  }

  endpoints.push({
    url: "https://lite-api.jup.ag/swap/v1/quote",
    headers: {
      accept: "application/json",
    },
    label: "Jupiter Lite API",
  });

  return endpoints;
}

async function queryJupiterQuote(
  inputMint: string,
  outputMint: string,
  rawAmount: string
): Promise<{ quote: JupiterQuoteResponse; provider: string } | null> {
  const endpoints = buildQuoteEndpoints();
  const params = new URLSearchParams({
    inputMint,
    outputMint,
    amount: rawAmount,
    slippageBps: "100",
  });

  const attempts = endpoints.map(async (ep) => {
    const fullUrl = `${ep.url}?${params.toString()}`;
    const quote = await fetchJsonWithRetry<JupiterQuoteResponse>(
      fullUrl,
      { headers: ep.headers },
      { timeoutMs: 5500, retries: 0 }
    );
    if (!quote || !quote.outAmount) {
      throw new Error("Empty Jupiter quote");
    }
    return { quote, provider: ep.label };
  });

  try {
    return await Promise.any(attempts);
  } catch {
    return null;
  }
}

export interface ExitQuoteInput {
  mint: string;
  priceUsd: number;
  decimals?: number;
  testUsd?: number;
  rawAmount?: string;
}

/**
 * Estimates realizable USDC exit value for a live Solana token via Jupiter quote racing.
 */
export async function getRealizableExitQuote(
  input: ExitQuoteInput
): Promise<ExitCheckResult> {
  const testUsd = input.testUsd ?? 1000;

  if (STABLE_MINTS.has(input.mint)) {
    return {
      testUsd,
      outUsd: Number(testUsd.toFixed(2)),
      efficiencyPct: 100,
      provider: "Native Stablecoin",
    };
  }

  if (!Number.isFinite(input.priceUsd) || input.priceUsd <= 0 || testUsd <= 0) {
    return {
      testUsd,
      outUsd: null,
      efficiencyPct: null,
      provider: "Jupiter Swap Quote",
    };
  }

  const decimals = Math.max(0, Math.min(12, Math.round(input.decimals ?? 6)));
  let rawAmountStr = input.rawAmount;
  if (!rawAmountStr) {
    const tokenUnits = testUsd / input.priceUsd;
    const scaled = tokenUnits * 10 ** decimals;
    if (!Number.isFinite(scaled) || scaled < 1) {
      return {
        testUsd,
        outUsd: null,
        efficiencyPct: null,
        provider: "Jupiter Swap Quote",
      };
    }
    rawAmountStr = BigInt(Math.floor(scaled)).toString();
  }

  const cacheKey = `jup:exit:${input.mint}:${rawAmountStr}:${Math.round(testUsd)}`;

  return getOrSetCache<ExitCheckResult>(
    cacheKey,
    async () => {
      const result = await queryJupiterQuote(input.mint, USDC_MINT, rawAmountStr);
      if (!result) {
        return {
          testUsd,
          outUsd: null,
          efficiencyPct: null,
          provider: "Jupiter (No Route)",
        };
      }

      const outUsdc = Number(result.quote.outAmount) / 1_000_000;
      if (!Number.isFinite(outUsdc) || outUsdc < 0) {
        return {
          testUsd,
          outUsd: null,
          efficiencyPct: null,
          provider: result.provider,
        };
      }

      const rawEff = (outUsdc / testUsd) * 100;
      const efficiencyPct = Number(Math.max(0, Math.min(100, rawEff)).toFixed(1));

      return {
        testUsd: Number(testUsd.toFixed(2)),
        outUsd: Number(outUsdc.toFixed(2)),
        efficiencyPct,
        provider: result.provider,
      };
    },
    { ttlMs: 90_000, staleMs: 300_000 }
  );
}
