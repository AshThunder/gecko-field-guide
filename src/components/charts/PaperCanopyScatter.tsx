"use client";

import React, { useId, useMemo, useState } from "react";
import { Code2 } from "lucide-react";
import type {
  CanopyCensusSummary,
  CanopyScatterPoint,
  SpeciesId,
} from "@/lib/types";
import { SPECIES_ORDER, getSpeciesMeta } from "@/lib/curated-atlas";
import { formatCompactUsd, formatPct } from "@/lib/format";

export interface PaperCanopyScatterProps {
  canopy: CanopyCensusSummary;
  onSelectMint?: (mint: string) => void;
  onEmbed?: () => void;
  compact?: boolean;
}

const LOG_X_MIN = 3; // $1K
const LOG_X_MAX = 8; // $100M
const LOG_Y_MIN = 5; // $100K
const LOG_Y_MAX = 10; // $10B

const X_TICKS = [
  { exp: 3, label: "$1K" },
  { exp: 4, label: "$10K" },
  { exp: 5, label: "$100K" },
  { exp: 6, label: "$1M" },
  { exp: 7, label: "$10M" },
  { exp: 8, label: "$100M" },
];

const Y_TICKS = [
  { exp: 5, label: "$100K" },
  { exp: 6, label: "$1M" },
  { exp: 7, label: "$10M" },
  { exp: 8, label: "$100M" },
  { exp: 9, label: "$1B" },
  { exp: 10, label: "$10B" },
];

const PAD = { top: 22, right: 26, bottom: 52, left: 68 };
const SVG_W = 720;
const SVG_H = 440;
const PLOT_W = SVG_W - PAD.left - PAD.right;
const PLOT_H = SVG_H - PAD.top - PAD.bottom;

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function xScale(reserveUsd: number): number {
  const lx = clamp(Math.log10(Math.max(reserveUsd, 1000)), LOG_X_MIN, LOG_X_MAX);
  return PAD.left + ((lx - LOG_X_MIN) / (LOG_X_MAX - LOG_X_MIN)) * PLOT_W;
}

function yScale(fdvUsd: number): number {
  const ly = clamp(Math.log10(Math.max(fdvUsd, 100_000)), LOG_Y_MIN, LOG_Y_MAX);
  return PAD.top + PLOT_H - ((ly - LOG_Y_MIN) / (LOG_Y_MAX - LOG_Y_MIN)) * PLOT_H;
}

function renderSpeciesMarker(
  species: SpeciesId,
  cx: number,
  cy: number,
  active: boolean
) {
  const s = active ? 1.45 : 1;
  switch (species) {
    case "old-growth-oak":
      return (
        <circle
          cx={cx}
          cy={cy}
          r={5.5 * s}
          fill="#1B6B4A"
          stroke="#FDFBF5"
          strokeWidth={active ? 1.5 : 1}
        />
      );
    case "golden-finch": {
      const r = 6.2 * s;
      return (
        <polygon
          points={`${cx},${cy - r} ${cx + r},${cy} ${cx},${cy + r} ${cx - r},${cy}`}
          fill="#9E6B1E"
          stroke="#FDFBF5"
          strokeWidth={active ? 1.4 : 0.9}
        />
      );
    }
    case "fresh-sprout": {
      const r = 6.4 * s;
      return (
        <polygon
          points={`${cx},${cy - r} ${cx + r * 0.92},${cy + r * 0.72} ${cx - r * 0.92},${cy + r * 0.72}`}
          fill="#2D6E4E"
          stroke="#FDFBF5"
          strokeWidth={active ? 1.4 : 0.9}
        />
      );
    }
    case "sunburst-butterfly": {
      const half = 4.9 * s;
      return (
        <rect
          x={cx - half}
          y={cy - half}
          width={half * 2}
          height={half * 2}
          fill="#2E5D66"
          stroke="#FDFBF5"
          strokeWidth={active ? 1.4 : 0.9}
        />
      );
    }
    case "glass-orchid":
      return (
        <g>
          <circle
            cx={cx}
            cy={cy}
            r={5.6 * s}
            fill="#FDFBF5"
            stroke="#B83227"
            strokeWidth={active ? 2 : 1.6}
          />
          <circle cx={cx} cy={cy} r={1.6 * s} fill="#B83227" />
        </g>
      );
    case "mirage-spore": {
      const r = 5.8 * s;
      const d = 2.7 * s;
      return (
        <g>
          <circle
            cx={cx}
            cy={cy}
            r={r}
            fill="#F7E4E1"
            stroke="#B83227"
            strokeWidth={active ? 1.8 : 1.35}
            strokeDasharray="2.5 1.8"
          />
          <line
            x1={cx - d}
            y1={cy - d}
            x2={cx + d}
            y2={cy + d}
            stroke="#9C261D"
            strokeWidth="1.2"
          />
          <line
            x1={cx + d}
            y1={cy - d}
            x2={cx - d}
            y2={cy + d}
            stroke="#9C261D"
            strokeWidth="1.2"
          />
        </g>
      );
    }
  }
}

function SpeciesLegendSwatch({ species }: { species: SpeciesId }) {
  return (
    <svg
      viewBox="0 0 16 16"
      width={12}
      height={12}
      className="shrink-0"
      aria-hidden="true"
    >
      {renderSpeciesMarker(species, 8, 8, false)}
    </svg>
  );
}

export function PaperCanopyScatter({
  canopy,
  onSelectMint,
  onEmbed,
  compact = false,
}: PaperCanopyScatterProps) {
  const reactId = useId();
  const hatchId = `paper-canopy-hatch-${reactId.replace(/[^a-zA-Z0-9]/g, "")}`;
  const [selectedSpecies, setSelectedSpecies] = useState<SpeciesId | "all">(
    "all"
  );
  const [hovered, setHovered] = useState<CanopyScatterPoint | null>(null);

  const validPoints = useMemo(
    () =>
      canopy.points.filter(
        (pt) =>
          Number.isFinite(pt.reserveUsd) &&
          pt.reserveUsd > 0 &&
          Number.isFinite(pt.fdvUsd) &&
          pt.fdvUsd > 0
      ),
    [canopy.points]
  );

  // Exact 2% Liquidity Threshold line: FDV = 50 * Reserve
  // Inside [log10(1e3)..log10(1e8)] x [log10(1e5)..log10(1e10)]:
  // Starts at bottom edge (reserve = $2,000, FDV = $100,000) -> ends at right edge (reserve = $100M, FDV = $5B)
  const lineStartX = xScale(2_000);
  const lineStartY = yScale(100_000);
  const lineEndX = xScale(100_000_000);
  const lineEndY = yScale(5_000_000_000);

  const dangerPolygonPoints = [
    `${PAD.left},${PAD.top}`,
    `${PAD.left + PLOT_W},${PAD.top}`,
    `${lineEndX.toFixed(1)},${lineEndY.toFixed(1)}`,
    `${lineStartX.toFixed(1)},${lineStartY.toFixed(1)}`,
    `${PAD.left},${PAD.top + PLOT_H}`,
  ].join(" ");

  const slopeAngleDeg =
    (Math.atan2(lineEndY - lineStartY, lineEndX - lineStartX) * 180) / Math.PI;
  const slopeMidX = (lineStartX + lineEndX) * 0.48;
  const slopeMidY = (lineStartY + lineEndY) * 0.48;

  const hoveredPos = useMemo(() => {
    if (!hovered) return null;
    const cx = xScale(hovered.reserveUsd);
    const cy = yScale(hovered.fdvUsd);
    return {
      leftPct: (cx / SVG_W) * 100,
      topPct: (cy / SVG_H) * 100,
      placeLeft: cx > SVG_W * 0.56,
      placeAbove: cy > SVG_H * 0.55,
    };
  }, [hovered]);

  const scatterCanvas = (
    <div className="relative w-full">
      {/* Top Toolbar: Species Filter Chips + Optional Embed Button */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#DDD5C3]">
        <div
          className="flex flex-wrap items-center gap-1.5"
          role="group"
          aria-label="Filter scatter points by species"
        >
          <button
            type="button"
            onClick={() => setSelectedSpecies("all")}
            className={`px-2.5 py-1 rounded-full text-[11.5px] font-medium transition-colors border focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B6B4A] ${
              selectedSpecies === "all"
                ? "bg-[#132A1E] text-[#FDFBF5] border-[#132A1E]"
                : "bg-[#FDFBF5] text-[#3A5044] border-[#C7BEA8] hover:border-[#132A1E]"
            }`}
          >
            All ({canopy.totalPoolsAnalyzed})
          </button>
          {SPECIES_ORDER.map((sp) => {
            const count = canopy.speciesBreakdown[sp] ?? 0;
            if (count === 0 && compact) return null;
            const meta = getSpeciesMeta(sp);
            const active = selectedSpecies === sp;
            return (
              <button
                key={sp}
                type="button"
                onClick={() => setSelectedSpecies(active ? "all" : sp)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11.5px] font-medium transition-colors border focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B6B4A] ${
                  active
                    ? "bg-[#EDE7D6] text-[#132A1E] border-[#132A1E]"
                    : "bg-[#FDFBF5] text-[#3A5044] border-[#C7BEA8] hover:border-[#132A1E]"
                }`}
              >
                <SpeciesLegendSwatch species={sp} />
                <span>{compact ? meta.commonName.split(" ")[1] ?? meta.commonName : meta.commonName}</span>
                <span className="font-mono text-[10.5px] text-[#4E6155] tabular-nums">
                  {count}
                </span>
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

      {/* Responsive Log-Scale Scatter Plot SVG */}
      <div className="relative mt-2">
        <svg
          viewBox={`0 0 ${SVG_W} ${SVG_H}`}
          className={`w-full h-auto block select-none ${
            compact ? "min-h-[260px]" : "min-h-[320px] md:min-h-[400px]"
          }`}
          role="img"
          aria-label={`Paper Canopy scatter plot of ${canopy.totalPoolsAnalyzed} Solana pools comparing pool liquidity reserve against headline FDV`}
        >
          <defs>
            <pattern
              id={hatchId}
              width="8"
              height="8"
              patternUnits="userSpaceOnUse"
              patternTransform="rotate(45)"
            >
              <line
                x1="0"
                y1="0"
                x2="0"
                y2="8"
                stroke="#B83227"
                strokeWidth="1"
                strokeOpacity="0.14"
              />
            </pattern>
          </defs>

          {/* Plot Paper Backdrop */}
          <rect
            x={PAD.left}
            y={PAD.top}
            width={PLOT_W}
            height={PLOT_H}
            fill="#FDFBF5"
            stroke="#C7BEA8"
            strokeWidth="1"
          />

          {/* Shaded Vermilion Paper Canopy Danger Zone (Reserve / FDV < 2%) */}
          <polygon
            points={dangerPolygonPoints}
            fill="#B83227"
            fillOpacity="0.055"
          />
          <polygon points={dangerPolygonPoints} fill={`url(#${hatchId})`} />

          {/* Log Gridlines */}
          {X_TICKS.map((t) => {
            const x = PAD.left + ((t.exp - LOG_X_MIN) / (LOG_X_MAX - LOG_X_MIN)) * PLOT_W;
            return (
              <g key={`x-${t.exp}`}>
                <line
                  x1={x}
                  y1={PAD.top}
                  x2={x}
                  y2={PAD.top + PLOT_H}
                  stroke="#C7BEA8"
                  strokeWidth="0.75"
                  strokeDasharray="3 3"
                  opacity="0.7"
                />
                <line
                  x1={x}
                  y1={PAD.top + PLOT_H}
                  x2={x}
                  y2={PAD.top + PLOT_H + 5}
                  stroke="#6B786D"
                  strokeWidth="1"
                />
                <text
                  x={x}
                  y={PAD.top + PLOT_H + 19}
                  textAnchor="middle"
                  fontFamily="ui-monospace, monospace"
                  fontSize="11"
                  fill="#3A5044"
                >
                  {t.label}
                </text>
              </g>
            );
          })}

          {Y_TICKS.map((t) => {
            const y =
              PAD.top +
              PLOT_H -
              ((t.exp - LOG_Y_MIN) / (LOG_Y_MAX - LOG_Y_MIN)) * PLOT_H;
            return (
              <g key={`y-${t.exp}`}>
                <line
                  x1={PAD.left}
                  y1={y}
                  x2={PAD.left + PLOT_W}
                  y2={y}
                  stroke="#C7BEA8"
                  strokeWidth="0.75"
                  strokeDasharray="3 3"
                  opacity="0.7"
                />
                <line
                  x1={PAD.left - 5}
                  y1={y}
                  x2={PAD.left}
                  y2={y}
                  stroke="#6B786D"
                  strokeWidth="1"
                />
                <text
                  x={PAD.left - 10}
                  y={y + 3.5}
                  textAnchor="end"
                  fontFamily="ui-monospace, monospace"
                  fontSize="11"
                  fill="#3A5044"
                >
                  {t.label}
                </text>
              </g>
            );
          })}

          {/* 2% Liquidity Threshold Diagonal Rule */}
          <line
            x1={lineStartX}
            y1={lineStartY}
            x2={lineEndX}
            y2={lineEndY}
            stroke="#B83227"
            strokeWidth="1.4"
            strokeDasharray="6 4"
          />

          {/* Sloped Paper Canopy Threshold Annotation */}
          <g
            transform={`translate(${slopeMidX.toFixed(1)} ${(slopeMidY - 8).toFixed(1)}) rotate(${slopeAngleDeg.toFixed(1)})`}
          >
            <text
              x="0"
              y="0"
              textAnchor="middle"
              fontFamily="ui-monospace, monospace"
              fontSize="10"
              fontWeight="600"
              fill="#9C261D"
              letterSpacing="0.04em"
            >
              2% LIQUIDITY THRESHOLD (PAPER CANOPY ZONE ABOVE)
            </text>
          </g>

          {/* Subtle Corner Regime Labels */}
          <text
            x={PAD.left + 12}
            y={PAD.top + 18}
            fontFamily="ui-monospace, monospace"
            fontSize="9.5"
            fontWeight="600"
            fill="#9C261D"
            letterSpacing="0.06em"
          >
            PAPER CANOPY (THIN DEPTH)
          </text>
          <text
            x={PAD.left + PLOT_W - 12}
            y={PAD.top + PLOT_H - 12}
            textAnchor="end"
            fontFamily="ui-monospace, monospace"
            fontSize="9.5"
            fontWeight="600"
            fill="#145339"
            letterSpacing="0.06em"
          >
            DEEP ROOTED LIQUIDITY
          </text>

          {/* Axis Titles */}
          <text
            x={PAD.left + PLOT_W / 2}
            y={SVG_H - 10}
            textAnchor="middle"
            fontFamily="system-ui, sans-serif"
            fontSize="12"
            fontWeight="600"
            fill="#132A1E"
          >
            Pool Liquidity Reserve (USD, log scale)
          </text>
          <text
            x={18}
            y={PAD.top + PLOT_H / 2}
            textAnchor="middle"
            fontFamily="system-ui, sans-serif"
            fontSize="12"
            fontWeight="600"
            fill="#132A1E"
            transform={`rotate(-90 18 ${PAD.top + PLOT_H / 2})`}
          >
            Headline FDV (USD, log scale)
          </text>

          {/* Plotted Pool Specimen Points */}
          {validPoints.map((pt) => {
            const cx = xScale(pt.reserveUsd);
            const cy = yScale(pt.fdvUsd);
            const isDimmed =
              selectedSpecies !== "all" && pt.species !== selectedSpecies;
            const isHovered = hovered?.poolAddress === pt.poolAddress;
            const meta = getSpeciesMeta(pt.species);

            return (
              <g
                key={`${pt.poolAddress}-${pt.mint}`}
                opacity={isDimmed ? 0.16 : isHovered ? 1 : 0.9}
                className={
                  onSelectMint
                    ? "cursor-pointer transition-opacity duration-150 focus:outline-none"
                    : "transition-opacity duration-150 focus:outline-none"
                }
                role={onSelectMint ? "button" : undefined}
                tabIndex={isDimmed ? -1 : 0}
                aria-label={`${pt.symbol}, ${meta.commonName}, Reserve ${formatCompactUsd(pt.reserveUsd)}, FDV ${formatCompactUsd(pt.fdvUsd)}, ratio ${formatPct(pt.reserveToFdvPct)}`}
                onMouseEnter={() => setHovered(pt)}
                onMouseLeave={() =>
                  setHovered((cur) =>
                    cur?.poolAddress === pt.poolAddress ? null : cur
                  )
                }
                onFocus={() => setHovered(pt)}
                onBlur={() =>
                  setHovered((cur) =>
                    cur?.poolAddress === pt.poolAddress ? null : cur
                  )
                }
                onClick={() => {
                  if (onSelectMint) onSelectMint(pt.mint);
                }}
                onKeyDown={(e) => {
                  if (onSelectMint && (e.key === "Enter" || e.key === " ")) {
                    e.preventDefault();
                    onSelectMint(pt.mint);
                  }
                }}
              >
                {/* Invisible generous hit target for smooth pointer hover */}
                <circle cx={cx} cy={cy} r={11} fill="transparent" />
                {renderSpeciesMarker(pt.species, cx, cy, isHovered)}
              </g>
            );
          })}
        </svg>

        {/* Archival Plate Tooltip Card */}
        {hovered && hoveredPos ? (
          <div
            className="pointer-events-none absolute z-30 w-[228px] bg-[#FDFBF5] border border-[#132A1E] p-3 shadow-[0_8px_24px_rgba(19,42,30,0.14)]"
            style={{
              left: `${clamp(hoveredPos.leftPct, 6, 94)}%`,
              top: `${clamp(hoveredPos.topPct, 8, 92)}%`,
              transform: `translate(${hoveredPos.placeLeft ? "calc(-100% - 14px)" : "14px"}, ${
                hoveredPos.placeAbove ? "calc(-100% - 10px)" : "10px"
              })`,
            }}
          >
            <div className="flex items-baseline justify-between gap-2 border-b border-[#DDD5C3] pb-1.5">
              <span className="font-display text-[17px] font-semibold leading-tight text-[#132A1E] truncate">
                {hovered.symbol}
              </span>
              <span className="font-mono text-[10px] text-[#4E6155] uppercase shrink-0">
                {hovered.dexName}
              </span>
            </div>
            <div className="mt-1 text-[11.5px] font-medium text-[#3A5044] truncate">
              {getSpeciesMeta(hovered.species).commonName}{" "}
              <span className="font-display italic text-[#4E6155]">
                ({getSpeciesMeta(hovered.species).latinName})
              </span>
            </div>
            <dl className="mt-2 grid grid-cols-2 gap-x-2 gap-y-1 text-[12px] tabular-nums">
              <div>
                <dt className="font-mono text-[9.5px] uppercase text-[#4E6155]">
                  Reserve
                </dt>
                <dd className="font-semibold text-[#132A1E]">
                  {formatCompactUsd(hovered.reserveUsd)}
                </dd>
              </div>
              <div>
                <dt className="font-mono text-[9.5px] uppercase text-[#4E6155]">
                  Headline FDV
                </dt>
                <dd className="font-semibold text-[#132A1E]">
                  {formatCompactUsd(hovered.fdvUsd)}
                </dd>
              </div>
              <div className="col-span-2 pt-1 border-t border-[#DDD5C3] flex items-center justify-between">
                <dt className="font-mono text-[10px] uppercase text-[#4E6155]">
                  Reserve / FDV
                </dt>
                <dd
                  className={`font-semibold ${
                    hovered.reserveToFdvPct < 2
                      ? "text-[#B83227]"
                      : "text-[#1B6B4A]"
                  }`}
                >
                  {formatPct(hovered.reserveToFdvPct)}
                </dd>
              </div>
            </dl>
            {onSelectMint ? (
              <div className="mt-2 pt-1.5 border-t border-[#DDD5C3] font-mono text-[10px] text-[#1B6B4A]">
                Click to open specimen plate -&gt;
              </div>
            ) : null}
          </div>
        ) : null}
      </div>
    </div>
  );

  if (compact) {
    return (
      <div className="w-full text-[#132A1E]">
        <div className="grid grid-cols-3 gap-3 pb-3 mb-3 border-b border-[#C7BEA8] tabular-nums">
          <div>
            <div className="font-mono text-[10px] uppercase tracking-[0.08em] text-[#4E6155]">
              Median Res / FDV
            </div>
            <div className="font-display text-[24px] font-semibold leading-tight text-[#132A1E]">
              {formatPct(canopy.medianReserveToFdvPct)}
            </div>
          </div>
          <div className="border-l border-[#DDD5C3] pl-3">
            <div className="font-mono text-[10px] uppercase tracking-[0.08em] text-[#4E6155]">
              Paper Canopy (&lt;2%)
            </div>
            <div className="font-display text-[24px] font-semibold leading-tight text-[#B83227]">
              {formatPct(canopy.paperCanopySharePct, { decimals: 1 })}
            </div>
          </div>
          <div className="border-l border-[#DDD5C3] pl-3">
            <div className="font-mono text-[10px] uppercase tracking-[0.08em] text-[#4E6155]">
              Pools Censused
            </div>
            <div className="font-display text-[24px] font-semibold leading-tight text-[#132A1E]">
              {canopy.totalPoolsAnalyzed}
            </div>
          </div>
        </div>
        {scatterCanvas}
      </div>
    );
  }

  return (
    <div className="w-full grid grid-cols-1 lg:grid-cols-12 gap-6 items-start text-[#132A1E]">
      {/* Left 8 Columns: Interactive Log-Scale Scatter Plot */}
      <div className="lg:col-span-8">{scatterCanvas}</div>

      {/* Right 4 Columns: Unboxed Empirical Marginalia Rail */}
      <aside className="lg:col-span-4 lg:border-l lg:border-[#C7BEA8] lg:pl-6 space-y-5">
        <div className="pt-1">
          <div className="font-mono text-[11px] uppercase tracking-[0.12em] text-[#4E6155]">
            Median Liquidity / FDV
          </div>
          <div className="mt-1 font-display text-[36px] font-semibold leading-[1.05] tabular-nums text-[#132A1E]">
            {formatPct(canopy.medianReserveToFdvPct)}
          </div>
          <p className="mt-1.5 text-[13.5px] leading-[1.5] text-[#3A5044]">
            Half of all censused Solana pools hold less than this share of their
            headline valuation in real DEX liquidity.
          </p>
        </div>

        <div className="border-t border-[#C7BEA8] pt-4">
          <div className="font-mono text-[11px] uppercase tracking-[0.12em] text-[#4E6155]">
            Pools in Paper Canopy
          </div>
          <div className="mt-1 flex items-baseline gap-2.5 tabular-nums">
            <span className="font-display text-[36px] font-semibold leading-[1.05] text-[#B83227]">
              {formatPct(canopy.paperCanopySharePct, { decimals: 1 })}
            </span>
            <span className="font-mono text-[12px] text-[#4E6155]">
              ({canopy.paperCanopyCount} of {canopy.totalPoolsAnalyzed})
            </span>
          </div>
          <p className="mt-1.5 text-[13.5px] leading-[1.5] text-[#3A5044]">
            Pools operating below the 2% liquidity-to-FDV boundary where modest
            exits trigger outsized slippage.
          </p>
        </div>

        <div className="border-t border-[#C7BEA8] pt-4">
          <div className="font-mono text-[11px] uppercase tracking-[0.12em] text-[#4E6155]">
            Concentrated Ownership
          </div>
          <div className="mt-1 flex items-baseline gap-2.5 tabular-nums">
            <span className="font-display text-[36px] font-semibold leading-[1.05] text-[#7D5314]">
              {formatPct(canopy.highConcentrationSharePct, { decimals: 1 })}
            </span>
            <span className="font-mono text-[12px] text-[#4E6155]">
              ({canopy.highConcentrationCount} pools)
            </span>
          </div>
          <p className="mt-1.5 text-[13.5px] leading-[1.5] text-[#3A5044]">
            Specimens where the top 10 wallets control more than 50% of supply.
          </p>
        </div>

        <div className="border-t border-[#DDD5C3] pt-3.5 text-[11.5px] leading-[1.5] text-[#4E6155]">
          <span className="font-semibold text-[#132A1E]">Empirical Source:</span>{" "}
          Computed live from{" "}
          <a
            href="https://www.coingecko.com/en/api"
            target="_blank"
            rel="noopener noreferrer"
            className="underline decoration-[#C7BEA8] hover:text-[#1B6B4A]"
          >
            CoinGecko Onchain API
          </a>{" "}
          <code className="font-mono text-[10.5px] text-[#3A5044]">
            /solana/trending_pools
          </code>
          ,{" "}
          <code className="font-mono text-[10.5px] text-[#3A5044]">
            /new_pools
          </code>
          , and{" "}
          <code className="font-mono text-[10.5px] text-[#3A5044]">
            /tokens/&#123;mint&#125;/info
          </code>
          .
        </div>
      </aside>
    </div>
  );
}
