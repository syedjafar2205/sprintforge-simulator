"use client";

import React, { useEffect, useRef, useState } from "react";
import { CheckCircle2, ChevronDown, ChevronRight, Circle, Layers, Lock, X } from "lucide-react";
import type { AnyVisualLesson, VisualTrack } from "../../domain/visual-syllabus/types";
import { Button, Label, Mark } from "../roleloop/ui";
import { useDialogFocusTrap } from "../roleloop/useDialogFocusTrap";

export interface CourseDrawerProps {
  open: boolean;
  onClose: () => void;
  track: VisualTrack<AnyVisualLesson> | null;
  activeModuleIdx: number;
  activeLessonIdx: number;
  completedIds: string[];
  totalCompletedCount: number;
  totalCatalogLessons: number;
  lockedPro?: boolean;
  onSelectLesson: (moduleIdx: number, lessonIdx: number) => void;
}

/**
 * Slide-over course module & lesson browser with a single-open accordion
 * and persistent completion tracking.
 */
export function CourseDrawer({
  open,
  onClose,
  track,
  activeModuleIdx,
  activeLessonIdx,
  completedIds,
  totalCompletedCount,
  totalCatalogLessons,
  lockedPro = false,
  onSelectLesson,
}: CourseDrawerProps) {
  const [expandedModuleIdx, setExpandedModuleIdx] = useState<number | null>(activeModuleIdx);
  const dialogRef = useRef<HTMLDivElement | null>(null);

  useDialogFocusTrap(open, dialogRef, undefined, onClose);

  useEffect(() => {
    if (open) {
      setExpandedModuleIdx(activeModuleIdx);
    }
  }, [open, activeModuleIdx]);

  if (!open) return null;

  const trackLessons = track
    ? track.modules.reduce((acc, m) => acc + m.lessons.length, 0)
    : 0;
  const trackCompleted = track
    ? track.modules.reduce(
        (acc, m) => acc + m.lessons.filter((l) => completedIds.includes(l.id)).length,
        0
      )
    : 0;
  const trackPct =
    trackLessons > 0 ? Math.round((trackCompleted / trackLessons) * 100) : 0;

  return (
    <div
      ref={dialogRef}
      tabIndex={-1}
      className="fixed inset-0 z-[115] flex"
      role="dialog"
      aria-modal="true"
      aria-label="Course modules drawer"
    >
      <div
        className="fixed inset-0 bg-black/50 backdrop-blur-[2px]"
        onClick={onClose}
        aria-hidden="true"
      />
      <aside className="rl-drawer-enter relative z-10 flex h-dvh max-h-dvh w-[min(392px,92vw)] flex-col border-r border-[var(--line-mid)] bg-[var(--surface)] shadow-[var(--sh-xl)] pt-[env(safe-area-inset-top,0px)] overscroll-contain">
        {/* Drawer Header */}
        <div className="flex items-start justify-between gap-3 border-b border-[var(--line-soft)] bg-[var(--paper-2)] p-4">
          <div className="min-w-0 flex-1 space-y-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <Mark color={track?.color ?? "indigo"} className="!text-[10.5px] !font-bold">
                <Layers className="h-3 w-3 shrink-0" />
                <span className="truncate">{track?.name ?? "Visual Track"}</span>
              </Mark>
              <span className="inline-flex items-center rounded-md border border-[var(--line-soft)] bg-[var(--surface)] px-2 py-0.5 font-mono text-[10.5px] font-semibold text-[var(--ink-2)] tabular-nums">
                {totalCompletedCount} / {totalCatalogLessons} total
              </span>
            </div>
            <div className="flex items-center justify-between gap-2 text-xs">
              <p className="font-bold text-[var(--ink)] tabular-nums">
                {trackCompleted} / {trackLessons} lessons done
              </p>
              <span className="font-mono text-[11px] font-bold text-[var(--accent)] tabular-nums">
                {trackPct}%
              </span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--surface-2)]">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#4F46E5] to-[#6366F1] transition-[width] duration-250 ease-[cubic-bezier(0.23,1,0.32,1)]"
                style={{ width: `${trackPct}%` }}
              />
            </div>
          </div>
          <Button
            type="button"
            size="sm"
            onClick={onClose}
            aria-label="Close modules drawer"
            className="!h-9 !w-9 !p-0 shrink-0 !rounded-lg !border-[var(--line-mid)] !bg-[var(--surface)] !text-[var(--ink-2)] hover:!text-[var(--ink)] hover:!bg-[var(--hover)]"
          >
            <X className="h-4 w-4" />
          </Button>
        </div>

        {/* Single-Open Module Accordion */}
        <div className="rl-sidebar-scroll flex-1 min-h-0 overflow-y-auto overscroll-contain px-3 pt-3 pb-[calc(5.5rem+env(safe-area-inset-bottom,0px))] space-y-2">
          {!track ? (
            <p className="p-3 text-xs font-semibold text-[var(--ink-2)]">
              Loading track modules...
            </p>
          ) : (
            track.modules.map((mod, mIdx) => {
              const isOpen = expandedModuleIdx === mIdx;
              const modDone = mod.lessons.filter((l) => completedIds.includes(l.id)).length;
              const modComplete = modDone === mod.lessons.length && mod.lessons.length > 0;
              return (
                <div
                  key={`${track.id}-m-${mod.moduleNumber}`}
                  className={`rounded-xl border overflow-hidden transition-colors duration-150 ${
                    isOpen
                      ? "border-[var(--accent)]/35 bg-[var(--surface)] shadow-[var(--sh-sm)]"
                      : "border-[var(--line-soft)] bg-[var(--paper)] hover:border-[var(--line-mid)]"
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setExpandedModuleIdx(isOpen ? null : mIdx)}
                    aria-expanded={isOpen}
                    className={`flex w-full items-center justify-between gap-2.5 px-3 py-2.5 text-left cursor-pointer transition-colors duration-150 ${
                      isOpen
                        ? "bg-[var(--paper-2)]/80 border-b border-[var(--line-soft)]"
                        : "hover:bg-[var(--hover)]"
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className={`inline-flex h-7 min-w-7 items-center justify-center rounded-lg border px-1 font-mono text-[10.5px] font-bold shrink-0 tabular-nums ${
                          modComplete
                            ? "border-emerald-500/35 bg-emerald-500/12 text-emerald-700 dark:text-emerald-300"
                            : mIdx === activeModuleIdx
                              ? "border-[var(--accent)]/40 bg-[var(--accent)]/12 text-[var(--accent)]"
                              : "border-[var(--line-mid)] bg-[var(--surface)] text-[var(--ink-2)]"
                        }`}
                      >
                        M{mod.moduleNumber}
                      </span>
                      <div className="min-w-0">
                        <p className="text-[13px] font-bold text-[var(--ink)] truncate">
                          {mod.title}
                        </p>
                        <Label className="!text-[10.5px] !font-medium !text-[var(--ink-3)] tabular-nums">
                          {modDone}/{mod.lessons.length} complete
                        </Label>
                      </div>
                    </div>
                    {isOpen ? (
                      <ChevronDown className="h-4 w-4 shrink-0 text-[var(--ink-2)]" />
                    ) : (
                      <ChevronRight className="h-4 w-4 shrink-0 text-[var(--ink-3)]" />
                    )}
                  </button>

                  {isOpen && (
                    <div className="p-1.5 space-y-1 bg-[var(--surface)]">
                      {mod.lessons.map((lesson, lIdx) => {
                        const isActive = mIdx === activeModuleIdx && lIdx === activeLessonIdx;
                        const isDone = completedIds.includes(lesson.id);
                        return (
                          <button
                            key={lesson.id}
                            type="button"
                            onClick={() => {
                              if (lockedPro) {
                                window.location.href = "/pricing?upgrade=pro";
                                return;
                              }
                              onSelectLesson(mIdx, lIdx);
                              onClose();
                            }}
                            className={`relative flex w-full items-center justify-between gap-2 rounded-lg border px-2.5 py-2 text-left text-[12.5px] cursor-pointer active:scale-[0.99] transition-[background-color,border-color,color,transform] duration-150 ${
                              isActive
                                ? "border-[var(--accent)]/35 bg-[var(--accent)]/10 text-[var(--ink)] font-bold"
                                : "border-transparent hover:bg-[var(--hover)] text-[var(--ink-2)] hover:text-[var(--ink)] font-medium"
                            }`}
                          >
                            {isActive && (
                              <span
                                aria-hidden="true"
                                className="absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-r-full bg-[var(--accent)]"
                              />
                            )}
                            <div className="flex items-center gap-2 min-w-0 pl-0.5">
                              {lockedPro ? (
                                <Lock className="h-3.5 w-3.5 shrink-0 text-[var(--ink-3)]" />
                              ) : isDone ? (
                                <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[var(--success)]" />
                              ) : isActive ? (
                                <span
                                  aria-hidden="true"
                                  className="h-2.5 w-2.5 mx-[2px] rounded-full bg-[var(--accent)] shrink-0"
                                />
                              ) : (
                                <Circle className="h-3.5 w-3.5 shrink-0 text-[var(--ink-4)]" />
                              )}
                              <span className="truncate">{lesson.title}</span>
                            </div>
                            <span
                              className={`shrink-0 rounded-md border px-1.5 py-0.5 font-mono text-[10px] font-semibold tabular-nums ${
                                lockedPro
                                  ? "border-amber-500/35 bg-amber-500/12 text-amber-800 dark:text-amber-300"
                                  : isActive
                                    ? "border-[var(--accent)]/25 bg-[var(--accent)]/12 text-[var(--accent)]"
                                    : "border-[var(--line-soft)] bg-[var(--paper-2)] text-[var(--ink-3)]"
                              }`}
                            >
                              {lockedPro ? "Pro" : `${lesson.steps.length}s`}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </aside>
    </div>
  );
}
