import {
  buildRichAcademyTopic,
  type AcademyPhase,
  type AcademyTopic,
  type AcademyTrack,
  type AcademyTrackId,
  type RichLessonSeed,
} from "./academy-types";
import { PYTHON_PHASES } from "./academy-data-python";
import { SQL_PHASES } from "./academy-data-sql";
import { JS_REACT_PHASES } from "./academy-data-js";
import { DSA_PHASES } from "./academy-data-dsa";
import { ML_PHASES } from "./academy-data-ml";
import { LLM_PHASES } from "./academy-data-llm";
import { TOOLS_PHASES } from "./academy-data-tools";
import { SYSDESIGN_PHASES } from "./academy-data-sysdesign";
import { DEVOPS_PHASES } from "./academy-data-devops";

export type { AcademyTrackId, AcademyTopic, AcademyPhase, AcademyTrack };

interface JavaTopicSeed {
  name: string;
  analogy: string;
  code: string;
  out: string;
  realUse: string;
  kw: string[];
  mistake?: string;
}

const JAVA_SYLLABUS: Array<{
  phaseTitle: string;
  topics: JavaTopicSeed[];
}> = [
  {
    phaseTitle: "Phase 1: Foundations & Variables",
    topics: [
      {
        name: "What is Java & Variables",
        analogy: "Java is a strongly typed backend language used by banks and e-commerce apps. A Variable is a labeled box storing one exact type of value—like text (String), whole numbers (int), or true/false (boolean).",
        code: `String item = "Keyboard";\nint stock = 10;\nSystem.out.println(item + ": " + stock);`,
        out: "Keyboard: 10",
        realUse: "storing product titles, inventory stock counts, and prices in ShopFast",
        kw: ["string", "int", "system.out.println"],
        mistake: "Reassigning an incompatible type (e.g. placing text into an `int` variable) or forgetting descriptive names.",
      },
      {
        name: "Data Types & Integer Paise",
        analogy: "Always store currency as whole integer paise (49900 = ₹499.00) instead of floating-point decimals so ₹0.01 rounding bugs never occur.",
        code: `int pricePaise = 49900;\nint qty = 2;\nSystem.out.println("Total paise: " + (pricePaise * qty));`,
        out: "Total paise: 99800",
        realUse: "FinTrack UPI Wallet ledger & checkout invoice accuracy",
        kw: ["int", "system.out.println"],
        mistake: "Using `double` or `float` for money (`0.1 + 0.2 = 0.30000000000000004`), causing ledger reconciliation mismatches.",
      },
      {
        name: "Operators & Math",
        analogy: "Arithmetic operators (+, -, *, /, %) compute cart totals, GST taxes, and coupon discounts predictably.",
        code: `int total = 1000;\nint finalAmt = total - (total * 20 / 100);\nSystem.out.println(finalAmt);`,
        out: "800",
        realUse: "calculating checkout discounts and GST at payment time",
        kw: ["int", "system.out.println"],
        mistake: "Dividing `20 / 100` FIRST in Java integer math gives `0` (`1000 * (20 / 100) == 0`); multiply before dividing!",
      },
      {
        name: "Strings & Formatting",
        analogy: "Strings store text cleanly; `.trim().toUpperCase()` removes stray spaces so user input matches database coupon keys.",
        code: `String code = "  save20  ".trim().toUpperCase();\nSystem.out.println(code);`,
        out: "SAVE20",
        realUse: "normalizing promo codes typed on mobile keyboards",
        kw: ["string", "trim"],
        mistake: "Comparing Java Strings with `==` instead of `.equals()`—`==` compares object memory addresses, failing on dynamic input!",
      },
    ],
  },
  {
    phaseTitle: "Phase 2: Control Flow & Loops",
    topics: [
      {
        name: "If / Else Conditions",
        analogy: "If/Else acts like a traffic signal: IF stock == 0, block checkout cleanly; ELSE allow adding to cart.",
        code: `int stock = 0;\nif (stock <= 0) System.out.println("Out of Stock");`,
        out: "Out of Stock",
        realUse: "blocking checkout when product inventory hits zero",
        kw: ["if", "system.out.println"],
        mistake: "Checking `== 0` instead of `<= 0`, missing corrupted negative counts.",
      },
      {
        name: "Switch Expressions",
        analogy: "Switch routes a known status or tier cleanly without messy chains of if/else.",
        code: `String status = "P0";\nString label = switch (status) { case "P0" -> "Urgent Incident"; default -> "Normal"; };\nSystem.out.println(label);`,
        out: "Urgent Incident",
        realUse: "routing P0/P1 Jira bugs and support SLAs",
        kw: ["string", "system.out.println"],
        mistake: "Forgetting `break` in legacy `switch` blocks or omitting a `default` branch when status strings evolve.",
      },
      {
        name: "For & While Loops",
        analogy: "A Loop repeats a calculation for every item inside an array or shopping cart.",
        code: `int[] prices = {100, 200, 300};\nint sum = 0;\nfor (int p : prices) sum += p;\nSystem.out.println(sum);`,
        out: "600",
        realUse: "summing multi-item order line totals on the server",
        kw: ["for", "system.out.println"],
        mistake: "Off-by-one loop bounds (`i <= prices.length`) throwing `ArrayIndexOutOfBoundsException`.",
      },
      {
        name: "Methods & Clean Functions",
        analogy: "A Method packages reusable business logic under a clear name so teams never duplicate formulas.",
        code: `static int applyPct(int amt, int pct) { return amt - (amt * pct / 100); }\nSystem.out.println(applyPct(1000, 20));`,
        out: "800",
        realUse: "keeping domain pricing rules isolated and unit-testable",
        kw: ["return", "int"],
        mistake: "Writing 120-line monolithic `processOrder()` methods instead of small pure testable helpers.",
      },
    ],
  },
  {
    phaseTitle: "Phase 3: Object-Oriented Programming (OOP)",
    topics: [
      {
        name: "Classes & Objects",
        analogy: "A Class is the blueprint; Objects are real runtime entities built from that blueprint.",
        code: `class Product { String name = "Mouse"; int stock = 5; }\nSystem.out.println(new Product().name);`,
        out: "Mouse",
        realUse: "modeling Users, Products, and Orders in Spring Boot",
        kw: ["class", "new"],
        mistake: "Leaving object invariants unvalidated after construction so half-initialized entities float around memory.",
      },
      {
        name: "Constructors & Encapsulation",
        analogy: "Private fields + validated constructors act like a bank vault that rejects corrupted state.",
        code: `class Account {\n  private final String email;\n  Account(String e) { this.email = e; }\n}`,
        out: "Account encapsulated",
        realUse: "protecting sensitive IDs and wallet balances",
        kw: ["class", "private"],
        mistake: "Exposing `public` mutable fields or blind setters (`setBalance(-500)`) that bypass domain validation.",
      },
      {
        name: "Interfaces & Polymorphism",
        analogy: "An Interface is a universal plug contract: UPI, Card, and NetBanking all implement `.pay(paise)`.",
        code: `interface Payment { boolean pay(int paise); }\n// UpiPayment implements Payment`,
        out: "Payment contract ready",
        realUse: "supporting multiple payment gateways with zero controller changes",
        kw: ["interface"],
        mistake: "Writing `if (type.equals(\"UPI\")) ... else if (type.equals(\"CARD\"))` across 10 files instead of polymorphism.",
      },
      {
        name: "Inheritance vs Composition",
        analogy: "Composition wires collaborating services together cleanly (`OrderService` uses `Payment`) instead of rigid inheritance.",
        code: `class OrderService {\n  private final Payment gateway;\n  OrderService(Payment g) { this.gateway = g; }\n}`,
        out: "OrderService composed",
        realUse: "standard dependency injection architecture in microservices",
        kw: ["class"],
        mistake: "Overusing deep `extends` trees solely to reuse 1 utility helper method cleanly.",
      },
    ],
  },
  {
    phaseTitle: "Phase 4: Collections & Generics",
    topics: [
      {
        name: "ArrayList & LinkedList",
        analogy: "List is a resizable ordered shelf for search results, stories, or cart line items.",
        code: `List<String> tags = List.of("P0", "BUG");\nSystem.out.println(tags.size());`,
        out: "2",
        realUse: "returning sorted catalog items from REST endpoints",
        kw: ["list"],
        mistake: "Using raw untyped `ArrayList` without Generics (`<String>`) or mutating `List.of(...)` immutable collections.",
      },
      {
        name: "HashMap (O(1) Lookup)",
        analogy: "HashMap maps keys directly to values in constant O(1) time—no scanning every record.",
        code: `Map<String, Integer> map = Map.of("SAVE20", 20);\nSystem.out.println(map.getOrDefault("SAVE20", 0));`,
        out: "20",
        realUse: "caching promo codes and permission lookups in memory",
        kw: ["map"],
        mistake: "Calling `map.get(k).intValue()` without checking null/using `getOrDefault`, throwing NPE.",
      },
      {
        name: "HashSet & Deduplication",
        analogy: "HashSet guarantees every item appears at most once—ideal for unique roles or tags.",
        code: `Set<String> roles = Set.of("PO", "DEV", "QA");\nSystem.out.println(roles.contains("QA"));`,
        out: "true",
        realUse: "tracking unique 14-role completion badges per engineer",
        kw: ["set"],
        mistake: "Forgetting to implement `equals()` + `hashCode()` together cleanly on custom objects stored in a `HashSet`.",
      },
      {
        name: "Streams & Lambdas",
        analogy: "Streams pass items through a clean pipeline: filter -> transform -> collect.",
        code: `List<Integer> nums = List.of(1, 2, 3).stream().map(n -> n * 2).toList();\nSystem.out.println(nums);`,
        out: "[2, 4, 6]",
        realUse: "filtering active in-stock products cleanly",
        kw: ["stream", "map"],
        mistake: "Putting side-effects or DB calls inside `.parallelStream()` without thread-safety awareness.",
      },
    ],
  },
  {
    phaseTitle: "Phase 5: Exceptions & Null Safety",
    topics: [
      {
        name: "Try / Catch / Finally",
        analogy: "Try/Catch is a safety net catching external failures so the user receives a clean error instead of a crash.",
        code: `try { int x = 10 / 0; } catch (ArithmeticException e) { System.out.println("Handled safely!"); }`,
        out: "Handled safely!",
        realUse: "isolating flaky payment/shipping API timeouts",
        kw: ["try", "catch"],
        mistake: "Swallowing `catch (Exception e) {}` empty without logging or rethrowing domain context.",
      },
      {
        name: "Custom Business Exceptions",
        analogy: "Throwing specific errors (`OutOfStockException`) turns domain failures into exact HTTP 400/409 responses.",
        code: `int stock = 0;\nif (stock <= 0) throw new IllegalArgumentException("Out of stock");`,
        out: "HTTP 400: Out of stock",
        realUse: "mapping invalid checkout requests cleanly via `@RestControllerAdvice`",
        kw: ["throw", "if"],
        mistake: "Leaking internal Java stack traces straight to browsers on custom exceptions.",
      },
      {
        name: "Optional<T> vs NullPointerException",
        analogy: "Optional forces callers to check whether a DB row existed before reading its fields.",
        code: `Optional<String> code = Optional.ofNullable(null);\nSystem.out.println(code.orElse("NONE"));`,
        out: "NONE",
        realUse: "preventing NullPointerException alerts in Sentry",
        kw: ["optional"],
        mistake: "Calling `opt.get()` blindly without checking `.isPresent()`, which still throws `NoSuchElementException`.",
      },
      {
        name: "Input Validation Guards",
        analogy: "Fail fast at the doorway before bad emails, negative counts, or empty IDs enter business logic.",
        code: `String email = "invalid";\nif (!email.contains("@")) throw new IllegalArgumentException("Bad email");`,
        out: "Validated at boundary",
        realUse: "securing every POST/PUT controller endpoint",
        kw: ["if", "throw"],
        mistake: "Validating inputs only on the React UI without re-checking inside the Java controller/service.",
      },
    ],
  },
  {
    phaseTitle: "Phase 6: Spring Boot & REST APIs",
    topics: [
      {
        name: "@RestController & Routes",
        analogy: "Controller maps HTTP URLs + verbs (GET/POST) to Java handlers returning JSON.",
        code: `@GetMapping("/api/products")\npublic List<String> list() { return List.of("Keyboard"); }`,
        out: '200 OK ["Keyboard"]',
        realUse: "exposing catalog and checkout APIs to web/mobile clients",
        kw: ["getmapping", "public"],
        mistake: "Writing complex SQL or business math directly inside `@RestController` instead of delegating to a `@Service`.",
      },
      {
        name: "DTOs & @Valid",
        analogy: "DTO records validate shape and numeric constraints automatically before code runs.",
        code: `record OrderReq(@Min(1) int qty, @NotBlank String itemId) {}`,
        out: "400 on qty=0",
        realUse: "blocking empty IDs and negative quantities automatically",
        kw: ["record", "int"],
        mistake: "Accepting JPA Database Entities directly in `@RequestBody`—letting attackers overwrite internal fields like `isAdmin`!",
      },
      {
        name: "HTTP Status Codes (200/201/400/404/409)",
        analogy: "Status codes tell clients whether a request succeeded (200/201) or what the caller sent wrong (400/404).",
        code: `return ResponseEntity.status(404).body("Product not found");`,
        out: "404 Not Found",
        realUse: "tested in Postman negative API test suites",
        kw: ["404", "return"],
        mistake: "Returning `200 OK` with an error message inside the body when resources are missing or invalid.",
      },
      {
        name: "Dependency Injection",
        analogy: "Constructor injection lets Spring swap real repositories for fast mocks in tests.",
        code: `public OrderController(OrderService svc) { this.svc = svc; }`,
        out: "Injected cleanly",
        realUse: "clean decoupled service architecture",
        kw: ["public"],
        mistake: "Using field `@Autowired private OrderService svc;` which hides dependencies and makes unit tests painful without Spring Context.",
      },
    ],
  },
  {
    phaseTitle: "Phase 7: JPA, Databases & Transactions",
    topics: [
      {
        name: "JPA Entities & Repositories",
        analogy: "Spring Data JPA translates Java repository calls into parameterized PostgreSQL queries.",
        code: `public interface ProductRepo extends JpaRepository<Product, UUID> {}`,
        out: "CRUD ready",
        realUse: "rapid Postgres persistence with zero SQL injection",
        kw: ["interface", "extends"],
        mistake: "Letting `hibernate.ddl-auto=update` mutate production schemas instead of versioned Flyway/Liquibase migrations.",
      },
      {
        name: "@Transactional Rollback",
        analogy: "All-or-nothing guarantee: if charging the card fails, inventory deduction rolls back automatically.",
        code: `@Transactional\npublic void checkout() { deductStock(); chargeCard(); }`,
        out: "Atomic commit/rollback",
        realUse: "preventing ghost orders when payments fail",
        kw: ["transactional"],
        mistake: "Calling slow external HTTP gateways inside `@Transactional`—holding DB locks & Hikari connections hostage!",
      },
      {
        name: "N+1 Query Problem",
        analogy: "Loading 100 orders then firing 100 extra user queries kills DB CPU; `JOIN FETCH` finishes in 1 query.",
        code: `@Query("SELECT o FROM Order o JOIN FETCH o.user")`,
        out: "1 query instead of 101",
        realUse: "cutting endpoint P95 latency from 900ms to 15ms",
        kw: ["select", "join"],
        mistake: "Leaving `@ManyToOne` eager/lazy relationships uninspected until SQL logs show 101 queries per page load.",
      },
      {
        name: "Connection Pooling (HikariCP)",
        analogy: "A warm pool of open DB connections eliminates slow TCP/TLS handshakes per request.",
        code: `spring.datasource.hikari.maximum-pool-size=20`,
        out: "Pool configured",
        realUse: "protecting PostgreSQL under traffic spikes",
        kw: ["pool"],
        mistake: "Setting `maximum-pool-size=500` on 10 app instances—opening 5,000 connections and crashing PostgreSQL!",
      },
    ],
  },
  {
    phaseTitle: "Phase 8: Testing (JUnit 5 & Mockito)",
    topics: [
      {
        name: "Unit Testing with JUnit 5",
        analogy: "Fast automated unit checks prove business calculations never regress on later commits.",
        code: `@Test void appliesDiscount() {\n  assertEquals(800, calc(1000, 20));\n}`,
        out: "1/1 Passed",
        realUse: "running in GitHub Actions on every Pull Request",
        kw: ["test", "assertequals"],
        mistake: "Booting the entire heavy Spring context just to test simple integer discount math cleanly.",
      },
      {
        name: "Mocking External APIs (Mockito)",
        analogy: "Stub external HTTP calls so unit tests stay deterministic, free, and millisecond-fast.",
        code: `when(gateway.charge(100)).thenReturn(true);`,
        out: "Mocked cleanly",
        realUse: "simulating payment timeouts safely in CI",
        kw: ["when", "thenreturn"],
        mistake: "Hitting live Sandbox/Stripe URLs inside fast unit test runs, making CI slow and flaky.",
      },
      {
        name: "Integration Testing (@SpringBootTest)",
        analogy: "Verifies HTTP serialization, validation, and database queries together.",
        code: `mockMvc.perform(get("/api/products")).andExpect(status().isOk());`,
        out: "200 OK verified",
        realUse: "catching broken JSON DTO mappings before deploy",
        kw: ["mockmvc", "get"],
        mistake: "Testing with H2 in-memory SQL instead of real PostgreSQL (via Testcontainers), missing Postgres-only query bugs!",
      },
      {
        name: "Edge-Case & Boundary Tests",
        analogy: "Explicitly testing 0, negative, null, and duplicate inputs finds real production bugs early.",
        code: `assertThrows(IllegalArgumentException.class, () -> calc(-5));`,
        out: "Boundary verified",
        realUse: "matching QA negative test checklists",
        kw: ["assertthrows"],
        mistake: "Testing only valid happy cases (`qty=2`) and ignoring `0`, `-1`, `Integer.MAX_VALUE` overflow, or null inputs.",
      },
    ],
  },
  {
    phaseTitle: "Phase 9: Concurrency, Caching & Security",
    topics: [
      {
        name: "Idempotency Keys",
        analogy: "Storing a unique client request key guarantees double-taps never create duplicate charges.",
        code: `if (seenKeys.contains(key)) return cachedResponse;`,
        out: "Duplicate blocked",
        realUse: "securing UPI & payment webhook retries",
        kw: ["if", "return"],
        mistake: "Using a non-atomic `HashSet` in local JVM RAM instead of a distributed Redis lock + DB `UNIQUE` constraint across pods!",
      },
      {
        name: "Redis Caching",
        analogy: "Keep hot read-heavy data in memory for sub-2ms responses instead of hitting Postgres repeatedly.",
        code: `redisTemplate.opsForValue().set("catalog", json, 60, SECONDS);`,
        out: "Cached for 60s",
        realUse: "surviving flash sales without DB CPU spikes",
        kw: ["redis", "60"],
        mistake: "Forgetting TTL expiration or cache eviction after price/stock mutations.",
      },
      {
        name: "Spring Security & JWT",
        analogy: "Signed, verified session tokens + RBAC ensure students cannot invoke Admin endpoints.",
        code: `http.authorizeHttpRequests(a -> a.requestMatchers("/api/admin/**").hasRole("ADMIN"));`,
        out: "RBAC enforced",
        realUse: "preventing privilege escalation & IDOR attacks",
        kw: ["hasrole"],
        mistake: "Assuming `.authenticated()` prevents User A from fetching User B's order without explicit record-owner verification!",
      },
      {
        name: "Rate Limiting",
        analogy: "Cap repeated login or OTP guesses per IP/account to stop automated credential stuffing.",
        code: `if (bucket.tryConsume(1)) return allow(); else return status(429);`,
        out: "429 Too Many Requests",
        realUse: "protecting /api/auth endpoints in production",
        kw: ["429", "if"],
        mistake: "Returning HTTP 500 or generic network drop instead of explicit `429 Too Many Requests` + `Retry-After` header.",
      },
    ],
  },
  {
    phaseTitle: "Phase 10: Production, Observability & Interviews",
    topics: [
      {
        name: "Structured Logging & Trace IDs",
        analogy: "Attaching a requestId to every JSON log connects errors cleanly across services in Sentry.",
        code: `MDC.put("traceId", requestId);\nlog.info("Checkout started");`,
        out: "traceId=req_99 Checkout started",
        realUse: "debugging live P0 incidents in minutes",
        kw: ["log", "traceid"],
        mistake: "Forgetting `MDC.clear()` on pooled servlet threads—leaking User A's `traceId` onto User B's next request!",
      },
      {
        name: "Health Probes (/actuator/health)",
        analogy: "Load balancers ping `/health` to verify Postgres connectivity before routing live users.",
        code: `management.endpoint.health.show-details=always`,
        out: '{"status":"UP"}',
        realUse: "zero-downtime container orchestrations",
        kw: ["health"],
        mistake: "Exposing full internal DB/env details cleanly via `show-details=always` on public unauthenticated load-balancer URLs!",
      },
      {
        name: "Graceful Shutdown",
        analogy: "Drain in-flight HTTP requests safely before stopping a container during deployment.",
        code: `server.shutdown=graceful`,
        out: "Zero dropped requests",
        realUse: "clean rolling deploys in Kubernetes/Vercel",
        kw: ["graceful"],
        mistake: "Sending `SIGKILL` immediately during deploys, snapping in-flight payments mid-transaction.",
      },
      {
        name: "Java System Design Interview Mastery",
        analogy: "Connect Gateway -> Rate Limit -> Service -> Cache -> Postgres cleanly on any interview whiteboard.",
        code: `// Request -> Rate Limit -> Service -> Redis Cache -> PostgreSQL`,
        out: "Architecture ready",
        realUse: "backend & full-stack interview system design rounds",
        kw: ["redis", "postgres"],
        mistake: "Skipping bottleneck calculations (QPS, DB pool limits, caching invalidation, & failure fallbacks).",
      },
    ],
  },
];

function buildJavaTopic(
  pIdx: number,
  tIdx: number,
  t: JavaTopicSeed
): AcademyTopic {
  const lines = t.code.split("\n").filter(Boolean);
  const cleanRealUse = t.realUse.replace(/\.$/, "");
  const blueprintLayers = [
    { layer: "1. HTTP Request", component: "Spring Controller", detail: "Receives typed DTO payload over REST" },
    { layer: "2. Guard / Contract", component: t.name, detail: t.mistake ?? `Validates ${t.name} cleanly at boundary` },
    { layer: "3. Domain Service", component: "JVM Business Rule", detail: `Runs isolated rule for ${cleanRealUse}` },
    { layer: "4. Storage & Proof", component: t.out, detail: "Persisted to Postgres + verified in JUnit" },
  ];
  const visualSteps = [
    { box: "Spring Controller", note: "1. HTTP Request" },
    { box: t.name, note: "JVM Business Rule" },
    { box: t.out, note: "Verified Output" },
  ];

  const answerIndex = (pIdx + tIdx) % 3;
  const options = [
    "Java Spring controllers automatically convert nulls to 0 cleanly",
    "Using `==` or skipping `@Valid` runs faster in production JVMs",
  ];
  options.splice(
    answerIndex,
    0,
    t.mistake ?? `Boundary violation or null/negative oversight on "${t.name}"`
  );

  return {
    id: `java-p${pIdx + 1}-t${tIdx + 1}`,
    phaseNumber: pIdx + 1,
    title: `${tIdx + 1}. ${t.name}`,
    kidAnalogy: t.analogy,
    studyNotes: [
      `Plain English: ${t.analogy}`,
      `Architecture Blueprint: Controller -> ${t.name} -> Service -> ${t.out}.`,
      `Common Pitfall: ${t.mistake ?? "Avoid skipping boundary checks or leaking stack traces."}`,
      `Real MNC Application: Directly used for ${cleanRealUse}.`,
    ],
    blueprintLayers,
    visualSteps,
    simpleExample: { title: `Simple Example: ${t.name}`, code: t.code, output: t.out },
    realWorldExample: {
      title: `Production Blueprint: ${t.name}`,
      code: `// Production Check (Java & Spring Boot · Phase ${pIdx + 1})\n${t.code}\n// Used for ${cleanRealUse}`,
      output: `Expected: ${t.out} (${cleanRealUse})`,
    },
    whereUsedInRealProjects: [cleanRealUse],
    starterCode: t.code,
    nextLineHints: lines,
    expectedOutput: t.out,
    checkKeywords: t.kw,
    bugHunt: {
      buggyCode: `// Unvalidated "${t.name}" shortcut without guard or unit spec:\n${t.code.split("\n")[0]} // Missing boundary check!`,
      question: `Spot the classic Java / Spring issue to avoid when implementing "${t.name}":`,
      options,
      answerIndex,
      explanation: t.mistake ?? `Always guard boundaries cleanly and cover "${t.name}" with fast JUnit 5 assertions.`,
    },
    flashcard: {
      question: `Interview Q (${t.name}): What pitfall do senior Java engineers avoid here, and where is it used?`,
      answer: `${t.mistake ?? "Validate boundaries early."} Used cleanly for ${cleanRealUse}.`,
    },
  };
}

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

function buildRichTrackPhases(
  trackId: Exclude<AcademyTrackId, "java">,
  domainLabel: string,
  phasesData: RichLessonSeed[][]
): AcademyPhase[] {
  return phasesData.map((topics, pIdx) => ({
    phaseNumber: pIdx + 1,
    title: PHASE_NAMES_1_TO_10[pIdx],
    topics: topics.map((seed, tIdx) =>
      buildRichAcademyTopic(trackId, domainLabel, pIdx, tIdx, seed)
    ),
  }));
}

export const ACADEMY_TRACKS: AcademyTrack[] = [
  {
    id: "java",
    name: "Java & Spring Boot",
    tagline: "Zero-to-Production Enterprise Backend — from first variable to Spring Security & Scale",
    color: "orange",
    phases: JAVA_SYLLABUS.map((p, pIdx) => ({
      phaseNumber: pIdx + 1,
      title: p.phaseTitle,
      topics: p.topics.map((t, tIdx) => buildJavaTopic(pIdx, tIdx, t)),
    })),
  },
  {
    id: "python",
    name: "Python & FastAPI",
    tagline: "Readable Backend, Automation & AI Scripting — zero-to-production in 10 guided phases",
    color: "blue",
    phases: buildRichTrackPhases("python", "Python & FastAPI", PYTHON_PHASES),
  },
  {
    id: "sql",
    name: "SQL & PostgreSQL",
    tagline: "Relational Modeling, Joins, B-Tree Indexes, EXPLAIN ANALYZE & Multi-Tenant Security",
    color: "mint",
    phases: buildRichTrackPhases("sql", "SQL & PostgreSQL", SQL_PHASES),
  },
  {
    id: "js_react",
    name: "JavaScript, React & Next.js",
    tagline: "Accessible Components, Async Hooks, App Router, Security & Web Vitals",
    color: "lavender",
    phases: buildRichTrackPhases("js_react", "JS & React", JS_REACT_PHASES),
  },
  {
    id: "dsa",
    name: "DSA & Coding Interviews",
    tagline: "Arrays, Hashing, Sliding Window, Stacks, Trees, Graphs & DP paired with Real Production Systems",
    color: "cyan",
    phases: buildRichTrackPhases("dsa", "DSA & Systems", DSA_PHASES),
  },
  {
    id: "ml",
    name: "Machine Learning & Data Science",
    tagline: "Features, Leakage Prevention, Precision/Recall, Model Serving & Drift Monitoring",
    color: "yellow",
    phases: buildRichTrackPhases("ml", "Machine Learning", ML_PHASES),
  },
  {
    id: "llm",
    name: "Gen-AI, LLMs, RAG & Agents",
    tagline: "Tokens, Structured JSON, Embeddings, Hybrid Search, Grounded RAG, Evals & Guardrails",
    color: "pink",
    phases: buildRichTrackPhases("llm", "LLMs & RAG", LLM_PHASES),
  },
  {
    id: "tools",
    name: "Company Tools (Git, Jira, Figma, Postman, Sentry)",
    tagline: "Full MNC Workflow: Planning, Design Tokens, API Testing, E2E Specs, Docker & Observability",
    color: "acid",
    phases: buildRichTrackPhases("tools", "MNC Tools", TOOLS_PHASES),
  },
  {
    id: "sysdesign",
    name: "System Design (LLD & HLD)",
    tagline: "P99 Latency, Caching Stampedes, Sharding, CAP, Idempotency, Queues & High-Scale MNC Blueprints",
    color: "cyan",
    phases: buildRichTrackPhases("sysdesign", "System Design", SYSDESIGN_PHASES),
  },
  {
    id: "devops",
    name: "Cloud, Linux, Docker & DevOps",
    tagline: "Linux Signals, Nginx TLS, Multi-Stage Docker, GitHub CI/CD, Kubernetes, Tracing & Zero-Downtime Rollouts",
    color: "mint",
    phases: buildRichTrackPhases("devops", "Cloud & DevOps", DEVOPS_PHASES),
  },
];
