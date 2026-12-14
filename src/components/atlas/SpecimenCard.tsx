"use client";

import { useState } from "react";
import Image from "next/image";
import { ArrowUpRight } from "lucide-react";
import { SPECIES_CATALOG } from "@/lib/curated-atlas";
import { formatCompactUsd, formatPct, formatPlateNumber } from "@/lib/format";
import type { SpecimenRecord } from "@/lib/types";
import { SpecimenIllustration } from "@/components/illustrations/SpecimenIllustration";
import {
  SpecimenPlateFrame,
  SpeciesPill,
} from "@/components/layout/SpecimenPlateFrame";

export interface SpecimenCardProps {
  specimen: SpecimenRecord;
  onSelect: (specimen: SpecimenRecord) => void;
}

export function SpecimenCard({ specimen, onSelect }: SpecimenCardProps) {
  const [logoFailed, setLogoFailed] = useState(false);
  const speciesMeta = SPECIES_CATALOG[specimen.species];

  const plateLabel = formatPlateNumber(specimen.plateNumber);

  const ratioColorClass =
    specimen.reserveToFdvPct === null
      ? "text-[#4E6155]"
      : specimen.reserveToFdvPct < 2
        ? "text-[#B83227]"
        : specimen.reserveToFdvPct >= 10
          ? "text-[#145339]"
          : "text-[#132A1E]";

  return (
    <SpecimenPlateFrame
      ticks={false}
      interactive
      as="article"
      className="h-full"
      innerClassName="h-full"
    >
      <button
        type="button"
        onClick={() => onSelect(specimen)}
        className="group flex h-full w-full cursor-pointer flex-col p-4 text-left"
      >
        {/* Top Metadata Bar (Zero Pills Over Graphic) */}
        <div className="flex items-center justify-between gap-2">
          <span className="font-mono text-[11px] font-medium tracking-[0.04em] text-[#4E6155]">
            {plateLabel}
          </span>
          <SpeciesPill species={specimen.species} compact />
        </div>

        {/* Copperplate Engraving Stage */}
        <div className="mt-3 flex items-center justify-center border-y border-[#DDD5C3] bg-[#F7F3E8]/55 py-3">
          <SpecimenIllustration
            specimen={specimen}
            size="md"
            className="h-[176px] w-[176px]"
          />
        </div>

        {/* Identity & Latin Binomial */}
        <div className="pt-3.5">
          <div className="flex items-center gap-2">
            {specimen.logoUrl && !logoFailed ? (
              <Image
                src={specimen.logoUrl}
                alt={`${specimen.symbol} token logo`}
                width={22}
                height={22}
                unoptimized
                onError={() => setLogoFailed(true)}
                className="h-[22px] w-[22px] shrink-0 rounded-full border border-[#C7BEA8] bg-[#FDFBF5] object-cover"
              />
            ) : (
              <span
                aria-hidden="true"
                className="inline-flex h-[22px] w-[22px] shrink-0 items-center justify-center rounded-full border border-[#C7BEA8] bg-[#EDE7D6] font-mono text-[10px] font-semibold text-[#132A1E]"
              >
                {specimen.symbol.slice(0, 2).toUpperCase()}
              </span>
            )}
            <h3 className="min-w-0 truncate font-display text-[22px] font-semibold leading-[1.15] text-[#132A1E]">
              {specimen.name}
            </h3>
            <span className="shrink-0 font-mono text-[12px] font-medium text-[#4E6155]">
              {specimen.symbol}
            </span>
          </div>
          <p className="mt-0.5 pb-1 font-display text-[16px] italic font-medium leading-[1.2] text-[#4E6155]">
            {speciesMeta.latinName}
          </p>
        </div>

        {/* 3-Metric Strip */}
        <div className="mt-2 grid grid-cols-3 gap-2 border-t border-[#DDD5C3] pt-3 tabular-nums">
          <div>
            <p className="font-mono text-[10px] tracking-[0.06em] text-[#4E6155] uppercase">
              Reserve
            </p>
            <p className="mt-0.5 text-[14px] font-semibold text-[#132A1E]">
              {formatCompactUsd(specimen.reserveUsd)}
            </p>
          </div>
          <div>
            <p className="font-mono text-[10px] tracking-[0.06em] text-[#4E6155] uppercase">
              Res / FDV
            </p>
            <p className={`mt-0.5 text-[14px] font-semibold ${ratioColorClass}`}>
              {specimen.reserveToFdvPct !== null
                ? formatPct(specimen.reserveToFdvPct)
                : "N/A"}
            </p>
          </div>
          <div>
            <p className="font-mono text-[10px] tracking-[0.06em] text-[#4E6155] uppercase">
              GT Score
            </p>
            <p className="mt-0.5 text-[14px] font-semibold text-[#132A1E]">
              {specimen.gtScore !== null
                ? `${Math.round(specimen.gtScore)}/100`
                : "N/A"}
            </p>
          </div>
        </div>

        {/* Field Note & Action Cue */}
        <div className="mt-3 flex flex-1 flex-col justify-between gap-3 border-t border-[#DDD5C3]/75 pt-2.5">
          <p className="line-clamp-2 text-[13px] leading-[1.5] text-[#3A5044]">
            {specimen.fieldNote}
          </p>
          <div className="flex items-center justify-between gap-2 text-[12px]">
            <span className="truncate font-mono text-[11px] text-[#4E6155]">
              {specimen.dexName || "Solana DEX"}
            </span>
            <span className="inline-flex shrink-0 items-center gap-1 font-semibold text-[#1B6B4A] transition-colors group-hover:text-[#145339]">
              <span>Open Plate</span>
              <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={1.6} />
            </span>
          </div>
        </div>
      </button>
    </SpecimenPlateFrame>
  );
}
