import type { ProjectTrack } from "./blueprints";
import { ROLE_CATALOG, getLearnLinkForRole } from "./roles";
import type { RoleDefinition, RoleId } from "./types";

export interface SprintFlowStageMeta {
  stageNumber: 1 | 2 | 3 | 4 | 5;
  title: string;
  shortLabel: string;
  tagline: string;
}

export interface SquadFlowArtifactItem {
  teammateName: string;
  githubUsername: string;
  status: "submitted" | "standup";
  summary: string;
  prUrl?: string;
}

export interface SprintFlowStep {
  stepNumber: number;
  stageNumber: 1 | 2 | 3 | 4 | 5;
  stageTitle: string;
  roleId: RoleId;
  roleDef: RoleDefinition;
  toolLabel: string;
  toolHref: string;
  learnHref: string;
  receivesFrom: string;
  producesArtifact: string;
  handsOffTo: string;
  riskIfSkipped: string;
  diagramNodes: [string, string, string];
  concreteExample: {
    label: string;
    snippet: string;
  };
  relationToStudent: "upstream" | "current" | "downstream";
}

export const SPRINT_FLOW_STAGES: SprintFlowStageMeta[] = [
  {
    stageNumber: 1,
    title: "Stage 1 · Idea & Sprint Scope",
    shortLabel: "1. Idea",
    tagline: "Turn business goals into prioritized, measurable Sprint tickets.",
  },
  {
    stageNumber: 2,
    title: "Stage 2 · Architecture, UX & Data",
    shortLabel: "2. Design",
    tagline: "Lock wireframes, API contracts, and PostgreSQL schema before coding.",
  },
  {
    stageNumber: 3,
    title: "Stage 3 · Build & Security Hardening",
    shortLabel: "3. Build",
    tagline: "Implement validated APIs, accessible UI, and OWASP security guards.",
  },
  {
    stageNumber: 4,
    title: "Stage 4 · QA Verification & Sign-Off",
    shortLabel: "4. QA",
    tagline: "Break edge cases manually, lock automated E2E CI, and sign off.",
  },
  {
    stageNumber: 5,
    title: "Stage 5 · CI/CD Deploy & Production SRE",
    shortLabel: "5. Delivery",
    tagline: "Ship safely to production with health checks, telemetry & rollback readiness.",
  },
];

interface FlowRoleSpec {
  roleId: RoleId;
  stageNumber: 1 | 2 | 3 | 4 | 5;
  toolLabel: string;
  toolHref: string;
  receivesFrom: string;
  artifactBuilder: (projectName: string, domain: string, sprintNumber: number) => string;
  handsOffTo: string;
  riskIfSkipped: string;
  diagramNodes: [string, string, string];
  exampleBuilder: (projectName: string, sprintNumber: number) => {
    label: string;
    snippet: string;
  };
}

const FLOW_ORDER: FlowRoleSpec[] = [
  {
    roleId: "ba",
    stageNumber: 1,
    toolLabel: "Jira & Contentful",
    toolHref: "/tools?tool=jira",
    receivesFrom: "Raw business problem & user pain points from client stakeholders",
    artifactBuilder: (p, d, s) =>
      `BRD + domain calculation rules for ${p} (${d} · Sprint ${s}), including currency minor units & negative-case policies.`,
    handsOffTo: "Product Owner (Step 2) to split into ranked user stories",
    riskIfSkipped: "Developers guess business rules—causing rounding drift or broken refunds in prod.",
    diagramNodes: ["Client Need", "BRD Edge Rules", "Jira Backlog"],
    exampleBuilder: (p, s) => ({
      label: `Real BRD Rule Example (${p} Sprint ${s})`,
      snippet: `Rule BR-01: Store all prices in integer paise (₹499 = 49900).\nRule BR-02: Reject qty <= 0 or expired coupons with HTTP 400 before inventory lock.`,
    }),
  },
  {
    roleId: "po",
    stageNumber: 1,
    toolLabel: "Jira Backlog",
    toolHref: "/tools?tool=jira",
    receivesFrom: "Business Analyst (Step 1): signed-off BRD & scope boundaries",
    artifactBuilder: (p, _d, s) =>
      `Prioritized ${p} Sprint ${s} stories with testable Given/When/Then Acceptance Criteria (happy + failure cases).`,
    handsOffTo: "Scrum Master (Step 3) & Design/Dev squad for sprint execution",
    riskIfSkipped: "Team ships vague features that fail QA because Done was never defined.",
    diagramNodes: ["BRD Scope", "Given/When/Then AC", "Ready Story"],
    exampleBuilder: (p, s) => ({
      label: `Jira Story AC Example (${p} S${s})`,
      snippet: `GIVEN a logged-in buyer passes qty = 0\nWHEN POST /api/checkout runs\nTHEN return HTTP 400 { code: "ERR_BAD_QTY" } & keep Submit disabled while busy.`,
    }),
  },
  {
    roleId: "scrum_master",
    stageNumber: 1,
    toolLabel: "Jira & Sprint Health",
    toolHref: "/tools?tool=jira",
    receivesFrom: "Product Owner (Step 2): ranked Sprint stories & deadlines",
    artifactBuilder: (p, _d, s) =>
      `14-day Sprint ${s} execution board for ${p}, dependency map, daily standup cadence & blocker escalation rules.`,
    handsOffTo: "UI/UX & Engineering (Steps 4–9) to execute on schedule",
    riskIfSkipped: "Blocked teammates sit silent for days and the sprint misses release date.",
    diagramNodes: ["Ranked Backlog", "WIP Limits + Standup", "Unblocked Flow"],
    exampleBuilder: (p, s) => ({
      label: `Sprint ${s} Dependency Board (${p})`,
      snippet: `Day 1-2: Lock Figma + SQL Schema -> Day 3-5: Parallel BE/FE PRs -> Day 8-10: QA + Canary Ship.`,
    }),
  },
  {
    roleId: "ui_ux",
    stageNumber: 2,
    toolLabel: "Figma Wireframes",
    toolHref: "/tools?tool=figma",
    receivesFrom: "Product Owner (Step 2): Acceptance Criteria & user journey",
    artifactBuilder: (p, _d, s) =>
      `360px Mobile + 768px Tablet + 1440px Desktop wireframes for ${p} Sprint ${s}, including empty, loading & inline error states.`,
    handsOffTo: "Solution Designer (Step 5) & Frontend Dev (Step 8)",
    riskIfSkipped: "Mobile screens overflow horizontally and buttons trigger double-clicks.",
    diagramNodes: ["User Journey", "360px/768px/1440px", "4 UI States"],
    exampleBuilder: (p) => ({
      label: `Figma Dev Spec (${p})`,
      snippet: `Frame: 360px Mobile | Overflow: 0px\nStates: Default, Loading Skeleton (h-12), Empty CTA, Inline Error (#FFF1F2 border).`,
    }),
  },
  {
    roleId: "designer",
    stageNumber: 2,
    toolLabel: "API Spec & Flows",
    toolHref: "/tools?tool=postman",
    receivesFrom: "UI/UX (Step 4) + PO (Step 2): screen states & rules",
    artifactBuilder: (p, _d, s) =>
      `REST API contracts (200/400/401/403/409 responses), idempotency keys & sequence flow for ${p} Sprint ${s}.`,
    handsOffTo: "Data Engineer (Step 6), Backend (Step 7) & Frontend (Step 8)",
    riskIfSkipped: "Frontend and Backend expect mismatched JSON field names and crash on launch.",
    diagramNodes: ["UI Needs", "OpenAPI + Status Codes", "Locked Contract"],
    exampleBuilder: (_p, s) => ({
      label: `Locked REST Contract (Sprint ${s})`,
      snippet: `POST /api/v1/checkout\nHeaders: Idempotency-Key: uuid\n201: { orderId, totalPaise } | 400: { error: "ERR_BAD_QTY" } | 409: { error: "OUT_OF_STOCK" }`,
    }),
  },
  {
    roleId: "data_eng",
    stageNumber: 2,
    toolLabel: "PostgreSQL DB Studio",
    toolHref: "/tools?tool=db",
    receivesFrom: "Solution Designer (Step 5): entities & access patterns",
    artifactBuilder: (p, _d, s) =>
      `Normalized PostgreSQL tables, foreign keys, integer paise columns & B-Tree indexes for ${p} Sprint ${s}.`,
    handsOffTo: "Backend Developer (Step 7) & Automation QA (Step 11)",
    riskIfSkipped: "Queries hit full sequential table scans and slow down under campus load.",
    diagramNodes: ["Entity Model", "FK + CHECK + B-Tree", "Fast Index Scan"],
    exampleBuilder: () => ({
      label: "PostgreSQL DDL + Index Blueprint",
      snippet: `CREATE TABLE orders (id TEXT PK, user_id TEXT NOT NULL, total_paise INT CHECK (total_paise > 0));\nCREATE INDEX idx_orders_user_created ON orders(user_id, created_at DESC);`,
    }),
  },
  {
    roleId: "backend",
    stageNumber: 3,
    toolLabel: "Postman, DB & GitHub PR",
    toolHref: "/tools?tool=github",
    receivesFrom: "Data Engineer (Step 6) + Solution Designer (Step 5): schema & contracts",
    artifactBuilder: (p, _d, s) =>
      `Validated API handlers, transaction locks, boundary checks (400/409) & unit tests via GitHub PR for ${p} Sprint ${s}.`,
    handsOffTo: "Frontend Developer (Step 8) & Security/QA (Steps 9–10)",
    riskIfSkipped: "Negative quantities, null payloads, or race conditions corrupt database state.",
    diagramNodes: ["Auth + Validation", "Atomic DB Write", "201 / 400 JSON"],
    exampleBuilder: () => ({
      label: "Backend Handler Guard Pattern",
      snippet: `if (!Number.isInteger(qty) || qty <= 0) return Response.json({ error: "Invalid qty" }, { status: 400 });\nconst updated = await pool.query("UPDATE products SET stock = stock - $1 WHERE id = $2 AND stock >= $1", [qty, id]);`,
    }),
  },
  {
    roleId: "frontend",
    stageNumber: 3,
    toolLabel: "Figma & GitHub PR",
    toolHref: "/tools?tool=github",
    receivesFrom: "UI/UX (Step 4) + Backend (Step 7): visual specs & live API endpoints",
    artifactBuilder: (p, _d, s) =>
      `Responsive UI components for ${p} Sprint ${s} with disabled-while-busy guards, error banners & typed API integration.`,
    handsOffTo: "Security Engineer (Step 9) & Manual QA (Step 10)",
    riskIfSkipped: "Users see blank error screens or accidentally trigger duplicate payments.",
    diagramNodes: ["Figma Tokens", "Disabled-While-Busy UI", "Safe JSX Output"],
    exampleBuilder: () => ({
      label: "React Safe Submit & Escape Example",
      snippet: `<p>{orderNote}</p>\n<button type="button" disabled={busy || qty < 1} onClick={handlePay}>{busy ? "Processing..." : "Pay Now"}</button>`,
    }),
  },
  {
    roleId: "security",
    stageNumber: 3,
    toolLabel: "AppSec, Postman & PR Audit",
    toolHref: "/tools?tool=github",
    receivesFrom: "Backend & Frontend (Steps 7–8): open PRs & API routes",
    artifactBuilder: (p, _d, s) =>
      `OWASP Top-10 review for ${p} Sprint ${s}: auth/401 checks, cross-tenant IDOR (403), CSRF, XSS & rate-limit audit.`,
    handsOffTo: "Manual QA (Step 10) & Test Lead (Step 12)",
    riskIfSkipped: "One unverified route lets an attacker read another college's private records.",
    diagramNodes: ["Auth & Origin", "IDOR Ownership (403)", "AppSec Approved"],
    exampleBuilder: () => ({
      label: "Cross-Tenant IDOR Guard Check",
      snippet: `const session = readVerifiedSessionFromRequest(req);\nif (!session) return Response.json({ error: "Unauthorized" }, { status: 401 });\nif (!canAccessTenant(session, targetGroupId)) return Response.json({ error: "Forbidden" }, { status: 403 });`,
    }),
  },
  {
    roleId: "manual_qa",
    stageNumber: 4,
    toolLabel: "Postman & Bug Reports",
    toolHref: "/tools?tool=postman",
    receivesFrom: "Frontend, Backend & Security (Steps 7–9): integrated staging build",
    artifactBuilder: (p, _d, s) =>
      `Slow-3G, boundary (0, -1, empty), and 360px mobile exploratory test evidence for ${p} Sprint ${s}.`,
    handsOffTo: "Automation QA (Step 11) & Dev Bug Rework (if defects found)",
    riskIfSkipped: "Real users hit embarrassing mobile layout breaks or unhandled edge bugs.",
    diagramNodes: ["Boundary Inputs", "360px + Slow-3G", "Bug / Pass Report"],
    exampleBuilder: () => ({
      label: "QA Exploratory Evidence Format",
      snippet: `TC-04: Enter qty = -1 on Mobile (375px) & Slow 3G.\nExpected: Disabled Pay + HTTP 400 badge. Actual: Passed (0px overflow, 0 console errors).`,
    }),
  },
  {
    roleId: "auto_qa",
    stageNumber: 4,
    toolLabel: "GitHub PR & CI Regression",
    toolHref: "/tools?tool=github",
    receivesFrom: "Manual QA (Step 10): reproduced bugs & critical user flows",
    artifactBuilder: (p, _d, s) =>
      `Playwright E2E + API negative-case regression suite passing green in CI for ${p} Sprint ${s}.`,
    handsOffTo: "Test Lead (Step 12) & DevOps (Step 13)",
    riskIfSkipped: "Bugs fixed this sprint silently break again two weeks later.",
    diagramNodes: ["Manual Repro", "Vitest + Playwright", "CI Regression Lock"],
    exampleBuilder: () => ({
      label: "Automated E2E Negative Assertion",
      snippet: `test("blocks zero qty & cross-tenant access", async ({ request }) => {\n  const res = await request.post("/api/checkout", { data: { qty: 0 } });\n  expect(res.status()).toBe(400);\n});`,
    }),
  },
  {
    roleId: "test_lead",
    stageNumber: 4,
    toolLabel: "Jira Sign-Off & Sentry",
    toolHref: "/tools?tool=sentry",
    receivesFrom: "Manual QA (Step 10) + Automation QA (Step 11): test matrix & CI logs",
    artifactBuilder: (p, _d, s) =>
      `Formal QA Release Sign-Off confirming 0 open P0/P1 defects and 100% pass rate on ${p} Sprint ${s}.`,
    handsOffTo: "DevOps / Release Engineer (Step 13) for production cutover",
    riskIfSkipped: "Unverified code with failing P0 bugs deploys straight to live customers.",
    diagramNodes: ["Test Matrix", "0 Open P0/P1 Gate", "Release Sign-Off"],
    exampleBuilder: (p, s) => ({
      label: `Go / No-Go Sign-Off (${p} S${s})`,
      snippet: `Gate Check: Unit 83/83 PASS | E2E Mobile/Tablet/Desktop PASS | Open P0 Bugs: 0 -> APPROVED FOR PROD.`,
    }),
  },
  {
    roleId: "devops",
    stageNumber: 5,
    toolLabel: "GitHub CI & Deployment",
    toolHref: "/tools?tool=github",
    receivesFrom: "Test Lead (Step 12): signed-off main branch commit",
    artifactBuilder: (p, _d, s) =>
      `CI/CD pipeline validation (tsc, Vitest, next build), env secret checks & zero-downtime deploy for ${p} Sprint ${s}.`,
    handsOffTo: "Production Support / SRE (Step 14)",
    riskIfSkipped: "Missing env variables or broken builds take the entire live site offline.",
    diagramNodes: ["Signed Commit", "tsc + Test + Build", "Live Cutover"],
    exampleBuilder: () => ({
      label: "CI/CD Release Pipeline Gate",
      snippet: `steps: [npm ci, npx tsc --noEmit, npx vitest run, npm run build, verify /api/health == 200]`,
    }),
  },
  {
    roleId: "prod_ops",
    stageNumber: 5,
    toolLabel: "Sentry Telemetry & SRE",
    toolHref: "/tools?tool=sentry",
    receivesFrom: "DevOps (Step 13): live production deployment & health checks",
    artifactBuilder: (p, _d, s) =>
      `200 OK health monitoring, Sentry 5xx stack-trace triage & verified rollback runbook for ${p} Sprint ${s}.`,
    handsOffTo: "Product Owner & BA (Step 1) with real user metrics for next Sprint!",
    riskIfSkipped: "Live outages go unnoticed for hours and users lose trust.",
    diagramNodes: ["/api/health 200", "Sentry 5xx Triage", "Next Sprint Metrics"],
    exampleBuilder: () => ({
      label: "SRE Post-Deploy Runbook",
      snippet: `Check 1: /api/health -> 200 OK (DB reachable)\nCheck 2: 5xx rate < 0.1% -> If spike, trigger instant rollback + link Sentry trace.`,
    }),
  },
];

export function buildSprintDeliveryFlow(input: {
  projectTrack: ProjectTrack;
  sprintNumber: number;
  activeRoleId: RoleId;
}): SprintFlowStep[] {
  const { projectTrack, sprintNumber, activeRoleId } = input;
  const activeIdx = Math.max(
    0,
    FLOW_ORDER.findIndex((s) => s.roleId === activeRoleId)
  );

  return FLOW_ORDER.map((spec, idx) => {
    const stageMeta =
      SPRINT_FLOW_STAGES.find((st) => st.stageNumber === spec.stageNumber) ??
      SPRINT_FLOW_STAGES[0];
    const relationToStudent: SprintFlowStep["relationToStudent"] =
      idx === activeIdx
        ? "current"
        : idx < activeIdx
          ? "upstream"
          : "downstream";

    return {
      stepNumber: idx + 1,
      stageNumber: spec.stageNumber,
      stageTitle: stageMeta.title,
      roleId: spec.roleId,
      roleDef: ROLE_CATALOG[spec.roleId],
      toolLabel: spec.toolLabel,
      toolHref: spec.toolHref,
      learnHref: getLearnLinkForRole(spec.roleId),
      receivesFrom: spec.receivesFrom,
      producesArtifact: spec.artifactBuilder(
        projectTrack.name,
        projectTrack.domain,
        sprintNumber
      ),
      handsOffTo: spec.handsOffTo,
      riskIfSkipped: spec.riskIfSkipped,
      diagramNodes: spec.diagramNodes,
      concreteExample: spec.exampleBuilder(projectTrack.name, sprintNumber),
      relationToStudent,
    };
  });
}
