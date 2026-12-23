"use client";

import React, { useEffect, useState } from "react";
import { ArrowRight, ChevronDown, X } from "lucide-react";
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
import { AppIconTile } from "../roleloop/AppIconTile";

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

  useEffect(() => {
    if (!open) return;
    setProgram(initialProfile.studyProgram);
    setYear(initialProfile.studyYear);
    setTrackId(initialProfile.roadmapTrackId);
  }, [open, initialProfile.studyProgram, initialProfile.studyYear, initialProfile.roadmapTrackId]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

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
      className="fixed inset-0 z-[125] flex items-end sm:items-center justify-center bg-black/55 backdrop-blur-xs p-0 sm:p-4"
    >
      <div className="rl-sheet-enter w-full max-w-md max-h-[90dvh] overflow-y-auto overscroll-contain rounded-t-2xl sm:rounded-2xl border border-[var(--line-mid)] bg-[var(--surface)] text-[var(--ink)] shadow-2xl pb-[env(safe-area-inset-bottom,0px)] sm:pb-0">
        {/* Compact Header */}
        <div className="flex items-start justify-between gap-3 border-b border-[var(--line-soft)] px-5 py-4">
          <div className="flex items-center gap-3 min-w-0">
            <AppIconTile name="roadmap" size={34} />
            <div className="min-w-0">
              <h2 className="text-[15.5px] font-extrabold tracking-[-0.015em] leading-snug">
                Set your roadmap
              </h2>
              <p className="text-xs text-[var(--ink-3)] leading-snug">
                Switch anytime — nothing is ever lost.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close roadmap picker"
            className="inline-flex h-10 w-10 sm:h-8 sm:w-8 shrink-0 items-center justify-center rounded-lg border border-[var(--line-soft)] bg-[var(--paper)] text-[var(--ink-2)] hover:text-[var(--ink)] cursor-pointer active:scale-[0.96] transition-transform duration-150"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Clean 3-Dropdown Form */}
        <div className="p-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="block space-y-1.5 min-w-0">
              <span className="text-[11.5px] font-bold text-[var(--ink-2)]">Program</span>
              <div className="relative">
                <select
                  value={program}
                  onChange={(e) => {
                    const next = e.target.value as StudyProgram;
                    setProgram(next);
                    if (next === "degree" && year > 3) setYear(3);
                  }}
                  aria-label="Study program"
                  className="rl-input w-full appearance-none !pr-9 min-h-[44px] sm:min-h-[40px] text-base sm:text-[13px] font-semibold bg-[var(--paper)] cursor-pointer"
                >
                  <option value="btech">B.Tech (4 yrs)</option>
                  <option value="degree">Degree (3 yrs)</option>
                </select>
                <ChevronDown className="pointer-events-none h-4 w-4 text-[var(--ink-3)] absolute right-3 top-1/2 -translate-y-1/2" />
              </div>
            </label>

            <label className="block space-y-1.5 min-w-0">
              <span className="text-[11.5px] font-bold text-[var(--ink-2)]">Current Year</span>
              <div className="relative">
                <select
                  value={clampedYear}
                  onChange={(e) => setYear(Number(e.target.value) as StudyYear)}
                  aria-label="Current study year"
                  className="rl-input w-full appearance-none !pr-9 min-h-[44px] sm:min-h-[40px] text-base sm:text-[13px] font-semibold bg-[var(--paper)] cursor-pointer"
                >
                  {years.map((yr) => {
                    const lbl =
                      yr === maxYear
                        ? "Final Year"
                        : yr === 1
                          ? "1st Year"
                          : yr === 2
                            ? "2nd Year"
                            : "3rd Year";
                    return (
                      <option key={yr} value={yr}>
                        {lbl}
                      </option>
                    );
                  })}
                </select>
                <ChevronDown className="pointer-events-none h-4 w-4 text-[var(--ink-3)] absolute right-3 top-1/2 -translate-y-1/2" />
              </div>
            </label>
          </div>

          <label className="block space-y-1.5 min-w-0">
            <span className="text-[11.5px] font-bold text-[var(--ink-2)]">Goal Roadmap</span>
            <div className="relative">
              <select
                value={trackId}
                onChange={(e) => setTrackId(e.target.value as RoadmapTrackId)}
                aria-label="Goal roadmap"
                className="rl-input w-full appearance-none !pr-9 min-h-[44px] sm:min-h-[40px] text-base sm:text-[13px] font-semibold bg-[var(--paper)] cursor-pointer"
              >
                {ROADMAP_TRACKS.map((rt) => (
                  <option key={rt.id} value={rt.id}>
                    {rt.label}
                  </option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none h-4 w-4 text-[var(--ink-3)] absolute right-3 top-1/2 -translate-y-1/2" />
            </div>
          </label>

          {/* Calm 1-Card Live Preview */}
          <div className="rounded-xl border border-[var(--line-soft)] bg-[var(--paper)] px-3.5 py-3 space-y-1">
            <div className="flex flex-wrap items-center justify-between gap-1.5">
              <span className="text-xs font-extrabold text-[var(--ink)]">
                {formatStudyYearLabel(program, clampedYear)} · {selectedTrack.label}
              </span>
              {!fullHubAllowed && startsFreeSql && (
                <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 font-mono text-[10px] font-bold text-[var(--success)]">
                  SQL Free
                </span>
              )}
            </div>
            <p className="text-[11.5px] text-[var(--ink-2)] leading-snug">
              {selectedTrack.tagline}
            </p>
          </div>

          {/* Actions */}
          <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2 border-t border-[var(--line-soft)]">
            {!fullHubAllowed ? (
              <button
                type="button"
                onClick={() =>
                  onSave({
                    studyProgram: program,
                    studyYear: clampedYear,
                    roadmapTrackId: "data_eng",
                  })
                }
                className="text-xs font-bold text-[var(--success)] hover:underline cursor-pointer min-h-[40px] sm:min-h-0"
              >
                Try Free SQL Track
              </button>
            ) : (
              <button
                type="button"
                onClick={onClose}
                className="text-xs font-semibold text-[var(--ink-3)] hover:text-[var(--ink)] cursor-pointer min-h-[40px] sm:min-h-0"
              >
                Skip for now
              </button>
            )}
            <button
              type="button"
              onClick={() =>
                onSave({
                  studyProgram: program,
                  studyYear: clampedYear,
                  roadmapTrackId: trackId,
                })
              }
              className="btn btn-primary press min-h-[44px] sm:!h-10 !px-5 !rounded-xl text-xs font-extrabold cursor-pointer"
            >
              <span>Save Roadmap</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
