"use client";

import React from "react";

export type LangIconId = "python" | "java" | "js" | "sql" | "html";

export interface LangIconOption {
  id: LangIconId;
  label: string;
  shortLabel: string;
  countLabel?: string;
}

export function LangSvgIcon({ id, className = "h-5 w-5" }: { id: LangIconId; className?: string }) {
  switch (id) {
    case "python":
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <rect x="2" y="2" width="20" height="20" rx="5" fill="#3776AB" />
          <path d="M12 5.5c-2.6 0-2.4 1.1-2.4 1.1v1.2h2.5v.4H8.5S6.5 8 6.5 10.7s1.7 2.6 1.7 2.6h1v-1.3s-.1-1.7 1.7-1.7h2.8s1.6 0 1.6-1.5V7c0-.1.2-1.5-3.3-1.5zm-1.4.9a.55.55 0 1 1 0 1.1.55.55 0 0 1 0-1.1z" fill="#FFFFFF" />
          <path d="M12 18.5c2.6 0 2.4-1.1 2.4-1.1v-1.2h-2.5v-.4h3.6s2 .2 2-2.5-1.7-2.6-1.7-2.6h-1V12s.1 1.7-1.7 1.7h-2.8s-1.6 0-1.6 1.5V17c0 .1-.2 1.5 3.3 1.5zm1.4-.9a.55.55 0 1 1 0-1.1.55.55 0 0 1 0 1.1z" fill="#FFD43B" />
        </svg>
      );
    case "java":
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <rect x="2" y="2" width="20" height="20" rx="5" fill="#EA580C" />
          <path d="M8 14.5c0 2 1.8 3.2 4 3.2s4-1.2 4-3.2V11H8v3.5zm8-2.5h1.2a1.3 1.3 0 0 1 0 2.6H16" fill="none" stroke="#FFFFFF" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M10.5 8.5c0-1 .8-1.3.8-2.2M13.5 8.5c0-1 .8-1.3.8-2.2" fill="none" stroke="#FED7AA" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      );
    case "js":
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <rect x="2" y="2" width="20" height="20" rx="5" fill="#FACC15" />
          <text x="12" y="16.5" textAnchor="middle" fontSize="10.5" fontWeight="900" fontFamily="monospace" fill="#16182E">
            JS
          </text>
        </svg>
      );
    case "sql":
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <rect x="2" y="2" width="20" height="20" rx="5" fill="#0F766E" />
          <ellipse cx="12" cy="8" rx="5.5" ry="2.2" fill="none" stroke="#FFFFFF" strokeWidth="1.6" />
          <path d="M6.5 8v8c0 1.2 2.5 2.2 5.5 2.2s5.5-1 5.5-2.2V8" fill="none" stroke="#FFFFFF" strokeWidth="1.6" />
          <path d="M6.5 12c0 1.2 2.5 2.2 5.5 2.2s5.5-1 5.5-2.2" fill="none" stroke="#99F6E4" strokeWidth="1.4" />
        </svg>
      );
    case "html":
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <rect x="2" y="2" width="20" height="20" rx="5" fill="#4F46E5" />
          <path d="M9.5 8.5 6 12l3.5 3.5M14.5 8.5 18 12l-3.5 3.5" fill="none" stroke="#FFFFFF" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
  }
}

export function LanguageIconBar({
  options,
  activeId,
  onSelect,
  orientation = "horizontal",
  compact = false,
  ariaLabel = "Select programming language",
}: {
  options: LangIconOption[];
  activeId: LangIconId;
  onSelect: (id: LangIconId) => void;
  orientation?: "horizontal" | "vertical";
  compact?: boolean;
  ariaLabel?: string;
}) {
  return (
    <div
      role="group"
      aria-label={ariaLabel}
      className={
        orientation === "vertical"
          ? "flex flex-row md:flex-col items-center gap-1.5 overflow-x-auto no-scrollbar md:overflow-visible py-0.5 max-w-full"
          : "flex flex-nowrap overflow-x-auto no-scrollbar sm:flex-wrap items-center gap-1.5 py-0.5 max-w-full"
      }
    >
      {options.map((opt) => {
        const active = opt.id === activeId;
        return (
          <button
            key={opt.id}
            type="button"
            title={opt.label}
            aria-label={opt.countLabel ? `${opt.shortLabel} (${opt.countLabel})` : opt.label}
            aria-pressed={active}
            onClick={() => onSelect(opt.id)}
            className={`shrink-0 inline-flex items-center justify-center gap-1.5 rounded-[8px] border transition-colors cursor-pointer ${
              compact ? "h-9 px-2.5" : "h-9 px-3"
            } ${
              active
                ? "border-[var(--accent)] bg-[var(--accent)]/12 text-[var(--accent)] font-extrabold shadow-xs"
                : "border-[var(--line-soft)] bg-[var(--surface)] text-[var(--ink-2)] hover:border-[var(--line-mid)] hover:text-[var(--ink)] font-semibold"
            }`}
          >
            <LangSvgIcon id={opt.id} className="h-5 w-5 shrink-0" />
            {!compact && (
              <span className="text-xs whitespace-nowrap">
                {opt.shortLabel}
                {opt.countLabel ? ` (${opt.countLabel})` : ""}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
