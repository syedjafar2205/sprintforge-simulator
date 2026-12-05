export type AcademyTrackId =
  | "java"
  | "python"
  | "sql"
  | "js_react"
  | "ml"
  | "llm"
  | "tools";

export interface AcademyTopic {
  id: string;
  phaseNumber: number;
  title: string;
  kidAnalogy: string;
  studyNotes: string[];
  blueprintLayers: Array<{ layer: string; component: string; detail: string }>;
  visualSteps: Array<{ box: string; note: string }>;
  simpleExample: { title: string; code: string; output: string };
  realWorldExample: { title: string; code: string; output: string };
  whereUsedInRealProjects: string[];
  starterCode: string;
  nextLineHints: string[];
  expectedOutput: string;
  checkKeywords: string[];
}

export interface AcademyPhase {
  phaseNumber: number;
  title: string;
  topics: AcademyTopic[];
}

export interface AcademyTrack {
  id: AcademyTrackId;
  name: string;
  tagline: string;
  color: "orange" | "blue" | "mint" | "lavender" | "yellow" | "pink" | "acid";
  phases: AcademyPhase[];
}

const PHASE_SYLLABUS: Record<
  AcademyTrackId,
  Array<{
    phaseTitle: string;
    topics: Array<{ name: string; analogy: string; code: string; out: string; realUse: string; kw: string[] }>;
  }>
> = {
  java: [
    {
      phaseTitle: "Phase 1: Foundations & Variables",
      topics: [
        { name: "What is Java & Variables", analogy: "Java is a programming language used by big companies (like Amazon, Flipkart, and banks) to build fast, crash-free backend apps. Think of Java as a strict, super-organized school teacher who checks every spelling mistake before your work runs. Inside Java, a Variable is a labeled lunchbox that stores one piece of data—like a word (String), a whole number (int), or true/false (boolean).", code: `String item = "Keyboard";\nint stock = 10;\nSystem.out.println(item + ": " + stock);`, out: "Keyboard: 10", realUse: "storing product names, stock counts, and prices in ShopFast", kw: ["string", "int", "system.out.println"] },
        { name: "Data Types & Integer Paise", analogy: "Store money in integer paise (1050) instead of decimals so ₹0.01 never gets lost.", code: `int pricePaise = 49900;\nSystem.out.println(pricePaise);`, out: "49900", realUse: "Used in FinTrack UPI Wallet to prevent rounding bugs.", kw: ["int", "system.out.println"] },
        { name: "Operators & Math", analogy: "Operators (+, -, *, /, %) let Java calculate totals and discounts like a calculator.", code: `int total = 1000;\nint finalAmt = total - (total * 20 / 100);\nSystem.out.println(finalAmt);`, out: "800", realUse: "Calculates coupon discounts at checkout.", kw: ["int", "system.out.println"] },
        { name: "Strings & Formatting", analogy: "Strings are chains of letters; `.trim()` cleans extra spaces from user inputs.", code: `String code = "  save20  ".trim().toUpperCase();\nSystem.out.println(code);`, out: "SAVE20", realUse: "Normalizes coupon codes typed by mobile users.", kw: ["string", "trim"] },
      ],
    },
    {
      phaseTitle: "Phase 2: Control Flow & Loops",
      topics: [
        { name: "If / Else Conditions", analogy: "If/Else is a traffic light: IF green -> go, ELSE -> stop.", code: `int stock = 0;\nif (stock == 0) System.out.println("Out of Stock");`, out: "Out of Stock", realUse: "Blocks checkout when inventory reaches 0.", kw: ["if", "system.out.println"] },
        { name: "Switch Expressions", analogy: "Switch is a vending machine button: press 1, 2, or 3 to get the matching item.", code: `String status = "P0";\nSystem.out.println(status.equals("P0") ? "Urgent" : "Normal");`, out: "Urgent", realUse: "Routes P0/P1 Jira bugs by priority.", kw: ["string", "system.out.println"] },
        { name: "For & While Loops", analogy: "A Loop repeats an action for every item in a shopping cart.", code: `int[] prices = {100, 200, 300};\nint sum = 0;\nfor (int p : prices) sum += p;\nSystem.out.println(sum);`, out: "600", realUse: "Sums cart line items in Checkout APIs.", kw: ["for", "system.out.println"] },
        { name: "Methods & Clean Functions", analogy: "A Method is a reusable recipe you can call anytime without rewriting steps.", code: `static int add(int a, int b) { return a + b; }\nSystem.out.println(add(10, 20));`, out: "30", realUse: "Keeps business logic modular and unit-testable.", kw: ["return", "int"] },
      ],
    },
    {
      phaseTitle: "Phase 3: Object-Oriented Programming (OOP)",
      topics: [
        { name: "Classes & Objects", analogy: "A Class is a cookie cutter; Objects are the cookies baked from it.", code: `class Product { String name = "Mouse"; }\nSystem.out.println(new Product().name);`, out: "Mouse", realUse: "Models Users, Products, and Orders in backend services.", kw: ["class", "new"] },
        { name: "Constructors & Encapsulation", analogy: "Private fields + getters protect data like a locked safe.", code: `class User { private String email; User(String e) { email = e; } }`, out: "User created", realUse: "Prevents accidental mutation of user IDs and balances.", kw: ["class", "private"] },
        { name: "Interfaces & Polymorphism", analogy: "A USB-C port is an Interface: any charger (Samsung, Apple) works if it fits.", code: `interface Payment { boolean pay(int paise); }`, out: "Payment interface ready", realUse: "Supports UPI, Card, and Wallet with one checkout flow.", kw: ["interface"] },
        { name: "Inheritance vs Composition", analogy: "Composition means building a car out of parts (Engine + Wheels) instead of rigid family trees.", code: `class OrderService { private final Payment gateway; }`, out: "OrderService composed", realUse: "Standard MNC pattern for Spring Boot services.", kw: ["class"] },
      ],
    },
    {
      phaseTitle: "Phase 4: Collections & Generics",
      topics: [
        { name: "ArrayList & LinkedList", analogy: "ArrayList is an expandable shelf where you can keep adding items.", code: `List<String> tags = List.of("P0", "BUG");\nSystem.out.println(tags.size());`, out: "2", realUse: "Stores story acceptance criteria and cart items.", kw: ["list"] },
        { name: "HashMap (O(1) Lookup)", analogy: "HashMap is a phonebook: give a key, get the value instantly.", code: `Map<String, Integer> map = Map.of("SAVE20", 20);\nSystem.out.println(map.get("SAVE20"));`, out: "20", realUse: "In-memory cache for coupon codes & feature flags.", kw: ["map"] },
        { name: "HashSet & Deduplication", analogy: "A Set is a club guestlist that automatically ignores duplicate names.", code: `Set<String> roles = Set.of("PO", "DEV", "QA");\nSystem.out.println(roles.contains("QA"));`, out: "true", realUse: "Tracks unique completed roles per student.", kw: ["set"] },
        { name: "Streams & Lambdas", analogy: "Streams are an assembly line: filter -> map -> collect.", code: `List<Integer> nums = List.of(1, 2, 3).stream().map(n -> n * 2).toList();`, out: "[2, 4, 6]", realUse: "Filters active in-stock products cleanly.", kw: ["stream", "map"] },
      ],
    },
    {
      phaseTitle: "Phase 5: Exceptions & Null Safety",
      topics: [
        { name: "Try / Catch / Finally", analogy: "Try/Catch is a safety net under a circus trapeze artist.", code: `try { int x = 10 / 0; } catch (Exception e) { System.out.println("Handled!"); }`, out: "Handled!", realUse: "Prevents 500 crashes when external APIs fail.", kw: ["try", "catch"] },
        { name: "Custom Business Exceptions", analogy: "Throwing `OutOfStockException` tells the caller the exact reason something failed.", code: `if (stock <= 0) throw new IllegalArgumentException("Out of stock");`, out: "HTTP 400: Out of stock", realUse: "Maps cleanly to HTTP 400 / 409 responses.", kw: ["throw", "if"] },
        { name: "Optional<T> vs NullPointerException", analogy: "Optional is a gift box that clearly says 'might be empty' so you check first.", code: `Optional<String> code = Optional.ofNullable(null);\nSystem.out.println(code.orElse("NONE"));`, out: "NONE", realUse: "Eliminates NullPointerException in Sentry logs.", kw: ["optional"] },
        { name: "Input Validation Guards", analogy: "A security guard at the door checks IDs before letting anyone inside.", code: `if (email == null || !email.contains("@")) throw new IllegalArgumentException("Bad email");`, out: "Validated!", realUse: "Protects every REST endpoint boundary.", kw: ["if", "throw"] },
      ],
    },
    {
      phaseTitle: "Phase 6: Spring Boot & REST APIs",
      topics: [
        { name: "@RestController & Routes", analogy: "Controller is the restaurant waiter taking HTTP requests and returning JSON.", code: `@GetMapping("/api/products") public List<String> list() { return List.of("A"); }`, out: "200 OK [\"A\"]", realUse: "Powers all backend endpoints in MNC microservices.", kw: ["getmapping", "public"] },
        { name: "DTOs & @Valid", analogy: "DTO is a form with strict rules so messy data never reaches your DB.", code: `record OrderReq(@Min(1) int qty, @NotBlank String itemId) {}`, out: "400 on qty=0", realUse: "Rejects invalid checkout requests automatically.", kw: ["record", "int"] },
        { name: "HTTP Status Codes (200/201/400/404/409)", analogy: "Status codes are traffic signals telling the Frontend what happened.", code: `return ResponseEntity.status(404).body("Product not found");`, out: "404 Not Found", realUse: "Tested in Postman & Playwright every sprint.", kw: ["404", "return"] },
        { name: "Dependency Injection", analogy: "Spring hands your class the tools it needs instead of building them manually.", code: `public OrderController(OrderService svc) { this.svc = svc; }`, out: "Injected cleanly", realUse: "Makes services easy to mock in JUnit tests.", kw: ["public"] },
      ],
    },
    {
      phaseTitle: "Phase 7: JPA, Databases & Transactions",
      topics: [
        { name: "JPA Entities & Repositories", analogy: "JPA maps a Java class straight to a PostgreSQL table.", code: `public interface ProductRepo extends JpaRepository<Product, UUID> {}`, out: "CRUD ready", realUse: "Saves hours of boilerplate SQL in Spring Boot.", kw: ["interface", "extends"] },
        { name: "@Transactional Rollback", analogy: "All-or-nothing: if payment fails, stock deduction is undone automatically.", code: `@Transactional public void checkout() { deductStock(); chargeCard(); }`, out: "Atomic commit/rollback", realUse: "Prevents charging a user when order creation fails.", kw: ["transactional"] },
        { name: "N+1 Query Problem", analogy: "Fetching 100 orders then running 100 extra queries for users is slow; JOIN FETCH does it in 1.", code: `@Query("SELECT o FROM Order o JOIN FETCH o.user")`, out: "1 query instead of 101", realUse: "Fixes slow API endpoints in Sprint 5.", kw: ["select", "join"] },
        { name: "Connection Pooling (HikariCP)", analogy: "Reusing open DB connections is like keeping taxis waiting outside instead of building a car per trip.", code: `spring.datasource.hikari.maximum-pool-size=20`, out: "Pool configured", realUse: "Prevents DB connection exhaustion under load.", kw: ["pool"] },
      ],
    },
    {
      phaseTitle: "Phase 8: Testing (JUnit 5 & Mockito)",
      topics: [
        { name: "Unit Testing with JUnit 5", analogy: "Unit tests are automated inspectors checking every function after each change.", code: `@Test void appliesDiscount() { assertEquals(800, calc(1000, 20)); }`, out: "1/1 Passed", realUse: "Required in GitHub Actions CI before merging PRs.", kw: ["test", "assertequals"] },
        { name: "Mocking External APIs (Mockito)", analogy: "Mocking swaps a real payment gateway for a pretend one during fast tests.", code: `when(gateway.charge(100)).thenReturn(true);`, out: "Mocked cleanly", realUse: "Tests payment timeouts without spending real money.", kw: ["when", "thenreturn"] },
        { name: "Integration Testing (@SpringBootTest)", analogy: "Tests the real Controller -> Service -> DB pipeline end-to-end.", code: `mockMvc.perform(get("/api/products")).andExpect(status().isOk());`, out: "200 OK verified", realUse: "Catches broken routes before staging deploy.", kw: ["mockmvc", "get"] },
        { name: "Edge-Case & Boundary Tests", analogy: "Testing 0, -1, and null catches 80% of production bugs.", code: `assertThrows(IllegalArgumentException.class, () -> calc(-5));`, out: "Boundary verified", realUse: "Matches Manual/Auto QA acceptance criteria.", kw: ["assertthrows"] },
      ],
    },
    {
      phaseTitle: "Phase 9: Concurrency, Caching & Security",
      topics: [
        { name: "Idempotency Keys", analogy: "Gives each payment a unique receipt ID so double-clicks never charge twice.", code: `if (seenKeys.contains(key)) return cachedResponse;`, out: "Duplicate blocked", realUse: "Critical for UPI & card payment APIs.", kw: ["if", "return"] },
        { name: "Redis Caching", analogy: "Keep popular answers on a sticky note on your desk instead of walking to the archive.", code: `redisTemplate.opsForValue().set("catalog", json, 60, SECONDS);`, out: "Cached for 60s", realUse: "Cuts DB load by 90% during flash sales.", kw: ["redis", "60"] },
        { name: "Spring Security & JWT", analogy: "JWT is a stamped festival wristband proving who you are on every request.", code: `http.authorizeHttpRequests(a -> a.requestMatchers("/api/admin/**").hasRole("ADMIN"));`, out: "RBAC enforced", realUse: "Stops IDOR & unauthorized admin access.", kw: ["hasrole"] },
        { name: "Rate Limiting", analogy: "A bouncer limiting each person to 60 requests per minute.", code: `if (bucket.tryConsume(1)) return allow(); else return status(429);`, out: "429 Too Many Requests", realUse: "Protects login/OTP endpoints from brute force.", kw: ["429", "if"] },
      ],
    },
    {
      phaseTitle: "Phase 10: Production, Observability & Interviews",
      topics: [
        { name: "Structured Logging & Trace IDs", analogy: "Putting a tracking number on every log line lets you trace 1 request across 5 servers.", code: `MDC.put("traceId", requestId); log.info("Checkout started");`, out: "traceId=req_99 Checkout started", realUse: "Used in Datadog/Sentry during P0 incidents.", kw: ["log", "traceid"] },
        { name: "Health Probes (/actuator/health)", analogy: "A heartbeat monitor telling Kubernetes/Docker if your app is alive.", code: `management.endpoint.health.show-details=always`, out: "{\"status\":\"UP\"}", realUse: "Verified by DevOps & Prod SRE before release.", kw: ["health"] },
        { name: "Graceful Shutdown", analogy: "Finish serving current customers before locking the shop doors.", code: `server.shutdown=graceful`, out: "Zero dropped requests", realUse: "Enables zero-downtime deployments.", kw: ["graceful"] },
        { name: "Java System Design Interview Mastery", analogy: "Combine Controller + Cache + DB + Queue cleanly on a whiteboard.", code: `// Client -> Gateway (Rate Limit) -> Service -> Redis -> Postgres`, out: "Architecture ready", realUse: "Helps you crack ₹6–18 LPA backend interviews!", kw: ["redis", "postgres"] },
      ],
    },
  ],
  python: [],
  sql: [],
  js_react: [],
  ml: [],
  llm: [],
  tools: [],
};

const PHASE_NAMES_1_TO_10 = [
  "Phase 1: Core Foundations",
  "Phase 2: Control Flow & Logic",
  "Phase 3: Modeling & Structure",
  "Phase 4: Data & Collections",
  "Phase 5: Error & Edge Handling",
  "Phase 6: APIs & Integration",
  "Phase 7: Storage & Performance",
  "Phase 8: Automated Testing",
  "Phase 9: Security & Scale",
  "Phase 10: Production & Interviews",
];

function buildTrackPhases(
  trackId: AcademyTrackId,
  domainLabel: string,
  starterPrefix: string,
  kw: string[]
): AcademyPhase[] {
  const custom = PHASE_SYLLABUS[trackId];
  if (custom && custom.length === 10) {
    return custom.map((p, pIdx) => ({
      phaseNumber: pIdx + 1,
      title: p.phaseTitle,
      topics: p.topics.map((t, tIdx) => {
        const lines = t.code.split("\n").filter(Boolean);
        const cleanRealUse = t.realUse.replace(/\.$/, "");
        return {
          id: `${trackId}-p${pIdx + 1}-t${tIdx + 1}`,
          phaseNumber: pIdx + 1,
          title: `${tIdx + 1}. ${t.name}`,
          kidAnalogy: t.analogy,
          studyNotes: [
            `What It Means (Simple): ${t.analogy}`,
            `How It Works: Write small, clear steps and always check for empty or zero values before using data.`,
            `Common Mistake to Avoid: Mixing up data types (like putting text into a number box) or forgetting a semicolon (;).`,
            `Why Companies & Interviews Care: You will use ${t.name} for ${cleanRealUse}.`,
          ],
          blueprintLayers: [
            { layer: "1. Client / Input", component: "User Action / HTTP", detail: "Sends raw input or event" },
            { layer: "2. Validation Guard", component: t.name, detail: "Checks type, null & boundary" },
            { layer: "3. Business Logic", component: domainLabel, detail: "Executes safe core rule" },
            { layer: "4. Verified Output", component: t.out, detail: "Returns clean result/status" },
          ],
          visualSteps: [
            { box: "Input / Trigger", note: "User or System" },
            { box: t.name, note: domainLabel },
            { box: t.out, note: "Verified Result" },
          ],
          simpleExample: { title: `Simple Example: ${t.name}`, code: t.code, output: t.out },
          realWorldExample: {
            title: `Production Blueprint: ${t.name}`,
            code: `// Production Guard (${domainLabel} · Phase ${pIdx + 1})\n${t.code}\n// Verified for ${t.realUse}`,
            output: `Used in ${t.realUse}`,
          },
          whereUsedInRealProjects: [t.realUse],
          starterCode: lines[0] ?? t.code,
          nextLineHints: lines,
          expectedOutput: t.out,
          checkKeywords: t.kw,
        };
      }),
    }));
  }

  // Deterministic 10-Phase x 4-Topic syllabus for Python, SQL, JS/React, ML, LLM, and Tools
  const phaseTopicsByTrack: Record<Exclude<AcademyTrackId, "java">, string[][]> = {
    python: [
      ["Variables & F-Strings", "Lists & Tuples", "Dictionaries & Sets", "Type Hints"],
      ["If / Elif / Else", "For & While Loops", "List Comprehensions", "Clean Functions"],
      ["Classes & Dataclasses", "Pydantic Models", "Modules & Virtualenvs", "File & JSON I/O"],
      ["Dict Lookups & Counter", "Sorting & Filtering", "Generators & Iterators", "Regex Parsing"],
      ["Try / Except / Raise", "Custom Exceptions", "Timeout & Retry Guards", "Structured Logging"],
      ["FastAPI Routes", "Query & Body Validation", "HTTP 200/400/422", "Asyncio & httpx"],
      ["SQLAlchemy & Migrations", "Connection Pooling", "Redis Caching", "Background Tasks"],
      ["Pytest Unit Tests", "Fixtures & Parametrize", "Mocking APIs", "Edge-Case Coverage"],
      ["JWT Auth & Hashing", "Rate Limiting", "PII Redaction", "OWASP Checks"],
      ["Dockerizing Python", "Healthchecks", "Async Queues", "Python Interview Prep"],
    ],
    sql: [
      ["What is a Table & Row", "SELECT & WHERE", "ORDER BY & LIMIT", "INSERT / UPDATE / DELETE"],
      ["PRIMARY KEY & NOT NULL", "FOREIGN KEY Relations", "UNIQUE Constraints", "CHECK Constraints"],
      ["INNER JOIN", "LEFT JOIN", "GROUP BY & HAVING", "COUNT / SUM / AVG"],
      ["B-Tree Indexes", "Composite Indexes", "EXPLAIN ANALYZE", "Fixing Seq Scans"],
      ["NULL Handling (COALESCE)", "Transactions (BEGIN/COMMIT)", "ROLLBACK on Failure", "Deadlock Basics"],
      ["Pagination (Keyset vs Offset)", "JSONB Columns", "Full-Text Search", "Upserts (ON CONFLICT)"],
      ["Zero-Downtime Migrations", "Partitioning Large Tables", "Read Replicas", "Connection Pooling"],
      ["Testing Queries & Data", "Seed Fixtures", "Audit Trail Tables", "Slow Query Logs"],
      ["SQL Injection Prevention", "Parameterized Queries", "Row-Level Security (RLS)", "PII Masking Views"],
      ["pgvector for AI/RAG", "Analytics Dashboards", "Backup & Restore", "SQL Interview Mastery"],
    ],
    js_react: [
      ["Variables (const/let) & Types", "Functions & Arrow Syntax", "Arrays (.map/.filter)", "Objects & Destructuring"],
      ["JSX & Components", "Props & Composition", "useState Hook", "Conditional Rendering"],
      ["Forms & Controlled Inputs", "Loading Skeletons", "Empty & Error States", "Disabling Double-Clicks"],
      ["useEffect & Data Fetching", "URL Search Params", "Debounced Search", "Optimistic UI"],
      ["Error Boundaries", "Try/Catch Async Fetch", "AbortController Timeouts", "Toast Notifications"],
      ["Next.js App Router", "Server vs Client Components", "API Route Handlers", "Dynamic Routes"],
      ["Tailwind Responsive (360px)", "Accessibility (ARIA)", "Keyboard Navigation", "Core Web Vitals"],
      ["Vitest Unit Tests", "React Testing Library", "Playwright E2E Specs", "Mocking Fetch"],
      ["XSS Prevention", "CSP & Security Headers", "HttpOnly Cookies", "CSRF Protection"],
      ["Bundle Splitting", "SSR Caching", "Production Error Tracking", "Frontend Interview Prep"],
    ],
    ml: [
      ["What is Machine Learning?", "Supervised vs Unsupervised", "Features & Labels", "Pandas DataFrames"],
      ["Missing Values & Cleaning", "Train / Test Split", "Preventing Data Leakage", "Feature Scaling"],
      ["Linear Regression", "Logistic Regression", "Decision Trees", "Random Forests"],
      ["Accuracy Trap (Imbalance)", "Precision & Recall", "F1-Score & ROC-AUC", "Confusion Matrix"],
      ["Overfitting vs Underfitting", "Cross-Validation", "Hyperparameter Tuning", "Pipeline Objects"],
      ["Serving Models via FastAPI", "Input Schema Validation", "Batch vs Real-Time", "Latency Budgets"],
      ["Feature Stores", "Model Versioning", "A/B Testing Models", "Shadow Deployments"],
      ["Testing ML Pipelines", "Data Quality Checks", "Slice Evaluation", "Regression Baselines"],
      ["Data Drift Monitoring", "Concept Drift Alerts", "Bias & Fairness Audits", "Privacy in Training"],
      ["Fraud Detection Case Study", "Churn Prediction Case Study", "MLOps Architecture", "ML Interview Mastery"],
    ],
    llm: [
      ["How LLMs Work (Tokens)", "System vs User Prompts", "Temperature & Top-P", "Structured JSON Output"],
      ["Few-Shot Prompting", "Chain-of-Thought", "Handling Refusals", "Context Window Limits"],
      ["Embeddings Explained", "Cosine Similarity", "Chunking Strategies", "Vector Databases (pgvector)"],
      ["RAG Architecture", "Top-K Retrieval", "Grounded Citations", "Reducing Hallucinations"],
      ["Tool / Function Calling", "Multi-Step Agents", "Retry & Timeout Guards", "Fallback Models"],
      ["LLM APIs in Production", "Streaming Responses (SSE)", "Caching Common Prompts", "Token Cost Control"],
      ["Hybrid Search (BM25+Vector)", "Re-Ranking Results", "Metadata Filtering", "Multi-Tenant Isolation"],
      ["Automated LLM Evals", "Golden Test Datasets", "Faithfulness Scoring", "Latency Benchmarking"],
      ["Prompt Injection Defense", "PII Redaction", "Output Schema Validation", "Rate Limiting AI Endpoints"],
      ["RAG Support Copilot Build", "AI Resume Matcher Build", "Agentic Workflows", "Gen-AI Interview Mastery"],
    ],
    tools: [
      ["Git: Clone, Branch, Commit", "Git: Pull Requests & Diffs", "Git: Merge Conflicts", "GitHub Actions CI"],
      ["Jira: Epics & User Stories", "Jira: Acceptance Criteria", "Jira: Story Points & Sprints", "Jira: Bug Triage"],
      ["Figma: Frames & Layers", "Figma: Mobile 360px vs Desktop", "Figma: Inspect CSS Tokens", "Figma: Component States"],
      ["Contentful: Content Models", "Contentful: Locales (en/hi)", "Contentful: Draft vs Publish", "Contentful: JSON Delivery API"],
      ["Postman: GET & Query Params", "Postman: POST & JSON Body", "Postman: Headers & Auth", "Postman: 400/404/409 Checks"],
      ["DB Studio: Schema & Keys", "DB Studio: SQL Queries", "DB Studio: EXPLAIN Plans", "DB Studio: Creating Indexes"],
      ["Playwright: E2E Selectors", "Playwright: Network Waits", "Playwright: Negative Tests", "CI Trace Debugging"],
      ["Docker: Containers & Images", "Docker: Env Vars & Secrets", "Staging Deployments", "Zero-Downtime Rollbacks"],
      ["Sentry: Stack Traces", "Sentry: Breadcrumbs & Tags", "AppSec: OWASP & Headers", "P0 Incident Post-Mortems"],
      ["End-to-End MNC Workflow", "Cross-Role Handoffs", "Release Readiness Gate", "Tooling Interview Mastery"],
    ],
  };

  const trackIntroMap: Record<Exclude<AcademyTrackId, "java">, string> = {
    python:
      "Python is a super-readable coding language that reads almost like plain English. Companies use it for backends (FastAPI), automation, data science, and AI/ML models.",
    sql:
      "SQL (Structured Query Language) is the language used to ask a database questions—like finding all out-of-stock products or checking a user's order history in milliseconds.",
    js_react:
      "JavaScript is the brain of every website (making buttons, forms, and live updates work), and React helps you build reusable UI blocks like Product Cards and Navbars.",
    ml:
      "Machine Learning (ML) teaches a computer to spot patterns from past examples—like predicting whether a UPI payment is fraud or genuine without hardcoding 1,000 rules.",
    llm:
      "LLMs (Large Language Models) are AI systems trained on vast text so they can read documents, answer customer questions, and power smart coding or support copilots.",
    tools:
      "MNC Engineering Tools (Git, Jira, Figma, Postman, Docker, Sentry) are the shared apps real teams use every day to plan work, review code, test APIs, and catch crashes.",
  };

  const trackSyllabus = phaseTopicsByTrack[trackId as Exclude<AcademyTrackId, "java">];
  return trackSyllabus.map((topicNames, pIdx) => ({
    phaseNumber: pIdx + 1,
    title: PHASE_NAMES_1_TO_10[pIdx],
    topics: topicNames.map((name, tIdx) => {
      const sqlSample = `SELECT id, title, stock\nFROM products\nWHERE stock = 0\nLIMIT 5;`;
      const code =
        trackId === "sql"
          ? sqlSample
          : `${starterPrefix} // Step 1: Initialize ${name}\nconst topic = "${name}";\nconsole.log(topic + " ready!");`;
      const lines = code.split("\n").filter(Boolean);
      const out = trackId === "sql" ? "2 rows returned (1.6 ms)" : `${name} ready!`;
      const isVeryFirst = pIdx === 0 && tIdx === 0;
      const simpleExplanation = isVeryFirst
        ? `${trackIntroMap[trackId as Exclude<AcademyTrackId, "java">]} In "${name}", you learn the very first building block step by step.`
        : `"${name}" is a core ${domainLabel} skill from Phase ${pIdx + 1}. Think of it as a clear recipe: give it clean input, run one focused rule, and get a predictable result.`;
      return {
        id: `${trackId}-p${pIdx + 1}-t${tIdx + 1}`,
        phaseNumber: pIdx + 1,
        title: `${tIdx + 1}. ${name}`,
        kidAnalogy: simpleExplanation,
        studyNotes: [
          `What It Is: ${simpleExplanation}`,
          `How to Practice: Read the 4-layer blueprint below, then test one small line at a time in the Browser Sandbox on the right.`,
          `Common Mistake to Avoid: Jumping straight to complex code without checking what input goes in and what output comes out.`,
          `Real Company Use: Used in Phase ${pIdx + 1} ${domainLabel} sprint tasks and frequently asked in fresher & junior interviews.`,
        ],
        blueprintLayers: [
          { layer: "1. Input / Request", component: "Client / Caller", detail: `Triggers ${name}` },
          { layer: "2. Processing", component: name, detail: `Applies ${domainLabel} logic` },
          { layer: "3. State / Data", component: "Store / Model", detail: "Reads or updates safely" },
          { layer: "4. Output / Proof", component: out, detail: "Verified in Sprint tests" },
        ],
        visualSteps: [
          { box: "Input / Request", note: `Phase ${pIdx + 1}` },
          { box: name, note: domainLabel },
          { box: "Verified Output", note: "Production Ready" },
        ],
        simpleExample: { title: `Simple Example: ${name}`, code, output: out },
        realWorldExample: {
          title: `Production Blueprint: ${name}`,
          code:
            trackId === "sql"
              ? `-- Production Query with Index Check\nEXPLAIN ANALYZE\n${sqlSample}`
              : `// Real Sprint Service (${domainLabel})\nfunction run${tIdx + 1}() {\n  ${lines.slice(1).join("\n  ")}\n}\nrun${tIdx + 1}();`,
          output: `Used in ${domainLabel} Sprint ${((pIdx % 5) + 1)}`,
        },
        whereUsedInRealProjects: [
          `Applied directly in SprintForge ${domainLabel} projects (Phase ${pIdx + 1}) and tested in real interviews.`,
        ],
        starterCode: lines[0] ?? code,
        nextLineHints: lines,
        expectedOutput: out,
        checkKeywords: kw,
      };
    }),
  }));
}

export const ACADEMY_TRACKS: AcademyTrack[] = [
  {
    id: "java",
    name: "Java (Zero → Hero)",
    tagline: "All 10 Phases: Variables → OOP → Collections → Spring Boot → Production.",
    color: "orange",
    phases: buildTrackPhases("java", "Java Backend", "// Java", ["system.out"]),
  },
  {
    id: "python",
    name: "Python (Zero → Hero)",
    tagline: "All 10 Phases: Basics → FastAPI → Pytest → Production & AI.",
    color: "blue",
    phases: buildTrackPhases("python", "Python & FastAPI", "# Python", ["print", "def", "import", "console"]),
  },
  {
    id: "sql",
    name: "DB & SQL (Zero → Hero)",
    tagline: "All 10 Phases: SELECT → Joins → Indexes → RLS & pgvector.",
    color: "mint",
    phases: buildTrackPhases("sql", "PostgreSQL", "SELECT", ["select", "create", "from"]),
  },
  {
    id: "js_react",
    name: "JavaScript & React",
    tagline: "All 10 Phases: JS Basics → Hooks → Next.js → Security & Scale.",
    color: "lavender",
    phases: buildTrackPhases("js_react", "Frontend React", "// React", ["const", "return", "console", "<"]),
  },
  {
    id: "ml",
    name: "Machine Learning (ML)",
    tagline: "All 10 Phases: Data → Train/Test → Fraud Models → Drift & MLOps.",
    color: "yellow",
    phases: buildTrackPhases("ml", "Machine Learning", "# ML", ["print", "score", "model", "console"]),
  },
  {
    id: "llm",
    name: "LLMs, RAG & AI Agents",
    tagline: "All 10 Phases: Prompts → Embeddings → RAG → Guardrails & Agents.",
    color: "pink",
    phases: buildTrackPhases("llm", "Gen-AI & RAG", "# LLM", ["print", "prompt", "chunks", "console"]),
  },
  {
    id: "tools",
    name: "MNC Tools & DevOps",
    tagline: "All 10 Phases: Git, Jira, Figma, Contentful, Postman, Docker, Sentry.",
    color: "acid",
    phases: buildTrackPhases("tools", "MNC Tooling", "// Tool", ["console", "git", "post", "get"]),
  },
];
