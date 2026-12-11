import type { InterviewBankAttempt } from "./types";
import type { OaTestCase } from "./oa-judge";
import { executeSandboxSql } from "./sql-sandbox";

export type InterviewBankLang = "python" | "sql" | "java";

export interface InterviewBankQuestion {
  id: string;
  number: number;
  lang: InterviewBankLang;
  title: string;
  difficulty: "Easy" | "Medium" | "Hard";
  companyPattern: string;
  realTimeContext: string;
  prompt: string;
  starterCode: string;
  hint1: string;
  hint2: string;
  referenceSolution: string;
  explanation: string;
  dryRunSteps: string[];
  /** Python hidden/visible assert cases (calls `solve(...)`) */
  pythonCases?: OaTestCase[];
  /** SQL expected minimum rows & required columns / matching values against `executeSandboxSql` */
  sqlCheck?: {
    expectedCols: string[];
    minRows: number;
    maxRows?: number;
    expectedFirstRow?: Record<string, string | number>;
    requiredSqlKeywords: string[];
    /** Optional per-question CREATE TABLE / INSERT INTO statements to seed custom tables */
    setupSql?: string[];
    /** Short human-readable table schema summary shown in Coding Arena */
    schemaNote?: string;
  };
  /** Deterministic Java pattern & edge-case checks for Guided Java Studio */
  javaCheck?: {
    requiredAll: string[];
    requiredAny: string[][];
    forbiddenPatterns?: string[];
    feedbackRules: Array<{ pattern: string; hintIfMissing: string }>;
  };
}

export interface InterviewBankStats {
  totalQuestions: number;
  independentSolves: number;
  guidedPracticeSolves: number;
  attemptedCount: number;
  solutionsViewedCount: number;
  byLang: Record<
    InterviewBankLang,
    { total: number; independent: number; guided: number }
  >;
}

export function canUnlockHint1(attempt?: InterviewBankAttempt): boolean {
  return Boolean(attempt && (attempt.attemptsRun >= 1 || attempt.hintsUnlocked >= 1));
}

export function canUnlockHint2(attempt?: InterviewBankAttempt): boolean {
  return Boolean(attempt && attempt.hintsUnlocked >= 1);
}

export function canUnlockSolution(attempt?: InterviewBankAttempt): boolean {
  return Boolean(attempt && attempt.hintsUnlocked >= 2);
}

export function evaluateSqlInterviewAttempt(
  question: InterviewBankQuestion,
  userSql: string
): {
  passed: boolean;
  summary: string;
  details: string[];
  columns?: string[];
  rows?: Array<Record<string, string | number>>;
  plan?: string;
} {
  const check = question.sqlCheck;
  if (!check) {
    return { passed: false, summary: "No SQL validator defined.", details: [] };
  }
  const trimmed = userSql.trim();
  if (!trimmed) {
    return { passed: false, summary: "Write a SQL query before running.", details: [] };
  }
  const strippedSql = trimmed
    .split(/\r?\n/)
    .map((line) => {
      const idx = line.indexOf("--");
      return idx === -1 ? line : line.slice(0, idx);
    })
    .join("\n")
    .trim();
  if (!strippedSql) {
    return { passed: false, summary: "Write executable SQL beyond comments.", details: [] };
  }
  const upper = strippedSql.toUpperCase();
  const missingKw = check.requiredSqlKeywords.filter(
    (kw) => !upper.includes(kw.toUpperCase())
  );
  if (missingKw.length > 0) {
    return {
      passed: false,
      summary: `Query needs SQL clause(s): ${missingKw.join(", ")}`,
      details: missingKw.map((k) => `Missing SQL construct: ${k}`),
    };
  }
  const res = executeSandboxSql(trimmed, check.setupSql ?? []);
  if (!res.ok) {
    return {
      passed: false,
      summary: `SQL Error: ${res.error ?? "Invalid SQL syntax"}`,
      details: [res.error ?? "Check column and table names (`products`, `orders`)."],
    };
  }
  const details: string[] = [];
  let ok = true;
  const colsLower = res.columns.map((c) => c.toLowerCase());
  for (const reqCol of check.expectedCols) {
    if (!colsLower.includes(reqCol.toLowerCase())) {
      ok = false;
      details.push(`Missing output column "${reqCol}" (got: ${res.columns.join(", ")})`);
    }
  }
  if (res.rows.length < check.minRows) {
    ok = false;
    details.push(`Expected at least ${check.minRows} row(s), got ${res.rows.length}.`);
  }
  if (typeof check.maxRows === "number" && res.rows.length > check.maxRows) {
    ok = false;
    details.push(`Expected at most ${check.maxRows} row(s), got ${res.rows.length}.`);
  }
  if (check.expectedFirstRow && res.rows[0]) {
    for (const [k, expectedVal] of Object.entries(check.expectedFirstRow)) {
      const actual = res.rows[0][k];
      if (String(actual ?? "").toLowerCase() !== String(expectedVal).toLowerCase()) {
        ok = false;
        details.push(`Row 1 "${k}": expected ${expectedVal}, got ${String(actual ?? "undefined")}`);
      }
    }
  }
  if (ok) {
    details.push(`Plan: ${res.plan} (${res.latency})`);
    details.push(`Returned ${res.rows.length} verified row(s).`);
  }
  return {
    passed: ok,
    summary: ok
      ? `Passed all SQL assertions (${res.rows.length} rows, ${res.latency})`
      : "SQL ran, but output shape or values did not match expected criteria.",
    details,
    columns: res.columns,
    rows: res.rows,
    plan: res.plan,
  };
}

export function evaluateJavaInterviewAttempt(
  question: InterviewBankQuestion,
  userCode: string
): {
  passed: boolean;
  summary: string;
  details: string[];
} {
  const check = question.javaCheck;
  if (!check) {
    return { passed: false, summary: "No Java validator defined.", details: [] };
  }
  const trimmed = userCode.trim();
  if (trimmed.length < 35) {
    return {
      passed: false,
      summary: "Implementation is still starter/empty. Write your Java solution first.",
      details: ["Write working logic before running Guided Java Studio checks."],
    };
  }

  const openBraces = (trimmed.match(/\{/g) ?? []).length;
  const closeBraces = (trimmed.match(/\}/g) ?? []).length;
  const openParens = (trimmed.match(/\(/g) ?? []).length;
  const closeParens = (trimmed.match(/\)/g) ?? []).length;
  const details: string[] = [];

  if (openBraces === 0 || openBraces !== closeBraces) {
    details.push(
      `Unbalanced braces: found ${openBraces} '{' and ${closeBraces} '}'.`
    );
  }

  if (openParens === 0 || openParens !== closeParens) {
    details.push(
      `Unbalanced parentheses: found ${openParens} '(' and ${closeParens} ')'.`
    );
  }

  for (const forbidden of check.forbiddenPatterns ?? []) {
    if (trimmed.includes(forbidden)) {
      details.push(`Remove stub/anti-pattern: "${forbidden}".`);
    }
  }

  for (const rule of check.feedbackRules) {
    const regex = new RegExp(rule.pattern, "m");
    if (!regex.test(trimmed)) {
      details.push(rule.hintIfMissing);
    }
  }

  for (const group of check.requiredAny) {
    if (!group.some((tok) => trimmed.includes(tok))) {
      details.push(`Expected one of: ${group.join(" or ")}`);
    }
  }

  for (const req of check.requiredAll) {
    if (!trimmed.includes(req)) {
      details.push(`Missing required construct: "${req}".`);
    }
  }

  const passed = details.length === 0;
  return {
    passed,
    summary: passed
      ? "Guided Java Checklists & Edge-Case Guards Passed (100%)"
      : `${details.length} Java logic / edge-case gap(s) spotted`,
    details: passed
      ? [
          "Syntax braces balanced and required Java structures verified.",
          "Inspect the Step-by-Step Dry Run below to verify memory state trace.",
        ]
      : details,
  };
}

export function getInterviewBankStats(
  questions: InterviewBankQuestion[],
  attempts?: Record<string, InterviewBankAttempt>
): InterviewBankStats {
  const map = attempts ?? {};
  const byLang: InterviewBankStats["byLang"] = {
    python: { total: 0, independent: 0, guided: 0 },
    sql: { total: 0, independent: 0, guided: 0 },
    java: { total: 0, independent: 0, guided: 0 },
  };
  let independentSolves = 0;
  let guidedPracticeSolves = 0;
  let attemptedCount = 0;
  let solutionsViewedCount = 0;

  for (const q of questions) {
    byLang[q.lang].total += 1;
    const att = map[q.id];
    if (!att) continue;
    if (att.attemptsRun > 0) attemptedCount += 1;
    if (att.solutionViewed) solutionsViewedCount += 1;
    if (att.solvedIndependently && !att.solutionViewed) {
      independentSolves += 1;
      byLang[q.lang].independent += 1;
    } else if (att.solutionViewed && att.attemptsRun > 0) {
      guidedPracticeSolves += 1;
      byLang[q.lang].guided += 1;
    }
  }

  return {
    totalQuestions: questions.length,
    independentSolves,
    guidedPracticeSolves,
    attemptedCount,
    solutionsViewedCount,
    byLang,
  };
}
