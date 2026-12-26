export type HarnessContextMode = "ai_studio" | "interview";

export type HarnessPluginId =
  | "plan"
  | "overview"
  | "clean_code"
  | "edge_cases"
  | "sql_schema"
  | "interview_coach";

export interface HarnessPlugin {
  id: HarnessPluginId;
  label: string;
  shortDesc: string;
  instruction: string;
  contexts: HarnessContextMode[];
  defaultEnabled: boolean;
}

export interface HarnessVerificationCheck {
  id: string;
  label: string;
  passed: boolean;
  detail: string;
}

export interface HarnessStatusResponse {
  configured: boolean;
  keyCount: number;
  providers: string[];
  primaryProvider: string | null;
  activePlugins: HarnessPluginId[];
}

export interface HarnessPreset {
  id: string;
  title: string;
  description: string;
  prompt: string;
  plugins: HarnessPluginId[];
}

export const HARNESS_PLUGINS: HarnessPlugin[] = [
  {
    id: "plan",
    label: "Step Plan",
    shortDesc: "Builds a numbered execution plan before writing code.",
    instruction:
      "Start with a concise numbered Step-by-Step Plan (3–5 steps) explaining the approach before the solution.",
    contexts: ["ai_studio", "interview"],
    defaultEnabled: true,
  },
  {
    id: "overview",
    label: "Plain-English Overview",
    shortDesc: "Explains architecture and trade-offs simply for students.",
    instruction:
      "Include an 'Overview' section in clear plain English explaining what each part does and why this design was chosen.",
    contexts: ["ai_studio", "interview"],
    defaultEnabled: true,
  },
  {
    id: "clean_code",
    label: "Clean Code",
    shortDesc: "Outputs minimal, readable, copy-paste-ready code.",
    instruction:
      "Provide a 'Clean Code' section with minimal, well-typed, readable code and brief comments only where logic is non-obvious.",
    contexts: ["ai_studio", "interview"],
    defaultEnabled: true,
  },
  {
    id: "edge_cases",
    label: "Edge-Case & Security Audit",
    shortDesc: "Checks validation, failure modes, and security risks.",
    instruction:
      "Include an 'Edge Cases & Security Checks' section listing concrete failure modes, validation rules, and how to test them.",
    contexts: ["ai_studio", "interview"],
    defaultEnabled: true,
  },
  {
    id: "sql_schema",
    label: "SQL & API Contract",
    shortDesc: "Adds normalized tables, indexes, and endpoint shapes.",
    instruction:
      "Include normalized PostgreSQL DDL tables, key indexes, and concise request/response JSON contracts for the API.",
    contexts: ["ai_studio"],
    defaultEnabled: false,
  },
  {
    id: "interview_coach",
    label: "Interview Scorer",
    shortDesc: "Scores Clarity, Depth, Edge Cases + gives a stronger answer.",
    instruction:
      "Score the answer out of 10 across Clarity, Technical Depth, and Edge Cases. Call out missing concepts, then write a crisp 60-second stronger model answer.",
    contexts: ["interview"],
    defaultEnabled: true,
  },
];

export const HARNESS_STUDIO_PRESETS: HarnessPreset[] = [
  {
    id: "rag-blueprint",
    title: "Hybrid RAG Agent Blueprint",
    description: "Plan chunking, retrieval, citations & evals with clean TypeScript.",
    prompt:
      "Design a production-ready Hybrid RAG agent for a student Q&A tool in Next.js + TypeScript. Cover retrieval, citations, guardrails, and 3 unit tests.",
    plugins: ["plan", "overview", "clean_code", "edge_cases"],
  },
  {
    id: "sql-api-feature",
    title: "Full-Stack Feature (SQL + API)",
    description: "Schema, indexes, validation & safe error handling in one pass.",
    prompt:
      "Design a multi-tenant student bookmarking & progress tracker feature with PostgreSQL tables, REST API validation in TypeScript/Zod, and edge-case tests.",
    plugins: ["plan", "overview", "sql_schema", "clean_code", "edge_cases"],
  },
  {
    id: "debug-agent-loop",
    title: "Safe Tool-Calling Loop",
    description: "Bounded retries, timeouts, schema validation & step trace.",
    prompt:
      "Write a clean, safe TypeScript tool-calling loop with Zod validation, bounded retries, per-tool timeouts, and plain-English step tracing for students.",
    plugins: ["plan", "overview", "clean_code", "edge_cases"],
  },
];

export const HARNESS_INTERVIEW_PRESETS: HarnessPreset[] = [
  {
    id: "score-answer",
    title: "Score & Upgrade My Answer",
    description: "Strict senior-engineer rubric + stronger 60-sec model answer.",
    prompt:
      "Evaluate my interview answer strictly like a senior hiring engineer and show how to turn it into a standout response.",
    plugins: ["overview", "interview_coach", "edge_cases"],
  },
  {
    id: "system-design-drill",
    title: "System Design Walkthrough",
    description: "Requirements, bottlenecks, scaling trade-offs & failure modes.",
    prompt:
      "Walk through designing a real-time notification system handling 50k writes/sec. Explain bottlenecks, scaling, and what interviewers probe.",
    plugins: ["plan", "overview", "edge_cases", "interview_coach"],
  },
  {
    id: "dsa-ladder",
    title: "DSA Hint Ladder",
    description: "Brute force → insight → clean code → complexity proof.",
    prompt:
      "Explain 'LRU Cache in O(1)' using a progressive hint ladder with clean TypeScript/Java code, complexity analysis, and 3 common pitfalls.",
    plugins: ["plan", "overview", "clean_code", "edge_cases"],
  },
];

export function selectActivePlugins(
  context: HarnessContextMode,
  requested?: string[]
): HarnessPlugin[] {
  const available = HARNESS_PLUGINS.filter((p) => p.contexts.includes(context));
  if (!requested || requested.length === 0) {
    return available.filter((p) => p.defaultEnabled);
  }
  const wanted = new Set(requested);
  const picked = available.filter((p) => wanted.has(p.id));
  return picked.length > 0 ? picked : available.filter((p) => p.defaultEnabled);
}

export function buildHarnessSystemPrompt(
  context: HarnessContextMode,
  plugins: HarnessPlugin[]
): string {
  const header =
    context === "interview"
      ? "You are RoleLoop's Agent Harness running in Live Interview Coaching mode."
      : "You are RoleLoop's Agent Harness running in AI Studio Builder mode.";
  const rules = plugins.map((p, i) => `${i + 1}. [${p.label}] ${p.instruction}`);
  return [
    header,
    "Follow every activated plugin strictly in clean Markdown with short headings:",
    ...rules,
    "End with a brief 'Key Takeaways' list (2–3 crisp bullets a student can remember in interviews).",
  ].join("\n");
}

/** Deterministic post-run quality gate verifying the generated response meets student standards. */
export function verifyHarnessOutput(
  output: string,
  plugins: HarnessPlugin[]
): HarnessVerificationCheck[] {
  const text = output.trim();
  const checks: HarnessVerificationCheck[] = [
    {
      id: "non_empty",
      label: "Substantial response generated",
      passed: text.length >= 160,
      detail: `${text.length} chars generated`,
    },
    {
      id: "structure",
      label: "Clear section headings / overview",
      passed: /(^|\n)#{1,3}\s+|(\*\*Overview|\*\*Step|1\.\s)/i.test(text),
      detail: "Structured for quick student scanning",
    },
  ];

  const pluginIds = new Set(plugins.map((p) => p.id));
  if (pluginIds.has("clean_code")) {
    checks.push({
      id: "code_block",
      label: "Runnable code block included",
      passed: /```[\s\S]+?```/.test(text),
      detail: /```/.test(text) ? "Fenced code detected" : "No code fence detected",
    });
  }
  if (pluginIds.has("edge_cases")) {
    checks.push({
      id: "edge_cases",
      label: "Edge cases / failure modes covered",
      passed: /(edge case|failure|security|validation|timeout|error|pitfall)/i.test(text),
      detail: "Reliability & safety coverage",
    });
  }
  if (pluginIds.has("interview_coach")) {
    checks.push({
      id: "score_rubric",
      label: "Interview score & model answer included",
      passed: /(\b[0-9]|10)\s*\/\s*10|model answer|stronger answer/i.test(text),
      detail: "Rubric feedback check",
    });
  }
  return checks;
}
