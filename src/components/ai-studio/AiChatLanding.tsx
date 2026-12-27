"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowRight,
  ArrowUp,
  AtSign,
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  Code2,
  Database,
  KeyRound,
  Keyboard,
  Layers,
  Lightbulb,
  Mic,
  MicOff,
  Paperclip,
  Settings,
  Sparkles,
  Square,
  X,
} from "lucide-react";
import {
  ARCHITECT_GOAL_TEMPLATE,
  ARCHITECT_TIER_CONFIGS,
  ARCHITECT_TIER_ORDER,
  type ArchitectMode,
  type ArchitectTier,
} from "../../domain/ai-architect";
import { HairlineFigure } from "../ui/HairlineFigure";

type CategoryKey = ArchitectMode;

interface SuggestionItem {
  heading: string;
  body: string;
  prompt: string;
}

const CATEGORY_SUGGESTIONS: Record<CategoryKey, SuggestionItem[]> = {
  ideas: [
    {
      heading: "Brainstorm a standout project",
      body: "Pitch resume-worthy apps tailored to Indian product & SaaS roles",
      prompt: "Brainstorm 3 standout full-stack project ideas for a fresher targeting ",
    },
    {
      heading: "Turn a problem into an MVP",
      body: "Scope features, user flow, and a realistic 5-day build plan",
      prompt: "Turn this idea into a realistic 5-day MVP with clear scope: ",
    },
    {
      heading: "Compare tech stacks",
      body: "Weigh trade-offs between Java/Spring, Node, Python, and SQL options",
      prompt: "Compare the pros and cons of these tech stacks for ",
    },
    {
      heading: "Plan portfolio highlights",
      body: "Pick metrics, demos, and talking points recruiters notice fast",
      prompt: "What measurable features and talking points should I build for ",
    },
  ],
  architecture: [
    {
      heading: "Design system architecture",
      body: "Full component diagram, data flow, caching, and failure handling",
      prompt: "Design a production-ready architecture for ",
    },
    {
      heading: "Explain a backend pattern",
      body: "Break down queues, rate limiting, idempotency, or caching simply",
      prompt: "Explain how to design and implement ",
    },
    {
      heading: "Scale a slow workflow",
      body: "Spot bottlenecks, N+1 queries, and async job opportunities",
      prompt: "Review this architecture and suggest practical scaling improvements: ",
    },
    {
      heading: "Security & edge-case audit",
      body: "Catch auth gaps, injection risks, race conditions, and retries",
      prompt: "List the key security risks and edge cases to handle for ",
    },
  ],
  schema_api: [
    {
      heading: "Design PostgreSQL schema",
      body: "Normalized tables, foreign keys, composite indexes, and constraints",
      prompt: "Design a clean PostgreSQL schema with indexes for ",
    },
    {
      heading: "Draft REST API endpoints",
      body: "Routes, request/response JSON, status codes, and validation rules",
      prompt: "Design REST API endpoints with sample payloads and error codes for ",
    },
    {
      heading: "Optimize a slow SQL query",
      body: "Analyze execution flow, indexing strategy, and pagination",
      prompt: "Optimize this SQL query and explain which index to add: ",
    },
    {
      heading: "Model auth & RBAC tables",
      body: "Users, sessions, roles, refresh tokens, and audit log structure",
      prompt: "Design the database schema and API contract for auth and RBAC in ",
    },
  ],
  build_code: [
    {
      heading: "Debug my code",
      body: "Find root causes and propose the cleanest minimal fix",
      prompt: "Help me debug the following code and explain the root cause:\n",
    },
    {
      heading: "Write a clean function",
      body: "Typed, edge-case-safe implementation ready to run and test",
      prompt: "Write a clean, well-typed function with edge-case handling that ",
    },
    {
      heading: "Explain this snippet",
      body: "Walk through logic line-by-line in simple everyday English",
      prompt: "Explain what this code does step-by-step in simple terms:\n",
    },
    {
      heading: "Review before I push",
      body: "Check bugs, performance, security, and maintainability",
      prompt: "Review this code for bugs, edge cases, and simpler improvements:\n",
    },
  ],
};

const CATEGORIES: ReadonlyArray<{
  key: CategoryKey;
  label: string;
  icon: typeof Lightbulb;
}> = [
  { key: "ideas", label: "Ideas", icon: Lightbulb },
  { key: "architecture", label: "Architecture", icon: Layers },
  { key: "schema_api", label: "Schema & API", icon: Database },
  { key: "build_code", label: "Code & Debug", icon: Code2 },
];

interface MentionItem {
  id: string;
  label: string;
  role: string;
}

const MENTION_ITEMS: ReadonlyArray<MentionItem> = [
  { id: "backend", label: "Backend Lead", role: "APIs, queues & Java/Node" },
  { id: "frontend", label: "Frontend Engineer", role: "React, Next.js & UI" },
  { id: "database", label: "Database Architect", role: "PostgreSQL & indexing" },
  { id: "qa", label: "QA Engineer", role: "Edge cases & test plans" },
  { id: "devops", label: "DevOps Lead", role: "CI/CD, Docker & scaling" },
  { id: "interviewer", label: "Bar-Raiser", role: "Interview tradeoffs & depth" },
];

interface CommandItem {
  id: string;
  label: string;
  description: string;
}

const COMMAND_ITEMS: ReadonlyArray<CommandItem> = [
  { id: "blueprint", label: "blueprint", description: "Full 8-section architecture & plan" },
  { id: "schema", label: "schema", description: "PostgreSQL DDL, keys & indexes" },
  { id: "code", label: "code", description: "Generate clean, runnable code only" },
  { id: "debug", label: "debug", description: "Trace bugs & suggest minimal fix" },
  { id: "explain", label: "explain", description: "Break down a concept simply" },
  { id: "harness", label: "harness", description: "Toggle verified multi-step Harness" },
  { id: "eco", label: "eco", description: "Switch to Eco Saver (~70% less tokens)" },
];

const MODE_OPTIONS: ReadonlyArray<{
  key: "auto" | CategoryKey | "harness" | "eco" | "oneshot";
  label: string;
  icon: typeof Sparkles;
  dividerBefore?: boolean;
  isToken?: boolean;
}> = [
  { key: "auto", label: "Auto", icon: Sparkles },
  { key: "ideas", label: "Ideas", icon: Lightbulb },
  { key: "architecture", label: "Architecture", icon: Layers },
  { key: "schema_api", label: "Schema & API", icon: Database },
  { key: "build_code", label: "Code & Debug", icon: Code2 },
  { key: "harness", label: "/harness", icon: Sparkles, dividerBefore: true, isToken: true },
  { key: "eco", label: "/eco", icon: Clock, isToken: true },
  { key: "oneshot", label: "/oneshot", icon: Layers, isToken: true },
];

interface ActiveToken {
  id: string;
  label: string;
  kind: "mention" | "command" | "file" | "context";
  onRemove: () => void;
}

interface SpeechRecognitionLike {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((ev: { resultIndex: number; results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

export interface RecentThreadSummary {
  id: string;
  title: string;
  updatedAt: string;
}

export interface AiChatLandingProps {
  firstName: string;
  promptInput: string;
  onPromptChange: (value: string) => void;
  onSubmit: (prompt: string, opts?: { modeOverride?: ArchitectMode }) => void;
  streaming: boolean;
  onStopStreaming: () => void;
  activeMode: ArchitectMode;
  onModeChange: (mode: ArchitectMode) => void;
  tier: ArchitectTier;
  onTierChange: (tier: ArchitectTier) => void;
  harnessMode: boolean;
  onToggleHarness: () => void;
  attachActiveProject: boolean;
  onToggleAttachProject: () => void;
  useLocalOllama: boolean;
  onToggleLocalOllama: () => void;
  onManageKeys: () => void;
  lowQuotaBanner?: React.ReactNode;
  recentThreads: RecentThreadSummary[];
  onSelectThread: (threadId: string) => void;
  onSeeMoreThreads: () => void;
  formatRelativeTime: (iso: string) => string;
}

/**
 * Recreates the Astryx AIChatTemplate (`ai-chat-landing`) layout & interactions
 * using 100% RoleLoop CSS theme tokens, typography, radii, and dark/light support.
 */
export function AiChatLanding({
  firstName,
  promptInput,
  onPromptChange,
  onSubmit,
  streaming,
  onStopStreaming,
  activeMode,
  onModeChange,
  tier,
  onTierChange,
  harnessMode,
  onToggleHarness,
  attachActiveProject,
  onToggleAttachProject,
  useLocalOllama,
  onToggleLocalOllama,
  onManageKeys,
  lowQuotaBanner,
  recentThreads,
  onSelectThread,
  onSeeMoreThreads,
  formatRelativeTime,
}: AiChatLandingProps) {
  const [selectedCategory, setSelectedCategory] = useState<CategoryKey | null>(null);
  const [modeMenuKey, setModeMenuKey] = useState<string>("auto");
  const [isMentionMenuOpen, setIsMentionMenuOpen] = useState(false);
  const [isModeMenuOpen, setIsModeMenuOpen] = useState(false);
  const [isSettingsMenuOpen, setIsSettingsMenuOpen] = useState(false);
  const [drawerExpanded, setDrawerExpanded] = useState(false);
  const [showShortcuts, setShowShortcuts] = useState(false);
  const [dictating, setDictating] = useState(false);
  const [voiceNotice, setVoiceNotice] = useState<string | null>(null);
  const [attachments, setAttachments] = useState<string[]>([]);
  const [inlineTokens, setInlineTokens] = useState<Array<{ id: string; label: string; kind: "mention" | "command" }>>([]);
  const [typeaheadIdx, setTypeaheadIdx] = useState(0);

  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const menusRef = useRef<HTMLDivElement | null>(null);

  // Detect active trailing @mention or /command trigger in composer text
  const activeTrigger = useMemo(() => {
    const match = promptInput.match(/(^|\s)([@/])([a-zA-Z0-9_-]*)$/);
    if (!match) return null;
    const char = match[2] as "@" | "/";
    const query = (match[3] || "").toLowerCase();
    const start = (match.index ?? 0) + match[1]!.length;
    if (char === "@") {
      const items = MENTION_ITEMS.filter(
        (m) => m.id.includes(query) || m.label.toLowerCase().includes(query) || m.role.toLowerCase().includes(query)
      ).map((m) => ({
        id: m.id,
        label: m.label,
        description: m.role,
        tokenValue: `@${m.id}`,
        kind: "mention" as const,
      }));
      return items.length > 0 ? { char, query, start, items } : null;
    }
    const items = COMMAND_ITEMS.filter(
      (c) => c.label.includes(query) || c.description.toLowerCase().includes(query)
    ).map((c) => ({
      id: c.id,
      label: `/${c.label}`,
      description: c.description,
      tokenValue: `/${c.label}`,
      kind: "command" as const,
    }));
    return items.length > 0 ? { char, query, start, items } : null;
  }, [promptInput]);

  useEffect(() => {
    setTypeaheadIdx(0);
  }, [activeTrigger?.char, activeTrigger?.query]);

  // Close open dropdown menus on outside click or Escape
  useEffect(() => {
    if (!isMentionMenuOpen && !isModeMenuOpen && !isSettingsMenuOpen && !showShortcuts) return;
    const onDown = (ev: MouseEvent) => {
      if (menusRef.current && !menusRef.current.contains(ev.target as Node)) {
        setIsMentionMenuOpen(false);
        setIsModeMenuOpen(false);
        setIsSettingsMenuOpen(false);
      }
    };
    const onKey = (ev: KeyboardEvent) => {
      if (ev.key === "Escape") {
        setIsMentionMenuOpen(false);
        setIsModeMenuOpen(false);
        setIsSettingsMenuOpen(false);
        setShowShortcuts(false);
      }
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [isMentionMenuOpen, isModeMenuOpen, isSettingsMenuOpen, showShortcuts]);

  // Clean up dictation on unmount
  useEffect(() => {
    return () => {
      try {
        recognitionRef.current?.stop();
      } catch {
        // ignore
      }
      recognitionRef.current = null;
    };
  }, []);

  // Build removable chips shown in the expandable composer drawer
  const activeChips: ActiveToken[] = useMemo(() => {
    const out: ActiveToken[] = [];
    if (attachActiveProject) {
      out.push({
        id: "ctx:project",
        label: "Active Project",
        kind: "context",
        onRemove: onToggleAttachProject,
      });
    }
    if (harnessMode) {
      out.push({
        id: "cmd:harness",
        label: "/harness",
        kind: "command",
        onRemove: onToggleHarness,
      });
    }
    if (tier === "eco") {
      out.push({
        id: "cmd:eco",
        label: "/eco",
        kind: "command",
        onRemove: () => onTierChange("architect"),
      });
    } else if (tier === "oneshot") {
      out.push({
        id: "cmd:oneshot",
        label: "/oneshot",
        kind: "command",
        onRemove: () => onTierChange("architect"),
      });
    }
    for (const tok of inlineTokens) {
      out.push({
        id: tok.id,
        label: tok.label,
        kind: tok.kind,
        onRemove: () => setInlineTokens((prev) => prev.filter((t) => t.id !== tok.id)),
      });
    }
    for (const name of attachments) {
      out.push({
        id: `file:${name}`,
        label: name,
        kind: "file",
        onRemove: () => setAttachments((prev) => prev.filter((n) => n !== name)),
      });
    }
    return out;
  }, [
    attachActiveProject,
    attachments,
    harnessMode,
    inlineTokens,
    onTierChange,
    onToggleAttachProject,
    onToggleHarness,
    tier,
  ]);

  function addInlineToken(id: string, label: string, kind: "mention" | "command") {
    setInlineTokens((prev) => (prev.some((t) => t.id === id) ? prev : [...prev, { id, label, kind }]));
  }

  function applyTriggerSelection(item: NonNullable<typeof activeTrigger>["items"][number]) {
    if (!activeTrigger) return;
    const prefix = promptInput.slice(0, activeTrigger.start).replace(/\s+$/, "");
    if (item.id === "harness") {
      if (!harnessMode) onToggleHarness();
      onPromptChange(prefix ? `${prefix} ` : "");
    } else if (item.id === "eco") {
      onTierChange("eco");
      onPromptChange(prefix ? `${prefix} ` : "");
    } else if (item.id === "blueprint") {
      onModeChange("architecture");
      addInlineToken("cmd:blueprint", "/blueprint", "command");
      onPromptChange(prefix ? `${prefix} ` : "");
    } else if (item.id === "schema") {
      onModeChange("schema_api");
      addInlineToken("cmd:schema", "/schema", "command");
      onPromptChange(prefix ? `${prefix} ` : "");
    } else if (item.id === "code" || item.id === "debug") {
      onModeChange("build_code");
      addInlineToken(`cmd:${item.id}`, item.label, "command");
      onPromptChange(prefix ? `${prefix} ` : "");
    } else if (item.kind === "mention") {
      addInlineToken(`mention:${item.id}`, `@${item.label}`, "mention");
      onPromptChange(prefix ? `${prefix} ` : "");
    } else {
      addInlineToken(`cmd:${item.id}`, item.label, "command");
      onPromptChange(prefix ? `${prefix} ` : "");
    }
    window.requestAnimationFrame(() => textareaRef.current?.focus());
  }

  function toggleDictation() {
    if (dictating) {
      try {
        recognitionRef.current?.stop();
      } catch {
        // ignore
      }
      setDictating(false);
      return;
    }
    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };
    const Ctor = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!Ctor) {
      setVoiceNotice("Voice dictation works best in Chrome or Edge — type your prompt below.");
      window.setTimeout(() => setVoiceNotice(null), 3500);
      return;
    }
    try {
      setVoiceNotice(null);
      const rec = new Ctor();
      rec.continuous = true;
      rec.interimResults = true;
      rec.lang = "en-IN";
      rec.onresult = (ev) => {
        let finalChunk = "";
        for (let i = ev.resultIndex; i < ev.results.length; i += 1) {
          const res = ev.results[i];
          if (res?.isFinal) finalChunk += `${res[0]?.transcript ?? ""} `;
        }
        const clean = finalChunk.trim();
        if (clean) {
          onPromptChange(promptInput.trim() ? `${promptInput.trim()} ${clean}` : clean);
        }
      };
      rec.onerror = () => setDictating(false);
      rec.onend = () => setDictating(false);
      recognitionRef.current = rec;
      rec.start();
      setDictating(true);
    } catch {
      setDictating(false);
    }
  }

  function handleSend() {
    const trimmed = promptInput.trim();
    if (!trimmed || streaming) return;
    const contextPrefixes = inlineTokens.map((t) =>
      t.kind === "mention" ? `[Focus: ${t.label.slice(1)}]` : t.label
    );
    const fileNote = attachments.length > 0 ? `[Attached: ${attachments.join(", ")}]` : "";
    const composed = [contextPrefixes.join(" "), fileNote, trimmed].filter(Boolean).join("\n");
    onSubmit(composed, { modeOverride: selectedCategory ?? activeMode });
  }

  function applySuggestion(prompt: string, cat: CategoryKey) {
    onModeChange(cat);
    setModeMenuKey(cat);
    onPromptChange(prompt);
    window.requestAnimationFrame(() => {
      const el = textareaRef.current;
      if (!el) return;
      el.focus();
      el.setSelectionRange(prompt.length, prompt.length);
    });
  }

  const activeModeOpt =
    MODE_OPTIONS.find((m) => m.key === modeMenuKey) ?? MODE_OPTIONS[0]!;
  const ActiveModeIcon = activeModeOpt.icon;
  const suggestions = selectedCategory ? CATEGORY_SUGGESTIONS[selectedCategory] : null;
  const visibleDrawerChips = drawerExpanded ? activeChips : activeChips.slice(0, 3);
  const hiddenChipCount = Math.max(0, activeChips.length - visibleDrawerChips.length);

  return (
    <div className="mx-auto flex min-h-full w-full max-w-[720px] flex-col justify-center px-1 sm:px-4 py-6 sm:py-10">
      <div className="flex flex-col gap-7 sm:gap-8">
        {/* Greeting */}
        <header className="flex items-center justify-between gap-4">
          <div className="space-y-1.5 text-center sm:text-left min-w-0 flex-1">
            <div className="inline-flex items-center gap-2 text-[var(--ink-2)]">
              <Sparkles className="h-4 w-4 text-[var(--accent)] shrink-0" aria-hidden="true" />
              <h2 className="text-[15px] sm:text-[17px] font-semibold leading-snug">
                Hi, {firstName}
              </h2>
            </div>
            <h1 className="headline text-[28px] sm:text-[36px] font-extrabold tracking-tight leading-[1.12] text-[var(--ink)]">
              Where should we start?
            </h1>
          </div>
          <HairlineFigure
            name="terminal"
            size="sm"
            label="Interactive AI Architect terminal"
            className="hidden sm:block !mx-0 !w-[144px] shrink-0"
          />
        </header>

        {/* Composer Card */}
        <div ref={menusRef} className="relative w-full space-y-2">
          {lowQuotaBanner}

          {/* Inline @mention / /command Typeahead Popover */}
          {activeTrigger && (
            <div
              role="listbox"
              aria-label={activeTrigger.char === "@" ? "Mention role focus" : "Slash commands"}
              className="w-full rounded-[var(--r-lg)] border border-[var(--line-mid)] bg-[var(--surface)] p-1.5 shadow-[var(--sh-lg)] space-y-0.5"
            >
              {activeTrigger.items.map((item, idx) => {
                const active = idx === typeaheadIdx;
                return (
                  <button
                    key={item.id}
                    type="button"
                    role="option"
                    aria-selected={active}
                    onMouseDown={(ev) => {
                      ev.preventDefault();
                      applyTriggerSelection(item);
                    }}
                    className={`flex w-full items-center justify-between gap-2 rounded-[var(--r-sm)] px-2.5 py-2 text-left text-xs transition-colors cursor-pointer ${
                      active
                        ? "bg-[var(--active)] text-[var(--ink)]"
                        : "text-[var(--ink-2)] hover:bg-[var(--hover)]"
                    }`}
                  >
                    <span className="font-bold text-[var(--ink)] truncate">{item.label}</span>
                    <span className="text-[11px] text-[var(--ink-3)] truncate">{item.description}</span>
                  </button>
                );
              })}
            </div>
          )}

          <form
            onSubmit={(ev) => {
              ev.preventDefault();
              handleSend();
            }}
            className="rounded-[var(--r-lg)] border border-[var(--line-mid)] bg-[var(--surface)] shadow-[var(--sh)] transition-[border-color,box-shadow] duration-150 focus-within:border-[var(--accent)] focus-within:ring-2 focus-within:ring-[var(--focus)]/20"
          >
            {/* Header row with @ Reference menu */}
            <div className="flex items-start gap-2 px-3.5 pt-3 pb-1">
              <textarea
                ref={textareaRef}
                rows={3}
                value={promptInput}
                onChange={(ev) => onPromptChange(ev.target.value)}
                onKeyDown={(ev) => {
                  if (activeTrigger) {
                    if (ev.key === "ArrowDown") {
                      ev.preventDefault();
                      setTypeaheadIdx((i) => (i + 1) % activeTrigger.items.length);
                      return;
                    }
                    if (ev.key === "ArrowUp") {
                      ev.preventDefault();
                      setTypeaheadIdx((i) => (i - 1 + activeTrigger.items.length) % activeTrigger.items.length);
                      return;
                    }
                    if (ev.key === "Enter" || ev.key === "Tab") {
                      ev.preventDefault();
                      const picked = activeTrigger.items[typeaheadIdx];
                      if (picked) applyTriggerSelection(picked);
                      return;
                    }
                  }
                  if (ev.key === "Enter" && !ev.shiftKey) {
                    ev.preventDefault();
                    handleSend();
                  }
                }}
                placeholder="Ask anything (type @ for role focus or / for commands)"
                aria-label="Ask anything"
                className="min-h-[84px] max-h-56 flex-1 min-w-0 resize-none bg-transparent text-base sm:text-[14.5px] leading-relaxed text-[var(--ink)] placeholder:text-[var(--ink-3)] focus:outline-none"
              />

              <div className="relative shrink-0">
                <button
                  type="button"
                  aria-label="Reference a role focus"
                  aria-expanded={isMentionMenuOpen}
                  onClick={() => {
                    setIsMentionMenuOpen((o) => !o);
                    setIsModeMenuOpen(false);
                    setIsSettingsMenuOpen(false);
                  }}
                  className="inline-flex h-9 w-9 sm:h-8 sm:w-8 items-center justify-center rounded-lg text-[var(--ink-3)] hover:bg-[var(--hover)] hover:text-[var(--ink)] focus-visible:outline-2 focus-visible:outline-[var(--focus)] transition-colors cursor-pointer"
                >
                  <AtSign className="h-4 w-4" />
                </button>
                {isMentionMenuOpen && (
                  <div
                    role="menu"
                    aria-label="Insert role focus"
                    className="absolute right-0 top-10 z-40 w-60 rounded-[var(--r)] border border-[var(--line-mid)] bg-[var(--surface)] p-1.5 shadow-[var(--sh-xl)] space-y-0.5"
                  >
                    {MENTION_ITEMS.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          addInlineToken(`mention:${item.id}`, `@${item.label}`, "mention");
                          setIsMentionMenuOpen(false);
                          textareaRef.current?.focus();
                        }}
                        className="flex w-full flex-col items-start rounded-[var(--r-sm)] px-2.5 py-2 text-left hover:bg-[var(--hover)] cursor-pointer transition-colors"
                      >
                        <span className="text-xs font-bold text-[var(--ink)]">{item.label}</span>
                        <span className="text-[10.5px] text-[var(--ink-3)]">{item.role}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Expandable Active Chips / Attachments Drawer */}
            {activeChips.length > 0 && (
              <div className="mx-3.5 mb-1.5 flex flex-wrap items-center gap-1.5 rounded-[var(--r)] border border-[var(--line-soft)] bg-[var(--paper-2)]/75 px-2.5 py-1.5">
                {visibleDrawerChips.map((chip) => (
                  <span
                    key={chip.id}
                    className="inline-flex max-w-[200px] items-center gap-1 rounded-full border border-[var(--line-mid)] bg-[var(--surface)] px-2 py-0.5 text-[11px] font-semibold text-[var(--ink)]"
                  >
                    <span className="truncate">{chip.label}</span>
                    <button
                      type="button"
                      onClick={chip.onRemove}
                      aria-label={`Remove ${chip.label}`}
                      className="inline-flex h-4 w-4 items-center justify-center rounded-full text-[var(--ink-3)] hover:bg-[var(--hover)] hover:text-[var(--ink)] cursor-pointer shrink-0"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                ))}
                {activeChips.length > 3 && (
                  <button
                    type="button"
                    onClick={() => setDrawerExpanded((e) => !e)}
                    className="inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 text-[10.5px] font-bold text-[var(--accent)] hover:bg-[var(--hover)] cursor-pointer"
                  >
                    {drawerExpanded ? (
                      <>
                        Less <ChevronUp className="h-3 w-3" />
                      </>
                    ) : (
                      <>
                        +{hiddenChipCount} more <ChevronDown className="h-3 w-3" />
                      </>
                    )}
                  </button>
                )}
              </div>
            )}

            {/* Footer Toolbar */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--line-soft)] px-3 py-2">
              <div className="flex items-center gap-1">
                {/* Mode dropdown */}
                <div className="relative">
                  <button
                    type="button"
                    aria-haspopup="menu"
                    aria-expanded={isModeMenuOpen}
                    onClick={() => {
                      setIsModeMenuOpen((o) => !o);
                      setIsSettingsMenuOpen(false);
                      setIsMentionMenuOpen(false);
                    }}
                    className="inline-flex min-h-[38px] sm:min-h-0 sm:h-8 items-center gap-1.5 rounded-[var(--r-sm)] px-2.5 text-xs font-semibold text-[var(--ink-2)] hover:bg-[var(--hover)] hover:text-[var(--ink)] focus-visible:outline-2 focus-visible:outline-[var(--focus)] transition-colors cursor-pointer"
                  >
                    <ActiveModeIcon className="h-3.5 w-3.5 text-[var(--accent)] shrink-0" />
                    <span>{activeModeOpt.label}</span>
                    <ChevronDown className="h-3.5 w-3.5 opacity-60 shrink-0" />
                  </button>
                  {isModeMenuOpen && (
                    <div
                      role="menu"
                      aria-label="Select chat mode"
                      className="absolute left-0 bottom-10 z-40 w-52 rounded-[var(--r)] border border-[var(--line-mid)] bg-[var(--surface)] p-1.5 shadow-[var(--sh-xl)] space-y-0.5"
                    >
                      {MODE_OPTIONS.map((opt) => {
                        const OptIcon = opt.icon;
                        const checked =
                          opt.key === "harness"
                            ? harnessMode
                            : opt.key === "eco"
                              ? tier === "eco"
                              : opt.key === "oneshot"
                                ? tier === "oneshot"
                                : modeMenuKey === opt.key;
                        return (
                          <React.Fragment key={opt.key}>
                            {opt.dividerBefore && (
                              <div className="my-1 border-t border-[var(--line-soft)]" />
                            )}
                            <button
                              type="button"
                              role="menuitem"
                              onClick={() => {
                                if (opt.key === "harness") {
                                  onToggleHarness();
                                } else if (opt.key === "eco") {
                                  onTierChange(tier === "eco" ? "architect" : "eco");
                                } else if (opt.key === "oneshot") {
                                  onTierChange(tier === "oneshot" ? "architect" : "oneshot");
                                } else {
                                  setModeMenuKey(opt.key);
                                  if (opt.key !== "auto") {
                                    onModeChange(opt.key);
                                  }
                                }
                                setIsModeMenuOpen(false);
                                window.setTimeout(() => textareaRef.current?.focus(), 40);
                              }}
                              className="flex w-full items-center justify-between gap-2 rounded-[var(--r-sm)] px-2.5 py-2 text-xs font-medium text-[var(--ink)] hover:bg-[var(--hover)] cursor-pointer transition-colors"
                            >
                              <span className="inline-flex items-center gap-2">
                                <OptIcon className="h-3.5 w-3.5 text-[var(--ink-3)]" />
                                <span>{opt.label}</span>
                              </span>
                              {checked && <Check className="h-3.5 w-3.5 text-[var(--accent)]" />}
                            </button>
                          </React.Fragment>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Reasoning tier selector (RoleLoop token-saver tiers) */}
                <label className="relative inline-flex items-center">
                  <span className="sr-only">Reasoning tier</span>
                  <select
                    aria-label="Reasoning tier"
                    value={tier}
                    onChange={(ev) => onTierChange(ev.target.value as ArchitectTier)}
                    className="min-h-[38px] sm:min-h-0 sm:h-8 max-w-[160px] sm:max-w-[200px] appearance-none rounded-[var(--r-sm)] border border-[var(--line-soft)] bg-[var(--paper-2)]/70 pl-2 pr-6 text-base sm:text-[11px] font-semibold text-[var(--ink)] focus-visible:outline-2 focus-visible:outline-[var(--focus)] cursor-pointer"
                  >
                    {ARCHITECT_TIER_ORDER.map((tid) => (
                      <option key={tid} value={tid}>
                        {ARCHITECT_TIER_CONFIGS[tid].label}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="pointer-events-none absolute right-1.5 h-3 w-3 text-[var(--ink-3)]" />
                </label>
                <span className="hidden sm:inline-flex items-center rounded-[var(--r-sm)] border border-[var(--accent)]/25 bg-[var(--accent)]/10 px-2 py-0.5 text-[10.5px] font-semibold text-[var(--accent)] whitespace-nowrap">
                  {ARCHITECT_TIER_CONFIGS[tier].badge}
                </span>

                {/* Settings dropdown */}
                <div className="relative">
                  <button
                    type="button"
                    aria-haspopup="menu"
                    aria-expanded={isSettingsMenuOpen}
                    onClick={() => {
                      setIsSettingsMenuOpen((o) => !o);
                      setIsModeMenuOpen(false);
                      setIsMentionMenuOpen(false);
                    }}
                    className="inline-flex min-h-[38px] sm:min-h-0 sm:h-8 items-center gap-1.5 rounded-[var(--r-sm)] px-2.5 text-xs font-semibold text-[var(--ink-2)] hover:bg-[var(--hover)] hover:text-[var(--ink)] focus-visible:outline-2 focus-visible:outline-[var(--focus)] transition-colors cursor-pointer"
                  >
                    <Settings className="h-3.5 w-3.5 shrink-0" />
                    <span className="hidden sm:inline">Settings</span>
                    <ChevronDown className="h-3.5 w-3.5 opacity-60 shrink-0" />
                  </button>
                  {isSettingsMenuOpen && (
                    <div
                      role="menu"
                      aria-label="Composer settings"
                      className="absolute left-0 bottom-10 z-40 w-56 rounded-[var(--r)] border border-[var(--line-mid)] bg-[var(--surface)] p-1.5 shadow-[var(--sh-xl)] space-y-0.5"
                    >
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setIsSettingsMenuOpen(false);
                          onManageKeys();
                        }}
                        className="flex w-full items-center gap-2 rounded-[var(--r-sm)] px-2.5 py-2 text-xs font-medium text-[var(--ink)] hover:bg-[var(--hover)] cursor-pointer"
                      >
                        <KeyRound className="h-3.5 w-3.5 text-[var(--ink-3)]" />
                        Manage AI Keys
                      </button>
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          onToggleAttachProject();
                          setIsSettingsMenuOpen(false);
                        }}
                        className="flex w-full items-center justify-between gap-2 rounded-[var(--r-sm)] px-2.5 py-2 text-xs font-medium text-[var(--ink)] hover:bg-[var(--hover)] cursor-pointer"
                      >
                        <span>Attach Active Project</span>
                        {attachActiveProject && <Check className="h-3.5 w-3.5 text-[var(--accent)]" />}
                      </button>
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          onToggleLocalOllama();
                          setIsSettingsMenuOpen(false);
                        }}
                        className="flex w-full items-center justify-between gap-2 rounded-[var(--r-sm)] px-2.5 py-2 text-xs font-medium text-[var(--ink)] hover:bg-[var(--hover)] cursor-pointer"
                      >
                        <span>Local Ollama (Laptop)</span>
                        {useLocalOllama && <Check className="h-3.5 w-3.5 text-[var(--accent)]" />}
                      </button>
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          onPromptChange(ARCHITECT_GOAL_TEMPLATE);
                          setIsSettingsMenuOpen(false);
                          textareaRef.current?.focus();
                        }}
                        className="flex w-full items-center gap-2 rounded-[var(--r-sm)] px-2.5 py-2 text-xs font-medium text-[var(--ink)] hover:bg-[var(--hover)] cursor-pointer"
                      >
                        <Sparkles className="h-3.5 w-3.5 text-[var(--ink-3)]" />
                        Insert Goal Template
                      </button>
                      <div className="my-1 border-t border-[var(--line-soft)]" />
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setIsSettingsMenuOpen(false);
                          setShowShortcuts(true);
                        }}
                        className="flex w-full items-center gap-2 rounded-[var(--r-sm)] px-2.5 py-2 text-xs font-medium text-[var(--ink)] hover:bg-[var(--hover)] cursor-pointer"
                      >
                        <Keyboard className="h-3.5 w-3.5 text-[var(--ink-3)]" />
                        Keyboard Shortcuts
                      </button>
                    </div>
                  )}
                </div>

                {/* Attach context label */}
                <input
                  ref={fileInputRef}
                  type="file"
                  multiple
                  className="hidden"
                  onChange={(ev) => {
                    const names = Array.from(ev.target.files ?? []).map((f) => f.name);
                    if (names.length > 0) {
                      setAttachments((prev) => Array.from(new Set([...prev, ...names])).slice(0, 8));
                    }
                    ev.target.value = "";
                  }}
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  aria-label="Attach filename context"
                  title="Attach file label"
                  className="inline-flex min-h-[38px] min-w-[38px] sm:min-h-0 sm:min-w-0 sm:h-8 sm:w-8 items-center justify-center rounded-[var(--r-sm)] text-[var(--ink-3)] hover:bg-[var(--hover)] hover:text-[var(--ink)] focus-visible:outline-2 focus-visible:outline-[var(--focus)] transition-colors cursor-pointer"
                >
                  <Paperclip className="h-3.5 w-3.5" />
                </button>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={toggleDictation}
                  aria-label={dictating ? "Stop voice dictation" : "Start voice dictation"}
                  aria-pressed={dictating}
                  className={`inline-flex h-10 w-10 sm:h-8 sm:w-8 items-center justify-center rounded-[var(--r)] border transition-colors focus-visible:outline-2 focus-visible:outline-[var(--focus)] cursor-pointer ${
                    dictating
                      ? "border-[var(--danger)]/40 bg-[var(--danger)]/10 text-[var(--danger)]"
                      : "border-[var(--line-soft)] bg-[var(--paper-2)] text-[var(--ink-2)] hover:text-[var(--ink)]"
                  }`}
                >
                  {dictating ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
                </button>

                {streaming ? (
                  <button
                    type="button"
                    onClick={onStopStreaming}
                    aria-label="Stop generating"
                    className="inline-flex h-10 sm:h-8 items-center gap-1.5 rounded-[var(--r)] border border-[var(--danger)]/40 bg-[var(--danger)]/12 px-3 text-xs font-bold text-[var(--danger)] hover:bg-[var(--danger)]/20 cursor-pointer active:scale-[0.98]"
                  >
                    <Square className="h-3 w-3 fill-current" />
                    Stop
                  </button>
                ) : (
                  <button
                    type="submit"
                    disabled={!promptInput.trim()}
                    aria-label="Send message"
                    className="inline-flex h-10 w-10 sm:h-8 sm:w-8 items-center justify-center rounded-[var(--r)] bg-[var(--accent)] text-[var(--accent-fg)] shadow-[var(--sh-sm)] hover:opacity-92 active:scale-[0.96] disabled:opacity-35 disabled:cursor-not-allowed focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus)] transition-[opacity,transform] cursor-pointer"
                  >
                    <ArrowUp className="h-4 w-4" />
                  </button>
                )}
              </div>
            </div>
          </form>

          {voiceNotice && (
            <p role="status" className="px-1 text-[11px] font-medium text-[var(--ink-3)]">
              {voiceNotice}
            </p>
          )}
        </div>

        {/* Centered 4 Category Toggle Pills */}
        <div className="space-y-5 px-1 sm:px-3">
          <div
            role="group"
            aria-label="Category"
            className="flex flex-wrap items-center justify-center gap-2"
          >
            {CATEGORIES.map((cat) => {
              const Icon = cat.icon;
              const active = selectedCategory === cat.key;
              return (
                <button
                  key={cat.key}
                  type="button"
                  aria-pressed={active}
                  onClick={() => {
                    const next = active ? null : cat.key;
                    setSelectedCategory(next);
                    if (next) {
                      onModeChange(next);
                      setModeMenuKey(next);
                    }
                  }}
                  className={`inline-flex min-h-[42px] items-center gap-1.5 rounded-full border px-4 py-2 text-xs sm:text-[13px] font-semibold transition-[background-color,border-color,color,transform] active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-[var(--focus)] cursor-pointer ${
                    active
                      ? "border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-fg)] shadow-[var(--sh-sm)]"
                      : "border-[var(--line-mid)] bg-[var(--surface)] text-[var(--ink-2)] hover:border-[var(--ink-3)] hover:text-[var(--ink)]"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" />
                  <span>{cat.label}</span>
                </button>
              );
            })}
          </div>

          {/* 4 Clickable Suggestion Cards Matching Active Category */}
          {suggestions && selectedCategory && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {suggestions.map((suggestion) => (
                <button
                  key={suggestion.heading}
                  type="button"
                  onClick={() => applySuggestion(suggestion.prompt, selectedCategory)}
                  className="group rounded-[var(--r-lg)] border border-[var(--line-soft)] bg-[var(--paper-2)]/80 hover:border-[var(--accent)]/45 hover:bg-[var(--surface)] p-3.5 text-left transition-[background-color,border-color,transform] active:scale-[0.985] focus-visible:outline-2 focus-visible:outline-[var(--focus)] cursor-pointer space-y-0.5"
                >
                  <h4 className="text-[13px] font-bold text-[var(--ink)] group-hover:text-[var(--accent)] transition-colors">
                    {suggestion.heading}
                  </h4>
                  <p className="text-[11.5px] leading-relaxed text-[var(--ink-3)]">
                    {suggestion.body}
                  </p>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Recent Conversations */}
        {recentThreads.length > 0 && (
          <div className="border-t border-[var(--line-soft)] pt-5">
            <div className="mb-2 flex items-center justify-between gap-2">
              <p className="text-[10.5px] font-bold uppercase tracking-[0.08em] text-[var(--ink-3)]">
                Recent Conversations
              </p>
              <button
                type="button"
                onClick={onSeeMoreThreads}
                className="inline-flex items-center gap-1 text-[11px] font-bold text-[var(--accent)] hover:underline cursor-pointer"
              >
                See More
                <ArrowRight className="h-3 w-3" />
              </button>
            </div>
            <div className="space-y-1">
              {recentThreads.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => onSelectThread(t.id)}
                  className="flex w-full items-center justify-between gap-3 rounded-[var(--r-sm)] px-2.5 py-2 text-left hover:bg-[var(--hover)] active:scale-[0.99] transition-[background-color,transform] cursor-pointer"
                >
                  <span className="min-w-0 truncate text-xs font-medium text-[var(--ink)]">
                    {t.title}
                  </span>
                  <span className="shrink-0 font-mono text-[10px] text-[var(--ink-3)]">
                    {formatRelativeTime(t.updatedAt)}
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Keyboard shortcuts modal */}
      {showShortcuts && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Keyboard shortcuts"
          onClick={() => setShowShortcuts(false)}
          className="fixed inset-0 z-[140] flex items-center justify-center bg-[#0b0d1f]/50 p-4 backdrop-blur-[2px]"
        >
          <div
            onClick={(ev) => ev.stopPropagation()}
            className="w-full max-w-sm rounded-[var(--r-lg)] border border-[var(--line-mid)] bg-[var(--surface)] p-4 shadow-[var(--sh-xl)] space-y-3"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-[var(--ink)]">Keyboard Shortcuts</h3>
              <button
                type="button"
                aria-label="Close shortcuts"
                onClick={() => setShowShortcuts(false)}
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[var(--ink-3)] hover:bg-[var(--hover)] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-2 text-xs text-[var(--ink-2)]">
              {[
                ["Enter", "Send prompt"],
                ["Shift + Enter", "New line"],
                ["@", "Mention a RoleLoop focus role"],
                ["/", "Open slash commands"],
                ["↑ / ↓ / Tab", "Navigate & accept suggestion"],
                ["Esc", "Close open menus"],
              ].map(([k, desc]) => (
                <div key={k} className="flex items-center justify-between gap-2">
                  <span>{desc}</span>
                  <kbd className="rounded border border-[var(--line-mid)] bg-[var(--paper-2)] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[var(--ink)]">
                    {k}
                  </kbd>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
