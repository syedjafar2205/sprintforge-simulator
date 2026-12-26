"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Check,
  CheckCircle2,
  Copy,
  Cpu,
  Download,
  KeyRound,
  Loader2,
  Play,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Square,
  Wrench,
  XCircle,
} from "lucide-react";
import {
  HARNESS_INTERVIEW_PRESETS,
  HARNESS_PLUGINS,
  HARNESS_STUDIO_PRESETS,
  type HarnessContextMode,
  type HarnessPluginId,
  type HarnessStatusResponse,
  type HarnessVerificationCheck,
} from "../../domain/agent-harness";
import {
  AI_KEY_UPDATED_EVENT,
  dispatchOpenAiKeyModal,
} from "../roleloop/PersonalAiKeyModal";
import { Button } from "../roleloop/ui";

export interface RoleLoopHarnessPanelProps {
  context: HarnessContextMode;
  interviewQuestion?: string;
  interviewAnswer?: string;
  interviewCategory?: string;
}

interface TraceItem {
  id: string;
  kind: "system" | "plugin" | "failover" | "model" | "verify" | "error";
  label: string;
  detail?: string;
  ts: string;
}

function nowTime(): string {
  return new Date().toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

function parseSseBlocks(raw: string): {
  events: Array<{ event: string; data: Record<string, unknown> }>;
  remainder: string;
} {
  const blocks = raw.split(/\r?\n\r?\n/);
  const remainder = blocks.pop() ?? "";
  const events: Array<{ event: string; data: Record<string, unknown> }> = [];
  for (const block of blocks) {
    let event = "message";
    const dataLines: string[] = [];
    for (const line of block.split(/\r?\n/)) {
      if (line.startsWith("event:")) event = line.slice(6).trim();
      else if (line.startsWith("data:")) dataLines.push(line.slice(5).trim());
    }
    if (dataLines.length === 0) continue;
    try {
      events.push({ event, data: JSON.parse(dataLines.join("\n")) as Record<string, unknown> });
    } catch {
      // ignore partial lines
    }
  }
  return { events, remainder };
}

export function RoleLoopHarnessPanel({
  context,
  interviewQuestion,
  interviewAnswer,
  interviewCategory,
}: RoleLoopHarnessPanelProps) {
  const availablePlugins = HARNESS_PLUGINS.filter((p) => p.contexts.includes(context));
  const presets = context === "interview" ? HARNESS_INTERVIEW_PRESETS : HARNESS_STUDIO_PRESETS;

  const [status, setStatus] = useState<HarnessStatusResponse | null>(null);
  const [statusLoading, setStatusLoading] = useState(true);
  const [selectedPlugins, setSelectedPlugins] = useState<HarnessPluginId[]>(() =>
    availablePlugins.filter((p) => p.defaultEnabled).map((p) => p.id)
  );
  const [preferredProvider, setPreferredProvider] = useState<string>("");
  const [tier, setTier] = useState<"eco" | "architect" | "fast">("eco");
  const [prompt, setPrompt] = useState<string>(() => {
    if (context === "interview" && interviewQuestion) {
      return `Interview Question (${interviewCategory || "Technical"}): ${interviewQuestion}\n\nMy Draft Answer:\n${
        interviewAnswer?.trim() || "(Not drafted yet — teach me how to structure a strong answer.)"
      }\n\n${HARNESS_INTERVIEW_PRESETS[0].prompt}`;
    }
    return presets[0].prompt;
  });

  const [running, setRunning] = useState(false);
  const [trace, setTrace] = useState<TraceItem[]>([]);
  const [checks, setChecks] = useState<HarnessVerificationCheck[]>([]);
  const [output, setOutput] = useState("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [runMeta, setRunMeta] = useState<{
    providerLabel?: string;
    model?: string;
    durationSec?: number;
  } | null>(null);
  const [copied, setCopied] = useState(false);

  const abortRef = useRef<AbortController | null>(null);

  const loadStatus = useCallback(async () => {
    setStatusLoading(true);
    try {
      const res = await fetch("/api/harness/status", { cache: "no-store" });
      if (res.ok) {
        const data = (await res.json()) as HarnessStatusResponse;
        setStatus(data);
        if (data.primaryProvider) {
          setPreferredProvider((prev) => prev || data.primaryProvider || "");
        }
      }
    } catch {
      setStatus(null);
    } finally {
      setStatusLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadStatus();
    const handler = () => void loadStatus();
    window.addEventListener(AI_KEY_UPDATED_EVENT, handler);
    return () => {
      window.removeEventListener(AI_KEY_UPDATED_EVENT, handler);
      abortRef.current?.abort();
    };
  }, [loadStatus]);

  const pushTrace = useCallback((item: Omit<TraceItem, "id" | "ts">) => {
    setTrace((prev) => [
      ...prev.slice(-80),
      {
        ...item,
        id: `t-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        ts: nowTime(),
      },
    ]);
  }, []);

  const togglePlugin = useCallback((id: HarnessPluginId) => {
    setSelectedPlugins((prev) => {
      if (prev.includes(id)) {
        return prev.length > 1 ? prev.filter((p) => p !== id) : prev;
      }
      return [...prev, id];
    });
  }, []);

  const handleLoadInterviewContext = useCallback(() => {
    if (!interviewQuestion) return;
    setPrompt(
      `Interview Question (${interviewCategory || "Technical"}): ${interviewQuestion}\n\nMy Draft Answer:\n${
        interviewAnswer?.trim() || "(Not drafted yet — teach me how to structure a strong answer.)"
      }\n\n${HARNESS_INTERVIEW_PRESETS[0].prompt}`
    );
  }, [interviewAnswer, interviewCategory, interviewQuestion]);

  const handleRun = useCallback(async () => {
    const trimmed = prompt.trim();
    if (!trimmed || running) return;
    if (!status?.configured) {
      dispatchOpenAiKeyModal();
      return;
    }

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    const startTs = Date.now();
    setRunning(true);
    setErrorMsg(null);
    setOutput("");
    setChecks([]);
    setTrace([]);
    setRunMeta(null);

    pushTrace({
      kind: "system",
      label: `Harness started (${tier.toUpperCase()} tier)`,
      detail: preferredProvider ? `Preferred provider: ${preferredProvider}` : undefined,
    });

    try {
      const res = await fetch("/api/harness/run", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt: trimmed,
          context,
          plugins: selectedPlugins,
          preferredProvider: preferredProvider || undefined,
          tier,
        }),
        signal: controller.signal,
      });

      if (!res.ok || !res.body) {
        const errData = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(errData.error || `Harness request failed (HTTP ${res.status})`);
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const { events, remainder } = parseSseBlocks(buffer);
        buffer = remainder;

        for (const { event, data } of events) {
          if (event === "trace") {
            pushTrace({
              kind: (data.kind as TraceItem["kind"]) || "system",
              label: String(data.label || "Step"),
              detail: typeof data.detail === "string" ? data.detail : undefined,
            });
          } else if (event === "delta") {
            if (typeof data.text === "string") {
              setOutput((prev) => prev + data.text);
            }
          } else if (event === "verify") {
            if (Array.isArray(data.checks)) {
              const list = data.checks as HarnessVerificationCheck[];
              setChecks(list);
              pushTrace({
                kind: "verify",
                label: `Verified ${list.filter((c) => c.passed).length}/${list.length} quality checks`,
              });
            }
          } else if (event === "done") {
            setRunMeta({
              providerLabel:
                typeof data.providerLabel === "string" ? data.providerLabel : undefined,
              model: typeof data.model === "string" ? data.model : undefined,
              durationSec: Math.max(1, Math.round((Date.now() - startTs) / 1000)),
            });
          } else if (event === "error") {
            const msg = String(data.message || "Harness run failed");
            setErrorMsg(msg);
            pushTrace({ kind: "error", label: "Error", detail: msg });
          }
        }
      }
    } catch (err) {
      if ((err as Error).name !== "AbortError") {
        const msg = err instanceof Error ? err.message : "Failed to run harness";
        setErrorMsg(msg);
        pushTrace({ kind: "error", label: "Connection error", detail: msg });
      }
    } finally {
      setRunning(false);
    }
  }, [context, preferredProvider, prompt, pushTrace, running, selectedPlugins, status?.configured, tier]);

  const handleStop = useCallback(() => {
    abortRef.current?.abort();
    setRunning(false);
    pushTrace({ kind: "system", label: "Run stopped by student" });
  }, [pushTrace]);

  const handleCopy = useCallback(async () => {
    if (!output) return;
    await navigator.clipboard.writeText(output);
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  }, [output]);

  const handleExportMd = useCallback(() => {
    if (!output) return;
    const traceMd = trace
      .map((t) => `- \`${t.ts}\` **${t.label}**${t.detail ? ` — ${t.detail}` : ""}`)
      .join("\n");
    const checksMd = checks
      .map((c) => `- [${c.passed ? "x" : " "}] ${c.label} (${c.detail})`)
      .join("\n");
    const content = `# RoleLoop Harness Lab Report\n\n- Context: ${context}\n- Provider: ${runMeta?.providerLabel || "BYOK"}\n- Model: ${runMeta?.model || "auto"}\n\n## Prompt\n\n${prompt}\n\n## Glass Box Trace\n\n${traceMd}\n\n## Verification Checks\n\n${checksMd || "- None"}\n\n## Output\n\n${output}\n`;
    const blob = new Blob([content], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `roleloop-harness-${context}-${Date.now()}.md`;
    a.click();
    URL.revokeObjectURL(url);
  }, [checks, context, output, prompt, runMeta, trace]);

  return (
    <div className="min-h-0 flex-1 overflow-y-auto p-3 sm:p-5 space-y-4">
      <div className="mx-auto max-w-[1280px] rounded-xl border border-[var(--line-mid)] bg-[var(--surface)] p-4 sm:p-5 space-y-4">
        {/* Header */}
        <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-[var(--line-soft)]">
          <div className="space-y-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-sm sm:text-base font-extrabold text-[var(--ink)] flex items-center gap-1.5">
                <Cpu className="h-4 w-4 text-[var(--accent)] shrink-0" />
                RoleLoop Agent Harness · {context === "interview" ? "Interview Coach" : "AI Studio Lab"}
              </h2>
              {statusLoading ? (
                <span className="rounded-full border border-[var(--line-mid)] bg-[var(--paper-2)] px-2.5 py-0.5 text-[10px] font-bold text-[var(--ink-3)]">
                  Checking Key Ring…
                </span>
              ) : status?.configured ? (
                <span className="inline-flex items-center gap-1 rounded-full border border-[#12804a]/35 bg-[#12804a]/10 px-2.5 py-0.5 text-[10px] font-extrabold text-[#12804a] dark:text-emerald-300">
                  <span className="h-1.5 w-1.5 rounded-full bg-current" />
                  Key Ring Live ({status.keyCount}) · {status.providers.map((p) => p.toUpperCase()).join(", ")}
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 rounded-full border border-amber-500/40 bg-amber-500/12 px-2.5 py-0.5 text-[10px] font-extrabold text-amber-700 dark:text-amber-300">
                  Add BYOK Key to Start
                </span>
              )}
            </div>
            <p className="text-xs text-[var(--ink-2)] max-w-2xl">
              Composable plugin pipeline powered by your existing RoleLoop Key Ring (DeepSeek,
              Gemini, Groq, NVIDIA, OpenRouter, OpenAI) with live trace, auto-failover &amp; quality verification.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {context === "interview" && interviewQuestion && (
              <button
                type="button"
                onClick={handleLoadInterviewContext}
                className="btn press !h-8 !px-2.5 text-[11px] rounded-lg inline-flex items-center gap-1"
              >
                <Sparkles className="h-3.5 w-3.5 text-[var(--accent)]" />
                Load Current Question
              </button>
            )}
            <button
              type="button"
              onClick={dispatchOpenAiKeyModal}
              className="btn press !h-8 !px-2.5 text-[11px] rounded-lg inline-flex items-center gap-1"
            >
              <KeyRound className="h-3.5 w-3.5" />
              {status?.configured ? "Manage AI Keys" : "Connect AI Key"}
            </button>
            <button
              type="button"
              onClick={() => void loadStatus()}
              aria-label="Refresh Key Ring status"
              className="btn press !h-8 !w-8 !p-0 rounded-lg inline-flex items-center justify-center"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${statusLoading ? "animate-spin" : ""}`} />
            </button>
          </div>
        </div>

        {/* Presets */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
          {presets.map((preset) => (
            <button
              key={preset.id}
              type="button"
              disabled={running}
              onClick={() => {
                setSelectedPlugins(preset.plugins);
                setPrompt(
                  context === "interview" && interviewQuestion
                    ? `Interview Question (${interviewCategory || "Technical"}): ${interviewQuestion}\n\nMy Draft Answer:\n${
                        interviewAnswer?.trim() || "(none yet)"
                      }\n\n${preset.prompt}`
                    : preset.prompt
                );
              }}
              className="text-left rounded-xl border border-[var(--line-mid)] bg-[var(--paper-2)] hover:border-[var(--accent)]/50 p-3 transition-colors cursor-pointer disabled:opacity-60 space-y-1"
            >
              <div className="text-xs font-extrabold text-[var(--ink)]">{preset.title}</div>
              <p className="text-[11px] text-[var(--ink-2)] leading-snug">{preset.description}</p>
            </button>
          ))}
        </div>

        {/* Active Harness Plugins */}
        <div className="space-y-1.5">
          <div className="text-[10.5px] font-extrabold uppercase tracking-wider text-[var(--ink-3)]">
            Active Harness Plugins
          </div>
          <div className="flex flex-wrap gap-1.5">
            {availablePlugins.map((plugin) => {
              const active = selectedPlugins.includes(plugin.id);
              return (
                <button
                  key={plugin.id}
                  type="button"
                  disabled={running}
                  title={plugin.shortDesc}
                  onClick={() => togglePlugin(plugin.id)}
                  className={`rounded-full border px-2.5 py-1 text-[11px] font-bold transition-colors cursor-pointer ${
                    active
                      ? "border-[var(--accent)] bg-[var(--accent)]/12 text-[var(--accent)]"
                      : "border-[var(--line-mid)] bg-[var(--paper-2)] text-[var(--ink-2)] hover:text-[var(--ink)]"
                  }`}
                >
                  {active ? "✓ " : "+ "}
                  {plugin.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Prompt Composer */}
        <div className="rounded-xl border border-[var(--line-mid)] bg-[var(--paper-2)] p-3 space-y-2.5">
          <textarea
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            rows={4}
            placeholder={
              context === "interview"
                ? "Paste your interview question or draft answer for Harness Lab coaching..."
                : "Describe a coding task, bug, SQL schema, or agent architecture..."
            }
            className="w-full rounded-lg border border-[var(--line-mid)] bg-[var(--surface)] px-3 py-2 text-xs sm:text-sm text-[var(--ink)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/40 resize-y"
          />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              {status && status.providers.length > 0 && (
                <select
                  aria-label="Preferred provider"
                  value={preferredProvider}
                  onChange={(e) => setPreferredProvider(e.target.value)}
                  disabled={running}
                  className="h-8 rounded-lg border border-[var(--line-mid)] bg-[var(--surface)] px-2 text-[11px] font-bold text-[var(--ink)]"
                >
                  <option value="">Auto Key-Ring Order</option>
                  {status.providers.map((p) => (
                    <option key={p} value={p}>
                      Prefer {p.toUpperCase()}
                    </option>
                  ))}
                </select>
              )}
              <select
                aria-label="Harness model tier"
                value={tier}
                onChange={(e) => setTier(e.target.value as "eco" | "architect" | "fast")}
                disabled={running}
                className="h-8 rounded-lg border border-[var(--line-mid)] bg-[var(--surface)] px-2 text-[11px] font-bold text-[var(--ink)]"
              >
                <option value="eco">Eco Saver (Low Quota)</option>
                <option value="fast">Fast Response</option>
                <option value="architect">Deep Architect</option>
              </select>
            </div>
            <div className="flex items-center gap-2">
              {running ? (
                <Button
                  type="button"
                  size="sm"
                  onClick={handleStop}
                  className="!h-8 !px-3 text-xs text-rose-700 dark:text-rose-300"
                >
                  <Square className="h-3.5 w-3.5" />
                  Stop
                </Button>
              ) : (
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  disabled={!prompt.trim()}
                  onClick={() => void handleRun()}
                  className="!h-8 !px-3.5 text-xs"
                >
                  <Play className="h-3.5 w-3.5" />
                  {status?.configured ? "Run Harness" : "Connect Key & Run"}
                </Button>
              )}
            </div>
          </div>
        </div>

        {/* Glass Box Split Output */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
          {/* Trace & Verification */}
          <div className="lg:col-span-4 rounded-xl border border-[var(--line-mid)] bg-[var(--paper-2)] p-3 flex flex-col gap-2.5 min-h-[260px] max-h-[480px]">
            <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-[var(--line-soft)]">
              <span className="text-[11px] font-extrabold uppercase tracking-wide text-[var(--ink)] flex items-center gap-1.5">
                <Wrench className="h-3.5 w-3.5 text-[var(--accent)]" />
                Glass Box Trace ({trace.length})
              </span>
              {running && <Loader2 className="h-3.5 w-3.5 animate-spin text-[var(--accent)]" />}
            </div>

            <div className="overflow-y-auto space-y-1.5 flex-1 pr-1">
              {trace.length === 0 ? (
                <p className="text-[11px] text-[var(--ink-3)] py-6 text-center">
                  Plugin activations, Key-Ring failovers, and verification steps appear here.
                </p>
              ) : (
                trace.map((item) => (
                  <div
                    key={item.id}
                    className={`rounded-lg border px-2.5 py-1.5 text-[11px] space-y-0.5 ${
                      item.kind === "error"
                        ? "border-rose-500/40 bg-rose-500/10 text-rose-800 dark:text-rose-200"
                        : item.kind === "failover"
                          ? "border-amber-500/40 bg-amber-500/10 text-amber-800 dark:text-amber-200"
                          : "border-[var(--line-soft)] bg-[var(--surface)] text-[var(--ink)]"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold truncate">{item.label}</span>
                      <span className="font-mono text-[9.5px] text-[var(--ink-3)] shrink-0">
                        {item.ts}
                      </span>
                    </div>
                    {item.detail && (
                      <p className="text-[10.5px] text-[var(--ink-2)] break-words">{item.detail}</p>
                    )}
                  </div>
                ))
              )}

              {checks.length > 0 && (
                <div className="pt-2 border-t border-[var(--line-soft)] space-y-1">
                  <div className="text-[10px] font-extrabold uppercase tracking-wider text-[var(--ink-3)] flex items-center gap-1">
                    <ShieldCheck className="h-3.5 w-3.5 text-[#12804a]" />
                    Quality Checks
                  </div>
                  {checks.map((c) => (
                    <div
                      key={c.id}
                      className="flex items-start gap-1.5 text-[10.5px] text-[var(--ink)]"
                    >
                      {c.passed ? (
                        <CheckCircle2 className="h-3.5 w-3.5 text-[#12804a] shrink-0 mt-0.5" />
                      ) : (
                        <XCircle className="h-3.5 w-3.5 text-amber-600 shrink-0 mt-0.5" />
                      )}
                      <span>
                        <strong>{c.label}</strong>{" "}
                        <span className="text-[var(--ink-3)]">({c.detail})</span>
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Output Pane */}
          <div className="lg:col-span-8 rounded-xl border border-[var(--line-mid)] bg-[var(--paper-2)] p-3 flex flex-col gap-2 min-h-[260px] max-h-[480px]">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-1.5 border-b border-[var(--line-soft)]">
              <span className="text-[11px] font-extrabold uppercase tracking-wide text-[var(--ink)] flex items-center gap-1.5">
                <Sparkles className="h-3.5 w-3.5 text-[#12804a]" />
                Overview &amp; Clean Code Output
                {runMeta?.providerLabel && (
                  <span className="rounded-full border border-[var(--line-mid)] bg-[var(--surface)] px-2 py-0.5 font-mono text-[9.5px] font-bold text-[var(--ink-2)]">
                    {runMeta.providerLabel}
                    {runMeta.durationSec ? ` · ${runMeta.durationSec}s` : ""}
                  </span>
                )}
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={!output}
                  onClick={() => void handleCopy()}
                  className="btn press !h-7 !px-2 text-[10.5px] rounded-md inline-flex items-center gap-1 disabled:opacity-40"
                >
                  {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                  {copied ? "Copied" : "Copy"}
                </button>
                <button
                  type="button"
                  disabled={!output}
                  onClick={handleExportMd}
                  className="btn press !h-7 !px-2 text-[10.5px] rounded-md inline-flex items-center gap-1 disabled:opacity-40"
                >
                  <Download className="h-3 w-3" />
                  Export .md
                </button>
              </div>
            </div>

            {errorMsg && (
              <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-800 dark:text-rose-200 font-semibold">
                {errorMsg}
              </div>
            )}

            <div className="overflow-y-auto flex-1 rounded-lg border border-[var(--line-soft)] bg-[var(--surface)] p-3">
              {output ? (
                <pre className="whitespace-pre-wrap break-words font-mono text-[11.5px] leading-relaxed text-[var(--ink)]">
                  {output}
                </pre>
              ) : (
                <div className="h-full min-h-[160px] flex flex-col items-center justify-center text-center gap-1.5 text-[var(--ink-3)]">
                  <Cpu className="h-6 w-6 opacity-40" />
                  <p className="text-xs font-bold">
                    {running
                      ? "Harness plugins running…"
                      : "Pick a preset or enter a prompt to see the structured plan, clean code & verification."}
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
