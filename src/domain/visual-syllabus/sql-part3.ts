import type {
  SqlBTreeView,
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

function btree(
  indexName: string,
  root: string,
  internals: Array<{ label: string; active?: boolean }>,
  leaves: Array<{ label: string; active?: boolean }>,
  nodesRead: number,
  scaleNodesAt1M: number
): SqlBTreeView {
  return { indexName, root, internals, leaves, nodesRead, scaleNodesAt1M };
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

const MODULE_7_LESSONS: SqlVisualLesson[] = [
  makeLesson(
    "sql-43-how-an-index-works",
    7,
    "How an index works",
    "btree_index",
    "search.shop/user-lookup",
    `DROP TABLE IF EXISTS users;
CREATE TEMP TABLE users (id INTEGER PRIMARY KEY, email TEXT, city TEXT);
INSERT INTO users VALUES
  (1, 'asha@campus.edu', 'Pune'),
  (2, 'bilal@campus.edu', 'Delhi'),
  (3, 'meera@campus.edu', 'Kochi'),
  (4, 'zoya@campus.edu', 'Jaipur');
CREATE INDEX idx_users_email ON users(email);
EXPLAIN QUERY PLAN
SELECT id, city FROM users WHERE email = 'zoya@campus.edu';`,
    [
      {
        tag: "CONCEPT",
        title: "1. Without an Index, the DB Must Read Every Page (Full Table Scan)",
        explanation:
          "Heap tables store rows in insertion order, not sorted by email. Finding zoya@campus.edu forces the engine to scan every single page until it reaches the bottom.",
        sql: "SELECT id, city FROM users WHERE email = 'zoya@campus.edu'; -- No index!",
        runsAs: ["SEQ SCAN users", "READ ALL PAGES", "CHECK EVERY ROW"],
        tables: [
          tbl("users (heap pages)", ["id", "email", "city"], [
            ["1", "asha@campus.edu", "Pune"],
            ["2", "bilal@campus.edu", "Delhi"],
            ["3", "meera@campus.edu", "Kochi"],
            ["4", "zoya@campus.edu", "Jaipur"],
          ], [0, 1, 2, 3]),
        ],
        btree: btree(
          "NO INDEX (Sequential Scan)",
          "Full Heap Scan",
          [
            { label: "Page 1: id 1..250", active: true },
            { label: "Page 2: id 251..500", active: true },
            { label: "Page N: id ..1M", active: true },
          ],
          [
            { label: "Check row 1", active: true },
            { label: "Check row 2", active: true },
            { label: "Row 4 (hit!)", active: true },
          ],
          4,
          14000
        ),
        resultCols: ["id", "city"],
        resultRows: [["4", "Jaipur"]],
        appImpact: {
          badge: "Slow Scan · O(N)",
          severity: "warn",
          detail: "At 1M users, login email lookup reads ~14,000 heap pages (~450ms).",
          previewItems: ["Pages read at 1M rows: ~14,000"],
        },
      },
      {
        tag: "QUERY",
        title: "2. Adding an Index Builds a Sorted Lookup Shortcut",
        explanation:
          "CREATE INDEX idx_users_email ON users(email) keeps an alphabetized lookup tree storing (email -> row_id), jumping directly to Zoya in 3 hops!",
        sql: "CREATE INDEX idx_users_email ON users(email);\nSELECT id, city FROM users WHERE email = 'zoya@campus.edu';",
        runsAs: ["PROBE idx_users_email", "FOLLOW POINTER -> id=4", "FETCH HEAP ROW"],
        tables: [
          tbl("users (heap)", ["id", "email", "city"], [
            ["1", "asha@campus.edu", "Pune"],
            ["2", "bilal@campus.edu", "Delhi"],
            ["3", "meera@campus.edu", "Kochi"],
            ["4", "zoya@campus.edu", "Jaipur"],
          ], [3]),
        ],
        btree: btree(
          "idx_users_email",
          "email >= 'meera' ?",
          [
            { label: "a..l (left)", active: false },
            { label: "m..z (right)", active: true },
          ],
          [
            { label: "meera -> id:3", active: false },
            { label: "zoya -> id:4 ✓", active: true },
          ],
          3,
          4
        ),
        resultCols: ["id", "city"],
        resultRows: [["4", "Jaipur"]],
        appImpact: {
          badge: "Index Seek · 1ms",
          severity: "ok",
          detail: "Even at 1,000,000 users, lookup drops from 14,000 pages to just 4 tree nodes!",
          previewItems: ["Nodes read at 1M rows: 4"],
        },
      },
      {
        tag: "WATCH OUT",
        title: "3. Watch Out: Wrapping the Indexed Column in a Function Defeats the Index",
        explanation:
          "WHERE LOWER(email) = 'zoya@campus.edu' transforms every stored email first, so the sorted B-tree on raw email cannot be searched—unless you index LOWER(email) itself!",
        sql: "SELECT id FROM users WHERE LOWER(email) = 'zoya@campus.edu';",
        runsAs: ["FUNCTION ON COLUMN", "CANNOT USE idx_users_email", "FALLS BACK TO SCAN"],
        tables: [
          tbl("users", ["id", "email"], [["1", "asha@..."], ["4", "zoya@..."]], [0, 1]),
        ],
        btree: btree(
          "idx_users_email (Bypassed!)",
          "LOWER() unsorted!",
          [
            { label: "Scan row 1", active: true },
            { label: "Scan row 4", active: true },
          ],
          [
            { label: "LOWER(row 1)", active: true },
            { label: "LOWER(row 4)", active: true },
          ],
          4,
          14000
        ),
        resultCols: ["plan"],
        resultRows: [["SCAN users (Index skipped!)"]],
        appImpact: {
          badge: "Index Bypassed",
          severity: "warn",
          detail: "Case-insensitive login query triggered full scan until we created an expression index on LOWER(email).",
          previewItems: ["Fix: CREATE INDEX idx_lower_email ON users(LOWER(email))"],
        },
      },
    ]
  ),

  makeLesson(
    "sql-44-b-trees",
    7,
    "B-trees",
    "btree_index",
    "db.internals/btree-traversal",
    `DROP TABLE IF EXISTS orders;
CREATE TEMP TABLE orders (id INTEGER PRIMARY KEY, total INTEGER, created_at TEXT);
INSERT INTO orders VALUES
  (401, 500, '2026-03-01'),
  (405, 800, '2026-03-02'),
  (408, 1200, '2026-03-03'),
  (455, 300, '2026-03-04');
CREATE INDEX idx_orders_created ON orders(created_at);
EXPLAIN QUERY PLAN
SELECT id, total FROM orders
WHERE created_at >= '2026-03-02' AND created_at <= '2026-03-03';`,
    [
      {
        tag: "CONCEPT",
        title: "1. Wide, Balanced Pages Keep Depth at 3–4 Levels Even at Millions of Rows",
        explanation:
          "Unlike binary trees (2 children per node, ~20 hops for 1M rows), a database B+tree packs hundreds of sorted separator keys into each 8KB page—so 1M rows stay only 3–4 hops deep!",
        sql: "-- High fan-out: Root -> Internal -> Leaf (linked list along bottom)",
        runsAs: ["READ ROOT PAGE", "PICK BRANCH", "LAND ON SORTED LEAF"],
        tables: [
          tbl("orders", ["id", "total", "created_at"], [
            ["401", "500", "2026-03-01"],
            ["405", "800", "2026-03-02"],
            ["408", "1200", "2026-03-03"],
            ["455", "300", "2026-03-04"],
          ], [2]),
        ],
        btree: btree(
          "idx_orders_pk (B+Tree)",
          "keys [405 | 700]",
          [
            { label: "< 405", active: false },
            { label: "405 .. 699", active: true },
            { label: ">= 700", active: false },
          ],
          [
            { label: "200 | 401", active: false },
            { label: "405 | 408 ✓ -> 455", active: true },
            { label: "702 | 710", active: false },
          ],
          3,
          4
        ),
        resultCols: ["depth", "max_capacity_per_node_300"],
        resultRows: [
          ["2 levels", "~90,000 rows"],
          ["3 levels", "~27,000,000 rows"],
        ],
        appImpact: {
          badge: "Logarithmic Depth",
          severity: "ok",
          detail: "Doubling table size rarely even adds 1 tree level.",
          previewItems: ["27M rows reachable in 3–4 page hops"],
        },
      },
      {
        tag: "QUERY",
        title: "2. Leaf Sibling Pointers Make Range Scans Glide Sideways",
        explanation:
          "B+tree leaf pages store links to the next leaf. For created_at BETWEEN '2026-03-02' AND '2026-03-03', the engine jumps to '2026-03-02' once and walks sideways until '2026-03-03'.",
        sql: "SELECT id, total FROM orders\nWHERE created_at >= '2026-03-02' AND created_at <= '2026-03-03';",
        runsAs: ["SEEK LOWER BOUND 03-02", "WALK LEAF POINTER -> 03-03", "STOP"],
        tables: [
          tbl("orders", ["id", "total", "created_at"], [
            ["401", "500", "2026-03-01"],
            ["405", "800", "2026-03-02"],
            ["408", "1200", "2026-03-03"],
            ["455", "300", "2026-03-04"],
          ], [1, 2]),
        ],
        btree: btree(
          "idx_orders_created",
          "split '2026-03-02'",
          [
            { label: "< Mar 02", active: false },
            { label: ">= Mar 02", active: true },
          ],
          [
            { label: "03-02 (#405) ✓ ->", active: true },
            { label: "03-03 (#408) ✓ ->", active: true },
            { label: "03-04 (#455) STOP", active: false },
          ],
          3,
          5
        ),
        resultCols: ["id", "total", "created_at"],
        resultRows: [
          ["405", "800", "2026-03-02"],
          ["408", "1200", "2026-03-03"],
        ],
        appImpact: {
          badge: "Fast Range Scan",
          severity: "ok",
          detail: "Date range filters and ORDER BY created_at reuse leaf order without extra sorting.",
          previewItems: ["Visited only 2 matching leaves"],
        },
      },
      {
        tag: "WATCH OUT",
        title: "3. Watch Out: Leading Wildcards (%term) Cannot Jump Into a B-Tree",
        explanation:
          "A B-tree sorts strings strictly from the FIRST character (prefix). 'book%' uses the B-tree; '%book' forces a full scan because the prefix is unknown!",
        sql: "SELECT * FROM products WHERE title LIKE '%book';",
        runsAs: ["LEADING WILDCARD '%'", "NO SORTED PREFIX -> FULL SCAN"],
        tables: [
          tbl("products", ["id", "title"], [["1", "Lab Notebook"], ["2", "TextBook"]], [0, 1]),
        ],
        btree: btree(
          "idx_products_title (Cannot Seek!)",
          "Unknown prefix '*'",
          [
            { label: "Branch A..M", active: true },
            { label: "Branch N..Z", active: true },
          ],
          [
            { label: "Lab Notebook ✓", active: true },
            { label: "TextBook ✓", active: true },
          ],
          6,
          12000
        ),
        resultCols: ["id", "title"],
        resultRows: [
          ["1", "Lab Notebook"],
          ["2", "TextBook"],
        ],
        appImpact: {
          badge: "Full Scan on Search Box",
          severity: "warn",
          detail: "Use prefix search ('book%') or a trigram/full-text index (GIN/FTS5) for substring search!",
          previewItems: ["Prefix LIKE 'Lab%' -> Index Seek", "Substring LIKE '%book' -> Full Scan"],
        },
      },
    ]
  ),

  makeLesson(
    "sql-45-composite-indexes",
    7,
    "Composite indexes",
    "btree_index",
    "orders.app/tenant-queries",
    `DROP TABLE IF EXISTS orders;
CREATE TEMP TABLE orders (id INTEGER PRIMARY KEY, tenant_id INTEGER, status TEXT, created_at TEXT, total INTEGER);
INSERT INTO orders VALUES
  (1, 12, 'paid', '2026-03-01', 900),
  (2, 12, 'pending', '2026-03-02', 400),
  (3, 12, 'paid', '2026-03-05', 1500),
  (4, 99, 'paid', '2026-03-03', 700);
CREATE INDEX idx_orders_tenant_status_dt ON orders(tenant_id, status, created_at);
EXPLAIN QUERY PLAN
SELECT id, total FROM orders
WHERE tenant_id = 12 AND status = 'paid'
ORDER BY created_at;`,
    [
      {
        tag: "CONCEPT",
        title: "1. Multi-Column Indexes Sort Like a Phonebook (Left-to-Right)",
        explanation:
          "An index on (tenant_id, status, created_at) sorts like names in a phonebook (LastName, FirstName): first all tenant 12 rows together, within tenant 12 grouped by status, and within status sorted by date.",
        sql: "CREATE INDEX idx_orders_tenant_status_dt\nON orders(tenant_id, status, created_at);",
        runsAs: ["SORT BY tenant_id", "THEN status", "THEN created_at"],
        tables: [
          tbl("orders", ["id", "tenant_id", "status", "created_at", "total"], [
            ["1", "12", "paid", "2026-03-01", "900"],
            ["3", "12", "paid", "2026-03-05", "1500"],
            ["2", "12", "pending", "2026-03-02", "400"],
            ["4", "99", "paid", "2026-03-03", "700"],
          ], [0, 1]),
        ],
        btree: btree(
          "idx_orders_tenant_status_dt",
          "(12, 'pending')",
          [
            { label: "(12, 'paid', *)", active: true },
            { label: "(12, 'pending', *)", active: false },
            { label: "(99, 'paid', *)", active: false },
          ],
          [
            { label: "(12,paid,03-01) #1", active: true },
            { label: "(12,paid,03-05) #3", active: true },
            { label: "(12,pend,03-02) #2", active: false },
          ],
          2,
          4
        ),
        resultCols: ["index_prefix", "usable?"],
        resultRows: [
          ["(tenant_id)", "Yes"],
          ["(tenant_id, status)", "Yes"],
          ["(tenant_id, status, created_at)", "Yes"],
          ["(status) alone", "No! Skips leftmost col"],
        ],
        appImpact: {
          badge: "Leftmost Prefix Rule",
          severity: "ok",
          detail: "One 3-column index accelerates queries on tenant_id OR (tenant_id, status) OR all three!",
          previewItems: ["Always put Equality (=) columns before Range (>, <) columns!"],
        },
      },
      {
        tag: "QUERY",
        title: "2. Equality Filters + Pre-Sorted ORDER BY With Zero Sort Cost",
        explanation:
          "Because tenant_id = 12 AND status = 'paid' pins the first two columns, created_at inside that slice is already sorted—eliminating a slow memory sort!",
        sql: "SELECT id, total FROM orders\nWHERE tenant_id = 12 AND status = 'paid'\nORDER BY created_at;",
        runsAs: ["SEEK (12, 'paid')", "READ ALREADY-SORTED created_at", "NO TEMP B-TREE SORT"],
        tables: [
          tbl("orders", ["id", "tenant_id", "status", "created_at", "total"], [
            ["1", "12", "paid", "2026-03-01", "900"],
            ["3", "12", "paid", "2026-03-05", "1500"],
          ], [0, 1]),
        ],
        btree: btree(
          "idx_orders_tenant_status_dt",
          "Seek (12, 'paid')",
          [{ label: "Slice: (12, 'paid', *)", active: true }],
          [
            { label: "03-01 -> #1 ✓", active: true },
            { label: "03-05 -> #3 ✓", active: true },
          ],
          2,
          4
        ),
        resultCols: ["id", "total"],
        resultRows: [
          ["1", "900"],
          ["3", "1500"],
        ],
        appImpact: {
          badge: "Zero-Sort Dashboard",
          severity: "ok",
          detail: "Multi-tenant order feed returns pre-sorted results in <2ms.",
          previewItems: ["#1 (Mar 1) · ₹900", "#3 (Mar 5) · ₹1,500"],
        },
      },
      {
        tag: "WATCH OUT",
        title: "3. Watch Out: Putting the Range Column First Breaks Filtering on Later Columns",
        explanation:
          "Querying ONLY WHERE status = 'paid' skips tenant_id, so 'paid' rows are scattered across every tenant leaf—forcing a full scan! And indexing (created_at, status) stops using status efficiently after a date range.",
        sql: "SELECT id FROM orders WHERE status = 'paid'; -- Skips tenant_id prefix!",
        runsAs: ["MISSING tenant_id", "SCATTERED ACROSS ALL TENANTS", "SCAN"],
        tables: [
          tbl("orders", ["id", "tenant_id", "status"], [
            ["1", "12", "paid"],
            ["4", "99", "paid"],
          ], [0, 1]),
        ],
        btree: btree(
          "idx_orders_tenant_status_dt (Prefix Missed!)",
          "Scan all tenants",
          [
            { label: "(12, 'paid', *)", active: true },
            { label: "(99, 'paid', *)", active: true },
          ],
          [
            { label: "Tenant 12 leaf", active: true },
            { label: "Tenant 99 leaf", active: true },
          ],
          5,
          9000
        ),
        resultCols: ["plan"],
        resultRows: [["SCAN orders (Leftmost column tenant_id omitted)"]],
        appImpact: {
          badge: "Index Miss",
          severity: "warn",
          detail: "Global admin filter by status alone needs its own index if queried frequently.",
          previewItems: ["Equality columns first, Range/Sort columns last"],
        },
      },
    ]
  ),

  makeLesson(
    "sql-46-the-cost-of-indexes",
    7,
    "The cost of indexes",
    "btree_index",
    "telemetry.app/write-amplification",
    `DROP TABLE IF EXISTS events;
CREATE TEMP TABLE events (id INTEGER PRIMARY KEY, user_id INTEGER, processed INTEGER, kind TEXT);
INSERT INTO events VALUES (1, 10, 1, 'view'), (2, 11, 0, 'pay'), (3, 12, 1, 'view');
CREATE INDEX idx_events_unprocessed ON events(user_id) WHERE processed = 0;
EXPLAIN QUERY PLAN
SELECT id, kind FROM events WHERE processed = 0 AND user_id = 11;`,
    [
      {
        tag: "CONCEPT",
        title: "1. Indexes Speed Up Reads, Yet Slow Down Every Write",
        explanation:
          "An index isn't free magic—it is a separate B-tree structure on disk and in RAM. Every INSERT, UPDATE, or DELETE must keep ALL indexes on that table updated too!",
        sql: "-- Over-indexed table with 7 indexes:\nINSERT INTO events VALUES (4, 15, 0, 'pay'); -- Updates 1 heap + 7 B-trees!",
        runsAs: ["WRITE HEAP PAGE", "UPDATE IDX 1", "UPDATE IDX 2..7", "EXTRA WAL + RAM"],
        tables: [
          tbl("events (7 indexes)", ["write_cost", "ram_footprint", "read_speed"], [
            ["8x write ops", "3.4 GB indexes", "Fast reads"],
          ], [0]),
        ],
        btree: btree(
          "7 Separate B-Trees Maintained Per Row Write",
          "Fan-out 7 B-trees",
          [
            { label: "idx_pk + idx_user", active: true },
            { label: "idx_kind + idx_ts", active: true },
            { label: "3 redundant trees", active: true },
          ],
          [
            { label: "Write heap page", active: true },
            { label: "Update 7 leaves", active: true },
          ],
          8,
          8
        ),
        resultCols: ["indexes_on_table", "bulk_insert_100k_ms"],
        resultRows: [
          ["1 (PK only)", "190 ms"],
          ["7 indexes", "1,450 ms (7.6x slower!)"],
        ],
        appImpact: {
          badge: "7.6× Write Penalty",
          severity: "warn",
          detail: "Event ingestion queue falls behind because workers update unused indexes on every click.",
          previewItems: ["Drop unused & duplicate indexes regularly"],
        },
      },
      {
        tag: "PATTERN",
        title: "2. Partial Indexes Index ONLY the Hot 1% Slice",
        explanation:
          "If 99% of background jobs have processed = 1, indexing the entire table wastes GBs of RAM. CREATE INDEX ... WHERE processed = 0 indexes ONLY pending rows!",
        callout: "Partial indexes shrink index size by 99% and avoid write overhead once rows are marked done.",
        sql: "CREATE INDEX idx_events_unprocessed\nON events(user_id) WHERE processed = 0;\nSELECT id, kind FROM events WHERE processed = 0 AND user_id = 11;",
        runsAs: ["PARTIAL B-TREE (processed = 0)", "TINY RAM FOOTPRINT", "FAST WORKER POLL"],
        tables: [
          tbl("events", ["id", "user_id", "processed", "kind"], [
            ["1", "10", "1", "view"],
            ["2", "11", "0", "pay"],
            ["3", "12", "1", "view"],
          ], [1]),
        ],
        btree: btree(
          "idx_events_unprocessed (WHERE processed = 0)",
          "Hot 1% slice only",
          [
            { label: "processed = 0", active: true },
            { label: "processed = 1 (skip)", active: false },
          ],
          [
            { label: "user 11 -> id:2 ✓", active: true },
            { label: "(99% skipped)", active: false },
          ],
          1,
          2
        ),
        resultCols: ["id", "kind"],
        resultRows: [["2", "pay"]],
        appImpact: {
          badge: "99% Smaller Index",
          severity: "ok",
          detail: "Worker queue polls pending jobs in <1ms without bloating RAM.",
          previewItems: ["Only pending rows indexed"],
        },
      },
      {
        tag: "WATCH OUT",
        title: "3. Watch Out: Indexing Yes/No Columns (Only 2 Unique Values) & Duplicate Prefixes",
        explanation:
          "Adding an index on (a) when you ALREADY have an index on (a, b) wastes space—and indexing a simple Yes/No column without a WHERE filter rarely speeds up queries.",
        sql: "-- Redundant: idx_tenant(tenant_id) when idx_tenant_dt(tenant_id, created_at) already exists!",
        runsAs: ["CHECK OVERLAPPING PREFIXES", "DROP REDUNDANT INDEX"],
        tables: [
          tbl("index_audit", ["index_name", "columns", "status"], [
            ["idx_a", "(tenant_id)", "Redundant!"],
            ["idx_ab", "(tenant_id, created_at)", "Keep (covers idx_a too)"],
          ], [0]),
        ],
        btree: btree(
          "Redundant Index Audit",
          "idx_ab covers idx_a",
          [
            { label: "Drop idx_a", active: true },
            { label: "Keep idx_ab", active: true },
          ],
          [
            { label: "tenant_id seek ✓", active: true },
            { label: "range sort ✓", active: true },
          ],
          2,
          3
        ),
        resultCols: ["action", "benefit"],
        resultRows: [["DROP INDEX idx_a", "Saves RAM + speeds writes with zero read loss"]],
        appImpact: {
          badge: "Lean Index Set",
          severity: "ok",
          detail: "Every byte saved in index RAM leaves more cache room for hot data pages.",
          previewItems: ["Keep (a, b) -> drop redundant (a)"],
        },
      },
    ]
  ),

  makeLesson(
    "sql-47-reading-a-query-plan",
    7,
    "Reading a query plan",
    "btree_index",
    "perf.lab/explain-analyzer",
    `DROP TABLE IF EXISTS orders;
CREATE TEMP TABLE orders (id INTEGER PRIMARY KEY, customer_id INTEGER, status TEXT, total INTEGER);
INSERT INTO orders VALUES (1, 7, 'paid', 500), (2, 8, 'paid', 900), (3, 7, 'paid', 1200);
CREATE INDEX idx_orders_cust_cov ON orders(customer_id, status, total);
EXPLAIN QUERY PLAN
SELECT status, total FROM orders WHERE customer_id = 7;`,
    [
      {
        tag: "CONCEPT",
        title: "1. Don't Guess Why a Query Is Slow — Ask EXPLAIN",
        explanation:
          "EXPLAIN (Postgres/MySQL) or EXPLAIN QUERY PLAN (SQLite) reveals whether the optimizer scanned the whole table, searched a B-tree index, or spilled a sort to disk.",
        sql: "EXPLAIN QUERY PLAN\nSELECT status, total FROM orders WHERE customer_id = 7; -- Before index",
        runsAs: ["PLANNER COST ESTIMATE", "SCAN orders (FULL TABLE)"],
        tables: [
          tbl("orders", ["id", "customer_id", "status", "total"], [
            ["1", "7", "paid", "500"],
            ["2", "8", "paid", "900"],
            ["3", "7", "paid", "1200"],
          ], [0, 1, 2]),
        ],
        btree: btree(
          "Query Plan: Before Index",
          "SCAN orders",
          [
            { label: "No cust_id index", active: true },
            { label: "Full heap read", active: true },
          ],
          [
            { label: "Inspect row 1..N", active: true },
            { label: "Filter cust = 7", active: true },
          ],
          3,
          14000
        ),
        resultCols: ["plan_detail"],
        resultRows: [["SCAN orders (No index on customer_id!)"]],
        appImpact: {
          badge: "Red Flag: Seq Scan",
          severity: "warn",
          detail: "Plan shows SCAN orders—adding an index on customer_id is warranted.",
          previewItems: ["Look for: SCAN vs SEARCH USING INDEX"],
        },
      },
      {
        tag: "QUERY",
        title: "2. Spot Covering Indexes (Index-Only Scan) in the Plan",
        explanation:
          "When idx_orders_cust_cov(customer_id, status, total) holds all requested columns right inside the index leaf, the plan switches to COVERING INDEX—zero heap lookups needed!",
        sql: "CREATE INDEX idx_orders_cust_cov ON orders(customer_id, status, total);\nEXPLAIN QUERY PLAN\nSELECT status, total FROM orders WHERE customer_id = 7;",
        runsAs: ["SEARCH orders USING COVERING INDEX", "0 HEAP FETCHES"],
        tables: [
          tbl("orders", ["id", "customer_id", "status", "total"], [
            ["1", "7", "paid", "500"],
            ["3", "7", "paid", "1200"],
          ], [0, 1]),
        ],
        btree: btree(
          "idx_orders_cust_cov (Covering!)",
          "Seek cust_id = 7",
          [
            { label: "Leaf holds all cols", active: true },
            { label: "0 heap fetches!", active: true },
          ],
          [
            { label: "(7,'paid',500) ✓", active: true },
            { label: "(7,'paid',1200) ✓", active: true },
          ],
          2,
          3
        ),
        resultCols: ["plan_detail"],
        resultRows: [["SEARCH orders USING COVERING INDEX idx_orders_cust_cov (customer_id=?)"]],
        appImpact: {
          badge: "Covering Index Hit",
          severity: "ok",
          detail: "Zero random heap reads—sub-millisecond customer history query!",
          previewItems: ["USING COVERING INDEX = fastest possible read"],
        },
      },
      {
        tag: "WATCH OUT",
        title: "3. Watch Out: Stale Table Statistics & Big Row Estimate Mismatches",
        explanation:
          "In Postgres EXPLAIN ANALYZE, always compare estimated rows vs actual rows (plus 'Buffers: shared read'). Huge mismatches mean stale stats—run ANALYZE so the planner stops picking bad join orders!",
        sql: "-- Compare estimated vs actual rows in EXPLAIN ANALYZE; run ANALYZE after bulk loads!",
        runsAs: ["CHECK EST vs ACTUAL ROWS", "RUN ANALYZE IF SKEWED"],
        tables: [
          tbl("explain_compare", ["metric", "before_analyze", "after_analyze"], [
            ["est_rows vs actual", "est=1 / actual=240,000", "est=238,500 / actual=240,000"],
            ["join_strategy", "Nested Loop (18s!)", "Hash Join (42ms!)"],
          ], [0, 1]),
        ],
        btree: btree(
          "Planner Statistics Health",
          "ANALYZE stats",
          [
            { label: "Stale -> NestedLoop", active: false },
            { label: "Fresh -> Hash Join", active: true },
          ],
          [
            { label: "est ~ actual ✓", active: true },
            { label: "42ms Hash Join ✓", active: true },
          ],
          2,
          4
        ),
        resultCols: ["fix", "speedup"],
        resultRows: [["Run ANALYZE after bulk imports", "18,000 ms -> 42 ms"]],
        appImpact: {
          badge: "428× Faster Join Plan",
          severity: "ok",
          detail: "Fixing stale planner stats switched a 18s nested loop into a 42ms hash join.",
          previewItems: ["Read EXPLAIN from deepest/indented node outward"],
        },
      },
    ]
  ),
];

const MODULE_8_LESSONS: SqlVisualLesson[] = [
  makeLesson(
    "sql-48-sql-injection-and-parameters",
    8,
    "SQL injection & parameters",
    "schema_tx",
    "auth.app/login-guard",
    `DROP TABLE IF EXISTS users;
CREATE TEMP TABLE users (id INTEGER PRIMARY KEY, email TEXT, role TEXT);
INSERT INTO users VALUES (1, 'admin@roleloop.in', 'admin'), (2, 'student@roleloop.in', 'student');
SELECT id, email, role FROM users WHERE email = 'student@roleloop.in';`,
    [
      {
        tag: "CONCEPT",
        title: "1. String Concatenation Lets User Input Rewrite Your SQL Grammar",
        explanation:
          "Building SQL via f\"SELECT ... WHERE email = '{input}'\" mixes instructions and user text in a single string—so typing quotes breaks out of the value literal!",
        sql: "-- Vulnerable Python/JS backend:\nconst sql = \"SELECT id, email, role FROM users WHERE email = '\" + req.body.email + \"'\";",
        runsAs: ["CONCAT USER INPUT", "SEND RAW STRING TO PARSER"],
        tables: [
          tbl("users", ["id", "email", "role"], [
            ["1", "admin@roleloop.in", "admin"],
            ["2", "student@roleloop.in", "student"],
          ]),
        ],
        txEvents: [
          tx("Browser", "POST email = \"student@roleloop.in\"", "ok"),
          tx("Backend", "String-concatenated SQL sent to DB", "wait"),
        ],
        resultCols: ["id", "email", "role"],
        resultRows: [["2", "student@roleloop.in", "student"]],
        appImpact: {
          badge: "Normal Input Works... Until",
          severity: "warn",
          detail: "Everything looks fine in happy-path QA testing—leaving a critical exploit open.",
          previewItems: ["Never glue user input with + or ${}"],
        },
      },
      {
        tag: "WATCH OUT",
        title: "2. Watch Out: Payload ' OR '1'='1 Logs Into the Admin Account!",
        explanation:
          "When an attacker sends email = \"' OR '1'='1\", the parsed query becomes WHERE email = '' OR '1'='1' (TRUE for every row!)—returning row #1 (admin)!",
        sql: "SELECT id, email, role FROM users WHERE email = '' OR '1'='1';",
        runsAs: ["PARSER READS '1'='1' AS CODE", "WHERE TRUE FOR ALL ROWS!"],
        tables: [
          tbl("users", ["id", "email", "role"], [
            ["1", "admin@roleloop.in", "admin"],
            ["2", "student@roleloop.in", "student"],
          ], [0, 1]),
        ],
        txEvents: [
          tx("Attacker", "POST email = \"' OR '1'='1\"", "error"),
          tx("SQL Parser", "Interpreted OR '1'='1' as SQL condition!", "error"),
          tx("Auth API", "Logged attacker in as admin@roleloop.in!", "error"),
        ],
        resultCols: ["id", "email", "role"],
        resultRows: [
          ["1", "admin@roleloop.in", "admin"],
          ["2", "student@roleloop.in", "student"],
        ],
        appImpact: {
          badge: "CRITICAL: Auth Bypass",
          severity: "error",
          detail: "Attacker gained full admin privileges without knowing a single password.",
          previewItems: ["Session issued for: admin@roleloop.in!"],
        },
      },
      {
        tag: "QUERY",
        title: "3. Fix: Parameterized Queries Keep Code & Data Completely Separate",
        explanation:
          "Use placeholders ($1 in Postgres, ? in SQLite/MySQL) so the driver sends the compiled query plan first and binds the input strictly as an inert literal value.",
        callout: "Even if the attacker submits '; DROP TABLE users; --, the DB just searches for a user literally named that string!",
        sql: "-- Parameterized ($1 / ?):\nSELECT id, email, role FROM users WHERE email = ?;\n-- Bound arg [0]: \"' OR '1'='1\" -> 0 rows matched!",
        runsAs: ["PARSE QUERY TEMPLATE", "BIND PARAM $1 AS DATA", "0 MATCHES"],
        tables: [
          tbl("users (safe)", ["id", "email", "role"], [
            ["1", "admin@roleloop.in", "admin"],
            ["2", "student@roleloop.in", "student"],
          ]),
        ],
        txEvents: [
          tx("Attacker", "POST email = \"' OR '1'='1\"", "ok"),
          tx("Driver", "Sent template WHERE email = $1 + param separately", "ok"),
          tx("DB Engine", "Searched literal string -> 0 rows -> 401 Denied", "ok"),
        ],
        resultCols: ["id", "email", "role"],
        resultRows: [],
        appImpact: {
          badge: "Injection Neutralized",
          severity: "ok",
          detail: "Parameterized queries block SQL injection completely—always use them even for dynamic ORDER BY whitelists.",
          previewItems: ["401 Unauthorized · Attack blocked cleanly"],
        },
      },
    ]
  ),

  makeLesson(
    "sql-49-n-plus-1-queries",
    8,
    "N+1 queries",
    "schema_tx",
    "feed.app/posts-and-comments",
    `WITH posts AS (
  SELECT 1 AS id, 'SQL Tips' AS title
  UNION ALL SELECT 2, 'Index Guide'
  UNION ALL SELECT 3, 'CTEs Deep Dive'
), comments AS (
  SELECT 10 AS id, 1 AS post_id, 'Nice!' AS body
  UNION ALL SELECT 11, 1, 'Saved'
  UNION ALL SELECT 12, 2, 'Clear!'
)
SELECT p.id AS post_id, p.title, COUNT(c.id) AS comment_cnt
FROM posts p
LEFT JOIN comments c ON c.post_id = p.id
GROUP BY p.id, p.title
ORDER BY p.id;`,
    [
      {
        tag: "CONCEPT",
        title: "1. Fetching 1 List, Then Looping 1 Query Per Item = N+1 Round-Trips",
        explanation:
          "Query #1 fetches N=50 posts. Then an innocent loop or lazy-loading ORM fires SELECT ... WHERE post_id = ? inside the loop—51 network round-trips for a single page load!",
        sql: "-- Query 1:\nSELECT id, title FROM posts LIMIT 50;\n-- Loop 50 times in app code:\nSELECT COUNT(*) FROM comments WHERE post_id = ?;",
        runsAs: ["1 QUERY: posts", "+ N QUERIES IN LOOP", "= 51 ROUND-TRIPS"],
        tables: [
          tbl("posts", ["id", "title"], [["1", "SQL Tips"], ["2", "Index Guide"], ["3", "CTEs Deep Dive"]], [0, 1, 2]),
          tbl("comments", ["id", "post_id", "body"], [["10", "1", "Nice!"], ["11", "1", "Saved"], ["12", "2", "Clear!"]]),
        ],
        txEvents: [
          tx("App Loop", "Query 1: SELECT id, title FROM posts", "ok"),
          tx("App Loop", "Query 2: SELECT comments WHERE post_id = 1", "wait"),
          tx("App Loop", "Query 3: SELECT comments WHERE post_id = 2", "wait"),
          tx("App Loop", "...50 more round-trips!", "error"),
        ],
        resultCols: ["round_trips", "network_wait_at_2ms_rtt"],
        resultRows: [["51 queries", "102 ms+ just in network hops!"]],
        appImpact: {
          badge: "N+1 Latency Spike",
          severity: "warn",
          detail: "With 500 posts, N+1 fires 501 sequential SQL queries—taking >1 second before rendering!",
          previewItems: ["51 round-trips for 50 posts"],
        },
      },
      {
        tag: "QUERY",
        title: "2. Fix With One Batch JOIN or WHERE post_id IN (...)",
        explanation:
          "Collapse 51 queries down to 1 aggregated LEFT JOIN (for counts) or 2 queries using WHERE post_id IN (1, 2, 3) to hydrate nested comment arrays in memory!",
        callout: "With 2 queries (posts + IN list), you avoid duplicate post data across joins while keeping round-trips constant O(1)!",
        sql: "SELECT p.id AS post_id, p.title, COUNT(c.id) AS comment_cnt\nFROM posts p\nLEFT JOIN comments c ON c.post_id = p.id\nGROUP BY p.id, p.title\nORDER BY p.id;",
        runsAs: ["SINGLE QUERY", "LEFT JOIN comments", "GROUP BY post", "1 ROUND-TRIP"],
        tables: [
          tbl("posts", ["id", "title"], [["1", "SQL Tips"], ["2", "Index Guide"], ["3", "CTEs Deep Dive"]], [0, 1, 2]),
          tbl("comments", ["id", "post_id"], [["10", "1"], ["11", "1"], ["12", "2"]], [0, 1, 2]),
        ],
        txEvents: [
          tx("Feed API", "1 single JOIN/IN batch query sent", "ok"),
          tx("DB Engine", "Returned all 3 posts + comment counts in 3ms", "ok"),
        ],
        resultCols: ["post_id", "title", "comment_cnt"],
        resultRows: [
          ["1", "SQL Tips", "2"],
          ["2", "Index Guide", "1"],
          ["3", "CTEs Deep Dive", "0"],
        ],
        appImpact: {
          badge: "O(1) Round-Trips · 3ms",
          severity: "ok",
          detail: "Whether there are 10 posts or 500 posts, the DB handles only 1–2 queries total.",
          previewItems: ["SQL Tips (2 comments)", "Index Guide (1)", "CTEs Deep Dive (0)"],
        },
      },
      {
        tag: "WATCH OUT",
        title: "3. Watch Out: ORMs Hide N+1 Behind Pretty Object Properties",
        explanation:
          "Accessing post.author.name inside a React/template loop with lazy loading silently triggers a SQL query per post unless you explicitly configure eager loading (include / select_related / JOIN FETCH).",
        sql: "-- Enable query logging in dev: > 5 queries per HTTP request = inspect for N+1!",
        runsAs: ["DEV QUERY COUNTER", "EAGER LOAD / BATCH IN"],
        tables: [
          tbl("orm_trace", ["mode", "queries_per_request"], [
            ["Lazy (default in loops)", "51 queries"],
            ["select_related / JOIN FETCH", "1 query"],
          ], [1]),
        ],
        txEvents: [
          tx("ORM Trap", "template accessed post.author -> silent query #2..51", "error"),
          tx("Fix", "Add eager JOIN FETCH / batch dataloader", "ok"),
        ],
        resultCols: ["strategy", "queries"],
        resultRows: [
          ["ORM Lazy Loop", "N + 1"],
          ["Batch IN / Eager Join", "1 to 2"],
        ],
        appImpact: {
          badge: "Constant 1–2 Queries",
          severity: "ok",
          detail: "Pool pressure drops 25× and p99 page latency stays predictable.",
          previewItems: ["Always log SQL query count per request in dev"],
        },
      },
    ]
  ),

  makeLesson(
    "sql-50-pagination-that-holds-up",
    8,
    "Pagination that holds up",
    "schema_tx",
    "feed.app/infinite-scroll",
    `WITH feed AS (
  SELECT 45 AS id, '2026-03-06' AS dt, 'Post E' AS title
  UNION ALL SELECT 44, '2026-03-05', 'Post D'
  UNION ALL SELECT 43, '2026-03-05', 'Post C'
  UNION ALL SELECT 42, '2026-03-04', 'Post B'
  UNION ALL SELECT 41, '2026-03-03', 'Post A'
)
SELECT id, dt, title
FROM feed
WHERE dt < '2026-03-05' OR (dt = '2026-03-05' AND id < 44)
ORDER BY dt DESC, id DESC
LIMIT 2;`,
    [
      {
        tag: "CONCEPT",
        title: "1. Why Deep OFFSET Breaks Both Speed and Accuracy",
        explanation:
          "OFFSET 10000 forces the database to count and discard 10,000 rows on every scroll—getting slower on every page—AND if a new post is inserted at the top, rows shift down and duplicate!",
        sql: "SELECT id, dt, title FROM feed ORDER BY dt DESC, id DESC LIMIT 2 OFFSET 2;",
        runsAs: ["READ ROWS 1..4", "DISCARD FIRST 2", "NEW INSERT SHIFTS PAGE!"],
        tables: [
          tbl("feed", ["id", "dt", "title"], [
            ["45", "2026-03-06", "Post E (Just inserted!)"],
            ["44", "2026-03-05", "Post D (Already seen on p1!)"],
            ["43", "2026-03-05", "Post C (Already seen on p1!)"],
            ["42", "2026-03-04", "Post B"],
          ], [2]),
        ],
        txEvents: [
          tx("User", "Loaded Page 1: [44 Post D, 43 Post C]", "ok"),
          tx("Author", "Inserted #45 Post E at top", "wait"),
          tx("User", "Clicked Page 2 (OFFSET 2) -> sees #43 Post C AGAIN!", "error"),
        ],
        resultCols: ["id", "dt", "title"],
        resultRows: [
          ["43", "2026-03-05", "Post C (Duplicate!)"],
          ["42", "2026-03-04", "Post B"],
        ],
        appImpact: {
          badge: "Duplicate Items + Slow Page 500",
          severity: "warn",
          detail: "Feed skips or repeats cards whenever new posts arrive mid-scroll.",
          previewItems: ["OFFSET 10000 scans 10,000 wasted rows"],
        },
      },
      {
        tag: "QUERY",
        title: "2. Keyset (Cursor) Pagination Seeks Straight to the Last Seen Item",
        explanation:
          "Pass the last seen cursor (dt='2026-03-05', id=44) instead of a page number. An index on (dt DESC, id DESC) jumps straight to #43 in O(log N) regardless of page depth!",
        callout: "In Postgres you can write the tuple shorthand: WHERE (dt, id) < ('2026-03-05', 44)!",
        sql: "SELECT id, dt, title FROM feed\nWHERE dt < '2026-03-05'\n   OR (dt = '2026-03-05' AND id < 44)\nORDER BY dt DESC, id DESC\nLIMIT 2;",
        runsAs: ["SEEK CURSOR (2026-03-05, 44)", "READ NEXT 2 ROWS ONLY"],
        tables: [
          tbl("feed", ["id", "dt", "title"], [
            ["45", "2026-03-06", "Post E"],
            ["44", "2026-03-05", "Post D (Cursor)"],
            ["43", "2026-03-05", "Post C ✓"],
            ["42", "2026-03-04", "Post B ✓"],
          ], [2, 3]),
        ],
        txEvents: [
          tx("Feed UI", "Send cursor: last_dt='2026-03-05', last_id=44", "ok"),
          tx("DB Index", "B-tree jumped directly after (03-05, 44) -> 2 rows read", "ok"),
        ],
        resultCols: ["id", "dt", "title"],
        resultRows: [
          ["43", "2026-03-05", "Post C"],
          ["42", "2026-03-04", "Post B"],
        ],
        appImpact: {
          badge: "O(log N) Infinite Scroll",
          severity: "ok",
          detail: "Page 1,000 runs at the exact same 2ms speed as Page 1—with zero duplicate cards.",
          previewItems: ["Next: #43 Post C, #42 Post B"],
        },
      },
      {
        tag: "WATCH OUT",
        title: "3. Watch Out: Never Cursor-Paginate on Non-Unique Timestamp Alone",
        explanation:
          "If two posts (#44 and #43) share dt = '2026-03-05', using WHERE dt < '2026-03-05' skips #43 completely! Always include a unique tie-breaker like id in both WHERE and ORDER BY.",
        sql: "WHERE dt < '2026-03-05' -- Skips #43 because its dt also equals 2026-03-05!",
        runsAs: ["OMITTED TIE-BREAKER id", "ROW #43 SILENTLY LOST!"],
        tables: [
          tbl("feed", ["id", "dt", "title"], [
            ["44", "2026-03-05", "Post D"],
            ["43", "2026-03-05", "Post C (Skipped!)"],
            ["42", "2026-03-04", "Post B"],
          ], [1]),
        ],
        txEvents: [
          tx("Buggy Cursor", "Sent dt < '2026-03-05' without id tie-breaker", "error"),
          tx("Result", "Post C (#43) vanished permanently between Page 1 & 2!", "error"),
        ],
        resultCols: ["id", "dt", "title"],
        resultRows: [["42", "2026-03-04", "Post B (Missed #43!)"]],
        appImpact: {
          badge: "Missing Post Bug",
          severity: "warn",
          detail: "Same-day posts disappeared from users' timelines.",
          previewItems: ["Always pair sort column with unique id in cursor"],
        },
      },
    ]
  ),

  makeLesson(
    "sql-51-two-users-at-once",
    8,
    "Two users at once",
    "schema_tx",
    "tickets.app/last-seat-race",
    `DROP TABLE IF EXISTS seats;
CREATE TEMP TABLE seats (id INTEGER PRIMARY KEY, event TEXT, stock INTEGER CHECK (stock >= 0));
INSERT INTO seats VALUES (1, 'Hackathon Pass', 1);
UPDATE seats SET stock = stock - 1 WHERE id = 1 AND stock >= 1;
-- Second concurrent buyer tries the same atomic guard (0 rows affected!):
UPDATE seats SET stock = stock - 1 WHERE id = 1 AND stock >= 1;
SELECT id, event, stock FROM seats;`,
    [
      {
        tag: "CONCEPT",
        title: "1. Two Concurrent Requests Read stock = 1 Before Either Saves",
        explanation:
          "Only 1 Hackathon Pass remains. Both User A and User B click Buy at the exact same millisecond—their app servers both execute SELECT stock -> 1 before writing!",
        sql: "-- Dangerous read-then-write in app code:\n-- User A reads stock=1 -> passes if(stock > 0)\n-- User B reads stock=1 -> ALSO passes if(stock > 0)!",
        runsAs: ["READ stock=1 (USER A)", "READ stock=1 (USER B)", "BOTH PASS APP IF-CHECK!"],
        tables: [
          tbl("seats (initial)", ["id", "event", "stock"], [["1", "Hackathon Pass", "1"]], [0]),
        ],
        txEvents: [
          tx("User A", "SELECT stock FROM seats WHERE id = 1 -> 1", "ok"),
          tx("User B", "SELECT stock FROM seats WHERE id = 1 -> 1", "wait"),
          tx("Danger", "Both app threads think 1 ticket is still free!", "error"),
        ],
        resultCols: ["id", "event", "stock"],
        resultRows: [["1", "Hackathon Pass", "1"]],
        appImpact: {
          badge: "Race Window Open",
          severity: "warn",
          detail: "App-level check happened against stale read values.",
          previewItems: ["2 buyers competing for 1 seat"],
        },
      },
      {
        tag: "WATCH OUT",
        title: "2. Watch Out: Blind UPDATE seats SET stock = 0 Oversells to -1",
        explanation:
          "If each thread naively writes SET stock = stock - 1 without locking or guarding WHERE stock >= 1, both succeed and sell 2 tickets for 1 physical seat!",
        sql: "-- Naive update:\nUPDATE seats SET stock = stock - 1 WHERE id = 1; -- Runs twice -> stock = -1!",
        runsAs: ["USER A: stock = 0", "USER B: stock = -1", "OVERSOLD!"],
        tables: [
          tbl("seats (corrupted)", ["id", "event", "stock"], [["1", "Hackathon Pass", "-1"]], [0]),
        ],
        txEvents: [
          tx("User A", "UPDATE stock = stock - 1 -> 0 (Confirmed!)", "ok"),
          tx("User B", "UPDATE stock = stock - 1 -> -1 (ALSO Confirmed!)", "error"),
        ],
        resultCols: ["id", "event", "stock"],
        resultRows: [["1", "Hackathon Pass", "-1 (Oversold!)"]],
        appImpact: {
          badge: "Double-Booked Seat",
          severity: "error",
          detail: "Two attendees arrive with valid QR passes for the same single seat.",
          previewItems: ["Ticket stock went negative (-1)!"],
        },
      },
      {
        tag: "QUERY",
        title: "3. Fix: Atomic Conditional Guard or SELECT ... FOR UPDATE Lock",
        explanation:
          "Either check stock inside the atomic write (WHERE id = 1 AND stock >= 1 -> check rowsAffected === 1), OR lock the row inside a transaction with SELECT ... FOR UPDATE (Postgres/MySQL)!",
        callout: "With WHERE stock >= 1 + CHECK (stock >= 0), User B updates 0 rows and gets a clean 'Sold Out' message.",
        sql: "UPDATE seats SET stock = stock - 1\nWHERE id = 1 AND stock >= 1;\n-- Postgres pessimistic alternative:\n-- BEGIN; SELECT stock FROM seats WHERE id = 1 FOR UPDATE; ... COMMIT;",
        runsAs: ["ROW WRITE LOCK ACQUIRED", "USER A: 1 ROW UPDATED", "USER B: 0 ROWS (SOLD OUT)"],
        tables: [
          tbl("seats (safe)", ["id", "event", "stock"], [["1", "Hackathon Pass", "0"]], [0]),
        ],
        txEvents: [
          tx("User A", "UPDATE ... WHERE stock >= 1 -> 1 row updated ✓", "ok"),
          tx("User B", "Waits for row lock -> sees stock = 0 -> 0 rows updated", "lock"),
          tx("Checkout API", "User A gets pass; User B sees 'Sold Out'", "ok"),
        ],
        resultCols: ["id", "event", "stock"],
        resultRows: [["1", "Hackathon Pass", "0"]],
        appImpact: {
          badge: "Zero Overselling",
          severity: "ok",
          detail: "Exactly 1 pass sold; 2nd user receives polite 409 Sold Out response.",
          previewItems: ["User A: Ticket Confirmed", "User B: Sold Out (0 rows affected)"],
        },
      },
    ]
  ),

  makeLesson(
    "sql-52-changing-a-live-schema",
    8,
    "Changing a live schema",
    "schema_tx",
    "deploy.ops/zero-downtime-migration",
    `DROP TABLE IF EXISTS users;
CREATE TEMP TABLE users (id INTEGER PRIMARY KEY, name TEXT);
INSERT INTO users VALUES (1, 'Asha Rao'), (2, 'Bilal Khan');
ALTER TABLE users ADD COLUMN full_name TEXT;
UPDATE users SET full_name = name WHERE full_name IS NULL;
SELECT id, name, full_name FROM users ORDER BY id;`,
    [
      {
        tag: "CONCEPT",
        title: "1. Old & New App Servers Overlap During Rolling Deploys",
        explanation:
          "During a zero-downtime deployment, old pods expecting column 'name' still serve users for minutes while new pods expect 'full_name'. Breaking old code mid-deploy causes 500 errors!",
        sql: "-- Rolling deploy overlap:\n-- Old App Pod v1 -> SELECT id, name FROM users;\n-- New App Pod v2 -> SELECT id, full_name FROM users;",
        runsAs: ["POD v1 (name)", "POD v2 (full_name)", "SHARE SAME LIVE DB"],
        tables: [
          tbl("users (v1 schema)", ["id", "name"], [["1", "Asha Rao"], ["2", "Bilal Khan"]]),
        ],
        txEvents: [
          tx("App v1", "Running SELECT id, name FROM users", "ok"),
          tx("Deploy", "About to run migration before spinning up App v2", "wait"),
        ],
        resultCols: ["pod_version", "expects_column"],
        resultRows: [
          ["App v1", "name"],
          ["App v2", "full_name"],
        ],
        appImpact: {
          badge: "Mixed App Fleet",
          severity: "ok",
          detail: "Schema must remain compatible with BOTH v1 and v2 during rollout.",
          previewItems: ["Never break old running code on migration day"],
        },
      },
      {
        tag: "WATCH OUT",
        title: "2. Watch Out: Direct RENAME COLUMN Crashes Running v1 Pods",
        explanation:
          "Running ALTER TABLE users RENAME COLUMN name TO full_name immediately deletes 'name' while v1 servers are still querying it—throwing instant 500 crashes across traffic!",
        sql: "ALTER TABLE users RENAME COLUMN name TO full_name; -- Breaks App v1!",
        runsAs: ["RENAME name -> full_name", "APP v1 QUERIES CRASH!"],
        tables: [
          tbl("users (broken for v1)", ["id", "full_name"], [["1", "Asha Rao"], ["2", "Bilal Khan"]], [0, 1]),
        ],
        txEvents: [
          tx("Migration", "RENAME COLUMN name TO full_name", "error"),
          tx("App v1", "SELECT name -> ERROR: column 'name' does not exist!", "error"),
        ],
        resultCols: ["error"],
        resultRows: [],
        errorMsg: 'ERROR: column "name" does not exist (App v1 crashed during deploy)',
        appImpact: {
          badge: "500 Outage Mid-Deploy",
          severity: "error",
          detail: "Users hit login crashes until every old pod finishes terminating.",
          previewItems: ["Never rename/drop active columns in 1 step"],
        },
      },
      {
        tag: "PATTERN",
        title: "3. Expand-and-Contract: Add -> Backfill -> Switch -> Drop Later",
        explanation:
          "Safe 4-step rollout: (1) ADD COLUMN full_name (nullable), (2) Deploy code writing both + backfill batches, (3) Switch reads to full_name, (4) Drop old 'name' in a later deploy!",
        callout: "Keep backfill UPDATEs in small chunks (e.g. 5,000 rows per batch) so you don't lock a 50M-row table!",
        sql: "ALTER TABLE users ADD COLUMN full_name TEXT;\nUPDATE users SET full_name = name WHERE full_name IS NULL;\n-- Deploy v2 reading/writing full_name -> Drop 'name' only after v1 is gone!",
        runsAs: ["1. EXPAND (ADD NULLABLE)", "2. DUAL-WRITE & BACKFILL", "3. CONTRACT LATER"],
        tables: [
          tbl("users (transition)", ["id", "name", "full_name"], [
            ["1", "Asha Rao", "Asha Rao"],
            ["2", "Bilal Khan", "Bilal Khan"],
          ], [0, 1]),
        ],
        txEvents: [
          tx("Migration 1", "ADD COLUMN full_name TEXT (instant metadata change)", "ok"),
          tx("Backfill Job", "Copied name -> full_name in small batches", "ok"),
          tx("App v1 & v2", "Both versions succeed 200 OK concurrently!", "ok"),
        ],
        resultCols: ["id", "name", "full_name"],
        resultRows: [
          ["1", "Asha Rao", "Asha Rao"],
          ["2", "Bilal Khan", "Bilal Khan"],
        ],
        appImpact: {
          badge: "Zero-Downtime Rollout",
          severity: "ok",
          detail: "Zero failed requests during rolling deploy; old column dropped safely in next release.",
          previewItems: ["Expand -> Dual-Write/Backfill -> Switch -> Contract"],
        },
      },
    ]
  ),
];

const MODULE_9_LESSONS: SqlVisualLesson[] = [
  makeLesson(
    "sql-53-normalization",
    9,
    "Normalization",
    "schema_tx",
    "schema.lab/3nf-refactor",
    `WITH customers AS (
  SELECT 1 AS id, 'Asha' AS name, 'asha@new.edu' AS email
), orders AS (
  SELECT 101 AS id, 1 AS customer_id, 500 AS total
  UNION ALL SELECT 102, 1, 900
)
SELECT o.id AS order_id, c.name, c.email, o.total
FROM orders o
JOIN customers c ON c.id = o.customer_id
ORDER BY o.id;`,
    [
      {
        tag: "CONCEPT",
        title: "1. Repeating Customer Fields Inside Every Order Causes Update Bugs",
        explanation:
          "Storing customer_name and customer_email directly inside every row of orders duplicates Asha's email 50 times—if she changes email and one batch skips a row, your DB contradicts itself!",
        sql: "-- Unnormalized orders table (update anomaly!):",
        runsAs: ["SINGLE WIDE TABLE", "REPEATED CUSTOMER DATA"],
        tables: [
          tbl("bad_orders", ["order_id", "cust_name", "cust_email", "total"], [
            ["101", "Asha", "asha@old.edu", "500"],
            ["102", "Asha", "asha@new.edu", "900"],
          ], [0, 1]),
        ],
        txEvents: [
          tx("Profile Edit", "Asha changed email -> updated order #102", "wait"),
          tx("Bug", "Forgot to update order #101 -> contradictory emails!", "error"),
        ],
        resultCols: ["order_id", "cust_email", "issue"],
        resultRows: [
          ["101", "asha@old.edu", "Stale!"],
          ["102", "asha@new.edu", "New"],
        ],
        appImpact: {
          badge: "Update Anomaly",
          severity: "warn",
          detail: "Receipts go to asha@old.edu on half her orders and asha@new.edu on the other half.",
          previewItems: ["Same fact stored in multiple places drifts apart"],
        },
      },
      {
        tag: "QUERY",
        title: "2. Normalize (3NF): Store Each Entity Fact in Exactly One Table",
        explanation:
          "Move name and email into customers(id, name, email), and store ONLY customer_id inside orders. Updating Asha's email changes 1 single cell cleanly!",
        sql: "SELECT o.id AS order_id, c.name, c.email, o.total\nFROM orders o\nJOIN customers c ON c.id = o.customer_id;",
        runsAs: ["customers (1 ROW PER USER)", "orders (FK customer_id)", "JOIN AT READ TIME"],
        tables: [
          tbl("customers", ["id", "name", "email"], [["1", "Asha", "asha@new.edu"]], [0], "yellow"),
          tbl("orders", ["id", "customer_id", "total"], [["101", "1", "500"], ["102", "1", "900"]], [0, 1], "cyan"),
        ],
        txEvents: [
          tx("Profile Edit", "UPDATE customers SET email='asha@new.edu' WHERE id = 1", "ok"),
          tx("Orders", "All orders immediately resolve to asha@new.edu via FK!", "ok"),
        ],
        resultCols: ["order_id", "name", "email", "total"],
        resultRows: [
          ["101", "Asha", "asha@new.edu", "500"],
          ["102", "Asha", "asha@new.edu", "900"],
        ],
        appImpact: {
          badge: "Single Source of Truth",
          severity: "ok",
          detail: "No stale copies anywhere; changing user profile takes 1 O(1) row write.",
          previewItems: ["1NF atomic cells -> 2NF/3NF non-key facts depend only on PK"],
        },
      },
      {
        tag: "WATCH OUT",
        title: "3. Watch Out: Comma Lists & tag1/tag2/tag3 Violate First Normal Form (1NF)",
        explanation:
          "Storing tags = 'sql,python,react' inside one cell or creating tag1, tag2, tag3 columns breaks indexing, sorting, and adding a 4th tag—normalize lists into a child/junction table!",
        sql: "-- Never query: WHERE tags LIKE '%sql%' (Matches 'nosql' too!)",
        runsAs: ["COMMA LIST VIOLATES 1NF", "FALSE MATCH 'nosql'"],
        tables: [
          tbl("bad_courses", ["id", "title", "tags"], [
            ["1", "Backend Lab", "nosql,redis"],
          ], [0]),
        ],
        txEvents: [
          tx("Search", "WHERE tags LIKE '%sql%'", "error"),
          tx("Bug", "Matched 'nosql,redis' by accident!", "error"),
        ],
        resultCols: ["id", "title", "tags"],
        resultRows: [["1", "Backend Lab", "nosql,redis (False match!)"]],
        appImpact: {
          badge: "Broken Tag Filtering",
          severity: "warn",
          detail: "Use a course_tags(course_id, tag) child table so exact equality and indexes work.",
          previewItems: ["1 value per cell -> 1NF compliant"],
        },
      },
    ]
  ),

  makeLesson(
    "sql-54-one-to-many-and-many-to-many",
    9,
    "One-to-many & many-to-many",
    "schema_tx",
    "campus.edu/course-enrollments",
    `DROP TABLE IF EXISTS enrollments;
DROP TABLE IF EXISTS students;
DROP TABLE IF EXISTS courses;
CREATE TEMP TABLE students (id INTEGER PRIMARY KEY, name TEXT);
CREATE TEMP TABLE courses (id INTEGER PRIMARY KEY, code TEXT);
CREATE TEMP TABLE enrollments (
  student_id INTEGER REFERENCES students(id),
  course_id INTEGER REFERENCES courses(id),
  PRIMARY KEY (student_id, course_id)
);
INSERT INTO students VALUES (1, 'Asha'), (2, 'Dev');
INSERT INTO courses VALUES (10, 'CS101'), (20, 'DB202');
INSERT INTO enrollments VALUES (1, 10), (1, 20), (2, 10);
SELECT s.name, c.code
FROM enrollments e
JOIN students s ON s.id = e.student_id
JOIN courses c ON c.id = e.course_id
ORDER BY s.name, c.code;`,
    [
      {
        tag: "CONCEPT",
        title: "1. 1-to-Many Puts the FK on the 'Many' Side; Many-to-Many Needs a Bridge",
        explanation:
          "One customer has many orders -> put customer_id in orders. One student takes many courses AND one course has many students -> neither table alone can hold a single FK cleanly!",
        sql: "-- Many-to-Many bridge (junction) table:\nCREATE TABLE enrollments (\n  student_id INTEGER REFERENCES students(id),\n  course_id INTEGER REFERENCES courses(id),\n  PRIMARY KEY (student_id, course_id)\n);",
        runsAs: ["1:N -> FK ON CHILD", "M:N -> JUNCTION TABLE", "COMPOSITE PK PREVENTS DUPES"],
        tables: [
          tbl("students", ["id", "name"], [["1", "Asha"], ["2", "Dev"]], [0, 1], "yellow"),
          tbl("enrollments (bridge)", ["student_id", "course_id"], [
            ["1", "10"],
            ["1", "20"],
            ["2", "10"],
          ], [0, 1, 2], "cyan"),
        ],
        txEvents: [
          tx("Schema", "students <--1:N-- enrollments --N:1--> courses", "ok"),
          tx("Constraint", "PRIMARY KEY (student_id, course_id) blocks double-enrollment", "lock"),
        ],
        resultCols: ["relationship", "where_fk_lives"],
        resultRows: [
          ["1-to-Many (Author -> Posts)", "author_id column on posts"],
          ["Many-to-Many (Students <-> Courses)", "Junction table (student_id, course_id)"],
        ],
        appImpact: {
          badge: "Clean M:N Model",
          severity: "ok",
          detail: "Also gives you a natural home for edge attributes like enrolled_at or grade!",
          previewItems: ["Bridge table prevents duplicate enrollments"],
        },
      },
      {
        tag: "QUERY",
        title: "2. Query Across the Junction Table With Two Clean JOINs",
        explanation:
          "Join students -> enrollments -> courses to answer both 'Which courses is Asha taking?' and 'Which students are in CS101?' with symmetrical speed.",
        sql: "SELECT s.name, c.code\nFROM enrollments e\nJOIN students s ON s.id = e.student_id\nJOIN courses c ON c.id = e.course_id\nORDER BY s.name, c.code;",
        runsAs: ["FROM enrollments e", "JOIN students s", "JOIN courses c", "ORDER BY"],
        tables: [
          tbl("enrollments", ["student_id", "course_id"], [["1", "10"], ["1", "20"], ["2", "10"]], [0, 1, 2]),
          tbl("courses", ["id", "code"], [["10", "CS101"], ["20", "DB202"]], [0, 1], "cyan"),
        ],
        txEvents: [
          tx("Portal API", "Read roster via 2 indexed FK joins", "ok"),
          tx("DB Engine", "Joined 3 enrollments cleanly", "ok"),
        ],
        resultCols: ["name", "code"],
        resultRows: [
          ["Asha", "CS101"],
          ["Asha", "DB202"],
          ["Dev", "CS101"],
        ],
        appImpact: {
          badge: "Bi-Directional Queries",
          severity: "ok",
          detail: "Index (student_id, course_id) plus reverse index (course_id, student_id) makes both lookups instant.",
          previewItems: ["Asha -> CS101, DB202", "Dev -> CS101"],
        },
      },
      {
        tag: "WATCH OUT",
        title: "3. Watch Out: Putting course_id_1, course_id_2 Columns on students",
        explanation:
          "Hardcoding fixed columns caps every student at 2 courses, wastes NULLs, and makes counting students per course an OR-clause nightmare!",
        sql: "-- Anti-pattern: WHERE course_1 = 10 OR course_2 = 10 OR course_3 = 10!",
        runsAs: ["RIGID SCHEMA", "CANNOT ENFORCE FK CLEANLY"],
        tables: [
          tbl("bad_students", ["id", "name", "course_1", "course_2"], [
            ["1", "Asha", "10", "20"],
            ["2", "Dev", "10", "NULL"],
          ], [0, 1]),
        ],
        txEvents: [
          tx("Student", "Tried to enroll in a 3rd course", "error"),
          tx("Schema", "Failed — only course_1 and course_2 exist!", "error"),
        ],
        resultCols: ["problem"],
        resultRows: [["Capped at 2 courses; impossible to add metadata like grade per course"]],
        appImpact: {
          badge: "Rigid Schema Wall",
          severity: "warn",
          detail: "Always use a proper junction table for any M:N relationship.",
          previewItems: ["Add index on reverse FK (course_id, student_id) too"],
        },
      },
    ]
  ),

  makeLesson(
    "sql-55-choosing-keys",
    9,
    "Choosing keys",
    "schema_tx",
    "schema.lab/primary-key-tradeoffs",
    `WITH accounts AS (
  SELECT 1001 AS internal_id, 'usr_0193a8f1' AS public_uid, 'asha@campus.edu' AS email
  UNION ALL SELECT 1002, 'usr_0193a8f9', 'dev@campus.edu'
)
SELECT internal_id, public_uid, email
FROM accounts
ORDER BY internal_id;`,
    [
      {
        tag: "CONCEPT",
        title: "1. Natural Keys vs Surrogate Keys",
        explanation:
          "A natural key comes from real life (email, SKU, passport). A surrogate key (auto-increment BIGINT or UUID) is generated purely to identify the row—so changing a user's email never breaks 15 foreign keys!",
        sql: "-- Keep email UNIQUE, use immutable surrogate id as PRIMARY KEY:\n-- id BIGINT PRIMARY KEY, email TEXT UNIQUE NOT NULL",
        runsAs: ["SURROGATE PK (IMMUTABLE)", "NATURAL EMAIL = UNIQUE CONSTRAINT"],
        tables: [
          tbl("accounts", ["internal_id (PK)", "public_uid", "email (UNIQUE)"], [
            ["1001", "usr_0193a8f1", "asha@campus.edu"],
            ["1002", "usr_0193a8f9", "dev@campus.edu"],
          ], [0, 1]),
        ],
        txEvents: [
          tx("Profile Edit", "Asha updates email -> 1 row changed", "ok"),
          tx("15 Child Tables", "FK customer_id = 1001 stays untouched!", "ok"),
        ],
        resultCols: ["internal_id", "public_uid", "email"],
        resultRows: [
          ["1001", "usr_0193a8f1", "asha@campus.edu"],
          ["1002", "usr_0193a8f9", "dev@campus.edu"],
        ],
        appImpact: {
          badge: "Zero FK Cascade Pain",
          severity: "ok",
          detail: "Users freely change email or username without rewriting millions of order rows.",
          previewItems: ["Never use mutable fields (email/phone) as PK"],
        },
      },
      {
        tag: "PATTERN",
        title: "2. BIGINT vs UUIDv4 vs Time-Sorted UUIDv7",
        explanation:
          "BIGINT (8 bytes) inserts sequentially into B-trees with tiny indexes, though URLs like /orders/1002 leak total volume. UUIDv7 (16 bytes) stays both unguessable AND time-sorted!",
        sql: "-- Best of both worlds: internal BIGINT PK for fast joins + public UUIDv7 for API URLs!",
        runsAs: ["BIGINT: 8B SEQUENTIAL", "UUIDv4: RANDOM SPLITS", "UUIDv7: TIME-SORTED"],
        tables: [
          tbl("key_comparison", ["key_type", "bytes", "btree_locality", "url_safe?"], [
            ["BIGINT IDENTITY", "8 B", "Sequential (Fastest)", "Leaks count (/ord/42)"],
            ["UUIDv4 (Random)", "16 B", "Random page splits!", "Unguessable"],
            ["UUIDv7 (Timestamp+Rand)", "16 B", "Sequential ✓", "Unguessable ✓"],
          ], [0, 2]),
        ],
        txEvents: [
          tx("Write Path", "BIGINT / UUIDv7 append cleanly at rightmost B-tree leaf", "ok"),
          tx("API Response", "Expose public_uid instead of sequential internal_id", "ok"),
        ],
        resultCols: ["recommended", "why"],
        resultRows: [["BIGINT PK + public UUIDv7 (or UUIDv7 PK)", "Fast sequential writes + safe non-enumerable URLs"]],
        appImpact: {
          badge: "Secure + Fast Joins",
          severity: "ok",
          detail: "Competitors cannot scrape /api/orders/1, /2, /3 to measure your daily order count.",
          previewItems: ["Use BIGINT (not 32-bit INT!) so you never hit the 2.1B cap"],
        },
      },
      {
        tag: "WATCH OUT",
        title: "3. Watch Out: Random UUIDv4 Fragmentation & 32-Bit INT Overflow",
        explanation:
          "Random UUIDv4 primary keys scatter inserts across every B-tree page—causing cache churn at scale. Meanwhile, 32-bit INT overflows at 2.14 billion rows (an emergency migration outage)!",
        sql: "-- Always start new tables with BIGINT (64-bit), never 32-bit INT!",
        runsAs: ["32-BIT INT MAX = 2.14B", "UUIDv4 = PAGE CHURN"],
        tables: [
          tbl("outage_risks", ["mistake", "consequence"], [
            ["INT (32-bit PK)", "Overflow crash at 2,147,483,647 rows"],
            ["Random UUIDv4 PK", "B-tree page fragmentation & extra RAM"],
          ], [0, 1]),
        ],
        txEvents: [
          tx("Warning", "32-bit integer sequence hit 2,147,483,647!", "error"),
          tx("DB Engine", "INSERT rejected: integer out of range!", "error"),
        ],
        resultCols: ["limit", "fix"],
        resultRows: [["2^31 - 1 (~2.14B)", "Use BIGINT (64-bit -> 9 quintillion)"]],
        appImpact: {
          badge: "Avoid Future Outage",
          severity: "warn",
          detail: "Altering an overflowed INT PK to BIGINT on a multi-billion row table locks production for hours.",
          previewItems: ["Default to BIGINT or UUIDv7 on day one"],
        },
      },
    ]
  ),

  makeLesson(
    "sql-56-data-types",
    9,
    "Data types",
    "schema_tx",
    "finance.shop/exact-money",
    `WITH items AS (
  SELECT 'Notebook' AS title, 14950 AS price_paise, 2 AS qty
  UNION ALL SELECT 'Pen Set', 4925, 3
)
SELECT title,
       price_paise,
       qty,
       price_paise * qty AS total_paise,
       printf('₹%.2f', (price_paise * qty) / 100.0) AS display_inr
FROM items;`,
    [
      {
        tag: "CONCEPT",
        title: "1. Right Types Prevent Rounding Drift, Wrong Sorts & Bloated Rows",
        explanation:
          "Picking strict database types catches garbage at write time: INTEGER/NUMERIC for exact numbers, TIMESTAMPTZ for moments in time, BOOLEAN for flags, TEXT for strings.",
        sql: "-- Good column types:\n-- price_paise INTEGER, rate NUMERIC(5,2), created_at TIMESTAMPTZ, active BOOLEAN",
        runsAs: ["STRICT TYPES", "COMPACT DISK LAYOUT", "EXACT ARITHMETIC"],
        tables: [
          tbl("type_guide", ["use_case", "right_type", "avoid"], [
            ["Money", "INTEGER (paise) or NUMERIC(12,2)", "FLOAT / DOUBLE"],
            ["Timestamps", "TIMESTAMPTZ (UTC)", "TEXT '06/12/2026'"],
            ["Strings", "TEXT / VARCHAR", "Fixed CHAR(255) padding"],
            ["Flags", "BOOLEAN (or 0/1)", "TEXT 'yes'/'Y'/'true'"],
          ], [0, 1]),
        ],
        txEvents: [
          tx("Type Checker", "Validated INTEGER & ISO timestamps on INSERT", "ok"),
        ],
        resultCols: ["title", "price_paise", "qty", "total_paise", "display_inr"],
        resultRows: [
          ["Notebook", "14950", "2", "29900", "₹299.00"],
          ["Pen Set", "4925", "3", "14775", "₹147.75"],
        ],
        appImpact: {
          badge: "Penny-Exact Math",
          severity: "ok",
          detail: "Ledger sums balance to the exact paisa/cent across millions of transactions.",
          previewItems: ["Notebook × 2 = ₹299.00", "Pen Set × 3 = ₹147.75"],
        },
      },
      {
        tag: "WATCH OUT",
        title: "2. Watch Out: FLOAT Money Turns 0.1 + 0.2 Into 0.30000000000000004!",
        explanation:
          "Binary IEEE-754 floats (REAL / FLOAT / DOUBLE) cannot represent base-10 decimals like 0.10 accurately—causing accounting totals to drift by cents and fail equality checks!",
        sql: "SELECT 0.1 + 0.2 = 0.3; -- TRUE in PostgreSQL/MySQL (exact NUMERIC/DECIMAL); FALSE only in IEEE-754 floats (e.g. SQLite / ::float8)!",
        runsAs: ["BINARY FLOAT", "0.1 + 0.2 = 0.30000000000000004", "RECONCILE FAILS!"],
        tables: [
          tbl("float_bug", ["expression", "float_result", "exact_integer_paise"], [
            ["0.10 + 0.20", "0.30000000000000004", "10 + 20 = 30 ✓"],
          ], [0]),
        ],
        txEvents: [
          tx("Billing Job", "Check paid (0.1 + 0.2) == due (0.3)", "error"),
          tx("Float Bug", "Evaluated FALSE -> flagged customer account as underpaid!", "error"),
        ],
        resultCols: ["bug", "fix"],
        resultRows: [["FLOAT 0.1 + 0.2 != 0.3", "Store integer paise/cents OR NUMERIC(12,2)"]],
        appImpact: {
          badge: "Penny Drift Alert",
          severity: "error",
          detail: "Invoice settlement failed due to binary rounding error of 0.00000000000000004!",
          previewItems: ["Never use FLOAT/REAL/DOUBLE for currency"],
        },
      },
      {
        tag: "PATTERN",
        title: "3. Store Exact Minor Units + UTC Timestamps; Format Only at the UI",
        explanation:
          "Keep price_paise as INTEGER (or exact NUMERIC) and timestamps in UTC TIMESTAMPTZ—letting frontend code format '₹299.00' or convert to IST/PST cleanly.",
        sql: "SELECT title, printf('₹%.2f', (price_paise * qty) / 100.0) AS display_inr FROM items;",
        runsAs: ["COMPUTE EXACT INTEGER", "FORMAT AT EDGE"],
        tables: [
          tbl("items", ["title", "price_paise", "qty"], [["Notebook", "14950", "2"], ["Pen Set", "4925", "3"]], [0, 1]),
        ],
        txEvents: [
          tx("DB Engine", "29900 + 14775 = 44675 paise (exact)", "ok"),
          tx("UI Layer", "Formats 44675 -> ₹446.75 for shopper", "ok"),
        ],
        resultCols: ["title", "total_paise", "display_inr"],
        resultRows: [
          ["Notebook", "29900", "₹299.00"],
          ["Pen Set", "14775", "₹147.75"],
        ],
        appImpact: {
          badge: "Audit-Grade Precision",
          severity: "ok",
          detail: "Tax, GST, and payouts balance identically across SQL, Node, and Python.",
          previewItems: ["Exact math inside DB; pretty string at UI"],
        },
      },
    ]
  ),

  makeLesson(
    "sql-57-when-to-denormalize",
    9,
    "When to denormalize",
    "schema_tx",
    "shop.app/invoice-snapshot",
    `WITH products AS (
  SELECT 1 AS id, 'Keyboard' AS title, 2999 AS current_price
), order_items AS (
  SELECT 901 AS order_id, 1 AS product_id, 2499 AS price_paid_snapshot, 1 AS qty
)
SELECT oi.order_id,
       p.title,
       oi.price_paid_snapshot AS invoice_price,
       p.current_price AS live_catalog_price
FROM order_items oi
JOIN products p ON p.id = oi.product_id;`,
    [
      {
        tag: "CONCEPT",
        title: "1. Start Normalized — Denormalize Only for Snapshots or Proven Hot Paths",
        explanation:
          "Normalization prevents drift by storing each fact once. Yet two real-world cases deliberately duplicate a column: (1) historical snapshots (price paid on an invoice), and (2) precomputed counters after benchmarking.",
        sql: "-- Historical snapshot: copy price_paid into order_items at checkout time!",
        runsAs: ["CHECKOUT: COPY CURRENT PRICE", "STORE AS IMMUTABLE SNAPSHOT"],
        tables: [
          tbl("products (live catalog)", ["id", "title", "current_price"], [["1", "Keyboard", "2999"]], [0], "yellow"),
          tbl("order_items (historical)", ["order_id", "product_id", "price_paid_snapshot"], [["901", "1", "2499"]], [0], "cyan"),
        ],
        txEvents: [
          tx("March Order #901", "Bought Keyboard at ₹2,499 -> saved price_paid_snapshot=2499", "ok"),
          tx("April Catalog Edit", "Catalog price raised to ₹2,999 -> March invoice stays ₹2,499!", "ok"),
        ],
        resultCols: ["order_id", "title", "invoice_price", "live_catalog_price"],
        resultRows: [["901", "Keyboard", "2499", "2999"]],
        appImpact: {
          badge: "History Preserved",
          severity: "ok",
          detail: "If order_items hadn't copied the price, raising catalog prices would rewrite last month's customer receipts!",
          previewItems: ["Invoice #901: ₹2,499 | Live Store: ₹2,999"],
        },
      },
      {
        tag: "PATTERN",
        title: "2. Precomputed Counters & Summary Tables for High-Read Feeds",
        explanation:
          "Running COUNT(*) on 5 million comments for every post on a feed page hurts. Storing posts.comment_count (updated atomically in a transaction) makes feed reads instant.",
        sql: "-- Single Tx updates both rows:\n-- INSERT INTO comments ...;\n-- UPDATE posts SET comment_count = comment_count + 1 WHERE id = ?;",
        runsAs: ["BEGIN TX", "INSERT COMMENT", "INC comment_count", "COMMIT"],
        tables: [
          tbl("posts (cached counter)", ["id", "title", "comment_count"], [
            ["1", "Launch Post", "4821"],
          ], [0]),
        ],
        txEvents: [
          tx("Comment Tx", "INSERT comment + UPDATE comment_count = 4821 atomically", "ok"),
          tx("Feed Read", "Reads 4821 directly from posts with ZERO join!", "ok"),
        ],
        resultCols: ["read_latency", "tradeoff"],
        resultRows: [["1.2 ms (vs 140 ms COUNT)", "Slightly slower writes + must keep counter in sync"]],
        appImpact: {
          badge: "Instant Feed Reads",
          severity: "ok",
          detail: "Homepage loads 100× faster when comment counts are maintained atomically.",
          previewItems: ["Pair counter updates inside the same DB transaction"],
        },
      },
      {
        tag: "WATCH OUT",
        title: "3. Watch Out: Premature Denormalization Creates Stale Data Bugs",
        explanation:
          "Copying author_name and author_avatar into 6 unrelated tables 'just in case' before measuring a single slow query guarantees out-of-sync UI profiles and messy repair scripts!",
        callout: "Rule of thumb: Normalize to 3NF first -> add indexes -> measure with EXPLAIN -> denormalize only proven bottlenecks.",
        sql: "-- Stale copies drift whenever updates forget 1 of the 6 duplicated tables!",
        runsAs: ["UNMEASURED OPTIMIZATION", "6 TABLES OUT OF SYNC"],
        tables: [
          tbl("drift_report", ["table_name", "stored_author_name"], [
            ["users", "Asha Rao"],
            ["posts", "Asha Rao"],
            ["comments (missed!)", "Asha K (Stale!)"],
          ], [2]),
        ],
        txEvents: [
          tx("Profile Edit", "Updated users & posts; forgot comments table!", "error"),
          tx("UI Bug", "Asha's old surname still appears on all her comments!", "error"),
        ],
        resultCols: ["golden_rule"],
        resultRows: [["Normalize first -> Index -> Measure -> Denormalize selectively"]],
        appImpact: {
          badge: "Sync Debt Avoided",
          severity: "warn",
          detail: "Only duplicate data when snapshots demand immutability or benchmarks prove an index isn't enough.",
          previewItems: ["Always own one single write path for any cached copy"],
        },
      },
    ]
  ),
];

export const SQL_MODULES_7_TO_9: VisualModule<SqlVisualLesson>[] = [
  {
    moduleNumber: 7,
    title: "07. Indexes & Performance",
    lessons: MODULE_7_LESSONS,
  },
  {
    moduleNumber: 8,
    title: "08. Databases in Real Apps",
    lessons: MODULE_8_LESSONS,
  },
  {
    moduleNumber: 9,
    title: "09. Designing Tables",
    lessons: MODULE_9_LESSONS,
  },
];
