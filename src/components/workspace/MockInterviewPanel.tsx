"use client";

import React, { useEffect, useState } from "react";
import { Award, CheckCircle2, Mic, XCircle } from "lucide-react";
import { Button, Card, Label, Mark } from "../jellykit/ui";
import type { InterviewScoreRecord } from "../../domain/types";

export function MockInterviewPanel({
  projectName,
  roleName,
  taskTitle,
  submittedPrUrl,
  submittedNotes,
}: {
  projectName: string;
  roleName: string;
  taskTitle: string;
  submittedPrUrl?: string;
  submittedNotes?: string;
}) {
  const questions = [
    {
      id: "q1",
      prompt: `1. As ${roleName} on ${projectName}, how did you handle edge cases (0, empty, null, or timeouts) in "${taskTitle}"?`,
      keywords: ["400", "null", "empty", "0", "error", "invalid", "timeout", "guard", "index"],
      sample:
        "We added an input validation guard for null/0 values and returned HTTP 400 with a clear error message.",
    },
    {
      id: "q2",
      prompt: submittedPrUrl
        ? `2. You linked PR (${submittedPrUrl}). How did you verify your ${roleName} work before requesting review?`
        : `2. How did you verify your ${roleName} work (API tests, SQL EXPLAIN, or Playwright/UI) before closing today's task?`,
      keywords: ["test", "200", "400", "postman", "verify", "expected", "actual", "ci", "explain"],
      sample:
        "We tested both happy-path (200/201) and negative cases (400/404) in Postman and verified unit tests pass.",
    },
    {
      id: "q3",
      prompt: `3. Give a complete STAR summary (Situation, Task/Action, Result metric) of your deliverable on ${projectName}.`,
      keywords: ["situation", "action", "result", "fixed", "built", "verified", "prevented", "%", "ms"],
      sample:
        "Situation: Checkout crashed on invalid input. Action: Added validation guard + tests. Result: 100% pass rate with zero 500 errors.",
    },
  ];

  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [starCheck, setStarCheck] = useState<{
    situation: boolean;
    action: boolean;
    result: boolean;
  } | null>(null);
  const [score, setScore] = useState<{ total: number; feedback: string[] } | null>(null);
  const [history, setHistory] = useState<InterviewScoreRecord[]>([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    void fetch("/api/workspace/interview")
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { scores?: InterviewScoreRecord[] } | null) => {
        if (d?.scores) setHistory(d.scores);
      })
      .catch(() => {});
  }, []);

  async function evaluateInterview(e: React.FormEvent) {
    e.preventDefault();
    let hits = 0;
    const feedback: string[] = [];
    for (const q of questions) {
      const ans = (answers[q.id] ?? "").toLowerCase();
      const matched = ans.length >= 18 && q.keywords.some((kw) => ans.includes(kw));
      if (matched) {
        hits += 1;
        feedback.push(`${q.id.toUpperCase()}: Strong, concrete technical explanation.`);
      } else {
        feedback.push(
          `${q.id.toUpperCase()}: Add specific proof/metrics (${q.keywords.slice(0, 4).join(", ")}). Sample: "${q.sample}"`
        );
      }
    }

    const q3Lower = (answers.q3 ?? "").toLowerCase();
    const sCheck = {
      situation: q3Lower.includes("situation") || q3Lower.includes("problem") || q3Lower.includes("crash") || q3Lower.length >= 30,
      action: q3Lower.includes("action") || q3Lower.includes("built") || q3Lower.includes("added") || q3Lower.includes("fixed"),
      result: q3Lower.includes("result") || q3Lower.includes("%") || q3Lower.includes("ms") || q3Lower.includes("zero") || q3Lower.includes("verified"),
    };
    setStarCheck(sCheck);

    const total = Math.round((hits / questions.length) * 100);
    setScore({ total, feedback });

    setSaving(true);
    try {
      const res = await fetch("/api/workspace/interview", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ taskTitle, score: total, feedback }),
      });
      if (res.ok) {
        const d = (await res.json()) as { scores?: InterviewScoreRecord[] };
        if (d.scores) setHistory(d.scores);
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card className="p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[var(--line-soft)]">
        <div>
          <Label className="flex items-center gap-1.5">
            <Mic className="h-3.5 w-3.5" />
            Adaptive Technical &amp; STAR Interviewer
          </Label>
          <h2 className="headline text-xl mt-0.5">
            {projectName} · {roleName} Interview Drill
          </h2>
        </div>
        <Mark color="lavender">Saved to Proof Portfolio</Mark>
      </div>

      {submittedNotes && (
        <div className="rounded-[var(--r-sm)] border border-[var(--line-mid)] bg-[var(--paper-2)] p-3 text-xs space-y-1">
          <Label>Context From Your Deliverable Notes</Label>
          <p className="text-[var(--ink-2)] italic">&ldquo;{submittedNotes.slice(0, 180)}&rdquo;</p>
        </div>
      )}

      <form onSubmit={(e) => void evaluateInterview(e)} className="space-y-4">
        {questions.map((q) => (
          <div key={q.id} className="space-y-1.5">
            <p className="text-xs font-extrabold">{q.prompt}</p>
            <textarea
              rows={2}
              value={answers[q.id] ?? ""}
              onChange={(e) =>
                setAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))
              }
              placeholder="Write your interview answer (mention concrete status codes, edge cases, metrics, or STAR)..."
              className="w-full rounded-[var(--r)] border-2 border-[var(--ink)] bg-[var(--field)] p-2.5 text-xs"
              required
            />
          </div>
        ))}
        <Button type="submit" variant="primary" disabled={saving}>
          <Award className="h-4 w-4" />
          {saving ? "Grading & Saving..." : "Grade STAR & Save to Portfolio"}
        </Button>
      </form>

      {score && (
        <Card
          variant="accent"
          accentColor={score.total >= 67 ? "acid" : "orange"}
          className="p-4 space-y-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 text-sm font-extrabold">
            <span className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4" />
              Interview Readiness Score: {score.total}%
            </span>
            {starCheck && (
              <div className="flex gap-1.5 text-[10px]">
                {(
                  [
                    ["Situation", starCheck.situation],
                    ["Action", starCheck.action],
                    ["Result / Metric", starCheck.result],
                  ] as const
                ).map(([lbl, ok]) => (
                  <span
                    key={lbl}
                    className={`inline-flex items-center gap-1 rounded px-2 py-0.5 border border-[var(--ink)] ${
                      ok ? "bg-[var(--surface)] text-[var(--ink)]" : "bg-[var(--coral)] text-[#111]"
                    }`}
                  >
                    {ok ? <CheckCircle2 className="h-3 w-3" /> : <XCircle className="h-3 w-3" />}
                    {lbl}
                  </span>
                ))}
              </div>
            )}
          </div>
          <ul className="list-disc pl-4 text-xs space-y-1">
            {score.feedback.map((f) => (
              <li key={f}>{f}</li>
            ))}
          </ul>
        </Card>
      )}

      {history.length > 0 && (
        <div className="pt-2 border-t border-[var(--line-soft)] space-y-1.5">
          <Label>Saved Interview Attempts ({history.length})</Label>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {history.slice(0, 4).map((h) => (
              <div
                key={h.id}
                className="rounded-[var(--r-sm)] border border-[var(--line-mid)] bg-[var(--paper-2)] px-3 py-2 flex items-center justify-between text-xs"
              >
                <span className="font-bold truncate pr-2">{h.taskTitle}</span>
                <Mark color={h.score >= 67 ? "acid" : "orange"}>{h.score}%</Mark>
              </div>
            ))}
          </div>
        </div>
      )}
    </Card>
  );
}
