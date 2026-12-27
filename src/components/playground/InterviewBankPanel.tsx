"use client";

import React, { useMemo, useState } from "react";
import {
  CheckCircle2,
  Copy,
  Eye,
  Lightbulb,
  Lock,
  Play,
  RotateCcw,
  Sparkles,
  Terminal,
} from "lucide-react";
import { CodeEditorBox } from "../roleloop/CodeEditorBox";
import { SyntaxCodeBlock } from "../roleloop/SyntaxCodeBlock";
import { Button, Card, Label, Mark } from "../roleloop/ui";
import { runPythonInPyodide } from "../../domain/browser-runner";
import {
  canUnlockHint1,
  canUnlockHint2,
  canUnlockSolution,
  evaluateJavaInterviewAttempt,
  evaluateSqlInterviewAttempt,
  getInterviewBankStats,
  type InterviewBankLang,
  type InterviewBankQuestion,
} from "../../domain/interview-bank-types";
import {
  buildOaJudgeScript,
  parseOaJudgeOutput,
  type OaChallenge,
} from "../../domain/oa-judge-runtime";
import type { InterviewBankAttempt } from "../../domain/types";

interface InterviewBankPanelProps {
  questions?: InterviewBankQuestion[];
  attempts: Record<string, InterviewBankAttempt>;
  onUpdateAttempts: (next: Record<string, InterviewBankAttempt>) => void;
}

export function InterviewBankPanel({
  questions = [],
  attempts,
  onUpdateAttempts,
}: InterviewBankPanelProps) {
  const [langFilter, setLangFilter] = useState<InterviewBankLang>("python");
  const [packFilter, setPackFilter] = useState<"all" | "placement" | "systems">("all");
  const filteredQuestions = useMemo(() => {
    return questions.filter((q) => {
      if (q.lang !== langFilter) return false;
      if (q.lang !== "sql") {
        if (packFilter === "placement" && q.number <= 20) return false;
        if (packFilter === "systems" && q.number > 20) return false;
      }
      return true;
    });
  }, [questions, langFilter, packFilter]);
  const [selectedId, setSelectedId] = useState(questions[0]?.id ?? "");
  const activeQ =
    questions.find((q) => q.id === selectedId) ??
    filteredQuestions[0] ??
    questions[0];

  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [running, setRunning] = useState(false);
  const [checkResult, setCheckResult] = useState<{
    passed: boolean;
    summary: string;
    details: string[];
  } | null>(null);
  const [consoleState, setConsoleState] = useState<{
    ok: boolean;
    durationMs?: number;
    stdout?: string;
    traceLines: string[];
  } | null>(null);
  const [copiedConsole, setCopiedConsole] = useState(false);
  const [dryRunStep, setDryRunStep] = useState(0);

  const attempt = attempts[activeQ.id];
  const currentCode =
    drafts[activeQ.id] ?? attempt?.lastCode ?? activeQ.starterCode;

  const stats = useMemo(
    () => getInterviewBankStats(questions, attempts),
    [questions, attempts]
  );

  const hint1Open = canUnlockHint1(attempt);
  const hint2Open = canUnlockHint2(attempt);
  const solutionOpen = Boolean(attempt?.solutionViewed);
  const solutionUnlockable = canUnlockSolution(attempt);

  function saveAttemptPatch(patch: Partial<InterviewBankAttempt>) {
    const prev: InterviewBankAttempt = attempts[activeQ.id] ?? {
      questionId: activeQ.id,
      attemptsRun: 0,
      hintsUnlocked: 0,
      solutionViewed: false,
      solvedIndependently: false,
      updatedAt: new Date().toISOString(),
    };
    const mergedSolutionViewed =
      Boolean(patch.solutionViewed ?? prev.solutionViewed);
    const nextEntry: InterviewBankAttempt = {
      ...prev,
      ...patch,
      questionId: activeQ.id,
      solutionViewed: mergedSolutionViewed,
      // Never convert a guided solve back into an independent solve retroactively
      solvedIndependently:
        Boolean(patch.solvedIndependently ?? prev.solvedIndependently) &&
        !mergedSolutionViewed,
      updatedAt: new Date().toISOString(),
    };
    onUpdateAttempts({ ...attempts, [activeQ.id]: nextEntry });
  }

  function handleSelectLang(nextLang: InterviewBankLang) {
    setLangFilter(nextLang);
    setPackFilter("all");
    const first = questions.find((q) => q.lang === nextLang);
    if (first) {
      setSelectedId(first.id);
      setCheckResult(null);
      setConsoleState(null);
      setDryRunStep(0);
    }
  }

  async function handleRunCheck() {
    setRunning(true);
    setCheckResult(null);
    const t0 = performance.now();
    const nextRunCount = (attempt?.attemptsRun ?? 0) + 1;
    try {
      if (activeQ.lang === "python") {
        const oaAdapter: OaChallenge = {
          id: activeQ.id,
          title: activeQ.title,
          lang: "python",
          difficulty: activeQ.difficulty === "Hard" ? "Medium" : activeQ.difficulty,
          prompt: activeQ.prompt,
          starterCode: activeQ.starterCode,
          referenceSolution: activeQ.referenceSolution,
          cases: activeQ.pythonCases ?? [],
        };
        const script = buildOaJudgeScript(oaAdapter, currentCode);
        const pyRes = await runPythonInPyodide(script);
        const elapsedMs = Math.round(performance.now() - t0);
        const parsed = parseOaJudgeOutput(pyRes.output);
        if (parsed.found) {
          const passed = parsed.allPassed;
          const traceLines = (parsed.caseLogs ?? []).map(
            (c) =>
              `${c.passed ? "PASS" : "FAIL"} ${c.label}: solve(${c.inputSummary}) => actual=${c.actualSummary} (expected=${c.expectedSummary})`
          );
          setCheckResult({
            passed,
            summary: `${parsed.passed}/${parsed.total} Python Test Cases Passed`,
            details: [
              parsed.firstFailure ??
                "All visible + hidden edge-case assertions succeeded in Pyodide WASM.",
            ],
          });
          setConsoleState({
            ok: passed,
            durationMs: elapsedMs,
            stdout: parsed.stdout,
            traceLines:
              traceLines.length > 0
                ? traceLines
                : [`Evaluated ${parsed.total} Python test assertions (${parsed.passed} passed)`],
          });
          saveAttemptPatch({
            attemptsRun: nextRunCount,
            lastCode: currentCode,
            solvedIndependently:
              (attempt?.solvedIndependently ?? false) ||
              (passed && !(attempt?.solutionViewed ?? false)),
          });
        } else {
          setCheckResult({
            passed: false,
            summary: "Python Runtime / Syntax Error",
            details: [pyRes.output || "Check indentation and `solve(...)` return value."],
          });
          setConsoleState({
            ok: false,
            durationMs: elapsedMs,
            stdout: pyRes.output || "Execution stopped with runtime/syntax error.",
            traceLines: [],
          });
          saveAttemptPatch({ attemptsRun: nextRunCount, lastCode: currentCode });
        }
        return;
      }

      if (activeQ.lang === "sql") {
        const res = evaluateSqlInterviewAttempt(activeQ, currentCode);
        const elapsedMs = Math.max(1, Math.round(performance.now() - t0));
        setCheckResult(res);
        setConsoleState({
          ok: res.passed,
          durationMs: elapsedMs,
          stdout: `Query scanned against RoleLoop SQL rules for ${activeQ.title}`,
          traceLines: [res.summary, ...res.details],
        });
        saveAttemptPatch({
          attemptsRun: nextRunCount,
          lastCode: currentCode,
          solvedIndependently:
            (attempt?.solvedIndependently ?? false) ||
            (res.passed && !(attempt?.solutionViewed ?? false)),
        });
        return;
      }

      const javaRes = evaluateJavaInterviewAttempt(activeQ, currentCode);
      const elapsedMs = Math.max(1, Math.round(performance.now() - t0));
      setCheckResult(javaRes);
      setConsoleState({
        ok: javaRes.passed,
        durationMs: elapsedMs,
        stdout: `Analyzed Java structure, edge guards & pattern checks for ${activeQ.title}`,
        traceLines: [javaRes.summary, ...javaRes.details],
      });
      saveAttemptPatch({
        attemptsRun: nextRunCount,
        lastCode: currentCode,
        solvedIndependently:
          (attempt?.solvedIndependently ?? false) ||
          (javaRes.passed && !(attempt?.solutionViewed ?? false)),
      });
    } finally {
      setRunning(false);
    }
  }

  return (
    <div className="space-y-4">
      {/* Header Controls & Honest Metrics */}
      <Card variant="accent" accentColor="yellow" className="p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <Label>{stats.totalQuestions} Real-Time &amp; Placement Coding Questions</Label>
            <h2 className="headline text-lg sm:text-xl">
              {activeQ.title}
            </h2>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <Mark color="acid">
              Independent Solves: {stats.independentSolves}/{stats.totalQuestions}
            </Mark>
            <Mark color="lavender">
              Guided Practice: {stats.guidedPracticeSolves}
            </Mark>
            <Mark color={activeQ.difficulty === "Hard" ? "coral" : "surface"}>
              {activeQ.difficulty} · {activeQ.companyPattern}
            </Mark>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5 items-end">
          <div className="md:col-span-3">
            <label
              htmlFor="bank-lang-select"
              className="block font-mono text-[10px] font-extrabold uppercase tracking-wider text-[var(--ink-3)] mb-1"
            >
              Language
            </label>
            <select
              id="bank-lang-select"
              aria-label="Interview Language"
              value={langFilter}
              onChange={(e) => handleSelectLang(e.target.value as "python" | "sql" | "java")}
              className="h-9 w-full rounded-[var(--r)] border-2 border-[var(--ink)] bg-[var(--surface)] px-2.5 text-base sm:text-xs font-extrabold cursor-pointer"
            >
              <option value="python">
                Python ({stats.byLang.python.independent}/{stats.byLang.python.total})
              </option>
              <option value="sql">
                SQL ({stats.byLang.sql.independent}/{stats.byLang.sql.total})
              </option>
              <option value="java">
                Java ({stats.byLang.java.independent}/{stats.byLang.java.total})
              </option>
            </select>
          </div>

          <div className="md:col-span-3">
            <label
              htmlFor="bank-pack-select"
              className="block font-mono text-[10px] font-extrabold uppercase tracking-wider text-[var(--ink-3)] mb-1"
            >
              Topic Track
            </label>
            <select
              id="bank-pack-select"
              aria-label="Question Topic Track"
              value={langFilter === "sql" ? "all" : packFilter}
              disabled={langFilter === "sql"}
              onChange={(e) =>
                setPackFilter(e.target.value as "all" | "placement" | "systems")
              }
              className="h-9 w-full rounded-[var(--r)] border-2 border-[var(--ink)] bg-[var(--surface)] px-2.5 text-base sm:text-xs font-extrabold disabled:opacity-50 cursor-pointer"
            >
              <option value="all">
                All Topics ({stats.byLang[langFilter].total})
              </option>
              {langFilter !== "sql" && (
                <>
                  <option value="systems">Real-Time DSA (#1–20)</option>
                  <option value="placement">Placement &amp; Pro (#21–120)</option>
                </>
              )}
            </select>
          </div>

          <div className="md:col-span-6">
            <label
              htmlFor="bank-question-select"
              className="block font-mono text-[10px] font-extrabold uppercase tracking-wider text-[var(--ink-3)] mb-1"
            >
              Select Question
            </label>
            <select
              id="bank-question-select"
              value={activeQ.id}
              onChange={(e) => {
                setSelectedId(e.target.value);
                setCheckResult(null);
                setConsoleState(null);
                setDryRunStep(0);
              }}
              aria-label="Select interview question"
              className="h-9 w-full rounded-[var(--r)] border-2 border-[var(--ink)] bg-[var(--surface)] px-2.5 text-base sm:text-xs font-bold cursor-pointer"
            >
              {filteredQuestions.map((q) => {
                const att = attempts[q.id];
                const badge = att?.solvedIndependently
                  ? "✓ Independent · "
                  : att?.solutionViewed
                    ? "★ Guided · "
                    : "";
                return (
                  <option key={q.id} value={q.id}>
                    {badge}
                    {q.title} ({q.difficulty})
                  </option>
                );
              })}
            </select>
          </div>
        </div>

        <div className="rounded-[var(--r-sm)] border border-[var(--ink)] bg-[var(--surface)] p-3 space-y-1 text-xs">
          <p className="font-extrabold text-[var(--ink)]">
            Real-Time Scenario: {activeQ.realTimeContext}
          </p>
          <p className="text-[var(--ink-2)] font-medium">{activeQ.prompt}</p>
          {activeQ.lang === "java" && (
            <p className="text-[11px] font-mono text-[var(--ink-3)] pt-0.5">
              Guided Java Studio: Checks required structures, concurrency/overflow guards &amp; dry-run trace 100% in-browser at ₹0 (full JVM bytecode compilation omitted).
            </p>
          )}
        </div>
      </Card>

      {/* Main 2-Pane Split: Left Editor + Runner | Right Attempt-First Hint & Solution Gate */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        <Card className="lg:col-span-7 min-w-0 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <Label>
                {activeQ.lang === "python"
                  ? "Python 3.12 (Pyodide Hidden Tests)"
                  : activeQ.lang === "sql"
                    ? "SQL Relational Sandbox (products & orders)"
                    : "Guided Java Studio Editor"}
              </Label>
              <p className="text-[11px] text-[var(--ink-2)]">
                Attempts run: {attempt?.attemptsRun ?? 0} ·{" "}
                {attempt?.solvedIndependently
                  ? "Status: Verified Independent Solve ✓"
                  : attempt?.solutionViewed
                    ? "Status: Guided Practice (Solution Viewed)"
                    : "Try coding before unlocking hints!"}
              </p>
            </div>
            <Button
              type="button"
              size="sm"
              onClick={() => {
                setDrafts((d) => ({ ...d, [activeQ.id]: activeQ.starterCode }));
                setCheckResult(null);
                setConsoleState(null);
              }}
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset
            </Button>
          </div>

          <div className="rounded-[12px] border-2 border-[var(--ink)] overflow-hidden">
            <CodeEditorBox
              rows={12}
              language={activeQ.lang}
              value={currentCode}
              onChange={(next) =>
                setDrafts((prev) => ({ ...prev, [activeQ.id]: next }))
              }
              onRun={() => void handleRunCheck()}
              ariaLabel={`Interview coding editor for ${activeQ.title}`}
            />
          </div>

          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="primary"
              disabled={running}
              onClick={() => void handleRunCheck()}
              className="flex-1"
            >
              <Play className="h-4 w-4" />
              {running
                ? "Checking..."
                : activeQ.lang === "java"
                  ? "Run Logic & Pattern Check"
                  : "Run & Verify Tests"}
            </Button>
            <Button
              type="button"
              variant="accent"
              accentColor="lavender"
              onClick={() =>
                setDryRunStep((s) =>
                  s >= activeQ.dryRunSteps.length ? 1 : s + 1
                )
              }
            >
              Dry-Run Trace ({dryRunStep}/{activeQ.dryRunSteps.length})
            </Button>
          </div>

          {dryRunStep > 0 && (
            <div className="rounded-[var(--r-sm)] border-2 border-[var(--ink)] bg-[var(--paper-2)] p-3 space-y-1">
              <Label className="text-[10px]">
                Interactive Memory Trace (Step {dryRunStep} of {activeQ.dryRunSteps.length})
              </Label>
              <pre className="text-xs font-mono text-[var(--ink)] whitespace-pre-wrap">
                {activeQ.dryRunSteps[dryRunStep - 1]}
              </pre>
            </div>
          )}

          {checkResult && (
            <Card
              variant="accent"
              accentColor={checkResult.passed ? "acid" : "coral"}
              className="p-3.5 space-y-1.5"
            >
              <div className="flex items-center gap-1.5 text-xs font-extrabold">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>{checkResult.summary}</span>
              </div>
              <ul className="list-disc pl-4 text-xs font-mono space-y-0.5">
                {checkResult.details.map((d) => (
                  <li key={d}>{d}</li>
                ))}
              </ul>
            </Card>
          )}

          {/* Dedicated Live Console Output for Coding Questions */}
          <div className="rounded-[var(--r)] border-2 border-[var(--ink)] bg-[#141413] text-[#E5E7EB] overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 bg-[#1E1E1C] border-b border-[#333]">
              <div className="flex items-center gap-2">
                <Terminal className="h-3.5 w-3.5 text-[#C8F558]" />
                <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-white">
                  Live Console Output
                </span>
                {consoleState?.durationMs !== undefined && (
                  <span className="rounded bg-[#2B2B28] px-1.5 py-0.5 font-mono text-[10px] text-[#FADD7C]">
                    {consoleState.durationMs}ms
                  </span>
                )}
              </div>
              {consoleState && (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      const fullText = [
                        consoleState.stdout ? `STDOUT:\n${consoleState.stdout}` : "",
                        ...consoleState.traceLines,
                      ]
                        .filter(Boolean)
                        .join("\n");
                      void navigator.clipboard?.writeText(fullText);
                      setCopiedConsole(true);
                      setTimeout(() => setCopiedConsole(false), 1500);
                    }}
                    className="inline-flex items-center gap-1 rounded border border-[#444] bg-[#262624] px-2 py-0.5 text-[10px] font-bold text-[#E5E7EB] hover:bg-[#333]"
                  >
                    <Copy className="h-3 w-3" />
                    {copiedConsole ? "Copied!" : "Copy"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setConsoleState(null)}
                    className="rounded border border-[#444] bg-[#262624] px-2 py-0.5 text-[10px] font-bold text-[#E5E7EB] hover:bg-[#333]"
                  >
                    Clear
                  </button>
                </div>
              )}
            </div>
            <pre
              className={`p-3 text-[11px] font-mono min-h-[120px] max-h-[260px] overflow-auto whitespace-pre-wrap leading-relaxed ${
                consoleState === null
                  ? "text-[#9CA3AF]"
                  : consoleState.ok
                    ? "text-[#6EE7B7]"
                    : "text-[#FCA5A5]"
              }`}
            >
              {consoleState === null
                ? 'Click "Run & Verify Tests" to inspect console stdout and test trace outputs.'
                : [
                    consoleState.stdout ? `--- stdout / print() ---\n${consoleState.stdout}` : "",
                    consoleState.traceLines.length > 0
                      ? `--- execution trace ---\n${consoleState.traceLines.join("\n")}`
                      : "",
                  ]
                    .filter(Boolean)
                    .join("\n\n")}
            </pre>
          </div>
        </Card>

        {/* Right: Progressive Attempt -> Hint 1 -> Hint 2 -> Complete Solution Gate */}
        <div className="lg:col-span-5 min-w-0 space-y-3">
          <Card className="p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <Label className="flex items-center gap-1.5">
                <Lightbulb className="h-3.5 w-3.5" />
                Progressive Hint &amp; Solution Gate
              </Label>
              <Mark color="surface">Step-by-Step</Mark>
            </div>
            <p className="text-[11px] text-[var(--ink-2)]">
              Strong engineers try first! Run your code once (or click Unlock Hint 1) -&gt; unlock Hint 2 -&gt; then unlock Solution.
            </p>

            {/* Hint 1 */}
            <div className="rounded-[var(--r-sm)] border border-[var(--ink)] bg-[var(--paper-2)] p-3 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-extrabold">1. Hint 1 (Data Structure / Strategy)</span>
                {!hint1Open && (
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => saveAttemptPatch({ hintsUnlocked: Math.max(1, attempt?.hintsUnlocked ?? 0) })}
                    className="!h-7 text-[11px]"
                  >
                    Unlock Hint 1
                  </Button>
                )}
              </div>
              {hint1Open ? (
                <p className="text-xs font-medium text-[var(--ink)]">{activeQ.hint1}</p>
              ) : (
                <p className="text-[11px] text-[var(--ink-3)] flex items-center gap-1">
                  <Lock className="h-3 w-3 shrink-0" /> Run code once or click Unlock Hint 1.
                </p>
              )}
            </div>

            {/* Hint 2 */}
            <div className="rounded-[var(--r-sm)] border border-[var(--ink)] bg-[var(--paper-2)] p-3 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-extrabold">2. Hint 2 (Edge Case &amp; Implementation Step)</span>
                {(attempt?.hintsUnlocked ?? 0) < 2 && (
                  <Button
                    type="button"
                    size="sm"
                    disabled={!hint1Open}
                    onClick={() => saveAttemptPatch({ hintsUnlocked: 2 })}
                    className="!h-7 text-[11px]"
                  >
                    Unlock Hint 2
                  </Button>
                )}
              </div>
              {(attempt?.hintsUnlocked ?? 0) >= 2 ? (
                <p className="text-xs font-medium text-[var(--ink)]">{activeQ.hint2}</p>
              ) : (
                <p className="text-[11px] text-[var(--ink-3)] flex items-center gap-1">
                  <Lock className="h-3 w-3 shrink-0" />{" "}
                  {hint1Open ? "Click Unlock Hint 2 when ready." : "Unlock Hint 1 first."}
                </p>
              )}
            </div>

            {/* Reference Solution */}
            <div className="rounded-[var(--r-sm)] border-2 border-[var(--ink)] bg-[var(--surface)] p-3 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-extrabold flex items-center gap-1">
                  <Sparkles className="h-3.5 w-3.5" />
                  3. Complete Clear Solution &amp; Explanation
                </span>
                {!solutionOpen && (
                  <Button
                    type="button"
                    size="sm"
                    variant="accent"
                    accentColor="coral"
                    disabled={!solutionUnlockable}
                    onClick={() => saveAttemptPatch({ solutionViewed: true })}
                    className="!h-7 text-[11px]"
                  >
                    <Eye className="h-3 w-3" />
                    Reveal Solution
                  </Button>
                )}
              </div>

              {solutionOpen ? (
                <div className="space-y-2">
                  <SyntaxCodeBlock
                    code={activeQ.referenceSolution}
                    language={activeQ.lang}
                    title={`${activeQ.lang.toUpperCase()} · Verified Solution`}
                  />
                  <p className="text-xs font-semibold text-[var(--ink-2)]">
                    Why It Works: {activeQ.explanation}
                  </p>
                  <Button
                    type="button"
                    size="sm"
                    onClick={() =>
                      setDrafts((d) => ({
                        ...d,
                        [activeQ.id]: activeQ.referenceSolution,
                      }))
                    }
                    className="w-full text-xs"
                  >
                    Copy Solution to Editor to Trace &amp; Practice
                  </Button>
                </div>
              ) : (
                <p className="text-[11px] text-[var(--ink-3)] flex items-center gap-1">
                  <Lock className="h-3 w-3 shrink-0" />{" "}
                  {hint2Open
                    ? "Unlock Hint 2 above to reveal complete solution (marks Guided Practice)."
                    : "Complete Hint 1 -> Hint 2 first before viewing answer."}
                </p>
              )}
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
