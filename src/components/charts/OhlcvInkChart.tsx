"use client";

import React, { useId } from "react";
import { formatDateShort, formatPct, formatUsd } from "@/lib/format";

export interface OhlcvInkChartProps {
  points: { ts: number; price: number }[];
  accentColor?: string;
  height?: number;
}

export function OhlcvInkChart({
  points,
  accentColor = "#1B6B4A",
  height = 140,
}: OhlcvInkChartProps) {
  const reactId = useId();
  const gradId = `ohlcv-wash-${reactId.replace(/[^a-zA-Z0-9]/g, "")}`;

  const valid = points
    .filter((p) => Number.isFinite(p.ts) && Number.isFinite(p.price) && p.price > 0)
    .sort((a, b) => a.ts - b.ts);

  if (valid.length < 2) {
    return (
      <div
        className="w-full border border-[#DDD5C3] bg-[#F7F3E8]/70 px-4 py-5 flex flex-col items-center justify-center text-center"
        style={{ minHeight: `${height}px` }}
      >
        <p className="font-display italic text-[16px] text-[#3A5044]">
          Newly germinated pool: less than 24h candle history available.
        </p>
        <p className="mt-1 font-mono text-[10.5px] uppercase tracking-[0.08em] text-[#4E6155]">
          COINGECKO OHLCV ARCHIVE PENDING
        </p>
      </div>
    );
  }

  const W = 460;
  const H = Math.max(100, height);
  const PAD = { top: 18, right: 12, bottom: 24, left: 12 };
  const plotW = W - PAD.left - PAD.right;
  const plotH = H - PAD.top - PAD.bottom;

  const prices = valid.map((p) => p.price);
  const minP = Math.min(...prices);
  const maxP = Math.max(...prices);
  const rangeP = maxP - minP || maxP * 0.05 || 1;

  const minTs = valid[0].ts;
  const maxTs = valid[valid.length - 1].ts;
  const rangeTs = maxTs - minTs || 1;

  const coords = valid.map((pt) => {
    const x = PAD.left + ((pt.ts - minTs) / rangeTs) * plotW;
    const y = PAD.top + plotH - ((pt.price - minP) / rangeP) * plotH;
    return { x, y, pt };
  });

  const linePath = coords
    .map((c, i) => `${i === 0 ? "M" : "L"} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`)
    .join(" ");

  const first = coords[0];
  const last = coords[coords.length - 1];
  const areaPath = `${linePath} L ${last.x.toFixed(1)} ${(PAD.top + plotH).toFixed(1)} L ${first.x.toFixed(1)} ${(PAD.top + plotH).toFixed(1)} Z`;

  const periodDeltaPct =
    valid[0].price > 0
      ? ((valid[valid.length - 1].price - valid[0].price) / valid[0].price) * 100
      : 0;

  return (
    <div className="w-full text-[#132A1E]">
      {/* High / Low / Period Change Micro-Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-1.5 text-[11px] tabular-nums">
        <div className="flex items-center gap-3 font-mono text-[#4E6155]">
          <span>
            Low:{" "}
            <strong className="font-semibold text-[#132A1E]">
              {formatUsd(minP)}
            </strong>
          </span>
          <span>
            High:{" "}
            <strong className="font-semibold text-[#132A1E]">
              {formatUsd(maxP)}
            </strong>
          </span>
        </div>
        <span
          className={`inline-flex items-center px-2 py-0.5 rounded-full font-mono text-[10.5px] font-semibold border ${
            periodDeltaPct >= 0
              ? "bg-[#E4EFE8] text-[#145339] border-[#1B6B4A]/30"
              : "bg-[#F7E4E1] text-[#9C261D] border-[#B83227]/35"
          }`}
        >
          {formatPct(periodDeltaPct, { signed: true, decimals: 1 })} ({valid.length}d)
        </span>
      </div>

      {/* Copperplate Ink Price Curve SVG */}
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="w-full h-auto block border border-[#DDD5C3] bg-[#FDFBF5] select-none"
        role="img"
        aria-label={`Historical price curve from ${formatDateShort(minTs)} to ${formatDateShort(maxTs)}, ranging from ${formatUsd(minP)} to ${formatUsd(maxP)}`}
      >
        <defs>
          <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={accentColor} stopOpacity="0.18" />
            <stop offset="100%" stopColor={accentColor} stopOpacity="0.01" />
          </linearGradient>
        </defs>

        {/* High & Low Reference Hairlines */}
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
          y1={PAD.top + plotH / 2}
          x2={W - PAD.right}
          y2={PAD.top + plotH / 2}
          stroke="#DDD5C3"
          strokeWidth="0.65"
          strokeDasharray="2 4"
        />
        <line
          x1={PAD.left}
          y1={PAD.top + plotH}
          x2={W - PAD.right}
          y2={PAD.top + plotH}
          stroke="#C7BEA8"
          strokeWidth="0.85"
        />

        {/* Tinted Ink Area Wash */}
        <path d={areaPath} fill={`url(#${gradId})`} />

        {/* Crisp Copperplate Price Stroke */}
        <path
          d={linePath}
          fill="none"
          stroke="#132A1E"
          strokeWidth="1.55"
          strokeLinejoin="round"
          strokeLinecap="round"
        />

        {/* Start & End Price Nodes */}
        <circle
          cx={first.x}
          cy={first.y}
          r="2.6"
          fill="#FDFBF5"
          stroke="#132A1E"
          strokeWidth="1.2"
        />
        <circle
          cx={last.x}
          cy={last.y}
          r="3.2"
          fill={accentColor}
          stroke="#FDFBF5"
          strokeWidth="1.2"
        />

        {/* Start & End Date + Price Baseline Labels */}
        <text
          x={PAD.left}
          y={H - 6}
          textAnchor="start"
          fontFamily="ui-monospace, monospace"
          fontSize="9.5"
          fill="#4E6155"
        >
          {formatDateShort(minTs)} ({formatUsd(valid[0].price)})
        </text>
        <text
          x={W - PAD.right}
          y={H - 6}
          textAnchor="end"
          fontFamily="ui-monospace, monospace"
          fontSize="9.5"
          fill="#132A1E"
        >
          {formatDateShort(maxTs)} ({formatUsd(valid[valid.length - 1].price)})
        </text>
      </svg>
    </div>
  );
}
