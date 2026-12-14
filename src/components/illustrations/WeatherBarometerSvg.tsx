import React from "react";
import type { MarketWeather } from "@/lib/types";
import {
  formatCompactUsd,
  formatDateShort,
  formatNumber,
  formatPct,
} from "@/lib/format";

export interface WeatherBarometerSvgProps {
  weather: MarketWeather;
  className?: string;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function polar(cx: number, cy: number, r: number, deg: number): [number, number] {
  const rad = (deg * Math.PI) / 180;
  return [cx + r * Math.cos(rad), cy + r * Math.sin(rad)];
}

function arcSegment(
  cx: number,
  cy: number,
  r: number,
  startVal: number,
  endVal: number
): string {
  const startDeg = 180 + (startVal / 100) * 180;
  const endDeg = 180 + (endVal / 100) * 180;
  const [x1, y1] = polar(cx, cy, r, startDeg);
  const [x2, y2] = polar(cx, cy, r, endDeg);
  return `M ${x1.toFixed(1)} ${y1.toFixed(1)} A ${r} ${r} 0 0 1 ${x2.toFixed(1)} ${y2.toFixed(1)}`;
}

const BANDS = [
  { start: 0, end: 24, color: "#B83227", label: "STORM" },
  { start: 25, end: 44, color: "#9E6B1E", label: "SQUALL" },
  { start: 45, end: 55, color: "#2E5D66", label: "CALM" },
  { start: 56, end: 74, color: "#2D6E4E", label: "FAIR" },
  { start: 75, end: 100, color: "#1B6B4A", label: "CLEAR" },
] as const;

function formatSentimentLabel(raw: string | null | undefined): string {
  if (!raw) return "";
  return raw
    .trim()
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ")
    .split(" ")
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(" ");
}

export function WeatherBarometerSvg({
  weather,
  className = "",
}: WeatherBarometerSvgProps) {
  const sentimentLabel = formatSentimentLabel(weather.fearGreedSentiment);
  const fgValue =
    weather.fearGreedValue !== null && Number.isFinite(weather.fearGreedValue)
      ? clamp(Math.round(weather.fearGreedValue), 0, 100)
      : null;

  const needleVal = fgValue ?? 50;
  const needleAngleDeg = -90 + (needleVal / 100) * 180;

  const cx = 140;
  const cy = 124;
  const rOuter = 104;
  const rBand = 91;
  const rInner = 76;

  const majorMarks = [0, 25, 50, 75, 100];
  const minorMarks: number[] = [];
  for (let v = 0; v <= 100; v += 5) {
    minorMarks.push(v);
  }

  const mcapPositive = weather.marketCapChange24hPct >= 0;

  return (
    <div className={`w-full text-[#132A1E] ${className}`.trim()}>
      {/* Compact archival header */}
      <div className="flex items-baseline justify-between gap-2 pb-2 border-b border-[#DDD5C3]">
        <h2 className="font-display text-[19px] font-semibold leading-tight text-[#132A1E]">
          Market Weather Barometer
        </h2>
        <span className="font-mono text-[11px] text-[#4E6155] tabular-nums whitespace-nowrap">
          {formatDateShort(weather.updatedAt)}
        </span>
      </div>

      {/* Engraved Victorian Aneroid Barometer Dial */}
      <div className="flex flex-col items-center pt-2">
        <svg
          viewBox="0 0 280 148"
          className="w-full max-w-[280px] h-auto select-none"
          role="img"
          aria-label={`Market Weather Barometer reading ${fgValue ?? "unavailable"} out of 100, ${weather.weatherTitle}`}
        >
          {/* Outer brass & forest-ink bezel arches */}
          <path
            d={`M ${cx - rOuter - 5} ${cy} A ${rOuter + 5} ${rOuter + 5} 0 0 1 ${cx + rOuter + 5} ${cy}`}
            fill="#F7F3E8"
            stroke="#132A1E"
            strokeWidth="1.25"
          />
          <path
            d={`M ${cx - rOuter} ${cy} A ${rOuter} ${rOuter} 0 0 1 ${cx + rOuter} ${cy}`}
            fill="none"
            stroke="#9E6B1E"
            strokeWidth="0.85"
            opacity="0.8"
          />
          <line
            x1={cx - rOuter - 6}
            y1={cy}
            x2={cx + rOuter + 6}
            y2={cy}
            stroke="#132A1E"
            strokeWidth="1.1"
          />

          {/* 5 Semantic Archival Weather Bands */}
          {BANDS.map((band) => (
            <path
              key={band.label}
              d={arcSegment(cx, cy, rBand, band.start, band.end)}
              fill="none"
              stroke={band.color}
              strokeWidth="11"
              strokeOpacity="0.82"
            />
          ))}

          {/* Inner engraved hairline rim */}
          <path
            d={`M ${cx - rInner} ${cy} A ${rInner} ${rInner} 0 0 1 ${cx + rInner} ${cy}`}
            fill="#FDFBF5"
            stroke="#C7BEA8"
            strokeWidth="0.9"
          />

          {/* Calibration ticks */}
          {minorMarks.map((v) => {
            const deg = 180 + (v / 100) * 180;
            const isMajor = v % 25 === 0;
            const [x1, y1] = polar(cx, cy, isMajor ? rInner - 5 : rInner - 2, deg);
            const [x2, y2] = polar(cx, cy, rInner + 3, deg);
            return (
              <line
                key={v}
                x1={x1.toFixed(1)}
                y1={y1.toFixed(1)}
                x2={x2.toFixed(1)}
                y2={y2.toFixed(1)}
                stroke={isMajor ? "#132A1E" : "#6B786D"}
                strokeWidth={isMajor ? "1.1" : "0.65"}
              />
            );
          })}

          {/* Major numeric dial indices */}
          {majorMarks.map((v) => {
            const deg = 180 + (v / 100) * 180;
            const [tx, ty] = polar(cx, cy, rInner - 14, deg);
            return (
              <text
                key={`lbl-${v}`}
                x={tx.toFixed(1)}
                y={(ty + 3).toFixed(1)}
                textAnchor="middle"
                fontFamily="ui-monospace, monospace"
                fontSize="8"
                fill="#4E6155"
              >
                {v}
              </text>
            );
          })}

          {/* Outer engraved inscriptions */}
          <text
            x="30"
            y="138"
            textAnchor="start"
            fontFamily="ui-monospace, monospace"
            fontSize="7.5"
            fill="#9C261D"
            letterSpacing="0.08em"
          >
            FEAR
          </text>
          <text
            x="140"
            y="11"
            textAnchor="middle"
            fontFamily="ui-monospace, monospace"
            fontSize="7.5"
            fill="#4E6155"
            letterSpacing="0.12em"
          >
            ANEROID SENTIMENT
          </text>
          <text
            x="250"
            y="138"
            textAnchor="end"
            fontFamily="ui-monospace, monospace"
            fontSize="7.5"
            fill="#145339"
            letterSpacing="0.08em"
          >
            GREED
          </text>

          {/* Pivoted Copperplate Aneroid Needle */}
          <g transform={`rotate(${needleAngleDeg.toFixed(1)} ${cx} ${cy})`}>
            {/* Counterweight tail */}
            <line
              x1={cx}
              y1={cy + 14}
              x2={cx}
              y2={cy}
              stroke="#9E6B1E"
              strokeWidth="2.2"
              strokeLinecap="round"
            />
            <circle
              cx={cx}
              cy={cy + 13}
              r="2.4"
              fill="#F5EBD6"
              stroke="#132A1E"
              strokeWidth="0.9"
            />
            {/* Tapered forest-ink pointer */}
            <polygon
              points={`${cx - 2.6},${cy} ${cx},${cy - 84} ${cx + 2.6},${cy}`}
              fill="#132A1E"
            />
            <line
              x1={cx}
              y1={cy}
              x2={cx}
              y2={cy - 80}
              stroke="#9E6B1E"
              strokeWidth="0.7"
            />
          </g>

          {/* Brass Pivot Hub Jewel */}
          <circle
            cx={cx}
            cy={cy}
            r="6.2"
            fill="#9E6B1E"
            stroke="#132A1E"
            strokeWidth="1.2"
          />
          <circle cx={cx} cy={cy} r="2.3" fill="#FDFBF5" />
        </svg>

        {/* Center Numeral & Weather Inscription */}
        <div className="text-center -mt-1 pb-2.5">
          <div className="flex items-baseline justify-center gap-2">
            <span className="font-display text-[36px] font-semibold leading-none tabular-nums text-[#132A1E]">
              {fgValue !== null ? fgValue : "N/A"}
            </span>
            <span className="font-mono text-[11px] uppercase tracking-[0.1em] text-[#4E6155]">
              / 100
            </span>
          </div>
          <p className="mt-1 font-display text-[17px] font-semibold leading-tight text-[#132A1E]">
            {weather.weatherTitle}
          </p>
          {sentimentLabel ? (
            <div className="mt-1">
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full border border-[#C7BEA8] bg-[#EDE7D6] font-mono text-[10.5px] font-medium text-[#3A5044]">
                {sentimentLabel}
              </span>
            </div>
          ) : null}
          {weather.weatherSummary ? (
            <p className="mt-1 text-[12.5px] leading-[1.45] text-[#3A5044] max-w-[38ch] mx-auto">
              {weather.weatherSummary}
            </p>
          ) : null}
        </div>
      </div>

      {/* 3-Stat Bottom Bar */}
      <div className="grid grid-cols-3 gap-2 border-t border-[#C7BEA8] pt-3 tabular-nums">
        <div>
          <div className="font-mono text-[10px] uppercase tracking-[0.08em] text-[#4E6155]">
            SOL Dom.
          </div>
          <div className="mt-0.5 text-[14px] font-semibold text-[#132A1E]">
            {formatPct(weather.solDominancePct)}
          </div>
        </div>
        <div className="border-l border-[#DDD5C3] pl-2.5">
          <div className="font-mono text-[10px] uppercase tracking-[0.08em] text-[#4E6155]">
            Global MCap
          </div>
          <div className="mt-0.5 flex flex-wrap items-baseline gap-1">
            <span className="text-[14px] font-semibold text-[#132A1E]">
              {formatCompactUsd(weather.totalMarketCapUsd)}
            </span>
            <span
              className={`text-[11px] font-semibold ${
                mcapPositive ? "text-[#1B6B4A]" : "text-[#B83227]"
              }`}
            >
              {formatPct(weather.marketCapChange24hPct, { signed: true, decimals: 1 })}
            </span>
          </div>
        </div>
        <div className="border-l border-[#DDD5C3] pl-2.5">
          <div className="font-mono text-[10px] uppercase tracking-[0.08em] text-[#4E6155]">
            Pools Sampled
          </div>
          <div className="mt-0.5 text-[14px] font-semibold text-[#132A1E]">
            {formatNumber(weather.activeSolanaPoolsSampled)}
          </div>
        </div>
      </div>

      {/* Attribution Micro-Footer */}
      <div className="mt-2.5 pt-2 border-t border-[#DDD5C3] flex items-center justify-between text-[11px] text-[#4E6155]">
        <span>
          Source:{" "}
          <a
            href="https://www.coingecko.com/en/api"
            target="_blank"
            rel="noopener noreferrer"
            className="underline decoration-[#C7BEA8] hover:text-[#1B6B4A] hover:decoration-[#1B6B4A]"
          >
            CoinGecko /global
          </a>
        </span>
        <span className="font-mono text-[10px] text-[#4E6155]">
          LIVE TELEMETRY
        </span>
      </div>
    </div>
  );
}
