"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ArrowRight,
  Bot,
  Check,
  Code2,
  Copy,
  GripHorizontal,
  History,
  KeyRound,
  Maximize2,
  MessageSquarePlus,
  Minimize2,
  Send,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import {
  AI_KEY_UPDATED_EVENT,
  dispatchOpenAiKeyModal,
  type PersonalAiKeyMetaClient,
} from "./PersonalAiKeyModal";
import {
  generateWithBrowserLlm,
  getBrowserLlmStatus,
  loadBrowserLlm,
  subscribeBrowserLlmStatus,
  unloadBrowserLlm,
  type BrowserLlmStatus,
} from "../../lib/browser-llm";
import { AiSourceBadge, type ClientAiSource } from "./AiSourceBadge";
import {
  answerHelpQuestion,
  getQuickHelpChipsForPath,
  type HelpReply,
  type HelpUserContext,
} from "../../domain/help-agent";
import {
  clampGuideTriggerPos,
  computeGuidePopupPlacement,
  type GuideTriggerPos,
  type GuideViewportSize,
} from "../../domain/guide-positioning";

interface ChatTurn {
  id: string;
  question?: string;
  reply: HelpReply;
  aiSource?: ClientAiSource;
  personalKeyError?: { code: string; message: string } | null;
}

interface ChatThread {
  id: string;
  title: string;
  updatedAt: number;
  turns: ChatTurn[];
}

interface FloatingPos {
  right: number;
  bottom: number;
}

export const HELP_COPILOT_TOGGLE_EVENT = "roleloop:toggle-help-copilot";

const DEFAULT_POS: FloatingPos = { right: 16, bottom: 16 };
const THREADS_STORAGE_KEY = "roleloop_guide_threads_v1";

const AI_STARTER_PROMPTS = [
  { label: "Explain Binary Search + code", query: "Explain Binary Search with code and complexity" },
  { label: "2nd Highest Salary SQL", query: "How to find second highest salary in SQL?" },
  { label: "Explain Project #1 or #2", query: "Explain Project 1 ShopFast Commerce architecture" },
  { label: "How to pass Code Audit?", query: "How do I pass the Code Audit and CI Gate?" },
];

function renderRichText(text: string): React.ReactNode {
  const parts = text.split(/(`[^`]+`|\*\*[^*]+\*\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith("`") && part.endsWith("`") && part.length > 2) {
      return (
        <code
          key={idx}
          className="rounded bg-[var(--paper-2)] border border-[var(--line-mid)] px-1 py-0.5 font-mono text-[10.5px] font-bold text-[var(--ink)]"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      return (
        <strong key={idx} className="font-extrabold text-[var(--ink)]">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

function createWelcomeThread(pathname: string, userContext?: HelpUserContext): ChatThread {
  return {
    id: `thread-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    title: "New Help Chat",
    updatedAt: Date.now(),
    turns: [
      {
        id: "welcome",
        reply: answerHelpQuestion("hi", pathname, userContext),
      },
    ],
  };
}

export function RoleLoopGuideAgent({
  userContext,
  onOpenSupport,
  onOpenPricing,
  hideFloatingTrigger = false,
  hideFloatingOnMobile = false,
}: {
  userContext?: HelpUserContext;
  onOpenSupport: () => void;
  onOpenPricing: () => void;
  hideFloatingTrigger?: boolean;
  hideFloatingOnMobile?: boolean;
}) {
  const pathname = usePathname() || "/";
  const [open, setOpen] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [showThreads, setShowThreads] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [pos, setPos] = useState<FloatingPos>(DEFAULT_POS);
  const [viewport, setViewport] = useState<GuideViewportSize>({ width: 1280, height: 800 });
  const [query, setQuery] = useState("");
  const [thinking, setThinking] = useState(false);
  const [keyMeta, setKeyMeta] = useState<PersonalAiKeyMetaClient>({
    configured: false,
    provider: null,
    maskedHint: null,
    updatedAt: null,
  });
  const [browserLlm, setBrowserLlm] = useState<BrowserLlmStatus>(() => getBrowserLlmStatus());
  const [enginePref, setEnginePref] = useState<"auto" | "browser">("auto");
  const [threads, setThreads] = useState<ChatThread[]>(() => [
    createWelcomeThread(pathname, userContext),
  ]);
  const [activeThreadId, setActiveThreadId] = useState<string>(() => "");

  const latestPosRef = useRef<FloatingPos>(DEFAULT_POS);
  const dragRef = useRef<{
    active: boolean;
    moved: boolean;
    startX: number;
    startY: number;
    origRight: number;
    origBottom: number;
  } | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const prevFocusedRef = useRef<HTMLElement | null>(null);
  const hadOpenedRef = useRef(false);

  const quickChips = useMemo(
    () => getQuickHelpChipsForPath(pathname, userContext?.isPro),
    [pathname, userContext?.isPro]
  );

  const activeThread = useMemo(() => {
    return threads.find((t) => t.id === activeThreadId) ?? threads[0];
  }, [threads, activeThreadId]);

  const turns = activeThread?.turns ?? [];
  const hasLiveAi = turns.some((t) => t.reply.mode === "llm");

  useEffect(() => {
    try {
      const savedThreads = localStorage.getItem(THREADS_STORAGE_KEY);
      if (savedThreads) {
        const parsed = JSON.parse(savedThreads) as ChatThread[];
        if (Array.isArray(parsed) && parsed.length > 0) {
          setThreads(parsed.slice(0, 12));
          setActiveThreadId(parsed[0].id);
        }
      }
    } catch {
      // ignore storage errors
    }
    const syncViewport = () => {
      const nextVp = {
        width: window.innerWidth || 1280,
        height: window.innerHeight || 800,
      };
      setViewport(nextVp);
      setPos((prev) => {
        const clamped = clampGuideTriggerPos(prev.right, prev.bottom, nextVp);
        latestPosRef.current = clamped;
        return clamped;
      });
    };
    syncViewport();

    try {
      const saved = localStorage.getItem("roleloop_guide_pos");
      if (saved) {
        const parsed = JSON.parse(saved) as Partial<GuideTriggerPos>;
        if (
          typeof parsed.right === "number" &&
          typeof parsed.bottom === "number" &&
          Number.isFinite(parsed.right) &&
          Number.isFinite(parsed.bottom)
        ) {
          const clamped = clampGuideTriggerPos(parsed.right, parsed.bottom, {
            width: window.innerWidth || 1280,
            height: window.innerHeight || 800,
          });
          latestPosRef.current = clamped;
          setPos(clamped);
        }
      }
    } catch {
      // ignore storage errors
    }

    window.addEventListener("resize", syncViewport);
    return () => window.removeEventListener("resize", syncViewport);
  }, []);

  useEffect(() => {
    const unsub = subscribeBrowserLlmStatus(setBrowserLlm);
    return unsub;
  }, []);

  useEffect(() => {
    if (!open) return;
    let active = true;
    fetch("/api/ai-key", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: PersonalAiKeyMetaClient | null) => {
        if (active && data) setKeyMeta(data);
      })
      .catch(() => {});
    const onUpdated = (ev: Event) => {
      const custom = ev as CustomEvent<PersonalAiKeyMetaClient>;
      if (custom.detail) setKeyMeta(custom.detail);
    };
    window.addEventListener(AI_KEY_UPDATED_EVENT, onUpdated);
    return () => {
      active = false;
      window.removeEventListener(AI_KEY_UPDATED_EVENT, onUpdated);
    };
  }, [open]);

  useEffect(() => {
    if (!activeThreadId && threads[0]?.id) {
      setActiveThreadId(threads[0].id);
    }
  }, [activeThreadId, threads]);

  useEffect(() => {
    try {
      localStorage.setItem(THREADS_STORAGE_KEY, JSON.stringify(threads.slice(0, 12)));
    } catch {
      // ignore storage errors
    }
  }, [threads]);

  useEffect(() => {
    const onToggle = () => setOpen((prev) => !prev);
    window.addEventListener(HELP_COPILOT_TOGGLE_EVENT, onToggle);
    return () => window.removeEventListener(HELP_COPILOT_TOGGLE_EVENT, onToggle);
  }, []);

  useEffect(() => {
    if (!open) {
      if (hadOpenedRef.current) {
        hadOpenedRef.current = false;
        const prev = prevFocusedRef.current;
        prevFocusedRef.current = null;
        const active = document.activeElement;
        if (prev && prev.isConnected && (!active || active === document.body)) {
          prev.focus({ preventScroll: true });
        }
      }
      return;
    }
    hadOpenedRef.current = true;
    prevFocusedRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    dialogRef.current?.focus({ preventScroll: true });
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onEsc = (e: KeyboardEvent) => {
      if (e.defaultPrevented) return;
      if (e.key === "Escape" || e.code === "Escape") {
        e.preventDefault();
        if (showThreads) setShowThreads(false);
        else setOpen(false);
      }
    };
    window.addEventListener("keydown", onEsc);
    return () => window.removeEventListener("keydown", onEsc);
  }, [open, showThreads]);

  useEffect(() => {
    if (open && !showThreads && scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [turns, thinking, open, showThreads]);

  function clampPosition(right: number, bottom: number): FloatingPos {
    if (typeof window === "undefined") return DEFAULT_POS;
    return clampGuideTriggerPos(right, bottom, {
      width: window.innerWidth || viewport.width,
      height: window.innerHeight || viewport.height,
    });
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
      const nextPos = clampPosition(state.origRight - dx, state.origBottom - dy);
      latestPosRef.current = nextPos;
      setPos(nextPos);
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
        localStorage.setItem("roleloop_guide_pos", JSON.stringify(latestPosRef.current));
      } catch {
        // ignore storage errors
      }
    } else {
      setOpen((v) => !v);
    }
  }

  function handleNewThread() {
    const fresh = createWelcomeThread(pathname, userContext);
    setThreads((prev) => [fresh, ...prev].slice(0, 12));
    setActiveThreadId(fresh.id);
    setShowThreads(false);
  }

  function handleDeleteThread(threadId: string) {
    setThreads((prev) => {
      const filtered = prev.filter((t) => t.id !== threadId);
      if (filtered.length === 0) {
        const fresh = createWelcomeThread(pathname, userContext);
        setActiveThreadId(fresh.id);
        return [fresh];
      }
      if (activeThread?.id === threadId) {
        setActiveThreadId(filtered[0].id);
      }
      return filtered;
    });
  }

  function appendTurnToThread(
    targetThreadId: string,
    question: string,
    reply: HelpReply,
    aiSource?: ClientAiSource,
    personalKeyError?: { code: string; message: string } | null
  ) {
    const turnId = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setThreads((prev) =>
      prev.map((th) => {
        if (th.id !== targetThreadId) return th;
        const isDefaultTitle = th.title === "New Help Chat";
        const nextTurns = [
          ...th.turns.slice(-11),
          { id: turnId, question, reply, aiSource, personalKeyError },
        ];
        return {
          ...th,
          title: isDefaultTitle ? question.slice(0, 42) : th.title,
          updatedAt: Date.now(),
          turns: nextTurns,
        };
      })
    );
  }

  async function askQuestion(text: string) {
    const clean = text.trim();
    if (!clean || thinking) return;
    const targetId = activeThread?.id;
    if (!targetId) return;
    const instantLocal = answerHelpQuestion(clean, pathname, userContext);

    setShowThreads(false);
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
            .slice(-3)
            .map((t) => ({ question: t.question, title: t.reply.title })),
        }),
      });
      if (res.ok) {
        const json = (await res.json()) as {
          reply?: HelpReply;
          aiSource?: ClientAiSource;
          personalKeyError?: { code: string; message: string };
        };
        if (json.reply) {
          let finalReply = json.reply;
          let finalSource: ClientAiSource = json.aiSource ?? (json.reply.mode === "llm" ? "cloud_pool" : "builtin");

          // Tier 2 Pro-only in-browser WebGPU fallback when cloud pool fell back to builtin
          if (
            userContext?.isPro &&
            finalSource === "builtin" &&
            enginePref === "browser" &&
            browserLlm.ready
          ) {
            const localGen = await generateWithBrowserLlm({
              isPro: true,
              systemPrompt:
                "You are RoleLoop AI Copilot. Answer concisely in 2-4 crisp sentences for a software engineering student.",
              userPrompt: `Page: ${pathname}\nQuestion: ${clean}`,
            });
            if (localGen) {
              finalReply = {
                ...finalReply,
                title: clean.slice(0, 64),
                answer: localGen,
                mode: "llm",
              };
              finalSource = "browser_llm";
            }
          }

          appendTurnToThread(
            targetId,
            clean,
            finalReply,
            finalSource,
            json.personalKeyError ?? null
          );
          return;
        }
      }
    } catch {
      // Offline / fallback uses local smart engine cleanly
    } finally {
      setThinking(false);
    }

    appendTurnToThread(targetId, clean, instantLocal, "builtin");
  }

  const placement = computeGuidePopupPlacement({ pos, viewport, expanded });

  return (
    <>
      {open && (
        <div
          ref={dialogRef}
          tabIndex={-1}
          role="dialog"
          aria-modal="false"
          aria-label="RoleLoop Help Assistant"
          data-open-direction={placement.openDirection}
          style={{
            left: `${placement.left}px`,
            top: `calc(${placement.top}px + env(safe-area-inset-top, 0px))`,
            width: `${placement.width}px`,
            height: `min(${placement.height}px, calc(100dvh - ${placement.top}px - env(safe-area-inset-top, 0px) - env(safe-area-inset-bottom, 0px) - 12px))`,
          }}
          className="fixed z-[55] print:hidden select-none flex flex-col rounded-2xl border-2 border-[var(--ink)] bg-[var(--surface)] text-[var(--ink)] shadow-[var(--sh-xl)] overflow-hidden transition-[left,top,width,height] duration-150 focus:outline-none"
        >
          {/* Clean Non-Overlapping AI Popup Header */}
          <div className="flex items-center justify-between gap-2 border-b border-[var(--line-mid)] bg-[var(--surface)] px-3 py-2.5">
            <div className="flex items-center gap-2 min-w-0 flex-1">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-[var(--ink)] bg-[var(--surface)] text-[var(--ink)]">
                <Sparkles className="h-3.5 w-3.5 text-[var(--accent)]" />
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className="text-xs font-black leading-tight truncate text-[var(--ink)]">
                    {showThreads ? "Past Chats" : "RoleLoop AI Copilot"}
                  </span>
                  <span
                    className={`shrink-0 whitespace-nowrap rounded-full border px-1.5 py-0.5 text-[9px] font-mono font-bold ${
                      hasLiveAi
                        ? "bg-emerald-500/15 border-emerald-600/40 text-emerald-800 dark:text-emerald-300"
                        : "border-[var(--line-mid)] bg-[var(--paper-2)] text-[var(--ink-2)]"
                    }`}
                  >
                    {hasLiveAi ? "Live AI" : "Ready"}
                  </span>
                </div>
                <p className="text-[10px] font-semibold text-[var(--ink-3)] truncate">
                  {showThreads
                    ? `${threads.length} saved thread${threads.length === 1 ? "" : "s"}`
                    : activeThread?.title || "Instant step-by-step guidance"}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <Link
                href="/ai-studio"
                onClick={() => setOpen(false)}
                title="Open full-screen RoleLoop AI Studio"
                className="inline-flex h-7 items-center gap-0.5 rounded-lg border border-[var(--accent)]/40 bg-[var(--accent)]/10 px-1.5 text-[9.5px] font-black text-[var(--accent)] hover:bg-[var(--accent)]/20 no-underline whitespace-nowrap"
              >
                <span className="hidden min-[380px]:inline">Full Studio</span>
                <span className="min-[380px]:hidden">Studio</span>
                <span aria-hidden="true">↗</span>
              </Link>
              <button
                type="button"
                onClick={dispatchOpenAiKeyModal}
                aria-label="Manage personal AI API key"
                title={keyMeta.configured ? "Update Personal AI Key" : "Add Free Personal AI Key"}
                className={`inline-flex h-7 w-7 items-center justify-center rounded-lg border transition-colors cursor-pointer ${
                  keyMeta.configured
                    ? "border-[#12804a]/45 bg-[#12804a]/10 text-[#12804a]"
                    : "border-[var(--line-mid)] bg-[var(--paper-2)] text-[var(--ink-2)] hover:border-[var(--ink)] hover:text-[var(--ink)]"
                }`}
              >
                <KeyRound className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setShowThreads((s) => !s)}
                aria-label="Toggle chat history"
                title="Past chats"
                className={`inline-flex h-7 w-7 items-center justify-center rounded-lg border transition-colors cursor-pointer ${
                  showThreads
                    ? "border-[var(--ink)] bg-[var(--ink)] text-[var(--surface)]"
                    : "border-[var(--line-mid)] bg-[var(--paper-2)] text-[var(--ink-2)] hover:border-[var(--ink)] hover:text-[var(--ink)]"
                }`}
              >
                <History className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={handleNewThread}
                aria-label="New chat thread"
                title="Start new chat"
                className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-[var(--line-mid)] bg-[var(--paper-2)] text-[var(--ink-2)] hover:border-[var(--ink)] hover:text-[var(--ink)] cursor-pointer"
              >
                <MessageSquarePlus className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setExpanded((e) => !e)}
                aria-label={expanded ? "Shrink Help Guide" : "Expand Help Guide"}
                title={expanded ? "Compact popup" : "Expand popup"}
                className="hidden sm:inline-flex h-7 w-7 items-center justify-center rounded-lg border border-[var(--line-mid)] bg-[var(--paper-2)] text-[var(--ink-2)] hover:border-[var(--ink)] hover:text-[var(--ink)] cursor-pointer"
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
                className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-[var(--line-mid)] bg-[var(--paper-2)] text-[var(--ink-2)] hover:border-[var(--ink)] hover:text-[var(--ink)] cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {/* Compact AI Engine Status Bar (BYOK / Pro Hybrid Cloud / WebGPU) */}
          <div className="shrink-0 flex flex-wrap items-center justify-between gap-1.5 border-b border-[var(--line-soft)] bg-[var(--paper-2)] px-3 py-1.5 text-[10px]">
            {keyMeta.configured ? (
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="inline-flex items-center gap-1 rounded-full border border-[#12804a]/40 bg-[#12804a]/10 px-2 py-0.5 font-mono font-bold text-[#12804a] dark:text-emerald-300 truncate">
                  <KeyRound className="h-2.5 w-2.5 shrink-0" />
                  Your Key ({keyMeta.provider === "gemini" ? "Gemini" : keyMeta.provider === "nvidia" ? "NVIDIA NIM" : keyMeta.provider === "openrouter" ? "OpenRouter" : keyMeta.provider === "openai" ? "OpenAI" : "Groq"})
                </span>
                <button
                  type="button"
                  onClick={dispatchOpenAiKeyModal}
                  className="font-bold text-[var(--accent)] hover:underline cursor-pointer shrink-0"
                >
                  Update Key
                </button>
              </div>
            ) : userContext?.isPro ? (
              <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                <span className="inline-flex items-center gap-1 rounded-full border border-[var(--accent)]/35 bg-[var(--accent)]/10 px-2 py-0.5 font-mono font-bold text-[var(--accent)] shrink-0">
                  <Sparkles className="h-2.5 w-2.5" />
                  Auto Hybrid Cloud
                </span>
                <button
                  type="button"
                  onClick={dispatchOpenAiKeyModal}
                  className="font-bold text-[var(--ink-2)] hover:text-[var(--accent)] underline cursor-pointer shrink-0"
                >
                  + Key
                </button>
                {browserLlm.supported && (
                  <button
                    type="button"
                    onClick={() => {
                      if (browserLlm.ready) {
                        void unloadBrowserLlm();
                        setEnginePref("auto");
                      } else {
                        setEnginePref("browser");
                        void loadBrowserLlm({ isPro: true });
                      }
                    }}
                    className="rounded-full border border-[var(--line-mid)] bg-[var(--surface)] px-2 py-0.5 font-bold text-[var(--ink-2)] hover:border-[var(--accent)] cursor-pointer shrink-0"
                  >
                    {browserLlm.loading
                      ? `WebGPU ${browserLlm.progress}%`
                      : browserLlm.ready
                        ? "Unload WebGPU"
                        : "WebGPU AI"}
                  </button>
                )}
              </div>
            ) : (
              <div className="flex items-center justify-between gap-2 w-full min-w-0">
                <button
                  type="button"
                  onClick={dispatchOpenAiKeyModal}
                  className="inline-flex items-center gap-1 font-bold text-[var(--accent)] hover:underline cursor-pointer truncate"
                >
                  <KeyRound className="h-3 w-3 shrink-0" />
                  Built-in Guide · Add Free AI Key
                </button>
                <button
                  type="button"
                  onClick={onOpenPricing}
                  className="shrink-0 rounded-full border border-[var(--accent)]/35 bg-[var(--accent)]/10 px-2 py-0.5 font-bold text-[var(--accent)] hover:bg-[var(--accent)]/20 cursor-pointer"
                >
                  Upgrade
                </button>
              </div>
            )}
            {userContext?.isPro && browserLlm.error && (
              <p className="w-full text-[9.5px] text-amber-700 dark:text-amber-300 leading-snug">
                {browserLlm.error}
              </p>
            )}
          </div>

          {showThreads ? (
            /* Liveblocks-style Past Chat Threads Drawer */
            <div className="flex-1 overflow-y-auto overscroll-contain p-3 space-y-2 bg-[var(--paper-2)]">
              <div className="flex items-center justify-between px-1 pb-1">
                <span className="text-[10.5px] font-extrabold uppercase tracking-wider text-[var(--ink-3)]">
                  Conversations
                </span>
                <button
                  type="button"
                  onClick={handleNewThread}
                  className="inline-flex items-center gap-1 rounded-lg border border-[var(--ink)] bg-[var(--yellow)] px-2.5 py-1 text-[10.5px] font-extrabold text-[#111] cursor-pointer"
                >
                  <MessageSquarePlus className="h-3 w-3" />
                  New Chat
                </button>
              </div>
              {threads.map((th) => {
                const isSelected = th.id === activeThread?.id;
                return (
                  <div
                    key={th.id}
                    className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2.5 transition-colors ${
                      isSelected
                        ? "border-[var(--ink)] bg-[var(--surface)] shadow-[var(--sh-sm)]"
                        : "border-[var(--line-mid)] bg-[var(--surface)]/70 hover:border-[var(--ink)]"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setActiveThreadId(th.id);
                        setShowThreads(false);
                      }}
                      className="min-w-0 flex-1 text-left cursor-pointer"
                    >
                      <p className="text-xs font-extrabold truncate text-[var(--ink)]">
                        {th.title}
                      </p>
                      <p className="text-[10px] font-mono text-[var(--ink-3)] mt-0.5">
                        {th.turns.length} message{th.turns.length === 1 ? "" : "s"}
                      </p>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteThread(th.id)}
                      aria-label={`Delete chat ${th.title}`}
                      className="shrink-0 rounded-lg p-1.5 text-[var(--ink-3)] hover:bg-[var(--coral)]/20 hover:text-[var(--danger)] cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>
          ) : (
            <>
              {/* Single-row Horizontally Scrollable Quick Strip (Never crowds chat messages) */}
              <div className="shrink-0 border-b border-[var(--line-soft)] bg-[var(--paper-2)]/80 px-3 py-1.5 flex items-center gap-1.5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                {quickChips.map((chip) => (
                  <button
                    key={chip.label}
                    type="button"
                    disabled={thinking}
                    onClick={() => void askQuestion(chip.query)}
                    className="shrink-0 whitespace-nowrap rounded-full border border-[var(--line-mid)] bg-[var(--surface)] hover:border-[var(--ink)] hover:bg-[var(--yellow)] hover:text-[#111] px-2.5 py-1 text-[10.5px] font-bold text-[var(--ink)] transition-colors cursor-pointer disabled:opacity-60"
                  >
                    {chip.label}
                  </button>
                ))}
              </div>

              {/* Conversation Stream */}
              <div
                ref={scrollRef}
                className="rl-sidebar-scroll flex-1 min-h-0 overflow-y-auto overscroll-contain p-3 space-y-3 select-text bg-[var(--paper-2)]/35"
              >
                {turns.map((turn) => (
                  <div key={turn.id} className="space-y-2">
                    {turn.question && (
                      <div className="flex justify-end">
                        <span className="max-w-[85%] break-words rounded-2xl rounded-br-sm border border-[var(--ink)] bg-[var(--ink)] px-3 py-2 text-xs font-semibold text-[var(--surface)] shadow-sm">
                          {turn.question}
                        </span>
                      </div>
                    )}

                    <div className="flex items-start gap-2 min-w-0">
                      <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-[var(--ink)] bg-[var(--yellow)] text-[#111]">
                        <Bot className="h-3.5 w-3.5" />
                      </span>
                      <div className="min-w-0 flex-1 space-y-2">
                        <div className="rounded-2xl rounded-tl-sm border border-[var(--line-mid)] bg-[var(--surface)] p-3 space-y-2 shadow-[var(--sh-sm)]">
                          <div className="flex items-start justify-between gap-2">
                            <p className="text-xs font-extrabold text-[var(--ink)] leading-snug break-words">
                              {turn.reply.title}
                            </p>
                            <button
                              type="button"
                              aria-label="Copy answer"
                              onClick={() => {
                                const codePart = turn.reply.codeExample
                                  ? `\n\n\`\`\`${turn.reply.codeExample.language}\n${turn.reply.codeExample.code}\n\`\`\``
                                  : "";
                                const answerPart = turn.reply.answer ? `\n${turn.reply.answer}` : "";
                                const fullText = `${turn.reply.title}${answerPart}\n${turn.reply.steps.join("\n")}${codePart}`;
                                navigator.clipboard?.writeText(fullText).catch(() => {});
                                setCopiedId(turn.id);
                                window.setTimeout(() => setCopiedId(null), 1500);
                              }}
                              className="shrink-0 rounded-md p-1 text-[var(--ink-3)] hover:bg-[var(--paper-2)] hover:text-[var(--ink)] cursor-pointer"
                            >
                              {copiedId === turn.id ? (
                                <Check className="h-3 w-3 text-emerald-600" />
                              ) : (
                                <Copy className="h-3 w-3" />
                              )}
                            </button>
                          </div>

                          {turn.reply.answer && (
                            <p className="text-[11.5px] font-medium text-[var(--ink)] leading-relaxed whitespace-pre-line">
                              {renderRichText(turn.reply.answer)}
                            </p>
                          )}

                          {turn.question && (turn.aiSource || turn.personalKeyError) && (
                            <div className="pt-0.5">
                              <AiSourceBadge
                                aiSource={turn.aiSource ?? (turn.reply.mode === "llm" ? "cloud_pool" : "builtin")}
                                personalKeyError={turn.personalKeyError}
                                compact
                              />
                            </div>
                          )}

                          {turn.reply.codeExample && (
                            <div className="rounded-xl border border-[var(--ink)]/30 bg-[#14171f] text-[#f3f4f6] overflow-hidden">
                              <div className="flex items-center justify-between px-2.5 py-1.5 border-b border-white/10 bg-[#1c212c]">
                                <span className="inline-flex items-center gap-1 text-[10px] font-mono font-bold uppercase tracking-wider text-amber-300">
                                  <Code2 className="h-3 w-3" />
                                  {turn.reply.codeExample.language}
                                </span>
                                <button
                                  type="button"
                                  aria-label="Copy code snippet"
                                  onClick={() => {
                                    navigator.clipboard
                                      ?.writeText(turn.reply.codeExample?.code ?? "")
                                      .catch(() => {});
                                    setCopiedId(`code-${turn.id}`);
                                    window.setTimeout(() => setCopiedId(null), 1500);
                                  }}
                                  className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-mono text-gray-300 hover:bg-white/10 hover:text-white cursor-pointer"
                                >
                                  {copiedId === `code-${turn.id}` ? (
                                    <>
                                      <Check className="h-3 w-3 text-emerald-400" />
                                      <span>Copied</span>
                                    </>
                                  ) : (
                                    <>
                                      <Copy className="h-3 w-3" />
                                      <span>Copy</span>
                                    </>
                                  )}
                                </button>
                              </div>
                              <pre className="p-2.5 text-[10.5px] font-mono leading-relaxed overflow-x-auto whitespace-pre-wrap break-words [overflow-wrap:anywhere] select-text">
                                <code>{turn.reply.codeExample.code}</code>
                              </pre>
                            </div>
                          )}

                          {turn.reply.steps.length > 0 && (
                            <ul className="space-y-1 text-[11.5px] font-medium text-[var(--ink-2)] leading-relaxed">
                              {turn.reply.steps.map((st) => (
                                <li key={st}>{renderRichText(st)}</li>
                              ))}
                            </ul>
                          )}

                          {turn.reply.actions &&
                            turn.reply.actions.filter(
                              (act) =>
                                !(
                                  userContext?.isPro &&
                                  (act.action === "open_pricing" ||
                                    act.href === "/pricing" ||
                                    /unlock pro|upgrade to pro|see pro plan|view plans/i.test(act.label))
                                )
                            ).length > 0 && (
                            <div className="flex flex-wrap gap-1.5 pt-1">
                              {turn.reply.actions
                                .filter(
                                  (act) =>
                                    !(
                                      userContext?.isPro &&
                                      (act.action === "open_pricing" ||
                                        act.href === "/pricing" ||
                                        /unlock pro|upgrade to pro|see pro plan|view plans/i.test(act.label))
                                    )
                                )
                                .map((act) =>
                                act.href ? (
                                  <Link
                                    key={act.label}
                                    href={act.href}
                                    onClick={() => setOpen(false)}
                                    className="inline-flex items-center gap-1 rounded-lg border border-[var(--ink)] bg-[var(--accent)] px-2.5 py-1 text-[10.5px] font-extrabold text-white no-underline hover:opacity-90"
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
                                    className="inline-flex items-center gap-1 rounded-lg border border-[var(--line-mid)] bg-[var(--paper-2)] px-2.5 py-1 text-[10.5px] font-extrabold text-[var(--ink)] cursor-pointer hover:border-[var(--accent)] hover:bg-[var(--accent-soft)]"
                                  >
                                    {act.label}
                                  </button>
                                )
                              )}
                            </div>
                          )}
                        </div>

                        {turn.id !== "welcome" &&
                          turn.reply.followUps &&
                          turn.reply.followUps.length > 0 && (
                            <div className="flex flex-wrap gap-1.5 pl-0.5">
                              {turn.reply.followUps.map((q) => (
                                <button
                                  key={q}
                                  type="button"
                                  disabled={thinking}
                                  onClick={() => void askQuestion(q)}
                                  className="rounded-full border border-[var(--line-mid)] bg-[var(--surface)] px-2.5 py-1 text-[10px] font-bold text-[var(--ink-2)] hover:border-[var(--accent)] hover:bg-[var(--accent-soft)] hover:text-[var(--ink)] transition-colors cursor-pointer disabled:opacity-60 text-left break-words"
                                >
                                  {q}
                                </button>
                              ))}
                            </div>
                          )}
                      </div>
                    </div>
                  </div>
                ))}

                {turns.length === 1 && !thinking && (
                  <div className="rounded-xl border border-dashed border-[var(--line-mid)] bg-[var(--surface)]/75 p-2.5 space-y-2">
                    <p className="text-[10px] font-extrabold uppercase tracking-wider text-[var(--ink-3)]">
                      Try asking AI Copilot
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                      {AI_STARTER_PROMPTS.map((item) => (
                        <button
                          key={item.label}
                          type="button"
                          onClick={() => void askQuestion(item.query)}
                          className="rounded-lg border border-[var(--line-mid)] bg-[var(--paper-2)] px-2.5 py-1.5 text-left text-[10.5px] font-bold text-[var(--ink)] hover:border-[var(--accent)] hover:bg-[var(--accent-soft)] transition-colors cursor-pointer"
                        >
                          {item.label}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {thinking && (
                  <div className="flex items-center gap-2 text-xs font-bold text-[var(--ink-2)]">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-[var(--ink)] bg-[var(--accent)] text-white">
                      <Bot className="h-3.5 w-3.5" />
                    </span>
                    <div className="rounded-2xl border border-[var(--line-mid)] bg-[var(--surface)] px-3 py-2 flex items-center gap-1.5">
                      <span className="h-1.5 w-1.5 rounded-full bg-[var(--ink-2)] animate-bounce" />
                      <span className="h-1.5 w-1.5 rounded-full bg-[var(--ink-2)] animate-bounce [animation-delay:120ms]" />
                      <span className="h-1.5 w-1.5 rounded-full bg-[var(--ink-2)] animate-bounce [animation-delay:240ms]" />
                    </div>
                  </div>
                )}
              </div>

              {/* Clean Liveblocks-style Bottom Composer */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void askQuestion(query);
                }}
                className="border-t border-[var(--line-mid)] bg-[var(--surface)] p-2.5 flex items-center gap-2"
              >
                <input
                  type="text"
                  enterKeyHint="send"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Ask AI Copilot anything..."
                  aria-label="Ask RoleLoop Help Guide"
                  className="flex-1 min-w-0 h-10 sm:h-9 rounded-xl border border-[var(--line-mid)] bg-[var(--paper-2)] px-3 text-base sm:text-xs font-semibold text-[var(--ink)] placeholder:text-[var(--ink-3)] focus:border-[var(--ink)] focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={thinking}
                  aria-label="Send question"
                  className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border-2 border-[var(--ink)] bg-[var(--accent)] text-white shadow-[var(--sh-sm)] cursor-pointer disabled:opacity-60 hover:opacity-95"
                >
                  <Send className="h-3.5 w-3.5" />
                </button>
              </form>
            </>
          )}
        </div>
      )}

      {/* Draggable / Floating AI Popup Trigger (hidden when mobile nav drawer is open, docked in mobile top bar, or tight dialog placement hides it) */}
      {!hideFloatingTrigger && !(open && placement.hideTriggerWhileOpen) && (
        <div
          className={`fixed z-[45] print:hidden select-none ${hideFloatingOnMobile ? "hidden lg:block" : ""}`}
          style={{
            right: `${pos.right}px`,
            bottom: `calc(${viewport.width < 1024 ? Math.max(pos.bottom, 74) : pos.bottom}px + env(safe-area-inset-bottom, 0px))`,
          }}
        >
          <button
            type="button"
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            aria-expanded={open}
            aria-label="Ask RoleLoop Help Guide (drag to move)"
            title="Ask any RoleLoop question or drag to move"
            className="press touch-none inline-flex items-center gap-1.5 rounded-full border-2 border-[var(--ink)] bg-[var(--surface)]/95 backdrop-blur-sm text-[var(--ink)] hover:border-[var(--accent)] px-2.5 sm:px-3.5 h-9 sm:h-11 text-[11px] sm:text-xs font-black shadow-[var(--sh-lg)] cursor-grab active:cursor-grabbing opacity-95 hover:opacity-100"
          >
            <GripHorizontal className="h-3.5 w-3.5 opacity-55 shrink-0 hidden sm:inline" />
            <Sparkles className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-[var(--accent)] shrink-0" />
            <span className="max-[420px]:hidden">Ask Help</span>
            <span className="min-[421px]:hidden">Help</span>
          </button>
        </div>
      )}
    </>
  );
}
