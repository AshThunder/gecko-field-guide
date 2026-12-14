import { PublicKey } from "@solana/web3.js";
import { fetchJsonWithRetry, getOrSetCache } from "./cache";
import {
  CURATED_BIOMES,
  SPECIES_ORDER,
  createEmptySpeciesCounts,
} from "./curated-atlas";
import { getRealizableExitQuote } from "./jupiter";
import {
  CANONICAL_ANCHOR_MINTS,
  buildFieldNote,
  buildSpecimenEvidence,
  classifySpecimen,
  detectRwaToken,
  interpretMarketWeather,
} from "./taxonomy";
import type {
  ApiTier,
  AtlasSnapshotResponse,
  BiomeMigrationData,
  BiomeRecord,
  CanopyCensusSummary,
  CanopyScatterPoint,
  DexHabitatCensusData,
  DexHabitatRecord,
  GtScoreDetails,
  HolderDistribution,
  LeviathanCensusData,
  LeviathanCoin,
  MarketWeather,
  RwaSpreadRecord,
  SpecimenDetailResponse,
  SpecimenRecord,
  SpecimenSparklinePoint,
  TreasuryEntitySummary,
  TreasuryFiling,
  TreasuryHoldingPoint,
} from "./types";

const CG_PRO_BASE = "https://pro-api.coingecko.com/api/v3";
const CG_DEMO_BASE = "https://api.coingecko.com/api/v3";
const GT_PUBLIC_BASE = "https://api.geckoterminal.com/api/v2";

/**
 * Curated anchor mints sampled alongside 40 trending + 20 new pools so the Paper Canopy Census
 * spans blue-chip Solana oaks, regulated xStocks/RWAs, and newly germinated long-tail sprouts.
 */
const CURATED_ANCHOR_MINTS = [
  "So11111111111111111111111111111111111111112", // WSOL
  "JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN", // JUP
  "Xsv9hRk1z5ystj9MhnA7Lq4vjSsLwzL2nxrwmwtD3re", // GLDx
  "Xsc9qvGR1efVDFGLrVsmkzv3qi45LTBjeUKSPmx9qEh", // NVDAx
  "XsjQP3iMAaQ3kQScyqchAWmzZxhUoy5j25aX2u6H3xX", // SPCXx
  "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263", // BONK
  "J1toso1uCk3RLmjorhTtrVwY9HJ7X8V9yYac6Y7kGCPn", // JitoSOL
];

export function getApiTier(): ApiTier {
  if (process.env.COINGECKO_PRO_API_KEY?.trim()) return "pro";
  if (process.env.COINGECKO_DEMO_API_KEY?.trim()) return "demo";
  return "public";
}

function getCoinGeckoRequestConfig(): {
  tier: ApiTier;
  baseUrl: string;
  headers: Record<string, string>;
} {
  const proKey = process.env.COINGECKO_PRO_API_KEY?.trim();
  if (proKey) {
    return {
      tier: "pro",
      baseUrl: CG_PRO_BASE,
      headers: {
        accept: "application/json",
        "x-cg-pro-api-key": proKey,
      },
    };
  }
  const demoKey = process.env.COINGECKO_DEMO_API_KEY?.trim();
  if (demoKey) {
    return {
      tier: "demo",
      baseUrl: CG_DEMO_BASE,
      headers: {
        accept: "application/json",
        "x-cg-demo-api-key": demoKey,
      },
    };
  }
  return {
    tier: "public",
    baseUrl: CG_DEMO_BASE,
    headers: {
      accept: "application/json",
    },
  };
}

/**
 * Fetches CoinGecko API JSON with automatic Pro -> Demo -> Public tiering
 * and transparent public GeckoTerminal v2 fallback for /onchain/* routes if rate-limited.
 */
export async function fetchCoinGeckoJson<T>(
  path: string,
  cacheOptions: { ttlMs: number; staleMs?: number; timeoutMs?: number }
): Promise<T> {
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  const cfg = getCoinGeckoRequestConfig();
  const cacheKey = `cg:${cfg.tier}:${normalizedPath}`;

  return getOrSetCache<T>(
    cacheKey,
    async () => {
      const primaryUrl = `${cfg.baseUrl}${normalizedPath}`;
      try {
        return await fetchJsonWithRetry<T>(
          primaryUrl,
          { headers: cfg.headers },
          { timeoutMs: cacheOptions.timeoutMs ?? 12_000, retries: 1 }
        );
      } catch (primaryErr) {
        if (normalizedPath.startsWith("/onchain/")) {
          const gtPath = normalizedPath.replace(/^\/onchain/, "");
          const gtUrl = `${GT_PUBLIC_BASE}${gtPath}`;
          return await fetchJsonWithRetry<T>(
            gtUrl,
            { headers: { accept: "application/json" } },
            { timeoutMs: cacheOptions.timeoutMs ?? 12_000, retries: 1 }
          );
        }
        throw primaryErr;
      }
    },
    { ttlMs: cacheOptions.ttlMs, staleMs: cacheOptions.staleMs }
  );
}

// ---------------------------------------------------------------------------
// Parsing Helpers
// ---------------------------------------------------------------------------

function toNum(v: unknown): number | null {
  if (v === null || v === undefined || v === "") return null;
  const n = typeof v === "number" ? v : Number(v);
  return Number.isFinite(n) ? n : null;
}

function toPosNum(v: unknown, fallback = 0): number {
  const n = toNum(v);
  return n !== null && n >= 0 ? n : fallback;
}

const UNSAFE_BIDI_AND_CTRL_RE =
  /[\u200E\u200F\u202A-\u202E\u2066-\u2069\u061C\u0000-\u001F\u007F]/g;

export function sanitizeOnchainText(raw: unknown, fallback = ""): string {
  if (typeof raw !== "string") return fallback;
  const cleaned = raw
    .replace(UNSAFE_BIDI_AND_CTRL_RE, "")
    .replace(/[\u2014\u2013]/g, "-")
    .replace(/\s+/g, " ")
    .trim();
  return cleaned || fallback;
}

function cleanImageUrl(url: unknown): string | null {
  if (typeof url !== "string") return null;
  const trimmed = url.trim();
  if (!trimmed || trimmed === "missing.png" || !trimmed.startsWith("http")) {
    return null;
  }
  return trimmed;
}

function median(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 0) {
    return (sorted[mid - 1] + sorted[mid]) / 2;
  }
  return sorted[mid];
}

function parseAgeDays(isoDate: unknown): number | null {
  if (typeof isoDate !== "string" || !isoDate) return null;
  const ts = Date.parse(isoDate);
  if (!Number.isFinite(ts)) return null;
  const diffDays = (Date.now() - ts) / 86_400_000;
  return diffDays >= 0 ? Number(diffDays.toFixed(2)) : 0;
}

function normalizeDexFamily(
  dexId: string,
  dexName?: string
): { id: string; name: string } {
  const raw = `${dexId} ${dexName ?? ""}`.toLowerCase();
  if (raw.includes("pumpswap") || raw.includes("pump-fun") || raw.includes("pump.fun")) {
    return { id: "pumpswap", name: "PumpSwap" };
  }
  if (raw.includes("meteora")) {
    return { id: "meteora", name: "Meteora" };
  }
  if (raw.includes("raydium")) {
    return { id: "raydium", name: "Raydium" };
  }
  if (raw.includes("orca") || raw.includes("whirlpool")) {
    return { id: "orca", name: "Orca" };
  }
  return {
    id: dexId || "other",
    name: dexName || dexId || "Solana DEX",
  };
}

function isBase58SolanaAddress(value: string): boolean {
  const trimmed = value.trim();
  if (trimmed.length < 32 || trimmed.length > 48) return false;
  try {
    const pk = new PublicKey(trimmed);
    return pk.toBase58() === trimmed;
  } catch {
    return false;
  }
}

async function mapWithConcurrency<T, R>(
  items: T[],
  concurrency: number,
  fn: (item: T, index: number) => Promise<R>
): Promise<R[]> {
  const results = new Array<R>(items.length);
  let cursor = 0;
  const workers = Array.from(
    { length: Math.min(concurrency, Math.max(1, items.length)) },
    async () => {
      while (cursor < items.length) {
        const idx = cursor;
        cursor += 1;
        results[idx] = await fn(items[idx], idx);
      }
    }
  );
  await Promise.all(workers);
  return results;
}

// ---------------------------------------------------------------------------
// Raw JSON:API Shapes
// ---------------------------------------------------------------------------

interface GtPoolAttributes {
  address?: string;
  name?: string;
  pool_created_at?: string | null;
  base_token_price_usd?: string | number | null;
  fdv_usd?: string | number | null;
  market_cap_usd?: string | number | null;
  reserve_in_usd?: string | number | null;
  price_change_percentage?: {
    m5?: string | number | null;
    h1?: string | number | null;
    h6?: string | number | null;
    h24?: string | number | null;
  };
  volume_usd?: {
    h24?: string | number | null;
  };
  transactions?: {
    h24?: {
      buys?: number | null;
      sells?: number | null;
      buyers?: number | null;
      sellers?: number | null;
      unique_traders?: number | null;
    };
  };
}

interface GtJsonApiResource {
  id: string;
  type: string;
  attributes?: Record<string, unknown>;
  relationships?: Record<
    string,
    {
      data?:
        | { id: string; type: string }
        | { id: string; type: string }[]
        | null;
    }
  >;
}

interface GtListResponse {
  data?: GtJsonApiResource[];
  included?: GtJsonApiResource[];
}

interface GtSingleResponse {
  data?: GtJsonApiResource;
  included?: GtJsonApiResource[];
}

export interface TokenInfoParsed {
  mint: string;
  name: string | null;
  symbol: string | null;
  decimals: number | null;
  logoUrl: string | null;
  gtScore: number | null;
  gtScoreDetails: GtScoreDetails | null;
  holderCount: number | null;
  holderDistribution: HolderDistribution | null;
  mintAuthorityRevoked: boolean | null;
  freezeAuthorityRevoked: boolean | null;
  devHoldingPercent: number | null;
  launchpadGraduated: boolean | null;
  launchpadProgressPct: number | null;
  categories: string[];
}

export interface MultiTokenHydrationItem {
  mint: string;
  name: string;
  symbol: string;
  decimals: number;
  logoUrl: string | null;
  priceUsd: number;
  fdvUsd: number | null;
  marketCapUsd: number | null;
  reserveUsd: number;
  volume24hUsd: number;
  topPoolAddress: string | null;
  launchpadGraduated: boolean | null;
  launchpadProgressPct: number | null;
}

function parseTokenInfoResource(
  mint: string,
  res: GtJsonApiResource | undefined
): TokenInfoParsed | null {
  if (!res?.attributes) return null;
  const a = res.attributes;
  const gtDetailsRaw = a.gt_score_details as Record<string, unknown> | undefined;
  const gtScoreDetails: GtScoreDetails | null = gtDetailsRaw
    ? {
        pool: toNum(gtDetailsRaw.pool),
        transaction: toNum(gtDetailsRaw.transaction),
        creation: toNum(gtDetailsRaw.creation),
        info: toNum(gtDetailsRaw.info),
        holders: toNum(gtDetailsRaw.holders),
      }
    : null;

  const holdersRaw = a.holders as
    | {
        count?: number | string | null;
        distribution_percentage?: {
          top_10?: string | number | null;
          "11_20"?: string | number | null;
          "21_40"?: string | number | null;
          rest?: string | number | null;
        };
      }
    | undefined;

  const distRaw = holdersRaw?.distribution_percentage;
  const top10 = toNum(distRaw?.top_10);
  const round2 = (n: number | null) =>
    n !== null ? Number(n.toFixed(2)) : null;
  const holderDistribution: HolderDistribution | null =
    top10 !== null
      ? {
          top10: Number(top10.toFixed(2)),
          top11to20: round2(toNum(distRaw?.["11_20"])),
          top21to40: round2(toNum(distRaw?.["21_40"])),
          rest: round2(toNum(distRaw?.rest)),
        }
      : null;

  const parseAuthRevoked = (val: unknown): boolean | null => {
    if (val === "no" || val === false) return true;
    if (val === "yes" || val === true) return false;
    return null;
  };

  const lpRaw = a.launchpad_details as
    | {
        graduation_percentage?: number | string | null;
        completed?: boolean | null;
      }
    | undefined
    | null;

  const imgObj = a.image as
    | { large?: string; small?: string; thumb?: string }
    | undefined;
  const logoUrl =
    cleanImageUrl(a.image_url) ??
    cleanImageUrl(imgObj?.large) ??
    cleanImageUrl(imgObj?.small) ??
    cleanImageUrl(imgObj?.thumb);

  const rawCategories = Array.isArray(a.categories)
    ? (a.categories.filter((c): c is string => typeof c === "string") as string[])
    : [];

  return {
    mint,
    name: sanitizeOnchainText(a.name) || null,
    symbol: sanitizeOnchainText(a.symbol) || null,
    decimals: toNum(a.decimals),
    logoUrl,
    gtScore:
      toNum(a.gt_score) !== null ? Number((toNum(a.gt_score) as number).toFixed(1)) : null,
    gtScoreDetails,
    holderCount: toNum(holdersRaw?.count),
    holderDistribution,
    mintAuthorityRevoked: parseAuthRevoked(a.mint_authority),
    freezeAuthorityRevoked: parseAuthRevoked(a.freeze_authority),
    devHoldingPercent: toNum(a.developer_holding_percentage),
    launchpadGraduated:
      typeof lpRaw?.completed === "boolean" ? lpRaw.completed : null,
    launchpadProgressPct: toNum(lpRaw?.graduation_percentage),
    categories: rawCategories,
  };
}

export async function fetchTokenInfo(
  mint: string
): Promise<TokenInfoParsed | null> {
  try {
    const json = await fetchCoinGeckoJson<GtSingleResponse>(
      `/onchain/networks/solana/tokens/${encodeURIComponent(mint)}/info`,
      { ttlMs: 300_000, staleMs: 900_000 }
    );
    return parseTokenInfoResource(mint, json.data);
  } catch {
    return null;
  }
}

export async function fetchTokensMulti(
  mints: string[]
): Promise<Map<string, MultiTokenHydrationItem>> {
  const uniqueMints = Array.from(new Set(mints.filter(Boolean))).slice(0, 30);
  const map = new Map<string, MultiTokenHydrationItem>();
  if (uniqueMints.length === 0) return map;

  const path = `/onchain/networks/solana/tokens/multi/${uniqueMints
    .map((m) => encodeURIComponent(m))
    .join(",")}?include=top_pools`;

  const json = await fetchCoinGeckoJson<GtListResponse>(path, {
    ttlMs: 120_000,
    staleMs: 600_000,
  });

  const includedPools = new Map<string, GtJsonApiResource>();
  for (const inc of json.included ?? []) {
    if (inc.type === "pool") includedPools.set(inc.id, inc);
  }

  for (const item of json.data ?? []) {
    const a = item.attributes ?? {};
    const address =
      typeof a.address === "string"
        ? a.address
        : item.id.replace(/^solana_/, "");
    const priceUsd = toPosNum(a.price_usd, 0);
    const topPoolsRel = item.relationships?.top_pools?.data;
    const firstPoolRef = Array.isArray(topPoolsRel) ? topPoolsRel[0] : topPoolsRel;
    const poolObj = firstPoolRef ? includedPools.get(firstPoolRef.id) : undefined;
    const topPoolAddress =
      typeof poolObj?.attributes?.address === "string"
        ? poolObj.attributes.address
        : firstPoolRef
          ? firstPoolRef.id.replace(/^solana_/, "")
          : null;

    const lpRaw = a.launchpad_details as
      | { graduation_percentage?: number | string | null; completed?: boolean | null }
      | undefined
      | null;

    const volObj = a.volume_usd as { h24?: string | number | null } | undefined;

    map.set(address, {
      mint: address,
      name: sanitizeOnchainText(a.name, address.slice(0, 6)),
      symbol: sanitizeOnchainText(a.symbol, "TOKEN"),
      decimals: toNum(a.decimals) ?? 6,
      logoUrl: cleanImageUrl(a.image_url),
      priceUsd,
      fdvUsd: toNum(a.fdv_usd),
      marketCapUsd: toNum(a.market_cap_usd),
      reserveUsd: toPosNum(a.total_reserve_in_usd, 0),
      volume24hUsd: toPosNum(volObj?.h24, 0),
      topPoolAddress,
      launchpadGraduated:
        typeof lpRaw?.completed === "boolean" ? lpRaw.completed : null,
      launchpadProgressPct: toNum(lpRaw?.graduation_percentage),
    });
  }

  return map;
}

export async function fetchSpotPricesUsd(
  coinIds: string[] = ["solana", "bitcoin", "ethereum"]
): Promise<Record<string, number>> {
  const idsParam = coinIds.join(",");
  const json = await fetchCoinGeckoJson<Record<string, { usd?: number }>>(
    `/simple/price?ids=${encodeURIComponent(idsParam)}&vs_currencies=usd`,
    { ttlMs: 120_000, staleMs: 600_000 }
  );
  const out: Record<string, number> = {};
  for (const id of coinIds) {
    const val = json?.[id]?.usd;
    if (typeof val === "number" && Number.isFinite(val) && val > 0) {
      out[id] = val;
    }
  }
  return out;
}

// ---------------------------------------------------------------------------
// Pool Normalization
// ---------------------------------------------------------------------------

interface NormalizedPool {
  mint: string;
  poolAddress: string;
  symbol: string;
  name: string;
  logoUrl: string | null;
  decimals: number;
  dexId: string;
  dexName: string;
  priceUsd: number;
  priceChange24h: number | null;
  fdvUsd: number | null;
  marketCapUsd: number | null;
  reserveUsd: number;
  reserveToFdvPct: number | null;
  volume24hUsd: number;
  uniqueTraders24h: number | null;
  buys24h: number;
  sells24h: number;
  poolAgeDays: number | null;
  launchpadGraduated: boolean | null;
  launchpadProgressPct: number | null;
  sourceBucket: "trending" | "new";
}

function parsePoolsList(
  resp: GtListResponse,
  sourceBucket: "trending" | "new"
): NormalizedPool[] {
  const includedMap = new Map<string, GtJsonApiResource>();
  for (const inc of resp.included ?? []) {
    includedMap.set(`${inc.type}:${inc.id}`, inc);
  }

  const out: NormalizedPool[] = [];

  for (const pool of resp.data ?? []) {
    const a = (pool.attributes ?? {}) as GtPoolAttributes;
    const poolAddress = a.address || pool.id.replace(/^solana_/, "");

    const baseRel = pool.relationships?.base_token?.data;
    const baseRef = Array.isArray(baseRel) ? baseRel[0] : baseRel;
    const tokenRes = baseRef
      ? includedMap.get(`token:${baseRef.id}`)
      : undefined;
    const tokenAttrs = tokenRes?.attributes ?? {};

    const dexRel = pool.relationships?.dex?.data;
    const dexRef = Array.isArray(dexRel) ? dexRel[0] : dexRel;
    const dexRes = dexRef ? includedMap.get(`dex:${dexRef.id}`) : undefined;
    const rawDexId = dexRef?.id ?? "unknown";
    const rawDexName =
      typeof dexRes?.attributes?.name === "string"
        ? dexRes.attributes.name
        : rawDexId;

    const mint =
      typeof tokenAttrs.address === "string"
        ? tokenAttrs.address
        : baseRef
          ? baseRef.id.replace(/^solana_/, "")
          : "";
    if (!mint) continue;

    const rawNamePair =
      sanitizeOnchainText((a.name ?? "").split("/")[0], "Unknown");
    const symbol = sanitizeOnchainText(tokenAttrs.symbol, rawNamePair);
    const name = sanitizeOnchainText(tokenAttrs.name, symbol);

    const priceUsd = toPosNum(a.base_token_price_usd, 0);
    const reserveUsd = toPosNum(a.reserve_in_usd, 0);
    const fdvUsd = toNum(a.fdv_usd);
    const marketCapUsd = toNum(a.market_cap_usd);
    const reserveToFdvPct =
      fdvUsd !== null && fdvUsd > 0
        ? Number(((reserveUsd / fdvUsd) * 100).toFixed(3))
        : null;

    const tx24 = a.transactions?.h24;
    const uniqueTraders24h =
      toNum(tx24?.unique_traders) ??
      (tx24?.buyers !== undefined && tx24?.sellers !== undefined
        ? Math.max(
            toPosNum(tx24?.buyers, 0),
            toPosNum(tx24?.sellers, 0)
          )
        : null);

    out.push({
      mint,
      poolAddress,
      symbol,
      name,
      logoUrl: cleanImageUrl(tokenAttrs.image_url),
      decimals: toNum(tokenAttrs.decimals) ?? 6,
      dexId: rawDexId,
      dexName: rawDexName,
      priceUsd,
      priceChange24h: toNum(a.price_change_percentage?.h24),
      fdvUsd,
      marketCapUsd,
      reserveUsd,
      reserveToFdvPct,
      volume24hUsd: toPosNum(a.volume_usd?.h24, 0),
      uniqueTraders24h,
      buys24h: toPosNum(tx24?.buys, 0),
      sells24h: toPosNum(tx24?.sells, 0),
      poolAgeDays: parseAgeDays(a.pool_created_at),
      launchpadGraduated: null,
      launchpadProgressPct: null,
      sourceBucket,
    });
  }

  return out;
}

async function fetchCuratedAnchorPools(): Promise<NormalizedPool[]> {
  try {
    const path = `/onchain/networks/solana/tokens/multi/${CURATED_ANCHOR_MINTS.join(
      ","
    )}?include=top_pools`;
    const resp = await fetchCoinGeckoJson<GtListResponse>(path, {
      ttlMs: 180_000,
      staleMs: 600_000,
    });

    const poolMap = new Map<string, GtJsonApiResource>();
    for (const inc of resp.included ?? []) {
      if (inc.type === "pool") poolMap.set(inc.id, inc);
    }

    const out: NormalizedPool[] = [];
    for (const tok of resp.data ?? []) {
      const ta = tok.attributes ?? {};
      const mint =
        typeof ta.address === "string"
          ? ta.address
          : tok.id.replace(/^solana_/, "");
      const rel = tok.relationships?.top_pools?.data;
      const firstPoolRef = Array.isArray(rel) ? rel[0] : rel;
      const poolRes = firstPoolRef ? poolMap.get(firstPoolRef.id) : undefined;
      const pa = (poolRes?.attributes ?? {}) as GtPoolAttributes;

      const dexRel = poolRes?.relationships?.dex?.data;
      const dexRef = Array.isArray(dexRel) ? dexRel[0] : dexRel;
      const dexId = dexRef?.id ?? "orca";
      const dexNorm = normalizeDexFamily(dexId);

      const reserveUsd =
        toPosNum(pa.reserve_in_usd, 0) ||
        toPosNum(ta.total_reserve_in_usd, 0);
      const fdvUsd = toNum(pa.fdv_usd) ?? toNum(ta.fdv_usd);
      const reserveToFdvPct =
        fdvUsd !== null && fdvUsd > 0
          ? Number(((reserveUsd / fdvUsd) * 100).toFixed(3))
          : null;

      const volObj = ta.volume_usd as { h24?: string | number | null } | undefined;
      const tx24 = pa.transactions?.h24;

      out.push({
        mint,
        poolAddress:
          pa.address ||
          (firstPoolRef ? firstPoolRef.id.replace(/^solana_/, "") : ""),
        symbol: sanitizeOnchainText(ta.symbol, "SOL"),
        name: sanitizeOnchainText(ta.name, "Solana Asset"),
        logoUrl: cleanImageUrl(ta.image_url),
        decimals: toNum(ta.decimals) ?? 6,
        dexId,
        dexName: dexNorm.name,
        priceUsd:
          toPosNum(pa.base_token_price_usd, 0) || toPosNum(ta.price_usd, 0),
        priceChange24h: toNum(pa.price_change_percentage?.h24),
        fdvUsd,
        marketCapUsd: toNum(pa.market_cap_usd) ?? toNum(ta.market_cap_usd),
        reserveUsd,
        reserveToFdvPct,
        volume24hUsd:
          toPosNum(pa.volume_usd?.h24, 0) || toPosNum(volObj?.h24, 0),
        uniqueTraders24h: toNum(tx24?.unique_traders),
        buys24h: toPosNum(tx24?.buys, 0),
        sells24h: toPosNum(tx24?.sells, 0),
        poolAgeDays: parseAgeDays(pa.pool_created_at) ?? 180,
        launchpadGraduated: null,
        launchpadProgressPct: null,
        sourceBucket: "trending",
      });
    }
    return out;
  } catch {
    return [];
  }
}

// ---------------------------------------------------------------------------
// 1. Market Weather (/global)
// ---------------------------------------------------------------------------

interface GlobalApiResponse {
  data?: {
    total_market_cap?: { usd?: number };
    market_cap_change_percentage_24h_usd?: number;
    market_cap_percentage?: { sol?: number };
    fear_and_greed_index?: { value?: number; sentiment?: string };
    updated_at?: number;
  };
}

async function fetchMarketWeather(
  activeSolanaPoolsSampled: number
): Promise<MarketWeather> {
  const json = await fetchCoinGeckoJson<GlobalApiResponse>("/global", {
    ttlMs: 120_000,
    staleMs: 600_000,
  });

  const d = json.data ?? {};
  const fgValue = toNum(d.fear_and_greed_index?.value);
  const fgSentiment =
    typeof d.fear_and_greed_index?.sentiment === "string"
      ? d.fear_and_greed_index.sentiment
      : "neutral";
  const updatedAt = d.updated_at
    ? new Date(d.updated_at * 1000).toISOString()
    : new Date().toISOString();

  return interpretMarketWeather({
    fearGreedValue: fgValue,
    fearGreedSentiment: fgSentiment,
    solDominancePct: toPosNum(d.market_cap_percentage?.sol, 0),
    totalMarketCapUsd: toPosNum(d.total_market_cap?.usd, 0),
    marketCapChange24hPct: toNum(d.market_cap_change_percentage_24h_usd) ?? 0,
    activeSolanaPoolsSampled,
    updatedAt,
  });
}

// ---------------------------------------------------------------------------
// 2. Biome Migration (/coins/categories)
// ---------------------------------------------------------------------------

interface CoinCategoryRaw {
  id: string;
  name: string;
  market_cap?: number | null;
  market_cap_change_24h?: number | null;
  volume_24h?: number | null;
  top_3_coins?: string[];
  top_3_coins_id?: string[];
  updated_at?: string;
}

async function fetchBiomeMigration(): Promise<BiomeMigrationData> {
  const categories = await fetchCoinGeckoJson<CoinCategoryRaw[]>(
    "/coins/categories",
    { ttlMs: 300_000, staleMs: 1_200_000, timeoutMs: 15_000 }
  );

  const byId = new Map<string, CoinCategoryRaw>();
  for (const c of categories ?? []) {
    if (c && typeof c.id === "string") byId.set(c.id, c);
  }

  const biomes: BiomeRecord[] = [];
  for (const def of CURATED_BIOMES) {
    const raw = byId.get(def.id);
    if (!raw || raw.market_cap === null || raw.market_cap === undefined) {
      continue;
    }
    const marketCapUsd = toPosNum(raw.market_cap, 0);
    if (marketCapUsd <= 0) continue;
    const volume24hUsd = toPosNum(raw.volume_24h, 0);
    const delta = toNum(raw.market_cap_change_24h) ?? 0;
    const velocityRatio =
      marketCapUsd > 0 ? Number((volume24hUsd / marketCapUsd).toFixed(4)) : 0;

    const logos = Array.isArray(raw.top_3_coins) ? raw.top_3_coins : [];
    const ids = Array.isArray(raw.top_3_coins_id) ? raw.top_3_coins_id : [];
    const topCoins = logos
      .map((url, idx) => ({
        logoUrl: cleanImageUrl(url) ?? "",
        name: ids[idx],
      }))
      .filter((x) => Boolean(x.logoUrl));

    biomes.push({
      id: def.id,
      name: def.displayName,
      ecologicalRole: def.ecologicalRole,
      marketCapUsd,
      marketCapChange24hPct: Number(delta.toFixed(2)),
      volume24hUsd,
      velocityRatio,
      topCoins,
    });
  }

  biomes.sort((a, b) => b.marketCapUsd - a.marketCapUsd);

  const byDelta = [...biomes].sort(
    (a, b) => b.marketCapChange24hPct - a.marketCapChange24hPct
  );
  const leaderBiome = byDelta[0] ?? null;
  const laggardBiome = byDelta[byDelta.length - 1] ?? null;

  const byVelocity = [...biomes].sort(
    (a, b) => b.velocityRatio - a.velocityRatio
  );
  const fastest = byVelocity[0];

  const headlineFinding = leaderBiome
    ? `${leaderBiome.name} leads 24h biome expansion (${
        leaderBiome.marketCapChange24hPct >= 0 ? "+" : ""
      }${leaderBiome.marketCapChange24hPct.toFixed(2)}%), while ${
        fastest ? fastest.name : leaderBiome.name
      } posts the highest capital turnover at ${
        fastest ? (fastest.velocityRatio * 100).toFixed(1) : "0"
      }% daily volume-to-market-cap.`
    : "Live CoinGecko Solana biome migration across eight active narrative habitats.";

  return {
    biomes,
    leaderBiome,
    laggardBiome,
    headlineFinding,
    updatedAt: new Date().toISOString(),
  };
}

// ---------------------------------------------------------------------------
// 3. Leviathan Census (Public Treasuries + 24/7 RWA Spreads)
// ---------------------------------------------------------------------------

interface PublicTreasuryListResponse {
  total_holdings?: number;
  total_value_usd?: number;
  market_cap_dominance?: number;
  companies?: {
    name: string;
    symbol: string;
    country: string;
    total_holdings: number;
    total_entry_value_usd: number;
    total_current_value_usd: number;
    percentage_of_total_supply: number;
  }[];
}

interface EntityListItem {
  id: string;
  name: string;
  symbol?: string;
  country?: string;
}

interface PublicTreasuryEntityDetailRaw {
  id?: string;
  name?: string;
  symbol?: string;
  country?: string;
  m_nav?: number | null;
  total_treasury_value_usd?: number | null;
  total_asset_value_per_share_usd?: number | null;
  holdings?: {
    coin_id: string;
    amount?: number | null;
    percentage_of_total_supply?: number | null;
    amount_per_share?: number | null;
    current_value_usd?: number | null;
    total_entry_value_usd?: number | null;
  }[];
}

interface HoldingChartRaw {
  holdings?: [number, number][];
  holding_value_in_usd?: [number, number][];
}

interface TransactionHistoryRaw {
  transactions?: {
    date?: string;
    source_url?: string | null;
    coin_id?: string;
    type?: string;
    holding_net_change?: number;
    transaction_value_usd?: number | null;
    holding_balance?: number;
  }[];
}

interface TrendingApiRaw {
  rwas?: {
    id: string;
    name: string;
    symbol: string;
    thumb?: string;
    data?: {
      benchmark_price?: number | null;
      spot_price?: number | null;
      price_change_percentage_24h?: number | null;
    };
  }[];
}

interface RwaMarketRaw {
  id: string;
  symbol: string;
  name: string;
  asset_type: string;
  image?: string;
  tokenized_market_data?: {
    current_price?: number | null;
    market_cap?: number | null;
    total_volume?: number | null;
  };
}

function normalizeLookupKey(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9]/g, "");
}

async function fetchEntitiesIndex(): Promise<EntityListItem[]> {
  try {
    return await fetchCoinGeckoJson<EntityListItem[]>(
      "/entities/list?per_page=250&page=1",
      { ttlMs: 1_800_000, staleMs: 3_600_000 }
    );
  } catch {
    return [];
  }
}

function matchEntityId(
  company: { name: string; symbol: string },
  entities: EntityListItem[]
): string {
  const symNorm = normalizeLookupKey(company.symbol);
  const symRoot = normalizeLookupKey(company.symbol.split(".")[0] ?? "");
  const nameNorm = normalizeLookupKey(company.name);

  for (const e of entities) {
    if (e.symbol && normalizeLookupKey(e.symbol) === symNorm) return e.id;
  }
  for (const e of entities) {
    if (e.name && normalizeLookupKey(e.name) === nameNorm) return e.id;
  }
  for (const e of entities) {
    const eSymRoot = e.symbol
      ? normalizeLookupKey(e.symbol.split(".")[0] ?? "")
      : "";
    if (symRoot && eSymRoot === symRoot) return e.id;
  }
  for (const e of entities) {
    const eName = normalizeLookupKey(e.name ?? "");
    if (eName && (eName.includes(nameNorm) || nameNorm.includes(eName))) {
      return e.id;
    }
  }
  // Fallback slugified ID
  return company.name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

export async function fetchRwaSpreads(): Promise<RwaSpreadRecord[]> {
  return getOrSetCache<RwaSpreadRecord[]>(
    "atlas:rwa-spreads",
    async () => {
      const [trending, stocks, commodities] = await Promise.all([
        fetchCoinGeckoJson<TrendingApiRaw>("/search/trending", {
          ttlMs: 180_000,
          staleMs: 600_000,
        }).catch(() => ({ rwas: [] })),
        fetchCoinGeckoJson<RwaMarketRaw[]>(
          "/rwas/markets?asset_type=stock&per_page=20",
          { ttlMs: 300_000, staleMs: 900_000 }
        ).catch(() => []),
        fetchCoinGeckoJson<RwaMarketRaw[]>(
          "/rwas/markets?asset_type=commodity&per_page=10",
          { ttlMs: 300_000, staleMs: 900_000 }
        ).catch(() => []),
      ]);

      const marketById = new Map<string, RwaMarketRaw>();
      for (const m of [...(commodities ?? []), ...(stocks ?? [])]) {
        if (m?.id) marketById.set(m.id.toLowerCase(), m);
      }

      const records: RwaSpreadRecord[] = [];
      const seen = new Set<string>();

      for (const r of trending.rwas ?? []) {
        if (!r?.id) continue;
        const idLower = r.id.toLowerCase();
        seen.add(idLower);
        const market = marketById.get(idLower);
        const bench = toNum(r.data?.benchmark_price);
        const spot =
          toNum(r.data?.spot_price) ??
          toNum(market?.tokenized_market_data?.current_price) ??
          0;
        if (spot <= 0) continue;

        const spreadPct =
          bench !== null && bench > 0
            ? Number((((spot - bench) / bench) * 100).toFixed(2))
            : null;

        records.push({
          id: r.id,
          symbol: (r.symbol || market?.symbol || r.id).toUpperCase(),
          name: r.name || market?.name || r.id,
          assetType: market?.asset_type ?? (idLower === "gold" ? "commodity" : "stock"),
          logoUrl: cleanImageUrl(market?.image) ?? cleanImageUrl(r.thumb),
          benchmarkPriceUsd: bench !== null ? Number(bench.toFixed(2)) : null,
          spotPriceUsd: Number(spot.toFixed(2)),
          spreadPct,
          tokenizedMarketCapUsd: toNum(market?.tokenized_market_data?.market_cap),
          volume24hUsd: toNum(market?.tokenized_market_data?.total_volume),
        });
      }

      // Append top tokenized stocks/commodities not already in trending
      for (const m of [...(commodities ?? []), ...(stocks ?? [])]) {
        if (records.length >= 12) break;
        const idLower = m.id.toLowerCase();
        if (seen.has(idLower)) continue;
        const spot = toNum(m.tokenized_market_data?.current_price) ?? 0;
        if (spot <= 0) continue;
        seen.add(idLower);
        records.push({
          id: m.id,
          symbol: m.symbol.toUpperCase(),
          name: m.name,
          assetType: m.asset_type,
          logoUrl: cleanImageUrl(m.image),
          benchmarkPriceUsd: null,
          spotPriceUsd: Number(spot.toFixed(2)),
          spreadPct: null,
          tokenizedMarketCapUsd: toNum(m.tokenized_market_data?.market_cap),
          volume24hUsd: toNum(m.tokenized_market_data?.total_volume),
        });
      }

      return records;
    },
    { ttlMs: 180_000, staleMs: 600_000 }
  );
}

export async function fetchLeviathanCensus(
  coin: LeviathanCoin = "solana"
): Promise<LeviathanCensusData> {
  return getOrSetCache<LeviathanCensusData>(
    `atlas:leviathans:${coin}`,
    async () => {
      const [treasuryResp, entitiesList, rwaSpreads] = await Promise.all([
        fetchCoinGeckoJson<PublicTreasuryListResponse>(
          `/companies/public_treasury/${coin}`,
          { ttlMs: 300_000, staleMs: 900_000 }
        ),
        fetchEntitiesIndex(),
        fetchRwaSpreads(),
      ]);

      const rawCompanies = treasuryResp.companies ?? [];
      const mapped = rawCompanies.map((c) => ({
        company: c,
        entityId: matchEntityId(c, entitiesList),
      }));

      // Hydrate top 6 entities with live /public_treasury/{entity_id} for live m_nav & holdingsPerShare
      const top6 = mapped.slice(0, 6);
      const hydratedDetails = await mapWithConcurrency(
        top6,
        3,
        async (item) => {
          try {
            return await fetchCoinGeckoJson<PublicTreasuryEntityDetailRaw>(
              `/public_treasury/${encodeURIComponent(item.entityId)}`,
              { ttlMs: 300_000, staleMs: 900_000 }
            );
          } catch {
            return null;
          }
        }
      );

      const entities: TreasuryEntitySummary[] = mapped.map((item, idx) => {
        const detail = idx < 6 ? hydratedDetails[idx] : null;
        const coinHolding = detail?.holdings?.find((h) => h.coin_id === coin);
        const entryRaw = toNum(item.company.total_entry_value_usd);
        const entryValueUsd =
          entryRaw !== null && entryRaw > 0
            ? entryRaw
            : coinHolding?.total_entry_value_usd &&
                coinHolding.total_entry_value_usd > 0
              ? coinHolding.total_entry_value_usd
              : null;

        return {
          entityId: detail?.id || item.entityId,
          name: item.company.name,
          symbol: item.company.symbol,
          country: item.company.country,
          totalHoldings: toPosNum(item.company.total_holdings, 0),
          totalValueUsd: toPosNum(item.company.total_current_value_usd, 0),
          entryValueUsd,
          pctOfSupply: Number(
            toPosNum(item.company.percentage_of_total_supply, 0).toFixed(3)
          ),
          mNav: toNum(detail?.m_nav),
          holdingsPerShare: toNum(coinHolding?.amount_per_share),
          holdingChart: [],
          recentFilings: [],
        };
      });

      const coinSymbol =
        coin === "solana" ? "SOL" : coin === "bitcoin" ? "BTC" : "ETH";
      const totalHoldings = toPosNum(treasuryResp.total_holdings, 0);
      const totalValueUsd = toPosNum(treasuryResp.total_value_usd, 0);
      const pctOfSupply = Number(
        toPosNum(treasuryResp.market_cap_dominance, 0).toFixed(2)
      );

      const mnavEntities = entities.filter((e) => e.mNav !== null);
      const deepestDiscount = [...mnavEntities].sort(
        (a, b) => (a.mNav ?? 99) - (b.mNav ?? 99)
      )[0];

      const holdingsLabel =
        totalHoldings >= 1_000_000
          ? `${(totalHoldings / 1_000_000).toFixed(2)}M ${coinSymbol}`
          : `${totalHoldings.toLocaleString("en-US", {
              maximumFractionDigits: 0,
            })} ${coinSymbol}`;

      const valueLabel =
        totalValueUsd >= 1_000_000_000
          ? `$${(totalValueUsd / 1_000_000_000).toFixed(2)}B`
          : `$${(totalValueUsd / 1_000_000).toFixed(1)}M`;

      const discountNote =
        deepestDiscount && deepestDiscount.mNav !== null
          ? ` ${deepestDiscount.name} (${deepestDiscount.symbol}) trades at ${deepestDiscount.mNav.toFixed(
              2
            )}x mNAV.`
          : "";

      const headlineFinding = `${entities.length} public companies collectively hold ${holdingsLabel} (${valueLabel}, ${pctOfSupply}% of supply).${discountNote}`;

      return {
        coin,
        totalCompanies: entities.length,
        totalHoldings,
        totalValueUsd,
        pctOfSupply,
        entities,
        rwaSpreads,
        headlineFinding,
        updatedAt: new Date().toISOString(),
      };
    },
    { ttlMs: 240_000, staleMs: 900_000 }
  );
}

export interface TreasuryEntityDetailResponse {
  entityId: string;
  coin: LeviathanCoin;
  name: string;
  symbol: string;
  country: string;
  mNav: number | null;
  holdingsPerShare: number | null;
  totalHoldings: number;
  totalValueUsd: number;
  holdingChart: TreasuryHoldingPoint[];
  recentFilings: TreasuryFiling[];
  updatedAt: string;
  sourceEndpoints: string[];
}

export async function fetchTreasuryEntityDetail(
  entityId: string,
  coin: LeviathanCoin = "solana"
): Promise<TreasuryEntityDetailResponse> {
  const safeId = entityId.trim();
  return getOrSetCache<TreasuryEntityDetailResponse>(
    `atlas:treasury-detail:${safeId}:${coin}`,
    async () => {
      const detailPath = `/public_treasury/${encodeURIComponent(safeId)}`;
      const chartPath = `/public_treasury/${encodeURIComponent(
        safeId
      )}/${coin}/holding_chart?days=365`;
      const txPath = `/public_treasury/${encodeURIComponent(
        safeId
      )}/transaction_history`;

      const [detail, chartRaw, txRaw, spotPrices] = await Promise.all([
        fetchCoinGeckoJson<PublicTreasuryEntityDetailRaw>(detailPath, {
          ttlMs: 300_000,
          staleMs: 900_000,
        }).catch(() => null),
        fetchCoinGeckoJson<HoldingChartRaw>(chartPath, {
          ttlMs: 300_000,
          staleMs: 900_000,
        }).catch(() => ({ holdings: [], holding_value_in_usd: [] })),
        fetchCoinGeckoJson<TransactionHistoryRaw>(txPath, {
          ttlMs: 300_000,
          staleMs: 900_000,
        }).catch(() => ({ transactions: [] })),
        fetchSpotPricesUsd([coin]).catch(
          () => ({} as Record<string, number>)
        ),
      ]);

      const livePrice = spotPrices[coin] ?? 0;
      const holdingsPairs = chartRaw.holdings ?? [];
      const valueMap = new Map<number, number>();
      for (const [ts, usd] of chartRaw.holding_value_in_usd ?? []) {
        valueMap.set(ts, usd);
      }

      const holdingChart: TreasuryHoldingPoint[] = holdingsPairs.map(
        ([ts, amount]) => {
          const rawUsd = valueMap.get(ts) ?? 0;
          // Fix verified Demo gotcha: trailing holding_value_in_usd can be 0.0 on recent filings
          const fixedUsd =
            rawUsd > 0
              ? rawUsd
              : amount > 0 && livePrice > 0
                ? Number((amount * livePrice).toFixed(2))
                : 0;
          return {
            ts,
            holdings: Number(amount),
            valueUsd: Number(fixedUsd),
          };
        }
      );

      const allTxs = txRaw.transactions ?? [];
      const coinTxs = allTxs.filter((t) => t.coin_id === coin);
      const selectedTxs = coinTxs.length > 0 ? coinTxs : allTxs;

      const recentFilings: TreasuryFiling[] = selectedTxs
        .slice(0, 12)
        .map((t) => {
          const rawVal = toNum(t.transaction_value_usd);
          return {
            date: t.date ?? "",
            type: t.type ?? "buy",
            amount: toNum(t.holding_net_change) ?? 0,
            // Gotcha: transaction_value_usd can be 0.0 when disclosures report coin count only
            valueUsd: rawVal !== null && rawVal > 0 ? rawVal : null,
            sourceUrl:
              typeof t.source_url === "string" && t.source_url.startsWith("http")
                ? t.source_url
                : null,
          };
        });

      const coinHolding = detail?.holdings?.find((h) => h.coin_id === coin);

      return {
        entityId: detail?.id || safeId,
        coin,
        name: detail?.name || safeId,
        symbol: detail?.symbol || "",
        country: detail?.country || "",
        mNav: toNum(detail?.m_nav),
        holdingsPerShare: toNum(coinHolding?.amount_per_share),
        totalHoldings: toPosNum(coinHolding?.amount, 0),
        totalValueUsd: toPosNum(
          coinHolding?.current_value_usd ?? detail?.total_treasury_value_usd,
          0
        ),
        holdingChart,
        recentFilings,
        updatedAt: new Date().toISOString(),
        sourceEndpoints: [detailPath, chartPath, txPath],
      };
    },
    { ttlMs: 300_000, staleMs: 900_000 }
  );
}

// ---------------------------------------------------------------------------
// 4. Master Atlas Snapshot (/api/atlas/snapshot)
// ---------------------------------------------------------------------------

function buildDexHabitats(pools: NormalizedPool[]): DexHabitatCensusData {
  const buckets = new Map<
    string,
    {
      dexId: string;
      dexName: string;
      reserves: number[];
      totalReserveUsd: number;
      totalVolume24hUsd: number;
      traders: number[];
    }
  >();

  // Always seed the 4 flagship Solana DEX habitats
  for (const seed of [
    { id: "pumpswap", name: "PumpSwap" },
    { id: "meteora", name: "Meteora" },
    { id: "raydium", name: "Raydium" },
    { id: "orca", name: "Orca" },
  ]) {
    buckets.set(seed.id, {
      dexId: seed.id,
      dexName: seed.name,
      reserves: [],
      totalReserveUsd: 0,
      totalVolume24hUsd: 0,
      traders: [],
    });
  }

  for (const p of pools) {
    const norm = normalizeDexFamily(p.dexId, p.dexName);
    const existing = buckets.get(norm.id);
    if (!existing) continue;
    existing.reserves.push(p.reserveUsd);
    existing.totalReserveUsd += p.reserveUsd;
    existing.totalVolume24hUsd += p.volume24hUsd;
    if (p.uniqueTraders24h !== null) {
      existing.traders.push(p.uniqueTraders24h);
    }
  }

  const grandVol = Array.from(buckets.values()).reduce(
    (sum, b) => sum + b.totalVolume24hUsd,
    0
  );

  const habitats: DexHabitatRecord[] = Array.from(buckets.values())
    .map((b) => ({
      dexId: b.dexId,
      dexName: b.dexName,
      poolCount: b.reserves.length,
      totalReserveUsd: Number(b.totalReserveUsd.toFixed(2)),
      totalVolume24hUsd: Number(b.totalVolume24hUsd.toFixed(2)),
      medianReserveUsd: Number(median(b.reserves).toFixed(2)),
      avgUniqueTraders24h:
        b.traders.length > 0
          ? Math.round(
              b.traders.reduce((s, n) => s + n, 0) / b.traders.length
            )
          : 0,
      marketShareVolPct:
        grandVol > 0
          ? Number(((b.totalVolume24hUsd / grandVol) * 100).toFixed(1))
          : 0,
    }))
    .sort((a, b) => b.totalVolume24hUsd - a.totalVolume24hUsd);

  const leader = habitats[0];
  const deepest = [...habitats].sort(
    (a, b) => b.medianReserveUsd - a.medianReserveUsd
  )[0];

  const deepestMedian = deepest?.medianReserveUsd ?? 0;
  const deepestDepthLabel =
    deepestMedian >= 1_000_000_000
      ? `$${(deepestMedian / 1_000_000_000).toFixed(2)}B`
      : deepestMedian >= 1_000_000
        ? `$${(deepestMedian / 1_000_000).toFixed(2)}M`
        : deepestMedian >= 1_000
          ? `$${Math.round(deepestMedian / 1_000).toLocaleString("en-US")}K`
          : `$${Math.round(deepestMedian).toLocaleString("en-US")}`;

  const headlineFinding = leader
    ? `${leader.dexName} captures ${leader.marketShareVolPct.toFixed(
        1
      )}% of sampled Solana DEX volume across ${leader.poolCount} pools, while ${
        deepest ? deepest.dexName : leader.dexName
      } leads median pool depth at ${deepestDepthLabel}.`
    : "Four core Solana DEX habitats compared across sampled live pools.";

  return {
    habitats,
    headlineFinding,
    updatedAt: new Date().toISOString(),
  };
}

function buildSpecimenFromPool(
  pool: NormalizedPool,
  plateIndex: number,
  info: TokenInfoParsed | null,
  rwaMatch?: RwaSpreadRecord
): SpecimenRecord {
  const isRwa =
    Boolean(rwaMatch) ||
    detectRwaToken({
      mint: pool.mint,
      symbol: info?.symbol ?? pool.symbol,
      name: info?.name ?? pool.name,
      categories: info?.categories,
    });

  const classification = classifySpecimen({
    mint: pool.mint,
    symbol: info?.symbol ?? pool.symbol,
    name: info?.name ?? pool.name,
    isRwa,
    reserveUsd: pool.reserveUsd,
    fdvUsd: pool.fdvUsd,
    reserveToFdvPct: pool.reserveToFdvPct,
    volume24hUsd: pool.volume24hUsd,
    uniqueTraders24h: pool.uniqueTraders24h,
    poolAgeDays: pool.poolAgeDays,
    gtScore: info?.gtScore ?? null,
    holderDistribution: info?.holderDistribution ?? null,
    anomalousTradeSharePct: null,
    mintAuthorityRevoked: info?.mintAuthorityRevoked ?? null,
    freezeAuthorityRevoked: info?.freezeAuthorityRevoked ?? null,
    launchpadGraduated: info?.launchpadGraduated ?? pool.launchpadGraduated,
    launchpadProgressPct:
      info?.launchpadProgressPct ?? pool.launchpadProgressPct,
  });

  const symbol = info?.symbol ?? pool.symbol;
  const name = info?.name ?? pool.name;
  const plateNumber = `PLATE IV.${String(plateIndex + 1).padStart(2, "0")}`;

  const fieldNote = buildFieldNote({
    symbol,
    species: classification.species,
    dexName: normalizeDexFamily(pool.dexId, pool.dexName).name,
    reserveUsd: pool.reserveUsd,
    fdvUsd: pool.fdvUsd,
    reserveToFdvPct: pool.reserveToFdvPct,
    volume24hUsd: pool.volume24hUsd,
    uniqueTraders24h: pool.uniqueTraders24h,
    gtScore: info?.gtScore ?? null,
    holderDistribution: info?.holderDistribution ?? null,
    rwaSpreadPct: rwaMatch?.spreadPct ?? null,
  });

  const evidence = buildSpecimenEvidence({
    mint: pool.mint,
    poolAddress: pool.poolAddress,
    reserveUsd: pool.reserveUsd,
    fdvUsd: pool.fdvUsd,
    reserveToFdvPct: pool.reserveToFdvPct,
    volume24hUsd: pool.volume24hUsd,
    uniqueTraders24h: pool.uniqueTraders24h,
    gtScore: info?.gtScore ?? null,
    gtScoreDetails: info?.gtScoreDetails ?? null,
    holderDistribution: info?.holderDistribution ?? null,
    anomalousTradeCount: null,
    anomalousTradeSharePct: null,
    rwaBenchmarkPriceUsd: rwaMatch?.benchmarkPriceUsd ?? null,
    rwaSpreadPct: rwaMatch?.spreadPct ?? null,
  });

  return {
    plateNumber,
    mint: pool.mint,
    symbol,
    name,
    logoUrl: info?.logoUrl ?? pool.logoUrl,
    poolAddress: pool.poolAddress,
    dexId: pool.dexId,
    dexName: normalizeDexFamily(pool.dexId, pool.dexName).name,
    species: classification.species,
    speciesReason: classification.reason,
    priceUsd: pool.priceUsd,
    priceChange24h: pool.priceChange24h,
    fdvUsd: pool.fdvUsd,
    marketCapUsd: pool.marketCapUsd,
    reserveUsd: pool.reserveUsd,
    reserveToFdvPct: pool.reserveToFdvPct,
    volume24hUsd: pool.volume24hUsd,
    uniqueTraders24h: pool.uniqueTraders24h,
    buys24h: pool.buys24h,
    sells24h: pool.sells24h,
    poolAgeDays: pool.poolAgeDays,
    gtScore: info?.gtScore ?? null,
    gtScoreDetails: info?.gtScoreDetails ?? null,
    holderCount: info?.holderCount ?? null,
    holderDistribution: info?.holderDistribution ?? null,
    mintAuthorityRevoked: info?.mintAuthorityRevoked ?? null,
    freezeAuthorityRevoked: info?.freezeAuthorityRevoked ?? null,
    devHoldingPercent: info?.devHoldingPercent ?? null,
    launchpadGraduated: info?.launchpadGraduated ?? pool.launchpadGraduated,
    launchpadProgressPct:
      info?.launchpadProgressPct ?? pool.launchpadProgressPct,
    anomalousTradeCount: null,
    anomalousTradeSharePct: null,
    isRwa,
    rwaBenchmarkPriceUsd: rwaMatch?.benchmarkPriceUsd ?? null,
    rwaSpreadPct: rwaMatch?.spreadPct ?? null,
    sparkline: [],
    fieldNote,
    evidence,
  };
}

function matchPoolToRwaSpread(
  pool: NormalizedPool,
  rwaSpreads: RwaSpreadRecord[]
): RwaSpreadRecord | undefined {
  const sym = pool.symbol.toLowerCase();
  const name = pool.name.toLowerCase();
  return rwaSpreads.find((r) => {
    const rId = r.id.toLowerCase();
    const rSym = r.symbol.toLowerCase();
    if (sym === "gldx" && rId === "gold") return true;
    if (sym === "nvdax" && rId === "nvidia") return true;
    if (sym === "spcxx" && rId === "spacex") return true;
    if (sym === "mstrx" && rId === "strategy") return true;
    if (sym === "aaplx" && rId === "apple") return true;
    if (sym === "tslax" && rId === "tesla") return true;
    return name.includes(rId) || sym === `${rSym}x`;
  });
}

export async function fetchAtlasSnapshot(): Promise<AtlasSnapshotResponse> {
  return getOrSetCache<AtlasSnapshotResponse>(
    "atlas:snapshot:v1",
    async () => {
      const [
        trendingP1,
        trendingP2,
        newPoolsResp,
        anchorPools,
        biomes,
        leviathans,
      ] = await Promise.all([
        fetchCoinGeckoJson<GtListResponse>(
          "/onchain/networks/solana/trending_pools?include=base_token,quote_token,dex&page=1",
          { ttlMs: 90_000, staleMs: 450_000 }
        ),
        fetchCoinGeckoJson<GtListResponse>(
          "/onchain/networks/solana/trending_pools?include=base_token,quote_token,dex&page=2",
          { ttlMs: 90_000, staleMs: 450_000 }
        ).catch(() => ({ data: [], included: [] })),
        fetchCoinGeckoJson<GtListResponse>(
          "/onchain/networks/solana/new_pools?include=base_token,quote_token,dex&page=1",
          { ttlMs: 90_000, staleMs: 450_000 }
        ),
        fetchCuratedAnchorPools(),
        fetchBiomeMigration(),
        fetchLeviathanCensus("solana"),
      ]);

      // Deduplicate pools by poolAddress while preserving trending > new > anchors richness
      const rawPoolList = [
        ...parsePoolsList(trendingP1, "trending"),
        ...parsePoolsList(trendingP2, "trending"),
        ...parsePoolsList(newPoolsResp, "new"),
        ...anchorPools,
      ];

      const dedupByMint = new Map<string, NormalizedPool>();
      for (const p of rawPoolList) {
        const prev = dedupByMint.get(p.mint);
        if (!prev || p.reserveUsd > prev.reserveUsd) {
          dedupByMint.set(p.mint, p);
        }
      }

      const uniquePools = Array.from(dedupByMint.values());
      const weather = await fetchMarketWeather(uniquePools.length);
      const dexHabitats = buildDexHabitats(rawPoolList);

      // Select diverse featured candidates (spanning RWA anchors + top trending + fresh sprouts)
      // and hydrate top 6 with /tokens/{mint}/info so gallery plates carry live GT Score & holder data
      const featuredCandidates: NormalizedPool[] = [];
      const pickedMints = new Set<string>();
      const pick = (pool: NormalizedPool | undefined) => {
        if (!pool || pickedMints.has(pool.mint)) return;
        pickedMints.add(pool.mint);
        featuredCandidates.push(pool);
      };

      // Prioritize curated RWA + Oak anchors first
      for (const ap of anchorPools) pick(ap);
      // Add top trending pools by 24h volume
      const sortedTrending = uniquePools
        .filter((p) => p.sourceBucket === "trending")
        .sort((a, b) => b.volume24hUsd - a.volume24hUsd);
      for (const tp of sortedTrending.slice(0, 8)) pick(tp);
      // Add notable fresh pools
      const sortedNew = uniquePools
        .filter((p) => p.sourceBucket === "new")
        .sort((a, b) => b.reserveUsd - a.reserveUsd);
      for (const np of sortedNew.slice(0, 4)) pick(np);

      const infoHydrateTargets = featuredCandidates.slice(0, 6);
      const infoResults = await mapWithConcurrency(
        infoHydrateTargets,
        3,
        async (p) => fetchTokenInfo(p.mint)
      );
      const infoByMint = new Map<string, TokenInfoParsed>();
      infoHydrateTargets.forEach((p, idx) => {
        const res = infoResults[idx];
        if (res) infoByMint.set(p.mint, res);
      });

      // Build Canopy Scatter Points across all unique pools with valid FDV & reserve
      const speciesBreakdown = createEmptySpeciesCounts();
      const points: CanopyScatterPoint[] = [];
      const ratios: number[] = [];
      const ages: number[] = [];
      let paperCanopyCount = 0;
      let highConcentrationCount = 0;
      let concentrationSampled = 0;

      for (const pool of uniquePools) {
        const info = infoByMint.get(pool.mint) ?? null;
        const rwaMatch = matchPoolToRwaSpread(pool, leviathans.rwaSpreads);
        const isRwa =
          Boolean(rwaMatch) ||
          detectRwaToken({
            mint: pool.mint,
            symbol: info?.symbol ?? pool.symbol,
            name: info?.name ?? pool.name,
            categories: info?.categories,
          });

        const cls = classifySpecimen({
          mint: pool.mint,
          symbol: info?.symbol ?? pool.symbol,
          name: info?.name ?? pool.name,
          isRwa,
          reserveUsd: pool.reserveUsd,
          fdvUsd: pool.fdvUsd,
          reserveToFdvPct: pool.reserveToFdvPct,
          volume24hUsd: pool.volume24hUsd,
          uniqueTraders24h: pool.uniqueTraders24h,
          poolAgeDays: pool.poolAgeDays,
          gtScore: info?.gtScore ?? null,
          holderDistribution: info?.holderDistribution ?? null,
          anomalousTradeSharePct: null,
          mintAuthorityRevoked: info?.mintAuthorityRevoked ?? null,
          freezeAuthorityRevoked: info?.freezeAuthorityRevoked ?? null,
          launchpadGraduated: info?.launchpadGraduated ?? null,
          launchpadProgressPct: info?.launchpadProgressPct ?? null,
        });

        speciesBreakdown[cls.species] += 1;

        const isPaperCanopy =
          !CANONICAL_ANCHOR_MINTS.has(pool.mint) &&
          !isRwa &&
          pool.reserveToFdvPct !== null &&
          pool.reserveToFdvPct < 2.0 &&
          pool.fdvUsd !== null &&
          pool.fdvUsd >= 100_000;

        if (isPaperCanopy) paperCanopyCount += 1;
        if (pool.reserveToFdvPct !== null && pool.reserveToFdvPct <= 250) {
          ratios.push(pool.reserveToFdvPct);
        }
        if (pool.poolAgeDays !== null) {
          ages.push(pool.poolAgeDays);
        }
        if (info?.holderDistribution) {
          concentrationSampled += 1;
          if (info.holderDistribution.top10 >= 50) {
            highConcentrationCount += 1;
          }
        }

        if (pool.fdvUsd !== null && pool.fdvUsd > 0 && pool.reserveUsd > 0) {
          points.push({
            mint: pool.mint,
            poolAddress: pool.poolAddress,
            symbol: info?.symbol ?? pool.symbol,
            name: info?.name ?? pool.name,
            species: cls.species,
            dexId: pool.dexId,
            dexName: normalizeDexFamily(pool.dexId, pool.dexName).name,
            fdvUsd: pool.fdvUsd,
            reserveUsd: pool.reserveUsd,
            reserveToFdvPct: pool.reserveToFdvPct ?? 0,
            volume24hUsd: pool.volume24hUsd,
            priceChange24h: pool.priceChange24h,
            uniqueTraders24h: pool.uniqueTraders24h,
            poolAgeDays: pool.poolAgeDays,
            top10HolderPct: info?.holderDistribution?.top10 ?? null,
            gtScore: info?.gtScore ?? null,
            isPaperCanopy,
            sourceBucket: pool.sourceBucket,
          });
        }
      }

      const totalPoolsAnalyzed = uniquePools.length;
      const paperCanopySharePct =
        totalPoolsAnalyzed > 0
          ? Number(((paperCanopyCount / totalPoolsAnalyzed) * 100).toFixed(1))
          : 0;
      const highConcentrationSharePct =
        concentrationSampled > 0
          ? Number(
              ((highConcentrationCount / concentrationSampled) * 100).toFixed(1)
            )
          : 0;
      const medianReserveToFdvPct = Number(median(ratios).toFixed(2));
      const medianPoolAgeDays = Number(median(ages).toFixed(1));

      const canopyHeadline = `${paperCanopySharePct.toFixed(
        1
      )}% of ${totalPoolsAnalyzed} sampled Solana pools (${paperCanopyCount} non-anchor pools) sit inside the Paper Canopy zone (<2% Reserve/FDV, excluding canonical anchors & RWAs), with a median reserve backing of ${medianReserveToFdvPct.toFixed(
        2
      )}% and median pool age of ${medianPoolAgeDays.toFixed(1)} days.`;

      const canopy: CanopyCensusSummary = {
        totalPoolsAnalyzed,
        medianReserveToFdvPct,
        paperCanopyCount,
        paperCanopySharePct,
        highConcentrationCount,
        highConcentrationSharePct,
        medianPoolAgeDays,
        speciesBreakdown,
        headlineFinding: canopyHeadline,
        points,
        updatedAt: new Date().toISOString(),
      };

      // Assemble diverse 12-specimen featured gallery ensuring representation across species
      const allCandidateSpecimens = featuredCandidates.map((p, idx) =>
        buildSpecimenFromPool(
          p,
          idx,
          infoByMint.get(p.mint) ?? null,
          matchPoolToRwaSpread(p, leviathans.rwaSpreads)
        )
      );

      // Sort by species diversity first so the atlas grid showcases all active species
      const diverseFeatured: SpecimenRecord[] = [];
      const usedMints = new Set<string>();
      for (const sp of SPECIES_ORDER) {
        const matches = allCandidateSpecimens
          .filter((s) => s.species === sp && !usedMints.has(s.mint))
          .slice(0, 2);
        for (const m of matches) {
          usedMints.add(m.mint);
          diverseFeatured.push(m);
        }
      }
      for (const s of allCandidateSpecimens) {
        if (diverseFeatured.length >= 12) break;
        if (usedMints.has(s.mint)) continue;
        usedMints.add(s.mint);
        diverseFeatured.push(s);
      }

      // Re-index plate numbers cleanly
      const featuredSpecimens = diverseFeatured.map((s, idx) => ({
        ...s,
        plateNumber: `PLATE IV.${String(idx + 1).padStart(2, "0")}`,
      }));

      return {
        weather,
        canopy,
        biomes,
        leviathans,
        dexHabitats,
        featuredSpecimens,
        meta: {
          tier: getApiTier(),
          fetchedAt: new Date().toISOString(),
          sourceEndpoints: [
            "/global",
            "/onchain/networks/solana/trending_pools",
            "/onchain/networks/solana/new_pools",
            "/onchain/networks/solana/tokens/multi/{mints}",
            "/onchain/networks/solana/tokens/{mint}/info",
            "/coins/categories",
            "/companies/public_treasury/solana",
            "/entities/list",
            "/public_treasury/{entity_id}",
            "/search/trending",
            "/rwas/markets",
          ],
        },
      };
    },
    { ttlMs: 90_000, staleMs: 600_000 }
  );
}

// ---------------------------------------------------------------------------
// 5. Specimen Deep Plate (/api/atlas/specimen/[mint])
// ---------------------------------------------------------------------------

interface PoolTradesResponse {
  data?: {
    attributes?: {
      is_anomalous?: boolean;
      tx_from_address?: string;
      volume_in_usd?: string | number;
    };
  }[];
}

interface PoolOhlcvResponse {
  data?: {
    attributes?: {
      ohlcv_list?: [number, number, number, number, number, number][];
    };
  };
}

export async function fetchSpecimenDetail(
  mint: string
): Promise<SpecimenDetailResponse> {
  const cleanMint = mint.trim();
  if (!isBase58SolanaAddress(cleanMint)) {
    throw new Error("Invalid Solana mint address");
  }

  return getOrSetCache<SpecimenDetailResponse>(
    `atlas:specimen:${cleanMint}`,
    async () => {
      const tokenPath = `/onchain/networks/solana/tokens/${encodeURIComponent(
        cleanMint
      )}?include=top_pools`;
      const infoPath = `/onchain/networks/solana/tokens/${encodeURIComponent(
        cleanMint
      )}/info`;

      const [tokenResp, info, rwaSpreads] = await Promise.all([
        fetchCoinGeckoJson<GtSingleResponse>(tokenPath, {
          ttlMs: 90_000,
          staleMs: 600_000,
        }),
        fetchTokenInfo(cleanMint),
        fetchRwaSpreads().catch(() => []),
      ]);

      const ta = tokenResp.data?.attributes ?? {};
      const includedPools = (tokenResp.included ?? []).filter(
        (i) => i.type === "pool"
      );
      const topPool = includedPools[0];
      const pa = (topPool?.attributes ?? {}) as GtPoolAttributes;

      const poolAddress =
        pa.address || (topPool ? topPool.id.replace(/^solana_/, "") : "");
      const dexRel = topPool?.relationships?.dex?.data;
      const dexRef = Array.isArray(dexRel) ? dexRel[0] : dexRel;
      const dexId = dexRef?.id ?? "solana";
      const dexNorm = normalizeDexFamily(dexId);

      const priceUsd =
        toPosNum(pa.base_token_price_usd, 0) || toPosNum(ta.price_usd, 0);
      const reserveUsd =
        toPosNum(pa.reserve_in_usd, 0) ||
        toPosNum(ta.total_reserve_in_usd, 0);
      const fdvUsd = toNum(pa.fdv_usd) ?? toNum(ta.fdv_usd);
      const marketCapUsd =
        toNum(pa.market_cap_usd) ?? toNum(ta.market_cap_usd);
      const reserveToFdvPct =
        fdvUsd !== null && fdvUsd > 0
          ? Number(((reserveUsd / fdvUsd) * 100).toFixed(3))
          : null;

      const volObj = ta.volume_usd as { h24?: string | number | null } | undefined;
      const volume24hUsd =
        toPosNum(pa.volume_usd?.h24, 0) || toPosNum(volObj?.h24, 0);
      const tx24 = pa.transactions?.h24;
      const decimals = info?.decimals ?? toNum(ta.decimals) ?? 6;

      const tradesPath = poolAddress
        ? `/onchain/networks/solana/pools/${encodeURIComponent(poolAddress)}/trades`
        : null;
      const ohlcvPath = poolAddress
        ? `/onchain/networks/solana/pools/${encodeURIComponent(
            poolAddress
          )}/ohlcv/day?limit=183`
        : null;

      // Parallel deep fetches: trades tape + 6-month daily OHLCV + live Jupiter $1,000 exit quote
      const [tradesResp, ohlcvResp, exitCheck] = await Promise.all([
        tradesPath
          ? fetchCoinGeckoJson<PoolTradesResponse>(tradesPath, {
              ttlMs: 120_000,
              staleMs: 600_000,
            }).catch(() => ({ data: [] }))
          : Promise.resolve({ data: [] }),
        ohlcvPath
          ? fetchCoinGeckoJson<PoolOhlcvResponse>(ohlcvPath, {
              ttlMs: 300_000,
              staleMs: 900_000,
            }).catch(() => ({ data: { attributes: { ohlcv_list: [] } } }))
          : Promise.resolve({ data: { attributes: { ohlcv_list: [] } } }),
        getRealizableExitQuote({
          mint: cleanMint,
          priceUsd,
          decimals,
          testUsd: 1000,
        }),
      ]);

      const trades = tradesResp.data ?? [];
      const anomalousTradeCount =
        trades.length > 0
          ? trades.filter((t) => Boolean(t.attributes?.is_anomalous)).length
          : null;
      const anomalousTradeSharePct =
        anomalousTradeCount !== null && trades.length > 0
          ? Number(((anomalousTradeCount / trades.length) * 100).toFixed(1))
          : null;

      const rawOhlcv = ohlcvResp.data?.attributes?.ohlcv_list ?? [];
      const sparkline: SpecimenSparklinePoint[] = [...rawOhlcv]
        .reverse()
        .map((row) => ({
          ts: row[0] * 1000,
          price: Number(row[4]),
        }))
        .filter((p) => Number.isFinite(p.price) && p.price > 0);

      const symbol = sanitizeOnchainText(
        info?.symbol ?? ta.symbol,
        cleanMint.slice(0, 6)
      );
      const name = sanitizeOnchainText(info?.name ?? ta.name, symbol);

      const rwaMatch = matchPoolToRwaSpread(
        {
          mint: cleanMint,
          poolAddress,
          symbol,
          name,
          logoUrl: null,
          decimals,
          dexId,
          dexName: dexNorm.name,
          priceUsd,
          priceChange24h: null,
          fdvUsd,
          marketCapUsd,
          reserveUsd,
          reserveToFdvPct,
          volume24hUsd,
          uniqueTraders24h: null,
          buys24h: 0,
          sells24h: 0,
          poolAgeDays: null,
          launchpadGraduated: null,
          launchpadProgressPct: null,
          sourceBucket: "trending",
        },
        rwaSpreads
      );

      const isRwa =
        Boolean(rwaMatch) ||
        detectRwaToken({
          mint: cleanMint,
          symbol,
          name,
          categories: info?.categories,
        });

      const poolAgeDays = parseAgeDays(pa.pool_created_at);
      const uniqueTraders24h =
        toNum(tx24?.unique_traders) ??
        (trades.length > 0
          ? new Set(
              trades
                .map((t) => t.attributes?.tx_from_address)
                .filter((x): x is string => Boolean(x))
            ).size
          : null);

      const cls = classifySpecimen({
        mint: cleanMint,
        symbol,
        name,
        isRwa,
        reserveUsd,
        fdvUsd,
        reserveToFdvPct,
        volume24hUsd,
        uniqueTraders24h,
        poolAgeDays,
        gtScore: info?.gtScore ?? null,
        holderDistribution: info?.holderDistribution ?? null,
        anomalousTradeSharePct,
        mintAuthorityRevoked: info?.mintAuthorityRevoked ?? null,
        freezeAuthorityRevoked: info?.freezeAuthorityRevoked ?? null,
        launchpadGraduated: info?.launchpadGraduated ?? null,
        launchpadProgressPct: info?.launchpadProgressPct ?? null,
      });

      const fieldNote = buildFieldNote({
        symbol,
        species: cls.species,
        dexName: dexNorm.name,
        reserveUsd,
        fdvUsd,
        reserveToFdvPct,
        volume24hUsd,
        uniqueTraders24h,
        gtScore: info?.gtScore ?? null,
        holderDistribution: info?.holderDistribution ?? null,
        rwaSpreadPct: rwaMatch?.spreadPct ?? null,
      });

      const evidence = buildSpecimenEvidence({
        mint: cleanMint,
        poolAddress,
        reserveUsd,
        fdvUsd,
        reserveToFdvPct,
        volume24hUsd,
        uniqueTraders24h,
        gtScore: info?.gtScore ?? null,
        gtScoreDetails: info?.gtScoreDetails ?? null,
        holderDistribution: info?.holderDistribution ?? null,
        anomalousTradeCount,
        anomalousTradeSharePct,
        rwaBenchmarkPriceUsd: rwaMatch?.benchmarkPriceUsd ?? null,
        rwaSpreadPct: rwaMatch?.spreadPct ?? null,
        exitOutUsd: exitCheck.outUsd,
        exitEfficiencyPct: exitCheck.efficiencyPct,
        exitProvider: exitCheck.provider,
      });

      const plateHash =
        (cleanMint.charCodeAt(0) + cleanMint.charCodeAt(cleanMint.length - 1)) %
        99;
      const specimen: SpecimenRecord = {
        plateNumber: `PLATE IV.${String(plateHash + 1).padStart(2, "0")}`,
        mint: cleanMint,
        symbol,
        name,
        logoUrl: info?.logoUrl ?? cleanImageUrl(ta.image_url),
        poolAddress,
        dexId,
        dexName: dexNorm.name,
        species: cls.species,
        speciesReason: cls.reason,
        priceUsd,
        priceChange24h: toNum(pa.price_change_percentage?.h24),
        fdvUsd,
        marketCapUsd,
        reserveUsd,
        reserveToFdvPct,
        volume24hUsd,
        uniqueTraders24h,
        buys24h: toPosNum(tx24?.buys, 0),
        sells24h: toPosNum(tx24?.sells, 0),
        poolAgeDays,
        gtScore: info?.gtScore ?? null,
        gtScoreDetails: info?.gtScoreDetails ?? null,
        holderCount: info?.holderCount ?? null,
        holderDistribution: info?.holderDistribution ?? null,
        mintAuthorityRevoked: info?.mintAuthorityRevoked ?? null,
        freezeAuthorityRevoked: info?.freezeAuthorityRevoked ?? null,
        devHoldingPercent: info?.devHoldingPercent ?? null,
        launchpadGraduated: info?.launchpadGraduated ?? null,
        launchpadProgressPct: info?.launchpadProgressPct ?? null,
        anomalousTradeCount,
        anomalousTradeSharePct,
        isRwa,
        rwaBenchmarkPriceUsd: rwaMatch?.benchmarkPriceUsd ?? null,
        rwaSpreadPct: rwaMatch?.spreadPct ?? null,
        exitCheck,
        sparkline,
        fieldNote,
        evidence,
      };

      const sourceEndpoints = [tokenPath, infoPath];
      if (tradesPath) sourceEndpoints.push(tradesPath);
      if (ohlcvPath) sourceEndpoints.push(ohlcvPath);
      sourceEndpoints.push("/swap/v1/quote");

      return {
        specimen,
        meta: {
          tier: getApiTier(),
          fetchedAt: new Date().toISOString(),
          sourceEndpoints,
        },
      };
    },
    { ttlMs: 90_000, staleMs: 600_000 }
  );
}

// ---------------------------------------------------------------------------
// 6. Universal Search (/api/atlas/search?q=...)
// ---------------------------------------------------------------------------

export async function searchSolanaSpecimens(query: string): Promise<{
  specimens: SpecimenRecord[];
  meta: {
    tier: ApiTier;
    query: string;
    fetchedAt: string;
    sourceEndpoints: string[];
  };
}> {
  const trimmed = query.trim();
  if (!trimmed) {
    return {
      specimens: [],
      meta: {
        tier: getApiTier(),
        query: "",
        fetchedAt: new Date().toISOString(),
        sourceEndpoints: [],
      },
    };
  }

  // Raw Base58 Solana mint lookup
  if (isBase58SolanaAddress(trimmed)) {
    const detail = await fetchSpecimenDetail(trimmed);
    return {
      specimens: [detail.specimen],
      meta: {
        tier: detail.meta.tier,
        query: trimmed,
        fetchedAt: detail.meta.fetchedAt,
        sourceEndpoints: detail.meta.sourceEndpoints,
      },
    };
  }

  const searchPath = `/onchain/search/pools?query=${encodeURIComponent(
    trimmed
  )}&network=solana&include=base_token,quote_token,dex`;

  const resp = await fetchCoinGeckoJson<GtListResponse>(searchPath, {
    ttlMs: 60_000,
    staleMs: 300_000,
  });

  const pools = parsePoolsList(resp, "trending");
  const dedup = new Map<string, NormalizedPool>();
  for (const p of pools) {
    const prev = dedup.get(p.mint);
    if (!prev || p.reserveUsd > prev.reserveUsd) {
      dedup.set(p.mint, p);
    }
  }

  const topPools = Array.from(dedup.values())
    .sort((a, b) => b.reserveUsd - a.reserveUsd)
    .slice(0, 12);

  const rwaSpreads = await fetchRwaSpreads().catch(() => []);

  const specimens = topPools.map((p, idx) =>
    buildSpecimenFromPool(p, idx, null, matchPoolToRwaSpread(p, rwaSpreads))
  );

  return {
    specimens,
    meta: {
      tier: getApiTier(),
      query: trimmed,
      fetchedAt: new Date().toISOString(),
      sourceEndpoints: [searchPath],
    },
  };
}
