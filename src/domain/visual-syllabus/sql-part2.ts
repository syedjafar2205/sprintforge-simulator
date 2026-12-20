import type {
  SqlBTreeView,
  SqlPartitionBand,
  SqlRowConnector,
  SqlStep,
  SqlTxEvent,
  SqlVisualLesson,
  SqlVisualTable,
  VisualModule,
} from "./types";

function tbl(
  name: string,
  cols: string[],
  rows: string[][],
  highlightRows?: number[],
  legendColor: "yellow" | "cyan" | "acid" = "yellow"
): SqlVisualTable {
  return { name, cols, rows, highlightRows, legendColor };
}

function link(
  fromRow: number,
  toRow: number,
  matched = true,
  fromTable = 0,
  toTable = 1
): SqlRowConnector {
  return { fromTable, fromRow, toTable, toRow, matched };
}

function band(
  groupLabel: string,
  color: "yellow" | "cyan" | "mint" | "lavender",
  rows: string[][]
): SqlPartitionBand {
  return { groupLabel, color, rows };
}

function tx(
  actor: string,
  action: string,
  state: "ok" | "wait" | "lock" | "error"
): SqlTxEvent {
  return { actor, action, state };
}

function makeLesson(
  id: string,
  moduleNumber: number,
  title: string,
  visualMode: SqlVisualLesson["visualMode"],
  appTitle: string,
  sandboxSql: string,
  steps: SqlStep[]
): SqlVisualLesson {
  return {
    kind: "sql",
    id,
    moduleNumber,
    title,
    visualMode,
    appTitle,
    sandboxSql,
    steps,
  };
}

// Keep unused type reference avoided while allowing helper parity
export type _UnusedSqlBTreeHelperRef = SqlBTreeView;

const MODULE_4_LESSONS: SqlVisualLesson[] = [
  makeLesson(
    "sql-25-subqueries",
    4,
    "Subqueries",
    "tables_join",
    "shop.app/premium-picks",
    `WITH products AS (
  SELECT 1 AS id, 'USB Hub' AS title, 800 AS price
  UNION ALL SELECT 2, 'Desk Mat', 400
  UNION ALL SELECT 3, 'Monitor Arm', 2400
)
SELECT id, title, price
FROM products
WHERE price > (SELECT AVG(price) FROM products)
ORDER BY price DESC;`,
    [
      {
        tag: "CONCEPT",
        title: "1. Inner Query Computes a Value First for the Outer Query",
        explanation:
          "A scalar subquery inside parentheses runs first to compute one value—here, the catalog average price ₹1,200—and passes it straight into the outer WHERE filter.",
        sql: "SELECT AVG(price) AS avg_price FROM products;",
        runsAs: ["INNER SUBQUERY", "AVG(price) = 1200", "HAND TO OUTER WHERE"],
        tables: [
          tbl(
            "products",
            ["id", "title", "price"],
            [
              ["1", "USB Hub", "800"],
              ["2", "Desk Mat", "400"],
              ["3", "Monitor Arm", "2400"],
            ],
            [2],
            "yellow"
          ),
          tbl("inner_result (AVG)", ["avg_price"], [["1200"]], [0], "cyan"),
        ],
        connectors: [link(2, 0, true)],
        resultCols: ["avg_price"],
        resultRows: [["1200"]],
        appImpact: {
          badge: "Threshold: ₹1,200",
          severity: "ok",
          detail: "Only Monitor Arm (₹2,400) exceeds the dynamic catalog average.",
          previewItems: ["Dynamic avg price: ₹1,200"],
        },
      },
      {
        tag: "QUERY",
        title: "2. Filter Rows Against the Subquery Output",
        explanation:
          "The outer query evaluates WHERE price > 1200 without needing a hardcoded threshold or a second round-trip from your app.",
        sql: "SELECT id, title, price\nFROM products\nWHERE price > (SELECT AVG(price) FROM products);",
        runsAs: ["INNER AVG(price)", "OUTER FROM products", "WHERE price > 1200", "SELECT"],
        tables: [
          tbl(
            "products",
            ["id", "title", "price"],
            [
              ["1", "USB Hub", "800"],
              ["2", "Desk Mat", "400"],
              ["3", "Monitor Arm", "2400"],
            ],
            [2],
            "yellow"
          ),
          tbl("subquery_scalar", ["avg_price"], [["1200"]], [0], "cyan"),
        ],
        connectors: [link(2, 0, true)],
        resultCols: ["id", "title", "price"],
        resultRows: [["3", "Monitor Arm", "2400"]],
        appImpact: {
          badge: "1 Premium Pick",
          severity: "ok",
          detail: "Storefront 'Above Average' badge updates automatically whenever catalog prices change.",
          previewItems: ["Monitor Arm · ₹2,400"],
        },
      },
      {
        tag: "WATCH OUT",
        title: "3. Watch Out: Scalar Subquery Returning Multiple Rows Crashes",
        explanation:
          "Using = (SELECT ...) or > (SELECT ...) assumes the inner query returns 0 or 1 row. If it returns 2+ rows, the engine throws a runtime error—use IN (...) for multi-row lists!",
        sql: "SELECT title FROM products WHERE category_id = (SELECT id FROM categories WHERE active = 1);",
        runsAs: ["INNER RETURNS 2 ROWS", "= OPERATOR FAILS"],
        tables: [
          tbl("products", ["id", "category_id"], [["1", "10"], ["2", "20"]], [], "yellow"),
          tbl("categories (active=1)", ["id", "name"], [["10", "Audio"], ["20", "Desk"]], [0, 1], "cyan"),
        ],
        connectors: [link(0, 0, false), link(1, 1, false)],
        resultCols: ["error"],
        resultRows: [],
        errorMsg: "ERROR: more than one row returned by a subquery used as an expression",
        appImpact: {
          badge: "500 Error on Multi-Category",
          severity: "error",
          detail: "Worked in staging with 1 active category; crashed in production when marketing activated a 2nd category!",
          previewItems: ["Fix: replace = (...) with IN (...)"],
        },
      },
    ]
  ),

  makeLesson(
    "sql-26-correlated-subqueries",
    4,
    "Correlated subqueries",
    "tables_join",
    "shop.app/category-leaders",
    `WITH products AS (
  SELECT 1 AS id, 'Audio' AS category, 'Earbuds' AS title, 1500 AS price
  UNION ALL SELECT 2, 'Audio', 'Headset', 2800
  UNION ALL SELECT 3, 'Desk', 'Lamp', 900
  UNION ALL SELECT 4, 'Desk', 'Stand', 600
)
SELECT p.category, p.title, p.price
FROM products p
WHERE p.price = (
  SELECT MAX(p2.price)
  FROM products p2
  WHERE p2.category = p.category
)
ORDER BY p.category;`,
    [
      {
        tag: "CONCEPT",
        title: "1. Inner Query References a Column From the Outer Row",
        explanation:
          "A standalone subquery runs once. A correlated subquery mentions the outer alias (p.category), so its benchmark changes for each outer row!",
        sql: "SELECT p.category, p.title, p.price\nFROM products p\nWHERE p.price = (\n  SELECT MAX(p2.price) FROM products p2 WHERE p2.category = p.category\n);",
        runsAs: ["OUTER ROW p", "INNER WHERE p2.category = p.category", "COMPARE MAX"],
        tables: [
          tbl(
            "products p (outer)",
            ["id", "category", "title", "price"],
            [
              ["1", "Audio", "Earbuds", "1500"],
              ["2", "Audio", "Headset", "2800"],
              ["3", "Desk", "Lamp", "900"],
              ["4", "Desk", "Stand", "600"],
            ],
            [1, 2],
            "yellow"
          ),
          tbl(
            "category_max p2",
            ["category", "max_price"],
            [
              ["Audio", "2800"],
              ["Desk", "900"],
            ],
            [0, 1],
            "cyan"
          ),
        ],
        connectors: [link(1, 0, true), link(2, 1, true)],
        resultCols: ["category", "title", "price"],
        resultRows: [
          ["Audio", "Headset", "2800"],
          ["Desk", "Lamp", "900"],
        ],
        appImpact: {
          badge: "Per-Category Max",
          severity: "ok",
          detail: "Headset wins Audio (₹2,800) and Lamp wins Desk (₹900).",
          previewItems: ["Audio Flagship: Headset", "Desk Flagship: Lamp"],
        },
      },
      {
        tag: "PATTERN",
        title: "2. Correlated EXISTS Checks Per-Row Existence Cleanly",
        explanation:
          "Correlated subqueries shine inside EXISTS (SELECT 1 FROM orders o WHERE o.customer_id = c.id) because the planner stops scanning on the very first match.",
        sql: "SELECT c.name FROM customers c\nWHERE EXISTS (SELECT 1 FROM orders o WHERE o.customer_id = c.id);",
        runsAs: ["SEMI-JOIN", "EXISTS SHORT-CIRCUIT"],
        tables: [
          tbl("customers c", ["id", "name"], [["1", "Asha"], ["2", "Bilal"]], [0], "yellow"),
          tbl("orders o", ["id", "customer_id"], [["501", "1"]], [0], "cyan"),
        ],
        connectors: [link(0, 0, true)],
        resultCols: ["name"],
        resultRows: [["Asha"]],
        appImpact: {
          badge: "Fast Semi-Join",
          severity: "ok",
          detail: "Planner rewrites correlated EXISTS into a hash/index semi-join.",
          previewItems: ["Matched: Asha"],
        },
      },
      {
        tag: "WATCH OUT",
        title: "3. Watch Out: Nested Scalar Aggregates Can Go Quadratic O(N²)",
        explanation:
          "Without an index on p2.category, evaluating a scalar correlated subquery row-by-row over 50,000 products scans 2.5 billion pairs—use a CTE JOIN or window function instead!",
        callout: "Rewrite scalar correlated MAX subqueries into a grouped CTE JOIN or ROW_NUMBER() OVER (PARTITION BY ...).",
        sql: "WITH cat_max AS (SELECT category, MAX(price) AS max_p FROM products GROUP BY category)\nSELECT p.category, p.title, p.price FROM products p\nJOIN cat_max m ON m.category = p.category AND m.max_p = p.price;",
        runsAs: ["SINGLE SCAN CTE", "HASH JOIN ON (category, price)", "O(N) SPEED"],
        tables: [
          tbl(
            "products p",
            ["id", "category", "title", "price"],
            [
              ["2", "Audio", "Headset", "2800"],
              ["3", "Desk", "Lamp", "900"],
            ],
            [0, 1],
            "yellow"
          ),
          tbl(
            "cat_max (CTE)",
            ["category", "max_p"],
            [
              ["Audio", "2800"],
              ["Desk", "900"],
            ],
            [0, 1],
            "acid"
          ),
        ],
        connectors: [link(0, 0, true), link(1, 1, true)],
        resultCols: ["category", "title", "price"],
        resultRows: [
          ["Audio", "Headset", "2800"],
          ["Desk", "Lamp", "900"],
        ],
        appImpact: {
          badge: "100x Faster Query",
          severity: "ok",
          detail: "Latency drops from 4.2s quadratic scan to 8ms single-pass join.",
          previewItems: ["Audio: Headset", "Desk: Lamp"],
        },
      },
    ]
  ),

  makeLesson(
    "sql-27-ctes",
    4,
    "CTEs",
    "tables_join",
    "analytics.shop/repeat-buyers",
    `WITH paid_orders AS (
  SELECT 1 AS id, 'Asha' AS customer, 600 AS amt
  UNION ALL SELECT 2, 'Asha', 900
  UNION ALL SELECT 3, 'Bilal', 500
  UNION ALL SELECT 4, 'Zoya', 200
),
customer_stats AS (
  SELECT customer, COUNT(*) AS orders_cnt, SUM(amt) AS total_spent
  FROM paid_orders
  GROUP BY customer
)
SELECT customer, orders_cnt, total_spent
FROM customer_stats
WHERE orders_cnt >= 2
ORDER BY total_spent DESC;`,
    [
      {
        tag: "CONCEPT",
        title: "1. CTEs Let You Build Complex Queries Top-to-Bottom",
        explanation:
          "A Common Table Expression (WITH name AS (...)) gives a readable name to an intermediate step so your SQL flows like functions instead of nested inside-out subqueries.",
        sql: "WITH paid_orders AS (\n  SELECT id, customer, amt FROM orders WHERE status = 'paid'\n)\nSELECT * FROM paid_orders;",
        runsAs: ["DEFINE CTE paid_orders", "SELECT FROM paid_orders"],
        tables: [
          tbl(
            "orders (raw)",
            ["id", "customer", "amt", "status"],
            [
              ["1", "Asha", "600", "paid"],
              ["2", "Asha", "900", "paid"],
              ["3", "Bilal", "500", "paid"],
              ["5", "Zoya", "300", "cancelled"],
            ],
            [0, 1, 2],
            "yellow"
          ),
          tbl(
            "paid_orders (CTE 1)",
            ["id", "customer", "amt"],
            [
              ["1", "Asha", "600"],
              ["2", "Asha", "900"],
              ["3", "Bilal", "500"],
            ],
            [0, 1, 2],
            "cyan"
          ),
        ],
        connectors: [link(0, 0, true), link(1, 1, true), link(2, 2, true)],
        resultCols: ["id", "customer", "amt"],
        resultRows: [
          ["1", "Asha", "600"],
          ["2", "Asha", "900"],
          ["3", "Bilal", "500"],
        ],
        appImpact: {
          badge: "Stage 1 Clean",
          severity: "ok",
          detail: "Cancelled rows are filtered out cleanly before any grouping happens.",
          previewItems: ["paid_orders ready: 3 rows"],
        },
      },
      {
        tag: "QUERY",
        title: "2. Chain Multiple CTEs Like a Data Pipeline",
        explanation:
          "Comma-separate CTEs so customer_stats reads from paid_orders, and the final SELECT simply filters WHERE orders_cnt >= 2.",
        sql: "WITH paid_orders AS (...),\ncustomer_stats AS (\n  SELECT customer, COUNT(*) AS orders_cnt, SUM(amt) AS total_spent\n  FROM paid_orders GROUP BY customer\n)\nSELECT customer, orders_cnt, total_spent\nFROM customer_stats WHERE orders_cnt >= 2;",
        runsAs: ["CTE 1: paid_orders", "CTE 2: customer_stats", "WHERE orders_cnt >= 2", "SELECT"],
        tables: [
          tbl(
            "paid_orders (CTE 1)",
            ["id", "customer", "amt"],
            [
              ["1", "Asha", "600"],
              ["2", "Asha", "900"],
              ["3", "Bilal", "500"],
            ],
            [0, 1],
            "yellow"
          ),
          tbl(
            "customer_stats (CTE 2)",
            ["customer", "orders_cnt", "total_spent"],
            [
              ["Asha", "2", "1500"],
              ["Bilal", "1", "500"],
            ],
            [0],
            "acid"
          ),
        ],
        connectors: [link(0, 0, true), link(1, 0, true)],
        resultCols: ["customer", "orders_cnt", "total_spent"],
        resultRows: [["Asha", "2", "1500"]],
        appImpact: {
          badge: "Repeat Buyers List",
          severity: "ok",
          detail: "Loyalty badge triggers only for Asha (2 orders, ₹1,500).",
          previewItems: ["Asha · 2 orders · ₹1,500"],
        },
      },
      {
        tag: "WATCH OUT",
        title: "3. Watch Out: CTEs Exist Only for That Single Query",
        explanation:
          "A CTE vanishes the moment the semicolon finishes—and in PostgreSQL 12+, a non-recursive CTE referenced multiple times is materialized by default (computed once, not recomputed), though it acts as an optimization fence blocking predicate pushdown unless opted into NOT MATERIALIZED.",
        callout: "Need reuse across many queries? Promote the logic into a VIEW or temporary table.",
        sql: "-- Next statement cannot read paid_orders:\nSELECT * FROM paid_orders;",
        runsAs: ["STATEMENT ENDED", "CTE OUT OF SCOPE"],
        tables: [
          tbl("query_1 (finished)", ["object", "lifetime"], [["WITH paid_orders", "Discarded at semicolon ;"]], [0], "yellow"),
          tbl("query_2 (separate)", ["target", "status"], [["FROM paid_orders", "Not found!"]], [0], "cyan"),
        ],
        connectors: [link(0, 0, false)],
        resultCols: ["error"],
        resultRows: [],
        errorMsg: 'ERROR: relation "paid_orders" does not exist',
        appImpact: {
          badge: "Scope Misunderstanding",
          severity: "warn",
          detail: "Follow-up query fails because CTEs do not persist across statements.",
          previewItems: ["Use CREATE VIEW if shared across endpoints"],
        },
      },
    ]
  ),

  makeLesson(
    "sql-28-recursive-ctes",
    4,
    "Recursive CTEs",
    "tables_join",
    "campus.org/reporting-chain",
    `WITH RECURSIVE org(id, name, manager_id) AS (
  SELECT 1, 'Kavita', NULL
  UNION ALL SELECT 2, 'Rohan', 1
  UNION ALL SELECT 3, 'Tara', 2
  UNION ALL SELECT 4, 'Neil', 3
),
tree AS (
  SELECT id, name, 0 AS depth FROM org WHERE manager_id IS NULL
  UNION ALL
  SELECT o.id, o.name, t.depth + 1
  FROM org o
  JOIN tree t ON o.manager_id = t.id
  WHERE t.depth < 10
)
SELECT id, name, depth
FROM tree
ORDER BY depth, id;`,
    [
      {
        tag: "CONCEPT",
        title: "1. Anchor Member + Recursive Step Walk Arbitrarily Deep Trees",
        explanation:
          "A single self-join handles only 1 hop (manager -> report). WITH RECURSIVE loops until a branch finishes: Anchor sets depth 0 (Kavita), and the recursive query joins org to the previous round.",
        sql: "WITH RECURSIVE tree AS (\n  SELECT id, name, 0 AS depth FROM org WHERE manager_id IS NULL\n  UNION ALL\n  SELECT o.id, o.name, t.depth + 1 FROM org o JOIN tree t ON o.manager_id = t.id\n)",
        runsAs: ["ANCHOR: depth=0", "ROUND 1: depth=1", "ROUND 2: depth=2", "STOP WHEN EMPTY"],
        tables: [
          tbl(
            "org (base)",
            ["id", "name", "manager_id"],
            [
              ["1", "Kavita", "NULL"],
              ["2", "Rohan", "1"],
              ["3", "Tara", "2"],
              ["4", "Neil", "3"],
            ],
            [0, 1],
            "yellow"
          ),
          tbl(
            "tree (working table)",
            ["id", "name", "depth"],
            [
              ["1", "Kavita", "0"],
              ["2", "Rohan", "1"],
            ],
            [0, 1],
            "cyan"
          ),
        ],
        connectors: [link(0, 0, true), link(1, 1, true)],
        resultCols: ["round", "added_rows"],
        resultRows: [
          ["Anchor (0)", "Kavita"],
          ["Step 1", "Rohan"],
          ["Step 2", "Tara"],
          ["Step 3", "Neil"],
        ],
        appImpact: {
          badge: "4 Levels Expanded",
          severity: "ok",
          detail: "Category trees, folder paths, and org hierarchies flatten cleanly in SQL.",
          previewItems: ["Depth 0: Kavita", "Depth 1: Rohan", "Depth 2: Tara", "Depth 3: Neil"],
        },
      },
      {
        tag: "QUERY",
        title: "2. Full Tree Expansion With Depth Output",
        explanation:
          "When Step 4 finds no employee whose manager_id = 4 (Neil), the recursion stops automatically and returns all accumulated rows.",
        sql: "SELECT id, name, depth FROM tree ORDER BY depth, id;",
        runsAs: ["UNION ALL ACCUMULATE", "ORDER BY depth, id", "SELECT 4 ROWS"],
        tables: [
          tbl(
            "org",
            ["id", "name", "manager_id"],
            [
              ["1", "Kavita", "NULL"],
              ["2", "Rohan", "1"],
              ["3", "Tara", "2"],
              ["4", "Neil", "3"],
            ],
            [0, 1, 2, 3],
            "yellow"
          ),
          tbl(
            "tree (final)",
            ["id", "name", "depth"],
            [
              ["1", "Kavita", "0"],
              ["2", "Rohan", "1"],
              ["3", "Tara", "2"],
              ["4", "Neil", "3"],
            ],
            [0, 1, 2, 3],
            "acid"
          ),
        ],
        connectors: [link(0, 0), link(1, 1), link(2, 2), link(3, 3)],
        resultCols: ["id", "name", "depth"],
        resultRows: [
          ["1", "Kavita", "0"],
          ["2", "Rohan", "1"],
          ["3", "Tara", "2"],
          ["4", "Neil", "3"],
        ],
        appImpact: {
          badge: "Indented Org Tree",
          severity: "ok",
          detail: "UI indents each employee card by depth × 16px.",
          previewItems: ["Kavita", "  Rohan", "    Tara", "      Neil"],
        },
      },
      {
        tag: "WATCH OUT",
        title: "3. Watch Out: Cycles Cause Infinite Recursion Without a Depth Guard",
        explanation:
          "If bad data sets A's manager to B and B's manager to A, UNION ALL loops forever until statement timeout or memory limit kills the query!",
        callout: "Always include WHERE t.depth < 20 (or Postgres CYCLE detection) as a safety circuit breaker.",
        sql: "-- Cycle trap: Rohan (2) -> Tara (3) -> Rohan (2)! No depth guard:\nSELECT t.id, t.name, t.depth + 1 FROM cyclic_org o JOIN tree t ON o.manager_id = t.id;",
        runsAs: ["CYCLE DETECTED", "LOOPS UNTIL TIMEOUT"],
        tables: [
          tbl("cyclic_org", ["id", "name", "manager_id"], [["2", "Rohan", "3"], ["3", "Tara", "2"]], [0, 1], "yellow"),
          tbl("fix", ["guard_to_add"], [["WHERE t.depth < 10"]], [0], "cyan"),
        ],
        connectors: [link(0, 0, false), link(1, 0, false)],
        resultCols: ["error"],
        resultRows: [],
        errorMsg: "ERROR: statement aborted at max recursion guard (cycle: 2 -> 3 -> 2)",
        appImpact: {
          badge: "Infinite Loop Guarded",
          severity: "error",
          detail: "Adding depth < 10 prevents corrupted graph edges from hanging your DB CPU at 100%.",
          previewItems: ["Circuit breaker stopped runaway recursion"],
        },
      },
    ]
  ),

  makeLesson(
    "sql-29-views",
    4,
    "Views",
    "tables_join",
    "api.shop/public-catalog-view",
    `DROP VIEW IF EXISTS public_products_v;
DROP TABLE IF EXISTS products;
CREATE TEMP TABLE products (id INTEGER, title TEXT, price INTEGER, supplier_cost INTEGER, active INTEGER);
INSERT INTO products VALUES (1, 'Mouse', 899, 410, 1), (2, 'Old Cable', 199, 80, 0), (3, 'Keyboard', 2499, 1300, 1);
CREATE TEMP VIEW public_products_v AS
SELECT id, title, price FROM products WHERE active = 1;
SELECT * FROM public_products_v ORDER BY id;`,
    [
      {
        tag: "CONCEPT",
        title: "1. A View Is a Saved Virtual Table (Zero Extra Row Storage)",
        explanation:
          "CREATE VIEW stores the SQL definition—not a copy of rows. Every SELECT on public_products_v runs the underlying query fresh against products.",
        sql: "CREATE VIEW public_products_v AS\nSELECT id, title, price FROM products WHERE active = 1;",
        runsAs: ["SAVE VIEW DEFINITION", "HIDE supplier_cost", "FILTER active = 1"],
        tables: [
          tbl(
            "products (base)",
            ["id", "title", "price", "supplier_cost", "active"],
            [
              ["1", "Mouse", "899", "410", "1"],
              ["2", "Old Cable", "199", "80", "0"],
              ["3", "Keyboard", "2499", "1300", "1"],
            ],
            [0, 2],
            "yellow"
          ),
          tbl(
            "public_products_v (view)",
            ["id", "title", "price"],
            [
              ["1", "Mouse", "899"],
              ["3", "Keyboard", "2499"],
            ],
            [0, 1],
            "cyan"
          ),
        ],
        connectors: [link(0, 0, true), link(2, 1, true)],
        resultCols: ["id", "title", "price"],
        resultRows: [
          ["1", "Mouse", "899"],
          ["3", "Keyboard", "2499"],
        ],
        appImpact: {
          badge: "Safe Public Contract",
          severity: "ok",
          detail: "Analysts and microservices read public_products_v without ever seeing supplier_cost or archived items.",
          previewItems: ["Mouse · ₹899", "Keyboard · ₹2,499"],
        },
      },
      {
        tag: "PATTERN",
        title: "2. Standard View vs Materialized View",
        explanation:
          "Standard views stay 100% live on reads; Materialized Views save snapshot results to disk for instant heavy analytics reads until REFRESH MATERIALIZED VIEW runs.",
        sql: "-- Live view = always fresh; Materialized view = cached snapshot\nSELECT * FROM public_products_v ORDER BY id;",
        runsAs: ["EXPAND VIEW SQL", "READ BASE TABLE", "FRESH OUTPUT"],
        tables: [
          tbl("standard_view", ["freshness", "disk_cost"], [["Live on read", "0 bytes"]], [0], "yellow"),
          tbl("materialized_view", ["freshness", "disk_cost"], [["Until REFRESH", "Cached table snapshot (index separately)"]], [0], "acid"),
        ],
        connectors: [link(0, 0, true)],
        resultCols: ["id", "title", "price"],
        resultRows: [
          ["1", "Mouse", "899"],
          ["3", "Keyboard", "2499"],
        ],
        appImpact: {
          badge: "Always Up-to-Date",
          severity: "ok",
          detail: "Updating Mouse's price in products immediately reflects when reading public_products_v.",
          previewItems: ["Live view reflects updates instantly"],
        },
      },
      {
        tag: "WATCH OUT",
        title: "3. Watch Out: Views Stacked on Views Hide Slow 8-Table Joins",
        explanation:
          "Stacking view_d -> view_c -> view_b -> view_a makes a simple SELECT * FROM view_d trigger hidden multi-table joins and distinct sorts nobody notices!",
        sql: "SELECT id FROM super_summary_view; -- Actually expands 5 nested views!",
        runsAs: ["EXPAND 5 NESTED VIEWS", "UNNEEDED JOINS RUN ANYWAY"],
        tables: [
          tbl("app_query", ["query"], [["SELECT id FROM view_d"]], [0], "yellow"),
          tbl("planner_expansion", ["hidden_tables"], [["orders + items + users + coupons + logs"]], [0], "cyan"),
        ],
        connectors: [link(0, 0, false)],
        resultCols: ["latency", "rows_scanned"],
        resultRows: [["1,840 ms", "450,000 rows"]],
        appImpact: {
          badge: "Hidden Latency Spike",
          severity: "warn",
          detail: "Simple dropdown query stalled checkout for 1.8s due to nested view bloat.",
          previewItems: ["Keep views shallow (1 level max)"],
        },
      },
    ]
  ),

  makeLesson(
    "sql-30-union-and-union-all",
    4,
    "UNION & UNION ALL",
    "tables_join",
    "notify.app/newsletter-list",
    `WITH students AS (
  SELECT 'Aarav' AS name, 'aarav@campus.edu' AS email
  UNION ALL SELECT 'Maya', 'maya@campus.edu'
), mentors AS (
  SELECT 'Maya' AS name, 'maya@campus.edu' AS email
  UNION ALL SELECT 'Kabir', 'kabir@campus.edu'
)
SELECT name, email FROM students
UNION
SELECT name, email FROM mentors
ORDER BY name;`,
    [
      {
        tag: "CONCEPT",
        title: "1. UNION Stacks Rows Vertically & Deduplicates Exact Matches",
        explanation:
          "While JOIN combines columns sideways, UNION stacks rows vertically from two queries—and automatically removes duplicates like Maya.",
        sql: "SELECT name, email FROM students\nUNION\nSELECT name, email FROM mentors;",
        runsAs: ["RUN QUERY A", "RUN QUERY B", "STACK + DEDUPLICATE"],
        tables: [
          tbl(
            "students",
            ["name", "email"],
            [
              ["Aarav", "aarav@campus.edu"],
              ["Maya", "maya@campus.edu"],
            ],
            [0, 1],
            "yellow"
          ),
          tbl(
            "mentors",
            ["name", "email"],
            [
              ["Maya", "maya@campus.edu"],
              ["Kabir", "kabir@campus.edu"],
            ],
            [1],
            "cyan"
          ),
        ],
        connectors: [link(1, 0, true)],
        resultCols: ["name", "email"],
        resultRows: [
          ["Aarav", "aarav@campus.edu"],
          ["Kabir", "kabir@campus.edu"],
          ["Maya", "maya@campus.edu"],
        ],
        appImpact: {
          badge: "3 Unique Emails",
          severity: "ok",
          detail: "Maya is both a grad student and a mentor, yet gets sent the digest only ONCE.",
          previewItems: ["aarav@campus.edu", "kabir@campus.edu", "maya@campus.edu (1x)"],
        },
      },
      {
        tag: "QUERY",
        title: "2. UNION ALL Skips Deduplication (Faster When Duplicates Are Safe)",
        explanation:
          "When combining disjoint partitions (like 2025_logs and 2026_logs), UNION ALL avoids an expensive sort/hash pass and preserves every row.",
        sql: "SELECT name, email FROM students\nUNION ALL\nSELECT name, email FROM mentors;",
        runsAs: ["RUN QUERY A", "APPEND QUERY B (NO SORT/HASH)"],
        tables: [
          tbl(
            "students",
            ["name", "email"],
            [
              ["Aarav", "aarav@campus.edu"],
              ["Maya", "maya@campus.edu"],
            ],
            [1],
            "yellow"
          ),
          tbl(
            "mentors",
            ["name", "email"],
            [
              ["Maya", "maya@campus.edu"],
              ["Kabir", "kabir@campus.edu"],
            ],
            [0],
            "cyan"
          ),
        ],
        connectors: [link(1, 0, false)],
        resultCols: ["name", "email"],
        resultRows: [
          ["Aarav", "aarav@campus.edu"],
          ["Maya", "maya@campus.edu"],
          ["Maya", "maya@campus.edu"],
          ["Kabir", "kabir@campus.edu"],
        ],
        appImpact: {
          badge: "4 Rows · Maya Twice",
          severity: "warn",
          detail: "Fastest for log archives—but sends duplicate emails if used on overlapping user lists!",
          previewItems: ["Maya sent twice if used for email!"],
        },
      },
      {
        tag: "WATCH OUT",
        title: "3. Watch Out: Column Count and Types Must Align",
        explanation:
          "Both SELECT statements MUST return the exact same number of columns with compatible types, and ORDER BY goes ONLY at the very bottom.",
        sql: "SELECT name, email FROM students\nUNION\nSELECT name FROM mentors;",
        runsAs: ["2 COLS vs 1 COL", "UNION ERROR"],
        tables: [
          tbl("students", ["name", "email"], [["Aarav", "aarav@campus.edu"]], [], "yellow"),
          tbl("mentors", ["name"], [["Kabir"]], [], "cyan"),
        ],
        connectors: [link(0, 0, false)],
        resultCols: ["error"],
        resultRows: [],
        errorMsg: "ERROR: each UNION query must have the same number of columns (2 vs 1)",
        appImpact: {
          badge: "Query Crash",
          severity: "error",
          detail: "Combined subscriber endpoint fails because the mentor query omitted email.",
          previewItems: ["Match column counts across both SELECTs"],
        },
      },
    ]
  ),

  makeLesson(
    "sql-31-intersect-and-except",
    4,
    "INTERSECT & EXCEPT",
    "tables_join",
    "campus.edu/access-audit",
    `WITH cs101 AS (
  SELECT 1 AS id, 'Aarav' AS name
  UNION ALL SELECT 2, 'Maya'
  UNION ALL SELECT 3, 'Dev'
), git_verified AS (
  SELECT 2 AS id, 'Maya' AS name
  UNION ALL SELECT 4, 'Zoya'
)
SELECT id, name FROM cs101
EXCEPT
SELECT id, name FROM git_verified
ORDER BY id;`,
    [
      {
        tag: "CONCEPT",
        title: "1. INTERSECT Finds Rows Present in Both Result Sets",
        explanation:
          "Like a Venn diagram overlap: INTERSECT compares entire rows between Query A and Query B and outputs only rows found in BOTH.",
        sql: "SELECT id, name FROM cs101\nINTERSECT\nSELECT id, name FROM git_verified;",
        runsAs: ["RUN cs101", "RUN git_verified", "KEEP OVERLAP (Maya)"],
        tables: [
          tbl(
            "cs101",
            ["id", "name"],
            [
              ["1", "Aarav"],
              ["2", "Maya"],
              ["3", "Dev"],
            ],
            [1],
            "yellow"
          ),
          tbl(
            "git_verified",
            ["id", "name"],
            [
              ["2", "Maya"],
              ["4", "Zoya"],
            ],
            [0],
            "cyan"
          ),
        ],
        connectors: [link(1, 0, true)],
        resultCols: ["id", "name"],
        resultRows: [["2", "Maya"]],
        appImpact: {
          badge: "1 Verified Enrolled",
          severity: "ok",
          detail: "Only Maya appears in both the CS101 roster and the GitHub verified list.",
          previewItems: ["Overlap: #2 Maya"],
        },
      },
      {
        tag: "QUERY",
        title: "2. EXCEPT Subtracts Query B Rows From Query A",
        explanation:
          "A EXCEPT B keeps every row in A that does NOT appear in B—perfect for finding CS101 students who still haven't linked GitHub!",
        sql: "SELECT id, name FROM cs101\nEXCEPT\nSELECT id, name FROM git_verified\nORDER BY id;",
        runsAs: ["RUN cs101", "SUBTRACT git_verified", "ORDER BY id"],
        tables: [
          tbl(
            "cs101",
            ["id", "name"],
            [
              ["1", "Aarav"],
              ["2", "Maya"],
              ["3", "Dev"],
            ],
            [0, 2],
            "yellow"
          ),
          tbl(
            "git_verified",
            ["id", "name"],
            [
              ["2", "Maya"],
              ["4", "Zoya"],
            ],
            [0],
            "cyan"
          ),
        ],
        connectors: [link(1, 0, false)],
        resultCols: ["id", "name"],
        resultRows: [
          ["1", "Aarav"],
          ["3", "Dev"],
        ],
        appImpact: {
          badge: "2 Missing GitHub",
          severity: "ok",
          detail: "Onboarding reminder goes ONLY to Aarav and Dev.",
          previewItems: ["Remind: #1 Aarav", "Remind: #3 Dev"],
        },
      },
      {
        tag: "WATCH OUT",
        title: "3. Watch Out: EXCEPT Is NOT Symmetric (Order Matters!)",
        explanation:
          "A EXCEPT B gives Aarav & Dev, whereas B EXCEPT A gives Zoya (in GitHub group but not enrolled in CS101)!",
        callout: "Flipping the two SELECT queries reverses what is being subtracted.",
        sql: "SELECT id, name FROM git_verified\nEXCEPT\nSELECT id, name FROM cs101;",
        runsAs: ["RUN git_verified", "SUBTRACT cs101", "ZOYA ONLY"],
        tables: [
          tbl("git_verified", ["id", "name"], [["2", "Maya"], ["4", "Zoya"]], [1], "yellow"),
          tbl("cs101", ["id", "name"], [["1", "Aarav"], ["2", "Maya"], ["3", "Dev"]], [1], "cyan"),
        ],
        connectors: [link(0, 1, false)],
        resultCols: ["id", "name"],
        resultRows: [["4", "Zoya"]],
        appImpact: {
          badge: "Opposite Question Answered",
          severity: "warn",
          detail: "Swapping queries audits outsiders with repo access instead of unverified students.",
          previewItems: ["Outsider found: #4 Zoya"],
        },
      },
    ]
  ),
];

const MODULE_5_LESSONS: SqlVisualLesson[] = [
  makeLesson(
    "sql-32-windows-vs-group-by",
    5,
    "Windows vs GROUP BY",
    "partition_bands",
    "hr.app/salary-benchmarks",
    `WITH employees AS (
  SELECT 'Asha' AS name, 'Eng' AS dept, 120 AS salary
  UNION ALL SELECT 'Bilal', 'Eng', 100
  UNION ALL SELECT 'Tara', 'Design', 90
  UNION ALL SELECT 'Neil', 'Design', 110
)
SELECT name,
       dept,
       salary,
       ROUND(AVG(salary) OVER (PARTITION BY dept), 1) AS dept_avg,
       salary - ROUND(AVG(salary) OVER (PARTITION BY dept), 1) AS diff_from_avg
FROM employees
ORDER BY dept, salary DESC;`,
    [
      {
        tag: "CONCEPT",
        title: "1. GROUP BY Collapses Rows; Window Functions Keep Every Row",
        explanation:
          "GROUP BY squeezes 4 employees down into 2 summary rows (Eng: 110, Design: 100), losing individual names. OVER (...) calculates the exact same group stats while keeping all 4 employees intact!",
        sql: "SELECT dept, AVG(salary) AS dept_avg FROM employees GROUP BY dept;",
        runsAs: ["GROUP BY dept", "COLLAPSE 4 -> 2 ROWS"],
        tables: [
          tbl("employees", ["name", "dept", "salary"], [
            ["Asha", "Eng", "120"],
            ["Bilal", "Eng", "100"],
            ["Neil", "Design", "110"],
            ["Tara", "Design", "90"],
          ]),
        ],
        partitionBands: [
          band("dept = 'Design' (Collapsed to 1 row: avg 100)", "yellow", [
            ["Neil", "Design", "110"],
            ["Tara", "Design", "90"],
          ]),
          band("dept = 'Eng' (Collapsed to 1 row: avg 110)", "cyan", [
            ["Asha", "Eng", "120"],
            ["Bilal", "Eng", "100"],
          ]),
        ],
        resultCols: ["dept", "dept_avg"],
        resultRows: [
          ["Design", "100"],
          ["Eng", "110"],
        ],
        appImpact: {
          badge: "Names Lost in GROUP BY",
          severity: "warn",
          detail: "Cannot display each employee next to their department average using plain GROUP BY.",
          previewItems: ["Design avg: 100", "Eng avg: 110"],
        },
      },
      {
        tag: "QUERY",
        title: "2. Attach Department Average Next to Every Employee With OVER",
        explanation:
          "AVG(salary) OVER (PARTITION BY dept) computes the band average and stamps it onto every matching row—so you can subtract salary - dept_avg in one clean pass!",
        sql: "SELECT name, dept, salary,\n       ROUND(AVG(salary) OVER (PARTITION BY dept), 1) AS dept_avg,\n       salary - ROUND(AVG(salary) OVER (PARTITION BY dept), 1) AS diff\nFROM employees;",
        runsAs: ["FROM employees", "WINDOW PARTITION BY dept", "KEEP ALL 4 ROWS"],
        tables: [
          tbl("employees", ["name", "dept", "salary"], [
            ["Neil", "Design", "110"],
            ["Tara", "Design", "90"],
            ["Asha", "Eng", "120"],
            ["Bilal", "Eng", "100"],
          ], [0, 1, 2, 3]),
        ],
        partitionBands: [
          band("PARTITION: dept = 'Design' (avg = 100)", "yellow", [
            ["Neil", "110", "dept_avg: 100", "+10"],
            ["Tara", "90", "dept_avg: 100", "-10"],
          ]),
          band("PARTITION: dept = 'Eng' (avg = 110)", "cyan", [
            ["Asha", "120", "dept_avg: 110", "+10"],
            ["Bilal", "100", "dept_avg: 110", "-10"],
          ]),
        ],
        resultCols: ["name", "dept", "salary", "dept_avg", "diff"],
        resultRows: [
          ["Neil", "Design", "110", "100.0", "10.0"],
          ["Tara", "Design", "90", "100.0", "-10.0"],
          ["Asha", "Eng", "120", "110.0", "10.0"],
          ["Bilal", "Eng", "100", "110.0", "-10.0"],
        ],
        appImpact: {
          badge: "Row-Level Context",
          severity: "ok",
          detail: "Compensation sheet shows every engineer and designer compared against their own team.",
          previewItems: ["Neil: +10 vs Design avg", "Asha: +10 vs Eng avg"],
        },
      },
      {
        tag: "WATCH OUT",
        title: "3. Watch Out: You Cannot Filter Window Functions in WHERE",
        explanation:
          "Window functions evaluate AFTER WHERE, GROUP BY, and HAVING—so writing WHERE AVG(salary) OVER (...) > 100 crashes immediately. Wrap in a CTE first!",
        sql: "SELECT name FROM employees WHERE AVG(salary) OVER (PARTITION BY dept) > 100;",
        runsAs: ["WHERE RUNS BEFORE WINDOW", "SYNTAX ERROR"],
        tables: [tbl("employees", ["name", "dept", "salary"], [["Asha", "Eng", "120"]])],
        partitionBands: [
          band("Illegal inside WHERE -> Move into WITH CTE", "lavender", [["SELECT -> WINDOW runs at Step 5!"]]),
        ],
        resultCols: ["error"],
        resultRows: [],
        errorMsg: "ERROR: window functions are not allowed in WHERE",
        appImpact: {
          badge: "Clause Order Error",
          severity: "error",
          detail: "Compute window value in a CTE first, then filter in the outer WHERE.",
          previewItems: ["Fix: WITH w AS (SELECT ... OVER ...) SELECT * FROM w WHERE ..."],
        },
      },
    ]
  ),

  makeLesson(
    "sql-33-partition-by",
    5,
    "PARTITION BY",
    "partition_bands",
    "shop.app/category-share",
    `WITH sales AS (
  SELECT 'Audio' AS category, 'Buds' AS item, 600 AS rev
  UNION ALL SELECT 'Audio', 'Speaker', 1400
  UNION ALL SELECT 'Desk', 'Lamp', 500
  UNION ALL SELECT 'Desk', 'Mat', 500
)
SELECT category,
       item,
       rev,
       SUM(rev) OVER (PARTITION BY category) AS cat_total,
       ROUND(100.0 * rev / SUM(rev) OVER (PARTITION BY category), 1) AS share_pct
FROM sales
ORDER BY category, rev DESC;`,
    [
      {
        tag: "CONCEPT",
        title: "1. PARTITION BY Splits Rows Into Independent Calculation Bands",
        explanation:
          "Inside OVER (...), PARTITION BY behaves like a temporary GROUP BY wall: calculations reset cleanly whenever category changes from Audio to Desk.",
        sql: "SELECT category, item, rev,\n       SUM(rev) OVER (PARTITION BY category) AS cat_total\nFROM sales;",
        runsAs: ["FROM sales", "PARTITION BY category", "SUM(rev) PER BAND"],
        tables: [
          tbl("sales", ["category", "item", "rev"], [
            ["Audio", "Speaker", "1400"],
            ["Audio", "Buds", "600"],
            ["Desk", "Lamp", "500"],
            ["Desk", "Mat", "500"],
          ], [0, 1, 2, 3]),
        ],
        partitionBands: [
          band("Audio Partition · cat_total = 2000", "yellow", [
            ["Speaker", "1400", "cat_total: 2000"],
            ["Buds", "600", "cat_total: 2000"],
          ]),
          band("Desk Partition · cat_total = 1000", "mint", [
            ["Lamp", "500", "cat_total: 1000"],
            ["Mat", "500", "cat_total: 1000"],
          ]),
        ],
        resultCols: ["category", "item", "rev", "cat_total"],
        resultRows: [
          ["Audio", "Speaker", "1400", "2000"],
          ["Audio", "Buds", "600", "2000"],
          ["Desk", "Lamp", "500", "1000"],
          ["Desk", "Mat", "500", "1000"],
        ],
        appImpact: {
          badge: "Scoped Totals",
          severity: "ok",
          detail: "Audio items divide against ₹2,000 while Desk items divide against ₹1,000.",
          previewItems: ["Audio sum: ₹2,000", "Desk sum: ₹1,000"],
        },
      },
      {
        tag: "QUERY",
        title: "2. Compute Share-of-Category Percentages in One Query",
        explanation:
          "Multiply by 100.0 (float) and divide by SUM(rev) OVER (PARTITION BY category) so Speaker reads 70.0% of Audio and Lamp reads 50.0% of Desk.",
        sql: "SELECT category, item, rev,\n       ROUND(100.0 * rev / SUM(rev) OVER (PARTITION BY category), 1) AS share_pct\nFROM sales;",
        runsAs: ["PARTITION BY category", "COMPUTE 100.0 * rev / cat_total"],
        tables: [
          tbl("sales", ["category", "item", "rev"], [
            ["Audio", "Speaker", "1400"],
            ["Audio", "Buds", "600"],
            ["Desk", "Lamp", "500"],
            ["Desk", "Mat", "500"],
          ], [0, 2]),
        ],
        partitionBands: [
          band("Audio Share (sums to 100%)", "yellow", [
            ["Speaker", "1400", "70.0%"],
            ["Buds", "600", "30.0%"],
          ]),
          band("Desk Share (sums to 100%)", "mint", [
            ["Lamp", "500", "50.0%"],
            ["Mat", "500", "50.0%"],
          ]),
        ],
        resultCols: ["category", "item", "rev", "share_pct"],
        resultRows: [
          ["Audio", "Speaker", "1400", "70.0"],
          ["Audio", "Buds", "600", "30.0"],
          ["Desk", "Lamp", "500", "50.0"],
          ["Desk", "Mat", "500", "50.0"],
        ],
        appImpact: {
          badge: "Category Share Bars",
          severity: "ok",
          detail: "Merchandising UI renders accurate % progress bars per category.",
          previewItems: ["Speaker: 70% of Audio", "Lamp: 50% of Desk"],
        },
      },
      {
        tag: "WATCH OUT",
        title: "3. Watch Out: Empty OVER () Merges All Categories Into One Band",
        explanation:
          "Forgetting PARTITION BY and writing SUM(rev) OVER () calculates the global ₹3,000 sum instead of per-category totals—and integer division 1400 / 3000 truncates to 0 in Postgres/SQLite!",
        callout: "Always multiply by 100.0 (or CAST AS FLOAT) before dividing integers in SQL.",
        sql: "SELECT item, 100 * rev / SUM(rev) OVER () AS broken_pct FROM sales;",
        runsAs: ["OVER () = SINGLE GLOBAL BAND", "INTEGER TRUNCATION"],
        tables: [tbl("sales", ["category", "item", "rev"], [["Audio", "Buds", "600"]])],
        partitionBands: [
          band("Single Global Band (total = 3000)", "lavender", [
            ["Speaker", "1400 / 3000", "46 (integer truncated!)"],
            ["Buds", "600 / 3000", "20 (wrong denominator!)"],
          ]),
        ],
        resultCols: ["item", "broken_pct"],
        resultRows: [
          ["Speaker", "46"],
          ["Buds", "20"],
          ["Lamp", "16"],
          ["Mat", "16"],
        ],
        appImpact: {
          badge: "Math & Scope Bug",
          severity: "warn",
          detail: "Percentages add up to 98% of global revenue instead of 100% per category!",
          previewItems: ["Missing PARTITION BY & float 100.0"],
        },
      },
    ]
  ),

  makeLesson(
    "sql-34-row-number-rank-dense-rank",
    5,
    "ROW_NUMBER, RANK, DENSE_RANK",
    "partition_bands",
    "contest.app/tie-rankings",
    `WITH scores AS (
  SELECT 'CSE' AS dept, 'Dev' AS student, 98 AS score
  UNION ALL SELECT 'CSE', 'Ananya', 95
  UNION ALL SELECT 'CSE', 'Isha', 95
  UNION ALL SELECT 'CSE', 'Sam', 88
  UNION ALL SELECT 'ECE', 'Meera', 92
  UNION ALL SELECT 'ECE', 'Kabir', 92
)
SELECT dept,
       student,
       score,
       ROW_NUMBER() OVER (PARTITION BY dept ORDER BY score DESC, student ASC) AS rn,
       RANK() OVER (PARTITION BY dept ORDER BY score DESC) AS rnk,
       DENSE_RANK() OVER (PARTITION BY dept ORDER BY score DESC) AS drnk
FROM scores
ORDER BY dept, rn;`,
    [
      {
        tag: "CONCEPT",
        title: "1. Three Ways to Rank Ties Inside Each Partition",
        explanation:
          "Ananya and Isha both scored 95. ROW_NUMBER gives unique numbers (2, 3), RANK ties them at 2 and skips 3 (next is 4), while DENSE_RANK ties them at 2 with NO gap (next is 3).",
        sql: "SELECT dept, student, score,\n  ROW_NUMBER() OVER (PARTITION BY dept ORDER BY score DESC, student) AS rn,\n  RANK() OVER (PARTITION BY dept ORDER BY score DESC) AS rnk,\n  DENSE_RANK() OVER (PARTITION BY dept ORDER BY score DESC) AS drnk\nFROM scores;",
        runsAs: ["PARTITION BY dept", "ORDER BY score DESC", "ASSIGN rn / rnk / drnk"],
        tables: [
          tbl("scores", ["dept", "student", "score"], [
            ["CSE", "Dev", "98"],
            ["CSE", "Ananya", "95"],
            ["CSE", "Isha", "95"],
            ["CSE", "Sam", "88"],
            ["ECE", "Kabir", "92"],
            ["ECE", "Meera", "92"],
          ], [1, 2, 3]),
        ],
        partitionBands: [
          band("CSE Partition (Tie at 95 -> notice rn vs rnk vs drnk)", "yellow", [
            ["Dev (98)", "rn: 1", "rank: 1", "dense: 1"],
            ["Ananya (95)", "rn: 2", "rank: 2", "dense: 2"],
            ["Isha (95)", "rn: 3", "rank: 2", "dense: 2"],
            ["Sam (88)", "rn: 4", "rank: 4", "dense: 3"],
          ]),
          band("ECE Partition (Resets back to 1!)", "cyan", [
            ["Kabir (92)", "rn: 1", "rank: 1", "dense: 1"],
            ["Meera (92)", "rn: 2", "rank: 1", "dense: 1"],
          ]),
        ],
        resultCols: ["dept", "student", "score", "rn", "rnk", "drnk"],
        resultRows: [
          ["CSE", "Dev", "98", "1", "1", "1"],
          ["CSE", "Ananya", "95", "2", "2", "2"],
          ["CSE", "Isha", "95", "3", "2", "2"],
          ["CSE", "Sam", "88", "4", "4", "3"],
          ["ECE", "Kabir", "92", "1", "1", "1"],
          ["ECE", "Meera", "92", "2", "1", "1"],
        ],
        appImpact: {
          badge: "Tie Rules Clear",
          severity: "ok",
          detail: "Use DENSE_RANK for Bronze medals (Sam = 3rd), RANK for Olympic gaps (Sam = 4th), ROW_NUMBER for pagination.",
          previewItems: ["Sam: RANK=4, DENSE_RANK=3"],
        },
      },
      {
        tag: "PATTERN",
        title: "2. Deduplicating Latest Records With ROW_NUMBER()",
        explanation:
          "Need strictly 1 row per user (such as latest login or latest price)? ROW_NUMBER() guarantees unique sequence numbers even on duplicate timestamps.",
        sql: "ROW_NUMBER() OVER (PARTITION BY dept ORDER BY score DESC, student ASC)",
        runsAs: ["PARTITION BY key", "ORDER BY recency DESC", "KEEP rn = 1"],
        tables: [tbl("scores", ["dept", "student", "score"], [["CSE", "Dev", "98"], ["ECE", "Kabir", "92"]], [0, 1])],
        partitionBands: [
          band("CSE Top-1", "mint", [["Dev", "98", "rn = 1"]]),
          band("ECE Top-1", "cyan", [["Kabir", "92", "rn = 1"]]),
        ],
        resultCols: ["dept", "student", "rn"],
        resultRows: [
          ["CSE", "Dev", "1"],
          ["ECE", "Kabir", "1"],
        ],
        appImpact: {
          badge: "Strict 1-Per-Group",
          severity: "ok",
          detail: "Only one winner per department passes through rn = 1.",
          previewItems: ["CSE Winner: Dev", "ECE Winner: Kabir"],
        },
      },
      {
        tag: "WATCH OUT",
        title: "3. Watch Out: Non-Deterministic Ties in ROW_NUMBER()",
        explanation:
          "Without a tie-breaker like ', student ASC' inside ORDER BY, Ananya and Isha can swap rn=2 and rn=3 unpredictably between runs!",
        sql: "ROW_NUMBER() OVER (PARTITION BY dept ORDER BY score DESC) -- Unstable ties!",
        runsAs: ["TIE ON 95", "ARBITRARY SWAP BETWEEN RUNS"],
        tables: [tbl("scores", ["dept", "student", "score"], [["CSE", "Ananya", "95"], ["CSE", "Isha", "95"]], [0, 1])],
        partitionBands: [
          band("Unstable Tie Window", "lavender", [
            ["Isha (95)", "Run A: rn=2", "Run B: rn=3"],
            ["Ananya (95)", "Run A: rn=3", "Run B: rn=2"],
          ]),
        ],
        resultCols: ["student", "score", "rn"],
        resultRows: [
          ["Isha", "95", "2 (Flaky!)"],
          ["Ananya", "95", "3 (Flaky!)"],
        ],
        appImpact: {
          badge: "Flaky Leaderboard",
          severity: "warn",
          detail: "Refreshing the page makes Ananya and Isha flip places on tie scores.",
          previewItems: ["Always end ORDER BY with unique id ASC"],
        },
      },
    ]
  ),

  makeLesson(
    "sql-35-top-n-per-group",
    5,
    "Top N per group",
    "partition_bands",
    "shop.app/top-sellers-by-category",
    `WITH items AS (
  SELECT 'Audio' AS category, 'Pro Buds' AS item, 420 AS sold
  UNION ALL SELECT 'Audio', 'Studio Mic', 310
  UNION ALL SELECT 'Audio', 'Aux Cable', 90
  UNION ALL SELECT 'Desk', 'LED Bar', 280
  UNION ALL SELECT 'Desk', 'Stand', 240
  UNION ALL SELECT 'Desk', 'Tray', 65
),
ranked AS (
  SELECT category, item, sold,
         ROW_NUMBER() OVER (PARTITION BY category ORDER BY sold DESC, item ASC) AS rn
  FROM items
)
SELECT category, item, sold, rn
FROM ranked
WHERE rn <= 2
ORDER BY category, rn;`,
    [
      {
        tag: "CONCEPT",
        title: "1. LIMIT 2 Cuts the Whole Table — Not Each Category",
        explanation:
          "Writing ORDER BY sold DESC LIMIT 2 returns only Audio items (420 and 310), starving Desk completely! To get Top 2 PER category, number rows inside each partition first.",
        sql: "SELECT category, item, sold FROM items ORDER BY sold DESC LIMIT 2;",
        runsAs: ["GLOBAL ORDER BY sold DESC", "LIMIT 2 (STARVES DESK!)"],
        tables: [
          tbl("items", ["category", "item", "sold"], [
            ["Audio", "Pro Buds", "420"],
            ["Audio", "Studio Mic", "310"],
            ["Audio", "Aux Cable", "90"],
            ["Desk", "LED Bar", "280"],
            ["Desk", "Stand", "240"],
            ["Desk", "Tray", "65"],
          ], [0, 1]),
        ],
        partitionBands: [
          band("Audio (Takes both global slots)", "yellow", [
            ["Pro Buds", "420", "Kept"],
            ["Studio Mic", "310", "Kept"],
          ]),
          band("Desk (Completely dropped!)", "lavender", [
            ["LED Bar", "280", "Cut off by LIMIT 2"],
            ["Stand", "240", "Cut off by LIMIT 2"],
          ]),
        ],
        resultCols: ["category", "item", "sold"],
        resultRows: [
          ["Audio", "Pro Buds", "420"],
          ["Audio", "Studio Mic", "310"],
        ],
        appImpact: {
          badge: "Empty Desk Shelf",
          severity: "warn",
          detail: "Homepage 'Top 2 in Desk' carousel renders blank!",
          previewItems: ["Desk section: 0 products shown!"],
        },
      },
      {
        tag: "QUERY",
        title: "2. Number Per Partition in a CTE, Then Filter WHERE rn <= 2",
        explanation:
          "Step 1 ranks items 1..3 inside Audio and 1..3 inside Desk via ROW_NUMBER() OVER (PARTITION BY category ORDER BY sold DESC). Step 2 keeps rn <= 2.",
        sql: "WITH ranked AS (\n  SELECT category, item, sold,\n         ROW_NUMBER() OVER (PARTITION BY category ORDER BY sold DESC, item) AS rn\n  FROM items\n)\nSELECT category, item, sold, rn FROM ranked WHERE rn <= 2;",
        runsAs: ["CTE: ROW_NUMBER() PER category", "OUTER WHERE rn <= 2", "ORDER BY"],
        tables: [
          tbl("items", ["category", "item", "sold"], [
            ["Audio", "Pro Buds", "420"],
            ["Audio", "Studio Mic", "310"],
            ["Audio", "Aux Cable", "90"],
            ["Desk", "LED Bar", "280"],
            ["Desk", "Stand", "240"],
            ["Desk", "Tray", "65"],
          ], [0, 1, 3, 4]),
        ],
        partitionBands: [
          band("Audio Top 2 Kept (rn <= 2)", "yellow", [
            ["Pro Buds", "420", "rn = 1 ✓"],
            ["Studio Mic", "310", "rn = 2 ✓"],
            ["Aux Cable", "90", "rn = 3 (filtered)"],
          ]),
          band("Desk Top 2 Kept (rn <= 2)", "mint", [
            ["LED Bar", "280", "rn = 1 ✓"],
            ["Stand", "240", "rn = 2 ✓"],
            ["Tray", "65", "rn = 3 (filtered)"],
          ]),
        ],
        resultCols: ["category", "item", "sold", "rn"],
        resultRows: [
          ["Audio", "Pro Buds", "420", "1"],
          ["Audio", "Studio Mic", "310", "2"],
          ["Desk", "LED Bar", "280", "1"],
          ["Desk", "Stand", "240", "2"],
        ],
        appImpact: {
          badge: "Balanced 2-Per-Category",
          severity: "ok",
          detail: "Both Audio and Desk shelves showcase their top 2 bestsellers.",
          previewItems: ["Audio: Pro Buds, Studio Mic", "Desk: LED Bar, Stand"],
        },
      },
      {
        tag: "WATCH OUT",
        title: "3. Watch Out: Pick ROW_NUMBER vs DENSE_RANK Intentionally on Ties",
        explanation:
          "If two Desk items tie for 2nd place at 240 units, ROW_NUMBER drops one randomly while DENSE_RANK keeps all tied winners—choose based on UI slots!",
        sql: "-- Strict 2 cards per row -> ROW_NUMBER(); include ties -> DENSE_RANK()",
        runsAs: ["CHECK TIE POLICY", "STRICT N vs ALL TIES"],
        tables: [tbl("items", ["category", "item", "sold"], [["Desk", "Stand", "240"], ["Desk", "Mat", "240"]], [0, 1])],
        partitionBands: [
          band("Desk Tied at #2 (240 sold)", "cyan", [
            ["Stand (240)", "rn: 2", "dense_rank: 2"],
            ["Mat (240)", "rn: 3 (cut!)", "dense_rank: 2 (kept!)"],
          ]),
        ],
        resultCols: ["item", "rn", "drnk"],
        resultRows: [
          ["Stand", "2", "2"],
          ["Mat", "3", "2"],
        ],
        appImpact: {
          badge: "Tie Policy Choice",
          severity: "ok",
          detail: "Use DENSE_RANK when tied winners deserve equal display badges.",
          previewItems: ["ROW_NUMBER = exact count", "DENSE_RANK = inclusive ties"],
        },
      },
    ]
  ),

  makeLesson(
    "sql-36-running-totals-and-moving-averages",
    5,
    "Running totals & moving averages",
    "partition_bands",
    "finance.shop/daily-cashflow",
    `WITH daily AS (
  SELECT '2026-03-01' AS day, 400 AS rev
  UNION ALL SELECT '2026-03-02', 600
  UNION ALL SELECT '2026-03-03', 500
  UNION ALL SELECT '2026-03-04', 900
)
SELECT day,
       rev,
       SUM(rev) OVER (ORDER BY day ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW) AS running_total,
       ROUND(AVG(rev) OVER (ORDER BY day ROWS BETWEEN 2 PRECEDING AND CURRENT ROW), 1) AS moving_avg_3d
FROM daily
ORDER BY day;`,
    [
      {
        tag: "CONCEPT",
        title: "1. Adding ORDER BY Inside OVER Turns Totals Cumulative",
        explanation:
          "SUM(rev) OVER () adds the whole table at once. Adding ORDER BY day accumulates day-by-day up to the current row: 400 -> 1000 -> 1500 -> 2400.",
        sql: "SELECT day, rev,\n       SUM(rev) OVER (ORDER BY day ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW) AS running_total\nFROM daily;",
        runsAs: ["ORDER BY day", "FRAME: START -> CURRENT ROW", "CUMULATIVE SUM"],
        tables: [
          tbl("daily", ["day", "rev"], [
            ["2026-03-01", "400"],
            ["2026-03-02", "600"],
            ["2026-03-03", "500"],
            ["2026-03-04", "900"],
          ], [0, 1, 2, 3]),
        ],
        partitionBands: [
          band("Cumulative Frame Expansion (March 2026)", "yellow", [
            ["Mar 01 · rev 400", "Sum(400)", "running: 400"],
            ["Mar 02 · rev 600", "Sum(400, 600)", "running: 1000"],
            ["Mar 03 · rev 500", "Sum(400, 600, 500)", "running: 1500"],
            ["Mar 04 · rev 900", "Sum(400..900)", "running: 2400"],
          ]),
        ],
        resultCols: ["day", "rev", "running_total"],
        resultRows: [
          ["2026-03-01", "400", "400"],
          ["2026-03-02", "600", "1000"],
          ["2026-03-03", "500", "1500"],
          ["2026-03-04", "900", "2400"],
        ],
        appImpact: {
          badge: "Cashflow Curve",
          severity: "ok",
          detail: "Finance chart plots cumulative monthly goal progress cleanly.",
          previewItems: ["Mar 1: ₹400", "Mar 2: ₹1,000", "Mar 3: ₹1,500", "Mar 4: ₹2,400"],
        },
      },
      {
        tag: "QUERY",
        title: "2. Sliding 3-Row Window for Moving Averages",
        explanation:
          "ROWS BETWEEN 2 PRECEDING AND CURRENT ROW keeps a 3-point sliding window (current row + 2 previous rows) to smooth spiky daily charts.",
        sql: "ROUND(AVG(rev) OVER (\n  ORDER BY day ROWS BETWEEN 2 PRECEDING AND CURRENT ROW\n), 1) AS moving_avg_3d",
        runsAs: ["SLIDING FRAME (2 PRECEDING..CURRENT)", "COMPUTE AVG"],
        tables: [
          tbl("daily", ["day", "rev"], [
            ["2026-03-01", "400"],
            ["2026-03-02", "600"],
            ["2026-03-03", "500"],
            ["2026-03-04", "900"],
          ], [1, 2, 3]),
        ],
        partitionBands: [
          band("3-Day Sliding Window", "mint", [
            ["Mar 01 (1 row: [400])", "avg: 400.0"],
            ["Mar 02 (2 rows: [400, 600])", "avg: 500.0"],
            ["Mar 03 (3 rows: [400, 600, 500])", "avg: 500.0"],
            ["Mar 04 (3 rows: [600, 500, 900])", "avg: 666.7"],
          ]),
        ],
        resultCols: ["day", "rev", "moving_avg_3d"],
        resultRows: [
          ["2026-03-01", "400", "400.0"],
          ["2026-03-02", "600", "500.0"],
          ["2026-03-03", "500", "500.0"],
          ["2026-03-04", "900", "666.7"],
        ],
        appImpact: {
          badge: "Smoothed Trendline",
          severity: "ok",
          detail: "Trendline smooths Mar 4 spike to ₹666.7 while keeping full history.",
          previewItems: ["Mar 04 3-day avg: ₹666.7"],
        },
      },
      {
        tag: "WATCH OUT",
        title: "3. Watch Out: Default RANGE Frame Merges Peer Dates Together",
        explanation:
          "Without writing ROWS BETWEEN ..., SUM(rev) OVER (ORDER BY day) defaults to RANGE! If two transactions occur on '2026-03-02', BOTH get the combined peer sum instead of stepping row by row!",
        callout: "Write ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW whenever you want strict row-by-row running totals.",
        sql: "SUM(rev) OVER (ORDER BY day) -- Default RANGE lumps duplicate dates!",
        runsAs: ["DEFAULT RANGE FRAME", "SAME-DAY TIES COMBINED"],
        tables: [
          tbl("same_day_tx", ["id", "day", "rev"], [["1", "03-02", "200"], ["2", "03-02", "300"]], [0, 1]),
        ],
        partitionBands: [
          band("03-02 Peer Tie (RANGE vs ROWS)", "lavender", [
            ["Tx #1 (03-02, 200)", "RANGE: 500 (jumps!)", "ROWS: 200"],
            ["Tx #2 (03-02, 300)", "RANGE: 500", "ROWS: 500"],
          ]),
        ],
        resultCols: ["id", "range_sum", "rows_sum"],
        resultRows: [
          ["1", "500 (Peer jump!)", "200"],
          ["2", "500", "500"],
        ],
        appImpact: {
          badge: "Duplicate Ledger Balance",
          severity: "warn",
          detail: "Account statement printed identical ₹500 running balance on two separate same-day transactions!",
          previewItems: ["Use ROWS BETWEEN for ledger statements"],
        },
      },
    ]
  ),

  makeLesson(
    "sql-37-lag-and-lead",
    5,
    "LAG & LEAD",
    "partition_bands",
    "metrics.app/mrr-growth",
    `WITH mrr AS (
  SELECT 'North' AS store, '2026-01' AS month, 1000 AS rev
  UNION ALL SELECT 'North', '2026-02', 1350
  UNION ALL SELECT 'North', '2026-03', 1250
  UNION ALL SELECT 'South', '2026-01', 800
  UNION ALL SELECT 'South', '2026-02', 950
)
SELECT store,
       month,
       rev,
       LAG(rev, 1, 0) OVER (PARTITION BY store ORDER BY month) AS prev_rev,
       rev - LAG(rev, 1, 0) OVER (PARTITION BY store ORDER BY month) AS growth
FROM mrr
ORDER BY store, month;`,
    [
      {
        tag: "CONCEPT",
        title: "1. Peek at the Previous or Next Row Without Self-Joins",
        explanation:
          "LAG(col, 1) grabs the previous row's value inside the same partition, and LEAD(col, 1) peeks forward one row—great for month-over-month deltas or session duration gaps.",
        sql: "SELECT store, month, rev,\n       LAG(rev, 1, 0) OVER (PARTITION BY store ORDER BY month) AS prev_rev\nFROM mrr;",
        runsAs: ["PARTITION BY store", "ORDER BY month", "LAG(rev, 1, 0)"],
        tables: [
          tbl("mrr", ["store", "month", "rev"], [
            ["North", "2026-01", "1000"],
            ["North", "2026-02", "1350"],
            ["North", "2026-03", "1250"],
            ["South", "2026-01", "800"],
            ["South", "2026-02", "950"],
          ], [1, 2, 4]),
        ],
        partitionBands: [
          band("North Store Band (LAG peeks inside North only)", "yellow", [
            ["2026-01 · 1000", "prev: 0 (default)", "growth: +1000"],
            ["2026-02 · 1350", "prev: 1000", "growth: +350"],
            ["2026-03 · 1250", "prev: 1350", "growth: -100"],
          ]),
          band("South Store Band (Resets cleanly!)", "cyan", [
            ["2026-01 · 800", "prev: 0 (default)", "growth: +800"],
            ["2026-02 · 950", "prev: 800", "growth: +150"],
          ]),
        ],
        resultCols: ["store", "month", "rev", "prev_rev", "growth"],
        resultRows: [
          ["North", "2026-01", "1000", "0", "1000"],
          ["North", "2026-02", "1350", "1000", "350"],
          ["North", "2026-03", "1250", "1350", "-100"],
          ["South", "2026-01", "800", "0", "800"],
          ["South", "2026-02", "950", "800", "150"],
        ],
        appImpact: {
          badge: "MoM Delta Ready",
          severity: "ok",
          detail: "Dashboard badges green '+₹350' for North Feb and red '-₹100' for North Mar.",
          previewItems: ["North Feb: +350", "North Mar: -100", "South Feb: +150"],
        },
      },
      {
        tag: "PATTERN",
        title: "2. Use LEAD() to Compute Next-Step Duration or Funnel Dropoff",
        explanation:
          "LEAD(month) peeks ahead one row so each row knows both when it started and when the next milestone arrived.",
        sql: "SELECT store, month, rev,\n       LEAD(rev) OVER (PARTITION BY store ORDER BY month) AS next_rev\nFROM mrr;",
        runsAs: ["PARTITION BY store", "ORDER BY month", "LEAD(rev, 1)"],
        tables: [tbl("mrr", ["store", "month", "rev"], [["North", "2026-01", "1000"], ["North", "2026-02", "1350"]], [0])],
        partitionBands: [
          band("North Store Forward Peek", "mint", [
            ["2026-01 · 1000", "next_rev: 1350"],
            ["2026-02 · 1350", "next_rev: 1250"],
            ["2026-03 · 1250", "next_rev: NULL (end)"],
          ]),
        ],
        resultCols: ["month", "rev", "next_rev"],
        resultRows: [
          ["2026-01", "1000", "1350"],
          ["2026-02", "1350", "1250"],
          ["2026-03", "1250", "NULL"],
        ],
        appImpact: {
          badge: "Forward Window",
          severity: "ok",
          detail: "Session duration = LEAD(event_time) - event_time in one clean scan.",
          previewItems: ["Last row has next_rev = NULL"],
        },
      },
      {
        tag: "WATCH OUT",
        title: "3. Watch Out: Missing PARTITION BY Leaks Cross-Store Rows",
        explanation:
          "Omitting PARTITION BY store compares South's January (₹800) against North's March (₹1,250)—inventing a fake '-₹450 drop' across completely different stores!",
        sql: "SELECT store, month, rev - LAG(rev) OVER (ORDER BY store, month) AS fake_delta FROM mrr;",
        runsAs: ["NO PARTITION BY", "SOUTH JAN COMPARED TO NORTH MAR!"],
        tables: [tbl("mrr", ["store", "month", "rev"], [["North", "2026-03", "1250"], ["South", "2026-01", "800"]], [1])],
        partitionBands: [
          band("Broken Unpartitioned Stream", "lavender", [
            ["North 2026-03 · 1250", "prev: 1350"],
            ["South 2026-01 · 800", "prev: 1250 (North!) -> fake -450!"],
          ]),
        ],
        resultCols: ["store", "month", "fake_delta"],
        resultRows: [["South", "2026-01", "-450 (Cross-store leak!)"]],
        appImpact: {
          badge: "Cross-Tenant Bug",
          severity: "error",
          detail: "Store B saw Store A's revenue inside its own 'Previous Month' comparison!",
          previewItems: ["Always PARTITION BY store/user before LAG/LEAD"],
        },
      },
    ]
  ),
];

const MODULE_6_LESSONS: SqlVisualLesson[] = [
  makeLesson(
    "sql-38-insert-update-delete",
    6,
    "INSERT, UPDATE, DELETE",
    "schema_tx",
    "admin.shop/inventory-mutator",
    `DROP TABLE IF EXISTS products;
CREATE TEMP TABLE products (id INTEGER PRIMARY KEY, name TEXT, price INTEGER, stock INTEGER);
INSERT INTO products VALUES (1, 'Mouse', 899, 10), (2, 'Cable', 299, 0), (3, 'Stand', 699, 5);
INSERT INTO products VALUES (4, 'Desk Pad', 399, 12);
UPDATE products SET price = 649 WHERE id = 3;
DELETE FROM products WHERE id = 2;
SELECT * FROM products ORDER BY id;`,
    [
      {
        tag: "CONCEPT",
        title: "1. Three Statements Mutate Stored Table Rows",
        explanation:
          "SELECT only reads data; INSERT adds new rows, UPDATE changes columns on matching rows, and DELETE removes matching rows from disk.",
        sql: "-- Starting table state before writes:\nSELECT id, name, price, stock FROM products ORDER BY id;",
        runsAs: ["READ INITIAL SNAPSHOT"],
        tables: [
          tbl("products (before)", ["id", "name", "price", "stock"], [
            ["1", "Mouse", "899", "10"],
            ["2", "Cable", "299", "0"],
            ["3", "Stand", "699", "5"],
          ]),
        ],
        txEvents: [
          tx("Admin UI", "Load inventory table (3 rows)", "ok"),
          tx("DB Engine", "Snapshot ready for INSERT / UPDATE / DELETE", "ok"),
        ],
        resultCols: ["id", "name", "price", "stock"],
        resultRows: [
          ["1", "Mouse", "899", "10"],
          ["2", "Cable", "299", "0"],
          ["3", "Stand", "699", "5"],
        ],
        appImpact: {
          badge: "Initial State",
          severity: "ok",
          detail: "Cable (#2) has 0 stock and Stand (#3) is priced at ₹699.",
          previewItems: ["3 rows in products"],
        },
      },
      {
        tag: "QUERY",
        title: "2. Run Targeted INSERT, UPDATE, and DELETE With WHERE",
        explanation:
          "Add Desk Pad (#4), drop Stand (#3) price to ₹649 using WHERE id = 3, and remove discontinued Cable (#2) with WHERE id = 2.",
        callout: "In Postgres/SQLite 3.35+, append RETURNING * to inspect modified rows without a second SELECT!",
        sql: "INSERT INTO products VALUES (4, 'Desk Pad', 399, 12);\nUPDATE products SET price = 649 WHERE id = 3;\nDELETE FROM products WHERE id = 2;",
        runsAs: ["INSERT #4", "UPDATE #3 WHERE id = 3", "DELETE #2 WHERE id = 2"],
        tables: [
          tbl(
            "products (after)",
            ["id", "name", "price", "stock"],
            [
              ["1", "Mouse", "899", "10"],
              ["3", "Stand", "649", "5"],
              ["4", "Desk Pad", "399", "12"],
            ],
            [1, 2]
          ),
        ],
        txEvents: [
          tx("Admin UI", "INSERT (4, 'Desk Pad', 399, 12)", "ok"),
          tx("Admin UI", "UPDATE SET price = 649 WHERE id = 3", "ok"),
          tx("Admin UI", "DELETE FROM products WHERE id = 2", "ok"),
        ],
        resultCols: ["id", "name", "price", "stock"],
        resultRows: [
          ["1", "Mouse", "899", "10"],
          ["3", "Stand", "649", "5"],
          ["4", "Desk Pad", "399", "12"],
        ],
        appImpact: {
          badge: "3 Writes Committed",
          severity: "ok",
          detail: "Catalog reflects the new Desk Pad, discounted Stand, and removed Cable.",
          previewItems: ["Added: Desk Pad", "Discounted: Stand -> ₹649", "Removed: Cable"],
        },
      },
      {
        tag: "WATCH OUT",
        title: "3. Watch Out: Omitting WHERE Overwrites or Wipes the Entire Table!",
        explanation:
          "Running UPDATE products SET price = 0 (forgot WHERE!) or DELETE FROM products destroys EVERY single row silently in milliseconds.",
        sql: "UPDATE products SET price = 0; -- Missing WHERE id = 3!",
        runsAs: ["NO WHERE CLAUSE", "MUTATES ALL ROWS"],
        tables: [
          tbl(
            "products (wiped prices!)",
            ["id", "name", "price", "stock"],
            [
              ["1", "Mouse", "0", "10"],
              ["3", "Stand", "0", "5"],
              ["4", "Desk Pad", "0", "12"],
            ],
            [0, 1, 2]
          ),
        ],
        txEvents: [
          tx("Operator", "Forgot WHERE clause on UPDATE", "error"),
          tx("DB Engine", "Updated ALL 3 rows to price = 0!", "error"),
        ],
        resultCols: ["status"],
        resultRows: [["UPDATE 3 (All prices ₹0!)"]],
        appImpact: {
          badge: "Production Outage",
          severity: "error",
          detail: "Entire store listed every keyboard and monitor for ₹0!",
          previewItems: ["Always test WHERE with SELECT first or wrap in BEGIN"],
        },
      },
    ]
  ),

  makeLesson(
    "sql-39-keys-and-constraints",
    6,
    "Keys & constraints",
    "schema_tx",
    "signup.app/db-guards",
    `DROP TABLE IF EXISTS users;
CREATE TEMP TABLE users (
  id INTEGER PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  age INTEGER NOT NULL CHECK (age >= 13),
  role TEXT NOT NULL DEFAULT 'student'
);
INSERT INTO users (id, email, age) VALUES (1, 'asha@campus.edu', 20), (2, 'dev@campus.edu', 22);
SELECT * FROM users ORDER BY id;`,
    [
      {
        tag: "CONCEPT",
        title: "1. Constraints Make the Database Enforce Rules Automatically",
        explanation:
          "Frontend and API validations can be bypassed by scripts or concurrent requests. Table constraints (PRIMARY KEY, UNIQUE, NOT NULL, CHECK, DEFAULT) reject invalid writes inside the engine itself.",
        sql: "CREATE TABLE users (\n  id INTEGER PRIMARY KEY,\n  email TEXT NOT NULL UNIQUE,\n  age INTEGER NOT NULL CHECK (age >= 13),\n  role TEXT NOT NULL DEFAULT 'student'\n);",
        runsAs: ["DDL: DEFINE CONSTRAINTS", "PK + UNIQUE + NOT NULL + CHECK"],
        tables: [
          tbl("users_schema", ["column", "constraint", "meaning"], [
            ["id", "PRIMARY KEY", "Unique + not null row ID"],
            ["email", "NOT NULL UNIQUE", "No blank or duplicate emails"],
            ["age", "CHECK (age >= 13)", "Blocks underage values"],
            ["role", "DEFAULT 'student'", "Auto-fills when omitted"],
          ], [0, 1, 2, 3]),
        ],
        txEvents: [
          tx("Migration", "Create users with 4 column rules", "ok"),
          tx("DB Engine", "Built unique B-tree index on email", "ok"),
        ],
        resultCols: ["rule", "enforced_by"],
        resultRows: [
          ["Unique email", "Database index"],
          ["age >= 13", "CHECK constraint"],
        ],
        appImpact: {
          badge: "Database Guardrails",
          severity: "ok",
          detail: "Even direct SQL imports cannot sneak corrupt accounts past these rules.",
          previewItems: ["PK: id", "UNIQUE: email", "CHECK: age >= 13"],
        },
      },
      {
        tag: "QUERY",
        title: "2. Valid Inserts Succeed and Defaults Fill Missing Optional Fields",
        explanation:
          "Inserting (1, 'asha@campus.edu', 20) passes all checks and automatically sets role = 'student' via DEFAULT.",
        sql: "INSERT INTO users (id, email, age)\nVALUES (1, 'asha@campus.edu', 20),\n       (2, 'dev@campus.edu', 22);",
        runsAs: ["CHECK NOT NULL", "CHECK UNIQUE(email)", "CHECK age >= 13", "APPLY DEFAULT"],
        tables: [
          tbl("users", ["id", "email", "age", "role"], [
            ["1", "asha@campus.edu", "20", "student"],
            ["2", "dev@campus.edu", "22", "student"],
          ], [0, 1]),
        ],
        txEvents: [
          tx("Signup API", "INSERT asha@campus.edu (age 20)", "ok"),
          tx("DB Engine", "Committed + defaulted role='student'", "ok"),
        ],
        resultCols: ["id", "email", "age", "role"],
        resultRows: [
          ["1", "asha@campus.edu", "20", "student"],
          ["2", "dev@campus.edu", "22", "student"],
        ],
        appImpact: {
          badge: "2 Clean Accounts",
          severity: "ok",
          detail: "Both student records stored cleanly with zero duplicate emails.",
          previewItems: ["1 · asha@campus.edu · student", "2 · dev@campus.edu · student"],
        },
      },
      {
        tag: "WATCH OUT",
        title: "3. Watch Out: Duplicate Email or Bad Age Fails Atomically",
        explanation:
          "If a buggy script tries to register 'asha@campus.edu' again or pass age = 9, the database rejects the write with a constraint error instead of silently corrupting the table.",
        sql: "INSERT INTO users (id, email, age) VALUES (3, 'asha@campus.edu', 9);",
        runsAs: ["EVAL CONSTRAINTS", "UNIQUE / CHECK VIOLATION -> ABORT"],
        tables: [
          tbl("users (unchanged)", ["id", "email", "age", "role"], [
            ["1", "asha@campus.edu", "20", "student"],
            ["2", "dev@campus.edu", "22", "student"],
          ]),
        ],
        txEvents: [
          tx("Buggy Script", "INSERT duplicate email & age = 9", "error"),
          tx("DB Engine", "REJECTED: UNIQUE & CHECK failed", "error"),
        ],
        resultCols: ["error"],
        resultRows: [],
        errorMsg: "ERROR: UNIQUE constraint failed: users.email / CHECK constraint failed: age >= 13",
        appImpact: {
          badge: "Write Blocked Safely",
          severity: "error",
          detail: "API catches constraint violation and returns HTTP 409/400 instead of storing duplicate emails.",
          previewItems: ["Table remained clean (2 rows)"],
        },
      },
    ]
  ),

  makeLesson(
    "sql-40-foreign-keys-and-cascades",
    6,
    "Foreign keys & cascades",
    "schema_tx",
    "admin.shop/delete-policy",
    `PRAGMA foreign_keys = ON;
DROP TABLE IF EXISTS cart_items;
DROP TABLE IF EXISTS customers;
CREATE TEMP TABLE customers (id INTEGER PRIMARY KEY, name TEXT);
CREATE TEMP TABLE cart_items (
  id INTEGER PRIMARY KEY,
  customer_id INTEGER REFERENCES customers(id) ON DELETE CASCADE,
  sku TEXT
);
INSERT INTO customers VALUES (1, 'Asha'), (2, 'Bilal');
INSERT INTO cart_items VALUES (10, 1, 'KEY-1'), (11, 1, 'PAD-2'), (12, 2, 'HUB-3');
DELETE FROM customers WHERE id = 1;
SELECT * FROM cart_items ORDER BY id;`,
    [
      {
        tag: "CONCEPT",
        title: "1. Foreign Keys Prevent Orphan Child Records",
        explanation:
          "Declaring customer_id REFERENCES customers(id) guarantees you can never create a cart item or order for a customer ID that doesn't exist.",
        sql: "CREATE TABLE cart_items (\n  id INTEGER PRIMARY KEY,\n  customer_id INTEGER REFERENCES customers(id) ON DELETE CASCADE,\n  sku TEXT\n);",
        runsAs: ["FK CHECK ON INSERT/DELETE", "CHOOSE RESTRICT vs CASCADE vs SET NULL"],
        tables: [
          tbl("customers", ["id", "name"], [["1", "Asha"], ["2", "Bilal"]], [0], "yellow"),
          tbl("cart_items", ["id", "customer_id", "sku"], [
            ["10", "1", "KEY-1"],
            ["11", "1", "PAD-2"],
            ["12", "2", "HUB-3"],
          ], [0, 1], "cyan"),
        ],
        txEvents: [
          tx("Schema", "cart_items.customer_id -> customers.id (ON DELETE CASCADE)", "ok"),
          tx("Schema", "orders.customer_id -> customers.id (ON DELETE RESTRICT)", "lock"),
        ],
        resultCols: ["policy", "behavior_on_parent_delete"],
        resultRows: [
          ["RESTRICT / NO ACTION", "Blocks delete if children exist (Safe default!)"],
          ["ON DELETE CASCADE", "Automatically deletes all child rows"],
          ["ON DELETE SET NULL", "Keeps child row, sets FK to NULL"],
        ],
        appImpact: {
          badge: "Policy Split",
          severity: "ok",
          detail: "Draft carts can cascade-delete with the user, while paid invoices stay protected by RESTRICT.",
          previewItems: ["Drafts -> CASCADE", "Invoices -> RESTRICT"],
        },
      },
      {
        tag: "QUERY",
        title: "2. Deleting Customer #1 Cascades Cleanly to Her Draft Cart",
        explanation:
          "When Asha (#1) deletes her account, ON DELETE CASCADE automatically wipes cart items #10 and #11 while Bilal's item #12 remains untouched.",
        sql: "PRAGMA foreign_keys = ON;\nDELETE FROM customers WHERE id = 1;",
        runsAs: ["DELETE customers WHERE id = 1", "CASCADE DELETE cart_items (10, 11)"],
        tables: [
          tbl("customers (after)", ["id", "name"], [["2", "Bilal"]], [0], "yellow"),
          tbl("cart_items (after)", ["id", "customer_id", "sku"], [["12", "2", "HUB-3"]], [0], "cyan"),
        ],
        txEvents: [
          tx("Account API", "DELETE FROM customers WHERE id = 1", "ok"),
          tx("FK Trigger", "Cascaded delete to 2 rows in cart_items", "ok"),
        ],
        resultCols: ["id", "customer_id", "sku"],
        resultRows: [["12", "2", "HUB-3"]],
        appImpact: {
          badge: "Zero Orphan Rows",
          severity: "ok",
          detail: "No leftover draft items point to deleted customer #1.",
          previewItems: ["Remaining cart_items: #12 (Bilal)"],
        },
      },
      {
        tag: "WATCH OUT",
        title: "3. Watch Out: Never Put ON DELETE CASCADE on Financial Records",
        explanation:
          "Putting ON DELETE CASCADE on orders or payments means deleting one test user wipes audited tax/invoice history—and can lock huge tables while cascading across millions of rows!",
        sql: "DELETE FROM customers WHERE id = 2; -- Blocked by RESTRICT on orders!",
        runsAs: ["CHECK orders FK", "RESTRICT BLOCKS DELETE"],
        tables: [
          tbl("orders (RESTRICT)", ["id", "customer_id", "total"], [["502", "2", "₹1299"]], [0]),
        ],
        txEvents: [
          tx("Admin", "Attempt DELETE customer #2 with paid order #502", "error"),
          tx("FK Guard", "RESTRICT blocked delete to preserve invoice history", "lock"),
        ],
        resultCols: ["error"],
        resultRows: [],
        errorMsg: "ERROR: FOREIGN KEY constraint failed (orders references customers.id)",
        appImpact: {
          badge: "Audit History Saved",
          severity: "warn",
          detail: "Use soft-delete (deleted_at) or anonymize personal fields instead of deleting billed users.",
          previewItems: ["Prefer soft-delete + ON DELETE RESTRICT"],
        },
      },
    ]
  ),

  makeLesson(
    "sql-41-upserts",
    6,
    "Upserts",
    "schema_tx",
    "analytics.shop/daily-hits",
    `DROP TABLE IF EXISTS page_views;
CREATE TEMP TABLE page_views (day TEXT PRIMARY KEY, hits INTEGER NOT NULL);
INSERT INTO page_views VALUES ('2026-03-01', 42);
INSERT INTO page_views (day, hits)
VALUES ('2026-03-01', 1), ('2026-03-02', 5)
ON CONFLICT(day) DO UPDATE
SET hits = page_views.hits + excluded.hits;
SELECT * FROM page_views ORDER BY day;`,
    [
      {
        tag: "CONCEPT",
        title: "1. Why Select-Then-Insert Fails Under Concurrent Traffic",
        explanation:
          "Writing 'if row exists UPDATE, else INSERT' in app code causes a classic race condition: two requests both see zero rows for '2026-03-02' and the second INSERT crashes with a duplicate key error!",
        sql: "-- Race condition in app code:\n-- Request A: SELECT -> none!   Request B: SELECT -> none!\n-- Request A: INSERT -> OK       Request B: INSERT -> CRASH!",
        runsAs: ["REQ A: READ NONE", "REQ B: READ NONE", "REQ B: PK COLLISION!"],
        tables: [
          tbl("page_views (before)", ["day", "hits"], [["2026-03-01", "42"]]),
        ],
        txEvents: [
          tx("Worker A", "SELECT '2026-03-02' -> not found", "ok"),
          tx("Worker B", "SELECT '2026-03-02' -> not found", "wait"),
          tx("Worker A", "INSERT ('2026-03-02', 1) -> OK", "ok"),
          tx("Worker B", "INSERT ('2026-03-02', 1) -> UNIQUE FAIL!", "error"),
        ],
        resultCols: ["error"],
        resultRows: [],
        errorMsg: "ERROR: duplicate key value violates unique constraint 'page_views_pkey'",
        appImpact: {
          badge: "Race Condition Crash",
          severity: "error",
          detail: "Midnight rollover traffic crashes analytics ingestion when two workers insert at once.",
          previewItems: ["Fix: single atomic UPSERT statement"],
        },
      },
      {
        tag: "QUERY",
        title: "2. Atomic Upsert With ON CONFLICT(day) DO UPDATE",
        explanation:
          "One SQL statement inserts '2026-03-02' with 5 hits AND atomically increments '2026-03-01' from 42 to 43 using excluded.hits (the conflicting new value).",
        callout: "excluded.<col> always holds the incoming row value from VALUES (...) that collided!",
        sql: "INSERT INTO page_views (day, hits)\nVALUES ('2026-03-01', 1), ('2026-03-02', 5)\nON CONFLICT(day) DO UPDATE\nSET hits = page_views.hits + excluded.hits;",
        runsAs: ["TRY INSERT", "ON CONFLICT(day)", "ADD excluded.hits TO EXISTING"],
        tables: [
          tbl(
            "page_views (after)",
            ["day", "hits"],
            [
              ["2026-03-01", "43"],
              ["2026-03-02", "5"],
            ],
            [0, 1]
          ),
        ],
        txEvents: [
          tx("Worker A", "UPSERT '2026-03-01' -> 42 + 1 = 43", "ok"),
          tx("Worker B", "UPSERT '2026-03-02' -> inserted 5", "ok"),
        ],
        resultCols: ["day", "hits"],
        resultRows: [
          ["2026-03-01", "43"],
          ["2026-03-02", "5"],
        ],
        appImpact: {
          badge: "Atomic & Race-Free",
          severity: "ok",
          detail: "Zero lost clicks and zero midnight duplicate-key errors.",
          previewItems: ["2026-03-01: 43 hits", "2026-03-02: 5 hits"],
        },
      },
      {
        tag: "WATCH OUT",
        title: "3. Watch Out: Missing Unique Index & Destructive REPLACE",
        explanation:
          "ON CONFLICT(col) fails unless col has a PRIMARY KEY or UNIQUE index—and avoid MySQL REPLACE INTO / SQLite INSERT OR REPLACE because it DELETES the old row first (triggering cascades and wiping columns)!",
        sql: "-- Never use INSERT OR REPLACE on parent tables with foreign keys!",
        runsAs: ["CHECK UNIQUE INDEX", "PREFER DO UPDATE OVER REPLACE"],
        tables: [tbl("page_views", ["day (PK)", "hits"], [["2026-03-01", "43"], ["2026-03-02", "5"]])],
        txEvents: [
          tx("Warning", "REPLACE deletes row + re-inserts -> triggers CASCADE!", "error"),
          tx("Safe Path", "ON CONFLICT DO UPDATE mutates in place", "ok"),
        ],
        resultCols: ["command", "safe_with_fk"],
        resultRows: [
          ["ON CONFLICT DO UPDATE", "Yes (updates row in place)"],
          ["INSERT OR REPLACE", "No (deletes + triggers cascades!)"],
        ],
        appImpact: {
          badge: "Safe In-Place Update",
          severity: "warn",
          detail: "Using ON CONFLICT DO UPDATE preserves existing IDs and foreign-key children.",
          previewItems: ["Always index the ON CONFLICT target column"],
        },
      },
    ]
  ),

  makeLesson(
    "sql-42-transactions",
    6,
    "Transactions",
    "schema_tx",
    "wallet.app/transfer",
    `DROP TABLE IF EXISTS wallets;
CREATE TEMP TABLE wallets (id INTEGER PRIMARY KEY, owner TEXT, balance INTEGER CHECK (balance >= 0));
INSERT INTO wallets VALUES (1, 'Asha', 1000), (2, 'Bilal', 1000);
BEGIN TRANSACTION;
UPDATE wallets SET balance = balance - 400 WHERE id = 1;
UPDATE wallets SET balance = balance + 400 WHERE id = 2;
COMMIT;
SELECT * FROM wallets ORDER BY id;`,
    [
      {
        tag: "CONCEPT",
        title: "1. Multi-Step Writes Need All-or-Nothing Atomicity",
        explanation:
          "Transferring ₹400 from Asha to Bilal requires TWO updates. If power fails or an error hits between debit and credit without a transaction, ₹400 vanishes into thin air!",
        sql: "-- Initial balances (Total = ₹2,000):\nSELECT id, owner, balance FROM wallets;",
        runsAs: ["INITIAL STATE", "TOTAL = 2000"],
        tables: [
          tbl("wallets (before)", ["id", "owner", "balance"], [
            ["1", "Asha", "1000"],
            ["2", "Bilal", "1000"],
          ]),
        ],
        txEvents: [
          tx("Wallet Service", "Start transfer ₹400: Asha -> Bilal", "ok"),
          tx("Invariant", "SUM(balance) must ALWAYS equal ₹2,000", "lock"),
        ],
        resultCols: ["id", "owner", "balance"],
        resultRows: [
          ["1", "Asha", "1000"],
          ["2", "Bilal", "1000"],
        ],
        appImpact: {
          badge: "Total Pool: ₹2,000",
          severity: "ok",
          detail: "Both wallets start with ₹1,000 each.",
          previewItems: ["Asha: ₹1,000", "Bilal: ₹1,000"],
        },
      },
      {
        tag: "QUERY",
        title: "2. Wrap Debit + Credit Inside BEGIN ... COMMIT",
        explanation:
          "BEGIN opens an isolated transaction; COMMIT writes both balance changes durably at once so no reader ever sees ₹1,600 total.",
        sql: "BEGIN TRANSACTION;\nUPDATE wallets SET balance = balance - 400 WHERE id = 1;\nUPDATE wallets SET balance = balance + 400 WHERE id = 2;\nCOMMIT;",
        runsAs: ["BEGIN", "DEBIT ASHA -400", "CREDIT BILAL +400", "COMMIT ATOMICALLY"],
        tables: [
          tbl(
            "wallets (committed)",
            ["id", "owner", "balance"],
            [
              ["1", "Asha", "600"],
              ["2", "Bilal", "1400"],
            ],
            [0, 1]
          ),
        ],
        txEvents: [
          tx("Tx #88", "BEGIN TRANSACTION", "ok"),
          tx("Tx #88", "UPDATE Asha -> 600 (uncommitted to others)", "lock"),
          tx("Tx #88", "UPDATE Bilal -> 1400", "lock"),
          tx("Tx #88", "COMMIT -> Both visible together!", "ok"),
        ],
        resultCols: ["id", "owner", "balance"],
        resultRows: [
          ["1", "Asha", "600"],
          ["2", "Bilal", "1400"],
        ],
        appImpact: {
          badge: "Committed · Total ₹2,000",
          severity: "ok",
          detail: "Transfer complete: Asha ₹600 + Bilal ₹1,400 = exact ₹2,000.",
          previewItems: ["Asha: ₹600 (-400)", "Bilal: ₹1,400 (+400)"],
        },
      },
      {
        tag: "WATCH OUT",
        title: "3. Watch Out: ROLLBACK Undoes Partial Changes — Never Call External APIs Mid-Tx!",
        explanation:
          "If step 2 fails (or CHECK balance >= 0 rejects an overdraft), ROLLBACK restores Asha's ₹1,000. Never send an email or charge a payment gateway inside an open transaction because you cannot 'unsend' an email on ROLLBACK!",
        sql: "BEGIN;\nUPDATE wallets SET balance = balance - 2000 WHERE id = 1; -- CHECK fails!\nROLLBACK;",
        runsAs: ["CHECK (balance >= 0) FAILS", "ROLLBACK ALL CHANGES"],
        tables: [
          tbl("wallets (rolled back)", ["id", "owner", "balance"], [
            ["1", "Asha", "1000"],
            ["2", "Bilal", "1000"],
          ], [0]),
        ],
        txEvents: [
          tx("Tx #89", "Attempt debit ₹2,000 from Asha (balance 1,000)", "error"),
          tx("DB Engine", "CHECK (balance >= 0) failed -> ROLLBACK!", "ok"),
          tx("Rule", "Send receipt emails ONLY AFTER COMMIT succeeds!", "lock"),
        ],
        resultCols: ["id", "owner", "balance"],
        resultRows: [
          ["1", "Asha", "1000"],
          ["2", "Bilal", "1000"],
        ],
        appImpact: {
          badge: "Safe Rollback",
          severity: "warn",
          detail: "Database rolled back cleanly; Asha's ₹1,000 stayed intact.",
          previewItems: ["Trigger webhooks/emails AFTER COMMIT"],
        },
      },
    ]
  ),
];

export const SQL_MODULES_4_TO_6: VisualModule<SqlVisualLesson>[] = [
  {
    moduleNumber: 4,
    title: "04. Subqueries, CTEs & Sets",
    lessons: MODULE_4_LESSONS,
  },
  {
    moduleNumber: 5,
    title: "05. Window Functions",
    lessons: MODULE_5_LESSONS,
  },
  {
    moduleNumber: 6,
    title: "06. Changing Data",
    lessons: MODULE_6_LESSONS,
  },
];
