"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Activity,
  ArrowLeft,
  CheckCircle2,
  Database,
  FileText,
  Figma,
  Kanban,
  Layers,
  Send,
} from "lucide-react";
import { AppShell } from "../../components/jellykit/AppShell";
import { Card, Label, Mark } from "../../components/jellykit/ui";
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

export default function CompanyToolsPage() {
  const [ws, setWs] = useState<DailyWorkspacePayload | null>(null);
  const [activeTool, setActiveTool] = useState<ToolTab>("jira");

  // Jira state
  const [jiraCol, setJiraCol] = useState<"todo" | "in_progress" | "in_review" | "done">("in_progress");

  // Figma state
  const [figmaViewport, setFigmaViewport] = useState<"mobile" | "desktop">("mobile");
  const [selectedLayer, setSelectedLayer] = useState<"card" | "badge" | "cta">("card");

  // Contentful state
  const [cmsHeadline, setCmsHeadline] = useState("");
  const [cmsLocale, setCmsLocale] = useState("en-IN");
  const [cmsStatus, setCmsStatus] = useState<"Draft" | "Published">("Draft");

  // Postman state
  const [httpMethod, setHttpMethod] = useState<"GET" | "POST" | "PUT">("GET");
  const [apiEndpoint, setApiEndpoint] = useState("");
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
        setActiveTool(allowed[0]);
        setCmsHeadline(`${data.projectTrack.name} · Sprint ${data.progress.sprintNumber} Launch Banner`);
        setApiEndpoint(`https://api.sprintforge.local/v1/${data.projectTrack.id}/items?sprint=${data.progress.sprintNumber}`);
      });
  }, []);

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

  function handleRunApi() {
    const isError = apiEndpoint.includes("invalid") || apiEndpoint.includes("error");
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

  const toolMeta: Record<ToolTab, { label: string; icon: React.ElementType }> = {
    jira: { label: "Jira", icon: Kanban },
    figma: { label: "Figma", icon: Figma },
    contentful: { label: "Contentful", icon: FileText },
    postman: { label: "Postman", icon: Database },
    sentry: { label: "Sentry", icon: Activity },
  };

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
                onClick={() => setActiveTool(t)}
                className={`btn press text-xs ${active ? "btn-primary" : ""}`}
              >
                <Icon className="h-3.5 w-3.5" />
                {toolMeta[t].label}
              </button>
            );
          })}
        </div>

        {/* 1. REAL JIRA UI (Atlassian Blue #0052CC + #F4F5F7 Board) */}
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

            <div className="p-4 grid grid-cols-1 md:grid-cols-4 gap-3">
              {(["todo", "in_progress", "in_review", "done"] as const).map((col) => (
                <div
                  key={col}
                  className="rounded bg-[#EBECF0] p-2.5 space-y-2.5 min-h-[210px]"
                >
                  <div className="flex items-center justify-between text-[11px] font-bold uppercase text-[#5E6C84] px-1">
                    <span>{col.replace("_", " ")}</span>
                    <span>{jiraCol === col ? 1 : 0}</span>
                  </div>
                  {jiraCol === col && (
                    <div className="rounded bg-white p-3 shadow-sm border border-[#DFE1E6] space-y-2.5">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="font-bold text-[#0052CC]">{ticketKey}</span>
                        <span className="rounded-full bg-[#DFE1E6] px-2 py-0.5 font-bold text-[#172B4D]">
                          5 pts
                        </span>
                      </div>
                      <p className="text-xs font-semibold leading-snug text-[#172B4D]">
                        {activeTask?.title ?? "Implement sprint deliverable"}
                      </p>
                      <p className="text-[11px] text-[#5E6C84]">
                        Assignee: {ws?.user.name ?? "Student"} ({ws?.roleDef.shortLabel})
                      </p>
                      <div className="flex flex-wrap gap-1 pt-1">
                        {col !== "in_progress" && (
                          <button
                            type="button"
                            onClick={() => setJiraCol("in_progress")}
                            className="rounded bg-[#DEEBFF] text-[#0052CC] px-2 py-1 text-[10px] font-bold hover:bg-[#B3D4FF]"
                          >
                            In Progress
                          </button>
                        )}
                        {col !== "in_review" && (
                          <button
                            type="button"
                            onClick={() => setJiraCol("in_review")}
                            className="rounded bg-[#EAE6FF] text-[#403294] px-2 py-1 text-[10px] font-bold"
                          >
                            In Review
                          </button>
                        )}
                        {col !== "done" && (
                          <button
                            type="button"
                            onClick={() => setJiraCol("done")}
                            className="rounded bg-[#E3FCEF] text-[#006644] px-2 py-1 text-[10px] font-bold"
                          >
                            Done
                          </button>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* 2. REAL FIGMA UI (Dark #2C2C2C Canvas + Layers + Inspect Panel) */}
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
              {/* Layers */}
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

              {/* Infinite Canvas */}
              <div
                className="md:col-span-6 p-6 flex items-center justify-center"
                style={{
                  backgroundImage:
                    "radial-gradient(#444 1px, transparent 1px)",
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

              {/* Inspect Panel */}
              <div className="md:col-span-3 bg-[#252525] border-l border-[#3D3D3D] p-3 space-y-2 text-[11px] font-mono">
                <div className="text-[10px] uppercase tracking-wider text-[#888] font-bold font-sans">
                  Inspect · CSS
                </div>
                <div className="rounded bg-[#1E1E1E] p-2.5 space-y-1 text-[#9CDCFE]">
                  {selectedLayer === "card" && (
                    <>
                      <p>width: {figmaViewport === "mobile" ? "360px" : "1280px"};</p>
                      <p>padding: 16px;</p>
                      <p>border-radius: 6px;</p>
                    </>
                  )}
                  {selectedLayer === "badge" && (
                    <>
                      <p>background: #FFEBE6;</p>
                      <p>color: #BF2600;</p>
                      <p>font-weight: 700;</p>
                    </>
                  )}
                  {selectedLayer === "cta" && (
                    <>
                      <p>disabled: true;</p>
                      <p>cursor: not-allowed;</p>
                      <p>contrast: 4.6:1 (AA)</p>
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
                    Entry Title ({cmsLocale})
                  </label>
                  <input
                    className="w-full rounded border border-[#CFD9E0] px-3 py-2 text-sm"
                    value={cmsHeadline}
                    onChange={(e) => setCmsHeadline(e.target.value)}
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-bold text-[#536171]">
                    Content Type
                  </label>
                  <div className="rounded bg-[#F7F9FA] border border-[#CFD9E0] px-3 py-2 text-xs font-mono">
                    sprintBanner · Project {ws?.progress.projectNumber ?? 1}
                  </div>
                </div>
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
                  onClick={() =>
                    setCmsStatus((s) => (s === "Draft" ? "Published" : "Draft"))
                  }
                  className="w-full rounded bg-[#00853E] hover:bg-[#006F33] text-white py-2 text-xs font-bold"
                >
                  {cmsStatus === "Draft" ? "Publish Changes" : "Unpublish Entry"}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* 4. REAL POSTMAN UI (Dark #1E1E1E + Orange #FF6C37 Send) */}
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
                  onClick={handleRunApi}
                  className="rounded bg-[#FF6C37] hover:bg-[#E55A28] text-white px-5 py-2 text-xs font-bold inline-flex items-center justify-center gap-1.5"
                >
                  <Send className="h-3.5 w-3.5" />
                  Send
                </button>
              </div>

              {apiResponse && (
                <div className="space-y-2">
                  <div className="flex items-center gap-3 text-xs font-mono">
                    <span
                      className={`font-bold ${
                        apiResponse.status === 200 ? "text-[#4EC9B0]" : "text-[#F48771]"
                      }`}
                    >
                      Status: {apiResponse.status}
                    </span>
                    <span className="text-[#888]">Time: {apiResponse.time}</span>
                  </div>
                  <pre className="rounded bg-[#141414] border border-[#333] p-3 text-xs font-mono text-[#9CDCFE] overflow-x-auto">
                    {apiResponse.body}
                  </pre>
                </div>
              )}
            </div>
          </div>
        )}

        {/* 5. REAL SENTRY UI (Dark Plum #1F1926 + Stack Trace) */}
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
              <pre className="rounded bg-[#141019] border border-[#3B2E4A] p-3 text-xs font-mono text-[#F7A8B8] overflow-x-auto">
                {ws?.liveEvent?.artifactSnippet ??
                  "at handler (src/app/api/checkout/route.ts:28)"}
              </pre>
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
