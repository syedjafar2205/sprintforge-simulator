"use client";

import React, { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  BookOpen,
  CalendarDays,
  Check,
  CheckCircle2,
  Copy,
  FastForward,
  Lock,
  Maximize2,
  Minimize2,
  Send,
  ShieldCheck,
  Sparkles,
  X,
} from "lucide-react";
import { AppShell } from "../../components/roleloop/AppShell";
import { ScreenLoaderCard, useScreenReady } from "../../components/roleloop/ScreenLoader";
import { Button, Card, Label, Mark } from "../../components/roleloop/ui";
import { ROLE_CATALOG, getLearnLinkForRole } from "../../domain/roles";
import { runHiddenUnitTestsAsync } from "../../domain/code-runner";
import { getUserPlanStatus, type UserPlanStatus } from "../../domain/plans";
import { computeProcessStages, getProjectWorkspaceFiles } from "../../domain/process-tracker";
import { analyzeCodeQuality } from "../../domain/quality-gate";
import { MiniIdePanel } from "../../components/workspace/MiniIdePanel";
import { MockInterviewPanel } from "../../components/workspace/MockInterviewPanel";
import { PeerReviewsCard } from "../../components/workspace/PeerReviewsCard";
import { PlacementFastTrackCard } from "../../components/workspace/PlacementFastTrackCard";
import { QualityGatePanel } from "../../components/workspace/QualityGatePanel";
import { SquadChatPanel } from "../../components/workspace/SquadChatPanel";
import { StandupPanel } from "../../components/workspace/StandupPanel";
import {
  ExpectedOutcomeAnimation,
  getAnimFamily,
  SuperHintModal,
} from "../../components/workspace/SuperHintModal";
import type {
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
  difficulty: "Easy" | "Intermediate" | "Advanced" | "Production";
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
    difficulty: "Easy" | "Intermediate" | "Advanced" | "Production";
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
  };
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
  rolesCoveredCount: number;
  planStatus?: UserPlanStatus;
  savedProjectRepo?: ProjectRepoSnapshot | null;
  latestQualityReport?: QualityGateReport | null;
}

function getPrimaryToolForRole(roleId: RoleId): string {
  switch (roleId) {
    case "ui_ux":
    case "frontend":
      return "figma";
    case "data_eng":
      return "db";
    case "designer":
    case "backend":
    case "manual_qa":
    case "auto_qa":
      return "postman";
    case "security":
    case "devops":
    case "prod_ops":
      return "sentry";
    default:
      return "jira";
  }
}

function getFriendlyToolLabel(roleId: RoleId): string {
  switch (getPrimaryToolForRole(roleId)) {
    case "figma":
      return "Design Board (Figma)";
    case "db":
      return "Database Studio";
    case "postman":
      return "API Tester (Postman)";
    case "sentry":
      return "Health & Error Monitor";
    default:
      return "Team Task Board (Jira)";
  }
}

function StrictRoleDailyWorkspaceContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const tabParam = searchParams.get("tab");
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

  useScreenReady(Boolean(data || loadError), "Loading your role workspace...");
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
  const [copiedExpected, setCopiedExpected] = useState(false);
  const [showInlinePreview, setShowInlinePreview] = useState(true);
  const [fullIdeMode, setFullIdeMode] = useState(false);
  const [mobilePane, setMobilePane] = useState<"all" | "ticket" | "ide" | "quality">("all");
  const [liveQualityReport, setLiveQualityReport] = useState<QualityGateReport | null>(null);
  const [liveRepoFiles, setLiveRepoFiles] = useState<ProjectRepoFile[]>([]);
  const [liveAuditLog, setLiveAuditLog] = useState<ProcessAuditEntry[]>([]);
  const [busy, setBusy] = useState(false);
  const [viewTab, setViewTab] = useState<
    "daily" | "standups" | "chat" | "interview" | "roadmap" | "quality"
  >(initialTab);
  const [standups, setStandups] = useState<Standup[]>([]);
  const [squadSubtasks, setSquadSubtasks] = useState<Subtask[]>([]);
  const [squadUsers, setSquadUsers] = useState<User[]>([]);
  const [tierFilter, setTierFilter] = useState<
    "all" | "Easy" | "Intermediate" | "Advanced" | "Production"
  >("all");
  const [expandedProjNum, setExpandedProjNum] = useState<number | null>(null);
  const [showFastTrack, setShowFastTrack] = useState(false);
  const [superHintOpen, setSuperHintOpen] = useState(false);
  const [expectedModalOpen, setExpectedModalOpen] = useState(false);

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
    setCopiedExpected(false);
    setExpectedModalOpen(false);
  }, []);

  const loadWorkspace = useCallback(async () => {
    setLoadError(null);
    try {
      const res = await fetch("/api/daily");
      if (res.status === 401 || res.status === 403) {
        localStorage.removeItem("roleloop_user");
        router.replace("/?login=required");
        return;
      }
      if (!res.ok) {
        setLoadError(`Workspace failed to load (HTTP ${res.status}).`);
        return;
      }
      const json = (await res.json()) as DailyWorkspacePayload;
      setData(json);
      const firstActionable =
        json.dailyState.missedTasks[0] ??
        json.dailyState.todayTask ??
        json.dailyState.completedTasks[json.dailyState.completedTasks.length - 1] ??
        null;
      selectTaskAndDefaultSubItem(firstActionable);

      const resolvedGroupId = json.activeGroupId && json.activeGroupId !== "open-cohort"
        ? json.activeGroupId
        : "group-open-1";
      setActiveGroupId(resolvedGroupId);

      const gRes = await fetch(`/api/sprints?groupId=${encodeURIComponent(resolvedGroupId)}`);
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
      setLoadError("Network error while loading your workspace.");
    }
  }, [router, selectTaskAndDefaultSubItem]);

  useEffect(() => {
    void loadWorkspace();
  }, [loadWorkspace]);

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
    return <div className="min-h-screen bg-[var(--paper)]" aria-hidden="true" />;
  }

  const {
    user,
    progress,
    projectTrack,
    roleDef,
    dailyState,
    roadmap,
    canChooseRole,
    rolesCoveredCount,
  } = data;
  const filteredRoadmap =
    tierFilter === "all"
      ? roadmap
      : roadmap.filter((r) => r.difficulty === tierFilter);
  const primarySubItem = selectedTask?.subItems[0] ?? null;

  const showCodeOrSqlEditor =
    progress.roleId === "frontend" ||
    progress.roleId === "backend" ||
    progress.roleId === "data_eng" ||
    progress.roleId === "auto_qa" ||
    progress.roleId === "devops";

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
    selectedTask?.bulletPoints && selectedTask.bulletPoints.length >= 4
      ? selectedTask.bulletPoints.slice(0, 4)
      : selectedTask
        ? [
            `Goal: Complete "${selectedTask.title.replace(/^Day \d+:\s*/i, "")}" for ${projectTrack.name} as the ${roleDef.name}.`,
            `Safety Check: Handle blank inputs, invalid/zero values, and error cases cleanly so users never hit silent crashes.`,
            `Try the Tool: Open ${getFriendlyToolLabel(progress.roleId)} above to test real screens, APIs, or queries first.`,
            `Write & Submit: Write or paste your solution below covering both normal success and error cases.`,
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
          const passCnt = autoTests.filter((t) => t.passed).length;
          const allOk = passCnt === autoTests.length;
          runtimeRunCount += 1;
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
        setData(body.workspace);
        if (body.evaluation?.passed) {
          setNotes("");
          setPastedChars(0);
          setTypedChars(0);
          setIdeSyncCount(0);
          setIdeTestStatus(null);
          const nextActionable =
            body.workspace.dailyState.missedTasks[0] ??
            (body.workspace.dailyState.todayTask?.status !== "completed"
              ? body.workspace.dailyState.todayTask
              : null);
          selectTaskAndDefaultSubItem(nextActionable);
        }
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleAdvanceDemoDay() {
    setBusy(true);
    setEvalResult(null);
    setBannerMsg(null);
    try {
      const res = await fetch("/api/daily", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "advance_demo_day", userId: user.id }),
      });
      const body = (await res.json()) as {
        workspace?: DailyWorkspacePayload;
        error?: string;
      };
      if (body.workspace) {
        setData(body.workspace);
        const nextActionable =
          body.workspace.dailyState.missedTasks[0] ??
          (body.workspace.dailyState.todayTask?.status !== "completed"
            ? body.workspace.dailyState.todayTask
            : null);
        selectTaskAndDefaultSubItem(nextActionable);
      } else if (body.error) {
        setBannerMsg(body.error);
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleSandboxRoleSwitch(roleId: RoleId) {
    setBusy(true);
    setEvalResult(null);
    setBannerMsg(null);
    try {
      const res = await fetch("/api/daily", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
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
        const nextActionable =
          body.workspace.dailyState.missedTasks[0] ??
          (body.workspace.dailyState.todayTask?.status !== "completed"
            ? body.workspace.dailyState.todayTask
            : null);
        selectTaskAndDefaultSubItem(nextActionable);
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <AppShell
      groupName={projectTrack.displayName}
      phaseNumber={progress.projectNumber}
      sprintNumber={progress.sprintNumber}
      activeRoleLabel={`${roleDef.name} · Strict`}
      activeRoleColor={roleDef.color}
      portfolioUsername={user.githubUsername}
      headerRight={
        user.isDemoAdvanceEnabled ? (
          <Button
            size="sm"
            variant="accent"
            accentColor="orange"
            onClick={handleAdvanceDemoDay}
            disabled={busy}
            title={`Demo: Next Day (Day ${dailyState.currentCalendarDay}/14)`}
            aria-label={`Demo: Next Day (Day ${dailyState.currentCalendarDay}/14)`}
            className="!h-8 sm:!h-9 !px-2 sm:!px-2.5 text-[11px] sm:text-xs whitespace-nowrap shrink-0"
          >
            <FastForward className="h-3.5 w-3.5 shrink-0" />
            <span className="hidden sm:inline">Demo: </span>
            <span className="hidden min-[440px]:inline">Next Day</span>
            <span className="hidden xl:inline">(Day {dailyState.currentCalendarDay}/14)</span>
          </Button>
        ) : null
      }
    >
      <div className="space-y-6">
        {viewTab !== "roadmap" && (
          <>
            {data.examHoliday?.paused && (
              <div className="rounded-[var(--r-sm)] border-2 border-[var(--ink)] bg-[var(--yellow)] text-[#111] px-3 py-2 text-xs font-extrabold">
                Semester Exam Pause Active ({data.examHoliday.reason}) — Missed-day penalties are paused so you can focus cleanly on exams.
              </div>
            )}

            {/* Slim Context Bar with Project's 1 Core Learning */}
            <div className="rounded-[var(--r)] border border-[var(--line-mid)] bg-[var(--surface)] px-3 py-2 space-y-1 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                  <Mark color="surface">Project {progress.projectNumber}/100</Mark>
                  <Mark color="yellow">Sprint {progress.sprintNumber}/5</Mark>
                  <Mark color={roleDef.color}>{roleDef.name}</Mark>
                  <span className="font-bold text-[var(--ink-2)] truncate">
                    {projectTrack.name}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <Link href="/flow" className="font-bold underline text-[var(--ink-2)] hover:text-[var(--ink)]">
                    Team Delivery Flow
                  </Link>
                  {progress.projectNumber < 41 && (
                    <button
                      type="button"
                      onClick={() => setShowFastTrack((v) => !v)}
                      className="font-extrabold underline text-[var(--ink)] text-left"
                    >
                      {showFastTrack ? "Hide Skip Check" : "Already experienced? Skip Basics ->"}
                    </button>
                  )}
                </div>
              </div>
              {projectTrack.coreLearning && (
                <p className="text-[11px] font-semibold text-[var(--ink-2)] leading-snug">
                  <strong className="text-[var(--ink)]">Today&apos;s Project Learning:</strong>{" "}
                  {projectTrack.coreLearning}
                </p>
              )}
            </div>

            {showFastTrack && (
              <PlacementFastTrackCard
                userId={user.id}
                projectNumber={progress.projectNumber}
                graduationYear={user.graduationYear}
                academicStage={user.academicStage}
                onFastTracked={loadWorkspace}
              />
            )}

            {/* Sticky 5-Tab Workspace Mode Dock (pinned beneath 56px navbar on Mobile, Tablet & Desktop) */}
            <div className="sticky top-[55px] z-30 -mx-4 lg:-mx-6 px-4 lg:px-6 pt-1.5 pb-1.5 sm:pt-2 sm:pb-2 bg-[var(--paper)]">
              <div className="rounded-[var(--r)] border-2 border-[var(--ink)] bg-[var(--surface)] p-1.5 sm:p-2 shadow-[var(--sh-sm)] grid grid-cols-2 sm:grid-cols-5 gap-1.5 sm:gap-2">
                <Button
                  size="sm"
                  variant={viewTab === "daily" ? "primary" : "default"}
                  className="w-full justify-center !h-8 sm:!h-9 text-[11px] sm:text-xs whitespace-nowrap"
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
                  className="w-full justify-center !h-8 sm:!h-9 text-[11px] sm:text-xs whitespace-nowrap"
                  onClick={() => {
                    setViewTab("quality");
                    router.replace("/workspace?tab=quality", { scroll: false });
                  }}
                >
                  <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
                  2. Quality &amp; Process
                </Button>
                <Button
                  size="sm"
                  variant={viewTab === "standups" ? "primary" : "default"}
                  className="w-full justify-center !h-8 sm:!h-9 text-[11px] sm:text-xs whitespace-nowrap"
                  onClick={() => {
                    setViewTab("standups");
                    router.replace("/workspace?tab=standups", { scroll: false });
                  }}
                >
                  Standup ({standups.length})
                </Button>
                <Button
                  size="sm"
                  variant={viewTab === "chat" ? "primary" : "default"}
                  className="w-full justify-center !h-8 sm:!h-9 text-[11px] sm:text-xs whitespace-nowrap"
                  onClick={() => {
                    setViewTab("chat");
                    router.replace("/workspace?tab=chat", { scroll: false });
                  }}
                >
                  Squad Chat
                </Button>
                <Button
                  size="sm"
                  variant={viewTab === "interview" ? "primary" : "default"}
                  className="w-full justify-center !h-8 sm:!h-9 text-[11px] sm:text-xs whitespace-nowrap col-span-2 sm:col-span-1"
                  onClick={() => {
                    setViewTab("interview");
                    router.replace("/workspace?tab=interview", { scroll: false });
                  }}
                >
                  Mock Interview
                </Button>
              </div>
            </div>

            {bannerMsg && (
              <Card variant="accent" accentColor="acid" className="p-4 text-sm font-extrabold">
                {bannerMsg}
              </Card>
            )}

            {/* Sandbox Tester OR Post-Project-14 Specialization Role Picker */}
            {canChooseRole && (
              <Card className="p-4 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <Label>
                    {user.isSandboxTester
                      ? "Sandbox Tester Controls (Test Any Role End-to-End)"
                      : "14 Roles Mastered — Choose Any Role for Specialization"}
                  </Label>
                  {user.isSandboxTester && (
                    <Link
                      href="/groups/group-alpha/workspace"
                      className="btn press !h-8 text-xs"
                    >
                      Open Full Team Board &amp; Standups
                    </Link>
                  )}
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-1.5">
                  {(Object.keys(ROLE_CATALOG) as RoleId[]).map((rId) => {
                    const r = ROLE_CATALOG[rId];
                    const active = progress.roleId === rId;
                    return (
                      <button
                        key={rId}
                        type="button"
                        onClick={() => void handleSandboxRoleSwitch(rId)}
                        disabled={busy}
                        className={`press rounded-[var(--r-sm)] border-2 px-2.5 py-1 text-[11px] font-extrabold ${
                          active
                            ? "border-[var(--ink)] shadow-[var(--sh-sm)]"
                            : "border-transparent bg-[var(--paper-2)] hover:border-[var(--ink)]"
                        }`}
                        style={
                          active
                            ? { backgroundColor: `var(--${r.color})`, color: "#111" }
                            : undefined
                        }
                      >
                        {r.shortLabel}
                      </button>
                    );
                  })}
                </div>
              </Card>
            )}
          </>
        )}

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
            const effectiveStages = computeProcessStages({
              hasStartedNotes: notes.trim().length > 10,
              hasEditedIde: liveRepoFiles.length > 0 || ideSyncCount > 0,
              qualityReport: effectiveReport,
              allTestsPassed: Boolean(ideTestStatus?.allPassed),
              hasPrOrCommit: Boolean(primarySubItem?.submittedPayload?.prUrl),
              isDayCompleted: selectedTask?.status === "completed",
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
                onRescan={() => {
                  const re = analyzeCodeQuality(fallbackFiles);
                  setLiveQualityReport(re);
                  void fetch("/api/daily", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                      action: "save_repo_snapshot",
                      projectNumber: progress.projectNumber,
                      sprintNumber: progress.sprintNumber,
                      roleId: progress.roleId,
                      files: fallbackFiles,
                      qualityReport: re,
                      processStages: effectiveStages,
                      auditLog: effectiveAudit,
                    }),
                  });
                }}
                onOpenFileInIde={() => {
                  setViewTab("daily");
                  setFullIdeMode(true);
                  router.replace("/workspace", { scroll: false });
                }}
              />
            );
          })()
        ) : viewTab === "standups" ? (
          <StandupPanel
            groupId={activeGroupId}
            groupName={data.activeGroupName ?? "Your Team"}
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
            {/* Dedicated Sticky 100-Project Roadmap Header & Tier Filter (Mobile, Tablet & Desktop) */}
            <div className="sticky top-[55px] z-30 -mx-4 lg:-mx-6 px-4 lg:px-6 pt-1.5 pb-1.5 sm:pt-2 sm:pb-2 bg-[var(--paper)]">
              <Card className="p-2.5 sm:p-4 lg:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-2 sm:gap-3 shadow-[var(--sh-sm)]">
                <div className="min-w-0">
                  <Label className="hidden sm:inline-block">
                    Progressive Real-World Engineering Curriculum (1 → 100)
                  </Label>
                  <h1 className="headline sm:display text-base sm:text-2xl lg:text-3xl sm:mt-0.5 leading-tight truncate">
                    100 Realistic Industry Projects{" "}
                    <span className="hidden sm:inline">(5 Sprints Each)</span>
                  </h1>
                </div>
                <div className="grid grid-cols-5 gap-1 sm:gap-1.5 shrink-0">
                  {(["all", "Easy", "Intermediate", "Advanced", "Production"] as const).map(
                    (tier) => (
                      <Button
                        key={tier}
                        size="sm"
                        variant={tierFilter === tier ? "primary" : "default"}
                        onClick={() => setTierFilter(tier)}
                        className="justify-center !h-8 sm:!h-9 !px-1 sm:!px-2.5 text-[10px] sm:text-xs whitespace-nowrap"
                      >
                        {tier === "all" ? (
                          <>
                            <span className="sm:hidden">All</span>
                            <span className="hidden sm:inline">All 100</span>
                          </>
                        ) : tier === "Intermediate" ? (
                          <>
                            <span className="sm:hidden">Mid</span>
                            <span className="hidden sm:inline">Intermediate</span>
                          </>
                        ) : tier === "Advanced" ? (
                          <>
                            <span className="sm:hidden">Adv</span>
                            <span className="hidden sm:inline">Advanced</span>
                          </>
                        ) : tier === "Production" ? (
                          <>
                            <span className="sm:hidden">Prod</span>
                            <span className="hidden sm:inline">Production</span>
                          </>
                        ) : (
                          tier
                        )}
                      </Button>
                    )
                  )}
                </div>
              </Card>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {filteredRoadmap.map((item) => (
                <Card
                  key={item.projectNumber}
                  variant={item.status === "active" ? "accent" : "flat"}
                  accentColor={item.status === "active" ? item.color : undefined}
                  className={`p-4 flex flex-col justify-between gap-3 ${
                    item.status === "locked" ? "opacity-80" : ""
                  }`}
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <Mark color={item.color}>
                        #{item.projectNumber} · {item.difficulty}
                      </Mark>
                      <span className="label text-[10px]">
                        {item.status === "locked" ? (
                          <span className="inline-flex items-center gap-1">
                            <Lock className="h-3 w-3" /> Locked
                          </span>
                        ) : item.status === "active" ? (
                          "Active"
                        ) : (
                          "Completed"
                        )}
                      </span>
                    </div>
                    <div>
                      <p className="text-[11px] font-mono font-bold text-[var(--ink-3)]">
                        {item.domain}
                      </p>
                      <h3 className="text-sm font-extrabold leading-snug">{item.name}</h3>
                    </div>
                    <p className="text-xs text-[var(--ink-2)] leading-relaxed">
                      {item.featureScope}
                    </p>
                    {item.coreLearning && (
                      <p className="text-[11px] font-bold text-[var(--ink)] bg-[var(--yellow)]/30 rounded-[var(--r-sm)] px-2.5 py-1.5 border border-[var(--line-soft)]">
                        <strong>Core Learning:</strong> {item.coreLearning}
                      </p>
                    )}
                    {item.keyDeliverable && (
                      <p className="text-[11px] font-semibold text-[var(--ink)] bg-[var(--paper-2)] rounded-[var(--r-sm)] px-2.5 py-1.5 border border-[var(--line-soft)]">
                        <strong>What You Need to Ship:</strong> {item.keyDeliverable}
                      </p>
                    )}
                    {(item.techStack?.length ?? 0) > 0 && (
                      <div className="flex flex-wrap gap-1">
                        {item.techStack!.map((tech) => (
                          <span
                            key={tech}
                            className="rounded border border-[var(--line-mid)] bg-[var(--surface)] px-1.5 py-0.5 text-[10px] font-mono font-bold"
                          >
                            {tech}
                          </span>
                        ))}
                      </div>
                    )}
                    {expandedProjNum === item.projectNumber && (
                      <div className="rounded-[var(--r-sm)] border border-[var(--ink)] bg-[var(--surface)] p-2.5 space-y-1.5 text-[11px]">
                        <p className="font-extrabold text-[var(--ink)]">
                          5-Sprint Production Breakdown ({item.assignedRoleName})
                        </p>
                        <ul className="list-disc pl-4 space-y-0.5 text-[var(--ink-2)]">
                          <li><strong>Sprint 1:</strong> BRD edge rules, API schema &amp; PostgreSQL indexes</li>
                          <li><strong>Sprint 2:</strong> Core implementation + HTTP 400 validation guards</li>
                          <li><strong>Sprint 3:</strong> OWASP security checks, mobile 360px &amp; error UX</li>
                          <li><strong>Sprint 4:</strong> Manual &amp; Playwright CI E2E regression suite</li>
                          <li><strong>Sprint 5:</strong> Sentry monitoring, release cutover &amp; STAR interview</li>
                        </ul>
                      </div>
                    )}
                  </div>
                  <div className="pt-2 border-t border-[var(--line-soft)] flex flex-wrap items-center justify-between gap-2 text-[10px] font-mono">
                    <span>Role: {item.assignedRoleName}</span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedProjNum((prev) =>
                            prev === item.projectNumber ? null : item.projectNumber
                          )
                        }
                        className="font-bold text-[var(--accent)] underline"
                      >
                        {expandedProjNum === item.projectNumber ? "Hide Sprints" : "5-Sprint Plan"}
                      </button>
                      {item.status === "active" && (
                        <Link href="/flow" className="font-bold underline">
                          Flow →
                        </Link>
                      )}
                    </div>
                  </div>
                </Card>
              ))}
            </div>
          </div>
        ) : (
        <div className="space-y-4">
          {/* Compact Top Control Bar (Today's Work + 14-Day Calendar + Tool/Concept Links) */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-stretch">
            <Card className="lg:col-span-5 p-3.5 space-y-2.5 flex flex-col justify-between">
              <div className="flex items-center justify-between gap-2">
                <Label>Today&apos;s Work (Day {dailyState.currentCalendarDay})</Label>
                <span className="font-mono text-[10px] font-extrabold text-[var(--ink-2)]">
                  Roles Covered: {rolesCoveredCount}/14
                </span>
              </div>
              {dailyState.isTodayWeekend ? (
                <div className="rounded-[var(--r-sm)] border border-[var(--line-mid)] bg-[var(--paper-2)] p-2.5 text-xs">
                  <p className="font-extrabold">Weekend Off (Saturday / Sunday)</p>
                  <p className="text-[var(--ink-2)] mt-0.5">
                    Pick any past open day in the calendar to review or catch up.
                  </p>
                </div>
              ) : dailyState.todayTask ? (
                <button
                  type="button"
                  onClick={() => {
                    selectTaskAndDefaultSubItem(dailyState.todayTask);
                    setEvalResult(null);
                  }}
                  className={`card-flat press w-full text-left p-2.5 space-y-1 ${
                    selectedTask?.id === dailyState.todayTask.id
                      ? "!bg-[var(--yellow)] !text-[#111]"
                      : ""
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <Mark
                      color={
                        dailyState.todayTask.status === "completed"
                          ? "acid"
                          : "blue"
                      }
                      className="text-[10px]"
                    >
                      {dailyState.todayTask.status === "completed"
                        ? "COMPLETED TODAY"
                        : "ACTIVE TODAY"}
                    </Mark>
                  </div>
                  <p className="text-xs sm:text-sm font-extrabold leading-snug">
                    {dailyState.todayTask.title}
                  </p>
                </button>
              ) : null}

              {dailyState.missedTasks.length > 0 && (
                <div className="pt-2 border-t border-[var(--line-soft)] space-y-1.5">
                  <span className="inline-flex items-center gap-1 font-mono text-[10px] font-black uppercase tracking-wide text-[var(--ink-2)]">
                    <CalendarDays className="h-3 w-3" />
                    Catch Up Open Days ({dailyState.missedTasks.length})
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {dailyState.missedTasks.map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => {
                          selectTaskAndDefaultSubItem(t);
                          setEvalResult(null);
                        }}
                        className={`rounded-[var(--r-sm)] border border-[var(--ink)] px-2 py-1 text-[11px] font-bold transition-colors ${
                          selectedTask?.id === t.id
                            ? "bg-[var(--yellow)] text-[#111]"
                            : "bg-[var(--paper-2)] hover:bg-[var(--surface)]"
                        }`}
                      >
                        D{t.calendarDay}: {t.title}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </Card>

            <Card variant="flat" className="lg:col-span-7 p-3.5 space-y-2.5 flex flex-col justify-between">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Label>14-Day Sprint Calendar</Label>
                  <span className="font-mono text-[10px] font-extrabold text-[var(--ink-2)]">
                    {dailyState.completedTasks.length}/{dailyState.totalWorkingDays} done
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <Link
                    href={`/tools?tool=${getPrimaryToolForRole(progress.roleId)}`}
                    className="btn press !h-7 !px-2.5 text-[11px]"
                  >
                    Open {getFriendlyToolLabel(progress.roleId)}
                  </Link>
                  <Link
                    href={getLearnLinkForRole(progress.roleId)}
                    className="btn press btn-primary !h-7 !px-2.5 text-[11px]"
                  >
                    <BookOpen className="h-3 w-3" />
                    Open {roleDef.shortLabel} Guide
                  </Link>
                </div>
              </div>

              <div className="grid grid-cols-7 lg:[grid-template-columns:repeat(14,minmax(0,1fr))] gap-1 text-center text-[10px] font-mono">
                {Array.from({ length: 14 }, (_, idx) => {
                  const d = idx + 1;
                  const isWknd = d === 6 || d === 7 || d === 13 || d === 14;
                  const isFuture = !isWknd && d > dailyState.currentCalendarDay;
                  const isToday = d === dailyState.currentCalendarDay;
                  const taskForDay = progress.tasks.find((t) => t.calendarDay === d);
                  const isDone = !isWknd && taskForDay?.status === "completed";
                  const isMissed =
                    !isWknd &&
                    !isFuture &&
                    d < dailyState.currentCalendarDay &&
                    !isDone;
                  const isSelectable = !isWknd && !isFuture && Boolean(taskForDay);
                  const isSelected = !isWknd && selectedTask?.calendarDay === d;

                  return (
                    <button
                      key={d}
                      type="button"
                      disabled={!isSelectable}
                      aria-disabled={!isSelectable}
                      aria-pressed={isSelected}
                      title={
                        isWknd
                          ? `Day ${d}: Weekend Off`
                          : isFuture
                            ? `Day ${d} is locked until Calendar Day ${d}`
                            : `View Day ${d}: ${taskForDay?.title ?? ""}`
                      }
                      onClick={() => {
                        if (isSelectable && taskForDay) {
                          selectTaskAndDefaultSubItem(taskForDay);
                          setEvalResult(null);
                        }
                      }}
                      className={`rounded-[var(--r-sm)] border px-1 py-1.5 font-bold transition-all ${
                        isWknd
                          ? "border-transparent bg-[var(--paper-2)] text-[var(--ink-3)] opacity-60 cursor-not-allowed"
                          : isFuture
                            ? "border-dashed border-[var(--ink-3)] bg-[var(--paper-2)] text-[var(--ink-3)] opacity-70 cursor-not-allowed"
                            : isDone
                              ? "border-[var(--ink)] bg-[var(--acid)] text-[#111] cursor-pointer hover:-translate-y-0.5"
                              : isToday
                                ? "border-[var(--ink)] bg-[var(--yellow)] text-[#111] cursor-pointer hover:-translate-y-0.5"
                                : isMissed
                                  ? "border-[var(--ink)] bg-[var(--coral)] text-[#111] cursor-pointer hover:-translate-y-0.5"
                                  : "border-[var(--ink)] bg-[var(--surface)] text-[var(--ink)] cursor-pointer hover:-translate-y-0.5"
                      } ${
                        isSelected
                          ? "ring-2 ring-[var(--ink)] ring-offset-1 shadow-[var(--sh-sm)]"
                          : ""
                      }`}
                    >
                      {isWknd ? "OFF" : `D${d}`}
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] font-bold text-[var(--ink-2)]">
                <div className="flex flex-wrap gap-x-2.5 gap-y-1">
                  <span className="inline-flex items-center gap-1">
                    <span className="h-2.5 w-2.5 rounded-xs border border-[var(--ink)] bg-[var(--yellow)]" />
                    Today
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="h-2.5 w-2.5 rounded-xs border border-[var(--ink)] bg-[var(--acid)]" />
                    Done
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="h-2.5 w-2.5 rounded-xs border border-[var(--ink)] bg-[var(--coral)]" />
                    Missed
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="h-2.5 w-2.5 rounded-xs border border-dashed border-[var(--ink-3)] bg-[var(--paper-2)] opacity-70" />
                    Locked
                  </span>
                </div>
                <span className="hidden sm:inline">Mon–Fri active · Sat/Sun off</span>
              </div>
            </Card>
          </div>

          {/* Full-Width Focused Task Workspace */}
          {selectedTask ? (
            <Card className="p-4 sm:p-6 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                <div className="space-y-1.5 min-w-0">
                  <div className="flex flex-wrap gap-2">
                    <Mark color={roleDef.color}>{roleDef.name}</Mark>
                    <Mark color="surface">
                      Calendar Day {selectedTask.calendarDay} / 14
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
                        ? "Completed ✓"
                        : selectedTask.calendarDay === dailyState.currentCalendarDay
                          ? "Today's Active Task"
                          : "Open Task (Catch Up)"}
                    </Mark>
                  </div>
                  <h2 className="headline text-xl sm:text-2xl">{selectedTask.title}</h2>
                  <p className="text-xs sm:text-sm text-[var(--ink-2)] leading-relaxed">
                    {selectedTask.plainEnglishSummary || selectedTask.description}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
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
                      >
                        Jump to Today (D{dailyState.currentCalendarDay})
                      </Button>
                    )}
                  <Button
                    type="button"
                    size="sm"
                    variant="default"
                    onClick={() => setShowInlinePreview((v) => !v)}
                    className="!h-9 text-xs shrink-0"
                  >
                    {showInlinePreview ? "Hide Live Preview" : "Show Live Preview"}
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="accent"
                    accentColor="yellow"
                    onClick={() => setSuperHintOpen(true)}
                    className="!h-9 text-xs shrink-0"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    Super Hint (Animation + Result)
                  </Button>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pb-1">
                {/* 5-Stage Slim Real Process Rail */}
                {(() => {
                  const stages = computeProcessStages({
                    hasStartedNotes: notes.trim().length > 10,
                    hasEditedIde: ideSyncCount > 0 || liveAuditLog.length > 0,
                    qualityReport: liveQualityReport ?? data.latestQualityReport,
                    allTestsPassed: Boolean(ideTestStatus?.allPassed),
                    hasPrOrCommit: false,
                    isDayCompleted: selectedTask.status === "completed",
                  });
                  return (
                    <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-mono">
                      {stages.map((st, idx) => (
                        <button
                          key={st.id}
                          type="button"
                          onClick={() => {
                            setViewTab("quality");
                            router.replace("/workspace?tab=quality", { scroll: false });
                          }}
                          className={`rounded-[var(--r-sm)] border border-[var(--ink)] px-2 py-0.5 font-extrabold transition-transform hover:-translate-y-0.5 ${
                            st.status === "done"
                              ? "bg-[var(--acid)] text-[#111]"
                              : st.status === "blocked"
                                ? "bg-[var(--coral)] text-[#111]"
                                : st.status === "active"
                                  ? "bg-[var(--yellow)] text-[#111]"
                                  : "bg-[var(--paper-2)] text-[var(--ink-2)]"
                          }`}
                        >
                          {idx + 1}. {st.label}
                        </button>
                      ))}
                    </div>
                  );
                })()}

                <div className="flex flex-wrap items-center gap-2">
                  {/* Mobile Focus Switcher */}
                  <div className="flex lg:hidden gap-1">
                    {(
                      [
                        { id: "all", label: "All" },
                        { id: "ticket", label: "Ticket" },
                        { id: "ide", label: "VS Code IDE" },
                      ] as const
                    ).map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setMobilePane(m.id)}
                        className={`rounded-[var(--r-sm)] border border-[var(--ink)] px-2 py-1 text-[10px] font-extrabold ${
                          mobilePane === m.id
                            ? "bg-[var(--yellow)] text-[#111]"
                            : "bg-[var(--surface)] text-[var(--ink)]"
                        }`}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>
                  {showCodeOrSqlEditor && (
                    <Button
                      type="button"
                      size="sm"
                      variant={fullIdeMode ? "primary" : "default"}
                      onClick={() => setFullIdeMode((v) => !v)}
                      className="hidden lg:inline-flex !h-8 !px-2.5 text-[11px]"
                    >
                      {fullIdeMode ? (
                        <>
                          <Minimize2 className="h-3.5 w-3.5" />
                          Split Ticket + IDE
                        </>
                      ) : (
                        <>
                          <Maximize2 className="h-3.5 w-3.5" />
                          Full IDE Mode
                        </>
                      )}
                    </Button>
                  )}
                </div>
              </div>

              {/* Side-by-Side Split: Visual Preview + 4 Bullets (Left) | Code / Solution Editor (Right) */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
                <div
                  className={`${
                    fullIdeMode ? "lg:col-span-12 lg:order-2" : "lg:col-span-5 lg:sticky lg:top-[72px]"
                  } ${mobilePane === "ide" ? "hidden lg:block" : "block"} space-y-3 min-w-0`}
                >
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

                  {/* Clean 4-Bullet Plain-English Task Brief */}
                  <div className="rounded-[var(--r)] border-2 border-[var(--ink)] bg-[var(--paper-2)] p-3.5 sm:p-4 space-y-2">
                    <Label>What You Need to Do</Label>
                    <ul className="list-disc pl-5 text-xs sm:text-sm space-y-1.5 text-[var(--ink)] leading-relaxed">
                      {taskBullets.map((bullet) => (
                        <li key={bullet}>{bullet}</li>
                      ))}
                    </ul>
                  </div>
                </div>

                <div
                  className={`${
                    fullIdeMode ? "lg:col-span-12 lg:order-1" : "lg:col-span-7"
                  } ${mobilePane === "ticket" ? "hidden lg:block" : "block"} space-y-3 min-w-0`}
                >
                  {/* Expected Result Evaluation Feedback (No % Score) */}
                  {evalResult && !evalResult.passed && (
                    <Card variant="accent" accentColor="coral" className="p-4 space-y-2">
                      <Label>Expected Result Not Matching</Label>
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
                        Need help? Click <strong>See Expected Result</strong> right below to view the line-by-line beginner guide.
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
                              <p className="text-xs font-bold">
                                {dailyState.lockedCount > 0
                                  ? `Great work! Come back on your next login day to unlock Day ${
                                      dailyState.currentCalendarDay + 1
                                    }, or click any previous day in the calendar to review.`
                                  : "Sprint complete!"}
                              </p>
                            )}
                          </div>
                        );
                      })()}
                    </Card>
                  ) : (
                    <form noValidate onSubmit={handleSubmitTask} className="space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <Label htmlFor="daily-notes">{editorLabel}</Label>
                        <Button
                          type="button"
                          size="sm"
                          variant="default"
                          onClick={() => setExpectedModalOpen(true)}
                          className="!h-8 !px-3 text-xs font-extrabold"
                        >
                          <BookOpen className="h-3.5 w-3.5" />
                          See Expected Result
                        </Button>
                      </div>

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
                          onTestsUpdated={(allPassed, summary) => {
                            setIdeSyncCount((c) => c + 1);
                            setIdeTestStatus({ allPassed, summary });
                          }}
                          onQualityUpdated={(report, repoFiles, auditEntries) => {
                            setLiveQualityReport(report);
                            setLiveRepoFiles(repoFiles);
                            setLiveAuditLog(auditEntries);
                          }}
                          onSnapshotPersist={({ files: snapFiles, qualityReport, auditLog: snapAudit }) => {
                            const stages = computeProcessStages({
                              hasStartedNotes: notes.trim().length > 10,
                              hasEditedIde: true,
                              qualityReport,
                              allTestsPassed: Boolean(ideTestStatus?.allPassed),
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

                      <Button
                        type="submit"
                        variant="primary"
                        size="lg"
                        disabled={busy}
                        className="w-full"
                      >
                        <Send className="h-4 w-4" />
                        {busy ? "Evaluating..." : "Submit Work"}
                      </Button>
                    </form>
                  )}
                </div>
              </div>
            </Card>
          ) : (
            <Card className="p-8 text-center space-y-3">
              <CheckCircle2 className="h-10 w-10 mx-auto text-[var(--success)]" />
              <h2 className="headline text-2xl">
                All Available Work Completed!
              </h2>
              <p className="text-sm text-[var(--ink-2)]">
                {dailyState.lockedCount > 0
                  ? `Come back on your next login day to unlock Day ${
                      dailyState.currentCalendarDay + 1
                    }.`
                  : "Sprint complete!"}
              </p>
            </Card>
          )}
        </div>
        )}
      </div>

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

      {expectedModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-3 sm:p-5 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-label="Expected Result Reference"
          onClick={() => setExpectedModalOpen(false)}
        >
          <div
            className="w-full max-w-2xl rounded-[var(--r)] border-2 border-[var(--ink)] bg-[var(--paper)] text-[var(--ink)] shadow-[var(--sh)] overflow-hidden my-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2 px-4 sm:px-5 py-3 border-b-2 border-[var(--ink)] bg-[var(--yellow)] text-[#111]">
              <div className="flex items-center gap-2 min-w-0">
                <BookOpen className="h-4 w-4 shrink-0" />
                <span className="headline text-base sm:text-lg truncate">
                  Expected Result Guide
                </span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <Button
                  type="button"
                  size="sm"
                  variant="default"
                  onClick={() => {
                    const txt =
                      expectedResultText ||
                      primarySubItem?.exampleFormat ||
                      "Explain what the user does, the validation or rule applied, and the verified output clearly.";
                    void navigator.clipboard?.writeText(txt);
                    setCopiedExpected(true);
                    setTimeout(() => setCopiedExpected(false), 1800);
                  }}
                  className="!h-8 text-xs bg-white text-[#111]"
                >
                  {copiedExpected ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-[var(--success)]" />
                      Copied ✓
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      Copy Expected Result
                    </>
                  )}
                </Button>
                <button
                  type="button"
                  onClick={() => setExpectedModalOpen(false)}
                  className="btn press !h-8 !w-8 !p-0 bg-white text-[#111]"
                  aria-label="Close Expected Result"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="p-4 sm:p-5 space-y-3">
              <p className="text-xs font-bold text-[var(--ink-2)]">
                Here is the expected result for this specific task. You can copy, study, or customize it in your own words or code below!
              </p>
              <pre className="rounded-[var(--r-sm)] border-2 border-[var(--ink)] bg-[var(--surface)] p-3.5 text-xs font-mono whitespace-pre-wrap text-[var(--ink)] leading-relaxed">
                {expectedResultText ||
                  primarySubItem?.exampleFormat ||
                  "Explain what the user does, the validation or rule applied, and the verified output clearly."}
              </pre>
            </div>

            <div className="px-4 sm:px-5 py-3 border-t-2 border-[var(--ink)] bg-[var(--paper-2)] flex items-center justify-end gap-2">
              <Button
                type="button"
                size="sm"
                variant="primary"
                onClick={() => setExpectedModalOpen(false)}
                className="!h-9"
              >
                Close
              </Button>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}

export default function StrictRoleDailyWorkspacePage() {
  return (
    <Suspense
      fallback={
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-6 screen-loader-backdrop">
          <ScreenLoaderCard label="Loading your role workspace..." />
        </div>
      }
    >
      <StrictRoleDailyWorkspaceContent />
    </Suspense>
  );
}
