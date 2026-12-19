import { getDetailedProjectSpec } from "./projects-100";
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
            "@test", "def test_", "assertequals", "restassured", "pytest", "selenium", "playwright", "webdriver", "status_code", "statuscode",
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

export type DomainFieldType = "int" | "float" | "string" | "temp_celsius";

export interface ProjectDomainEntity {
  shortName: string;
  table: string;
  endpoint: string;
  field: string;
  fieldType?: DomainFieldType;
  action: string;
  uiItem: string;
  badValue: string;
  shortBad: string;
}

export function getEntityFieldType(
  entity: Pick<ProjectDomainEntity, "field" | "fieldType">
): DomainFieldType {
  if (entity.fieldType) return entity.fieldType;
  switch (entity.field) {
    case "question":
    case "slotId":
    case "toolName":
    case "queryText":
    case "patientSlotId":
    case "checkpointId":
      return "string";
    case "threshold":
    case "similarityScore":
    case "passRate":
    case "confidence":
      return "float";
    case "tempCelsius":
      return "temp_celsius";
    default:
      return "int";
  }
}

export function getEntityFieldMeta(
  entity: Pick<ProjectDomainEntity, "field" | "fieldType">
) {
  const fieldType = getEntityFieldType(entity);
  switch (fieldType) {
    case "string":
      return {
        fieldType,
        tsType: "string",
        pyType: "str",
        sqlType: "TEXT",
        sqlCheck: (col: string) => `CHECK (length(trim(${col})) > 0)`,
        sqlValidWhere: (col: string) => `length(trim(${col})) > 0`,
        sqlInvalidWhere: (col: string) => `TRIM(${col}) = ''`,
        exampleJson: `"valid_sample"`,
        invalidJson: `""`,
        pyGuard: (v: string) => `not isinstance(${v}, str) or not ${v}.strip()`,
        tsGuard: (v: string) => `typeof ${v} !== "string" || ${v}.trim().length === 0`,
        badLabel: "blank string",
      };
    case "float":
      return {
        fieldType,
        tsType: "number",
        pyType: "float",
        sqlType: "DOUBLE PRECISION",
        sqlCheck: (col: string) => `CHECK (${col} >= 0 AND ${col} <= 1)`,
        sqlValidWhere: (col: string) => `${col} BETWEEN 0 AND 1`,
        sqlInvalidWhere: (col: string) => `${col} < 0 OR ${col} > 1`,
        exampleJson: `0.85`,
        invalidJson: `-0.1`,
        pyGuard: (v: string) =>
          `isinstance(${v}, bool) or not isinstance(${v}, (int, float)) or not math.isfinite(${v}) or not (0.0 <= ${v} <= 1.0)`,
        tsGuard: (v: string) =>
          `typeof ${v} !== "number" || !Number.isFinite(${v}) || ${v} < 0 || ${v} > 1`,
        badLabel: "out-of-range value (must be 0..1)",
      };
    case "temp_celsius":
      return {
        fieldType,
        tsType: "number",
        pyType: "float",
        sqlType: "DOUBLE PRECISION",
        sqlCheck: (col: string) => `CHECK (${col} >= -50 AND ${col} <= 100)`,
        sqlValidWhere: (col: string) => `${col} BETWEEN -50 AND 100`,
        sqlInvalidWhere: (col: string) => `${col} < -50 OR ${col} > 100`,
        exampleJson: `4.5`,
        invalidJson: `-999`,
        pyGuard: (v: string) =>
          `isinstance(${v}, bool) or not isinstance(${v}, (int, float)) or not math.isfinite(${v}) or not (-50.0 <= ${v} <= 100.0)`,
        tsGuard: (v: string) =>
          `typeof ${v} !== "number" || !Number.isFinite(${v}) || ${v} < -50 || ${v} > 100`,
        badLabel: "out-of-range tempCelsius (must be -50..100)",
      };
    case "int":
    default:
      return {
        fieldType: "int" as const,
        tsType: "number",
        pyType: "int",
        sqlType: "INTEGER",
        sqlCheck: (col: string) => `CHECK (${col} > 0)`,
        sqlValidWhere: (col: string) => `${col} > 0`,
        sqlInvalidWhere: (col: string) => `${col} <= 0`,
        exampleJson: `2`,
        invalidJson: `0`,
        pyGuard: (v: string) => `isinstance(${v}, bool) or not isinstance(${v}, int) or ${v} <= 0`,
        tsGuard: (v: string) => `typeof ${v} !== "number" || !Number.isInteger(${v}) || ${v} <= 0`,
        badLabel: "0 or negative integer",
      };
  }
}

const EXACT_PROJECT_ENTITIES: Record<number, ProjectDomainEntity> = {
  1: {
    shortName: "ShopFast",
    table: "cart_items",
    endpoint: "/api/checkout",
    field: "qty",
    action: "complete flash-sale checkout",
    uiItem: "Buy Sneakers Button",
    badValue: "0 qty or expired coupon",
    shortBad: "0 qty",
  },
  2: {
    shortName: "UPI PulseGuard",
    table: "upi_ledger",
    endpoint: "/api/upi/pay",
    field: "amountPaise",
    action: "send UPI payment",
    uiItem: "Pay Now Button",
    badValue: "0/negative paise or double tap",
    shortBad: "0 paise",
  },
  3: {
    shortName: "DocuTruth RAG",
    table: "policy_citations",
    endpoint: "/api/rag/ask",
    field: "question",
    fieldType: "string",
    action: "verify policy citation",
    uiItem: "Ask Policy Button",
    badValue: "blank question or ungrounded claim",
    shortBad: "blank query",
  },
  4: {
    shortName: "PulseCare",
    table: "clinic_slots",
    endpoint: "/api/bookings",
    field: "slotId",
    fieldType: "string",
    action: "book clinic slot",
    uiItem: "Book Slot Button",
    badValue: "double-booked slot or blank phone",
    shortBad: "booked slot",
  },
  5: {
    shortName: "VeriPay RiskGuard",
    table: "risk_events",
    endpoint: "/api/risk/score",
    field: "txAmountPaise",
    action: "score transaction velocity",
    uiItem: "Verify Card Button",
    badValue: "missing deviceId or negative amount",
    shortBad: "0 amount",
  },
  6: {
    shortName: "RuralLearn",
    table: "quiz_checkpoints",
    endpoint: "/api/quiz/sync",
    field: "answerCount",
    action: "sync offline quiz answers",
    uiItem: "Sync Quiz Button",
    badValue: "empty answers or stale checkpoint",
    shortBad: "empty quiz",
  },
  7: {
    shortName: "FairHire AI",
    table: "candidate_evals",
    endpoint: "/api/resumes/screen",
    field: "skillScore",
    action: "redact PII and score skills",
    uiItem: "Screen Resume Button",
    badValue: "empty resume or raw PII leak",
    shortBad: "empty resume",
  },
  8: {
    shortName: "ColdChain Alert",
    table: "sensor_alerts",
    endpoint: "/api/coldchain/ping",
    field: "tempCelsius",
    fieldType: "temp_celsius",
    action: "flag truck cooling drift",
    uiItem: "Acknowledge Alert Button",
    badValue: "missing truckId or >8C breach",
    shortBad: ">8C temp",
  },
  9: {
    shortName: "MediSafe Vault",
    table: "lab_share_tokens",
    endpoint: "/api/vault/share",
    field: "ttlHours",
    action: "issue expiring lab report link",
    uiItem: "Share Report Button",
    badValue: "expired link or unauthorized viewer",
    shortBad: "expired link",
  },
  10: {
    shortName: "CrowdPass",
    table: "seat_leases",
    endpoint: "/api/tickets/hold",
    field: "seatCount",
    action: "hold concert seats fairly",
    uiItem: "Hold Seats Button",
    badValue: "0 seats or scalper cap >4",
    shortBad: "0 seats",
  },
  101: {
    shortName: "AI Live #1",
    table: "rag_citations",
    endpoint: "/api/ai/rag",
    field: "threshold",
    fieldType: "float",
    action: "rank grounded policy chunks",
    uiItem: "Run RAG Search",
    badValue: "empty query or low similarity",
    shortBad: "empty query",
  },
  102: {
    shortName: "AI Live #2",
    table: "firewall_logs",
    endpoint: "/api/ai/firewall",
    field: "riskScore",
    action: "block prompt injection attacks",
    uiItem: "Inspect Prompt Button",
    badValue: "jailbreak override or Base64 payload",
    shortBad: "jailbreak input",
  },
  103: {
    shortName: "AI Live #3",
    table: "tool_dispatches",
    endpoint: "/api/ai/tools",
    field: "toolName",
    fieldType: "string",
    action: "validate tool JSON schema",
    uiItem: "Dispatch Tool Button",
    badValue: "malformed JSON or blocked delete tool",
    shortBad: "bad JSON",
  },
  104: {
    shortName: "AI Live #4",
    table: "pii_redactions",
    endpoint: "/api/ai/dpdp-redact",
    field: "maskedCount",
    action: "scrub Aadhaar and PAN PII",
    uiItem: "Scrub PII Button",
    badValue: "raw Aadhaar or unmasked UPI",
    shortBad: "raw PII",
  },
  105: {
    shortName: "AI Live #5",
    table: "token_budgets",
    endpoint: "/api/ai/budget-guard",
    field: "tokenCount",
    action: "halt runaway agent loops",
    uiItem: "Check Budget Button",
    badValue: "loop depth >5 or 0 budget",
    shortBad: "loop spike",
  },
  106: {
    shortName: "AI Live #6",
    table: "semantic_cache",
    endpoint: "/api/ai/cache",
    field: "similarityScore",
    fieldType: "float",
    action: "serve semantic cache hits",
    uiItem: "Query Cache Button",
    badValue: "empty prompt or stale user key",
    shortBad: "empty prompt",
  },
  107: {
    shortName: "AI Live #7",
    table: "eval_runs",
    endpoint: "/api/ai/evals",
    field: "passRate",
    fieldType: "float",
    action: "run prompt regression evals",
    uiItem: "Run Eval Gate",
    badValue: "below-threshold score or empty suite",
    shortBad: "failing eval",
  },
  108: {
    shortName: "AI Live #8",
    table: "triage_routes",
    endpoint: "/api/ai/triage",
    field: "confidence",
    fieldType: "float",
    action: "route high-risk tickets",
    uiItem: "Route Ticket Button",
    badValue: "missing ticket or low confidence",
    shortBad: "low confidence",
  },
  109: {
    shortName: "AI Live #9",
    table: "patch_audits",
    endpoint: "/api/ai/patch-audit",
    field: "severityCount",
    action: "scan AI code patches",
    uiItem: "Scan Patch Button",
    badValue: "SQL injection or leaked secret",
    shortBad: "unsafe patch",
  },
  110: {
    shortName: "AI Live #10",
    table: "ats_scores",
    endpoint: "/api/ai/ats-score",
    field: "evidenceScore",
    action: "score STAR interview evidence",
    uiItem: "Score Answer Button",
    badValue: "vague buzzwords or empty answer",
    shortBad: "empty answer",
  },
};

function makeShortName(name: string, projectNumber: number): string {
  const prefix = name.split(":")[0]?.trim() || `Project ${projectNumber}`;
  if (projectNumber > 100) {
    return `AI Live #${projectNumber - 100}`;
  }
  const words = prefix.split(/\s+/).filter(Boolean);
  return words.slice(0, 2).join(" ");
}

export function getDomainEntity(
  projectNumber: number,
  trackName = ""
): ProjectDomainEntity {
  const exact = EXACT_PROJECT_ENTITIES[projectNumber];
  if (exact) return exact;

  const spec =
    projectNumber >= 1 && projectNumber <= 125
      ? getDetailedProjectSpec(projectNumber)
      : null;
  const effectiveName = spec?.name ?? trackName;
  const baseTrack = spec?.baseTrackId ?? "";
  const shortName = makeShortName(effectiveName, projectNumber);
  const lower = `${effectiveName} ${spec?.domain ?? ""} ${trackName}`.toLowerCase();

  if (projectNumber > 100) {
    const slug = `ai-${projectNumber}`;
    return {
      shortName,
      table: `ai_lab_${projectNumber}_runs`,
      endpoint: `/api/ai-lab/${slug}`,
      field: "score",
      action: `run ${shortName} safety guardrail`,
      uiItem: `Run ${shortName}`,
      badValue: "empty payload or policy violation",
      shortBad: "bad payload",
    };
  }

  if (baseTrack === "fintrack" || /\b(upi|wallet|payout|ledger|fx|rent|gst|loan|sub|bill|clearing)\b/.test(lower)) {
    return {
      shortName,
      table: "ledger_entries",
      endpoint: `/api/fintech/p${projectNumber}`,
      field: "amountPaise",
      action: "process verified payment entry",
      uiItem: `${shortName} Submit`,
      badValue: "0 or negative paise amount",
      shortBad: "0 paise",
    };
  }
  if (baseTrack === "supportai" || /\b(rag|prompt|copilot|triage|guardrail|citation|mcp|incident)\b/.test(lower)) {
    return {
      shortName,
      table: "ai_guard_events",
      endpoint: `/api/copilot/p${projectNumber}`,
      field: "queryText",
      fieldType: "string",
      action: "validate AI guardrail response",
      uiItem: `${shortName} Run`,
      badValue: "blank prompt or unsafe override",
      shortBad: "blank prompt",
    };
  }
  if (baseTrack === "medibook" || /\b(clinic|hospital|icu|blood|drug|lab|teleconsult|fhir|surge)\b/.test(lower)) {
    return {
      shortName,
      table: "clinical_records",
      endpoint: `/api/clinic/p${projectNumber}`,
      field: "patientSlotId",
      fieldType: "string",
      action: "verify safe clinical workflow",
      uiItem: `${shortName} Confirm`,
      badValue: "conflicting slot or missing ID",
      shortBad: "missing ID",
    };
  }
  if (baseTrack === "shieldml" || /\b(fraud|risk|voice|cloudwaste|canary|bot|abuse|telemetry)\b/.test(lower)) {
    return {
      shortName,
      table: "risk_signals",
      endpoint: `/api/risk/p${projectNumber}`,
      field: "riskScore",
      action: "evaluate risk guardrails",
      uiItem: `${shortName} Check`,
      badValue: "missing signal or negative score",
      shortBad: "bad signal",
    };
  }
  if (baseTrack === "edustream" || /\b(learn|a11y|caption|exam|bitrate|sandbox|collab|cdn)\b/.test(lower)) {
    return {
      shortName,
      table: "learning_sessions",
      endpoint: `/api/learn/p${projectNumber}`,
      field: "checkpointId",
      fieldType: "string",
      action: "sync learning checkpoint",
      uiItem: `${shortName} Save`,
      badValue: "empty submission or stale version",
      shortBad: "empty input",
    };
  }
  if (baseTrack === "talentllm" || /\b(hire|skill|shift|eval|bias|resume)\b/.test(lower)) {
    return {
      shortName,
      table: "evaluation_records",
      endpoint: `/api/evals/p${projectNumber}`,
      field: "scoreValue",
      action: "run fair rubric evaluation",
      uiItem: `${shortName} Evaluate`,
      badValue: "blank input or bias violation",
      shortBad: "blank input",
    };
  }
  if (baseTrack === "fleetops" || /\b(fleet|coldchain|metro|food|evgrid|agri|flood|eta|geo|hub|dock|crisis)\b/.test(lower)) {
    return {
      shortName,
      table: "dispatch_events",
      endpoint: `/api/dispatch/p${projectNumber}`,
      field: "routeUnits",
      action: "update live dispatch state",
      uiItem: `${shortName} Dispatch`,
      badValue: "missing routeId or invalid units",
      shortBad: "bad route",
    };
  }
  if (baseTrack === "docvault" || /\b(vault|phish|consent|secret|tenant|webhook|keyrotate|audit|zerotrust|sbom)\b/.test(lower)) {
    return {
      shortName,
      table: "security_audits",
      endpoint: `/api/security/p${projectNumber}`,
      field: "tokenTtl",
      action: "enforce security audit policy",
      uiItem: `${shortName} Verify`,
      badValue: "tampered token or missing auth",
      shortBad: "bad token",
    };
  }
  if (baseTrack === "eventpass" || /\b(pass|ticket|escrow|tokenbucket|seatlock|waitroom|scalp|load|canary)\b/.test(lower)) {
    return {
      shortName,
      table: "ticket_leases",
      endpoint: `/api/events/p${projectNumber}`,
      field: "seatQty",
      action: "reserve fair event allocation",
      uiItem: `${shortName} Reserve`,
      badValue: "0 seats or expired lease",
      shortBad: "0 seats",
    };
  }

  return {
    shortName,
    table: projectNumber <= 10 ? "cart_items" : "orders",
    endpoint: `/api/commerce/p${projectNumber}`,
    field: "qty",
    action: "complete commerce order",
    uiItem: `${shortName} Checkout`,
    badValue: "0 qty or sold-out stock",
    shortBad: "0 qty",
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
  const rawFirst = (scenario ?? "")
    .split(/(?<=[.!?])\s+/)[0]
    ?.replace(/[.!?]+$/g, "")
    .replace(/\b(Node|Next|React)\.js\b/gi, "$1JS")
    .replace(/\./g, "")
    .trim();
  const sprintPhaseNote = (
    sprintNumber === 1
      ? `Build the safe core flow for ${e.endpoint} inside ${e.shortName}${langLabel ? ` (${langLabel})` : ""}`
      : sprintNumber === 2
        ? `Block bad mistakes like ${e.badValue} calmly before saving${langLabel ? ` (${langLabel})` : ""}`
        : sprintNumber === 3
          ? `Connect UI, ${e.endpoint}, and saved ${e.table} cleanly${langLabel ? ` using ${langLabel}` : ""}`
          : sprintNumber === 4
            ? `Speed up lookups and lock down safety guards${langLabel ? ` in ${langLabel}` : ""}`
            : `Keep ${e.shortName} fast and steady under heavy real traffic${langLabel ? ` (${langLabel})` : ""}`
  ).replace(/[.!?]+/g, "");

  const plainEnglishSummary = rawFirst
    ? `Real Problem to Solve (Day ${workingDay}): ${rawFirst}. ${sprintPhaseNote}.`
    : `Real Problem to Solve (Day ${workingDay}): Protect ${e.shortName} when users ${e.action}. ${sprintPhaseNote}.`;

  let b1 = `Step 1: Build core flow inside ${e.endpoint}.`;
  let b2 = `Step 2: Reject ${e.shortBad} without app crashes.`;
  let b3 = `Step 3: Test happy and error cases cleanly.`;

  switch (roleId) {
    case "ba":
      b1 = `Step 1: Write ${e.shortName} rules for ${e.uiItem}.`;
      b2 = `Step 2: Define error behavior when ${e.shortBad} occurs.`;
      b3 = `Step 3: List Sprint ${sprintNumber} scope and exclusions.`;
      break;
    case "po":
      b1 = `Step 1: Frame ${e.shortName} story for ${e.uiItem}.`;
      b2 = `Step 2: Add Given/When/Then checks for ${e.shortBad}.`;
      b3 = `Step 3: Ensure failed ${e.endpoint} keeps user data.`;
      break;
    case "ui_ux":
      b1 = `Step 1: Sketch ${e.shortName} 360px phone and desktop screens.`;
      b2 = `Step 2: Plan Loading, Empty, and ${e.shortBad} error alert.`;
      b3 = `Step 3: Check ${e.uiItem} tap target and contrast.`;
      break;
    case "designer":
      b1 =
        preferredLanguage === "python"
          ? `Step 1: Define FastAPI JSON schema for ${e.endpoint}.`
          : preferredLanguage === "java"
            ? `Step 1: Define Spring Boot DTO schema for ${e.endpoint}.`
            : `Step 1: Define JSON request/reply schema for ${e.endpoint}.`;
      b2 = `Step 2: Map 200/201 success vs 400/409 error codes.`;
      b3 = `Step 3: Match ${e.field} across UI, API, and ${e.table}.`;
      break;
    case "scrum_master":
      b1 = `Step 1: Review ${e.shortName} progress across Build and QA.`;
      b2 = `Step 2: Unblock teammates using sample ${e.endpoint} payloads.`;
      b3 = `Step 3: Assign Day ${workingDay} action owners cleanly.`;
      break;
    case "frontend":
      b1 = `Step 1: Build ${e.uiItem} UI calling ${e.endpoint}.`;
      b2 = `Step 2: Disable button while loading; show ${e.shortBad} alert.`;
      b3 = `Step 3: Verify ${e.shortName} fits 375px phones cleanly.`;
      break;
    case "backend":
      if (preferredLanguage === "python") {
        b1 = `Step 1: Build Python FastAPI handler for ${e.endpoint}.`;
        b2 = `Step 2: Guard ${e.shortBad} with Pydantic and HTTPException(400).`;
        b3 = `Step 3: Save into ${e.table} and verify with pytest.`;
      } else if (preferredLanguage === "java") {
        b1 = `Step 1: Build Java Spring Boot controller for ${e.endpoint}.`;
        b2 = `Step 2: Return ResponseEntity 400 on ${e.shortBad}.`;
        b3 = `Step 3: Save into ${e.table} and verify with JUnit.`;
      } else if (preferredLanguage === "sql") {
        b1 = `Step 1: Build ${e.endpoint} handler targeting ${e.table}.`;
        b2 = `Step 2: Reject ${e.shortBad} with 400 before DB write.`;
        b3 = `Step 3: Verify atomic SQL commit and rollback.`;
      } else if (preferredLanguage === "cloud_devops") {
        b1 = `Step 1: Build ${e.endpoint} service with /api/health probe.`;
        b2 = `Step 2: Reject ${e.shortBad} with 400 JSON logs.`;
        b3 = `Step 3: Verify ${e.table} persistence on staging.`;
      } else {
        b1 = `Step 1: Write TS/JS API handler for ${e.endpoint}.`;
        b2 = `Step 2: Reject ${e.shortBad} early with HTTP 400.`;
        b3 = `Step 3: Save cleanly into ${e.table} and verify.`;
      }
      break;
    case "data_eng":
      if (preferredLanguage === "python") {
        b1 = `Step 1: Write Python pipeline and SQL for ${e.table}.`;
        b2 = `Step 2: Block ${e.shortBad} rows via CHECK rules.`;
        b3 = `Step 3: Run parameterized psycopg query with indexes.`;
      } else if (preferredLanguage === "java") {
        const fm = getEntityFieldMeta(e);
        b1 = `Step 1: Write Java JDBC SQL schema for ${e.table}.`;
        b2 = `Step 2: Enforce NOT NULL and ${fm.sqlCheck(e.field)}.`;
        b3 = `Step 3: Verify index speed via EXPLAIN ANALYZE.`;
      } else {
        b1 = `Step 1: Create PostgreSQL table and constraints for ${e.table}.`;
        b2 = `Step 2: Block ${e.shortBad} via NOT NULL and CHECK.`;
        b3 = `Step 3: Add B-Tree index and LIMIT for speed.`;
      }
      break;
    case "security":
      b1 = `Step 1: Audit ${e.endpoint} for auth bypass or tampering.`;
      b2 = `Step 2: Read user identity only from signed sessions.`;
      b3 = `Step 3: Parameterize ${e.table} SQL and rate limits.`;
      break;
    case "manual_qa":
      b1 = `Step 1: Test ${e.uiItem} happy path on ${e.endpoint}.`;
      b2 = `Step 2: Break it with ${e.shortBad} and double-taps.`;
      b3 = `Step 3: Log Expected vs Actual on 375px screens.`;
      break;
    case "auto_qa":
      if (preferredLanguage === "python") {
        b1 = `Step 1: Write Python Playwright + pytest test for ${e.endpoint}.`;
        b2 = `Step 2: Assert ${e.shortBad} shows 400 and visible alert.`;
        b3 = `Step 3: Run pytest Playwright checks in CI.`;
      } else if (preferredLanguage === "java") {
        b1 = `Step 1: Write Java Selenium + TestNG test for ${e.endpoint}.`;
        b2 = `Step 2: Assert ${e.shortBad} returns 400 and alert.`;
        b3 = `Step 3: Run mvn test Selenium regression suite.`;
      } else {
        b1 = `Step 1: Write JS Playwright test clicking ${e.uiItem}.`;
        b2 = `Step 2: Assert ${e.shortBad} shows visible role alert.`;
        b3 = `Step 3: Run Playwright happy and error checks.`;
      }
      break;
    case "test_lead":
      b1 = `Step 1: Review ${e.shortName} manual and CI test logs.`;
      b2 = `Step 2: Verify ${e.shortBad} handling and 375px layout.`;
      b3 = `Step 3: Sign off ${e.endpoint} with zero blockers.`;
      break;
    case "devops":
      if (preferredLanguage === "python") {
        b1 = `Step 1: Wire CI for ruff, pytest, and Docker.`;
        b2 = `Step 2: Verify /api/health and ${e.endpoint} return 200.`;
        b3 = `Step 3: Keep 1-click rollback ready for ${e.shortName}.`;
      } else if (preferredLanguage === "java") {
        b1 = `Step 1: Wire CI for mvn test and package.`;
        b2 = `Step 2: Verify /api/health and ${e.endpoint} return 200.`;
        b3 = `Step 3: Keep 1-click rollback ready for ${e.shortName}.`;
      } else {
        b1 = `Step 1: Wire lint, unit test, and build gates.`;
        b2 = `Step 2: Verify /api/health and ${e.endpoint} return 200.`;
        b3 = `Step 3: Keep 1-click rollback ready for ${e.shortName}.`;
      }
      break;
    case "prod_ops":
      b1 = `Step 1: Watch ${e.endpoint} uptime and /api/health metrics.`;
      b2 = `Step 2: Spot 5xx bursts caused by ${e.shortBad}.`;
      b3 = `Step 3: Follow calm rollback notes for ${e.shortName}.`;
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
  const fm = getEntityFieldMeta(e);
  const langSuffix = preferredLanguage ? ` · ${getLanguageStackLabel(preferredLanguage)}` : "";
  const tag = `Project ${projectNumber} · Sprint ${sprintNumber} · Day ${workingDay} (${focus}${langSuffix})`;
  const isAdvanced = sprintNumber >= 4 || projectNumber >= 41;

  switch (roleId) {
    case "backend": {
      if (preferredLanguage === "python") {
        if (workingDay % 3 === 1) {
          const needsMath = fm.fieldType === "float" || fm.fieldType === "temp_celsius";
          const mathImport = needsMath ? "import math\n" : "";
          return `# ${tag}\n# Python FastAPI Backend Handler: validate input (${e.badValue}) before saving to ${e.table}.\n${mathImport}from fastapi import APIRouter, HTTPException\nfrom pydantic import BaseModel\n\nrouter = APIRouter()\n\nclass Payload(BaseModel):\n    ${e.field}: ${fm.pyType}\n\n@router.post("${e.endpoint}", status_code=201)\ndef create_record(payload: Payload):\n    if ${fm.pyGuard(`payload.${e.field}`)}:\n        raise HTTPException(status_code=400, detail="Invalid ${e.field}: blocked ${e.badValue}")\n    return {"ok": True, "table": "${e.table}", "sprint": ${sprintNumber}}`;
        }
        if (workingDay % 3 === 2) {
          return `# ${tag}\n# Python FastAPI GET Handler: clamp limit safely (1..50) when reading ${e.table}.\nfrom fastapi import APIRouter, Query\n\nrouter = APIRouter()\n\n@router.get("${e.endpoint}", status_code=200)\ndef list_records(limit: int = Query(default=10)):\n    safe_limit = min(50, max(1, limit))\n    return {"ok": True, "items": [], "limit": safe_limit, "endpoint": "${e.endpoint}"}`;
        }
        return `# ${tag}\n# Python FastAPI PATCH Handler: validate Pydantic body and reject blank ID with HTTP 400 before updating.\nfrom fastapi import APIRouter, HTTPException\nfrom pydantic import BaseModel\n\nrouter = APIRouter()\n\nclass UpdatePayload(BaseModel):\n    record_id: str | None = None\n    version: int = 1\n\n@router.patch("${e.endpoint}", status_code=200)\ndef update_record(payload: UpdatePayload):\n    record_id = payload.record_id.strip() if isinstance(payload.record_id, str) else ""\n    if not record_id:\n        raise HTTPException(status_code=400, detail="Missing record id — cannot update.")\n    return {"ok": True, "id": record_id, "version": payload.version, "updated": True}`;
      }
      if (preferredLanguage === "java") {
        if (workingDay % 3 === 1) {
          const javaParseAndGuard =
            fm.fieldType === "string"
              ? `Object raw = body != null ? body.get("${e.field}") : null;\n    String val = raw instanceof String s ? s.trim() : "";\n    if (val.isEmpty()) {`
              : fm.fieldType === "float"
                ? `Object raw = body != null ? body.get("${e.field}") : null;\n    Double val = raw instanceof Number n && Double.isFinite(n.doubleValue()) ? n.doubleValue() : null;\n    if (val == null || val < 0.0 || val > 1.0) {`
                : fm.fieldType === "temp_celsius"
                  ? `Object raw = body != null ? body.get("${e.field}") : null;\n    Double val = raw instanceof Number n && Double.isFinite(n.doubleValue()) ? n.doubleValue() : null;\n    if (val == null || val < -50.0 || val > 100.0) {`
                  : `Object raw = body != null ? body.get("${e.field}") : null;\n    Integer val = raw instanceof Number n && Double.isFinite(n.doubleValue()) && Math.floor(n.doubleValue()) == n.doubleValue() ? n.intValue() : null;\n    if (val == null || val <= 0) {`;
          return `// ${tag}\n// Java Spring Boot Backend Controller: validate input (${e.badValue}) before saving to ${e.table}.\n@RestController\n@RequestMapping("${e.endpoint}")\npublic class FeatureController {\n  @PostMapping\n  public ResponseEntity<?> create(@RequestBody Map<String, Object> body) {\n    ${javaParseAndGuard}\n      return ResponseEntity.status(400).body(Map.of("error", "Invalid ${e.field} (blocked ${e.badValue})"));\n    }\n    return ResponseEntity.status(201).body(Map.of("ok", true, "table", "${e.table}", "sprint", ${sprintNumber}));\n  }\n}`;
        }
        if (workingDay % 3 === 2) {
          return `// ${tag}\n// Java Spring Boot GET Endpoint: clamp query limit between 1 and 50.\n@RestController\n@RequestMapping("${e.endpoint}")\npublic class FeatureReadController {\n  @GetMapping\n  public ResponseEntity<?> list(@RequestParam(defaultValue = "10") int limit) {\n    int safeLimit = Math.min(50, Math.max(1, limit));\n    return ResponseEntity.status(200).body(Map.of("ok", true, "limit", safeLimit, "endpoint", "${e.endpoint}"));\n  }\n}`;
        }
        return `// ${tag}\n// Java Spring Boot PATCH Endpoint: guard missing ID (400) and optimistic version.\n@RestController\n@RequestMapping("${e.endpoint}")\npublic class FeatureUpdateController {\n  @PatchMapping\n  public ResponseEntity<?> update(@RequestBody Map<String, Object> body) {\n    Object id = body != null ? body.get("id") : null;\n    if (id == null || String.valueOf(id).isBlank()) {\n      return ResponseEntity.status(400).body(Map.of("error", "Missing record id — cannot update."));\n    }\n    return ResponseEntity.status(200).body(Map.of("ok", true, "id", id, "updated", true));\n  }\n}`;
      }
      if (preferredLanguage === "sql") {
        return `// ${tag}\n// Backend Transactional Service + PostgreSQL guard on ${e.table}\nexport async function handleTransaction(input: { ${e.field}: ${fm.tsType}; userId: string }) {\n  if (!input || ${fm.tsGuard(`input.${e.field}`)}) {\n    return { status: 400, error: "Blocked ${e.badValue} before SQL transaction." };\n  }\n  // Parameterized SQL: INSERT INTO ${e.table} (user_id, ${e.field}) VALUES ($1, $2) RETURNING id;\n  return { status: 201, ok: true, table: "${e.table}" };\n}`;
      }
      if (preferredLanguage === "cloud_devops") {
        return `// ${tag}\n// Backend Service Handler with /api/health readiness and HTTP 400 input guard\nexport async function POST(req: Request) {\n  const body = await req.json().catch(() => null);\n  if (!body || typeof body !== "object" || Array.isArray(body)) {\n    return Response.json({ error: "Invalid JSON object body" }, { status: 400 });\n  }\n  const val = (body as Record<string, unknown>).${e.field};\n  if (${fm.tsGuard("val")}) {\n    return Response.json({ error: "Invalid ${e.field} (${e.badValue})" }, { status: 400 });\n  }\n  return Response.json({ ok: true, table: "${e.table}", health: "200 OK" }, { status: 201 });\n}`;
      }
      if (workingDay % 3 === 1) {
        return `// ${tag}\n// Goal: Save valid data safely, and stop bad input (${e.badValue}) early.\nexport async function POST(req: Request) {\n  // Step 1: Parse the JSON object safely sent by the user's browser\n  const body = await req.json().catch(() => null);\n  if (!body || typeof body !== "object" || Array.isArray(body)) {\n    return Response.json({ error: "Invalid JSON object body." }, { status: 400 });\n  }\n  const val = (body as Record<string, unknown>).${e.field};\n\n  // Step 2: Strictly validate ${e.field} (${fm.fieldType}) BEFORE touching the database\n  if (${fm.tsGuard("val")}) {\n    return Response.json(\n      { error: "Please send a valid ${e.field} (blocked ${e.badValue})." },\n      { status: 400 } // 400 means 'Bad Input' — safe, friendly rejection!\n    );\n  }\n\n  // Step 3: Everything looks good -> confirm creation cleanly in ${e.table}\n  return Response.json({ ok: true, table: "${e.table}", sprint: ${sprintNumber} }, { status: 201 });\n}`;
      }
      if (workingDay % 3 === 2) {
        return `// ${tag}\n// Goal: Read a safe, limited list of rows from ${e.table} (never freeze the DB with 1M rows!).\nexport async function GET(req: Request) {\n  // Step 1: Read query limit from URL (for example ?limit=10)\n  const url = new URL(req.url);\n\n  // Step 2: Default empty ?limit= to 10, reject floats/non-integers, and clamp 1..50\n  const limitParam = url.searchParams.get("limit");\n  const parsedLimit = limitParam === null || limitParam.trim() === "" ? 10 : Number(limitParam);\n  if (!Number.isInteger(parsedLimit)) {\n    return Response.json({ error: "limit must be an integer." }, { status: 400 });\n  }\n  const limit = Math.min(50, Math.max(1, parsedLimit));\n\n  // Step 3: Return clean 200 OK JSON safely from ${e.table}\n  return Response.json(\n    { ok: true, items: [], limit, endpoint: "${e.endpoint}" },\n    { status: 200 }\n  );\n}`;
      }
      return `// ${tag}\n// Goal: Update an existing record safely while checking missing IDs and concurrent edits.\nexport async function PATCH(req: Request) {\n  // Step 1: Parse the incoming JSON object safely\n  const body = await req.json().catch(() => null);\n  if (!body || typeof body !== "object" || Array.isArray(body)) {\n    return Response.json({ error: "Invalid JSON object body." }, { status: 400 });\n  }\n  const id = typeof (body as Record<string, unknown>).id === "string" ? String((body as Record<string, unknown>).id).trim() : "";\n  const rawVersion = (body as Record<string, unknown>).version;\n  const version = typeof rawVersion === "number" && Number.isInteger(rawVersion) && rawVersion >= 1 ? rawVersion : 1;\n\n  // Step 2: If 'id' is empty, stop immediately with HTTP 400 so we never update the wrong row\n  if (!id) {\n    return Response.json({ error: "Missing record id — cannot update." }, { status: 400 });\n  }\n\n  // Step 3: ${isAdvanced ? "Check matching version so two people editing at once don't overwrite each other." : "Confirm clean safe update on the server."}\n  return Response.json({ ok: true, id, version, updated: true }, { status: 200 });\n}`;
    }
    case "frontend": {
      if (workingDay % 2 === 1) {
        return `// ${tag}\n// Goal: Let the user ${e.action} safely while preventing accidental double-clicks.\nexport function TaskScreen({ initialBusy = false }: { initialBusy?: boolean }) {\n  const [loading, setLoading] = useState(initialBusy); // True while waiting for API\n  const [error, setError] = useState<string | null>(null); // Holds friendly warning message\n\n  async function handleAction() {\n    if (loading) return; // Step 1: Ignore extra fast clicks while already saving\n    setLoading(true);\n    setError(null);\n\n    // Step 2: Send request to backend (${preferredLanguage ? getLanguageStackLabel(preferredLanguage) : "API"}) and always unlock button\n    try {\n      const res = await fetch("${e.endpoint}", { method: "POST" });\n      if (!res.ok) {\n        setError("Could not ${e.action}. Please check ${e.badValue} and try again.");\n      }\n    } catch {\n      setError("Network error while trying to ${e.action}. Please try again.");\n    } finally {\n      setLoading(false); // Step 3: Unlock button even if request throws\n    }\n  }\n\n  return (\n    <div>\n      {error && <p role="alert">{error}</p>}\n      <button disabled={loading} onClick={handleAction}>\n        {loading ? "Saving..." : "${e.uiItem}"}\n      </button>\n    </div>\n  );\n}`;
      }
      return `// ${tag}\n// Goal: Always handle Loading, Empty, and Ready list states cleanly for beginners.\nexport function DataStateList({ items, isLoading }: { items: string[]; isLoading: boolean }) {\n  // Step 1: Show loading message while data arrives\n  if (isLoading) return <p>Loading ${e.uiItem}...</p>;\n\n  // Step 2: Show helpful hint instead of a confusing blank white screen when empty\n  if (items.length === 0) return <p>No items found yet — try adding one or clearing filters.</p>;\n\n  // Step 3: Render each item clearly on screen\n  return <ul>{items.map((x) => <li key={x}>{x}</li>)}</ul>;\n}`;
    }
    case "data_eng": {
      const colName = e.field.replace(/[A-Z]/g, (m) => `_${m.toLowerCase()}`);
      const ddlHeader = `CREATE TABLE IF NOT EXISTS ${e.table} (\n  id TEXT PRIMARY KEY,\n  user_id TEXT NOT NULL,\n  ${colName} ${fm.sqlType} NOT NULL ${fm.sqlCheck(colName)},\n  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()\n);`;
      if (preferredLanguage === "python") {
        const needsMath = fm.fieldType === "float" || fm.fieldType === "temp_celsius";
        const mathImport = needsMath ? "import math\n" : "";
        return `# ${tag}\n# Python Data Pipeline + SQL Constraint Check for ${e.table}\n${mathImport}import psycopg\n\nSQL_MIGRATION = """\n${ddlHeader}\nCREATE INDEX IF NOT EXISTS idx_${e.table}_user ON ${e.table}(user_id);\n"""\n\ndef ingest_row(conn, row_id: str, user_id: str, val: ${fm.pyType}):\n    if ${fm.pyGuard("val")}:\n        raise ValueError("Blocked invalid ${colName} (${fm.badLabel}) before DB insert")\n    conn.execute("INSERT INTO ${e.table} (id, user_id, ${colName}) VALUES (%s, %s, %s)", (row_id, user_id, val))`;
      }
      if (preferredLanguage === "java") {
        return `// ${tag}\n// Java JDBC Data Pipeline + SQL Migration for ${e.table}\nString ddl = """\n${ddlHeader}\n""";\ntry (PreparedStatement ps = conn.prepareStatement(\n    "SELECT id, ${colName} FROM ${e.table} WHERE user_id = ? AND ${fm.sqlValidWhere(colName)} LIMIT 25")) {\n  ps.setString(1, "u_101");\n  ResultSet rs = ps.executeQuery();\n}`;
      }
      if (workingDay === 1 || workingDay === 2 || sprintNumber === 1) {
        return `-- ${tag}\n-- Step 1: Create the '${e.table}' table cleanly with strict safety rules.\n-- Every row gets a unique id, a required user_id, and a CHECK guard blocking invalid ${colName} (${fm.badLabel}).\n${ddlHeader}`;
      }
      if (workingDay % 2 === 1) {
        return `-- ${tag}\n-- Step 1: Ensure '${e.table}' exists and add an Index (like a book's index!) for 1ms lookups.\n${ddlHeader}\nCREATE INDEX IF NOT EXISTS idx_${e.table}_user_created\n  ON ${e.table} (user_id, created_at DESC);\n\n-- Step 2: Check query speed with EXPLAIN ANALYZE + LIMIT 20\nEXPLAIN ANALYZE SELECT id, created_at FROM ${e.table} WHERE user_id = 'u_101' LIMIT 20;`;
      }
      return `-- ${tag}\n-- Step 1: Ensure '${e.table}' exists and count recent records per user safely using GROUP BY & LIMIT.\n${ddlHeader}\nSELECT user_id, COUNT(*) AS total_records\nFROM ${e.table}\nWHERE ${fm.sqlValidWhere(colName)}\nGROUP BY user_id\nORDER BY total_records DESC\nLIMIT 25;`;
    }
    case "manual_qa":
      return `Manual QA Step-by-Step Test Plan (${tag}):\n1. Happy Path (Normal Use):\n   - Action: Open "${e.uiItem}" and ${e.action} using valid data.\n   - Expected Result: Save succeeds cleanly with HTTP 200/201 and confirmation text appears.\n   - Actual Result: Matched expected behavior — no console errors.\n2. Mistake / Boundary Check:\n   - Action: Enter ${e.badValue} and click submit fast twice.\n   - Expected Result: Second click is blocked while loading, and a friendly warning explains how to fix it (zero 500 crash).\n3. Mobile Width (360px/375px):\n   - Check that no button or card overflows off the right side of the phone screen.`;
    case "auto_qa":
      if (preferredLanguage === "python") {
        return `# ${tag}\n# Python + Playwright QA (pytest): verify ${e.endpoint} & visible ${e.uiItem} alert.\nimport pytest\nfrom playwright.sync_api import sync_playwright, expect\n\n@pytest.mark.e2e\ndef test_${e.table}_rejects_invalid_and_shows_alert():\n    with sync_playwright() as p:\n        browser = p.chromium.launch()\n        page = browser.new_page()\n        page.goto("http://localhost:3000")\n        res = page.request.post("http://localhost:3000${e.endpoint}", data={"${e.field}": ${fm.invalidJson}})\n        assert res.status == 400, "Expected 400 error for ${e.badValue}"\n        page.get_by_role("button", name="${e.uiItem}").click()\n        expect(page.get_by_role("alert")).to_be_visible()\n        browser.close()`;
      }
      if (preferredLanguage === "java") {
        const safeUiItem = e.uiItem.replace(/'/g, "\\'");
        const jsonVal = fm.invalidJson.replace(/"/g, '\\"');
        return `// ${tag}\n// Java + Selenium QA (TestNG): verify HTTP 400 on ${e.endpoint} & visible ${e.uiItem} alert.\nimport java.net.URI;\nimport java.net.http.HttpClient;\nimport java.net.http.HttpRequest;\nimport java.net.http.HttpResponse;\nimport java.time.Duration;\nimport org.openqa.selenium.By;\nimport org.openqa.selenium.WebDriver;\nimport org.openqa.selenium.chrome.ChromeDriver;\nimport org.openqa.selenium.support.ui.ExpectedConditions;\nimport org.openqa.selenium.support.ui.WebDriverWait;\nimport org.testng.Assert;\nimport org.testng.annotations.Test;\n\npublic class ${e.shortName.replace(/[^a-zA-Z0-9]/g, "")}SeleniumTest {\n  @Test\n  public void testInvalidInputReturns400ErrorAndShowsAlert() throws Exception {\n    HttpRequest req = HttpRequest.newBuilder()\n        .uri(URI.create("http://localhost:3000${e.endpoint}"))\n        .header("Content-Type", "application/json")\n        .POST(HttpRequest.BodyPublishers.ofString("{\\"${e.field}\\":" + "${jsonVal}" + "}"))\n        .build();\n    HttpResponse<String> res = HttpClient.newHttpClient().send(req, HttpResponse.BodyHandlers.ofString());\n    Assert.assertEquals(res.statusCode(), 400, "Expected HTTP 400 for ${e.badValue}");\n\n    WebDriver driver = new ChromeDriver();\n    try {\n      driver.get("http://localhost:3000");\n      driver.findElement(By.xpath("//button[contains(normalize-space(), '${safeUiItem}')]")).click();\n      String alertText = new WebDriverWait(driver, Duration.ofSeconds(5))\n          .until(ExpectedConditions.visibilityOfElementLocated(By.cssSelector("[role='alert']")))\n          .getText();\n      Assert.assertEquals(alertText.isEmpty(), false, "Expected visible alert for ${e.badValue}");\n    } finally {\n      driver.quit();\n    }\n  }\n}`;
      }
      if (preferredLanguage === "sql") {
        const colName = e.field.replace(/[A-Z]/g, (m) => `_${m.toLowerCase()}`);
        return `-- ${tag}\n-- Automation QA Data Integrity Assertion Script (verify constraints block ${e.badValue})\n-- Expected: constraint violation prevents invalid rows in ${e.table}\nSELECT COUNT(*) AS invalid_rows FROM ${e.table} WHERE ${fm.sqlInvalidWhere(colName)}; -- ASSERT invalid_rows = 0`;
      }
      if (preferredLanguage === "cloud_devops") {
        return `// ${tag}\n// Automation QA CI Smoke Spec: verify staging ${e.endpoint} & 400 error guard before deploy.\ntest("staging ${e.endpoint} rejects ${e.badValue} with 400", async ({ request }) => {\n  const res = await request.post("${e.endpoint}", { data: { ${e.field}: ${fm.invalidJson} } });\n  expect(res.status()).toBe(400);\n});`;
      }
      return `// ${tag}\n// JS/TS + Playwright QA: click ${e.uiItem}, verify ${e.endpoint} & assert error alert.\ntest("${e.shortName}: ${focus} shows clear error on ${e.shortBad}", async ({ page }) => {\n  // Step 1: Click ${e.uiItem} on screen\n  await page.getByRole("button", { name: /${e.uiItem}/i }).click();\n\n  // Step 2: Check that bad input (${e.badValue}) triggers a visible friendly alert box (never silent failure)\n  await expect(page.getByRole("alert")).toBeVisible();\n});`;
    case "designer":
      return `API Contract Specification (${tag}):\n- Purpose: Handle "${focus}" inside ${trackName}.\n- Address: POST ${e.endpoint}\n- What Browser Sends (Request JSON): { "${e.field}": ${fm.exampleJson}, "note": "valid input" }\n  (Note: userId comes safely from server login cookie, never trusted from client body!)\n- Success Reply: 200 OK / 201 Created -> { ok: true, id: "rec_101" }\n- Error Replies:\n  - 400 Bad Request -> when user sends ${e.badValue}\n  - 409 Conflict -> if user already submitted the exact same duplicate action`;
    case "ui_ux":
      return `UI/UX Beginner-Friendly Screen Design (${tag}):\n- Layout: Show "${e.uiItem}" inside one clean, bordered card that fits a 360px phone cleanly (no horizontal scroll).\n- Interactive & Edge States (All 3 Must Be Planned):\n  1. Loading State: Show "Saving..." on the button and disable clicks so users cannot accidentally buy/submit twice.\n  2. Empty State: Show a clear message explaining there are no items yet and what button to click next.\n  3. Error State: Show a bright coral alert box in simple words explaining how to fix ${e.badValue}.`;
    case "security":
      return `Beginner-Friendly Security Audit (${tag}):\n1. Verify Who Is Calling (Session / Auth Check):\n   - Read userId strictly from the verified HTTP-only session cookie at ${e.endpoint}.\n   - Never trust ?userId=... in the URL; return HTTP 401/403 if tampered.\n2. Guard Inputs & Database:\n   - Validate '${e.field}' first and use parameterized queries (${preferredLanguage === "python" ? "%s" : preferredLanguage === "java" ? "?" : "$1"}) on '${e.table}' to block SQL injection & XSS scripts.\n3. Protect Private Data & Stop Spam:\n   - Strip passwords/emails from public JSON responses and rate-limit rapid guessing with HTTP 429.`;
    case "devops":
      if (preferredLanguage === "python") {
        return `# ${tag}\n# Python CI/CD Pipeline: ruff + pytest + Docker healthcheck + safe rollback.\njobs:\n  verify_release:\n    runs-on: ubuntu-latest\n    steps:\n      - run: ruff check . && pytest -q\n      - run: docker build -t roleloop-python:staging .\n      - run: curl -f https://staging.roleloop.in/api/health # 200 OK\n      # Rollback immediately if 5xx error spike > 1%`;
      }
      if (preferredLanguage === "java") {
        return `# ${tag}\n# Java CI/CD Pipeline: mvn test + package + /api/health probe + safe rollback.\njobs:\n  verify_release:\n    runs-on: ubuntu-latest\n    steps:\n      - run: mvn test && mvn package -DskipTests\n      - run: curl -f https://staging.roleloop.in/api/health # 200 OK\n      # Rollback immediately if 5xx error spike > 1%`;
      }
      return `# ${tag}\n# Goal: Automatically test & build every commit, check live /api/health, and keep fast rollback ready.\njobs:\n  verify_release:\n    runs-on: ubuntu-latest\n    steps:\n      # Step 1: Verify types, code formatting, unit tests, and production bundle\n      - run: npm run lint && npm test && npm run build\n      # Step 2: Verify the deployed server responds 200 OK at /api/health\n      - run: curl -f https://staging.roleloop.in/api/health\n      # Safety Rule: Auto-stop & rollback immediately if 5xx error rate rises`;
    case "prod_ops":
      return `Production Support & Stability Checklist (${tag}):\n1. Healthcheck Verification:\n   - Confirm GET /api/health returns 200 OK and ${e.endpoint} loads fast.\n2. Live Error Watch:\n   - Watch logs & metrics for 15 minutes after release to ensure zero 5xx spikes caused by ${e.badValue}.\n3. Fast Incident Recovery:\n   - If alerts trigger, roll back to the previous healthy release alias immediately before investigating root cause.`;
    case "ba":
      return `Business Rules & Validation Spec (${tag}):\n- Stakeholder Goal: Help users of ${trackName} smoothly ${e.action} with zero confusion.\n- Rule 1 (Normal Path): When valid data is submitted, save it once into ${e.table} and confirm clearly on screen.\n- Rule 2 (Error Path): When someone enters ${e.badValue}, block the action calmly and display helpful wording.\n- Out of Scope (Sprint ${sprintNumber}): Defer extra analytics/customization so core flow ships reliably.`;
    case "po":
      return `Clear User Story & Acceptance Criteria (${tag}):\n- User Story: As a customer using ${trackName}, I want "${focus}" to work clearly when I ${e.action} so my data stays accurate.\n- Acceptance Criteria (Testable Checks):\n  1. Given a signed-in user, When they enter valid info and click "${e.uiItem}", Then ${e.endpoint} saves cleanly and shows success confirmation.\n  2. Given bad input (${e.badValue}), When they submit, Then the app stops cleanly with a clear error message and zero lost data.`;
    case "scrum_master":
      return `Daily Team Sync & Unblock Summary (${tag}):\n- Sprint ${sprintNumber} Focus: Keep "${focus}" flowing smoothly across Design -> Code -> QA -> Deploy.\n- Active Unblock Plan: If ${e.endpoint} fields or ${e.table} sample rows are still finalizing, share an agreed sample JSON right away so Frontend & QA never sit idle.\n- Today's Finish Goal: Complete Day ${workingDay} code review & QA checks with zero open blockers.`;
    case "test_lead":
      return `QA Lead Final Release Sign-Off (${tag}):\n1. Confirm "${focus}" passes normal usage (${e.action}) AND failure handling (${e.badValue}).\n2. Verify automated test suite (${preferredLanguage === "python" ? "Python Playwright / pytest" : preferredLanguage === "java" ? "Java Selenium / TestNG" : "JS/TS Playwright"}), phone layout (375px), and double-click protection all passed green.\n3. Sign-Off Decision: Approve Sprint ${sprintNumber} Day ${workingDay} for launch with zero open P0/P1 blocking bugs on ${e.endpoint}.`;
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
