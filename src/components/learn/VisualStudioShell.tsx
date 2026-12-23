"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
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
import { RoadmapPickerModal } from "./RoadmapPickerModal";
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
import { computeEvidenceSkillMatrix } from "../../domain/skill-matrix";
import { computeWeeklyRoleMilestones } from "../../domain/weekly-milestones";
import {
  LEARN_WALKTHROUGH_STEPS,
  LobbyTourButton,
  LobbyWalkthrough,
  useFirstTimeScreenTour,
} from "../roleloop/LobbyWalkthrough";
import { useScreenReady } from "../roleloop/ScreenLoader";
import { Button, Mark } from "../roleloop/ui";
import { useDialogFocusTrap } from "../roleloop/useDialogFocusTrap";
import { RoleLoopSticker } from "../roleloop/RoleLoopSticker";
import { LangSvgIcon, type LangIconId } from "../roleloop/LanguageIconBar";
import { CourseDrawer } from "./CourseDrawer";
import { CoreCsRapidFireQuiz } from "./CoreCsRapidFireQuiz";
import { DailyWarmupModal } from "./DailyWarmupModal";
import { LiveSandboxDrawer, type SandboxLang } from "./LiveSandboxDrawer";
import { TopicMasteryQuiz } from "./TopicMasteryQuiz";
import {
  TARGET_ROLE_PACKS,
  buildDailyStudyPlan,
  type TargetRolePackId,
} from "../../domain/student-cockpit";
import { TrackCertificateModal } from "./TrackCertificateModal";
import { AlgoCanvasEngine } from "./engines/AlgoCanvasEngine";
import { AppliedTechCanvasEngine } from "./engines/AppliedTechCanvasEngine";
import { SqlCanvasEngine } from "./engines/SqlCanvasEngine";
import { SystemDesignCanvasEngine } from "./engines/SystemDesignCanvasEngine";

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
  const [cloudBugSolvedCount, setCloudBugSolvedCount] = useState(0);
  const [cloudOaPassedCount, setCloudOaPassedCount] = useState(0);
  const [cloudSprintDaysCount, setCloudSprintDaysCount] = useState(0);
  const [learnReady, setLearnReady] = useState(false);
  const [learnPageMode, setLearnPageMode] = useState<"lesson" | "quiz">("lesson");
  const [dailyPlanExpanded, setDailyPlanExpanded] = useState(false);
  const [rolePackId, setRolePackId] = useState<TargetRolePackId>("fullstack_js");
  const [dailyDoneMap, setDailyDoneMap] = useState<Record<string, boolean>>({});
  const [dueReviewCount, setDueReviewCount] = useState(0);

  const todayPlanDateKey = useMemo(() => new Date().toISOString().slice(0, 10), []);
  const dailyPlan = useMemo(
    () =>
      buildDailyStudyPlan({
        packId: rolePackId,
        dueReviewCount,
      }),
    [rolePackId, dueReviewCount]
  );
  const dailyDoneCount = useMemo(
    () => dailyPlan.tasks.filter((t) => Boolean(dailyDoneMap[t.id])).length,
    [dailyPlan.tasks, dailyDoneMap]
  );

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

      const savedPack = localStorage.getItem(`roleloop_role_pack_${uid}`) as TargetRolePackId | null;
      if (savedPack && TARGET_ROLE_PACKS.some((p) => p.id === savedPack)) {
        setRolePackId(savedPack);
      }
      const rawPlanDone = localStorage.getItem(`roleloop_daily_plan_${uid}_${todayPlanDateKey}`);
      if (rawPlanDone) {
        const parsedPlan = JSON.parse(rawPlanDone) as Record<string, boolean>;
        if (parsedPlan && typeof parsedPlan === "object") setDailyDoneMap(parsedPlan);
      }
      const rawQ = localStorage.getItem(`roleloop_wrong_queue_${uid}`);
      if (rawQ) {
        const qArr = JSON.parse(rawQ) as Array<{ resolved?: boolean; nextReviewAt?: string }>;
        if (Array.isArray(qArr)) {
          const now = Date.now();
          setDueReviewCount(
            qArr.filter(
              (item) =>
                !item.resolved &&
                (!item.nextReviewAt || Date.parse(item.nextReviewAt) <= now)
            ).length
          );
        }
      }
    } catch {
      // ignore storage errors
    }
  }, [todayPlanDateKey]);

  const completedIdsRef = useRef<string[]>([]);
  const postedInFlightRef = useRef<Set<string>>(new Set());
  const searchDialogRef = useRef<HTMLDivElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  useDialogFocusTrap(searchOpen, searchDialogRef, searchInputRef, () => setSearchOpen(false));

  useEffect(() => {
    completedIdsRef.current = completedIds;
  }, [completedIds]);

  const activeTrack = loadedTracks[trackId] ?? null;
  const weeklyMilestones = useMemo(
    () =>
      computeWeeklyRoleMilestones({
        masteredLessonsCount: completedIds.length,
        bugDrillsSolvedCount: cloudBugSolvedCount,
        completedSprintDaysCount: cloudSprintDaysCount,
        codingOrQuizCount: cloudOaPassedCount,
      }),
    [completedIds.length, cloudBugSolvedCount, cloudSprintDaysCount, cloudOaPassedCount]
  );

  const skillFocus = useMemo(
    () =>
      computeEvidenceSkillMatrix({
        masteredTopicIds: completedIds,
        oaPassedCount: cloudOaPassedCount,
        independentSolves: 0,
        dailyDeliverablesCount: cloudSprintDaysCount,
        completedSubtasksCount: 0,
        bugDrillsSolvedCount: cloudBugSolvedCount,
        rolesCoveredCount: cloudSprintDaysCount > 0 ? 1 : 0,
        qualifierQualifiedCount: 0,
        interviewAverageScore: 0,
        publishedWorkflowsCount: 0,
        hasQualityGatePass: false,
      }).nextRecommendedSkill,
    [completedIds, cloudOaPassedCount, cloudSprintDaysCount, cloudBugSolvedCount]
  );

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
          setCloudSprintDaysCount(
            Array.isArray(dailyData?.dailyState?.completedTasks)
              ? dailyData!.dailyState!.completedTasks!.length
              : 0
          );
          if (Array.isArray(toolState?.workspace?.bugFixSolvedIds)) {
            setCloudBugSolvedCount(toolState!.workspace!.bugFixSolvedIds!.length);
          }
          if (Array.isArray(toolState?.workspace?.oaResults)) {
            setCloudOaPassedCount(toolState!.workspace!.oaResults!.length);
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
      <div className="space-y-3 min-w-0 pb-6 sm:pb-2">
        {/* Sleek Top Track Icon Bar + Explore Topics */}
        <div
          data-tour="learn-selectors"
          className="rl-sticky-stable sticky top-[calc(var(--header-height)+env(safe-area-inset-top,0px))] z-30 rounded-[var(--r-lg)] border border-[var(--line-mid)] bg-[var(--surface)] px-3 py-2 shadow-[var(--sh-sm)] flex flex-col gap-2"
        >
          <div className="flex items-center justify-between gap-2 min-w-0">
            <div
              role="tablist"
              aria-label="Select tech track"
              className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5 min-w-0 flex-1"
            >
              {[...VISUAL_TRACK_CATALOG]
                .filter((m) => m.id !== "ml" && m.id !== "llm")
                .filter((m) =>
                  !showAllTracks && savedRoadmapProfile && preferredTrackOrder.length > 0
                    ? preferredTrackOrder.includes(m.id) || m.id === trackId
                    : true
                )
                .sort((a, b) => {
                  if (preferredTrackOrder.length === 0) return 0;
                  const ia = preferredTrackOrder.indexOf(a.id);
                  const ib = preferredTrackOrder.indexOf(b.id);
                  if (ia === -1 && ib === -1) return 0;
                  if (ia === -1) return 1;
                  if (ib === -1) return -1;
                  return ia - ib;
                })
                .map((meta) => {
                const isOnPath = preferredTrackOrder.includes(meta.id);
                const Icon = TRACK_ICONS[meta.id];
                const langIconId = TRACK_LANG_ICON_ID[meta.id];
                const badgeColor = TRACK_BADGE_COLORS[meta.id] ?? "bg-[#4F46E5] text-white";
                const isActive = meta.id === trackId;
                const isLocked = !fullHubAllowed && meta.id !== "sql";
                return (
                  <button
                    key={meta.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    aria-label={`${TRACK_SHORT_LABELS[meta.id]} (${meta.lessonCount} lessons)`}
                    onClick={() => handleSelectTrack(meta.id)}
                    className={`inline-flex items-center gap-1.5 min-h-[40px] sm:min-h-0 sm:!h-9 px-2.5 sm:px-3 rounded-[8px] border text-xs whitespace-nowrap transition-colors duration-150 shrink-0 cursor-pointer ${
                      isActive
                        ? "border-[var(--accent)] bg-[var(--accent)]/12 text-[var(--accent)] font-extrabold shadow-xs"
                        : "border-[var(--line-soft)] bg-[var(--surface)] text-[var(--ink-2)] hover:border-[var(--line-mid)] hover:text-[var(--ink)] font-semibold"
                    }`}
                  >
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
                    <span>{TRACK_SHORT_LABELS[meta.id]}</span>
                    {isOnPath && !isActive && (
                      <span
                        title="On your roadmap"
                        className="h-1.5 w-1.5 rounded-full bg-[var(--accent)] shrink-0"
                      />
                    )}
                    {isLocked && <Lock className="h-3 w-3 opacity-60 shrink-0" />}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-1.5 shrink-0 pl-1 border-l border-[var(--line-soft)]">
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
                title="Change learning roadmap or year"
                className="inline-flex items-center gap-1 min-h-[40px] sm:min-h-0 sm:!h-8 px-2.5 rounded-lg border border-[var(--line-mid)] bg-[var(--paper)] text-[11px] font-bold text-[var(--ink)] hover:border-[var(--accent)]/50 hover:text-[var(--accent)] whitespace-nowrap cursor-pointer"
              >
                <span className="max-w-[92px] truncate sm:max-w-none">
                  {savedRoadmapProfile
                    ? getRoadmapTrack(savedRoadmapProfile.roadmapTrackId).label
                    : "Path"}
                </span>
                <ChevronDown className="h-3 w-3 shrink-0 opacity-70" />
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
            </div>
          </div>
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

        {/* Slim Collapsible Today's 45-Min Study Plan + Target Role Pack (Zero Clutter) */}
        <div className="rounded-[var(--r)] border border-[var(--line-mid)] bg-[var(--surface)] px-3 py-2 shadow-[var(--sh-sm)]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2 min-w-0">
              <span className="inline-flex items-center gap-1 rounded-full bg-[#4F46E5]/12 text-[#4F46E5] dark:text-[#A5B4FC] px-2 py-0.5 font-mono text-[10px] font-extrabold uppercase tracking-wider shrink-0">
                Today&apos;s {dailyPlan.totalMinutes}m Plan
              </span>
              <span className="text-xs font-extrabold text-[var(--ink)] truncate">
                {dailyDoneCount}/{dailyPlan.tasks.length} Done
              </span>
              <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 font-mono text-[10px] font-extrabold text-emerald-700 dark:text-emerald-300 tabular-nums shrink-0">
                Week {weeklyMilestones.completedCount}/{weeklyMilestones.totalCount}
              </span>
              <Link
                href={skillFocus.practiceHref}
                className="hidden md:inline-flex items-center gap-1 rounded-full border border-[#4F46E5]/30 bg-[#4F46E5]/8 px-2 py-0.5 text-[10.5px] font-extrabold text-[#4F46E5] dark:text-[#A5B4FC] no-underline hover:bg-[#4F46E5]/15 shrink-0"
              >
                Next Skill: {skillFocus.label} →
              </Link>
              <span className="hidden sm:inline text-[11px] font-semibold text-[var(--ink-2)] truncate">
                · Target: {dailyPlan.pack.shortLabel} ({dailyPlan.pack.dailyFocusLabel})
              </span>
              {dueReviewCount > 0 && (
                <Link
                  href="/challenges?tab=notebook"
                  className="inline-flex items-center gap-1 rounded-full border border-amber-500/40 bg-amber-500/10 px-2 py-0.5 text-[10.5px] font-extrabold text-amber-800 dark:text-amber-300 no-underline hover:bg-amber-500/20"
                >
                  {dueReviewCount} Due Flashcard{dueReviewCount === 1 ? "" : "s"} →
                </Link>
              )}
            </div>
            <button
              type="button"
              onClick={() => setDailyPlanExpanded((v) => !v)}
              aria-expanded={dailyPlanExpanded}
              className="inline-flex items-center gap-1 min-h-[38px] rounded-lg border border-[var(--line-mid)] bg-[var(--paper-2)] hover:border-[#4F46E5]/40 px-2.5 py-1 text-[11px] font-extrabold text-[var(--ink)] cursor-pointer shrink-0 transition-colors"
            >
              <span>{dailyPlanExpanded ? "Hide Plan" : "Open Daily Plan"}</span>
              <ChevronDown
                className={`h-3.5 w-3.5 transition-transform ${dailyPlanExpanded ? "rotate-180" : ""}`}
              />
            </button>
          </div>

          {dailyPlanExpanded && (
            <div className="mt-2.5 pt-2.5 border-t border-[var(--line-soft)] space-y-2.5">
              {/* Honest Auto-Checked Weekly Milestones */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
                {weeklyMilestones.items.map((m) => (
                  <Link
                    key={m.id}
                    href={m.href}
                    className={`rounded-lg border px-2.5 py-1.5 flex items-center justify-between gap-2 text-[11px] font-bold no-underline transition-colors ${
                      m.done
                        ? "border-emerald-500/35 bg-emerald-500/10 text-emerald-800 dark:text-emerald-200"
                        : "border-[var(--line-soft)] bg-[var(--paper)] text-[var(--ink)] hover:border-[#4F46E5]/40"
                    }`}
                  >
                    <span className="inline-flex items-center gap-1.5 min-w-0">
                      <CheckCircle2
                        className={`h-3.5 w-3.5 shrink-0 ${
                          m.done ? "text-emerald-600" : "text-[var(--ink-4)]"
                        }`}
                      />
                      <span className="truncate">{m.label}</span>
                    </span>
                    <span className="font-mono text-[10px] shrink-0 tabular-nums">
                      {m.current}/{m.target}
                    </span>
                  </Link>
                ))}
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] font-extrabold text-[var(--ink-2)] uppercase tracking-wider font-mono">
                  Pick Target Role Pack
                </span>
                <div className="flex flex-nowrap overflow-x-auto no-scrollbar sm:flex-wrap gap-1.5 w-full sm:w-auto">
                  {TARGET_ROLE_PACKS.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => {
                        setRolePackId(p.id);
                        try {
                          localStorage.setItem(`roleloop_role_pack_${userScope}`, p.id);
                        } catch {
                          // ignore
                        }
                      }}
                      className={`shrink-0 whitespace-nowrap min-h-[38px] rounded-lg border px-2.5 py-1 text-[11px] font-bold cursor-pointer transition-colors ${
                        rolePackId === p.id
                          ? "border-[#4F46E5] bg-[#4F46E5] text-white"
                          : "border-[var(--line-mid)] bg-[var(--paper-2)] text-[var(--ink-2)] hover:text-[var(--ink)]"
                      }`}
                    >
                      {p.shortLabel}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
                {dailyPlan.tasks.map((task) => {
                  const checked = Boolean(dailyDoneMap[task.id]);
                  return (
                    <div
                      key={task.id}
                      className={`rounded-xl border p-2.5 flex flex-col justify-between gap-2 transition-colors ${
                        checked
                          ? "border-emerald-500/40 bg-emerald-500/[0.06]"
                          : "border-[var(--line-soft)] bg-[var(--paper-2)]/70"
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          const next = { ...dailyDoneMap, [task.id]: !checked };
                          setDailyDoneMap(next);
                          try {
                            localStorage.setItem(
                              `roleloop_daily_plan_${userScope}_${todayPlanDateKey}`,
                              JSON.stringify(next)
                            );
                          } catch {
                            // ignore
                          }
                        }}
                        className="text-left flex items-start gap-2 cursor-pointer"
                      >
                        <span
                          className={`mt-0.5 inline-flex h-4 w-4 items-center justify-center rounded border shrink-0 ${
                            checked
                              ? "border-emerald-600 bg-emerald-600 text-white"
                              : "border-[var(--ink-3)] bg-[var(--surface)]"
                          }`}
                        >
                          {checked && <Check className="h-3 w-3" />}
                        </span>
                        <span className="min-w-0">
                          <span
                            className={`block text-xs font-extrabold leading-snug ${
                              checked ? "line-through text-[var(--ink-3)]" : "text-[var(--ink)]"
                            }`}
                          >
                            {task.label}
                          </span>
                          <span className="block text-[10.5px] text-[var(--ink-2)] mt-0.5">
                            {task.minutes}m · {task.detail}
                          </span>
                        </span>
                      </button>
                      <Link
                        href={task.href}
                        className="inline-flex items-center gap-1 text-[11px] font-extrabold text-[#4F46E5] dark:text-[#A5B4FC] hover:underline no-underline self-start pl-6"
                      >
                        <span>{task.ctaLabel}</span>
                        <ArrowRight className="h-3 w-3" />
                      </Link>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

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
          <div data-tour="learn-canvas" className="space-y-3">
            {/* Compact inline lesson title + essential controls inside canvas (zero extra header bar clutter) */}
            <div className="flex flex-wrap items-center justify-between gap-2 px-0.5">
              <div className="flex items-center gap-2 min-w-0 flex-1">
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

              <div className="flex items-center gap-1.5 shrink-0">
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
                    className={`inline-flex h-8 w-8 items-center justify-center rounded-lg border transition-colors cursor-pointer ${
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
                      className="absolute right-0 top-10 z-40 w-64 rounded-xl border border-[var(--line-mid)] bg-[var(--surface)] p-3 shadow-xl space-y-2"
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
                          className="inline-flex h-6 w-6 items-center justify-center rounded text-[var(--ink-3)] hover:text-[var(--ink)] cursor-pointer"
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
                        className="w-full rounded-lg border border-[var(--line-soft)] bg-[var(--paper)] px-2.5 py-1.5 text-xs text-[var(--ink)] placeholder:text-[var(--ink-3)] focus:border-[var(--accent)] focus:outline-none resize-none"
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
                        className="btn btn-primary press !h-7 w-full !text-[11px] font-bold"
                      >
                        Save Note
                      </button>
                    </div>
                  )}
                </div>
                <div className="inline-flex items-center rounded-lg border border-[var(--line-mid)] bg-[var(--paper-2)] p-0.5 text-[11px] font-bold">
                  <button
                    type="button"
                    onClick={() => setLearnPageMode("lesson")}
                    className={`min-h-[34px] sm:min-h-[28px] px-2.5 py-0.5 rounded-md transition-colors cursor-pointer ${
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
                    className={`min-h-[34px] sm:min-h-[28px] px-2.5 py-0.5 rounded-md transition-colors cursor-pointer ${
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
                  className="btn press min-h-[34px] sm:min-h-0 sm:!h-8 !px-2.5 text-xs whitespace-nowrap"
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
                  className="min-h-[34px] min-w-[34px] sm:min-h-0 sm:min-w-0 sm:!h-8 !px-2 text-xs"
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
                  className="min-h-[34px] min-w-[34px] sm:min-h-0 sm:min-w-0 sm:!h-8 !px-2 text-xs"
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

                {/* Page-Wise Next Step: Lesson -> Topic Quiz -> Next Topic */}
                <div className="mt-4 rounded-[var(--r-lg)] border border-[var(--line-mid)] bg-[var(--surface)] px-4 py-3 flex flex-wrap items-center justify-between gap-3 shadow-[var(--sh-sm)]">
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
      <DailyWarmupModal
        open={warmupOpen}
        onClose={() => setWarmupOpen(false)}
        contextLabel="Visual Learning Hub"
      />

      {/* Verified Track Micro-Certificate Modal */}
      <TrackCertificateModal
        open={certOpen}
        onClose={() => setCertOpen(false)}
        studentName={studentName}
        trackName={activeMeta.name}
        trackSubtitle={activeMeta.tagline}
        completedLessons={trackCompletedLessons}
        totalLessons={trackTotalLessons}
      />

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
        lockedPro={!fullHubAllowed && trackId !== "sql"}
        onSelectLesson={handleSelectLesson}
      />

      {/* Interactive Visual Hub Walkthrough */}
      <LobbyWalkthrough
        open={learnTourOpen}
        steps={LEARN_WALKTHROUGH_STEPS}
        dialogLabel="Visual Learning Hub Walkthrough"
        onClose={() => closeLearnTour()}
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
            <div className="flex items-center gap-2 border-b-2 border-[var(--ink)] bg-[var(--paper-2)] px-3.5 py-2.5">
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
                  {!loadingAllTracks && <RoleLoopSticker name="no-results" size={56} />}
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
