"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  Bug,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Sparkles,
} from "lucide-react";
import { getPrBugSpotterChallenge } from "../../domain/pr-bug-spotter";
import type { PreferredProjectLanguage, RoleId } from "../../domain/types";

export interface SeniorPrBugSpotterProps {
  projectNumber: number;
  roleId: RoleId;
  preferredLanguage?: PreferredProjectLanguage;
  workingDay?: number;
}

const REVIEW_DURATION_SECONDS = 60;

export function SeniorPrBugSpotter({
  projectNumber,
  roleId,
  preferredLanguage,
  workingDay = 1,
}: SeniorPrBugSpotterProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [challengeOffset, setChallengeOffset] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState(REVIEW_DURATION_SECONDS);
  const [selectedLine, setSelectedLine] = useState<number | null>(null);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [reviewedCount, setReviewedCount] = useState(0);

  const challenge = useMemo(
    () =>
      getPrBugSpotterChallenge({
        projectNumber,
        roleId,
        preferredLanguage,
        workingDay,
        challengeOffset,
      }),
    [projectNumber, roleId, preferredLanguage, workingDay, challengeOffset]
  );

  const hasAnsweredBoth = selectedLine !== null && selectedOption !== null;
  const isExactCatch =
    hasAnsweredBoth &&
    selectedLine === challenge.bugLineNumber &&
    selectedOption === challenge.correctOptionIndex;

  // Reset per-challenge state cleanly when role/project/day/stack changes
  useEffect(() => {
    setChallengeOffset(0);
    setSelectedLine(null);
    setSelectedOption(null);
    setSecondsLeft(REVIEW_DURATION_SECONDS);
  }, [projectNumber, roleId, preferredLanguage, workingDay]);

  // Gentle 60s countdown while panel is open and not yet caught; never locks student out at 0
  useEffect(() => {
    if (!isOpen || isExactCatch) return;
    const intervalId = window.setInterval(() => {
      setSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(intervalId);
  }, [isOpen, isExactCatch]);

  function handleToggleOpen() {
    setIsOpen((prev) => {
      const next = !prev;
      if (next && !hasAnsweredBoth) {
        setSecondsLeft(REVIEW_DURATION_SECONDS);
      }
      return next;
    });
  }

  function handlePickLine(lineNum: number) {
    setSelectedLine(lineNum);
    if (
      selectedOption !== null &&
      lineNum === challenge.bugLineNumber &&
      selectedOption === challenge.correctOptionIndex &&
      !isExactCatch
    ) {
      setReviewedCount((c) => c + 1);
    }
  }

  function handlePickOption(optIdx: number) {
    setSelectedOption(optIdx);
    if (
      selectedLine !== null &&
      selectedLine === challenge.bugLineNumber &&
      optIdx === challenge.correctOptionIndex &&
      !isExactCatch
    ) {
      setReviewedCount((c) => c + 1);
    }
  }

  function handleNextChallenge() {
    setChallengeOffset((n) => n + 1);
    setSelectedLine(null);
    setSelectedOption(null);
    setSecondsLeft(REVIEW_DURATION_SECONDS);
  }

  const formattedTimer = `00:${String(secondsLeft).padStart(2, "0")}`;

  return (
    <section
      aria-label="60-Second Senior PR Bug-Spotter"
      className="rounded-2xl border border-[#4F46E5]/25 bg-[var(--surface)] shadow-[var(--sh-sm)] overflow-hidden min-w-0"
    >
      {/* Collapsed-by-default header */}
      <button
        type="button"
        onClick={handleToggleOpen}
        aria-expanded={isOpen}
        className="w-full px-3.5 sm:px-4 py-3 bg-gradient-to-r from-[#4F46E5]/[0.08] via-[#4F46E5]/[0.03] to-transparent flex flex-wrap items-center justify-between gap-2.5 text-left cursor-pointer hover:from-[#4F46E5]/[0.14] transition-colors min-w-0"
      >
        <div className="flex items-center gap-2.5 min-w-0 flex-1">
          <span className="h-8 w-8 rounded-xl bg-[#4F46E5] text-white flex items-center justify-center shrink-0 shadow-xs">
            <Bug className="h-4 w-4" />
          </span>
          <div className="min-w-0">
            <p className="text-xs sm:text-sm font-extrabold text-[var(--ink)] leading-snug break-words">
              60-Second Senior PR Bug-Spotter (Optional Bonus)
            </p>
            <p className="text-[11px] text-[var(--ink-2)] leading-snug break-words">
              {challenge.roleLabel} · {challenge.stackLabel} — Spot 1 subtle bug before merge
            </p>
          </div>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-lg border border-[#4F46E5]/30 bg-[#4F46E5] text-white px-3 py-1.5 text-[11px] font-extrabold shrink-0 whitespace-nowrap shadow-xs">
          {isOpen ? (
            <>
              Hide Review
              <ChevronUp className="h-3.5 w-3.5" />
            </>
          ) : (
            <>
              Start 60s Review
              <ChevronDown className="h-3.5 w-3.5" />
            </>
          )}
        </span>
      </button>

      {isOpen && (
        <div className="p-3.5 sm:p-4 border-t border-[var(--line-soft)] space-y-3.5 min-w-0">
          {/* PR metadata + gentle countdown */}
          <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
            <div className="min-w-0 space-y-0.5">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="rounded-md bg-[#4F46E5]/12 border border-[#4F46E5]/25 px-2 py-0.5 font-mono text-[10px] font-extrabold text-[#4F46E5] dark:text-[#A5B4FC]">
                  {challenge.stackLabel}
                </span>
                <span className="font-mono text-[10.5px] font-bold text-[var(--ink-3)] break-all">
                  {challenge.filePath}
                </span>
              </div>
              <p className="text-xs sm:text-sm font-extrabold text-[var(--ink)] break-words">
                PR: {challenge.prTitle}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {reviewedCount > 0 && (
                <span className="rounded-lg border border-emerald-500/35 bg-emerald-500/10 px-2 py-1 font-mono text-[10.5px] font-extrabold text-emerald-700 dark:text-emerald-300">
                  Caught: {reviewedCount}
                </span>
              )}
              <span
                className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 font-mono text-[11px] font-extrabold tabular-nums ${
                  isExactCatch
                    ? "border-emerald-500/35 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                    : secondsLeft === 0
                      ? "border-amber-500/40 bg-amber-500/10 text-amber-800 dark:text-amber-300"
                      : secondsLeft <= 15
                        ? "border-amber-500/40 bg-amber-500/10 text-amber-800 dark:text-amber-300"
                        : "border-[#4F46E5]/30 bg-[#4F46E5]/10 text-[#4F46E5] dark:text-[#A5B4FC]"
                }`}
              >
                <Clock className="h-3 w-3 shrink-0" />
                {isExactCatch
                  ? `Caught (${REVIEW_DURATION_SECONDS - secondsLeft}s)`
                  : secondsLeft === 0
                    ? "00:00 · No rush, finish review"
                    : formattedTimer}
              </span>
            </div>
          </div>

          {/* Step 1: Tap the buggy line */}
          <div className="space-y-1.5 min-w-0">
            <p className="text-[11px] font-extrabold text-[var(--ink)] flex flex-wrap items-center justify-between gap-1">
              <span>Step 1: Tap the buggy line in this PR diff</span>
              {selectedLine !== null && (
                <span className="font-mono text-[10.5px] text-[#4F46E5] dark:text-[#A5B4FC]">
                  Selected: Line {selectedLine}
                </span>
              )}
            </p>
            <div
              role="list"
              aria-label="PR diff lines"
              className="rounded-xl border border-slate-800 bg-[#0F172A] p-2 font-mono text-[11px] sm:text-xs text-slate-100 overflow-x-auto leading-relaxed space-y-0.5 min-w-0"
            >
              {challenge.lines.map((lineText, idx) => {
                const lineNum = idx + 1;
                const isPicked = selectedLine === lineNum;
                const isTrueBugLine = lineNum === challenge.bugLineNumber;
                const showGreen = hasAnsweredBoth && isPicked && isExactCatch;
                const showAmber = hasAnsweredBoth && isPicked && !isExactCatch;

                return (
                  <button
                    key={`${challenge.id}-line-${lineNum}`}
                    type="button"
                    onClick={() => handlePickLine(lineNum)}
                    aria-pressed={isPicked}
                    className={`w-full text-left flex items-start gap-2 rounded-md px-2 py-1.5 transition-colors cursor-pointer min-w-0 ${
                      showGreen
                        ? "bg-emerald-500/25 text-emerald-100 ring-1 ring-emerald-400"
                        : showAmber
                          ? "bg-amber-500/25 text-amber-100 ring-1 ring-amber-400"
                          : isPicked
                            ? "bg-[#4F46E5]/35 text-white ring-1 ring-[#818CF8]"
                            : hasAnsweredBoth && !isExactCatch && isTrueBugLine
                              ? "bg-emerald-500/10 text-emerald-200 ring-1 ring-emerald-500/40"
                              : "hover:bg-white/5 text-slate-200"
                    }`}
                  >
                    <span className="w-5 shrink-0 text-right font-mono text-[10px] text-slate-400 select-none pt-0.5">
                      {lineNum}
                    </span>
                    <span className="min-w-0 flex-1 whitespace-pre-wrap break-words">
                      {lineText}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Step 2: Pick why it fails */}
          <div className="space-y-1.5 min-w-0">
            <p className="text-[11px] font-extrabold text-[var(--ink)]">
              Step 2: Why does this cause a bug or risk?
            </p>
            <div className="space-y-1.5 min-w-0">
              {challenge.options.map((optText, optIdx) => {
                const isPicked = selectedOption === optIdx;
                const isCorrectOpt = optIdx === challenge.correctOptionIndex;
                const showGreen = hasAnsweredBoth && isPicked && isExactCatch;
                const showAmber = hasAnsweredBoth && isPicked && !isExactCatch;

                return (
                  <button
                    key={`${challenge.id}-opt-${optIdx}`}
                    type="button"
                    onClick={() => handlePickOption(optIdx)}
                    aria-pressed={isPicked}
                    className={`w-full text-left flex items-start gap-2 rounded-xl border px-3 py-2 text-xs transition-colors cursor-pointer min-w-0 ${
                      showGreen
                        ? "border-emerald-500 bg-emerald-500/12 text-[var(--ink)] font-bold"
                        : showAmber
                          ? "border-amber-500 bg-amber-500/12 text-[var(--ink)] font-bold"
                          : isPicked
                            ? "border-[#4F46E5] bg-[#4F46E5]/10 text-[var(--ink)] font-bold"
                            : hasAnsweredBoth && !isExactCatch && isCorrectOpt
                              ? "border-emerald-500/45 bg-emerald-500/5 text-[var(--ink)]"
                              : "border-[var(--line-mid)] bg-[var(--paper-2)] text-[var(--ink-2)] hover:border-[#4F46E5]/50 hover:text-[var(--ink)]"
                    }`}
                  >
                    <span className="font-mono text-[10px] font-black rounded px-1.5 py-0.5 border border-[var(--line-mid)] bg-[var(--surface)] text-[var(--ink-2)] shrink-0 mt-0.5">
                      {String.fromCharCode(65 + optIdx)}
                    </span>
                    <span className="min-w-0 flex-1 break-words leading-snug">
                      {optText}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Instant Green / Amber Senior Review Feedback */}
          {hasAnsweredBoth && (
            <div
              role="status"
              className={`rounded-xl border p-3 text-xs space-y-1 min-w-0 ${
                isExactCatch
                  ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-950 dark:text-emerald-200"
                  : "border-amber-500/45 bg-amber-500/10 text-amber-950 dark:text-amber-200"
              }`}
            >
              <div className="flex items-start gap-2 min-w-0">
                {isExactCatch ? (
                  <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                ) : (
                  <AlertTriangle className="h-4 w-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                )}
                <div className="min-w-0 space-y-1">
                  <p className="font-extrabold leading-snug break-words">
                    {isExactCatch
                      ? `Sharp Senior Catch! Line ${challenge.bugLineNumber} is the exact bug.`
                      : selectedLine === challenge.bugLineNumber
                        ? `Right line (Line ${challenge.bugLineNumber})! Re-check why it fails:`
                        : selectedOption === challenge.correctOptionIndex
                          ? `Right root cause, though the bug lives on Line ${challenge.bugLineNumber}:`
                          : `Good try — check Line ${challenge.bugLineNumber} (${String.fromCharCode(
                              65 + challenge.correctOptionIndex
                            )}):`}
                  </p>
                  <p className="text-[11.5px] font-medium leading-relaxed break-words opacity-95">
                    <Sparkles className="h-3 w-3 inline mr-1 -mt-0.5" />
                    {challenge.seniorExplanation}
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Footer actions */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-[var(--line-soft)]">
            <span className="text-[11px] text-[var(--ink-3)] font-medium">
              {hasAnsweredBoth
                ? "Try another PR to sharpen your review speed."
                : "Select both a line and a root cause for instant senior feedback."}
            </span>
            <button
              type="button"
              onClick={handleNextChallenge}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#4F46E5]/35 bg-[#4F46E5]/10 hover:bg-[#4F46E5]/20 text-[#4F46E5] dark:text-[#A5B4FC] px-3 py-1.5 text-[11px] font-extrabold cursor-pointer shrink-0 whitespace-nowrap transition-colors"
            >
              Next PR Challenge
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
