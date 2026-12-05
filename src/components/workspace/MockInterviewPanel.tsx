"use client";

import React, { useState } from "react";
import { Award, CheckCircle2, Mic } from "lucide-react";
import { Button, Card, Label, Mark } from "../jellykit/ui";

export function MockInterviewPanel({
  projectName,
  roleName,
  taskTitle,
}: {
  projectName: string;
  roleName: string;
  taskTitle: string;
}) {
  const questions = [
    {
      id: "q1",
      prompt: `1. As ${roleName} on ${projectName}, how did you handle edge cases (0, empty, null, or timeouts) in "${taskTitle}"?`,
      keywords: ["400", "null", "empty", "0", "error", "invalid", "timeout", "guard"],
      sample: "We added an input validation guard for null/0 values and returned HTTP 400 with a clear error message.",
    },
    {
      id: "q2",
      prompt: `2. How did you verify your ${roleName} work before merging or handing it off to QA?`,
      keywords: ["test", "200", "400", "postman", "verify", "expected", "actual", "ci"],
      sample: "We tested both happy-path (200/201) and negative cases (400/404) in Postman and unit tests.",
    },
    {
      id: "q3",
      prompt: `3. Give a 2-line STAR summary (Situation, Task, Action, Result) of your work on ${projectName}.`,
      keywords: ["situation", "action", "result", "fixed", "built", "verified", "prevented"],
      sample: "Situation: Checkout crashed on invalid input. Action: Added validation + tests. Result: 100% pass rate with zero 500s.",
    },
  ];

  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [score, setScore] = useState<{ total: number; feedback: string[] } | null>(null);

  function evaluateInterview(e: React.FormEvent) {
    e.preventDefault();
    let hits = 0;
    const feedback: string[] = [];
    for (const q of questions) {
      const ans = (answers[q.id] ?? "").toLowerCase();
      const matched = ans.length >= 15 && q.keywords.some((kw) => ans.includes(kw));
      if (matched) {
        hits += 1;
        feedback.push(`${q.id.toUpperCase()}: Strong, concrete technical answer.`);
      } else {
        feedback.push(
          `${q.id.toUpperCase()}: Too brief or missing concrete terms (${q.keywords.slice(0, 4).join(", ")}). Sample: "${q.sample}"`
        );
      }
    }
    setScore({ total: Math.round((hits / questions.length) * 100), feedback });
  }

  return (
    <Card className="p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[var(--line-soft)]">
        <div>
          <Label className="flex items-center gap-1.5">
            <Mic className="h-3.5 w-3.5" />
            AI Technical &amp; STAR Mock Interviewer
          </Label>
          <h2 className="headline text-xl mt-0.5">
            {projectName} · {roleName} Interview Drill
          </h2>
        </div>
        <Mark color="lavender">3 Real Interview Questions</Mark>
      </div>

      <form onSubmit={evaluateInterview} className="space-y-4">
        {questions.map((q) => (
          <div key={q.id} className="space-y-1.5">
            <p className="text-xs font-extrabold">{q.prompt}</p>
            <textarea
              rows={2}
              value={answers[q.id] ?? ""}
              onChange={(e) =>
                setAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))
              }
              placeholder="Write your interview answer (mention concrete status codes, edge cases, or STAR)..."
              className="w-full rounded-[var(--r)] border-2 border-[var(--ink)] bg-[var(--field)] p-2.5 text-xs"
              required
            />
          </div>
        ))}
        <Button type="submit" variant="primary">
          <Award className="h-4 w-4" />
          Grade My Interview Answers
        </Button>
      </form>

      {score && (
        <Card
          variant="accent"
          accentColor={score.total >= 67 ? "acid" : "orange"}
          className="p-4 space-y-2"
        >
          <div className="flex items-center gap-2 text-sm font-extrabold">
            <CheckCircle2 className="h-4 w-4" />
            Interview Readiness Score: {score.total}%
          </div>
          <ul className="list-disc pl-4 text-xs space-y-1">
            {score.feedback.map((f) => (
              <li key={f}>{f}</li>
            ))}
          </ul>
        </Card>
      )}
    </Card>
  );
}
