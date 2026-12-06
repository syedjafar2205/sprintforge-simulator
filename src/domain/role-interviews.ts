import type { RoleId } from "./types";

export interface RoleInterviewPrompt {
  id: string;
  prompt: string;
  keywords: string[];
  sample: string;
}

interface RoleQuestionPair {
  q1: Omit<RoleInterviewPrompt, "id">;
  q2Template: (ctx: {
    projectName: string;
    roleName: string;
    taskTitle: string;
    submittedPrUrl?: string;
  }) => Omit<RoleInterviewPrompt, "id">;
}

const ROLE_PROMPT_BANK: Record<RoleId, RoleQuestionPair> = {
  ba: {
    q1: {
      prompt: "How did you capture ambiguous business edge cases (refunds, currency rounding, zero qty) into crisp requirements?",
      keywords: ["paise", "integer", "edge", "rule", "brd", "refund", "validation", "scope"],
      sample: "Specified currency rules in integer paise and documented rejection behavior for zero or negative quantities in the BRD.",
    },
    q2Template: ({ projectName }) => ({
      prompt: `How did you align engineers and QA on ambiguous requirements in ${projectName} before coding began?`,
      keywords: ["acceptance", "qa", "review", "sign-off", "edge", "flow", "spec"],
      sample: "Walked Backend and QA through Given/When/Then acceptance edge cases during sprint refinement so no rule was guessed.",
    }),
  },
  po: {
    q1: {
      prompt: "How did you split this feature into small vertical stories and prioritize P0 risk vs nice-to-have polish?",
      keywords: ["p0", "priority", "ac", "acceptance", "given", "when", "then", "scope", "mvp"],
      sample: "Cut P0 checkout validation first with testable Given/When/Then criteria and deferred non-critical promo animations to Sprint 2.",
    },
    q2Template: ({ taskTitle }) => ({
      prompt: `What measurable Acceptance Criteria proved "${taskTitle}" was truly Done and ready for users?`,
      keywords: ["400", "200", "metric", "verify", "pass", "criteria", "test"],
      sample: "Required 201 success on valid orders, 400 error on qty <= 0, and green QA regression sign-off before marking Done.",
    }),
  },
  ui_ux: {
    q1: {
      prompt: "How did you design for 360px mobile viewports, loading states, empty states, and double-click errors?",
      keywords: ["360px", "mobile", "loading", "empty", "error", "disabled", "contrast", "overflow"],
      sample: "Designed sticky controls with 0px overflow at 360px, explicit skeleton loading/empty states, and inline error banners.",
    },
    q2Template: ({ projectName }) => ({
      prompt: `How did you verify layout spacing, accessibility, and Tailwind tokens during handoff on ${projectName}?`,
      keywords: ["figma", "token", "contrast", "responsive", "aria", "tab", "focus"],
      sample: "Verified WCAG contrast, keyboard focus rings, and responsive breakpoints in Figma Dev Mode before handing off to Frontend.",
    }),
  },
  designer: {
    q1: {
      prompt: "How did your API contracts & data flows prevent Frontend and Backend from breaking on edge inputs?",
      keywords: ["contract", "schema", "400", "409", "idempotency", "json", "dto", "status"],
      sample: "Locked strict JSON request/response schemas with explicit 400 validation codes and idempotency keys before coding.",
    },
    q2Template: ({ projectName }) => ({
      prompt: `Walk through the trade-off you chose for consistency vs latency in ${projectName}'s architecture flow.`,
      keywords: ["cache", "redis", "index", "queue", "acid", "transaction", "latency"],
      sample: "Used cached reads with short TTL for catalog browsing while enforcing ACID PostgreSQL row locks during checkout writes.",
    }),
  },
  scrum_master: {
    q1: {
      prompt: "When a critical teammate was blocked mid-sprint, how did you protect the release deadline without lowering quality?",
      keywords: ["blocker", "standup", "scope", "pair", "wip", "risk", "escalate"],
      sample: "Surfaced the blocker during daily standup, paired QA with Backend early on API contracts, and kept WIP limits strict.",
    },
    q2Template: ({ projectName }) => ({
      prompt: `What concrete sprint metrics did you track to keep ${projectName} predictable through Friday demo?`,
      keywords: ["burndown", "velocity", "cycle", "retro", "qa", "demo", "done"],
      sample: "Tracked ticket cycle time in Jira, resolved In Review bottlenecks within 24h, and logged concrete retro action items.",
    }),
  },
  frontend: {
    q1: {
      prompt: "How did you prevent XSS, double-submit payment races, and horizontal overflow on mobile screens?",
      keywords: ["disabled", "busy", "xss", "escape", "overflow", "400", "loading", "error", "360px"],
      sample: "Avoided dangerouslySetInnerHTML, guarded submit buttons with disabled={busy} + try/finally, and tested 0px overflow on 375px.",
    },
    q2Template: ({ submittedPrUrl, roleName }) => ({
      prompt: submittedPrUrl
        ? `You linked PR (${submittedPrUrl}). What UI states and network failures did you test manually before opening review?`
        : `As ${roleName}, how did you verify loading, empty, 400 API errors, and mobile layout before requesting review?`,
      keywords: ["test", "network", "3g", "400", "empty", "mobile", "pr", "verify"],
      sample: "Simulated slow 3G & 400 validation errors in DevTools, confirmed no duplicate POST calls fired, and checked mobile/tablet widths.",
    }),
  },
  backend: {
    q1: {
      prompt: "How did you enforce server-side validation, SQL injection safety, and integer money math on this API?",
      keywords: ["400", "401", "parameter", "$1", "paise", "integer", "transaction", "lock", "null"],
      sample: "Verified session first (401), parameterized SQL ($1), validated qty > 0 (400), and computed totals in integer paise inside a transaction.",
    },
    q2Template: ({ submittedPrUrl }) => ({
      prompt: submittedPrUrl
        ? `Walk through how you verified happy-path and negative boundary cases on PR (${submittedPrUrl}).`
        : "How did you verify happy-path (200/201), auth (401/403), and concurrency/negative cases in Postman & unit tests?",
      keywords: ["200", "201", "400", "403", "postman", "test", "race", "ci"],
      sample: "Ran Postman negative payloads (qty=0, -5, invalid JSON) for 400 responses plus automated unit regression tests.",
    }),
  },
  data_eng: {
    q1: {
      prompt: "How did you design indexes, foreign keys, and query plans so heavy tables stay fast under load?",
      keywords: ["index", "btree", "explain", "analyze", "foreign", "seq", "ms", "normalization"],
      sample: "Added composite B-Tree indexes on high-cardinality filter columns and verified Index Scan vs Seq Scan via EXPLAIN ANALYZE.",
    },
    q2Template: ({ projectName }) => ({
      prompt: `How did you safeguard financial/inventory data integrity in ${projectName}'s schema design?`,
      keywords: ["integer", "paise", "check", "constraint", "null", "acid", "unique"],
      sample: "Stored prices in NOT NULL integer paise with CHECK constraints and unique constraints to prevent duplicate state.",
    }),
  },
  security: {
    q1: {
      prompt: "Which OWASP risks (IDOR, SQLi, XSS, CSRF, weak auth) did you check first and how did you prove they are blocked?",
      keywords: ["idor", "403", "401", "csrf", "sqli", "xss", "rate", "hmac", "sanitize"],
      sample: "Verified cross-tenant IDOR returns 403, enforced fail-closed HMAC session cookies, Referer CSRF checks, and parameterized SQL.",
    },
    q2Template: ({ projectName }) => ({
      prompt: `What negative security test did you write or run against ${projectName} before approving release?`,
      keywords: ["401", "403", "429", "test", "negative", "token", "header"],
      sample: "Tested tampered session cookies -> 401, cross-college access -> 403, and repeated auth requests -> 429 rate-limit block.",
    }),
  },
  manual_qa: {
    q1: {
      prompt: "Beyond the happy path, which destructive edge cases (0, negative, null, slow network, 360px) did you test?",
      keywords: ["0", "negative", "empty", "3g", "mobile", "boundary", "400", "repro"],
      sample: "Tested qty=0/-1, rapid double-clicks, empty forms, slow 3G throttling, and 360px viewport overflow with clear repro steps.",
    },
    q2Template: ({ taskTitle }) => ({
      prompt: `When writing bug reports for "${taskTitle}", what evidence did you attach so devs fixed it in one pass?`,
      keywords: ["expected", "actual", "step", "screenshot", "network", "status", "console"],
      sample: "Logged exact steps to reproduce, Expected vs Actual output, HTTP 500 payload snapshot, and mobile screenshot.",
    }),
  },
  auto_qa: {
    q1: {
      prompt: "How did you stop your automated tests from being flaky and ensure both positive and negative assertions run in CI?",
      keywords: ["assert", "400", "200", "wait", "playwright", "vitest", "ci", "seed", "deterministic"],
      sample: "Eliminated arbitrary sleeps in favor of state assertions, isolated test seeds, and verified both 200 success and 400 rejection paths.",
    },
    q2Template: ({ submittedPrUrl }) => ({
      prompt: submittedPrUrl
        ? `How does the regression suite in PR (${submittedPrUrl}) catch future regressions automatically?`
        : "How do you decide which end-to-end vs unit assertions belong in the CI gate before every merge?",
      keywords: ["e2e", "unit", "ci", "regression", "gate", "pass", "coverage"],
      sample: "Kept fast unit boundary checks on domain logic plus Playwright smoke verification across critical auth and submission flows.",
    }),
  },
  test_lead: {
    q1: {
      prompt: "What release gate criteria (open P0/P1 count, CI status, Sentry errors) must pass before you sign off on production?",
      keywords: ["p0", "p1", "ci", "sentry", "sign-off", "regression", "0", "pass"],
      sample: "Required 0 open P0/P1 bugs, 100% CI pass across typecheck/unit/build, and zero new unhandled Sentry traces.",
    },
    q2Template: ({ projectName }) => ({
      prompt: `Describe a time you had to hold back a release on ${projectName}—how did you communicate risk vs impact?`,
      keywords: ["risk", "impact", "data", "rollback", "blocker", "stakeholder", "fix"],
      sample: "Blocked merge due to a cross-tenant data bug, quantified customer impact to PO, and cleared release once hotfix + test passed.",
    }),
  },
  devops: {
    q1: {
      prompt: "How does your CI/CD pipeline verify builds, env secrets, and zero-downtime rollouts before traffic shifts?",
      keywords: ["ci", "tsc", "build", "health", "env", "secret", "rollback", "200"],
      sample: "Pipeline runs typecheck, unit tests, and production Next build, validates required secrets at boot, and gates deploy on /api/health 200.",
    },
    q2Template: ({ projectName }) => ({
      prompt: `If ${projectName} deploys with a broken migration or 5xx spike, what is your immediate rollback plan?`,
      keywords: ["rollback", "previous", "health", "migration", "backward", "alert", "5xx"],
      sample: "Use backward-compatible additive schema changes and trigger instant previous-deployment rollback while inspecting Sentry logs.",
    }),
  },
  prod_ops: {
    q1: {
      prompt: "When a P0 5xx alert fires in Sentry, how do you triage impact, stabilize users, and prevent recurrence?",
      keywords: ["sentry", "trace", "p0", "rollback", "postmortem", "metric", "ms", "500"],
      sample: "Checked blast radius and commit tag in Sentry, rolled back offending release to restore 200 health, and filed regression + alert.",
    },
    q2Template: ({ projectName }) => ({
      prompt: `What live telemetry signals prove ${projectName} is genuinely healthy after Friday's deploy?`,
      keywords: ["health", "200", "latency", "p95", "error", "rate", "db"],
      sample: "Monitored /api/health 200 OK, <100ms p95 API latency, 0 unhandled 5xx spikes in Sentry, and normal DB pool usage.",
    }),
  },
};

export function buildRoleInterviewQuestions(input: {
  roleId?: RoleId;
  projectName: string;
  roleName: string;
  taskTitle: string;
  submittedPrUrl?: string;
}): RoleInterviewPrompt[] {
  const bank = ROLE_PROMPT_BANK[input.roleId ?? "frontend"] ?? ROLE_PROMPT_BANK.frontend;
  const q2 = bank.q2Template(input);
  return [
    {
      id: "q1",
      prompt: `1. [${input.roleName}] ${bank.q1.prompt}`,
      keywords: bank.q1.keywords,
      sample: bank.q1.sample,
    },
    {
      id: "q2",
      prompt: `2. ${q2.prompt}`,
      keywords: q2.keywords,
      sample: q2.sample,
    },
    {
      id: "q3",
      prompt: `3. Give a complete STAR summary (Situation, Action, Result metric) of your deliverable on ${input.projectName}.`,
      keywords: ["situation", "action", "result", "fixed", "built", "verified", "prevented", "%", "ms"],
      sample:
        "Situation: Checkout failed on zero qty. Action: Added validation guard + regression test. Result: 100% pass rate with zero 500 errors.",
    },
  ];
}
