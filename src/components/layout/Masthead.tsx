"use client";

import { useState } from "react";
import { BookOpen, Menu, X } from "lucide-react";
import type { ApiTier } from "@/lib/types";

export interface MastheadProps {
  tier?: ApiTier;
  onOpenDispatch: () => void;
}

const NAV_LINKS = [
  { href: "#dispatch-canopy", label: "Dispatches" },
  { href: "#specimen-atlas", label: "Specimens" },
  { href: "#dispatch-leviathans", label: "Leviathans" },
  { href: "#wallet-terrarium", label: "Terrarium" },
] as const;

function getTierBadgeText(tier?: ApiTier): string {
  if (tier === "pro") return "CoinGecko Pro";
  if (tier === "public") return "CoinGecko Public";
  return "CoinGecko Live";
}

export function Masthead({ tier = "demo", onOpenDispatch }: MastheadProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <header className="sticky top-0 z-20 w-full overflow-x-clip border-b border-[#C7BEA8] bg-[#F7F3E8]/95 backdrop-blur-[4px]">
      <div className="mx-auto flex h-16 max-w-[1320px] items-center justify-between gap-2 px-3 sm:gap-4 sm:px-4 md:px-8">
        {/* Left: Bespoke Botanical Medallion + Masthead Title */}
        <a
          href="#top"
          className="group flex min-w-0 items-center gap-2 text-[#132A1E] sm:gap-2.5"
        >
          <svg
            width="28"
            height="28"
            viewBox="0 0 64 64"
            aria-hidden="true"
            className="h-6 w-6 shrink-0 transition-transform duration-200 group-hover:scale-[1.03] sm:h-7 sm:w-7"
          >
            <circle cx="32" cy="32" r="30" fill="#1B6B4A" />
            <circle
              cx="32"
              cy="32"
              r="26"
              fill="none"
              stroke="#F7F3E8"
              strokeWidth="1.4"
              strokeOpacity="0.8"
            />
            <path
              d="M32 13 C42.5 18.5 47.5 29.5 44.5 40.5 C41.5 48.5 36.2 51.5 32 51.5 C27.8 51.5 22.5 48.5 19.5 40.5 C16.5 29.5 21.5 18.5 32 13 Z"
              fill="none"
              stroke="#F7F3E8"
              strokeWidth="2.1"
              strokeLinejoin="round"
            />
            <path
              d="M32 15.5 L32 53 M32 23 L24.5 28.5 M32 23 L39.5 28.5 M32 32 L22.5 37.5 M32 32 L41.5 37.5 M32 41 L25.5 45.2 M32 41 L38.5 45.2"
              fill="none"
              stroke="#F7F3E8"
              strokeWidth="1.45"
              strokeLinecap="round"
            />
            <circle cx="32" cy="19.5" r="2.2" fill="#F7F3E8" />
          </svg>
          <span className="truncate font-display text-[15px] font-semibold tracking-[0.02em] uppercase sm:text-[20px] md:text-[21px]">
            The Gecko Field Guide
          </span>
        </a>

        {/* Center: 4 Clean Editorial Anchor Links */}
        <nav
          aria-label="Primary atlas sections"
          className="hidden items-center gap-7 md:flex"
        >
          {NAV_LINKS.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className="text-[14px] font-medium text-[#3A5044] transition-colors hover:text-[#132A1E] whitespace-nowrap"
            >
              {link.label}
            </a>
          ))}
        </nav>

        {/* Right: Live CoinGecko Tier Pill + Primary Spruce CTA */}
        <div className="flex shrink-0 items-center gap-2 sm:gap-3">
          <span
            className="hidden items-center gap-1.5 rounded-full border border-[#1B6B4A]/35 bg-[#E4EFE8] px-2.5 py-1 font-mono text-[11px] font-medium text-[#145339] whitespace-nowrap sm:inline-flex"
            title={`Active CoinGecko API tier: ${tier}`}
          >
            <span
              aria-hidden="true"
              className="h-1.5 w-1.5 rounded-full bg-[#1B6B4A]"
            />
            {getTierBadgeText(tier)}
          </span>

          <button
            type="button"
            onClick={onOpenDispatch}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-[2px] bg-[#1B6B4A] px-2.5 py-1.5 text-[12px] font-semibold text-[#FDFBF5] whitespace-nowrap transition-colors hover:bg-[#145339] active:translate-y-[1px] sm:px-3.5 sm:py-2 sm:text-[13px]"
          >
            <BookOpen className="h-3.5 w-3.5 shrink-0" strokeWidth={1.6} />
            <span className="sm:hidden">Dispatch</span>
            <span className="hidden sm:inline">Today&apos;s Dispatch</span>
          </button>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-expanded={mobileMenuOpen}
            aria-label={mobileMenuOpen ? "Close navigation menu" : "Open navigation menu"}
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[2px] border border-[#6B786D] bg-[#FDFBF5] text-[#132A1E] transition-colors hover:border-[#1B6B4A] sm:h-9 sm:w-9 md:hidden"
          >
            {mobileMenuOpen ? (
              <X className="h-4 w-4" strokeWidth={1.6} />
            ) : (
              <Menu className="h-4 w-4" strokeWidth={1.6} />
            )}
          </button>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen ? (
        <div className="border-t border-[#C7BEA8] bg-[#FDFBF5] px-4 py-4 md:hidden">
          <nav aria-label="Mobile atlas navigation" className="flex flex-col gap-1">
            {NAV_LINKS.map((link) => (
              <a
                key={link.href}
                href={link.href}
                onClick={() => setMobileMenuOpen(false)}
                className="border-b border-[#DDD5C3] py-2.5 text-[15px] font-medium text-[#132A1E] last:border-b-0"
              >
                {link.label}
              </a>
            ))}
          </nav>
          <div className="mt-3 flex items-center justify-between border-t border-[#C7BEA8] pt-3">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#1B6B4A]/35 bg-[#E4EFE8] px-2.5 py-1 font-mono text-[11px] font-medium text-[#145339]">
              <span
                aria-hidden="true"
                className="h-1.5 w-1.5 rounded-full bg-[#1B6B4A]"
              />
              {getTierBadgeText(tier)}
            </span>
            <span className="font-mono text-[11px] text-[#4E6155]">
              SOLANA LONG-TAIL ATLAS
            </span>
          </div>
        </div>
      ) : null}
    </header>
  );
}
