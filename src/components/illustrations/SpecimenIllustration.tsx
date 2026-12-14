import React from "react";
import type { SpecimenRecord } from "@/lib/types";
import { getSpeciesMeta } from "@/lib/curated-atlas";

export type SpecimenIllustrationInput = Pick<
  SpecimenRecord,
  | "mint"
  | "species"
  | "reserveUsd"
  | "fdvUsd"
  | "reserveToFdvPct"
  | "poolAgeDays"
  | "gtScore"
  | "uniqueTraders24h"
  | "buys24h"
  | "sells24h"
  | "volume24hUsd"
  | "holderDistribution"
  | "launchpadGraduated"
  | "launchpadProgressPct"
  | "rwaSpreadPct"
  | "anomalousTradeSharePct"
  | "mintAuthorityRevoked"
  | "freezeAuthorityRevoked"
> & {
  symbol?: string;
  name?: string;
};

export interface SpecimenIllustrationProps {
  specimen: SpecimenIllustrationInput;
  size?: "sm" | "md" | "lg";
  className?: string;
}

const SIZE_PX: Record<"sm" | "md" | "lg", number> = {
  sm: 84,
  md: 176,
  lg: 280,
};

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function f(n: number): string {
  return Number.isFinite(n) ? n.toFixed(1) : "0.0";
}

function fnv1a32(str: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

function createMulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeUid(mint: string, size: string): string {
  const clean = (mint || "specimen").replace(/[^a-zA-Z0-9]/g, "").slice(0, 10);
  const hash = fnv1a32(mint || "specimen").toString(36).slice(0, 5);
  return `${clean || "sp"}-${hash}-${size}`;
}

function polar(cx: number, cy: number, r: number, deg: number): [number, number] {
  const rad = (deg * Math.PI) / 180;
  return [cx + r * Math.cos(rad), cy + r * Math.sin(rad)];
}

function describeArc(
  cx: number,
  cy: number,
  r: number,
  startDeg: number,
  endDeg: number
): string {
  const [x1, y1] = polar(cx, cy, r, startDeg);
  const [x2, y2] = polar(cx, cy, r, endDeg);
  const delta = endDeg - startDeg;
  const largeArc = Math.abs(delta) > 180 ? 1 : 0;
  const sweep = delta >= 0 ? 1 : 0;
  return `M ${f(x1)} ${f(y1)} A ${f(r)} ${f(r)} 0 ${largeArc} ${sweep} ${f(x2)} ${f(y2)}`;
}

/**
 * Pure deterministic SVG markup builder shared by React rendering and client-side
 * HTML5 Canvas PNG export so exported museum plates match on-screen engravings bit-for-bit.
 */
export function buildSpecimenSvgInner(
  specimen: SpecimenIllustrationInput,
  size: "sm" | "md" | "lg" = "md"
): string {
  const rng = createMulberry32(fnv1a32(specimen.mint || "solana-specimen"));
  const uid = makeUid(specimen.mint || "specimen", size);
  const sw = size === "sm" ? 1.5 : 1.25;
  const fineSw = size === "sm" ? 0.9 : 0.75;

  const parts: string[] = [];

  // Shared copperplate 45-degree engraving crosshatch definitions
  parts.push(`<defs>
    <pattern id="hatch-spruce-${uid}" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
      <line x1="0" y1="0" x2="0" y2="5" stroke="#1B6B4A" stroke-width="0.65" stroke-opacity="0.45" />
    </pattern>
    <pattern id="hatch-brass-${uid}" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
      <line x1="0" y1="0" x2="0" y2="5" stroke="#9E6B1E" stroke-width="0.65" stroke-opacity="0.45" />
    </pattern>
    <pattern id="hatch-slate-${uid}" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
      <line x1="0" y1="0" x2="0" y2="5" stroke="#2E5D66" stroke-width="0.65" stroke-opacity="0.42" />
    </pattern>
    <pattern id="hatch-sage-${uid}" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(-45)">
      <line x1="0" y1="0" x2="0" y2="5" stroke="#2D6E4E" stroke-width="0.6" stroke-opacity="0.4" />
    </pattern>
    <pattern id="hatch-vermilion-${uid}" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
      <line x1="0" y1="0" x2="0" y2="6" stroke="#B83227" stroke-width="0.6" stroke-opacity="0.32" />
    </pattern>
    <pattern id="hatch-ink-${uid}" width="4.5" height="4.5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
      <line x1="0" y1="0" x2="0" y2="4.5" stroke="#132A1E" stroke-width="0.5" stroke-opacity="0.24" />
    </pattern>
  </defs>`);

  const isTerrestrial =
    specimen.species === "old-growth-oak" ||
    specimen.species === "fresh-sprout" ||
    specimen.species === "glass-orchid" ||
    specimen.species === "mirage-spore";

  // Monograph vertical scale rule on large terrestrial plates
  if (size === "lg" && isTerrestrial) {
    const ticks: string[] = [
      `<line x1="14" y1="44" x2="14" y2="204" stroke="#C7BEA8" stroke-width="0.8" />`,
      `<text x="14" y="38" text-anchor="middle" font-family="ui-monospace,monospace" font-size="7.5" fill="#4E6155" letter-spacing="0.06em">FDV</text>`,
      `<text x="14" y="216" text-anchor="middle" font-family="ui-monospace,monospace" font-size="7.5" fill="#4E6155" letter-spacing="0.06em">LIQ</text>`,
    ];
    for (let y = 44; y <= 204; y += 10) {
      const len = y === 166 || y === 44 || y === 204 ? 5 : 3;
      ticks.push(
        `<line x1="14" y1="${y}" x2="${14 + len}" y2="${y}" stroke="#6B786D" stroke-width="0.7" />`
      );
    }
    ticks.push(
      `<line x1="11" y1="166" x2="20" y2="166" stroke="#132A1E" stroke-width="0.9" />`
    );
    parts.push(`<g opacity="0.85">${ticks.join("")}</g>`);
  }

  // Soil / botanical horizon datum (y = 166)
  if (isTerrestrial) {
    parts.push(`<g stroke="#6B786D" fill="none">
      <line x1="26" y1="166" x2="98" y2="166" stroke-width="0.9" stroke-dasharray="18 3 6 3" />
      <line x1="142" y1="166" x2="214" y2="166" stroke-width="0.9" stroke-dasharray="18 3 6 3" />
      <line x1="48" y1="170.5" x2="74" y2="170.5" stroke-width="0.65" opacity="0.65" />
      <line x1="166" y1="170.5" x2="194" y2="170.5" stroke-width="0.65" opacity="0.65" />
      <line x1="106" y1="172.5" x2="134" y2="172.5" stroke-width="0.55" opacity="0.5" />
    </g>`);
  }

  if (specimen.species === "old-growth-oak") {
    const reserve = Math.max(specimen.reserveUsd || 1000, 1000);
    const rootNorm = clamp((Math.log10(reserve) - 3) / 4, 0.15, 1);
    const tapDepth = 166 + 18 + rootNorm * 40; // 184..224
    const lateralCount = Math.round(4 + rootNorm * 6); // 5..10
    const baseHalfW = (14 + rootNorm * 10) / 2; // 7..12
    const topHalfW = baseHalfW * 0.54;
    const spreadPct = clamp(
      (specimen.holderDistribution?.rest ?? 38) +
        (specimen.holderDistribution?.top21to40 ?? 16),
      12,
      92
    );
    const boughCount = Math.round(3 + (spreadPct / 100) * 4); // 4..7
    const leafClusters = Math.round(12 + (spreadPct / 100) * 26); // 15..36
    const ringCount = clamp(
      Math.round(Math.log2(Math.max(specimen.poolAgeDays ?? 30, 1) + 1)),
      2,
      8
    );

    // 1. Deep Roots below y=166
    const rootPaths: string[] = [];
    const tapWave = (rng() - 0.5) * 8;
    rootPaths.push(
      `<path d="M ${f(120 - baseHalfW * 0.35)} 166 C ${f(120 - 2 + tapWave * 0.4)} ${f(166 + (tapDepth - 166) * 0.45)} ${f(120 + tapWave)} ${f(166 + (tapDepth - 166) * 0.78)} ${f(120 + tapWave * 0.5)} ${f(tapDepth)}" stroke="#132A1E" stroke-width="${f(sw * 1.15)}" fill="none" stroke-linecap="round" />`
    );

    for (let i = 0; i < lateralCount; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const tier = Math.floor(i / 2) / Math.max(Math.ceil(lateralCount / 2), 1);
      const startX = 120 + side * (baseHalfW * (0.2 + tier * 0.65));
      const reachX = 120 + side * (24 + rootNorm * 58 * (0.45 + rng() * 0.55));
      const endY = 166 + 12 + (tapDepth - 166) * (0.28 + tier * 0.52 + rng() * 0.18);
      const ctrl1X = startX + side * (12 + rng() * 14);
      const ctrl1Y = 166 + 6 + rng() * 14;
      const ctrl2X = reachX - side * (8 + rng() * 10);
      const ctrl2Y = endY - 8 + rng() * 10;
      const rootW = Math.max(0.65, sw * (0.95 - tier * 0.4));
      rootPaths.push(
        `<path d="M ${f(startX)} 166 C ${f(ctrl1X)} ${f(ctrl1Y)} ${f(ctrl2X)} ${f(ctrl2Y)} ${f(reachX)} ${f(endY)}" stroke="#132A1E" stroke-width="${f(rootW)}" fill="none" stroke-linecap="round" />`
      );
      // 2 secondary rootlets per lateral root
      for (let sub = 0; sub < 2; sub++) {
        const t = 0.45 + sub * 0.32;
        const sx = startX + (reachX - startX) * t;
        const sy = 166 + (endY - 166) * t + 2;
        const ex = sx + side * (7 + rng() * 11);
        const ey = sy + 6 + rng() * 11;
        rootPaths.push(
          `<path d="M ${f(sx)} ${f(sy)} Q ${f(sx + side * 4)} ${f(sy + 6)} ${f(ex)} ${f(ey)}" stroke="#3A5044" stroke-width="${f(fineSw)}" fill="none" stroke-linecap="round" />`
        );
      }
    }
    parts.push(`<g>${rootPaths.join("")}</g>`);

    // 2. Oak Canopy Foliage Wash & Crosshatch Clusters (behind upper branches)
    const canopyBack: string[] = [];
    const canopyFront: string[] = [];
    const boughTips: [number, number][] = [];

    for (let i = 0; i < boughCount; i++) {
      const frac = boughCount === 1 ? 0.5 : i / (boughCount - 1);
      const angleDeg = -148 + frac * 116 + (rng() - 0.5) * 9;
      const len = 42 + (1 - Math.abs(frac - 0.5) * 1.1) * 26 + rng() * 10;
      const [tx, ty] = polar(120, 108, len, angleDeg);
      boughTips.push([clamp(tx, 46, 194), clamp(ty, 38, 106)]);
    }

    for (let i = 0; i < leafClusters; i++) {
      const tip = boughTips[i % boughTips.length];
      const jitterAngle = rng() * Math.PI * 2;
      const jitterR = 4 + rng() * 20;
      const cx = clamp(tip[0] + Math.cos(jitterAngle) * jitterR, 38, 202);
      const cy = clamp(tip[1] + Math.sin(jitterAngle) * jitterR * 0.76, 30, 114);
      const rx = 10 + rng() * 9;
      const ry = 7 + rng() * 6;
      const rot = (rng() - 0.5) * 50;
      const cluster = `<g transform="translate(${f(cx)} ${f(cy)}) rotate(${f(rot)})">
        <ellipse cx="0" cy="0" rx="${f(rx)}" ry="${f(ry)}" fill="#E4EFE8" stroke="#132A1E" stroke-width="${f(fineSw * 1.1)}" />
        <ellipse cx="0" cy="0" rx="${f(rx * 0.88)}" ry="${f(ry * 0.85)}" fill="url(#hatch-spruce-${uid})" stroke="none" />
        <path d="M ${f(-rx * 0.55)} 0 Q 0 ${f(-ry * 0.25)} ${f(rx * 0.55)} 0" stroke="#1B6B4A" stroke-width="0.55" fill="none" opacity="0.65" />
      </g>`;
      if (i % 3 === 0) {
        canopyFront.push(cluster);
      } else {
        canopyBack.push(cluster);
      }
    }

    parts.push(`<g>${canopyBack.join("")}</g>`);

    // 3. Flared Oak Trunk & Etched Bark Contours (y = 108..166)
    const lean = (rng() - 0.5) * 4;
    const trunkPath = `M ${f(120 - baseHalfW)} 166
      C ${f(120 - baseHalfW * 0.65)} 148 ${f(120 - topHalfW + lean)} 128 ${f(120 - topHalfW + lean)} 108
      L ${f(120 + topHalfW + lean)} 108
      C ${f(120 + topHalfW + lean)} 128 ${f(120 + baseHalfW * 0.65)} 148 ${f(120 + baseHalfW)} 166 Z`;

    const barkLines: string[] = [];
    const barkCount = Math.round(3 + rootNorm * 2);
    for (let b = 0; b < barkCount; b++) {
      const ratio = (b + 1) / (barkCount + 1) - 0.5;
      const bxBot = 120 + ratio * baseHalfW * 1.3;
      const bxTop = 120 + lean + ratio * topHalfW * 1.2;
      barkLines.push(
        `<path d="M ${f(bxBot)} 163 Q ${f((bxBot + bxTop) / 2 + (rng() - 0.5) * 2)} 136 ${f(bxTop)} 112" stroke="#132A1E" stroke-width="0.65" fill="none" opacity="0.7" />`
      );
    }

    // 4. Primary Bifurcating Boughs
    const boughLines: string[] = [];
    for (let i = 0; i < boughTips.length; i++) {
      const [tx, ty] = boughTips[i];
      const mx = (120 + lean + tx) / 2 + (rng() - 0.5) * 8;
      const my = (108 + ty) / 2 + 4;
      boughLines.push(
        `<path d="M ${f(120 + lean)} 110 Q ${f(mx)} ${f(my)} ${f(tx)} ${f(ty)}" stroke="#132A1E" stroke-width="${f(sw * 1.15)}" fill="none" stroke-linecap="round" />`
      );
      // Secondary fork
      const forkX = mx + (tx - 120) * 0.35 + (rng() - 0.5) * 14;
      const forkY = my - 10 - rng() * 12;
      boughLines.push(
        `<path d="M ${f(mx)} ${f(my)} Q ${f((mx + forkX) / 2)} ${f(my - 4)} ${f(forkX)} ${f(forkY)}" stroke="#132A1E" stroke-width="${f(fineSw * 1.1)}" fill="none" stroke-linecap="round" />`
      );
    }

    parts.push(`<g>
      <path d="${trunkPath}" fill="#FDFBF5" stroke="#132A1E" stroke-width="${f(sw)}" stroke-linejoin="round" />
      <path d="${trunkPath}" fill="url(#hatch-ink-${uid})" stroke="none" />
      ${barkLines.join("")}
      ${boughLines.join("")}
    </g>`);

    parts.push(`<g>${canopyFront.join("")}</g>`);

    // 5. Gilded Acorns when gtScore >= 70
    if ((specimen.gtScore ?? 0) >= 70) {
      const acornCount = Math.min(4, boughTips.length);
      const acorns: string[] = [];
      for (let a = 0; a < acornCount; a++) {
        const [tx, ty] = boughTips[a];
        const ax = clamp(tx + (a % 2 === 0 ? -5 : 5), 48, 192);
        const ay = clamp(ty + 8, 46, 118);
        acorns.push(`<g transform="translate(${f(ax)} ${f(ay)})">
          <line x1="0" y1="-5" x2="0" y2="-2" stroke="#132A1E" stroke-width="0.7" />
          <ellipse cx="0" cy="2" rx="3.2" ry="4.2" fill="#9E6B1E" stroke="#132A1E" stroke-width="0.8" />
          <path d="M -3.5 -0.8 Q 0 -3.2 3.5 -0.8 Q 0 0.8 -3.5 -0.8 Z" fill="#132A1E" />
        </g>`);
      }
      parts.push(`<g>${acorns.join("")}</g>`);
    }

    // 6. Concentric Age-Ring Cross-Section Medallion on md and lg
    if (size === "lg" || size === "md") {
      const mr = size === "lg" ? 21 : 15;
      const mx = 198;
      const my = 198;
      const rings: string[] = [
        `<circle cx="${mx}" cy="${my}" r="${mr}" fill="#FDFBF5" stroke="#132A1E" stroke-width="1.1" />`,
      ];
      for (let r = 1; r <= ringCount; r++) {
        const rr = (mr - 2.5) * (r / (ringCount + 0.5));
        const col = r % 2 === 0 ? "#9E6B1E" : "#132A1E";
        rings.push(
          `<circle cx="${mx}" cy="${my}" r="${f(rr)}" fill="none" stroke="${col}" stroke-width="0.65" opacity="0.8" />`
        );
      }
      rings.push(`<circle cx="${mx}" cy="${my}" r="1.2" fill="#132A1E" />`);
      if (size === "lg") {
        rings.push(
          `<text x="${mx}" y="${my + mr + 10}" text-anchor="middle" font-family="ui-monospace,monospace" font-size="7" fill="#4E6155">${ringCount} RINGS</text>`
        );
      }
      parts.push(`<g>${rings.join("")}</g>`);
    }
  } else if (specimen.species === "golden-finch") {
    const spread = specimen.rwaSpreadPct ?? 0;
    const tiltDeg = clamp(spread * 6, -14, 14);
    const mirror = rng() > 0.5 ? 1 : -1;
    const wingBars = clamp(Math.round((specimen.gtScore ?? 65) / 18), 3, 6);
    const reserve = Math.max(specimen.reserveUsd || 5000, 1000);
    const stippleCount = clamp(
      Math.round(6 + ((Math.log10(reserve) - 3) / 4) * 12),
      6,
      18
    );

    // Fulcrum & baseline
    parts.push(`<g>
      <line x1="48" y1="190" x2="192" y2="190" stroke="#6B786D" stroke-width="0.9" />
      <line x1="88" y1="194" x2="152" y2="194" stroke="#C7BEA8" stroke-width="0.65" />
      <polygon points="120,162 110,190 130,190" fill="#F5EBD6" stroke="#132A1E" stroke-width="${f(sw)}" stroke-linejoin="round" />
      <polygon points="120,166 113,188 127,188" fill="url(#hatch-brass-${uid})" stroke="none" />
      <circle cx="120" cy="162" r="3" fill="#9E6B1E" stroke="#132A1E" stroke-width="0.9" />
    </g>`);

    // Rotated Balance Beam + Plumb Pans + Laurel Leaves
    const rad = (tiltDeg * Math.PI) / 180;
    const leftPanX = 120 + (46 - 120) * Math.cos(rad);
    const leftPanY = 162 + (46 - 120) * Math.sin(rad);
    const rightPanX = 120 + (194 - 120) * Math.cos(rad);
    const rightPanY = 162 + (194 - 120) * Math.sin(rad);

    const beamSvg = `<g transform="rotate(${f(tiltDeg)} 120 162)">
      <path d="M 34 162 Q 120 159.5 206 162" stroke="#132A1E" stroke-width="${f(sw * 1.25)}" fill="none" stroke-linecap="round" />
      <line x1="46" y1="158" x2="46" y2="166" stroke="#9E6B1E" stroke-width="1" />
      <line x1="194" y1="158" x2="194" y2="166" stroke="#9E6B1E" stroke-width="1" />
      <path d="M 206 162 Q 216 154 222 157 Q 214 164 206 162 Z" fill="#E4EFE8" stroke="#1B6B4A" stroke-width="0.9" />
      <path d="M 34 162 Q 24 155 19 159 Q 26 165 34 162 Z" fill="#E4EFE8" stroke="#1B6B4A" stroke-width="0.9" />
    </g>`;

    const pansSvg = `<g>
      <line x1="${f(leftPanX)}" y1="${f(leftPanY)}" x2="${f(leftPanX - 8)}" y2="${f(leftPanY + 20)}" stroke="#9E6B1E" stroke-width="0.8" />
      <line x1="${f(leftPanX)}" y1="${f(leftPanY)}" x2="${f(leftPanX + 8)}" y2="${f(leftPanY + 20)}" stroke="#9E6B1E" stroke-width="0.8" />
      <path d="M ${f(leftPanX - 11)} ${f(leftPanY + 20)} Q ${f(leftPanX)} ${f(leftPanY + 25)} ${f(leftPanX + 11)} ${f(leftPanY + 20)} Z" fill="#F5EBD6" stroke="#132A1E" stroke-width="0.9" />
      <line x1="${f(rightPanX)}" y1="${f(rightPanY)}" x2="${f(rightPanX - 8)}" y2="${f(rightPanY + 20)}" stroke="#9E6B1E" stroke-width="0.8" />
      <line x1="${f(rightPanX)}" y1="${f(rightPanY)}" x2="${f(rightPanX + 8)}" y2="${f(rightPanY + 20)}" stroke="#9E6B1E" stroke-width="0.8" />
      <path d="M ${f(rightPanX - 11)} ${f(rightPanY + 20)} Q ${f(rightPanX)} ${f(rightPanY + 25)} ${f(rightPanX + 11)} ${f(rightPanY + 20)} Z" fill="#F5EBD6" stroke="#132A1E" stroke-width="0.9" />
      ${
        size === "lg"
          ? `<text x="${f(leftPanX)}" y="${f(leftPanY + 34)}" text-anchor="middle" font-family="ui-monospace,monospace" font-size="7.5" fill="#4E6155">TradFi</text>
             <text x="${f(rightPanX)}" y="${f(rightPanY + 34)}" text-anchor="middle" font-family="ui-monospace,monospace" font-size="7.5" fill="#7D5314">SOL</text>`
          : ""
      }
    </g>`;

    // Audubon Goldfinch Songbird Profile perched on the balance twig
    const stipples: string[] = [];
    for (let s = 0; s < stippleCount; s++) {
      const sx = 114 + rng() * 28;
      const sy = 102 + rng() * 32;
      stipples.push(
        `<circle cx="${f(sx)}" cy="${f(sy)}" r="0.85" fill="#9E6B1E" opacity="0.78" />`
      );
    }

    const bars: string[] = [];
    for (let b = 0; b < wingBars; b++) {
      const t = b / Math.max(wingBars - 1, 1);
      const bx1 = 92 + t * 24;
      const by1 = 103 + t * 14;
      const bx2 = 104 + t * 24;
      const by2 = 96 + t * 14;
      bars.push(
        `<line x1="${f(bx1)}" y1="${f(by1)}" x2="${f(bx2)}" y2="${f(by2)}" stroke="#9E6B1E" stroke-width="1.35" stroke-linecap="round" />`
      );
    }

    const finchTransform =
      mirror === 1
        ? `translate(0 0)`
        : `translate(240 0) scale(-1 1)`;

    const birdSvg = `<g transform="rotate(${f(tiltDeg * 0.45)} 120 162)">
      <g transform="${finchTransform}">
        <!-- Legs & perched claws -->
        <path d="M 116 142 L 114 160 M 126 143 L 128 160" stroke="#132A1E" stroke-width="${f(sw)}" stroke-linecap="round" />
        <path d="M 110 161 Q 114 159 118 162 M 124 161 Q 128 159 132 162" stroke="#132A1E" stroke-width="0.9" fill="none" />
        <!-- Forked tail feathers -->
        <path d="M 94 128 L 62 146 L 73 147 L 64 155 L 98 136 Z" fill="#F5EBD6" stroke="#132A1E" stroke-width="${f(sw)}" stroke-linejoin="round" />
        <path d="M 94 128 L 62 146 L 73 147 L 64 155 L 98 136 Z" fill="url(#hatch-ink-${uid})" stroke="none" />
        <!-- Songbird body & plump breast -->
        <path d="M 90 120 C 94 94 114 78 132 72 C 145 68 156 76 156 88 C 156 98 148 106 146 116 C 144 134 130 146 112 145 C 99 144 90 134 90 120 Z" fill="#F5EBD6" stroke="#132A1E" stroke-width="${f(sw)}" stroke-linejoin="round" />
        <path d="M 90 120 C 94 94 114 78 132 72 C 145 68 156 76 156 88 C 156 98 148 106 146 116 C 144 134 130 146 112 145 C 99 144 90 134 90 120 Z" fill="url(#hatch-brass-${uid})" stroke="none" />
        <!-- Crown cap -->
        <path d="M 131 72 C 141 68 151 73 154 81 C 146 79 138 78 131 78 Z" fill="#132A1E" opacity="0.88" />
        <!-- Conical finch beak -->
        <polygon points="155,83 171,86 155,91" fill="#9E6B1E" stroke="#132A1E" stroke-width="1" stroke-linejoin="round" />
        <line x1="155" y1="87" x2="169" y2="86.5" stroke="#132A1E" stroke-width="0.65" />
        <!-- Eye with crisp catchlight -->
        <circle cx="145" cy="84" r="2.6" fill="#132A1E" />
        <circle cx="145.8" cy="83.2" r="0.8" fill="#FDFBF5" />
        <!-- Layered folded wing -->
        <path d="M 129 94 C 110 96 92 110 82 132 C 98 133 118 124 131 112 C 134 106 134 98 129 94 Z" fill="#FDFBF5" stroke="#132A1E" stroke-width="${f(sw)}" stroke-linejoin="round" />
        <path d="M 129 94 C 110 96 92 110 82 132 C 98 133 118 124 131 112 C 134 106 134 98 129 94 Z" fill="url(#hatch-ink-${uid})" stroke="none" />
        ${bars.join("")}
        ${stipples.join("")}
      </g>
    </g>`;

    parts.push(beamSvg, pansSvg, birdSvg);
  } else if (specimen.species === "fresh-sprout") {
    const pct = clamp(
      specimen.launchpadGraduated ? 100 : (specimen.launchpadProgressPct ?? 52),
      8,
      100
    );
    const stemH = 38 + (pct / 100) * 52; // 42..90
    const leafAngle = 20 + (pct / 100) * 48; // 24..68 deg
    const traders = Math.max(specimen.uniqueTraders24h ?? 20, 5);
    const buds = clamp(Math.round(Math.log10(traders) * 2), 2, 6);
    const reserve = Math.max(specimen.reserveUsd || 2000, 500);
    const rootDepth = clamp(
      14 + ((Math.log10(reserve) - 2.7) / 3.5) * 18,
      14,
      32
    );

    // 1. Semicircular Launchpad Graduation Protractor Arc (r = 72 around (120, 166))
    const arcTicks: string[] = [];
    for (let deg = 180; deg <= 360; deg += 30) {
      const [ix, iy] = polar(120, 166, 68, deg);
      const [ox, oy] = polar(120, 166, 75, deg);
      arcTicks.push(
        `<line x1="${f(ix)}" y1="${f(iy)}" x2="${f(ox)}" y2="${f(oy)}" stroke="#9E6B1E" stroke-width="0.85" opacity="0.85" />`
      );
    }

    const endDeg = 180 + (pct / 100) * 180;
    const progressArc = describeArc(120, 166, 72, 180, Math.min(359.5, endDeg));
    const [tipX, tipY] = polar(120, 166, 72, endDeg);

    parts.push(`<g>
      <path d="M 48 166 A 72 72 0 0 1 192 166" fill="none" stroke="#C7BEA8" stroke-width="1.1" stroke-dasharray="3 3" />
      ${arcTicks.join("")}
      <path d="${progressArc}" fill="none" stroke="#1B6B4A" stroke-width="2.2" stroke-linecap="round" />
      <circle cx="${f(tipX)}" cy="${f(tipY)}" r="3.4" fill="#9E6B1E" stroke="#132A1E" stroke-width="0.9" />
    </g>`);

    // Sunburst graduation crown at apex when graduated
    if (specimen.launchpadGraduated === true) {
      const rays: string[] = [];
      for (let i = 0; i < 5; i++) {
        const deg = -140 + i * 25;
        const [x1, y1] = polar(120, 86, 4.5, deg);
        const [x2, y2] = polar(120, 86, 12.5, deg);
        rays.push(
          `<line x1="${f(x1)}" y1="${f(y1)}" x2="${f(x2)}" y2="${f(y2)}" stroke="#9E6B1E" stroke-width="1.15" stroke-linecap="round" />`
        );
      }
      parts.push(`<g>
        ${rays.join("")}
        <circle cx="120" cy="86" r="2.8" fill="#F5EBD6" stroke="#9E6B1E" stroke-width="1" />
      </g>`);
    }

    // 2. Nascent Root Fibers below y=166
    const roots: string[] = [];
    for (let r = 0; r < 5; r++) {
      const spread = (r - 2) * (7 + rng() * 4);
      const dy = rootDepth * (0.65 + (r === 2 ? 0.35 : rng() * 0.3));
      roots.push(
        `<path d="M 120 166 Q ${f(120 + spread * 0.45)} ${f(166 + dy * 0.55)} ${f(120 + spread)} ${f(166 + dy)}" stroke="#132A1E" stroke-width="${f(r === 2 ? sw * 0.85 : fineSw)}" fill="none" stroke-linecap="round" />`
      );
    }
    parts.push(`<g>${roots.join("")}</g>`);

    // 3. Split Seed Coat Hull at (120, 166)
    parts.push(`<g>
      <path d="M 111 166 C 110 158 117 156 120 162 C 117 167 113 169 111 166 Z" fill="#F5EBD6" stroke="#132A1E" stroke-width="${f(sw * 0.9)}" />
      <path d="M 129 166 C 130 158 123 156 120 162 C 123 167 127 169 129 166 Z" fill="#F5EBD6" stroke="#132A1E" stroke-width="${f(sw * 0.9)}" />
    </g>`);

    // 4. S-Curved Stem + Cotyledon Leaves + Apical Buds
    const topY = 166 - stemH;
    const sway = (rng() - 0.5) * 10;
    const stemPath = `M 120 164 C ${f(120 - sway)} ${f(164 - stemH * 0.38)} ${f(120 + sway)} ${f(164 - stemH * 0.72)} 120 ${f(topY)}`;

    const leafLen = 28 + (pct / 100) * 16;
    const renderCotyledon = (side: -1 | 1) => {
      const rot = side * leafAngle;
      return `<g transform="translate(120 ${f(topY + 6)}) rotate(${f(rot)})">
        <path d="M 0 0 C ${f(side * leafLen * 0.25)} ${f(-leafLen * 0.42)} ${f(side * leafLen * 0.85)} ${f(-leafLen * 0.36)} ${f(side * leafLen)} ${f(-leafLen * 0.08)} C ${f(side * leafLen * 0.78)} ${f(leafLen * 0.24)} ${f(side * leafLen * 0.24)} ${f(leafLen * 0.16)} 0 0 Z" fill="#E8F1E6" stroke="#132A1E" stroke-width="${f(sw)}" stroke-linejoin="round" />
        <path d="M 0 0 C ${f(side * leafLen * 0.25)} ${f(-leafLen * 0.42)} ${f(side * leafLen * 0.85)} ${f(-leafLen * 0.36)} ${f(side * leafLen)} ${f(-leafLen * 0.08)} C ${f(side * leafLen * 0.78)} ${f(leafLen * 0.24)} ${f(side * leafLen * 0.24)} ${f(leafLen * 0.16)} 0 0 Z" fill="url(#hatch-sage-${uid})" stroke="none" />
        <path d="M 0 0 Q ${f(side * leafLen * 0.48)} ${f(-leafLen * 0.12)} ${f(side * leafLen * 0.9)} ${f(-leafLen * 0.08)}" stroke="#2D6E4E" stroke-width="0.85" fill="none" />
        <path d="M ${f(side * leafLen * 0.35)} ${f(-leafLen * 0.07)} L ${f(side * leafLen * 0.5)} ${f(-leafLen * 0.22)} M ${f(side * leafLen * 0.58)} ${f(-leafLen * 0.09)} L ${f(side * leafLen * 0.7)} ${f(leafLen * 0.06)}" stroke="#2D6E4E" stroke-width="0.55" fill="none" opacity="0.75" />
      </g>`;
    };

    const budNodes: string[] = [];
    for (let b = 0; b < buds; b++) {
      const frac = buds === 1 ? 0.5 : b / (buds - 1);
      const bDeg = -135 + frac * 90;
      const [bx, by] = polar(120, topY, 10 + (b % 2) * 5, bDeg);
      budNodes.push(
        `<line x1="120" y1="${f(topY)}" x2="${f(bx)}" y2="${f(by)}" stroke="#2D6E4E" stroke-width="0.8" />`,
        `<circle cx="${f(bx)}" cy="${f(by)}" r="2.3" fill="#E8F1E6" stroke="#132A1E" stroke-width="0.85" />`
      );
    }

    parts.push(`<g>
      <path d="${stemPath}" fill="none" stroke="#132A1E" stroke-width="${f(sw * 1.15)}" stroke-linecap="round" />
      ${renderCotyledon(-1)}
      ${renderCotyledon(1)}
      ${budNodes.join("")}
    </g>`);
  } else if (specimen.species === "sunburst-butterfly") {
    const traders = Math.max(specimen.uniqueTraders24h ?? 80, 10);
    const traderNorm = clamp((Math.log10(traders) - 1) / 3, 0.15, 1);
    const halfSpan = (128 + traderNorm * 64) / 2; // 69..96
    const veinsPerSide = Math.round(4 + traderNorm * 6); // 5..10
    const vol = Math.max(specimen.volume24hUsd || 10_000, 1_000);
    const tailLen = clamp(10 + ((Math.log10(vol) - 3) / 5) * 16, 10, 26);

    const buys = Math.max(specimen.buys24h ?? 50, 0);
    const sells = Math.max(specimen.sells24h ?? 50, 0);
    const buyShare = clamp(buys / Math.max(buys + sells, 1), 0.15, 0.85);
    const leftEyeR = 6 + buyShare * 10; // 6..16
    const rightEyeR = 6 + (1 - buyShare) * 10; // 6..16

    const renderWingSide = (side: -1 | 1) => {
      const eyeR = side === -1 ? leftEyeR : rightEyeR;
      const eyeAccent = side === -1 ? "#1B6B4A" : "#9E6B1E";
      const wingW = halfSpan;
      const fxTip = 120 + side * wingW;
      const fyTip = 74 - traderNorm * 12;
      const fMidX = 120 + side * (wingW * 0.84);
      const fMidY = 126;

      // Forewing silhouette
      const forePath = `M 120 100 C ${f(120 + side * wingW * 0.38)} ${f(66 - traderNorm * 8)} ${f(120 + side * wingW * 0.86)} ${f(58 - traderNorm * 10)} ${f(fxTip)} ${f(fyTip)} C ${f(120 + side * (wingW * 1.02))} ${f(102)} ${f(fMidX)} ${f(fMidY)} 120 124 Z`;

      // Scalloped Swallowtail Hindwing with volume-scaled tail streamer
      const hxOuter = 120 + side * (wingW * 0.72);
      const tailX = 120 + side * (wingW * 0.42);
      const tailY = 178 + tailLen;
      const hindPath = `M 120 124 C ${f(120 + side * wingW * 0.65)} 126 ${f(hxOuter)} 148 ${f(120 + side * wingW * 0.6)} 166 C ${f(120 + side * wingW * 0.52)} 172 ${f(tailX + side * 4)} 174 ${f(tailX)} ${f(tailY)} C ${f(tailX - side * 5)} ${f(tailY - 6)} ${f(120 + side * wingW * 0.28)} 176 ${f(120 + side * wingW * 0.2)} 164 C ${f(120 + side * 12)} 154 120 144 120 124 Z`;

      // Radiating copperplate wing veins
      const veins: string[] = [];
      for (let v = 0; v < veinsPerSide; v++) {
        const frac = v / Math.max(veinsPerSide - 1, 1);
        const targetX =
          120 + side * (wingW * (0.48 + (1 - Math.abs(frac - 0.35)) * 0.44));
        const targetY = 74 + frac * 94 + (rng() - 0.5) * 3;
        const startY = 104 + frac * 24;
        veins.push(
          `<path d="M 120 ${f(startY)} Q ${f(120 + side * wingW * 0.36)} ${f((startY + targetY) / 2 - 4)} ${f(targetX)} ${f(targetY)}" stroke="#2E5D66" stroke-width="0.65" fill="none" opacity="0.72" />`
        );
      }

      // Asymmetric order-flow ocellus / eyespot
      const eyeX = 120 + side * (wingW * 0.58);
      const eyeY = 98;
      const hindEyeX = 120 + side * (wingW * 0.38);
      const hindEyeY = 148;
      const hindEyeR = Math.max(3.5, eyeR * 0.48);

      return `<g>
        <path d="${hindPath}" fill="#E3EEF0" stroke="#132A1E" stroke-width="${f(sw)}" stroke-linejoin="round" />
        <path d="${hindPath}" fill="url(#hatch-slate-${uid})" stroke="none" />
        <path d="${forePath}" fill="#E3EEF0" stroke="#132A1E" stroke-width="${f(sw)}" stroke-linejoin="round" />
        <path d="${forePath}" fill="url(#hatch-slate-${uid})" stroke="none" />
        ${veins.join("")}
        <circle cx="${f(eyeX)}" cy="${f(eyeY)}" r="${f(eyeR)}" fill="#FDFBF5" stroke="${eyeAccent}" stroke-width="1.35" />
        <circle cx="${f(eyeX)}" cy="${f(eyeY)}" r="${f(eyeR * 0.62)}" fill="${eyeAccent}" fill-opacity="0.22" stroke="#132A1E" stroke-width="0.85" />
        <circle cx="${f(eyeX)}" cy="${f(eyeY)}" r="${f(Math.max(1.8, eyeR * 0.24))}" fill="#132A1E" />
        <circle cx="${f(hindEyeX)}" cy="${f(hindEyeY)}" r="${f(hindEyeR)}" fill="#FDFBF5" stroke="#9E6B1E" stroke-width="1" />
        <circle cx="${f(hindEyeX)}" cy="${f(hindEyeY)}" r="${f(hindEyeR * 0.45)}" fill="#2E5D66" />
      </g>`;
    };

    // Segmented dorsal thorax, abdomen, and twin clubbed antennae
    const bodySvg = `<g>
      <path d="M 118 82 Q 108 62 98 52" fill="none" stroke="#132A1E" stroke-width="1" stroke-linecap="round" />
      <circle cx="97.5" cy="51.5" r="2.1" fill="#132A1E" />
      <path d="M 122 82 Q 132 62 142 52" fill="none" stroke="#132A1E" stroke-width="1" stroke-linecap="round" />
      <circle cx="142.5" cy="51.5" r="2.1" fill="#132A1E" />
      <circle cx="120" cy="84" r="4.5" fill="#132A1E" />
      <ellipse cx="120" cy="103" rx="5.5" ry="14" fill="#132A1E" />
      <ellipse cx="120" cy="140" rx="4.2" ry="24" fill="#FDFBF5" stroke="#132A1E" stroke-width="${f(sw)}" />
      <line x1="116.5" y1="128" x2="123.5" y2="128" stroke="#132A1E" stroke-width="0.75" />
      <line x1="116" y1="136" x2="124" y2="136" stroke="#132A1E" stroke-width="0.75" />
      <line x1="116.3" y1="144" x2="123.7" y2="144" stroke="#132A1E" stroke-width="0.75" />
      <line x1="117" y1="152" x2="123" y2="152" stroke="#132A1E" stroke-width="0.75" />
    </g>`;

    parts.push(renderWingSide(-1), renderWingSide(1), bodySvg);
  } else if (specimen.species === "glass-orchid") {
    const fdv = Math.max(specimen.fdvUsd ?? 1_000_000, 100_000);
    const fdvScale = clamp((Math.log10(fdv) - 5) / 4, 0.2, 1);
    const bloomScale = 0.78 + fdvScale * 0.44; // 0.78..1.22
    const stemHeight = 108 + fdvScale * 18; // 108..126
    const bloomY = 166 - stemHeight + 28; // ~68..86
    const shallowPx = clamp((specimen.reserveToFdvPct ?? 0.6) / 2.0, 0.2, 1.0) * 20; // 4..20px!
    const sway = (rng() - 0.5) * 14;

    // 1. Deliberately stunted wispy vermilion roots (4..20px below y=166)
    const rootCount = 3 + Math.floor(rng() * 3); // 3..5
    const rootPaths: string[] = [];
    for (let r = 0; r < rootCount; r++) {
      const spread = (r - (rootCount - 1) / 2) * (9 + rng() * 5);
      const depth = shallowPx * (0.55 + rng() * 0.45);
      rootPaths.push(
        `<path d="M 120 166 Q ${f(120 + spread * 0.5)} ${f(166 + depth * 0.6)} ${f(120 + spread)} ${f(166 + depth)}" stroke="#B83227" stroke-width="0.9" fill="none" stroke-linecap="round" />`
      );
    }

    // Vermilion dimension bracket contrasting tiny root depth vs towering bloom
    if (size === "lg" || size === "md") {
      const bx = 162;
      const yEnd = 166 + Math.max(6, shallowPx);
      rootPaths.push(`<g stroke="#B83227" stroke-width="0.8" fill="none">
        <line x1="${bx}" y1="166" x2="${bx}" y2="${f(yEnd)}" />
        <line x1="${bx - 3}" y1="166" x2="${bx + 3}" y2="166" />
        <line x1="${bx - 3}" y1="${f(yEnd)}" x2="${bx + 3}" y2="${f(yEnd)}" />
      </g>`);
      if (size === "lg") {
        rootPaths.push(
          `<text x="${bx + 6}" y="${f(166 + Math.max(8, shallowPx * 0.7))}" font-family="ui-monospace,monospace" font-size="7.5" fill="#B83227">${f(specimen.reserveToFdvPct ?? 0)}% LIQ</text>`
        );
      }
    }
    parts.push(`<g>${rootPaths.join("")}</g>`);

    // 2. Slender hollow glass stem
    parts.push(`<g fill="none">
      <path d="M 120 166 C ${f(120 + sway)} ${f(166 - stemHeight * 0.35)} ${f(120 - sway * 0.6)} ${f(166 - stemHeight * 0.72)} 120 ${f(bloomY + 12)}" stroke="#132A1E" stroke-width="1.1" stroke-linecap="round" />
      <path d="M 118 142 Q 100 130 94 114 Q 108 124 118 138" stroke="#6B786D" stroke-width="0.85" stroke-dasharray="2.5 2" />
    </g>`);

    // 3. Oversized Hollow 5-Petal + Central Labellum Blown-Glass Orchid Bloom (ZERO solid fill!)
    const petalAngles = [-90, -25, 25, 155, -155];
    const petals: string[] = [];
    for (let i = 0; i < petalAngles.length; i++) {
      const ang = petalAngles[i] + (rng() - 0.5) * 4;
      const pLen = i === 0 ? 40 : i === 1 || i === 4 ? 36 : 30;
      const pWid = i === 0 ? 15 : 13;
      petals.push(`<g transform="rotate(${f(ang)})">
        <path d="M 0 0 C ${f(pLen * 0.35)} ${f(-pWid)} ${f(pLen * 0.85)} ${f(-pWid * 0.7)} ${f(pLen)} 0 C ${f(pLen * 0.85)} ${f(pWid * 0.7)} ${f(pLen * 0.35)} ${f(pWid)} 0 0 Z" fill="none" stroke="#132A1E" stroke-width="${f(sw)}" />
        <path d="M 4 0 C ${f(pLen * 0.36)} ${f(-pWid * 0.68)} ${f(pLen * 0.78)} ${f(-pWid * 0.45)} ${f(pLen - 4)} 0 C ${f(pLen * 0.78)} ${f(pWid * 0.45)} ${f(pLen * 0.36)} ${f(pWid * 0.68)} 4 0 Z" fill="none" stroke="#6B786D" stroke-width="0.75" stroke-dasharray="2.5 2.5" />
        <line x1="${f(pLen * 0.38)}" y1="${f(-pWid * 0.25)}" x2="${f(pLen * 0.54)}" y2="${f(-pWid * 0.42)}" stroke="#4E6155" stroke-width="0.65" />
      </g>`);
    }

    // Central hollow labellum cup + 3 diagonal glass specular glint ticks
    const labellum = `<g>
      <path d="M -11 2 C -14 14 -8 24 0 26 C 8 24 14 14 11 2 C 5 6 -5 6 -11 2 Z" fill="#FDFBF5" fill-opacity="0.35" stroke="#132A1E" stroke-width="${f(sw)}" />
      <path d="M -7 6 C -8 13 -4 19 0 21 C 4 19 8 13 7 6" fill="none" stroke="#6B786D" stroke-width="0.7" stroke-dasharray="2 2" />
      <circle cx="0" cy="3" r="3.4" fill="none" stroke="#132A1E" stroke-width="1" />
      <line x1="-18" y1="-22" x2="-12" y2="-28" stroke="#132A1E" stroke-width="0.75" opacity="0.75" />
      <line x1="16" y1="-16" x2="21" y2="-21" stroke="#132A1E" stroke-width="0.75" opacity="0.75" />
      <line x1="8" y1="12" x2="12" y2="8" stroke="#4E6155" stroke-width="0.7" opacity="0.8" />
    </g>`;

    parts.push(
      `<g transform="translate(120 ${f(bloomY)}) scale(${f(bloomScale)})">${petals.join("")}${labellum}</g>`
    );
  } else {
    // 6. mirage-spore (Spora Fallax)
    const top10Pct = clamp(specimen.holderDistribution?.top10 ?? 78, 15, 100);
    const anomPct = specimen.anomalousTradeSharePct ?? 12;
    const sporeCount = clamp(Math.round(anomPct / 4) + 5, 5, 18);
    const bodyR = 38 + rng() * 8; // 38..46
    const cy = 118;

    // 1. Outer calibrated Top-10 Holder Concentration Ring (r = 56)
    const sweepDeg = clamp((top10Pct / 100) * 359.2, 24, 359.2);
    const ringArc = describeArc(120, cy, 56, -90, -90 + sweepDeg);
    parts.push(`<g>
      <circle cx="120" cy="${cy}" r="56" fill="none" stroke="#C7BEA8" stroke-width="1" stroke-dasharray="2 3" />
      <path d="${ringArc}" fill="none" stroke="#B83227" stroke-width="3" stroke-linecap="round" />
    </g>`);

    // 2. Narrow fractured stalk & 2 tiny disconnected root ticks
    parts.push(`<g stroke="#132A1E" fill="none">
      <path d="M 116 156 L 118 166 M 124 156 L 122 166" stroke-width="1" stroke-dasharray="2.5 2" />
      <line x1="115" y1="171" x2="112" y2="176" stroke="#B83227" stroke-width="0.85" stroke-dasharray="1.5 2" />
      <line x1="125" y1="171" x2="128" y2="175" stroke="#B83227" stroke-width="0.85" stroke-dasharray="1.5 2" />
    </g>`);

    // 3. Dashed Wireframe Puffball Body (never solid!)
    parts.push(`<g>
      <circle cx="120" cy="${cy}" r="${f(bodyR)}" fill="#F7E4E1" fill-opacity="0.48" stroke="#132A1E" stroke-width="${f(sw)}" stroke-dasharray="3.5 3" />
      <circle cx="120" cy="${cy}" r="${f(bodyR * 0.92)}" fill="url(#hatch-vermilion-${uid})" stroke="none" />
      <ellipse cx="120" cy="${cy}" rx="${f(bodyR * 0.52)}" ry="${f(bodyR)}" fill="none" stroke="#132A1E" stroke-width="0.8" stroke-dasharray="3 3" opacity="0.72" />
      <ellipse cx="120" cy="${cy}" rx="${f(bodyR)}" ry="${f(bodyR * 0.36)}" fill="none" stroke="#132A1E" stroke-width="0.8" stroke-dasharray="3 3" opacity="0.72" />
      <ellipse cx="120" cy="${f(cy - bodyR + 3)}" rx="7" ry="2.6" fill="#FDFBF5" stroke="#B83227" stroke-width="1.1" />
    </g>`);

    // 4. Floating Anomalous Vermilion Spore Cloud drifting upward (y = 24..72)
    const spores: string[] = [];
    for (let s = 0; s < sporeCount; s++) {
      const sx = 120 + (rng() - 0.5) * (28 + (s / sporeCount) * 78);
      const sy = 26 + rng() * 46;
      const sr = 1.6 + rng() * 2.1;
      if (s % 2 === 0) {
        spores.push(
          `<polygon points="${f(sx)},${f(sy - sr)} ${f(sx + sr)},${f(sy)} ${f(sx)},${f(sy + sr)} ${f(sx - sr)},${f(sy)}" fill="#B83227" fill-opacity="${f(0.55 + rng() * 0.4)}" />`
        );
      } else {
        spores.push(
          `<circle cx="${f(sx)}" cy="${f(sy)}" r="${f(sr * 0.72)}" fill="#B83227" fill-opacity="${f(0.5 + rng() * 0.4)}" />`
        );
      }
    }
    parts.push(`<g>${spores.join("")}</g>`);

    // 5. Authority Hazard Stamp Markers (Mint / Freeze unrevoked)
    const drawHazardTriangle = (hx: number, hy: number, tag: string) => `<g transform="translate(${hx} ${hy})">
      <polygon points="0,-10 9.5,7 -9.5,7" fill="#F7E4E1" stroke="#B83227" stroke-width="1.2" stroke-linejoin="round" />
      <text x="0" y="4.5" text-anchor="middle" font-family="ui-monospace,monospace" font-size="8" font-weight="600" fill="#9C261D">${size === "sm" ? "!" : tag}</text>
    </g>`;

    if (specimen.mintAuthorityRevoked === false) {
      parts.push(drawHazardTriangle(42, 46, "M"));
    }
    if (specimen.freezeAuthorityRevoked === false) {
      parts.push(drawHazardTriangle(198, 46, "F"));
    }
  }

  return parts.join("");
}

export function buildSpecimenSvgMarkup(
  specimen: SpecimenIllustrationInput,
  size: "sm" | "md" | "lg" = "lg"
): string {
  const px = SIZE_PX[size];
  const inner = buildSpecimenSvgInner(specimen, size);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 240" width="${px}" height="${px}">${inner}</svg>`;
}

export function SpecimenIllustration({
  specimen,
  size = "md",
  className = "",
}: SpecimenIllustrationProps) {
  const px = SIZE_PX[size];
  const meta = getSpeciesMeta(specimen.species);
  const labelSubject = specimen.symbol || specimen.name || "Solana token";
  const innerHtml = buildSpecimenSvgInner(specimen, size);

  return (
    <svg
      viewBox="0 0 240 240"
      width={px}
      height={px}
      role="img"
      aria-label={`${labelSubject} scientific specimen engraving classified as ${meta.commonName} (${meta.latinName})`}
      className={`block shrink-0 select-none ${className}`.trim()}
      dangerouslySetInnerHTML={{ __html: innerHtml }}
    />
  );
}
