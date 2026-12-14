import { ExternalLink, BookOpen } from "lucide-react";
import { GECKO_TAXONOMY_DISCLAIMER, type ApiTier } from "@/lib/types";

export interface AtlasFooterProps {
  tier?: ApiTier;
  fetchedAt?: string;
  onOpenDispatch?: () => void;
}

const PROVIDERS = [
  {
    name: "CoinGecko API",
    href: "https://www.coingecko.com/en/api/",
    role: "Global sentiment, categories, public treasuries, RWAs, and on-chain token telemetry",
  },
  {
    name: "GeckoTerminal",
    href: "https://www.geckoterminal.com",
    role: "Solana DEX pool liquidity, GT Score, holder distribution, and OHLCV history",
  },
  {
    name: "Helius",
    href: "https://www.helius.dev",
    role: "Solana JSON-RPC SPL and Token-2022 wallet account discovery",
  },
  {
    name: "Jupiter",
    href: "https://jup.ag",
    role: "Live realizable swap exit quotes against Paper Canopy valuations",
  },
] as const;

export function AtlasFooter({
  tier = "demo",
  fetchedAt,
  onOpenDispatch,
}: AtlasFooterProps) {
  const formattedTimestamp = fetchedAt
    ? new Date(fetchedAt).toLocaleString("en-US", {
        month: "short",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        timeZoneName: "short",
      })
    : null;

  return (
    <footer
      id="methodology"
      className="mt-16 border-t-2 border-[#132A1E] bg-[#EDE7D6] text-[#132A1E]"
    >
      <div className="mx-auto max-w-[1320px] px-4 py-12 md:px-8">
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
          {/* Colophon Identity */}
          <div className="space-y-4 lg:col-span-5">
            <div className="flex items-center gap-2.5">
              <svg
                width="26"
                height="26"
                viewBox="0 0 64 64"
                aria-hidden="true"
                className="shrink-0"
              >
                <circle cx="32" cy="32" r="30" fill="#1B6B4A" />
                <circle
                  cx="32"
                  cy="32"
                  r="25.5"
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
                />
                <path
                  d="M32 16 L32 52 M32 24 L24.5 29 M32 24 L39.5 29 M32 33 L23 38 M32 33 L41 38"
                  fill="none"
                  stroke="#F7F3E8"
                  strokeWidth="1.4"
                  strokeLinecap="round"
                />
              </svg>
              <h2 className="font-display text-[22px] font-semibold tracking-[0.02em] uppercase">
                The Gecko Field Guide
              </h2>
            </div>

            <p className="max-w-[52ch] text-[14px] leading-[1.58] text-[#3A5044]">
              An archival data-journalism atlas cataloging what actually lives beneath
              Solana&apos;s headline valuations. Every specimen engraving, empirical
              dispatch, and wallet terrarium renders directly from live public telemetry.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              {onOpenDispatch ? (
                <button
                  type="button"
                  onClick={onOpenDispatch}
                  className="inline-flex items-center gap-1.5 rounded-[2px] border border-[#1B6B4A] bg-[#FDFBF5] px-3 py-1.5 text-[13px] font-semibold text-[#1B6B4A] transition-colors hover:bg-[#E4EFE8]"
                >
                  <BookOpen className="h-3.5 w-3.5" strokeWidth={1.6} />
                  <span>Open Field Dispatch Desk</span>
                </button>
              ) : null}

              <span className="font-mono text-[11px] text-[#4E6155]">
                TIER: {tier.toUpperCase()}
                {formattedTimestamp ? ` | CENSUS: ${formattedTimestamp}` : ""}
              </span>
            </div>
          </div>

          {/* Data Attribution Ledger */}
          <div className="lg:col-span-5">
            <h3 className="font-mono text-[11px] font-semibold tracking-[0.14em] text-[#4E6155] uppercase">
              Live Data Providers &amp; Attribution
            </h3>
            <ul className="mt-3 space-y-2.5 border-t border-[#C7BEA8] pt-3">
              {PROVIDERS.map((provider) => (
                <li
                  key={provider.name}
                  className="flex flex-col gap-0.5 text-[13px] sm:flex-row sm:items-baseline sm:gap-2"
                >
                  <a
                    href={provider.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex shrink-0 items-center gap-1 font-semibold text-[#1B6B4A] underline decoration-[#1B6B4A]/45 underline-offset-2 hover:text-[#145339]"
                  >
                    <span>{provider.name}</span>
                    <ExternalLink className="h-3 w-3" strokeWidth={1.6} />
                  </a>
                  <span className="text-[#3A5044]">{provider.role}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* Atlas Index Links */}
          <div className="lg:col-span-2">
            <h3 className="font-mono text-[11px] font-semibold tracking-[0.14em] text-[#4E6155] uppercase">
              Atlas Index
            </h3>
            <ul className="mt-3 space-y-2 border-t border-[#C7BEA8] pt-3 text-[13px] text-[#3A5044]">
              <li>
                <a href="#dispatch-canopy" className="hover:text-[#132A1E] hover:underline">
                  Dispatch I: Paper Canopy
                </a>
              </li>
              <li>
                <a href="#dispatch-biomes" className="hover:text-[#132A1E] hover:underline">
                  Dispatch II: Biome Migration
                </a>
              </li>
              <li>
                <a href="#dispatch-leviathans" className="hover:text-[#132A1E] hover:underline">
                  Dispatch III: Leviathan Census
                </a>
              </li>
              <li>
                <a href="#dispatch-habitats" className="hover:text-[#132A1E] hover:underline">
                  Dispatch IV: DEX Habitats
                </a>
              </li>
              <li>
                <a href="#specimen-atlas" className="hover:text-[#132A1E] hover:underline">
                  Specimen Atlas (51M+ Mints)
                </a>
              </li>
              <li>
                <a href="#wallet-terrarium" className="hover:text-[#132A1E] hover:underline">
                  Wallet Terrarium
                </a>
              </li>
            </ul>
          </div>
        </div>

        {/* Mandatory KIT.md Rule #6 Derived Taxonomy Disclosure */}
        <div className="mt-8 border border-[#C7BEA8] border-l-2 border-l-[#1B6B4A] bg-[#FDFBF5] p-4">
          <p className="text-[12px] leading-[1.58] text-[#3A5044]">
            <strong className="font-semibold text-[#132A1E]">
              Field Guide Taxonomy Notice:{" "}
            </strong>
            {GECKO_TAXONOMY_DISCLAIMER}
          </p>
        </div>

        <div className="mt-6 flex flex-col items-start justify-between gap-2 border-t border-[#C7BEA8] pt-4 text-[12px] text-[#4E6155] sm:flex-row sm:items-center">
          <p>
            Data powered by{" "}
            <a
              href="https://www.coingecko.com/en/api/"
              target="_blank"
              rel="noopener noreferrer"
              className="font-medium text-[#132A1E] underline decoration-[#C7BEA8] underline-offset-2 hover:text-[#1B6B4A]"
            >
              CoinGecko API
            </a>{" "}
            and{" "}
            <a
              href="https://www.geckoterminal.com"
              target="_blank"
              rel="noopener noreferrer"
              className="font-medium text-[#132A1E] underline decoration-[#C7BEA8] underline-offset-2 hover:text-[#1B6B4A]"
            >
              GeckoTerminal
            </a>
            , with Solana state via{" "}
            <a
              href="https://www.helius.dev"
              target="_blank"
              rel="noopener noreferrer"
              className="font-medium text-[#132A1E] underline decoration-[#C7BEA8] underline-offset-2 hover:text-[#1B6B4A]"
            >
              Helius
            </a>{" "}
            and exit routing via{" "}
            <a
              href="https://jup.ag"
              target="_blank"
              rel="noopener noreferrer"
              className="font-medium text-[#132A1E] underline decoration-[#C7BEA8] underline-offset-2 hover:text-[#1B6B4A]"
            >
              Jupiter
            </a>
            .
          </p>
          <p className="font-mono text-[11px]">
            THE GECKO FIELD GUIDE | ARCHIVAL EDITION
          </p>
        </div>
      </div>
    </footer>
  );
}
