import type { RoleId } from "./types";

export interface RoleInterviewPrompt {
  id: string;
  prompt: string;
  whyAsked: string;
  conceptDeepDive: string;
  keywords: string[];
  sample: string;
}

interface RoleQuestionVariant {
  prompt: string;
  whyAsked: string;
  conceptDeepDive: string;
  keywords: string[];
  sample: string;
}

interface RoleQuestionBank {
  q1Variants: RoleQuestionVariant[];
  q2Variants: RoleQuestionVariant[];
}

const ROLE_PROMPT_BANK: Record<RoleId, RoleQuestionBank> = {
  ba: {
    q1Variants: [
      {
        prompt: "How did you turn vague stakeholder ideas (refunds, currency math, zero qty) into unambiguous BRD rules?",
        whyAsked: "Tests whether you prevent silent bugs before a single line of code is written.",
        conceptDeepDive: "Float arithmetic (0.1 + 0.2 = 0.30000000000000004) corrupts invoices; BAs specify minor units (integer paise) and exact HTTP/UI rejection states upfront.",
        keywords: ["paise", "integer", "edge", "rule", "brd", "refund", "validation", "scope"],
        sample: "Specified all money fields in integer paise and documented explicit HTTP 400 / UI warning rules for qty <= 0 or missing coupons.",
      },
      {
        prompt: "When two business departments disagree on sprint priority, what framework did you use to resolve scope?",
        whyAsked: "Checks structured prioritization (MoSCoW / RICE) and requirement traceability.",
        conceptDeepDive: "Classify Must-Have P0 items (checkout correctness, security) vs Should/Could-Have items using user impact and engineering risk.",
        keywords: ["moscow", "rice", "p0", "impact", "risk", "priority", "stakeholder", "scope"],
        sample: "Ranked blockers using MoSCoW + user impact: shipped checkout P0 validation first and scoped promotional analytics to Sprint 2.",
      },
      {
        prompt: "How do you trace whether a shipped production feature still satisfies its original business KPI?",
        whyAsked: "Verifies end-to-end metrics thinking beyond writing static documents.",
        conceptDeepDive: "Map every BRD requirement to an event telemetry metric (conversion %, 4xx validation rate, completion latency).",
        keywords: ["kpi", "metric", "conversion", "latency", "trace", "telemetry", "verify"],
        sample: "Mapped BRD rules to checkout conversion rate and 4xx error telemetry so Product could verify adoption after release.",
      },
    ],
    q2Variants: [
      {
        prompt: "Walk through how you aligned Backend, Frontend, and QA on negative edge cases before Sprint Day 1.",
        whyAsked: "Checks cross-functional handoff clarity across SDLC teams.",
        conceptDeepDive: "Three Amigos refinement (BA/PO + Dev + QA) turns rules into Given/When/Then scenarios before development starts.",
        keywords: ["acceptance", "qa", "review", "given", "when", "then", "edge", "spec"],
        sample: "Ran a Three Amigos walkthrough locking Given/When/Then edge scenarios so Backend, Frontend, and QA coded to one shared spec.",
      },
      {
        prompt: "How did you handle a mid-sprint requirement change without breaking live engineering work?",
        whyAsked: "Assesses change-impact analysis under Agile sprint constraints.",
        conceptDeepDive: "Evaluate schema/API/QA blast radius first; absorb tiny copy edits cleanly or trade off equal points with PO approval.",
        keywords: ["impact", "tradeoff", "po", "scope", "points", "change", "risk"],
        sample: "Assessed DB/API blast radius with Backend Lead and traded a lower-priority UI card so the sprint commitment stayed intact.",
      },
    ],
  },
  po: {
    q1Variants: [
      {
        prompt: "How did you slice a large feature into small vertical stories and define crisp Given/When/Then Acceptance Criteria?",
        whyAsked: "Tests vertical slicing (UI + API + DB per story) vs blocked horizontal silos.",
        conceptDeepDive: "Vertical slices ship testable end-to-end value every sprint; testable AC explicitly defines invalid inputs as well as happy paths.",
        keywords: ["p0", "priority", "ac", "acceptance", "given", "when", "then", "vertical", "mvp"],
        sample: "Sliced checkout qty guard vertically across API + UI with Given qty <= 0 / When submitted / Then return HTTP 400 and disable pay button.",
      },
      {
        prompt: "How do you decide when to fix technical debt/security bugs versus shipping new customer features?",
        whyAsked: "Evaluates product judgment around security, reliability, and velocity.",
        conceptDeepDive: "Data corruption, IDOR security leaks, and P0 crashes immediately outrank new UI features because broken trust kills retention.",
        keywords: ["security", "debt", "risk", "reliability", "p0", "trust", "impact"],
        sample: "Prioritized patching IDOR & negative-qty bugs above new banners since financial integrity and tenant isolation are P0 release blockers.",
      },
      {
        prompt: "What quantitative metrics prove your Sprint Goal actually improved user outcomes?",
        whyAsked: "Distinguishes outcome-driven POs from output-only ticket managers.",
        conceptDeepDive: "Track activation %, drop-off funnel steps, p95 response time, and 5xx error rate instead of counting closed Sprint Board tickets alone.",
        keywords: ["metric", "outcome", "funnel", "rate", "5xx", "latency", "pass", "user"],
        sample: "Measured drop-off reduction, zero 5xx errors in Bug Monitor, and 99%+ successful order conversion rather than just story count.",
      },
    ],
    q2Variants: [
      {
        prompt: "Why would you reject a developer's ticket in Review even if the happy-path demo looks visually good?",
        whyAsked: "Checks Definition of Done rigor.",
        conceptDeepDive: "Missing negative tests, mobile overflow at 360px, missing loading states, or failing CI violate Definition of Done.",
        keywords: ["mobile", "360px", "test", "negative", "ci", "done", "400", "loading"],
        sample: "Rejected review until 360px mobile overflow, disabled-while-busy guards, and HTTP 400 unit tests passed in CI.",
      },
      {
        prompt: "How do you run Sprint Backlog Refinement so engineering estimates stay accurate?",
        whyAsked: "Assesses backlog clarity and dependency management.",
        conceptDeepDive: "Stories need API dependencies resolved, UI Spec states attached, and clear edge-case AC 48 hours before Sprint Planning.",
        keywords: ["dependency", "ui spec", "api", "estimate", "points", "refinement", "ready"],
        sample: "Ensured API schemas and UI Spec error states were attached before planning so the team sized stories accurately in story points.",
      },
    ],
  },
  ui_ux: {
    q1Variants: [
      {
        prompt: "How did you design mobile-first layouts for 360px viewports with loading, empty, and error states?",
        whyAsked: "Most college apps only design desktop happy-paths and break badly on phones.",
        conceptDeepDive: "Every screen requires 4 states (Default, Loading skeleton, Empty CTA, Inline Error) plus touch targets >= 44px and 0px horizontal overflow.",
        keywords: ["360px", "mobile", "loading", "empty", "error", "skeleton", "contrast", "overflow"],
        sample: "Designed 360px single-column grids with skeleton loaders, helpful empty states, inline validation alerts, and zero horizontal scroll.",
      },
      {
        prompt: "How do you prevent double-click submissions, layout shift (CLS), and unreadable contrast in UI design?",
        whyAsked: "Tests practical design-engineering craft (WCAG AA/AAA + Core Web Vitals).",
        conceptDeepDive: "Reserve fixed container heights to prevent layout shift, enforce >= 4.5:1 text contrast, and visibly lock busy buttons with spinner feedback.",
        keywords: ["cls", "shift", "contrast", "wcag", "disabled", "busy", "focus", "aria"],
        sample: "Maintained >= 4.5:1 contrast, fixed skeleton heights for zero CLS jump, and explicit disabled loading states on submit buttons.",
      },
    ],
    q2Variants: [
      {
        prompt: "How did your UI Spec Dev Mode tokens save Frontend engineers guesswork during handoff?",
        whyAsked: "Checks real designer-to-engineer workflow discipline.",
        conceptDeepDive: "Deliver spacing tokens, responsive breakpoints (360/768/1280), border/radius tokens, and interactive states—not flat static images.",
        keywords: ["ui spec", "token", "breakpoint", "tailwind", "spacing", "aria", "state"],
        sample: "Published exact spacing/color tokens, 360/768/1280 frames, and Tailwind snippets in UI Spec Inspect for direct 1:1 implementation.",
      },
      {
        prompt: "How would you test accessibility for keyboard-only and screen-reader users on this flow?",
        whyAsked: "Verifies real WCAG accessibility knowledge.",
        conceptDeepDive: "Check logical Tab order, visible `:focus-visible` outlines, semantic `<button>` vs clickable `<div>`, and explicit `aria-label` attributes.",
        keywords: ["keyboard", "tab", "focus", "aria", "label", "semantic", "screen"],
        sample: "Audited full Tab navigation order, visible focus outlines, semantic buttons, and descriptive aria-labels across modals and inputs.",
      },
    ],
  },
  designer: {
    q1Variants: [
      {
        prompt: "How do your REST API contracts and idempotency keys prevent broken Frontend/Backend integrations?",
        whyAsked: "Tests API design discipline and failure-mode anticipation.",
        conceptDeepDive: "Explicit DTO shapes, consistent error envelopes (`{ error, code }`), and `Idempotency-Key` headers stop duplicate writes under network retries.",
        keywords: ["contract", "schema", "400", "409", "idempotency", "json", "dto", "retry"],
        sample: "Locked strict JSON contracts with structured 400/409 error codes and idempotency keys so retries never duplicate orders.",
      },
      {
        prompt: "When designing a high-traffic feature, how do you choose between caching (Redis) vs strong DB consistency?",
        whyAsked: "Core System Design trade-off question for mid/senior interviews.",
        conceptDeepDive: "Cache read-heavy catalogs with short TTLs + invalidation, while keeping financial balances/inventory writes strongly consistent via ACID locks.",
        keywords: ["cache", "redis", "ttl", "acid", "consistency", "lock", "latency"],
        sample: "Used Redis TTL cache for read-heavy catalog queries while keeping checkout inventory updates inside ACID PostgreSQL row locks.",
      },
    ],
    q2Variants: [
      {
        prompt: "Explain how you model state transitions (Draft -> In Review -> Paid -> Refunded) cleanly without invalid jumps.",
        whyAsked: "Checks state-machine thinking in system architecture.",
        conceptDeepDive: "Use explicit allowlisted transition maps + optimistic/row locks so a Cancelled order can never transition back to Shipped.",
        keywords: ["state", "transition", "status", "lock", "valid", "409", "conflict"],
        sample: "Defined a strict transition map returning HTTP 409 Conflict if an invalid jump like Paid -> Draft is attempted concurrently.",
      },
      {
        prompt: "How do you keep system bottlenecks visible under 10x campus traffic spikes?",
        whyAsked: "Tests capacity estimation, queues, and rate limiting.",
        conceptDeepDive: "Apply backpressure with token-bucket rate limits, move slow tasks (emails/webhooks) to async queues with DLQs, and paginate queries.",
        keywords: ["rate", "queue", "dlq", "async", "paginate", "limit", "bottleneck"],
        sample: "Offloaded non-blocking notifications to async queues with DLQ retries and added rate limits + cursor pagination.",
      },
    ],
  },
  scrum_master: {
    q1Variants: [
      {
        prompt: "When two critical tasks block mid-sprint, how do you protect delivery without forcing sloppy code?",
        whyAsked: "Separates real Scrum Masters from meeting schedulers.",
        conceptDeepDive: "Cap WIP limits, swarm teammates onto blocked review bottlenecks, cut P2 scope cleanly rather than cutting QA/security gates.",
        keywords: ["blocker", "wip", "swarm", "scope", "qa", "standup", "escalate"],
        sample: "Capped WIP, paired engineers to clear In-Review bottlenecks, and trimmed P2 polish cleanly while keeping QA & CI gates mandatory.",
      },
      {
        prompt: "What patterns in Sprint Board cycle time or standups signal a silent failure before demo day?",
        whyAsked: "Checks proactive agile delivery diagnostics.",
        conceptDeepDive: "Tickets stuck >48h in 'In Progress' or repeated 'same update' standups without PRs point to hidden blockers needing pairing.",
        keywords: ["cycle", "sprint board", "pr", "48h", "standup", "blocker", "retro"],
        sample: "Watched tickets aging in Review >24h and repetitive standup updates with no linked PRs, intervening early via pair sessions.",
      },
    ],
    q2Variants: [
      {
        prompt: "How do you run Sprint Retrospectives that produce measurable process improvements instead of empty complaints?",
        whyAsked: "Assesses continuous improvement ownership.",
        conceptDeepDive: "Convert top pain points into 1-2 assigned action items with a testable experiment for the very next sprint.",
        keywords: ["retro", "action", "owner", "metric", "experiment", "improve", "sprint"],
        sample: "Assigned 2 concrete owners from retro—adding PR checklists and pre-sprint API contracts—cutting QA rework next sprint.",
      },
      {
        prompt: "How do you shield the squad from mid-sprint scope creep while keeping stakeholders happy?",
        whyAsked: "Tests boundary protection & stakeholder negotiation.",
        conceptDeepDive: "Trade equal story points in the active sprint or slot urgent additions cleanly into the top of next sprint's backlog.",
        keywords: ["scope", "creep", "tradeoff", "points", "backlog", "stakeholder", "sprint"],
        sample: "Negotiated urgent requests with PO using 1-for-1 story point swaps so velocity and quality stayed predictable.",
      },
    ],
  },
  frontend: {
    q1Variants: [
      {
        prompt: "How do you eliminate XSS risks, double-submit payment races, and horizontal overflow on 375px phones?",
        whyAsked: "Verifies production Frontend engineering habits beyond basic React syntax.",
        conceptDeepDive: "Never render untrusted HTML via `dangerouslySetInnerHTML`, guard async buttons with `disabled={busy}` + `try/finally`, and test `scrollWidth <= innerWidth`.",
        keywords: ["disabled", "busy", "xss", "overflow", "375px", "finally", "400", "loading"],
        sample: "Rendered escaped JSX only, guarded submit buttons with disabled={busy} inside try/finally, and verified 0px overflow at 375px.",
      },
      {
        prompt: "Explain how you prevent React race conditions and memory leaks when users rapidly switch tabs or search inputs.",
        whyAsked: "Tests deep React async (`AbortController`, debouncing, cleanup effects) knowledge.",
        conceptDeepDive: "Cancel stale `fetch()` calls using `AbortController` or request sequence IDs inside `useEffect` cleanup so old responses never overwrite fresh UI state.",
        keywords: ["abort", "cleanup", "race", "debounce", "stale", "useeffect", "cancel"],
        sample: "Passed AbortController.signal to fetches and cancelled stale requests in useEffect cleanup plus debounced search inputs by 250ms.",
      },
      {
        prompt: "How do you diagnose and fix Cumulative Layout Shift (CLS) and slow Largest Contentful Paint (LCP) in Next.js?",
        whyAsked: "Real Core Web Vitals optimization knowledge.",
        conceptDeepDive: "Set explicit dimensions/skeletons for async blocks, keep sticky headers fixed height (`56px`), and avoid waterfall client fetches when SSR/parallel fetches apply.",
        keywords: ["cls", "lcp", "skeleton", "width", "height", "ssr", "parallel", "cache"],
        sample: "Fixed header height to 56px, sized skeleton placeholders to match final cards (0 CLS), and parallelized initial workspace fetches.",
      },
    ],
    q2Variants: [
      {
        prompt: "How do you handle API HTTP 400, 401, and 500 errors gracefully in React forms without losing typed user input?",
        whyAsked: "Checks resilient UX & state handling.",
        conceptDeepDive: "Preserve form state on error, highlight field/server messages clearly, redirect 401 to login cleanly, and avoid resetting inputs unless HTTP 200/201 succeeds.",
        keywords: ["400", "401", "500", "state", "preserve", "error", "banner", "try"],
        sample: "Preserved user draft state on 400/500 errors with clear inline messages, redirecting 401 cleanly while resetting only on 201 OK.",
      },
      {
        prompt: "What steps ensure a shared UI component library stays accessible, theme-safe (Dark/Light), and zero-overflow across viewports?",
        whyAsked: "Checks design-system engineering maturity.",
        conceptDeepDive: "Use semantic CSS variables (`--ink`, `--surface`, `--paper`), `min-w-0` on grid/flex children, `focus-visible` rings, and keyboard Escape support.",
        keywords: ["dark", "variable", "min-w-0", "focus", "escape", "aria", "responsive"],
        sample: "Used CSS design tokens for dark/light parity, added min-w-0 on flex containers to stop wrapping overflow, and verified keyboard focus.",
      },
    ],
  },
  backend: {
    q1Variants: [
      {
        prompt: "How do you enforce input validation, SQL injection safety, and integer money math in backend API routes?",
        whyAsked: "Top backend screening question at product companies.",
        conceptDeepDive: "Verify auth before parsing, parse/validate schemas (`qty > 0`, integer checks -> 400), parameterize SQL (`$1, $2`), and store currency in integer paise.",
        keywords: ["400", "401", "parameter", "$1", "paise", "integer", "sql", "null"],
        sample: "Enforced auth first (401), validated positive integer qty (400), parameterized SQL ($1), and calculated all money values in integer paise.",
      },
      {
        prompt: "How do you stop two concurrent requests from overselling the last unit of inventory in PostgreSQL?",
        whyAsked: "Tests real database concurrency & transaction isolation understanding.",
        conceptDeepDive: "Avoid read-then-write races in JS memory; use atomic conditional `UPDATE products SET stock = stock - $1 WHERE id = $2 AND stock >= $1` or `SELECT ... FOR UPDATE` inside a transaction.",
        keywords: ["atomic", "transaction", "for update", "lock", "race", "409", "where", "stock"],
        sample: "Used atomic conditional SQL UPDATE (`WHERE stock >= $1`) inside a transaction and returned HTTP 409 Conflict when affected rowCount was 0.",
      },
      {
        prompt: "Why should write endpoints check CSRF/Origin, rate limits, and idempotency keys under production load?",
        whyAsked: "Evaluates production API security and reliability architecture.",
        conceptDeepDive: "Origin/Referer checks block cross-site form attacks, sliding-window rate limits stop abuse spikes, and idempotency keys deduplicate client/webhook retries.",
        keywords: ["csrf", "origin", "rate", "idempotency", "retry", "429", "403"],
        sample: "Validated Origin/Referer headers (403), applied per-user/IP sliding rate limits (429), and enforced unique idempotency keys on retries.",
      },
    ],
    q2Variants: [
      {
        prompt: "How do you design API error responses and observability so SREs debug a P0 5xx alert in under 5 minutes?",
        whyAsked: "Checks logging hygiene & structured debugging.",
        conceptDeepDive: "Log structured request context (route, correlationId, safe userId) without leaking secrets/stack traces to clients; return clean 400/404/500 JSON envelopes.",
        keywords: ["log", "structured", "400", "500", "monitor", "stack", "safe", "trace"],
        sample: "Returned clean client JSON errors without raw stack dumps while logging structured error codes and commit tags to Bug Monitor.",
      },
      {
        prompt: "Explain how your automated tests prove both positive paths (200/201) and hostile/boundary inputs (400/401/403).",
        whyAsked: "Verifies backend testing thoroughness.",
        conceptDeepDive: "Test malformed JSON, missing auth cookie -> 401, cross-tenant IDOR -> 403, qty=0/-1 -> 400, and valid state transitions -> 200/201.",
        keywords: ["200", "201", "400", "401", "403", "idor", "negative", "test"],
        sample: "Verified 401 unauth, 403 cross-tenant IDOR, 400 malformed/zero qty, and 201 happy-path persistence in automated integration tests.",
      },
    ],
  },
  data_eng: {
    q1Variants: [
      {
        prompt: "Walk through reading `EXPLAIN ANALYZE`: how do you replace a slow `Seq Scan` with an `Index Scan`?",
        whyAsked: "Core PostgreSQL performance engineering test.",
        conceptDeepDive: "Check Actual Time vs Rows & `Filter:` selectivity; match equality columns first and range/sort columns second in a composite B-Tree index (`(user_id, created_at DESC)`).",
        keywords: ["index", "btree", "explain", "analyze", "seq", "composite", "ms", "selectivity"],
        sample: "Inspected EXPLAIN ANALYZE to replace a 400ms Seq Scan with a composite B-Tree index on `(user_id, created_at DESC)` dropping latency under 3ms.",
      },
      {
        prompt: "When scaling a multi-table JSONB vs normalized schema for 3,000+ concurrent students, why do single-row JSON blobs fail?",
        whyAsked: "Tests data modeling for concurrent writes & partial queries.",
        conceptDeepDive: "Monolithic blobs trigger last-write-wins race overwrites and full-table payloads; per-row normalized tables with indexed foreign keys support atomic concurrent writes.",
        keywords: ["normalized", "foreign", "index", "concurrent", "race", "row", "lock"],
        sample: "Normalized per-user and per-message rows with indexed lookup columns (`user_id`, `email_hash`) avoiding monolithic blob lock contention.",
      },
    ],
    q2Variants: [
      {
        prompt: "How do you migrate a live PostgreSQL table (adding NOT NULL columns or indexes) with zero production downtime?",
        whyAsked: "Tests expand-and-contract zero-downtime DDL knowledge.",
        conceptDeepDive: "Use `CREATE INDEX CONCURRENTLY`, add nullable column + `CHECK (col IS NOT NULL) NOT VALID` -> dual-write + backfill batches -> `VALIDATE CONSTRAINT` -> `SET NOT NULL`.",
        keywords: ["concurrently", "nullable", "backfill", "zero", "downtime", "constraint", "lock"],
        sample: "Used expand-and-contract: added nullable column, dual-wrote, backfilled in batches, and built indexes CONCURRENTLY without blocking reads/writes.",
      },
      {
        prompt: "How do CHECK constraints, foreign keys, and integer money units protect analytics accuracy?",
        whyAsked: "Tests defensive database integrity.",
        conceptDeepDive: "Enforce invariants in DB constraints (`CHECK (stock >= 0)`, `CHECK (amount_paise > 0)`) so no buggy script can ever write corrupt totals.",
        keywords: ["check", "constraint", "integer", "paise", "foreign", "acid", "unique"],
        sample: "Enforced CHECK constraints on stock >= 0, integer paise amounts, and UNIQUE idempotency keys right at the Postgres schema layer.",
      },
    ],
  },
  security: {
    q1Variants: [
      {
        prompt: "Explain how IDOR happens in REST APIs and show exactly how you block it across multi-college cohorts.",
        whyAsked: "Tests #1 real-world vulnerability found in SaaS and campus portals.",
        conceptDeepDive: "Never authorize from client-supplied `userId` or `groupId` alone; resolve identity from signed HttpOnly cookie and enforce `canSessionAccessGroupTarget` returning `403`.",
        keywords: ["idor", "403", "session", "cookie", "tenant", "ownership", "httponly"],
        sample: "Derived caller identity strictly from signed HttpOnly session cookies and enforced tenant/group ownership checks returning 403 on cross-college targets.",
      },
      {
        prompt: "How do fail-closed secrets, CSRF Referer/Origin validation, and scrypt hashing work together to protect auth?",
        whyAsked: "Tests defense-in-depth application security.",
        conceptDeepDive: "Fail-closed startup checks refuse weak hardcoded secrets in production, scrypt + timingSafeEqual defeats timing/rainbow attacks, and Origin validation stops CSRF.",
        keywords: ["scrypt", "hmac", "csrf", "origin", "secret", "fail", "timingsafeequal"],
        sample: "Enforced fail-closed HMAC secrets in prod, per-user salted scrypt password verification, and strict Origin/Referer CSRF checks on mutations.",
      },
    ],
    q2Variants: [
      {
        prompt: "Why do `Cache-Control: no-store`, CRLF header stripping, and HTTPS scheme validation matter in real apps?",
        whyAsked: "Checks subtle AppSec gaps beyond basic SQLi/XSS.",
        conceptDeepDive: "`no-store` prevents shared campus computers/CDNs from caching private user JSON; stripping `\\r\\n` blocks SMTP header injection; scheme allowlists block `javascript:` URLs.",
        keywords: ["no-store", "cache", "crlf", "https", "javascript", "xss", "sanitize"],
        sample: "Added Cache-Control: no-store on private APIs, stripped CR/LF from email subjects, and restricted PR/repo links strictly to safe http(s) URLs.",
      },
      {
        prompt: "How do you write an automated security regression suite that catches re-introduced vulnerabilities on every PR?",
        whyAsked: "Evaluates DevSecOps mindset.",
        conceptDeepDive: "Automate assertions for tampered JWT/session -> 401, cross-tenant probe -> 403, missing Origin -> 403, and auth burst -> 429.",
        keywords: ["401", "403", "429", "vitest", "regression", "ci", "tamper"],
        sample: "Added Vitest security assertions testing forged tokens (401), cross-tenant IDOR (403), CSRF origin mismatch (403), and OTP rate limits (429).",
      },
    ],
  },
  manual_qa: {
    q1Variants: [
      {
        prompt: "When given a brand-new checkout or login screen, what 6 destructive edge cases do you try before testing happy path?",
        whyAsked: "Distinguishes exploratory QA engineers from box-checkers.",
        conceptDeepDive: "Test: 0 / negative numbers, SQL/HTML payloads (`' OR 1=1`, `<img onerror>`), double-tapping Submit, Slow 3G throttle, 360px overflow, and browser Back/Refresh.",
        keywords: ["0", "negative", "xss", "3g", "double", "360px", "overflow", "refresh"],
        sample: "Tested qty=0/-1, `<script>` XSS inputs, double-tap submit, Slow 3G timeout, 360px phone layout, and Back/Refresh state persistence.",
      },
      {
        prompt: "How do you verify client-side validation wasn't trusted alone without server-side API guards?",
        whyAsked: "Checks full-stack QA awareness across browser + API.",
        conceptDeepDive: "Use API Sandbox/cURL to bypass disabled UI buttons and send raw invalid JSON (`qty: -5`, empty fields) directly to confirm HTTP 400 rejection.",
        keywords: ["api sandbox", "bypass", "400", "api", "server", "negative", "json"],
        sample: "Bypassed frontend UI limits via API Sandbox sending qty=-5 and malformed JSON directly to confirm the API returned HTTP 400 cleanly.",
      },
    ],
    q2Variants: [
      {
        prompt: "What must every bug ticket contain so an engineer fixes it in 10 minutes without asking 'cannot reproduce'?",
        whyAsked: "Tests clear technical bug communication.",
        conceptDeepDive: "Include exact Environment/Viewport, Step-by-Step Repro, Expected vs Actual result, HTTP status + Network payload, and screenshot/console trace.",
        keywords: ["step", "expected", "actual", "network", "status", "console", "screenshot"],
        sample: "Attached environment (375px/Chrome), numbered repro steps, Expected 400 vs Actual 500 JSON trace, and console error screenshot.",
      },
      {
        prompt: "How do you prioritize bug severity (P0 Critical vs P1 High vs P2 UI Polish) right before a release deadline?",
        whyAsked: "Tests release triage judgment.",
        conceptDeepDive: "P0 blocks login, payments, data integrity, or security; P1 breaks major workflow with workaround; P2 minor visual alignment issues.",
        keywords: ["p0", "p1", "p2", "security", "data", "blocker", "release"],
        sample: "Tagged double-payment & 403 tenant leaks as P0 release blockers while triaging minor spacing polish to P2 post-release.",
      },
    ],
  },
  auto_qa: {
    q1Variants: [
      {
        prompt: "What causes flaky Playwright E2E tests in CI, and how do you eliminate `waitForTimeout` flakiness permanently?",
        whyAsked: "Top automation QA interview question.",
        conceptDeepDive: "Never use arbitrary sleeps; rely on Playwright auto-waiting locators (`getByRole`, `expect(locator).toBeVisible()`), isolated test accounts, and deterministic seeds.",
        keywords: ["timeout", "wait", "locator", "role", "deterministic", "seed", "flaky", "ci"],
        sample: "Replaced fixed sleeps with semantic getByRole locators + auto-retrying expect assertions and reset isolated test data per spec.",
      },
      {
        prompt: "Explain the Testing Pyramid: what belongs in fast Vitest unit tests vs Playwright browser E2E?",
        whyAsked: "Tests smart test architecture for fast, reliable CI.",
        conceptDeepDive: "Cover hundreds of edge cases (math, guards, permissions) in millisecond unit tests; reserve slower E2E tests for critical multi-page auth & user journeys.",
        keywords: ["pyramid", "unit", "vitest", "e2e", "playwright", "fast", "ci"],
        sample: "Tested math/auth edge rules in sub-second Vitest unit specs while running Playwright E2E across login, workflow routing, and responsive layout.",
      },
    ],
    q2Variants: [
      {
        prompt: "How do you assert layout responsiveness and zero console/network errors automatically in Playwright?",
        whyAsked: "Checks automated UI quality engineering skills.",
        conceptDeepDive: "Attach `page.on('console', ...)` & `page.on('pageerror', ...)` listeners plus assert `scrollWidth <= innerWidth` across Desktop/Tablet/Mobile viewports.",
        keywords: ["console", "pageerror", "scrollwidth", "mobile", "tablet", "viewport", "0"],
        sample: "Checked pageerror/console listeners for 0 errors and asserted document.documentElement.scrollWidth <= window.innerWidth at 375px and 768px.",
      },
      {
        prompt: "How do you verify API failure states (400/500/network offline) cleanly inside automated E2E suites?",
        whyAsked: "Tests error-path automation mastery.",
        conceptDeepDive: "Use `page.route()` interception or real invalid payloads to verify error banners appear cleanly without crashing the React tree.",
        keywords: ["route", "400", "500", "mock", "error", "banner", "assert"],
        sample: "Verified invalid payload submissions returned HTTP 400 and surfaced crisp inline UI error banners without unhandled page exceptions.",
      },
    ],
  },
  test_lead: {
    q1Variants: [
      {
        prompt: "Define your non-negotiable Go / No-Go Release Gate checklist before signing off a production deploy.",
        whyAsked: "Tests senior QA leadership & production risk ownership.",
        conceptDeepDive: "Require: 0 open P0/P1 defects, 100% green CI (typecheck + unit + E2E + next build), security/IDOR spot checks, and clean Bug Monitor baseline.",
        keywords: ["p0", "p1", "ci", "monitor", "security", "0", "gate", "sign-off"],
        sample: "Enforced 0 open P0/P1 bugs, 100% green typecheck/unit/build CI, cross-tenant IDOR verification, and clean mobile/tablet/desktop smoke checks.",
      },
      {
        prompt: "When Engineering pushes hard to ship on Friday with an untested migration, how do you lead the risk call?",
        whyAsked: "Evaluates stakeholder pushback with data.",
        conceptDeepDive: "Translate missing coverage into concrete blast radius (data loss / rollback cost), propose staged feature flags or a 30-min smoke gate.",
        keywords: ["risk", "blast", "flag", "rollback", "data", "smoke", "delay"],
        sample: "Quantified customer data corruption risk vs a 2-hour delay, putting the change behind a feature flag until verification passed.",
      },
    ],
    q2Variants: [
      {
        prompt: "How do you spot chronic quality blind spots across a 14-role sprint squad?",
        whyAsked: "Tests metrics-driven quality engineering.",
        conceptDeepDive: "Track escaped production bugs, rework loops per story, and categorize root causes (unclear AC vs missing unit tests vs mobile CSS gaps).",
        keywords: ["escaped", "rework", "root", "metric", "ac", "regression", "audit"],
        sample: "Audited escaped bugs by root cause—tightening BA edge-case AC checklists and mandatory PR negative tests cut rework cleanly.",
      },
      {
        prompt: "What happens immediately after a production hotfix ships to verify QA confidence?",
        whyAsked: "Tests post-release verification & regression prevention.",
        conceptDeepDive: "Verify live `/api/health` + smoke flows first, then mandate an automated regression test locking the bug so it can never recur.",
        keywords: ["smoke", "regression", "test", "health", "hotfix", "lock"],
        sample: "Verified live smoke flows on production first, then required an automated Vitest/Playwright regression test on main.",
      },
    ],
  },
  devops: {
    q1Variants: [
      {
        prompt: "Walk through a production-safe CI/CD pipeline: why run `tsc`, unit tests, and build gates before deploy?",
        whyAsked: "Core CI/CD & release engineering question.",
        conceptDeepDive: "Fail fast in CI: typecheck catches schema mismatches, unit tests prove security/logic contracts, and production bundle checks catch missing env/SSR errors.",
        keywords: ["tsc", "vitest", "build", "ci", "fail", "env", "gate", "deploy"],
        sample: "Gated every merge on strict tsc --noEmit, Vitest security/domain suites, Playwright smoke tests, and clean Next.js production builds.",
      },
      {
        prompt: "How do you design Serverless API + PostgreSQL connections so 3,000 concurrent students don't exhaust DB connections?",
        whyAsked: "Real-world serverless scaling question!",
        conceptDeepDive: "Serverless functions spin up many parallel processes; use a transaction pooler (`-pooler` PgBouncer) + short pool idle timeouts + scoped indexed SQL queries.",
        keywords: ["pool", "pgbouncer", "serverless", "connection", "index", "timeout", "scale"],
        sample: "Routed DATABASE_URL through a transaction pooler (PgBouncer), tuned Pool max/idleTimeouts, and replaced full-blob queries with indexed scoped reads.",
      },
    ],
    q2Variants: [
      {
        prompt: "A deploy succeeds (`200`), then 5 minutes later 5xx alerts spike from a missing env var. What is your rollback & prevention plan?",
        whyAsked: "Tests incident containment + fail-closed config.",
        conceptDeepDive: "Instant rollback to previous immutable deployment first; enforce fail-closed startup secret checks & `/api/health` readiness probes so bad builds never receive traffic.",
        keywords: ["rollback", "health", "200", "secret", "env", "fail", "5xx"],
        sample: "Triggered instant rollback to restore 200 OK health, then added boot-time fail-closed env validation and /api/health readiness assertions.",
      },
      {
        prompt: "How do you manage staging vs production secrets safely across GitHub & cloud hosts?",
        whyAsked: "Verifies secret management hygiene.",
        conceptDeepDive: "Never commit `.env` secrets to Git; inject per-environment encrypted secrets in host settings, keep repos private, and rotate exposed keys immediately.",
        keywords: ["secret", "env", "git", "rotate", "encrypt", "private"],
        sample: "Kept all secrets strictly in encrypted host env vars (zero committed keys), rotated credentials per environment, and separated staging/prod DBs.",
      },
    ],
  },
  prod_ops: {
    q1Variants: [
      {
        prompt: "At 2 AM a P0 5xx alert fires in Bug Monitor affecting 12% of checkouts. What are your exact first 10 minutes?",
        whyAsked: "Classic SRE / Production Ops triage test.",
        conceptDeepDive: "Stabilize users before root-causing: check deploy timeline/health endpoint -> roll back recent bad commit if correlated -> isolate noisy endpoint -> communicate status cleanly.",
        keywords: ["monitor", "rollback", "health", "deploy", "triage", "blast", "stabilize", "5xx"],
        sample: "Checked blast radius and recent commit tag in Bug Monitor, rolled back offending release to restore 200 health immediately, then triaged stack trace safely.",
      },
      {
        prompt: "Explain the difference between Symptoms (latency/5xx spikes) vs Root Causes in SRE monitoring.",
        whyAsked: "Tests observability & alerting maturity.",
        conceptDeepDive: "Alert on user-facing symptoms (error rate %, p95 latency, health status) to page engineers only when real users suffer, using dashboards/logs to isolate DB/CPU root causes.",
        keywords: ["symptom", "latency", "p95", "error", "alert", "health", "dashboard"],
        sample: "Paged only on user-impacting SLO symptoms (5xx spike, >500ms p95, /api/health failure) while correlating DB pool & CPU graphs for root cause.",
      },
    ],
    q2Variants: [
      {
        prompt: "How do you write a blameless postmortem so the same outage never happens a second time?",
        whyAsked: "Checks engineering culture & operational reliability.",
        conceptDeepDive: "Document timeline, detection gap, root cause, and concrete action items (CI regression test, alert threshold, runbook link) with owners and due dates.",
        keywords: ["postmortem", "blameless", "timeline", "action", "test", "alert", "runbook"],
        sample: "Wrote a blameless timeline detailing root cause, recovery steps, and locked two action items: automated regression test + Bug Monitor p95 alert.",
      },
      {
        prompt: "What synthetic checks and health endpoints prove production is healthy right after a release?",
        whyAsked: "Tests automated post-deploy verification.",
        conceptDeepDive: "Verify `/api/health` DB `SELECT 1` status 200, key public pages returning 200, protected APIs returning 401 when unauth, and zero new Bug Monitor spikes.",
        keywords: ["health", "200", "401", "db", "synthetic", "monitor", "smoke"],
        sample: "Verified /api/health DB connectivity (200), unauth route protection (401/307), core page renders (200), and flat 0-error Bug Monitor baseline.",
      },
    ],
  },
};

export function buildRoleInterviewQuestions(input: {
  roleId?: RoleId;
  projectName: string;
  roleName: string;
  taskTitle: string;
  submittedPrUrl?: string;
  attemptSeed?: number;
}): RoleInterviewPrompt[] {
  const bank = ROLE_PROMPT_BANK[input.roleId ?? "frontend"] ?? ROLE_PROMPT_BANK.frontend;
  const seed = Math.max(0, input.attemptSeed ?? 0);
  const q1 = bank.q1Variants[seed % bank.q1Variants.length];
  const q2 = bank.q2Variants[seed % bank.q2Variants.length];

  const prPrefix = input.submittedPrUrl
    ? `Reference your PR (${input.submittedPrUrl}) or latest work on "${input.taskTitle}": `
    : `For "${input.taskTitle}" in ${input.projectName}: `;

  return [
    {
      id: "q1",
      prompt: `1. [${input.roleName} · Core Engineering] ${q1.prompt}`,
      whyAsked: q1.whyAsked,
      conceptDeepDive: q1.conceptDeepDive,
      keywords: q1.keywords,
      sample: q1.sample,
    },
    {
      id: "q2",
      prompt: `2. [Production Verification] ${prPrefix}${q2.prompt}`,
      whyAsked: q2.whyAsked,
      conceptDeepDive: q2.conceptDeepDive,
      keywords: q2.keywords,
      sample: q2.sample,
    },
    {
      id: "q3",
      prompt: `3. [STAR Behavioral Impact] Give a complete Situation, Action, and measurable Result summary for your ${input.roleName} deliverable on ${input.projectName}.`,
      whyAsked: "MNC interviewers score concrete ownership + measurable metrics (`%`, `ms`, `0 errors`).",
      conceptDeepDive: "Structure cleanly: Situation (problem & stakes) -> Action (what YOU specifically engineered/verified) -> Result (quantified outcome).",
      keywords: ["situation", "action", "result", "fixed", "built", "verified", "prevented", "%", "ms"],
      sample:
        "Situation: Checkout failed on zero qty. Action: Added integer validation guard + regression tests. Result: 100% pass rate with zero 500 errors.",
    },
  ];
}
