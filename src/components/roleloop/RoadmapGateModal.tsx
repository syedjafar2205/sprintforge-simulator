"use client";

import React, { useEffect } from "react";
import { ArrowRight, X } from "lucide-react";
import { AppIconTile } from "./AppIconTile";

export const OPEN_ROADMAP_PICKER_EVENT = "roleloop:open-roadmap-picker";

export const ROADMAP_LEARN_HUB_MESSAGE =
  "Please choose your roadmap to begin your learning journey.";
export const ROADMAP_FROM_HOME_MESSAGE =
  "Select your roadmap from Home to start learning.";

export function isRoadmapGatedPath(pathname: string): boolean {
  return (
    pathname === "/learn" ||
    pathname.startsWith("/learn/") ||
    pathname === "/playground" ||
    pathname.startsWith("/playground/") ||
    pathname === "/ai-academy" ||
    pathname.startsWith("/ai-academy/") ||
    pathname === "/workspace" ||
    pathname.startsWith("/workspace/") ||
    pathname === "/flow" ||
    pathname.startsWith("/flow/") ||
    pathname === "/challenges" ||
    pathname.startsWith("/challenges/") ||
    pathname === "/tools" ||
    pathname.startsWith("/tools/")
  );
}

export function getRoadmapGateCopy(hrefOrPath: string): {
  title: string;
  message: string;
} {
  const clean = (hrefOrPath || "").split("?")[0] || "";
  if (clean === "/learn" || clean.startsWith("/learn/")) {
    return {
      title: "Choose your roadmap",
      message: ROADMAP_LEARN_HUB_MESSAGE,
    };
  }
  return {
    title: "Select your roadmap first",
    message: ROADMAP_FROM_HOME_MESSAGE,
  };
}

export function RoadmapGateModal({
  open,
  title,
  message,
  dismissible,
  onClose,
  onChooseRoadmap,
}: {
  open: boolean;
  title: string;
  message: string;
  dismissible: boolean;
  onClose?: () => void;
  onChooseRoadmap: () => void;
}) {
  useEffect(() => {
    if (!open || !dismissible || !onClose) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, dismissible, onClose]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="rl-roadmap-gate-title"
      aria-describedby="rl-roadmap-gate-desc"
      data-roadmap-gate-dismissible={dismissible ? "true" : "false"}
      onClick={(e) => {
        if (dismissible && onClose && e.target === e.currentTarget) {
          onClose();
        }
      }}
      className="fixed inset-0 z-[120] flex items-center justify-center bg-black/60 backdrop-blur-xs p-4"
    >
      <div className="rl-sheet-enter w-full max-w-md rounded-2xl border border-[var(--line-mid)] bg-[var(--surface)] text-[var(--ink)] shadow-2xl overflow-hidden">
        <div className="flex items-start justify-between gap-3 border-b border-[var(--line-soft)] px-5 py-4">
          <div className="flex items-center gap-3 min-w-0">
            <AppIconTile name="roadmap" size={38} />
            <div className="min-w-0">
              <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-[var(--accent)]">
                Roadmap Required
              </p>
              <h2
                id="rl-roadmap-gate-title"
                className="text-base font-extrabold tracking-[-0.015em] leading-snug text-[var(--ink)]"
              >
                {title}
              </h2>
            </div>
          </div>
          {dismissible && onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close roadmap reminder"
              className="inline-flex h-9 w-9 sm:h-8 sm:w-8 shrink-0 items-center justify-center rounded-lg border border-[var(--line-soft)] bg-[var(--paper)] text-[var(--ink-2)] hover:text-[var(--ink)] cursor-pointer active:scale-[0.96] transition-transform duration-150"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        <div className="p-5 space-y-5">
          <p
            id="rl-roadmap-gate-desc"
            className="text-sm text-[var(--ink-2)] leading-relaxed"
          >
            {message}
          </p>

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onChooseRoadmap}
              className="btn btn-primary press inline-flex min-h-[44px] sm:!h-10 items-center justify-center gap-1.5 rounded-xl px-5 text-xs font-extrabold cursor-pointer w-full sm:w-auto"
            >
              <span>Choose Roadmap</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
