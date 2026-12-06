export interface DetailedProjectSpec {
  projectNumber: number;
  baseTrackId: string;
  name: string;
  subtitle: string;
  domain: string;
  coreLearning: string;
  techStack: string[];
  realWorldScenario: string;
  keyDeliverable: string;
}

const DOMAIN_MISSIONS: Array<{
  id: string;
  baseName: string;
  domain: string;
  tiers: {
    easy: Array<{ sub: string; scenario: string; deliverable: string; stack: string[] }>;
    intermediate: Array<{ sub: string; scenario: string; deliverable: string; stack: string[] }>;
    advanced: Array<{ sub: string; scenario: string; deliverable: string; stack: string[] }>;
    production: Array<{ sub: string; scenario: string; deliverable: string; stack: string[] }>;
  };
}> = [
  {
    id: "shopfast",
    baseName: "ShopFast Commerce",
    domain: "E-Commerce & Coupons",
    tiers: {
      easy: [
        {
          sub: "Catalog Filters & Stock Guard",
          scenario: "Stop buyers from placing orders when item quantity is 0 or negative, or when an item is sold out during busy sales.",
          deliverable: "Clean server number checks, friendly user error messages, and working mobile category filters.",
          stack: ["Next.js", "TypeScript", "PostgreSQL"],
        },
      ],
      intermediate: [
        {
          sub: "Coupon Stacking & Cart Sync",
          scenario: "Ensure SAVE20 promo rules, GST calculation, and signed-in cart merges never drift by 1 paise.",
          deliverable: "Integer paise invoice engine + idempotent coupon claim API.",
          stack: ["Next.js", "REST API", "PostgreSQL ACID"],
        },
        {
          sub: "Order Lifecycle & Webhook Sync",
          scenario: "Handle Razorpay/Stripe delayed payment webhooks without creating duplicate orders.",
          deliverable: "HMAC-verified webhook handler + idempotency key constraint.",
          stack: ["Webhooks", "HMAC-SHA256", "Postgres Unique Index"],
        },
        {
          sub: "Faceted Search & Composite Index",
          scenario: "Fix 420ms category filter slowdowns when sorting 50K SKUs by price & rating.",
          deliverable: "EXPLAIN ANALYZE composite B-Tree index dropping latency under 3ms.",
          stack: ["PostgreSQL", "EXPLAIN ANALYZE", "Pagination"],
        },
      ],
      advanced: [
        {
          sub: "Flash-Sale Inventory Reservation",
          scenario: "Stop overselling the last 3 phones when 500 concurrent buyers tap Checkout together.",
          deliverable: "Atomic conditional SQL UPDATE (stock >= qty) + Redis TTL cart lock.",
          stack: ["Redis Lock", "Postgres Row Locks", "Load Testing"],
        },
        {
          sub: "Price-Drop Event Stream & Cache",
          scenario: "Invalidate CDN catalog cache and trigger price-drop alerts cleanly under traffic spikes.",
          deliverable: "Event queue + cache stampede protection + dead-letter retry.",
          stack: ["Redis Cache", "Async Queue", "DLQ"],
        },
        {
          sub: "OWASP AppSec & Abuse Rate Guard",
          scenario: "Block brute-force coupon guessing and IDOR order-receipt snooping.",
          deliverable: "Sliding-window rate limiter + session ownership assertions on every route.",
          stack: ["OWASP Top 10", "Rate Limiting", "RBAC"],
        },
        {
          sub: "SSR Core Web Vitals & Edge Cache",
          scenario: "Eliminate CLS layout shift on product grids and drop LCP below 1.2s on 3G.",
          deliverable: "Fixed aspect skeletons + stale-while-revalidate edge headers.",
          stack: ["Core Web Vitals", "Edge Cache", "Playwright"],
        },
      ],
      production: [
        {
          sub: "Zero-Downtime Schema Sharding",
          scenario: "Migrate 10M orders via expand-and-contract without locking active checkouts.",
          deliverable: "Dual-write backfill + canary cutover + automated rollback runbook.",
          stack: ["Zero-Downtime DDL", "Canary", "Grafana/Sentry"],
        },
        {
          sub: "Multi-Region Circuit Breaker Drill",
          scenario: "Survive payment gateway 502 outages during Big Billion Day peak load.",
          deliverable: "Circuit breaker fallback queue + chaos replay + P0 postmortem.",
          stack: ["Circuit Breaker", "Multi-Region", "Chaos Testing"],
        },
      ],
    },
  },
  {
    id: "fintrack",
    baseName: "FinTrack UPI Wallet",
    domain: "FinTech & Payments",
    tiers: {
      easy: [
        {
          sub: "Double-Entry Paise Ledger",
          scenario: "Guarantee every wallet transfer balances debit + credit in whole integer paise.",
          deliverable: "Immutable ledger table + overdraft negative balance guard.",
          stack: ["SQL Constraints", "TypeScript", "Unit Tests"],
        },
      ],
      intermediate: [
        {
          sub: "P2P Transfer & Daily Cap Engine",
          scenario: "Enforce per-user daily UPI transfer limits safely under simultaneous requests.",
          deliverable: "SERIALIZABLE transaction + 422 cap exceeded response.",
          stack: ["ACID Transactions", "Node/Python", "Vitest"],
        },
        {
          sub: "OTP Verification & Bruteforce Lock",
          scenario: "Lock PIN/OTP verification after 5 wrong guesses with constant-time compare.",
          deliverable: "Timed cooldown lock + scrypt hash + audit log entry.",
          stack: ["Crypto Scrypt", "Auth Flow", "Audit Trail"],
        },
        {
          sub: "Statement Export & Cursor Feed",
          scenario: "Render 10,000 transaction rows smoothly without OOM or duplicate cursor rows.",
          deliverable: "Keyset `(created_at, id)` cursor pagination + CSV formula escaping.",
          stack: ["Keyset Pagination", "CSV Security", "REST API"],
        },
      ],
      advanced: [
        {
          sub: "Idempotent Payout Settlement",
          scenario: "Prevent double bank payouts when mobile clients retry timed-out POST requests.",
          deliverable: "24h Idempotency-Key store + conflict 409 state machine.",
          stack: ["Idempotency", "State Machine", "PostgreSQL"],
        },
        {
          sub: "Reconciliation Batch & Mismatch Alert",
          scenario: "Detect silent settlement drift between internal ledger and NPCI webhook logs.",
          deliverable: "Nightly checksum job + automated Sentry P0 variance alert.",
          stack: ["Batch Worker", "Sentry", "Checksum Audit"],
        },
        {
          sub: "PII Tokenization & GDPR Redaction",
          scenario: "Keep PAN/bank account numbers masked across logs, error dumps, and exports.",
          deliverable: "AES-256-GCM field encryption + log scrubbing middleware.",
          stack: ["AES-256-GCM", "PII Masking", "AppSec"],
        },
        {
          sub: "Real-Time Spend Analytics View",
          scenario: "Power instant monthly category breakdown charts without scanning raw ledger rows.",
          deliverable: "Incremental rollup table + indexed date-range queries.",
          stack: ["SQL Rollups", "Indexes", "Chart UI"],
        },
      ],
      production: [
        {
          sub: "Hot-Wallet Contention Elimination",
          scenario: "Handle 2,000 merchant payouts/sec hitting one aggregator wallet row without lock timeouts.",
          deliverable: "Sharded sub-buckets + ordered lock acquisition.",
          stack: ["High Concurrency", "Lock Ordering", "Benchmarks"],
        },
        {
          sub: "Active-Active Disaster Failover",
          scenario: "Simulate primary DB failure mid-transfer with zero lost committed transactions.",
          deliverable: "WAL replication check + automated reconciliation replay.",
          stack: ["Disaster Recovery", "SRE", "Chaos Runbook"],
        },
      ],
    },
  },
  {
    id: "ragbot",
    baseName: "SupportAI RAG Copilot",
    domain: "LLM & Vector Search (AI)",
    tiers: {
      easy: [
        {
          sub: "Document Chunker & Citation UI",
          scenario: "Split help docs cleanly with sentence overlap and show clickable source badges.",
          deliverable: "Deterministic chunker + mobile chat UI with citation cards.",
          stack: ["Python", "Embeddings", "React"],
        },
      ],
      intermediate: [
        {
          sub: "Hybrid BM25 + Vector Retrieval",
          scenario: "Fix exact SKU/error-code lookup misses using keyword + semantic reciprocal rank fusion.",
          deliverable: "Hybrid ranker returning top-k relevant snippets cleanly.",
          stack: ["PgVector / TF-IDF", "RRF Scoring", "FastAPI"],
        },
        {
          sub: "Grounded Abstention Guardrail",
          scenario: "Stop the AI copilot from hallucinating refund policies absent from retrieved docs.",
          deliverable: "Strict confidence threshold -> deterministic fallback message.",
          stack: ["Prompt Guardrails", "JSON Schema", "Evals"],
        },
        {
          sub: "Streaming SSE Copilot & Abort",
          scenario: "Stream tokens cleanly on slow networks and cancel stale responses on new user input.",
          deliverable: "SSE stream + AbortController cleanup + accessible live region.",
          stack: ["SSE Streaming", "AbortController", "UI/UX"],
        },
      ],
      advanced: [
        {
          sub: "Prompt Injection & PII Redactor",
          scenario: "Defend ticket RAG pipeline against embedded 'ignore previous instructions' attacks.",
          deliverable: "Delimiter isolation + regex/model PII scrubber pre-LLM call.",
          stack: ["LLM Security", "Guardrails", "Unit Tests"],
        },
        {
          sub: "Golden Dataset RAG Eval Harness",
          scenario: "Measure precision@k, faithfulness, and citation accuracy before every prompt deploy.",
          deliverable: "Automated 50-question eval suite gating CI merges.",
          stack: ["LLM Evals", "CI Gate", "Python"],
        },
        {
          sub: "Semantic Response Cache",
          scenario: "Cut token bills by 60% by caching normalized FAQ queries with tenant isolation.",
          deliverable: "Per-tenant vector/hash cache + TTL invalidation on doc edit.",
          stack: ["Caching", "Multi-Tenant", "Cost Optimization"],
        },
        {
          sub: "Human Handoff & Context Summary",
          scenario: "Escalate angry billing threads to live support agents with structured JSON handoff.",
          deliverable: "Escalation state router + CRM ticket auto-summary.",
          stack: ["Tool Calling", "Workflow", "Structured JSON"],
        },
      ],
      production: [
        {
          sub: "Zero-Downtime Embedding Re-Index",
          scenario: "Upgrade embedding dimensions across 2M support chunks without dropping search availability.",
          deliverable: "Shadow index dual-populate + atomic alias swap.",
          stack: ["Vector Ops", "Zero-Downtime", "Observability"],
        },
        {
          sub: "Multi-Provider LLM Circuit Fallback",
          scenario: "Fail over cleanly when primary inference API throttles with HTTP 429 during outage spike.",
          deliverable: "Token bucket + secondary model fallback + latency P95 alert.",
          stack: ["SRE", "Rate Backoff", "Telemetry"],
        },
      ],
    },
  },
  {
    id: "medibook",
    baseName: "MediBook Clinic",
    domain: "Healthcare Scheduling",
    tiers: {
      easy: [
        {
          sub: "Doctor Slot Picker & Double-Book Guard",
          scenario: "Prevent two patients from booking the same 10:30 AM consultation slot.",
          deliverable: "Unique slot constraint + disabled booked slots in UI.",
          stack: ["SQL Unique Key", "React Forms", "REST API"],
        },
      ],
      intermediate: [
        {
          sub: "IST / UTC Timezone Normalizer",
          scenario: "Display accurate clinic slots cleanly across travel/telehealth patient timezones.",
          deliverable: "ISO-UTC DB storage + locale-formatted slot grouping.",
          stack: ["ISO-8601", "Date Handling", "Unit Tests"],
        },
        {
          sub: "Reschedule, Cancel & Refund Policy",
          scenario: "Enforce 4-hour cutoff rule and free up released slots immediately upon cancellation.",
          deliverable: "Atomic cancel-and-release transaction + SMS/email confirmation mock.",
          stack: ["PostgreSQL", "Business Rules", "QA Matrix"],
        },
        {
          sub: "Accessible Prescription & Visit Summary",
          scenario: "Ensure patients can read/print dosage tables cleanly at 360px mobile & high contrast.",
          deliverable: "WCAG AA print stylesheet + empty/error state coverage.",
          stack: ["Accessibility", "CSS Print", "UI/UX"],
        },
      ],
      advanced: [
        {
          sub: "HIPAA / DPDP Clinical Access Audit",
          scenario: "Restrict EHR lab notes strictly to the treating physician and log every read event.",
          deliverable: "RBAC middleware + append-only audit log table.",
          stack: ["RBAC", "Audit Trail", "AppSec"],
        },
        {
          sub: "Waitlist Auto-Fill Queue",
          scenario: "Automatically notify the next waitlisted patient within 60 seconds when a slot opens.",
          deliverable: "FIFO worker + 10-minute claim lock.",
          stack: ["Worker Queue", "Concurrency", "Notifications"],
        },
        {
          sub: "Patient Intake Search Optimization",
          scenario: "Search 100K patient records safely without exposing sensitive fields in query URLs.",
          deliverable: "POST/scoped tokenized search + masked preview cards.",
          stack: ["Search Security", "Indexing", "Postgres"],
        },
        {
          sub: "Telehealth Room Readiness Check",
          scenario: "Verify slow-network graceful degradation when clinic lab results fail to load.",
          deliverable: "Retry banner + offline-resilient form draft persistence.",
          stack: ["Resilience", "Error Boundary", "Playwright"],
        },
      ],
      production: [
        {
          sub: "Multi-Hospital Tenant Isolation",
          scenario: "Serve 200 partner clinics from shared Postgres using strict row-level tenant scoping.",
          deliverable: "Tenant guard integration tests proving zero cross-clinic leakage.",
          stack: ["Multi-Tenancy", "RLS / Scoping", "Security Suite"],
        },
        {
          sub: "Peak OPD Morning Traffic Drill",
          scenario: "Sustain 9 AM vaccine/OPD slot opening burst cleanly with queue throttling.",
          deliverable: "Backpressure 429 Retry-After + canary load verification.",
          stack: ["Load Shedding", "SRE", "Monitoring"],
        },
      ],
    },
  },
  {
    id: "mlfraud",
    baseName: "ShieldML Fraud Detector",
    domain: "Machine Learning & Risk (ML)",
    tiers: {
      easy: [
        {
          sub: "Rule & Threshold Risk Scorer",
          scenario: "Score incoming checkouts using amount spikes, velocity, and mismatch signals.",
          deliverable: "Deterministic scorer + explainable reason codes.",
          stack: ["Python", "Feature Logic", "Unit Tests"],
        },
      ],
      intermediate: [
        {
          sub: "Point-in-Time Feature Pipeline",
          scenario: "Prevent target data leakage when building rolling 24h user spend ML features.",
          deliverable: "Leakage-free feature builder + boundary tests.",
          stack: ["Python", "SQL Windowing", "ML Engineering"],
        },
        {
          sub: "Precision-Recall Cost Matrix",
          scenario: "Tune risk threshold based on chargeback loss vs false-decline revenue cost.",
          deliverable: "Threshold calibration report + confusion matrix endpoints.",
          stack: ["Precision/Recall", "Python", "Data Viz"],
        },
        {
          sub: "Analyst Review Queue Workbench",
          scenario: "Give Risk Ops one-click Approve/Block actions with audit justification notes.",
          deliverable: "Review dashboard + role-guarded PATCH workflow.",
          stack: ["React", "RBAC", "Postman Tests"],
        },
      ],
      advanced: [
        {
          sub: "Sub-35ms Online Feature Lookup",
          scenario: "Serve pre-aggregated velocity counters in <35ms during live payment authorization.",
          deliverable: "Sliding window store + timeout safe-fallback rule.",
          stack: ["Low Latency", "Redis Counters", "FastAPI"],
        },
        {
          sub: "Concept Drift & PSI Monitor",
          scenario: "Detect sudden feature distribution shifts after festive shopping campaigns launch.",
          deliverable: "Automated PSI metric tracker + Slack/Sentry drift alerts.",
          stack: ["ML Observability", "PSI Drift", "Monitoring"],
        },
        {
          sub: "Shadow Mode Model Canary",
          scenario: "Compare Fraud Model v2 predictions silently against v1 in live prod before cutover.",
          deliverable: "Shadow scoring logger + parity dashboard.",
          stack: ["Shadow Deploy", "Feature Flags", "Logging"],
        },
        {
          sub: "Adversarial Card-Testing Block",
          scenario: "Stop distributed ₹1 card-testing botnets rotating IPs inside 60 seconds.",
          deliverable: "Device/BIN entropy limiter + automated challenge gate.",
          stack: ["Security", "Rate Limit", "Analytics"],
        },
      ],
      production: [
        {
          sub: "Zero-False-Block Failover SLA",
          scenario: "Keep checkout conversions flowing on deterministic heuristics if ML inference times out.",
          deliverable: "15ms deadline timeout + circuit breaker fallback.",
          stack: ["Resilient ML", "Circuit Breaker", "SRE"],
        },
        {
          sub: "Automated Re-Train & Registry Gate",
          scenario: "Promote new fraud weights only when offline AUC & fairness slices beat baseline.",
          deliverable: "CI model gate + instant model rollback version pin.",
          stack: ["MLOps", "CI Gate", "Model Registry"],
        },
      ],
    },
  },
  {
    id: "edustream",
    baseName: "EduStream LMS",
    domain: "EdTech & Video",
    tiers: {
      easy: [
        {
          sub: "Course Modules & Progress Check",
          scenario: "Track lesson completion cleanly and resume students where they paused.",
          deliverable: "Module accordion UI + idempotent completion toggle.",
          stack: ["Next.js", "PostgreSQL", "UI State"],
        },
      ],
      intermediate: [
        {
          sub: "Timed MCQ Quiz & Auto-Grader",
          scenario: "Prevent timer reset exploits on refresh and verify score accuracy server-side.",
          deliverable: "Server timestamp deadline validation + instant answer breakdown.",
          stack: ["API Security", "Server Grading", "Vitest"],
        },
        {
          sub: "Certificate Hash & PDF Verification",
          scenario: "Generate shareable verifiable completion URLs employers can trust.",
          deliverable: "Deterministic verification hash + print-ready certificate view.",
          stack: ["Portfolio Proof", "Dynamic OG", "React"],
        },
        {
          sub: "Cohort Doubt Forum & Upvotes",
          scenario: "Allow students to filter resolved vs open questions cleanly across batches.",
          deliverable: "Atomic upvote constraint (1 per user) + role badge markers.",
          stack: ["Unique Index", "REST API", "SQL"],
        },
      ],
      advanced: [
        {
          sub: "Adaptive Video & Slow-3G Fallback",
          scenario: "Switch smoothly from HD stream to lightweight transcript notes on campus 3G.",
          deliverable: "Fallback media error handler + offline lesson bookmarking.",
          stack: ["Performance", "Accessibility", "Mobile UI"],
        },
        {
          sub: "Live Coding Assignment Sandbox",
          scenario: "Execute student submissions safely in isolated Workers without freezing the browser.",
          deliverable: "2s infinite-loop termination guard + hidden assertions.",
          stack: ["Web Workers", "Sandbox Security", "OA Judge"],
        },
        {
          sub: "Batch CSV Provisioning & Limits",
          scenario: "Import 1,500 college freshers without partial failures or seat-cap bypass.",
          deliverable: "Transactional CSV validator + clear row error reporting.",
          stack: ["Bulk Import", "Validation", "Postgres"],
        },
        {
          sub: "Plagiarism & Similarity Scanner",
          scenario: "Flag identical copied assignments while preserving valid external URLs.",
          deliverable: "Shingle Jaccard comparator grouped by assignment.",
          stack: ["Algorithms", "Shingling", "Admin Hub"],
        },
      ],
      production: [
        {
          sub: "University Exam Traffic Surge",
          scenario: "Serve 10,000 simultaneous quiz submissions cleanly in the final 30 seconds.",
          deliverable: "Write batching + retry queue + zero lost answers.",
          stack: ["Scalability", "Load Resilience", "SRE"],
        },
        {
          sub: "Multi-College SSO & Audit Pack",
          scenario: "Support institutional role isolation across 50 colleges cleanly.",
          deliverable: "Strict institution RBAC checks + zero cross-tenant leaks.",
          stack: ["Multi-Tenant", "Security Audit", "Playwright"],
        },
      ],
    },
  },
  {
    id: "llmhire",
    baseName: "TalentLLM Resume Matcher",
    domain: "LLM Agents & Embeddings (AI)",
    tiers: {
      easy: [
        {
          sub: "Structured Resume Parser",
          scenario: "Extract skills, GitHub links, and experience cleanly into normalized JSON.",
          deliverable: "Strict Zod/Pydantic output schema + malformed file guards.",
          stack: ["TypeScript/Python", "Schema", "REST API"],
        },
      ],
      intermediate: [
        {
          sub: "ATS Bullet Optimizer & Diff",
          scenario: "Rewrite vague resume bullets using real STAR metrics without fabricating claims.",
          deliverable: "Side-by-side bullet diff + truth constraint validator.",
          stack: ["LLM Workflows", "UI Diff", "Unit Tests"],
        },
        {
          sub: "Skill-Gap Matrix & Study Plan",
          scenario: "Map job JD keywords against candidate proof to output focused sprint recommendations.",
          deliverable: "Deterministic skill matcher + learning deep-links.",
          stack: ["Scoring Logic", "React", "JSON API"],
        },
        {
          sub: "Bias-Free Blind Screening View",
          scenario: "Mask names/genders/colleges during Round-1 recruiter review for fair evaluation.",
          deliverable: "Toggleable blind mode + server-side field redaction.",
          stack: ["Privacy", "RBAC", "Accessibility"],
        },
      ],
      advanced: [
        {
          sub: "Hybrid Candidate Ranker & Explainability",
          scenario: "Combine verified PR count, OA pass score, and semantic fit into explainable scores.",
          deliverable: "Weighted ranker showing per-factor score breakdown.",
          stack: ["Ranking", "Explainable AI", "PostgreSQL"],
        },
        {
          sub: "Automated Mock Interview Grader",
          scenario: "Evaluate technical STAR & edge-case answers deterministically with rubric feedback.",
          deliverable: "Structured rubric scorer + saved attempt history.",
          stack: ["AI Evals", "Rubric Engine", "Persistence"],
        },
        {
          sub: "Recruiter Room Dynamic OG & Links",
          scenario: "Generate instant shareable cohort shortlist rooms with rich WhatsApp/LinkedIn cards.",
          deliverable: "Edge OG image renderer + CSV export injection guard.",
          stack: ["OpenGraph PNG", "Security", "Next.js"],
        },
        {
          sub: "Token Budget & Prompt Cache Guard",
          scenario: "Prevent oversized 100-page PDF uploads from spiking LLM tokens cleanly.",
          deliverable: "Page/char cap pre-flight + summarized extract caching.",
          stack: ["Cost Guard", "Validation", "Caching"],
        },
      ],
      production: [
        {
          sub: "AI Fairness & Regression Audit",
          scenario: "Verify ranking shifts stay fair across graduation batches before shipping prompt updates.",
          deliverable: "Regression dataset diff report + CI merge gate.",
          stack: ["Responsible AI", "CI Pipeline", "Evals"],
        },
        {
          sub: "High-Throughput Placement Drive",
          scenario: "Process 25,000 campus placement profiles cleanly ahead of Day-0 hiring.",
          deliverable: "Async batch ingestion + DLQ + monitoring dashboard.",
          stack: ["Batch Scale", "Reliability", "Observability"],
        },
      ],
    },
  },
  {
    id: "fleetops",
    baseName: "FleetOps Delivery",
    domain: "Logistics & Tracking",
    tiers: {
      easy: [
        {
          sub: "Shipment Status Timeline",
          scenario: "Track parcel states (`Packed -> Dispatched -> Out -> Delivered`) cleanly.",
          deliverable: "Valid transition guard (no jumping backward) + timeline UI.",
          stack: ["State Machine", "TypeScript", "React"],
        },
      ],
      intermediate: [
        {
          sub: "OTP Proof-of-Delivery Handshake",
          scenario: "Require 4-digit customer OTP before rider marks high-value COD packages delivered.",
          deliverable: "Hashed OTP check + 3-attempt lock + delivery timestamp.",
          stack: ["API Auth", "Postgres", "QA Edge Cases"],
        },
        {
          sub: "ETA Window & Route Re-Calc",
          scenario: "Recalculate delivery ETA dynamically when warehouse dispatch is delayed.",
          deliverable: "Pure ETA calculator + delayed status banner + tests.",
          stack: ["Algorithms", "REST API", "Vitest"],
        },
        {
          sub: "Rider Shift & Pincode Assignment",
          scenario: "Balance active orders evenly across available zone riders without double assignment.",
          deliverable: "Atomic dispatch claim API + zone workload view.",
          stack: ["SQL Filtering", "Concurrency", "Postman"],
        },
      ],
      advanced: [
        {
          sub: "Idempotent GPS Ping Ingestion",
          scenario: "Handle offline rider phones flushing 50 queued GPS coordinates out-of-order on reconnect.",
          deliverable: "Sequence-timestamp deduplication + batched write endpoint.",
          stack: ["Offline Sync", "Batch API", "Postgres"],
        },
        {
          sub: "Webhook SLA Breach Escalation",
          scenario: "Trigger ops P1 ticket automatically when frozen food transit exceeds 45 mins.",
          deliverable: "Background SLA scanner + Sentry/ops dashboard alert.",
          stack: ["SLA Monitor", "Sentry", "Workers"],
        },
        {
          sub: "Geofence Hub Capacity Balancer",
          scenario: "Re-route overflow shipments cleanly when a dark-store hits 100% rack capacity.",
          deliverable: "Nearest fallback hub selector + rollback test.",
          stack: ["Graph/Shortest Hop", "Backend", "Chaos Test"],
        },
        {
          sub: "Partner Webhook Outbound Retries",
          scenario: "Deliver order status callbacks reliably to merchant ERPs using exponential backoff.",
          deliverable: "HMAC-signed webhook queue + Dead Letter view.",
          stack: ["Webhooks", "DLQ", "HMAC"],
        },
      ],
      production: [
        {
          sub: "Monsoon Outage Graceful Routing",
          scenario: "Mark affected city pincodes paused in 1 click without dropping already-paid orders.",
          deliverable: "Dynamic serviceability flag + auto customer reschedule.",
          stack: ["Feature Flags", "SRE", "Incident Ops"],
        },
        {
          sub: "100K/Min Telemetry Partitioning",
          scenario: "Keep tracking lookups fast by partitioning older location history cleanly.",
          deliverable: "Partitioned schema plan + EXPLAIN verification.",
          stack: ["DB Sharding", "Performance", "Architecture"],
        },
      ],
    },
  },
  {
    id: "docvault",
    baseName: "DocVault Health AI",
    domain: "OCR, LLM Summary & Security",
    tiers: {
      easy: [
        {
          sub: "Strict File Upload Boundary Check",
          scenario: "Reject oversized PDFs, executables disguised as `.jpg`, and blank filenames.",
          deliverable: "MIME + size validator + clear user error states.",
          stack: ["Validation", "Security", "React"],
        },
      ],
      intermediate: [
        {
          sub: "Encrypted Report Storage Flow",
          scenario: "Encrypt extracted medical report metadata at rest using AES-256-GCM.",
          deliverable: "Authenticated encryption wrapper + tamper verification test.",
          stack: ["AES-256-GCM", "Crypto", "Backend"],
        },
        {
          sub: "OCR Extraction & Range Warnings",
          scenario: "Parse Hemoglobin/HbA1c numbers cleanly and highlight out-of-range lab values safely.",
          deliverable: "Deterministic lab parser + neutral informational disclaimer.",
          stack: ["Python", "Structured Output", "UI Cards"],
        },
        {
          sub: "Expiring Signed Share Links",
          scenario: "Generate 15-minute read-only doctor links that revoke cleanly on one click.",
          deliverable: "HMAC-signed exp token + revocation list.",
          stack: ["HMAC Tokens", "Auth", "Postman"],
        },
      ],
      advanced: [
        {
          sub: "Zero-PII Diagnostic Prompting",
          scenario: "Strip patient name, phone, and Aadhaar numbers cleanly before calling any summarization LLM.",
          deliverable: "Pre-LLM anonymizer + leak regression assertions.",
          stack: ["PII Redaction", "LLM Guardrails", "Vitest"],
        },
        {
          sub: "CSP,XSS & SVG Sanitization",
          scenario: "Prevent stored XSS inside user-uploaded document titles, notes, or SVG previews.",
          deliverable: "Strict CSP headers + HTML escaping + AppSec audit.",
          stack: ["CSP", "XSS Defense", "OWASP"],
        },
        {
          sub: "Async OCR Worker + Status Polling",
          scenario: "Avoid HTTP 504 timeouts on heavy 20-page lab scans using queued background jobs.",
          deliverable: "202 Accepted job status API + UI progress stepper.",
          stack: ["Async Jobs", "UX States", "FastAPI/Next"],
        },
        {
          sub: "Tamper-Evident Audit Compliance",
          scenario: "Prove nobody modified clinical access logs silently.",
          deliverable: "Hash-chained audit entries + export verification.",
          stack: ["Compliance", "Audit Log", "PostgreSQL"],
        },
      ],
      production: [
        {
          sub: "Zero-Trust Key Rotation Drill",
          scenario: "Rotate workspace encryption keys smoothly while keeping older encrypted records readable.",
          deliverable: "Key-versioned cipher envelope + migration test.",
          stack: ["Key Rotation", "AppSec", "Production"],
        },
        {
          sub: "Regional Data Residency Split",
          scenario: "Enforce DPDP compliance pinning Indian patient blobs strictly to Mumbai storage.",
          deliverable: "Region router + compliance verification report.",
          stack: ["DPDP Compliance", "Architecture", "SRE"],
        },
      ],
    },
  },
  {
    id: "eventpass",
    baseName: "EventPass Ticketing",
    domain: "High-Concurrency Events",
    tiers: {
      easy: [
        {
          sub: "Seat Selector & Tier Pricing",
          scenario: "Display VIP/General seat counts clearly and block booking more tickets than available.",
          deliverable: "Seat grid UI + capacity check + accessible keyboard selection.",
          stack: ["React", "Validation", "TypeScript"],
        },
      ],
      intermediate: [
        {
          sub: "10-Minute Seat Hold Expiry",
          scenario: "Release abandoned seat holds automatically after 10 minutes so fans can buy them.",
          deliverable: "Hold expiry query + countdown indicator UI.",
          stack: ["SQL Expiry", "UI Timer", "REST API"],
        },
        {
          sub: "QR Ticket Signer & Gate Scanner",
          scenario: "Issue signed QR payloads that reject forged or already-scanned duplicate tickets.",
          deliverable: "HMAC QR verifier + one-time gate check-in atomic update.",
          stack: ["HMAC", "Atomic Update", "QA Tests"],
        },
        {
          sub: "Group Split & Waitlist Notifications",
          scenario: "Notify waitlist subscribers fairly in order when concert organizers add extra seats.",
          deliverable: "Ordered waitlist dispatch + email/webhook payload.",
          stack: ["Notifications", "SQL Index", "Backend"],
        },
      ],
      advanced: [
        {
          sub: "Ticket Scalper Bot Rate Shield",
          scenario: "Stop headless scripts hoarding 100% of Coldplay-style drops inside 3 seconds.",
          deliverable: "Sliding-window IP/user limiter + max-4-per-account enforcement.",
          stack: ["Rate Limiting", "Bot Defense", "Security"],
        },
        {
          sub: "Virtual Waiting Room Queue",
          scenario: "Meter 50,000 fans into checkout at a steady sustainable RPS without DB crash.",
          deliverable: "Queue token issuer + graceful busy-state UI.",
          stack: ["Queueing", "Load Shedding", "System Design"],
        },
        {
          sub: "Atomic Seat Map Concurrency",
          scenario: "Guarantee Seat B12 is sold strictly once when 200 requests target it simultaneously.",
          deliverable: "Optimistic version / SQL lock + HTTP 409 Conflict UI recovery.",
          stack: ["Concurrency", "409 Conflict", "Postgres"],
        },
        {
          sub: "Live Gate Check-In Telemetry",
          scenario: "Stream real-time stadium entry counts cleanly every 5s cleanly without heavy joins.",
          deliverable: "Aggregate summary endpoint + low-overhead index scan.",
          stack: ["Observability", "SQL", "Dashboard"],
        },
      ],
      production: [
        {
          sub: "Stadium Drop 50K RPS Drill",
          scenario: "Survive flash-sale ticket launch with edge caching, read replicas, and circuit breakers.",
          deliverable: "Load test architecture + graceful degradation plan.",
          stack: ["High Scale", "Edge Cache", "Architecture"],
        },
        {
          sub: "Post-Incident Canary Rollback",
          scenario: "Detect a 500 regression on `/checkout/confirm` via Sentry and roll back in <60 seconds.",
          deliverable: "Canary error-budget gate + automated rollback checklist.",
          stack: ["Canary Release", "Sentry", "SRE"],
        },
      ],
    },
  },
];

function getTierFromProjectNumber(projectNumber: number): {
  difficulty: "Easy" | "Intermediate" | "Advanced" | "Production";
  tierLabel: string;
  color: "acid" | "blue" | "orange" | "coral";
  bucket: "easy" | "intermediate" | "advanced" | "production";
  indexInTier: number;
} {
  if (projectNumber <= 10) {
    return {
      difficulty: "Easy",
      tierLabel: "Foundation (Projects 1–10)",
      color: "acid",
      bucket: "easy",
      indexInTier: projectNumber - 1,
    };
  }
  if (projectNumber <= 40) {
    return {
      difficulty: "Intermediate",
      tierLabel: "Growth (Projects 11–40)",
      color: "blue",
      bucket: "intermediate",
      indexInTier: projectNumber - 11,
    };
  }
  if (projectNumber <= 80) {
    return {
      difficulty: "Advanced",
      tierLabel: "Scale (Projects 41–80)",
      color: "orange",
      bucket: "advanced",
      indexInTier: projectNumber - 41,
    };
  }
  return {
    difficulty: "Production",
    tierLabel: "Production Architect (Projects 81–100)",
    color: "coral",
    bucket: "production",
    indexInTier: projectNumber - 81,
  };
}

export function getDetailedProjectSpec(projectNumber: number): DetailedProjectSpec {
  const num = Math.max(1, Math.min(100, projectNumber));
  const mission = DOMAIN_MISSIONS[(num - 1) % DOMAIN_MISSIONS.length];
  const tier = getTierFromProjectNumber(num);
  const tierCycle = Math.floor(tier.indexInTier / DOMAIN_MISSIONS.length);
  const bucketList = mission.tiers[tier.bucket];
  const picked = bucketList[tierCycle % bucketList.length];

  const coreLearningPrefix =
    tier.difficulty === "Easy"
      ? "Core Basics"
      : tier.difficulty === "Intermediate"
        ? "Real Feature Engineering"
        : tier.difficulty === "Advanced"
          ? "High-Scale & Security Mastery"
          : "Production Architect & SRE";

  return {
    projectNumber: num,
    baseTrackId: mission.id,
    name: `${mission.baseName}: ${picked.sub}`,
    subtitle: picked.sub,
    domain: mission.domain,
    coreLearning: `${coreLearningPrefix} (${picked.sub}): Learn how to ${picked.scenario.charAt(0).toLowerCase()}${picked.scenario.slice(1)}`,
    techStack: picked.stack,
    realWorldScenario: picked.scenario,
    keyDeliverable: picked.deliverable,
  };
}
