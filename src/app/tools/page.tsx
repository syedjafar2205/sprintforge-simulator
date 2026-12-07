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
  Info,
  Kanban,
  Lock,
  Maximize2,
  Minimize2,
  Play,
  Table2,
} from "lucide-react";
import { AppShell } from "../../components/roleloop/AppShell";
import { BackButton } from "../../components/roleloop/BackButton";
import { ScreenLoaderCard, useScreenReady } from "../../components/roleloop/ScreenLoader";
import { Button, Card, Label, Mark } from "../../components/roleloop/ui";
import { ContentfulTool } from "../../components/tools/ContentfulTool";
import { DbStudioTool } from "../../components/tools/DbStudioTool";
import { FigmaTool } from "../../components/tools/FigmaTool";
import { GithubPrTool } from "../../components/tools/GithubPrTool";
import { JiraTool } from "../../components/tools/JiraTool";
import { PostmanTool } from "../../components/tools/PostmanTool";
import { SentryTool } from "../../components/tools/SentryTool";
import { canChooseRoleFreely } from "../../domain/progression";
import { getUserPlanStatus } from "../../domain/plans";
import type {
  DailyTask,
  RoleDefinition,
  RoleId,
  StudentProgress,
  StudentToolWorkspace,
  User,
} from "../../domain/types";

type ToolTab = "jira" | "github" | "figma" | "contentful" | "db" | "postman" | "sentry";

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

const TOOL_GUIDES: Record<
  ToolTab,
  { name: string; whyWeUse: string; howToUse: string[]; demoLabel: string }
> = {
  jira: {
    name: "Jira Task Board · Shared Work Queue",
    whyWeUse:
      "In real companies, everyone uses Jira as the shared whiteboard—showing what to build, the exact rules to check off, and who is blocked.",
    howToUse: [
      "1. Switch between Active Sprint and Backlog cards, or create a new task.",
      "2. Tick off each checklist rule (Acceptance Criteria) as you finish it.",
      "3. Move your card from To Do -> In Progress -> In Review -> Done and leave a short note.",
    ],
    demoLabel: "Try Example: Tick Checklist & Move Card",
  },
  github: {
    name: "GitHub Pull Requests · Code Review & Checks",
    whyWeUse:
      "Before new code goes live to real users, teammates inspect changes line-by-line on GitHub and automatic tests verify nothing broke.",
    howToUse: [
      "1. Click through the changed files and leave a helpful review comment on any buggy line.",
      "2. Check the automated test logs (Typecheck, Unit Tests, Lint) to make sure everything is green.",
      "3. Click Approve PR cleanly to confirm the code is safe to merge.",
    ],
    demoLabel: "Try Example: Read Diff & Approve Code",
  },
  figma: {
    name: "Figma Design Inspector · Screen Layouts",
    whyWeUse:
      "Designers build the blueprint screens first (Phone 360px, Tablet 768px, Desktop 1280px, plus Loading & Error views) so developers match exact spacing and colors.",
    howToUse: [
      "1. Switch between Phone 360px, Tablet, and Desktop views—and check how Error or Empty screens look.",
      "2. Click any element on screen to read its spacing, color contrast, and disabled button state.",
      "3. Copy clean Tailwind/CSS styling straight into Frontend code.",
    ],
    demoLabel: "Try Example: Check Phone Screen & Error Alert",
  },
  contentful: {
    name: "Contentful Copy Editor · App Headlines & Text",
    whyWeUse:
      "Teams keep headlines, offers, and local translations (English/Hindi) here so Product/BA writers update wording safely without waiting for developers.",
    howToUse: [
      "1. Switch languages (en-IN / en-US / hi-IN) or check the required text fields.",
      "2. Edit the banner title/button text and preview how it looks live on a mobile phone.",
      "3. Click Publish Changes when your copy is clear.",
    ],
    demoLabel: "Try Example: Switch Language & Publish",
  },
  db: {
    name: "SQL Database Studio · PostgreSQL Tables",
    whyWeUse:
      "All user orders, products, and money records live safely inside database tables—engineers run SQL queries and add Indexes so searches stay fast (<2ms).",
    howToUse: [
      "1. View your Tables (`products`, `orders`) and how they connect together.",
      "2. Run simple SQL (`SELECT`, `CREATE INDEX`, `EXPLAIN ANALYZE`) cleanly inside your browser.",
      "3. Check returned rows and speed (`latency`) to make sure there are zero slow scans.",
    ],
    demoLabel: "Try Example: Run Fast Indexed Query",
  },
  postman: {
    name: "Postman API Tester · Send Test Requests",
    whyWeUse:
      "Developers and QA testers use Postman to test backend URLs directly—checking both normal requests (200 OK) and bad/empty inputs (400 Bad Request).",
    howToUse: [
      "1. Pick a saved URL endpoint or type your method (`GET` / `POST`) and route.",
      "2. Edit JSON inputs (for example try `{ qty: 0 }` to test error protection!).",
      "3. Click Send and check whether the server responds with the right status code.",
    ],
    demoLabel: "Try Example: Test Bad Input Protection (400)",
  },
  sentry: {
    name: "Sentry Bug Monitor · Live Error Alerts",
    whyWeUse:
      "After an app launches, Sentry watches 24/7 for hidden user crashes—showing the exact broken file, line number, and steps the user clicked right before crashing.",
    howToUse: [
      "1. Click an active alert to read the exact file & line where the app crashed.",
      "2. Check the user context (phone/desktop, slow Wi-Fi breadcrumbs, release version).",
      "3. Verify the fix stops the error and click Resolve Issue cleanly.",
    ],
    demoLabel: "Try Example: Read Crash Line & Resolve Alert",
  },
};

function getAllowedToolsForRole(roleId: RoleId, fullAccess?: boolean): ToolTab[] {
  if (fullAccess) return ["jira", "github", "figma", "contentful", "db", "postman", "sentry"];
  switch (roleId) {
    case "ba":
    case "po":
      return ["jira", "contentful"];
    case "ui_ux":
      return ["figma", "jira"];
    case "frontend":
      return ["figma", "github", "jira", "contentful"];
    case "designer":
    case "backend":
      return ["postman", "db", "github", "jira"];
    case "data_eng":
      return ["db", "postman", "jira"];
    case "manual_qa":
    case "auto_qa":
      return ["postman", "github", "jira"];
    case "scrum_master":
    case "test_lead":
      return ["jira", "sentry"];
    case "security":
    case "devops":
    case "prod_ops":
      return ["sentry", "github", "postman", "db", "jira"];
  }
}

const TOOL_OWNER_HINT: Record<ToolTab, string> = {
  jira: "All Roles",
  github: "Frontend / Backend / QA / DevOps / Security",
  figma: "UI/UX & Frontend",
  contentful: "BA / PO / Frontend",
  db: "Backend / Data Eng / DevOps",
  postman: "Backend / QA / Data Eng / Ops",
  sentry: "Scrum / Test Lead / Security / Ops",
};

function CompanyToolsContent() {
  const searchParams = useSearchParams();
  const requestedTool = searchParams.get("tool") as ToolTab | null;

  const [ws, setWs] = useState<DailyWorkspacePayload | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [activeTool, setActiveTool] = useState<ToolTab | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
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

  const [httpMethod, setHttpMethod] = useState<"GET" | "POST" | "PUT">("GET");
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
  const [restrictedNotice, setRestrictedNotice] = useState<string | null>(null);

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
    void Promise.all([
      fetch("/api/daily").then(async (r) => {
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
      fetch("/api/tools/state")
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
      const fullAccess =
        Boolean(data.user.isSandboxTester) || canChooseRoleFreely(data.progress);
      const allowed = getAllowedToolsForRole(data.progress.roleId, fullAccess);
      if (requestedTool && allowed.includes(requestedTool)) {
        setActiveTool(requestedTool);
        setRestrictedNotice(null);
      } else {
        if (requestedTool && !allowed.includes(requestedTool)) {
          setRestrictedNotice(
            `Role Restriction: ${requestedTool.toUpperCase()} is locked for ${data.roleDef.name}. Only your assigned role's tools are enabled during Projects 1–14.`
          );
        }
        setActiveTool(allowed[0]);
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
      });
  }, [requestedTool]);

  const allowedTools = useMemo(() => {
    if (!ws) return [] as ToolTab[];
    const fullAccess =
      Boolean(ws.user.isSandboxTester) || canChooseRoleFreely(ws.progress);
    return getAllowedToolsForRole(ws.progress.roleId, fullAccess);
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
    overrideMethod?: "GET" | "POST" | "PUT",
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
      status: method === "POST" ? 201 : 200,
      time: "42 ms",
      size: "312 B",
      body: JSON.stringify(
        {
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

  const toolMeta: Record<ToolTab, { label: string; icon: React.ElementType }> = {
    jira: { label: "Jira (Demo)", icon: Kanban },
    github: { label: "GitHub (Demo)", icon: GitBranch },
    figma: { label: "Figma (Demo)", icon: Figma },
    contentful: { label: "Contentful (Demo)", icon: FileText },
    db: { label: "DB Studio (Demo)", icon: Table2 },
    postman: { label: "Postman (Demo)", icon: Database },
    sentry: { label: "Sentry (Demo)", icon: Activity },
  };
  const allToolsList: ToolTab[] = ["jira", "github", "figma", "contentful", "db", "postman", "sentry"];
  const lockedTools = allToolsList.filter((t) => !allowedTools.includes(t));

  if (loadError) {
    return (
      <AppShell groupName="Company Tools" phaseNumber={1} sprintNumber={1}>
        <Card variant="accent" accentColor="coral" className="p-6 space-y-3 max-w-md mx-auto">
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
        <div className="min-h-[60vh]" aria-hidden="true" />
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
      >
        <div className="max-w-2xl mx-auto py-8">
          <Card variant="accent" accentColor="yellow" className="p-6 sm:p-8 space-y-4">
            <div className="flex items-center gap-2">
              <Lock className="h-5 w-5 text-[var(--ink)]" />
              <Mark color="yellow">Pro Plan Required</Mark>
            </div>
            <h1 className="headline text-2xl sm:text-3xl text-[#181816]">
              Interactive Company Tools Lab Unlocks With RoleLoop Pro
            </h1>
            <p className="text-sm font-medium text-[#2b2a27] leading-relaxed">
              Your 5-day Free Starter trial includes Project 1 Workspace and the Basic Browser IDE.
              Upgrade to RoleLoop Pro (₹199/mo) for full interactive access to Jira Demo, GitHub
              PRs, Figma Inspector, Contentful, SQL Database Studio, Postman API Tester, and Sentry.
            </p>
            <div className="flex flex-wrap gap-3 pt-1">
              <Link href="/pricing?upgrade=pro" className="btn btn-primary press text-xs font-extrabold no-underline">
                Upgrade to RoleLoop Pro (₹199/mo) &rarr;
              </Link>
              <Link href="/workspace" className="btn press text-xs font-bold bg-white text-[#181816] no-underline">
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
      activeRoleLabel={ws?.roleDef.name}
      activeRoleColor={ws?.roleDef.color}
      portfolioUsername={ws?.user.githubUsername ?? "aarav_fe"}
    >
      <div className="space-y-5">
        <div className="rounded-[var(--r-lg)] border-2 border-[var(--ink)] border-l-[6px] bg-[var(--surface)] px-4 py-3 shadow-[var(--sh-sm)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-0.5">
            <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono font-bold text-[var(--ink-2)]">
              <Mark color="yellow">Company Tools</Mark>
              <span>
                {ws?.roleDef.name ?? "Loading"} · Sprint {ws?.progress.sprintNumber ?? 1}/5
              </span>
            </div>
            <h1 className="headline text-xl sm:text-2xl">
              {activeTask?.title ?? `Project ${ws?.progress.projectNumber ?? 1} Tooling`}
            </h1>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <Button
              type="button"
              size="sm"
              variant="accent"
              accentColor="yellow"
              onClick={() => setIsFullscreen((f) => !f)}
              aria-label={isFullscreen ? "Exit full screen" : "Enter full screen"}
              className="!h-9 text-xs"
            >
              {isFullscreen ? (
                <>
                  <Minimize2 className="h-3.5 w-3.5" />
                  Exit Full Screen
                </>
              ) : (
                <>
                  <Maximize2 className="h-3.5 w-3.5" />
                  Full Screen
                </>
              )}
            </Button>
            <Link
              href={activeTool === "db" ? "/learn?track=sql&phase=1" : "/learn?track=backend&phase=1"}
              className="btn press !h-9 text-xs"
            >
              Review in Academy
            </Link>
            <BackButton
              fallbackHref="/workspace"
              label="Back"
              variant="primary"
            />
          </div>
        </div>

        {/* Interactive Fullscreen-Capable Workbench Container */}
        <div
          className={
            isFullscreen
              ? "fixed inset-0 z-50 flex flex-col bg-[var(--paper)] overflow-hidden"
              : "space-y-5"
          }
        >
          {/* Non-Overlapping Pinned Top Bar in Fullscreen, or Sticky Switcher on Normal Page */}
          <div
            className={
              isFullscreen
                ? "shrink-0 border-b-2 border-[var(--ink)] bg-[var(--paper)] px-3 sm:px-5 py-2.5 space-y-2 z-30 shadow-[var(--sh-sm)]"
                : "space-y-4"
            }
          >
            {isFullscreen && (
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2 min-w-0">
                  <Mark color={ws.roleDef.color}>{ws.roleDef.shortLabel}</Mark>
                  <span className="headline text-sm sm:text-base truncate">
                    {toolMeta[activeTool].label} · Full Screen Mode
                  </span>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="primary"
                  onClick={() => setIsFullscreen(false)}
                  className="!h-8 text-xs shrink-0"
                >
                  <Minimize2 className="h-3.5 w-3.5" />
                  Exit Full Screen (Esc)
                </Button>
              </div>
            )}

            {/* Tier 2: Muted Recessed Tool Selector & Concise Context Bar */}
            <div className="space-y-2">
              <div className="rounded-[var(--r)] border border-[var(--line-mid)] bg-[var(--paper-2)] px-3 py-2 flex flex-wrap items-center justify-between gap-2.5">
                <div className="flex flex-wrap items-center gap-2.5 min-w-0">
                  <label className="flex items-center gap-2 min-w-0">
                    <span className="font-mono text-[10px] font-black uppercase tracking-wider text-[var(--ink-3)] shrink-0">
                      Company Tool
                    </span>
                    <select
                      aria-label="Select company tool"
                      value={activeTool}
                      onChange={(e) => {
                        setActiveTool(e.target.value as ToolTab);
                        setDemoNotice(null);
                      }}
                      className="h-8 min-w-[200px] sm:min-w-[240px] rounded-[var(--r-sm)] border border-[var(--ink)] bg-[var(--canvas)] px-2.5 text-xs font-extrabold text-[var(--ink)]"
                    >
                      <optgroup label={`Unlocked for ${ws.roleDef.name}`}>
                        {allowedTools.map((t) => (
                          <option key={t} value={t}>
                            {toolMeta[t].label}
                          </option>
                        ))}
                      </optgroup>
                      {lockedTools.length > 0 && (
                        <optgroup label="Locked (Unlock on Role Rotation)">
                          {lockedTools.map((t) => (
                            <option key={t} value={t} disabled>
                              Locked · {toolMeta[t].label} ({TOOL_OWNER_HINT[t]})
                            </option>
                          ))}
                        </optgroup>
                      )}
                    </select>
                  </label>
                  {lockedTools.length > 0 && (
                    <span
                      title={lockedTools.map((t) => `${toolMeta[t].label}: ${TOOL_OWNER_HINT[t]}`).join(", ")}
                      className="hidden md:inline-flex items-center gap-1 text-[11px] font-mono font-bold text-[var(--ink-3)]"
                    >
                      <Lock className="h-3 w-3 shrink-0" />
                      {lockedTools.length} role-locked
                    </span>
                  )}
                </div>

                <Button
                  size="sm"
                  variant="accent"
                  accentColor="yellow"
                  onClick={handleRunToolDemo}
                  className="!h-8 shrink-0 text-xs"
                >
                  <Play className="h-3.5 w-3.5" />
                  {guide.demoLabel}
                </Button>
              </div>

              {restrictedNotice && (
                <Card variant="accent" accentColor="coral" className="p-3 text-xs font-bold">
                  {restrictedNotice}
                </Card>
              )}
            </div>
          </div>

          {/* Independent Scrollable Viewport (Zero Header Overlap in Normal & Full Screen) */}
          <div className={isFullscreen ? "flex-1 min-h-0 overflow-y-auto p-3 sm:p-5 space-y-4" : "space-y-4"}>
            {/* Compact Concise Tool Purpose Strip + Collapsible How-To */}
            <Card variant="flat" className="px-3.5 py-2.5 bg-[var(--paper-2)] space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-semibold text-[var(--ink)]">
                  <strong className="font-extrabold">{guide.name}:</strong> {guide.whyWeUse}
                </p>
                <details className="group text-xs">
                  <summary className="cursor-pointer select-none inline-flex items-center gap-1 rounded-[var(--r-sm)] border border-[var(--ink)]/30 bg-[var(--surface)] px-2 py-0.5 font-mono text-[10.5px] font-bold text-[var(--ink)] hover:border-[var(--ink)]">
                    <Info className="h-3 w-3" />
                    How to Use ({guide.howToUse.length})
                  </summary>
                  <ul className="mt-2 rounded-[var(--r-sm)] border border-[var(--line-mid)] bg-[var(--surface)] p-2.5 text-xs text-[var(--ink-2)] space-y-1">
                    {guide.howToUse.map((step) => (
                      <li key={step}>{step}</li>
                    ))}
                  </ul>
                </details>
              </div>
              {demoNotice && (
                <div className="rounded-[var(--r-sm)] border-2 border-[var(--ink)] bg-[var(--acid)] text-[#111] px-3 py-1.5 text-xs font-extrabold">
                  {demoNotice}
                </div>
              )}
              {copiedToast && (
                <div className="rounded-[var(--r-sm)] border-2 border-[var(--ink)] bg-[var(--mint)] text-[#111] px-3 py-1 text-xs font-extrabold">
                  {copiedToast}
                </div>
              )}
            </Card>

            {/* Inside-Tool Toolbar + Active Tool Workbench */}
            <div className="rounded-[var(--r)] border-2 border-[var(--ink)] bg-[var(--surface)] overflow-hidden shadow-[var(--sh-sm)]">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-[var(--ink)] bg-[var(--paper-2)] px-3 py-2">
                <div className="flex items-center gap-2 min-w-0">
                  <Mark color={ws.roleDef.color} className="!text-[10px]">
                    {toolMeta[activeTool].label}
                  </Mark>
                  <span className="font-mono text-[11px] font-bold text-[var(--ink-2)] truncate">
                    Simulated Training Environment · Changes Auto-Save
                  </span>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant={isFullscreen ? "primary" : "default"}
                  onClick={() => setIsFullscreen((f) => !f)}
                  aria-label={isFullscreen ? "Exit inside-tool full screen" : "Open inside tool in full screen"}
                  className="!h-7 !px-2.5 text-[11px] shrink-0"
                >
                  {isFullscreen ? (
                    <>
                      <Minimize2 className="h-3.5 w-3.5" />
                      Exit Full Screen (Esc)
                    </>
                  ) : (
                    <>
                      <Maximize2 className="h-3.5 w-3.5" />
                      Full Screen Tool
                    </>
                  )}
                </Button>
              </div>
              <div className="p-2 sm:p-3">

        {/* Modular Full-Option Real Tool Workbenches (keep mounted so local state persists across tab switches) */}
        <div className={activeTool === "jira" ? "" : "hidden"}>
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

        <div className={activeTool === "github" ? "" : "hidden"}>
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

        <div className={activeTool === "figma" ? "" : "hidden"}>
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

        <div className={activeTool === "contentful" ? "" : "hidden"}>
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

        <div className={activeTool === "db" ? "" : "hidden"}>
          <DbStudioTool
            sqlQuery={sqlQuery}
            setSqlQuery={setSqlQuery}
            sqlStatementsHistory={sqlStatementsHistory}
            sqlResult={sqlResult}
            onRunSql={(q) => void handleRunSql(q)}
            onResetSql={() => void handleResetSql()}
          />
        </div>

        <div className={activeTool === "postman" ? "" : "hidden"}>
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

        <div className={activeTool === "sentry" ? "" : "hidden"}>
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

            <Card variant="flat" className="p-3.5 sm:p-4 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <Mark color={ws.roleDef.color}>{ws.roleDef.shortLabel}</Mark>
                <span className="text-xs font-bold truncate">
                  Saved cleanly to {ws.projectTrack.displayName} · Sprint {ws.progress.sprintNumber}/5.
                </span>
              </div>
              <Link href="/workspace" className="btn press btn-primary !h-8 text-xs shrink-0">
                Back to Workspace &rarr;
              </Link>
            </Card>
          </div>
        </div>
      </div>
    </AppShell>
  );
}

export default function CompanyToolsPage() {
  return (
    <Suspense
      fallback={
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-6 screen-loader-backdrop">
          <ScreenLoaderCard label="Loading your role-aligned tools..." />
        </div>
      }
    >
      <CompanyToolsContent />
    </Suspense>
  );
}
