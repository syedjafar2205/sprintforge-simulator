export type DshContextMode = "studio" | "interview";

export type DshApprovalOutcome = "allowed-once" | "rejected" | "cancelled";

export interface DshWorkerStatus {
  mode?: "direct" | "worker";
  configured: boolean;
  reachable: boolean;
  dshConfigured: boolean;
  hasDeepSeekKey: boolean;
  byokSupported?: boolean;
  profile: string;
  defaultProvider: string;
  defaultModel: string;
  activeRuns: number;
  maxConcurrentRuns: number;
  error?: string;
}

export interface DshTimelineEntry {
  id: string;
  kind: "status" | "tool" | "subagent" | "thinking" | "assistant" | "system" | "error";
  label: string;
  detail?: string;
  ts: string;
}

export interface DshPendingApproval {
  runId: string;
  requestId: string;
  toolName: string;
  callId?: string;
  reason?: string;
  raw?: Record<string, unknown>;
}

export interface DshQuestionOption {
  label: string;
  description?: string;
}

export interface DshQuestionItem {
  id: string;
  question: string;
  options?: DshQuestionOption[];
  detail?: string;
  multiSelect?: boolean;
}

export interface DshPendingQuestion {
  runId: string;
  requestId: string;
  questions: DshQuestionItem[];
}

export interface DshMissionPreset {
  id: string;
  title: string;
  description: string;
  prompt: string;
  planMode?: boolean;
}

export const DSH_STUDIO_MODELS = [
  { id: "deepseek-flash", label: "DeepSeek Flash (Fast · Lowest Cost)" },
  { id: "deepseek-v4-pro", label: "DeepSeek V4 Pro (Deep Coding)" },
] as const;

export const DSH_STUDIO_PRESETS: DshMissionPreset[] = [
  {
    id: "agent-architecture",
    title: "Design a Production RAG Agent",
    description: "Plan chunking, retrieval, guardrails & evals with a clean TypeScript skeleton.",
    prompt:
      "Design a production-ready Hybrid RAG agent architecture for a student Q&A tool in Next.js + TypeScript. Produce a concise overview diagram in text, clean core module interfaces, retrieval + citation logic, and 3 unit tests.",
    planMode: true,
  },
  {
    id: "tool-calling-debug",
    title: "Debug Tool-Calling Loop",
    description: "Spot infinite retry bugs, schema mismatches, and add safe timeout handling.",
    prompt:
      "Write a clean, safe TypeScript tool-calling loop with Zod validation, bounded retries, per-tool timeouts, and plain-English step tracing so students can visualize every agent decision.",
    planMode: false,
  },
  {
    id: "prompt-firewall",
    title: "Build Prompt Injection Firewall",
    description: "Defense-in-depth middleware protecting AI workflows from indirect injection.",
    prompt:
      "Build a lightweight TypeScript prompt-injection screening middleware for an AI Agent Studio. Include input heuristics, tool allow-listing, structured threat scoring, and example attack/benign test cases.",
    planMode: true,
  },
];

export const DSH_INTERVIEW_PRESETS: DshMissionPreset[] = [
  {
    id: "live-code-review",
    title: "Live Answer Coach",
    description: "Score your current interview answer on clarity, edge cases & depth.",
    prompt:
      "Evaluate my interview answer strictly like a senior hiring engineer. Give a score out of 10 across Clarity, Technical Depth, and Edge Cases, highlight missing concepts, then give a crisp 60-second stronger model answer.",
    planMode: false,
  },
  {
    id: "system-design-drill",
    title: "System Design Deep Dive",
    description: "Walk through requirements, bottlenecks, scaling & trade-offs.",
    prompt:
      "Run a structured system design walkthrough for a real-time notification service handling 50k writes/sec. Ask clarifying trade-offs, present a clear component overview, and highlight failure modes interviewers probe.",
    planMode: true,
  },
  {
    id: "dsa-hint-ladder",
    title: "DSA Hint Ladder",
    description: "Explain optimal intuition, time/space complexity & clean code.",
    prompt:
      "Explain how to solve 'LRU Cache in O(1)' using a progressive hint ladder: naive approach, key insight, clean TypeScript implementation, complexity proof, and 3 common interview pitfalls.",
    planMode: false,
  },
];

/**
 * Convert a raw DeepSeek Harness `session.event` envelope into a clean student-facing
 * timeline entry plus any assistant text chunk to append to the output pane.
 */
export function summarizeDshSessionEvent(
  payload: Record<string, unknown>
): { entry: DshTimelineEntry | null; assistantText?: string } {
  const ts = new Date().toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
  const ev =
    payload.event && typeof payload.event === "object"
      ? (payload.event as Record<string, unknown>)
      : payload;
  const type = typeof ev.type === "string" ? ev.type : "";
  const id = `ev-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

  if (type === "assistant/message" || type === "assistant_message" || type === "message/assistant") {
    const text = extractTextFromContent(ev.content ?? ev.message ?? ev.text);
    if (text) {
      return {
        entry: {
          id,
          kind: "assistant",
          label: "Drafted response",
          detail: text.slice(0, 140),
          ts,
        },
        assistantText: text,
      };
    }
  }

  if (type.includes("tool") && (type.includes("call") || type.includes("start"))) {
    const toolName =
      typeof ev.toolName === "string"
        ? ev.toolName
        : typeof ev.name === "string"
          ? ev.name
          : "tool";
    return {
      entry: {
        id,
        kind: "tool",
        label: `Called tool: ${toolName}`,
        detail: summarizeJsonSnippet(ev.args ?? ev.input),
        ts,
      },
    };
  }

  if (type.includes("tool") && (type.includes("result") || type.includes("end") || type.includes("done"))) {
    const toolName =
      typeof ev.toolName === "string"
        ? ev.toolName
        : typeof ev.name === "string"
          ? ev.name
          : "tool";
    return {
      entry: {
        id,
        kind: "tool",
        label: `Tool finished: ${toolName}`,
        ts,
      },
    };
  }

  if (type.includes("reason") || type.includes("think")) {
    return {
      entry: {
        id,
        kind: "thinking",
        label: "Reasoning step completed",
        ts,
      },
    };
  }

  if (type === "turn/end" || type === "turn_end") {
    const reason =
      typeof ev.reason === "string"
        ? ev.reason
        : typeof ev.finishReason === "string"
          ? ev.finishReason
          : "completed";
    return {
      entry: {
        id,
        kind: "status",
        label: `Turn ended (${reason})`,
        ts,
      },
    };
  }

  if (type.includes("error")) {
    const message =
      typeof ev.message === "string"
        ? ev.message
        : typeof ev.error === "string"
          ? ev.error
          : "Runtime reported an error";
    return {
      entry: {
        id,
        kind: "error",
        label: "Step error",
        detail: message,
        ts,
      },
    };
  }

  if (type) {
    return {
      entry: {
        id,
        kind: "system",
        label: type.replace(/[/_]/g, " "),
        ts,
      },
    };
  }

  return { entry: null };
}

function extractTextFromContent(raw: unknown): string {
  if (typeof raw === "string") return raw;
  if (Array.isArray(raw)) {
    const parts: string[] = [];
    for (const block of raw) {
      if (typeof block === "string") {
        parts.push(block);
      } else if (block && typeof block === "object") {
        const obj = block as Record<string, unknown>;
        if (obj.type === "text" && typeof obj.text === "string") {
          parts.push(obj.text);
        }
      }
    }
    return parts.join("\n").trim();
  }
  if (raw && typeof raw === "object") {
    const obj = raw as Record<string, unknown>;
    if (typeof obj.text === "string") return obj.text;
    if (obj.content !== undefined) return extractTextFromContent(obj.content);
  }
  return "";
}

function summarizeJsonSnippet(value: unknown): string | undefined {
  if (value === undefined || value === null) return undefined;
  try {
    const str = typeof value === "string" ? value : JSON.stringify(value);
    return str.length > 140 ? `${str.slice(0, 140)}…` : str;
  } catch {
    return undefined;
  }
}
