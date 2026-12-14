"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowDownRight,
  RefreshCw,
  Search,
  X,
} from "lucide-react";
import { SPECIES_CATALOG, SPECIES_ORDER } from "@/lib/curated-atlas";
import type {
  AtlasSnapshotResponse,
  LeviathanCensusData,
  LeviathanCoin,
  SpeciesId,
  SpecimenRecord,
} from "@/lib/types";
import { BiomeMigrationChart } from "@/components/charts/BiomeMigrationChart";
import { DexHabitatStrip } from "@/components/charts/DexHabitatStrip";
import { LeviathanAtlas } from "@/components/charts/LeviathanAtlas";
import { PaperCanopyScatter } from "@/components/charts/PaperCanopyScatter";
import { EmbedCodeModal } from "@/components/embed/EmbedCodeModal";
import { WeatherBarometerSvg } from "@/components/illustrations/WeatherBarometerSvg";
import { AtlasFooter } from "@/components/layout/AtlasFooter";
import { Masthead } from "@/components/layout/Masthead";
import {
  SPECIES_BADGE_STYLES,
  SpecimenPlateFrame,
} from "@/components/layout/SpecimenPlateFrame";
import { FieldDispatchDrawer } from "@/components/atlas/FieldDispatchDrawer";
import { SpecimenCard } from "@/components/atlas/SpecimenCard";
import { SpecimenModal } from "@/components/atlas/SpecimenModal";
import { WalletTerrariumSection } from "@/components/atlas/WalletTerrariumSection";

export interface AtlasClientProps {
  initialSnapshot: AtlasSnapshotResponse | null;
}

const SOLANA_MINT_RE = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;

const QUICK_INSPECT_CHIPS = [
  { label: "BONK", query: "BONK" },
  { label: "JUP", query: "JUP" },
  { label: "WSOL", query: "So11111111111111111111111111111111111111112" },
  { label: "NVDAx", query: "NVDAx" },
  { label: "FARTCOIN", query: "FARTCOIN" },
] as const;

interface EmbedModalState {
  open: boolean;
  path: string;
  title: string;
  defaultHeight: number;
}

export function AtlasClient({ initialSnapshot }: AtlasClientProps) {
  const [snapshot, setSnapshot] = useState<AtlasSnapshotResponse | null>(
    initialSnapshot
  );
  const [loadingSnapshot, setLoadingSnapshot] = useState(!initialSnapshot);
  const [snapshotError, setSnapshotError] = useState<string | null>(null);

  // Dispatch III live coin switching (SOL / BTC / ETH)
  const [leviathanData, setLeviathanData] =
    useState<LeviathanCensusData | null>(initialSnapshot?.leviathans ?? null);
  const [loadingLeviathanCoin, setLoadingLeviathanCoin] = useState(false);
  const leviathanCacheRef = useRef<
    Partial<Record<LeviathanCoin, LeviathanCensusData>>
  >(
    initialSnapshot?.leviathans
      ? { [initialSnapshot.leviathans.coin]: initialSnapshot.leviathans }
      : {}
  );

  // Specimen Atlas filters & universal search
  const [selectedSpecies, setSelectedSpecies] = useState<SpeciesId | "all">(
    "all"
  );
  const [searchInput, setSearchInput] = useState("");
  const [activeSearchQuery, setActiveSearchQuery] = useState<string | null>(
    null
  );
  const [searchResults, setSearchResults] = useState<SpecimenRecord[] | null>(
    null
  );
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  // Specimen Modal
  const [activeSpecimenMint, setActiveSpecimenMint] = useState<string | null>(
    null
  );
  const [activeInitialSpecimen, setActiveInitialSpecimen] =
    useState<SpecimenRecord | null>(null);

  // Embed Code Modal
  const [embedModal, setEmbedModal] = useState<EmbedModalState>({
    open: false,
    path: "/embed/canopy",
    title: "Dispatch I: The Paper Canopy Illusion",
    defaultHeight: 460,
  });

  // Field Dispatch Drawer
  const [dispatchOpen, setDispatchOpen] = useState(false);

  const loadSnapshot = useCallback(async () => {
    setLoadingSnapshot(true);
    setSnapshotError(null);
    try {
      const res = await fetch("/api/atlas/snapshot");
      if (!res.ok) {
        throw new Error(`Snapshot telemetry unavailable (${res.status}).`);
      }
      const data = (await res.json()) as AtlasSnapshotResponse;
      setSnapshot(data);
      setLeviathanData(data.leviathans);
      leviathanCacheRef.current[data.leviathans.coin] = data.leviathans;
    } catch (err) {
      setSnapshotError(
        err instanceof Error
          ? err.message
          : "Unable to load live CoinGecko atlas telemetry."
      );
    } finally {
      setLoadingSnapshot(false);
    }
  }, []);

  useEffect(() => {
    if (initialSnapshot) return;

    let cancelled = false;
    const controller = new AbortController();

    async function loadInitial() {
      try {
        const res = await fetch("/api/atlas/snapshot", {
          signal: controller.signal,
        });
        if (!res.ok) {
          throw new Error(`Snapshot telemetry unavailable (${res.status}).`);
        }
        const data = (await res.json()) as AtlasSnapshotResponse;
        if (cancelled) return;
        setSnapshot(data);
        setLeviathanData(data.leviathans);
        leviathanCacheRef.current[data.leviathans.coin] = data.leviathans;
      } catch (err) {
        if (cancelled || (err instanceof Error && err.name === "AbortError")) {
          return;
        }
        setSnapshotError(
          err instanceof Error
            ? err.message
            : "Unable to load live CoinGecko atlas telemetry."
        );
      } finally {
        if (!cancelled) {
          setLoadingSnapshot(false);
        }
      }
    }

    void loadInitial();

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [initialSnapshot]);

  const handleLeviathanCoinChange = useCallback(async (coin: LeviathanCoin) => {
    const cached = leviathanCacheRef.current[coin];
    if (cached) {
      setLeviathanData(cached);
      return;
    }

    setLoadingLeviathanCoin(true);
    try {
      const res = await fetch(
        `/api/atlas/leviathans?coin=${encodeURIComponent(coin)}`
      );
      if (!res.ok) {
        throw new Error(`Could not load ${coin.toUpperCase()} treasury census.`);
      }
      const data = (await res.json()) as LeviathanCensusData;
      leviathanCacheRef.current[coin] = data;
      setLeviathanData(data);
    } catch {
      // Keep current coin view if request fails
    } finally {
      setLoadingLeviathanCoin(false);
    }
  }, []);

  const openSpecimenByMint = useCallback(
    (mint: string, seed?: SpecimenRecord | null) => {
      const resolvedSeed =
        seed ??
        searchResults?.find((s) => s.mint === mint) ??
        snapshot?.featuredSpecimens.find((s) => s.mint === mint) ??
        null;
      setActiveInitialSpecimen(resolvedSeed);
      setActiveSpecimenMint(mint);
    },
    [searchResults, snapshot?.featuredSpecimens]
  );

  const closeSpecimenModal = useCallback(() => {
    setActiveSpecimenMint(null);
    setActiveInitialSpecimen(null);
  }, []);

  const openEmbed = useCallback(
    (path: string, title: string, defaultHeight = 460) => {
      setEmbedModal({ open: true, path, title, defaultHeight });
    },
    []
  );

  const closeEmbed = useCallback(() => {
    setEmbedModal((prev) => ({ ...prev, open: false }));
  }, []);

  const executeSearch = useCallback(
    async (rawQuery: string) => {
      const q = rawQuery.trim();
      if (!q) {
        setActiveSearchQuery(null);
        setSearchResults(null);
        setSearchError(null);
        return;
      }

      // Direct base58 Solana mint opens the full copperplate plate immediately
      if (SOLANA_MINT_RE.test(q)) {
        openSpecimenByMint(q);
        return;
      }

      setSearching(true);
      setSearchError(null);
      setActiveSearchQuery(q);
      setSelectedSpecies("all");

      try {
        const res = await fetch(
          `/api/atlas/search?q=${encodeURIComponent(q)}`
        );
        const payload = (await res.json().catch(() => null)) as {
          specimens?: SpecimenRecord[];
          error?: string;
        } | null;

        if (!res.ok || !payload) {
          throw new Error(
            payload?.error || `Search request failed (${res.status}).`
          );
        }

        setSearchResults(Array.isArray(payload.specimens) ? payload.specimens : []);
      } catch (err) {
        setSearchError(
          err instanceof Error
            ? err.message
            : "Could not search Solana specimens right now."
        );
        setSearchResults([]);
      } finally {
        setSearching(false);
      }
    },
    [openSpecimenByMint]
  );

  const handleClearSearch = () => {
    setSearchInput("");
    setActiveSearchQuery(null);
    setSearchResults(null);
    setSearchError(null);
  };

  const handleQuickChip = (query: string) => {
    if (SOLANA_MINT_RE.test(query)) {
      openSpecimenByMint(query);
      return;
    }
    const localMatch = snapshot?.featuredSpecimens.find(
      (s) => s.symbol.toUpperCase() === query.toUpperCase()
    );
    if (localMatch) {
      openSpecimenByMint(localMatch.mint, localMatch);
      return;
    }
    setSearchInput(query);
    void executeSearch(query);
  };

  const handleJumpToSearch = () => {
    const el = document.getElementById("specimen-atlas");
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
    }
    window.setTimeout(() => {
      searchInputRef.current?.focus();
    }, 280);
  };

  // Active specimen catalog (either live search results or featured specimens)
  const catalogSpecimens = useMemo(() => {
    if (searchResults !== null) return searchResults;
    return snapshot?.featuredSpecimens ?? [];
  }, [searchResults, snapshot?.featuredSpecimens]);

  const speciesCounts = useMemo(() => {
    const counts: Record<SpeciesId, number> = {
      "old-growth-oak": 0,
      "golden-finch": 0,
      "fresh-sprout": 0,
      "sunburst-butterfly": 0,
      "glass-orchid": 0,
      "mirage-spore": 0,
    };
    for (const s of catalogSpecimens) {
      counts[s.species] = (counts[s.species] ?? 0) + 1;
    }
    return counts;
  }, [catalogSpecimens]);

  const visibleSpecimens = useMemo(() => {
    if (selectedSpecies === "all") return catalogSpecimens;
    return catalogSpecimens.filter((s) => s.species === selectedSpecies);
  }, [catalogSpecimens, selectedSpecies]);

  const activeLeviathans = leviathanData ?? snapshot?.leviathans ?? null;

  return (
    <div id="top" className="flex min-h-screen flex-col bg-[#F7F3E8] text-[#132A1E]">
      <Masthead
        tier={snapshot?.meta.tier}
        onOpenDispatch={() => setDispatchOpen(true)}
      />

      <main className="mx-auto w-full max-w-[1320px] flex-1 px-4 md:px-8">
        {/* 7/5 Editorial Hero & Live Market Weather Barometer */}
        <section
          aria-labelledby="atlas-hero-heading"
          className="grid grid-cols-1 items-start gap-8 border-b-2 border-[#132A1E] pt-8 pb-10 lg:grid-cols-12 lg:gap-10 md:pt-10 md:pb-12"
        >
          {/* Left 7 Columns: Archival Masthead Headline */}
          <div className="lg:col-span-7">
            {/* Eyebrow #1 (1 of 3 allowed on home page) */}
            <p className="font-mono text-[11px] font-medium tracking-[0.16em] text-[#4E6155] uppercase">
              THE GECKO FIELD GUIDE | VOL. IV | SOLANA LONG-TAIL ATLAS
            </p>

            <h1
              id="atlas-hero-heading"
              className="mt-3 font-display text-[38px] font-semibold leading-[1.06] tracking-[-0.015em] text-[#132A1E] sm:text-[46px] lg:text-[54px]"
            >
              A living naturalist&apos;s atlas of Solana&apos;s long tail.
            </h1>

            <p className="mt-4 max-w-[62ch] text-[16px] leading-[1.58] text-[#3A5044] md:text-[17px]">
              {snapshot
                ? `Live empirical census across ${snapshot.canopy.totalPoolsAnalyzed} Solana pools, ${snapshot.biomes.biomes.length} narrative biomes, and ${snapshot.leviathans.totalCompanies} public SOL corporate treasuries powered by CoinGecko.`
                : "A live empirical census of Solana pool liquidity, narrative biome rotation, corporate SOL treasuries, and token anatomy powered by CoinGecko."}
            </p>

            {/* Quick Actions (2 Clean Balanced Actions) */}
            <div className="mt-6 flex flex-wrap items-center gap-3">
              <a
                href="#dispatch-canopy"
                className="inline-flex items-center gap-2 rounded-[2px] bg-[#1B6B4A] px-4 py-2.5 text-[14px] font-semibold text-[#FDFBF5] whitespace-nowrap transition-colors hover:bg-[#145339] active:translate-y-[1px]"
              >
                <span>Read Dispatch I</span>
                <ArrowDownRight className="h-4 w-4" strokeWidth={1.6} />
              </a>

              <button
                type="button"
                onClick={handleJumpToSearch}
                className="inline-flex items-center gap-2 rounded-[2px] border border-[#6B786D] bg-[#FDFBF5] px-4 py-2.5 text-[14px] font-semibold text-[#132A1E] whitespace-nowrap transition-colors hover:border-[#1B6B4A] hover:text-[#1B6B4A]"
              >
                <Search className="h-4 w-4" strokeWidth={1.6} />
                <span>Inspect Any Mint</span>
              </button>
            </div>
          </div>

          {/* Right 5 Columns: Live Market Weather Barometer */}
          <div className="lg:col-span-5">
            <SpecimenPlateFrame ticks innerClassName="p-4 sm:p-5">
              {snapshot ? (
                <WeatherBarometerSvg weather={snapshot.weather} />
              ) : loadingSnapshot ? (
                <div className="space-y-3 py-2">
                  <div className="archival-skeleton h-5 w-1/2" />
                  <div className="archival-skeleton h-[160px] w-full" />
                  <div className="grid grid-cols-3 gap-2 pt-2">
                    <div className="archival-skeleton h-10" />
                    <div className="archival-skeleton h-10" />
                    <div className="archival-skeleton h-10" />
                  </div>
                </div>
              ) : (
                <div className="py-6 text-center text-[13px] text-[#4E6155]">
                  Market weather barometer waiting for live CoinGecko feed.
                </div>
              )}
            </SpecimenPlateFrame>
          </div>
        </section>

        {/* Global Error Banner if Snapshot Failed */}
        {snapshotError && !snapshot ? (
          <section className="my-10 border border-[#B83227]/60 bg-[#F7E4E1] p-6">
            <div className="flex items-start gap-3">
              <AlertTriangle
                className="mt-0.5 h-5 w-5 shrink-0 text-[#B83227]"
                strokeWidth={1.6}
              />
              <div className="space-y-3">
                <h2 className="font-display text-[24px] font-semibold text-[#132A1E]">
                  Live CoinGecko census temporarily unreachable
                </h2>
                <p className="text-[14px] text-[#3A5044]">{snapshotError}</p>
                <button
                  type="button"
                  onClick={() => void loadSnapshot()}
                  className="inline-flex items-center gap-1.5 rounded-[2px] bg-[#1B6B4A] px-4 py-2 text-[13px] font-semibold text-[#FDFBF5] hover:bg-[#145339]"
                >
                  <RefreshCw className="h-3.5 w-3.5" strokeWidth={1.6} />
                  <span>Reload Live Census</span>
                </button>
              </div>
            </div>
          </section>
        ) : null}

        {/* Loading Skeletons for Dispatches when client-fetching */}
        {loadingSnapshot && !snapshot ? (
          <div className="space-y-12 py-12">
            <div className="space-y-4">
              <div className="archival-skeleton h-9 w-80" />
              <div className="archival-skeleton h-5 w-2/3" />
              <div className="archival-skeleton h-[440px] w-full border border-[#C7BEA8]" />
            </div>
            <div className="space-y-4">
              <div className="archival-skeleton h-9 w-72" />
              <div className="archival-skeleton h-[360px] w-full border border-[#C7BEA8]" />
            </div>
          </div>
        ) : null}

        {snapshot ? (
          <>
            {/* DISPATCH I: The Paper Canopy Illusion */}
            <section
              id="dispatch-canopy"
              aria-labelledby="dispatch-canopy-heading"
              className="scroll-mt-20 border-b border-[#C7BEA8] py-12"
            >
              <div className="max-w-[74ch]">
                <h2
                  id="dispatch-canopy-heading"
                  className="font-display text-[28px] font-semibold leading-[1.12] tracking-[-0.01em] text-[#132A1E] md:text-[34px]"
                >
                  Dispatch I: The Paper Canopy Illusion
                </h2>
                <p className="mt-2.5 text-[16px] leading-[1.58] text-[#3A5044] md:text-[17px]">
                  {snapshot.canopy.headlineFinding}
                </p>
              </div>

              <SpecimenPlateFrame ticks className="mt-6" innerClassName="p-4 sm:p-6">
                <PaperCanopyScatter
                  canopy={snapshot.canopy}
                  onSelectMint={(mint) => openSpecimenByMint(mint)}
                  onEmbed={() =>
                    openEmbed(
                      "/embed/canopy",
                      "The Gecko Field Guide: Paper Canopy Atlas",
                      460
                    )
                  }
                />
              </SpecimenPlateFrame>
            </section>

            {/* DISPATCH II: Biome Migration */}
            <section
              id="dispatch-biomes"
              aria-labelledby="dispatch-biomes-heading"
              className="scroll-mt-20 border-b border-[#C7BEA8] py-12"
            >
              <div className="max-w-[74ch]">
                <h2
                  id="dispatch-biomes-heading"
                  className="font-display text-[28px] font-semibold leading-[1.12] tracking-[-0.01em] text-[#132A1E] md:text-[34px]"
                >
                  Dispatch II: Biome Migration across Solana Narratives
                </h2>
                <p className="mt-2.5 text-[16px] leading-[1.58] text-[#3A5044] md:text-[17px]">
                  {snapshot.biomes.headlineFinding}
                </p>
              </div>

              <SpecimenPlateFrame ticks className="mt-6" innerClassName="p-4 sm:p-6">
                <BiomeMigrationChart
                  data={snapshot.biomes}
                  onEmbed={() =>
                    openEmbed(
                      "/embed/biomes",
                      "The Gecko Field Guide: Solana Biome Migration",
                      440
                    )
                  }
                />
              </SpecimenPlateFrame>
            </section>

            {/* DISPATCH III: The Leviathan Census */}
            {activeLeviathans ? (
              <section
                id="dispatch-leviathans"
                aria-labelledby="dispatch-leviathans-heading"
                className="scroll-mt-20 border-b border-[#C7BEA8] py-12"
              >
                <div className="max-w-[74ch]">
                  <h2
                    id="dispatch-leviathans-heading"
                    className="font-display text-[28px] font-semibold leading-[1.12] tracking-[-0.01em] text-[#132A1E] md:text-[34px]"
                  >
                    Dispatch III: The Leviathan Census
                  </h2>
                  <p className="mt-2.5 text-[16px] leading-[1.58] text-[#3A5044] md:text-[17px]">
                    {activeLeviathans.headlineFinding}
                  </p>
                </div>

                <SpecimenPlateFrame
                  ticks
                  className="mt-6"
                  innerClassName="p-4 sm:p-6"
                >
                  <LeviathanAtlas
                    data={activeLeviathans}
                    onCoinChange={handleLeviathanCoinChange}
                    loadingCoin={loadingLeviathanCoin}
                    onEmbed={() =>
                      openEmbed(
                        "/embed/leviathans",
                        "The Gecko Field Guide: The Leviathan Census",
                        490
                      )
                    }
                  />
                </SpecimenPlateFrame>
              </section>
            ) : null}

            {/* DISPATCH IV: DEX Habitat Census */}
            <section
              id="dispatch-habitats"
              aria-labelledby="dispatch-habitats-heading"
              className="scroll-mt-20 border-b border-[#C7BEA8] py-12"
            >
              <div className="max-w-[74ch]">
                <h2
                  id="dispatch-habitats-heading"
                  className="font-display text-[28px] font-semibold leading-[1.12] tracking-[-0.01em] text-[#132A1E] md:text-[34px]"
                >
                  Dispatch IV: Solana DEX Habitat Census
                </h2>
                <p className="mt-2.5 text-[16px] leading-[1.58] text-[#3A5044] md:text-[17px]">
                  {snapshot.dexHabitats.headlineFinding}
                </p>
              </div>

              <SpecimenPlateFrame ticks className="mt-6" innerClassName="p-[5px]">
                <DexHabitatStrip data={snapshot.dexHabitats} />
              </SpecimenPlateFrame>
            </section>

            {/* INTERACTIVE SPECIMEN ATLAS & UNIVERSAL 51M+ SEARCH */}
            <section
              id="specimen-atlas"
              aria-labelledby="specimen-atlas-heading"
              className="scroll-mt-20 py-12"
            >
              {/* Eyebrow #2 (2 of 3 allowed on home page) */}
              <p className="font-mono text-[11px] font-medium tracking-[0.16em] text-[#4E6155] uppercase">
                FIELD CATALOG | 51M+ SOLANA TOKENS
              </p>

              <div className="mt-2 max-w-[72ch]">
                <h2
                  id="specimen-atlas-heading"
                  className="font-display text-[28px] font-semibold leading-[1.12] tracking-[-0.01em] text-[#132A1E] md:text-[34px]"
                >
                  Browse living specimens or inspect any Solana mint
                </h2>
                <p className="mt-2 text-[15px] leading-[1.58] text-[#3A5044] md:text-[16px]">
                  Every engraving below is deterministically generated from live
                  pool depth, holder spread, GT Score, and swap velocity. Search
                  any ticker or paste any Solana mint address to press a fresh
                  specimen plate on demand.
                </p>
              </div>

              {/* Universal Search Panel */}
              <div className="mt-6 border border-[#C7BEA8] bg-[#EDE7D6] p-4 md:p-5">
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    void executeSearch(searchInput);
                  }}
                  className="space-y-3"
                >
                  <label
                    htmlFor="specimen-search-input"
                    className="block text-[13px] font-semibold text-[#132A1E]"
                  >
                    Search by token symbol, name, or paste any Solana mint address
                  </label>

                  <div className="flex flex-col gap-2.5 sm:flex-row">
                    <div className="relative flex-1">
                      <Search
                        className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#4E6155]"
                        strokeWidth={1.6}
                      />
                      <input
                        ref={searchInputRef}
                        id="specimen-search-input"
                        type="text"
                        value={searchInput}
                        onChange={(e) => setSearchInput(e.target.value)}
                        placeholder="Try BONK, JUP, NVDAx, or paste a Solana mint address..."
                        spellCheck={false}
                        className="w-full rounded-[2px] border border-[#6B786D] bg-[#FDFBF5] py-2.5 pr-9 pl-9 text-[14px] text-[#132A1E] placeholder:text-[#4E6155] focus:border-[#1B6B4A] focus:ring-2 focus:ring-[#1B6B4A]/20 focus:outline-none"
                      />
                      {searchInput ? (
                        <button
                          type="button"
                          onClick={handleClearSearch}
                          aria-label="Clear search query"
                          className="absolute top-1/2 right-2.5 -translate-y-1/2 text-[#4E6155] hover:text-[#132A1E]"
                        >
                          <X className="h-4 w-4" strokeWidth={1.6} />
                        </button>
                      ) : null}
                    </div>

                    <button
                      type="submit"
                      disabled={searching}
                      className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-[2px] bg-[#1B6B4A] px-4 py-2.5 text-[13px] font-semibold text-[#FDFBF5] whitespace-nowrap transition-colors hover:bg-[#145339] disabled:opacity-65"
                    >
                      <span>{searching ? "Searching..." : "Inspect Mint"}</span>
                    </button>
                  </div>
                </form>

                {/* 1-Click Quick-Inspect Chips */}
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <span className="font-mono text-[10.5px] font-medium tracking-[0.08em] text-[#4E6155] uppercase">
                    Quick Inspect:
                  </span>
                  {QUICK_INSPECT_CHIPS.map((chip) => (
                    <button
                      key={chip.label}
                      type="button"
                      onClick={() => handleQuickChip(chip.query)}
                      className="rounded-full border border-[#6B786D] bg-[#FDFBF5] px-2.5 py-0.5 font-mono text-[11px] font-medium text-[#132A1E] transition-colors hover:border-[#1B6B4A] hover:bg-[#E4EFE8] hover:text-[#145339]"
                    >
                      {chip.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Active Search Result Banner */}
              {activeSearchQuery ? (
                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border border-[#1B6B4A]/35 bg-[#E4EFE8]/70 px-4 py-2.5 text-[13px]">
                  <p className="text-[#132A1E]">
                    {searching
                      ? `Searching Solana pools for "${activeSearchQuery}"...`
                      : `Showing ${searchResults?.length ?? 0} live Solana matches for "${activeSearchQuery}".`}
                  </p>
                  <button
                    type="button"
                    onClick={handleClearSearch}
                    className="font-mono text-[11px] font-semibold text-[#1B6B4A] underline hover:text-[#145339]"
                  >
                    Return to curated atlas
                  </button>
                </div>
              ) : null}

              {searchError ? (
                <div className="mt-4 border border-[#B83227]/60 bg-[#F7E4E1] px-4 py-3 text-[13px] text-[#132A1E]">
                  {searchError}
                </div>
              ) : null}

              {/* Species Filter Pills */}
              <div
                role="group"
                aria-label="Filter specimens by species"
                className="mt-5 flex flex-wrap items-center gap-2"
              >
                <button
                  type="button"
                  onClick={() => setSelectedSpecies("all")}
                  aria-pressed={selectedSpecies === "all"}
                  className={[
                    "rounded-full border px-3 py-1 text-[12px] font-semibold transition-colors",
                    selectedSpecies === "all"
                      ? "border-[#132A1E] bg-[#132A1E] text-[#FDFBF5]"
                      : "border-[#C7BEA8] bg-[#FDFBF5] text-[#3A5044] hover:border-[#132A1E] hover:text-[#132A1E]",
                  ].join(" ")}
                >
                  All ({catalogSpecimens.length})
                </button>

                {SPECIES_ORDER.map((speciesId) => {
                  const meta = SPECIES_CATALOG[speciesId];
                  const badgeStyle = SPECIES_BADGE_STYLES[speciesId];
                  const count = speciesCounts[speciesId] ?? 0;
                  const isActive = selectedSpecies === speciesId;
                  return (
                    <button
                      key={speciesId}
                      type="button"
                      onClick={() => setSelectedSpecies(speciesId)}
                      aria-pressed={isActive}
                      className={[
                        "inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[12px] font-medium transition-colors",
                        isActive
                          ? `${badgeStyle.bg} ${badgeStyle.text} border border-[#132A1E] font-semibold`
                          : `border border-[#C7BEA8] bg-[#FDFBF5] text-[#3A5044] hover:border-[#132A1E]`,
                      ].join(" ")}
                    >
                      <span
                        aria-hidden="true"
                        className={`h-1.5 w-1.5 rounded-full ${badgeStyle.dot}`}
                      />
                      <span>{meta.commonName}</span>
                      <span className="font-mono text-[11px] tabular-nums opacity-80">
                        ({count})
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* 3-Column Herbarium Specimen Plate Gallery */}
              {searching ? (
                <div className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
                  {[0, 1, 2].map((i) => (
                    <div
                      key={i}
                      className="archival-skeleton h-[370px] border border-[#C7BEA8]"
                    />
                  ))}
                </div>
              ) : visibleSpecimens.length === 0 ? (
                <div className="mt-6 border border-[#C7BEA8] bg-[#FDFBF5] p-8 text-center">
                  <p className="font-display text-[22px] font-semibold text-[#132A1E]">
                    No specimens match this filter right now.
                  </p>
                  <p className="mt-1.5 text-[14px] text-[#3A5044]">
                    Switch back to All species or paste any Solana mint address
                    above to generate an on-demand plate.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedSpecies("all");
                      if (activeSearchQuery) handleClearSearch();
                    }}
                    className="mt-4 rounded-[2px] border border-[#1B6B4A] bg-[#E4EFE8] px-3.5 py-1.5 text-[13px] font-semibold text-[#145339] hover:bg-[#1B6B4A] hover:text-[#FDFBF5]"
                  >
                    Show All Specimens
                  </button>
                </div>
              ) : (
                <div className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
                  {visibleSpecimens.map((specimen) => (
                    <SpecimenCard
                      key={`${specimen.mint}-${specimen.poolAddress}`}
                      specimen={specimen}
                      onSelect={(selected) =>
                        openSpecimenByMint(selected.mint, selected)
                      }
                    />
                  ))}
                </div>
              )}
            </section>
          </>
        ) : null}

        {/* SECONDARY WALLET TERRARIUM */}
        <WalletTerrariumSection
          onSelectMint={(mint) => openSpecimenByMint(mint)}
        />
      </main>

      <AtlasFooter
        tier={snapshot?.meta.tier}
        fetchedAt={snapshot?.meta.fetchedAt}
        onOpenDispatch={() => setDispatchOpen(true)}
      />

      {/* Copperplate Specimen Modal */}
      <SpecimenModal
        mint={activeSpecimenMint}
        initialSpecimen={activeInitialSpecimen}
        onClose={closeSpecimenModal}
        onEmbed={openEmbed}
      />

      {/* Frameless Writer Embed Code Modal */}
      <EmbedCodeModal
        open={embedModal.open}
        onClose={closeEmbed}
        path={embedModal.path}
        title={embedModal.title}
        defaultHeight={embedModal.defaultHeight}
      />

      {/* Today's Field Dispatch & MCP Naturalist Slide-Over Drawer */}
      <FieldDispatchDrawer
        open={dispatchOpen}
        onClose={() => setDispatchOpen(false)}
      />
    </div>
  );
}
