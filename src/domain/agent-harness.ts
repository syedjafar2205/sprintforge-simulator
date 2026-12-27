export type HarnessContextMode = "ai_studio" | "interview";

export type HarnessPluginId =
  | "plan"
  | "overview"
  | "clean_code"
  | "edge_cases"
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
    id: "interview_coach",
    label: "Interview Scorer",
    shortDesc: "Scores Clarity, Depth, Edge Cases + gives a stronger answer.",
    instruction:
      "Score the answer out of 10 across Clarity, Technical Depth, and Edge Cases. Call out missing concepts, then write a crisp 60-second stronger model answer.",
    contexts: ["interview"],
    defaultEnabled: true,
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
