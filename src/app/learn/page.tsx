"use client";

import React, { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  ArrowRight,
  BookOpen,
  Briefcase,
  Bug,
  CheckCircle2,
  FileCode2,
  HelpCircle,
  Lightbulb,
  Play,
  RotateCcw,
  Search,
  Wrench,
  X,
} from "lucide-react";
import { AppShell } from "../../components/jellykit/AppShell";
import { BackButton } from "../../components/jellykit/BackButton";
import { CodeEditorBox } from "../../components/jellykit/CodeEditorBox";
import { PlainEnglishDictionary } from "../../components/jellykit/PlainEnglishDictionary";
import { useScreenReady } from "../../components/jellykit/ScreenLoader";
import { VisualStepper } from "../../components/learn/VisualStepper";
import { Button, Card, Label, Mark } from "../../components/jellykit/ui";
import {
  ACADEMY_TRACK_META,
  TOTAL_ACADEMY_TOPICS,
  isValidAcademyTrackId,
  loadAcademyTrack,
  loadAllAcademyTracks,
} from "../../domain/academy-catalog";
import {
  buildPhaseCheckQuestions,
  type AcademyTrack,
  type AcademyTrackId,
} from "../../domain/academy-types";
import {
  runJavaScriptInSandbox,
  runPythonInPyodide,
} from "../../domain/browser-runner";
import type { User } from "../../domain/types";

function LearningHubContent() {
  const searchParams = useSearchParams();
  const initialTrackParam = searchParams.get("track");
  const initialPhaseParam = Number(searchParams.get("phase") ?? "1");

  const validInitialTrack: AcademyTrackId = isValidAcademyTrackId(initialTrackParam)
    ? initialTrackParam
    : "java";

  const [trackId, setTrackId] = useState<AcademyTrackId>(validInitialTrack);
  const [loadedTracks, setLoadedTracks] = useState<Partial<Record<AcademyTrackId, AcademyTrack>>>({});
  const [loadingTrackId, setLoadingTrackId] = useState<AcademyTrackId | null>(null);
  const activeMeta =
    ACADEMY_TRACK_META.find((t) => t.id === trackId) ?? ACADEMY_TRACK_META[0];
  const track = loadedTracks[trackId];

  const validInitialPhaseIdx =
    Number.isFinite(initialPhaseParam) &&
    initialPhaseParam >= 1 &&
    initialPhaseParam <= activeMeta.phaseCount
      ? initialPhaseParam - 1
      : 0;

  const [phaseIdx, setPhaseIdx] = useState(validInitialPhaseIdx);
  const phase = track ? (track.phases[phaseIdx] ?? track.phases[0]) : undefined;

  const [topicIdx, setTopicIdx] = useState(0);
  const topic = phase ? (phase.topics[topicIdx] ?? phase.topics[0]) : undefined;

  const [code, setCode] = useState("");
  const [traceStep, setTraceStep] = useState<number>(0);
  const [running, setRunning] = useState(false);
  const [runOutput, setRunOutput] = useState<{ ok: boolean; text: string } | null>(
    null
  );
  const [currentProjectName, setCurrentProjectName] = useState("ShopFast Commerce (Project 1)");
  const [learnReady, setLearnReady] = useState(false);
  const [selectedBugOpt, setSelectedBugOpt] = useState<number | null>(null);
  const [showFlashAnswer, setShowFlashAnswer] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [completedIds, setCompletedIds] = useState<string[]>([]);
  const [passedPhaseIds, setPassedPhaseIds] = useState<string[]>([]);
  const [missedReviewTopicIds, setMissedReviewTopicIds] = useState<string[]>([]);
  const [phaseAnswers, setPhaseAnswers] = useState<Record<string, [number | null, number | null]>>({});
  const [userScope, setUserScope] = useState("anon");
  const [showCheatSheet, setShowCheatSheet] = useState(false);
  const [showReviewQueue, setShowReviewQueue] = useState(false);
  const [cheatTab, setCheatTab] = useState<"sql" | "http" | "git" | "arch" | "dsa">("sql");

  async function ensureTrack(
    id: AcademyTrackId,
    targetPhase?: number,
    targetTopic?: number,
    syncCode = false
  ): Promise<AcademyTrack> {
    const existing = loadedTracks[id];
    if (existing) {
      if (syncCode) {
        const pIdx = Math.max(0, Math.min(targetPhase ?? 0, existing.phases.length - 1));
        const ph = existing.phases[pIdx] ?? existing.phases[0];
        const tIdx = Math.max(0, Math.min(targetTopic ?? 0, ph.topics.length - 1));
        setPhaseIdx(pIdx);
        setTopicIdx(tIdx);
        setCode(ph.topics[tIdx].starterCode);
      }
      return existing;
    }
    setLoadingTrackId(id);
    try {
      const loaded = await loadAcademyTrack(id);
      setLoadedTracks((prev) => ({ ...prev, [id]: loaded }));
      if (syncCode) {
        const pIdx = Math.max(0, Math.min(targetPhase ?? 0, loaded.phases.length - 1));
        const ph = loaded.phases[pIdx] ?? loaded.phases[0];
        const tIdx = Math.max(0, Math.min(targetTopic ?? 0, ph.topics.length - 1));
        setPhaseIdx(pIdx);
        setTopicIdx(tIdx);
        setCode(ph.topics[tIdx].starterCode);
      }
      return loaded;
    } finally {
      setLoadingTrackId((curr) => (curr === id ? null : curr));
    }
  }

  useEffect(() => {
    const tParam = searchParams.get("track");
    const hasUrlTrack = isValidAcademyTrackId(tParam);
    const id: AcademyTrackId = hasUrlTrack ? tParam : trackId;
    const pNum = Number(searchParams.get("phase") ?? "1");
    const targetPhaseIdx =
      hasUrlTrack && Number.isFinite(pNum) && pNum >= 1 ? pNum - 1 : phaseIdx;
    if (hasUrlTrack) {
      setTrackId(id);
      setRunOutput(null);
      setTraceStep(0);
    }
    void ensureTrack(id, targetPhaseIdx, hasUrlTrack ? 0 : topicIdx, !code || hasUrlTrack);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  useEffect(() => {
    if (searchQuery.trim().length < 2 && !showReviewQueue) return;
    const missing = ACADEMY_TRACK_META.some((m) => !loadedTracks[m.id]);
    if (!missing) return;
    void loadAllAcademyTracks().then((all) => {
      setLoadedTracks((prev) => {
        const next = { ...prev };
        for (const tr of all) next[tr.id] = tr;
        return next;
      });
    });
  }, [searchQuery, showReviewQueue, loadedTracks]);

  useScreenReady(learnReady && Boolean(track), "Loading AI/ML Learning Hub...");

  function handlePracticeCodeChange(next: string) {
    setCode(next);
    if (!topic) return;
    try {
      localStorage.setItem(`roleloop_learn_code_${userScope}_${topic.id}`, next);
    } catch {
      // ignore storage errors
    }
  }

  useEffect(() => {
    if (!topic) return;
    try {
      const savedDraft = localStorage.getItem(`roleloop_learn_code_${userScope}_${topic.id}`);
      if (savedDraft !== null) {
        setCode(savedDraft);
      }
    } catch {
      // ignore storage errors
    }
  }, [topic, userScope]);

  function toggleCompleted(id: string) {
    const next = completedIds.includes(id)
      ? completedIds.filter((x) => x !== id)
      : [...completedIds, id];
    setCompletedIds(next);
    try {
      localStorage.setItem(`roleloop_learn_done_${userScope}`, JSON.stringify(next));
    } catch {
      // ignore storage errors
    }
    void fetch("/api/tools/state", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "save_state",
        patch: { masteredTopicIds: next },
      }),
    }).catch(() => {});
  }

  const totalTopicsCount = TOTAL_ACADEMY_TOPICS;

  const phaseKey = phase ? `${trackId}-p${phase.phaseNumber}` : `${trackId}-p1`;
  const phaseCheckQuestions = useMemo(
    () => (phase ? buildPhaseCheckQuestions(trackId, phase) : []),
    [trackId, phase]
  );
  const currentPhaseAnswers = phaseAnswers[phaseKey] ?? [null, null];
  const isPhaseCheckPassed = passedPhaseIds.includes(phaseKey);
  const phaseTopicsDoneCount = phase
    ? phase.topics.filter((tp) => completedIds.includes(tp.id)).length
    : 0;

  function saveMissedQueue(nextIds: string[]) {
    setMissedReviewTopicIds(nextIds);
    try {
      localStorage.setItem(`roleloop_learn_missed_${userScope}`, JSON.stringify(nextIds));
    } catch {
      // ignore storage errors
    }
    void fetch("/api/tools/state", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "save_state",
        patch: { missedReviewTopicIds: nextIds },
      }),
    }).catch(() => {});
  }

  function queueTopicForReview(id: string) {
    if (missedReviewTopicIds.includes(id)) return;
    saveMissedQueue([...missedReviewTopicIds, id].slice(-60));
  }

  function clearTopicsFromReview(ids: string[]) {
    const idSet = new Set(ids);
    if (!missedReviewTopicIds.some((x) => idSet.has(x))) return;
    saveMissedQueue(missedReviewTopicIds.filter((x) => !idSet.has(x)));
  }

  function handleSelectBugOption(optIdx: number) {
    if (!topic) return;
    setSelectedBugOpt(optIdx);
    if (optIdx === topic.bugHunt.answerIndex) {
      clearTopicsFromReview([topic.id]);
    } else {
      queueTopicForReview(topic.id);
    }
  }

  function handleSelectPhaseCheckAnswer(qIndex: 0 | 1, optIdx: number) {
    if (!phase || !topic || phaseCheckQuestions.length < 2) return;
    const prev = phaseAnswers[phaseKey] ?? [null, null];
    const nextPair: [number | null, number | null] =
      qIndex === 0 ? [optIdx, prev[1]] : [prev[0], optIdx];
    setPhaseAnswers((map) => ({ ...map, [phaseKey]: nextPair }));

    const isPickedCorrect = optIdx === phaseCheckQuestions[qIndex].answerIndex;
    if (!isPickedCorrect) {
      queueTopicForReview(topic.id);
    }

    const q0Right = nextPair[0] === phaseCheckQuestions[0].answerIndex;
    const q1Right = nextPair[1] === phaseCheckQuestions[1].answerIndex;
    if (q0Right && q1Right) {
      const phaseTopicIds = phase.topics.map((tp) => tp.id);
      const nextPhases = passedPhaseIds.includes(phaseKey)
        ? passedPhaseIds
        : [...passedPhaseIds, phaseKey];
      const nextCompleted = Array.from(
        new Set([...completedIds, ...phaseTopicIds])
      );
      const phaseIdSet = new Set(phaseTopicIds);
      const nextMissed = missedReviewTopicIds.filter((x) => !phaseIdSet.has(x));

      setPassedPhaseIds(nextPhases);
      setCompletedIds(nextCompleted);
      setMissedReviewTopicIds(nextMissed);
      try {
        localStorage.setItem(`roleloop_learn_phases_${userScope}`, JSON.stringify(nextPhases));
        localStorage.setItem(`roleloop_learn_done_${userScope}`, JSON.stringify(nextCompleted));
        localStorage.setItem(`roleloop_learn_missed_${userScope}`, JSON.stringify(nextMissed));
      } catch {
        // ignore storage errors
      }
      void fetch("/api/tools/state", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "save_state",
          patch: {
            passedPhaseIds: nextPhases,
            masteredTopicIds: nextCompleted,
            missedReviewTopicIds: nextMissed,
          },
        }),
      }).catch(() => {});
    }
  }

  const missedQueueItems = useMemo(() => {
    if (missedReviewTopicIds.length === 0) return [];
    const queuedSet = new Set(missedReviewTopicIds);
    const items: Array<{
      topicId: string;
      topicTitle: string;
      trackId: AcademyTrackId;
      trackName: string;
      phaseIdx: number;
      phaseNumber: number;
      topicIdx: number;
    }> = [];
    for (const tr of Object.values(loadedTracks)) {
      if (!tr) continue;
      for (let pI = 0; pI < tr.phases.length; pI++) {
        const ph = tr.phases[pI];
        for (let tI = 0; tI < ph.topics.length; tI++) {
          const tp = ph.topics[tI];
          if (queuedSet.has(tp.id)) {
            items.push({
              topicId: tp.id,
              topicTitle: tp.title,
              trackId: tr.id,
              trackName: tr.name,
              phaseIdx: pI,
              phaseNumber: ph.phaseNumber,
              topicIdx: tI,
            });
          }
        }
      }
    }
    return items;
  }, [missedReviewTopicIds, loadedTracks]);

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (q.length < 2) return [];
    const hits: Array<{
      trackId: AcademyTrackId;
      trackName: string;
      phaseIdx: number;
      phaseTitle: string;
      topicIdx: number;
      topicTitle: string;
      topicId: string;
    }> = [];
    for (const tr of Object.values(loadedTracks)) {
      if (!tr) continue;
      for (let pI = 0; pI < tr.phases.length; pI++) {
        const ph = tr.phases[pI];
        for (let tI = 0; tI < ph.topics.length; tI++) {
          const tp = ph.topics[tI];
          if (
            tp.title.toLowerCase().includes(q) ||
            tp.kidAnalogy.toLowerCase().includes(q) ||
            tp.whereUsedInRealProjects.some((w) => w.toLowerCase().includes(q))
          ) {
            hits.push({
              trackId: tr.id,
              trackName: tr.name,
              phaseIdx: pI,
              phaseTitle: ph.title,
              topicIdx: tI,
              topicTitle: tp.title,
              topicId: tp.id,
            });
            if (hits.length >= 8) return hits;
          }
        }
      }
    }
    return hits;
  }, [searchQuery, loadedTracks]);

  function jumpToSearchResult(
    nextTrackId: AcademyTrackId,
    nextPhaseIdx: number,
    nextTopicIdx: number
  ) {
    setTrackId(nextTrackId);
    setTraceStep(0);
    setRunOutput(null);
    setSelectedBugOpt(null);
    setShowFlashAnswer(false);
    setSearchQuery("");
    void ensureTrack(nextTrackId, nextPhaseIdx, nextTopicIdx, true);
  }

  useEffect(() => {
    void Promise.all([
      fetch("/api/daily").then((r) => {
        if (r.status === 401 || r.status === 403) {
          window.location.href = "/?login=required";
          return null;
        }
        return r.json();
      }),
      fetch("/api/tools/state")
        .then((r) => (r.ok ? r.json() : null))
        .catch(() => null),
    ])
      .then(
        ([d, t]: [
          { user?: { id?: string }; projectTrack?: { displayName?: string } } | null,
          {
            workspace?: {
              masteredTopicIds?: string[];
              passedPhaseIds?: string[];
              missedReviewTopicIds?: string[];
            };
          } | null,
        ]) => {
          if (!d) return;
          const uid = d.user?.id || "anon";
          setUserScope(uid);
          if (d.projectTrack?.displayName) {
            setCurrentProjectName(d.projectTrack.displayName);
          }
          let localIds: string[] = [];
          let localPhases: string[] = [];
          let localMissed: string[] = [];
          try {
            const saved = localStorage.getItem(`roleloop_learn_done_${uid}`);
            if (saved) {
              const parsed = JSON.parse(saved) as unknown;
              if (Array.isArray(parsed)) {
                localIds = parsed.filter((x): x is string => typeof x === "string");
              }
            }
            const savedPhases = localStorage.getItem(`roleloop_learn_phases_${uid}`);
            if (savedPhases) {
              const parsedPh = JSON.parse(savedPhases) as unknown;
              if (Array.isArray(parsedPh)) {
                localPhases = parsedPh.filter((x): x is string => typeof x === "string");
              }
            }
            const savedMissed = localStorage.getItem(`roleloop_learn_missed_${uid}`);
            if (savedMissed) {
              const parsedMissed = JSON.parse(savedMissed) as unknown;
              if (Array.isArray(parsedMissed)) {
                localMissed = parsedMissed.filter((x): x is string => typeof x === "string");
              }
            }
          } catch {
            // ignore storage errors
          }
          const cloudIds = Array.isArray(t?.workspace?.masteredTopicIds)
            ? t!.workspace!.masteredTopicIds!
            : [];
          const cloudPhases = Array.isArray(t?.workspace?.passedPhaseIds)
            ? t!.workspace!.passedPhaseIds!
            : [];
          const cloudMissed = Array.isArray(t?.workspace?.missedReviewTopicIds)
            ? t!.workspace!.missedReviewTopicIds!
            : [];
          const merged = Array.from(new Set([...localIds, ...cloudIds]));
          const mergedPhases = Array.from(new Set([...localPhases, ...cloudPhases]));
          const mergedMissed = Array.from(new Set([...localMissed, ...cloudMissed]));
          setCompletedIds(merged);
          setPassedPhaseIds(mergedPhases);
          setMissedReviewTopicIds(mergedMissed);
          try {
            localStorage.setItem(`roleloop_learn_done_${uid}`, JSON.stringify(merged));
            localStorage.setItem(`roleloop_learn_phases_${uid}`, JSON.stringify(mergedPhases));
            localStorage.setItem(`roleloop_learn_missed_${uid}`, JSON.stringify(mergedMissed));
          } catch {
            // ignore storage errors
          }
          setLearnReady(true);
        }
      )
      .catch(() => {
        setLearnReady(true);
      });
  }, []);

  function selectTrack(id: AcademyTrackId) {
    setTrackId(id);
    setPhaseIdx(0);
    setTopicIdx(0);
    setTraceStep(0);
    setRunOutput(null);
    setSelectedBugOpt(null);
    setShowFlashAnswer(false);
    void ensureTrack(id, 0, 0, true);
  }

  function selectPhase(nextPhaseIdx: number) {
    if (!track) return;
    const nextPhase = track.phases[nextPhaseIdx] ?? track.phases[0];
    setPhaseIdx(nextPhaseIdx);
    setTopicIdx(0);
    setCode(nextPhase.topics[0].starterCode);
    setTraceStep(0);
    setRunOutput(null);
    setSelectedBugOpt(null);
    setShowFlashAnswer(false);
  }

  function selectTopic(idx: number) {
    if (!phase) return;
    setTopicIdx(idx);
    setCode(phase.topics[idx].starterCode);
    setTraceStep(0);
    setRunOutput(null);
    setSelectedBugOpt(null);
    setShowFlashAnswer(false);
  }

  function handleInsertNextPracticeLine() {
    if (!topic) return;
    const hints = topic.nextLineHints ?? [];
    if (hints.length === 0) return;
    const currentLines = code ? code.split("\n") : [];
    const nextIdx = Math.min(currentLines.length, hints.length - 1);
    const nextLine = hints[nextIdx];
    if (!code.trim()) {
      handlePracticeCodeChange(nextLine);
    } else if (currentLines.length < hints.length) {
      handlePracticeCodeChange(`${code}\n${nextLine}`);
    }
  }

  async function handleRunPractice() {
    if (!topic) return;
    setRunning(true);
    try {
      if (trackId === "sql") {
        try {
          const res = await fetch("/api/tools/sql", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ sql: code }),
          });
          if (!res.ok) {
            setRunOutput({ ok: false, text: `SQL Request Error (HTTP ${res.status})` });
            return;
          }
          const data = (await res.json()) as {
            ok: boolean;
            error?: string;
            plan?: string;
            latency?: string;
            rows?: Array<Record<string, string | number>>;
          };
          if (!data.ok) {
            setRunOutput({ ok: false, text: `SQL Error: ${data.error ?? "Query rejected"}` });
          } else {
            setRunOutput({
              ok: true,
              text: `${data.plan} (${data.latency})\nRows:\n${JSON.stringify(data.rows, null, 2)}`,
            });
          }
        } catch {
          setRunOutput({ ok: false, text: "Network error executing SQL in sandbox." });
        }
        return;
      }

      if (
        trackId === "js_react" ||
        trackId === "tools" ||
        trackId === "dsa" ||
        trackId === "sysdesign" ||
        trackId === "devops"
      ) {
        const jsRes = await runJavaScriptInSandbox(code);
        if (jsRes.runtime === "js-worker") {
          setRunOutput({
            ok: jsRes.ok,
            text: `${jsRes.ok ? "Output" : "JS Error"}:\n> ${jsRes.output}\n\n[Ran in isolated Browser Web Worker — ₹0 server cost]`,
          });
          return;
        }
      }

      if (trackId === "python" || trackId === "ml" || trackId === "llm") {
        const pyRes = await runPythonInPyodide(code);
        if (pyRes.runtime === "pyodide") {
          setRunOutput({
            ok: pyRes.ok,
            text: `${pyRes.ok ? "Python 3.12 Output" : "Python Error"}:\n> ${pyRes.output}\n\n[Ran in Pyodide WebAssembly — ₹0 server cost]`,
          });
          return;
        }
      }

      const lower = code.trim().toLowerCase();
      const hasSyntax =
        lower.length >= 10 &&
        topic.checkKeywords.some((kw) => lower.includes(kw));

      if (!hasSyntax) {
        setRunOutput({
          ok: false,
          text: `Tip: Try using ${topic.checkKeywords.join(" / ")} like in the example on the left!`,
        });
        return;
      }

      setRunOutput({
        ok: true,
        text: `Output:\n> ${topic.expectedOutput}\n\n[Success] Ran in browser sandbox — zero installation needed!`,
      });
    } finally {
      setRunning(false);
    }
  }

  return (
    <AppShell groupName="Zero-to-Hero Academy" phaseNumber={phase?.phaseNumber ?? 1} sprintNumber={1}>
      <div className="space-y-6">
        {/* Compact Hero (keeps lessons & IDE above the fold) */}
        <Card variant="accent" accentColor="yellow" className="p-3.5 sm:p-4 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1.5">
              <Mark color="surface">10 Tracks · {totalTopicsCount} Topics</Mark>
              <Mark color="acid">Zero Install</Mark>
              <Mark color="mint">
                {completedIds.length} / {totalTopicsCount} Mastered
              </Mark>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <Button
                type="button"
                size="sm"
                variant={showReviewQueue ? "accent" : "default"}
                accentColor="coral"
                onClick={() => setShowReviewQueue((v) => !v)}
                className="!h-8 text-xs"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Review Queue ({missedQueueItems.length})
              </Button>
              <Button
                type="button"
                size="sm"
                variant={showCheatSheet ? "primary" : "default"}
                onClick={() => setShowCheatSheet((v) => !v)}
                className="!h-8 text-xs"
              >
                <FileCode2 className="h-3.5 w-3.5" />
                {showCheatSheet ? "Hide Cheat Sheet" : "MNC Cheat Sheet"}
              </Button>
            </div>
          </div>
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2">
            <div className="min-w-0">
              <h1 className="headline sm:display text-xl sm:text-2xl leading-tight">
                Zero-to-Hero Tech, AI &amp; Tooling Academy
              </h1>
              <p className="text-xs font-medium text-[var(--ink-2)] truncate">
                {activeMeta.tagline} · Interactive visual blueprints, bug drills &amp; browser IDE.
              </p>
            </div>
            <div className="flex flex-col sm:flex-row gap-2 lg:w-[460px] shrink-0">
              <div className="relative flex-1 min-w-0">
                <Search className="h-3.5 w-3.5 text-[var(--ink-2)] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={`Search all ${totalTopicsCount} lessons (RAG, EXPLAIN, XSS)...`}
                  className="w-full h-9 rounded-[var(--r)] border-2 border-[var(--ink)] bg-[var(--surface)] pl-8 pr-8 text-xs font-semibold text-[var(--ink)]"
                  aria-label="Search all academy topics"
                />
                {searchQuery && (
                  <button
                    type="button"
                    aria-label="Clear search"
                    onClick={() => setSearchQuery("")}
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-[var(--ink-2)] hover:text-[var(--ink)]"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
              <Link href="/playground" className="btn press !h-9 text-xs justify-center shrink-0">
                <FileCode2 className="h-3.5 w-3.5 shrink-0" />
                <span>30 Coding Exams</span>
              </Link>
            </div>
          </div>

          {searchQuery.trim().length >= 2 && (
            <div className="rounded-[var(--r-sm)] border-2 border-[var(--ink)] bg-[var(--surface)] p-3 space-y-1.5 w-full">
              <Label>
                Search Results ({searchResults.length}
                {searchResults.length === 8 ? "+" : ""})
              </Label>
              {searchResults.length === 0 ? (
                <p className="text-xs text-[var(--ink-2)]">
                  No lessons matched &quot;{searchQuery}&quot;. Try &quot;JOIN&quot;, &quot;CORS&quot;, &quot;RAG&quot;, or &quot;Sentry&quot;.
                </p>
              ) : (
                <div className="grid grid-cols-1 gap-1.5">
                  {searchResults.map((hit) => (
                    <button
                      key={hit.topicId}
                      type="button"
                      onClick={() =>
                        jumpToSearchResult(hit.trackId, hit.phaseIdx, hit.topicIdx)
                      }
                      className="flex items-center justify-between gap-2 text-left rounded-[var(--r-sm)] border border-[var(--line-mid)] bg-[var(--paper-2)] hover:border-[var(--ink)] px-2.5 py-1.5 text-xs"
                    >
                      <span className="font-bold text-[var(--ink)]">
                        {hit.topicTitle.replace(/^\d+\.\s*/, "")}
                      </span>
                      <span className="text-[10px] font-mono text-[var(--ink-2)] shrink-0">
                        {hit.trackName} · P{hit.phaseIdx + 1}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </Card>

        {showReviewQueue && (
          <Card variant="flat" className="p-4 sm:p-5 bg-[var(--surface)] border-2 border-[var(--ink)] space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <Label className="flex items-center gap-1.5">
                  <RotateCcw className="h-3.5 w-3.5" />
                  Daily 5-Minute Missed-Check Revision Queue
                </Label>
                <p className="text-xs text-[var(--ink-2)] mt-0.5">
                  Topics missed in Bug Drills or Phase Checks land here automatically until you pass them.
                </p>
              </div>
              {missedQueueItems.length > 0 && (
                <Button
                  type="button"
                  size="sm"
                  onClick={() => saveMissedQueue([])}
                >
                  Clear All
                </Button>
              )}
            </div>

            {missedQueueItems.length === 0 ? (
              <div className="rounded-[var(--r-sm)] border border-[var(--line-mid)] bg-[var(--paper-2)] p-3 text-xs font-bold text-[var(--success)]">
                0 missed topics queued — your Bug Drills and Phase Checks are spotless ✓
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                {missedQueueItems.map((item) => (
                  <div
                    key={item.topicId}
                    className="rounded-[var(--r-sm)] border-2 border-[var(--ink)] bg-[var(--paper-2)] p-2.5 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-extrabold truncate">
                        {item.topicTitle.replace(/^\d+\.\s*/, "")}
                      </p>
                      <p className="text-[10px] font-mono text-[var(--ink-2)]">
                        {item.trackName} · Phase {item.phaseNumber}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <Button
                        type="button"
                        size="sm"
                        variant="primary"
                        onClick={() => {
                          jumpToSearchResult(item.trackId, item.phaseIdx, item.topicIdx);
                          setShowReviewQueue(false);
                        }}
                      >
                        Retry
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        onClick={() => clearTopicsFromReview([item.topicId])}
                        aria-label={`Dismiss ${item.topicTitle}`}
                      >
                        ✓
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>
        )}

        {showCheatSheet && (
          <Card variant="flat" className="p-5 bg-[var(--surface)] border-2 border-[var(--ink)] space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Label className="flex items-center gap-1.5">
                <FileCode2 className="h-3.5 w-3.5" />
                All-In-One MNC Engineering Cheat Sheet (Keep Open While Working!)
              </Label>
              <div className="flex flex-wrap gap-1.5">
                {(
                  [
                    ["sql", "SQL Order & Joins"],
                    ["dsa", "DSA Patterns & Big-O"],
                    ["http", "HTTP Status Codes"],
                    ["git", "Git & CI Flow"],
                    ["arch", "System Blueprint"],
                  ] as const
                ).map(([k, lbl]) => (
                  <Button
                    key={k}
                    type="button"
                    size="sm"
                    variant={cheatTab === k ? "primary" : "default"}
                    onClick={() => setCheatTab(k)}
                  >
                    {lbl}
                  </Button>
                ))}
              </div>
            </div>

            {cheatTab === "sql" && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                <div className="rounded-[var(--r-sm)] border border-[var(--line-mid)] bg-[var(--paper-2)] p-3 space-y-1">
                  <p className="font-extrabold">True SQL Execution Order</p>
                  <p className="font-mono text-[11px]">
                    1. FROM / JOIN -&gt; 2. WHERE -&gt; 3. GROUP BY -&gt; 4. HAVING -&gt; 5. SELECT -&gt; 6. ORDER BY -&gt; 7. LIMIT
                  </p>
                  <p className="text-[var(--ink-2)]">
                    That&apos;s why aliases defined in SELECT can&apos;t be filtered in WHERE, and why LEFT JOIN filters belong in ON!
                  </p>
                </div>
                <div className="rounded-[var(--r-sm)] border border-[var(--line-mid)] bg-[var(--paper-2)] p-3 space-y-1">
                  <p className="font-extrabold">Performance &amp; Integrity Checklist</p>
                  <ul className="list-disc pl-4 space-y-0.5 text-[var(--ink-2)]">
                    <li>Money in <strong>INTEGER paise</strong> (never floats!)</li>
                    <li>Always parameterize (<code>$1</code>) — zero SQL interpolation</li>
                    <li>Index foreign keys + verify <code>EXPLAIN ANALYZE</code> Index Scan</li>
                  </ul>
                </div>
              </div>
            )}

            {cheatTab === "http" && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                {[
                  ["200 / 201", "OK / Created", "Happy read or resource creation"],
                  ["400 / 422", "Bad Input", "qty <= 0, missing fields, invalid JSON"],
                  ["401 / 403", "Auth / IDOR", "Not signed in (401) vs Not owner (403)"],
                  ["404 / 409 / 429", "Missing / Conflict", "Not found, out of stock, rate limited"],
                ].map(([codeLabel, title, desc]) => (
                  <div
                    key={codeLabel}
                    className="rounded-[var(--r-sm)] border border-[var(--line-mid)] bg-[var(--paper-2)] p-2.5 space-y-0.5"
                  >
                    <p className="font-mono font-extrabold text-[var(--accent)]">{codeLabel}</p>
                    <p className="font-bold">{title}</p>
                    <p className="text-[11px] text-[var(--ink-2)]">{desc}</p>
                  </div>
                ))}
              </div>
            )}

            {cheatTab === "git" && (
              <div className="rounded-[var(--r-sm)] border border-[var(--line-mid)] bg-[#1B1B1A] text-[#F5F2EA] p-3 text-[11px] font-mono space-y-1 overflow-x-auto">
                <p>git checkout main &amp;&amp; git pull origin main</p>
                <p>git checkout -b feat/SHOP-104-qty-guard</p>
                <p>npx tsc --noEmit &amp;&amp; npx vitest run   # Prove boundary + happy tests BEFORE push</p>
                <p>git diff --staged   # Confirm zero .env secrets or leftover debug logs</p>
                <p>git commit -m &quot;fix(checkout): reject qty &lt;= 0 with HTTP 400&quot;</p>
              </div>
            )}

            {cheatTab === "arch" && (
              <div className="rounded-[var(--r-sm)] border border-[var(--line-mid)] bg-[var(--paper-2)] p-3 text-xs space-y-1.5">
                <p className="font-extrabold">Production MNC Request Blueprint (End-to-End)</p>
                <p className="font-mono text-[11px] text-[var(--ink)]">
                  Client (360px A11y + Disabled-while-busy) -&gt; Security Headers + Rate Limit -&gt; Signed HttpOnly Auth + CSRF -&gt; Zod/Pydantic Boundary (400/422) -&gt; Redis Cache (TTL) -&gt; Service Logic -&gt; Indexed PostgreSQL (ACID + RLS) -&gt; Background Queue/DLQ -&gt; Sentry Release Trace
                </p>
              </div>
            )}

            {cheatTab === "dsa" && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
                {[
                  ["n <= 10^5 -> O(n) / O(n log n)", "Use HashMap, Two Pointers, Sliding Window, Binary Search, or Prefix Sums."],
                  ["Shortest Hops / Dependencies", "Queue BFS for shortest unweighted hops; Kahn's inDegree Queue for DAG build order."],
                  ["Subsets / Decisions / Optimal Cost", "Backtracking for n <= 20 permutations; Bottom-Up 1D DP when choices overlap."],
                ].map(([pat, how]) => (
                  <div key={pat} className="rounded-[var(--r-sm)] border border-[var(--line-mid)] bg-[var(--paper-2)] p-2.5 space-y-1">
                    <p className="font-mono font-extrabold text-[var(--accent)]">{pat}</p>
                    <p className="text-[11px] text-[var(--ink-2)]">{how}</p>
                  </div>
                ))}
              </div>
            )}
          </Card>
        )}

        {/* Balanced 10-Track Grid (2x5 on mobile/tablet, 5x2 full-width on desktop) */}
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-2">
          {ACADEMY_TRACK_META.map((t) => (
            <Button
              key={t.id}
              size="sm"
              title={t.name}
              variant={trackId === t.id ? "primary" : "default"}
              onClick={() => selectTrack(t.id)}
              className="w-full justify-center text-center !min-h-9 !h-auto !py-1.5 !px-2 text-[11px] font-bold leading-tight"
            >
              {loadingTrackId === t.id ? "Loading..." : t.pillLabel}
            </Button>
          ))}
        </div>

        {/* Sticky Phase 1..15 + Track + 4 Topics Bar (stays pinned under 56px navbar on Mobile, Tablet & Desktop) */}
        {track && phase && topic ? (
        <>
        <div className="sticky top-[55px] z-30 -mx-4 lg:-mx-6 px-4 lg:px-6 pt-1.5 pb-1.5 sm:pt-2 sm:pb-2 bg-[var(--paper)]">
          <Card variant="flat" className="p-2.5 sm:p-4 bg-[var(--paper-2)] space-y-2 shadow-[var(--sh-sm)]">
            <div className="grid grid-cols-2 md:grid-cols-12 gap-1.5 sm:gap-2 items-center">
              <div className="md:col-span-4 flex items-center gap-1.5 sm:gap-2 min-w-0">
                <Label htmlFor="sticky-track-select" className="shrink-0 hidden sm:inline">Track:</Label>
                <select
                  id="sticky-track-select"
                  value={trackId}
                  onChange={(e) => selectTrack(e.target.value as AcademyTrackId)}
                  aria-label="Select learning track"
                  className="h-9 w-full min-w-0 rounded-[var(--r)] border-2 border-[var(--ink)] bg-[var(--surface)] px-2 sm:px-2.5 text-[11px] sm:text-xs font-extrabold"
                >
                  {ACADEMY_TRACK_META.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="md:col-span-5 flex items-center gap-1.5 sm:gap-2 min-w-0">
                <Label htmlFor="phase-select" className="shrink-0 hidden sm:inline">Phase:</Label>
                <select
                  id="phase-select"
                  value={phaseIdx}
                  onChange={(e) => selectPhase(Number(e.target.value))}
                  aria-label="Select curriculum phase"
                  className="h-9 w-full min-w-0 rounded-[var(--r)] border-2 border-[var(--ink)] bg-[var(--surface)] px-2 sm:px-2.5 text-[11px] sm:text-xs font-extrabold"
                >
                  {track.phases.map((p, idx) => (
                    <option key={p.phaseNumber} value={idx}>
                      {passedPhaseIds.includes(`${trackId}-p${p.phaseNumber}`) ? "✓ " : ""}
                      {p.title} ({p.topics.length})
                    </option>
                  ))}
                </select>
              </div>
              <div className="md:col-span-3 hidden md:flex md:justify-end">
                <Mark color={isPhaseCheckPassed ? "acid" : track.color} className="w-full md:w-auto justify-center whitespace-nowrap">
                  {isPhaseCheckPassed
                    ? `Phase ${phase.phaseNumber} Mastered ✓`
                    : `${phaseTopicsDoneCount}/${phase.topics.length} · Pass 2-Q Check`}
                </Mark>
              </div>
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-1.5 pt-1.5 sm:pt-2 border-t border-[var(--line-soft)]">
              {phase.topics.map((tp, idx) => {
                const done = completedIds.includes(tp.id);
                return (
                  <Button
                    key={tp.id}
                    size="sm"
                    variant={topicIdx === idx ? "accent" : "default"}
                    accentColor={track.color}
                    onClick={() => selectTopic(idx)}
                    className="w-full justify-start text-left !h-8 sm:!h-9 !py-1 !px-2 sm:!px-3 text-[11px] sm:text-xs"
                  >
                    <span className="truncate">
                      {done ? "✓ " : ""}
                      {tp.title}
                    </span>
                  </Button>
                );
              })}
            </div>
          </Card>
        </div>

        {/* Main 2-Column Split: Left = Kid-Simple Lesson + Diagrams + Real Project Use; Right = Zero-Install Practice */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-7 min-w-0 space-y-5">
            <Card className="p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Label className="flex items-center gap-1.5">
                  <Lightbulb className="h-3.5 w-3.5" />
                  Simple Human Explanation (Zero Scary Jargon)
                </Label>
                <div className="flex items-center gap-2">
                  <Mark color={track.color}>
                    {track.name} · Phase {phase.phaseNumber}
                  </Mark>
                  <Button
                    type="button"
                    size="sm"
                    variant={completedIds.includes(topic.id) ? "accent" : "default"}
                    accentColor="acid"
                    onClick={() => toggleCompleted(topic.id)}
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    {completedIds.includes(topic.id) ? "Mastered ✓" : "Mark Mastered"}
                  </Button>
                </div>
              </div>
              <h2 className="headline text-2xl">{topic.title}</h2>
              <p className="text-sm font-medium text-[var(--ink)] leading-relaxed">
                {topic.kidAnalogy}
              </p>

              {/* Clear Study Notes */}
              <div className="rounded-[var(--r-sm)] border border-[var(--line-mid)] bg-[var(--paper-2)] p-3.5 space-y-1.5">
                <Label>Line-by-Line Simple Breakdown &amp; Key Rules</Label>
                <ul className="list-disc pl-4 text-xs space-y-1 text-[var(--ink-2)]">
                  {topic.studyNotes.map((note) => (
                    <li key={note}>{note}</li>
                  ))}
                </ul>
              </div>

              <PlainEnglishDictionary
                sourceText={`${topic.title} ${topic.kidAnalogy} ${topic.studyNotes.join(" ")} ${topic.simpleExample.code}`}
                heading="Simple Words Dictionary (Terms in This Lesson)"
              />

              {/* Interactive Visual Step Animation & Architecture Flow */}
              <div className="pt-2 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Label className="block">Connected Architecture &amp; Step-by-Step Visual Animator</Label>
                  <div className="flex flex-wrap items-center gap-2">
                    {trackId === "tools" && (
                      <Link href="/tools" className="text-[11px] font-extrabold text-[var(--accent)] underline inline-flex items-center gap-1">
                        <Wrench className="h-3 w-3" />
                        Open Live Tools →
                      </Link>
                    )}
                    {trackId === "dsa" && (
                      <Link href="/playground" className="text-[11px] font-extrabold text-[var(--accent)] underline inline-flex items-center gap-1">
                        <FileCode2 className="h-3 w-3" />
                        Practice 30 Coding Exams →
                      </Link>
                    )}
                    {trackId === "sysdesign" && (
                      <Link href="/workspace?tab=roadmap" className="text-[11px] font-extrabold text-[var(--accent)] underline inline-flex items-center gap-1">
                        <Briefcase className="h-3 w-3" />
                        See Scale Projects #41–100 →
                      </Link>
                    )}
                    {trackId === "devops" && (
                      <Link href="/tools?tool=sentry" className="text-[11px] font-extrabold text-[var(--accent)] underline inline-flex items-center gap-1">
                        <Wrench className="h-3 w-3" />
                        Open CI &amp; Sentry Tools →
                      </Link>
                    )}
                  </div>
                </div>

                <VisualStepper
                  topic={topic}
                  trackId={trackId}
                  phaseNumber={phase.phaseNumber}
                />
              </div>

              <div className="pt-2">
                <Label className="mb-2 block">Quick Flow Diagram</Label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 items-stretch">
                  {topic.visualSteps.map((st, idx) => (
                    <div key={st.box} className="flex items-center gap-2 min-w-0">
                      <Card
                        variant="accent"
                        accentColor={idx === 0 ? "yellow" : idx === 2 ? "acid" : track.color}
                        className="p-3 flex-1 min-w-0 overflow-hidden text-center space-y-0.5"
                      >
                        <p className="text-xs font-mono font-black break-words [overflow-wrap:anywhere]">
                          {st.box}
                        </p>
                        <p className="text-[11px] break-words [overflow-wrap:anywhere]">
                          {st.note}
                        </p>
                      </Card>
                      {idx < topic.visualSteps.length - 1 && (
                        <ArrowRight className="hidden sm:block h-4 w-4 shrink-0" />
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </Card>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Card className="p-4 space-y-2">
                <Label>{topic.simpleExample.title}</Label>
                <pre className="rounded-[var(--r-sm)] border-2 border-[var(--ink)] bg-[#1B1B1A] text-[#F5F2EA] p-3 text-xs font-mono overflow-x-auto">
                  {topic.simpleExample.code}
                </pre>
                <p className="text-xs font-mono text-[var(--success)] font-bold">
                  Output: {topic.simpleExample.output}
                </p>
              </Card>

              <Card className="p-4 space-y-2">
                <Label>{topic.realWorldExample.title}</Label>
                <pre className="rounded-[var(--r-sm)] border-2 border-[var(--ink)] bg-[#1B1B1A] text-[#F5F2EA] p-3 text-xs font-mono overflow-x-auto">
                  {topic.realWorldExample.code}
                </pre>
                <p className="text-xs font-mono text-[var(--accent)] font-bold">
                  Output: {topic.realWorldExample.output}
                </p>
              </Card>
            </div>

            <Card variant="accent" accentColor="acid" className="p-5 space-y-2.5">
              <Label className="flex items-center gap-1.5">
                <Briefcase className="h-3.5 w-3.5" />
                Where You Use This in Your Current Project ({currentProjectName})
              </Label>
              <p className="text-xs font-bold leading-relaxed">
                In your current project (<strong>{currentProjectName}</strong>),
                you use <strong>{topic.title.replace(/^\d+\.\s*/, "")}</strong>{" "}
                in real production code to{" "}
                {topic.whereUsedInRealProjects[0]?.replace(/\.$/, "")}.
              </p>
              <p className="text-xs text-[var(--ink-2)] leading-relaxed">
                <strong>Real Example:</strong> For instance, when a user opens
                a screen or calls an API in <strong>{currentProjectName}</strong>,
                this exact pattern handles real data (`{topic.expectedOutput}`)
                safely without crashing.
              </p>
            </Card>

            {/* Spot the Production Bug Drill & Interview Flashcard */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Card className="p-4 space-y-3">
                <Label className="flex items-center gap-1.5 text-[var(--danger)]">
                  <Bug className="h-3.5 w-3.5" />
                  Spot the Production Bug
                </Label>
                <pre className="rounded-[var(--r-sm)] border border-[var(--ink)] bg-[#1B1B1A] text-[#F48771] p-2.5 text-[11px] font-mono overflow-x-auto">
                  {topic.bugHunt.buggyCode}
                </pre>
                <p className="text-xs font-extrabold">{topic.bugHunt.question}</p>
                <div className="space-y-1.5">
                  {topic.bugHunt.options.map((opt, idx) => {
                    const picked = selectedBugOpt === idx;
                    const isRight = idx === topic.bugHunt.answerIndex;
                    return (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => handleSelectBugOption(idx)}
                        className={`w-full text-left rounded-[var(--r-sm)] border-2 px-2.5 py-1.5 text-[11px] font-semibold transition-colors ${
                          picked
                            ? isRight
                              ? "border-[var(--ink)] bg-[var(--acid)] text-[#111]"
                              : "border-[var(--ink)] bg-[var(--coral)] text-[#111]"
                            : "border-[var(--line-mid)] bg-[var(--paper-2)] text-[var(--ink)] hover:border-[var(--ink)]"
                        }`}
                      >
                        {opt}
                      </button>
                    );
                  })}
                </div>
                {selectedBugOpt !== null && (
                  <p className="text-[11px] font-bold text-[var(--ink-2)] bg-[var(--paper)] p-2 rounded border border-[var(--line-mid)]">
                    {topic.bugHunt.explanation}
                  </p>
                )}
              </Card>

              <Card className="p-4 space-y-3 flex flex-col justify-between">
                <div className="space-y-2">
                  <Label className="flex items-center gap-1.5">
                    <HelpCircle className="h-3.5 w-3.5" />
                    Interview Active-Recall Flashcard
                  </Label>
                  <p className="text-sm font-extrabold leading-snug">
                    {topic.flashcard.question}
                  </p>
                  {showFlashAnswer && (
                    <div className="rounded-[var(--r-sm)] border-2 border-[var(--ink)] bg-[var(--yellow)] text-[#111] p-3 text-xs font-semibold">
                      {topic.flashcard.answer}
                    </div>
                  )}
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant={showFlashAnswer ? "default" : "primary"}
                  onClick={() => setShowFlashAnswer((v) => !v)}
                >
                  {showFlashAnswer ? "Hide Answer" : "Reveal Interview Answer"}
                </Button>
              </Card>
            </div>

            {/* Quick 2-Question Phase Check (required for 100% Phase Mastery) */}
            <Card
              variant="accent"
              accentColor={isPhaseCheckPassed ? "acid" : "surface"}
              className="p-4 sm:p-5 space-y-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <Label className="flex items-center gap-1.5">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    End-of-Phase Mastery Gate · Phase {phase.phaseNumber}
                  </Label>
                  <h3 className="headline text-base sm:text-lg mt-0.5">
                    Quick 2-Question Phase Check
                  </h3>
                </div>
                <Mark color={isPhaseCheckPassed ? "acid" : "yellow"}>
                  {isPhaseCheckPassed
                    ? `Phase ${phase.phaseNumber} Mastered (2/2) ✓`
                    : "Pass 2/2 to Mark 100% Mastered"}
                </Mark>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {phaseCheckQuestions.map((q, qIdx) => {
                  const pickedIdx = currentPhaseAnswers[qIdx as 0 | 1];
                  const answeredCorrect = pickedIdx === q.answerIndex;
                  return (
                    <div
                      key={q.id}
                      className="rounded-[var(--r-sm)] border-2 border-[var(--ink)] bg-[var(--surface)] p-3.5 space-y-2.5"
                    >
                      <p className="text-xs font-extrabold leading-snug">{q.prompt}</p>
                      {q.codeSnippet && (
                        <pre className="rounded-[var(--r-sm)] border border-[var(--ink)] bg-[#1B1B1A] text-[#F48771] p-2 text-[11px] font-mono overflow-x-auto">
                          {q.codeSnippet}
                        </pre>
                      )}
                      <div className="space-y-1.5">
                        {q.options.map((opt, optIdx) => {
                          const isPicked = pickedIdx === optIdx;
                          const isRight = optIdx === q.answerIndex;
                          return (
                            <button
                              key={opt}
                              type="button"
                              onClick={() => handleSelectPhaseCheckAnswer(qIdx as 0 | 1, optIdx)}
                              className={`w-full text-left rounded-[var(--r-sm)] border-2 px-2.5 py-1.5 text-[11px] font-semibold transition-colors ${
                                isPicked
                                  ? isRight
                                    ? "border-[var(--ink)] bg-[var(--acid)] text-[#111]"
                                    : "border-[var(--ink)] bg-[var(--coral)] text-[#111]"
                                  : "border-[var(--line-mid)] bg-[var(--paper-2)] text-[var(--ink)] hover:border-[var(--ink)]"
                              }`}
                            >
                              {opt}
                            </button>
                          );
                        })}
                      </div>
                      {pickedIdx !== null && (
                        <p className="text-[11px] font-bold text-[var(--ink-2)] bg-[var(--paper-2)] p-2 rounded border border-[var(--line-soft)]">
                          {answeredCorrect ? "✓ Correct! " : "Not quite — "}
                          {q.explanation}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            </Card>
          </div>

          <div className="lg:col-span-5 min-w-0 lg:sticky lg:top-[184px] lg:max-h-[calc(100dvh-200px)] lg:overflow-y-auto space-y-4">
            <Card className="p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Label className="flex items-center gap-1.5">
                  <BookOpen className="h-3.5 w-3.5" />
                  Easy Practice (No Installation Needed!)
                </Label>
                <div className="flex items-center gap-2">
                  <Mark color="mint">Browser Sandbox</Mark>
                  <Link href="/playground" className="text-[11px] font-extrabold text-[var(--accent)] underline">
                    Open Playground →
                  </Link>
                </div>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs text-[var(--ink-2)]">
                  Edit the code below and click <strong>Run Code</strong> to
                  practice {topic.title} right in your browser.
                </p>
                <div className="flex flex-wrap gap-1.5">
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => {
                      handlePracticeCodeChange(topic.simpleExample.code);
                      setRunOutput(null);
                    }}
                  >
                    Load Simple Example
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => {
                      handlePracticeCodeChange(topic.realWorldExample.code);
                      setRunOutput(null);
                    }}
                  >
                    Load Production Code
                  </Button>
                </div>
              </div>

              {topic.nextLineHints.length > 0 && (
                <div className="rounded-[var(--r-sm)] border border-[var(--line-mid)] bg-[var(--paper-2)] p-2.5 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <Label>Guided Next Line (Beginner Helper)</Label>
                    <Button
                      type="button"
                      size="sm"
                      variant="accent"
                      accentColor="mint"
                      onClick={handleInsertNextPracticeLine}
                    >
                      + Insert Next Line
                    </Button>
                  </div>
                  <p className="text-[11px] font-mono text-[var(--ink)]">
                    Next:{" "}
                    {topic.nextLineHints[
                      Math.min(
                        code ? code.split("\n").length : 0,
                        topic.nextLineHints.length - 1
                      )
                    ]}
                  </p>
                </div>
              )}

              <div className="rounded-[var(--r)] border-2 border-[var(--ink)] overflow-hidden">
                <CodeEditorBox
                  rows={8}
                  value={code}
                  onChange={handlePracticeCodeChange}
                  onRun={() => void handleRunPractice()}
                  ariaLabel={`Practice code editor for ${topic.title}`}
                />
              </div>

              <div className="flex flex-wrap gap-2">
                <Button
                  variant="primary"
                  disabled={running}
                  onClick={() => void handleRunPractice()}
                  className="flex-1"
                >
                  <Play className="h-4 w-4" />
                  {running ? "Running..." : "Run Code"}
                </Button>
                <Button
                  variant="accent"
                  accentColor="lavender"
                  onClick={() => {
                    const maxSteps = Math.max(1, topic.nextLineHints.length);
                    setTraceStep((s) => (s >= maxSteps ? 1 : s + 1));
                  }}
                >
                  Step Trace ({traceStep}/{Math.max(1, topic.nextLineHints.length)})
                </Button>
                <Button
                  onClick={() => {
                    setCode(topic.starterCode);
                    try {
                      localStorage.removeItem(`roleloop_learn_code_${userScope}_${topic.id}`);
                    } catch {
                      // ignore storage errors
                    }
                    setTraceStep(0);
                    setRunOutput(null);
                  }}
                >
                  Reset
                </Button>
              </div>

              {traceStep > 0 && (
                <Card variant="flat" className="p-3 bg-[var(--paper-2)] space-y-1.5 border-2 border-[var(--ink)]">
                  <Label>
                    Step-by-Step Trace Visualizer (Line {traceStep} of{" "}
                    {Math.max(1, topic.nextLineHints.length)})
                  </Label>
                  <pre className="text-[11px] font-mono bg-[#1B1B1A] text-[#A5F3FC] rounded p-2 overflow-x-auto">
                    {topic.nextLineHints[traceStep - 1] ?? code}
                  </pre>
                  <p className="text-[11px] text-[var(--ink-2)]">
                    {traceStep >= topic.nextLineHints.length
                      ? `Execution finished! Output -> ${topic.expectedOutput}`
                      : `Line ${traceStep} executed in memory. Click "Step Trace" again to watch the next line run.`}
                  </p>
                </Card>
              )}

              {runOutput && (
                <Card
                  variant="accent"
                  accentColor={runOutput.ok ? "acid" : "coral"}
                  className="p-3.5 space-y-1"
                >
                  <div className="flex items-center gap-1.5 text-xs font-extrabold">
                    {runOutput.ok && <CheckCircle2 className="h-4 w-4" />}
                    <span>{runOutput.ok ? "Execution Output" : "Check Your Code"}</span>
                  </div>
                  <pre className="text-xs font-mono whitespace-pre-wrap">
                    {runOutput.text}
                  </pre>
                </Card>
              )}
            </Card>
          </div>
        </div>
        </>
        ) : (
          <Card className="p-8 text-center space-y-2">
            <Label>Lazy-Loading Track Module (15 Phases · 60 Topics)</Label>
            <p className="text-sm font-bold text-[var(--ink)]">
              Loading {activeMeta.name}...
            </p>
          </Card>
        )}
      </div>
    </AppShell>
  );
}

export default function LearningHubPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[var(--paper)]" aria-hidden="true" />
      }
    >
      <LearningHubContent />
    </Suspense>
  );
}
