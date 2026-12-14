"use client";

import React, { useEffect, useId, useState, useSyncExternalStore } from "react";
import { Check, Code2, Copy, ExternalLink, X } from "lucide-react";

export interface EmbedCodeModalProps {
  open: boolean;
  onClose: () => void;
  path: string;
  title: string;
  defaultHeight?: number;
}

type WidthPreset = "standard" | "compact" | "full";

const WIDTH_PRESETS: {
  id: WidthPreset;
  label: string;
  style: string;
  previewMaxW: string;
}[] = [
  {
    id: "standard",
    label: "Substack Standard (680px)",
    style: "max-width:680px;border:0;",
    previewMaxW: "680px",
  },
  {
    id: "compact",
    label: "Compact (560px)",
    style: "max-width:560px;border:0;",
    previewMaxW: "560px",
  },
  {
    id: "full",
    label: "Responsive (100%)",
    style: "width:100%;border:0;",
    previewMaxW: "100%",
  },
];

const FALLBACK_ORIGIN = "https://gecko-field-guide.vercel.app";

const subscribeNoop = () => () => {};
const getClientOrigin = () =>
  typeof window !== "undefined" && window.location.origin
    ? window.location.origin
    : FALLBACK_ORIGIN;
const getServerOrigin = () => FALLBACK_ORIGIN;

export function EmbedCodeModal({
  open,
  onClose,
  path,
  title,
  defaultHeight = 460,
}: EmbedCodeModalProps) {
  const titleId = useId();
  const origin = useSyncExternalStore(
    subscribeNoop,
    getClientOrigin,
    getServerOrigin
  );
  const [widthPreset, setWidthPreset] = useState<WidthPreset>("standard");
  const [heightOverride, setHeightOverride] = useState<{
    key: string;
    value: number;
  } | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);

  const overrideKey = `${path}:${defaultHeight}`;
  const heightPx =
    heightOverride?.key === overrideKey ? heightOverride.value : defaultHeight;

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", handleKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", handleKey);
    };
  }, [open, onClose]);

  if (!open) return null;

  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  const fullUrl = `${origin}${normalizedPath}`;
  const preset =
    WIDTH_PRESETS.find((p) => p.id === widthPreset) ?? WIDTH_PRESETS[0];
  const safeTitle = title.trim().replace(/"/g, "'");
  const iframeTitle = /^the gecko field guide\b/i.test(safeTitle)
    ? safeTitle
    : `The Gecko Field Guide: ${safeTitle}`;
  const iframeSnippet = `<iframe src="${fullUrl}" width="100%" height="${heightPx}" style="${preset.style}" loading="lazy" title="${iframeTitle}"></iframe>`;

  const copyText = async (text: string, kind: "code" | "url") => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      document.body.removeChild(ta);
    }
    if (kind === "code") {
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 2000);
    } else {
      setCopiedUrl(true);
      setTimeout(() => setCopiedUrl(false), 2000);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#132A1E]/45 backdrop-blur-[2px] p-0 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="relative z-60 w-full h-full sm:h-auto sm:max-h-[90dvh] max-w-[780px] bg-[#FDFBF5] border border-[#132A1E] shadow-[0_20px_60px_rgba(19,42,30,0.22)] flex flex-col text-[#132A1E]"
      >
        {/* Modal Header */}
        <div className="px-5 py-4 border-b border-[#C7BEA8] bg-[#F7F3E8] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <Code2
              className="w-4 h-4 text-[#1B6B4A] shrink-0"
              strokeWidth={1.6}
            />
            <div className="min-w-0">
              <div className="font-mono text-[10.5px] uppercase tracking-[0.12em] text-[#4E6155]">
                WRITER EMBED CODE | SUBSTACK, GHOST &amp; NOTION
              </div>
              <h2
                id={titleId}
                className="font-display text-[22px] font-semibold leading-tight text-[#132A1E] truncate"
              >
                {title}
              </h2>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close embed modal"
            className="p-1.5 rounded-[2px] border border-[#6B786D] bg-[#FDFBF5] text-[#132A1E] hover:border-[#1B6B4A] hover:text-[#1B6B4A] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B6B4A]"
          >
            <X className="w-4 h-4" strokeWidth={1.6} />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="p-5 overflow-y-auto space-y-5">
          {/* Width Preset & Height Controls */}
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <span className="block font-mono text-[10.5px] uppercase tracking-[0.1em] text-[#4E6155] mb-1.5">
                Layout Width Preset
              </span>
              <div
                className="inline-flex flex-wrap items-center rounded-[2px] border border-[#6B786D] bg-[#F7F3E8] p-0.5"
                role="radiogroup"
                aria-label="Embed width preset"
              >
                {WIDTH_PRESETS.map((opt) => {
                  const active = widthPreset === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() => setWidthPreset(opt.id)}
                      className={`px-2.5 py-1 rounded-[2px] text-[12px] font-medium whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B6B4A] ${
                        active
                          ? "bg-[#1B6B4A] text-[#FDFBF5]"
                          : "text-[#3A5044] hover:text-[#132A1E]"
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label
                htmlFor="embed-height-input"
                className="block font-mono text-[10.5px] uppercase tracking-[0.1em] text-[#4E6155] mb-1.5"
              >
                Iframe Height (px)
              </label>
              <input
                id="embed-height-input"
                type="number"
                min={280}
                max={960}
                step={10}
                value={heightPx}
                onChange={(e) => {
                  const parsed = Number(e.target.value);
                  if (Number.isFinite(parsed)) {
                    setHeightOverride({
                      key: overrideKey,
                      value: Math.max(280, Math.min(960, parsed)),
                    });
                  }
                }}
                className="w-24 px-2.5 py-1 rounded-[2px] border border-[#6B786D] bg-[#FDFBF5] font-mono text-[12.5px] text-[#132A1E] tabular-nums focus:border-[#1B6B4A] focus:outline-none"
              />
            </div>
          </div>

          {/* Direct Standalone Embed URL */}
          <div>
            <div className="flex items-center justify-between mb-1">
              <label
                htmlFor="embed-direct-url"
                className="font-mono text-[10.5px] uppercase tracking-[0.1em] text-[#4E6155]"
              >
                Direct Embed URL
              </label>
              <button
                type="button"
                onClick={() => copyText(fullUrl, "url")}
                className="inline-flex items-center gap-1 font-mono text-[11px] font-medium text-[#1B6B4A] hover:underline"
              >
                {copiedUrl ? (
                  <>
                    <Check className="w-3.5 h-3.5" strokeWidth={1.6} />
                    Copied URL
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" strokeWidth={1.6} />
                    Copy URL
                  </>
                )}
              </button>
            </div>
            <input
              id="embed-direct-url"
              type="text"
              readOnly
              value={fullUrl}
              onFocus={(e) => e.currentTarget.select()}
              className="w-full px-3 py-2 rounded-[2px] border border-[#6B786D] bg-[#F7F3E8] font-mono text-[12px] text-[#132A1E] focus:border-[#1B6B4A] focus:outline-none"
            />
          </div>

          {/* Copyable HTML Iframe Snippet */}
          <div>
            <label
              htmlFor="embed-iframe-snippet"
              className="block font-mono text-[10.5px] uppercase tracking-[0.1em] text-[#4E6155] mb-1"
            >
              HTML Iframe Snippet
            </label>
            <textarea
              id="embed-iframe-snippet"
              readOnly
              rows={3}
              value={iframeSnippet}
              onFocus={(e) => e.currentTarget.select()}
              className="w-full p-3 rounded-[2px] border border-[#6B786D] bg-[#EDE7D6] font-mono text-[12px] leading-relaxed text-[#132A1E] resize-none focus:border-[#1B6B4A] focus:outline-none"
            />

            <div className="mt-3 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => copyText(iframeSnippet, "code")}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-[2px] bg-[#1B6B4A] hover:bg-[#145339] text-[#FDFBF5] text-[13px] font-semibold whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B6B4A]"
              >
                {copiedCode ? (
                  <>
                    <Check className="w-4 h-4" strokeWidth={1.6} />
                    Copied Embed Code
                  </>
                ) : (
                  <>
                    <Copy className="w-4 h-4" strokeWidth={1.6} />
                    Copy Embed Code
                  </>
                )}
              </button>

              <a
                href={normalizedPath}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[2px] border border-[#6B786D] bg-[#FDFBF5] hover:border-[#1B6B4A] hover:text-[#1B6B4A] text-[13px] font-medium text-[#132A1E] whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B6B4A]"
              >
                Open Standalone Embed
                <ExternalLink className="w-3.5 h-3.5" strokeWidth={1.6} />
              </a>
            </div>
          </div>

          {/* Live Frameless Preview */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <span className="font-mono text-[10.5px] uppercase tracking-[0.1em] text-[#4E6155]">
                Live Embed Preview
              </span>
              <span className="font-mono text-[10.5px] text-[#4E6155]">
                CSP: frame-ancestors *
              </span>
            </div>
            <div className="border border-[#C7BEA8] bg-[#F7F3E8] p-2.5 flex justify-center">
              <iframe
                src={normalizedPath}
                title={`Preview of ${title}`}
                className="w-full border border-[#DDD5C3] bg-[#FDFBF5]"
                style={{
                  maxWidth: preset.previewMaxW,
                  height: `${Math.min(heightPx, 360)}px`,
                }}
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
