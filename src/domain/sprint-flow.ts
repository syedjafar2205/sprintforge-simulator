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

export interface ProductPlainGuide {
  id: string;
  name: string;
  domain: string;
  simpleSummary: string;
  whoUsesIt: string;
  howItWorks: [string, string, string];
  basicToAdvancedPath: string;
}

export const PRODUCT_CATALOG_GUIDES: ProductPlainGuide[] = [
  {
    id: "shopfast",
    name: "ShopFast Commerce",
    domain: "Online Shopping & Discounts",
    simpleSummary: "An e-commerce store where shoppers filter products, apply promo codes safely, and pay without overselling sold-out stock.",
    whoUsesIt: "Everyday buyers on phones/laptops, store catalog managers, and payment confirmation webhooks.",
    howItWorks: [
      "Browse & filter products safely (checking quantity > 0 and stock left)",
      "Calculate cart discounts and GST using whole integer paise so prices never round wrong",
      "Lock stock safely on checkout so 500 concurrent shoppers cannot double-buy the last item",
    ],
    basicToAdvancedPath: "Basics: category filters & clean errors -> Growth: coupon rules & payment webhooks -> Scale: preventing overselling under heavy traffic -> Pro: zero-downtime catalog upgrades.",
  },
  {
    id: "fintrack",
    name: "FinTrack UPI Wallet",
    domain: "Digital Wallet & Payments",
    simpleSummary: "A digital money app where every rupee added or transferred is tracked safely in a strict debit-and-credit ledger.",
    whoUsesIt: "Wallet users sending money to friends, merchants, and finance reconciliation jobs.",
    howItWorks: [
      "Protect login & PINs with wrong-guess lockouts and safe encrypted storage",
      "Move money in an all-or-nothing transaction so balance never goes negative",
      "Use unique request IDs (idempotency) so retrying on slow internet never sends money twice",
    ],
    basicToAdvancedPath: "Basics: safe wallet balance rules -> Growth: daily limits & PIN brute-force locks -> Scale: preventing double payouts on retries -> Pro: disaster failover drills.",
  },
  {
    id: "ragbot",
    name: "SupportAI RAG Copilot",
    domain: "Smart Helpdesk & Document Search",
    simpleSummary: "A customer support AI assistant that searches real company help docs first and only answers with verified source links.",
    whoUsesIt: "Customers asking support questions and support agents reviewing cited answers.",
    howItWorks: [
      "Break long help guides into small searchable text chunks",
      "Combine exact keyword match + meaning search to pull the right policy page",
      "Block made-up answers when no doc matches—telling users honestly when to escalate to a human",
    ],
    basicToAdvancedPath: "Basics: document splitting & citation cards -> Growth: hybrid search & hallucination guardrails -> Scale: live streaming & feedback loops -> Pro: prompt-injection defense.",
  },
  {
    id: "medibook",
    name: "MediBook Clinic",
    domain: "Hospital Appointments & Records",
    simpleSummary: "A doctor booking platform that prevents two patients from booking the same time slot and protects private medical notes.",
    whoUsesIt: "Patients booking visits, doctors viewing daily schedules, and clinic receptionists.",
    howItWorks: [
      "Show open doctor time slots cleanly across mobile and desktop screens",
      "Prevent double-booking the exact same slot using database uniqueness & transactions",
      "Check user identity on every route so patients only ever see their own medical records",
    ],
    basicToAdvancedPath: "Basics: clean slot picker & forms -> Growth: double-booking protection & privacy scoping -> Scale: fast schedule search -> Pro: strict audit logging.",
  },
  {
    id: "mlfraud",
    name: "ShieldML Fraud Detector",
    domain: "Smart Risk Scoring & Fraud Alerts",
    simpleSummary: "A safety engine that checks every payment in milliseconds to flag stolen cards or suspicious bursts before money leaves.",
    whoUsesIt: "Payment checkout servers and risk analysts reviewing flagged alerts.",
    howItWorks: [
      "Track fast user activity signals (like 5 failed tries or sudden location jumps)",
      "Score transaction risk clearly with understandable reasons—not just a mystery number",
      "Block bad payments quickly while never freezing legitimate shoppers cleanly",
    ],
    basicToAdvancedPath: "Basics: rule thresholds & alerts -> Growth: real-time risk features & clean scores -> Scale: sub-20ms scoring under burst traffic -> Pro: drift detection & instant rule updates.",
  },
  {
    id: "edustream",
    name: "EduStream LMS",
    domain: "Online Courses, Quizzes & Certificates",
    simpleSummary: "A learning platform where students watch bite-sized lessons, pass coding/quiz checks, and earn shareable certificates.",
    whoUsesIt: "Students taking lessons, instructors publishing modules, and employers checking certificates.",
    howItWorks: [
      "Track exact lesson progress cleanly across phone and laptop logins",
      "Grade quizzes and coding tasks safely on the server so scores cannot be faked",
      "Generate shareable proof certificates backed by real verified scores",
    ],
    basicToAdvancedPath: "Basics: lesson tracking & video/text layout -> Growth: server-checked quizzes & progress resume -> Scale: cached leaderboards -> Pro: anti-cheat & high-volume exam load.",
  },
  {
    id: "llmhire",
    name: "TalentLLM Resume Matcher",
    domain: "Smart Hiring & Job Matching",
    simpleSummary: "A fair hiring assistant that reads verified project proof and explains clearly why a candidate fits a job description.",
    whoUsesIt: "Graduating students checking job readiness and recruiters shortlisting engineers.",
    howItWorks: [
      "Extract required skills cleanly from job descriptions without hidden buzzwords",
      "Match candidates strictly against verified skills and finished projects with clear match reasons",
      "Keep personal/sensitive candidate data private while ranking top shortlist fits fast",
    ],
    basicToAdvancedPath: "Basics: keyword skill matching -> Growth: transparent fit breakdown cards -> Scale: fast shortlist filtering across 1,000+ resumes -> Pro: fairness & PII privacy checks.",
  },
  {
    id: "fleetops",
    name: "FleetOps Delivery",
    domain: "Live Delivery & Driver Tracking",
    simpleSummary: "A logistics dispatcher tracking delivery vans on live routes, updating customers accurately, and assigning nearest drivers.",
    whoUsesIt: "Delivery drivers sending GPS updates, dispatchers, and customers tracking orders.",
    howItWorks: [
      "Store live driver coordinates & delivery status transitions cleanly (Picked Up -> On Way -> Delivered)",
      "Match nearby available drivers safely without assigning two parcels to one overloaded van",
      "Alert customers cleanly when traffic delays change estimated arrival times",
    ],
    basicToAdvancedPath: "Basics: status updates & clean tracking cards -> Growth: valid route assignment checks -> Scale: fast nearby-driver lookup -> Pro: offline GPS retry & surge resilience.",
  },
  {
    id: "docvault",
    name: "DocVault Health AI",
    domain: "Secure Document Upload & Summary",
    simpleSummary: "An encrypted vault where users upload lab reports, get clear easy summaries, and control who can view files.",
    whoUsesIt: "Patients storing reports securely and clinicians reviewing authorized summaries.",
    howItWorks: [
      "Validate uploaded file types & sizes strictly before saving so dangerous files are blocked",
      "Encrypt private documents cleanly and generate clear human-readable takeaways",
      "Enforce strict owner-only download links with automatic expiry",
    ],
    basicToAdvancedPath: "Basics: safe file uploads & size limits -> Growth: encrypted storage & clear summaries -> Scale: background virus/text processing -> Pro: compliance audit & key rotation.",
  },
  {
    id: "eventpass",
    name: "EventPass Ticketing",
    domain: "High-Traffic Concert & Event Seats",
    simpleSummary: "A ticket booking system that handles huge opening-minute crowds, locks picked seats for 10 minutes, and issues QR passes.",
    whoUsesIt: "Event attendees picking seats, QR gate scanners, and event organizers.",
    howItWorks: [
      "Hold chosen seats temporarily while the buyer finishes payment—never double-selling a seat",
      "Stay responsive even when 5,000 fans open the booking page at the exact same second",
      "Verify each QR ticket once cleanly at the entry gate (even offline/slow network)",
    ],
    basicToAdvancedPath: "Basics: seat list & valid ticket rules -> Growth: 10-minute seat locks & unique QR pass -> Scale: queue/cache under massive rush -> Pro: gate offline fallback & anti-scalper rate guard.",
  },
];

export const SPRINT_FLOW_STAGES: SprintFlowStageMeta[] = [
  {
    stageNumber: 1,
    title: "Stage 1 · Plan & Clear Rules",
    shortLabel: "1. Plan",
    tagline: "Understand what users really need and turn it into clear, step-by-step tickets.",
  },
  {
    stageNumber: 2,
    title: "Stage 2 · Screen Design, API & Data",
    shortLabel: "2. Design",
    tagline: "Sketch screens, agree on API rules, and set up clean database tables before writing code.",
  },
  {
    stageNumber: 3,
    title: "Stage 3 · Build & Safety Checks",
    shortLabel: "3. Build",
    tagline: "Write clean frontend screens, safe backend logic, and security protections.",
  },
  {
    stageNumber: 4,
    title: "Stage 4 · Test & Approve Quality",
    shortLabel: "4. Test",
    tagline: "Try breaking features on purpose, run automated checks, and sign off for launch.",
  },
  {
    stageNumber: 5,
    title: "Stage 5 · Launch & Live Monitoring",
    shortLabel: "5. Launch",
    tagline: "Deploy safely to live users, watch health checks, and fix any issue fast.",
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
    toolLabel: "Sprint Board & Rules",
    toolHref: "/tools?tool=jira",
    receivesFrom: "Everyday business goal and user problems from the product stakeholders",
    artifactBuilder: (p, d, s) =>
      `Clear business rule sheet (BRD) for ${p} (${d} · Sprint ${s}): exact pricing rules, user limits, and what happens when someone enters bad data.`,
    handsOffTo: "Product Owner (Step 2) to turn rules into prioritized work tickets",
    riskIfSkipped: "Developers have to guess how money, discounts, or rules work—causing costly mistakes later.",
    diagramNodes: ["User Need", "Clear Rules Sheet", "Ready Ideas"],
    exampleBuilder: (p, s) => ({
      label: `Plain Business Rule Example (${p} Sprint ${s})`,
      snippet: `Rule 1: Save prices cleanly in whole paise (₹499 = 49900) so math never loses a rupee.\nRule 2: Block orders if quantity <= 0 or sold out, showing a friendly error message.`,
    }),
  },
  {
    roleId: "po",
    stageNumber: 1,
    toolLabel: "Sprint Board",
    toolHref: "/tools?tool=jira",
    receivesFrom: "Business Analyst (Step 1): signed-off business rules & scope boundaries",
    artifactBuilder: (p, _d, s) =>
      `Ranked work tickets for ${p} Sprint ${s} with clear "Done When..." checkmarks (covering both normal users and error cases).`,
    handsOffTo: "Scrum Master (Step 3) & Design/Engineering squad to build on time",
    riskIfSkipped: "The team builds half-finished features with no clear finish line, failing review.",
    diagramNodes: ["Business Rules", "Pass Checklist", "Ranked Tickets"],
    exampleBuilder: (p, s) => ({
      label: `Clear Ticket Checklist (${p} Sprint ${s})`,
      snippet: `When a buyer tries qty = 0:\n- Server says NO cleanly (HTTP 400 error message)\n- Button stays disabled while saving so they can't click twice`,
    }),
  },
  {
    roleId: "scrum_master",
    stageNumber: 1,
    toolLabel: "Team Flow & Standups",
    toolHref: "/tools?tool=jira",
    receivesFrom: "Product Owner (Step 2): ranked Sprint tickets & due dates",
    artifactBuilder: (p, _d, s) =>
      `2-week Sprint ${s} plan for ${p} showing who works on what each day, daily quick check-ins, and unblocking anyone stuck.`,
    handsOffTo: "Design & Engineering (Steps 4–9) so every teammate stays unblocked",
    riskIfSkipped: "Teammates sit waiting quietly on each other for days and the launch slips past deadline.",
    diagramNodes: ["Team Tickets", "Daily Check-Ins", "Smooth Progress"],
    exampleBuilder: (p, s) => ({
      label: `Sprint ${s} Team Schedule (${p})`,
      snippet: `Days 1–2: Lock Screen Layouts + Database Tables -> Days 3–6: Build Backend + Frontend -> Days 7–10: Test & Launch.`,
    }),
  },
  {
    roleId: "ui_ux",
    stageNumber: 2,
    toolLabel: "UI Spec",
    toolHref: "/tools?tool=figma",
    receivesFrom: "Product Owner (Step 2): ticket checklist & user journey",
    artifactBuilder: (p, _d, s) =>
      `Clean Phone (360px), Tablet, and Laptop screen layouts for ${p} Sprint ${s}—showing Loading, Empty, and Error screens clearly.`,
    handsOffTo: "Solution Designer (Step 5) & Frontend Developer (Step 8)",
    riskIfSkipped: "Pages cut off awkwardly on mobile phones and users don't know if a button actually worked.",
    diagramNodes: ["User Flow", "Phone + Laptop UI", "Loading & Errors"],
    exampleBuilder: (p) => ({
      label: `Screen Design Handoff (${p})`,
      snippet: `Phone Width: 360px (0 horizontal scroll)\nRequired Screens: Normal view, Loading shimmer, Empty "Nothing here yet" helper, Red Error message.`,
    }),
  },
  {
    roleId: "designer",
    stageNumber: 2,
    toolLabel: "API Plan & Data Flow",
    toolHref: "/tools?tool=postman",
    receivesFrom: "UI/UX (Step 4) + Product Owner (Step 2): screen needs & business rules",
    artifactBuilder: (p, _d, s) =>
      `Shared API blueprint for ${p} Sprint ${s}: exact URLs, input/output JSON names, and clean response codes (200 OK vs 400 Bad Input).`,
    handsOffTo: "Data Engineer (Step 6), Backend (Step 7) & Frontend (Step 8)",
    riskIfSkipped: "Frontend sends `{ price }` while Backend expects `{ amountPaise }`, breaking the connection completely.",
    diagramNodes: ["Screen Needs", "Agreed JSON Shape", "API Blueprint"],
    exampleBuilder: (_p, s) => ({
      label: `Agreed API Format (Sprint ${s})`,
      snippet: `POST /api/v1/checkout (with unique Idempotency-Key so retries never double-charge)\nSuccess 201: { orderId, totalPaise } | Bad Input 400: { error: "Invalid quantity" }`,
    }),
  },
  {
    roleId: "data_eng",
    stageNumber: 2,
    toolLabel: "Database Studio",
    toolHref: "/tools?tool=db",
    receivesFrom: "Solution Designer (Step 5): what data we need to save & look up fast",
    artifactBuilder: (p, _d, s) =>
      `Organized PostgreSQL database tables, safe rules preventing invalid numbers, and fast lookup indexes for ${p} Sprint ${s}.`,
    handsOffTo: "Backend Developer (Step 7) & Automation QA (Step 11)",
    riskIfSkipped: "Searches take seconds instead of 2 milliseconds, freezing the entire website under user rush.",
    diagramNodes: ["Clean Tables", "Safe Rules + Indexes", "Fast Searches"],
    exampleBuilder: () => ({
      label: "Database Table + Speed Index",
      snippet: `CREATE TABLE orders (id TEXT PRIMARY KEY, user_id TEXT NOT NULL, total_paise INT CHECK (total_paise > 0));\nCREATE INDEX idx_orders_user ON orders(user_id); -- makes lookup instant`,
    }),
  },
  {
    roleId: "backend",
    stageNumber: 3,
    toolLabel: "API Sandbox & PR Gate",
    toolHref: "/tools?tool=github",
    receivesFrom: "Data Engineer (Step 6) + Solution Designer (Step 5): tables & API blueprint",
    artifactBuilder: (p, _d, s) =>
      `Working server API code for ${p} Sprint ${s} that checks bad user inputs, updates stock safely without race bugs, and passes unit tests.`,
    handsOffTo: "Frontend Developer (Step 8) & Security/QA (Steps 9–10)",
    riskIfSkipped: "Bad numbers, missing fields, or two users buying at the same instant corrupt stored data.",
    diagramNodes: ["Check Input (400)", "Safe DB Update", "Clean JSON Reply"],
    exampleBuilder: () => ({
      label: "Safe Server Validation Pattern",
      snippet: `if (!Number.isInteger(qty) || qty <= 0) return Response.json({ error: "Enter quantity >= 1" }, { status: 400 });\nconst updated = await pool.query("UPDATE products SET stock = stock - $1 WHERE id = $2 AND stock >= $1", [qty, id]);\nif (updated.rowCount === 0) return Response.json({ error: "Out of stock" }, { status: 409 });`,
    }),
  },
  {
    roleId: "frontend",
    stageNumber: 3,
    toolLabel: "UI Spec & PR Gate",
    toolHref: "/tools?tool=github",
    receivesFrom: "UI/UX (Step 4) + Backend (Step 7): design screens & live server APIs",
    artifactBuilder: (p, _d, s) =>
      `Interactive web pages for ${p} Sprint ${s} that lock buttons while saving, display friendly error messages, and fit every screen size cleanly.`,
    handsOffTo: "Security Engineer (Step 9) & Manual Tester (Step 10)",
    riskIfSkipped: "Users see blank white pages on errors or accidentally charge themselves twice by clicking fast.",
    diagramNodes: ["Screen Layout", "Lock While Saving", "Friendly UI State"],
    exampleBuilder: () => ({
      label: "Safe Submit Button in React",
      snippet: `<button type="button" disabled={busy || qty < 1} onClick={handlePay}>\n  {busy ? "Processing..." : "Pay Now"}\n</button>`,
    }),
  },
  {
    roleId: "security",
    stageNumber: 3,
    toolLabel: "Security & Code Review",
    toolHref: "/tools?tool=github",
    receivesFrom: "Backend & Frontend (Steps 7–8): finished code Pull Requests",
    artifactBuilder: (p, _d, s) =>
      `Safety check for ${p} Sprint ${s}: confirms login cookies are checked, nobody can view someone else's data by changing URLs, and scripts are blocked.`,
    handsOffTo: "Manual Tester (Step 10) & Test Lead (Step 12)",
    riskIfSkipped: "A single missed permission check lets strangers open private user/college accounts.",
    diagramNodes: ["Verify Login (401)", "Check Ownership (403)", "Security Cleared"],
    exampleBuilder: () => ({
      label: "Ownership Safety Check (Blocking Strangers)",
      snippet: `const session = readVerifiedSessionFromRequest(req);\nif (!session) return Response.json({ error: "Please log in" }, { status: 401 });\nif (!canAccessTenant(session, targetGroupId)) return Response.json({ error: "Not your team" }, { status: 403 });`,
    }),
  },
  {
    roleId: "manual_qa",
    stageNumber: 4,
    toolLabel: "API Sandbox & Bug Board",
    toolHref: "/tools?tool=postman",
    receivesFrom: "Frontend, Backend & Security (Steps 7–9): working staging build",
    artifactBuilder: (p, _d, s) =>
      `Real-user stress testing for ${p} Sprint ${s}: slow Wi-Fi checks, entering 0 or negative numbers, rapid clicking, and checking mobile phone fit.`,
    handsOffTo: "Automation QA (Step 11) — or sends bug tickets back to Dev to fix",
    riskIfSkipped: "Real students hit broken buttons on their phones on launch day.",
    diagramNodes: ["Try Edge Cases", "Mobile + Slow 3G", "Pass or Bug Ticket"],
    exampleBuilder: () => ({
      label: "Simple QA Bug / Pass Check",
      snippet: `Test: Enter qty = -1 on phone width (360px).\nExpected: Friendly error shown & Pay disabled.\nResult: Passed cleanly (0 overlap, 0 crashes).`,
    }),
  },
  {
    roleId: "auto_qa",
    stageNumber: 4,
    toolLabel: "Automated Tests & CI",
    toolHref: "/tools?tool=github",
    receivesFrom: "Manual Tester (Step 10): bug scenarios & critical user journeys",
    artifactBuilder: (p, _d, s) =>
      `Automated robot checks (Playwright & API tests) for ${p} Sprint ${s} that run automatically on every future code update.`,
    handsOffTo: "Test Lead (Step 12) & DevOps (Step 13)",
    riskIfSkipped: "Old bugs fixed last month accidentally come back silently when someone edits another file.",
    diagramNodes: ["User Flow Steps", "Automated Checks", "All Green CI"],
    exampleBuilder: () => ({
      label: "Automated Safety Test Example",
      snippet: `test("blocks zero quantity safely", async ({ request }) => {\n  const res = await request.post("/api/checkout", { data: { qty: 0 } });\n  expect(res.status()).toBe(400);\n});`,
    }),
  },
  {
    roleId: "test_lead",
    stageNumber: 4,
    toolLabel: "Release Gate & Errors",
    toolHref: "/tools?tool=sentry",
    receivesFrom: "Manual Tester (Step 10) + Automation QA (Step 11): test results & open bugs",
    artifactBuilder: (p, _d, s) =>
      `Final Quality Sign-Off for ${p} Sprint ${s} proving zero serious bugs remain open and all automated checks passed.`,
    handsOffTo: "DevOps Engineer (Step 13) to safely release to live users",
    riskIfSkipped: "Half-tested code with known broken features ships straight to live users.",
    diagramNodes: ["Review Test Logs", "0 Critical Bugs", "Launch Approved"],
    exampleBuilder: (p, s) => ({
      label: `Launch Sign-Off (${p} Sprint ${s})`,
      snippet: `Launch Check: Unit Tests PASS | Mobile & Desktop E2E PASS | Serious Bugs: 0 -> READY TO LAUNCH.`,
    }),
  },
  {
    roleId: "devops",
    stageNumber: 5,
    toolLabel: "Deploy & CI Pipeline",
    toolHref: "/tools?tool=github",
    receivesFrom: "Test Lead (Step 12): approved code ready to launch",
    artifactBuilder: (p, _d, s) =>
      `Automated build, secret-key check, zero-downtime deployment, and quick rollback setup for ${p} Sprint ${s}.`,
    handsOffTo: "Production Support / SRE (Step 14)",
    riskIfSkipped: "Missing passwords/keys or broken builds knock the entire live website offline.",
    diagramNodes: ["Approved Code", "Run Build & Checks", "Live Safely"],
    exampleBuilder: () => ({
      label: "Safe Automated Launch Steps",
      snippet: `1. Typecheck -> 2. Run all unit tests -> 3. Build app -> 4. Check /api/health == 200 OK`,
    }),
  },
  {
    roleId: "prod_ops",
    stageNumber: 5,
    toolLabel: "Live Health & Error Monitor",
    toolHref: "/tools?tool=sentry",
    receivesFrom: "DevOps (Step 13): live running website & health URL",
    artifactBuilder: (p, _d, s) =>
      `24/7 health monitoring, live bug traces (Bug Monitor), and step-by-step recovery guide for ${p} Sprint ${s}.`,
    handsOffTo: "Product Owner & Business Analyst (Step 1) with real user insights for the next Sprint!",
    riskIfSkipped: "Server crashes sit unnoticed for hours until angry users flood support.",
    diagramNodes: ["Health Check 200", "Watch Live Errors", "Fix & Improve"],
    exampleBuilder: () => ({
      label: "Live Support Check Steps",
      snippet: `Step 1: Verify /api/health says 200 OK.\nStep 2: Watch Bug Monitor — if crashes jump, roll back cleanly and trace the exact line.`,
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
