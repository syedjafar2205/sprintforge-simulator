"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ArrowRight,
  Check,
  Copy,
  GripHorizontal,
  HelpCircle,
  Maximize2,
  MessageCircleQuestion,
  Minimize2,
  RotateCcw,
  Send,
  Sparkles,
  X,
} from "lucide-react";
import {
  answerHelpQuestion,
  getQuickHelpChipsForPath,
  type HelpReply,
  type HelpUserContext,
} from "../../domain/help-agent";

interface ChatTurn {
  id: string;
  question?: string;
  reply: HelpReply;
}

interface FloatingPos {
  right: number;
  bottom: number;
}

const DEFAULT_POS: FloatingPos = { right: 16, bottom: 16 };

export function RoleLoopGuideAgent({
  userContext,
  onOpenSupport,
  onOpenPricing,
}: {
  userContext?: HelpUserContext;
  onOpenSupport: () => void;
  onOpenPricing: () => void;
}) {
  const pathname = usePathname() || "/";
  const [open, setOpen] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [pos, setPos] = useState<FloatingPos>(DEFAULT_POS);
  const [query, setQuery] = useState("");
  const [thinking, setThinking] = useState(false);
  const [turns, setTurns] = useState<ChatTurn[]>(() => [
    {
      id: "welcome",
      reply: answerHelpQuestion("hi", pathname, userContext),
    },
  ]);

  const dragRef = useRef<{
    active: boolean;
    moved: boolean;
    startX: number;
    startY: number;
    origRight: number;
    origBottom: number;
  } | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  const quickChips = useMemo(() => getQuickHelpChipsForPath(pathname), [pathname]);

  useEffect(() => {
    try {
      const saved = localStorage.getItem("roleloop_guide_pos");
      if (saved) {
        const parsed = JSON.parse(saved) as Partial<FloatingPos>;
        if (
          typeof parsed.right === "number" &&
          typeof parsed.bottom === "number" &&
          Number.isFinite(parsed.right) &&
          Number.isFinite(parsed.bottom)
        ) {
          const maxRight = Math.max(12, window.innerWidth - 160);
          const maxBottom = Math.max(12, window.innerHeight - 64);
          setPos({
            right: Math.min(Math.max(12, parsed.right), maxRight),
            bottom: Math.min(Math.max(12, parsed.bottom), maxBottom),
          });
        }
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  useEffect(() => {
    if (!open) return;
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onEsc);
    return () => window.removeEventListener("keydown", onEsc);
  }, [open]);

  useEffect(() => {
    if (open && scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [turns, thinking, open]);

  function clampPosition(right: number, bottom: number): FloatingPos {
    if (typeof window === "undefined") return DEFAULT_POS;
    const maxRight = Math.max(12, window.innerWidth - 150);
    const maxBottom = Math.max(12, window.innerHeight - 64);
    return {
      right: Math.round(Math.min(Math.max(12, right), maxRight)),
      bottom: Math.round(Math.min(Math.max(12, bottom), maxBottom)),
    };
  }

  function handlePointerDown(e: React.PointerEvent<HTMLButtonElement>) {
    dragRef.current = {
      active: true,
      moved: false,
      startX: e.clientX,
      startY: e.clientY,
      origRight: pos.right,
      origBottom: pos.bottom,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  }

  function handlePointerMove(e: React.PointerEvent<HTMLButtonElement>) {
    const state = dragRef.current;
    if (!state || !state.active) return;
    const dx = e.clientX - state.startX;
    const dy = e.clientY - state.startY;
    if (Math.abs(dx) > 5 || Math.abs(dy) > 5) {
      state.moved = true;
    }
    if (state.moved) {
      setPos(clampPosition(state.origRight - dx, state.origBottom - dy));
    }
  }

  function handlePointerUp(e: React.PointerEvent<HTMLButtonElement>) {
    const state = dragRef.current;
    if (!state) return;
    dragRef.current = null;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    if (state.moved) {
      try {
        localStorage.setItem("roleloop_guide_pos", JSON.stringify(pos));
      } catch {
        // ignore storage errors
      }
    } else {
      setOpen((v) => !v);
    }
  }

  async function askQuestion(text: string) {
    const clean = text.trim();
    if (!clean || thinking) return;
    const turnId = `${Date.now()}-${turns.length}`;
    const instantLocal = answerHelpQuestion(clean, pathname, userContext);

    setQuery("");
    setThinking(true);
    try {
      const res = await fetch("/api/help-agent", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: clean,
          pathname,
          context: userContext,
          history: turns
            .filter((t) => t.question)
            .slice(-2)
            .map((t) => ({ question: t.question, title: t.reply.title })),
        }),
      });
      if (res.ok) {
        const json = (await res.json()) as { reply?: HelpReply };
        if (json.reply) {
          setTurns((prev) => [
            ...prev.slice(-8),
            { id: turnId, question: clean, reply: json.reply! },
          ]);
          return;
        }
      }
    } catch {
      // Offline / fallback uses local smart engine cleanly
    } finally {
      setThinking(false);
    }

    setTurns((prev) => [
      ...prev.slice(-8),
      { id: turnId, question: clean, reply: instantLocal },
    ]);
  }

  return (
    <div
      className="fixed z-[85] print:hidden select-none"
      style={{ right: `${pos.right}px`, bottom: `${pos.bottom}px` }}
    >
      {open && (
        <div
          role="dialog"
          aria-modal="false"
          aria-label="RoleLoop Help Assistant"
          className={`fixed bottom-[72px] right-3 sm:right-4 flex flex-col rounded-[var(--r-lg)] border-2 border-[var(--ink)] bg-[var(--surface)] text-[var(--ink)] shadow-[var(--sh-xl)] overflow-hidden transition-[width,height] duration-150 ${
            expanded
              ? "w-[min(560px,calc(100vw-24px))] h-[min(78dvh,640px)]"
              : "w-[min(390px,calc(100vw-24px))] max-h-[74dvh]"
          }`}
        >
          <div className="flex items-center justify-between gap-2 border-b-2 border-[var(--ink)] bg-[var(--yellow)] px-3.5 py-2.5 text-[#111]">
            <div className="flex items-center gap-2 min-w-0">
              <Sparkles className="h-4 w-4 shrink-0" />
              <div className="min-w-0">
                <p className="text-xs font-black leading-tight truncate flex items-center gap-1.5">
                  <span>RoleLoop AI Copilot</span>
                  <span className="rounded bg-white/80 border border-[#111] px-1 py-0.5 text-[9px] font-mono uppercase">
                    Free
                  </span>
                </p>
                <p className="text-[10px] font-bold opacity-80 truncate">
                  Instant guidance &amp; step-by-step navigation
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() =>
                  setTurns([
                    {
                      id: `welcome-${Date.now()}`,
                      reply: answerHelpQuestion("hi", pathname, userContext),
                    },
                  ])
                }
                aria-label="Reset conversation"
                title="New chat"
                className="inline-flex h-7 w-7 items-center justify-center rounded-[var(--r-sm)] border border-[#111] bg-white text-[#111] cursor-pointer hover:bg-[#f4f4f0]"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setExpanded((e) => !e)}
                aria-label={expanded ? "Shrink Help Guide" : "Expand Help Guide"}
                title={expanded ? "Compact view" : "Expand popup"}
                className="hidden sm:inline-flex h-7 w-7 items-center justify-center rounded-[var(--r-sm)] border border-[#111] bg-white text-[#111] cursor-pointer hover:bg-[#f4f4f0]"
              >
                {expanded ? (
                  <Minimize2 className="h-3.5 w-3.5" />
                ) : (
                  <Maximize2 className="h-3.5 w-3.5" />
                )}
              </button>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close Help Guide"
                className="inline-flex h-7 w-7 items-center justify-center rounded-[var(--r-sm)] border border-[#111] bg-white text-[#111] cursor-pointer hover:bg-[#f4f4f0]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {/* Context-aware 1-tap quick questions */}
          <div className="border-b border-[var(--line-soft)] bg-[var(--paper-2)] px-3 py-2 flex flex-wrap gap-1.5">
            {quickChips.map((chip) => (
              <button
                key={chip.label}
                type="button"
                disabled={thinking}
                onClick={() => void askQuestion(chip.query)}
                className="rounded-full border border-[var(--ink)] bg-[var(--surface)] hover:bg-[var(--yellow)] hover:text-[#111] px-2.5 py-1 text-[10.5px] font-bold text-[var(--ink)] transition-colors cursor-pointer disabled:opacity-60"
              >
                {chip.label}
              </button>
            ))}
          </div>

          {/* Conversation History */}
          <div
            ref={scrollRef}
            className="flex-1 overflow-y-auto overscroll-contain p-3 space-y-3 select-text"
          >
            {turns.map((turn) => (
              <div key={turn.id} className="space-y-2">
                {turn.question && (
                  <div className="flex justify-end">
                    <span className="max-w-[85%] rounded-[var(--r)] border border-[var(--ink)] bg-[var(--paper-2)] px-2.5 py-1.5 text-xs font-bold text-[var(--ink)]">
                      {turn.question}
                    </span>
                  </div>
                )}

                <div className="rounded-[var(--r)] border-2 border-[var(--ink)] bg-[var(--canvas)] p-3 space-y-2 shadow-[var(--sh-sm)]">
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-xs font-extrabold text-[var(--ink)]">
                      {turn.reply.title}
                    </p>
                    <button
                      type="button"
                      aria-label="Copy answer"
                      onClick={() => {
                        const fullText = `${turn.reply.title}\n${turn.reply.steps.join("\n")}`;
                        navigator.clipboard?.writeText(fullText).catch(() => {});
                        setCopiedId(turn.id);
                        window.setTimeout(() => setCopiedId(null), 1500);
                      }}
                      className="shrink-0 rounded p-1 text-[var(--ink-3)] hover:bg-[var(--paper-2)] hover:text-[var(--ink)] cursor-pointer"
                    >
                      {copiedId === turn.id ? (
                        <Check className="h-3 w-3 text-emerald-600" />
                      ) : (
                        <Copy className="h-3 w-3" />
                      )}
                    </button>
                  </div>
                  <ul className="space-y-1 text-[11.5px] font-medium text-[var(--ink-2)] leading-relaxed">
                    {turn.reply.steps.map((st) => (
                      <li key={st}>{st}</li>
                    ))}
                  </ul>
                  {turn.reply.actions && turn.reply.actions.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {turn.reply.actions.map((act) =>
                        act.href ? (
                          <Link
                            key={act.label}
                            href={act.href}
                            prefetch={false}
                            onClick={() => setOpen(false)}
                            className="inline-flex items-center gap-1 rounded-[var(--r-sm)] border border-[var(--ink)] bg-[var(--yellow)] px-2 py-1 text-[10.5px] font-extrabold text-[#111] no-underline hover:opacity-90"
                          >
                            <span>{act.label}</span>
                            <ArrowRight className="h-3 w-3 shrink-0" />
                          </Link>
                        ) : (
                          <button
                            key={act.label}
                            type="button"
                            onClick={() => {
                              if (act.suggestQuery) {
                                void askQuestion(act.suggestQuery);
                                return;
                              }
                              setOpen(false);
                              if (act.action === "open_support") onOpenSupport();
                              else if (act.action === "open_pricing") onOpenPricing();
                            }}
                            className="inline-flex items-center gap-1 rounded-[var(--r-sm)] border border-[var(--ink)] bg-[var(--paper-2)] px-2 py-1 text-[10.5px] font-extrabold text-[var(--ink)] cursor-pointer hover:bg-[var(--yellow)] hover:text-[#111]"
                          >
                            {act.label}
                          </button>
                        )
                      )}
                    </div>
                  )}
                </div>
              </div>
            ))}

            {thinking && (
              <div className="rounded-[var(--r)] border border-[var(--line-mid)] bg-[var(--paper-2)] px-3 py-2 text-xs font-bold text-[var(--ink-2)] animate-pulse">
                Thinking...
              </div>
            )}
          </div>

          {/* Ask Form */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void askQuestion(query);
            }}
            className="border-t-2 border-[var(--ink)] bg-[var(--paper-2)] p-2.5 flex items-center gap-1.5"
          >
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Ask anything (e.g. hi, SQL, Day 1, Pro...)"
              aria-label="Ask RoleLoop Help Guide"
              className="flex-1 min-w-0 h-9 rounded-[var(--r-sm)] border-2 border-[var(--ink)] bg-[var(--surface)] px-2.5 text-xs font-semibold text-[var(--ink)] placeholder:text-[var(--ink-3)] focus:outline-none"
            />
            <button
              type="submit"
              disabled={thinking}
              aria-label="Send question"
              className="btn btn-primary press !h-9 !px-3 text-xs shrink-0 disabled:opacity-60"
            >
              <Send className="h-3.5 w-3.5" />
            </button>
          </form>
        </div>
      )}

      {/* Draggable / Movable Floating Help Trigger */}
      <button
        type="button"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        aria-expanded={open}
        aria-label="Ask RoleLoop Help Guide (drag to move)"
        title="Ask any RoleLoop question or drag to move"
        className="press touch-none inline-flex items-center gap-1.5 rounded-full border-2 border-[var(--ink)] bg-[var(--yellow)] text-[#111] px-3 sm:px-3.5 h-10 sm:h-11 text-xs font-black shadow-[var(--sh-lg)] cursor-grab active:cursor-grabbing"
      >
        <GripHorizontal className="h-3.5 w-3.5 opacity-60 shrink-0 hidden sm:inline" />
        {open ? (
          <HelpCircle className="h-4 w-4 shrink-0" />
        ) : (
          <MessageCircleQuestion className="h-4 w-4 shrink-0" />
        )}
        <span>Ask Help</span>
      </button>
    </div>
  );
}
