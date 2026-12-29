"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  buildYearPhases,
  formatStudyYearLabel,
  inferStudyProfile,
  readLocalStudyProfile,
} from "../../domain/year-roadmaps";
import Link from "next/link";
import { AiSourceBadge, type ClientAiSource } from "../roleloop/AiSourceBadge";
import {
  AlertTriangle,
  Award,
  BookOpen,
  Brain,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ClipboardCheck,
  Clock,
  Code2,
  Flag,
  LayoutGrid,
  Loader2,
  Lock,
  Play,
  RotateCcw,
  Share2,
  ShieldCheck,
  Sparkles,
  XCircle,
} from "lucide-react";
import {
  buildAchievementLinkedInUrl,
  buildQualifierShareCardText,
  buildQualifierWhatsAppUrl,
} from "../../domain/gamification";
import { AppShell } from "../../components/roleloop/AppShell";
import { LeaderboardModal } from "../../components/roleloop/LeaderboardModal";
import { useDialogFocusTrap } from "../../components/roleloop/useDialogFocusTrap";
import {
  LobbyTourButton,
  LobbyWalkthrough,
  QUALIFIER_WALKTHROUGH_STEPS,
  useFirstTimeScreenTour,
} from "../../components/roleloop/LobbyWalkthrough";
import { useScreenReady } from "../../components/roleloop/ScreenLoader";
import { Button } from "../../components/roleloop/ui";
import { RoleLoopIsoIcon, type IsoIconName } from "../../components/roleloop/RoleLoopIsoIcon";
import { AptitudeShortcutsPanel } from "./AptitudeShortcutsPanel";
import { APTITUDE_SHORTCUT_TOPICS } from "../../domain/aptitude-shortcuts";
import { getUserPlanStatus } from "../../domain/plans";
import {
  getQualifierWeekInfo,
  type RedactedQualifierMockSpec,
  type RedactedQualifierQuestion,
} from "../../domain/qualifier-public";
import {
  enqueueWrongAnswers,
  markReviewItemResult,
  splitReviewQueue,
} from "../../domain/spaced-repetition";
import type { QualifierEvaluationSummary } from "../../domain/qualifier-types";
import type {
  QualifierAttempt,
  SpacedRepetitionItem,
  StudentToolWorkspace,
  User,
} from "../../domain/types";

type QualifierView = "list" | "exam" | "review";
type ReviewFilter = "all" | "wrong" | "aptitude" | "coding";
type MockListFilter = "all" | "aptitude" | "technical" | "weak" | "shortcuts";

function formatTimer(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export interface QualifierClientProps {
  initialWeek: number;
  initialNowMs?: number;
  initialMocks: RedactedQualifierMockSpec[];
  allRedactedQuestions: RedactedQualifierQuestion[];
}

export function QualifierClient({
  initialWeek,
  initialNowMs = 0,
  initialMocks,
  allRedactedQuestions,
}: QualifierClientProps) {
  const [user, setUser] = useState<User | null>(null);
  const [attempts, setAttempts] = useState<Record<string, QualifierAttempt>>({});
  const [loaded, setLoaded] = useState(false);

  const [selectedWeek, setSelectedWeek] = useState<number>(initialWeek);
  const [clockTickMs, setClockTickMs] = useState<number>(initialNowMs);
  const [mocksByWeek, setMocksByWeek] = useState<Record<number, RedactedQualifierMockSpec[]>>({
    [initialWeek]: initialMocks,
  });
  const [solutionsByQ, setSolutionsByQ] = useState<
    Record<string, { answerIndex: 0 | 1 | 2 | 3; explanation: string }>
  >({});
  const [weakDrillChecking, setWeakDrillChecking] = useState(false);

  const weekInfo = useMemo(() => getQualifierWeekInfo(clockTickMs), [clockTickMs]);
  const [studyYearHint, setStudyYearHint] = useState<string | null>(null);
  useEffect(() => {
    const lp = readLocalStudyProfile(user?.id || "anon");
    if (!lp?.studyYear && !lp?.studyProgram) return;
    const prof = inferStudyProfile(lp);
    const phase = buildYearPhases(prof).find((p) => p.year === prof.studyYear);
    if (phase) setStudyYearHint(`${formatStudyYearLabel(prof.studyProgram, prof.studyYear)}: ${phase.qualifierHint}`);
  }, [user?.id]);

  const weeklyMocks = useMemo(
    () => mocksByWeek[selectedWeek] ?? initialMocks,
    [mocksByWeek, selectedWeek, initialMocks]
  );

  const [view, setView] = useState<QualifierView>("list");
  const [mockFilter, setMockFilter] = useState<MockListFilter>("all");

  function exitFullscreenSafe() {
    if (typeof document === "undefined") return;
    const doc = document as Document & { webkitExitFullscreen?: () => Promise<void> | void };
    if (doc.fullscreenElement) {
      doc.exitFullscreen?.().catch(() => {});
    } else if ((doc as unknown as { webkitFullscreenElement?: Element | null }).webkitFullscreenElement) {
      Promise.resolve(doc.webkitExitFullscreen?.()).catch(() => {});
    }
  }

  useEffect(() => {
    if (view !== "exam") {
      exitFullscreenSafe();
    }
    return () => {
      exitFullscreenSafe();
    };
  }, [view]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    if (params.get("tab") === "shortcuts") {
      setMockFilter("shortcuts");
    }
  }, []);
  const [activeMockId, setActiveMockId] = useState<string>(weeklyMocks[0]!.id);
  const [qIdx, setQIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [markedIds, setMarkedIds] = useState<Record<string, boolean>>({});
  const [secondsLeft, setSecondsLeft] = useState(45 * 60);
  const [reviewFilter, setReviewFilter] = useState<ReviewFilter>("all");
  const [savingNotice, setSavingNotice] = useState<string | null>(null);
  const [copiedShareId, setCopiedShareId] = useState<string | null>(null);
  const [leaderboardOpen, setLeaderboardOpen] = useState(false);
  const [wrongQueue, setWrongQueue] = useState<SpacedRepetitionItem[]>([]);
  const [weakDrillOpen, setWeakDrillOpen] = useState(false);
  const [weakDrillIdx, setWeakDrillIdx] = useState(0);
  const [weakDrillSelected, setWeakDrillSelected] = useState<number | null>(null);
  const [strictOaMode, setStrictOaMode] = useState(true);
  const [oaSection, setOaSection] = useState<"aptitude" | "coding">("aptitude");
  const [oaSectionSecs, setOaSectionSecs] = useState(20 * 60);
  const [tabSwitchCount, setTabSwitchCount] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const submitInFlightRef = useRef(false);
  const lastTabSwitchAtRef = useRef(0);
  const [mobilePaletteOpen, setMobilePaletteOpen] = useState(false);
  const [mcqTutorByQ, setMcqTutorByQ] = useState<
    Record<string, { headline: string; analogy: string; examples: Array<{ label: string; detail: string }>; commonMistake: string; source?: string; aiSource?: ClientAiSource; personalKeyError?: { code: string; message: string } | null }>
  >({});
  const [mcqTutorLoadingId, setMcqTutorLoadingId] = useState<string | null>(null);
  const [qfTourOpen, setQfTourOpen, closeQfTour] = useFirstTimeScreenTour(
    "qualifier",
    loaded && view === "list",
    user?.id
  );
  const weakDrillDialogRef = useRef<HTMLDivElement | null>(null);

  useDialogFocusTrap(weakDrillOpen, weakDrillDialogRef, undefined, () => setWeakDrillOpen(false));

  useScreenReady(loaded, "Loading Qualifier Tests...");

  useEffect(() => {
    try {
      const saved = localStorage.getItem("roleloop_user");
      if (saved) {
        const parsedUser = JSON.parse(saved) as User;
        setUser(parsedUser);
        const rawLocal = localStorage.getItem(`roleloop_qualifier_${parsedUser.id ?? "guest"}`);
        if (rawLocal) {
          setAttempts(JSON.parse(rawLocal) as Record<string, QualifierAttempt>);
        }
        setLoaded(true);
      }
    } catch {
      // ignore storage errors
    }
    setClockTickMs(Date.now());

    let cancelled = false;
    void Promise.all([
      fetch("/api/auth", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)),
      fetch("/api/tools/state", { cache: "no-store" })
        .then((r) => (r.ok ? (r.json() as Promise<{ workspace?: StudentToolWorkspace }>) : null))
        .catch(() => null),
    ])
      .then(([authData, stateData]: [{ authenticated?: boolean; user?: User } | null, { workspace?: StudentToolWorkspace } | null]) => {
        if (cancelled) return;
        const resolvedUser = authData?.authenticated && authData.user ? authData.user : null;
        if (resolvedUser) {
          setUser(resolvedUser);
        }
        const scopeId = resolvedUser?.id ?? "guest";
        let localAttempts: Record<string, QualifierAttempt> = {};
        try {
          const rawLocal = localStorage.getItem(`roleloop_qualifier_${scopeId}`);
          if (rawLocal) {
            localAttempts = JSON.parse(rawLocal) as Record<string, QualifierAttempt>;
          }
        } catch {
          // ignore storage errors
        }
        const serverAttempts = stateData?.workspace?.qualifierAttempts ?? {};
        setAttempts({ ...localAttempts, ...serverAttempts });

        let localQueue: SpacedRepetitionItem[] = [];
        try {
          const rawQ = localStorage.getItem(`roleloop_wrong_queue_${scopeId}`);
          if (rawQ) {
            const parsedQ = JSON.parse(rawQ) as SpacedRepetitionItem[];
            if (Array.isArray(parsedQ)) localQueue = parsedQ;
          }
        } catch {
          // ignore storage errors
        }
        const serverQueue = Array.isArray(stateData?.workspace?.wrongAnswerQueue)
          ? stateData!.workspace!.wrongAnswerQueue!
          : [];
        const mergedMap = new Map<string, SpacedRepetitionItem>();
        for (const item of [...localQueue, ...serverQueue]) {
          mergedMap.set(item.id, item);
        }
        setWrongQueue(Array.from(mergedMap.values()));
      })
      .finally(() => {
        if (!cancelled) setLoaded(true);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const planStatus = useMemo(() => (user ? getUserPlanStatus(user) : null), [user]);
  const canUseAllMocks = Boolean(planStatus?.hasProAccess);

  useEffect(() => {
    if (view !== "list") return;
    const id = window.setInterval(() => setClockTickMs(Date.now()), 60_000);
    return () => window.clearInterval(id);
  }, [view]);

  const activeMock = useMemo<RedactedQualifierMockSpec>(
    () => weeklyMocks.find((m) => m.id === activeMockId) ?? weeklyMocks[0]!,
    [weeklyMocks, activeMockId]
  );

  const persistWrongQueue = useCallback(
    (nextQueue: SpacedRepetitionItem[]) => {
      setWrongQueue(nextQueue);
      const scopeId = user?.id ?? "guest";
      try {
        localStorage.setItem(`roleloop_wrong_queue_${scopeId}`, JSON.stringify(nextQueue));
      } catch {
        // ignore storage errors
      }
      void fetch("/api/tools/state", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "save_state",
          patch: { wrongAnswerQueue: nextQueue },
        }),
      }).catch(() => {});
    },
    [user?.id]
  );

  const handleSubmitExam = useCallback(async () => {
    if (submitInFlightRef.current) return;
    submitInFlightRef.current = true;
    setSubmitting(true);
    try {
      const timeSpentSec = Math.max(1, activeMock.durationMinutes * 60 - secondsLeft);
      let serverEval: QualifierEvaluationSummary = {
        mockId: activeMock.id,
        mockNumber: activeMock.mockNumber,
        score: 0,
        total: activeMock.questions.length,
        aptitudeScore: 0,
        aptitudeTotal: 15,
        codingScore: 0,
        codingTotal: 15,
        percentage: 0,
        qualified: false,
        attemptedCount: Object.keys(answers).length,
      };
      let nextSolutions = solutionsByQ;

      try {
        const res = await fetch("/api/qualifier/mocks", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "submit",
            week: selectedWeek,
            mockId: activeMock.id,
            answers,
          }),
        });
        if (res.ok) {
          const json = (await res.json()) as {
            ok?: boolean;
            evalSummary?: QualifierEvaluationSummary;
            solutions?: Record<string, { answerIndex: 0 | 1 | 2 | 3; explanation: string }>;
          };
          if (json.evalSummary) serverEval = json.evalSummary;
          if (json.solutions) {
            nextSolutions = { ...solutionsByQ, ...json.solutions };
            setSolutionsByQ(nextSolutions);
          }
        }
      } catch {
        // Keep zero-score safe summary if offline
      }

      const attempt: QualifierAttempt = {
        mockId: activeMock.id,
        mockNumber: activeMock.mockNumber,
        score: serverEval.score,
        total: serverEval.total,
        aptitudeScore: serverEval.aptitudeScore,
        codingScore: serverEval.codingScore,
        qualified: serverEval.qualified,
        answers: { ...answers },
        timeSpentSec,
        completedAt: new Date().toISOString(),
      };

      const nextAttempts = { ...attempts, [activeMock.id]: attempt };
      setAttempts(nextAttempts);

      // Auto-enqueue every missed or skipped question into the Day-3 / Day-7 Weak-Spots Review Queue
      const wrongEntries = activeMock.questions
        .filter((q) => {
          const sol = nextSolutions[q.id];
          return sol ? answers[q.id] !== sol.answerIndex : answers[q.id] === undefined;
        })
        .map((q) => ({
          id: q.id,
          source: "qualifier" as const,
          title: q.prompt,
          topic: `${q.companyTag} · ${q.topic}`,
          lang: "mcq" as const,
        }));
      const updatedQueue = enqueueWrongAnswers(wrongQueue, wrongEntries);
      setWrongQueue(updatedQueue);

      setReviewFilter("all");
      setView("review");
      setSavingNotice(null);

      if (typeof document !== "undefined" && document.fullscreenElement) {
        document.exitFullscreen?.().catch(() => {});
      }

      const scopeId = user?.id ?? "guest";
      try {
        localStorage.setItem(`roleloop_qualifier_${scopeId}`, JSON.stringify(nextAttempts));
        localStorage.setItem(`roleloop_wrong_queue_${scopeId}`, JSON.stringify(updatedQueue));
      } catch {
        // ignore storage errors
      }

      void fetch("/api/tools/state", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "save_state",
          patch: {
            qualifierAttempts: nextAttempts,
            wrongAnswerQueue: updatedQueue,
          },
        }),
      })
        .then((res) => {
          if (!res.ok) {
            setSavingNotice("Saved locally on this device.");
          }
        })
        .catch(() => {
          setSavingNotice("Saved locally on this device.");
        });
    } finally {
      submitInFlightRef.current = false;
      setSubmitting(false);
    }
  }, [activeMock, answers, attempts, secondsLeft, selectedWeek, solutionsByQ, user?.id, wrongQueue]);

  // Live countdown timer + Strict OA Sectional Timer & Tab-Switch Proctoring
  useEffect(() => {
    if (view !== "exam") return;
    if (secondsLeft <= 0) {
      handleSubmitExam();
      return;
    }
    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => (prev <= 1 ? 0 : prev - 1));
      if (strictOaMode) {
        setOaSectionSecs((prev) => {
          if (prev <= 1) {
            if (oaSection === "aptitude") {
              setOaSection("coding");
              setQIdx(15);
              return 25 * 60;
            }
            return 0;
          }
          return prev - 1;
        });
      }
    }, 1000);
    return () => window.clearInterval(timer);
  }, [view, secondsLeft, strictOaMode, oaSection, handleSubmitExam]);

  useEffect(() => {
    if (view !== "exam" || !strictOaMode) return;
    const recordSwitch = () => {
      const now = Date.now();
      if (now - lastTabSwitchAtRef.current < 800) return;
      lastTabSwitchAtRef.current = now;
      setTabSwitchCount((c) => c + 1);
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
  }, [view, strictOaMode]);

  function startMockTest(mock: RedactedQualifierMockSpec) {
    if (!canUseAllMocks) return;
    setActiveMockId(mock.id);
    setAnswers({});
    setMarkedIds({});
    setQIdx(0);
    setSecondsLeft(mock.durationMinutes * 60);
    setOaSection("aptitude");
    setOaSectionSecs(20 * 60);
    setTabSwitchCount(0);
    lastTabSwitchAtRef.current = 0;
    submitInFlightRef.current = false;
    setSubmitting(false);
    setSavingNotice(null);
    setView("exam");
    if (strictOaMode && typeof document !== "undefined") {
      const reqFs = document.documentElement.requestFullscreen;
      if (typeof reqFs === "function") {
        try {
          const maybePromise = reqFs.call(document.documentElement);
          if (maybePromise && typeof maybePromise.catch === "function") {
            maybePromise.catch(() => {});
          }
        } catch {
          // Fullscreen API unsupported or blocked (e.g. iOS Safari)
        }
      }
    }
  }

  async function openReview(mock: RedactedQualifierMockSpec) {
    const saved = attempts[mock.id];
    setActiveMockId(mock.id);
    setAnswers(saved?.answers ?? {});
    setReviewFilter("all");
    setView("review");
    try {
      const res = await fetch("/api/qualifier/mocks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "review",
          week: selectedWeek,
          mockId: mock.id,
          answers: saved?.answers ?? {},
        }),
      });
      if (res.ok) {
        const json = (await res.json()) as {
          solutions?: Record<string, { answerIndex: 0 | 1 | 2 | 3; explanation: string }>;
        };
        if (json.solutions) {
          setSolutionsByQ((prev) => ({ ...prev, ...json.solutions }));
        }
      }
    } catch {
      // ignore network error
    }
  }

  const completedCount = useMemo(
    () => weeklyMocks.filter((m) => Boolean(attempts[m.id])).length,
    [weeklyMocks, attempts]
  );
  const qualifiedCount = useMemo(
    () => weeklyMocks.filter((m) => attempts[m.id]?.qualified).length,
    [weeklyMocks, attempts]
  );

  const currentQuestion = activeMock.questions[qIdx] ?? activeMock.questions[0]!;
  const answeredTotal = activeMock.questions.filter(
    (q) => typeof answers[q.id] === "number"
  ).length;

  const reviewAttempt = attempts[activeMock.id];
  const reviewEval = useMemo<QualifierEvaluationSummary>(() => {
    const total = activeMock.questions.length || 30;
    const score = reviewAttempt?.score ?? 0;
    return {
      mockId: activeMock.id,
      mockNumber: activeMock.mockNumber,
      score,
      total,
      aptitudeScore: reviewAttempt?.aptitudeScore ?? 0,
      aptitudeTotal: 15,
      codingScore: reviewAttempt?.codingScore ?? 0,
      codingTotal: 15,
      percentage: Math.round((score / Math.max(1, total)) * 100),
      qualified: Boolean(reviewAttempt?.qualified),
      attemptedCount: Object.keys(reviewAttempt?.answers ?? answers).length,
    };
  }, [activeMock, reviewAttempt, answers]);

  const filteredReviewQuestions = useMemo(() => {
    const srcAnswers = reviewAttempt?.answers ?? answers;
    return activeMock.questions
      .map((q, idx) => ({ q, num: idx + 1, chosen: srcAnswers[q.id], sol: solutionsByQ[q.id] }))
      .filter(({ q, chosen, sol }) => {
        if (reviewFilter === "aptitude") return q.section === "aptitude";
        if (reviewFilter === "coding") return q.section === "coding";
        if (reviewFilter === "wrong") return sol ? chosen !== sol.answerIndex : chosen === undefined;
        return true;
      });
  }, [activeMock.questions, reviewAttempt?.answers, answers, reviewFilter, solutionsByQ]);

  const qualReviewSplit = useMemo(
    () => splitReviewQueue(wrongQueue.filter((item) => item.source === "qualifier")),
    [wrongQueue]
  );
  const arenaWeakCount = useMemo(
    () => splitReviewQueue(wrongQueue.filter((item) => item.source === "arena")).active.length,
    [wrongQueue]
  );
  const qualWeakItems = qualReviewSplit.active;
  const qualWeakIdSet = useMemo(
    () => new Set(qualWeakItems.map((item) => item.id)),
    [qualWeakItems]
  );

  const visibleMocks = useMemo(() => {
    if (mockFilter === "weak") {
      return weeklyMocks.filter(
        (m) =>
          (Boolean(attempts[m.id]) && !attempts[m.id]?.qualified) ||
          m.questions.some((q) => qualWeakIdSet.has(q.id))
      );
    }
    return weeklyMocks;
  }, [weeklyMocks, mockFilter, attempts, qualWeakIdSet]);

  return (
    <AppShell
      groupName="Qualifier Test"
      phaseNumber={1}
      sprintNumber={1}
      currentUser={user}
    >
      <div className="space-y-5 min-w-0">
        {view === "list" && (
          <>
            {/* Sleek Single-Row Assessment Top Bar */}
            <header className="rounded-2xl border border-[var(--line-soft)] bg-[var(--surface)] p-3.5 sm:p-5 shadow-[var(--sh-sm)] space-y-4">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="h-11 w-11 rounded-xl bg-[#EEF2FF] dark:bg-[#312E81]/50 border border-[var(--ink)]/20 flex items-center justify-center shrink-0 shadow-xs">
                    <RoleLoopIsoIcon name="qualifier" size={24} />
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h1 className="text-lg sm:text-xl font-extrabold tracking-tight text-[var(--ink)] truncate">
                        Qualifier Test
                      </h1>
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/10 border border-emerald-500/25 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700 dark:text-emerald-300 tabular-nums">
                        <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                        {qualifiedCount}/{weeklyMocks.length} Passed
                      </span>
                      <span className="hidden sm:inline-flex items-center rounded-full bg-[var(--paper-2)] border border-[var(--line-soft)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--ink-2)] tabular-nums">
                        {completedCount}/{weeklyMocks.length} Attempted
                      </span>
                    </div>
                    <p className="text-xs text-[var(--ink-2)] mt-0.5 line-clamp-2 sm:truncate">
                      Timed placement assessments · Aptitude, reasoning &amp; technical CS patterns
                      {studyYearHint ? ` · ${studyYearHint}` : null}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0" data-tour="qf-week">
                  <div className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--line-soft)] bg-[var(--paper-2)] px-2.5 min-h-[40px] sm:h-8 text-xs">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 shrink-0" />
                    <label
                      htmlFor="qualifier-week-select"
                      className="sr-only"
                    >
                      Select qualifier week
                    </label>
                    <select
                      id="qualifier-week-select"
                      aria-label="Select qualifier week"
                      value={selectedWeek}
                      onChange={async (e) => {
                        const wk = Number(e.target.value);
                        setSelectedWeek(wk);
                        const cached = mocksByWeek[wk];
                        if (cached) {
                          setActiveMockId(cached[0]!.id);
                          return;
                        }
                        try {
                          const res = await fetch(`/api/qualifier/mocks?week=${wk}`, {
                            cache: "no-store",
                          });
                          if (res.ok) {
                            const json = (await res.json()) as {
                              mocks?: RedactedQualifierMockSpec[];
                            };
                            if (Array.isArray(json.mocks) && json.mocks.length > 0) {
                              setMocksByWeek((prev) => ({ ...prev, [wk]: json.mocks! }));
                              setActiveMockId(json.mocks[0]!.id);
                            }
                          }
                        } catch {
                          // keep existing mocks on network issue
                        }
                      }}
                      className="bg-transparent text-base sm:text-xs font-semibold text-[var(--ink)] focus:outline-none cursor-pointer pr-1"
                    >
                      {Array.from(
                        { length: Math.max(1, weekInfo.currentWeek) },
                        (_, i) => i + 1
                      ).map((wk) => (
                        <option key={wk} value={wk} className="bg-[var(--surface)] text-[var(--ink)]">
                          Week #{wk} {wk === weekInfo.currentWeek ? "(Live)" : "(Archive)"}
                        </option>
                      ))}
                    </select>
                  </div>

                  <button
                    type="button"
                    onClick={() => setLeaderboardOpen(true)}
                    className="inline-flex items-center gap-1.5 min-h-[40px] sm:h-8 px-3 rounded-lg border border-[var(--line-soft)] bg-[var(--surface)] hover:border-[#4F46E5]/40 hover:bg-[var(--paper-2)] text-xs font-semibold text-[var(--ink)] transition-colors cursor-pointer"
                  >
                    <Award className="h-3.5 w-3.5 text-[#4F46E5] dark:text-[#818CF8]" />
                    <span>XP Rank</span>
                  </button>

                  <LobbyTourButton
                    onClick={() => setQfTourOpen(true)}
                    ariaLabel="Open Qualifier Guided Tour"
                  />

                  {!canUseAllMocks && (
                    <Link
                      href="/pricing?upgrade=pro"
                      className="inline-flex items-center gap-1.5 min-h-[40px] sm:h-8 px-3 rounded-lg bg-[#4F46E5] hover:bg-[#4338CA] text-white text-xs font-semibold shadow-sm transition-colors no-underline"
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                      Unlock Pro
                    </Link>
                  )}
                </div>
              </div>

            </header>

            {/* Sticky Filter Pills + Strict OA Mode Switch (Desktop + Mobile) */}
            <div className="rl-sticky-stable sticky top-[calc(var(--header-height)+env(safe-area-inset-top,0px))] z-30 -mx-3 sm:-mx-5 lg:-mx-6 px-3 sm:px-5 lg:px-6 py-2 bg-[var(--paper)]">
              <div className="rounded-2xl border border-[var(--line-soft)] bg-[var(--surface)] px-3 sm:px-4 py-2 sm:py-2.5 shadow-[var(--sh-sm)] flex flex-col xl:flex-row xl:items-center justify-between gap-2 xl:gap-3">
                <div className="relative min-w-0">
                <div
                  className="flex flex-nowrap overflow-x-auto no-scrollbar xl:flex-wrap items-center gap-1.5 -mx-1 px-1 pr-6 xl:pr-1 pb-0.5"
                  role="tablist"
                  aria-label="Filter assessments"
                >
                  {(
                    [
                      { id: "all", label: "All Mocks", count: weeklyMocks.length, iso: "qual_all" as IsoIconName },
                      { id: "aptitude", label: "Aptitude", count: 15, iso: "qual_aptitude" as IsoIconName },
                      { id: "technical", label: "Technical", count: 15, iso: "qual_technical" as IsoIconName },
                      { id: "weak", label: "Weak Spots", count: qualWeakItems.length, iso: "qual_weak" as IsoIconName },
                      { id: "shortcuts", label: "Quick Math Tricks", count: APTITUDE_SHORTCUT_TOPICS.length, iso: "qual_shortcuts" as IsoIconName },
                    ] as const
                  ).map((tab) => {
                    const active = mockFilter === tab.id;
                    return (
                      <React.Fragment key={tab.id}>
                        {tab.id === "shortcuts" && (
                          <span aria-hidden="true" className="mx-0.5 h-5 w-px bg-[var(--line-mid)] shrink-0" />
                        )}
                        <button
                          type="button"
                          role="tab"
                          aria-selected={active}
                          onClick={() => setMockFilter(tab.id)}
                          className={`shrink-0 whitespace-nowrap inline-flex items-center gap-1.5 min-h-[40px] sm:min-h-0 sm:h-9 px-3 rounded-full text-xs font-bold active:scale-[0.98] transition-[background-color,border-color,color,transform] duration-150 cursor-pointer border ${
                            active
                              ? "border-[var(--ink)] bg-[#4F46E5] text-white shadow-sm"
                              : tab.id === "shortcuts"
                                ? "border-transparent bg-transparent text-[var(--ink-2)] hover:bg-[var(--paper-2)] hover:text-[var(--ink)]"
                                : "border-[var(--line-mid)] bg-[var(--paper-2)] text-[var(--ink)] hover:border-[#4F46E5]/50 hover:bg-[var(--surface)]"
                          }`}
                        >
                          <RoleLoopIsoIcon name={tab.iso} size={16} />
                          <span>{tab.label}</span>
                          <span
                            className={`rounded-full px-1.5 py-0.2 font-mono text-[10px] font-bold tabular-nums ${
                              active
                                ? "bg-white/20 text-white"
                                : "bg-[var(--surface)] text-[var(--ink-2)]"
                            }`}
                          >
                            {tab.count}
                          </span>
                        </button>
                      </React.Fragment>
                    );
                  })}
                </div>
                <div aria-hidden="true" className="pointer-events-none absolute inset-y-0 right-0 w-7 bg-gradient-to-l from-[var(--surface)] to-transparent xl:hidden" />
                </div>

                <label className="inline-flex items-center gap-2 text-xs font-semibold text-[var(--ink-2)] cursor-pointer select-none shrink-0">
                  <input
                    type="checkbox"
                    checked={strictOaMode}
                    onChange={(e) => setStrictOaMode(e.target.checked)}
                    className="h-3.5 w-3.5 rounded accent-[#4F46E5] cursor-pointer"
                  />
                  <span>Strict OA Mode</span>
                  <span className="hidden md:inline text-[11px] font-normal text-[var(--ink-3)]">
                    (Real exam timer)
                  </span>
                </label>
              </div>
            </div>

            {/* Weak-Spots Spaced Repetition Banner (Pinned top on Weak Spots tab, or below on All) */}
            {mockFilter === "weak" && (
              <section className="rl-hero-grain rounded-2xl border border-[#4F46E5]/25 bg-gradient-to-br from-[#1B1B4B] to-[#312E81] text-white p-3.5 sm:p-5 shadow-[var(--sh)] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-2.5 py-0.5 text-[11px] font-bold text-indigo-100">
                      <RotateCcw className="h-3 w-3" />
                      Weak Spots · Spaced Repetition
                    </span>
                    <span className="font-mono text-[11px] text-indigo-200 tabular-nums">
                      {qualReviewSplit.active.length} Queued · {qualReviewSplit.day3Count} Day-3 · {qualReviewSplit.day7Count} Day-7 · {qualReviewSplit.mastered.length} Mastered
                    </span>
                  </div>
                  <h2 className="text-base font-bold text-white">
                    Eliminate recurring mistakes before real online assessments
                  </h2>
                  <p className="text-xs text-indigo-200/90 max-w-xl">
                    Every missed or skipped MCQ is automatically queued for Day-3 and Day-7 re-drills until mastered.
                  </p>
                  {arenaWeakCount > 0 && (
                    <p className="text-[11px] text-indigo-200">
                      {arenaWeakCount} coding weak spot{arenaWeakCount === 1 ? "" : "s"} queued in{" "}
                      <Link href="/challenges" className="font-bold underline text-white">
                        Coding Arena
                      </Link>
                      .
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  disabled={qualWeakItems.length === 0}
                  onClick={() => {
                    setWeakDrillIdx(0);
                    setWeakDrillSelected(null);
                    setWeakDrillOpen(true);
                  }}
                  className="inline-flex items-center justify-center gap-2 min-h-[40px] sm:min-h-0 sm:h-9 px-4 rounded-xl bg-white text-[#1B1B4B] hover:bg-indigo-50 disabled:opacity-50 disabled:cursor-not-allowed text-xs font-bold shadow-sm active:scale-[0.98] transition-[background-color,color,transform] shrink-0 cursor-pointer"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  {qualWeakItems.length > 0
                    ? `Drill Weak Spots (${qualWeakItems.length} Qs)`
                    : "0 Weak MCQs Queued"}
                </button>
              </section>
            )}

            {mockFilter === "shortcuts" ? (
              <AptitudeShortcutsPanel
                onStartAptitudeMock={() => {
                  setMockFilter("aptitude");
                  const firstMock = weeklyMocks[0];
                  if (firstMock) startMockTest(firstMock);
                }}
              />
            ) : mockFilter === "weak" && qualWeakItems.length === 0 && visibleMocks.length === 0 ? (
              <section className="rounded-2xl border border-[var(--line-mid)] bg-[var(--surface)] p-8 text-center space-y-3 shadow-[var(--sh-sm)]">
                <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-500/10 text-[var(--success)]">
                  <CheckCircle2 className="h-5 w-5" />
                </div>
                <div className="space-y-1">
                  <h3 className="text-base font-extrabold text-[var(--ink)]">
                    No Qualifier weak spots yet
                  </h3>
                  <p className="mx-auto max-w-md text-xs text-[var(--ink-2)]">
                    Attempt any mock test first — only questions you miss or skip and mocks you do not pass will appear here.
                  </p>
                </div>
                <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setMockFilter("all")}
                    className="btn press !h-9 !px-4 !text-xs font-bold"
                  >
                    Browse All Mocks
                  </button>
                  {arenaWeakCount > 0 && (
                    <Link
                      href="/challenges"
                      className="btn press !h-9 !px-4 !text-xs font-bold no-underline"
                    >
                      Review {arenaWeakCount} Coding Weak Spot{arenaWeakCount === 1 ? "" : "s"} →
                    </Link>
                  )}
                </div>
              </section>
            ) : (
            <>
              {mockFilter === "weak" && qualWeakItems.length > 0 && (
                <section className="space-y-2.5" aria-label="Queued weak MCQs">
                  <div className="flex items-center justify-between px-1">
                    <h3 className="text-xs font-extrabold uppercase tracking-wider text-[var(--ink-2)]">
                      Queued Weak MCQs ({qualWeakItems.length})
                    </h3>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {qualWeakItems.map((item, idx) => {
                      const q = allRedactedQuestions.find((qq) => qq.id === item.id);
                      if (!q) return null;
                      return (
                        <article
                          key={item.id}
                          className="rounded-2xl border border-[var(--line-mid)] bg-[var(--surface)] p-4 flex flex-col justify-between gap-3 shadow-[var(--sh-sm)]"
                        >
                          <div className="space-y-1.5 min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-mono font-bold">
                              <span className="rounded-full border border-[var(--line-soft)] bg-[var(--paper-2)] px-2 py-0.5 uppercase text-[var(--ink-2)]">
                                {q.section}
                              </span>
                              <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-[var(--warning)]">
                                {item.intervalDays === 7 ? "Day-7 Review" : "Day-3 Review"}
                              </span>
                            </div>
                            <p className="text-xs font-bold text-[var(--ink)] line-clamp-2">
                              {q.prompt}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              setWeakDrillIdx(idx);
                              setWeakDrillSelected(null);
                              setWeakDrillOpen(true);
                            }}
                            className="inline-flex h-8 items-center justify-center gap-1.5 self-start rounded-lg bg-[#4F46E5] px-3 text-[11px] font-bold text-white hover:bg-[#4338CA] cursor-pointer"
                          >
                            <RotateCcw className="h-3 w-3" />
                            Drill This MCQ
                          </button>
                        </article>
                      );
                    })}
                  </div>
                </section>
              )}
              {visibleMocks.length > 0 && (
            /* Crisp 2-Column Assessment Cards Grid */
            <section
              data-tour="qf-launcher"
              className="grid grid-cols-1 md:grid-cols-2 gap-4"
            >
              {visibleMocks.map((mock, idx) => {
                const locked = !canUseAllMocks;
                const saved = attempts[mock.id];
                const totalQs = mock.questions.length || 30;
                const passPct = Math.round((mock.passingScore / totalQs) * 100);
                const bestPct = saved ? Math.round((saved.score / Math.max(1, saved.total)) * 100) : 0;
                const isQualified = Boolean(saved?.qualified);

                const focusLabel =
                  mockFilter === "aptitude"
                    ? saved
                      ? `Aptitude: ${saved.aptitudeScore}/15`
                      : "15 Aptitude & Reasoning MCQs"
                    : mockFilter === "technical"
                      ? saved
                        ? `Technical: ${saved.codingScore}/15`
                        : "15 Coding, Pseudo-Code & CS MCQs"
                      : saved
                        ? `Best Score: ${saved.score}/${saved.total} (${bestPct}%)`
                        : "Not attempted yet";

                const progressWidth =
                  mockFilter === "aptitude" && saved
                    ? Math.round((saved.aptitudeScore / 15) * 100)
                    : mockFilter === "technical" && saved
                      ? Math.round((saved.codingScore / 15) * 100)
                      : bestPct;

                const statusBarColor = isQualified
                  ? "bg-emerald-500"
                  : saved
                    ? "bg-amber-500"
                    : "bg-[#4F46E5]";

                const shareTxt = saved
                  ? buildQualifierShareCardText({
                      mockNumber: mock.mockNumber,
                      title: mock.title,
                      score: saved.score,
                      total: saved.total,
                      qualified: saved.qualified,
                      aptitudeScore: saved.aptitudeScore,
                      codingScore: saved.codingScore,
                    })
                  : "";
                const isCopied = copiedShareId === mock.id;

                const pastelThemes = [
                  { header: "bg-[#EEF2FF] dark:bg-[#312E81]/35", iso: "qual_all" as IsoIconName },
                  { header: "bg-[#ECFDF5] dark:bg-[#065F46]/30", iso: "qual_technical" as IsoIconName },
                  { header: "bg-[#FEF9C3] dark:bg-[#713F12]/30", iso: "qual_aptitude" as IsoIconName },
                  { header: "bg-[#E0F2FE] dark:bg-[#0C4A6E]/35", iso: "qual_shortcuts" as IsoIconName },
                ];
                const cardTheme = pastelThemes[idx % pastelThemes.length]!;

                return (
                  <article
                    key={mock.id}
                    data-tour={idx === 0 ? "qf-actions" : undefined}
                    className="group rounded-2xl border border-[var(--ink)]/20 bg-[var(--surface)] shadow-[var(--sh-sm)] hover:shadow-[var(--sh)] hover:border-[#4F46E5]/60 transition-[border-color,box-shadow] duration-150 overflow-hidden flex flex-col"
                  >
                    {/* Split-Pane Tactile Pastel Header Strip */}
                    <div
                      className={`px-4 py-2.5 border-b border-[var(--line-soft)] flex flex-wrap items-center justify-between gap-2 ${cardTheme.header}`}
                    >
                      <div className="flex flex-wrap items-center gap-2 min-w-0">
                        <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-[var(--ink)]/15 bg-[var(--surface)] shadow-2xs shrink-0">
                          <RoleLoopIsoIcon name={cardTheme.iso} size={18} />
                        </span>
                        <span className="inline-flex items-center rounded-full border border-[var(--ink)]/15 bg-[var(--surface)] px-2.5 py-0.5 font-mono text-[11px] font-extrabold text-[var(--ink)]">
                          Mock #{mock.mockNumber}
                        </span>
                        <span className="inline-flex items-center rounded-full bg-[var(--surface)]/80 border border-[var(--line-mid)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--ink-2)] truncate max-w-[190px]">
                          {mock.companyPattern}
                        </span>
                      </div>

                      {saved ? (
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-extrabold tabular-nums ${
                            isQualified
                              ? "bg-emerald-600 text-white"
                              : "bg-amber-500 text-[#111]"
                          }`}
                        >
                          {isQualified ? (
                            <CheckCircle2 className="h-3 w-3 shrink-0" />
                          ) : (
                            <AlertTriangle className="h-3 w-3 shrink-0" />
                          )}
                          {isQualified ? `Passed · ${saved.score}/${saved.total}` : `${saved.score}/${saved.total}`}
                        </span>
                      ) : locked ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[var(--surface)] border border-[var(--line-mid)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--ink-2)]">
                          <Lock className="h-3 w-3" />
                          Pro
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[var(--surface)] border border-emerald-500/35 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
                          <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                          Ready
                        </span>
                      )}
                    </div>

                    <div className="p-3.5 sm:p-5 flex-1 flex flex-col justify-between gap-4">
                      <div className="space-y-3">

                        {/* Title & Description */}
                        <div className="space-y-1">
                          <h2 className="text-base font-bold text-[var(--ink)] leading-snug group-hover:text-[#4F46E5] dark:group-hover:text-[#A5B4FC] transition-colors">
                            {mock.title}
                          </h2>
                          <p className="text-xs text-[var(--ink-2)] leading-relaxed line-clamp-2">
                            {mock.subtitle}
                          </p>
                        </div>

                        {/* Metadata Chips */}
                        <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-medium text-[var(--ink-2)]">
                          <span className="inline-flex items-center gap-1 rounded-lg bg-[var(--paper-2)] px-2.5 py-1 font-mono tabular-nums">
                            {totalQs} MCQs
                          </span>
                          <span className="inline-flex items-center gap-1 rounded-lg bg-[var(--paper-2)] px-2.5 py-1 font-mono tabular-nums">
                            <Clock className="h-3 w-3 text-[var(--ink-3)]" />
                            {mock.durationMinutes} min
                          </span>
                          <span className="inline-flex items-center gap-1 rounded-lg bg-[var(--paper-2)] px-2.5 py-1 font-mono tabular-nums">
                            {passPct}% Pass
                          </span>
                        </div>

                        {/* Best Score Progress Bar */}
                        <div className="space-y-1.5 pt-0.5">
                          <div className="flex items-center justify-between gap-2 text-[11px]">
                            <span className="font-semibold text-[var(--ink-2)]">{focusLabel}</span>
                            {saved && (
                              <span className="font-mono text-[10.5px] text-[var(--ink-3)] tabular-nums">
                                {formatTimer(saved.timeSpentSec)}
                              </span>
                            )}
                          </div>
                          <div className="h-1.5 w-full rounded-full bg-[var(--paper-2)] overflow-hidden">
                            <div
                              className={`h-full rounded-full transition-[width] duration-250 ease-[cubic-bezier(0.23,1,0.32,1)] ${
                                isQualified
                                  ? "bg-emerald-500"
                                  : saved
                                    ? "bg-[#4F46E5]"
                                    : "bg-transparent"
                              }`}
                              style={{
                                width: saved ? `${Math.max(progressWidth, 4)}%` : "0%",
                              }}
                            />
                          </div>
                        </div>
                      </div>

                      {/* Card Footer Actions */}
                      <div className="pt-3 border-t border-[var(--line-soft)] flex flex-wrap items-center justify-between gap-2">
                        {locked ? (
                          <Link
                            href="/pricing?upgrade=pro"
                            className="w-full inline-flex items-center justify-center gap-1.5 min-h-[40px] sm:min-h-0 sm:h-9 px-4 rounded-xl bg-[#4F46E5] hover:bg-[#4338CA] text-white text-xs font-semibold shadow-sm active:scale-[0.98] transition-[background-color,transform] no-underline"
                          >
                            <Lock className="h-3.5 w-3.5" />
                            Unlock Pro &rarr;
                          </Link>
                        ) : (
                          <>
                            <div className="flex items-center gap-1.5">
                              {saved && (
                                <button
                                  type="button"
                                  onClick={() => openReview(mock)}
                                  className="inline-flex items-center gap-1.5 h-9 px-3 rounded-xl border border-[var(--line-soft)] bg-[var(--surface)] hover:bg-[var(--paper-2)] hover:border-[#4F46E5]/35 text-xs font-semibold text-[var(--ink)] transition-colors cursor-pointer"
                                >
                                  <BookOpen className="h-3.5 w-3.5 text-[var(--ink-3)]" />
                                  Review Answers
                                </button>
                              )}
                              {saved && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    void navigator.clipboard?.writeText(shareTxt).catch(() => {});
                                    setCopiedShareId(mock.id);
                                    setTimeout(() => setCopiedShareId(null), 2000);
                                  }}
                                  title="Copy score card"
                                  aria-label={`Share score card for Mock #${mock.mockNumber}`}
                                  className="inline-flex items-center justify-center h-9 w-9 rounded-xl border border-[var(--line-soft)] bg-[var(--surface)] hover:bg-[var(--paper-2)] text-[var(--ink-2)] hover:text-[#4F46E5] transition-colors cursor-pointer"
                                >
                                  {isCopied ? (
                                    <Check className="h-3.5 w-3.5 text-emerald-600" />
                                  ) : (
                                    <Share2 className="h-3.5 w-3.5" />
                                  )}
                                </button>
                              )}
                            </div>

                            <button
                              type="button"
                              onClick={() => startMockTest(mock)}
                              className={`inline-flex items-center justify-center gap-1.5 min-h-[44px] lg:min-h-0 lg:h-9 px-4 rounded-xl bg-[#4F46E5] hover:bg-[#4338CA] text-white text-xs font-semibold shadow-sm active:scale-[0.98] transition-[background-color,transform] cursor-pointer whitespace-nowrap ${
                                saved ? "w-full xl:w-auto" : "w-full sm:w-auto sm:ml-auto"
                              }`}
                            >
                              <Play className="h-3.5 w-3.5 fill-current" />
                              {saved
                                ? strictOaMode
                                  ? "Retake in Strict OA Mode"
                                  : "Retake Test"
                                : strictOaMode
                                  ? "Start Strict OA Mode"
                                  : "Start Qualifier Test"}
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </section>
              )}
            </>
            )}

            {/* Weak-Spots Spaced Repetition Card (shown below grid on All / Aptitude / Technical) */}
            {mockFilter !== "weak" && mockFilter !== "shortcuts" && (
              <section className="rounded-2xl border border-[var(--line-soft)] bg-[var(--surface)] p-4 sm:p-5 shadow-[var(--sh-sm)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-bold text-[var(--ink)]">
                      Weak Spots · Spaced Repetition Queue
                    </span>
                    <span className="rounded-full bg-[var(--paper-2)] border border-[var(--line-soft)] px-2.5 py-0.5 font-mono text-[10.5px] font-semibold text-[var(--ink-2)] tabular-nums">
                      {qualReviewSplit.active.length} Queued · {qualReviewSplit.day3Count} Day-3 · {qualReviewSplit.day7Count} Day-7 · {qualReviewSplit.mastered.length} Mastered
                    </span>
                  </div>
                  <p className="text-xs text-[var(--ink-2)]">
                    Missed MCQs automatically queue here for Day-3 and Day-7 re-drills so you lock in accuracy before real assessments.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={qualWeakItems.length === 0}
                  onClick={() => {
                    setWeakDrillIdx(0);
                    setWeakDrillSelected(null);
                    setWeakDrillOpen(true);
                  }}
                  className={`inline-flex items-center justify-center gap-1.5 min-h-[40px] sm:min-h-0 sm:h-9 px-4 rounded-xl text-xs font-semibold active:scale-[0.98] transition-[background-color,color,transform] shrink-0 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                    qualWeakItems.length > 0
                      ? "bg-[#4F46E5] hover:bg-[#4338CA] text-white shadow-sm"
                      : "border border-[var(--line-soft)] bg-[var(--paper-2)] text-[var(--ink-3)]"
                  }`}
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  {qualWeakItems.length > 0
                    ? `Drill Weak Spots (${qualWeakItems.length} Qs)`
                    : "0 Weak MCQs Queued"}
                </button>
              </section>
            )}
          </>
        )}

        {view === "exam" && (
          <div className="space-y-4">
            {/* Sticky Timed Exam Bar */}
            <div className="sticky top-[calc(var(--header-height)+env(safe-area-inset-top,0px))] z-30 rounded-2xl border border-[var(--line-soft)] bg-[var(--surface)] px-3.5 sm:px-4 py-2 sm:py-3 shadow-[var(--sh)] flex flex-col lg:flex-row lg:items-center justify-between gap-2.5 sm:gap-3">
              <div className="flex items-center justify-between gap-2 min-w-0">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="inline-flex items-center rounded-md bg-[#4F46E5]/10 dark:bg-[#6366F1]/20 px-2 py-0.5 font-mono text-[10.5px] font-bold text-[#4F46E5] dark:text-[#A5B4FC] shrink-0">
                      Mock #{activeMock.mockNumber}
                    </span>
                    <span className="text-xs sm:text-sm font-bold text-[var(--ink)] truncate">
                      {activeMock.title}
                    </span>
                  </div>
                  <p className="font-mono text-[11px] text-[var(--ink-3)] mt-0.5 tabular-nums">
                    Answered {answeredTotal}/{activeMock.questions.length} · Pass {activeMock.passingScore}/{activeMock.questions.length}
                  </p>
                </div>

                {/* Mobile Timer Pill */}
                <span
                  aria-label="Exam countdown timer"
                  className={`inline-flex lg:hidden items-center gap-1.5 rounded-xl border px-2.5 py-1 font-mono text-xs font-bold tabular-nums shrink-0 ${
                    secondsLeft <= 180
                      ? "border-rose-500/40 bg-rose-500/10 text-rose-600 dark:text-rose-300 animate-pulse"
                      : secondsLeft <= 600
                        ? "border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300"
                        : "border-[#4F46E5]/25 bg-[#4F46E5]/10 text-[#4F46E5] dark:text-[#A5B4FC]"
                  }`}
                >
                  <Clock className="h-3.5 w-3.5" />
                  {strictOaMode
                    ? `${oaSection === "aptitude" ? "Sec A" : "Sec B"} ${formatTimer(oaSectionSecs)}`
                    : formatTimer(secondsLeft)}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {strictOaMode && (
                  <span
                    aria-label={`Proctor · ${tabSwitchCount} Switches`}
                    className={`inline-flex items-center gap-1 rounded-lg border px-2 sm:px-2.5 py-1 font-mono text-[10.5px] font-semibold ${
                      tabSwitchCount > 0
                        ? "border-rose-500/35 bg-rose-500/10 text-rose-600 dark:text-rose-300"
                        : "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                    }`}
                  >
                    <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
                    <span className="sm:hidden">{tabSwitchCount} sw</span>
                    <span className="hidden sm:inline">Proctor · {tabSwitchCount} Switches</span>
                  </span>
                )}

                <div className="inline-flex rounded-xl border border-[var(--line-soft)] bg-[var(--paper-2)] p-0.5 text-[11px] font-semibold">
                  <button
                    type="button"
                    aria-label="Aptitude (1–15)"
                    disabled={strictOaMode && oaSection === "coding"}
                    onClick={() => setQIdx(0)}
                    className={`inline-flex items-center justify-center min-h-[40px] sm:h-8 px-2.5 py-1 rounded-lg transition-colors disabled:opacity-45 cursor-pointer ${
                      qIdx < 15
                        ? "bg-[var(--surface)] text-[#4F46E5] dark:text-[#A5B4FC] shadow-xs"
                        : "text-[var(--ink-2)] hover:text-[var(--ink)]"
                    }`}
                  >
                    <span className="sm:hidden">1–15</span>
                    <span className="hidden sm:inline">Aptitude (1–15)</span>
                  </button>
                  <button
                    type="button"
                    aria-label={
                      strictOaMode && oaSection === "aptitude"
                        ? "Lock & Enter Coding"
                        : "Coding (16–30)"
                    }
                    onClick={() => {
                      if (strictOaMode && oaSection === "aptitude") {
                        setOaSection("coding");
                        setOaSectionSecs(25 * 60);
                      }
                      setQIdx(15);
                    }}
                    className={`inline-flex items-center justify-center min-h-[40px] sm:h-8 px-2.5 py-1 rounded-lg transition-colors cursor-pointer ${
                      qIdx >= 15
                        ? "bg-[var(--surface)] text-[#4F46E5] dark:text-[#A5B4FC] shadow-xs"
                        : "text-[var(--ink-2)] hover:text-[var(--ink)]"
                    }`}
                  >
                    <span className="sm:hidden">
                      {strictOaMode && oaSection === "aptitude" ? "Lock 16–30" : "16–30"}
                    </span>
                    <span className="hidden sm:inline">
                      {strictOaMode && oaSection === "aptitude"
                        ? "Lock & Enter Coding"
                        : "Coding (16–30)"}
                    </span>
                  </button>
                </div>

                {/* Desktop Timer Pill */}
                <span
                  aria-label="Exam countdown timer desktop"
                  className={`hidden lg:inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 font-mono text-xs font-bold tabular-nums ${
                    secondsLeft <= 180
                      ? "border-rose-500/40 bg-rose-500/10 text-rose-600 dark:text-rose-300 animate-pulse"
                      : secondsLeft <= 600
                        ? "border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300"
                        : "border-[#4F46E5]/25 bg-[#4F46E5]/10 text-[#4F46E5] dark:text-[#A5B4FC]"
                  }`}
                >
                  <Clock className="h-3.5 w-3.5" />
                  {strictOaMode
                    ? `${oaSection === "aptitude" ? "Sec A" : "Sec B"} ${formatTimer(oaSectionSecs)}`
                    : formatTimer(secondsLeft)}
                </span>

                <div className="flex w-full sm:w-auto items-center gap-1.5 sm:gap-2">
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={handleSubmitExam}
                    className="flex-1 sm:flex-none inline-flex items-center justify-center min-h-[44px] lg:min-h-0 lg:h-8 px-3.5 rounded-xl bg-[#4F46E5] hover:bg-[#4338CA] disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs font-semibold shadow-sm transition-colors cursor-pointer"
                  >
                    {submitting ? "Submitting..." : "Submit Test"}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      exitFullscreenSafe();
                      setView("list");
                    }}
                    className="inline-flex items-center justify-center min-h-[44px] lg:min-h-0 lg:h-8 px-3 rounded-xl border border-[var(--line-soft)] bg-[var(--surface)] hover:bg-[var(--paper-2)] text-xs font-semibold text-[var(--ink-2)] transition-colors cursor-pointer shrink-0"
                  >
                    Exit
                  </button>
                </div>
              </div>
            </div>

            {/* Mobile Question Map Drawer Toggle (360px safe) */}
            <div className="flex lg:hidden">
              <button
                type="button"
                onClick={() => setMobilePaletteOpen((prev) => !prev)}
                className="w-full flex items-center justify-between gap-2 h-10 px-3.5 rounded-xl border border-[var(--line-soft)] bg-[var(--surface)] shadow-[var(--sh-sm)] text-xs font-semibold text-[var(--ink)] cursor-pointer"
              >
                <span className="inline-flex items-center gap-2">
                  <LayoutGrid className="h-3.5 w-3.5 text-[#4F46E5]" />
                  Question Map ({answeredTotal}/{activeMock.questions.length} Done)
                </span>
                <span className="inline-flex items-center gap-1 font-mono text-[11px] text-[var(--ink-3)]">
                  {mobilePaletteOpen ? "Hide" : "Jump Q1–30"}
                  {mobilePaletteOpen ? (
                    <ChevronUp className="h-3.5 w-3.5" />
                  ) : (
                    <ChevronDown className="h-3.5 w-3.5" />
                  )}
                </span>
              </button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
              {/* Main Active Question Workbench */}
              <div className="lg:col-span-8 min-w-0">
                <div
                  className="rounded-2xl border border-[var(--line-soft)] bg-[var(--surface)] p-3.5 sm:p-6 shadow-[var(--sh-sm)] space-y-4 sm:space-y-5"
                  data-tour="qf-launcher"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[var(--line-soft)]">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`inline-flex items-center rounded-md px-2.5 py-0.5 text-[11px] font-bold ${
                          currentQuestion.section === "aptitude"
                            ? "bg-[#4F46E5]/10 text-[#4F46E5] dark:bg-[#6366F1]/20 dark:text-[#A5B4FC]"
                            : "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                        }`}
                      >
                        {currentQuestion.section === "aptitude"
                          ? "Section A · Aptitude"
                          : "Section B · Technical & CS"}
                      </span>
                      <span className="inline-flex items-center rounded-md bg-[var(--paper-2)] border border-[var(--line-soft)] px-2 py-0.5 text-[11px] font-medium text-[var(--ink-2)]">
                        {currentQuestion.topic}
                      </span>
                      <span className="inline-flex items-center rounded-md bg-[var(--paper-2)] px-2 py-0.5 text-[11px] font-medium text-[var(--ink-3)]">
                        {currentQuestion.companyTag}
                      </span>
                    </div>
                    <span className="font-mono text-xs font-bold text-[var(--ink-2)] tabular-nums">
                      Q{qIdx + 1} / {activeMock.questions.length}
                    </span>
                  </div>

                  <div className="space-y-4">
                    <h2 className="text-sm sm:text-base font-bold text-[var(--ink)] leading-relaxed">
                      {currentQuestion.prompt}
                    </h2>

                    {currentQuestion.codeSnippet && (
                      <pre className="rounded-xl border border-slate-800 bg-[#0F172A] p-3.5 font-mono text-xs text-slate-100 overflow-x-auto leading-relaxed rl-code-scroll whitespace-pre-wrap break-words [overflow-wrap:anywhere]">
                        {currentQuestion.codeSnippet}
                      </pre>
                    )}

                    {/* Clean MCQ Option Cards with Deep Indigo Selected State */}
                    <div className="space-y-2.5 pt-1">
                      {currentQuestion.options.map((opt, optIdx) => {
                        const letter = ["A", "B", "C", "D"][optIdx]!;
                        const selected = answers[currentQuestion.id] === optIdx;
                        return (
                          <button
                            key={optIdx}
                            type="button"
                            onClick={() =>
                              setAnswers((prev) => ({
                                ...prev,
                                [currentQuestion.id]: optIdx,
                              }))
                            }
                            className={`w-full text-left rounded-xl border p-3.5 flex items-start gap-3 transition-[background-color,border-color,color] duration-150 cursor-pointer ${
                              selected
                                ? "border-[#4F46E5] bg-[#4F46E5]/[0.07] dark:bg-[#6366F1]/15 shadow-xs ring-1 ring-[#4F46E5]/30"
                                : "border-[var(--line-soft)] bg-[var(--surface)] hover:border-[#4F46E5]/40 hover:bg-[var(--paper-2)]/60"
                            }`}
                          >
                            <span
                              className={`h-6 w-6 rounded-full font-mono text-xs font-bold flex items-center justify-center shrink-0 transition-colors ${
                                selected
                                  ? "bg-[#4F46E5] text-white"
                                  : "bg-[var(--paper-2)] border border-[var(--line-mid)] text-[var(--ink-2)]"
                              }`}
                            >
                              {letter}
                            </span>
                            <span className="text-xs sm:text-sm font-medium text-[var(--ink)] leading-snug pt-0.5 break-words min-w-0">
                              {opt}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Bottom Question Navigation */}
                  <div className="pt-4 border-t border-[var(--line-soft)] flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        disabled={qIdx === 0}
                        onClick={() => setQIdx((p) => Math.max(0, p - 1))}
                        className="inline-flex items-center min-h-[40px] sm:min-h-0 sm:h-9 px-3 rounded-xl border border-[var(--line-soft)] bg-[var(--surface)] hover:bg-[var(--paper-2)] disabled:opacity-45 text-xs font-semibold text-[var(--ink)] active:scale-[0.98] transition-colors cursor-pointer"
                      >
                        &larr; Previous
                      </button>
                      <button
                        type="button"
                        aria-label="Mark for Review"
                        onClick={() =>
                          setMarkedIds((prev) => ({
                            ...prev,
                            [currentQuestion.id]: !prev[currentQuestion.id],
                          }))
                        }
                        className={`inline-flex items-center gap-1.5 min-h-[40px] sm:h-9 px-3 rounded-xl border text-xs font-semibold transition-colors cursor-pointer ${
                          markedIds[currentQuestion.id]
                            ? "border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300"
                            : "border-[var(--line-soft)] bg-[var(--surface)] hover:bg-[var(--paper-2)] text-[var(--ink-2)]"
                        }`}
                      >
                        <Flag className="h-3.5 w-3.5" />
                        {markedIds[currentQuestion.id] ? (
                          "Marked"
                        ) : (
                          <>
                            <span className="sm:hidden">Mark</span>
                            <span className="hidden sm:inline">Mark for Review</span>
                          </>
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setAnswers((prev) => {
                            const next = { ...prev };
                            delete next[currentQuestion.id];
                            return next;
                          })
                        }
                        className="inline-flex items-center min-h-[40px] sm:h-9 px-3 rounded-xl border border-[var(--line-soft)] bg-[var(--surface)] hover:bg-[var(--paper-2)] text-xs font-semibold text-[var(--ink-3)] hover:text-[var(--ink)] transition-colors cursor-pointer"
                      >
                        Clear
                      </button>
                    </div>

                    {qIdx < activeMock.questions.length - 1 ? (
                      <button
                        type="button"
                        onClick={() =>
                          setQIdx((p) => Math.min(activeMock.questions.length - 1, p + 1))
                        }
                        className="inline-flex items-center justify-center h-11 sm:h-9 w-full sm:w-auto px-4 rounded-xl bg-[#4F46E5] hover:bg-[#4338CA] text-white text-xs font-semibold shadow-sm transition-colors cursor-pointer"
                      >
                        Save &amp; Next &rarr;
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={submitting}
                        onClick={handleSubmitExam}
                        className="inline-flex items-center justify-center h-11 sm:h-9 w-full sm:w-auto px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs font-semibold shadow-sm transition-colors cursor-pointer"
                      >
                        {submitting ? "Submitting..." : "Finish & Submit Test →"}
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {/* Right Question Map Panel (Sticky on Desktop, Drawer on Mobile) */}
              <aside
                className={`lg:col-span-4 min-w-0 lg:sticky lg:top-[132px] ${
                  mobilePaletteOpen ? "block" : "hidden lg:block"
                }`}
              >
                <div className="rounded-2xl border border-[var(--line-soft)] bg-[var(--surface)] p-4 shadow-[var(--sh-sm)] space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[var(--ink)] flex items-center gap-1.5">
                      <LayoutGrid className="h-3.5 w-3.5 text-[#4F46E5]" />
                      Question Map
                    </span>
                    <span className="font-mono text-[11px] font-semibold text-[var(--ink-3)] tabular-nums">
                      {answeredTotal}/{activeMock.questions.length} Done
                    </span>
                  </div>

                  <div className="space-y-2">
                    <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-[var(--ink-3)]">
                      Section A · Aptitude (1–15)
                    </p>
                    <div className="grid grid-cols-5 gap-1.5">
                      {activeMock.questions.slice(0, 15).map((item, idx) => {
                        const isAns = typeof answers[item.id] === "number";
                        const isRev = Boolean(markedIds[item.id]);
                        const isCur = idx === qIdx;
                        const lockedSec = strictOaMode && oaSection === "coding";
                        return (
                          <button
                            key={item.id}
                            type="button"
                            disabled={lockedSec}
                            onClick={() => {
                              setQIdx(idx);
                              setMobilePaletteOpen(false);
                            }}
                            className={`min-h-[40px] sm:h-8 rounded-lg border font-mono text-xs font-bold transition-[background-color,border-color,color] duration-150 cursor-pointer disabled:opacity-40 ${
                              isRev
                                ? "border-amber-500/40 bg-amber-500/15 text-amber-800 dark:text-amber-200"
                                : isAns
                                  ? "border-emerald-500/35 bg-emerald-500/15 text-emerald-800 dark:text-emerald-200"
                                  : "border-[var(--line-soft)] bg-[var(--paper-2)] text-[var(--ink-2)] hover:border-[#4F46E5]/40"
                            } ${isCur ? "ring-2 ring-[#4F46E5] ring-offset-1 ring-offset-[var(--surface)]" : ""}`}
                          >
                            {idx + 1}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="space-y-2 pt-2 border-t border-[var(--line-soft)]">
                    <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-[var(--ink-3)]">
                      Section B · Technical &amp; CS (16–30)
                    </p>
                    <div className="grid grid-cols-5 gap-1.5">
                      {activeMock.questions.slice(15, 30).map((item, offset) => {
                        const idx = 15 + offset;
                        const isAns = typeof answers[item.id] === "number";
                        const isRev = Boolean(markedIds[item.id]);
                        const isCur = idx === qIdx;
                        return (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => {
                              if (strictOaMode && oaSection === "aptitude") {
                                setOaSection("coding");
                                setOaSectionSecs(25 * 60);
                              }
                              setQIdx(idx);
                              setMobilePaletteOpen(false);
                            }}
                            className={`min-h-[40px] sm:h-8 rounded-lg border font-mono text-xs font-bold transition-[background-color,border-color,color] duration-150 cursor-pointer ${
                              isRev
                                ? "border-amber-500/40 bg-amber-500/15 text-amber-800 dark:text-amber-200"
                                : isAns
                                  ? "border-emerald-500/35 bg-emerald-500/15 text-emerald-800 dark:text-emerald-200"
                                  : "border-[var(--line-soft)] bg-[var(--paper-2)] text-[var(--ink-2)] hover:border-[#4F46E5]/40"
                            } ${isCur ? "ring-2 ring-[#4F46E5] ring-offset-1 ring-offset-[var(--surface)]" : ""}`}
                          >
                            {idx + 1}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-3 pt-2.5 border-t border-[var(--line-soft)] text-[10.5px] font-medium text-[var(--ink-3)]">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-2.5 w-2.5 rounded-sm bg-emerald-500/30 border border-emerald-500/50" />
                      Answered
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-2.5 w-2.5 rounded-sm bg-amber-500/30 border border-amber-500/50" />
                      Review
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-2.5 w-2.5 rounded-sm bg-[var(--paper-2)] border border-[var(--line-mid)]" />
                      Unanswered
                    </span>
                  </div>
                </div>
              </aside>
            </div>
          </div>
        )}

        {view === "review" && (
          <div className="space-y-4">
            {/* Executive Scorecard Summary */}
            <div className="rl-hero-grain rounded-2xl border border-white/10 bg-gradient-to-br from-[#1B1B4B] via-[#232163] to-[#312E81] text-white p-3.5 sm:p-6 shadow-[var(--sh-lg)]">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div className="space-y-2 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                        reviewEval.qualified
                          ? "bg-emerald-400/20 text-emerald-200 border border-emerald-400/30"
                          : "bg-amber-400/20 text-amber-200 border border-amber-400/30"
                      }`}
                    >
                      {reviewEval.qualified ? "QUALIFIED ✓" : "BELOW CUTOFF — KEEP PRACTICING"}
                    </span>
                    <span className="inline-flex items-center rounded-full bg-white/10 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-indigo-100">
                      Mock #{activeMock.mockNumber}
                    </span>
                  </div>
                  <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-white flex items-center gap-2">
                    <Award className="h-5 w-5 text-indigo-300 shrink-0" />
                    <span className="break-words">
                      {activeMock.title} — {reviewEval.score}/{reviewEval.total} ({reviewEval.percentage}%)
                    </span>
                  </h1>
                  <p className="text-xs text-indigo-200/90">
                    Aptitude {reviewEval.aptitudeScore}/{reviewEval.aptitudeTotal} · Technical &amp; CS{" "}
                    {reviewEval.codingScore}/{reviewEval.codingTotal} · Pass Cutoff:{" "}
                    {activeMock.passingScore}/{reviewEval.total}
                    {savingNotice ? ` · ${savingNotice}` : ""}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {reviewAttempt && (() => {
                    const shareTxt = buildQualifierShareCardText({
                      mockNumber: activeMock.mockNumber,
                      title: activeMock.title,
                      score: reviewAttempt.score,
                      total: reviewAttempt.total,
                      qualified: reviewAttempt.qualified,
                      aptitudeScore: reviewAttempt.aptitudeScore,
                      codingScore: reviewAttempt.codingScore,
                    });
                    return (
                      <>
                        <a
                          href={buildQualifierWhatsAppUrl(shareTxt)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 h-9 px-3 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-xs font-semibold text-white transition-colors no-underline"
                        >
                          WhatsApp
                        </a>
                        <a
                          href={buildAchievementLinkedInUrl(shareTxt)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 h-9 px-3 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-xs font-semibold text-white transition-colors no-underline"
                        >
                          LinkedIn
                        </a>
                      </>
                    );
                  })()}
                  <button
                    type="button"
                    onClick={() => setView("list")}
                    className="inline-flex items-center h-9 px-3.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-xs font-semibold text-white transition-colors cursor-pointer"
                  >
                    &larr; All Mocks
                  </button>
                  <button
                    type="button"
                    onClick={() => startMockTest(activeMock)}
                    className="inline-flex items-center gap-1.5 h-9 px-4 rounded-xl bg-white text-[#1B1B4B] hover:bg-indigo-50 text-xs font-bold shadow-sm transition-colors cursor-pointer"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Retake Mock #{activeMock.mockNumber}
                  </button>
                </div>
              </div>
            </div>

            {/* Review Filters */}
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: "all", label: "All 30 Questions" },
                  { id: "wrong", label: "Wrong / Unanswered" },
                  { id: "aptitude", label: "Aptitude (15)" },
                  { id: "coding", label: "Technical & CS (15)" },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setReviewFilter(tab.id)}
                  className={`min-h-[40px] sm:min-h-0 sm:h-8 px-3 rounded-full text-xs font-semibold active:scale-[0.98] transition-[background-color,border-color,color,transform] duration-150 cursor-pointer ${
                    reviewFilter === tab.id
                      ? "bg-[#4F46E5] text-white shadow-sm"
                      : "bg-[var(--surface)] border border-[var(--line-soft)] text-[var(--ink-2)] hover:text-[var(--ink)]"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {/* Detailed Step-by-Step Explanations */}
            <div className="space-y-3">
              {filteredReviewQuestions.length === 0 ? (
                <div className="rounded-2xl border border-[var(--line-soft)] bg-[var(--surface)] p-6 text-center space-y-2 shadow-[var(--sh-sm)]">
                  <ShieldCheck className="h-6 w-6 mx-auto text-emerald-600" />
                  <p className="text-sm font-bold text-[var(--ink)]">
                    Zero wrong answers in this section!
                  </p>
                </div>
              ) : (
                filteredReviewQuestions.map(({ q, num, chosen, sol }) => {
                  const isCorrect = sol ? chosen === sol.answerIndex : false;
                  return (
                    <div
                      key={q.id}
                      className="rounded-2xl border border-[var(--line-soft)] bg-[var(--surface)] p-4 sm:p-5 shadow-[var(--sh-sm)] space-y-3"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className={`inline-flex items-center rounded-full border px-2.5 py-0.5 font-mono text-[10.5px] font-bold ${
                              isCorrect
                                ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                                : "border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-300"
                            }`}
                          >
                            Q{num} · {isCorrect ? "Correct ✓" : chosen === undefined ? "Skipped" : "Wrong ✕"}
                          </span>
                          <span className="inline-flex items-center rounded-md bg-[var(--paper-2)] px-2 py-0.5 text-[11px] font-medium text-[var(--ink-2)]">
                            {q.section === "aptitude" ? "Aptitude" : "Technical & CS"}
                          </span>
                          <span className="font-mono text-[11px] text-[var(--ink-3)]">
                            {q.topic} · {q.companyTag}
                          </span>
                        </div>
                        {!isCorrect && (
                          <button
                            type="button"
                            disabled={mcqTutorLoadingId === q.id}
                            onClick={async () => {
                              setMcqTutorLoadingId(q.id);
                              try {
                                const res = await fetch("/api/ai-tutor", {
                                  method: "POST",
                                  headers: { "Content-Type": "application/json" },
                                  body: JSON.stringify({
                                    mode: "explain_mcq",
                                    topicId: q.id,
                                    title: q.topic,
                                    prompt: q.prompt,
                                    chosenOption:
                                      chosen !== undefined ? q.options[chosen] : "Skipped",
                                    correctOption: sol ? q.options[sol.answerIndex] : "Review Answer",
                                    fallbackAnalogy: sol?.explanation ?? "Review the question stem carefully.",
                                  }),
                                });
                                if (res.ok) {
                                  const d = (await res.json()) as {
                                    source?: string;
                                    aiSource?: ClientAiSource;
                                    personalKeyError?: { code: string; message: string };
                                    reply?: { headline: string; analogy: string; examples: Array<{ label: string; detail: string }>; commonMistake: string };
                                  };
                                  if (d.reply) {
                                    setMcqTutorByQ((p) => ({
                                      ...p,
                                      [q.id]: {
                                        ...d.reply!,
                                        source: d.source,
                                        aiSource: d.aiSource ?? (d.source === "groq" ? "cloud_pool" : "builtin"),
                                        personalKeyError: d.personalKeyError ?? null,
                                      },
                                    }));
                                  }
                                }
                              } finally {
                                setMcqTutorLoadingId(null);
                              }
                            }}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--line-soft)] bg-[var(--paper-2)] hover:border-[#4F46E5]/40 px-2.5 py-1 text-[11px] font-semibold text-[var(--ink)] cursor-pointer transition-colors"
                          >
                            {mcqTutorLoadingId === q.id ? (
                              <Loader2 className="h-3 w-3 animate-spin" />
                            ) : (
                              <Sparkles className="h-3 w-3 text-[#4F46E5]" />
                            )}
                            {mcqTutorLoadingId === q.id ? "Explaining..." : "Explain Simpler (AI)"}
                          </button>
                        )}
                      </div>

                      <p className="text-sm font-bold text-[var(--ink)] leading-relaxed">{q.prompt}</p>
                      {q.codeSnippet && (
                        <pre className="rounded-xl border border-slate-800 bg-[#0F172A] p-3 font-mono text-xs text-slate-100 overflow-x-auto rl-code-scroll whitespace-pre-wrap break-words [overflow-wrap:anywhere]">
                          {q.codeSnippet}
                        </pre>
                      )}

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                        {q.options.map((opt, oIdx) => {
                          const letter = ["A", "B", "C", "D"][oIdx]!;
                          const isAns = sol ? oIdx === sol.answerIndex : false;
                          const isPickedWrong = Boolean(sol && oIdx === chosen && !isCorrect);
                          return (
                            <div
                              key={oIdx}
                              className={`rounded-xl border p-2.5 flex items-center gap-2 ${
                                isAns
                                  ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-900 dark:text-emerald-200 font-semibold"
                                  : isPickedWrong
                                    ? "border-rose-500/40 bg-rose-500/10 text-rose-800 dark:text-rose-200 font-semibold"
                                    : "border-[var(--line-soft)] bg-[var(--paper-2)]/60 text-[var(--ink-2)]"
                              }`}
                            >
                              {isAns ? (
                                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                              ) : isPickedWrong ? (
                                <XCircle className="h-3.5 w-3.5 text-rose-600 dark:text-rose-400 shrink-0" />
                              ) : (
                                <span className="font-mono font-bold text-[11px] w-4 text-center shrink-0 text-[var(--ink-3)]">
                                  {letter}
                                </span>
                              )}
                              <span className="break-words min-w-0">{opt}</span>
                            </div>
                          );
                        })}
                      </div>

                      <div className="rounded-xl border-l-4 border-[#4F46E5] bg-[var(--paper-2)] px-3.5 py-2.5 text-xs text-[var(--ink)] leading-relaxed">
                        <strong className="text-[#4F46E5] dark:text-[#A5B4FC]">Solution:</strong>{" "}
                        {sol?.explanation ?? "Loading verified solution..."}
                      </div>
                      {mcqTutorByQ[q.id] && (
                        <div className="rounded-xl border border-[var(--line-soft)] bg-[var(--surface)] px-3.5 py-2.5 text-xs space-y-1">
                          <div className="flex items-center justify-between gap-2">
                            <strong className="text-[var(--ink)]">{mcqTutorByQ[q.id]!.headline}</strong>
                            <AiSourceBadge
                              aiSource={mcqTutorByQ[q.id]!.aiSource ?? (mcqTutorByQ[q.id]!.source === "groq" ? "cloud_pool" : mcqTutorByQ[q.id]!.source === "personal_key" ? "personal_key" : "builtin")}
                              personalKeyError={mcqTutorByQ[q.id]!.personalKeyError}
                              compact
                            />
                          </div>
                          <p className="text-[var(--ink-2)]">{mcqTutorByQ[q.id]!.analogy}</p>
                          {mcqTutorByQ[q.id]!.examples.map((ex) => (
                            <p key={ex.label} className="text-[var(--ink-2)]">
                              <strong className="text-[var(--ink)]">{ex.label}:</strong> {ex.detail}
                            </p>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}
      </div>
      <LeaderboardModal
        open={leaderboardOpen}
        onClose={() => setLeaderboardOpen(false)}
      />

      {weakDrillOpen && (() => {
        const qualQueueItems = splitReviewQueue(wrongQueue).active.filter(
          (i) => i.source === "qualifier"
        );
        const drillQuestions = qualQueueItems
          .map((item) => ({
            item,
            q: allRedactedQuestions.find((qq) => qq.id === item.id),
          }))
          .filter((pair): pair is { item: SpacedRepetitionItem; q: RedactedQualifierQuestion } =>
            Boolean(pair.q)
          );
        const currentPair = drillQuestions[weakDrillIdx] ?? drillQuestions[0];
        const currentWeakSol = currentPair ? solutionsByQ[currentPair.q.id] : undefined;
        return (
          <div
            ref={weakDrillDialogRef}
            tabIndex={-1}
            role="dialog"
            aria-modal="true"
            aria-label="Weak-Spots Spaced Repetition Drill"
            onClick={(e) => {
              if (e.target === e.currentTarget) setWeakDrillOpen(false);
            }}
            className="fixed inset-0 z-[75] bg-slate-950/65 backdrop-blur-xs flex items-start sm:items-center justify-center p-3 sm:p-5 overflow-y-auto"
          >
            <div className="w-full max-w-2xl max-h-[calc(100dvh-1.5rem)] overflow-y-auto overscroll-contain rounded-2xl border border-[var(--line-soft)] bg-[var(--surface)] p-3.5 sm:p-6 shadow-2xl space-y-4">
              <div className="flex items-center justify-between gap-2 pb-3 border-b border-[var(--line-soft)]">
                <div>
                  <p className="font-mono text-[10.5px] font-bold uppercase tracking-wider text-[#4F46E5] dark:text-[#A5B4FC]">
                    Day 3 &amp; Day 7 Spaced Repetition Drill
                  </p>
                  <h3 className="text-base font-bold text-[var(--ink)] mt-0.5">
                    {currentPair
                      ? `Weak Spot ${Math.min(weakDrillIdx + 1, drillQuestions.length)} of ${drillQuestions.length} · Next Interval: Day ${currentPair.item.intervalDays}`
                      : "All Queued Weak Spots Mastered!"}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setWeakDrillOpen(false)}
                  className="inline-flex items-center h-10 sm:h-8 px-3 rounded-lg border border-[var(--line-soft)] bg-[var(--paper-2)] hover:bg-[var(--surface-2)] text-xs font-semibold text-[var(--ink)] cursor-pointer shrink-0"
                >
                  Close
                </button>
              </div>

              {!currentPair ? (
                <div className="py-6 text-center space-y-3">
                  <p className="text-sm font-semibold text-[var(--ink)]">
                    Zero weak spots left — every missed question passed your Day 3 &amp; Day 7 re-tests!
                  </p>
                  <Button variant="primary" onClick={() => setWeakDrillOpen(false)}>
                    Done
                  </Button>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-mono font-medium text-[var(--ink-2)]">
                    <span className="rounded-md bg-[var(--paper-2)] px-2 py-0.5">
                      {currentPair.q.companyTag}
                    </span>
                    <span className="rounded-md bg-[var(--paper-2)] px-2 py-0.5">
                      {currentPair.q.topic}
                    </span>
                  </div>
                  <p className="text-sm font-bold text-[var(--ink)] leading-relaxed">
                    {currentPair.q.prompt}
                  </p>
                  {currentPair.q.codeSnippet && (
                    <pre className="rounded-xl border border-slate-800 bg-[#0F172A] p-3 font-mono text-xs text-slate-100 overflow-x-auto whitespace-pre-wrap break-words [overflow-wrap:anywhere]">
                      <code>{currentPair.q.codeSnippet}</code>
                    </pre>
                  )}
                  <div className="space-y-2">
                    {currentPair.q.options.map((opt, idx) => {
                      const answered = weakDrillSelected !== null && Boolean(currentWeakSol);
                      const isCorrect = currentWeakSol ? idx === currentWeakSol.answerIndex : false;
                      const isPicked = idx === weakDrillSelected;
                      return (
                        <button
                          key={opt}
                          type="button"
                          disabled={answered || weakDrillChecking}
                          onClick={async () => {
                            if (weakDrillChecking) return;
                            setWeakDrillChecking(true);
                            setWeakDrillSelected(idx);
                            let passed = false;
                            try {
                              const res = await fetch("/api/qualifier/mocks", {
                                method: "POST",
                                headers: { "Content-Type": "application/json" },
                                body: JSON.stringify({
                                  action: "check_weak",
                                  questionId: currentPair.q.id,
                                  chosenIndex: idx,
                                }),
                              });
                              if (res.ok) {
                                const json = (await res.json()) as {
                                  ok?: boolean;
                                  answerIndex?: 0 | 1 | 2 | 3;
                                  explanation?: string;
                                  passed?: boolean;
                                };
                                if (typeof json.answerIndex === "number" && json.explanation) {
                                  setSolutionsByQ((prev) => ({
                                    ...prev,
                                    [currentPair.q.id]: {
                                      answerIndex: json.answerIndex!,
                                      explanation: json.explanation!,
                                    },
                                  }));
                                }
                                passed = Boolean(json.passed);
                              }
                            } finally {
                              setWeakDrillChecking(false);
                            }
                            const nextQueue = markReviewItemResult(
                              wrongQueue,
                              currentPair.q.id,
                              passed
                            );
                            persistWrongQueue(nextQueue);
                          }}
                          className={`w-full text-left rounded-xl border px-3.5 py-2.5 text-xs font-semibold flex items-center gap-2.5 cursor-pointer transition-colors ${
                            answered
                              ? isCorrect
                                ? "border-emerald-500/45 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                                : isPicked
                                  ? "border-rose-500/45 bg-rose-500/10 text-rose-700 dark:text-rose-300"
                                  : "border-[var(--line-soft)] bg-[var(--paper-2)]/60 text-[var(--ink-2)]"
                              : "border-[var(--line-soft)] bg-[var(--surface)] hover:border-[#4F46E5]/45 hover:bg-[var(--paper-2)]/60 text-[var(--ink)]"
                          }`}
                        >
                          <span className="font-mono font-bold text-[var(--ink-3)]">{["A", "B", "C", "D"][idx]}.</span>
                          <span>{opt}</span>
                        </button>
                      );
                    })}
                  </div>
                  {weakDrillSelected !== null && currentWeakSol && (
                    <div className="rounded-xl border-l-4 border-[#4F46E5] bg-[var(--paper-2)] p-3.5 text-xs space-y-1.5">
                      <p className="font-bold text-[var(--ink)]">
                        {weakDrillSelected === currentWeakSol.answerIndex
                          ? currentPair.item.intervalDays === 3
                            ? "Passed Day-3 check! Advanced to Day-7 verification."
                            : "Passed Day-7 check! Marked Mastered and cleared from active queue."
                          : "Missed again — reset to Day-3 review interval. Read the solution carefully:"}
                      </p>
                      <p className="text-[var(--ink-2)]">{currentWeakSol.explanation}</p>
                      <div className="pt-1 flex justify-end">
                        <Button
                          size="sm"
                          variant="primary"
                          onClick={() => {
                            setWeakDrillSelected(null);
                            setWeakDrillIdx((prev) =>
                              prev + 1 < drillQuestions.length ? prev + 1 : 0
                            );
                          }}
                        >
                          Next Weak Spot →
                        </Button>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        );
      })()}
      <LobbyWalkthrough
        open={qfTourOpen}
        steps={QUALIFIER_WALKTHROUGH_STEPS}
        dialogLabel="Qualifier Test Walkthrough"
        onClose={() => closeQfTour()}
      />
    </AppShell>
  );
}
