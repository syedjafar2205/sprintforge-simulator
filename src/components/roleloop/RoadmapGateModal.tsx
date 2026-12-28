"use client";

import React, { useRef } from "react";
import {
  Briefcase,
  Cloud,
  Code2,
  Database,
  Layout,
  Map,
  Sparkles,
  X,
} from "lucide-react";
import { ROADMAP_TRACKS, type RoadmapTrackId } from "../../domain/year-roadmaps";
import { useDialogFocusTrap } from "./useDialogFocusTrap";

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

const TRACK_ICON: Record<RoadmapTrackId, React.ComponentType<{ className?: string; strokeWidth?: number }>> = {
  fullstack_java: Code2,
  python_ai: Sparkles,
  web_frontend: Layout,
  data_eng: Database,
  cloud_devops: Cloud,
  service_oa: Briefcase,
};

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
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const ctaRef = useRef<HTMLButtonElement | null>(null);

  useDialogFocusTrap(
    open,
    dialogRef,
    ctaRef,
    dismissible && onClose ? onClose : undefined
  );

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
      className="rl-gate-backdrop fixed inset-0 z-[120] flex items-center justify-center p-4"
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        className="rl-gate-panel flex flex-col w-full max-w-[460px] max-h-[90dvh] overflow-hidden rounded-[20px] border border-[var(--line-mid)] bg-[var(--surface)] text-[var(--ink)] outline-none"
      >
        {/* Top accent hairline */}
        <div aria-hidden="true" className="h-[3px] w-full shrink-0 bg-[var(--accent)]" />

        <div className="overflow-y-auto overscroll-contain">
          {/* Header + lead copy */}
          <div className="px-6 pt-5 pb-5">
          <div className="flex items-start justify-between gap-4">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[12px] bg-[var(--active)] text-[var(--accent)]">
              <Map className="h-5 w-5" strokeWidth={1.9} />
            </div>

            {dismissible && onClose && (
              <button
                type="button"
                onClick={onClose}
                aria-label="Close roadmap reminder"
                className="rl-gate-close inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] border border-[var(--line-soft)] bg-[var(--paper)] text-[var(--ink-2)] cursor-pointer"
              >
                <X className="h-4 w-4" strokeWidth={1.9} />
              </button>
            )}
          </div>

          <h2
            id="rl-roadmap-gate-title"
            className="mt-4 text-[22px] sm:text-[24px] font-bold tracking-[-0.03em] leading-[1.15] text-[var(--ink)] [overflow-wrap:break-word]"
          >
            {title}
          </h2>
          <p
            id="rl-roadmap-gate-desc"
            className="mt-2 text-[14.5px] leading-[1.55] text-[var(--ink-2)] max-w-[40ch]"
          >
            {message}
          </p>
        </div>

        {/* Hairline-divided directory of real RoleLoop tracks (no nested cards) */}
        <div className="border-t border-[var(--line-soft)] px-6 py-4">
          <p className="text-[12px] font-medium text-[var(--ink-3)] mb-2.5">
            Available roadmaps
          </p>
          <ul className="grid grid-cols-1 sm:grid-cols-2 gap-x-5">
            {ROADMAP_TRACKS.map((track, idx) => {
              const Icon = TRACK_ICON[track.id];
              return (
                <li
                  key={track.id}
                  style={{ animationDelay: `${60 + idx * 30}ms` }}
                  className="rl-gate-track-row flex items-center gap-2.5 border-b border-[var(--line-soft)] py-2.5 last:border-b-0 sm:[&:nth-last-child(-n+2)]:border-b-0 min-w-0"
                >
                  <Icon
                    className="h-4 w-4 shrink-0 text-[var(--accent)]"
                    strokeWidth={1.85}
                  />
                  <span className="text-[13px] font-medium text-[var(--ink)] truncate">
                    {track.label}
                  </span>
                </li>
              );
            })}
          </ul>
        </div>

        </div>

        {/* Action band */}
        <div className="shrink-0 flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-2.5 border-t border-[var(--line-soft)] bg-[var(--paper)] px-6 py-4">
          {dismissible && onClose ? (
            <button
              type="button"
              onClick={onClose}
              className="rl-gate-ghost inline-flex min-h-[44px] sm:min-h-[40px] items-center justify-center rounded-[10px] px-3.5 text-[13px] font-medium text-[var(--ink-2)] cursor-pointer"
            >
              Not now
            </button>
          ) : (
            <span className="text-[12.5px] text-[var(--ink-3)] text-center sm:text-left">
              Switch tracks anytime later
            </span>
          )}

          <button
            ref={ctaRef}
            type="button"
            onClick={onChooseRoadmap}
            className="rl-gate-cta inline-flex min-h-[44px] sm:min-h-[40px] items-center justify-center rounded-[10px] px-5 text-[13.5px] font-semibold tracking-[-0.01em] cursor-pointer w-full sm:w-auto"
          >
            Choose Roadmap
          </button>
        </div>
      </div>
    </div>
  );
}
