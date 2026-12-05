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
  Info,
  Kanban,
  Layers,
  Play,
  Send,
} from "lucide-react";
import { AppShell } from "../../components/jellykit/AppShell";
import { Button, Card, Label, Mark } from "../../components/jellykit/ui";
import type {
  DailyTask,
  RoleDefinition,
  RoleId,
  StudentProgress,
  User,
} from "../../domain/types";

type ToolTab = "jira" | "figma" | "contentful" | "postman" | "sentry";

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
    whatItIs: string;
    sprintUse: string;
    demoLabel: string;
  }
> = {
  jira: {
    name: "Jira Software",
    whatItIs:
      "Atlassian's sprint & issue tracker used by IT MNCs to manage stories, story points, priorities, and status transitions.",
    sprintUse:
      "Inspect acceptance criteria, add comments, and move your Sprint ticket from Todo -> In Progress -> In Review -> Done.",
    demoLabel: "Run Demo: Move Ticket to In Review & Add Comment",
  },
  figma: {
    name: "Figma Design & Inspect",
    whatItIs:
      "Collaborative UI/UX design tool used to inspect mobile/desktop frames, spacing, typography, and CSS tokens.",
    sprintUse:
      "Switch between Mobile (360px) and Desktop (1280px), select layers, and copy exact CSS tokens for your UI.",
    demoLabel: "Run Demo: Inspect Mobile Out-of-Stock Badge Tokens",
  },
  contentful: {
    name: "Contentful Headless CMS",
    whatItIs:
      "API-first CMS used by product & engineering teams to manage localized copy, banners, and structured JSON content.",
    sprintUse:
      "Edit localized copy (en-IN / hi-IN), preview the API JSON payload, and publish changes without redeploying code.",
    demoLabel: "Run Demo: Preview JSON & Publish Banner",
  },
  postman: {
    name: "Postman API Platform",
    whatItIs:
      "Industry-standard API client for testing REST endpoints, HTTP headers, JSON request bodies, and error codes.",
    sprintUse:
      "Send GET/POST requests with custom headers/body to verify 200 OK and 400 validation responses.",
    demoLabel: "Run Demo: Test 400 Validation Error",
  },
  sentry: {
    name: "Sentry Error Monitoring",
    whatItIs:
      "Real-time production error tracking & telemetry tool used by SRE, DevOps, and Backend teams to debug live outages.",
    sprintUse:
      "Inspect stack traces, breadcrumbs, affected user counts, and release tags to triage and resolve P0 incidents.",
    demoLabel: "Run Demo: Inspect Breadcrumbs & Resolve P0",
  },
};

function getAllowedToolsForRole(roleId: RoleId, isSandbox?: boolean): ToolTab[] {
  if (isSandbox) return ["jira", "figma", "contentful", "postman", "sentry"];
  switch (roleId) {
    case "ba":
    case "po":
      return ["jira", "contentful"];
    case "ui_ux":
      return ["figma", "jira"];
    case "frontend":
      return ["figma", "jira", "contentful"];
    case "designer":
    case "backend":
    case "data_eng":
    case "manual_qa":
    case "auto_qa":
      return ["postman", "jira"];
    case "scrum_master":
    case "test_lead":
      return ["jira", "sentry"];
    case "security":
    case "devops":
    case "prod_ops":
      return ["sentry", "postman", "jira"];
  }
}

function CompanyToolsContent() {
  const searchParams = useSearchParams();
  const requestedTool = searchParams.get("tool") as ToolTab | null;

  const [ws, setWs] = useState<DailyWorkspacePayload | null>(null);
  const [activeTool, setActiveTool] = useState<ToolTab>("jira");
  const [demoNotice, setDemoNotice] = useState<string | null>(null);

  // Jira state
  const [jiraCol, setJiraCol] = useState<"todo" | "in_progress" | "in_review" | "done">("in_progress");
  const [jiraComment, setJiraComment] = useState("Checked edge cases on slow 3G.");

  // Figma state
  const [figmaViewport, setFigmaViewport] = useState<"mobile" | "desktop">("mobile");
  const [selectedLayer, setSelectedLayer] = useState<"card" | "badge" | "cta">("card");

  // Contentful state
  const [cmsHeadline, setCmsHeadline] = useState("");
  const [cmsLocale, setCmsLocale] = useState("en-IN");
  const [cmsStatus, setCmsStatus] = useState<"Draft" | "Published">("Draft");
  const [cmsJsonPreview, setCmsJsonPreview] = useState(false);

  // Postman state
  const [httpMethod, setHttpMethod] = useState<"GET" | "POST" | "PUT">("GET");
  const [apiEndpoint, setApiEndpoint] = useState("");
  const [reqTab, setReqTab] = useState<"headers" | "body">("headers");
  const [reqBody, setReqBody] = useState('{\n  "couponCode": "SAVE20"\n}');
  const [resTab, setResTab] = useState<"body" | "headers">("body");
  const [apiResponse, setApiResponse] = useState<{ status: number; time: string; body: string } | null>(null);

  // Sentry state
  const [sentryResolved, setSentryResolved] = useState(false);

  useEffect(() => {
    const saved = localStorage.getItem("sprintforge_user");
    const userId = saved ? (JSON.parse(saved) as User).id : "u-fe-1";
    void fetch(`/api/daily?userId=${encodeURIComponent(userId)}`)
      .then((r) => r.json())
      .then((data: DailyWorkspacePayload) => {
        setWs(data);
        const allowed = getAllowedToolsForRole(
          data.progress.roleId,
          data.user.isSandboxTester
        );
        if (requestedTool && allowed.includes(requestedTool)) {
          setActiveTool(requestedTool);
        } else {
          setActiveTool(allowed[0]);
        }
        setCmsHeadline(`${data.projectTrack.name} · Sprint ${data.progress.sprintNumber} Launch Banner`);
        setApiEndpoint(`https://api.sprintforge.local/v1/${data.projectTrack.id}/items?sprint=${data.progress.sprintNumber}`);
      });
  }, [requestedTool]);

  const allowedTools = useMemo(() => {
    if (!ws) return ["jira", "figma", "contentful", "postman", "sentry"] as ToolTab[];
    return getAllowedToolsForRole(ws.progress.roleId, ws.user.isSandboxTester);
  }, [ws]);

  const activeTask =
    ws?.dailyState.todayTask ??
    ws?.dailyState.missedTasks[0] ??
    null;

  const ticketKey = ws
    ? `${ws.projectTrack.id.toUpperCase().slice(0, 4)}-P${ws.progress.projectNumber}S${ws.progress.sprintNumber}`
    : "SHOP-P1S1";

  function handleRunApi(overrideUrl?: string) {
    const url = overrideUrl ?? apiEndpoint;
    const isError = url.includes("invalid") || url.includes("error");
    if (isError) {
      setApiResponse({
        status: 400,
        time: "18 ms",
        body: JSON.stringify(
          { error: "ValidationError", message: "Invalid query parameter", code: "ERR_BAD_INPUT" },
          null,
          2
        ),
      });
      return;
    }
    setApiResponse({
      status: 200,
      time: "42 ms",
      body: JSON.stringify(
        {
          project: ws?.projectTrack.name ?? "ShopFast Commerce",
          sprint: ws?.progress.sprintNumber ?? 1,
          role: ws?.roleDef.shortLabel ?? "FE DEV",
          items: [
            { id: "item_101", status: "active", stock: 0, badge: "Out of Stock" },
            { id: "item_102", status: "active", stock: 14, badge: "In Stock" },
          ],
        },
        null,
        2
      ),
    });
  }

  function handleRunToolDemo() {
    if (activeTool === "jira") {
      setJiraCol("in_review");
      setJiraComment("PR #12 verified against acceptance criteria. Ready for QA.");
      setDemoNotice("Demo: Moved ticket to IN REVIEW and added review comment.");
    } else if (activeTool === "figma") {
      setFigmaViewport("mobile");
      setSelectedLayer("badge");
      setDemoNotice("Demo: Switched to Mobile 360px and inspected Badge / OutOfStock CSS tokens.");
    } else if (activeTool === "contentful") {
      setCmsJsonPreview(true);
      setCmsStatus("Published");
      setDemoNotice("Demo: Opened JSON API payload preview and published entry.");
    } else if (activeTool === "postman") {
      const badUrl = `https://api.sprintforge.local/v1/${ws?.projectTrack.id ?? "shopfast"}/items?invalid=true`;
      setApiEndpoint(badUrl);
      handleRunApi(badUrl);
      setDemoNotice("Demo: Sent invalid query parameter and observed 400 ValidationError.");
    } else if (activeTool === "sentry") {
      setSentryResolved(true);
      setDemoNotice("Demo: Inspected breadcrumbs & marked P0 incident Resolved.");
    }
  }

  const toolMeta: Record<ToolTab, { label: string; icon: React.ElementType }> = {
    jira: { label: "Jira", icon: Kanban },
    figma: { label: "Figma", icon: Figma },
    contentful: { label: "Contentful", icon: FileText },
    postman: { label: "Postman", icon: Database },
    sentry: { label: "Sentry", icon: Activity },
  };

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
        {/* Top Context Bar */}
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
          <Link href="/workspace" className="btn press !h-9 text-xs shrink-0">
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Daily Submission
          </Link>
        </div>

        {/* Tool Switcher */}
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
        </div>

        {/* Tool Info + Quick Interactive Demo Bar */}
        <Card variant="flat" className="p-4 bg-[var(--paper-2)] space-y-2.5">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="space-y-1">
              <Label className="flex items-center gap-1.5">
                <Info className="h-3.5 w-3.5" />
                About {guide.name}
              </Label>
              <p className="text-xs font-semibold text-[var(--ink)]">{guide.whatItIs}</p>
              <p className="text-xs text-[var(--ink-2)]">
                <strong>In this Sprint:</strong> {guide.sprintUse}
              </p>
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
            <div className="rounded-[var(--r-sm)] border-2 border-[var(--ink)] bg-[var(--acid)] px-3 py-1.5 text-xs font-extrabold">
              {demoNotice}
            </div>
          )}
        </Card>

        {/* 1. REAL JIRA UI */}
        {activeTool === "jira" && (
          <div className="rounded-lg overflow-hidden border border-[#DFE1E6] shadow-md bg-[#F4F5F7] text-[#172B4D] font-sans">
            <div className="bg-[#0052CC] text-white px-4 py-2.5 flex items-center justify-between text-xs font-semibold">
              <div className="flex items-center gap-3">
                <span className="font-bold tracking-tight text-sm">Jira Software</span>
                <span className="opacity-80">/</span>
                <span>{ws?.projectTrack.name ?? "ShopFast"}</span>
                <span className="opacity-80">/</span>
                <span className="bg-white/20 px-2 py-0.5 rounded">
                  Sprint {ws?.progress.sprintNumber ?? 1}
                </span>
              </div>
              <span className="bg-[#36B37E] text-white px-2 py-0.5 rounded text-[11px]">
                Active Sprint
              </span>
            </div>

            <div className="p-4 grid grid-cols-1 lg:grid-cols-12 gap-3">
              <div className="lg:col-span-8 grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {(["todo", "in_progress", "in_review", "done"] as const).map((col) => (
                  <div
                    key={col}
                    className="rounded bg-[#EBECF0] p-2 space-y-2 min-h-[210px]"
                  >
                    <div className="flex items-center justify-between text-[10px] font-bold uppercase text-[#5E6C84] px-1">
                      <span>{col.replace("_", " ")}</span>
                      <span>{jiraCol === col ? 1 : 0}</span>
                    </div>
                    {jiraCol === col && (
                      <div className="rounded bg-white p-2.5 shadow-sm border border-[#DFE1E6] space-y-2">
                        <div className="flex items-center justify-between text-[10px]">
                          <span className="font-bold text-[#0052CC]">{ticketKey}</span>
                          <span className="rounded-full bg-[#DFE1E6] px-1.5 py-0.5 font-bold">
                            5 pts
                          </span>
                        </div>
                        <p className="text-[11px] font-semibold leading-snug">
                          {activeTask?.title ?? "Sprint task"}
                        </p>
                        <div className="flex flex-wrap gap-1">
                          {(["in_progress", "in_review", "done"] as const)
                            .filter((c) => c !== col)
                            .map((target) => (
                              <button
                                key={target}
                                type="button"
                                onClick={() => setJiraCol(target)}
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

              {/* Jira Issue Detail Panel */}
              <div className="lg:col-span-4 rounded bg-white border border-[#DFE1E6] p-3.5 space-y-3 text-xs">
                <div className="flex items-center justify-between border-b border-[#DFE1E6] pb-2">
                  <span className="font-bold text-[#0052CC]">{ticketKey}</span>
                  <span className="rounded bg-[#FFEBE6] text-[#BF2600] px-2 py-0.5 text-[10px] font-bold">
                    Priority: P0
                  </span>
                </div>
                <div>
                  <p className="font-bold text-[#5E6C84] text-[10px] uppercase">Assignee</p>
                  <p className="font-semibold mt-0.5">
                    {ws?.user.name ?? "Student"} ({ws?.roleDef.name})
                  </p>
                </div>
                <div>
                  <p className="font-bold text-[#5E6C84] text-[10px] uppercase">Latest Comment</p>
                  <input
                    className="mt-1 w-full rounded border border-[#DFE1E6] px-2 py-1 text-xs"
                    value={jiraComment}
                    onChange={(e) => setJiraComment(e.target.value)}
                  />
                </div>
              </div>
            </div>
          </div>
        )}

        {/* 2. REAL FIGMA UI */}
        {activeTool === "figma" && (
          <div className="rounded-lg overflow-hidden border border-[#444] shadow-md bg-[#2C2C2C] text-[#E5E5E5] font-sans">
            <div className="bg-[#1E1E1E] border-b border-[#3D3D3D] px-4 py-2 flex items-center justify-between text-xs">
              <div className="flex items-center gap-2">
                <span className="font-bold text-[#A259FF]">Figma</span>
                <span className="text-[#888]">/</span>
                <span>{ws?.projectTrack.name ?? "ShopFast"} · Sprint {ws?.progress.sprintNumber ?? 1}.fig</span>
              </div>
              <div className="flex gap-1.5">
                <button
                  type="button"
                  onClick={() => setFigmaViewport("mobile")}
                  className={`rounded px-2.5 py-1 text-[11px] font-semibold ${
                    figmaViewport === "mobile"
                      ? "bg-[#0D99FF] text-white"
                      : "bg-[#383838] text-[#CCC]"
                  }`}
                >
                  Mobile 360px
                </button>
                <button
                  type="button"
                  onClick={() => setFigmaViewport("desktop")}
                  className={`rounded px-2.5 py-1 text-[11px] font-semibold ${
                    figmaViewport === "desktop"
                      ? "bg-[#0D99FF] text-white"
                      : "bg-[#383838] text-[#CCC]"
                  }`}
                >
                  Desktop 1280px
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-12 min-h-[280px]">
              <div className="md:col-span-3 bg-[#252525] border-r border-[#3D3D3D] p-3 space-y-1.5 text-xs">
                <div className="text-[10px] uppercase tracking-wider text-[#888] font-bold mb-2 flex items-center gap-1">
                  <Layers className="h-3 w-3" /> Layers
                </div>
                {(["card", "badge", "cta"] as const).map((layer) => (
                  <button
                    key={layer}
                    type="button"
                    onClick={() => setSelectedLayer(layer)}
                    className={`w-full text-left px-2.5 py-1.5 rounded text-xs ${
                      selectedLayer === layer
                        ? "bg-[#0D99FF]/20 text-[#66BFFF] border border-[#0D99FF]"
                        : "hover:bg-[#333]"
                    }`}
                  >
                    # {layer === "card" ? "Frame / SprintCard" : layer === "badge" ? "Badge / OutOfStock" : "Button / PrimaryCTA"}
                  </button>
                ))}
              </div>

              <div
                className="md:col-span-6 p-6 flex items-center justify-center"
                style={{
                  backgroundImage: "radial-gradient(#444 1px, transparent 1px)",
                  backgroundSize: "16px 16px",
                }}
              >
                <div
                  className="bg-white text-[#111] rounded-md p-4 shadow-lg border-2 border-[#0D99FF] space-y-2.5"
                  style={{ width: figmaViewport === "mobile" ? "240px" : "380px" }}
                >
                  <span className="inline-block rounded bg-[#FFEBE6] text-[#BF2600] px-2 py-0.5 text-[10px] font-bold">
                    Out of Stock
                  </span>
                  <h3 className="text-sm font-bold">
                    {ws?.projectTrack.name ?? "Product"} · Item #101
                  </h3>
                  <p className="text-xs text-[#555]">
                    {activeTask?.title ?? "UI Layout Component"}
                  </p>
                  <button
                    type="button"
                    disabled
                    className="w-full rounded bg-[#DFE1E6] text-[#7A869A] py-1.5 text-xs font-bold cursor-not-allowed"
                  >
                    Unavailable (Disabled)
                  </button>
                </div>
              </div>

              <div className="md:col-span-3 bg-[#252525] border-l border-[#3D3D3D] p-3 space-y-2 text-[11px] font-mono">
                <div className="text-[10px] uppercase tracking-wider text-[#888] font-bold font-sans">
                  Inspect · Properties
                </div>
                <div className="rounded bg-[#1E1E1E] p-2.5 space-y-1 text-[#9CDCFE]">
                  {selectedLayer === "card" && (
                    <>
                      <p>width: {figmaViewport === "mobile" ? "360px" : "1280px"};</p>
                      <p>padding: 16px; gap: 10px;</p>
                      <p>border: 2px solid #0D99FF;</p>
                      <p>font: Inter 14px / 700;</p>
                    </>
                  )}
                  {selectedLayer === "badge" && (
                    <>
                      <p>fill: #FFEBE6;</p>
                      <p>color: #BF2600;</p>
                      <p>radius: 4px;</p>
                      <p>contrast: 6.4:1 (AAA)</p>
                    </>
                  )}
                  {selectedLayer === "cta" && (
                    <>
                      <p>disabled: true;</p>
                      <p>bg: #DFE1E6;</p>
                      <p>cursor: not-allowed;</p>
                    </>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* 3. REAL CONTENTFUL CMS UI */}
        {activeTool === "contentful" && (
          <div className="rounded-lg overflow-hidden border border-[#CFD9E0] shadow-md bg-[#F7F9FA] text-[#192532] font-sans">
            <div className="bg-[#192532] text-white px-4 py-2.5 flex items-center justify-between text-xs">
              <div className="flex items-center gap-3">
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
              <div className="md:col-span-2 bg-white rounded border border-[#CFD9E0] p-4 space-y-4">
                <div className="space-y-1">
                  <label className="block text-xs font-bold text-[#536171]">
                    Entry Title ({cmsLocale}) *Required
                  </label>
                  <input
                    className="w-full rounded border border-[#CFD9E0] px-3 py-2 text-sm"
                    value={cmsHeadline}
                    onChange={(e) => setCmsHeadline(e.target.value)}
                  />
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-xs font-mono text-[#536171]">
                    Model: sprintBanner · v1.2
                  </span>
                  <button
                    type="button"
                    onClick={() => setCmsJsonPreview((v) => !v)}
                    className="text-xs font-bold text-[#0059C8] underline"
                  >
                    {cmsJsonPreview ? "Hide JSON Preview" : "Show JSON Preview"}
                  </button>
                </div>
                {cmsJsonPreview && (
                  <pre className="rounded bg-[#192532] text-[#A8FF60] p-3 text-xs font-mono overflow-x-auto">
                    {JSON.stringify(
                      {
                        sys: { id: ticketKey, locale: cmsLocale, status: cmsStatus },
                        fields: { headline: cmsHeadline, sprint: ws?.progress.sprintNumber ?? 1 },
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
                  onChange={(e) => setCmsLocale(e.target.value)}
                  className="w-full rounded border border-[#CFD9E0] px-2.5 py-1.5 text-xs font-semibold"
                >
                  <option value="en-IN">English (India)</option>
                  <option value="hi-IN">Hindi (India)</option>
                </select>
                <button
                  type="button"
                  disabled={!cmsHeadline.trim()}
                  onClick={() =>
                    setCmsStatus((s) => (s === "Draft" ? "Published" : "Draft"))
                  }
                  className="w-full rounded bg-[#00853E] hover:bg-[#006F33] text-white py-2 text-xs font-bold disabled:opacity-50"
                >
                  {cmsStatus === "Draft" ? "Publish Changes" : "Unpublish Entry"}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* 4. REAL POSTMAN UI */}
        {activeTool === "postman" && (
          <div className="rounded-lg overflow-hidden border border-[#333] shadow-md bg-[#1E1E1E] text-[#EAEAEA] font-sans">
            <div className="bg-[#252526] border-b border-[#333] px-4 py-2 flex items-center justify-between text-xs">
              <span className="font-bold text-[#FF6C37]">Postman · API Workspace</span>
              <span className="text-[#888]">
                {ws?.projectTrack.name ?? "ShopFast"} · Sprint {ws?.progress.sprintNumber ?? 1}
              </span>
            </div>

            <div className="p-4 space-y-4">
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

              {/* Request Tabs: Headers / Body */}
              <div className="space-y-2">
                <div className="flex gap-3 border-b border-[#333] text-xs">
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
                {reqTab === "headers" ? (
                  <div className="rounded bg-[#141414] p-2.5 text-xs font-mono text-[#CCC] space-y-1">
                    <p>Content-Type: application/json</p>
                    <p>X-SprintForge-Role: {ws?.roleDef.shortLabel ?? "DEV"}</p>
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
                          apiResponse.status === 200 ? "text-[#4EC9B0]" : "text-[#F48771]"
                        }`}
                      >
                        Status: {apiResponse.status}
                      </span>
                      <span className="text-[#888]">Time: {apiResponse.time}</span>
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
        )}

        {/* 5. REAL SENTRY UI */}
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
                  sentryResolved
                    ? "bg-[#2DA44E] text-white"
                    : "bg-[#E1567C] text-white"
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
                  onClick={() => setSentryResolved((v) => !v)}
                  className="rounded bg-[#6C5FC7] hover:bg-[#5B4EB5] text-white px-4 py-2 text-xs font-bold inline-flex items-center gap-1.5 shrink-0"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  {sentryResolved ? "Reopen Issue" : "Resolve"}
                </button>
              </div>

              <div className="flex flex-wrap gap-2 text-[11px] font-mono">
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

              <pre className="rounded bg-[#141019] border border-[#3B2E4A] p-3 text-xs font-mono text-[#F7A8B8] overflow-x-auto">
                {ws?.liveEvent?.artifactSnippet ??
                  "at handler (src/app/api/checkout/route.ts:28)"}
              </pre>

              <div className="rounded bg-[#141019] border border-[#3B2E4A] p-3 text-[11px] font-mono text-[#C7BBD6] space-y-1">
                <div className="text-[#888] uppercase text-[10px]">Breadcrumbs</div>
                <p>13:58:01 · HTTP POST /api/checkout → 500</p>
                <p>13:58:00 · UI Click: button#pay-now</p>
              </div>
            </div>
          </div>
        )}

        {/* Sprint-Aligned Context Reminder */}
        <Card variant="flat" className="p-4 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Mark color={ws?.roleDef.color ?? "yellow"}>
              {ws?.roleDef.shortLabel ?? "ROLE"}
            </Mark>
            <span className="text-xs font-bold">
              All tools above are synced to {ws?.projectTrack.displayName ?? "Project 1"} · Sprint{" "}
              {ws?.progress.sprintNumber ?? 1}/5.
            </span>
          </div>
          <Link href="/workspace" className="text-xs font-extrabold underline">
            Submit Your Work in Daily Workspace →
          </Link>
        </Card>
      </div>
    </AppShell>
  );
}

export default function CompanyToolsPage() {
  return (
    <Suspense fallback={<div className="p-6 text-sm font-bold">Loading tools...</div>}>
      <CompanyToolsContent />
    </Suspense>
  );
}
