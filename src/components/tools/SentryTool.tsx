"use client";

import React, { useMemo, useState } from "react";
import { Activity, Check, CheckCircle2, Copy, GitCommit, Layers } from "lucide-react";
import type { StudentToolWorkspace } from "../../domain/types";

export interface SentryToolProps {
  projectId: string;
  sentryResolved: boolean;
  setSentryResolved: (v: boolean) => void;
  sentryTab: "trace" | "breadcrumbs" | "context";
  setSentryTab: (t: "trace" | "breadcrumbs" | "context") => void;
  persistToolPatch: (patch: Partial<Omit<StudentToolWorkspace, "userId" | "updatedAt">>) => void;
}

export interface ResolvedIncidentPostmortem {
  id: string;
  severity: "P0" | "P1" | "P2";
  title: string;
  endpoint: string;
  fixPrTag: string;
  resolvedAt: string;
  rootCause: string;
  resolutionNotes: string;
}

export const RESOLVED_INCIDENT_POSTMORTEMS: ResolvedIncidentPostmortem[] = [
  {
    id: "INC-098",
    severity: "P0",
    title: "Checkout 500 on null cart item when 100% promo applied",
    endpoint: "POST /api/checkout",
    fixPrTag: "PR #107 · fix/mobile-error-slot",
    resolvedAt: "2 days ago",
    rootCause: "calculateCartTotal() dereferenced item.pricePaise without filtering null promo entries.",
    resolutionNotes: "Added null-safe reducer guard and 400 validation schema; regression test added in CI.",
  },
  {
    id: "INC-097",
    severity: "P1",
    title: "Cross-user order receipt exposure via predictable order ID",
    endpoint: "GET /api/orders/:id",
    fixPrTag: "PR #105 · fix/orders-idor",
    resolvedAt: "5 days ago",
    rootCause: "Order lookup queried by id alone without verifying session.userId ownership.",
    resolutionNotes: "Enforced WHERE id = $1 AND user_id = $2 plus 403 Forbidden audit logging.",
  },
  {
    id: "INC-096",
    severity: "P0",
    title: "Duplicate UPI order charges on flaky 3G double-tap",
    endpoint: "POST /api/checkout",
    fixPrTag: "PR #104 · feat/idempotent-checkout",
    resolvedAt: "1 week ago",
    rootCause: "Retry requests lacked X-Idempotency-Key deduplication and button remained enabled in-flight.",
    resolutionNotes: "Implemented 60s idempotency cache + disabled Pay CTA while request is pending.",
  },
  {
    id: "INC-095",
    severity: "P1",
    title: "Campus lab Wi-Fi users throttled by shared NAT IP bucket",
    endpoint: "POST /api/daily",
    fixPrTag: "PR #106 · perf/campus-nat-limits",
    resolvedAt: "2 weeks ago",
    rootCause: "Strict per-IP limit (30 req/min) triggered false 429s when 40 students shared one router.",
    resolutionNotes: "Split authenticated per-user rate bucket from anonymous NAT IP burst window.",
  },
  {
    id: "INC-094",
    severity: "P1",
    title: "Zero & negative cart qty accepted causing negative totalPaise",
    endpoint: "POST /api/cart",
    fixPrTag: "PR #103 · fix/cart-qty-guard",
    resolvedAt: "3 weeks ago",
    rootCause: "Payload parsed Number(qty) without integer or > 0 boundary checks.",
    resolutionNotes: "Enforced Number.isInteger(qty) && qty > 0 guard returning 400 Bad Request.",
  },
  {
    id: "INC-093",
    severity: "P2",
    title: "Order history latency spike (>41ms) from full Seq Scan",
    endpoint: "GET /api/orders",
    fixPrTag: "PR #104 · feat/idempotent-checkout",
    resolvedAt: "4 weeks ago",
    rootCause: "Missing composite index on orders(user_id, created_at DESC).",
    resolutionNotes: "Ran CREATE INDEX CONCURRENTLY; P95 query latency dropped from 41ms to 1.4ms.",
  },
  {
    id: "INC-092",
    severity: "P1",
    title: "Floating-point rounding mismatch (₹0.01 drift) on coupon split",
    endpoint: "POST /api/checkout",
    fixPrTag: "PR #102 · feat/paise-schema",
    resolvedAt: "5 weeks ago",
    rootCause: "Rupee floats (e.g. 499.90 * 0.2) caused IEEE-754 precision mismatches at settlement.",
    resolutionNotes: "Migrated catalog & ledger math strictly to integer paise with CHECK > 0.",
  },
  {
    id: "INC-091",
    severity: "P0",
    title: "Expired 6-digit OTP codes accepted during concurrent verification",
    endpoint: "POST /api/auth/verify",
    fixPrTag: "PR #101 · feat/otp-lockout",
    resolvedAt: "7 weeks ago",
    rootCause: "Verification check compared OTP hash without enforcing expiresAt > NOW() and attempt lock.",
    resolutionNotes: "Added atomic expiry check, single-use invalidation, and 5-attempt lockout.",
  },
];

export function SentryTool({
  projectId,
  sentryResolved,
  setSentryResolved,
  sentryTab,
  setSentryTab,
  persistToolPatch,
}: SentryToolProps) {
  const [selectedIssue, setSelectedIssue] = useState(0);
  const [selectedPostmortemId, setSelectedPostmortemId] = useState<string | null>(null);
  const [assignedTo, setAssignedTo] = useState("You (On-Call)");
  const [severityFilter, setSeverityFilter] = useState<"ALL" | "FATAL" | "WARNING">("ALL");
  const [envFilter, setEnvFilter] = useState<"production" | "staging">("production");
  const [ignoredIds, setIgnoredIds] = useState<string[]>([]);
  const [extraView, setExtraView] = useState<"none" | "spans" | "test">("none");
  const [fullStack, setFullStack] = useState(false);
  const [occurrenceIdx, setOccurrenceIdx] = useState(0);
  const [triageNotes, setTriageNotes] = useState<string[]>([
    "On-Call: Null cart item slipped past promo coupon parser when discount is 100%.",
  ]);
  const [noteInput, setNoteInput] = useState("");
  const [copiedTest, setCopiedTest] = useState(false);

  const issues = [
    {
      id: "BUG-408",
      level: "FATAL" as const,
      title: "TypeError: Cannot read properties of null (reading 'pricePaise')",
      where: `checkout.ts:28 in calculateCartTotal`,
      events: "142 events · 38 users",
      suspectCommit: "8a91c2f · feat(cart): apply partial coupon refund",
      bars: [12, 18, 25, 42, 64, 95, 142],
      occurrences: [
        { id: "#142 (Latest)", user: "u_8812", device: "Chrome 131 · Android 14", time: "2m ago" },
        { id: "#141", user: "u_4429", device: "Safari · iOS 18", time: "9m ago" },
        { id: "#140", user: "u_1093", device: "Chrome 131 · Windows", time: "17m ago" },
      ],
      frames: [
        { file: "checkout.ts:28", fn: "calculateCartTotal", inApp: true, line: "28 | const total = items.reduce((sum, item) => sum + item.pricePaise * item.qty, 0);", locals: '{ itemsCount: 2, item0: { pricePaise: 49900 }, item1: null }' },
        { file: "cart-service.ts:94", fn: "prepareCheckoutSummary", inApp: true, line: "94 | return calculateCartTotal(parsedItems);", locals: '{ coupon: "SAVE20", userId: "u_8812" }' },
        { file: "route.ts:41", fn: "POST /api/checkout", inApp: true, line: "41 | const summary = await prepareCheckoutSummary(req.body);", locals: '{ method: "POST", status: 500 }' },
        { file: "next/server/app-route.js:312", fn: "AppRouteRouteModule.handle", inApp: false, line: "312 | await handler(request, context);", locals: '{ runtime: "nodejs20" }' },
      ],
      spans: [
        { op: "http.server", desc: "POST /api/checkout", ms: 82, color: "#6C5FC7" },
        { op: "db.query", desc: "SELECT * FROM coupons WHERE code = $1", ms: 14, color: "#3FB950" },
        { op: "function", desc: "calculateCartTotal() [THREW]", ms: 66, color: "#F26D5B" },
      ],
      regressionStub: `it("handles null or empty cart items safely", () => {\n  const res = calculateCartTotal([{ pricePaise: 49900, qty: 1 }, null as never]);\n  expect(res.ok).toBe(false);\n});`,
    },
    {
      id: "BUG-391",
      level: "WARNING" as const,
      title: "RateLimitWarning: Shared Campus NAT burst approached threshold",
      where: `middleware.ts:71 in checkRateLimit`,
      events: "18 events · 1 IP",
      suspectCommit: "4d7e10b · security: campus NAT rate limit config",
      bars: [2, 4, 3, 7, 11, 14, 18],
      occurrences: [
        { id: "#18 (Latest)", user: "campus_subnet_203", device: "Lab Wi-Fi NAT", time: "5m ago" },
        { id: "#17", user: "campus_subnet_203", device: "Lab Wi-Fi NAT", time: "22m ago" },
      ],
      frames: [
        { file: "middleware.ts:71", fn: "checkRateLimit", inApp: true, line: "71 | checkRateLimit(`api:${ip}`, CAMPUS_NAT_API_IP_LIMIT, 60_000);", locals: '{ ip: "203.0.113.10", hitsInWindow: 118 }' },
        { file: "edge-router.ts:19", fn: "middleware", inApp: true, line: "19 | if (!allowed) warnCampusBurst(ip);", locals: '{ path: "/api/daily" }' },
        { file: "next/server/web/adapter.js:118", fn: "runMiddleware", inApp: false, line: "118 | return await fn(event);", locals: '{ edge: true }' },
      ],
      spans: [
        { op: "middleware", desc: "IP Bucket Check", ms: 6, color: "#F59E0B" },
        { op: "redis.incr", desc: "INCR ratelimit:api:203.0.113.10", ms: 4, color: "#3FB950" },
      ],
      regressionStub: `it("allows campus NAT burst within threshold without 500 error", () => {\n  expect(checkRateLimit("api:203.0.113.10", 120, 60_000)).toBe(true);\n});`,
    },
  ];

  const visibleIssues = useMemo(
    () =>
      severityFilter === "ALL"
        ? issues
        : issues.filter((i) => i.level === severityFilter),
    [severityFilter]
  );
  const active = issues[selectedIssue] ?? visibleIssues[0] ?? issues[0];
  const activePostmortem = selectedPostmortemId
    ? RESOLVED_INCIDENT_POSTMORTEMS.find((inc) => inc.id === selectedPostmortemId) ?? null
    : null;
  const visibleFrames = fullStack ? active.frames : active.frames.filter((f) => f.inApp);
  const currentOcc = active.occurrences[occurrenceIdx] ?? active.occurrences[0];

  return (
    <div
      className="flex-1 min-h-0 flex flex-col rounded-lg overflow-hidden border border-[#362D59] bg-[#1F1A2E] text-white text-xs shadow-md"
      style={{ colorScheme: "dark" }}
    >
      {/* Top Toolbar */}
      <div className="bg-[#2B2240] border-b border-[#3F335B] px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 shrink-0">
        <div className="flex flex-wrap items-center gap-2">
          <Activity className="h-4 w-4 text-[#F26D5B]" />
          <span className="font-bold text-sm">Bug Monitor</span>
          <select
            aria-label="Filter environment"
            value={envFilter}
            onChange={(e) => setEnvFilter(e.target.value as "production" | "staging")}
            className="rounded bg-[#1F1A2E] border border-[#4C3F6B] px-2 py-0.5 text-[10px] font-mono"
          >
            <option value="production">{projectId}-production · v2.4.1</option>
            <option value="staging">{projectId}-staging · v2.5.0-rc</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={severityFilter}
            onChange={(e) => setSeverityFilter(e.target.value as "ALL" | "FATAL" | "WARNING")}
            aria-label="Filter alert severity"
            className="rounded bg-[#1F1A2E] border border-[#4C3F6B] px-2.5 py-1 text-[11px] font-semibold"
          >
            <option value="ALL">All Levels</option>
            <option value="FATAL">FATAL Only</option>
            <option value="WARNING">WARNING Only</option>
          </select>
          <select
            value={assignedTo}
            onChange={(e) => setAssignedTo(e.target.value)}
            className="rounded bg-[#1F1A2E] border border-[#4C3F6B] px-2.5 py-1 text-[11px] font-semibold"
          >
            <option>You (On-Call)</option>
            <option>Backend Lead</option>
            <option>Prod Ops</option>
          </select>
          <button
            type="button"
            onClick={() =>
              setIgnoredIds((prev) =>
                prev.includes(active.id)
                  ? prev.filter((x) => x !== active.id)
                  : [...prev, active.id]
              )
            }
            className={`rounded px-2.5 py-1 text-[11px] font-bold cursor-pointer ${
              ignoredIds.includes(active.id) ? "bg-[#F59E0B] text-[#111]" : "bg-[#3F335B] text-[#D2C9F0]"
            }`}
          >
            {ignoredIds.includes(active.id) ? "Ignored" : "Ignore"}
          </button>
          <button
            type="button"
            onClick={() => {
              const next = !sentryResolved;
              setSentryResolved(next);
              persistToolPatch({ sentryResolved: next });
            }}
            className={`inline-flex items-center gap-1 rounded px-3 py-1 font-bold cursor-pointer ${
              sentryResolved ? "bg-[#22C55E] text-[#111]" : "bg-[#6C5FC7] text-white"
            }`}
          >
            <CheckCircle2 className="h-3.5 w-3.5" />
            {sentryResolved ? "Resolved ✓" : "Mark Resolved"}
          </button>
        </div>
      </div>

      <div className="flex flex-col lg:grid lg:grid-cols-12 lg:flex-1 lg:min-h-0">
        {/* Left Issues Queue + Frequency Sparkline */}
        <div className="lg:col-span-4 max-h-64 lg:max-h-none border-b lg:border-b-0 lg:border-r border-[#3F335B] bg-[#191526] p-3 space-y-2 overflow-y-auto shrink-0 lg:shrink">
          <p className="text-[10px] font-bold uppercase text-[#A59BC4]">
            Active Issues ({visibleIssues.length})
          </p>
          {visibleIssues.map((iss) => {
            const origIdx = issues.findIndex((x) => x.id === iss.id);
            const isSelected = !activePostmortem && active.id === iss.id;
            const maxBar = Math.max(...iss.bars);
            return (
              <button
                key={iss.id}
                type="button"
                onClick={() => {
                  setSelectedPostmortemId(null);
                  setSelectedIssue(origIdx);
                  setOccurrenceIdx(0);
                }}
                className={`w-full text-left rounded p-2.5 border transition-colors cursor-pointer space-y-1.5 ${
                  isSelected
                    ? "border-[#F26D5B] bg-[#2B2240]"
                    : "border-[#362D59] bg-[#1F1A2E] hover:border-[#6C5FC7]"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`rounded px-1.5 py-0.5 font-mono text-[9px] font-bold ${
                      iss.level === "FATAL" ? "bg-[#F26D5B] text-[#111]" : "bg-[#F59E0B] text-[#111]"
                    }`}
                  >
                    {iss.level}
                  </span>
                  <span className="font-mono text-[10px] text-[#A59BC4]">{iss.id}</span>
                </div>
                <p className="font-bold text-xs leading-snug">{iss.title}</p>
                <div className="flex items-end gap-1 h-5 pt-1" aria-hidden="true">
                  {iss.bars.map((v, bIdx) => (
                    <span
                      key={bIdx}
                      className="flex-1 rounded-t bg-[#6C5FC7]"
                      style={{ height: `${Math.max(20, Math.round((v / maxBar) * 100))}%` }}
                    />
                  ))}
                </div>
                <p className="text-[10px] text-[#A59BC4]">
                  {iss.events} · {assignedTo}
                </p>
              </button>
            );
          })}

          <div className="pt-2 border-t border-[#3F335B] space-y-1.5">
            <p className="text-[10px] font-bold uppercase text-[#A59BC4]">
              Resolved Postmortems ({RESOLVED_INCIDENT_POSTMORTEMS.length})
            </p>
            {RESOLVED_INCIDENT_POSTMORTEMS.map((inc) => {
              const selected = activePostmortem?.id === inc.id;
              return (
                <button
                  key={inc.id}
                  type="button"
                  onClick={() => setSelectedPostmortemId(inc.id)}
                  className={`w-full text-left rounded p-2 border transition-colors cursor-pointer space-y-1 ${
                    selected
                      ? "border-[#22C55E] bg-[#22C55E]/15"
                      : "border-[#362D59] bg-[#1F1A2E] hover:border-[#22C55E]"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-[10px]">
                    <span className="rounded bg-[#22C55E]/20 text-[#86EFAC] px-1.5 py-0.5 font-mono font-bold">
                      {inc.id} · RESOLVED
                    </span>
                    <span className="font-mono text-[#A59BC4]">{inc.severity} · {inc.resolvedAt}</span>
                  </div>
                  <p className="font-bold text-[11px] leading-snug text-[#E2E8F0]">{inc.title}</p>
                  <p className="font-mono text-[9.5px] text-[#A59BC4] truncate">
                    {inc.endpoint} · {inc.fixPrTag}
                  </p>
                </button>
              );
            })}
          </div>
        </div>

        {/* Right Issue Trace, Waterfall, Occurrences & Triage */}
        <div className="lg:col-span-8 p-4 flex flex-col gap-3 min-w-0 overflow-y-auto">
          {activePostmortem ? (
            <div className="space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-2 border-b border-[#3F335B] pb-3">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded bg-[#22C55E] text-[#111] px-2 py-0.5 font-mono text-[10px] font-bold">
                      {activePostmortem.id} · RESOLVED POSTMORTEM
                    </span>
                    <span className="rounded bg-[#2B2240] text-[#D2C9F0] px-2 py-0.5 font-mono text-[10px] font-bold">
                      {activePostmortem.severity}
                    </span>
                    <span className="text-[10.5px] text-[#A59BC4]">
                      Closed {activePostmortem.resolvedAt}
                    </span>
                  </div>
                  <h3 className="text-sm font-extrabold text-[#86EFAC]">{activePostmortem.title}</h3>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedPostmortemId(null)}
                  className="rounded border border-[#4C3F6B] bg-[#2B2240] hover:bg-[#3F335B] px-2.5 py-1 text-[10.5px] font-bold cursor-pointer"
                >
                  ← Back to Active Alerts
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 font-mono text-[11px]">
                <div className="rounded border border-[#3F335B] bg-[#14111E] p-3 space-y-1">
                  <span className="text-[9.5px] text-[#A59BC4] uppercase block">Affected Endpoint</span>
                  <span className="text-[#FFA69E] font-bold">{activePostmortem.endpoint}</span>
                </div>
                <div className="rounded border border-[#3F335B] bg-[#14111E] p-3 space-y-1">
                  <span className="text-[9.5px] text-[#A59BC4] uppercase block">Fix PR Tag</span>
                  <span className="text-[#86EFAC] font-bold">{activePostmortem.fixPrTag}</span>
                </div>
              </div>

              <div className="rounded border border-[#3F335B] bg-[#14111E] p-3 space-y-1">
                <p className="text-[10px] font-bold uppercase text-[#A59BC4]">Root Cause Analysis</p>
                <p className="text-xs text-[#E2E8F0] leading-relaxed">{activePostmortem.rootCause}</p>
              </div>

              <div className="rounded border border-[#22C55E]/40 bg-[#14111E] p-3 space-y-1">
                <p className="text-[10px] font-bold uppercase text-[#86EFAC]">Resolution &amp; Prevention Notes</p>
                <p className="text-xs text-[#D2C9F0] leading-relaxed">{activePostmortem.resolutionNotes}</p>
              </div>
            </div>
          ) : (
            <>
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h3 className="text-sm font-extrabold text-[#FFA69E]">{active.title}</h3>
              <p className="text-[11px] font-mono text-[#A59BC4] mt-0.5 flex flex-wrap items-center gap-2">
                <span>{active.where}</span>
                <span className="inline-flex items-center gap-1 rounded bg-[#2B2240] px-1.5 py-0.5 text-[#D2C9F0]">
                  <GitCommit className="h-3 w-3 text-[#22C55E]" /> Suspect: {active.suspectCommit}
                </span>
              </p>
            </div>

            <div className="flex items-center gap-1">
              {active.occurrences.map((occ, idx) => (
                <button
                  key={occ.id}
                  type="button"
                  onClick={() => setOccurrenceIdx(idx)}
                  className={`rounded px-2 py-0.5 text-[10px] font-mono font-bold cursor-pointer ${
                    occurrenceIdx === idx ? "bg-[#F26D5B] text-[#111]" : "bg-[#2B2240] text-[#A59BC4]"
                  }`}
                >
                  {occ.id}
                </button>
              ))}
            </div>
          </div>

          <div className="rounded bg-[#14111E] border border-[#3F335B] px-3 py-1.5 flex flex-wrap items-center gap-3 text-[10.5px] font-mono text-[#D2C9F0]">
            <span>User: {currentOcc.user}</span>
            <span>Device: {currentOcc.device}</span>
            <span>Seen: {currentOcc.time}</span>
            <span>Env: {envFilter}</span>
          </div>

          {/* Inspector Sub-Tabs */}
          <div className="flex flex-wrap gap-4 border-b border-[#3F335B] text-[11px] font-bold">
            {(["trace", "breadcrumbs", "context"] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => {
                  setExtraView("none");
                  setSentryTab(t);
                }}
                className={`pb-2 border-b-2 capitalize cursor-pointer ${
                  extraView === "none" && sentryTab === t
                    ? "border-[#F26D5B] text-white"
                    : "border-transparent text-[#A59BC4]"
                }`}
              >
                {t}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setExtraView("spans")}
              className={`pb-2 border-b-2 flex items-center gap-1 cursor-pointer ${
                extraView === "spans" ? "border-[#3FB950] text-[#3FB950]" : "border-transparent text-[#A59BC4]"
              }`}
            >
              <Layers className="h-3 w-3" /> Trace Spans ({active.spans.length})
            </button>
            <button
              type="button"
              onClick={() => setExtraView("test")}
              className={`pb-2 border-b-2 cursor-pointer ${
                extraView === "test" ? "border-[#22C55E] text-[#22C55E]" : "border-transparent text-[#A59BC4]"
              }`}
            >
              Generate Unit Test
            </button>
          </div>

          {extraView === "test" ? (
            <div className="rounded border border-[#3F335B] bg-[#14111E] overflow-hidden font-mono text-[11px]">
              <div className="bg-[#2B2240] px-3 py-1.5 flex items-center justify-between text-[#D2C9F0] font-bold">
                <span>Suggested Regression Test · {active.id}</span>
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      await navigator.clipboard?.writeText(active.regressionStub);
                      setCopiedTest(true);
                      setTimeout(() => setCopiedTest(false), 1600);
                    } catch {
                      // ignore clipboard restriction
                    }
                  }}
                  className="inline-flex items-center gap-1 rounded bg-[#6C5FC7] px-2 py-0.5 text-[10px] font-sans text-white cursor-pointer"
                >
                  {copiedTest ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                  {copiedTest ? "Copied!" : "Copy Test"}
                </button>
              </div>
              <pre className="p-3 text-[#AFF5B4] overflow-x-hidden whitespace-pre-wrap break-words [overflow-wrap:anywhere]">{active.regressionStub}</pre>
            </div>
          ) : extraView === "spans" ? (
            <div className="space-y-2 rounded border border-[#3F335B] bg-[#14111E] p-3 font-mono text-[11px]">
              <p className="font-sans font-bold text-[#A59BC4] text-[10px] uppercase">
                Request Performance Span Waterfall
              </p>
              {active.spans.map((sp) => (
                <div key={sp.desc} className="space-y-1">
                  <div className="flex justify-between text-[10.5px]">
                    <span>
                      <strong className="text-[#D2C9F0]">{sp.op}</strong> · {sp.desc}
                    </span>
                    <span>{sp.ms} ms</span>
                  </div>
                  <div className="h-2 rounded bg-[#2B2240] overflow-hidden">
                    <div
                      className="h-full rounded"
                      style={{ width: `${Math.min(100, sp.ms)}%`, backgroundColor: sp.color }}
                    />
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <>
              {sentryTab === "trace" && (
                <div className="space-y-2 font-mono text-[11px]">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] text-[#A59BC4] font-sans uppercase font-bold">
                      Call Stack Frames ({visibleFrames.length})
                    </span>
                    <button
                      type="button"
                      onClick={() => setFullStack((f) => !f)}
                      className="rounded bg-[#2B2240] px-2 py-0.5 text-[10px] font-sans font-bold text-[#D2C9F0] cursor-pointer"
                    >
                      {fullStack ? "Show App Only" : "Show Full Framework Stack"}
                    </button>
                  </div>
                  {visibleFrames.map((frame, fIdx) => (
                    <div key={frame.file} className="rounded border border-[#3F335B] bg-[#14111E] overflow-hidden">
                      <div className="bg-[#2B2240] px-3 py-1.5 flex items-center justify-between text-[#D2C9F0] font-bold">
                        <span>
                          {frame.fn} ({frame.file})
                        </span>
                        <span className="text-[9.5px] text-[#A59BC4]">
                          {frame.inApp ? (fIdx === 0 ? "CRASH LINE" : "App") : "Runtime"}
                        </span>
                      </div>
                      <pre className="p-2.5 text-[#FFA69E] overflow-x-hidden whitespace-pre-wrap break-words [overflow-wrap:anywhere]">{frame.line}</pre>
                      <div className="bg-[#191526] border-t border-[#362D59] px-3 py-1 text-[10px] text-[#A7F3D0]">
                        Locals: {frame.locals}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {sentryTab === "breadcrumbs" && (
                <div className="space-y-1.5 font-mono text-[11px]">
                  {[
                    "12:04:10 navigation  /workspace -> /checkout",
                    "12:04:12 ui.click    button#apply-coupon (code: 'EXPIRED')",
                    "12:04:13 fetch.post  /api/checkout -> returned partial null item",
                    "12:04:13 exception   Unhandled null dereference caught by Error Monitor SDK",
                  ].map((b) => (
                    <div key={b} className="rounded border border-[#3F335B] bg-[#14111E] px-2.5 py-1.5 text-[#D2C9F0]">
                      {b}
                    </div>
                  ))}
                </div>
              )}

              {sentryTab === "context" && (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 font-mono text-[11px]">
                  {[
                    ["browser", currentOcc.device],
                    ["network", "College Lab Wi-Fi (Slow 3G)"],
                    ["release", `${projectId}@2.4.1`],
                    ["runtime", "Next.js Edge + WASM"],
                    ["handled", "false (Unhandled)"],
                    ["environment", envFilter],
                  ].map(([k, v]) => (
                    <div key={k} className="rounded border border-[#3F335B] bg-[#14111E] p-2">
                      <span className="text-[9px] text-[#A59BC4] uppercase block">{k}</span>
                      {v}
                    </div>
                  ))}
                </div>
              )}
            </>
          )}

          {/* Triage Notes Footer */}
          <div className="mt-auto pt-2 border-t border-[#3F335B] space-y-1.5">
            <p className="text-[10px] font-bold uppercase text-[#A59BC4]">
              Incident Triage Notes ({triageNotes.length})
            </p>
            <div className="space-y-1 max-h-20 overflow-y-auto">
              {triageNotes.map((n, idx) => (
                <p key={idx} className="text-[11px] rounded bg-[#14111E] px-2.5 py-1 text-[#D2C9F0]">
                  {n}
                </p>
              ))}
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!noteInput.trim()) return;
                setTriageNotes((prev) => [...prev, `You: ${noteInput.trim()}`]);
                setNoteInput("");
              }}
              className="flex gap-1.5"
            >
              <input
                value={noteInput}
                onChange={(e) => setNoteInput(e.target.value)}
                placeholder="Add on-call investigation note..."
                className="flex-1 rounded border border-[#4C3F6B] bg-[#14111E] px-2.5 py-1 text-xs"
              />
              <button type="submit" className="rounded bg-[#6C5FC7] px-3 py-1 font-bold text-white cursor-pointer">
                Save Note
              </button>
            </form>
          </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
