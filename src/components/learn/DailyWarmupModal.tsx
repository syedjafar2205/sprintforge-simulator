"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  CheckCircle2,
  Clock,
  Flame,
  RotateCcw,
  Sparkles,
  X,
  XCircle,
} from "lucide-react";
import {
  WARMUP_STREAK_STORAGE_KEY,
  computeNextWarmupStreak,
  getDailyWarmupPack,
  getYesterdayIso,
  type DailyWarmupCategory,
  type WarmupStreakState,
} from "../../domain/daily-warmup";
import { Button, Mark } from "../roleloop/ui";
import { useDialogFocusTrap } from "../roleloop/useDialogFocusTrap";

export interface DailyWarmupModalProps {
  open: boolean;
  onClose: () => void;
  dateIso?: string;
  contextLabel?: string;
}

const CATEGORY_COLORS: Record<DailyWarmupCategory, "mint" | "orange" | "indigo"> = {
  "SQL Querying": "mint",
  "Code Debug Spot": "orange",
  "System Design / AI Agents": "indigo",
};

function readStoredWarmupStreak(): WarmupStreakState | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(WARMUP_STREAK_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<WarmupStreakState>;
    if (
      typeof parsed.streak === "number" &&
      typeof parsed.lastCompletedDate === "string"
    ) {
      return {
        streak: Math.max(0, parsed.streak),
        lastCompletedDate: parsed.lastCompletedDate,
        totalCompletedDays:
          typeof parsed.totalCompletedDays === "number"
            ? parsed.totalCompletedDays
            : 1,
        lastScore: typeof parsed.lastScore === "number" ? parsed.lastScore : 0,
      };
    }
    return null;
  } catch {
    return null;
  }
}

export function DailyWarmupModal({
  open,
  onClose,
  dateIso,
  contextLabel = "Visual Learning Studio",
}: DailyWarmupModalProps) {
  const pack = useMemo(() => getDailyWarmupPack(dateIso), [dateIso]);
  const [selectedAnswers, setSelectedAnswers] = useState<Record<string, number>>({});
  const [streakState, setStreakState] = useState<WarmupStreakState | null>(() =>
    readStoredWarmupStreak()
  );

  const dialogRef = useRef<HTMLDivElement | null>(null);
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);

  useDialogFocusTrap(open, dialogRef, closeBtnRef, onClose);

  useEffect(() => {
    if (open) {
      setStreakState(readStoredWarmupStreak());
    }
  }, [open]);

  const answeredCount = pack.questions.filter(
    (q) => typeof selectedAnswers[q.id] === "number"
  ).length;
  const correctCount = pack.questions.filter(
    (q) => selectedAnswers[q.id] === q.correctIndex
  ).length;
  const allAnswered = answeredCount === pack.questions.length;

  useEffect(() => {
    if (!open || !allAnswered || typeof window === "undefined") return;
    const prev = readStoredWarmupStreak();
    const next = computeNextWarmupStreak(prev, pack.dateIso, correctCount);
    try {
      window.localStorage.setItem(WARMUP_STREAK_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore storage errors
    }
    setStreakState(next);
  }, [open, allAnswered, pack.dateIso, correctCount]);

  if (!open) return null;

  const yesterdayIso = getYesterdayIso(pack.dateIso);
  const activeStreak =
    streakState &&
    (streakState.lastCompletedDate === pack.dateIso ||
      streakState.lastCompletedDate === yesterdayIso)
      ? streakState.streak
      : 0;
  const completedToday = streakState?.lastCompletedDate === pack.dateIso;

  function handleSelectOption(questionId: string, optionIdx: number) {
    setSelectedAnswers((prev) => {
      if (typeof prev[questionId] === "number") return prev;
      return { ...prev, [questionId]: optionIdx };
    });
  }

  function handleResetPractice() {
    setSelectedAnswers({});
  }

  const modalNode = (
    <div
      ref={dialogRef}
      tabIndex={-1}
      role="dialog"
      aria-modal="true"
      aria-label="Daily 5-Minute Warmup"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-[70] flex items-center justify-center p-2.5 sm:p-5 pt-[max(0.625rem,env(safe-area-inset-top,0px))] pb-[max(0.625rem,env(safe-area-inset-bottom,0px))] bg-black/55 backdrop-blur-md overscroll-contain"
    >
      <div className="relative z-10 flex w-full max-w-2xl max-h-[90dvh] flex-col overflow-hidden rounded-[var(--r-lg)] border-2 border-[var(--ink)] bg-[var(--surface)] shadow-[var(--sh-xl)]">
        {/* Header */}
        <div className="flex flex-wrap items-start justify-between gap-2 border-b border-[var(--line-mid)] bg-[var(--paper-2)] px-3.5 py-3 sm:px-5">
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <Mark color="yellow" className="!text-[10px]">
                <Sparkles className="h-3 w-3" />
                Daily 5m Warmup
              </Mark>
              <span className="inline-flex items-center gap-1 rounded-md border border-[var(--line-mid)] bg-[var(--surface)] px-2 py-0.5 font-mono text-[10px] font-bold text-[var(--ink-2)]">
                <Clock className="h-3 w-3 text-[var(--accent)]" />
                {pack.dateIso} · ~{pack.estimatedMinutes} min
              </span>
              <span
                data-testid="warmup-streak-badge"
                className="inline-flex items-center gap-1 rounded-md border border-[#EA580C]/30 bg-[#FFF7ED] dark:bg-[#7C2D12]/40 px-2 py-0.5 font-mono text-[10px] font-extrabold text-[#C2410C] dark:text-[#FED7AA]"
              >
                <Flame className="h-3 w-3 shrink-0" />
                {activeStreak}d Streak
              </span>
            </div>
            <h2 className="headline text-base sm:text-lg text-[var(--ink)] leading-snug">
              3-Question Daily Sharpener · {contextLabel}
            </h2>
          </div>

          <Button
            ref={closeBtnRef}
            type="button"
            size="sm"
            onClick={onClose}
            aria-label="Close Daily Warmup"
            className="!h-8 !w-8 !p-0 shrink-0"
          >
            <X className="h-4 w-4" />
          </Button>
        </div>

        {/* Sub-bar: Progress & Score */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--line-soft)] bg-[var(--surface)] px-3.5 py-2 sm:px-5 text-xs">
          <div className="flex items-center gap-2 min-w-0">
            <span className="font-mono text-[11px] font-bold text-[var(--ink-2)] tabular-nums">
              {answeredCount} / {pack.questions.length} Answered
            </span>
            <span className="text-[var(--ink-4)]">·</span>
            <span className="font-mono text-[11px] font-extrabold text-[var(--success)] tabular-nums">
              {correctCount} / {pack.questions.length} Correct
            </span>
          </div>
          <div className="flex items-center gap-2">
            {completedToday && (
              <span className="inline-flex items-center gap-1 rounded-md bg-[#ECFDF5] dark:bg-[#064E3B]/50 border border-[#10B981]/30 px-2 py-0.5 font-mono text-[10px] font-extrabold text-[#047857] dark:text-[#A7F3D0]">
                <CheckCircle2 className="h-3 w-3" />
                Today Logged
              </span>
            )}
            {answeredCount > 0 && (
              <Button
                type="button"
                size="sm"
                onClick={handleResetPractice}
                className="!h-7 !px-2 text-[11px]"
              >
                <RotateCcw className="h-3 w-3" />
                Reset
              </Button>
            )}
          </div>
        </div>

        {/* Scrollable Question Stack */}
        <div className="flex-1 overflow-y-auto overscroll-contain p-3.5 sm:p-5 space-y-4 min-w-0">
          {pack.questions.map((q, qIdx) => {
            const picked = selectedAnswers[q.id];
            const isAnswered = typeof picked === "number";
            const isCorrect = picked === q.correctIndex;

            return (
              <section
                key={q.id}
                className="rounded-[var(--r)] border border-[var(--line-mid)] bg-[var(--paper-2)] p-3 sm:p-4 space-y-2.5 min-w-0"
              >
                <div className="flex flex-wrap items-center justify-between gap-1.5">
                  <Mark color={CATEGORY_COLORS[q.category]} className="!text-[10px]">
                    Q{qIdx + 1} · {q.category}
                  </Mark>
                  {isAnswered && (
                    <span
                      className={`inline-flex items-center gap-1 font-mono text-[10.5px] font-extrabold ${
                        isCorrect ? "text-[var(--success)]" : "text-[var(--danger)]"
                      }`}
                    >
                      {isCorrect ? (
                        <>
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Correct
                        </>
                      ) : (
                        <>
                          <XCircle className="h-3.5 w-3.5" />
                          Review Answer
                        </>
                      )}
                    </span>
                  )}
                </div>

                <h3 className="text-xs sm:text-sm font-extrabold text-[var(--ink)] leading-snug break-words">
                  {q.title}
                </h3>
                <p className="text-xs text-[var(--ink-2)] leading-relaxed break-words">
                  {q.prompt}
                </p>

                {q.codeSnippet && (
                  <pre className="rl-code-scroll overflow-x-hidden whitespace-pre-wrap break-words [overflow-wrap:anywhere] max-w-full rounded-[var(--r-sm)] border border-[var(--line-mid)] bg-[#141629] p-2.5 font-mono text-[11px] leading-relaxed text-[#E2E8F0]">
                    <code>{q.codeSnippet}</code>
                  </pre>
                )}

                <div className="space-y-1.5 pt-0.5">
                  {q.options.map((opt, optIdx) => {
                    const selected = picked === optIdx;
                    const showRight = isAnswered && optIdx === q.correctIndex;
                    const showWrong = isAnswered && selected && optIdx !== q.correctIndex;

                    return (
                      <button
                        key={optIdx}
                        type="button"
                        disabled={isAnswered}
                        onClick={() => handleSelectOption(q.id, optIdx)}
                        className={`w-full min-h-9 rounded-[var(--r-sm)] border px-3 py-2 text-left text-xs leading-snug transition-colors cursor-pointer disabled:cursor-default break-words whitespace-normal flex items-start gap-2 ${
                          showRight
                            ? "border-[var(--success)] bg-[var(--surface)] text-[var(--ink)] font-bold"
                            : showWrong
                              ? "border-[var(--danger)] bg-[var(--surface)] text-[var(--danger)] font-bold"
                              : "border-[var(--line-soft)] bg-[var(--surface)] text-[var(--ink-2)] hover:border-[var(--accent)] hover:text-[var(--ink)] font-medium"
                        }`}
                      >
                        <span className="font-mono text-[10.5px] font-extrabold text-[var(--ink-3)] shrink-0 mt-0.5">
                          {String.fromCharCode(65 + optIdx)}.
                        </span>
                        <span className="min-w-0 flex-1">{opt}</span>
                      </button>
                    );
                  })}
                </div>

                {isAnswered && (
                  <div
                    className={`rounded-[var(--r-sm)] border p-2.5 text-[11.5px] leading-relaxed break-words ${
                      isCorrect
                        ? "border-[var(--success)]/40 bg-[#ECFDF5]/80 dark:bg-[#064E3B]/30 text-[var(--ink)]"
                        : "border-[var(--warning)]/40 bg-[#FEF3C7]/70 dark:bg-[#78350F]/30 text-[var(--ink)]"
                    }`}
                  >
                    <p className="font-extrabold mb-0.5">
                      {isCorrect ? "Why this works:" : "Key takeaway:"}
                    </p>
                    <p className="text-[var(--ink-2)]">{q.explanation}</p>
                  </div>
                )}
              </section>
            );
          })}

          {allAnswered && (
            <div className="rounded-[var(--r)] border-2 border-[var(--ink)] bg-[var(--paper-2)] p-3.5 sm:p-4 flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-0.5 min-w-0">
                <p className="text-xs sm:text-sm font-extrabold text-[var(--ink)]">
                  Warmup Complete · {correctCount} / {pack.questions.length} Correct
                </p>
                <p className="text-[11.5px] text-[var(--ink-2)]">
                  Streak updated to{" "}
                  <strong>{streakState?.streak ?? 1} day(s)</strong> (saved locally on this browser).
                </p>
              </div>
              <Button
                type="button"
                size="sm"
                variant="primary"
                onClick={onClose}
                className="!h-9 !px-4 text-xs font-extrabold shrink-0"
              >
                Back to Learning
              </Button>
            </div>
          )}
        </div>
      </div>
    </div>
  );

  if (typeof document !== "undefined") {
    return createPortal(modalNode, document.body);
  }
  return modalNode;
}
