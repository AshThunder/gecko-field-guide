import React from "react";
import type { DexHabitatCensusData } from "@/lib/types";
import { formatCompactUsd, formatNumber, formatPct } from "@/lib/format";

export interface DexHabitatStripProps {
  data: DexHabitatCensusData;
}

const HABITAT_SUBTITLES: Record<string, string> = {
  pumpswap: "Launchpad Nursery",
  "pump-fun": "Launchpad Nursery",
  meteora: "Dynamic Liquidity Reef",
  raydium: "Open-Water AMM",
  orca: "Concentrated Basin",
};

function getHabitatSubtitle(dexId: string, dexName: string): string {
  const key = dexId.toLowerCase();
  for (const [match, subtitle] of Object.entries(HABITAT_SUBTITLES)) {
    if (key.includes(match) || dexName.toLowerCase().includes(match)) {
      return subtitle;
    }
  }
  return "Solana Liquidity Basin";
}

export function DexHabitatStrip({ data }: DexHabitatStripProps) {
  const habitats = data.habitats.slice(0, 4);
  const maxShare = Math.max(...habitats.map((h) => h.marketShareVolPct), 1);

  if (habitats.length === 0) {
    return (
      <div className="py-6 text-center text-[14px] text-[#4E6155]">
        Solana DEX habitat telemetry is currently refreshing.
      </div>
    );
  }

  return (
    <div className="w-full text-[#132A1E]">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-[#C7BEA8]">
        {habitats.map((dex) => {
          const barPct = Math.max(
            12,
            Math.min(100, (dex.marketShareVolPct / maxShare) * 100)
          );
          const subtitle = getHabitatSubtitle(dex.dexId, dex.dexName);

          return (
            <div
              key={dex.dexId}
              className="p-5 flex flex-col justify-between gap-4 bg-[#FDFBF5]"
            >
              {/* Top: DEX Name & Ecological Habitat Subtitle */}
              <div>
                <h3 className="font-display text-[23px] font-semibold leading-tight text-[#132A1E]">
                  {dex.dexName}
                </h3>
                <p className="mt-0.5 font-mono text-[10.5px] uppercase tracking-[0.08em] text-[#4E6155]">
                  {subtitle}
                </p>
              </div>

              {/* Hero Metric: Volume Share + Crisp 3px Coastal Slate Ink Underline (Zero Gray Track) */}
              <div className="tabular-nums">
                <div className="font-mono text-[10px] uppercase tracking-[0.08em] text-[#4E6155]">
                  24h Volume Share
                </div>
                <div className="mt-0.5 font-display text-[36px] font-semibold leading-[1.05] text-[#2E5D66]">
                  {formatPct(dex.marketShareVolPct, { decimals: 1 })}
                </div>
                <div className="mt-2 w-full">
                  <div
                    className="h-[3px] bg-[#2E5D66]"
                    style={{ width: `${barPct.toFixed(1)}%` }}
                  />
                </div>
              </div>

              {/* 3 Aligned Empirical Key-Value Rows */}
              <dl className="space-y-2 border-t border-[#DDD5C3] pt-3 text-[13px] tabular-nums">
                <div className="flex items-baseline justify-between gap-2">
                  <dt className="text-[#4E6155]">Censused Pools</dt>
                  <dd className="font-semibold text-[#132A1E]">
                    {formatNumber(dex.poolCount)}
                  </dd>
                </div>
                <div className="flex items-baseline justify-between gap-2">
                  <dt className="text-[#4E6155]">Median Reserve</dt>
                  <dd className="font-semibold text-[#132A1E]">
                    {formatCompactUsd(dex.medianReserveUsd)}
                  </dd>
                </div>
                <div className="flex items-baseline justify-between gap-2">
                  <dt className="text-[#4E6155]">Avg Traders (24h)</dt>
                  <dd className="font-semibold text-[#132A1E]">
                    {formatNumber(Math.round(dex.avgUniqueTraders24h))}
                  </dd>
                </div>
              </dl>

              {/* Bottom Micro-Rule: Total 24h Volume */}
              <div className="border-t border-[#C7BEA8] pt-2.5 flex items-baseline justify-between gap-2 tabular-nums">
                <span className="font-mono text-[10.5px] uppercase tracking-[0.08em] text-[#4E6155]">
                  Total 24h Vol
                </span>
                <span className="text-[13.5px] font-semibold text-[#132A1E]">
                  {formatCompactUsd(dex.totalVolume24hUsd)}
                </span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Attribution Micro-Footer */}
      <div className="px-5 py-2.5 border-t border-[#C7BEA8] bg-[#F7F3E8]/70 flex flex-wrap items-center justify-between gap-2 text-[11.5px] text-[#4E6155]">
        <span>
          Source:{" "}
          <a
            href="https://www.geckoterminal.com/solana/pools"
            target="_blank"
            rel="noopener noreferrer"
            className="underline decoration-[#C7BEA8] hover:text-[#1B6B4A]"
          >
            GeckoTerminal &amp; CoinGecko Solana DEX Pools
          </a>
        </span>
        <span className="font-mono text-[10.5px]">
          SOLANA HABITAT CENSUS
        </span>
      </div>
    </div>
  );
}
