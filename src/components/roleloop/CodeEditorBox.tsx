"use client";

import React, { useMemo, useRef } from "react";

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
  className?: string;
}

/**
 * Lightweight browser-native code editor with line numbers, Tab/Shift+Tab indentation,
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
  className = "",
}: CodeEditorBoxProps) {
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const gutterRef = useRef<HTMLDivElement | null>(null);

  const lineCount = useMemo(
    () => Math.max(rows, (value || "").split("\n").length),
    [value, rows]
  );

  function syncScroll() {
    if (textareaRef.current && gutterRef.current) {
      gutterRef.current.scrollTop = textareaRef.current.scrollTop;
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
    <div className={`rl-code-box flex flex-col w-full bg-[#1E1E1E] text-[#D4D4D4] font-mono overflow-hidden ${className}`}>
      <div className="flex w-full min-w-0 flex-1">
        <div
          ref={gutterRef}
          aria-hidden="true"
          className="select-none shrink-0 bg-[#181818] text-[#6E7681] border-r border-[#333] py-3 px-2 text-right text-[11px] leading-6 overflow-hidden"
          style={{ minWidth: "2.35rem" }}
        >
          {Array.from({ length: lineCount }, (_, idx) => (
            <div key={idx}>{idx + 1}</div>
          ))}
        </div>
        <textarea
          id={id}
          ref={textareaRef}
          rows={rows}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onPaste={(e) => {
            if (disablePaste) {
              e.preventDefault();
              onPasteBlocked?.();
              return;
            }
            const text = e.clipboardData?.getData("text") ?? "";
            if (text.length > 0 && onPasteChars) onPasteChars(text.length);
          }}
          onScroll={syncScroll}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          aria-label={ariaLabel}
          spellCheck={false}
          autoCapitalize="none"
          autoCorrect="off"
          wrap="soft"
          className="rl-code-textarea w-full min-w-0 bg-[#1E1E1E] text-[#D4D4D4] py-3 px-2.5 sm:px-3 text-sm sm:text-xs leading-6 font-mono whitespace-pre-wrap break-words overflow-y-auto overflow-x-hidden focus:outline-none resize-y"
        />
      </div>
      {/* Mobile / Touch Quick Code Keys */}
      <div
        role="toolbar"
        aria-label="Mobile quick code symbols"
        className="flex md:hidden items-center gap-1.5 px-2 py-1.5 bg-[#181818] border-t border-[#333] overflow-x-auto"
      >
        {MOBILE_QUICK_KEYS.map((item) => (
          <button
            key={item.label}
            type="button"
            aria-label={item.aria}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => handleInsertQuickKey(item.snippet, item.offset)}
            className="shrink-0 rounded border border-[#444] bg-[#252526] active:bg-[#37373d] px-2.5 py-1 text-xs font-bold text-[#E5E7EB] cursor-pointer"
          >
            {item.label}
          </button>
        ))}
      </div>
    </div>
  );
}
