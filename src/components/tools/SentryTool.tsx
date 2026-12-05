"use client";

import React, { useState } from "react";
import { Activity, CheckCircle2 } from "lucide-react";
import type { StudentToolWorkspace } from "../../domain/types";

export interface SentryToolProps {
  projectId: string;
  sentryResolved: boolean;
  setSentryResolved: (v: boolean) => void;
  sentryTab: "trace" | "breadcrumbs" | "context";
  setSentryTab: (t: "trace" | "breadcrumbs" | "context") => void;
  persistToolPatch: (patch: Partial<Omit<StudentToolWorkspace, "userId" | "updatedAt">>) => void;
}

export function SentryTool({
  projectId,
  sentryResolved,
  setSentryResolved,
  sentryTab,
  setSentryTab,
  persistToolPatch,
}: SentryToolProps) {
  const [selectedIssue, setSelectedIssue] = useState(0);
  const [assignedTo, setAssignedTo] = useState("You (On-Call)");

  const issues = [
    {
      id: "SENTRY-408",
      level: "FATAL",
      title: "TypeError: Cannot read properties of null (reading 'pricePaise')",
      where: `checkout.ts:28 in calculateCartTotal`,
      events: "142 events · 38 users",
      frameLine: "28 | const total = items.reduce((sum, item) => sum + item.pricePaise * item.qty, 0);",
    },
    {
      id: "SENTRY-391",
      level: "WARNING",
      title: "RateLimitWarning: Shared Campus NAT burst approached threshold",
      where: `middleware.ts:71 in checkRateLimit`,
      events: "18 events · 1 IP",
      frameLine: "71 | checkRateLimit(`api:${ip}`, CAMPUS_NAT_API_IP_LIMIT, 60_000);",
    },
  ];
  const active = issues[selectedIssue] ?? issues[0];

  return (
    <div
      className="rounded-lg overflow-hidden border border-[#362D59] bg-[#1F1A2E] text-white text-xs shadow-md"
      style={{ colorScheme: "dark" }}
    >
      <div className="bg-[#2B2240] border-b border-[#3F335B] px-4 py-2.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Activity className="h-4 w-4 text-[#F26D5B]" />
          <span className="font-bold text-sm">Sentry Issue Monitor</span>
          <span className="rounded bg-[#3F335B] px-2 py-0.5 text-[10px] font-mono">
            {projectId}-production · release v2.4.1
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={assignedTo}
            onChange={(e) => setAssignedTo(e.target.value)}
            className="rounded bg-[#1F1A2E] border border-[#4C3F6B] px-2 py-1 text-[11px] font-semibold"
          >
            <option>You (On-Call)</option>
            <option>Backend Lead</option>
            <option>Prod Ops</option>
          </select>
          <button
            type="button"
            onClick={() => {
              const next = !sentryResolved;
              setSentryResolved(next);
              persistToolPatch({ sentryResolved: next });
            }}
            className={`inline-flex items-center gap-1 rounded px-3 py-1 font-bold ${
              sentryResolved ? "bg-[#22C55E] text-[#111]" : "bg-[#6C5FC7] text-white"
            }`}
          >
            <CheckCircle2 className="h-3.5 w-3.5" />
            {sentryResolved ? "Resolved ✓ (Reopen)" : "Resolve Issue"}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12">
        {/* Issue Queue */}
        <div className="lg:col-span-4 border-r border-[#3F335B] bg-[#181424] p-3 space-y-2">
          <p className="text-[10px] font-bold uppercase text-[#A59BC4]">
            Active Exception Stream
          </p>
          {issues.map((iss, idx) => (
            <button
              key={iss.id}
              type="button"
              onClick={() => setSelectedIssue(idx)}
              className={`w-full text-left rounded border p-2.5 space-y-1 ${
                selectedIssue === idx
                  ? "border-[#F26D5B] bg-[#2B2240]"
                  : "border-[#362D59] bg-[#1F1A2E] opacity-85"
              }`}
            >
              <div className="flex justify-between items-center text-[10px] font-bold">
                <span className="text-[#F26D5B]">{iss.id}</span>
                <span>{sentryResolved && idx === 0 ? "RESOLVED" : iss.level}</span>
              </div>
              <p className="font-bold leading-snug">{iss.title}</p>
              <p className="text-[10px] text-[#A59BC4]">{iss.events}</p>
            </button>
          ))}
        </div>

        {/* Stack Trace / Breadcrumbs / Context */}
        <div className="lg:col-span-8 p-4 space-y-3">
          <div className="space-y-1">
            <h3 className="font-bold text-sm text-[#FFA69E]">{active.title}</h3>
            <p className="text-[11px] font-mono text-[#A59BC4]">
              {active.where} · Assigned: {assignedTo}
            </p>
          </div>

          <div className="flex gap-4 border-b border-[#3F335B] text-[11px] font-bold">
            {(["trace", "breadcrumbs", "context"] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setSentryTab(t)}
                className={`pb-2 border-b-2 capitalize ${
                  sentryTab === t
                    ? "border-[#F26D5B] text-white"
                    : "border-transparent text-[#A59BC4]"
                }`}
              >
                {t}
              </button>
            ))}
          </div>

          {sentryTab === "trace" && (
            <div className="rounded border border-[#3F335B] bg-[#14111E] overflow-hidden font-mono text-[11px]">
              <div className="bg-[#2B2240] px-3 py-1.5 text-[#D2C9F0] font-bold">
                In-App Frame: {active.where}
              </div>
              <pre className="p-3 text-[#FFA69E] overflow-x-auto">{active.frameLine}</pre>
            </div>
          )}

          {sentryTab === "breadcrumbs" && (
            <div className="space-y-1.5 font-mono text-[11px]">
              {[
                "12:04:10 navigation  /workspace -> /checkout",
                "12:04:12 ui.click    button#apply-coupon (code: 'EXPIRED')",
                "12:04:13 fetch.post  /api/checkout -> returned partial null item",
                "12:04:13 exception   Unhandled null dereference caught by Sentry SDK",
              ].map((b) => (
                <div
                  key={b}
                  className="rounded border border-[#3F335B] bg-[#14111E] px-2.5 py-1.5 text-[#D2C9F0]"
                >
                  {b}
                </div>
              ))}
            </div>
          )}

          {sentryTab === "context" && (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 font-mono text-[11px]">
              {[
                ["browser", "Chrome 131 (Android/Win)"],
                ["network", "College Lab Wi-Fi (Slow 3G)"],
                ["release", `${projectId}@2.4.1`],
                ["runtime", "Next.js Edge + WASM"],
                ["handled", "false (Unhandled)"],
                ["environment", "production"],
              ].map(([k, v]) => (
                <div key={k} className="rounded border border-[#3F335B] bg-[#14111E] p-2">
                  <span className="text-[9px] text-[#A59BC4] uppercase block">{k}</span>
                  {v}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
