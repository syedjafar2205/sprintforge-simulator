"use client";

import React, { useEffect, useMemo, useState } from "react";
import { ArrowLeft, ArrowRight, CheckCircle2, HelpCircle, RotateCcw, XCircle } from "lucide-react";
import type { AnyVisualLesson } from "../../domain/visual-syllabus/types";
import { buildRealTimeTopicQuiz } from "../../domain/topic-quiz-engine";
import { Button, Card, Label } from "../roleloop/ui";

export interface TopicMasteryQuizProps {
  lesson: AnyVisualLesson;
  trackTitle: string;
  alreadyMastered: boolean;
  onPassQuiz: (lessonId: string) => void;
  onAttemptQuiz?: (lessonId: string, correctCount: number, totalCount: number) => void;
  onBackToLesson?: () => void;
  nextLessonTitle?: string;
  onNextLesson?: () => void;
}

export function TopicMasteryQuiz({
  lesson,
  trackTitle,
  alreadyMastered,
  onPassQuiz,
  onAttemptQuiz,
  onBackToLesson,
  nextLessonTitle,
  onNextLesson,
}: TopicMasteryQuizProps) {
  const questions = useMemo(
    () => buildRealTimeTopicQuiz(lesson, trackTitle),
    [lesson, trackTitle]
  );

  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    setAnswers({});
    setSubmitted(false);
  }, [lesson.id]);

  const answeredCount = Object.keys(answers).length;
  const correctCount = questions.filter((q) => answers[q.id] === q.correctIndex).length;
  const passed = submitted && correctCount >= 2;

  function handleSubmit() {
    setSubmitted(true);
    onAttemptQuiz?.(lesson.id, correctCount, questions.length);
    if (correctCount >= 2) {
      onPassQuiz(lesson.id);
    }
  }

  function handleRetry() {
    setAnswers({});
    setSubmitted(false);
  }

  return (
    <Card className="p-4 sm:p-5 bg-[var(--surface)] space-y-3.5 shadow-[var(--sh-sm)]">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--line-soft)] pb-2.5">
        <div className="space-y-0.5">
          <Label className="!text-[10px] flex items-center gap-1.5">
            <HelpCircle className="h-3.5 w-3.5 text-[var(--accent)]" />
            Real-Time Topic Quiz · Earn Verified Points
          </Label>
          <p className="text-xs text-[var(--ink-2)]">
            Score at least <strong>2 / 3</strong> to mark <strong>{lesson.title}</strong> mastered. Opening a lesson without passing awards 0 pts.
          </p>
        </div>
        {alreadyMastered && (
          <span className="inline-flex items-center gap-1 rounded-[var(--r-sm)] border border-[var(--success)] bg-[var(--paper-2)] px-2.5 py-1 text-[11px] font-extrabold text-[var(--success)]">
            <CheckCircle2 className="h-3.5 w-3.5" />
            Mastered (+2 pts)
          </span>
        )}
        {onBackToLesson && (
          <Button type="button" size="sm" onClick={onBackToLesson} className="!h-8 text-xs">
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Lesson
          </Button>
        )}
      </div>

      <div className="space-y-3">
        {questions.map((q, qIdx) => {
          const picked = answers[q.id];
          const isCorrect = picked === q.correctIndex;
          return (
            <div
              key={q.id}
              className="rounded-[var(--r)] border border-[var(--line-mid)] bg-[var(--paper-2)] p-3 space-y-2"
            >
              <p className="text-xs font-extrabold text-[var(--ink)] leading-snug">
                Q{qIdx + 1}. {q.prompt}
              </p>
              <div className="space-y-1.5">
                {q.options.map((opt, optIdx) => {
                  const selected = picked === optIdx;
                  const showCorrect = submitted && optIdx === q.correctIndex;
                  const showWrong = submitted && selected && optIdx !== q.correctIndex;
                  return (
                    <button
                      key={optIdx}
                      type="button"
                      disabled={submitted}
                      onClick={() =>
                        setAnswers((prev) => ({
                          ...prev,
                          [q.id]: optIdx,
                        }))
                      }
                      className={`w-full min-h-[46px] text-left rounded-[var(--r-sm)] border px-3 py-2.5 text-xs sm:text-[13px] transition-[transform,colors] active:scale-[0.99] cursor-pointer disabled:cursor-default ${
                        showCorrect
                          ? "border-[var(--success)] bg-[var(--surface)] text-[var(--ink)] font-bold"
                          : showWrong
                            ? "border-[var(--danger)] bg-[var(--surface)] text-[var(--danger)] font-bold"
                            : selected
                              ? "border-[var(--accent)] bg-[var(--surface)] text-[var(--ink)] font-bold"
                              : "border-[var(--line-soft)] bg-[var(--surface)] text-[var(--ink-2)] hover:border-[var(--ink)]"
                      }`}
                    >
                      <span className="font-mono text-[10.5px] font-black mr-2 text-[var(--ink-3)]">
                        {String.fromCharCode(65 + optIdx)}.
                      </span>
                      {opt}
                    </button>
                  );
                })}
              </div>

              {submitted && (
                <p
                  className={`text-[11px] font-semibold flex items-start gap-1.5 pt-1 ${
                    isCorrect ? "text-[var(--success)]" : "text-[var(--danger)]"
                  }`}
                >
                  {isCorrect ? (
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                  ) : (
                    <XCircle className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                  )}
                  <span>{q.explanation}</span>
                </p>
              )}
            </div>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
        {!submitted ? (
          <Button
            type="button"
            size="sm"
            variant="primary"
            disabled={answeredCount < questions.length}
            onClick={handleSubmit}
            className="w-full sm:w-auto min-h-[44px] sm:min-h-0 sm:!h-9 text-xs font-extrabold"
          >
            Submit Quiz ({answeredCount}/{questions.length} answered)
          </Button>
        ) : (
          <div className="flex flex-wrap items-center gap-2.5 w-full sm:w-auto">
            <span
              className={`text-xs font-extrabold ${
                passed ? "text-[var(--success)]" : "text-[var(--danger)]"
              }`}
            >
              {passed
                ? `Passed (${correctCount}/${questions.length}) — Topic Mastered & Real Points Saved!`
                : `Score: ${correctCount}/${questions.length} — Need at least 2/3 to master this topic.`}
            </span>
            {!passed ? (
              <Button
                type="button"
                size="sm"
                onClick={handleRetry}
                className="w-full sm:w-auto min-h-[44px] sm:min-h-0 sm:!h-9 text-xs font-extrabold"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Retry Quiz
              </Button>
            ) : onNextLesson ? (
              <Button
                type="button"
                size="sm"
                variant="primary"
                onClick={onNextLesson}
                className="w-full sm:w-auto min-h-[44px] sm:min-h-0 sm:!h-9 text-xs font-extrabold"
              >
                Next Topic{nextLessonTitle ? `: ${nextLessonTitle}` : ""}
                <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            ) : null}
          </div>
        )}
      </div>
    </Card>
  );
}
