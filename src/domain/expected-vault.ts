import type { RoleId } from "./types";

export type WorkInputMode = "code" | "sql" | "test_cases" | "notes";

export interface SemanticConceptRule {
  conceptName: string;
  /** Keywords & natural-English synonyms representing the same intended meaning */
  synonyms: string[];
  explanation: string;
  hint: string;
}

export interface HiddenExpectedSpec {
  inputMode: WorkInputMode;
  requiredPatterns: Array<{
    keywords: string[];
    explanation: string;
    hint: string;
  }>;
  minLength: number;
}

const GENERAL_ACTION_SYNONYMS = [
  "user",
  "customer",
  "buyer",
  "shopper",
  "student",
  "member",
  "client",
  "system",
  "app",
  "screen",
  "page",
  "api",
  "request",
  "when",
  "if",
  "must",
  "should",
  "allow",
  "show",
  "display",
  "save",
  "check",
  "update",
  "create",
  "return",
  "send",
  "click",
  "submit",
];

const EDGE_AND_SAFETY_SYNONYMS = [
  "0",
  "zero",
  "null",
  "empty",
  "blank",
  "missing",
  "invalid",
  "wrong",
  "error",
  "fail",
  "failed",
  "400",
  "401",
  "403",
  "404",
  "409",
  "500",
  "timeout",
  "offline",
  "expired",
  "unavailable",
  "sold out",
  "out of stock",
  "negative",
  "limit",
  "block",
  "stop",
  "prevent",
  "reject",
  "warn",
  "alert",
  "recover",
  "retry",
  "rollback",
  "disable",
  "slow",
  "edge",
];

/**
 * Checks everyday English meaning & paraphrase flexibility on top of concrete checks.
 */
export function getSemanticConceptClustersForRole(
  roleId: RoleId,
  taskSlot: 1 | 2 | 3 | 4
): SemanticConceptRule[] {
  if (taskSlot === 4) {
    return [
      {
        conceptName: "Problem & Action",
        synonyms: [
          "situation",
          "problem",
          "task",
          "issue",
          "bug",
          "built",
          "fixed",
          "added",
          "created",
          "changed",
          "tested",
          "checked",
          "action",
          "solved",
          "handled",
        ],
        explanation: "Explain what problem you worked on and what action you took.",
        hint: "Describe the issue/task and the exact change or check you performed.",
      },
      {
        conceptName: "Result & Outcome",
        synonyms: [
          "result",
          "impact",
          "helped",
          "improved",
          "prevented",
          "stopped",
          "faster",
          "safe",
          "zero",
          "clean",
          "passed",
          "working",
          "users",
          "customers",
          "reliability",
        ],
        explanation: "Include the real user or system benefit after your change.",
        hint: "Finish with how your work helped users or kept the app bug-free.",
      },
    ];
  }

  switch (roleId) {
    case "ba":
    case "po":
      return [
        {
          conceptName: "Clear User Goal / Flow",
          synonyms: [
            "given",
            "when",
            "then",
            "rule",
            "scope",
            "goal",
            "story",
            "criteria",
            "requirement",
            ...GENERAL_ACTION_SYNONYMS,
          ],
          explanation: "Describe what the user wants to do and how the app should behave.",
          hint: "Explain in your own words: who uses this feature, what they click/enter, and what happens cleanly.",
        },
        {
          conceptName: "Error / Boundary Behavior",
          synonyms: EDGE_AND_SAFETY_SYNONYMS,
          explanation: "Explain what should happen when something is empty, wrong, expired, or unavailable.",
          hint: "Mention at least one failure or boundary case (such as empty input, out-of-stock/zero item, or an error message).",
        },
      ];
    case "ui_ux":
      return [
        {
          conceptName: "Layout & User Interface",
          synonyms: ["screen", "mobile", "phone", "360", "layout", "wireframe", "figma", "button", "card", "grid", "responsive", "form", "text"],
          explanation: "Explain how the screen looks cleanly on laptop and phone.",
          hint: "Mention layout sizing (mobile + desktop), button labels, or readable hierarchy.",
        },
        {
          conceptName: "Interactive & Error States",
          synonyms: ["loading", "spinner", "disabled", "empty", "error", "alert", "contrast", "feedback", ...EDGE_AND_SAFETY_SYNONYMS],
          explanation: "Include loading, empty, or error screen states so users never feel stuck.",
          hint: "Explain what appears while loading, when data is empty, or when an error happens.",
        },
      ];
    case "designer":
      return [
        {
          conceptName: "Endpoint / Data Flow",
          synonyms: ["get", "post", "put", "patch", "delete", "/api/", "endpoint", "route", "api", "request", "response", "payload", "json", "schema", "field", "table"],
          explanation: "Specify the API endpoint, method, or request/response fields.",
          hint: "Name the action route (like GET/POST /api/...) and what fields travel in/out.",
        },
        {
          conceptName: "Status & Failure Codes",
          synonyms: ["200", "201", "400", "401", "403", "404", "409", "status", ...EDGE_AND_SAFETY_SYNONYMS],
          explanation: "Explain both the success status and how invalid requests are rejected.",
          hint: "Include success status (200/201) and error status (400/404/409) when inputs fail.",
        },
      ];
    case "frontend":
      return [
        {
          conceptName: "UI Component / State Logic",
          synonyms: ["return", "<", "usestate", "useeffect", "function", "export", "onclick", "disabled", "component", "button", "form", "render", "state", "loading", "input", "fetch"],
          explanation: "Include React/JS component code or clear UI state logic.",
          hint: "Write the component or state handler (loading, disabled button, or error alert logic).",
        },
        {
          conceptName: "Guard / User Feedback",
          synonyms: ["disabled", "loading", "error", "empty", "skeleton", "try", "catch", "alert", "if", ...EDGE_AND_SAFETY_SYNONYMS],
          explanation: "Show how your UI handles loading, errors, empty results, or double clicks.",
          hint: "Disable the button while saving and display a clean error if the call fails.",
        },
      ];
    case "backend":
      return [
        {
          conceptName: "Backend Handler & Response",
          synonyms: ["async", "function", "export", "const", "return", "try", "catch", "res", "response", "json", "status", "handler", "endpoint", "save", "query", "db", "check"],
          explanation: "Write the server handler function or clear API validation + response flow.",
          hint: "Include your function/handler logic with request reading, check, and JSON status response.",
        },
        {
          conceptName: "Input Validation Guard",
          synonyms: ["400", "401", "403", "404", "409", "throw", "error", "invalid", "validate", "if", "guard", "stock", "0", "negative", "missing"],
          explanation: "Add input validation so zero, negative, or missing inputs return a safe 400 error.",
          hint: "Check bad inputs with an `if` guard and return HTTP 400 instead of saving broken data.",
        },
      ];
    case "data_eng":
      return [
        {
          conceptName: "SQL Structure / Query",
          synonyms: ["create table", "alter table", "create index", "select", "insert", "update", "where", "join", "primary key", "references", "not null", "check"],
          explanation: "Provide valid SQL to define, index, or safely query tables.",
          hint: "Write a clean SQL statement (CREATE TABLE, CREATE INDEX, or SELECT ... WHERE ...).",
        },
      ];
    case "security":
      return [
        {
          conceptName: "Security Threat & Defense",
          synonyms: ["owasp", "auth", "login", "session", "cookie", "rbac", "permission", "xss", "csrf", "sql", "inject", "sanitize", "escape", "rate limit", "hash", "encrypt", "hmac", "idor", "401", "403"],
          explanation: "Identify the security risk and explain how to block it.",
          hint: "Cover authentication/role checks, input sanitization, signed cookies, or rate limiting.",
        },
      ];
    case "manual_qa":
    case "auto_qa":
    case "test_lead":
      return [
        {
          conceptName: "Test Steps / Assertions",
          synonyms: ["step", "given", "when", "then", "test(", "it(", "expect(", "assert", "page.", "verify", "check", "open", "click", "submit", "enter", "pass", "regression", "sign-off"],
          explanation: "Write clear test steps or automated assertions.",
          hint: "Describe what action you test and what result must happen.",
        },
        {
          conceptName: "Expected vs Negative Case",
          synonyms: ["expected", "actual", "pass", "fail", "matched", ...EDGE_AND_SAFETY_SYNONYMS],
          explanation: "Include expected vs actual behavior plus at least one negative/boundary test.",
          hint: "Test both a valid case and a failure case (blank input, 0 quantity, invalid link, or 360px screen).",
        },
      ];
    case "devops":
    case "prod_ops":
      return [
        {
          conceptName: "Pipeline, Health & Rollback",
          synonyms: ["ci", "cd", "pipeline", "jobs:", "steps:", "run:", "docker", "build", "test", "lint", "env", "secret", "health", "/api/health", "200", "log", "5xx", "latency", "sentry", "rollback", "deploy", "staging"],
          explanation: "Include build/healthcheck verification, log check, or safe rollback steps.",
          hint: "Verify tests/build pass, /api/health returns 200, and explain rollback/monitoring steps.",
        },
      ];
    case "scrum_master":
      return [
        {
          conceptName: "Team Coordination & Unblocking",
          synonyms: ["standup", "blocker", "unblock", "sprint", "retro", "board", "jira", "teammate", "handoff", "dependency", "progress", "risk", "resolved", ...GENERAL_ACTION_SYNONYMS],
          explanation: "Summarize team progress, active blockers, and how to unblock teammates.",
          hint: "Name what is done, who is waiting on what, and how the blocker gets resolved today.",
        },
      ];
  }
}

interface ProjectDomainEntity {
  table: string;
  endpoint: string;
  field: string;
  action: string;
  uiItem: string;
  badValue: string;
}

function getDomainEntity(projectNumber: number, trackName: string): ProjectDomainEntity {
  const lower = trackName.toLowerCase();
  if (lower.includes("fintrack") || lower.includes("wallet") || lower.includes("upi")) {
    return {
      table: "wallet_transfers",
      endpoint: "/api/transfers",
      field: "amountPaise",
      action: "send UPI payment",
      uiItem: "Transfer Amount",
      badValue: "0 or negative ₹",
    };
  }
  if (lower.includes("supportai") || lower.includes("rag")) {
    return {
      table: "knowledge_chunks",
      endpoint: "/api/copilot/ask",
      field: "question",
      action: "ask support question",
      uiItem: "Question Box",
      badValue: "blank question or injected prompt",
    };
  }
  if (lower.includes("medibook") || lower.includes("clinic")) {
    return {
      table: "appointments",
      endpoint: "/api/bookings",
      field: "slotId",
      action: "book clinic slot",
      uiItem: "Doctor Slot",
      badValue: "already-booked slot or empty phone",
    };
  }
  if (lower.includes("shieldml") || lower.includes("fraud")) {
    return {
      table: "risk_events",
      endpoint: "/api/risk/score",
      field: "txAmount",
      action: "score transaction risk",
      uiItem: "Risk Review Card",
      badValue: "missing deviceId or negative amount",
    };
  }
  if (lower.includes("edustream") || lower.includes("lms")) {
    return {
      table: "enrollments",
      endpoint: "/api/lessons/complete",
      field: "lessonId",
      action: "mark lesson completed",
      uiItem: "Complete Lesson Button",
      badValue: "locked lessonId or blank studentId",
    };
  }
  if (lower.includes("talentllm") || lower.includes("resume")) {
    return {
      table: "candidate_scores",
      endpoint: "/api/resumes/match",
      field: "resumeText",
      action: "match candidate skills",
      uiItem: "Resume Analyzer",
      badValue: "empty resume text or oversized payload",
    };
  }
  if (lower.includes("fleetops") || lower.includes("delivery")) {
    return {
      table: "shipments",
      endpoint: "/api/shipments/status",
      field: "otpCode",
      action: "confirm package delivery",
      uiItem: "Delivery Status Card",
      badValue: "wrong OTP or missing trackingId",
    };
  }
  if (lower.includes("docvault") || lower.includes("health")) {
    return {
      table: "medical_reports",
      endpoint: "/api/reports/upload",
      field: "fileSizeBytes",
      action: "upload lab report securely",
      uiItem: "Report Uploader",
      badValue: "corrupt file type or >10MB file",
    };
  }
  if (lower.includes("eventpass") || lower.includes("ticketing")) {
    return {
      table: "seat_holds",
      endpoint: "/api/tickets/reserve",
      field: "seatCount",
      action: "reserve event seats",
      uiItem: "Seat Picker",
      badValue: "0 seats or expired 10-min hold",
    };
  }
  return {
    table: projectNumber <= 10 ? "cart_items" : "orders",
    endpoint: "/api/orders",
    field: "qty",
    action: "place product order",
    uiItem: "Buy Button",
    badValue: "0 qty or sold-out stock",
  };
}

/**
 * Generates a realistic, plain-English 4-bullet action guide + simple explanation
 * matched specifically to the current Project, Sprint, Role, and Day topic.
 */
export function buildPlainEnglishTaskGuide(params: {
  projectNumber: number;
  sprintNumber: number;
  workingDay: number;
  roleId: RoleId;
  focus: string;
  trackName: string;
  scenario: string;
  coreLearning?: string;
  friendlyToolLabel: string;
}): {
  plainEnglishSummary: string;
  bulletPoints: string[];
} {
  const {
    projectNumber,
    sprintNumber,
    workingDay,
    roleId,
    focus,
    trackName,
    scenario,
    friendlyToolLabel,
  } = params;
  const e = getDomainEntity(projectNumber, trackName);
  const sprintPhaseNote =
    sprintNumber === 1
      ? "Sprint 1 focuses on clean basics so the main feature works smoothly."
      : sprintNumber === 2
        ? `Sprint 2 protects users from common mistakes (like ${e.badValue}).`
        : sprintNumber === 3
          ? "Sprint 3 connects screens, server APIs, and database tables together cleanly."
          : sprintNumber === 4
            ? "Sprint 4 adds speed, automated checks, and security protection."
            : "Sprint 5 prepares the project for heavy real-world traffic and safe launch.";

  const plainEnglishSummary =
    `What we're doing today (Sprint ${sprintNumber}/5 · Day ${workingDay}): Work on "${focus}" for ${trackName}. ` +
    `Why users need it: ${scenario} (${sprintPhaseNote})`;

  let b1 = `Focus on "${focus}" for ${trackName} when a user tries to ${e.action}.`;
  let b2 = `Stop bad inputs early (like ${e.badValue}) so the app shows a helpful message instead of crashing.`;
  let b3 = `Try this flow in ${friendlyToolLabel} to see how ${e.endpoint} and ${e.table} behave cleanly.`;
  let b4 = `Write or paste your clear answer below covering both normal success and what happens on mistakes.`;

  switch (roleId) {
    case "ba":
      b1 = `Write simple yes/no business rules for "${focus}" inside ${trackName} (how ${e.action} should work step by step).`;
      b2 = `Add an explicit rule showing what happens when someone sends ${e.badValue}.`;
      b3 = `List what is included in Sprint ${sprintNumber} and what stays out of scope so engineers stay focused.`;
      break;
    case "po":
      b1 = `Write a clear User Story for "${focus}" explaining who benefits when they ${e.action} in ${trackName}.`;
      b2 = `Write clear Acceptance Criteria ("When a user does X -> Y happens") for normal success and ${e.badValue}.`;
      b3 = `Prioritize the rule that stops users from losing data or hitting confusing screens on Sprint ${sprintNumber}.`;
      break;
    case "ui_ux":
      b1 = `Describe the clean layout for "${e.uiItem}" (${focus}) across both a 360px phone and a laptop screen.`;
      b2 = `Include all screen states clearly: Loading indicator, Empty screen message, and Red error box for ${e.badValue}.`;
      b3 = `Use ${friendlyToolLabel} to make sure buttons are big enough to tap and text stays clear in Dark & Light themes.`;
      break;
    case "designer":
      b1 = `Define the API request and JSON reply shape for ${e.endpoint} (${focus} in Sprint ${sprintNumber}).`;
      b2 = `Include required fields (such as \`${e.field}\`) and status numbers: \`200/201\` on success and \`400/404/409\` on ${e.badValue}.`;
      b3 = `Check in ${friendlyToolLabel} that Frontend, Backend, and Database (${e.table}) agree on exact field names.`;
      break;
    case "scrum_master":
      b1 = `Check Sprint ${sprintNumber} progress for "${focus}" across BA, Design, Dev, and QA in ${trackName}.`;
      b2 = `Spot any blocker early (for example Dev waiting on API shape or QA waiting on staging test data).`;
      b3 = `Write clear daily ownership and next steps so Day ${workingDay} finishes without delaying testers.`;
      break;
    case "frontend":
      b1 = `Build/update the React UI logic for "${e.uiItem}" (${focus}) in ${trackName}.`;
      b2 = `Lock the submit button while waiting (disable double-clicks) and show a friendly red alert if ${e.badValue} occurs.`;
      b3 = `Make sure the screen works smoothly on 375px phones and passes the UI preview check in ${friendlyToolLabel}.`;
      break;
    case "backend":
      b1 = `Write server handler code for ${e.endpoint} focused on "${focus}" (Sprint ${sprintNumber} Day ${workingDay}).`;
      b2 = `Validate \`${e.field}\` at the top so ${e.badValue} stops immediately with HTTP 400 JSON error (never a 500 crash).`;
      b3 = `Save valid data safely into \`${e.table}\` and verify HTTP 200/201 vs 400 responses in ${friendlyToolLabel}.`;
      break;
    case "data_eng":
      b1 = `Write clean PostgreSQL SQL for \`${e.table}\` focused on "${focus}" (Sprint ${sprintNumber} Day ${workingDay}).`;
      b2 = `Protect data quality with strict column rules (\`PRIMARY KEY\`, \`NOT NULL\`, \`CHECK\`) against ${e.badValue}.`;
      b3 = `Run queries in ${friendlyToolLabel} and use indexes cleanly when filtering or sorting large tables.`;
      break;
    case "security":
      b1 = `Inspect ${e.endpoint} for "${focus}" in ${trackName} (Sprint ${sprintNumber}) to find security gaps.`;
      b2 = `Ensure login identity comes strictly from the verified server session (never URL parameters) and reject unauthorized calls with 401/403.`;
      b3 = `Confirm safe SQL parameters, input cleaning, and no leaked passwords/tokens in ${friendlyToolLabel}.`;
      break;
    case "manual_qa":
      b1 = `Test "${focus}" in ${trackName} first on the Happy Path (valid ${e.action} saves cleanly).`;
      b2 = `Try breaking "${e.uiItem}" with ${e.badValue}, rapid double-clicks, and slow network on mobile width.`;
      b3 = `Write clear Expected vs Actual test steps in ${friendlyToolLabel} so developers can reproduce any issue fast.`;
      break;
    case "auto_qa":
      b1 = `Write automated test checks for "${focus}" verifying ${e.uiItem} and ${e.endpoint} end-to-end.`;
      b2 = `Include negative assertions confirming ${e.badValue} cleanly displays an error banner or HTTP 400 instead of crashing.`;
      b3 = `Use clear button/label selectors in ${friendlyToolLabel} so tests stay green reliably on every push.`;
      break;
    case "test_lead":
      b1 = `Review Sprint ${sprintNumber} Day ${workingDay} test coverage for "${focus}" in ${trackName}.`;
      b2 = `Verify both valid flow tests and negative checks (${e.badValue}, mobile layout, double-click safety) are complete.`;
      b3 = `Check QA board & ${friendlyToolLabel} for zero blocking P0/P1 bugs before giving release Go / No-Go sign-off.`;
      break;
    case "devops":
      b1 = `Configure CI/CD & server checks for "${focus}" in ${trackName} (Sprint ${sprintNumber} Day ${workingDay}).`;
      b2 = `Verify build, unit tests, '/api/health', and secret environment variables fail fast on bad config.`;
      b3 = `Keep a clean rollback plan in ${friendlyToolLabel} so any broken deploy can be undone safely in seconds.`;
      break;
    case "prod_ops":
      b1 = `Inspect staging/production stability for "${focus}" in ${trackName} (Sprint ${sprintNumber} Day ${workingDay}).`;
      b2 = `Watch HTTP 5xx error rates, latency spikes, and /api/health database checks to catch user issues early.`;
      b3 = `Log root cause and safe rollback/mitigation steps clearly using ${friendlyToolLabel}.`;
      break;
  }

  return {
    plainEnglishSummary,
    bulletPoints: [b1, b2, b3, b4],
  };
}

/**
 * Generates a realistic, task-specific Expected Result preview tailored cleanly
 * to the exact Project, Sprint difficulty, Role, and Working Day topic.
 */
export function buildExpectedResultExample(
  projectNumber: number,
  roleId: RoleId,
  focus: string,
  trackName: string,
  sprintNumber = 1,
  workingDay = 1
): string {
  const e = getDomainEntity(projectNumber, trackName);
  const tag = `P${projectNumber} S${sprintNumber} D${workingDay} · ${focus}`;
  const isAdvanced = sprintNumber >= 4 || projectNumber >= 41;

  switch (roleId) {
    case "backend": {
      if (workingDay % 3 === 1) {
        return `// ${tag} (${trackName})\nexport async function POST(req: Request) {\n  const body = await req.json();\n  const val = Number(body?.${e.field});\n  if (!body || !Number.isFinite(val) || val <= 0) {\n    return Response.json({ error: "Invalid ${e.field}: blocked ${e.badValue}" }, { status: 400 });\n  }\n  return Response.json({ ok: true, table: "${e.table}", sprint: ${sprintNumber} }, { status: 201 });\n}`;
      }
      if (workingDay % 3 === 2) {
        return `// ${tag} (${trackName})\nexport async function GET(req: Request) {\n  const url = new URL(req.url);\n  const limit = Math.min(50, Math.max(1, Number(url.searchParams.get("limit") ?? 10)));\n  // Fetch safely from ${e.table} without full-table scan\n  return Response.json({ ok: true, items: [], limit, endpoint: "${e.endpoint}" }, { status: 200 });\n}`;
      }
      return `// ${tag} (${trackName})\n// Safe guard & idempotent check for ${e.action}\nexport async function PATCH(req: Request) {\n  const { id, version } = await req.json();\n  if (!id) return Response.json({ error: "Missing record id" }, { status: 400 });\n  // ${isAdvanced ? "Atomic update WHERE version = $2 prevents race bugs" : "Reject empty fields cleanly with HTTP 400"}\n  return Response.json({ ok: true, id, updated: true }, { status: 200 });\n}`;
    }
    case "frontend": {
      if (workingDay % 2 === 1) {
        return `// ${tag} (${trackName})\nexport function TaskScreen({ initialBusy = false }: { initialBusy?: boolean }) {\n  const [loading, setLoading] = useState(initialBusy);\n  const [error, setError] = useState<string | null>(null);\n  async function handleAction() {\n    if (loading) return; // Block double-clicks\n    setLoading(true); setError(null);\n    const res = await fetch("${e.endpoint}", { method: "POST" });\n    if (!res.ok) setError("Could not ${e.action}. Please check ${e.badValue}.");\n    setLoading(false);\n  }\n  return (\n    <div>\n      {error && <p role="alert">{error}</p>}\n      <button disabled={loading} onClick={handleAction}>{loading ? "Saving..." : "${e.uiItem}"}</button>\n    </div>\n  );\n}`;
      }
      return `// ${tag} (${trackName})\nexport function DataStateList({ items, isLoading }: { items: string[]; isLoading: boolean }) {\n  if (isLoading) return <p>Loading ${e.uiItem}...</p>;\n  if (items.length === 0) return <p>No items found yet — try updating your filter.</p>;\n  return <ul>{items.map((x) => <li key={x}>{x}</li>)}</ul>;\n}`;
    }
    case "data_eng": {
      if (workingDay === 1 || workingDay === 2 || sprintNumber === 1) {
        return `-- ${tag} (${trackName})\nCREATE TABLE IF NOT EXISTS ${e.table} (\n  id TEXT PRIMARY KEY,\n  user_id TEXT NOT NULL,\n  ${e.field.replace(/[A-Z]/g, (m) => `_${m.toLowerCase()}`)} INTEGER NOT NULL CHECK (${e.field.replace(/[A-Z]/g, (m) => `_${m.toLowerCase()}`)} > 0),\n  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()\n);`;
      }
      if (workingDay % 2 === 1) {
        return `-- ${tag} (${trackName})\nCREATE INDEX IF NOT EXISTS idx_${e.table}_user_created\n  ON ${e.table} (user_id, created_at DESC);\n-- Verifies fast Index Scan instead of slow sequential table scan\nEXPLAIN ANALYZE SELECT id, created_at FROM ${e.table} WHERE user_id = $1 LIMIT 20;`;
      }
      return `-- ${tag} (${trackName})\nSELECT user_id, COUNT(*) AS total_records\nFROM ${e.table}\nWHERE created_at >= NOW() - INTERVAL '7 days'\nGROUP BY user_id\nORDER BY total_records DESC\nLIMIT 25;`;
    }
    case "manual_qa":
      return `Manual QA Test Matrix (${tag}):\n1. Happy Path: Perform "${e.action}" with valid input -> Expect HTTP 200/201 and saved record in ${e.uiItem}.\n2. Negative Case: Test ${e.badValue} -> Expect action blocked, helpful warning shown, no 500 crash.\n3. Concurrency & Mobile: Double-tap "${e.uiItem}" fast on 375px screen -> Expect single submission only & 0 horizontal cutoff.`;
    case "auto_qa":
      return `// Automated Test (${tag} · ${trackName})\ntest("${focus} safely validates and blocks bad input", async ({ page }) => {\n  await page.getByRole("button", { name: /${e.uiItem}/i }).click();\n  // Confirm HTTP 400 / friendly error shown when ${e.badValue} is submitted\n  await expect(page.getByRole("alert")).toBeVisible();\n});`;
    case "designer":
      return `API Contract (${tag} · ${trackName}):\n- Method & Path: POST ${e.endpoint}\n- Request JSON: { "${e.field}": "valid_value", "userId": "from_session" }\n- Success Reply: 200 OK / 201 Created -> { ok: true, id: "rec_101" }\n- Error Replies: 400 Bad Request (when ${e.badValue}), 409 Conflict (duplicate request)`;
    case "ui_ux":
      return `UI/UX Screen Plan (${tag} · ${trackName}):\n- Desktop (1440px) & Phone (360px): Place "${e.uiItem}" cleanly inside one stacked card with >=44px tap targets and 0px sideways scroll.\n- Visual States:\n  1. Loading -> Disabled button ("Saving...") so users cannot double-click.\n  2. Empty -> Friendly message explaining what to do next.\n  3. Error -> High-contrast alert box explaining how to fix ${e.badValue}.`;
    case "security":
      return `Security Checklist (${tag} · ${trackName}):\n1. Identity Check: Read user identity ONLY from signed server session cookie for ${e.endpoint}; return 403 on ?userId tampering.\n2. Input Guard: Validate \`${e.field}\` and use parameterized SQL ($1) on \`${e.table}\` to prevent injection/XSS.\n3. Data & Rate Shield: Mask private fields from JSON responses and block rapid brute-force calls with HTTP 429.`;
    case "devops":
      return `# DevOps CI/CD Gate (${tag} · ${trackName})\njobs:\n  verify_release:\n    steps:\n      - run: npm run lint && npm test && npm run build\n      - run: curl -f https://staging.roleloop.in/api/health # Requires 200 OK\n      # Safety Rule: Auto-stop rollout & rollback to previous green release if 5xx rises`;
    case "prod_ops":
      return `SRE Health & Incident Runbook (${tag} · ${trackName}):\n1. Live Check: Confirm GET /api/health returns 200 OK and ${e.endpoint} p95 latency stays fast.\n2. Error Watch: Inspect logs & alerts for 15 mins after deploy — verify zero 5xx spike from ${e.badValue}.\n3. Quick Recovery: Roll back deployment alias immediately if error budget drops before fixing root cause.`;
    case "ba":
      return `Business Rules (${tag} · ${trackName}):\n- Rule 1 (Normal User): When user sends valid data to "${e.action}", save cleanly and confirm on screen.\n- Rule 2 (Error Rule): If input has ${e.badValue}, block save cleanly and display plain error wording.\n- Scope Note: Focus strictly on Sprint ${sprintNumber} goal ("${focus}"); defer non-essential extras cleanly.`;
    case "po":
      return `User Story & Acceptance Criteria (${tag} · ${trackName}):\n- Goal: As a user of ${trackName}, I want "${focus}" to work clearly when I ${e.action} so I make zero mistakes.\n- Acceptance Criteria:\n  1. Given valid data, When user submits "${e.uiItem}", Then ${e.endpoint} saves cleanly and shows success confirmation.\n  2. Given ${e.badValue}, When user submits, Then system blocks the action safely and shows a clear error message.`;
    case "scrum_master":
      return `Sprint Sync & Unblock Plan (${tag} · ${trackName}):\n- Sprint ${sprintNumber} Focus: Keep "${focus}" moving smoothly between Design, Code, and QA.\n- Blocker Guard: If ${e.endpoint} or test data isn't ready yet, share a clean sample contract immediately so Frontend & QA keep working.\n- Today's Target: Complete Day ${workingDay} review cleanly with zero hidden blockers.`;
    case "test_lead":
      return `QA Sign-Off Gate (${tag} · ${trackName}):\n1. Verify "${focus}" passes happy path (${e.action}) AND failure path (${e.badValue}).\n2. Confirm automated CI tests & 375px phone layout check are 100% green.\n3. Sign-Off Decision: Approve only if zero P0/P1 bugs remain open on ${e.endpoint} / ${e.uiItem}.`;
  }
}

/**
 * Server-only vault of pre-saved Expected Results for every Project (1..100),
 * Sprint (1..5), Role (1..14), Working Day (1..10), and Task (1..4).
 */
export function getHiddenExpectedSpec(
  projectNumber: number,
  sprintNumber: number,
  roleId: RoleId,
  workingDay: number,
  taskSlot: 1 | 2 | 3 | 4
): HiddenExpectedSpec {
  const clusters = getSemanticConceptClustersForRole(roleId, taskSlot);
  const inputMode: WorkInputMode =
    taskSlot === 4
      ? "notes"
      : taskSlot === 2
        ? roleId === "data_eng"
          ? "sql"
          : roleId === "manual_qa"
            ? "test_cases"
            : "notes"
        : taskSlot === 3
          ? roleId === "manual_qa" || roleId === "auto_qa"
            ? "test_cases"
            : "notes"
          : roleId === "data_eng"
            ? "sql"
            : roleId === "manual_qa"
              ? "test_cases"
              : roleId === "backend" || roleId === "frontend" || roleId === "auto_qa" || roleId === "devops"
                ? "code"
                : "notes";

  return {
    inputMode,
    minLength: inputMode === "code" || inputMode === "sql" ? 25 : 22,
    requiredPatterns: clusters.map((c) => ({
      keywords: c.synonyms,
      explanation: `Project ${projectNumber} Sprint ${sprintNumber} Day ${workingDay}: ${c.explanation}`,
      hint: c.hint,
    })),
  };
}
