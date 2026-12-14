"use client";

import React, { useEffect, useState } from "react";
import type {
  AtlasSnapshotResponse,
  LeviathanCensusData,
  LeviathanCoin,
} from "@/lib/types";
import { LeviathanAtlas } from "@/components/charts/LeviathanAtlas";
import { formatDateShort } from "@/lib/format";

export default function EmbedLeviathansPage() {
  const [data, setData] = useState<LeviathanCensusData | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingCoin, setLoadingCoin] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/atlas/snapshot")
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json() as Promise<AtlasSnapshotResponse>;
      })
      .then((json) => {
        if (!cancelled) {
          setData(json.leviathans);
          setError(null);
          setLoading(false);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setError("Live Leviathan treasury census is temporarily unavailable.");
          setLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [reloadKey]);

  const handleRetry = () => {
    setLoading(true);
    setError(null);
    setReloadKey((k) => k + 1);
  };

  const handleCoinChange = async (coin: LeviathanCoin) => {
    setLoadingCoin(true);
    setError(null);
    try {
      const res = await fetch(`/api/atlas/leviathans?coin=${coin}`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = (await res.json()) as LeviathanCensusData;
      setData(json);
    } catch {
      setError(`Unable to switch treasury ledger to ${coin.toUpperCase()}.`);
    } finally {
      setLoadingCoin(false);
    }
  };

  return (
    <article className="relative max-w-[680px] w-full mx-auto bg-[#FDFBF5] border border-[#C7BEA8] shadow-[0_1px_2px_rgba(19,42,30,0.05)]">
      {/* Inner archival hairline and corner registration ticks */}
      <div className="pointer-events-none absolute inset-[3px] border border-[#DDD5C3]" />
      <span className="pointer-events-none absolute top-[2px] left-[2px] w-[7px] h-[7px] border-t border-l border-[#6B786D]" />
      <span className="pointer-events-none absolute top-[2px] right-[2px] w-[7px] h-[7px] border-t border-r border-[#6B786D]" />
      <span className="pointer-events-none absolute bottom-[2px] left-[2px] w-[7px] h-[7px] border-b border-l border-[#6B786D]" />
      <span className="pointer-events-none absolute bottom-[2px] right-[2px] w-[7px] h-[7px] border-b border-r border-[#6B786D]" />

      {/* Header */}
      <header className="relative px-4 pt-3.5 pb-2.5 border-b border-[#DDD5C3] flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <h1 className="font-display text-[21px] font-semibold leading-tight text-[#132A1E]">
            The Leviathan Census: Public Crypto Treasuries &amp; RWA Spreads
          </h1>
          {data?.headlineFinding ? (
            <p className="mt-0.5 text-[12.5px] leading-snug text-[#3A5044]">
              {data.headlineFinding}
            </p>
          ) : null}
        </div>
        {data ? (
          <span className="font-mono text-[10px] text-[#4E6155] whitespace-nowrap">
            {formatDateShort(data.updatedAt)}
          </span>
        ) : null}
      </header>

      {/* Body */}
      <div className="relative p-4">
        {loading ? (
          <div className="space-y-3" aria-busy="true">
            <div className="grid grid-cols-3 gap-3">
              <div className="h-14 bg-[#EDE7D6] animate-pulse motion-reduce:animate-none" />
              <div className="h-14 bg-[#EDE7D6] animate-pulse motion-reduce:animate-none" />
              <div className="h-14 bg-[#EDE7D6] animate-pulse motion-reduce:animate-none" />
            </div>
            <div className="h-44 bg-[#EDE7D6] animate-pulse motion-reduce:animate-none" />
          </div>
        ) : error && !data ? (
          <div className="border border-[#B83227]/50 bg-[#F7E4E1] p-4 text-[13px] text-[#9C261D] flex items-center justify-between gap-3">
            <span>{error}</span>
            <button
              type="button"
              onClick={handleRetry}
              className="px-3 py-1 rounded-[2px] bg-[#1B6B4A] text-[#FDFBF5] text-[12px] font-semibold whitespace-nowrap"
            >
              Retry
            </button>
          </div>
        ) : data ? (
          <LeviathanAtlas
            data={data}
            onCoinChange={handleCoinChange}
            loadingCoin={loadingCoin}
            compact
          />
        ) : null}
      </div>

      {/* Mandatory Clickable Attribution Footer */}
      <footer className="relative min-h-9 px-4 py-2 border-t border-[#C7BEA8] bg-[#F7F3E8] flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#4E6155]">
        <span>
          Live data powered by{" "}
          <a
            href="https://www.coingecko.com/en/api"
            target="_blank"
            rel="noopener noreferrer"
            className="underline text-[#132A1E] hover:text-[#1B6B4A]"
          >
            CoinGecko API
          </a>{" "}
          &amp;{" "}
          <a
            href="https://www.geckoterminal.com"
            target="_blank"
            rel="noopener noreferrer"
            className="underline text-[#132A1E] hover:text-[#1B6B4A]"
          >
            GeckoTerminal
          </a>
        </span>
        <a
          href="/#dispatch-leviathans"
          target="_blank"
          rel="noopener noreferrer"
          className="font-medium text-[#1B6B4A] hover:underline whitespace-nowrap"
        >
          Open in The Gecko Field Guide
        </a>
      </footer>
    </article>
  );
}
