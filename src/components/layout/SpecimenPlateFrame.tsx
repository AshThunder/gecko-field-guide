import type { ReactNode } from "react";
import { SPECIES_CATALOG } from "@/lib/curated-atlas";
import type { SpeciesId } from "@/lib/types";

export interface SpecimenPlateFrameProps {
  children: ReactNode;
  ticks?: boolean;
  variant?: "plate" | "tray" | "vellum";
  interactive?: boolean;
  as?: "div" | "section" | "article";
  id?: string;
  className?: string;
  innerClassName?: string;
}

const SURFACE_CLASSES: Record<"plate" | "tray" | "vellum", string> = {
  plate: "bg-[#FDFBF5]",
  tray: "bg-[#EDE7D6]",
  vellum: "bg-[#F7F3E8]",
};

export function SpecimenPlateFrame({
  children,
  ticks = true,
  variant = "plate",
  interactive = false,
  as: Tag = "div",
  id,
  className = "",
  innerClassName = "",
}: SpecimenPlateFrameProps) {
  return (
    <Tag
      id={id}
      className={[
        "relative rounded-none border border-[#C7BEA8]",
        "shadow-[0_1px_2px_rgba(19,42,30,0.05),0_6px_18px_rgba(19,42,30,0.04)]",
        SURFACE_CLASSES[variant],
        interactive
          ? "transition-[transform,border-color,box-shadow] duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] hover:-translate-y-[2px] hover:border-[#1B6B4A] hover:shadow-[0_2px_6px_rgba(19,42,30,0.07),0_10px_24px_rgba(19,42,30,0.06)]"
          : "",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
    >
      {/* Inner offset archival hairline */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-[4px] border border-[#DDD5C3]"
      />

      {/* Optional 7px copperplate corner registration ticks */}
      {ticks ? (
        <>
          <span
            aria-hidden="true"
            className="pointer-events-none absolute top-[3px] left-[3px] h-[7px] w-[7px] border-t border-l border-[#6B786D]"
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute top-[3px] right-[3px] h-[7px] w-[7px] border-t border-r border-[#6B786D]"
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute bottom-[3px] left-[3px] h-[7px] w-[7px] border-b border-l border-[#6B786D]"
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute right-[3px] bottom-[3px] h-[7px] w-[7px] border-r border-b border-[#6B786D]"
          />
        </>
      ) : null}

      <div className={["relative", innerClassName].filter(Boolean).join(" ")}>
        {children}
      </div>
    </Tag>
  );
}

/**
 * WCAG AA/AAA verified 5-pigment species pill tokens (zero purple).
 */
export const SPECIES_BADGE_STYLES: Record<
  SpeciesId,
  {
    bg: string;
    text: string;
    border: string;
    dot: string;
  }
> = {
  "old-growth-oak": {
    bg: "bg-[#E4EFE8]",
    text: "text-[#145339]",
    border: "border border-[#1B6B4A]/35",
    dot: "bg-[#1B6B4A]",
  },
  "golden-finch": {
    bg: "bg-[#F5EBD6]",
    text: "text-[#734B10]",
    border: "border border-[#9E6B1E]/40",
    dot: "bg-[#9E6B1E]",
  },
  "fresh-sprout": {
    bg: "bg-[#E8F1E6]",
    text: "text-[#1E593B]",
    border: "border border-[#2D6E4E]/35",
    dot: "bg-[#2D6E4E]",
  },
  "sunburst-butterfly": {
    bg: "bg-[#E3EEF0]",
    text: "text-[#224B54]",
    border: "border border-[#2E5D66]/35",
    dot: "bg-[#2E5D66]",
  },
  "glass-orchid": {
    bg: "bg-[#F7ECE8]",
    text: "text-[#8E3529]",
    border: "border border-dashed border-[#B83227]/65",
    dot: "border border-[#B83227] bg-transparent",
  },
  "mirage-spore": {
    bg: "bg-[#F7E4E1]",
    text: "text-[#9C261D]",
    border: "border border-[#B83227]/60",
    dot: "bg-[#B83227]",
  },
};

export function SpeciesPill({
  species,
  showLatin = false,
  compact = false,
  className = "",
}: {
  species: SpeciesId;
  showLatin?: boolean;
  compact?: boolean;
  className?: string;
}) {
  const meta = SPECIES_CATALOG[species];
  const style = SPECIES_BADGE_STYLES[species];

  return (
    <span
      className={[
        "inline-flex items-center gap-1.5 rounded-full font-body font-medium whitespace-nowrap",
        compact ? "px-2 py-0.5 text-[11px]" : "px-2.5 py-0.5 text-[12px]",
        style.bg,
        style.text,
        style.border,
        className,
      ]
        .filter(Boolean)
        .join(" ")}
    >
      <span
        aria-hidden="true"
        className={`h-1.5 w-1.5 shrink-0 rounded-full ${style.dot}`}
      />
      <span>{meta.commonName}</span>
      {showLatin ? (
        <span className="font-display italic opacity-85">({meta.latinName})</span>
      ) : null}
    </span>
  );
}
