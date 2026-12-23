import { getDetailedProjectSpec } from "./projects-100";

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
  if (baseTrack === "ragbot" || /\b(rag|prompt|copilot|triage|guardrail|citation|mcp|incident)\b/.test(lower)) {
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
  if (baseTrack === "mlfraud" || /\b(fraud|risk|voice|cloudwaste|canary|bot|abuse|telemetry)\b/.test(lower)) {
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
  if (baseTrack === "llmhire" || /\b(hire|skill|shift|eval|bias|resume)\b/.test(lower)) {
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
