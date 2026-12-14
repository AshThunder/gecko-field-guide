"use client";

import React, { useId, useState } from "react";
import { ChevronDown, ChevronUp, Code2, ExternalLink } from "lucide-react";
import type {
  LeviathanCensusData,
  LeviathanCoin,
  RwaSpreadRecord,
  TreasuryEntitySummary,
  TreasuryFiling,
  TreasuryHoldingPoint,
} from "@/lib/types";
import {
  formatCompactUsd,
  formatDateShort,
  formatNumber,
  formatPct,
  formatUsd,
} from "@/lib/format";

export interface LeviathanAtlasProps {
  data: LeviathanCensusData;
  onCoinChange?: (coin: "solana" | "bitcoin" | "ethereum") => void;
  loadingCoin?: boolean;
  onEmbed?: () => void;
  compact?: boolean;
}

interface ExpandedTreasuryDetail {
  holdingChart: TreasuryHoldingPoint[];
  recentFilings: TreasuryFiling[];
  mNav: number | null;
  holdingsPerShare: number | null;
  loading: boolean;
  error: string | null;
}

const COIN_TABS: { id: LeviathanCoin; ticker: string; label: string }[] = [
  { id: "solana", ticker: "SOL", label: "Solana (SOL)" },
  { id: "bitcoin", ticker: "BTC", label: "Bitcoin (BTC)" },
  { id: "ethereum", ticker: "ETH", label: "Ethereum (ETH)" },
];

const COIN_TICKER: Record<LeviathanCoin, string> = {
  solana: "SOL",
  bitcoin: "BTC",
  ethereum: "ETH",
};

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function MNavParityGauge({ mNav }: { mNav: number | null }) {
  if (mNav === null || !Number.isFinite(mNav) || mNav <= 0) {
    return (
      <span className="font-mono text-[11.5px] text-[#4E6155]">N/A</span>
    );
  }

  const pct = (clamp(mNav, 0, 2) / 2) * 100;
  const color =
    mNav < 0.85 ? "#B83227" : mNav <= 1.15 ? "#9E6B1E" : "#1B6B4A";
  const textColor =
    mNav < 0.85 ? "text-[#9C261D]" : mNav <= 1.15 ? "text-[#7D5314]" : "text-[#145339]";

  return (
    <div className="inline-flex items-center gap-2.5 tabular-nums">
      <div
        className="relative w-[92px] h-5 flex items-center shrink-0"
        title={`mNAV: ${mNav.toFixed(2)}x vs 1.0x parity`}
      >
        {/* Horizontal calibrated hairline */}
        <div className="w-full h-[1px] bg-[#C7BEA8]" />
        {/* 0x and 2x end ticks */}
        <div className="absolute left-0 top-1.5 w-[1px] h-2 bg-[#6B786D]" />
        <div className="absolute right-0 top-1.5 w-[1px] h-2 bg-[#6B786D]" />
        {/* 1.0x Parity vertical notch */}
        <div
          className="absolute top-0.5 w-[1.5px] h-4 bg-[#132A1E]"
          style={{ left: "50%" }}
        />
        {/* Diamond mNAV Marker */}
        <span
          className="absolute top-1/2 w-2.5 h-2.5 -translate-x-1/2 -translate-y-1/2 rotate-45 border border-[#FDFBF5]"
          style={{ left: `${pct.toFixed(1)}%`, backgroundColor: color }}
        />
      </div>
      <span className={`font-mono text-[12px] font-semibold w-[42px] text-right ${textColor}`}>
        {mNav.toFixed(2)}x
      </span>
    </div>
  );
}

function AccumulationSvgCurve({
  points,
  ticker,
}: {
  points: TreasuryHoldingPoint[];
  ticker: string;
}) {
  const reactId = useId();
  const fillId = `treasury-fill-${reactId.replace(/[^a-zA-Z0-9]/g, "")}`;

  const valid = points
    .filter((p) => Number.isFinite(p.ts) && Number.isFinite(p.holdings) && p.holdings >= 0)
    .sort((a, b) => a.ts - b.ts);

  if (valid.length < 2) {
    return (
      <div className="border border-[#C7BEA8] bg-[#FDFBF5] p-4 text-center">
        <p className="font-display italic text-[15px] text-[#3A5044]">
          365-day accumulation curve unavailable for this treasury filing record.
        </p>
      </div>
    );
  }

  const W = 400;
  const H = 132;
  const PAD = { top: 14, right: 12, bottom: 24, left: 12 };
  const plotW = W - PAD.left - PAD.right;
  const plotH = H - PAD.top - PAD.bottom;

  const holdingsVals = valid.map((p) => p.holdings);
  const minH = Math.min(...holdingsVals);
  const maxH = Math.max(...holdingsVals);
  const spanH = maxH - minH || maxH * 0.1 || 1;

  const minTs = valid[0].ts;
  const maxTs = valid[valid.length - 1].ts;
  const spanTs = maxTs - minTs || 1;

  const coords = valid.map((p) => ({
    x: PAD.left + ((p.ts - minTs) / spanTs) * plotW,
    y: PAD.top + plotH - ((p.holdings - minH) / spanH) * plotH,
    p,
  }));

  // Step-line path capturing corporate treasury accumulation steps faithfully
  let stepPath = `M ${coords[0].x.toFixed(1)} ${coords[0].y.toFixed(1)}`;
  for (let i = 1; i < coords.length; i++) {
    stepPath += ` L ${coords[i].x.toFixed(1)} ${coords[i - 1].y.toFixed(1)} L ${coords[i].x.toFixed(1)} ${coords[i].y.toFixed(1)}`;
  }

  const first = coords[0];
  const last = coords[coords.length - 1];
  const areaPath = `${stepPath} L ${last.x.toFixed(1)} ${(PAD.top + plotH).toFixed(1)} L ${first.x.toFixed(1)} ${(PAD.top + plotH).toFixed(1)} Z`;

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      className="w-full h-auto block border border-[#C7BEA8] bg-[#FDFBF5] select-none"
      role="img"
      aria-label={`365-day ${ticker} holdings accumulation from ${formatNumber(valid[0].holdings)} to ${formatNumber(valid[valid.length - 1].holdings)} ${ticker}`}
    >
      <defs>
        <linearGradient id={fillId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#2E5D66" stopOpacity="0.24" />
          <stop offset="100%" stopColor="#2E5D66" stopOpacity="0.02" />
        </linearGradient>
      </defs>

      <line
        x1={PAD.left}
        y1={PAD.top}
        x2={W - PAD.right}
        y2={PAD.top}
        stroke="#C7BEA8"
        strokeWidth="0.7"
        strokeDasharray="3 3"
      />
      <line
        x1={PAD.left}
        y1={PAD.top + plotH}
        x2={W - PAD.right}
        y2={PAD.top + plotH}
        stroke="#C7BEA8"
        strokeWidth="0.9"
      />

      <path d={areaPath} fill={`url(#${fillId})`} />
      <path
        d={stepPath}
        fill="none"
        stroke="#2E5D66"
        strokeWidth="1.75"
        strokeLinejoin="round"
      />
      <circle
        cx={last.x}
        cy={last.y}
        r="3"
        fill="#2E5D66"
        stroke="#FDFBF5"
        strokeWidth="1.2"
      />

      <text
        x={PAD.left}
        y={H - 6}
        textAnchor="start"
        fontFamily="ui-monospace, monospace"
        fontSize="9"
        fill="#4E6155"
      >
        {formatDateShort(minTs)} ({formatNumber(valid[0].holdings)} {ticker})
      </text>
      <text
        x={W - PAD.right}
        y={H - 6}
        textAnchor="end"
        fontFamily="ui-monospace, monospace"
        fontSize="9"
        fill="#132A1E"
      >
        {formatDateShort(maxTs)} ({formatNumber(valid[valid.length - 1].holdings)}{" "}
        {ticker})
      </text>
    </svg>
  );
}

function MiniSpreadBeam({ spreadPct }: { spreadPct: number | null }) {
  const tilt = clamp((spreadPct ?? 0) * 6, -15, 15);
  return (
    <svg
      viewBox="0 0 32 18"
      width={28}
      height={16}
      className="shrink-0"
      aria-hidden="true"
    >
      <polygon points="16,11 12,17 20,17" fill="#F5EBD6" stroke="#9E6B1E" strokeWidth="1" />
      <g transform={`rotate(${tilt.toFixed(1)} 16 10)`}>
        <line
          x1="4"
          y1="10"
          x2="28"
          y2="10"
          stroke="#132A1E"
          strokeWidth="1.4"
          strokeLinecap="round"
        />
        <circle cx="5" cy="10" r="1.5" fill="#4E6155" />
        <circle cx="27" cy="10" r="1.5" fill="#9E6B1E" />
      </g>
      <circle cx="16" cy="10" r="1.6" fill="#9E6B1E" />
    </svg>
  );
}

function RwaSpreadCell({ item }: { item: RwaSpreadRecord }) {
  const spread = item.spreadPct;
  const isDiscount = spread !== null && spread < -0.05;
  const isPremium = spread !== null && spread > 0.05;
  const badgeClass = isDiscount
    ? "bg-[#E3EEF0] text-[#224B54] border-[#2E5D66]/35"
    : isPremium
      ? "bg-[#F5EBD6] text-[#734B10] border-[#9E6B1E]/40"
      : "bg-[#E4EFE8] text-[#145339] border-[#1B6B4A]/35";
  const badgeWord = isDiscount ? "Discount" : isPremium ? "Premium" : "Parity";

  return (
    <div className="relative bg-[#FDFBF5] border border-[#C7BEA8] p-3.5 flex flex-col justify-between gap-2.5">
      <div className="pointer-events-none absolute inset-[3px] border border-[#DDD5C3]" />

      {/* Top row: Icon + Name + Asset Type + Mini Balance Beam */}
      <div className="relative flex items-start justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          {item.logoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={item.logoUrl}
              alt={item.name}
              width={22}
              height={22}
              loading="lazy"
              className="w-[22px] h-[22px] rounded-full border border-[#C7BEA8] bg-[#EDE7D6] object-cover shrink-0"
            />
          ) : (
            <span className="w-[22px] h-[22px] rounded-full border border-[#C7BEA8] bg-[#F5EBD6] inline-flex items-center justify-center font-mono text-[9px] font-semibold text-[#7D5314] shrink-0">
              {item.symbol.slice(0, 2).toUpperCase()}
            </span>
          )}
          <div className="min-w-0">
            <div className="font-display text-[17px] font-semibold leading-tight text-[#132A1E] truncate">
              {item.name}
            </div>
            <div className="flex items-center gap-1.5 mt-0.5">
              <span className="font-mono text-[10px] uppercase text-[#4E6155]">
                {item.symbol}
              </span>
              <span className="px-1.5 py-0 rounded-full bg-[#EDE7D6] font-mono text-[9.5px] uppercase text-[#3A5044]">
                {item.assetType}
              </span>
            </div>
          </div>
        </div>
        <MiniSpreadBeam spreadPct={spread} />
      </div>

      {/* Middle 2-Column Benchmark vs On-Chain Spot Comparison */}
      <div className="relative grid grid-cols-2 gap-2 pt-2 border-t border-[#DDD5C3] tabular-nums">
        <div>
          <div className="font-mono text-[9.5px] uppercase tracking-[0.06em] text-[#4E6155]">
            TradFi Bench
          </div>
          <div className="text-[13.5px] font-semibold text-[#132A1E]">
            {formatUsd(item.benchmarkPriceUsd)}
          </div>
        </div>
        <div className="border-l border-[#DDD5C3] pl-2">
          <div className="font-mono text-[9.5px] uppercase tracking-[0.06em] text-[#4E6155]">
            On-Chain Spot
          </div>
          <div className="text-[13.5px] font-semibold text-[#132A1E]">
            {formatUsd(item.spotPriceUsd)}
          </div>
        </div>
      </div>

      {/* Bottom Row: Spread Pill + Tokenized MCap */}
      <div className="relative flex items-center justify-between gap-2 pt-1.5 border-t border-[#DDD5C3] tabular-nums">
        <span
          className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold border ${badgeClass}`}
        >
          {spread !== null
            ? `${formatPct(spread, { signed: true, decimals: 2 })} ${badgeWord}`
            : "Live Spot"}
        </span>
        <span className="font-mono text-[10.5px] text-[#4E6155]">
          {item.tokenizedMarketCapUsd
            ? `MCap ${formatCompactUsd(item.tokenizedMarketCapUsd)}`
            : "RWA Pool"}
        </span>
      </div>
    </div>
  );
}

export function LeviathanAtlas({
  data,
  onCoinChange,
  loadingCoin = false,
  onEmbed,
  compact = false,
}: LeviathanAtlasProps) {
  const [showAll, setShowAll] = useState(false);
  const [expandedKey, setExpandedKey] = useState<string | null>(null);
  const [detailsCache, setDetailsCache] = useState<
    Record<string, ExpandedTreasuryDetail>
  >({});

  const ticker = COIN_TICKER[data.coin];
  const defaultLimit = compact ? 6 : 8;
  const visibleEntities =
    !compact && showAll ? data.entities : data.entities.slice(0, defaultLimit);

  const handleToggleRow = async (entity: TreasuryEntitySummary) => {
    const cacheKey = `${data.coin}:${entity.entityId}`;
    if (expandedKey === cacheKey) {
      setExpandedKey(null);
      return;
    }

    setExpandedKey(cacheKey);

    if (detailsCache[cacheKey] && !detailsCache[cacheKey].error) {
      return;
    }

    // Seed immediately with any pre-hydrated chart/filings while fetching full live detail
    const hasPreloaded =
      entity.holdingChart.length > 1 || entity.recentFilings.length > 0;
    if (hasPreloaded) {
      setDetailsCache((prev) => ({
        ...prev,
        [cacheKey]: {
          holdingChart: entity.holdingChart,
          recentFilings: entity.recentFilings,
          mNav: entity.mNav,
          holdingsPerShare: entity.holdingsPerShare,
          loading: false,
          error: null,
        },
      }));
      return;
    }

    setDetailsCache((prev) => ({
      ...prev,
      [cacheKey]: {
        holdingChart: [],
        recentFilings: [],
        mNav: entity.mNav,
        holdingsPerShare: entity.holdingsPerShare,
        loading: true,
        error: null,
      },
    }));

    try {
      const res = await fetch(
        `/api/atlas/treasury/${encodeURIComponent(entity.entityId)}?coin=${data.coin}`
      );
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      const json = (await res.json()) as {
        holdingChart?: TreasuryHoldingPoint[];
        recentFilings?: TreasuryFiling[];
        mNav?: number | null;
        holdingsPerShare?: number | null;
        entity?: Partial<TreasuryEntitySummary>;
      };

      const chart = json.holdingChart ?? json.entity?.holdingChart ?? [];
      const filings = json.recentFilings ?? json.entity?.recentFilings ?? [];
      const mNav = json.mNav ?? json.entity?.mNav ?? entity.mNav;
      const holdingsPerShare =
        json.holdingsPerShare ??
        json.entity?.holdingsPerShare ??
        entity.holdingsPerShare;

      setDetailsCache((prev) => ({
        ...prev,
        [cacheKey]: {
          holdingChart: chart,
          recentFilings: filings,
          mNav,
          holdingsPerShare,
          loading: false,
          error: null,
        },
      }));
    } catch {
      setDetailsCache((prev) => ({
        ...prev,
        [cacheKey]: {
          holdingChart: entity.holdingChart,
          recentFilings: entity.recentFilings,
          mNav: entity.mNav,
          holdingsPerShare: entity.holdingsPerShare,
          loading: false,
          error: "Could not load 365-day chart and filings right now.",
        },
      }));
    }
  };

  const rwaVisible = compact
    ? data.rwaSpreads.slice(0, 4)
    : data.rwaSpreads.slice(0, 8);

  return (
    <div className="w-full text-[#132A1E]">
      {/* Top Toolbar: SOL / BTC / ETH Switcher + Optional Embed Button */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3.5 border-b border-[#C7BEA8]">
        <div
          className="inline-flex items-center rounded-[2px] border border-[#6B786D] bg-[#F7F3E8] p-0.5"
          role="tablist"
          aria-label="Select treasury reserve asset"
        >
          {COIN_TABS.map((tab) => {
            const active = data.coin === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                disabled={loadingCoin}
                onClick={() => {
                  if (onCoinChange && tab.id !== data.coin) {
                    setExpandedKey(null);
                    setShowAll(false);
                    onCoinChange(tab.id);
                  }
                }}
                className={`px-3 py-1 rounded-[2px] text-[12px] font-semibold whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B6B4A] ${
                  active
                    ? "bg-[#1B6B4A] text-[#FDFBF5]"
                    : "text-[#3A5044] hover:text-[#132A1E] disabled:opacity-50"
                }`}
              >
                {compact ? tab.ticker : tab.label}
              </button>
            );
          })}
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

      {/* 3-Stat Unboxed Editorial Totals Ribbon */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 py-4 border-b border-[#C7BEA8] tabular-nums">
        <div>
          <div className="font-mono text-[10.5px] uppercase tracking-[0.1em] text-[#4E6155]">
            Public Companies ({ticker})
          </div>
          <div className="mt-0.5 font-display text-[30px] font-semibold leading-tight text-[#132A1E]">
            {formatNumber(data.totalCompanies)}
          </div>
        </div>
        <div className="sm:border-l sm:border-[#C7BEA8] sm:pl-4">
          <div className="font-mono text-[10.5px] uppercase tracking-[0.1em] text-[#4E6155]">
            Corporate Holdings
          </div>
          <div className="mt-0.5 flex flex-wrap items-baseline gap-2">
            <span className="font-display text-[30px] font-semibold leading-tight text-[#132A1E]">
              {formatNumber(data.totalHoldings)} {ticker}
            </span>
            <span className="font-mono text-[11.5px] text-[#2E5D66]">
              ({formatPct(data.pctOfSupply)} of supply)
            </span>
          </div>
        </div>
        <div className="sm:border-l sm:border-[#C7BEA8] sm:pl-4">
          <div className="font-mono text-[10.5px] uppercase tracking-[0.1em] text-[#4E6155]">
            Treasury Market Value
          </div>
          <div className="mt-0.5 font-display text-[30px] font-semibold leading-tight text-[#132A1E]">
            {formatCompactUsd(data.totalValueUsd)}
          </div>
        </div>
      </div>

      {/* Zone A: Public Corporate Treasury Ledger */}
      <div className="relative mt-2 w-full min-w-0 overflow-x-auto">
        {loadingCoin ? (
          <div className="space-y-2 py-3" aria-busy="true" aria-label="Loading corporate treasury ledger">
            {[0, 1, 2, 3, 4].map((row) => (
              <div
                key={row}
                className="h-11 w-full bg-[#EDE7D6] border border-[#DDD5C3] animate-pulse motion-reduce:animate-none"
              />
            ))}
          </div>
        ) : visibleEntities.length === 0 ? (
          <div className="py-8 text-center text-[14px] text-[#4E6155]">
            No public treasury entities available for {ticker} right now.
          </div>
        ) : (
          <table className="w-full table-auto border-collapse text-left">
            <thead>
              <tr className="border-b border-[#C7BEA8] font-mono text-[10.5px] uppercase tracking-[0.08em] text-[#4E6155]">
                <th className="py-2.5 pr-2 sm:pr-3 font-medium">
                  Entity &amp; Ticker
                </th>
                <th className="py-2.5 px-2 sm:px-3 font-medium text-right">
                  Holdings
                </th>
                <th className="hidden sm:table-cell py-2.5 px-3 font-medium text-right">
                  Current Value
                </th>
                <th className="hidden md:table-cell py-2.5 px-3 font-medium text-right">
                  mNAV vs 1.0x Parity
                </th>
                <th className="py-2.5 pl-2 sm:pl-3 font-medium text-right">
                  Filings
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#DDD5C3] text-[13px] sm:text-[13.5px] tabular-nums">
              {visibleEntities.map((entity) => {
                const cacheKey = `${data.coin}:${entity.entityId}`;
                const isExpanded = expandedKey === cacheKey;
                const detail = detailsCache[cacheKey];
                const effectiveMNav = detail?.mNav ?? entity.mNav;
                const effectivePerShare =
                  detail?.holdingsPerShare ?? entity.holdingsPerShare;
                const mobileMNavColor =
                  effectiveMNav !== null && effectiveMNav > 0
                    ? effectiveMNav < 0.85
                      ? "text-[#9C261D]"
                      : effectiveMNav <= 1.15
                        ? "text-[#7D5314]"
                        : "text-[#145339]"
                    : "text-[#4E6155]";

                return (
                  <React.Fragment key={cacheKey}>
                    <tr
                      className={`transition-colors ${
                        isExpanded ? "bg-[#EDE7D6]/60" : "hover:bg-[#F1EBDC]/70"
                      }`}
                    >
                      <td className="py-3 pr-2 sm:pr-3 align-middle min-w-0">
                        <div className="font-semibold text-[#132A1E] leading-snug break-words">
                          {entity.name}
                        </div>
                        <div className="mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 font-mono text-[10.5px] sm:text-[11px] text-[#4E6155]">
                          <span>{entity.symbol || "PUBLIC"}</span>
                          {entity.country ? (
                            <>
                              <span>|</span>
                              <span>{entity.country}</span>
                            </>
                          ) : null}
                          <span className="sm:hidden">
                            | {formatCompactUsd(entity.totalValueUsd)}
                          </span>
                          {effectiveMNav !== null && effectiveMNav > 0 ? (
                            <span className={`md:hidden font-semibold ${mobileMNavColor}`}>
                              | mNAV {effectiveMNav.toFixed(2)}x
                            </span>
                          ) : null}
                        </div>
                      </td>

                      <td className="py-3 px-2 sm:px-3 text-right align-middle whitespace-nowrap">
                        <div className="font-semibold text-[#132A1E]">
                          {formatNumber(entity.totalHoldings)} {ticker}
                        </div>
                        <div className="font-mono text-[10.5px] sm:text-[11px] text-[#4E6155]">
                          {formatPct(entity.pctOfSupply)}
                        </div>
                      </td>

                      <td className="hidden sm:table-cell py-3 px-3 text-right align-middle whitespace-nowrap">
                        <div className="font-semibold text-[#132A1E]">
                          {formatCompactUsd(entity.totalValueUsd)}
                        </div>
                        {entity.entryValueUsd !== null &&
                        entity.entryValueUsd > 0 ? (
                          <div className="font-mono text-[10.5px] text-[#4E6155]">
                            Entry {formatCompactUsd(entity.entryValueUsd)}
                          </div>
                        ) : null}
                      </td>

                      <td className="hidden md:table-cell py-3 px-3 text-right align-middle whitespace-nowrap">
                        <MNavParityGauge mNav={effectiveMNav} />
                      </td>

                      <td className="py-3 pl-2 sm:pl-3 text-right align-middle whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => handleToggleRow(entity)}
                          aria-expanded={isExpanded}
                          className="inline-flex items-center gap-1 px-2 sm:px-2.5 py-1 rounded-[2px] border border-[#6B786D] bg-[#FDFBF5] hover:border-[#1B6B4A] hover:text-[#1B6B4A] text-[11px] sm:text-[11.5px] font-medium text-[#132A1E] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B6B4A]"
                        >
                          <span>{isExpanded ? "Close" : "Inspect"}</span>
                          {isExpanded ? (
                            <ChevronUp className="w-3.5 h-3.5" strokeWidth={1.6} />
                          ) : (
                            <ChevronDown className="w-3.5 h-3.5" strokeWidth={1.6} />
                          )}
                        </button>
                      </td>
                    </tr>

                    {isExpanded ? (
                      <tr>
                        <td colSpan={5} className="p-0">
                          <div className="bg-[#EDE7D6]/55 border-t border-[#C7BEA8] p-4 md:p-5">
                            {detail?.loading ? (
                              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <div className="h-32 bg-[#FDFBF5]/80 border border-[#C7BEA8] animate-pulse motion-reduce:animate-none" />
                                <div className="h-32 bg-[#FDFBF5]/80 border border-[#C7BEA8] animate-pulse motion-reduce:animate-none" />
                              </div>
                            ) : (
                              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                                {/* Left 6 Cols: 365-Day Holdings Accumulation SVG Curve */}
                                <div className="lg:col-span-6">
                                  <div className="flex items-baseline justify-between gap-2 pb-2">
                                    <h4 className="font-display text-[17px] font-semibold text-[#132A1E]">
                                      365-Day {ticker} Accumulation Curve
                                    </h4>
                                    {effectivePerShare !== null &&
                                    effectivePerShare > 0 ? (
                                      <span className="font-mono text-[11px] text-[#3A5044]">
                                        {effectivePerShare.toFixed(4)} {ticker}/share
                                      </span>
                                    ) : null}
                                  </div>
                                  <AccumulationSvgCurve
                                    points={detail?.holdingChart ?? entity.holdingChart}
                                    ticker={ticker}
                                  />
                                  {detail?.error ? (
                                    <p className="mt-1.5 text-[11.5px] text-[#9C261D]">
                                      {detail.error}
                                    </p>
                                  ) : null}
                                </div>

                                {/* Right 6 Cols: Verified SEC Form 8-K & Corporate Filings */}
                                <div className="lg:col-span-6">
                                  <div className="flex items-baseline justify-between gap-2 pb-2">
                                    <h4 className="font-display text-[17px] font-semibold text-[#132A1E]">
                                      Verified Treasury Filings (SEC / Press)
                                    </h4>
                                    <span className="font-mono text-[10.5px] text-[#4E6155]">
                                      COINGECKO AUDIT TRAIL
                                    </span>
                                  </div>
                                  {(detail?.recentFilings ?? entity.recentFilings)
                                    .length === 0 ? (
                                    <div className="border border-[#C7BEA8] bg-[#FDFBF5] p-4 text-[13px] text-[#4E6155]">
                                      No individual Form 8-K or transaction filings
                                      indexed for this treasury entity yet.
                                    </div>
                                  ) : (
                                    <div className="border border-[#C7BEA8] bg-[#FDFBF5] divide-y divide-[#DDD5C3]">
                                      {(
                                        detail?.recentFilings ??
                                        entity.recentFilings
                                      )
                                        .slice(0, 5)
                                        .map((filing, fIdx) => (
                                          <div
                                            key={`${cacheKey}-f-${fIdx}`}
                                            className="px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-[12.5px]"
                                          >
                                            <div className="flex items-center gap-2 min-w-0">
                                              <span className="font-mono text-[11px] text-[#4E6155] shrink-0">
                                                {formatDateShort(filing.date)}
                                              </span>
                                              <span className="px-2 py-0.5 rounded-full bg-[#EDE7D6] font-mono text-[10px] uppercase text-[#132A1E]">
                                                {filing.type}
                                              </span>
                                              <span className="font-semibold text-[#132A1E] tabular-nums">
                                                {filing.amount > 0 ? "+" : ""}
                                                {formatNumber(filing.amount)} {ticker}
                                              </span>
                                              {filing.valueUsd !== null &&
                                              filing.valueUsd > 0 ? (
                                                <span className="text-[11.5px] text-[#4E6155] tabular-nums">
                                                  ({formatCompactUsd(filing.valueUsd)})
                                                </span>
                                              ) : null}
                                            </div>
                                            {filing.sourceUrl ? (
                                              <a
                                                href={filing.sourceUrl}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                className="inline-flex items-center gap-1 font-mono text-[11px] font-medium text-[#1B6B4A] hover:underline shrink-0"
                                              >
                                                View Filing
                                                <ExternalLink
                                                  className="w-3 h-3"
                                                  strokeWidth={1.6}
                                                />
                                              </a>
                                            ) : null}
                                          </div>
                                        ))}
                                    </div>
                                  )}
                                </div>
                              </div>
                            )}
                          </div>
                        </td>
                      </tr>
                    ) : null}
                  </React.Fragment>
                );
              })}
            </tbody>
          </table>
        )}

        {/* Show All Disclosure Button */}
        {!compact && data.entities.length > 8 ? (
          <div className="pt-3 flex justify-center border-t border-[#DDD5C3]">
            <button
              type="button"
              onClick={() => setShowAll((prev) => !prev)}
              className="px-4 py-1.5 rounded-[2px] border border-[#6B786D] bg-[#FDFBF5] hover:border-[#1B6B4A] hover:text-[#1B6B4A] text-[12.5px] font-medium text-[#132A1E] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B6B4A]"
            >
              {showAll
                ? "Collapse to top 8 treasuries"
                : `Show all ${data.entities.length} corporate treasuries`}
            </button>
          </div>
        ) : null}
      </div>

      {/* Zone B: Live TradFi vs. Tokenized On-Chain RWA Spread Strip */}
      {rwaVisible.length > 0 ? (
        <div className={compact ? "mt-5 pt-4 border-t border-[#C7BEA8]" : "mt-7 pt-5 border-t border-[#C7BEA8]"}>
          <div className="flex flex-wrap items-baseline justify-between gap-2 mb-3.5">
            <div>
              <h3
                className={`font-display font-semibold text-[#132A1E] ${
                  compact ? "text-[18px]" : "text-[22px]"
                }`}
              >
                Live TradFi vs. Tokenized On-Chain Spreads
              </h3>
              {!compact ? (
                <p className="text-[13px] text-[#3A5044]">
                  Comparing CoinGecko TradFi benchmark prices against live 24/7
                  tokenized on-chain spot across equities and commodities.
                </p>
              ) : null}
            </div>
            <span className="font-mono text-[10.5px] uppercase tracking-[0.08em] text-[#4E6155]">
              COINGECKO RWA BENCHMARKS
            </span>
          </div>

          <div
            className={`grid gap-3.5 ${
              compact
                ? "grid-cols-1 sm:grid-cols-2"
                : "grid-cols-1 sm:grid-cols-2 lg:grid-cols-4"
            }`}
          >
            {rwaVisible.map((item) => (
              <RwaSpreadCell key={item.id} item={item} />
            ))}
          </div>
        </div>
      ) : null}

      {/* Attribution Footnote */}
      {!compact ? (
        <div className="mt-4 pt-2.5 border-t border-[#DDD5C3] text-[11.5px] text-[#4E6155]">
          Source:{" "}
          <a
            href="https://www.coingecko.com/en/api"
            target="_blank"
            rel="noopener noreferrer"
            className="underline decoration-[#C7BEA8] hover:text-[#1B6B4A]"
          >
            CoinGecko Public Treasury &amp; RWA APIs
          </a>{" "}
          (live <code className="font-mono text-[10.5px]">m_nav</code>, 365d
          holding charts, SEC Form 8-K filings, and TradFi reference benchmarks).
        </div>
      ) : null}
    </div>
  );
}
