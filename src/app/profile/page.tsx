"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, CheckCircle2, GraduationCap, ShieldCheck } from "lucide-react";
import { AppShell } from "../../components/roleloop/AppShell";
import type { User } from "../../domain/types";
import {
  buildYearPhases,
  DEFAULT_STUDY_PROFILE,
  formatStudyYearLabel,
  getMaxYearForProgram,
  getRoadmapTrack,
  inferStudyProfile,
  readLocalStudyProfile,
  ROADMAP_TRACKS,
  saveLocalStudyProfile,
  type RoadmapTrackId,
  type StudyProgram,
  type StudyYear,
} from "../../domain/year-roadmaps";

export default function StudyProfilePage() {
  const [user, setUser] = useState<User | null>(null);
  const [program, setProgram] = useState<StudyProgram>(DEFAULT_STUDY_PROFILE.studyProgram);
  const [year, setYear] = useState<StudyYear>(DEFAULT_STUDY_PROFILE.studyYear);
  const [trackId, setTrackId] = useState<RoadmapTrackId>(DEFAULT_STUDY_PROFILE.roadmapTrackId);
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    let localUser: User | null = null;
    try {
      const raw = window.localStorage.getItem("roleloop_user");
      if (raw) localUser = JSON.parse(raw) as User;
    } catch {
      localUser = null;
    }
    if (localUser) {
      setUser(localUser);
      const localProfile = readLocalStudyProfile(localUser.id);
      const inferred = inferStudyProfile({
        studyProgram: localProfile?.studyProgram,
        studyYear: localProfile?.studyYear,
        roadmapTrackId: localProfile?.roadmapTrackId,
        graduationYear: localUser.graduationYear,
      });
      setProgram(inferred.studyProgram);
      setYear(inferred.studyYear);
      setTrackId(inferred.roadmapTrackId);
    }

    let cancelled = false;
    void fetch("/api/tools/state", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then(
        (
          data: {
            workspace?: {
              studyProgram?: string;
              studyYear?: number;
              roadmapTrackId?: string;
            };
          } | null
        ) => {
          if (cancelled || !data?.workspace) return;
          const ws = data.workspace;
          if (!ws.studyProgram && !ws.studyYear && !ws.roadmapTrackId) return;
          const inferred = inferStudyProfile({
            studyProgram: ws.studyProgram,
            studyYear: ws.studyYear,
            roadmapTrackId: ws.roadmapTrackId,
            graduationYear: localUser?.graduationYear,
          });
          setProgram(inferred.studyProgram);
          setYear(inferred.studyYear);
          setTrackId(inferred.roadmapTrackId);
          if (localUser?.id) saveLocalStudyProfile(localUser.id, inferred);
        }
      )
      .catch(() => {
        // Keep local profile when offline
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const maxYear = getMaxYearForProgram(program);
  const yearOptions: StudyYear[] = maxYear === 3 ? [1, 2, 3] : [1, 2, 3, 4];
  const clampedYear = Math.min(year, maxYear) as StudyYear;

  const activeTrack = useMemo(() => getRoadmapTrack(trackId), [trackId]);
  const activePhase = useMemo(() => {
    const phases = buildYearPhases({
      studyProgram: program,
      studyYear: clampedYear,
      roadmapTrackId: trackId,
    });
    return phases.find((p) => p.year === clampedYear) ?? phases[0];
  }, [program, clampedYear, trackId]);

  async function handleSave() {
    setSaving(true);
    setSavedMsg(null);
    setErrorMsg(null);
    const next = {
      studyProgram: program,
      studyYear: clampedYear,
      roadmapTrackId: trackId,
    };
    const uid = user?.id || "anon";
    saveLocalStudyProfile(uid, next);
    try {
      const res = await fetch("/api/tools/state", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ patch: next }),
      });
      if (!res.ok) {
        setErrorMsg("Saved locally on this device. Please retry online to sync.");
      } else {
        setSavedMsg("Study profile saved — Home, Courses & Practice now match your year.");
      }
    } catch {
      setErrorMsg("Saved locally on this device. Sync will resume once online.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <AppShell groupName="Study Profile" phaseNumber={1} sprintNumber={1} currentUser={user}>
      <div className="mx-auto w-full max-w-2xl space-y-5 pb-10 min-w-0">
        <header className="space-y-1.5">
          <div className="inline-flex items-center gap-1.5 rounded-full border border-[var(--line-soft)] bg-[var(--paper-2)] px-2.5 py-0.5 font-mono text-[10.5px] font-bold uppercase tracking-wider text-[var(--accent)]">
            <GraduationCap className="h-3.5 w-3.5" />
            Study Profile
          </div>
          <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-[var(--ink)]">
            Your Year &amp; Goal Roadmap
          </h1>
          <p className="text-sm text-[var(--ink-2)]">
            Choose where you are right now so RoleLoop shows only the right courses, practice, and mocks first — zero clutter.
          </p>
        </header>

        <section className="rounded-2xl border border-[var(--line-mid)] bg-[var(--surface)] p-5 sm:p-6 shadow-[var(--sh-sm)] space-y-5">
          {/* Student Basics (Read-only) */}
          {user && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--line-soft)] bg-[var(--paper-2)] px-4 py-3 text-xs">
              <div className="min-w-0">
                <p className="font-extrabold text-[var(--ink)] truncate">{user.name}</p>
                <p className="text-[var(--ink-3)] truncate">
                  {[user.college, user.department].filter(Boolean).join(" · ") || user.email}
                </p>
              </div>
              <span className="shrink-0 rounded-full border border-[var(--line-soft)] bg-[var(--surface)] px-2.5 py-1 font-mono text-[10.5px] font-bold text-[var(--ink-2)]">
                {formatStudyYearLabel(program, clampedYear)}
              </span>
            </div>
          )}

          {/* 1. Program Type */}
          <div className="space-y-2">
            <label className="text-xs font-extrabold uppercase tracking-wider text-[var(--ink-2)]">
              1. Program
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {(
                [
                  { id: "btech", label: "B.Tech / B.E.", sub: "4-Year Engineering Path" },
                  { id: "degree", label: "Degree / BCA / B.Sc", sub: "3-Year Focused Path" },
                ] as const
              ).map((opt) => {
                const active = program === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      setProgram(opt.id);
                      if (opt.id === "degree" && year > 3) setYear(3);
                      setSavedMsg(null);
                    }}
                    className={`min-h-[52px] rounded-xl border px-4 py-2.5 text-left transition-colors cursor-pointer ${
                      active
                        ? "border-[var(--accent)] bg-[var(--accent)]/10 text-[var(--ink)]"
                        : "border-[var(--line-soft)] bg-[var(--paper)] text-[var(--ink-2)] hover:border-[var(--line-mid)]"
                    }`}
                  >
                    <p className="text-sm font-extrabold">{opt.label}</p>
                    <p className="text-[11px] text-[var(--ink-3)]">{opt.sub}</p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 2. Current Year */}
          <div className="space-y-2">
            <label className="text-xs font-extrabold uppercase tracking-wider text-[var(--ink-2)]">
              2. Current Year
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {yearOptions.map((yr) => {
                const active = clampedYear === yr;
                const label =
                  yr === maxYear
                    ? "Final Year"
                    : yr === 1
                      ? "1st Year"
                      : yr === 2
                        ? "2nd Year"
                        : "3rd Year";
                return (
                  <button
                    key={yr}
                    type="button"
                    onClick={() => {
                      setYear(yr);
                      setSavedMsg(null);
                    }}
                    className={`min-h-[44px] rounded-xl border px-3 py-2 text-xs font-extrabold transition-colors cursor-pointer ${
                      active
                        ? "border-[var(--accent)] bg-[var(--accent)] text-white"
                        : "border-[var(--line-soft)] bg-[var(--paper)] text-[var(--ink-2)] hover:border-[var(--line-mid)]"
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* 3. Goal Roadmap */}
          <div className="space-y-2">
            <label className="text-xs font-extrabold uppercase tracking-wider text-[var(--ink-2)]">
              3. Goal Roadmap
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {ROADMAP_TRACKS.map((rt) => {
                const active = trackId === rt.id;
                return (
                  <button
                    key={rt.id}
                    type="button"
                    onClick={() => {
                      setTrackId(rt.id);
                      setSavedMsg(null);
                    }}
                    className={`min-h-[54px] rounded-xl border px-3.5 py-2.5 text-left transition-colors cursor-pointer ${
                      active
                        ? "border-[var(--accent)] bg-[var(--accent)]/10 text-[var(--ink)]"
                        : "border-[var(--line-soft)] bg-[var(--paper)] text-[var(--ink-2)] hover:border-[var(--line-mid)]"
                    }`}
                  >
                    <p className="text-xs font-extrabold">{rt.label}</p>
                    <p className="text-[11px] text-[var(--ink-3)] line-clamp-1">{rt.tagline}</p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Live Focus Preview */}
          <div className="rounded-xl border border-[var(--line-soft)] bg-[var(--paper-2)] p-3.5 space-y-1 text-xs">
            <p className="font-extrabold text-[var(--ink)]">
              Your focus: {activePhase.title} · {activeTrack.label}
            </p>
            <p className="text-[var(--ink-2)]">
              {activePhase.subtitle} · Coding Arena default:{" "}
              <strong className="text-[var(--ink)]">{activePhase.arenaDifficulty}</strong> ·{" "}
              {activePhase.projectHint}
            </p>
          </div>

          {savedMsg && (
            <div
              role="status"
              className="flex items-center gap-2 rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-3.5 py-2.5 text-xs font-semibold text-[var(--success)]"
            >
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>{savedMsg}</span>
            </div>
          )}
          {errorMsg && (
            <p role="alert" className="text-xs font-semibold text-[var(--warning)]">
              {errorMsg}
            </p>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleSave()}
              className="btn btn-primary press !h-11 !px-6 !rounded-xl text-sm font-bold disabled:opacity-60 cursor-pointer"
            >
              {saving ? "Saving..." : "Save Profile"}
            </button>
            <Link
              href="/home"
              className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--accent)] hover:underline no-underline"
            >
              Back to Home
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </section>

        <p className="flex items-start gap-2 px-1 text-xs text-[var(--ink-3)]">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[var(--success)]" />
          <span>
            Switching years never deletes your completed lessons, quiz scores, notes, bookmarks, weak spots, or saved AI API keys. You can always explore every track anytime.
          </span>
        </p>
      </div>
    </AppShell>
  );
}
