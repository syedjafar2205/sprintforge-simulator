"use client";

import React, { useEffect, useState } from "react";
import type { Icon, Palette } from "wobli";
import { Sticker } from "wobli/react";

export type WobliIconName =
  | "visual_hub"
  | "ai_academy"
  | "playground"
  | "ai_studio"
  | "workflows"
  | "agent_guide"
  | "my_work"
  | "coding_arena"
  | "projects"
  | "team"
  | "work_tools"
  | "qualifier"
  | "interviews"
  | "portfolio"
  | "api_sandbox"
  | "db_studio"
  | "pr_gate"
  | "sprint_board"
  | "ui_spec"
  | "copy_studio"
  | "bug_monitor"
  | "deploy"
  | "security"
  | "empty_inbox"
  | "no_results"
  | "error_404"
  | "email_verified"
  | "welcome_wave"
  | "learning_streak"
  | "quiz_answer"
  | "candidate_match"
  | "badge_unlocked"
  | "step_progress"
  | "bell_ring"
  | "ai_chat"
  | "dashboard";

const ICON_LOADERS: Record<WobliIconName, () => Promise<{ default: Icon }>> = {
  visual_hub: () => import("wobli/icons/online-course"),
  ai_academy: () => import("wobli/icons/neural-network"),
  playground: () => import("wobli/icons/terminal-cursor"),
  ai_studio: () => import("wobli/icons/text-to-code"),
  workflows: () => import("wobli/icons/automation-flow"),
  agent_guide: () => import("wobli/icons/ai-agent-tasks"),
  my_work: () => import("wobli/icons/code-review-diff"),
  coding_arena: () => import("wobli/icons/achievement-unlocked"),
  projects: () => import("wobli/icons/kanban-move"),
  team: () => import("wobli/icons/live-collaboration"),
  work_tools: () => import("wobli/icons/bug-fix"),
  qualifier: () => import("wobli/icons/exam-timer"),
  interviews: () => import("wobli/icons/video-call"),
  portfolio: () => import("wobli/icons/certificate-earned"),
  api_sandbox: () => import("wobli/icons/api-connection"),
  db_studio: () => import("wobli/icons/database-sync"),
  pr_gate: () => import("wobli/icons/git-merge"),
  sprint_board: () => import("wobli/icons/task-checklist"),
  ui_spec: () => import("wobli/icons/design-to-code"),
  copy_studio: () => import("wobli/icons/ai-rewrite"),
  bug_monitor: () => import("wobli/icons/anomaly-alert"),
  deploy: () => import("wobli/icons/code-deploy"),
  security: () => import("wobli/icons/shield-protect"),
  empty_inbox: () => import("wobli/icons/empty-inbox"),
  no_results: () => import("wobli/icons/no-results"),
  error_404: () => import("wobli/icons/error-404"),
  email_verified: () => import("wobli/icons/email-verified"),
  welcome_wave: () => import("wobli/icons/welcome-wave"),
  learning_streak: () => import("wobli/icons/learning-streak"),
  quiz_answer: () => import("wobli/icons/quiz-answer"),
  candidate_match: () => import("wobli/icons/candidate-match"),
  badge_unlocked: () => import("wobli/icons/badge-unlocked"),
  step_progress: () => import("wobli/icons/step-progress"),
  bell_ring: () => import("wobli/icons/bell-ring"),
  ai_chat: () => import("wobli/icons/ai-chat-reply"),
  dashboard: () => import("wobli/icons/dashboard-live"),
};

const ICON_CACHE = new Map<WobliIconName, Icon>();

const LIGHT_PALETTE: Palette = {
  main: "#4f46e5",
  deep: "#312e81",
  tint: "#e0e7ff",
  gold: "#facc15",
  ok: "#10b981",
  hot: "#f43f5e",
  white: "#ffffff",
  grey: "#cbd5e1",
  paper: "#f8fafc",
  ink: "#16182e",
};

const DARK_PALETTE: Palette = {
  main: "#6366f1",
  deep: "#3730a3",
  tint: "#c7d2fe",
  gold: "#facc15",
  ok: "#34d399",
  hot: "#fb7185",
  white: "#f8fafc",
  grey: "#94a3b8",
  paper: "#e2e8f0",
  ink: "#0f1020",
};

function useIsDarkTheme(): boolean {
  const [dark, setDark] = useState(false);

  useEffect(() => {
    const check = () => {
      setDark(document.documentElement.getAttribute("data-theme") === "dark");
    };
    check();
    const obs = new MutationObserver(check);
    obs.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-theme"],
    });
    return () => obs.disconnect();
  }, []);

  return dark;
}

export interface WobliIconProps {
  name: WobliIconName;
  /** Square display size in CSS pixels (reserves exact space to prevent CLS). */
  size?: number;
  /** Loop continuously (hero/empty states) vs play once & replay on hover (dense grids). */
  loop?: boolean;
  /** Replay animation when pointer enters the icon. Defaults to !loop. */
  replayOnHover?: boolean;
  /** Outline stroke scale (wobli house style ~0.35–0.65). */
  line?: number;
  /** Extruded 3D slab depth scale (0 = flat, 1 = full isometric slab). */
  depth?: number;
  /** Force light or dark wobli palette (useful on always-dark sidebars). */
  surface?: "auto" | "dark" | "light";
  label?: string;
  decorative?: boolean;
  className?: string;
}

/**
 * RoleLoop wrapper around MIT-licensed `wobli` animated isometric canvas stickers.
 * Lazy-loads only the requested icon module, caches it in memory, matches RoleLoop
 * Light/Dark tokens, reserves exact square bounds (zero CLS), and respects
 * `prefers-reduced-motion` natively inside wobli's shared rAF clock.
 */
export function WobliIcon({
  name,
  size = 44,
  loop = false,
  replayOnHover,
  line = 0.5,
  depth = 0.85,
  surface = "auto",
  label,
  decorative = true,
  className = "",
}: WobliIconProps) {
  const [icon, setIcon] = useState<Icon | null>(() => ICON_CACHE.get(name) ?? null);
  const isDocDark = useIsDarkTheme();
  const useDarkPalette =
    surface === "dark" ? true : surface === "light" ? false : isDocDark;

  useEffect(() => {
    const cached = ICON_CACHE.get(name);
    if (cached) {
      setIcon(cached);
      return;
    }
    let active = true;
    void ICON_LOADERS[name]()
      .then((mod) => {
        if (!mod?.default) return;
        ICON_CACHE.set(name, mod.default);
        if (active) setIcon(mod.default);
      })
      .catch(() => {
        // Leave reserved square empty cleanly if chunk fails to load offline
      });
    return () => {
      active = false;
    };
  }, [name]);

  const shouldReplay = replayOnHover ?? !loop;

  return (
    <span
      role={decorative ? undefined : "img"}
      aria-label={decorative ? undefined : label ?? name.replace(/_/g, " ")}
      aria-hidden={decorative ? "true" : undefined}
      style={{ width: size, height: size }}
      className={`inline-flex shrink-0 items-center justify-center select-none ${className}`}
    >
      {icon ? (
        <Sticker
          icon={icon}
          palette={useDarkPalette ? DARK_PALETTE : LIGHT_PALETTE}
          line={line}
          depth={depth}
          loop={loop}
          replayOnHover={shouldReplay}
          label={decorative ? undefined : label ?? name.replace(/_/g, " ")}
          style={{ width: size, height: size }}
        />
      ) : null}
    </span>
  );
}
