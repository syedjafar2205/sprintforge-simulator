"use client";

import React, { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AlertTriangle,
  BookOpen,
  Bug,
  CalendarDays,
  CheckCircle2,
  FastForward,
  Lock,
  Send,
} from "lucide-react";
import { AppShell } from "../../components/jellykit/AppShell";
import { PlainEnglishDictionary } from "../../components/jellykit/PlainEnglishDictionary";
import { ScreenLoaderCard, useScreenReady } from "../../components/jellykit/ScreenLoader";
import { Button, Card, Input, Label, Mark } from "../../components/jellykit/ui";
import { ROLE_CATALOG, getLearnLinkForRole } from "../../domain/roles";
import { runHiddenUnitTestsAsync } from "../../domain/code-runner";
import { MiniIdePanel } from "../../components/workspace/MiniIdePanel";
import { MockInterviewPanel } from "../../components/workspace/MockInterviewPanel";
import { PeerReviewsCard } from "../../components/workspace/PeerReviewsCard";
import { PlacementFastTrackCard } from "../../components/workspace/PlacementFastTrackCard";
import { SquadChatPanel } from "../../components/workspace/SquadChatPanel";
import { StandupPanel } from "../../components/workspace/StandupPanel";
import type {
  DailyTask,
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
    tabParam === "interview"
      ? tabParam
      : "daily";
  const [data, setData] = useState<DailyWorkspacePayload | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [selectedTask, setSelectedTask] = useState<DailyTask | null>(null);

  useScreenReady(Boolean(data || loadError), "Loading your role workspace...");
  const [selectedSubItemId, setSelectedSubItemId] = useState<string | null>(null);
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
  const [prUrl, setPrUrl] = useState("");
  const [evalResult, setEvalResult] = useState<{
    passed: boolean;
    score: number;
    errors: string[];
    suggestions: string[];
  } | null>(null);
  const [bannerMsg, setBannerMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [viewTab, setViewTab] = useState<
    "daily" | "standups" | "chat" | "interview" | "roadmap"
  >(initialTab);
  const [standups, setStandups] = useState<Standup[]>([]);
  const [squadSubtasks, setSquadSubtasks] = useState<Subtask[]>([]);
  const [squadUsers, setSquadUsers] = useState<User[]>([]);
  const [tierFilter, setTierFilter] = useState<
    "all" | "Easy" | "Intermediate" | "Advanced" | "Production"
  >("all");
  const [expandedProjNum, setExpandedProjNum] = useState<number | null>(null);
  const [toolState, setToolState] = useState<{
    jiraCol?: string;
    jiraPriority?: string;
    jiraPoints?: number;
    jiraAcChecked?: boolean[];
    cmsLocale?: string;
    cmsStatus?: string;
    prApproved?: boolean;
    prMerged?: boolean;
    sentryResolved?: boolean;
    sqlStatements?: string[];
  } | null>(null);
  const [toolImportHint, setToolImportHint] = useState<string | null>(null);
  const [beginnerGuideDismissed, setBeginnerGuideDismissed] = useState(false);
  const [showFastTrack, setShowFastTrack] = useState(false);

  useEffect(() => {
    const t = searchParams.get("tab");
    if (
      t === "roadmap" ||
      t === "standups" ||
      t === "chat" ||
      t === "interview"
    ) {
      setViewTab(t);
    } else {
      setViewTab("daily");
    }
  }, [searchParams]);

  const selectTaskAndDefaultSubItem = useCallback((task: DailyTask | null) => {
    setSelectedTask(task);
    setSelectedSubItemId(
      task?.subItems.find((si) => si.status !== "completed")?.id ??
        task?.subItems[0]?.id ??
        null
    );
  }, []);

  const loadWorkspace = useCallback(async () => {
    setLoadError(null);
    let currentUserId = "";
    try {
      const res = await fetch("/api/daily");
      if (res.status === 401 || res.status === 403) {
        localStorage.removeItem("sprintforge_user");
        router.replace("/?login=required");
        return;
      }
      if (!res.ok) {
        setLoadError(`Workspace failed to load (HTTP ${res.status}).`);
        return;
      }
      const json = (await res.json()) as DailyWorkspacePayload;
      currentUserId = json.user.id;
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
      const tRes = await fetch("/api/tools/state");
      if (tRes.ok) {
        const tJson = (await tRes.json()) as {
          workspace?: {
            jiraCol?: string;
            jiraPriority?: string;
            jiraPoints?: number;
            jiraAcChecked?: boolean[];
            cmsLocale?: string;
            cmsStatus?: string;
            prApproved?: boolean;
            prMerged?: boolean;
            sentryResolved?: boolean;
            sqlStatements?: string[];
          };
        };
        setToolState(tJson.workspace ?? null);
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
    liveEvent,
    canChooseRole,
    rolesCoveredCount,
  } = data;
  const filteredRoadmap =
    tierFilter === "all"
      ? roadmap
      : roadmap.filter((r) => r.difficulty === tierFilter);
  const activeSubItem =
    selectedTask?.subItems.find((si) => si.id === selectedSubItemId) ??
    selectedTask?.subItems[0] ??
    null;

  const activeSlot = activeSubItem?.id.match(/-t([1-4])$/)?.[1] ?? "1";
  const showCodeOrSqlEditor =
    activeSlot === "1" &&
    (progress.roleId === "frontend" ||
      progress.roleId === "backend" ||
      progress.roleId === "data_eng" ||
      progress.roleId === "auto_qa" ||
      progress.roleId === "devops");

  const editorLabel =
    activeSlot === "4"
      ? "Write Your Interview STAR Summary (Situation, Task, Action, Result)"
      : activeSlot === "2"
        ? "Write Edge-Case & Failure Handling"
        : activeSlot === "3"
          ? "Write Verification Evidence (Expected vs Actual / Status Codes)"
          : progress.roleId === "data_eng"
            ? "Write SQL Query / Schema Migration"
            : progress.roleId === "manual_qa"
              ? "Write Test Cases (Steps -> Expected -> Actual)"
              : showCodeOrSqlEditor
                ? `Write Your ${roleDef.name} Code / Config`
                : `Write Your ${roleDef.name} Deliverable`;

  const editorPlaceholder =
    activeSlot === "4"
      ? "Situation: ... Task: ... Action: ... Result: ..."
      : activeSlot === "2"
        ? "Handle null/empty input, 0 value, timeout, or 400/404 error..."
        : activeSlot === "3"
          ? "Expected: 200 OK with JSON... Actual: Verified 200 OK & 400 on invalid input..."
          : progress.roleId === "data_eng"
            ? "CREATE TABLE products (id UUID PRIMARY KEY, ...);\nCREATE INDEX idx_products_cat ON products(category);"
            : progress.roleId === "manual_qa"
              ? "Step 1: Enter 0 stock -> Expected: Disabled button -> Actual: Passed"
              : progress.roleId === "backend"
                ? "export async function GET(req: Request) {\n  if (!id) return Response.json({ error: 'Invalid' }, { status: 400 });\n  return Response.json({ ok: true }, { status: 200 });\n}"
                : `Write your ${roleDef.name} work here...`;

  const isBeginnerGuidedMode = progress.projectNumber <= 2;
  const guidedSampleLines = (
    activeSubItem?.exampleFormat || editorPlaceholder
  )
    .split("\n")
    .map((l) => l.trimEnd())
    .filter(Boolean);

  function handleInsertNextGuidedLine() {
    if (guidedSampleLines.length === 0) return;
    const currentLines = notes ? notes.split("\n") : [];
    const nextIdx = Math.min(currentLines.length, guidedSampleLines.length - 1);
    const nextLine = guidedSampleLines[nextIdx];
    if (!notes.trim()) {
      setNotes(nextLine);
    } else if (currentLines.length < guidedSampleLines.length) {
      setNotes(`${notes}\n${nextLine}`);
    }
  }

  async function handleSubmitTask(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedTask) return;
    setBusy(true);
    setEvalResult(null);
    setBannerMsg(null);

    try {
      let computedCiStatus: "passed" | "failed" | "not_required" = "passed";
      let runtimeRunCount = ideSyncCount;

      if (showCodeOrSqlEditor && activeSlot === "1" && !ideTestStatus?.allPassed) {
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
              score: Math.round((passCnt / Math.max(1, autoTests.length)) * 100),
              errors: autoTests.filter((t) => !t.passed).map((t) => `${t.name}: ${t.detail}`),
              suggestions: [
                "Fix the failing unit/boundary test checks above or click 'Run Hidden Unit Tests' in the Mini-IDE.",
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
          subItemId: selectedSubItemId ?? undefined,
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
            return prUrl.trim()
              ? { prUrl: prUrl.trim(), notes, telemetry }
              : { notes, telemetry };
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
          setPrUrl("");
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
            {/* Strict Role & Project Header */}
            <Card variant="accent" accentColor={roleDef.color} className="p-4 sm:p-6 space-y-2.5 sm:space-y-3">
              {data.examHoliday?.paused && (
                <div className="rounded-[var(--r-sm)] border-2 border-[var(--ink)] bg-[var(--yellow)] text-[#111] px-3 py-2 text-xs font-extrabold">
                  Semester Exam Pause Active ({data.examHoliday.reason}) — Missed-day penalties are paused so you can focus cleanly on exams.
                </div>
              )}
              <div className="flex flex-wrap items-center gap-2">
                <Mark color="surface">Project {progress.projectNumber} / 100</Mark>
                <Mark color={projectTrack.color}>{projectTrack.difficulty}</Mark>
                <Mark color="yellow">Sprint {progress.sprintNumber} / 5 (2 Weeks)</Mark>
                <Mark color="acid">
                  Day {dailyState.currentCalendarDay} / 14 · Sat/Sun Off
                </Mark>
                <Mark color="lavender">
                  Roles Covered: {rolesCoveredCount} / 14
                </Mark>
              </div>
              <h1 className="display text-2xl sm:text-3xl">
                {projectTrack.name} — {roleDef.name} Workspace
              </h1>
              {projectTrack.realWorldScenario && (
                <p className="text-xs sm:text-sm font-bold text-[var(--ink)]">
                  Today&apos;s Product Goal: {projectTrack.realWorldScenario}
                </p>
              )}
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm font-medium text-[var(--ink-2)]">
                <p>
                  {canChooseRole && !user.isSandboxTester ? (
                    <>
                      All 14 company roles completed! You can now pick any role
                      you want for Projects 15–100.
                    </>
                  ) : (
                    <>
                      Focused MNC Seat: right now you handle{" "}
                      <strong>{roleDef.name}</strong> tickets while 13 teammates
                      handle the other stages ({" "}
                      <Link href="/flow" className="underline font-bold text-[var(--ink)]">
                        see how all 14 roles connect
                      </Link>
                      ).
                    </>
                  )}
                </p>
                {progress.projectNumber < 41 && (
                  <button
                    type="button"
                    onClick={() => setShowFastTrack((v) => !v)}
                    className="text-xs font-extrabold underline text-[var(--ink)] shrink-0"
                  >
                    {showFastTrack ? "Hide Skip-Basics Check" : "Already experienced? Skip Basics ->"}
                  </button>
                )}
              </div>
              {(projectTrack.techStack?.length ?? 0) > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-0.5">
                  {projectTrack.techStack!.map((tech) => (
                    <span
                      key={tech}
                      className="rounded-[var(--r-sm)] border border-[var(--ink)] bg-[var(--surface)] px-2 py-0.5 text-[10px] font-mono font-extrabold"
                    >
                      {tech}
                    </span>
                  ))}
                </div>
              )}
            </Card>

            {showFastTrack && (
              <PlacementFastTrackCard
                userId={user.id}
                projectNumber={progress.projectNumber}
                graduationYear={user.graduationYear}
                academicStage={user.academicStage}
                onFastTracked={loadWorkspace}
              />
            )}

            {/* Sticky 4-Tab Workspace Mode Dock (pinned beneath 56px navbar on Mobile, Tablet & Desktop) */}
            <div className="sticky top-[55px] z-30 -mx-4 lg:-mx-6 px-4 lg:px-6 pt-1.5 pb-1.5 sm:pt-2 sm:pb-2 bg-[var(--paper)]">
              <div className="rounded-[var(--r)] border-2 border-[var(--ink)] bg-[var(--surface)] p-1.5 sm:p-2 shadow-[var(--sh-sm)] grid grid-cols-2 sm:grid-cols-4 gap-1.5 sm:gap-2">
                <Button
                  size="sm"
                  variant={viewTab === "daily" ? "primary" : "default"}
                  className="w-full justify-center !h-8 sm:!h-9 text-[11px] sm:text-xs whitespace-nowrap"
                  onClick={() => {
                    setViewTab("daily");
                    router.replace("/workspace", { scroll: false });
                  }}
                >
                  Daily Work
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
                  className="w-full justify-center !h-8 sm:!h-9 text-[11px] sm:text-xs whitespace-nowrap"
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

        {viewTab === "standups" ? (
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
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left (Sticky beneath 4-tab bar): Today's Work + Missed Days + 14-Day Calendar */}
          <div className="lg:col-span-4 min-w-0 space-y-4 lg:sticky lg:top-[132px]">
            {/* Open Past Days (Catch Up) */}
            {dailyState.missedTasks.length > 0 && (
              <Card className="p-4 space-y-2.5 bg-[var(--paper-2)]">
                <div className="flex items-center justify-between">
                  <Label className="text-[var(--ink)] flex items-center gap-1.5">
                    <CalendarDays className="h-3.5 w-3.5" />
                    Open Past Days ({dailyState.missedTasks.length})
                  </Label>
                </div>
                <div className="space-y-2">
                  {dailyState.missedTasks.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => {
                        selectTaskAndDefaultSubItem(t);
                        setEvalResult(null);
                      }}
                      className={`card-flat press w-full text-left p-3 space-y-1 ${
                        selectedTask?.id === t.id ? "!bg-[var(--yellow)] !text-[#111]" : "bg-[var(--surface)]"
                      }`}
                    >
                      <div className="flex justify-between items-center">
                        <Mark color="yellow" className="text-[10px]">
                          Day {t.calendarDay} · Open to Finish
                        </Mark>
                      </div>
                      <p className="text-xs font-extrabold">{t.title}</p>
                    </button>
                  ))}
                </div>
              </Card>
            )}

            {/* Present Day Work */}
            <Card className="p-4 space-y-3">
              <Label>Today&apos;s Work (Calendar Day {dailyState.currentCalendarDay})</Label>
              {dailyState.isTodayWeekend ? (
                <Card variant="flat" className="p-4 bg-[var(--paper-2)] space-y-1">
                  <p className="text-sm font-extrabold">
                    Weekend Off (Saturday / Sunday)
                  </p>
                  <p className="text-xs text-[var(--ink-2)]">
                    No new task today. You can still catch up on any missed days
                    above!
                  </p>
                </Card>
              ) : dailyState.todayTask ? (
                <button
                  type="button"
                  onClick={() => {
                    selectTaskAndDefaultSubItem(dailyState.todayTask);
                    setEvalResult(null);
                  }}
                  className={`card-flat press w-full text-left p-3.5 space-y-1.5 ${
                    selectedTask?.id === dailyState.todayTask.id
                      ? "!bg-[var(--yellow)] !text-[#111]"
                      : ""
                  }`}
                >
                  <div className="flex justify-between items-center">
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
                        : "PRESENT DAY"}
                    </Mark>
                  </div>
                  <p className="text-sm font-extrabold">
                    {dailyState.todayTask.title}
                  </p>
                </button>
              ) : null}
            </Card>

            {/* Locked Future Days */}
            <Card variant="flat" className="p-4 space-y-1.5">
              <div className="flex items-center gap-2">
                <Lock className="h-4 w-4" />
                <Label>Upcoming Days Locked ({dailyState.lockedCount})</Label>
              </div>
              <p className="text-xs text-[var(--ink-2)]">
                Future days unlock strictly one day at a time on your next-day
                login.
              </p>
            </Card>

            {/* 14-Day Sprint Calendar Grid (Sat/Sun Off) */}
            <Card variant="flat" className="p-4 space-y-2.5">
              <div className="space-y-0.5">
                <Label>14-Day Sprint Calendar (Sat/Sun Off)</Label>
                <p className="text-[11px] text-[var(--ink-2)]">
                  Click today or any previous day to view its work. Future days stay locked.
                </p>
              </div>
              <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-mono">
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
              <div className="flex flex-wrap gap-x-2.5 gap-y-1 text-[10px] font-bold text-[var(--ink-2)] pt-0.5">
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
              <div className="grid grid-cols-1 gap-1.5 mt-2">
                <Link
                  href={getLearnLinkForRole(progress.roleId)}
                  className="btn press btn-primary w-full !h-8 text-xs"
                >
                  <BookOpen className="h-3.5 w-3.5" />
                  Learn {roleDef.name} Visually
                </Link>
                <Link href="/flow" className="btn press w-full !h-8 text-xs">
                  See All 14 Team Roles &amp; Products
                </Link>
                <Link href="/tools?tool=github" className="btn press w-full !h-8 text-xs">
                  <Bug className="h-3.5 w-3.5" />
                  Practice Spot-the-Bug Code Review
                </Link>
              </div>
            </Card>

            {/* Completed Days */}
            <Card variant="flat" className="p-4 space-y-2">
              <Label>
                Completed This Sprint ({dailyState.completedTasks.length}/
                {dailyState.totalWorkingDays})
              </Label>
              {dailyState.completedTasks.length === 0 ? (
                <p className="text-xs text-[var(--ink-3)]">
                  Complete all 4 tasks on the right to finish today&apos;s work.
                </p>
              ) : (
                dailyState.completedTasks.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => {
                      selectTaskAndDefaultSubItem(t);
                      setEvalResult(null);
                    }}
                    className={`flex w-full items-center gap-2 rounded-[var(--r-sm)] px-2 py-1 text-left text-xs font-bold transition-colors ${
                      selectedTask?.id === t.id
                        ? "bg-[var(--acid)] text-[#111] border border-[var(--ink)]"
                        : "text-[var(--success)] hover:bg-[var(--paper-2)]"
                    }`}
                  >
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">
                      D{t.calendarDay}: {t.title}
                    </span>
                  </button>
                ))
              )}
            </Card>

            {/* Role Quick-Reference & Live MNC Tool Sync */}
            <Card variant="flat" className="p-4 space-y-2.5 bg-[var(--paper-2)]">
              <Label>
                {isBeginnerGuidedMode
                  ? "Guided Mode (Projects 1–2 · First 10 Sprints)"
                  : "Independent Mode (Project 3+)"}
              </Label>
              <p className="text-xs text-[var(--ink-2)]">
                <strong>Your Work Tool:</strong>{" "}
                {getFriendlyToolLabel(progress.roleId)} ·{" "}
                <strong>Roles Mastered:</strong> {rolesCoveredCount}/14
              </p>
              {toolState && (
                <div className="rounded-[var(--r-sm)] border border-[var(--line-mid)] bg-[var(--surface)] p-2.5 space-y-1 text-[11px]">
                  <p className="font-extrabold text-[var(--ink)]">Team Tools Progress:</p>
                  <p className="text-[var(--ink-2)] font-mono">
                    Board: {(toolState.jiraCol ?? "in_progress").replace(/_/g, " ")} (
                    {(toolState.jiraAcChecked ?? []).filter(Boolean).length}/
                    {Math.max(3, (toolState.jiraAcChecked ?? []).length)} checks)
                  </p>
                  <p className="text-[var(--ink-2)] font-mono">
                    Code PR: {toolState.prMerged ? "Merged ✓" : toolState.prApproved ? "Approved ✓" : "In Review"} · DB:{" "}
                    {toolState.sqlStatements?.length ?? 0} queries · Errors:{" "}
                    {toolState.sentryResolved ? "Fixed ✓" : "Watching"}
                  </p>
                </div>
              )}
              <Link
                href={`/tools?tool=${getPrimaryToolForRole(progress.roleId)}`}
                className="btn press w-full !h-8 text-xs"
              >
                Open {getFriendlyToolLabel(progress.roleId)}
              </Link>
              <div className="grid grid-cols-2 gap-1.5">
                <Link href="/tools?tool=jira" className="btn press !h-7 text-[11px]">
                  Jira Board
                </Link>
                <Link href="/tools?tool=postman" className="btn press !h-7 text-[11px]">
                  Postman API
                </Link>
                <Link href="/tools?tool=db" className="btn press !h-7 text-[11px]">
                  DB Studio
                </Link>
                <Link href="/tools?tool=github" className="btn press !h-7 text-[11px]">
                  GitHub PR
                </Link>
              </div>
            </Card>
          </div>

          {/* Right: Active Task Submission & Hidden Evaluator Feedback */}
          <div className="lg:col-span-8 min-w-0">
            {selectedTask ? (
              <Card className="p-6 space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div className="space-y-1.5">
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
                    <h2 className="headline text-2xl">{selectedTask.title}</h2>
                    <p className="text-sm text-[var(--ink-2)]">
                      {selectedTask.description}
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
                    <Link
                      href={`/tools?tool=${getPrimaryToolForRole(progress.roleId)}`}
                      title="Open Sprint Tool"
                      className="btn press !h-9 text-xs shrink-0"
                    >
                      Open {getFriendlyToolLabel(progress.roleId)}
                    </Link>
                  </div>
                </div>

                {/* Live Company Incident / Bug / Slack Alert */}
                {liveEvent && (
                  <Card
                    variant="accent"
                    accentColor={
                      liveEvent.severity === "P0_PROD"
                        ? "coral"
                        : liveEvent.severity === "P1_BUG"
                          ? "orange"
                          : "cyan"
                    }
                    className="p-4 space-y-2"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Mark color="surface">{liveEvent.severity}</Mark>
                        <span className="label text-[10px]">
                          From: {liveEvent.sender}
                        </span>
                      </div>
                      <span className="label text-[10px]">
                        LIVE REAL-TIME SCENARIO
                      </span>
                    </div>
                    <h3 className="text-sm font-extrabold">{liveEvent.title}</h3>
                    <p className="text-xs text-[var(--ink-2)]">
                      {liveEvent.message}
                    </p>
                    <pre className="rounded-[var(--r-sm)] border-2 border-[var(--ink)] bg-[var(--surface)] p-2.5 text-[11px] font-mono whitespace-pre-wrap">
                      {liveEvent.artifactSnippet}
                    </pre>
                  </Card>
                )}

                {/* 4 Interview-Ready Learnings */}
                {selectedTask.learnings.length > 0 && (
                  <Card variant="flat" className="p-4 space-y-2.5 bg-[var(--paper-2)]">
                    <Label className="flex items-center gap-1.5">
                      <BookOpen className="h-3.5 w-3.5" />
                      1. Understand Today&apos;s Work (Basic &rarr; Advanced)
                    </Label>
                    <ul className="list-disc pl-4 text-xs space-y-1.5 text-[var(--ink-2)]">
                      {selectedTask.learnings.map((l) => (
                        <li key={l}>{l}</li>
                      ))}
                    </ul>
                    <PlainEnglishDictionary
                      sourceText={`${selectedTask.title} ${selectedTask.description} ${liveEvent?.message ?? ""} ${selectedTask.learnings.join(" ")}`}
                      heading="Simple Words Helper (Terms in Today's Task)"
                    />
                  </Card>
                )}

                {/* 4 Daily Tasks Checklist */}
                {selectedTask.subItems.length > 0 && (
                  <div className="space-y-2">
                    <Label>
                      2. Your 4 Tasks Today (Finish All 4 to Complete Day {selectedTask.calendarDay})
                    </Label>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {selectedTask.subItems.map((si) => {
                        const isPicked = selectedSubItemId === si.id;
                        return (
                          <button
                            key={si.id}
                            type="button"
                            onClick={() => {
                              setSelectedSubItemId(si.id);
                              setEvalResult(null);
                            }}
                            className={`card-flat press text-left p-3 space-y-1 ${
                              si.status === "completed"
                                ? "!bg-[var(--acid)] !text-[#111]"
                                : isPicked
                                  ? "!bg-[var(--yellow)] !text-[#111]"
                                  : ""
                            }`}
                          >
                            <div className="flex items-center justify-between gap-1">
                              <span className="text-xs font-extrabold">
                                {si.label}
                              </span>
                              {si.status === "completed" && (
                                <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                              )}
                            </div>
                            <p className="text-[11px] text-[var(--ink-2)]">
                              {si.promptHint}
                            </p>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Day-1 Guided Beginner Checklist (Zero -> First Shipped Deliverable) */}
                {progress.projectNumber === 1 &&
                  dailyState.completedTasks.length === 0 &&
                  !beginnerGuideDismissed && (
                    <Card variant="accent" accentColor="acid" className="p-4 space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <Label className="text-[#111]">
                          First-Time Beginner Checklist (3 Quick Steps to Ship Day 1)
                        </Label>
                        <button
                          type="button"
                          onClick={() => setBeginnerGuideDismissed(true)}
                          className="text-xs font-extrabold underline text-[#111]"
                        >
                          Dismiss
                        </button>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs text-[#111]">
                        <Link
                          href={getLearnLinkForRole(progress.roleId)}
                          className="rounded-[var(--r-sm)] border-2 border-[var(--ink)] bg-white p-2.5 font-bold hover:bg-[var(--yellow)] transition-colors"
                        >
                          1. Read your {roleDef.shortLabel} lesson &rarr;
                        </Link>
                        <Link
                          href={`/tools?tool=${getPrimaryToolForRole(progress.roleId)}`}
                          className="rounded-[var(--r-sm)] border-2 border-[var(--ink)] bg-white p-2.5 font-bold hover:bg-[var(--yellow)] transition-colors"
                        >
                          2. Try {getPrimaryToolForRole(progress.roleId).toUpperCase()} tool &amp; copy proof &rarr;
                        </Link>
                        <div className="rounded-[var(--r-sm)] border-2 border-[var(--ink)] bg-white p-2.5 font-bold">
                          3. Fill Tasks 1–4 below &amp; Submit!
                        </div>
                      </div>
                    </Card>
                  )}

                {/* Clear Step-by-Step Task Brief + Beginner Guided Hints (Projects 1-2 / First 10 Sprints) */}
                {activeSubItem && (
                  <Card variant="flat" className="p-4 space-y-3 border-2 border-[var(--ink)] bg-[var(--surface)]">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <Label>How to Complete: {activeSubItem.label}</Label>
                      {isBeginnerGuidedMode && (
                        <Mark color="yellow" className="text-[10px]">
                          Guided Hint Mode · Sprint {progress.sprintNumber}/5 (Projects 1–2)
                        </Mark>
                      )}
                    </div>
                    {isBeginnerGuidedMode && (
                      <div className="rounded-[var(--r-sm)] border border-[var(--line-mid)] bg-[var(--paper-2)] p-3 text-xs space-y-1">
                        <p className="font-extrabold text-[var(--ink)]">
                          Plain-English Explanation &amp; Hint:
                        </p>
                        <p className="text-[var(--ink-2)] leading-relaxed">
                          {activeSlot === "1"
                            ? `Write your ${roleDef.name} solution for "${selectedTask.title}" in simple, concrete steps (mention real field names, URL paths, status codes like 200/400, or test rules—not vague guesses).`
                            : activeSlot === "2"
                              ? "Think like an impatient real user: what happens if someone submits blank text, quantity 0, clicks Pay twice quickly, or loses Wi-Fi? Write your exact safe guard."
                              : activeSlot === "3"
                                ? "Try your fix inside Company Tools (Postman / DB Studio / Figma / Jira / Sentry) and write down Expected Output vs What Actually Happened."
                                : "Put today's work into 2–3 clear human sentences (Situation -> Action -> Result) so you can explain it confidently in real job interviews."}
                        </p>
                      </div>
                    )}
                    <ol className="list-decimal pl-4 text-xs space-y-1 text-[var(--ink)]">
                      {(activeSubItem.steps ?? []).map((st) => (
                        <li key={st}>{st}</li>
                      ))}
                    </ol>
                    {activeSubItem.exampleFormat && (
                      <div className="pt-1">
                        <span className="label text-[10px]">Example Expected Format:</span>
                        <pre className="mt-1 rounded-[var(--r-sm)] border border-[var(--line-mid)] bg-[var(--paper-2)] p-2 text-[11px] font-mono whitespace-pre-wrap">
                          {activeSubItem.exampleFormat}
                        </pre>
                      </div>
                    )}
                  </Card>
                )}

                {evalResult && !evalResult.passed && (
                  <Card variant="accent" accentColor="coral" className="p-4 space-y-2">
                    <Label>
                      Not Matched With Expected Result ({evalResult.score}%)
                    </Label>
                    <p className="text-xs font-extrabold">Explanation:</p>
                    <ul className="list-disc pl-4 text-xs space-y-0.5 font-bold">
                      {evalResult.errors.map((err) => (
                        <li key={err}>{err}</li>
                      ))}
                    </ul>
                    <div className="pt-2 border-t border-[var(--ink)]">
                      <p className="text-xs font-extrabold">Hint to Fix:</p>
                      <ul className="list-disc pl-4 text-xs space-y-0.5">
                        {evalResult.suggestions.map((sug) => (
                          <li key={sug}>{sug}</li>
                        ))}
                      </ul>
                      <div className="pt-2">
                        <Link
                          href={getLearnLinkForRole(progress.roleId)}
                          className="btn press !h-7 text-[11px] bg-white text-[#111]"
                        >
                          <BookOpen className="h-3 w-3" />
                          Review {roleDef.shortLabel} Concept in Academy &rarr;
                        </Link>
                      </div>
                    </div>
                  </Card>
                )}

                {evalResult && evalResult.passed && (
                  <Card variant="accent" accentColor="acid" className="p-3 text-xs font-extrabold">
                    Matched Expected Result (100%) — Task completed!
                  </Card>
                )}

                {showCodeOrSqlEditor && activeSlot === "1" && (
                  <MiniIdePanel
                    roleId={progress.roleId}
                    projectSlug={projectTrack.id}
                    onSyncToSubmission={(ideCode, idePrUrl) => {
                      setNotes(ideCode);
                      setIdeSyncCount((c) => c + 1);
                      if (idePrUrl) setPrUrl(idePrUrl);
                    }}
                    onTestsUpdated={(allPassed, summary) => {
                      setIdeSyncCount((c) => c + 1);
                      setIdeTestStatus({ allPassed, summary });
                    }}
                  />
                )}
                {showCodeOrSqlEditor && activeSlot === "1" && ideTestStatus && (
                  <div
                    className={`rounded-[var(--r-sm)] border-2 border-[var(--ink)] px-3 py-1.5 text-xs font-extrabold ${
                      ideTestStatus.allPassed
                        ? "bg-[var(--acid)] text-[#111]"
                        : "bg-[var(--coral)] text-[#111]"
                    }`}
                  >
                    Live Code Gate: {ideTestStatus.summary}
                  </div>
                )}

                {selectedTask.status === "completed" || activeSubItem?.status === "completed" ? (
                  <Card variant="accent" accentColor="acid" className="p-4 space-y-2.5 text-[#111]">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <CheckCircle2 className="h-4 w-4 shrink-0" />
                        <span className="text-xs font-extrabold">
                          {selectedTask.status === "completed"
                            ? `Day ${selectedTask.calendarDay} Completed & Verified`
                            : `Completed Step: ${activeSubItem?.label}`}
                        </span>
                      </div>
                      {selectedTask.status !== "completed" && (
                        <Button
                          type="button"
                          size="sm"
                          variant="default"
                          onClick={() => {
                            const nextPending = selectedTask.subItems.find(
                              (si) => si.status !== "completed"
                            );
                            if (nextPending) {
                              setSelectedSubItemId(nextPending.id);
                              setEvalResult(null);
                            }
                          }}
                        >
                          Next Pending Task &rarr;
                        </Button>
                      )}
                    </div>
                    {(() => {
                      const savedNotes =
                        typeof activeSubItem?.submittedPayload?.notes === "string"
                          ? activeSubItem.submittedPayload.notes
                          : typeof selectedTask.submittedPayload?.notes === "string"
                            ? selectedTask.submittedPayload.notes
                            : null;
                      const savedPrUrl =
                        typeof activeSubItem?.submittedPayload?.prUrl === "string"
                          ? activeSubItem.submittedPayload.prUrl
                          : typeof selectedTask.submittedPayload?.prUrl === "string"
                            ? selectedTask.submittedPayload.prUrl
                            : null;
                      return (
                        <div className="space-y-1.5">
                          {savedPrUrl && (
                            <p className="text-xs font-bold break-all">
                              PR / Link: {savedPrUrl}
                            </p>
                          )}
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
                          {selectedTask.status === "completed" &&
                            selectedTask.calendarDay === dailyState.currentCalendarDay && (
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
                <form onSubmit={handleSubmitTask} className="space-y-4">
                  <Card variant="flat" className="p-3 bg-[var(--paper-2)] text-xs font-bold text-[var(--ink-2)]">
                    Note: Don&apos;t use AI to copy answers. This is for your real
                    learning—if you cheat here, you&apos;re only cheating yourself
                    in real interviews.
                  </Card>
                  {showCodeOrSqlEditor && activeSlot === "1" && progress.roleId !== "data_eng" && (
                    <div className="space-y-1">
                      <Label htmlFor="daily-pr">GitHub PR URL (Optional)</Label>
                      <Input
                        id="daily-pr"
                        placeholder="https://github.com/org/repo/pull/12"
                        value={prUrl}
                        onChange={(e) => setPrUrl(e.target.value)}
                      />
                    </div>
                  )}
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <Label htmlFor="daily-notes">{editorLabel}</Label>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {showCodeOrSqlEditor && activeSlot === "1" && (
                          <Link
                            href="/playground"
                            className="btn press !h-8 text-xs"
                          >
                            Test in Playground &rarr;
                          </Link>
                        )}
                        {toolState && (
                          <Button
                            type="button"
                            size="sm"
                            variant="default"
                            onClick={() => {
                              const acDone = (toolState.jiraAcChecked ?? []).filter(Boolean).length;
                              const acTotal = Math.max(3, (toolState.jiraAcChecked ?? []).length);
                              const ticketKey = `${projectTrack.id.toUpperCase()}-P${progress.projectNumber}S${progress.sprintNumber}`;
                              const proofLines = [
                                `[MNC Workbench Evidence · ${ticketKey}]`,
                                `- Jira: ${(toolState.jiraCol ?? "in_progress").toUpperCase()} (${acDone}/${acTotal} AC checked, ${toolState.jiraPoints ?? 3} pts, ${toolState.jiraPriority ?? "P1 High"})`,
                                `- GitHub PR: ${toolState.prMerged ? "Merged" : toolState.prApproved ? "Approved & CI Passed" : "Ready for Review"}`,
                                `- PostgreSQL Studio: ${toolState.sqlStatements?.length ?? 0} persisted SQL changes`,
                                `- Contentful CMS: ${toolState.cmsStatus ?? "Draft"} (${toolState.cmsLocale ?? "en-IN"}) · Sentry: ${toolState.sentryResolved ? "P0 Resolved" : "Monitored"}`,
                              ].join("\n");
                              setNotes((prev) =>
                                prev.trim() ? `${prev.trim()}\n\n${proofLines}` : proofLines
                              );
                              if (showCodeOrSqlEditor && !prUrl.trim()) {
                                setPrUrl(`https://github.com/roleloop/${projectTrack.id}/pull/142`);
                              }
                              setToolImportHint("Synced live MNC Tooling proof into your submission!");
                            }}
                          >
                            Import Tool Proof
                          </Button>
                        )}
                        {isBeginnerGuidedMode && guidedSampleLines.length > 0 && (
                          <Button
                            type="button"
                            size="sm"
                            variant="accent"
                            accentColor="mint"
                            onClick={handleInsertNextGuidedLine}
                          >
                            Show / Insert Next Line (+1)
                          </Button>
                        )}
                      </div>
                    </div>
                    {toolImportHint && (
                      <p className="text-[11px] font-bold text-[var(--success)]">
                        {toolImportHint}
                      </p>
                    )}
                    {isBeginnerGuidedMode && guidedSampleLines.length > 0 && (
                      <p className="text-[11px] font-mono text-[var(--ink-2)] bg-[var(--paper-2)] rounded-[var(--r-sm)] px-2.5 py-1.5 border border-[var(--line-soft)]">
                        Next Guided Line:{" "}
                        <span className="font-bold text-[var(--ink)]">
                          {guidedSampleLines[
                            Math.min(
                              notes ? notes.split("\n").length : 0,
                              guidedSampleLines.length - 1
                            )
                          ]}
                        </span>
                      </p>
                    )}
                    <textarea
                      id="daily-notes"
                      rows={6}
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
                      className={`w-full rounded-[var(--r)] border-2 border-[var(--ink)] bg-[var(--field)] p-3 text-sm ${
                        showCodeOrSqlEditor ? "font-mono text-xs" : ""
                      }`}
                      required
                    />
                  </div>
                  <Button
                    type="submit"
                    variant="primary"
                    size="lg"
                    disabled={busy}
                    className="w-full"
                  >
                    <Send className="h-4 w-4" />
                    {busy ? "Evaluating..." : "Submit & Evaluate Against Expected Result"}
                  </Button>
                </form>
                )}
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
        </div>
        )}
      </div>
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
