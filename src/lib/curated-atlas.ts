import type {
  CuratedBiomeDefinition,
  CuratedWalletPreset,
  SpeciesId,
  SpeciesMeta,
} from "./types";

/**
 * Deterministic ordering of the six ecological species in The Gecko Field Guide.
 * Ordered from deepest liquidity roots to highest structural fragility.
 */
export const SPECIES_ORDER: readonly SpeciesId[] = [
  "old-growth-oak",
  "golden-finch",
  "fresh-sprout",
  "sunburst-butterfly",
  "glass-orchid",
  "mirage-spore",
] as const;

/**
 * Botanical and wildlife field taxonomy catalog.
 * Accent pigments align with the WCAG AA/AAA archival herbarium palette (zero purple).
 */
export const SPECIES_CATALOG: Record<SpeciesId, SpeciesMeta> = {
  "old-growth-oak": {
    id: "old-growth-oak",
    commonName: "Old-Growth Oak",
    latinName: "Quercus Liquida",
    habitatNote:
      "Deep-rooted mature pools capable of absorbing meaningful order flow with low exit slippage.",
    plainEnglishRule:
      "Pool reserve at least $500K, Reserve/FDV at least 2%, pool age at least 30 days, and top-10 concentration below 55%.",
    accentColor: "#1B6B4A",
    badgeTone: "spruce",
  },
  "golden-finch": {
    id: "golden-finch",
    commonName: "Golden Finch",
    latinName: "Carduelis Aurum",
    habitatNote:
      "Tokenized real-world assets, equities, and commodities tethered to external TradFi benchmarks.",
    plainEnglishRule:
      "Identified tokenized stock, ETF, commodity, or RWA specimen measured against its off-chain reference price.",
    accentColor: "#9E6B1E",
    badgeTone: "brass",
  },
  "fresh-sprout": {
    id: "fresh-sprout",
    commonName: "Fresh Sprout",
    latinName: "Germina Nova",
    habitatNote:
      "Newly germinated Solana pools still building depth or climbing a launchpad graduation arc.",
    plainEnglishRule:
      "Pool younger than 7 days or actively progressing on a launchpad curve without critical anomaly flags.",
    accentColor: "#2D6E4E",
    badgeTone: "sage",
  },
  "sunburst-butterfly": {
    id: "sunburst-butterfly",
    commonName: "Sunburst Butterfly",
    latinName: "Papilio Solaris",
    habitatNote:
      "High-velocity momentum specimens carried by wide daily trader participation and rapid turnover.",
    plainEnglishRule:
      "Active liquidity with 24h volume at least 1.5x pool reserve and broad unique-trader activity.",
    accentColor: "#2E5D66",
    badgeTone: "slate",
  },
  "glass-orchid": {
    id: "glass-orchid",
    commonName: "Glass Orchid",
    latinName: "Orchis Vitrea",
    habitatNote:
      "Oversized headline FDV resting on thin pool reserves where modest exits visibly move price.",
    plainEnglishRule:
      "Paper Canopy ratio below 2% (Reserve/FDV < 2%) on a $1M+ FDV token or weak realizable exit efficiency.",
    accentColor: "#8E3529",
    badgeTone: "clay",
  },
  "mirage-spore": {
    id: "mirage-spore",
    commonName: "Mirage Spore",
    latinName: "Spora Fallax",
    habitatNote:
      "Fragile specimens showing extreme holder concentration, anomalous wash churn, or unrevoked controls.",
    plainEnglishRule:
      "Top-10 holder share at least 75%, anomalous trade share at least 15%, GT Score below 30, or active authority risk on thin depth.",
    accentColor: "#B83227",
    badgeTone: "vermilion",
  },
};

export function getSpeciesMeta(id: SpeciesId): SpeciesMeta {
  return SPECIES_CATALOG[id];
}

export function createEmptySpeciesCounts(): Record<SpeciesId, number> {
  return {
    "old-growth-oak": 0,
    "golden-finch": 0,
    "fresh-sprout": 0,
    "sunburst-butterfly": 0,
    "glass-orchid": 0,
    "mirage-spore": 0,
  };
}

/**
 * Eight live-populated CoinGecko Solana-relevant narrative biomes.
 * Note: "solana-ecosystem" is intentionally excluded because CoinGecko /coins/categories
 * returns null market cap and volume for that umbrella ID.
 */
export const CURATED_BIOMES: readonly CuratedBiomeDefinition[] = [
  {
    id: "real-world-assets-rwa",
    displayName: "Real-World Assets (RWA)",
    ecologicalRole: "Off-chain yield and collateralized bridges",
    accentColor: "#9E6B1E",
    fieldNote:
      "Largest capital canopy linking on-chain settlement with treasuries, credit, and commodities.",
  },
  {
    id: "depin",
    displayName: "DePIN Infrastructure",
    ecologicalRole: "Hardware networks and physical compute",
    accentColor: "#1B6B4A",
    fieldNote:
      "Deep-rooted utility networks anchoring compute, wireless, and mapping workloads on Solana.",
  },
  {
    id: "tokenized-stock",
    displayName: "Tokenized Equities",
    ecologicalRole: "24/7 synthetic and backed equity rails",
    accentColor: "#7D5314",
    fieldNote:
      "Always-open equity markets whose weekend and overnight spreads diverge from Wall Street close.",
  },
  {
    id: "ai-agents",
    displayName: "AI Agents",
    ecologicalRole: "Autonomous software and inference tokens",
    accentColor: "#2E5D66",
    fieldNote:
      "High-attention narrative biome blending real protocol fees with speculative momentum.",
  },
  {
    id: "solana-meme-coins",
    displayName: "Solana Meme Coins",
    ecologicalRole: "High-velocity retail attention canopy",
    accentColor: "#B83227",
    fieldNote:
      "Rapid capital turnover where volume-to-market-cap velocity routinely outpaces older sectors.",
  },
  {
    id: "xstocks-ecosystem",
    displayName: "xStocks Ecosystem",
    ecologicalRole: "Solana-native tokenized stock pools",
    accentColor: "#9E6B1E",
    fieldNote:
      "Solana SPL and Token-2022 wrappers bringing equities like Nvidia and SpaceX into DEX pools.",
  },
  {
    id: "pump-fun",
    displayName: "Pump.fun Graduates",
    ecologicalRole: "Long-tail launchpad nursery",
    accentColor: "#2D6E4E",
    fieldNote:
      "Primary germination bed of Solana's long tail, producing thousands of short-lived sprouts daily.",
  },
  {
    id: "token-2022",
    displayName: "Token-2022 Standard",
    ecologicalRole: "Next-generation programmable SPL extensions",
    accentColor: "#3A5044",
    fieldNote:
      "Emerging token standard carrying transfer hooks and metadata extensions across Solana DEXes.",
  },
] as const;

export const CURATED_BIOME_IDS: readonly string[] = CURATED_BIOMES.map(
  (biome) => biome.id
);

/**
 * Three live-verified public Solana wallets for the Wallet Terrarium.
 * Each wallet was probed via Helius JSON-RPC batch (getBalance + SPL + Token-2022)
 * and confirmed to hold fewer than 100 token accounts for sub-second loading.
 */
export const CURATED_WALLET_PRESETS: readonly CuratedWalletPreset[] = [
  {
    address: "eUwUeqKueB2kCUjmznww86te5cbTGqttAzD36BstWoJ",
    label: "Old-Growth Canopy Vault",
    archetype: "High-Liquidity Majors",
    description:
      "Clean 12-account majors portfolio anchored in USDC, SOL, WETH, and ZEC with deep pool exit efficiency.",
    verifiedTokenAccountCount: 12,
  },
  {
    address: "F3PQqdguofbQ37ga25Lpxb1Hy84L6embenRSykZkf5Ri",
    label: "Cross-Biome Collector",
    archetype: "Mixed SPL, xStocks & Long Tail",
    description:
      "Spans mature majors, tokenized equity wrappers, mid-cap memes, and thin micro-caps across SPL and Token-2022.",
    verifiedTokenAccountCount: 82,
  },
  {
    address: "3AoQmpHaVTV3tcZqWAFrYgtCPqkMkdgxib9MjtvDRsom",
    label: "Token-2022 Long-Tail Forager",
    archetype: "Active Micro-Cap & Paper Canopy Contrast",
    description:
      "Holds 57+ SOL alongside 20 Token-2022 long-tail specimens, contrasting headline value against realizable exit depth.",
    verifiedTokenAccountCount: 48,
  },
] as const;
