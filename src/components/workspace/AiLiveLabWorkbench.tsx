"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  ClipboardCopy,
  Cpu,
  Lock,
  Play,
  ShieldAlert,
  Sparkles,
} from "lucide-react";
import {
  AI_LIVE_LAB_SPECS,
  runAiLiveLab,
  type AiLiveLabRunResult,
} from "../../domain/ai-live-labs";
import { Button, Card, Label, Mark } from "../roleloop/ui";

export function AiLiveLabWorkbench({
  projectNumber,
  canUseProLabs,
  onCopyTraceToWork,
}: {
  projectNumber: number;
  canUseProLabs: boolean;
  onCopyTraceToWork?: (notesTemplate: string) => void;
}) {
  const spec = AI_LIVE_LAB_SPECS[projectNumber];
  const [modeValue, setModeValue] = useState(spec?.defaultMode ?? "");
  const [inputValue, setInputValue] = useState(spec?.presets[0]?.input ?? "");
  const [result, setResult] = useState<AiLiveLabRunResult | null>(null);
  const [copiedTrace, setCopiedTrace] = useState(false);
  const [runningPulse, setRunningPulse] = useState(false);
  const [runCount, setRunCount] = useState(1);
  const [inputError, setInputError] = useState<string | null>(null);
  const resultRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!spec) return;
    const defaultPreset = spec.presets[0];
    const nextMode = defaultPreset?.modeValue ?? spec.defaultMode;
    const nextInput = defaultPreset?.input ?? "";
    setModeValue(nextMode);
    setInputValue(nextInput);
    setCopiedTrace(false);
    if (canUseProLabs) {
      setResult(runAiLiveLab(projectNumber, nextInput, nextMode));
    } else {
      setResult(null);
    }
  }, [projectNumber, spec, canUseProLabs]);

  if (!spec) return null;

  if (!canUseProLabs) {
    return (
      <Card variant="accent" accentColor="yellow" className="p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Mark color="coral" className="!text-[10px]">
              <Lock className="h-3 w-3 inline mr-1" />
              Pro Only · {spec.code}
            </Mark>
            <Mark color="surface" className="!text-[10px]">
              ₹0 In-Browser AI Runtime
            </Mark>
          </div>
          <Link href="/pricing?upgrade=pro" className="btn btn-primary press !h-8 px-3 text-xs">
            Unlock Pro (₹199/mo) →
          </Link>
        </div>
        <h3 className="headline text-base text-[var(--ink)]">{spec.shortTitle}</h3>
        <p className="text-xs text-[var(--ink-2)] leading-relaxed">
          Upgrade to RoleLoop Pro (₹199/mo) to run all {Object.keys(AI_LIVE_LAB_SPECS).length} real-time AI Live Labs in your browser.
        </p>
      </Card>
    );
  }

  const handleRun = () => {
    if (!inputValue.trim()) {
      setInputError("Enter a test query or click one of the Quick Live Test Inputs above first.");
      return;
    }
    setInputError(null);
    setCopiedTrace(false);
    setRunningPulse(true);
    window.setTimeout(() => {
      setResult(runAiLiveLab(projectNumber, inputValue, modeValue));
      setRunCount((n) => n + 1);
      setRunningPulse(false);
      resultRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }, 180);
  };

  return (
    <Card variant="accent" accentColor="surface" className="p-3.5 sm:p-4 space-y-3 border-2 border-[var(--ink)] shadow-[var(--sh-sm)]">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-[var(--line-soft)]">
        <div className="space-y-1 min-w-0">
          <div className="flex flex-wrap items-center gap-1.5">
            <Mark color="blue" className="!text-[10px]">
              <Cpu className="h-3 w-3 inline mr-1" />
              {spec.code} · Live AI Lab
            </Mark>
            <Mark color="acid" className="!text-[10px]">
              Real-Time · ₹0 Local Engine
            </Mark>
          </div>
          <h3 className="text-sm sm:text-base font-extrabold text-[var(--ink)] leading-snug">
            {spec.shortTitle}
          </h3>
          <p className="text-[11px] sm:text-xs text-[var(--ink-2)] leading-relaxed">
            {spec.realTimeDescription}
          </p>
        </div>
      </div>

      {/* 1-Click Preset Scenarios */}
      <div className="space-y-1.5">
        <Label>Quick Live Test Inputs</Label>
        <div className="flex flex-wrap gap-1.5">
          {spec.presets.map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => {
                const nextMode = preset.modeValue ?? modeValue;
                setInputValue(preset.input);
                if (preset.modeValue) setModeValue(preset.modeValue);
                setCopiedTrace(false);
                setResult(runAiLiveLab(projectNumber, preset.input, nextMode));
              }}
              className={`rounded-[var(--r-sm)] border border-[var(--ink)] px-2.5 py-1 text-[11px] font-extrabold transition-colors cursor-pointer ${
                inputValue === preset.input
                  ? "bg-[var(--yellow)] text-[#111]"
                  : "bg-[var(--paper-2)] text-[var(--ink)] hover:bg-[var(--surface)]"
              }`}
            >
              {preset.kind === "attack" ? "Attack · " : preset.kind === "edge" ? "Edge · " : "Valid · "}
              {preset.label}
            </button>
          ))}
        </div>
      </div>

      {/* Mode + Live Input Controls */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5 items-end">
        <div className="md:col-span-5 space-y-1">
          <label
            htmlFor={`ai-lab-mode-${projectNumber}`}
            className="block text-[11px] font-extrabold text-[var(--ink)]"
          >
            {spec.modeLabel}
          </label>
          <select
            id={`ai-lab-mode-${projectNumber}`}
            value={modeValue}
            onChange={(e) => {
              const nextMode = e.target.value;
              setModeValue(nextMode);
              setResult(runAiLiveLab(projectNumber, inputValue, nextMode));
            }}
            className="rl-input !py-1.5 text-xs bg-[var(--paper)]"
          >
            {spec.modeOptions.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        <div className="md:col-span-7 flex justify-start">
          <Button
            type="button"
            variant="primary"
            size="sm"
            disabled={runningPulse}
            onClick={handleRun}
            className="w-full md:w-auto justify-center !h-9 px-4 text-xs"
          >
            <Play className="h-3.5 w-3.5" />
            {runningPulse ? "Running Pipeline..." : "Run Live AI Test →"}
          </Button>
        </div>
      </div>

      <div className="space-y-1">
        <label
          htmlFor={`ai-lab-input-${projectNumber}`}
          className="block text-[11px] font-extrabold text-[var(--ink)]"
        >
          {spec.inputLabel}
        </label>
        <textarea
          id={`ai-lab-input-${projectNumber}`}
          rows={3}
          value={inputValue}
          onChange={(e) => {
            setInputValue(e.target.value);
            if (inputError) setInputError(null);
          }}
          placeholder={spec.inputPlaceholder}
          className="rl-input w-full text-xs font-mono leading-relaxed bg-[var(--paper)] whitespace-pre-wrap break-words [overflow-wrap:anywhere]"
        />
        {inputError && (
          <p className="text-[11px] font-bold text-[var(--coral)]">{inputError}</p>
        )}
      </div>

      {/* Real-Time Result Panel */}
      {result && (
        <div
          ref={resultRef}
          className={`rounded-[var(--r)] border-2 border-[var(--ink)] bg-[var(--paper-2)] p-3 space-y-3 transition-[background-color,border-color] ${
            runningPulse ? "opacity-60" : "ring-2 ring-[var(--accent)]/25"
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <Mark color="surface" className="!text-[10px]">
                Run #{runCount}
              </Mark>
              <Mark
                color={
                  result.verdictTone === "pass"
                    ? "acid"
                    : result.verdictTone === "warn"
                      ? "yellow"
                      : "coral"
                }
                className="!text-[10px]"
              >
                {result.verdictTone === "pass" ? (
                  <CheckCircle2 className="h-3 w-3 inline mr-1" />
                ) : result.verdictTone === "warn" ? (
                  <AlertTriangle className="h-3 w-3 inline mr-1" />
                ) : (
                  <ShieldAlert className="h-3 w-3 inline mr-1" />
                )}
                {result.verdict}
              </Mark>
              <span className="inline-flex items-center gap-1 rounded border border-[var(--line-mid)] bg-[var(--surface)] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[var(--ink-2)]">
                <Activity className="h-3 w-3" />
                {result.latencyMs} ms · ₹0
              </span>
            </div>

            {onCopyTraceToWork && (
              <Button
                type="button"
                size="sm"
                variant="default"
                onClick={() => {
                  onCopyTraceToWork(result.workNotesTemplate);
                  setCopiedTrace(true);
                }}
                className="!h-7 px-2.5 text-[11px]"
              >
                <ClipboardCopy className="h-3 w-3" />
                {copiedTrace ? "Added to Work Box ✓" : "Copy Result to Work Box"}
              </Button>
            )}
          </div>

          <p className="text-xs font-bold text-[var(--ink)] leading-relaxed">
            {result.summary}
          </p>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {result.metrics.map((m) => (
              <div
                key={m.label}
                className="rounded-[var(--r-sm)] border border-[var(--line-mid)] bg-[var(--surface)] px-2.5 py-1.5 min-w-0"
              >
                <p className="text-[10px] font-mono font-bold text-[var(--ink-3)] truncate">
                  {m.label}
                </p>
                <p
                  className={`text-xs font-extrabold truncate ${
                    m.tone === "good"
                      ? "text-[var(--success)]"
                      : m.tone === "bad"
                        ? "text-[var(--danger)]"
                        : m.tone === "warn"
                          ? "text-[var(--warning)]"
                          : "text-[var(--ink)]"
                  }`}
                >
                  {m.value}
                </p>
              </div>
            ))}
          </div>

          <div className="space-y-1">
            <p className="text-[10px] font-mono font-extrabold uppercase tracking-wider text-[var(--ink-3)]">
              Live Pipeline Execution Trace
            </p>
            <div className="space-y-1">
              {result.steps.map((s) => (
                <div
                  key={s.step}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 rounded border border-[var(--line-soft)] bg-[var(--surface)] px-2.5 py-1.5 text-[11px]"
                >
                  <span className="font-extrabold text-[var(--ink)]">{s.step}</span>
                  <span className="text-[var(--ink-2)] font-mono break-words sm:text-right">
                    {s.detail}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-1">
            <p className="text-[10px] font-mono font-extrabold uppercase tracking-wider text-[var(--ink-3)] flex items-center gap-1">
              <Sparkles className="h-3 w-3" />
              Structured Output Preview
            </p>
            <pre className="rounded-[var(--r-sm)] border border-[var(--ink)] bg-[#141414] text-[#e5e7eb] p-2.5 text-[11px] font-mono whitespace-pre-wrap break-words overflow-x-auto max-h-44">
              {result.outputPreview}
            </pre>
          </div>
        </div>
      )}
    </Card>
  );
}
