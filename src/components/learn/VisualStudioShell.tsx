"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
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
import { AppShell } from "../roleloop/AppShell";
import { useScreenReady } from "../roleloop/ScreenLoader";
import { Button, Mark } from "../roleloop/ui";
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
  java: "Java",
  python: "Python",
  sysdesign: "System Design",
  web: "HTML & CSS",
  backend: "Backend APIs",
  js_react: "JS & React",
  git: "Git & GitHub",
  qa_security: "QA & Security",
  devops: "DevOps",
  ml: "ML",
  llm: "LLMs",
};

function getCheatsheetTabForTrack(trackId: VisualTrackId): CheatsheetTab {
  if (trackId === "sql") return "sql";
  if (trackId === "java" || trackId === "python") return "algo";
  if (trackId === "sysdesign") return "sysdesign";
  if (trackId === "devops" || trackId === "git") return "git";
  return "http";
}

function buildJavaConsoleStarter(snippet: string, title?: string): string {
  const clean = snippet.trim();
  if (/\bstatic\s+void\s+main\s*\(/.test(clean) || /\bSystem\.out\.print/.test(clean)) {
    return clean;
  }
  const indented = clean
    .split("\n")
    .map((line) => `    ${line}`)
    .join("\n");
  return (
    `// ${title ?? "Java 17 Algorithm Trace"} (Preloaded sample: nums = {2, 5, 7, 11, 15, 20}, target = 7)\n` +
    `public class Main {\n` +
    `  public static void main(String[] args) {\n` +
    `${indented}\n` +
    `    System.out.println("Completed trace cleanly. nums=" + Arrays.toString(nums));\n` +
    `  }\n` +
    `}`
  );
}

function getDefaultSandboxPayload(
  lesson: AnyVisualLesson | undefined,
  stepIdx: number,
  trackId: VisualTrackId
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
    if (trackId === "java") {
      return {
        lang: "java",
        code: buildJavaConsoleStarter(
          step?.javaCode || 'System.out.println("Hello Java 17!");',
          lesson.title
        ),
      };
    }
    return {
      lang: "python",
      code: lesson.pythonRunnable || step?.pythonCode || "print('Hello RoleLoop')",
    };
  }
  if (lesson.kind === "applied") {
    const step = lesson.steps[stepIdx] ?? lesson.steps[0];
    if (lesson.runnableSnippet?.trim()) {
      const lang: SandboxLang =
        lesson.codeLang === "python" ? "python" : "javascript";
      return { lang, code: lesson.runnableSnippet };
    }
    if (lesson.codeLang === "python") {
      return {
        lang: "python",
        code: step?.code || "print('Applied Tech Python Lab')",
      };
    }
    if (lesson.codeLang === "javascript" || lesson.codeLang === "typescript") {
      return {
        lang: "javascript",
        code: step?.code || "console.log('Applied Tech Lab');",
      };
    }
    return {
      lang: "javascript",
      code:
        `// ${lesson.title} — Interactive Validator\n` +
        `const stage = ${JSON.stringify(step?.title ?? "Workflow Check")};\n` +
        `const state = ${JSON.stringify(step?.stateInspect ?? [])};\n` +
        `console.log("Stage:", stage);\n` +
        `console.log(state);`,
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
 * Clean-slate Visual Learning Studio Shell styled in RoleLoop's RoleLoop Neo-Brutalist theme.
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
  const [playCompleted, setPlayCompleted] = useState(false);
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

  // Play-once timer: steps through the lesson from current step to the end and stops cleanly showing Replay
  useEffect(() => {
    if (!autoplay || paused) return;
    if (totalSteps <= 1) {
      const doneTimer = window.setTimeout(() => {
        setAutoplay(false);
        setPlayCompleted(true);
      }, 1400);
      return () => window.clearTimeout(doneTimer);
    }
    const timer = window.setInterval(() => {
      setStepIdx((prev) => {
        if (prev + 1 >= totalSteps) {
          setAutoplay(false);
          setPlayCompleted(true);
          return totalSteps - 1;
        }
        return prev + 1;
      });
    }, 1800);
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

  const handleToggleAutoplay = useCallback(() => {
    setPaused(false);
    if (autoplay) {
      setAutoplay(false);
      return;
    }
    if (playCompleted || (totalSteps > 1 && clampedStepIdx >= totalSteps - 1)) {
      setStepIdx(0);
    }
    setPlayCompleted(false);
    setReplayNonce((n) => n + 1);
    setAutoplay(true);
  }, [autoplay, playCompleted, totalSteps, clampedStepIdx]);

  const handleSelectTrack = useCallback(
    (nextId: VisualTrackId) => {
      setTrackId(nextId);
      if (nextId === "java") setAlgoLang("java");
      else if (nextId === "python") setAlgoLang("python");
      setAutoplay(false);
      setPlayCompleted(false);
      setPaused(false);
      setStepIdx(0);
      void ensureTrackLoaded(nextId, 0, 0);
    },
    [ensureTrackLoaded]
  );

  const handleSelectModule = useCallback(
    (nextModuleIdx: number) => {
      setModuleIdx(nextModuleIdx);
      setLessonIdx(0);
      setStepIdx(0);
      setAutoplay(false);
      setPlayCompleted(false);
      setPaused(false);
      setReplayNonce((n) => n + 1);
    },
    []
  );

  const handleSelectLesson = useCallback(
    (mIdx: number, lIdx: number) => {
      setModuleIdx(mIdx);
      setLessonIdx(lIdx);
      setStepIdx(0);
      setAutoplay(false);
      setPlayCompleted(false);
      setPaused(false);
      setReplayNonce((n) => n + 1);
    },
    []
  );

  const handleStepChange = useCallback((nextIdx: number) => {
    setAutoplay(false);
    if (nextIdx === 0) setPlayCompleted(false);
    setStepIdx(nextIdx);
  }, []);

  const handleReplayStep = useCallback(() => {
    setPaused(false);
    setPlayCompleted(false);
    setStepIdx(0);
    setReplayNonce((n) => n + 1);
    setAutoplay(true);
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
      } else if (e.key === "p" || e.key === "P" || e.key === " ") {
        if (e.key === " " && (tag === "BUTTON" || tag === "A")) return;
        e.preventDefault();
        handleToggleAutoplay();
      } else if (e.key === "r" || e.key === "R") {
        e.preventDefault();
        handleReplayStep();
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
    handleToggleAutoplay,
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
    const payload = getDefaultSandboxPayload(activeLesson, clampedStepIdx, trackId);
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
    activeLesson?.kind === "algo" && (trackId === "java" || algoLang === "java");
  const pythonEquivalentCode =
    activeLesson?.kind === "algo"
      ? activeLesson.pythonRunnable ||
        activeLesson.steps[clampedStepIdx]?.pythonCode
      : undefined;

  const sandboxButtonLabel =
    trackId === "java"
      ? "Run Java"
      : trackId === "python"
        ? "Run Python"
        : trackId === "sql"
          ? "Run SQL"
          : "Run Code";

  return (
    <AppShell
      groupName="Visual Learning Hub"
      phaseNumber={activeModule?.moduleNumber ?? 1}
      sprintNumber={1}
    >
      <div className="space-y-4 min-w-0">
        {/* Sticky Clean Studio Navigation Bar (Tracks + Module & Topic Dropdowns + Run Console) */}
        <div className="sticky top-[56px] z-30 rounded-[var(--r)] border-2 border-[var(--ink)] bg-[var(--surface)]/95 backdrop-blur-sm p-2.5 shadow-[var(--sh-sm)] space-y-2">
          {/* Desktop/Tablet Full-Width Aligned Track Strip */}
          <div className="hidden md:flex flex-wrap items-center gap-1.5 w-full">
            {VISUAL_TRACK_CATALOG.map((meta) => {
              const active = meta.id === trackId;
              const isLoading = loadingTrackId === meta.id;
              return (
                <button
                  key={meta.id}
                  type="button"
                  onClick={() => handleSelectTrack(meta.id)}
                  title={meta.tagline}
                  className={`flex-1 min-w-[125px] whitespace-nowrap inline-flex items-center justify-between gap-1.5 rounded-[var(--r-sm)] border-2 border-[var(--ink)] px-2.5 py-1.5 text-[11px] font-extrabold transition-all ${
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

          {/* Sticky Module + Topic Dropdowns & Aligned Run Action */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center pt-0 md:pt-2 md:border-t md:border-[var(--line-soft)]">
            {/* Mobile Track Selector */}
            <div className="md:hidden sm:col-span-4 min-w-0">
              <select
                aria-label="Select track"
                value={trackId}
                onChange={(e) =>
                  handleSelectTrack(e.target.value as VisualTrackId)
                }
                className="h-8 w-full min-w-0 rounded-[var(--r-sm)] border-2 border-[var(--ink)] bg-[var(--paper)] px-2 text-xs font-extrabold text-[var(--ink)]"
              >
                {VISUAL_TRACK_CATALOG.map((meta) => (
                  <option key={meta.id} value={meta.id}>
                    {TRACK_SHORT_LABELS[meta.id]} ({meta.lessonCount})
                  </option>
                ))}
              </select>
            </div>

            {/* Module Dropdown */}
            <div className="sm:col-span-4 md:col-span-4 min-w-0">
              <select
                aria-label="Select module"
                value={activeModule ? activeTrack?.modules.indexOf(activeModule) ?? 0 : 0}
                disabled={!activeTrack}
                onChange={(e) => handleSelectModule(Number(e.target.value))}
                className="h-8 w-full min-w-0 rounded-[var(--r-sm)] border-2 border-[var(--ink)] bg-[var(--paper)] px-2.5 text-xs font-extrabold text-[var(--ink)] disabled:opacity-60"
              >
                {(activeTrack?.modules ?? []).map((mod, mIdx) => (
                  <option key={mod.moduleNumber} value={mIdx}>
                    M{mod.moduleNumber} · {mod.title} ({mod.lessons.length})
                  </option>
                ))}
              </select>
            </div>

            {/* Topic Dropdown */}
            <div className="sm:col-span-4 md:col-span-5 min-w-0">
              <select
                aria-label="Select topic"
                value={activeLesson ? activeModule?.lessons.indexOf(activeLesson) ?? 0 : 0}
                disabled={!activeModule}
                onChange={(e) => {
                  const mIdx = activeTrack && activeModule ? activeTrack.modules.indexOf(activeModule) : moduleIdx;
                  handleSelectLesson(Math.max(0, mIdx), Number(e.target.value));
                }}
                className="h-8 w-full min-w-0 rounded-[var(--r-sm)] border-2 border-[var(--ink)] bg-[var(--paper)] px-2.5 text-xs font-extrabold text-[var(--ink)] disabled:opacity-60"
              >
                {(activeModule?.lessons ?? []).map((les, lIdx) => (
                  <option key={les.id} value={lIdx}>
                    {lIdx + 1}. {les.title}
                    {completedIds.includes(les.id) ? " ✓" : ""}
                  </option>
                ))}
              </select>
            </div>

            {/* Aligned Lesson Arrows & Live Run Console */}
            <div className="sm:col-span-12 md:col-span-3 flex items-center justify-between md:justify-end gap-1.5">
              <div className="flex items-center gap-1">
                <Button
                  type="button"
                  size="sm"
                  disabled={!prevLessonItem}
                  onClick={() =>
                    prevLessonItem &&
                    handleSelectLesson(prevLessonItem.mIdx, prevLessonItem.lIdx)
                  }
                  className="!h-8 !px-2 text-xs"
                  aria-label="Previous topic"
                  title={prevLessonItem?.title ?? "Previous topic"}
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                </Button>
                <Button
                  type="button"
                  size="sm"
                  disabled={!nextLessonItem}
                  onClick={() =>
                    nextLessonItem &&
                    handleSelectLesson(nextLessonItem.mIdx, nextLessonItem.lIdx)
                  }
                  className="!h-8 !px-2 text-xs"
                  aria-label="Next topic"
                  title={nextLessonItem?.title ?? "Next topic"}
                >
                  <ChevronRight className="h-3.5 w-3.5" />
                </Button>
              </div>

              <Button
                type="button"
                size="sm"
                variant={sandboxOpen ? "accent" : "primary"}
                accentColor="mint"
                onClick={handleToggleTopSandbox}
                className="!h-8 !px-2.5 text-xs shrink-0"
              >
                <Terminal className="h-3.5 w-3.5 shrink-0" />
                <span>{sandboxButtonLabel}</span>
              </Button>
            </div>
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
                playCompleted={playCompleted}
                onToggleAutoplay={handleToggleAutoplay}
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
                lockedLang={trackId === "python" ? "python" : "java"}
                autoplay={autoplay}
                playCompleted={playCompleted}
                onToggleAutoplay={handleToggleAutoplay}
                onReplay={handleReplayStep}
                replayNonce={replayNonce}
                onOpenJavaSandbox={(code) =>
                  openSandboxWithPayload(
                    "java",
                    buildJavaConsoleStarter(code, activeLesson.title)
                  )
                }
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
                playCompleted={playCompleted}
                onToggleAutoplay={handleToggleAutoplay}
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
                playCompleted={playCompleted}
                onToggleAutoplay={handleToggleAutoplay}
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
