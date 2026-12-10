"use client";

import React, { useMemo, useRef } from "react";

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

  return (
    <div
      className={`rl-code-box flex w-full bg-[#1E1E1E] text-[#D4D4D4] font-mono overflow-hidden ${className}`}
    >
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
        className="rl-code-textarea w-full min-w-0 bg-[#1E1E1E] text-[#D4D4D4] py-3 px-2.5 sm:px-3 text-xs leading-6 font-mono whitespace-pre-wrap break-words overflow-y-auto overflow-x-hidden focus:outline-none resize-y"
      />
    </div>
  );
}
