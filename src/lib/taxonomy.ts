import { SPECIES_CATALOG } from "./curated-atlas";
import {
  GECKO_TAXONOMY_DISCLAIMER,
  type AtlasSnapshotResponse,
  type FieldDispatchDraft,
  type FieldEvidenceItem,
  type GtScoreDetails,
  type HolderDistribution,
  type MarketWeather,
  type SpeciesId,
} from "./types";

/**
 * Known Solana canonical reserve anchors (native/wrapped majors & stablecoins)
 * whose global multichain supply should not trigger Paper Canopy alerts when
 * Solana DEX reserves alone are deep.
 */
export const CANONICAL_ANCHOR_MINTS = new Set<string>([
  "So11111111111111111111111111111111111111112", // WSOL
  "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v", // USDC
  "Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB", // USDT
  "3NZ9JMVBmGAqocybic2c7LQCJScmgsAZ6vQqTDzcqmJh", // WBTC (Wormhole)
  "cbbtcf3aa214zXHbiAZQwf4122FBYbraNdFqgw4iMij", // cbBTC
  "7vfCXTUXx5WJV5JADk17DUJ4ksgau7utNKj4b963voxs", // WETH (Wormhole)
  "J1toso1uCk3RLmjorhTtrVwY9HJ7X8V9yYac6Y7kGCPn", // JitoSOL
  "mSoLzYCxHdYgdzU16g5QSh3i5K3z3KZK7ytfqcJm7So", // mSOL
  "bSo13r4TkiE4KumL71LsHTPpL2euBYLFx6h9HP3piy1", // bSOL
  "JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN", // JUP
  "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263", // BONK
  "4k3Dyjzvzp8eMZWUXbBCjEvwSkkk59S5iCNLY3QrkX6R", // RAY
  "2b1kV6DkPAnxd5ixfnxCpjxmKwqjjaYmCZfHsFu24GXo", // PYUSD
  "USDSwr9ApdHk5bvJKMjzff41FfuX8bSxdKcR81vTwcA", // USDS
  "A7bdiYdS5GjqGFtxf17ppRHtDKPkkRiyKtR2mP1dP2mE", // ZEC Wormhole
]);

/**
 * Known Solana tokenized RWA / xStocks mints.
 */
export const KNOWN_RWA_MINTS = new Set<string>([
  "Xsv9hRk1z5ystj9MhnA7Lq4vjSsLwzL2nxrwmwtD3re", // GLDx (Gold xStock)
  "Xsc9qvGR1efVDFGLrVsmkzv3qi45LTBjeUKSPmx9qEh", // NVDAx (Nvidia xStock)
  "XsbEhLAtcf6HdfpFZ5xEMdqW8nfAvcsP5bdudRLJzJp", // AAPLx (Apple xStock)
  "XsoCS1TfEyfFhfvj8EtZ528L3CaKBDBRqRapnBbDF2W", // SPYx (S&P 500 xStock)
  "XsDoVfqeBukxuZHWhdvWHBhgEHjGNst4MLodqsJHzoB", // TSLAx (Tesla xStock)
  "XsP7xzNPvEHS1m6qfanPUGjNmdnmsLKEoNAnHjdxxyZ", // MSTRx (Strategy xStock)
  "XsjQP3iMAaQ3kQScyqchAWmzZxhUoy5j25aX2u6H3xX", // SPCXx
  "A1KLoBrKBde8Ty9qtNQUtq3C2ortoC3u7twggz7sEto6", // USDY (Ondo)
  "PreANxuXjsy2pvisWWMNB6YaJNzr7681wJJr2rHsfTh", // Anthropic PreStocks
]);

export function detectRwaToken(input: {
  mint: string;
  symbol?: string | null;
  name?: string | null;
  categories?: string[];
}): boolean {
  if (KNOWN_RWA_MINTS.has(input.mint)) return true;

  const cats = (input.categories ?? []).map((c) => c.toLowerCase());
  if (
    cats.some(
      (c) =>
        c.includes("xstock") ||
        c.includes("tokenized") ||
        c.includes("real world asset") ||
        c.includes("rwa") ||
        c.includes("prestock")
    )
  ) {
    return true;
  }

  const nameLower = (input.name ?? "").toLowerCase();
  const sym = (input.symbol ?? "").trim();

  if (
    nameLower.includes("xstock") ||
    nameLower.includes("tokenized stock") ||
    nameLower.includes("prestocks") ||
    nameLower.includes("backed ") ||
    nameLower.includes("ondo us dollar yield")
  ) {
    return true;
  }

  if (
    /^[A-Z]{2,5}x$/.test(sym) &&
    (nameLower.includes("gold") ||
      nameLower.includes("nvidia") ||
      nameLower.includes("apple") ||
      nameLower.includes("tesla") ||
      nameLower.includes("spacex") ||
      nameLower.includes("s&p") ||
      nameLower.includes("strategy") ||
      nameLower.includes("circle") ||
      nameLower.includes("stock"))
  ) {
    return true;
  }

  return false;
}

export interface ClassificationInput {
  mint: string;
  symbol: string;
  name: string;
  isRwa: boolean;
  reserveUsd: number;
  fdvUsd: number | null;
  reserveToFdvPct: number | null;
  volume24hUsd: number;
  uniqueTraders24h: number | null;
  poolAgeDays: number | null;
  gtScore: number | null;
  holderDistribution: HolderDistribution | null;
  anomalousTradeSharePct: number | null;
  mintAuthorityRevoked: boolean | null;
  freezeAuthorityRevoked: boolean | null;
  launchpadGraduated: boolean | null;
  launchpadProgressPct: number | null;
}

export interface ClassificationResult {
  species: SpeciesId;
  reason: string;
}

function fmtUsdInline(n: number): string {
  if (!Number.isFinite(n)) return "$0";
  if (n >= 1_000_000_000_000) return `$${(n / 1_000_000_000_000).toFixed(2)}T`;
  if (n >= 1_000_000_000) return `$${(n / 1_000_000_000).toFixed(2)}B`;
  if (n >= 1_000_000) return `$${(n / 1_000_000).toFixed(2)}M`;
  if (n >= 1_000) return `$${(n / 1_000).toFixed(1)}K`;
  return `$${n.toFixed(0)}`;
}

/**
 * Deterministic 6-species naturalist classifier.
 */
export function classifySpecimen(
  input: ClassificationInput
): ClassificationResult {
  const isAnchor = CANONICAL_ANCHOR_MINTS.has(input.mint);
  const top10 = input.holderDistribution?.top10 ?? null;
  const anomalyPct = input.anomalousTradeSharePct ?? null;
  const ageDays = input.poolAgeDays;

  // 1. Golden Finch: Regulated / Tokenized Real-World Asset
  if (input.isRwa) {
    return {
      species: "golden-finch",
      reason: `Tokenized real-world asset specimen backed by ${fmtUsdInline(
        input.reserveUsd
      )} in Solana DEX liquidity and tethered to off-chain TradFi pricing.`,
    };
  }

  // 2. Mirage Spore: High fragility, extreme concentration, wash churn, or severe depth risk
  if (!isAnchor) {
    const hasUnrevokedYoungAuthority =
      (input.mintAuthorityRevoked === false ||
        input.freezeAuthorityRevoked === false) &&
      (ageDays === null || ageDays < 30) &&
      input.reserveUsd < 250_000;

    if (input.reserveUsd < 5_000) {
      return {
        species: "mirage-spore",
        reason: `Ultra-thin pool depth (${fmtUsdInline(
          input.reserveUsd
        )}) cannot support meaningful exits without severe price collapse.`,
      };
    }

    if (input.gtScore !== null && input.gtScore < 42) {
      return {
        species: "mirage-spore",
        reason: `Low GeckoTerminal ecology score (${input.gtScore.toFixed(
          1
        )}/100) indicates fragile liquidity, contract, or holder structure.`,
      };
    }

    if (top10 !== null && top10 > 65) {
      return {
        species: "mirage-spore",
        reason: `Top-10 wallets control ${top10.toFixed(
          1
        )}% of token supply, creating concentrated exit risk.`,
      };
    }

    if (anomalyPct !== null && anomalyPct > 25) {
      return {
        species: "mirage-spore",
        reason: `${anomalyPct.toFixed(
          1
        )}% of recent trades are flagged anomalous by GeckoTerminal trade telemetry.`,
      };
    }

    if (hasUnrevokedYoungAuthority) {
      return {
        species: "mirage-spore",
        reason:
          "Active mint or freeze authority remains unrevoked on a young pool with shallow depth.",
      };
    }
  }

  // 3. Glass Orchid: Paper Canopy (huge headline FDV resting on thin liquidity < 2%)
  if (
    !isAnchor &&
    input.reserveToFdvPct !== null &&
    input.reserveToFdvPct < 2.0 &&
    input.fdvUsd !== null &&
    input.fdvUsd >= 1_000_000
  ) {
    return {
      species: "glass-orchid",
      reason: `Paper Canopy specimen: ${fmtUsdInline(
        input.fdvUsd
      )} headline FDV rests on ${fmtUsdInline(
        input.reserveUsd
      )} pool reserve (${input.reserveToFdvPct.toFixed(2)}% Reserve/FDV).`,
    };
  }

  // 4. Old-Growth Oak: Mature, deep-rooted liquidity
  if (
    isAnchor ||
    (input.reserveUsd >= 300_000 &&
      ((input.gtScore !== null && input.gtScore >= 68) ||
        (ageDays !== null && ageDays >= 60) ||
        input.reserveUsd >= 1_000_000))
  ) {
    const depthLabel = fmtUsdInline(input.reserveUsd);
    const ageNote =
      ageDays !== null ? `${Math.round(ageDays)}d pool age` : "deep anchor reserve";
    return {
      species: "old-growth-oak",
      reason: `Deep-rooted pool holding ${depthLabel} in live liquidity (${ageNote}) with resilient exit capacity.`,
    };
  }

  // 5. Fresh Sprout: Newly germinated or launchpad-graduated passing health checks
  if (
    (ageDays !== null && ageDays <= 14) ||
    input.launchpadGraduated === true ||
    input.launchpadProgressPct !== null
  ) {
    const sproutDetail =
      input.launchpadProgressPct !== null
        ? `${input.launchpadProgressPct.toFixed(0)}% launchpad graduation progress`
        : ageDays !== null
          ? `${ageDays < 1 ? "<1 day" : `${Math.round(ageDays)}d`} old pool`
          : "recent launchpad graduation";
    return {
      species: "fresh-sprout",
      reason: `Newly germinated Solana specimen (${sproutDetail}) holding ${fmtUsdInline(
        input.reserveUsd
      )} in active reserves without critical risk flags.`,
    };
  }

  // 6. Sunburst Butterfly: Active trending mover / high-velocity participant swarm
  const velocity = input.reserveUsd > 0 ? input.volume24hUsd / input.reserveUsd : 0;
  if (
    (input.uniqueTraders24h !== null && input.uniqueTraders24h >= 150) ||
    velocity >= 1.2
  ) {
    return {
      species: "sunburst-butterfly",
      reason: `High-velocity specimen turning over ${velocity.toFixed(
        2
      )}x its pool reserve in 24h across active Solana traders.`,
    };
  }

  return {
    species: "sunburst-butterfly",
    reason: `Active mid-tail pool (${fmtUsdInline(
      input.reserveUsd
    )} reserve, ${fmtUsdInline(input.volume24hUsd)} 24h volume) navigating Solana's open DEX habitat.`,
  };
}

export function buildFieldNote(specimen: {
  symbol: string;
  species: SpeciesId;
  dexName: string;
  reserveUsd: number;
  fdvUsd: number | null;
  reserveToFdvPct: number | null;
  volume24hUsd: number;
  uniqueTraders24h: number | null;
  gtScore: number | null;
  holderDistribution: HolderDistribution | null;
  rwaSpreadPct?: number | null;
}): string {
  const meta = SPECIES_CATALOG[specimen.species];
  const parts: string[] = [];

  parts.push(
    `${specimen.symbol} is cataloged as ${meta.commonName} (${meta.latinName}) on ${specimen.dexName}, holding ${fmtUsdInline(
      specimen.reserveUsd
    )} in live pool reserves against ${fmtUsdInline(specimen.volume24hUsd)} in 24h volume.`
  );

  if (specimen.fdvUsd && specimen.reserveToFdvPct !== null) {
    parts.push(
      `Its reserve covers ${specimen.reserveToFdvPct.toFixed(
        2
      )}% of its ${fmtUsdInline(specimen.fdvUsd)} headline FDV.`
    );
  }

  if (specimen.rwaSpreadPct !== undefined && specimen.rwaSpreadPct !== null) {
    const sign = specimen.rwaSpreadPct >= 0 ? "+" : "";
    parts.push(
      `On-chain spot currently trades at ${sign}${specimen.rwaSpreadPct.toFixed(
        2
      )}% relative to its TradFi benchmark.`
    );
  } else if (specimen.holderDistribution) {
    parts.push(
      `Top-10 wallets hold ${specimen.holderDistribution.top10.toFixed(
        1
      )}% of supply.`
    );
  } else if (specimen.uniqueTraders24h !== null && specimen.uniqueTraders24h > 0) {
    parts.push(
      `${specimen.uniqueTraders24h.toLocaleString("en-US")} unique traders transacted in the last 24h.`
    );
  }

  if (specimen.gtScore !== null) {
    parts.push(`GeckoTerminal ecology score reads ${specimen.gtScore.toFixed(1)}/100.`);
  }

  return parts.join(" ");
}

export function buildSpecimenEvidence(input: {
  mint: string;
  poolAddress: string;
  reserveUsd: number;
  fdvUsd: number | null;
  reserveToFdvPct: number | null;
  volume24hUsd: number;
  uniqueTraders24h: number | null;
  gtScore: number | null;
  gtScoreDetails: GtScoreDetails | null;
  holderDistribution: HolderDistribution | null;
  anomalousTradeCount: number | null;
  anomalousTradeSharePct: number | null;
  rwaBenchmarkPriceUsd?: number | null;
  rwaSpreadPct?: number | null;
  exitOutUsd?: number | null;
  exitEfficiencyPct?: number | null;
  exitProvider?: string;
}): FieldEvidenceItem[] {
  const poolUrl = input.poolAddress
    ? `https://www.geckoterminal.com/solana/pools/${input.poolAddress}`
    : `https://www.geckoterminal.com/solana/tokens/${input.mint}`;
  const solscanUrl = `https://solscan.io/token/${input.mint}`;

  const items: FieldEvidenceItem[] = [
    {
      label: "Pool Reserve Depth",
      rawValue: fmtUsdInline(input.reserveUsd),
      plainEnglish:
        "Live total liquidity locked in the token's primary Solana DEX pool.",
      endpoint: `/onchain/networks/solana/tokens/${input.mint}?include=top_pools`,
      fieldPath: "included[].attributes.reserve_in_usd",
      source: "geckoterminal",
      externalUrl: poolUrl,
    },
  ];

  if (input.fdvUsd !== null && input.reserveToFdvPct !== null) {
    items.push({
      label: "Canopy Ratio (Reserve / FDV)",
      rawValue: `${input.reserveToFdvPct.toFixed(2)}% (${fmtUsdInline(input.fdvUsd)} FDV)`,
      plainEnglish:
        input.reserveToFdvPct < 2
          ? "Below the 2% Paper Canopy threshold where headline valuation vastly exceeds exit liquidity."
          : "Healthy liquidity backing relative to fully diluted headline valuation.",
      endpoint: `/onchain/networks/solana/tokens/${input.mint}`,
      fieldPath: "data.attributes.fdv_usd",
      source: "coingecko",
      externalUrl: poolUrl,
    });
  }

  if (input.gtScore !== null) {
    const subParts: string[] = [];
    if (input.gtScoreDetails?.pool !== null && input.gtScoreDetails?.pool !== undefined) {
      subParts.push(`pool ${input.gtScoreDetails.pool.toFixed(0)}`);
    }
    if (
      input.gtScoreDetails?.holders !== null &&
      input.gtScoreDetails?.holders !== undefined
    ) {
      subParts.push(`holders ${input.gtScoreDetails.holders.toFixed(0)}`);
    }
    items.push({
      label: "GT Ecology Score",
      rawValue: `${input.gtScore.toFixed(1)}/100${
        subParts.length > 0 ? ` (${subParts.join(", ")})` : ""
      }`,
      plainEnglish:
        "Composite CoinGecko GeckoTerminal score covering pool depth, transactions, creation, metadata, and holders.",
      endpoint: `/onchain/networks/solana/tokens/${input.mint}/info`,
      fieldPath: "data.attributes.gt_score",
      source: "geckoterminal",
      externalUrl: poolUrl,
    });
  }

  if (input.holderDistribution) {
    items.push({
      label: "Top-10 Holder Concentration",
      rawValue: `${input.holderDistribution.top10.toFixed(1)}%`,
      plainEnglish:
        "Share of circulating token supply held by the ten largest Solana addresses.",
      endpoint: `/onchain/networks/solana/tokens/${input.mint}/info`,
      fieldPath: "data.attributes.holders.distribution_percentage.top_10",
      source: "coingecko",
      externalUrl: solscanUrl,
    });
  }

  if (
    input.anomalousTradeCount !== null &&
    input.anomalousTradeSharePct !== null &&
    input.poolAddress
  ) {
    items.push({
      label: "Anomalous Trade Telemetry",
      rawValue: `${input.anomalousTradeCount} flagged (${input.anomalousTradeSharePct.toFixed(
        1
      )}%)`,
      plainEnglish:
        "Share of the latest 300 on-chain swaps flagged anomalous in pool trade tape.",
      endpoint: `/onchain/networks/solana/pools/${input.poolAddress}/trades`,
      fieldPath: "data[].attributes.is_anomalous",
      source: "geckoterminal",
      externalUrl: poolUrl,
    });
  }

  if (
    input.rwaBenchmarkPriceUsd !== undefined &&
    input.rwaBenchmarkPriceUsd !== null &&
    input.rwaSpreadPct !== undefined &&
    input.rwaSpreadPct !== null
  ) {
    const sign = input.rwaSpreadPct >= 0 ? "+" : "";
    items.push({
      label: "TradFi vs. On-Chain RWA Spread",
      rawValue: `${sign}${input.rwaSpreadPct.toFixed(2)}% (Ref $${input.rwaBenchmarkPriceUsd.toFixed(
        2
      )})`,
      plainEnglish:
        "Live divergence between off-chain reference benchmark price and tokenized on-chain spot.",
      endpoint: "/search/trending",
      fieldPath: "rwas[].data.benchmark_price vs spot_price",
      source: "coingecko",
      externalUrl: "https://www.coingecko.com/en/categories/real-world-assets-rwa",
    });
  }

  if (
    input.exitEfficiencyPct !== undefined &&
    input.exitEfficiencyPct !== null &&
    input.exitOutUsd !== undefined &&
    input.exitOutUsd !== null
  ) {
    items.push({
      label: "$1,000 Realizable Exit Check",
      rawValue: `$${input.exitOutUsd.toFixed(2)} USDC (${input.exitEfficiencyPct.toFixed(1)}%)`,
      plainEnglish:
        "Live Jupiter route quote converting $1,000 worth of tokens back into USDC right now.",
      endpoint: "/swap/v1/quote",
      fieldPath: "outAmount / 1e6",
      source: "jupiter",
      externalUrl: `https://jup.ag/swap/${input.mint}-USDC`,
    });
  }

  return items;
}

export function interpretMarketWeather(input: {
  fearGreedValue: number | null;
  fearGreedSentiment: string;
  solDominancePct: number;
  totalMarketCapUsd: number;
  marketCapChange24hPct: number;
  activeSolanaPoolsSampled: number;
  updatedAt: string;
}): MarketWeather {
  const val = input.fearGreedValue;
  let weatherTitle = "Variable Trade Winds";

  if (val === null) {
    weatherTitle = "Barometric Watch";
  } else if (val <= 20) {
    weatherTitle = "Storm Watch: Deep Frost";
  } else if (val <= 40) {
    weatherTitle = "Cold Canopy Rain";
  } else if (val <= 60) {
    weatherTitle = "Calm High-Canopy Clearing";
  } else if (val <= 80) {
    weatherTitle = "Warm Thermal Updraft";
  } else {
    weatherTitle = "Solar Heatwave: Euphoria";
  }

  const mcapStr = fmtUsdInline(input.totalMarketCapUsd);
  const deltaSign = input.marketCapChange24hPct >= 0 ? "+" : "";
  const fgText =
    val !== null
      ? `Fear & Greed registers ${val} (${input.fearGreedSentiment.replace(/_/g, " ")})`
      : "Global sentiment barometer steady";

  const weatherSummary = `${fgText} while global crypto market cap stands at ${mcapStr} (${deltaSign}${input.marketCapChange24hPct.toFixed(
    2
  )}% 24h) and Solana holds ${input.solDominancePct.toFixed(
    2
  )}% dominance across ${input.activeSolanaPoolsSampled} sampled pools.`;

  return {
    fearGreedValue: val,
    fearGreedSentiment: input.fearGreedSentiment,
    weatherTitle,
    weatherSummary,
    solDominancePct: Number(input.solDominancePct.toFixed(2)),
    totalMarketCapUsd: input.totalMarketCapUsd,
    marketCapChange24hPct: Number(input.marketCapChange24hPct.toFixed(2)),
    activeSolanaPoolsSampled: input.activeSolanaPoolsSampled,
    updatedAt: input.updatedAt,
  };
}

/**
 * Generates deterministic, citation-backed X Thread (4 posts) and Substack Markdown
 * strictly from live computed AtlasSnapshotResponse telemetry. Zero em-dashes.
 */
export function buildFieldDispatch(
  snapshot: AtlasSnapshotResponse
): FieldDispatchDraft {
  const now = new Date();
  const dateLabel = now.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });

  const { weather, canopy, biomes, leviathans, dexHabitats } = snapshot;

  const fgRead =
    weather.fearGreedValue !== null
      ? `${weather.fearGreedValue}/100 (${weather.fearGreedSentiment.replace(/_/g, " ")})`
      : "unavailable";
  const mcapDeltaSign = weather.marketCapChange24hPct >= 0 ? "+" : "";

  const leader = biomes.leaderBiome;
  const laggard = biomes.laggardBiome;

  const topTreasury = leviathans.entities[0];
  const topTreasuryMnav =
    topTreasury && topTreasury.mNav !== null
      ? `${topTreasury.mNav.toFixed(2)}x mNAV`
      : "live treasury filing";
  const topRwa = leviathans.rwaSpreads.find((r) => r.spreadPct !== null) ?? leviathans.rwaSpreads[0];
  const topDex = dexHabitats.habitats[0];

  const tweet1 = [
    `The Gecko Field Guide | Solana Long-Tail Dispatch (${dateLabel})`,
    `Barometer: Fear & Greed ${fgRead}, SOL dominance ${weather.solDominancePct.toFixed(
      2
    )}%, global cap ${fmtUsdInline(weather.totalMarketCapUsd)} (${mcapDeltaSign}${weather.marketCapChange24hPct.toFixed(
      2
    )}% 24h).`,
    `We sampled ${canopy.totalPoolsAnalyzed} live Solana pools via CoinGecko API & GeckoTerminal. Thread below.`,
  ].join("\n\n");

  const tweet2 = [
    `1/ Paper Canopy Census: ${canopy.paperCanopySharePct.toFixed(
      1
    )}% of sampled Solana pools (${canopy.paperCanopyCount}/${canopy.totalPoolsAnalyzed}) have Reserve/FDV below 2%.`,
    `Median Reserve/FDV sits at ${canopy.medianReserveToFdvPct.toFixed(
      2
    )}% with a median pool age of ${canopy.medianPoolAgeDays.toFixed(
      1
    )} days. Glass Orchids (${canopy.speciesBreakdown["glass-orchid"]}) and Mirage Spores (${canopy.speciesBreakdown["mirage-spore"]}) dominate thin launches.`,
  ].join("\n\n");

  const tweet3 = [
    `2/ Biome Migration & DEX Habitats:`,
    leader
      ? `Leading Solana biome: ${leader.name} at ${fmtUsdInline(
          leader.marketCapUsd
        )} (${leader.marketCapChange24hPct >= 0 ? "+" : ""}${leader.marketCapChange24hPct.toFixed(
          2
        )}% 24h, ${(leader.velocityRatio * 100).toFixed(1)}% vol/mcap velocity).`
      : `8 live CoinGecko Solana biomes tracked across RWA, DePIN, xStocks, AI Agents, and Pump.fun.`,
    topDex
      ? `Top DEX habitat by sampled volume: ${topDex.dexName} (${topDex.marketShareVolPct.toFixed(
          1
        )}% share across ${topDex.poolCount} pools).`
      : "",
  ]
    .filter(Boolean)
    .join("\n\n");

  const rwaNote =
    topRwa && topRwa.spreadPct !== null
      ? `Live 24/7 RWA tape: ${topRwa.name} (${topRwa.symbol}) trades at ${
          topRwa.spreadPct >= 0 ? "+" : ""
        }${topRwa.spreadPct.toFixed(2)}% vs TradFi benchmark ($${topRwa.spotPriceUsd.toFixed(
          2
        )} spot).`
      : `Live RWA spreads tracked across tokenized equities and commodities via CoinGecko /search/trending & /rwas/markets.`;

  const tweet4 = [
    `3/ Corporate Leviathans & 24/7 RWAs:`,
    `${leviathans.totalCompanies} public companies now hold ${(
      leviathans.totalHoldings / 1_000_000
    ).toFixed(2)}M SOL (${fmtUsdInline(
      leviathans.totalValueUsd
    )}, ${leviathans.pctOfSupply.toFixed(2)}% of supply)${
      topTreasury ? `, led by ${topTreasury.name} (${topTreasury.symbol}, ${topTreasuryMnav})` : ""
    }.`,
    rwaNote,
    `Data: CoinGecko API & GeckoTerminal.`,
  ].join("\n\n");

  const biomeRows = biomes.biomes
    .slice(0, 8)
    .map(
      (b) =>
        `| ${b.name} | ${fmtUsdInline(b.marketCapUsd)} | ${
          b.marketCapChange24hPct >= 0 ? "+" : ""
        }${b.marketCapChange24hPct.toFixed(2)}% | ${fmtUsdInline(
          b.volume24hUsd
        )} | ${(b.velocityRatio * 100).toFixed(1)}% |`
    )
    .join("\n");

  const treasuryRows = leviathans.entities
    .slice(0, 6)
    .map(
      (e) =>
        `| ${e.name} (${e.symbol}) | ${e.totalHoldings.toLocaleString(
          "en-US",
          { maximumFractionDigits: 0 }
        )} | ${fmtUsdInline(e.totalValueUsd)} | ${e.pctOfSupply.toFixed(
          3
        )}% | ${e.mNav !== null ? `${e.mNav.toFixed(2)}x` : "N/A"} |`
    )
    .join("\n");

  const rwaRows = leviathans.rwaSpreads
    .slice(0, 6)
    .map(
      (r) =>
        `| ${r.name} (${r.symbol}) | ${r.assetType} | ${
          r.benchmarkPriceUsd !== null ? `$${r.benchmarkPriceUsd.toFixed(2)}` : "N/A"
        } | $${r.spotPriceUsd.toFixed(2)} | ${
          r.spreadPct !== null
            ? `${r.spreadPct >= 0 ? "+" : ""}${r.spreadPct.toFixed(2)}%`
            : "N/A"
        } |`
    )
    .join("\n");

  const citedEndpoints = Array.from(
    new Set([
      ...snapshot.meta.sourceEndpoints,
      "/global",
      "/coins/categories",
      "/onchain/networks/solana/trending_pools",
      "/onchain/networks/solana/new_pools",
      "/companies/public_treasury/solana",
      "/public_treasury/{entity_id}",
      "/search/trending",
      "/rwas/markets",
    ])
  );

  const substackMarkdown = [
    `# The Gecko Field Guide: Solana Long-Tail Field Dispatch (${dateLabel})`,
    "",
    `> **Market Weather (${weather.weatherTitle}):** ${weather.weatherSummary}`,
    "",
    `## Dispatch I: The Paper Canopy Census`,
    "",
    canopy.headlineFinding,
    "",
    `- **Pools Sampled:** ${canopy.totalPoolsAnalyzed} live Solana pools (trending, new, and anchor habitats)`,
    `- **Paper Canopy Rate (Reserve/FDV < 2%):** ${canopy.paperCanopySharePct.toFixed(
      1
    )}% (${canopy.paperCanopyCount} pools)`,
    `- **Median Reserve/FDV:** ${canopy.medianReserveToFdvPct.toFixed(2)}%`,
    `- **Median Pool Age:** ${canopy.medianPoolAgeDays.toFixed(1)} days`,
    `- **Species Tally:** ${canopy.speciesBreakdown["old-growth-oak"]} Old-Growth Oaks, ${canopy.speciesBreakdown["golden-finch"]} Golden Finches, ${canopy.speciesBreakdown["fresh-sprout"]} Fresh Sprouts, ${canopy.speciesBreakdown["sunburst-butterfly"]} Sunburst Butterflies, ${canopy.speciesBreakdown["glass-orchid"]} Glass Orchids, ${canopy.speciesBreakdown["mirage-spore"]} Mirage Spores`,
    "",
    `## Dispatch II: Solana Biome Migration`,
    "",
    biomes.headlineFinding,
    laggard
      ? ` Laggard over 24h: **${laggard.name}** (${laggard.marketCapChange24hPct >= 0 ? "+" : ""}${laggard.marketCapChange24hPct.toFixed(2)}%).`
      : "",
    "",
    "| Biome | Market Cap | 24h Delta | 24h Volume | Vol/MCap Velocity |",
    "|---|---:|---:|---:|---:|",
    biomeRows,
    "",
    `## Dispatch III: The Leviathan Census & 24/7 RWA Spreads`,
    "",
    leviathans.headlineFinding,
    "",
    "| Public Treasury Entity | SOL Holdings | Current Value | % of Supply | Live mNAV |",
    "|---|---:|---:|---:|---:|",
    treasuryRows,
    "",
    "### Tokenized RWA Benchmark vs. Spot Tape",
    "",
    "| Asset | Type | TradFi Benchmark | On-Chain Spot | Live Spread |",
    "|---|---|---:|---:|---:|",
    rwaRows,
    "",
    `## Dispatch IV: DEX Habitat Census`,
    "",
    dexHabitats.headlineFinding,
    "",
    "## Methodology & Source Citations",
    "",
    `Live telemetry powered by [CoinGecko API](https://www.coingecko.com/en/api/) and [GeckoTerminal](https://www.geckoterminal.com). Endpoints queried: ${citedEndpoints
      .map((e) => `\`${e}\``)
      .join(", ")}.`,
    "",
    `*Editorial Disclosure:* ${GECKO_TAXONOMY_DISCLAIMER}`,
  ].join("\n");

  return {
    dateLabel,
    xThread: [tweet1, tweet2, tweet3, tweet4],
    substackMarkdown,
    citedEndpoints,
    generatedAt: now.toISOString(),
  };
}
