"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Clock, Search, Sparkles, X } from "lucide-react";
import {
  filterRoleLoopCatalog,
  getSmartAutocomplete,
  SMART_CHIP_KINDS,
} from "../../lib/smart-search";
import { AppIconTile } from "./AppIconTile";
import { SmartSearchInput } from "./SmartSearchInput";

const RECENT_KEY = "roleloop_smart_search_recent_v1";
const EXAMPLES = [
  "sql joins free",
  "ai studio postgres auth",
  "coding arena python easy",
  "system design redis cache",
  "backend rest api -java",
];

export const OPEN_SMART_SEARCH_EVENT = "roleloop:open-smart-search";

export function dispatchOpenSmartSearch(): void {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(OPEN_SMART_SEARCH_EVENT));
  }
}

export function SmartSearchPalette({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const barRef = useRef<HTMLDivElement>(null);
  const [query, setQuery] = useState("");
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [phIdx, setPhIdx] = useState(0);
  const [recent, setRecent] = useState<string[]>([]);

  useEffect(() => {
    if (!open) return;
    try {
      const raw = localStorage.getItem(RECENT_KEY);
      if (raw) {
        const arr = JSON.parse(raw);
        if (Array.isArray(arr)) setRecent(arr.filter((x): x is string => typeof x === "string").slice(0, 5));
      }
    } catch {
      // ignore storage errors
    }
    setQuery("");
    setSelectedIdx(0);
    const t = window.setTimeout(() => inputRef.current?.focus(), 40);
    return () => window.clearTimeout(t);
  }, [open]);

  useEffect(() => {
    if (!open || query) return;
    const t = window.setTimeout(() => setPhIdx((p) => (p + 1) % EXAMPLES.length), 3200);
    return () => window.clearTimeout(t);
  }, [open, query, phIdx]);

  const { items, parsed } = useMemo(() => filterRoleLoopCatalog(query), [query]);
  const ghost = useMemo(() => getSmartAutocomplete(query), [query]);

  useEffect(() => {
    setSelectedIdx(0);
  }, [query]);

  if (!open) return null;

  function saveRecent(v: string) {
    const clean = v.trim();
    if (!clean) return;
    const next = [clean, ...recent.filter((r) => r.toLowerCase() !== clean.toLowerCase())].slice(0, 5);
    setRecent(next);
    try {
      localStorage.setItem(RECENT_KEY, JSON.stringify(next));
    } catch {
      // ignore storage errors
    }
  }

  function goTo(href: string, searchText?: string) {
    if (searchText) saveRecent(searchText);
    onClose();
    router.push(href);
  }

  function askAiStudio() {
    const clean = query.trim();
    if (clean) {
      saveRecent(clean);
      try {
        sessionStorage.setItem("roleloop_ai_studio_prefill", clean);
      } catch {
        // ignore storage errors
      }
    }
    onClose();
    router.push("/ai-studio");
  }

  function handlePointerMove(e: React.PointerEvent<HTMLDivElement>) {
    const el = barRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const pct = Math.max(8, Math.min(92, ((e.clientX - r.left) / Math.max(1, r.width)) * 100));
    el.style.setProperty("--lq-x", `${pct.toFixed(1)}%`);
  }

  const totalActions = items.length + (query.trim() ? 1 : 0);

  function handleKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    const atEnd = e.currentTarget.selectionStart === query.length;
    if ((e.key === "Tab" || e.key === "ArrowRight") && ghost && atEnd) {
      e.preventDefault();
      setQuery(query + ghost + " ");
      return;
    }
    if (e.key === "Escape") {
      e.preventDefault();
      if (query) setQuery("");
      else onClose();
      return;
    }
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setSelectedIdx((i) => Math.min(Math.max(0, totalActions - 1), i + 1));
      return;
    }
    if (e.key === "ArrowUp") {
      e.preventDefault();
      setSelectedIdx((i) => Math.max(0, i - 1));
      return;
    }
    if (e.key === "Enter") {
      e.preventDefault();
      if (selectedIdx < items.length && items[selectedIdx]) {
        goTo(items[selectedIdx].href, query);
      } else if (query.trim()) {
        askAiStudio();
      }
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Smart Search"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-[150] flex items-start justify-center bg-[#0d0e1f]/55 backdrop-blur-sm p-3 sm:pt-[10vh]"
    >
      <div className="w-full max-w-[620px] space-y-2.5 rl-sheet-enter">
        {/* Liquid Glass Capsule */}
        <div
          ref={barRef}
          data-focused="true"
          onPointerMove={handlePointerMove}
          className="lq-bar flex items-center gap-2.5 !h-[54px]"
        >
          <Search className="h-[18px] w-[18px] shrink-0 text-[var(--accent)]" />
          <SmartSearchInput
            ref={inputRef}
            value={query}
            onValueChange={setQuery}
            ghost={ghost}
            onKeyDown={handleKeyDown}
            placeholder={`Try "${EXAMPLES[phIdx]}"`}
            aria-label="Smart search RoleLoop"
            className="h-full flex-1"
            inputClassName="h-full text-[15px] font-medium"
          />
          {query ? (
            <button
              type="button"
              onClick={() => setQuery("")}
              aria-label="Clear search"
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[var(--ink-3)] hover:bg-[var(--paper-2)] hover:text-[var(--ink)] cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={onClose}
              className="rl-kbd cursor-pointer shrink-0 !px-2"
              aria-label="Close search"
            >
              Esc
            </button>
          )}
        </div>

        {/* Results Panel */}
        <div className="overflow-hidden rounded-2xl border border-[var(--line-mid)] bg-[var(--surface)] shadow-[var(--sh-xl)] max-h-[min(64dvh,460px)] flex flex-col">
          {/* Understood-as smart chips */}
          {parsed.chips.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 border-b border-[var(--line-soft)] bg-[var(--paper)]/70 px-4 py-2 text-[11.5px] text-[var(--ink-3)]">
              <span className="font-semibold">Understood as</span>
              {parsed.chips.map((c, idx) => (
                <span
                  key={`${c.value}-${idx}`}
                  className="inline-flex items-center gap-1 rounded-full border border-[var(--line-soft)] bg-[var(--surface)] px-2 py-0.5 text-[11px] font-bold text-[var(--ink)]"
                >
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{
                      backgroundColor: c.negated
                        ? "#e11d48"
                        : SMART_CHIP_KINDS[c.type].lightTone,
                    }}
                  />
                  {c.negated ? "not " : ""}
                  {c.label}
                </span>
              ))}
              {ghost && (
                <span className="ml-auto hidden sm:inline font-mono text-[10px] text-[var(--ink-4)]">
                  Tab → {ghost}
                </span>
              )}
            </div>
          )}

          <div className="overflow-y-auto p-2 space-y-1 flex-1">
            {!query.trim() && recent.length > 0 && (
              <div className="pb-1.5 mb-1.5 border-b border-[var(--line-soft)]">
                <div className="flex items-center justify-between px-2.5 py-1 text-[10.5px] font-bold uppercase tracking-wider text-[var(--ink-3)]">
                  <span className="inline-flex items-center gap-1">
                    <Clock className="h-3 w-3" />
                    Recent
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setRecent([]);
                      try {
                        localStorage.removeItem(RECENT_KEY);
                      } catch {
                        // ignore
                      }
                    }}
                    className="text-[10.5px] font-semibold text-[var(--ink-4)] hover:text-[var(--ink)] cursor-pointer"
                  >
                    Clear
                  </button>
                </div>
                <div className="flex flex-wrap gap-1.5 px-2 pt-0.5">
                  {recent.map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => setQuery(r)}
                      className="rounded-full border border-[var(--line-soft)] bg-[var(--paper)] px-2.5 py-1 text-xs font-medium text-[var(--ink-2)] hover:border-[var(--accent)]/40 hover:text-[var(--ink)] cursor-pointer"
                    >
                      {r}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {items.length > 0 ? (
              items.map((item, idx) => {
                const active = idx === selectedIdx;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onMouseEnter={() => setSelectedIdx(idx)}
                    onClick={() => goTo(item.href, query)}
                    className={`w-full flex items-center justify-between gap-3 rounded-xl px-2.5 py-2 text-left transition-colors cursor-pointer ${
                      active ? "bg-[var(--active)]" : "hover:bg-[var(--hover)]"
                    }`}
                  >
                    <span className="flex items-center gap-3 min-w-0">
                      <AppIconTile name={item.icon} size={30} />
                      <span className="min-w-0">
                        <span className="block text-[13px] font-bold text-[var(--ink)] truncate">
                          {item.title}
                        </span>
                        <span className="block text-[11.5px] text-[var(--ink-3)] truncate">
                          {item.subtitle}
                        </span>
                      </span>
                    </span>
                    <span className="flex items-center gap-1.5 shrink-0">
                      {item.badge && (
                        <span className="rounded-full border border-[var(--line-soft)] bg-[var(--paper-2)] px-2 py-0.5 font-mono text-[10px] font-bold text-[var(--ink-2)]">
                          {item.badge}
                        </span>
                      )}
                      <ArrowRight className={`h-3.5 w-3.5 ${active ? "text-[var(--accent)]" : "text-[var(--ink-4)]"}`} />
                    </span>
                  </button>
                );
              })
            ) : (
              <div className="px-4 py-6 text-center text-xs text-[var(--ink-3)]">
                No direct tool matched &ldquo;{query}&rdquo; — send it to AI Studio below!
              </div>
            )}

            {query.trim() && (
              <button
                type="button"
                onMouseEnter={() => setSelectedIdx(items.length)}
                onClick={askAiStudio}
                className="btn-gloss mt-1 w-full !h-10 !justify-between !px-3.5 text-xs"
                data-tone="indigo"
              >
                <span className="inline-flex items-center gap-2 truncate">
                  <Sparkles className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">Ask AI Studio: &ldquo;{query.trim()}&rdquo;</span>
                </span>
                <ArrowRight className="h-3.5 w-3.5 shrink-0" />
              </button>
            )}
          </div>

          <div className="hidden sm:flex items-center justify-between border-t border-[var(--line-soft)] bg-[var(--paper)]/60 px-4 py-2 text-[11px] text-[var(--ink-3)]">
            <span className="inline-flex items-center gap-3">
              <span className="inline-flex items-center gap-1"><span className="rl-kbd">↑</span><span className="rl-kbd">↓</span> Navigate</span>
              <span className="inline-flex items-center gap-1"><span className="rl-kbd">Enter</span> Open</span>
              <span className="inline-flex items-center gap-1"><span className="rl-kbd">Tab</span> Complete</span>
            </span>
            <span>Try <code className="font-mono text-[10.5px]">sql -java</code></span>
          </div>
        </div>
      </div>
    </div>
  );
}
