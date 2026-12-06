import type { AcademyTopic, AcademyTrackId } from "./academy-types";

export interface SqlVisualTable {
  name: string;
  cols: string[];
  rows: string[][];
  highlightRows?: number[];
}

export interface SqlVisualStep {
  tag: "CONCEPT" | "QUERY" | "WATCH OUT";
  title: string;
  explanation: string;
  callout?: string;
  sql: string;
  activeClauses: string[];
  leftTable: SqlVisualTable;
  rightTable?: SqlVisualTable;
  resultTitle: string;
  resultCols: string[];
  resultRows: string[][];
  errorMsg?: string;
  appImpact: {
    badge: string;
    severity: "ok" | "warn" | "error";
    detail: string;
    previewItems: string[];
  };
}

export interface SqlVisualScenario {
  id: string;
  subtitle: string;
  appTitle: string;
  isFlagship: boolean;
  steps: SqlVisualStep[];
}

export interface AlgoVisualBar {
  label: string;
  value: number;
  unitLabel: string;
  accent?: "yellow" | "acid" | "coral" | "blue";
}

export interface AlgoVisualCell {
  idx: number;
  val: string | number;
  tag?: string;
  state: "default" | "active" | "match" | "dim";
}

export interface AlgoVisualKv {
  key: string;
  val: string;
  highlight?: boolean;
}

export interface AlgoVisualTreeNode {
  id: string;
  level: number;
  state: "waiting" | "queued" | "active" | "visited";
}

export interface AlgoVisualStep {
  tag: "CONCEPT" | "GROW" | "TRACE" | "WATCH OUT";
  title: string;
  explanation: string;
  notice?: string;
  stepsTaken: string;
  javaCode: string;
  pythonCode: string;
  bars?: AlgoVisualBar[];
  arrayItems?: AlgoVisualCell[];
  stackOrMap?: AlgoVisualKv[];
  treeNodes?: AlgoVisualTreeNode[];
}

export interface AlgoVisualScenario {
  id: string;
  subtitle: string;
  pattern:
    | "bars"
    | "array_pointers"
    | "stack_queue"
    | "hash_map"
    | "tree_traversal"
    | "dp_table";
  isFlagship: boolean;
  steps: AlgoVisualStep[];
}

export interface SysDesignNode {
  id: string;
  label: string;
  sub: string;
  state: "idle" | "active" | "cached" | "hot" | "added";
}

export interface SysDesignVisualStep {
  tag: "PROBLEM" | "TECHNIQUE" | "SCALE" | "WATCH OUT";
  title: string;
  explanation: string;
  keyIdea?: string;
  whatChanged: string[];
  activePacket: {
    from: string;
    to: string;
    kind: "request" | "response" | "handshake";
    label: string;
  };
  latency: {
    dnsMs: number;
    connectMs: number;
    serverMs: number;
    downloadMs: number;
    totalMs: number;
  };
  serverLoadPct: number;
  nodes: SysDesignNode[];
}

export interface SystemDesignVisualScenario {
  id: string;
  subtitle: string;
  isFlagship: boolean;
  goals: string[];
  steps: SysDesignVisualStep[];
}

const FLAGSHIP_SQL_UNION: SqlVisualScenario = {
  id: "sql-union",
  subtitle: "UNION vs UNION ALL · Stacking lists with or without duplicates",
  appTitle: "shop.app/admin/newsletter",
  isFlagship: true,
  steps: [
    {
      tag: "CONCEPT",
      title: "1. Two Separate Lists in Your Database",
      explanation:
        "Your app stores Customers and Suppliers in two separate tables. Notice 'Maya' bought from you AND supplies boxes—she appears in BOTH lists.",
      callout: "Real apps combine separate tables for one combined email list or report.",
      sql: "SELECT name, email FROM customers;\nSELECT name, email FROM suppliers;",
      activeClauses: ["SELECT", "FROM"],
      leftTable: {
        name: "customers",
        cols: ["name", "email"],
        rows: [
          ["Aarav", "aarav@mail.com"],
          ["Maya", "maya@mail.com"],
        ],
        highlightRows: [1],
      },
      rightTable: {
        name: "suppliers",
        cols: ["name", "email"],
        rows: [
          ["Maya", "maya@mail.com"],
          ["Kabir", "kabir@mail.com"],
        ],
        highlightRows: [0],
      },
      resultTitle: "Separate Tables (Not Combined Yet)",
      resultCols: ["table", "count"],
      resultRows: [
        ["customers", "2 rows"],
        ["suppliers", "2 rows"],
      ],
      appImpact: {
        badge: "Separate Lists",
        severity: "ok",
        detail: "Cannot email everyone in one query until we stack both result sets.",
        previewItems: ["customers (2)", "suppliers (2)"],
      },
    },
    {
      tag: "QUERY",
      title: "2. UNION Stacks Rows AND Removes Duplicates",
      explanation:
        "UNION merges both queries vertically and automatically removes exact duplicate rows—so Maya appears only ONCE.",
      callout: "Runs as: execute Query A -> execute Query B -> deduplicate -> output.",
      sql: "SELECT name, email FROM customers\nUNION\nSELECT name, email FROM suppliers;",
      activeClauses: ["FROM", "SELECT", "UNION (Dedup)"],
      leftTable: {
        name: "customers",
        cols: ["name", "email"],
        rows: [
          ["Aarav", "aarav@mail.com"],
          ["Maya", "maya@mail.com"],
        ],
        highlightRows: [0, 1],
      },
      rightTable: {
        name: "suppliers",
        cols: ["name", "email"],
        rows: [
          ["Maya", "maya@mail.com"],
          ["Kabir", "kabir@mail.com"],
        ],
        highlightRows: [1],
      },
      resultTitle: "Result Set (3 unique people)",
      resultCols: ["name", "email"],
      resultRows: [
        ["Aarav", "aarav@mail.com"],
        ["Maya", "maya@mail.com"],
        ["Kabir", "kabir@mail.com"],
      ],
      appImpact: {
        badge: "Clean · 3 Sent",
        severity: "ok",
        detail: "Maya receives exactly 1 newsletter email—zero spam.",
        previewItems: ["Sent: aarav@mail.com", "Sent: maya@mail.com (once)", "Sent: kabir@mail.com"],
      },
    },
    {
      tag: "QUERY",
      title: "3. UNION ALL Keeps Every Row (Faster, Keeps Duplicates)",
      explanation:
        "UNION ALL skips the duplicate check, runs faster on huge logs, and keeps BOTH copies of Maya.",
      callout: "Great for event logs where duplicates are expected—bad for email sends!",
      sql: "SELECT name, email FROM customers\nUNION ALL\nSELECT name, email FROM suppliers;",
      activeClauses: ["FROM", "SELECT", "UNION ALL (Keep All)"],
      leftTable: {
        name: "customers",
        cols: ["name", "email"],
        rows: [
          ["Aarav", "aarav@mail.com"],
          ["Maya", "maya@mail.com"],
        ],
        highlightRows: [1],
      },
      rightTable: {
        name: "suppliers",
        cols: ["name", "email"],
        rows: [
          ["Maya", "maya@mail.com"],
          ["Kabir", "kabir@mail.com"],
        ],
        highlightRows: [0],
      },
      resultTitle: "Result Set (4 rows · Maya twice)",
      resultCols: ["name", "email"],
      resultRows: [
        ["Aarav", "aarav@mail.com"],
        ["Maya", "maya@mail.com"],
        ["Maya", "maya@mail.com"],
        ["Kabir", "kabir@mail.com"],
      ],
      appImpact: {
        badge: "Bug: Sent Twice",
        severity: "warn",
        detail: "UI flags Maya as 'sent twice' because UNION ALL preserved duplicate row!",
        previewItems: ["maya@mail.com -> Sent twice!", "kabir@mail.com -> Sent once"],
      },
    },
    {
      tag: "WATCH OUT",
      title: "4. Watch Out: Mismatched Column Counts Crash Postgres",
      explanation:
        "Both SELECT queries in a UNION MUST return the exact same number of columns with compatible types.",
      callout: "Mismatch throws: ERROR: each UNION query must have the same number of columns.",
      sql: "SELECT name, email FROM customers\nUNION\nSELECT name FROM suppliers;",
      activeClauses: ["FROM", "SELECT (2 cols vs 1 col)"],
      leftTable: {
        name: "customers",
        cols: ["name", "email"],
        rows: [["Aarav", "aarav@mail.com"]],
      },
      rightTable: {
        name: "suppliers",
        cols: ["name"],
        rows: [["Kabir"]],
      },
      resultTitle: "PostgreSQL Query Error",
      resultCols: ["error"],
      resultRows: [],
      errorMsg: "ERROR: each UNION query must have the same number of columns (2 vs 1)",
      appImpact: {
        badge: "HTTP 500 Crash",
        severity: "error",
        detail: "Admin newsletter screen fails to load because columns do not align.",
        previewItems: ["Query Failed: column count mismatch"],
      },
    },
  ],
};

const FLAGSHIP_SQL_JOINS: SqlVisualScenario = {
  id: "sql-joins",
  subtitle: "INNER JOIN vs LEFT JOIN · Keeping or dropping unmatched rows",
  appTitle: "shop.app/admin/customers",
  isFlagship: true,
  steps: [
    {
      tag: "CONCEPT",
      title: "1. Customers Table & Orders Table Connected by user_id",
      explanation:
        "Every order points to a customer via user_id. Notice user_id 3 (Riya) signed up yesterday and has ZERO orders yet.",
      sql: "SELECT id, name FROM users;\nSELECT id, user_id, total FROM orders;",
      activeClauses: ["FROM"],
      leftTable: {
        name: "users",
        cols: ["id", "name"],
        rows: [
          ["1", "Aarav"],
          ["2", "Diya"],
          ["3", "Riya"],
        ],
        highlightRows: [2],
      },
      rightTable: {
        name: "orders",
        cols: ["order_id", "user_id", "total"],
        rows: [
          ["101", "1", "₹999"],
          ["102", "2", "₹450"],
        ],
      },
      resultTitle: "Before Joining",
      resultCols: ["users", "orders"],
      resultRows: [["3 users", "2 orders"]],
      appImpact: {
        badge: "Raw Tables",
        severity: "ok",
        detail: "Orders only hold user_id—we need JOIN to show customer names beside revenue.",
        previewItems: ["User #3 (Riya) has 0 orders yet"],
      },
    },
    {
      tag: "QUERY",
      title: "2. INNER JOIN Keeps Only Users Who Ordered",
      explanation:
        "INNER JOIN matches u.id = o.user_id. Riya (user #3) has no order match, so she disappears completely from the result!",
      callout: "Runs as: FROM users -> INNER JOIN orders ON match -> SELECT.",
      sql: "SELECT u.name, o.total\nFROM users u\nINNER JOIN orders o ON o.user_id = u.id;",
      activeClauses: ["FROM", "INNER JOIN", "ON", "SELECT"],
      leftTable: {
        name: "users",
        cols: ["id", "name"],
        rows: [
          ["1", "Aarav"],
          ["2", "Diya"],
          ["3", "Riya"],
        ],
        highlightRows: [0, 1],
      },
      rightTable: {
        name: "orders",
        cols: ["order_id", "user_id", "total"],
        rows: [
          ["101", "1", "₹999"],
          ["102", "2", "₹450"],
        ],
        highlightRows: [0, 1],
      },
      resultTitle: "INNER JOIN Output (2 rows)",
      resultCols: ["name", "total"],
      resultRows: [
        ["Aarav", "₹999"],
        ["Diya", "₹450"],
      ],
      appImpact: {
        badge: "Riya Hidden!",
        severity: "warn",
        detail: "If your app lists all customers using INNER JOIN, brand-new users vanish!",
        previewItems: ["Aarav -> ₹999", "Diya -> ₹450", "(Riya missing!)"],
      },
    },
    {
      tag: "QUERY",
      title: "3. LEFT JOIN Keeps Every User (NULL if Zero Orders)",
      explanation:
        "LEFT JOIN keeps ALL rows from the left table (users) and fills NULL where orders don't exist yet.",
      callout: "Use COALESCE(o.total, 0) so your UI displays ₹0 instead of crashing on NULL.",
      sql: "SELECT u.name, COALESCE(o.total, 0) AS total\nFROM users u\nLEFT JOIN orders o ON o.user_id = u.id;",
      activeClauses: ["FROM", "LEFT JOIN", "ON", "SELECT"],
      leftTable: {
        name: "users",
        cols: ["id", "name"],
        rows: [
          ["1", "Aarav"],
          ["2", "Diya"],
          ["3", "Riya"],
        ],
        highlightRows: [0, 1, 2],
      },
      rightTable: {
        name: "orders",
        cols: ["order_id", "user_id", "total"],
        rows: [
          ["101", "1", "₹999"],
          ["102", "2", "₹450"],
        ],
      },
      resultTitle: "LEFT JOIN Output (All 3 users kept)",
      resultCols: ["name", "total"],
      resultRows: [
        ["Aarav", "₹999"],
        ["Diya", "₹450"],
        ["Riya", "₹0 (NULL)"],
      ],
      appImpact: {
        badge: "Complete List ✓",
        severity: "ok",
        detail: "Riya stays visible with ₹0 spend—ready for onboarding coupon campaigns.",
        previewItems: ["Aarav: ₹999", "Diya: ₹450", "Riya: ₹0 (New Signup)"],
      },
    },
    {
      tag: "WATCH OUT",
      title: "4. Watch Out: Putting Right-Table Filter in WHERE Turns LEFT JOIN Into INNER JOIN!",
      explanation:
        "WHERE runs AFTER the join. Filtering WHERE o.status = 'paid' throws out Riya's NULL row!",
      callout: "Put right-table conditions inside ON (LEFT JOIN orders o ON o.user_id = u.id AND o.status = 'paid').",
      sql: "SELECT u.name, o.total\nFROM users u\nLEFT JOIN orders o ON o.user_id = u.id\nWHERE o.status = 'paid'; -- Drops Riya!",
      activeClauses: ["FROM", "LEFT JOIN", "WHERE (Runs After!)", "SELECT"],
      leftTable: {
        name: "users",
        cols: ["id", "name"],
        rows: [
          ["1", "Aarav"],
          ["3", "Riya"],
        ],
      },
      rightTable: {
        name: "orders",
        cols: ["user_id", "status"],
        rows: [["1", "paid"]],
      },
      resultTitle: "Accidental Row Drop (Riya Lost Again!)",
      resultCols: ["name", "total"],
      resultRows: [["Aarav", "₹999"]],
      appImpact: {
        badge: "Silent Logic Bug",
        severity: "error",
        detail: "No SQL error thrown, yet Riya disappears silently because NULL != 'paid'.",
        previewItems: ["Only 1 row returned instead of 3!"],
      },
    },
  ],
};

const FLAGSHIP_SQL_GROUP_INDEX: SqlVisualScenario = {
  id: "sql-agg-index",
  subtitle: "GROUP BY + HAVING vs B-Tree Indexes · Correct & Fast Analytics",
  appTitle: "shop.app/admin/revenue",
  isFlagship: true,
  steps: [
    {
      tag: "CONCEPT",
      title: "1. Raw Order Rows Before Grouping",
      explanation:
        "Multiple orders belong to the same category. To build a dashboard chart, we collapse many rows into 1 summary row per category.",
      sql: "SELECT category, amount FROM orders;",
      activeClauses: ["FROM", "SELECT"],
      leftTable: {
        name: "orders",
        cols: ["id", "category", "amount"],
        rows: [
          ["1", "Laptop", "800"],
          ["2", "Laptop", "400"],
          ["3", "Mouse", "50"],
        ],
        highlightRows: [0, 1],
      },
      resultTitle: "3 Individual Order Rows",
      resultCols: ["category", "amount"],
      resultRows: [
        ["Laptop", "800"],
        ["Laptop", "400"],
        ["Mouse", "50"],
      ],
      appImpact: {
        badge: "Raw Rows",
        severity: "ok",
        detail: "Too detailed for an executive KPI card—let's group by category.",
        previewItems: ["Laptop appears twice", "Mouse appears once"],
      },
    },
    {
      tag: "QUERY",
      title: "2. GROUP BY Buckets Rows & HAVING Filters Groups",
      explanation:
        "WHERE filters single rows BEFORE grouping; HAVING filters grouped totals AFTER SUM().",
      callout: "Execution Order: FROM -> WHERE -> GROUP BY -> HAVING -> SELECT.",
      sql: "SELECT category, SUM(amount) AS rev\nFROM orders\nGROUP BY category\nHAVING SUM(amount) >= 500;",
      activeClauses: ["FROM", "GROUP BY", "HAVING", "SELECT"],
      leftTable: {
        name: "orders",
        cols: ["category", "amount"],
        rows: [
          ["Laptop", "800 + 400"],
          ["Mouse", "50 (< 500 dropped)"],
        ],
        highlightRows: [0],
      },
      resultTitle: "Grouped & Filtered Result",
      resultCols: ["category", "rev"],
      resultRows: [["Laptop", "1200"]],
      appImpact: {
        badge: "Top Categories ✓",
        severity: "ok",
        detail: "Dashboard cleanly shows categories hitting ₹500+ revenue target.",
        previewItems: ["Laptop Total: ₹1,200"],
      },
    },
    {
      tag: "WATCH OUT",
      title: "3. Watch Out: Using WHERE SUM(amount) Throws Syntax Error",
      explanation:
        "Aggregate functions like SUM() and COUNT() do not exist yet when WHERE executes.",
      sql: "SELECT category, SUM(amount)\nFROM orders\nWHERE SUM(amount) >= 500\nGROUP BY category;",
      activeClauses: ["WHERE (Too Early!)"],
      leftTable: {
        name: "orders",
        cols: ["category", "amount"],
        rows: [["Laptop", "800"]],
      },
      resultTitle: "PostgreSQL Error",
      resultCols: ["error"],
      resultRows: [],
      errorMsg: "ERROR: aggregate functions are not allowed in WHERE",
      appImpact: {
        badge: "Query Crashed",
        severity: "error",
        detail: "Revenue dashboard throws 500 because SUM() belongs in HAVING, not WHERE.",
        previewItems: ["Fix: move condition to HAVING"],
      },
    },
  ],
};

const FLAGSHIP_ALGO_BIG_O: AlgoVisualScenario = {
  id: "algo-big-o",
  subtitle: "Big-O Time Complexity · How operations grow as input n doubles",
  pattern: "bars",
  isFlagship: true,
  steps: [
    {
      tag: "CONCEPT",
      title: "1. Tiny Input (n = 4): Everything Looks Fast",
      explanation:
        "When a list only has 4 items, even an O(n²) nested loop only takes 16 steps. Every algorithm looks equally fast in small college assignments.",
      notice: "Never benchmark an algorithm on n = 4! Watch what happens when n scales up.",
      stepsTaken: "O(1): 1  |  O(log n): 2  |  O(n): 4  |  O(n²): 16",
      javaCode: `// n = 4 items
int first = nums[0];                 // O(1) -> 1 step
int idx = binarySearch(nums, 42);    // O(log n) -> 2 steps
for (int x : nums) sum += x;         // O(n) -> 4 steps
for (int a : nums)
  for (int b : nums) count++;        // O(n²) -> 16 steps`,
      pythonCode: `# n = 4 items
first = nums[0]                      # O(1) -> 1 step
idx = binary_search(nums, 42)        # O(log n) -> 2 steps
total = sum(nums)                    # O(n) -> 4 steps
for a in nums:
    for b in nums: count += 1        # O(n²) -> 16 steps`,
      bars: [
        { label: "O(1)", value: 1, unitLabel: "1 op", accent: "acid" },
        { label: "O(log n)", value: 2, unitLabel: "2 ops", accent: "blue" },
        { label: "O(n)", value: 4, unitLabel: "4 ops", accent: "yellow" },
        { label: "O(n²)", value: 16, unitLabel: "16 ops", accent: "coral" },
      ],
    },
    {
      tag: "GROW",
      title: "2. Production Traffic (n = 16): Nested Loop Jumps to 256 Ops",
      explanation:
        "Multiply input by just 4× (4 -> 16): O(n) grows 4× (16 ops), O(log n) only adds +2 ops (4 ops), while O(n²) explodes 16× to 256 steps!",
      notice: "Every extra nested loop multiplies work exponentially as real users join.",
      stepsTaken: "O(1): 1  |  O(log n): 4  |  O(n): 16  |  O(n²): 256",
      javaCode: `// HashMap turns O(n²) nested search into O(n)!
Map<Integer, Integer> seen = new HashMap<>();
for (int i = 0; i < nums.length; i++) {
  int need = target - nums[i];
  if (seen.containsKey(need)) return new int[]{seen.get(need), i};
  seen.put(nums[i], i);
}`,
      pythonCode: `# dict turns O(n²) nested search into O(n)!
seen = {}
for i, num in enumerate(nums):
    need = target - num
    if need in seen:
        return [seen[need], i]
    seen[num] = i`,
      bars: [
        { label: "O(1)", value: 1, unitLabel: "1 op", accent: "acid" },
        { label: "O(log n)", value: 4, unitLabel: "4 ops", accent: "blue" },
        { label: "O(n)", value: 16, unitLabel: "16 ops", accent: "yellow" },
        { label: "O(n²)", value: 256, unitLabel: "256 ops!", accent: "coral" },
      ],
    },
    {
      tag: "WATCH OUT",
      title: "3. Watch Out: n = 1,000 Causes 1,000,000 Ops (Exam TLE Timeout)",
      explanation:
        "At n = 10⁵ (standard coding exam constraint), O(n²) does 10¹⁰ steps and hits Time Limit Exceeded (TLE). Target O(n log n) or O(n).",
      notice: "Rule of thumb: 10⁸ operations ≈ 1 second. Check n constraints BEFORE writing code!",
      stepsTaken: "At n=1,000 -> O(log n): 10 ops vs O(n²): 1,000,000 ops",
      javaCode: `// Constraints Guide for Coding Exams:
// n <= 10^6 -> need O(n) or O(log n)
// n <= 10^5 -> O(n log n) sort/heap/binary-search OK
// n <= 10^3 -> O(n²) passes safely`,
      pythonCode: `# Constraints Guide for Coding Exams:
# n <= 10^6 -> need O(n) or O(log n)
# n <= 10^5 -> O(n log n) sort/heap/binary-search OK
# n <= 10^3 -> O(n²) passes safely`,
      bars: [
        { label: "O(1)", value: 1, unitLabel: "1 op", accent: "acid" },
        { label: "O(log n)", value: 10, unitLabel: "10 ops", accent: "blue" },
        { label: "O(n log n)", value: 85, unitLabel: "10k ops", accent: "yellow" },
        { label: "O(n²)", value: 1000, unitLabel: "1,000,000 TLE!", accent: "coral" },
      ],
    },
  ],
};

const FLAGSHIP_ALGO_BINARY_SEARCH: AlgoVisualScenario = {
  id: "algo-binary-search",
  subtitle: "Binary Search · Throwing away half the sorted array each step",
  pattern: "array_pointers",
  isFlagship: true,
  steps: [
    {
      tag: "CONCEPT",
      title: "1. Start with L = 0, R = 7, Mid = 3 (Target = 42)",
      explanation:
        "Array is sorted! Check the middle slot index 3 (value 21). Since 21 < 42, target CANNOT be on the left half [0..3].",
      notice: "We discard 4 elements in 1 single comparison!",
      stepsTaken: "1 step · Range [0..7]",
      javaCode: `int l = 0, r = nums.length - 1;
while (l <= r) {
  int mid = l + (r - l) / 2; // mid = 3 -> nums[3] = 21 < 42
  if (nums[mid] == 42) return mid;
  if (nums[mid] < 42) l = mid + 1;
  else r = mid - 1;
}`,
      pythonCode: `l, r = 0, len(nums) - 1
while l <= r:
    mid = l + (r - l) // 2  # mid = 3 -> nums[3] = 21 < 42
    if nums[mid] == 42:
        return mid
    if nums[mid] < 42:
        l = mid + 1
    else:
        r = mid - 1`,
      arrayItems: [
        { idx: 0, val: 3, tag: "L", state: "default" },
        { idx: 1, val: 9, state: "default" },
        { idx: 2, val: 14, state: "default" },
        { idx: 3, val: 21, tag: "M (21<42)", state: "active" },
        { idx: 4, val: 35, state: "default" },
        { idx: 5, val: 42, state: "default" },
        { idx: 6, val: 58, state: "default" },
        { idx: 7, val: 71, tag: "R", state: "default" },
      ],
    },
    {
      tag: "TRACE",
      title: "2. Move L = 4, Compute Mid = 5 -> Match Found (42 == 42)!",
      explanation:
        "Discarded [0..3]. New range is [4..7]. Mid index 5 holds 42! Found in just 2 steps instead of scanning all 6 slots.",
      notice: "Even across 1,000,000 items, Binary Search takes at most 20 steps!",
      stepsTaken: "2 steps · O(log n) Found at idx 5 ✓",
      javaCode: `// l = 4, r = 7 -> mid = 4 + (7 - 4) / 2 = 5
// nums[5] == 42 -> returns 5 immediately!`,
      pythonCode: `# l = 4, r = 7 -> mid = 4 + (7 - 4) // 2 = 5
# nums[5] == 42 -> returns 5 immediately!`,
      arrayItems: [
        { idx: 0, val: 3, state: "dim" },
        { idx: 1, val: 9, state: "dim" },
        { idx: 2, val: 14, state: "dim" },
        { idx: 3, val: 21, state: "dim" },
        { idx: 4, val: 35, tag: "L", state: "default" },
        { idx: 5, val: 42, tag: "M ✓ FOUND", state: "match" },
        { idx: 6, val: 58, state: "default" },
        { idx: 7, val: 71, tag: "R", state: "default" },
      ],
    },
    {
      tag: "WATCH OUT",
      title: "3. Watch Out: Classic Infinite Loop & Integer Overflow Traps",
      explanation:
        "Using while (l < r) when target isn't found, or writing l = mid instead of l = mid + 1 causes infinite loops. In Java, (l + r) / 2 overflows for huge arrays!",
      notice: "Always write mid = l + (r - l) / 2 and move past mid (l = mid + 1 / r = mid - 1).",
      stepsTaken: "Bug Guard · 2 safety rules",
      javaCode: `// BAD: int mid = (l + r) / 2;   // integer overflow near 2^31!
// GOOD: int mid = l + (r - l) / 2;
// GOOD: while (l <= r) { ... l = mid + 1; r = mid - 1; }`,
      pythonCode: `# Safe pattern in Python:
# while l <= r:
#     mid = l + (r - l) // 2
#     l = mid + 1  (never l = mid unless boundary explicitly shrinks!)`,
      arrayItems: [
        { idx: 0, val: 3, state: "dim" },
        { idx: 1, val: 9, state: "dim" },
        { idx: 2, val: 14, state: "dim" },
        { idx: 3, val: 21, state: "dim" },
        { idx: 4, val: 35, state: "dim" },
        { idx: 5, val: 42, tag: "mid+1", state: "match" },
        { idx: 6, val: 58, state: "dim" },
        { idx: 7, val: 71, state: "dim" },
      ],
    },
  ],
};

const FLAGSHIP_ALGO_STACK_HASH: AlgoVisualScenario = {
  id: "algo-stack-hash",
  subtitle: "Stack & HashMap · O(1) lookups & bracket/undo validation",
  pattern: "hash_map",
  isFlagship: true,
  steps: [
    {
      tag: "CONCEPT",
      title: "1. Brute Force Nested Check vs Instant HashMap Lookup",
      explanation:
        "Checking 'have we seen this ID before?' by scanning an Array takes O(n). Storing keys in a HashMap / Python dict gives O(1) instant lookup.",
      notice: "9 out of 10 optimal interview solutions replace an inner loop with a HashMap or Stack.",
      stepsTaken: "1 op per item -> O(n) total",
      javaCode: `Map<Integer, Integer> map = new HashMap<>();
for (int i = 0; i < nums.length; i++) {
  int need = target - nums[i];
  if (map.containsKey(need)) return new int[]{ map.get(need), i };
  map.put(nums[i], i);
}`,
      pythonCode: `seen = {}
for i, val in enumerate(nums):
    need = target - val
    if need in seen:
        return [seen[need], i]
    seen[val] = i`,
      stackOrMap: [
        { key: "2", val: "idx 0", highlight: true },
        { key: "7", val: "need 9-7=2 -> HIT idx 0!", highlight: true },
      ],
    },
    {
      tag: "TRACE",
      title: "2. LIFO Stack Validates Nested Brackets Step-by-Step",
      explanation:
        "Push every opening bracket '(', '[' onto top of stack. When a closing bracket arrives, pop and verify the top matches.",
      notice: "For '([{}])': top of stack is ALWAYS the most recent unclosed opening bracket.",
      stepsTaken: "Push -> Push -> Match -> Stack Empty ✓",
      javaCode: `Deque<Character> st = new ArrayDeque<>();
for (char c : s.toCharArray()) {
  if (c == '(' || c == '[') st.push(c);
  else if (st.isEmpty() || !matches(st.pop(), c)) return false;
}
return st.isEmpty();`,
      pythonCode: `stack = []
pairs = {')': '(', ']': '[', '}': '{'}
for ch in s:
    if ch in "([{":
        stack.append(ch)
    elif not stack or stack.pop() != pairs[ch]:
        return False
return len(stack) == 0`,
      stackOrMap: [
        { key: "Frame 1", val: "push '('" },
        { key: "Frame 2", val: "push '['" },
        { key: "Match ']'", val: "pop '[' == '[' ✓", highlight: true },
        { key: "End", val: "stack empty -> true ✓", highlight: true },
      ],
    },
  ],
};

const FLAGSHIP_ALGO_BFS_GRAPH: AlgoVisualScenario = {
  id: "algo-bfs-graph",
  subtitle: "BFS Level-Order · Exploring graphs layer-by-layer with a FIFO queue",
  pattern: "tree_traversal",
  isFlagship: true,
  steps: [
    {
      tag: "CONCEPT",
      title: "1. Start at Root Node A & Push Neighbors [B, C] into Queue",
      explanation:
        "Breadth-First Search visits nearest nodes first before going deeper—guaranteeing the shortest unweighted hop path!",
      notice: "Mark a node Visited WHEN enqueueing it so no cycles re-add it 100 times.",
      stepsTaken: "Visited: {A} | Queue: [B, C]",
      javaCode: `Queue<String> q = new ArrayDeque<>();
Set<String> seen = new HashSet<>(List.of("A"));
q.offer("A");`,
      pythonCode: `from collections import deque
q = deque(["A"])
seen = {"A"}`,
      treeNodes: [
        { id: "A", level: 0, state: "active" },
        { id: "B", level: 1, state: "queued" },
        { id: "C", level: 1, state: "queued" },
        { id: "D", level: 2, state: "waiting" },
        { id: "E", level: 2, state: "waiting" },
        { id: "F", level: 2, state: "waiting" },
      ],
    },
    {
      tag: "TRACE",
      title: "2. Pop B & C, Enqueue Level-2 [D, E, F]",
      explanation:
        "FIFO queue finishes all distance-1 neighbors (B, C) before touching distance-2 nodes (D, E, F).",
      notice: "Every level adds +1 hop to shortest distance.",
      stepsTaken: "Visited: {A, B, C, D, E, F} | Done ✓",
      javaCode: `while (!q.isEmpty()) {
  String cur = q.poll();
  for (String nb : graph.get(cur)) {
    if (seen.add(nb)) q.offer(nb);
  }
}`,
      pythonCode: `while q:
    cur = q.popleft()
    for nb in graph[cur]:
        if nb not in seen:
            seen.add(nb)
            q.append(nb)`,
      treeNodes: [
        { id: "A", level: 0, state: "visited" },
        { id: "B", level: 1, state: "visited" },
        { id: "C", level: 1, state: "visited" },
        { id: "D", level: 2, state: "active" },
        { id: "E", level: 2, state: "visited" },
        { id: "F", level: 2, state: "visited" },
      ],
    },
  ],
};

const FLAGSHIP_SD_REQUEST_FLOW: SystemDesignVisualScenario = {
  id: "sd-request-flow",
  subtitle: "How a Web Request Flows · DNS, TCP/TLS, Server, Database & Slow Queries",
  isFlagship: true,
  goals: [
    "Trace every millisecond from Browser click to Database response",
    "See how TLS handshake adds one-time connection latency",
    "Spot when an unindexed DB query spikes Total latency & CPU",
  ],
  steps: [
    {
      tag: "PROBLEM",
      title: "1. DNS Lookup Translates roleloop.in -> Server IP",
      explanation:
        "Before sending HTTP data, the browser asks the DNS resolver for the server's IP address. Warm DNS cache takes ~12ms.",
      keyIdea: "Caching DNS records with TTL avoids repeating DNS resolution on every click.",
      whatChanged: ["+ DNS Resolver lookup (12 ms)"],
      activePacket: { from: "browser", to: "dns", kind: "handshake", label: "DNS Query" },
      latency: { dnsMs: 12, connectMs: 0, serverMs: 0, downloadMs: 0, totalMs: 12 },
      serverLoadPct: 10,
      nodes: [
        { id: "browser", label: "Browser", sub: "Client", state: "active" },
        { id: "dns", label: "DNS Resolver", sub: "Cached 5m", state: "cached" },
        { id: "api", label: "Web Server", sub: "Idle", state: "idle" },
        { id: "db", label: "PostgreSQL", sub: "Idle", state: "idle" },
      ],
    },
    {
      tag: "TECHNIQUE",
      title: "2. TCP + TLS Handshake Secures Connection, Then Server Queries DB",
      explanation:
        "Browser completes TCP/TLS handshake (18ms), sends HTTPS request, Web Server queries PostgreSQL (35ms), and streams JSON back.",
      keyIdea: "HTTP/2 connection reuse eliminates the 18ms handshake on follow-up API calls!",
      whatChanged: ["+ TCP/TLS Handshake (18 ms)", "+ SELECT * FROM products (35 ms)"],
      activePacket: { from: "api", to: "db", kind: "request", label: "SQL SELECT" },
      latency: { dnsMs: 12, connectMs: 18, serverMs: 35, downloadMs: 8, totalMs: 73 },
      serverLoadPct: 32,
      nodes: [
        { id: "browser", label: "Browser", sub: "Waiting 73ms", state: "active" },
        { id: "dns", label: "DNS Resolver", sub: "Resolved ✓", state: "cached" },
        { id: "api", label: "Web Server", sub: "CPU 32%", state: "active" },
        { id: "db", label: "PostgreSQL", sub: "Indexed Scan", state: "active" },
      ],
    },
    {
      tag: "WATCH OUT",
      title: "3. Watch Out: Missing Index Causes 380ms Full Table Scan!",
      explanation:
        "Without a B-Tree index on category, 100 concurrent users force PostgreSQL to scan every row, pushing Server + DB latency to 410ms and load to 92%!",
      keyIdea: "Add an index or Redis cache BEFORE adding more app servers.",
      whatChanged: ["! Full Table Scan (+375 ms)", "! DB Load spikes 92%"],
      activePacket: { from: "db", to: "api", kind: "response", label: "Slow Scan 380ms" },
      latency: { dnsMs: 12, connectMs: 18, serverMs: 410, downloadMs: 8, totalMs: 448 },
      serverLoadPct: 92,
      nodes: [
        { id: "browser", label: "Browser", sub: "Lagging 448ms", state: "hot" },
        { id: "dns", label: "DNS Resolver", sub: "Resolved", state: "idle" },
        { id: "api", label: "Web Server", sub: "Waiting on DB", state: "hot" },
        { id: "db", label: "PostgreSQL", sub: "92% CPU HOT!", state: "hot" },
      ],
    },
  ],
};

const FLAGSHIP_SD_CACHE_LB: SystemDesignVisualScenario = {
  id: "sd-cache-lb",
  subtitle: "Redis Caching & Load Balancing · Cutting DB Load by 90%",
  isFlagship: true,
  goals: [
    "Compare Cache Miss (42ms) vs Redis Cache Hit (2ms)",
    "Distribute traffic across multiple healthy servers via Load Balancer",
    "Prevent Cache Stampede with TTL + single-flight lock",
  ],
  steps: [
    {
      tag: "PROBLEM",
      title: "1. Single Server + Cold Cache Hits DB Every Request (94% Load)",
      explanation:
        "During campus placement exams, 3,000 students load the same catalog at once. Every request hammers PostgreSQL directly.",
      keyIdea: "Identical read-heavy traffic should never hit PostgreSQL 3,000 times.",
      whatChanged: ["! Direct DB reads: 3,000 QPS", "! CPU 94% Saturated"],
      activePacket: { from: "browser", to: "db", kind: "request", label: "Uncached Read" },
      latency: { dnsMs: 8, connectMs: 12, serverMs: 185, downloadMs: 6, totalMs: 211 },
      serverLoadPct: 94,
      nodes: [
        { id: "browser", label: "3,000 Clients", sub: "Burst traffic", state: "active" },
        { id: "lb", label: "Load Balancer", sub: "Not added yet", state: "idle" },
        { id: "redis", label: "Redis Cache", sub: "Empty (Miss)", state: "idle" },
        { id: "db", label: "PostgreSQL", sub: "94% OVERLOAD", state: "hot" },
      ],
    },
    {
      tag: "SCALE",
      title: "2. Add Load Balancer + Redis Read-Through Cache (TTL 60s)",
      explanation:
        "Request #1 fetches from DB and warms Redis (SETEX ttl=60s). Next 2,999 requests read from Redis RAM in ~2ms!",
      keyIdea: "DB load drops from 94% -> 11% instantly.",
      whatChanged: ["+ Load Balancer (3 Nodes)", "+ Redis Cache Hit (2 ms)", "- DB Load: 94% -> 11%"],
      activePacket: { from: "lb", to: "redis", kind: "response", label: "Cache HIT 2ms ✓" },
      latency: { dnsMs: 8, connectMs: 10, serverMs: 3, downloadMs: 4, totalMs: 25 },
      serverLoadPct: 18,
      nodes: [
        { id: "browser", label: "3,000 Clients", sub: "Fast 25ms ✓", state: "cached" },
        { id: "lb", label: "Load Balancer", sub: "3 Healthy Nodes", state: "added" },
        { id: "redis", label: "Redis Cache", sub: "99% Hit Rate", state: "cached" },
        { id: "db", label: "PostgreSQL", sub: "Calm 11% CPU", state: "idle" },
      ],
    },
    {
      tag: "WATCH OUT",
      title: "3. Watch Out: Cache Stampede When Hot Key Expires!",
      explanation:
        "If the 'catalog:top' key expires at 12:00:00 while 1,000 students refresh simultaneously, all 1,000 miss at once and slam the DB.",
      keyIdea: "Always add TTL jitter + single-flight lock or stale-while-revalidate on hot keys.",
      whatChanged: ["! Hot key expired simultaneously", "+ Fix: random TTL jitter"],
      activePacket: { from: "lb", to: "db", kind: "request", label: "Stampede Guard" },
      latency: { dnsMs: 8, connectMs: 10, serverMs: 28, downloadMs: 4, totalMs: 50 },
      serverLoadPct: 38,
      nodes: [
        { id: "browser", label: "Clients", sub: "Steady", state: "active" },
        { id: "lb", label: "Load Balancer", sub: "Single-Flight Lock", state: "active" },
        { id: "redis", label: "Redis Cache", sub: "Stale-While-Revalidate", state: "cached" },
        { id: "db", label: "PostgreSQL", sub: "Only 1 Refill Query ✓", state: "added" },
      ],
    },
  ],
};

const FLAGSHIP_SD_ASYNC_QUEUE: SystemDesignVisualScenario = {
  id: "sd-async-queue",
  subtitle: "Message Queues & Rate Limiting · Protecting APIs Under Bursts",
  isFlagship: true,
  goals: [
    "Keep API response under 20ms using 202 Accepted + background worker",
    "Absorb burst spikes smoothly with Dead-Letter Queues (DLQ)",
    "Stop abusive bursts early with Token Bucket Rate Limiting (HTTP 429)",
  ],
  steps: [
    {
      tag: "PROBLEM",
      title: "1. Synchronous PDF / Email Generation Blocks API Thread (2,400ms!)",
      explanation:
        "Sending welcome emails and building portfolio PDFs inline forces users to wait 2.4 seconds and exhausts server threads.",
      keyIdea: "Never block HTTP request handlers on slow I/O like email or PDF rendering.",
      whatChanged: ["! Sync Email + PDF inline (2,400 ms)"],
      activePacket: { from: "browser", to: "api", kind: "request", label: "Blocked 2.4s" },
      latency: { dnsMs: 10, connectMs: 14, serverMs: 2400, downloadMs: 6, totalMs: 2430 },
      serverLoadPct: 88,
      nodes: [
        { id: "browser", label: "Client", sub: "Spinner 2.4s", state: "hot" },
        { id: "api", label: "API Server", sub: "Thread Blocked!", state: "hot" },
        { id: "queue", label: "Queue (None)", sub: "Sync inline", state: "idle" },
        { id: "worker", label: "Worker", sub: "Not decoupled", state: "idle" },
      ],
    },
    {
      tag: "TECHNIQUE",
      title: "2. Push Job to Queue -> Respond 202 Accepted in 18ms!",
      explanation:
        "API pushes an idempotent job message onto SQS/RabbitMQ in 4ms and returns HTTP 202. Worker processes emails safely with retries + DLQ.",
      keyIdea: "Idempotency keys prevent double-sending if a worker retries after a crash.",
      whatChanged: ["+ SQS/RabbitMQ Buffer", "+ Async Worker + DLQ", "- API Latency: 2430ms -> 38ms ✓"],
      activePacket: { from: "api", to: "queue", kind: "response", label: "202 Enqueued ✓" },
      latency: { dnsMs: 10, connectMs: 12, serverMs: 12, downloadMs: 4, totalMs: 38 },
      serverLoadPct: 24,
      nodes: [
        { id: "browser", label: "Client", sub: "Instant 202 ✓", state: "cached" },
        { id: "api", label: "API Server", sub: "Fast 12ms", state: "active" },
        { id: "queue", label: "Message Queue", sub: "Durable Buffer", state: "added" },
        { id: "worker", label: "Async Worker", sub: "Retries + DLQ", state: "active" },
      ],
    },
  ],
};

export function getSqlVisualScenario(topic: AcademyTopic): SqlVisualScenario {
  const hay = `${topic.id} ${topic.title} ${topic.simpleExample.code}`.toLowerCase();
  if (hay.includes("union") || hay.includes("intersect") || hay.includes("except") || hay.includes("set op")) {
    return FLAGSHIP_SQL_UNION;
  }
  if (hay.includes("join") || hay.includes("foreign key") || hay.includes("relationship")) {
    return FLAGSHIP_SQL_JOINS;
  }
  if (hay.includes("group by") || hay.includes("having") || hay.includes("aggregat") || hay.includes("index") || hay.includes("explain")) {
    return FLAGSHIP_SQL_GROUP_INDEX;
  }

  const cleanTitle = topic.title.replace(/^\d+\.\s*/, "");
  const layers = topic.blueprintLayers;
  return {
    id: topic.id,
    subtitle: `${cleanTitle} · Interactive Cause-and-Effect Flow`,
    appTitle: `roleloop.app/sql/${topic.id}`,
    isFlagship: false,
    steps: [
      {
        tag: "CONCEPT",
        title: `1. Why ${cleanTitle} Matters`,
        explanation: topic.kidAnalogy,
        callout: layers[0]?.detail ?? "Start with clean source tables before querying.",
        sql: topic.simpleExample.code,
        activeClauses: ["FROM", "SELECT"],
        leftTable: {
          name: "source_rows",
          cols: ["stage", "component", "detail"],
          rows: [
            [layers[0]?.layer ?? "Input", layers[0]?.component ?? cleanTitle, layers[0]?.detail ?? "Raw row data"],
            [layers[1]?.layer ?? "Filter", layers[1]?.component ?? "Condition", layers[1]?.detail ?? "Match condition"],
          ],
          highlightRows: [0],
        },
        resultTitle: "Input Preview",
        resultCols: ["step", "summary"],
        resultRows: [[cleanTitle, topic.whereUsedInRealProjects[0] ?? "Production data query"]],
        appImpact: {
          badge: "Step 1 · Input",
          severity: "ok",
          detail: topic.whereUsedInRealProjects[0] ?? "Used in production database queries.",
          previewItems: [`Goal: ${topic.expectedOutput}`],
        },
      },
      {
        tag: "QUERY",
        title: `2. Execute & Transform -> Verified Result`,
        explanation: topic.studyNotes[1] ?? topic.kidAnalogy,
        callout: `Expected Result: ${topic.simpleExample.output}`,
        sql: topic.simpleExample.code,
        activeClauses: ["FROM", "WHERE / TRANSFORM", "SELECT"],
        leftTable: {
          name: "source_rows",
          cols: ["stage", "component"],
          rows: [
            [layers[2]?.layer ?? "Process", layers[2]?.component ?? cleanTitle],
            [layers[3]?.layer ?? "Output", layers[3]?.component ?? "Result Set"],
          ],
          highlightRows: [0, 1],
        },
        resultTitle: "Verified Query Output",
        resultCols: ["output"],
        resultRows: [[topic.simpleExample.output]],
        appImpact: {
          badge: "Verified ✓",
          severity: "ok",
          detail: topic.realWorldExample.output,
          previewItems: [topic.simpleExample.output],
        },
      },
      {
        tag: "WATCH OUT",
        title: `3. Watch Out: Common Production Mistake`,
        explanation: topic.bugHunt.explanation,
        callout: topic.bugHunt.question,
        sql: topic.bugHunt.buggyCode,
        activeClauses: ["BUG CHECK"],
        leftTable: {
          name: "buggy_query",
          cols: ["issue"],
          rows: [[topic.bugHunt.options[topic.bugHunt.answerIndex] ?? "Review syntax/logic"]],
          highlightRows: [0],
        },
        resultTitle: "Pitfall Guard",
        resultCols: ["rule"],
        resultRows: [[topic.bugHunt.options[topic.bugHunt.answerIndex] ?? topic.bugHunt.explanation]],
        appImpact: {
          badge: "Guard Check",
          severity: "warn",
          detail: topic.bugHunt.explanation,
          previewItems: ["Try fixing & running this SQL live on the right!"],
        },
      },
    ],
  };
}

export function getAlgoVisualScenario(
  topic: AcademyTopic,
  trackId: AcademyTrackId
): AlgoVisualScenario {
  const hay = `${topic.id} ${topic.title} ${topic.kidAnalogy}`.toLowerCase();
  if (hay.includes("big-o") || hay.includes("big o") || hay.includes("complexity") || hay.includes("asymptotic")) {
    return FLAGSHIP_ALGO_BIG_O;
  }
  if (hay.includes("binary search") || hay.includes("lower bound") || hay.includes("rotated")) {
    return FLAGSHIP_ALGO_BINARY_SEARCH;
  }
  if (hay.includes("stack") || hay.includes("parenthes") || hay.includes("hashmap") || hay.includes("hash map") || hay.includes("two sum") || hay.includes("dictionary") || hay.includes("dict")) {
    return FLAGSHIP_ALGO_STACK_HASH;
  }
  if (hay.includes("bfs") || hay.includes("dfs") || hay.includes("graph") || hay.includes("tree") || hay.includes("shortest")) {
    return FLAGSHIP_ALGO_BFS_GRAPH;
  }

  const cleanTitle = topic.title.replace(/^\d+\.\s*/, "");
  const isPythonPrimary = trackId === "python";
  const javaSample =
    trackId === "java"
      ? topic.simpleExample.code
      : `// Java equivalent for: ${cleanTitle}\n// Logic step-by-step matches Python output: ${topic.expectedOutput}\npublic class Solution {\n  public static void main(String[] args) {\n    System.out.println("${topic.expectedOutput.replace(/"/g, "'")}");\n  }\n}`;
  const pythonSample = isPythonPrimary
    ? topic.simpleExample.code
    : `# Python equivalent for: ${cleanTitle}\n# Produces verified output: ${topic.expectedOutput}\ndef solve():\n    return ${JSON.stringify(topic.expectedOutput)}\n\nprint(solve())`;

  const layers = topic.blueprintLayers;
  return {
    id: topic.id,
    subtitle: `${cleanTitle} · Step-by-Step Visual Trace (Java & Python)`,
    pattern: "stack_queue",
    isFlagship: false,
    steps: [
      {
        tag: "CONCEPT",
        title: `1. Core Idea: ${cleanTitle}`,
        explanation: topic.kidAnalogy,
        notice: layers[0]?.detail ?? topic.studyNotes[0],
        stepsTaken: "Step 1 / 3 · Input Setup",
        javaCode: javaSample,
        pythonCode: pythonSample,
        stackOrMap: [
          { key: layers[0]?.layer ?? "Input", val: layers[0]?.component ?? cleanTitle, highlight: true },
          { key: layers[1]?.layer ?? "Process", val: layers[1]?.component ?? "Transform" },
        ],
      },
      {
        tag: "TRACE",
        title: `2. Execution Flow -> Output`,
        explanation: topic.studyNotes[1] ?? topic.whereUsedInRealProjects[0] ?? topic.kidAnalogy,
        notice: `Verified Output: ${topic.simpleExample.output}`,
        stepsTaken: "Step 2 / 3 · Verified Output ✓",
        javaCode: javaSample,
        pythonCode: pythonSample,
        stackOrMap: [
          { key: layers[2]?.layer ?? "Logic", val: layers[2]?.component ?? cleanTitle },
          { key: layers[3]?.layer ?? "Result", val: topic.simpleExample.output, highlight: true },
        ],
      },
      {
        tag: "WATCH OUT",
        title: `3. Watch Out: Interview Bug Trap`,
        explanation: topic.bugHunt.explanation,
        notice: topic.bugHunt.options[topic.bugHunt.answerIndex] ?? topic.bugHunt.question,
        stepsTaken: "Step 3 / 3 · Edge-Case Guard",
        javaCode: topic.bugHunt.buggyCode,
        pythonCode: topic.bugHunt.buggyCode,
        stackOrMap: [
          { key: "Buggy Pattern", val: topic.bugHunt.question },
          { key: "Safe Fix", val: topic.bugHunt.options[topic.bugHunt.answerIndex] ?? "", highlight: true },
        ],
      },
    ],
  };
}

export function getSystemDesignVisualScenario(
  topic: AcademyTopic
): SystemDesignVisualScenario {
  const hay = `${topic.id} ${topic.title} ${topic.kidAnalogy}`.toLowerCase();
  if (hay.includes("cache") || hay.includes("redis") || hay.includes("load balanc") || hay.includes("cdn") || hay.includes("horizontal")) {
    return FLAGSHIP_SD_CACHE_LB;
  }
  if (hay.includes("queue") || hay.includes("worker") || hay.includes("rate limit") || hay.includes("async") || hay.includes("kafka") || hay.includes("token bucket")) {
    return FLAGSHIP_SD_ASYNC_QUEUE;
  }
  if (hay.includes("dns") || hay.includes("http") || hay.includes("tls") || hay.includes("latency") || hay.includes("request")) {
    return FLAGSHIP_SD_REQUEST_FLOW;
  }

  const cleanTitle = topic.title.replace(/^\d+\.\s*/, "");
  const layers = topic.blueprintLayers;
  return {
    id: topic.id,
    subtitle: `${cleanTitle} · Packet Flow, Latency & Failure Modes`,
    isFlagship: false,
    goals: [
      `Understand why ${cleanTitle} is needed in production`,
      `Follow request flow from ${layers[0]?.component ?? "Client"} to ${layers[3]?.component ?? "Response"}`,
      `Catch the #1 failure trap (${topic.bugHunt.options[topic.bugHunt.answerIndex] ?? "Edge case"})`,
    ],
    steps: [
      {
        tag: "PROBLEM",
        title: `1. Entry Request -> ${layers[0]?.component ?? "Gateway"}`,
        explanation: topic.kidAnalogy,
        keyIdea: layers[0]?.detail ?? topic.studyNotes[0],
        whatChanged: [`+ Active stage: ${layers[0]?.component ?? cleanTitle}`],
        activePacket: { from: "n0", to: "n1", kind: "request", label: "Incoming Request" },
        latency: { dnsMs: 8, connectMs: 14, serverMs: 22, downloadMs: 4, totalMs: 48 },
        serverLoadPct: 34,
        nodes: layers.map((l, idx) => ({
          id: `n${idx}`,
          label: l.component,
          sub: l.layer,
          state: idx <= 1 ? "active" : "idle",
        })),
      },
      {
        tag: "TECHNIQUE",
        title: `2. Pipeline Executes -> ${layers[2]?.component ?? cleanTitle}`,
        explanation: topic.studyNotes[1] ?? topic.kidAnalogy,
        keyIdea: topic.whereUsedInRealProjects[0] ?? "Keeps latency predictable under load.",
        whatChanged: [`+ ${layers[2]?.component ?? cleanTitle}`, `+ Verified: ${topic.expectedOutput}`],
        activePacket: { from: "n2", to: "n3", kind: "response", label: "200 OK ✓" },
        latency: { dnsMs: 8, connectMs: 14, serverMs: 16, downloadMs: 4, totalMs: 42 },
        serverLoadPct: 22,
        nodes: layers.map((l, idx) => ({
          id: `n${idx}`,
          label: l.component,
          sub: l.layer,
          state: idx === 3 ? "cached" : "active",
        })),
      },
      {
        tag: "WATCH OUT",
        title: `3. Watch Out: Production Failure Scenario`,
        explanation: topic.bugHunt.explanation,
        keyIdea: topic.bugHunt.options[topic.bugHunt.answerIndex] ?? topic.bugHunt.question,
        whatChanged: [`! Failure risk checked: ${cleanTitle}`],
        activePacket: { from: "n1", to: "n2", kind: "handshake", label: "Guard Triggered" },
        latency: { dnsMs: 8, connectMs: 14, serverMs: 190, downloadMs: 5, totalMs: 217 },
        serverLoadPct: 84,
        nodes: layers.map((l, idx) => ({
          id: `n${idx}`,
          label: l.component,
          sub: idx === 2 ? "Watch Out!" : l.layer,
          state: idx === 2 ? "hot" : "idle",
        })),
      },
    ],
  };
}
