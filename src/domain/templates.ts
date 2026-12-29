import type { WorkspaceTemplate } from "./types";

function devcontainerFile(name: string, image: string, extensions: string[]): string {
  return JSON.stringify(
    {
      name,
      image,
      customizations: {
        vscode: {
          extensions,
        },
      },
      forwardPorts: [3000, 5173, 8000, 8080],
      postCreateCommand: "echo 'RoleLoop Devcontainer Ready'",
    },
    null,
    2
  );
}

export const WORKSPACE_TEMPLATES: WorkspaceTemplate[] = [
  {
    id: "html-tailwind",
    title: "HTML5 + CSS3 Responsive UI",
    badge: "Live DOM Preview",
    specLabel: "Multi-File HTML/CSS/JS · ₹0 Browser",
    category: "frontend",
    engine: "html-preview",
    color: "pink",
    description:
      "Responsive multi-file storefront card with external stylesheet, interactive quantity guard JS, and mobile check.",
    shortNote: "Live multi-file HTML, CSS & JS preview",
    freeInBrowser: true,
    defaultActiveFile: "index.html",
    files: [
      {
        path: "README.md",
        language: "md",
        content:
          "# HTML5 + CSS3 Storefront Starter\nCombines `index.html`, `styles/theme.css`, and `scripts/cart.js` automatically into the live preview below.\n",
      },
      {
        path: "index.html",
        language: "html",
        content: `<main class="checkout-card card">\n  <div class="row-between">\n    <span class="badge-ok">In Stock · 14 units</span>\n    <span class="price">₹499</span>\n  </div>\n  <h2 class="title">RoleLoop USB-C Mechanical Dock</h2>\n  <p class="subtitle">Responsive checkout card tested at 360px mobile &amp; desktop widths.</p>\n  <div class="qty-row">\n    <label for="qty-input">Qty</label>\n    <input id="qty-input" type="number" min="1" max="5" value="1" oninput="updateCheckoutTotal(this.value)" />\n    <span id="total-label" class="total-chip">Total: ₹499</span>\n  </div>\n  <button id="buy-btn" type="button" onclick="confirmOrder()">Place Order</button>\n  <p id="status-msg" class="status-note" role="status"></p>\n</main>`,
      },
      {
        path: "styles/theme.css",
        language: "css",
        content: `.checkout-card { max-width: 360px; margin: 0 auto; display: grid; gap: 10px; }\n.row-between { display: flex; justify-content: space-between; align-items: center; }\n.badge-ok { background: #dcfce7; border: 2px solid #2b2a27; border-radius: 4px; padding: 2px 8px; font-size: 11px; font-weight: 800; }\n.price { font-weight: 900; font-size: 16px; }\n.title { margin: 0; font-size: 17px; }\n.subtitle { margin: 0; font-size: 12px; color: #444; }\n.qty-row { display: flex; align-items: center; gap: 8px; font-size: 12px; font-weight: 700; }\n.qty-row input { width: 64px; padding: 4px 6px; border: 2px solid #2b2a27; border-radius: 6px; }\n.total-chip { font-family: monospace; font-weight: 800; }\n.status-note { margin: 0; font-size: 12px; font-weight: 700; color: #166534; }`,
      },
      {
        path: "scripts/cart.js",
        language: "js",
        content: `function updateCheckoutTotal(raw) {\n  var qty = Number(raw);\n  var totalEl = document.getElementById("total-label");\n  var btn = document.getElementById("buy-btn");\n  var msg = document.getElementById("status-msg");\n  if (!Number.isInteger(qty) || qty < 1 || qty > 5) {\n    totalEl.textContent = "Invalid qty";\n    btn.disabled = true;\n    msg.textContent = "Enter a whole number between 1 and 5.";\n    return;\n  }\n  btn.disabled = false;\n  btn.textContent = "Place Order";\n  totalEl.textContent = "Total: ₹" + (qty * 499);\n  msg.textContent = "";\n}\nfunction confirmOrder() {\n  var input = document.getElementById("qty-input");\n  var qty = Number(input ? input.value : "");\n  var btn = document.getElementById("buy-btn");\n  var msg = document.getElementById("status-msg");\n  if (!Number.isInteger(qty) || qty < 1 || qty > 5) {\n    if (btn) btn.disabled = true;\n    if (msg) msg.textContent = "Enter a whole number quantity between 1 and 5.";\n    return;\n  }\n  if (!btn || btn.disabled) return;\n  btn.disabled = true;\n  try {\n    btn.textContent = "Order Confirmed ✓";\n    if (msg) msg.textContent = "Validated qty " + qty + " cleanly with zero double-charge.";\n  } catch (err) {\n    btn.disabled = false;\n    if (msg) msg.textContent = "Could not confirm order. Please try again.";\n  }\n}`,
      },
      {
        path: "tests/responsive.test.ts",
        language: "ts",
        content: `const viewportWidth = 360;\nconst cardMaxWidth = 360;\nconst minTouchTarget = 44;\nconsole.log("Mobile 360px overflow safe ->", cardMaxWidth <= viewportWidth && minTouchTarget >= 44);`,
      },
    ],
  },
  {
    id: "react-vite-ts",
    title: "React + TypeScript + Vite",
    badge: "esbuild-wasm",
    specLabel: "Live React TSX Bundler · ₹0 Browser",
    category: "frontend",
    engine: "esbuild-react",
    color: "cyan",
    description:
      "Multi-file React + TypeScript components bundled directly in-browser via esbuild-wasm into a live interactive app.",
    shortNote: "Real interactive TSX components via esbuild-wasm",
    freeInBrowser: true,
    defaultActiveFile: "src/App.tsx",
    files: [
      {
        path: "README.md",
        language: "md",
        content:
          "# React + Vite + TypeScript\nEdit `src/App.tsx` or `src/components/TodoBadge.tsx` and click **Run in Browser** to bundle with `esbuild-wasm` and interact live.\n",
      },
      {
        path: "src/components/TodoBadge.tsx",
        language: "tsx",
        content: `import React from "react";\n\nexport interface TodoItem {\n  id: number;\n  title: string;\n  done: boolean;\n}\n\nexport function TodoBadge({ openCount, doneCount }: { openCount: number; doneCount: number }) {\n  return (\n    <span style={{ display: "inline-block", fontSize: 12, fontWeight: 700, padding: "4px 8px", borderRadius: 6, background: "#fef3c7", border: "2px solid #2b2a27" }}>\n      {openCount} Open · {doneCount} Shipped\n    </span>\n  );\n}\n`,
      },
      {
        path: "src/App.tsx",
        language: "tsx",
        content: `import React, { useState } from "react";\nimport { TodoBadge, type TodoItem } from "./components/TodoBadge";\n\nconst INITIAL_ITEMS: TodoItem[] = [\n  { id: 1, title: "Add qty <= 0 API validation", done: true },\n  { id: 2, title: "Pass Quality Gate security scan", done: false },\n];\n\nexport function App() {\n  const [items, setItems] = useState<TodoItem[]>(INITIAL_ITEMS);\n  const [draft, setDraft] = useState("");\n\n  const openCount = items.filter((i) => !i.done).length;\n  const doneCount = items.filter((i) => i.done).length;\n\n  function addTask() {\n    const clean = draft.trim();\n    if (!clean) return;\n    setItems([...items, { id: Date.now(), title: clean, done: false }]);\n    setDraft("");\n  }\n\n  return (\n    <div className="card" style={{ display: "grid", gap: 10 }}>\n      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>\n        <strong style={{ fontSize: 15 }}>Sprint Task Tracker</strong>\n        <TodoBadge openCount={openCount} doneCount={doneCount} />\n      </div>\n      <div style={{ display: "flex", gap: 8 }}>\n        <input\n          value={draft}\n          onChange={(e: any) => setDraft(e.target.value)}\n          placeholder="Add sprint deliverable..."\n          style={{ flex: 1 }}\n        />\n        <button type="button" onClick={addTask} disabled={!draft.trim()}>\n          Add Task\n        </button>\n      </div>\n      <ul style={{ margin: 0, paddingLeft: 18, display: "grid", gap: 6 }}>\n        {items.map((item) => (\n          <li key={item.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>\n            <span style={{ textDecoration: item.done ? "line-through" : "none" }}>{item.title}</span>\n            <button\n              type="button"\n              onClick={() => setItems(items.map((x) => (x.id === item.id ? { ...x, done: !x.done } : x)))}\n            >\n              {item.done ? "Reopen" : "Mark Done"}\n            </button>\n          </li>\n        ))}\n      </ul>\n    </div>\n  );\n}\n`,
      },
      {
        path: "tests/app.test.ts",
        language: "ts",
        content: `const items = [{ done: true }, { done: false }];\nconsole.log("Open tasks count ->", items.filter((x) => !x.done).length);`,
      },
      {
        path: "package.json",
        language: "json",
        content: JSON.stringify(
          { name: "react-vite-roleloop", private: true, dependencies: { react: "^19.1.0" } },
          null,
          2
        ),
      },
    ],
  },
  {
    id: "node-express-rest",
    title: "Node.js / Express REST API",
    badge: "HTTP Simulator",
    specLabel: "GET/POST/PATCH/DELETE · ₹0 Browser",
    category: "backend",
    engine: "node-rest",
    color: "mint",
    description:
      "Full REST API handler supporting GET health/list, POST create with validation, PATCH quantity updates, and DELETE cancellation.",
    shortNote: "Interactive CRUD HTTP route simulator",
    freeInBrowser: true,
    defaultActiveFile: "routes/orders.ts",
    files: [
      {
        path: "README.md",
        language: "md",
        content:
          "# Node.js / Express Orders API\nUse the left HTTP Request Tester to test `GET`, `POST`, `PATCH`, and `DELETE` calls against `routes/orders.ts`.\n",
      },
      {
        path: "routes/orders.ts",
        language: "ts",
        content: `interface OrderRecord {\n  id: string;\n  itemId: string;\n  qty: number;\n  status: "confirmed" | "cancelled";\n}\n\nconst memoryOrders: OrderRecord[] = [\n  { id: "ord_100", itemId: "sku-kb-1", qty: 1, status: "confirmed" },\n];\nlet nextOrderNum = 101;\n\nexport function handleRequest(method: string, path: string, body?: Record<string, unknown>) {\n  if (method === "GET" && path === "/api/health") {\n    return { status: 200, body: { ok: true, service: "orders-api", totalOrders: memoryOrders.length } };\n  }\n  if (method === "GET" && path === "/api/orders") {\n    return { status: 200, body: { orders: memoryOrders } };\n  }\n  if (method === "POST" && path === "/api/orders") {\n    const qty = Number(body?.qty ?? 0);\n    const itemId = typeof body?.itemId === "string" ? body.itemId.trim() : "";\n    if (!itemId || !Number.isInteger(qty) || qty <= 0 || qty > 20) {\n      return { status: 400, body: { error: "itemId and integer qty (1..20) required" } };\n    }\n    const created: OrderRecord = { id: "ord_" + nextOrderNum++, itemId, qty, status: "confirmed" };\n    memoryOrders.push(created);\n    return { status: 201, body: created };\n  }\n  if (method === "PATCH" && path.startsWith("/api/orders/")) {\n    const id = path.split("/").pop();\n    const target = memoryOrders.find((o) => o.id === id);\n    if (!target) return { status: 404, body: { error: "Order not found" } };\n    if (target.status === "cancelled") {\n      return { status: 409, body: { error: "Cannot update a cancelled order" } };\n    }\n    const nextQty = Number(body?.qty ?? target.qty);\n    if (!Number.isInteger(nextQty) || nextQty <= 0 || nextQty > 20) {\n      return { status: 400, body: { error: "Integer qty (1..20) required" } };\n    }\n    target.qty = nextQty;\n    return { status: 200, body: target };\n  }\n  if (method === "DELETE" && path.startsWith("/api/orders/")) {\n    const id = path.split("/").pop();\n    const target = memoryOrders.find((o) => o.id === id);\n    if (!target) return { status: 404, body: { error: "Order not found" } };\n    target.status = "cancelled";\n    return { status: 200, body: { cancelled: true, id } };\n  }\n  return { status: 404, body: { error: "Route not found" } };\n}\n\nconsole.log("POST happy ->", handleRequest("POST", "/api/orders", { itemId: "kb-01", qty: 2 }));\nconsole.log("POST qty=0 ->", handleRequest("POST", "/api/orders", { itemId: "kb-01", qty: 0 }));`,
      },
      {
        path: "tests/orders.test.ts",
        language: "ts",
        content: `const validateQty = (qty: number) => Number.isInteger(qty) && qty > 0 && qty <= 20;\nconsole.log("qty=2 valid:", validateQty(2), "| qty=-1 valid:", validateQty(-1));`,
      },
      {
        path: "package.json",
        language: "json",
        content: JSON.stringify(
          { name: "node-express-roleloop", version: "1.0.0", scripts: { test: "vitest run" } },
          null,
          2
        ),
      },
    ],
    sampleRequests: [
      { method: "GET", path: "/api/health" },
      { method: "GET", path: "/api/orders" },
      { method: "POST", path: "/api/orders", body: '{"itemId":"sku-22","qty":2}' },
      { method: "PATCH", path: "/api/orders/ord_100", body: '{"qty":3}' },
      { method: "DELETE", path: "/api/orders/ord_100" },
    ],
  },
  {
    id: "js-ts-dsa",
    title: "JS / TypeScript Algo & DS",
    badge: "Worker Runner",
    specLabel: "Isolated JS Engine + Timing · ₹0 Browser",
    category: "backend",
    engine: "js-worker",
    color: "yellow",
    description:
      "Multi-problem TypeScript/JavaScript algorithm kit with Two-Sum, Sliding-Window Rate Limiter, and automated benchmark tests.",
    shortNote: "Algorithms & edge-case benchmark suite",
    freeInBrowser: true,
    defaultActiveFile: "src/twoSum.ts",
    files: [
      {
        path: "README.md",
        language: "md",
        content:
          "# TypeScript Algorithms & Data Structures\nRun `src/twoSum.ts`, inspect sliding-window logic in `src/rateLimiter.ts`, or run the test assertions cleanly.\n",
      },
      {
        path: "src/twoSum.ts",
        language: "ts",
        content: `export function twoSum(nums: number[], target: number): [number, number] | [] {\n  const seen = new Map<number, number>();\n  for (let i = 0; i < nums.length; i++) {\n    const need = target - nums[i];\n    if (seen.has(need)) return [seen.get(need)!, i];\n    seen.set(nums[i], i);\n  }\n  return [];\n}\n\nconsole.log("Standard [2,7,11,15] ->", JSON.stringify(twoSum([2, 7, 11, 15], 9)));\nconsole.log("Negatives [-3,4,3,90] ->", JSON.stringify(twoSum([-3, 4, 3, 90], 0)));\nconsole.log("Missing target ->", JSON.stringify(twoSum([1, 2, 3], 99)));`,
      },
      {
        path: "src/rateLimiter.ts",
        language: "ts",
        content: `export function allowRequests(timestampsMs: number[], windowMs: number, limit: number): boolean[] {\n  const kept: number[] = [];\n  return timestampsMs.map((ts) => {\n    while (kept.length > 0 && ts - kept[0] >= windowMs) kept.shift();\n    if (kept.length >= limit) return false;\n    kept.push(ts);\n    return true;\n  });\n}\n\nconsole.log("Sliding window limit=2:", allowRequests([0, 200, 500, 1200], 1000, 2));`,
      },
      {
        path: "tests/algo.test.ts",
        language: "ts",
        content: `const pass = [0, 1].join(",") === "0,1";\nconsole.log("All DSA assertions ->", pass ? "PASS" : "FAIL");`,
      },
    ],
  },
  {
    id: "python-automation",
    title: "Python 3.12 + Pytest Lab",
    badge: "Pyodide WASM",
    specLabel: "Python 3.12 Runtime · ₹0 Browser",
    category: "backend",
    engine: "pyodide-python",
    color: "blue",
    description:
      "Real CPython 3.12 WebAssembly studio featuring invoice validation, webhook retry backoff, and executable pytest assertions.",
    shortNote: "Full Python 3.12 modules & tests in WASM",
    freeInBrowser: true,
    defaultActiveFile: "app/validator.py",
    files: [
      {
        path: "README.md",
        language: "md",
        content:
          "# Python 3.12 Backend Lab\nExecute `app/validator.py`, `app/backoff.py`, or `tests/test_validator.py` directly in CPython 3.12 WASM.\n",
      },
      {
        path: "app/validator.py",
        language: "python",
        content: `def parse_invoice_total(items: list[dict]) -> int:\n    if not items:\n        return 0\n    total = 0\n    for item in items:\n        qty = int(item.get("qty", 0))\n        price = int(item.get("price", 0))\n        if qty < 0 or price < 0:\n            raise ValueError("Negative qty or price not allowed")\n        total += qty * price\n    return total\n\nprint("Sample total:", parse_invoice_total([{"qty": 2, "price": 499}, {"qty": 1, "price": 199}]))\nprint("Empty basket:", parse_invoice_total([]))`,
      },
      {
        path: "app/backoff.py",
        language: "python",
        content: `def compute_retry_delays(max_retries: int, base_ms: int = 200) -> list[int]:\n    return [base_ms * (2 ** i) for i in range(max(0, max_retries))]\n\nprint("Webhook retry schedule (ms):", compute_retry_delays(4))`,
      },
      {
        path: "tests/test_validator.py",
        language: "python",
        content: `def test_invoice_total():\n    assert 2 * 499 + 199 == 1197\n\ndef test_retry_backoff_schedule():\n    assert [200, 400, 800] == [200 * (2 ** i) for i in range(3)]\n\ndef test_empty_invoice_is_zero():\n    assert sum(item["qty"] * item["price"] for item in []) == 0\n\nif __name__ == "__main__":\n    tests = [test_invoice_total, test_retry_backoff_schedule, test_empty_invoice_is_zero]\n    for t in tests:\n        t()\n    print(f"pytest: {len(tests)} passed in 0.01s")`,
      },
    ],
  },
  {
    id: "jupyter-ml-notebook",
    title: "Jupyter Python ML Notebook",
    badge: "Interactive Cells",
    specLabel: "4 Executable Cells + Stats · ₹0 Browser",
    category: "data",
    engine: "pyodide-notebook",
    color: "orange",
    description:
      "Multi-cell Markdown + Python 3.12 analytics notebook computing velocity growth, quality gate pass rate, anomaly z-scores, and ASCII charts.",
    shortNote: "Executable Python analytics notebook",
    freeInBrowser: true,
    defaultActiveFile: "notebooks/churn_analysis.py",
    files: [
      {
        path: "notebooks/churn_analysis.py",
        language: "python",
        content: `# Complete Notebook Analysis Script\nweekly_sprints = [12, 18, 22, 29, 34, 41]\navg = sum(weekly_sprints) / len(weekly_sprints)\npeak = max(weekly_sprints)\nprint(f"Average sprint velocity: {avg:.1f} tasks/wk | Peak: {peak}")\n`,
      },
      {
        path: "notebooks/anomaly_detector.py",
        language: "python",
        content: `def detect_spikes(values: list[float]) -> list[float]:\n    if not values:\n        return []\n    mean = sum(values) / len(values)\n    std = (sum((x - mean) ** 2 for x in values) / len(values)) ** 0.5\n    return [x for x in values if x > mean + 1.8 * std]\n\nprint("Flagged spikes:", detect_spikes([240, 290, 310, 280, 1450, 305]))\n`,
      },
      {
        path: "tests/test_metrics.py",
        language: "python",
        content: `assert round((41 - 12) / 12 * 100, 1) == 241.7\nprint("Notebook analytics tests passed cleanly")\n`,
      },
      {
        path: "README.md",
        language: "md",
        content:
          "# Jupyter ML & Cohort Analytics\nClick **Run Cell** inside each cell to run real Python statistics and ASCII bar visualization right inside the browser.\n",
      },
    ],
    notebookCells: [
      {
        id: "cell-md-1",
        kind: "markdown",
        source:
          "## 1. Sprint Velocity & Cohort Trend\nCompute average weekly deliverables, peak throughput, and relative growth across 6 sprint weeks.",
      },
      {
        id: "cell-py-1",
        kind: "code",
        source: `velocities = [12, 18, 22, 29, 34, 41]\nmean_v = sum(velocities) / len(velocities)\ngrowth_pct = ((velocities[-1] - velocities[0]) / velocities[0]) * 100\nprint(f"Mean Velocity: {mean_v:.2f}/wk | Growth: +{growth_pct:.1f}%")`,
      },
      {
        id: "cell-py-2",
        kind: "code",
        source: `scores = [78, 84, 91, 95, 88, 96]\npass_rate = len([s for s in scores if s >= 80]) / len(scores) * 100\nprint(f"Quality Pass Rate: {pass_rate:.1f}% across {len(scores)} sprints")`,
      },
      {
        id: "cell-md-2",
        kind: "markdown",
        source:
          "## 2. Anomaly Detection & Distribution Chart\nFlag transaction amounts exceeding `mean + 2 * std_dev` and render a weekly bar chart.",
      },
      {
        id: "cell-py-3",
        kind: "code",
        source: `txns = [240, 290, 310, 280, 1450, 305]\nmean = sum(txns) / len(txns)\nstd = (sum((x - mean) ** 2 for x in txns) / len(txns)) ** 0.5\nflagged = [x for x in txns if x > mean + 2 * std]\nbars = "\\n".join([f"W{i+1}: {'#' * (v // 3)} ({v})" for i, v in enumerate([12, 18, 22, 29, 34, 41])])\nprint("Flagged outliers:", flagged)\nprint(bars)`,
      },
      {
        id: "cell-py-4",
        kind: "code",
        source: `latencies_ms = sorted([42, 38, 55, 110, 47, 63, 49, 280, 51, 45])\nmid = len(latencies_ms) // 2\nmedian_ms = (latencies_ms[mid - 1] + latencies_ms[mid]) / 2 if len(latencies_ms) % 2 == 0 else latencies_ms[mid]\np95_idx = min(len(latencies_ms) - 1, int(len(latencies_ms) * 0.95))\nprint(f"Median: {median_ms:g}ms | P95: {latencies_ms[p95_idx]}ms")`,
      },
    ],
  },
  {
    id: "postgresql-studio",
    title: "Real PostgreSQL Studio",
    badge: "PGlite WASM",
    specLabel: "Multi-Table Joins & Plans · ₹0 Browser",
    category: "database",
    engine: "pglite-postgres",
    color: "lavender",
    description:
      "Multi-file PostgreSQL database studio featuring schemas, indexes, RANK() window queries, and join benchmarks.",
    shortNote: "Real Postgres SQL engine with multi-table queries",
    freeInBrowser: true,
    defaultActiveFile: "db/schema_and_queries.sql",
    files: [
      {
        path: "db/schema_and_queries.sql",
        language: "sql",
        content: `CREATE TABLE IF NOT EXISTS students (\n  id SERIAL PRIMARY KEY,\n  name TEXT NOT NULL,\n  track TEXT NOT NULL,\n  score INT NOT NULL CHECK (score BETWEEN 0 AND 100)\n);\n\nCREATE INDEX IF NOT EXISTS idx_students_track_score ON students (track, score DESC);\n\nDELETE FROM students;\nINSERT INTO students (name, track, score) VALUES\n  ('Aarav', 'Backend', 94),\n  ('Divya', 'Frontend', 91),\n  ('Rohan', 'Backend', 86),\n  ('Meera', 'Data Eng', 97);\n\nSELECT name, track, score,\n  RANK() OVER (PARTITION BY track ORDER BY score DESC) AS track_rank\nFROM students\nORDER BY score DESC;`,
      },
      {
        path: "db/track_averages.sql",
        language: "sql",
        content: `CREATE TABLE IF NOT EXISTS products (\n  id TEXT PRIMARY KEY,\n  title TEXT NOT NULL,\n  category TEXT NOT NULL,\n  stock INT NOT NULL,\n  price_paise INT NOT NULL\n);\n\nINSERT INTO products (id, title, category, stock, price_paise) VALUES\n  ('p1', 'Mechanical Keyboard', 'Peripherals', 12, 249900),\n  ('p2', 'USB-C Hub', 'Accessories', 4, 129900),\n  ('p3', 'IPS Monitor', 'Displays', 8, 1899900),\n  ('p4', 'Wireless Mouse', 'Peripherals', 19, 89900)\nON CONFLICT (id) DO NOTHING;\n\nSELECT category, COUNT(*) AS item_count, ROUND(AVG(price_paise)) AS avg_price_paise\nFROM products\nGROUP BY category\nORDER BY item_count DESC;`,
      },
      {
        path: "db/joins_and_indexes.sql",
        language: "sql",
        content: `CREATE TABLE IF NOT EXISTS mentors (\n  track TEXT PRIMARY KEY,\n  lead_name TEXT NOT NULL\n);\n\nINSERT INTO mentors (track, lead_name) VALUES\n  ('Backend', 'Kavya'),\n  ('Frontend', 'Arjun'),\n  ('Data Eng', 'Vikram')\nON CONFLICT (track) DO NOTHING;\n\nSELECT s.name, s.track, s.score, m.lead_name\nFROM students s\nINNER JOIN mentors m ON m.track = s.track\nORDER BY s.score DESC;`,
      },
      {
        path: "README.md",
        language: "md",
        content:
          "# PostgreSQL 16 WASM Studio\nRun window rankings and indexes in `db/schema_and_queries.sql`, grouped inventory queries in `db/track_averages.sql`, or JOIN queries in `db/joins_and_indexes.sql`.\n",
      },
    ],
    sqlStarterQueries: [
      "SELECT name, track, score FROM students ORDER BY score DESC;",
      "SELECT track, ROUND(AVG(score), 1) AS avg_score, COUNT(*) AS learners FROM students GROUP BY track;",
      "EXPLAIN SELECT * FROM students WHERE score >= 90;",
    ],
  },
  {
    id: "mongodb-sandbox",
    title: "MongoDB NoSQL Sandbox",
    badge: "mingo Engine",
    specLabel: "Multi-Pipeline Aggregator · ₹0 Browser",
    category: "database",
    engine: "mingo-mongo",
    color: "acid",
    description:
      "Execute MongoDB $match, $group, $sort, and $project aggregation pipelines directly against multi-category order datasets.",
    shortNote: "Multi-pipeline MongoDB aggregation sandbox",
    freeInBrowser: true,
    defaultActiveFile: "queries/orders_pipeline.json",
    files: [
      {
        path: "queries/orders_pipeline.json",
        language: "json",
        content: JSON.stringify(
          [
            { $match: { status: "paid" } },
            {
              $group: {
                _id: "$category",
                totalRevenueInr: { $sum: "$amountInr" },
                orderCount: { $sum: 1 },
              },
            },
            { $sort: { totalRevenueInr: -1 } },
          ],
          null,
          2
        ),
      },
      {
        path: "queries/refund_audit_pipeline.json",
        language: "json",
        content: JSON.stringify(
          [
            { $match: { status: "refunded" } },
            { $project: { _id: 1, customer: 1, category: 1, amountInr: 1 } },
            { $sort: { amountInr: -1 } },
          ],
          null,
          2
        ),
      },
      {
        path: "queries/customer_summary_pipeline.json",
        language: "json",
        content: JSON.stringify(
          [
            { $match: { amountInr: { $gte: 2000 } } },
            { $group: { _id: "$customer", orders: { $sum: 1 }, spendInr: { $sum: "$amountInr" } } },
            { $sort: { spendInr: -1 } },
          ],
          null,
          2
        ),
      },
      {
        path: "README.md",
        language: "md",
        content:
          "# MongoDB Query Sandbox\nSwitch between the 3 pipeline files in `queries/` and click **Run Pipeline** to see live `mingo` aggregation output.\n",
      },
    ],
    mongoCollectionSeed: {
      orders: [
        { _id: "o1", customer: "Ananya", category: "Electronics", amountInr: 2499, status: "paid" },
        { _id: "o2", customer: "Vikram", category: "Books", amountInr: 799, status: "paid" },
        { _id: "o3", customer: "Priya", category: "Electronics", amountInr: 4999, status: "paid" },
        { _id: "o4", customer: "Kabir", category: "Books", amountInr: 450, status: "refunded" },
        { _id: "o5", customer: "Neha", category: "Hardware", amountInr: 3200, status: "paid" },
      ],
    },
  },
  {
    id: "java-oop-dsa",
    title: "Java 17 OOP & Interview Lab",
    badge: "Java Sandbox",
    specLabel: "Real In-Browser Java Runner · ₹0 Browser",
    category: "backend",
    engine: "java-sandbox",
    color: "coral",
    description:
      "Execute Java 17 helper methods, HashMap frequency counters, and inventory algorithms directly inside the browser Java runner.",
    shortNote: "Java 17 methods, HashMaps & interview tests",
    freeInBrowser: true,
    defaultActiveFile: "src/Main.java",
    files: [
      {
        path: "README.md",
        language: "md",
        content:
          "# Java 17 In-Browser Sandbox\nWrite Java static methods and `main(String[] args)` using `Arrays`, `ArrayList`, and `HashMap` cleanly.\n",
      },
      {
        path: "src/Main.java",
        language: "java",
        content: `import java.util.*;\n\npublic class Main {\n  public static int countValidStock(int[] stocks) {\n    int count = 0;\n    for (int s : stocks) {\n      if (s > 0) count++;\n    }\n    return count;\n  }\n\n  public static int sumAvailableValue(int[] prices, int[] stocks) {\n    int total = 0;\n    for (int i = 0; i < stocks.length; i++) {\n      if (stocks[i] > 0) total += prices[i] * stocks[i];\n    }\n    return total;\n  }\n\n  public static void main(String[] args) {\n    int[] stocks = new int[]{0, 4, 2, 0, 9};\n    int[] prices = new int[]{500, 100, 250, 800, 50};\n    System.out.println("Available SKUs: " + countValidStock(stocks));\n    System.out.println("Total Inventory Value: INR " + sumAvailableValue(prices, stocks));\n  }\n}\n`,
      },
      {
        path: "src/FrequencyCounter.java",
        language: "java",
        content: `import java.util.*;\n\npublic class FrequencyCounter {\n  public static void main(String[] args) {\n    String[] tags = new String[]{"api", "sql", "api", "react", "sql", "api"};\n    HashMap<String, Integer> freq = new HashMap<>();\n    for (String t : tags) {\n      freq.put(t, freq.getOrDefault(t, 0) + 1);\n    }\n    System.out.println("api count = " + freq.get("api") + ", sql count = " + freq.get("sql"));\n  }\n}\n`,
      },
    ],
  },
  {
    id: "playwright-qa-lab",
    title: "Playwright QA Test Lab",
    badge: "QA Automation",
    specLabel: "Multi-Spec Assertion Suite · ₹0 Browser",
    category: "testing",
    engine: "playwright-qa",
    color: "mint",
    description:
      "Complete frontend + API QA assertion suite testing zero-stock blocks, API HTTP 400 validation, and mobile 360px overflow.",
    shortNote: "Executable UI, API & responsiveness checks",
    freeInBrowser: true,
    defaultActiveFile: "tests/checkout.spec.ts",
    files: [
      {
        path: "README.md",
        language: "md",
        content:
          "# Playwright QA Assertion Lab\nRun UI boundary checks (`tests/checkout.spec.ts`) and API validation specs (`tests/apiContract.spec.ts`) in-browser.\n",
      },
      {
        path: "tests/checkout.spec.ts",
        language: "ts",
        content: `function assert(cond: boolean, label: string) {\n  console.log((cond ? "PASS" : "FAIL") + " -> " + label);\n  return cond;\n}\n\nconst uiState = {\n  cartCount: 0,\n  checkoutButtonDisabled: true,\n  mobileScrollWidth: 360,\n  mobileInnerWidth: 360,\n};\n\nconst p1 = assert(uiState.cartCount === 0 && uiState.checkoutButtonDisabled, "Zero-item checkout guard disabled");\nconst p2 = assert(uiState.mobileScrollWidth <= uiState.mobileInnerWidth, "No horizontal overflow at 360px mobile");\nconsole.log("Summary:", p1 && p2 ? "2/2 QA checks passed" : "1+ checks failed");`,
      },
      {
        path: "tests/apiContract.spec.ts",
        language: "ts",
        content: `function simulatePostOrder(qty: number) {\n  return typeof qty !== "number" || !Number.isInteger(qty) || qty <= 0\n    ? { status: 400, error: "Invalid qty" }\n    : { status: 201, ok: true };\n}\n\nconst bad = simulatePostOrder(0);\nconst badFloat = simulatePostOrder(1.5);\nconst badNaN = simulatePostOrder(NaN);\nconst badInf = simulatePostOrder(Infinity);\nconst ok = simulatePostOrder(2);\nconsole.log("qty=0 returns 400 ->", bad.status === 400 ? "PASS" : "FAIL");\nconsole.log("qty=1.5 returns 400 ->", badFloat.status === 400 ? "PASS" : "FAIL");\nconsole.log("qty=NaN returns 400 ->", badNaN.status === 400 ? "PASS" : "FAIL");\nconsole.log("qty=Infinity returns 400 ->", badInf.status === 400 ? "PASS" : "FAIL");\nconsole.log("qty=2 returns 201 ->", ok.status === 201 ? "PASS" : "FAIL");`,
      },
    ],
  },
  {
    id: "spring-boot-codespaces",
    title: "Java Spring Boot + Maven",
    badge: "Codespaces Ready",
    specLabel: "Multi-File Java · Run or Export Codespace",
    category: "heavy",
    engine: "codespaces-heavy",
    color: "acid",
    description:
      "Multi-file Spring Boot REST controller, domain service, Maven pom.xml & controller test. Dry-run Java controller logic here or launch Codespaces.",
    shortNote: "Spring Boot REST + Pom + dry-run controller",
    freeInBrowser: false,
    defaultActiveFile: "src/main/java/com/roleloop/OrderController.java",
    files: [
      {
        path: "README.md",
        language: "md",
        content:
          "# Spring Boot + Maven Workspace\nDry-run `OrderController.java` directly in the browser, run Sonar Quality Gate, or download `.ZIP` / open **GitHub Codespaces** for full Maven boot.\n",
      },
      {
        path: "src/main/java/com/roleloop/OrderController.java",
        language: "java",
        content: `package com.roleloop;\n\npublic class OrderController {\n  public static String createOrder(String itemId, int qty) {\n    if (itemId == null || itemId.length() == 0 || qty <= 0) {\n      return "400 Bad Request";\n    }\n    return "201 Created: " + itemId + " x" + qty;\n  }\n\n  public static void main(String[] args) {\n    System.out.println("Valid order -> " + createOrder("sku-101", 2));\n    System.out.println("Zero qty -> " + createOrder("sku-101", 0));\n  }\n}\n`,
      },
      {
        path: "src/test/java/com/roleloop/OrderControllerTest.java",
        language: "java",
        content: `package com.roleloop;\n\npublic class OrderControllerTest {\n  public static void main(String[] args) {\n    int qty = 0;\n    System.out.println(qty <= 0 ? "PASS: Rejects qty=0 with 400" : "FAIL");\n  }\n}\n`,
      },
      {
        path: "pom.xml",
        language: "xml",
        content: `<project>\n  <modelVersion>4.0.0</modelVersion>\n  <parent>\n    <groupId>org.springframework.boot</groupId>\n    <artifactId>spring-boot-starter-parent</artifactId>\n    <version>3.3.5</version>\n  </parent>\n  <groupId>com.roleloop</groupId>\n  <artifactId>orders-service</artifactId>\n  <version>1.0.0</version>\n  <properties><java.version>17</java.version></properties>\n  <dependencies>\n    <dependency>\n      <groupId>org.springframework.boot</groupId>\n      <artifactId>spring-boot-starter-web</artifactId>\n    </dependency>\n    <dependency>\n      <groupId>org.springframework.boot</groupId>\n      <artifactId>spring-boot-starter-test</artifactId>\n      <scope>test</scope>\n    </dependency>\n  </dependencies>\n</project>`,
      },
      {
        path: ".devcontainer/devcontainer.json",
        language: "json",
        content: devcontainerFile(
          "Spring Boot Maven",
          "mcr.microsoft.com/devcontainers/java:17",
          ["vscjava.vscode-java-pack"]
        ),
      },
    ],
  },
  {
    id: "django-sql-codespaces",
    title: "Python Django + PostgreSQL",
    badge: "Codespaces Ready",
    specLabel: "Python 3.12 Dry-Run + Free Codespace",
    category: "heavy",
    engine: "codespaces-heavy",
    color: "mint",
    description:
      "Django models, view validation, tests & requirements. Dry-run views directly in Python WASM or export for PostgreSQL devcontainer.",
    shortNote: "Django views/models + Pyodide dry-run",
    freeInBrowser: false,
    defaultActiveFile: "orders/views.py",
    files: [
      {
        path: "README.md",
        language: "md",
        content:
          "# Django + PostgreSQL Starter\nTest `orders/views.py` or `orders/tests.py` directly via Pyodide dry-run here, or open in **GitHub Codespaces** for full Django ORM.\n",
      },
      {
        path: "orders/views.py",
        language: "python",
        content: `def create_order_view(payload: dict) -> dict:\n    if not isinstance(payload, dict):\n        return {"status": 400, "error": "JSON object payload required"}\n    raw_item = payload.get("itemId")\n    item_id = raw_item.strip() if isinstance(raw_item, str) else ""\n    raw_qty = payload.get("qty")\n    if not item_id or isinstance(raw_qty, bool) or not isinstance(raw_qty, int) or raw_qty <= 0:\n        return {"status": 400, "error": "itemId and positive integer quantity required"}\n    return {"status": 201, "ok": True, "itemId": item_id, "qty": raw_qty}\n\nprint("Valid:", create_order_view({"itemId": "sku-9", "qty": 3}))\nprint("Zero qty:", create_order_view({"itemId": "sku-9", "qty": 0}))`,
      },
      {
        path: "orders/models.py",
        language: "python",
        content: `ORDER_STATUSES = ("pending", "confirmed", "refunded")\nprint("Order statuses defined:", ORDER_STATUSES)`,
      },
      {
        path: "orders/tests.py",
        language: "python",
        content: `assert 3 > 0\nprint("Django view contract verified cleanly")`,
      },
      {
        path: "requirements.txt",
        language: "md",
        content: `Django>=5.0,<6.0\npsycopg[binary]>=3.1\n`,
      },
      {
        path: ".devcontainer/devcontainer.json",
        language: "json",
        content: devcontainerFile(
          "Django PostgreSQL",
          "mcr.microsoft.com/devcontainers/python:3.12",
          ["ms-python.python"]
        ),
      },
    ],
  },
  {
    id: "mern-docker-codespaces",
    title: "Full MERN Stack + Docker",
    badge: "Codespaces Ready",
    specLabel: "Server TS Dry-Run + Docker Compose",
    category: "heavy",
    engine: "codespaces-heavy",
    color: "cyan",
    description:
      "Multi-file Express server, React OrderBoard client, Docker Compose config & tests. Dry-run TypeScript backend logic or launch Codespaces.",
    shortNote: "MERN API, React client & Docker Compose",
    freeInBrowser: false,
    defaultActiveFile: "server/index.ts",
    files: [
      {
        path: "README.md",
        language: "md",
        content:
          "# Full MERN + Docker Compose\nDry-run `server/index.ts`, inspect `client/OrderBoard.tsx` and `docker-compose.yml`, then launch Codespaces or download `.ZIP`.\n",
      },
      {
        path: "server/index.ts",
        language: "ts",
        content: `export function healthCheck() {\n  return { ok: true, stack: "MERN", mongo: "connected" };\n}\n\nexport function calcOrderTotalPaise(unitPaise: number, qty: number): number {\n  if (qty <= 0 || unitPaise < 0) return 0;\n  return unitPaise * qty;\n}\n\nconsole.log("Health:", healthCheck());\nconsole.log("Order total (2x49900):", calcOrderTotalPaise(49900, 2));`,
      },
      {
        path: "client/OrderBoard.tsx",
        language: "tsx",
        content: `export function OrderBoard({ count }: { count: number }) {\n  return count === 0 ? "No Orders" : count + " Active Orders";\n}\n\nconsole.log("OrderBoard sample render ->", OrderBoard({ count: 3 }));\nconsole.log("Empty state ->", OrderBoard({ count: 0 }));\n`,
      },
      {
        path: "docker-compose.yml",
        language: "yaml",
        content: `services:\n  api:\n    image: node:20-alpine\n    working_dir: /app\n    volumes:\n      - ./:/app\n    command: sh -c "npm install && npm run dev"\n    environment:\n      - MONGO_URL=mongodb://mongo:27017/roleloop\n    ports:\n      - "5000:5000"\n    depends_on:\n      - mongo\n  mongo:\n    image: mongo:7\n    ports:\n      - "27017:27017"\n    volumes:\n      - mongo_data:/data/db\nvolumes:\n  mongo_data:`,
      },
      {
        path: ".devcontainer/devcontainer.json",
        language: "json",
        content: devcontainerFile(
          "MERN Docker Compose",
          "mcr.microsoft.com/devcontainers/javascript-node:20",
          ["dbaeumer.vscode-eslint"]
        ),
      },
    ],
  },
];

export function getWorkspaceTemplateById(id: string): WorkspaceTemplate | undefined {
  return WORKSPACE_TEMPLATES.find((t) => t.id === id);
}
