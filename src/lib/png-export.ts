import type {
  SpeciesId,
  SpecimenRecord,
  WalletTerrariumResponse,
} from "@/lib/types";
import { GECKO_TAXONOMY_DISCLAIMER } from "@/lib/types";
import { SPECIES_ORDER, getSpeciesMeta } from "@/lib/curated-atlas";
import {
  formatAgeDays,
  formatCompactUsd,
  formatDateShort,
  formatNumber,
  formatPct,
  formatPlateNumber,
  formatUsd,
  truncateAddress,
} from "@/lib/format";
import { buildSpecimenSvgMarkup } from "@/components/illustrations/SpecimenIllustration";
import { buildTerrariumDomeSvgMarkup } from "@/components/illustrations/TerrariumDomeSvg";

const SPECIES_PILL_STYLE: Record<
  SpeciesId,
  { bg: string; text: string; border: string; dashed?: boolean }
> = {
  "old-growth-oak": { bg: "#E4EFE8", text: "#145339", border: "#1B6B4A" },
  "golden-finch": { bg: "#F5EBD6", text: "#734B10", border: "#9E6B1E" },
  "fresh-sprout": { bg: "#E8F1E6", text: "#1E593B", border: "#2D6E4E" },
  "sunburst-butterfly": { bg: "#E3EEF0", text: "#224B54", border: "#2E5D66" },
  "glass-orchid": {
    bg: "#F7ECE8",
    text: "#8E3529",
    border: "#B83227",
    dashed: true,
  },
  "mirage-spore": { bg: "#F7E4E1", text: "#9C261D", border: "#B83227" },
};

async function waitForFonts(): Promise<void> {
  if (typeof document === "undefined" || !("fonts" in document)) return;
  try {
    await Promise.race([
      document.fonts.ready,
      new Promise<void>((resolve) => setTimeout(resolve, 1200)),
    ]);
  } catch {
    // Fallback to system serif/sans/mono if fonts API rejects
  }
}

function loadSvgImage(svgMarkup: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Failed to rasterize archival SVG"));
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgMarkup)}`;
  });
}

function drawArchivalFrame(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  withTicks = true
): void {
  ctx.save();
  ctx.fillStyle = "#FDFBF5";
  ctx.fillRect(x, y, w, h);

  // Outer archival border
  ctx.strokeStyle = "#C7BEA8";
  ctx.lineWidth = 1.5;
  ctx.strokeRect(x + 0.75, y + 0.75, w - 1.5, h - 1.5);

  // Inner hairline border
  ctx.strokeStyle = "#DDD5C3";
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 6.5, y + 6.5, w - 13, h - 13);

  // Four 10px copperplate corner registration L-ticks
  if (withTicks) {
    const t = 10;
    const o = 5.5;
    ctx.strokeStyle = "#6B786D";
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    // Top-left
    ctx.moveTo(x + o, y + o + t);
    ctx.lineTo(x + o, y + o);
    ctx.lineTo(x + o + t, y + o);
    // Top-right
    ctx.moveTo(x + w - o - t, y + o);
    ctx.lineTo(x + w - o, y + o);
    ctx.lineTo(x + w - o, y + o + t);
    // Bottom-left
    ctx.moveTo(x + o, y + h - o - t);
    ctx.lineTo(x + o, y + h - o);
    ctx.lineTo(x + o + t, y + h - o);
    // Bottom-right
    ctx.moveTo(x + w - o - t, y + h - o);
    ctx.lineTo(x + w - o, y + h - o);
    ctx.lineTo(x + w - o, y + h - o - t);
    ctx.stroke();
  }
  ctx.restore();
}

function drawRoundedPill(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  bg: string,
  border: string,
  dashed = false
): void {
  const r = h / 2;
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.arcTo(x + w, y, x + w, y + r, r);
  ctx.arcTo(x + w, y + h, x + w - r, y + h, r);
  ctx.lineTo(x + r, y + h);
  ctx.arcTo(x, y + h, x, y + r, r);
  ctx.arcTo(x, y, x + r, y, r);
  ctx.closePath();

  ctx.fillStyle = bg;
  ctx.fill();

  ctx.strokeStyle = border;
  ctx.lineWidth = 1.25;
  if (dashed) {
    ctx.setLineDash([4, 3]);
  }
  ctx.stroke();
  ctx.restore();
}

function drawWrappedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
  maxLines: number
): number {
  const words = text.trim().split(/\s+/);
  let line = "";
  let lineIndex = 0;

  for (let i = 0; i < words.length; i++) {
    const candidate = line ? `${line} ${words[i]}` : words[i];
    if (ctx.measureText(candidate).width > maxWidth && line) {
      if (lineIndex === maxLines - 1) {
        let clipped = line;
        while (
          clipped.length > 3 &&
          ctx.measureText(`${clipped}...`).width > maxWidth
        ) {
          clipped = clipped.slice(0, -1);
        }
        ctx.fillText(`${clipped}...`, x, y + lineIndex * lineHeight);
        return y + (lineIndex + 1) * lineHeight;
      }
      ctx.fillText(line, x, y + lineIndex * lineHeight);
      line = words[i];
      lineIndex++;
    } else {
      line = candidate;
    }
  }

  if (line && lineIndex < maxLines) {
    ctx.fillText(line, x, y + lineIndex * lineHeight);
    return y + (lineIndex + 1) * lineHeight;
  }
  return y + lineIndex * lineHeight;
}

function sanitizeFileSlug(input: string): string {
  return (
    input
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 36) || "specimen"
  );
}

async function downloadCanvasPng(
  canvas: HTMLCanvasElement,
  filename: string
): Promise<void> {
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob((b) => resolve(b), "image/png")
  );

  const link = document.createElement("a");
  link.download = filename;

  if (blob) {
    const url = URL.createObjectURL(blob);
    link.href = url;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  } else {
    link.href = canvas.toDataURL("image/png");
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }
}

/**
 * Renders a crisp 1200x800 museum-grade archival ivory copperplate Specimen Plate PNG
 * via HTML5 Canvas and triggers a browser download.
 */
export async function exportSpecimenPlatePng(
  specimen: SpecimenRecord
): Promise<void> {
  if (typeof document === "undefined") return;
  await waitForFonts();

  const W = 1200;
  const H = 800;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const meta = getSpeciesMeta(specimen.species);
  const pill = SPECIES_PILL_STYLE[specimen.species];

  // Archival vellum backdrop
  ctx.fillStyle = "#F7F3E8";
  ctx.fillRect(0, 0, W, H);

  // Double-ruled museum plate frame
  drawArchivalFrame(ctx, 24, 24, W - 48, H - 48, true);

  // Left Engraving Stage (x = 56..524, y = 58..692)
  const stageX = 56;
  const stageY = 58;
  const stageW = 468;
  const stageH = 634;
  ctx.fillStyle = "#F7F3E8";
  ctx.fillRect(stageX, stageY, stageW, stageH);
  ctx.strokeStyle = "#C7BEA8";
  ctx.lineWidth = 1;
  ctx.strokeRect(stageX + 0.5, stageY + 0.5, stageW - 1, stageH - 1);

  // Plate Catalog Number header inside stage
  ctx.font = '600 13px "JetBrains Mono", ui-monospace, monospace';
  ctx.fillStyle = "#4E6155";
  ctx.textBaseline = "top";
  ctx.fillText(formatPlateNumber(specimen.plateNumber), stageX + 20, stageY + 18);
  ctx.textAlign = "right";
  ctx.fillText("SOLANA SPECIMEN PLATE", stageX + stageW - 20, stageY + 18);
  ctx.textAlign = "left";

  ctx.strokeStyle = "#DDD5C3";
  ctx.beginPath();
  ctx.moveTo(stageX + 18, stageY + 42);
  ctx.lineTo(stageX + stageW - 18, stageY + 42);
  ctx.stroke();

  // Render exact deterministic copperplate specimen engraving SVG
  try {
    const svgMarkup = buildSpecimenSvgMarkup(specimen, "lg");
    const img = await loadSvgImage(svgMarkup);
    const drawSize = 424;
    ctx.drawImage(
      img,
      stageX + (stageW - drawSize) / 2,
      stageY + 56,
      drawSize,
      drawSize
    );
  } catch {
    // Continue even if SVG image load fails in headless environments
  }

  // Stage Footer: Italic Latin Binomial + Mint
  ctx.strokeStyle = "#DDD5C3";
  ctx.beginPath();
  ctx.moveTo(stageX + 18, stageY + 506);
  ctx.lineTo(stageX + stageW - 18, stageY + 506);
  ctx.stroke();

  ctx.textAlign = "center";
  ctx.font = 'italic 600 28px "Cormorant Garamond", Georgia, serif';
  ctx.fillStyle = "#132A1E";
  ctx.fillText(meta.latinName, stageX + stageW / 2, stageY + 522);

  ctx.font = '500 15px "Source Sans 3", system-ui, sans-serif';
  ctx.fillStyle = "#3A5044";
  ctx.fillText(meta.commonName, stageX + stageW / 2, stageY + 560);

  ctx.font = '500 12px "JetBrains Mono", ui-monospace, monospace';
  ctx.fillStyle = "#4E6155";
  ctx.fillText(
    `MINT: ${truncateAddress(specimen.mint, 8, 8)}`,
    stageX + stageW / 2,
    stageY + 592
  );
  ctx.textAlign = "left";

  // Right Empirical Dossier Column (x = 560..1144)
  const colX = 560;
  const colW = 584;

  // Species Classification Pill
  ctx.font = '600 13px "Source Sans 3", system-ui, sans-serif';
  const pillLabel = `${meta.commonName} (${meta.latinName})`;
  const pillW = Math.min(colW, ctx.measureText(pillLabel).width + 34);
  drawRoundedPill(ctx, colX, 58, pillW, 30, pill.bg, pill.border, pill.dashed);
  ctx.fillStyle = pill.text;
  ctx.textBaseline = "middle";
  ctx.fillText(pillLabel, colX + 17, 73);
  ctx.textBaseline = "top";

  // Token Name & Symbol
  ctx.font = '600 44px "Cormorant Garamond", Georgia, serif';
  ctx.fillStyle = "#132A1E";
  const headline = `${specimen.name} (${specimen.symbol})`;
  drawWrappedText(ctx, headline, colX, 102, colW, 48, 2);

  // DEX & Age metadata line
  ctx.font = '500 13px "JetBrains Mono", ui-monospace, monospace';
  ctx.fillStyle = "#4E6155";
  ctx.fillText(
    `HABITAT: ${specimen.dexName.toUpperCase()}  |  POOL AGE: ${formatAgeDays(specimen.poolAgeDays)}  |  TRADERS (24H): ${formatNumber(specimen.uniqueTraders24h)}`,
    colX,
    198
  );

  // Hairline rule
  ctx.strokeStyle = "#C7BEA8";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(colX, 224);
  ctx.lineTo(colX + colW, 224);
  ctx.stroke();

  // 2x2 Primary Empirical Metrics
  const metricCells = [
    {
      label: "SPOT PRICE (24H)",
      value: formatUsd(specimen.priceUsd),
      sub:
        specimen.priceChange24h !== null
          ? formatPct(specimen.priceChange24h, { signed: true, decimals: 2 })
          : "Live spot",
      accent:
        specimen.priceChange24h !== null && specimen.priceChange24h < 0
          ? "#B83227"
          : "#1B6B4A",
    },
    {
      label: "POOL LIQUIDITY RESERVE",
      value: formatCompactUsd(specimen.reserveUsd),
      sub: `24h Vol: ${formatCompactUsd(specimen.volume24hUsd)}`,
      accent: "#3A5044",
    },
    {
      label: "HEADLINE FDV",
      value: formatCompactUsd(specimen.fdvUsd),
      sub: specimen.marketCapUsd
        ? `MCap: ${formatCompactUsd(specimen.marketCapUsd)}`
        : "On-chain valuation",
      accent: "#3A5044",
    },
    {
      label: "RESERVE / FDV RATIO",
      value: formatPct(specimen.reserveToFdvPct),
      sub:
        specimen.reserveToFdvPct !== null && specimen.reserveToFdvPct < 2
          ? "Paper Canopy (<2% depth)"
          : "Anchored Liquidity",
      accent:
        specimen.reserveToFdvPct !== null && specimen.reserveToFdvPct < 2
          ? "#B83227"
          : "#1B6B4A",
    },
  ];

  metricCells.forEach((m, idx) => {
    const row = Math.floor(idx / 2);
    const col = idx % 2;
    const mx = colX + col * 298;
    const my = 240 + row * 94;

    ctx.fillStyle = "#FDFBF5";
    ctx.fillRect(mx, my, 286, 82);
    ctx.strokeStyle = "#DDD5C3";
    ctx.strokeRect(mx + 0.5, my + 0.5, 285, 81);

    ctx.font = '600 11px "JetBrains Mono", ui-monospace, monospace';
    ctx.fillStyle = "#4E6155";
    ctx.fillText(m.label, mx + 14, my + 12);

    ctx.font = '600 28px "Cormorant Garamond", Georgia, serif';
    ctx.fillStyle = "#132A1E";
    ctx.fillText(m.value, mx + 14, my + 30);

    ctx.font = '600 12.5px "Source Sans 3", system-ui, sans-serif';
    ctx.fillStyle = m.accent;
    ctx.fillText(m.sub, mx + 14, my + 60);
  });

  // 3-Column Secondary Telemetry Strip (GT Score, Exit Check, Holder Concentration)
  const stripY = 442;
  ctx.strokeStyle = "#C7BEA8";
  ctx.beginPath();
  ctx.moveTo(colX, stripY);
  ctx.lineTo(colX + colW, stripY);
  ctx.stroke();

  const secondaryStats = [
    {
      label: "GT SCORE",
      value:
        specimen.gtScore !== null ? `${Math.round(specimen.gtScore)} / 100` : "N/A",
    },
    {
      label: "JUPITER $1K EXIT",
      value:
        specimen.exitCheck?.efficiencyPct !== null &&
        specimen.exitCheck?.efficiencyPct !== undefined
          ? `${specimen.exitCheck.efficiencyPct.toFixed(1)}% eff.`
          : "Live Quote",
    },
    {
      label: "TOP-10 HOLDERS",
      value:
        specimen.holderDistribution !== null
          ? formatPct(specimen.holderDistribution.top10, { decimals: 1 })
          : "N/A",
    },
  ];

  secondaryStats.forEach((s, i) => {
    const sx = colX + i * 196;
    if (i > 0) {
      ctx.strokeStyle = "#DDD5C3";
      ctx.beginPath();
      ctx.moveTo(sx - 10, stripY + 12);
      ctx.lineTo(sx - 10, stripY + 56);
      ctx.stroke();
    }
    ctx.font = '600 10.5px "JetBrains Mono", ui-monospace, monospace';
    ctx.fillStyle = "#4E6155";
    ctx.fillText(s.label, sx, stripY + 14);
    ctx.font = '600 20px "Source Sans 3", system-ui, sans-serif';
    ctx.fillStyle = "#132A1E";
    ctx.fillText(s.value, sx, stripY + 34);
  });

  // Editorial Field Note
  ctx.strokeStyle = "#DDD5C3";
  ctx.beginPath();
  ctx.moveTo(colX, 514);
  ctx.lineTo(colX + colW, 514);
  ctx.stroke();

  ctx.font = '600 11px "JetBrains Mono", ui-monospace, monospace';
  ctx.fillStyle = "#4E6155";
  ctx.fillText("NATURALIST FIELD NOTE", colX, 526);

  ctx.font = '400 15px "Source Sans 3", system-ui, sans-serif';
  ctx.fillStyle = "#132A1E";
  drawWrappedText(
    ctx,
    specimen.fieldNote || specimen.speciesReason,
    colX,
    546,
    colW,
    21,
    3
  );

  // Mandatory Taxonomy Disclaimer Inset Box
  ctx.fillStyle = "#EDE7D6";
  ctx.fillRect(colX, 622, colW, 70);
  ctx.fillStyle = "#1B6B4A";
  ctx.fillRect(colX, 622, 4, 70);

  ctx.font = '400 11.5px "Source Sans 3", system-ui, sans-serif';
  ctx.fillStyle = "#3A5044";
  drawWrappedText(
    ctx,
    GECKO_TAXONOMY_DISCLAIMER,
    colX + 16,
    632,
    colW - 28,
    16,
    3
  );

  // Bottom Attribution Footer Bar
  ctx.fillStyle = "#F7F3E8";
  ctx.fillRect(40, 712, W - 80, 46);
  ctx.strokeStyle = "#C7BEA8";
  ctx.beginPath();
  ctx.moveTo(40, 712);
  ctx.lineTo(W - 40, 712);
  ctx.stroke();

  ctx.font = '600 13px "Source Sans 3", system-ui, sans-serif';
  ctx.fillStyle = "#132A1E";
  ctx.textBaseline = "middle";
  ctx.fillText(
    "The Gecko Field Guide  |  Live data by CoinGecko API & GeckoTerminal",
    56,
    736
  );

  ctx.textAlign = "right";
  ctx.font = '500 12px "JetBrains Mono", ui-monospace, monospace';
  ctx.fillStyle = "#4E6155";
  ctx.fillText(
    `ARCHIVAL PLATE EXPORT  |  ${formatDateShort(new Date())}`,
    W - 56,
    736
  );

  const slug = sanitizeFileSlug(specimen.symbol || specimen.name);
  await downloadCanvasPng(canvas, `gecko-field-guide-plate-${slug}.png`);
}

/**
 * Renders a crisp 1600x900 16:9 Wallet Terrarium Field Postcard PNG
 * with live bell-jar botanical engraving and CoinGecko attribution.
 */
export async function exportTerrariumPostcardPng(
  terrarium: WalletTerrariumResponse
): Promise<void> {
  if (typeof document === "undefined") return;
  await waitForFonts();

  const W = 1600;
  const H = 900;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  // Vellum outer canvas
  ctx.fillStyle = "#F7F3E8";
  ctx.fillRect(0, 0, W, H);

  // Outer double-ruled museum postcard frame
  drawArchivalFrame(ctx, 28, 28, W - 56, H - 56, true);

  // Left Bell-Jar Conservatory Frame (x = 64..674, y = 64..782)
  const jarX = 64;
  const jarY = 64;
  const jarW = 610;
  const jarH = 718;
  ctx.fillStyle = "#F7F3E8";
  ctx.fillRect(jarX, jarY, jarW, jarH);
  ctx.strokeStyle = "#C7BEA8";
  ctx.lineWidth = 1;
  ctx.strokeRect(jarX + 0.5, jarY + 0.5, jarW - 1, jarH - 1);

  try {
    const svgMarkup = buildTerrariumDomeSvgMarkup(terrarium);
    const img = await loadSvgImage(svgMarkup);
    // Preserve 360:400 aspect ratio neatly inside 610x718
    const drawW = 540;
    const drawH = 600;
    ctx.drawImage(
      img,
      jarX + (jarW - drawW) / 2,
      jarY + 34,
      drawW,
      drawH
    );
  } catch {
    // Graceful fallback if SVG rasterization fails
  }

  // Species count summary caption underneath bell-jar
  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  ctx.font = '500 12px "JetBrains Mono", ui-monospace, monospace';
  ctx.fillStyle = "#4E6155";
  const speciesSummaryLine = SPECIES_ORDER.filter(
    (s) => (terrarium.speciesCounts[s] ?? 0) > 0
  )
    .slice(0, 4)
    .map(
      (s) =>
        `${getSpeciesMeta(s).commonName.split(" ")[1] ?? getSpeciesMeta(s).commonName}: ${terrarium.speciesCounts[s]}`
    )
    .join("  |  ");
  ctx.fillText(
    speciesSummaryLine || "SOLANA WALLET SPECIMEN CLOCHE",
    jarX + jarW / 2,
    jarY + 668
  );
  ctx.textAlign = "left";

  // Right Ecological Dossier Column (x = 712..1536)
  const colX = 712;
  const colW = 824;

  // Eyebrow
  ctx.font = '600 13px "JetBrains Mono", ui-monospace, monospace';
  ctx.fillStyle = "#4E6155";
  ctx.fillText(
    "THE GECKO FIELD GUIDE  |  SOLANA WALLET TERRARIUM",
    colX,
    66
  );

  // Title & Wallet Address
  ctx.font = '600 48px "Cormorant Garamond", Georgia, serif';
  ctx.fillStyle = "#132A1E";
  ctx.fillText(
    terrarium.label || "Solana Wallet Ecosystem",
    colX,
    94
  );

  ctx.font = '500 14px "JetBrains Mono", ui-monospace, monospace';
  ctx.fillStyle = "#3A5044";
  ctx.fillText(
    `ADDRESS: ${truncateAddress(terrarium.address, 10, 10)}  |  SOL BALANCE: ${formatNumber(terrarium.solBalance, 2)} SOL (${formatCompactUsd(terrarium.solValueUsd)})`,
    colX,
    154
  );

  // CoinGecko Long-Tail Coverage Proof Callout
  ctx.fillStyle = "#E4EFE8";
  ctx.fillRect(colX, 190, colW, 56);
  ctx.fillStyle = "#1B6B4A";
  ctx.fillRect(colX, 190, 4, 56);
  ctx.font = '600 16px "Source Sans 3", system-ui, sans-serif';
  ctx.fillStyle = "#132A1E";
  drawWrappedText(
    ctx,
    `CoinGecko hydrated ${terrarium.valuedByCoinGeckoCount} of ${terrarium.totalSplAccounts} SPL and Token-2022 accounts (${terrarium.spamFilteredCount} zero-liquidity spam dust tokens filtered).`,
    colX + 18,
    203,
    colW - 34,
    22,
    2
  );

  // 3-Stat Ecological Summary Ribbon
  const statY = 270;
  ctx.strokeStyle = "#C7BEA8";
  ctx.beginPath();
  ctx.moveTo(colX, statY);
  ctx.lineTo(colX + colW, statY);
  ctx.moveTo(colX, statY + 92);
  ctx.lineTo(colX + colW, statY + 92);
  ctx.stroke();

  const ecoStats = [
    {
      label: "HEADLINE PORTFOLIO VALUE",
      value: formatUsd(terrarium.totalHeadlineUsd),
      sub: `${terrarium.specimens.length} classified flora`,
      color: "#132A1E",
    },
    {
      label: "REALIZABLE EXIT (JUPITER)",
      value: formatUsd(terrarium.totalRealizableUsd),
      sub: `${terrarium.exitEfficiencyPct.toFixed(1)}% exit efficiency`,
      color:
        terrarium.exitEfficiencyPct >= 95
          ? "#1B6B4A"
          : terrarium.exitEfficiencyPct >= 85
            ? "#7D5314"
            : "#B83227",
    },
    {
      label: "NATIVE SOL ANCHOR",
      value: `${formatNumber(terrarium.solBalance, 2)} SOL`,
      sub: formatUsd(terrarium.solValueUsd),
      color: "#2E5D66",
    },
  ];

  ecoStats.forEach((st, idx) => {
    const sx = colX + idx * 276;
    if (idx > 0) {
      ctx.strokeStyle = "#DDD5C3";
      ctx.beginPath();
      ctx.moveTo(sx - 14, statY + 14);
      ctx.lineTo(sx - 14, statY + 78);
      ctx.stroke();
    }
    ctx.font = '600 11px "JetBrains Mono", ui-monospace, monospace';
    ctx.fillStyle = "#4E6155";
    ctx.fillText(st.label, sx, statY + 14);

    ctx.font = '600 32px "Cormorant Garamond", Georgia, serif';
    ctx.fillStyle = "#132A1E";
    ctx.fillText(st.value, sx, statY + 32);

    ctx.font = '600 13px "Source Sans 3", system-ui, sans-serif';
    ctx.fillStyle = st.color;
    ctx.fillText(st.sub, sx, statY + 68);
  });

  // Ecological Summary Prose
  ctx.font = '400 16px "Source Sans 3", system-ui, sans-serif';
  ctx.fillStyle = "#3A5044";
  drawWrappedText(
    ctx,
    terrarium.ecologicalSummary,
    colX,
    382,
    colW,
    23,
    2
  );

  // Top-5 Living Specimens Roster
  const tableY = 446;
  ctx.font = '600 11.5px "JetBrains Mono", ui-monospace, monospace';
  ctx.fillStyle = "#4E6155";
  ctx.fillText("DOMINANT TERRARIUM SPECIMENS", colX, tableY);

  ctx.strokeStyle = "#C7BEA8";
  ctx.beginPath();
  ctx.moveTo(colX, tableY + 22);
  ctx.lineTo(colX + colW, tableY + 22);
  ctx.stroke();

  const topSpecimens = [...terrarium.specimens]
    .sort((a, b) => b.valueUsd - a.valueUsd)
    .slice(0, 5);

  if (topSpecimens.length === 0) {
    ctx.font = 'italic 18px "Cormorant Garamond", Georgia, serif';
    ctx.fillStyle = "#4E6155";
    ctx.fillText(
      "No liquid SPL specimens above the archival reserve threshold.",
      colX,
      tableY + 42
    );
  } else {
    topSpecimens.forEach((spec, idx) => {
      const ry = tableY + 34 + idx * 48;
      const meta = getSpeciesMeta(spec.species);
      const pill = SPECIES_PILL_STYLE[spec.species];

      if (idx > 0) {
        ctx.strokeStyle = "#DDD5C3";
        ctx.beginPath();
        ctx.moveTo(colX, ry - 8);
        ctx.lineTo(colX + colW, ry - 8);
        ctx.stroke();
      }

      // Symbol + Name
      ctx.font = '600 18px "Source Sans 3", system-ui, sans-serif';
      ctx.fillStyle = "#132A1E";
      ctx.fillText(
        `${spec.symbol}${spec.isToken2022 ? " [T22]" : ""}`,
        colX,
        ry + 4
      );

      ctx.font = '400 13px "Source Sans 3", system-ui, sans-serif';
      ctx.fillStyle = "#4E6155";
      ctx.fillText(spec.name.slice(0, 24), colX + 148, ry + 7);

      // Species Badge Pill
      ctx.font = '600 12px "Source Sans 3", system-ui, sans-serif';
      const label = meta.commonName;
      const pw = ctx.measureText(label).width + 24;
      drawRoundedPill(
        ctx,
        colX + 370,
        ry + 2,
        pw,
        24,
        pill.bg,
        pill.border,
        pill.dashed
      );
      ctx.fillStyle = pill.text;
      ctx.fillText(label, colX + 382, ry + 7);

      // Value USD
      ctx.textAlign = "right";
      ctx.font = '600 16px "Source Sans 3", system-ui, sans-serif';
      ctx.fillStyle = "#132A1E";
      ctx.fillText(formatUsd(spec.valueUsd), colX + colW, ry + 5);
      ctx.textAlign = "left";
    });
  }

  // Compact Taxonomy Disclaimer
  ctx.fillStyle = "#EDE7D6";
  ctx.fillRect(colX, 718, colW, 64);
  ctx.fillStyle = "#1B6B4A";
  ctx.fillRect(colX, 718, 4, 64);
  ctx.font = '400 12px "Source Sans 3", system-ui, sans-serif';
  ctx.fillStyle = "#3A5044";
  drawWrappedText(
    ctx,
    GECKO_TAXONOMY_DISCLAIMER,
    colX + 16,
    728,
    colW - 28,
    17,
    3
  );

  // Bottom Postcard Attribution Footer
  ctx.fillStyle = "#F7F3E8";
  ctx.fillRect(44, 804, W - 88, 52);
  ctx.strokeStyle = "#C7BEA8";
  ctx.beginPath();
  ctx.moveTo(44, 804);
  ctx.lineTo(W - 44, 804);
  ctx.stroke();

  ctx.textBaseline = "middle";
  ctx.font = '600 14px "Source Sans 3", system-ui, sans-serif';
  ctx.fillStyle = "#132A1E";
  ctx.fillText(
    "The Gecko Field Guide  |  Live data powered by CoinGecko API, GeckoTerminal, Helius & Jupiter",
    64,
    831
  );

  ctx.textAlign = "right";
  ctx.font = '500 12.5px "JetBrains Mono", ui-monospace, monospace';
  ctx.fillStyle = "#4E6155";
  ctx.fillText(
    `16:9 FIELD POSTCARD  |  ${formatDateShort(terrarium.meta.fetchedAt)}`,
    W - 64,
    831
  );

  const slug = sanitizeFileSlug(terrarium.label || terrarium.address.slice(0, 8));
  await downloadCanvasPng(canvas, `gecko-field-guide-terrarium-${slug}.png`);
}
