import { runPythonInPyodide, runSqlInBrowserWasm } from "./browser-runner";
import { executeSandboxedTransformCode } from "./workflows/code-sandbox";

export type BugDrillLanguage = "javascript" | "python" | "java" | "sql";

export interface BugDrillCheckResult {
  name: string;
  passed: boolean;
  detail: string;
}

export interface BugDrillEvaluation {
  passedAll: boolean;
  passedCount: number;
  totalCount: number;
  results: BugDrillCheckResult[];
  summary: string;
}

export interface ProductionBugDrill {
  id: string;
  ticketKey: string;
  title: string;
  severity: "P0" | "P1";
  language: BugDrillLanguage;
  category: string;
  symptom: string;
  productionLog: string;
  brokenCode: string;
  referenceFix: string;
  hint: string;
  rootCauseSummary: string;
}

export const PRODUCTION_BUG_DRILLS: ProductionBugDrill[] = [
  {
    id: "bug-coupon-zero",
    ticketKey: "INC-1041",
    title: "Checkout API Returns Negative Total or NaN on 100% Coupon",
    severity: "P0",
    language: "javascript",
    category: "Backend & FinTech",
    symptom:
      "When a customer applies a 100%+ coupon or sends invalid quantity <= 0, calculatePayable() returns negative rupees or NaN instead of clamping to 0 / rejecting invalid input.",
    productionLog: `[ERROR] POST /api/checkout/quote 500 Internal Server Error
  payload: { pricePaise: 49900, qty: 1, couponPct: 120 }
  computed payablePaise: -9980  <-- Razorpay rejected negative amount!
  payload2: { pricePaise: 49900, qty: 0, couponPct: 10 }
  expected: { status: 400 } but received { status: 200, payablePaise: 0 }`,
    brokenCode: `function calculatePayable(pricePaise, qty, couponPct) {
  const subtotal = pricePaise * qty;
  const discount = Math.floor((subtotal * couponPct) / 100);
  return { status: 200, payablePaise: subtotal - discount };
}`,
    referenceFix: `function calculatePayable(pricePaise, qty, couponPct) {
  if (pricePaise <= 0 || qty <= 0) {
    return { status: 400, payablePaise: 0 };
  }
  const safePct = Math.min(100, Math.max(0, Number(couponPct) || 0));
  const subtotal = pricePaise * qty;
  const discount = Math.floor((subtotal * safePct) / 100);
  return { status: 200, payablePaise: Math.max(0, subtotal - discount) };
}`,
    hint: "Guard `pricePaise <= 0 || qty <= 0` with `{ status: 400, payablePaise: 0 }`, and clamp `couponPct` between 0 and 100 before subtracting the discount.",
    rootCauseSummary:
      "Missing input validation for non-positive quantity/price and unclamped discount percentage allowed negative payment amounts.",
  },
  {
    id: "bug-upi-idempotency",
    ticketKey: "INC-1042",
    title: "Duplicate UPI Webhook Credits Wallet Twice",
    severity: "P0",
    language: "javascript",
    category: "Payments & Reliability",
    symptom:
      "Payment gateways retry webhooks on network timeouts. processWebhook() credits the user's wallet every time the same paymentId arrives instead of ignoring duplicates.",
    productionLog: `[WARN] POST /api/webhooks/upi retry #2 for paymentId=pay_99812
[ERROR] Reconciliation mismatch: user_42 credited ₹1000 instead of ₹500
  seenIds was checked AFTER crediting or never updated!`,
    brokenCode: `function processWebhook(walletBalance, seenIds, event) {
  const nextBalance = walletBalance + event.amount;
  return { balance: nextBalance, duplicate: false, seenIds };
}`,
    referenceFix: `function processWebhook(walletBalance, seenIds, event) {
  if (seenIds.includes(event.paymentId)) {
    return { balance: walletBalance, duplicate: true, seenIds };
  }
  const nextSeen = seenIds.concat([event.paymentId]);
  return { balance: walletBalance + event.amount, duplicate: false, seenIds: nextSeen };
}`,
    hint: "Check `seenIds.includes(event.paymentId)` first. If already seen, return `{ balance: walletBalance, duplicate: true, seenIds }`; otherwise return `seenIds: seenIds.concat([event.paymentId])` with the credited balance.",
    rootCauseSummary:
      "Webhook handler lacked idempotency tracking, causing retried gateway callbacks to double-credit balances.",
  },
  {
    id: "bug-pagination-offbyone",
    ticketKey: "INC-1043",
    title: "Off-By-One Pagination Drops Every 10th Student Record",
    severity: "P1",
    language: "javascript",
    category: "REST APIs",
    symptom:
      "Page 1 shows items 0..9, but Page 2 starts at index 11 instead of 10, silently dropping student #10 from the Placement Shortlist.",
    productionLog: `[BUG] GET /api/students?page=2&pageSize=10
  Expected first item: student_11 (index 10)
  Actual first item:   student_12 (index 11)
  1 record silently skipped on every page boundary!`,
    brokenCode: `function paginateItems(items, page, pageSize) {
  const safePage = Math.max(1, page);
  const start = (safePage - 1) * pageSize + (safePage > 1 ? 1 : 0);
  return items.slice(start, start + pageSize);
}`,
    referenceFix: `function paginateItems(items, page, pageSize) {
  const safePage = Math.max(1, page);
  const start = (safePage - 1) * pageSize;
  return items.slice(start, start + pageSize);
}`,
    hint: "For 1-indexed pages, the 0-based start offset is strictly `(safePage - 1) * pageSize` — remove the extra `+ 1` shift.",
    rootCauseSummary:
      "An unnecessary `+ 1` offset on page > 1 shifted slice boundaries by one element per page.",
  },
  {
    id: "bug-jwt-role-bypass",
    ticketKey: "INC-1044",
    title: "Admin Guard Fails Closed Only on Uppercase Role String",
    severity: "P0",
    language: "javascript",
    category: "AppSec & Auth",
    symptom:
      "canAccessAdminPanel() checks `role !== 'student'`, accidentally granting admin access to `guest`, `null`, or empty strings instead of using a strict allowlist.",
    productionLog: `[SECURITY] Unauthorized access to /api/admin/export
  session.role = "guest" (or undefined)
  canAccessAdminPanel("guest") returned true <-- DENYLIST BUG!`,
    brokenCode: `function canAccessAdminPanel(role) {
  return role !== "student";
}`,
    referenceFix: `function canAccessAdminPanel(role) {
  const normalized = typeof role === "string" ? role.trim().toLowerCase() : "";
  return normalized === "admin" || normalized === "superadmin";
}`,
    hint: "Never use a denylist (`!== 'student'`). Normalize `role` safely and allowlist ONLY `'admin'` and `'superadmin'`.",
    rootCauseSummary:
      "Denylist authorization (`role !== 'student'`) failed open for unexpected or missing roles.",
  },
  {
    id: "bug-py-mutable-default",
    ticketKey: "INC-1045",
    title: "Python Mutable Default List Leaks Cart Items Across Users",
    severity: "P0",
    language: "python",
    category: "Python Backend",
    symptom:
      "Student B sees Student A's cart items because `add_to_cart(item, cart=[])` shares one list object across every function call.",
    productionLog: `[CRITICAL] Data leakage in cart_service.py
  call 1: add_to_cart("Book") -> ["Book"]
  call 2: add_to_cart("Pen")  -> ["Book", "Pen"]  <-- Leaked previous user's cart!`,
    brokenCode: `def add_to_cart(item, cart=[]):
    cart.append(item)
    return cart`,
    referenceFix: `def add_to_cart(item, cart=None):
    if cart is None:
        cart = []
    cart.append(item)
    return cart`,
    hint: "Replace `cart=[]` with `cart=None` and initialize `if cart is None: cart = []` inside the function body.",
    rootCauseSummary:
      "Python evaluates default arguments once at function definition time, so mutable defaults like `[]` persist across calls.",
  },
  {
    id: "bug-py-float-paise",
    ticketKey: "INC-1046",
    title: "Floating-Point Precision Mismatch Breaks GST Invoice Check",
    severity: "P1",
    language: "python",
    category: "Python FinTech",
    symptom:
      "Using raw float addition (`0.1 + 0.2 == 0.3` is False in IEEE-754) causes exact-amount invoice checks to fail in production.",
    productionLog: `[ERROR] Invoice verification failed for order #8821
  0.1 + 0.2 produced 0.30000000000000004 != 0.3
  Use integer paise or round(..., 2) / Decimal!`,
    brokenCode: `def amounts_match(subtotal, tax, expected_total):
    return (subtotal + tax) == expected_total`,
    referenceFix: `def amounts_match(subtotal, tax, expected_total):
    return round(subtotal + tax, 2) == round(expected_total, 2)`,
    hint: "Compare currency values using `round(subtotal + tax, 2) == round(expected_total, 2)` (or `Decimal` / integer paise) instead of raw binary float equality.",
    rootCauseSummary:
      "Binary floating-point arithmetic introduces sub-cent representation noise that breaks direct `==` checks.",
  },
  {
    id: "bug-py-rate-limiter",
    ticketKey: "INC-1047",
    title: "Rate Limiter Off-By-One Allows Unlimited Requests on Empty Window",
    severity: "P1",
    language: "python",
    category: "Reliability",
    symptom:
      "`is_allowed()` uses `>` instead of `<` against `limit`, blocking valid users and allowing abusive bursts.",
    productionLog: `[ALERT] Login brute-force guard inverted on /api/auth
  recent_count=12, limit=5 -> is_allowed returned True!`,
    brokenCode: `def is_allowed(recent_count, limit):
    return recent_count > limit`,
    referenceFix: `def is_allowed(recent_count, limit):
    if limit <= 0:
        return False
    return recent_count < limit`,
    hint: "A request is allowed only when `limit > 0` and `recent_count < limit` (strictly below the cap).",
    rootCauseSummary:
      "Inverted comparison operator (`>` instead of `<`) flipped the rate limiter's allow/deny policy.",
  },
  {
    id: "bug-java-null-order",
    ticketKey: "INC-1048",
    title: "NullPointerException When Optional Promo Code Is Null",
    severity: "P0",
    language: "java",
    category: "Java Backend",
    symptom:
      "Calling `promoCode.equals(\"SAVE10\")` crashes with `NullPointerException` for 85% of orders that don't have a promo code.",
    productionLog: `java.lang.NullPointerException: Cannot invoke "String.equals(Object)" because "promoCode" is null
  at com.roleloop.OrderService.hasSave10(OrderService.java:3)`,
    brokenCode: `public class OrderService {
    public static boolean hasSave10(String promoCode) {
        return promoCode.equals("SAVE10");
    }
}`,
    referenceFix: `public class OrderService {
    public static boolean hasSave10(String promoCode) {
        return "SAVE10".equals(promoCode);
    }
}`,
    hint: "Call `\"SAVE10\".equals(promoCode)` (constant-first) or check `promoCode != null && promoCode.equals(\"SAVE10\")`.",
    rootCauseSummary:
      "Invoking `.equals()` on a nullable parameter threw `NullPointerException`; constant-first `.equals()` or null-guard makes it null-safe.",
  },
  {
    id: "bug-java-integer-cache",
    ticketKey: "INC-1049",
    title: "Java Boxed Integer `==` Fails for Order IDs Above 127",
    severity: "P1",
    language: "java",
    category: "Java Core",
    symptom:
      "`sameOrder(100, 100)` passed in unit tests (JVM caches -128..127), but `sameOrder(500, 500)` returned `false` in production!",
    productionLog: `[BUG] Order ownership check failed for orderId=500
  Integer.valueOf(500) == Integer.valueOf(500) evaluated to false!`,
    brokenCode: `import java.util.Objects;

public class OrderMatcher {
    public static boolean sameOrder(Integer a, Integer b) {
        return a == b;
    }
}`,
    referenceFix: `import java.util.Objects;

public class OrderMatcher {
    public static boolean sameOrder(Integer a, Integer b) {
        return Objects.equals(a, b);
    }
}`,
    hint: "Replace reference comparison `a == b` with `Objects.equals(a, b)` (or null-safe `a.equals(b)`).",
    rootCauseSummary:
      "`==` on boxed `Integer` compares object references, which only match for cached values `-128..127`.",
  },
  {
    id: "bug-sql-null-not-in",
    ticketKey: "INC-1050",
    title: "SQL `NOT IN` Returns Zero Rows When Subquery Contains NULL",
    severity: "P0",
    language: "sql",
    category: "SQL & Databases",
    symptom:
      "The query to find students who haven't submitted today returns 0 rows whenever a single row in `submissions` has `student_id IS NULL`.",
    productionLog: `[WARN] At-Risk Nudge job returned 0 students (expected 42)
  SQL three-valued logic: id NOT IN (1, 2, NULL) evaluates to UNKNOWN!`,
    brokenCode: `SELECT s.id, s.name
FROM students s
WHERE s.id NOT IN (
  SELECT student_id FROM submissions
);`,
    referenceFix: `SELECT s.id, s.name
FROM students s
WHERE NOT EXISTS (
  SELECT 1 FROM submissions sub
  WHERE sub.student_id = s.id
);`,
    hint: "Rewrite `NOT IN` using `WHERE NOT EXISTS (SELECT 1 FROM submissions sub WHERE sub.student_id = s.id)` (or filter `WHERE student_id IS NOT NULL` inside the subquery).",
    rootCauseSummary:
      "In SQL three-valued logic, `NOT IN` against any set containing `NULL` yields `UNKNOWN` for every row.",
  },
  {
    id: "bug-sql-unindexed-scan",
    ticketKey: "INC-1051",
    title: "Non-Sargable `EXTRACT(YEAR FROM created_at)` Causes Full Table Scan Timeout",
    severity: "P1",
    language: "sql",
    category: "SQL Performance",
    symptom:
      "Wrapping the indexed column `created_at` inside `EXTRACT(YEAR FROM created_at) = 2026` disables the B-Tree index and scans all 2M rows.",
    productionLog: `[SLOW QUERY] 4,820ms · Seq Scan on orders (rows=2,140,000)
  Index idx_orders_created_at was IGNORED because created_at is wrapped in EXTRACT(YEAR FROM ...)!`,
    brokenCode: `SELECT id, total_paise
FROM orders
WHERE EXTRACT(YEAR FROM created_at) = 2026;`,
    referenceFix: `SELECT id, total_paise
FROM orders
WHERE created_at >= '2026-01-01'
  AND created_at < '2027-01-01';`,
    hint: "Keep `created_at` unwrapped on the left side using a sargable range predicate: `created_at >= '2026-01-01' AND created_at < '2027-01-01'`.",
    rootCauseSummary:
      "Applying a function to an indexed column prevents B-Tree index range scans; range bounds restore index usage.",
  },
  {
    id: "bug-sql-duplicate-join",
    ticketKey: "INC-1052",
    title: "Revenue Report Missing GROUP BY Fails on PostgreSQL Strict Mode",
    severity: "P1",
    language: "sql",
    category: "SQL Analytics",
    symptom:
      "Selecting `department` alongside `SUM(fee_paise)` without `GROUP BY department` throws a PostgreSQL aggregation error in production.",
    productionLog: `ERROR: column "students.department" must appear in the GROUP BY clause or be used in an aggregate function`,
    brokenCode: `SELECT department, SUM(fee_paise) AS total_fees
FROM students
WHERE paid = true
ORDER BY total_fees DESC;`,
    referenceFix: `SELECT department, SUM(fee_paise) AS total_fees
FROM students
WHERE paid = true
GROUP BY department
ORDER BY total_fees DESC;`,
    hint: "Add `GROUP BY department` after the `WHERE` clause and before `ORDER BY`.",
    rootCauseSummary:
      "Mixing non-aggregated columns with `SUM()` without `GROUP BY` violates standard SQL and PostgreSQL strict mode.",
  },
];

function normalizeJsFunctionDecls(code: string): string {
  return code.replace(
    /\bfunction\s+([A-Za-z_$][\w$]*)\s*\(([^)]*)\)\s*\{/g,
    "const $1 = ($2) => {"
  );
}

function runSandboxedBugFn(
  code: string,
  fnName: string,
  callExpr: string,
  input: Record<string, unknown> = {}
): unknown {
  const normalized = normalizeJsFunctionDecls(code);
  return executeSandboxedTransformCode({
    codeScript: `${normalized}\nreturn ${callExpr};`,
    input,
    trigger: {},
    context: { fnName },
  });
}

function evaluateJsDrill(drillId: string, code: string): BugDrillCheckResult[] {
  const fnNameMap: Record<string, string> = {
    "bug-coupon-zero": "calculatePayable",
    "bug-upi-idempotency": "processWebhook",
    "bug-pagination-offbyone": "paginateItems",
    "bug-jwt-role-bypass": "canAccessAdminPanel",
  };
  const fnName = fnNameMap[drillId];
  if (!fnName) return [];

  try {
    const fnDefined = runSandboxedBugFn(code, fnName, `Boolean(${fnName})`);
    if (fnDefined !== true) {
      return [
        {
          name: `Function ${fnName} defined`,
          passed: false,
          detail: `Expected function \`${fnName}\` to be defined.`,
        },
      ];
    }
  } catch (err) {
    return [
      {
        name: "Syntax & Sandbox Safety",
        passed: false,
        detail: err instanceof Error ? err.message : "Syntax error in code",
      },
    ];
  }

  try {
    if (drillId === "bug-coupon-zero") {
      const r1 = runSandboxedBugFn(code, fnName, `calculatePayable(49900, 1, 20)`) as { status?: number; payablePaise?: number };
      const r2 = runSandboxedBugFn(code, fnName, `calculatePayable(49900, 1, 120)`) as { status?: number; payablePaise?: number };
      const r3 = runSandboxedBugFn(code, fnName, `calculatePayable(49900, 0, 10)`) as { status?: number; payablePaise?: number };
      const r4 = runSandboxedBugFn(code, fnName, `calculatePayable(-100, 2, 10)`) as { status?: number; payablePaise?: number };
      return [
        {
          name: "Normal 20% coupon (₹499 -> ₹399.20)",
          passed: r1?.status === 200 && r1?.payablePaise === 39920,
          detail: `Got ${JSON.stringify(r1)}`,
        },
        {
          name: "Clamps 120% coupon to ₹0 (never negative)",
          passed: r2?.status === 200 && r2?.payablePaise === 0,
          detail: `Got ${JSON.stringify(r2)}`,
        },
        {
          name: "Rejects qty = 0 with HTTP 400",
          passed: r3?.status === 400 && r3?.payablePaise === 0,
          detail: `Got ${JSON.stringify(r3)}`,
        },
        {
          name: "Rejects negative price with HTTP 400",
          passed: r4?.status === 400 && r4?.payablePaise === 0,
          detail: `Got ${JSON.stringify(r4)}`,
        },
      ];
    }

    if (drillId === "bug-upi-idempotency") {
      const normalized = normalizeJsFunctionDecls(code);
      const out = executeSandboxedTransformCode({
        codeScript: `${normalized}
const first = processWebhook(1000, [], { paymentId: "pay_1", amount: 500 });
const seen1 = first && first.seenIds ? first.seenIds : [];
const retry = processWebhook(first ? first.balance : 1500, seen1, { paymentId: "pay_1", amount: 500 });
const seen2 = retry && retry.seenIds ? retry.seenIds : seen1;
const second = processWebhook(retry ? retry.balance : 1500, seen2, { paymentId: "pay_2", amount: 250 });
return { first, retry, second };`,
        input: {},
        trigger: {},
        context: {},
      }) as {
        first?: { balance?: number; duplicate?: boolean };
        retry?: { balance?: number; duplicate?: boolean };
        second?: { balance?: number; duplicate?: boolean };
      };
      return [
        {
          name: "First webhook credits ₹500 cleanly",
          passed: out?.first?.balance === 1500 && out?.first?.duplicate === false,
          detail: `Got ${JSON.stringify(out?.first)}`,
        },
        {
          name: "Duplicate retry for pay_1 is ignored (balance stays 1500)",
          passed: out?.retry?.balance === 1500 && out?.retry?.duplicate === true,
          detail: `Got ${JSON.stringify(out?.retry)}`,
        },
        {
          name: "New paymentId pay_2 still credits ₹250",
          passed: out?.second?.balance === 1750 && out?.second?.duplicate === false,
          detail: `Got ${JSON.stringify(out?.second)}`,
        },
      ];
    }

    if (drillId === "bug-pagination-offbyone") {
      const normalized = normalizeJsFunctionDecls(code);
      const items = Array.from({ length: 25 }, (_, i) => i + 1);
      const out = executeSandboxedTransformCode({
        codeScript: `${normalized}
return {
  p1: paginateItems($input.items, 1, 10),
  p2: paginateItems($input.items, 2, 10),
  p3: paginateItems($input.items, 3, 10),
};`,
        input: { items },
        trigger: {},
        context: {},
      }) as { p1?: number[]; p2?: number[]; p3?: number[] };
      const p1 = out?.p1;
      const p2 = out?.p2;
      const p3 = out?.p3;
      return [
        {
          name: "Page 1 returns items 1..10",
          passed: Array.isArray(p1) && p1.length === 10 && p1[0] === 1 && p1[9] === 10,
          detail: `Got [${Array.isArray(p1) ? p1.slice(0, 3).join(",") + "..." : String(p1)}]`,
        },
        {
          name: "Page 2 starts at item 11 (no skipped record)",
          passed: Array.isArray(p2) && p2.length === 10 && p2[0] === 11 && p2[9] === 20,
          detail: `Got first=${Array.isArray(p2) ? p2[0] : String(p2)}, len=${Array.isArray(p2) ? p2.length : 0}`,
        },
        {
          name: "Page 3 returns remaining 5 items (21..25)",
          passed: Array.isArray(p3) && p3.length === 5 && p3[0] === 21 && p3[4] === 25,
          detail: `Got len=${Array.isArray(p3) ? p3.length : 0}, first=${Array.isArray(p3) ? p3[0] : String(p3)}`,
        },
      ];
    }

    if (drillId === "bug-jwt-role-bypass") {
      const normalized = normalizeJsFunctionDecls(code);
      const out = executeSandboxedTransformCode({
        codeScript: `${normalized}
return {
  admin: canAccessAdminPanel("admin"),
  superadmin: canAccessAdminPanel("superadmin"),
  upper: canAccessAdminPanel("ADMIN"),
  student: canAccessAdminPanel("student"),
  guest: canAccessAdminPanel("guest"),
  empty: canAccessAdminPanel(""),
  nullVal: canAccessAdminPanel(null),
  undefVal: canAccessAdminPanel(undefined),
};`,
        input: {},
        trigger: {},
        context: {},
      }) as Record<string, unknown>;
      return [
        {
          name: "Allows admin and superadmin",
          passed: out?.admin === true && out?.superadmin === true && out?.upper === true,
          detail: `admin=${String(out?.admin)}, superadmin=${String(out?.superadmin)}`,
        },
        {
          name: "Blocks student",
          passed: out?.student === false,
          detail: `student=${String(out?.student)}`,
        },
        {
          name: "Blocks guest / unknown / null / undefined (fail-closed)",
          passed:
            out?.guest === false &&
            out?.empty === false &&
            out?.nullVal === false &&
            out?.undefVal === false,
          detail: `guest=${String(out?.guest)}, null=${String(out?.nullVal)}`,
        },
      ];
    }
  } catch (err) {
    return [
      {
        name: "Runtime Execution",
        passed: false,
        detail: err instanceof Error ? err.message : "Runtime error during regression test",
      },
    ];
  }

  return [];
}

function evaluateStaticRegressionDrill(drillId: string, code: string): BugDrillCheckResult[] {
  const src = code.trim();
  if (!src) {
    return [{ name: "Non-empty solution", passed: false, detail: "Editor is empty." }];
  }

  switch (drillId) {
    case "bug-py-mutable-default": {
      const noMutableDefault = !/def\s+add_to_cart\s*\([^)]*=\s*\[\s*\]/.test(src);
      const usesNoneDefault = /def\s+add_to_cart\s*\([^)]*cart\s*=\s*None/.test(src);
      const initializesFreshList = /cart\s+is\s+None|cart\s*==\s*None/.test(src) && /cart\s*=\s*\[\s*\]/.test(src);
      const appendsAndReturns = /cart\.append\s*\(\s*item\s*\)/.test(src) && /return\s+cart/.test(src);
      return [
        { name: "Removed mutable default `cart=[]`", passed: noMutableDefault, detail: noMutableDefault ? "Clean signature" : "Still uses `cart=[]`" },
        { name: "Defaults `cart=None` and creates a fresh list per call", passed: usesNoneDefault && initializesFreshList, detail: usesNoneDefault && initializesFreshList ? "Fresh list isolated per caller" : "Use `cart=None` + `if cart is None: cart = []`" },
        { name: "Preserves append & return behavior", passed: appendsAndReturns, detail: appendsAndReturns ? "Returns updated cart" : "Keep `cart.append(item)` and `return cart`" },
      ];
    }
    case "bug-py-float-paise": {
      const usesSafeCompare = /round\s*\(|Decimal\s*\(|math\.isclose\s*\(|abs\s*\(/.test(src);
      const noRawEquality = !/return\s*\(\s*subtotal\s*\+\s*tax\s*\)\s*==\s*expected_total\b/.test(src);
      return [
        { name: "Eliminates raw binary float `==` trap", passed: noRawEquality, detail: noRawEquality ? "No raw float equality" : "Still comparing raw floats directly" },
        { name: "Uses `round(..., 2)`, `Decimal`, or `math.isclose`", passed: usesSafeCompare, detail: usesSafeCompare ? "Safe monetary comparison detected" : "Wrap values with `round(..., 2)` or `Decimal`" },
      ];
    }
    case "bug-py-rate-limiter": {
      const usesLessThan = /recent_count\s*<\s*limit/.test(src);
      const noInvertedGreater = !/recent_count\s*>\s*limit/.test(src);
      const handlesNonPositiveLimit = /limit\s*<=\s*0|limit\s*>\s*0/.test(src);
      return [
        { name: "Fixes inverted comparison (`recent_count < limit`)", passed: usesLessThan && noInvertedGreater, detail: usesLessThan ? "Allows only below limit" : "Replace `>` with `<`" },
        { name: "Guards non-positive `limit <= 0`", passed: handlesNonPositiveLimit, detail: handlesNonPositiveLimit ? "Fails closed on zero/negative limit" : "Check `if limit <= 0: return False`" },
      ];
    }
    case "bug-java-null-order": {
      const safeConstantFirst = /"SAVE10"\s*\.equals\s*\(\s*promoCode\s*\)/.test(src);
      const safeNullGuard = /promoCode\s*!=\s*null\s*&&\s*promoCode\.equals\s*\(\s*"SAVE10"\s*\)/.test(src) || /Objects\.equals\s*\(/.test(src);
      const passed = safeConstantFirst || safeNullGuard;
      return [
        { name: "Null-safe String comparison (no NPE on null)", passed, detail: passed ? "Handles null promoCode safely" : "Use `\"SAVE10\".equals(promoCode)` or check `promoCode != null`" },
      ];
    }
    case "bug-java-integer-cache": {
      const noDoubleEquals = !/return\s+a\s*==\s*b\s*;/.test(src);
      const usesValueEquals = /Objects\.equals\s*\(\s*a\s*,\s*b\s*\)|a\.equals\s*\(\s*b\s*\)/.test(src);
      return [
        { name: "Removes boxed reference `a == b`", passed: noDoubleEquals, detail: noDoubleEquals ? "Reference check removed" : "Still using `a == b`" },
        { name: "Uses `Objects.equals(a, b)` for value equality", passed: usesValueEquals, detail: usesValueEquals ? "Value equality works for IDs > 127" : "Use `Objects.equals(a, b)`" },
      ];
    }
    case "bug-sql-null-not-in": {
      const usesNotExists = /\bNOT\s+EXISTS\b/i.test(src) && /\bsubmissions\b/i.test(src);
      const filtersNullNotIn = /\bNOT\s+IN\b/i.test(src) && /\bstudent_id\s+IS\s+NOT\s+NULL\b/i.test(src);
      const usesLeftJoinNull = /\bLEFT\s+JOIN\b/i.test(src) && /\bIS\s+NULL\b/i.test(src);
      const passed = usesNotExists || filtersNullNotIn || usesLeftJoinNull;
      return [
        { name: "NULL-safe anti-join (`NOT EXISTS`, `LEFT JOIN ... IS NULL`, or `IS NOT NULL`)", passed, detail: passed ? "Safe against NULLs in submissions" : "Rewrite using `NOT EXISTS` or add `WHERE student_id IS NOT NULL`" },
      ];
    }
    case "bug-sql-unindexed-scan": {
      const noYearFunc = !/\bYEAR\s*\(\s*created_at\s*\)|\bEXTRACT\s*\(\s*YEAR\s+FROM\s+created_at\s*\)/i.test(src);
      const usesSargableRange = /created_at\s*>=\s*['"]2026-01-01['"]/i.test(src) && /created_at\s*<\s*['"]2027-01-01['"]|created_at\s*<=\s*['"]2026-12-31/i.test(src);
      return [
        { name: "Removes non-sargable `EXTRACT(YEAR FROM created_at)` wrapper", passed: noYearFunc, detail: noYearFunc ? "Column unwrapped for B-Tree index" : "Still wrapping `created_at` in `EXTRACT(YEAR FROM ...)` or `YEAR()`" },
        { name: "Uses indexed range bounds (`2026-01-01` .. `2027-01-01`)", passed: usesSargableRange, detail: usesSargableRange ? "B-Tree index range scan enabled" : "Use `created_at >= '2026-01-01' AND created_at < '2027-01-01'`" },
      ];
    }
    case "bug-sql-duplicate-join": {
      const hasGroupBy = /\bGROUP\s+BY\s+department\b/i.test(src);
      const hasSum = /\bSUM\s*\(\s*fee_paise\s*\)/i.test(src);
      return [
        { name: "Adds `GROUP BY department` for strict SQL compliance", passed: hasGroupBy, detail: hasGroupBy ? "Valid PostgreSQL aggregation" : "Missing `GROUP BY department`" },
        { name: "Preserves `SUM(fee_paise)` revenue aggregation", passed: hasSum, detail: hasSum ? "Revenue sum preserved" : "Keep `SUM(fee_paise)`" },
      ];
    }
    default:
      return [];
  }
}

export function evaluateProductionBugDrill(
  drillId: string,
  code: string
): BugDrillEvaluation {
  const drill = PRODUCTION_BUG_DRILLS.find((d) => d.id === drillId);
  if (!drill) {
    return {
      passedAll: false,
      passedCount: 0,
      totalCount: 0,
      results: [],
      summary: "Unknown bug drill.",
    };
  }

  const results =
    drill.language === "javascript"
      ? evaluateJsDrill(drill.id, code)
      : evaluateStaticRegressionDrill(drill.id, code);

  const passedCount = results.filter((r) => r.passed).length;
  const totalCount = results.length;
  const passedAll = totalCount > 0 && passedCount === totalCount;

  return {
    passedAll,
    passedCount,
    totalCount,
    results,
    summary: passedAll
      ? `Incident ${drill.ticketKey} resolved — all ${totalCount}/${totalCount} regression checks passed.`
      : `${passedCount}/${totalCount} regression checks passed. Review the production log and failing checks below.`,
  };
}

/**
 * Real browser-runtime Bug Drill evaluator:
 * - JavaScript drills: pure-JS AST sandbox (`executeSandboxedTransformCode`).
 * - Python drills: real Pyodide 3.12 WebAssembly assertions (falls back to static checks if CDN unavailable).
 * - SQL drills: real PGlite PostgreSQL WebAssembly assertions (falls back to static checks if WASM unavailable).
 * - Java drills: static regression assertions (safe in-browser, ₹0 server load).
 */
export async function evaluateProductionBugDrillAsync(
  drillId: string,
  code: string
): Promise<BugDrillEvaluation> {
  const drill = PRODUCTION_BUG_DRILLS.find((d) => d.id === drillId);
  if (!drill) return evaluateProductionBugDrill(drillId, code);

  if (drill.language === "python") {
    const harnessMap: Record<string, string> = {
      "bug-py-mutable-default": `
a = add_to_cart("Book")
b = add_to_cart("Pen")
print("RL_CHECK_1=" + ("PASS" if a == ["Book"] and b == ["Pen"] else "FAIL:" + str(a) + "|" + str(b)))`,
      "bug-py-float-paise": `
r1 = amounts_match(0.1, 0.2, 0.3)
r2 = amounts_match(10.0, 2.0, 13.0)
print("RL_CHECK_1=" + ("PASS" if r1 is True and r2 is False else "FAIL:" + str(r1) + "|" + str(r2)))`,
      "bug-py-rate-limiter": `
r1 = is_allowed(2, 5)
r2 = is_allowed(5, 5)
r3 = is_allowed(0, 0)
print("RL_CHECK_1=" + ("PASS" if r1 is True and r2 is False and r3 is False else "FAIL:" + str(r1) + "|" + str(r2) + "|" + str(r3)))`,
    };
    const harness = harnessMap[drill.id];
    if (harness) {
      try {
        const res = await runPythonInPyodide(`${code}\n${harness}`);
        if (res.runtime === "pyodide" && res.output.includes("RL_CHECK_1=")) {
          const passed = res.output.includes("RL_CHECK_1=PASS");
          return {
            passedAll: passed,
            passedCount: passed ? 1 : 0,
            totalCount: 1,
            results: [
              {
                name: "Python 3.12 (Pyodide WASM) Runtime Assertion",
                passed,
                detail: passed
                  ? "All live Python assertions passed cleanly."
                  : res.output.trim().slice(0, 220),
              },
            ],
            summary: passed
              ? `Incident ${drill.ticketKey} resolved — passed live Python 3.12 runtime checks.`
              : "Python 3.12 runtime assertion failed — review output and retry.",
          };
        }
      } catch {
        // Fall through to deterministic static regression verifier
      }
    }
  }

  if (drill.language === "sql") {
    const setupMap: Record<string, { setup: string; checkRows: (out: string) => boolean }> = {
      "bug-sql-null-not-in": {
        setup: `DROP TABLE IF EXISTS submissions; DROP TABLE IF EXISTS students;
CREATE TABLE students (id INT, name TEXT);
INSERT INTO students VALUES (1,'Aarav'),(2,'Diya'),(3,'Rohan');
CREATE TABLE submissions (student_id INT);
INSERT INTO submissions VALUES (1),(NULL);`,
        checkRows: (out) => out.includes("Diya") && out.includes("Rohan") && !out.includes("Aarav"),
      },
      "bug-sql-unindexed-scan": {
        setup: `DROP TABLE IF EXISTS orders;
CREATE TABLE orders (id INT, total_paise INT, created_at DATE);
INSERT INTO orders VALUES (10,49900,'2025-12-31'),(11,99900,'2026-03-10'),(12,29900,'2027-01-01');`,
        checkRows: (out) =>
          out.includes("99900") &&
          !out.includes("49900") &&
          !out.includes("29900") &&
          !/\bYEAR\s*\(\s*created_at\s*\)|\bEXTRACT\s*\(\s*YEAR\s+FROM\s+created_at\s*\)/i.test(code),
      },
      "bug-sql-duplicate-join": {
        setup: `DROP TABLE IF EXISTS students;
CREATE TABLE students (department TEXT, fee_paise INT, paid BOOLEAN);
INSERT INTO students VALUES ('CSE',1000,true),('CSE',500,true),('ECE',700,true),('ECE',900,false);`,
        checkRows: (out) => out.includes("1500") && out.includes("700"),
      },
    };
    const cfg = setupMap[drill.id];
    if (cfg) {
      try {
        const res = await runSqlInBrowserWasm(`${cfg.setup}\n${code}`);
        if (res.runtime === "sql-wasm" && res.ok) {
          const passed = cfg.checkRows(res.output);
          return {
            passedAll: passed,
            passedCount: passed ? 1 : 0,
            totalCount: 1,
            results: [
              {
                name: "PostgreSQL (PGlite WASM) Live Query Check",
                passed,
                detail: passed
                  ? "Query returned the exact expected rows in PostgreSQL WASM."
                  : `Query output did not match expected rows: ${res.output.slice(0, 180)}`,
              },
            ],
            summary: passed
              ? `Incident ${drill.ticketKey} resolved — passed live PostgreSQL WASM check.`
              : "PostgreSQL WASM result mismatch — check edge cases (NULLs, dates, GROUP BY).",
          };
        }
      } catch {
        // Fall through to static regression verifier
      }
    }
  }

  return evaluateProductionBugDrill(drillId, code);
}
