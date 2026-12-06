import { getHiddenExpectedSpec } from "./expected-vault";
import { executeSandboxSql } from "./sql-sandbox";
import type { CiStatus, RoleId, Story, Subtask } from "./types";

export interface EvaluationResult {
  passed: boolean;
  score: number;
  errors: string[];
  suggestions: string[];
}

interface HiddenExpectedRule {
  label: string;
  check: (ctx: {
    notes: string;
    prUrl: string;
    ciStatus: CiStatus;
    story: Story;
    projectTrackId: string;
    sprintNumber: number;
  }) => boolean;
  errorMessage: string;
  suggestion: string;
}

const GITHUB_PR_REGEX = /^https:\/\/github\.com\/[^/\s]+\/[^/\s]+\/pull\/\d+$/i;

function hasAny(text: string, keywords: string[]): boolean {
  const lower = text.toLowerCase();
  return keywords.some((k) => lower.includes(k));
}

/**
 * Hidden server-side expected criteria per role, parameterized across all
 * projects and sprints 1..100. Never serialized to clients.
 */
const HIDDEN_ROLE_RULES: Record<RoleId, HiddenExpectedRule[]> = {
  ba: [
    {
      label: "BRD & business rule clarity",
      check: ({ notes }) =>
        notes.length >= 25 &&
        hasAny(notes, ["rule", "flow", "stakeholder", "scope", "requirement", "actor"]),
      errorMessage: "Business Analyst deliverable lacks clear business rules or scope.",
      suggestion:
        "Document the stakeholder goal, business rules, and out-of-scope boundaries.",
    },
  ],
  ui_ux: [
    {
      label: "Responsive & edge-state design",
      check: ({ notes }) =>
        notes.length >= 25 &&
        hasAny(notes, ["wireframe", "mobile", "360", "loading", "empty", "error", "contrast", "figma"]),
      errorMessage: "UI/UX spec is missing mobile, loading, empty, or error states.",
      suggestion:
        "Specify wireframe layout for mobile/desktop plus loading, empty, and error states.",
    },
  ],
  data_eng: [
    {
      label: "Schema migration & indexing",
      check: ({ notes }) =>
        notes.length >= 20 &&
        hasAny(notes, ["table", "index", "migration", "foreign key", "schema", "query", "sql"]),
      errorMessage: "Data Engineering deliverable lacks migration or indexing details.",
      suggestion:
        "Specify the table schema, foreign keys, indexes, or query optimization plan.",
    },
  ],
  security: [
    {
      label: "OWASP & auth/PII audit",
      check: ({ notes }) =>
        notes.length >= 20 &&
        hasAny(notes, ["owasp", "xss", "csrf", "auth", "rbac", "pii", "rate", "sanitize", "hmac"]),
      errorMessage: "Security audit missing OWASP, auth, or PII verification.",
      suggestion:
        "Audit input sanitization, RBAC/auth checks, PII masking, or rate limiting.",
    },
  ],
  devops: [
    {
      label: "CI/CD pipeline & rollback readiness",
      check: ({ notes }) =>
        notes.length >= 20 &&
        hasAny(notes, ["ci", "pipeline", "staging", "build", "env", "rollback", "docker", "deploy"]),
      errorMessage: "DevOps deliverable missing CI/CD, staging, or rollback verification.",
      suggestion:
        "Confirm CI/CD build, environment config, staging deploy, and rollback readiness.",
    },
  ],
  po: [
    {
      label: "Testable acceptance behavior",
      check: ({ notes }) =>
        notes.length >= 25 &&
        hasAny(notes, ["given", "when", "then", "should", "must", "show", "display"]),
      errorMessage: "Acceptance criteria lack clear testable behavior.",
      suggestion:
        "Write criteria using Given/When/Then or 'must/should' statements (min 25 chars).",
    },
    {
      label: "Edge-case / negative coverage",
      check: ({ notes }) =>
        hasAny(notes, [
          "error",
          "invalid",
          "empty",
          "0",
          "zero",
          "timeout",
          "fail",
          "edge",
          "out of stock",
        ]),
      errorMessage: "Missing negative or edge-case acceptance criteria.",
      suggestion:
        "Include at least one failure/edge case (e.g., empty input, 0 stock, or API error).",
    },
  ],
  designer: [
    {
      label: "API endpoint & HTTP method",
      check: ({ notes }) =>
        hasAny(notes, ["get ", "post ", "put ", "patch ", "delete ", "/api/"]),
      errorMessage: "Design spec is missing an API endpoint or HTTP method.",
      suggestion:
        "Specify the exact route and method (e.g., GET /api/products or POST /api/orders).",
    },
    {
      label: "Status codes & payload schema",
      check: ({ notes }) =>
        hasAny(notes, ["200", "201", "400", "404", "409", "schema", "{", "json"]),
      errorMessage: "Missing HTTP status codes or response schema fields.",
      suggestion:
        "Document success & error status codes (e.g., 200 OK, 400 Bad Request) and response fields.",
    },
  ],
  scrum_master: [
    {
      label: "Ceremony & blocker tracking",
      check: ({ notes }) =>
        notes.length >= 20 &&
        hasAny(notes, ["standup", "blocker", "sprint", "retro", "velocity", "carryover", "resolved"]),
      errorMessage: "Sprint ceremony summary does not address blockers or sprint health.",
      suggestion:
        "Summarize daily standup status, active blockers (or resolution), and carryover risk.",
    },
  ],
  frontend: [
    {
      label: "Valid GitHub PR URL",
      check: ({ prUrl }) => GITHUB_PR_REGEX.test(prUrl),
      errorMessage: "Invalid or missing GitHub Pull Request URL.",
      suggestion:
        "Provide a full GitHub PR link like https://github.com/org/repo/pull/12.",
    },
    {
      label: "CI build & lint status",
      check: ({ ciStatus }) => ciStatus === "passed",
      errorMessage: "CI checks have not passed yet.",
      suggestion:
        "Ensure lint, unit tests, and build checks pass in GitHub Actions before submitting.",
    },
    {
      label: "UI state & edge-case handling",
      check: ({ notes }) =>
        notes.length >= 20 &&
        hasAny(notes, [
          "loading",
          "skeleton",
          "error",
          "disabled",
          "fallback",
          "debounce",
          "empty",
          "state",
          "responsive",
        ]),
      errorMessage: "Implementation summary misses UI edge-case states.",
      suggestion:
        "Mention how you handled loading, error, empty, or disabled states in the UI.",
    },
  ],
  backend: [
    {
      label: "Valid GitHub PR URL",
      check: ({ prUrl }) => GITHUB_PR_REGEX.test(prUrl),
      errorMessage: "Invalid or missing GitHub Pull Request URL.",
      suggestion:
        "Provide a full GitHub PR link like https://github.com/org/repo/pull/13.",
    },
    {
      label: "CI API test status",
      check: ({ ciStatus }) => ciStatus === "passed",
      errorMessage: "CI API/unit tests have not passed yet.",
      suggestion:
        "Fix failing API/unit tests in your PR and wait for CI status to pass.",
    },
    {
      label: "Validation & persistence notes",
      check: ({ notes }) =>
        notes.length >= 20 &&
        hasAny(notes, [
          "validat",
          "400",
          "404",
          "db",
          "index",
          "idempoten",
          "paise",
          "query",
          "stock",
          "auth",
          "error",
        ]),
      errorMessage: "Backend summary lacks input validation or persistence details.",
      suggestion:
        "Describe boundary validation (400/404), DB/query logic, or idempotency handling.",
    },
  ],
  manual_qa: [
    {
      label: "Negative / boundary test cases",
      check: ({ notes }) =>
        hasAny(notes, [
          "3g",
          "offline",
          "boundary",
          "0",
          "zero",
          "invalid",
          "empty",
          "double",
          "negative",
          "mobile",
          "timeout",
        ]),
      errorMessage: "Manual test run only covers happy paths—no boundary/negative test found.",
      suggestion:
        "Test at least one edge case (slow 3G, 0/empty input, invalid params, or double-click).",
    },
    {
      label: "Expected vs Actual evidence",
      check: ({ notes }) =>
        notes.length >= 25 &&
        hasAny(notes, ["expected", "actual", "pass", "fail", "matched", "verified"]),
      errorMessage: "Missing Expected vs. Actual verification evidence.",
      suggestion:
        "Record what was expected vs. what actually happened during your test execution.",
    },
  ],
  auto_qa: [
    {
      label: "Valid GitHub PR URL",
      check: ({ prUrl }) => GITHUB_PR_REGEX.test(prUrl),
      errorMessage: "Invalid or missing Automation PR URL.",
      suggestion:
        "Link your Playwright/API test PR (e.g., https://github.com/org/repo/pull/14).",
    },
    {
      label: "CI regression status",
      check: ({ ciStatus }) => ciStatus === "passed",
      errorMessage: "CI automated test suite has not passed.",
      suggestion: "Verify your Playwright/API tests pass in GitHub Actions.",
    },
    {
      label: "Assertions & negative case",
      check: ({ notes }) =>
        notes.length >= 20 &&
        hasAny(notes, ["expect", "assert", "playwright", "spec", "api", "negative", "404", "0"]),
      errorMessage: "Automation summary does not describe test assertions.",
      suggestion:
        "Mention the Playwright/API assertions and negative scenario covered by your spec.",
    },
  ],
  test_lead: [
    {
      label: "Coverage & zero open P0/P1 bugs",
      check: ({ notes }) =>
        notes.length >= 20 &&
        hasAny(notes, ["zero", "0 ", "no open", "regression", "sign-off", "approved", "pass"]),
      errorMessage: "QA Sign-off must confirm regression coverage and zero open P0/P1 bugs.",
      suggestion:
        "Confirm manual + automated test results and state that zero P0/P1 bugs remain open.",
    },
  ],
  prod_ops: [
    {
      label: "Release build & healthcheck",
      check: ({ notes }) =>
        hasAny(notes, ["build", "health", "200", "staging", "green", "deploy"]),
      errorMessage: "Release checklist missing build or healthcheck verification.",
      suggestion:
        "Confirm the staging/prod build is green and healthcheck endpoints return 200 OK.",
    },
    {
      label: "Post-production log check",
      check: ({ notes }) =>
        hasAny(notes, ["log", "5xx", "latency", "monitor", "incident", "rollback", "telemetry"]),
      errorMessage: "Missing post-production monitoring / error-log verification.",
      suggestion:
        "Check simulated post-prod telemetry for 5xx errors or latency spikes and log the result.",
    },
  ],
};

/**
 * Evaluates a student's submitted work against the hidden expected criteria
 * for the subtask's role, project track, and sprint number.
 */
export function evaluateSubmission(
  subtask: Subtask,
  story: Story,
  projectTrackId: string,
  sprintNumber: number,
  payload: Record<string, unknown>,
  ciStatus: CiStatus = subtask.ciStatus
): EvaluationResult {
  const rules = HIDDEN_ROLE_RULES[subtask.roleId] ?? [];
  const notes = typeof payload.notes === "string" ? payload.notes.trim() : "";
  const prUrl = typeof payload.prUrl === "string" ? payload.prUrl.trim() : "";

  const errors: string[] = [];
  const suggestions: string[] = [];

  for (const rule of rules) {
    const ok = rule.check({
      notes,
      prUrl,
      ciStatus,
      story,
      projectTrackId,
      sprintNumber,
    });
    if (!ok) {
      errors.push(rule.errorMessage);
      suggestions.push(rule.suggestion);
    }
  }

  const total = Math.max(1, rules.length);
  const passedCount = total - errors.length;
  const score = Math.round((passedCount / total) * 100);

  return {
    passed: errors.length === 0,
    score,
    errors,
    suggestions,
  };
}

/**
 * Detects repetitive key-mashing or non-meaningful filler (e.g. "qqqqqqqqq..." or "< 4 words").
 */
export function detectNonsenseSubmission(rawText: string): string | null {
  const trimmed = rawText.trim();
  if (/(.)\1{6,}/.test(trimmed.replace(/\s+/g, ""))) {
    return "Your answer contains repeated characters. Write real explanation or code in your own words.";
  }
  const uniqueChars = new Set(trimmed.toLowerCase().replace(/\s+/g, "")).size;
  if (trimmed.length >= 15 && uniqueChars < 6) {
    return "Your answer needs real sentence variety or code syntax rather than repeated characters.";
  }
  const tokens = trimmed.match(/[a-zA-Z0-9_]+/g) ?? [];
  if (tokens.length < 4) {
    return "Write a complete sentence or working code snippet (at least a few clear words or statements).";
  }
  return null;
}

/**
 * Evaluates a daily task submission (code, SQL query, test cases, or everyday sentence)
 * by checking semantic meaning / intent clusters + anti-gibberish + live SQL sandbox checks.
 */
export function evaluateDailyTaskItem(params: {
  projectNumber: number;
  sprintNumber: number;
  roleId: RoleId;
  workingDay: number;
  taskSlot: 1 | 2 | 3 | 4;
  submissionText: string;
}): EvaluationResult {
  const spec = getHiddenExpectedSpec(
    params.projectNumber,
    params.sprintNumber,
    params.roleId,
    params.workingDay,
    params.taskSlot
  );

  const text = params.submissionText.trim();
  const errors: string[] = [];
  const suggestions: string[] = [];

  if (text.length < spec.minLength) {
    errors.push(
      `Submission is too short (${text.length} chars; write at least ${spec.minLength} characters explaining or coding your answer).`
    );
    suggestions.push(
      `Write your answer cleanly in plain English or working ${spec.inputMode.replace("_", " ")} steps.`
    );
  }

  const nonsenseReason = detectNonsenseSubmission(text);
  if (nonsenseReason) {
    errors.push(nonsenseReason);
    suggestions.push("Click Super Hint or See Expected Result to understand the goal, then type your own answer.");
  }

  if (!nonsenseReason) {
    for (const rule of spec.requiredPatterns) {
      if (!hasAny(text, rule.keywords)) {
        errors.push(rule.explanation);
        suggestions.push(rule.hint);
      }
    }
  }

  if (spec.inputMode === "sql" && text.length >= spec.minLength && !nonsenseReason) {
    const sqlRes = executeSandboxSql(text);
    if (!sqlRes.ok && sqlRes.error) {
      errors.push(`SQL Execution Error: ${sqlRes.error}`);
      suggestions.push("Fix the SQL syntax or table name and test in DB Studio (Company Tools -> DB Studio).");
    }
  }

  const totalChecks = spec.requiredPatterns.length + 1;
  const passedCount = Math.max(0, totalChecks - errors.length);
  const score = Math.round((passedCount / totalChecks) * 100);

  return {
    passed: errors.length === 0,
    score,
    errors,
    suggestions,
  };
}
