"use client";

import { useCallback, useEffect, useState } from "react";
import Image from "next/image";
import {
  AlertTriangle,
  ArrowUpRight,
  Download,
  RefreshCw,
  Search,
  Wallet,
} from "lucide-react";
import {
  CURATED_WALLET_PRESETS,
  SPECIES_CATALOG,
  SPECIES_ORDER,
} from "@/lib/curated-atlas";
import {
  formatCompactUsd,
  formatNumber,
  formatPct,
  formatUsd,
  truncateAddress,
} from "@/lib/format";
import { exportTerrariumPostcardPng } from "@/lib/png-export";
import type { WalletTerrariumResponse } from "@/lib/types";
import { TerrariumDomeSvg } from "@/components/illustrations/TerrariumDomeSvg";
import {
  SpecimenPlateFrame,
  SpeciesPill,
} from "@/components/layout/SpecimenPlateFrame";

export interface WalletTerrariumSectionProps {
  onSelectMint: (mint: string) => void;
}

const DEFAULT_PRESET = CURATED_WALLET_PRESETS[1] ?? CURATED_WALLET_PRESETS[0];

export function WalletTerrariumSection({
  onSelectMint,
}: WalletTerrariumSectionProps) {
  const [addressInput, setAddressInput] = useState(DEFAULT_PRESET.address);
  const [activeAddress, setActiveAddress] = useState(DEFAULT_PRESET.address);
  const [terrarium, setTerrarium] = useState<WalletTerrariumResponse | null>(
    null
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [exportingPng, setExportingPng] = useState(false);

  const loadTerrarium = useCallback(async (address: string) => {
    const trimmed = address.trim();
    if (!trimmed) {
      setError("Enter a valid Solana wallet address or select a curated specimen vault.");
      return;
    }

    setActiveAddress(trimmed);
    setLoading(true);
    setError(null);

    try {
      const res = await fetch(
        `/api/atlas/terrarium?address=${encodeURIComponent(trimmed)}`
      );
      const payload = (await res.json().catch(() => null)) as
        | WalletTerrariumResponse
        | { error?: string }
        | null;

      if (!res.ok || !payload || !("specimens" in payload)) {
        const message =
          payload && "error" in payload && payload.error
            ? payload.error
            : `Unable to audit this wallet (${res.status}). Check base58 format or choose a curated preset.`;
        throw new Error(message);
      }

      setTerrarium(payload);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not load wallet terrarium right now."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    const controller = new AbortController();

    async function loadInitialTerrarium() {
      try {
        const res = await fetch(
          `/api/atlas/terrarium?address=${encodeURIComponent(DEFAULT_PRESET.address)}`,
          { signal: controller.signal }
        );
        const payload = (await res.json().catch(() => null)) as
          | WalletTerrariumResponse
          | { error?: string }
          | null;

        if (cancelled) return;

        if (!res.ok || !payload || !("specimens" in payload)) {
          const message =
            payload && "error" in payload && payload.error
              ? payload.error
              : `Unable to audit this wallet (${res.status}).`;
          throw new Error(message);
        }

        setTerrarium(payload);
        setError(null);
      } catch (err) {
        if (cancelled || (err instanceof Error && err.name === "AbortError")) {
          return;
        }
        setError(
          err instanceof Error
            ? err.message
            : "Could not load wallet terrarium right now."
        );
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    void loadInitialTerrarium();

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, []);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void loadTerrarium(addressInput);
  };

  const handleSelectPreset = (address: string) => {
    setAddressInput(address);
    void loadTerrarium(address);
  };

  const handleExportPostcard = async () => {
    if (!terrarium || exportingPng) return;
    setExportingPng(true);
    try {
      await exportTerrariumPostcardPng(terrarium);
    } catch {
      // Silent fallback
    } finally {
      setExportingPng(false);
    }
  };

  const matchedPreset = CURATED_WALLET_PRESETS.find(
    (preset) => preset.address === activeAddress
  );

  const exitEfficiencyColor =
    !terrarium
      ? "text-[#132A1E]"
      : terrarium.exitEfficiencyPct >= 95
        ? "text-[#1B6B4A]"
        : terrarium.exitEfficiencyPct >= 85
          ? "text-[#7D5314]"
          : "text-[#B83227]";

  return (
    <section
      id="wallet-terrarium"
      aria-labelledby="wallet-terrarium-heading"
      className="scroll-mt-20 border-t border-[#C7BEA8] pt-12"
    >
      {/* Eyebrow #3 (3 of 3 allowed on home page) */}
      <p className="font-mono text-[11px] font-medium tracking-[0.16em] text-[#4E6155] uppercase">
        PERSONAL ECOLOGY | HELIUS + COINGECKO
      </p>

      <div className="mt-2 max-w-[70ch]">
        <h2
          id="wallet-terrarium-heading"
          className="font-display text-[28px] font-semibold leading-[1.12] tracking-[-0.01em] text-[#132A1E] md:text-[34px]"
        >
          Render any Solana wallet as a living botanical terrarium
        </h2>
        <p className="mt-2 text-[15px] leading-[1.58] text-[#3A5044] md:text-[16px]">
          Paste any public Solana wallet or open a curated specimen vault to
          measure CoinGecko&apos;s long-tail valuation coverage against
          zero-liquidity spam dust and live Jupiter exit fidelity.
        </p>
      </div>

      {/* Wallet Input & Curated Instant-Load Presets Strip */}
      <div className="mt-6 border border-[#C7BEA8] bg-[#EDE7D6] p-4 md:p-5">
        <form onSubmit={handleSubmit} className="space-y-3">
          <label
            htmlFor="wallet-address-input"
            className="block text-[13px] font-semibold text-[#132A1E]"
          >
            Paste any Solana wallet address (read-only, zero wallet sign-in required)
          </label>
          <div className="flex flex-col gap-2.5 sm:flex-row">
            <div className="relative flex-1">
              <Wallet
                className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#4E6155]"
                strokeWidth={1.6}
              />
              <input
                id="wallet-address-input"
                type="text"
                value={addressInput}
                onChange={(e) => setAddressInput(e.target.value)}
                placeholder="Paste any base58 Solana wallet address..."
                spellCheck={false}
                autoComplete="off"
                className="w-full rounded-[2px] border border-[#6B786D] bg-[#FDFBF5] py-2.5 pr-3 pl-9 font-mono text-[13px] text-[#132A1E] placeholder:text-[#4E6155] focus:border-[#1B6B4A] focus:ring-2 focus:ring-[#1B6B4A]/20 focus:outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-[2px] bg-[#1B6B4A] px-4 py-2.5 text-[13px] font-semibold text-[#FDFBF5] whitespace-nowrap transition-colors hover:bg-[#145339] disabled:opacity-65"
            >
              <Search className="h-3.5 w-3.5" strokeWidth={1.6} />
              <span>{loading ? "Growing..." : "Grow Terrarium"}</span>
            </button>
          </div>
        </form>

        {/* 3 Curated Instant-Load Presets */}
        <div className="mt-4 border-t border-[#C7BEA8] pt-3.5">
          <p className="font-mono text-[10px] font-semibold tracking-[0.12em] text-[#4E6155] uppercase">
            Instant-Load Public Specimen Vaults
          </p>
          <div className="mt-2 grid grid-cols-1 gap-2.5 md:grid-cols-3">
            {CURATED_WALLET_PRESETS.map((preset) => {
              const isSelected = activeAddress === preset.address;
              const liveCount =
                isSelected && terrarium && terrarium.address === preset.address
                  ? `${terrarium.totalSplAccounts} live accts`
                  : "Live RPC";
              return (
                <button
                  key={preset.address}
                  type="button"
                  onClick={() => handleSelectPreset(preset.address)}
                  className={[
                    "flex flex-col items-start gap-1 rounded-[2px] border p-3 text-left transition-colors",
                    isSelected
                      ? "border-[#1B6B4A] bg-[#E4EFE8]/75"
                      : "border-[#6B786D] bg-[#FDFBF5] hover:border-[#1B6B4A]",
                  ].join(" ")}
                >
                  <div className="flex w-full items-center justify-between gap-2">
                    <span className="font-display text-[17px] font-semibold leading-[1.15] text-[#132A1E]">
                      {preset.label}
                    </span>
                    <span
                      className={`shrink-0 font-mono text-[10px] tabular-nums ${
                        isSelected && terrarium && terrarium.address === preset.address
                          ? "font-semibold text-[#145339]"
                          : "text-[#4E6155]"
                      }`}
                    >
                      {liveCount}
                    </span>
                  </div>
                  <span className="font-mono text-[11px] font-medium text-[#1B6B4A]">
                    {preset.archetype}
                  </span>
                  <span className="line-clamp-2 text-[12px] leading-[1.45] text-[#3A5044]">
                    {preset.description}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Main 5/7 Asymmetric Terrarium Folio */}
      <div className="mt-6">
        {loading ? (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <div className="lg:col-span-5">
              <SpecimenPlateFrame ticks innerClassName="p-5 space-y-4">
                <div className="archival-skeleton mx-auto h-[380px] w-full max-w-[340px] border border-[#DDD5C3]" />
                <p className="text-center font-mono text-[11px] text-[#4E6155]">
                  Fetching SPL + Token-2022 accounts via Helius and hydrating CoinGecko liquidity...
                </p>
              </SpecimenPlateFrame>
            </div>
            <div className="space-y-4 lg:col-span-7">
              <div className="archival-skeleton h-16 w-full border border-[#C7BEA8]" />
              <div className="archival-skeleton h-24 w-full border border-[#C7BEA8]" />
              <div className="archival-skeleton h-52 w-full border border-[#C7BEA8]" />
            </div>
          </div>
        ) : error ? (
          <div className="border border-[#B83227]/60 bg-[#F7E4E1] p-5">
            <div className="flex items-start gap-3">
              <AlertTriangle
                className="mt-0.5 h-5 w-5 shrink-0 text-[#B83227]"
                strokeWidth={1.6}
              />
              <div className="space-y-2.5">
                <h3 className="font-display text-[21px] font-semibold text-[#132A1E]">
                  Wallet audit could not complete
                </h3>
                <p className="text-[14px] text-[#3A5044]">{error}</p>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => void loadTerrarium(activeAddress)}
                    className="inline-flex items-center gap-1.5 rounded-[2px] bg-[#1B6B4A] px-3 py-1.5 text-[12px] font-semibold text-[#FDFBF5] hover:bg-[#145339]"
                  >
                    <RefreshCw className="h-3.5 w-3.5" strokeWidth={1.6} />
                    <span>Retry Wallet</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSelectPreset(DEFAULT_PRESET.address)}
                    className="inline-flex items-center gap-1.5 rounded-[2px] border border-[#6B786D] bg-[#FDFBF5] px-3 py-1.5 text-[12px] font-semibold text-[#132A1E] hover:border-[#1B6B4A]"
                  >
                    <span>Load {DEFAULT_PRESET.label}</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        ) : terrarium ? (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Left 5 Columns: Victorian Glass Bell-Jar SVG + Postcard Export */}
            <div className="lg:col-span-5">
              <SpecimenPlateFrame
                ticks
                variant="plate"
                innerClassName="p-4 sm:p-5 flex flex-col items-center"
              >
                <div className="flex w-full items-center justify-between gap-2 border-b border-[#DDD5C3] pb-2.5">
                  <span className="truncate font-mono text-[11px] font-semibold text-[#132A1E]">
                    {matchedPreset?.label ||
                      terrarium.label ||
                      truncateAddress(terrarium.address)}
                  </span>
                  <span className="shrink-0 font-mono text-[10px] text-[#4E6155]">
                    {truncateAddress(terrarium.address)}
                  </span>
                </div>

                <div className="my-3 flex w-full justify-center">
                  <TerrariumDomeSvg
                    terrarium={terrarium}
                    onSelectMint={onSelectMint}
                    className="h-auto w-full max-w-[350px]"
                  />
                </div>

                <div className="flex w-full flex-col gap-2 border-t border-[#DDD5C3] pt-3">
                  <button
                    type="button"
                    onClick={handleExportPostcard}
                    disabled={exportingPng}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-[2px] border border-[#1B6B4A] bg-[#FDFBF5] px-3.5 py-2 text-[13px] font-semibold text-[#1B6B4A] whitespace-nowrap transition-colors hover:bg-[#E4EFE8] disabled:opacity-60"
                  >
                    <Download className="h-4 w-4" strokeWidth={1.6} />
                    <span>
                      {exportingPng
                        ? "Rendering 1600x900 Postcard..."
                        : "Download 1600x900 Field Postcard PNG"}
                    </span>
                  </button>
                  <p className="text-center font-mono text-[10px] text-[#4E6155]">
                    RPC: {terrarium.meta.rpcSource} | Tier:{" "}
                    {terrarium.meta.tier.toUpperCase()}
                  </p>
                </div>
              </SpecimenPlateFrame>
            </div>

            {/* Right 7 Columns: Coverage Proof, Exit Fidelity & Interactive Species Roster */}
            <div className="flex flex-col lg:col-span-7">
              {/* CoinGecko Long-Tail Valuation Proof Callout */}
              <div className="border border-[#1B6B4A]/35 border-l-2 border-l-[#1B6B4A] bg-[#E4EFE8] p-4">
                <p className="font-mono text-[10px] font-semibold tracking-[0.12em] text-[#145339] uppercase">
                  CoinGecko Long-Tail Valuation Proof
                </p>
                <p className="mt-1 text-[14px] leading-[1.55] text-[#132A1E]">
                  CoinGecko hydrated{" "}
                  <strong className="tabular-nums">
                    {terrarium.valuedByCoinGeckoCount} of{" "}
                    {terrarium.totalSplAccounts}
                  </strong>{" "}
                  SPL and Token-2022 accounts (
                  <strong className="tabular-nums">
                    {terrarium.spamFilteredCount}
                  </strong>{" "}
                  zero-liquidity airdrop spam tokens stripped below threshold).
                </p>
              </div>

              {/* 3-Stat Ecological Summary */}
              <div className="my-4 grid grid-cols-1 gap-4 border-y border-[#C7BEA8] py-4 tabular-nums sm:grid-cols-3">
                <div>
                  <p className="font-mono text-[10px] tracking-[0.08em] text-[#4E6155] uppercase">
                    Headline Value
                  </p>
                  <p className="mt-1 font-display text-[30px] font-semibold leading-[1.05] text-[#132A1E]">
                    {formatUsd(terrarium.totalHeadlineUsd)}
                  </p>
                  <p className="mt-1 text-[12px] text-[#4E6155]">
                    Spot mark across liquid tokens + SOL
                  </p>
                </div>

                <div>
                  <p className="font-mono text-[10px] tracking-[0.08em] text-[#4E6155] uppercase">
                    Realizable Jupiter Exit
                  </p>
                  <p className="mt-1 font-display text-[30px] font-semibold leading-[1.05] text-[#132A1E]">
                    {formatUsd(terrarium.totalRealizableUsd)}
                  </p>
                  <p className={`mt-1 font-mono text-[12px] font-semibold ${exitEfficiencyColor}`}>
                    {formatPct(terrarium.exitEfficiencyPct)} exit efficiency
                  </p>
                </div>

                <div>
                  <p className="font-mono text-[10px] tracking-[0.08em] text-[#4E6155] uppercase">
                    Native SOL Reserve
                  </p>
                  <p className="mt-1 font-display text-[30px] font-semibold leading-[1.05] text-[#132A1E]">
                    {formatNumber(terrarium.solBalance)} SOL
                  </p>
                  <p className="mt-1 text-[12px] text-[#4E6155]">
                    {formatUsd(terrarium.solValueUsd)} liquid anchor
                  </p>
                </div>
              </div>

              {/* Ecological Summary Paragraph */}
              <p className="text-[14px] leading-[1.58] text-[#3A5044]">
                {terrarium.ecologicalSummary}
              </p>

              {/* Species Composition Badges */}
              <div className="mt-4 flex flex-wrap gap-2">
                {SPECIES_ORDER.map((speciesId) => {
                  const count = terrarium.speciesCounts[speciesId] ?? 0;
                  if (count === 0) return null;
                  return (
                    <span
                      key={speciesId}
                      className="inline-flex items-center gap-1.5"
                    >
                      <SpeciesPill species={speciesId} compact />
                      <span className="font-mono text-[11px] font-semibold tabular-nums text-[#3A5044]">
                        x{count}
                      </span>
                    </span>
                  );
                })}
              </div>

              {/* Interactive Living Specimens Roster */}
              <div className="mt-5 border border-[#C7BEA8] bg-[#FDFBF5]">
                <div className="flex items-center justify-between border-b border-[#C7BEA8] bg-[#EDE7D6]/65 px-4 py-2.5">
                  <span className="font-mono text-[11px] font-semibold tracking-[0.08em] text-[#132A1E] uppercase">
                    Specimens Living in This Wallet ({terrarium.specimens.length})
                  </span>
                  <span className="font-mono text-[10px] text-[#4E6155]">
                    Click any row to open full plate
                  </span>
                </div>

                {terrarium.specimens.length === 0 ? (
                  <div className="p-5 text-[13px] text-[#4E6155]">
                    No liquid SPL or Token-2022 specimens were detected above the
                    minimum liquidity reserve threshold for this wallet.
                  </div>
                ) : (
                  <div className="max-h-[360px] divide-y divide-[#DDD5C3] overflow-y-auto">
                    {terrarium.specimens.map((item) => {
                      const speciesMeta = SPECIES_CATALOG[item.species];
                      return (
                        <button
                          key={item.mint}
                          type="button"
                          onClick={() => onSelectMint(item.mint)}
                          className="group flex w-full cursor-pointer flex-wrap items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-[#F1EBDC]"
                        >
                          <div className="flex min-w-0 items-center gap-2.5">
                            {item.logoUrl ? (
                              <Image
                                src={item.logoUrl}
                                alt={`${item.symbol} logo`}
                                width={24}
                                height={24}
                                unoptimized
                                className="h-6 w-6 shrink-0 rounded-full border border-[#C7BEA8] bg-[#FDFBF5] object-cover"
                              />
                            ) : (
                              <span
                                aria-hidden="true"
                                className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-[#C7BEA8] bg-[#EDE7D6] font-mono text-[10px] font-semibold text-[#132A1E]"
                              >
                                {item.symbol.slice(0, 2).toUpperCase()}
                              </span>
                            )}
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="font-semibold text-[14px] text-[#132A1E]">
                                  {item.symbol}
                                </span>
                                <span className="truncate text-[12px] text-[#4E6155]">
                                  {item.name}
                                </span>
                                {item.isToken2022 ? (
                                  <span className="rounded-full border border-[#2E5D66]/40 bg-[#E3EEF0] px-1.5 py-0.2 font-mono text-[9.5px] font-medium text-[#224B54]">
                                    Token-2022
                                  </span>
                                ) : null}
                              </div>
                              <p className="font-mono text-[11px] tabular-nums text-[#4E6155]">
                                {formatNumber(item.balanceUi)} {item.symbol}
                                {item.reserveUsd !== null
                                  ? ` | Pool: ${formatCompactUsd(item.reserveUsd)}`
                                  : ""}
                              </p>
                            </div>
                          </div>

                          <div className="flex shrink-0 items-center gap-3 tabular-nums">
                            <div className="hidden sm:block">
                              <SpeciesPill species={item.species} compact />
                            </div>
                            <div className="text-right">
                              <p className="text-[14px] font-semibold text-[#132A1E]">
                                {formatUsd(item.valueUsd)}
                              </p>
                              <p className="font-mono text-[10.5px] text-[#4E6155]">
                                {item.exitEfficiencyPct !== null
                                  ? `Exit ${formatPct(item.exitEfficiencyPct)}`
                                  : speciesMeta.commonName}
                              </p>
                            </div>
                            <ArrowUpRight
                              className="h-4 w-4 text-[#4E6155] transition-colors group-hover:text-[#1B6B4A]"
                              strokeWidth={1.6}
                            />
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </div>
        ) : null}
      </div>
    </section>
  );
}
