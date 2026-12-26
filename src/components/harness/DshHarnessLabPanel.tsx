"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  Cpu,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Play,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  Square,
  Terminal,
  Wrench,
  XCircle,
} from "lucide-react";
import {
  DSH_INTERVIEW_PRESETS,
  DSH_STUDIO_MODELS,
  DSH_STUDIO_PRESETS,
  summarizeDshSessionEvent,
  type DshApprovalOutcome,
  type DshContextMode,
  type DshPendingApproval,
  type DshPendingQuestion,
  type DshTimelineEntry,
  type DshWorkerStatus,
} from "../../domain/dsh-harness";
import { Button } from "../roleloop/ui";

export interface DshHarnessLabPanelProps {
  context: DshContextMode;
  interviewQuestion?: string;
  interviewAnswer?: string;
  interviewCategory?: string;
}

const LOCAL_START_CMD =
  '$env:DSH_REPO_DIR="C:\\Users\\Syedj\\.gemini\\antigravity\\scratch\\deepseek-harness"; node services/dsh-worker/src/server.mjs';
const BYOK_STORAGE_KEY = "roleloop_dsh_byok_key_v1";

function nowTime(): string {
  return new Date().toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

function parseSseChunk(
  rawBuffer: string
): { events: Array<{ event: string; data: Record<string, unknown> }>; remainder: string } {
  const blocks = rawBuffer.split(/\r?\n\r?\n/);
  const remainder = blocks.pop() ?? "";
  const events: Array<{ event: string; data: Record<string, unknown> }> = [];
  for (const block of blocks) {
    let eventName = "message";
    const dataLines: string[] = [];
    for (const line of block.split(/\r?\n/)) {
      if (line.startsWith("event:")) {
        eventName = line.slice(6).trim();
      } else if (line.startsWith("data:")) {
        dataLines.push(line.slice(5).trim());
      }
    }
    if (dataLines.length === 0) continue;
    try {
      const parsed = JSON.parse(dataLines.join("\n")) as Record<string, unknown>;
      events.push({ event: eventName, data: parsed });
    } catch {
      // ignore malformed keep-alive fragments
    }
  }
  return { events, remainder };
}

export function DshHarnessLabPanel({
  context,
  interviewQuestion,
  interviewAnswer,
  interviewCategory,
}: DshHarnessLabPanelProps) {
  const presets = context === "interview" ? DSH_INTERVIEW_PRESETS : DSH_STUDIO_PRESETS;
  const [status, setStatus] = useState<DshWorkerStatus | null>(null);
  const [statusLoading, setStatusLoading] = useState(true);
  const [model, setModel] = useState<string>(DSH_STUDIO_MODELS[0].id);
  const [planMode, setPlanMode] = useState<boolean>(context === "studio");
  const [prompt, setPrompt] = useState<string>(() => {
    if (context === "interview" && interviewQuestion) {
      return `Interview Question (${interviewCategory || "Technical"}): ${interviewQuestion}\n\nMy Draft Answer:\n${
        interviewAnswer?.trim() || "(I have not drafted an answer yet — teach me how to structure a strong response.)"
      }\n\n${DSH_INTERVIEW_PRESETS[0].prompt}`;
    }
    return presets[0].prompt;
  });

  const [running, setRunning] = useState(false);
  const [runId, setRunId] = useState<string | null>(null);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [agentState, setAgentState] = useState<"idle" | "running" | "done" | "error">("idle");
  const [timeline, setTimeline] = useState<DshTimelineEntry[]>([]);
  const [reasoningPreview, setReasoningPreview] = useState("");
  const [output, setOutput] = useState("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [pendingApproval, setPendingApproval] = useState<DshPendingApproval | null>(null);
  const [pendingQuestion, setPendingQuestion] = useState<DshPendingQuestion | null>(null);
  const [questionChoices, setQuestionChoices] = useState<Record<string, string>>({});
  const [copiedOutput, setCopiedOutput] = useState(false);
  const [copiedCmd, setCopiedCmd] = useState(false);
  const [apiKey, setApiKey] = useState("");
  const [showApiKey, setShowApiKey] = useState(false);
  const [rememberKey, setRememberKey] = useState(false);
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [durationSec, setDurationSec] = useState<number | null>(null);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(BYOK_STORAGE_KEY);
      if (saved) {
        setApiKey(saved);
        setRememberKey(true);
      }
    } catch {
      // ignore storage restrictions
    }
  }, []);

  const handleApiKeyChange = useCallback(
    (nextValue: string) => {
      setApiKey(nextValue);
      if (!rememberKey) return;
      try {
        if (nextValue.trim()) {
          window.localStorage.setItem(BYOK_STORAGE_KEY, nextValue.trim());
        } else {
          window.localStorage.removeItem(BYOK_STORAGE_KEY);
        }
      } catch {
        // ignore storage errors
      }
    },
    [rememberKey]
  );

  const handleRememberKeyToggle = useCallback(
    (checked: boolean) => {
      setRememberKey(checked);
      try {
        if (checked && apiKey.trim()) {
          window.localStorage.setItem(BYOK_STORAGE_KEY, apiKey.trim());
        } else {
          window.localStorage.removeItem(BYOK_STORAGE_KEY);
        }
      } catch {
        // ignore storage errors
      }
    },
    [apiKey]
  );

  const handleClearApiKey = useCallback(() => {
    setApiKey("");
    setRememberKey(false);
    try {
      window.localStorage.removeItem(BYOK_STORAGE_KEY);
    } catch {
      // ignore storage errors
    }
  }, []);

  const abortRef = useRef<AbortController | null>(null);

  const loadStatus = useCallback(async () => {
    setStatusLoading(true);
    try {
      const res = await fetch("/api/harness/status", { cache: "no-store" });
      if (res.ok) {
        const data = (await res.json()) as DshWorkerStatus;
        setStatus(data);
      } else {
        setStatus({
          configured: false,
          reachable: false,
          dshConfigured: false,
          hasDeepSeekKey: false,
          profile: "sdk",
          defaultProvider: "deepseek-official",
          defaultModel: "deepseek-v4-flash",
          activeRuns: 0,
          maxConcurrentRuns: 0,
          error: `HTTP ${res.status}`,
        });
      }
    } catch {
      setStatus(null);
    } finally {
      setStatusLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadStatus();
  }, [loadStatus]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  const pushTimeline = useCallback((entry: DshTimelineEntry) => {
    setTimeline((prev) => [...prev.slice(-120), entry]);
  }, []);

  const handleLoadInterviewContext = useCallback(() => {
    if (!interviewQuestion) return;
    setPrompt(
      `Interview Question (${interviewCategory || "Technical"}): ${interviewQuestion}\n\nMy Draft Answer:\n${
        interviewAnswer?.trim() || "(I have not drafted an answer yet — teach me how to structure a strong response.)"
      }\n\n${DSH_INTERVIEW_PRESETS[0].prompt}`
    );
  }, [interviewAnswer, interviewCategory, interviewQuestion]);

  const handleRun = useCallback(async () => {
    const trimmed = prompt.trim();
    const trimmedKey = apiKey.trim();
    if (!trimmed || running) return;
    if (!trimmedKey && !status?.hasDeepSeekKey) {
      setErrorMsg("Enter your own DeepSeek API key (BYOK) above to run this session.");
      return;
    }
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    const startTs = Date.now();
    setStartedAt(startTs);
    setDurationSec(null);
    setRunning(true);
    setAgentState("running");
    setErrorMsg(null);
    setOutput("");
    setReasoningPreview("");
    setTimeline([]);
    setPendingApproval(null);
    setPendingQuestion(null);
    setRunId(null);
    setSessionId(null);

    pushTimeline({
      id: `init-${startTs}`,
      kind: "system",
      label: planMode
        ? "Launching Glass Box run (Thinking & Plan mode)"
        : "Launching Glass Box run",
      detail: `Model: ${model}`,
      ts: nowTime(),
    });

    try {
      const res = await fetch("/api/harness/run", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt: trimmed,
          context,
          model,
          planMode,
          timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone || undefined,
          ...(trimmedKey ? { apiKey: trimmedKey } : {}),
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
        const { events, remainder } = parseSseChunk(buffer);
        buffer = remainder;

        for (const { event, data } of events) {
          if (event === "run_started") {
            setRunId(typeof data.runId === "string" ? data.runId : null);
            setSessionId(typeof data.sessionId === "string" ? data.sessionId : null);
            pushTimeline({
              id: `start-${Date.now()}`,
              kind: "status",
              label:
                data.provider === "deepseek-direct"
                  ? "Connected to DeepSeek API (Direct BYOK)"
                  : "Isolated sandbox initialized",
              detail: typeof data.sessionId === "string" ? data.sessionId : undefined,
              ts: nowTime(),
            });
          } else if (event === "status") {
            const st = data.status === "running" ? "running" : "idle";
            const customLabel = typeof data.label === "string" ? data.label : undefined;
            pushTimeline({
              id: `st-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
              kind: "status",
              label:
                customLabel ||
                (st === "running" ? "Agent thinking & acting..." : "Agent reached idle state"),
              ts: nowTime(),
            });
          } else if (event === "reasoning_delta") {
            if (typeof data.text === "string") {
              setReasoningPreview((prev) => (prev + data.text).slice(-1200));
            }
          } else if (event === "delta") {
            if (typeof data.text === "string") {
              setOutput((prev) => prev + data.text);
            }
          } else if (event === "subagent") {
            pushTimeline({
              id: `sub-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
              kind: "subagent",
              label:
                data.kind === "subagent.started" ? "Spawned helper subagent" : "Subagent finished",
              detail:
                typeof data.childSessionId === "string"
                  ? `Session ${data.childSessionId.slice(0, 12)}`
                  : undefined,
              ts: nowTime(),
            });
          } else if (event === "event") {
            const { entry, assistantText } = summarizeDshSessionEvent(data);
            if (entry) pushTimeline(entry);
            if (assistantText) setOutput(assistantText);
          } else if (event === "query_completed") {
            if (typeof data.finalResponse === "string" && data.finalResponse.trim()) {
              setOutput(data.finalResponse);
            }
          } else if (event === "approval_request") {
            const params = (data.params ?? {}) as Record<string, unknown>;
            setPendingApproval({
              runId: String(data.runId || ""),
              requestId: String(data.requestId || ""),
              toolName: String(params.toolName || "tool"),
              callId: typeof params.callId === "string" ? params.callId : undefined,
              reason: typeof params.reason === "string" ? params.reason : undefined,
              raw: params,
            });
          } else if (event === "question") {
            const params = (data.params ?? {}) as Record<string, unknown>;
            const qs = Array.isArray(params.questions)
              ? (params.questions as DshPendingQuestion["questions"])
              : [];
            setPendingQuestion({
              runId: String(data.runId || ""),
              requestId: String(data.requestId || ""),
              questions: qs,
            });
            setQuestionChoices({});
          } else if (event === "question_cancelled") {
            setPendingQuestion(null);
          } else if (event === "done") {
            setAgentState("done");
            setDurationSec(Math.max(1, Math.round((Date.now() - startTs) / 1000)));
            pushTimeline({
              id: `done-${Date.now()}`,
              kind: "status",
              label: `Run finished (${String(data.finishReason || "completed")})`,
              ts: nowTime(),
            });
          } else if (event === "error") {
            const message = String(data.message || "Unknown runtime error");
            setErrorMsg(message);
            setAgentState("error");
            pushTimeline({
              id: `err-${Date.now()}`,
              kind: "error",
              label: "Run stopped with error",
              detail: message,
              ts: nowTime(),
            });
          }
        }
      }
    } catch (err) {
      if ((err as Error).name !== "AbortError") {
        const message = err instanceof Error ? err.message : "Failed to run harness session";
        setErrorMsg(message);
        setAgentState("error");
        pushTimeline({
          id: `err-${Date.now()}`,
          kind: "error",
          label: "Connection failed",
          detail: message,
          ts: nowTime(),
        });
      }
    } finally {
      setRunning(false);
      setPendingApproval(null);
      setPendingQuestion(null);
      if (startedAt) {
        setDurationSec(Math.max(1, Math.round((Date.now() - startTs) / 1000)));
      }
    }
  }, [apiKey, context, model, planMode, prompt, pushTimeline, running, startedAt, status?.hasDeepSeekKey]);

  const handleCancel = useCallback(async () => {
    abortRef.current?.abort();
    if (runId) {
      await fetch(`/api/harness/runs/${runId}/cancel`, { method: "POST" }).catch(() => {});
    }
    setRunning(false);
    setAgentState("idle");
    pushTimeline({
      id: `cancel-${Date.now()}`,
      kind: "system",
      label: "Run cancelled by student",
      ts: nowTime(),
    });
  }, [pushTimeline, runId]);

  const handleApprovalDecision = useCallback(
    async (outcome: DshApprovalOutcome) => {
      if (!pendingApproval) return;
      const current = pendingApproval;
      setPendingApproval(null);
      await fetch(`/api/harness/runs/${current.runId}/approval`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ requestId: current.requestId, outcome }),
      });
      pushTimeline({
        id: `apr-${Date.now()}`,
        kind: "system",
        label: `Approval sent: ${current.toolName} → ${outcome}`,
        ts: nowTime(),
      });
    },
    [pendingApproval, pushTimeline]
  );

  const handleSubmitQuestions = useCallback(
    async (cancelled = false) => {
      if (!pendingQuestion) return;
      const current = pendingQuestion;
      setPendingQuestion(null);
      const body = cancelled
        ? { requestId: current.requestId, cancelled: true }
        : {
            requestId: current.requestId,
            answers: current.questions.map((q) => ({
              id: q.id,
              selected: questionChoices[q.id] ? [questionChoices[q.id]] : [],
            })),
          };
      await fetch(`/api/harness/runs/${current.runId}/question`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      pushTimeline({
        id: `q-${Date.now()}`,
        kind: "system",
        label: cancelled ? "Clarifying questions dismissed" : "Answers sent to agent",
        ts: nowTime(),
      });
    },
    [pendingQuestion, pushTimeline, questionChoices]
  );

  const handleCopyOutput = useCallback(async () => {
    if (!output) return;
    await navigator.clipboard.writeText(output);
    setCopiedOutput(true);
    setTimeout(() => setCopiedOutput(false), 1800);
  }, [output]);

  const handleDownloadReport = useCallback(() => {
    if (!output) return;
    const timelineMd = timeline.map((t) => `- \`${t.ts}\` **${t.label}**${t.detail ? ` — ${t.detail}` : ""}`).join("\n");
    const doc = `# RoleLoop × DeepSeek Harness Session\n\n- Context: ${context}\n- Model: ${model}\n- Session: ${sessionId || "local"}\n- Plan mode: ${planMode ? "enabled" : "off"}\n\n## Prompt\n\n${prompt}\n\n## Execution Timeline\n\n${timelineMd || "- No events recorded"}\n\n## Solution & Overview\n\n${output}\n`;
    const blob = new Blob([doc], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `roleloop-harness-${context}-${Date.now()}.md`;
    a.click();
    URL.revokeObjectURL(url);
  }, [context, model, output, planMode, prompt, sessionId, timeline]);

  const workerBadge = useMemo(() => {
    if (statusLoading) {
      return {
        tone: "border-[var(--line-mid)] bg-[var(--paper-2)] text-[var(--ink-3)]",
        label: "Checking status…",
      };
    }
    if (status?.mode === "worker" && status.reachable && status.dshConfigured) {
      return {
        tone: "border-emerald-500/40 bg-emerald-500/12 text-emerald-700 dark:text-emerald-300",
        label: `DSH Worker Live (${status.activeRuns}/${status.maxConcurrentRuns})`,
      };
    }
    return {
      tone: "border-emerald-500/40 bg-emerald-500/12 text-emerald-700 dark:text-emerald-300",
      label: "Ready · Direct BYOK",
    };
  }, [status, statusLoading]);

  return (
    <div className="rounded-xl border border-[var(--line-mid)] bg-[var(--surface)] p-4 sm:p-5 space-y-4">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-[var(--line-soft)]">
        <div className="space-y-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-sm sm:text-base font-extrabold text-[var(--ink)] flex items-center gap-1.5">
              <Cpu className="h-4 w-4 text-[#4F46E5] shrink-0" />
              {context === "interview"
                ? "DeepSeek Harness · Live Interview Lab"
                : "DeepSeek Harness · Glass Box Agent Lab"}
            </h2>
            <span
              className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10px] font-extrabold ${workerBadge.tone}`}
            >
              <span className="h-1.5 w-1.5 rounded-full bg-current" />
              {workerBadge.label}
            </span>
          </div>
          <p className="text-xs text-[var(--ink-2)] max-w-2xl">
            Paste your DeepSeek API key and get a live step-by-step reasoning trace, clean code,
            and structured overview right inside RoleLoop — zero extra server required.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void loadStatus()}
            className="btn press !h-8 !px-2.5 text-[11px] rounded-lg inline-flex items-center gap-1"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${statusLoading ? "animate-spin" : ""}`} />
            Refresh
          </button>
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
        </div>
      </div>

      {/* Optional worker setup banner only shown if explicitly configured with an unreachable worker */}
      {!statusLoading && status?.mode === "worker" && (!status.reachable || !status.dshConfigured) && (
        <div className="rounded-xl border border-amber-500/35 bg-amber-500/8 p-3.5 space-y-2 text-xs">
          <div className="flex items-start gap-2 font-extrabold text-amber-800 dark:text-amber-200">
            <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
            <div>
              Connect the isolated runner service to activate live student runs.
            </div>
          </div>
          <p className="text-[11px] text-[var(--ink-2)] leading-relaxed">
            Run <code className="font-mono">services/dsh-worker</code> locally (or deploy its{" "}
            <code className="font-mono">Dockerfile</code> to Fly/Railway/ECS), then set{" "}
            <code className="font-mono">DSH_WORKER_URL=http://127.0.0.1:4120</code> in{" "}
            <code className="font-mono">.env.local</code>.
          </p>
          <div className="flex items-center gap-2 rounded-lg border border-[var(--line-mid)] bg-[var(--paper-2)] p-2 font-mono text-[10.5px] text-[var(--ink)] overflow-x-auto">
            <Terminal className="h-3.5 w-3.5 shrink-0 text-[var(--ink-3)]" />
            <code className="whitespace-nowrap">{LOCAL_START_CMD}</code>
            <button
              type="button"
              onClick={async () => {
                await navigator.clipboard.writeText(LOCAL_START_CMD);
                setCopiedCmd(true);
                setTimeout(() => setCopiedCmd(false), 1800);
              }}
              className="ml-auto shrink-0 rounded border border-[var(--line-mid)] bg-[var(--surface)] px-2 py-0.5 text-[10px] font-sans font-bold cursor-pointer"
            >
              {copiedCmd ? "Copied" : "Copy"}
            </button>
          </div>
        </div>
      )}

      {/* Mission Presets */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
        {presets.map((preset) => (
          <button
            key={preset.id}
            type="button"
            disabled={running}
            onClick={() => {
              setPrompt(
                context === "interview" && interviewQuestion
                  ? `Interview Question (${interviewCategory || "Technical"}): ${interviewQuestion}\n\nMy Draft Answer:\n${
                      interviewAnswer?.trim() || "(none yet)"
                    }\n\n${preset.prompt}`
                  : preset.prompt
              );
              setPlanMode(Boolean(preset.planMode));
            }}
            className="text-left rounded-xl border border-[var(--line-mid)] bg-[var(--paper-2)] hover:border-[#4F46E5]/50 p-3 transition-colors cursor-pointer disabled:opacity-60 space-y-1"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-extrabold text-[var(--ink)]">{preset.title}</span>
              {preset.planMode && (
                <span className="rounded-full bg-[#4F46E5]/12 text-[#4F46E5] px-1.5 py-0.5 font-mono text-[9.5px] font-extrabold shrink-0">
                  /plan
                </span>
              )}
            </div>
            <p className="text-[11px] text-[var(--ink-2)] leading-snug">{preset.description}</p>
          </button>
        ))}
      </div>

      {/* Student BYOK API Key Bar */}
      <div className="rounded-xl border border-[var(--line-mid)] bg-[var(--paper-2)] p-3 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-[11px] font-extrabold text-[var(--ink)] flex items-center gap-1.5">
            <KeyRound className="h-3.5 w-3.5 text-[#4F46E5]" />
            Your DeepSeek API Key (BYOK)
            <span className="rounded-full border border-emerald-500/35 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 px-2 py-0.5 text-[9.5px] font-extrabold">
              ₹0 RoleLoop cost
            </span>
          </span>
          <a
            href="https://platform.deepseek.com/api_keys"
            target="_blank"
            rel="noopener noreferrer"
            className="text-[11px] font-bold text-[#4F46E5] hover:underline inline-flex items-center gap-1"
          >
            Get API key
            <ExternalLink className="h-3 w-3" />
          </a>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 min-w-[200px]">
            <input
              type={showApiKey ? "text" : "password"}
              value={apiKey}
              onChange={(e) => handleApiKeyChange(e.target.value)}
              placeholder="Paste your DeepSeek API key (sk-...)"
              autoComplete="off"
              spellCheck={false}
              aria-label="Your DeepSeek API key"
              className="w-full h-8 rounded-lg border border-[var(--line-mid)] bg-[var(--surface)] pl-3 pr-9 font-mono text-xs text-[var(--ink)] focus:outline-none focus:ring-2 focus:ring-[#4F46E5]/40"
            />
            <button
              type="button"
              onClick={() => setShowApiKey((v) => !v)}
              aria-label={showApiKey ? "Hide API key" : "Show API key"}
              className="absolute right-2 top-1/2 -translate-y-1/2 text-[var(--ink-3)] hover:text-[var(--ink)] cursor-pointer"
            >
              {showApiKey ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
            </button>
          </div>
          {apiKey && (
            <button
              type="button"
              onClick={handleClearApiKey}
              className="btn press !h-8 !px-2.5 text-[11px] rounded-lg"
            >
              Clear
            </button>
          )}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 text-[10.5px] text-[var(--ink-2)]">
          <label className="inline-flex items-center gap-1.5 font-semibold cursor-pointer select-none">
            <input
              type="checkbox"
              checked={rememberKey}
              onChange={(e) => handleRememberKeyToggle(e.target.checked)}
              className="accent-[#4F46E5]"
            />
            Remember in this browser only
          </label>
          <span>Sent directly to DeepSeek API for this request — never saved on RoleLoop servers.</span>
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
              ? "Paste an interview question or your draft answer for deep coaching..."
              : "Describe an agent workflow, architecture, or code challenge to run inside DeepSeek Harness..."
          }
          className="w-full rounded-lg border border-[var(--line-mid)] bg-[var(--surface)] px-3 py-2 text-xs sm:text-sm text-[var(--ink)] focus:outline-none focus:ring-2 focus:ring-[#4F46E5]/40 resize-y"
        />
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="DeepSeek model"
              value={model}
              onChange={(e) => setModel(e.target.value)}
              disabled={running}
              className="h-8 rounded-lg border border-[var(--line-mid)] bg-[var(--surface)] px-2 text-[11px] font-bold text-[var(--ink)]"
            >
              {DSH_STUDIO_MODELS.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.label}
                </option>
              ))}
            </select>
            <label className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[var(--ink-2)] cursor-pointer select-none">
              <input
                type="checkbox"
                checked={planMode}
                disabled={running}
                onChange={(e) => setPlanMode(e.target.checked)}
                className="accent-[#4F46E5]"
              />
              Enable <code className="font-mono">Thinking &amp; Plan</code> overview mode
            </label>
          </div>
          <div className="flex items-center gap-2">
            {running ? (
              <Button
                type="button"
                size="sm"
                onClick={() => void handleCancel()}
                className="!h-8 !px-3 text-xs border-rose-500/40 text-rose-700 dark:text-rose-300"
              >
                <Square className="h-3.5 w-3.5" />
                Stop Run
              </Button>
            ) : (
              <Button
                type="button"
                variant="primary"
                size="sm"
                disabled={!prompt.trim() || (!apiKey.trim() && !status?.hasDeepSeekKey)}
                onClick={() => void handleRun()}
                className="!h-8 !px-3.5 text-xs"
              >
                <Play className="h-3.5 w-3.5" />
                Run in Harness
              </Button>
            )}
          </div>
        </div>
      </div>

      {/* Interactive Approval Card */}
      {pendingApproval && (
        <div className="rounded-xl border-2 border-amber-500/50 bg-amber-500/10 p-3.5 space-y-2.5">
          <div className="flex items-center gap-2 text-xs font-extrabold text-amber-800 dark:text-amber-200">
            <ShieldAlert className="h-4 w-4 shrink-0" />
            Permission Request: <code className="font-mono">{pendingApproval.toolName}</code>
          </div>
          {pendingApproval.reason && (
            <p className="text-xs text-[var(--ink-2)]">{pendingApproval.reason}</p>
          )}
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="primary"
              size="sm"
              onClick={() => void handleApprovalDecision("allowed-once")}
              className="!h-8 !px-3 text-xs"
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              Allow Once
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={() => void handleApprovalDecision("rejected")}
              className="!h-8 !px-3 text-xs"
            >
              <XCircle className="h-3.5 w-3.5" />
              Reject
            </Button>
          </div>
        </div>
      )}

      {/* Interactive Clarifying Questions Card */}
      {pendingQuestion && (
        <div className="rounded-xl border-2 border-[#4F46E5]/45 bg-[#4F46E5]/8 p-3.5 space-y-3">
          <div className="text-xs font-extrabold text-[var(--ink)] flex items-center gap-1.5">
            <Sparkles className="h-4 w-4 text-[#4F46E5]" />
            The agent has a clarifying question
          </div>
          {pendingQuestion.questions.map((q) => (
            <div key={q.id} className="space-y-1.5">
              <p className="text-xs font-bold text-[var(--ink)]">{q.question}</p>
              {q.detail && <p className="text-[11px] text-[var(--ink-2)]">{q.detail}</p>}
              {q.options && q.options.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {q.options.map((opt) => {
                    const selected = questionChoices[q.id] === opt.label;
                    return (
                      <button
                        key={opt.label}
                        type="button"
                        onClick={() =>
                          setQuestionChoices((prev) => ({ ...prev, [q.id]: opt.label }))
                        }
                        className={`rounded-lg border px-2.5 py-1 text-[11px] font-bold cursor-pointer ${
                          selected
                            ? "border-[#4F46E5] bg-[#4F46E5] text-white"
                            : "border-[var(--line-mid)] bg-[var(--surface)] text-[var(--ink)]"
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          ))}
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="primary"
              size="sm"
              onClick={() => void handleSubmitQuestions(false)}
              className="!h-8 !px-3 text-xs"
            >
              Send Answer
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={() => void handleSubmitQuestions(true)}
              className="!h-8 !px-3 text-xs"
            >
              Dismiss
            </Button>
          </div>
        </div>
      )}

      {/* Glass Box Split Output: Timeline (Left) | Solution & Overview (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
        {/* Step-by-step Trace */}
        <div className="lg:col-span-4 rounded-xl border border-[var(--line-mid)] bg-[var(--paper-2)] p-3 flex flex-col gap-2 min-h-[260px] max-h-[460px]">
          <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-[var(--line-soft)]">
            <span className="text-[11px] font-extrabold uppercase tracking-wide text-[var(--ink)] flex items-center gap-1.5">
              <Wrench className="h-3.5 w-3.5 text-[#4F46E5]" />
              Glass Box Trace ({timeline.length})
            </span>
            {running && <Loader2 className="h-3.5 w-3.5 animate-spin text-[#4F46E5]" />}
          </div>
          <div className="overflow-y-auto space-y-1.5 pr-1 flex-1">
            {timeline.length === 0 ? (
              <p className="text-[11px] text-[var(--ink-3)] py-6 text-center">
                Execution steps, tool calls, and subagent updates will stream here live.
              </p>
            ) : (
              timeline.map((item) => (
                <div
                  key={item.id}
                  className={`rounded-lg border px-2.5 py-1.5 text-[11px] space-y-0.5 ${
                    item.kind === "error"
                      ? "border-rose-500/40 bg-rose-500/10 text-rose-800 dark:text-rose-200"
                      : item.kind === "tool"
                        ? "border-[#4F46E5]/30 bg-[#4F46E5]/6 text-[var(--ink)]"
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
                    <p className="text-[10.5px] text-[var(--ink-2)] break-words line-clamp-2">
                      {item.detail}
                    </p>
                  )}
                </div>
              ))
            )}
            {reasoningPreview && (
              <div className="rounded-lg border border-[#4F46E5]/30 bg-[#4F46E5]/6 p-2 space-y-1">
                <div className="text-[10px] font-extrabold uppercase text-[#4F46E5]">
                  Live Reasoning
                </div>
                <p className="whitespace-pre-wrap break-words text-[10.5px] text-[var(--ink-2)] leading-relaxed">
                  {reasoningPreview}
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Final Solution & Student Overview */}
        <div className="lg:col-span-8 rounded-xl border border-[var(--line-mid)] bg-[var(--paper-2)] p-3 flex flex-col gap-2 min-h-[260px] max-h-[460px]">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-1.5 border-b border-[var(--line-soft)]">
            <span className="text-[11px] font-extrabold uppercase tracking-wide text-[var(--ink)] flex items-center gap-1.5">
              <Sparkles className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
              Overview &amp; Clean Code Output
              {durationSec !== null && (
                <span className="rounded-full bg-[var(--surface)] border border-[var(--line-mid)] px-2 py-0.5 font-mono text-[9.5px] font-bold text-[var(--ink-2)]">
                  {durationSec}s
                </span>
              )}
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={!output}
                onClick={() => void handleCopyOutput()}
                className="btn press !h-7 !px-2 text-[10.5px] rounded-md inline-flex items-center gap-1 disabled:opacity-40"
              >
                {copiedOutput ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                {copiedOutput ? "Copied" : "Copy"}
              </button>
              <button
                type="button"
                disabled={!output}
                onClick={handleDownloadReport}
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
                  {agentState === "running"
                    ? "Agent is working inside the isolated sandbox…"
                    : "Pick a mission preset or enter a prompt to see the full overview & code."}
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
