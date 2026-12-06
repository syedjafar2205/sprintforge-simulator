"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  FileCode2,
  Layers,
  Loader2,
  Search,
  Terminal,
  X,
} from "lucide-react";
import {
  loadVisualTrack,
  resolveLegacyTrackAndModule,
  TOTAL_VISUAL_LESSONS,
  VISUAL_TRACK_CATALOG,
} from "../../domain/visual-syllabus/catalog";
import type {
  AlgoLang,
  AnyVisualLesson,
  VisualTrack,
  VisualTrackId,
} from "../../domain/visual-syllabus/types";
import { AppShell } from "../jellykit/AppShell";
import { useScreenReady } from "../jellykit/ScreenLoader";
import { Button, Mark } from "../jellykit/ui";
import { CheatsheetModal, type CheatsheetTab } from "./CheatsheetModal";
import { CourseDrawer } from "./CourseDrawer";
import { LiveSandboxDrawer, type SandboxLang } from "./LiveSandboxDrawer";
import { AlgoCanvasEngine } from "./engines/AlgoCanvasEngine";
import { AppliedTechCanvasEngine } from "./engines/AppliedTechCanvasEngine";
import { SqlCanvasEngine } from "./engines/SqlCanvasEngine";
import { SystemDesignCanvasEngine } from "./engines/SystemDesignCanvasEngine";

export interface VisualStudioShellProps {
  initialTrackParam?: string | null;
  initialPhaseParam?: string | null;
}

const TRACK_SHORT_LABELS: Record<VisualTrackId, string> = {
  sql: "SQL DB",
  algo: "Java & Python Algo",
  sysdesign: "System Design",
  backend: "Backend APIs",
  js_react: "JS & React",
  devops: "DevOps",
  tools: "Company Tools",
  ml: "ML",
  llm: "LLMs",
};

function getCheatsheetTabForTrack(trackId: VisualTrackId): CheatsheetTab {
  if (trackId === "sql") return "sql";
  if (trackId === "algo") return "algo";
  if (trackId === "sysdesign") return "sysdesign";
  if (trackId === "devops" || trackId === "tools") return "git";
  return "http";
}

function getDefaultSandboxPayload(
  lesson: AnyVisualLesson | undefined,
  stepIdx: number
): { lang: SandboxLang; code: string } {
  if (!lesson) {
    return {
      lang: "sql",
      code: "SELECT title, category, price_paise FROM products ORDER BY price_paise DESC;",
    };
  }
  if (lesson.kind === "sql") {
    const step = lesson.steps[stepIdx] ?? lesson.steps[0];
    return {
      lang: "sql",
      code:
        lesson.sandboxSql ||
        step?.sql ||
        "SELECT title, stock FROM products WHERE stock = 0;",
    };
  }
  if (lesson.kind === "algo") {
    const step = lesson.steps[stepIdx] ?? lesson.steps[0];
    return {
      lang: "python",
      code: lesson.pythonRunnable || step?.pythonCode || "print('Hello RoleLoop')",
    };
  }
  if (lesson.kind === "applied") {
    const step = lesson.steps[stepIdx] ?? lesson.steps[0];
    const lang: SandboxLang =
      lesson.codeLang === "python" ? "python" : "javascript";
    return {
      lang,
      code:
        lesson.runnableSnippet ||
        step?.code ||
        (lang === "python"
          ? "print('Applied Tech Lab')"
          : "console.log('Applied Tech Lab');"),
    };
  }
  return {
    lang: "javascript",
    code:
      "// System Design latency & throughput estimator\n" +
      "const dau = 1_000_000;\n" +
      "const reqPerUserPerDay = 10;\n" +
      "const avgRps = Math.round((dau * reqPerUserPerDay) / 86400);\n" +
      "console.log({ avgRps, peak3xRps: avgRps * 3 });",
  };
}

/**
 * Clean-slate Visual Learning Studio Shell styled in RoleLoop's Jellykit Neo-Brutalist theme.
 */
export function VisualStudioShell({
  initialTrackParam,
  initialPhaseParam,
}: VisualStudioShellProps) {
  const initialRoute = useMemo(
    () => resolveLegacyTrackAndModule(initialTrackParam, initialPhaseParam),
    [initialTrackParam, initialPhaseParam]
  );

  const [trackId, setTrackId] = useState<VisualTrackId>(initialRoute.trackId);
  const [moduleIdx, setModuleIdx] = useState<number>(initialRoute.moduleIdx);
  const [lessonIdx, setLessonIdx] = useState<number>(0);
  const [stepIdx, setStepIdx] = useState<number>(0);
  const [algoLang, setAlgoLang] = useState<AlgoLang>(initialRoute.defaultAlgoLang);

  const [loadedTracks, setLoadedTracks] = useState<
    Partial<Record<VisualTrackId, VisualTrack<AnyVisualLesson>>>
  >({});
  const [loadingTrackId, setLoadingTrackId] = useState<VisualTrackId | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [autoplay, setAutoplay] = useState(false);
  const [paused, setPaused] = useState(false);
  const [replayNonce, setReplayNonce] = useState(0);

  const [courseDrawerOpen, setCourseDrawerOpen] = useState(false);
  const [cheatsheetOpen, setCheatsheetOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [loadingAllTracks, setLoadingAllTracks] = useState(false);

  const [sandboxOpen, setSandboxOpen] = useState(false);
  const [sandboxLang, setSandboxLang] = useState<SandboxLang>("sql");
  const [sandboxCode, setSandboxCode] = useState("");
  const [sandboxDefaultCode, setSandboxDefaultCode] = useState("");

  const [userScope, setUserScope] = useState("anon");
  const [completedIds, setCompletedIds] = useState<string[]>([]);
  const [learnReady, setLearnReady] = useState(false);

  const completedIdsRef = useRef<string[]>([]);
  const postedInFlightRef = useRef<Set<string>>(new Set());
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    completedIdsRef.current = completedIds;
  }, [completedIds]);

  const activeTrack = loadedTracks[trackId] ?? null;
  const activeModule = activeTrack
    ? (activeTrack.modules[moduleIdx] ?? activeTrack.modules[0])
    : undefined;
  const activeLesson = activeModule
    ? (activeModule.lessons[lessonIdx] ?? activeModule.lessons[0])
    : undefined;

  const totalSteps = activeLesson?.steps.length ?? 0;
  const clampedStepIdx = Math.max(0, Math.min(stepIdx, Math.max(0, totalSteps - 1)));

  // Hydrate user scope and persisted completion state
  useEffect(() => {
    let active = true;
    void Promise.all([
      fetch("/api/daily")
        .then((r) => {
          if (r.status === 401 || r.status === 403) {
            window.location.href = "/?login=required";
            return null;
          }
          return r.ok ? r.json() : null;
        })
        .catch(() => null),
      fetch("/api/tools/state")
        .then((r) => (r.ok ? r.json() : null))
        .catch(() => null),
    ])
      .then(
        ([dailyData, toolState]: [
          { user?: { id?: string } } | null,
          { workspace?: { masteredTopicIds?: string[] } } | null,
        ]) => {
          if (!active) return;
          const uid = dailyData?.user?.id || "anon";
          setUserScope(uid);

          let localIds: string[] = [];
          try {
            const raw = localStorage.getItem(`roleloop_learn_done_${uid}`);
            if (raw) {
              const parsed = JSON.parse(raw) as unknown;
              if (Array.isArray(parsed)) {
                localIds = parsed.filter((x): x is string => typeof x === "string");
              }
            }
          } catch {
            // ignore storage errors
          }

          const cloudIds = Array.isArray(toolState?.workspace?.masteredTopicIds)
            ? toolState!.workspace!.masteredTopicIds!
            : [];

          const merged = Array.from(new Set([...localIds, ...cloudIds]));
          completedIdsRef.current = merged;
          setCompletedIds(merged);
          try {
            localStorage.setItem(`roleloop_learn_done_${uid}`, JSON.stringify(merged));
          } catch {
            // ignore storage errors
          }
          setLearnReady(true);
        }
      )
      .catch(() => {
        if (active) setLearnReady(true);
      });

    return () => {
      active = false;
    };
  }, []);

  // Lazy-load a track cleanly
  const ensureTrackLoaded = useCallback(
    async (
      targetTrackId: VisualTrackId,
      targetModuleIdx?: number,
      targetLessonIdx?: number
    ) => {
      setLoadError(null);
      const existing = loadedTracks[targetTrackId];
      if (existing) {
        if (typeof targetModuleIdx === "number") {
          const safeMod = Math.max(
            0,
            Math.min(targetModuleIdx, Math.max(0, existing.modules.length - 1))
          );
          const mod = existing.modules[safeMod];
          const safeLes = Math.max(
            0,
            Math.min(
              targetLessonIdx ?? 0,
              Math.max(0, (mod?.lessons.length ?? 1) - 1)
            )
          );
          setModuleIdx(safeMod);
          setLessonIdx(safeLes);
          setStepIdx(0);
        }
        return existing;
      }

      setLoadingTrackId(targetTrackId);
      try {
        const loaded = await loadVisualTrack(targetTrackId);
        setLoadedTracks((prev) => ({ ...prev, [targetTrackId]: loaded }));
        if (typeof targetModuleIdx === "number") {
          const safeMod = Math.max(
            0,
            Math.min(targetModuleIdx, Math.max(0, loaded.modules.length - 1))
          );
          const mod = loaded.modules[safeMod];
          const safeLes = Math.max(
            0,
            Math.min(
              targetLessonIdx ?? 0,
              Math.max(0, (mod?.lessons.length ?? 1) - 1)
            )
          );
          setModuleIdx(safeMod);
          setLessonIdx(safeLes);
          setStepIdx(0);
        }
        return loaded;
      } catch (err) {
        setLoadError(
          err instanceof Error ? err.message : "Failed to load visual track."
        );
        return null;
      } finally {
        setLoadingTrackId((curr) => (curr === targetTrackId ? null : curr));
      }
    },
    [loadedTracks]
  );

  // Sync URL prop changes cleanly
  useEffect(() => {
    const resolved = resolveLegacyTrackAndModule(
      initialTrackParam,
      initialPhaseParam
    );
    setTrackId(resolved.trackId);
    setAlgoLang(resolved.defaultAlgoLang);
    setAutoplay(false);
    setPaused(false);
    void ensureTrackLoaded(resolved.trackId, resolved.moduleIdx, 0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialTrackParam, initialPhaseParam]);

  useScreenReady(
    learnReady && (Boolean(activeTrack) || Boolean(loadError)),
    "Loading Visual Learning Studio..."
  );

  // Auto-completion persistence on final step without duplicate POST loops
  useEffect(() => {
    if (!learnReady || !activeLesson) return;
    if (activeLesson.steps.length === 0) return;
    if (clampedStepIdx !== activeLesson.steps.length - 1) return;

    const lessonId = activeLesson.id;
    if (
      completedIdsRef.current.includes(lessonId) ||
      postedInFlightRef.current.has(lessonId)
    ) {
      return;
    }

    postedInFlightRef.current.add(lessonId);
    const next = Array.from(new Set([...completedIdsRef.current, lessonId]));
    completedIdsRef.current = next;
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
  }, [learnReady, activeLesson, clampedStepIdx, userScope]);

  // Autoplay step timer
  useEffect(() => {
    if (!autoplay || paused || totalSteps <= 1) return;
    const timer = window.setInterval(() => {
      setStepIdx((prev) => (prev + 1 >= totalSteps ? 0 : prev + 1));
    }, 2800);
    return () => window.clearInterval(timer);
  }, [autoplay, paused, totalSteps]);

  // Load all tracks when Search modal opens
  useEffect(() => {
    if (!searchOpen) return;
    const missing = VISUAL_TRACK_CATALOG.filter((m) => !loadedTracks[m.id]);
    if (missing.length === 0) return;

    let active = true;
    setLoadingAllTracks(true);
    void Promise.allSettled(missing.map((m) => loadVisualTrack(m.id)))
      .then((results) => {
        if (!active) return;
        setLoadedTracks((prev) => {
          const next = { ...prev };
          results.forEach((res) => {
            if (res.status === "fulfilled" && res.value) {
              next[res.value.id] = res.value;
            }
          });
          return next;
        });
      })
      .finally(() => {
        if (active) setLoadingAllTracks(false);
      });

    return () => {
      active = false;
    };
  }, [searchOpen, loadedTracks]);

  // Focus search input when modal opens
  useEffect(() => {
    if (searchOpen) {
      window.setTimeout(() => searchInputRef.current?.focus(), 20);
    }
  }, [searchOpen]);

  const handleSelectTrack = useCallback(
    (nextId: VisualTrackId) => {
      setTrackId(nextId);
      setAutoplay(false);
      setPaused(false);
      setStepIdx(0);
      void ensureTrackLoaded(nextId, 0, 0);
    },
    [ensureTrackLoaded]
  );

  const handleSelectLesson = useCallback(
    (mIdx: number, lIdx: number) => {
      setModuleIdx(mIdx);
      setLessonIdx(lIdx);
      setStepIdx(0);
      setAutoplay(false);
      setPaused(false);
      setReplayNonce((n) => n + 1);
    },
    []
  );

  const handleStepChange = useCallback((nextIdx: number) => {
    setAutoplay(false);
    setStepIdx(nextIdx);
  }, []);

  const handleReplayStep = useCallback(() => {
    setPaused(false);
    setReplayNonce((n) => n + 1);
  }, []);

  // Global keyboard shortcuts (ArrowLeft/Right, P, R, Space, Ctrl/Cmd+K)
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
        return;
      }

      if (e.key === "Escape" && searchOpen) {
        e.preventDefault();
        setSearchOpen(false);
        return;
      }

      const target = e.target as HTMLElement | null;
      const tag = target?.tagName;
      if (
        tag === "INPUT" ||
        tag === "TEXTAREA" ||
        tag === "SELECT" ||
        target?.isContentEditable
      ) {
        return;
      }

      if (searchOpen || cheatsheetOpen || courseDrawerOpen || sandboxOpen) {
        return;
      }

      if (e.key === "ArrowLeft") {
        e.preventDefault();
        setAutoplay(false);
        setStepIdx((s) => Math.max(0, s - 1));
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        setAutoplay(false);
        setStepIdx((s) =>
          totalSteps > 0 ? Math.min(totalSteps - 1, s + 1) : 0
        );
      } else if (e.key === "p" || e.key === "P") {
        e.preventDefault();
        setPaused(false);
        setAutoplay((a) => !a);
      } else if (e.key === "r" || e.key === "R") {
        e.preventDefault();
        handleReplayStep();
      } else if (e.key === " ") {
        if (tag === "BUTTON" || tag === "A") return;
        e.preventDefault();
        setPaused((p) => !p);
      }
    }

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    searchOpen,
    cheatsheetOpen,
    courseDrawerOpen,
    sandboxOpen,
    totalSteps,
    handleReplayStep,
  ]);

  function openSandboxWithPayload(lang: SandboxLang, code: string) {
    setSandboxLang(lang);
    setSandboxCode(code);
    setSandboxDefaultCode(code);
    setSandboxOpen(true);
  }

  function handleToggleTopSandbox() {
    if (sandboxOpen) {
      setSandboxOpen(false);
      return;
    }
    const payload = getDefaultSandboxPayload(activeLesson, clampedStepIdx);
    openSandboxWithPayload(payload.lang, payload.code);
  }

  // Flat lesson navigation for Prev/Next Lesson controls
  const flatLessons = useMemo(() => {
    if (!activeTrack) return [];
    const items: Array<{ mIdx: number; lIdx: number; id: string; title: string }> = [];
    activeTrack.modules.forEach((mod, mIdx) => {
      mod.lessons.forEach((les, lIdx) => {
        items.push({ mIdx, lIdx, id: les.id, title: les.title });
      });
    });
    return items;
  }, [activeTrack]);

  const currentFlatIdx = flatLessons.findIndex(
    (item) => item.mIdx === moduleIdx && item.lIdx === lessonIdx
  );
  const prevLessonItem =
    currentFlatIdx > 0 ? flatLessons[currentFlatIdx - 1] : null;
  const nextLessonItem =
    currentFlatIdx >= 0 && currentFlatIdx < flatLessons.length - 1
      ? flatLessons[currentFlatIdx + 1]
      : null;

  // Search results across all loaded tracks
  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const hits: Array<{
      trackId: VisualTrackId;
      trackName: string;
      trackColor: string;
      moduleIdx: number;
      moduleNumber: number;
      moduleTitle: string;
      lessonIdx: number;
      lessonId: string;
      lessonTitle: string;
    }> = [];

    for (const meta of VISUAL_TRACK_CATALOG) {
      const tr = loadedTracks[meta.id];
      if (!tr) continue;
      for (let mI = 0; mI < tr.modules.length; mI++) {
        const mod = tr.modules[mI];
        for (let lI = 0; lI < mod.lessons.length; lI++) {
          const les = mod.lessons[lI];
          const matches =
            !q ||
            les.title.toLowerCase().includes(q) ||
            mod.title.toLowerCase().includes(q) ||
            tr.name.toLowerCase().includes(q) ||
            les.steps.some(
              (st) =>
                st.title.toLowerCase().includes(q) ||
                st.explanation.toLowerCase().includes(q)
            );
          if (matches) {
            hits.push({
              trackId: tr.id,
              trackName: TRACK_SHORT_LABELS[tr.id],
              trackColor: tr.color,
              moduleIdx: mI,
              moduleNumber: mod.moduleNumber,
              moduleTitle: mod.title,
              lessonIdx: lI,
              lessonId: les.id,
              lessonTitle: les.title,
            });
            if (hits.length >= 24) return hits;
          }
        }
      }
    }
    return hits;
  }, [searchQuery, loadedTracks]);

  function handleJumpToSearchHit(hit: (typeof searchResults)[number]) {
    setSearchOpen(false);
    setSearchQuery("");
    setTrackId(hit.trackId);
    setAutoplay(false);
    setPaused(false);
    void ensureTrackLoaded(hit.trackId, hit.moduleIdx, hit.lessonIdx);
  }

  const activeMeta =
    VISUAL_TRACK_CATALOG.find((t) => t.id === trackId) ?? VISUAL_TRACK_CATALOG[0];

  const isJavaAlgoContext =
    activeLesson?.kind === "algo" && algoLang === "java";
  const pythonEquivalentCode =
    activeLesson?.kind === "algo"
      ? activeLesson.pythonRunnable ||
        activeLesson.steps[clampedStepIdx]?.pythonCode
      : undefined;

  return (
    <AppShell
      groupName="Visual Learning Hub"
      phaseNumber={activeModule?.moduleNumber ?? 1}
      sprintNumber={1}
    >
      <div className="space-y-4 min-w-0">
        {/* Compact Top Studio Bar */}
        <div className="rounded-[var(--r)] border-2 border-[var(--ink)] bg-[var(--surface)] p-2.5 sm:p-3 shadow-[var(--sh-sm)] space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            {/* Left: Course Drawer Toggle + Mobile Track Dropdown */}
            <div className="flex flex-wrap items-center gap-2 min-w-0 flex-1">
              <Button
                type="button"
                size="sm"
                variant="accent"
                accentColor="yellow"
                onClick={() => setCourseDrawerOpen(true)}
                className="!h-8 shrink-0"
              >
                <Layers className="h-3.5 w-3.5 shrink-0" />
                <span>
                  Modules · {completedIds.length}/{TOTAL_VISUAL_LESSONS}
                </span>
              </Button>

              {/* Compact Track Dropdown for 375px Mobile (0px overflow) */}
              <div className="md:hidden flex-1 min-w-[140px]">
                <select
                  aria-label="Select visual track"
                  value={trackId}
                  onChange={(e) =>
                    handleSelectTrack(e.target.value as VisualTrackId)
                  }
                  className="h-8 w-full min-w-0 rounded-[var(--r)] border-2 border-[var(--ink)] bg-[var(--paper)] px-2 text-xs font-extrabold text-[var(--ink)]"
                >
                  {VISUAL_TRACK_CATALOG.map((meta) => (
                    <option key={meta.id} value={meta.id}>
                      {TRACK_SHORT_LABELS[meta.id]} ({meta.lessonCount})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Right: Search (Ctrl+K), Cheatsheets, Run Code / SQL Live, Playground Link */}
            <div className="w-full md:w-auto min-w-0 flex flex-wrap items-center gap-1.5">
              <Button
                type="button"
                size="sm"
                onClick={() => setSearchOpen(true)}
                className="!h-8 text-xs"
              >
                <Search className="h-3.5 w-3.5 shrink-0" />
                <span>Search</span>
                <kbd className="hidden sm:inline-block rounded border border-[var(--ink)] bg-[var(--paper-2)] px-1 font-mono text-[9px] font-black">
                  Ctrl+K
                </kbd>
              </Button>

              <Button
                type="button"
                size="sm"
                variant={cheatsheetOpen ? "primary" : "default"}
                onClick={() => setCheatsheetOpen((v) => !v)}
                className="!h-8 text-xs"
              >
                <BookOpen className="h-3.5 w-3.5 shrink-0" />
                <span>Cheatsheets</span>
              </Button>

              <Button
                type="button"
                size="sm"
                variant={sandboxOpen ? "accent" : "default"}
                accentColor="mint"
                onClick={handleToggleTopSandbox}
                className="!h-8 text-xs"
              >
                <Terminal className="h-3.5 w-3.5 shrink-0" />
                <span className="sm:hidden">Live Lab</span>
                <span className="hidden sm:inline">Run Code / SQL Live</span>
              </Button>

              <Link
                href="/playground"
                className="btn press !h-8 !px-2.5 text-xs justify-center shrink-0"
              >
                <FileCode2 className="h-3.5 w-3.5 shrink-0" />
                <span>120 Qs &amp; 30 Exams</span>
              </Link>
            </div>
          </div>

          {/* Desktop/Tablet Wrapping Track Selector Pills */}
          <div className="hidden md:flex flex-wrap items-center gap-1.5 pt-2 border-t border-[var(--line-soft)]">
            {VISUAL_TRACK_CATALOG.map((meta) => {
              const active = meta.id === trackId;
              const isLoading = loadingTrackId === meta.id;
              return (
                <button
                  key={meta.id}
                  type="button"
                  onClick={() => handleSelectTrack(meta.id)}
                  title={meta.tagline}
                  className={`inline-flex items-center gap-1.5 rounded-[var(--r-sm)] border-2 border-[var(--ink)] px-2.5 py-1 text-[11px] font-extrabold transition-all ${
                    active
                      ? "bg-[var(--yellow)] text-[#111] shadow-[var(--sh-sm)]"
                      : "bg-[var(--paper)] text-[var(--ink-2)] hover:bg-[var(--paper-2)]"
                  }`}
                >
                  <span>
                    {isLoading ? "Loading…" : TRACK_SHORT_LABELS[meta.id]}
                  </span>
                  <span
                    className={`rounded px-1 font-mono text-[9.5px] font-black ${
                      active
                        ? "bg-[#111]/10 text-[#111]"
                        : "bg-[var(--surface)] text-[var(--ink-3)]"
                    }`}
                  >
                    {meta.lessonCount}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Active Lesson Breadcrumb & Quick Lesson Navigation */}
        {activeTrack && activeModule && activeLesson ? (
          <>
            <div className="rounded-[var(--r)] border-2 border-[var(--ink)] bg-[var(--paper-2)] px-3.5 py-2.5 shadow-[var(--sh-sm)] flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <Mark color={activeMeta.color} className="!text-[10px]">
                    {activeMeta.name}
                  </Mark>
                  <Mark color="surface" className="!text-[10px]">
                    M{activeModule.moduleNumber} · {activeModule.title}
                  </Mark>
                  {completedIds.includes(activeLesson.id) && (
                    <Mark color="acid" className="!text-[10px]">
                      <CheckCircle2 className="h-3 w-3" />
                      Completed
                    </Mark>
                  )}
                </div>
                <h1 className="headline text-base sm:text-xl text-[var(--ink)] break-words">
                  {activeLesson.title}
                </h1>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <Button
                  type="button"
                  size="sm"
                  disabled={!prevLessonItem}
                  onClick={() =>
                    prevLessonItem &&
                    handleSelectLesson(prevLessonItem.mIdx, prevLessonItem.lIdx)
                  }
                  className="!h-8 text-xs"
                  title={prevLessonItem?.title}
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Prev Lesson</span>
                </Button>
                <Button
                  type="button"
                  size="sm"
                  disabled={!nextLessonItem}
                  onClick={() =>
                    nextLessonItem &&
                    handleSelectLesson(nextLessonItem.mIdx, nextLessonItem.lIdx)
                  }
                  className="!h-8 text-xs"
                  title={nextLessonItem?.title}
                >
                  <span className="hidden sm:inline">Next Lesson</span>
                  <ChevronRight className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>

            {/* Active Visual Canvas Engine */}
            {activeLesson.kind === "sql" && (
              <SqlCanvasEngine
                lesson={activeLesson}
                stepIdx={clampedStepIdx}
                onStepChange={handleStepChange}
                autoplay={autoplay}
                onToggleAutoplay={() => {
                  setPaused(false);
                  setAutoplay((a) => !a);
                }}
                onReplay={handleReplayStep}
                replayNonce={replayNonce}
                onOpenSqlSandbox={(sql) => openSandboxWithPayload("sql", sql)}
              />
            )}

            {activeLesson.kind === "algo" && (
              <AlgoCanvasEngine
                lesson={activeLesson}
                stepIdx={clampedStepIdx}
                onStepChange={handleStepChange}
                algoLang={algoLang}
                onAlgoLangChange={setAlgoLang}
                autoplay={autoplay}
                onToggleAutoplay={() => {
                  setPaused(false);
                  setAutoplay((a) => !a);
                }}
                onReplay={handleReplayStep}
                replayNonce={replayNonce}
                onOpenPythonSandbox={(code) =>
                  openSandboxWithPayload("python", code)
                }
              />
            )}

            {activeLesson.kind === "sysdesign" && (
              <SystemDesignCanvasEngine
                lesson={activeLesson}
                stepIdx={clampedStepIdx}
                onStepChange={handleStepChange}
                autoplay={autoplay}
                onToggleAutoplay={() => {
                  setPaused(false);
                  setAutoplay((a) => !a);
                }}
                paused={paused}
                onTogglePaused={() => setPaused((p) => !p)}
                onReplay={handleReplayStep}
                replayNonce={replayNonce}
              />
            )}

            {activeLesson.kind === "applied" && (
              <AppliedTechCanvasEngine
                lesson={activeLesson}
                stepIdx={clampedStepIdx}
                onStepChange={handleStepChange}
                autoplay={autoplay}
                onToggleAutoplay={() => {
                  setPaused(false);
                  setAutoplay((a) => !a);
                }}
                paused={paused}
                onTogglePaused={() => setPaused((p) => !p)}
                onReplay={handleReplayStep}
                replayNonce={replayNonce}
                onOpenRunnableSandbox={(code, lang) =>
                  openSandboxWithPayload(lang, code)
                }
              />
            )}
          </>
        ) : loadError ? (
          <div className="rounded-[var(--r)] border-2 border-[var(--ink)] bg-[var(--coral)]/20 p-6 text-center space-y-3">
            <p className="headline text-base text-[var(--ink)]">
              Could not load {activeMeta.name}
            </p>
            <p className="text-xs font-mono text-[var(--ink-2)]">{loadError}</p>
            <Button
              type="button"
              size="sm"
              variant="primary"
              onClick={() => void ensureTrackLoaded(trackId, 0, 0)}
            >
              Retry Load
            </Button>
          </div>
        ) : (
          <div className="rounded-[var(--r)] border-2 border-[var(--ink)] bg-[var(--surface)] p-8 flex flex-col items-center justify-center gap-3 shadow-[var(--sh-sm)]">
            <Loader2 className="h-6 w-6 animate-spin text-[var(--accent)]" />
            <p className="font-mono text-xs font-bold text-[var(--ink-2)]">
              Loading {activeMeta.name} visual lessons...
            </p>
          </div>
        )}
      </div>

      {/* Course Modules Accordion Drawer */}
      <CourseDrawer
        open={courseDrawerOpen}
        onClose={() => setCourseDrawerOpen(false)}
        track={activeTrack}
        activeModuleIdx={moduleIdx}
        activeLessonIdx={lessonIdx}
        completedIds={completedIds}
        totalCompletedCount={completedIds.length}
        totalCatalogLessons={TOTAL_VISUAL_LESSONS}
        onSelectLesson={handleSelectLesson}
      />

      {/* Quick-Reference Engineering Cheatsheets Modal */}
      <CheatsheetModal
        open={cheatsheetOpen}
        onClose={() => setCheatsheetOpen(false)}
        initialTab={getCheatsheetTabForTrack(trackId)}
      />

      {/* Live Browser Execution Drawer */}
      <LiveSandboxDrawer
        open={sandboxOpen}
        onClose={() => setSandboxOpen(false)}
        lang={sandboxLang}
        onLangChange={setSandboxLang}
        code={sandboxCode}
        onCodeChange={setSandboxCode}
        defaultCode={sandboxDefaultCode}
        lessonTitle={activeLesson?.title}
        isJavaAlgoContext={isJavaAlgoContext}
        pythonEquivalentCode={pythonEquivalentCode}
      />

      {/* Search All Visual Lessons Modal (Ctrl+K) */}
      {searchOpen && (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center p-3 sm:p-6 pt-12 sm:pt-20"
          role="dialog"
          aria-modal="true"
          aria-label="Search visual lessons"
        >
          <div
            className="fixed inset-0 bg-black/55 backdrop-blur-[2px]"
            onClick={() => setSearchOpen(false)}
            aria-hidden="true"
          />
          <div className="relative z-10 flex max-h-[78dvh] w-full max-w-2xl flex-col rounded-[var(--r)] border-2 border-[var(--ink)] bg-[var(--surface)] shadow-[var(--sh-xl)] overflow-hidden">
            <div className="flex items-center gap-2 border-b-2 border-[var(--ink)] bg-[var(--paper-2)] px-3.5 py-2.5">
              <Search className="h-4 w-4 shrink-0 text-[var(--ink-2)]" />
              <input
                ref={searchInputRef}
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={`Search all ${TOTAL_VISUAL_LESSONS} visual lessons (JOIN, Binary Search, B-Tree, RAG, Redis...)`}
                className="flex-1 min-w-0 bg-transparent text-xs sm:text-sm font-bold text-[var(--ink)] placeholder:text-[var(--ink-3)] focus:outline-none"
                aria-label="Search lessons"
              />
              {loadingAllTracks && (
                <Loader2 className="h-4 w-4 animate-spin text-[var(--accent)] shrink-0" />
              )}
              <Button
                type="button"
                size="sm"
                onClick={() => setSearchOpen(false)}
                aria-label="Close search"
                className="!h-7 !w-7 !p-0 shrink-0"
              >
                <X className="h-3.5 w-3.5" />
              </Button>
            </div>

            <div className="flex-1 overflow-y-auto overscroll-contain p-3 space-y-1.5">
              {searchResults.length === 0 ? (
                <p className="p-4 text-center text-xs font-bold text-[var(--ink-2)]">
                  {loadingAllTracks
                    ? "Indexing visual lessons..."
                    : `No visual lessons matched "${searchQuery}".`}
                </p>
              ) : (
                searchResults.map((hit) => {
                  const done = completedIds.includes(hit.lessonId);
                  return (
                    <button
                      key={hit.lessonId}
                      type="button"
                      onClick={() => handleJumpToSearchHit(hit)}
                      className="flex w-full items-center justify-between gap-2 rounded-[var(--r-sm)] border-2 border-transparent hover:border-[var(--ink)] bg-[var(--paper)] hover:bg-[var(--yellow)] hover:text-[#111] px-3 py-2 text-left transition-all"
                    >
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex items-center gap-1.5">
                          {done && (
                            <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[var(--success)]" />
                          )}
                          <span className="text-xs font-extrabold truncate">
                            {hit.lessonTitle}
                          </span>
                        </div>
                        <p className="font-mono text-[10px] opacity-75 truncate">
                          M{hit.moduleNumber} · {hit.moduleTitle}
                        </p>
                      </div>
                      <Mark color={hit.trackColor} className="!text-[9.5px] shrink-0">
                        {hit.trackName}
                      </Mark>
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}
