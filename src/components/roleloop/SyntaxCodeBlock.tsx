"use client";

import React, { useMemo, useState } from "react";
import { Check, Copy } from "lucide-react";
import {
  detectLanguageFromCode,
  formatLanguageBadge,
  SYNTAX_TOKEN_COLORS,
  tokenizeCodeLine,
} from "../../lib/syntax-highlight";

export interface SyntaxCodeBlockProps {
  code: string;
  language?: string;
  title?: string;
  showLineNumbers?: boolean;
  showHeader?: boolean;
  maxHeightClass?: string;
  className?: string;
}

/**
 * Clean macOS-style dark syntax-highlighted code window with strict 1-line-per-line
 * horizontal scrolling, crisp line numbers, and 1-tap Copy.
 */
export function SyntaxCodeBlock({
  code,
  language,
  title,
  showLineNumbers = true,
  showHeader = true,
  maxHeightClass = "max-h-[380px]",
  className = "",
}: SyntaxCodeBlockProps) {
  const [copied, setCopied] = useState(false);

  const detectedLang = useMemo(
    () => detectLanguageFromCode(code, language),
    [code, language]
  );
  const badgeLabel = useMemo(
    () => title || formatLanguageBadge(language, code),
    [title, language, code]
  );

  const lines = useMemo(() => (code || "").replace(/\r\n/g, "\n").split("\n"), [code]);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard blocked in restricted contexts
    }
  }

  return (
    <div
      className={`rounded-[12px] border border-[#2E3044] bg-[#1A1B26] text-[#E2E8F0] overflow-hidden shadow-[0_8px_24px_rgba(0,0,0,0.22)] ${className}`}
    >
      {showHeader && (
        <div className="flex items-center justify-between gap-2 px-3.5 py-2 bg-[#1F202E] border-b border-[#2E3044]">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="inline-flex items-center gap-1.5 shrink-0" aria-hidden="true">
              <span className="h-2.5 w-2.5 rounded-full bg-[#FF5F56]" />
              <span className="h-2.5 w-2.5 rounded-full bg-[#FFBD2E]" />
              <span className="h-2.5 w-2.5 rounded-full bg-[#27C93F]" />
            </span>
            <span className="font-mono text-[11px] font-bold tracking-[0.08em] uppercase text-[#94A3B8] truncate">
              {badgeLabel}
            </span>
          </div>
          <button
            type="button"
            onClick={() => void handleCopy()}
            aria-label={copied ? "Code copied" : "Copy code"}
            className="inline-flex items-center gap-1 rounded-[6px] border border-[#3B3E58] bg-[#25273A] hover:bg-[#2F324A] active:scale-[0.98] px-2.5 py-1 text-[11px] font-semibold text-[#E2E8F0] transition-colors cursor-pointer shrink-0"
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
      )}

      <div className={`rl-code-scroll overflow-x-hidden overflow-y-auto ${maxHeightClass}`}>
        <pre className="py-3 px-3 sm:px-3.5 text-[12px] sm:text-[12.5px] leading-6 font-mono whitespace-pre-wrap break-words [overflow-wrap:anywhere] m-0">
          {lines.map((line, idx) => {
            const tokens = tokenizeCodeLine(line, detectedLang);
            return (
              <div key={idx} className="flex items-baseline min-w-0">
                {showLineNumbers && (
                  <span
                    aria-hidden="true"
                    className="select-none shrink-0 w-8 pr-3 text-right text-[11px] text-[#565F89] tabular-nums"
                  >
                    {idx + 1}
                  </span>
                )}
                <span className="flex-1 min-w-0">
                  {tokens.length === 0 ? (
                    " "
                  ) : (
                    tokens.map((tok, tIdx) => (
                      <span
                        key={tIdx}
                        style={{
                          color: SYNTAX_TOKEN_COLORS[tok.type],
                          fontStyle: tok.type === "comment" ? "italic" : undefined,
                        }}
                      >
                        {tok.value}
                      </span>
                    ))
                  )}
                </span>
              </div>
            );
          })}
        </pre>
      </div>
    </div>
  );
}
