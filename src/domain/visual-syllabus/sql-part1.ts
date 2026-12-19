import type {
  SqlRowConnector,
  SqlStep,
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

function lesson(
  id: string,
  moduleNumber: number,
  title: string,
  appTitle: string,
  sandboxSql: string,
  steps: SqlStep[]
): SqlVisualLesson {
  return {
    kind: "sql",
    id,
    moduleNumber,
    title,
    visualMode: "tables_join",
    appTitle,
    sandboxSql,
    steps,
  };
}

const PRODUCTS_TABLE = (highlightRows?: number[]) =>
  tbl(
    "products",
    ["id", "title", "price", "stock"],
    [
      ["101", "Lab Notebook", "₹149", "18"],
      ["102", "USB-C Cable", "₹299", "0"],
      ["103", "Desk Lamp", "₹799", "7"],
      ["104", "Keycap Puller", "₹180", "14"],
    ],
    highlightRows,
    "yellow"
  );

const MODULE_1_LESSONS: SqlVisualLesson[] = [
  lesson(
    "sql-01-how-apps-talk-to-databases",
    1,
    "How apps talk to databases",
    "campus.store/products",
    `WITH products AS (
  SELECT 101 AS id, 'Lab Notebook' AS title, 149 AS price, 18 AS stock
  UNION ALL SELECT 102, 'USB-C Cable', 299, 0
  UNION ALL SELECT 103, 'Desk Lamp', 799, 7
  UNION ALL SELECT 104, 'Keycap Puller', 180, 14
)
SELECT id, title, price
FROM products
WHERE stock > 0
ORDER BY id;`,
    [
      {
        tag: "CONCEPT",
        title: "1. Your App Asks the Database Using One Clear Sentence",
        explanation:
          "Think of a database like a locked storeroom. Your app never reads raw files on disk—instead it sends one clean SQL request over a ready connection and gets back neat rows for the screen.",
        callout: "SQL lets the database pick and sort the exact data before sending anything to your app.",
        sql: "-- Send one clear request -> get neat rows back\nSELECT id, title, price, stock FROM products;",
        runsAs: ["CONNECT", "FROM products", "PICK 4 columns"],
        tables: [PRODUCTS_TABLE()],
        resultCols: ["id", "title", "price", "stock"],
        resultRows: [
          ["101", "Lab Notebook", "₹149", "18"],
          ["102", "USB-C Cable", "₹299", "0"],
          ["103", "Desk Lamp", "₹799", "7"],
          ["104", "Keycap Puller", "₹180", "14"],
        ],
        appImpact: {
          badge: "All 4 Items Shown",
          severity: "ok",
          detail: "The app screen shows all 4 store items—even the USB-C Cable that has 0 stock.",
          previewItems: ["Lab Notebook · ₹149", "USB-C Cable · Out of stock", "Desk Lamp · ₹799"],
        },
      },
      {
        tag: "QUERY",
        title: "2. Let the Database Filter Rows Before Sending Them",
        explanation:
          "Don't download thousands of items into Java or Python just to throw most away. Add WHERE stock > 0 inside your SQL so only in-stock products travel to your app.",
        callout: "Sending fewer rows makes every page load faster and saves server memory.",
        sql: "SELECT id, title, price\nFROM products\nWHERE stock > 0\nORDER BY id;",
        runsAs: ["FROM products", "KEEP stock > 0", "SORT by id", "SHOW 3 cols"],
        tables: [PRODUCTS_TABLE([0, 2, 3])],
        resultCols: ["id", "title", "price"],
        resultRows: [
          ["101", "Lab Notebook", "₹149"],
          ["103", "Desk Lamp", "₹799"],
          ["104", "Keycap Puller", "₹180"],
        ],
        appImpact: {
          badge: "Only Available Items · 1.4ms",
          severity: "ok",
          detail: "Sold-out items stay behind cleanly—customers only see products they can actually buy.",
          previewItems: ["Lab Notebook · Buy", "Desk Lamp · Buy", "Keycap Puller · Buy"],
        },
      },
      {
        tag: "WATCH OUT",
        title: "3. Watch Out: Opening a Fresh Connection on Every Click",
        explanation:
          "Logging into the database all over again on every button click wastes time. Under heavy traffic, the database hits its open-slot limit and turns new users away.",
        callout: "Reuse open lanes with a connection pool so hundreds of requests share connections smoothly.",
        sql: "-- Mistake: opening a brand new login per HTTP click\nSELECT * FROM products;",
        runsAs: ["NEW LOGIN EVERY TIME", "WAIT IN LINE", "TOO MANY CONNECTIONS!"],
        tables: [PRODUCTS_TABLE()],
        resultCols: ["error"],
        resultRows: [],
        errorMsg: "ERROR: Too many open database connections (100 limit reached)",
        appImpact: {
          badge: "App Crashes (503 Error)",
          severity: "error",
          detail: "Checkout stops working because every user opened a separate locked lane instead of sharing.",
          previewItems: ["Page stalled · Database ran out of slots"],
        },
      },
    ]
  ),

  lesson(
    "sql-02-tables-rows-and-columns",
    1,
    "Tables, rows & columns",
    "campus.edu/student-roster",
    `WITH students AS (
  SELECT 1 AS id, 'Aarav' AS name, 'CSE' AS branch, 8.7 AS cgpa
  UNION ALL SELECT 2, 'Meera', 'ECE', 9.1
  UNION ALL SELECT 3, 'Kabir', 'CSE', 8.2
  UNION ALL SELECT 4, 'Zoya', 'MECH', 8.9
)
SELECT id, name, branch, cgpa
FROM students
WHERE branch = 'CSE';`,
    [
      {
        tag: "CONCEPT",
        title: "1. Columns Define Structure; Rows Hold One Record Each",
        explanation:
          "Think of a table like a strict spreadsheet: columns lock in the field name and data type (integer, text, decimal), while each row represents a single student.",
        callout: "Every row in a relational table carries the exact same set of columns.",
        sql: "SELECT id, name, branch, cgpa FROM students;",
        runsAs: ["FROM students", "SELECT 4 cols"],
        tables: [
          tbl("students", ["id", "name", "branch", "cgpa"], [
            ["1", "Aarav", "CSE", "8.7"],
            ["2", "Meera", "ECE", "9.1"],
            ["3", "Kabir", "CSE", "8.2"],
            ["4", "Zoya", "MECH", "8.9"],
          ]),
        ],
        resultCols: ["id", "name", "branch", "cgpa"],
        resultRows: [
          ["1", "Aarav", "CSE", "8.7"],
          ["2", "Meera", "ECE", "9.1"],
          ["3", "Kabir", "CSE", "8.2"],
          ["4", "Zoya", "MECH", "8.9"],
        ],
        appImpact: {
          badge: "4 Records",
          severity: "ok",
          detail: "Roster table renders 4 student cards with uniform fields.",
          previewItems: ["1 · Aarav (CSE · 8.7)", "2 · Meera (ECE · 9.1)", "3 · Kabir (CSE · 8.2)"],
        },
      },
      {
        tag: "QUERY",
        title: "2. Clean Columns Let You Slice Rows Effortlessly",
        explanation:
          "Because branch and cgpa are saved in their own clean columns, finding every CSE student takes one short, easy-to-read rule.",
        sql: "SELECT id, name, cgpa\nFROM students\nWHERE branch = 'CSE';",
        runsAs: ["FROM students", "WHERE branch = 'CSE'", "SELECT 3 cols"],
        tables: [
          tbl(
            "students",
            ["id", "name", "branch", "cgpa"],
            [
              ["1", "Aarav", "CSE", "8.7"],
              ["2", "Meera", "ECE", "9.1"],
              ["3", "Kabir", "CSE", "8.2"],
              ["4", "Zoya", "MECH", "8.9"],
            ],
            [0, 2]
          ),
        ],
        resultCols: ["id", "name", "cgpa"],
        resultRows: [
          ["1", "Aarav", "8.7"],
          ["3", "Kabir", "8.2"],
        ],
        appImpact: {
          badge: "2 CSE Students",
          severity: "ok",
          detail: "Department filter cleanly shows only Computer Science students.",
          previewItems: ["Aarav · CGPA 8.7", "Kabir · CGPA 8.2"],
        },
      },
      {
        tag: "WATCH OUT",
        title: "3. Watch Out: Mixing Many Facts Into One Cell",
        explanation:
          "Squeezing 'CSE | 8.7 | Hostel-B' into one messy text column breaks number sorting and makes searches match the wrong students.",
        callout: "Keep one simple fact per column (branch in one column, CGPA in another) so searching stays fast and accurate.",
        sql: "-- Bad schema: WHERE profile_blob LIKE '%CSE%' mixes branch & dorm names!",
        runsAs: ["FULL TABLE SCAN", "STRING PARSE FAIL"],
        tables: [
          tbl(
            "bad_students",
            ["id", "profile_blob"],
            [
              ["1", "Aarav | CSE | 8.7"],
              ["2", "Meera | ECE | Hostel-CSE-Wing"],
            ],
            [1]
          ),
        ],
        resultCols: ["id", "profile_blob"],
        resultRows: [
          ["1", "Aarav | CSE | 8.7"],
          ["2", "Meera | ECE | Hostel-CSE-Wing"],
        ],
        appImpact: {
          badge: "False Match Bug",
          severity: "warn",
          detail: "ECE student Meera matched CSE filter because her hostel name contained 'CSE'!",
          previewItems: ["Meera falsely placed in CSE list"],
        },
      },
    ]
  ),

  lesson(
    "sql-03-select",
    1,
    "SELECT",
    "shop.app/cart-summary",
    `WITH cart_items AS (
  SELECT 1 AS id, 'Mechanical Keyboard' AS title, 2400 AS price, 1 AS qty, 1300 AS supplier_cost
  UNION ALL SELECT 2, 'Keycap Puller', 180, 2, 70
  UNION ALL SELECT 3, 'Coiled USB Cable', 650, 1, 290
)
SELECT title, price, qty, price * qty AS line_total
FROM cart_items
ORDER BY line_total DESC;`,
    [
      {
        tag: "CONCEPT",
        title: "1. Pick Only the Columns Your Screen Needs",
        explanation:
          "SELECT picks only the exact columns your screen needs, leaving private database columns (like supplier_cost) safely behind.",
        sql: "SELECT title, price, qty FROM cart_items;",
        runsAs: ["FROM cart_items", "SELECT 3 cols"],
        tables: [
          tbl("cart_items", ["id", "title", "price", "qty", "supplier_cost"], [
            ["1", "Mech Keyboard", "2400", "1", "1300"],
            ["2", "Keycap Puller", "180", "2", "70"],
            ["3", "Coiled Cable", "650", "1", "290"],
          ]),
        ],
        resultCols: ["title", "price", "qty"],
        resultRows: [
          ["Mech Keyboard", "2400", "1"],
          ["Keycap Puller", "180", "2"],
          ["Coiled Cable", "650", "1"],
        ],
        appImpact: {
          badge: "Safe Projection",
          severity: "ok",
          detail: "Internal wholesale margin never leaks into the customer JSON response.",
          previewItems: ["Mech Keyboard × 1", "Keycap Puller × 2", "Coiled Cable × 1"],
        },
      },
      {
        tag: "QUERY",
        title: "2. Compute Derived Values and Rename With AS",
        explanation:
          "SELECT can also run arithmetic or string expressions per row and label the output with AS so frontend components get clean keys.",
        callout: "Using AS gives computed columns predictable names across Postgres, MySQL, and SQLite.",
        sql: "SELECT title,\n       price * qty AS line_total\nFROM cart_items;",
        runsAs: ["FROM cart_items", "COMPUTE price * qty", "ALIAS line_total"],
        tables: [
          tbl(
            "cart_items",
            ["id", "title", "price", "qty"],
            [
              ["1", "Mech Keyboard", "2400", "1"],
              ["2", "Keycap Puller", "180", "2"],
              ["3", "Coiled Cable", "650", "1"],
            ],
            [0, 1, 2]
          ),
        ],
        resultCols: ["title", "line_total"],
        resultRows: [
          ["Mech Keyboard", "2400"],
          ["Keycap Puller", "360"],
          ["Coiled Cable", "650"],
        ],
        appImpact: {
          badge: "Calculated Live",
          severity: "ok",
          detail: "Cart drawer receives pre-multiplied line_total values directly from SQL.",
          previewItems: ["Mech Keyboard · ₹2,400", "Keycap Puller · ₹360", "Coiled Cable · ₹650"],
        },
      },
      {
        tag: "WATCH OUT",
        title: "3. Watch Out: SELECT * in Production Endpoints",
        explanation:
          "SELECT * pulls large blobs, sensitive columns like supplier_cost or password_hash, and skips covering-index optimizations.",
        sql: "SELECT * FROM cart_items;",
        runsAs: ["FROM cart_items", "SELECT ALL 5 COLS"],
        tables: [
          tbl(
            "cart_items",
            ["id", "title", "price", "qty", "supplier_cost"],
            [
              ["1", "Mech Keyboard", "2400", "1", "1300"],
              ["2", "Keycap Puller", "180", "2", "70"],
            ],
            [0, 1]
          ),
        ],
        resultCols: ["id", "title", "price", "qty", "supplier_cost"],
        resultRows: [
          ["1", "Mech Keyboard", "2400", "1", "1300"],
          ["2", "Keycap Puller", "180", "2", "70"],
        ],
        appImpact: {
          badge: "Data Leak Risk",
          severity: "warn",
          detail: "supplier_cost accidentally shipped inside public /api/cart payload!",
          previewItems: ["Exposed column: supplier_cost = 1300"],
        },
      },
    ]
  ),

  lesson(
    "sql-04-filtering-with-where",
    1,
    "Filtering with WHERE",
    "shop.app/admin/orders",
    `WITH orders AS (
  SELECT 10 AS id, 'Diya' AS customer, 'paid' AS status, 1200 AS total
  UNION ALL SELECT 11, 'Rohan', 'paid', 150
  UNION ALL SELECT 12, 'Zara', 'shipped', 1400
  UNION ALL SELECT 13, 'Vikram', 'cancelled', 900
)
SELECT id, customer, status, total
FROM orders
WHERE (status = 'paid' OR status = 'shipped')
  AND total >= 500;`,
    [
      {
        tag: "CONCEPT",
        title: "1. WHERE Tests Each Row Before SELECT Outputs Anything",
        explanation:
          "Every row passes through the WHERE filter one by one. Only rows whose expression evaluates to TRUE move forward to SELECT.",
        sql: "SELECT id, customer, status, total FROM orders;",
        runsAs: ["FROM orders", "SELECT ALL 4 ROWS"],
        tables: [
          tbl("orders", ["id", "customer", "status", "total"], [
            ["10", "Diya", "paid", "1200"],
            ["11", "Rohan", "paid", "150"],
            ["12", "Zara", "shipped", "1400"],
            ["13", "Vikram", "cancelled", "900"],
          ]),
        ],
        resultCols: ["id", "customer", "status", "total"],
        resultRows: [
          ["10", "Diya", "paid", "1200"],
          ["11", "Rohan", "paid", "150"],
          ["12", "Zara", "shipped", "1400"],
          ["13", "Vikram", "cancelled", "900"],
        ],
        appImpact: {
          badge: "Unfiltered · 4 Rows",
          severity: "ok",
          detail: "Shows paid, tiny, shipped, and cancelled orders mixed together.",
          previewItems: ["Diya · paid · ₹1200", "Rohan · paid · ₹150", "Vikram · cancelled"],
        },
      },
      {
        tag: "QUERY",
        title: "2. Combine Conditions With IN, BETWEEN, and Parentheses",
        explanation:
          "Find fulfilled orders worth ₹500 or more using IN ('paid', 'shipped') and AND total >= 500.",
        callout: "IN ('paid', 'shipped') is cleaner and safer than chaining loose OR clauses.",
        sql: "SELECT id, customer, status, total\nFROM orders\nWHERE status IN ('paid', 'shipped')\n  AND total >= 500;",
        runsAs: ["FROM orders", "WHERE status IN (...) AND total >= 500", "SELECT 4 cols"],
        tables: [
          tbl(
            "orders",
            ["id", "customer", "status", "total"],
            [
              ["10", "Diya", "paid", "1200"],
              ["11", "Rohan", "paid", "150"],
              ["12", "Zara", "shipped", "1400"],
              ["13", "Vikram", "cancelled", "900"],
            ],
            [0, 2]
          ),
        ],
        resultCols: ["id", "customer", "status", "total"],
        resultRows: [
          ["10", "Diya", "paid", "1200"],
          ["12", "Zara", "shipped", "1400"],
        ],
        appImpact: {
          badge: "2 Priority Orders",
          severity: "ok",
          detail: "Dispatch screen hides tiny ₹150 orders and cancelled orders.",
          previewItems: ["#10 Diya · ₹1200 (paid)", "#12 Zara · ₹1400 (shipped)"],
        },
      },
      {
        tag: "WATCH OUT",
        title: "3. Watch Out: AND Binds Tighter Than OR",
        explanation:
          "Writing status = 'paid' OR status = 'shipped' AND total >= 500 parses as status = 'paid' OR (status = 'shipped' AND total >= 500)—so Rohan's ₹150 order leaks right through!",
        callout: "Always wrap OR groups in parentheses when mixing AND and OR.",
        sql: "SELECT id, customer, status, total\nFROM orders\nWHERE status = 'paid'\n   OR status = 'shipped' AND total >= 500;",
        runsAs: ["FROM orders", "WHERE paid OR (shipped AND >= 500)", "SELECT"],
        tables: [
          tbl(
            "orders",
            ["id", "customer", "status", "total"],
            [
              ["10", "Diya", "paid", "1200"],
              ["11", "Rohan", "paid", "150"],
              ["12", "Zara", "shipped", "1400"],
              ["13", "Vikram", "cancelled", "900"],
            ],
            [0, 1, 2]
          ),
        ],
        resultCols: ["id", "customer", "status", "total"],
        resultRows: [
          ["10", "Diya", "paid", "1200"],
          ["11", "Rohan", "paid", "150"],
          ["12", "Zara", "shipped", "1400"],
        ],
        appImpact: {
          badge: "Filter Bug · Small Order Included",
          severity: "warn",
          detail: "Free express shipping badge wrongly applied to Rohan's ₹150 order!",
          previewItems: ["#11 Rohan · ₹150 slipped past ₹500 rule"],
        },
      },
    ]
  ),

  lesson(
    "sql-05-order-by-and-limit",
    1,
    "ORDER BY & LIMIT",
    "contest.edu/leaderboard",
    `WITH submissions AS (
  SELECT 1 AS id, 'Ananya' AS student, 95 AS score, '09:10' AS submitted_at
  UNION ALL SELECT 2, 'Dev', 98, '09:15'
  UNION ALL SELECT 3, 'Isha', 95, '09:05'
  UNION ALL SELECT 4, 'Sam', 82, '09:20'
)
SELECT id, student, score, submitted_at
FROM submissions
ORDER BY score DESC, submitted_at ASC, id ASC
LIMIT 3;`,
    [
      {
        tag: "CONCEPT",
        title: "1. Tables Have Zero Guaranteed Storage Order",
        explanation:
          "A relational table is an unordered bag of rows. Updates or page compaction can scramble physical order anytime, so never assume rows return in insertion order.",
        sql: "SELECT id, student, score, submitted_at FROM submissions;",
        runsAs: ["FROM submissions", "NO SORT", "SELECT"],
        tables: [
          tbl("submissions", ["id", "student", "score", "submitted_at"], [
            ["1", "Ananya", "95", "09:10"],
            ["2", "Dev", "98", "09:15"],
            ["3", "Isha", "95", "09:05"],
            ["4", "Sam", "82", "09:20"],
          ]),
        ],
        resultCols: ["id", "student", "score", "submitted_at"],
        resultRows: [
          ["1", "Ananya", "95", "09:10"],
          ["2", "Dev", "98", "09:15"],
          ["3", "Isha", "95", "09:05"],
          ["4", "Sam", "82", "09:20"],
        ],
        appImpact: {
          badge: "Unsorted List",
          severity: "ok",
          detail: "95 appears before 98—leaderboard looks broken without ORDER BY.",
          previewItems: ["#1 Ananya (95)", "#2 Dev (98)", "#3 Isha (95)"],
        },
      },
      {
        tag: "QUERY",
        title: "2. Sort High-to-Low With a Deterministic Tie-Breaker",
        explanation:
          "Sort primarily by score DESC, then break 95-point ties by earliest submitted_at ASC, and finally cut off at LIMIT 3.",
        callout: "Adding a unique final column like id ASC prevents rows jumping between refreshes.",
        sql: "SELECT student, score, submitted_at\nFROM submissions\nORDER BY score DESC, submitted_at ASC, id ASC\nLIMIT 3;",
        runsAs: ["FROM submissions", "ORDER BY score DESC, submitted_at ASC", "LIMIT 3"],
        tables: [
          tbl(
            "submissions",
            ["id", "student", "score", "submitted_at"],
            [
              ["1", "Ananya", "95", "09:10"],
              ["2", "Dev", "98", "09:15"],
              ["3", "Isha", "95", "09:05"],
              ["4", "Sam", "82", "09:20"],
            ],
            [1, 2, 0]
          ),
        ],
        resultCols: ["student", "score", "submitted_at"],
        resultRows: [
          ["Dev", "98", "09:15"],
          ["Isha", "95", "09:05"],
          ["Ananya", "95", "09:10"],
        ],
        appImpact: {
          badge: "Top 3 Podium",
          severity: "ok",
          detail: "Isha beats Ananya for 2nd place because she submitted 5 minutes earlier.",
          previewItems: ["1st: Dev (98)", "2nd: Isha (95 · 09:05)", "3rd: Ananya (95 · 09:10)"],
        },
      },
      {
        tag: "WATCH OUT",
        title: "3. Watch Out: LIMIT Without ORDER BY Is Random",
        explanation:
          "Running LIMIT 2 without ORDER BY picks whichever 2 rows the storage engine bumps into first—never ship top-N widgets or pagination without explicit ORDER BY.",
        sql: "SELECT student, score FROM submissions LIMIT 2;",
        runsAs: ["FROM submissions", "LIMIT 2 (ARBITRARY!)"],
        tables: [
          tbl(
            "submissions",
            ["id", "student", "score", "submitted_at"],
            [
              ["1", "Ananya", "95", "09:10"],
              ["2", "Dev", "98", "09:15"],
              ["3", "Isha", "95", "09:05"],
              ["4", "Sam", "82", "09:20"],
            ],
            [0, 3]
          ),
        ],
        resultCols: ["student", "score"],
        resultRows: [
          ["Ananya", "95"],
          ["Sam", "82"],
        ],
        appImpact: {
          badge: "Unstable Top-2",
          severity: "warn",
          detail: "82-scorer Sam appeared on the homepage widget while 98-scorer Dev disappeared!",
          previewItems: ["Sam (82) shown as top student!"],
        },
      },
    ]
  ),

  lesson(
    "sql-06-distinct",
    1,
    "DISTINCT",
    "shop.app/city-dropdown",
    `WITH orders AS (
  SELECT 1 AS id, 201 AS customer_id, 'Pune' AS city, 'delivered' AS status
  UNION ALL SELECT 2, 202, 'Bengaluru', 'delivered'
  UNION ALL SELECT 3, 201, 'Pune', 'delivered'
  UNION ALL SELECT 4, 203, 'Jaipur', 'cancelled'
)
SELECT DISTINCT city
FROM orders
WHERE status = 'delivered'
ORDER BY city;`,
    [
      {
        tag: "CONCEPT",
        title: "1. Raw Tables Repeat Values Across Rows",
        explanation:
          "Multiple orders come from the same city. Feeding raw rows straight into a UI filter dropdown creates duplicate options like Pune, Pune.",
        sql: "SELECT city FROM orders WHERE status = 'delivered';",
        runsAs: ["FROM orders", "WHERE status = 'delivered'", "SELECT city"],
        tables: [
          tbl(
            "orders",
            ["id", "customer_id", "city", "status"],
            [
              ["1", "201", "Pune", "delivered"],
              ["2", "202", "Bengaluru", "delivered"],
              ["3", "201", "Pune", "delivered"],
              ["4", "203", "Jaipur", "cancelled"],
            ],
            [0, 1, 2]
          ),
        ],
        resultCols: ["city"],
        resultRows: [["Pune"], ["Bengaluru"], ["Pune"]],
        appImpact: {
          badge: "Duplicate Dropdown",
          severity: "warn",
          detail: "Filter menu lists 'Pune' twice for customers.",
          previewItems: ["Option 1: Pune", "Option 2: Bengaluru", "Option 3: Pune (Duplicate!)"],
        },
      },
      {
        tag: "QUERY",
        title: "2. DISTINCT Removes Duplicate Output Rows",
        explanation:
          "Adding DISTINCT deduplicates the final projected column set—returning each unique delivered city exactly once.",
        sql: "SELECT DISTINCT city\nFROM orders\nWHERE status = 'delivered'\nORDER BY city;",
        runsAs: ["FROM orders", "WHERE delivered", "SELECT city", "DISTINCT", "ORDER BY"],
        tables: [
          tbl(
            "orders",
            ["id", "customer_id", "city", "status"],
            [
              ["1", "201", "Pune", "delivered"],
              ["2", "202", "Bengaluru", "delivered"],
              ["3", "201", "Pune", "delivered"],
              ["4", "203", "Jaipur", "cancelled"],
            ],
            [0, 1]
          ),
        ],
        resultCols: ["city"],
        resultRows: [["Bengaluru"], ["Pune"]],
        appImpact: {
          badge: "Clean 2 Cities",
          severity: "ok",
          detail: "City dropdown shows sorted, unique options.",
          previewItems: ["Bengaluru", "Pune"],
        },
      },
      {
        tag: "WATCH OUT",
        title: "3. Watch Out: DISTINCT Applies to Every Selected Column",
        explanation:
          "DISTINCT is NOT a function for the first column—SELECT DISTINCT city, id keeps both Pune rows because (Pune, 1) and (Pune, 3) differ!",
        callout: "Never slap DISTINCT onto a broken JOIN query to hide duplicate rows—fix the join key instead.",
        sql: "SELECT DISTINCT city, id FROM orders WHERE status = 'delivered';",
        runsAs: ["FROM orders", "WHERE delivered", "DISTINCT (city, id)"],
        tables: [
          tbl(
            "orders",
            ["id", "customer_id", "city", "status"],
            [
              ["1", "201", "Pune", "delivered"],
              ["2", "202", "Bengaluru", "delivered"],
              ["3", "201", "Pune", "delivered"],
            ],
            [0, 1, 2]
          ),
        ],
        resultCols: ["city", "id"],
        resultRows: [
          ["Pune", "1"],
          ["Bengaluru", "2"],
          ["Pune", "3"],
        ],
        appImpact: {
          badge: "Duplicates Returned",
          severity: "warn",
          detail: "Including id defeated DISTINCT on city—Pune appeared twice again!",
          previewItems: ["Pune (#1)", "Bengaluru (#2)", "Pune (#3)"],
        },
      },
    ]
  ),

  lesson(
    "sql-07-null",
    1,
    "NULL",
    "crm.app/user-tiers",
    `WITH users AS (
  SELECT 1 AS id, 'Neha' AS name, 'VIP' AS tier, NULL AS phone
  UNION ALL SELECT 2, 'Arjun', 'FREE', '9876500011'
  UNION ALL SELECT 3, 'Kiran', NULL, NULL
)
SELECT id,
       name,
       COALESCE(tier, 'UNASSIGNED') AS safe_tier,
       COALESCE(phone, 'Not provided') AS safe_phone
FROM users
WHERE tier IS NULL OR tier != 'VIP';`,
    [
      {
        tag: "CONCEPT",
        title: "1. NULL Means Unknown — Not Zero or Empty String",
        explanation:
          "NULL represents an absent or unknown value. Comparing anything to NULL with = or != evaluates to UNKNOWN (falsy in WHERE), not TRUE or FALSE.",
        sql: "SELECT id, name, tier, phone FROM users;",
        runsAs: ["FROM users", "SELECT 4 cols"],
        tables: [
          tbl(
            "users",
            ["id", "name", "tier", "phone"],
            [
              ["1", "Neha", "VIP", "NULL"],
              ["2", "Arjun", "FREE", "9876500011"],
              ["3", "Kiran", "NULL", "NULL"],
            ],
            [2]
          ),
        ],
        resultCols: ["id", "name", "tier", "phone"],
        resultRows: [
          ["1", "Neha", "VIP", "NULL"],
          ["2", "Arjun", "FREE", "9876500011"],
          ["3", "Kiran", "NULL", "NULL"],
        ],
        appImpact: {
          badge: "Missing Fields",
          severity: "ok",
          detail: "Kiran has no tier assigned yet and no phone saved.",
          previewItems: ["Neha · VIP", "Arjun · FREE", "Kiran · tier: NULL"],
        },
      },
      {
        tag: "WATCH OUT",
        title: "2. Watch Out: WHERE tier != 'VIP' Drops NULL Rows!",
        explanation:
          "For Kiran, evaluating NULL != 'VIP' returns UNKNOWN, so WHERE throws Kiran away! New signups without a tier vanish from non-VIP promo lists.",
        callout: "SQL uses 3-valued logic: TRUE, FALSE, and UNKNOWN. WHERE only keeps TRUE.",
        sql: "SELECT id, name, tier FROM users WHERE tier != 'VIP';",
        runsAs: ["FROM users", "WHERE tier != 'VIP' (DROPS NULL!)", "SELECT"],
        tables: [
          tbl(
            "users",
            ["id", "name", "tier", "phone"],
            [
              ["1", "Neha", "VIP", "NULL"],
              ["2", "Arjun", "FREE", "9876500011"],
              ["3", "Kiran", "NULL", "NULL"],
            ],
            [1]
          ),
        ],
        resultCols: ["id", "name", "tier"],
        resultRows: [["2", "Arjun", "FREE"]],
        appImpact: {
          badge: "Missing User · Kiran Lost",
          severity: "warn",
          detail: "Kiran didn't receive the onboarding campaign because her tier was NULL.",
          previewItems: ["Arjun included", "Kiran silently skipped!"],
        },
      },
      {
        tag: "QUERY",
        title: "3. Use IS NULL and COALESCE for Safe Defaults",
        explanation:
          "Always test missing values with IS NULL / IS NOT NULL (or IS DISTINCT FROM), and wrap nullable display fields with COALESCE(col, fallback).",
        sql: "SELECT id, name,\n       COALESCE(tier, 'UNASSIGNED') AS safe_tier,\n       COALESCE(phone, 'Not provided') AS safe_phone\nFROM users\nWHERE tier IS NULL OR tier != 'VIP';",
        runsAs: ["FROM users", "WHERE tier IS NULL OR != 'VIP'", "COALESCE(...)", "SELECT"],
        tables: [
          tbl(
            "users",
            ["id", "name", "tier", "phone"],
            [
              ["1", "Neha", "VIP", "NULL"],
              ["2", "Arjun", "FREE", "9876500011"],
              ["3", "Kiran", "NULL", "NULL"],
            ],
            [1, 2]
          ),
        ],
        resultCols: ["id", "name", "safe_tier", "safe_phone"],
        resultRows: [
          ["2", "Arjun", "FREE", "9876500011"],
          ["3", "Kiran", "UNASSIGNED", "Not provided"],
        ],
        appImpact: {
          badge: "Safe Fallbacks",
          severity: "ok",
          detail: "Kiran is included cleanly and the UI prints 'Not provided' instead of blank.",
          previewItems: ["Arjun · FREE · 9876500011", "Kiran · UNASSIGNED · Not provided"],
        },
      },
    ]
  ),

  lesson(
    "sql-08-case",
    1,
    "CASE",
    "admin.shop/order-badges",
    `WITH orders AS (
  SELECT 1 AS id, 3200 AS amount, 'urgent' AS priority
  UNION ALL SELECT 2, 950, 'normal'
  UNION ALL SELECT 3, 250, 'low'
)
SELECT id,
       amount,
       CASE
         WHEN amount >= 2000 THEN 'Priority'
         WHEN amount >= 500 THEN 'Standard'
         ELSE 'Small'
       END AS size_tier
FROM orders
ORDER BY CASE priority WHEN 'urgent' THEN 1 WHEN 'normal' THEN 2 ELSE 3 END;`,
    [
      {
        tag: "CONCEPT",
        title: "1. Translate Raw Numbers Into Clear Labels With CASE",
        explanation:
          "CASE works like an inline if / else-if chain inside SQL—mapping raw numbers or status codes into UI badges without extra backend formatting code.",
        sql: "SELECT id, amount, priority FROM orders;",
        runsAs: ["FROM orders", "SELECT 3 cols"],
        tables: [
          tbl("orders", ["id", "amount", "priority"], [
            ["1", "3200", "urgent"],
            ["2", "950", "normal"],
            ["3", "250", "low"],
          ]),
        ],
        resultCols: ["id", "amount", "priority"],
        resultRows: [
          ["1", "3200", "urgent"],
          ["2", "950", "normal"],
          ["3", "250", "low"],
        ],
        appImpact: {
          badge: "Raw Values",
          severity: "ok",
          detail: "Ops team sees raw numbers without delivery tier labels.",
          previewItems: ["#1 · 3200", "#2 · 950", "#3 · 250"],
        },
      },
      {
        tag: "QUERY",
        title: "2. Evaluate Highest Thresholds First + Always Include ELSE",
        explanation:
          "SQL stops at the very first WHEN branch that matches. Put >= 2000 before >= 500 and add ELSE 'Small' so nothing falls through as NULL.",
        sql: "SELECT id, amount,\n  CASE\n    WHEN amount >= 2000 THEN 'Priority'\n    WHEN amount >= 500 THEN 'Standard'\n    ELSE 'Small'\n  END AS size_tier\nFROM orders;",
        runsAs: ["FROM orders", "EVAL CASE WHEN ...", "SELECT"],
        tables: [
          tbl(
            "orders",
            ["id", "amount", "priority"],
            [
              ["1", "3200", "urgent"],
              ["2", "950", "normal"],
              ["3", "250", "low"],
            ],
            [0, 1, 2]
          ),
        ],
        resultCols: ["id", "amount", "size_tier"],
        resultRows: [
          ["1", "3200", "Priority"],
          ["2", "950", "Standard"],
          ["3", "250", "Small"],
        ],
        appImpact: {
          badge: "Tiered Badges",
          severity: "ok",
          detail: "Warehouse UI paints Priority, Standard, and Small chips automatically.",
          previewItems: ["#1 · Priority", "#2 · Standard", "#3 · Small"],
        },
      },
      {
        tag: "PATTERN",
        title: "3. Custom Business Sorting Inside ORDER BY",
        explanation:
          "Alphabetical sorting puts 'low' before 'normal' and 'urgent'! Use CASE inside ORDER BY to enforce domain priority order.",
        sql: "SELECT id, priority, amount\nFROM orders\nORDER BY CASE priority\n  WHEN 'urgent' THEN 1\n  WHEN 'normal' THEN 2\n  ELSE 3\nEND;",
        runsAs: ["FROM orders", "ORDER BY CASE ...", "SELECT"],
        tables: [
          tbl(
            "orders",
            ["id", "amount", "priority"],
            [
              ["1", "3200", "urgent"],
              ["2", "950", "normal"],
              ["3", "250", "low"],
            ],
            [0]
          ),
        ],
        resultCols: ["id", "priority", "amount"],
        resultRows: [
          ["1", "urgent", "3200"],
          ["2", "normal", "950"],
          ["3", "low", "250"],
        ],
        appImpact: {
          badge: "Urgent Pinned Top",
          severity: "ok",
          detail: "Fulfillment queue places urgent tickets first regardless of spelling.",
          previewItems: ["1st: urgent (#1)", "2nd: normal (#2)", "3rd: low (#3)"],
        },
      },
      {
        tag: "WATCH OUT",
        title: "4. Watch Out: Putting Broader WHEN Before Narrower WHEN",
        explanation:
          "If WHEN amount >= 500 comes before WHEN amount >= 2000, the ₹3200 order matches >= 500 immediately and gets mislabeled 'Standard'!",
        sql: "SELECT id, amount,\n  CASE WHEN amount >= 500 THEN 'Standard'\n       WHEN amount >= 2000 THEN 'Priority' END AS tier\nFROM orders;",
        runsAs: ["FROM orders", "SHORT-CIRCUIT AT >= 500", "WRONG TIER"],
        tables: [
          tbl(
            "orders",
            ["id", "amount", "priority"],
            [
              ["1", "3200", "urgent"],
              ["2", "950", "normal"],
              ["3", "250", "low"],
            ],
            [0, 2]
          ),
        ],
        resultCols: ["id", "amount", "tier"],
        resultRows: [
          ["1", "3200", "Standard"],
          ["2", "950", "Standard"],
          ["3", "250", "NULL"],
        ],
        appImpact: {
          badge: "Label & NULL Bug",
          severity: "warn",
          detail: "₹3200 order lost Priority status and ₹250 became NULL without ELSE.",
          previewItems: ["#1 -> Standard (Wrong!)", "#3 -> NULL (Missing ELSE!)"],
        },
      },
    ]
  ),
];

const CUSTOMERS_JOIN_TBL = (highlightRows?: number[]) =>
  tbl(
    "customers",
    ["id", "name"],
    [
      ["1", "Asha"],
      ["2", "Bilal"],
      ["3", "Chitra"],
    ],
    highlightRows,
    "yellow"
  );

const ORDERS_JOIN_TBL = (highlightRows?: number[]) =>
  tbl(
    "orders",
    ["order_id", "customer_id", "total"],
    [
      ["501", "1", "₹799"],
      ["502", "2", "₹1299"],
    ],
    highlightRows,
    "cyan"
  );

const MODULE_2_LESSONS: SqlVisualLesson[] = [
  lesson(
    "sql-09-keys-and-relationships",
    2,
    "Keys & relationships",
    "campus.edu/enrollments",
    `WITH students AS (
  SELECT 1 AS id, 'Riya S' AS name
  UNION ALL SELECT 2, 'Riya K'
  UNION ALL SELECT 3, 'Om'
), enrollments AS (
  SELECT 10 AS eid, 1 AS student_id, 'CS201' AS course_code
  UNION ALL SELECT 11, 2, 'MA102'
)
SELECT s.id, s.name, e.course_code
FROM students s
INNER JOIN enrollments e ON e.student_id = s.id
ORDER BY s.id;`,
    [
      {
        tag: "CONCEPT",
        title: "1. Primary Keys & Foreign Keys Connect Separate Tables",
        explanation:
          "Instead of repeating a student's name and email on every course row, enrollments stores only student_id pointing back to students.id.",
        sql: "SELECT id, name FROM students;\nSELECT eid, student_id, course_code FROM enrollments;",
        runsAs: ["FROM students", "FROM enrollments"],
        tables: [
          tbl(
            "students (PK: id)",
            ["id", "name"],
            [
              ["1", "Riya S"],
              ["2", "Riya K"],
              ["3", "Om"],
            ],
            [0, 1],
            "yellow"
          ),
          tbl(
            "enrollments (FK: student_id)",
            ["eid", "student_id", "course_code"],
            [
              ["10", "1", "CS201"],
              ["11", "2", "MA102"],
            ],
            [0, 1],
            "cyan"
          ),
        ],
        connectors: [link(0, 0), link(1, 1)],
        resultCols: ["students", "enrollments"],
        resultRows: [["3 students", "2 enrollments"]],
        appImpact: {
          badge: "Linked by ID",
          severity: "ok",
          detail: "Two students named Riya stay completely distinct because IDs 1 and 2 never collide.",
          previewItems: ["student_id 1 -> Riya S", "student_id 2 -> Riya K"],
        },
      },
      {
        tag: "QUERY",
        title: "2. Follow the Foreign Key Bridge With JOIN ... ON",
        explanation:
          "Joining e.student_id = s.id pairs each enrollment row with the exact matching student record.",
        sql: "SELECT s.id, s.name, e.course_code\nFROM students s\nJOIN enrollments e ON e.student_id = s.id;",
        runsAs: ["FROM students s", "JOIN enrollments e", "ON e.student_id = s.id", "SELECT"],
        tables: [
          tbl(
            "students",
            ["id", "name"],
            [
              ["1", "Riya S"],
              ["2", "Riya K"],
              ["3", "Om"],
            ],
            [0, 1],
            "yellow"
          ),
          tbl(
            "enrollments",
            ["eid", "student_id", "course_code"],
            [
              ["10", "1", "CS201"],
              ["11", "2", "MA102"],
            ],
            [0, 1],
            "cyan"
          ),
        ],
        connectors: [link(0, 0), link(1, 1)],
        resultCols: ["id", "name", "course_code"],
        resultRows: [
          ["1", "Riya S", "CS201"],
          ["2", "Riya K", "MA102"],
        ],
        appImpact: {
          badge: "Exact 1:1 Match",
          severity: "ok",
          detail: "Advisor dashboard prints accurate course rosters per student.",
          previewItems: ["Riya S -> CS201", "Riya K -> MA102"],
        },
      },
      {
        tag: "WATCH OUT",
        title: "3. Watch Out: Joining on Display Names Instead of Keys",
        explanation:
          "If a table joined on first_name = 'Riya' instead of numeric ID, both Riyas would cross-match into fake enrollments!",
        sql: "-- Trap: joining on non-unique display column",
        runsAs: ["JOIN ON first_name", "FALSE CROSS-MATCH"],
        tables: [
          tbl(
            "students",
            ["id", "first_name"],
            [
              ["1", "Riya"],
              ["2", "Riya"],
            ],
            [0, 1],
            "yellow"
          ),
          tbl(
            "enrollments",
            ["eid", "first_name", "course_code"],
            [
              ["10", "Riya", "CS201"],
              ["11", "Riya", "MA102"],
            ],
            [0, 1],
            "cyan"
          ),
        ],
        connectors: [link(0, 0, false), link(0, 1, false), link(1, 0, false), link(1, 1, false)],
        resultCols: ["id", "first_name", "course_code"],
        resultRows: [
          ["1", "Riya", "CS201"],
          ["1", "Riya", "MA102 (Wrong!)"],
          ["2", "Riya", "CS201 (Wrong!)"],
          ["2", "Riya", "MA102"],
        ],
        appImpact: {
          badge: "Duplicate Roster Bug",
          severity: "error",
          detail: "Both Riyas accidentally got billed and enrolled in each other's classes.",
          previewItems: ["4 corrupted rows instead of 2!"],
        },
      },
    ]
  ),

  lesson(
    "sql-10-inner-join",
    2,
    "INNER JOIN",
    "shop.app/paid-orders",
    `WITH customers AS (
  SELECT 1 AS id, 'Asha' AS name
  UNION ALL SELECT 2, 'Bilal'
  UNION ALL SELECT 3, 'Chitra'
), orders AS (
  SELECT 501 AS order_id, 1 AS customer_id, 799 AS total
  UNION ALL SELECT 502, 2, 1299
)
SELECT c.name, o.order_id, o.total
FROM customers c
INNER JOIN orders o ON o.customer_id = c.id
ORDER BY o.order_id;`,
    [
      {
        tag: "CONCEPT",
        title: "1. Two Tables: One Customer Has Zero Orders Yet",
        explanation:
          "Asha and Bilal have placed orders, while Chitra (#3) just signed up and has no row in orders yet.",
        sql: "SELECT * FROM customers;\nSELECT * FROM orders;",
        runsAs: ["FROM customers", "FROM orders"],
        tables: [CUSTOMERS_JOIN_TBL([2]), ORDERS_JOIN_TBL()],
        connectors: [link(0, 0), link(1, 1)],
        resultCols: ["table", "rows"],
        resultRows: [
          ["customers", "3 (Chitra has 0 orders)"],
          ["orders", "2"],
        ],
        appImpact: {
          badge: "Unjoined State",
          severity: "ok",
          detail: "Notice Chitra (#3) has no outgoing connector to orders.",
          previewItems: ["Asha -> #501", "Bilal -> #502", "Chitra -> (no order)"],
        },
      },
      {
        tag: "QUERY",
        title: "2. INNER JOIN Keeps Only Matching Pairs",
        explanation:
          "INNER JOIN outputs a row only when c.id = o.customer_id matches on BOTH sides. Matched rows survive; Chitra is excluded.",
        callout: "Plain JOIN without a keyword always means INNER JOIN in SQL.",
        sql: "SELECT c.name, o.order_id, o.total\nFROM customers c\nINNER JOIN orders o ON o.customer_id = c.id;",
        runsAs: ["FROM customers c", "INNER JOIN orders o", "ON o.customer_id = c.id", "SELECT"],
        tables: [CUSTOMERS_JOIN_TBL([0, 1]), ORDERS_JOIN_TBL([0, 1])],
        connectors: [link(0, 0, true), link(1, 1, true)],
        resultCols: ["name", "order_id", "total"],
        resultRows: [
          ["Asha", "501", "₹799"],
          ["Bilal", "502", "₹1299"],
        ],
        appImpact: {
          badge: "2 Active Buyers",
          severity: "ok",
          detail: "Invoice list shows only buyers who completed an order.",
          previewItems: ["Asha · #501 · ₹799", "Bilal · #502 · ₹1299"],
        },
      },
      {
        tag: "WATCH OUT",
        title: "3. Watch Out: INNER JOIN Silently Drops New Signups",
        explanation:
          "Using INNER JOIN on a 'Customer Directory' or 'Total Spend per User' dashboard silently hides Chitra instead of showing ₹0 spent!",
        sql: "SELECT c.name, o.total FROM customers c INNER JOIN orders o ON o.customer_id = c.id;",
        runsAs: ["INNER JOIN", "DROPS UNMATCHED #3"],
        tables: [CUSTOMERS_JOIN_TBL([2]), ORDERS_JOIN_TBL()],
        connectors: [link(0, 0, true), link(1, 1, true)],
        resultCols: ["name", "total"],
        resultRows: [
          ["Asha", "₹799"],
          ["Bilal", "₹1299"],
        ],
        appImpact: {
          badge: "Missing User · Chitra Hidden",
          severity: "warn",
          detail: "Support agent cannot find Chitra in the CRM table even though her account exists.",
          previewItems: ["Chitra missing from CRM list!"],
        },
      },
    ]
  ),

  lesson(
    "sql-11-left-join",
    2,
    "LEFT JOIN",
    "crm.app/all-customers",
    `WITH customers AS (
  SELECT 1 AS id, 'Asha' AS name
  UNION ALL SELECT 2, 'Bilal'
  UNION ALL SELECT 3, 'Chitra'
), orders AS (
  SELECT 501 AS order_id, 1 AS customer_id, 799 AS total
  UNION ALL SELECT 502, 1, 200
  UNION ALL SELECT 503, 2, 1299
)
SELECT c.name, o.order_id, COALESCE(o.total, 0) AS total
FROM customers c
LEFT JOIN orders o ON o.customer_id = c.id
ORDER BY c.id, o.order_id;`,
    [
      {
        tag: "CONCEPT",
        title: "1. LEFT JOIN Keeps Every Row From the Left Table",
        explanation:
          "LEFT JOIN guarantees every customer stays in the output. If orders has a match, those columns appear; if not (Chitra), order columns fill with NULL.",
        sql: "SELECT c.name, o.order_id, o.total\nFROM customers c\nLEFT JOIN orders o ON o.customer_id = c.id;",
        runsAs: ["FROM customers c", "LEFT JOIN orders o", "PAD NULL IF NO MATCH"],
        tables: [CUSTOMERS_JOIN_TBL([0, 1, 2]), ORDERS_JOIN_TBL([0, 1])],
        connectors: [link(0, 0, true), link(1, 1, true)],
        resultCols: ["name", "order_id", "total"],
        resultRows: [
          ["Asha", "501", "₹799"],
          ["Bilal", "502", "₹1299"],
          ["Chitra", "NULL", "NULL"],
        ],
        appImpact: {
          badge: "All 3 Customers Shown",
          severity: "ok",
          detail: "Chitra appears in the CRM list with no order yet.",
          previewItems: ["Asha · ₹799", "Bilal · ₹1299", "Chitra · No orders yet"],
        },
      },
      {
        tag: "PATTERN",
        title: "2. Anti-Join Pattern: Find Customers With Zero Orders",
        explanation:
          "Pair LEFT JOIN with WHERE o.order_id IS NULL to isolate only the unmatched left rows—perfect for 'welcome coupon' email campaigns.",
        callout: "Check o.order_id IS NULL on the primary key of the right table, never a nullable column.",
        sql: "SELECT c.id, c.name\nFROM customers c\nLEFT JOIN orders o ON o.customer_id = c.id\nWHERE o.order_id IS NULL;",
        runsAs: ["FROM customers c", "LEFT JOIN orders o", "WHERE o.order_id IS NULL"],
        tables: [CUSTOMERS_JOIN_TBL([2]), ORDERS_JOIN_TBL()],
        connectors: [link(0, 0, false), link(1, 1, false)],
        resultCols: ["id", "name"],
        resultRows: [["3", "Chitra"]],
        appImpact: {
          badge: "1 Inactive Signup",
          severity: "ok",
          detail: "Targeted welcome nudge goes ONLY to Chitra.",
          previewItems: ["Send 'First Order 10% Off' -> Chitra"],
        },
      },
      {
        tag: "WATCH OUT",
        title: "3. Watch Out: Multiple Right Matches Multiply Left Rows",
        explanation:
          "LEFT JOIN does not guarantee 'at most 1 row per customer'—if Asha has 2 orders (#501 and #502), Asha appears twice in the joined result!",
        sql: "SELECT c.name, o.order_id FROM customers c LEFT JOIN orders o ON o.customer_id = c.id;",
        runsAs: ["LEFT JOIN (1-TO-MANY)", "ROW EXPANSION"],
        tables: [
          CUSTOMERS_JOIN_TBL([0]),
          tbl(
            "orders",
            ["order_id", "customer_id", "total"],
            [
              ["501", "1", "₹799"],
              ["502", "1", "₹200"],
              ["503", "2", "₹1299"],
            ],
            [0, 1],
            "cyan"
          ),
        ],
        connectors: [link(0, 0, true), link(0, 1, true), link(1, 2, true)],
        resultCols: ["name", "order_id"],
        resultRows: [
          ["Asha", "501"],
          ["Asha", "502"],
          ["Bilal", "503"],
          ["Chitra", "NULL"],
        ],
        appImpact: {
          badge: "4 Rows From 3 Users",
          severity: "warn",
          detail: "Expecting 1 row per customer? You must GROUP BY c.id or aggregate orders first.",
          previewItems: ["Asha listed twice (#501, #502)"],
        },
      },
    ]
  ),

  lesson(
    "sql-12-right-and-full-outer-join",
    2,
    "RIGHT & FULL OUTER JOIN",
    "ops.app/payout-reconcile",
    `WITH bank_payouts AS (
  SELECT 'TX1' AS ref, 500 AS amt
  UNION ALL SELECT 'TX2', 900
), ledger_invoices AS (
  SELECT 'TX2' AS ref, 900 AS amt
  UNION ALL SELECT 'TX3', 450
)
SELECT b.ref AS bank_ref, b.amt AS bank_amt, l.ref AS ledger_ref, l.amt AS ledger_amt
FROM bank_payouts b
LEFT JOIN ledger_invoices l ON l.ref = b.ref
UNION ALL
SELECT b.ref, b.amt, l.ref, l.amt
FROM ledger_invoices l
LEFT JOIN bank_payouts b ON b.ref = l.ref
WHERE b.ref IS NULL;`,
    [
      {
        tag: "CONCEPT",
        title: "1. Both Sides Can Have Unmatched Orphan Rows",
        explanation:
          "Bank payouts has TX1 missing from ledger; ledger has TX3 missing from bank payouts. Only TX2 appears in both tables.",
        sql: "SELECT * FROM bank_payouts;\nSELECT * FROM ledger_invoices;",
        runsAs: ["FROM bank_payouts", "FROM ledger_invoices"],
        tables: [
          tbl(
            "bank_payouts",
            ["ref", "amt"],
            [
              ["TX1", "₹500"],
              ["TX2", "₹900"],
            ],
            [0, 1],
            "yellow"
          ),
          tbl(
            "ledger_invoices",
            ["ref", "amt"],
            [
              ["TX2", "₹900"],
              ["TX3", "₹450"],
            ],
            [0, 1],
            "cyan"
          ),
        ],
        connectors: [link(1, 0, true)],
        resultCols: ["bank_only", "matched", "ledger_only"],
        resultRows: [["TX1", "TX2", "TX3"]],
        appImpact: {
          badge: "Audit Needed",
          severity: "ok",
          detail: "Finance needs to see both matched and orphan entries on one sheet.",
          previewItems: ["TX1: Bank only", "TX2: Reconciled", "TX3: Ledger only"],
        },
      },
      {
        tag: "QUERY",
        title: "2. FULL OUTER JOIN Keeps Unmatched Rows From Both Tables",
        explanation:
          "RIGHT JOIN keeps all right rows; FULL OUTER JOIN combines LEFT + RIGHT so neither TX1 nor TX3 is dropped, padding NULL wherever a side is missing.",
        sql: "SELECT b.ref AS bank_ref, l.ref AS ledger_ref,\n       COALESCE(b.amt, l.amt) AS amount\nFROM bank_payouts b\nFULL OUTER JOIN ledger_invoices l ON l.ref = b.ref;",
        runsAs: ["FROM bank_payouts", "FULL OUTER JOIN ledger_invoices", "KEEP BOTH SIDES"],
        tables: [
          tbl(
            "bank_payouts",
            ["ref", "amt"],
            [
              ["TX1", "₹500"],
              ["TX2", "₹900"],
            ],
            [0, 1],
            "yellow"
          ),
          tbl(
            "ledger_invoices",
            ["ref", "amt"],
            [
              ["TX2", "₹900"],
              ["TX3", "₹450"],
            ],
            [0, 1],
            "cyan"
          ),
        ],
        connectors: [link(1, 0, true)],
        resultCols: ["bank_ref", "ledger_ref", "amount"],
        resultRows: [
          ["TX1", "NULL", "₹500"],
          ["TX2", "TX2", "₹900"],
          ["NULL", "TX3", "₹450"],
        ],
        appImpact: {
          badge: "Full Audit View",
          severity: "ok",
          detail: "Both missing entries surface clearly in the finance reconciliation table.",
          previewItems: ["TX1 · Missing in ledger", "TX2 · Matched", "TX3 · Missing in bank"],
        },
      },
      {
        tag: "PATTERN",
        title: "3. Portable Emulation & Avoiding RIGHT JOIN Confusion",
        explanation:
          "Almost all teams rewrite A RIGHT JOIN B as B LEFT JOIN A so queries always read left-to-right. On older SQL engines, emulate FULL OUTER via LEFT JOIN + UNION ALL.",
        callout: "Run the sandbox to see the universal LEFT JOIN + UNION ALL reconciliation query!",
        sql: "SELECT b.ref, l.ref FROM bank_payouts b\nLEFT JOIN ledger_invoices l ON l.ref = b.ref\nUNION ALL\nSELECT NULL, l.ref FROM ledger_invoices l\nLEFT JOIN bank_payouts b ON b.ref = l.ref WHERE b.ref IS NULL;",
        runsAs: ["LEFT JOIN", "UNION ALL", "RIGHT ORPHANS"],
        tables: [
          tbl(
            "bank_payouts",
            ["ref", "amt"],
            [
              ["TX1", "₹500"],
              ["TX2", "₹900"],
            ],
            [0],
            "yellow"
          ),
          tbl(
            "ledger_invoices",
            ["ref", "amt"],
            [
              ["TX2", "₹900"],
              ["TX3", "₹450"],
            ],
            [1],
            "cyan"
          ),
        ],
        connectors: [link(1, 0, true)],
        resultCols: ["bank_ref", "ledger_ref"],
        resultRows: [
          ["TX1", "NULL"],
          ["TX2", "TX2"],
          ["NULL", "TX3"],
        ],
        appImpact: {
          badge: "2 Exceptions Flagged",
          severity: "warn",
          detail: "Automated nightly audit flags TX1 and TX3 for manual investigation.",
          previewItems: ["Alert: TX1 unrecorded", "Alert: TX3 unpaid"],
        },
      },
    ]
  ),

  lesson(
    "sql-13-cross-join",
    2,
    "CROSS JOIN",
    "shop.app/sku-generator",
    `WITH sizes AS (
  SELECT 'S' AS size
  UNION ALL SELECT 'M'
  UNION ALL SELECT 'L'
), colors AS (
  SELECT 'Black' AS color
  UNION ALL SELECT 'Mint'
)
SELECT s.size, c.color, s.size || '-' || c.color AS sku
FROM sizes s
CROSS JOIN colors c
ORDER BY s.size, c.color;`,
    [
      {
        tag: "CONCEPT",
        title: "1. Every Row on the Left Pairs With Every Row on the Right",
        explanation:
          "CROSS JOIN takes no ON condition. It builds the Cartesian product: 3 sizes × 2 colors = 6 combinations.",
        sql: "SELECT size FROM sizes;\nSELECT color FROM colors;",
        runsAs: ["FROM sizes (3)", "FROM colors (2)"],
        tables: [
          tbl("sizes", ["size"], [["S"], ["M"], ["L"]], [0], "yellow"),
          tbl("colors", ["color"], [["Black"], ["Mint"]], [0, 1], "cyan"),
        ],
        connectors: [link(0, 0), link(0, 1)],
        resultCols: ["left_rows", "right_rows", "product"],
        resultRows: [["3", "2", "6 combinations"]],
        appImpact: {
          badge: "3 × 2 Matrix",
          severity: "ok",
          detail: "Size 'S' fans out to pair with both Black and Mint.",
          previewItems: ["S -> Black, Mint", "M -> Black, Mint", "L -> Black, Mint"],
        },
      },
      {
        tag: "QUERY",
        title: "2. Generating a Full Variant SKU Grid",
        explanation:
          "Great for populating calendar slots, permission grids, or clothing variant SKUs without writing nested loops in app code.",
        sql: "SELECT s.size, c.color, s.size || '-' || c.color AS sku\nFROM sizes s\nCROSS JOIN colors c;",
        runsAs: ["FROM sizes s", "CROSS JOIN colors c", "SELECT 6 ROWS"],
        tables: [
          tbl("sizes", ["size"], [["S"], ["M"], ["L"]], [0, 1, 2], "yellow"),
          tbl("colors", ["color"], [["Black"], ["Mint"]], [0, 1], "cyan"),
        ],
        connectors: [link(0, 0), link(0, 1), link(1, 0), link(1, 1), link(2, 0), link(2, 1)],
        resultCols: ["size", "color", "sku"],
        resultRows: [
          ["S", "Black", "S-Black"],
          ["S", "Mint", "S-Mint"],
          ["M", "Black", "M-Black"],
          ["M", "Mint", "M-Mint"],
          ["L", "Black", "L-Black"],
          ["L", "Mint", "L-Mint"],
        ],
        appImpact: {
          badge: "6 Variant SKUs",
          severity: "ok",
          detail: "Inventory form seeds all 6 hoodie variants in one query.",
          previewItems: ["S-Black", "S-Mint", "M-Black", "M-Mint"],
        },
      },
      {
        tag: "WATCH OUT",
        title: "3. Watch Out: Accidental Comma Joins Without WHERE",
        explanation:
          "Writing FROM customers, orders without a join condition triggers a silent CROSS JOIN. With 10,000 customers and 10,000 orders, that explodes into 100 MILLION rows!",
        callout: "Always write explicit INNER JOIN ... ON syntax so a missing ON throws a syntax error immediately.",
        sql: "SELECT c.name, o.order_id FROM customers c, orders o; -- Missing WHERE!",
        runsAs: ["CARTESIAN EXPLOSION", "10K × 10K = 100M ROWS"],
        tables: [
          CUSTOMERS_JOIN_TBL([0, 1, 2]),
          ORDERS_JOIN_TBL([0, 1]),
        ],
        connectors: [link(0, 0, false), link(0, 1, false), link(1, 0, false), link(1, 1, false), link(2, 0, false), link(2, 1, false)],
        resultCols: ["name", "order_id"],
        resultRows: [
          ["Asha", "501"],
          ["Asha", "502 (Bilal's order!)"],
          ["Bilal", "501 (Asha's order!)"],
          ["Chitra", "501 (Wrong!)"],
        ],
        appImpact: {
          badge: "OOM / Wrong Data",
          severity: "error",
          detail: "Cross-joining tables leaks Bilal's orders onto Chitra and freezes the DB.",
          previewItems: ["Every user assigned every order!"],
        },
      },
    ]
  ),

  lesson(
    "sql-14-self-join",
    2,
    "Self join",
    "hr.app/org-chart",
    `WITH employees AS (
  SELECT 1 AS id, 'Kavita' AS name, NULL AS manager_id
  UNION ALL SELECT 2, 'Rohan', 1
  UNION ALL SELECT 3, 'Tara', 2
  UNION ALL SELECT 4, 'Neil', 2
)
SELECT e.name AS employee,
       COALESCE(m.name, 'Top Lead') AS manager
FROM employees e
LEFT JOIN employees m ON e.manager_id = m.id
ORDER BY e.id;`,
    [
      {
        tag: "CONCEPT",
        title: "1. A Table Joins to Itself Using Two Aliases",
        explanation:
          "When rows point to other rows in the same table (employee.manager_id -> employee.id), alias the table twice: e for the employee and m for the manager.",
        sql: "SELECT id, name, manager_id FROM employees;",
        runsAs: ["ALIAS e (employee)", "ALIAS m (manager)"],
        tables: [
          tbl(
            "employees e",
            ["id", "name", "manager_id"],
            [
              ["1", "Kavita", "NULL"],
              ["2", "Rohan", "1"],
              ["3", "Tara", "2"],
              ["4", "Neil", "2"],
            ],
            [1, 2, 3],
            "yellow"
          ),
          tbl(
            "employees m",
            ["id", "name"],
            [
              ["1", "Kavita"],
              ["2", "Rohan"],
              ["3", "Tara"],
              ["4", "Neil"],
            ],
            [0, 1],
            "cyan"
          ),
        ],
        connectors: [link(1, 0), link(2, 1), link(3, 1)],
        resultCols: ["employee", "points_to_id"],
        resultRows: [
          ["Kavita", "NULL"],
          ["Rohan", "1 (Kavita)"],
          ["Tara", "2 (Rohan)"],
          ["Neil", "2 (Rohan)"],
        ],
        appImpact: {
          badge: "Hierarchy Mapped",
          severity: "ok",
          detail: "Visual lines link Rohan -> Kavita, and both Tara & Neil -> Rohan.",
          previewItems: ["Kavita (CEO)", "Rohan -> Kavita", "Tara & Neil -> Rohan"],
        },
      },
      {
        tag: "QUERY",
        title: "2. Use LEFT JOIN So the Top Boss Stays Included",
        explanation:
          "Joining employees e LEFT JOIN employees m ON e.manager_id = m.id pulls each manager's name while keeping Kavita (whose manager_id is NULL).",
        sql: "SELECT e.name AS employee,\n       COALESCE(m.name, 'Top Lead') AS manager\nFROM employees e\nLEFT JOIN employees m ON e.manager_id = m.id;",
        runsAs: ["FROM employees e", "LEFT JOIN employees m", "ON e.manager_id = m.id", "SELECT"],
        tables: [
          tbl(
            "employees e",
            ["id", "name", "manager_id"],
            [
              ["1", "Kavita", "NULL"],
              ["2", "Rohan", "1"],
              ["3", "Tara", "2"],
              ["4", "Neil", "2"],
            ],
            [0, 1, 2, 3],
            "yellow"
          ),
          tbl(
            "employees m",
            ["id", "name"],
            [
              ["1", "Kavita"],
              ["2", "Rohan"],
            ],
            [0, 1],
            "cyan"
          ),
        ],
        connectors: [link(1, 0), link(2, 1), link(3, 1)],
        resultCols: ["employee", "manager"],
        resultRows: [
          ["Kavita", "Top Lead"],
          ["Rohan", "Kavita"],
          ["Tara", "Rohan"],
          ["Neil", "Rohan"],
        ],
        appImpact: {
          badge: "Full Org Chart",
          severity: "ok",
          detail: "All 4 staff members render with their direct reporting line.",
          previewItems: ["Kavita (Top Lead)", "Rohan -> Kavita", "Tara -> Rohan"],
        },
      },
      {
        tag: "WATCH OUT",
        title: "3. Watch Out: INNER JOIN Drops the Founder/CEO",
        explanation:
          "Using INNER JOIN drops Kavita because manager_id IS NULL never matches m.id—and forgetting table aliases throws 'ambiguous column name: id'.",
        sql: "SELECT e.name, m.name FROM employees e INNER JOIN employees m ON e.manager_id = m.id;",
        runsAs: ["INNER JOIN", "DROPS NULL manager_id"],
        tables: [
          tbl(
            "employees e",
            ["id", "name", "manager_id"],
            [
              ["1", "Kavita", "NULL"],
              ["2", "Rohan", "1"],
              ["3", "Tara", "2"],
            ],
            [0],
            "yellow"
          ),
          tbl("employees m", ["id", "name"], [["1", "Kavita"], ["2", "Rohan"]], [0, 1], "cyan"),
        ],
        connectors: [link(1, 0), link(2, 1)],
        resultCols: ["employee", "manager"],
        resultRows: [
          ["Rohan", "Kavita"],
          ["Tara", "Rohan"],
        ],
        appImpact: {
          badge: "Missing CEO Node",
          severity: "warn",
          detail: "Org tree root node disappeared from the directory page!",
          previewItems: ["Kavita missing from employee list"],
        },
      },
    ]
  ),

  lesson(
    "sql-15-where-undoes-left-join",
    2,
    "The WHERE that undoes a LEFT JOIN",
    "shop.app/customer-paid-summary",
    `WITH customers AS (
  SELECT 1 AS id, 'Asha' AS name
  UNION ALL SELECT 2, 'Bilal'
  UNION ALL SELECT 3, 'Chitra'
), orders AS (
  SELECT 501 AS id, 1 AS customer_id, 'paid' AS status, 800 AS total
  UNION ALL SELECT 502, 2, 'cancelled', 400
)
SELECT c.name, o.id AS paid_order_id, COALESCE(o.total, 0) AS paid_total
FROM customers c
LEFT JOIN orders o
  ON o.customer_id = c.id AND o.status = 'paid'
ORDER BY c.id;`,
    [
      {
        tag: "CONCEPT",
        title: "1. Goal: Show Every Customer + Only Their Paid Orders",
        explanation:
          "Asha has a paid order, Bilal only has a cancelled order, and Chitra has no orders at all. All 3 customers should stay in the table.",
        sql: "-- Goal: 3 rows -> Asha (₹800), Bilal (₹0), Chitra (₹0)",
        runsAs: ["customers (3)", "orders (2)"],
        tables: [
          CUSTOMERS_JOIN_TBL([0, 1, 2]),
          tbl(
            "orders",
            ["id", "customer_id", "status", "total"],
            [
              ["501", "1", "paid", "₹800"],
              ["502", "2", "cancelled", "₹400"],
            ],
            [0],
            "cyan"
          ),
        ],
        connectors: [link(0, 0, true), link(1, 1, false)],
        resultCols: ["customer", "expected_paid"],
        resultRows: [
          ["Asha", "₹800"],
          ["Bilal", "₹0"],
          ["Chitra", "₹0"],
        ],
        appImpact: {
          badge: "Target Output",
          severity: "ok",
          detail: "Bilal's cancelled order should be ignored without deleting Bilal or Chitra.",
          previewItems: ["Asha: ₹800", "Bilal: ₹0", "Chitra: ₹0"],
        },
      },
      {
        tag: "WATCH OUT",
        title: "2. Watch Out: Filtering Right Columns in WHERE Breaks LEFT JOIN",
        explanation:
          "LEFT JOIN runs first and creates NULLs for Chitra, then WHERE o.status = 'paid' tests NULL = 'paid' (UNKNOWN) and deletes Chitra—and deletes Bilal too!",
        callout: "Putting a right-table filter in WHERE silently turns LEFT JOIN into INNER JOIN.",
        sql: "SELECT c.name, o.id, o.total\nFROM customers c\nLEFT JOIN orders o ON o.customer_id = c.id\nWHERE o.status = 'paid';",
        runsAs: ["LEFT JOIN", "PAD NULLS", "WHERE o.status = 'paid' (DELETES NULL!)"],
        tables: [
          CUSTOMERS_JOIN_TBL([0]),
          tbl(
            "orders",
            ["id", "customer_id", "status", "total"],
            [
              ["501", "1", "paid", "₹800"],
              ["502", "2", "cancelled", "₹400"],
            ],
            [0],
            "cyan"
          ),
        ],
        connectors: [link(0, 0, true)],
        resultCols: ["name", "id", "total"],
        resultRows: [["Asha", "501", "₹800"]],
        appImpact: {
          badge: "Silent Bug · 2 Users Lost",
          severity: "error",
          detail: "Bilal and Chitra vanished completely from the customer report!",
          previewItems: ["Only Asha returned (expected 3 rows!)"],
        },
      },
      {
        tag: "QUERY",
        title: "3. Fix: Put the Right-Table Filter Inside ON",
        explanation:
          "Moving AND o.status = 'paid' into the ON clause rejects cancelled orders BEFORE the join runs, so LEFT JOIN still keeps Bilal and Chitra with NULLs!",
        sql: "SELECT c.name, o.id AS paid_order_id, COALESCE(o.total, 0) AS paid_total\nFROM customers c\nLEFT JOIN orders o\n  ON o.customer_id = c.id AND o.status = 'paid';",
        runsAs: ["FROM customers c", "LEFT JOIN orders o ON (match AND paid)", "COALESCE"],
        tables: [
          CUSTOMERS_JOIN_TBL([0, 1, 2]),
          tbl(
            "orders",
            ["id", "customer_id", "status", "total"],
            [
              ["501", "1", "paid", "₹800"],
              ["502", "2", "cancelled", "₹400"],
            ],
            [0],
            "cyan"
          ),
        ],
        connectors: [link(0, 0, true)],
        resultCols: ["name", "paid_order_id", "paid_total"],
        resultRows: [
          ["Asha", "501", "₹800"],
          ["Bilal", "NULL", "₹0"],
          ["Chitra", "NULL", "₹0"],
        ],
        appImpact: {
          badge: "All 3 Preserved",
          severity: "ok",
          detail: "Every customer renders accurately alongside their true paid total.",
          previewItems: ["Asha · ₹800", "Bilal · ₹0", "Chitra · ₹0"],
        },
      },
    ]
  ),

  lesson(
    "sql-16-exists-and-not-exists",
    2,
    "EXISTS & NOT EXISTS",
    "crm.app/vip-buyers",
    `WITH customers AS (
  SELECT 1 AS id, 'Asha' AS name
  UNION ALL SELECT 2, 'Bilal'
  UNION ALL SELECT 3, 'Chitra'
), orders AS (
  SELECT 501 AS id, 1 AS customer_id, 900 AS total
  UNION ALL SELECT 502, 1, 600
  UNION ALL SELECT 503, 2, 120
)
SELECT c.id, c.name
FROM customers c
WHERE EXISTS (
  SELECT 1 FROM orders o WHERE o.customer_id = c.id AND o.total >= 500
)
ORDER BY c.id;`,
    [
      {
        tag: "CONCEPT",
        title: "1. EXISTS Checks 'At Least One Match?' Without Multiplying Rows",
        explanation:
          "Asha has 2 qualifying orders over ₹500. Unlike an INNER JOIN (which returns Asha twice), EXISTS stops on the first match and emits Asha once.",
        sql: "SELECT c.id, c.name\nFROM customers c\nWHERE EXISTS (\n  SELECT 1 FROM orders o\n  WHERE o.customer_id = c.id AND o.total >= 500\n);",
        runsAs: ["SCAN customers c", "SEMI-JOIN EXISTS(orders)", "SHORT-CIRCUIT ON 1ST MATCH"],
        tables: [
          CUSTOMERS_JOIN_TBL([0]),
          tbl(
            "orders",
            ["id", "customer_id", "total"],
            [
              ["501", "1", "₹900"],
              ["502", "1", "₹600"],
              ["503", "2", "₹120"],
            ],
            [0],
            "cyan"
          ),
        ],
        connectors: [link(0, 0, true)],
        resultCols: ["id", "name"],
        resultRows: [["1", "Asha"]],
        appImpact: {
          badge: "1 Unique VIP",
          severity: "ok",
          detail: "Asha appears once in the VIP segment without needing DISTINCT.",
          previewItems: ["VIP: Asha (#1)"],
        },
      },
      {
        tag: "PATTERN",
        title: "2. NOT EXISTS Safely Finds Rows With Zero Qualifying Matches",
        explanation:
          "Use NOT EXISTS to list customers who have never placed a ₹500+ order—picking up both Bilal (small order) and Chitra (no orders).",
        sql: "SELECT c.id, c.name\nFROM customers c\nWHERE NOT EXISTS (\n  SELECT 1 FROM orders o\n  WHERE o.customer_id = c.id AND o.total >= 500\n);",
        runsAs: ["SCAN customers c", "ANTI-SEMI-JOIN NOT EXISTS", "SELECT"],
        tables: [
          CUSTOMERS_JOIN_TBL([1, 2]),
          tbl(
            "orders",
            ["id", "customer_id", "total"],
            [
              ["501", "1", "₹900"],
              ["502", "1", "₹600"],
              ["503", "2", "₹120"],
            ],
            [2],
            "cyan"
          ),
        ],
        connectors: [link(1, 2, false)],
        resultCols: ["id", "name"],
        resultRows: [
          ["2", "Bilal"],
          ["3", "Chitra"],
        ],
        appImpact: {
          badge: "2 Upgrade Leads",
          severity: "ok",
          detail: "Upgrade promo targets Bilal and Chitra cleanly.",
          previewItems: ["Bilal (#2)", "Chitra (#3)"],
        },
      },
      {
        tag: "WATCH OUT",
        title: "3. Watch Out: NOT IN Returns Zero Rows if a NULL Sneaks In",
        explanation:
          "If ANY row in orders has customer_id = NULL, NOT IN (1, NULL) evaluates id != 1 AND id != NULL -> UNKNOWN, silently wiping out the entire query result!",
        callout: "Always prefer NOT EXISTS over NOT IN on nullable subqueries.",
        sql: "SELECT name FROM customers\nWHERE id NOT IN (SELECT customer_id FROM orders_with_null);",
        runsAs: ["SUBQUERY CONTAINS NULL", "id != NULL => UNKNOWN", "0 ROWS!"],
        tables: [
          CUSTOMERS_JOIN_TBL(),
          tbl(
            "orders_with_null",
            ["id", "customer_id"],
            [
              ["501", "1"],
              ["504", "NULL"],
            ],
            [1],
            "cyan"
          ),
        ],
        connectors: [link(0, 0, false)],
        resultCols: ["name"],
        resultRows: [],
        appImpact: {
          badge: "Empty Result Trap",
          severity: "error",
          detail: "One guest checkout row with customer_id = NULL made NOT IN return 0 users!",
          previewItems: ["0 rows returned (expected Bilal & Chitra!)"],
        },
      },
    ]
  ),
];

const MODULE_3_LESSONS: SqlVisualLesson[] = [
  lesson(
    "sql-17-count-sum-avg-min-max",
    3,
    "COUNT, SUM, AVG, MIN, MAX",
    "analytics.shop/kpi-strip",
    `WITH orders AS (
  SELECT 1 AS id, 400 AS total, 'paid' AS status
  UNION ALL SELECT 2, 900, 'paid'
  UNION ALL SELECT 3, 1100, 'paid'
  UNION ALL SELECT 4, 5000, 'refunded'
)
SELECT COUNT(*) AS paid_orders,
       SUM(total) AS revenue,
       ROUND(AVG(total), 2) AS avg_ticket,
       MIN(total) AS lowest,
       MAX(total) AS highest
FROM orders
WHERE status = 'paid';`,
    [
      {
        tag: "CONCEPT",
        title: "1. Five Summary Functions Collapse Rows Into One KPI Row",
        explanation:
          "COUNT, SUM, AVG, MIN, and MAX take a filtered bag of rows and fold them down into single summary metrics for dashboards.",
        sql: "SELECT id, total, status FROM orders WHERE status = 'paid';",
        runsAs: ["FROM orders", "WHERE status = 'paid'"],
        tables: [
          tbl(
            "orders",
            ["id", "total", "status"],
            [
              ["1", "400", "paid"],
              ["2", "900", "paid"],
              ["3", "1100", "paid"],
              ["4", "5000", "refunded"],
            ],
            [0, 1, 2]
          ),
        ],
        resultCols: ["id", "total", "status"],
        resultRows: [
          ["1", "400", "paid"],
          ["2", "900", "paid"],
          ["3", "1100", "paid"],
        ],
        appImpact: {
          badge: "3 Paid Rows",
          severity: "ok",
          detail: "Refunded ₹5000 order is excluded before metrics are tallied.",
          previewItems: ["Rows entering aggregate: 400, 900, 1100"],
        },
      },
      {
        tag: "QUERY",
        title: "2. Computing All Five Metrics in a Single Pass",
        explanation:
          "The database scans the filtered rows once and computes total orders, revenue, mean ticket, min, and max together.",
        sql: "SELECT COUNT(*) AS paid_orders,\n       SUM(total) AS revenue,\n       ROUND(AVG(total), 1) AS avg_ticket,\n       MIN(total) AS lowest,\n       MAX(total) AS highest\nFROM orders WHERE status = 'paid';",
        runsAs: ["FROM orders", "WHERE paid", "AGGREGATE ALL 5", "1 SUMMARY ROW"],
        tables: [
          tbl(
            "orders",
            ["id", "total", "status"],
            [
              ["1", "400", "paid"],
              ["2", "900", "paid"],
              ["3", "1100", "paid"],
              ["4", "5000", "refunded"],
            ],
            [0, 1, 2]
          ),
        ],
        resultCols: ["paid_orders", "revenue", "avg_ticket", "lowest", "highest"],
        resultRows: [["3", "2400", "800.0", "400", "1100"]],
        appImpact: {
          badge: "KPI Bar Ready",
          severity: "ok",
          detail: "Exec dashboard displays exact revenue and average order value.",
          previewItems: ["Orders: 3", "Revenue: ₹2,400", "Avg: ₹800", "Range: ₹400–₹1,100"],
        },
      },
      {
        tag: "WATCH OUT",
        title: "3. Watch Out: Mixing Plain Columns With Aggregates",
        explanation:
          "Asking for SELECT id, SUM(total) FROM orders without GROUP BY makes no sense in strict SQL—which of the 3 IDs should appear next to 2400?",
        callout: "Postgres throws a clear syntax error immediately; ungrouped columns belong in GROUP BY.",
        sql: "SELECT id, SUM(total) FROM orders WHERE status = 'paid';",
        runsAs: ["NO GROUP BY", "INVALID MIX OF ROW + AGGREGATE"],
        tables: [
          tbl("orders", ["id", "total", "status"], [["1", "400", "paid"], ["2", "900", "paid"]]),
        ],
        resultCols: ["error"],
        resultRows: [],
        errorMsg: 'ERROR: column "orders.id" must appear in the GROUP BY clause or be used in an aggregate function',
        appImpact: {
          badge: "SQL Error",
          severity: "error",
          detail: "Analytics endpoint crashes on Postgres because id is neither grouped nor aggregated.",
          previewItems: ["500 Query Error: ungrouped column orders.id"],
        },
      },
    ]
  ),

  lesson(
    "sql-18-working-with-dates",
    3,
    "Working with dates",
    "analytics.shop/monthly-revenue",
    `WITH orders AS (
  SELECT 1 AS id, '2026-01-12' AS ordered_at, 500 AS total
  UNION ALL SELECT 2, '2026-01-29', 700
  UNION ALL SELECT 3, '2026-02-04', 950
  UNION ALL SELECT 4, '2026-02-18', 300
)
SELECT strftime('%Y-%m', ordered_at) AS month,
       COUNT(*) AS orders_cnt,
       SUM(total) AS revenue
FROM orders
WHERE ordered_at >= '2026-01-01'
  AND ordered_at < '2026-03-01'
GROUP BY month
ORDER BY month;`,
    [
      {
        tag: "CONCEPT",
        title: "1. Store Dates in ISO-8601 UTC So Sorting Matches Time",
        explanation:
          "ISO strings like '2026-01-29' (or native TIMESTAMPTZ) sort chronologically as plain text and avoid ambiguous '04/02/2026' day-vs-month bugs.",
        sql: "SELECT id, ordered_at, total FROM orders ORDER BY ordered_at;",
        runsAs: ["FROM orders", "ORDER BY ordered_at"],
        tables: [
          tbl("orders", ["id", "ordered_at", "total"], [
            ["1", "2026-01-12", "500"],
            ["2", "2026-01-29", "700"],
            ["3", "2026-02-04", "950"],
            ["4", "2026-02-18", "300"],
          ]),
        ],
        resultCols: ["id", "ordered_at", "total"],
        resultRows: [
          ["1", "2026-01-12", "500"],
          ["2", "2026-01-29", "700"],
          ["3", "2026-02-04", "950"],
          ["4", "2026-02-18", "300"],
        ],
        appImpact: {
          badge: "Chronological Order",
          severity: "ok",
          detail: "Daily orders line up neatly in calendar sequence.",
          previewItems: ["Jan 12 -> ₹500", "Jan 29 -> ₹700", "Feb 04 -> ₹950"],
        },
      },
      {
        tag: "QUERY",
        title: "2. Truncate Timestamps Into Monthly Buckets",
        explanation:
          "Group daily orders into monthly buckets using strftime('%Y-%m', ordered_at) in SQLite (or DATE_TRUNC('month', ordered_at) in Postgres).",
        sql: "SELECT strftime('%Y-%m', ordered_at) AS month,\n       COUNT(*) AS orders_cnt,\n       SUM(total) AS revenue\nFROM orders\nGROUP BY month\nORDER BY month;",
        runsAs: ["FROM orders", "TRUNCATE TO MONTH", "GROUP BY month", "ORDER BY month"],
        tables: [
          tbl(
            "orders",
            ["id", "ordered_at", "total"],
            [
              ["1", "2026-01-12", "500"],
              ["2", "2026-01-29", "700"],
              ["3", "2026-02-04", "950"],
              ["4", "2026-02-18", "300"],
            ],
            [0, 1, 2, 3]
          ),
        ],
        resultCols: ["month", "orders_cnt", "revenue"],
        resultRows: [
          ["2026-01", "2", "1200"],
          ["2026-02", "2", "1250"],
        ],
        appImpact: {
          badge: "2 Monthly Bars",
          severity: "ok",
          detail: "Revenue bar chart aggregates Jan (₹1,200) and Feb (₹1,250) cleanly.",
          previewItems: ["2026-01: 2 orders · ₹1,200", "2026-02: 2 orders · ₹1,250"],
        },
      },
      {
        tag: "WATCH OUT",
        title: "3. Watch Out: BETWEEN Misses End-of-Day & Functions Break Indexes",
        explanation:
          "BETWEEN '2026-01-01' AND '2026-01-31' misses orders on Jan 31 at 14:30:00! And wrapping ordered_at in EXTRACT/strftime inside WHERE kills index lookups. Use >= start AND < next_start.",
        callout: "Half-open ranges [start, next_month_start) catch every timestamp up to 23:59:59.999 and stay index-friendly.",
        sql: "WHERE ordered_at >= '2026-01-01' AND ordered_at < '2026-02-01';",
        runsAs: ["INDEX RANGE SCAN", "INCLUSIVE START, EXCLUSIVE END"],
        tables: [
          tbl(
            "orders_ts",
            ["id", "ordered_at"],
            [
              ["1", "2026-01-01 00:00:00"],
              ["2", "2026-01-31 18:45:00"],
              ["3", "2026-02-01 00:00:00"],
            ],
            [0, 1]
          ),
        ],
        resultCols: ["id", "ordered_at"],
        resultRows: [
          ["1", "2026-01-01 00:00:00"],
          ["2", "2026-01-31 18:45:00"],
        ],
        appImpact: {
          badge: "Zero Dropped Orders",
          severity: "ok",
          detail: "Jan 31 evening order is captured cleanly without spilling into Feb 1.",
          previewItems: ["Jan 31 18:45 included", "Feb 01 00:00 excluded"],
        },
      },
    ]
  ),

  lesson(
    "sql-19-group-by",
    3,
    "GROUP BY",
    "analytics.shop/category-totals",
    `WITH sales AS (
  SELECT 'Audio' AS category, 'paid' AS status, 1200 AS amt
  UNION ALL SELECT 'Audio', 'paid', 800
  UNION ALL SELECT 'Cables', 'paid', 300
  UNION ALL SELECT 'Audio', 'refunded', 400
)
SELECT category, status, COUNT(*) AS cnt, SUM(amt) AS total_amt
FROM sales
GROUP BY category, status
ORDER BY total_amt DESC;`,
    [
      {
        tag: "CONCEPT",
        title: "1. GROUP BY Sorts Rows Into Separate Buckets First",
        explanation:
          "Before running COUNT or SUM, GROUP BY places rows sharing the same key (like category) into separate buckets so aggregates calculate per bucket.",
        sql: "SELECT category, amt FROM sales WHERE status = 'paid';",
        runsAs: ["FROM sales", "WHERE status = 'paid'"],
        tables: [
          tbl(
            "sales",
            ["category", "status", "amt"],
            [
              ["Audio", "paid", "1200"],
              ["Audio", "paid", "800"],
              ["Cables", "paid", "300"],
              ["Audio", "refunded", "400"],
            ],
            [0, 1, 2]
          ),
        ],
        resultCols: ["bucket", "rows"],
        resultRows: [
          ["Audio", "2 rows (1200, 800)"],
          ["Cables", "1 row (300)"],
        ],
        appImpact: {
          badge: "2 Category Buckets",
          severity: "ok",
          detail: "Audio and Cables rows are separated before summing.",
          previewItems: ["Bucket Audio: [1200, 800]", "Bucket Cables: [300]"],
        },
      },
      {
        tag: "QUERY",
        title: "2. Group by Multiple Columns for Finer Breakdowns",
        explanation:
          "Grouping by (category, status) builds one bucket per unique pair—separating paid vs refunded sales inside Audio.",
        sql: "SELECT category, status, COUNT(*) AS cnt, SUM(amt) AS total_amt\nFROM sales\nGROUP BY category, status\nORDER BY total_amt DESC;",
        runsAs: ["FROM sales", "GROUP BY (category, status)", "AGGREGATE EACH BUCKET", "ORDER BY"],
        tables: [
          tbl(
            "sales",
            ["category", "status", "amt"],
            [
              ["Audio", "paid", "1200"],
              ["Audio", "paid", "800"],
              ["Cables", "paid", "300"],
              ["Audio", "refunded", "400"],
            ],
            [0, 1, 2, 3]
          ),
        ],
        resultCols: ["category", "status", "cnt", "total_amt"],
        resultRows: [
          ["Audio", "paid", "2", "2000"],
          ["Audio", "refunded", "1", "400"],
          ["Cables", "paid", "1", "300"],
        ],
        appImpact: {
          badge: "3 Summary Rows",
          severity: "ok",
          detail: "Finance table cleanly separates Audio paid revenue from Audio refunds.",
          previewItems: ["Audio · paid · ₹2,000", "Audio · refunded · ₹400", "Cables · paid · ₹300"],
        },
      },
      {
        tag: "WATCH OUT",
        title: "3. Watch Out: Every Non-Aggregated SELECT Column Must Be Grouped",
        explanation:
          "Selecting status without adding status to GROUP BY fails in Postgres/MySQL strict mode because one category bucket could hold both 'paid' and 'refunded'.",
        sql: "SELECT category, status, SUM(amt) FROM sales GROUP BY category;",
        runsAs: ["GROUP BY category", "status NOT IN GROUP BY -> ERROR"],
        tables: [
          tbl("sales", ["category", "status", "amt"], [["Audio", "paid", "1200"], ["Audio", "refunded", "400"]], [0, 1]),
        ],
        resultCols: ["error"],
        resultRows: [],
        errorMsg: 'ERROR: column "sales.status" must appear in the GROUP BY clause or be used in an aggregate function',
        appImpact: {
          badge: "Schema Strictness Error",
          severity: "error",
          detail: "Query crashes because status has multiple distinct values inside the Audio bucket.",
          previewItems: ["Add status to GROUP BY or wrap in aggregate"],
        },
      },
    ]
  ),

  lesson(
    "sql-20-row-explosion",
    3,
    "Row explosion",
    "finance.shop/revenue-report",
    `WITH orders AS (
  SELECT 101 AS id, 'Asha' AS customer, 1000 AS order_total
), order_items AS (
  SELECT 1 AS item_id, 101 AS order_id, 400 AS line_amt
  UNION ALL SELECT 2, 101, 350
  UNION ALL SELECT 3, 101, 250
), item_totals AS (
  SELECT order_id, COUNT(*) AS items, SUM(line_amt) AS lines_sum
  FROM order_items
  GROUP BY order_id
)
SELECT o.id, o.customer, o.order_total, it.items, it.lines_sum
FROM orders o
JOIN item_totals it ON it.order_id = o.id;`,
    [
      {
        tag: "CONCEPT",
        title: "1. Joining 1 Order to 3 Line Items Multiplies the Parent Columns",
        explanation:
          "Order #101 has order_total = ₹1000 once in orders, and 3 items in order_items. Joining them repeats the ₹1000 header 3 times!",
        sql: "SELECT o.id, o.order_total, i.item_id, i.line_amt\nFROM orders o JOIN order_items i ON i.order_id = o.id;",
        runsAs: ["FROM orders (1 row)", "JOIN order_items (3 rows)", "FAN-OUT = 3 ROWS"],
        tables: [
          tbl("orders", ["id", "customer", "order_total"], [["101", "Asha", "1000"]], [0], "yellow"),
          tbl(
            "order_items",
            ["item_id", "order_id", "line_amt"],
            [
              ["1", "101", "400"],
              ["2", "101", "350"],
              ["3", "101", "250"],
            ],
            [0, 1, 2],
            "cyan"
          ),
        ],
        connectors: [link(0, 0), link(0, 1), link(0, 2)],
        resultCols: ["id", "order_total", "item_id", "line_amt"],
        resultRows: [
          ["101", "1000", "1", "400"],
          ["101", "1000", "2", "350"],
          ["101", "1000", "3", "250"],
        ],
        appImpact: {
          badge: "Parent Value Repeated 3×",
          severity: "warn",
          detail: "Notice order_total = 1000 now sits on three rows!",
          previewItems: ["Row 1: 1000", "Row 2: 1000", "Row 3: 1000"],
        },
      },
      {
        tag: "WATCH OUT",
        title: "2. Watch Out: SUM(o.order_total) After Fan-Out Triples Revenue!",
        explanation:
          "Running SUM(o.order_total) on the joined rows adds 1000 + 1000 + 1000 = ₹3,000 for a single ₹1,000 order—a classic silent BI reporting bug.",
        callout: "Whenever you join two 1-to-many tables before aggregating, check whether your SUM column belongs to the 'one' side!",
        sql: "SELECT o.customer, SUM(o.order_total) AS inflated_rev\nFROM orders o\nJOIN order_items i ON i.order_id = o.id\nGROUP BY o.customer;",
        runsAs: ["JOIN FAN-OUT (3 ROWS)", "SUM(1000+1000+1000)", "INFLATED ₹3000!"],
        tables: [
          tbl("orders", ["id", "customer", "order_total"], [["101", "Asha", "1000"]], [0], "yellow"),
          tbl("order_items", ["item_id", "order_id"], [["1", "101"], ["2", "101"], ["3", "101"]], [0, 1, 2], "cyan"),
        ],
        connectors: [link(0, 0, false), link(0, 1, false), link(0, 2, false)],
        resultCols: ["customer", "inflated_rev"],
        resultRows: [["Asha", "3000 (3x Bug!)"]],
        appImpact: {
          badge: "300% Inflated Revenue",
          severity: "error",
          detail: "CEO dashboard reports ₹3,000 revenue when customer only paid ₹1,000!",
          previewItems: ["Reported: ₹3,000 (Actual: ₹1,000!)"],
        },
      },
      {
        tag: "PATTERN",
        title: "3. Fix: Aggregate the Child Table Before Joining",
        explanation:
          "Collapse order_items down to 1 row per order_id inside a CTE first, then join 1-to-1 with orders so order_total is never duplicated.",
        sql: "WITH item_totals AS (\n  SELECT order_id, COUNT(*) AS items, SUM(line_amt) AS lines_sum\n  FROM order_items GROUP BY order_id\n)\nSELECT o.customer, o.order_total, it.items\nFROM orders o JOIN item_totals it ON it.order_id = o.id;",
        runsAs: ["GROUP order_items BY order_id", "1-TO-1 JOIN", "ACCURATE TOTALS"],
        tables: [
          tbl("orders", ["id", "customer", "order_total"], [["101", "Asha", "1000"]], [0], "yellow"),
          tbl("item_totals (CTE)", ["order_id", "items", "lines_sum"], [["101", "3", "1000"]], [0], "acid"),
        ],
        connectors: [link(0, 0, true)],
        resultCols: ["customer", "order_total", "items"],
        resultRows: [["Asha", "1000", "3"]],
        appImpact: {
          badge: "Exact ₹1,000 Revenue",
          severity: "ok",
          detail: "Safe 1-to-1 join preserves both exact revenue and exact item count.",
          previewItems: ["Asha · ₹1,000 · 3 items"],
        },
      },
    ]
  ),

  lesson(
    "sql-21-where-vs-having",
    3,
    "WHERE vs HAVING",
    "analytics.shop/top-categories",
    `WITH order_items AS (
  SELECT 'Books' AS category, 'paid' AS status, 900 AS amount
  UNION ALL SELECT 'Books', 'paid', 800
  UNION ALL SELECT 'Stationery', 'paid', 350
  UNION ALL SELECT 'Stationery', 'refunded', 2000
)
SELECT category, COUNT(*) AS paid_items, SUM(amount) AS revenue
FROM order_items
WHERE status = 'paid'
GROUP BY category
HAVING SUM(amount) >= 1000;`,
    [
      {
        tag: "CONCEPT",
        title: "1. WHERE Filters Individual Rows; HAVING Filters Whole Groups",
        explanation:
          "Think of WHERE as the bouncer at the door before buckets are built, and HAVING as the reviewer inspecting each completed bucket afterward.",
        sql: "SELECT category, status, amount FROM order_items;",
        runsAs: ["FROM order_items", "4 RAW ROWS"],
        tables: [
          tbl("order_items", ["category", "status", "amount"], [
            ["Books", "paid", "900"],
            ["Books", "paid", "800"],
            ["Stationery", "paid", "350"],
            ["Stationery", "refunded", "2000"],
          ]),
        ],
        resultCols: ["category", "status", "amount"],
        resultRows: [
          ["Books", "paid", "900"],
          ["Books", "paid", "800"],
          ["Stationery", "paid", "350"],
          ["Stationery", "refunded", "2000"],
        ],
        appImpact: {
          badge: "Unfiltered Raw Items",
          severity: "ok",
          detail: "Notice Stationery has a ₹2,000 refunded item that should not count toward revenue.",
          previewItems: ["Books: 900 + 800", "Stationery: 350 paid + 2000 refunded"],
        },
      },
      {
        tag: "QUERY",
        title: "2. Drop Refunded Rows in WHERE, Then Keep ₹1000+ Buckets in HAVING",
        explanation:
          "WHERE status = 'paid' discards the ₹2000 refund first; then GROUP BY calculates Books = ₹1700 and Stationery = ₹350; finally HAVING SUM(amount) >= 1000 keeps only Books.",
        sql: "SELECT category, COUNT(*) AS paid_items, SUM(amount) AS revenue\nFROM order_items\nWHERE status = 'paid'\nGROUP BY category\nHAVING SUM(amount) >= 1000;",
        runsAs: ["FROM order_items", "WHERE status = 'paid'", "GROUP BY category", "HAVING SUM >= 1000"],
        tables: [
          tbl(
            "order_items",
            ["category", "status", "amount"],
            [
              ["Books", "paid", "900"],
              ["Books", "paid", "800"],
              ["Stationery", "paid", "350"],
              ["Stationery", "refunded", "2000"],
            ],
            [0, 1]
          ),
        ],
        resultCols: ["category", "paid_items", "revenue"],
        resultRows: [["Books", "2", "1700"]],
        appImpact: {
          badge: "1 Qualified Category",
          severity: "ok",
          detail: "Stationery does not falsely pass the ₹1,000 mark because its refund was stripped early.",
          previewItems: ["Top Category: Books (₹1,700)"],
        },
      },
      {
        tag: "WATCH OUT",
        title: "3. Watch Out: Putting Aggregates Inside WHERE Crashes",
        explanation:
          "WHERE runs BEFORE GROUP BY exists, so writing WHERE SUM(amount) >= 1000 throws an error immediately.",
        sql: "SELECT category, SUM(amount)\nFROM order_items\nWHERE SUM(amount) >= 1000\nGROUP BY category;",
        runsAs: ["WHERE SUM(...)", "ILLEGAL AGGREGATE IN WHERE"],
        tables: [
          tbl("order_items", ["category", "status", "amount"], [["Books", "paid", "900"]]),
        ],
        resultCols: ["error"],
        resultRows: [],
        errorMsg: "ERROR: aggregate functions are not allowed in WHERE",
        appImpact: {
          badge: "SQL Syntax Error",
          severity: "error",
          detail: "Dashboard query fails to compile—move aggregate threshold into HAVING.",
          previewItems: ["Use HAVING SUM(amount) >= 1000 after GROUP BY"],
        },
      },
    ]
  ),

  lesson(
    "sql-22-count-star-vs-count-column",
    3,
    "COUNT(*) vs COUNT(column)",
    "crm.app/order-counts",
    `WITH customers AS (
  SELECT 1 AS id, 'Asha' AS name
  UNION ALL SELECT 2, 'Chitra'
), orders AS (
  SELECT 101 AS id, 1 AS customer_id
)
SELECT c.name,
       COUNT(*) AS row_count,
       COUNT(o.id) AS true_order_count
FROM customers c
LEFT JOIN orders o ON o.customer_id = c.id
GROUP BY c.id, c.name
ORDER BY c.id;`,
    [
      {
        tag: "CONCEPT",
        title: "1. COUNT(*) Counts Rows; COUNT(col) Skips NULLs",
        explanation:
          "COUNT(*) counts every row in the group regardless of NULLs. COUNT(column) inspects that specific column and counts only non-NULL values.",
        sql: "SELECT COUNT(*) AS all_users, COUNT(phone) AS with_phone, COUNT(DISTINCT city) AS cities FROM users;",
        runsAs: ["FROM users", "COUNT(*)", "COUNT(phone) SKIP NULL", "COUNT(DISTINCT city)"],
        tables: [
          tbl(
            "users",
            ["id", "city", "phone"],
            [
              ["1", "Pune", "98765"],
              ["2", "Pune", "NULL"],
              ["3", "Delhi", "NULL"],
            ],
            [0, 1, 2]
          ),
        ],
        resultCols: ["all_users", "with_phone", "cities"],
        resultRows: [["3", "1", "2"]],
        appImpact: {
          badge: "3 Users · 1 Phone",
          severity: "ok",
          detail: "Metrics show 3 signups, 1 verified phone, and 2 distinct cities.",
          previewItems: ["Total: 3", "Verified Phones: 1", "Cities: 2"],
        },
      },
      {
        tag: "WATCH OUT",
        title: "2. Watch Out: COUNT(*) After LEFT JOIN Reports 1 Instead of 0!",
        explanation:
          "Chitra has zero orders, so LEFT JOIN produces one padded row (Chitra, NULL). COUNT(*) counts that padded row as 1 order!",
        callout: "After a LEFT JOIN, ALWAYS count the right table's primary key: COUNT(o.id).",
        sql: "SELECT c.name, COUNT(*) AS orders_cnt\nFROM customers c\nLEFT JOIN orders o ON o.customer_id = c.id\nGROUP BY c.id, c.name;",
        runsAs: ["LEFT JOIN", "PAD NULL ROW FOR CHITRA", "COUNT(*) => 1!"],
        tables: [
          tbl("customers", ["id", "name"], [["1", "Asha"], ["2", "Chitra"]], [1], "yellow"),
          tbl("orders", ["id", "customer_id"], [["101", "1"]], [], "cyan"),
        ],
        connectors: [link(0, 0, true)],
        resultCols: ["name", "orders_cnt"],
        resultRows: [
          ["Asha", "1"],
          ["Chitra", "1 (Wrong!)"],
        ],
        appImpact: {
          badge: "Phantom Order Bug",
          severity: "warn",
          detail: "CRM wrongly displays '1 order' on Chitra's brand-new empty account!",
          previewItems: ["Asha: 1 order", "Chitra: 1 order (Actually 0!)"],
        },
      },
      {
        tag: "QUERY",
        title: "3. Fix: Count the Right Table Primary Key COUNT(o.id)",
        explanation:
          "Because o.id is NULL on Chitra's padded row, COUNT(o.id) skips the NULL and accurately outputs 0.",
        sql: "SELECT c.name, COUNT(o.id) AS true_order_count\nFROM customers c\nLEFT JOIN orders o ON o.customer_id = c.id\nGROUP BY c.id, c.name;",
        runsAs: ["LEFT JOIN", "GROUP BY c.id", "COUNT(o.id) SKIPS NULL"],
        tables: [
          tbl("customers", ["id", "name"], [["1", "Asha"], ["2", "Chitra"]], [0, 1], "yellow"),
          tbl("orders", ["id", "customer_id"], [["101", "1"]], [0], "cyan"),
        ],
        connectors: [link(0, 0, true)],
        resultCols: ["name", "true_order_count"],
        resultRows: [
          ["Asha", "1"],
          ["Chitra", "0"],
        ],
        appImpact: {
          badge: "Exact Counts",
          severity: "ok",
          detail: "Chitra accurately displays '0 orders' in the admin customer table.",
          previewItems: ["Asha: 1 order", "Chitra: 0 orders"],
        },
      },
    ]
  ),

  lesson(
    "sql-23-pivoting",
    3,
    "Pivoting",
    "exec.shop/channel-matrix",
    `WITH sales AS (
  SELECT '2026-01' AS month, 'web' AS channel, 1200 AS amt
  UNION ALL SELECT '2026-01', 'app', 800
  UNION ALL SELECT '2026-02', 'web', 1500
)
SELECT month,
       SUM(CASE WHEN channel = 'web' THEN amt ELSE 0 END) AS web_rev,
       SUM(CASE WHEN channel = 'app' THEN amt ELSE 0 END) AS app_rev,
       SUM(amt) AS total_rev
FROM sales
GROUP BY month
ORDER BY month;`,
    [
      {
        tag: "CONCEPT",
        title: "1. Tall Rows Are Hard to Read as a Comparison Matrix",
        explanation:
          "GROUP BY month, channel outputs tall vertical rows. Chart libraries and exec tables often prefer one row per month with columns for web_rev and app_rev.",
        sql: "SELECT month, channel, SUM(amt) AS rev FROM sales GROUP BY month, channel;",
        runsAs: ["FROM sales", "GROUP BY month, channel"],
        tables: [
          tbl("sales", ["month", "channel", "amt"], [
            ["2026-01", "web", "1200"],
            ["2026-01", "app", "800"],
            ["2026-02", "web", "1500"],
          ]),
        ],
        resultCols: ["month", "channel", "rev"],
        resultRows: [
          ["2026-01", "web", "1200"],
          ["2026-01", "app", "800"],
          ["2026-02", "web", "1500"],
        ],
        appImpact: {
          badge: "Tall Format",
          severity: "ok",
          detail: "Frontend must loop and stitch rows to compare Web vs App side-by-side.",
          previewItems: ["2026-01 web: 1200", "2026-01 app: 800"],
        },
      },
      {
        tag: "QUERY",
        title: "2. Pivot Rows Into Columns With SUM(CASE WHEN ... ELSE 0 END)",
        explanation:
          "Group only by month, and place conditional CASE expressions inside SUM(...) to route web dollars into web_rev and app dollars into app_rev.",
        callout: "Conditional aggregation works across every major SQL database (PostgreSQL, MySQL, SQLite, Cloud SQL Engines).",
        sql: "SELECT month,\n  SUM(CASE WHEN channel = 'web' THEN amt ELSE 0 END) AS web_rev,\n  SUM(CASE WHEN channel = 'app' THEN amt ELSE 0 END) AS app_rev,\n  SUM(amt) AS total_rev\nFROM sales\nGROUP BY month\nORDER BY month;",
        runsAs: ["FROM sales", "GROUP BY month", "CONDITIONAL SUM PER CHANNEL"],
        tables: [
          tbl(
            "sales",
            ["month", "channel", "amt"],
            [
              ["2026-01", "web", "1200"],
              ["2026-01", "app", "800"],
              ["2026-02", "web", "1500"],
            ],
            [0, 1, 2]
          ),
        ],
        resultCols: ["month", "web_rev", "app_rev", "total_rev"],
        resultRows: [
          ["2026-01", "1200", "800", "2000"],
          ["2026-02", "1500", "0", "1500"],
        ],
        appImpact: {
          badge: "Side-by-Side Matrix",
          severity: "ok",
          detail: "Dashboard table binds directly to web_rev, app_rev, and total_rev.",
          previewItems: ["Jan: Web ₹1200 | App ₹800 | Total ₹2000", "Feb: Web ₹1500 | App ₹0"],
        },
      },
      {
        tag: "WATCH OUT",
        title: "3. Watch Out: Omitting ELSE 0 Leaves NULL Cells in Pivots",
        explanation:
          "In February there were zero app sales. Without ELSE 0, SUM(CASE WHEN channel = 'app' THEN amt END) returns NULL—breaking chart totals in JS!",
        sql: "SELECT month, SUM(CASE WHEN channel = 'app' THEN amt END) AS app_rev FROM sales GROUP BY month;",
        runsAs: ["GROUP BY month", "NO ELSE 0 => NULL FOR FEB"],
        tables: [
          tbl("sales", ["month", "channel", "amt"], [["2026-02", "web", "1500"]], [0]),
        ],
        resultCols: ["month", "app_rev"],
        resultRows: [
          ["2026-01", "800"],
          ["2026-02", "NULL"],
        ],
        appImpact: {
          badge: "Chart Gap · NULL",
          severity: "warn",
          detail: "February stacked bar chart shows NaN instead of 0 for mobile app sales.",
          previewItems: ["2026-02 app_rev: NULL"],
        },
      },
    ]
  ),

  lesson(
    "sql-24-order-query-runs-in",
    3,
    "The order a query runs in",
    "studio.sql/execution-pipeline",
    `WITH orders AS (
  SELECT 1 AS id, 'Books' AS category, 'paid' AS status, 600 AS amt
  UNION ALL SELECT 2, 'Books', 'paid', 700
  UNION ALL SELECT 3, 'Tech', 'paid', 400
  UNION ALL SELECT 4, 'Tech', 'cancelled', 2500
)
SELECT category, SUM(amt) AS total_rev
FROM orders
WHERE status = 'paid'
GROUP BY category
HAVING SUM(amt) >= 1000
ORDER BY total_rev DESC
LIMIT 5;`,
    [
      {
        tag: "CONCEPT",
        title: "1. Written Order vs Logical Execution Order",
        explanation:
          "You write SELECT first, yet the database builds the query in this pipeline: FROM/JOIN -> WHERE -> GROUP BY -> HAVING -> SELECT -> DISTINCT -> ORDER BY -> LIMIT.",
        callout: "Memorizing this pipeline immediately explains almost every SQL alias or filter error!",
        sql: "SELECT category, SUM(amt) AS total_rev\nFROM orders\nWHERE status = 'paid'\nGROUP BY category\nHAVING SUM(amt) >= 1000\nORDER BY total_rev DESC\nLIMIT 5;",
        runsAs: [
          "1. FROM",
          "2. WHERE",
          "3. GROUP BY",
          "4. HAVING",
          "5. SELECT",
          "6. ORDER BY",
          "7. LIMIT",
        ],
        tables: [
          tbl(
            "orders",
            ["id", "category", "status", "amt"],
            [
              ["1", "Books", "paid", "600"],
              ["2", "Books", "paid", "700"],
              ["3", "Tech", "paid", "400"],
              ["4", "Tech", "cancelled", "2500"],
            ],
            [0, 1]
          ),
        ],
        resultCols: ["category", "total_rev"],
        resultRows: [["Books", "1300"]],
        appImpact: {
          badge: "7-Stage Pipeline",
          severity: "ok",
          detail: "Only Books survives WHERE (paid) + HAVING (>= 1000).",
          previewItems: ["Books: ₹1,300 (Tech filtered at HAVING)"],
        },
      },
      {
        tag: "QUERY",
        title: "2. Why ORDER BY Can Use total_rev While WHERE Cannot",
        explanation:
          "Step 5 (SELECT) creates the alias total_rev, so Step 6 (ORDER BY total_rev DESC) sees it cleanly. Any clause before Step 5 cannot!",
        sql: "SELECT category, SUM(amt) AS total_rev\nFROM orders\nWHERE status = 'paid'\nGROUP BY category\nORDER BY total_rev DESC;",
        runsAs: ["1. FROM", "2. WHERE", "3. GROUP BY", "5. SELECT (creates total_rev)", "6. ORDER BY total_rev"],
        tables: [
          tbl(
            "orders",
            ["id", "category", "status", "amt"],
            [
              ["1", "Books", "paid", "600"],
              ["2", "Books", "paid", "700"],
              ["3", "Tech", "paid", "400"],
            ],
            [0, 1, 2]
          ),
        ],
        resultCols: ["category", "total_rev"],
        resultRows: [
          ["Books", "1300"],
          ["Tech", "400"],
        ],
        appImpact: {
          badge: "Alias Visible in ORDER BY",
          severity: "ok",
          detail: "Sorted leaderboard works cleanly with SELECT alias total_rev.",
          previewItems: ["1. Books (1300)", "2. Tech (400)"],
        },
      },
      {
        tag: "WATCH OUT",
        title: "3. Watch Out: Referring to a SELECT Alias Inside WHERE",
        explanation:
          "Writing SELECT amt * 1.18 AS taxed FROM orders WHERE taxed > 500 crashes because WHERE (Step 2) runs BEFORE SELECT (Step 5) even defines taxed!",
        sql: "SELECT id, amt * 1.18 AS taxed\nFROM orders\nWHERE taxed > 500;",
        runsAs: ["1. FROM", "2. WHERE taxed > 500 (UNDEFINED!)"],
        tables: [
          tbl("orders", ["id", "amt"], [["1", "600"], ["3", "400"]]),
        ],
        resultCols: ["error"],
        resultRows: [],
        errorMsg: 'ERROR: column "taxed" does not exist (WHERE runs before SELECT)',
        appImpact: {
          badge: "Undefined Column Crash",
          severity: "error",
          detail: "Repeat amt * 1.18 > 500 in WHERE, or compute taxed in a CTE above.",
          previewItems: ["Fix: wrap taxed in a WITH CTE first"],
        },
      },
    ]
  ),
];

export const SQL_MODULES_1_TO_3: VisualModule<SqlVisualLesson>[] = [
  {
    moduleNumber: 1,
    title: "01. Tables & Queries",
    lessons: MODULE_1_LESSONS,
  },
  {
    moduleNumber: 2,
    title: "02. Joins",
    lessons: MODULE_2_LESSONS,
  },
  {
    moduleNumber: 3,
    title: "03. Aggregation",
    lessons: MODULE_3_LESSONS,
  },
];
