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
          synonyms: ["400", "401", "403", "404", "409", "throw", "error", "invalid", "validate", "if", "guard", "stock", "0", "negative", "missing", "limit", "math.min", "math.max", "searchparams", "??", "version", "id"],
          explanation: "Add input validation or safe query limits so bad/missing inputs never crash.",
          hint: "Check bad inputs with an `if` guard returning HTTP 400, or clamp `limit` safely on GET.",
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
      ? "In Sprint 1 (Easy), we keep things simple and focus on making the main feature work step by step."
      : sprintNumber === 2
        ? `In Sprint 2, we add friendly safety checks so mistakes (like ${e.badValue}) never break the app.`
        : sprintNumber === 3
          ? "In Sprint 3, we connect the screen, server API, and database together as one smooth flow."
          : sprintNumber === 4
            ? "In Sprint 4, we make everything faster, automated, and safe against sneaky hackers."
            : "In Sprint 5, we prepare the app to handle thousands of real users at once without slowing down.";

  const plainEnglishSummary =
    `Plain-English Goal (Sprint ${sprintNumber} · Day ${workingDay}): Today you are working on "${focus}" inside ${trackName}. ` +
    `Why this matters for real users: ${scenario} ${sprintPhaseNote}`;

  let b1 = `Step 1 — Start simple: Focus on "${focus}" so a normal user can ${e.action} smoothly.`;
  let b2 = `Step 2 — Add safety checks: If someone enters ${e.badValue}, block it calmly with a clear message instead of crashing.`;
  let b3 = `Step 3 — Test it yourself: Open ${friendlyToolLabel} to see how ${e.endpoint} and ${e.table} respond.`;
  const b4 = `Step 4 — Submit your answer: Click "See Expected Result" anytime to study the line-by-line guide, then write or paste your own code/answer below.`;

  switch (roleId) {
    case "ba":
      b1 = `Step 1 — Write simple rules: Explain "${focus}" in plain English so anyone knows what should happen when a user tries to ${e.action}.`;
      b2 = `Step 2 — Cover mistakes: Write down one clear rule showing what happens when someone sends ${e.badValue}.`;
      b3 = `Step 3 — Set clear boundaries: List what goes into Sprint ${sprintNumber} right now and what waits for later so the team stays focused.`;
      break;
    case "po":
      b1 = `Step 1 — Describe the user's goal: Write a simple story ("As a user, I want ... so I can ...") for "${focus}" inside ${trackName}.`;
      b2 = `Step 2 — Write testable checks: Use "Given [setup] -> When [user clicks/types] -> Then [screen shows]" for BOTH normal use and ${e.badValue}.`;
      b3 = `Step 3 — Protect user trust: Make sure mistakes show a clear message instead of losing the user's data.`;
      break;
    case "ui_ux":
      b1 = `Step 1 — Sketch both screen sizes: Describe where "${e.uiItem}" sits cleanly on a narrow phone (360px) and a wide laptop.`;
      b2 = `Step 2 — Plan all 3 feedback states: Loading (waiting spinner), Empty (nothing saved yet), and Red Alert (if ${e.badValue} happens).`;
      b3 = `Step 3 — Make buttons easy to tap: Use ${friendlyToolLabel} to check big tap areas and strong readable contrast in Dark & Light mode.`;
      break;
    case "designer":
      b1 = `Step 1 — Pick clear API addresses & fields: Define the request and JSON reply shape for ${e.endpoint} ("${focus}").`;
      b2 = `Step 2 — Include clear status codes: Return 200 / 201 when it works, and 400 / 404 / 409 with a helpful message when ${e.badValue} happens.`;
      b3 = `Step 3 — Keep everyone aligned: Check in ${friendlyToolLabel} that Frontend, Backend, and Database (${e.table}) use identical field names.`;
      break;
    case "scrum_master":
      b1 = `Step 1 — Check team progress: See where "${focus}" stands across Requirements, Design, Coding, and QA today.`;
      b2 = `Step 2 — Unblock anyone stuck: If Backend needs field names or QA needs sample test inputs, share a clean starter example immediately.`;
      b3 = `Step 3 — Confirm Day ${workingDay} finish line: Write clear short action items so teammates finish without surprises.`;
      break;
    case "frontend":
      b1 = `Step 1 — Build the screen component: Update React/UI code for "${e.uiItem}" (${focus}) in ${trackName}.`;
      b2 = `Step 2 — Block double clicks & show friendly alerts: Disable buttons while saving (` + "`loading`" + `) and show a clear red message on ${e.badValue}.`;
      b3 = `Step 3 — Check phone width & empty list states: Verify text wraps cleanly on 375px phones inside ${friendlyToolLabel}.`;
      break;
    case "backend":
      b1 = `Step 1 — Build the server route: Write clean API handler code for ${e.endpoint} focused on "${focus}" (Sprint ${sprintNumber} Day ${workingDay}).`;
      b2 = `Step 2 — Check inputs BEFORE saving: Stop ${e.badValue} cleanly at the top using an ` + "`if`" + ` check returning HTTP 400 (never let the server crash with 500!).`;
      b3 = `Step 3 — Return clear JSON confirmation: Send clean status 200/201 JSON backed safely by \`${e.table}\` and verify in ${friendlyToolLabel}.`;
      break;
    case "data_eng":
      b1 = `Step 1 — Design or query clean tables: Write simple PostgreSQL SQL for \`${e.table}\` focused on "${focus}" (Sprint ${sprintNumber} Day ${workingDay}).`;
      b2 = `Step 2 — Add database guardrails: Use rules like ` + "`PRIMARY KEY`" + `, ` + "`NOT NULL`" + `, and ` + "`CHECK`" + ` (or safe ` + "`WHERE`" + ` filters) to block bad values like ${e.badValue}.`;
      b3 = `Step 3 — Keep lookups fast: Test your SQL in ${friendlyToolLabel} and add indexes cleanly when searching large tables.`;
      break;
    case "security":
      b1 = `Step 1 — Inspect the entry point: Check ${e.endpoint} ("${focus}") for ways a malicious user might trick the app.`;
      b2 = `Step 2 — Trust only the server login cookie: Read user ID strictly from verified server cookies (block tampered URL IDs with HTTP 401/403).`;
      b3 = `Step 3 — Keep secrets & queries safe: Use safe SQL parameters, clean user text against XSS, and verify limits in ${friendlyToolLabel}.`;
      break;
    case "manual_qa":
      b1 = `Step 1 — Test the normal Happy Path: Walk through "${focus}" and confirm valid ${e.action} saves cleanly.`;
      b2 = `Step 2 — Try breaking it cleanly: Enter ${e.badValue}, double-tap quickly, test slow 3G, and resize down to a 360px phone screen.`;
      b3 = `Step 3 — Write Expected vs Actual notes: Record clearly what SHOULD happen vs what ACTUALLY happened inside ${friendlyToolLabel}.`;
      break;
    case "auto_qa":
      b1 = `Step 1 — Write an automated test script: Verify ${e.uiItem} and ${e.endpoint} for "${focus}" automatically.`;
      b2 = `Step 2 — Add a failure check: Assert (` + "`expect(...)`" + `) that ${e.badValue} shows a clear warning or error badge cleanly.`;
      b3 = `Step 3 — Use durable user-facing selectors: Locate buttons/alerts by role or label text in ${friendlyToolLabel} so tests never break randomly.`;
      break;
    case "test_lead":
      b1 = `Step 1 — Review full Sprint ${sprintNumber} Day ${workingDay} coverage: Check both Manual and Automated test notes for "${focus}".`;
      b2 = `Step 2 — Confirm negative cases & phone layout passed: Verify ${e.badValue}, double-click safety, and 375px responsive checks are green.`;
      b3 = `Step 3 — Make Go / No-Go release decision: Confirm zero blocking P0/P1 bugs remain open before giving final QA Sign-Off.`;
      break;
    case "devops":
      b1 = `Step 1 — Set up automated checks: Add CI build & test steps for "${focus}" (Sprint ${sprintNumber} Day ${workingDay}).`;
      b2 = `Step 2 — Verify health & secrets safely: Ensure builds run lint/tests, check '/api/health' returns 200 OK, and fail early on missing config.`;
      b3 = `Step 3 — Keep a safe instant rollback: Document in ${friendlyToolLabel} how to undo a broken deploy within seconds if errors spike.`;
      break;
    case "prod_ops":
      b1 = `Step 1 — Watch live app health: Inspect uptime & response speed for "${focus}" in ${trackName} (Sprint ${sprintNumber} Day ${workingDay}).`;
      b2 = `Step 2 — Spot early warnings: Watch HTTP 5xx server error rates, slow queries, and '/api/health' before customers complain.`;
      b3 = `Step 3 — Act calmly during incidents: Log exact root cause and safe rollback/mitigation steps clearly inside ${friendlyToolLabel}.`;
      break;
  }

  return {
    plainEnglishSummary,
    bulletPoints: [b1, b2, b3, b4],
  };
}

/**
 * Generates a detailed, beginner-friendly Expected Result guide tailored cleanly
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
  const tag = `Project ${projectNumber} · Sprint ${sprintNumber} · Day ${workingDay} (${focus})`;
  const isAdvanced = sprintNumber >= 4 || projectNumber >= 41;

  switch (roleId) {
    case "backend": {
      if (workingDay % 3 === 1) {
        return `// ${tag}\n// Goal: Save valid data safely, and stop bad input (${e.badValue}) early.\nexport async function POST(req: Request) {\n  // Step 1: Read the JSON data sent by the user's browser\n  const body = await req.json();\n  const val = Number(body?.${e.field});\n\n  // Step 2: Check for missing, 0, or invalid values BEFORE touching the database\n  if (!body || !Number.isFinite(val) || val <= 0) {\n    return Response.json(\n      { error: "Please send a valid ${e.field} (blocked ${e.badValue})." },\n      { status: 400 } // 400 means 'Bad Input' — safe, friendly rejection!\n    );\n  }\n\n  // Step 3: Everything looks good -> confirm creation cleanly in ${e.table}\n  return Response.json({ ok: true, table: "${e.table}", sprint: ${sprintNumber} }, { status: 201 });\n}`;
      }
      if (workingDay % 3 === 2) {
        return `// ${tag}\n// Goal: Read a safe, limited list of rows from ${e.table} (never freeze the DB with 1M rows!).\nexport async function GET(req: Request) {\n  // Step 1: Read query limit from URL (for example ?limit=10)\n  const url = new URL(req.url);\n\n  // Step 2: Force 'limit' safely between 1 and 50 even if user sends ?limit=99999 or -5\n  const rawLimit = Number(url.searchParams.get("limit") ?? 10);\n  const limit = Math.min(50, Math.max(1, Number.isFinite(rawLimit) ? rawLimit : 10));\n\n  // Step 3: Return clean 200 OK JSON safely from ${e.table}\n  return Response.json(\n    { ok: true, items: [], limit, endpoint: "${e.endpoint}" },\n    { status: 200 }\n  );\n}`;
      }
      return `// ${tag}\n// Goal: Update an existing record safely while checking missing IDs and concurrent edits.\nexport async function PATCH(req: Request) {\n  // Step 1: Parse the incoming record id + optional version number\n  const { id, version } = await req.json();\n\n  // Step 2: If 'id' is empty, stop immediately with HTTP 400 so we never update the wrong row\n  if (!id) {\n    return Response.json({ error: "Missing record id — cannot update." }, { status: 400 });\n  }\n\n  // Step 3: ${isAdvanced ? "Check matching version so two people editing at once don't overwrite each other." : "Confirm clean safe update on the server."}\n  return Response.json({ ok: true, id, version: version ?? 1, updated: true }, { status: 200 });\n}`;
    }
    case "frontend": {
      if (workingDay % 2 === 1) {
        return `// ${tag}\n// Goal: Let the user ${e.action} safely while preventing accidental double-clicks.\nexport function TaskScreen({ initialBusy = false }: { initialBusy?: boolean }) {\n  const [loading, setLoading] = useState(initialBusy); // True while waiting for API\n  const [error, setError] = useState<string | null>(null); // Holds friendly warning message\n\n  async function handleAction() {\n    if (loading) return; // Step 1: Ignore extra fast clicks while already saving\n    setLoading(true);\n    setError(null);\n\n    // Step 2: Send request to backend and check if it worked\n    const res = await fetch("${e.endpoint}", { method: "POST" });\n    if (!res.ok) {\n      setError("Could not ${e.action}. Please check ${e.badValue} and try again.");\n    }\n    setLoading(false); // Step 3: Unlock button when done\n  }\n\n  return (\n    <div>\n      {error && <p role="alert">{error}</p>}\n      <button disabled={loading} onClick={handleAction}>\n        {loading ? "Saving..." : "${e.uiItem}"}\n      </button>\n    </div>\n  );\n}`;
      }
      return `// ${tag}\n// Goal: Always handle Loading, Empty, and Ready list states cleanly for beginners.\nexport function DataStateList({ items, isLoading }: { items: string[]; isLoading: boolean }) {\n  // Step 1: Show loading message while data arrives\n  if (isLoading) return <p>Loading ${e.uiItem}...</p>;\n\n  // Step 2: Show helpful hint instead of a confusing blank white screen when empty\n  if (items.length === 0) return <p>No items found yet — try adding one or clearing filters.</p>;\n\n  // Step 3: Render each item clearly on screen\n  return <ul>{items.map((x) => <li key={x}>{x}</li>)}</ul>;\n}`;
    }
    case "data_eng": {
      const colName = e.field.replace(/[A-Z]/g, (m) => `_${m.toLowerCase()}`);
      const ddlHeader = `CREATE TABLE IF NOT EXISTS ${e.table} (\n  id TEXT PRIMARY KEY,\n  user_id TEXT NOT NULL,\n  ${colName} INTEGER NOT NULL CHECK (${colName} > 0),\n  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()\n);`;
      if (workingDay === 1 || workingDay === 2 || sprintNumber === 1) {
        return `-- ${tag}\n-- Step 1: Create the '${e.table}' table cleanly with strict safety rules.\n-- Every row gets a unique id, a required user_id, and a CHECK guard blocking 0 or negative values.\n${ddlHeader}`;
      }
      if (workingDay % 2 === 1) {
        return `-- ${tag}\n-- Step 1: Ensure '${e.table}' exists and add an Index (like a book's index!) for 1ms lookups.\n${ddlHeader}\nCREATE INDEX IF NOT EXISTS idx_${e.table}_user_created\n  ON ${e.table} (user_id, created_at DESC);\n\n-- Step 2: Check query speed with EXPLAIN ANALYZE + LIMIT 20\nEXPLAIN ANALYZE SELECT id, created_at FROM ${e.table} WHERE user_id = 'u_101' LIMIT 20;`;
      }
      return `-- ${tag}\n-- Step 1: Ensure '${e.table}' exists and count recent records per user safely using GROUP BY & LIMIT.\n${ddlHeader}\nSELECT user_id, COUNT(*) AS total_records\nFROM ${e.table}\nWHERE ${colName} > 0\nGROUP BY user_id\nORDER BY total_records DESC\nLIMIT 25;`;
    }
    case "manual_qa":
      return `Manual QA Step-by-Step Test Plan (${tag}):\n1. Happy Path (Normal Use):\n   - Action: Open "${e.uiItem}" and ${e.action} using valid data.\n   - Expected Result: Save succeeds cleanly with HTTP 200/201 and confirmation text appears.\n   - Actual Result: Matched expected behavior — no console errors.\n2. Mistake / Boundary Check:\n   - Action: Enter ${e.badValue} and click submit fast twice.\n   - Expected Result: Second click is blocked while loading, and a friendly warning explains how to fix it (zero 500 crash).\n3. Mobile Width (360px/375px):\n   - Check that no button or card overflows off the right side of the phone screen.`;
    case "auto_qa":
      return `// ${tag}\n// Goal: Automatically click, test failure state, and assert the warning appears on screen.\ntest("${focus} shows clear error on bad input and succeeds cleanly", async ({ page }) => {\n  // Step 1: Click the main action button on screen\n  await page.getByRole("button", { name: /${e.uiItem}/i }).click();\n\n  // Step 2: Check that bad input (${e.badValue}) triggers a visible friendly alert box (never silent failure)\n  await expect(page.getByRole("alert")).toBeVisible();\n});`;
    case "designer":
      return `Plain-English API Contract (${tag}):\n- Purpose: Handle "${focus}" inside ${trackName}.\n- Address: POST ${e.endpoint}\n- What Browser Sends (Request JSON): { "${e.field}": 2, "note": "valid input" }\n  (Note: userId comes safely from server login cookie, never trusted from client body!)\n- Success Reply: 200 OK / 201 Created -> { ok: true, id: "rec_101" }\n- Error Replies:\n  - 400 Bad Request -> when user sends ${e.badValue}\n  - 409 Conflict -> if user already submitted the exact same duplicate action`;
    case "ui_ux":
      return `UI/UX Beginner-Friendly Screen Design (${tag}):\n- Layout: Show "${e.uiItem}" inside one clean, bordered card that fits a 360px phone cleanly (no horizontal scroll).\n- Interactive & Edge States (All 3 Must Be Planned):\n  1. Loading State: Show "Saving..." on the button and disable clicks so users cannot accidentally buy/submit twice.\n  2. Empty State: Show a clear message explaining there are no items yet and what button to click next.\n  3. Error State: Show a bright coral alert box in simple words explaining how to fix ${e.badValue}.`;
    case "security":
      return `Beginner-Friendly Security Audit (${tag}):\n1. Verify Who Is Calling (Session / Auth Check):\n   - Read userId strictly from the verified HTTP-only session cookie at ${e.endpoint}.\n   - Never trust ?userId=... in the URL; return HTTP 401/403 if tampered.\n2. Guard Inputs & Database:\n   - Validate '${e.field}' first and use parameterized queries ($1) on '${e.table}' to block SQL injection & XSS scripts.\n3. Protect Private Data & Stop Spam:\n   - Strip passwords/emails from public JSON responses and rate-limit rapid guessing with HTTP 429.`;
    case "devops":
      return `# ${tag}\n# Goal: Automatically test & build every commit, check live /api/health, and keep fast rollback ready.\njobs:\n  verify_release:\n    steps:\n      # Step 1: Verify types, code formatting, unit tests, and production bundle\n      - run: npm run lint && npm test && npm run build\n      # Step 2: Verify the deployed server responds 200 OK at /api/health\n      - run: curl -f https://staging.roleloop.in/api/health\n      # Safety Rule: Auto-stop & rollback immediately if 5xx error rate rises`;
    case "prod_ops":
      return `Production Support & Stability Checklist (${tag}):\n1. Healthcheck Verification:\n   - Confirm GET /api/health returns 200 OK and ${e.endpoint} loads fast.\n2. Live Error Watch:\n   - Watch logs & metrics for 15 minutes after release to ensure zero 5xx spikes caused by ${e.badValue}.\n3. Fast Incident Recovery:\n   - If alerts trigger, roll back to the previous healthy release alias immediately before investigating root cause.`;
    case "ba":
      return `Plain-English Business Rules (${tag}):\n- Stakeholder Goal: Help users of ${trackName} smoothly ${e.action} with zero confusion.\n- Rule 1 (Normal Path): When valid data is submitted, save it once into ${e.table} and confirm clearly on screen.\n- Rule 2 (Error Path): When someone enters ${e.badValue}, block the action calmly and display helpful wording.\n- Out of Scope (Sprint ${sprintNumber}): Defer extra analytics/customization so core flow ships reliably.`;
    case "po":
      return `Clear User Story & Acceptance Criteria (${tag}):\n- User Story: As a customer using ${trackName}, I want "${focus}" to work clearly when I ${e.action} so my data stays accurate.\n- Acceptance Criteria (Testable Checks):\n  1. Given a signed-in user, When they enter valid info and click "${e.uiItem}", Then ${e.endpoint} saves cleanly and shows success confirmation.\n  2. Given bad input (${e.badValue}), When they submit, Then the app stops cleanly with a clear error message and zero lost data.`;
    case "scrum_master":
      return `Daily Team Sync & Unblock Summary (${tag}):\n- Sprint ${sprintNumber} Focus: Keep "${focus}" flowing smoothly across Design -> Code -> QA -> Deploy.\n- Active Unblock Plan: If ${e.endpoint} fields or ${e.table} sample rows are still finalizing, share an agreed sample JSON right away so Frontend & QA never sit idle.\n- Today's Finish Goal: Complete Day ${workingDay} code review & QA checks with zero open blockers.`;
    case "test_lead":
      return `QA Lead Final Release Sign-Off (${tag}):\n1. Confirm "${focus}" passes normal usage (${e.action}) AND failure handling (${e.badValue}).\n2. Verify automated test suite, phone layout (375px), and double-click protection all passed green.\n3. Sign-Off Decision: Approve Sprint ${sprintNumber} Day ${workingDay} for launch with zero open P0/P1 blocking bugs on ${e.endpoint}.`;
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
