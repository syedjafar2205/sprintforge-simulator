"use client";

import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Flame, Loader2, Trophy, Users, X } from "lucide-react";
import type { MeritRankEntry } from "../../domain/camera-types";
import { useDialogFocusTrap } from "./useDialogFocusTrap";
import { HairlineFigure } from "../ui/HairlineFigure";

interface LeaderboardEntry {
  rank: number;
  displayName: string;
  handle: string;
  college: string;
  xp: number;
  streakDays: number;
  rankLabel: string;
  isCurrentUser: boolean;
}

interface LeaderboardPayload {
  viewerCollege: string;
  myOverallRank: number | null;
  totalStudents: number;
  myCollegeRank: number | null;
  collegeStudentCount: number;
  allCampusTop10: LeaderboardEntry[];
  myCollegeTop10: LeaderboardEntry[];
}

export function LeaderboardModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const [tab, setTab] = useState<"college" | "campus" | "merit">("college");
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<LeaderboardPayload | null>(null);
  const [meritEntries, setMeritEntries] = useState<MeritRankEntry[]>([]);
  const [error, setError] = useState<string | null>(null);
  const dialogRef = useRef<HTMLDivElement | null>(null);

  useDialogFocusTrap(open, dialogRef, undefined, onClose);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setLoading(true);
    setError(null);
    Promise.all([
      fetch("/api/leaderboard").then(async (r) => {
        const j = (await r.json()) as LeaderboardPayload & { error?: string };
        if (!r.ok) throw new Error(j.error || "Could not load leaderboard");
        return j;
      }),
      fetch("/api/leaderboard/merit", { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : null))
        .catch(() => null),
    ])
      .then(([lb, merit]: [LeaderboardPayload, { entries?: MeritRankEntry[] } | null]) => {
        if (!cancelled) {
          setData(lb);
          setMeritEntries(Array.isArray(merit?.entries) ? merit.entries : []);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Could not load leaderboard");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [open]);

  if (!open || typeof document === "undefined") return null;

  const entries =
    tab === "college"
      ? data?.myCollegeTop10 ?? []
      : data?.allCampusTop10 ?? [];

  return createPortal(
    <div
      ref={dialogRef}
      tabIndex={-1}
      role="dialog"
      aria-modal="true"
      aria-label="Campus and Weekly XP Leaderboard"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-[75] bg-black/60 flex items-center justify-center p-3 sm:p-4 pt-[max(0.75rem,env(safe-area-inset-top,0px))] pb-[max(0.75rem,env(safe-area-inset-bottom,0px))] overflow-y-auto overscroll-contain"
    >
      <div className="w-full max-w-[560px] rounded-[var(--r-lg)] border-2 border-[var(--ink)] bg-[var(--surface)] shadow-2xl p-4 sm:p-5 space-y-4">
        <div className="flex items-start justify-between gap-2 pb-2.5 border-b border-[var(--line-soft)]">
          <div className="space-y-1 min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="inline-flex items-center gap-1 rounded border border-[var(--ink)] bg-[var(--yellow)] px-2 py-0.5 font-mono text-[10px] font-black uppercase text-[#111]">
                <Trophy className="h-3 w-3" />
                Live XP Leaderboard
              </span>
              {data?.myOverallRank && (
                <span className="font-mono text-[10.5px] font-bold text-[var(--ink-2)]">
                  Your Campus Rank: #{data.myCollegeRank ?? "—"}/{data.collegeStudentCount || 1} · Overall #{data.myOverallRank}/{data.totalStudents}
                </span>
              )}
            </div>
            <h2 className="headline text-base sm:text-lg text-[var(--ink)]">
              Placement Sprint &amp; Streak Rankings
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Leaderboard"
            className="btn press !h-8 !px-2.5 text-xs shrink-0"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* Clean 3-tab switch (Merit Rank kept strictly separate from Campus XP) */}
        <div className="grid grid-cols-3 gap-1.5 rounded-[var(--r)] border-2 border-[var(--ink)] bg-[var(--paper-2)] p-1">
          <button
            type="button"
            onClick={() => setTab("college")}
            className={`h-8 rounded-[var(--r-sm)] text-xs font-extrabold cursor-pointer truncate px-2 ${
              tab === "college"
                ? "bg-[var(--accent)] text-white border border-[var(--ink)]"
                : "text-[var(--ink-2)]"
            }`}
          >
            My College ({data?.myCollegeTop10.length ?? 0})
          </button>
          <button
            type="button"
            onClick={() => setTab("campus")}
            className={`h-8 rounded-[var(--r-sm)] text-xs font-extrabold cursor-pointer truncate px-2 ${
              tab === "campus"
                ? "bg-[var(--accent)] text-white border border-[var(--ink)]"
                : "text-[var(--ink-2)]"
            }`}
          >
            All XP Top 10
          </button>
          <button
            type="button"
            onClick={() => setTab("merit")}
            className={`h-8 rounded-[var(--r-sm)] text-xs font-extrabold cursor-pointer truncate px-2 ${
              tab === "merit"
                ? "bg-[var(--accent)] text-white border border-[var(--ink)]"
                : "text-[var(--ink-2)]"
            }`}
          >
            Merit ({meritEntries.length})
          </button>
        </div>

        {loading ? (
          <div className="py-8 flex flex-col items-center gap-2 text-xs font-mono text-[var(--ink-2)]">
            <Loader2 className="h-5 w-5 animate-spin text-[var(--accent)]" />
            Loading live rankings...
          </div>
        ) : error ? (
          <p className="rounded-[var(--r-sm)] border border-[var(--ink)] bg-[var(--coral)]/20 p-3 text-xs font-semibold text-[var(--ink)]">
            {error}
          </p>
        ) : tab === "merit" ? (
          meritEntries.length === 0 ? (
            <div className="rounded-[var(--r-sm)] border border-[var(--line-mid)] bg-[var(--paper-2)] p-4 text-center space-y-1.5 text-xs">
              <HairlineFigure
                name="plot"
                size="sm"
                label="Empty bar chart awaiting verified Merit Rank entries"
              />
              <p className="font-bold text-[var(--ink)]">No verified Merit Rank entries yet</p>
              <p className="text-[var(--ink-2)]">
                Pin a Verified Live Interview or pitch + Idea Card to enter Verified Merit Rank (separate from XP).
              </p>
            </div>
          ) : (
            <div className="space-y-2 max-h-[340px] overflow-y-auto pr-0.5">
              <p className="text-[10.5px] font-semibold text-[var(--ink-3)]">
                Separate from XP · 40% Qualifier/Tasks · 30% Interview · 20% Pitch/Idea · 10% Peer Signal
              </p>
              {meritEntries.map((row) => (
                <div
                  key={row.userId}
                  className="rounded-[var(--r-sm)] border border-[var(--line-mid)] bg-[var(--paper-2)] px-3 py-2 flex items-center justify-between gap-2 text-xs"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="h-6 w-6 rounded-full border border-[var(--ink)] bg-[var(--surface)] font-mono text-[10.5px] font-black flex items-center justify-center shrink-0">
                      #{row.rank}
                    </span>
                    <div className="min-w-0">
                      <p className="font-extrabold text-[var(--ink)] truncate">
                        {row.name}{" "}
                        <span className="font-mono text-[10px] font-bold text-[var(--ink-3)]">
                          @{row.username}
                        </span>
                      </p>
                      <p className="text-[10px] text-[var(--ink-2)] truncate">
                        {row.collegeName} · Q:{row.qualifierScore} · I:{row.interviewScore} · P:{row.pitchScore} · Peer:{row.peerScore}
                      </p>
                    </div>
                  </div>
                  <span className="rounded border border-[var(--ink)] bg-[var(--yellow)] text-[#16182e] px-2 py-0.5 font-mono text-[11px] font-black shrink-0 tabular-nums">
                    {row.meritScore}/100
                  </span>
                </div>
              ))}
            </div>
          )
        ) : entries.length === 0 ? (
          <div className="rounded-[var(--r-sm)] border border-[var(--line-mid)] bg-[var(--paper-2)] p-4 text-center space-y-1 text-xs">
            <Users className="h-5 w-5 mx-auto text-[var(--ink-3)]" />
            <p className="font-bold text-[var(--ink)]">You are the first builder in this cohort!</p>
            <p className="text-[var(--ink-2)]">Complete tasks, Coding Arena solves &amp; Qualifier mocks to build XP.</p>
          </div>
        ) : (
          <div className="space-y-1.5 max-h-[340px] overflow-y-auto pr-0.5">
            {entries.map((row) => (
              <div
                key={`${row.rank}-${row.handle}`}
                className={`rounded-[var(--r-sm)] border px-3 py-2 flex items-center justify-between gap-2 text-xs ${
                  row.isCurrentUser
                    ? "border-2 border-[var(--ink)] bg-[var(--yellow)]/35 font-extrabold"
                    : "border-[var(--line-mid)] bg-[var(--paper-2)]"
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="h-6 w-6 rounded-full border border-[var(--ink)] bg-[var(--surface)] font-mono text-[10.5px] font-black flex items-center justify-center shrink-0">
                    #{row.rank}
                  </span>
                  <div className="min-w-0">
                    <p className="font-extrabold text-[var(--ink)] truncate">
                      {row.displayName}{" "}
                      <span className="font-mono text-[10px] font-bold text-[var(--ink-3)]">
                        @{row.handle}
                      </span>
                      {row.isCurrentUser ? " (You)" : ""}
                    </p>
                    <p className="text-[10.5px] text-[var(--ink-2)] truncate">
                      {row.college} · {row.rankLabel}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0 font-mono text-[11px] font-black">
                  <span className="inline-flex items-center gap-0.5 text-[var(--ink-2)]">
                    <Flame className="h-3 w-3 text-amber-500" />
                    {row.streakDays}d
                  </span>
                  <span className="rounded border border-[var(--ink)] bg-[var(--acid)] text-[#111] px-1.5 py-0.5 tabular-nums">
                    {row.xp} XP
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>,
    document.body
  );
}
