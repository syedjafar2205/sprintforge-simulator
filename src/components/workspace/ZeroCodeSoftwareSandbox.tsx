"use client";

import React, { useState } from "react";
import {
  ArrowRight,
  CheckCircle2,
  Database,
  MonitorSmartphone,
  Server,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
} from "lucide-react";

type DemoScenario = "valid" | "mistake";
type FlowStep = 1 | 2 | 3 | 4;

export interface ZeroCodeSoftwareSandboxProps {
  projectName?: string;
  uiItem?: string;
  endpoint?: string;
  tableName?: string;
  badInput?: string;
}

interface StepSpec {
  step: FlowStep;
  buttonLabel: string;
  roleTitle: string;
  plainSummary: string;
  icon: React.ComponentType<{ className?: string }>;
  validPacket: string;
  validStatus: string;
  mistakePacket: string;
  mistakeStatus: string;
}

export function ZeroCodeSoftwareSandbox({
  projectName = "ShopFast",
  uiItem = "Buy Sneakers Button",
  endpoint = "/api/checkout",
  tableName = "cart_items",
  badInput = "0 qty",
}: ZeroCodeSoftwareSandboxProps) {
  const [scenario, setScenario] = useState<DemoScenario>("valid");
  const [activeStep, setActiveStep] = useState<FlowStep>(1);

  const steps: StepSpec[] = [
    {
      step: 1,
      buttonLabel: "Step 1: Browser UI",
      roleTitle: "Frontend (What Users See)",
      plainSummary:
        "Builds the buttons, forms, loading text, and friendly error banners inside the phone or browser.",
      icon: MonitorSmartphone,
      validPacket: `User taps "${uiItem}" with valid input (qty: 2). Button switches to "Saving..." so they cannot accidentally click twice, and sends { qty: 2 } to ${endpoint}.`,
      validStatus: "Sent clean request ->",
      mistakePacket: `User enters "${badInput}" and taps "${uiItem}". Frontend disables double-clicks and sends { qty: 0 } to see if the server accepts or blocks it.`,
      mistakeStatus: "Sent mistake input ->",
    },
    {
      step: 2,
      buttonLabel: "Step 2: Backend API",
      roleTitle: "Backend (Security Guard & Brain)",
      plainSummary:
        "Checks business rules on the server before touching saved data so bad or empty inputs never slip through.",
      icon: Server,
      validPacket: `Backend at ${endpoint} checks: is qty > 0? Yes (2 > 0)! Passes the validated order forward to the database.`,
      validStatus: "HTTP 201 Allowed ✓",
      mistakePacket: `Backend at ${endpoint} checks: is qty > 0? No (${badInput})! Stops immediately BEFORE the database and replies HTTP 400: "Please enter a valid number."`,
      mistakeStatus: "HTTP 400 Blocked Safely",
    },
    {
      step: 3,
      buttonLabel: "Step 3: Database",
      roleTitle: "Database (Permanent Safe Storage)",
      plainSummary:
        "Stores rows permanently inside structured tables with strict rules (like CHECK qty > 0) so data stays accurate.",
      icon: Database,
      validPacket: `Saves 1 clean row into "${tableName}" (id: "row_101", qty: 2) and sends a saved confirmation back to the Backend.`,
      validStatus: `Saved in ${tableName} ✓`,
      mistakePacket: `Untouched! Zero broken rows saved in "${tableName}". Even if Backend were bypassed, the database CHECK (qty > 0) rule blocks ${badInput}.`,
      mistakeStatus: "0 Bad Rows Saved ✓",
    },
    {
      step: 4,
      buttonLabel: "Step 4: QA Check",
      roleTitle: "QA (Automated Safety Tester)",
      plainSummary:
        "Clicks buttons and sends mistake inputs automatically every day to prove the app works on 360px phones and desktop.",
      icon: ShieldCheck,
      validPacket: `QA Check PASS: "${uiItem}" saved via ${endpoint} (HTTP 201) and showed a green confirmation without layout overflow.`,
      validStatus: "PASS (Happy Path)",
      mistakePacket: `QA Check PASS: Sending ${badInput} returned HTTP 400, kept the app crash-free, and showed a visible [role="alert"] warning banner.`,
      mistakeStatus: "PASS (Error Caught)",
    },
  ];

  const currentStep = steps[activeStep - 1] ?? steps[0];
  const isValid = scenario === "valid";

  return (
    <section
      aria-label="How Software Works 3-Minute Zero-Code Sandbox"
      className="rounded-2xl border border-[var(--line-mid)] bg-[var(--surface)] p-3.5 sm:p-4 shadow-[var(--sh-sm)] space-y-3 min-w-0 overflow-x-hidden"
    >
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 min-w-0">
        <div className="space-y-0.5 min-w-0">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="inline-flex items-center gap-1 rounded-full bg-[#4F46E5]/10 border border-[#4F46E5]/25 px-2 py-0.5 text-[10px] font-extrabold text-[#4F46E5] dark:text-[#A5B4FC]">
              <Sparkles className="h-3 w-3 shrink-0" />
              3-Min Zero-Code Guide
            </span>
            <span className="text-[11px] font-mono font-bold text-[var(--ink-3)] truncate">
              {projectName}
            </span>
          </div>
          <h3 className="text-sm sm:text-base font-extrabold text-[var(--ink)] leading-snug">
            Watch How 1 Click Travels Through All 4 Software Roles
          </h3>
        </div>

        {/* Scenario Switcher */}
        <div
          role="group"
          aria-label="Choose sample user action"
          className="inline-flex flex-wrap items-center gap-1 rounded-xl border border-[var(--line-mid)] bg-[var(--paper-2)] p-1 shrink-0"
        >
          <button
            type="button"
            onClick={() => {
              setScenario("valid");
              setActiveStep(1);
            }}
            className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold cursor-pointer transition-colors ${
              isValid
                ? "bg-emerald-600 text-white shadow-xs"
                : "text-[var(--ink-2)] hover:text-[var(--ink)]"
            }`}
          >
            Save Order (Valid)
          </button>
          <button
            type="button"
            onClick={() => {
              setScenario("mistake");
              setActiveStep(1);
            }}
            className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold cursor-pointer transition-colors ${
              !isValid
                ? "bg-amber-600 text-white shadow-xs"
                : "text-[var(--ink-2)] hover:text-[var(--ink)]"
            }`}
          >
            Send Empty / 0 Input (Mistake)
          </button>
        </div>
      </div>

      {/* Interactive 4-Step Pipeline */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 min-w-0">
        {steps.map((item) => {
          const Icon = item.icon;
          const isActive = item.step === activeStep;
          const isVisited = item.step <= activeStep;
          return (
            <button
              key={item.step}
              type="button"
              onClick={() => setActiveStep(item.step)}
              aria-pressed={isActive}
              className={`text-left rounded-xl border p-2.5 space-y-1.5 transition-[background-color,border-color,color] cursor-pointer min-w-0 ${
                isActive
                  ? "border-2 border-[#4F46E5] bg-[#4F46E5]/[0.08] shadow-xs"
                  : isVisited
                    ? "border-emerald-500/40 bg-emerald-500/[0.06] hover:border-[#4F46E5]/60"
                    : "border-[var(--line-mid)] bg-[var(--paper-2)] hover:border-[var(--ink)]"
              }`}
            >
              <div className="flex items-center justify-between gap-1.5 min-w-0">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold text-[var(--ink)] min-w-0 truncate">
                  <Icon className="h-3.5 w-3.5 text-[#4F46E5] dark:text-[#A5B4FC] shrink-0" />
                  <span className="truncate">{item.buttonLabel}</span>
                </span>
                {isVisited && (
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                )}
              </div>
              <p className="text-[11px] font-bold text-[var(--accent)] truncate">
                {item.roleTitle}
              </p>
              <p className="text-[11px] text-[var(--ink-2)] leading-snug">
                {item.plainSummary}
              </p>
            </button>
          );
        })}
      </div>

      {/* Live Packet Walkthrough Box */}
      <div
        className={`rounded-xl border p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 min-w-0 ${
          isValid
            ? "border-emerald-500/35 bg-emerald-500/10"
            : "border-amber-500/35 bg-amber-500/10"
        }`}
      >
        <div className="space-y-1 min-w-0">
          <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-extrabold text-[var(--ink)]">
            {isValid ? (
              <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
            ) : (
              <ShieldAlert className="h-4 w-4 text-amber-600 dark:text-amber-400 shrink-0" />
            )}
            <span>
              {currentStep.buttonLabel} · {currentStep.roleTitle}
            </span>
            <span className="rounded-md bg-[var(--surface)] border border-[var(--line-mid)] px-1.5 py-0.5 font-mono text-[10px]">
              {isValid ? currentStep.validStatus : currentStep.mistakeStatus}
            </span>
          </div>
          <p className="text-xs text-[var(--ink)] leading-relaxed break-words">
            {isValid ? currentStep.validPacket : currentStep.mistakePacket}
          </p>
        </div>

        <button
          type="button"
          onClick={() =>
            setActiveStep((prev) => (prev >= 4 ? 1 : ((prev + 1) as FlowStep)))
          }
          className="inline-flex items-center justify-center gap-1 rounded-lg bg-[#4F46E5] hover:bg-[#4338CA] text-white px-3 py-1.5 text-[11px] font-extrabold cursor-pointer shrink-0 whitespace-nowrap"
        >
          {activeStep >= 4 ? "Replay from Step 1" : `Next: Step ${activeStep + 1}`}
          <ArrowRight className="h-3.5 w-3.5" />
        </button>
      </div>
    </section>
  );
}
