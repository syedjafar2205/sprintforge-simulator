"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowUp,
  Check,
  CheckCircle2,
  ChevronDown,
  Copy,
  Download,
  KeyRound,
  Loader2,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  Square,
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
  return new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" });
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
      // ignore partial SSE line
    }
  }
  return { events, remainder };
}

/** Render inline **bold** and `code` spans safely without raw HTML injection. */
function renderInlineText(text: string): React.ReactNode[] {
  const tokens = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return tokens.map((tok, i) => {
    if (tok.startsWith("**") && tok.endsWith("**") && tok.length > 4) {
      return (
        <strong key={i} className="font-semibold text-[var(--ink)]">
          {tok.slice(2, -2)}
        </strong>
      );
    }
    if (tok.startsWith("`") && tok.endsWith("`") && tok.length > 2) {
      return (
        <code
          key={i}
          className="rounded bg-[var(--paper-2)] border border-[var(--line-soft)] px-1 py-0.5 font-mono text-[0.88em] text-[var(--ink)]"
        >
          {tok.slice(1, -1)}
        </code>
      );
    }
    return <React.Fragment key={i}>{tok}</React.Fragment>;
  });
}

function CodeBlock({ lang, code }: { lang: string; code: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="my-3 overflow-hidden rounded-xl border border-[var(--line-mid)] bg-[#0f172a] text-slate-100">
      <div className="flex items-center justify-between border-b border-white/10 px-3 py-1.5 text-[10.5px] font-mono text-slate-300">
        <span>{lang || "code"}</span>
        <button
          type="button"
          onClick={async () => {
            await navigator.clipboard.writeText(code);
            setCopied(true);
            setTimeout(() => setCopied(false), 1500);
          }}
          className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] hover:bg-white/10 cursor-pointer"
        >
          {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
          {copied ? "Copied" : "Copy"}
        </button>
      </div>
      <pre className="overflow-x-auto p-3.5 font-mono text-[12px] leading-relaxed">
        <code>{code}</code>
      </pre>
    </div>
  );
}

/** Lightweight safe Markdown renderer for headings, lists, paragraphs, and fenced code blocks. */
function MinimalMarkdown({ text }: { text: string }) {
  const segments = text.split(/(```[\w-]*\n[\s\S]*?```)/g);
  return (
    <div className="space-y-2.5 text-[13.5px] leading-[1.68] text-[var(--ink-2)]">
      {segments.map((seg, idx) => {
        const fence = seg.match(/^```([\w-]*)\n([\s\S]*?)```$/);
        if (fence) {
          return <CodeBlock key={idx} lang={fence[1] || ""} code={fence[2].trimEnd()} />;
        }
        const lines = seg.split(/\r?\n/);
        return (
          <React.Fragment key={idx}>
            {lines.map((raw, lIdx) => {
              const line = raw.trim();
              if (!line) return null;
              if (line.startsWith("### ")) {
                return (
                  <h4 key={lIdx} className="pt-2 text-[13.5px] font-bold text-[var(--ink)]">
                    {renderInlineText(line.slice(4))}
                  </h4>
                );
              }
              if (line.startsWith("## ")) {
                return (
                  <h3 key={lIdx} className="pt-3 text-[15px] font-extrabold text-[var(--ink)]">
                    {renderInlineText(line.slice(3))}
                  </h3>
                );
              }
              if (line.startsWith("# ")) {
                return (
                  <h2 key={lIdx} className="pt-2 text-[16.5px] font-extrabold text-[var(--ink)]">
                    {renderInlineText(line.slice(2))}
                  </h2>
                );
              }
              if (/^[-*]\s+/.test(line)) {
                return (
                  <div key={lIdx} className="flex items-start gap-2 pl-1">
                    <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--accent)]/60" />
                    <span className="min-w-0 flex-1">{renderInlineText(line.replace(/^[-*]\s+/, ""))}</span>
                  </div>
                );
              }
              if (/^\d+\.\s+/.test(line)) {
                const match = line.match(/^(\d+)\.\s+(.*)$/);
                if (match) {
                  return (
                    <div key={lIdx} className="flex items-start gap-2 pl-1">
                      <span className="font-mono text-[11.5px] font-bold text-[var(--accent)] mt-0.5 w-4 shrink-0">
                        {match[1]}.
                      </span>
                      <span className="min-w-0 flex-1">{renderInlineText(match[2])}</span>
                    </div>
                  );
                }
              }
              return (
                <p key={lIdx} className="text-[var(--ink-2)]">
                  {renderInlineText(line)}
                </p>
              );
            })}
          </React.Fragment>
        );
      })}
    </div>
  );
}

const COMPACT_STUDIO_LABELS: Record<string, string> = {
  "rag-blueprint": "Hybrid RAG",
  "sql-api-feature": "SQL + API",
  "debug-agent-loop": "Safe Agent Loop",
};

const COMPACT_INTERVIEW_LABELS: Record<string, string> = {
  "score-answer": "Score My Answer",
  "system-design-drill": "System Design",
  "dsa-ladder": "DSA Hint Ladder",
};

export function RoleLoopHarnessPanel({
  context,
  interviewQuestion,
  interviewAnswer,
  interviewCategory,
}: RoleLoopHarnessPanelProps) {
  const availablePlugins = HARNESS_PLUGINS.filter((p) => p.contexts.includes(context));
  const presets = context === "interview" ? HARNESS_INTERVIEW_PRESETS : HARNESS_STUDIO_PRESETS;
  const labelMap = context === "interview" ? COMPACT_INTERVIEW_LABELS : COMPACT_STUDIO_LABELS;

  const [status, setStatus] = useState<HarnessStatusResponse | null>(null);
  const [selectedPlugins, setSelectedPlugins] = useState<HarnessPluginId[]>(() =>
    availablePlugins.filter((p) => p.defaultEnabled).map((p) => p.id)
  );
  const [preferredProvider, setPreferredProvider] = useState<string>("");
  const [tier, setTier] = useState<"eco" | "architect" | "fast">("eco");
  const [optionsOpen, setOptionsOpen] = useState(false);
  const [traceOpen, setTraceOpen] = useState(false);
  const [prompt, setPrompt] = useState("");

  const [running, setRunning] = useState(false);
  const [trace, setTrace] = useState<TraceItem[]>([]);
  const [checks, setChecks] = useState<HarnessVerificationCheck[]>([]);
  const [output, setOutput] = useState("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [runMeta, setRunMeta] = useState<{
    providerLabel?: string;
    durationSec?: number;
  } | null>(null);
  const [copied, setCopied] = useState(false);

  const abortRef = useRef<AbortController | null>(null);
  const optionsRef = useRef<HTMLDivElement | null>(null);

  const loadStatus = useCallback(async () => {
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
    }
  }, []);

  useEffect(() => {
    void loadStatus();
    const onKeyUpdate = () => void loadStatus();
    window.addEventListener(AI_KEY_UPDATED_EVENT, onKeyUpdate);
    return () => {
      window.removeEventListener(AI_KEY_UPDATED_EVENT, onKeyUpdate);
      abortRef.current?.abort();
    };
  }, [loadStatus]);

  useEffect(() => {
    if (!optionsOpen) return;
    const onDown = (e: MouseEvent) => {
      if (optionsRef.current && !optionsRef.current.contains(e.target as Node)) {
        setOptionsOpen(false);
      }
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [optionsOpen]);

  const pushTrace = useCallback((item: Omit<TraceItem, "id" | "ts">) => {
    setTrace((prev) => [
      ...prev.slice(-40),
      {
        ...item,
        id: `t-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        ts: nowTime(),
      },
    ]);
  }, []);

  const togglePlugin = useCallback((id: HarnessPluginId) => {
    setSelectedPlugins((prev) =>
      prev.includes(id)
        ? prev.length > 1
          ? prev.filter((p) => p !== id)
          : prev
        : [...prev, id]
    );
  }, []);

  const runPrompt = useCallback(
    async (textToRun: string, pluginOverride?: HarnessPluginId[]) => {
      const trimmed = textToRun.trim();
      if (!trimmed || running) return;
      if (!status?.configured) {
        dispatchOpenAiKeyModal();
        return;
      }

      setOptionsOpen(false);
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      const activePlugins = pluginOverride ?? selectedPlugins;
      const startTs = Date.now();
      setRunning(true);
      setErrorMsg(null);
      setOutput("");
      setChecks([]);
      setTrace([]);
      setRunMeta(null);
      setTraceOpen(false);

      pushTrace({ kind: "system", label: `Started · ${tier}` });

      try {
        const res = await fetch("/api/harness/run", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            prompt: trimmed,
            context,
            plugins: activePlugins,
            preferredProvider: preferredProvider || undefined,
            tier,
          }),
          signal: controller.signal,
        });

        if (!res.ok || !res.body) {
          const errData = (await res.json().catch(() => ({}))) as { error?: string };
          throw new Error(errData.error || `Request failed (HTTP ${res.status})`);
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
            } else if (event === "delta" && typeof data.text === "string") {
              setOutput((prev) => prev + data.text);
            } else if (event === "verify" && Array.isArray(data.checks)) {
              setChecks(data.checks as HarnessVerificationCheck[]);
            } else if (event === "done") {
              setRunMeta({
                providerLabel:
                  typeof data.providerLabel === "string" ? data.providerLabel : undefined,
                durationSec: Math.max(1, Math.round((Date.now() - startTs) / 1000)),
              });
            } else if (event === "error") {
              const msg = String(data.message || "Run failed");
              setErrorMsg(msg);
              pushTrace({ kind: "error", label: msg });
            }
          }
        }
      } catch (err) {
        if ((err as Error).name !== "AbortError") {
          const msg = err instanceof Error ? err.message : "Connection failed";
          setErrorMsg(msg);
          pushTrace({ kind: "error", label: msg });
        }
      } finally {
        setRunning(false);
      }
    },
    [context, preferredProvider, pushTrace, running, selectedPlugins, status?.configured, tier]
  );

  const handleReset = useCallback(() => {
    abortRef.current?.abort();
    setRunning(false);
    setOutput("");
    setTrace([]);
    setChecks([]);
    setErrorMsg(null);
    setRunMeta(null);
    setTraceOpen(false);
  }, []);

  const handleExportMd = useCallback(() => {
    if (!output) return;
    const content = `# RoleLoop Harness Report\n\n## Prompt\n\n${prompt}\n\n## Solution\n\n${output}\n`;
    const blob = new Blob([content], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `roleloop-harness-${Date.now()}.md`;
    a.click();
    URL.revokeObjectURL(url);
  }, [output, prompt]);

  const hasResult = Boolean(output || running || errorMsg || trace.length > 0);
  const passedChecks = checks.filter((c) => c.passed).length;

  return (
    <div className="min-h-0 flex-1 overflow-y-auto px-4 py-6 sm:px-6 sm:py-8">
      <div className="mx-auto flex w-full max-w-[780px] flex-col gap-5">
        {/* Clean Welcome Header */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="space-y-0.5">
            <h2 className="flex items-center gap-2 text-lg font-extrabold tracking-tight text-[var(--ink)]">
              <Sparkles className="h-4 w-4 text-[var(--accent)]" />
              {context === "interview" ? "Interview Coach" : "Harness Lab"}
            </h2>
            <p className="text-xs text-[var(--ink-3)]">
              {context === "interview"
                ? "Structured scoring, edge cases & a stronger model answer."
                : "Plan, clean code & verification checks in one calm flow."}
            </p>
          </div>

          <button
            type="button"
            onClick={dispatchOpenAiKeyModal}
            className="inline-flex h-8 items-center gap-1.5 rounded-full border border-[var(--line-soft)] bg-[var(--surface)] px-3 text-[11px] font-bold text-[var(--ink-2)] transition-colors hover:border-[var(--accent)]/40 hover:text-[var(--ink)] cursor-pointer"
          >
            {status?.configured ? (
              <>
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                <span className="capitalize">{status.primaryProvider || "BYOK"}</span>
                <span className="text-[var(--ink-3)]">· {status.keyCount}</span>
              </>
            ) : (
              <>
                <KeyRound className="h-3 w-3" />
                Connect Key
              </>
            )}
          </button>
        </div>

        {/* Single Sleek Composer (matches RoleLoop AI Studio) */}
        <div className="rounded-2xl border border-[var(--line-mid)] bg-[var(--surface)] p-3 shadow-[0_8px_28px_-14px_rgba(15,23,42,0.12)] transition-shadow focus-within:border-[var(--accent)]/50 focus-within:shadow-[0_10px_32px_-12px_rgba(79,70,229,0.18)]">
          <textarea
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            onKeyDown={(e) => {
              if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
                e.preventDefault();
                void runPrompt(prompt);
              }
            }}
            rows={hasResult ? 2 : 3}
            placeholder={
              context === "interview"
                ? "Paste your question or draft answer… (Ctrl+Enter to run)"
                : "Ask for an architecture, clean code, or debugging plan… (Ctrl+Enter to run)"
            }
            className="w-full resize-none bg-transparent px-1.5 pt-1 text-[13.5px] leading-relaxed text-[var(--ink)] placeholder:text-[var(--ink-3)] focus:outline-none"
          />

          <div className="mt-2 flex items-center justify-between gap-2 pt-2 border-t border-[var(--line-soft)]">
            <div className="relative flex items-center gap-1.5" ref={optionsRef}>
              <button
                type="button"
                onClick={() => setOptionsOpen((v) => !v)}
                className="inline-flex h-7.5 items-center gap-1.5 rounded-full border border-[var(--line-soft)] bg-[var(--paper-2)] px-2.5 text-[11px] font-semibold text-[var(--ink-2)] hover:text-[var(--ink)] cursor-pointer"
              >
                <SlidersHorizontal className="h-3 w-3" />
                <span>{tier === "eco" ? "Eco" : tier === "fast" ? "Fast" : "Deep"}</span>
                <span className="text-[var(--ink-3)]">· {selectedPlugins.length}</span>
              </button>

              {context === "interview" && interviewQuestion && (
                <button
                  type="button"
                  onClick={() => {
                    const text = `Question (${interviewCategory || "Technical"}): ${interviewQuestion}\n\nMy Answer:\n${
                      interviewAnswer?.trim() || "(Not drafted yet)"
                    }\n\n${HARNESS_INTERVIEW_PRESETS[0].prompt}`;
                    setPrompt(text);
                  }}
                  className="inline-flex h-7.5 items-center gap-1 rounded-full px-2.5 text-[11px] font-semibold text-[var(--accent)] hover:bg-[var(--accent)]/8 cursor-pointer"
                >
                  Use active question
                </button>
              )}

              {optionsOpen && (
                <div className="absolute left-0 top-9 z-40 w-64 rounded-xl border border-[var(--line-mid)] bg-[var(--surface)] p-3 shadow-xl space-y-3">
                  <div className="space-y-1.5">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--ink-3)]">
                      Speed &amp; Quality
                    </div>
                    <div className="grid grid-cols-3 gap-1 rounded-lg bg-[var(--paper-2)] p-0.5">
                      {(["eco", "fast", "architect"] as const).map((t) => (
                        <button
                          key={t}
                          type="button"
                          onClick={() => setTier(t)}
                          className={`rounded-md py-1 text-[10.5px] font-bold cursor-pointer ${
                            tier === t
                              ? "bg-[var(--surface)] text-[var(--ink)] shadow-xs"
                              : "text-[var(--ink-3)]"
                          }`}
                        >
                          {t === "eco" ? "Eco" : t === "fast" ? "Fast" : "Deep"}
                        </button>
                      ))}
                    </div>
                  </div>

                  {status && status.providers.length > 1 && (
                    <div className="space-y-1">
                      <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--ink-3)]">
                        Provider
                      </div>
                      <select
                        value={preferredProvider}
                        onChange={(e) => setPreferredProvider(e.target.value)}
                        className="h-7.5 w-full rounded-lg border border-[var(--line-soft)] bg-[var(--paper-2)] px-2 text-[11px] font-semibold text-[var(--ink)]"
                      >
                        <option value="">Auto failover</option>
                        {status.providers.map((p) => (
                          <option key={p} value={p}>
                            {p.toUpperCase()}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  <div className="space-y-1.5">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--ink-3)]">
                      Included Checks
                    </div>
                    <div className="flex flex-wrap gap-1">
                      {availablePlugins.map((plugin) => {
                        const active = selectedPlugins.includes(plugin.id);
                        return (
                          <button
                            key={plugin.id}
                            type="button"
                            onClick={() => togglePlugin(plugin.id)}
                            className={`rounded-full border px-2 py-0.5 text-[10.5px] font-semibold cursor-pointer ${
                              active
                                ? "border-[var(--accent)]/40 bg-[var(--accent)]/10 text-[var(--accent)]"
                                : "border-[var(--line-soft)] text-[var(--ink-3)]"
                            }`}
                          >
                            {plugin.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}
            </div>

            <div className="flex items-center gap-1.5">
              {hasResult && !running && (
                <button
                  type="button"
                  onClick={handleReset}
                  title="New run"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-full text-[var(--ink-3)] hover:bg-[var(--paper-2)] hover:text-[var(--ink)] cursor-pointer"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                </button>
              )}
              {running ? (
                <button
                  type="button"
                  onClick={() => {
                    abortRef.current?.abort();
                    setRunning(false);
                  }}
                  className="inline-flex h-8 items-center gap-1 rounded-full bg-rose-600 px-3 text-[11px] font-bold text-white cursor-pointer"
                >
                  <Square className="h-3 w-3" />
                  Stop
                </button>
              ) : (
                <button
                  type="button"
                  disabled={!prompt.trim()}
                  onClick={() => void runPrompt(prompt)}
                  aria-label="Run Harness"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[var(--accent)] text-white shadow-sm transition-transform active:scale-95 disabled:opacity-35 cursor-pointer"
                >
                  <ArrowUp className="h-4 w-4" />
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Quiet 1-click Suggestion Pills (shown when idle) */}
        {!hasResult && (
          <div className="flex flex-wrap items-center gap-2">
            {presets.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => {
                  const nextPrompt =
                    context === "interview" && interviewQuestion
                      ? `Question (${interviewCategory || "Technical"}): ${interviewQuestion}\n\nMy Answer:\n${
                          interviewAnswer?.trim() || "(Not drafted yet)"
                        }\n\n${preset.prompt}`
                      : preset.prompt;
                  setSelectedPlugins(preset.plugins);
                  setPrompt(nextPrompt);
                }}
                className="inline-flex items-center rounded-full border border-[var(--line-soft)] bg-[var(--surface)] px-3 py-1.5 text-[11.5px] font-semibold text-[var(--ink-2)] transition-colors hover:border-[var(--accent)]/40 hover:text-[var(--accent)] cursor-pointer"
              >
                + {labelMap[preset.id] || preset.title}
              </button>
            ))}
          </div>
        )}

        {/* Result Surface (Airy, Single-Column Reading Experience) */}
        {hasResult && (
          <div className="space-y-3">
            {/* Slim Collapsible Status & Verification Bar */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setTraceOpen((v) => !v)}
                className="inline-flex items-center gap-2 rounded-full border border-[var(--line-soft)] bg-[var(--surface)] px-3 py-1 text-[11px] font-semibold text-[var(--ink-2)] hover:border-[var(--line-mid)] cursor-pointer"
              >
                {running ? (
                  <Loader2 className="h-3 w-3 animate-spin text-[var(--accent)]" />
                ) : errorMsg ? (
                  <XCircle className="h-3 w-3 text-rose-500" />
                ) : (
                  <CheckCircle2 className="h-3 w-3 text-emerald-600" />
                )}
                <span>
                  {running
                    ? "Running…"
                    : errorMsg
                      ? "Stopped with error"
                      : `${runMeta?.providerLabel || "Done"}${
                          checks.length > 0 ? ` · ${passedChecks}/${checks.length} verified` : ""
                        }${runMeta?.durationSec ? ` · ${runMeta.durationSec}s` : ""}`}
                </span>
                <ChevronDown
                  className={`h-3 w-3 text-[var(--ink-3)] transition-transform ${
                    traceOpen ? "rotate-180" : ""
                  }`}
                />
              </button>

              {output && (
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={async () => {
                      await navigator.clipboard.writeText(output);
                      setCopied(true);
                      setTimeout(() => setCopied(false), 1500);
                    }}
                    className="inline-flex h-7 items-center gap-1 rounded-full px-2.5 text-[11px] font-semibold text-[var(--ink-3)] hover:bg-[var(--paper-2)] hover:text-[var(--ink)] cursor-pointer"
                  >
                    {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                    {copied ? "Copied" : "Copy"}
                  </button>
                  <button
                    type="button"
                    onClick={handleExportMd}
                    className="inline-flex h-7 items-center gap-1 rounded-full px-2.5 text-[11px] font-semibold text-[var(--ink-3)] hover:bg-[var(--paper-2)] hover:text-[var(--ink)] cursor-pointer"
                  >
                    <Download className="h-3 w-3" />
                    Export
                  </button>
                </div>
              )}
            </div>

            {/* Expanded Trace Drawer (Hidden by default for minimal look) */}
            {traceOpen && (
              <div className="rounded-xl border border-[var(--line-soft)] bg-[var(--paper-2)]/60 p-3 space-y-2 text-[11.5px]">
                {trace.map((item) => (
                  <div key={item.id} className="flex items-center justify-between gap-2">
                    <span
                      className={
                        item.kind === "error"
                          ? "font-semibold text-rose-600"
                          : item.kind === "failover"
                            ? "font-semibold text-amber-700"
                            : "text-[var(--ink-2)]"
                      }
                    >
                      {item.label}
                      {item.detail ? ` — ${item.detail}` : ""}
                    </span>
                    <span className="font-mono text-[10px] text-[var(--ink-3)] shrink-0">
                      {item.ts}
                    </span>
                  </div>
                ))}
                {checks.length > 0 && (
                  <div className="flex flex-wrap gap-2 pt-2 border-t border-[var(--line-soft)]">
                    {checks.map((c) => (
                      <span
                        key={c.id}
                        className="inline-flex items-center gap-1 text-[10.5px] font-semibold text-[var(--ink-2)]"
                      >
                        {c.passed ? (
                          <CheckCircle2 className="h-3 w-3 text-emerald-600" />
                        ) : (
                          <XCircle className="h-3 w-3 text-amber-600" />
                        )}
                        {c.label}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            )}

            {errorMsg && (
              <div className="rounded-xl border border-rose-500/30 bg-rose-500/8 px-4 py-2.5 text-xs font-medium text-rose-700 dark:text-rose-300">
                {errorMsg}
              </div>
            )}

            {output && (
              <article className="rounded-2xl border border-[var(--line-soft)] bg-[var(--surface)] px-5 py-4 sm:px-6 sm:py-5 shadow-[var(--sh-sm)]">
                <MinimalMarkdown text={output} />
              </article>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
