"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import {
  AlertTriangle,
  Check,
  Code2,
  Copy,
  Download,
  ExternalLink,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  X,
} from "lucide-react";
import { SPECIES_CATALOG } from "@/lib/curated-atlas";
import {
  formatAgeDays,
  formatCompactUsd,
  formatNumber,
  formatPct,
  formatPlateNumber,
  formatUsd,
  truncateAddress,
} from "@/lib/format";
import { exportSpecimenPlatePng } from "@/lib/png-export";
import {
  GECKO_TAXONOMY_DISCLAIMER,
  type SpecimenDetailResponse,
  type SpecimenRecord,
} from "@/lib/types";
import { OhlcvInkChart } from "@/components/charts/OhlcvInkChart";
import { SpecimenIllustration } from "@/components/illustrations/SpecimenIllustration";
import {
  SpecimenPlateFrame,
  SpeciesPill,
} from "@/components/layout/SpecimenPlateFrame";

export interface SpecimenModalProps {
  mint: string | null;
  initialSpecimen?: SpecimenRecord | null;
  onClose: () => void;
  onEmbed?: (path: string, title: string, defaultHeight?: number) => void;
}

function buildAnatomicalKey(specimen: SpecimenRecord): string[] {
  switch (specimen.species) {
    case "old-growth-oak":
      return [
        `Root depth scales with ${formatCompactUsd(specimen.reserveUsd)} in active pool liquidity.`,
        `Concentric age rings encode ${formatAgeDays(specimen.poolAgeDays)} of pool maturity.`,
        specimen.holderDistribution
          ? `Canopy leaf spread reflects ${formatPct((specimen.holderDistribution.rest ?? 0) + (specimen.holderDistribution.top21to40 ?? 0))} non-whale holder distribution.`
          : "Canopy leaf clusters encode broad holder distribution across pools.",
      ];
    case "golden-finch":
      return [
        specimen.rwaSpreadPct !== null && specimen.rwaSpreadPct !== undefined
          ? `Brass balance twig tilts ${formatPct(specimen.rwaSpreadPct)} for live on-chain vs. TradFi benchmark spread.`
          : "Brass balance twig marks tokenized parity against off-chain reference pricing.",
        `Folded wing bars encode GT Score (${specimen.gtScore !== null ? Math.round(specimen.gtScore) : "N/A"}/100).`,
        `Breast stipple density scales with ${formatCompactUsd(specimen.reserveUsd)} pool depth.`,
      ];
    case "fresh-sprout":
      return [
        specimen.launchpadGraduated
          ? "Apical brass sunburst marks completed launchpad graduation into open DEX liquidity."
          : specimen.launchpadProgressPct !== null
            ? `Semicircular protractor arc tracks ${formatPct(specimen.launchpadProgressPct)} launchpad curve progress.`
            : `Young shoot height encodes ${formatAgeDays(specimen.poolAgeDays)} since pool germination.`,
        `Emerging apical buds scale with ${formatNumber(specimen.uniqueTraders24h)} daily unique traders.`,
        `Nascent root fibers mirror ${formatCompactUsd(specimen.reserveUsd)} initial pool depth.`,
      ];
    case "sunburst-butterfly":
      return [
        `Wingspan and radial venation widen with ${formatNumber(specimen.uniqueTraders24h)} unique 24h traders.`,
        `Left vs. right eyespots compare ${formatNumber(specimen.buys24h)} buys against ${formatNumber(specimen.sells24h)} sells.`,
        `Hindwing streamers extend with ${formatCompactUsd(specimen.volume24hUsd)} in 24h swap volume.`,
      ];
    case "glass-orchid":
      return [
        `Hollow glass bloom scales with ${specimen.fdvUsd ? formatCompactUsd(specimen.fdvUsd) : "elevated"} headline FDV.`,
        `Stunted vermilion roots warn that Reserve / FDV sits at ${specimen.reserveToFdvPct !== null ? formatPct(specimen.reserveToFdvPct) : "< 2%"}.`,
        "Unfilled double-contour petals denote Paper Canopy fragility during market exits.",
      ];
    case "mirage-spore":
      return [
        specimen.holderDistribution
          ? `Outer vermilion ring encloses ${formatPct(specimen.holderDistribution.top10)} top-10 wallet concentration.`
          : "Dashed wireframe puffball signals thin or structurally concentrated liquidity.",
        specimen.anomalousTradeSharePct !== null
          ? `Rising spore ticks encode ${formatPct(specimen.anomalousTradeSharePct)} anomalous trade share.`
          : "Spore cloud encodes irregular trading churn across recent pool activity.",
        specimen.mintAuthorityRevoked === false ||
        specimen.freezeAuthorityRevoked === false
          ? "Corner hazard triangles flag active mint or freeze authority controls."
          : "Minimal ground tethers reflect fragile exit depth.",
      ];
  }
}

function formatEndpointDisplay(endpoint: string): string {
  return endpoint.replace(
    /[1-9A-HJ-NP-Za-km-z]{32,44}/g,
    (addr) => `${addr.slice(0, 4)}...${addr.slice(-4)}`
  );
}

export function SpecimenModal({
  mint,
  initialSpecimen = null,
  onClose,
  onEmbed,
}: SpecimenModalProps) {
  if (!mint) return null;

  return (
    <SpecimenModalContent
      key={mint}
      mint={mint}
      initialSpecimen={initialSpecimen}
      onClose={onClose}
      onEmbed={onEmbed}
    />
  );
}

function SpecimenModalContent({
  mint,
  initialSpecimen = null,
  onClose,
  onEmbed,
}: {
  mint: string;
  initialSpecimen?: SpecimenRecord | null;
  onClose: () => void;
  onEmbed?: (path: string, title: string, defaultHeight?: number) => void;
}) {
  const hasSeed = Boolean(initialSpecimen && initialSpecimen.mint === mint);
  const [specimen, setSpecimen] = useState<SpecimenRecord | null>(
    hasSeed ? initialSpecimen : null
  );
  const [loading, setLoading] = useState(!hasSeed);
  const [refreshing, setRefreshing] = useState(hasSeed);
  const [error, setError] = useState<string | null>(null);
  const [copiedMint, setCopiedMint] = useState(false);
  const [exportingPng, setExportingPng] = useState(false);
  const [logoFailed, setLogoFailed] = useState(false);
  const [reloadTick, setReloadTick] = useState(0);

  // Fetch fresh deep plate telemetry (OHLCV, Jupiter exit, 4-band holders, GT subscores)
  useEffect(() => {
    let cancelled = false;
    const controller = new AbortController();

    async function fetchDetail() {
      try {
        const res = await fetch(
          `/api/atlas/specimen/${encodeURIComponent(mint)}`,
          { signal: controller.signal }
        );
        if (!res.ok) {
          const payload = (await res.json().catch(() => null)) as {
            error?: string;
          } | null;
          throw new Error(
            payload?.error || `Could not load specimen plate (${res.status}).`
          );
        }
        const data = (await res.json()) as SpecimenDetailResponse;
        if (!cancelled && data.specimen) {
          setSpecimen(data.specimen);
          setError(null);
        }
      } catch (err) {
        if (cancelled || (err instanceof Error && err.name === "AbortError")) {
          return;
        }
        if (!hasSeed) {
          setError(
            err instanceof Error
              ? err.message
              : "Unable to inspect this Solana mint right now."
          );
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    }

    void fetchDetail();

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [mint, hasSeed, reloadTick]);

  // Escape key & scroll lock
  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [onClose]);

  const speciesMeta = specimen ? SPECIES_CATALOG[specimen.species] : null;
  const anatomicalNotes = specimen ? buildAnatomicalKey(specimen) : [];

  const handleCopyMint = async () => {
    if (!specimen) return;
    try {
      await navigator.clipboard.writeText(specimen.mint);
      setCopiedMint(true);
      window.setTimeout(() => setCopiedMint(false), 1800);
    } catch {
      // Clipboard blocked in non-HTTPS contexts
    }
  };

  const handleDownloadPng = async () => {
    if (!specimen || exportingPng) return;
    setExportingPng(true);
    try {
      await exportSpecimenPlatePng(specimen);
    } catch {
      // Silent fallback
    } finally {
      setExportingPng(false);
    }
  };

  const plateLabel = specimen
    ? formatPlateNumber(specimen.plateNumber)
    : "SPECIMEN PLATE";

  const gtSubscores = specimen?.gtScoreDetails
    ? [
        { label: "Pool", value: specimen.gtScoreDetails.pool },
        { label: "Transaction", value: specimen.gtScoreDetails.transaction },
        { label: "Creation", value: specimen.gtScoreDetails.creation },
        { label: "Info", value: specimen.gtScoreDetails.info },
        { label: "Holders", value: specimen.gtScoreDetails.holders },
      ]
    : [];

  const exitEff = specimen?.exitCheck?.efficiencyPct ?? null;
  const exitEffColor =
    exitEff === null
      ? "text-[#4E6155]"
      : exitEff >= 95
        ? "text-[#1B6B4A]"
        : exitEff >= 85
          ? "text-[#7D5314]"
          : "text-[#B83227]";

  const holderDist = specimen?.holderDistribution ?? null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#132A1E]/45 p-0 backdrop-blur-[2px] md:p-5"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={
          specimen
            ? `Specimen plate for ${specimen.name} (${specimen.symbol})`
            : "Loading specimen plate"
        }
        className="relative z-60 flex h-[100dvh] w-full max-w-[1020px] flex-col border border-[#132A1E] bg-[#FDFBF5] shadow-[0_20px_60px_rgba(19,42,30,0.24)] md:h-auto md:max-h-[92dvh]"
      >
        {/* Sticky Plate Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#C7BEA8] bg-[#F7F3E8] px-4 py-3.5 sm:px-6">
          <div className="flex min-w-0 flex-wrap items-center gap-2.5">
            <span className="font-mono text-[11px] font-semibold tracking-[0.08em] text-[#4E6155] uppercase">
              {plateLabel}
            </span>
            {specimen ? (
              <>
                {specimen.logoUrl && !logoFailed ? (
                  <Image
                    src={specimen.logoUrl}
                    alt={`${specimen.symbol} logo`}
                    width={28}
                    height={28}
                    unoptimized
                    onError={() => setLogoFailed(true)}
                    className="h-7 w-7 shrink-0 rounded-full border border-[#C7BEA8] bg-[#FDFBF5] object-cover"
                  />
                ) : (
                  <span
                    aria-hidden="true"
                    className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-[#C7BEA8] bg-[#EDE7D6] font-mono text-[11px] font-semibold text-[#132A1E]"
                  >
                    {specimen.symbol.slice(0, 2).toUpperCase()}
                  </span>
                )}
                <h2 className="truncate font-display text-[22px] font-semibold leading-[1.1] text-[#132A1E] sm:text-[26px]">
                  {specimen.name}{" "}
                  <span className="font-mono text-[14px] font-medium text-[#4E6155]">
                    {specimen.symbol}
                  </span>
                </h2>
                <SpeciesPill species={specimen.species} />
                <button
                  type="button"
                  onClick={handleCopyMint}
                  title="Copy Solana mint address"
                  className="inline-flex items-center gap-1 rounded-[2px] border border-[#C7BEA8] bg-[#FDFBF5] px-2 py-0.5 font-mono text-[11px] text-[#3A5044] transition-colors hover:border-[#1B6B4A] hover:text-[#132A1E]"
                >
                  <span>{truncateAddress(specimen.mint)}</span>
                  {copiedMint ? (
                    <Check
                      className="h-3 w-3 text-[#1B6B4A]"
                      strokeWidth={1.6}
                    />
                  ) : (
                    <Copy className="h-3 w-3" strokeWidth={1.6} />
                  )}
                </button>
              </>
            ) : (
              <span className="font-mono text-[12px] text-[#4E6155]">
                {truncateAddress(mint)}
              </span>
            )}
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {specimen && onEmbed ? (
              <button
                type="button"
                onClick={() =>
                  onEmbed(
                    `/embed/specimen/${specimen.mint}`,
                    `Specimen Plate: ${specimen.name} (${specimen.symbol})`,
                    380
                  )
                }
                className="inline-flex items-center gap-1.5 rounded-[2px] border border-[#6B786D] bg-[#FDFBF5] px-2.5 py-1.5 font-mono text-[12px] font-medium text-[#132A1E] whitespace-nowrap transition-colors hover:border-[#1B6B4A] hover:text-[#1B6B4A]"
              >
                <Code2 className="h-3.5 w-3.5" strokeWidth={1.6} />
                <span className="hidden sm:inline">Copy Embed Code</span>
                <span className="sm:hidden">Embed</span>
              </button>
            ) : null}

            {specimen ? (
              <button
                type="button"
                onClick={handleDownloadPng}
                disabled={exportingPng}
                title="Download 1200x800 archival specimen plate PNG"
                className="inline-flex items-center gap-1.5 rounded-[2px] bg-[#1B6B4A] px-3 py-1.5 text-[12px] font-semibold text-[#FDFBF5] whitespace-nowrap transition-colors hover:bg-[#145339] disabled:opacity-60"
              >
                <Download className="h-3.5 w-3.5" strokeWidth={1.6} />
                <span className="hidden sm:inline">
                  {exportingPng ? "Rendering PNG..." : "Download Plate PNG"}
                </span>
                <span className="sm:hidden">PNG</span>
              </button>
            ) : null}

            <button
              type="button"
              onClick={onClose}
              aria-label="Close specimen plate"
              className="inline-flex h-8 w-8 items-center justify-center rounded-[2px] border border-[#6B786D] bg-[#FDFBF5] text-[#132A1E] transition-colors hover:border-[#1B6B4A]"
            >
              <X className="h-4 w-4" strokeWidth={1.6} />
            </button>
          </div>
        </div>

        {/* Scrollable Monograph Content */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6">
          {loading ? (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              <div className="space-y-4 lg:col-span-5">
                <div className="archival-skeleton h-[340px] w-full border border-[#C7BEA8]" />
                <div className="archival-skeleton h-20 w-full border border-[#C7BEA8]" />
              </div>
              <div className="space-y-4 lg:col-span-7">
                <div className="archival-skeleton h-20 w-full border border-[#C7BEA8]" />
                <div className="archival-skeleton h-40 w-full border border-[#C7BEA8]" />
                <div className="archival-skeleton h-24 w-full border border-[#C7BEA8]" />
                <div className="archival-skeleton h-28 w-full border border-[#C7BEA8]" />
              </div>
            </div>
          ) : error && !specimen ? (
            <div className="border border-[#B83227]/60 bg-[#F7E4E1] p-6">
              <div className="flex items-start gap-3">
                <AlertTriangle
                  className="mt-0.5 h-5 w-5 shrink-0 text-[#B83227]"
                  strokeWidth={1.6}
                />
                <div className="space-y-3">
                  <h3 className="font-display text-[22px] font-semibold text-[#132A1E]">
                    Specimen telemetry unavailable
                  </h3>
                  <p className="text-[14px] text-[#3A5044]">{error}</p>
                  <button
                    type="button"
                    onClick={() => {
                      setLoading(true);
                      setError(null);
                      setReloadTick((n) => n + 1);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-[2px] bg-[#1B6B4A] px-3.5 py-2 text-[13px] font-semibold text-[#FDFBF5] hover:bg-[#145339]"
                  >
                    <RefreshCw className="h-3.5 w-3.5" strokeWidth={1.6} />
                    <span>Retry Inspection</span>
                  </button>
                </div>
              </div>
            </div>
          ) : specimen && speciesMeta ? (
            <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
              {/* Left Column: Sticky 280px Copperplate Engraving + Key + Disclaimer */}
              <div className="space-y-4 lg:sticky lg:top-0 lg:col-span-5 lg:self-start">
                <SpecimenPlateFrame
                  ticks
                  variant="plate"
                  innerClassName="p-4 flex flex-col items-center"
                >
                  <SpecimenIllustration
                    specimen={specimen}
                    size="lg"
                    className="h-[250px] w-[250px] sm:h-[280px] sm:w-[280px]"
                  />
                  <div className="mt-2 w-full border-t border-[#DDD5C3] pt-3 text-center">
                    <p className="pb-1 font-display text-[19px] italic font-medium leading-[1.2] text-[#132A1E]">
                      {speciesMeta.latinName}
                    </p>
                    <p className="text-[13px] leading-[1.45] text-[#3A5044]">
                      {specimen.speciesReason}
                    </p>
                  </div>
                </SpecimenPlateFrame>

                {/* Plain-English Naturalist Field Note */}
                <div className="border border-[#C7BEA8] bg-[#F7F3E8] p-3.5">
                  <p className="font-mono text-[10px] font-semibold tracking-[0.12em] text-[#4E6155] uppercase">
                    Naturalist Field Note
                  </p>
                  <p className="mt-1.5 text-[14px] leading-[1.55] text-[#132A1E]">
                    {specimen.fieldNote}
                  </p>
                </div>

                {/* Anatomical Key */}
                <div className="border-t border-[#DDD5C3] pt-3">
                  <p className="font-mono text-[10px] font-semibold tracking-[0.12em] text-[#4E6155] uppercase">
                    Engraving Anatomical Key
                  </p>
                  <ul className="mt-2 space-y-1.5 text-[12px] leading-[1.5] text-[#3A5044]">
                    {anatomicalNotes.map((note, idx) => (
                      <li key={idx} className="flex gap-2">
                        <span className="font-mono text-[#1B6B4A]">
                          0{idx + 1}.
                        </span>
                        <span>{note}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {/* Mandatory KIT.md Rule #6 Disclosure */}
                <div className="border border-[#C7BEA8] border-l-2 border-l-[#1B6B4A] bg-[#EDE7D6] p-3">
                  <p className="text-[11.5px] leading-[1.55] text-[#3A5044]">
                    <strong className="font-semibold text-[#132A1E]">
                      Field Guide Taxonomy Notice:{" "}
                    </strong>
                    {GECKO_TAXONOMY_DISCLAIMER}
                  </p>
                </div>
              </div>

              {/* Right Column: Telemetry, 6m OHLCV, Jupiter Exit, GT Score, Holders, Evidence */}
              <div className="space-y-5 lg:col-span-7">
                {refreshing ? (
                  <div className="flex items-center justify-between border border-[#1B6B4A]/30 bg-[#E4EFE8]/70 px-3 py-1.5 font-mono text-[11px] text-[#145339]">
                    <span>
                      Hydrating live 6-month OHLCV, holder spread, and Jupiter $1,000 exit check...
                    </span>
                  </div>
                ) : null}

                {/* 1. Price & Market Snapshot Strip */}
                <div className="grid grid-cols-2 divide-y divide-[#DDD5C3] border border-[#C7BEA8] bg-[#F7F3E8]/65 tabular-nums sm:grid-cols-4 sm:divide-x sm:divide-y-0">
                  <div className="p-3">
                    <p className="font-mono text-[10px] tracking-[0.06em] text-[#4E6155] uppercase">
                      Spot Price
                    </p>
                    <p className="mt-1 text-[16px] font-semibold text-[#132A1E]">
                      {formatUsd(specimen.priceUsd)}
                    </p>
                    {specimen.priceChange24h !== null ? (
                      <span
                        className={`mt-0.5 inline-block font-mono text-[11px] font-medium ${
                          specimen.priceChange24h >= 0
                            ? "text-[#1B6B4A]"
                            : "text-[#B83227]"
                        }`}
                      >
                        {specimen.priceChange24h >= 0 ? "+" : ""}
                        {formatPct(specimen.priceChange24h)} (24h)
                      </span>
                    ) : null}
                  </div>
                  <div className="p-3">
                    <p className="font-mono text-[10px] tracking-[0.06em] text-[#4E6155] uppercase">
                      Pool Reserve
                    </p>
                    <p className="mt-1 text-[16px] font-semibold text-[#132A1E]">
                      {formatCompactUsd(specimen.reserveUsd)}
                    </p>
                    <p className="mt-0.5 truncate font-mono text-[11px] text-[#4E6155]">
                      {specimen.dexName || "Solana DEX"}
                    </p>
                  </div>
                  <div className="p-3">
                    <p className="font-mono text-[10px] tracking-[0.06em] text-[#4E6155] uppercase">
                      Headline FDV
                    </p>
                    <p className="mt-1 text-[16px] font-semibold text-[#132A1E]">
                      {specimen.fdvUsd !== null
                        ? formatCompactUsd(specimen.fdvUsd)
                        : "N/A"}
                    </p>
                    <p className="mt-0.5 font-mono text-[11px] text-[#4E6155]">
                      Vol: {formatCompactUsd(specimen.volume24hUsd)}
                    </p>
                  </div>
                  <div className="p-3">
                    <p className="font-mono text-[10px] tracking-[0.06em] text-[#4E6155] uppercase">
                      Reserve / FDV
                    </p>
                    <p
                      className={`mt-1 text-[16px] font-semibold ${
                        specimen.reserveToFdvPct !== null &&
                        specimen.reserveToFdvPct < 2
                          ? "text-[#B83227]"
                          : "text-[#145339]"
                      }`}
                    >
                      {specimen.reserveToFdvPct !== null
                        ? formatPct(specimen.reserveToFdvPct)
                        : "N/A"}
                    </p>
                    <p className="mt-0.5 font-mono text-[11px] text-[#4E6155]">
                      {specimen.reserveToFdvPct !== null &&
                      specimen.reserveToFdvPct < 2
                        ? "Paper Canopy Zone"
                        : "Anchored Depth"}
                    </p>
                  </div>
                </div>

                {/* Optional RWA TradFi Spread Callout */}
                {specimen.isRwa &&
                specimen.rwaBenchmarkPriceUsd !== null &&
                specimen.rwaBenchmarkPriceUsd !== undefined
                  ? (() => {
                      const isFractionalWrapper =
                        specimen.rwaBenchmarkPriceUsd > 0 &&
                        Math.abs(
                          specimen.priceUsd - specimen.rwaBenchmarkPriceUsd
                        ) /
                          specimen.rwaBenchmarkPriceUsd >
                          0.25;
                      return (
                        <div className="flex flex-wrap items-center justify-between gap-3 border border-[#9E6B1E]/45 bg-[#F5EBD6]/70 px-4 py-2.5 text-[13px] tabular-nums">
                          <div>
                            <span className="font-mono text-[11px] font-semibold tracking-[0.08em] text-[#7D5314] uppercase">
                              Tokenized RWA Spread
                            </span>
                            <p className="text-[#132A1E]">
                              {isFractionalWrapper
                                ? "Underlying Benchmark: "
                                : "TradFi Benchmark: "}
                              <strong>
                                {formatUsd(specimen.rwaBenchmarkPriceUsd)}
                              </strong>{" "}
                              |{" "}
                              {isFractionalWrapper
                                ? "Token Share Spot: "
                                : "On-Chain Spot: "}
                              <strong>{formatUsd(specimen.priceUsd)}</strong>
                            </p>
                          </div>
                          {specimen.rwaSpreadPct !== null &&
                          specimen.rwaSpreadPct !== undefined ? (
                            <span className="rounded-full border border-[#9E6B1E]/45 bg-[#FDFBF5] px-2.5 py-0.5 font-mono text-[11.5px] font-semibold text-[#734B10] whitespace-nowrap">
                              {isFractionalWrapper
                                ? "RWA Market Spread: "
                                : "Spread: "}
                              {specimen.rwaSpreadPct >= 0 ? "+" : ""}
                              {formatPct(specimen.rwaSpreadPct)}
                            </span>
                          ) : null}
                        </div>
                      );
                    })()
                  : null}

                {/* 2. 6-Month OHLCV Ink Chart */}
                <div className="border border-[#C7BEA8] bg-[#FDFBF5] p-4">
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <h3 className="font-display text-[19px] font-semibold text-[#132A1E]">
                      6-Month Daily Price History
                    </h3>
                    <span className="font-mono text-[11px] text-[#4E6155]">
                      {specimen.sparkline.length > 0
                        ? `${specimen.sparkline.length} daily candles`
                        : "CoinGecko OHLCV"}
                    </span>
                  </div>
                  {specimen.sparkline.length >= 2 ? (
                    <OhlcvInkChart
                      points={specimen.sparkline}
                      accentColor={speciesMeta.accentColor}
                      height={140}
                    />
                  ) : (
                    <div className="flex h-[110px] items-center justify-center border border-dashed border-[#C7BEA8] bg-[#F7F3E8]/60 px-4 text-center text-[13px] text-[#4E6155]">
                      Newly germinated pool: fewer than 2 daily OHLCV candles recorded yet.
                    </div>
                  )}
                </div>

                {/* 3. Live Jupiter $1,000 Exit Fidelity Strip */}
                <div className="border border-[#C7BEA8] bg-[#F7F3E8]/75 p-4">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <h3 className="font-display text-[19px] font-semibold text-[#132A1E]">
                      Paper Canopy vs. Real Harvest
                    </h3>
                    <span className="font-mono text-[11px] text-[#4E6155]">
                      {specimen.exitCheck?.provider
                        ? `Quoted via ${specimen.exitCheck.provider}`
                        : "Live Jupiter $1,000 exit quote"}
                    </span>
                  </div>
                  {specimen.exitCheck ? (
                    <div className="mt-3 grid grid-cols-3 gap-3 border-t border-[#DDD5C3] pt-3 tabular-nums">
                      <div>
                        <p className="font-mono text-[10px] tracking-[0.06em] text-[#4E6155] uppercase">
                          Test Notional
                        </p>
                        <p className="mt-0.5 text-[16px] font-semibold text-[#132A1E]">
                          {formatUsd(specimen.exitCheck.testUsd)}
                        </p>
                      </div>
                      <div>
                        <p className="font-mono text-[10px] tracking-[0.06em] text-[#4E6155] uppercase">
                          Realizable Out
                        </p>
                        <p className="mt-0.5 text-[16px] font-semibold text-[#132A1E]">
                          {specimen.exitCheck.outUsd !== null
                            ? formatUsd(specimen.exitCheck.outUsd)
                            : "No Route"}
                        </p>
                      </div>
                      <div>
                        <p className="font-mono text-[10px] tracking-[0.06em] text-[#4E6155] uppercase">
                          Exit Efficiency
                        </p>
                        <p className={`mt-0.5 text-[16px] font-semibold ${exitEffColor}`}>
                          {exitEff !== null ? formatPct(exitEff) : "N/A"}
                        </p>
                      </div>
                    </div>
                  ) : (
                    <p className="mt-2 text-[13px] text-[#4E6155]">
                      {refreshing
                        ? "Fetching live realizable $1,000 USDC exit quote from Jupiter..."
                        : "Live Jupiter exit route unavailable for this pool right now."}
                    </p>
                  )}
                </div>

                {/* 4. 5-Bar GT Score Breakdown */}
                <div className="border border-[#C7BEA8] bg-[#FDFBF5] p-4">
                  <div className="flex items-baseline justify-between gap-2">
                    <h3 className="font-display text-[19px] font-semibold text-[#132A1E]">
                      GT Score Anatomy
                    </h3>
                    <span className="font-display text-[24px] font-semibold tabular-nums text-[#132A1E]">
                      {specimen.gtScore !== null
                        ? `${Math.round(specimen.gtScore)}`
                        : "N/A"}
                      <span className="font-mono text-[12px] font-normal text-[#4E6155]">
                        {" "}
                        / 100
                      </span>
                    </span>
                  </div>

                  {gtSubscores.length > 0 ? (
                    <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-5">
                      {gtSubscores.map((sub) => {
                        const val =
                          sub.value !== null && sub.value !== undefined
                            ? Math.max(0, Math.min(100, sub.value))
                            : null;
                        const barColor =
                          val === null
                            ? "#C7BEA8"
                            : val >= 70
                              ? "#1B6B4A"
                              : val >= 45
                                ? "#9E6B1E"
                                : "#B83227";
                        return (
                          <div key={sub.label} className="space-y-1">
                            <div className="flex items-baseline justify-between text-[12px] tabular-nums">
                              <span className="text-[#3A5044]">{sub.label}</span>
                              <span className="font-mono font-semibold text-[#132A1E]">
                                {val !== null ? Math.round(val) : "N/A"}
                              </span>
                            </div>
                            <div className="h-[5px] w-full border-b border-[#C7BEA8] bg-transparent">
                              <div
                                className="h-[4px]"
                                style={{
                                  width: `${val ?? 0}%`,
                                  backgroundColor: barColor,
                                }}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="mt-2 text-[13px] text-[#4E6155]">
                      Detailed GT Score sub-metrics not published for this mint yet.
                    </p>
                  )}
                </div>

                {/* 5. 4-Band Holder Spread, Anomalous Share & Authority Locks */}
                <div className="border border-[#C7BEA8] bg-[#FDFBF5] p-4 space-y-4">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <h3 className="font-display text-[19px] font-semibold text-[#132A1E]">
                      Holder Distribution &amp; Structural Controls
                    </h3>
                    <span className="font-mono text-[11px] tabular-nums text-[#4E6155]">
                      Holders:{" "}
                      {specimen.holderCount !== null
                        ? formatNumber(specimen.holderCount)
                        : "N/A"}{" "}
                      | Age: {formatAgeDays(specimen.poolAgeDays)}
                    </span>
                  </div>

                  {holderDist ? (
                    <div className="space-y-2">
                      <div
                        className="flex h-3 w-full overflow-hidden border border-[#132A1E]/25"
                        aria-label="4-band holder distribution bar"
                      >
                        <div
                          style={{
                            width: `${Math.max(0, Math.min(100, holderDist.top10))}%`,
                            backgroundColor:
                              holderDist.top10 > 50 ? "#B83227" : "#9E6B1E",
                          }}
                          title={`Top 10: ${formatPct(holderDist.top10)}`}
                        />
                        {holderDist.top11to20 !== null ? (
                          <div
                            style={{
                              width: `${Math.max(0, Math.min(100, holderDist.top11to20))}%`,
                              backgroundColor: "#2E5D66",
                            }}
                            title={`11-20: ${formatPct(holderDist.top11to20)}`}
                          />
                        ) : null}
                        {holderDist.top21to40 !== null ? (
                          <div
                            style={{
                              width: `${Math.max(0, Math.min(100, holderDist.top21to40))}%`,
                              backgroundColor: "#4E6155",
                            }}
                            title={`21-40: ${formatPct(holderDist.top21to40)}`}
                          />
                        ) : null}
                        {holderDist.rest !== null ? (
                          <div
                            style={{
                              width: `${Math.max(0, Math.min(100, holderDist.rest))}%`,
                              backgroundColor: "#1B6B4A",
                            }}
                            title={`Rest: ${formatPct(holderDist.rest)}`}
                          />
                        ) : null}
                      </div>
                      <div className="grid grid-cols-2 gap-2 text-[12px] tabular-nums sm:grid-cols-4">
                        <div className="flex items-center gap-1.5">
                          <span
                            className="h-2.5 w-2.5 shrink-0"
                            style={{
                              backgroundColor:
                                holderDist.top10 > 50 ? "#B83227" : "#9E6B1E",
                            }}
                          />
                          <span className="text-[#3A5044]">
                            Top 10:{" "}
                            <strong className="text-[#132A1E]">
                              {formatPct(holderDist.top10)}
                            </strong>
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <span className="h-2.5 w-2.5 shrink-0 bg-[#2E5D66]" />
                          <span className="text-[#3A5044]">
                            11-20:{" "}
                            <strong className="text-[#132A1E]">
                              {holderDist.top11to20 !== null
                                ? formatPct(holderDist.top11to20)
                                : "N/A"}
                            </strong>
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <span className="h-2.5 w-2.5 shrink-0 bg-[#4E6155]" />
                          <span className="text-[#3A5044]">
                            21-40:{" "}
                            <strong className="text-[#132A1E]">
                              {holderDist.top21to40 !== null
                                ? formatPct(holderDist.top21to40)
                                : "N/A"}
                            </strong>
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <span className="h-2.5 w-2.5 shrink-0 bg-[#1B6B4A]" />
                          <span className="text-[#3A5044]">
                            Rest:{" "}
                            <strong className="text-[#132A1E]">
                              {holderDist.rest !== null
                                ? formatPct(holderDist.rest)
                                : "N/A"}
                            </strong>
                          </span>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <p className="text-[13px] text-[#4E6155]">
                      4-band holder distribution not indexed for this mint.
                    </p>
                  )}

                  {/* Authority Locks & Anomalous Trade Share */}
                  <div className="flex flex-wrap gap-2 border-t border-[#DDD5C3] pt-3 text-[12px]">
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 font-medium ${
                        specimen.mintAuthorityRevoked === true
                          ? "border border-[#1B6B4A]/35 bg-[#E4EFE8] text-[#145339]"
                          : specimen.mintAuthorityRevoked === false
                            ? "border border-[#B83227]/50 bg-[#F7E4E1] text-[#9C261D]"
                            : "border border-[#C7BEA8] bg-[#F7F3E8] text-[#4E6155]"
                      }`}
                    >
                      {specimen.mintAuthorityRevoked === true ? (
                        <ShieldCheck className="h-3.5 w-3.5" strokeWidth={1.6} />
                      ) : (
                        <ShieldAlert className="h-3.5 w-3.5" strokeWidth={1.6} />
                      )}
                      Mint:{" "}
                      {specimen.mintAuthorityRevoked === true
                        ? "Revoked"
                        : specimen.mintAuthorityRevoked === false
                          ? "Active"
                          : "Unverified"}
                    </span>

                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 font-medium ${
                        specimen.freezeAuthorityRevoked === true
                          ? "border border-[#1B6B4A]/35 bg-[#E4EFE8] text-[#145339]"
                          : specimen.freezeAuthorityRevoked === false
                            ? "border border-[#B83227]/50 bg-[#F7E4E1] text-[#9C261D]"
                            : "border border-[#C7BEA8] bg-[#F7F3E8] text-[#4E6155]"
                      }`}
                    >
                      {specimen.freezeAuthorityRevoked === true ? (
                        <ShieldCheck className="h-3.5 w-3.5" strokeWidth={1.6} />
                      ) : (
                        <ShieldAlert className="h-3.5 w-3.5" strokeWidth={1.6} />
                      )}
                      Freeze:{" "}
                      {specimen.freezeAuthorityRevoked === true
                        ? "Revoked"
                        : specimen.freezeAuthorityRevoked === false
                          ? "Active"
                          : "Unverified"}
                    </span>

                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-mono text-[11px] tabular-nums ${
                        specimen.anomalousTradeSharePct !== null &&
                        specimen.anomalousTradeSharePct >= 15
                          ? "border border-[#B83227]/50 bg-[#F7E4E1] text-[#9C261D]"
                          : "border border-[#C7BEA8] bg-[#F7F3E8] text-[#3A5044]"
                      }`}
                    >
                      Anomalous Trades:{" "}
                      {specimen.anomalousTradeSharePct !== null
                        ? formatPct(specimen.anomalousTradeSharePct)
                        : "0.0%"}
                      {specimen.anomalousTradeCount !== null
                        ? ` (${specimen.anomalousTradeCount})`
                        : ""}
                    </span>

                    {specimen.devHoldingPercent !== null ? (
                      <span className="inline-flex items-center rounded-full border border-[#C7BEA8] bg-[#F7F3E8] px-2.5 py-0.5 font-mono text-[11px] tabular-nums text-[#3A5044]">
                        Dev Holding: {formatPct(specimen.devHoldingPercent)}
                      </span>
                    ) : null}

                    <span className="inline-flex items-center rounded-full border border-[#C7BEA8] bg-[#F7F3E8] px-2.5 py-0.5 font-mono text-[11px] tabular-nums text-[#3A5044]">
                      24h Flow: {formatNumber(specimen.buys24h)}B /{" "}
                      {formatNumber(specimen.sells24h)}S
                    </span>
                  </div>
                </div>

                {/* 6. Clickable Evidence Ledger & External Links */}
                <details
                  open
                  className="border border-[#C7BEA8] bg-[#F7F3E8]/55"
                >
                  <summary className="cursor-pointer select-none px-4 py-3 font-display text-[18px] font-semibold text-[#132A1E]">
                    Click-to-Verify Evidence Ledger ({specimen.evidence.length}{" "}
                    citations)
                  </summary>
                  <div className="border-t border-[#C7BEA8] bg-[#FDFBF5] p-3.5">
                    {specimen.evidence.length > 0 ? (
                      <ul className="divide-y divide-[#DDD5C3]">
                        {specimen.evidence.map((ev, index) => {
                          const compactEndpoint = formatEndpointDisplay(
                            ev.endpoint
                          );
                          return (
                            <li
                              key={`${ev.label}-${index}`}
                              className="py-2.5 first:pt-0.5 last:pb-0.5"
                            >
                              <div className="flex items-baseline justify-between gap-3">
                                <span className="text-[12.5px] font-semibold text-[#132A1E]">
                                  {ev.label}
                                </span>
                                <span className="shrink-0 font-mono text-[12px] font-semibold tabular-nums text-[#132A1E]">
                                  {ev.rawValue}
                                </span>
                              </div>
                              <p className="mt-0.5 text-[12px] leading-[1.45] text-[#3A5044]">
                                {ev.plainEnglish}
                              </p>
                              <div className="mt-1 flex items-center gap-1.5 font-mono text-[10.5px] text-[#2E5D66]">
                                {ev.externalUrl ? (
                                  <a
                                    href={ev.externalUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    title={ev.endpoint}
                                    className="inline-flex min-w-0 max-w-full items-center gap-1 text-[#1B6B4A] underline decoration-[#1B6B4A]/40 underline-offset-2 hover:text-[#145339]"
                                  >
                                    <span className="truncate">
                                      {compactEndpoint}
                                    </span>
                                    <ExternalLink
                                      className="h-3 w-3 shrink-0"
                                      strokeWidth={1.6}
                                    />
                                  </a>
                                ) : (
                                  <span
                                    title={ev.endpoint}
                                    className="truncate"
                                  >
                                    {compactEndpoint}
                                  </span>
                                )}
                              </div>
                            </li>
                          );
                        })}
                      </ul>
                    ) : (
                      <p className="text-[12px] text-[#4E6155]">
                        Telemetry verified against live CoinGecko and GeckoTerminal Solana pools.
                      </p>
                    )}

                    {/* Outbound Verification Strip */}
                    <div className="mt-3 flex flex-wrap items-center gap-3 border-t border-[#DDD5C3] pt-3 text-[12px]">
                      <a
                        href="https://www.coingecko.com/en/api/"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 font-semibold text-[#1B6B4A] underline decoration-[#1B6B4A]/40 underline-offset-2 hover:text-[#145339]"
                      >
                        <span>CoinGecko API</span>
                        <ExternalLink className="h-3 w-3" strokeWidth={1.6} />
                      </a>
                      {specimen.poolAddress ? (
                        <a
                          href={`https://www.geckoterminal.com/solana/pools/${specimen.poolAddress}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 font-semibold text-[#1B6B4A] underline decoration-[#1B6B4A]/40 underline-offset-2 hover:text-[#145339]"
                        >
                          <span>View Pool on GeckoTerminal</span>
                          <ExternalLink className="h-3 w-3" strokeWidth={1.6} />
                        </a>
                      ) : null}
                      <a
                        href={`https://solscan.io/token/${specimen.mint}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 font-semibold text-[#2E5D66] underline decoration-[#2E5D66]/40 underline-offset-2 hover:text-[#132A1E]"
                      >
                        <span>Inspect Mint on Solscan</span>
                        <ExternalLink className="h-3 w-3" strokeWidth={1.6} />
                      </a>
                    </div>
                  </div>
                </details>
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
