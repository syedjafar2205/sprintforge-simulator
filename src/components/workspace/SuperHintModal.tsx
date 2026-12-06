"use client";

import React, { useEffect, useId, useState } from "react";
import {
  CheckCircle2,
  Eye,
  EyeOff,
  RotateCcw,
  Sparkles,
  X,
} from "lucide-react";
import { Button, Label, Mark } from "../roleloop/ui";
import type { DailySubItem, RoleId } from "../../domain/types";

export interface SuperHintModalProps {
  open: boolean;
  onClose: () => void;
  roleId: RoleId;
  roleName: string;
  projectName: string;
  taskTitle: string;
  activeSubItem: DailySubItem | null;
  onUseStarter?: (starter: string) => void;
}

type HintAnimFamily =
  | "db"
  | "api"
  | "ui"
  | "security"
  | "qa"
  | "ops"
  | "planning";

function getAnimFamily(roleId: RoleId): HintAnimFamily {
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

function ExpectedOutcomeAnimation({
  family,
  projectName,
}: {
  family: HintAnimFamily;
  projectName: string;
}) {
  const uid = useId().replace(/:/g, "");
  const [nonce, setNonce] = useState(0);

  return (
    <div className="rounded-[var(--r)] border-2 border-[var(--ink)] bg-[var(--paper-2)] overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-[var(--ink)] bg-[var(--surface)] px-3 py-2">
        <span className="inline-flex items-center gap-1.5 font-mono text-[10.5px] font-black uppercase tracking-wider text-[var(--ink)]">
          <Sparkles className="h-3.5 w-3.5 text-[var(--accent)]" />
          Live Working Preview · How This Works When Built Right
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
          key={`${family}-${nonce}`}
          viewBox="0 0 680 210"
          className="w-full h-auto block rounded-[var(--r-sm)] border-2 border-[var(--ink)] bg-[var(--surface)]"
          role="img"
          aria-label={`Animated expected result demonstration for ${projectName}`}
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

          {family === "db" && (
            <g>
              {/* Stored PostgreSQL Table */}
              <rect x="20" y="24" width="200" height="158" rx="6" fill="var(--paper-2)" stroke="var(--ink)" strokeWidth="2" />
              <rect x="20" y="24" width="200" height="26" rx="4" fill="#1e2430" />
              <text x="32" y="41" fill="#f8fafc" fontSize="10.5" fontWeight="800" fontFamily="ui-monospace, monospace">
                1. DB: public.products
              </text>
              <rect x="28" y="60" width="184" height="26" rx="3" fill="#eff6ff" stroke="#2563eb" strokeWidth="1.5" />
              <text x="36" y="77" fill="#0f172a" fontSize="10" fontWeight="700" fontFamily="ui-monospace, monospace">
                101 · Notebook · stock=18
              </text>
              <rect x="28" y="92" width="184" height="26" rx="3" fill="var(--surface)" stroke="var(--line-mid)" strokeWidth="1" opacity="0.55" />
              <text x="36" y="109" fill="var(--ink-3)" fontSize="10" fontFamily="ui-monospace, monospace">
                102 · Cable · stock=0 (skip)
              </text>
              <rect x="28" y="124" width="184" height="26" rx="3" fill="#eff6ff" stroke="#2563eb" strokeWidth="1.5" />
              <text x="36" y="141" fill="#0f172a" fontSize="10" fontWeight="700" fontFamily="ui-monospace, monospace">
                103 · Desk Lamp · stock=7
              </text>

              {/* Path DB -> Index/Result -> App */}
              <path
                id={`db-p1-${uid}-${nonce}`}
                d="M 220 103 L 285 103"
                fill="none"
                stroke="#2563eb"
                strokeWidth="2.5"
                markerEnd={`url(#sh-arr-${uid})`}
              />
              <path
                id={`db-p2-${uid}-${nonce}`}
                d="M 455 103 L 505 103"
                fill="none"
                stroke="#12804a"
                strokeWidth="2.5"
                markerEnd={`url(#sh-arr-${uid})`}
              />

              <circle r="5.5" fill="#fadd7c" stroke="var(--ink)" strokeWidth="1.5">
                <animateMotion dur="1.3s" repeatCount="indefinite">
                  <mpath href={`#db-p1-${uid}-${nonce}`} />
                </animateMotion>
              </circle>
              <circle r="5.5" fill="#c9f07a" stroke="var(--ink)" strokeWidth="1.5">
                <animateMotion dur="1.3s" repeatCount="indefinite">
                  <mpath href={`#db-p2-${uid}-${nonce}`} />
                </animateMotion>
              </circle>

              {/* Query Result Box */}
              <rect x="290" y="38" width="165" height="130" rx="6" fill="var(--paper-2)" stroke="var(--ink)" strokeWidth="2" />
              <rect x="290" y="38" width="165" height="24" rx="4" fill="#1e2430" />
              <text x="300" y="54" fill="#f8fafc" fontSize="10" fontWeight="800" fontFamily="ui-monospace, monospace">
                2. RESULT · Index 1.6ms
              </text>
              <text x="302" y="84" fill="var(--ink)" fontSize="10" fontWeight="700" fontFamily="ui-monospace, monospace">
                WHERE stock &gt; 0
              </text>
              <rect x="300" y="96" width="145" height="22" rx="3" fill="#c9f07a" stroke="#111" strokeWidth="1.2" />
              <text x="308" y="111" fill="#111" fontSize="9.5" fontWeight="800" fontFamily="ui-monospace, monospace">
                #1: 101 · Notebook
              </text>
              <rect x="300" y="124" width="145" height="22" rx="3" fill="#c9f07a" stroke="#111" strokeWidth="1.2" />
              <text x="308" y="139" fill="#111" fontSize="9.5" fontWeight="800" fontFamily="ui-monospace, monospace">
                #2: 103 · Desk Lamp
              </text>

              {/* App Window */}
              <rect x="510" y="28" width="150" height="150" rx="8" fill="#eff6ff" stroke="#2563eb" strokeWidth="2" />
              <rect x="510" y="28" width="150" height="24" rx="6" fill="#2563eb" />
              <text x="522" y="44" fill="#ffffff" fontSize="10" fontWeight="800">
                3. Live App Screen
              </text>
              <rect x="520" y="64" width="130" height="32" rx="5" fill="#ffffff" stroke="#94a3b8" />
              <text x="530" y="84" fill="#0f172a" fontSize="10" fontWeight="700">
                Notebook · Buy Now
              </text>
              <rect x="520" y="106" width="130" height="32" rx="5" fill="#ffffff" stroke="#94a3b8" />
              <text x="530" y="126" fill="#0f172a" fontSize="10" fontWeight="700">
                Desk Lamp · Buy Now
              </text>
              <text x="522" y="160" fill="#1e3a8a" fontSize="9" fontWeight="700">
                Clean rows, fast load!
              </text>
            </g>
          )}

          {family === "api" && (
            <g>
              {/* Client */}
              <rect x="22" y="45" width="142" height="118" rx="7" fill="#eff6ff" stroke="#2563eb" strokeWidth="2" />
              <text x="93" y="72" textAnchor="middle" fill="#1e3a8a" fontSize="11" fontWeight="900">
                1. User Sends Form
              </text>
              <rect x="34" y="86" width="118" height="26" rx="4" fill="#ffffff" stroke="#2563eb" />
              <text x="93" y="103" textAnchor="middle" fill="#0f172a" fontSize="9.5" fontWeight="700" fontFamily="ui-monospace, monospace">
                POST qty=2 / 0
              </text>
              <text x="93" y="136" textAnchor="middle" fill="#334155" fontSize="9" fontWeight="700">
                Valid + Invalid cases
              </text>

              {/* Validation Gate */}
              <rect x="234" y="34" width="184" height="140" rx="7" fill="#fadd7c" stroke="var(--ink)" strokeWidth="2" />
              <text x="326" y="60" textAnchor="middle" fill="#111" fontSize="11.5" fontWeight="900">
                2. Safe Server Check
              </text>
              <rect x="246" y="74" width="160" height="32" rx="4" fill="#fa9387" stroke="#111" strokeWidth="1.5" />
              <text x="326" y="94" textAnchor="middle" fill="#111" fontSize="9.5" fontWeight="800" fontFamily="ui-monospace, monospace">
                qty &lt;= 0 → 400 Error
              </text>
              <rect x="246" y="116" width="160" height="32" rx="4" fill="#c9f07a" stroke="#111" strokeWidth="1.5" />
              <text x="326" y="136" textAnchor="middle" fill="#111" fontSize="9.5" fontWeight="800" fontFamily="ui-monospace, monospace">
                qty &gt; 0 → Save DB ✓
              </text>

              {/* Response */}
              <rect x="490" y="45" width="166" height="118" rx="7" fill="#c9f07a" stroke="var(--ink)" strokeWidth="2" />
              <text x="573" y="72" textAnchor="middle" fill="#111" fontSize="11" fontWeight="900">
                3. Clean JSON Reply
              </text>
              <text x="573" y="102" textAnchor="middle" fill="#111" fontSize="10.5" fontWeight="800" fontFamily="ui-monospace, monospace">
                201 Created / 400
              </text>
              <text x="573" y="128" textAnchor="middle" fill="#1f3509" fontSize="9.5" fontWeight="700">
                Zero 500 crashes!
              </text>

              <path id={`api-1-${uid}-${nonce}`} d="M 164 104 L 228 104" stroke="#2563eb" strokeWidth="2.5" markerEnd={`url(#sh-arr-${uid})`} />
              <path id={`api-2-${uid}-${nonce}`} d="M 418 104 L 484 104" stroke="#12804a" strokeWidth="2.5" markerEnd={`url(#sh-arr-${uid})`} />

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

          {family === "ui" && (
            <g>
              {/* Mobile Screen */}
              <rect x="34" y="20" width="175" height="170" rx="14" fill="#ffffff" stroke="#0f172a" strokeWidth="3" />
              <rect x="34" y="20" width="175" height="26" rx="10" fill="#2563eb" />
              <text x="121" y="37" textAnchor="middle" fill="#fff" fontSize="10" fontWeight="800">
                1. Phone Screen (360px)
              </text>
              <rect x="48" y="60" width="147" height="28" rx="4" fill="#f8fafc" stroke="#cbd5e1" />
              <text x="58" y="78" fill="#475569" fontSize="9.5" fontFamily="ui-monospace, monospace">
                Qty: [ 0 ] (invalid!)
              </text>
              <rect x="48" y="98" width="147" height="28" rx="5" fill="#2563eb" />
              <text x="121" y="116" textAnchor="middle" fill="#fff" fontSize="10" fontWeight="800">
                Saving... (Locked)
                <animate attributeName="opacity" values="1;0.5;1" dur="1.2s" repeatCount="indefinite" />
              </text>
              <rect x="48" y="136" width="147" height="36" rx="5" fill="#fee2e2" stroke="#dc2626" />
              <text x="121" y="158" textAnchor="middle" fill="#b91c1c" fontSize="9.5" fontWeight="800">
                &quot;Enter 1 or more items&quot;
              </text>

              {/* Center Arrow */}
              <path id={`ui-p-${uid}-${nonce}`} d="M 218 105 L 315 105" stroke="#7c3aed" strokeWidth="2.5" markerEnd={`url(#sh-arr-${uid})`} />
              <circle r="6" fill="#a855f7" stroke="#111" strokeWidth="1.5">
                <animateMotion dur="1.2s" repeatCount="indefinite">
                  <mpath href={`#ui-p-${uid}-${nonce}`} />
                </animateMotion>
              </circle>

              {/* Desktop Verified Screen */}
              <rect x="324" y="26" width="328" height="158" rx="8" fill="#f8fafc" stroke="#1e293b" strokeWidth="2" />
              <rect x="324" y="26" width="328" height="24" rx="6" fill="#e2e8f0" />
              <text x="342" y="42" fill="#0f172a" fontSize="10" fontWeight="800">
                2. Expected App Result (Desktop + Mobile Ready)
              </text>
              <rect x="344" y="66" width="288" height="38" rx="6" fill="#c9f07a" stroke="#111" strokeWidth="1.5" />
              <text x="488" y="89" textAnchor="middle" fill="#111" fontSize="11" fontWeight="900">
                ✓ Double-Clicks Blocked While Loading
              </text>
              <rect x="344" y="116" width="288" height="44" rx="6" fill="#eff6ff" stroke="#2563eb" strokeWidth="1.5" />
              <text x="488" y="142" textAnchor="middle" fill="#1e3a8a" fontSize="10.5" fontWeight="800">
                ✓ Friendly Error Text &amp; 0px Cutoff on Phones
              </text>
            </g>
          )}

          {family === "security" && (
            <g>
              <rect x="24" y="34" width="175" height="62" rx="6" fill="#fa9387" stroke="#111" strokeWidth="2" />
              <text x="111" y="60" textAnchor="middle" fill="#111" fontSize="10.5" fontWeight="900">
                Hacker Tries URL Edit
              </text>
              <text x="111" y="78" textAnchor="middle" fill="#4a110a" fontSize="9.5" fontFamily="ui-monospace, monospace">
                GET ?userId=victim_99
              </text>

              <rect x="24" y="116" width="175" height="62" rx="6" fill="#c9f07a" stroke="#111" strokeWidth="2" />
              <text x="111" y="142" textAnchor="middle" fill="#111" fontSize="10.5" fontWeight="900">
                Real Logged-In Student
              </text>
              <text x="111" y="160" textAnchor="middle" fill="#1f3509" fontSize="9.5" fontFamily="ui-monospace, monospace">
                Signed Cookie Token ✓
              </text>

              {/* Shield Gate */}
              <rect x="275" y="28" width="136" height="154" rx="10" fill="#fadd7c" stroke="#111" strokeWidth="2.5" />
              <text x="343" y="68" textAnchor="middle" fill="#111" fontSize="12" fontWeight="900">
                SESSION GUARD
              </text>
              <text x="343" y="96" textAnchor="middle" fill="#111" fontSize="10" fontWeight="700">
                Checks real cookie,
              </text>
              <text x="343" y="112" textAnchor="middle" fill="#111" fontSize="10" fontWeight="700">
                escapes SQL &amp; HTML
              </text>
              <rect x="295" y="130" width="96" height="30" rx="5" fill="#1e2430" />
              <text x="343" y="149" textAnchor="middle" fill="#c9f07a" fontSize="10" fontWeight="800" fontFamily="ui-monospace, monospace">
                SAFE VERIFIED
              </text>

              <path id={`sec-bad-${uid}-${nonce}`} d="M 199 65 L 272 65" stroke="#dc2626" strokeWidth="2.5" strokeDasharray="4 3" />
              <circle r="5" fill="#dc2626" stroke="#111" strokeWidth="1.5">
                <animateMotion dur="1.1s" repeatCount="indefinite">
                  <mpath href={`#sec-bad-${uid}-${nonce}`} />
                </animateMotion>
              </circle>

              <path id={`sec-ok-${uid}-${nonce}`} d="M 199 147 L 270 147" stroke="#12804a" strokeWidth="2.5" markerEnd={`url(#sh-arr-${uid})`} />
              <path d="M 411 65 L 478 65" stroke="#dc2626" strokeWidth="2" strokeDasharray="4 3" markerEnd={`url(#sh-arr-${uid})`} />
              <path id={`sec-out-${uid}-${nonce}`} d="M 411 147 L 478 147" stroke="#12804a" strokeWidth="2.5" markerEnd={`url(#sh-arr-${uid})`} />
              <circle r="5.5" fill="#10b981" stroke="#111" strokeWidth="1.5">
                <animateMotion dur="1.1s" repeatCount="indefinite">
                  <mpath href={`#sec-out-${uid}-${nonce}`} />
                </animateMotion>
              </circle>

              <rect x="484" y="34" width="170" height="62" rx="6" fill="#fee2e2" stroke="#dc2626" strokeWidth="2" />
              <text x="569" y="60" textAnchor="middle" fill="#991b1b" fontSize="11" fontWeight="900">
                403 BLOCKED!
              </text>
              <text x="569" y="78" textAnchor="middle" fill="#991b1b" fontSize="9.5">
                Zero leaked user data
              </text>

              <rect x="484" y="116" width="170" height="62" rx="6" fill="#c9f07a" stroke="#111" strokeWidth="2" />
              <text x="569" y="142" textAnchor="middle" fill="#111" fontSize="11" fontWeight="900">
                200 ALLOWED ✓
              </text>
              <text x="569" y="160" textAnchor="middle" fill="#1f3509" fontSize="9.5">
                Own profile data only
              </text>
            </g>
          )}

          {(family === "qa" || family === "ops" || family === "planning") && (
            <g>
              {(family === "qa"
                ? [
                    { t: "1. Happy Path", s: "Valid input -> 200 OK", c: "#c9f07a" },
                    { t: "2. Bad Input", s: "qty=0 -> 400 Caught", c: "#fadd7c" },
                    { t: "3. Double Tap", s: "Only 1 save runs", c: "#7cdbe4" },
                    { t: "4. Mobile 375px", s: "0 overflow · Green ✓", c: "#8be4b6" },
                  ]
                : family === "ops"
                  ? [
                      { t: "1. Code Build", s: "tsc & build green", c: "#c9f07a" },
                      { t: "2. Tests Pass", s: "All checks verified", c: "#fadd7c" },
                      { t: "3. Health Check", s: "/api/health -> 200", c: "#7cdbe4" },
                      { t: "4. Live Stable", s: "0 crash · rollback ready", c: "#8be4b6" },
                    ]
                  : [
                      { t: "1. Plain Rules", s: "Yes/No clarity", c: "#fadd7c" },
                      { t: "2. Dev Builds", s: "Zero guessing", c: "#7cdbe4" },
                      { t: "3. QA Verifies", s: "Normal + edge cases", c: "#c9f07a" },
                      { t: "4. Ship Cleanly", s: "Sprint Done ✓", c: "#8be4b6" },
                    ]
              ).map((box, idx) => {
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
                      y="52"
                      width="142"
                      height="106"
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
                      y="92"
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
  activeSubItem,
  onUseStarter,
}: SuperHintModalProps) {
  const [showStarter, setShowStarter] = useState(false);

  useEffect(() => {
    setShowStarter(false);
  }, [activeSubItem?.id, open]);

  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  const family = getAnimFamily(roleId);
  const expected = getExpectedSummary(family, projectName, taskTitle);

  return (
    <div
      className="fixed inset-0 z-[90] flex items-center justify-center bg-black/60 backdrop-blur-xs p-3 sm:p-6 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="super-hint-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-3xl rounded-[var(--r)] border-2 border-[var(--ink)] bg-[var(--surface)] shadow-[var(--sh-xl)] overflow-hidden my-auto max-h-[90vh] flex flex-col">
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
              {activeSubItem?.label ?? taskTitle}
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
          <ExpectedOutcomeAnimation family={family} projectName={projectName} />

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

          {/* 3. Optional Starter Example Toggle (Hidden Until Requested) */}
          {activeSubItem?.exampleFormat && (
            <div className="rounded-[var(--r)] border-2 border-[var(--ink)] bg-[var(--surface)] p-3.5 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-extrabold text-[var(--ink)]">
                  Need a Starter Structure? (Try writing on your own first!)
                </span>
                <Button
                  type="button"
                  size="sm"
                  variant={showStarter ? "default" : "accent"}
                  accentColor="cyan"
                  onClick={() => setShowStarter((s) => !s)}
                >
                  {showStarter ? (
                    <>
                      <EyeOff className="h-3.5 w-3.5" />
                      Hide Starter Example
                    </>
                  ) : (
                    <>
                      <Eye className="h-3.5 w-3.5" />
                      Show Starter Example
                    </>
                  )}
                </Button>
              </div>
              {showStarter && (
                <div className="space-y-2">
                  <pre className="rounded-[var(--r-sm)] border border-[var(--line-mid)] bg-[var(--paper-2)] p-3 text-xs font-mono whitespace-pre-wrap text-[var(--ink)]">
                    {activeSubItem.exampleFormat}
                  </pre>
                  {onUseStarter && (
                    <div className="flex justify-end">
                      <Button
                        type="button"
                        size="sm"
                        variant="primary"
                        onClick={() => {
                          onUseStarter(activeSubItem.exampleFormat!);
                          onClose();
                        }}
                      >
                        Use as Starting Draft &rarr;
                      </Button>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
