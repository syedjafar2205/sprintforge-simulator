"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  Bot,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Cpu,
  FlaskConical,
  Lock,
  Sparkles,
} from "lucide-react";
import {
  AI_ACADEMY_FREE_LESSON_IDS,
  AI_ACADEMY_LESSONS,
  AI_ACADEMY_MODULES,
} from "../../domain/ai-academy-curriculum";
import { AI_LIVE_LAB_SPECS } from "../../domain/ai-live-labs";
import { getDetailedProjectSpec } from "../../domain/projects-100";
import { LiveSandboxDrawer, type SandboxLang } from "../learn/LiveSandboxDrawer";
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
  const [moduleIdx, setModuleIdx] = useState(0);
  const [lessonIdx, setLessonIdx] = useState(0);
  const [stepIdx, setStepIdx] = useState(0);
  const [autoplay, setAutoplay] = useState(false);
  const [paused, setPaused] = useState(false);
  const [playCompleted, setPlayCompleted] = useState(false);
  const [replayNonce, setReplayNonce] = useState(0);
  const [selectedLabNum, setSelectedLabNum] = useState<number>(101);

  const [sandboxOpen, setSandboxOpen] = useState(false);
  const [sandboxLang, setSandboxLang] = useState<SandboxLang>("python");
  const [sandboxCode, setSandboxCode] = useState("");
  const [sandboxDefaultCode, setSandboxDefaultCode] = useState("");

  const postedDoneRef = useRef<Set<string>>(new Set());

  const activeModule = AI_ACADEMY_MODULES[moduleIdx] ?? AI_ACADEMY_MODULES[0];
  const activeLesson = activeModule.lessons[lessonIdx] ?? activeModule.lessons[0];
  const totalSteps = activeLesson.steps.length;
  const clampedStepIdx = Math.max(0, Math.min(stepIdx, Math.max(0, totalSteps - 1)));

  const isLessonFree = AI_ACADEMY_FREE_LESSON_IDS.has(activeLesson.id);
  const effectivePro = !planLoaded || proUnlocked;
  const lessonLocked = !effectivePro && !isLessonFree;

  const masteredSet = useMemo(() => new Set(masteredTopicIds), [masteredTopicIds]);
  const masteredAiCount = useMemo(
    () => AI_ACADEMY_LESSONS.filter((l) => masteredSet.has(l.id)).length,
    [masteredSet]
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

  // Sync mastered completion when reaching final step of an unlocked lesson
  useEffect(() => {
    if (lessonLocked) return;
    if (totalSteps <= 0 || clampedStepIdx !== totalSteps - 1) return;
    if (masteredSet.has(activeLesson.id) || postedDoneRef.current.has(activeLesson.id)) {
      return;
    }
    postedDoneRef.current.add(activeLesson.id);
    onSaveMasteredTopicIds(Array.from(new Set([...masteredTopicIds, activeLesson.id])));
  }, [
    lessonLocked,
    totalSteps,
    clampedStepIdx,
    activeLesson.id,
    masteredSet,
    masteredTopicIds,
    onSaveMasteredTopicIds,
  ]);

  // Autoplay progression timer (matches VisualStudioShell)
  useEffect(() => {
    if (!autoplay || paused || lessonLocked) return;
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
    }, 1800);
    return () => window.clearInterval(timer);
  }, [autoplay, paused, lessonLocked, totalSteps]);

  const handleSelectModule = useCallback((nextModIdx: number) => {
    setModuleIdx(nextModIdx);
    setLessonIdx(0);
    setStepIdx(0);
    setAutoplay(false);
    setPaused(false);
    setPlayCompleted(false);
  }, []);

  const handleSelectLesson = useCallback((nextLesIdx: number) => {
    setLessonIdx(nextLesIdx);
    setStepIdx(0);
    setAutoplay(false);
    setPaused(false);
    setPlayCompleted(false);
  }, []);

  const handleNextLesson = useCallback(() => {
    if (lessonIdx + 1 < activeModule.lessons.length) {
      handleSelectLesson(lessonIdx + 1);
      return;
    }
    if (moduleIdx + 1 < AI_ACADEMY_MODULES.length) {
      handleSelectModule(moduleIdx + 1);
    }
  }, [lessonIdx, activeModule.lessons.length, moduleIdx, handleSelectLesson, handleSelectModule]);

  const nextLessonTitle = useMemo(() => {
    if (lessonIdx + 1 < activeModule.lessons.length) {
      return activeModule.lessons[lessonIdx + 1].title;
    }
    if (moduleIdx + 1 < AI_ACADEMY_MODULES.length) {
      return AI_ACADEMY_MODULES[moduleIdx + 1].lessons[0]?.title;
    }
    return undefined;
  }, [lessonIdx, activeModule.lessons, moduleIdx]);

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

  return (
    <div className="space-y-4 pb-16 lg:pb-4">
      {/* Clean Header & Section Tabs */}
      <Card className="p-4 sm:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0">
            <RoleLoopSticker name="ai-agent-tasks" size={56} framed className="hidden sm:inline-flex" />
            <div className="space-y-1 min-w-0">
              <div className="flex flex-wrap items-center gap-1.5">
                <Mark color="surface">AI Academy</Mark>
                <span className="inline-flex items-center rounded border border-[#12804a]/40 bg-[#12804a]/10 px-2 py-0.5 font-mono text-[10.5px] font-extrabold text-[#12804a] dark:text-[#6ee7b7]">
                  {masteredAiCount} / {AI_ACADEMY_LESSONS.length} Lessons Done
                </span>
              </div>
              <h1 className="headline text-xl sm:text-2xl flex items-center gap-2">
                <Bot className="h-5 w-5 shrink-0" />
                AI &amp; Agentic AI Academy
              </h1>
              <p className="text-xs sm:text-sm text-[var(--ink-2)]">
                Start from zero to master how AI works, Prompt Engineering, RAG, Tool-Calling Agents, and Multi-Agent Systems.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <LobbyTourButton
              onClick={() => setAiTourOpen(true)}
              ariaLabel="Start AI Academy Tour"
            />
            {!effectivePro && (
              <Link href="/pricing?upgrade=pro" className="btn btn-primary press shrink-0">
                <Sparkles className="h-4 w-4" />
                Unlock Full AI Track · ₹199/mo
              </Link>
            )}
          </div>
        </div>

        {/* 3 Clean View Tabs (1 compact row on mobile & desktop) */}
        <div
          data-tour="ai-tabs"
          className="grid grid-cols-3 sm:inline-flex gap-1.5 sm:gap-2 w-full sm:w-auto"
        >
          <button
            type="button"
            onClick={() => setTab("lessons")}
            className={`h-9 px-1.5 sm:px-3.5 rounded-[var(--r)] border-2 border-[var(--ink)] text-[11px] sm:text-xs font-extrabold cursor-pointer text-center leading-tight ${
              tab === "lessons"
                ? "bg-[var(--accent)] text-white shadow-[var(--sh-sm)]"
                : "bg-[var(--paper-2)] text-[var(--ink)] hover:bg-[var(--surface)]"
            }`}
          >
            Visual Lessons ({AI_ACADEMY_LESSONS.length})
          </button>
          <button
            type="button"
            onClick={() => setTab("labs")}
            className={`h-9 px-1.5 sm:px-3.5 rounded-[var(--r)] border-2 border-[var(--ink)] text-[11px] sm:text-xs font-extrabold cursor-pointer inline-flex items-center justify-center gap-1 text-center leading-tight ${
              tab === "labs"
                ? "bg-[var(--accent)] text-white shadow-[var(--sh-sm)]"
                : "bg-[var(--paper-2)] text-[var(--ink)] hover:bg-[var(--surface)]"
            }`}
          >
            <FlaskConical className="h-3.5 w-3.5 shrink-0 hidden sm:inline" />
            <span>Interactive AI Labs ({labList.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setTab("projects")}
            className={`h-9 px-1.5 sm:px-3.5 rounded-[var(--r)] border-2 border-[var(--ink)] text-[11px] sm:text-xs font-extrabold cursor-pointer inline-flex items-center justify-center gap-1 text-center leading-tight ${
              tab === "projects"
                ? "bg-[var(--accent)] text-white shadow-[var(--sh-sm)]"
                : "bg-[var(--paper-2)] text-[var(--ink)] hover:bg-[var(--surface)]"
            }`}
          >
            <Cpu className="h-3.5 w-3.5 shrink-0 hidden sm:inline" />
            <span>AI Real Projects ({aiProjects.length})</span>
          </button>
        </div>
      </Card>

      {/* TAB 1: VISUAL LESSONS (Modules 1-5) */}
      {tab === "lessons" && (
        <div className="space-y-4">
          <Card
            data-tour="ai-selectors"
            className="md:sticky md:top-[56px] z-30 p-3.5 sm:p-4 grid grid-cols-1 md:grid-cols-2 gap-3 bg-[var(--paper-2)]/95 backdrop-blur-sm shadow-[var(--sh-sm)]"
          >
            <div>
              <label
                htmlFor="ai-module-select"
                className="block font-mono text-[10px] font-extrabold uppercase tracking-wider text-[var(--ink-3)] mb-1"
              >
                1. Choose AI Level (Module)
              </label>
              <select
                id="ai-module-select"
                value={moduleIdx}
                onChange={(e) => handleSelectModule(Number(e.target.value))}
                className="h-9 w-full rounded-[var(--r-sm)] border-2 border-[var(--ink)] bg-[var(--surface)] px-2.5 text-xs font-extrabold cursor-pointer"
              >
                {AI_ACADEMY_MODULES.map((mod, idx) => (
                  <option key={mod.moduleNumber} value={idx}>
                    {mod.title}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="ai-lesson-select"
                className="block font-mono text-[10px] font-extrabold uppercase tracking-wider text-[var(--ink-3)] mb-1"
              >
                2. Choose Visual Topic
              </label>
              <select
                id="ai-lesson-select"
                value={lessonIdx}
                onChange={(e) => handleSelectLesson(Number(e.target.value))}
                className="h-9 w-full rounded-[var(--r-sm)] border-2 border-[var(--ink)] bg-[var(--surface)] px-2.5 text-xs font-extrabold cursor-pointer"
              >
                {activeModule.lessons.map((les, idx) => {
                  const done = masteredSet.has(les.id);
                  const locked = !effectivePro && !AI_ACADEMY_FREE_LESSON_IDS.has(les.id);
                  return (
                    <option key={les.id} value={idx}>
                      {done ? "✓ " : locked ? "🔒 " : ""}
                      {les.title}
                    </option>
                  );
                })}
              </select>
            </div>
          </Card>

          {lessonLocked ? (
            <Card variant="accent" accentColor="surface" className="p-6 sm:p-8 space-y-4">
              <div className="flex flex-wrap items-center gap-2">
                <Mark color="surface">RoleLoop Pro</Mark>
                <Mark color="blue">{activeModule.title}</Mark>
              </div>
              <h2 className="headline text-xl sm:text-2xl text-[var(--ink)]">
                {activeLesson.title}
              </h2>
              <p className="text-xs sm:text-sm text-[var(--ink-2)] max-w-2xl leading-relaxed">
                Module 1 (all 4 beginner AI Basics lessons) and AI-101 Hybrid RAG Lab are open on Free Starter. Upgrade to RoleLoop Pro (<strong>₹199/mo</strong>) to unlock Prompt Engineering, RAG, Tool Calling, AI Agents, and Multi-Agent systems.
              </p>
              <div className="flex flex-wrap gap-2.5">
                <Link href="/pricing?upgrade=pro" className="btn btn-primary press">
                  Unlock Full AI &amp; Agentic Track · ₹199/mo →
                </Link>
                <Button type="button" onClick={() => handleSelectModule(0)}>
                  Back to Module 1 (Free)
                </Button>
              </div>
            </Card>
          ) : (
            <div className="space-y-2" data-tour="ai-stage">
              {masteredSet.has(activeLesson.id) && (
                <div className="flex items-center gap-1.5 text-xs font-extrabold text-[var(--ink)] px-1">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                  <span>Lesson Completed · Counted in Verified ATS Score</span>
                </div>
              )}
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
                onNextLesson={nextLessonTitle ? handleNextLesson : undefined}
              />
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
                  <Mark color={isCurrentFree ? "mint" : proUnlocked ? "acid" : "yellow"} className="!text-[10px]">
                    {isCurrentFree ? "Free Try" : proUnlocked ? "Pro Unlocked ✓" : "🔒 Pro Lab"}
                  </Mark>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <Button
                    type="button"
                    size="sm"
                    disabled={activeLabIdx <= 0}
                    onClick={() => {
                      const prev = labList[activeLabIdx - 1];
                      if (prev) setSelectedLabNum(prev.projectNumber);
                    }}
                    className="!h-8 !px-2.5 text-xs"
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
                    className="!h-8 !px-2.5 text-xs"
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
                <select
                  id="ai-lab-select"
                  aria-label="Choose Interactive AI Lab"
                  value={selectedLabNum}
                  onChange={(e) => setSelectedLabNum(Number(e.target.value))}
                  className="h-10 w-full rounded-[var(--r)] border-2 border-[var(--ink)] bg-[var(--paper-2)] px-3 text-xs sm:text-sm font-extrabold text-[var(--ink)] shadow-[var(--sh-sm)] focus:outline-none focus:ring-2 focus:ring-[var(--ink)] cursor-pointer"
                >
                  {labList.map((spec) => {
                    const isFreeLab = spec.projectNumber === 101;
                    return (
                      <option key={spec.projectNumber} value={spec.projectNumber}>
                        {!proUnlocked && !isFreeLab ? "🔒 " : ""}
                        {spec.code} · {spec.shortTitle} {isFreeLab ? "(Free Try)" : ""}
                      </option>
                    );
                  })}
                </select>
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
              <div className="pt-1 flex items-center justify-between gap-2">
                <span className="font-mono text-[10px] font-bold text-[var(--ink-3)]">
                  {proj.techStack.slice(0, 3).join(" · ")}
                </span>
                <Link
                  href={proUnlocked ? `/workspace?project=${proj.projectNumber}` : "/pricing?upgrade=pro"}
                  className="btn press !h-8 px-3 text-xs shrink-0"
                >
                  {proUnlocked ? "Build in Workspace →" : "🔒 Pro Project"}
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

      <LobbyWalkthrough
        open={aiTourOpen}
        steps={AI_ACADEMY_WALKTHROUGH_STEPS}
        dialogLabel="AI & Agentic AI Walkthrough"
        onClose={() => closeAiTour()}
      />
    </div>
  );
}
