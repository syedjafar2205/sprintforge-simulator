"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  Activity,
  Award,
  BookOpen,
  Bot,
  Brain,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  Cpu,
  Flame,
  FlaskConical,
  Layers,
  Lock,
  Network,
  Sparkles,
} from "lucide-react";
import { clampRealPercent, recordRecentLearning } from "../../lib/recent-learning";
import { AI_ACADEMY_FREE_LESSON_IDS } from "../../domain/ai-academy-curriculum";
import { DomainMiniVisualizer } from "../learn/engines/DomainMiniVisualizers";
import {
  AI_ATLAS_CATEGORIES,
  AI_STORIES_FREE_LESSON_ID,
  ALL_AI_ACADEMY_LESSONS,
  type AiAtlasCategoryId,
} from "../../domain/ai-atlas-tracks";
import { AI_LIVE_LAB_SPECS } from "../../domain/ai-live-labs";
import { buildLessonMultiExamples } from "../../domain/deep-teaching";
import { getDetailedProjectSpec } from "../../domain/projects-100";
import { CourseDrawer } from "../learn/CourseDrawer";
import { TrackPickerBar } from "../learn/TrackPickerBar";
import { MobileActionDock } from "../mobile/MobileActionDock";
import { useHorizontalSwipe } from "../../hooks/useHorizontalSwipe";
import { DailyWarmupModal } from "../learn/DailyWarmupModal";
import { LiveSandboxDrawer, type SandboxLang } from "../learn/LiveSandboxDrawer";
import { AppIconTile } from "../roleloop/AppIconTile";
import { TopicMasteryQuiz } from "../learn/TopicMasteryQuiz";
import { TrackCertificateModal } from "../learn/TrackCertificateModal";
import { AppliedTechCanvasEngine } from "../learn/engines/AppliedTechCanvasEngine";
import { Button, Card, Label, Mark } from "../roleloop/ui";
import { RoleLoopSticker } from "../roleloop/RoleLoopSticker";
import {
  AI_ACADEMY_WALKTHROUGH_STEPS,
  LobbyTourButton,
  LobbyWalkthrough,
  useFirstTimeScreenTour,
} from "../roleloop/LobbyWalkthrough";
import { AiLiveLabWorkbench } from "../workspace/AiLiveLabWorkbench";

export interface AiAcademyViewProps {
  proUnlocked: boolean;
  planLoaded?: boolean;
  masteredTopicIds: string[];
  onSaveMasteredTopicIds: (next: string[]) => void;
}

type AcademyTab = "lessons" | "labs" | "projects";

const CATEGORY_BADGE_COLORS: Record<AiAtlasCategoryId, string> = {
  basics: "bg-[#4F46E5] text-white",
  ml: "bg-[#9333EA] text-white",
  llm: "bg-[#0284C7] text-white",
  agents_mcp: "bg-[#0F766E] text-white",
  advanced_multimodal: "bg-[#EA580C] text-white",
  aiops_mlops: "bg-[#059669] text-white",
  stories: "bg-[#D97706] text-white",
};

const CATEGORY_ICONS: Record<
  AiAtlasCategoryId,
  React.ComponentType<{ className?: string }>
> = {
  basics: Sparkles,
  ml: Brain,
  llm: Bot,
  agents_mcp: Network,
  advanced_multimodal: Layers,
  aiops_mlops: Activity,
  stories: BookOpen,
};

export function AiAcademyView({
  proUnlocked,
  planLoaded = true,
  masteredTopicIds,
  onSaveMasteredTopicIds,
}: AiAcademyViewProps) {
  const [tab, setTab] = useState<AcademyTab>("lessons");
  const [aiTourOpen, setAiTourOpen, closeAiTour] = useFirstTimeScreenTour(
    "ai_academy",
    planLoaded
  );
  const [categoryId, setCategoryId] = useState<AiAtlasCategoryId>("basics");
  const [courseDrawerOpen, setCourseDrawerOpen] = useState(false);
  const [warmupOpen, setWarmupOpen] = useState(false);
  const [certOpen, setCertOpen] = useState(false);
  const [moduleIdx, setModuleIdx] = useState(0);
  const [lessonIdx, setLessonIdx] = useState(0);
  const [stepIdx, setStepIdx] = useState(0);
  const [lessonPageMode, setLessonPageMode] = useState<"lesson" | "quiz">("lesson");
  const [autoplay, setAutoplay] = useState(false);
  const [paused, setPaused] = useState(false);
  const [playCompleted, setPlayCompleted] = useState(false);
  const [replayNonce, setReplayNonce] = useState(0);
  const [playbackSpeed, setPlaybackSpeed] = useState(1);
  const [selectedLabNum, setSelectedLabNum] = useState<number>(101);
  const [showAttnLab, setShowAttnLab] = useState(false);
  const [toolsMenuOpen, setToolsMenuOpen] = useState(false);
  const toolsMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!toolsMenuOpen) return;
    function onOutside(e: MouseEvent) {
      if (toolsMenuRef.current && !toolsMenuRef.current.contains(e.target as Node)) {
        setToolsMenuOpen(false);
      }
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setToolsMenuOpen(false);
    }
    document.addEventListener("mousedown", onOutside);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onOutside);
      window.removeEventListener("keydown", onKey);
    };
  }, [toolsMenuOpen]);

  const [sandboxOpen, setSandboxOpen] = useState(false);
  const [sandboxLang, setSandboxLang] = useState<SandboxLang>("python");
  const [sandboxCode, setSandboxCode] = useState("");
  const [sandboxDefaultCode, setSandboxDefaultCode] = useState("");

  const postedDoneRef = useRef<Set<string>>(new Set());

  const activeCategoryIdx = Math.max(
    0,
    AI_ATLAS_CATEGORIES.findIndex((c) => c.id === categoryId)
  );
  const activeCategory =
    AI_ATLAS_CATEGORIES[activeCategoryIdx] ?? AI_ATLAS_CATEGORIES[0];
  const activeModules = activeCategory.modules;
  const activeModule = activeModules[moduleIdx] ?? activeModules[0];
  const activeLesson = activeModule.lessons[lessonIdx] ?? activeModule.lessons[0];
  const totalSteps = activeLesson.steps.length;
  const clampedStepIdx = Math.max(0, Math.min(stepIdx, Math.max(0, totalSteps - 1)));
  const activeStep = activeLesson.steps[clampedStepIdx] ?? activeLesson.steps[0];

  const activeLessonGuide = useMemo(() => {
    const stepText = activeStep
      ? `${activeStep.title} ${activeStep.explanation} ${activeStep.keyIdea ?? ""}`
      : "";
    return buildLessonMultiExamples(
      stepText,
      undefined,
      activeLesson.title,
      activeLesson.domainKind || "llm",
      activeStep?.code
    );
  }, [activeLesson.title, activeLesson.domainKind, activeStep]);

  const isFreeAiLesson = useCallback(
    (lessonId: string) =>
      AI_ACADEMY_FREE_LESSON_IDS.has(lessonId) ||
      lessonId === AI_STORIES_FREE_LESSON_ID,
    []
  );

  const isLessonFree = isFreeAiLesson(activeLesson.id);
  const effectivePro = !planLoaded || proUnlocked;
  const lessonLocked = !effectivePro && !isLessonFree;

  const masteredSet = useMemo(() => new Set(masteredTopicIds), [masteredTopicIds]);
  const masteredAiCount = useMemo(
    () => ALL_AI_ACADEMY_LESSONS.filter((l) => masteredSet.has(l.id)).length,
    [masteredSet]
  );

  // Reset to Lesson view whenever user switches category or lesson
  useEffect(() => {
    setLessonPageMode("lesson");
  }, [categoryId, activeLesson.id]);

  const recordCategoryQuizActivity = useCallback(
    (ids: string[], quizScore?: { correct: number; total: number }) => {
      const catLessons = activeCategory.modules.flatMap((m) => m.lessons);
      if (catLessons.length === 0) return;
      const doneInCat = catLessons.filter((l) => ids.includes(l.id)).length;
      const progressLabel =
        doneInCat >= 1
          ? `${doneInCat}/${catLessons.length} lessons`
          : quizScore
            ? `Quiz tried · ${quizScore.correct}/${quizScore.total}`
            : "Quiz tried";
      recordRecentLearning({
        id: `academy:${categoryId}`,
        kind: "ai_academy",
        title: `${activeCategory.shortLabel} · ${activeLesson.title}`,
        subtitle: `Module ${activeModule.moduleNumber} · ${activeModule.title}`,
        href: `/ai-academy?cat=${encodeURIComponent(categoryId)}`,
        percent: clampRealPercent(doneInCat, catLessons.length),
        progressLabel,
        quizAttempted: true,
      });
    },
    [activeCategory, activeLesson.title, activeModule.moduleNumber, activeModule.title, categoryId]
  );

  // Record Recent Learning ONLY on an explicit quiz submission (attempted or passed).
  // Merely opening or switching AI Academy lessons never bumps Recent Learning.
  const handleMarkLessonMastered = useCallback(
    (lessonId: string) => {
      if (masteredSet.has(lessonId)) {
        recordCategoryQuizActivity(masteredTopicIds);
        return;
      }
      if (postedDoneRef.current.has(lessonId)) {
        return;
      }
      postedDoneRef.current.add(lessonId);
      const nextIds = Array.from(new Set([...masteredTopicIds, lessonId]));
      onSaveMasteredTopicIds(nextIds);
      recordCategoryQuizActivity(nextIds);
    },
    [masteredSet, masteredTopicIds, onSaveMasteredTopicIds, recordCategoryQuizActivity]
  );

  const aiProjects = useMemo(
    () =>
      Array.from({ length: 25 }, (_, idx) => getDetailedProjectSpec(101 + idx)),
    []
  );

  const labList = useMemo(
    () =>
      Object.values(AI_LIVE_LAB_SPECS).sort(
        (a, b) => a.projectNumber - b.projectNumber
      ),
    []
  );

  // Autoplay progression timer (matches VisualStudioShell)
  useEffect(() => {
    if (!autoplay || paused || lessonLocked || lessonPageMode === "quiz") return;
    if (totalSteps <= 1) {
      const t = window.setTimeout(() => {
        setAutoplay(false);
        setPlayCompleted(true);
      }, 1400);
      return () => window.clearTimeout(t);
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
    }, Math.round(1800 / Math.max(0.5, playbackSpeed)));
    return () => window.clearInterval(timer);
  }, [autoplay, paused, lessonLocked, lessonPageMode, totalSteps, playbackSpeed]);

  const handleSelectCategory = useCallback((nextCatId: AiAtlasCategoryId) => {
    setCategoryId(nextCatId);
    setModuleIdx(0);
    setLessonIdx(0);
    setStepIdx(0);
    setLessonPageMode("lesson");
    setAutoplay(false);
    setPaused(false);
    setPlayCompleted(false);
  }, []);

  const handleSelectModule = useCallback((nextModIdx: number) => {
    setModuleIdx(nextModIdx);
    setLessonIdx(0);
    setStepIdx(0);
    setLessonPageMode("lesson");
    setAutoplay(false);
    setPaused(false);
    setPlayCompleted(false);
  }, []);

  const handleSelectLesson = useCallback((nextLesIdx: number) => {
    setLessonIdx(nextLesIdx);
    setStepIdx(0);
    setLessonPageMode("lesson");
    setAutoplay(false);
    setPaused(false);
    setPlayCompleted(false);
  }, []);

  const handleNextLesson = useCallback(() => {
    if (lessonIdx + 1 < activeModule.lessons.length) {
      handleSelectLesson(lessonIdx + 1);
      return;
    }
    if (moduleIdx + 1 < activeModules.length) {
      handleSelectModule(moduleIdx + 1);
      return;
    }
    if (activeCategoryIdx + 1 < AI_ATLAS_CATEGORIES.length) {
      handleSelectCategory(AI_ATLAS_CATEGORIES[activeCategoryIdx + 1].id);
    }
  }, [
    lessonIdx,
    activeModule.lessons.length,
    moduleIdx,
    activeModules.length,
    activeCategoryIdx,
    handleSelectLesson,
    handleSelectModule,
    handleSelectCategory,
  ]);

  const nextLessonTitle = useMemo(() => {
    if (lessonIdx + 1 < activeModule.lessons.length) {
      return activeModule.lessons[lessonIdx + 1].title;
    }
    if (moduleIdx + 1 < activeModules.length) {
      return activeModules[moduleIdx + 1].lessons[0]?.title;
    }
    if (activeCategoryIdx + 1 < AI_ATLAS_CATEGORIES.length) {
      return AI_ATLAS_CATEGORIES[activeCategoryIdx + 1].modules[0]?.lessons[0]?.title;
    }
    return undefined;
  }, [lessonIdx, activeModule.lessons, moduleIdx, activeModules, activeCategoryIdx]);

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

  const handleReplay = useCallback(() => {
    setPaused(false);
    setPlayCompleted(false);
    setStepIdx(0);
    setReplayNonce((n) => n + 1);
    setAutoplay(true);
  }, []);

  const aiSwipeHandlers = useHorizontalSwipe({
    onSwipeLeft: () => {
      if (nextLessonTitle) handleNextLesson();
    },
    onSwipeRight: () => {
      if (lessonIdx > 0) handleSelectLesson(lessonIdx - 1);
      else if (moduleIdx > 0) {
        const prevMod = activeModules[moduleIdx - 1];
        setModuleIdx(moduleIdx - 1);
        setLessonIdx(Math.max(0, (prevMod?.lessons.length ?? 1) - 1));
        setStepIdx(0);
        setLessonPageMode("lesson");
      }
    },
  });

  return (
    <div className="space-y-4 pb-16 lg:pb-4">
      {/* Sleek Single-Row Top Bar */}
      <div className="rounded-[var(--r-lg)] border border-[var(--line-mid)] bg-[var(--surface)] px-3 py-2.5 shadow-[var(--sh-sm)] flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2 min-w-0">
          <h1 className="headline text-sm sm:text-base text-[var(--ink)] flex items-center gap-2 min-w-0">
            <AppIconTile name="ai_academy" size={32} />
            <span className="truncate min-w-0">AI &amp; Agentic AI Academy</span>
          </h1>
          <span className="inline-flex items-center rounded-md border border-[#12804a]/30 bg-[#12804a]/10 px-2 py-0.5 font-mono text-[10px] font-extrabold text-[#12804a] dark:text-[#6ee7b7] shrink-0 tabular-nums">
            {masteredAiCount}/{ALL_AI_ACADEMY_LESSONS.length} Done
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto justify-between sm:justify-end">
          <div
            data-tour="ai-tabs"
            className="grid grid-cols-3 sm:inline-flex gap-1 rounded-lg bg-[var(--paper-2)] border border-[var(--line-mid)] p-0.5 w-full sm:w-auto"
          >
            <button
              type="button"
              onClick={() => setTab("lessons")}
              aria-label={`Visual Lessons (${ALL_AI_ACADEMY_LESSONS.length})`}
              className={`min-h-[44px] lg:min-h-0 lg:h-8 py-1.5 px-2 lg:px-3 rounded-md text-[11px] lg:text-xs font-extrabold cursor-pointer text-center leading-tight transition-colors ${
                tab === "lessons"
                  ? "bg-[var(--accent)] text-white shadow-xs"
                  : "text-[var(--ink-2)] hover:text-[var(--ink)]"
              }`}
            >
              <span className="lg:hidden">Lessons</span>
              <span className="hidden lg:inline">Visual Lessons ({ALL_AI_ACADEMY_LESSONS.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setTab("labs")}
              aria-label={`Interactive AI Labs (${labList.length})`}
              className={`min-h-[44px] lg:min-h-0 lg:h-8 py-1.5 px-2 lg:px-3 rounded-md text-[11px] lg:text-xs font-extrabold cursor-pointer inline-flex items-center justify-center gap-1 text-center leading-tight transition-colors ${
                tab === "labs"
                  ? "bg-[var(--accent)] text-white shadow-xs"
                  : "text-[var(--ink-2)] hover:text-[var(--ink)]"
              }`}
            >
              <FlaskConical className="h-3.5 w-3.5 shrink-0 hidden lg:inline" />
              <span className="lg:hidden">Labs</span>
              <span className="hidden lg:inline">Interactive AI Labs ({labList.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setTab("projects")}
              aria-label={`AI Real Projects (${aiProjects.length})`}
              className={`min-h-[44px] lg:min-h-0 lg:h-8 py-1.5 px-2 lg:px-3 rounded-md text-[11px] lg:text-xs font-extrabold cursor-pointer inline-flex items-center justify-center gap-1 text-center leading-tight transition-colors ${
                tab === "projects"
                  ? "bg-[var(--accent)] text-white shadow-xs"
                  : "text-[var(--ink-2)] hover:text-[var(--ink)]"
              }`}
            >
              <Cpu className="h-3.5 w-3.5 shrink-0 hidden lg:inline" />
              <span className="lg:hidden">Projects</span>
              <span className="hidden lg:inline">AI Real Projects ({aiProjects.length})</span>
            </button>
          </div>

          <div ref={toolsMenuRef} className="relative">
            <Button
              type="button"
              size="sm"
              aria-haspopup="menu"
              aria-expanded={toolsMenuOpen}
              onClick={() => setToolsMenuOpen((v) => !v)}
              className={`min-h-[40px] sm:min-h-0 sm:!h-8 !px-3 text-xs font-bold whitespace-nowrap ${
                showAttnLab ? "!border-[var(--accent)]/50 !text-[var(--accent)]" : ""
              }`}
            >
              <span>Tools</span>
              <ChevronDown className={`h-3.5 w-3.5 transition-transform duration-150 ${toolsMenuOpen ? "rotate-180" : ""}`} />
            </Button>

            {toolsMenuOpen && (
              <div
                role="menu"
                aria-label="AI Academy tools"
                className="rl-popover-enter absolute right-0 top-[calc(100%+6px)] z-50 w-56 rounded-xl border border-[var(--line-mid)] bg-[var(--surface)] p-1.5 shadow-[var(--sh-xl)]"
              >
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setShowAttnLab((v) => !v);
                    setToolsMenuOpen(false);
                  }}
                  className="flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2.5 sm:py-2 text-left text-xs font-semibold text-[var(--ink)] hover:bg-[var(--paper-2)] cursor-pointer"
                >
                  <span className="inline-flex items-center gap-2">
                    <Brain className="h-3.5 w-3.5 text-[var(--accent)] shrink-0" />
                    {showAttnLab ? "Hide Attention Lab" : "Attention & Temp"}
                  </span>
                  {showAttnLab && (
                    <span className="h-2 w-2 rounded-full bg-[var(--accent)] shrink-0" />
                  )}
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setToolsMenuOpen(false);
                    setWarmupOpen(true);
                  }}
                  className="flex w-full items-center gap-2 rounded-lg px-3 py-2.5 sm:py-2 text-left text-xs font-semibold text-[var(--ink)] hover:bg-[var(--paper-2)] cursor-pointer"
                >
                  <Flame className="h-3.5 w-3.5 text-[#EA580C] shrink-0" />
                  Daily 5m Warmup
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setToolsMenuOpen(false);
                    setCertOpen(true);
                  }}
                  className="flex w-full items-center gap-2 rounded-lg px-3 py-2.5 sm:py-2 text-left text-xs font-semibold text-[var(--ink)] hover:bg-[var(--paper-2)] cursor-pointer"
                >
                  <Award className="h-3.5 w-3.5 text-[var(--accent)] shrink-0" />
                  Track Certificate
                </button>
              </div>
            )}
          </div>

          {!effectivePro && (
            <Link href="/pricing?upgrade=pro" className="btn btn-primary press min-h-[40px] sm:min-h-0 sm:!h-8 !px-3 text-xs shrink-0">
              <Sparkles className="h-3.5 w-3.5" />
              Unlock Pro · ₹199/mo
            </Link>
          )}
        </div>
      </div>

      {showAttnLab && (
        <div className="learn-row-enter">
          <DomainMiniVisualizer domainKind="llm" />
        </div>
      )}

      {/* TAB 1: VISUAL LESSONS — Exact Visual Learning Hub Top Icon Bar + Explore Topics (Zero Dropdowns) */}
      {tab === "lessons" && (
        <div className="space-y-3 pb-20 lg:pb-0" {...aiSwipeHandlers}>
          {/* Single-row Category Picker Bar (native select on mobile, scrollable pills with fade on desktop) */}
          <TrackPickerBar
            dataTour="ai-selectors"
            ariaLabel="AI Academy Categories"
            activeId={categoryId}
            onSelect={(id) => handleSelectCategory(id as AiAtlasCategoryId)}
            groups={[
              {
                label: "Categories",
                items: AI_ATLAS_CATEGORIES.map((cat) => {
                  const Icon = CATEGORY_ICONS[cat.id];
                  const badgeColor = CATEGORY_BADGE_COLORS[cat.id] ?? "bg-[#4F46E5] text-white";
                  const isLockedCat = !effectivePro && cat.id !== "basics" && cat.id !== "stories";
                  return {
                    id: cat.id,
                    label: cat.shortLabel,
                    locked: isLockedCat,
                    icon: (
                      <>
                        <span className={`inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-[5px] ${badgeColor}`}>
                          <Icon className="h-3 w-3 shrink-0" />
                        </span>
                        {isLockedCat && <Lock className="h-3 w-3 opacity-60 shrink-0 order-last" />}
                      </>
                    ),
                  };
                }),
              },
            ]}
            trailing={
              <Button
                type="button"
                size="sm"
                variant="primary"
                aria-label="Explore Topics"
                onClick={() => setCourseDrawerOpen(true)}
                className="min-h-[40px] sm:min-h-0 sm:!h-8 !px-3 text-xs font-extrabold whitespace-nowrap"
              >
                <Layers className="h-3.5 w-3.5 shrink-0" />
                <span className="sm:hidden">Topics</span>
                <span className="hidden sm:inline">Explore Topics</span>
              </Button>
            }
          />

          {/* Slim GPU-composited lesson progress bar */}
          <div className="h-1 w-full rounded-full bg-[var(--paper-2)] overflow-hidden" aria-hidden="true">
            <div
              className="h-full w-full origin-left rounded-full bg-[var(--accent)] transition-transform duration-300 ease-out motion-reduce:transition-none"
              style={{
                transform: `scaleX(${Math.max(0.05, Math.min(1, (lessonIdx + 1) / Math.max(1, activeModule.lessons.length)))})`,
              }}
            />
          </div>

          {/* Lesson Header Row in normal flow below sticky picker */}
          <div className="flex flex-wrap items-center justify-between gap-2 px-0.5 pt-0.5">
            <div className="flex items-center gap-2 min-w-0 w-full sm:w-auto sm:flex-1">
              <span className="inline-flex items-center rounded-md bg-[var(--paper-2)] border border-[var(--line-mid)] px-2 py-0.5 font-mono text-[10px] font-extrabold text-[var(--ink-2)] shrink-0 tabular-nums">
                M{activeModule.moduleNumber} · {lessonIdx + 1}/{activeModule.lessons.length}
              </span>
              <span className="headline text-sm sm:text-base text-[var(--ink)] truncate">
                {activeLesson.title}
              </span>
              {masteredSet.has(activeLesson.id) && (
                <span className="inline-flex items-center gap-1 rounded-md border border-[#12804a]/30 bg-[#12804a]/10 px-1.5 py-0.5 font-mono text-[10px] font-extrabold text-[#12804a] dark:text-[#6ee7b7] shrink-0">
                  <CheckCircle2 className="h-3 w-3" />
                  Done
                </span>
              )}
            </div>

            <div className="flex items-center justify-between sm:justify-end gap-1.5 w-full sm:w-auto shrink-0">
              {!lessonLocked && (
                <div className="inline-flex items-center rounded-lg border border-[var(--line-mid)] bg-[var(--paper-2)] p-0.5 text-[11px] font-bold">
                  <button
                    type="button"
                    onClick={() => setLessonPageMode("lesson")}
                    className={`min-h-[40px] sm:min-h-[28px] px-2.5 py-0.5 rounded-md transition-colors cursor-pointer ${
                      lessonPageMode === "lesson"
                        ? "bg-[var(--surface)] text-[var(--ink)] shadow-xs"
                        : "text-[var(--ink-3)] hover:text-[var(--ink)]"
                    }`}
                  >
                    1. Lesson
                  </button>
                  <button
                    type="button"
                    onClick={() => setLessonPageMode("quiz")}
                    className={`min-h-[40px] sm:min-h-[28px] px-2.5 py-0.5 rounded-md transition-colors cursor-pointer ${
                      lessonPageMode === "quiz"
                        ? "bg-[var(--accent)] text-white shadow-xs"
                        : "text-[var(--ink-3)] hover:text-[var(--ink)]"
                    }`}
                  >
                    2. Quiz
                  </button>
                </div>
              )}

              <Button
                type="button"
                size="sm"
                disabled={moduleIdx === 0 && lessonIdx === 0}
                onClick={() => {
                  if (lessonIdx > 0) {
                    handleSelectLesson(lessonIdx - 1);
                  } else if (moduleIdx > 0) {
                    const prevMod = activeModules[moduleIdx - 1];
                    setModuleIdx(moduleIdx - 1);
                    setLessonIdx(Math.max(0, (prevMod?.lessons.length ?? 1) - 1));
                    setStepIdx(0);
                    setLessonPageMode("lesson");
                  }
                }}
                aria-label="Prev AI Lesson"
                className="min-h-[40px] min-w-[40px] sm:min-h-0 sm:min-w-0 sm:!h-8 !px-2 text-xs"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
              </Button>
              <Button
                type="button"
                size="sm"
                disabled={!nextLessonTitle}
                onClick={handleNextLesson}
                aria-label="Next AI Lesson"
                className="min-h-[40px] min-w-[40px] sm:min-h-0 sm:min-w-0 sm:!h-8 !px-2 text-xs"
              >
                <ChevronRight className="h-3.5 w-3.5" />
              </Button>
            </div>
          </div>

          {/* Explore Topics Drawer for Active AI Category */}
          <CourseDrawer
            open={courseDrawerOpen}
            onClose={() => setCourseDrawerOpen(false)}
            track={{
              id: "llm",
              name: activeCategory.title,
              tagline: activeCategory.shortLabel,
              color: "cyan",
              modules: activeModules,
            }}
            activeModuleIdx={moduleIdx}
            activeLessonIdx={lessonIdx}
            completedIds={masteredTopicIds}
            totalCompletedCount={masteredAiCount}
            totalCatalogLessons={ALL_AI_ACADEMY_LESSONS.length}
            lockedPro={!effectivePro && categoryId !== "basics" && categoryId !== "stories"}
            onSelectLesson={(mIdx, lIdx) => {
              setModuleIdx(mIdx);
              setLessonIdx(lIdx);
              setStepIdx(0);
              setAutoplay(false);
              setPaused(false);
              setPlayCompleted(false);
              setLessonPageMode("lesson");
              setCourseDrawerOpen(false);
            }}
          />

          {lessonLocked ? (
            <Card variant="accent" accentColor="surface" className="p-6 sm:p-8 space-y-4">
              <div className="flex flex-wrap items-center gap-2">
                <Mark color="surface">RoleLoop Pro</Mark>
                <Mark color="blue">{activeCategory.shortLabel} · {activeModule.title}</Mark>
              </div>
              <h2 className="headline text-xl sm:text-2xl text-[var(--ink)]">
                {activeLesson.title}
              </h2>
              <p className="text-xs sm:text-sm text-[var(--ink-2)] max-w-2xl leading-relaxed">
                AI Basics Module 1 (4 beginner lessons), Visual Story #1 (The Smart Kitchen), and AI-101 Hybrid RAG Lab are open on Free Starter. Upgrade to RoleLoop Pro (<strong>₹199/mo</strong>) to unlock all {ALL_AI_ACADEMY_LESSONS.length} interactive lessons across Agents &amp; MCP, Advanced AI &amp; Multimodal, AIOps &amp; MLOps, and Visual Stories.
              </p>
              <div className="flex flex-wrap gap-2.5">
                <Link href="/pricing?upgrade=pro" className="btn btn-primary press">
                  Unlock Full AI &amp; Agentic Track · ₹199/mo →
                </Link>
                <Button type="button" onClick={() => handleSelectCategory("basics")}>
                  Back to Module 1 (Free)
                </Button>
                <Button type="button" onClick={() => handleSelectCategory("stories")}>
                  Try Free Visual Story →
                </Button>
              </div>
            </Card>
          ) : (
            <div className="space-y-3" data-tour="ai-stage">
              {lessonPageMode === "quiz" ? (
                <TopicMasteryQuiz
                  lesson={activeLesson}
                  trackTitle={activeCategory.title}
                  alreadyMastered={masteredSet.has(activeLesson.id)}
                  onAttemptQuiz={(_lessonId, correct, total) => {
                    if (correct < 2) {
                      recordCategoryQuizActivity(masteredTopicIds, { correct, total });
                    }
                  }}
                  onPassQuiz={handleMarkLessonMastered}
                  onBackToLesson={() => setLessonPageMode("lesson")}
                  nextLessonTitle={nextLessonTitle}
                  onNextLesson={nextLessonTitle ? handleNextLesson : undefined}
                />
              ) : (
                <>
                  {masteredSet.has(activeLesson.id) && (
                    <div className="flex items-center gap-1.5 text-xs font-extrabold text-[var(--ink)] px-1">
                      <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                      <span>Lesson Mastered · Counted in Verified ATS Score</span>
                    </div>
                  )}
                  <div className="rounded-[var(--r-lg)] border border-teal-500/25 bg-gradient-to-r from-teal-500/[0.07] via-[var(--surface)] to-[var(--surface)] px-3.5 py-2.5 sm:px-4 sm:py-3 space-y-1 shadow-[var(--sh-sm)] min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                      <span className="inline-flex items-center rounded-md bg-teal-600/15 px-1.5 py-0.5 font-mono text-[10px] font-extrabold uppercase tracking-wider text-teal-700 dark:text-teal-300 shrink-0">
                        What Is This Topic?
                      </span>
                      <span className="text-xs font-extrabold text-[var(--ink)] break-words min-w-0">
                        {activeLesson.title}
                      </span>
                    </div>
                    <p className="text-[12px] sm:text-[12.5px] font-semibold text-[var(--ink)] leading-relaxed break-words">
                      {activeLessonGuide.whatIsIt.replace(/`/g, "")}
                    </p>
                    <p className="text-[11px] sm:text-[11.5px] text-[var(--ink-2)] leading-relaxed break-words">
                      <strong className="text-teal-700 dark:text-teal-300">Why teams need it:</strong>{" "}
                      {activeLessonGuide.whyTeamsUseIt.replace(/`/g, "")}
                    </p>
                  </div>
                  <AppliedTechCanvasEngine
                    lesson={activeLesson}
                    stepIdx={clampedStepIdx}
                    onStepChange={(idx) => {
                      setAutoplay(false);
                      setPaused(false);
                      setStepIdx(idx);
                    }}
                    autoplay={autoplay}
                    playCompleted={playCompleted}
                    onToggleAutoplay={handleToggleAutoplay}
                    paused={paused}
                    onTogglePaused={() => setPaused((p) => !p)}
                    onReplay={handleReplay}
                    replayNonce={replayNonce}
                    onOpenRunnableSandbox={(code, lang) => {
                      setSandboxLang(lang);
                      setSandboxCode(code);
                      setSandboxDefaultCode(code);
                      setSandboxOpen(true);
                    }}
                    nextLessonTitle={nextLessonTitle}
                    onNextLesson={() => setLessonPageMode("quiz")}
                    speedMultiplier={playbackSpeed}
                    onSpeedChange={setPlaybackSpeed}
                  />

                  {/* Page-Wise Next Step: Lesson -> 3-Question Topic Quiz -> Next Topic (desktop only; mobile uses fixed MobileActionDock) */}
                  <div className="hidden lg:flex rounded-[var(--r-lg)] border border-[var(--line-mid)] bg-[var(--surface)] px-4 py-3 flex-wrap items-center justify-between gap-3 shadow-[var(--sh-sm)]">
                    <div className="min-w-0">
                      <p className="text-xs sm:text-sm font-extrabold text-[var(--ink)]">
                        {masteredSet.has(activeLesson.id)
                          ? "Topic mastered! Review the quiz or move to the next topic."
                          : "Finished reading this topic? Take the quick 3-question quiz to earn points."}
                      </p>
                      <p className="text-[11px] text-[var(--ink-3)]">
                        Page-wise mastery: Lesson → 3-Question Topic Quiz → Next Topic
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 shrink-0 w-full sm:w-auto">
                      <Button
                        type="button"
                        size="sm"
                        variant="primary"
                        onClick={() => setLessonPageMode("quiz")}
                        className="flex-1 sm:flex-none min-h-[40px] sm:min-h-0 sm:!h-9 !px-4 text-xs font-extrabold"
                      >
                        <ClipboardCheck className="h-3.5 w-3.5" />
                        {masteredSet.has(activeLesson.id)
                          ? "Retake Topic Quiz"
                          : "Take Topic Quiz →"}
                      </Button>
                      {masteredSet.has(activeLesson.id) && nextLessonTitle && (
                        <Button
                          type="button"
                          size="sm"
                          onClick={handleNextLesson}
                          className="flex-1 sm:flex-none min-h-[40px] sm:min-h-0 sm:!h-9 !px-3.5 text-xs font-extrabold"
                        >
                          Next Topic →
                        </Button>
                      )}
                    </div>
                  </div>
                </>
              )}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: INTERACTIVE AI & AGENT LABS (AI-101..AI-125) — Minimal Rich Dropdown Selector */}
      {tab === "labs" && (() => {
        const activeLabIdx = Math.max(
          0,
          labList.findIndex((s) => s.projectNumber === selectedLabNum)
        );
        const currentLabSpec = labList[activeLabIdx] ?? labList[0];
        const isCurrentFree = currentLabSpec?.projectNumber === 101;
        return (
          <div className="space-y-3.5">
            <Card className="p-3.5 sm:p-4 bg-[var(--surface)] space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2 min-w-0">
                  <Mark color="lavender" className="!text-[10px]">
                    Interactive AI Labs · {activeLabIdx + 1} / {labList.length}
                  </Mark>
                  <Mark color={isCurrentFree ? "mint" : proUnlocked ? "acid" : "yellow"} className="!text-[10px] inline-flex items-center gap-1">
                    {isCurrentFree ? (
                      "Free Try"
                    ) : proUnlocked ? (
                      "Pro Unlocked ✓"
                    ) : (
                      <>
                        <Lock className="h-3 w-3 shrink-0" aria-hidden="true" />
                        Pro Lab
                      </>
                    )}
                  </Mark>
                </div>
                <div className="flex items-center justify-between sm:justify-end gap-1.5 w-full sm:w-auto shrink-0">
                  <Button
                    type="button"
                    size="sm"
                    disabled={activeLabIdx <= 0}
                    onClick={() => {
                      const prev = labList[activeLabIdx - 1];
                      if (prev) setSelectedLabNum(prev.projectNumber);
                    }}
                    className="min-h-[40px] sm:min-h-0 sm:!h-8 !px-2.5 text-xs"
                  >
                    <ChevronLeft className="h-3.5 w-3.5" />
                    Prev
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    disabled={activeLabIdx >= labList.length - 1}
                    onClick={() => {
                      const next = labList[activeLabIdx + 1];
                      if (next) setSelectedLabNum(next.projectNumber);
                    }}
                    className="min-h-[40px] sm:min-h-0 sm:!h-8 !px-2.5 text-xs"
                  >
                    Next
                    <ChevronRight className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>

              <div>
                <label
                  htmlFor="ai-lab-select"
                  className="block font-mono text-[10px] font-extrabold uppercase tracking-wider text-[var(--ink-3)] mb-1"
                >
                  Choose Real-Time AI Lab (AI-101 to AI-125)
                </label>
                <div className="relative">
                  <select
                    id="ai-lab-select"
                    aria-label="Choose Interactive AI Lab"
                    value={selectedLabNum}
                    onChange={(e) => setSelectedLabNum(Number(e.target.value))}
                    className="min-h-[44px] w-full appearance-none rounded-[var(--r)] border-2 border-[var(--ink)] bg-[var(--paper-2)] pl-3 pr-9 text-base sm:text-sm font-extrabold text-[var(--ink)] shadow-[var(--sh-sm)] focus:outline-none focus:ring-2 focus:ring-[var(--ink)] cursor-pointer"
                  >
                    {labList.map((spec) => {
                      const isFreeLab = spec.projectNumber === 101;
                      return (
                        <option key={spec.projectNumber} value={spec.projectNumber}>
                          {!proUnlocked && !isFreeLab ? "Pro · " : ""}
                          {spec.code} · {spec.shortTitle} {isFreeLab ? "(Free Try)" : ""}
                        </option>
                      );
                    })}
                  </select>
                  <ChevronDown
                    className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--ink-2)]"
                    aria-hidden="true"
                  />
                </div>
              </div>
            </Card>

            <AiLiveLabWorkbench
              projectNumber={selectedLabNum}
              canUseProLabs={proUnlocked || selectedLabNum === 101}
            />
          </div>
        );
      })()}

      {/* TAB 3: 25 REAL-WORLD AI ENGINEERING PROJECTS (#101-#125) */}
      {tab === "projects" && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {aiProjects.map((proj) => (
            <Card key={proj.projectNumber} className="p-4 flex flex-col justify-between gap-3">
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-1.5">
                  <Mark color="cyan">AI Project #{proj.projectNumber}</Mark>
                  <Label className="text-[10px]">{proj.domain}</Label>
                </div>
                <h2 className="headline text-base text-[var(--ink)]">
                  {proj.name}
                </h2>
                <p className="text-xs text-[var(--ink-2)] leading-relaxed">
                  {proj.realWorldScenario}
                </p>
              </div>
              <div className="pt-1 flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono text-[10px] font-bold text-[var(--ink-3)] flex-1 min-w-0 truncate">
                  {proj.techStack.slice(0, 3).join(" · ")}
                </span>
                <Link
                  href={proUnlocked ? `/workspace?project=${proj.projectNumber}` : "/pricing?upgrade=pro"}
                  className="btn press min-h-[40px] sm:min-h-0 sm:!h-8 px-3 text-xs shrink-0"
                >
                  {proUnlocked ? (
                    "Build in Workspace →"
                  ) : (
                    <>
                      <Lock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      Pro Project
                    </>
                  )}
                </Link>
              </div>
            </Card>
          ))}
        </div>
      )}

      <LiveSandboxDrawer
        open={sandboxOpen}
        onClose={() => setSandboxOpen(false)}
        lang={sandboxLang}
        onLangChange={setSandboxLang}
        code={sandboxCode}
        onCodeChange={setSandboxCode}
        defaultCode={sandboxDefaultCode}
        lessonTitle={activeLesson.title}
      />

      <DailyWarmupModal
        open={warmupOpen}
        onClose={() => setWarmupOpen(false)}
        contextLabel="AI & Agentic AI Academy"
      />

      <TrackCertificateModal
        open={certOpen}
        onClose={() => setCertOpen(false)}
        trackName="AI & Agentic AI Systems"
        trackSubtitle={activeCategory.title}
        completedLessons={masteredAiCount}
        totalLessons={ALL_AI_ACADEMY_LESSONS.length}
      />

      <LobbyWalkthrough
        open={aiTourOpen}
        steps={AI_ACADEMY_WALKTHROUGH_STEPS}
        dialogLabel="AI & Agentic AI Walkthrough"
        onClose={() => closeAiTour()}
      />

      {tab === "lessons" && !lessonLocked && (
        <MobileActionDock ariaLabel="AI lesson navigation">
          <button
            type="button"
            disabled={moduleIdx === 0 && lessonIdx === 0}
            onClick={() => {
              if (lessonIdx > 0) handleSelectLesson(lessonIdx - 1);
              else if (moduleIdx > 0) {
                const prevMod = activeModules[moduleIdx - 1];
                setModuleIdx(moduleIdx - 1);
                setLessonIdx(Math.max(0, (prevMod?.lessons.length ?? 1) - 1));
                setStepIdx(0);
                setLessonPageMode("lesson");
              }
            }}
            aria-label="Previous AI lesson"
            className="btn press min-h-[44px] px-3 text-xs font-extrabold disabled:opacity-40 shrink-0"
          >
            <ChevronLeft className="h-4 w-4" />
            Prev
          </button>
          <button
            type="button"
            onClick={() => setLessonPageMode(lessonPageMode === "lesson" ? "quiz" : "lesson")}
            className="btn btn-primary press flex-1 min-h-[44px] text-xs font-extrabold"
          >
            <ClipboardCheck className="h-3.5 w-3.5" />
            {lessonPageMode === "lesson" ? "Take Quiz" : "Back to Lesson"}
          </button>
          <button
            type="button"
            disabled={!nextLessonTitle}
            onClick={handleNextLesson}
            aria-label="Next AI lesson"
            className="btn press min-h-[44px] px-3 text-xs font-extrabold disabled:opacity-40 shrink-0"
          >
            Next
            <ChevronRight className="h-4 w-4" />
          </button>
        </MobileActionDock>
      )}
    </div>
  );
}
