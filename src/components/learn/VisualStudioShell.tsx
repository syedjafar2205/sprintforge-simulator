"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { triggerParticleBurst } from "../ui/ParticleBurst";
import {
  ArrowRight,
  Atom,
  Award,
  Bookmark,
  Brain,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  Cloud,
  Code2,
  Coffee,
  Container,
  Cpu,
  Database,
  Flame,
  GitBranch,
  Kanban,
  Layers,
  Loader2,
  Lock,
  Network,
  Play,
  Search,
  Server,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Terminal,
  Workflow,
  X,
} from "lucide-react";
import {
  loadVisualTrack,
  resolveLegacyTrackAndModule,
  TOTAL_VISUAL_LESSONS,
  VISUAL_TRACK_CATALOG,
} from "../../domain/visual-syllabus/catalog";
import type { User } from "../../domain/types";
import {
  getRoadmapTrack,
  inferStudyProfile,
  readLocalStudyProfile,
  ROADMAP_TRACKS,
  saveLocalStudyProfile,
  STUDY_PROFILE_UPDATED_EVENT,
  type StudyProfile,
} from "../../domain/year-roadmaps";
import { TrackPickerBar, type TrackPickerGroup, type TrackPickerItem } from "./TrackPickerBar";
import { MobileBottomSheet } from "../mobile/MobileBottomSheet";
import { MobileActionDock } from "../mobile/MobileActionDock";
import { useHorizontalSwipe } from "../../hooks/useHorizontalSwipe";
import { getUserPlanStatus } from "../../domain/plans";
import type {
  AlgoLang,
  AnyVisualLesson,
  VisualTrack,
  VisualTrackId,
} from "../../domain/visual-syllabus/types";
import { AppShell } from "../roleloop/AppShell";
import {
  clampRealPercent,
  mergeAndStoreServerRecentLearning,
  recordRecentLearning,
} from "../../lib/recent-learning";
import {
  LEARN_WALKTHROUGH_STEPS,
  LobbyTourButton,
  LobbyWalkthrough,
  useFirstTimeScreenTour,
} from "../roleloop/LobbyWalkthrough";
import { useScreenReady } from "../roleloop/ScreenLoader";
import { Button, Mark } from "../roleloop/ui";
import { useDialogFocusTrap } from "../roleloop/useDialogFocusTrap";
import { HairlineFigure } from "../ui/HairlineFigure";
import { LangSvgIcon, type LangIconId } from "../roleloop/LanguageIconBar";
import { CoreCsRapidFireQuiz } from "./CoreCsRapidFireQuiz";
import type { SandboxLang } from "./LiveSandboxDrawer";
import { TopicMasteryQuiz } from "./TopicMasteryQuiz";
import dynamic from "next/dynamic";

const RoadmapPickerModal = dynamic(
  () => import("./RoadmapPickerModal").then((m) => m.RoadmapPickerModal),
  { ssr: false }
);
const CourseDrawer = dynamic(
  () => import("./CourseDrawer").then((m) => m.CourseDrawer),
  { ssr: false }
);
const DailyWarmupModal = dynamic(
  () => import("./DailyWarmupModal").then((m) => m.DailyWarmupModal),
  { ssr: false }
);
const LiveSandboxDrawer = dynamic(
  () => import("./LiveSandboxDrawer").then((m) => m.LiveSandboxDrawer),
  { ssr: false }
);
const TrackCertificateModal = dynamic(
  () => import("./TrackCertificateModal").then((m) => m.TrackCertificateModal),
  { ssr: false }
);

const AlgoCanvasEngine = dynamic(
  () => import("./engines/AlgoCanvasEngine").then((m) => m.AlgoCanvasEngine),
  { ssr: false }
);
const AppliedTechCanvasEngine = dynamic(
  () => import("./engines/AppliedTechCanvasEngine").then((m) => m.AppliedTechCanvasEngine),
  { ssr: false }
);
const SqlCanvasEngine = dynamic(
  () => import("./engines/SqlCanvasEngine").then((m) => m.SqlCanvasEngine),
  { ssr: false }
);
const SystemDesignCanvasEngine = dynamic(
  () => import("./engines/SystemDesignCanvasEngine").then((m) => m.SystemDesignCanvasEngine),
  { ssr: false }
);

export interface VisualStudioShellProps {
  initialTrackParam?: string | null;
  initialPhaseParam?: string | null;
}

const TRACK_SHORT_LABELS: Record<VisualTrackId, string> = {
  sql: "SQL",
  java: "Java",
  python: "Python",
  sysdesign: "Sys Design",
  web: "HTML/CSS",
  backend: "Backend",
  js_react: "JS/React",
  git: "Git",
  qa_security: "QA & Sec",
  devops: "DevOps",
  ml: "ML",
  llm: "LLMs",
  core_cs: "Core CS",
  data_eng: "Data Eng",
  cloud: "Cloud",
  cybersec: "CyberSec",
  pm: "PM",
  sdlc_adlc: "SDLC / ADLC",
};

const TRACK_BADGE_COLORS: Record<VisualTrackId, string> = {
  java: "bg-[#EA580C] text-white",
  python: "bg-[#3776AB] text-white",
  sql: "bg-[#0F766E] text-white",
  web: "bg-[#4F46E5] text-white",
  js_react: "bg-[#0284C7] text-white",
  backend: "bg-[#1E293B] text-white",
  git: "bg-[#DC2626] text-white",
  sysdesign: "bg-[#7C3AED] text-white",
  core_cs: "bg-[#2563EB] text-white",
  data_eng: "bg-[#059669] text-white",
  cloud: "bg-[#0EA5E9] text-white",
  devops: "bg-[#4338CA] text-white",
  cybersec: "bg-[#BE123C] text-white",
  qa_security: "bg-[#D97706] text-white",
  ml: "bg-[#9333EA] text-white",
  llm: "bg-[#6D28D9] text-white",
  pm: "bg-[#4F46E5] text-white",
  sdlc_adlc: "bg-[#0284C7] text-white",
};

const TRACK_LANG_ICON_ID: Partial<Record<VisualTrackId, LangIconId>> = {
  python: "python",
  java: "java",
  sql: "sql",
  web: "html",
  js_react: "js",
};

const TRACK_ICONS: Record<VisualTrackId, React.ComponentType<{ className?: string }>> = {
  sql: Database,
  java: Coffee,
  python: Terminal,
  sysdesign: Network,
  web: Code2,
  backend: Server,
  js_react: Atom,
  git: GitBranch,
  qa_security: ShieldCheck,
  devops: Container,
  ml: Brain,
  llm: Sparkles,
  core_cs: Cpu,
  data_eng: Layers,
  cloud: Cloud,
  cybersec: ShieldAlert,
  pm: Kanban,
  sdlc_adlc: Workflow,
};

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
  const [playbackSpeed, setPlaybackSpeed] = useState(1);

  const [userScope, setUserScope] = useState("anon");
  const [studentName, setStudentName] = useState("RoleLoop Learner");
  const [courseDrawerOpen, setCourseDrawerOpen] = useState(false);
  const [warmupOpen, setWarmupOpen] = useState(false);
  const [certOpen, setCertOpen] = useState(false);
  const [learnTourOpen, setLearnTourOpen, closeLearnTour] = useFirstTimeScreenTour(
    "learn",
    true,
    userScope
  );
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [loadingAllTracks, setLoadingAllTracks] = useState(false);
  const [lessonBookmarks, setLessonBookmarks] = useState<string[]>([]);
  const [lessonNotes, setLessonNotes] = useState<Record<string, string>>({});
  const [noteOpen, setNoteOpen] = useState(false);
  const [noteDraft, setNoteDraft] = useState("");
  const [preferredTrackOrder, setPreferredTrackOrder] = useState<string[]>([]);
  const [savedRoadmapProfile, setSavedRoadmapProfile] = useState<StudyProfile | null>(null);
  const [roadmapPickerOpen, setRoadmapPickerOpen] = useState(false);
  const [showAllTracks, setShowAllTracks] = useState(false);
  const [roadmapPromptDismissed, setRoadmapPromptDismissed] = useState(false);
  const [profileCheckDone, setProfileCheckDone] = useState(false);
  useEffect(() => {
    setNoteOpen(false);
  }, [trackId, moduleIdx, lessonIdx]);

  const [sandboxOpen, setSandboxOpen] = useState(false);
  const [sandboxLang, setSandboxLang] = useState<SandboxLang>("sql");
  const [sandboxCode, setSandboxCode] = useState("");
  const [sandboxDefaultCode, setSandboxDefaultCode] = useState("");
  const [planAllowed, setPlanAllowed] = useState(true);
  const [fullHubAllowed, setFullHubAllowed] = useState(true);
  const [completedIds, setCompletedIds] = useState<string[]>([]);
  const [learnReady, setLearnReady] = useState(false);
  const [learnPageMode, setLearnPageMode] = useState<"lesson" | "quiz">("lesson");

  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      const rawUser = localStorage.getItem("roleloop_user");
      const u = rawUser ? (JSON.parse(rawUser) as User) : null;
      const uid = u?.id || "anon";
      setUserScope(uid);
      if (u) {
        if (u.name) setStudentName(u.name);
        const ps = getUserPlanStatus(u);
        setPlanAllowed(ps.canUseVisualHub || ps.canUseStarterVisualTrack);
        setFullHubAllowed(ps.canUseVisualHub);
        setLearnReady(true);
      }
      const rawDone = localStorage.getItem(`roleloop_learn_done_${uid}`);
      const parsedDone = rawDone ? (JSON.parse(rawDone) as unknown) : null;
      const doneArr = Array.isArray(parsedDone)
        ? parsedDone.filter((x): x is string => typeof x === "string")
        : [];
      if (doneArr.length > 0) setCompletedIds(doneArr);
    } catch {
      // ignore storage errors
    }
  }, []);

  const completedIdsRef = useRef<string[]>([]);
  const postedInFlightRef = useRef<Set<string>>(new Set());
  const searchDialogRef = useRef<HTMLDivElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  useDialogFocusTrap(searchOpen, searchDialogRef, searchInputRef, () => setSearchOpen(false));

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

  // Reset to Lesson view whenever user switches track or lesson
  useEffect(() => {
    setLearnPageMode("lesson");
  }, [trackId, activeLesson?.id]);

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
          if (r.status === 402) {
            window.location.href = "/pricing";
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
          {
            user?: User;
            dailyState?: { completedTasks?: unknown[] };
          } | null,
          {
            workspace?: {
              masteredTopicIds?: string[];
              bugFixSolvedIds?: string[];
              oaResults?: unknown[];
              recentLearning?: unknown[];
              lessonBookmarks?: string[];
              lessonNotes?: Record<string, string>;
            };
          } | null,
        ]) => {
          if (!active) return;
          const uid = dailyData?.user?.id || "anon";
          setUserScope(uid);
          if (dailyData?.user) {
            if (dailyData.user.name) setStudentName(dailyData.user.name);
            const ps = getUserPlanStatus(dailyData.user);
            setPlanAllowed(ps.canUseVisualHub || ps.canUseStarterVisualTrack);
            setFullHubAllowed(ps.canUseVisualHub);
          }
          if (Array.isArray(toolState?.workspace?.recentLearning)) {
            mergeAndStoreServerRecentLearning(toolState!.workspace!.recentLearning!, uid);
          }
          let localBookmarks: string[] = [];
          let localNotes: Record<string, string> = {};
          try {
            const rawBm = localStorage.getItem(`roleloop_learn_bookmarks_${uid}`);
            if (rawBm) {
              const p = JSON.parse(rawBm) as unknown;
              if (Array.isArray(p)) localBookmarks = p.filter((x): x is string => typeof x === "string");
            }
            const rawNotes = localStorage.getItem(`roleloop_learn_notes_${uid}`);
            if (rawNotes) {
              const p = JSON.parse(rawNotes) as unknown;
              if (p && typeof p === "object") localNotes = p as Record<string, string>;
            }
          } catch {
            // ignore storage errors
          }
          const cloudBookmarks = Array.isArray(toolState?.workspace?.lessonBookmarks)
            ? toolState!.workspace!.lessonBookmarks!
            : [];
          const cloudNotes =
            toolState?.workspace?.lessonNotes && typeof toolState.workspace.lessonNotes === "object"
              ? toolState.workspace.lessonNotes
              : {};
          const localProf = readLocalStudyProfile(uid);
          const wsProf = toolState?.workspace as
            | { studyProgram?: string; studyYear?: number; roadmapTrackId?: string }
            | undefined;
          const hasExplicitRoadmap = Boolean(wsProf?.roadmapTrackId || localProf?.roadmapTrackId);
          if (hasExplicitRoadmap) {
            const prof = inferStudyProfile({
              studyProgram: wsProf?.studyProgram ?? localProf?.studyProgram,
              studyYear: wsProf?.studyYear ?? localProf?.studyYear,
              roadmapTrackId: wsProf?.roadmapTrackId ?? localProf?.roadmapTrackId,
              graduationYear: dailyData?.user?.graduationYear,
            });
            setSavedRoadmapProfile(prof);
            setPreferredTrackOrder(getRoadmapTrack(prof.roadmapTrackId).trackOrder);
            saveLocalStudyProfile(uid, prof);
          }
          try {
            if (localStorage.getItem(`roleloop_roadmap_skip_${uid}`) === "1") {
              setRoadmapPromptDismissed(true);
            }
          } catch {
            // ignore
          }
          setProfileCheckDone(true);
          const mergedBookmarks = Array.from(new Set([...localBookmarks, ...cloudBookmarks]));
          const mergedNotes = { ...localNotes, ...cloudNotes };
          setLessonBookmarks(mergedBookmarks);
          setLessonNotes(mergedNotes);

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
        if (active) {
          setLearnReady(true);
          setProfileCheckDone(true);
        }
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

  // Record Recent Learning ONLY on an explicit quiz submission (attempted or passed).
  // Merely opening, reading, or switching tracks/lessons never bumps Recent Learning.
  function recordTrackQuizActivity(
    nextCompletedIds: string[],
    quizScore?: { correct: number; total: number }
  ) {
    if (!activeLesson || !activeTrack) return;
    const allLessons = activeTrack.modules.flatMap((m) => m.lessons);
    const totalCount = allLessons.length;
    if (totalCount === 0) return;
    const doneInTrack = allLessons.filter((l) => nextCompletedIds.includes(l.id)).length;
    const percent = clampRealPercent(doneInTrack, totalCount);
    const progressLabel =
      doneInTrack >= 1
        ? `${doneInTrack}/${totalCount} lessons`
        : quizScore
          ? `Quiz tried · ${quizScore.correct}/${quizScore.total}`
          : "Quiz tried";
    recordRecentLearning({
      id: `track:${trackId}`,
      kind: "visual_track",
      title: `${TRACK_SHORT_LABELS[trackId]} · ${activeLesson.title}`,
      subtitle: activeModule
        ? `Module ${activeModule.moduleNumber} · ${activeModule.title}`
        : `${TRACK_SHORT_LABELS[trackId]} Visual Track`,
      href: `/learn?track=${encodeURIComponent(trackId)}`,
      percent,
      progressLabel,
      quizAttempted: true,
    });
  }

  // Explicit quiz-verified mastery persistence (opening/closing a lesson awards 0 points)
  function handleMarkLessonMastered(lessonId: string) {
    if (completedIdsRef.current.includes(lessonId)) {
      // Student retook and passed the quiz — refresh its recency honestly.
      recordTrackQuizActivity(completedIdsRef.current);
      return;
    }
    if (postedInFlightRef.current.has(lessonId)) {
      return;
    }

    postedInFlightRef.current.add(lessonId);
    const next = Array.from(new Set([...completedIdsRef.current, lessonId]));
    completedIdsRef.current = next;
    setCompletedIds(next);
    recordTrackQuizActivity(next);
    triggerParticleBurst(
      document.activeElement instanceof HTMLElement ? document.activeElement : null,
      { count: 12 }
    );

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
    }, Math.round(1800 / Math.max(0.5, playbackSpeed)));
    return () => window.clearInterval(timer);
  }, [autoplay, paused, totalSteps, playbackSpeed]);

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

      if (
        searchOpen ||
        courseDrawerOpen ||
        sandboxOpen ||
        learnTourOpen ||
        warmupOpen ||
        certOpen
      ) {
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
      } else if (e.key === " ") {
        if (tag === "BUTTON" || tag === "A") return;
        e.preventDefault();
        if (activeLesson?.kind === "sysdesign") {
          setPaused((p) => !p);
        } else {
          handleToggleAutoplay();
        }
      } else if (e.key === "p" || e.key === "P") {
        e.preventDefault();
        handleToggleAutoplay();
      } else if (e.key === "r" || e.key === "R") {
        e.preventDefault();
        if (activeLesson?.kind === "sysdesign") {
          setPaused(false);
          setReplayNonce((n) => n + 1);
        } else {
          handleReplayStep();
        }
      }
    }

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    searchOpen,
    courseDrawerOpen,
    sandboxOpen,
    learnTourOpen,
    warmupOpen,
    certOpen,
    totalSteps,
    activeLesson?.kind,
    handleToggleAutoplay,
    handleReplayStep,
  ]);

  function openSandboxWithPayload(lang: SandboxLang, code: string) {
    setSandboxLang(lang);
    setSandboxCode(code);
    setSandboxDefaultCode(code);
    setSandboxOpen(true);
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

  const trackTotalLessons = activeTrack
    ? activeTrack.modules.reduce((acc, m) => acc + m.lessons.length, 0)
    : activeMeta.lessonCount;
  const trackCompletedLessons = activeTrack
    ? activeTrack.modules.reduce(
        (acc, m) => acc + m.lessons.filter((l) => completedIds.includes(l.id)).length,
        0
      )
    : 0;

  const isJavaAlgoContext =
    activeLesson?.kind === "algo" && (trackId === "java" || algoLang === "java");
  const pythonEquivalentCode =
    activeLesson?.kind === "algo"
      ? activeLesson.pythonRunnable ||
        activeLesson.steps[clampedStepIdx]?.pythonCode
      : undefined;

  const practiceHandoff = useMemo(() => {
    if (!activeLesson) return { lang: "sql" as const, code: "", title: "" };
    if (activeLesson.kind === "sql") {
      return {
        lang: "sql" as const,
        code: activeLesson.sandboxSql || activeLesson.steps[clampedStepIdx]?.sql || "",
        title: activeLesson.title,
      };
    }
    if (activeLesson.kind === "algo") {
      if (trackId === "python" || algoLang === "python") {
        return {
          lang: "python" as const,
          code:
            activeLesson.pythonRunnable ||
            activeLesson.steps[clampedStepIdx]?.pythonCode ||
            "",
          title: activeLesson.title,
        };
      }
      return {
        lang: "java" as const,
        code: buildJavaConsoleStarter(
          activeLesson.steps[clampedStepIdx]?.javaCode || "",
          activeLesson.title
        ),
        title: activeLesson.title,
      };
    }
    if (activeLesson.kind === "applied" && activeLesson.runnableSnippet) {
      const mappedLang =
        activeLesson.codeLang === "python"
          ? ("python" as const)
          : activeLesson.codeLang === "html" || activeLesson.codeLang === "css"
            ? ("html" as const)
            : ("js" as const);
      return {
        lang: mappedLang,
        code: activeLesson.runnableSnippet,
        title: activeLesson.title,
      };
    }
    return { lang: "js" as const, code: "", title: activeLesson.title };
  }, [activeLesson, clampedStepIdx, trackId, algoLang]);

  const swipeHandlers = useHorizontalSwipe({
    onSwipeLeft: () => {
      if (nextLessonItem) handleSelectLesson(nextLessonItem.mIdx, nextLessonItem.lIdx);
    },
    onSwipeRight: () => {
      if (prevLessonItem) handleSelectLesson(prevLessonItem.mIdx, prevLessonItem.lIdx);
    },
  });

  const trackPickerData = useMemo(() => {
    const base = [...VISUAL_TRACK_CATALOG]
      .filter((m) => m.id !== "ml" && m.id !== "llm")
      .sort((a, b) => {
        if (preferredTrackOrder.length === 0) return 0;
        const ia = preferredTrackOrder.indexOf(a.id);
        const ib = preferredTrackOrder.indexOf(b.id);
        if (ia === -1 && ib === -1) return 0;
        if (ia === -1) return 1;
        if (ib === -1) return -1;
        return ia - ib;
      });

    const toItem = (meta: (typeof VISUAL_TRACK_CATALOG)[number]): TrackPickerItem => {
      const isOnPath = preferredTrackOrder.includes(meta.id);
      const Icon = TRACK_ICONS[meta.id];
      const langIconId = TRACK_LANG_ICON_ID[meta.id];
      const badgeColor = TRACK_BADGE_COLORS[meta.id] ?? "bg-[#4F46E5] text-white";
      const isLocked = !fullHubAllowed && meta.id !== "sql";
      const shortLabel = TRACK_SHORT_LABELS[meta.id];
      const orderedLabel =
        savedRoadmapProfile && isOnPath
          ? `${preferredTrackOrder.indexOf(meta.id) + 1}. ${shortLabel}`
          : shortLabel;
      return {
        id: meta.id,
        label: orderedLabel,
        pillLabel: !showAllTracks ? orderedLabel : shortLabel,
        ariaLabel: `${shortLabel} (${meta.lessonCount} lessons)`,
        dotTitle: isOnPath ? "On your roadmap" : undefined,
        locked: isLocked,
        icon: (
          <>
            {loadingTrackId === meta.id ? (
              <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-[5px] bg-[var(--accent)]/15 text-[var(--accent)]">
                <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" />
              </span>
            ) : langIconId ? (
              <LangSvgIcon id={langIconId} className="h-5 w-5 shrink-0" />
            ) : (
              <span className={`inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-[5px] ${badgeColor}`}>
                <Icon className="h-3 w-3 shrink-0" />
              </span>
            )}
            {isLocked && <Lock className="h-3 w-3 opacity-60 shrink-0 order-last" />}
          </>
        ),
      };
    };

    const allItems = base.map(toItem);
    const hasRoadmap = Boolean(savedRoadmapProfile && preferredTrackOrder.length > 0);
    const roadmapItems = hasRoadmap
      ? allItems.filter((item) => preferredTrackOrder.includes(item.id))
      : [];
    const otherItems = hasRoadmap
      ? allItems.filter((item) => !preferredTrackOrder.includes(item.id))
      : allItems;

    const groups: TrackPickerGroup[] = hasRoadmap
      ? [
          { label: "My Roadmap", items: roadmapItems },
          { label: "All Tracks", items: otherItems },
        ]
      : [{ label: "All Tracks", items: allItems }];

    const desktopItems =
      !showAllTracks && hasRoadmap
        ? allItems.filter((item) => preferredTrackOrder.includes(item.id) || item.id === trackId)
        : allItems;

    return { groups, desktopItems };
  }, [preferredTrackOrder, savedRoadmapProfile, showAllTracks, trackId, fullHubAllowed, loadingTrackId]);

  if (!planAllowed) {
    return (
      <AppShell
        groupName="Visual Learning Hub"
        phaseNumber={1}
        sprintNumber={1}
      >
        <div className="max-w-2xl mx-auto py-8">
          <div className="rounded-[var(--r)] border-2 border-[var(--ink)] bg-[var(--surface)] p-6 sm:p-8 shadow-[var(--sh-lg)] space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <Mark color="yellow">RoleLoop Pro Feature</Mark>
              <Mark color="coral">
                <span className="line-through opacity-70 mr-1">₹300</span> ₹199/mo
              </Mark>
            </div>
            <h1 className="headline text-2xl sm:text-3xl text-[var(--ink)]">
              Unlock All {TOTAL_VISUAL_LESSONS} Visual Learning Lessons Across {VISUAL_TRACK_CATALOG.length} Tech Tracks
            </h1>
            <p className="text-xs sm:text-sm text-[var(--ink-2)] leading-relaxed">
              Your 5-Day Free Starter account includes Project 1 Sprint Simulator
              plus Track 1 Visual SQL (57 lessons) and the Browser IDE (`Java, Python, JS/TS, SQL, HTML`). Upgrade to
              RoleLoop Pro from <strong>₹199/mo</strong> to unlock all 724 unique visual lessons
              ({TOTAL_VISUAL_LESSONS} across {VISUAL_TRACK_CATALOG.length} tracks + 142 additional AI Academy lessons, incl. 17 Core CS OS/DBMS/CN/OOPs), 360 Coding Arena challenges, 40 exams &amp; 125
              projects.
            </p>
            <div className="flex flex-wrap gap-3 pt-2">
              <a href="/pricing" className="btn btn-primary press">
                Unlock Everything for ₹199/mo →
              </a>
              <a href="/workspace" className="btn press">
                Back to Project 1 Workspace
              </a>
            </div>
          </div>
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell
      groupName="Visual Learning Hub"
      phaseNumber={activeModule?.moduleNumber ?? 1}
      sprintNumber={1}
    >
      <div className="space-y-3 min-w-0 sm:pb-2">
        {/* Single-row Track Picker Bar (select on mobile, scrollable pills with fade on desktop) */}
        <div
          data-tour="learn-selectors"
          className="rl-sticky-stable sticky top-[calc(var(--header-height)+env(safe-area-inset-top,0px))] z-30"
        >
        <TrackPickerBar
          sticky={false}
          ariaLabel="Select tech track"
          activeId={trackId}
          onSelect={(id) => handleSelectTrack(id as VisualTrackId)}
          groups={trackPickerData.groups}
          desktopItems={trackPickerData.desktopItems}
          trailing={
            <>
              {savedRoadmapProfile && (
                <button
                  type="button"
                  onClick={() => setShowAllTracks((v) => !v)}
                  className="hidden md:inline-flex items-center min-h-[32px] px-2 rounded-lg border border-[var(--line-soft)] bg-[var(--paper)] text-[11px] font-bold text-[var(--ink-2)] hover:text-[var(--ink)] whitespace-nowrap cursor-pointer"
                >
                  {showAllTracks ? "My path" : "+ All"}
                </button>
              )}
              <button
                type="button"
                onClick={() => setRoadmapPickerOpen(true)}
                title="Change your learning roadmap or year"
                aria-label="Change learning roadmap"
                className="inline-flex items-center justify-center gap-1.5 min-h-[40px] min-w-[40px] sm:min-h-0 sm:min-w-0 sm:!h-8 px-2.5 sm:px-3 rounded-lg border border-[var(--accent)]/45 bg-[var(--accent)]/12 text-[11px] font-extrabold text-[var(--accent)] hover:bg-[var(--accent)]/18 hover:border-[var(--accent)] shadow-[0_1px_6px_-2px_rgba(79,70,229,0.35)] whitespace-nowrap cursor-pointer transition-colors"
              >
                <Sparkles className="h-3.5 w-3.5 shrink-0" />
                <span className="hidden lg:inline">
                  {savedRoadmapProfile
                    ? getRoadmapTrack(savedRoadmapProfile.roadmapTrackId).label
                    : "Choose Roadmap"}
                </span>
                <ChevronDown className="hidden lg:block h-3.5 w-3.5 shrink-0 opacity-80" />
              </button>
              <Button
                type="button"
                size="sm"
                variant="primary"
                data-tour="learn-topics"
                aria-label="Explore Topics"
                onClick={() => setCourseDrawerOpen(true)}
                className="min-h-[40px] sm:min-h-0 sm:!h-8 !px-3 text-xs font-extrabold whitespace-nowrap"
              >
                <Layers className="h-3.5 w-3.5 shrink-0" />
                <span className="sm:hidden">Topics</span>
                <span className="hidden sm:inline">Explore Topics</span>
              </Button>
            </>
          }
        />
        </div>

        {/* Calm first-time Roadmap Picker strip (non-blocking — keeps tracks & deep links safe) */}
        {profileCheckDone && !savedRoadmapProfile && !roadmapPromptDismissed && !initialTrackParam && (
          <div className="rounded-xl border border-[var(--accent)]/30 bg-[var(--accent)]/5 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-2 min-w-0">
              <span className="text-xs font-extrabold text-[var(--ink)]">
                First time here? Pick your roadmap:
              </span>
              <div className="flex flex-wrap items-center gap-1.5">
                {ROADMAP_TRACKS.slice(0, 4).map((rt) => (
                  <button
                    key={rt.id}
                    type="button"
                    onClick={() => {
                      const next = inferStudyProfile({ roadmapTrackId: rt.id });
                      setSavedRoadmapProfile(next);
                      setPreferredTrackOrder(rt.trackOrder);
                      setShowAllTracks(false);
                      saveLocalStudyProfile(userScope, next);
                      void fetch("/api/tools/state", {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({ patch: next }),
                      }).catch(() => {});
                      if (rt.trackOrder[0] && (fullHubAllowed || rt.trackOrder[0] === "sql")) {
                        handleSelectTrack(rt.trackOrder[0]);
                      }
                    }}
                    className="rounded-full border border-[var(--line-mid)] bg-[var(--surface)] px-2.5 py-1 text-[11px] font-bold text-[var(--ink)] hover:border-[var(--accent)] hover:text-[var(--accent)] cursor-pointer"
                  >
                    {rt.label}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setRoadmapPickerOpen(true)}
                  className="text-[11px] font-bold text-[var(--accent)] hover:underline px-1 cursor-pointer"
                >
                  More options…
                </button>
              </div>
            </div>
            <button
              type="button"
              aria-label="Dismiss roadmap suggestion"
              onClick={() => {
                setRoadmapPromptDismissed(true);
                try {
                  localStorage.setItem(`roleloop_roadmap_skip_${userScope}`, "1");
                } catch {
                  // ignore
                }
              }}
              className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-[var(--ink-3)] hover:bg-[var(--surface)] hover:text-[var(--ink)] cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        <RoadmapPickerModal
          open={roadmapPickerOpen}
          initialProfile={savedRoadmapProfile ?? inferStudyProfile({})}
          fullHubAllowed={fullHubAllowed}
          onClose={() => setRoadmapPickerOpen(false)}
          onSave={(next) => {
            const rt = getRoadmapTrack(next.roadmapTrackId);
            setSavedRoadmapProfile(next);
            setPreferredTrackOrder(rt.trackOrder);
            setShowAllTracks(false);
            setRoadmapPickerOpen(false);
            saveLocalStudyProfile(userScope, next);
            window.dispatchEvent(new CustomEvent(STUDY_PROFILE_UPDATED_EVENT, { detail: next }));
            void fetch("/api/tools/state", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ patch: next }),
            }).catch(() => {});
            const firstTrack = rt.trackOrder[0];
            if (firstTrack && (fullHubAllowed || firstTrack === "sql")) {
              handleSelectTrack(firstTrack);
            }
          }}
        />

        {/* Tier 3: Elevated High-Contrast Visual Learning Canvas */}
        {!fullHubAllowed && trackId !== "sql" ? (
          <div className="rounded-[var(--r-lg)] border-2 border-[var(--ink)] bg-[var(--surface)] p-6 sm:p-8 shadow-[var(--sh-md)] space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <Mark color="surface">SQL DB Free Starter · Other 17 Tracks are Pro</Mark>
              <span className="inline-flex items-center rounded border border-[var(--line-mid)] bg-[var(--paper-2)] px-2 py-0.5 font-mono text-[10px] font-black text-[var(--ink-2)]">
                ₹199/mo
              </span>
            </div>
            <h2 className="headline text-xl sm:text-2xl text-[var(--ink)]">
              Unlock {activeMeta.name} ({activeMeta.lessonCount} Visual Lessons) with RoleLoop Pro
            </h2>
            <p className="text-xs sm:text-sm text-[var(--ink-2)] leading-relaxed">
              Upgrade to RoleLoop Pro for <strong>₹199/mo</strong> to unlock Java, Python, System Design, Core CS (OS/DBMS/CN/OOPs) &amp; all 18 Visual Tracks.
            </p>
            <div className="flex flex-wrap gap-3 pt-1">
              <a href="/pricing?upgrade=pro" className="btn btn-primary press">
                Unlock All 18 Tracks for ₹199/mo →
              </a>
              <Button
                type="button"
                variant="default"
                onClick={() => handleSelectTrack("sql")}
              >
                Open Free SQL Track (57 Lessons)
              </Button>
            </div>

            {activeTrack && activeTrack.modules.length > 0 && (
              <div className="pt-3 border-t border-[var(--line-soft)] space-y-2.5">
                <p className="font-mono text-[10.5px] font-black uppercase tracking-wider text-[var(--ink-3)]">
                  Course Syllabus Preview ({activeTrack.modules.length} Modules · {activeMeta.lessonCount} Lessons — Locked on Free)
                </p>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                  {activeTrack.modules.map((mod) => (
                    <a
                      key={mod.moduleNumber}
                      href="/pricing?upgrade=pro"
                      className="rounded-[var(--r-sm)] border border-[var(--line-mid)] hover:border-[var(--ink)] bg-[var(--paper-2)] p-3 flex items-start justify-between gap-2 no-underline transition-colors"
                    >
                      <div className="min-w-0 space-y-1">
                        <p className="text-xs font-extrabold text-[var(--ink)] truncate">
                          M{mod.moduleNumber} · {mod.title}
                        </p>
                        <p className="text-[11px] font-medium text-[var(--ink-2)] truncate">
                          {mod.lessons.slice(0, 3).map((l) => l.title).join(" · ")}
                        </p>
                      </div>
                      <span className="inline-flex items-center gap-1 rounded bg-[var(--yellow)] border border-[var(--ink)] px-1.5 py-0.5 font-mono text-[9.5px] font-black text-[#111] shrink-0">
                        <Lock className="h-3 w-3" />
                        Pro
                      </span>
                    </a>
                  ))}
                </div>
              </div>
            )}
          </div>
        ) : activeTrack && activeModule && activeLesson ? (
          <div
            data-tour="learn-canvas"
            className="space-y-3 pt-1 pb-12 lg:pb-0"
            {...swipeHandlers}
          >
            {/* Slim GPU-composited lesson progress bar */}
            <div className="h-1 w-full rounded-full bg-[var(--paper-2)] overflow-hidden" aria-hidden="true">
              <div
                className="h-full w-full origin-left rounded-full bg-[var(--accent)] transition-transform duration-300 ease-out motion-reduce:transition-none"
                style={{
                  transform: `scaleX(${Math.max(0.05, Math.min(1, (lessonIdx + 1) / Math.max(1, activeModule.lessons.length)))})`,
                }}
              />
            </div>
            {/* Compact inline lesson title + essential controls in normal flow below sticky picker */}
            <div className="flex flex-wrap items-center justify-between gap-2 px-0.5 pt-0.5">
              <div className="flex items-center gap-2 min-w-0 basis-full sm:basis-auto sm:flex-1">
                <span className="inline-flex items-center rounded-md bg-[var(--paper-2)] border border-[var(--line-soft)] px-2 py-0.5 font-mono text-[10px] font-bold text-[var(--ink-2)] shrink-0 tabular-nums">
                  M{activeModule.moduleNumber} · {Math.min(lessonIdx + 1, activeModule.lessons.length)}/{activeModule.lessons.length}
                </span>
                <h1 className="headline text-sm sm:text-base text-[var(--ink)] truncate">
                  {activeLesson.title}
                </h1>
                {completedIds.includes(activeLesson.id) && (
                  <Mark color="acid" className="!text-[10px] shrink-0">
                    <CheckCircle2 className="h-3 w-3" />
                    Done
                  </Mark>
                )}
                {loadingTrackId && (
                  <span className="font-mono text-[10.5px] font-bold text-[var(--ink-3)] shrink-0">
                    Loading…
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                <div className="relative">
                  <button
                    type="button"
                    aria-label="Bookmark and note"
                    aria-expanded={noteOpen}
                    title={
                      lessonBookmarks.includes(activeLesson.id) || lessonNotes[activeLesson.id]
                        ? "Saved lesson / note"
                        : "Bookmark or add a note"
                    }
                    onClick={() => {
                      if (!noteOpen) setNoteDraft(lessonNotes[activeLesson.id] ?? "");
                      setNoteOpen((o) => !o);
                    }}
                    className={`inline-flex min-h-[40px] min-w-[40px] sm:min-h-0 sm:min-w-0 sm:h-8 sm:w-8 items-center justify-center rounded-lg border transition-colors cursor-pointer ${
                      lessonBookmarks.includes(activeLesson.id) || lessonNotes[activeLesson.id]
                        ? "border-[var(--accent)]/40 bg-[var(--accent)]/10 text-[var(--accent)]"
                        : "border-[var(--line-mid)] bg-[var(--paper)] text-[var(--ink-3)] hover:text-[var(--ink)]"
                    }`}
                  >
                    <Bookmark
                      className={`h-3.5 w-3.5 ${
                        lessonBookmarks.includes(activeLesson.id) ? "fill-current" : ""
                      }`}
                    />
                  </button>
                  {noteOpen && (
                    <div
                      role="dialog"
                      aria-label="Lesson bookmark and note"
                      className="hidden sm:block absolute sm:right-0 top-10 z-40 w-64 rounded-xl border border-[var(--line-mid)] bg-[var(--surface)] p-3 shadow-xl space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            const exists = lessonBookmarks.includes(activeLesson.id);
                            const next = exists
                              ? lessonBookmarks.filter((id) => id !== activeLesson.id)
                              : [...lessonBookmarks, activeLesson.id].slice(-200);
                            setLessonBookmarks(next);
                            try {
                              localStorage.setItem(`roleloop_learn_bookmarks_${userScope}`, JSON.stringify(next));
                            } catch {
                              // ignore storage errors
                            }
                            void fetch("/api/tools/state", {
                              method: "POST",
                              headers: { "Content-Type": "application/json" },
                              body: JSON.stringify({ patch: { lessonBookmarks: next } }),
                            }).catch(() => {});
                          }}
                          className={`inline-flex items-center gap-1.5 rounded-lg border px-2 py-1 text-[11px] font-bold cursor-pointer ${
                            lessonBookmarks.includes(activeLesson.id)
                              ? "border-[var(--accent)]/40 bg-[var(--accent)]/10 text-[var(--accent)]"
                              : "border-[var(--line-soft)] bg-[var(--paper-2)] text-[var(--ink-2)]"
                          }`}
                        >
                          <Bookmark
                            className={`h-3 w-3 ${
                              lessonBookmarks.includes(activeLesson.id) ? "fill-current" : ""
                            }`}
                          />
                          {lessonBookmarks.includes(activeLesson.id) ? "Bookmarked" : "Bookmark"}
                        </button>
                        <button
                          type="button"
                          aria-label="Close note popover"
                          onClick={() => setNoteOpen(false)}
                          className="inline-flex min-h-[40px] min-w-[40px] sm:min-h-0 sm:min-w-0 sm:h-6 sm:w-6 items-center justify-center rounded text-[var(--ink-3)] hover:text-[var(--ink)] cursor-pointer"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <textarea
                        value={noteDraft}
                        onChange={(e) => setNoteDraft(e.target.value)}
                        rows={2}
                        maxLength={500}
                        placeholder="Quick note for revision..."
                        className="w-full rounded-lg border border-[var(--line-soft)] bg-[var(--paper)] px-2.5 py-1.5 text-xs text-[var(--ink)] placeholder:text-[var(--ink-3)] focus:border-[var(--accent)] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--focus)] resize-none"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          const trimmed = noteDraft.trim();
                          const nextNotes = { ...lessonNotes };
                          if (trimmed) nextNotes[activeLesson.id] = trimmed;
                          else delete nextNotes[activeLesson.id];
                          setLessonNotes(nextNotes);
                          setNoteOpen(false);
                          try {
                            localStorage.setItem(`roleloop_learn_notes_${userScope}`, JSON.stringify(nextNotes));
                          } catch {
                            // ignore storage errors
                          }
                          void fetch("/api/tools/state", {
                            method: "POST",
                            headers: { "Content-Type": "application/json" },
                            body: JSON.stringify({ patch: { lessonNotes: nextNotes } }),
                          }).catch(() => {});
                        }}
                        className="btn btn-primary press min-h-[40px] sm:min-h-0 sm:!h-7 w-full !text-[11px] font-bold"
                      >
                        Save Note
                      </button>
                    </div>
                  )}
                </div>
                <div className="hidden lg:inline-flex items-center rounded-lg border border-[var(--line-mid)] bg-[var(--paper-2)] p-0.5 text-[11px] font-bold">
                  <button
                    type="button"
                    onClick={() => setLearnPageMode("lesson")}
                    className={`min-h-[40px] sm:min-h-[28px] px-2.5 py-0.5 rounded-md transition-colors cursor-pointer ${
                      learnPageMode === "lesson"
                        ? "bg-[var(--surface)] text-[var(--ink)] shadow-xs"
                        : "text-[var(--ink-3)] hover:text-[var(--ink)]"
                    }`}
                  >
                    Lesson
                  </button>
                  <button
                    type="button"
                    onClick={() => setLearnPageMode("quiz")}
                    className={`min-h-[40px] sm:min-h-[28px] px-2.5 py-0.5 rounded-md transition-colors cursor-pointer ${
                      learnPageMode === "quiz"
                        ? "bg-[var(--accent)] text-white shadow-xs"
                        : "text-[var(--ink-3)] hover:text-[var(--ink)]"
                    }`}
                  >
                    Quiz
                  </button>
                </div>

                <Link
                  href={`/playground?lang=${practiceHandoff.lang}&from=learn`}
                  data-tour="learn-practice"
                  onClick={() => {
                    if (practiceHandoff.code.trim()) {
                      try {
                        window.sessionStorage.setItem(
                          "roleloop_pg_handoff",
                          JSON.stringify(practiceHandoff)
                        );
                      } catch {
                        // ignore storage errors
                      }
                    }
                  }}
                  className="btn press min-h-[40px] sm:min-h-0 sm:!h-8 !px-2.5 text-xs whitespace-nowrap"
                >
                  <Play className="h-3 w-3 shrink-0" />
                  <span className="hidden sm:inline">Practice Coding</span>
                  <span className="sm:hidden">Code</span>
                </Link>

                <Button
                  type="button"
                  size="sm"
                  disabled={!prevLessonItem}
                  onClick={() =>
                    prevLessonItem &&
                    handleSelectLesson(prevLessonItem.mIdx, prevLessonItem.lIdx)
                  }
                  className="hidden lg:inline-flex min-h-[40px] min-w-[40px] sm:min-h-0 sm:min-w-0 sm:!h-8 !px-2 text-xs"
                  title={prevLessonItem?.title}
                  aria-label="Prev Lesson"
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
                  className="hidden lg:inline-flex min-h-[40px] min-w-[40px] sm:min-h-0 sm:min-w-0 sm:!h-8 !px-2 text-xs"
                  title={nextLessonItem?.title}
                  aria-label="Next Lesson"
                >
                  <ChevronRight className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>
            {learnPageMode === "quiz" ? (
              <TopicMasteryQuiz
                lesson={activeLesson}
                trackTitle={activeMeta.name}
                alreadyMastered={completedIds.includes(activeLesson.id)}
                onAttemptQuiz={(_lessonId, correct, total) => {
                  if (correct < 2) {
                    recordTrackQuizActivity(completedIdsRef.current, { correct, total });
                  }
                }}
                onPassQuiz={handleMarkLessonMastered}
                onBackToLesson={() => setLearnPageMode("lesson")}
                nextLessonTitle={nextLessonItem?.title}
                onNextLesson={
                  nextLessonItem
                    ? () =>
                        handleSelectLesson(nextLessonItem.mIdx, nextLessonItem.lIdx)
                    : undefined
                }
              />
            ) : (
              <>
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
                    nextLessonTitle={nextLessonItem?.title}
                    onNextLesson={() => setLearnPageMode("quiz")}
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
                    nextLessonTitle={nextLessonItem?.title}
                    onNextLesson={() => setLearnPageMode("quiz")}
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
                    onReplay={() => {
                      setPaused(false);
                      setReplayNonce((n) => n + 1);
                    }}
                    replayNonce={replayNonce}
                    nextLessonTitle={nextLessonItem?.title}
                    onNextLesson={() => setLearnPageMode("quiz")}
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
                    nextLessonTitle={nextLessonItem?.title}
                    onNextLesson={() => setLearnPageMode("quiz")}
                    speedMultiplier={playbackSpeed}
                    onSpeedChange={setPlaybackSpeed}
                  />
                )}

                {/* Page-Wise Next Step: Lesson -> Topic Quiz -> Next Topic (desktop only; mobile uses fixed MobileActionDock) */}
                <div className="hidden lg:flex mt-4 rounded-[var(--r-lg)] border border-[var(--line-mid)] bg-[var(--surface)] px-4 py-3 flex-wrap items-center justify-between gap-3 shadow-[var(--sh-sm)]">
                  <div className="min-w-0">
                    <p className="text-xs sm:text-sm font-extrabold text-[var(--ink)]">
                      {completedIds.includes(activeLesson.id)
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
                      onClick={() => setLearnPageMode("quiz")}
                      className="flex-1 sm:flex-none min-h-[40px] sm:min-h-0 sm:!h-9 !px-4 text-xs font-extrabold"
                    >
                      <ClipboardCheck className="h-3.5 w-3.5" />
                      {completedIds.includes(activeLesson.id) ? "Retake Topic Quiz" : "Take Topic Quiz →"}
                    </Button>
                    {completedIds.includes(activeLesson.id) && nextLessonItem && (
                      <Button
                        type="button"
                        size="sm"
                        onClick={() =>
                          handleSelectLesson(nextLessonItem.mIdx, nextLessonItem.lIdx)
                        }
                        className="flex-1 sm:flex-none min-h-[40px] sm:min-h-0 sm:!h-9 !px-3.5 text-xs font-extrabold"
                      >
                        Next Topic
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Button>
                    )}
                  </div>
                </div>

                {trackId === "core_cs" && fullHubAllowed && (
                  <div className="mt-4">
                    <CoreCsRapidFireQuiz compact />
                  </div>
                )}
              </>
            )}

            {/* Mobile Bookmark & Note bottom sheet (replaces tiny floating popover on phones) */}
            <div className="sm:hidden">
              <MobileBottomSheet
                open={noteOpen}
                onClose={() => setNoteOpen(false)}
                title="Bookmark & Note"
                subtitle={activeLesson.title}
              >
                <div className="space-y-3 pb-1">
                  <button
                    type="button"
                    onClick={() => {
                      const exists = lessonBookmarks.includes(activeLesson.id);
                      const next = exists
                        ? lessonBookmarks.filter((id) => id !== activeLesson.id)
                        : [...lessonBookmarks, activeLesson.id].slice(-200);
                      setLessonBookmarks(next);
                      try {
                        localStorage.setItem(`roleloop_learn_bookmarks_${userScope}`, JSON.stringify(next));
                      } catch {
                        // ignore storage errors
                      }
                      void fetch("/api/tools/state", {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({ patch: { lessonBookmarks: next } }),
                      }).catch(() => {});
                    }}
                    className={`w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl border px-3 text-xs font-extrabold transition-transform active:scale-[0.98] cursor-pointer ${
                      lessonBookmarks.includes(activeLesson.id)
                        ? "border-[var(--accent)]/40 bg-[var(--accent)]/10 text-[var(--accent)]"
                        : "border-[var(--line-mid)] bg-[var(--paper-2)] text-[var(--ink)]"
                    }`}
                  >
                    <Bookmark
                      className={`h-4 w-4 ${lessonBookmarks.includes(activeLesson.id) ? "fill-current" : ""}`}
                    />
                    {lessonBookmarks.includes(activeLesson.id) ? "Bookmarked (Tap to Remove)" : "Bookmark This Lesson"}
                  </button>
                  <textarea
                    value={noteDraft}
                    onChange={(e) => setNoteDraft(e.target.value)}
                    rows={3}
                    maxLength={500}
                    placeholder="Write a quick note for revision..."
                    className="w-full rounded-xl border border-[var(--line-mid)] bg-[var(--paper)] px-3 py-2.5 text-base text-[var(--ink)] placeholder:text-[var(--ink-3)] focus:border-[var(--accent)] focus:outline-none resize-none"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const trimmed = noteDraft.trim();
                      const nextNotes = { ...lessonNotes };
                      if (trimmed) nextNotes[activeLesson.id] = trimmed;
                      else delete nextNotes[activeLesson.id];
                      setLessonNotes(nextNotes);
                      setNoteOpen(false);
                      try {
                        localStorage.setItem(`roleloop_learn_notes_${userScope}`, JSON.stringify(nextNotes));
                      } catch {
                        // ignore storage errors
                      }
                      void fetch("/api/tools/state", {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({ patch: { lessonNotes: nextNotes } }),
                      }).catch(() => {});
                    }}
                    className="btn btn-primary press min-h-[44px] w-full text-sm font-extrabold"
                  >
                    Save Note
                  </button>
                </div>
              </MobileBottomSheet>
            </div>

            {/* Thumb-zone lesson navigation dock on mobile */}
            <MobileActionDock ariaLabel="Lesson navigation">
              <button
                type="button"
                disabled={!prevLessonItem}
                onClick={() => prevLessonItem && handleSelectLesson(prevLessonItem.mIdx, prevLessonItem.lIdx)}
                aria-label="Previous topic"
                className="btn press min-h-[42px] px-3 text-xs font-extrabold disabled:opacity-40 shrink-0"
              >
                <ChevronLeft className="h-4 w-4" />
                Prev
              </button>
              <button
                type="button"
                onClick={() => setLearnPageMode(learnPageMode === "lesson" ? "quiz" : "lesson")}
                className="btn btn-primary press flex-1 min-h-[42px] text-xs font-extrabold"
              >
                <ClipboardCheck className="h-3.5 w-3.5" />
                {learnPageMode === "lesson" ? "Take Quiz" : "Back to Lesson"}
              </button>
              <button
                type="button"
                disabled={!nextLessonItem}
                onClick={() => nextLessonItem && handleSelectLesson(nextLessonItem.mIdx, nextLessonItem.lIdx)}
                aria-label="Next topic"
                className="btn press min-h-[42px] px-3 text-xs font-extrabold disabled:opacity-40 shrink-0"
              >
                Next
                <ChevronRight className="h-4 w-4" />
              </button>
            </MobileActionDock>
          </div>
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

      {/* Daily 5-Minute Warmup Modal */}
      {warmupOpen && (
        <DailyWarmupModal
          open={warmupOpen}
          onClose={() => setWarmupOpen(false)}
          contextLabel="Visual Learning Hub"
        />
      )}

      {/* Verified Track Micro-Certificate Modal */}
      {certOpen && (
        <TrackCertificateModal
          open={certOpen}
          onClose={() => setCertOpen(false)}
          studentName={studentName}
          trackName={activeMeta.name}
          trackSubtitle={activeMeta.tagline}
          completedLessons={trackCompletedLessons}
          totalLessons={trackTotalLessons}
        />
      )}

      {/* Course Modules Accordion Drawer */}
      {courseDrawerOpen && (
        <CourseDrawer
          open={courseDrawerOpen}
          onClose={() => setCourseDrawerOpen(false)}
          track={activeTrack}
          activeModuleIdx={moduleIdx}
          activeLessonIdx={lessonIdx}
          completedIds={completedIds}
          totalCompletedCount={completedIds.length}
          totalCatalogLessons={TOTAL_VISUAL_LESSONS}
          lockedPro={!fullHubAllowed && trackId !== "sql"}
          onSelectLesson={handleSelectLesson}
        />
      )}

      {/* Interactive Visual Hub Walkthrough */}
      <LobbyWalkthrough
        open={learnTourOpen}
        steps={LEARN_WALKTHROUGH_STEPS}
        dialogLabel="Visual Learning Hub Walkthrough"
        onClose={() => closeLearnTour()}
      />

      {/* Live Browser Execution Drawer */}
      {sandboxOpen && (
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
      )}

      {/* Search All Visual Lessons Modal (Ctrl+K) */}
      {searchOpen && (
        <div
          ref={searchDialogRef}
          tabIndex={-1}
          className="fixed inset-0 z-[115] flex items-start justify-center p-3 sm:p-6 pt-[calc(3rem+env(safe-area-inset-top,0px))] sm:pt-20 pb-[max(0.75rem,env(safe-area-inset-bottom,0px))] overscroll-contain"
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
            <div className="flex items-center gap-2 border-b-2 border-[var(--ink)] bg-[var(--paper-2)] px-3.5 py-2.5 focus-within:ring-2 focus-within:ring-inset focus-within:ring-[var(--focus)]">
              <Search className="h-4 w-4 shrink-0 text-[var(--ink-2)]" />
              <input
                ref={searchInputRef}
                type="search"
                enterKeyHint="search"
                autoComplete="off"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={`Search all ${TOTAL_VISUAL_LESSONS} visual lessons (JOIN, Binary Search, B-Tree, RAG, Redis...)`}
                className="flex-1 min-w-0 bg-transparent text-base sm:text-sm font-bold text-[var(--ink)] placeholder:text-[var(--ink-3)] focus:outline-none"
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
                className="min-h-[40px] min-w-[40px] sm:min-h-0 sm:min-w-0 sm:!h-8 sm:!w-8 !p-0 shrink-0"
              >
                <X className="h-3.5 w-3.5" />
              </Button>
            </div>

            <div className="flex-1 overflow-y-auto overscroll-contain p-3 space-y-1.5">
              {searchResults.length === 0 ? (
                <div className="p-5 flex flex-col items-center gap-2.5 text-center">
                  {!loadingAllTracks && (
                    <HairlineFigure
                      name="loupe"
                      size="sm"
                      label="Interactive magnifying loupe for empty visual lesson search"
                    />
                  )}
                  <p className="text-xs font-bold text-[var(--ink-2)]">
                    {loadingAllTracks
                      ? "Indexing visual lessons..."
                      : `No visual lessons matched "${searchQuery}".`}
                  </p>
                </div>
              ) : (
                searchResults.map((hit) => {
                  const done = completedIds.includes(hit.lessonId);
                  return (
                    <button
                      key={hit.lessonId}
                      type="button"
                      onClick={() => handleJumpToSearchHit(hit)}
                      className="flex w-full items-center justify-between gap-2 rounded-[var(--r-sm)] border-2 border-transparent hover:border-[var(--ink)] bg-[var(--paper)] hover:bg-[var(--yellow)] hover:text-[#111] px-3 py-2 text-left transition-colors"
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
