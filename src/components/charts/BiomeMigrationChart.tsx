"use client";

import React, { useMemo, useState } from "react";
import { Code2 } from "lucide-react";
import type { BiomeMigrationData } from "@/lib/types";
import { formatCompactUsd, formatPct } from "@/lib/format";

export interface BiomeMigrationChartProps {
  data: BiomeMigrationData;
  onEmbed?: () => void;
  compact?: boolean;
}

type SortMode = "mcap" | "shift" | "velocity";

const SORT_OPTIONS: { id: SortMode; label: string }[] = [
  { id: "mcap", label: "Market Cap" },
  { id: "shift", label: "24h Shift" },
  { id: "velocity", label: "Velocity" },
];

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export function BiomeMigrationChart({
  data,
  onEmbed,
  compact = false,
}: BiomeMigrationChartProps) {
  const [sortMode, setSortMode] = useState<SortMode>("mcap");

  const sortedBiomes = useMemo(() => {
    const list = [...data.biomes];
    list.sort((a, b) => {
      if (sortMode === "shift") {
        return b.marketCapChange24hPct - a.marketCapChange24hPct;
      }
      if (sortMode === "velocity") {
        return b.velocityRatio - a.velocityRatio;
      }
      return b.marketCapUsd - a.marketCapUsd;
    });
    return compact ? list.slice(0, 6) : list;
  }, [data.biomes, sortMode, compact]);

  const maxLogMcap = useMemo(() => {
    const vals = data.biomes.map((b) => Math.log10(Math.max(b.marketCapUsd, 1e6)));
    return Math.max(...vals, 8);
  }, [data.biomes]);

  const minLogMcap = useMemo(() => {
    const vals = data.biomes.map((b) => Math.log10(Math.max(b.marketCapUsd, 1e6)));
    return Math.min(...vals, 6.5) - 0.6;
  }, [data.biomes]);

  const maxVelocityPct = useMemo(() => {
    const vals = data.biomes.map((b) => Math.max(0, b.velocityRatio * 100));
    return Math.max(...vals, 1);
  }, [data.biomes]);

  return (
    <div className="w-full text-[#132A1E]">
      {/* Controls Bar: Segmented Sort Pills + Optional Embed Button */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3.5 border-b border-[#C7BEA8]">
        <div
          className="inline-flex items-center rounded-[2px] border border-[#6B786D] bg-[#F7F3E8] p-0.5"
          role="tablist"
          aria-label="Sort narrative biomes"
        >
          {SORT_OPTIONS.map((opt) => {
            const active = sortMode === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setSortMode(opt.id)}
                className={`px-3 py-1 rounded-[2px] text-[12px] font-medium whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B6B4A] ${
                  active
                    ? "bg-[#1B6B4A] text-[#FDFBF5]"
                    : "text-[#3A5044] hover:text-[#132A1E]"
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-3">
          <div className="hidden sm:flex items-center gap-3 font-mono text-[10.5px] text-[#4E6155]">
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-block w-3 h-2 bg-[#1B6B4A]" aria-hidden="true" />
              Positive 24h
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-block w-3 h-2 bg-[#B83227]" aria-hidden="true" />
              Negative 24h
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-block w-3 h-[2px] bg-[#9E6B1E]" aria-hidden="true" />
              Vol/MCap velocity
            </span>
          </div>

          {onEmbed ? (
            <button
              type="button"
              onClick={onEmbed}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[2px] border border-[#6B786D] bg-[#FDFBF5] hover:border-[#1B6B4A] hover:text-[#1B6B4A] text-[#132A1E] font-mono text-[11.5px] font-medium whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B6B4A]"
            >
              <Code2 className="w-3.5 h-3.5" strokeWidth={1.6} />
              Embed
            </button>
          ) : null}
        </div>
      </div>

      {/* Column Headers (Desktop) */}
      {!compact ? (
        <div className="hidden md:grid md:grid-cols-12 gap-3 pt-2.5 pb-1.5 border-b border-[#DDD5C3] font-mono text-[10.5px] uppercase tracking-[0.08em] text-[#4E6155]">
          <div className="md:col-span-3">Narrative Biome</div>
          <div className="md:col-span-4">Capital Canopy (Log MCap) &amp; Velocity</div>
          <div className="md:col-span-2 text-right">24h Shift</div>
          <div className="md:col-span-3 text-right">Top Specimens &amp; 24h Vol</div>
        </div>
      ) : null}

      {/* Ranked Horizontal Editorial Flow Ledger (Zero Gray Background Tracks!) */}
      <div className="divide-y divide-[#DDD5C3]">
        {sortedBiomes.map((biome, index) => {
          const isPositive = biome.marketCapChange24hPct >= 0;
          const logMcap = Math.log10(Math.max(biome.marketCapUsd, 1e6));
          const span = Math.max(maxLogMcap - minLogMcap, 1);
          const barPct = clamp(((logMcap - minLogMcap) / span) * 100, 14, 100);
          const velocityPctVal = Math.max(0, biome.velocityRatio * 100);
          const velocityBarPct = clamp(
            (velocityPctVal / maxVelocityPct) * 100,
            8,
            100
          );
          const barColor = isPositive ? "#1B6B4A" : "#B83227";

          return (
            <div
              key={biome.id}
              className={`grid grid-cols-1 ${
                compact ? "sm:grid-cols-12 py-2.5 gap-2" : "md:grid-cols-12 py-3.5 gap-3"
              } items-center hover:bg-[#F1EBDC]/60 transition-colors px-1`}
            >
              {/* Cols 1-3: Biome Name + Ecological Role */}
              <div className={compact ? "sm:col-span-4" : "md:col-span-3"}>
                <div className="flex items-baseline justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-baseline gap-2">
                      <span className="font-mono text-[11px] text-[#4E6155] tabular-nums">
                        {String(index + 1).padStart(2, "0")}
                      </span>
                      <h3
                        className={`font-display font-semibold leading-tight text-[#132A1E] truncate ${
                          compact ? "text-[16px]" : "text-[19px]"
                        }`}
                      >
                        {biome.name}
                      </h3>
                    </div>
                    {!compact ? (
                      <p className="mt-0.5 text-[12px] leading-snug text-[#4E6155] pl-6">
                        {biome.ecologicalRole}
                      </p>
                    ) : null}
                  </div>

                  {/* Mobile inline delta pill */}
                  <span
                    className={`md:hidden shrink-0 inline-flex items-center px-2 py-0.5 rounded-full text-[11.5px] font-semibold tabular-nums border ${
                      isPositive
                        ? "bg-[#E4EFE8] text-[#145339] border-[#1B6B4A]/30"
                        : "bg-[#F7E4E1] text-[#9C261D] border-[#B83227]/35"
                    }`}
                  >
                    {formatPct(biome.marketCapChange24hPct, {
                      signed: true,
                      decimals: 2,
                    })}
                  </span>
                </div>
              </div>

              {/* Cols 4-7: Log-Scaled Ink Flow Bar (ZERO Gray Track) + Brass Velocity Hairline */}
              <div className={compact ? "sm:col-span-4" : "md:col-span-4"}>
                <div className="flex items-center gap-2.5">
                  <div className="flex-1 min-w-0">
                    <div
                      className="h-[10px] transition-[width] duration-300"
                      style={{
                        width: `${barPct.toFixed(1)}%`,
                        backgroundColor: barColor,
                      }}
                    />
                  </div>
                  <span className="font-body text-[13px] font-semibold tabular-nums text-[#132A1E] shrink-0">
                    {formatCompactUsd(biome.marketCapUsd)}
                  </span>
                </div>

                {/* Brass Velocity Hairline + Ratio */}
                <div className="mt-1.5 flex items-center gap-2">
                  <div className="flex-1 min-w-0">
                    <div
                      className="h-[1.5px] bg-[#9E6B1E]"
                      style={{ width: `${velocityBarPct.toFixed(1)}%` }}
                    />
                  </div>
                  <span className="font-mono text-[10.5px] text-[#7D5314] tabular-nums shrink-0">
                    Vol/MCap {velocityPctVal.toFixed(1)}%
                  </span>
                </div>
              </div>

              {/* Cols 8-9: 24h Delta Pill (Desktop) */}
              <div
                className={`hidden ${
                  compact ? "sm:flex sm:col-span-2" : "md:flex md:col-span-2"
                } justify-end`}
              >
                <span
                  className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[12px] font-semibold tabular-nums border ${
                    isPositive
                      ? "bg-[#E4EFE8] text-[#145339] border-[#1B6B4A]/30"
                      : "bg-[#F7E4E1] text-[#9C261D] border-[#B83227]/35"
                  }`}
                >
                  {formatPct(biome.marketCapChange24hPct, {
                    signed: true,
                    decimals: 2,
                  })}
                </span>
              </div>

              {/* Cols 10-12: Top-3 Coin Discs + 24h Volume */}
              <div
                className={`${
                  compact ? "sm:col-span-2" : "md:col-span-3"
                } flex items-center justify-between md:justify-end gap-3`}
              >
                <div className="flex items-center -space-x-1.5">
                  {biome.topCoins.slice(0, 3).map((coin, cIdx) =>
                    coin.logoUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        key={`${biome.id}-coin-${cIdx}`}
                        src={coin.logoUrl}
                        alt={coin.name ?? `${biome.name} token ${cIdx + 1}`}
                        width={24}
                        height={24}
                        loading="lazy"
                        className="w-6 h-6 rounded-full border-[1.5px] border-[#FDFBF5] bg-[#EDE7D6] object-cover"
                      />
                    ) : (
                      <span
                        key={`${biome.id}-coin-${cIdx}`}
                        className="inline-flex items-center justify-center w-6 h-6 rounded-full border-[1.5px] border-[#FDFBF5] bg-[#EDE7D6] font-mono text-[9px] text-[#3A5044]"
                      >
                        {(coin.name ?? biome.name).slice(0, 2).toUpperCase()}
                      </span>
                    )
                  )}
                </div>

                {!compact ? (
                  <div className="text-right tabular-nums">
                    <div className="text-[13px] font-semibold text-[#132A1E]">
                      {formatCompactUsd(biome.volume24hUsd)}
                    </div>
                    <div className="font-mono text-[10px] text-[#4E6155]">
                      24h vol
                    </div>
                  </div>
                ) : null}
              </div>
            </div>
          );
        })}
      </div>

      {/* Source Footnote */}
      {!compact ? (
        <div className="mt-3 pt-2.5 border-t border-[#DDD5C3] flex flex-wrap items-center justify-between gap-2 text-[11.5px] text-[#4E6155]">
          <span>
            Source:{" "}
            <a
              href="https://www.coingecko.com/en/api"
              target="_blank"
              rel="noopener noreferrer"
              className="underline decoration-[#C7BEA8] hover:text-[#1B6B4A]"
            >
              CoinGecko /coins/categories
            </a>{" "}
            (8 verified populated Solana narrative sectors; log-scaled bars).
          </span>
          <span className="font-mono text-[10.5px]">
            VELOCITY = 24H VOL / MCAP
          </span>
        </div>
      ) : null}
    </div>
  );
}
