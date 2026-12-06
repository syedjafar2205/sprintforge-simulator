import { PROJECT_TRACKS } from "./blueprints";
import { getDetailedProjectSpec } from "./projects-100";
import {
  evaluateDailyTaskItem,
  evaluateSubmission,
  type EvaluationResult,
} from "./evaluator";
import { ROLE_CATALOG } from "./roles";
import type { CiStatus, DailySubItem, DailyTask, RoleId, StudentProgress } from "./types";

const ROTATION_ROLES: RoleId[] = [
  "ba",
  "po",
  "ui_ux",
  "designer",
  "scrum_master",
  "frontend",
  "backend",
  "data_eng",
  "security",
  "manual_qa",
  "auto_qa",
  "test_lead",
  "devops",
  "prod_ops",
];

export const MAX_PROJECTS = 100;
export const SPRINTS_PER_PROJECT = 5;
export const SPRINT_CALENDAR_DAYS = 14;

/**
 * Days 6, 7 (Sat/Sun Week 1) and 13, 14 (Sat/Sun Week 2) are weekend off.
 */
export function isWeekendCalendarDay(calendarDay: number): boolean {
  return (
    calendarDay === 6 ||
    calendarDay === 7 ||
    calendarDay === 13 ||
    calendarDay === 14
  );
}

export function getRoleForProject(
  baseRoleIndex: number,
  projectNumber: number
): RoleId {
  const idx = (baseRoleIndex + (projectNumber - 1)) % ROTATION_ROLES.length;
  return ROTATION_ROLES[idx];
}

export function canChooseRoleFreely(progress: StudentProgress): boolean {
  return progress.completedProjectsCount >= 14 || progress.projectNumber > 14;
}

export function chooseSpecializationRole(
  progress: StudentProgress,
  roleId: RoleId
): StudentProgress {
  if (!canChooseRoleFreely(progress)) {
    throw new Error(
      `Role choice is locked until you complete all 14 roles (Projects 1–14). Currently on Project ${progress.projectNumber}/14.`
    );
  }
  return {
    ...progress,
    roleId,
    tasks: buildSprintDailyTasks(
      progress.projectNumber,
      progress.sprintNumber,
      roleId
    ),
  };
}

export type ProjectDifficulty = "Easy" | "Intermediate" | "Advanced" | "Production";

export function getProjectDifficulty(projectNumber: number): {
  difficulty: ProjectDifficulty;
  tierLabel: string;
  color: "acid" | "blue" | "orange" | "coral";
  featureScope: string;
} {
  if (projectNumber <= 10) {
    return {
      difficulty: "Easy",
      tierLabel: "Step 1: Basics (Projects 1–10)",
      color: "acid",
      featureScope: `Learn the core building blocks cleanly: simple screens, clean server checks, and safe saving for project ${projectNumber}.`,
    };
  }
  if (projectNumber <= 40) {
    return {
      difficulty: "Intermediate",
      tierLabel: "Step 2: Real Features (Projects 11–40)",
      color: "blue",
      featureScope: `Build real-world logins, payments, clear error handling, and full team testing for project ${projectNumber}.`,
    };
  }
  if (projectNumber <= 80) {
    return {
      difficulty: "Advanced",
      tierLabel: "Step 3: Scale & Security (Projects 41–80)",
      color: "orange",
      featureScope: `Protect against heavy traffic crashes, duplicate requests, and security attacks.`,
    };
  }
  return {
    difficulty: "Production",
    tierLabel: "Step 4: Pro & Live Ops (Projects 81–100)",
    color: "coral",
    featureScope: `Run zero-downtime updates, fast rollbacks, and live production incident fixes.`,
  };
}

export function getProjectTrack(projectNumber: number) {
  const track = PROJECT_TRACKS[(projectNumber - 1) % PROJECT_TRACKS.length];
  const tier = getProjectDifficulty(projectNumber);
  const spec = getDetailedProjectSpec(projectNumber);
  return {
    ...track,
    ...tier,
    name: spec.name,
    subtitle: spec.subtitle,
    techStack: spec.techStack,
    realWorldScenario: spec.realWorldScenario,
    keyDeliverable: spec.keyDeliverable,
    featureScope: spec.realWorldScenario,
    projectNumber,
    displayName: `Project ${projectNumber}/100 · ${spec.name}`,
  };
}

export interface RoadmapProjectItem {
  projectNumber: number;
  name: string;
  domain: string;
  difficulty: ProjectDifficulty;
  color: "acid" | "blue" | "orange" | "coral";
  featureScope: string;
  keyDeliverable: string;
  techStack: string[];
  assignedRoleName: string;
  status: "completed" | "active" | "locked";
}

export function getProjectRoadmap(
  currentProjectNumber: number,
  baseRoleIndex: number
): RoadmapProjectItem[] {
  return Array.from({ length: MAX_PROJECTS }, (_, idx) => {
    const num = idx + 1;
    const info = getProjectTrack(num);
    const roleId = getRoleForProject(baseRoleIndex, num);
    return {
      projectNumber: num,
      name: info.name,
      domain: info.domain,
      difficulty: info.difficulty,
      color: info.color,
      featureScope: info.realWorldScenario,
      keyDeliverable: info.keyDeliverable,
      techStack: info.techStack,
      assignedRoleName: ROLE_CATALOG[roleId].name,
      status:
        num < currentProjectNumber
          ? "completed"
          : num === currentProjectNumber
            ? "active"
            : "locked",
    };
  });
}

const DAILY_FOCUS_TEMPLATES: Record<RoleId, string[]> = {
  ba: [
    "Gather stakeholder problem statement",
    "Draft Business Requirement Doc (BRD)",
    "Map end-to-end user & exception flows",
    "Define business rules & edge-case calculations",
    "Document out-of-scope boundaries",
    "Clarify requirements with PO & Design",
    "Review UI/UX wireframes against BRD",
    "Validate mid-sprint requirement changes",
    "Verify staging demo meets business goal",
    "Sign off BRD business acceptance",
  ],
  ui_ux: [
    "Audit user journey & pain points",
    "Sketch low-fidelity mobile wireframes (360px)",
    "Design desktop layout & component hierarchy",
    "Define loading skeleton & empty states",
    "Design error states & validation copy",
    "Verify WCAG color contrast & focus states",
    "Hand off specs & tokens to Frontend",
    "Review Frontend PR UI fidelity",
    "Log visual polish fixes with QA",
    "Approve final UI/UX release quality",
  ],
  data_eng: [
    "Model core entities & relationships",
    "Write forward/backward SQL migration",
    "Design indexes for filter & sort queries",
    "Audit N+1 query risks with Backend",
    "Implement seed & test data fixtures",
    "Verify query latency under load",
    "Add audit-trail & analytics views",
    "Review zero-downtime migration safety",
    "Verify staging DB health & backups",
    "Sign off data layer readiness",
  ],
  security: [
    "Threat-model sprint stories (STRIDE)",
    "Audit auth, session & RBAC boundaries",
    "Verify XSS, CSRF & SQLi sanitization",
    "Check PII masking in API responses/logs",
    "Validate rate limiting & brute-force locks",
    "Verify webhook HMAC signature checks",
    "Run dependency vulnerability audit",
    "Review Dev PRs for hardcoded secrets",
    "Verify CSP & security headers on staging",
    "Issue AppSec release clearance",
  ],
  devops: [
    "Verify CI/CD workflow & branch rules",
    "Configure staging environment variables",
    "Optimize Docker/Next.js build caching",
    "Verify automated test gate in GitHub Actions",
    "Configure healthcheck & readiness probes",
    "Test staging deployment pipeline",
    "Verify zero-downtime rollback script",
    "Audit build artifacts & bundle sizes",
    "Execute staging-to-prod promotion",
    "Confirm release pipeline stability",
  ],
  po: [
    "Draft user story & business value",
    "Define positive acceptance criteria",
    "Add negative & edge-case criteria",
    "Prioritize backlog & dependencies",
    "Review design spec alignment",
    "Validate mid-sprint scope changes",
    "Triage QA edge-case questions",
    "Review staging build against AC",
    "Prepare Sprint Demo acceptance notes",
    "Sign off sprint stories for release",
  ],
  designer: [
    "Map system flow & entity diagram",
    "Publish REST API endpoint contract",
    "Define request/response JSON schemas",
    "Document HTTP error codes (400/404/409)",
    "Review DB indexing & constraints",
    "Clarify edge-case API behavior for Dev",
    "Verify API contract adherence in PRs",
    "Review security & rate-limit specs",
    "Update architecture docs for Sprint Demo",
    "Approve technical design sign-off",
  ],
  scrum_master: [
    "Run Sprint Kickoff & capacity check",
    "Facilitate Day 2 standup & blockers",
    "Audit cross-role handoffs (Design->Dev)",
    "Resolve mid-week dependency blockers",
    "Track Week 1 burndown & velocity",
    "Coordinate Week 2 QA handoff readiness",
    "Check automation & manual QA progress",
    "Prepare Sprint Demo & Retro agenda",
    "Facilitate Sprint Retrospective notes",
    "Verify carryover & close 2-week sprint",
  ],
  frontend: [
    "Scaffold UI layout & component shell",
    "Implement loading skeleton & empty state",
    "Connect API integration & form state",
    "Add client validation & disabled states",
    "Handle API error fallback & retries",
    "Polish mobile responsiveness (360px)",
    "Open Frontend PR & verify CI build",
    "Address peer code review feedback",
    "Fix QA-reported UI bugs",
    "Verify final UI on staging build",
  ],
  backend: [
    "Design clean data tables & setup script",
    "Build the main server API route",
    "Check for blank, zero & negative inputs safely",
    "Prevent duplicate orders when two clicks hit together",
    "Write automated unit & API checks",
    "Speed up slow database lookups with indexes",
    "Open a team Pull Request & run checks",
    "Reply cleanly to teammate code review comments",
    "Fix edge-case bugs reported by Testers",
    "Verify the server stays healthy on staging",
  ],
  manual_qa: [
    "Review PO acceptance criteria & test plan",
    "Write positive & negative test matrix",
    "Test boundary values (0, empty, max)",
    "Test slow 3G & offline error recovery",
    "Test rapid double-click / concurrency",
    "Execute cross-browser & mobile checks",
    "Log reproducible bugs with steps/actual",
    "Re-test Dev bug fixes (rework verify)",
    "Run full exploratory regression pass",
    "Submit final Manual QA test report",
  ],
  auto_qa: [
    "Set up Playwright/API test spec file",
    "Automate primary happy-path E2E flow",
    "Add negative & 404/400 assertions",
    "Automate edge-case & retry scenario",
    "Add API contract response assertions",
    "Stabilize selectors & remove flakiness",
    "Open Automation PR & run CI suite",
    "Address peer review on test assertions",
    "Run full regression suite on staging",
    "Publish green CI automation report",
  ],
  test_lead: [
    "Draft 2-week Sprint Test Strategy",
    "Assign manual & automation coverage",
    "Review test matrix for edge-case gaps",
    "Monitor defect inflow & bug triage",
    "Track Week 1 QA readiness metrics",
    "Audit automation CI pass rate",
    "Verify P0/P1 bug rework closure",
    "Review staging regression evidence",
    "Conduct pre-release Go/No-Go review",
    "Issue formal QA Release Sign-Off",
  ],
  prod_ops: [
    "Verify staging environment config",
    "Check CI/CD pipeline & build scripts",
    "Audit env secrets & healthcheck routes",
    "Prepare release & rollback checklist",
    "Verify staging build artifact",
    "Run pre-deploy smoke & latency check",
    "Execute production release checklist",
    "Monitor post-prod logs for 5xx spikes",
    "Resolve simulated post-prod incident",
    "Publish post-release stability sign-off",
  ],
};

const ROLE_WORK_PLAYBOOK: Record<
  RoleId,
  {
    toolName: string;
    plainActionVerb: string;
    negativeExample: string;
    verifyExample: string;
    starExample: string;
    coreExampleFn: (focus: string, projectName: string) => string;
  }
> = {
  ba: {
    toolName: "Jira Board & Contentful",
    plainActionVerb: "Write clear plain-English business rules & edge-case tables so developers never guess",
    negativeExample: "Rule: If cart quantity <= 0 or coupon expired, reject with clear message 'Coupon invalid' and never apply discount.",
    verifyExample: "Checked BRD in Jira against finance tax table: Expected 18% GST rounded to nearest paise -> Verified.",
    starExample: "Situation: Devs were unsure how coupon rules applied on 0-stock items in ShopFast. Action: Wrote a clear decision table with 3 edge cases in Jira. Result: Zero rework bugs during QA.",
    coreExampleFn: (focus, proj) =>
      `Business Rule for ${proj} (${focus}): 1) Actor: Logged-in user. 2) Happy Path: Valid input saves record cleanly. 3) Edge Rule: Missing/0 input blocks save with clear user message.`,
  },
  po: {
    toolName: "Jira Board",
    plainActionVerb: "Write testable 'Given / When / Then' acceptance rules covering both normal users and mistakes",
    negativeExample: "Given a user with empty cart, When clicking Checkout, Then block submit and show 'Add at least 1 item' with HTTP 400.",
    verifyExample: "Checked all 3 Jira Acceptance Criteria boxes cleanly after testing staging happy + failure paths.",
    starExample: "Situation: Sprint story lacked failure rules. Action: Added explicit Given/When/Then criteria in Jira for bad input & timeouts. Result: QA & Dev aligned with zero scope confusion.",
    coreExampleFn: (focus, proj) =>
      `User Story (${proj} · ${focus}): Given an active user, When they perform ${focus}, Then system succeeds cleanly and shows confirmation.`,
  },
  ui_ux: {
    toolName: "Figma Design & Dev Inspect",
    plainActionVerb: "Design Desktop & 360px Mobile layouts plus Loading, Empty, and Error screens",
    negativeExample: "On 360px phone width: keep button disabled ('Saving...') while API is loading so double-taps cannot double-charge.",
    verifyExample: "Tested Figma Mobile 360px + Error Toast state: text wraps cleanly, zero horizontal scroll, 4.5:1 contrast passed.",
    starExample: "Situation: Mobile users double-clicked submit and hit clipped error banners. Action: Designed a loading-lock button & clear Error/Empty states in Figma. Result: Zero mobile layout overlaps.",
    coreExampleFn: (focus, proj) =>
      `Figma UX Spec (${proj} · ${focus}): Frame 1 = Mobile 360px + Desktop 1440px. States: Loading skeleton, Empty message CTA, and clear red Error toast.`,
  },
  designer: {
    toolName: "Postman API & DB Studio",
    plainActionVerb: "Define exact API URLs, JSON shapes, HTTP status codes (200/400/404), and table keys",
    negativeExample: "Return HTTP 400 Bad Request { error: 'qty must be >= 1' } on bad input, HTTP 409 on conflict, never 500.",
    verifyExample: "Verified OpenAPI schema & tested valid (200) vs bad payload (400) in Postman cleanly.",
    starExample: "Situation: Frontend & Backend disagreed on JSON field names. Action: Published clear OpenAPI contract + status codes before coding started. Result: Zero integration bugs on Day 3.",
    coreExampleFn: (focus, proj) =>
      `API Contract (${proj} · ${focus}): POST /api/v1/orders { itemId: string, qty: number } -> 201 { orderId, totalPaise } | 400 { error }`,
  },
  scrum_master: {
    toolName: "Jira Board & Standups",
    plainActionVerb: "Spot stalled blockers early, keep sprint flow smooth, and unblock Dev <-> QA handoffs",
    negativeExample: "If Backend PR is delayed > 24h blocking QA, split API mock fixture cleanly so QA starts edge tests immediately.",
    verifyExample: "Reviewed Jira sprint columns & daily standups: 0 overdue blockers, all carried-over risks flagged cleanly.",
    starExample: "Situation: QA waited 2 days for Backend deployment. Action: Set up daily contract handoff check + mock test unblock in Jira. Result: Finished 100% of sprint stories on time.",
    coreExampleFn: (focus, proj) =>
      `Scrum Health Plan (${proj} · ${focus}): Check WIP limits, verify upstream specs done before coding, log owners & target hours for any blocker.`,
  },
  frontend: {
    toolName: "GitHub PR & Figma Inspect",
    plainActionVerb: "Build clean React/UI screens, handle Loading & Error banners safely, and prevent double-clicks",
    negativeExample: "Disable submit button (`disabled={busy}`) during fetch and display backend 400 error message clearly instead of silent failure.",
    verifyExample: "Tested happy submit (200 OK), invalid input error banner (400), and 375px mobile width with 0 console errors.",
    starExample: "Situation: Slow Wi-Fi caused users to click Pay twice. Action: Added pending lock state + accessible error alert in React. Result: Eliminated duplicate requests and broken mobile UI.",
    coreExampleFn: (focus, proj) =>
      `Frontend Component (${proj} · ${focus}): Track loading/error state; validate fields before submit; render accessible error banner on HTTP 400.`,
  },
  backend: {
    toolName: "Postman API & GitHub PR",
    plainActionVerb: "Write safe server code that checks bad inputs (HTTP 400), protects money/stock, and saves cleanly",
    negativeExample: "Reject `qty <= 0` or missing fields immediately with HTTP 400; use atomic `WHERE stock >= qty` SQL so parallel clicks never oversell.",
    verifyExample: "Expected: 200 OK for valid payload, 400 for qty=0, 404 for unknown ID. Actual: Verified all 3 status codes in Postman.",
    starExample: "Situation: Checkout crashed 500 on empty input in ShopFast. Action: Added input validation returning clean HTTP 400 + tests. Result: Eliminated 500 crashes completely.",
    coreExampleFn: (focus, proj) =>
      `export async function handleRequest(input: { qty: number }) { if (!input || input.qty <= 0) return { status: 400, error: "Quantity must be >= 1" }; return { status: 200, ok: true }; } // ${proj}: ${focus}`,
  },
  data_eng: {
    toolName: "DB Studio (PostgreSQL Sandbox)",
    plainActionVerb: "Design clean tables, foreign keys, and fast database indexes so queries stay fast under load",
    negativeExample: "Add CHECK (price_paise >= 0) and NOT NULL rules + composite B-Tree index `(tenant_id, status)` to prevent slow full-table scans.",
    verifyExample: "Ran CREATE INDEX + EXPLAIN ANALYZE in DB Studio: query switched from Seq Scan (184ms) -> Index Scan (1.6ms).",
    starExample: "Situation: Dashboard query scanned 2M rows slowly. Action: Built composite index `(tenant_id, status)` verified with EXPLAIN. Result: Latency dropped from 184ms to 1.6ms.",
    coreExampleFn: (focus, proj) =>
      `CREATE TABLE records (id TEXT PRIMARY KEY, user_id TEXT NOT NULL, amount_paise INTEGER NOT NULL);\nCREATE INDEX idx_records_user ON records(user_id); -- ${proj}: ${focus}`,
  },
  security: {
    toolName: "GitHub PR & Postman",
    plainActionVerb: "Check for leaked secrets, URL tampering (IDOR), SQL injection, and broken login checks",
    negativeExample: "Block `?userId=other` on API routes by deriving owner strictly from signed session cookie (`session.id`), returning HTTP 403 on mismatch.",
    verifyExample: "Tested tampered ID in Postman cleanly: rejected with HTTP 403 Forbidden and 0 leaked student fields.",
    starExample: "Situation: Route trusted userId from query URL. Action: Enforced server session ownership check + HTTP 403 guard. Result: Closed IDOR vulnerability before release.",
    coreExampleFn: (focus, proj) =>
      `Security Check (${proj} · ${focus}): 1) Derive user strictly from verified session. 2) Parameterize all SQL ($1). 3) Mask sensitive keys in responses/logs.`,
  },
  manual_qa: {
    toolName: "Postman API & Jira Board",
    plainActionVerb: "Try breaking features like a real impatient user (slow 3G, 0/negative values, double-clicks, mobile)",
    negativeExample: "Slow 3G + double click test: clicked Submit twice rapidly -> verified only 1 record saved and second click was locked.",
    verifyExample: "Tested boundary matrix (empty, 0, -1, huge string, mobile 375px): Expected HTTP 400 + red alert -> Actual: Passed / Bug filed in Jira.",
    starExample: "Situation: Negative coupon crashed checkout cleanly in staging. Action: Executed 0/-1 boundary & slow-3G checks before launch. Result: Caught P1 crash early before real students hit it.",
    coreExampleFn: (focus, proj) =>
      `Manual QA Charter (${proj} · ${focus}): 1) Happy path -> 200 OK. 2) Empty/0/-1 boundary -> clear error, no crash. 3) Mobile 375px & double-tap check.`,
  },
  auto_qa: {
    toolName: "GitHub PR & CI Suite",
    plainActionVerb: "Write automated tests that click screens / call APIs on every code push so old features never break",
    negativeExample: "Assert BOTH valid 200 response AND that negative/empty payload cleanly returns HTTP 400 and visible user error alert.",
    verifyExample: "Ran automated test assertion: 4/4 visible role checks + negative HTTP 400 assertions green in CI log.",
    starExample: "Situation: Regressions slipped when Devs edited checkout. Action: Added Playwright/API tests using stable role selectors + negative assertions. Result: CI catches bugs in seconds.",
    coreExampleFn: (focus, proj) =>
      `Auto Test Spec (${proj} · ${focus}): Assert accessible button/output text (` + "`getByRole`" + `) and verify invalid input returns 400 error safely.`,
  },
  test_lead: {
    toolName: "Jira Board & Sentry",
    plainActionVerb: "Check Manual QA proof, Automated CI green status, and open bugs before approving release",
    negativeExample: "Hold release (NO-GO) if any P0/P1 bug_rework ticket remains open or CI fails; document exact blocker owner cleanly.",
    verifyExample: "Audited sprint quality gate: Manual matrix passed, Auto CI green, 0 open P0/P1 bugs -> Approved Sign-Off.",
    starExample: "Situation: Release requested while 1 payment bug was open. Action: Held Go/No-Go sign-off until regression & CI verified fix. Result: Clean 0-P0 production rollout.",
    coreExampleFn: (focus, proj) =>
      `QA Sign-Off Check (${proj} · ${focus}): 1) Acceptance criteria verified. 2) Negative/mobile tests passed. 3) 0 open P0/P1 bugs + green CI.`,
  },
  devops: {
    toolName: "GitHub CI & Sentry",
    plainActionVerb: "Check build pipelines, secret env vars, health checks, and safe 1-click rollback plans",
    negativeExample: "Verify `/api/health` returns 200 only when app/DB is ready and confirm previous build rollback works in < 60s if 5xx rises.",
    verifyExample: "Verified CI typecheck + unit tests + Next production build green cleanly; staging `/api/health` returned HTTP 200.",
    starExample: "Situation: Missing env key caused crash after deploy. Action: Added boot check + staging CI health gate & rollback script. Result: 100% smooth zero-downtime releases.",
    coreExampleFn: (focus, proj) =>
      `CI/Deploy Checklist (${proj} · ${focus}): 1) Run tsc/test/build gates. 2) Verify secrets in deployment env. 3) Confirm /api/health 200 & rollback tag.`,
  },
  prod_ops: {
    toolName: "Sentry Error Monitoring",
    plainActionVerb: "Watch live health metrics & stack traces after launch, fix crashes calmly, and prevent repeats",
    negativeExample: "When HTTP 5xx error spike > 1%, inspect Sentry breadcrumbs/recent deploy first -> rollback or hotfix -> add alert rule.",
    verifyExample: "Inspected Sentry trace (`checkout.ts:28` null crash), verified hotfix stopped 500 errors, and marked incident Resolved.",
    starExample: "Situation: Production 500 error spiked on empty coupon post-deploy. Action: Traced line in Sentry, restored stability, added empty guard. Result: Latency stabilized and 0 repeat crashes.",
    coreExampleFn: (focus, proj) =>
      `SRE Runbook (${proj} · ${focus}): 1) Check /api/health & 5xx logs. 2) Read top Sentry stack trace frame. 3) Mitigate/rollback first, then fix root cause.`,
  },
};

const ROLE_LEARNING_LADDER: Record<RoleId, { basic: string; advanced: string }> = {
  ba: { basic: "Write clear rules & yes/no user scenarios so nothing is ambiguous.", advanced: "Handle tax rounding, multi-step refunds, and complex edge policies across systems." },
  po: { basic: "Turn user needs into clear checklists with normal + failure cases.", advanced: "Prioritize across conflicting business goals using real user conversion metrics." },
  ui_ux: { basic: "Design clean phone & laptop layouts with loading and empty states.", advanced: "Build accessible multi-screen systems that block accidental double clicks cleanly." },
  designer: { basic: "Plan clear API request/response formats and error numbers (200 vs 400).", advanced: "Architect scalable caches, queues, and safe retries across services." },
  scrum_master: { basic: "Keep daily updates short and spot blockers before teammates get stuck.", advanced: "Balance team workload, protect release deadlines, and run calm retrospectives." },
  frontend: { basic: "Show data cleanly on screen, validate inputs, and lock double-clicks.", advanced: "Eliminate page jumps, handle expired logins, and keep slow 3G fast." },
  backend: { basic: "Save clean records, reject bad numbers (400), and avoid crashes.", advanced: "Prevent race conditions under heavy load using safe database locks & idempotency." },
  data_eng: { basic: "Store facts in separate clean columns with primary & foreign keys.", advanced: "Cut slow multi-second queries to 2ms with composite B-Tree indexes & zero-downtime updates." },
  security: { basic: "Ensure users must log in and cannot peek at another student's data.", advanced: "Stop SQL injection, CSRF, secret leaks, and rapid brute-force attacks." },
  manual_qa: { basic: "Test normal usage plus blank, zero, negative, and phone-width screens.", advanced: "Expose subtle timing, slow-network, and double-tap race bugs before launch." },
  auto_qa: { basic: "Write repeatable checks for happy paths and error banners.", advanced: "Run full zero-flake browser & API safety suites automatically on every code push." },
  test_lead: { basic: "Check that every task passes its acceptance checklist before shipping.", advanced: "Run strict Go/No-Go release gates balancing launch speed with zero critical bugs." },
  devops: { basic: "Verify automated builds, tests, and environment keys pass cleanly.", advanced: "Ship zero-downtime updates with automated healthchecks & 1-minute safe rollbacks." },
  prod_ops: { basic: "Check `/api/health` and logs so live crashes never sit unnoticed.", advanced: "Triage sudden traffic spikes or 500 alerts calmly and prevent repeat incidents." },
};

function buildDailyLearnings(
  roleId: RoleId,
  focus: string,
  difficulty: ProjectDifficulty,
  workingDay: number,
  trackName = "This Product"
): string[] {
  const roleName = ROLE_CATALOG[roleId].name;
  const meta = ROLE_WORK_PLAYBOOK[roleId];
  const ladder = ROLE_LEARNING_LADDER[roleId];
  return [
    `In Simple Words (Day ${workingDay}): "${focus}" simply means ${meta.plainActionVerb}.`,
    `Basic -> Advanced Progression (${difficulty} Level): Start by mastering the basics (${ladder.basic}) and grow toward senior work (${ladder.advanced}).`,
    `Why Your Team Needs This: Teammates building ${trackName} count on you as ${roleName} to finish "${focus}" safely before they can build their step.`,
    `How to Explain It in an Interview: State the real Problem -> the Exact Step you took in ${meta.toolName} -> how it helped users.`,
  ];
}

function buildDailySubItems(
  taskIdPrefix: string,
  roleId: RoleId,
  focus: string,
  trackName = "this project",
  scenario = "Deliver reliable, bug-free features users can trust."
): DailySubItem[] {
  const roleName = ROLE_CATALOG[roleId].name;
  const meta = ROLE_WORK_PLAYBOOK[roleId];
  return [
    {
      id: `${taskIdPrefix}-t1`,
      label: `1. Core Work (Simple Steps) — ${focus}`,
      promptHint: `${meta.plainActionVerb} for "${trackName}".`,
      steps: [
        `Read today's problem card above so you know WHY the team needs this (${scenario}).`,
        `Click "Open Sprint Tool" at the top to launch ${meta.toolName} and practice on real screens/data.`,
        `Write your real ${roleName} answer below for "${focus}" using exact rules, code, SQL, or checks—avoid 1-line guesses.`,
      ],
      exampleFormat: meta.coreExampleFn(focus, trackName),
      status: "pending",
    },
    {
      id: `${taskIdPrefix}-t2`,
      label: `2. What If Something Goes Wrong? (Edge Check)`,
      promptHint: `Protect against real mistakes: empty form, qty 0, negative number, slow 3G internet, or double-clicks.`,
      steps: [
        `Ask yourself: "What breaks if a student sends blank input, 0, clicks twice fast, or loses internet?"`,
        `Write the exact safe rule or guard (like returning HTTP 400 or showing a helpful error message cleanly).`,
      ],
      exampleFormat: meta.negativeExample,
      status: "pending",
    },
    {
      id: `${taskIdPrefix}-t3`,
      label: `3. Test in ${meta.toolName} & Save Proof`,
      promptHint: `Run both a normal test AND a failure test in ${meta.toolName}, then record Expected vs Actual.`,
      steps: [
        `Open ${meta.toolName} (from "Open Sprint Tool") and run your change against real sample data.`,
        `Note down: 1) What you expected to happen, and 2) What actually happened (status code, latency, or UI look).`,
      ],
      exampleFormat: meta.verifyExample,
      status: "pending",
    },
    {
      id: `${taskIdPrefix}-t4`,
      label: `4. Explain Your Work (3-Sentence Interview Story)`,
      promptHint: `Turn today's work into simple human words you can say proudly to any interviewer (Problem -> Action -> Result).`,
      steps: [
        `Sentence 1 (Situation): What problem or task were you given today in ${trackName}?`,
        `Sentence 2 (Action): What exact step did you build, test, or fix?`,
        `Sentence 3 (Result): How did it make the product safer, faster, or cleaner for users?`,
      ],
      exampleFormat: meta.starExample,
      status: "pending",
    },
  ];
}

/**
 * Builds the 14-calendar-day schedule (10 working days, Sat/Sun off)
 * strictly for the student's assigned role, with 4 learnings & 4 tasks per working day.
 */
export function buildSprintDailyTasks(
  projectNumber: number,
  sprintNumber: number,
  roleId: RoleId
): DailyTask[] {
  const track = getProjectTrack(projectNumber);
  const roleDef = ROLE_CATALOG[roleId];
  const templates = DAILY_FOCUS_TEMPLATES[roleId];
  const tasks: DailyTask[] = [];

  let workingDay = 0;
  for (let calDay = 1; calDay <= SPRINT_CALENDAR_DAYS; calDay++) {
    const weekend = isWeekendCalendarDay(calDay);
    if (weekend) {
      tasks.push({
        id: `dt-p${projectNumber}-s${sprintNumber}-d${calDay}-${roleId}`,
        projectNumber,
        sprintNumber,
        calendarDay: calDay,
        workingDayNumber: null,
        isWeekend: true,
        roleId,
        title: calDay === 6 || calDay === 13 ? "Saturday Off" : "Sunday Off",
        description: "Weekend rest day — no tasks scheduled.",
        learnings: [],
        subItems: [],
        status: "completed",
      });
    } else {
      workingDay += 1;
      const focus = templates[(workingDay - 1) % templates.length];
      const taskId = `dt-p${projectNumber}-s${sprintNumber}-d${calDay}-${roleId}`;
      tasks.push({
        id: taskId,
        projectNumber,
        sprintNumber,
        calendarDay: calDay,
        workingDayNumber: workingDay,
        isWeekend: false,
        roleId,
        title: `Day ${workingDay}: ${focus}`,
        description: `${track.name} · Sprint ${sprintNumber}/5 · Your Role: ${roleDef.name} (${roleDef.deliverableType}).`,
        learnings: buildDailyLearnings(roleId, focus, track.difficulty, workingDay, track.name),
        subItems: buildDailySubItems(taskId, roleId, focus, track.name, track.realWorldScenario),
        status: "pending",
      });
    }
  }

  return tasks;
}

export function createInitialStudentProgress(
  userId: string,
  baseRoleIndex = 0,
  todayIsoDate = new Date().toISOString().slice(0, 10)
): StudentProgress {
  const roleId = getRoleForProject(baseRoleIndex, 1);
  return {
    userId,
    baseRoleIndex,
    projectNumber: 1,
    sprintNumber: 1,
    roleId,
    sprintStartDate: todayIsoDate,
    demoDayOffset: 0,
    tasks: buildSprintDailyTasks(1, 1, roleId),
    completedProjectsCount: 0,
    completedSprintsCount: 0,
  };
}

function diffDays(startIso: string, endIso: string): number {
  const start = new Date(`${startIso}T00:00:00Z`).getTime();
  const end = new Date(`${endIso}T00:00:00Z`).getTime();
  return Math.max(0, Math.floor((end - start) / 86400000));
}

export function getCurrentCalendarDay(
  progress: StudentProgress,
  todayIsoDate = new Date().toISOString().slice(0, 10)
): number {
  const elapsed = diffDays(progress.sprintStartDate, todayIsoDate);
  return Math.min(SPRINT_CALENDAR_DAYS, 1 + elapsed + progress.demoDayOffset);
}

/**
 * Computes what the student sees on today's login:
 * - Today's task (or Weekend Off)
 * - Missed/incomplete tasks from previous days (so they can catch up)
 * - Future days remain locked (count only, never accessible early)
 */
export function getVisibleDailyState(
  progress: StudentProgress,
  todayIsoDate = new Date().toISOString().slice(0, 10),
  examPaused = false
) {
  const currentCalendarDay = getCurrentCalendarDay(progress, todayIsoDate);
  const workingTasks = progress.tasks.filter((t) => !t.isWeekend);

  const missedTasks = examPaused
    ? []
    : workingTasks
        .filter((t) => t.calendarDay < currentCalendarDay && t.status !== "completed")
        .map((t) => ({ ...t, status: "missed" as const }));

  const todayEntry = progress.tasks.find(
    (t) => t.calendarDay === currentCalendarDay
  );
  const isTodayWeekend = isWeekendCalendarDay(currentCalendarDay);
  const todayTask = !isTodayWeekend && todayEntry ? todayEntry : null;

  const completedTasks = workingTasks.filter((t) => t.status === "completed");
  const lockedCount = workingTasks.filter(
    (t) => t.calendarDay > currentCalendarDay
  ).length;

  return {
    currentCalendarDay,
    isTodayWeekend,
    examPaused,
    todayTask,
    missedTasks,
    completedTasks,
    lockedCount,
    totalWorkingDays: workingTasks.length,
  };
}

/**
 * Demo-only day advance. Strictly forbidden for normal student accounts.
 */
export function advanceToNextDemoDay(
  progress: StudentProgress,
  isDemoAdvanceEnabled: boolean
): StudentProgress {
  if (!isDemoAdvanceEnabled) {
    throw new Error(
      "Strict calendar mode: only the designated demo account can advance days manually."
    );
  }
  return {
    ...progress,
    demoDayOffset: progress.demoDayOffset + 1,
  };
}

/**
 * Submits work for today or a missed previous day, evaluates against hidden expected
 * criteria, and advances Sprint (1..5) -> Project (1..100) with auto role switch!
 */
export function submitStudentDailyWork(
  progress: StudentProgress,
  taskId: string,
  payload: Record<string, unknown>,
  ciStatus: CiStatus = "not_required",
  todayIsoDate = new Date().toISOString().slice(0, 10),
  subItemId?: string
): {
  progress: StudentProgress;
  evaluation: EvaluationResult;
  advancedTo?: { projectNumber: number; sprintNumber: number; roleId: RoleId };
} {
  const currentCalendarDay = getCurrentCalendarDay(progress, todayIsoDate);
  const task = progress.tasks.find((t) => t.id === taskId);
  if (!task) throw new Error(`Daily task ${taskId} not found`);

  if (task.calendarDay > currentCalendarDay) {
    throw new Error(
      `Day ${task.calendarDay} is locked until your next day login (currently Day ${currentCalendarDay}).`
    );
  }

  const track = getProjectTrack(progress.projectNumber);
  const notesText = typeof payload.notes === "string" ? payload.notes : "";
  const slotMatch = subItemId?.match(/-t([1-4])$/);
  const taskSlot = slotMatch ? (Number(slotMatch[1]) as 1 | 2 | 3 | 4) : null;

  const evaluation = taskSlot
    ? evaluateDailyTaskItem({
        projectNumber: progress.projectNumber,
        sprintNumber: progress.sprintNumber,
        roleId: progress.roleId,
        workingDay: task.workingDayNumber ?? 1,
        taskSlot,
        submissionText: notesText,
      })
    : evaluateSubmission(
        {
          id: task.id,
          storyId: `p${progress.projectNumber}-s${progress.sprintNumber}`,
          roleId: progress.roleId,
          title: task.title,
          assigneeId: progress.userId,
          status: "in_progress",
          isFallbackSimulated: false,
          reworkCount: 0,
          ciStatus,
        },
        {
          id: `p${progress.projectNumber}-s${progress.sprintNumber}`,
          sprintId: `sp-${progress.sprintNumber}`,
          storyKey: `P${progress.projectNumber}-S${progress.sprintNumber}`,
          title: task.title,
          description: task.description,
          acceptanceCriteria: [task.description],
          status: "in_sprint",
          priority: "P0",
        },
        track.id,
        progress.sprintNumber,
        payload,
        ciStatus
      );

  if (!evaluation.passed) {
    return { progress, evaluation };
  }

  const updatedTasks = progress.tasks.map((t) => {
    if (t.id !== taskId) return t;
    if (subItemId && t.subItems.length > 0) {
      const nextSubItems = t.subItems.map((si) =>
        si.id === subItemId
          ? { ...si, status: "completed" as const, submittedPayload: payload }
          : si
      );
      const allSubsDone = nextSubItems.every((si) => si.status === "completed");
      return {
        ...t,
        subItems: nextSubItems,
        status: allSubsDone ? ("completed" as const) : t.status,
        submittedPayload: payload,
      };
    }
    return {
      ...t,
      subItems: t.subItems.map((si) => ({ ...si, status: "completed" as const })),
      status: "completed" as const,
      submittedPayload: payload,
    };
  });

  const allWorkingDone = updatedTasks
    .filter((t) => !t.isWeekend)
    .every((t) => t.status === "completed");

  if (!allWorkingDone) {
    return {
      progress: { ...progress, tasks: updatedTasks },
      evaluation,
    };
  }

  // Sprint completed! Advance to next Sprint (1..5) or next Project (1..100) + auto role switch
  let nextProject = progress.projectNumber;
  let nextSprint = progress.sprintNumber + 1;
  let completedProjectsCount = progress.completedProjectsCount;

  if (nextSprint > SPRINTS_PER_PROJECT) {
    completedProjectsCount += 1;
    nextProject = Math.min(MAX_PROJECTS, progress.projectNumber + 1);
    nextSprint = 1;
  }

  const nextRoleId = getRoleForProject(progress.baseRoleIndex, nextProject);
  const nextProgress: StudentProgress = {
    ...progress,
    projectNumber: nextProject,
    sprintNumber: nextSprint,
    roleId: nextRoleId,
    sprintStartDate: todayIsoDate,
    demoDayOffset: 0,
    tasks: buildSprintDailyTasks(nextProject, nextSprint, nextRoleId),
    completedProjectsCount,
    completedSprintsCount: progress.completedSprintsCount + 1,
  };

  return {
    progress: nextProgress,
    evaluation,
    advancedTo: {
      projectNumber: nextProject,
      sprintNumber: nextSprint,
      roleId: nextRoleId,
    },
  };
}

/**
 * Lets 3rd/4th-year or fast-track students skip repetitive Easy basics
 * once they pass the 5-question Diagnostic Check, jumping forward cleanly
 * to Project 11 (Intermediate) or Project 41 (Advanced) without ever downgrading.
 */
export function applyPlacementFastTrack(
  progress: StudentProgress,
  targetProjectNumber: 11 | 41,
  diagnosticScore: number,
  preferredTechStack?: string
): StudentProgress {
  const effectiveProject = Math.max(progress.projectNumber, targetProjectNumber);
  const roleId = getRoleForProject(progress.baseRoleIndex, effectiveProject);
  return {
    ...progress,
    projectNumber: effectiveProject,
    sprintNumber: effectiveProject > progress.projectNumber ? 1 : progress.sprintNumber,
    roleId,
    demoDayOffset: 0,
    tasks: buildSprintDailyTasks(
      effectiveProject,
      effectiveProject > progress.projectNumber ? 1 : progress.sprintNumber,
      roleId
    ),
    fastTrackedFromProject: progress.fastTrackedFromProject ?? progress.projectNumber,
    placementDiagnosticScore: diagnosticScore,
    preferredTechStack: preferredTechStack ?? progress.preferredTechStack,
  };
}
