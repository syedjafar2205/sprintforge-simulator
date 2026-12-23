"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { Check, Copy } from "lucide-react";
import {
  detectLanguageFromCode,
  formatLanguageBadge,
  SYNTAX_TOKEN_COLORS,
  tokenizeCodeLine,
} from "../../lib/syntax-highlight";

export function insertEditorSnippet(
  value: string,
  start: number,
  end: number,
  snippet: string,
  cursorOffset?: number
): { nextValue: string; nextCursor: number } {
  const safeStart = Math.max(0, Math.min(start, value.length));
  const safeEnd = Math.max(safeStart, Math.min(end, value.length));
  const nextValue = value.slice(0, safeStart) + snippet + value.slice(safeEnd);
  const offset = typeof cursorOffset === "number" ? cursorOffset : snippet.length;
  return {
    nextValue,
    nextCursor: safeStart + Math.max(0, Math.min(offset, snippet.length)),
  };
}

const MOBILE_QUICK_KEYS: Array<{ label: string; snippet: string; offset?: number; aria: string }> = [
  { label: "Tab", snippet: "  ", aria: "Insert 2-space indent" },
  { label: "()", snippet: "()", offset: 1, aria: "Insert parentheses" },
  { label: "{}", snippet: "{}", offset: 1, aria: "Insert curly braces" },
  { label: "[]", snippet: "[]", offset: 1, aria: "Insert square brackets" },
  { label: "\"\"", snippet: "\"\"", offset: 1, aria: "Insert quotes" },
  { label: ":", snippet: ":", aria: "Insert colon" },
  { label: ";", snippet: ";", aria: "Insert semicolon" },
  { label: "=", snippet: "=", aria: "Insert equals sign" },
  { label: "->", snippet: "->", aria: "Insert arrow" },
];

const IDE_FONT_PRESETS = [
  { key: "sm", label: "Compact", px: 11.5, lh: 18 },
  { key: "md", label: "Standard", px: 12.5, lh: 20 },
  { key: "lg", label: "Comfort", px: 14, lh: 22 },
] as const;

const IDE_FONT_STORAGE_KEY = "roleloop_ide_font_idx";

export interface CodeEditorBoxProps {
  id?: string;
  value: string;
  onChange: (next: string) => void;
  onRun?: () => void;
  onPasteChars?: (chars: number) => void;
  disablePaste?: boolean;
  onPasteBlocked?: () => void;
  rows?: number;
  placeholder?: string;
  ariaLabel?: string;
  language?: string;
  title?: string;
  showWindowChrome?: boolean;
  className?: string;
}

/**
 * Browser-native syntax-highlighted code editor with macOS-style dark window header,
 * strict 1-line-per-line horizontal scroll, line numbers, Tab/Shift+Tab indentation,
 * Ctrl/Cmd+Enter run shortcut, and zero external dependencies.
 */
export function CodeEditorBox({
  id,
  value,
  onChange,
  onRun,
  onPasteChars,
  disablePaste = false,
  onPasteBlocked,
  rows = 10,
  placeholder,
  ariaLabel = "Code editor",
  language,
  title,
  showWindowChrome = true,
  className = "",
}: CodeEditorBoxProps) {
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const highlightRef = useRef<HTMLPreElement | null>(null);
  const lastPasteTsRef = useRef<number>(0);
  const [copied, setCopied] = useState(false);
  const [activeLineIdx, setActiveLineIdx] = useState<number>(0);
  const [fontIdx, setFontIdx] = useState<number>(() => {
    if (typeof window === "undefined") return 1;
    try {
      const saved = Number(window.localStorage.getItem(IDE_FONT_STORAGE_KEY));
      if (saved >= 0 && saved < IDE_FONT_PRESETS.length) return saved;
    } catch {
      // ignore storage errors
    }
    return 1;
  });

  const [isCoarsePointer, setIsCoarsePointer] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") return;
    const mq = window.matchMedia("(pointer: coarse)");
    const sync = () => setIsCoarsePointer(mq.matches);
    sync();
    mq.addEventListener?.("change", sync);
    return () => mq.removeEventListener?.("change", sync);
  }, []);

  const rawPreset = IDE_FONT_PRESETS[fontIdx] ?? IDE_FONT_PRESETS[1];
  // Enforce >=16px on coarse touch devices so iOS Safari never auto-zooms & locks on tap
  const fontPreset = isCoarsePointer
    ? { ...rawPreset, px: Math.max(16, rawPreset.px), lh: Math.max(24, rawPreset.lh) }
    : rawPreset;

  function updateFontIdx(delta: number) {
    setFontIdx((prev) => {
      const next = Math.max(0, Math.min(IDE_FONT_PRESETS.length - 1, prev + delta));
      try {
        window.localStorage.setItem(IDE_FONT_STORAGE_KEY, String(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  }

  function updateActiveLine(el: HTMLTextAreaElement | null) {
    if (!el) return;
    const pos = el.selectionStart ?? 0;
    const before = el.value.slice(0, pos);
    const lineNum = before.split("\n").length - 1;
    setActiveLineIdx(lineNum);
  }

  const detectedLang = useMemo(
    () => detectLanguageFromCode(value || "", language),
    [value, language]
  );
  const badgeLabel = useMemo(
    () => title || formatLanguageBadge(language, value || ""),
    [title, language, value]
  );

  const codeLines = useMemo(() => (value || "").replace(/\r\n/g, "\n").split("\n"), [value]);

  const displayLineCount = useMemo(
    () => Math.max(rows, codeLines.length),
    [codeLines.length, rows]
  );

  const highlightedLines = useMemo(
    () => codeLines.map((line) => tokenizeCodeLine(line, detectedLang)),
    [codeLines, detectedLang]
  );

  function syncScroll() {
    const ta = textareaRef.current;
    if (!ta) return;
    if (highlightRef.current) {
      highlightRef.current.scrollTop = ta.scrollTop;
      highlightRef.current.scrollLeft = ta.scrollLeft;
    }
  }

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(value || "");
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard unavailable
    }
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
      if (onRun) {
        e.preventDefault();
        onRun();
      }
      return;
    }

    if (e.key === "Tab") {
      e.preventDefault();
      const el = e.currentTarget;
      const start = el.selectionStart ?? 0;
      const end = el.selectionEnd ?? 0;
      const indent = "  ";

      if (e.shiftKey) {
        const lineStart = value.lastIndexOf("\n", start - 1) + 1;
        if (value.slice(lineStart, lineStart + 2) === indent) {
          const next = value.slice(0, lineStart) + value.slice(lineStart + 2);
          onChange(next);
          requestAnimationFrame(() => {
            if (textareaRef.current) {
              const cursor = Math.max(lineStart, start - 2);
              textareaRef.current.setSelectionRange(cursor, cursor);
            }
          });
        }
        return;
      }

      const next = value.slice(0, start) + indent + value.slice(end);
      onChange(next);
      requestAnimationFrame(() => {
        if (textareaRef.current) {
          const pos = start + indent.length;
          textareaRef.current.setSelectionRange(pos, pos);
        }
      });
    }
  }

  function handleInsertQuickKey(snippet: string, offset?: number) {
    const el = textareaRef.current;
    const start = el?.selectionStart ?? value.length;
    const end = el?.selectionEnd ?? start;
    const { nextValue, nextCursor } = insertEditorSnippet(value, start, end, snippet, offset);
    onChange(nextValue);
    requestAnimationFrame(() => {
      if (textareaRef.current) {
        textareaRef.current.focus();
        textareaRef.current.setSelectionRange(nextCursor, nextCursor);
      }
    });
  }

  return (
    <div className={`rl-code-box flex flex-col w-full bg-[#1A1B26] text-[#E2E8F0] font-mono overflow-hidden ${className}`}>
      {showWindowChrome && (
        <div className="flex items-center justify-between gap-2 px-3 py-2 bg-[#1F202E] border-b border-[#2E3044]">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="inline-flex items-center gap-1.5 shrink-0" aria-hidden="true">
              <span className="h-2.5 w-2.5 rounded-full bg-[#FF5F56]" />
              <span className="h-2.5 w-2.5 rounded-full bg-[#FFBD2E]" />
              <span className="h-2.5 w-2.5 rounded-full bg-[#27C93F]" />
            </span>
            <span className="text-[11px] font-bold tracking-[0.08em] uppercase text-[#94A3B8] truncate">
              {badgeLabel}
            </span>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <div
              className="inline-flex items-center rounded-[6px] border border-[#3B3E58] bg-[#25273A] overflow-hidden"
              role="group"
              aria-label="Code font size"
            >
              <button
                type="button"
                onClick={() => updateFontIdx(-1)}
                disabled={fontIdx <= 0}
                aria-label="Decrease code font size"
                className="px-1.5 py-0.5 text-[10.5px] font-bold text-[#CBD5E1] hover:bg-[#2F324A] disabled:opacity-35 cursor-pointer"
              >
                A-
              </button>
              <span className="h-3 w-px bg-[#3B3E58]" aria-hidden="true" />
              <button
                type="button"
                onClick={() => updateFontIdx(1)}
                disabled={fontIdx >= IDE_FONT_PRESETS.length - 1}
                aria-label="Increase code font size"
                className="px-1.5 py-0.5 text-[10.5px] font-bold text-[#CBD5E1] hover:bg-[#2F324A] disabled:opacity-35 cursor-pointer"
              >
                A+
              </button>
            </div>
            <button
              type="button"
              onClick={() => void handleCopy()}
              aria-label={copied ? "Code copied" : "Copy code"}
              className="inline-flex items-center gap-1 rounded-[6px] border border-[#3B3E58] bg-[#25273A] hover:bg-[#2F324A] active:scale-[0.98] px-2.5 py-0.5 text-[11px] font-semibold text-[#E2E8F0] transition-colors cursor-pointer shrink-0"
            >
              {copied ? (
                <>
                  <Check className="h-3 w-3 text-[#86EFAC]" />
                  <span>Copied</span>
                </>
              ) : (
                <>
                  <Copy className="h-3 w-3 text-[#94A3B8]" />
                  <span>Copy</span>
                </>
              )}
            </button>
          </div>
        </div>
      )}

      <div className="flex w-full min-w-0 flex-1 relative bg-[#1A1B26]">
        {/* Continuous VS Code-style dark line-number gutter backdrop */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 left-0 w-[2.45rem] bg-[#161722] border-r border-[#2E3044] z-0"
        />
        <div className="relative flex-1 min-w-0">
          <pre
            ref={highlightRef}
            aria-hidden="true"
            style={{
              fontSize: `${fontPreset.px}px`,
              lineHeight: `${fontPreset.lh}px`,
            }}
            className="rl-code-pre pointer-events-none absolute inset-0 z-[1] m-0 py-3 pl-[2.95rem] pr-2.5 sm:pr-3 font-mono whitespace-pre-wrap break-words [overflow-wrap:anywhere] [tab-size:2] overflow-hidden md:whitespace-pre"
          >
            {Array.from({ length: displayLineCount }, (_, idx) => {
              const tokens = highlightedLines[idx];
              const isActive = idx === activeLineIdx;
              return (
                <div
                  key={idx}
                  style={{ minHeight: `${fontPreset.lh}px` }}
                  className={`relative ${
                    isActive ? "bg-[#6366F1]/12 rounded-r-[3px]" : ""
                  }`}
                >
                  <span
                    data-line-number={idx + 1}
                    style={{
                      left: "-2.95rem",
                      width: "2.45rem",
                      paddingRight: "0.45rem",
                      fontSize: "10.5px",
                      lineHeight: `${fontPreset.lh}px`,
                      color: isActive ? "#A5B4FC" : "#565F89",
                      fontWeight: isActive ? 700 : 500,
                    }}
                    className="pointer-events-none select-none absolute top-0 text-right tabular-nums"
                  >
                    {idx + 1}
                  </span>
                  {!tokens || tokens.length === 0 ? (
                    " "
                  ) : (
                    tokens.map((tok, tIdx) => (
                      <span
                        key={tIdx}
                        style={{
                          color: SYNTAX_TOKEN_COLORS[tok.type],
                          fontStyle: "normal",
                        }}
                      >
                        {tok.value}
                      </span>
                    ))
                  )}
                </div>
              );
            })}
          </pre>
          <textarea
            id={id}
            ref={textareaRef}
            rows={rows}
            value={value}
            style={{
              fontSize: `${fontPreset.px}px`,
              lineHeight: `${fontPreset.lh}px`,
            }}
            onClick={(e) => updateActiveLine(e.currentTarget)}
            onKeyUp={(e) => updateActiveLine(e.currentTarget)}
            onSelect={(e) => updateActiveLine(e.currentTarget)}
            onBeforeInput={(e) => {
              const native = e.nativeEvent as InputEvent;
              if (
                native.inputType === "insertFromPaste" ||
                native.inputType === "insertFromDrop"
              ) {
                if (disablePaste) {
                  e.preventDefault();
                  onPasteBlocked?.();
                  return;
                }
                const insertedLen = native.data?.length ?? 0;
                if (insertedLen > 0 && onPasteChars) {
                  lastPasteTsRef.current = Date.now();
                  onPasteChars(insertedLen);
                }
              }
            }}
            onChange={(e) => {
              const nextVal = e.target.value;
              const diff = nextVal.length - value.length;
              if (diff > 8 && Date.now() - lastPasteTsRef.current > 250) {
                if (disablePaste) {
                  onPasteBlocked?.();
                  return;
                }
                lastPasteTsRef.current = Date.now();
                onPasteChars?.(diff);
              }
              onChange(nextVal);
              updateActiveLine(e.currentTarget);
            }}
            onPaste={(e) => {
              if (disablePaste) {
                e.preventDefault();
                onPasteBlocked?.();
                return;
              }
              const text = e.clipboardData?.getData("text") ?? "";
              if (text.length > 0 && onPasteChars) {
                lastPasteTsRef.current = Date.now();
                onPasteChars(text.length);
              }
            }}
            onScroll={syncScroll}
            onKeyDown={handleKeyDown}
            placeholder={placeholder}
            aria-label={ariaLabel}
            spellCheck={false}
            autoCapitalize="none"
            autoCorrect="off"
            wrap="soft"
            className="rl-code-textarea rl-code-scroll relative z-10 block w-full min-w-0 bg-transparent text-transparent caret-[#FDE047] selection:bg-[#3554F5]/40 placeholder:text-[#565F89] py-3 pl-[2.95rem] pr-2.5 sm:pr-3 font-mono whitespace-pre-wrap break-words [overflow-wrap:anywhere] [tab-size:2] overflow-x-hidden md:whitespace-pre md:overflow-x-auto overflow-y-auto focus:outline-none resize-y"
          />
        </div>
      </div>

      {/* Mobile / Touch Quick Code Keys */}
      <div
        role="toolbar"
        aria-label="Mobile quick code symbols"
        className="flex md:hidden items-center gap-1.5 px-2.5 py-2 bg-[#161722] border-t border-[#2E3044] overflow-x-auto no-scrollbar"
      >
        {MOBILE_QUICK_KEYS.map((item) => (
          <button
            key={item.label}
            type="button"
            aria-label={item.aria}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => handleInsertQuickKey(item.snippet, item.offset)}
            className="inline-flex items-center justify-center shrink-0 min-h-[40px] min-w-[38px] rounded-[6px] border border-[#3B3E58] bg-[#25273A] active:bg-[#3554F5] active:text-white px-2.5 py-1.5 text-xs font-bold text-[#E2E8F0] cursor-pointer"
          >
            {item.label}
          </button>
        ))}
      </div>
    </div>
  );
}
