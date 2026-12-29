"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { AiSourceBadge, type ClientAiSource } from "../roleloop/AiSourceBadge";
import { HairlineFigure } from "../ui/HairlineFigure";
import { AnimatedEmptyState } from "../ui/AnimatedEmptyState";
import { triggerParticleBurst } from "../ui/ParticleBurst";
import {
  ArrowLeft,
  ArrowRight,
  Award,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Code2,
  Lightbulb,
  Loader2,
  Lock,
  Play,
  RotateCcw,
  Search,
  Share2,
  SlidersHorizontal,
  Sparkles,
  Terminal,
  XCircle,
} from "lucide-react";
import {
  buildAchievementLinkedInUrl,
  buildCodingArenaShareText,
  buildQualifierWhatsAppUrl,
} from "../../domain/gamification";
import { downloadShareableProofCardPng } from "../../domain/proof-card-canvas";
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
  type OaAttemptSummary,
} from "../../domain/company-targeting";
import { buildQuestionDeepGuide } from "../../domain/deep-teaching";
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
import { runJavaInSandbox, runPythonInPyodide } from "../../domain/browser-runner";
import { buildOaJudgeScript, parseOaJudgeOutput, type OaChallenge, type OaJudgeCaseLog } from "../../domain/oa-judge-runtime";
import {
  buildYearPhases,
  getRoadmapTrack,
  inferStudyProfile,
  readLocalStudyProfile,
} from "../../domain/year-roadmaps";
import {
  enqueueWrongAnswers,
  markReviewItemResult,
  splitReviewQueue,
} from "../../domain/spaced-repetition";
import { translateExecutionError } from "../../domain/student-cockpit";
import {
  createFriendDuelCode,
  resolveFriendDuelSession,
  type FriendDuelSession,
} from "../../domain/interactive-labs";
import type { InterviewBankAttempt, SpacedRepetitionItem } from "../../domain/types";
import { CodeEditorBox } from "../roleloop/CodeEditorBox";
import { SKILL_ASSESSMENTS } from "../../domain/skill-assessments";
import { LanguageIconBar, type LangIconId } from "../roleloop/LanguageIconBar";
import { SyntaxCodeBlock } from "../roleloop/SyntaxCodeBlock";
import { MistakeNotebookPanel } from "./MistakeNotebookPanel";
import { SkillAssessmentsView } from "./SkillAssessmentsView";
import {
  CHALLENGES_WALKTHROUGH_STEPS,
  LobbyTourButton,
  LobbyWalkthrough,
  useFirstTimeScreenTour,
} from "../roleloop/LobbyWalkthrough";
import { Button, Card, Label, Mark } from "../roleloop/ui";
import { AppIconTile } from "../roleloop/AppIconTile";
import { MobileBottomSheet } from "../mobile/MobileBottomSheet";

export interface CodingArenaProps {
  questions: InterviewBankQuestion[];
  attempts: Record<string, InterviewBankAttempt>;
  onUpdateAttempts: (next: Record<string, InterviewBankAttempt>) => void;
  proUnlocked: boolean;
  planLoaded?: boolean;
  userScope?: string;
  wrongQueue?: SpacedRepetitionItem[];
  onUpdateWrongQueue?: (next: SpacedRepetitionItem[]) => void;
}

type DifficultyFilter = "Top75" | "Easy" | "Medium" | "Hard" | "Solved" | "Weak";
type LeftTab = "problem" | "explanation";

const LANG_TABS: Array<{ id: InterviewBankLang; label: string }> = [
  { id: "python", label: "Python" },
  { id: "java", label: "Java" },
  { id: "sql", label: "SQL" },
];

export const CHALLENGES_PER_PAGE = 10;

export function paginateQuestions<T>(
  allItems: T[],
  requestedPage: number,
  pageSize = CHALLENGES_PER_PAGE
): {
  items: T[];
  currentPage: number;
  totalPages: number;
  startIndex: number;
  endIndex: number;
} {
  const safeSize = Math.max(1, pageSize);
  const totalPages = Math.max(1, Math.ceil(allItems.length / safeSize));
  const currentPage = Math.min(Math.max(1, Math.floor(requestedPage)), totalPages);
  const startOffset = (currentPage - 1) * safeSize;
  const items = allItems.slice(startOffset, startOffset + safeSize);
  return {
    items,
    currentPage,
    totalPages,
    startIndex: allItems.length === 0 ? 0 : startOffset + 1,
    endIndex: startOffset + items.length,
  };
}

function buildPageNumbers(currentPage: number, totalPages: number): Array<number | "ellipsis"> {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, i) => i + 1);
  }
  const pages: Array<number | "ellipsis"> = [1];
  const left = Math.max(2, currentPage - 1);
  const right = Math.min(totalPages - 1, currentPage + 1);
  if (left > 2) pages.push("ellipsis");
  for (let p = left; p <= right; p += 1) pages.push(p);
  if (right < totalPages - 1) pages.push("ellipsis");
  pages.push(totalPages);
  return pages;
}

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

function difficultyBadgeClass(d: InterviewBankQuestion["difficulty"]): string {
  if (d === "Easy") {
    return "border-[#12804a]/40 bg-[#12804a]/10 text-[#12804a] dark:text-[#6ee7b7]";
  }
  if (d === "Medium") {
    return "border-[var(--line-mid)] bg-[var(--paper-2)] text-[var(--ink-2)]";
  }
  return "border-[#d4291b]/40 bg-[#d4291b]/10 text-[#b91c1c] dark:text-[#fca5a5]";
}

interface ArenaAiTutorReply {
  headline: string;
  analogy: string;
  examples: Array<{ label: string; detail: string }>;
  commonMistake: string;
  complexityTip: string;
  source?: string;
  aiSource?: ClientAiSource;
  personalKeyError?: { code: string; message: string } | null;
}

interface OaFinalReport {
  exam: CompanyOaExam;
  summary: OaAttemptSummary;
  elapsedSeconds: number;
}

export function CodingArena({
  questions,
  attempts,
  onUpdateAttempts,
  proUnlocked,
  planLoaded = true,
  userScope = "anon",
  wrongQueue = [],
  onUpdateWrongQueue,
}: CodingArenaProps) {
  const [lang, setLang] = useState<InterviewBankLang>("python");
  const [arenaMode, setArenaMode] = useState<"problems" | "assessments" | "notebook">("problems");
  const [duelSession, setDuelSession] = useState<FriendDuelSession | null>(null);
  const [duelSecondsLeft, setDuelSecondsLeft] = useState<number>(15 * 60);
  const [copiedDuelLink, setCopiedDuelLink] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const tab = params.get("tab");
    if (tab === "notebook") setArenaMode("notebook");
    else if (tab === "assessments") setArenaMode("assessments");

    const duelParam = params.get("duel");
    if (duelParam) {
      const resolved = resolveFriendDuelSession(duelParam, questions);
      if (resolved && resolved.questions.length > 0) {
        setDuelSession(resolved);
        setDuelSecondsLeft(resolved.durationSeconds);
        setLang(resolved.lang);
        setActiveId(resolved.questions[0]!.id);
      }
      return;
    }

    // Apply URL lang/difficulty overrides first; otherwise follow saved Study Profile
    const langParam = params.get("lang");
    const diffParam = params.get("difficulty");
    if (langParam === "java" || langParam === "python" || langParam === "sql") {
      setLang(langParam);
    }
    if (
      diffParam === "Easy" ||
      diffParam === "Medium" ||
      diffParam === "Hard" ||
      diffParam === "Top75"
    ) {
      setDifficultyFilter(diffParam);
    }
    if (!langParam && !diffParam) {
      const lp = readLocalStudyProfile(userScope);
      if (lp?.studyProgram || lp?.studyYear || lp?.roadmapTrackId) {
        const inferred = inferStudyProfile(lp);
        const rt = getRoadmapTrack(inferred.roadmapTrackId);
        const phase = buildYearPhases(inferred).find((p) => p.year === inferred.studyYear);
        setLang(rt.arenaLang);
        if (phase) setDifficultyFilter(phase.arenaDifficulty);
      }
    }
  }, [questions, userScope]);

  useEffect(() => {
    if (!duelSession || duelSecondsLeft <= 0) return;
    const t = window.setInterval(() => {
      setDuelSecondsLeft((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => window.clearInterval(t);
  }, [duelSession, duelSecondsLeft]);

  function startFriendDuel() {
    const code = createFriendDuelCode(lang);
    const resolved = resolveFriendDuelSession(code, questions);
    if (!resolved || resolved.questions.length === 0) return;
    setDuelSession(resolved);
    setDuelSecondsLeft(resolved.durationSeconds);
    setArenaMode("problems");
    setLang(resolved.lang);
    setActiveId(resolved.questions[0]!.id);
    setLeftTab("problem");
    setResultState(null);
    if (typeof window !== "undefined") {
      const url = `${window.location.origin}/challenges?duel=${encodeURIComponent(resolved.code)}`;
      void navigator.clipboard?.writeText(url).catch(() => {});
      setCopiedDuelLink(true);
      window.setTimeout(() => setCopiedDuelLink(false), 2600);
    }
  }

  const dueMistakeCount = useMemo(
    () => splitReviewQueue(wrongQueue).dueNow.length,
    [wrongQueue]
  );
  const freeIds = useMemo(() => buildFreeChallengeIdSet(questions), [questions]);
  const ladderMap = useMemo(() => buildPlacementLadder75(questions), [questions]);
  const ladderStats = useMemo(
    () => getPlacementLadderStats(questions, attempts),
    [questions, attempts]
  );
  const ladderIdsByLang = useMemo(
    () => new Set(ladderMap[lang].map((e) => e.question.id)),
    [ladderMap, lang]
  );
  const stats = useMemo(
    () => getInterviewBankStats(questions, attempts),
    [questions, attempts]
  );
  const [fetchedSolutions, setFetchedSolutions] = useState<Record<string, string>>({});
  const [solutionLoading, setSolutionLoading] = useState(false);
  const [solutionError, setSolutionError] = useState<string | null>(null);
  const [difficultyFilter, setDifficultyFilter] = useState<DifficultyFilter>("Easy");
  const [companyFilter, setCompanyFilter] = useState<CompanyTargetFilterId>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [leftTab, setLeftTab] = useState<LeftTab>("problem");
  const [mobileSolvePane, setMobileSolvePane] = useState<"both" | "problem" | "code">("both");
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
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
    () => companyFilterCounts(questions.filter((q) => q.lang === lang)),
    [questions, lang]
  );

  // --- Company OA Simulator state (timed exam built from real bank questions) ---
  const [oaExam, setOaExam] = useState<CompanyOaExam | null>(null);
  const [oaSecondsLeft, setOaSecondsLeft] = useState<number | null>(null);
  const [oaIdx, setOaIdx] = useState(0);
  const [oaStrictMode, setOaStrictMode] = useState(true);
  const [oaTabSwitches, setOaTabSwitches] = useState(0);
  const lastOaSwitchAtRef = useRef(0);
  const [oaUpgradeNotice, setOaUpgradeNotice] = useState(false);
  const [oaReport, setOaReport] = useState<OaFinalReport | null>(null);
  const [aiTutorByQ, setAiTutorByQ] = useState<Record<string, ArenaAiTutorReply>>({});
  const [aiTutorLoading, setAiTutorLoading] = useState(false);
  const [showTraceFlow, setShowTraceFlow] = useState(false);
  const [chTourOpen, setChTourOpen, closeChTour] = useFirstTimeScreenTour(
    "challenges",
    planLoaded
  );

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

  useEffect(() => {
    if (!oaExam || !oaStrictMode) return;
    const recordSwitch = () => {
      const now = Date.now();
      if (now - lastOaSwitchAtRef.current < 800) return;
      lastOaSwitchAtRef.current = now;
      setOaTabSwitches((c) => c + 1);
    };
    const onVis = () => {
      if (document.hidden) recordSwitch();
    };
    const onBlur = () => recordSwitch();
    const onPageHide = () => recordSwitch();
    document.addEventListener("visibilitychange", onVis);
    window.addEventListener("blur", onBlur);
    window.addEventListener("pagehide", onPageHide);
    return () => {
      document.removeEventListener("visibilitychange", onVis);
      window.removeEventListener("blur", onBlur);
      window.removeEventListener("pagehide", onPageHide);
    };
  }, [oaExam, oaStrictMode]);

  function startCompanyOa(presetId: string) {
    if (planLoaded && !proUnlocked) {
      setOaUpgradeNotice(true);
      return;
    }
    const exam = buildCompanyOaExam(presetId, questions, lang);
    if (!exam || exam.questions.length === 0) return;
    setOaUpgradeNotice(false);
    setOaReport(null);
    setOaExam(exam);
    setOaSecondsLeft(exam.durationMinutes * 60);
    setOaIdx(0);
    setOaTabSwitches(0);
    lastOaSwitchAtRef.current = 0;
    setLang(exam.questions[0]!.lang);
    setActiveId(exam.questions[0]!.id);
    setLeftTab("problem");
    setResultState(null);
    if (oaStrictMode && typeof document !== "undefined") {
      document.documentElement.requestFullscreen?.().catch(() => {});
    }
  }

  function finishCompanyOa() {
    if (typeof document !== "undefined" && document.fullscreenElement) {
      document.exitFullscreen?.().catch(() => {});
    }
    if (!oaExam) {
      exitCompanyOa();
      return;
    }
    const summary = buildOaAttemptSummary(oaExam.questions, attempts);
    const totalSeconds = oaExam.durationMinutes * 60;
    const elapsedSeconds =
      oaSecondsLeft !== null ? Math.max(0, totalSeconds - oaSecondsLeft) : totalSeconds;
    setOaReport({ exam: oaExam, summary, elapsedSeconds });
    setOaExam(null);
    setOaSecondsLeft(null);
    setOaIdx(0);
    setActiveId(null);
    setResultState(null);
  }

  function exitCompanyOa() {
    if (typeof document !== "undefined" && document.fullscreenElement) {
      document.exitFullscreen?.().catch(() => {});
    }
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
        questions.filter((q) => q.lang === lang),
        companyFilter
      ).sort((a, b) => a.number - b.number),
    [questions, lang, companyFilter]
  );

  const activeWeakIds = useMemo(
    () =>
      new Set(
        wrongQueue
          .filter((item) => item.source === "arena" && !item.resolved)
          .map((item) => item.id)
      ),
    [wrongQueue]
  );

  const difficultyCounts = useMemo(() => {
    const counts = {
      Top75: ladderMap[lang].length,
      Easy: 0,
      Medium: 0,
      Hard: 0,
      Solved: 0,
      Weak: 0,
    };
    for (const q of langQuestions) {
      counts[q.difficulty] += 1;
      if (activeWeakIds.has(q.id)) counts.Weak += 1;
      const att = attempts[q.id];
      const isSolved = Boolean(att?.solvedIndependently && !att.solutionViewed);
      const isPracticed = Boolean(
        isSolved || (att?.solutionViewed && (att?.attemptsRun ?? 0) > 0)
      );
      if (isPracticed) counts.Solved += 1;
    }
    return counts;
  }, [langQuestions, attempts, ladderMap, lang, activeWeakIds]);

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
      if (difficultyFilter === "Weak") return activeWeakIds.has(q.id);
      return q.difficulty === difficultyFilter;
    });
  }, [langQuestions, attempts, difficultyFilter, searchQuery, ladderIdsByLang, activeWeakIds]);

  const pagination = useMemo(
    () => paginateQuestions(filteredQuestions, currentPage, CHALLENGES_PER_PAGE),
    [filteredQuestions, currentPage]
  );
  const visiblePageNumbers = useMemo(
    () => buildPageNumbers(pagination.currentPage, pagination.totalPages),
    [pagination.currentPage, pagination.totalPages]
  );

  const activeQuestion = useMemo(() => {
    if (!activeId) return null;
    return questions.find((q) => q.id === activeId) ?? null;
  }, [questions, activeId]);

  const activeIndexInLang = useMemo(() => {
    if (!activeQuestion) return -1;
    return langQuestions.findIndex((q) => q.id === activeQuestion.id);
  }, [activeQuestion, langQuestions]);

  const deepGuide = useMemo(
    () => (activeQuestion ? buildQuestionDeepGuide(activeQuestion) : null),
    [activeQuestion]
  );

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

  async function loadServerSolution(questionId: string) {
    if (fetchedSolutions[questionId] || solutionLoading) return;
    setSolutionLoading(true);
    setSolutionError(null);
    try {
      const res = await fetch("/api/challenges/solution", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ questionId }),
      });
      const json = (await res.json()) as {
        ok?: boolean;
        referenceSolution?: string;
        error?: string;
      };
      if (res.ok && json.ok && typeof json.referenceSolution === "string") {
        setFetchedSolutions((prev) => ({
          ...prev,
          [questionId]: json.referenceSolution!,
        }));
        saveAttemptPatch(questionId, { solutionViewed: true });
      } else {
        setSolutionError(json.error ?? "Unlock Hint 1 & Hint 2 first.");
      }
    } catch {
      setSolutionError("Network error while loading verified solution.");
    } finally {
      setSolutionLoading(false);
    }
  }

  function recordArenaSpacedRepetition(q: InterviewBankQuestion, passed: boolean) {
    if (!onUpdateWrongQueue) return;
    if (passed) {
      onUpdateWrongQueue(markReviewItemResult(wrongQueue, q.id, true));
    } else {
      onUpdateWrongQueue(
        enqueueWrongAnswers(wrongQueue, [
          {
            id: q.id,
            source: "arena",
            title: q.title,
            topic: q.companyPattern,
            lang: q.lang,
          },
        ])
      );
    }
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
          recordArenaSpacedRepetition(q, parsed.allPassed);
          if (parsed.allPassed) {
            const anchor =
              document.activeElement instanceof HTMLElement
                ? document.activeElement
                : document.getElementById("arena-code-editor");
            triggerParticleBurst(anchor, { count: 12 });
          }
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
          recordArenaSpacedRepetition(q, false);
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
        recordArenaSpacedRepetition(q, sqlRes.passed);
        return;
      }

      const javaRes = evaluateJavaInterviewAttempt(q, currentCode);
      let javaStdout: string | undefined;
      if (/\bmain\s*\(|\bSystem\.out\.print/.test(currentCode)) {
        const sandboxRes = await runJavaInSandbox(currentCode);
        if (sandboxRes.output) javaStdout = sandboxRes.output;
      }
      const durationMs = Math.max(1, Math.round(performance.now() - t0));
      setResultState({
        passed: javaRes.passed,
        summary: javaRes.summary,
        details: javaRes.details,
        durationMs,
        stdout: javaStdout,
      });
      saveAttemptPatch(q.id, {
        attemptsRun: nextRunCount,
        lastCode: currentCode,
        solvedIndependently:
          (attempt?.solvedIndependently ?? false) ||
          (javaRes.passed && !(attempt?.solutionViewed ?? false)),
      });
      recordArenaSpacedRepetition(q, javaRes.passed);
    } finally {
      setRunning(false);
    }
  }

  async function requestAiTutor(
    q: InterviewBankQuestion,
    mode: "explain_simple" | "debug_code" | "review_code",
    userCode?: string,
    errorOutput?: string
  ) {
    const deep = buildQuestionDeepGuide(q);
    setAiTutorLoading(true);
    try {
      const res = await fetch("/api/ai-tutor", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode,
          topicId: q.id,
          title: q.title,
          lang: q.lang,
          prompt: `${q.prompt} (${q.companyPattern})`,
          userCode,
          errorOutput,
          fallbackAnalogy: deep.everydayAnalogy,
          fallbackExamples: deep.workedExamples.map((e) => ({
            label: e.label,
            detail: `${e.input} -> ${e.output}. ${e.why}`,
          })),
          fallbackMistake: deep.workedExamples[deep.workedExamples.length - 1]?.why,
        }),
      });
      if (res.ok) {
        const data = (await res.json()) as {
          source?: string;
          aiSource?: ClientAiSource;
          personalKeyError?: { code: string; message: string };
          reply?: ArenaAiTutorReply;
        };
        if (data.reply) {
          setAiTutorByQ((prev) => ({
            ...prev,
            [q.id]: {
              ...data.reply!,
              source: data.source,
              aiSource: data.aiSource ?? (data.source === "groq" ? "cloud_pool" : "builtin"),
              personalKeyError: data.personalKeyError ?? null,
            },
          }));
          return;
        }
      }
    } catch {
      // fallback below
    } finally {
      setAiTutorLoading(false);
    }
    setAiTutorByQ((prev) => ({
      ...prev,
      [q.id]: {
        headline: `${q.title} — Clear Breakdown`,
        analogy: deep.everydayAnalogy,
        examples: deep.workedExamples.map((e) => ({
          label: e.label,
          detail: `${e.input} -> ${e.output} (${e.why})`,
        })),
        commonMistake: deep.workedExamples[deep.workedExamples.length - 1]?.why ?? q.hint1,
        complexityTip: `Target Speed: ${deep.expectedTime} · Target Memory: ${deep.expectedSpace}`,
        source: "builtin",
      },
    }));
  }

  // ---------------------------------------------------------------------------
  // VIEW 1: CHALLENGE BROWSER (120 per language, clean zero-clutter list)
  // ---------------------------------------------------------------------------
  if (!activeQuestion) {
    const langStats = stats.byLang[lang];
    return (
    <div className="space-y-4 pb-16 lg:pb-4">
      <Card className="p-3.5 sm:p-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <Mark color="surface">Coding Arena &amp; Assessments</Mark>
              <span className="inline-flex items-center rounded-full border border-[#12804a]/40 bg-[#12804a]/10 px-2.5 py-0.5 font-mono text-[10.5px] font-extrabold text-[#12804a] dark:text-[#6ee7b7]">
                {stats.independentSolves + stats.guidedPracticeSolves} / {stats.totalQuestions} Solved
              </span>
            </div>
            <h1 className="headline text-lg sm:text-xl flex items-center gap-2">
              <AppIconTile name="coding_arena" size={32} />
              {arenaMode === "assessments"
                ? "Skill Assessments"
                : arenaMode === "notebook"
                  ? "Mistake Notebook & 5-Min Flashcards"
                  : "All Problems & Skill Assessments"}
            </h1>
          </div>
          <div className="flex flex-wrap items-center gap-2 min-w-0 max-w-full">
            <div
              role="tablist"
              aria-label="Coding Arena view mode"
              className="inline-flex flex-nowrap w-full sm:w-auto overflow-x-auto no-scrollbar items-center gap-1 rounded-[10px] border border-[var(--line-mid)] bg-[var(--paper-2)] p-1"
            >
              <button
                type="button"
                role="tab"
                aria-selected={arenaMode === "problems"}
                onClick={() => setArenaMode("problems")}
                className={`min-h-[40px] sm:min-h-0 sm:h-8 px-3 rounded-[7px] text-xs font-extrabold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  arenaMode === "problems"
                    ? "bg-[var(--accent)] text-white"
                    : "text-[var(--ink-2)] hover:text-[var(--ink)]"
                }`}
              >
                All Problems
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={arenaMode === "assessments"}
                onClick={() => setArenaMode("assessments")}
                className={`min-h-[40px] sm:min-h-0 sm:h-8 px-3 rounded-[7px] text-xs font-extrabold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  arenaMode === "assessments"
                    ? "bg-[var(--accent)] text-white"
                    : "text-[var(--ink-2)] hover:text-[var(--ink)]"
                }`}
              >
                Skill Assessments ({SKILL_ASSESSMENTS.length})
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={arenaMode === "notebook"}
                onClick={() => setArenaMode("notebook")}
                className={`inline-flex items-center gap-1.5 min-h-[40px] sm:min-h-0 sm:h-8 px-3 rounded-[7px] text-xs font-extrabold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  arenaMode === "notebook"
                    ? "bg-[var(--accent)] text-white"
                    : "text-[var(--ink-2)] hover:text-[var(--ink)]"
                }`}
              >
                <span>Mistake Notebook</span>
                {dueMistakeCount > 0 && (
                  <span className="rounded-full bg-amber-500 text-[#111] px-1.5 py-0.2 font-mono text-[10px] font-black tabular-nums">
                    {dueMistakeCount}
                  </span>
                )}
              </button>
            </div>
            <button
              type="button"
              onClick={startFriendDuel}
              className="inline-flex items-center gap-1.5 min-h-[40px] sm:min-h-0 sm:h-8 px-3 rounded-[9px] border border-[#4F46E5]/40 bg-[#4F46E5]/10 hover:bg-[#4F46E5]/20 text-xs font-extrabold text-[#4F46E5] dark:text-[#A5B4FC] cursor-pointer transition-colors"
              title="Generate a shared 15-min 2-question duel link to challenge a friend"
            >
              <Share2 className="h-3.5 w-3.5 shrink-0" />
              <span>{copiedDuelLink ? "Duel Link Copied!" : "1v1 Friend Duel"}</span>
            </button>
            <LobbyTourButton
              onClick={() => setChTourOpen(true)}
              ariaLabel="Start Coding Arena Walkthrough"
            />
            {planLoaded && !proUnlocked && (
              <Link href="/pricing?upgrade=pro" className="btn btn-primary press shrink-0 !h-9 text-xs">
                <Sparkles className="h-3.5 w-3.5" />
                Unlock All · ₹199/mo
              </Link>
            )}
          </div>
        </div>
      </Card>

      {arenaMode === "notebook" ? (
        <MistakeNotebookPanel
          userScope={userScope}
          wrongQueue={wrongQueue}
          onUpdateWrongQueue={onUpdateWrongQueue}
          questions={questions}
          onOpenChallenge={(q) => {
            setArenaMode("problems");
            openChallenge(q);
          }}
        />
      ) : arenaMode === "assessments" ? (
        <SkillAssessmentsView
          solvedCountByLang={{
            python: stats.byLang.python.independent + stats.byLang.python.guided,
            java: stats.byLang.java.independent + stats.byLang.java.guided,
            sql: stats.byLang.sql.independent + stats.byLang.sql.guided,
          }}
          onStartAssessment={(spec) => {
            setLang(spec.targetLang);
            setDifficultyFilter(spec.targetDifficulty);
            setSearchQuery(spec.targetSearchKeyword ?? "");
            setCurrentPage(1);
            setArenaMode("problems");
          }}
        />
      ) : (
        <>
      {/* Sticky Interactive Controls: Language Icons + Search + Pattern Dropdown + Difficulty Progression */}
      <Card
        data-tour="ch-sticky-controls"
        className="md:sticky md:top-[calc(var(--header-height)+env(safe-area-inset-top,0px))] z-30 p-3 sm:p-4 space-y-2.5 bg-[var(--surface)]/95 backdrop-blur-sm !border-[var(--line-soft)] !shadow-none"
      >
        <div
          data-tour="ch-filters"
          className="flex flex-col md:flex-row md:items-center gap-2.5"
        >
          <div data-tour="ch-langs" className="shrink-0">
            <LanguageIconBar
              ariaLabel="Select coding language"
              activeId={lang}
              onSelect={(nextLang: LangIconId) => {
                if (nextLang === "python" || nextLang === "java" || nextLang === "sql") {
                  setLang(nextLang);
                  setDifficultyFilter("Easy");
                  setCurrentPage(1);
                }
              }}
              options={LANG_TABS.map((t) => {
                const s = stats.byLang[t.id];
                return {
                  id: t.id,
                  label: `${t.label} (${s.independent + s.guided}/${s.total})`,
                  shortLabel: t.label,
                  countLabel: `${s.independent + s.guided}/${s.total}`,
                };
              })}
            />
          </div>

          <div className="flex items-center gap-2 flex-1 min-w-0">
            <div className="relative flex-1 min-w-0">
              <Search className="h-3.5 w-3.5 text-[var(--ink-3)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                enterKeyHint="search"
                autoComplete="off"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setCurrentPage(1);
                }}
                aria-label="Search challenges"
                placeholder={`Search ${lang.toUpperCase()} problems or topic...`}
                className="rl-input min-h-[44px] sm:min-h-0 sm:h-9 !pl-8 !py-1.5 text-base sm:text-xs w-full"
              />
            </div>

            {(() => {
              const popularPatterns =
                lang === "sql"
                  ? ["JOIN", "GROUP BY", "Window", "CTE", "Index", "Subquery", "Aggregate", "RANK"]
                  : ["Hash Map", "Stack", "Binary Search", "Two Pointer", "Sliding Window", "Tree", "Graph", "DP"];
              const activePattern = popularPatterns.find(
                (t) => searchQuery.toLowerCase() === t.toLowerCase()
              );
              const activeFilterCount =
                (difficultyFilter !== "Easy" ? 1 : 0) + (activePattern ? 1 : 0);
              const activeLabel =
                difficultyFilter === "Top75" ? "Must-Do" : difficultyFilter;
              return (
                <>
                  <button
                    type="button"
                    aria-haspopup="dialog"
                    aria-expanded={mobileFiltersOpen}
                    aria-label={`Open filters${activeFilterCount > 0 ? ` (${activeFilterCount} active)` : ""}`}
                    onClick={() => setMobileFiltersOpen(true)}
                    className={`lg:hidden shrink-0 min-h-[44px] px-3 rounded-[var(--r-sm)] border inline-flex items-center gap-1.5 text-xs font-extrabold cursor-pointer active:scale-[0.97] transition-[background-color,border-color,color,transform] ${
                      activeFilterCount > 0
                        ? "border-[#4F46E5] bg-[#4F46E5]/10 text-[#4F46E5] dark:text-[#A5B4FC]"
                        : "border-[var(--line-mid)] bg-[var(--paper-2)] text-[var(--ink)] hover:border-[var(--accent)]"
                    }`}
                  >
                    <SlidersHorizontal className="h-3.5 w-3.5 shrink-0" />
                    <span>Filters</span>
                    {activeFilterCount > 0 && (
                      <span className="inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-[#4F46E5] px-1 font-mono text-[10px] font-black text-white tabular-nums">
                        {activeFilterCount}
                      </span>
                    )}
                  </button>

                  <MobileBottomSheet
                    open={mobileFiltersOpen}
                    onClose={() => setMobileFiltersOpen(false)}
                    title="Filters & Patterns"
                    subtitle={`${lang.toUpperCase()} · ${activeLabel}${activePattern ? ` · ${activePattern}` : ""}`}
                  >
                    <div className="space-y-5 pb-2">
                      <div className="space-y-2">
                        <p className="font-mono text-[10.5px] font-extrabold uppercase tracking-wider text-[var(--ink-3)]">
                          Difficulty &amp; Lists
                        </p>
                        <div
                          role="tablist"
                          aria-label="Mobile difficulty filter"
                          className="grid grid-cols-2 gap-2"
                        >
                          {(["Top75", "Easy", "Medium", "Hard", "Solved", "Weak"] as DifficultyFilter[]).map(
                            (diff) => {
                              const selected = !searchQuery.trim() && difficultyFilter === diff;
                              const count = difficultyCounts[diff];
                              return (
                                <button
                                  key={diff}
                                  type="button"
                                  role="tab"
                                  aria-selected={selected}
                                  onClick={() => {
                                    setSearchQuery("");
                                    setDifficultyFilter(diff);
                                    setCurrentPage(1);
                                  }}
                                  className={`min-h-[44px] px-3 rounded-xl border text-xs font-extrabold cursor-pointer flex items-center justify-between gap-2 active:scale-[0.98] transition-[background-color,border-color,color,transform] ${
                                    selected
                                      ? "border-[var(--accent)] bg-[var(--accent)] text-white"
                                      : "border-[var(--line-mid)] bg-[var(--paper-2)] text-[var(--ink)] hover:border-[var(--accent)]/50"
                                  }`}
                                >
                                  <span className="truncate">
                                    {diff === "Solved"
                                      ? "Solved ✓"
                                      : diff === "Top75"
                                        ? "Must-Do 75"
                                        : diff === "Weak"
                                          ? "Weak Spots"
                                          : diff}
                                  </span>
                                  <span className="font-mono text-[11px] tabular-nums opacity-85">
                                    {count}
                                  </span>
                                </button>
                              );
                            }
                          )}
                        </div>
                      </div>

                      <div className="space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <p className="font-mono text-[10.5px] font-extrabold uppercase tracking-wider text-[var(--ink-3)]">
                            Popular Patterns
                          </p>
                          {activePattern && (
                            <button
                              type="button"
                              onClick={() => {
                                setSearchQuery("");
                                setCurrentPage(1);
                              }}
                              className="text-[11px] font-bold text-[#4F46E5] dark:text-[#A5B4FC] cursor-pointer"
                            >
                              Clear pattern
                            </button>
                          )}
                        </div>
                        <div aria-label="Popular patterns" className="flex flex-wrap gap-2">
                          {popularPatterns.map((topic) => {
                            const active = searchQuery.toLowerCase() === topic.toLowerCase();
                            return (
                              <button
                                key={topic}
                                type="button"
                                onClick={() => {
                                  setSearchQuery(active ? "" : topic);
                                  setCurrentPage(1);
                                }}
                                className={`min-h-[44px] rounded-xl border px-3.5 text-xs font-bold active:scale-[0.98] transition-[background-color,border-color,color,transform] cursor-pointer ${
                                  active
                                    ? "border-[#4F46E5] bg-[#4F46E5] text-white"
                                    : "border-[var(--line-mid)] bg-[var(--paper-2)] text-[var(--ink-2)] hover:border-[#4F46E5]/40 hover:text-[var(--ink)]"
                                }`}
                              >
                                {topic}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div className="flex items-center gap-2 pt-2 border-t border-[var(--line-soft)]">
                        {activeFilterCount > 0 && (
                          <button
                            type="button"
                            onClick={() => {
                              setDifficultyFilter("Easy");
                              setSearchQuery("");
                              setCurrentPage(1);
                            }}
                            className="min-h-[44px] px-4 rounded-xl border border-[var(--line-mid)] bg-[var(--paper-2)] text-xs font-extrabold text-[var(--ink)] active:scale-[0.98] transition-transform cursor-pointer"
                          >
                            Reset
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setMobileFiltersOpen(false)}
                          className="flex-1 min-h-[44px] px-4 rounded-xl bg-[var(--accent)] text-white text-xs font-extrabold active:scale-[0.98] transition-transform cursor-pointer"
                        >
                          Show {filteredQuestions.length} Problems
                        </button>
                      </div>
                    </div>
                  </MobileBottomSheet>
                </>
              );
            })()}
          </div>
        </div>
      </Card>

        {oaReport && (
          <Card className="p-4 sm:p-5 space-y-3 border-2 border-[var(--ink)]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="space-y-0.5 min-w-0">
                <span className="font-mono text-[10px] font-black uppercase text-[var(--ink-3)]">
                  OA Assessment Report · {oaReport.exam.lang.toUpperCase()}
                </span>
                <h2 className="headline text-base sm:text-lg text-[var(--ink)] flex items-center gap-2">
                  <Award className="h-4 w-4 text-[var(--accent)] shrink-0" />
                  {oaReport.exam.spec.title}
                </h2>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <span
                  className={`inline-flex items-center gap-1 rounded border px-2.5 py-1 font-mono text-xs font-black ${
                    oaReport.summary.readyForNextRound
                      ? "border-[#12804a]/40 bg-[#12804a]/10 text-[#12804a] dark:text-[#6ee7b7]"
                      : "border-[#d4291b]/40 bg-[#d4291b]/10 text-[#b91c1c] dark:text-[#fca5a5]"
                  }`}
                >
                  {oaReport.summary.readyForNextRound
                    ? `CLEARED · ${oaReport.summary.passed}/${oaReport.summary.total}`
                    : `NEEDS PRACTICE · ${oaReport.summary.passed}/${oaReport.summary.total}`}
                </span>
                <span className="font-mono text-[11px] font-bold text-[var(--ink-2)]">
                  Time: {formatOaCountdown(oaReport.elapsedSeconds)}
                </span>
                <Button type="button" size="sm" onClick={() => setOaReport(null)}>
                  Dismiss
                </Button>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
              {oaReport.exam.questions.map((oq, idx) => {
                const oqAtt = attempts[oq.id];
                const solved = Boolean(oqAtt?.solvedIndependently && !oqAtt?.solutionViewed);
                return (
                  <button
                    key={oq.id}
                    type="button"
                    onClick={() => {
                      setOaReport(null);
                      openChallenge(oq);
                    }}
                    className="text-left rounded-[var(--r-sm)] border border-[var(--line-mid)] bg-[var(--paper-2)] hover:border-[var(--accent)] p-2.5 space-y-1 cursor-pointer min-w-0"
                  >
                    <div className="flex items-center justify-between gap-1 font-mono text-[10px] font-bold">
                      <span>Q{idx + 1} · {oq.difficulty}</span>
                      <span className={solved ? "text-[#12804a] dark:text-[#6ee7b7]" : "text-[var(--ink-3)]"}>
                        {solved ? "Passed ✓" : "Review →"}
                      </span>
                    </div>
                    <p className="text-xs font-extrabold text-[var(--ink)] truncate">{oq.title}</p>
                  </button>
                );
              })}
            </div>
          </Card>
        )}

        {/* Clean Screenshot-1 Style: Left Curated Lists Sidebar + Spacious Minimal Problem Table */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          {/* Desktop Left Rail: Sticky Curated Lists + Progress + Quick Topic Chips */}
          <aside className="hidden lg:flex lg:flex-col lg:col-span-3 lg:sticky lg:top-[156px] gap-3">
            <div className="rounded-2xl border border-[var(--line-mid)] bg-[var(--surface)] p-3.5 shadow-[var(--sh-sm)] space-y-2">
              <p className="px-2 font-mono text-[10.5px] font-extrabold uppercase tracking-wider text-[var(--ink-3)]">
                Curated Lists
              </p>
              <div role="tablist" aria-label="Problem lists" className="space-y-0.5">
                {(
                  [
                    { id: "Top75", label: "Must-Do 75" },
                    { id: "Easy", label: "Easy" },
                    { id: "Medium", label: "Medium" },
                    { id: "Hard", label: "Hard" },
                    { id: "Solved", label: "Solved ✓" },
                    { id: "Weak", label: "Weak Spots" },
                  ] as Array<{ id: DifficultyFilter; label: string }>
                ).map((item) => {
                  const selected = !searchQuery.trim() && difficultyFilter === item.id;
                  const count = difficultyCounts[item.id];
                  return (
                    <button
                      key={item.id}
                      type="button"
                      role="tab"
                      aria-selected={selected}
                      aria-label={`${item.label} (${count})`}
                      onClick={() => {
                        setSearchQuery("");
                        setDifficultyFilter(item.id);
                        setCurrentPage(1);
                      }}
                      className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                        selected
                          ? "bg-[#4F46E5]/12 text-[#4F46E5] dark:text-[#A5B4FC] font-extrabold"
                          : "text-[var(--ink-2)] hover:bg-[var(--paper-2)] hover:text-[var(--ink)]"
                      }`}
                    >
                      <span className="truncate">{item.label}</span>
                      <span className="font-mono text-[11px] tabular-nums opacity-80">{count}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Track Progress Card */}
            <div className="rounded-2xl border border-[var(--line-mid)] bg-[var(--surface)] p-3.5 shadow-[var(--sh-sm)] space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <p className="font-mono text-[10.5px] font-extrabold uppercase tracking-wider text-[var(--ink-3)]">
                  {lang.toUpperCase()} Progress
                </p>
                <span className="font-mono text-xs font-extrabold text-[#4F46E5] dark:text-[#A5B4FC] tabular-nums">
                  {difficultyCounts.Solved}/120
                </span>
              </div>
              <div className="h-2 w-full rounded-full bg-[var(--paper-2)] overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#4F46E5] to-[#6366F1] transition-[width] duration-300"
                  style={{ width: `${Math.max(2, Math.round((difficultyCounts.Solved / 120) * 100))}%` }}
                />
              </div>
              <div className="grid grid-cols-3 gap-1.5 text-center pt-0.5">
                <div className="rounded-lg bg-emerald-500/10 border border-emerald-500/20 py-1.5">
                  <p className="font-mono text-[10px] font-bold text-emerald-700 dark:text-emerald-300">Easy</p>
                  <p className="font-mono text-xs font-extrabold text-[var(--ink)] tabular-nums">{difficultyCounts.Easy}</p>
                </div>
                <div className="rounded-lg bg-amber-500/10 border border-amber-500/20 py-1.5">
                  <p className="font-mono text-[10px] font-bold text-amber-700 dark:text-amber-300">Med</p>
                  <p className="font-mono text-xs font-extrabold text-[var(--ink)] tabular-nums">{difficultyCounts.Medium}</p>
                </div>
                <div className="rounded-lg bg-rose-500/10 border border-rose-500/20 py-1.5">
                  <p className="font-mono text-[10px] font-bold text-rose-700 dark:text-rose-300">Hard</p>
                  <p className="font-mono text-xs font-extrabold text-[var(--ink)] tabular-nums">{difficultyCounts.Hard}</p>
                </div>
              </div>
            </div>

            {/* Quick Topic Filter Chips */}
            <div className="rounded-2xl border border-[var(--line-mid)] bg-[var(--surface)] p-3.5 shadow-[var(--sh-sm)] space-y-2">
              <div className="flex items-center justify-between gap-2">
                <p className="font-mono text-[10.5px] font-extrabold uppercase tracking-wider text-[var(--ink-3)]">
                  Popular Patterns
                </p>
                {searchQuery.trim() && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery("");
                      setCurrentPage(1);
                    }}
                    className="text-[10.5px] font-bold text-[#4F46E5] hover:underline cursor-pointer"
                  >
                    Clear
                  </button>
                )}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {(lang === "sql"
                  ? ["JOIN", "GROUP BY", "Window", "CTE", "Index", "Subquery", "Aggregate", "RANK"]
                  : ["Hash Map", "Stack", "Binary Search", "Two Pointer", "Sliding Window", "Tree", "Graph", "DP"]
                ).map((topic) => {
                  const active = searchQuery.toLowerCase() === topic.toLowerCase();
                  return (
                    <button
                      key={topic}
                      type="button"
                      onClick={() => {
                        setSearchQuery(active ? "" : topic);
                        setCurrentPage(1);
                      }}
                      className={`rounded-lg border px-2 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
                        active
                          ? "border-[#4F46E5] bg-[#4F46E5] text-white"
                          : "border-[var(--line-soft)] bg-[var(--paper-2)] text-[var(--ink-2)] hover:border-[#4F46E5]/40 hover:text-[var(--ink)]"
                      }`}
                    >
                      {topic}
                    </button>
                  );
                })}
              </div>
            </div>
          </aside>

          {/* Right Clean Problem Table */}
          <div className="lg:col-span-9 min-w-0 space-y-3">
            {filteredQuestions.length === 0 ? (
              <Card className="p-6 bg-[var(--surface)]">
                <AnimatedEmptyState
                  icon={
                    <HairlineFigure
                      name="loupe"
                      size="sm"
                      label="No matching coding challenges"
                    />
                  }
                  title={
                    difficultyFilter === "Solved"
                      ? "No solved challenges in this language yet — start with Easy Step #1!"
                      : "No challenges match your search yet."
                  }
                  action={
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => {
                        setSearchQuery("");
                        setDifficultyFilter("Easy");
                        setCurrentPage(1);
                      }}
                    >
                      Back to Easy Step
                    </Button>
                  }
                />
              </Card>
            ) : (
              <>
              <div
                data-tour="ch-list"
                className="rounded-[12px] border border-[var(--line-mid)] bg-[var(--surface)] overflow-hidden divide-y divide-[var(--line-soft)]"
              >
                {pagination.items.map((q, idx) => {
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
                      className={`w-full text-left px-3.5 sm:px-4 py-3 flex items-center justify-between gap-3 transition-colors cursor-pointer hover:bg-[var(--paper-2)] ${
                        idx % 2 === 1 ? "bg-[var(--paper-2)]/40" : "bg-[var(--surface)]"
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span
                          aria-hidden="true"
                          className={`h-2.5 w-2.5 rounded-full shrink-0 ${
                            isSolved ? "bg-[#12804a]" : "bg-[var(--line-mid)]"
                          }`}
                        />
                        <span className="font-mono text-[11px] font-bold text-[var(--ink-3)] w-6 shrink-0 tabular-nums">
                          {q.number}
                        </span>
                        <div className="min-w-0">
                          <p className="text-xs sm:text-[13.5px] font-bold text-[var(--ink)] truncate">
                            {q.title}
                          </p>
                          <p className="text-[10.5px] text-[var(--ink-3)] truncate">
                            {difficultyFilter === "Top75" ? `${inferLadderPattern(q)} · ` : ""}
                            {q.companyPattern}
                          </p>
                        </div>
                      </div>
                      <div className="shrink-0 flex items-center gap-2">
                        <span
                          className={`inline-flex items-center rounded-full border px-2 py-0.5 font-mono text-[10px] font-bold ${difficultyBadgeClass(q.difficulty)}`}
                        >
                          {q.difficulty}
                        </span>
                        {isSolved ? (
                          <span className="hidden sm:inline-flex items-center text-[11px] font-bold text-[#12804a] dark:text-[#6ee7b7]">
                            Solved ✓
                          </span>
                        ) : isLocked ? (
                          <span className="inline-flex items-center gap-1 rounded-full border border-[var(--line-mid)] bg-[var(--paper-2)] px-2 py-0.5 font-mono text-[10px] font-bold text-[var(--ink-2)]">
                            <Lock className="h-3 w-3" />
                            Pro
                          </span>
                        ) : (
                          <ArrowRight className="h-3.5 w-3.5 text-[var(--ink-3)]" />
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>

              <nav
                aria-label="Coding problems pagination"
                className="flex flex-col xl:flex-row xl:items-center justify-between gap-2 rounded-[12px] border border-[var(--line-mid)] bg-[var(--surface)] px-3.5 py-2.5 lg:pr-36 text-xs"
              >
                <span className="font-mono text-[11px] font-bold text-[var(--ink-2)]">
                  Showing {pagination.startIndex}–{pagination.endIndex} of {filteredQuestions.length} · Page {pagination.currentPage} of {pagination.totalPages}
                </span>
                <div className="flex flex-wrap items-center gap-1">
                  <Button
                    type="button"
                    size="sm"
                    disabled={pagination.currentPage <= 1}
                    onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                    className="min-h-[40px] sm:min-h-0 sm:!h-8 !px-2.5 text-xs"
                  >
                    Prev
                  </Button>
                  {visiblePageNumbers.map((pageItem, pIdx) =>
                    pageItem === "ellipsis" ? (
                      <span
                        key={`ellipsis-${pIdx}`}
                        className="px-1.5 font-mono text-xs text-[var(--ink-3)]"
                      >
                        …
                      </span>
                    ) : (
                      <button
                        key={pageItem}
                        type="button"
                        aria-current={pageItem === pagination.currentPage ? "page" : undefined}
                        onClick={() => setCurrentPage(pageItem)}
                        className={`min-h-[40px] min-w-[40px] sm:min-h-0 sm:min-w-[32px] sm:h-8 px-2 rounded-[var(--r-sm)] border font-mono text-xs font-extrabold transition-colors cursor-pointer ${
                          pageItem === pagination.currentPage
                            ? "border-[var(--ink)] bg-[var(--accent)] text-white"
                            : "border-[var(--line-mid)] bg-[var(--paper-2)] text-[var(--ink)] hover:border-[var(--ink)]"
                        }`}
                      >
                        {pageItem}
                      </button>
                    )
                  )}
                  <Button
                    type="button"
                    size="sm"
                    disabled={pagination.currentPage >= pagination.totalPages}
                    onClick={() =>
                      setCurrentPage((p) => Math.min(pagination.totalPages, p + 1))
                    }
                    className="min-h-[40px] sm:min-h-0 sm:!h-8 !px-2.5 text-xs"
                  >
                    Next
                  </Button>
                </div>
              </nav>
              </>
            )}
          </div>
        </div>
        </>
      )}
        <LobbyWalkthrough
          open={chTourOpen}
          steps={CHALLENGES_WALKTHROUGH_STEPS}
          dialogLabel="Coding Arena Walkthrough"
          onClose={() => closeChTour()}
        />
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

  const aiTutorReply = aiTutorByQ[activeQuestion.id];

  const prevQuestion =
    activeIndexInLang > 0 ? langQuestions[activeIndexInLang - 1] : null;
  const nextQuestion =
    activeIndexInLang >= 0 && activeIndexInLang < langQuestions.length - 1
      ? langQuestions[activeIndexInLang + 1]
      : null;

  return (
    <div className="space-y-4 pb-16 lg:pb-4">
      {duelSession && (
        <div
          role="status"
          aria-live="polite"
          className="rounded-xl border-2 border-[#4F46E5] bg-[#4F46E5]/[0.08] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2"
        >
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            <span className="rounded-full bg-[#4F46E5] text-white px-2.5 py-0.5 font-mono text-[10px] font-black uppercase">
              1v1 Duel · {duelSession.code}
            </span>
            <span className="font-mono text-xs font-black text-[var(--ink)] tabular-nums">
              {formatOaCountdown(duelSecondsLeft)}
            </span>
            <div className="inline-flex items-center gap-1">
              {duelSession.questions.map((dq, idx) => {
                const solved = Boolean(attempts[dq.id]?.solvedIndependently);
                return (
                  <button
                    key={dq.id}
                    type="button"
                    onClick={() => openChallenge(dq)}
                    className={`min-h-[36px] sm:min-h-0 rounded-lg border px-2.5 py-0.5 text-[11px] font-extrabold cursor-pointer ${
                      activeQuestion.id === dq.id
                        ? "border-[#4F46E5] bg-[#4F46E5] text-white"
                        : "border-[var(--line-mid)] bg-[var(--surface)] text-[var(--ink)]"
                    }`}
                  >
                    Q{idx + 1} {solved ? "✓" : ""}
                  </button>
                );
              })}
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                if (typeof window === "undefined") return;
                const url = `${window.location.origin}/challenges?duel=${encodeURIComponent(duelSession.code)}`;
                void navigator.clipboard?.writeText(url).catch(() => {});
                setCopiedDuelLink(true);
                window.setTimeout(() => setCopiedDuelLink(false), 2200);
              }}
              className="inline-flex items-center gap-1 rounded-lg border border-[var(--line-mid)] bg-[var(--surface)] px-2.5 min-h-[40px] sm:min-h-0 sm:h-8 text-[11px] font-extrabold text-[var(--ink)] cursor-pointer"
            >
              {copiedDuelLink ? <Check className="h-3 w-3 text-emerald-600" /> : <Share2 className="h-3 w-3" />}
              {copiedDuelLink ? "Link Copied!" : "Copy Invite Link"}
            </button>
            <button
              type="button"
              onClick={() => {
                setDuelSession(null);
                setActiveId(null);
              }}
              className="rounded-lg border border-[var(--line-mid)] bg-[var(--surface)] px-2.5 min-h-[40px] sm:min-h-0 sm:h-8 text-[11px] font-bold text-[var(--ink-2)] hover:text-[var(--ink)] cursor-pointer"
            >
              Exit Duel
            </button>
          </div>
        </div>
      )}
      {oaExam && oaSecondsLeft !== null ? (
        <div
          className={`rounded-[var(--r-sm)] border-2 px-3.5 py-2.5 space-y-2 ${
            oaSecondsLeft === 0
              ? "border-[#b45309] bg-[#fef3c7]/50 dark:bg-[#78350f]/25"
              : isOaTimeCritical(oaSecondsLeft)
                ? "border-[#d4291b] bg-[#d4291b]/10"
                : "border-[var(--ink)] bg-[var(--surface)]"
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
                    ? `Time's Up! Score: ${oaSummary.passed}/${oaSummary.total}`
                    : `Passed ${oaSummary.passed}/${oaSummary.total}`}
                </span>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-1.5 shrink-0">
              {oaStrictMode && (
                <span
                  className={`font-mono text-[10px] font-extrabold px-2 py-0.5 rounded border ${
                    oaTabSwitches > 0
                      ? "border-[#d4291b] bg-[#d4291b]/15 text-[#b91c1c] dark:text-[#fca5a5]"
                      : "border-[#12804a]/40 bg-[#12804a]/10 text-[#12804a] dark:text-[#6ee7b7]"
                  }`}
                >
                  Tab Switches: {oaTabSwitches}
                </span>
              )}
              <span
                className={`font-mono text-sm font-black tabular-nums px-2 py-0.5 rounded border ${
                  isOaTimeCritical(oaSecondsLeft)
                    ? "border-[#d4291b] bg-[#d4291b] text-white"
                    : "border-[var(--line-mid)] bg-[var(--paper-2)] text-[var(--ink)]"
                }`}
              >
                {formatOaCountdown(oaSecondsLeft)}
              </span>
              {oaSecondsLeft === 0 ? (
                <Button type="button" size="sm" variant="primary" onClick={finishCompanyOa} className="min-h-[40px] sm:min-h-0 sm:!h-8 text-[11px]">
                  View Scorecard →
                </Button>
              ) : oaIdx < oaExam.questions.length - 1 ? (
                <Button type="button" size="sm" variant="primary" onClick={nextOaQuestion} className="min-h-[40px] sm:min-h-0 sm:!h-8 text-[11px]">
                  Next Question →
                </Button>
              ) : (
                <Button type="button" size="sm" variant="primary" onClick={finishCompanyOa} className="min-h-[40px] sm:min-h-0 sm:!h-8 text-[11px]">
                  Finish OA →
                </Button>
              )}
              <Button type="button" size="sm" onClick={finishCompanyOa} className="min-h-[40px] sm:min-h-0 sm:!h-8 text-[11px]">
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
                    className={`min-h-[36px] sm:min-h-0 sm:h-7 px-2.5 rounded border font-mono text-[10.5px] font-black cursor-pointer ${
                      isCurr
                        ? "border-[var(--accent)] bg-[var(--accent)] text-white"
                        : oqSolved
                          ? "border-[#12804a]/40 bg-[#12804a]/15 text-[#12804a] dark:text-[#6ee7b7]"
                          : "border-[var(--line-mid)] bg-[var(--paper-2)] text-[var(--ink)] hover:border-[var(--ink)]"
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
      <Card
        data-tour="ch-editor"
        className="md:sticky md:top-[calc(var(--header-height)+env(safe-area-inset-top,0px))] z-30 bg-[var(--surface)]/95 backdrop-blur-sm p-3.5 sm:p-4 flex flex-wrap items-center justify-between gap-2.5 shadow-[var(--sh-sm)]"
      >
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
          <span
            className={`inline-flex items-center rounded border px-2 py-0.5 font-mono text-[10.5px] font-black ${difficultyBadgeClass(activeQuestion.difficulty)}`}
          >
            {activeQuestion.difficulty}
          </span>
          {isSolved && (
            <span className="inline-flex items-center rounded border border-[#12804a]/40 bg-[#12804a]/10 px-2 py-0.5 font-mono text-[10.5px] font-black text-[#12804a] dark:text-[#6ee7b7]">
              Solved ✓
            </span>
          )}
          {isGuided && (
            <span className="inline-flex items-center rounded border border-[var(--line-mid)] bg-[var(--paper-2)] px-2 py-0.5 font-mono text-[10.5px] font-black text-[var(--ink-2)]">
              Guided ✓
            </span>
          )}
        </div>

        <div className="flex items-center justify-between sm:justify-end w-full sm:w-auto gap-1.5">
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
        <Card className="p-6 sm:p-8 space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <Mark color="surface">RoleLoop Pro</Mark>
            <span
              className={`inline-flex items-center rounded border px-2 py-0.5 font-mono text-[10.5px] font-black ${difficultyBadgeClass(activeQuestion.difficulty)}`}
            >
              {activeQuestion.difficulty}
            </span>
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
        <div className="space-y-3">
          {/* Mobile quick focus switcher so phone students can read Problem or jump straight to Editor cleanly */}
          <div className="grid grid-cols-3 gap-1 rounded-[var(--r-sm)] border-2 border-[var(--ink)] bg-[var(--paper-2)] p-1 lg:hidden">
            {(
              [
                { id: "both", label: "Split View" },
                { id: "problem", label: "Read Problem" },
                { id: "code", label: "Code & Run" },
              ] as const
            ).map((mPane) => (
              <button
                key={mPane.id}
                type="button"
                onClick={() => setMobileSolvePane(mPane.id)}
                className={`min-h-[42px] rounded text-[11px] font-extrabold cursor-pointer active:scale-[0.97] transition-[background-color,color,transform] ${
                  mobileSolvePane === mPane.id
                    ? "bg-[var(--ink)] text-[var(--surface)]"
                    : "text-[var(--ink-2)]"
                }`}
              >
                {mPane.label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          {/* LEFT: Problem & Explanation (stacked naturally on mobile) */}
          <Card className={`lg:col-span-5 p-4 space-y-3.5 ${mobileSolvePane === "code" ? "hidden lg:block" : "block"}`}>
            <div className="space-y-1">
              <span className="font-mono text-[10.5px] font-bold uppercase text-[var(--ink-3)]">
                {activeQuestion.lang.toUpperCase()} · {activeQuestion.companyPattern}
              </span>
              <h2 className="headline text-lg sm:text-xl text-[var(--ink)]">
                {activeQuestion.title}
              </h2>
            </div>

            {/* Clean Screenshot-2 Style Underline Tabs: Problem | Explanation */}
            <div className="flex items-center gap-5 border-b border-[var(--line-soft)]">
              <button
                type="button"
                onClick={() => setLeftTab("problem")}
                className={`pb-2 border-b-2 text-xs font-extrabold cursor-pointer transition-colors ${
                  leftTab === "problem"
                    ? "border-[var(--accent)] text-[var(--ink)]"
                    : "border-transparent text-[var(--ink-3)] hover:text-[var(--ink)]"
                }`}
              >
                Problem
              </button>
              <button
                type="button"
                onClick={() => setLeftTab("explanation")}
                className={`pb-2 border-b-2 text-xs font-extrabold cursor-pointer inline-flex items-center gap-1.5 transition-colors ${
                  leftTab === "explanation"
                    ? "border-[var(--accent)] text-[var(--ink)]"
                    : "border-transparent text-[var(--ink-3)] hover:text-[var(--ink)]"
                }`}
              >
                <BookOpen className="h-3.5 w-3.5" />
                Explanation
              </button>
            </div>

            {leftTab === "problem" ? (
              <div className="space-y-3">
                <p className="text-xs sm:text-sm font-medium text-[var(--ink)] leading-relaxed break-words">
                  {activeQuestion.prompt}
                </p>

                {deepGuide && (
                  <div className="flex flex-wrap gap-1.5">
                    {deepGuide.constraints.map((c) => (
                      <span
                        key={c}
                        className="rounded border border-[var(--line-mid)] bg-[var(--paper-2)] px-2 py-0.5 font-mono text-[10px] font-bold text-[var(--ink-2)]"
                      >
                        {c}
                      </span>
                    ))}
                  </div>
                )}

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

                {/* Lightweight Dry-Run Execution Visualizer (Zero Server CPU) */}
                <div className="space-y-2 pt-1 border-t border-[var(--line-soft)]">
                  <button
                    type="button"
                    onClick={() => setShowTraceFlow((v) => !v)}
                    className="inline-flex items-center gap-1.5 rounded-[var(--r-sm)] border border-[var(--line-mid)] bg-[var(--paper-2)] px-2.5 py-1.5 font-mono text-[10.5px] font-bold text-[var(--ink)] hover:border-[var(--accent)] transition-[border-color,background-color,transform] duration-150 ease-out active:scale-[0.97] cursor-pointer"
                  >
                    {showTraceFlow ? "Hide Execution Flow" : "Visualize Execution Flow"}
                  </button>
                  {showTraceFlow && (
                    <div
                      aria-label="Dry-run execution flow"
                      className="learn-row-enter grid grid-cols-2 xl:grid-cols-4 gap-1.5 rounded-[var(--r-sm)] border border-[var(--line-mid)] bg-[var(--paper-2)] p-2"
                    >
                      {(activeQuestion.dryRunSteps && activeQuestion.dryRunSteps.length > 0
                        ? activeQuestion.dryRunSteps.slice(0, 4).map((text, idx) => ({
                            step: `Step ${idx + 1}`,
                            colorVar:
                              idx === 0
                                ? "var(--blue)"
                                : idx === 1
                                  ? "var(--warning)"
                                  : idx === 2
                                    ? "var(--accent)"
                                    : "var(--success)",
                            detail: text,
                          }))
                        : [
                            {
                              step: "1. Input",
                              colorVar: "var(--blue)",
                              detail:
                                activeQuestion.pythonCases?.find((c) => !c.hidden)?.argsJson ??
                                "Read parameters / table rows",
                            },
                            {
                              step: "2. Guard",
                              colorVar: "var(--warning)",
                              detail: deepGuide?.constraints[0] ?? "Check empty, 0, or null",
                            },
                            {
                              step: "3. Core Step",
                              colorVar: "var(--accent)",
                              detail: activeQuestion.companyPattern || "Apply algorithm / SQL rule",
                            },
                            {
                              step: "4. Output",
                              colorVar: "var(--success)",
                              detail:
                                activeQuestion.pythonCases?.find((c) => !c.hidden)?.expectedJson ??
                                "Return verified result",
                            },
                          ]
                      ).map((stage) => (
                        <div
                          key={stage.step}
                          className="min-w-0 rounded-[var(--r-sm)] border border-[var(--line-soft)] bg-[var(--surface)] p-2 space-y-1"
                        >
                          <div
                            className="inline-block rounded px-1.5 py-0.5 font-mono text-[9.5px] font-black text-white whitespace-nowrap"
                            style={{ backgroundColor: stage.colorVar }}
                          >
                            {stage.step}
                          </div>
                          <p className="m-0 font-mono text-[10px] leading-snug text-[var(--ink-2)] break-words line-clamp-3">
                            {stage.detail}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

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
                {deepGuide && (
                  <div className="rounded-[var(--r-sm)] border border-[var(--line-mid)] bg-[var(--paper-2)] p-3 space-y-1.5">
                    <Label className="text-[10px]">Everyday Example (Simple Guide)</Label>
                    <p className="text-xs sm:text-sm text-[var(--ink)] leading-relaxed">
                      {deepGuide.everydayAnalogy}
                    </p>
                  </div>
                )}

                <div className="rounded-[var(--r-sm)] border border-[var(--line-mid)] bg-[var(--paper-2)] p-3 space-y-1">
                  <Label className="text-[10px]">Why This Works</Label>
                  <p className="text-xs sm:text-sm text-[var(--ink)] leading-relaxed">
                    {activeQuestion.explanation}
                  </p>
                </div>

                {deepGuide && (
                  <div className="grid grid-cols-1 gap-2 text-xs">
                    <div className="rounded-[var(--r-sm)] border border-[var(--line-soft)] bg-[var(--paper-2)] p-2.5">
                      <span className="font-mono text-[10px] font-black uppercase text-[var(--ink-3)]">
                        Slow Way vs Optimal Way
                      </span>
                      <p className="mt-1 text-[var(--ink-2)]">
                        <strong className="text-[var(--ink)]">Brute Force:</strong> {deepGuide.bruteForceVsOptimal.brute}
                      </p>
                      <p className="mt-1 text-[var(--ink-2)]">
                        <strong className="text-[var(--ink)]">Optimal:</strong> {deepGuide.bruteForceVsOptimal.optimal}
                      </p>
                    </div>
                  </div>
                )}

                {deepGuide && (
                  <div className="space-y-1.5">
                    <Label className="text-[10px]">3 Worked Examples (Normal, Edge &amp; Mistake Trap)</Label>
                    {deepGuide.workedExamples.map((ex) => (
                      <div
                        key={ex.label}
                        className="rounded-[var(--r-sm)] border border-[var(--line-mid)] bg-[var(--paper-2)] p-2.5 space-y-1 text-xs min-w-0"
                      >
                        <p className="font-mono text-[10px] font-black text-[var(--ink)]">{ex.label}</p>
                        <p className="font-mono text-[11px] text-[var(--ink-2)] break-all">
                          {ex.input} → <strong>{ex.output}</strong>
                        </p>
                        <p className="text-[11px] text-[var(--ink-2)] leading-snug">{ex.why}</p>
                      </div>
                    ))}
                  </div>
                )}

                <div className="rounded-[var(--r-sm)] border border-[var(--line-mid)] bg-[var(--paper-2)] p-3 space-y-1.5">
                  <Label className="text-[10px]">Step-by-Step Walkthrough</Label>
                  <ol className="list-decimal pl-4 space-y-1 font-mono text-[11px] text-[var(--ink)]">
                    {activeQuestion.dryRunSteps.map((step, i) => (
                      <li key={i}>{step}</li>
                    ))}
                  </ol>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    type="button"
                    size="sm"
                    disabled={aiTutorLoading}
                    onClick={() => void requestAiTutor(activeQuestion, "explain_simple")}
                  >
                    {aiTutorLoading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5 text-[var(--accent)]" />}
                    {aiTutorLoading ? "Explaining..." : "Explain Even Simpler (AI Tutor)"}
                  </Button>
                  {attempt?.solutionViewed ? (
                    <div className="w-full space-y-1.5">
                      <Label className="text-[10px]">Reference Solution</Label>
                      {fetchedSolutions[activeQuestion.id] || activeQuestion.referenceSolution ? (
                        <SyntaxCodeBlock
                          code={fetchedSolutions[activeQuestion.id] ?? activeQuestion.referenceSolution ?? ""}
                          language={lang}
                          title={`${lang.toUpperCase()} · Reference Solution`}
                        />
                      ) : (
                        <Button
                          type="button"
                          size="sm"
                          disabled={solutionLoading}
                          onClick={() => void loadServerSolution(activeQuestion.id)}
                        >
                          {solutionLoading ? "Loading Solution..." : "Load Verified Solution"}
                        </Button>
                      )}
                      {solutionError && (
                        <p className="text-[11px] font-bold text-[#b91c1c]">{solutionError}</p>
                      )}
                    </div>
                  ) : (
                    <Button
                      type="button"
                      size="sm"
                      disabled={!solutionUnlocked || solutionLoading}
                      onClick={() => void loadServerSolution(activeQuestion.id)}
                    >
                      {solutionLoading
                        ? "Unlocking..."
                        : solutionUnlocked
                          ? "View Reference Solution"
                          : "Unlock Hints 1 & 2 to View Solution"}
                    </Button>
                  )}
                </div>

                {aiTutorReply && (
                  <div className="rounded-[var(--r-sm)] border-l-4 border-[var(--accent)] bg-[var(--paper-2)] p-3 space-y-1.5 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-1">
                      <strong className="text-[var(--ink)]">{aiTutorReply.headline}</strong>
                      <AiSourceBadge
                        aiSource={aiTutorReply.aiSource ?? (aiTutorReply.source === "groq" ? "cloud_pool" : aiTutorReply.source === "personal_key" ? "personal_key" : "builtin")}
                        personalKeyError={aiTutorReply.personalKeyError}
                        compact
                      />
                    </div>
                    <p className="text-[var(--ink-2)] leading-relaxed">{aiTutorReply.analogy}</p>
                    {aiTutorReply.examples.map((ex) => (
                      <p key={ex.label} className="text-[var(--ink-2)] break-words">
                        <strong className="text-[var(--ink)]">{ex.label}:</strong> {ex.detail}
                      </p>
                    ))}
                    <p className="text-[11px] text-[var(--ink-2)]">
                      <strong className="text-[var(--ink)]">Watch Out:</strong> {aiTutorReply.commonMistake}
                    </p>
                  </div>
                )}
              </div>
            )}
          </Card>

          {/* RIGHT: Code Editor, Run/Reset, and Clean Results */}
          <div className={`lg:col-span-7 space-y-3 ${mobileSolvePane === "problem" ? "hidden lg:block" : "block"}`}>
            <Card className="p-3.5 sm:p-4 space-y-3">
              <div className="rounded-[12px] border-2 border-[var(--ink)] overflow-hidden">
                <CodeEditorBox
                  id="arena-code-editor"
                  value={currentCode}
                  language={lang}
                  rows={10}
                  ariaLabel={`${activeQuestion.title} editor`}
                  onChange={(next) =>
                    setDrafts((prev) => ({ ...prev, [activeQuestion.id]: next }))
                  }
                  onRun={() => void handleRunCheck(activeQuestion)}
                />
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  variant="primary"
                  disabled={running}
                  onClick={() => void handleRunCheck(activeQuestion)}
                  className="flex-1 sm:flex-none min-h-[44px] sm:min-h-0 active:scale-[0.98] transition-transform"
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
                  className="min-h-[44px] sm:min-h-0 active:scale-[0.98] transition-transform"
                >
                  <RotateCcw className="h-4 w-4" />
                  Reset
                </Button>
              </div>
            </Card>

            {/* Results & Test Output */}
            {resultState ? (
              <Card
                className={`p-3.5 sm:p-4 space-y-3 border-2 ${
                  resultState.passed
                    ? "border-[var(--success)] bg-[var(--success)]/10"
                    : "border-[var(--danger)] bg-[var(--danger)]/10"
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-xs sm:text-sm font-extrabold">
                    {resultState.passed ? (
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-[var(--success)]" />
                    ) : (
                      <XCircle className="h-4 w-4 shrink-0 text-[var(--danger)]" />
                    )}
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
                            className="inline-flex items-center gap-1 min-h-[36px] sm:min-h-0 rounded border border-[var(--ink)] bg-[var(--surface)] px-2.5 py-1 text-[10.5px] font-extrabold cursor-pointer"
                          >
                            {copiedSolve ? <Check className="h-3 w-3" /> : <Share2 className="h-3 w-3" />}
                            {copiedSolve ? "Copied!" : "Share Solve"}
                          </button>
                          <a
                            href={buildQualifierWhatsAppUrl(solveMsg)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 min-h-[36px] sm:min-h-0 rounded border border-[#12804a] bg-[#12804a] text-white px-2.5 py-1 text-[10.5px] font-extrabold no-underline"
                          >
                            WhatsApp
                          </a>
                          <a
                            href={buildAchievementLinkedInUrl(solveMsg)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 min-h-[36px] sm:min-h-0 rounded border border-[var(--ink)] bg-[var(--surface)] text-[var(--ink)] px-2.5 py-1 text-[10.5px] font-extrabold no-underline"
                          >
                            LinkedIn
                          </a>
                        </>
                      );
                    })()}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    type="button"
                    size="sm"
                    disabled={aiTutorLoading}
                    onClick={() =>
                      void requestAiTutor(
                        activeQuestion,
                        resultState.passed ? "review_code" : "debug_code",
                        currentCode,
                        `${resultState.summary} | ${resultState.details.join("; ")}`
                      )
                    }
                  >
                    {aiTutorLoading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5 text-[var(--accent)]" />}
                    {resultState.passed
                      ? "AI Complexity & Clean Code Review"
                      : "Ask AI Tutor: Why Did My Code Fail?"}
                  </Button>
                </div>

                {!resultState.passed && (() => {
                  const firstFailed = resultState.caseLogs?.find((c) => !c.passed);
                  const diag = translateExecutionError({
                    lang: activeQuestion.lang,
                    errorText: `${resultState.summary} ${resultState.details.join(" ")} ${resultState.stdout ?? ""}`,
                    code: currentCode,
                    failedCaseSummary: firstFailed
                      ? `${firstFailed.inputSummary} Expected: ${firstFailed.expectedSummary} Yours: ${firstFailed.actualSummary}`
                      : undefined,
                  });
                  return (
                    <div className="rounded-xl border border-amber-500/35 bg-amber-500/[0.08] p-3 space-y-1 text-xs">
                      <p className="font-extrabold text-amber-900 dark:text-amber-200 flex items-center gap-1.5">
                        <Lightbulb className="h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-400" />
                        <span>
                          {diag.errorType}
                          {diag.lineHint ? ` (Line ${diag.lineHint})` : ""}
                        </span>
                      </p>
                      <p className="text-[11.5px] font-medium text-[var(--ink)]">
                        {diag.plainMeaning}
                      </p>
                      <p className="text-[11.5px] font-bold text-amber-900 dark:text-amber-200">
                        Next step hint: {diag.socraticHint}
                      </p>
                    </div>
                  );
                })()}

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
                              <th key={col} className="px-2.5 py-1.5 font-extrabold whitespace-nowrap">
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
                                <td key={col} className="px-2.5 py-1.5 whitespace-nowrap">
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
                  <div className="rounded-[var(--r-sm)] border border-[var(--ink)] bg-[#141413] text-[#E5E7EB] p-2.5 font-mono text-[11px] whitespace-pre-wrap overflow-x-auto break-words">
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

            {aiTutorReply && leftTab !== "explanation" && (
              <Card className="p-3.5 sm:p-4 space-y-2 border-l-4 border-l-[var(--accent)]">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[var(--ink)]">
                    <Sparkles className="h-3.5 w-3.5 text-[var(--accent)] shrink-0" />
                    {aiTutorReply.headline}
                  </span>
                  <AiSourceBadge
                    aiSource={aiTutorReply.aiSource ?? (aiTutorReply.source === "groq" ? "cloud_pool" : aiTutorReply.source === "personal_key" ? "personal_key" : "builtin")}
                    personalKeyError={aiTutorReply.personalKeyError}
                    compact
                  />
                </div>
                <p className="text-xs text-[var(--ink-2)] leading-relaxed">{aiTutorReply.analogy}</p>
                <div className="space-y-1">
                  {aiTutorReply.examples.map((ex) => (
                    <p key={ex.label} className="text-xs text-[var(--ink-2)] break-words">
                      <strong className="text-[var(--ink)]">{ex.label}:</strong> {ex.detail}
                    </p>
                  ))}
                </div>
                <p className="text-[11px] text-[var(--ink-2)] pt-1 border-t border-[var(--line-soft)]">
                  <strong className="text-[var(--ink)]">Complexity &amp; Tip:</strong> {aiTutorReply.complexityTip}
                </p>
              </Card>
            )}
          </div>
        </div>
        </div>
      )}

      <LobbyWalkthrough
        open={chTourOpen}
        steps={CHALLENGES_WALKTHROUGH_STEPS}
        dialogLabel="Coding Arena Walkthrough"
        onClose={() => closeChTour()}
      />
    </div>
  );
}
