import type { Metadata, Viewport } from "next";
import {
  Cormorant_Garamond,
  JetBrains_Mono,
  Source_Sans_3,
} from "next/font/google";
import "./globals.css";

const cormorant = Cormorant_Garamond({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  style: ["normal", "italic"],
  variable: "--font-cormorant",
  display: "swap",
});

const sourceSans = Source_Sans_3({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-source-sans",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-jetbrains-mono",
  display: "swap",
});

const appUrl =
  process.env.NEXT_PUBLIC_APP_URL?.trim() ||
  "https://gecko-field-guide.vercel.app";

export const metadata: Metadata = {
  metadataBase: new URL(appUrl),
  title: {
    default: "The Gecko Field Guide | Solana Long-Tail Naturalist Atlas",
    template: "%s | The Gecko Field Guide",
  },
  description:
    "A living naturalist's atlas and empirical data-journalism engine for Solana's long tail: live Paper Canopy liquidity census, narrative biome migration, corporate SOL treasuries, and deterministic copperplate specimen plates powered by CoinGecko, GeckoTerminal, Helius, and Jupiter.",
  keywords: [
    "Solana analytics",
    "CoinGecko API",
    "GeckoTerminal",
    "Solana long tail",
    "crypto data journalism",
    "corporate SOL treasuries",
    "tokenized stocks RWA",
    "Solana wallet terrarium",
  ],
  authors: [{ name: "The Gecko Field Guide" }],
  openGraph: {
    type: "website",
    locale: "en_US",
    url: appUrl,
    siteName: "The Gecko Field Guide",
    title: "The Gecko Field Guide | A Living Naturalist's Atlas of Solana's Long Tail",
    description:
      "Empirical census of Solana pool liquidity, Paper Canopy valuations, narrative biomes, public SOL treasuries, and live specimen anatomy powered by CoinGecko.",
  },
  twitter: {
    card: "summary_large_image",
    title: "The Gecko Field Guide | Solana Long-Tail Naturalist Atlas",
    description:
      "Live empirical dispatches on Solana pool depth, corporate SOL treasuries, RWA spreads, and generative copperplate token specimens powered by CoinGecko.",
  },
};

export const viewport: Viewport = {
  themeColor: "#F7F3E8",
  colorScheme: "light",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${cormorant.variable} ${sourceSans.variable} ${jetbrainsMono.variable} h-full`}
    >
      <body className="min-h-full flex flex-col bg-[#F7F3E8] text-[#132A1E] font-body antialiased">
        <div className="archival-grain" aria-hidden="true" />
        {children}
      </body>
    </html>
  );
}
