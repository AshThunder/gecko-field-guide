"use client";

import { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  Check,
  Compass,
  Copy,
  FileText,
  MessageSquare,
  RefreshCw,
  Send,
  Share2,
  X,
} from "lucide-react";
import type { FieldDispatchDraft } from "@/lib/types";

export interface FieldDispatchDrawerProps {
  open: boolean;
  onClose: () => void;
}

type DrawerTab = "x-thread" | "substack" | "naturalist";

interface NaturalistCitation {
  label: string;
  value: string;
  endpoint: string;
}

interface NaturalistExchange {
  id: string;
  question: string;
  answer: string;
  citations: NaturalistCitation[];
  usedMcp: boolean;
}

const SUGGESTED_QUESTIONS = [
  "Which SOL public treasury trades at the deepest discount to mNAV?",
  "Compare live Gold and Nvidia tokenized spreads right now.",
  "Which Solana narrative biome has the highest 24h volume velocity?",
] as const;

export function FieldDispatchDrawer({
  open,
  onClose,
}: FieldDispatchDrawerProps) {
  const [activeTab, setActiveTab] = useState<DrawerTab>("x-thread");
  const [draft, setDraft] = useState<FieldDispatchDraft | null>(null);
  const [markdownText, setMarkdownText] = useState("");
  const [loadingDraft, setLoadingDraft] = useState(false);
  const [draftError, setDraftError] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Ask the Field Naturalist state
  const [question, setQuestion] = useState("");
  const [asking, setAsking] = useState(false);
  const [askError, setAskError] = useState<string | null>(null);
  const [exchanges, setExchanges] = useState<NaturalistExchange[]>([]);

  const fetchDispatch = useCallback(async () => {
    setLoadingDraft(true);
    setDraftError(null);
    try {
      const res = await fetch("/api/atlas/dispatch");
      if (!res.ok) {
        throw new Error(`Could not generate live field dispatch (${res.status}).`);
      }
      const data = (await res.json()) as FieldDispatchDraft;
      setDraft(data);
      setMarkdownText(data.substackMarkdown);
    } catch (err) {
      setDraftError(
        err instanceof Error
          ? err.message
          : "Unable to load today's field dispatch."
      );
    } finally {
      setLoadingDraft(false);
    }
  }, []);

  useEffect(() => {
    if (!open || draft) return;

    let cancelled = false;
    const controller = new AbortController();

    async function loadInitialDispatch() {
      try {
        const res = await fetch("/api/atlas/dispatch", {
          signal: controller.signal,
        });
        if (!res.ok) {
          throw new Error(
            `Could not generate live field dispatch (${res.status}).`
          );
        }
        const data = (await res.json()) as FieldDispatchDraft;
        if (cancelled) return;
        setDraft(data);
        setMarkdownText(data.substackMarkdown);
        setDraftError(null);
      } catch (err) {
        if (cancelled || (err instanceof Error && err.name === "AbortError")) {
          return;
        }
        setDraftError(
          err instanceof Error
            ? err.message
            : "Unable to load today's field dispatch."
        );
      } finally {
        if (!cancelled) {
          setLoadingDraft(false);
        }
      }
    }

    void loadInitialDispatch();

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [open, draft]);

  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open, onClose]);

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      window.setTimeout(() => {
        setCopiedId((current) => (current === id ? null : current));
      }, 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  const submitQuestion = async (rawQuestion: string) => {
    const cleaned = rawQuestion.trim();
    if (!cleaned || asking) return;

    setAsking(true);
    setAskError(null);

    try {
      const res = await fetch("/api/atlas/naturalist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: cleaned }),
      });

      const payload = (await res.json().catch(() => null)) as
        | {
            answer?: string;
            citations?: NaturalistCitation[];
            usedMcp?: boolean;
            error?: string;
          }
        | null;

      if (!res.ok || !payload?.answer) {
        throw new Error(
          payload?.error ||
            `Naturalist query failed (${res.status}). Please try again.`
        );
      }

      setExchanges((prev) => [
        {
          id: `${Date.now()}-${prev.length}`,
          question: cleaned,
          answer: payload.answer!,
          citations: Array.isArray(payload.citations) ? payload.citations : [],
          usedMcp: Boolean(payload.usedMcp),
        },
        ...prev,
      ]);
      setQuestion("");
    } catch (err) {
      setAskError(
        err instanceof Error
          ? err.message
          : "Unable to query the Field Naturalist right now."
      );
    } finally {
      setAsking(false);
    }
  };

  if (!open) return null;

  const isLoadingInitial = open && !draft && !draftError;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-[#132A1E]/40 backdrop-blur-[2px]"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <aside
        role="dialog"
        aria-modal="true"
        aria-label="Field Dispatch Desk"
        className="relative z-60 flex h-[100dvh] w-full max-w-[560px] flex-col border-l border-[#132A1E] bg-[#FDFBF5] shadow-[-12px_0_40px_rgba(19,42,30,0.18)]"
      >
        {/* Drawer Header */}
        <div className="flex items-start justify-between gap-3 border-b border-[#C7BEA8] bg-[#F7F3E8] px-5 py-4">
          <div>
            <p className="font-mono text-[10px] font-semibold tracking-[0.14em] text-[#4E6155] uppercase">
              PUBLISHING &amp; MCP DESK
            </p>
            <h2 className="mt-0.5 font-display text-[25px] font-semibold leading-[1.1] text-[#132A1E]">
              Today&apos;s Field Dispatch
            </h2>
            <p className="mt-1 font-mono text-[11px] text-[#4E6155]">
              {draft?.dateLabel || "Live Solana Long-Tail Edition"}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void fetchDispatch()}
              disabled={loadingDraft}
              title="Refresh live dispatch numbers"
              className="inline-flex h-8 items-center gap-1 rounded-[2px] border border-[#6B786D] bg-[#FDFBF5] px-2.5 font-mono text-[11px] text-[#132A1E] transition-colors hover:border-[#1B6B4A] disabled:opacity-60"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${loadingDraft ? "animate-spin" : ""}`}
                strokeWidth={1.6}
              />
              <span className="hidden sm:inline">Refresh</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Field Dispatch Desk"
              className="inline-flex h-8 w-8 items-center justify-center rounded-[2px] border border-[#6B786D] bg-[#FDFBF5] text-[#132A1E] transition-colors hover:border-[#1B6B4A]"
            >
              <X className="h-4 w-4" strokeWidth={1.6} />
            </button>
          </div>
        </div>

        {/* 3 Crisp Segmented Tabs */}
        <div
          role="tablist"
          aria-label="Field dispatch publishing modes"
          className="grid grid-cols-3 border-b border-[#C7BEA8] bg-[#EDE7D6] p-1.5 gap-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "x-thread"}
            onClick={() => setActiveTab("x-thread")}
            className={[
              "inline-flex items-center justify-center gap-1.5 rounded-[2px] px-2 py-2 text-[12px] font-semibold transition-colors",
              activeTab === "x-thread"
                ? "border border-[#132A1E]/20 bg-[#FDFBF5] text-[#132A1E] shadow-xs"
                : "text-[#3A5044] hover:text-[#132A1E]",
            ].join(" ")}
          >
            <Share2 className="h-3.5 w-3.5 shrink-0" strokeWidth={1.6} />
            <span className="truncate">X Thread (4)</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "substack"}
            onClick={() => setActiveTab("substack")}
            className={[
              "inline-flex items-center justify-center gap-1.5 rounded-[2px] px-2 py-2 text-[12px] font-semibold transition-colors",
              activeTab === "substack"
                ? "border border-[#132A1E]/20 bg-[#FDFBF5] text-[#132A1E] shadow-xs"
                : "text-[#3A5044] hover:text-[#132A1E]",
            ].join(" ")}
          >
            <FileText className="h-3.5 w-3.5 shrink-0" strokeWidth={1.6} />
            <span className="truncate">Substack Edition</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "naturalist"}
            onClick={() => setActiveTab("naturalist")}
            className={[
              "inline-flex items-center justify-center gap-1.5 rounded-[2px] px-2 py-2 text-[12px] font-semibold transition-colors",
              activeTab === "naturalist"
                ? "border border-[#132A1E]/20 bg-[#FDFBF5] text-[#132A1E] shadow-xs"
                : "text-[#3A5044] hover:text-[#132A1E]",
            ].join(" ")}
          >
            <MessageSquare className="h-3.5 w-3.5 shrink-0" strokeWidth={1.6} />
            <span className="truncate">Ask Naturalist</span>
          </button>
        </div>

        {/* Tab Panel Body */}
        <div className="flex-1 overflow-y-auto p-5">
          {/* Tab 1: X Thread (4 Posts) */}
          {activeTab === "x-thread" ? (
            <div className="space-y-4">
              {(loadingDraft || isLoadingInitial) && !draft ? (
                <div className="space-y-3">
                  <div className="archival-skeleton h-10 w-full border border-[#C7BEA8]" />
                  <div className="archival-skeleton h-28 w-full border border-[#C7BEA8]" />
                  <div className="archival-skeleton h-28 w-full border border-[#C7BEA8]" />
                  <div className="archival-skeleton h-28 w-full border border-[#C7BEA8]" />
                </div>
              ) : draftError ? (
                <div className="border border-[#B83227]/60 bg-[#F7E4E1] p-4 text-[13px] text-[#132A1E]">
                  <p>{draftError}</p>
                  <button
                    type="button"
                    onClick={() => void fetchDispatch()}
                    className="mt-2.5 rounded-[2px] bg-[#1B6B4A] px-3 py-1.5 text-[12px] font-semibold text-[#FDFBF5]"
                  >
                    Retry Dispatch
                  </button>
                </div>
              ) : draft ? (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-[13px] text-[#3A5044]">
                      Deterministic 4-post thread generated directly from live
                      CoinGecko census numbers.
                    </p>
                    <button
                      type="button"
                      onClick={() =>
                        void handleCopy(
                          "full-thread",
                          draft.xThread.join("\n\n---\n\n")
                        )
                      }
                      className="inline-flex shrink-0 items-center gap-1.5 rounded-[2px] bg-[#1B6B4A] px-3 py-1.5 text-[12px] font-semibold text-[#FDFBF5] whitespace-nowrap transition-colors hover:bg-[#145339]"
                    >
                      {copiedId === "full-thread" ? (
                        <Check className="h-3.5 w-3.5" strokeWidth={1.6} />
                      ) : (
                        <Copy className="h-3.5 w-3.5" strokeWidth={1.6} />
                      )}
                      <span>
                        {copiedId === "full-thread"
                          ? "Thread Copied"
                          : "Copy Full Thread"}
                      </span>
                    </button>
                  </div>

                  <div className="space-y-3">
                    {draft.xThread.map((post, idx) => {
                      const overLimit = post.length > 280;
                      const key = `post-${idx}`;
                      return (
                        <article
                          key={key}
                          className="border border-[#C7BEA8] bg-[#F7F3E8]/65 p-3.5"
                        >
                          <div className="mb-2 flex items-center justify-between gap-2 border-b border-[#DDD5C3] pb-2">
                            <span className="font-mono text-[11px] font-semibold text-[#132A1E]">
                              POST {idx + 1} OF {draft.xThread.length}
                            </span>
                            <div className="flex items-center gap-2">
                              <span
                                className={`font-mono text-[11px] tabular-nums ${
                                  overLimit
                                    ? "font-semibold text-[#B83227]"
                                    : "text-[#4E6155]"
                                }`}
                              >
                                {post.length} / 280
                              </span>
                              <button
                                type="button"
                                onClick={() => void handleCopy(key, post)}
                                className="inline-flex items-center gap-1 rounded-[2px] border border-[#6B786D] bg-[#FDFBF5] px-2 py-0.5 font-mono text-[11px] text-[#132A1E] hover:border-[#1B6B4A]"
                              >
                                {copiedId === key ? (
                                  <Check
                                    className="h-3 w-3 text-[#1B6B4A]"
                                    strokeWidth={1.6}
                                  />
                                ) : (
                                  <Copy className="h-3 w-3" strokeWidth={1.6} />
                                )}
                                <span>
                                  {copiedId === key ? "Copied" : "Copy"}
                                </span>
                              </button>
                            </div>
                          </div>
                          <p className="whitespace-pre-line text-[13.5px] leading-[1.55] text-[#132A1E] tabular-nums">
                            {post}
                          </p>
                        </article>
                      );
                    })}
                  </div>

                  {/* Cited CoinGecko Endpoints Receipt */}
                  {draft.citedEndpoints.length > 0 ? (
                    <div className="border border-[#C7BEA8] bg-[#EDE7D6]/60 p-3.5">
                      <p className="font-mono text-[10px] font-semibold tracking-[0.12em] text-[#4E6155] uppercase">
                        Cited Live CoinGecko Endpoints
                      </p>
                      <ul className="mt-2 space-y-1 font-mono text-[11px] text-[#2E5D66]">
                        {draft.citedEndpoints.map((ep) => (
                          <li key={ep} className="truncate">
                            {ep}
                          </li>
                        ))}
                      </ul>
                    </div>
                  ) : null}
                </>
              ) : null}
            </div>
          ) : null}

          {/* Tab 2: Substack Edition (Markdown) */}
          {activeTab === "substack" ? (
            <div className="space-y-4">
              {(loadingDraft || isLoadingInitial) && !draft ? (
                <div className="archival-skeleton h-[380px] w-full border border-[#C7BEA8]" />
              ) : draftError ? (
                <div className="border border-[#B83227]/60 bg-[#F7E4E1] p-4 text-[13px] text-[#132A1E]">
                  {draftError}
                </div>
              ) : (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-[13px] text-[#3A5044]">
                      Ready-to-publish Markdown briefing with live metrics and
                      writer embed links.
                    </p>
                    <button
                      type="button"
                      onClick={() =>
                        void handleCopy("substack-md", markdownText)
                      }
                      className="inline-flex shrink-0 items-center gap-1.5 rounded-[2px] bg-[#1B6B4A] px-3 py-1.5 text-[12px] font-semibold text-[#FDFBF5] whitespace-nowrap transition-colors hover:bg-[#145339]"
                    >
                      {copiedId === "substack-md" ? (
                        <Check className="h-3.5 w-3.5" strokeWidth={1.6} />
                      ) : (
                        <Copy className="h-3.5 w-3.5" strokeWidth={1.6} />
                      )}
                      <span>
                        {copiedId === "substack-md"
                          ? "Markdown Copied"
                          : "Copy Markdown"}
                      </span>
                    </button>
                  </div>

                  <div>
                    <label
                      htmlFor="substack-markdown-editor"
                      className="sr-only"
                    >
                      Substack Edition Markdown
                    </label>
                    <textarea
                      id="substack-markdown-editor"
                      value={markdownText}
                      onChange={(e) => setMarkdownText(e.target.value)}
                      rows={18}
                      spellCheck={false}
                      className="w-full rounded-[2px] border border-[#6B786D] bg-[#F7F3E8] p-3.5 font-mono text-[12px] leading-[1.6] text-[#132A1E] focus:border-[#1B6B4A] focus:ring-2 focus:ring-[#1B6B4A]/20 focus:outline-none"
                    />
                  </div>

                  {draft?.citedEndpoints && draft.citedEndpoints.length > 0 ? (
                    <div className="border border-[#C7BEA8] bg-[#EDE7D6]/60 p-3.5">
                      <p className="font-mono text-[10px] font-semibold tracking-[0.12em] text-[#4E6155] uppercase">
                        Source Endpoints Referenced
                      </p>
                      <ul className="mt-1.5 space-y-1 font-mono text-[11px] text-[#2E5D66]">
                        {draft.citedEndpoints.map((ep) => (
                          <li key={ep} className="truncate">
                            {ep}
                          </li>
                        ))}
                      </ul>
                    </div>
                  ) : null}
                </>
              )}
            </div>
          ) : null}

          {/* Tab 3: Ask the Field Naturalist (Live Grounded + MCP) */}
          {activeTab === "naturalist" ? (
            <div className="space-y-4">
              <div className="border border-[#1B6B4A]/35 bg-[#E4EFE8]/70 p-3.5">
                <div className="flex items-center gap-2">
                  <Compass
                    className="h-4 w-4 shrink-0 text-[#1B6B4A]"
                    strokeWidth={1.6}
                  />
                  <span className="font-mono text-[11px] font-semibold text-[#145339] uppercase">
                    Grounded Field Naturalist (CoinGecko API + Remote MCP)
                  </span>
                </div>
                <p className="mt-1 text-[12.5px] leading-[1.5] text-[#3A5044]">
                  Ask any empirical question about Solana&apos;s Paper Canopy,
                  narrative biomes, RWA spreads, or corporate SOL treasuries.
                  Every answer cites exact live CoinGecko endpoints.
                </p>
              </div>

              {/* Suggested Questions */}
              <div className="space-y-1.5">
                <p className="font-mono text-[10px] font-semibold tracking-[0.1em] text-[#4E6155] uppercase">
                  Suggested Field Queries
                </p>
                <div className="flex flex-col gap-1.5">
                  {SUGGESTED_QUESTIONS.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      disabled={asking}
                      onClick={() => void submitQuestion(prompt)}
                      className="rounded-[2px] border border-[#C7BEA8] bg-[#F7F3E8] px-3 py-2 text-left text-[12.5px] text-[#132A1E] transition-colors hover:border-[#1B6B4A] hover:bg-[#E4EFE8]/50 disabled:opacity-60"
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              </div>

              {/* Query Input Form */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void submitQuestion(question);
                }}
                className="space-y-2 border-t border-[#C7BEA8] pt-3"
              >
                <label
                  htmlFor="naturalist-question-input"
                  className="block text-[12.5px] font-semibold text-[#132A1E]"
                >
                  Ask a custom analytical question
                </label>
                <div className="flex gap-2">
                  <input
                    id="naturalist-question-input"
                    type="text"
                    value={question}
                    onChange={(e) => setQuestion(e.target.value)}
                    placeholder="e.g., What % of trending pools sit in Paper Canopy?"
                    className="min-w-0 flex-1 rounded-[2px] border border-[#6B786D] bg-[#FDFBF5] px-3 py-2 text-[13px] text-[#132A1E] placeholder:text-[#4E6155] focus:border-[#1B6B4A] focus:ring-2 focus:ring-[#1B6B4A]/20 focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={asking || !question.trim()}
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-[2px] bg-[#1B6B4A] px-3.5 py-2 text-[12.5px] font-semibold text-[#FDFBF5] whitespace-nowrap transition-colors hover:bg-[#145339] disabled:opacity-60"
                  >
                    <Send className="h-3.5 w-3.5" strokeWidth={1.6} />
                    <span>{asking ? "Querying..." : "Ask Naturalist"}</span>
                  </button>
                </div>
              </form>

              {askError ? (
                <div className="flex items-start gap-2 border border-[#B83227]/60 bg-[#F7E4E1] p-3 text-[12.5px] text-[#132A1E]">
                  <AlertTriangle
                    className="mt-0.5 h-4 w-4 shrink-0 text-[#B83227]"
                    strokeWidth={1.6}
                  />
                  <span>{askError}</span>
                </div>
              ) : null}

              {/* Loading Skeleton for Answer */}
              {asking ? (
                <div className="space-y-2 border border-[#C7BEA8] bg-[#F7F3E8] p-4">
                  <div className="archival-skeleton h-4 w-1/2" />
                  <div className="archival-skeleton h-16 w-full" />
                  <p className="font-mono text-[10.5px] text-[#4E6155]">
                    Grounding answer against live CoinGecko snapshot &amp; Remote MCP...
                  </p>
                </div>
              ) : null}

              {/* Grounded Q&A Feed */}
              <div className="space-y-4">
                {exchanges.map((item) => (
                  <article
                    key={item.id}
                    className="border border-[#C7BEA8] bg-[#FDFBF5] p-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#DDD5C3] pb-2">
                      <p className="text-[13px] font-semibold text-[#132A1E]">
                        {item.question}
                      </p>
                      <span
                        className={[
                          "shrink-0 rounded-full px-2 py-0.5 font-mono text-[10px] font-semibold uppercase",
                          item.usedMcp
                            ? "border border-[#1B6B4A]/40 bg-[#E4EFE8] text-[#145339]"
                            : "border border-[#2E5D66]/40 bg-[#E3EEF0] text-[#224B54]",
                        ].join(" ")}
                      >
                        {item.usedMcp
                          ? "CoinGecko Remote MCP"
                          : "Live CoinGecko Snapshot"}
                      </span>
                    </div>

                    <p className="mt-3 whitespace-pre-line text-[13.5px] leading-[1.6] text-[#132A1E] tabular-nums">
                      {item.answer}
                    </p>

                    {item.citations.length > 0 ? (
                      <div className="mt-3 border-t border-[#DDD5C3] pt-2.5">
                        <p className="font-mono text-[10px] font-semibold tracking-[0.08em] text-[#4E6155] uppercase">
                          Data Receipt ({item.citations.length} live citations)
                        </p>
                        <ul className="mt-1.5 space-y-1.5">
                          {item.citations.map((cite, idx) => (
                            <li
                              key={`${cite.label}-${idx}`}
                              className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 bg-[#F7F3E8] px-2.5 py-1.5 text-[11.5px]"
                            >
                              <span className="font-medium text-[#132A1E]">
                                {cite.label}:{" "}
                                <strong className="font-mono tabular-nums text-[#1B6B4A]">
                                  {cite.value}
                                </strong>
                              </span>
                              <span className="font-mono text-[10.5px] text-[#2E5D66]">
                                {cite.endpoint}
                              </span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    ) : null}
                  </article>
                ))}
              </div>
            </div>
          ) : null}
        </div>
      </aside>
    </div>
  );
}
