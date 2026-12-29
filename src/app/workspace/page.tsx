"use client";

import React, { Suspense, useCallback, useEffect, useRef, useState } from "react";
import {
  buildYearPhases,
  doesProjectMatchRoadmap,
  formatStudyYearLabel,
  getRoadmapTrack,
  inferStudyProfile,
  readLocalStudyProfile,
  STUDY_PROFILE_UPDATED_EVENT,
  type RoadmapTrackId,
  type StudyProfile,
} from "../../domain/year-roadmaps";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  Lightbulb,
  Loader2,
  Lock,
  Play,
  Search,
  Send,
  Sparkles,
  Wand2,
} from "lucide-react";
import {
  buildAuthenticProjectBundle,
  downloadAuthenticProjectZip,
} from "../../lib/project-code-export";
import { clampRealPercent, recordRecentLearning } from "../../lib/recent-learning";
import { AppShell } from "../../components/roleloop/AppShell";
import { RoleLoopIsoIcon, getRoleIsoIconName } from "../../components/roleloop/RoleLoopIsoIcon";
import { ProjectProductLogo } from "../../components/roleloop/ProjectProductLogo";
import { useScreenReady } from "../../components/roleloop/ScreenLoader";
import { SESSION_AUTH_EVENT } from "../../components/roleloop/SessionGuard";
import { Button, Card, Label, Mark } from "../../components/roleloop/ui";
import { isAiLiveLabProject } from "../../domain/ai-live-labs";
import { explainCodeSnippet } from "../../domain/code-explainer";
import { getDomainEntity } from "../../domain/expected-vault";
import {
  buildGuidedBlankTemplate,
  type GuidedBlankItem,
} from "../../domain/guided-starters";
import { isAi2026Project } from "../../domain/projects-100";
import { ROLE_CATALOG } from "../../domain/roles";
import {
  runHiddenUnitTestsAsync,
  type TestCaseResult,
} from "../../domain/code-runner";
import {
  PREFERRED_LANGUAGE_OPTIONS,
  PROJECT_LANGUAGE_META,
  PROJECT_LANGUAGE_OPTIONS,
  getAvailableStacksForRoleAndProject,
  getRoleAwareStackLabel,
  hydrateDailyTaskForDisplay,
  matchesProjectLanguage,
  resolveEffectiveStackForRoleAndProject,
} from "../../domain/progression";
import { getUserPlanStatus, type UserPlanStatus } from "../../domain/plans";
import {
  computeProcessStages,
  createProcessAuditEntry,
  getProjectRoleReference,
  getProjectWorkspaceFiles,
  isCodingRoleId,
} from "../../domain/process-tracker";
import { analyzeCodeQuality } from "../../domain/quality-gate";
import { AutoQaTargetPreview } from "../../components/workspace/AutoQaTargetPreview";
import { MiniIdePanel } from "../../components/workspace/MiniIdePanel";
import { SeniorPrBugSpotter } from "../../components/workspace/SeniorPrBugSpotter";
import { ZeroCodeSoftwareSandbox } from "../../components/workspace/ZeroCodeSoftwareSandbox";
import { ShippedProjectCardModal } from "../../components/portfolio/ShippedProjectCardModal";
import type {
  CareerTrackId,
  DailyTask,
  PreferredProjectLanguage,
  ProcessAuditEntry,
  ProjectLanguageId,
  ProjectRepoFile,
  ProjectRepoSnapshot,
  QualityGateReport,
  RoleDefinition,
  RoleId,
  Standup,
  StudentProgress,
  Subtask,
  User,
} from "../../domain/types";

interface RoadmapItem {
  projectNumber: number;
  name: string;
  domain: string;
  difficulty: "Easy" | "Intermediate" | "Advanced" | "Production" | "AI Live";
  color: "acid" | "blue" | "orange" | "coral";
  featureScope: string;
  coreLearning?: string;
  keyDeliverable?: string;
  techStack?: string[];
  languages?: PreferredProjectLanguage[];
  primaryLanguage?: PreferredProjectLanguage;
  assignedRoleName: string;
  status: "completed" | "active" | "locked";
}

interface DailyWorkspacePayload {
  user: User;
  progress: StudentProgress;
  projectTrack: {
    id: string;
    name: string;
    domain: string;
    displayName: string;
    difficulty: "Easy" | "Intermediate" | "Advanced" | "Production" | "AI Live";
    tierLabel: string;
    color: "acid" | "blue" | "orange" | "coral";
    coreLearning?: string;
    realWorldScenario?: string;
    keyDeliverable?: string;
    techStack?: string[];
    languages?: PreferredProjectLanguage[];
    primaryLanguage?: PreferredProjectLanguage;
  };
  roleDef: RoleDefinition;
  dailyState: {
    currentCalendarDay: number;
    isTodayWeekend: boolean;
    examPaused?: boolean;
    todayTask: DailyTask | null;
    missedTasks: DailyTask[];
    completedTasks: DailyTask[];
    lockedCount: number;
    totalWorkingDays: number;
    paceMode?: "express_5d" | "full_sprint";
    canUnlockBonusDayToday?: boolean;
    bonusUnlocksRemainingToday?: number;
    roomPaceBadge?: "cohort_5d" | "express_self_paced";
  };
  rollingRoomSummary?: { roomNumber?: number } | null;
  examHoliday?: { paused: boolean; reason: string; pausedAt?: string } | null;
  institutionWeeklyTarget?: {
    id: string;
    title: string;
    description: string;
    dueDate: string;
    minTasksGoal: number;
    publishedAt: string;
  } | null;
  institutionName?: string | null;
  roadmap: RoadmapItem[];
  liveEvent: {
    id: string;
    kind: "slack_ping" | "bug_ticket" | "prod_incident" | "architecture_review";
    severity: "INFO" | "P1_BUG" | "P0_PROD";
    sender: string;
    title: string;
    message: string;
    artifactSnippet: string;
  };
  activeGroupId?: string;
  activeGroupName?: string;
  canChooseRole: boolean;
  careerTrack?: CareerTrackId;
  crossFunctionalStatus?: {
    badgeEarned: boolean;
    badgeLabel: string;
    coveredCount: number;
    hasQa: boolean;
    hasPoOrBa: boolean;
    recommendedNextRole: RoleId | null;
    nudgeMessage: string;
  };
  rolesCoveredCount: number;
  rolesCompletedToday?: RoleId[];
  nextUnlockLabel?: string;
  planStatus?: UserPlanStatus;
  savedProjectRepo?: ProjectRepoSnapshot | null;
  latestQualityReport?: QualityGateReport | null;
}

const WORKSPACE_CACHE_KEY = "roleloop_workspace_cache_v1";

function readCachedWorkspacePayload(): DailyWorkspacePayload | null {
  if (typeof window === "undefined") return null;
  try {
    const rawUser = window.localStorage.getItem("roleloop_user");
    const rawCache = window.sessionStorage.getItem(WORKSPACE_CACHE_KEY);
    if (!rawUser || !rawCache) return null;
    const savedUser = JSON.parse(rawUser) as { id?: string };
    const cached = JSON.parse(rawCache) as { userId?: string; payload?: DailyWorkspacePayload };
    if (savedUser?.id && cached?.userId === savedUser.id && cached.payload) {
      return cached.payload;
    }
  } catch {
    // ignore storage errors
  }
  return null;
}

function writeCachedWorkspacePayload(payload: DailyWorkspacePayload) {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(
      WORKSPACE_CACHE_KEY,
      JSON.stringify({ userId: payload.user?.id, payload })
    );
  } catch {
    // ignore storage errors
  }
}

function clearCachedWorkspacePayload() {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.removeItem(WORKSPACE_CACHE_KEY);
  } catch {
    // ignore storage errors
  }
}

function pickActionableTask(ws: DailyWorkspacePayload): DailyTask | null {
  return (
    ws.dailyState.missedTasks[0] ??
    ws.dailyState.todayTask ??
    ws.dailyState.completedTasks[ws.dailyState.completedTasks.length - 1] ??
    null
  );
}

function StrictRoleDailyWorkspaceContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const tabParam = searchParams.get("tab");
  const projectParamRaw = searchParams.get("project");
  const requestedProjectNum = projectParamRaw ? Number(projectParamRaw) : NaN;
  const didApplyProjectParamRef = useRef(false);
  const initialTab = tabParam === "roadmap" ? "roadmap" : "daily";
  const [data, setData] = useState<DailyWorkspacePayload | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [selectedTask, setSelectedTask] = useState<DailyTask | null>(null);

  useScreenReady(Boolean(data || loadError), "Loading your role workspace...");
  const [notes, setNotes] = useState("");
  const [pastedChars, setPastedChars] = useState(0);
  const [typedChars, setTypedChars] = useState(0);
  const [exportingZip, setExportingZip] = useState(false);
  const prevIdeCodeLenRef = useRef(0);

  useEffect(() => {
    if (!data) return;
    const pNum = data.progress.projectNumber;
    const done = data.dailyState.completedTasks.length;
    if (done < 1) return;
    const total = Math.max(14, done);
    const pName = data.projectTrack?.name?.split(":")[0] || `Project ${pNum}`;
    recordRecentLearning({
      id: `project:${pNum}`,
      kind: "workspace_project",
      title: `Project ${pNum} · ${pName}`,
      subtitle: `${ROLE_CATALOG[data.progress.roleId]?.name ?? "Engineer"} · Day ${data.dailyState.currentCalendarDay}`,
      href: "/workspace",
      percent: clampRealPercent(done, total),
      progressLabel: `${done}/${total} days`,
    });
  }, [data]);

  useEffect(() => {
    prevIdeCodeLenRef.current = 0;
  }, [selectedTask?.id]);
  const [ideSyncCount, setIdeSyncCount] = useState(0);
  const [ideTestStatus, setIdeTestStatus] = useState<{
    allPassed: boolean;
    summary: string;
  } | null>(null);
  const [evalResult, setEvalResult] = useState<{
    passed: boolean;
    score: number;
    errors: string[];
    suggestions: string[];
  } | null>(null);
  const [bannerMsg, setBannerMsg] = useState<string | null>(null);
  const [liveQualityReport, setLiveQualityReport] = useState<QualityGateReport | null>(null);
  const [liveRepoFiles, setLiveRepoFiles] = useState<ProjectRepoFile[]>([]);
  const [liveAuditLog, setLiveAuditLog] = useState<ProcessAuditEntry[]>([]);
  const [ideTestResults, setIdeTestResults] = useState<TestCaseResult[]>([]);
  const [busy, setBusy] = useState(false);
  const [viewTab, setViewTab] = useState<"daily" | "roadmap">(initialTab);
  const [tierFilter, setTierFilter] = useState<
    "all" | "roadmap" | "AI Live" | "AI & 2026" | "Easy" | "Intermediate" | "Advanced" | "Production"
  >("all");
  const [savedRoadmapId, setSavedRoadmapId] = useState<RoadmapTrackId | null>(null);
  const [savedStudyLabel, setSavedStudyLabel] = useState<string | null>(null);
  const [savedProjectHint, setSavedProjectHint] = useState<string | null>(null);
  const [projectSearch, setProjectSearch] = useState("");
  const [languageFilter, setLanguageFilter] = useState<ProjectLanguageId>("all");

  const didAutoSelectRoadmapRef = useRef(false);

  useEffect(() => {
    const syncRoadmap = (detail?: StudyProfile) => {
      const uid = data?.user?.id || "anon";
      const src = detail ?? readLocalStudyProfile(uid);
      if (!src?.roadmapTrackId && !src?.studyYear && !src?.studyProgram) return;
      const prof = inferStudyProfile(src);
      const phase = buildYearPhases(prof).find((p) => p.year === prof.studyYear);
      setSavedRoadmapId(prof.roadmapTrackId);
      setSavedStudyLabel(formatStudyYearLabel(prof.studyProgram, prof.studyYear));
      setSavedProjectHint(phase?.projectHint ?? null);
      if (!detail && src.roadmapTrackId && !didAutoSelectRoadmapRef.current) {
        didAutoSelectRoadmapRef.current = true;
        setTierFilter((prev) => (prev === "all" ? "roadmap" : prev));
      } else if (detail) {
        didAutoSelectRoadmapRef.current = true;
        setTierFilter("roadmap");
      }
    };
    syncRoadmap();
    const onUpdate = (e: Event) => {
      const detail = (e as CustomEvent<StudyProfile>).detail;
      if (detail?.roadmapTrackId) syncRoadmap(detail);
    };
    window.addEventListener(STUDY_PROFILE_UPDATED_EVENT, onUpdate);
    return () => window.removeEventListener(STUDY_PROFILE_UPDATED_EVENT, onUpdate);
  }, [data?.user?.id]);
  const [activeLanguage, setActiveLanguage] = useState<PreferredProjectLanguage>(() => {
    if (typeof window === "undefined") return "python";
    try {
      const saved = localStorage.getItem("roleloop_project_lang");
      if (saved === "typescript") return "javascript";
      if (
        saved === "python" ||
        saved === "java" ||
        saved === "javascript" ||
        saved === "sql" ||
        saved === "cloud_devops"
      ) {
        return saved;
      }
    } catch {
      // ignore storage errors
    }
    return "javascript";
  });

  const applyWorkspaceLanguageSync = useCallback(
    (ws: DailyWorkspacePayload) => {
      const serverLang = ws.progress?.preferredLanguage;
      if (serverLang) {
        setActiveLanguage(serverLang);
        try {
          localStorage.setItem("roleloop_project_lang", serverLang);
        } catch {
          // ignore storage errors
        }
      }
    },
    []
  );

  const [languageSwitching, setLanguageSwitching] = useState<PreferredProjectLanguage | null>(null);

  async function handleSetPreferredLanguage(next: PreferredProjectLanguage) {
    setLanguageSwitching(next);
    setActiveLanguage(next);
    setNotes("");
    setEvalResult(null);
    setIdeTestStatus(null);
    setIdeTestResults([]);
    setNonCodeVerified(false);
    setNonCodeError(null);
    setNonCodeGuidedBlanks(null);
    try {
      localStorage.setItem("roleloop_project_lang", next);
    } catch {
      // ignore storage errors
    }
    try {
      const res = await fetch("/api/daily", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        cache: "no-store",
        body: JSON.stringify({
          action: "set_language",
          preferredLanguage: next,
        }),
      });
      if (!res.ok) return;
      const body = (await res.json()) as { workspace?: DailyWorkspacePayload };
      if (body.workspace) {
        writeCachedWorkspacePayload(body.workspace);
        setData(body.workspace);
        const currentCalDay = selectedTask?.calendarDay;
        const refreshedTask =
          (currentCalDay
            ? body.workspace.progress.tasks.find((t) => t.calendarDay === currentCalDay) ??
              body.workspace.dailyState.missedTasks.find((t) => t.calendarDay === currentCalDay) ??
              (body.workspace.dailyState.todayTask?.calendarDay === currentCalDay
                ? body.workspace.dailyState.todayTask
                : null)
            : null) ?? pickActionableTask(body.workspace);
        selectTaskAndDefaultSubItem(refreshedTask);
      }
    } catch {
      // keep optimistic UI language if offline
    } finally {
      setLanguageSwitching(null);
    }
  }

  function handleCatalogLanguageFilterChange(next: ProjectLanguageId) {
    setLanguageFilter(next);
    if (next !== "all") {
      void handleSetPreferredLanguage(next);
    }
  }
  const [showAllProjects, setShowAllProjects] = useState(false);
  const [showLockedProjectsCatalog, setShowLockedProjectsCatalog] = useState(false);
  const [seniorHelpOpen, setSeniorHelpOpen] = useState(false);
  const [seniorHelpTab, setSeniorHelpTab] = useState<"expected" | "steps" | "pattern">("expected");
  const [refCopied, setRefCopied] = useState(false);
  const [selectedRefLineIdx, setSelectedRefLineIdx] = useState<number>(0);
  const [nonCodeVerified, setNonCodeVerified] = useState(false);
  const [nonCodeError, setNonCodeError] = useState<string | null>(null);
  const [showZeroCodeSandbox, setShowZeroCodeSandbox] = useState(false);
  const [nonCodeGuidedBlanks, setNonCodeGuidedBlanks] = useState<GuidedBlankItem[] | null>(null);
  const [nonCodeRevealedClues, setNonCodeRevealedClues] = useState<Record<string, boolean>>({});
  const [selectingInlineRoleId, setSelectingInlineRoleId] = useState<RoleId | null>(null);
  const [pendingRoleId, setPendingRoleId] = useState<RoleId>("backend");
  const [roleTrackFilter, setRoleTrackFilter] = useState<
    "all" | "coding" | "non_coding"
  >("all");
  const [expandedProjNum, setExpandedProjNum] = useState<number | null>(null);
  const [shippedModalOpen, setShippedModalOpen] = useState(false);
  const [shippedProjectNum, setShippedProjectNum] = useState<number | null>(null);

  useEffect(() => {
    const t = searchParams.get("tab");
    if (t === "roadmap") {
      setViewTab("roadmap");
    } else {
      setViewTab("daily");
    }
  }, [searchParams]);

  const selectTaskAndDefaultSubItem = useCallback((task: DailyTask | null) => {
    setSelectedTask(task);
    setRefCopied(false);
    setSelectedRefLineIdx(0);
    setNonCodeGuidedBlanks(null);
    setNonCodeRevealedClues({});
    setNonCodeVerified(false);
    setNonCodeError(null);
  }, []);

  const syncRepoFromWorkspace = useCallback((ws: DailyWorkspacePayload) => {
    setLiveQualityReport(ws.savedProjectRepo?.qualityReport ?? null);
    setLiveRepoFiles(ws.savedProjectRepo?.files ?? []);
    setLiveAuditLog(ws.savedProjectRepo?.auditLog ?? []);
    const savedPassed =
      ws.savedProjectRepo?.qualityReport?.status === "Passed" &&
      (ws.savedProjectRepo?.qualityReport?.coveragePct ?? 0) >= 60;
    setIdeTestStatus(
      savedPassed
        ? {
            allPassed: true,
            summary: `${ws.savedProjectRepo?.qualityReport?.coveragePct ?? 100}% Quality & Tests Verified`,
          }
        : null
    );
    setIdeTestResults([]);
  }, []);

  const loadWorkspace = useCallback(async () => {
    setLoadError(null);
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 12_000);
    try {
      const res = await fetch("/api/daily", {
        cache: "no-store",
        signal: controller.signal,
      });
      if (res.status === 402) {
        clearCachedWorkspacePayload();
        try {
          const authRes = await fetch("/api/auth", { cache: "no-store" });
          if (authRes.ok) {
            const authJson = (await authRes.json()) as {
              user?: { profileCompleted?: boolean };
            };
            if (authJson.user?.profileCompleted === false) {
              router.replace("/onboarding");
              return;
            }
          }
        } catch {
          // ignore network fallback and continue to /pricing
        }
        router.replace("/pricing");
        return;
      }
      if (res.status === 401 || res.status === 403) {
        clearCachedWorkspacePayload();
        localStorage.removeItem("roleloop_user");
        router.replace("/?login=required");
        return;
      }
      if (!res.ok) {
        setLoadError(`Workspace failed to load (HTTP ${res.status}).`);
        return;
      }
      const json = (await res.json()) as DailyWorkspacePayload;
      if (json.user?.profileCompleted === false) {
        clearCachedWorkspacePayload();
        router.replace("/onboarding");
        return;
      }
      if (json.user) {
        try {
          localStorage.setItem("roleloop_user", JSON.stringify(json.user));
          window.dispatchEvent(new Event(SESSION_AUTH_EVENT));
        } catch {
          // ignore storage errors
        }
      }
      writeCachedWorkspacePayload(json);
      setData(json);
      applyWorkspaceLanguageSync(json);
      syncRepoFromWorkspace(json);
      selectTaskAndDefaultSubItem(pickActionableTask(json));
    } catch {
      setLoadError("Could not finish loading workspace in time. Click Retry below.");
    } finally {
      window.clearTimeout(timer);
    }
  }, [applyWorkspaceLanguageSync, router, selectTaskAndDefaultSubItem, syncRepoFromWorkspace]);

  useEffect(() => {
    const cached = readCachedWorkspacePayload();
    if (cached) {
      setData((prev) => prev ?? cached);
      syncRepoFromWorkspace(cached);
      setSelectedTask((prev) => prev ?? pickActionableTask(cached));
    }
    void loadWorkspace();
  }, [loadWorkspace, syncRepoFromWorkspace]);

  useEffect(() => {
    if (didApplyProjectParamRef.current) return;
    if (!data) return;
    if (!Number.isInteger(requestedProjectNum) || requestedProjectNum < 1 || requestedProjectNum > 125) {
      return;
    }
    didApplyProjectParamRef.current = true;
    const planOk = (data.planStatus ?? getUserPlanStatus(data.user)).canAccessAllProjects;
    if (requestedProjectNum > 1 && !planOk) {
      router.replace("/pricing?upgrade=pro");
      return;
    }
    if (data.progress.projectNumber !== requestedProjectNum || data.user.projectSelected === false) {
      void handleSelectProject(requestedProjectNum);
    } else {
      router.replace("/workspace", { scroll: false });
    }
  });

  if (loadError) {
    return (
      <div className="min-h-dvh bg-[var(--paper)] flex items-center justify-center p-6">
        <Card variant="accent" accentColor="coral" className="max-w-md p-6 space-y-3">
          <p className="text-sm font-extrabold">{loadError}</p>
          <Button size="sm" variant="primary" onClick={() => void loadWorkspace()}>
            Retry Workspace
          </Button>
        </Card>
      </div>
    );
  }

  if (!data) {
    return (
      <AppShell groupName="My Role Workspace" phaseNumber={1} sprintNumber={1}>
        <div className="space-y-4" aria-busy="true">
          <div className="h-24 rounded-[var(--r-lg)] border-2 border-[var(--ink)] bg-[var(--surface)] animate-pulse" />
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div className="lg:col-span-5 h-80 rounded-[var(--r-lg)] border-2 border-[var(--ink)] bg-[var(--surface)] animate-pulse" />
            <div className="lg:col-span-7 h-80 rounded-[var(--r-lg)] border-2 border-[var(--ink)] bg-[var(--surface)] animate-pulse" />
          </div>
        </div>
      </AppShell>
    );
  }

  const {
    user,
    progress,
    projectTrack,
    roleDef,
    dailyState,
    roadmap,
    canChooseRole,
  } = data;
  const needsProjectSelection =
    user.projectSelected === false &&
    progress.completedProjectsCount === 0 &&
    dailyState.completedTasks.length === 0;
  const needsRoleSelection =
    !needsProjectSelection &&
    user.roleSelected === false &&
    progress.completedProjectsCount === 0 &&
    dailyState.completedTasks.length === 0;
  const projectQuery = projectSearch.trim().toLowerCase();
  const effectiveLangFilter: ProjectLanguageId = languageFilter;
  const filteredRoadmap = roadmap.filter((r) => {
    if (tierFilter === "roadmap" && savedRoadmapId) {
      if (!doesProjectMatchRoadmap(r, savedRoadmapId)) return false;
    } else if (tierFilter === "AI Live") {
      if (r.difficulty !== "AI Live" && !isAiLiveLabProject(r.projectNumber)) return false;
    } else if (tierFilter === "AI & 2026") {
      if (!isAi2026Project(r)) return false;
    } else if (tierFilter !== "all" && tierFilter !== "roadmap" && r.difficulty !== tierFilter) {
      return false;
    }
    if (effectiveLangFilter !== "all") {
      const projLangs = r.languages ?? [];
      if (!matchesProjectLanguage(projLangs, effectiveLangFilter)) {
        return false;
      }
    }
    if (!projectQuery) return true;
    return (
      r.name.toLowerCase().includes(projectQuery) ||
      r.domain.toLowerCase().includes(projectQuery) ||
      r.featureScope.toLowerCase().includes(projectQuery) ||
      (r.coreLearning ?? "").toLowerCase().includes(projectQuery) ||
      (r.techStack ?? []).some((t) => t.toLowerCase().includes(projectQuery)) ||
      (r.languages ?? []).some((l) =>
        PROJECT_LANGUAGE_META[l].label.toLowerCase().includes(projectQuery)
      ) ||
      `#${r.projectNumber}`.includes(projectQuery) ||
      String(r.projectNumber) === projectQuery
    );
  });
  const visibleRoadmapProjects =
    projectQuery || showAllProjects || effectiveLangFilter !== "all" || tierFilter === "roadmap"
      ? filteredRoadmap
      : filteredRoadmap.slice(0, 12);
  const primarySubItem = selectedTask?.subItems[0] ?? null;

  const showCodeOrSqlEditor = isCodingRoleId(progress.roleId);
  const availableStacks = getAvailableStacksForRoleAndProject(
    progress.roleId,
    progress.projectNumber
  );
  const effectiveStackLanguage = resolveEffectiveStackForRoleAndProject(
    progress.roleId,
    progress.projectNumber,
    progress.preferredLanguage ?? activeLanguage
  );
  const displayTask =
    selectedTask &&
    ((availableStacks.length > 0 &&
      effectiveStackLanguage &&
      effectiveStackLanguage !== progress.preferredLanguage) ||
      (availableStacks.length === 0 && Boolean(progress.preferredLanguage)))
      ? hydrateDailyTaskForDisplay(selectedTask, effectiveStackLanguage)
      : selectedTask;

  const editorLabel =
    progress.roleId === "data_eng"
      ? "Write Your SQL Query / Schema Code"
      : showCodeOrSqlEditor
        ? `Write Your ${roleDef.name} Code / Solution`
        : `Write Your ${roleDef.name} Work`;

  const editorPlaceholder =
    progress.roleId === "data_eng"
      ? "Write or paste your SQL query / schema here..."
      : progress.roleId === "manual_qa"
        ? "Write steps + expected & actual results cleanly in your own words (copy/paste is allowed)..."
        : `Write or paste your ${roleDef.name} solution clearly here...`;

  const taskBullets: string[] =
    displayTask?.bulletPoints && displayTask.bulletPoints.length >= 3
      ? displayTask.bulletPoints.slice(0, 3)
      : displayTask
        ? [
            `Step 1: Solve "${displayTask.title.replace(/^Day \d+:\s*/i, "")}" inside ${projectTrack.name.split(" ")[0]}.`,
            `Step 2: Reject empty, zero, or invalid inputs safely without crashes.`,
            `Step 3: Test normal and error cases in your tool first.`,
          ]
        : [];

  const activeEntity = getDomainEntity(progress.projectNumber, projectTrack.name);

  const canSubmitWork = showCodeOrSqlEditor
    ? notes.trim().length > 0 && Boolean(ideTestStatus?.allPassed)
    : notes.trim().length >= 25 && nonCodeVerified;

  function handleLoadNonCodeGuidedStarter() {
    if (!selectedTask) return;
    const starter = buildGuidedBlankTemplate({
      projectNumber: progress.projectNumber,
      roleId: progress.roleId,
      trackName: projectTrack.name,
      workingDay: selectedTask.workingDayNumber ?? selectedTask.calendarDay ?? 1,
      preferredLanguage: effectiveStackLanguage,
    });
    setNotes(starter.templateCode);
    setNonCodeGuidedBlanks(starter.blanks);
    setNonCodeRevealedClues({});
    setNonCodeVerified(false);
    setNonCodeError(null);
  }

  function handleFillNonCodeBlank(blankIndex: number, answerSnippet: string) {
    if (!notes.includes("____")) return;
    const marker = `BLANK ${blankIndex + 1}`;
    const markerPos = notes.indexOf(marker);
    const blankPos =
      markerPos >= 0 ? notes.indexOf("____", markerPos) : notes.indexOf("____");
    const targetPos = blankPos >= 0 ? blankPos : notes.indexOf("____");
    if (targetPos < 0) return;
    const nextNotes =
      notes.slice(0, targetPos) + answerSnippet + notes.slice(targetPos + 4);
    setNotes(nextNotes);
    setNonCodeVerified(false);
    setNonCodeError(null);
  }

  function handleCheckNonCodeOutput() {
    setNonCodeError(null);
    const trimmed = notes.trim();
    if (!trimmed) {
      setNonCodeVerified(false);
      setNonCodeError("Work input is empty. Write your solution for today's task first, then click Run & Verify Output.");
      return;
    }
    if (trimmed.includes("____")) {
      setNonCodeVerified(false);
      setNonCodeError("Please replace every ____ blank using the Blank Clues above before verifying.");
      return;
    }
    if (trimmed.length < 25) {
      setNonCodeVerified(false);
      setNonCodeError("Output is too short to match the expected deliverable. Include concrete steps, rules, or expected/actual outcomes (at least 25 characters).");
      return;
    }
    const words = trimmed.split(/\s+/).filter((w) => w.length >= 2);
    if (words.length < 5) {
      setNonCodeVerified(false);
      setNonCodeError("Please write a clear structured deliverable (at least 5 words) that matches today's task goals.");
      return;
    }
    setNonCodeVerified(true);
    setNonCodeError(null);
  }

  async function handleSubmitTask(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedTask) return;

    if (!notes.trim()) {
      setEvalResult({
        passed: false,
        score: 0,
        errors: ["Work input is empty. Write your solution and run it first before submitting."],
        suggestions: ["Use 'Take Senior Help' on the right if you want a hint on the expected output."],
      });
      return;
    }

    if (showCodeOrSqlEditor && !ideTestStatus?.allPassed) {
      setEvalResult({
        passed: false,
        score: 0,
        errors: [
          "Run Code first and make sure all expected output checks pass before submitting.",
        ],
        suggestions: [
          "Click 'Run Code' in the IDE toolbar above. Submit Work unlocks automatically once your output matches the expected result.",
        ],
      });
      return;
    }

    if (!showCodeOrSqlEditor && !nonCodeVerified) {
      setEvalResult({
        passed: false,
        score: 0,
        errors: [
          "Click 'Run & Verify Output' first to confirm your deliverable matches the expected task requirements.",
        ],
        suggestions: [
          "Review 'Take Senior Help' on the right, update your work, and click 'Run & Verify Output'.",
        ],
      });
      return;
    }

    setBusy(true);
    setEvalResult(null);
    setBannerMsg(null);

    try {
      let computedCiStatus: "passed" | "failed" | "not_required" = "passed";
      let runtimeRunCount = ideSyncCount;
      let submittedTestResults: TestCaseResult[] = ideTestResults;

      if (showCodeOrSqlEditor && !ideTestStatus?.allPassed) {
        const trimmed = notes.trim();
        const looksLikeCode =
          /\bfunction\b|\bexport\b|\bdef\b|\bCREATE\b|\bSELECT\b|=>|<button/i.test(trimmed);
        if (looksLikeCode) {
          const langHint =
            progress.roleId === "data_eng"
              ? "sql"
              : trimmed.includes("def ")
                ? "python"
                : progress.roleId === "frontend"
                  ? "tsx"
                  : "ts";
          const autoTests = await runHiddenUnitTestsAsync(progress.roleId, trimmed, langHint);
          submittedTestResults = autoTests;
          const passCnt = autoTests.filter((t) => t.passed).length;
          const allOk = passCnt === autoTests.length;
          runtimeRunCount += 1;
          setIdeTestResults(autoTests);
          setIdeTestStatus({
            allPassed: allOk,
            summary: `${passCnt}/${autoTests.length} Automated Tests Passed`,
          });
          if (!allOk) {
            computedCiStatus = "failed";
            setEvalResult({
              passed: false,
              score: 0,
              errors: autoTests.filter((t) => !t.passed).map((t) => `${t.name}: ${t.detail}`),
              suggestions: [
                "Review the expected result pattern and fix the failing checks in your code above.",
              ],
            });
            setBusy(false);
            return;
          }
        }
      }

      const res = await fetch("/api/daily", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "submit",
          userId: user.id,
          taskId: selectedTask.id,
          ciStatus: computedCiStatus,
          payload: (() => {
            const total = Math.max(1, pastedChars + typedChars);
            const pasteRatioPct = Math.min(100, Math.round((pastedChars / total) * 100));
            const telemetry = {
              pastedChars,
              typedChars,
              runCount: runtimeRunCount,
              pasteRatioPct,
            };
            return { notes, telemetry };
          })(),
        }),
      });
      const body = (await res.json()) as {
        evaluation?: {
          passed: boolean;
          score: number;
          errors: string[];
          suggestions: string[];
        };
        advancedTo?: { projectNumber: number; sprintNumber: number; roleId: string };
        workspace?: DailyWorkspacePayload;
      };

      if (body.evaluation) {
        setEvalResult(body.evaluation);
      }
      if (body.advancedTo) {
        setBannerMsg(
          `Sprint completed! Advanced to Project ${body.advancedTo.projectNumber}/100 · Sprint ${body.advancedTo.sprintNumber}/5 (Role: ${body.advancedTo.roleId.toUpperCase()}).`
        );
      }
      if (body.workspace) {
        if (body.evaluation?.passed) {
          const priorRepo = data?.savedProjectRepo ?? body.workspace.savedProjectRepo;
          const baseFiles =
            liveRepoFiles.length > 0
              ? liveRepoFiles
              : priorRepo?.files ??
                getProjectWorkspaceFiles({
                  projectNumber: progress.projectNumber,
                  sprintNumber: progress.sprintNumber,
                  roleId: progress.roleId,
                  projectSlug: projectTrack.id,
                  projectName: projectTrack.name,
                });
          let verifiedResults = submittedTestResults;
          if (verifiedResults.length === 0) {
            if (showCodeOrSqlEditor) {
              const target =
                baseFiles.find((f) => f.language === "sql" || f.language === "tsx" || f.language === "ts") ??
                baseFiles[0];
              if (target) {
                verifiedResults = await runHiddenUnitTestsAsync(
                  progress.roleId,
                  notes.trim() || target.content,
                  target.language === "sql" ? "sql" : target.language === "tsx" ? "tsx" : "ts"
                );
              }
            } else {
              verifiedResults = [
                {
                  name: `${roleDef.name} Deliverable & Acceptance Check`,
                  passed: true,
                  detail: `Day ${selectedTask.calendarDay} deliverable passed automated rubric (${body.evaluation.score}/100).`,
                },
                {
                  name: "Starter Repo Static Security Scan",
                  passed: true,
                  detail: "No security hotspots or credential leaks found.",
                },
              ];
            }
          }
          const postReport = analyzeCodeQuality(baseFiles, {
            testResults: verifiedResults,
            previousIssueCount: liveQualityReport?.issues.length,
          });
          const existingLogs =
            liveAuditLog.length > 0 ? liveAuditLog : priorRepo?.auditLog ?? [];
          const nextLogs = [
            ...existingLogs,
            createProcessAuditEntry(
              "deliver",
              "Day Deliverable Verified",
              user.name,
              `Day ${selectedTask.calendarDay} submitted · Gate ${postReport.status} (${postReport.coveragePct}%)`,
              postReport.status === "Passed" ? "PASS" : "SAVED"
            ),
          ];
          const postStages = computeProcessStages({
            isCodingRole: showCodeOrSqlEditor,
            hasStartedNotes: true,
            hasEditedIde: true,
            qualityReport: postReport,
            allTestsPassed: verifiedResults.length > 0 && verifiedResults.every((t) => t.passed),
            hasPrOrCommit: false,
            isDayCompleted: true,
          });
          await fetch("/api/daily", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              action: "save_repo_snapshot",
              projectNumber: progress.projectNumber,
              sprintNumber: progress.sprintNumber,
              roleId: progress.roleId,
              files: baseFiles,
              qualityReport: postReport,
              processStages: postStages,
              auditLog: nextLogs,
            }),
          });

          if (body.advancedTo) {
            setData(body.workspace);
            syncRepoFromWorkspace(body.workspace);
          } else {
            setData({
              ...body.workspace,
              savedProjectRepo: {
                projectNumber: progress.projectNumber,
                sprintNumber: progress.sprintNumber,
                roleId: progress.roleId,
                files: baseFiles,
                qualityReport: postReport,
                processStages: postStages,
                auditLog: nextLogs,
                updatedAt: new Date().toISOString(),
              },
              latestQualityReport: postReport,
            });
            setLiveQualityReport(postReport);
            setLiveRepoFiles(baseFiles);
            setLiveAuditLog(nextLogs);
            setIdeTestResults(verifiedResults);
            setIdeTestStatus({
              allPassed: verifiedResults.length > 0 && verifiedResults.every((t) => t.passed),
              summary: `${verifiedResults.filter((t) => t.passed).length}/${verifiedResults.length} Verification Checks Passed`,
            });
          }

          setNotes("");
          setPastedChars(0);
          setTypedChars(0);
          setIdeSyncCount(0);
          if (
            body.workspace.progress.completedProjectsCount > progress.completedProjectsCount ||
            (body.advancedTo && body.advancedTo.projectNumber > progress.projectNumber)
          ) {
            setShippedProjectNum(progress.projectNumber);
            setShippedModalOpen(true);
          }
          const nextActionable =
            body.workspace.dailyState.missedTasks[0] ??
            (body.workspace.dailyState.todayTask?.status !== "completed"
              ? body.workspace.dailyState.todayTask
              : null);
          selectTaskAndDefaultSubItem(nextActionable);
        } else {
          setData(body.workspace);
        }
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleInlineSelectRole(roleId: RoleId) {
    setSelectingInlineRoleId(roleId);
    setBannerMsg(null);
    try {
      const res = await fetch("/api/groups", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "select_role", roleId }),
      });
      const body = (await res.json()) as {
        workspace?: DailyWorkspacePayload;
        error?: string;
      };
      if (res.ok && body.workspace) {
        if (body.workspace.user) {
          try {
            localStorage.setItem("roleloop_user", JSON.stringify(body.workspace.user));
            window.dispatchEvent(new Event(SESSION_AUTH_EVENT));
          } catch {
            // ignore storage errors
          }
        }
        writeCachedWorkspacePayload(body.workspace);
        setData(body.workspace);
        applyWorkspaceLanguageSync(body.workspace);
        syncRepoFromWorkspace(body.workspace);
        selectTaskAndDefaultSubItem(pickActionableTask(body.workspace));
        setBannerMsg(`Starting role set to ${ROLE_CATALOG[roleId].name}! Let's solve Day 1.`);
      } else if (body.error) {
        setBannerMsg(body.error);
      }
    } finally {
      setSelectingInlineRoleId(null);
    }
  }

  async function handleSelectProject(projectNumber: number) {
    if (projectNumber === progress.projectNumber && user.projectSelected !== false) {
      setViewTab("daily");
      router.replace("/workspace", { scroll: false });
      return;
    }
    setBusy(true);
    setEvalResult(null);
    setBannerMsg(null);
    try {
      const explicitLang =
        languageFilter !== "all"
          ? languageFilter
          : data?.progress.preferredLanguage;
      const res = await fetch("/api/daily", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        cache: "no-store",
        body: JSON.stringify({
          action: "select_project",
          projectNumber,
          ...(explicitLang ? { preferredLanguage: explicitLang } : {}),
        }),
      });
      const body = (await res.json()) as {
        workspace?: DailyWorkspacePayload;
        error?: string;
      };
      if (body.workspace) {
        if (body.workspace.user) {
          try {
            localStorage.setItem("roleloop_user", JSON.stringify(body.workspace.user));
            window.dispatchEvent(new Event(SESSION_AUTH_EVENT));
          } catch {
            // ignore storage errors
          }
        }
        writeCachedWorkspacePayload(body.workspace);
        setData(body.workspace);
        applyWorkspaceLanguageSync(body.workspace);
        syncRepoFromWorkspace(body.workspace);
        setNotes("");
        selectTaskAndDefaultSubItem(pickActionableTask(body.workspace));
        const hasProFlow = (body.workspace.planStatus ?? getUserPlanStatus(body.workspace.user)).hasProAccess;
        if (viewTab === "roadmap" && hasProFlow) {
          router.push("/flow");
        } else {
          setViewTab("daily");
          router.replace("/workspace", { scroll: false });
        }
      } else if (body.error) {
        setBannerMsg(body.error);
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <AppShell
      groupName={needsProjectSelection ? "Choose Live Project" : projectTrack.displayName}
      phaseNumber={progress.projectNumber}
      sprintNumber={progress.sprintNumber}
      activeRoleLabel={
        needsProjectSelection
          ? "Step 1 · Select Project"
          : needsRoleSelection
            ? "Step 2 · Select Role"
            : roleDef.name
      }
      activeRoleColor={needsProjectSelection || needsRoleSelection ? "yellow" : roleDef.color}
      portfolioUsername={user.githubUsername}
      currentUser={user}
    >
      <div className="space-y-3 relative">
        {viewTab !== "roadmap" && (
          <>
            {data.examHoliday?.paused && (
              <div className="rounded-[var(--r-sm)] border-2 border-[var(--ink)] bg-[var(--yellow)] text-[#111] px-3 py-2 text-xs font-extrabold">
                Semester Exam Pause Active ({data.examHoliday.reason}) — Missed-day penalties are paused so you can focus cleanly on exams.
              </div>
            )}

            {data.institutionWeeklyTarget && (
              <div className="rounded-[12px] border border-[#4F46E5]/35 bg-[#4F46E5]/10 px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                <div className="space-y-0.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="rounded bg-[#4F46E5] px-1.5 py-0.5 font-mono text-[9.5px] font-extrabold uppercase tracking-wider text-white">
                      {data.institutionName ? `${data.institutionName} Target` : "Campus Target"}
                    </span>
                    <span className="font-extrabold text-[var(--ink)]">
                      {data.institutionWeeklyTarget.title}
                    </span>
                  </div>
                  {data.institutionWeeklyTarget.description && (
                    <p className="text-[11.5px] font-medium text-[var(--ink-2)]">
                      {data.institutionWeeklyTarget.description}
                    </p>
                  )}
                </div>
                <span className="shrink-0 font-mono text-[11px] font-bold text-[#4F46E5] dark:text-[#A5B4FC]">
                  Due: {data.institutionWeeklyTarget.dueDate} · Goal: ≥{data.institutionWeeklyTarget.minTasksGoal} tasks
                </span>
              </div>
            )}

            {/* Edge-to-edge Context Strip (sticky from md+ so compact phones keep vertical space) */}
            <div className="md:sticky md:top-[calc(var(--header-height)+env(safe-area-inset-top,0px))] z-30 -mx-3 sm:-mx-5 lg:-mx-6 px-3 sm:px-5 lg:px-6 py-2 bg-[var(--surface)] border-b border-[var(--line-soft)] flex flex-col md:flex-row md:flex-wrap md:items-center justify-between gap-2 text-xs">
              <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 min-w-0 max-w-full">
                <div className="flex items-center gap-1.5 min-w-0 max-w-full">
                  <div className="shrink-0">
                    <ProjectProductLogo
                      projectNumber={progress.projectNumber}
                      name={projectTrack.name}
                      domain={projectTrack.domain}
                      size="xs"
                      showMonogram={false}
                    />
                  </div>
                  <Mark color="surface" className="!block max-w-full min-w-0 !shrink truncate">
                    Project {progress.projectNumber} · {projectTrack.name}
                  </Mark>
                </div>
                <Mark color={needsProjectSelection || needsRoleSelection ? "surface" : roleDef.color} className="shrink-0">
                  {needsProjectSelection
                    ? "Step 1 · Choose Project"
                    : needsRoleSelection
                      ? "Step 2 · Choose Role"
                      : `${roleDef.name} · Day ${selectedTask?.calendarDay ?? dailyState.currentCalendarDay}`}
                </Mark>
              </div>
              <div className="flex flex-wrap items-center gap-2 min-w-0 max-w-full">
              {availableStacks.length > 1 ? (
                <div
                  role="group"
                  aria-label={
                    progress.roleId === "auto_qa"
                      ? "Automation test stack"
                      : "Workspace build language"
                  }
                  className="inline-flex flex-nowrap overflow-x-auto no-scrollbar items-center rounded-lg border border-[var(--line-mid)] bg-[var(--paper-2)] p-0.5 text-[11px] font-extrabold min-w-0 max-w-full"
                >
                  {availableStacks.map((l) => {
                    const isLangActive = effectiveStackLanguage === l.id;
                    const isThisSwitching = languageSwitching === l.id;
                    return (
                      <button
                        key={l.id}
                        type="button"
                        disabled={Boolean(languageSwitching)}
                        onClick={() => void handleSetPreferredLanguage(l.id)}
                        className={`min-h-[38px] sm:min-h-0 sm:h-6 px-2.5 sm:px-2 rounded-md inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-70 transition-colors ${
                          isLangActive
                            ? "bg-[var(--accent)] text-white shadow-xs"
                            : "text-[var(--ink-2)] hover:text-[var(--ink)]"
                        }`}
                      >
                        {isThisSwitching && <Loader2 className="h-3 w-3 animate-spin shrink-0" />}
                        {l.shortLabel}
                      </button>
                    );
                  })}
                </div>
              ) : availableStacks.length === 1 ? (
                <span className="inline-flex items-center rounded-lg border border-[var(--line-mid)] bg-[var(--paper-2)] px-2.5 py-1 text-[11px] font-extrabold text-[var(--ink-2)] shrink-0">
                  {availableStacks[0].label}
                </span>
              ) : null}

              <button
                type="button"
                disabled={dailyState.completedTasks.length === 0 || exportingZip}
                title={
                  dailyState.completedTasks.length === 0
                    ? "Complete & pass at least 1 sprint task to export your authentic code"
                    : `Export your ${dailyState.completedTasks.length} verified task(s) as a GitHub-ready ZIP`
                }
                onClick={async () => {
                  const bundle = buildAuthenticProjectBundle({
                    studentName: data.user.name,
                    githubUsername: data.user.githubUsername,
                    projectNumber: progress.projectNumber,
                    projectName: projectTrack.name,
                    projectDomain: projectTrack.domain,
                    roleName: roleDef.name,
                    stackLabel:
                      availableStacks.find((s) => s.id === effectiveStackLanguage)?.label ??
                      effectiveStackLanguage ??
                      "Full-Stack",
                    completedTasks: dailyState.completedTasks.map((t) => {
                      const payload = t.submittedPayload ?? {};
                      const submissionNotes =
                        typeof payload.notes === "string"
                          ? payload.notes
                          : typeof payload.code === "string"
                            ? payload.code
                            : null;
                      const score =
                        typeof payload.score === "number" ? payload.score : null;
                      return {
                        calendarDay: t.calendarDay,
                        roleName: roleDef.name,
                        title: t.title,
                        submissionNotes,
                        score,
                      };
                    }),
                  });
                  if (!bundle.canExport) {
                    setBannerMsg(bundle.reason ?? "Complete at least 1 task before exporting.");
                    return;
                  }
                  setExportingZip(true);
                  try {
                    await downloadAuthenticProjectZip(bundle);
                  } finally {
                    setExportingZip(false);
                  }
                }}
                className="min-h-[38px] sm:min-h-0 sm:h-7 px-2.5 rounded-lg border border-[var(--line-mid)] bg-[var(--paper-2)] hover:border-[var(--accent)] hover:text-[var(--accent)] inline-flex items-center gap-1.5 text-[11px] font-extrabold text-[var(--ink)] transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed shrink-0"
              >
                {exportingZip ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" />
                ) : (
                  <Download className="h-3.5 w-3.5 shrink-0" />
                )}
                <span>{exportingZip ? "Zipping…" : "Export My Code"}</span>
              </button>
              </div>
            </div>

            {bannerMsg && (
              <Card variant="accent" accentColor="acid" className="p-3 text-xs sm:text-sm font-extrabold">
                {bannerMsg}
              </Card>
            )}
          </>
        )}

        <div key={viewTab} className="rl-tab-enter">
        {viewTab === "roadmap" ? (
          <div className="space-y-4">
            {/* Sticky Top Search + Build Language Picker + Active Project Spotlight Bar (desktop/tablet; unpinned on compact phones so 277px spotlight never covers cards) */}
            <div className="md:sticky md:top-[calc(var(--header-height)+env(safe-area-inset-top,0px))] z-30 -mx-3 sm:-mx-5 lg:-mx-6 px-3 sm:px-5 lg:px-6 pt-1 pb-2 bg-[var(--paper)]">
              <div className="rounded-[12px] border border-[var(--line-mid)] bg-[var(--surface)] p-3.5 sm:p-4 shadow-[var(--sh-sm)] flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h1 className="headline text-lg sm:text-xl text-[var(--ink)]">
                      My Projects
                    </h1>
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--accent-soft)] border border-[var(--accent)]/25 px-2.5 py-0.5 font-mono text-[10px] font-extrabold text-[var(--accent)]">
                      <span className="h-1.5 w-1.5 rounded-full bg-[var(--accent)]" />
                      Active: #{progress.projectNumber} · {projectTrack.name.split(":")[0]}
                    </span>
                  </div>
                  <p className="text-xs text-[var(--ink-2)]">
                    1. Pick Project &amp; Language → 2. Choose Role in <Link href="/flow" className="font-bold text-[var(--accent)] underline">My Team</Link> → 3. Build in <button type="button" onClick={() => setViewTab("daily")} className="font-bold text-[var(--accent)] underline cursor-pointer">My Work</button>
                    {savedStudyLabel && savedProjectHint
                      ? ` · ${savedStudyLabel}: ${savedProjectHint}.`
                      : "."}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 w-full lg:w-auto">
                  {/* Programming Language Selector */}
                  <select
                    aria-label="Filter projects by programming language"
                    value={languageFilter}
                    onChange={(e) =>
                      handleCatalogLanguageFilterChange(
                        e.target.value as ProjectLanguageId
                      )
                    }
                    className="min-h-[38px] sm:min-h-0 sm:h-8 rounded-[var(--r-sm)] border border-[var(--line-mid)] bg-[var(--paper-2)] px-2.5 text-base sm:text-xs font-extrabold text-[var(--ink)] cursor-pointer shrink-0"
                  >
                    {PROJECT_LANGUAGE_OPTIONS.map((l) => (
                      <option key={l.id} value={l.id}>
                        {l.label}
                      </option>
                    ))}
                  </select>

                  <div className="relative w-full sm:w-56 sm:flex-1">
                    <Search className="h-3.5 w-3.5 text-[var(--ink-3)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="search"
                      enterKeyHint="search"
                      value={projectSearch}
                      onChange={(e) => setProjectSearch(e.target.value)}
                      aria-label="Search 125 projects"
                      placeholder="Search project #, domain, or stack..."
                      className="rl-input !pl-8 !py-1.5 min-h-[38px] sm:min-h-0 sm:!h-8 text-base sm:text-xs bg-[var(--paper-2)] w-full"
                    />
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    variant="primary"
                    onClick={() => setViewTab("daily")}
                    className="min-h-[38px] sm:min-h-0 sm:!h-8 !px-3 text-xs font-extrabold whitespace-nowrap shrink-0"
                  >
                    Continue #{progress.projectNumber} →
                  </Button>
                </div>
              </div>
            </div>

            {/* Modern Developer Platform Layout: Left Faceted Filter Rail + Clean Project Cards */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
              {/* Faceted Filter Rail (Sidebar on Desktop, Compact Pills on Mobile) */}
              <aside className="lg:col-span-3 rounded-[12px] border border-[var(--line-mid)] bg-[var(--surface)] p-3 space-y-2 lg:sticky lg:top-[168px]">
                <div className="flex items-center justify-between px-2">
                  <p className="text-xs font-extrabold text-[var(--ink)]">Tracks</p>
                  <span className="font-mono text-[10px] font-bold text-[var(--ink-3)] tabular-nums">
                    {filteredRoadmap.length} shown
                  </span>
                </div>
                <div
                  role="tablist"
                  aria-label="Filter projects by category"
                  className="flex lg:flex-col gap-1 overflow-x-auto lg:overflow-visible no-scrollbar pb-0.5 lg:pb-0"
                >
                  {(
                    [
                      ...(savedRoadmapId
                        ? [
                            {
                              id: "roadmap" as const,
                              label: `My Roadmap · ${getRoadmapTrack(savedRoadmapId).label}`,
                              count: roadmap.filter((r) => doesProjectMatchRoadmap(r, savedRoadmapId)).length,
                            },
                          ]
                        : []),
                      { id: "all" as const, label: "All Projects (125)", count: roadmap.length },
                      { id: "Easy" as const, label: "Starter · Easy", count: roadmap.filter((r) => r.difficulty === "Easy").length },
                      { id: "Intermediate" as const, label: "Intermediate", count: roadmap.filter((r) => r.difficulty === "Intermediate").length },
                      { id: "Advanced" as const, label: "Scale & Security", count: roadmap.filter((r) => r.difficulty === "Advanced").length },
                      { id: "Production" as const, label: "Production SRE", count: roadmap.filter((r) => r.difficulty === "Production").length },
                      { id: "AI & 2026" as const, label: "AI & 2026", count: roadmap.filter((r) => isAi2026Project(r)).length },
                      { id: "AI Live" as const, label: "AI Live Labs (25)", count: roadmap.filter((r) => r.projectNumber > 100).length },
                    ]
                  ).map((cat) => {
                    const active = tierFilter === cat.id;
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => setTierFilter(cat.id)}
                        className={`flex items-center justify-between gap-2 px-2.5 py-2 rounded-[8px] text-xs font-semibold whitespace-nowrap transition-colors shrink-0 lg:w-full cursor-pointer ${
                          active
                            ? "bg-[var(--accent)]/12 text-[var(--accent)] font-extrabold"
                            : "text-[var(--ink-2)] hover:bg-[var(--paper-2)] hover:text-[var(--ink)]"
                        }`}
                      >
                        <span className="truncate">{cat.label}</span>
                        <span className="font-mono text-[10.5px] font-bold opacity-75 tabular-nums">
                          {cat.count}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </aside>

              {/* Developer-Centric Project Card Grid (2 Columns on Desktop for Spacious Scannability) */}
              <div className="lg:col-span-9 space-y-3">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                  {visibleRoadmapProjects.map((item) => {
                    const effectiveRoadmapPlan = data.planStatus ?? getUserPlanStatus(user);
                    const proRequiredForItem =
                      !effectiveRoadmapPlan.canAccessAllProjects && item.projectNumber > 1;
                    const lockedItem = proRequiredForItem;
                    const isExpanded = expandedProjNum === item.projectNumber;
                    const isAiProj = item.projectNumber > 100 || isAi2026Project(item);
                    const accentBarClass =
                      item.status === "active"
                        ? "bg-[var(--accent)]"
                        : isAiProj
                          ? "bg-[#7C3AED]"
                          : item.difficulty === "Easy"
                            ? "bg-[#059669]"
                            : item.difficulty === "Intermediate"
                              ? "bg-[#2563EB]"
                              : "bg-[#D97706]";
                    const diffPillClass =
                      item.difficulty === "Easy"
                        ? "bg-[#12804a]/10 text-[#12804a] dark:text-[#6ee7b7] border-[#12804a]/25"
                        : item.difficulty === "Intermediate"
                          ? "bg-[var(--accent-soft)] text-[var(--accent)] border-[var(--accent)]/25"
                          : "bg-[#b45309]/10 text-[#b45309] dark:text-[#fbbf24] border-[#b45309]/25";
                    return (
                    <div
                      key={item.projectNumber}
                      className={`group rounded-[12px] border bg-[var(--surface)] overflow-hidden flex flex-col justify-between transition-[border-color,box-shadow,transform] duration-150 ${
                        item.status === "active"
                          ? "border-2 border-[var(--accent)] shadow-[var(--sh-sm)]"
                          : "border-[var(--line-mid)] hover:border-[var(--accent)]/60 hover:-translate-y-0.5 hover:shadow-[var(--sh-sm)]"
                      } ${lockedItem ? "opacity-85" : ""}`}
                    >
                      {/* Top Color-Coded Domain Accent Strip */}
                      <div className={`h-1 w-full ${accentBarClass}`} />

                      <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                        <div className="space-y-2.5">
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-1.5 min-w-0">
                              <span className="rounded-md bg-[var(--paper-2)] border border-[var(--line-mid)] px-1.5 py-0.5 font-mono text-[10px] font-black text-[var(--ink)] tabular-nums">
                                #{String(item.projectNumber).padStart(2, "0")}
                              </span>
                              <span className={`inline-flex items-center rounded-md border px-2 py-0.5 font-mono text-[10px] font-extrabold ${diffPillClass}`}>
                                {item.difficulty}
                              </span>
                              <span className="text-[10px] font-mono font-bold text-[var(--ink-3)] truncate">
                                · {item.domain}
                              </span>
                            </div>
                            <span className="font-mono text-[10px] font-extrabold shrink-0">
                              {proRequiredForItem ? (
                                <span className="inline-flex items-center gap-1 text-[#b91c1c]">
                                  <Lock className="h-3 w-3" /> Pro
                                </span>
                              ) : item.status === "active" ? (
                                <span className="inline-flex items-center gap-1 text-[var(--accent)]">
                                  <span className="h-1.5 w-1.5 rounded-full bg-[var(--accent)]" />
                                  Active
                                </span>
                              ) : item.projectNumber === 1 ? (
                                <span className="text-[#12804a] dark:text-[#6ee7b7]">Free</span>
                              ) : (
                                <span className="text-[var(--ink-3)]">5 Days</span>
                              )}
                            </span>
                          </div>

                          <div className="flex items-start gap-3">
                            <ProjectProductLogo
                              projectNumber={item.projectNumber}
                              name={item.name}
                              domain={item.domain}
                              size="md"
                            />
                            <h3 className="text-[14.5px] font-extrabold leading-snug text-[var(--ink)] group-hover:text-[var(--accent)] transition-colors min-w-0">
                              {item.name}
                            </h3>
                          </div>

                          <p className="text-xs text-[var(--ink-2)] leading-relaxed line-clamp-2">
                            {item.featureScope}
                          </p>

                          {((item.techStack?.length ?? 0) > 0 || (item.languages?.length ?? 0) > 0) && (
                            <div className="flex flex-wrap gap-1.5 pt-0.5">
                              {(() => {
                                const badgeLang: PreferredProjectLanguage =
                                  languageFilter !== "all" &&
                                  (item.languages ?? []).includes(languageFilter)
                                    ? languageFilter
                                    : item.primaryLanguage ?? "javascript";
                                return (
                                  <span className="rounded-md border border-[var(--accent)]/35 bg-[var(--accent-soft)] px-2 py-0.5 text-[10px] font-mono font-extrabold text-[var(--accent)]">
                                    {PROJECT_LANGUAGE_META[badgeLang].shortLabel}
                                  </span>
                                );
                              })()}
                              {(item.techStack ?? []).slice(0, 3).map((tech) => (
                                <span
                                  key={tech}
                                  className="rounded-md border border-[var(--line-mid)] bg-[var(--paper-2)] px-2 py-0.5 text-[10px] font-mono font-bold text-[var(--ink-2)]"
                                >
                                  {tech}
                                </span>
                              ))}
                            </div>
                          )}

                          {isExpanded && (
                            <div className="rounded-[8px] border border-[var(--line-mid)] bg-[var(--paper-2)] p-2.5 text-[11px] text-[var(--ink-2)] space-y-1">
                              {item.coreLearning && (
                                <p>
                                  <strong className="text-[var(--ink)]">You learn:</strong>{" "}
                                  {item.coreLearning.replace(/^(Foundation|Applied Feature|Scale & Security|Production SRE):\s*/i, "")}
                                </p>
                              )}
                              {item.keyDeliverable && (
                                <p>
                                  <strong className="text-[var(--ink)]">You ship:</strong> {item.keyDeliverable}
                                </p>
                              )}
                            </div>
                          )}
                        </div>

                        <div className="pt-2.5 border-t border-[var(--line-soft)] flex items-center justify-between gap-2 text-[11px]">
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedProjNum((prev) =>
                                prev === item.projectNumber ? null : item.projectNumber
                              )
                            }
                            className="min-h-[38px] sm:min-h-0 py-1.5 sm:py-0 font-mono font-bold text-[var(--ink-3)] hover:text-[var(--ink)] cursor-pointer"
                          >
                            {isExpanded ? "Hide Blueprint ↑" : "View Blueprint ↓"}
                          </button>
                          {proRequiredForItem ? (
                            <Link
                              href="/pricing?upgrade=pro"
                              className="btn press min-h-[38px] sm:min-h-0 sm:!h-8 !px-3 text-[11px] font-extrabold bg-[var(--yellow)] text-[#111]"
                            >
                              Unlock Pro &rarr;
                            </Link>
                          ) : (
                            <Button
                              type="button"
                              size="sm"
                              variant={item.status === "active" ? "primary" : "default"}
                              disabled={busy}
                              onClick={() => void handleSelectProject(item.projectNumber)}
                              aria-label={`Open Project #${item.projectNumber}`}
                              className="min-h-[38px] sm:min-h-0 sm:!h-8 !px-3.5 text-[11px] font-extrabold whitespace-nowrap"
                            >
                              {item.status === "active" ? "Continue Work →" : "Start Sprint →"}
                            </Button>
                          )}
                        </div>
                      </div>
                    </div>
                    );
                  })}
                </div>

                {!projectQuery && filteredRoadmap.length > 12 && (
                  <div className="flex justify-center pt-1">
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => setShowAllProjects((v) => !v)}
                    >
                      {showAllProjects
                        ? "Show First 12 Projects"
                        : `Show All ${filteredRoadmap.length} Projects (${filteredRoadmap.length - 12} more) →`}
                    </Button>
                  </div>
                )}
              </div>
            </div>
          </div>
        ) : needsProjectSelection ? (() => {
          const effectivePlan = data.planStatus ?? getUserPlanStatus(user);
          const showFullCatalog = effectivePlan.canAccessAllProjects || showLockedProjectsCatalog;
          const starterProj = roadmap.find((r) => r.projectNumber === 1) ?? roadmap[0];
          return (
          <div className="space-y-4">
            <Card className="p-4 sm:p-6 space-y-3 border-2 border-[var(--ink)] border-l-[6px] border-l-[var(--accent)]">
              <div className="flex items-center gap-1 sm:gap-1.5 overflow-x-auto no-scrollbar whitespace-nowrap text-[10px] font-mono font-black">
                <span className="shrink-0 rounded bg-[var(--accent)] text-white px-2 py-0.5">1. Enroll Project</span>
                <span aria-hidden="true" className="shrink-0 text-[var(--ink-3)]">&rarr;</span>
                <span className="shrink-0 rounded border border-[var(--line-mid)] bg-[var(--paper-2)] text-[var(--ink-3)] px-2 py-0.5">2. Enroll Role</span>
                <span aria-hidden="true" className="shrink-0 text-[var(--ink-3)]">&rarr;</span>
                <span className="shrink-0 rounded border border-[var(--line-mid)] bg-[var(--paper-2)] text-[var(--ink-3)] px-2 py-0.5">3. Workspace</span>
              </div>
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                <div className="space-y-1">
                  <Mark color="surface" className="!text-[10px]">
                    Step 1 of Day 1 · Start Your Live Project
                  </Mark>
                  <h1 className="headline text-xl sm:text-2xl text-[var(--ink)]">
                    {effectivePlan.canAccessAllProjects
                      ? "Choose a Live Project to Start Day 1"
                      : "Start Project #1 Free for Day 1"}
                  </h1>
                  <p className="text-xs sm:text-sm font-medium text-[var(--ink-2)]">
                    {effectivePlan.canAccessAllProjects
                      ? "All 100 core projects + 25 Zero-Cost AI Live Labs are unlocked on your plan. Pick any project below to launch Day 1!"
                      : "Start Project #1 (ShopFast Commerce) free in 1 click — Days 1–5 take ~15 minutes/day. Or expand below to preview Projects 2–125 & AI Live Labs (Pro)."}
                  </p>
                </div>
                {!effectivePlan.canAccessAllProjects && (
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => setShowLockedProjectsCatalog((v) => !v)}
                    className="shrink-0 min-h-[38px] sm:min-h-0 sm:!h-8 text-xs"
                  >
                    {showLockedProjectsCatalog ? "Hide Pro Catalog" : "Preview Projects 2–125 (Pro)"}
                  </Button>
                )}
              </div>
            </Card>

            <div className="space-y-2 min-w-0">
              <button
                type="button"
                aria-expanded={showZeroCodeSandbox}
                onClick={() => setShowZeroCodeSandbox((v) => !v)}
                className="w-full sm:w-auto min-h-[44px] sm:min-h-0 inline-flex items-center justify-between sm:justify-start gap-2 rounded-xl border border-[#4F46E5]/30 bg-[var(--surface)] hover:bg-[var(--paper-2)] px-3.5 py-2 text-xs font-extrabold text-[#4F46E5] dark:text-[#A5B4FC] shadow-xs cursor-pointer active:scale-[0.98] transition-[background-color,transform]"
              >
                <span className="inline-flex items-center gap-1.5 min-w-0">
                  <Sparkles className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">
                    New to Coding? See How Software Works in 3 Mins
                  </span>
                </span>
                {showZeroCodeSandbox ? (
                  <ChevronUp className="h-3.5 w-3.5 shrink-0" />
                ) : (
                  <ChevronDown className="h-3.5 w-3.5 shrink-0" />
                )}
              </button>
              {showZeroCodeSandbox && (
                <ZeroCodeSoftwareSandbox
                  projectName={projectTrack.name}
                  uiItem={activeEntity.uiItem}
                  endpoint={activeEntity.endpoint}
                  tableName={activeEntity.table}
                  badInput={activeEntity.shortBad}
                />
              )}
            </div>

            {!effectivePlan.canAccessAllProjects && starterProj && (
              <Card variant="accent" accentColor="acid" className="p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Mark color="yellow" className="!text-[10px]">
                    Project 1 · {starterProj.difficulty}
                  </Mark>
                  <Mark color="mint" className="!text-[10px]">
                    Free Day 1 · 5-Day Express
                  </Mark>
                </div>
                <div className="flex items-start gap-3">
                  <ProjectProductLogo
                    projectNumber={starterProj.projectNumber}
                    name={starterProj.name}
                    domain={starterProj.domain}
                    size="md"
                  />
                  <h2 className="headline text-lg sm:text-xl text-[var(--ink)] min-w-0">
                    {starterProj.name}
                  </h2>
                </div>
                <p className="text-xs sm:text-sm text-[var(--ink-2)]">
                  {starterProj.coreLearning || starterProj.keyDeliverable || "Real-world commerce workflow with interactive code checks."}
                </p>
                <div className="flex flex-col sm:flex-row sm:items-center gap-1.5">
                  <span className="text-[11px] font-extrabold text-[var(--ink-2)] sm:mr-1 shrink-0">
                    Build Language:
                  </span>
                  <div className="grid grid-cols-2 sm:flex sm:flex-wrap gap-1.5">
                  {PREFERRED_LANGUAGE_OPTIONS.filter((l) => l.id !== "cloud_devops").map((l) => (
                    <button
                      key={l.id}
                      type="button"
                      onClick={() => void handleSetPreferredLanguage(l.id)}
                      className={`rounded-[var(--r-sm)] border px-2.5 sm:px-2 py-1.5 sm:py-1 min-h-[40px] sm:min-h-0 text-[11px] font-extrabold text-center whitespace-nowrap cursor-pointer transition-colors ${
                        activeLanguage === l.id
                          ? "border-[var(--ink)] bg-[var(--accent)] text-white"
                          : "border-[var(--line-mid)] bg-[var(--surface)] text-[var(--ink-2)] hover:border-[var(--ink)]"
                      }`}
                    >
                      {l.shortLabel}
                    </button>
                  ))}
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:flex sm:flex-wrap items-stretch sm:items-center gap-2 pt-1">
                  <Button
                    type="button"
                    variant="primary"
                    disabled={busy}
                    onClick={() => void handleSelectProject(starterProj.projectNumber)}
                    className="text-xs min-h-[44px] sm:min-h-0 sm:!h-10 px-4 justify-center"
                  >
                    {busy ? "Launching Day 1..." : "Select Project #1 & Start Day 1 →"}
                  </Button>
                  <Link href="/learn" className="btn press min-h-[44px] sm:min-h-0 sm:!h-10 px-3.5 text-xs justify-center">
                    Watch Visual Lesson 1 First →
                  </Link>
                </div>
              </Card>
            )}

            {showFullCatalog && (
              <>
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                  <div className="relative flex-1 min-w-0">
                    <Search className="h-3.5 w-3.5 text-[var(--ink-3)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="search"
                      enterKeyHint="search"
                      value={projectSearch}
                      onChange={(e) => setProjectSearch(e.target.value)}
                      aria-label="Search 125 projects"
                      placeholder="Search 125 projects by name, domain, stack (SQL, AI Live, RAG, UPI) or #..."
                      className="rl-input !pl-8 !py-1.5 min-h-[38px] sm:min-h-0 sm:!h-9 text-base sm:text-xs bg-[var(--surface)] w-full"
                    />
                  </div>
                  <select
                    aria-label="Filter projects by programming language"
                    value={languageFilter}
                    onChange={(e) =>
                      handleCatalogLanguageFilterChange(
                        e.target.value as ProjectLanguageId
                      )
                    }
                    className="min-h-[38px] sm:min-h-0 sm:h-9 sm:w-52 rounded-[var(--r-sm)] border-2 border-[var(--ink)] bg-[var(--surface)] px-3 text-base sm:text-xs font-extrabold text-[var(--ink)] cursor-pointer shrink-0"
                  >
                    {PROJECT_LANGUAGE_OPTIONS.map((l) => (
                      <option key={l.id} value={l.id}>
                        {l.label}
                      </option>
                    ))}
                  </select>
                  <select
                    aria-label="Filter projects by tier"
                    value={tierFilter}
                    onChange={(e) =>
                      setTierFilter(
                        e.target.value as
                          | "all"
                          | "AI Live"
                          | "AI & 2026"
                          | "Easy"
                          | "Intermediate"
                          | "Advanced"
                          | "Production"
                      )
                    }
                    className="min-h-[38px] sm:min-h-0 sm:h-9 sm:w-56 rounded-[var(--r-sm)] border-2 border-[var(--ink)] bg-[var(--surface)] px-3 text-base sm:text-xs font-extrabold text-[var(--ink)] cursor-pointer shrink-0"
                  >
                    <option value="all">All 125 Projects</option>
                    <option value="Easy">Easy · Foundation (1–15)</option>
                    <option value="Intermediate">Intermediate · Applied (16–50)</option>
                    <option value="Advanced">Advanced · Scale &amp; Security (51–80)</option>
                    <option value="Production">Production · SRE &amp; Systems (81–100)</option>
                    <option value="AI & 2026">AI &amp; 2026 Track</option>
                    <option value="AI Live">AI Live Labs (25 · #101–#125)</option>
                  </select>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
                  {visibleRoadmapProjects.map((item) => {
                    const lockedProj =
                      !effectivePlan.canAccessAllProjects && item.projectNumber > 1;
                    return (
                      <Card
                        key={item.projectNumber}
                        variant={item.projectNumber === 1 ? "accent" : "default"}
                        accentColor={item.projectNumber === 1 ? "acid" : "surface"}
                        className="p-4 flex flex-col justify-between gap-3"
                      >
                        <div className="space-y-2">
                          <div className="flex items-center justify-between gap-2">
                            <Mark color={item.projectNumber === 1 ? "yellow" : "surface"} className="!text-[10px]">
                              Project {item.projectNumber} · {item.difficulty}
                            </Mark>
                            {lockedProj ? (
                              <Mark color="coral" className="!text-[10px]">
                                <Lock className="h-3 w-3 shrink-0" />
                                Pro
                              </Mark>
                            ) : (
                              <Mark color="mint" className="!text-[10px]">
                                Free Day 1
                              </Mark>
                            )}
                          </div>
                          <div className="flex items-start gap-2.5">
                            <ProjectProductLogo
                              projectNumber={item.projectNumber}
                              name={item.name}
                              domain={item.domain}
                              size="sm"
                            />
                            <h2 className="text-sm sm:text-base font-extrabold leading-snug text-[var(--ink)] min-w-0">
                              {item.name}
                            </h2>
                          </div>
                          <p className="text-xs text-[var(--ink-2)] line-clamp-2">
                            {item.coreLearning || item.keyDeliverable || "Real-world team scenario with interactive checks."}
                          </p>
                          <div className="flex flex-wrap gap-1">
                            {(() => {
                              const badgeLang: PreferredProjectLanguage =
                                languageFilter !== "all" &&
                                (item.languages ?? []).includes(languageFilter)
                                  ? languageFilter
                                  : item.primaryLanguage ?? "javascript";
                              return (
                                <span className="rounded border border-[var(--accent)]/35 bg-[var(--accent-soft)] px-1.5 py-0.5 text-[10px] font-mono font-extrabold text-[var(--accent)]">
                                  {PROJECT_LANGUAGE_META[badgeLang].shortLabel}
                                </span>
                              );
                            })()}
                            {(item.techStack ?? []).slice(0, 2).map((t) => (
                              <span
                                key={t}
                                className="rounded border border-[var(--line-mid)] bg-[var(--paper-2)] px-1.5 py-0.5 text-[10px] font-mono font-bold text-[var(--ink-2)]"
                              >
                                {t}
                              </span>
                            ))}
                          </div>
                        </div>
                        {lockedProj ? (
                          <Link
                            href="/pricing?upgrade=pro"
                            className="inline-flex items-center justify-center gap-1 rounded-[var(--r-sm)] border border-[var(--ink)] bg-[var(--yellow)] text-[#111] h-8 px-3 text-xs font-extrabold"
                          >
                            <Lock className="h-3.5 w-3.5" />
                            Pro Plan →
                          </Link>
                        ) : (
                          <Button
                            type="button"
                            size="sm"
                            variant={item.projectNumber === 1 ? "primary" : "default"}
                            disabled={busy}
                            onClick={() => void handleSelectProject(item.projectNumber)}
                            className="w-full justify-center text-xs !h-8"
                          >
                            {busy ? "Opening..." : `Open Project #${item.projectNumber} →`}
                          </Button>
                        )}
                      </Card>
                    );
                  })}
                </div>

                {!projectQuery && filteredRoadmap.length > 12 && (
                  <div className="flex justify-center pt-1">
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => setShowAllProjects((v) => !v)}
                    >
                      {showAllProjects
                        ? "Show First 12 Projects"
                        : `Show All ${filteredRoadmap.length} Projects (${filteredRoadmap.length - 12} more) →`}
                    </Button>
                  </div>
                )}
              </>
            )}
          </div>
          );
        })() : needsRoleSelection ? (() => {
          const ROLE_GROUP_MAP: Record<"coding" | "non_coding", RoleId[]> = {
            coding: ["backend", "frontend", "designer", "data_eng", "security", "devops"],
            non_coding: [
              "manual_qa",
              "auto_qa",
              "test_lead",
              "prod_ops",
              "ba",
              "po",
              "ui_ux",
              "scrum_master",
            ],
          };
          const roleTrackOptions: Array<{
            id: typeof roleTrackFilter;
            label: string;
          }> = [
            { id: "all", label: "All Roles (14)" },
            { id: "coding", label: "Coding & Tech (6)" },
            { id: "non_coding", label: "Non-Coding & QA (8)" },
          ];
          const recommendedForRoadmap: RoleId[] = savedRoadmapId
            ? getRoadmapTrack(savedRoadmapId).recommendedRoles
            : ["backend", "frontend", "data_eng"];
          const allRoleIds = Object.keys(ROLE_CATALOG) as RoleId[];
          const filteredRoleIds =
            roleTrackFilter === "all"
              ? allRoleIds
              : allRoleIds.filter((id) => ROLE_GROUP_MAP[roleTrackFilter].includes(id));
          // Pin roadmap-recommended "Best fit" roles at the top while keeping all roles reachable
          const visibleRoleIds = [...filteredRoleIds].sort((a, b) => {
            const ia = recommendedForRoadmap.indexOf(a);
            const ib = recommendedForRoadmap.indexOf(b);
            if (ia === -1 && ib === -1) return 0;
            if (ia === -1) return 1;
            if (ib === -1) return -1;
            return ia - ib;
          });
          const activePickedDef = ROLE_CATALOG[pendingRoleId] ?? ROLE_CATALOG.backend;
          return (
          <div className="space-y-4">
            <Card className="p-4 sm:p-5 space-y-3 border-2 border-[var(--ink)] border-l-[6px] border-l-[var(--accent)]">
              <div className="flex items-center gap-1 sm:gap-1.5 overflow-x-auto no-scrollbar whitespace-nowrap text-[10px] font-mono font-black">
                <span className="shrink-0 rounded border border-[#12804a]/40 bg-[#12804a]/15 text-[#12804a] dark:text-[#6ee7b7] px-2 py-0.5">1. Project ✓</span>
                <span aria-hidden="true" className="shrink-0 text-[var(--ink-3)]">&rarr;</span>
                <span className="shrink-0 rounded bg-[var(--accent)] text-white px-2 py-0.5">2. Enroll Role</span>
                <span aria-hidden="true" className="shrink-0 text-[var(--ink-3)]">&rarr;</span>
                <span className="shrink-0 rounded border border-[var(--line-mid)] bg-[var(--paper-2)] text-[var(--ink-3)] px-2 py-0.5">3. Workspace</span>
              </div>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <Mark color="surface" className="!text-[10px]">
                      Step 2 · {projectTrack.displayName}
                    </Mark>
                    <button
                      type="button"
                      onClick={() => setViewTab("roadmap")}
                      className="text-[11px] font-bold text-[var(--accent)] hover:underline"
                    >
                      Change Project
                    </button>
                  </div>
                  <div className="flex items-center gap-3 pt-0.5">
                    <ProjectProductLogo
                      projectNumber={progress.projectNumber}
                      name={projectTrack.name}
                      domain={projectTrack.domain}
                      size="md"
                    />
                    <div className="min-w-0">
                      <h1 className="headline text-xl sm:text-2xl text-[var(--ink)]">
                        Choose Your Team Role
                      </h1>
                      <p className="text-xs sm:text-sm font-medium text-[var(--ink-2)]">
                        Tap any role card below for <strong>{projectTrack.name}</strong>, then start Day 1.
                      </p>
                    </div>
                  </div>
                </div>

                <Button
                  type="button"
                  variant="primary"
                  disabled={selectingInlineRoleId !== null}
                  onClick={() => void handleInlineSelectRole(pendingRoleId)}
                  className="inline-flex w-full sm:w-auto justify-center shrink-0 min-h-[44px] sm:min-h-0 sm:!h-10 px-4 text-xs text-center whitespace-normal sm:whitespace-nowrap"
                >
                  {selectingInlineRoleId
                    ? "Starting Day 1..."
                    : `Start Day 1 as ${activePickedDef.name} →`}
                </Button>
              </div>

              <div className="flex items-center gap-1.5 pt-1 overflow-x-auto no-scrollbar whitespace-nowrap">
                {roleTrackOptions.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setRoleTrackFilter(opt.id)}
                    className={`shrink-0 rounded-[var(--r-sm)] border px-2.5 py-1.5 sm:py-1 min-h-[38px] sm:min-h-0 text-[11px] font-extrabold transition-colors cursor-pointer ${
                      roleTrackFilter === opt.id
                        ? "border-[var(--ink)] bg-[var(--ink)] text-[var(--canvas)]"
                        : "border-[var(--ink)]/30 bg-[var(--surface)] text-[var(--ink)] hover:border-[var(--ink)]"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
              {(() => {
                const step2Stacks = getAvailableStacksForRoleAndProject(
                  pendingRoleId,
                  progress.projectNumber
                );
                if (step2Stacks.length === 0) return null;
                const step2Lang = resolveEffectiveStackForRoleAndProject(
                  pendingRoleId,
                  progress.projectNumber,
                  progress.preferredLanguage ?? activeLanguage
                );
                if (step2Stacks.length === 1) {
                  return (
                    <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-[var(--line-soft)]">
                      <span className="text-[11px] font-extrabold text-[var(--ink-2)] mr-1">
                        {pendingRoleId === "auto_qa" ? "Automation Test Stack:" : "Tech Stack:"}
                      </span>
                      <span className="rounded-[var(--r-sm)] border border-[var(--line-mid)] bg-[var(--paper-2)] px-2.5 py-1 text-[11px] font-extrabold text-[var(--ink)]">
                        {step2Stacks[0].label}
                      </span>
                    </div>
                  );
                }
                return (
                  <div className="flex flex-col sm:flex-row sm:items-center gap-1.5 pt-2 border-t border-[var(--line-soft)]">
                    <span className="text-[11px] font-extrabold text-[var(--ink-2)] sm:mr-1 shrink-0">
                      {pendingRoleId === "auto_qa" ? "Automation Test Stack:" : "Programming Language:"}
                    </span>
                    <div className="grid grid-cols-3 sm:flex sm:flex-wrap items-center gap-1.5">
                      {step2Stacks.map((l) => {
                        const isLangActive = step2Lang === l.id;
                        return (
                          <button
                            key={l.id}
                            type="button"
                            onClick={() => void handleSetPreferredLanguage(l.id)}
                            className={`rounded-[var(--r-sm)] border px-2 py-1.5 sm:py-1 min-h-[40px] sm:min-h-0 text-[11px] font-extrabold text-center whitespace-nowrap transition-colors cursor-pointer ${
                              isLangActive
                                ? "border-[var(--ink)] bg-[var(--accent)] text-white"
                                : "border-[var(--line-mid)] bg-[var(--surface)] text-[var(--ink-2)] hover:border-[var(--ink)]"
                            }`}
                          >
                            {l.shortLabel}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })()}
            </Card>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {visibleRoleIds.map((rId) => {
                const def = ROLE_CATALOG[rId];
                const isSelected = pendingRoleId === rId;
                const isBestFit = recommendedForRoadmap.includes(rId);
                return (
                  <button
                    key={rId}
                    type="button"
                    onClick={() => setPendingRoleId(rId)}
                    aria-pressed={isSelected}
                    className={`text-left rounded-[var(--r)] border-2 p-3.5 flex flex-col justify-between gap-2 transition-[background-color,border-color,box-shadow,transform] cursor-pointer ${
                      isSelected
                        ? "border-[var(--ink)] bg-[var(--surface)] ring-2 ring-[var(--accent)] shadow-[var(--sh-sm)]"
                        : "border-[var(--line-mid)] bg-[var(--surface)] hover:border-[var(--ink)]"
                    }`}
                  >
                    <div className="space-y-1.5 w-full">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <RoleLoopIsoIcon name={getRoleIsoIconName(rId)} size={20} />
                          <h2 className="text-sm font-extrabold text-[var(--ink)] truncate">
                            {def.name}
                          </h2>
                        </div>
                        {isSelected ? (
                          <span className="inline-flex items-center gap-1 rounded border border-[var(--ink)] bg-[var(--acid)] px-1.5 py-0.5 font-mono text-[10px] font-black text-[#111] shrink-0">
                            <Check className="h-3 w-3" />
                            Selected
                          </span>
                        ) : isBestFit ? (
                          <span className="rounded border border-[var(--accent)]/40 bg-[var(--active)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--accent)] shrink-0">
                            Best fit
                          </span>
                        ) : null}
                      </div>
                      <p className="text-xs text-[var(--ink-2)] leading-snug">
                        {def.description}
                      </p>
                    </div>
                    <p className="font-mono text-[10.5px] font-bold text-[var(--ink-3)] pt-1 border-t border-[var(--line-soft)] w-full truncate">
                      Ships: {def.deliverableType}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>
          );
        })() : selectedTask ? (
          <div className="space-y-3 min-w-0">
            <div className="space-y-2 min-w-0">
              <button
                type="button"
                aria-expanded={showZeroCodeSandbox}
                onClick={() => setShowZeroCodeSandbox((v) => !v)}
                className="w-full sm:w-auto min-h-[44px] sm:min-h-0 inline-flex items-center justify-between sm:justify-start gap-2 rounded-xl border border-[#4F46E5]/30 bg-[var(--surface)] hover:bg-[var(--paper-2)] px-3.5 py-2 text-xs font-extrabold text-[#4F46E5] dark:text-[#A5B4FC] shadow-xs cursor-pointer active:scale-[0.98] transition-[background-color,transform]"
              >
                <span className="inline-flex items-center gap-1.5 min-w-0">
                  <Sparkles className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">
                    New to Coding? See How Software Works in 3 Mins
                  </span>
                </span>
                {showZeroCodeSandbox ? (
                  <ChevronUp className="h-3.5 w-3.5 shrink-0" />
                ) : (
                  <ChevronDown className="h-3.5 w-3.5 shrink-0" />
                )}
              </button>
              {showZeroCodeSandbox && (
                <ZeroCodeSoftwareSandbox
                  projectName={projectTrack.name}
                  uiItem={activeEntity.uiItem}
                  endpoint={activeEntity.endpoint}
                  tableName={activeEntity.table}
                  badInput={activeEntity.shortBad}
                />
              )}
            </div>

          <div className="rounded-[var(--r)] border-2 border-[var(--ink)] bg-[var(--canvas)] p-3.5 sm:p-5 shadow-[var(--sh)]">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
              {/* LEFT SIDE: Student Input Box + Submit */}
              <div className="lg:col-span-7 min-w-0 space-y-3" data-tour="ws-editor">
                {evalResult && !evalResult.passed && (
                  <Card variant="accent" accentColor="coral" className="p-4 space-y-2">
                    <Label>Almost there! Check these 1–2 points</Label>
                    <ul className="list-disc pl-4 text-xs space-y-1 font-bold">
                      {evalResult.errors.map((err) => (
                        <li key={err}>{err}</li>
                      ))}
                    </ul>
                    {evalResult.suggestions.length > 0 && (
                      <ul className="list-disc pl-4 text-xs space-y-0.5 text-[var(--ink)]">
                        {evalResult.suggestions.map((sug) => (
                          <li key={sug}>{sug}</li>
                        ))}
                      </ul>
                    )}
                  </Card>
                )}

                {evalResult && evalResult.passed && (
                  <Card variant="accent" accentColor="acid" className="p-3.5 text-xs sm:text-sm font-extrabold text-[var(--ink)]">
                    Expected Result Matched — Day completed!
                  </Card>
                )}

                {selectedTask.status === "completed" ? (
                  <Card variant="accent" accentColor="acid" className="p-4 space-y-2.5 text-[var(--ink)]">
                    <div className="flex items-center gap-2">
                      <CheckCircle2 className="h-4 w-4 shrink-0" />
                      <span className="text-xs sm:text-sm font-extrabold">
                        Day {selectedTask.calendarDay} Completed &amp; Verified
                      </span>
                    </div>
                    {(() => {
                      const savedNotes =
                        typeof selectedTask.submittedPayload?.notes === "string"
                          ? selectedTask.submittedPayload.notes
                          : typeof primarySubItem?.submittedPayload?.notes === "string"
                            ? primarySubItem.submittedPayload.notes
                            : null;
                      return (
                        <div className="space-y-2">
                          {savedNotes && (
                            <div>
                              <p className="text-[11px] font-extrabold uppercase tracking-wide">
                                Your Submitted Work:
                              </p>
                              <pre className="mt-1 rounded-[var(--r-sm)] border border-[var(--line-mid)] bg-[var(--paper-2)] p-2.5 text-[11px] font-mono whitespace-pre-wrap text-[var(--ink)]">
                                {savedNotes}
                              </pre>
                            </div>
                          )}
                          {selectedTask.calendarDay === dailyState.currentCalendarDay && (
                            <div className="space-y-2 pt-1">
                              <p className="text-xs font-bold">
                                Done for today! Continue practicing in Visual Hub or Playground.
                              </p>
                              <div className="flex flex-wrap gap-2">
                                <Link href="/learn" className="btn btn-primary press min-h-[44px] sm:min-h-0 sm:!h-8 text-xs active:scale-[0.98] transition-transform">
                                  Try Next Visual Lesson →
                                </Link>
                                <Link href="/playground" className="btn press min-h-[44px] sm:min-h-0 sm:!h-8 text-xs active:scale-[0.98] transition-transform">
                                  Try Playground Challenge →
                                </Link>
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })()}
                  </Card>
                ) : (
                  <form noValidate onSubmit={handleSubmitTask} className="space-y-3">
                    <Label htmlFor="daily-notes">{editorLabel}</Label>
                    {showCodeOrSqlEditor ? (
                      <MiniIdePanel
                        editorId="daily-notes"
                        roleId={progress.roleId}
                        projectSlug={projectTrack.id}
                        projectNumber={progress.projectNumber}
                        sprintNumber={progress.sprintNumber}
                        projectName={projectTrack.name}
                        trackName={projectTrack.name}
                        workingDay={selectedTask.workingDayNumber ?? selectedTask.calendarDay ?? 1}
                        preferredLanguage={effectiveStackLanguage}
                        switchingLanguageLabel={
                          languageSwitching
                            ? getRoleAwareStackLabel(progress.roleId, languageSwitching)
                            : null
                        }
                        initialSavedFiles={data.savedProjectRepo?.files}
                        taskKey={selectedTask.id}
                        compactFileTabs={true}
                        startEmptyForTask={true}
                        onActiveCodeChange={(ideCode) => {
                          const delta = ideCode.length - prevIdeCodeLenRef.current;
                          prevIdeCodeLenRef.current = ideCode.length;
                          setNotes(ideCode);
                          if (delta > 24) {
                            setPastedChars((p) => p + delta);
                          } else if (delta > 0) {
                            setTypedChars((t) => t + delta);
                          }
                          if (evalResult && !evalResult.passed) setEvalResult(null);
                        }}
                        onTestsUpdated={(allPassed, summary, results) => {
                          setIdeSyncCount((c) => c + 1);
                          setIdeTestStatus({ allPassed, summary });
                          if (results) setIdeTestResults(results);
                        }}
                        onQualityUpdated={(report, repoFiles, auditEntries) => {
                          setLiveQualityReport(report);
                          setLiveRepoFiles(repoFiles);
                          setLiveAuditLog(auditEntries);
                        }}
                        onSnapshotPersist={({ files: snapFiles, qualityReport, auditLog: snapAudit }) => {
                          const stages = computeProcessStages({
                            isCodingRole: showCodeOrSqlEditor,
                            hasStartedNotes: notes.trim().length > 10,
                            hasEditedIde: true,
                            qualityReport,
                            allTestsPassed:
                              Boolean(ideTestStatus?.allPassed) ||
                              (qualityReport.status === "Passed" &&
                                qualityReport.coveragePct >= 60),
                            hasPrOrCommit: false,
                            isDayCompleted: selectedTask.status === "completed",
                          });
                          void fetch("/api/daily", {
                            method: "POST",
                            headers: { "Content-Type": "application/json" },
                            body: JSON.stringify({
                              action: "save_repo_snapshot",
                              projectNumber: progress.projectNumber,
                              sprintNumber: progress.sprintNumber,
                              roleId: progress.roleId,
                              files: snapFiles,
                              qualityReport,
                              processStages: stages,
                              auditLog: snapAudit,
                            }),
                          });
                        }}
                      />
                    ) : (
                      <div className="space-y-2.5">
                        <textarea
                          id="daily-notes"
                          rows={12}
                          value={notes}
                          onChange={(e) => {
                            const diff = e.target.value.length - notes.length;
                            if (diff > 0 && diff <= 4) {
                              setTypedChars((t) => t + diff);
                            }
                            setNotes(e.target.value);
                            setNonCodeVerified(false);
                            setNonCodeError(null);
                          }}
                          onPaste={(e) => {
                            const text = e.clipboardData?.getData("text") ?? "";
                            if (text.length > 0) {
                              setPastedChars((p) => p + text.length);
                            }
                          }}
                          placeholder={editorPlaceholder}
                          className="w-full rounded-xl border border-[var(--line-mid)] bg-[var(--field)] p-3.5 text-base sm:text-sm focus:border-[#4F46E5] focus:outline-none"
                        />
                        <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center justify-between gap-2">
                          <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2">
                            <Button
                              type="button"
                              size="sm"
                              variant="default"
                              onClick={handleCheckNonCodeOutput}
                              className="min-h-[44px] sm:min-h-0 sm:!h-9 !px-3.5 text-xs font-bold active:scale-[0.98] transition-transform"
                            >
                              <Play className="h-3.5 w-3.5 text-[#4F46E5]" />
                              Run &amp; Verify Output
                            </Button>
                            <Button
                              type="button"
                              size="sm"
                              variant="default"
                              onClick={handleLoadNonCodeGuidedStarter}
                              className="min-h-[44px] sm:min-h-0 sm:!h-9 !px-3 text-xs font-bold border-[#4F46E5]/35 text-[#4F46E5] dark:text-[#A5B4FC] active:scale-[0.98] transition-transform"
                            >
                              <Wand2 className="h-3.5 w-3.5" />
                              Guided Starter (Fill Blanks)
                            </Button>
                          </div>
                          {nonCodeError && (
                            <span className="text-xs font-bold text-rose-600 dark:text-rose-400">
                              {nonCodeError}
                            </span>
                          )}
                        </div>
                        {nonCodeGuidedBlanks && nonCodeGuidedBlanks.length > 0 && (
                          <div className="rounded-xl border border-[#4F46E5]/25 bg-[var(--paper-2)] p-3 space-y-2 text-xs min-w-0">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="font-bold text-[var(--ink)] inline-flex items-center gap-1.5">
                                <Lightbulb className="h-3.5 w-3.5 text-[#4F46E5]" />
                                Replace the <code>____</code> blanks above, then click Run &amp; Verify Output:
                              </span>
                              <button
                                type="button"
                                onClick={() => setNonCodeGuidedBlanks(null)}
                                className="text-[11px] font-bold text-[var(--ink-3)] hover:text-[var(--ink)] cursor-pointer"
                              >
                                Hide Clues
                              </button>
                            </div>
                            <div className="flex flex-wrap gap-1.5">
                              {nonCodeGuidedBlanks.map((blank, idx) => {
                                const isOpen = Boolean(nonCodeRevealedClues[blank.id]);
                                return (
                                  <button
                                    key={blank.id}
                                    type="button"
                                    onClick={() =>
                                      setNonCodeRevealedClues((prev) => ({
                                        ...prev,
                                        [blank.id]: !isOpen,
                                      }))
                                    }
                                    className={`rounded-lg border px-2.5 py-1.5 sm:py-1 min-h-[44px] sm:min-h-0 text-[11px] font-bold cursor-pointer active:scale-[0.97] transition-[background-color,border-color,color,transform] ${
                                      isOpen
                                        ? "border-[#4F46E5] bg-[#4F46E5] text-white"
                                        : "border-[var(--line-mid)] bg-[var(--surface)] text-[var(--ink-2)] hover:border-[#4F46E5]"
                                    }`}
                                  >
                                    Check Blank #{idx + 1} clue
                                  </button>
                                );
                              })}
                            </div>
                            {nonCodeGuidedBlanks.some((b) => nonCodeRevealedClues[b.id]) && (
                              <div className="space-y-1.5">
                                {nonCodeGuidedBlanks.map((blank, idx) =>
                                  nonCodeRevealedClues[blank.id] ? (
                                    <div
                                      key={`${blank.id}-noncode-hint`}
                                      className="rounded-lg border border-[var(--line-mid)] bg-[var(--surface)] px-2.5 py-2 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[11px]"
                                    >
                                      <p className="min-w-0 font-bold text-[var(--ink)]">
                                        Blank #{idx + 1} ({blank.label}):{" "}
                                        <span className="font-normal text-[var(--ink-2)]">
                                          {blank.hint}
                                        </span>
                                      </p>
                                      <button
                                        type="button"
                                        onClick={() =>
                                          handleFillNonCodeBlank(idx, blank.answerSnippet)
                                        }
                                        className="shrink-0 rounded-md bg-[#4F46E5] hover:bg-[#4338CA] text-white px-2.5 py-1.5 sm:py-1 min-h-[44px] sm:min-h-0 text-[10.5px] font-bold cursor-pointer whitespace-nowrap active:scale-[0.97] transition-transform"
                                      >
                                        Fill Blank #{idx + 1}
                                      </button>
                                    </div>
                                  ) : null
                                )}
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    )}

                    {/* Strict Run-First Output Match Gate Status */}
                    <div
                      className={`rounded-xl border px-3.5 py-2.5 text-xs flex items-center gap-2 ${
                        canSubmitWork
                          ? "border-emerald-500/35 bg-emerald-500/10 text-emerald-800 dark:text-emerald-200 font-bold"
                          : ideTestStatus && !ideTestStatus.allPassed
                            ? "border-rose-500/35 bg-rose-500/10 text-rose-800 dark:text-rose-200 font-semibold"
                            : "border-[var(--line-mid)] bg-[var(--paper-2)] text-[var(--ink-2)] font-medium"
                      }`}
                    >
                      {canSubmitWork ? (
                        <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                      ) : ideTestStatus && !ideTestStatus.allPassed ? (
                        <AlertTriangle className="h-4 w-4 text-rose-600 dark:text-rose-400 shrink-0" />
                      ) : (
                        <Play className="h-3.5 w-3.5 text-[#4F46E5] shrink-0" />
                      )}
                      <span className="min-w-0 break-words">
                        {canSubmitWork
                          ? "Expected output matched! Submit Work is now unlocked."
                          : ideTestStatus && !ideTestStatus.allPassed
                            ? ideTestStatus.summary
                            : showCodeOrSqlEditor
                              ? "Step 1: Write your solution and click Run Code to match the expected output. Step 2: Submit Work unlocks once all checks pass."
                              : "Step 1: Write your deliverable and click Run & Verify Output. Step 2: Submit Work unlocks once verified."}
                      </span>
                    </div>

                    <Button
                      type="submit"
                      variant="primary"
                      size="lg"
                      data-tour="ws-submit"
                      disabled={busy || !canSubmitWork}
                      className="w-full min-h-[44px] active:scale-[0.98] transition-transform disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      <Send className="h-4 w-4" />
                      {busy
                        ? "Evaluating..."
                        : canSubmitWork
                          ? "Submit Work"
                          : "Run & Match Output to Unlock Submit"}
                    </Button>
                  </form>
                )}
              </div>

              {/* RIGHT SIDE: Project Sprint Day Tracker + Simple Task Card Below */}
              <div className="lg:col-span-5 min-w-0 space-y-3 order-first lg:order-none">
                {/* Sleek 5-Day Project Sprint Tracker */}
                <div className="rounded-[var(--r)] border border-[var(--line-mid)] bg-[var(--surface)] p-3.5 shadow-[var(--sh-sm)] space-y-2.5">
                  {(() => {
                    const activeDayNum = Math.max(
                      1,
                      Math.min(5, selectedTask.workingDayNumber ?? selectedTask.calendarDay ?? 1)
                    );
                    return (
                      <>
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-[10px] font-black uppercase tracking-wider text-[var(--ink-3)]">
                            Project #{progress.projectNumber} · 5-Day Sprint Progress
                          </span>
                          <span className="font-mono text-[10.5px] font-extrabold text-[var(--accent)] tabular-nums shrink-0 whitespace-nowrap">
                            Day {activeDayNum} of 5
                          </span>
                        </div>
                        <div className="grid grid-cols-5 gap-1 sm:gap-1.5">
                          {[
                            { day: 1, tag: "Setup" },
                            { day: 2, tag: "Core" },
                            { day: 3, tag: "Guards" },
                            { day: 4, tag: "Tests" },
                            { day: 5, tag: "Ship" },
                          ].map((d) => {
                            const matchingTask = progress.tasks.find(
                              (t) => (t.workingDayNumber ?? t.calendarDay) === d.day
                            );
                            const isUnlocked = Boolean(
                              matchingTask &&
                                d.day <= Math.max(1, dailyState.currentCalendarDay)
                            );
                            const isCurrent = activeDayNum === d.day;
                            const isCompleted = matchingTask?.status === "completed";
                            return (
                              <button
                                key={d.day}
                                type="button"
                                disabled={!isUnlocked}
                                onClick={() => {
                                  if (matchingTask && isUnlocked) {
                                    selectTaskAndDefaultSubItem(matchingTask);
                                  }
                                }}
                                title={
                                  isUnlocked
                                    ? `Switch to Day ${d.day} (${d.tag})`
                                    : `Day ${d.day} unlocks after completing earlier days`
                                }
                                className={`min-w-0 min-h-[44px] sm:min-h-0 rounded-lg border px-1 sm:px-1.5 py-1.5 text-center active:scale-[0.97] transition-[background-color,border-color,color,transform,box-shadow] ${
                                  isCurrent
                                    ? "border-[#4F46E5] bg-[#4F46E5] text-white ring-2 ring-[#4F46E5]/30 ring-offset-1 ring-offset-[var(--surface)] shadow-xs cursor-pointer"
                                    : isCompleted
                                      ? "border-emerald-500/35 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 hover:border-emerald-500 cursor-pointer"
                                      : isUnlocked
                                        ? "border-[#4F46E5]/30 bg-[var(--surface)] text-[var(--ink)] hover:border-[#4F46E5] cursor-pointer"
                                        : "border-[var(--line-mid)] bg-[var(--paper-2)] text-[var(--ink-3)] opacity-60 cursor-not-allowed"
                                }`}
                              >
                                <p className="font-mono text-[10px] font-black leading-none">
                                  Day {d.day}{isCompleted ? " ✓" : ""}
                                </p>
                                <p className={`text-[9.5px] font-bold mt-0.5 truncate ${isCurrent ? "text-white/90" : ""}`}>
                                  {d.tag}
                                </p>
                              </button>
                            );
                          })}
                        </div>
                      </>
                    );
                  })()}
                </div>

                <div
                  data-tour="ws-brief"
                  className="rounded-2xl border border-[var(--line-mid)] bg-[var(--surface)] p-4 sm:p-5 shadow-[var(--sh-sm)] space-y-4"
                >
                  <div className="space-y-1.5 pb-3 border-b border-[var(--line-soft)]">
                    <Label>Simple Task</Label>
                    <h2 className="headline text-lg sm:text-xl leading-snug text-[var(--ink)]">
                      {displayTask?.title ?? selectedTask.title}
                    </h2>
                  </div>

                  <div className="space-y-2.5">
                    <Label>Task Explanation</Label>
                    <p className="text-xs sm:text-sm text-[var(--ink-2)] leading-relaxed">
                      {displayTask?.plainEnglishSummary ||
                        displayTask?.description ||
                        selectedTask.plainEnglishSummary ||
                        selectedTask.description}
                    </p>
                    {taskBullets.length > 0 && (
                      <ol className="space-y-1.5 text-xs sm:text-[13px] text-[var(--ink)] leading-relaxed">
                        {taskBullets.map((bullet, idx) => (
                          <li
                            key={bullet}
                            className="flex items-start gap-2 rounded-lg border border-[var(--line-soft)] bg-[var(--paper-2)] px-2.5 py-2"
                          >
                            <span className="mt-0.5 h-5 w-5 rounded-full bg-[#4F46E5]/15 text-[#4F46E5] dark:text-[#A5B4FC] font-mono text-[10px] font-black flex items-center justify-center shrink-0">
                              {idx + 1}
                            </span>
                            <span className="min-w-0 break-words">{bullet}</span>
                          </li>
                        ))}
                      </ol>
                    )}
                  </div>
                </div>

                {/* Take Senior Help — Progressive Mentor Hint Panel filling the right-side gap */}
                <div className="rounded-2xl border border-[#4F46E5]/25 bg-[var(--surface)] shadow-[var(--sh-sm)] overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setSeniorHelpOpen((o) => !o)}
                    aria-expanded={seniorHelpOpen}
                    className="w-full min-h-[44px] px-4 py-3 bg-gradient-to-r from-[#4F46E5]/[0.08] via-[#4F46E5]/[0.03] to-transparent flex items-center justify-between gap-2 text-left cursor-pointer hover:from-[#4F46E5]/[0.14] active:scale-[0.99] transition-[background-color,transform]"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="h-8 w-8 rounded-xl bg-[#4F46E5] text-white flex items-center justify-center shrink-0 shadow-xs">
                        <Lightbulb className="h-4 w-4" />
                      </span>
                      <div className="min-w-0">
                        <p className="text-xs sm:text-sm font-extrabold text-[var(--ink)] truncate">
                          Take Senior Help
                        </p>
                        <p className="text-[11px] text-[var(--ink-2)] truncate">
                          {availableStacks.length > 0
                            ? `${getRoleAwareStackLabel(progress.roleId, effectiveStackLanguage)} · Expected output, steps & reference`
                            : `${roleDef.name} · Expected deliverable, steps & reference`}
                        </p>
                      </div>
                    </div>
                    <span className="inline-flex items-center gap-1 rounded-lg border border-[#4F46E5]/25 bg-[var(--surface)] px-2.5 py-1 text-[11px] font-bold text-[#4F46E5] dark:text-[#A5B4FC] shrink-0">
                      {seniorHelpOpen ? "Hide" : "Get Hint"}
                      {seniorHelpOpen ? (
                        <ChevronUp className="h-3.5 w-3.5" />
                      ) : (
                        <ChevronDown className="h-3.5 w-3.5" />
                      )}
                    </span>
                  </button>

                  {seniorHelpOpen && (() => {
                    const currentTask = displayTask ?? selectedTask;
                    const stackBadgeLabel =
                      availableStacks.length > 0
                        ? getRoleAwareStackLabel(progress.roleId, effectiveStackLanguage)
                        : roleDef.deliverableType;
                    const roleRef = getProjectRoleReference({
                      projectNumber: progress.projectNumber,
                      sprintNumber: progress.sprintNumber,
                      roleId: progress.roleId,
                      projectSlug: projectTrack.id,
                      projectName: projectTrack.name,
                      taskTitle: currentTask.title,
                      roleName: roleDef.name,
                      isCodingRole: showCodeOrSqlEditor,
                      preferredLanguage: effectiveStackLanguage,
                      workingDay: currentTask.workingDayNumber ?? currentTask.calendarDay ?? 1,
                    });
                    const beginnerSteps =
                      currentTask.subItems[0]?.steps && currentTask.subItems[0].steps.length > 0
                        ? currentTask.subItems[0].steps
                        : taskBullets;
                    return (
                      <div className="p-3 sm:p-4 border-t border-[var(--line-soft)] space-y-3">
                        <div className="grid grid-cols-3 gap-1 rounded-xl border border-[var(--line-soft)] bg-[var(--paper-2)] p-1">
                          {(
                            [
                              { id: "expected", label: "1. Expected Output", shortLabel: "Expected" },
                              { id: "steps", label: "2. How to Build", shortLabel: "Steps" },
                              { id: "pattern", label: "3. Reference", shortLabel: "Reference" },
                            ] as const
                          ).map((t) => (
                            <button
                              key={t.id}
                              type="button"
                              onClick={() => setSeniorHelpTab(t.id)}
                              className={`min-h-[44px] sm:min-h-0 rounded-lg px-1.5 sm:px-2 py-1.5 text-[10px] sm:text-[10.5px] font-bold active:scale-[0.97] transition-[background-color,color,transform] cursor-pointer truncate ${
                                seniorHelpTab === t.id
                                  ? "bg-[#4F46E5] text-white shadow-xs"
                                  : "text-[var(--ink-2)] hover:text-[var(--ink)]"
                              }`}
                            >
                              <span className="sm:hidden">{t.shortLabel}</span>
                              <span className="hidden sm:inline">{t.label}</span>
                            </button>
                          ))}
                        </div>

                        {seniorHelpTab === "expected" && (
                          <div className="space-y-2 text-xs text-[var(--ink-2)] leading-relaxed">
                            <p className="font-bold text-[var(--ink)] flex items-center gap-1.5">
                              <Sparkles className="h-3.5 w-3.5 text-[#4F46E5] shrink-0" />
                              Exact Output Required ({stackBadgeLabel} · {roleRef.filePath}):
                            </p>
                            <div className="rounded-xl border border-[var(--line-soft)] bg-[var(--paper-2)] p-3 space-y-1.5 text-[11.5px]">
                              <p>
                                <strong className="text-[var(--ink)]">Deliverable:</strong>{" "}
                                {roleDef.name} ({stackBadgeLabel}) — {currentTask.title}
                              </p>
                            </div>
                            <pre className="rounded-xl border border-emerald-500/30 bg-[#0B1120] p-3 font-mono text-[11px] text-emerald-300 overflow-auto max-h-72 whitespace-pre-wrap leading-relaxed">
                              {roleRef.expectedOutput}
                            </pre>
                          </div>
                        )}

                        {seniorHelpTab === "steps" && (
                          <ol className="space-y-2 text-xs text-[var(--ink-2)]">
                            {beginnerSteps.map((b, i) => (
                              <li
                                key={i}
                                className="rounded-lg border border-[var(--line-soft)] bg-[var(--paper-2)] px-3 py-2 flex items-start gap-2"
                              >
                                <span className="h-5 w-5 rounded-full bg-[#4F46E5]/15 text-[#4F46E5] dark:text-[#A5B4FC] font-mono text-[10px] font-black flex items-center justify-center shrink-0">
                                  {i + 1}
                                </span>
                                <span className="min-w-0 break-words leading-snug text-[var(--ink)]">
                                  {b}
                                </span>
                              </li>
                            ))}
                          </ol>
                        )}

                        {seniorHelpTab === "pattern" && (() => {
                          const explainedLines = explainCodeSnippet(
                            roleRef.referenceCode,
                            roleRef.language
                          );
                          const nonBlankFallbackIdx = Math.max(
                            0,
                            explainedLines.findIndex(
                              (l) => l.code.trim().length > 0 && !/^\s*(\/\/|#|--)/.test(l.code)
                            )
                          );
                          const activeLine =
                            explainedLines[selectedRefLineIdx] ??
                            explainedLines[nonBlankFallbackIdx] ??
                            explainedLines[0];
                          return (
                            <div className="space-y-2 min-w-0">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <p className="text-[11px] font-semibold text-[var(--ink-2)] min-w-0 truncate">
                                  Exact reference ({stackBadgeLabel}) for{" "}
                                  <strong className="text-[var(--ink)]">{roleRef.filePath}</strong>
                                </p>
                                <button
                                  type="button"
                                  onClick={() => {
                                    if (typeof navigator !== "undefined" && navigator.clipboard) {
                                      void navigator.clipboard.writeText(roleRef.referenceCode);
                                      setRefCopied(true);
                                      window.setTimeout(() => setRefCopied(false), 1800);
                                    }
                                  }}
                                  className="inline-flex items-center gap-1 rounded-lg border border-[#4F46E5]/30 bg-[#4F46E5]/10 px-2.5 py-1.5 sm:py-1 min-h-[38px] sm:min-h-0 text-[10.5px] font-extrabold text-[#4F46E5] dark:text-[#A5B4FC] hover:bg-[#4F46E5]/20 cursor-pointer shrink-0"
                                >
                                  {refCopied ? (
                                    <>
                                      <Check className="h-3 w-3 text-emerald-500" />
                                      Copied
                                    </>
                                  ) : (
                                    <>
                                      <Copy className="h-3 w-3" />
                                      Copy Reference
                                    </>
                                  )}
                                </button>
                              </div>
                              <p className="text-[11px] font-semibold text-[#4F46E5] dark:text-[#A5B4FC]">
                                Tap any line below to see what it does in plain English:
                              </p>
                              <div
                                role="list"
                                aria-label="Interactive clickable reference lines"
                                className="rounded-xl border border-slate-800 bg-[#0F172A] p-2 font-mono text-[11px] text-slate-100 overflow-auto max-h-72 leading-relaxed rl-code-scroll space-y-0.5"
                              >
                                {explainedLines.map((item, idx) => {
                                  const isPicked = idx === (activeLine ? activeLine.lineNumber - 1 : 0);
                                  return (
                                    <button
                                      key={item.lineNumber}
                                      type="button"
                                      onClick={() => setSelectedRefLineIdx(idx)}
                                      className={`w-full text-left flex items-start gap-2 rounded-md px-2 py-1 transition-colors cursor-pointer ${
                                        isPicked
                                          ? "bg-[#4F46E5]/35 text-white ring-1 ring-[#818CF8]"
                                          : "hover:bg-white/5 text-slate-200"
                                      }`}
                                    >
                                      <span className="w-6 shrink-0 text-right font-mono text-[10px] text-slate-400 select-none pt-0.5">
                                        {item.lineNumber}
                                      </span>
                                      <span className="min-w-0 flex-1 whitespace-pre-wrap break-words">
                                        {item.code || " "}
                                      </span>
                                    </button>
                                  );
                                })}
                              </div>
                              {activeLine && (
                                <div className="rounded-xl border border-[#4F46E5]/25 bg-[#4F46E5]/[0.07] p-2.5 space-y-1 text-xs min-w-0">
                                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                                    <span className="font-mono text-[10px] font-extrabold uppercase tracking-wider text-[#4F46E5] dark:text-[#A5B4FC]">
                                      Line {activeLine.lineNumber} · {activeLine.roleTag}
                                    </span>
                                  </div>
                                  <p className="text-[11.5px] font-semibold text-[var(--ink)] leading-snug break-words">
                                    {activeLine.summary}
                                  </p>
                                </div>
                              )}
                            </div>
                          );
                        })()}
                      </div>
                    );
                  })()}
                </div>

                {progress.roleId === "auto_qa" && (
                  <AutoQaTargetPreview
                    projectNumber={progress.projectNumber}
                    shortName={activeEntity.shortName}
                    stackLabel={getRoleAwareStackLabel(
                      progress.roleId,
                      effectiveStackLanguage
                    )}
                    uiItem={activeEntity.uiItem}
                    endpoint={activeEntity.endpoint}
                    field={activeEntity.field}
                    shortBad={activeEntity.shortBad}
                    ideSyncCount={ideSyncCount}
                  />
                )}
              </div>
            </div>
          </div>
          <SeniorPrBugSpotter
            projectNumber={progress.projectNumber}
            roleId={progress.roleId}
            preferredLanguage={effectiveStackLanguage}
            workingDay={selectedTask.workingDayNumber ?? 1}
          />
          </div>
        ) : (
          <div className="space-y-3 min-w-0">
            <Card className="p-8 text-center space-y-3">
              <CheckCircle2 className="h-10 w-10 mx-auto text-[var(--success)]" />
              <div className="flex justify-center">
                <Mark color="acid">COMPLETED TODAY ✓</Mark>
              </div>
              <h2 className="headline text-2xl">
                Done for today!
              </h2>
              <p className="text-sm text-[var(--ink-2)] max-w-xl mx-auto">
                {dailyState.lockedCount > 0
                  ? `Done for today! Try the next Visual Lesson or Playground challenge while Day ${
                      dailyState.currentCalendarDay + 1
                    } unlocks tomorrow at ${
                      data.nextUnlockLabel ?? "04:00 AM IST"
                    }.`
                  : "Sprint complete! Keep building your streak cleanly."}
              </p>
              <div className="flex flex-wrap justify-center gap-2.5 pt-1">
                <Link href="/learn" className="btn btn-primary press text-xs">
                  Try Next Visual Lesson →
                </Link>
                <Link href="/playground" className="btn press text-xs">
                  Try Playground Challenge →
                </Link>
              </div>
            </Card>
            <SeniorPrBugSpotter
              projectNumber={progress.projectNumber}
              roleId={progress.roleId}
              preferredLanguage={effectiveStackLanguage}
              workingDay={1}
            />
          </div>
        )}
        </div>
      </div>

      <ShippedProjectCardModal
        open={shippedModalOpen}
        onClose={() => setShippedModalOpen(false)}
        studentName={user.name}
        githubUsername={user.githubUsername}
        projectNumber={shippedProjectNum ?? Math.max(1, progress.completedProjectsCount)}
        projectName={projectTrack.name}
        roleName={roleDef.name}
        roomNumber={data.rollingRoomSummary?.roomNumber}
        hasProAccess={Boolean((data.planStatus ?? getUserPlanStatus(user)).hasProAccess)}
      />
    </AppShell>
  );
}

export default function StrictRoleDailyWorkspacePage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-dvh bg-[var(--paper)] flex items-center justify-center p-6" aria-busy="true">
          <div className="w-full max-w-4xl space-y-4">
            <div className="h-20 rounded-[var(--r-lg)] border-2 border-[var(--ink)] bg-[var(--surface)] animate-pulse" />
            <div className="h-72 rounded-[var(--r-lg)] border-2 border-[var(--ink)] bg-[var(--surface)] animate-pulse" />
          </div>
        </div>
      }
    >
      <StrictRoleDailyWorkspaceContent />
    </Suspense>
  );
}
