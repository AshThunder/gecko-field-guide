"use client";

import React, { use, useEffect, useState } from "react";
import type {
  SpeciesId,
  SpecimenDetailResponse,
  SpecimenRecord,
} from "@/lib/types";
import { GECKO_TAXONOMY_DISCLAIMER } from "@/lib/types";
import { getSpeciesMeta } from "@/lib/curated-atlas";
import { SpecimenIllustration } from "@/components/illustrations/SpecimenIllustration";
import { OhlcvInkChart } from "@/components/charts/OhlcvInkChart";
import {
  formatAgeDays,
  formatCompactUsd,
  formatPct,
  formatPlateNumber,
  formatUsd,
  truncateAddress,
} from "@/lib/format";

const SPECIES_BADGE_CLASSES: Record<SpeciesId, string> = {
  "old-growth-oak":
    "bg-[#E4EFE8] text-[#145339] border border-[#1B6B4A]/35",
  "golden-finch":
    "bg-[#F5EBD6] text-[#734B10] border border-[#9E6B1E]/40",
  "fresh-sprout":
    "bg-[#E8F1E6] text-[#1E593B] border border-[#2D6E4E]/35",
  "sunburst-butterfly":
    "bg-[#E3EEF0] text-[#224B54] border border-[#2E5D66]/35",
  "glass-orchid":
    "bg-[#F7ECE8] text-[#8E3529] border border-dashed border-[#B83227]/65",
  "mirage-spore":
    "bg-[#F7E4E1] text-[#9C261D] border border-[#B83227]/60",
};

export default function EmbedSpecimenPage({
  params,
}: {
  params: Promise<{ mint: string }>;
}) {
  const { mint } = use(params);
  const [specimen, setSpecimen] = useState<SpecimenRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let cancelled = false;
    fetch(`/api/atlas/specimen/${encodeURIComponent(mint)}`)
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json() as Promise<SpecimenDetailResponse>;
      })
      .then((data) => {
        if (!cancelled) {
          setSpecimen(data.specimen);
          setError(null);
          setLoading(false);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setError(
            `Could not load live specimen telemetry for ${truncateAddress(mint, 6, 4)}.`
          );
          setLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [mint, reloadKey]);

  const handleRetry = () => {
    setLoading(true);
    setError(null);
    setReloadKey((k) => k + 1);
  };

  const meta = specimen ? getSpeciesMeta(specimen.species) : null;
  const openHref = `/?mint=${encodeURIComponent(mint)}`;

  return (
    <article className="relative max-w-[680px] w-full mx-auto bg-[#FDFBF5] border border-[#C7BEA8] shadow-[0_1px_2px_rgba(19,42,30,0.05)]">
      {/* Inner archival hairline and corner registration ticks */}
      <div className="pointer-events-none absolute inset-[3px] border border-[#DDD5C3]" />
      <span className="pointer-events-none absolute top-[2px] left-[2px] w-[7px] h-[7px] border-t border-l border-[#6B786D]" />
      <span className="pointer-events-none absolute top-[2px] right-[2px] w-[7px] h-[7px] border-t border-r border-[#6B786D]" />
      <span className="pointer-events-none absolute bottom-[2px] left-[2px] w-[7px] h-[7px] border-b border-l border-[#6B786D]" />
      <span className="pointer-events-none absolute bottom-[2px] right-[2px] w-[7px] h-[7px] border-b border-r border-[#6B786D]" />

      {loading ? (
        <div className="relative p-4 space-y-3" aria-busy="true">
          <div className="h-8 w-2/3 bg-[#EDE7D6] animate-pulse motion-reduce:animate-none" />
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-4">
            <div className="sm:col-span-5 h-48 bg-[#EDE7D6] animate-pulse motion-reduce:animate-none" />
            <div className="sm:col-span-7 h-48 bg-[#EDE7D6] animate-pulse motion-reduce:animate-none" />
          </div>
        </div>
      ) : error || !specimen || !meta ? (
        <div className="relative p-4">
          <div className="border border-[#B83227]/50 bg-[#F7E4E1] p-4 text-[13px] text-[#9C261D] flex items-center justify-between gap-3">
            <span>{error ?? "Specimen not found."}</span>
            <button
              type="button"
              onClick={handleRetry}
              className="px-3 py-1 rounded-[2px] bg-[#1B6B4A] text-[#FDFBF5] text-[12px] font-semibold whitespace-nowrap"
            >
              Retry
            </button>
          </div>
        </div>
      ) : (
        <>
          {/* Plate Header */}
          <header className="relative px-4 pt-3.5 pb-2.5 border-b border-[#DDD5C3] flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              {specimen.logoUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={specimen.logoUrl}
                  alt={specimen.symbol}
                  width={26}
                  height={26}
                  className="w-[26px] h-[26px] rounded-full border border-[#C7BEA8] bg-[#EDE7D6] object-cover shrink-0"
                />
              ) : null}
              <div className="min-w-0">
                <div className="flex items-baseline gap-2">
                  <span className="font-mono text-[10.5px] uppercase tracking-[0.08em] text-[#4E6155]">
                    {formatPlateNumber(specimen.plateNumber)}
                  </span>
                  <span className="font-mono text-[10.5px] text-[#4E6155]">
                    {truncateAddress(specimen.mint, 5, 4)}
                  </span>
                </div>
                <h1 className="font-display text-[22px] font-semibold leading-tight text-[#132A1E] truncate">
                  {specimen.name}{" "}
                  <span className="text-[#4E6155] font-normal">
                    ({specimen.symbol})
                  </span>
                </h1>
              </div>
            </div>

            <span
              className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11.5px] font-semibold whitespace-nowrap ${SPECIES_BADGE_CLASSES[specimen.species]}`}
            >
              {meta.commonName}
            </span>
          </header>

          {/* Compact 2-Column Copperplate Specimen Plate */}
          <div className="relative p-4 grid grid-cols-1 sm:grid-cols-12 gap-4 items-start">
            {/* Left 5 Cols: Engraving + Latin Binomial */}
            <div className="sm:col-span-5 flex flex-col items-center bg-[#F7F3E8]/70 border border-[#DDD5C3] p-3">
              <SpecimenIllustration specimen={specimen} size="md" />
              <div className="mt-1.5 text-center border-t border-[#DDD5C3] pt-2 w-full">
                <p className="font-display italic text-[16px] font-medium leading-[1.2] pb-1 text-[#132A1E]">
                  {meta.latinName}
                </p>
                <p className="font-mono text-[10px] uppercase tracking-[0.06em] text-[#4E6155]">
                  {specimen.dexName} | Age {formatAgeDays(specimen.poolAgeDays)}
                </p>
              </div>
            </div>

            {/* Right 7 Cols: Key Metrics + OHLCV Ink Chart + Field Note */}
            <div className="sm:col-span-7 space-y-3">
              <dl className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pb-2.5 border-b border-[#DDD5C3] tabular-nums">
                <div>
                  <dt className="font-mono text-[9.5px] uppercase text-[#4E6155]">
                    Price
                  </dt>
                  <dd className="text-[13.5px] font-semibold text-[#132A1E]">
                    {formatUsd(specimen.priceUsd)}
                  </dd>
                  {specimen.priceChange24h !== null ? (
                    <dd
                      className={`font-mono text-[10px] font-semibold ${
                        specimen.priceChange24h >= 0
                          ? "text-[#1B6B4A]"
                          : "text-[#B83227]"
                      }`}
                    >
                      {formatPct(specimen.priceChange24h, {
                        signed: true,
                        decimals: 1,
                      })}
                    </dd>
                  ) : null}
                </div>

                <div>
                  <dt className="font-mono text-[9.5px] uppercase text-[#4E6155]">
                    Reserve
                  </dt>
                  <dd className="text-[13.5px] font-semibold text-[#132A1E]">
                    {formatCompactUsd(specimen.reserveUsd)}
                  </dd>
                </div>

                <div>
                  <dt className="font-mono text-[9.5px] uppercase text-[#4E6155]">
                    Res / FDV
                  </dt>
                  <dd
                    className={`text-[13.5px] font-semibold ${
                      specimen.reserveToFdvPct !== null &&
                      specimen.reserveToFdvPct < 2
                        ? "text-[#B83227]"
                        : "text-[#132A1E]"
                    }`}
                  >
                    {formatPct(specimen.reserveToFdvPct)}
                  </dd>
                </div>

                <div>
                  <dt className="font-mono text-[9.5px] uppercase text-[#4E6155]">
                    GT Score
                  </dt>
                  <dd className="text-[13.5px] font-semibold text-[#132A1E]">
                    {specimen.gtScore !== null
                      ? `${Math.round(specimen.gtScore)}/100`
                      : "N/A"}
                  </dd>
                </div>
              </dl>

              <OhlcvInkChart
                points={specimen.sparkline}
                accentColor={meta.accentColor}
                height={104}
              />

              <p className="text-[12.5px] leading-[1.45] text-[#3A5044]">
                {specimen.fieldNote || specimen.speciesReason}
              </p>

              <p className="text-[10.5px] leading-[1.4] text-[#4E6155] border-l-2 border-[#1B6B4A] bg-[#EDE7D6]/70 px-2.5 py-1.5">
                {GECKO_TAXONOMY_DISCLAIMER}
              </p>
            </div>
          </div>
        </>
      )}

      {/* Mandatory Clickable Attribution Footer */}
      <footer className="relative min-h-9 px-4 py-2 border-t border-[#C7BEA8] bg-[#F7F3E8] flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#4E6155]">
        <span>
          Live data powered by{" "}
          <a
            href="https://www.coingecko.com/en/api"
            target="_blank"
            rel="noopener noreferrer"
            className="underline text-[#132A1E] hover:text-[#1B6B4A]"
          >
            CoinGecko API
          </a>{" "}
          &amp;{" "}
          <a
            href="https://www.geckoterminal.com"
            target="_blank"
            rel="noopener noreferrer"
            className="underline text-[#132A1E] hover:text-[#1B6B4A]"
          >
            GeckoTerminal
          </a>
        </span>
        <a
          href={openHref}
          target="_blank"
          rel="noopener noreferrer"
          className="font-medium text-[#1B6B4A] hover:underline whitespace-nowrap"
        >
          Open in The Gecko Field Guide
        </a>
      </footer>
    </article>
  );
}
