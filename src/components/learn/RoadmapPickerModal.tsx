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
        className="rl-picker-sheet flex flex-col w-full sm:max-w-[492px] max-h-[92dvh] overflow-hidden rounded-t-[26px] sm:rounded-[20px] border-t sm:border border-[var(--line-mid)] bg-[var(--surface)] text-[var(--ink)] outline-none"
      >
        {/* Top accent hairline (desktop) & native grabber handle (mobile) */}
        <div aria-hidden="true" className="hidden sm:block h-[3px] w-full shrink-0 bg-[var(--accent)]" />
        <div aria-hidden="true" className="flex sm:hidden justify-center pt-2.5 pb-1 shrink-0">
          <div className="h-1 w-10 rounded-full bg-[var(--line-mid)]" />
        </div>

        {/* Header */}
        <div className="shrink-0 flex items-start justify-between gap-3 px-5 sm:px-6 pt-2.5 sm:pt-5 pb-4 border-b border-[var(--line-soft)]">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] bg-[var(--active)] text-[var(--accent)]">
              <Map className="h-5 w-5" strokeWidth={1.9} />
            </div>
            <div className="min-w-0">
              <h2 className="text-[19px] sm:text-[21px] font-bold tracking-[-0.025em] leading-[1.15] text-[var(--ink)]">
                Set your roadmap
              </h2>
              <p className="mt-0.5 text-[12.5px] text-[var(--ink-3)] leading-snug">
                Switch anytime — nothing is ever lost.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close roadmap picker"
            className="rl-gate-close inline-flex h-10 w-10 sm:h-9 sm:w-9 shrink-0 items-center justify-center rounded-[10px] border border-[var(--line-soft)] bg-[var(--paper)] text-[var(--ink-2)] cursor-pointer"
          >
            <X className="h-4 w-4" strokeWidth={1.9} />
          </button>
        </div>

        {/* Scrollable body */}
        <div className="overflow-y-auto overscroll-contain flex-1">
          {/* Program & Year segmented toggles (native-app thumb controls) */}
          <div className="px-5 sm:px-6 py-4 space-y-3.5 border-b border-[var(--line-soft)]">
            <div className="space-y-1.5">
              <span className="block text-[12px] font-medium text-[var(--ink-3)]">
                Program
              </span>
              <div
                role="radiogroup"
                aria-label="Study program"
                className="grid grid-cols-2 gap-1 rounded-[12px] bg-[var(--paper)] p-1 border border-[var(--line-soft)]"
              >
                {(
                  [
                    { id: "btech", label: "B.Tech · 4 yrs" },
                    { id: "degree", label: "Degree · 3 yrs" },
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
                      className={`rl-seg-btn min-h-[42px] sm:min-h-[38px] rounded-[9px] px-3 text-[13px] font-semibold cursor-pointer ${
                        active
                          ? "bg-[var(--surface)] text-[var(--ink)] shadow-[var(--sh-sm)]"
                          : "text-[var(--ink-2)]"
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-1.5">
              <span className="block text-[12px] font-medium text-[var(--ink-3)]">
                Current year
              </span>
              <div
                role="radiogroup"
                aria-label="Current study year"
                className={`grid gap-1 rounded-[12px] bg-[var(--paper)] p-1 border border-[var(--line-soft)] ${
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
                      className={`rl-seg-btn min-h-[42px] sm:min-h-[38px] rounded-[9px] px-2 text-[13px] font-semibold cursor-pointer ${
                        active
                          ? "bg-[var(--surface)] text-[var(--ink)] shadow-[var(--sh-sm)]"
                          : "text-[var(--ink-2)]"
                      }`}
                    >
                      {shortLbl}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Hairline-divided selectable roadmap track rows */}
          <div className="px-5 sm:px-6 pt-4 pb-2">
            <div className="flex items-center justify-between gap-2 mb-2">
              <span className="text-[12px] font-medium text-[var(--ink-3)]">
                Goal roadmap
              </span>
              <span className="text-[12px] font-medium text-[var(--ink-2)] truncate">
                {formatStudyYearLabel(program, clampedYear)}
              </span>
            </div>

            <div role="radiogroup" aria-label="Goal roadmap" className="divide-y divide-[var(--line-soft)]">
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
                    className={`rl-track-option w-full flex items-center justify-between gap-3 py-3 px-3 text-left rounded-[12px] cursor-pointer ${
                      active ? "bg-[var(--active)]" : ""
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <Icon
                        className={`h-[18px] w-[18px] shrink-0 ${
                          active ? "text-[var(--accent)]" : "text-[var(--ink-3)]"
                        }`}
                        strokeWidth={1.85}
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-[13.5px] font-semibold text-[var(--ink)] truncate">
                            {rt.label}
                          </span>
                          {!fullHubAllowed && rt.trackOrder[0] === "sql" && (
                            <span className="shrink-0 rounded-full bg-[var(--paper)] px-2 py-0.5 text-[10.5px] font-medium text-[var(--success)]">
                              SQL free
                            </span>
                          )}
                        </div>
                        <p className="text-[12px] text-[var(--ink-3)] truncate">
                          {rt.tagline}
                        </p>
                      </div>
                    </div>

                    <span
                      aria-hidden="true"
                      className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${
                        active
                          ? "border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-fg)]"
                          : "border-[var(--line-mid)] bg-transparent"
                      }`}
                    >
                      {active && <Check className="h-3 w-3" strokeWidth={2.8} />}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Flush Action Footer (no "Skip for now") */}
        <div className="shrink-0 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 border-t border-[var(--line-soft)] bg-[var(--paper)] px-5 sm:px-6 py-4 pb-[calc(1rem+env(safe-area-inset-bottom,0px))] sm:pb-4">
          {!fullHubAllowed && !startsFreeSql ? (
            <button
              type="button"
              onClick={() =>
                onSave({
                  studyProgram: program,
                  studyYear: clampedYear,
                  roadmapTrackId: "data_eng",
                })
              }
              className="rl-gate-ghost inline-flex min-h-[40px] items-center justify-center rounded-[10px] px-2 text-[13px] font-semibold text-[var(--success)] cursor-pointer"
            >
              Try Free SQL Track
            </button>
          ) : (
            <span className="hidden sm:inline text-[12px] text-[var(--ink-3)] truncate">
              {selectedTrack.label}
            </span>
          )}

          <button
            ref={saveRef}
            type="button"
            onClick={() =>
              onSave({
                studyProgram: program,
                studyYear: clampedYear,
                roadmapTrackId: trackId,
              })
            }
            className="rl-gate-cta inline-flex min-h-[48px] sm:min-h-[42px] items-center justify-center rounded-[12px] sm:rounded-[10px] px-5 text-[14px] sm:text-[13.5px] font-semibold tracking-[-0.01em] cursor-pointer w-full sm:w-auto sm:ml-auto"
          >
            Save Roadmap
          </button>
        </div>
      </div>
    </div>
  );
}
