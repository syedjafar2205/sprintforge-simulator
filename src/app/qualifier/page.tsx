"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Award,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  Clock,
  Flag,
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
import { useScreenReady } from "../../components/roleloop/ScreenLoader";
import { Button, Card, Label, Mark } from "../../components/roleloop/ui";
import { getUserPlanStatus } from "../../domain/plans";
import {
  getQualifierMocksForWeek,
  getQualifierWeekInfo,
} from "../../domain/qualifier-weekly";
import {
  evaluateQualifierAnswers,
  type QualifierMockSpec,
} from "../../domain/qualifier-types";
import type { QualifierAttempt, StudentToolWorkspace, User } from "../../domain/types";

type QualifierView = "list" | "exam" | "review";
type ReviewFilter = "all" | "wrong" | "aptitude" | "coding";

function formatTimer(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export default function QualifierTestPage() {
  const [user, setUser] = useState<User | null>(null);
  const [attempts, setAttempts] = useState<Record<string, QualifierAttempt>>({});
  const [loaded, setLoaded] = useState(false);

  const initialWeek = useMemo(() => getQualifierWeekInfo().currentWeek, []);
  const [selectedWeek, setSelectedWeek] = useState<number>(initialWeek);
  const [clockTickMs, setClockTickMs] = useState<number>(() => Date.now());

  const weekInfo = useMemo(() => getQualifierWeekInfo(clockTickMs), [clockTickMs]);
  const weeklyMocks = useMemo(
    () => getQualifierMocksForWeek(selectedWeek),
    [selectedWeek]
  );

  const [view, setView] = useState<QualifierView>("list");
  const [activeMockId, setActiveMockId] = useState<string>(weeklyMocks[0]!.id);
  const [qIdx, setQIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [markedIds, setMarkedIds] = useState<Record<string, boolean>>({});
  const [secondsLeft, setSecondsLeft] = useState(45 * 60);
  const [reviewFilter, setReviewFilter] = useState<ReviewFilter>("all");
  const [savingNotice, setSavingNotice] = useState<string | null>(null);
  const [copiedShareId, setCopiedShareId] = useState<string | null>(null);
  const [leaderboardOpen, setLeaderboardOpen] = useState(false);
  const [mcqTutorByQ, setMcqTutorByQ] = useState<
    Record<string, { headline: string; analogy: string; examples: Array<{ label: string; detail: string }>; commonMistake: string; source?: string }>
  >({});
  const [mcqTutorLoadingId, setMcqTutorLoadingId] = useState<string | null>(null);

  useScreenReady(loaded, "Loading Qualifier Tests...");

  useEffect(() => {
    try {
      const saved = localStorage.getItem("roleloop_user");
      if (saved) setUser(JSON.parse(saved) as User);
    } catch {
      // ignore storage errors
    }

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

  const activeMock = useMemo<QualifierMockSpec>(
    () => weeklyMocks.find((m) => m.id === activeMockId) ?? weeklyMocks[0]!,
    [weeklyMocks, activeMockId]
  );

  const handleSubmitExam = useCallback(() => {
    const evalSummary = evaluateQualifierAnswers(activeMock, answers);
    const timeSpentSec = Math.max(1, activeMock.durationMinutes * 60 - secondsLeft);
    const attempt: QualifierAttempt = {
      mockId: activeMock.id,
      mockNumber: activeMock.mockNumber,
      score: evalSummary.score,
      total: evalSummary.total,
      aptitudeScore: evalSummary.aptitudeScore,
      codingScore: evalSummary.codingScore,
      qualified: evalSummary.qualified,
      answers: { ...answers },
      timeSpentSec,
      completedAt: new Date().toISOString(),
    };

    const nextAttempts = { ...attempts, [activeMock.id]: attempt };
    setAttempts(nextAttempts);
    setReviewFilter("all");
    setView("review");
    setSavingNotice(null);

    const scopeId = user?.id ?? "guest";
    try {
      localStorage.setItem(`roleloop_qualifier_${scopeId}`, JSON.stringify(nextAttempts));
    } catch {
      // ignore storage errors
    }

    void fetch("/api/tools/state", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "save_state",
        patch: { qualifierAttempts: nextAttempts },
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
  }, [activeMock, answers, attempts, secondsLeft, user?.id]);

  // Live countdown timer during active exam
  useEffect(() => {
    if (view !== "exam") return;
    if (secondsLeft <= 0) {
      handleSubmitExam();
      return;
    }
    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [view, secondsLeft, handleSubmitExam]);

  function startMockTest(mock: QualifierMockSpec) {
    if (!canUseAllMocks) return;
    setActiveMockId(mock.id);
    setAnswers({});
    setMarkedIds({});
    setQIdx(0);
    setSecondsLeft(mock.durationMinutes * 60);
    setSavingNotice(null);
    setView("exam");
  }

  function openReview(mock: QualifierMockSpec) {
    const saved = attempts[mock.id];
    setActiveMockId(mock.id);
    setAnswers(saved?.answers ?? {});
    setReviewFilter("all");
    setView("review");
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
  const reviewEval = useMemo(
    () => evaluateQualifierAnswers(activeMock, reviewAttempt?.answers ?? answers),
    [activeMock, reviewAttempt?.answers, answers]
  );

  const filteredReviewQuestions = useMemo(() => {
    const srcAnswers = reviewAttempt?.answers ?? answers;
    return activeMock.questions
      .map((q, idx) => ({ q, num: idx + 1, chosen: srcAnswers[q.id] }))
      .filter(({ q, chosen }) => {
        if (reviewFilter === "aptitude") return q.section === "aptitude";
        if (reviewFilter === "coding") return q.section === "coding";
        if (reviewFilter === "wrong") return chosen !== q.answerIndex;
        return true;
      });
  }, [activeMock.questions, reviewAttempt?.answers, answers, reviewFilter]);

  return (
    <AppShell
      groupName="Qualifier Test"
      phaseNumber={1}
      sprintNumber={1}
      currentUser={user}
    >
      <div className="space-y-4">
        {view === "list" && (
          <>
            {/* Qualifier Header Banner */}
            <div className="rounded-[var(--r-lg)] border-2 border-[var(--ink)] border-l-[6px] border-l-[var(--blue)] bg-[var(--surface)] p-4 sm:p-5 shadow-[var(--sh-sm)] flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <Mark color="mint">Placement Readiness Series</Mark>
                  <Mark color="yellow">10 Mocks · 300 Placement Qs</Mark>
                  <button
                    type="button"
                    onClick={() => setLeaderboardOpen(true)}
                    className="cursor-pointer hover:opacity-90"
                  >
                    <Mark color="lavender">Campus XP Rank →</Mark>
                  </button>
                </div>
                <h1 className="headline text-xl sm:text-2xl flex items-center gap-2">
                  <ClipboardCheck className="h-5 w-5 shrink-0" />
                  Qualifier Test — Campus &amp; Industry Placement Mocks
                </h1>
                <p className="text-xs sm:text-sm text-[var(--ink-2)] max-w-2xl">
                  Real campus qualifier pattern: <strong>30 MCQs per test</strong> (
                  <strong>15 Aptitude &amp; Reasoning</strong> +{" "}
                  <strong>15 Coding, Pseudo-Code &amp; CS</strong>), 45-minute timer, cutoff{" "}
                  <strong>20/30</strong>.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <div className="rounded-[var(--r)] border-2 border-[var(--ink)] bg-[var(--paper-2)] px-3 py-2 text-xs">
                  <p className="font-mono text-[10px] font-bold uppercase text-[var(--ink-3)]">
                    Your Progress
                  </p>
                  <p className="font-extrabold text-[var(--ink)]">
                    {completedCount}/10 Attempted · {qualifiedCount} Qualified
                  </p>
                </div>
                {!canUseAllMocks && (
                  <Link href="/pricing?upgrade=pro" className="btn btn-primary press text-xs !h-10">
                    <Sparkles className="h-3.5 w-3.5" />
                    Unlock Qualifier Tests (₹199/mo)
                  </Link>
                )}
              </div>
            </div>

            {/* Weekly Auto-Refresh Status & Minimal Week Selector */}
            <div className="rounded-[var(--r)] border-2 border-[var(--ink)] bg-[var(--paper-2)] px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs">
              <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                <span className="inline-flex items-center gap-1.5 font-extrabold text-[var(--ink)]">
                  <span className="h-2 w-2 rounded-full bg-[#16a34a] animate-pulse shrink-0" />
                  Weekly Auto-Drop · Week #{selectedWeek}
                  {selectedWeek === weekInfo.currentWeek ? " (Live)" : " (Archive)"}
                </span>
                <span className="font-mono text-[11px] font-bold text-[var(--ink-2)]">
                  · Recent 2024–2026 Company OA &amp; Tech Patterns · Rotates weekly ({weekInfo.countdownLabel})
                </span>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <label htmlFor="qualifier-week-select" className="font-mono text-[10px] font-extrabold uppercase text-[var(--ink-3)]">
                  Week
                </label>
                <select
                  id="qualifier-week-select"
                  aria-label="Select qualifier week"
                  value={selectedWeek}
                  onChange={(e) => {
                    const wk = Number(e.target.value);
                    setSelectedWeek(wk);
                    const targetMocks = getQualifierMocksForWeek(wk);
                    setActiveMockId(targetMocks[0]!.id);
                  }}
                  className="h-8 rounded-[var(--r-sm)] border-2 border-[var(--ink)] bg-[var(--surface)] px-2.5 text-xs font-extrabold text-[var(--ink)] cursor-pointer"
                >
                  {Array.from(
                    { length: Math.max(1, weekInfo.currentWeek) },
                    (_, i) => i + 1
                  ).map((wk) => (
                    <option key={wk} value={wk}>
                      Week #{wk} {wk === weekInfo.currentWeek ? "(Live Now)" : "(Archive)"}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Minimal, Rich Mock Test Dropdown & Focused Launcher */}
            {(() => {
              const selectedIdx = Math.max(
                0,
                weeklyMocks.findIndex((m) => m.id === activeMockId)
              );
              const selectedMock = weeklyMocks[selectedIdx] ?? weeklyMocks[0]!;
              const locked = !canUseAllMocks;
              const saved = attempts[selectedMock.id];
              const aptCount = selectedMock.questions.filter((q) => q.section === "aptitude").length;
              const codeCount = selectedMock.questions.filter((q) => q.section === "coding").length;
              return (
                <Card className="p-4 sm:p-5 space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
                    <div className="flex-1 min-w-0 space-y-1">
                      <label
                        htmlFor="qualifier-mock-select"
                        className="block font-mono text-[10px] font-extrabold uppercase tracking-wider text-[var(--ink-3)]"
                      >
                        Select Qualifier Mock (1 to {weeklyMocks.length})
                      </label>
                      <select
                        id="qualifier-mock-select"
                        aria-label="Select Qualifier Mock"
                        value={selectedMock.id}
                        onChange={(e) => setActiveMockId(e.target.value)}
                        className="h-10 w-full rounded-[var(--r)] border-2 border-[var(--ink)] bg-[var(--paper-2)] px-3 text-xs sm:text-sm font-extrabold text-[var(--ink)] shadow-[var(--sh-sm)] focus:outline-none focus:ring-2 focus:ring-[var(--ink)] cursor-pointer"
                      >
                        {weeklyMocks.map((mock) => {
                          const att = attempts[mock.id];
                          const statusTag = att
                            ? att.qualified
                              ? ` · ✓ ${att.score}/${att.total}`
                              : ` · ${att.score}/${att.total}`
                            : "";
                          return (
                            <option key={mock.id} value={mock.id}>
                              {mock.title} ({mock.companyPattern}){statusTag}
                            </option>
                          );
                        })}
                      </select>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <Button
                        type="button"
                        size="sm"
                        disabled={selectedIdx <= 0}
                        onClick={() => {
                          const prev = weeklyMocks[selectedIdx - 1];
                          if (prev) setActiveMockId(prev.id);
                        }}
                        className="!h-10 !px-3 text-xs"
                      >
                        <ChevronLeft className="h-3.5 w-3.5" />
                        Prev
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        disabled={selectedIdx >= weeklyMocks.length - 1}
                        onClick={() => {
                          const next = weeklyMocks[selectedIdx + 1];
                          if (next) setActiveMockId(next.id);
                        }}
                        className="!h-10 !px-3 text-xs"
                      >
                        Next
                        <ChevronRight className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>

                  {/* Quick 10-Mock Strip (#1..#10) */}
                  <div className="grid grid-cols-5 sm:grid-cols-10 gap-1.5">
                    {weeklyMocks.map((mock) => {
                      const isCurrent = mock.id === selectedMock.id;
                      const att = attempts[mock.id];
                      return (
                        <button
                          key={mock.id}
                          type="button"
                          onClick={() => setActiveMockId(mock.id)}
                          aria-label={`Select Mock #${mock.mockNumber}`}
                          className={`h-8 rounded-[var(--r-sm)] border-2 border-[var(--ink)] font-mono text-[11px] font-extrabold transition-all cursor-pointer flex items-center justify-center gap-0.5 ${
                            isCurrent
                              ? "bg-[var(--accent)] text-white shadow-[1px_1px_0_var(--ink)]"
                              : att?.qualified
                                ? "bg-[var(--mint)] text-[#111]"
                                : att
                                  ? "bg-[var(--yellow)]/50 text-[#111]"
                                  : "bg-[var(--surface)] text-[var(--ink)] hover:bg-[var(--paper-2)]"
                          }`}
                        >
                          #{mock.mockNumber}
                          {att?.qualified ? "✓" : ""}
                        </button>
                      );
                    })}
                  </div>

                  {/* Focused Selected Mock Details */}
                  <div className="rounded-[var(--r)] border-2 border-[var(--ink)] bg-[var(--paper)] p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <Mark color="surface" className="!text-[10px]">
                        {`MOCK #${selectedMock.mockNumber} · ${selectedMock.companyPattern}`}
                      </Mark>
                      {saved ? (
                        <Mark
                          color={saved.qualified ? "acid" : "coral"}
                          className="!text-[10px]"
                        >
                          {saved.qualified
                            ? `Qualified ✓ ${saved.score}/${saved.total}`
                            : `Score ${saved.score}/${saved.total}`}
                        </Mark>
                      ) : locked ? (
                        <Mark color="yellow" className="!text-[10px]">
                          <Lock className="h-3 w-3" />
                          Pro
                        </Mark>
                      ) : (
                        <span className="font-mono text-[11px] font-bold text-[var(--ink-2)]">
                          {selectedMock.durationMinutes} min · {aptCount} Apt + {codeCount} Code
                        </span>
                      )}
                    </div>

                    <div>
                      <h2 className="text-base sm:text-lg font-extrabold text-[var(--ink)]">
                        {selectedMock.title}
                      </h2>
                      <p className="text-xs sm:text-sm text-[var(--ink-2)] mt-1 leading-relaxed">
                        {selectedMock.subtitle}
                      </p>
                    </div>

                    {saved && (() => {
                      const shareTxt = buildQualifierShareCardText({
                        mockNumber: selectedMock.mockNumber,
                        title: selectedMock.title,
                        score: saved.score,
                        total: saved.total,
                        qualified: saved.qualified,
                        aptitudeScore: saved.aptitudeScore,
                        codingScore: saved.codingScore,
                      });
                      const isCopied = copiedShareId === selectedMock.id;
                      return (
                        <div className="rounded-[var(--r-sm)] border border-[var(--line-mid)] bg-[var(--surface)] px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs font-mono font-bold">
                          <div className="flex flex-wrap items-center gap-3">
                            <span>Aptitude: {saved.aptitudeScore}/15</span>
                            <span>Coding &amp; CS: {saved.codingScore}/15</span>
                            <span>Time: {formatTimer(saved.timeSpentSec)}</span>
                          </div>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                void navigator.clipboard?.writeText(shareTxt).catch(() => {});
                                setCopiedShareId(selectedMock.id);
                                setTimeout(() => setCopiedShareId(null), 2000);
                              }}
                              className="inline-flex items-center gap-1 rounded border border-[var(--ink)] bg-[var(--paper-2)] px-2 py-0.5 text-[10.5px] font-extrabold hover:bg-[var(--yellow)] cursor-pointer"
                            >
                              {isCopied ? <Check className="h-3 w-3" /> : <Share2 className="h-3 w-3" />}
                              {isCopied ? "Score Card Copied!" : "Share Score Card"}
                            </button>
                            <a
                              href={buildQualifierWhatsAppUrl(shareTxt)}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 rounded border border-[var(--ink)] bg-[var(--acid)] text-[#111] px-2 py-0.5 text-[10.5px] font-extrabold no-underline"
                            >
                              WhatsApp
                            </a>
                            <a
                              href={buildAchievementLinkedInUrl(shareTxt)}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 rounded border border-[var(--ink)] bg-[var(--yellow)] text-[#111] px-2 py-0.5 text-[10.5px] font-extrabold no-underline"
                            >
                              LinkedIn
                            </a>
                          </div>
                        </div>
                      );
                    })()}

                    <div className="pt-2 border-t border-[var(--line-soft)] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                      <span className="font-mono text-xs font-bold text-[var(--ink-3)]">
                        Pass Cutoff: {selectedMock.passingScore}/30 · 45-min Live Exam
                      </span>

                      {locked ? (
                        <Link
                          href="/pricing?upgrade=pro"
                          className="btn press !h-10 !px-4 text-xs bg-[var(--yellow)] text-[#111] w-full sm:w-auto justify-center"
                        >
                          <Lock className="h-3.5 w-3.5" />
                          Unlock Pro &rarr;
                        </Link>
                      ) : (
                        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto justify-end">
                          {saved && (
                            <Button
                              type="button"
                              size="sm"
                              onClick={() => openReview(selectedMock)}
                              className="!h-10 !px-3.5 text-xs flex-1 sm:flex-none justify-center"
                            >
                              Review Answers
                            </Button>
                          )}
                          <Button
                            type="button"
                            size="sm"
                            variant="primary"
                            onClick={() => startMockTest(selectedMock)}
                            className="!h-10 !px-4 text-xs flex-1 sm:flex-none justify-center"
                          >
                            <Play className="h-3.5 w-3.5" />
                            {saved ? "Retake Test" : "Start Qualifier Test"}
                          </Button>
                        </div>
                      )}
                    </div>
                  </div>
                </Card>
              );
            })()}
          </>
        )}

        {view === "exam" && (
          <div className="space-y-3">
            {/* Sticky Timed Exam Header */}
            <div className="sticky top-[48px] z-30 rounded-[var(--r-lg)] border-2 border-[var(--ink)] bg-[var(--surface)] px-3.5 py-2.5 shadow-[var(--sh-sm)] flex flex-wrap items-center justify-between gap-2.5">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5">
                  <Mark color="yellow" className="!text-[10px]">
                    Mock #{activeMock.mockNumber}
                  </Mark>
                  <span className="text-xs font-extrabold text-[var(--ink)] truncate">
                    {activeMock.title}
                  </span>
                </div>
                <p className="font-mono text-[10.5px] font-bold text-[var(--ink-3)]">
                  Answered {answeredTotal}/30 · Cutoff {activeMock.passingScore}/30
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <div className="inline-flex rounded-[var(--r-sm)] border border-[var(--ink)] bg-[var(--paper-2)] p-0.5 text-[11px] font-extrabold">
                  <button
                    type="button"
                    onClick={() => setQIdx(0)}
                    className={`px-2 py-1 rounded-[calc(var(--r-sm)-3px)] ${
                      qIdx < 15 ? "bg-[var(--ink)] text-[var(--surface)]" : "text-[var(--ink-2)]"
                    }`}
                  >
                    Aptitude (1–15)
                  </button>
                  <button
                    type="button"
                    onClick={() => setQIdx(15)}
                    className={`px-2 py-1 rounded-[calc(var(--r-sm)-3px)] ${
                      qIdx >= 15 ? "bg-[var(--ink)] text-[var(--surface)]" : "text-[var(--ink-2)]"
                    }`}
                  >
                    Coding (16–30)
                  </button>
                </div>

                <span
                  aria-label="Exam countdown timer"
                  className={`inline-flex items-center gap-1.5 rounded-[var(--r-sm)] border-2 border-[var(--ink)] px-2.5 py-1 font-mono text-xs font-black ${
                    secondsLeft <= 180
                      ? "bg-[var(--coral)] text-[#111] animate-pulse"
                      : secondsLeft <= 600
                        ? "bg-[var(--yellow)] text-[#111]"
                        : "bg-[var(--acid)] text-[#111]"
                  }`}
                >
                  <Clock className="h-3.5 w-3.5" />
                  {formatTimer(secondsLeft)}
                </span>

                <Button
                  type="button"
                  size="sm"
                  variant="primary"
                  onClick={handleSubmitExam}
                  className="!h-8 text-xs"
                >
                  Submit Test
                </Button>
                <Button
                  type="button"
                  size="sm"
                  onClick={() => setView("list")}
                  className="!h-8 text-xs"
                >
                  Exit
                </Button>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
              {/* Main Active Question Card */}
              <div className="lg:col-span-8 min-w-0">
                <Card className="p-4 sm:p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[var(--line-soft)]">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Mark
                        color={currentQuestion.section === "aptitude" ? "yellow" : "cyan"}
                        className="!text-[10px]"
                      >
                        {currentQuestion.section === "aptitude"
                          ? "Section A · Aptitude"
                          : "Section B · Coding & CS"}
                      </Mark>
                      <Mark color="surface" className="!text-[10px]">
                        {currentQuestion.topic}
                      </Mark>
                      <Mark color="mint" className="!text-[10px]">
                        {currentQuestion.companyTag}
                      </Mark>
                    </div>
                    <span className="font-mono text-xs font-extrabold text-[var(--ink-2)]">
                      Question {qIdx + 1} / {activeMock.questions.length}
                    </span>
                  </div>

                  <div className="space-y-3">
                    <h2 className="text-sm sm:text-base font-extrabold text-[var(--ink)] leading-relaxed">
                      {currentQuestion.prompt}
                    </h2>

                    {currentQuestion.codeSnippet && (
                      <pre className="rounded-[var(--r)] border-2 border-[var(--ink)] bg-[#161B22] p-3 font-mono text-xs text-[#E6EDF3] overflow-x-auto leading-relaxed">
                        {currentQuestion.codeSnippet}
                      </pre>
                    )}

                    <div className="space-y-2 pt-1">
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
                            className={`w-full text-left rounded-[var(--r)] border-2 p-3 flex items-start gap-2.5 transition-all cursor-pointer ${
                              selected
                                ? "border-[var(--ink)] bg-[var(--yellow)]/45 shadow-[var(--sh-sm)]"
                                : "border-[var(--line-mid)] bg-[var(--paper-2)] hover:border-[var(--ink)] hover:bg-[var(--surface)]"
                            }`}
                          >
                            <span
                              className={`h-6 w-6 rounded-full border-2 border-[var(--ink)] font-mono text-xs font-black flex items-center justify-center shrink-0 ${
                                selected
                                  ? "bg-[var(--ink)] text-[var(--surface)]"
                                  : "bg-[var(--surface)] text-[var(--ink)]"
                              }`}
                            >
                              {letter}
                            </span>
                            <span className="text-xs sm:text-sm font-semibold text-[var(--ink)] leading-snug pt-0.5">
                              {opt}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="pt-3 border-t border-[var(--line-soft)] flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Button
                        type="button"
                        size="sm"
                        disabled={qIdx === 0}
                        onClick={() => setQIdx((p) => Math.max(0, p - 1))}
                        className="!h-8 text-xs"
                      >
                        &larr; Previous
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant={markedIds[currentQuestion.id] ? "accent" : "default"}
                        accentColor="yellow"
                        onClick={() =>
                          setMarkedIds((prev) => ({
                            ...prev,
                            [currentQuestion.id]: !prev[currentQuestion.id],
                          }))
                        }
                        className="!h-8 text-xs"
                      >
                        <Flag className="h-3 w-3" />
                        {markedIds[currentQuestion.id] ? "Marked" : "Mark for Review"}
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        onClick={() =>
                          setAnswers((prev) => {
                            const next = { ...prev };
                            delete next[currentQuestion.id];
                            return next;
                          })
                        }
                        className="!h-8 text-xs"
                      >
                        Clear
                      </Button>
                    </div>

                    {qIdx < activeMock.questions.length - 1 ? (
                      <Button
                        type="button"
                        size="sm"
                        variant="primary"
                        onClick={() =>
                          setQIdx((p) => Math.min(activeMock.questions.length - 1, p + 1))
                        }
                        className="!h-8 text-xs"
                      >
                        Save &amp; Next &rarr;
                      </Button>
                    ) : (
                      <Button
                        type="button"
                        size="sm"
                        variant="primary"
                        onClick={handleSubmitExam}
                        className="!h-8 text-xs"
                      >
                        Finish &amp; Submit Test &rarr;
                      </Button>
                    )}
                  </div>
                </Card>
              </div>

              {/* Right Question Palette */}
              <div className="lg:col-span-4 min-w-0">
                <Card className="p-3.5 space-y-3">
                  <div className="flex items-center justify-between">
                    <Label>Question Palette (30)</Label>
                    <span className="font-mono text-[10px] font-bold text-[var(--ink-3)]">
                      {answeredTotal}/30 Done
                    </span>
                  </div>

                  <div className="space-y-2">
                    <p className="font-mono text-[10px] font-black uppercase text-[var(--ink-2)]">
                      Section A · Aptitude (1–15)
                    </p>
                    <div className="grid grid-cols-5 gap-1.5">
                      {activeMock.questions.slice(0, 15).map((item, idx) => {
                        const isAns = typeof answers[item.id] === "number";
                        const isRev = Boolean(markedIds[item.id]);
                        const isCur = idx === qIdx;
                        return (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => setQIdx(idx)}
                            className={`h-8 rounded-[var(--r-sm)] border font-mono text-xs font-extrabold transition-all cursor-pointer ${
                              isRev
                                ? "border-[var(--ink)] bg-[var(--yellow)] text-[#111]"
                                : isAns
                                  ? "border-[var(--ink)] bg-[var(--acid)] text-[#111]"
                                  : "border-[var(--line-mid)] bg-[var(--paper-2)] text-[var(--ink)]"
                            } ${isCur ? "ring-2 ring-[var(--blue)] ring-offset-1" : ""}`}
                          >
                            {idx + 1}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="space-y-2 pt-1 border-t border-[var(--line-soft)]">
                    <p className="font-mono text-[10px] font-black uppercase text-[var(--ink-2)]">
                      Section B · Coding &amp; CS (16–30)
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
                            onClick={() => setQIdx(idx)}
                            className={`h-8 rounded-[var(--r-sm)] border font-mono text-xs font-extrabold transition-all cursor-pointer ${
                              isRev
                                ? "border-[var(--ink)] bg-[var(--yellow)] text-[#111]"
                                : isAns
                                  ? "border-[var(--ink)] bg-[var(--acid)] text-[#111]"
                                  : "border-[var(--line-mid)] bg-[var(--paper-2)] text-[var(--ink)]"
                            } ${isCur ? "ring-2 ring-[var(--blue)] ring-offset-1" : ""}`}
                          >
                            {idx + 1}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2 pt-2 border-t border-[var(--line-soft)] text-[10px] font-mono">
                    <span className="inline-flex items-center gap-1">
                      <span className="h-2.5 w-2.5 rounded-sm border border-[var(--ink)] bg-[var(--acid)]" />
                      Answered
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <span className="h-2.5 w-2.5 rounded-sm border border-[var(--ink)] bg-[var(--yellow)]" />
                      Review
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <span className="h-2.5 w-2.5 rounded-sm border border-[var(--line-mid)] bg-[var(--paper-2)]" />
                      Unanswered
                    </span>
                  </div>
                </Card>
              </div>
            </div>
          </div>
        )}

        {view === "review" && (
          <div className="space-y-4">
            {/* Scorecard Summary */}
            <Card
              className={`p-4 sm:p-5 space-y-3 border-2 ${
                reviewEval.qualified
                  ? "border-[#12804a] bg-[#12804a]/5"
                  : "border-[#b45309] bg-[#fef3c7]/30 dark:bg-[#78350f]/20"
              }`}
            >
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`inline-flex items-center rounded border px-2 py-0.5 font-mono text-[10px] font-black ${
                        reviewEval.qualified
                          ? "border-[#12804a]/40 bg-[#12804a]/10 text-[#12804a] dark:text-[#6ee7b7]"
                          : "border-[#d4291b]/40 bg-[#d4291b]/10 text-[#b91c1c] dark:text-[#fca5a5]"
                      }`}
                    >
                      {reviewEval.qualified ? "QUALIFIED ✓" : "BELOW CUTOFF — KEEP PRACTICING"}
                    </span>
                    <Mark color="surface">Mock #{activeMock.mockNumber}</Mark>
                  </div>
                  <h1 className="headline text-xl sm:text-2xl flex items-center gap-2">
                    <Award className="h-5 w-5 shrink-0" />
                    {activeMock.title} — Score: {reviewEval.score} / {reviewEval.total} (
                    {reviewEval.percentage}%)
                  </h1>
                  <p className="text-xs font-semibold text-[var(--ink-2)]">
                    Section Breakdown: Aptitude {reviewEval.aptitudeScore}/
                    {reviewEval.aptitudeTotal} · Coding &amp; CS {reviewEval.codingScore}/
                    {reviewEval.codingTotal} · Pass Cutoff: {activeMock.passingScore}/30
                    {savingNotice ? ` · ${savingNotice}` : ""}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => setView("list")}
                    className="!h-9 text-xs"
                  >
                    &larr; All 10 Qualifier Mocks
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="primary"
                    onClick={() => startMockTest(activeMock)}
                    className="!h-9 text-xs"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Retake Mock #{activeMock.mockNumber}
                  </Button>
                </div>
              </div>
            </Card>

            {/* Review Filters */}
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: "all", label: "All 30 Questions" },
                  { id: "wrong", label: "Wrong / Unanswered" },
                  { id: "aptitude", label: "Aptitude (15)" },
                  { id: "coding", label: "Coding & CS (15)" },
                ] as const
              ).map((tab) => (
                <Button
                  key={tab.id}
                  type="button"
                  size="sm"
                  variant={reviewFilter === tab.id ? "primary" : "default"}
                  onClick={() => setReviewFilter(tab.id)}
                  className="!h-8 text-xs"
                >
                  {tab.label}
                </Button>
              ))}
            </div>

            {/* Detailed Step-by-Step Explanations */}
            <div className="space-y-3">
              {filteredReviewQuestions.length === 0 ? (
                <Card className="p-6 text-center space-y-2">
                  <ShieldCheck className="h-6 w-6 mx-auto text-[var(--success)]" />
                  <p className="text-sm font-extrabold">Zero wrong answers in this section!</p>
                </Card>
              ) : (
                filteredReviewQuestions.map(({ q, num, chosen }) => {
                  const isCorrect = chosen === q.answerIndex;
                  return (
                    <Card key={q.id} className="p-4 space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className={`inline-flex items-center rounded border px-2 py-0.5 font-mono text-[10px] font-black ${
                              isCorrect
                                ? "border-[#12804a]/40 bg-[#12804a]/10 text-[#12804a] dark:text-[#6ee7b7]"
                                : "border-[#d4291b]/40 bg-[#d4291b]/10 text-[#b91c1c] dark:text-[#fca5a5]"
                            }`}
                          >
                            Q{num} · {isCorrect ? "Correct ✓" : chosen === undefined ? "Skipped" : "Wrong ✕"}
                          </span>
                          <Mark color="surface" className="!text-[10px]">
                            {q.section === "aptitude" ? "Aptitude" : "Coding & CS"}
                          </Mark>
                          <span className="font-mono text-[10.5px] font-bold text-[var(--ink-3)]">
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
                                    correctOption: q.options[q.answerIndex],
                                    fallbackAnalogy: q.explanation,
                                  }),
                                });
                                if (res.ok) {
                                  const d = (await res.json()) as {
                                    source?: string;
                                    reply?: { headline: string; analogy: string; examples: Array<{ label: string; detail: string }>; commonMistake: string };
                                  };
                                  if (d.reply) {
                                    setMcqTutorByQ((p) => ({ ...p, [q.id]: { ...d.reply!, source: d.source } }));
                                  }
                                }
                              } finally {
                                setMcqTutorLoadingId(null);
                              }
                            }}
                            className="inline-flex items-center gap-1 rounded border border-[var(--line-mid)] bg-[var(--paper-2)] hover:border-[var(--accent)] px-2 py-0.5 text-[10.5px] font-extrabold text-[var(--ink)] cursor-pointer"
                          >
                            {mcqTutorLoadingId === q.id ? (
                              <Loader2 className="h-3 w-3 animate-spin" />
                            ) : (
                              <Sparkles className="h-3 w-3 text-[var(--accent)]" />
                            )}
                            {mcqTutorLoadingId === q.id ? "Explaining..." : "Explain Simpler (AI)"}
                          </button>
                        )}
                      </div>

                      <p className="text-sm font-extrabold text-[var(--ink)]">{q.prompt}</p>
                      {q.codeSnippet && (
                        <pre className="rounded-[var(--r-sm)] border border-[var(--ink)] bg-[#161B22] p-2.5 font-mono text-xs text-[#E6EDF3] overflow-x-auto">
                          {q.codeSnippet}
                        </pre>
                      )}

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                        {q.options.map((opt, oIdx) => {
                          const letter = ["A", "B", "C", "D"][oIdx]!;
                          const isAns = oIdx === q.answerIndex;
                          const isPickedWrong = oIdx === chosen && !isCorrect;
                          return (
                            <div
                              key={oIdx}
                              className={`rounded-[var(--r-sm)] border p-2 flex items-center gap-2 ${
                                isAns
                                  ? "border-[var(--ink)] bg-[var(--mint)]/45 font-extrabold"
                                  : isPickedWrong
                                    ? "border-[#b91c1c] bg-[#fef2f2] text-[#991b1b] font-bold"
                                    : "border-[var(--line-mid)] bg-[var(--paper-2)] text-[var(--ink-2)]"
                              }`}
                            >
                              {isAns ? (
                                <CheckCircle2 className="h-3.5 w-3.5 text-[#15803d] shrink-0" />
                              ) : isPickedWrong ? (
                                <XCircle className="h-3.5 w-3.5 text-[#b91c1c] shrink-0" />
                              ) : (
                                <span className="font-mono font-bold text-[11px] w-3.5 text-center shrink-0">
                                  {letter}
                                </span>
                              )}
                              <span>{opt}</span>
                            </div>
                          );
                        })}
                      </div>

                      <div className="rounded-[var(--r-sm)] border-l-4 border-[var(--accent)] bg-[var(--paper-2)] px-3 py-2 text-xs text-[var(--ink)] leading-relaxed">
                        <strong>Solution:</strong> {q.explanation}
                      </div>
                      {mcqTutorByQ[q.id] && (
                        <div className="rounded-[var(--r-sm)] border border-[var(--line-mid)] bg-[var(--surface)] px-3 py-2 text-xs space-y-1">
                          <div className="flex items-center justify-between gap-2">
                            <strong className="text-[var(--ink)]">{mcqTutorByQ[q.id]!.headline}</strong>
                            <span className="font-mono text-[9.5px] text-[var(--ink-3)]">
                              {mcqTutorByQ[q.id]!.source === "groq" ? "AI Tutor (Groq)" : "Guided Breakdown"}
                            </span>
                          </div>
                          <p className="text-[var(--ink-2)]">{mcqTutorByQ[q.id]!.analogy}</p>
                          {mcqTutorByQ[q.id]!.examples.map((ex) => (
                            <p key={ex.label} className="text-[var(--ink-2)]">
                              <strong className="text-[var(--ink)]">{ex.label}:</strong> {ex.detail}
                            </p>
                          ))}
                        </div>
                      )}
                    </Card>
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
    </AppShell>
  );
}
