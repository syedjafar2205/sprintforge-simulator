"use client";

import React, { useEffect, useRef, useState } from "react";
import { Award, CheckCircle2, Lightbulb, Mic, RefreshCw, XCircle } from "lucide-react";
import { Button, Card, Label, Mark } from "../roleloop/ui";
import { TechInterviewEngineView } from "./TechInterviewEngineView";
import { buildRoleInterviewQuestions } from "../../domain/role-interviews";
import type { InterviewScoreRecord, RoleId } from "../../domain/types";

export function MockInterviewPanel({
  projectName,
  roleName,
  roleId,
  taskTitle,
  submittedPrUrl,
  submittedNotes,
}: {
  projectName: string;
  roleName: string;
  roleId?: RoleId;
  taskTitle: string;
  submittedPrUrl?: string;
  submittedNotes?: string;
}) {
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [questionSetIdx, setQuestionSetIdx] = useState<number>(0);
  const [revealedConcepts, setRevealedConcepts] = useState<Record<string, boolean>>({});
  const [starCheck, setStarCheck] = useState<{
    situation: boolean;
    action: boolean;
    result: boolean;
  } | null>(null);
  const [score, setScore] = useState<{
    total: number;
    feedback: string[];
    mode?: "llm" | "builtin";
    followUpQuestion?: string;
    followUpHint?: string;
  } | null>(null);
  const [followUpAnswer, setFollowUpAnswer] = useState("");
  const [followUpChecked, setFollowUpChecked] = useState(false);
  const [listeningId, setListeningId] = useState<string | null>(null);
  const [micNote, setMicNote] = useState<string | null>(null);
  const [history, setHistory] = useState<InterviewScoreRecord[]>([]);
  const [saving, setSaving] = useState(false);
  const [engineMode, setEngineMode] = useState<"role" | "tech_loop">("role");
  const userSwitchedRef = useRef(false);

  useEffect(() => {
    void fetch("/api/workspace/interview")
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { scores?: InterviewScoreRecord[] } | null) => {
        if (d?.scores) {
          setHistory(d.scores);
          if (!userSwitchedRef.current) {
            setQuestionSetIdx(d.scores.length);
          }
        }
      })
      .catch(() => {});
  }, []);

  const questions = buildRoleInterviewQuestions({
    roleId,
    projectName,
    roleName,
    taskTitle,
    submittedPrUrl,
    attemptSeed: questionSetIdx,
  });

  function handleVoiceDictate(questionId: string) {
    if (typeof window === "undefined") return;
    type SpeechRecCtor = new () => {
      lang: string;
      interimResults: boolean;
      maxAlternatives: number;
      onresult: ((ev: { results: ArrayLike<ArrayLike<{ transcript?: string }>> }) => void) | null;
      onerror: (() => void) | null;
      onend: (() => void) | null;
      start: () => void;
    };
    const w = window as unknown as {
      SpeechRecognition?: SpeechRecCtor;
      webkitSpeechRecognition?: SpeechRecCtor;
    };
    const Rec = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!Rec) {
      setMicNote("Voice mic is supported in Chrome/Edge desktop & Android — type below cleanly.");
      return;
    }
    setMicNote(null);
    setListeningId(questionId);
    try {
      const rec = new Rec();
      rec.lang = "en-IN";
      rec.interimResults = false;
      rec.maxAlternatives = 1;
      rec.onresult = (ev) => {
        const spoken = ev.results?.[0]?.[0]?.transcript?.trim();
        if (spoken) {
          setAnswers((prev) => ({
            ...prev,
            [questionId]: `${prev[questionId] ? `${prev[questionId]} ` : ""}${spoken}`,
          }));
        }
      };
      rec.onerror = () => setListeningId(null);
      rec.onend = () => setListeningId(null);
      rec.start();
    } catch {
      setListeningId(null);
    }
  }

  function switchQuestionSet() {
    userSwitchedRef.current = true;
    setQuestionSetIdx((prev) => prev + 1);
    setAnswers({});
    setScore(null);
    setFollowUpAnswer("");
    setFollowUpChecked(false);
    setStarCheck(null);
    setRevealedConcepts({});
  }

  async function evaluateInterview(e: React.FormEvent) {
    e.preventDefault();
    let hits = 0;
    const feedback: string[] = [];
    const nextRevealed: Record<string, boolean> = {};
    for (const q of questions) {
      nextRevealed[q.id] = true;
      const ans = (answers[q.id] ?? "").toLowerCase();
      const matchedTerms = q.keywords.filter((kw) => ans.includes(kw));
      const matched = ans.length >= 20 && matchedTerms.length >= 1;
      if (matched) {
        hits += 1;
        feedback.push(
          `${q.id.toUpperCase()}: Solid engineering explanation (matched concepts: ${matchedTerms.slice(0, 3).join(", ")}). Deep takeaway: ${q.conceptDeepDive}`
        );
      } else {
        feedback.push(
          `${q.id.toUpperCase()}: Cover key engineering concepts (${q.keywords.slice(0, 4).join(", ")}). Concept: ${q.conceptDeepDive}`
        );
      }
    }
    setRevealedConcepts(nextRevealed);

    const q3Lower = (answers.q3 ?? "").toLowerCase();
    const sCheck = {
      situation:
        q3Lower.includes("situation") ||
        q3Lower.includes("problem") ||
        q3Lower.includes("crash") ||
        q3Lower.length >= 30,
      action:
        q3Lower.includes("action") ||
        q3Lower.includes("built") ||
        q3Lower.includes("added") ||
        q3Lower.includes("fixed"),
      result:
        q3Lower.includes("result") ||
        q3Lower.includes("%") ||
        q3Lower.includes("ms") ||
        q3Lower.includes("zero") ||
        q3Lower.includes("verified"),
    };
    setStarCheck(sCheck);

    const total = Math.round((hits / questions.length) * 100);
    setFollowUpAnswer("");
    setFollowUpChecked(false);

    setSaving(true);
    try {
      const res = await fetch("/api/workspace/interview", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          taskTitle,
          score: total,
          feedback,
          projectName,
          roleName,
          qaPairs: questions.map((q) => ({
            id: q.id,
            prompt: q.prompt,
            answer: answers[q.id] ?? "",
            keywords: q.keywords,
          })),
        }),
      });
      if (res.ok) {
        const d = (await res.json()) as {
          scores?: InterviewScoreRecord[];
          evaluation?: {
            total: number;
            feedback: string[];
            mode: "llm" | "builtin";
            followUpQuestion?: string;
            followUpHint?: string;
          };
        };
        if (d.scores) setHistory(d.scores);
        if (d.evaluation) {
          setScore(d.evaluation);
          return;
        }
      }
    } finally {
      setSaving(false);
    }
    setScore({ total, feedback, mode: "builtin" });
  }

  return (
    <Card className="p-4 sm:p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[var(--line-soft)]">
        <div>
          <Label className="flex items-center gap-1.5">
            <Mic className="h-3.5 w-3.5" />
            Practice Technical &amp; Story Interviewer · Round #{questionSetIdx + 1}
          </Label>
          <h2 className="headline text-lg sm:text-xl mt-0.5">
            {engineMode === "tech_loop"
              ? "Tech-Selected End-to-End 4-Round Interview Readiness"
              : `${projectName} · ${roleName} Interview Drill`}
          </h2>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <Button
            type="button"
            size="sm"
            variant={engineMode === "role" ? "primary" : "default"}
            onClick={() => setEngineMode("role")}
            className="!h-8 text-xs"
          >
            Sprint Role Drill
          </Button>
          <Button
            type="button"
            size="sm"
            variant={engineMode === "tech_loop" ? "primary" : "default"}
            onClick={() => setEngineMode("tech_loop")}
            className="!h-8 text-xs"
          >
            End-to-End 4-Round Loop
          </Button>
          {engineMode === "role" && (
            <Button
              type="button"
              size="sm"
              onClick={switchQuestionSet}
              className="!h-8 text-xs"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              New Questions
            </Button>
          )}
          <Mark color="lavender">Saved to Verified Portfolio</Mark>
        </div>
      </div>

      {engineMode === "tech_loop" ? (
        <TechInterviewEngineView onScoreSaved={(scores) => setHistory(scores)} />
      ) : (
      <>

      {submittedNotes && (
        <div className="rounded-[var(--r-sm)] border border-[var(--line-mid)] bg-[var(--paper-2)] p-3 text-xs space-y-1">
          <Label>Notes From Your Completed Work</Label>
          <p className="text-[var(--ink-2)] italic">&ldquo;{submittedNotes.slice(0, 180)}&rdquo;</p>
        </div>
      )}

      <form onSubmit={(e) => void evaluateInterview(e)} className="space-y-4">
        {questions.map((q) => {
          const isOpen = Boolean(revealedConcepts[q.id]);
          return (
            <div
              key={q.id}
              className="rounded-[var(--r)] border border-[var(--line-mid)] bg-[var(--paper-2)] p-3.5 space-y-2"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <p className="text-xs font-extrabold leading-snug flex-1 min-w-0">
                  {q.prompt}
                </p>
                <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleVoiceDictate(q.id)}
                    className={`inline-flex items-center gap-1 rounded border border-[var(--ink)] px-2 py-0.5 text-[10px] font-bold shrink-0 cursor-pointer ${
                      listeningId === q.id
                        ? "bg-[var(--coral)] text-[#111] animate-pulse"
                        : "bg-[var(--surface)] hover:bg-[var(--mint)]"
                    }`}
                  >
                    <Mic className="h-3 w-3" />
                    {listeningId === q.id ? "Listening..." : "Speak"}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setRevealedConcepts((prev) => ({ ...prev, [q.id]: !prev[q.id] }))
                    }
                    className="inline-flex items-center gap-1 rounded border border-[var(--ink)] bg-[var(--surface)] px-2 py-0.5 text-[10px] font-bold shrink-0 hover:bg-[var(--yellow)]"
                  >
                    <Lightbulb className="h-3 w-3" />
                    {isOpen ? "Hide Concept Guide" : "Learn Concept"}
                  </button>
                </div>
              </div>
              <p className="text-[11px] text-[var(--ink-2)]">
                <strong>Why Interviewers Ask This:</strong> {q.whyAsked}
              </p>

              {isOpen && (
                <div className="rounded-[var(--r-sm)] border border-[var(--ink)] bg-[var(--surface)] p-2.5 text-[11px] space-y-1">
                  <p className="font-bold text-[var(--accent)]">
                    Senior Engineering Concept: {q.conceptDeepDive}
                  </p>
                  <p className="text-[var(--ink-2)]">
                    <strong>Model Senior Answer:</strong> &ldquo;{q.sample}&rdquo;
                  </p>
                </div>
              )}

              <textarea
                rows={2}
                value={answers[q.id] ?? ""}
                onChange={(e) =>
                  setAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))
                }
                placeholder="Write your engineering explanation with concrete trade-offs, status codes, or metrics..."
                className="w-full rounded-[var(--r)] border-2 border-[var(--ink)] bg-[var(--field)] p-2.5 text-xs"
                required
              />
            </div>
          );
        })}

        <div className="flex flex-wrap items-center gap-2">
          <Button type="submit" variant="primary" disabled={saving}>
            <Award className="h-4 w-4" />
            {saving ? "Grading & Saving..." : "Grade Answer & Save Proof"}
          </Button>
          {score && (
            <Button type="button" onClick={switchQuestionSet}>
              <RefreshCw className="h-3.5 w-3.5" />
              Try Next Question Set →
            </Button>
          )}
        </div>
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
              <div className="flex flex-wrap gap-1.5 text-[10px]">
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
          <ul className="list-disc pl-4 text-xs space-y-1.5">
            {score.feedback.map((f) => (
              <li key={f}>{f}</li>
            ))}
          </ul>
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--ink)]/15 text-[10.5px] font-mono font-bold">
            <span>
              Grader:{" "}
              {score.mode === "llm"
                ? "Live AI · Gemini/Groq"
                : "Built-In Concept Rubric · Instant Offline"}
            </span>
          </div>
          {score.followUpQuestion && (
            <div className="rounded-[var(--r-sm)] border-2 border-[var(--ink)] bg-[var(--surface)] p-3 space-y-2 text-[var(--ink)]">
              <p className="font-mono text-[10px] font-black uppercase tracking-wider text-[var(--accent)]">
                Interviewer Follow-Up Probe
              </p>
              <p className="text-xs font-extrabold">{score.followUpQuestion}</p>
              <textarea
                rows={2}
                value={followUpAnswer}
                onChange={(e) => setFollowUpAnswer(e.target.value)}
                placeholder="Write a 1–2 line follow-up answer on trade-offs or edge cases..."
                className="w-full rounded-[var(--r-sm)] border border-[var(--ink)] bg-[var(--field)] p-2 text-xs"
              />
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  size="sm"
                  onClick={() => setFollowUpChecked(true)}
                  disabled={followUpAnswer.trim().length < 8}
                  className="!h-7 text-[11px]"
                >
                  Check Follow-Up Hint
                </Button>
                {followUpChecked && score.followUpHint && (
                  <span className="text-[11px] font-semibold text-[var(--ink-2)]">
                    Tip: {score.followUpHint}
                  </span>
                )}
              </div>
            </div>
          )}
        </Card>
      )}
      {micNote && (
        <p className="text-[11px] font-semibold text-[var(--ink-2)]">{micNote}</p>
      )}
      </>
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
