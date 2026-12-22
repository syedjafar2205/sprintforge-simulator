"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { Award, CheckCircle2, Lightbulb, Mic, RefreshCw, XCircle } from "lucide-react";
import { Button, Card, Label, Mark } from "../roleloop/ui";
import { TechInterviewEngineView } from "./TechInterviewEngineView";
import { buildRoleInterviewQuestions } from "../../domain/role-interviews";
import {
  buildHrBehavioralQuestions,
  evaluateHrBehavioralAnswers,
} from "../../domain/company-targeting";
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
  const [micNote, setMicNote] = useState<{ questionId: string; text: string; isError?: boolean } | null>(null);
  const [history, setHistory] = useState<InterviewScoreRecord[]>([]);
  const [saving, setSaving] = useState(false);
  const [engineMode, setEngineMode] = useState<"role" | "tech_loop" | "hr_star">("role");
  const hrQuestions = useMemo(
    () =>
      buildHrBehavioralQuestions({
        projectName,
        roleName,
        attemptSeed: questionSetIdx,
      }),
    [projectName, roleName, questionSetIdx]
  );
  const userSwitchedRef = useRef(false);
  const recognitionRef = useRef<{ stop: () => void } | null>(null);
  const baseAnswerRef = useRef<string>("");

  useEffect(() => {
    return () => {
      try {
        recognitionRef.current?.stop();
      } catch {
        // ignore cleanup errors
      }
    };
  }, []);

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

    // Toggle off cleanly if clicking Stop while active
    if (listeningId === questionId) {
      try {
        recognitionRef.current?.stop();
      } catch {
        // ignore
      }
      setListeningId(null);
      setMicNote({ questionId, text: "Microphone stopped. Review or edit your answer below." });
      return;
    }

    try {
      recognitionRef.current?.stop();
    } catch {
      // ignore previous recognizer cleanup
    }

    if (!window.isSecureContext && window.location.hostname !== "localhost" && window.location.hostname !== "127.0.0.1") {
      setMicNote({
        questionId,
        isError: true,
        text: "Voice mic requires HTTPS (or localhost). Please open via https:// or type your answer below.",
      });
      return;
    }

    type SpeechRecInstance = {
      lang: string;
      interimResults: boolean;
      continuous: boolean;
      maxAlternatives: number;
      onresult: ((ev: {
        results: ArrayLike<{ isFinal?: boolean; [idx: number]: { transcript?: string } }>;
      }) => void) | null;
      onerror: ((ev: { error?: string }) => void) | null;
      onend: (() => void) | null;
      start: () => void;
      stop: () => void;
    };
    type SpeechRecCtor = new () => SpeechRecInstance;
    const w = window as unknown as {
      SpeechRecognition?: SpeechRecCtor;
      webkitSpeechRecognition?: SpeechRecCtor;
    };
    const Rec = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!Rec) {
      setMicNote({
        questionId,
        isError: true,
        text: "Browser voice recognition is unsupported here (use Chrome or Edge), or type your answer below.",
      });
      return;
    }

    baseAnswerRef.current = (answers[questionId] ?? "").trim();
    setMicNote({
      questionId,
      text: "Listening... speak clearly into your microphone (click Stop Mic when done).",
    });
    setListeningId(questionId);

    try {
      const rec = new Rec();
      recognitionRef.current = rec;
      rec.lang = "en-IN";
      rec.interimResults = true;
      rec.continuous = true;
      rec.maxAlternatives = 1;
      rec.onresult = (ev) => {
        const chunks: string[] = [];
        for (let i = 0; i < ev.results.length; i += 1) {
          const t = ev.results[i]?.[0]?.transcript?.trim();
          if (t) chunks.push(t);
        }
        const spoken = chunks.join(" ").trim();
        if (spoken) {
          const prefix = baseAnswerRef.current;
          setAnswers((prev) => ({
            ...prev,
            [questionId]: prefix ? `${prefix} ${spoken}` : spoken,
          }));
        }
      };
      rec.onerror = (ev) => {
        setListeningId(null);
        recognitionRef.current = null;
        const code = ev?.error ?? "unknown";
        const msg =
          code === "not-allowed" || code === "service-not-allowed"
            ? "Microphone permission was blocked. Click the lock/mic icon in your browser URL bar to allow mic access, or type below."
            : code === "audio-capture"
              ? "No working microphone detected on this device. Connect a mic or type your answer below."
              : code === "network"
                ? "Browser speech service could not connect (common on Brave/restricted networks). Use Chrome/Edge online or type below."
                : code === "no-speech"
                  ? "No voice detected. Click Speak again and speak close to your mic, or type below."
                  : "Voice input stopped unexpectedly. You can try again or type directly below.";
        setMicNote({ questionId, isError: true, text: msg });
      };
      rec.onend = () => {
        setListeningId((cur) => (cur === questionId ? null : cur));
        recognitionRef.current = null;
      };
      rec.start();
    } catch {
      setListeningId(null);
      recognitionRef.current = null;
      setMicNote({
        questionId,
        isError: true,
        text: "Could not start microphone in this browser. Type your engineering explanation below.",
      });
    }
  }

  function switchEngineMode(nextMode: "role" | "tech_loop" | "hr_star") {
    try {
      recognitionRef.current?.stop();
    } catch {
      // ignore
    }
    setListeningId(null);
    setMicNote(null);
    setEngineMode(nextMode);
    setScore(null);
    setStarCheck(null);
    setFollowUpAnswer("");
    setFollowUpChecked(false);
    setRevealedConcepts({});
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

  async function evaluateHrInterview(e: React.FormEvent) {
    e.preventDefault();
    const resEval = evaluateHrBehavioralAnswers(hrQuestions, answers);
    const nextRevealed: Record<string, boolean> = {};
    for (const q of hrQuestions) nextRevealed[q.id] = true;
    setRevealedConcepts(nextRevealed);
    setStarCheck(resEval.starCheck);
    setFollowUpAnswer("");
    setFollowUpChecked(false);

    setSaving(true);
    try {
      const res = await fetch("/api/workspace/interview", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          taskTitle: "HR & Behavioral (STAR) Round",
          score: resEval.total,
          feedback: resEval.feedback,
          projectName,
          roleName,
          qaPairs: hrQuestions.map((q) => ({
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
    setScore({ total: resEval.total, feedback: resEval.feedback, mode: "builtin" });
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
              : engineMode === "hr_star"
                ? "HR & Behavioral Round · STAR Method Drill"
                : `${projectName} · ${roleName} Interview Drill`}
          </h2>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <Button
            type="button"
            size="sm"
            variant={engineMode === "role" ? "primary" : "default"}
            onClick={() => switchEngineMode("role")}
            className="!h-8 text-xs"
          >
            Sprint Role Drill
          </Button>
          <Button
            type="button"
            size="sm"
            variant={engineMode === "tech_loop" ? "primary" : "default"}
            onClick={() => switchEngineMode("tech_loop")}
            className="!h-8 text-xs"
          >
            End-to-End 4-Round Loop
          </Button>
          <Button
            type="button"
            size="sm"
            variant={engineMode === "hr_star" ? "primary" : "default"}
            onClick={() => switchEngineMode("hr_star")}
            className="!h-8 text-xs"
          >
            HR &amp; Behavioral (STAR)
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
          <span className="font-mono text-[10px] font-bold text-[var(--ink-3)] border border-[var(--line-mid)] rounded px-2 py-0.5 bg-[var(--paper-2)]">
            Saved to Portfolio
          </span>
        </div>
      </div>

      {engineMode === "tech_loop" ? (
        <TechInterviewEngineView onScoreSaved={(scores) => setHistory(scores)} />
      ) : engineMode === "hr_star" ? (
        <form onSubmit={(e) => void evaluateHrInterview(e)} className="space-y-4">
          <div className="rounded-[var(--r-sm)] border border-[var(--line-mid)] bg-[var(--paper-2)] p-3 text-xs space-y-1">
            <Label>HR Round Grading Rubric (STAR Method)</Label>
            <p className="text-[var(--ink-2)]">
              Interviewers score: <strong>Situation</strong> (context + stakes) → <strong>Task</strong> (your responsibility) →{" "}
              <strong>Action</strong> (what YOU did) → <strong>Result</strong> (quantified metric: %, ms, count, zero errors).
              Answer in ~90 seconds each, ending on the metric. Standard behavioral structure tested across product engineering &amp; campus placement HR rounds.
            </p>
          </div>
          {hrQuestions.map((q) => {
            const isOpen = Boolean(revealedConcepts[q.id]);
            return (
              <div
                key={q.id}
                className="rounded-[var(--r)] border border-[var(--line-mid)] bg-[var(--paper-2)] p-3.5 space-y-2"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <p className="text-xs font-extrabold leading-snug flex-1 min-w-0">{q.prompt}</p>
                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleVoiceDictate(q.id)}
                      className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 text-[10px] font-bold shrink-0 cursor-pointer ${
                        listeningId === q.id
                          ? "border-[#d4291b] bg-[#d4291b] text-white animate-pulse"
                          : "border-[var(--line-mid)] bg-[var(--surface)] text-[var(--ink)] hover:border-[var(--ink)]"
                      }`}
                    >
                      <Mic className="h-3 w-3" />
                      {listeningId === q.id ? "Stop Mic" : "Speak"}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setRevealedConcepts((prev) => ({ ...prev, [q.id]: !prev[q.id] }))
                      }
                      className="inline-flex items-center gap-1 rounded border border-[var(--line-mid)] bg-[var(--surface)] px-2 py-0.5 text-[10px] font-bold shrink-0 hover:border-[var(--ink)] cursor-pointer"
                    >
                      <Lightbulb className="h-3 w-3 text-[var(--accent)]" />
                      {isOpen ? "Hide STAR Guide" : "Learn STAR Guide"}
                    </button>
                  </div>
                </div>
                <p className="text-[11px] text-[var(--ink-2)]">
                  <strong>Why HR Asks This:</strong> {q.whyAsked}
                </p>
                {isOpen && (
                  <div className="rounded-[var(--r-sm)] border border-[var(--ink)] bg-[var(--surface)] p-2.5 text-[11px] space-y-1">
                    <p className="font-bold text-[var(--accent)]">STAR Rubric: {q.conceptDeepDive}</p>
                    <p className="text-[var(--ink-2)]">
                      <strong>Model STAR Answer:</strong> &ldquo;{q.sample}&rdquo;
                    </p>
                  </div>
                )}
                {micNote && micNote.questionId === q.id && (
                  <p
                    className={`rounded-[var(--r-sm)] border px-2.5 py-1.5 text-[11px] font-semibold ${
                      micNote.isError
                        ? "border-[var(--ink)] bg-[var(--coral)]/25 text-[var(--ink)]"
                        : "border-[var(--ink)] bg-[var(--yellow)]/45 text-[var(--ink)]"
                    }`}
                  >
                    {micNote.text}
                  </p>
                )}
                <textarea
                  rows={2}
                  value={answers[q.id] ?? ""}
                  onChange={(e) => setAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))}
                  placeholder="Answer with Situation → Task → Action → Result (end on a quantified metric)..."
                  className="w-full rounded-[var(--r)] border-2 border-[var(--ink)] bg-[var(--field)] p-2.5 text-xs"
                  required
                />
              </div>
            );
          })}
          <div className="flex flex-wrap items-center gap-2">
            <Button type="submit" variant="primary" disabled={saving}>
              <Award className="h-4 w-4" />
              {saving ? "Grading & Saving..." : "Grade STAR & Save Proof"}
            </Button>
            <Button type="button" onClick={switchQuestionSet}>
              <RefreshCw className="h-3.5 w-3.5" />
              New HR Questions
            </Button>
          </div>
          {score && (
            <Card
              className={`p-4 space-y-3 border-2 ${
                score.total >= 67
                  ? "border-[#12804a] bg-[#12804a]/5"
                  : "border-[#b45309] bg-[#fef3c7]/30 dark:bg-[#78350f]/20"
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2 text-sm font-extrabold">
                <span className="flex items-center gap-2">
                  <CheckCircle2 className={`h-4 w-4 ${score.total >= 67 ? "text-[var(--success)]" : "text-[var(--warning)]"}`} />
                  HR Round Readiness Score: {score.total}%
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
                        className={`inline-flex items-center gap-1 rounded px-2 py-0.5 border ${
                          ok
                            ? "border-[#12804a]/40 bg-[var(--surface)] text-[#12804a] dark:text-[#6ee7b7]"
                            : "border-[#d4291b]/50 bg-[#d4291b]/10 text-[#b91c1c] dark:text-[#fca5a5]"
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
                    ? "Live AI · STAR Behavioral"
                    : "Built-In STAR Rubric · Instant Offline"}
                </span>
              </div>
            </Card>
          )}
        </form>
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
                    className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 text-[10px] font-bold shrink-0 cursor-pointer ${
                      listeningId === q.id
                        ? "border-[#d4291b] bg-[#d4291b] text-white animate-pulse"
                        : "border-[var(--line-mid)] bg-[var(--surface)] text-[var(--ink)] hover:border-[var(--ink)]"
                    }`}
                  >
                    <Mic className="h-3 w-3" />
                    {listeningId === q.id ? "Stop Mic" : "Speak"}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setRevealedConcepts((prev) => ({ ...prev, [q.id]: !prev[q.id] }))
                    }
                    className="inline-flex items-center gap-1 rounded border border-[var(--line-mid)] bg-[var(--surface)] px-2 py-0.5 text-[10px] font-bold shrink-0 hover:border-[var(--ink)] cursor-pointer"
                  >
                    <Lightbulb className="h-3 w-3 text-[var(--accent)]" />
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

              {micNote && micNote.questionId === q.id && (
                <p
                  className={`rounded-[var(--r-sm)] border px-2.5 py-1.5 text-[11px] font-semibold ${
                    micNote.isError
                      ? "border-[var(--ink)] bg-[var(--coral)]/25 text-[var(--ink)]"
                      : "border-[var(--ink)] bg-[var(--yellow)]/45 text-[var(--ink)]"
                  }`}
                >
                  {micNote.text}
                </p>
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
          className={`p-4 space-y-3 border-2 ${
            score.total >= 67
              ? "border-[#12804a] bg-[#12804a]/5"
              : "border-[#b45309] bg-[#fef3c7]/30 dark:bg-[#78350f]/20"
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2 text-sm font-extrabold">
            <span className="flex items-center gap-2">
              <CheckCircle2 className={`h-4 w-4 ${score.total >= 67 ? "text-[var(--success)]" : "text-[var(--warning)]"}`} />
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
                    className={`inline-flex items-center gap-1 rounded px-2 py-0.5 border ${
                      ok
                        ? "border-[#12804a]/40 bg-[var(--surface)] text-[#12804a] dark:text-[#6ee7b7]"
                        : "border-[#d4291b]/50 bg-[#d4291b]/10 text-[#b91c1c] dark:text-[#fca5a5]"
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
                ? "Live AI · Instant Grader"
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
