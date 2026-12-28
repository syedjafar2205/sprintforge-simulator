"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  Briefcase,
  Check,
  Cloud,
  Code2,
  Database,
  Layout,
  Map,
  Sparkles,
  X,
} from "lucide-react";
import type { VisualTrackId } from "../../domain/visual-syllabus/types";
import {
  formatStudyYearLabel,
  getMaxYearForProgram,
  getRoadmapTrack,
  ROADMAP_TRACKS,
  type RoadmapTrackId,
  type StudyProfile,
  type StudyProgram,
  type StudyYear,
} from "../../domain/year-roadmaps";
import { useDialogFocusTrap } from "../roleloop/useDialogFocusTrap";
import { triggerParticleBurst } from "../ui/ParticleBurst";

const TRACK_ICON: Record<
  RoadmapTrackId,
  React.ComponentType<{ className?: string; strokeWidth?: number }>
> = {
  fullstack_java: Code2,
  python_ai: Sparkles,
  web_frontend: Layout,
  data_eng: Database,
  cloud_devops: Cloud,
  service_oa: Briefcase,
};

const MODULE_SHORT: Record<VisualTrackId, string> = {
  java: "Java",
  python: "Python",
  sql: "SQL",
  web: "HTML/CSS",
  js_react: "React",
  backend: "Backend",
  sysdesign: "Sys Design",
  git: "Git",
  cloud: "Cloud",
  devops: "DevOps",
  data_eng: "Data Eng",
  ml: "ML",
  llm: "LLMs",
  cybersec: "Security",
  core_cs: "Core CS",
  qa_security: "QA",
  pm: "PM",
  sdlc_adlc: "SDLC",
};

export function RoadmapPickerModal({
  open,
  initialProfile,
  fullHubAllowed,
  onClose,
  onSave,
}: {
  open: boolean;
  initialProfile: StudyProfile;
  fullHubAllowed: boolean;
  onClose: () => void;
  onSave: (profile: StudyProfile) => void;
}) {
  const [program, setProgram] = useState<StudyProgram>(initialProfile.studyProgram);
  const [year, setYear] = useState<StudyYear>(initialProfile.studyYear);
  const [trackId, setTrackId] = useState<RoadmapTrackId>(initialProfile.roadmapTrackId);

  const dialogRef = useRef<HTMLDivElement | null>(null);
  const saveRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!open) return;
    setProgram(initialProfile.studyProgram);
    setYear(initialProfile.studyYear);
    setTrackId(initialProfile.roadmapTrackId);
  }, [open, initialProfile.studyProgram, initialProfile.studyYear, initialProfile.roadmapTrackId]);

  useDialogFocusTrap(open, dialogRef, saveRef, onClose);

  if (!open) return null;

  const maxYear = getMaxYearForProgram(program);
  const years: StudyYear[] = maxYear === 3 ? [1, 2, 3] : [1, 2, 3, 4];
  const clampedYear = Math.min(year, maxYear) as StudyYear;
  const selectedTrack = getRoadmapTrack(trackId);
  const startsFreeSql = selectedTrack.trackOrder[0] === "sql";
  const previewModules = selectedTrack.trackOrder.slice(0, 5);
  const extraCount = Math.max(0, selectedTrack.trackOrder.length - previewModules.length);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Choose your learning roadmap"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="rl-gate-backdrop fixed inset-0 z-[125] flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        className="rl-picker-sheet flex flex-col w-full sm:max-w-[500px] max-h-[90dvh] overflow-hidden rounded-t-[24px] sm:rounded-[18px] border-t sm:border border-[var(--line-mid)] bg-[var(--surface)] text-[var(--ink)] outline-none"
      >
        {/* Top accent hairline (desktop) & native grabber handle (mobile) */}
        <div aria-hidden="true" className="hidden sm:block h-[2.5px] w-full shrink-0 bg-[var(--accent)]" />
        <div aria-hidden="true" className="flex sm:hidden justify-center pt-2.5 pb-1 shrink-0">
          <div className="h-1 w-9 rounded-full bg-[var(--line-mid)]" />
        </div>

        {/* Compact Header */}
        <div className="shrink-0 flex items-center justify-between gap-3 px-5 pt-2 sm:pt-4 pb-3.5 border-b border-[var(--line-soft)]">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] bg-[var(--active)] text-[var(--accent)]">
              <Map className="h-[18px] w-[18px]" strokeWidth={1.85} />
            </div>
            <div className="min-w-0">
              <h2 className="text-[16.5px] sm:text-[17.5px] font-bold tracking-[-0.02em] leading-tight text-[var(--ink)]">
                Set your roadmap
              </h2>
              <p className="text-[12px] text-[var(--ink-3)] leading-snug">
                Switch anytime — progress stays saved.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close roadmap picker"
            className="rl-gate-close inline-flex h-9 w-9 sm:h-8 sm:w-8 shrink-0 items-center justify-center rounded-[9px] border border-[var(--line-soft)] bg-[var(--paper)] text-[var(--ink-2)] cursor-pointer"
          >
            <X className="h-4 w-4" strokeWidth={1.85} />
          </button>
        </div>

        {/* Compact scrollbar-free body */}
        <div className="no-scrollbar overflow-y-auto overscroll-contain px-5 py-4 space-y-4">
          {/* Program & Year side-by-side compact segmented controls */}
          <div className="grid grid-cols-1 sm:grid-cols-[auto_1fr] gap-3 items-end">
            <div className="space-y-1">
              <span className="block text-[11.5px] font-medium text-[var(--ink-3)]">
                Program
              </span>
              <div
                role="radiogroup"
                aria-label="Study program"
                className="inline-grid w-full sm:w-auto grid-cols-2 gap-0.5 rounded-[10px] bg-[var(--paper)] p-0.5 border border-[var(--line-soft)]"
              >
                {(
                  [
                    { id: "btech", label: "B.Tech" },
                    { id: "degree", label: "Degree" },
                  ] as const
                ).map((opt) => {
                  const active = program === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() => {
                        setProgram(opt.id);
                        if (opt.id === "degree" && year > 3) setYear(3);
                      }}
                      className={`rl-seg-btn min-h-[38px] sm:min-h-[34px] rounded-[8px] px-3.5 text-[12.5px] cursor-pointer ${
                        active
                          ? "bg-[var(--surface)] text-[var(--ink)] font-semibold shadow-[var(--sh-sm)]"
                          : "text-[var(--ink-2)] font-medium"
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-1">
              <span className="block text-[11.5px] font-medium text-[var(--ink-3)]">
                Year
              </span>
              <div
                role="radiogroup"
                aria-label="Current study year"
                className={`grid gap-0.5 rounded-[10px] bg-[var(--paper)] p-0.5 border border-[var(--line-soft)] ${
                  years.length === 3 ? "grid-cols-3" : "grid-cols-4"
                }`}
              >
                {years.map((yr) => {
                  const active = clampedYear === yr;
                  const shortLbl =
                    yr === maxYear
                      ? "Final"
                      : yr === 1
                        ? "1st"
                        : yr === 2
                          ? "2nd"
                          : "3rd";
                  return (
                    <button
                      key={yr}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() => setYear(yr)}
                      className={`rl-seg-btn min-h-[38px] sm:min-h-[34px] rounded-[8px] px-2 text-[12.5px] cursor-pointer ${
                        active
                          ? "bg-[var(--surface)] text-[var(--ink)] font-semibold shadow-[var(--sh-sm)]"
                          : "text-[var(--ink-2)] font-medium"
                      }`}
                    >
                      {shortLbl}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Compact 2-column interactive roadmap grid */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11.5px] font-medium text-[var(--ink-3)]">
                Choose a track
              </span>
              <span className="text-[11.5px] font-medium text-[var(--ink-2)]">
                {formatStudyYearLabel(program, clampedYear)}
              </span>
            </div>

            <div
              role="radiogroup"
              aria-label="Goal roadmap"
              className="grid grid-cols-1 sm:grid-cols-2 gap-1.5"
            >
              {ROADMAP_TRACKS.map((rt) => {
                const Icon = TRACK_ICON[rt.id];
                const active = rt.id === trackId;
                return (
                  <button
                    key={rt.id}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => setTrackId(rt.id)}
                    className={`rl-track-option flex items-center justify-between gap-2.5 min-h-[46px] sm:min-h-[42px] px-3 rounded-[10px] border text-left cursor-pointer ${
                      active
                        ? "border-[var(--accent)] bg-[var(--active)]"
                        : "border-[var(--line-soft)] bg-[var(--surface)]"
                    }`}
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <Icon
                        className={`h-4 w-4 shrink-0 ${
                          active ? "text-[var(--accent)]" : "text-[var(--ink-3)]"
                        }`}
                        strokeWidth={1.85}
                      />
                      <span
                        className={`text-[12.5px] truncate ${
                          active
                            ? "font-semibold text-[var(--ink)]"
                            : "font-medium text-[var(--ink-2)]"
                        }`}
                      >
                        {rt.label}
                      </span>
                    </span>

                    {active && (
                      <span
                        aria-hidden="true"
                        className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-[var(--accent)] text-[var(--accent-fg)]"
                      >
                        <Check className="h-2.5 w-2.5" strokeWidth={3} />
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Live interactive path preview for the selected track */}
          <div className="rounded-[12px] bg-[var(--paper)] px-3.5 py-2.5 space-y-2 border border-[var(--line-soft)]">
            <p className="text-[12px] text-[var(--ink-2)] leading-snug">
              {selectedTrack.tagline}
            </p>
            <div className="flex flex-wrap items-center gap-1.5">
              {previewModules.map((mod) => (
                <span
                  key={mod}
                  className="inline-flex items-center rounded-md bg-[var(--surface)] border border-[var(--line-soft)] px-2 py-0.5 text-[11px] font-medium text-[var(--ink-2)]"
                >
                  {MODULE_SHORT[mod] ?? mod}
                </span>
              ))}
              {extraCount > 0 && (
                <span className="text-[11px] font-medium text-[var(--ink-3)] pl-0.5">
                  +{extraCount} more
                </span>
              )}
              {!fullHubAllowed && startsFreeSql && (
                <span className="ml-auto rounded-full bg-[var(--active)] px-2 py-0.5 text-[10.5px] font-semibold text-[var(--success)]">
                  SQL free
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Clean Action Footer (no duplicate track label, no "Skip for now") */}
        <div className="shrink-0 flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2 border-t border-[var(--line-soft)] bg-[var(--paper)] px-5 py-3.5 pb-[calc(0.9rem+env(safe-area-inset-bottom,0px))] sm:pb-3.5">
          {!fullHubAllowed && !startsFreeSql && (
            <button
              type="button"
              onClick={() =>
                onSave({
                  studyProgram: program,
                  studyYear: clampedYear,
                  roadmapTrackId: "data_eng",
                })
              }
              className="rl-gate-ghost inline-flex min-h-[40px] sm:min-h-[38px] items-center justify-center rounded-[10px] px-3 text-[12.5px] font-semibold text-[var(--success)] cursor-pointer sm:mr-auto"
            >
              Try Free SQL Track
            </button>
          )}

          <button
            ref={saveRef}
            type="button"
            onClick={() => {
              triggerParticleBurst(saveRef.current, { count: 10 });
              onSave({
                studyProgram: program,
                studyYear: clampedYear,
                roadmapTrackId: trackId,
              });
            }}
            className="rl-gate-cta inline-flex min-h-[44px] sm:min-h-[38px] items-center justify-center rounded-[11px] sm:rounded-[9px] px-5 text-[13.5px] sm:text-[13px] font-semibold tracking-[-0.01em] cursor-pointer w-full sm:w-auto"
          >
            Save Roadmap
          </button>
        </div>
      </div>
    </div>
  );
}
