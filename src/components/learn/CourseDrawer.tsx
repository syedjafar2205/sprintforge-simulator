"use client";

import React, { useEffect, useState } from "react";
import { CheckCircle2, ChevronDown, ChevronRight, Circle, Layers, Lock, X } from "lucide-react";
import type { AnyVisualLesson, VisualTrack } from "../../domain/visual-syllabus/types";
import { Button, Label, Mark } from "../roleloop/ui";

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

  useEffect(() => {
    if (open) {
      setExpandedModuleIdx(activeModuleIdx);
    }
  }, [open, activeModuleIdx]);

  useEffect(() => {
    if (!open) return;
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, onClose]);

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
      className="fixed inset-0 z-50 flex"
      role="dialog"
      aria-modal="true"
      aria-label="Course modules drawer"
    >
      <div
        className="fixed inset-0 bg-black/50 backdrop-blur-[2px]"
        onClick={onClose}
        aria-hidden="true"
      />
      <aside className="relative z-10 flex h-dvh max-h-dvh w-[min(390px,92vw)] flex-col border-r-2 border-[var(--ink)] bg-[var(--surface)] shadow-[var(--sh-xl)]">
        {/* Drawer Header */}
        <div className="flex items-start justify-between gap-2 border-b-2 border-[var(--ink)] bg-[var(--paper-2)] p-4">
          <div className="min-w-0 space-y-1.5">
            <div className="flex flex-wrap items-center gap-1.5">
              <Mark color={track?.color ?? "yellow"} className="!text-[10px]">
                <Layers className="h-3 w-3" />
                {track?.name ?? "Visual Track"}
              </Mark>
              <Mark color="surface" className="!text-[10px]">
                Progress {totalCompletedCount} / {totalCatalogLessons}
              </Mark>
            </div>
            <p className="text-xs font-extrabold text-[var(--ink)]">
              {trackCompleted} / {trackLessons} lessons done in this track ({trackPct}%)
            </p>
            <div className="h-2 w-full overflow-hidden rounded-full border border-[var(--ink)] bg-[var(--surface)]">
              <div
                className="h-full bg-[var(--acid)] transition-all duration-300"
                style={{ width: `${trackPct}%` }}
              />
            </div>
          </div>
          <Button
            type="button"
            size="sm"
            onClick={onClose}
            aria-label="Close modules drawer"
            className="!h-8 !w-8 !p-0 shrink-0"
          >
            <X className="h-4 w-4" />
          </Button>
        </div>

        {/* Single-Open Module Accordion */}
        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-3 pt-3 pb-[calc(5.5rem+env(safe-area-inset-bottom))] space-y-2">
          {!track ? (
            <p className="p-3 text-xs font-bold text-[var(--ink-2)]">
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
                  className="rounded-[var(--r)] border-2 border-[var(--ink)] bg-[var(--paper)] overflow-hidden"
                >
                  <button
                    type="button"
                    onClick={() => setExpandedModuleIdx(isOpen ? null : mIdx)}
                    aria-expanded={isOpen}
                    className={`flex w-full items-center justify-between gap-2 px-3 py-2.5 text-left transition-colors ${
                      isOpen
                        ? "bg-[var(--paper-2)] border-b-2 border-[var(--ink)]"
                        : "hover:bg-[var(--hover)]"
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className={`inline-flex h-6 min-w-6 items-center justify-center rounded-[var(--r-sm)] border-2 border-[var(--ink)] px-1 font-mono text-[10px] font-black shrink-0 ${
                          modComplete
                            ? "bg-[var(--acid)] text-[#111]"
                            : mIdx === activeModuleIdx
                              ? "bg-[var(--yellow)] text-[#111]"
                              : "bg-[var(--surface)] text-[var(--ink)]"
                        }`}
                      >
                        M{mod.moduleNumber}
                      </span>
                      <div className="min-w-0">
                        <p className="text-xs font-extrabold text-[var(--ink)] truncate">
                          {mod.title}
                        </p>
                        <Label className="!text-[10px]">
                          {modDone}/{mod.lessons.length} complete
                        </Label>
                      </div>
                    </div>
                    {isOpen ? (
                      <ChevronDown className="h-4 w-4 shrink-0 text-[var(--ink)]" />
                    ) : (
                      <ChevronRight className="h-4 w-4 shrink-0 text-[var(--ink-2)]" />
                    )}
                  </button>

                  {isOpen && (
                    <div className="p-2 space-y-1 bg-[var(--surface)]">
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
                            className={`flex w-full items-center justify-between gap-2 rounded-[var(--r-sm)] border-2 px-2.5 py-2 text-left text-xs transition-all ${
                              isActive
                                ? "border-[var(--ink)] bg-[var(--yellow)] text-[#111] shadow-[var(--sh-sm)] font-black"
                                : "border-transparent hover:border-[var(--ink)] hover:bg-[var(--paper-2)] font-semibold text-[var(--ink)]"
                            }`}
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              {lockedPro ? (
                                <Lock className="h-3.5 w-3.5 shrink-0 text-[var(--ink-3)]" />
                              ) : isDone ? (
                                <CheckCircle2
                                  className={`h-3.5 w-3.5 shrink-0 ${
                                    isActive ? "text-[#12804a]" : "text-[var(--success)]"
                                  }`}
                                />
                              ) : (
                                <Circle className="h-3.5 w-3.5 shrink-0 opacity-40" />
                              )}
                              <span className="truncate">{lesson.title}</span>
                            </div>
                            <span
                              className={`shrink-0 rounded px-1.5 py-0.5 font-mono text-[9px] font-bold ${
                                lockedPro
                                  ? "bg-[var(--yellow)] border border-[var(--ink)] text-[#111]"
                                  : isActive
                                    ? "bg-[#111]/10 text-[#111]"
                                    : "bg-[var(--paper-2)] text-[var(--ink-3)]"
                              }`}
                            >
                              {lockedPro ? "🔒 Pro" : `${lesson.steps.length}s`}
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
