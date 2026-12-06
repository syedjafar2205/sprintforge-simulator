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

/**
 * Generates a realistic, plain-English Expected Result preview tailored to the role & task.
 */
export function buildExpectedResultExample(
  projectNumber: number,
  roleId: RoleId,
  focus: string,
  trackName: string
): string {
  switch (roleId) {
    case "backend":
      return `export async function POST(req: Request) {\n  const body = await req.json();\n  if (!body?.id || Number(body.qty) <= 0) {\n    return Response.json({ error: "Invalid qty" }, { status: 400 });\n  }\n  // Project ${projectNumber} (${trackName}): ${focus}\n  return Response.json({ ok: true, saved: true }, { status: 201 });\n}`;
    case "frontend":
      return `export function ActionButton({ stock, onSubmit }) {\n  const [loading, setLoading] = useState(false);\n  const [error, setError] = useState("");\n  // Prevent double-clicks and disable button cleanly when out of stock\n  return (\n    <button disabled={loading || stock <= 0} onClick={handleClick}>\n      {stock <= 0 ? "Out of Stock" : loading ? "Saving..." : "Confirm Order"}\n    </button>\n  );\n}`;
    case "data_eng":
      return `CREATE TABLE order_items (\n  id TEXT PRIMARY KEY,\n  product_id TEXT NOT NULL REFERENCES products(id),\n  qty INTEGER NOT NULL CHECK (qty > 0)\n);\nCREATE INDEX idx_order_product ON order_items(product_id);`;
    case "manual_qa":
      return `Test Case (${trackName} — ${focus}):\n1. Valid Flow: Select in-stock item (qty 1) and submit -> Expect confirmation saved and 200 OK.\n2. Negative Flow: Enter qty 0 or blank email -> Expect red validation warning, no page crash, and submit blocked cleanly.\n3. Mobile Check: Open at 360px phone width -> No horizontal scroll overflow.`;
    case "auto_qa":
      return `test("${focus} blocks invalid 0 quantity", async ({ page }) => {\n  await page.getByLabel("Qty").fill("0");\n  await page.getByRole("button", { name: "Submit" }).click();\n  await expect(page.getByText(/invalid|error/i)).toBeVisible();\n});`;
    case "designer":
      return `Endpoint: POST /api/orders\nRequest: { productId: string, qty: number }\nResponses:\n- 201 Created: { ok: true, orderId: "ord_101" }\n- 400 Bad Request: { error: "Quantity must be greater than 0" }\n- 409 Conflict: { error: "Item is out of stock" }`;
    case "ui_ux":
      return `Layout Plan (${trackName}):\n- Desktop & Mobile 360px: Single-column form cards with >= 44px tap targets and 0px horizontal overflow.\n- States: Show skeleton loader while fetching, disabled button while saving, empty state message when 0 rows match, and high-contrast red banner on API errors.`;
    case "security":
      return `Security Checklist (${trackName}):\n1. Verify signed session cookie on server (never trust userId in query/body — return 401/403 otherwise).\n2. Sanitize text inputs & enforce parameterized queries to block XSS/SQL injection.\n3. Apply per-account rate limiting and mask passwordHash from API JSON.`;
    case "devops":
      return `CI/CD Pipeline:\njobs:\n  verify_and_deploy:\n    steps:\n      - run: npm run lint && npm test && npm run build\n      - run: curl -f https://staging.roleloop.in/api/health # Expect 200 OK\n      # Rollback: redeploy previous green image tag if /api/health or 5xx check fails`;
    case "prod_ops":
      return `Production Release Check (${trackName}):\n1. Staging build passed and GET /api/health returns 200 OK with database reachable.\n2. Monitor logs and latency for 15 minutes after release — confirm 0 spike in 5xx errors.\n3. Rollback plan ready: revert deployment alias if error rate exceeds threshold.`;
    case "ba":
      return `Business Rules (${trackName} — ${focus}):\n- Rule 1 (Normal Flow): Customer selects a valid item with stock >= 1 and receives confirmation cleanly.\n- Rule 2 (Negative Scope): Reject 0 or negative quantity with a clear alert; coupons and taxes calculate in strict order.\n- Out of Scope: Manual offline billing edits remain excluded from this release.`;
    case "po":
      return `User Story (${trackName} — ${focus}):\n- Goal: As a customer, I want clear status & instant feedback so I never buy unavailable items by mistake.\n- Acceptance Criteria:\n  1. When item is available and details are valid, system saves the action cleanly and confirms on screen.\n  2. When stock is 0, input is blank, or session expires, block the order cleanly, keep cart items safe, and show a clear error alert.`;
    case "scrum_master":
      return `Daily Squad Update (${trackName}):\n- Completed: API schema and core rules finished cleanly.\n- Blocker Check: UI was waiting on HTTP 400 error shape — unblocked today by syncing API doc with Frontend.\n- Sprint Health: Zero carryover risk; all tickets moving to QA review on schedule.`;
    case "test_lead":
      return `QA Release Sign-Off (${trackName}):\n- Manual & automated regression tests passed across desktop and 360px mobile.\n- Negative checks (blank input, 0 quantity, unauthorized access) verified.\n- Zero open P0/P1 bugs remain — Approved for staging deployment.`;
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
