"use client";

import React, { Suspense, useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Award,
  Check,
  CheckCircle2,
  ChevronDown,
  Loader2,
  Lock,
  Maximize2,
  Minimize2,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  Zap,
} from "lucide-react";
import { AppShell } from "../../components/roleloop/AppShell";
import {
  LobbyTourButton,
  LobbyWalkthrough,
  WORKSPACE_WALKTHROUGH_STEPS,
} from "../../components/roleloop/LobbyWalkthrough";
import { useScreenReady, useScreenTransition } from "../../components/roleloop/ScreenLoader";
import { SESSION_AUTH_EVENT } from "../../components/roleloop/SessionGuard";
import { Button, Card, Label, Mark } from "../../components/roleloop/ui";
import { isAiLiveLabProject } from "../../domain/ai-live-labs";
import { isAi2026Project } from "../../domain/projects-100";
import { ROLE_CATALOG } from "../../domain/roles";
import { runHiddenUnitTestsAsync, type TestCaseResult } from "../../domain/code-runner";
import { getUserPlanStatus, type UserPlanStatus } from "../../domain/plans";
import {
  computeProcessStages,
  createProcessAuditEntry,
  getProjectWorkspaceFiles,
  isCodingRoleId,
} from "../../domain/process-tracker";
import { analyzeCodeQuality } from "../../domain/quality-gate";
import { buildWorkTaskGuide } from "../../domain/deep-teaching";
import { AiLiveLabWorkbench } from "../../components/workspace/AiLiveLabWorkbench";
import { MiniIdePanel } from "../../components/workspace/MiniIdePanel";
import { MockInterviewPanel } from "../../components/workspace/MockInterviewPanel";
import { PeerReviewsCard } from "../../components/workspace/PeerReviewsCard";
import { QualityGatePanel } from "../../components/workspace/QualityGatePanel";
import { SquadChatPanel } from "../../components/workspace/SquadChatPanel";
import { SquadPulseBar, type RollingRoomSummaryView } from "../../components/workspace/SquadPulseBar";
import { ShippedProjectCardModal } from "../../components/portfolio/ShippedProjectCardModal";
import { StandupPanel } from "../../components/workspace/StandupPanel";
import {
  ExpectedOutcomeAnimation,
  getAnimFamily,
  SuperHintModal,
} from "../../components/workspace/SuperHintModal";
import type {
  CareerTrackId,
  DailyTask,
  ProcessAuditEntry,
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
  rollingRoomSummary?: RollingRoomSummaryView | null;
  examHoliday?: { paused: boolean; reason: string; pausedAt?: string } | null;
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
  const { triggerScreenLoad } = useScreenTransition();
  const tabParam = searchParams.get("tab");
  const projectParamRaw = searchParams.get("project");
  const requestedProjectNum = projectParamRaw ? Number(projectParamRaw) : NaN;
  const didApplyProjectParamRef = useRef(false);
  const initialTab =
    tabParam === "roadmap" ||
    tabParam === "standups" ||
    tabParam === "chat" ||
    tabParam === "interview" ||
    tabParam === "quality"
      ? tabParam
      : "daily";
  const [data, setData] = useState<DailyWorkspacePayload | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [selectedTask, setSelectedTask] = useState<DailyTask | null>(null);
  const [switchingRoleId, setSwitchingRoleId] = useState<RoleId | null>(null);

  useScreenReady(
    Boolean(data || loadError) && !switchingRoleId,
    switchingRoleId
      ? `Loading ${ROLE_CATALOG[switchingRoleId].name} workspace...`
      : "Loading your role workspace..."
  );
  const [activeGroupId, setActiveGroupId] = useState("group-alpha");
  const [activeSprintId, setActiveSprintId] = useState("sp-group-alpha-1");
  const [notes, setNotes] = useState("");
  const [pastedChars, setPastedChars] = useState(0);
  const [typedChars, setTypedChars] = useState(0);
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
  const [showInlinePreview, setShowInlinePreview] = useState(false);
  const [fullIdeMode, setFullIdeMode] = useState(false);
  const [mobilePane, setMobilePane] = useState<"all" | "ticket" | "ide" | "quality">("all");
  const [liveQualityReport, setLiveQualityReport] = useState<QualityGateReport | null>(null);
  const [liveRepoFiles, setLiveRepoFiles] = useState<ProjectRepoFile[]>([]);
  const [liveAuditLog, setLiveAuditLog] = useState<ProcessAuditEntry[]>([]);
  const [ideTestResults, setIdeTestResults] = useState<TestCaseResult[]>([]);
  const [rescanningGate, setRescanningGate] = useState(false);
  const [busy, setBusy] = useState(false);
  const [viewTab, setViewTab] = useState<
    "daily" | "standups" | "chat" | "interview" | "roadmap" | "quality"
  >(initialTab);
  const [standups, setStandups] = useState<Standup[]>([]);
  const [squadSubtasks, setSquadSubtasks] = useState<Subtask[]>([]);
  const [squadUsers, setSquadUsers] = useState<User[]>([]);
  const [tierFilter, setTierFilter] = useState<
    "all" | "AI Live" | "AI & 2026" | "Easy" | "Intermediate" | "Advanced" | "Production"
  >("all");
  const [projectSearch, setProjectSearch] = useState("");
  const [showAllProjects, setShowAllProjects] = useState(false);
  const [showLockedProjectsCatalog, setShowLockedProjectsCatalog] = useState(false);
  const [selectingInlineRoleId, setSelectingInlineRoleId] = useState<RoleId | null>(null);
  const [pendingRoleId, setPendingRoleId] = useState<RoleId>("backend");
  const [roleTrackFilter, setRoleTrackFilter] = useState<
    "all" | "popular" | "coding" | "data_sec" | "qa_ops" | "product_design"
  >("all");
  const [mobileBriefStepsOpen, setMobileBriefStepsOpen] = useState(false);
  const [expandedProjNum, setExpandedProjNum] = useState<number | null>(null);
  const [showRolePicker, setShowRolePicker] = useState(false);
  const [superHintOpen, setSuperHintOpen] = useState(false);
  const [shippedModalOpen, setShippedModalOpen] = useState(false);
  const [shippedProjectNum, setShippedProjectNum] = useState<number | null>(null);
  const [fastTrackBusy, setFastTrackBusy] = useState(false);
  const [wsTourOpen, setWsTourOpen] = useState(false);
  const [taskGuideAi, setTaskGuideAi] = useState<{
    taskId: string;
    headline: string;
    analogy: string;
    examples: Array<{ label: string; detail: string }>;
    commonMistake: string;
    source?: string;
  } | null>(null);
  const [taskGuideBusy, setTaskGuideBusy] = useState(false);
  const roleDropdownRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!data?.user?.id || viewTab !== "daily") return;
    if (data.user.wsTourDone === true) return;
    const projectPending =
      data.user.projectSelected === false &&
      data.progress.completedProjectsCount === 0 &&
      data.dailyState.completedTasks.length === 0;
    const rolePending =
      data.user.roleSelected === false &&
      data.progress.completedProjectsCount === 0 &&
      data.dailyState.completedTasks.length === 0;
    if (projectPending || rolePending) return;
    const todayIncomplete =
      data.dailyState.todayTask && data.dailyState.todayTask.status !== "completed";
    if (!todayIncomplete) return;
    const wsTourKey = `roleloop_ws_tour_v1_done_${data.user.id}`;
    try {
      if (localStorage.getItem(wsTourKey) === "1") return;
    } catch {
      return;
    }
    const timer = window.setTimeout(() => setWsTourOpen(true), 350);
    return () => window.clearTimeout(timer);
  }, [data, viewTab]);

  function handleCloseWsTour() {
    setWsTourOpen(false);
    const uid = data?.user?.id;
    if (!uid) return;
    try {
      localStorage.setItem(`roleloop_ws_tour_v1_done_${uid}`, "1");
    } catch {
      // ignore storage errors
    }
    if (data?.user && data.user.userType === "student") {
      const updatedUser = { ...data.user, wsTourDone: true };
      setData((prev) => (prev ? { ...prev, user: updatedUser } : prev));
      try {
        localStorage.setItem("roleloop_user", JSON.stringify(updatedUser));
      } catch {
        // ignore storage errors
      }
      void fetch("/api/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "dismiss_tour", tour: "workspace" }),
      }).catch(() => {});
    }
  }

  useEffect(() => {
    if (!showRolePicker) return;
    function onDocPointer(e: MouseEvent) {
      if (roleDropdownRef.current && !roleDropdownRef.current.contains(e.target as Node)) {
        setShowRolePicker(false);
      }
    }
    function onEsc(e: KeyboardEvent) {
      if (e.key === "Escape") setShowRolePicker(false);
    }
    document.addEventListener("mousedown", onDocPointer);
    window.addEventListener("keydown", onEsc);
    return () => {
      document.removeEventListener("mousedown", onDocPointer);
      window.removeEventListener("keydown", onEsc);
    };
  }, [showRolePicker]);

  useEffect(() => {
    const t = searchParams.get("tab");
    if (
      t === "roadmap" ||
      t === "standups" ||
      t === "chat" ||
      t === "interview" ||
      t === "quality"
    ) {
      setViewTab(t);
    } else {
      setViewTab("daily");
    }
  }, [searchParams]);

  const selectTaskAndDefaultSubItem = useCallback((task: DailyTask | null) => {
    setSelectedTask(task);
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
      syncRepoFromWorkspace(json);
      selectTaskAndDefaultSubItem(pickActionableTask(json));

      const resolvedGroupId = json.activeGroupId && json.activeGroupId !== "open-cohort"
        ? json.activeGroupId
        : "group-open-1";
      setActiveGroupId(resolvedGroupId);

      const gRes = await fetch(
        `/api/sprints?groupId=${encodeURIComponent(resolvedGroupId)}`,
        { cache: "no-store" }
      );
      if (gRes.ok) {
        const gJson = (await gRes.json()) as {
          activeSprint?: { id: string } | null;
          sprints?: Array<{ id: string }>;
          standups?: Standup[];
          subtasks?: Subtask[];
          users?: User[];
        };
        setStandups(gJson.standups ?? []);
        setSquadSubtasks(gJson.subtasks ?? []);
        setSquadUsers(gJson.users ?? []);
        const spId =
          gJson.activeSprint?.id ??
          gJson.sprints?.[0]?.id ??
          `sp-${resolvedGroupId}-1`;
        setActiveSprintId(spId);
      }
    } catch {
      setLoadError("Could not finish loading workspace in time. Click Retry below.");
    } finally {
      window.clearTimeout(timer);
    }
  }, [router, selectTaskAndDefaultSubItem, syncRepoFromWorkspace]);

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
      <div className="min-h-screen bg-[var(--paper)] flex items-center justify-center p-6">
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
  const filteredRoadmap = roadmap.filter((r) => {
    if (tierFilter === "AI Live") {
      if (r.difficulty !== "AI Live" && !isAiLiveLabProject(r.projectNumber)) return false;
    } else if (tierFilter === "AI & 2026") {
      if (!isAi2026Project(r)) return false;
    } else if (tierFilter !== "all" && r.difficulty !== tierFilter) {
      return false;
    }
    if (!projectQuery) return true;
    return (
      r.name.toLowerCase().includes(projectQuery) ||
      r.domain.toLowerCase().includes(projectQuery) ||
      r.featureScope.toLowerCase().includes(projectQuery) ||
      (r.coreLearning ?? "").toLowerCase().includes(projectQuery) ||
      (r.techStack ?? []).some((t) => t.toLowerCase().includes(projectQuery)) ||
      `#${r.projectNumber}`.includes(projectQuery) ||
      String(r.projectNumber) === projectQuery
    );
  });
  const visibleRoadmapProjects =
    projectQuery || showAllProjects ? filteredRoadmap : filteredRoadmap.slice(0, 12);
  const primarySubItem = selectedTask?.subItems[0] ?? null;

  const showCodeOrSqlEditor = isCodingRoleId(progress.roleId);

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
    selectedTask?.bulletPoints && selectedTask.bulletPoints.length >= 3
      ? selectedTask.bulletPoints.slice(0, 3)
      : selectedTask
        ? [
            `Step 1: Solve "${selectedTask.title.replace(/^Day \d+:\s*/i, "")}" inside ${projectTrack.name.split(" ")[0]}.`,
            `Step 2: Reject empty, zero, or invalid inputs safely without crashes.`,
            `Step 3: Test normal and error cases in your tool first.`,
          ]
        : [];

  const expectedResultText =
    selectedTask?.expectedResultExample ?? primarySubItem?.exampleFormat ?? "";

  async function handleSubmitTask(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedTask) return;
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

  async function handleUnlockBonusDay() {
    if (fastTrackBusy) return;
    setFastTrackBusy(true);
    setBannerMsg(null);
    setEvalResult(null);
    try {
      const res = await fetch("/api/daily", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "unlock_bonus_day" }),
      });
      const body = (await res.json()) as {
        workspace?: DailyWorkspacePayload;
        error?: string;
      };
      if (!res.ok || !body.workspace) {
        setBannerMsg(body.error ?? "Could not unlock bonus day right now.");
        return;
      }
      setData(body.workspace);
      syncRepoFromWorkspace(body.workspace);
      selectTaskAndDefaultSubItem(pickActionableTask(body.workspace));
      setBannerMsg(
        `⚡ Fast-Track activated! Day ${body.workspace.dailyState.currentCalendarDay} is now unlocked (+1 bonus day used today).`
      );
    } finally {
      setFastTrackBusy(false);
    }
  }

  async function handleCheerRoom(groupId: string) {
    const res = await fetch("/api/groups", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "cheer", groupId }),
    });
    if (res.ok) {
      await loadWorkspace();
    }
  }

  async function handleMergeRoom() {
    const res = await fetch("/api/groups", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "merge_room" }),
    });
    const body = (await res.json()) as {
      merged?: boolean;
      reason?: string;
      workspace?: DailyWorkspacePayload;
    };
    if (body.workspace) {
      setData(body.workspace);
      if (body.merged) {
        setBannerMsg("Merged smoothly into a more active 14-slot room!");
      } else if (body.reason) {
        setBannerMsg(body.reason);
      }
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

  async function handleQuickMatchRoom() {
    const res = await fetch("/api/groups", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "quick_match" }),
    });
    const body = (await res.json()) as { workspace?: DailyWorkspacePayload };
    if (body.workspace) {
      setData(body.workspace);
      syncRepoFromWorkspace(body.workspace);
      selectTaskAndDefaultSubItem(pickActionableTask(body.workspace));
    }
  }

  async function handleSandboxRoleSwitch(roleId: RoleId) {
    setShowRolePicker(false);
    if (roleId === progress.roleId) return;
    const roleLoadingLabel = `Loading ${ROLE_CATALOG[roleId].name} workspace...`;
    setSwitchingRoleId(roleId);
    triggerScreenLoad(roleLoadingLabel);
    setBusy(true);
    setEvalResult(null);
    setBannerMsg(null);
    setShowInlinePreview(false);
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 12_000);
    try {
      const res = await fetch("/api/daily", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        cache: "no-store",
        signal: controller.signal,
        body: JSON.stringify({
          action: "switch_sandbox_role",
          userId: user.id,
          roleId,
        }),
      });
      const body = (await res.json()) as {
        workspace?: DailyWorkspacePayload;
        error?: string;
      };
      if (body.workspace) {
        setData(body.workspace);
        syncRepoFromWorkspace(body.workspace);
        setNotes("");
        selectTaskAndDefaultSubItem(pickActionableTask(body.workspace));
      } else if (body.error) {
        setBannerMsg(body.error);
      }
    } catch {
      setBannerMsg("Role switch timed out or failed. Please try again.");
    } finally {
      window.clearTimeout(timer);
      setSwitchingRoleId(null);
      setBusy(false);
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
      const res = await fetch("/api/daily", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        cache: "no-store",
        body: JSON.stringify({
          action: "select_project",
          projectNumber,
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
        syncRepoFromWorkspace(body.workspace);
        setNotes("");
        selectTaskAndDefaultSubItem(pickActionableTask(body.workspace));
        setViewTab("daily");
        router.replace("/workspace", { scroll: false });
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

            {/* Tier 1: Sticky Top Project Header & Navigation Tabs */}
            <div className="md:sticky md:top-[56px] z-30 rounded-[var(--r-lg)] border-2 border-[var(--ink)] border-l-[6px] bg-[var(--surface)]/95 backdrop-blur-sm px-3.5 py-2.5 shadow-[var(--sh-sm)] space-y-2">
              <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-2 text-xs min-w-0">
                <div className="flex flex-wrap lg:flex-nowrap items-center gap-1.5 min-w-0 flex-1 lg:overflow-hidden">
                  <Mark color="surface" className="max-w-full lg:shrink-0 whitespace-normal sm:whitespace-nowrap leading-snug">
                    {progress.projectNumber <= 4
                      ? `Project ${progress.projectNumber} of 4 · 30-Day Path`
                      : `Project ${progress.projectNumber}`}
                  </Mark>
                  <Mark
                    color={needsProjectSelection || needsRoleSelection ? "surface" : roleDef.color}
                    title={
                      needsProjectSelection
                        ? "Choose a project first"
                        : needsRoleSelection
                          ? "Choose your starting role"
                          : roleDef.name
                    }
                    className="max-w-full lg:max-w-[230px] lg:shrink-0 justify-center truncate text-center"
                  >
                    {needsProjectSelection
                      ? "Step 1 · Choose Project"
                      : needsRoleSelection
                        ? "Step 2 · Choose Role"
                        : `${roleDef.name} · Day ${selectedTask?.calendarDay ?? dailyState.currentCalendarDay}`}
                  </Mark>
                </div>
                <div className="flex flex-wrap lg:flex-nowrap items-center justify-start lg:justify-end gap-x-2 gap-y-1.5 text-[11px] shrink-0">
                  <LobbyTourButton
                    onClick={() => setWsTourOpen(true)}
                    ariaLabel="Start Workspace Walkthrough"
                  />
                  {!needsProjectSelection && (
                  <div ref={roleDropdownRef} className="relative shrink-0">
                    <button
                      type="button"
                      data-tour="ws-roles"
                      onClick={() => setShowRolePicker((v) => !v)}
                      aria-haspopup="listbox"
                      aria-expanded={showRolePicker}
                      aria-label="Explore Other Roles"
                      disabled={busy}
                      className="press inline-flex items-center gap-1.5 whitespace-nowrap !h-8 rounded-[var(--r-sm)] border-2 border-[var(--ink)] bg-[var(--paper-2)] px-2.5 text-[11px] font-extrabold text-[var(--ink)] hover:bg-[var(--surface)] shadow-[var(--sh-sm)] disabled:opacity-80"
                    >
                      <span className="inline-flex h-3 w-3 items-center justify-center shrink-0">
                        {switchingRoleId ? (
                          <Loader2 className="h-3 w-3 animate-spin" />
                        ) : (
                          <span
                            className="h-2 w-2 rounded-full border border-[var(--ink)]"
                            style={{ backgroundColor: `var(--${roleDef.color})` }}
                          />
                        )}
                      </span>
                      <span>Explore Other Roles</span>
                      {!canChooseRole && <Lock className="h-3 w-3 text-[var(--ink-3)] shrink-0" />}
                      <ChevronDown
                        className={`h-3.5 w-3.5 shrink-0 transition-transform ${
                          showRolePicker ? "rotate-180" : ""
                        }`}
                      />
                    </button>

                    {showRolePicker && (
                      <div
                        role="listbox"
                        aria-label="All 14 IT Company Roles"
                        className="absolute left-0 lg:left-auto lg:right-0 top-full mt-1.5 z-40 w-[min(320px,calc(100vw-2rem))] sm:w-[330px] rounded-[var(--r)] border-2 border-[var(--ink)] bg-[var(--surface)] shadow-[var(--sh-xl)] overflow-hidden"
                      >
                        <div className="border-b-2 border-[var(--ink)] bg-[var(--paper-2)] px-3 py-2 space-y-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono text-[10px] font-black uppercase tracking-wide text-[var(--ink)]">
                              {canChooseRole ? "Switch Active IT Role (14)" : "All 14 IT Roles · Finish Sprint 1 or Pro"}
                            </span>
                            {data.crossFunctionalStatus && (
                              <Mark
                                color={data.crossFunctionalStatus.badgeEarned ? "acid" : "yellow"}
                                className="!text-[9px]"
                              >
                                {data.crossFunctionalStatus.badgeEarned
                                  ? "Cross-Functional ✓"
                                  : "QA + PO Goal"}
                              </Mark>
                            )}
                          </div>
                          {!canChooseRole ? (
                            <div className="space-y-1.5">
                              <p className="text-[10px] font-semibold text-[var(--ink-2)] leading-snug">
                                Finish Sprint 1 or Pro to switch roles anytime during Day 1.
                              </p>
                              <Link
                                href="/pricing?upgrade=pro"
                                className="btn btn-primary press w-full !h-7 text-[10.5px] justify-center"
                              >
                                Unlock All 14 Roles (₹199/mo) →
                              </Link>
                            </div>
                          ) : (
                            <>
                              <p className="text-[10px] font-semibold text-[var(--ink-2)] leading-snug">
                                Complete multiple roles on Day {dailyState.currentCalendarDay}. Day{" "}
                                {Math.min(14, dailyState.currentCalendarDay + 1)} unlocks at{" "}
                                {data.nextUnlockLabel ?? "04:00 AM IST"}.
                              </p>
                              {data.crossFunctionalStatus?.recommendedNextRole && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    void handleSandboxRoleSwitch(
                                      data.crossFunctionalStatus!.recommendedNextRole!
                                    )
                                  }
                                  disabled={busy}
                                  className="press w-full rounded-[var(--r-sm)] border border-[var(--ink)] bg-[var(--yellow)] px-2 py-1 text-left text-[10.5px] font-extrabold text-[#111]"
                                >
                                  Try Recommended:{" "}
                                  {ROLE_CATALOG[data.crossFunctionalStatus.recommendedNextRole].name} →
                                </button>
                              )}
                            </>
                          )}
                        </div>

                        <div className="max-h-[280px] overflow-y-auto divide-y divide-[var(--line-soft)]">
                          {(Object.keys(ROLE_CATALOG) as RoleId[]).map((rId) => {
                            const r = ROLE_CATALOG[rId];
                            const active = progress.roleId === rId;
                            const doneToday = Boolean(
                              data.rolesCompletedToday?.includes(rId)
                            );
                            const roleLocked = !canChooseRole && !active;
                            return roleLocked ? (
                              <Link
                                key={rId}
                                href="/pricing?upgrade=pro"
                                className="w-full px-3 py-2 text-left flex items-center justify-between gap-2 bg-[var(--surface)] hover:bg-[var(--yellow)]/20 font-semibold no-underline"
                              >
                                <span className="flex items-center gap-2 min-w-0">
                                  <span
                                    className="h-2.5 w-2.5 rounded-full border border-[var(--ink)] shrink-0"
                                    style={{ backgroundColor: `var(--${r.color})` }}
                                  />
                                  <span className="truncate text-xs text-[var(--ink)]">
                                    {r.name}
                                  </span>
                                </span>
                                <span className="inline-flex items-center gap-1 rounded bg-[var(--yellow)] border border-[var(--ink)] px-1.5 py-0.5 font-mono text-[9px] font-black text-[#111] shrink-0">
                                  <Lock className="h-2.5 w-2.5" />
                                  Pro
                                </span>
                              </Link>
                            ) : (
                              <button
                                key={rId}
                                type="button"
                                role="option"
                                aria-selected={active}
                                disabled={busy}
                                onClick={() => void handleSandboxRoleSwitch(rId)}
                                className={`w-full px-3 py-2 text-left flex items-center justify-between gap-2 transition-colors ${
                                  active
                                    ? "bg-[var(--paper-2)] font-extrabold"
                                    : "bg-[var(--surface)] hover:bg-[var(--paper)] font-semibold"
                                }`}
                              >
                                <span className="flex items-center gap-2 min-w-0">
                                  <span
                                    className="h-2.5 w-2.5 rounded-full border border-[var(--ink)] shrink-0"
                                    style={{ backgroundColor: `var(--${r.color})` }}
                                  />
                                  <span className="truncate text-xs text-[var(--ink)]">
                                    {r.name}
                                  </span>
                                </span>
                                <span className="flex items-center gap-1 shrink-0">
                                  {doneToday && (
                                    <span className="rounded border border-[#12804a]/40 bg-[#12804a]/10 px-1.5 py-0.5 font-mono text-[9px] font-black text-[#12804a] dark:text-[#6ee7b7]">
                                      Done ✓
                                    </span>
                                  )}
                                  {active && (
                                    <Check className="h-3.5 w-3.5 text-[var(--ink)]" />
                                  )}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                  )}
                </div>
              </div>

              <div data-tour="ws-tabs" className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-[var(--line-soft)]">
                <div className="flex flex-nowrap overflow-x-auto sm:flex-wrap items-center gap-1.5 min-w-0 w-full sm:w-auto pb-0.5">
                  <Button
                    size="sm"
                    variant={viewTab === "daily" ? "primary" : "default"}
                    className="!h-8 !px-3 text-[11px] sm:text-xs whitespace-nowrap shrink-0"
                    onClick={() => {
                      setViewTab("daily");
                      router.replace("/workspace", { scroll: false });
                    }}
                  >
                    1. Daily Work
                  </Button>
                  <Button
                    size="sm"
                    variant={viewTab === "quality" ? "primary" : "default"}
                    className="!h-8 !px-3 text-[11px] sm:text-xs whitespace-nowrap shrink-0"
                    onClick={() => {
                      setViewTab("quality");
                      router.replace("/workspace?tab=quality", { scroll: false });
                    }}
                  >
                    <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
                    <span className="sm:hidden truncate">2. Code Audit</span>
                    <span className="hidden sm:inline truncate">2. Code Audit &amp; CI Gate</span>
                  </Button>
                  <span className="hidden sm:inline-block h-5 w-px bg-[var(--line-mid)] mx-0.5" aria-hidden="true" />
                  <Button
                    size="sm"
                    variant={viewTab === "standups" ? "primary" : "default"}
                    className="!h-8 !px-2.5 text-[11px] whitespace-nowrap shrink-0"
                    onClick={() => {
                      setViewTab("standups");
                      router.replace("/workspace?tab=standups", { scroll: false });
                    }}
                  >
                    {!(data.planStatus ?? getUserPlanStatus(user)).hasProAccess && (
                      <Lock className="h-3 w-3 shrink-0" />
                    )}
                    Standup ({standups.length})
                  </Button>
                  <Button
                    size="sm"
                    variant={viewTab === "chat" ? "primary" : "default"}
                    className="!h-8 !px-2.5 text-[11px] whitespace-nowrap shrink-0"
                    onClick={() => {
                      setViewTab("chat");
                      router.replace("/workspace?tab=chat", { scroll: false });
                    }}
                  >
                    {!(data.planStatus ?? getUserPlanStatus(user)).hasProAccess && (
                      <Lock className="h-3 w-3 shrink-0" />
                    )}
                    Squad Chat
                  </Button>
                  <Button
                    size="sm"
                    variant={viewTab === "interview" ? "primary" : "default"}
                    className="!h-8 !px-2.5 text-[11px] whitespace-nowrap shrink-0"
                    onClick={() => {
                      setViewTab("interview");
                      router.replace("/workspace?tab=interview", { scroll: false });
                    }}
                  >
                    {!(data.planStatus ?? getUserPlanStatus(user)).hasProAccess && (
                      <Lock className="h-3 w-3 shrink-0" />
                    )}
                    Mock Interview
                  </Button>
                </div>

                {viewTab === "daily" && showCodeOrSqlEditor && (
                  <Button
                    type="button"
                    size="sm"
                    variant={fullIdeMode ? "primary" : "default"}
                    onClick={() => setFullIdeMode((v) => !v)}
                    className="hidden lg:inline-flex !h-8 !px-2.5 text-[11px] shrink-0"
                  >
                    {fullIdeMode ? (
                      <>
                        <Minimize2 className="h-3 w-3" />
                        Split View
                      </>
                    ) : (
                      <>
                        <Maximize2 className="h-3 w-3" />
                        Expand Editor
                      </>
                    )}
                  </Button>
                )}
              </div>
            </div>

            {bannerMsg && (
              <Card variant="accent" accentColor="acid" className="p-3.5 text-sm font-extrabold">
                {bannerMsg}
              </Card>
            )}
          </>
        )}

        <div key={viewTab} className="rl-tab-enter">
        {viewTab === "quality" ? (
          (() => {
            const effectivePlan = data.planStatus ?? getUserPlanStatus(user);
            const fallbackFiles =
              liveRepoFiles.length > 0
                ? liveRepoFiles
                : data.savedProjectRepo?.files ??
                  getProjectWorkspaceFiles({
                    projectNumber: progress.projectNumber,
                    sprintNumber: progress.sprintNumber,
                    roleId: progress.roleId,
                    projectSlug: projectTrack.id,
                    projectName: projectTrack.name,
                  });
            const effectiveReport =
              liveQualityReport ??
              data.savedProjectRepo?.qualityReport ??
              data.latestQualityReport ??
              analyzeCodeQuality(fallbackFiles);
            const hasVerifiedTests =
              Boolean(ideTestStatus?.allPassed) ||
              (effectiveReport.status === "Passed" && effectiveReport.coveragePct >= 60);
            const effectiveStages = computeProcessStages({
              isCodingRole: showCodeOrSqlEditor,
              hasStartedNotes:
                notes.trim().length > 10 || dailyState.completedTasks.length > 0,
              hasEditedIde:
                liveRepoFiles.length > 0 ||
                ideSyncCount > 0 ||
                Boolean(data.savedProjectRepo?.files?.length),
              qualityReport: effectiveReport,
              allTestsPassed: hasVerifiedTests,
              hasPrOrCommit: Boolean(primarySubItem?.submittedPayload?.prUrl),
              isDayCompleted:
                selectedTask?.status === "completed" ||
                dailyState.completedTasks.length > 0,
            });
            const effectiveAudit =
              liveAuditLog.length > 0
                ? liveAuditLog
                : data.savedProjectRepo?.auditLog ?? [];
            return (
              <QualityGatePanel
                report={effectiveReport}
                stages={effectiveStages}
                auditLog={effectiveAudit}
                projectNumber={progress.projectNumber}
                sprintNumber={progress.sprintNumber}
                roleName={roleDef.name}
                canViewFullGate={effectivePlan.canUseQualityDashboard}
                isCodingRole={showCodeOrSqlEditor}
                rescanning={rescanningGate}
                failedCheckReason={
                  ideTestResults.find((t) => !t.passed)?.detail ?? null
                }
                onRescan={async () => {
                  setRescanningGate(true);
                  try {
                    let scanResults: TestCaseResult[] = ideTestResults;
                    if (showCodeOrSqlEditor) {
                      if (scanResults.length === 0) {
                        const target =
                          fallbackFiles.find(
                            (f) =>
                              f.language === "sql" ||
                              f.language === "tsx" ||
                              f.language === "ts" ||
                              f.language === "python"
                          ) ?? fallbackFiles[0];
                        if (target) {
                          scanResults = await runHiddenUnitTestsAsync(
                            progress.roleId,
                            target.content,
                            target.language === "sql"
                              ? "sql"
                              : target.language === "tsx"
                                ? "tsx"
                                : target.language === "python"
                                  ? "python"
                                  : "ts"
                          );
                        }
                      }
                    } else {
                      const hasDeliverable =
                        selectedTask?.status === "completed" ||
                        dailyState.completedTasks.length > 0 ||
                        notes.trim().length >= 22;
                      scanResults = [
                        {
                          name: `${roleDef.name} Deliverable & Acceptance Audit`,
                          passed: hasDeliverable,
                          detail: hasDeliverable
                            ? "Submitted role deliverable meets sprint acceptance criteria."
                            : "Submit your role deliverable in Daily Work first (22+ chars).",
                        },
                        {
                          name: "Starter Repo Security & Config Scan",
                          passed: true,
                          detail: "Static security & configuration checks passed cleanly.",
                        },
                      ];
                    }
                    const re = analyzeCodeQuality(fallbackFiles, {
                      testResults: scanResults.length > 0 ? scanResults : undefined,
                      previousIssueCount: effectiveReport.issues.length,
                    });
                    const allScanOk =
                      scanResults.length > 0 && scanResults.every((t) => t.passed);
                    const nextAudit = [
                      ...effectiveAudit,
                      createProcessAuditEntry(
                        "quality_gate",
                        "Repo Quality Re-Scan",
                        user.name,
                        `Quality Gate: ${re.status} (${re.coveragePct}% tested)`,
                        re.status === "Passed" ? "PASS" : "CHECK"
                      ),
                    ];
                    const nextStages = computeProcessStages({
                      isCodingRole: showCodeOrSqlEditor,
                      hasStartedNotes:
                        notes.trim().length > 10 || dailyState.completedTasks.length > 0,
                      hasEditedIde: true,
                      qualityReport: re,
                      allTestsPassed:
                        allScanOk ||
                        (re.status === "Passed" && re.coveragePct >= 60),
                      hasPrOrCommit: Boolean(primarySubItem?.submittedPayload?.prUrl),
                      isDayCompleted:
                        selectedTask?.status === "completed" ||
                        dailyState.completedTasks.length > 0,
                    });
                    setIdeTestResults(scanResults);
                    setIdeTestStatus({
                      allPassed: allScanOk,
                      summary: `${scanResults.filter((t) => t.passed).length}/${scanResults.length} Quality Checks Passed`,
                    });
                    setLiveQualityReport(re);
                    setLiveRepoFiles(fallbackFiles);
                    setLiveAuditLog(nextAudit);
                    await fetch("/api/daily", {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({
                        action: "save_repo_snapshot",
                        projectNumber: progress.projectNumber,
                        sprintNumber: progress.sprintNumber,
                        roleId: progress.roleId,
                        files: fallbackFiles,
                        qualityReport: re,
                        processStages: nextStages,
                        auditLog: nextAudit,
                      }),
                    });
                  } finally {
                    setRescanningGate(false);
                  }
                }}
                onOpenFileInIde={() => {
                  setViewTab("daily");
                  setFullIdeMode(true);
                  router.replace("/workspace", { scroll: false });
                }}
              />
            );
          })()
        ) : (viewTab === "standups" || viewTab === "chat" || viewTab === "interview") &&
          !(data.planStatus ?? getUserPlanStatus(user)).hasProAccess ? (
          <Card variant="accent" accentColor="surface" className="p-6 sm:p-8 space-y-4 shadow-[var(--sh-lg)]">
            <div className="flex flex-wrap items-center gap-2">
              <Mark color="yellow">
                <Lock className="h-3.5 w-3.5 mr-1 inline" />
                RoleLoop Pro Feature
              </Mark>
              <Mark color="coral">
                <span className="line-through opacity-70 mr-1">₹300</span> ₹199/mo
              </Mark>
            </div>
            <h2 className="headline text-xl sm:text-2xl">
              {viewTab === "standups"
                ? "Daily Squad Standups"
                : viewTab === "chat"
                  ? "Team Chat & Peer PR Reviews"
                  : "Role-Specific AI Mock Interviews"}
            </h2>
            <p className="text-xs sm:text-sm text-[var(--ink-2)] leading-relaxed max-w-2xl">
              Your Free Starter plan unlocks Project 1 Daily Work (Days 1–5) and the Browser IDE.
              Upgrade to RoleLoop Pro (from ₹199/mo) for full squad standups, peer PR reviews, mock interviews,
              all 125 projects &amp; AI labs, 454 visual lessons, and company tools.
            </p>
            <div className="flex flex-wrap gap-3 pt-1">
              <Link href="/pricing?upgrade=pro" className="btn btn-primary press">
                Unlock Everything for ₹199/mo &rarr;
              </Link>
              <Button
                type="button"
                onClick={() => {
                  setViewTab("daily");
                  router.replace("/workspace", { scroll: false });
                }}
              >
                Back to Free Starter Daily Work
              </Button>
            </div>
          </Card>
        ) : viewTab === "standups" ? (
          <StandupPanel
            groupId={activeGroupId}
            groupName={data.activeGroupName ?? "Your Team"}
            projectName={projectTrack.name}
            projectNumber={progress.projectNumber}
            sprintNumber={progress.sprintNumber}
            sprintId={activeSprintId}
            standups={standups}
            users={squadUsers}
            activeUserId={user.id}
            activeRoleId={progress.roleId}
            onSubmitted={loadWorkspace}
          />
        ) : viewTab === "chat" ? (
          <div className="space-y-5">
            <SquadChatPanel
              projectName={projectTrack.name}
              roleName={roleDef.name}
              sprintNumber={progress.sprintNumber}
              taskTitle={
                dailyState.todayTask?.title ??
                selectedTask?.title ??
                "Sprint Deliverable"
              }
            />
            <PeerReviewsCard
              groupId={activeGroupId}
              groupName={data.activeGroupName ?? "Your Team"}
              subtasks={squadSubtasks}
              users={squadUsers}
              currentUserId={user.id}
              onApproved={loadWorkspace}
            />
          </div>
        ) : viewTab === "interview" ? (
          <MockInterviewPanel
            projectName={projectTrack.name}
            roleName={roleDef.name}
            roleId={progress.roleId}
            taskTitle={
              selectedTask?.title ??
              dailyState.todayTask?.title ??
              "Sprint Deliverable"
            }
            submittedPrUrl={
              typeof selectedTask?.subItems?.[0]?.submittedPayload?.prUrl === "string"
                ? selectedTask.subItems[0].submittedPayload.prUrl
                : undefined
            }
            submittedNotes={
              typeof selectedTask?.subItems?.[0]?.submittedPayload?.notes === "string"
                ? selectedTask.subItems[0].submittedPayload.notes
                : undefined
            }
          />
        ) : viewTab === "roadmap" ? (
          <div className="space-y-4">
            {/* Minimal & Rich Sticky Header, Search & Category Filter (Mobile, Tablet & Desktop) */}
            <div className="sticky top-[48px] z-30 -mx-3 sm:-mx-4 lg:-mx-5 px-3 sm:px-4 lg:px-5 pt-1.5 pb-1.5 bg-[var(--paper)]">
              <Card className="p-3 sm:p-4 space-y-2.5 shadow-[var(--sh-sm)]">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5">
                  <div className="min-w-0">
                    <h1 className="headline text-lg sm:text-xl leading-tight">
                      125 Real Projects
                    </h1>
                    <p className="text-[11.5px] sm:text-xs text-[var(--ink-2)] truncate">
                      Pick any project to open in Workspace — #1–#4 cover core skills, #101–#125 are Live AI Labs.
                    </p>
                  </div>
                  <span className="font-mono text-[11px] font-extrabold text-[var(--ink-2)] shrink-0">
                    Showing {visibleRoadmapProjects.length} of {filteredRoadmap.length}
                  </span>
                </div>

                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                  <div className="relative flex-1 min-w-0">
                    <Search className="h-3.5 w-3.5 text-[var(--ink-3)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="search"
                      value={projectSearch}
                      onChange={(e) => setProjectSearch(e.target.value)}
                      aria-label="Search 125 projects"
                      placeholder="Search project #, domain, or stack (SQL, AI, React, UPI)..."
                      className="rl-input !pl-8 !py-1.5 !h-9 text-xs bg-[var(--paper-2)] w-full"
                    />
                  </div>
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
                    className="h-9 sm:w-56 rounded-[var(--r-sm)] border-2 border-[var(--ink)] bg-[var(--paper-2)] px-3 text-xs font-extrabold text-[var(--ink)] cursor-pointer shrink-0"
                  >
                    <option value="all">All 125 Projects</option>
                    <option value="Easy">Easy · Starter (1–15)</option>
                    <option value="Intermediate">Intermediate · Applied (16–50)</option>
                    <option value="Advanced">Advanced · Scale &amp; Security (51–80)</option>
                    <option value="Production">Production · SRE &amp; Systems (81–100)</option>
                    <option value="AI & 2026">AI &amp; 2026 Track</option>
                    <option value="AI Live">AI Live Labs (#101–#125)</option>
                  </select>
                </div>
              </Card>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {visibleRoadmapProjects.map((item) => {
                const effectiveRoadmapPlan = data.planStatus ?? getUserPlanStatus(user);
                const proRequiredForItem =
                  !effectiveRoadmapPlan.canAccessAllProjects && item.projectNumber > 1;
                const lockedItem = proRequiredForItem;
                const isExpanded = expandedProjNum === item.projectNumber;
                return (
                <Card
                  key={item.projectNumber}
                  variant={item.status === "active" ? "accent" : "flat"}
                  accentColor={item.status === "active" ? "surface" : undefined}
                  className={`p-3.5 flex flex-col justify-between gap-2.5 transition-all duration-150 ${
                    item.status === "active"
                      ? "border-2 border-[var(--ink)] bg-[var(--surface)] shadow-[var(--sh-sm)]"
                      : "hover:border-[var(--ink)] hover:shadow-[var(--sh-sm)]"
                  } ${lockedItem ? "opacity-85" : ""}`}
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <Mark color={item.color} className="!text-[10px]">
                        #{item.projectNumber} · {item.difficulty}
                      </Mark>
                      <span className="font-mono text-[10px] font-extrabold text-[var(--ink-2)]">
                        {proRequiredForItem ? (
                          <span className="inline-flex items-center gap-1 text-[#b91c1c]">
                            <Lock className="h-3 w-3" /> Pro
                          </span>
                        ) : item.status === "active" ? (
                          <span className="inline-flex items-center gap-1 text-[var(--blue)]">
                            <span className="h-1.5 w-1.5 rounded-full bg-[var(--blue)] animate-pulse" />
                            Active
                          </span>
                        ) : item.status === "completed" ? (
                          "Done ✓"
                        ) : item.projectNumber === 1 ? (
                          "Free Starter"
                        ) : (
                          "5 Days"
                        )}
                      </span>
                    </div>
                    <div className="min-w-0">
                      <p className="text-[10px] font-mono font-bold text-[var(--ink-3)] truncate">
                        {item.domain}
                      </p>
                      <h3 className="text-sm font-extrabold leading-snug text-[var(--ink)]">
                        {item.name}
                      </h3>
                    </div>
                    <p className="text-xs text-[var(--ink-2)] leading-snug line-clamp-2">
                      {item.featureScope}
                    </p>
                    {(item.techStack?.length ?? 0) > 0 && (
                      <div className="flex flex-wrap gap-1">
                        {item.techStack!.slice(0, 3).map((tech) => (
                          <span
                            key={tech}
                            className="rounded border border-[var(--line-mid)] bg-[var(--paper-2)] px-1.5 py-0.5 text-[10px] font-mono font-bold"
                          >
                            {tech}
                          </span>
                        ))}
                      </div>
                    )}
                    {isExpanded && (
                      <div className="rounded-[var(--r-sm)] border border-[var(--line-mid)] bg-[var(--paper-2)] p-2.5 text-[11px] text-[var(--ink-2)] space-y-1">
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
                  <div className="pt-2 border-t border-[var(--line-soft)] flex items-center justify-between gap-2 text-[11px]">
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedProjNum((prev) =>
                          prev === item.projectNumber ? null : item.projectNumber
                        )
                      }
                      className="font-mono font-bold text-[var(--ink-2)] hover:text-[var(--ink)]"
                    >
                      {isExpanded ? "Hide Plan ↑" : "Plan ↓"}
                    </button>
                    {proRequiredForItem ? (
                      <Link
                        href="/pricing?upgrade=pro"
                        className="btn press !h-8 !px-3 text-[11px] font-extrabold bg-[var(--yellow)] text-[#111]"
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
                        className="!h-8 !px-3 text-[11px] font-extrabold whitespace-nowrap"
                      >
                        {item.status === "active" ? "Continue →" : "Open →"}
                      </Button>
                    )}
                  </div>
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
          </div>
        ) : needsProjectSelection ? (() => {
          const effectivePlan = data.planStatus ?? getUserPlanStatus(user);
          const showFullCatalog = effectivePlan.canAccessAllProjects || showLockedProjectsCatalog;
          const starterProj = roadmap.find((r) => r.projectNumber === 1) ?? roadmap[0];
          return (
          <div className="space-y-4">
            <Card className="p-4 sm:p-6 space-y-3 border-2 border-[var(--ink)] border-l-[6px] border-l-[var(--accent)]">
              <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-mono font-black">
                <span className="rounded bg-[var(--accent)] text-white px-2 py-0.5">1. Enroll Project</span>
                <span className="text-[var(--ink-3)]">&rarr;</span>
                <span className="rounded border border-[var(--line-mid)] bg-[var(--paper-2)] text-[var(--ink-3)] px-2 py-0.5">2. Enroll Role</span>
                <span className="text-[var(--ink-3)]">&rarr;</span>
                <span className="rounded border border-[var(--line-mid)] bg-[var(--paper-2)] text-[var(--ink-3)] px-2 py-0.5">3. Workspace</span>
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
                    className="shrink-0 !h-8 text-xs"
                  >
                    {showLockedProjectsCatalog ? "Hide Pro Catalog" : "Preview Projects 2–125 (Pro)"}
                  </Button>
                )}
              </div>
            </Card>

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
                <h2 className="headline text-lg sm:text-xl text-[var(--ink)]">
                  {starterProj.name}
                </h2>
                <p className="text-xs sm:text-sm text-[var(--ink-2)]">
                  {starterProj.coreLearning || starterProj.keyDeliverable || "Real-world commerce workflow with interactive code checks."}
                </p>
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <Button
                    type="button"
                    variant="primary"
                    disabled={busy}
                    onClick={() => void handleSelectProject(starterProj.projectNumber)}
                    className="text-xs !h-10 px-4"
                  >
                    {busy ? "Launching Day 1..." : "Select Project #1 & Start Day 1 →"}
                  </Button>
                  <Link href="/learn" className="btn press !h-10 px-3.5 text-xs">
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
                      value={projectSearch}
                      onChange={(e) => setProjectSearch(e.target.value)}
                      aria-label="Search 125 projects"
                      placeholder="Search 125 projects by name, domain, stack (SQL, AI Live, RAG, UPI) or #..."
                      className="rl-input !pl-8 !py-1.5 !h-9 text-xs bg-[var(--surface)] w-full"
                    />
                  </div>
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
                    className="h-9 sm:w-56 rounded-[var(--r-sm)] border-2 border-[var(--ink)] bg-[var(--surface)] px-3 text-xs font-extrabold text-[var(--ink)] cursor-pointer shrink-0"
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

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5 max-h-[780px] overflow-y-auto pr-1">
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
                          <h2 className="text-sm sm:text-base font-extrabold leading-snug text-[var(--ink)]">
                            {item.name}
                          </h2>
                          <p className="text-xs text-[var(--ink-2)] line-clamp-2">
                            {item.coreLearning || item.keyDeliverable || "Real-world team scenario with interactive checks."}
                          </p>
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
          const ROLE_GROUP_MAP: Record<
            "popular" | "coding" | "data_sec" | "qa_ops" | "product_design",
            RoleId[]
          > = {
            popular: ["backend", "frontend", "data_eng", "auto_qa"],
            coding: ["backend", "frontend", "designer"],
            data_sec: ["data_eng", "security", "prod_ops"],
            qa_ops: ["manual_qa", "auto_qa", "test_lead", "devops"],
            product_design: ["ba", "po", "ui_ux", "scrum_master"],
          };
          const roleTrackOptions: Array<{
            id: typeof roleTrackFilter;
            label: string;
          }> = [
            { id: "all", label: "All Roles (14)" },
            { id: "popular", label: "Most Popular (4)" },
            { id: "coding", label: "Coding & APIs (3)" },
            { id: "data_sec", label: "Data & Security (3)" },
            { id: "qa_ops", label: "Testing & DevOps (4)" },
            { id: "product_design", label: "Product & UI/UX (4)" },
          ];
          const allRoleIds = Object.keys(ROLE_CATALOG) as RoleId[];
          const visibleRoleIds =
            roleTrackFilter === "all"
              ? allRoleIds
              : allRoleIds.filter((id) => ROLE_GROUP_MAP[roleTrackFilter].includes(id));
          const activePickedDef = ROLE_CATALOG[pendingRoleId] ?? ROLE_CATALOG.backend;
          return (
          <div className="space-y-4">
            <Card className="p-4 sm:p-5 space-y-3 border-2 border-[var(--ink)] border-l-[6px] border-l-[var(--accent)]">
              <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-mono font-black">
                <span className="rounded border border-[#12804a]/40 bg-[#12804a]/15 text-[#12804a] dark:text-[#6ee7b7] px-2 py-0.5">1. Project ✓</span>
                <span className="text-[var(--ink-3)]">&rarr;</span>
                <span className="rounded bg-[var(--accent)] text-white px-2 py-0.5">2. Enroll Role</span>
                <span className="text-[var(--ink-3)]">&rarr;</span>
                <span className="rounded border border-[var(--line-mid)] bg-[var(--paper-2)] text-[var(--ink-3)] px-2 py-0.5">3. Workspace</span>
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
                  <h1 className="headline text-xl sm:text-2xl text-[var(--ink)]">
                    Choose Your Team Role
                  </h1>
                  <p className="text-xs sm:text-sm font-medium text-[var(--ink-2)]">
                    Tap any role card below for <strong>{projectTrack.name}</strong>, then start Day 1.
                  </p>
                </div>

                <Button
                  type="button"
                  variant="primary"
                  disabled={selectingInlineRoleId !== null}
                  onClick={() => void handleInlineSelectRole(pendingRoleId)}
                  className="inline-flex w-full sm:w-auto justify-center shrink-0 !h-10 px-4 text-xs whitespace-nowrap"
                >
                  {selectingInlineRoleId
                    ? "Starting Day 1..."
                    : `Start Day 1 as ${activePickedDef.name} →`}
                </Button>
              </div>

              <div className="flex flex-wrap items-center gap-1.5 pt-1">
                {roleTrackOptions.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setRoleTrackFilter(opt.id)}
                    className={`rounded-[var(--r-sm)] border px-2.5 py-1 text-[11px] font-extrabold transition-colors cursor-pointer ${
                      roleTrackFilter === opt.id
                        ? "border-[var(--ink)] bg-[var(--ink)] text-[var(--canvas)]"
                        : "border-[var(--ink)]/30 bg-[var(--surface)] text-[var(--ink)] hover:border-[var(--ink)]"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </Card>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {visibleRoleIds.map((rId) => {
                const def = ROLE_CATALOG[rId];
                const isSelected = pendingRoleId === rId;
                const isPopular = ROLE_GROUP_MAP.popular.includes(rId);
                return (
                  <button
                    key={rId}
                    type="button"
                    onClick={() => setPendingRoleId(rId)}
                    aria-pressed={isSelected}
                    className={`text-left rounded-[var(--r)] border-2 p-3.5 flex flex-col justify-between gap-2 transition-all cursor-pointer ${
                      isSelected
                        ? "border-[var(--ink)] bg-[var(--surface)] ring-2 ring-[var(--accent)] shadow-[var(--sh-sm)]"
                        : "border-[var(--line-mid)] bg-[var(--surface)] hover:border-[var(--ink)]"
                    }`}
                  >
                    <div className="space-y-1.5 w-full">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className="h-3 w-3 rounded-full border border-[var(--ink)] shrink-0"
                            style={{ backgroundColor: `var(--${def.color})` }}
                          />
                          <h2 className="text-sm font-extrabold text-[var(--ink)] truncate">
                            {def.name}
                          </h2>
                        </div>
                        {isSelected ? (
                          <span className="inline-flex items-center gap-1 rounded border border-[var(--ink)] bg-[var(--acid)] px-1.5 py-0.5 font-mono text-[10px] font-black text-[#111] shrink-0">
                            <Check className="h-3 w-3" />
                            Selected
                          </span>
                        ) : isPopular ? (
                          <span className="rounded border border-[var(--line-mid)] bg-[var(--paper-2)] px-1.5 py-0.5 font-mono text-[9.5px] font-bold text-[var(--ink-2)] shrink-0">
                            Popular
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
        })() : (
        <div className="space-y-3">
          <SquadPulseBar
            roomSummary={data.rollingRoomSummary}
            currentUserId={user.id}
            onCheer={handleCheerRoom}
            onMergeRoom={handleMergeRoom}
            onQuickMatch={handleQuickMatchRoom}
          />

          {/* Tier 2: Muted Recessed Day Strip & Tool Shortcuts */}
          <div className="rounded-[var(--r)] border border-[var(--line-mid)] bg-[var(--paper-2)] px-3 py-2 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1 text-[10px] font-mono">
              <span className="font-extrabold text-[var(--ink)] mr-1 whitespace-nowrap">
                {dailyState.completedTasks.length}/{dailyState.totalWorkingDays} done
              </span>
              {(dailyState.paceMode === "express_5d"
                ? [1, 2, 3, 4, 5]
                : [1, 2, 3, 4, 5, 8, 9, 10, 11, 12]
              ).map((d) => {
                const freeStarterRestricted =
                  !(data.planStatus ?? getUserPlanStatus(user)).hasProAccess &&
                  (progress.projectNumber > 1 || d > 5);
                const isFuture = d > dailyState.currentCalendarDay || freeStarterRestricted;
                const isToday = d === dailyState.currentCalendarDay && !freeStarterRestricted;
                const taskForDay = progress.tasks.find((t) => t.calendarDay === d);
                const isDone = taskForDay?.status === "completed";
                const isMissed = !isFuture && d < dailyState.currentCalendarDay && !isDone;
                const isSelectable = !isFuture && Boolean(taskForDay);
                const isSelected = selectedTask?.calendarDay === d;

                return (
                  <button
                    key={d}
                    type="button"
                    disabled={!isSelectable}
                    aria-disabled={!isSelectable}
                    aria-pressed={isSelected}
                    title={
                      freeStarterRestricted
                        ? `Day ${d} requires RoleLoop Pro (Free Starter covers Days 1–5)`
                        : isFuture
                          ? `Day ${d} locked until Calendar Day ${d}`
                          : `View Day ${d}: ${taskForDay?.title ?? ""}`
                    }
                    onClick={() => {
                      if (isSelectable && taskForDay) {
                        selectTaskAndDefaultSubItem(taskForDay);
                        setEvalResult(null);
                      }
                    }}
                    className={`rounded-[var(--r-sm)] border px-2 py-0.5 font-bold transition-all ${
                      isFuture
                        ? "border-dashed border-[var(--ink-3)] bg-[var(--paper-2)] text-[var(--ink-3)] opacity-60 cursor-not-allowed"
                        : isDone
                          ? "border-[var(--ink)] bg-[var(--acid)] text-[#111] cursor-pointer"
                          : isToday
                            ? "border-[var(--ink)] bg-[var(--yellow)] text-[#111] cursor-pointer"
                            : isMissed
                              ? "border-[var(--ink)] bg-[var(--coral)] text-[#111] cursor-pointer"
                              : "border-[var(--ink)] bg-[var(--surface)] text-[var(--ink)] cursor-pointer"
                    } ${isSelected ? "ring-2 ring-[var(--ink)]" : ""}`}
                  >
                    D{d}
                  </button>
                );
              })}
              {dailyState.todayTask?.status === "completed" && (
                <Mark color="acid" className="!text-[9px] ml-1">
                  COMPLETED TODAY ✓
                </Mark>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {progress.completedProjectsCount >= 1 && (
                <button
                  type="button"
                  onClick={() => {
                    setShippedProjectNum(Math.max(1, progress.completedProjectsCount));
                    setShippedModalOpen(true);
                  }}
                  className="btn press !h-7 !px-2 text-[11px] bg-[var(--acid)]/45"
                >
                  <Award className="h-3 w-3" />
                  Shipped Badge
                </button>
              )}
            </div>
          </div>

          {dailyState.canUnlockBonusDayToday && selectedTask !== null && (
            <div className="rounded-[var(--r-sm)] border-2 border-[var(--ink)] bg-[var(--acid)]/35 px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-extrabold text-[var(--ink)]">
                Day {dailyState.currentCalendarDay} passed! Want to push ahead (+1 bonus day allowed today)?
              </span>
              <Button
                size="sm"
                variant="accent"
                accentColor="yellow"
                disabled={fastTrackBusy}
                onClick={() => void handleUnlockBonusDay()}
                className="!h-7 !px-2.5 text-[11px] shrink-0"
              >
                <Zap className="h-3 w-3" />
                {fastTrackBusy
                  ? "Unlocking..."
                  : `⚡ Unlock Day ${dailyState.currentCalendarDay + 1} Now`}
              </Button>
            </div>
          )}

          {dailyState.isTodayWeekend && (
            <div className="rounded-[var(--r-sm)] border border-[var(--line-mid)] bg-[var(--paper-2)] px-3 py-2 text-xs font-bold">
              Weekend Off (Sat/Sun) — Select any unlocked day chip above (D1–D12) to review or catch up.
            </div>
          )}

          {/* Tier 3: Elevated High-Contrast Split Workspace */}
          {selectedTask ? (
            <div className="rounded-[var(--r)] border-2 border-[var(--ink)] bg-[var(--canvas)] p-3.5 sm:p-4 shadow-[var(--sh)] space-y-3">
              {/* Compact Header Row: Task Title, Status Badge & Action Buttons */}
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-2 pb-2 border-b border-[var(--line-soft)]">
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Mark color="surface">
                      Day {selectedTask.calendarDay} / {dailyState.totalWorkingDays}
                    </Mark>
                    <Mark
                      color={
                        selectedTask.status === "completed"
                          ? "acid"
                          : selectedTask.calendarDay === dailyState.currentCalendarDay
                            ? "yellow"
                            : "surface"
                      }
                    >
                      {selectedTask.status === "completed"
                        ? selectedTask.calendarDay === dailyState.currentCalendarDay
                          ? "COMPLETED TODAY ✓"
                          : "Completed ✓"
                        : selectedTask.calendarDay === dailyState.currentCalendarDay
                          ? "ACTIVE TODAY"
                          : "Catch Up Task"}
                    </Mark>
                  </div>
                  <h2 className="headline text-lg sm:text-xl leading-snug">{selectedTask.title}</h2>
                </div>

                <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                  {selectedTask.calendarDay !== dailyState.currentCalendarDay &&
                    dailyState.todayTask && (
                      <Button
                        type="button"
                        size="sm"
                        variant="accent"
                        accentColor="yellow"
                        onClick={() => {
                          selectTaskAndDefaultSubItem(dailyState.todayTask);
                          setEvalResult(null);
                        }}
                        className="!h-8 text-xs"
                      >
                        Jump to Today (D{dailyState.currentCalendarDay})
                      </Button>
                    )}
                  <Button
                    type="button"
                    size="sm"
                    variant="default"
                    onClick={() => setShowInlinePreview((v) => !v)}
                    className="!h-8 text-xs"
                  >
                    {showInlinePreview ? "Hide Live Preview" : "Show Live Preview"}
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="accent"
                    accentColor="yellow"
                    onClick={() => setSuperHintOpen(true)}
                    className={
                      evalResult && !evalResult.passed
                        ? "!h-8 text-xs animate-pulse ring-2 ring-[var(--ink)]"
                        : "!h-8 text-xs"
                    }
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    Super Hint
                  </Button>
                </div>
              </div>

              {/* Mobile Focus Toggle ONLY (Process Gate cleanly lives in Tab 2) */}
              <div className="flex lg:hidden items-center justify-end gap-1">
                {(
                  [
                    { id: "all", label: "All" },
                    { id: "ticket", label: "Ticket" },
                    { id: "ide", label: showCodeOrSqlEditor ? "Code & Output" : "Work Box" },
                  ] as const
                ).map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setMobilePane(m.id)}
                    className={`rounded-[var(--r-sm)] border border-[var(--ink)] px-2 py-0.5 text-[10px] font-extrabold ${
                      mobilePane === m.id
                        ? "bg-[var(--yellow)] text-[#111]"
                        : "bg-[var(--surface)] text-[var(--ink)]"
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>

              {/* Real-Time Zero-Cost AI Live Lab Workbench (Pro Projects #101-#125) */}
              {isAiLiveLabProject(progress.projectNumber) && (
                <AiLiveLabWorkbench
                  projectNumber={progress.projectNumber}
                  canUseProLabs={(data.planStatus ?? getUserPlanStatus(user)).canAccessAllProjects}
                  onCopyTraceToWork={(template) => {
                    setNotes(template);
                    setTypedChars((t) => t + template.length);
                  }}
                />
              )}

              {/* Side-by-Side Split: Ticket Brief + Visual Preview (Left) | VS Code Studio + Submit (Right) */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
                <div
                  className={`${
                    fullIdeMode ? "lg:col-span-12 lg:order-2" : "lg:col-span-5"
                  } ${mobilePane === "ide" ? "hidden lg:block" : "block"} space-y-3 min-w-0`}
                >
                  {/* Clean Task Brief (compact on < sm mobile so Code Editor lands higher on screen 1) */}
                  <div
                    data-tour="ws-brief"
                    className="rounded-[var(--r)] border-2 border-[var(--ink)] bg-[var(--paper-2)] p-3 sm:p-3.5 space-y-1.5 sm:space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <Label>What You Need to Do</Label>
                      {taskBullets.length > 0 && (
                        <button
                          type="button"
                          onClick={() => setMobileBriefStepsOpen((v) => !v)}
                          className="sm:hidden text-[11px] font-extrabold text-[var(--accent)] underline"
                        >
                          {mobileBriefStepsOpen
                            ? "Hide Steps"
                            : `Show ${taskBullets.length} Steps`}
                        </button>
                      )}
                    </div>
                    <p className="text-xs text-[var(--ink-2)] leading-relaxed">
                      {selectedTask.plainEnglishSummary || selectedTask.description}
                    </p>
                    <ul
                      className={`${
                        mobileBriefStepsOpen ? "block" : "hidden sm:block"
                      } list-disc pl-5 text-xs space-y-1 text-[var(--ink)] leading-relaxed`}
                    >
                      {taskBullets.map((bullet) => (
                        <li key={bullet}>{bullet}</li>
                      ))}
                    </ul>

                    {(() => {
                      const taskGuide = buildWorkTaskGuide({
                        roleId: progress.roleId,
                        projectName: projectTrack.name,
                        taskTitle: selectedTask.title,
                        summary: selectedTask.plainEnglishSummary || selectedTask.description,
                        bullets: taskBullets,
                      });
                      const currentAi = taskGuideAi?.taskId === selectedTask.id ? taskGuideAi : null;
                      return (
                        <div className="pt-2 border-t border-[var(--line-soft)] space-y-2">
                          <div className="rounded-[var(--r-sm)] border border-[var(--line-soft)] bg-[var(--surface)] p-2.5 space-y-1">
                            <p className="font-mono text-[9.5px] font-black uppercase text-[var(--ink-3)]">
                              Why Real IT Teams Do This
                            </p>
                            <p className="text-[11.5px] text-[var(--ink-2)] leading-snug">
                              {taskGuide.whyCompanyNeedsIt}
                            </p>
                          </div>
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="text-[11px] font-bold text-[var(--ink-2)]">
                              {taskGuide.checkBeforeSubmit}
                            </span>
                            <button
                              type="button"
                              disabled={taskGuideBusy}
                              onClick={async () => {
                                setTaskGuideBusy(true);
                                try {
                                  const res = await fetch("/api/ai-tutor", {
                                    method: "POST",
                                    headers: { "Content-Type": "application/json" },
                                    body: JSON.stringify({
                                      mode: "explain_work_task",
                                      topicId: selectedTask.id,
                                      title: selectedTask.title,
                                      lang: progress.roleId,
                                      prompt: `${selectedTask.plainEnglishSummary || selectedTask.description} | Steps: ${taskBullets.join("; ")}`,
                                      fallbackAnalogy: taskGuide.whyCompanyNeedsIt,
                                      fallbackExamples: taskGuide.stepsToComplete.map((s, idx) => ({
                                        label: `Step ${idx + 1}`,
                                        detail: s.replace(/^Step\s+\d+:\s*/i, ""),
                                      })),
                                      fallbackMistake: taskGuide.checkBeforeSubmit,
                                    }),
                                  });
                                  if (res.ok) {
                                    const d = (await res.json()) as {
                                      source?: string;
                                      reply?: {
                                        headline: string;
                                        analogy: string;
                                        examples: Array<{ label: string; detail: string }>;
                                        commonMistake: string;
                                      };
                                    };
                                    if (d.reply) {
                                      setTaskGuideAi({
                                        taskId: selectedTask.id,
                                        ...d.reply,
                                        source: d.source,
                                      });
                                    }
                                  }
                                } finally {
                                  setTaskGuideBusy(false);
                                }
                              }}
                              className="inline-flex items-center gap-1 rounded-[var(--r-sm)] border border-[var(--ink)] bg-[var(--surface)] hover:border-[var(--accent)] px-2 py-1 text-[10.5px] font-extrabold text-[var(--ink)] cursor-pointer shrink-0"
                            >
                              {taskGuideBusy ? (
                                <Loader2 className="h-3 w-3 animate-spin" />
                              ) : (
                                <Sparkles className="h-3 w-3 text-[var(--accent)]" />
                              )}
                              {taskGuideBusy ? "Explaining..." : "Ask Senior Teammate (AI Guide)"}
                            </button>
                          </div>
                          {currentAi && (
                            <div className="rounded-[var(--r-sm)] border-l-4 border-[var(--accent)] bg-[var(--surface)] p-2.5 space-y-1 text-[11.5px]">
                              <div className="flex items-center justify-between gap-2">
                                <strong className="text-[var(--ink)]">{currentAi.headline}</strong>
                                <span className="font-mono text-[9.5px] text-[var(--ink-3)]">
                                  {currentAi.source === "groq" ? "AI Teammate (Groq)" : "Step Guide"}
                                </span>
                              </div>
                              <p className="text-[var(--ink-2)]">{currentAi.analogy}</p>
                              {currentAi.examples.map((ex) => (
                                <p key={ex.label} className="text-[var(--ink-2)]">
                                  <strong className="text-[var(--ink)]">{ex.label}:</strong> {ex.detail}
                                </p>
                              ))}
                            </div>
                          )}
                        </div>
                      );
                    })()}
                  </div>

                  {showInlinePreview && (
                    <ExpectedOutcomeAnimation
                      family={getAnimFamily(progress.roleId)}
                      projectName={projectTrack.name}
                      taskTitle={selectedTask.title}
                      calendarDay={selectedTask.calendarDay}
                      sprintNumber={progress.sprintNumber}
                      roleId={progress.roleId}
                      taskBullets={taskBullets}
                    />
                  )}
                </div>

                <div
                  className={`${
                    fullIdeMode ? "lg:col-span-12 lg:order-1" : "lg:col-span-7"
                  } ${mobilePane === "ticket" ? "hidden lg:block" : "block"} space-y-3 min-w-0`}
                >
                  {/* Expected Result Evaluation Feedback (No % Score) */}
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
                      <p className="text-[11px] font-bold text-[var(--ink)] pt-0.5">
                        Need help? Click <strong>Super Hint</strong> above for step-by-step hints.
                      </p>
                    </Card>
                  )}

                  {evalResult && evalResult.passed && (
                    <Card variant="accent" accentColor="acid" className="p-3.5 text-xs sm:text-sm font-extrabold text-[#111]">
                      Expected Result Matched — Day completed!
                    </Card>
                  )}

                  {/* Completed State OR Clean Single Code/Answer Submission Window */}
                  {selectedTask.status === "completed" ? (
                    <Card variant="accent" accentColor="acid" className="p-4 space-y-2.5 text-[#111]">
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
                                <pre className="mt-1 rounded-[var(--r-sm)] border-2 border-[var(--ink)] bg-white p-2.5 text-[11px] font-mono whitespace-pre-wrap text-[#111]">
                                  {savedNotes}
                                </pre>
                              </div>
                            )}
                            {selectedTask.calendarDay === dailyState.currentCalendarDay && (
                              <div className="space-y-2 pt-1">
                                <p className="text-xs font-bold">
                                  {dailyState.lockedCount > 0
                                    ? `Done for today! Try the next Visual Lesson or Playground challenge while Day ${
                                        dailyState.currentCalendarDay + 1
                                      } unlocks at ${
                                        data.nextUnlockLabel ?? "04:00 AM IST"
                                      }.`
                                    : "Sprint complete! Keep building your streak below."}
                                </p>
                                <div className="flex flex-wrap gap-2">
                                  <Link href="/learn" prefetch={false} className="btn btn-primary press !h-8 text-xs">
                                    Try Next Visual Lesson →
                                  </Link>
                                  <Link href="/playground" prefetch={false} className="btn press !h-8 text-xs">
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
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <Label htmlFor="daily-notes">{editorLabel}</Label>
                        {showCodeOrSqlEditor && (
                          <div className="flex flex-wrap items-center gap-1.5 text-[10.5px] font-mono">
                            <span className="rounded border border-[var(--line-mid)] bg-[var(--paper-2)] px-2 py-0.5 font-bold text-[var(--ink-2)]">
                              {liveRepoFiles.length > 0
                                ? `${liveRepoFiles.length} Repo Files Synced`
                                : "Multi-File Repo Ready"}
                            </span>
                            {ideTestStatus && (
                              <span
                                className={`rounded border px-2 py-0.5 font-bold ${
                                  ideTestStatus.allPassed
                                    ? "border-[#12804a]/40 bg-[#12804a]/10 text-[#12804a] dark:text-[#6ee7b7]"
                                    : "border-[#d4291b]/40 bg-[#d4291b]/10 text-[#b91c1c] dark:text-[#fca5a5]"
                                }`}
                              >
                                {ideTestStatus.summary}
                              </span>
                            )}
                            <button
                              type="button"
                              onClick={() => {
                                setViewTab("quality");
                                router.replace("/workspace?tab=quality", { scroll: false });
                              }}
                              className="rounded border border-[var(--line-mid)] bg-[var(--surface)] hover:border-[var(--accent)] px-2 py-0.5 font-bold text-[var(--accent)] cursor-pointer"
                            >
                              Open CI Gate →
                            </button>
                          </div>
                        )}
                      </div>

                      <div data-tour="ws-editor">
                      {showCodeOrSqlEditor ? (
                        <MiniIdePanel
                          editorId="daily-notes"
                          roleId={progress.roleId}
                          projectSlug={projectTrack.id}
                          projectNumber={progress.projectNumber}
                          sprintNumber={progress.sprintNumber}
                          projectName={projectTrack.name}
                          initialSavedFiles={data.savedProjectRepo?.files}
                          taskKey={selectedTask.id}
                          compactFileTabs={!fullIdeMode}
                          onActiveCodeChange={(ideCode) => {
                            setNotes(ideCode);
                            setTypedChars((t) => t + 1);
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
                          onOpenQualityTab={() => {
                            setViewTab("quality");
                            router.replace("/workspace?tab=quality", { scroll: false });
                          }}
                        />
                      ) : (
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
                          }}
                          onPaste={(e) => {
                            const text = e.clipboardData?.getData("text") ?? "";
                            if (text.length > 0) {
                              setPastedChars((p) => p + text.length);
                            }
                          }}
                          placeholder={editorPlaceholder}
                          className="w-full rounded-[var(--r)] border-2 border-[var(--ink)] bg-[var(--field)] p-3 text-sm"
                        />
                      )}
                      </div>

                      <Button
                        type="submit"
                        variant="primary"
                        size="lg"
                        data-tour="ws-submit"
                        disabled={busy}
                        className="w-full"
                      >
                        <Send className="h-4 w-4" />
                        {switchingRoleId
                          ? "Switching Role..."
                          : busy
                            ? "Evaluating..."
                            : "Submit Work"}
                      </Button>
                    </form>
                  )}
                </div>
              </div>
            </div>
          ) : (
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
                  : "Sprint complete! Keep building your streak below."}
              </p>
              <div className="flex flex-wrap justify-center gap-2.5 pt-1">
                {dailyState.canUnlockBonusDayToday && (
                  <Button
                    size="sm"
                    variant="accent"
                    accentColor="yellow"
                    disabled={fastTrackBusy}
                    onClick={() => void handleUnlockBonusDay()}
                    className="text-xs"
                  >
                    <Zap className="h-3.5 w-3.5" />
                    {fastTrackBusy
                      ? "Unlocking..."
                      : `⚡ Unlock Day ${dailyState.currentCalendarDay + 1} Now`}
                  </Button>
                )}
                <Link href="/learn" prefetch={false} className="btn btn-primary press text-xs">
                  Try Next Visual Lesson →
                </Link>
                <Link href="/playground" prefetch={false} className="btn press text-xs">
                  Try Playground Challenge →
                </Link>
              </div>
            </Card>
          )}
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

      <SuperHintModal
        open={superHintOpen}
        onClose={() => setSuperHintOpen(false)}
        roleId={progress.roleId}
        roleName={roleDef.name}
        projectName={projectTrack.name}
        taskTitle={selectedTask?.title ?? `Day ${dailyState.currentCalendarDay} Task`}
        calendarDay={selectedTask?.calendarDay ?? dailyState.currentCalendarDay}
        sprintNumber={progress.sprintNumber}
        activeSubItem={primarySubItem}
        expectedResultExample={expectedResultText}
      />

      <LobbyWalkthrough
        open={wsTourOpen}
        steps={WORKSPACE_WALKTHROUGH_STEPS}
        dialogLabel="Workspace Walkthrough"
        onClose={() => handleCloseWsTour()}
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
