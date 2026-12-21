"use client";

import React from "react";
import { AppIconTile, type AppIconName } from "./AppIconTile";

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

const STICKER_TO_ICON: Record<RoleLoopStickerName, AppIconName> = {
  "online-course": "visual_hub",
  "terminal-cursor": "playground",
  "kanban-move": "projects",
  "certificate-earned": "portfolio",
  "welcome-wave": "welcome_wave",
  "step-progress": "step_progress",
  "email-verified": "email_verified",
  "learning-streak": "learning_streak",
  "ai-agent-tasks": "agent_guide",
  "quiz-answer": "quiz_answer",
  "candidate-match": "candidate_match",
  "badge-unlocked": "badge_unlocked",
  "no-results": "no_results",
  "empty-inbox": "empty_inbox",
  "error-404": "error_404",
};

export interface RoleLoopStickerProps {
  name: RoleLoopStickerName;
  /** Square display size in CSS pixels (reserves exact space to prevent layout shift). */
  size?: number;
  className?: string;
  label?: string;
  decorative?: boolean;
  /** Subtle framed badge backing when true. */
  framed?: boolean;
  /** Hide cleanly on <640px phones so mobile headers stay full-width. */
  hideOnMobile?: boolean;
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
  const iconName = STICKER_TO_ICON[name] ?? "visual_hub";
  const innerSize = framed ? Math.max(24, size - 12) : size;

  return (
    <span
      role={decorative ? undefined : "img"}
      aria-label={decorative ? undefined : label ?? name}
      aria-hidden={decorative ? "true" : undefined}
      style={{ width: size, height: size }}
      className={`rl-sticker-box ${displayClass} shrink-0 items-center justify-center select-none ${
        framed
          ? "rounded-2xl border border-[var(--line-mid)] bg-[var(--surface)] p-1 shadow-xs"
          : ""
      } ${className.replace(/\bhidden\b/g, "").replace(/\bsm:inline-flex\b/g, "").trim()}`}
    >
      <AppIconTile
        name={iconName}
        size={innerSize}
        decorative={true}
      />
    </span>
  );
}
