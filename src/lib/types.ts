/**
 * Shared contract for The Gecko Field Guide.
 * Every API route, taxonomy classifier, embed plate, and UI panel imports from here.
 */

export type ApiTier = "pro" | "demo" | "public";

export type SpeciesId =
  | "old-growth-oak"
  | "golden-finch"
  | "fresh-sprout"
  | "sunburst-butterfly"
  | "glass-orchid"
  | "mirage-spore";

export type SpeciesBadgeTone =
  | "spruce"
  | "brass"
  | "sage"
  | "slate"
  | "clay"
  | "vermilion";

export interface SpeciesMeta {
  id: SpeciesId;
  commonName: string;
  latinName: string;
  habitatNote: string;
  plainEnglishRule: string;
  accentColor: string;
  badgeTone: SpeciesBadgeTone;
}

export const GECKO_TAXONOMY_DISCLAIMER =
  "Species classifications, Canopy ratios, and Terrarium scores are The Gecko Field Guide's deterministic editorial taxonomy computed from live CoinGecko, GeckoTerminal, Helius, and Jupiter data. They are independent analytical views, not official CoinGecko ratings or financial advice.";

export interface MarketWeather {
  fearGreedValue: number | null;
  fearGreedSentiment: string;
  weatherTitle: string;
  weatherSummary: string;
  solDominancePct: number;
  totalMarketCapUsd: number;
  marketCapChange24hPct: number;
  activeSolanaPoolsSampled: number;
  updatedAt: string;
}

export interface HolderDistribution {
  top10: number;
  top11to20: number | null;
  top21to40: number | null;
  rest: number | null;
}

export interface GtScoreDetails {
  pool: number | null;
  transaction: number | null;
  creation: number | null;
  info: number | null;
  holders: number | null;
}

export type EvidenceSource =
  | "coingecko"
  | "geckoterminal"
  | "helius"
  | "jupiter";

export interface FieldEvidenceItem {
  label: string;
  rawValue: string;
  plainEnglish: string;
  endpoint: string;
  fieldPath: string;
  source: EvidenceSource;
  externalUrl?: string;
}

export interface ExitCheckResult {
  testUsd: number;
  outUsd: number | null;
  efficiencyPct: number | null;
  provider: string;
}

export interface SpecimenSparklinePoint {
  ts: number;
  price: number;
}

export interface SpecimenRecord {
  plateNumber: string;
  mint: string;
  symbol: string;
  name: string;
  logoUrl: string | null;
  poolAddress: string;
  dexId: string;
  dexName: string;
  species: SpeciesId;
  speciesReason: string;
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
  gtScore: number | null;
  gtScoreDetails: GtScoreDetails | null;
  holderCount: number | null;
  holderDistribution: HolderDistribution | null;
  mintAuthorityRevoked: boolean | null;
  freezeAuthorityRevoked: boolean | null;
  devHoldingPercent: number | null;
  launchpadGraduated: boolean | null;
  launchpadProgressPct: number | null;
  anomalousTradeCount: number | null;
  anomalousTradeSharePct: number | null;
  isRwa: boolean;
  rwaBenchmarkPriceUsd?: number | null;
  rwaSpreadPct?: number | null;
  exitCheck?: ExitCheckResult;
  sparkline: SpecimenSparklinePoint[];
  fieldNote: string;
  evidence: FieldEvidenceItem[];
}

export interface SpecimenDetailResponse {
  specimen: SpecimenRecord;
  meta: {
    tier: ApiTier;
    fetchedAt: string;
    sourceEndpoints: string[];
  };
}

export interface CanopyScatterPoint {
  mint: string;
  poolAddress: string;
  symbol: string;
  name: string;
  species: SpeciesId;
  dexId: string;
  dexName: string;
  fdvUsd: number;
  reserveUsd: number;
  reserveToFdvPct: number;
  volume24hUsd: number;
  priceChange24h: number | null;
  uniqueTraders24h: number | null;
  poolAgeDays: number | null;
  top10HolderPct: number | null;
  gtScore: number | null;
  isPaperCanopy: boolean;
  sourceBucket: "trending" | "new";
}

export interface CanopyCensusSummary {
  totalPoolsAnalyzed: number;
  medianReserveToFdvPct: number;
  paperCanopyCount: number;
  paperCanopySharePct: number;
  highConcentrationCount: number;
  highConcentrationSharePct: number;
  medianPoolAgeDays: number;
  speciesBreakdown: Record<SpeciesId, number>;
  headlineFinding: string;
  points: CanopyScatterPoint[];
  updatedAt: string;
}

export interface BiomeRecord {
  id: string;
  name: string;
  ecologicalRole: string;
  marketCapUsd: number;
  marketCapChange24hPct: number;
  volume24hUsd: number;
  velocityRatio: number;
  topCoins: { logoUrl: string; name?: string }[];
}

export interface BiomeMigrationData {
  biomes: BiomeRecord[];
  leaderBiome: BiomeRecord | null;
  laggardBiome: BiomeRecord | null;
  headlineFinding: string;
  updatedAt: string;
}

export interface TreasuryHoldingPoint {
  ts: number;
  holdings: number;
  valueUsd: number;
}

export interface TreasuryFiling {
  date: string;
  type: string;
  amount: number;
  valueUsd: number | null;
  sourceUrl: string | null;
}

export interface TreasuryEntitySummary {
  entityId: string;
  name: string;
  symbol: string;
  country: string;
  totalHoldings: number;
  totalValueUsd: number;
  entryValueUsd: number | null;
  pctOfSupply: number;
  mNav: number | null;
  holdingsPerShare: number | null;
  holdingChart: TreasuryHoldingPoint[];
  recentFilings: TreasuryFiling[];
}

export interface RwaSpreadRecord {
  id: string;
  symbol: string;
  name: string;
  assetType: string;
  logoUrl: string | null;
  benchmarkPriceUsd: number | null;
  spotPriceUsd: number;
  spreadPct: number | null;
  tokenizedMarketCapUsd: number | null;
  volume24hUsd: number | null;
}

export type LeviathanCoin = "solana" | "bitcoin" | "ethereum";

export interface LeviathanCensusData {
  coin: LeviathanCoin;
  totalCompanies: number;
  totalHoldings: number;
  totalValueUsd: number;
  pctOfSupply: number;
  entities: TreasuryEntitySummary[];
  rwaSpreads: RwaSpreadRecord[];
  headlineFinding: string;
  updatedAt: string;
}

export interface DexHabitatRecord {
  dexId: string;
  dexName: string;
  poolCount: number;
  totalReserveUsd: number;
  totalVolume24hUsd: number;
  medianReserveUsd: number;
  avgUniqueTraders24h: number;
  marketShareVolPct: number;
}

export interface DexHabitatCensusData {
  habitats: DexHabitatRecord[];
  headlineFinding: string;
  updatedAt: string;
}

export interface AtlasSnapshotResponse {
  weather: MarketWeather;
  canopy: CanopyCensusSummary;
  biomes: BiomeMigrationData;
  leviathans: LeviathanCensusData;
  dexHabitats: DexHabitatCensusData;
  featuredSpecimens: SpecimenRecord[];
  meta: {
    tier: ApiTier;
    fetchedAt: string;
    sourceEndpoints: string[];
  };
}

export interface FieldDispatchDraft {
  dateLabel: string;
  xThread: string[];
  substackMarkdown: string;
  citedEndpoints: string[];
  generatedAt: string;
}

export interface TerrariumSpecimen {
  mint: string;
  symbol: string;
  name: string;
  logoUrl: string | null;
  balanceUi: number;
  valueUsd: number;
  exitValueUsd: number | null;
  exitEfficiencyPct: number | null;
  species: SpeciesId;
  reserveUsd: number | null;
  gtScore: number | null;
  isToken2022: boolean;
  priceSource: "coingecko" | "helius";
}

export interface WalletTerrariumResponse {
  address: string;
  label?: string;
  solBalance: number;
  solValueUsd: number;
  totalHeadlineUsd: number;
  totalRealizableUsd: number;
  exitEfficiencyPct: number;
  totalSplAccounts: number;
  valuedByCoinGeckoCount: number;
  spamFilteredCount: number;
  speciesCounts: Record<SpeciesId, number>;
  specimens: TerrariumSpecimen[];
  ecologicalSummary: string;
  meta: {
    tier: ApiTier;
    fetchedAt: string;
    rpcSource: string;
    sourceEndpoints: string[];
  };
}

export interface CuratedBiomeDefinition {
  id: string;
  displayName: string;
  ecologicalRole: string;
  accentColor: string;
  fieldNote: string;
}

export interface CuratedWalletPreset {
  address: string;
  label: string;
  archetype: string;
  description: string;
  verifiedTokenAccountCount: number;
}
