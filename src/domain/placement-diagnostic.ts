export interface PlacementDiagnosticQuestion {
  id: string;
  skillArea: string;
  prompt: string;
  options: [string, string, string];
  answerIndex: number;
  explanation: string;
}

export type PlacementTechStackId =
  | "java_backend"
  | "python_ai"
  | "fullstack_js"
  | "data_sql"
  | "devops_sre";

export const PLACEMENT_DIAGNOSTIC_QUESTIONS: PlacementDiagnosticQuestion[] = [
  {
    id: "diag-api-idempotency",
    skillArea: "Backend APIs & Reliability",
    prompt:
      "A student clicks 'Pay Rs 999' twice due to lag on college Wi-Fi. How should the backend ensure only 1 charge executes?",
    options: [
      "Disable the button only in CSS/React state without any backend check",
      "Require an Idempotency-Key header stored atomically with a UNIQUE constraint so duplicate requests replay the original result",
      "Sleep 3 seconds on the server before querying the database",
    ],
    answerIndex: 1,
    explanation:
      "Frontend locks alone fail on mobile network retries; backend Idempotency-Key + DB UNIQUE guarantee exactly-once billing.",
  },
  {
    id: "diag-sql-index",
    skillArea: "SQL & Database Performance",
    prompt:
      "Your orders table has 2M rows and runs `WHERE tenant_id = $1 AND status = 'paid' ORDER BY created_at DESC`. Which composite index order prevents slow scans?",
    options: [
      "(status, created_at, tenant_id)",
      "(tenant_id, status, created_at DESC)",
      "(created_at DESC) only",
    ],
    answerIndex: 1,
    explanation:
      "Put high-selectivity equality filters (`tenant_id, status`) first in a composite B-Tree index, then range/sort columns (`created_at DESC`).",
  },
  {
    id: "diag-race-stock",
    skillArea: "Concurrency & Race Conditions",
    prompt:
      "Product stock is 1, and two checkout requests read stock=1 simultaneously before updating stock = stock - 1. What stops overselling safely?",
    options: [
      "Run an atomic conditional update inside a DB transaction: `UPDATE products SET stock = stock - 1 WHERE id = $1 AND stock >= 1`",
      "Check `if (product.stock > 0)` in Node/Python memory first, then call `SET stock = 0` later",
      "Use `SELECT *` without a transaction",
    ],
    answerIndex: 0,
    explanation:
      "Checking in app memory has a classic TOCTOU race condition; atomic row predicates (`WHERE stock >= 1`) prevent negative inventory.",
  },
  {
    id: "diag-security-idor",
    skillArea: "Security & Access Control",
    prompt:
      "A GET `/api/subtasks/42` endpoint returns JSON when any logged-in student calls it without checking group membership. Which OWASP risk is this?",
    options: [
      "CORS preflight caching",
      "Broken Object Level Authorization (IDOR / BOLA) — must verify session ownership/team scope on the server",
      "MIME type sniffing",
    ],
    answerIndex: 1,
    explanation:
      "Authentication confirms WHO you are; Authorization confirms whether YOUR account/group owns resource #42.",
  },
  {
    id: "diag-git-ci",
    skillArea: "Git, Testing & Production Readiness",
    prompt:
      "Your GitHub Actions CI passes locally only when `.env` exists on your laptop, then crashes with HTTP 500 after Vercel deploy. Why?",
    options: [
      "Environment secrets were read via hardcoded localhost paths or omitted from deployment platform config + fail-fast boot validation",
      "TypeScript compiler automatically removes all environment variables in production",
      "React Hydration blocks `.env` files globally",
    ],
    answerIndex: 0,
    explanation:
      "Always validate required env vars cleanly on startup/routes and configure secrets in your hosting provider & CI workflow.",
  },
];

export interface DiagnosticEvaluationResult {
  score: number;
  total: number;
  recommendedProject: 1 | 11 | 41;
  tierLabel: string;
  summary: string;
}

export function inferAcademicStage(
  graduationYear: number
): "foundation" | "placement" {
  return graduationYear <= 2027 ? "placement" : "foundation";
}

export function evaluatePlacementDiagnostic(
  answers: number[]
): DiagnosticEvaluationResult {
  let score = 0;
  for (let i = 0; i < PLACEMENT_DIAGNOSTIC_QUESTIONS.length; i++) {
    if (answers[i] === PLACEMENT_DIAGNOSTIC_QUESTIONS[i].answerIndex) {
      score += 1;
    }
  }

  if (score >= 4) {
    return {
      score,
      total: PLACEMENT_DIAGNOSTIC_QUESTIONS.length,
      recommendedProject: 41,
      tierLabel: "Advanced Production Fast-Track (Project 41)",
      summary:
        "Strong production engineering instincts! You unlocked direct entry into Project 41 (Advanced Multi-Service Systems & Interviews).",
    };
  }

  if (score >= 2) {
    return {
      score,
      total: PLACEMENT_DIAGNOSTIC_QUESTIONS.length,
      recommendedProject: 11,
      tierLabel: "Intermediate Fast-Track (Project 11)",
      summary:
        "Good fundamentals! You unlocked direct entry into Project 11 (Intermediate Production Workflows & Team Reviews).",
    };
  }

  return {
    score,
    total: PLACEMENT_DIAGNOSTIC_QUESTIONS.length,
    recommendedProject: 1,
    tierLabel: "Foundation Track (Project 1)",
    summary:
      "Starting at Project 1 builds airtight fundamentals first—complete Phases 1–2 in /learn or retry anytime.",
  };
}
