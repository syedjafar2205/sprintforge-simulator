"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Code2,
  Lightbulb,
  Lock,
  Play,
  RotateCcw,
  Search,
  Share2,
  Sparkles,
  Terminal,
} from "lucide-react";
import {
  buildAchievementLinkedInUrl,
  buildCodingArenaShareText,
  buildQualifierWhatsAppUrl,
} from "../../domain/gamification";
import {
  buildPlacementLadder75,
  getPlacementLadderStats,
  inferLadderPattern,
} from "../../domain/coding-ladder";
import {
  COMPANY_TARGET_FILTERS,
  COMPANY_OA_PRESET_SPECS,
  OA_DISCLAIMER,
  buildCompanyOaExam,
  buildOaAttemptSummary,
  formatOaCountdown,
  isOaTimeCritical,
  filterByCompanyTarget,
  companyFilterCounts,
  type CompanyTargetFilterId,
  type CompanyOaExam,
} from "../../domain/company-targeting";
import {
  INTERVIEW_BANK_ALL,
  canUnlockHint1,
  canUnlockHint2,
  canUnlockSolution,
  evaluateJavaInterviewAttempt,
  evaluateSqlInterviewAttempt,
  getInterviewBankStats,
  type InterviewBankLang,
  type InterviewBankQuestion,
} from "../../domain/interview-bank-60";
import { runPythonInPyodide } from "../../domain/browser-runner";
import { buildOaJudgeScript, parseOaJudgeOutput, type OaChallenge, type OaJudgeCaseLog } from "../../domain/oa-judge";
import type { InterviewBankAttempt } from "../../domain/types";
import { CodeEditorBox } from "../roleloop/CodeEditorBox";
import { Button, Card, Label, Mark } from "../roleloop/ui";

export interface CodingArenaProps {
  attempts: Record<string, InterviewBankAttempt>;
  onUpdateAttempts: (next: Record<string, InterviewBankAttempt>) => void;
  proUnlocked: boolean;
  planLoaded?: boolean;
}

type DifficultyFilter = "Top75" | "Easy" | "Medium" | "Hard" | "Solved";
type LeftTab = "problem" | "explanation";

const LANG_TABS: Array<{ id: InterviewBankLang; label: string }> = [
  { id: "python", label: "Python" },
  { id: "java", label: "Java" },
  { id: "sql", label: "SQL" },
];

/**
 * First 5 Easy challenges per language (15 total) remain unlocked on the Free Starter plan.
 */
export function buildFreeChallengeIdSet(questions: InterviewBankQuestion[]): Set<string> {
  const freeIds = new Set<string>();
  const counts: Record<InterviewBankLang, number> = { python: 0, java: 0, sql: 0 };
  for (const q of questions) {
    if (q.difficulty === "Easy" && counts[q.lang] < 5) {
      freeIds.add(q.id);
      counts[q.lang] += 1;
    }
  }
  return freeIds;
}

function difficultyColor(d: InterviewBankQuestion["difficulty"]): "mint" | "yellow" | "coral" {
  if (d === "Easy") return "mint";
  if (d === "Medium") return "yellow";
  return "coral";
}

export function CodingArena({
  attempts,
  onUpdateAttempts,
  proUnlocked,
  planLoaded = true,
}: CodingArenaProps) {
  const [lang, setLang] = useState<InterviewBankLang>("python");
  const freeIds = useMemo(() => buildFreeChallengeIdSet(INTERVIEW_BANK_ALL), []);
  const ladderMap = useMemo(() => buildPlacementLadder75(INTERVIEW_BANK_ALL), []);
  const ladderStats = useMemo(
    () => getPlacementLadderStats(INTERVIEW_BANK_ALL, attempts),
    [attempts]
  );
  const ladderIdsByLang = useMemo(
    () => new Set(ladderMap[lang].map((e) => e.question.id)),
    [ladderMap, lang]
  );
  const stats = useMemo(
    () => getInterviewBankStats(INTERVIEW_BANK_ALL, attempts),
    [attempts]
  );
  const [difficultyFilter, setDifficultyFilter] = useState<DifficultyFilter>("Easy");
  const [companyFilter, setCompanyFilter] = useState<CompanyTargetFilterId>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [activeId, setActiveId] = useState<string | null>(null);
  const [leftTab, setLeftTab] = useState<LeftTab>("problem");
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [copiedSolve, setCopiedSolve] = useState(false);
  const [running, setRunning] = useState(false);
  const [resultState, setResultState] = useState<{
    passed: boolean;
    summary: string;
    details: string[];
    durationMs?: number;
    stdout?: string;
    caseLogs?: OaJudgeCaseLog[];
    sqlCols?: string[];
    sqlRows?: Array<Record<string, string | number>>;
    sqlPlan?: string;
  } | null>(null);

  const companyCounts = useMemo(
    () => companyFilterCounts(INTERVIEW_BANK_ALL.filter((q) => q.lang === lang)),
    [lang]
  );

  // --- Company OA Simulator state (timed exam built from real bank questions) ---
  const [oaExam, setOaExam] = useState<CompanyOaExam | null>(null);
  const [oaSecondsLeft, setOaSecondsLeft] = useState<number | null>(null);
  const [oaIdx, setOaIdx] = useState(0);
  const [oaUpgradeNotice, setOaUpgradeNotice] = useState(false);

  const oaSummary = useMemo(
    () => (oaExam ? buildOaAttemptSummary(oaExam.questions, attempts) : null),
    [oaExam, attempts]
  );

  const oaTimerActive = Boolean(oaExam) && oaSecondsLeft !== null && oaSecondsLeft > 0;
  useEffect(() => {
    if (!oaTimerActive) return;
    const t = window.setInterval(() => {
      setOaSecondsLeft((prev) => (prev === null ? null : Math.max(0, prev - 1)));
    }, 1000);
    return () => window.clearInterval(t);
  }, [oaTimerActive]);

  function startCompanyOa(presetId: string) {
    if (planLoaded && !proUnlocked) {
      setOaUpgradeNotice(true);
      return;
    }
    const exam = buildCompanyOaExam(presetId, INTERVIEW_BANK_ALL, lang);
    if (!exam || exam.questions.length === 0) return;
    setOaUpgradeNotice(false);
    setOaExam(exam);
    setOaSecondsLeft(exam.durationMinutes * 60);
    setOaIdx(0);
    setLang(exam.questions[0]!.lang);
    setActiveId(exam.questions[0]!.id);
    setLeftTab("problem");
    setResultState(null);
  }

  function exitCompanyOa() {
    setOaExam(null);
    setOaSecondsLeft(null);
    setOaIdx(0);
    setActiveId(null);
    setResultState(null);
  }

  function jumpToOaQuestion(targetIdx: number) {
    if (!oaExam) return;
    const bounded = Math.max(0, Math.min(targetIdx, oaExam.questions.length - 1));
    setOaIdx(bounded);
    const q = oaExam.questions[bounded];
    if (q) {
      setLang(q.lang);
      setActiveId(q.id);
      setLeftTab("problem");
      setResultState(null);
    }
  }

  function nextOaQuestion() {
    if (!oaExam) return;
    jumpToOaQuestion(oaIdx + 1);
  }

  const langQuestions = useMemo(
    () =>
      filterByCompanyTarget(
        INTERVIEW_BANK_ALL.filter((q) => q.lang === lang),
        companyFilter
      ).sort((a, b) => a.number - b.number),
    [lang, companyFilter]
  );

  const difficultyCounts = useMemo(() => {
    const counts = { Top75: ladderMap[lang].length, Easy: 0, Medium: 0, Hard: 0, Solved: 0 };
    for (const q of langQuestions) {
      counts[q.difficulty] += 1;
      const att = attempts[q.id];
      const isSolved = Boolean(att?.solvedIndependently && !att.solutionViewed);
      const isPracticed = Boolean(
        isSolved || (att?.solutionViewed && (att?.attemptsRun ?? 0) > 0)
      );
      if (isPracticed) counts.Solved += 1;
    }
    return counts;
  }, [langQuestions, attempts, ladderMap, lang]);

  const filteredQuestions = useMemo(() => {
    const term = searchQuery.trim().toLowerCase();
    return langQuestions.filter((q) => {
      const att = attempts[q.id];
      const isSolved = Boolean(att?.solvedIndependently && !att.solutionViewed);
      const isPracticed = Boolean(isSolved || (att?.solutionViewed && (att?.attemptsRun ?? 0) > 0));
      if (term) {
        return (
          q.title.toLowerCase().includes(term) ||
          q.companyPattern.toLowerCase().includes(term) ||
          inferLadderPattern(q).toLowerCase().includes(term) ||
          String(q.number) === term ||
          `#${q.number}`.includes(term)
        );
      }
      if (difficultyFilter === "Top75") return ladderIdsByLang.has(q.id);
      if (difficultyFilter === "Solved") return isPracticed;
      return q.difficulty === difficultyFilter;
    });
  }, [langQuestions, attempts, difficultyFilter, searchQuery, ladderIdsByLang]);

  const activeQuestion = useMemo(() => {
    if (!activeId) return null;
    return INTERVIEW_BANK_ALL.find((q) => q.id === activeId) ?? null;
  }, [activeId]);

  const activeIndexInLang = useMemo(() => {
    if (!activeQuestion) return -1;
    return langQuestions.findIndex((q) => q.id === activeQuestion.id);
  }, [activeQuestion, langQuestions]);

  function openChallenge(q: InterviewBankQuestion) {
    setLang(q.lang);
    setActiveId(q.id);
    setLeftTab("problem");
    setResultState(null);
  }

  function saveAttemptPatch(questionId: string, patch: Partial<InterviewBankAttempt>) {
    const prev: InterviewBankAttempt = attempts[questionId] ?? {
      questionId,
      attemptsRun: 0,
      hintsUnlocked: 0,
      solutionViewed: false,
      solvedIndependently: false,
      updatedAt: new Date().toISOString(),
    };
    const mergedSolutionViewed = Boolean(patch.solutionViewed ?? prev.solutionViewed);
    const nextEntry: InterviewBankAttempt = {
      ...prev,
      ...patch,
      questionId,
      solutionViewed: mergedSolutionViewed,
      solvedIndependently:
        Boolean(patch.solvedIndependently ?? prev.solvedIndependently) &&
        !mergedSolutionViewed,
      updatedAt: new Date().toISOString(),
    };
    onUpdateAttempts({ ...attempts, [questionId]: nextEntry });
  }

  async function handleRunCheck(q: InterviewBankQuestion) {
    const attempt = attempts[q.id];
    const currentCode = drafts[q.id] ?? attempt?.lastCode ?? q.starterCode;
    const nextRunCount = (attempt?.attemptsRun ?? 0) + 1;
    setRunning(true);
    setResultState(null);
    const t0 = performance.now();

    try {
      if (q.lang === "python") {
        const oaAdapter: OaChallenge = {
          id: q.id,
          title: q.title,
          lang: "python",
          difficulty: q.difficulty === "Hard" ? "Medium" : q.difficulty,
          prompt: q.prompt,
          starterCode: q.starterCode,
          referenceSolution: q.referenceSolution,
          cases: q.pythonCases ?? [],
        };
        const script = buildOaJudgeScript(oaAdapter, currentCode);
        const pyRes = await runPythonInPyodide(script);
        const durationMs = Math.round(performance.now() - t0);
        const parsed = parseOaJudgeOutput(pyRes.output);
        if (parsed.found) {
          setResultState({
            passed: parsed.allPassed,
            summary: `${parsed.passed}/${parsed.total} Test Cases Passed`,
            details: [
              parsed.firstFailure ??
                "All visible and hidden test cases passed.",
            ],
            durationMs,
            stdout: parsed.stdout,
            caseLogs: parsed.caseLogs,
          });
          saveAttemptPatch(q.id, {
            attemptsRun: nextRunCount,
            lastCode: currentCode,
            solvedIndependently:
              (attempt?.solvedIndependently ?? false) ||
              (parsed.allPassed && !(attempt?.solutionViewed ?? false)),
          });
        } else {
          setResultState({
            passed: false,
            summary: "Python Runtime / Syntax Error",
            details: [
              pyRes.output || "Check indentation and `solve(...)` return value.",
            ],
            durationMs,
            stdout: pyRes.output,
          });
          saveAttemptPatch(q.id, {
            attemptsRun: nextRunCount,
            lastCode: currentCode,
          });
        }
        return;
      }

      if (q.lang === "sql") {
        const sqlRes = evaluateSqlInterviewAttempt(q, currentCode);
        const durationMs = Math.max(1, Math.round(performance.now() - t0));
        setResultState({
          passed: sqlRes.passed,
          summary: sqlRes.summary,
          details: sqlRes.details,
          durationMs,
          sqlCols: sqlRes.columns,
          sqlRows: sqlRes.rows,
          sqlPlan: sqlRes.plan,
        });
        saveAttemptPatch(q.id, {
          attemptsRun: nextRunCount,
          lastCode: currentCode,
          solvedIndependently:
            (attempt?.solvedIndependently ?? false) ||
            (sqlRes.passed && !(attempt?.solutionViewed ?? false)),
        });
        return;
      }

      const javaRes = evaluateJavaInterviewAttempt(q, currentCode);
      const durationMs = Math.max(1, Math.round(performance.now() - t0));
      setResultState({
        passed: javaRes.passed,
        summary: javaRes.summary,
        details: javaRes.details,
        durationMs,
      });
      saveAttemptPatch(q.id, {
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

  // ---------------------------------------------------------------------------
  // VIEW 1: CHALLENGE BROWSER (120 per language, clean zero-clutter list)
  // ---------------------------------------------------------------------------
  if (!activeQuestion) {
    const langStats = stats.byLang[lang];
    return (
    <div className="space-y-4 pb-16 lg:pb-4">
      <Card className="p-4 sm:p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-1.5">
                <Mark color="acid">Coding Arena</Mark>
                <Mark color="surface">
                  {stats.independentSolves + stats.guidedPracticeSolves} / {stats.totalQuestions} Solved
                </Mark>
              </div>
              <h1 className="headline text-xl sm:text-2xl flex items-center gap-2">
                <Code2 className="h-5 w-5 shrink-0" />
                Basic to Pro Coding Challenges
              </h1>
              <p className="text-xs sm:text-sm text-[var(--ink-2)]">
                120 real-time problems per language (Python, Java, SQL) with step-by-step explanations and test cases.
              </p>
            </div>
            {planLoaded && !proUnlocked && (
              <Link href="/pricing?upgrade=pro" className="btn btn-primary press shrink-0">
                <Sparkles className="h-4 w-4" />
                Unlock All {stats.totalQuestions} · ₹199/mo
              </Link>
            )}
          </div>

          {/* 3 Clean Language Tabs (single clean row on mobile 360px+) */}
          <div className="grid grid-cols-3 sm:inline-flex gap-1.5 sm:gap-2 w-full sm:w-auto">
            {LANG_TABS.map((t) => {
              const s = stats.byLang[t.id];
              const isActive = lang === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    setLang(t.id);
                    setDifficultyFilter("Easy");
                  }}
                  className={`h-9 px-1.5 sm:px-3.5 rounded-[var(--r)] border-2 border-[var(--ink)] text-[11px] sm:text-xs font-extrabold transition-colors cursor-pointer text-center whitespace-nowrap ${
                    isActive
                      ? "bg-[var(--accent)] text-white shadow-[var(--sh-sm)]"
                      : "bg-[var(--paper-2)] text-[var(--ink)] hover:bg-[var(--surface)]"
                  }`}
                >
                  {t.label} ({s.independent + s.guided}/{s.total})
                </button>
              );
            })}
          </div>

          {/* Clean Search + Target Company Filter + Difficulty Progression */}
          <div className="flex flex-col lg:flex-row gap-2.5 lg:items-center justify-between">
            <div className="relative flex-1 lg:max-w-md min-w-0">
              <Search className="h-3.5 w-3.5 text-[var(--ink-3)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                aria-label="Search challenges"
                placeholder={`Search ${lang.toUpperCase()} #1–#${langStats.total} or topic...`}
                className="rl-input !pl-8 !py-1.5 text-xs w-full"
              />
            </div>

            <label className="sr-only" htmlFor="company-target-filter">Filter by interview pattern category</label>
            <select
              id="company-target-filter"
              aria-label="Filter by interview pattern category"
              value={companyFilter}
              onChange={(e) => {
                setCompanyFilter(e.target.value as CompanyTargetFilterId);
                setSearchQuery("");
              }}
              className="h-9 w-full lg:w-auto rounded-[var(--r-sm)] border-2 border-[var(--ink)] bg-[var(--paper-2)] px-2.5 text-xs font-extrabold text-[var(--ink)] cursor-pointer focus:outline-none focus:ring-2 focus:ring-[var(--ink)]"
            >
              {COMPANY_TARGET_FILTERS.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.id === "all"
                    ? `All Interview Patterns (${companyCounts.all})`
                    : `${f.label} (${companyCounts[f.id]})`}
                </option>
              ))}
            </select>

            <div
              role="tablist"
              aria-label="Step-by-step difficulty progression"
              className="grid grid-cols-2 min-[400px]:grid-cols-3 sm:inline-flex items-center gap-1 rounded-[var(--r)] border-2 border-[var(--ink)] bg-[var(--paper-2)] p-1 w-full lg:w-auto"
            >
              {(["Top75", "Easy", "Medium", "Hard", "Solved"] as DifficultyFilter[]).map(
                (diff) => {
                  const selected = !searchQuery.trim() && difficultyFilter === diff;
                  const count = difficultyCounts[diff];
                  const activeTone =
                    diff === "Top75"
                      ? "bg-[var(--lavender)] text-[#111]"
                      : diff === "Easy"
                        ? "bg-[var(--mint)] text-[#111]"
                        : diff === "Medium"
                          ? "bg-[var(--yellow)] text-[#111]"
                          : diff === "Hard"
                            ? "bg-[var(--coral)] text-[#111]"
                            : "bg-[var(--acid)] text-[#111]";
                  return (
                    <button
                      key={diff}
                      type="button"
                      role="tab"
                      aria-selected={selected}
                      onClick={() => {
                        setSearchQuery("");
                        setDifficultyFilter(diff);
                      }}
                      className={`h-8 px-2.5 rounded-[var(--r-sm)] text-[11px] font-extrabold cursor-pointer text-center whitespace-nowrap transition-all ${
                        selected
                          ? `${activeTone} border-2 border-[var(--ink)] shadow-[1px_1px_0_var(--ink)]`
                          : "border-2 border-transparent text-[var(--ink-2)] hover:text-[var(--ink)] hover:bg-[var(--surface)]"
                      }`}
                    >
                      {diff === "Solved"
                        ? `Solved ✓ (${count})`
                        : diff === "Top75"
                          ? `Must-Do (${count})`
                          : `${diff} (${count})`}
                    </button>
                  );
                }
              )}
            </div>
          </div>

          {!searchQuery.trim() && difficultyFilter === "Top75" && (
            <div className="rounded-[var(--r-sm)] border-2 border-[var(--ink)] bg-[var(--lavender)]/25 px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-extrabold text-[var(--ink)]">
                30-Day Must-Do Placement Ladder · {ladderStats.byLang[lang].total} in {lang.toUpperCase()} ({ladderStats.total} Across Py, Java &amp; SQL)
              </span>
              <span className="font-mono text-[11px] font-bold text-[var(--ink-2)] tabular-nums">
                {lang.toUpperCase()}: {ladderStats.byLang[lang].solved}/{ladderStats.byLang[lang].total} Solved · Total: {ladderStats.solvedTotal}/{ladderStats.total}
              </span>
            </div>
          )}

          {/* Company OA Pattern Simulator (real bank questions in selected language, strict countdown) */}
          {COMPANY_TARGET_FILTERS.length > 0 && (
            <div className="rounded-[var(--r-sm)] border-2 border-[var(--ink)] bg-[var(--paper-2)] p-3 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-extrabold text-[var(--ink)]">
                  Timed OA Pattern Simulator · 8 {lang.toUpperCase()} Questions, Strict Countdown
                </span>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-[10.5px] font-bold text-[var(--ink-2)]">
                    Pass 6/8 to clear screening
                  </span>
                  {planLoaded && !proUnlocked && (
                    <span className="inline-flex items-center gap-1 rounded border border-[var(--ink)] bg-[var(--yellow)] px-1.5 py-0.5 font-mono text-[10px] font-black text-[#111]">
                      <Lock className="h-2.5 w-2.5" />
                      Pro
                    </span>
                  )}
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5">
                {COMPANY_OA_PRESET_SPECS.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => startCompanyOa(p.id)}
                    className="text-left rounded-[var(--r-sm)] border-2 border-[var(--ink)] bg-[var(--surface)] hover:bg-[var(--mint)] px-2.5 py-2 transition-colors cursor-pointer min-w-0"
                  >
                    <span className="block text-[11px] font-extrabold text-[var(--ink)] truncate">
                      {p.title}
                    </span>
                    <span className="block font-mono text-[10px] font-bold text-[var(--ink-2)] truncate">
                      {p.durationMinutes} min · {p.companyLabel}
                    </span>
                  </button>
                ))}
              </div>
              {oaUpgradeNotice && planLoaded && !proUnlocked && (
                <div
                  role="status"
                  className="rounded-[var(--r-sm)] border-2 border-[var(--ink)] bg-[var(--yellow)]/40 px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs"
                >
                  <span className="font-bold text-[var(--ink)]">
                    Timed 8-question OA Pattern Simulators unlock with RoleLoop Pro (₹199/mo). Free accounts include 15 starter problems below.
                  </span>
                  <Link href="/pricing?upgrade=pro" className="btn btn-primary press !h-7 text-[11px]">
                    Unlock Pro →
                  </Link>
                </div>
              )}
              <p className="text-[10px] text-[var(--ink-3)] leading-snug">
                {OA_DISCLAIMER}
              </p>
            </div>
          )}
        </Card>

        {/* Clean Challenge List */}
        {filteredQuestions.length === 0 ? (
          <Card className="p-6 text-center space-y-2">
            <p className="text-sm font-bold text-[var(--ink)]">
              {difficultyFilter === "Solved"
                ? "No solved challenges in this language yet — start with Easy Step #1!"
                : "No challenges match your search yet."}
            </p>
            <Button
              type="button"
              size="sm"
              onClick={() => {
                setSearchQuery("");
                setDifficultyFilter("Easy");
              }}
            >
              Back to Easy Step
            </Button>
          </Card>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {filteredQuestions.map((q) => {
              const att = attempts[q.id];
              const isSolved = Boolean(
                (att?.solvedIndependently && !att.solutionViewed) ||
                  (att?.solutionViewed && (att?.attemptsRun ?? 0) > 0)
              );
              const isFree = freeIds.has(q.id);
              const isLocked = planLoaded && !proUnlocked && !isFree;
              return (
                <button
                  key={q.id}
                  type="button"
                  onClick={() => openChallenge(q)}
                  className="text-left rounded-[var(--r)] border-2 border-[var(--ink)] bg-[var(--surface)] hover:bg-[var(--paper-2)] p-3.5 flex items-center justify-between gap-3 shadow-[var(--sh-sm)] transition-colors cursor-pointer"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Mark color={difficultyColor(q.difficulty)}>
                        {q.difficulty}
                      </Mark>
                      <span className="font-mono text-[10px] font-bold text-[var(--ink-3)] truncate">
                        {difficultyFilter === "Top75" ? `${inferLadderPattern(q)} · ` : ""}
                        {q.companyPattern}
                      </span>
                    </div>
                    <p className="text-xs sm:text-sm font-extrabold text-[var(--ink)] truncate">
                      {q.title}
                    </p>
                  </div>
                  <div className="shrink-0 flex items-center gap-1.5">
                    {isSolved ? (
                      <Mark color="acid">Solved ✓</Mark>
                    ) : isLocked ? (
                      <span className="inline-flex items-center gap-1 rounded border border-[var(--ink)] bg-[var(--yellow)] px-2 py-0.5 font-mono text-[10px] font-black text-[#111]">
                        <Lock className="h-3 w-3" />
                        Pro
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-xs font-extrabold text-[var(--accent)]">
                        Solve
                        <ArrowRight className="h-3.5 w-3.5" />
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>
    );
  }

  // ---------------------------------------------------------------------------
  // VIEW 2: FOCUSED SOLVE ARENA (Same clean responsive card stack on mobile & desktop)
  // ---------------------------------------------------------------------------
  const isFree = freeIds.has(activeQuestion.id);
  const isLocked = !proUnlocked && !isFree;
  const attempt = attempts[activeQuestion.id];
  const currentCode =
    drafts[activeQuestion.id] ?? attempt?.lastCode ?? activeQuestion.starterCode;
  const hint1Unlocked = canUnlockHint1(attempt);
  const hint2Unlocked = canUnlockHint2(attempt);
  const solutionUnlocked = canUnlockSolution(attempt);
  const isSolved = Boolean(attempt?.solvedIndependently && !attempt.solutionViewed);
  const isGuided = Boolean(
    !isSolved && attempt?.solutionViewed && (attempt?.attemptsRun ?? 0) > 0
  );

  const prevQuestion =
    activeIndexInLang > 0 ? langQuestions[activeIndexInLang - 1] : null;
  const nextQuestion =
    activeIndexInLang >= 0 && activeIndexInLang < langQuestions.length - 1
      ? langQuestions[activeIndexInLang + 1]
      : null;

  return (
    <div className="space-y-4 pb-16 lg:pb-4">
      {oaExam && oaSecondsLeft !== null ? (
        <div
          className={`rounded-[var(--r-sm)] border-2 border-[var(--ink)] px-3.5 py-2.5 space-y-2 ${
            oaSecondsLeft === 0
              ? "bg-[var(--yellow)]/45"
              : isOaTimeCritical(oaSecondsLeft)
                ? "bg-[var(--coral)]/30 animate-pulse"
                : "bg-[var(--mint)]/40"
          }`}
          role="status"
          aria-live="polite"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2 min-w-0">
              <Clock className="h-4 w-4 shrink-0 text-[var(--ink)]" />
              <span className="text-xs font-extrabold text-[var(--ink)] truncate">
                {oaExam.spec.title} · Q{Math.min(oaIdx + 1, oaExam.questions.length)}/{oaExam.questions.length} ({activeQuestion.lang.toUpperCase()})
              </span>
              {oaSummary && (
                <span className="font-mono text-[10.5px] font-bold text-[var(--ink-2)]">
                  {oaSecondsLeft === 0
                    ? `Time's Up! Final Score: ${oaSummary.passed}/${oaSummary.total} (${oaSummary.readyForNextRound ? "Cleared" : "Keep Practicing"})`
                    : `Passed ${oaSummary.passed}/${oaSummary.total}`}
                </span>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-1.5 shrink-0">
              <span
                className={`font-mono text-sm font-black tabular-nums px-2 py-0.5 rounded border-2 border-[var(--ink)] ${
                  isOaTimeCritical(oaSecondsLeft) ? "bg-[var(--coral)] text-[#111]" : "bg-[var(--surface)] text-[var(--ink)]"
                }`}
              >
                {formatOaCountdown(oaSecondsLeft)}
              </span>
              {oaIdx < oaExam.questions.length - 1 ? (
                <Button type="button" size="sm" variant="primary" onClick={nextOaQuestion} className="!h-8 text-[11px]">
                  Next Question →
                </Button>
              ) : (
                <Button type="button" size="sm" variant="primary" onClick={exitCompanyOa} className="!h-8 text-[11px]">
                  Finish OA
                </Button>
              )}
              <Button type="button" size="sm" onClick={exitCompanyOa} className="!h-8 text-[11px]">
                Exit OA
              </Button>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1" role="group" aria-label="OA questions navigator">
              {oaExam.questions.map((oq, i) => {
                const oqAttempt = attempts[oq.id];
                const oqSolved = Boolean(oqAttempt?.solvedIndependently && !oqAttempt?.solutionViewed);
                const isCurr = i === oaIdx;
                return (
                  <button
                    key={oq.id}
                    type="button"
                    onClick={() => jumpToOaQuestion(i)}
                    className={`h-7 px-2 rounded border-2 border-[var(--ink)] font-mono text-[10.5px] font-black cursor-pointer ${
                      isCurr
                        ? "bg-[var(--accent)] text-white"
                        : oqSolved
                          ? "bg-[var(--acid)] text-[#111]"
                          : "bg-[var(--surface)] text-[var(--ink)] hover:bg-[var(--paper-2)]"
                    }`}
                  >
                    Q{i + 1}{oqSolved ? "✓" : ""}
                  </button>
                );
              })}
            </div>
            <span className="text-[10px] text-[var(--ink-3)] leading-tight">
              {oaExam.spec.disclaimer}
            </span>
          </div>
        </div>
      ) : (
      <Card className="p-3.5 sm:p-4 flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <Button
            type="button"
            size="sm"
            onClick={() => {
              setActiveId(null);
              setResultState(null);
            }}
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            All {activeQuestion.lang.toUpperCase()} ({langQuestions.length})
          </Button>
          <Mark color={difficultyColor(activeQuestion.difficulty)}>
            {activeQuestion.difficulty}
          </Mark>
          {isSolved && <Mark color="acid">Solved ✓</Mark>}
          {isGuided && <Mark color="lavender">Guided ✓</Mark>}
        </div>

        <div className="flex items-center gap-1.5">
          <Button
            type="button"
            size="sm"
            disabled={!prevQuestion}
            onClick={() => prevQuestion && openChallenge(prevQuestion)}
            aria-label="Previous challenge"
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <span className="font-mono text-xs font-extrabold px-1.5 text-[var(--ink)]">
            #{activeQuestion.number}/{langQuestions.length}
          </span>
          <Button
            type="button"
            size="sm"
            disabled={!nextQuestion}
            onClick={() => nextQuestion && openChallenge(nextQuestion)}
            aria-label="Next challenge"
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      </Card>
      )}

      {isLocked ? (
        <Card variant="accent" accentColor="surface" className="p-6 sm:p-8 space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <Mark color="yellow">RoleLoop Pro</Mark>
            <Mark color={difficultyColor(activeQuestion.difficulty)}>
              {activeQuestion.difficulty}
            </Mark>
          </div>
          <h2 className="headline text-xl sm:text-2xl text-[var(--ink)]">
            {activeQuestion.title}
          </h2>
          <p className="text-xs sm:text-sm text-[var(--ink-2)] max-w-2xl leading-relaxed">
            Your Free Starter plan includes 15 beginner challenges (5 Python, 5 Java, 5 SQL).
            Upgrade to RoleLoop Pro for <strong>₹199/mo</strong> to unlock all{" "}
            <strong>{stats.totalQuestions} Basic-to-Pro challenges</strong> with step-by-step explanations and live test verification.
          </p>
          <div className="flex flex-wrap gap-2.5 pt-1">
            <Link href="/pricing?upgrade=pro" className="btn btn-primary press">
              Unlock All {stats.totalQuestions} Challenges · ₹199/mo →
            </Link>
            <Button
              type="button"
              onClick={() => {
                setActiveId(null);
                setDifficultyFilter("Easy");
              }}
            >
              Try Free Easy Challenges
            </Button>
          </div>
        </Card>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          {/* LEFT: Problem & Explanation (stacked naturally on mobile) */}
          <Card className="lg:col-span-5 p-4 space-y-3.5">
            <div className="space-y-1">
              <span className="font-mono text-[10.5px] font-bold uppercase text-[var(--ink-3)]">
                {activeQuestion.lang.toUpperCase()} · {activeQuestion.companyPattern}
              </span>
              <h2 className="headline text-lg sm:text-xl text-[var(--ink)]">
                {activeQuestion.title}
              </h2>
            </div>

            {/* Clean 2-tab switch: Problem | Explanation */}
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => setLeftTab("problem")}
                className={`h-8 rounded-[var(--r-sm)] border-2 border-[var(--ink)] text-xs font-extrabold cursor-pointer ${
                  leftTab === "problem"
                    ? "bg-[var(--accent)] text-white"
                    : "bg-[var(--paper-2)] text-[var(--ink)]"
                }`}
              >
                Problem
              </button>
              <button
                type="button"
                onClick={() => setLeftTab("explanation")}
                className={`h-8 rounded-[var(--r-sm)] border-2 border-[var(--ink)] text-xs font-extrabold cursor-pointer inline-flex items-center justify-center gap-1.5 ${
                  leftTab === "explanation"
                    ? "bg-[var(--accent)] text-white"
                    : "bg-[var(--paper-2)] text-[var(--ink)]"
                }`}
              >
                <BookOpen className="h-3.5 w-3.5" />
                Explanation
              </button>
            </div>

            {leftTab === "problem" ? (
              <div className="space-y-3">
                <p className="text-xs sm:text-sm font-medium text-[var(--ink)] leading-relaxed">
                  {activeQuestion.prompt}
                </p>

                <div className="rounded-[var(--r-sm)] border border-[var(--line-mid)] bg-[var(--paper-2)] p-3">
                  <Label className="text-[10px]">Real-World Use</Label>
                  <p className="text-xs text-[var(--ink-2)] mt-0.5 leading-relaxed">
                    {activeQuestion.realTimeContext}
                  </p>
                </div>

                {activeQuestion.sqlCheck?.schemaNote && (
                  <div className="rounded-[var(--r-sm)] border border-[var(--line-mid)] bg-[var(--paper-2)] p-3">
                    <Label className="text-[10px]">Tables Available</Label>
                    <p className="font-mono text-[11px] text-[var(--ink)] mt-0.5 break-words">
                      {activeQuestion.sqlCheck.schemaNote}
                    </p>
                  </div>
                )}

                {activeQuestion.pythonCases && activeQuestion.pythonCases.length > 0 && (
                  <div className="space-y-1.5">
                    <Label className="text-[10px]">Sample Examples</Label>
                    {activeQuestion.pythonCases
                      .filter((c) => !c.hidden)
                      .slice(0, 2)
                      .map((c) => (
                        <div
                          key={c.label}
                          className="rounded-[var(--r-sm)] border border-[var(--line-mid)] bg-[var(--paper-2)] p-2.5 font-mono text-[11px] text-[var(--ink)] space-y-0.5 break-all"
                        >
                          <div>
                            <span className="font-bold text-[var(--ink-3)]">Input: </span>
                            {c.argsJson}
                          </div>
                          <div>
                            <span className="font-bold text-[var(--ink-3)]">Expected: </span>
                            {c.expectedJson}
                          </div>
                        </div>
                      ))}
                  </div>
                )}

                {/* Progressive Hints (clean & unobtrusive) */}
                <div className="space-y-2 pt-1 border-t border-[var(--line-soft)]">
                  <div className="flex flex-wrap gap-2">
                    <Button
                      type="button"
                      size="sm"
                      disabled={!hint1Unlocked}
                      onClick={() =>
                        saveAttemptPatch(activeQuestion.id, {
                          hintsUnlocked: Math.max(attempt?.hintsUnlocked ?? 0, 1),
                        })
                      }
                    >
                      <Lightbulb className="h-3.5 w-3.5" />
                      {attempt && attempt.hintsUnlocked >= 1
                        ? "Hint 1 Unlocked"
                        : hint1Unlocked
                          ? "Reveal Hint 1"
                          : "Hint 1 (Run once)"}
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      disabled={!hint2Unlocked}
                      onClick={() =>
                        saveAttemptPatch(activeQuestion.id, {
                          hintsUnlocked: Math.max(attempt?.hintsUnlocked ?? 0, 2),
                        })
                      }
                    >
                      <Lightbulb className="h-3.5 w-3.5" />
                      {attempt && attempt.hintsUnlocked >= 2
                        ? "Hint 2 Unlocked"
                        : "Reveal Hint 2"}
                    </Button>
                  </div>

                  {attempt && attempt.hintsUnlocked >= 1 && (
                    <div className="rounded-[var(--r-sm)] border border-[var(--ink)] bg-[var(--paper-2)] p-2.5 text-xs text-[var(--ink)]">
                      <span className="font-extrabold">Hint 1: </span>
                      {activeQuestion.hint1}
                    </div>
                  )}
                  {attempt && attempt.hintsUnlocked >= 2 && (
                    <div className="rounded-[var(--r-sm)] border border-[var(--ink)] bg-[var(--paper-2)] p-2.5 text-xs text-[var(--ink)]">
                      <span className="font-extrabold">Hint 2: </span>
                      {activeQuestion.hint2}
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="rounded-[var(--r-sm)] border border-[var(--ink)] bg-[var(--paper-2)] p-3 space-y-1">
                  <Label className="text-[10px]">Why This Works</Label>
                  <p className="text-xs sm:text-sm text-[var(--ink)] leading-relaxed">
                    {activeQuestion.explanation}
                  </p>
                </div>

                <div className="rounded-[var(--r-sm)] border border-[var(--line-mid)] bg-[var(--paper-2)] p-3 space-y-1.5">
                  <Label className="text-[10px]">Step-by-Step Walkthrough</Label>
                  <ol className="list-decimal pl-4 space-y-1 font-mono text-[11px] text-[var(--ink)]">
                    {activeQuestion.dryRunSteps.map((step, i) => (
                      <li key={i}>{step}</li>
                    ))}
                  </ol>
                </div>

                <div className="space-y-2">
                  {attempt?.solutionViewed ? (
                    <div className="space-y-1.5">
                      <Label className="text-[10px]">Reference Solution</Label>
                      <pre className="rounded-[var(--r-sm)] border-2 border-[var(--ink)] bg-[#181818] text-[#E5E7EB] p-3 text-[11px] font-mono overflow-x-auto whitespace-pre-wrap">
                        {activeQuestion.referenceSolution}
                      </pre>
                    </div>
                  ) : (
                    <Button
                      type="button"
                      size="sm"
                      variant="accent"
                      accentColor="yellow"
                      disabled={!solutionUnlocked}
                      onClick={() =>
                        saveAttemptPatch(activeQuestion.id, { solutionViewed: true })
                      }
                    >
                      {solutionUnlocked
                        ? "View Reference Solution"
                        : "Unlock Hints 1 & 2 to View Solution"}
                    </Button>
                  )}
                </div>
              </div>
            )}
          </Card>

          {/* RIGHT: Code Editor, Run/Reset, and Clean Results */}
          <div className="lg:col-span-7 space-y-3">
            <Card className="p-3.5 sm:p-4 space-y-3">
              <CodeEditorBox
                id="arena-code-editor"
                value={currentCode}
                rows={9}
                ariaLabel={`${activeQuestion.title} editor`}
                onChange={(next) =>
                  setDrafts((prev) => ({ ...prev, [activeQuestion.id]: next }))
                }
                onRun={() => void handleRunCheck(activeQuestion)}
              />

              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  variant="primary"
                  disabled={running}
                  onClick={() => void handleRunCheck(activeQuestion)}
                  className="flex-1 sm:flex-none"
                >
                  <Play className="h-4 w-4" />
                  {running ? "Running..." : "Run & Check"}
                </Button>
                <Button
                  type="button"
                  onClick={() => {
                    setDrafts((prev) => ({
                      ...prev,
                      [activeQuestion.id]: activeQuestion.starterCode,
                    }));
                    setResultState(null);
                  }}
                >
                  <RotateCcw className="h-4 w-4" />
                  Reset
                </Button>
              </div>
            </Card>

            {/* Results & Test Output */}
            {resultState ? (
              <Card
                variant="accent"
                accentColor={resultState.passed ? "acid" : "coral"}
                className="p-3.5 sm:p-4 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-xs sm:text-sm font-extrabold">
                    <CheckCircle2 className="h-4 w-4 shrink-0" />
                    <span>{resultState.summary}</span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {resultState.durationMs !== undefined && (
                      <span className="font-mono text-[10.5px] font-bold">
                        {resultState.durationMs} ms
                      </span>
                    )}
                    {resultState.passed && (() => {
                      const solveMsg = buildCodingArenaShareText({
                        lang: activeQuestion.lang,
                        challengeTitle: activeQuestion.title,
                        solvedCount: stats.independentSolves + stats.guidedPracticeSolves,
                      });
                      return (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              void navigator.clipboard?.writeText(solveMsg).catch(() => {});
                              setCopiedSolve(true);
                              setTimeout(() => setCopiedSolve(false), 2000);
                            }}
                            className="inline-flex items-center gap-1 rounded border border-[var(--ink)] bg-[var(--surface)] px-2 py-0.5 text-[10.5px] font-extrabold cursor-pointer"
                          >
                            {copiedSolve ? <Check className="h-3 w-3" /> : <Share2 className="h-3 w-3" />}
                            {copiedSolve ? "Copied!" : "Share Solve"}
                          </button>
                          <a
                            href={buildQualifierWhatsAppUrl(solveMsg)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 rounded border border-[var(--ink)] bg-[var(--yellow)] text-[#111] px-2 py-0.5 text-[10.5px] font-extrabold no-underline"
                          >
                            WhatsApp
                          </a>
                          <a
                            href={buildAchievementLinkedInUrl(solveMsg)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 rounded border border-[var(--ink)] bg-[var(--surface)] text-[var(--ink)] px-2 py-0.5 text-[10.5px] font-extrabold no-underline"
                          >
                            LinkedIn
                          </a>
                        </>
                      );
                    })()}
                  </div>
                </div>

                {resultState.caseLogs && resultState.caseLogs.length > 0 ? (
                  <div className="space-y-1.5">
                    {resultState.caseLogs.map((c, idx) => (
                      <div
                        key={idx}
                        className="rounded-[var(--r-sm)] border border-[var(--ink)] bg-[var(--surface)] p-2 font-mono text-[11px] text-[var(--ink)] space-y-0.5 break-all"
                      >
                        <div className="flex items-center justify-between gap-2 font-extrabold">
                          <span>{c.label}</span>
                          <span>{c.passed ? "PASS ✓" : "FAIL ✗"}</span>
                        </div>
                        <div className="text-[var(--ink-2)]">
                          Input: {c.inputSummary}
                        </div>
                        <div>
                          Yours: <strong>{c.actualSummary}</strong> · Expected:{" "}
                          <strong>{c.expectedSummary}</strong>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <ul className="list-disc pl-4 text-xs font-mono space-y-0.5">
                    {resultState.details.map((d, i) => (
                      <li key={i}>{d}</li>
                    ))}
                  </ul>
                )}

                {resultState.sqlCols &&
                  resultState.sqlCols.length > 0 &&
                  resultState.sqlRows && (
                    <div className="overflow-x-auto rounded-[var(--r-sm)] border border-[var(--ink)] bg-[var(--surface)]">
                      <table className="w-full text-left font-mono text-[11px]">
                        <thead className="bg-[var(--paper-2)] border-b border-[var(--ink)]">
                          <tr>
                            {resultState.sqlCols.map((col) => (
                              <th key={col} className="px-2.5 py-1.5 font-extrabold">
                                {col}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {resultState.sqlRows.slice(0, 12).map((row, rIdx) => (
                            <tr
                              key={rIdx}
                              className="border-b border-[var(--line-soft)] last:border-b-0"
                            >
                              {resultState.sqlCols!.map((col) => (
                                <td key={col} className="px-2.5 py-1.5">
                                  {String(row[col] ?? "")}
                                </td>
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}

                {resultState.stdout && (
                  <div className="rounded-[var(--r-sm)] border border-[var(--ink)] bg-[#141413] text-[#E5E7EB] p-2.5 font-mono text-[11px] whitespace-pre-wrap">
                    <div className="flex items-center gap-1.5 text-[10px] uppercase text-[#C8F558] mb-1">
                      <Terminal className="h-3 w-3" />
                      Console Output
                    </div>
                    {resultState.stdout}
                  </div>
                )}
              </Card>
            ) : (
              <Card className="p-3.5 flex items-center gap-2 text-xs text-[var(--ink-2)]">
                <Terminal className="h-4 w-4 shrink-0" />
                <span>
                  Click <strong>Run &amp; Check</strong> to run test cases and check your output.
                </span>
              </Card>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
