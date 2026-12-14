import { fetchAtlasSnapshot } from "./coingecko";
import { SPECIES_CATALOG } from "./curated-atlas";
import type { AtlasSnapshotResponse } from "./types";

export interface NaturalistCitation {
  label: string;
  value: string;
  endpoint: string;
}

export interface NaturalistAnswer {
  answer: string;
  citations: NaturalistCitation[];
  usedMcp: boolean;
}

const COINGECKO_MCP_URL = "https://mcp.api.coingecko.com/mcp";

const UNSAFE_BIDI_AND_CTRL_RE =
  /[\u200E\u200F\u202A-\u202E\u2066-\u2069\u061C\u0000-\u001F\u007F]/g;

function sanitizeNoDashes(text: string): string {
  return text
    .replace(UNSAFE_BIDI_AND_CTRL_RE, "")
    .replace(/[\u2014\u2013]/g, " - ")
    .replace(/\s{2,}/g, " ")
    .trim();
}

function fmtUsd(n: number): string {
  if (!Number.isFinite(n)) return "$0";
  if (n >= 1_000_000_000_000) return `$${(n / 1_000_000_000_000).toFixed(2)}T`;
  if (n >= 1_000_000_000) return `$${(n / 1_000_000_000).toFixed(2)}B`;
  if (n >= 1_000_000) return `$${(n / 1_000_000).toFixed(2)}M`;
  if (n >= 1_000) return `$${(n / 1_000).toFixed(1)}K`;
  return `$${n.toFixed(2)}`;
}

/**
 * Optional single-turn live query against CoinGecko's keyless Remote Free MCP server
 * (Streamable HTTP 2025-03-26, Code Mode `execute` tool). Never blocks or throws.
 */
async function tryCoinGeckoMcpQuery(
  question: string
): Promise<{ text: string; endpoint: string } | null> {
  const qLower = question.toLowerCase();
  const wantsExtraLookup =
    qLower.includes("price") ||
    qLower.includes("btc") ||
    qLower.includes("bitcoin") ||
    qLower.includes("eth") ||
    qLower.includes("ethereum") ||
    qLower.includes("sol") ||
    qLower.includes("trending") ||
    qLower.includes("mcp") ||
    qLower.includes("live");

  if (!wantsExtraLookup) return null;

  try {
    const initRes = await fetch(COINGECKO_MCP_URL, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        accept: "application/json, text/event-stream",
      },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 1,
        method: "initialize",
        params: {
          protocolVersion: "2025-03-26",
          capabilities: {},
          clientInfo: { name: "gecko-field-guide", version: "1.0.0" },
        },
      }),
      signal: AbortSignal.timeout(4500),
      cache: "no-store",
    });

    if (!initRes.ok) return null;
    const sessionId = initRes.headers.get("mcp-session-id");
    if (!sessionId) return null;

    const code = `async function run(client) {
      const prices = await client.simple.price.get({
        ids: "solana,bitcoin,ethereum,jupiter-exchange-solana,bonk",
        vs_currencies: "usd",
        include_24hr_change: true
      });
      return prices;
    }`;

    const callRes = await fetch(COINGECKO_MCP_URL, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        accept: "application/json, text/event-stream",
        "mcp-session-id": sessionId,
      },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 2,
        method: "tools/call",
        params: {
          name: "execute",
          arguments: {
            code,
            intent: "Fetch live SOL, BTC, ETH, JUP, BONK spot prices and 24h changes",
          },
        },
      }),
      signal: AbortSignal.timeout(5500),
      cache: "no-store",
    });

    if (!callRes.ok) return null;
    const rawBody = await callRes.text();

    // Parse SSE `data: {...}` or direct JSON
    let jsonPayload: unknown = null;
    if (rawBody.trim().startsWith("{")) {
      jsonPayload = JSON.parse(rawBody);
    } else {
      const dataLines = rawBody
        .split(/\r?\n/)
        .filter((l) => l.startsWith("data:"))
        .map((l) => l.slice(5).trim())
        .filter(Boolean);
      for (let i = dataLines.length - 1; i >= 0; i -= 1) {
        try {
          const parsed = JSON.parse(dataLines[i]);
          if (parsed?.result) {
            jsonPayload = parsed;
            break;
          }
        } catch {
          // continue scanning SSE frames
        }
      }
    }

    const contentArr = (
      jsonPayload as {
        result?: { content?: { type?: string; text?: string }[] };
      }
    )?.result?.content;
    const text = contentArr?.find((c) => typeof c.text === "string")?.text;
    if (!text) return null;

    return {
      text: text.slice(0, 600),
      endpoint: "https://mcp.api.coingecko.com/mcp (execute -> simple.price.get)",
    };
  } catch {
    return null;
  }
}

function buildGroundedCitations(
  snapshot: AtlasSnapshotResponse,
  mcpResult: { text: string; endpoint: string } | null
): NaturalistCitation[] {
  const { weather, canopy, biomes, leviathans, dexHabitats } = snapshot;
  const citations: NaturalistCitation[] = [
    {
      label: "Market Weather (Fear & Greed)",
      value:
        weather.fearGreedValue !== null
          ? `${weather.fearGreedValue}/100 (${weather.fearGreedSentiment.replace(/_/g, " ")})`
          : weather.weatherTitle,
      endpoint: "/global",
    },
    {
      label: "Paper Canopy Rate (<2% Reserve/FDV)",
      value: `${canopy.paperCanopySharePct.toFixed(1)}% (${canopy.paperCanopyCount}/${canopy.totalPoolsAnalyzed} pools)`,
      endpoint: "/onchain/networks/solana/trending_pools",
    },
  ];

  if (biomes.leaderBiome) {
    citations.push({
      label: "Leading Solana Biome (24h)",
      value: `${biomes.leaderBiome.name} (${
        biomes.leaderBiome.marketCapChange24hPct >= 0 ? "+" : ""
      }${biomes.leaderBiome.marketCapChange24hPct.toFixed(2)}%)`,
      endpoint: "/coins/categories",
    });
  }

  const topTreasury = leviathans.entities[0];
  if (topTreasury) {
    citations.push({
      label: "Top Public SOL Treasury",
      value: `${topTreasury.name} (${topTreasury.symbol}): ${(
        topTreasury.totalHoldings / 1_000_000
      ).toFixed(2)}M SOL${
        topTreasury.mNav !== null ? `, ${topTreasury.mNav.toFixed(2)}x mNAV` : ""
      }`,
      endpoint: `/public_treasury/${topTreasury.entityId}`,
    });
  }

  const topDex = dexHabitats.habitats[0];
  if (topDex) {
    citations.push({
      label: "Top Sampled DEX Habitat",
      value: `${topDex.dexName} (${topDex.marketShareVolPct.toFixed(1)}% vol share)`,
      endpoint: "/onchain/networks/solana/trending_pools",
    });
  }

  if (mcpResult) {
    citations.push({
      label: "CoinGecko Remote Free MCP Live Spot",
      value: "Live Code Mode execution verified",
      endpoint: mcpResult.endpoint,
    });
  }

  return citations;
}

function buildDeterministicAnswer(
  question: string,
  snapshot: AtlasSnapshotResponse,
  mcpResult: { text: string; endpoint: string } | null
): string {
  const q = question.toLowerCase();
  const { weather, canopy, biomes, leviathans, dexHabitats, featuredSpecimens } =
    snapshot;

  const parts: string[] = [];

  if (
    q.includes("canopy") ||
    q.includes("glass orchid") ||
    q.includes("mirage") ||
    q.includes("liquid") ||
    q.includes("fdv") ||
    q.includes("fragil") ||
    q.includes("risk")
  ) {
    const fragileExamples = featuredSpecimens
      .filter(
        (s) => s.species === "glass-orchid" || s.species === "mirage-spore"
      )
      .slice(0, 3)
      .map(
        (s) =>
          `${s.symbol} (${SPECIES_CATALOG[s.species].commonName}, ${fmtUsd(
            s.reserveUsd
          )} reserve${
            s.reserveToFdvPct !== null
              ? `, ${s.reserveToFdvPct.toFixed(2)}% Reserve/FDV`
              : ""
          })`
      )
      .join("; ");
    parts.push(
      `${canopy.headlineFinding} Across the census, ${
        canopy.speciesBreakdown["glass-orchid"]
      } pools classify as Glass Orchids and ${
        canopy.speciesBreakdown["mirage-spore"]
      } as Mirage Spores, compared with ${
        canopy.speciesBreakdown["old-growth-oak"]
      } Old-Growth Oaks.${
        fragileExamples ? ` Notable fragile specimens include ${fragileExamples}.` : ""
      }`
    );
  }

  if (
    q.includes("treasury") ||
    q.includes("leviathan") ||
    q.includes("mnav") ||
    q.includes("compan") ||
    q.includes("forward") ||
    q.includes("dfdv")
  ) {
    const top3 = leviathans.entities
      .slice(0, 3)
      .map(
        (e) =>
          `${e.name} (${e.symbol}) holding ${(e.totalHoldings / 1_000_000).toFixed(
            2
          )}M SOL (${e.pctOfSupply.toFixed(2)}% of supply${
            e.mNav !== null ? `, ${e.mNav.toFixed(2)}x mNAV` : ""
          })`
      )
      .join("; ");
    parts.push(
      `${leviathans.headlineFinding} Leading public Solana treasuries: ${top3}.`
    );
  }

  if (
    q.includes("rwa") ||
    q.includes("gold") ||
    q.includes("stock") ||
    q.includes("xstock") ||
    q.includes("spread") ||
    q.includes("nvidia") ||
    q.includes("spacex")
  ) {
    const spreads = leviathans.rwaSpreads
      .filter((r) => r.spreadPct !== null && r.benchmarkPriceUsd !== null)
      .slice(0, 4)
      .map(
        (r) =>
          `${r.name} (${r.symbol}) at $${r.spotPriceUsd.toFixed(
            2
          )} spot vs $${r.benchmarkPriceUsd?.toFixed(2)} benchmark (${
            (r.spreadPct ?? 0) >= 0 ? "+" : ""
          }${(r.spreadPct ?? 0).toFixed(2)}%)`
      )
      .join("; ");
    parts.push(
      `Live CoinGecko RWA telemetry tracks 24/7 on-chain tokenized pricing against TradFi reference benchmarks: ${
        spreads || "live spreads active across tokenized equities and commodities"
      }.`
    );
  }

  if (
    q.includes("biome") ||
    q.includes("sector") ||
    q.includes("categor") ||
    q.includes("meme") ||
    q.includes("depin") ||
    q.includes("ai agent")
  ) {
    const topBiomes = biomes.biomes
      .slice(0, 4)
      .map(
        (b) =>
          `${b.name} (${fmtUsd(b.marketCapUsd)} cap, ${
            b.marketCapChange24hPct >= 0 ? "+" : ""
          }${b.marketCapChange24hPct.toFixed(2)}% 24h, ${(
            b.velocityRatio * 100
          ).toFixed(1)}% vol/mcap)`
      )
      .join("; ");
    parts.push(`${biomes.headlineFinding} Top biomes: ${topBiomes}.`);
  }

  if (
    q.includes("dex") ||
    q.includes("pumpswap") ||
    q.includes("meteora") ||
    q.includes("raydium") ||
    q.includes("orca")
  ) {
    const dexList = dexHabitats.habitats
      .map(
        (d) =>
          `${d.dexName}: ${d.poolCount} pools, ${d.marketShareVolPct.toFixed(
            1
          )}% volume share, median reserve ${fmtUsd(d.medianReserveUsd)}`
      )
      .join("; ");
    parts.push(`${dexHabitats.headlineFinding} Breakdown: ${dexList}.`);
  }

  if (mcpResult) {
    try {
      const parsed = JSON.parse(mcpResult.text) as Record<
        string,
        { usd?: number; usd_24h_change?: number }
      >;
      const sol = parsed.solana;
      const btc = parsed.bitcoin;
      if (sol?.usd) {
        const solDelta =
          typeof sol.usd_24h_change === "number"
            ? ` (${sol.usd_24h_change >= 0 ? "+" : ""}${sol.usd_24h_change.toFixed(2)}% 24h)`
            : "";
        const btcNote = btc?.usd
          ? `, BTC $${btc.usd.toLocaleString("en-US", { maximumFractionDigits: 0 })}`
          : "";
        parts.push(
          `CoinGecko Remote Free MCP live spot check: SOL $${sol.usd.toFixed(2)}${solDelta}${btcNote}.`
        );
      }
    } catch {
      // Ignore non-JSON MCP wrapper text
    }
  }

  if (parts.length > 0) {
    return sanitizeNoDashes(parts.join(" "));
  }

  return sanitizeNoDashes(
    `Field Summary (${weather.weatherTitle}): ${weather.weatherSummary} ${canopy.headlineFinding} ${biomes.headlineFinding} ${leviathans.headlineFinding}`
  );
}

async function trySynthesizeWithLlm(
  question: string,
  snapshot: AtlasSnapshotResponse,
  mcpResult: { text: string; endpoint: string } | null
): Promise<string | null> {
  const contextPayload = {
    weather: snapshot.weather,
    canopy: {
      totalPoolsAnalyzed: snapshot.canopy.totalPoolsAnalyzed,
      medianReserveToFdvPct: snapshot.canopy.medianReserveToFdvPct,
      paperCanopyCount: snapshot.canopy.paperCanopyCount,
      paperCanopySharePct: snapshot.canopy.paperCanopySharePct,
      medianPoolAgeDays: snapshot.canopy.medianPoolAgeDays,
      speciesBreakdown: snapshot.canopy.speciesBreakdown,
      headlineFinding: snapshot.canopy.headlineFinding,
    },
    biomes: snapshot.biomes.biomes.slice(0, 8).map((b) => ({
      name: b.name,
      marketCapUsd: b.marketCapUsd,
      delta24hPct: b.marketCapChange24hPct,
      volume24hUsd: b.volume24hUsd,
      velocityRatio: b.velocityRatio,
    })),
    leviathans: {
      totalCompanies: snapshot.leviathans.totalCompanies,
      totalHoldings: snapshot.leviathans.totalHoldings,
      totalValueUsd: snapshot.leviathans.totalValueUsd,
      pctOfSupply: snapshot.leviathans.pctOfSupply,
      topEntities: snapshot.leviathans.entities.slice(0, 5).map((e) => ({
        name: e.name,
        symbol: e.symbol,
        totalHoldings: e.totalHoldings,
        mNav: e.mNav,
        pctOfSupply: e.pctOfSupply,
      })),
      rwaSpreads: snapshot.leviathans.rwaSpreads.slice(0, 6),
    },
    dexHabitats: snapshot.dexHabitats.habitats,
    mcpLiveData: mcpResult?.text ?? null,
  };

  const systemPrompt =
    "You are the Field Naturalist for The Gecko Field Guide, an empirical Solana data-journalism atlas powered by CoinGecko API and GeckoTerminal. Answer the user's question in 3 to 5 crisp, plain-English sentences using ONLY the live JSON telemetry provided. Never invent numbers, never give financial advice, and NEVER use em-dashes or en-dashes (use commas, colons, or parentheses instead).";

  const userPrompt = `Question: ${question}\n\nLive Telemetry JSON:\n${JSON.stringify(
    contextPayload
  )}`;

  const openaiKey = process.env.OPENAI_API_KEY?.trim();
  if (openaiKey) {
    try {
      const res = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          authorization: `Bearer ${openaiKey}`,
        },
        body: JSON.stringify({
          model: "gpt-4o-mini",
          temperature: 0.2,
          max_tokens: 260,
          messages: [
            { role: "system", content: systemPrompt },
            { role: "user", content: userPrompt },
          ],
        }),
        signal: AbortSignal.timeout(8000),
      });
      if (res.ok) {
        const data = (await res.json()) as {
          choices?: { message?: { content?: string } }[];
        };
        const text = data.choices?.[0]?.message?.content;
        if (text && text.trim()) return sanitizeNoDashes(text);
      }
    } catch {
      // Fall through cleanly
    }
  }

  const anthropicKey = process.env.ANTHROPIC_API_KEY?.trim();
  if (anthropicKey) {
    try {
      const res = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-api-key": anthropicKey,
          "anthropic-version": "2023-06-01",
        },
        body: JSON.stringify({
          model: "claude-3-5-haiku-latest",
          max_tokens: 260,
          system: systemPrompt,
          messages: [{ role: "user", content: userPrompt }],
        }),
        signal: AbortSignal.timeout(8000),
      });
      if (res.ok) {
        const data = (await res.json()) as {
          content?: { type?: string; text?: string }[];
        };
        const text = data.content?.find((c) => typeof c.text === "string")?.text;
        if (text && text.trim()) return sanitizeNoDashes(text);
      }
    } catch {
      // Fall through cleanly
    }
  }

  return null;
}

export async function askFieldNaturalist(
  questionInput: string
): Promise<NaturalistAnswer> {
  const question = questionInput.trim().slice(0, 400);
  const [snapshot, mcpResult] = await Promise.all([
    fetchAtlasSnapshot(),
    tryCoinGeckoMcpQuery(question),
  ]);

  const citations = buildGroundedCitations(snapshot, mcpResult);
  const llmAnswer = await trySynthesizeWithLlm(question, snapshot, mcpResult);
  const answer =
    llmAnswer ?? buildDeterministicAnswer(question, snapshot, mcpResult);

  return {
    answer,
    citations,
    usedMcp: Boolean(mcpResult),
  };
}
