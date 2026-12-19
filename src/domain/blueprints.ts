import type {
  RoleId,
  SprintBlueprint,
  Story,
  StoryBlueprint,
  Subtask,
} from "./types";

export interface ProjectTrack {
  id: string;
  name: string;
  domain: string;
  repoSlug: string;
}

export const PROJECT_TRACKS: ProjectTrack[] = [
  { id: "shopfast", name: "ShopFast Commerce", domain: "E-Commerce & Coupons", repoSlug: "shopfast" },
  { id: "fintrack", name: "FinTrack UPI Wallet", domain: "FinTech & Payments", repoSlug: "fintrack" },
  { id: "ragbot", name: "SupportAI RAG Copilot", domain: "LLM & Vector Search (AI)", repoSlug: "ragbot" },
  { id: "medibook", name: "MediBook Clinic", domain: "Healthcare Scheduling", repoSlug: "medibook" },
  { id: "mlfraud", name: "ShieldML Fraud Detector", domain: "Machine Learning & Risk (ML)", repoSlug: "mlfraud" },
  { id: "edustream", name: "EduStream LMS", domain: "EdTech & Video", repoSlug: "edustream" },
  { id: "llmhire", name: "TalentLLM Resume Matcher", domain: "LLM Agents & Embeddings (AI)", repoSlug: "llmhire" },
  { id: "fleetops", name: "FleetOps Delivery", domain: "Logistics & Tracking", repoSlug: "fleetops" },
  { id: "docvault", name: "DocVault Health AI", domain: "OCR, LLM Summary & Security", repoSlug: "docvault" },
  { id: "eventpass", name: "EventPass Ticketing", domain: "High-Concurrency Events", repoSlug: "eventpass" },
];

export interface PhaseTheme {
  phaseNumber: number;
  title: string;
  focus: string;
  modules: string[];
}

export const PHASE_THEMES: PhaseTheme[] = [
  {
    phaseNumber: 1,
    title: "Core Storefront & Catalog",
    focus: "Product listings, search filters, responsive layout, REST basics",
    modules: [
      "Catalog Grid",
      "Category Filters",
      "Product Detail View",
      "Pagination",
      "Wishlist",
      "Stock Badge",
      "Price Formatter",
      "Image Fallback",
      "SEO Meta",
      "Catalog Caching",
    ],
  },
  {
    phaseNumber: 2,
    title: "Auth, Profiles & RBAC",
    focus: "JWT/session auth, OTP verification, role guards, account settings",
    modules: [
      "Email Signup",
      "OTP Login",
      "Password Reset",
      "Profile Editor",
      "Address Book",
      "Session Timeout",
      "RBAC Middleware",
      "Audit Trail",
      "Token Refresh",
      "Account Deletion",
    ],
  },
  {
    phaseNumber: 3,
    title: "Cart, Coupons & Checkout",
    focus: "Cart state sync, race conditions, coupon validation, order creation",
    modules: [
      "Cart Persistence",
      "Coupon Engine",
      "Tax Calculator",
      "Shipping Estimator",
      "Stock Reservation",
      "Order Summary",
      "Guest Checkout",
      "Cart Merge",
      "Promo Banner",
      "Order Confirmation",
    ],
  },
  {
    phaseNumber: 4,
    title: "Payments, UPI & Webhooks",
    focus: "Idempotency keys, payment timeouts, webhook retries, refunds",
    modules: [
      "UPI Intent Flow",
      "Idempotency Guard",
      "Payment Timeout",
      "Webhook Verifier",
      "Retry Queue",
      "Partial Refund",
      "Invoice PDF",
      "Failed Tx Recovery",
      "Double-Charge Lock",
      "Reconciliation",
    ],
  },
  {
    phaseNumber: 5,
    title: "Search, Indexing & Performance",
    focus: "Debounced search, query optimization, Core Web Vitals, lazy loading",
    modules: [
      "Instant Search",
      "Faceted Filters",
      "Recent Searches",
      "DB Index Tuning",
      "Bundle Splitting",
      "Image Optimization",
      "API Compression",
      "Rate Limiting",
      "Empty State UX",
      "Load Test Baseline",
    ],
  },
  {
    phaseNumber: 6,
    title: "Notifications & Async Jobs",
    focus: "Email/SMS queues, dead-letter handling, order tracking updates",
    modules: [
      "Order Email Queue",
      "SMS Dispatch",
      "Dead-Letter Retry",
      "In-App Bell",
      "Preference Center",
      "Shipment Tracker",
      "Webhook Alerts",
      "Digest Cron",
      "Bounce Handler",
      "Template Engine",
    ],
  },
  {
    phaseNumber: 7,
    title: "Admin Analytics & Reporting",
    focus: "Role-gated dashboards, CSV exports, cohort metrics, audit logs",
    modules: [
      "Revenue Chart",
      "Funnel Metrics",
      "CSV Export",
      "Refund Dashboard",
      "Inventory Alerts",
      "Vendor Payouts",
      "Cohort Retention",
      "Slow Query Log",
      "Bulk Actions",
      "Report Scheduler",
    ],
  },
  {
    phaseNumber: 8,
    title: "Security Hardening & Compliance",
    focus: "OWASP Top 10, CSRF/XSS, input sanitization, secret rotation",
    modules: [
      "XSS Sanitizer",
      "CSRF Protection",
      "SQLi Audit",
      "Brute-Force Lock",
      "CSP Headers",
      "PII Masking",
      "Webhook HMAC",
      "Dependency Audit",
      "Key Rotation",
      "Pen-Test Fixes",
    ],
  },
  {
    phaseNumber: 9,
    title: "Scale, Caching & Observability",
    focus: "Redis cache invalidation, structured logs, circuit breakers",
    modules: [
      "Read-Through Cache",
      "Cache Stampede Fix",
      "Structured Logging",
      "Trace Correlation",
      "Circuit Breaker",
      "Health Probes",
      "Graceful Shutdown",
      "DB Pool Tuning",
      "CDN Headers",
      "Chaos Drill",
    ],
  },
  {
    phaseNumber: 10,
    title: "Capstone & Live Incident Drills",
    focus: "End-to-end release ownership, post-prod hotfixes, architecture review",
    modules: [
      "Black-Friday Load",
      "Checkout Hotfix",
      "Zero-Downtime Migration",
      "Canary Rollback",
      "SLA Monitoring",
      "Post-Mortem Doc",
      "Regression Suite",
      "Accessibility Audit",
      "Production Sign-Off",
      "Graduation Release",
    ],
  },
];

const HAND_AUTHORED_SPRINTS: Record<number, SprintBlueprint> = {
  1: {
    phaseNumber: 1,
    sprintNumber: 1,
    phaseTheme: PHASE_THEMES[0].title,
    goal: "Ship the Product Catalog Grid & Stock API with end-to-end QA and staging release.",
    stories: [
      {
        storyKey: "SHOP-101",
        title: "Product Catalog Grid & Stock Badge",
        description:
          "Customers need a responsive product grid showing title, INR price, and real-time In Stock / Out of Stock badges.",
        acceptanceCriteria: [
          "Renders product cards with image fallback and INR formatting",
          "Displays Out of Stock badge and disables Add button when stock === 0",
          "Handles slow 3G loading state without layout shift",
        ],
        priority: "P0",
        roleTasks: {
          ba: "Document catalog display, currency formatting, and out-of-stock business rules.",
          po: "Refine SHOP-101 acceptance criteria and confirm INR formatting rules.",
          ui_ux: "Design responsive mobile/desktop ProductGrid cards and out-of-stock state.",
          designer: "Publish GET /api/products OpenAPI contract and Product schema.",
          scrum_master: "Facilitate Sprint 1 kickoff, daily standups, and unblock dependencies.",
          frontend: "Build ProductGrid component with loading skeleton and stock badge.",
          backend: "Implement GET /api/products endpoint with pagination and stock count.",
          data_eng: "Create products table migration with stock CHECK constraint and category index.",
          security: "Verify catalog inputs are sanitized and public responses leak no internal fields.",
          manual_qa: "Test 0-stock, long product names, and 3G throttling edge cases.",
          auto_qa: "Add Playwright spec verifying catalog grid and out-of-stock state.",
          test_lead: "Review Sprint 1 test coverage and grant QA Release Sign-Off.",
          devops: "Configure CI build/test checks and staging deploy pipeline for Sprint 1.",
          prod_ops: "Verify staging build in GitHub Actions and check post-prod logs.",
        },
      },
      {
        storyKey: "SHOP-102",
        title: "Category Filter & Price Sort",
        description:
          "Allow shoppers to filter products by category and sort by price ascending/descending via URL query params.",
        acceptanceCriteria: [
          "URL updates with ?category= & ?sort= so links are shareable",
          "Empty filter state shows clear reset button",
        ],
        priority: "P1",
        roleTasks: {
          ba: "Define allowed category filters, default sort order, and empty-result rules.",
          po: "Prioritize SHOP-102 and validate empty-state copy.",
          ui_ux: "Design mobile filter bar drawer and empty-state reset layout.",
          designer: "Document query parameter contract for /api/products?category=&sort=.",
          scrum_master: "Track SHOP-102 burndown and run Sprint 1 Retrospective.",
          frontend: "Implement filter bar synced to URL search params.",
          backend: "Add indexed category filtering and price sorting in GET /api/products.",
          data_eng: "Add composite (category, price_paise) index and verify EXPLAIN plan.",
          security: "Audit sort/filter params against SQL injection via allow-listed columns.",
          manual_qa: "Test invalid query params and combined category + sort filters.",
          auto_qa: "Write API integration test for sorted/filtered responses.",
          test_lead: "Verify regression suite passes on SHOP-102.",
          devops: "Verify staging preview build and query-param routing healthcheck.",
          prod_ops: "Run release checklist and monitor post-deploy latency.",
        },
      },
    ],
  },
  2: {
    phaseNumber: 1,
    sprintNumber: 2,
    phaseTheme: PHASE_THEMES[0].title,
    goal: "Deliver Product Detail Page & Wishlist persistence with automated E2E coverage.",
    stories: [
      {
        storyKey: "SHOP-103",
        title: "Product Detail Page & Variant Selector",
        description:
          "Shoppers can inspect full product specs, select size/color variants, and see variant-level stock.",
        acceptanceCriteria: [
          "Switching variant updates price and stock immediately",
          "Invalid product ID returns clean 404 page",
        ],
        priority: "P0",
        roleTasks: {
          ba: "Specify variant pricing, SKU uniqueness, and unavailable-variant business rules.",
          po: "Define variant edge cases and 404 acceptance criteria.",
          ui_ux: "Design variant selector chips and accessible 404 product screen.",
          designer: "Design GET /api/products/:id response with variants array.",
          scrum_master: "Monitor Sprint 2 velocity and resolve cross-role blockers.",
          frontend: "Build ProductDetail page and variant selector state.",
          backend: "Implement GET /api/products/:id with 404 handling.",
          data_eng: "Add product_variants migration with foreign key to products.",
          security: "Validate :id route param format and prevent enumeration/injection issues.",
          manual_qa: "Test switching between in-stock and out-of-stock variants.",
          auto_qa: "Add Playwright test for variant switching and 404 route.",
          test_lead: "Sign off Sprint 2 QA checklist.",
          devops: "Confirm CI migration dry-run and staging healthcheck pass.",
          prod_ops: "Verify production build and zero 500 errors in post-prod logs.",
        },
      },
      {
        storyKey: "SHOP-104",
        title: "Wishlist Toggle & Persistence",
        description:
          "Users can save/remove items from their wishlist without losing state on refresh.",
        acceptanceCriteria: [
          "Optimistic UI toggle reverts cleanly on API failure",
          "Wishlist count updates in top navigation",
        ],
        priority: "P1",
        roleTasks: {
          ba: "Clarify guest vs signed-in wishlist limits and duplicate-toggle rules.",
          po: "Approve wishlist UX acceptance criteria.",
          ui_ux: "Design wishlist toggle feedback, header badge, and error rollback toast.",
          designer: "Specify POST /api/wishlist/toggle contract.",
          scrum_master: "Ensure Sprint 2 carryover items are tracked.",
          frontend: "Build optimistic WishlistButton component.",
          backend: "Implement POST /api/wishlist/toggle with idempotency.",
          data_eng: "Create wishlists table with unique (user_id, product_id) constraint.",
          security: "Enforce session auth and ownership check on wishlist mutations (prevent IDOR).",
          manual_qa: "Test offline/failed toggle rollback behavior.",
          auto_qa: "Add API test for duplicate wishlist toggle requests.",
          test_lead: "Confirm wishlist edge cases are covered.",
          devops: "Verify rollback tag and automated smoke check on staging.",
          prod_ops: "Confirm staging smoke check passes post-merge.",
        },
      },
    ],
  },
  3: {
    phaseNumber: 1,
    sprintNumber: 3,
    phaseTheme: PHASE_THEMES[0].title,
    goal: "Harden Catalog pagination, INR price formatting, SEO metadata & caching.",
    stories: [
      {
        storyKey: "SHOP-105",
        title: "Catalog Pagination, Price Formatter & SEO Meta",
        description:
          "Ensure paginated storefront listings use integer-paise INR formatting consistently and emit accurate SEO metadata per category.",
        acceptanceCriteria: [
          "Invalid page/limit query params return HTTP 400 with safe fallback messaging",
          "All displayed prices format from integer paise with zero rounding drift",
          "Category pages emit unique title and meta description tags",
        ],
        priority: "P0",
        roleTasks: {
          ba: "Confirm pagination bounds, INR rounding policy, and SEO meta copy rules.",
          po: "Prioritize SHOP-105 acceptance criteria across pagination and price display.",
          ui_ux: "Design accessible pagination controls and consistent INR price badge styles.",
          designer: "Specify pagination metadata and pricePaise fields in GET /api/products.",
          scrum_master: "Coordinate Sprint 3 storefront hardening across Dev, Design, and QA.",
          frontend: "Wire pagination controls, formatINR helper, and category SEO tags.",
          backend: "Validate page/limit bounds and return totalCount and integer pricePaise.",
          data_eng: "Optimize keyset/offset pagination query plan and verify index usage.",
          security: "Escape dynamic SEO metadata and enforce max page-size cap against abuse.",
          manual_qa: "Verify page=0, negative limit, huge page, and INR formatting edge cases.",
          auto_qa: "Add Playwright and API tests for pagination boundaries and SEO meta tags.",
          test_lead: "Approve Sprint 3 storefront regression readiness.",
          devops: "Verify CI lint/test gates and staging CDN response headers.",
          prod_ops: "Deploy storefront release and verify catalog 200 OK telemetry.",
        },
      },
      {
        storyKey: "SHOP-106",
        title: "Catalog Cache Headers & Image Fallback",
        description:
          "Add stale-while-revalidate caching for catalog API and graceful fallback for broken product images.",
        acceptanceCriteria: [
          "GET /api/products returns Cache-Control header",
          "Broken image URL renders SVG placeholder without layout jump",
        ],
        priority: "P1",
        roleTasks: {
          ba: "Define acceptable cache staleness windows for price and stock updates.",
          po: "Confirm caching SLA and placeholder UX.",
          ui_ux: "Design aspect-ratio-locked SVG placeholder to prevent layout shift.",
          designer: "Define cache invalidation rules on stock update.",
          scrum_master: "Run Sprint 3 Retrospective and prep Sprint 4.",
          frontend: "Add onError fallback handler to product card images.",
          backend: "Add Cache-Control headers and ETag support.",
          data_eng: "Add updated_at column index to support efficient ETag generation.",
          security: "Confirm public cache headers never cache personalized user responses.",
          manual_qa: "Test broken image URLs and cache refresh after stock edit.",
          auto_qa: "Assert Cache-Control header in API test.",
          test_lead: "Sign off Sprint 3 release.",
          devops: "Configure cache-header smoke test and rollback trigger in CI/CD.",
          prod_ops: "Verify cache hit rate in simulated post-prod telemetry.",
        },
      },
    ],
  },
};

function generateBlueprint(sprintNumber: number): SprintBlueprint {
  const phaseNumber = Math.ceil(sprintNumber / 10);
  const sprintInPhase = ((sprintNumber - 1) % 10) + 1;
  const theme = PHASE_THEMES[phaseNumber - 1];
  const moduleName = theme.modules[sprintInPhase - 1];
  const keyBase = 100 + sprintNumber * 2 - 1;

  const stories: StoryBlueprint[] = [
    {
      storyKey: `SHOP-${keyBase}`,
      title: `${moduleName}: Core Implementation`,
      description: `Phase ${phaseNumber} (${theme.title}) — Build and verify ${moduleName} following ${theme.focus}.`,
      acceptanceCriteria: [
        `${moduleName} meets functional spec and handles invalid input cleanly`,
        "Unit, API, and E2E regression checks pass in CI",
      ],
      priority: "P0",
      roleTasks: {
        ba: `Draft BRD and business rules for ${moduleName}.`,
        po: `Author user story and acceptance criteria for ${moduleName}.`,
        ui_ux: `Design mobile/desktop wireframes and error states for ${moduleName}.`,
        designer: `Publish API contract and data flow for ${moduleName}.`,
        scrum_master: `Run Sprint ${sprintNumber} planning, standups, and blocker resolution.`,
        frontend: `Build UI for ${moduleName} and open peer-reviewed PR.`,
        backend: `Implement backend service & validation for ${moduleName} via PR.`,
        data_eng: `Create schema migration and indexes for ${moduleName}.`,
        security: `Run OWASP and auth/PII security audit for ${moduleName}.`,
        manual_qa: `Execute boundary & negative test cases for ${moduleName}.`,
        auto_qa: `Add automated Playwright/API tests for ${moduleName}.`,
        test_lead: `Review test evidence and approve Sprint ${sprintNumber} QA sign-off.`,
        devops: `Verify CI/CD pipeline, staging build, and rollback for ${moduleName}.`,
        prod_ops: `Monitor production telemetry and incident logs for ${moduleName}.`,
      },
    },
    {
      storyKey: `SHOP-${keyBase + 1}`,
      title: `${moduleName}: Edge Cases & Post-Prod Hardening`,
      description: `Handle failure modes, retries, and observability for ${moduleName}.`,
      acceptanceCriteria: [
        "Graceful degradation on network timeout or 5xx upstream",
        "Structured audit log emitted for critical state changes",
      ],
      priority: "P1",
      roleTasks: {
        ba: `Document failure-mode business rules and retry policies for ${moduleName}.`,
        po: `Define edge-case acceptance criteria for ${moduleName}.`,
        ui_ux: `Design timeout, retry, and empty/error states for ${moduleName}.`,
        designer: `Specify error codes and retry contract for ${moduleName}.`,
        scrum_master: `Facilitate Sprint ${sprintNumber} review & retrospective.`,
        frontend: `Implement error boundary and retry UX for ${moduleName}.`,
        backend: `Add structured error handling & telemetry for ${moduleName}.`,
        data_eng: `Validate constraints, rollback safety, and slow-query plans for ${moduleName}.`,
        security: `Verify rate limits, safe error messages, and auth failure paths for ${moduleName}.`,
        manual_qa: `Verify timeout, retry, and concurrent tab edge cases.`,
        auto_qa: `Automate failure-mode regression check in CI.`,
        test_lead: `Verify zero P0/P1 open bugs before release.`,
        devops: `Validate health-probe failure alerts and rollback automation for ${moduleName}.`,
        prod_ops: `Monitor post-production incident queue for ${moduleName}.`,
      },
    },
  ];

  return {
    phaseNumber,
    sprintNumber,
    phaseTheme: theme.title,
    goal: `Phase ${phaseNumber} · Sprint ${sprintNumber}: Deliver ${moduleName} (${theme.title})`,
    stories,
  };
}

/**
 * Returns the blueprint for any sprint 1..100 across the 10-phase curriculum.
 */
export function getSprintBlueprint(sprintNumber: number): SprintBlueprint {
  if (!Number.isInteger(sprintNumber) || sprintNumber < 1 || sprintNumber > 100) {
    throw new Error(`Invalid sprintNumber ${sprintNumber}; must be 1..100`);
  }
  return HAND_AUTHORED_SPRINTS[sprintNumber] ?? generateBlueprint(sprintNumber);
}

const ROLE_ORDER: RoleId[] = [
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

/**
 * Instantiates concrete Story and Subtask records for a sprint from its blueprint.
 */
export function instantiateSprintStories(
  sprintId: string,
  blueprint: SprintBlueprint
): { stories: Story[]; subtasks: Subtask[] } {
  const stories: Story[] = [];
  const subtasks: Subtask[] = [];

  for (const sb of blueprint.stories) {
    const storyId = `story-${sprintId}-${sb.storyKey}`;
    stories.push({
      id: storyId,
      sprintId,
      storyKey: sb.storyKey,
      title: sb.title,
      description: sb.description,
      acceptanceCriteria: sb.acceptanceCriteria,
      status: "ready_for_design",
      priority: sb.priority,
    });

    for (const roleId of ROLE_ORDER) {
      const taskTitle = sb.roleTasks[roleId];
      if (!taskTitle) continue;
      subtasks.push({
        id: `sub-${storyId}-${roleId}`,
        storyId,
        roleId,
        title: taskTitle,
        assigneeId: null,
        status: "todo",
        isFallbackSimulated: false,
        reworkCount: 0,
        ciStatus:
          roleId === "frontend" || roleId === "backend" || roleId === "auto_qa"
            ? "pending"
            : "not_required",
      });
    }
  }

  return { stories, subtasks };
}
