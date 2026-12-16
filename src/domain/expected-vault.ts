import type { PreferredProjectLanguage, RoleId } from "./types";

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
          synonyms: [
            "async", "function", "export", "const", "return", "try", "catch", "res", "response", "json", "status", "handler", "endpoint", "save", "query", "db", "check",
            "def ", "fastapi", "public ", "responseentity", "restcontroller", "postmapping", "getmapping", "patchmapping", "httpexception", "jdbc", "sql", "health",
          ],
          explanation: "Write the server handler function or clear API validation + response flow.",
          hint: "Include your function/handler logic with request reading, check, and JSON status response.",
        },
        {
          conceptName: "Input Validation Guard",
          synonyms: [
            "400", "401", "403", "404", "409", "422", "throw", "raise", "badrequest", "error", "invalid", "validate", "if", "guard", "stock", "0", "<= 0", "negative", "missing", "limit", "math.min", "math.max", "searchparams", "??", "version", "id",
          ],
          explanation: "Add input validation or safe query limits so bad/missing inputs never crash.",
          hint: "Check bad inputs with an `if` guard returning HTTP 400, or clamp `limit` safely on GET.",
        },
      ];
    case "data_eng":
      return [
        {
          conceptName: "SQL Structure / Query",
          synonyms: [
            "create table", "alter table", "create index", "select", "insert", "update", "where", "join", "primary key", "references", "not null", "check",
            "psycopg", "preparedstatement", "pandas", "dataframe", "migration",
          ],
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
          synonyms: [
            "step", "given", "when", "then", "test(", "it(", "expect(", "assert", "page.", "verify", "check", "open", "click", "submit", "enter", "pass", "regression", "sign-off",
            "@test", "def test_", "assertequals", "restassured", "pytest", "selenium", "status_code", "statuscode",
          ],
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
          synonyms: [
            "ci", "cd", "pipeline", "jobs:", "steps:", "run:", "docker", "build", "test", "lint", "env", "secret", "health", "/api/health", "200", "log", "5xx", "latency", "sentry", "rollback", "deploy", "staging",
            "pytest", "mvn", "actuator", "pg_isready",
          ],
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

export function getLanguageStackLabel(
  preferredLanguage?: PreferredProjectLanguage
): string {
  switch (preferredLanguage) {
    case "python":
      return "Python";
    case "java":
      return "Java";
    case "sql":
      return "SQL";
    case "cloud_devops":
      return "Cloud & DevOps";
    case "javascript":
    default:
      return "JavaScript / TypeScript";
  }
}

/**
 * Generates a realistic, plain-English 4-bullet action guide + simple explanation
 * matched specifically to the current Project, Sprint, Role, Day topic, and Preferred Language.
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
  preferredLanguage?: PreferredProjectLanguage;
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
    preferredLanguage,
  } = params;
  const e = getDomainEntity(projectNumber, trackName);
  const langLabel = preferredLanguage ? getLanguageStackLabel(preferredLanguage) : null;
  const firstScenarioSentence = (scenario ?? "")
    .split(/(?<=[.!?])\s+/)[0]
    ?.replace(/\.+$/, "")
    .trim();
  const sprintPhaseNote =
    sprintNumber === 1
      ? `Build the safe core flow for ${e.endpoint} inside ${trackName}${langLabel ? ` (${langLabel} track)` : ""}.`
      : sprintNumber === 2
        ? `Block bad mistakes like ${e.badValue} calmly before saving${langLabel ? ` (${langLabel})` : ""}.`
        : sprintNumber === 3
          ? `Connect UI, ${e.endpoint}, and saved ${e.table} cleanly${langLabel ? ` using ${langLabel}` : ""}.`
          : sprintNumber === 4
            ? `Speed up lookups and lock down user safety guards${langLabel ? ` in ${langLabel}` : ""}.`
            : `Keep ${trackName} fast and steady under heavy real traffic${langLabel ? ` (${langLabel})` : ""}.`;

  const plainEnglishSummary = firstScenarioSentence
    ? `Real Problem to Solve (Day ${workingDay}): ${firstScenarioSentence}. ${sprintPhaseNote}`
    : `Real Problem to Solve (Day ${workingDay}): Protect ${trackName} when users ${e.action}. ${sprintPhaseNote}`;

  let b1 = `Step 1: Build the core flow inside ${e.endpoint} safely.`;
  let b2 = `Step 2: Block invalid or zero inputs without app crashes.`;
  let b3 = `Step 3: Test normal and error cases inside your tool.`;

  switch (roleId) {
    case "ba":
      b1 = `Step 1: Write plain yes/no rules for "${e.uiItem}"${langLabel ? ` (${langLabel} team spec)` : ""}.`;
      b2 = `Step 2: Define how the app blocks invalid or empty inputs.`;
      b3 = `Step 3: Separate Sprint ${sprintNumber} must-haves from future ideas.`;
      break;
    case "po":
      b1 = `Step 1: Frame a clear user story for "${e.uiItem}"${langLabel ? ` (${langLabel} delivery)` : ""}.`;
      b2 = `Step 2: Add Given/When/Then checks for normal and broken flows.`;
      b3 = `Step 3: Ensure failed actions explain next steps without losing work.`;
      break;
    case "ui_ux":
      b1 = `Step 1: Sketch a 360px phone and laptop layout clearly.`;
      b2 = `Step 2: Plan Loading, Empty, and clean Error alert states.`;
      b3 = `Step 3: Check button tap size and light/dark contrast cleanly.`;
      break;
    case "designer":
      b1 =
        preferredLanguage === "python"
          ? `Step 1: Define FastAPI/Pydantic JSON request & reply shapes for ${e.endpoint}.`
          : preferredLanguage === "java"
            ? `Step 1: Define Spring Boot DTO/OpenAPI JSON request & reply shapes for ${e.endpoint}.`
            : `Step 1: Define clear JSON request and reply shapes for ${e.endpoint}.`;
      b2 = `Step 2: Map 200/201 success vs clear 400/404/409 error codes.`;
      b3 = `Step 3: Match field names across UI, API, and ${e.table}.`;
      break;
    case "scrum_master":
      b1 = `Step 1: Review team progress across Build, Review, and Test.`;
      b2 = `Step 2: Unblock waiting teammates using shared mock sample payloads.`;
      b3 = `Step 3: Lock crisp Day ${workingDay} action owners before closing.`;
      break;
    case "frontend":
      b1 =
        preferredLanguage === "python"
          ? `Step 1: Build clean UI state for "${e.uiItem}" wired to Python FastAPI ${e.endpoint}.`
          : preferredLanguage === "java"
            ? `Step 1: Build clean UI state for "${e.uiItem}" wired to Java Spring Boot ${e.endpoint}.`
            : `Step 1: Build clean UI state for "${e.uiItem}" in ${trackName.split(" ")[0]}.`;
      b2 = `Step 2: Disable submit while loading and show clear red errors.`;
      b3 = `Step 3: Check buttons and cards never clip on 390px phones.`;
      break;
    case "backend":
      if (preferredLanguage === "python") {
        b1 = `Step 1: Implement Python FastAPI endpoint handler for ${e.endpoint}.`;
        b2 = `Step 2: Validate ${e.field} with Pydantic / HTTPException(400) before DB writes.`;
        b3 = `Step 3: Persist safely into ${e.table} and verify with pytest.`;
      } else if (preferredLanguage === "java") {
        b1 = `Step 1: Implement Java Spring Boot @RestController handler for ${e.endpoint}.`;
        b2 = `Step 2: Guard bad ${e.field} inputs early with ResponseEntity HTTP 400.`;
        b3 = `Step 3: Persist safely into ${e.table} via parameterized SQL and verify with JUnit.`;
      } else if (preferredLanguage === "sql") {
        b1 = `Step 1: Build transactional backend handler for ${e.endpoint} targeting ${e.table}.`;
        b2 = `Step 2: Enforce atomic SQL WHERE guards and return HTTP 400 on bad ${e.field}.`;
        b3 = `Step 3: Verify commit/rollback and constraints cleanly.`;
      } else if (preferredLanguage === "cloud_devops") {
        b1 = `Step 1: Implement containerized backend handler for ${e.endpoint} with /api/health probe.`;
        b2 = `Step 2: Reject invalid ${e.field} early with HTTP 400 and structured JSON logs.`;
        b3 = `Step 3: Verify graceful error handling and readiness on staging.`;
      } else {
        b1 = `Step 1: Write clean Node/TypeScript API handler code in ${e.endpoint}.`;
        b2 = `Step 2: Reject invalid or empty input early with HTTP 400.`;
        b3 = `Step 3: Save safely into ${e.table} and verify both paths.`;
      }
      break;
    case "data_eng":
      if (preferredLanguage === "python") {
        b1 = `Step 1: Write Python data pipeline & SQL DDL/query for ${e.table}.`;
        b2 = `Step 2: Quarantine null or negative ${e.field} rows using CHECK rules.`;
        b3 = `Step 3: Run parameterized psycopg query with indexes and LIMIT.`;
      } else if (preferredLanguage === "java") {
        b1 = `Step 1: Write Java JDBC PreparedStatement & SQL schema checks for ${e.table}.`;
        b2 = `Step 2: Enforce NOT NULL and CHECK (${e.field} > 0) database constraints.`;
        b3 = `Step 3: Verify indexed query speed with EXPLAIN ANALYZE.`;
      } else {
        b1 = `Step 1: Write clean PostgreSQL DDL or queries for ${e.table}.`;
        b2 = `Step 2: Block bad rows using NOT NULL and CHECK rules.`;
        b3 = `Step 3: Add indexes or LIMIT guards for fast 1ms queries.`;
      }
      break;
    case "security":
      b1 = `Step 1: Audit ${e.endpoint}${langLabel ? ` (${langLabel})` : ""} for auth bypass or URL tampering.`;
      b2 = `Step 2: Read user identity only from signed session cookies.`;
      b3 = `Step 3: Enforce parameterized SQL, output sanitization, and rate limits.`;
      break;
    case "manual_qa":
      b1 = `Step 1: Test the normal happy path${langLabel ? ` on ${e.endpoint} (${langLabel})` : ""} cleanly end to end.`;
      b2 = `Step 2: Break it with zero, blank inputs, and double-taps.`;
      b3 = `Step 3: Log crisp Expected vs Actual checks on 390px screens.`;
      break;
    case "auto_qa":
      if (preferredLanguage === "python") {
        b1 = `Step 1: Write Python pytest + Selenium/Playwright QA test script for ${e.endpoint}.`;
        b2 = `Step 2: Assert invalid ${e.field} (${e.badValue}) triggers HTTP 400 and visible alert.`;
        b3 = `Step 3: Run pytest -v regression suite cleanly in CI.`;
      } else if (preferredLanguage === "java") {
        b1 = `Step 1: Write Java TestNG + RestAssured/Selenium QA automation test for ${e.endpoint}.`;
        b2 = `Step 2: Assert bad input (${e.badValue}) returns status 400 and visible error message.`;
        b3 = `Step 3: Run mvn test regression suite cleanly in CI.`;
      } else {
        b1 = `Step 1: Automate user clicks and Playwright/API assertions with stable selectors.`;
        b2 = `Step 2: Assert bad input triggers a visible error alert safely.`;
        b3 = `Step 3: Run both happy and failure checks cleanly in CI.`;
      }
      break;
    case "test_lead":
      b1 =
        preferredLanguage === "python"
          ? `Step 1: Review manual matrix results and pytest CI test logs.`
          : preferredLanguage === "java"
            ? `Step 1: Review manual matrix results and TestNG/RestAssured CI logs.`
            : `Step 1: Review manual matrix results and automated test logs.`;
      b2 = `Step 2: Verify edge cases, double-click safety, and phone responsiveness.`;
      b3 = `Step 3: Sign off Day ${workingDay} release readiness with zero blockers.`;
      break;
    case "devops":
      if (preferredLanguage === "python") {
        b1 = `Step 1: Wire CI steps for ruff lint, pytest, and Python container build.`;
        b2 = `Step 2: Confirm /api/health returns 200 OK before rollout.`;
        b3 = `Step 3: Keep 1-click safe rollback ready if error rates spike.`;
      } else if (preferredLanguage === "java") {
        b1 = `Step 1: Wire CI steps for mvn test, mvn package, and JVM container build.`;
        b2 = `Step 2: Confirm /api/health returns 200 OK before rollout.`;
        b3 = `Step 3: Keep 1-click safe rollback ready if error rates spike.`;
      } else {
        b1 = `Step 1: Wire automated typecheck, test, and build verification steps.`;
        b2 = `Step 2: Confirm /api/health returns 200 OK before rollout.`;
        b3 = `Step 3: Keep 1-click safe rollback ready if error rates spike.`;
      }
      break;
    case "prod_ops":
      b1 = `Step 1: Watch uptime, latency, and /api/health metrics post-deploy${langLabel ? ` (${langLabel} service)` : ""}.`;
      b2 = `Step 2: Spot HTTP 5xx bursts and stack traces early.`;
      b3 = `Step 3: Follow calm rollback and fix notes in your monitor.`;
      break;
  }

  return {
    plainEnglishSummary,
    bulletPoints: [b1, b2, b3],
  };
}

/**
 * Generates a detailed, beginner-friendly Expected Result guide tailored cleanly
 * to the exact Project, Sprint difficulty, Role, Working Day topic, and Preferred Language.
 */
export function buildExpectedResultExample(
  projectNumber: number,
  roleId: RoleId,
  focus: string,
  trackName: string,
  sprintNumber = 1,
  workingDay = 1,
  preferredLanguage?: PreferredProjectLanguage
): string {
  const e = getDomainEntity(projectNumber, trackName);
  const langSuffix = preferredLanguage ? ` · ${getLanguageStackLabel(preferredLanguage)}` : "";
  const tag = `Project ${projectNumber} · Sprint ${sprintNumber} · Day ${workingDay} (${focus}${langSuffix})`;
  const isAdvanced = sprintNumber >= 4 || projectNumber >= 41;

  switch (roleId) {
    case "backend": {
      if (preferredLanguage === "python") {
        if (workingDay % 3 === 1) {
          return `# ${tag}\n# Python FastAPI Backend Handler: validate input (${e.badValue}) before saving to ${e.table}.\nfrom fastapi import APIRouter, HTTPException\nfrom pydantic import BaseModel\n\nrouter = APIRouter()\n\nclass Payload(BaseModel):\n    ${e.field}: int\n\n@router.post("${e.endpoint}", status_code=201)\ndef create_record(payload: Payload):\n    if payload.${e.field} <= 0:\n        raise HTTPException(status_code=400, detail="Invalid ${e.field}: blocked ${e.badValue}")\n    return {"ok": True, "table": "${e.table}", "sprint": ${sprintNumber}}`;
        }
        if (workingDay % 3 === 2) {
          return `# ${tag}\n# Python FastAPI GET Handler: clamp limit safely (1..50) when reading ${e.table}.\nfrom fastapi import APIRouter, Query\n\nrouter = APIRouter()\n\n@router.get("${e.endpoint}", status_code=200)\ndef list_records(limit: int = Query(default=10)):\n    safe_limit = min(50, max(1, limit))\n    return {"ok": True, "items": [], "limit": safe_limit, "endpoint": "${e.endpoint}"}`;
        }
        return `# ${tag}\n# Python FastAPI PATCH Handler: reject missing ID with HTTP 400 before updating.\nfrom fastapi import APIRouter, HTTPException\n\nrouter = APIRouter()\n\n@router.patch("${e.endpoint}", status_code=200)\ndef update_record(record_id: str | None = None, version: int = 1):\n    if not record_id:\n        raise HTTPException(status_code=400, detail="Missing record id — cannot update.")\n    return {"ok": True, "id": record_id, "version": version, "updated": True}`;
      }
      if (preferredLanguage === "java") {
        if (workingDay % 3 === 1) {
          return `// ${tag}\n// Java Spring Boot Backend Controller: validate input (${e.badValue}) before saving to ${e.table}.\n@RestController\n@RequestMapping("${e.endpoint}")\npublic class FeatureController {\n  @PostMapping\n  public ResponseEntity<?> create(@RequestBody Map<String, Object> body) {\n    int val = body != null && body.get("${e.field}") instanceof Number n ? n.intValue() : 0;\n    if (val <= 0) {\n      return ResponseEntity.status(400).body(Map.of("error", "Invalid ${e.field} (blocked ${e.badValue})"));\n    }\n    return ResponseEntity.status(201).body(Map.of("ok", true, "table", "${e.table}", "sprint", ${sprintNumber}));\n  }\n}`;
        }
        if (workingDay % 3 === 2) {
          return `// ${tag}\n// Java Spring Boot GET Endpoint: clamp query limit between 1 and 50.\n@RestController\n@RequestMapping("${e.endpoint}")\npublic class FeatureReadController {\n  @GetMapping\n  public ResponseEntity<?> list(@RequestParam(defaultValue = "10") int limit) {\n    int safeLimit = Math.min(50, Math.max(1, limit));\n    return ResponseEntity.status(200).body(Map.of("ok", true, "limit", safeLimit, "endpoint", "${e.endpoint}"));\n  }\n}`;
        }
        return `// ${tag}\n// Java Spring Boot PATCH Endpoint: guard missing ID (400) and optimistic version.\n@RestController\n@RequestMapping("${e.endpoint}")\npublic class FeatureUpdateController {\n  @PatchMapping\n  public ResponseEntity<?> update(@RequestBody Map<String, Object> body) {\n    Object id = body != null ? body.get("id") : null;\n    if (id == null || String.valueOf(id).isBlank()) {\n      return ResponseEntity.status(400).body(Map.of("error", "Missing record id — cannot update."));\n    }\n    return ResponseEntity.status(200).body(Map.of("ok", true, "id", id, "updated", true));\n  }\n}`;
      }
      if (preferredLanguage === "sql") {
        return `// ${tag}\n// Backend Transactional Service + PostgreSQL guard on ${e.table}\nexport async function handleTransaction(input: { ${e.field}: number; userId: string }) {\n  if (!input || input.${e.field} <= 0) {\n    return { status: 400, error: "Blocked ${e.badValue} before SQL transaction." };\n  }\n  // Parameterized SQL: INSERT INTO ${e.table} (user_id, ${e.field}) VALUES ($1, $2) RETURNING id;\n  return { status: 201, ok: true, table: "${e.table}" };\n}`;
      }
      if (preferredLanguage === "cloud_devops") {
        return `// ${tag}\n// Backend Service Handler with /api/health readiness and HTTP 400 input guard\nexport async function POST(req: Request) {\n  const body = await req.json().catch(() => null);\n  const val = Number(body?.${e.field});\n  if (!body || !Number.isFinite(val) || val <= 0) {\n    return Response.json({ error: "Invalid ${e.field} (${e.badValue})" }, { status: 400 });\n  }\n  return Response.json({ ok: true, table: "${e.table}", health: "200 OK" }, { status: 201 });\n}`;
      }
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
        return `// ${tag}\n// Goal: Let the user ${e.action} safely while preventing accidental double-clicks.\nexport function TaskScreen({ initialBusy = false }: { initialBusy?: boolean }) {\n  const [loading, setLoading] = useState(initialBusy); // True while waiting for API\n  const [error, setError] = useState<string | null>(null); // Holds friendly warning message\n\n  async function handleAction() {\n    if (loading) return; // Step 1: Ignore extra fast clicks while already saving\n    setLoading(true);\n    setError(null);\n\n    // Step 2: Send request to backend (${preferredLanguage ? getLanguageStackLabel(preferredLanguage) : "API"}) and check if it worked\n    const res = await fetch("${e.endpoint}", { method: "POST" });\n    if (!res.ok) {\n      setError("Could not ${e.action}. Please check ${e.badValue} and try again.");\n    }\n    setLoading(false); // Step 3: Unlock button when done\n  }\n\n  return (\n    <div>\n      {error && <p role="alert">{error}</p>}\n      <button disabled={loading} onClick={handleAction}>\n        {loading ? "Saving..." : "${e.uiItem}"}\n      </button>\n    </div>\n  );\n}`;
      }
      return `// ${tag}\n// Goal: Always handle Loading, Empty, and Ready list states cleanly for beginners.\nexport function DataStateList({ items, isLoading }: { items: string[]; isLoading: boolean }) {\n  // Step 1: Show loading message while data arrives\n  if (isLoading) return <p>Loading ${e.uiItem}...</p>;\n\n  // Step 2: Show helpful hint instead of a confusing blank white screen when empty\n  if (items.length === 0) return <p>No items found yet — try adding one or clearing filters.</p>;\n\n  // Step 3: Render each item clearly on screen\n  return <ul>{items.map((x) => <li key={x}>{x}</li>)}</ul>;\n}`;
    }
    case "data_eng": {
      const colName = e.field.replace(/[A-Z]/g, (m) => `_${m.toLowerCase()}`);
      const ddlHeader = `CREATE TABLE IF NOT EXISTS ${e.table} (\n  id TEXT PRIMARY KEY,\n  user_id TEXT NOT NULL,\n  ${colName} INTEGER NOT NULL CHECK (${colName} > 0),\n  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()\n);`;
      if (preferredLanguage === "python") {
        return `# ${tag}\n# Python Data Pipeline + SQL Constraint Check for ${e.table}\nimport psycopg\n\nSQL_MIGRATION = """\n${ddlHeader}\nCREATE INDEX IF NOT EXISTS idx_${e.table}_user ON ${e.table}(user_id);\n"""\n\ndef ingest_row(conn, row_id: str, user_id: str, val: int):\n    if val <= 0:\n        raise ValueError("Blocked invalid ${colName} <= 0 before DB insert")\n    conn.execute("INSERT INTO ${e.table} (id, user_id, ${colName}) VALUES (%s, %s, %s)", (row_id, user_id, val))`;
      }
      if (preferredLanguage === "java") {
        return `// ${tag}\n// Java JDBC Data Pipeline + SQL Migration for ${e.table}\nString ddl = """\n${ddlHeader}\n""";\ntry (PreparedStatement ps = conn.prepareStatement(\n    "SELECT id, ${colName} FROM ${e.table} WHERE user_id = ? AND ${colName} > 0 LIMIT 25")) {\n  ps.setString(1, "u_101");\n  ResultSet rs = ps.executeQuery();\n}`;
      }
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
      if (preferredLanguage === "python") {
        return `# ${tag}\n# Python Automation QA (pytest + Selenium): test API error & visible UI alert.\nimport pytest\nimport requests\nfrom selenium.webdriver.common.by import By\n\ndef test_${e.table}_rejects_invalid_and_shows_alert(driver):\n    bad_res = requests.post("http://localhost:3000${e.endpoint}", json={"${e.field}": 0})\n    assert bad_res.status_code == 400, "Expected 400 error for ${e.badValue}"\n\n    driver.get("http://localhost:3000")\n    driver.find_element(By.CSS_SELECTOR, "button").click()\n    assert driver.find_element(By.CSS_SELECTOR, "[role='alert']").is_displayed()`;
      }
      if (preferredLanguage === "java") {
        return `// ${tag}\n// Java Automation QA (TestNG + RestAssured / Selenium): verify error handling & UI alert.\nimport org.testng.Assert;\nimport org.testng.annotations.Test;\nimport static io.restassured.RestAssured.given;\n\npublic class FeatureAutomationQaTest {\n  @Test\n  public void testInvalidInputReturns400ErrorAndShowsAlert() {\n    int statusCode = given()\n        .contentType("application/json")\n        .body("{\\"${e.field}\\": 0}")\n        .when().post("${e.endpoint}")\n        .then().extract().statusCode();\n    Assert.assertEquals(statusCode, 400, "Expected 400 error for ${e.badValue}");\n  }\n}`;
      }
      if (preferredLanguage === "sql") {
        return `-- ${tag}\n-- Automation QA Data Integrity Assertion Script (verify constraints block ${e.badValue})\n-- Expected: constraint violation prevents 0/negative rows in ${e.table}\nSELECT COUNT(*) AS invalid_rows FROM ${e.table} WHERE ${e.field.replace(/[A-Z]/g, (m) => `_${m.toLowerCase()}`)} <= 0; -- ASSERT invalid_rows = 0`;
      }
      if (preferredLanguage === "cloud_devops") {
        return `// ${tag}\n// Automation QA CI Smoke Spec: verify staging endpoint & 400 error guard before deploy.\ntest("staging ${e.endpoint} rejects ${e.badValue} with 400", async ({ request }) => {\n  const res = await request.post("${e.endpoint}", { data: { ${e.field}: 0 } });\n  expect(res.status()).toBe(400);\n});`;
      }
      return `// ${tag}\n// Goal: Automatically click, test failure state, and assert the warning appears on screen.\ntest("${focus} shows clear error on bad input and succeeds cleanly", async ({ page }) => {\n  // Step 1: Click the main action button on screen\n  await page.getByRole("button", { name: /${e.uiItem}/i }).click();\n\n  // Step 2: Check that bad input (${e.badValue}) triggers a visible friendly alert box (never silent failure)\n  await expect(page.getByRole("alert")).toBeVisible();\n});`;
    case "designer":
      return `API Contract Specification (${tag}):\n- Purpose: Handle "${focus}" inside ${trackName}.\n- Address: POST ${e.endpoint}\n- What Browser Sends (Request JSON): { "${e.field}": 2, "note": "valid input" }\n  (Note: userId comes safely from server login cookie, never trusted from client body!)\n- Success Reply: 200 OK / 201 Created -> { ok: true, id: "rec_101" }\n- Error Replies:\n  - 400 Bad Request -> when user sends ${e.badValue}\n  - 409 Conflict -> if user already submitted the exact same duplicate action`;
    case "ui_ux":
      return `UI/UX Beginner-Friendly Screen Design (${tag}):\n- Layout: Show "${e.uiItem}" inside one clean, bordered card that fits a 360px phone cleanly (no horizontal scroll).\n- Interactive & Edge States (All 3 Must Be Planned):\n  1. Loading State: Show "Saving..." on the button and disable clicks so users cannot accidentally buy/submit twice.\n  2. Empty State: Show a clear message explaining there are no items yet and what button to click next.\n  3. Error State: Show a bright coral alert box in simple words explaining how to fix ${e.badValue}.`;
    case "security":
      return `Beginner-Friendly Security Audit (${tag}):\n1. Verify Who Is Calling (Session / Auth Check):\n   - Read userId strictly from the verified HTTP-only session cookie at ${e.endpoint}.\n   - Never trust ?userId=... in the URL; return HTTP 401/403 if tampered.\n2. Guard Inputs & Database:\n   - Validate '${e.field}' first and use parameterized queries (${preferredLanguage === "python" ? "%s" : preferredLanguage === "java" ? "?" : "$1"}) on '${e.table}' to block SQL injection & XSS scripts.\n3. Protect Private Data & Stop Spam:\n   - Strip passwords/emails from public JSON responses and rate-limit rapid guessing with HTTP 429.`;
    case "devops":
      if (preferredLanguage === "python") {
        return `# ${tag}\n# Python CI/CD Pipeline: ruff + pytest + Docker healthcheck + safe rollback.\njobs:\n  verify_release:\n    steps:\n      - run: ruff check . && pytest -q\n      - run: docker build -t roleloop-python:staging .\n      - run: curl -f https://staging.roleloop.in/api/health # 200 OK\n      # Rollback immediately if 5xx error spike > 1%`;
      }
      if (preferredLanguage === "java") {
        return `# ${tag}\n# Java CI/CD Pipeline: mvn test + package + /api/health probe + safe rollback.\njobs:\n  verify_release:\n    steps:\n      - run: mvn test && mvn package -DskipTests\n      - run: curl -f https://staging.roleloop.in/api/health # 200 OK\n      # Rollback immediately if 5xx error spike > 1%`;
      }
      return `# ${tag}\n# Goal: Automatically test & build every commit, check live /api/health, and keep fast rollback ready.\njobs:\n  verify_release:\n    steps:\n      # Step 1: Verify types, code formatting, unit tests, and production bundle\n      - run: npm run lint && npm test && npm run build\n      # Step 2: Verify the deployed server responds 200 OK at /api/health\n      - run: curl -f https://staging.roleloop.in/api/health\n      # Safety Rule: Auto-stop & rollback immediately if 5xx error rate rises`;
    case "prod_ops":
      return `Production Support & Stability Checklist (${tag}):\n1. Healthcheck Verification:\n   - Confirm GET /api/health returns 200 OK and ${e.endpoint} loads fast.\n2. Live Error Watch:\n   - Watch logs & metrics for 15 minutes after release to ensure zero 5xx spikes caused by ${e.badValue}.\n3. Fast Incident Recovery:\n   - If alerts trigger, roll back to the previous healthy release alias immediately before investigating root cause.`;
    case "ba":
      return `Business Rules & Validation Spec (${tag}):\n- Stakeholder Goal: Help users of ${trackName} smoothly ${e.action} with zero confusion.\n- Rule 1 (Normal Path): When valid data is submitted, save it once into ${e.table} and confirm clearly on screen.\n- Rule 2 (Error Path): When someone enters ${e.badValue}, block the action calmly and display helpful wording.\n- Out of Scope (Sprint ${sprintNumber}): Defer extra analytics/customization so core flow ships reliably.`;
    case "po":
      return `Clear User Story & Acceptance Criteria (${tag}):\n- User Story: As a customer using ${trackName}, I want "${focus}" to work clearly when I ${e.action} so my data stays accurate.\n- Acceptance Criteria (Testable Checks):\n  1. Given a signed-in user, When they enter valid info and click "${e.uiItem}", Then ${e.endpoint} saves cleanly and shows success confirmation.\n  2. Given bad input (${e.badValue}), When they submit, Then the app stops cleanly with a clear error message and zero lost data.`;
    case "scrum_master":
      return `Daily Team Sync & Unblock Summary (${tag}):\n- Sprint ${sprintNumber} Focus: Keep "${focus}" flowing smoothly across Design -> Code -> QA -> Deploy.\n- Active Unblock Plan: If ${e.endpoint} fields or ${e.table} sample rows are still finalizing, share an agreed sample JSON right away so Frontend & QA never sit idle.\n- Today's Finish Goal: Complete Day ${workingDay} code review & QA checks with zero open blockers.`;
    case "test_lead":
      return `QA Lead Final Release Sign-Off (${tag}):\n1. Confirm "${focus}" passes normal usage (${e.action}) AND failure handling (${e.badValue}).\n2. Verify automated test suite (${preferredLanguage === "python" ? "pytest" : preferredLanguage === "java" ? "TestNG/RestAssured" : "Playwright"}), phone layout (375px), and double-click protection all passed green.\n3. Sign-Off Decision: Approve Sprint ${sprintNumber} Day ${workingDay} for launch with zero open P0/P1 blocking bugs on ${e.endpoint}.`;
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
