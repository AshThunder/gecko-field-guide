"use client";

import React from "react";
import type {
  SpeciesId,
  TerrariumSpecimen,
  WalletTerrariumResponse,
} from "@/lib/types";
import { SPECIES_ORDER, getSpeciesMeta } from "@/lib/curated-atlas";
import { truncateAddress } from "@/lib/format";
import {
  buildSpecimenSvgInner,
  type SpecimenIllustrationInput,
} from "./SpecimenIllustration";

export interface TerrariumDomeSvgProps {
  terrarium: WalletTerrariumResponse;
  onSelectMint?: (mint: string) => void;
  className?: string;
}

interface PlacedSpecimen {
  key: string;
  mint: string | null;
  symbol: string;
  species: SpeciesId;
  valueUsd: number;
  x: number;
  y: number;
  scale: number;
  input: SpecimenIllustrationInput;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function fnv1a32(str: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

function specimenToIllustrationInput(
  spec: TerrariumSpecimen
): SpecimenIllustrationInput {
  const reserve = spec.reserveUsd ?? Math.max(spec.valueUsd * 4, 2500);
  const fdvApprox =
    spec.species === "glass-orchid"
      ? reserve * 95
      : spec.species === "old-growth-oak"
        ? reserve * 12
        : reserve * 25;
  return {
    mint: spec.mint,
    symbol: spec.symbol,
    name: spec.name,
    species: spec.species,
    reserveUsd: reserve,
    fdvUsd: fdvApprox,
    reserveToFdvPct:
      spec.species === "glass-orchid"
        ? 0.9
        : spec.species === "old-growth-oak"
          ? 8.5
          : 3.2,
    poolAgeDays:
      spec.species === "old-growth-oak"
        ? 180
        : spec.species === "fresh-sprout"
          ? 4
          : 45,
    gtScore: spec.gtScore,
    uniqueTraders24h: spec.species === "sunburst-butterfly" ? 1200 : 140,
    buys24h: 65,
    sells24h: 48,
    volume24hUsd: reserve * 1.4,
    holderDistribution:
      spec.species === "mirage-spore"
        ? { top10: 82, top11to20: 8, top21to40: 5, rest: 5 }
        : { top10: 28, top11to20: 14, top21to40: 18, rest: 40 },
    launchpadGraduated: spec.species === "fresh-sprout" ? false : null,
    launchpadProgressPct: spec.species === "fresh-sprout" ? 68 : null,
    rwaSpreadPct: spec.species === "golden-finch" ? 0.25 : null,
    anomalousTradeSharePct: spec.species === "mirage-spore" ? 24 : 2,
    mintAuthorityRevoked: spec.species === "mirage-spore" ? false : true,
    freezeAuthorityRevoked: true,
  };
}

function buildPlacedSpecimens(
  terrarium: WalletTerrariumResponse
): PlacedSpecimen[] {
  const topLive = [...terrarium.specimens]
    .sort((a, b) => b.valueUsd - a.valueUsd)
    .slice(0, 6);

  const items: {
    key: string;
    mint: string | null;
    symbol: string;
    species: SpeciesId;
    valueUsd: number;
    input: SpecimenIllustrationInput;
  }[] = topLive.map((spec, idx) => ({
    key: `${spec.mint}-${idx}`,
    mint: spec.mint,
    symbol: spec.symbol,
    species: spec.species,
    valueUsd: spec.valueUsd,
    input: specimenToIllustrationInput(spec),
  }));

  // Fallback to speciesCounts silhouettes if specimens list is empty but counts exist
  if (items.length === 0) {
    let syntheticIdx = 0;
    for (const sp of SPECIES_ORDER) {
      const count = terrarium.speciesCounts[sp] ?? 0;
      if (count > 0 && items.length < 6) {
        const meta = getSpeciesMeta(sp);
        const seedMint = `${terrarium.address || "wallet"}-${sp}-${syntheticIdx++}`;
        items.push({
          key: seedMint,
          mint: null,
          symbol: meta.commonName.split(" ")[0],
          species: sp,
          valueUsd: count * 100,
          input: specimenToIllustrationInput({
            mint: seedMint,
            symbol: meta.commonName,
            name: meta.commonName,
            logoUrl: null,
            balanceUi: count,
            valueUsd: count * 100,
            exitValueUsd: null,
            exitEfficiencyPct: null,
            species: sp,
            reserveUsd: sp === "old-growth-oak" ? 2_500_000 : 120_000,
            gtScore: sp === "old-growth-oak" ? 82 : 58,
            isToken2022: false,
            priceSource: "coingecko",
          }),
        });
      }
    }
  }

  const maxVal = Math.max(...items.map((i) => i.valueUsd), 1);
  const terrestrial = items.filter(
    (i) => i.species !== "golden-finch" && i.species !== "sunburst-butterfly"
  );
  const aerial = items.filter(
    (i) => i.species === "golden-finch" || i.species === "sunburst-butterfly"
  );

  const placed: PlacedSpecimen[] = [];

  // Place terrestrial flora rooted along soil horizon y = 298
  const terrSlotsByCount: Record<number, number[]> = {
    1: [180],
    2: [132, 228],
    3: [108, 180, 252],
    4: [96, 152, 208, 264],
    5: [88, 134, 180, 226, 272],
    6: [84, 122, 160, 198, 236, 274],
  };
  const slots =
    terrSlotsByCount[clamp(terrestrial.length, 1, 6)] ?? [180];

  terrestrial.forEach((item, idx) => {
    const weight = clamp(Math.sqrt(item.valueUsd / maxVal), 0.35, 1);
    const scale =
      terrestrial.length <= 2
        ? 0.46 + weight * 0.16
        : 0.36 + weight * 0.14;
    const x = slots[idx] ?? 180;
    const y = 298 + (idx % 2 === 0 ? 0 : 3);
    placed.push({ ...item, x, y, scale });
  });

  // Place aerial fauna (Golden Finch on upper brass conservatory branch, Butterfly hovering)
  const finches = aerial.filter((a) => a.species === "golden-finch");
  const butterflies = aerial.filter((a) => a.species === "sunburst-butterfly");

  finches.forEach((item, idx) => {
    const x = finches.length === 1 ? 186 : idx === 0 ? 132 : 228;
    const y = 168 + idx * 6;
    placed.push({ ...item, x, y, scale: 0.42 });
  });

  butterflies.forEach((item, idx) => {
    const x =
      butterflies.length === 1
        ? 178
        : idx === 0
          ? 122
          : idx === 1
            ? 236
            : 180;
    const y = idx === 2 ? 84 : 114 + (idx % 2) * 14;
    placed.push({ ...item, x, y, scale: 0.37 });
  });

  return placed;
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/**
 * Pure deterministic SVG string serializer for the Victorian Bell-Jar Terrarium.
 * Shared with exportTerrariumPostcardPng so exported 1600x900 PNG postcards match 1:1.
 */
export function buildTerrariumDomeSvgMarkup(
  terrarium: WalletTerrariumResponse
): string {
  const uid = `jar-${fnv1a32(terrarium.address || "terrarium").toString(36).slice(0, 6)}`;
  const placed = buildPlacedSpecimens(terrarium);
  const hasFinch = placed.some((p) => p.species === "golden-finch");
  const plaqueText = terrarium.label
    ? terrarium.label.slice(0, 26)
    : truncateAddress(terrarium.address, 6, 5);

  const gravelDots: string[] = [];
  for (let i = 0; i < 34; i++) {
    const gx = 58 + ((i * 37) % 244);
    const gy = 308 + ((i * 19) % 24);
    const gr = i % 3 === 0 ? 1.5 : 0.9;
    gravelDots.push(
      `<circle cx="${gx}" cy="${gy}" r="${gr}" fill="#3A5044" opacity="0.45" />`
    );
  }

  const specimenGroups = placed
    .map((p) => {
      const inner = buildSpecimenSvgInner(p.input, "sm");
      const anchorY =
        p.species === "golden-finch"
          ? 162
          : p.species === "sunburst-butterfly"
            ? 120
            : 166;
      const tx = p.x - 120 * p.scale;
      const ty = p.y - anchorY * p.scale;
      return `<g transform="translate(${tx.toFixed(1)} ${ty.toFixed(1)}) scale(${p.scale.toFixed(3)})">${inner}</g>`;
    })
    .join("");

  const emptyInscription =
    placed.length === 0
      ? `<text x="180" y="218" text-anchor="middle" font-family="Georgia, serif" font-style="italic" font-size="13" fill="#4E6155">Empty archival cloche</text>
         <text x="180" y="236" text-anchor="middle" font-family="ui-monospace, monospace" font-size="9" fill="#4E6155">NO LIQUID SPL FLORA DETECTED</text>`
      : "";

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 400" width="360" height="400">
    <defs>
      <clipPath id="clip-${uid}">
        <path d="M 46 336 L 46 164 C 46 82 104 30 180 30 C 256 30 314 82 314 164 L 314 336 Z" />
      </clipPath>
      <pattern id="soil-${uid}" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(35)">
        <line x1="0" y1="0" x2="0" y2="6" stroke="#132A1E" stroke-width="0.6" stroke-opacity="0.22" />
      </pattern>
      <linearGradient id="glass-tint-${uid}" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0%" stop-color="#2E5D66" stop-opacity="0.09" />
        <stop offset="22%" stop-color="#FDFBF5" stop-opacity="0.02" />
        <stop offset="78%" stop-color="#FDFBF5" stop-opacity="0.01" />
        <stop offset="100%" stop-color="#2E5D66" stop-opacity="0.11" />
      </linearGradient>
    </defs>

    <!-- Interior Bell-Jar Atmosphere -->
    <path d="M 46 336 L 46 164 C 46 82 104 30 180 30 C 256 30 314 82 314 164 L 314 336 Z" fill="#FDFBF5" />
    <path d="M 46 336 L 46 164 C 46 82 104 30 180 30 C 256 30 314 82 314 164 L 314 336 Z" fill="url(#glass-tint-${uid})" />

    <!-- Clipped Conservatory Interior -->
    <g clip-path="url(#clip-${uid})">
      <!-- Subtle Botanical Conservatory Arch Gridlines -->
      <line x1="180" y1="30" x2="180" y2="298" stroke="#DDD5C3" stroke-width="0.65" stroke-dasharray="3 4" />
      <path d="M 54 190 Q 180 176 306 190" fill="none" stroke="#DDD5C3" stroke-width="0.65" stroke-dasharray="2 4" />

      <!-- Optional Curved Brass Conservatory Perch Branch for Golden Finches -->
      ${
        hasFinch
          ? `<path d="M 44 176 Q 146 154 274 172" fill="none" stroke="#9E6B1E" stroke-width="1.6" stroke-linecap="round" />`
          : ""
      }

      <!-- Cutaway Layered Substrate Soil Bed (y = 294..338) -->
      <path d="M 44 298 Q 112 292 180 297 Q 248 302 316 296 L 316 338 L 44 338 Z" fill="#EDE7D6" />
      <path d="M 44 298 Q 112 292 180 297 Q 248 302 316 296 L 316 316 L 44 316 Z" fill="url(#soil-${uid})" />
      <path d="M 44 298 Q 112 292 180 297 Q 248 302 316 296" fill="none" stroke="#3A5044" stroke-width="1.1" />
      <path d="M 44 318 Q 180 323 316 317" fill="none" stroke="#C7BEA8" stroke-width="0.8" stroke-dasharray="5 3" />
      ${gravelDots.join("")}

      <!-- Nested Deterministic Botanical Specimens -->
      ${specimenGroups}
      ${emptyInscription}
    </g>

    <!-- Blown-Glass Bell-Jar Finial Knob -->
    <circle cx="180" cy="18" r="7.5" fill="#FDFBF5" stroke="#132A1E" stroke-width="1.35" />
    <path d="M 176.5 15.5 A 4.5 4.5 0 0 1 180 13.2" fill="none" stroke="#2E5D66" stroke-width="0.9" stroke-linecap="round" />
    <path d="M 175 25 L 173 30 L 187 30 L 185 25 Z" fill="#EDE7D6" stroke="#132A1E" stroke-width="1.1" />

    <!-- Outer Bell-Jar Glass Contour & Copperplate Specular Highlights -->
    <path d="M 44 338 L 44 164 C 44 80 103 28 180 28 C 257 28 316 80 316 164 L 316 338" fill="none" stroke="#132A1E" stroke-width="1.6" stroke-linecap="round" />
    <path d="M 49 336 L 49 164 C 49 85 106 33 180 33 C 254 33 311 85 311 164 L 311 336" fill="none" stroke="#2E5D66" stroke-width="0.7" opacity="0.52" />
    <!-- Classic engraved left glass reflection arc -->
    <path d="M 60 226 L 60 162 C 60 104 94 60 138 45" fill="none" stroke="#FDFBF5" stroke-width="3.2" stroke-linecap="round" opacity="0.85" />
    <path d="M 63 218 L 63 162 C 63 108 95 66 136 51" fill="none" stroke="#2E5D66" stroke-width="0.75" stroke-linecap="round" opacity="0.45" />
    <!-- Right rim secondary specular stroke -->
    <path d="M 297 196 L 297 162 C 297 122 280 86 254 64" fill="none" stroke="#FDFBF5" stroke-width="2" stroke-linecap="round" opacity="0.7" />

    <!-- Turned Botanical Hardwood & Brass Pedestal Base (y = 338..388) -->
    <rect x="34" y="338" width="292" height="8" fill="#F5EBD6" stroke="#132A1E" stroke-width="1.35" />
    <line x1="38" y1="342" x2="322" y2="342" stroke="#9E6B1E" stroke-width="0.85" />
    <path d="M 28 346 L 332 346 L 340 378 L 20 378 Z" fill="#132A1E" stroke="#132A1E" stroke-width="1.2" stroke-linejoin="round" />
    <rect x="16" y="378" width="328" height="9" fill="#3A5044" stroke="#132A1E" stroke-width="1.3" />
    <line x1="26" y1="350" x2="334" y2="350" stroke="#9E6B1E" stroke-width="0.85" opacity="0.75" />

    <!-- Engraved Brass Specimen Nameplate -->
    <rect x="106" y="354" width="148" height="19" fill="#F5EBD6" stroke="#9E6B1E" stroke-width="1" />
    <circle cx="112" cy="363.5" r="1.3" fill="#9E6B1E" />
    <circle cx="248" cy="363.5" r="1.3" fill="#9E6B1E" />
    <text x="180" y="366.5" text-anchor="middle" font-family="ui-monospace, monospace" font-size="8.5" font-weight="600" fill="#132A1E" letter-spacing="0.06em">${escapeXml(plaqueText.toUpperCase())}</text>
  </svg>`;
}

export function TerrariumDomeSvg({
  terrarium,
  onSelectMint,
  className = "",
}: TerrariumDomeSvgProps) {
  const uid = `jar-live-${fnv1a32(terrarium.address || "terrarium").toString(36).slice(0, 6)}`;
  const placed = buildPlacedSpecimens(terrarium);
  const hasFinch = placed.some((p) => p.species === "golden-finch");
  const plaqueText = terrarium.label
    ? terrarium.label.slice(0, 26)
    : truncateAddress(terrarium.address, 6, 5);

  const gravelDots = Array.from({ length: 34 }, (_, i) => ({
    x: 58 + ((i * 37) % 244),
    y: 308 + ((i * 19) % 24),
    r: i % 3 === 0 ? 1.5 : 0.9,
  }));

  const activeSpeciesCounts = SPECIES_ORDER.map((id) => ({
    id,
    meta: getSpeciesMeta(id),
    count: terrarium.speciesCounts[id] ?? 0,
  })).filter((entry) => entry.count > 0);

  return (
    <div className={`w-full flex flex-col items-center ${className}`.trim()}>
      <svg
        viewBox="0 0 360 400"
        className="w-full max-w-[360px] h-auto select-none"
        role="img"
        aria-label={`Victorian glass bell-jar terrarium for Solana wallet ${plaqueText} containing ${terrarium.specimens.length} classified specimens`}
      >
        <defs>
          <clipPath id={`clip-${uid}`}>
            <path d="M 46 336 L 46 164 C 46 82 104 30 180 30 C 256 30 314 82 314 164 L 314 336 Z" />
          </clipPath>
          <pattern
            id={`soil-${uid}`}
            width="6"
            height="6"
            patternUnits="userSpaceOnUse"
            patternTransform="rotate(35)"
          >
            <line
              x1="0"
              y1="0"
              x2="0"
              y2="6"
              stroke="#132A1E"
              strokeWidth="0.6"
              strokeOpacity="0.22"
            />
          </pattern>
          <linearGradient id={`glass-${uid}`} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#2E5D66" stopOpacity="0.09" />
            <stop offset="22%" stopColor="#FDFBF5" stopOpacity="0.02" />
            <stop offset="78%" stopColor="#FDFBF5" stopOpacity="0.01" />
            <stop offset="100%" stopColor="#2E5D66" stopOpacity="0.11" />
          </linearGradient>
        </defs>

        {/* Glass interior fill */}
        <path
          d="M 46 336 L 46 164 C 46 82 104 30 180 30 C 256 30 314 82 314 164 L 314 336 Z"
          fill="#FDFBF5"
        />
        <path
          d="M 46 336 L 46 164 C 46 82 104 30 180 30 C 256 30 314 82 314 164 L 314 336 Z"
          fill={`url(#glass-${uid})`}
        />

        <g clipPath={`url(#clip-${uid})`}>
          {/* Conservatory faint vertical & arched survey guides */}
          <line
            x1="180"
            y1="30"
            x2="180"
            y2="298"
            stroke="#DDD5C3"
            strokeWidth="0.65"
            strokeDasharray="3 4"
          />
          <path
            d="M 54 190 Q 180 176 306 190"
            fill="none"
            stroke="#DDD5C3"
            strokeWidth="0.65"
            strokeDasharray="2 4"
          />

          {/* Brass conservatory perch when RWA finches reside inside */}
          {hasFinch ? (
            <path
              d="M 44 176 Q 146 154 274 172"
              fill="none"
              stroke="#9E6B1E"
              strokeWidth="1.6"
              strokeLinecap="round"
            />
          ) : null}

          {/* Cutaway Soil Substrate Bed */}
          <path
            d="M 44 298 Q 112 292 180 297 Q 248 302 316 296 L 316 338 L 44 338 Z"
            fill="#EDE7D6"
          />
          <path
            d="M 44 298 Q 112 292 180 297 Q 248 302 316 296 L 316 316 L 44 316 Z"
            fill={`url(#soil-${uid})`}
          />
          <path
            d="M 44 298 Q 112 292 180 297 Q 248 302 316 296"
            fill="none"
            stroke="#3A5044"
            strokeWidth="1.1"
          />
          <path
            d="M 44 318 Q 180 323 316 317"
            fill="none"
            stroke="#C7BEA8"
            strokeWidth="0.8"
            strokeDasharray="5 3"
          />
          {gravelDots.map((dot, idx) => (
            <circle
              key={idx}
              cx={dot.x}
              cy={dot.y}
              r={dot.r}
              fill="#3A5044"
              opacity="0.45"
            />
          ))}

          {/* Interactive Live Specimens inside the Bell-Jar */}
          {placed.map((p) => {
            const inner = buildSpecimenSvgInner(p.input, "sm");
            const anchorY =
              p.species === "golden-finch"
                ? 162
                : p.species === "sunburst-butterfly"
                  ? 120
                  : 166;
            const tx = p.x - 120 * p.scale;
            const ty = p.y - anchorY * p.scale;
            const interactive = Boolean(onSelectMint && p.mint);
            const meta = getSpeciesMeta(p.species);

            return (
              <g
                key={p.key}
                transform={`translate(${tx.toFixed(1)} ${ty.toFixed(1)}) scale(${p.scale.toFixed(3)})`}
                className={
                  interactive
                    ? "cursor-pointer transition-opacity duration-200 hover:opacity-85 focus:outline-none"
                    : ""
                }
                role={interactive ? "button" : undefined}
                tabIndex={interactive ? 0 : undefined}
                aria-label={
                  interactive
                    ? `Inspect ${p.symbol} (${meta.commonName})`
                    : undefined
                }
                onClick={() => {
                  if (interactive && p.mint && onSelectMint) {
                    onSelectMint(p.mint);
                  }
                }}
                onKeyDown={(e) => {
                  if (
                    interactive &&
                    p.mint &&
                    onSelectMint &&
                    (e.key === "Enter" || e.key === " ")
                  ) {
                    e.preventDefault();
                    onSelectMint(p.mint);
                  }
                }}
              >
                <title>{`${p.symbol} - ${meta.commonName} (${meta.latinName})`}</title>
                <g dangerouslySetInnerHTML={{ __html: inner }} />
              </g>
            );
          })}

          {placed.length === 0 ? (
            <g>
              <text
                x="180"
                y="218"
                textAnchor="middle"
                fontFamily="Georgia, serif"
                fontStyle="italic"
                fontSize="13"
                fill="#4E6155"
              >
                Empty archival cloche
              </text>
              <text
                x="180"
                y="236"
                textAnchor="middle"
                fontFamily="ui-monospace, monospace"
                fontSize="9"
                fill="#4E6155"
              >
                NO LIQUID SPL FLORA DETECTED
              </text>
            </g>
          ) : null}
        </g>

        {/* Blown-Glass Top Finial Knob */}
        <circle
          cx="180"
          cy="18"
          r="7.5"
          fill="#FDFBF5"
          stroke="#132A1E"
          strokeWidth="1.35"
        />
        <path
          d="M 176.5 15.5 A 4.5 4.5 0 0 1 180 13.2"
          fill="none"
          stroke="#2E5D66"
          strokeWidth="0.9"
          strokeLinecap="round"
        />
        <path
          d="M 175 25 L 173 30 L 187 30 L 185 25 Z"
          fill="#EDE7D6"
          stroke="#132A1E"
          strokeWidth="1.1"
        />

        {/* Glass Cloche Outer Contour & Copperplate Highlights */}
        <path
          d="M 44 338 L 44 164 C 44 80 103 28 180 28 C 257 28 316 80 316 164 L 316 338"
          fill="none"
          stroke="#132A1E"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
        <path
          d="M 49 336 L 49 164 C 49 85 106 33 180 33 C 254 33 311 85 311 164 L 311 336"
          fill="none"
          stroke="#2E5D66"
          strokeWidth="0.7"
          opacity="0.52"
        />
        <path
          d="M 60 226 L 60 162 C 60 104 94 60 138 45"
          fill="none"
          stroke="#FDFBF5"
          strokeWidth="3.2"
          strokeLinecap="round"
          opacity="0.85"
        />
        <path
          d="M 63 218 L 63 162 C 63 108 95 66 136 51"
          fill="none"
          stroke="#2E5D66"
          strokeWidth="0.75"
          strokeLinecap="round"
          opacity="0.45"
        />
        <path
          d="M 297 196 L 297 162 C 297 122 280 86 254 64"
          fill="none"
          stroke="#FDFBF5"
          strokeWidth="2"
          strokeLinecap="round"
          opacity="0.7"
        />

        {/* Turned Hardwood & Brass Pedestal */}
        <rect
          x="34"
          y="338"
          width="292"
          height="8"
          fill="#F5EBD6"
          stroke="#132A1E"
          strokeWidth="1.35"
        />
        <line
          x1="38"
          y1="342"
          x2="322"
          y2="342"
          stroke="#9E6B1E"
          strokeWidth="0.85"
        />
        <path
          d="M 28 346 L 332 346 L 340 378 L 20 378 Z"
          fill="#132A1E"
          stroke="#132A1E"
          strokeWidth="1.2"
          strokeLinejoin="round"
        />
        <rect
          x="16"
          y="378"
          width="328"
          height="9"
          fill="#3A5044"
          stroke="#132A1E"
          strokeWidth="1.3"
        />
        <line
          x1="26"
          y1="350"
          x2="334"
          y2="350"
          stroke="#9E6B1E"
          strokeWidth="0.85"
          opacity="0.75"
        />

        {/* Engraved Brass Plaque */}
        <rect
          x="106"
          y="354"
          width="148"
          height="19"
          fill="#F5EBD6"
          stroke="#9E6B1E"
          strokeWidth="1"
        />
        <circle cx="112" cy="363.5" r="1.3" fill="#9E6B1E" />
        <circle cx="248" cy="363.5" r="1.3" fill="#9E6B1E" />
        <text
          x="180"
          y="366.5"
          textAnchor="middle"
          fontFamily="ui-monospace, monospace"
          fontSize="8.5"
          fontWeight="600"
          fill="#132A1E"
          letterSpacing="0.06em"
        >
          {plaqueText.toUpperCase()}
        </text>
      </svg>

      {/* Compact Specimen Flora Index under Pedestal */}
      {activeSpeciesCounts.length > 0 ? (
        <div className="mt-2.5 flex flex-wrap justify-center gap-1.5">
          {activeSpeciesCounts.map(({ id, meta, count }) => (
            <span
              key={id}
              className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border border-[#C7BEA8] bg-[#FDFBF5] font-mono text-[10.5px] text-[#3A5044] tabular-nums"
            >
              <span
                className="inline-block w-2 h-2 rounded-full"
                style={{ backgroundColor: meta.accentColor }}
                aria-hidden="true"
              />
              {meta.commonName}: {count}
            </span>
          ))}
        </div>
      ) : null}
    </div>
  );
}
