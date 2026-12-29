"use client";

import React, { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  Activity,
  Database,
  FileText,
  Figma,
  GitBranch,
  HelpCircle,
  Kanban,
  Lock,
  Maximize2,
  Minimize2,
  Play,
  Table2,
} from "lucide-react";
import { AppShell } from "../../components/roleloop/AppShell";
import { RoleLoopIsoIcon, type IsoIconName } from "../../components/roleloop/RoleLoopIsoIcon";
import { AppIconTile, type AppIconName } from "../../components/roleloop/AppIconTile";
import {
  LobbyTourButton,
  LobbyWalkthrough,
  TOOLS_WALKTHROUGH_STEPS,
  useFirstTimeScreenTour,
} from "../../components/roleloop/LobbyWalkthrough";
import { useScreenReady } from "../../components/roleloop/ScreenLoader";
import { Button, Card, Mark } from "../../components/roleloop/ui";
import { ContentfulTool } from "../../components/tools/ContentfulTool";
import { DbStudioTool } from "../../components/tools/DbStudioTool";
import { FigmaTool } from "../../components/tools/FigmaTool";
import { GithubPrTool } from "../../components/tools/GithubPrTool";
import { JiraTool } from "../../components/tools/JiraTool";
import { PostmanTool } from "../../components/tools/PostmanTool";
import { SentryTool } from "../../components/tools/SentryTool";
import {
  ALL_COMPANY_TOOLS,
  TOOL_GUIDES,
  getCrossRoleToolBanner,
  partitionToolsForRole,
  type ToolTab,
} from "../../domain/tools-catalog";
import { getUserPlanStatus } from "../../domain/plans";
import type {
  DailyTask,
  RoleDefinition,
  StudentProgress,
  StudentToolWorkspace,
  User,
} from "../../domain/types";

interface DailyWorkspacePayload {
  user: User;
  progress: StudentProgress;
  projectTrack: { id: string; name: string; domain: string; displayName: string };
  roleDef: RoleDefinition;
  dailyState: {
    currentCalendarDay: number;
    todayTask: DailyTask | null;
    missedTasks: DailyTask[];
  };
}

function CompanyToolsContent() {
  const searchParams = useSearchParams();
  const rawToolParam = searchParams.get("tool");
  const requestedTool = (rawToolParam === "copy" ? "contentful" : rawToolParam) as ToolTab | null;

  const [ws, setWs] = useState<DailyWorkspacePayload | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [activeTool, setActiveTool] = useState<ToolTab | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showSteps, setShowSteps] = useState(false);
  const [toolsTourOpen, setToolsTourOpen, closeToolsTour] = useFirstTimeScreenTour(
    "tools",
    Boolean(ws && activeTool),
    ws?.user.id
  );
  const [demoNotice, setDemoNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!isFullscreen) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setIsFullscreen(false);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isFullscreen]);

  useScreenReady(Boolean((ws && activeTool) || loadError), "Loading your role-aligned tools...");

  const [jiraCol, setJiraCol] = useState<"todo" | "in_progress" | "in_review" | "done">("in_progress");
  const [jiraPriority, setJiraPriority] = useState<"P0 Critical" | "P1 High" | "P2 Medium">("P0 Critical");
  const [jiraPoints, setJiraPoints] = useState<number>(5);
  const [jiraAcChecked, setJiraAcChecked] = useState<boolean[]>([true, false, false]);
  const [jiraComments, setJiraComments] = useState<string[]>([
    "PM: Prioritize slow-3G edge case before Friday demo.",
  ]);

  const [figmaViewport, setFigmaViewport] = useState<"mobile" | "tablet" | "desktop">("mobile");
  const [figmaZoom, setFigmaZoom] = useState<100 | 80>(100);
  const [selectedLayer, setSelectedLayer] = useState<"navbar" | "card" | "badge" | "toast">("card");

  const [cmsHeadline, setCmsHeadline] = useState("");
  const [cmsSubcopy, setCmsSubcopy] = useState("Free delivery on orders above ₹499. Use code SAVE20.");
  const [cmsCta, setCmsCta] = useState("Shop Now");
  const [cmsLocale, setCmsLocale] = useState("en-IN");
  const [cmsStatus, setCmsStatus] = useState<"Draft" | "Published">("Draft");
  const [cmsJsonPreview, setCmsJsonPreview] = useState(false);

  const [sqlStatementsHistory, setSqlStatementsHistory] = useState<string[]>([]);
  const [sqlQuery, setSqlQuery] = useState(
    "SELECT id, title, stock, price_paise FROM products WHERE stock = 0 LIMIT 5;"
  );
  const [sqlResult, setSqlResult] = useState<{
    ok?: boolean;
    error?: string;
    plan?: string;
    latency: string;
    columns?: string[];
    rows: Array<Record<string, string | number>>;
  } | null>(null);

  const [httpMethod, setHttpMethod] = useState<"GET" | "POST" | "PUT" | "PATCH" | "DELETE">("GET");
  const [apiEndpoint, setApiEndpoint] = useState("");
  const [reqTab, setReqTab] = useState<"params" | "headers" | "body" | "auth">("headers");
  const [reqBody, setReqBody] = useState('{\n  "couponCode": "SAVE20",\n  "cartTotalPaise": 149900\n}');
  const [resTab, setResTab] = useState<"body" | "headers">("body");
  const [apiResponse, setApiResponse] = useState<{ status: number; time: string; size: string; body: string } | null>(null);

  const [sentryResolved, setSentryResolved] = useState(false);
  const [sentryTab, setSentryTab] = useState<"trace" | "breadcrumbs" | "context">("trace");

  const [prApproved, setPrApproved] = useState(false);
  const [prMerged, setPrMerged] = useState(false);
  const [prComments, setPrComments] = useState<string[]>([
    "tech-lead: Verify 400 validation on empty/zero quantity before merging.",
  ]);
  const [bugReviewIds, setBugReviewIds] = useState<string[]>([]);
  const [bugFixSolvedIds, setBugFixSolvedIds] = useState<string[]>([]);
  const [gitMergeSolvedIds, setGitMergeSolvedIds] = useState<string[]>([]);
  const [copiedToast, setCopiedToast] = useState<string | null>(null);

  function copyWithNotice(text: string, label: string) {
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      void navigator.clipboard.writeText(text);
    }
    setCopiedToast(`${label} copied!`);
    setTimeout(() => setCopiedToast(null), 2000);
  }

  function persistToolPatch(
    patch: Partial<Omit<StudentToolWorkspace, "userId" | "updatedAt">>
  ) {
    void fetch("/api/tools/state", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "save_state", patch }),
    }).catch(() => {});
  }

  useEffect(() => {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 12_000);
    setLoadError(null);
    void Promise.all([
      fetch("/api/daily", { cache: "no-store", signal: controller.signal }).then(async (r) => {
        if (r.status === 401 || r.status === 403) {
          window.location.href = "/?login=required";
          return null;
        }
        if (r.status === 402) {
          window.location.href = "/pricing";
          return null;
        }
        if (!r.ok) {
          throw new Error(`HTTP ${r.status}`);
        }
        return r.json() as Promise<DailyWorkspacePayload>;
      }),
      fetch("/api/tools/state", { cache: "no-store", signal: controller.signal })
        .then((r) => (r.ok ? (r.json() as Promise<{ workspace?: StudentToolWorkspace }>) : null))
        .catch(() => null),
    ])
      .then(([data, savedState]) => {
        if (!data) return;
      const st = savedState?.workspace;
      if (st) {
        if (st.jiraCol) setJiraCol(st.jiraCol);
        if (st.jiraPriority) setJiraPriority(st.jiraPriority);
        if (typeof st.jiraPoints === "number") setJiraPoints(st.jiraPoints);
        if (Array.isArray(st.jiraAcChecked) && st.jiraAcChecked.length === 3) {
          setJiraAcChecked(st.jiraAcChecked);
        }
        if (Array.isArray(st.jiraComments) && st.jiraComments.length > 0) {
          setJiraComments(st.jiraComments);
        }
        if (st.cmsLocale) setCmsLocale(st.cmsLocale);
        if (st.cmsSubcopy) setCmsSubcopy(st.cmsSubcopy);
        if (st.cmsCta) setCmsCta(st.cmsCta);
        if (st.cmsStatus) setCmsStatus(st.cmsStatus);
        if (Array.isArray(st.sqlStatements)) setSqlStatementsHistory(st.sqlStatements);
        if (typeof st.prApproved === "boolean") setPrApproved(st.prApproved);
        if (typeof st.prMerged === "boolean") setPrMerged(st.prMerged);
        if (Array.isArray(st.prComments) && st.prComments.length > 0) {
          setPrComments(st.prComments);
        }
        if (Array.isArray(st.bugReviewIds)) {
          setBugReviewIds(st.bugReviewIds);
        }
        if (Array.isArray(st.bugFixSolvedIds)) {
          setBugFixSolvedIds(st.bugFixSolvedIds);
        }
        if (Array.isArray(st.gitMergeSolvedIds)) {
          setGitMergeSolvedIds(st.gitMergeSolvedIds);
        }
        if (typeof st.sentryResolved === "boolean") setSentryResolved(st.sentryResolved);
      }
      setWs(data);
      const { recommended } = partitionToolsForRole(data.progress.roleId);
      if (requestedTool && ALL_COMPANY_TOOLS.includes(requestedTool)) {
        setActiveTool(requestedTool);
      } else {
        setActiveTool(recommended[0] ?? "jira");
      }
      setCmsHeadline(
        st?.cmsHeadline ||
          `${data.projectTrack.name} · Sprint ${data.progress.sprintNumber} Flash Banner`
      );
      setApiEndpoint(
        `https://api.roleloop.local/v1/${data.projectTrack.id}/items?sprint=${data.progress.sprintNumber}`
      );
      })
      .catch((err) => {
        setLoadError(
          err instanceof Error
            ? `Failed to load Company Tools (${err.message}).`
            : "Failed to load Company Tools."
        );
      })
      .finally(() => {
        window.clearTimeout(timer);
      });
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [requestedTool]);

  const { recommended: recommendedTools, explore: exploreTools } = useMemo(() => {
    if (!ws) return { recommended: [] as ToolTab[], explore: [] as ToolTab[] };
    return partitionToolsForRole(ws.progress.roleId);
  }, [ws]);

  const activeTask =
    ws?.dailyState.todayTask ??
    ws?.dailyState.missedTasks[0] ??
    null;

  const ticketKey = ws
    ? `${ws.projectTrack.id.toUpperCase().slice(0, 4)}-P${ws.progress.projectNumber}S${ws.progress.sprintNumber}`
    : "SHOP-P1S1";

  async function handleRunSql(override?: string) {
    const queryText = override ?? sqlQuery;
    const res = await fetch("/api/tools/sql", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sql: queryText }),
    });
    const data = (await res.json()) as {
      ok: boolean;
      error?: string;
      plan?: string;
      latency: string;
      columns?: string[];
      rows: Array<Record<string, string | number>>;
      mutatedStatements?: string[];
    };
    setSqlResult(data);
    if (data.ok && data.mutatedStatements && data.mutatedStatements.length > 0) {
      setSqlStatementsHistory((prev) => [...prev, ...(data.mutatedStatements ?? [])]);
    }
  }

  async function handleResetSql() {
    const res = await fetch("/api/tools/sql", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "reset" }),
    });
    const data = (await res.json()) as {
      ok: boolean;
      error?: string;
      plan?: string;
      latency: string;
      columns?: string[];
      rows: Array<Record<string, string | number>>;
    };
    setSqlResult(data);
    setSqlStatementsHistory([]);
  }

  async function handleRunApi(
    overrideUrl?: string,
    overrideMethod?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE",
    overrideBody?: string
  ) {
    const url = overrideUrl ?? apiEndpoint;
    const method = overrideMethod ?? httpMethod;
    const payloadBody = overrideBody ?? reqBody;
    try {
      const res = await fetch("/api/tools/state", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "simulate_api",
          method,
          endpoint: url,
          reqBody: payloadBody,
        }),
      });
      if (res.ok) {
        const data = (await res.json()) as {
          status: number;
          time: string;
          size: string;
          body: string;
        };
        setApiResponse(data);
        return;
      }
    } catch {
      // Fallback
    }
    setApiResponse({
      status: method === "POST" ? 201 : method === "DELETE" ? 204 : 200,
      time: "42 ms",
      size: method === "DELETE" ? "0 B" : "312 B",
      body: JSON.stringify(
        {
          method,
          project: ws?.projectTrack.name ?? "ShopFast Commerce",
          sprint: ws?.progress.sprintNumber ?? 1,
          role: ws?.roleDef.shortLabel ?? "DEV",
        },
        null,
        2
      ),
    });
  }

  function handleRunToolDemo() {
    if (activeTool === "jira") {
      const nextComments = [
        ...jiraComments,
        "Demo: Verified all 3 Acceptance Criteria & moved ticket to IN REVIEW.",
      ];
      setJiraCol("in_review");
      setJiraAcChecked([true, true, true]);
      setJiraComments(nextComments);
      persistToolPatch({
        jiraCol: "in_review",
        jiraAcChecked: [true, true, true],
        jiraComments: nextComments,
      });
      setDemoNotice("Demo: All Acceptance Criteria checked & ticket moved to IN REVIEW.");
    } else if (activeTool === "figma") {
      setFigmaViewport("mobile");
      setSelectedLayer("toast");
      setDemoNotice("Demo: Switched to Mobile 360px and inspected ErrorToast design tokens.");
    } else if (activeTool === "contentful") {
      setCmsLocale("hi-IN");
      setCmsJsonPreview(true);
      setCmsStatus("Published");
      persistToolPatch({ cmsLocale: "hi-IN", cmsStatus: "Published" });
      setDemoNotice("Demo: Switched locale to hi-IN, opened JSON preview, and published.");
    } else if (activeTool === "db") {
      const q =
        "CREATE INDEX idx_orders_user_id ON orders(user_id);\nSELECT id, title, stock, price_paise FROM products WHERE stock = 0;";
      setSqlQuery(q);
      void handleRunSql(q);
      setDemoNotice("Demo: Executed indexed query — latency dropped from 412ms to 1.6ms.");
    } else if (activeTool === "postman") {
      const badUrl = `https://api.roleloop.local/v1/${ws?.projectTrack.id ?? "shopfast"}/checkout?invalid=true`;
      setHttpMethod("POST");
      setApiEndpoint(badUrl);
      setReqTab("body");
      void handleRunApi(badUrl, "POST");
      setDemoNotice("Demo: Sent POST with invalid payload and verified 400 ValidationError.");
    } else if (activeTool === "github") {
      setPrApproved(true);
      persistToolPatch({ prApproved: true });
      setDemoNotice("Demo: Reviewed diff, verified 3/3 CI checks passed, and approved PR #142.");
    } else if (activeTool === "sentry") {
      setSentryResolved(true);
      persistToolPatch({ sentryResolved: true });
      setDemoNotice("Demo: Traced checkout.ts:28 stack frame and marked P0 Resolved.");
    }
  }

  const toolMeta: Record<ToolTab, { label: string; icon: React.ElementType; isoIcon: IsoIconName }> = {
    jira: { label: "Task Board", icon: Kanban, isoIcon: "sprint_board" },
    github: { label: "Code Review", icon: GitBranch, isoIcon: "pr_gate" },
    figma: { label: "Design Spec", icon: Figma, isoIcon: "ui_spec" },
    contentful: { label: "Copy Studio", icon: FileText, isoIcon: "copy_studio" },
    db: { label: "Database Lab", icon: Table2, isoIcon: "db_studio" },
    postman: { label: "API Tester", icon: Database, isoIcon: "api_sandbox" },
    sentry: { label: "Bug Monitor", icon: Activity, isoIcon: "bug_monitor" },
  };
  const crossRoleBanner = ws && activeTool
    ? getCrossRoleToolBanner(activeTool, ws.progress.roleId, ws.roleDef.name)
    : null;

  if (loadError) {
    return (
      <AppShell groupName="Company Tools" phaseNumber={1} sprintNumber={1}>
        <Card variant="accent" accentColor="coral" className="p-3.5 sm:p-6 space-y-3 max-w-md mx-auto">
          <p className="text-sm font-extrabold">{loadError}</p>
          <Button size="sm" variant="primary" onClick={() => window.location.reload()}>
            Reload Tools
          </Button>
        </Card>
      </AppShell>
    );
  }

  if (!ws || !activeTool) {
    return (
      <AppShell groupName="Company Tools" phaseNumber={1} sprintNumber={1}>
        <div className="min-h-[60vh]" aria-busy="true" />
      </AppShell>
    );
  }

  const toolsPlan = getUserPlanStatus(ws.user);
  if (!toolsPlan.canUseCompanyTools) {
    return (
      <AppShell
        groupName={ws.projectTrack.displayName}
        phaseNumber={ws.progress.projectNumber}
        sprintNumber={ws.progress.sprintNumber}
        activeRoleLabel={ws.roleDef.name}
        activeRoleColor={ws.roleDef.color}
        portfolioUsername={ws.user.githubUsername}
        currentUser={ws.user}
      >
        <div className="max-w-2xl mx-auto py-8">
          <Card variant="accent" accentColor="yellow" className="p-3.5 sm:p-8 space-y-4">
            <div className="flex items-center gap-2">
              <Lock className="h-5 w-5 text-[var(--ink)]" />
              <Mark color="yellow">Pro Plan Required</Mark>
            </div>
            <h1 className="headline text-2xl sm:text-3xl text-[var(--ink)]">
              Interactive Company Tools Lab Unlocks With RoleLoop Pro
            </h1>
            <p className="text-sm font-medium text-[var(--ink-2)] leading-relaxed">
              Your 5-day Free Starter trial includes Project 1 Workspace and the Basic Browser IDE.
              Upgrade to RoleLoop Pro (₹199/mo) for full interactive access to Task Board,
              Code Review, Design Spec, Copy Studio, Database Lab, API Tester, and Bug Tracker.
            </p>
            <div className="flex flex-wrap gap-3 pt-1">
              <Link href="/pricing?upgrade=pro" className="btn btn-primary press text-xs font-extrabold no-underline">
                Upgrade to RoleLoop Pro (₹199/mo) &rarr;
              </Link>
              <Link href="/workspace" className="btn press text-xs font-bold no-underline">
                Back to My Role Workspace
              </Link>
            </div>
          </Card>
        </div>
      </AppShell>
    );
  }

  const guide = TOOL_GUIDES[activeTool];

  return (
    <AppShell
      groupName={ws?.projectTrack.displayName ?? "Company Tools"}
      phaseNumber={ws?.progress.projectNumber ?? 1}
      sprintNumber={ws?.progress.sprintNumber ?? 1}
      activeRoleLabel={
        ws?.user.roleSelected === false ? "Select Role First" : ws?.roleDef.name
      }
      activeRoleColor={ws?.user.roleSelected === false ? "yellow" : ws?.roleDef.color}
      portfolioUsername={ws?.user.githubUsername ?? "priya_strict"}
      currentUser={ws?.user}
    >
      <div className="space-y-4">
        {/* Interactive Fullscreen-Capable Workbench Container */}
        <div
          className={
            isFullscreen
              ? "fixed inset-0 z-[90] h-dvh pt-[env(safe-area-inset-top,0px)] pb-[env(safe-area-inset-bottom,0px)] flex flex-col bg-[var(--paper)] overflow-hidden"
              : "space-y-4"
          }
        >
          {/* Sleek Single-Row Sticky Top Tool Icon Bar */}
          <div
            className={
              isFullscreen
                ? "shrink-0 border-b border-[var(--line-mid)] bg-[var(--surface)] px-3 sm:px-5 py-2 z-30 shadow-[var(--sh-sm)]"
                : "rl-sticky-stable sticky top-[calc(var(--header-height)+env(safe-area-inset-top,0px))] z-30 -mx-3 sm:-mx-5 lg:-mx-6 px-3 sm:px-5 lg:px-6 pt-1 pb-2 bg-[var(--paper)] space-y-2.5"
            }
          >
            <div
              className={`rounded-[var(--r-lg)] border border-[var(--line-mid)] px-3 py-2 space-y-2 shadow-[var(--sh-sm)] ${
                !isFullscreen
                  ? "bg-[var(--surface)]"
                  : "border-0 rounded-none shadow-none px-0 py-0"
              }`}
              data-tour="tools-picker"
            >
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2">
                {/* Clickable Top Tool Icon Pills */}
                <div
                  role="tablist"
                  aria-label="Select company tool"
                  className="flex items-center gap-1 overflow-x-auto no-scrollbar py-0.5 w-full lg:w-auto lg:flex-1 min-w-0"
                >
                  {[...recommendedTools, ...exploreTools].map((t) => {
                    const meta = toolMeta[t];
                    const isActive = activeTool === t;
                    return (
                      <button
                        key={t}
                        type="button"
                        role="tab"
                        aria-selected={isActive}
                        aria-label={meta.label}
                        data-tool-id={t}
                        onClick={() => {
                          setActiveTool(t);
                          setDemoNotice(null);
                        }}
                        className={`inline-flex items-center gap-1.5 min-h-[40px] sm:min-h-0 sm:h-8 px-2.5 rounded-lg text-xs font-bold whitespace-nowrap active:scale-[0.98] transition-[background-color,border-color,color,transform] shrink-0 cursor-pointer ${
                          isActive
                            ? "bg-[var(--accent)] text-white shadow-sm"
                            : "text-[var(--ink-2)] hover:bg-[var(--paper-2)] hover:text-[var(--ink)] border border-transparent hover:border-[var(--line-mid)]"
                        }`}
                      >
                        <RoleLoopIsoIcon name={meta.isoIcon} size={18} />
                        <span>{meta.label}</span>
                      </button>
                    );
                  })}
                </div>

                {/* Compact Right Actions */}
                <div className="flex items-center justify-between sm:justify-end gap-1.5 shrink-0 w-full lg:w-auto pt-1.5 lg:pt-0 lg:pl-1.5 border-t lg:border-t-0 lg:border-l border-[var(--line-soft)]">
                  <Button
                    type="button"
                    size="sm"
                    variant="primary"
                    onClick={handleRunToolDemo}
                    title={guide.demoLabel}
                    className="min-h-[40px] sm:min-h-0 sm:!h-8 !px-2.5 text-xs whitespace-nowrap active:scale-[0.98]"
                  >
                    <Play className="h-3 w-3 shrink-0" />
                    <span>Try Example</span>
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => setShowSteps((s) => !s)}
                    aria-expanded={showSteps}
                    className={`min-h-[40px] sm:min-h-0 sm:!h-8 !px-2.5 text-xs whitespace-nowrap active:scale-[0.98] ${
                      showSteps ? "!border-[var(--accent)] !text-[var(--accent)]" : ""
                    }`}
                  >
                    <HelpCircle className="h-3.5 w-3.5 shrink-0" />
                    <span className="hidden sm:inline">Steps</span>
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => setIsFullscreen((f) => !f)}
                    aria-label={isFullscreen ? "Exit full screen" : "Enter full screen"}
                    className="min-h-[40px] sm:min-h-0 sm:!h-8 !px-2.5 text-xs shrink-0 active:scale-[0.98]"
                  >
                    {isFullscreen ? (
                      <>
                        <Minimize2 className="h-3.5 w-3.5 shrink-0" />
                        <span className="hidden md:inline">Exit Full Screen</span>
                      </>
                    ) : (
                      <>
                        <Maximize2 className="h-3.5 w-3.5 shrink-0" />
                        <span className="hidden md:inline">Full Screen</span>
                      </>
                    )}
                  </Button>
                  {isFullscreen && (
                    <Link
                      href="/workspace"
                      className="btn press min-h-[40px] sm:min-h-0 sm:!h-8 !px-2.5 text-xs whitespace-nowrap shrink-0 active:scale-[0.98]"
                    >
                      Workspace &rarr;
                    </Link>
                  )}
                </div>
              </div>

              {showSteps && (
                <div className="pt-2 border-t border-[var(--line-soft)] space-y-2">
                  <div className="flex items-start gap-2.5">
                    <AppIconTile
                      name={toolMeta[activeTool].isoIcon as AppIconName}
                      size={40}
                    />
                    <p className="text-xs text-[var(--ink-2)] leading-snug pt-1">
                      <strong className="font-extrabold text-[var(--ink)]">
                        {toolMeta[activeTool].label} ({ws.roleDef.name} · Sprint {ws.progress.sprintNumber}/5):
                      </strong>{" "}
                      {guide.whyWeUse}
                    </p>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5 text-[11px] text-[var(--ink-2)]">
                    {guide.howToUse.map((step) => (
                      <div
                        key={step}
                        className="rounded-[var(--r-sm)] border border-[var(--line-mid)] bg-[var(--paper-2)] px-2.5 py-1.5 leading-snug"
                      >
                        {step}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {demoNotice && (
                <div className="rounded-[var(--r-sm)] border border-[#12804a]/40 border-l-4 border-l-[#12804a] bg-[#12804a]/10 text-[#12804a] dark:text-[#6ee7b7] px-3 py-1.5 text-xs font-extrabold">
                  {demoNotice}
                </div>
              )}
              {copiedToast && (
                <div className="rounded-[var(--r-sm)] border border-[var(--line-mid)] border-l-4 border-l-[var(--accent)] bg-[var(--paper-2)] text-[var(--ink)] px-3 py-1 text-xs font-extrabold">
                  {copiedToast}
                </div>
              )}
            </div>
          </div>

          {/* Interactive Tool Workbench */}
          <div className={isFullscreen ? "flex-1 min-h-0 overflow-y-auto p-2.5 pb-20 sm:p-4 sm:pb-20 flex flex-col gap-3" : ""}>
            <div
              data-tour="tools-stage"
              className={`rounded-[var(--r)] border border-[var(--line-mid)] sm:border-2 sm:border-[var(--ink)] bg-[var(--surface)] overflow-hidden shadow-[var(--sh-sm)] ${
                isFullscreen ? "flex-1 min-h-0 flex flex-col" : ""
              }`}
            >
              <div className={`p-2 sm:p-3 ${isFullscreen ? "flex-1 min-h-0 flex flex-col overflow-y-auto" : ""}`}>

        {/* Modular Full-Option Real Tool Workbenches (keep mounted so local state persists across tab switches) */}
        <div className={activeTool === "jira" ? "flex-1 min-h-0 flex flex-col" : "hidden"}>
          <JiraTool
            projectName={ws.projectTrack.name}
            sprintNumber={ws.progress.sprintNumber}
            ticketKey={ticketKey}
            taskTitle={activeTask?.title ?? "Sprint deliverable"}
            taskDescription={activeTask?.description ?? "Complete role-specific engineering tasks with unit verification."}
            roleLabel={ws.roleDef.shortLabel}
            jiraCol={jiraCol}
            setJiraCol={setJiraCol}
            jiraPriority={jiraPriority}
            setJiraPriority={setJiraPriority}
            jiraPoints={jiraPoints}
            setJiraPoints={setJiraPoints}
            jiraAcChecked={jiraAcChecked}
            setJiraAcChecked={setJiraAcChecked}
            jiraComments={jiraComments}
            setJiraComments={setJiraComments}
            persistToolPatch={persistToolPatch}
          />
        </div>

        <div className={activeTool === "github" ? "flex-1 min-h-0 flex flex-col" : "hidden"}>
          <GithubPrTool
            ticketKey={ticketKey}
            prApproved={prApproved}
            setPrApproved={setPrApproved}
            prMerged={prMerged}
            setPrMerged={setPrMerged}
            prComments={prComments}
            setPrComments={setPrComments}
            bugReviewIds={bugReviewIds}
            setBugReviewIds={setBugReviewIds}
            bugFixSolvedIds={bugFixSolvedIds}
            setBugFixSolvedIds={setBugFixSolvedIds}
            gitMergeSolvedIds={gitMergeSolvedIds}
            setGitMergeSolvedIds={setGitMergeSolvedIds}
            persistToolPatch={persistToolPatch}
          />
        </div>

        <div className={activeTool === "figma" ? "flex-1 min-h-0 flex flex-col" : "hidden"}>
          <FigmaTool
            projectName={ws.projectTrack.name}
            figmaViewport={figmaViewport}
            setFigmaViewport={setFigmaViewport}
            figmaZoom={figmaZoom}
            setFigmaZoom={setFigmaZoom}
            selectedLayer={selectedLayer}
            setSelectedLayer={setSelectedLayer}
            copyWithNotice={copyWithNotice}
          />
        </div>

        <div className={activeTool === "contentful" ? "flex-1 min-h-0 flex flex-col" : "hidden"}>
          <ContentfulTool
            projectId={ws.projectTrack.id}
            cmsLocale={cmsLocale}
            setCmsLocale={setCmsLocale}
            cmsHeadline={cmsHeadline}
            setCmsHeadline={setCmsHeadline}
            cmsSubcopy={cmsSubcopy}
            setCmsSubcopy={setCmsSubcopy}
            cmsCta={cmsCta}
            setCmsCta={setCmsCta}
            cmsStatus={cmsStatus}
            setCmsStatus={setCmsStatus}
            cmsJsonPreview={cmsJsonPreview}
            setCmsJsonPreview={setCmsJsonPreview}
            persistToolPatch={persistToolPatch}
          />
        </div>

        <div className={activeTool === "db" ? "flex-1 min-h-0 flex flex-col" : "hidden"}>
          <DbStudioTool
            sqlQuery={sqlQuery}
            setSqlQuery={setSqlQuery}
            sqlStatementsHistory={sqlStatementsHistory}
            sqlResult={sqlResult}
            onRunSql={(q) => void handleRunSql(q)}
            onResetSql={() => void handleResetSql()}
          />
        </div>

        <div className={activeTool === "postman" ? "flex-1 min-h-0 flex flex-col" : "hidden"}>
          <PostmanTool
            projectId={ws.projectTrack.id}
            httpMethod={httpMethod}
            setHttpMethod={setHttpMethod}
            apiEndpoint={apiEndpoint}
            setApiEndpoint={setApiEndpoint}
            reqTab={reqTab}
            setReqTab={setReqTab}
            reqBody={reqBody}
            setReqBody={setReqBody}
            resTab={resTab}
            setResTab={setResTab}
            apiResponse={apiResponse}
            onRunApi={(u, m, b) => void handleRunApi(u, m, b)}
            copyWithNotice={copyWithNotice}
          />
        </div>

        <div className={activeTool === "sentry" ? "flex-1 min-h-0 flex flex-col" : "hidden"}>
            <SentryTool
              projectId={ws.projectTrack.id}
              sentryResolved={sentryResolved}
              setSentryResolved={setSentryResolved}
              sentryTab={sentryTab}
              setSentryTab={setSentryTab}
              persistToolPatch={persistToolPatch}
            />
          </div>
              </div>
            </div>

            <Card variant="flat" className="p-3.5 sm:p-4 sm:pr-40 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <Mark color={ws.roleDef.color}>{ws.roleDef.shortLabel}</Mark>
                <span className="text-xs font-bold truncate">
                  Saved cleanly to {ws.projectTrack.displayName} · Sprint {ws.progress.sprintNumber}/5.
                </span>
              </div>
              <Link href="/workspace" className="btn press btn-primary min-h-[40px] sm:min-h-0 sm:!h-8 text-xs shrink-0 active:scale-[0.98]">
                Back to Workspace &rarr;
              </Link>
            </Card>
          </div>
        </div>
      </div>
      <LobbyWalkthrough
        open={toolsTourOpen}
        steps={TOOLS_WALKTHROUGH_STEPS}
        dialogLabel="Company Tools Walkthrough"
        onClose={() => closeToolsTour()}
      />
    </AppShell>
  );
}

export default function CompanyToolsPage() {
  return (
    <Suspense fallback={<div className="min-h-dvh bg-[var(--paper)]" aria-busy="true" />}>
      <CompanyToolsContent />
    </Suspense>
  );
}
