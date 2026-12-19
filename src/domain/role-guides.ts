import type { RoleId } from "./types";

export interface RoleCareerGuide {
  roleId: RoleId;
  stageGroup: string;
  headline: string;
  dayToDay: [string, string, string];
  businessImpact: string;
  whatBreaksIfSkipped: string;
  mustLearnSkills: [string, string, string, string];
  toolsUsed: [string, string, string];
  interviewFocus: [string, string, string];
  learnHref: string;
  toolHref: string;
  careerPaths: string;
}

export const ROLE_CAREER_GUIDES: Record<RoleId, RoleCareerGuide> = {
  ba: {
    roleId: "ba",
    stageGroup: "1. Product & Planning",
    headline: "Turns vague business wishes into crisp rules developers can code without guessing.",
    dayToDay: [
      "Interview stakeholders, finance teams, and operations to uncover edge-case rules before sprint coding starts.",
      "Write Business Requirement Documents (BRDs), process flowcharts, and state transition tables.",
      "Clarify tax, refund, discount, and compliance calculations so engineering never builds the wrong rule.",
    ],
    businessImpact:
      "Prevents costly rework: fixing a misunderstood business rule in a BRD costs 15 minutes; fixing it after database release takes weeks.",
    whatBreaksIfSkipped:
      "Developers hardcode wrong assumptions—for example allowing negative cart totals, invalid refunds, or broken GST invoices.",
    mustLearnSkills: [
      "Requirement Elicitation & Stakeholder Interviews",
      "SQL Data Verification & KPI Analysis",
      "Process Mapping (BPMN / Swimlane Flows)",
      "Edge-Case & Validation Rule Writing",
    ],
    toolsUsed: ["Sprint Board & Spec Notes", "SQL Lab", "Architecture Flowcharts"],
    interviewFocus: [
      "Walk through how you broke a vague client request into concrete requirements & edge cases.",
      "Write a SQL query to validate why weekly conversion dropped after a checkout change.",
      "How do you resolve conflicting priorities between Sales and Engineering?",
    ],
    learnHref: "/learn?track=pm&phase=1",
    toolHref: "/tools?tool=jira",
    careerPaths: "Business Analyst -> Product Analyst -> Senior Product Manager",
  },
  po: {
    roleId: "po",
    stageGroup: "1. Product & Planning",
    headline: "Decides what gets built next and defines exact Given/When/Then acceptance criteria.",
    dayToDay: [
      "Groom and prioritize the product backlog based on customer pain, revenue impact, and engineering capacity.",
      "Author user stories with unambiguous Given/When/Then acceptance criteria including failure scenarios.",
      "Accept or reject completed sprint demos strictly against acceptance criteria.",
    ],
    businessImpact:
      "Maximizes ROI per engineering sprint so the team ships features users actually adopt instead of low-value busywork.",
    whatBreaksIfSkipped:
      "Squad builds fragmented half-features with no success metric or clear error handling, causing delays and missed releases.",
    mustLearnSkills: [
      "Backlog Prioritization (RICE / MoSCoW)",
      "Writing Testable Acceptance Criteria (BDD)",
      "Funnel Telemetry & Experimentation Metrics",
      "Cross-Functional Trade-Off Communication",
    ],
    toolsUsed: ["Sprint Board Backlog", "Funnel Analytics", "UI Spec Reviews"],
    interviewFocus: [
      "What metric defines success for a checkout coupon feature, and what guardrail metrics watch for abuse?",
      "Design a prioritization decision when capacity only fits 2 out of 5 urgent requests.",
      "Write Given/When/Then acceptance criteria for idempotent payment retries.",
    ],
    learnHref: "/learn?track=pm&phase=1",
    toolHref: "/tools?tool=jira",
    careerPaths: "Associate PM / PO -> Product Manager -> Group PM",
  },
  ui_ux: {
    roleId: "ui_ux",
    stageGroup: "2. Design & Architecture",
    headline: "Crafts intuitive user journeys across Mobile & Desktop—including loading, empty, and error states.",
    dayToDay: [
      "Design responsive component layouts (360px mobile, 768px tablet, 1440px desktop) with accessible contrast.",
      "Define interactive states: hover, focus rings, disabled-while-submitting buttons, empty screens, and toast errors.",
      "Collaborate closely with Frontend engineers using reusable design tokens and spacing scales.",
    ],
    businessImpact:
      "Directly lifts sign-up conversion, task completion speed, and user trust while cutting support tickets.",
    whatBreaksIfSkipped:
      "Users accidentally double-pay because buttons don't show loading states, forms clip on mobile phones, and keyboard navigation breaks.",
    mustLearnSkills: [
      "Responsive Grids, Spacing & Design Systems",
      "Accessibility (WCAG Contrast, Focus & Aria Labels)",
      "Interactive Prototypes & Micro-Copy",
      "Empty, Skeleton, Offline & Error State Design",
    ],
    toolsUsed: ["UI Spec Wireframes", "Design Tokens Inspector", "Browser Responsive Mode"],
    interviewFocus: [
      "Critique a slow mobile checkout screen and redesign it to prevent double submissions.",
      "How do you hand off design tokens and error states cleanly to Frontend engineers?",
      "Explain WCAG AA contrast and why keyboard focus order matters.",
    ],
    learnHref: "/learn?track=web&phase=1",
    toolHref: "/tools?tool=figma",
    careerPaths: "UI/UX Designer -> Product Designer -> Staff Design Lead",
  },
  designer: {
    roleId: "designer",
    stageGroup: "2. Design & Architecture",
    headline: "Defines API contracts, data ownership, and distributed system blueprints before a single line of backend code runs.",
    dayToDay: [
      "Author OpenAPI/JSON request-response schemas, HTTP status codes (200/400/409/429), and idempotency semantics.",
      "Evaluate throughput, read/write ratios, caching strategy (Redis TTL vs write-through), and queue boundaries.",
      "Review pull requests and cross-service contracts so Frontend & Backend integrate on day one without blocking.",
    ],
    businessImpact:
      "Prevents architectural bottlenecks that freeze teams or cause catastrophic P0 outages during traffic spikes.",
    whatBreaksIfSkipped:
      "Frontend expects `{ amountPaise }` while Backend returns `{ price }`, duplicate charges occur on retry, and hot tables lock under load.",
    mustLearnSkills: [
      "REST / OpenAPI Contract Design & Versioning",
      "High-Level & Low-Level System Design (HLD/LLD)",
      "Caching, Queues, Idempotency & CAP Trade-offs",
      "Database Sharding, Replication & Failure Modes",
    ],
    toolsUsed: ["OpenAPI Spec", "API Sandbox Collections", "Sequence & C4 Diagrams"],
    interviewFocus: [
      "Design a flash-sale checkout API that prevents overselling and duplicate charges under 5k RPS.",
      "When would you choose cursor pagination over OFFSET, and async queues over synchronous REST?",
      "Explain cache stampede and how singleflight/jittered TTL stops DB overload.",
    ],
    learnHref: "/learn?track=sysdesign&phase=1",
    toolHref: "/tools?tool=postman",
    careerPaths: "Solution Architect -> Staff Software Engineer -> Principal Architect",
  },
  scrum_master: {
    roleId: "scrum_master",
    stageGroup: "1. Product & Planning",
    headline: "Keeps sprint delivery flowing smoothly by clearing team blockers and protecting delivery quality.",
    dayToDay: [
      "Inspect sprint WIP limits, daily async standups, and upstream dependencies to spot blocked engineers early.",
      "Trigger fallback handoffs or rebalance work when PR reviews or test environments stall.",
      "Facilitate data-driven sprint retrospectives focused on cycle time, escaped bugs, and repeatability.",
    ],
    businessImpact:
      "Increases predictable sprint completion rate from ~45% to 90%+ without burning out developers.",
    whatBreaksIfSkipped:
      "Blocked tickets sit silently for days, merge conflicts pile up on Friday evening, and releases slip repeatedly.",
    mustLearnSkills: [
      "Scrum / Kanban Flow Metrics (Cycle Time, WIP)",
      "Dependency & Blocker Resolution",
      "Risk Management & Release Coordination",
      "Psychological Safety & Retro Facilitation",
    ],
    toolsUsed: ["Sprint Board", "Standup & Blocker Tracker", "PR Gate Metrics"],
    interviewFocus: [
      "QA is blocked on Day 4 of a 5-day sprint because Backend PRs aren't merged—how do you intervene?",
      "What is the difference between Velocity and Throughput, and how can teams game story points?",
      "Walk through a real retrospective action item that sustainably reduced escaped defects.",
    ],
    learnHref: "/learn?track=sdlc_adlc&phase=1",
    toolHref: "/tools?tool=jira",
    careerPaths: "Scrum Master -> Agile Delivery Lead -> Engineering Manager",
  },
  frontend: {
    roleId: "frontend",
    stageGroup: "3. Core Engineering",
    headline: "Turns specs and APIs into fast, accessible, bug-free UI with strict state and error handling.",
    dayToDay: [
      "Build modular React/Next.js/TypeScript components with form validation, optimistic/loading states, and zero layout shift.",
      "Integrate typed REST/GraphQL APIs safely handling 400 validation messages, 401 expiry, and network retries.",
      "Write unit/component tests, profile Core Web Vitals (LCP/INP/CLS), and review teammate PRs.",
    ],
    businessImpact:
      "Delivers the visible product customers touch; fast, accessible UI boosts conversion and reduces customer support load.",
    whatBreaksIfSkipped:
      "Stale closures overwrite newer data, unhandled promise rejections crash pages, and unescaped input creates XSS holes.",
    mustLearnSkills: [
      "Modern JavaScript/TypeScript & Async Control Flow",
      "React Hooks, State Architecture & Next.js App Router",
      "Web Performance (Bundle Splitting, CLS/INP) & A11y",
      "Client Security (XSS/CSRF), Testing & Git Workflows",
    ],
    toolsUsed: ["React / Next.js / TypeScript", "Browser DevTools", "PR Gate & Playwright"],
    interviewFocus: [
      "Explain React reconciliation, stale closure bugs in `useEffect`, and debounced search race conditions.",
      "How do you eliminate layout shifts and slash a bloated 300kB route bundle cleanly?",
      "Live-code a stateful UI flow with keyboard navigation, loading lock, and error recovery.",
    ],
    learnHref: "/learn?track=js_react&phase=1",
    toolHref: "/playground",
    careerPaths: "Frontend Developer -> Senior Frontend Engineer -> Frontend Architect",
  },
  backend: {
    roleId: "backend",
    stageGroup: "3. Core Engineering",
    headline: "Builds secure, concurrent APIs, transactional business logic, and reliable integrations.",
    dayToDay: [
      "Implement validation boundaries (Zod/Pydantic/Bean Validation), authentication, RBAC checks, and service layers.",
      "Write ACID transactions, idempotency keys, background workers, and structured logs with correlation IDs.",
      "Eliminate N+1 queries, race conditions (overselling / double spend), and write integration tests.",
    ],
    businessImpact:
      "Protects money, user data, and business invariants while keeping P95 API latency under SLA.",
    whatBreaksIfSkipped:
      "Concurrent requests oversell inventory, floating-point math loses rupees/cents, and unvalidated inputs crash servers.",
    mustLearnSkills: [
      "Java (Spring Boot) or Python (FastAPI) or Node/TS",
      "SQL Transactions, Locking & Concurrency Safety",
      "Auth (JWT/Sessions/RBAC), Rate Limiting & Idempotency",
      "Clean Layered Architecture, Testing & Observability",
    ],
    toolsUsed: ["Java/Python/Node IDE", "API Sandbox / OpenAPI", "PR Gate & SQL Lab"],
    interviewFocus: [
      "How do you prevent double-spending or overselling when 500 concurrent requests hit `/checkout`?",
      "Design an idempotent webhook processor and retry/DLQ mechanism at ₹0 extra infrastructure failure.",
      "Compare optimistic locking (`version`) vs pessimistic locking (`SELECT FOR UPDATE`).",
    ],
    learnHref: "/learn?track=backend&phase=1",
    toolHref: "/tools?tool=github",
    careerPaths: "Backend Engineer -> Senior SDE -> Staff Engineer / Systems Architect",
  },
  data_eng: {
    roleId: "data_eng",
    stageGroup: "3. Core Engineering",
    headline: "Models relational schemas, optimizes slow SQL queries 100x with indexes, and guards data integrity.",
    dayToDay: [
      "Design normalized PostgreSQL tables, foreign keys, check constraints, and backward-compatible migrations.",
      "Analyze `EXPLAIN (ANALYZE, BUFFERS)` plans to replace Sequential Scans with composite covering B-Tree indexes.",
      "Build reliable aggregations, window-function analytics, and incremental ETL pipelines without full-table scans.",
    ],
    businessImpact:
      "Keeps database CPU low under 10x user growth and ensures every financial & executive dashboard number is exact.",
    whatBreaksIfSkipped:
      "Missing composite indexes cause full-table scans that lock production at 3,000 concurrent students/users.",
    mustLearnSkills: [
      "Deep SQL (Joins, Window Functions, CTEs, Aggregations)",
      "B-Tree Indexing, Composite Column Order & Query Plans",
      "Schema Normalization vs Analytics Denormalization",
      "Zero-Downtime Migrations & Data Quality Checks",
    ],
    toolsUsed: ["PostgreSQL / SQL Sandbox", "EXPLAIN ANALYZE", "Python Data Pipelines"],
    interviewFocus: [
      "Walk through reading an `EXPLAIN ANALYZE` plan and picking exact composite index column order.",
      "Write SQL using `DENSE_RANK()` / `LAG()` to compute MoM revenue growth and top-N per category.",
      "How do you backfill 50M rows or drop a column in production with zero downtime?",
    ],
    learnHref: "/learn?track=sql&phase=1",
    toolHref: "/tools?tool=db",
    careerPaths: "Data / Database Engineer -> Senior Data Engineer -> Staff Data Architect",
  },
  security: {
    roleId: "security",
    stageGroup: "4. Security & Quality",
    headline: "Hunts vulnerabilities (IDOR, SQLi, XSS, leaked secrets) before attackers find them.",
    dayToDay: [
      "Audit every route for authentication, strict tenant/user scoping (preventing IDOR), and input sanitization.",
      "Verify HMAC webhook signatures, HttpOnly/SameSite cookie flags, CSP headers, and secret hygiene.",
      "Review dependencies, IAM least-privilege rules, and abuse throttling (rate limits on login/OTP).",
    ],
    businessImpact:
      "Protects the company from data breaches, compliance fines, and irreversible customer trust loss.",
    whatBreaksIfSkipped:
      "Changing `?userId=124` in an API call leaks another student's PII, or raw SQL concatenation exposes the whole database.",
    mustLearnSkills: [
      "OWASP Top 10 (IDOR/BOLA, SQLi, XSS, SSRF, CSRF)",
      "AuthN vs AuthZ (JWT Signing, Cookies, Session Revocation)",
      "Secure Coding Review & Dependency / Secret Scanning",
      "Rate Limiting, Input Validation & Security Headers (CSP)",
    ],
    toolsUsed: ["Code Security Audit", "API Sandbox Tamper Checks", "Bug Monitor & Auth Logs"],
    interviewFocus: [
      "Spot IDOR, SQL injection, and leaked secrets in a real pull request diff.",
      "Contrast XSS vs CSRF and explain which cookie flags & headers stop each.",
      "How do you verify webhook authenticity safely against replay and timing attacks?",
    ],
    learnHref: "/learn?track=cybersec&phase=1",
    toolHref: "/tools?tool=github",
    careerPaths: "AppSec Engineer -> Senior Security Engineer -> CISO / Security Architect",
  },
  manual_qa: {
    roleId: "manual_qa",
    stageGroup: "4. Security & Quality",
    headline: "Thinks like an adversarial real user—catching edge cases, UX cracks, and race conditions early.",
    dayToDay: [
      "Execute exploratory test charters: slow 3G throttling, rapid double-clicks, boundary values (0, -1, max), and mobile views.",
      "Verify every acceptance criterion on desktop and mobile before signing off a ticket.",
      "File crisp, reproducible bug tickets (expected vs actual, payload, screenshot, network status) directly to Dev.",
    ],
    businessImpact:
      "Prevents customer-facing bugs from escaping to production where fixing them costs 10x more and hurts brand trust.",
    whatBreaksIfSkipped:
      "Double-clicking Submit charges twice, empty states crash with `undefined`, and mobile drawers overflow off-screen.",
    mustLearnSkills: [
      "Boundary Value Analysis & Equivalence Partitioning",
      "Browser DevTools (Network Throttling, Console, Responsive)",
      "API Testing with API Sandbox / Status Code Verification",
      "Crisp Reproducible Bug Reporting & Risk Triage",
    ],
    toolsUsed: ["Browser DevTools", "API Sandbox Checks", "Sprint Board Defect Flow"],
    interviewFocus: [
      "Give 10 edge-case test scenarios for a promo-code & UPI checkout page beyond happy path.",
      "How do you report a flaky race condition bug so Backend engineers can reproduce it in 5 minutes?",
      "Difference between Severity and Priority with real examples.",
    ],
    learnHref: "/learn?track=qa_security&phase=1",
    toolHref: "/tools?tool=jira",
    careerPaths: "QA Engineer -> Senior QA Analyst -> QA Manager / SDET",
  },
  auto_qa: {
    roleId: "auto_qa",
    stageGroup: "4. Security & Quality",
    headline: "Turns critical user journeys into fast, zero-flake automated tests running on every CI commit.",
    dayToDay: [
      "Build Playwright end-to-end and Vitest API/unit suites asserting visible accessibility states and real network calls.",
      "Design deterministic test data factories cleanly so parallel CI jobs never collide.",
      "Eliminate flaky `sleep()` waits by waiting cleanly for DOM roles and HTTP responses.",
    ],
    businessImpact:
      "Lets teams deploy 10x a day confidently because CI catches regressions in 90 seconds before merge.",
    whatBreaksIfSkipped:
      "Every release requires hours of stressful manual regression, or silent regressions slip straight into production.",
    mustLearnSkills: [
      "Playwright / Cypress E2E & Accessibility Locators",
      "Vitest / JUnit / Pytest API & Contract Testing",
      "Flakiness Elimination, Mocking vs Real DB Tests",
      "CI/CD Test Sharding & Trace Artifact Debugging",
    ],
    toolsUsed: ["Playwright E2E", "Vitest / Pytest", "CI Gate Pipeline"],
    interviewFocus: [
      "Why are `getByRole` / `getByLabel` locators vastly more reliable than XPath/CSS selectors?",
      "A test passes locally 100% but fails 20% in CI—list your systematic debugging checklist.",
      "How do you structure the Testing Pyramid (Unit vs Integration vs E2E) for fast CI?",
    ],
    learnHref: "/learn?track=qa_security&phase=1",
    toolHref: "/tools?tool=github",
    careerPaths: "QA Automation / SDET -> Senior SDET -> Quality Engineering Lead",
  },
  test_lead: {
    roleId: "test_lead",
    stageGroup: "4. Security & Quality",
    headline: "Owns the sprint release quality bar—gating Go / No-Go decisions using real defect and coverage metrics.",
    dayToDay: [
      "Define the sprint test strategy balancing manual exploratory focus and automated regression gates.",
      "Verify zero open P0/P1 bugs, clean security checks, and passing CI builds before approving production cutover.",
      "Track defect escape rates and root-cause gaps with Product and Engineering after every release.",
    ],
    businessImpact:
      "Balances release speed with zero P0 downtime, giving leadership reliable Go / No-Go confidence.",
    whatBreaksIfSkipped:
      "Known critical bugs silently ride along into production launches because nobody owned the final release gate.",
    mustLearnSkills: [
      "Risk-Based Test Strategy & Coverage Planning",
      "Release Gate Governance & Defect Triage",
      "Quality Metrics (Escaped Defects, Flake Rate, MTTR)",
      "Cross-Team Stakeholder Sign-Off Communication",
    ],
    toolsUsed: ["QA Sign-Off Board", "CI Gate Reports", "Sprint Defect Dashboards"],
    interviewFocus: [
      "Two hours before release you find a P1 bug affecting 5% of users—walk through your Go/No-Go framework.",
      "How do you reduce manual regression time without increasing production escaped defects?",
      "Explain Requirement Traceability Matrix in agile rapid-delivery squads.",
    ],
    learnHref: "/learn?track=qa_security&phase=1",
    toolHref: "/tools?tool=sentry",
    careerPaths: "Test Lead -> QA Architect -> Director of Quality Engineering",
  },
  devops: {
    roleId: "devops",
    stageGroup: "5. Cloud & Operations",
    headline: "Automates builds, Docker containers, CI/CD pipelines, secrets, and zero-downtime deployments.",
    dayToDay: [
      "Maintain fast, deterministic CI pipelines (typecheck, lint, unit tests, production build, security scan).",
      "Containerize services cleanly (multi-stage Dockerfiles, non-root users, healthchecks, graceful SIGTERM shutdown).",
      "Automate staged rollouts, environment secrets, and 1-click rollback procedures.",
    ],
    businessImpact:
      "Cuts deployment time from fragile manual hours to safe 2-minute automated pipelines.",
    whatBreaksIfSkipped:
      "Bad environment variables crash prod on startup, in-flight requests drop during restarts, and deploys break unpredictably.",
    mustLearnSkills: [
      "Linux Internals, Networking (DNS/TLS/Nginx) & Bash",
      "Docker Multi-Stage Builds & Kubernetes Readiness",
      "CI/CD Pipelines & Env Secrets",
      "Zero-Downtime Rollouts (Blue/Green, Canary) & IaC",
    ],
    toolsUsed: ["CI Gate Pipeline", "Docker & Linux CLI", "Nginx / Container Host"],
    interviewFocus: [
      "Walk step-by-step through what happens when a container receives `SIGTERM` during rolling deploy.",
      "Design a zero-downtime deployment pipeline with automated healthcheck rollback.",
      "How do you shrink a 1.2GB Docker image down to 90MB and harden it?",
    ],
    learnHref: "/learn?track=devops&phase=1",
    toolHref: "/tools?tool=github",
    careerPaths: "DevOps Engineer -> Cloud Infrastructure Engineer -> Platform Architect",
  },
  prod_ops: {
    roleId: "prod_ops",
    stageGroup: "5. Cloud & Operations",
    headline: "Guards live production reliability—watching telemetry, SLIs/SLOs, and fixing real incidents fast.",
    dayToDay: [
      "Monitor structured logs, P95 latency, 5xx error budgets, and PostgreSQL connection pool saturation post-deploy.",
      "Respond to alerts, run calm triage (check recent deploy -> metrics -> logs -> mitigate/rollback), and restore SLAs.",
      "Author blameless postmortems converting every incident into an automated guard or alert improvement.",
    ],
    businessImpact:
      "Keeps uptime at 99.9%+ during peak load and minimizes revenue lost per minute during incidents.",
    whatBreaksIfSkipped:
      "Silent memory leaks or connection-pool exhaustion linger unnoticed until total outage hits thousands of users.",
    mustLearnSkills: [
      "Observability (Logs, Metrics/Prometheus, Tracing)",
      "SLIs, SLOs, Error Budgets & Latency Percentiles (P95/P99)",
      "Linux / DB / Network Troubleshooting Under Pressure",
      "Incident Response & Blameless Postmortems",
    ],
    toolsUsed: ["Bug Monitor Telemetry", "Healthcheck & Log Stream", "Runbook & Rollback Console"],
    interviewFocus: [
      "5xx errors suddenly spike to 12% right after Friday deploy—walk through your exact first 5 minutes.",
      "Why are averages misleading compared to P95/P99 latency and error budgets?",
      "Design a blameless postmortem action plan after a connection-pool exhaustion outage.",
    ],
    learnHref: "/learn?track=devops&phase=8",
    toolHref: "/tools?tool=sentry",
    careerPaths: "Production Support / SRE -> Senior SRE -> Principal Reliability Engineer",
  },
};
