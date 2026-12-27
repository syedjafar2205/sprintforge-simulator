"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Bookmark,
  Brain,
  CheckCircle2,
  Play,
  RotateCcw,
  Trash2,
} from "lucide-react";
import type { InterviewBankQuestion } from "../../domain/interview-bank-types";
import { markReviewItemResult, splitReviewQueue } from "../../domain/spaced-repetition";
import {
  loadLessonBookmarks,
  removeLessonBookmark,
  saveLessonBookmarks,
  type LessonBookmarkNote,
} from "../../domain/student-cockpit";
import type { SpacedRepetitionItem } from "../../domain/types";
import { Button, Card, Mark } from "../roleloop/ui";
import { HairlineFigure } from "../ui/HairlineFigure";

export function MistakeNotebookPanel({
  userScope = "anon",
  wrongQueue,
  onUpdateWrongQueue,
  questions,
  onOpenChallenge,
}: {
  userScope?: string;
  wrongQueue: SpacedRepetitionItem[];
  onUpdateWrongQueue?: (next: SpacedRepetitionItem[]) => void;
  questions: InterviewBankQuestion[];
  onOpenChallenge: (q: InterviewBankQuestion) => void;
}) {
  const [bookmarks, setBookmarks] = useState<LessonBookmarkNote[]>([]);
  const [cardIdx, setCardIdx] = useState(0);
  const [flipped, setFlipped] = useState(false);

  useEffect(() => {
    setBookmarks(loadLessonBookmarks(userScope));
  }, [userScope]);

  const { active, dueNow, mastered } = useMemo(
    () => splitReviewQueue(wrongQueue),
    [wrongQueue]
  );
  const activeDeck = useMemo(
    () => (dueNow.length > 0 ? dueNow : active),
    [dueNow, active]
  );
  const clampedIdx = activeDeck.length > 0 ? cardIdx % activeDeck.length : 0;
  const activeCard = activeDeck[clampedIdx] ?? null;

  const matchedQuestion = useMemo(
    () =>
      activeCard && activeCard.source === "arena"
        ? questions.find((q) => q.id === activeCard.id) ?? null
        : null,
    [activeCard, questions]
  );

  function handleFlashcardGrade(passed: boolean) {
    if (!activeCard || !onUpdateWrongQueue) return;
    const nextQueue = markReviewItemResult(wrongQueue, activeCard.id, passed);
    onUpdateWrongQueue(nextQueue);
    setFlipped(false);
    setCardIdx((prev) => (activeDeck.length > 1 ? (prev + 1) % activeDeck.length : 0));
  }

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* LEFT: 5-Min Active Recall Flashcards */}
        <Card className="lg:col-span-7 p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="space-y-0.5">
              <div className="flex items-center gap-2">
                <Mark color="indigo">5-Min Active Recall</Mark>
                <span className="font-mono text-[11px] font-bold text-[var(--ink-2)]">
                  {dueNow.length} due now · {active.length} active · {mastered.length} mastered
                </span>
              </div>
              <h2 className="headline text-base sm:text-lg text-[var(--ink)] flex items-center gap-2">
                <Brain className="h-4 w-4 text-[#4F46E5]" />
                Spaced-Repetition Flashcards (Auto-Captured Mistakes)
              </h2>
            </div>
          </div>

          {activeCard ? (
            <div className="rounded-2xl border-2 border-[var(--ink)] bg-[var(--paper-2)] p-4 sm:p-5 space-y-3 shadow-[var(--sh-sm)]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="rounded-full border border-[var(--line-mid)] bg-[var(--surface)] px-2.5 py-0.5 font-mono text-[10px] font-extrabold uppercase text-[var(--ink-2)]">
                  {activeCard.source === "arena" ? "Coding Challenge" : "Qualifier MCQ"} ·{" "}
                  {activeCard.lang?.toUpperCase() || "CORE"} · Card {clampedIdx + 1}/{activeDeck.length}
                </span>
                <span className="font-mono text-[10.5px] font-bold text-[var(--ink-3)]">
                  Attempts: {activeCard.attemptsCount} · Interval: {activeCard.intervalDays}d
                </span>
              </div>

              <div className="rounded-xl border border-[var(--line-mid)] bg-[var(--surface)] p-4 space-y-2">
                <p className="font-mono text-[10px] font-extrabold uppercase tracking-wider text-[#4F46E5]">
                  {flipped ? "What to Watch & Solve" : "Prompt / Topic to Recall"}
                </p>
                <h3 className="text-sm sm:text-base font-extrabold text-[var(--ink)] leading-snug">
                  {activeCard.title}
                </h3>
                <p className="text-xs font-semibold text-[var(--ink-2)]">
                  Pattern / Area: <strong>{activeCard.topic}</strong>
                </p>

                {flipped && (
                  <div className="mt-2 pt-2 border-t border-[var(--line-soft)] space-y-1.5 text-xs text-[var(--ink-2)]">
                    {matchedQuestion ? (
                      <>
                        <p className="font-semibold text-[var(--ink)]">
                          Hint: {matchedQuestion.hint1}
                        </p>
                        <p>{matchedQuestion.prompt.slice(0, 220)}{matchedQuestion.prompt.length > 220 ? "..." : ""}</p>
                      </>
                    ) : (
                      <p>
                        Recall the exact edge case, formula, or rule you missed on "{activeCard.topic}" before checking Qualifier Review.
                      </p>
                    )}
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => setFlipped((f) => !f)}
                  >
                    {flipped ? "Hide Recall Answer" : "Flip Flashcard"}
                  </Button>
                  {matchedQuestion && (
                    <Button
                      type="button"
                      size="sm"
                      variant="primary"
                      onClick={() => onOpenChallenge(matchedQuestion)}
                    >
                      <Play className="h-3.5 w-3.5" />
                      Re-Solve Now
                    </Button>
                  )}
                </div>

                {onUpdateWrongQueue && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => handleFlashcardGrade(false)}
                      className="!border-amber-500/50 !text-amber-800 dark:!text-amber-300"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      Review in 3d
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="primary"
                      onClick={() => handleFlashcardGrade(true)}
                      className="!bg-emerald-600 hover:!bg-emerald-700"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Got It (7d)
                    </Button>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="rounded-xl border border-dashed border-[var(--line-mid)] bg-[var(--paper-2)]/60 p-5 text-center space-y-2">
              <HairlineFigure
                name="settle"
                size="sm"
                label="Zero unresolved mistakes"
              />
              <p className="text-sm font-extrabold text-[var(--ink)]">
                Zero Unresolved Mistakes Right Now
              </p>
              <p className="text-xs text-[var(--ink-2)] max-w-md mx-auto">
                Whenever a Coding Arena submission or Qualifier question fails, it automatically lands here as a 3-day / 7-day flashcard for 5-minute revision.
              </p>
            </div>
          )}
        </Card>

        {/* RIGHT: Saved Lesson Bookmarks & Personal Notes Vault */}
        <Card className="lg:col-span-5 p-4 sm:p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="headline text-base text-[var(--ink)] flex items-center gap-1.5">
                <Bookmark className="h-4 w-4 text-amber-500 fill-current" />
                Saved Cheat Notes ({bookmarks.length})
              </h2>
              <p className="text-[11.5px] text-[var(--ink-2)]">
                Saved directly from Visual Learning Hub &amp; AI Academy.
              </p>
            </div>
            <Link href="/learn" className="text-xs font-extrabold text-[var(--accent)] hover:underline no-underline">
              + Bookmark Topic
            </Link>
          </div>

          {bookmarks.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[var(--line-mid)] bg-[var(--paper-2)]/60 p-4 text-xs text-[var(--ink-2)] space-y-1">
              <p className="font-bold text-[var(--ink)]">No saved notes yet.</p>
              <p>
                Open any lesson in Visual Learning Hub and tap <strong>Note</strong> to pin a 1-line cheat rule for interviews.
              </p>
            </div>
          ) : (
            <div className="space-y-2 max-h-[420px] overflow-y-auto pr-1">
              {bookmarks.map((item) => (
                <div
                  key={item.id}
                  className="rounded-xl border border-[var(--line-mid)] bg-[var(--paper-2)] p-3 space-y-1"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <span className="font-mono text-[9.5px] font-extrabold uppercase text-[#4F46E5] dark:text-[#A5B4FC]">
                        {item.trackId.toUpperCase()}
                      </span>
                      <p className="text-xs font-extrabold text-[var(--ink)] truncate">
                        {item.title}
                      </p>
                    </div>
                    <button
                      type="button"
                      aria-label={`Delete note ${item.title}`}
                      onClick={() => {
                        const next = removeLessonBookmark(bookmarks, item.id);
                        setBookmarks(next);
                        saveLessonBookmarks(userScope, next);
                      }}
                      className="text-[var(--ink-3)] hover:text-rose-600 p-1 cursor-pointer shrink-0"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <p className="text-[11.5px] text-[var(--ink)] font-medium leading-snug break-words">
                    {item.note}
                  </p>
                  <p className="text-[10.5px] text-teal-700 dark:text-teal-300 font-bold break-words">
                    Rule: {item.everydayTip}
                  </p>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
