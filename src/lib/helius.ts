import { PublicKey } from "@solana/web3.js";
import { fetchJsonWithRetry, getOrSetCache } from "./cache";
import {
  fetchSpotPricesUsd,
  fetchTokenInfo,
  fetchTokensMulti,
  getApiTier,
  sanitizeOnchainText,
} from "./coingecko";
import {
  CURATED_WALLET_PRESETS,
  SPECIES_CATALOG,
  createEmptySpeciesCounts,
} from "./curated-atlas";
import { USDC_MINT, USDT_MINT, WSOL_MINT, getRealizableExitQuote } from "./jupiter";
import {
  CANONICAL_ANCHOR_MINTS,
  KNOWN_RWA_MINTS,
  classifySpecimen,
  detectRwaToken,
} from "./taxonomy";
import type {
  SpeciesId,
  TerrariumSpecimen,
  WalletTerrariumResponse,
} from "./types";

const SPL_TOKEN_PROGRAM = "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA";
const TOKEN_2022_PROGRAM = "TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb";
const PUBLIC_SOLANA_RPC = "https://solana-rpc.publicnode.com";
const MIN_LIQUID_RESERVE_USD = 500;

interface RpcEndpointConfig {
  url: string;
  label: string;
}

function resolveSolanaRpcEndpoints(): RpcEndpointConfig[] {
  const endpoints: RpcEndpointConfig[] = [];
  const rawHelius = process.env.HELIUS_API_KEY?.trim();
  const rawRpc = process.env.SOLANA_RPC_URL?.trim();

  if (rawHelius) {
    const url = rawHelius.startsWith("http")
      ? rawHelius
      : `https://mainnet.helius-rpc.com/?api-key=${rawHelius}`;
    endpoints.push({ url, label: "Helius Mainnet RPC" });
  } else if (rawRpc) {
    const url = rawRpc.startsWith("http")
      ? rawRpc
      : `https://mainnet.helius-rpc.com/?api-key=${rawRpc}`;
    endpoints.push({
      url,
      label: url.includes("helius") ? "Helius Mainnet RPC" : "Solana Mainnet RPC",
    });
  }

  endpoints.push({
    url: PUBLIC_SOLANA_RPC,
    label: "PublicNode Solana RPC",
  });

  return endpoints;
}

interface ParsedTokenAccountRaw {
  account?: {
    data?: {
      parsed?: {
        info?: {
          mint?: string;
          tokenAmount?: {
            amount?: string;
            decimals?: number;
            uiAmount?: number | null;
          };
        };
      };
    };
  };
}

interface JsonRpcBatchItem {
  id: number;
  result?: {
    value?: number | ParsedTokenAccountRaw[];
  };
  error?: { message?: string };
}

interface OnchainAccountBalance {
  mint: string;
  uiAmount: number;
  rawAmount: string;
  decimals: number;
  isToken2022: boolean;
}

async function fetchWalletBalancesBatch(address: string): Promise<{
  solBalance: number;
  accounts: OnchainAccountBalance[];
  rpcSource: string;
}> {
  const endpoints = resolveSolanaRpcEndpoints();
  const payload = [
    { jsonrpc: "2.0", id: 1, method: "getBalance", params: [address] },
    {
      jsonrpc: "2.0",
      id: 2,
      method: "getTokenAccountsByOwner",
      params: [
        address,
        { programId: SPL_TOKEN_PROGRAM },
        { encoding: "jsonParsed" },
      ],
    },
    {
      jsonrpc: "2.0",
      id: 3,
      method: "getTokenAccountsByOwner",
      params: [
        address,
        { programId: TOKEN_2022_PROGRAM },
        { encoding: "jsonParsed" },
      ],
    },
  ];

  let lastErr: unknown;
  for (const ep of endpoints) {
    try {
      const resp = await fetchJsonWithRetry<JsonRpcBatchItem[]>(
        ep.url,
        {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(payload),
        },
        { timeoutMs: 10_000, retries: 1 }
      );

      if (!Array.isArray(resp) || resp.length < 3) {
        throw new Error("Malformed Solana RPC batch response");
      }

      const byId = new Map<number, JsonRpcBatchItem>();
      for (const item of resp) byId.set(item.id, item);

      const lamportsRaw = byId.get(1)?.result?.value;
      const solBalance =
        typeof lamportsRaw === "number" ? lamportsRaw / 1_000_000_000 : 0;

      const splList = Array.isArray(byId.get(2)?.result?.value)
        ? (byId.get(2)?.result?.value as ParsedTokenAccountRaw[])
        : [];
      const t22List = Array.isArray(byId.get(3)?.result?.value)
        ? (byId.get(3)?.result?.value as ParsedTokenAccountRaw[])
        : [];

      // Merge duplicate token accounts for the same mint (rare but valid on Solana)
      const merged = new Map<string, OnchainAccountBalance>();
      const ingest = (list: ParsedTokenAccountRaw[], isToken2022: boolean) => {
        for (const item of list) {
          const info = item.account?.data?.parsed?.info;
          const mint = info?.mint;
          const ui = info?.tokenAmount?.uiAmount ?? 0;
          const raw = info?.tokenAmount?.amount ?? "0";
          const decimals = info?.tokenAmount?.decimals ?? 6;
          if (!mint || !Number.isFinite(ui) || ui <= 0) continue;

          const existing = merged.get(mint);
          if (existing) {
            existing.uiAmount += ui;
            existing.rawAmount = (
              BigInt(existing.rawAmount) + BigInt(raw)
            ).toString();
          } else {
            merged.set(mint, {
              mint,
              uiAmount: ui,
              rawAmount: raw,
              decimals,
              isToken2022,
            });
          }
        }
      };

      ingest(splList, false);
      ingest(t22List, true);

      return {
        solBalance: Number(solBalance.toFixed(6)),
        accounts: Array.from(merged.values()),
        rpcSource: ep.label,
      };
    } catch (err) {
      lastErr = err;
    }
  }

  throw lastErr instanceof Error
    ? lastErr
    : new Error("Failed to query Solana RPC for wallet balances");
}

function prioritizeAccountsForHydration(
  accounts: OnchainAccountBalance[]
): OnchainAccountBalance[] {
  const priorityScore = (acc: OnchainAccountBalance): number => {
    if (acc.mint === USDC_MINT || acc.mint === USDT_MINT || acc.mint === WSOL_MINT) {
      return 3;
    }
    if (CANONICAL_ANCHOR_MINTS.has(acc.mint) || KNOWN_RWA_MINTS.has(acc.mint)) {
      return 2;
    }
    return 1;
  };

  return [...accounts]
    .sort((a, b) => {
      const diff = priorityScore(b) - priorityScore(a);
      if (diff !== 0) return diff;
      // Prefer SPL + meaningful token balances; keep Token-2022 included up to 30 cap
      return b.uiAmount - a.uiAmount;
    })
    .slice(0, 30);
}

/**
 * Builds a complete live Wallet Terrarium audit for any public Solana address.
 */
export async function fetchWalletTerrarium(
  addressInput: string
): Promise<WalletTerrariumResponse> {
  const address = addressInput.trim();
  let normalizedAddress: string;
  try {
    normalizedAddress = new PublicKey(address).toBase58();
  } catch {
    throw new Error("Invalid Solana wallet address");
  }

  const preset = CURATED_WALLET_PRESETS.find(
    (p) => p.address === normalizedAddress
  );

  return getOrSetCache<WalletTerrariumResponse>(
    `atlas:terrarium:${normalizedAddress}`,
    async () => {
      const { solBalance, accounts, rpcSource } =
        await fetchWalletBalancesBatch(normalizedAddress);

      const totalSplAccounts = accounts.length;
      const topAccounts = prioritizeAccountsForHydration(accounts);
      const mintsToHydrate = topAccounts.map((a) => a.mint);

      const [hydratedMap, spotPrices] = await Promise.all([
        fetchTokensMulti(mintsToHydrate),
        fetchSpotPricesUsd(["solana"]).catch(
          () => ({} as Record<string, number>)
        ),
      ]);

      const solPriceUsd =
        spotPrices.solana ?? hydratedMap.get(WSOL_MINT)?.priceUsd ?? 0;
      const solValueUsd = Number((solBalance * solPriceUsd).toFixed(2));

      // Filter zero-liquidity airdrop spam (reserve < $500 or unpriced by CoinGecko)
      interface ValuedCandidate {
        acc: OnchainAccountBalance;
        meta: NonNullable<ReturnType<typeof hydratedMap.get>>;
        valueUsd: number;
      }

      const valuedCandidates: ValuedCandidate[] = [];
      for (const acc of topAccounts) {
        const meta = hydratedMap.get(acc.mint);
        if (!meta || meta.priceUsd <= 0 || meta.reserveUsd < MIN_LIQUID_RESERVE_USD) {
          continue;
        }
        const valueUsd = Number((acc.uiAmount * meta.priceUsd).toFixed(2));
        if (!Number.isFinite(valueUsd) || valueUsd < 0.01) continue;
        valuedCandidates.push({ acc, meta, valueUsd });
      }

      valuedCandidates.sort((a, b) => b.valueUsd - a.valueUsd);

      const valuedByCoinGeckoCount = valuedCandidates.length;
      const spamFilteredCount = Math.max(
        0,
        totalSplAccounts - valuedByCoinGeckoCount
      );

      // Fetch /tokens/{mint}/info for top 4 non-anchor positions for live GT Score & holder data
      const infoTargets = valuedCandidates
        .filter((c) => !CANONICAL_ANCHOR_MINTS.has(c.acc.mint))
        .slice(0, 4);
      const infoEntries = await Promise.all(
        infoTargets.map(async (c) => ({
          mint: c.acc.mint,
          info: await fetchTokenInfo(c.acc.mint),
        }))
      );
      const infoByMint = new Map(infoEntries.map((e) => [e.mint, e.info]));

      // Run live Jupiter exit quotes on top 5 valued positions (using actual wallet position size)
      const top5ForQuotes = valuedCandidates.slice(0, 5);
      const quoteEntries = await Promise.all(
        top5ForQuotes.map(async (c) => {
          const testUsd = Math.max(1, Math.min(c.valueUsd, 50_000));
          const quote = await getRealizableExitQuote({
            mint: c.acc.mint,
            priceUsd: c.meta.priceUsd,
            decimals: c.acc.decimals,
            testUsd,
            rawAmount: c.valueUsd <= 50_000 ? c.acc.rawAmount : undefined,
          });
          // If position exceeded 50k cap, scale outUsd proportionally
          const scaledOutUsd =
            quote.outUsd !== null
              ? Number(((quote.outUsd / testUsd) * c.valueUsd).toFixed(2))
              : null;
          return {
            mint: c.acc.mint,
            exitValueUsd: scaledOutUsd,
            exitEfficiencyPct: quote.efficiencyPct,
          };
        })
      );
      const quoteByMint = new Map(quoteEntries.map((q) => [q.mint, q]));

      const speciesCounts = createEmptySpeciesCounts();
      const specimens: TerrariumSpecimen[] = [];

      // Include native SOL as a specimen row if balance > 0.01 SOL
      if (solBalance >= 0.01 && solValueUsd > 0) {
        speciesCounts["old-growth-oak"] += 1;
        specimens.push({
          mint: WSOL_MINT,
          symbol: "SOL",
          name: "Solana (Native)",
          logoUrl: hydratedMap.get(WSOL_MINT)?.logoUrl ?? null,
          balanceUi: Number(solBalance.toFixed(4)),
          valueUsd: solValueUsd,
          exitValueUsd: solValueUsd,
          exitEfficiencyPct: 100,
          species: "old-growth-oak",
          reserveUsd: hydratedMap.get(WSOL_MINT)?.reserveUsd ?? 100_000_000,
          gtScore: 95,
          isToken2022: false,
          priceSource: "coingecko",
        });
      }

      for (const item of valuedCandidates.slice(0, 20)) {
        const info = infoByMint.get(item.acc.mint) ?? null;
        const quote = quoteByMint.get(item.acc.mint);

        const reserveToFdvPct =
          item.meta.fdvUsd !== null && item.meta.fdvUsd > 0
            ? Number(((item.meta.reserveUsd / item.meta.fdvUsd) * 100).toFixed(3))
            : null;

        const isRwa = detectRwaToken({
          mint: item.acc.mint,
          symbol: item.meta.symbol,
          name: item.meta.name,
          categories: info?.categories,
        });

        const cls = classifySpecimen({
          mint: item.acc.mint,
          symbol: item.meta.symbol,
          name: item.meta.name,
          isRwa,
          reserveUsd: item.meta.reserveUsd,
          fdvUsd: item.meta.fdvUsd,
          reserveToFdvPct,
          volume24hUsd: item.meta.volume24hUsd,
          uniqueTraders24h: null,
          poolAgeDays: null,
          gtScore: info?.gtScore ?? null,
          holderDistribution: info?.holderDistribution ?? null,
          anomalousTradeSharePct: null,
          mintAuthorityRevoked: info?.mintAuthorityRevoked ?? null,
          freezeAuthorityRevoked: info?.freezeAuthorityRevoked ?? null,
          launchpadGraduated:
            info?.launchpadGraduated ?? item.meta.launchpadGraduated,
          launchpadProgressPct:
            info?.launchpadProgressPct ?? item.meta.launchpadProgressPct,
        });

        speciesCounts[cls.species] += 1;

        let exitValueUsd: number | null = quote?.exitValueUsd ?? null;
        let exitEfficiencyPct: number | null = quote?.exitEfficiencyPct ?? null;

        if (
          exitValueUsd === null &&
          (item.acc.mint === USDC_MINT || item.acc.mint === USDT_MINT)
        ) {
          exitValueUsd = item.valueUsd;
          exitEfficiencyPct = 100;
        }

        specimens.push({
          mint: item.acc.mint,
          symbol: sanitizeOnchainText(item.meta.symbol, "TOKEN"),
          name: sanitizeOnchainText(item.meta.name, item.acc.mint.slice(0, 6)),
          logoUrl: info?.logoUrl ?? item.meta.logoUrl,
          balanceUi: Number(item.acc.uiAmount.toFixed(4)),
          valueUsd: item.valueUsd,
          exitValueUsd,
          exitEfficiencyPct,
          species: cls.species,
          reserveUsd: item.meta.reserveUsd,
          gtScore: info?.gtScore ?? null,
          isToken2022: item.acc.isToken2022,
          priceSource: "coingecko",
        });
      }

      specimens.sort((a, b) => b.valueUsd - a.valueUsd);

      const totalHeadlineUsd = Number(
        (
          solValueUsd +
          valuedCandidates.reduce((sum, c) => sum + c.valueUsd, 0)
        ).toFixed(2)
      );

      let totalRealizableUsd = solValueUsd;
      for (const c of valuedCandidates) {
        const q = quoteByMint.get(c.acc.mint);
        if (c.acc.mint === USDC_MINT || c.acc.mint === USDT_MINT) {
          totalRealizableUsd += c.valueUsd;
        } else if (q && q.exitValueUsd !== null) {
          totalRealizableUsd += q.exitValueUsd;
        } else {
          // Conservative liquidity-depth haircut for unquoted smaller long-tail holdings
          const depthRatio =
            c.meta.reserveUsd > 0
              ? Math.min(1, c.meta.reserveUsd / (c.meta.reserveUsd + c.valueUsd * 2))
              : 0;
          totalRealizableUsd += c.valueUsd * depthRatio;
        }
      }
      totalRealizableUsd = Number(totalRealizableUsd.toFixed(2));

      const exitEfficiencyPct =
        totalHeadlineUsd > 0
          ? Number(
              Math.min(
                100,
                (totalRealizableUsd / totalHeadlineUsd) * 100
              ).toFixed(1)
            )
          : 100;

      // Build plain-English ecological summary (zero em-dashes)
      const dominantEntry = (
        Object.entries(speciesCounts) as [SpeciesId, number][]
      ).sort((a, b) => b[1] - a[1])[0];
      const dominantName =
        dominantEntry && dominantEntry[1] > 0
          ? SPECIES_CATALOG[dominantEntry[0]].commonName
          : "Old-Growth Oak";
      const t22Count = specimens.filter((s) => s.isToken2022).length;
      const fragileCount =
        speciesCounts["glass-orchid"] + speciesCounts["mirage-spore"];

      const ecologicalSummary = `This wallet holds ${totalSplAccounts} non-zero SPL/Token-2022 accounts (${t22Count} valued Token-2022 specimens). CoinGecko valued ${valuedByCoinGeckoCount} liquid holdings and filtered ${spamFilteredCount} zero-liquidity dust/spam accounts. Realizable exit efficiency measures ${exitEfficiencyPct.toFixed(
        1
      )}%, led by ${dominantName} specimens${
        fragileCount > 0
          ? ` with ${fragileCount} fragile Paper Canopy or Mirage Spore positions`
          : " with clean liquidity backing"
      }.`;

      return {
        address: normalizedAddress,
        label: preset?.label,
        solBalance,
        solValueUsd,
        totalHeadlineUsd,
        totalRealizableUsd,
        exitEfficiencyPct,
        totalSplAccounts,
        valuedByCoinGeckoCount,
        spamFilteredCount,
        speciesCounts,
        specimens,
        ecologicalSummary,
        meta: {
          tier: getApiTier(),
          fetchedAt: new Date().toISOString(),
          rpcSource,
          sourceEndpoints: [
            "Solana JSON-RPC Batch (getBalance + SPL + Token-2022)",
            "/onchain/networks/solana/tokens/multi/{mints}",
            "/onchain/networks/solana/tokens/{mint}/info",
            "/swap/v1/quote",
          ],
        },
      };
    },
    { ttlMs: 120_000, staleMs: 600_000 }
  );
}
