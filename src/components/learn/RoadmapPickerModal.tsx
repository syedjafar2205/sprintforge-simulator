"use client";

import React, { useEffect, useState } from "react";
import { ArrowRight, CheckCircle2, GraduationCap, X } from "lucide-react";
import {
  formatStudyYearLabel,
  getMaxYearForProgram,
  ROADMAP_TRACKS,
  type RoadmapTrackId,
  type StudyProfile,
  type StudyProgram,
  type StudyYear,
} from "../../domain/year-roadmaps";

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
      <div className="w-full max-w-2xl max-h-[90dvh] overflow-y-auto overscroll-contain rounded-t-2xl sm:rounded-2xl border border-[var(--line-mid)] bg-[var(--surface)] text-[var(--ink)] shadow-2xl pb-[env(safe-area-inset-bottom,0px)] sm:pb-0">
        <div className="sticky top-0 z-10 flex items-start justify-between gap-3 border-b border-[var(--line-soft)] bg-[var(--surface)] px-4 sm:px-5 py-3.5">
          <div className="space-y-0.5 min-w-0">
            <p className="inline-flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-wider text-[var(--accent)]">
              <GraduationCap className="h-3.5 w-3.5" />
              Personalize Learning Hub
            </p>
            <h2 className="text-base sm:text-lg font-extrabold tracking-tight">
              Pick your year &amp; learning roadmap
            </h2>
            <p className="text-xs text-[var(--ink-2)]">
              Shows only the right tracks first. Nothing is ever lost when you switch.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close roadmap picker"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[var(--line-soft)] bg-[var(--paper)] text-[var(--ink-2)] hover:text-[var(--ink)] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-4 sm:p-5 space-y-4">
          {/* Program & Year */}
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] font-extrabold uppercase tracking-wider text-[var(--ink-2)]">
                1. Program &amp; Current Year
              </span>
              <span className="font-mono text-[11px] font-bold text-[var(--accent)]">
                {formatStudyYearLabel(program, clampedYear)}
              </span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  { id: "btech", label: "B.Tech (4 yrs)" },
                  { id: "degree", label: "Degree (3 yrs)" },
                ] as const
              ).map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    setProgram(p.id);
                    if (p.id === "degree" && year > 3) setYear(3);
                  }}
                  className={`min-h-[38px] rounded-lg border px-3 text-xs font-bold cursor-pointer ${
                    program === p.id
                      ? "border-[var(--accent)] bg-[var(--accent)]/12 text-[var(--accent)]"
                      : "border-[var(--line-soft)] bg-[var(--paper)] text-[var(--ink-2)]"
                  }`}
                >
                  {p.label}
                </button>
              ))}
              <span className="w-px self-stretch bg-[var(--line-soft)] mx-0.5 hidden sm:block" />
              {years.map((yr) => {
                const lbl = yr === maxYear ? "Final Yr" : yr === 1 ? "1st Yr" : yr === 2 ? "2nd Yr" : "3rd Yr";
                return (
                  <button
                    key={yr}
                    type="button"
                    onClick={() => setYear(yr)}
                    className={`min-h-[38px] rounded-lg border px-3 text-xs font-bold cursor-pointer ${
                      clampedYear === yr
                        ? "border-[var(--accent)] bg-[var(--accent)] text-white"
                        : "border-[var(--line-soft)] bg-[var(--paper)] text-[var(--ink-2)]"
                    }`}
                  >
                    {lbl}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Goal Roadmap Cards */}
          <div className="space-y-2">
            <span className="text-[11px] font-extrabold uppercase tracking-wider text-[var(--ink-2)]">
              2. Goal Roadmap
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {ROADMAP_TRACKS.map((rt) => {
                const active = trackId === rt.id;
                const startsFreeSql = rt.trackOrder[0] === "sql";
                return (
                  <button
                    key={rt.id}
                    type="button"
                    onClick={() => setTrackId(rt.id)}
                    className={`flex items-start justify-between gap-2 rounded-xl border p-3 text-left transition-colors cursor-pointer ${
                      active
                        ? "border-[var(--accent)] bg-[var(--accent)]/10 text-[var(--ink)]"
                        : "border-[var(--line-soft)] bg-[var(--paper)] text-[var(--ink-2)] hover:border-[var(--line-mid)]"
                    }`}
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-xs font-extrabold text-[var(--ink)]">
                          {rt.label}
                        </span>
                        {!fullHubAllowed && startsFreeSql && (
                          <span className="rounded-full bg-emerald-500/15 px-1.5 py-0.5 font-mono text-[9.5px] font-bold text-[var(--success)]">
                            SQL Free
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-[var(--ink-3)] leading-snug">{rt.tagline}</p>
                    </div>
                    {active && <CheckCircle2 className="h-4 w-4 shrink-0 text-[var(--accent)] mt-0.5" />}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2.5 pt-1 border-t border-[var(--line-soft)]">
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
                className="text-xs font-bold text-[var(--success)] hover:underline cursor-pointer"
              >
                Start Free SQL Track (57 Lessons)
              </button>
            ) : (
              <button
                type="button"
                onClick={onClose}
                className="text-xs font-semibold text-[var(--ink-3)] hover:text-[var(--ink)] cursor-pointer"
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
              <span>Start My Roadmap</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
