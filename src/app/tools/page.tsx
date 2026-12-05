"use client";

import React, { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  Activity,
  ArrowLeft,
  CheckCircle2,
  Database,
  FileText,
  Figma,
  GitBranch,
  Info,
  Kanban,
  Layers,
  Lock,
  Play,
  Send,
  Table2,
} from "lucide-react";
import { AppShell } from "../../components/jellykit/AppShell";
import { ScreenLoaderCard, useScreenReady } from "../../components/jellykit/ScreenLoader";
import { Button, Card, Label, Mark } from "../../components/jellykit/ui";
import { canChooseRoleFreely } from "../../domain/progression";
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
  liveEvent?: {
    severity: string;
    sender: string;
    title: string;
    message: string;
    artifactSnippet: string;
  };
}

const TOOL_GUIDES: Record<
  ToolTab,
  {
    name: string;
    whyWeUse: string;
    howToUse: string[];
    demoLabel: string;
  }
> = {
  jira: {
    name: "Jira Software",
    whyWeUse:
      "Every IT MNC tracks sprint work in Jira so Product, Design, Dev, and QA share one source of truth for priorities, acceptance criteria, and blockers.",
    howToUse: [
      "1. Read the ticket Description & check off Acceptance Criteria as you verify them.",
      "2. Move the ticket across To Do -> In Progress -> In Review -> Done.",
      "3. Log comments with your PR link or QA findings.",
    ],
    demoLabel: "Run Demo: Check AC & Move to In Review",
  },
  github: {
    name: "GitHub Pull Request & CI",
    whyWeUse:
      "Engineering teams review code diffs, verify automated GitHub Actions CI checks, and approve Pull Requests before anything merges to main.",
    howToUse: [
      "1. Inspect the changed file diff (+ added green lines, - removed red lines).",
      "2. Verify all CI checks (Typecheck, Unit Tests, Lint) are green.",
      "3. Click Approve PR to complete peer code review.",
    ],
    demoLabel: "Run Demo: Inspect Diff & Approve PR",
  },
  figma: {
    name: "Figma Design & Inspect",
    whyWeUse:
      "UI/UX Designers hand off exact pixel spacing, responsive breakpoints, and error/empty states in Figma so Frontend Devs build without guessing.",
    howToUse: [
      "1. Toggle Mobile (360px) vs Desktop (1280px) to check responsive layout.",
      "2. Click layers on the left (Navbar, ProductCard, Badge, ErrorToast) to inspect them.",
      "3. Copy exact CSS colors, spacing, and typography from the Inspect panel.",
    ],
    demoLabel: "Run Demo: Inspect Mobile ErrorToast & Badge",
  },
  contentful: {
    name: "Contentful Headless CMS",
    whyWeUse:
      "Companies store marketing banners, localized copy, and feature text in Contentful so Product/BA teams can update content without code deploys.",
    howToUse: [
      "1. Select locale (en-IN / hi-IN) and edit required content fields.",
      "2. Check the Live Preview and JSON API payload.",
      "3. Click Publish Changes to push live.",
    ],
    demoLabel: "Run Demo: Switch to hi-IN & Publish",
  },
  db: {
    name: "PostgreSQL / DB Console",
    whyWeUse:
      "Backend & Data Engineers inspect table schemas, foreign keys, and EXPLAIN ANALYZE query plans to prevent slow full-table scans in production.",
    howToUse: [
      "1. Browse table columns, Primary Keys (PK), and Indexes on the left.",
      "2. Write or pick a SQL query (SELECT, CREATE INDEX, EXPLAIN).",
      "3. Click Run Query to inspect rows and execution latency.",
    ],
    demoLabel: "Run Demo: Run Indexed Query & Check Latency",
  },
  postman: {
    name: "Postman API Platform",
    whyWeUse:
      "Engineers and QA testers use Postman to verify REST endpoints, headers, JSON bodies, and error status codes (400/404/409) before merging.",
    howToUse: [
      "1. Pick an endpoint from the Sprint Collection or type a custom URL.",
      "2. Configure HTTP Method, Headers, or JSON Request Body.",
      "3. Click Send to inspect Status Code, Latency, and Response JSON.",
    ],
    demoLabel: "Run Demo: Test POST /checkout 400 Validation",
  },
  sentry: {
    name: "Sentry Error Monitoring",
    whyWeUse:
      "Prod SRE, DevOps, and Backend teams monitor Sentry to catch real-time 500 crashes, affected users, and exact stack-trace lines in production.",
    howToUse: [
      "1. Read the error title, environment tags, and affected user count.",
      "2. Trace the failing file:line in the Stack Trace and Breadcrumbs.",
      "3. Verify the fix and click Resolve Issue.",
    ],
    demoLabel: "Run Demo: Trace Stack & Resolve P0",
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
  const [activeTool, setActiveTool] = useState<ToolTab | null>(null);
  const [demoNotice, setDemoNotice] = useState<string | null>(null);

  useScreenReady(Boolean(ws && activeTool), "Loading your role-aligned tools...");

  // Jira state
  const [jiraCol, setJiraCol] = useState<"todo" | "in_progress" | "in_review" | "done">("in_progress");
  const [jiraPriority, setJiraPriority] = useState<"P0 Critical" | "P1 High" | "P2 Medium">("P0 Critical");
  const [jiraPoints, setJiraPoints] = useState<number>(5);
  const [jiraAcChecked, setJiraAcChecked] = useState<boolean[]>([true, false, false]);
  const [jiraComments, setJiraComments] = useState<string[]>([
    "PM: Prioritize slow-3G edge case before Friday demo.",
  ]);
  const [newJiraComment, setNewJiraComment] = useState("");

  // Figma state
  const [figmaViewport, setFigmaViewport] = useState<"mobile" | "desktop">("mobile");
  const [figmaZoom, setFigmaZoom] = useState<100 | 80>(100);
  const [selectedLayer, setSelectedLayer] = useState<"navbar" | "card" | "badge" | "toast">("card");

  // Contentful state
  const [cmsHeadline, setCmsHeadline] = useState("");
  const [cmsSubcopy, setCmsSubcopy] = useState("Free delivery on orders above ₹499. Use code SAVE20.");
  const [cmsCta, setCmsCta] = useState("Shop Now");
  const [cmsLocale, setCmsLocale] = useState("en-IN");
  const [cmsStatus, setCmsStatus] = useState<"Draft" | "Published">("Draft");
  const [cmsJsonPreview, setCmsJsonPreview] = useState(false);

  // DB / SQL Console state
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

  // Postman state
  const [httpMethod, setHttpMethod] = useState<"GET" | "POST" | "PUT">("GET");
  const [apiEndpoint, setApiEndpoint] = useState("");
  const [reqTab, setReqTab] = useState<"params" | "headers" | "body">("headers");
  const [reqBody, setReqBody] = useState('{\n  "couponCode": "SAVE20",\n  "cartTotalPaise": 149900\n}');
  const [resTab, setResTab] = useState<"body" | "headers">("body");
  const [apiResponse, setApiResponse] = useState<{ status: number; time: string; size: string; body: string } | null>(null);

  // Sentry state
  const [sentryResolved, setSentryResolved] = useState(false);
  const [sentryTab, setSentryTab] = useState<"trace" | "context">("trace");

  // GitHub PR state
  const [prApproved, setPrApproved] = useState(false);
  const [prMerged, setPrMerged] = useState(false);
  const [prTab, setPrTab] = useState<"files" | "checks" | "conversation">("files");
  const [prComments, setPrComments] = useState<string[]>([
    "tech-lead: Verify 400 validation on empty/zero quantity before merging.",
  ]);
  const [newPrComment, setNewPrComment] = useState("");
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
      fetch("/api/daily").then((r) => {
        if (r.status === 401 || r.status === 403) {
          window.location.href = "/?login=required";
          return null;
        }
        return r.json() as Promise<DailyWorkspacePayload>;
      }),
      fetch("/api/tools/state")
        .then((r) => (r.ok ? (r.json() as Promise<{ workspace?: StudentToolWorkspace }>) : null))
        .catch(() => null),
    ]).then(([data, savedState]) => {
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

  async function handleRunApi(overrideUrl?: string, overrideMethod?: "GET" | "POST" | "PUT") {
    const url = overrideUrl ?? apiEndpoint;
    const method = overrideMethod ?? httpMethod;
    try {
      const res = await fetch("/api/tools/state", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "simulate_api",
          method,
          endpoint: url,
          reqBody,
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
      const q = "CREATE INDEX idx_orders_user_id ON orders(user_id);\nSELECT id, title, stock, price_paise FROM products WHERE stock = 0;";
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
    jira: { label: "Jira", icon: Kanban },
    github: { label: "GitHub PR", icon: GitBranch },
    figma: { label: "Figma", icon: Figma },
    contentful: { label: "Contentful", icon: FileText },
    db: { label: "DB / SQL", icon: Table2 },
    postman: { label: "Postman", icon: Database },
    sentry: { label: "Sentry", icon: Activity },
  };
  const allToolsList: ToolTab[] = ["jira", "github", "figma", "contentful", "db", "postman", "sentry"];
  const lockedTools = allToolsList.filter((t) => !allowedTools.includes(t));

  if (!ws || !activeTool) {
    return (
      <AppShell groupName="Company Tools" phaseNumber={1} sprintNumber={1}>
        <div className="min-h-[60vh]" aria-hidden="true" />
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
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <Label>
              Role-Aligned Tools · {ws?.roleDef.name ?? "Loading"} · Sprint{" "}
              {ws?.progress.sprintNumber ?? 1}/5
            </Label>
            <h1 className="headline text-2xl mt-0.5">
              {activeTask?.title ?? `Project ${ws?.progress.projectNumber ?? 1} Tooling`}
            </h1>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <Link href="/learn" className="btn press !h-9 text-xs">
              Review in Academy
            </Link>
            <Link href="/workspace" className="btn press btn-primary !h-9 text-xs">
              <ArrowLeft className="h-3.5 w-3.5" />
              Back &amp; Submit Task
            </Link>
          </div>
        </div>

        {/* Live MNC Sprint Task Context Strip */}
        <Card variant="flat" className="p-3.5 bg-[var(--paper-2)] space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <Mark color={ws.roleDef.color}>
                {ws.projectTrack.id.toUpperCase()}-P{ws.progress.projectNumber}S{ws.progress.sprintNumber}
              </Mark>
              <Mark color="surface">Jira: {jiraCol.toUpperCase()}</Mark>
              <Mark color={prMerged || prApproved ? "acid" : "surface"}>
                PR: {prMerged ? "Merged" : prApproved ? "Approved" : "Open"}
              </Mark>
              <Mark color="surface">SQL: {sqlStatementsHistory.length} ops</Mark>
              <Mark color={sentryResolved ? "mint" : "surface"}>
                Sentry: {sentryResolved ? "Resolved" : "Monitoring"}
              </Mark>
            </div>
            <button
              type="button"
              onClick={() => {
                const acDone = jiraAcChecked.filter(Boolean).length;
                const acTotal = Math.max(3, jiraAcChecked.length);
                const key = `${ws.projectTrack.id.toUpperCase()}-P${ws.progress.projectNumber}S${ws.progress.sprintNumber}`;
                const summary = [
                  `[MNC Workbench Evidence · ${key}]`,
                  `- Jira: ${jiraCol.toUpperCase()} (${acDone}/${acTotal} AC checked, ${jiraPoints} pts, ${jiraPriority})`,
                  `- GitHub PR: ${prMerged ? "Merged" : prApproved ? "Approved & CI Passed" : "Ready for Review"}`,
                  `- PostgreSQL Studio: ${sqlStatementsHistory.length} persisted SQL operations`,
                  `- Contentful CMS: ${cmsStatus} (${cmsLocale}) · Sentry: ${sentryResolved ? "P0 Resolved" : "Monitored"}`,
                ].join("\n");
                copyWithNotice(summary, "MNC Tool Proof");
              }}
              className="btn press !h-7 text-[11px]"
            >
              Copy Live Tool Proof
            </button>
          </div>
          {activeTask?.description && (
            <p className="text-xs text-[var(--ink-2)]">
              <strong>Today&apos;s Deliverable:</strong> {activeTask.description}
            </p>
          )}
        </Card>

        {/* Tool Switcher (Role-Restricted) */}
        <div className="space-y-2">
          <div className="flex flex-wrap gap-2">
            {allowedTools.map((t) => {
              const Icon = toolMeta[t].icon;
              const active = activeTool === t;
              return (
                <button
                  key={t}
                  type="button"
                  onClick={() => {
                    setActiveTool(t);
                    setDemoNotice(null);
                  }}
                  className={`btn press text-xs ${active ? "btn-primary" : ""}`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {toolMeta[t].label}
                </button>
              );
            })}
            {lockedTools.map((t) => (
              <span
                key={t}
                title={`Unlocks in ${TOOL_OWNER_HINT[t]} role`}
                className="inline-flex items-center gap-1.5 rounded-[var(--r)] border-2 border-dashed border-[var(--line-mid)] bg-[var(--paper-2)] px-3 py-1.5 text-xs font-bold text-[var(--ink-3)] opacity-75 cursor-not-allowed"
              >
                <Lock className="h-3 w-3" />
                {toolMeta[t].label} ({TOOL_OWNER_HINT[t]})
              </span>
            ))}
          </div>
          {restrictedNotice && (
            <Card variant="accent" accentColor="coral" className="p-3 text-xs font-bold">
              {restrictedNotice}
            </Card>
          )}
        </div>

        {/* Detailed Tool Guide: Why We Use It + How to Use + Interactive Demo */}
        <Card variant="flat" className="p-4 bg-[var(--paper-2)] space-y-3">
          <div className="flex flex-col md:flex-row md:items-start justify-between gap-3">
            <div className="space-y-1.5">
              <Label className="flex items-center gap-1.5">
                <Info className="h-3.5 w-3.5" />
                {guide.name} — Why &amp; How We Use It
              </Label>
              <p className="text-xs font-semibold text-[var(--ink)]">{guide.whyWeUse}</p>
              <ul className="text-xs text-[var(--ink-2)] space-y-0.5 pt-1">
                {guide.howToUse.map((step) => (
                  <li key={step}>{step}</li>
                ))}
              </ul>
            </div>
            <Button
              size="sm"
              variant="accent"
              accentColor="yellow"
              onClick={handleRunToolDemo}
              className="shrink-0"
            >
              <Play className="h-3.5 w-3.5" />
              {guide.demoLabel}
            </Button>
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

        {/* 1. REAL JIRA UI */}
        {activeTool === "jira" && (
          <div
            className="rounded-lg overflow-hidden border border-[#DFE1E6] shadow-md bg-[#F4F5F7] text-[#172B4D] font-sans"
            style={{ colorScheme: "light" }}
          >
            <div className="bg-[#0052CC] text-white px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs font-semibold">
              <div className="flex flex-wrap items-center gap-2 sm:gap-3">
                <span className="font-bold tracking-tight text-sm">Jira Software</span>
                <span className="opacity-80">/</span>
                <span>{ws?.projectTrack.name ?? "ShopFast"}</span>
                <span className="bg-white/20 px-2 py-0.5 rounded">
                  Sprint {ws?.progress.sprintNumber ?? 1}
                </span>
              </div>
              <span className="bg-[#36B37E] text-white px-2 py-0.5 rounded text-[11px]">
                Active Sprint
              </span>
            </div>

            <div className="p-4 grid grid-cols-1 lg:grid-cols-12 gap-4">
              <div className="lg:col-span-7 grid grid-cols-2 sm:grid-cols-4 gap-2">
                {(["todo", "in_progress", "in_review", "done"] as const).map((col) => (
                  <div key={col} className="rounded bg-[#EBECF0] p-2 space-y-2 min-h-[240px]">
                    <div className="flex items-center justify-between text-[10px] font-bold uppercase text-[#5E6C84] px-1">
                      <span>{col.replace("_", " ")}</span>
                      <span>{jiraCol === col ? 1 : 0}</span>
                    </div>
                    {jiraCol === col && (
                      <div className="rounded bg-white p-2.5 shadow-sm border border-[#DFE1E6] space-y-2">
                        <div className="flex items-center justify-between text-[10px]">
                          <span className="font-bold text-[#0052CC]">{ticketKey}</span>
                          <span className="rounded-full bg-[#DFE1E6] px-1.5 py-0.5 font-bold">
                            {jiraPoints} pts
                          </span>
                        </div>
                        <p className="text-[11px] font-semibold leading-snug">
                          {activeTask?.title ?? "Sprint deliverable"}
                        </p>
                        <div className="flex flex-wrap gap-1">
                          {(["todo", "in_progress", "in_review", "done"] as const)
                            .filter((c) => c !== col)
                            .map((target) => (
                              <button
                                key={target}
                                type="button"
                                onClick={() => {
                                  setJiraCol(target);
                                  persistToolPatch({ jiraCol: target });
                                }}
                                className="rounded bg-[#DEEBFF] text-[#0052CC] px-1.5 py-0.5 text-[10px] font-bold"
                              >
                                → {target.replace("_", " ")}
                              </button>
                            ))}
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>

              {/* Full Jira Ticket Detail Panel */}
              <div className="lg:col-span-5 rounded bg-white border border-[#DFE1E6] p-4 space-y-3 text-xs">
                <div className="flex items-center justify-between border-b border-[#DFE1E6] pb-2">
                  <span className="font-bold text-[#0052CC] text-sm">{ticketKey}</span>
                  <div className="flex flex-wrap gap-1.5 items-center">
                    <select
                      value={jiraPriority}
                      onChange={(e) => {
                        const val = e.target.value as "P0 Critical" | "P1 High" | "P2 Medium";
                        setJiraPriority(val);
                        persistToolPatch({ jiraPriority: val });
                      }}
                      className="rounded bg-[#FFEBE6] text-[#BF2600] px-1.5 py-0.5 text-[10px] font-bold border border-[#FFBDAD]"
                    >
                      <option value="P0 Critical">P0 Critical</option>
                      <option value="P1 High">P1 High</option>
                      <option value="P2 Medium">P2 Medium</option>
                    </select>
                    <select
                      value={jiraPoints}
                      onChange={(e) => {
                        const pts = Number(e.target.value);
                        setJiraPoints(pts);
                        persistToolPatch({ jiraPoints: pts });
                      }}
                      className="rounded bg-[#F4F5F7] text-[#172B4D] px-1.5 py-0.5 text-[10px] font-bold border border-[#DFE1E6]"
                    >
                      {[1, 2, 3, 5, 8].map((pt) => (
                        <option key={pt} value={pt}>
                          {pt} pts
                        </option>
                      ))}
                    </select>
                    <span className="rounded bg-[#DEEBFF] text-[#0052CC] px-2 py-0.5 text-[10px] font-bold">
                      {jiraCol.replace("_", " ").toUpperCase()}
                    </span>
                  </div>
                </div>

                <div>
                  <p className="font-bold text-[#5E6C84] text-[10px] uppercase">Description</p>
                  <p className="mt-1 text-[#172B4D] leading-relaxed">
                    {activeTask?.description ?? "Deliver sprint story with full edge-case handling."}
                  </p>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <p className="font-bold text-[#5E6C84] text-[10px] uppercase">
                      Acceptance Criteria
                    </p>
                    <span className="text-[10px] font-bold text-[#0052CC]">
                      {jiraAcChecked.filter(Boolean).length}/3 Verified
                    </span>
                  </div>
                  {[
                    "Handles valid happy-path & renders expected UI/API output",
                    "Handles 0 / empty / invalid input with clear 400 or error state",
                    "Verified with evidence & peer review",
                  ].map((ac, idx) => (
                    <label key={ac} className="flex items-start gap-2 py-0.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={jiraAcChecked[idx]}
                        onChange={() => {
                          const nextAc = jiraAcChecked.map((v, i) => (i === idx ? !v : v));
                          setJiraAcChecked(nextAc);
                          persistToolPatch({ jiraAcChecked: nextAc });
                        }}
                      />
                      <span className={jiraAcChecked[idx] ? "line-through text-[#5E6C84]" : ""}>
                        {ac}
                      </span>
                    </label>
                  ))}
                </div>

                <div className="grid grid-cols-2 gap-2 pt-1 border-t border-[#DFE1E6] text-[11px]">
                  <div>
                    <span className="text-[#5E6C84] block">Assignee</span>
                    <span className="font-semibold">{ws?.user.name ?? "Student"}</span>
                  </div>
                  <div>
                    <span className="text-[#5E6C84] block">Linked Branch</span>
                    <button
                      type="button"
                      onClick={() =>
                        copyWithNotice(`git checkout -b feat/${ticketKey.toLowerCase()}`, "Git branch command")
                      }
                      className="font-mono text-[#0052CC] hover:underline text-left"
                    >
                      feat/{ticketKey.toLowerCase()} (Copy git cmd)
                    </button>
                  </div>
                </div>

                <div className="space-y-1.5 pt-1 border-t border-[#DFE1E6]">
                  <p className="font-bold text-[#5E6C84] text-[10px] uppercase">Comments</p>
                  <div className="max-h-20 overflow-y-auto space-y-1">
                    {jiraComments.map((c, i) => (
                      <div key={i} className="rounded bg-[#F4F5F7] p-1.5 text-[11px]">
                        {c}
                      </div>
                    ))}
                  </div>
                  <div className="flex gap-1.5">
                    <input
                      className="flex-1 rounded border border-[#DFE1E6] bg-white text-[#172B4D] px-2 py-1 text-xs"
                      placeholder="Add Jira comment..."
                      value={newJiraComment}
                      onChange={(e) => setNewJiraComment(e.target.value)}
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (!newJiraComment.trim()) return;
                        const nextComments = [...jiraComments, newJiraComment.trim()];
                        setJiraComments(nextComments);
                        setNewJiraComment("");
                        persistToolPatch({ jiraComments: nextComments });
                      }}
                      className="rounded bg-[#0052CC] text-white px-2.5 py-1 text-xs font-bold"
                    >
                      Post
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* 2. REAL FIGMA UI (Detailed Multi-Component Screen Mockup + Box Model Inspect) */}
        {activeTool === "figma" && (
          <div className="rounded-lg overflow-hidden border border-[#444] shadow-md bg-[#2C2C2C] text-[#E5E5E5] font-sans">
            <div className="bg-[#1E1E1E] border-b border-[#3D3D3D] px-4 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2">
                <span className="font-bold text-[#A259FF]">Figma</span>
                <span className="text-[#888]">/</span>
                <span>{ws?.projectTrack.name ?? "ShopFast"} · Sprint {ws?.progress.sprintNumber ?? 1}.fig</span>
              </div>
              <div className="flex gap-1.5">
                <button
                  type="button"
                  onClick={() => setFigmaZoom((z) => (z === 100 ? 80 : 100))}
                  className="rounded px-2 py-1 text-[11px] font-semibold bg-[#383838] text-[#CCC]"
                >
                  {figmaZoom}%
                </button>
                <button
                  type="button"
                  onClick={() => setFigmaViewport("mobile")}
                  className={`rounded px-2.5 py-1 text-[11px] font-semibold ${
                    figmaViewport === "mobile" ? "bg-[#0D99FF] text-white" : "bg-[#383838] text-[#CCC]"
                  }`}
                >
                  Mobile 360px
                </button>
                <button
                  type="button"
                  onClick={() => setFigmaViewport("desktop")}
                  className={`rounded px-2.5 py-1 text-[11px] font-semibold ${
                    figmaViewport === "desktop" ? "bg-[#0D99FF] text-white" : "bg-[#383838] text-[#CCC]"
                  }`}
                >
                  Desktop 1280px
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 min-h-[340px]">
              <div className="lg:col-span-3 bg-[#252525] border-b lg:border-b-0 lg:border-r border-[#3D3D3D] p-3 space-y-1.5 text-xs">
                <div className="text-[10px] uppercase tracking-wider text-[#888] font-bold mb-2 flex items-center gap-1">
                  <Layers className="h-3 w-3" /> Layers
                </div>
                {(
                  [
                    ["navbar", "Frame / TopNavbar"],
                    ["card", "Frame / ProductCard"],
                    ["badge", "Badge / OutOfStock"],
                    ["toast", "Alert / ErrorToast"],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setSelectedLayer(key)}
                    className={`w-full text-left px-2.5 py-1.5 rounded text-xs ${
                      selectedLayer === key
                        ? "bg-[#0D99FF]/20 text-[#66BFFF] border border-[#0D99FF]"
                        : "hover:bg-[#333]"
                    }`}
                  >
                    # {label}
                  </button>
                ))}
              </div>

              <div
                className="lg:col-span-6 p-4 sm:p-5 flex items-center justify-center overflow-x-auto touch-pan-x"
                style={{
                  backgroundImage: "radial-gradient(#444 1px, transparent 1px)",
                  backgroundSize: "16px 16px",
                }}
              >
                <div
                  className="bg-[#FAFAFA] text-[#111] rounded-md overflow-hidden shadow-xl border-2 border-[#0D99FF] transition-transform shrink-0"
                  style={{
                    width: figmaViewport === "mobile" ? "260px" : "420px",
                    maxWidth: "100%",
                    transform: `scale(${figmaZoom / 100})`,
                  }}
                >
                  {/* Detailed App Screen Mockup */}
                  <div
                    onClick={() => setSelectedLayer("navbar")}
                    className={`bg-[#111] text-white px-3 py-2 flex items-center justify-between text-[11px] cursor-pointer ${
                      selectedLayer === "navbar" ? "ring-2 ring-[#0D99FF]" : ""
                    }`}
                  >
                    <span className="font-bold">{ws?.projectTrack.name ?? "ShopFast"}</span>
                    <span className="rounded bg-[#3554F5] px-1.5 py-0.5 text-[10px]">Cart (2)</span>
                  </div>

                  <div className="p-3 space-y-2.5">
                    <div
                      onClick={() => setSelectedLayer("card")}
                      className={`bg-white rounded border border-[#E2E2E2] p-3 space-y-2 cursor-pointer ${
                        selectedLayer === "card" ? "ring-2 ring-[#0D99FF]" : ""
                      }`}
                    >
                      <div className="h-16 rounded bg-[#EAE6DA] flex items-center justify-center text-[10px] font-mono text-[#666]">
                        [ Product Image 16:9 · Lazy Loaded ]
                      </div>
                      <div className="flex items-center justify-between">
                        <span
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedLayer("badge");
                          }}
                          className={`inline-block rounded bg-[#FFEBE6] text-[#BF2600] px-2 py-0.5 text-[10px] font-bold ${
                            selectedLayer === "badge" ? "ring-2 ring-[#0D99FF]" : ""
                          }`}
                        >
                          Out of Stock
                        </span>
                        <span className="text-xs font-extrabold">₹2,499</span>
                      </div>
                      <p className="text-xs font-bold">Mechanical Keyboard Pro</p>
                      <button
                        type="button"
                        disabled
                        className="w-full rounded bg-[#DFE1E6] text-[#7A869A] py-1.5 text-[11px] font-bold"
                      >
                        Notify Me (Disabled)
                      </button>
                    </div>

                    <div
                      onClick={() => setSelectedLayer("toast")}
                      className={`rounded border border-[#D4291B] bg-[#FFF5F5] text-[#D4291B] px-2.5 py-1.5 text-[10px] font-bold cursor-pointer ${
                        selectedLayer === "toast" ? "ring-2 ring-[#0D99FF]" : ""
                      }`}
                    >
                      ⚠ ErrorToast: Coupon SAVE20 expired at 11:59 PM IST.
                    </div>
                  </div>
                </div>
              </div>

              <div className="lg:col-span-3 bg-[#252525] border-t lg:border-t-0 lg:border-l border-[#3D3D3D] p-3 space-y-2 text-[11px] font-mono">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] uppercase tracking-wider text-[#888] font-bold font-sans">
                    Inspect · {selectedLayer}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      copyWithNotice(
                        selectedLayer === "badge"
                          ? "background: #FFEBE6; color: #BF2600;"
                          : selectedLayer === "toast"
                            ? "border: 1px solid #D4291B; background: #FFF5F5;"
                            : "padding: 12px; gap: 8px;",
                        "Figma CSS"
                      )
                    }
                    className="rounded bg-[#0D99FF] text-white px-2 py-0.5 text-[10px] font-sans font-bold"
                  >
                    Copy CSS
                  </button>
                </div>
                <div className="rounded bg-[#1E1E1E] p-2.5 space-y-1 text-[#9CDCFE]">
                  {selectedLayer === "navbar" && (
                    <>
                      <p>height: 40px;</p>
                      <p>bg: #111111;</p>
                      <p>justify: space-between;</p>
                    </>
                  )}
                  {selectedLayer === "card" && (
                    <>
                      <p>width: {figmaViewport === "mobile" ? "260px" : "420px"};</p>
                      <p>padding: 12px; gap: 8px;</p>
                      <p>font: Inter 12px / 700;</p>
                    </>
                  )}
                  {selectedLayer === "badge" && (
                    <>
                      <p>fill: #FFEBE6;</p>
                      <p>color: #BF2600;</p>
                      <p>contrast: 6.4:1 (AAA)</p>
                    </>
                  )}
                  {selectedLayer === "toast" && (
                    <>
                      <p>border: 1px solid #D4291B;</p>
                      <p>bg: #FFF5F5;</p>
                      <p>role: alert (ARIA);</p>
                    </>
                  )}
                </div>
                <div className="rounded bg-[#1E1E1E] p-2.5 space-y-1.5 text-[10px]">
                  <span className="text-[#888] uppercase font-sans font-bold">Color Tokens &amp; Size</span>
                  <div className="flex items-center gap-2 text-[#E5E5E5]">
                    <span className="h-3 w-3 rounded-sm border border-white/30 bg-[#0D99FF]" />
                    <span>Selection · #0D99FF</span>
                  </div>
                  <div className="flex items-center gap-2 text-[#E5E5E5]">
                    <span className="h-3 w-3 rounded-sm border border-white/30 bg-[#BF2600]" />
                    <span>Error Badge · #BF2600 (6.4:1 AAA)</span>
                  </div>
                  <p className="text-[#9CDCFE] pt-0.5">
                    Frame: {figmaViewport === "mobile" ? "360px Mobile" : "1280px Desktop"} · Dev Mode
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* 3. REAL CONTENTFUL CMS UI */}
        {activeTool === "contentful" && (
          <div
            className="rounded-lg overflow-hidden border border-[#CFD9E0] shadow-md bg-[#F7F9FA] text-[#192532] font-sans"
            style={{ colorScheme: "light" }}
          >
            <div className="bg-[#192532] text-white px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex flex-wrap items-center gap-2 sm:gap-3">
                <span className="font-bold text-sm">Contentful</span>
                <span className="text-[#8FA3B8]">Space: {ws?.projectTrack.id ?? "shopfast"}</span>
              </div>
              <span
                className={`rounded px-2 py-0.5 text-[11px] font-bold ${
                  cmsStatus === "Published"
                    ? "bg-[#00853E] text-white"
                    : "bg-[#F0B429] text-[#192532]"
                }`}
              >
                {cmsStatus}
              </span>
            </div>

            <div className="p-5 grid grid-cols-1 md:grid-cols-3 gap-5">
              <div className="md:col-span-2 bg-white rounded border border-[#CFD9E0] p-4 space-y-3">
                <div className="space-y-1">
                  <label className="block text-xs font-bold text-[#536171]">
                    Headline ({cmsLocale}) *Required
                  </label>
                  <input
                    className="w-full rounded border border-[#CFD9E0] bg-white text-[#192532] px-3 py-2 text-sm"
                    value={cmsHeadline}
                    onChange={(e) => {
                      setCmsHeadline(e.target.value);
                      persistToolPatch({ cmsHeadline: e.target.value });
                    }}
                  />
                  {!cmsHeadline.trim() && (
                    <span className="text-[11px] font-bold text-[#BF2600]">
                      Required field before publishing.
                    </span>
                  )}
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-bold text-[#536171]">
                    Subcopy ({cmsLocale})
                  </label>
                  <input
                    className="w-full rounded border border-[#CFD9E0] bg-white text-[#192532] px-3 py-2 text-sm"
                    value={cmsSubcopy}
                    onChange={(e) => {
                      setCmsSubcopy(e.target.value);
                      persistToolPatch({ cmsSubcopy: e.target.value });
                    }}
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-bold text-[#536171]">CTA Button Label</label>
                  <input
                    className="w-full rounded border border-[#CFD9E0] bg-white text-[#192532] px-3 py-2 text-sm"
                    value={cmsCta}
                    onChange={(e) => {
                      setCmsCta(e.target.value);
                      persistToolPatch({ cmsCta: e.target.value });
                    }}
                  />
                </div>
                <button
                  type="button"
                  onClick={() => setCmsJsonPreview((v) => !v)}
                  className="text-xs font-bold text-[#0059C8] underline"
                >
                  {cmsJsonPreview ? "Hide JSON API Payload" : "Show JSON API Payload"}
                </button>
                {cmsJsonPreview && (
                  <pre className="rounded bg-[#192532] text-[#A8FF60] p-3 text-xs font-mono overflow-x-auto">
                    {JSON.stringify(
                      {
                        sys: { id: ticketKey, locale: cmsLocale, status: cmsStatus },
                        fields: { headline: cmsHeadline, subcopy: cmsSubcopy, cta: cmsCta },
                      },
                      null,
                      2
                    )}
                  </pre>
                )}
              </div>
              <div className="bg-white rounded border border-[#CFD9E0] p-4 space-y-3 h-fit">
                <div className="text-xs font-bold text-[#536171]">Publishing</div>
                <select
                  value={cmsLocale}
                  onChange={(e) => {
                    setCmsLocale(e.target.value);
                    persistToolPatch({ cmsLocale: e.target.value });
                  }}
                  className="w-full rounded border border-[#CFD9E0] bg-white text-[#192532] px-2.5 py-1.5 text-xs font-semibold"
                >
                  <option value="en-IN">English (India)</option>
                  <option value="hi-IN">Hindi (India)</option>
                </select>
                <button
                  type="button"
                  disabled={!cmsHeadline.trim()}
                  onClick={() => {
                    const nextStatus = cmsStatus === "Draft" ? "Published" : "Draft";
                    setCmsStatus(nextStatus);
                    persistToolPatch({ cmsStatus: nextStatus });
                  }}
                  className="w-full rounded bg-[#00853E] hover:bg-[#006F33] text-white py-2 text-xs font-bold disabled:opacity-50"
                >
                  {cmsStatus === "Draft" ? "Publish Changes" : "Unpublish Entry"}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    copyWithNotice(
                      `https://cdn.contentful.com/spaces/${ws?.projectTrack.id ?? "shopfast"}/entries/${ticketKey}?locale=${cmsLocale}`,
                      "Contentful Delivery URL"
                    )
                  }
                  className="w-full rounded border border-[#CFD9E0] bg-[#F7F9FA] hover:bg-[#EDF2F7] py-1.5 text-xs font-bold"
                >
                  Copy Delivery API URL
                </button>
                <div className="rounded border border-[#CFD9E0] bg-[#192532] text-white p-3 space-y-1">
                  <span className="text-[10px] uppercase text-[#8FA3B8] font-bold">
                    Live Banner Preview ({cmsLocale})
                  </span>
                  <p className="text-xs font-extrabold">{cmsHeadline || "Flash Banner"}</p>
                  <p className="text-[11px] text-[#CFD9E0]">{cmsSubcopy}</p>
                  <span className="inline-block mt-1 rounded bg-[#00853E] px-2 py-0.5 text-[10px] font-bold">
                    {cmsCta}
                  </span>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* 4. REAL DB / POSTGRESQL CONSOLE (NEW) */}
        {activeTool === "db" && (
          <div className="rounded-lg overflow-hidden border border-[#2D3748] shadow-md bg-[#0F172A] text-[#E2E8F0] font-sans">
            <div className="bg-[#1E293B] border-b border-[#334155] px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2">
                <span className="font-bold text-[#38BDF8]">PostgreSQL Studio</span>
                <span className="text-[#64748B]">/</span>
                <span>{ws?.projectTrack.id ?? "shopfast"}_db</span>
              </div>
              <span className="rounded bg-[#065F46] text-[#6EE7B7] px-2 py-0.5 text-[11px] font-mono">
                Connected · PostgreSQL 16
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-12">
              <div className="md:col-span-4 min-w-0 bg-[#1E293B]/60 border-b md:border-b-0 md:border-r border-[#334155] p-3 space-y-2 text-xs font-mono">
                <div className="text-[10px] uppercase tracking-wider text-[#94A3B8] font-bold font-sans">
                  Tables &amp; Indexes
                </div>
                <div className="rounded bg-[#0F172A] p-2.5 space-y-1 border border-[#334155]">
                  <p className="font-bold text-[#38BDF8]">products</p>
                  <p className="text-[11px]">id UUID [PK]</p>
                  <p className="text-[11px]">title TEXT NOT NULL</p>
                  <p className="text-[11px]">stock INT [IDX]</p>
                  <p className="text-[11px]">price_paise INT</p>
                </div>
                <div className="rounded bg-[#0F172A] p-2.5 space-y-1 border border-[#334155]">
                  <p className="font-bold text-[#38BDF8]">orders</p>
                  <p className="text-[11px]">id UUID [PK]</p>
                  <p className="text-[11px]">user_id UUID [FK]</p>
                  <p className="text-[11px]">idempotency_key TEXT [UQ]</p>
                </div>
                {sqlStatementsHistory.length > 0 && (
                  <div className="rounded bg-[#0F172A] p-2.5 space-y-1 border border-[#0284C7]">
                    <p className="font-bold text-[#6EE7B7] text-[10px] uppercase font-sans">
                      Your Persisted Changes ({sqlStatementsHistory.length})
                    </p>
                    {sqlStatementsHistory.slice(-4).map((stmt, idx) => (
                      <p key={idx} className="text-[10px] text-[#CBD5E1] truncate" title={stmt}>
                        ✓ {stmt}
                      </p>
                    ))}
                  </div>
                )}
              </div>

              <div className="md:col-span-8 p-4 space-y-3">
                <div className="flex flex-wrap gap-1.5">
                  {[
                    {
                      label: "Out-of-Stock Products",
                      q: "SELECT id, title, stock, price_paise FROM products WHERE stock = 0 LIMIT 5;",
                    },
                    {
                      label: "EXPLAIN ANALYZE",
                      q: "EXPLAIN ANALYZE SELECT id, title, stock FROM products WHERE stock = 0;",
                    },
                    {
                      label: "Create Orders Index",
                      q: "CREATE INDEX idx_orders_user_id ON orders(user_id);\nSELECT id, title, stock FROM products WHERE stock = 0;",
                    },
                  ].map((preset) => (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => {
                        setSqlQuery(preset.q);
                        void handleRunSql(preset.q);
                      }}
                      className="rounded bg-[#1E293B] hover:bg-[#334155] border border-[#334155] px-2.5 py-1 text-[11px] font-semibold text-[#38BDF8]"
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
                <textarea
                  rows={4}
                  value={sqlQuery}
                  onChange={(e) => setSqlQuery(e.target.value)}
                  className="w-full rounded bg-[#020617] border border-[#334155] p-3 text-xs font-mono text-[#A5F3FC]"
                />
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => void handleRunSql()}
                    className="rounded bg-[#0284C7] hover:bg-[#0369A1] text-white px-4 py-2 text-xs font-bold inline-flex items-center gap-1.5"
                  >
                    <Play className="h-3.5 w-3.5" />
                    Run Query &amp; Explain
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleResetSql()}
                    className="rounded border border-[#334155] bg-[#1E293B] hover:bg-[#334155] text-[#CBD5E1] px-3 py-2 text-xs font-bold"
                  >
                    Reset DB
                  </button>
                </div>

                {sqlResult && (
                  <div className="space-y-2 pt-2 border-t border-[#334155]">
                    {sqlResult.error ? (
                      <div className="rounded bg-[#7F1D1D] text-[#FECACA] p-2.5 text-xs font-mono">
                        {sqlResult.error}
                      </div>
                    ) : (
                      <>
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
                          <span className="text-[#6EE7B7]">{sqlResult.plan}</span>
                          <span className="text-[#FDE047]">Latency: {sqlResult.latency}</span>
                        </div>
                        <div className="overflow-x-auto rounded border border-[#334155]">
                          <table className="w-full text-left text-xs font-mono">
                            <thead className="bg-[#1E293B] text-[#94A3B8]">
                              <tr>
                                {(sqlResult.columns ?? Object.keys(sqlResult.rows[0] ?? {})).map((col) => (
                                  <th key={col} className="p-2">{col}</th>
                                ))}
                              </tr>
                            </thead>
                            <tbody>
                              {sqlResult.rows.map((r, idx) => (
                                <tr key={idx} className="border-t border-[#334155]">
                                  {(sqlResult.columns ?? Object.keys(r)).map((col) => (
                                    <td key={col} className="p-2">{r[col]}</td>
                                  ))}
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* 5. REAL POSTMAN UI */}
        {activeTool === "postman" && (
          <div className="rounded-lg overflow-hidden border border-[#333] shadow-md bg-[#1E1E1E] text-[#EAEAEA] font-sans">
            <div className="bg-[#252526] border-b border-[#333] px-4 py-2 flex items-center justify-between text-xs">
              <span className="font-bold text-[#FF6C37]">Postman · API Workspace</span>
              <span className="text-[#888]">
                {ws?.projectTrack.name ?? "ShopFast"} · Sprint {ws?.progress.sprintNumber ?? 1}
              </span>
            </div>

            <div className="p-4 grid grid-cols-1 lg:grid-cols-12 gap-4">
              {/* Saved Collection Sidebar */}
              <div className="lg:col-span-4 rounded bg-[#252526] border border-[#333] p-3 space-y-2 text-xs">
                <div className="text-[10px] uppercase tracking-wider text-[#888] font-bold">
                  Sprint Collection
                </div>
                {[
                  {
                    method: "GET" as const,
                    name: "List Active Items (200)",
                    url: `https://api.roleloop.local/v1/${ws?.projectTrack.id ?? "shopfast"}/items?sprint=${ws?.progress.sprintNumber ?? 1}`,
                  },
                  {
                    method: "POST" as const,
                    name: "Create Checkout (201)",
                    url: `https://api.roleloop.local/v1/${ws?.projectTrack.id ?? "shopfast"}/checkout`,
                  },
                  {
                    method: "POST" as const,
                    name: "Invalid Coupon (400)",
                    url: `https://api.roleloop.local/v1/${ws?.projectTrack.id ?? "shopfast"}/checkout?invalid=true`,
                  },
                  {
                    method: "GET" as const,
                    name: "Missing Order (404)",
                    url: `https://api.roleloop.local/v1/${ws?.projectTrack.id ?? "shopfast"}/orders/missing`,
                  },
                ].map((ep) => (
                  <button
                    key={ep.name}
                    type="button"
                    onClick={() => {
                      setHttpMethod(ep.method);
                      setApiEndpoint(ep.url);
                      handleRunApi(ep.url, ep.method);
                    }}
                    className="w-full text-left rounded bg-[#1E1E1E] hover:bg-[#2D2D30] border border-[#333] px-2.5 py-2 flex items-center gap-2"
                  >
                    <span
                      className={`font-mono text-[10px] font-bold ${
                        ep.method === "GET" ? "text-[#4EC9B0]" : "text-[#DCDCAA]"
                      }`}
                    >
                      {ep.method}
                    </span>
                    <span className="truncate">{ep.name}</span>
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() =>
                    copyWithNotice(
                      `curl -X ${httpMethod} "${apiEndpoint}" -H "Content-Type: application/json"`,
                      "cURL command"
                    )
                  }
                  className="w-full rounded border border-[#3E3E42] bg-[#1E1E1E] hover:bg-[#2D2D30] py-1.5 text-[11px] font-bold text-[#CCC]"
                >
                  Copy as cURL
                </button>
              </div>

              <div className="lg:col-span-8 space-y-4">
              <div className="flex flex-col sm:flex-row gap-2">
                <select
                  value={httpMethod}
                  onChange={(e) => setHttpMethod(e.target.value as "GET" | "POST" | "PUT")}
                  className="rounded bg-[#2D2D30] border border-[#3E3E42] px-3 py-2 text-xs font-bold text-[#4EC9B0]"
                >
                  <option value="GET">GET</option>
                  <option value="POST">POST</option>
                  <option value="PUT">PUT</option>
                </select>
                <input
                  className="flex-1 rounded bg-[#2D2D30] border border-[#3E3E42] px-3 py-2 text-xs font-mono text-white"
                  value={apiEndpoint}
                  onChange={(e) => setApiEndpoint(e.target.value)}
                />
                <button
                  type="button"
                  onClick={() => handleRunApi()}
                  className="rounded bg-[#FF6C37] hover:bg-[#E55A28] text-white px-5 py-2 text-xs font-bold inline-flex items-center justify-center gap-1.5"
                >
                  <Send className="h-3.5 w-3.5" />
                  Send
                </button>
              </div>

              <div className="space-y-2">
                <div className="flex gap-3 border-b border-[#333] text-xs">
                  <button
                    type="button"
                    onClick={() => setReqTab("params")}
                    className={`pb-1.5 font-semibold ${
                      reqTab === "params" ? "border-b-2 border-[#FF6C37] text-white" : "text-[#888]"
                    }`}
                  >
                    Params
                  </button>
                  <button
                    type="button"
                    onClick={() => setReqTab("headers")}
                    className={`pb-1.5 font-semibold ${
                      reqTab === "headers" ? "border-b-2 border-[#FF6C37] text-white" : "text-[#888]"
                    }`}
                  >
                    Headers (2)
                  </button>
                  <button
                    type="button"
                    onClick={() => setReqTab("body")}
                    className={`pb-1.5 font-semibold ${
                      reqTab === "body" ? "border-b-2 border-[#FF6C37] text-white" : "text-[#888]"
                    }`}
                  >
                    Body (JSON)
                  </button>
                </div>
                {reqTab === "params" ? (
                  <div className="rounded bg-[#141414] p-2.5 text-xs font-mono text-[#CCC] space-y-1">
                    {apiEndpoint.includes("?") ? (
                      apiEndpoint
                        .split("?")[1]
                        .split("&")
                        .map((kv) => (
                          <p key={kv}>
                            <span className="text-[#4EC9B0]">{kv.split("=")[0]}</span> ={" "}
                            {kv.split("=")[1] ?? ""}
                          </p>
                        ))
                    ) : (
                      <p className="text-[#888]">No query parameters in URL.</p>
                    )}
                  </div>
                ) : reqTab === "headers" ? (
                  <div className="rounded bg-[#141414] p-2.5 text-xs font-mono text-[#CCC] space-y-1">
                    <p>Content-Type: application/json</p>
                    <p>X-RoleLoop-Role: {ws?.roleDef.shortLabel ?? "DEV"}</p>
                  </div>
                ) : (
                  <textarea
                    rows={3}
                    value={reqBody}
                    onChange={(e) => setReqBody(e.target.value)}
                    className="w-full rounded bg-[#141414] border border-[#333] p-2.5 text-xs font-mono text-[#9CDCFE]"
                  />
                )}
              </div>

              {apiResponse && (
                <div className="space-y-2 pt-2 border-t border-[#333]">
                  <div className="flex items-center justify-between text-xs font-mono">
                    <div className="flex gap-3">
                      <button
                        type="button"
                        onClick={() => setResTab("body")}
                        className={resTab === "body" ? "text-white font-bold" : "text-[#888]"}
                      >
                        Response Body
                      </button>
                      <button
                        type="button"
                        onClick={() => setResTab("headers")}
                        className={resTab === "headers" ? "text-white font-bold" : "text-[#888]"}
                      >
                        Response Headers
                      </button>
                    </div>
                    <div className="flex gap-3">
                      <span
                        className={`font-bold ${
                          apiResponse.status < 400 ? "text-[#4EC9B0]" : "text-[#F48771]"
                        }`}
                      >
                        Status: {apiResponse.status}
                      </span>
                      <span className="text-[#888]">Time: {apiResponse.time}</span>
                      <span className="text-[#888]">Size: {apiResponse.size}</span>
                    </div>
                  </div>
                  <pre className="rounded bg-[#141414] border border-[#333] p-3 text-xs font-mono text-[#9CDCFE] overflow-x-auto">
                    {resTab === "body"
                      ? apiResponse.body
                      : "content-type: application/json\ncache-control: no-store\nx-frame-options: DENY"}
                  </pre>
                </div>
              )}
              </div>
            </div>
          </div>
        )}

        {/* 6. REAL SENTRY UI */}
        {activeTool === "sentry" && (
          <div className="rounded-lg overflow-hidden border border-[#3B2E4A] shadow-md bg-[#1F1926] text-[#F2EFF7] font-sans">
            <div className="bg-[#2B2233] border-b border-[#3B2E4A] px-4 py-2.5 flex items-center justify-between text-xs">
              <div className="flex items-center gap-2">
                <span className="font-bold text-[#E1567C]">Sentry</span>
                <span className="text-[#A99BB8]">/</span>
                <span>{ws?.projectTrack.id ?? "shopfast"}-prod</span>
              </div>
              <span
                className={`rounded px-2 py-0.5 text-[11px] font-bold ${
                  sentryResolved ? "bg-[#2DA44E] text-white" : "bg-[#E1567C] text-white"
                }`}
              >
                {sentryResolved ? "Resolved" : "Unresolved · P0"}
              </span>
            </div>

            <div className="p-5 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-bold">
                    {ws?.liveEvent?.title ?? "Checkout 500 Internal Server Error"}
                  </h2>
                  <p className="text-xs text-[#C7BBD6] mt-0.5">
                    {ws?.liveEvent?.message ?? "Investigate stack trace and verify fix."}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const next = !sentryResolved;
                    setSentryResolved(next);
                    persistToolPatch({ sentryResolved: next });
                  }}
                  className="rounded bg-[#6C5FC7] hover:bg-[#5B4EB5] text-white px-4 py-2 text-xs font-bold inline-flex items-center gap-1.5 shrink-0"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  {sentryResolved ? "Reopen Issue" : "Resolve"}
                </button>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono">
                <div className="flex flex-wrap gap-2">
                  <span className="rounded bg-[#2B2233] border border-[#3B2E4A] px-2 py-0.5">
                    env: production
                  </span>
                  <span className="rounded bg-[#2B2233] border border-[#3B2E4A] px-2 py-0.5">
                    release: sprint-{ws?.progress.sprintNumber ?? 1}
                  </span>
                  <span className="rounded bg-[#2B2233] border border-[#3B2E4A] px-2 py-0.5">
                    users: 89 affected
                  </span>
                </div>
                <div className="flex items-end gap-0.5 h-5" aria-label="24h event frequency">
                  {[20, 35, 25, 60, 85, 100, 45, 30, sentryResolved ? 10 : 75].map((h, idx) => (
                    <span
                      key={idx}
                      className={`w-1.5 rounded-t ${sentryResolved ? "bg-[#2DA44E]" : "bg-[#E1567C]"}`}
                      style={{ height: `${h}%` }}
                    />
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#3B2E4A] pb-2">
                <div className="flex gap-2 text-xs">
                  <button
                    type="button"
                    onClick={() => setSentryTab("trace")}
                    className={`rounded px-2.5 py-1 font-bold ${
                      sentryTab === "trace" ? "bg-[#6C5FC7] text-white" : "bg-[#2B2233] text-[#C7BBD6]"
                    }`}
                  >
                    Stack Trace &amp; Breadcrumbs
                  </button>
                  <button
                    type="button"
                    onClick={() => setSentryTab("context")}
                    className={`rounded px-2.5 py-1 font-bold ${
                      sentryTab === "context" ? "bg-[#6C5FC7] text-white" : "bg-[#2B2233] text-[#C7BBD6]"
                    }`}
                  >
                    Request &amp; Device Context
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    copyWithNotice(
                      ws?.liveEvent?.artifactSnippet ?? "at handler (src/app/api/checkout/route.ts:28)",
                      "Stack trace"
                    )
                  }
                  className="rounded border border-[#3B2E4A] bg-[#2B2233] px-2.5 py-1 text-[11px] font-bold text-[#F2EFF7]"
                >
                  Copy Stack Trace
                </button>
              </div>

              {sentryTab === "trace" ? (
                <>
                  <pre className="rounded bg-[#141019] border border-[#3B2E4A] p-3 text-xs font-mono text-[#F7A8B8] overflow-x-auto">
                    {ws?.liveEvent?.artifactSnippet ??
                      "at handler (src/app/api/checkout/route.ts:28)"}
                  </pre>

                  <div className="rounded bg-[#141019] border border-[#3B2E4A] p-3 text-[11px] font-mono text-[#C7BBD6] space-y-1">
                    <div className="text-[#888] uppercase text-[10px]">Breadcrumbs</div>
                    <p>13:58:01 · HTTP POST /api/checkout → 500</p>
                    <p>13:58:00 · UI Click: button#pay-now</p>
                  </div>
                </>
              ) : (
                <pre className="rounded bg-[#141019] border border-[#3B2E4A] p-3 text-xs font-mono text-[#A5F3FC] overflow-x-auto">
                  {JSON.stringify(
                    {
                      request: { method: "POST", url: `/api/${ws?.projectTrack.id ?? "shopfast"}/checkout` },
                      browser: "Chrome 131.0 (Mobile 360px)",
                      crashFreeSessions: "99.4%",
                      release: `sprint-${ws?.progress.sprintNumber ?? 1}`,
                    },
                    null,
                    2
                  )}
                </pre>
              )}
            </div>
          </div>
        )}

        {/* 7. REAL GITHUB PR & CI UI */}
        {activeTool === "github" && (
          <div className="rounded-lg overflow-hidden border border-[#30363D] shadow-md bg-[#0D1117] text-[#E6EDF3] font-sans">
            <div className="bg-[#161B22] border-b border-[#30363D] px-4 py-2.5 flex items-center justify-between text-xs">
              <div className="flex items-center gap-2">
                <GitBranch className="h-4 w-4 text-[#58A6FF]" />
                <span className="font-bold">
                  roleloop/{ws?.projectTrack.id ?? "shopfast"}
                </span>
                <span className="text-[#8B949E]">/ pull / #142</span>
              </div>
              <span
                className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                  prMerged
                    ? "bg-[#8957E5] text-white"
                    : prApproved
                      ? "bg-[#238636] text-white"
                      : "bg-[#1F6FEB] text-white"
                }`}
              >
                {prMerged
                  ? "Merged into main"
                  : prApproved
                    ? "Approved · Ready to Merge"
                    : "Open · Review Required"}
              </span>
            </div>

            <div className="p-4 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-bold">
                    feat({ticketKey.toLowerCase()}): {activeTask?.title ?? "Sprint implementation"}
                  </h2>
                  <p className="text-[11px] text-[#8B949E] font-mono mt-0.5">
                    @{ws?.user.githubUsername ?? "student"} wants to merge 2 commits into main from feat/{ticketKey.toLowerCase()}
                  </p>
                </div>
                <div className="flex gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      const next = !prApproved;
                      setPrApproved(next);
                      persistToolPatch({ prApproved: next });
                    }}
                    className="rounded bg-[#238636] hover:bg-[#2EA043] text-white px-4 py-1.5 text-xs font-bold"
                  >
                    {prApproved ? "Approved ✓" : "Approve PR"}
                  </button>
                  <button
                    type="button"
                    disabled={!prApproved || prMerged}
                    onClick={() => {
                      setPrMerged(true);
                      persistToolPatch({ prMerged: true });
                    }}
                    className="rounded bg-[#8957E5] hover:bg-[#7A46D9] text-white px-4 py-1.5 text-xs font-bold disabled:opacity-40"
                  >
                    {prMerged ? "Merged" : "Merge PR"}
                  </button>
                </div>
              </div>

              <div className="flex gap-3 border-b border-[#30363D] text-xs">
                {(
                  [
                    ["files", "Files changed (2)"],
                    ["checks", "Checks (3/3)"],
                    ["conversation", `Conversation (${prComments.length})`],
                  ] as const
                ).map(([tKey, tLabel]) => (
                  <button
                    key={tKey}
                    type="button"
                    onClick={() => setPrTab(tKey)}
                    className={`pb-2 font-semibold ${
                      prTab === tKey ? "border-b-2 border-[#F78166] text-white" : "text-[#8B949E]"
                    }`}
                  >
                    {tLabel}
                  </button>
                ))}
              </div>

              {prTab === "checks" && (
                <div className="rounded border border-[#30363D] bg-[#161B22] p-3 space-y-1.5 text-xs">
                  <div className="font-bold text-[#E6EDF3]">
                    All GitHub Actions CI Checks Passed (3/3)
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-[11px] font-mono text-[#3FB950]">
                    <span>✓ typecheck (tsc --noEmit)</span>
                    <span>✓ unit-tests (vitest 100%)</span>
                    <span>✓ security-owasp-scan</span>
                  </div>
                </div>
              )}

              {prTab === "files" && (
                <div className="space-y-3">
                  <div className="rounded border border-[#30363D] overflow-hidden text-xs font-mono">
                    <div className="bg-[#161B22] px-3 py-1.5 border-b border-[#30363D] text-[#8B949E]">
                      src/app/api/{ws?.projectTrack.id ?? "shopfast"}/route.ts (+2 -1)
                    </div>
                    <div className="p-3 space-y-0.5 bg-[#0D1117] text-[11px]">
                      <p className="text-[#F85149] bg-[#F85149]/10 px-1">
                        - return Response.json(&#123; ok: true &#125;);
                      </p>
                      <p className="text-[#3FB950] bg-[#2EA043]/15 px-1">
                        + if (!id || qty &lt;= 0) return Response.json(&#123; error: "Invalid" &#125;, &#123; status: 400 &#125;);
                      </p>
                      <p className="text-[#3FB950] bg-[#2EA043]/15 px-1">
                        + return Response.json(&#123; ok: true, id &#125;, &#123; status: 200 &#125;);
                      </p>
                    </div>
                  </div>
                  <div className="rounded border border-[#30363D] overflow-hidden text-xs font-mono">
                    <div className="bg-[#161B22] px-3 py-1.5 border-b border-[#30363D] text-[#8B949E]">
                      tests/api/{ws?.projectTrack.id ?? "shopfast"}.test.ts (+3 -0)
                    </div>
                    <div className="p-3 space-y-0.5 bg-[#0D1117] text-[11px] text-[#3FB950]">
                      <p>+ it("returns 400 when qty &lt;= 0", async () =&gt; &#123;</p>
                      <p>+   expect(res.status).toBe(400);</p>
                      <p>+ &#125;);</p>
                    </div>
                  </div>
                </div>
              )}

              {prTab === "conversation" && (
                <div className="space-y-2.5 text-xs">
                  {prComments.map((c, idx) => (
                    <div key={idx} className="rounded border border-[#30363D] bg-[#161B22] p-2.5">
                      {c}
                    </div>
                  ))}
                  <div className="flex gap-2">
                    <input
                      value={newPrComment}
                      onChange={(e) => setNewPrComment(e.target.value)}
                      placeholder="Leave a PR review comment..."
                      className="flex-1 rounded border border-[#30363D] bg-[#0D1117] px-3 py-1.5 text-xs text-white"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (!newPrComment.trim()) return;
                        const nextComments = [
                          ...prComments,
                          `@${ws?.user.githubUsername ?? "reviewer"}: ${newPrComment.trim()}`,
                        ];
                        setPrComments(nextComments);
                        setNewPrComment("");
                        persistToolPatch({ prComments: nextComments });
                      }}
                      className="rounded bg-[#238636] text-white px-3 py-1.5 text-xs font-bold"
                    >
                      Comment
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        <Card variant="flat" className="p-4 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Mark color={ws?.roleDef.color ?? "yellow"}>
              {ws?.roleDef.shortLabel ?? "ROLE"}
            </Mark>
            <span className="text-xs font-bold">
              All changes saved cleanly to {ws?.projectTrack.displayName ?? "Project 1"} · Sprint{" "}
              {ws?.progress.sprintNumber ?? 1}/5.
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-mono text-[var(--ink-2)]">
              Tip: Click &quot;Import Tool Proof&quot; in Daily Submission!
            </span>
            <Link href="/workspace" className="btn press btn-primary !h-8 text-xs">
              Import &amp; Submit in Workspace →
            </Link>
          </div>
        </Card>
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
