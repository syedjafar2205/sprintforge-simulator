"use client";

import React, { useEffect, useId, useRef, useState } from "react";
import {
  Check,
  CheckCircle2,
  Copy,
  RotateCcw,
  Sparkles,
  X,
} from "lucide-react";
import { Button, Label, Mark } from "../roleloop/ui";
import { useDialogFocusTrap } from "../roleloop/useDialogFocusTrap";
import type { DailySubItem, RoleId } from "../../domain/types";

export interface SuperHintModalProps {
  open: boolean;
  onClose: () => void;
  roleId: RoleId;
  roleName: string;
  projectName: string;
  taskTitle: string;
  calendarDay?: number;
  sprintNumber?: number;
  activeSubItem: DailySubItem | null;
  expectedResultExample?: string;
}

type HintAnimFamily =
  | "db"
  | "api"
  | "ui"
  | "security"
  | "qa"
  | "ops"
  | "planning";

export function getAnimFamily(roleId: RoleId): HintAnimFamily {
  if (roleId === "data_eng") return "db";
  if (roleId === "backend" || roleId === "designer") return "api";
  if (roleId === "frontend" || roleId === "ui_ux") return "ui";
  if (roleId === "security") return "security";
  if (roleId === "manual_qa" || roleId === "auto_qa" || roleId === "test_lead")
    return "qa";
  if (roleId === "devops" || roleId === "prod_ops") return "ops";
  return "planning";
}

function getExpectedSummary(
  family: HintAnimFamily,
  projectName: string,
  taskTitle: string
): { headline: string; points: string[] } {
  switch (family) {
    case "db":
      return {
        headline: `If you complete "${taskTitle}" for ${projectName} right, your database runs fast and stays clean:`,
        points: [
          "Every row uses strict column rules (IDs, NOT NULL, safe numbers >= 0) so bad data cannot enter.",
          "Indexes make filtering instant (Index Scan ~1.6ms instead of scanning every row slowly).",
          "Only needed rows travel back cleanly to the API and app screen.",
        ],
      };
    case "api":
      return {
        headline: `If you complete "${taskTitle}" for ${projectName} right, your server safely checks every request:`,
        points: [
          "Valid requests return HTTP 200 / 201 with clear JSON data.",
          "Missing fields, zero, or negative inputs are stopped early with HTTP 400 (never a 500 server crash!).",
          "Double-clicks or conflicting requests are handled safely without duplicate records.",
        ],
      };
    case "ui":
      return {
        headline: `If you complete "${taskTitle}" for ${projectName} right, the app feels smooth on phone & laptop:`,
        points: [
          "Submit button locks ('Saving...') while waiting so double-clicks cannot double-order.",
          "Errors show a clear red message that anyone can understand—never a blank white screen.",
          "Everything fits cleanly on a 360px phone screen with zero horizontal cutoff.",
        ],
      };
    case "security":
      return {
        headline: `If you complete "${taskTitle}" for ${projectName} right, attackers are blocked cleanly:`,
        points: [
          "User identity always comes from the signed session cookie—URL tampering (?userId=other) returns 403 Forbidden.",
          "SQL parameters and HTML text are safely escaped so scripts cannot run.",
          "Passwords, tokens, and internal logs stay private and hidden from API responses.",
        ],
      };
    case "qa":
      return {
        headline: `If you complete "${taskTitle}" for ${projectName} right, bugs get caught BEFORE users hit them:`,
        points: [
          "Happy path passes cleanly (valid input -> expected success screen/status).",
          "Boundary mistakes (blank box, 0, -1, fast double-tap) return clean error alerts without crashing.",
          "Desktop & 375px mobile checks pass reliably every time tests run.",
        ],
      };
    case "ops":
      return {
        headline: `If you complete "${taskTitle}" for ${projectName} right, deployments stay stable with zero downtime:`,
        points: [
          "Build, unit tests, and /api/health checks must turn green before live traffic switches over.",
          "Secret keys are checked safely on startup without exposing keys in code.",
          "If a 5xx error spike hits production, the error trace points to the exact line for a quick fix or safe rollback.",
        ],
      };
    default:
      return {
        headline: `If you complete "${taskTitle}" for ${projectName} right, your whole IT team stays aligned:`,
        points: [
          "Every rule is written in simple yes/no English so Developers and Testers never have to guess.",
          "Both normal flow AND mistake scenarios (blank input, out-of-stock, offline) are covered cleanly.",
          "Blockers are spotted early so UI, Backend, and QA ship smoothly on time.",
        ],
      };
  }
}

interface DailyFlowVisualSpec {
  scenarioTag: string;
  layoutMode: "gate-split" | "four-stage" | "speed-compare";
  step1Title: string;
  step1Code: string;
  step1Sub: string;
  step2Title: string;
  step2Top: string;
  step2Bottom: string;
  step3Title: string;
  step3Code: string;
  step3Sub: string;
  fourSteps?: Array<{ t: string; s: string; c: string }>;
}

function buildDailyFlowSpec({
  family,
  projectName,
  taskTitle = "",
  calendarDay = 1,
  sprintNumber = 1,
}: {
  family: HintAnimFamily;
  projectName: string;
  taskTitle?: string;
  calendarDay?: number;
  sprintNumber?: number;
}): DailyFlowVisualSpec {
  const actionPart = (taskTitle.split("·")[0] || taskTitle).toLowerCase();
  const lower = `${actionPart} ${projectName.toLowerCase()}`;
  const shortTag = `S${sprintNumber} · Day ${calendarDay}`;

  // Detect daily engineering/product topic from the day's primary action first so Day 1 != Day 2!
  if (/create clean database tables|table|schema|setup script|migration|foreign key/.test(actionPart)) {
    return {
      scenarioTag: `${shortTag} · Database Setup`,
      layoutMode: "gate-split",
      step1Title: "1. Create Table Schema",
      step1Code: "CREATE TABLE ... CHECK",
      step1Sub: `Project S${sprintNumber} D${calendarDay}`,
      step2Title: "2. Built-In Guard Rules",
      step2Top: "Bad row (<=0) -> Blocked ✕",
      step2Bottom: "Valid row (>0) -> Saved ✓",
      step3Title: "3. Safe DB Ready",
      step3Code: "Zero Bad Rows",
      step3Sub: "Clean foundation built!",
    };
  }

  if (/api route|server endpoint|route handler|main server/.test(actionPart)) {
    return {
      scenarioTag: `${shortTag} · Server API Route`,
      layoutMode: "speed-compare",
      step1Title: "1. Client Sends JSON",
      step1Code: `POST /api/... · D${calendarDay}`,
      step1Sub: "Browser invokes endpoint",
      step2Title: "2. Route Handler Check",
      step2Top: "Missing / <= 0 -> 400",
      step2Bottom: "Valid body -> Save DB ✓",
      step3Title: "3. Clean JSON Reply",
      step3Code: "201 Created / 400",
      step3Sub: "Zero 500 server crashes!",
    };
  }

  if (/index|slow query|explain|search|performance|cache|speed/.test(actionPart)) {
    return {
      scenarioTag: `${shortTag} · Fast Query & Index`,
      layoutMode: "speed-compare",
      step1Title: "1. Before Index (Slow)",
      step1Code: "Seq Scan -> 410ms",
      step1Sub: "Reads every single row",
      step2Title: "2. Add Index Shortcut",
      step2Top: "CREATE INDEX ON table",
      step2Bottom: "Direct lookup -> 1.6ms ✓",
      step3Title: "3. Instant Screen Load",
      step3Code: "200 OK · 1.6ms",
      step3Sub: "250x faster under rush!",
    };
  }

  if (/double|duplicate|idempoten|retry|lock|disable/.test(actionPart)) {
    return {
      scenarioTag: `${shortTag} · Double-Click Safety`,
      layoutMode: "four-stage",
      step1Title: "1. Fast 2x Tap",
      step1Code: "2 rapid requests",
      step1Sub: "Button locks",
      step2Title: "2. Unique Key",
      step2Top: "Req #1 -> Save DB ✓",
      step2Bottom: "Req #2 -> 409 Safe Skip",
      step3Title: "3. Saved Once",
      step3Code: "1 Record Only",
      step3Sub: "No duplicate charge!",
      fourSteps: [
        { t: "1. Fast 2x Tap", s: "User clicks twice", c: "#7cdbe4" },
        { t: "2. Lock UI Key", s: "Disable + key sent", c: "#fadd7c" },
        { t: "3. Dedup Check", s: "1st saves · 2nd skips", c: "#c9f07a" },
        { t: "4. Zero Double", s: "Exact 1 record ✓", c: "#8be4b6" },
      ],
    };
  }

  if (/auth|cookie|session|security|token|xss|csrf|idor|403/.test(actionPart)) {
    return {
      scenarioTag: `${shortTag} · Auth & Security Guard`,
      layoutMode: "gate-split",
      step1Title: "1. Check Login Cookie",
      step1Code: "HTTP-Only Session",
      step1Sub: "Never trust URL ?id=",
      step2Title: "2. Owner Permission Gate",
      step2Top: "Other user -> 403 Blocked",
      step2Bottom: "Real owner -> Allowed ✓",
      step3Title: "3. Private Data Safe",
      step3Code: "200 Own Data Only",
      step3Sub: "Tampering stopped cleanly!",
    };
  }

  if (/connect|form|page data|fetch|list|filter|query|searchparams/.test(actionPart)) {
    return {
      scenarioTag: `${shortTag} · Fetch & Filter Flow`,
      layoutMode: "four-stage",
      step1Title: "1. Request Filter",
      step1Code: "GET ?limit=10",
      step1Sub: "Browser asks server",
      step2Title: "2. Clamp & Filter",
      step2Top: "Limit <= 50 enforced",
      step2Bottom: "Empty list safe ✓",
      step3Title: "3. Clean List JSON",
      step3Code: "200 OK · Sorted",
      step3Sub: "Fast UI update!",
      fourSteps: [
        { t: "1. Send Query", s: "?limit=10&filter", c: "#7cdbe4" },
        { t: "2. Safe Bounds", s: "Max 50 items cap", c: "#fadd7c" },
        { t: "3. DB Fetch", s: "Only needed cols", c: "#c9f07a" },
        { t: "4. Render UI", s: "Clean list / empty ✓", c: "#8be4b6" },
      ],
    };
  }

  if (/test|qa|e2e|assert|review|pr|regression|verify/.test(lower) || family === "qa") {
    return {
      scenarioTag: `${shortTag} · Automated QA Checks`,
      layoutMode: "four-stage",
      step1Title: "1. Happy Test",
      step1Code: "Valid input -> 200",
      step1Sub: "Normal user works",
      step2Title: "2. Bad Input Test",
      step2Top: "0 / empty -> 400",
      step2Bottom: "Alert shown cleanly ✓",
      step3Title: "3. Safe Release",
      step3Code: "All Checks Green ✓",
      step3Sub: "Zero silent bugs!",
      fourSteps: [
        { t: "1. Happy Path", s: "Valid input -> 200 OK", c: "#c9f07a" },
        { t: "2. Bad Input", s: "qty=0 -> 400 Alert", c: "#fadd7c" },
        { t: "3. Double Tap", s: "Only 1 save runs", c: "#7cdbe4" },
        { t: "4. Mobile 375px", s: "0 overflow · Green ✓", c: "#8be4b6" },
      ],
    };
  }

  if (/mobile|360px|375px|responsive|layout|ui|screen|button|card/.test(lower) || family === "ui") {
    return {
      scenarioTag: `${shortTag} · UI State & Mobile Flow`,
      layoutMode: "gate-split",
      step1Title: "1. User Taps Action",
      step1Code: `Phone (360px) · D${calendarDay}`,
      step1Sub: "Shows 'Saving...' lock",
      step2Title: "2. Clean UI Feedback",
      step2Top: "Bad input -> Red Help Box",
      step2Bottom: "Success -> Updated Card ✓",
      step3Title: "3. Smooth All Screens",
      step3Code: "0px Phone Overflow",
      step3Sub: "Light & Dark mode ready!",
    };
  }

  if (/deploy|health|rollback|docker|ci|monitor|sentry|alert/.test(lower) || family === "ops") {
    return {
      scenarioTag: `${shortTag} · Safe Release Check`,
      layoutMode: "four-stage",
      step1Title: "1. Build Check",
      step1Code: "lint + build",
      step1Sub: "Verify clean bundle",
      step2Title: "2. Health Probe",
      step2Top: "/api/health -> 200",
      step2Bottom: "Watch 5xx errors",
      step3Title: "3. Live & Stable",
      step3Code: "Rollback Ready ✓",
      step3Sub: "Zero downtime deploy!",
      fourSteps: [
        { t: "1. Code Build", s: "tsc & build green", c: "#c9f07a" },
        { t: "2. Tests Pass", s: `S${sprintNumber} D${calendarDay} checks OK`, c: "#fadd7c" },
        { t: "3. Health Check", s: "/api/health -> 200", c: "#7cdbe4" },
        { t: "4. Live Stable", s: "0 crash · safe deploy", c: "#8be4b6" },
      ],
    };
  }

  if (family === "planning") {
    return {
      scenarioTag: `${shortTag} · Team Clarity & Rules`,
      layoutMode: "four-stage",
      step1Title: "1. Clear Rules",
      step1Code: `S${sprintNumber} D${calendarDay} Scope`,
      step1Sub: "Given / When / Then",
      step2Title: "2. Build & Check",
      step2Top: "No guesswork",
      step2Bottom: "Happy + edge cases ✓",
      step3Title: "3. Ship Cleanly",
      step3Code: "Team Aligned ✓",
      step3Sub: "Dev + QA synchronized!",
      fourSteps: [
        { t: "1. Plain Rules", s: `D${calendarDay} clear behavior`, c: "#fadd7c" },
        { t: "2. Dev Builds", s: "Matches API & UI", c: "#7cdbe4" },
        { t: "3. QA Verifies", s: "Normal + edge cases", c: "#c9f07a" },
        { t: "4. Ship Cleanly", s: `Sprint ${sprintNumber} Safe ✓`, c: "#8be4b6" },
      ],
    };
  }

  // Distinct Backend/API fallback parameterized cleanly by Day & Sprint!
  const dayVariants: Array<Pick<DailyFlowVisualSpec, "step1Title" | "step1Code" | "step2Title" | "step2Top" | "step2Bottom" | "step3Title" | "step3Code" | "step3Sub">> = [
    {
      step1Title: "1. Client Sends Input",
      step1Code: `Route Handler · D${calendarDay}`,
      step2Title: "2. Safe Server Validation",
      step2Top: "Empty / 0 -> 400 Error",
      step2Bottom: "Valid input -> Save DB ✓",
      step3Title: "3. Clean JSON Reply",
      step3Code: "200 / 201 JSON ✓",
      step3Sub: "Zero 500 server crashes!",
    },
    {
      step1Title: "1. Request Arrives",
      step1Code: `POST /api/... · D${calendarDay}`,
      step2Title: "2. Check Types & Bounds",
      step2Top: "Invalid field -> Stop (400)",
      step2Bottom: "Clean payload -> Process ✓",
      step3Title: "3. Verified Response",
      step3Code: "JSON Saved OK ✓",
      step3Sub: `Sprint ${sprintNumber} rule enforced!`,
    },
    {
      step1Title: "1. Protect Edge Cases",
      step1Code: `Guard Test · D${calendarDay}`,
      step2Title: "2. Handle Failures Safely",
      step2Top: "Negative / blank -> Caught",
      step2Bottom: "Good request -> Proceeds ✓",
      step3Title: "3. Reliable Endpoint",
      step3Code: "Predictable API ✓",
      step3Sub: "Frontend gets clean message!",
    },
  ];
  const v = dayVariants[(calendarDay + sprintNumber) % dayVariants.length];
  return {
    scenarioTag: `${shortTag} · API Handler Flow`,
    layoutMode: calendarDay % 2 === 0 ? "gate-split" : "speed-compare",
    step1Sub: `Sprint ${sprintNumber} · Day ${calendarDay}`,
    ...v,
  };
}

export function ExpectedOutcomeAnimation({
  family,
  projectName,
  taskTitle,
  calendarDay = 1,
  sprintNumber = 1,
}: {
  family: HintAnimFamily;
  projectName: string;
  taskTitle?: string;
  calendarDay?: number;
  sprintNumber?: number;
  roleId?: RoleId;
  taskBullets?: string[];
}) {
  const uid = useId().replace(/:/g, "");
  const [nonce, setNonce] = useState(0);
  const flow = buildDailyFlowSpec({
    family,
    projectName,
    taskTitle,
    calendarDay,
    sprintNumber,
  });

  return (
    <div className="rounded-[var(--r)] border-2 border-[var(--ink)] bg-[var(--paper-2)] overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-[var(--ink)] bg-[var(--surface)] px-3 py-2">
        <span className="inline-flex items-center gap-1.5 font-mono text-[10.5px] font-black uppercase tracking-wider text-[var(--ink)]">
          <Sparkles className="h-3.5 w-3.5 text-[var(--accent)]" />
          Live Preview · {flow.scenarioTag}
        </span>
        <Button
          type="button"
          size="sm"
          onClick={() => setNonce((n) => n + 1)}
          className="!h-7 text-[11px]"
        >
          <RotateCcw className="h-3 w-3" />
          Replay Animation
        </Button>
      </div>

      <div className="p-3 bg-[var(--paper)]">
        <svg
          key={`${family}-${calendarDay}-${sprintNumber}-${flow.layoutMode}-${nonce}`}
          viewBox="0 0 680 210"
          className="w-full h-auto block rounded-[var(--r-sm)] border-2 border-[var(--ink)] bg-[var(--surface)]"
          role="img"
          aria-label={`Animated expected result demonstration for ${projectName} ${flow.scenarioTag}`}
        >
          <defs>
            <marker
              id={`sh-arr-${uid}`}
              viewBox="0 0 10 10"
              refX="8"
              refY="5"
              markerWidth="6"
              markerHeight="6"
              orient="auto-start-reverse"
            >
              <path d="M 0 1 L 10 5 L 0 9 z" fill="var(--ink)" />
            </marker>
          </defs>

          {flow.layoutMode === "four-stage" && flow.fourSteps ? (
            <g>
              {flow.fourSteps.map((box, idx) => {
                const bx = 22 + idx * 162;
                const delay = `${idx * 0.45}s`;
                return (
                  <g key={box.t}>
                    {idx < 3 && (
                      <path
                        d={`M ${bx + 142} 105 L ${bx + 160} 105`}
                        stroke="var(--ink)"
                        strokeWidth="2.5"
                        markerEnd={`url(#sh-arr-${uid})`}
                      />
                    )}
                    <rect
                      x={bx}
                      y="48"
                      width="142"
                      height="112"
                      rx="8"
                      fill={box.c}
                      stroke="var(--ink)"
                      strokeWidth="2"
                    >
                      <animate
                        attributeName="opacity"
                        values="0.55;1;1"
                        begin={delay}
                        dur="2.2s"
                        repeatCount="indefinite"
                      />
                    </rect>
                    <text
                      x={bx + 71}
                      y="90"
                      textAnchor="middle"
                      fill="#111"
                      fontSize="11.5"
                      fontWeight="900"
                    >
                      {box.t}
                    </text>
                    <text
                      x={bx + 71}
                      y="116"
                      textAnchor="middle"
                      fill="#222"
                      fontSize="9.5"
                      fontWeight="700"
                      fontFamily="ui-monospace, monospace"
                    >
                      {box.s}
                    </text>
                  </g>
                );
              })}
            </g>
          ) : flow.layoutMode === "speed-compare" ? (
            <g>
              {(() => {
                const isSlowBox = /slow|before/.test(flow.step1Title.toLowerCase());
                const s1Fill = isSlowBox ? "#fff1f2" : "#eff6ff";
                const s1Stroke = isSlowBox ? "#dc2626" : "#2563eb";
                const s1Text = isSlowBox ? "#991b1b" : "#1e3a8a";
                return (
                  <>
                    <rect x="20" y="28" width="170" height="154" rx="7" fill={s1Fill} stroke={s1Stroke} strokeWidth="2" />
                    <text x="105" y="56" textAnchor="middle" fill={s1Text} fontSize="11" fontWeight="900">
                      {flow.step1Title}
                    </text>
                    <rect x="32" y="74" width="146" height="30" rx="4" fill="#ffffff" stroke={s1Stroke} />
                    <text x="105" y="93" textAnchor="middle" fill={s1Text} fontSize="9.5" fontWeight="800" fontFamily="ui-monospace, monospace">
                      {flow.step1Code}
                    </text>
                    <text x="105" y="138" textAnchor="middle" fill={s1Text} fontSize="9.5" fontWeight="700">
                      {flow.step1Sub}
                    </text>
                  </>
                );
              })()}

              <rect x="244" y="28" width="194" height="154" rx="7" fill="#fadd7c" stroke="var(--ink)" strokeWidth="2" />
              <text x="341" y="56" textAnchor="middle" fill="#111" fontSize="11" fontWeight="900">
                {flow.step2Title}
              </text>
              <rect x="256" y="72" width="170" height="32" rx="4" fill="#ffffff" stroke="#111" strokeWidth="1.5" />
              <text x="341" y="92" textAnchor="middle" fill="#111" fontSize="9.5" fontWeight="800" fontFamily="ui-monospace, monospace">
                {flow.step2Top}
              </text>
              <rect x="256" y="114" width="170" height="34" rx="4" fill="#c9f07a" stroke="#111" strokeWidth="1.5" />
              <text x="341" y="135" textAnchor="middle" fill="#111" fontSize="9.5" fontWeight="800" fontFamily="ui-monospace, monospace">
                {flow.step2Bottom}
              </text>

              <rect x="492" y="28" width="166" height="154" rx="7" fill="#c9f07a" stroke="var(--ink)" strokeWidth="2" />
              <text x="575" y="56" textAnchor="middle" fill="#111" fontSize="11" fontWeight="900">
                {flow.step3Title}
              </text>
              <rect x="506" y="76" width="138" height="30" rx="4" fill="#ffffff" stroke="#111" />
              <text x="575" y="95" textAnchor="middle" fill="#111" fontSize="10" fontWeight="800" fontFamily="ui-monospace, monospace">
                {flow.step3Code}
              </text>
              <text x="575" y="138" textAnchor="middle" fill="#1f3509" fontSize="9.5" fontWeight="700">
                {flow.step3Sub}
              </text>

              <path id={`sp-1-${uid}-${nonce}`} d="M 190 105 L 238 105" stroke="#2563eb" strokeWidth="2.5" markerEnd={`url(#sh-arr-${uid})`} />
              <path id={`sp-2-${uid}-${nonce}`} d="M 438 105 L 486 105" stroke="#12804a" strokeWidth="2.5" markerEnd={`url(#sh-arr-${uid})`} />
              <circle r="5.5" fill="#2563eb" stroke="#111" strokeWidth="1.5">
                <animateMotion dur="1.15s" repeatCount="indefinite">
                  <mpath href={`#sp-1-${uid}-${nonce}`} />
                </animateMotion>
              </circle>
              <circle r="5.5" fill="#10b981" stroke="#111" strokeWidth="1.5">
                <animateMotion dur="1.15s" repeatCount="indefinite">
                  <mpath href={`#sp-2-${uid}-${nonce}`} />
                </animateMotion>
              </circle>
            </g>
          ) : (
            <g>
              {/* Left Stage */}
              <rect x="20" y="38" width="154" height="132" rx="7" fill="#eff6ff" stroke="#2563eb" strokeWidth="2" />
              <text x="97" y="66" textAnchor="middle" fill="#1e3a8a" fontSize="11" fontWeight="900">
                {flow.step1Title}
              </text>
              <rect x="30" y="82" width="134" height="28" rx="4" fill="#ffffff" stroke="#2563eb" />
              <text x="97" y="100" textAnchor="middle" fill="#0f172a" fontSize="9" fontWeight="800" fontFamily="ui-monospace, monospace">
                {flow.step1Code}
              </text>
              <text x="97" y="140" textAnchor="middle" fill="#334155" fontSize="9" fontWeight="700">
                {flow.step1Sub}
              </text>

              {/* Center Guard / Logic */}
              <rect x="234" y="30" width="194" height="148" rx="7" fill="#fadd7c" stroke="var(--ink)" strokeWidth="2" />
              <text x="331" y="56" textAnchor="middle" fill="#111" fontSize="11" fontWeight="900">
                {flow.step2Title}
              </text>
              <rect x="246" y="70" width="170" height="34" rx="4" fill="#fa9387" stroke="#111" strokeWidth="1.5" />
              <text x="331" y="91" textAnchor="middle" fill="#111" fontSize="9" fontWeight="800" fontFamily="ui-monospace, monospace">
                {flow.step2Top}
              </text>
              <rect x="246" y="114" width="170" height="34" rx="4" fill="#c9f07a" stroke="#111" strokeWidth="1.5" />
              <text x="331" y="135" textAnchor="middle" fill="#111" fontSize="9" fontWeight="800" fontFamily="ui-monospace, monospace">
                {flow.step2Bottom}
              </text>

              {/* Right Result Stage */}
              <rect x="488" y="38" width="170" height="132" rx="7" fill="#c9f07a" stroke="var(--ink)" strokeWidth="2" />
              <text x="573" y="66" textAnchor="middle" fill="#111" fontSize="11" fontWeight="900">
                {flow.step3Title}
              </text>
              <text x="573" y="100" textAnchor="middle" fill="#111" fontSize="10" fontWeight="800" fontFamily="ui-monospace, monospace">
                {flow.step3Code}
              </text>
              <text x="573" y="132" textAnchor="middle" fill="#1f3509" fontSize="9.5" fontWeight="700">
                {flow.step3Sub}
              </text>

              <path id={`api-1-${uid}-${nonce}`} d="M 174 104 L 228 104" stroke="#2563eb" strokeWidth="2.5" markerEnd={`url(#sh-arr-${uid})`} />
              <path id={`api-2-${uid}-${nonce}`} d="M 428 104 L 482 104" stroke="#12804a" strokeWidth="2.5" markerEnd={`url(#sh-arr-${uid})`} />

              <circle r="6" fill="#2563eb" stroke="#111" strokeWidth="1.5">
                <animateMotion dur="1.3s" repeatCount="indefinite">
                  <mpath href={`#api-1-${uid}-${nonce}`} />
                </animateMotion>
              </circle>
              <circle r="6" fill="#10b981" stroke="#111" strokeWidth="1.5">
                <animateMotion dur="1.3s" repeatCount="indefinite">
                  <mpath href={`#api-2-${uid}-${nonce}`} />
                </animateMotion>
              </circle>
            </g>
          )}
        </svg>
      </div>
    </div>
  );
}

export function SuperHintModal({
  open,
  onClose,
  roleId,
  roleName,
  projectName,
  taskTitle,
  calendarDay,
  sprintNumber,
  activeSubItem,
  expectedResultExample,
}: SuperHintModalProps) {
  const [copiedExample, setCopiedExample] = useState(false);
  const dialogRef = useRef<HTMLDivElement | null>(null);

  useDialogFocusTrap(open, dialogRef, undefined, onClose);

  useEffect(() => {
    if (!open) {
      setCopiedExample(false);
    }
  }, [open]);

  if (!open) return null;

  const family = getAnimFamily(roleId);
  const expected = getExpectedSummary(family, projectName, taskTitle);

  return (
    <div
      ref={dialogRef}
      tabIndex={-1}
      className="fixed inset-0 z-[90] flex items-center justify-center bg-black/60 backdrop-blur-xs p-3 sm:p-6 pt-[max(0.75rem,env(safe-area-inset-top,0px))] pb-[max(0.75rem,env(safe-area-inset-bottom,0px))] overflow-y-auto overscroll-contain"
      role="dialog"
      aria-modal="true"
      aria-labelledby="super-hint-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-3xl rounded-[var(--r)] border-2 border-[var(--ink)] bg-[var(--surface)] shadow-[var(--sh-xl)] overflow-hidden my-auto max-h-[90dvh] flex flex-col">
        {/* Modal Header */}
        <div className="flex items-start justify-between gap-3 border-b-2 border-[var(--ink)] bg-[var(--yellow)] text-[#111] px-4 py-3.5 shrink-0">
          <div className="space-y-1 min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <Mark color="surface" className="!text-[10px]">
                SUPER HINT · VISUAL EXPECTED OUTPUT
              </Mark>
              <Mark color="acid" className="!text-[10px]">
                {roleName}
              </Mark>
            </div>
            <h2 id="super-hint-title" className="headline text-base sm:text-xl !text-[#111]">
              {taskTitle}
            </h2>
          </div>
          <Button
            type="button"
            size="sm"
            onClick={onClose}
            aria-label="Close Super Hint"
            className="shrink-0 !h-8 !px-2.5 bg-white text-[#111]"
          >
            <X className="h-4 w-4" />
            Close
          </Button>
        </div>

        {/* Scrollable Modal Body */}
        <div className="p-4 sm:p-5 space-y-4 overflow-y-auto">
          {/* 1. Working Animation Showing Expected Behavior */}
          <ExpectedOutcomeAnimation
            family={family}
            projectName={projectName}
            taskTitle={taskTitle}
            calendarDay={calendarDay}
            sprintNumber={sprintNumber}
            roleId={roleId}
          />

          {/* 2. Expected Result in Plain English */}
          <div className="rounded-[var(--r)] border-2 border-[var(--ink)] bg-[var(--paper-2)] p-4 space-y-2.5">
            <Label className="flex items-center gap-1.5">
              <CheckCircle2 className="h-3.5 w-3.5 text-[var(--success)]" />
              Expected Result (What Passing Looks Like)
            </Label>
            <p className="text-xs sm:text-sm font-extrabold text-[var(--ink)]">
              {expected.headline}
            </p>
            <ul className="space-y-1.5 text-xs sm:text-[13px] text-[var(--ink-2)]">
              {expected.points.map((pt) => (
                <li key={pt} className="flex items-start gap-2">
                  <span className="mt-1 h-1.5 w-1.5 rounded-full bg-[var(--success)] shrink-0" />
                  <span>{pt}</span>
                </li>
              ))}
            </ul>
            {activeSubItem && (
              <div className="pt-2 border-t border-[var(--line-soft)] space-y-1">
                <p className="text-[11px] font-mono font-bold text-[var(--ink)]">
                  Your Specific Goal for This Step:
                </p>
                <p className="text-xs text-[var(--ink-2)]">{activeSubItem.promptHint}</p>
              </div>
            )}
          </div>

          {/* 3. Expected Result Example Inside Super Hint (Copy & Paste Enabled) */}
          {(expectedResultExample || activeSubItem?.exampleFormat) && (() => {
            const textToCopy = expectedResultExample || activeSubItem?.exampleFormat || "";
            return (
              <div className="rounded-[var(--r)] border-2 border-[var(--ink)] bg-[var(--surface)] p-4 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Label className="flex items-center gap-1.5">
                    <CheckCircle2 className="h-3.5 w-3.5 text-[var(--success)]" />
                    Expected Result Example (Copy or Edit Freely)
                  </Label>
                  <Button
                    type="button"
                    size="sm"
                    variant="default"
                    onClick={() => {
                      void navigator.clipboard?.writeText(textToCopy);
                      setCopiedExample(true);
                      setTimeout(() => setCopiedExample(false), 1800);
                    }}
                    className="!h-7 !px-2.5 text-[11px]"
                  >
                    {copiedExample ? (
                      <>
                        <Check className="h-3 w-3 text-[var(--success)]" />
                        Copied ✓
                      </>
                    ) : (
                      <>
                        <Copy className="h-3 w-3" />
                        Copy Example
                      </>
                    )}
                  </Button>
                </div>
                <pre className="rounded-[var(--r-sm)] border-2 border-[var(--ink)] bg-[var(--paper-2)] p-3 text-xs font-mono whitespace-pre-wrap text-[var(--ink)]">
                  {textToCopy}
                </pre>
                <p className="text-[11px] font-semibold text-[var(--ink-3)]">
                  Copy, study, or customize this structure directly in your workspace answer box.
                </p>
              </div>
            );
          })()}
        </div>
      </div>
    </div>
  );
}
