import type { Metadata } from "next";
import React from "react";

export const metadata: Metadata = {
  title: "The Gecko Field Guide | Live Archival Embed",
  description:
    "Frameless live Solana analytics embed powered by CoinGecko API and GeckoTerminal.",
};

export default function EmbedLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <div className="min-h-screen w-full bg-[#FDFBF5] text-[#132A1E] p-2 sm:p-3">
      {children}
    </div>
  );
}
