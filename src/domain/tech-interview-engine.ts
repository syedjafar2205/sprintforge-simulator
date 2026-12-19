import type { VisualTrackId } from "./visual-syllabus/types";

export type TechStackId =
  | "java_backend"
  | "python_ai"
  | "fullstack_js"
  | "data_sql"
  | "devops_sre";

export type CompanyTierId = "service_mnc" | "product_startup";

export interface TechInterviewRoundSpec {
  roundNumber: 1 | 2 | 3 | 4;
  title: string;
  focusLabel: string;
  prompt: string;
  requiredKeywords: string[];
  minWordCount: number;
  modelTakeaway: string;
  remedialLearnHref: string;
  linkedQuestionIds?: string[];
}

export interface TechStackBlueprint {
  id: TechStackId;
  label: string;
  academyTrack: VisualTrackId | "java" | "python" | "dsa";
  codingBankHint: string;
  roundsByTier: Record<CompanyTierId, TechInterviewRoundSpec[]>;
}

export const TECH_STACK_BLUEPRINTS: Record<TechStackId, TechStackBlueprint> = {
  java_backend: {
    id: "java_backend",
    label: "Java & Spring Boot",
    academyTrack: "java",
    codingBankHint: "120 Java + 120 SQL Coding Arena Questions",
    roundsByTier: {
      service_mnc: [
        {
          roundNumber: 1,
          title: "Round 1 · Core Java & Exception Bug",
          focusLabel: "HashMap, Equals/HashCode & Thread Safety",
          prompt:
            "A HashMap lookup suddenly returns null after storing custom `TenantKey` keys, AND two threads update `new HashMap()` simultaneously. Explain both root causes and fixes.",
          requiredKeywords: ["hashcode", "equals", "concurrenthashmap", "immutable", "final"],
          minWordCount: 18,
          modelTakeaway:
            "Custom HashMap keys must override BOTH `equals` & `hashCode` with immutable final fields; use `ConcurrentHashMap.computeIfAbsent` across threads.",
          remedialLearnHref: "/learn?track=java&phase=4",
        },
        {
          roundNumber: 2,
          title: "Round 2 · Coding & SQL Drill Readiness",
          focusLabel: "Java Collections + SQL Joins/Aggregation",
          prompt:
            "Summarize your approach for Two Sum (`HashMap`) AND preventing negative stock updates in SQL (`WHERE stock > 0`) before moving to live editor drills.",
          requiredKeywords: ["hashmap", "containskey", "where", "stock", "transaction"],
          minWordCount: 15,
          modelTakeaway:
            "Check `need = target - nums[i]` in HashMap for O(1) lookup (O(n) overall loop), and guard DB decrements atomically inside `UPDATE ... WHERE stock > 0`.",
          remedialLearnHref: "/challenges",
          linkedQuestionIds: ["iq-java-01", "iq-sql-18"],
        },
        {
          roundNumber: 3,
          title: "Round 3 · Spring Boot Architecture (LLD)",
          focusLabel: "@Valid Boundary + @RestControllerAdvice",
          prompt:
            "A Spring Boot `/checkout` controller crashes with 500 stack traces on negative quantity payloads and leaks internal SQL errors. How do you fix this cleanly?",
          requiredKeywords: ["valid", "400", "restcontrolleradvice", "dto", "exception"],
          minWordCount: 18,
          modelTakeaway:
            "Enforce `@Valid @RequestBody` Bean Validation on DTOs returning clean HTTP 400/422 and map domain exceptions cleanly in `@RestControllerAdvice`.",
          remedialLearnHref: "/learn?track=backend&phase=3",
        },
        {
          roundNumber: 4,
          title: "Round 4 · STAR Ownership Deep-Dive",
          focusLabel: "Situation · Action · Quantified Metric",
          prompt:
            "Describe a situation where you fixed a backend race condition, flaky test, or validation bug: explain the Situation, Action you wrote, and measurable Result (%, ms, or 0 defects).",
          requiredKeywords: ["situation", "fixed", "added", "result", "%", "test"],
          minWordCount: 22,
          modelTakeaway:
            "Anchor STAR stories with real metrics (e.g., cut P95 from 420ms -> 38ms, 0 duplicate charges across 500 parallel tests).",
          remedialLearnHref: "/learn?track=backend&phase=3",
        },
      ],
      product_startup: [
        {
          roundNumber: 1,
          title: "Round 1 · JVM Concurrency & GC Deep-Dive",
          focusLabel: "CompletableFuture, ReentrantLock & Pool Tuning",
          prompt:
            "Calling `CompletableFuture.supplyAsync()` without an executor starved the app under load while DB pools timed out. Why, and how do you fix it?",
          requiredKeywords: ["forkjoinpool", "executor", "timeout", "hikari", "pool"],
          minWordCount: 18,
          modelTakeaway:
            "Isolate blocking I/O onto bounded custom executors with `.orTimeout()`, size HikariCP carefully, and protect downstream APIs cleanly.",
          remedialLearnHref: "/learn?track=java&phase=5",
        },
        {
          roundNumber: 2,
          title: "Round 2 · Concurrency Coding + Outbox Drill",
          focusLabel: "Rate Limiter Lock Ordering + Outbox",
          prompt:
            "Explain how you build a deadlock-free `ReentrantLock` sliding-window limiter AND guarantee atomic DB + Kafka writes using the Transactional Outbox.",
          requiredKeywords: ["reentrantlock", "finally", "transactional", "outbox", "commit"],
          minWordCount: 18,
          modelTakeaway:
            "Always `lock.unlock()` in `finally`; save business entity + `OutboxEvent` inside one `@Transactional` DB commit rather than calling Kafka synchronously.",
          remedialLearnHref: "/challenges",
          linkedQuestionIds: ["iq-java-03", "iq-java-19"],
        },
        {
          roundNumber: 3,
          title: "Round 3 · HLD Flash-Sale & Idempotency",
          focusLabel: "Idempotency-Key + Optimistic @Version + Circuit Breaker",
          prompt:
            "Design a UPI payment + inventory checkout handling 3,000 RPS without double charges, overselling, or cascading gateway timeouts.",
          requiredKeywords: ["idempotency", "version", "retry", "circuit", "redis"],
          minWordCount: 22,
          modelTakeaway:
            "Enforce `Idempotency-Key` UNIQUE constraint + `@Version` optimistic retries + `CLOSED/OPEN/HALF_OPEN` circuit breaker + Redis token cache.",
          remedialLearnHref: "/learn?track=backend&phase=7",
        },
        {
          roundNumber: 4,
          title: "Round 4 · Production Trade-Off & Incident STAR",
          focusLabel: "Conflict Resolution & Postmortem",
          prompt:
            "Walk through a real incident or tight sprint trade-off (Situation, Action, Result metrics) showing how you chose correctness over quick hacks.",
          requiredKeywords: ["situation", "trade", "action", "result", "latency", "zero"],
          minWordCount: 22,
          modelTakeaway:
            "Show blameless incident leadership: immediate rollback/mitigation first, root-cause guard + CI regression test second, measured SLA recovery.",
          remedialLearnHref: "/learn?track=sysdesign&phase=9",
        },
      ],
    },
  },
  python_ai: {
    id: "python_ai",
    label: "Python, FastAPI & GenAI / RAG",
    academyTrack: "python",
    codingBankHint: "120 Python + 120 SQL Coding Arena Questions",
    roundsByTier: {
      service_mnc: [
        {
          roundNumber: 1,
          title: "Round 1 · Core Python & Async Pitfalls",
          focusLabel: "Mutable Defaults, Generators & Async Loop",
          prompt:
            "Why does `def add_item(x, items=[])` leak state across calls in FastAPI, and why does `time.sleep()` freeze async endpoints?",
          requiredKeywords: ["default", "none", "blocking", "asyncio", "event loop"],
          minWordCount: 16,
          modelTakeaway:
            "Never use mutable `[]`/`{}` defaults (`None` instead); replace sync `time.sleep`/`requests` with `await asyncio.sleep` / async clients.",
          remedialLearnHref: "/learn?track=python&phase=3",
        },
        {
          roundNumber: 2,
          title: "Round 2 · Live Python Coding Readiness",
          focusLabel: "Log Aggregation & Sliding Rate Limiter",
          prompt:
            "Describe your O(n) strategy to count ERROR logs per service safely AND rate-limit incoming timestamps with `collections.deque`.",
          requiredKeywords: ["dict", "deque", "popleft", "o(n)", "split"],
          minWordCount: 15,
          modelTakeaway:
            "Split structured logs cleanly with bounded splits and evict expired deque timestamps strictly in amortized O(1).",
          remedialLearnHref: "/challenges",
          linkedQuestionIds: ["iq-py-09", "iq-py-13"],
        },
        {
          roundNumber: 3,
          title: "Round 3 · Practical RAG Pipeline Design",
          focusLabel: "Chunk Overlap, Grounding & Pydantic Validation",
          prompt:
            "A campus helpdesk chatbot hallucinates fake scholarship deadlines and dumps raw prompt-injection emails. How do you fix chunking + guardrails?",
          requiredKeywords: ["chunk", "overlap", "citation", "pydantic", "injection"],
          minWordCount: 18,
          modelTakeaway:
            "Chunk with sentence/word overlap, cite retrieved doc IDs strictly, validate output with Pydantic schemas, and treat retrieved text as untrusted data.",
          remedialLearnHref: "/learn?track=llm&phase=2",
        },
        {
          roundNumber: 4,
          title: "Round 4 · STAR Ownership Deep-Dive",
          focusLabel: "Situation · Action · Quantified Metric",
          prompt:
            "Share a STAR example where you automated a tedious workflow, improved retrieval accuracy, or prevented a production data bug.",
          requiredKeywords: ["situation", "built", "result", "%", "cost"],
          minWordCount: 20,
          modelTakeaway:
            "Pair exact accuracy/cost numbers (e.g., cut inference cost 65% via caching or dropped hallucinations cleanly).",
          remedialLearnHref: "/learn?track=python&phase=5",
        },
      ],
      product_startup: [
        {
          roundNumber: 1,
          title: "Round 1 · Python Memory, GIL & Async Concurrency",
          focusLabel: "GIL vs Multiprocessing, Asyncio Semaphores & LRU",
          prompt:
            "Explain when Python `asyncio` improves throughput vs when CPU-bound ML embeddings block the GIL, and how `OrderedDict` powers O(1) LRU.",
          requiredKeywords: ["gil", "cpu", "asyncio", "semaphore", "ordereddict"],
          minWordCount: 18,
          modelTakeaway:
            "Asyncio speeds up I/O wait; offload CPU-bound workloads to worker processes cleanly while bounding concurrent fan-out with `asyncio.Semaphore`.",
          remedialLearnHref: "/learn?track=python&phase=5",
        },
        {
          roundNumber: 2,
          title: "Round 2 · Algorithmic Python + RAG Chunking",
          focusLabel: "LRU Cache Ops & Top-K / RAG Splitter",
          prompt:
            "Outline how you guarantee O(1) get/put in an LRU cache (evicting least recently used on overflow) and zero-duplicate chunk overlaps.",
          requiredKeywords: ["move_to_end", "capacity", "overlap", "o(1)", "evict"],
          minWordCount: 16,
          modelTakeaway:
            "Refresh keys cleanly on BOTH gets and updates, evicting head (`popitem(last=False)`) only when exceeding capacity > 0.",
          remedialLearnHref: "/challenges",
          linkedQuestionIds: ["iq-py-15", "iq-py-20"],
        },
        {
          roundNumber: 3,
          title: "Round 3 · Hybrid RAG & Semantic Cache HLD",
          focusLabel: "BM25 + Vector + Rerank + Model Routing",
          prompt:
            "Design a ₹0-budget production AI support assistant handling 5,000 queries/hour with sub-second FAQs, grounded citations, and regression evals.",
          requiredKeywords: ["hybrid", "cache", "rerank", "eval", "route"],
          minWordCount: 20,
          modelTakeaway:
            "Put exact/FAQ cache first, route trivial intent to small fast models, fuse BM25+vector retrieval with RRF, and gate prompts via golden eval sets.",
          remedialLearnHref: "/learn?track=llm&phase=2",
        },
        {
          roundNumber: 4,
          title: "Round 4 · High-Ownership STAR Deep-Dive",
          focusLabel: "Debugging, Measurement & Business Result",
          prompt:
            "Walk through debugging a subtle latency spike or accuracy drop in Python/AI (Situation, Action, Result metrics).",
          requiredKeywords: ["situation", "measured", "fixed", "result", "ms"],
          minWordCount: 22,
          modelTakeaway:
            "Focus on measurable telemetry improvements (P95 latency drop, recall lift, zero silent fallback failures).",
          remedialLearnHref: "/learn?track=llm&phase=3",
        },
      ],
    },
  },
  fullstack_js: {
    id: "fullstack_js",
    label: "Full-Stack JS, React & Next.js",
    academyTrack: "js_react",
    codingBankHint: "30 OA Judges + 360 Coding Arena Qs (120 Py / 120 Java / 120 SQL)",
    roundsByTier: {
      service_mnc: [
        {
          roundNumber: 1,
          title: "Round 1 · React Hooks & Closure Bug Hunt",
          focusLabel: "useEffect Races, Keys & Controlled Inputs",
          prompt:
            "A search input triggers API fetches on every keystroke, and slow older responses overwrite newer search results. Also clicking Pay twice submits twice. How do you fix both?",
          requiredKeywords: ["abortcontroller", "debounce", "disabled", "cleanup", "race"],
          minWordCount: 16,
          modelTakeaway:
            "Cancel stale fetches via `AbortController` in `useEffect` cleanup + debounce input, and lock submit buttons while async request is pending.",
          remedialLearnHref: "/learn?track=js_react&phase=1",
        },
        {
          roundNumber: 2,
          title: "Round 2 · State & DSA Coding Check",
          focusLabel: "Sliding Window, Bracket Stack & Two Pointers",
          prompt:
            "Explain how you maintain O(n) sliding window uniqueness and why mutating React state arrays with `.push()` breaks UI re-renders.",
          requiredKeywords: ["immutable", "spread", "window", "reference", "o(n)"],
          minWordCount: 15,
          modelTakeaway:
            "React compares references via `Object.is`; always return new arrays/objects cleanly while running O(n) window/pointer logic.",
          remedialLearnHref: "/playground",
          linkedQuestionIds: ["iq-py-02", "iq-py-03"],
        },
        {
          roundNumber: 3,
          title: "Round 3 · App Security & Bundle Optimization",
          focusLabel: "Code Splitting, XSS & CSRF Cookies",
          prompt:
            "Your `/learn` Next.js page bloated to 289 kB JS and user bio rendering allows `<img onerror=...>`. How do you fix BOTH performance and XSS?",
          requiredKeywords: ["import(", "lazy", "escape", "httponly", "csp"],
          minWordCount: 18,
          modelTakeaway:
            "Use dynamic `import()` code-splitting per track + React auto-escaping (never raw HTML without sanitization) + `HttpOnly` signed cookies & CSP.",
          remedialLearnHref: "/learn?track=js_react&phase=5",
        },
        {
          roundNumber: 4,
          title: "Round 4 · STAR Ownership Deep-Dive",
          focusLabel: "Frontend Quality & Accessibility Result",
          prompt:
            "Describe fixing a layout shift, bundle bloat, or mobile responsiveness issue across viewports (Situation, Action, measurable Result).",
          requiredKeywords: ["situation", "fixed", "mobile", "result", "%"],
          minWordCount: 20,
          modelTakeaway:
            "Cite concrete Web Vitals/mobile metrics (0px horizontal overflow, CLS 0.00, 60% bundle drop).",
          remedialLearnHref: "/learn?track=js_react&phase=4",
        },
      ],
      product_startup: [
        {
          roundNumber: 1,
          title: "Round 1 · Browser Event Loop, INP & Hydration",
          focusLabel: "Microtasks, Server/Client Boundaries & Re-renders",
          prompt:
            "Distinguish microtasks vs macrotasks in JS, explain Next.js RSC hydration mismatch causes, and how to debug a slow INP interaction (>200ms).",
          requiredKeywords: ["microtask", "promise", "hydration", "transition", "memo"],
          minWordCount: 18,
          modelTakeaway:
            "Promise callbacks drain the microtask queue before rendering; keep date/window state deterministic across SSR and use `startTransition` for heavy filters.",
          remedialLearnHref: "/learn?track=js_react&phase=1",
        },
        {
          roundNumber: 2,
          title: "Round 2 · Full-Stack Data & Algorithm Readiness",
          focusLabel: "Normalized State + Rate Limiter + Pagination",
          prompt:
            "Explain how you prevent N+1 API requests cleanly on a feed UI and implement cursor pagination without skipping rows.",
          requiredKeywords: ["cursor", "index", "batch", "cache", "stale"],
          minWordCount: 16,
          modelTakeaway:
            "Use keyset cursor `(created_at, id)` queries cleanly instead of high-OFFSET scans, paired with stale-while-revalidate caching.",
          remedialLearnHref: "/challenges",
          linkedQuestionIds: ["iq-py-09", "iq-py-89"],
        },
        {
          roundNumber: 3,
          title: "Round 3 · Real-Time Collaborative Canvas HLD",
          focusLabel: "Optimistic UI + Idempotency + Scale",
          prompt:
            "Architect an optimistic multi-user Kanban sprint board serving 3,000 students concurrently without overwriting each other's updates in Postgres.",
          requiredKeywords: ["row", "optimistic", "upsert", "version", "conflict"],
          minWordCount: 18,
          modelTakeaway:
            "Replace full JSON blob writes with row-level `UNNEST` upserts / optimistic version predicates and reconcile optimistic local UI cleanly.",
          remedialLearnHref: "/learn?track=sysdesign&phase=3",
        },
        {
          roundNumber: 4,
          title: "Round 4 · STAR Ownership Deep-Dive",
          focusLabel: "Zero-Downtime Ship & Telemetry",
          prompt:
            "Share a Situation -> Action -> Result story where you eliminated flakiness, sped up builds, or caught a subtle UI/API contract bug.",
          requiredKeywords: ["situation", "action", "result", "zero", "verified"],
          minWordCount: 22,
          modelTakeaway:
            "Quantify before/after impact clearly (test reliability 100%, 0 regressions in production).",
          remedialLearnHref: "/learn?track=devops&phase=7",
        },
      ],
    },
  },
  data_sql: {
    id: "data_sql",
    label: "SQL, PostgreSQL & Data Engineering",
    academyTrack: "sql",
    codingBankHint: "120 Real-Time SQL + 120 Python Questions",
    roundsByTier: {
      service_mnc: [
        {
          roundNumber: 1,
          title: "Round 1 · SQL Execution Order & Join Traps",
          focusLabel: "WHERE vs HAVING + LEFT JOIN ON Trap",
          prompt:
            "Explain the exact SQL execution order (`FROM -> WHERE -> GROUP BY -> HAVING -> SELECT`) and why `WHERE o.status='paid'` breaks `LEFT JOIN`.",
          requiredKeywords: ["from", "where", "having", "left join", "null"],
          minWordCount: 16,
          modelTakeaway:
            "Because `WHERE` runs after `JOIN`, filtering right-table values inside `WHERE` discards NULL rows created for unmatched left rows.",
          remedialLearnHref: "/learn?track=sql&phase=2",
        },
        {
          roundNumber: 2,
          title: "Round 2 · Live SQL Sandbox Drill Check",
          focusLabel: "Repeat Buyers HAVING + Anti-Join IS NULL",
          prompt:
            "Write mentally or test in `/playground`: how to isolate unordered SKUs AND catch users with `COUNT(*) > 1` orders.",
          requiredKeywords: ["left join", "is null", "group by", "having", "count"],
          minWordCount: 15,
          modelTakeaway:
            "`LEFT JOIN ... WHERE right.id IS NULL` isolates missing children cleanly; `HAVING COUNT(*) > 1` catches duplicates after grouping.",
          remedialLearnHref: "/challenges",
          linkedQuestionIds: ["iq-sql-02", "iq-sql-03"],
        },
        {
          roundNumber: 3,
          title: "Round 3 · Indexing & Paise Schema Design",
          focusLabel: "B-Tree Column Order & Integer Money",
          prompt:
            "Your dashboard query filters `WHERE tenant_id = $1 AND status = 'paid' ORDER BY total_paise DESC`. What index order fixes the slow Seq Scan, and why integer paise?",
          requiredKeywords: ["composite", "tenant_id", "equality", "integer", "paise"],
          minWordCount: 18,
          modelTakeaway:
            "Composite `(tenant_id, status, total_paise DESC)` leads with equality columns; integer minor units eliminate floating-point rounding bugs.",
          remedialLearnHref: "/learn?track=sql&phase=7",
        },
        {
          roundNumber: 4,
          title: "Round 4 · STAR Ownership Deep-Dive",
          focusLabel: "Query Latency / Data Integrity Win",
          prompt:
            "Describe a slow report, N+1 loop, or schema bug you fixed (Situation, Action, measurable Result like latency ms or CPU drop).",
          requiredKeywords: ["situation", "index", "result", "ms", "fixed"],
          minWordCount: 20,
          modelTakeaway:
            "Show exact `EXPLAIN ANALYZE` before/after latency improvement cleanly.",
          remedialLearnHref: "/learn?track=sql&phase=7",
        },
      ],
      product_startup: [
        {
          roundNumber: 1,
          title: "Round 1 · Concurrency, MVCC & Lock Contention",
          focusLabel: "Row-Level UNNEST vs Blob Overwrite + MVCC",
          prompt:
            "3,000 students saving concurrently into 1 JSON blob overwrite each other and bloat dead tuples. How does normalized Postgres + `UNNEST` batching fix this?",
          requiredKeywords: ["row", "unnest", "upsert", "lock", "mvcc"],
          minWordCount: 18,
          modelTakeaway:
            "Normalized row-level tables with `ON CONFLICT DO UPDATE` eliminate lost-update overwrites and scale cleanly with targeted indexes.",
          remedialLearnHref: "/learn?track=sql&phase=8",
        },
        {
          roundNumber: 2,
          title: "Round 2 · Window Analytics & Conditional Update",
          focusLabel: "ROW_NUMBER / DENSE_RANK / LAG + Atomic Stock Guard",
          prompt:
            "Explain how window functions (`ROW_NUMBER()`, `DENSE_RANK()`, `LAG()` with `OVER (...)`) compute top-N per group without collapsing rows, AND how `UPDATE products SET stock = stock - 1 WHERE id = $1 AND stock > 0` guarantees zero negative inventory under concurrency.",
          requiredKeywords: ["over", "row_number", "atomic", "where", "row lock"],
          minWordCount: 16,
          modelTakeaway:
            "`ROW_NUMBER()` / `DENSE_RANK()` / `LAG()` with `OVER (PARTITION BY ... ORDER BY ...)` preserve every row for ranking and period comparisons; Postgres row-level write locks re-evaluate `WHERE stock > 0` on committed state cleanly without race conditions.",
          remedialLearnHref: "/challenges",
          linkedQuestionIds: ["iq-sql-09", "iq-sql-18"],
        },
        {
          roundNumber: 3,
          title: "Round 3 · Zero-Downtime Migration & Pool Sizing",
          focusLabel: "CONCURRENTLY Index + PgBouncer + Expand/Contract",
          prompt:
            "You need to add a composite index and rename a column on a 50M-row orders table while 2,000 RPS writes run live. How do you deploy safely?",
          requiredKeywords: ["concurrently", "backfill", "nullable", "pool", "lock"],
          minWordCount: 18,
          modelTakeaway:
            "`CREATE INDEX CONCURRENTLY` avoids table write locks; expand-backfill-switch-contract keeps both app versions working seamlessly.",
          remedialLearnHref: "/learn?track=sql&phase=8",
        },
        {
          roundNumber: 4,
          title: "Round 4 · STAR Ownership Deep-Dive",
          focusLabel: "Production DB Scaling Story",
          prompt:
            "Walk through resolving DB pool saturation or migration deadlock (Situation, Action, quantified Result).",
          requiredKeywords: ["situation", "action", "result", "pool", "%"],
          minWordCount: 22,
          modelTakeaway:
            "Highlight query scoping, pool tuning, and concrete P99 / error-rate impact.",
          remedialLearnHref: "/learn?track=sql&phase=8",
        },
      ],
    },
  },
  devops_sre: {
    id: "devops_sre",
    label: "Cloud, Docker, CI/CD & DevOps SRE",
    academyTrack: "devops",
    codingBankHint: "120 Python Automation + 120 SQL Audit Queries",
    roundsByTier: {
      service_mnc: [
        {
          roundNumber: 1,
          title: "Round 1 · Linux Signals, Ports & TLS Basics",
          focusLabel: "SIGTERM vs SIGKILL, Reverse Proxy & Healthchecks",
          prompt:
            "During rolling deploy, active user requests get `502 Bad Gateway` for 5 seconds. Why does ignoring `SIGTERM` or missing readiness probes cause this?",
          requiredKeywords: ["sigterm", "graceful", "readiness", "drain", "502"],
          minWordCount: 16,
          modelTakeaway:
            "Trap `SIGTERM` cleanly, fail readiness immediately so load balancers stop new traffic, and drain in-flight HTTP requests before exit.",
          remedialLearnHref: "/learn?track=devops&phase=4",
        },
        {
          roundNumber: 2,
          title: "Round 2 · Automation Scripting & Error Triage",
          focusLabel: "Log Parsing & Retry Backoff Scripting",
          prompt:
            "Describe how you tally 5xx service errors from log streams and cap webhook retry delays safely without hammering recovering servers.",
          requiredKeywords: ["exponential", "cap", "jitter", "error", "parse"],
          minWordCount: 15,
          modelTakeaway:
            "Use bounded exponential backoff + jitter and structured JSON logs grouped by correlation/service keys.",
          remedialLearnHref: "/challenges",
          linkedQuestionIds: ["iq-py-13", "iq-py-14"],
        },
        {
          roundNumber: 3,
          title: "Round 3 · Multi-Stage Docker & CI Security",
          focusLabel: "Non-Root Container, Layer Caching & Secrets",
          prompt:
            "A Docker image weighs 1.4GB, runs as root, and leaked an API token into build layer history. Fix all three cleanly.",
          requiredKeywords: ["multi-stage", "non-root", "user", "cache", "secret"],
          minWordCount: 18,
          modelTakeaway:
            "Copy only compiled artifacts into distroless/alpine runtime stage as non-root `USER`, copy lockfiles first, and inject runtime secrets via env/mount—never `COPY .env`.",
          remedialLearnHref: "/learn?track=devops&phase=4",
        },
        {
          roundNumber: 4,
          title: "Round 4 · STAR Incident Ownership",
          focusLabel: "Calm First-5-Minutes Outage Triage",
          prompt:
            "Tell a Situation -> Action -> Result story about diagnosing a failed deploy, env misconfig, or healthcheck outage cleanly.",
          requiredKeywords: ["situation", "rollback", "logs", "result", "uptime"],
          minWordCount: 20,
          modelTakeaway:
            "Demonstrate calm rollback-first discipline paired with automated CI guards afterward.",
          remedialLearnHref: "/learn?track=devops&phase=7",
        },
      ],
      product_startup: [
        {
          roundNumber: 1,
          title: "Round 1 · K8s Autoscaling, OOMKills & P99",
          focusLabel: "Limits vs Requests, Liveness vs Readiness & Tail Latency",
          prompt:
            "Pods keep `OOMKilled (Exit 137)` silently during peak traffic while `/health` triggers unnecessary restart storms. How do you configure probes & resources?",
          requiredKeywords: ["readiness", "liveness", "memory", "request", "limit"],
          minWordCount: 18,
          modelTakeaway:
            "Keep liveness lightweight (never query slow DB inside liveness!), use readiness for dependency health, and match memory limits/requests to Node/JVM heap headroom.",
          remedialLearnHref: "/learn?track=devops&phase=4",
        },
        {
          roundNumber: 2,
          title: "Round 2 · SRE Script & Ledger Audit Check",
          focusLabel: "DAG Dependency Cycle Check + Log Parse",
          prompt:
            "Explain how topological Kahn BFS detects circular pipeline dependencies before deployments run and why SLIs beat averages.",
          requiredKeywords: ["indegree", "cycle", "p99", "sli", "slo"],
          minWordCount: 16,
          modelTakeaway:
            "Kahn's BFS catches circular DAG steps statically; P99 latency SLIs expose tail pain hidden by smooth averages.",
          remedialLearnHref: "/challenges",
          linkedQuestionIds: ["iq-py-18", "iq-py-13"],
        },
        {
          roundNumber: 3,
          title: "Round 3 · Multi-Region Zero-Downtime Release HLD",
          focusLabel: "Canary Rollout + Error Budget + Automated Rollback",
          prompt:
            "Design a CI/CD -> Canary rollout pipeline serving 3,000 college students safely at ₹0 wasted cloud spend with automatic rollback on 5xx spikes.",
          requiredKeywords: ["canary", "rollback", "error budget", "healthcheck", "trace"],
          minWordCount: 20,
          modelTakeaway:
            "Gate merges on `tsc + vitest + next build`, ship 5% canary traffic watching 5xx & P95 thresholds, and auto-abort cleanly on error-budget burn.",
          remedialLearnHref: "/learn?track=devops&phase=2",
        },
        {
          roundNumber: 4,
          title: "Round 4 · Blameless Postmortem STAR",
          focusLabel: "Root Cause -> Guardrails -> Measured Recovery",
          prompt:
            "Walk through a real incident postmortem (Situation, Action, Result metrics) turning human error into an automated platform check.",
          requiredKeywords: ["situation", "postmortem", "automated", "result", "mttr"],
          minWordCount: 22,
          modelTakeaway:
            "Show blameless systems thinking: reduce MTTR permanently via automated pipeline/runbook guards.",
          remedialLearnHref: "/learn?track=devops&phase=7",
        },
      ],
    },
  },
};

export interface TechInterviewEvaluation {
  overallReadinessPct: number;
  verdict: string;
  roundResults: Array<{
    roundNumber: 1 | 2 | 3 | 4;
    title: string;
    scorePct: number;
    passed: boolean;
    matchedKeywords: string[];
    missingKeywords: string[];
    modelTakeaway: string;
    remedialLearnHref: string;
  }>;
  weakLinks: Array<{ label: string; href: string }>;
}

export function evaluateTechInterviewSession(
  rounds: TechInterviewRoundSpec[],
  answersByRound: Record<number, string>
): TechInterviewEvaluation {
  const roundResults = rounds.map((r) => {
    const raw = (answersByRound[r.roundNumber] ?? "").trim();
    const lower = raw.toLowerCase();
    const wordCount = raw ? raw.split(/\s+/).length : 0;

    const matchedKeywords = r.requiredKeywords.filter((kw) => lower.includes(kw));
    const missingKeywords = r.requiredKeywords.filter((kw) => !lower.includes(kw));

    const keywordRatio =
      r.requiredKeywords.length > 0
        ? matchedKeywords.length / r.requiredKeywords.length
        : 1;
    const depthBonus = wordCount >= r.minWordCount ? 0.25 : (wordCount / r.minWordCount) * 0.25;
    const rawScore = Math.min(100, Math.round((keywordRatio * 0.75 + depthBonus) * 100));
    const scorePct = raw.length < 15 ? 0 : rawScore;
    const passed = scorePct >= 65;

    return {
      roundNumber: r.roundNumber,
      title: r.title,
      scorePct,
      passed,
      matchedKeywords,
      missingKeywords,
      modelTakeaway: r.modelTakeaway,
      remedialLearnHref: r.remedialLearnHref,
    };
  });

  const overallReadinessPct =
    roundResults.length > 0
      ? Math.round(
          roundResults.reduce((sum, r) => sum + r.scorePct, 0) /
            roundResults.length
        )
      : 0;

  const weakLinks = roundResults
    .filter((r) => !r.passed)
    .map((r) => ({
      label: `Fix ${r.title} (${r.scorePct}%)`,
      href: r.remedialLearnHref,
    }));

  const verdict =
    overallReadinessPct >= 80
      ? "Interview Ready ✓ (Strong Multi-Round Signal)"
      : overallReadinessPct >= 60
        ? "Close! Polish Missing Architecture/Metric Keywords"
        : "Needs Focused Prep (Review Weak Links Below)";

  return {
    overallReadinessPct,
    verdict,
    roundResults,
    weakLinks,
  };
}
