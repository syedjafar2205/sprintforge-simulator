"use client";

import React from "react";

export type RoleLoopStickerName =
  | "online-course"
  | "terminal-cursor"
  | "kanban-move"
  | "certificate-earned"
  | "welcome-wave"
  | "step-progress"
  | "email-verified"
  | "learning-streak"
  | "ai-agent-tasks"
  | "quiz-answer"
  | "candidate-match"
  | "badge-unlocked"
  | "no-results"
  | "empty-inbox"
  | "error-404";

export interface RoleLoopStickerProps {
  name: RoleLoopStickerName;
  /** Square display size in CSS pixels (reserves exact space to prevent layout shift). */
  size?: number;
  className?: string;
  label?: string;
  decorative?: boolean;
  /** Subtle framed Neo-Brutalist badge backing when true. */
  framed?: boolean;
  /** Hide cleanly on <640px phones so mobile headers stay full-width. */
  hideOnMobile?: boolean;
}

const STROKE = "var(--ink)";
const SURFACE = "var(--surface)";
const PAPER = "var(--paper-2)";
const ACCENT = "var(--accent)";
const GOLD = "#f5cb4c";
const OK = "#169c5b";
const CORAL = "#e85d4a";

function renderStickerGraphic(name: RoleLoopStickerName): React.ReactNode {
  switch (name) {
    case "kanban-move":
      return (
        <g>
          {/* 2.5D slab shadow */}
          <rect x="11" y="13" width="46" height="42" rx="6" fill={STROKE} />
          <rect x="8" y="10" width="46" height="42" rx="6" fill={SURFACE} stroke={STROKE} strokeWidth="2.4" />
          {/* Column dividers */}
          <line x1="23" y1="18" x2="23" y2="48" stroke={STROKE} strokeWidth="1.6" strokeOpacity="0.25" />
          <line x1="39" y1="18" x2="39" y2="48" stroke={STROKE} strokeWidth="1.6" strokeOpacity="0.25" />
          {/* Header bar */}
          <rect x="8" y="10" width="46" height="8" rx="4" fill={PAPER} stroke={STROKE} strokeWidth="2.2" />
          <circle cx="14" cy="14" r="1.5" fill={CORAL} />
          <circle cx="19" cy="14" r="1.5" fill={GOLD} />
          <circle cx="24" cy="14" r="1.5" fill={OK} />
          {/* Static cards */}
          <rect x="11" y="22" width="10" height="8" rx="2" fill={PAPER} stroke={STROKE} strokeWidth="1.8" />
          <rect x="11" y="34" width="10" height="8" rx="2" fill={PAPER} stroke={STROKE} strokeWidth="1.8" />
          <rect x="42" y="22" width="9" height="8" rx="2" fill={OK} stroke={STROKE} strokeWidth="1.8" />
          {/* Animated moving sprint card */}
          <g className="rl-stk-slide">
            <rect x="26.5" y="26.5" width="11" height="9" rx="2" fill={STROKE} />
            <rect x="25" y="25" width="11" height="9" rx="2" fill={GOLD} stroke={STROKE} strokeWidth="1.8" />
            <line x1="27.5" y1="29.5" x2="33.5" y2="29.5" stroke={STROKE} strokeWidth="1.6" strokeLinecap="round" />
          </g>
        </g>
      );

    case "terminal-cursor":
      return (
        <g>
          <rect x="11" y="14" width="46" height="40" rx="6" fill={STROKE} />
          <rect x="8" y="11" width="46" height="40" rx="6" fill="#181816" stroke={STROKE} strokeWidth="2.4" />
          <rect x="8" y="11" width="46" height="9" rx="4" fill={PAPER} stroke={STROKE} strokeWidth="2.2" />
          <circle cx="14" cy="15.5" r="1.6" fill={CORAL} />
          <circle cx="19.5" cy="15.5" r="1.6" fill={GOLD} />
          <circle cx="25" cy="15.5" r="1.6" fill={OK} />
          {/* Prompt >_ */}
          <path d="M15 29 L21 33.5 L15 38" fill="none" stroke={GOLD} strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
          <rect x="25" y="34.5" width="11" height="3.5" rx="1" fill="#5ce19c" className="rl-stk-blink" />
          <line x1="15" y1="43.5" x2="39" y2="43.5" stroke="#85837d" strokeWidth="2" strokeLinecap="round" />
        </g>
      );

    case "step-progress":
      return (
        <g>
          <rect x="11" y="13" width="46" height="42" rx="6" fill={STROKE} />
          <rect x="8" y="10" width="46" height="42" rx="6" fill={SURFACE} stroke={STROKE} strokeWidth="2.4" />
          {/* Progress track */}
          <rect x="14" y="18" width="34" height="6" rx="3" fill={PAPER} stroke={STROKE} strokeWidth="1.8" />
          <rect x="14" y="18" width="24" height="6" rx="3" fill={ACCENT} stroke={STROKE} strokeWidth="1.8" className="rl-stk-pulse" />
          {/* 3 checklist rows */}
          <circle cx="17" cy="31" r="3.5" fill={OK} stroke={STROKE} strokeWidth="1.8" />
          <path d="M15.4 31 L16.6 32.3 L18.8 29.8" fill="none" stroke="#fff" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
          <line x1="24" y1="31" x2="46" y2="31" stroke={STROKE} strokeWidth="2.2" strokeLinecap="round" />
          <circle cx="17" cy="41.5" r="3.5" fill={GOLD} stroke={STROKE} strokeWidth="1.8" className="rl-stk-float" />
          <line x1="24" y1="41.5" x2="41" y2="41.5" stroke={STROKE} strokeWidth="2.2" strokeLinecap="round" strokeOpacity="0.65" />
        </g>
      );

    case "certificate-earned":
      return (
        <g>
          <rect x="11" y="13" width="46" height="38" rx="5" fill={STROKE} />
          <rect x="8" y="10" width="46" height="38" rx="5" fill={SURFACE} stroke={STROKE} strokeWidth="2.4" />
          <line x1="15" y1="19" x2="36" y2="19" stroke={STROKE} strokeWidth="2.4" strokeLinecap="round" />
          <line x1="15" y1="26" x2="32" y2="26" stroke={STROKE} strokeWidth="2" strokeLinecap="round" strokeOpacity="0.55" />
          <line x1="15" y1="32" x2="28" y2="32" stroke={STROKE} strokeWidth="2" strokeLinecap="round" strokeOpacity="0.55" />
          {/* Seal + Ribbon */}
          <g className="rl-stk-float">
            <path d="M40 36 L37 53 L43 49 L49 53 L46 36 Z" fill={ACCENT} stroke={STROKE} strokeWidth="2" strokeLinejoin="round" />
            <circle cx="43" cy="31" r="8" fill={GOLD} stroke={STROKE} strokeWidth="2.2" />
            <path d="M39.5 31 L42 33.5 L46.8 28.5" fill="none" stroke={STROKE} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          </g>
        </g>
      );

    case "welcome-wave":
      return (
        <g>
          <rect x="13" y="13" width="42" height="42" rx="10" fill={STROKE} />
          <rect x="10" y="10" width="42" height="42" rx="10" fill={GOLD} stroke={STROKE} strokeWidth="2.4" />
          {/* Stylized friendly greeting spark + hand/wave badge */}
          <g className="rl-stk-wave" style={{ transformOrigin: "31px 40px" }}>
            <path
              d="M24 37 V23 C24 21.4 26.8 21.4 26.8 23 V29 V19.5 C26.8 17.9 29.8 17.9 29.8 19.5 V28.5 V18.5 C29.8 16.9 32.8 16.9 32.8 18.5 V28.5 V21.5 C32.8 19.9 35.8 19.9 35.8 21.5 V34 C35.8 39.5 32 43 27.5 43 C23 43 20 39.5 20 34.5 V28 C20 26.5 22.8 26.5 22.8 28 V33"
              fill={SURFACE}
              stroke={STROKE}
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </g>
          <path d="M44 16 L47 13 M46 21 L50 20" stroke={STROKE} strokeWidth="2.2" strokeLinecap="round" />
        </g>
      );

    case "learning-streak":
      return (
        <g>
          <rect x="12" y="12" width="44" height="44" rx="10" fill={STROKE} />
          <rect x="9" y="9" width="44" height="44" rx="10" fill={SURFACE} stroke={STROKE} strokeWidth="2.4" />
          {/* Flame icon */}
          <g className="rl-stk-float">
            <path
              d="M31 15 C36 22 41 26.5 41 34 C41 40.2 36.5 45 31 45 C25.5 45 21 40.2 21 34 C21 29 24 25.5 26 23 C26 26.5 28 28 28 28 C28 23 29.5 18 31 15 Z"
              fill={CORAL}
              stroke={STROKE}
              strokeWidth="2.2"
              strokeLinejoin="round"
            />
            <path
              d="M31 28 C33.5 31.5 35.5 33.5 35.5 37 C35.5 39.8 33.5 42 31 42 C28.5 42 26.5 39.8 26.5 37 C26.5 34 29 31.5 31 28 Z"
              fill={GOLD}
              stroke={STROKE}
              strokeWidth="1.8"
            />
          </g>
        </g>
      );

    case "ai-agent-tasks":
      return (
        <g>
          <rect x="11" y="14" width="46" height="40" rx="8" fill={STROKE} />
          <rect x="8" y="11" width="46" height="40" rx="8" fill={SURFACE} stroke={STROKE} strokeWidth="2.4" />
          {/* Connected agent nodes */}
          <line x1="20" y1="31" x2="31" y2="22" stroke={STROKE} strokeWidth="2.2" />
          <line x1="20" y1="31" x2="31" y2="40" stroke={STROKE} strokeWidth="2.2" />
          <line x1="31" y1="22" x2="44" y2="31" stroke={STROKE} strokeWidth="2.2" />
          <line x1="31" y1="40" x2="44" y2="31" stroke={STROKE} strokeWidth="2.2" />
          <circle cx="20" cy="31" r="5.5" fill={ACCENT} stroke={STROKE} strokeWidth="2.2" />
          <circle cx="31" cy="22" r="5" fill={GOLD} stroke={STROKE} strokeWidth="2.2" className="rl-stk-pulse" />
          <circle cx="31" cy="40" r="5" fill={PAPER} stroke={STROKE} strokeWidth="2.2" />
          <circle cx="44" cy="31" r="5.5" fill={OK} stroke={STROKE} strokeWidth="2.2" />
          <path d="M41.8 31 L43.4 32.6 L46.5 29.4" fill="none" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        </g>
      );

    case "quiz-answer":
      return (
        <g>
          <rect x="13" y="12" width="42" height="44" rx="6" fill={STROKE} />
          <rect x="10" y="9" width="42" height="44" rx="6" fill={SURFACE} stroke={STROKE} strokeWidth="2.4" />
          {/* Top header */}
          <rect x="16" y="15" width="30" height="5" rx="2" fill={ACCENT} stroke={STROKE} strokeWidth="1.6" />
          {/* Option rows */}
          <rect x="16" y="25" width="30" height="7" rx="2.5" fill={PAPER} stroke={STROKE} strokeWidth="1.8" />
          <circle cx="20.5" cy="28.5" r="1.8" fill={STROKE} />
          <line x1="25" y1="28.5" x2="41" y2="28.5" stroke={STROKE} strokeWidth="1.8" strokeLinecap="round" />
          {/* Selected correct option */}
          <g className="rl-stk-pulse">
            <rect x="16" y="36" width="30" height="9" rx="2.5" fill={OK} stroke={STROKE} strokeWidth="2" />
            <path d="M20 40.5 L22 42.5 L25.5 38.5" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            <line x1="29" y1="40.5" x2="42" y2="40.5" stroke="#fff" strokeWidth="2" strokeLinecap="round" />
          </g>
        </g>
      );

    case "candidate-match":
      return (
        <g>
          <rect x="11" y="12" width="44" height="44" rx="7" fill={STROKE} />
          <rect x="8" y="9" width="44" height="44" rx="7" fill={SURFACE} stroke={STROKE} strokeWidth="2.4" />
          {/* Candidate avatar */}
          <circle cx="23" cy="23" r="6" fill={GOLD} stroke={STROKE} strokeWidth="2.2" />
          <path d="M14 40 C14 34 18 31 23 31 C28 31 32 34 32 40" fill={ACCENT} stroke={STROKE} strokeWidth="2.2" strokeLinecap="round" />
          {/* Match gauge bars */}
          <line x1="35" y1="21" x2="46" y2="21" stroke={STROKE} strokeWidth="2.2" strokeLinecap="round" />
          <line x1="35" y1="27" x2="44" y2="27" stroke={STROKE} strokeWidth="2" strokeLinecap="round" strokeOpacity="0.5" />
          {/* Verified match check badge */}
          <g className="rl-stk-float">
            <circle cx="44" cy="43" r="8.5" fill={OK} stroke={STROKE} strokeWidth="2.2" />
            <path d="M40.5 43 L43 45.5 L47.8 40.5" fill="none" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          </g>
        </g>
      );

    case "badge-unlocked":
      return (
        <g>
          <g className="rl-stk-float">
            <path d="M24 38 L20 55 L32 49 L44 55 L40 38 Z" fill={ACCENT} stroke={STROKE} strokeWidth="2.2" strokeLinejoin="round" />
            <circle cx="34" cy="28" r="15" fill={STROKE} />
            <circle cx="32" cy="26" r="15" fill={GOLD} stroke={STROKE} strokeWidth="2.4" />
            <path
              d="M32 16 L34.8 22 L41.5 22.8 L36.6 27.3 L37.9 34 L32 30.7 L26.1 34 L27.4 27.3 L22.5 22.8 L29.2 22 Z"
              fill={SURFACE}
              stroke={STROKE}
              strokeWidth="2"
              strokeLinejoin="round"
            />
          </g>
        </g>
      );

    case "no-results":
      return (
        <g>
          <g className="rl-stk-float">
            <line x1="40" y1="40" x2="53" y2="53" stroke={STROKE} strokeWidth="5.5" strokeLinecap="round" />
            <line x1="40" y1="40" x2="53" y2="53" stroke={GOLD} strokeWidth="2.4" strokeLinecap="round" />
            <circle cx="30" cy="29" r="16" fill={STROKE} />
            <circle cx="28" cy="27" r="16" fill={SURFACE} stroke={STROKE} strokeWidth="2.5" />
            <circle cx="28" cy="27" r="11" fill={PAPER} stroke={STROKE} strokeWidth="1.6" strokeDasharray="3 2.5" />
            <path d="M24 23 L32 31 M32 23 L24 31" stroke={CORAL} strokeWidth="2.5" strokeLinecap="round" />
          </g>
        </g>
      );

    case "empty-inbox":
      return (
        <g>
          <rect x="11" y="19" width="46" height="32" rx="6" fill={STROKE} />
          <rect x="8" y="16" width="46" height="32" rx="6" fill={SURFACE} stroke={STROKE} strokeWidth="2.4" />
          <path d="M8 31 H22 L25 36 H37 L40 31 H54" fill="none" stroke={STROKE} strokeWidth="2.2" strokeLinejoin="round" />
          <path d="M12 22 L22 14 H40 L50 22" fill={PAPER} stroke={STROKE} strokeWidth="2.2" strokeLinejoin="round" />
          <circle cx="31" cy="24" r="2.5" fill={ACCENT} className="rl-stk-pulse" />
        </g>
      );

    case "error-404":
      return (
        <g>
          <rect x="10" y="14" width="48" height="38" rx="6" fill={STROKE} />
          <rect x="7" y="11" width="48" height="38" rx="6" fill={SURFACE} stroke={STROKE} strokeWidth="2.4" />
          <rect x="7" y="11" width="48" height="9" rx="4" fill={CORAL} stroke={STROKE} strokeWidth="2.2" />
          <circle cx="13" cy="15.5" r="1.5" fill="#fff" />
          <circle cx="18" cy="15.5" r="1.5" fill="#fff" />
          <text
            x="31"
            y="38.5"
            textAnchor="middle"
            fontFamily="ui-monospace, SFMono-Regular, monospace"
            fontWeight="900"
            fontSize="16"
            fill={STROKE}
            className="rl-stk-float"
          >
            404
          </text>
        </g>
      );

    case "email-verified":
      return (
        <g>
          <rect x="11" y="16" width="46" height="32" rx="5" fill={STROKE} />
          <rect x="8" y="13" width="46" height="32" rx="5" fill={SURFACE} stroke={STROKE} strokeWidth="2.4" />
          <path d="M9 15 L31 30 L53 15" fill="none" stroke={STROKE} strokeWidth="2.2" strokeLinejoin="round" />
          <circle cx="47" cy="41" r="8.5" fill={OK} stroke={STROKE} strokeWidth="2.2" className="rl-stk-float" />
          <path d="M43.5 41 L46 43.5 L50.8 38.5" fill="none" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
        </g>
      );

    case "online-course":
    default:
      return (
        <g>
          <rect x="11" y="14" width="46" height="36" rx="5" fill={STROKE} />
          <rect x="8" y="11" width="46" height="36" rx="5" fill={SURFACE} stroke={STROKE} strokeWidth="2.4" />
          <polygon points="26,22 26,36 39,29" fill={ACCENT} stroke={STROKE} strokeWidth="2.2" strokeLinejoin="round" className="rl-stk-pulse" />
          <line x1="16" y1="53" x2="46" y2="53" stroke={STROKE} strokeWidth="3" strokeLinecap="round" />
        </g>
      );
  }
}

export function RoleLoopSticker({
  name,
  size = 64,
  className = "",
  label,
  decorative = true,
  framed = false,
  hideOnMobile = false,
}: RoleLoopStickerProps) {
  const displayClass =
    hideOnMobile || /\bhidden\b/.test(className) ? "hidden sm:inline-flex" : "inline-flex";
  return (
    <span
      role={decorative ? undefined : "img"}
      aria-label={decorative ? undefined : label ?? name}
      aria-hidden={decorative ? "true" : undefined}
      style={{ width: size, height: size }}
      className={`rl-sticker-box ${displayClass} shrink-0 items-center justify-center select-none ${
        framed
          ? "rounded-[var(--r)] border-2 border-[var(--ink)] bg-[var(--paper-2)] p-1.5 shadow-[2px_2px_0_var(--ink)]"
          : ""
      } ${className.replace(/\bhidden\b/g, "").replace(/\bsm:inline-flex\b/g, "").trim()}`}
    >
      <svg
        viewBox="0 0 64 64"
        width="100%"
        height="100%"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="block overflow-visible"
      >
        {renderStickerGraphic(name)}
      </svg>
    </span>
  );
}
