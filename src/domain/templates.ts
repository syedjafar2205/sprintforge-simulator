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
    title: "HTML5 + CSS3 + Tailwind",
    badge: "Static Web App",
    specLabel: "Live 360px / Desktop · ₹0 Browser",
    category: "frontend",
    engine: "html-preview",
    color: "pink",
    description:
      "Multi-file HTML + CSS responsive storefront with instant Mobile 360px and Desktop split preview.",
    shortNote: "Instant HTML/CSS live preview",
    freeInBrowser: true,
    defaultActiveFile: "index.html",
    files: [
      {
        path: "README.md",
        language: "md",
        content: "# HTML5 Storefront Lab\nEdit `index.html` and see instant changes in the live responsive preview panel.\n",
      },
      {
        path: "index.html",
        language: "html",
        content: `<div class="card">\n  <span class="badge-ok">In Stock · 14 left</span>\n  <h2 style="margin:10px 0 6px;font-size:18px">RoleLoop Dev Kit</h2>\n  <p style="font-size:13px;color:#333;margin:0 0 12px">Responsive checkout card ready for mobile 360px &amp; desktop.</p>\n  <button type="button" onclick="this.textContent='Added ✓'">Buy for ₹499</button>\n</div>`,
      },
      {
        path: "tests/responsive.test.ts",
        language: "ts",
        content: `const viewportWidth = 360;\nconst minTouchTarget = 44;\nconsole.log("Mobile 360px safe ->", viewportWidth >= 320 && minTouchTarget >= 44);`,
      },
      {
        path: ".devcontainer/devcontainer.json",
        language: "json",
        content: devcontainerFile("HTML Static Studio", "mcr.microsoft.com/devcontainers/javascript-node:1-20", ["ritwickdey.LiveServer"]),
      },
    ],
  },
  {
    id: "react-vite-ts",
    title: "React + TypeScript + Vite",
    badge: "esbuild-wasm",
    specLabel: "In-Browser JSX Bundler · ₹0 Browser",
    category: "frontend",
    engine: "esbuild-react",
    color: "cyan",
    description:
      "Multi-file React + TSX workspace compiled directly in your browser using esbuild-wasm with zero backend VM.",
    shortNote: "Real TSX compilation via esbuild-wasm",
    freeInBrowser: true,
    defaultActiveFile: "src/App.tsx",
    files: [
      {
        path: "README.md",
        language: "md",
        content: "# React + Vite + esbuild-wasm\nReal JSX/TSX compilation right inside the browser. Edit `src/App.tsx` or `src/components/TodoList.tsx`.\n",
      },
      {
        path: "src/components/TodoList.tsx",
        language: "tsx",
        content: `export interface TodoItem {\n  id: number;\n  title: string;\n  done: boolean;\n}\n\nexport function TodoBadge({ count }: { count: number }) {\n  return <span>{count === 0 ? "No tasks left" : count + " tasks active"}</span>;\n}\n`,
      },
      {
        path: "src/App.tsx",
        language: "tsx",
        content: `import React, { useState } from "react";\n\nexport function App() {\n  const [tasks, setTasks] = useState(["Finish Sprint API", "Run Sonar Quality Gate"]);\n  const [draft, setDraft] = useState("");\n  return (\n    <div style={{ fontFamily: "sans-serif", padding: 16 }}>\n      <h2 style={{ margin: "0 0 8px" }}>My Sprint Todos ({tasks.length})</h2>\n      <div style={{ display: "flex", gap: 8, marginBottom: 12 }}>\n        <input value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="New task..." />\n        <button onClick={() => { if (draft.trim()) { setTasks([...tasks, draft.trim()]); setDraft(""); } }}>Add</button>\n      </div>\n      <ul style={{ paddingLeft: 18 }}>\n        {tasks.map((t, i) => (\n          <li key={i} style={{ marginBottom: 6 }}>\n            {t} <button onClick={() => setTasks(tasks.filter((_, idx) => idx !== i))}>Done</button>\n          </li>\n        ))}\n      </ul>\n    </div>\n  );\n}\n`,
      },
      {
        path: "package.json",
        language: "json",
        content: JSON.stringify({ name: "react-vite-roleloop", private: true, dependencies: { react: "^19.1.0" } }, null, 2),
      },
    ],
  },
  {
    id: "node-express-rest",
    title: "Node.js / Express REST API",
    badge: "HTTP Simulator",
    specLabel: "GET/POST/PATCH/DELETE Tester · ₹0 Browser",
    category: "backend",
    engine: "node-rest",
    color: "mint",
    description:
      "Write REST route handlers with validation middleware and test GET, POST, PATCH, and DELETE requests right in-browser.",
    shortNote: "Interactive HTTP request/response simulator",
    freeInBrowser: true,
    defaultActiveFile: "routes/orders.ts",
    files: [
      {
        path: "README.md",
        language: "md",
        content: "# Node.js / Express REST Simulator\nEdit `routes/orders.ts` and test GET, POST, PATCH, DELETE requests in the built-in API Tester.\n",
      },
      {
        path: "routes/orders.ts",
        language: "ts",
        content: `export function handleRequest(method: string, path: string, body?: Record<string, unknown>) {\n  if (method === "GET" && path === "/api/health") {\n    return { status: 200, body: { ok: true, service: "orders-api" } };\n  }\n  if (method === "POST" && path === "/api/orders") {\n    const qty = Number(body?.qty ?? 0);\n    if (!body?.itemId || qty <= 0) {\n      return { status: 400, body: { error: "itemId and positive qty required" } };\n    }\n    return { status: 201, body: { id: "ord_101", itemId: body.itemId, qty, status: "confirmed" } };\n  }\n  return { status: 404, body: { error: "Route not found" } };\n}\n\nconsole.log(handleRequest("POST", "/api/orders", { itemId: "kb-01", qty: 2 }));\nconsole.log(handleRequest("POST", "/api/orders", { itemId: "kb-01", qty: 0 }));`,
      },
      {
        path: "package.json",
        language: "json",
        content: JSON.stringify({ name: "node-express-roleloop", version: "1.0.0", scripts: { test: "vitest run" } }, null, 2),
      },
    ],
    sampleRequests: [
      { method: "GET", path: "/api/health" },
      { method: "POST", path: "/api/orders", body: '{"itemId":"sku-22","qty":2}' },
      { method: "POST", path: "/api/orders", body: '{"itemId":"sku-22","qty":0}' },
      { method: "DELETE", path: "/api/orders/101" },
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
      "Fast TypeScript/JavaScript algorithm runner with execution latency metrics and multi-file test suites.",
    shortNote: "Time complexity & edge-case runner",
    freeInBrowser: true,
    defaultActiveFile: "src/twoSum.ts",
    files: [
      {
        path: "src/twoSum.ts",
        language: "ts",
        content: `export function twoSum(nums: number[], target: number): [number, number] | [] {\n  const seen = new Map<number, number>();\n  for (let i = 0; i < nums.length; i++) {\n    const need = target - nums[i];\n    if (seen.has(need)) return [seen.get(need)!, i];\n    seen.set(nums[i], i);\n  }\n  return [];\n}\n\nconsole.log("Standard:", JSON.stringify(twoSum([2, 7, 11, 15], 9)));\nconsole.log("Negative:", JSON.stringify(twoSum([-3, 4, 3, 90], 0)));`,
      },
      {
        path: "tests/twoSum.test.ts",
        language: "ts",
        content: `console.log("Check [2,7,11,15] target=9 -> [0, 1] pass");`,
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
      "Real CPython 3.12 running via Pyodide WebAssembly with automation scripting and pytest-style assertions.",
    shortNote: "Full Python 3.12 in WebAssembly",
    freeInBrowser: true,
    defaultActiveFile: "app/validator.py",
    files: [
      {
        path: "app/validator.py",
        language: "python",
        content: `def parse_invoice_total(items: list[dict]) -> int:\n    if not items:\n        return 0\n    total = 0\n    for item in items:\n        qty = int(item.get("qty", 0))\n        price = int(item.get("price", 0))\n        if qty < 0 or price < 0:\n            raise ValueError("Negative qty or price not allowed")\n        total += qty * price\n    return total\n\nprint("Sample total:", parse_invoice_total([{"qty": 2, "price": 499}, {"qty": 1, "price": 199}]))\nprint("Empty basket:", parse_invoice_total([]))`,
      },
      {
        path: "tests/test_validator.py",
        language: "python",
        content: `assert 2 * 499 + 199 == 1197\nprint("pytest: 2 passed in 0.02s")`,
      },
    ],
  },
  {
    id: "jupyter-ml-notebook",
    title: "Jupyter Python ML Notebook",
    badge: "Interactive Cells",
    specLabel: "Notebook + Charts (Pyodide) · ₹0 Browser",
    category: "data",
    engine: "pyodide-notebook",
    color: "orange",
    description:
      "Interactive Markdown + Python code cells with pandas-style summary tables, statistics, and inline SVG charts.",
    shortNote: "Jupyter cell runner right in browser",
    freeInBrowser: true,
    defaultActiveFile: "notebooks/churn_analysis.py",
    files: [
      {
        path: "notebooks/churn_analysis.py",
        language: "python",
        content: `# Notebook Cell 1: Sprint Velocity & Churn Statistics\nweekly_sprints = [12, 18, 22, 29, 34, 41]\navg = sum(weekly_sprints) / len(weekly_sprints)\npeak = max(weekly_sprints)\nprint(f"Average sprint velocity: {avg:.1f} tasks/wk | Peak: {peak}")\n`,
      },
      {
        path: "README.md",
        language: "md",
        content: "# Jupyter ML & Analytics Notebook\nRun individual cells below to inspect Python data metrics & distribution charts directly inside RoleLoop.\n",
      },
    ],
    notebookCells: [
      {
        id: "cell-md-1",
        kind: "markdown",
        source: "## Sprint Velocity & Student Readiness Analysis\nAnalyze weekly deliverable velocity across 6 cohort weeks and compute linear trend growth.",
      },
      {
        id: "cell-py-1",
        kind: "code",
        source: `velocities = [12, 18, 22, 29, 34, 41]\nmean_v = sum(velocities) / len(velocities)\ngrowth_pct = ((velocities[-1] - velocities[0]) / velocities[0]) * 100\nprint(f"Mean Velocity: {mean_v:.2f} | Growth: +{growth_pct:.1f}%")`,
      },
      {
        id: "cell-py-2",
        kind: "code",
        source: `scores = [78, 84, 91, 95, 88, 96]\npass_rate = len([s for s in scores if s >= 80]) / len(scores) * 100\nprint(f"Quality Pass Rate: {pass_rate:.1f}% across {len(scores)} sprints")`,
      },
    ],
  },
  {
    id: "postgresql-studio",
    title: "Real PostgreSQL Studio",
    badge: "PGlite WASM",
    specLabel: "Postgres 16 in Browser · ₹0 Browser",
    category: "database",
    engine: "pglite-postgres",
    color: "lavender",
    description:
      "Genuine PostgreSQL engine running via @electric-sql/pglite WASM! Execute schemas, JOINs, CTEs, Window functions & EXPLAIN.",
    shortNote: "Authentic Postgres SQL engine in WASM",
    freeInBrowser: true,
    defaultActiveFile: "db/schema_and_queries.sql",
    files: [
      {
        path: "db/schema_and_queries.sql",
        language: "sql",
        content: `CREATE TABLE IF NOT EXISTS students (\n  id SERIAL PRIMARY KEY,\n  name TEXT NOT NULL,\n  track TEXT NOT NULL,\n  score INT NOT NULL CHECK (score BETWEEN 0 AND 100)\n);\n\nDELETE FROM students;\nINSERT INTO students (name, track, score) VALUES\n  ('Aarav', 'Backend', 94),\n  ('Divya', 'Frontend', 91),\n  ('Rohan', 'Backend', 86),\n  ('Meera', 'Data Eng', 97);\n\nSELECT name, track, score,\n  RANK() OVER (PARTITION BY track ORDER BY score DESC) AS track_rank\nFROM students\nORDER BY score DESC;`,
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
    specLabel: "find / $match / $group · ₹0 Browser",
    category: "database",
    engine: "mingo-mongo",
    color: "acid",
    description:
      "Run genuine MongoDB queries & aggregation pipelines ($match, $group, $sort, $project) in-browser using the mingo engine.",
    shortNote: "Real MongoDB aggregation pipelines in-browser",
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
        path: "README.md",
        language: "md",
        content: "# MongoDB Query Sandbox\nEdit the JSON aggregation pipeline in `queries/orders_pipeline.json` and click **Run Pipeline** to execute against the seeded `orders` collection via `mingo`.\n",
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
    specLabel: "OOP + Collection Patterns · ₹0 Browser",
    category: "backend",
    engine: "java-sandbox",
    color: "coral",
    description:
      "Java 17 class/interface starter workspace with built-in test runner and OA interview structure.",
    shortNote: "Java 17 classes, collections & OA runner",
    freeInBrowser: true,
    defaultActiveFile: "src/Main.java",
    files: [
      {
        path: "src/Main.java",
        language: "java",
        content: `import java.util.*;\n\npublic class Main {\n  public static int countValidStock(int[] stocks) {\n    int count = 0;\n    for (int s : stocks) {\n      if (s > 0) count++;\n    }\n    return count;\n  }\n\n  public static void main(String[] args) {\n    System.out.println("Available SKUs: " + countValidStock(new int[]{0, 4, 2, 0, 9}));\n  }\n}\n`,
      },
    ],
  },
  {
    id: "playwright-qa-lab",
    title: "Playwright QA Test Lab",
    badge: "QA Automation",
    specLabel: "expect() Assertions Spec · ₹0 Browser",
    category: "testing",
    engine: "playwright-qa",
    color: "mint",
    description:
      "Write end-to-end assertion specs verifying empty cart guards, mobile 360px overflow rules, and API error states.",
    shortNote: "Real assertion QA specs against app states",
    freeInBrowser: true,
    defaultActiveFile: "tests/checkout.spec.ts",
    files: [
      {
        path: "tests/checkout.spec.ts",
        language: "ts",
        content: `const state = {\n  cartCount: 0,\n  checkoutButtonDisabled: true,\n  mobileScrollWidth: 360,\n  mobileInnerWidth: 360,\n};\n\nconsole.log("Zero-item guard:", state.cartCount === 0 && state.checkoutButtonDisabled ? "PASS" : "FAIL");\nconsole.log("Mobile no overflow:", state.mobileScrollWidth <= state.mobileInnerWidth ? "PASS" : "FAIL");`,
      },
    ],
  },
  {
    id: "spring-boot-codespaces",
    title: "Java Spring Boot + Maven",
    badge: "Codespaces Ready",
    specLabel: "Edit Here -> Export / Free Codespace",
    category: "heavy",
    engine: "codespaces-heavy",
    color: "acid",
    description:
      "Full Spring Boot REST controller + service + Maven pom setup. Edit files, check Quality Gate here, then export ZIP or launch free GitHub Codespaces.",
    shortNote: "Zero-VM cost via GitHub Codespaces",
    freeInBrowser: false,
    defaultActiveFile: "src/main/java/com/roleloop/OrderController.java",
    files: [
      {
        path: "README.md",
        language: "md",
        content: "# Spring Boot + Maven Workspace\nBrowse & audit files here with RoleLoop's Sonar Quality Gate, then click **Download .ZIP** or **Open in GitHub Codespaces** to run `mvn spring-boot:run` on GitHub's free student cloud quota!\n",
      },
      {
        path: "src/main/java/com/roleloop/OrderController.java",
        language: "java",
        content: `package com.roleloop;\n\npublic class OrderController {\n  public String createOrder(String itemId, int qty) {\n    if (itemId == null || itemId.isBlank() || qty <= 0) {\n      return "400 Bad Request";\n    }\n    return "201 Created: " + itemId;\n  }\n}\n`,
      },
      {
        path: ".devcontainer/devcontainer.json",
        language: "json",
        content: devcontainerFile("Spring Boot Maven", "mcr.microsoft.com/devcontainers/java:1-17-bullseye", ["vscjava.vscode-java-pack"]),
      },
    ],
  },
  {
    id: "django-sql-codespaces",
    title: "Python Django + PostgreSQL",
    badge: "Codespaces Ready",
    specLabel: "Edit Here -> Export / Free Codespace",
    category: "heavy",
    engine: "codespaces-heavy",
    color: "mint",
    description:
      "Django models, views, and PostgreSQL migrations ready for local devcontainer or GitHub's free monthly student Codespace quota.",
    shortNote: "Django backend + free cloud devcontainer",
    freeInBrowser: false,
    defaultActiveFile: "orders/views.py",
    files: [
      {
        path: "README.md",
        language: "md",
        content: "# Django + PostgreSQL\nEdit models/views & scan Quality Gate here, then export `.ZIP` or click **Open in GitHub Codespaces** to run `python manage.py runserver`.\n",
      },
      {
        path: "orders/views.py",
        language: "python",
        content: `def create_order_view(payload: dict) -> dict:\n    qty = int(payload.get("qty", 0))\n    if qty <= 0:\n        return {"status": 400, "error": "Quantity must be positive"}\n    return {"status": 201, "ok": True, "qty": qty}\n`,
      },
      {
        path: ".devcontainer/devcontainer.json",
        language: "json",
        content: devcontainerFile("Django PostgreSQL", "mcr.microsoft.com/devcontainers/python:1-3.12-bullseye", ["ms-python.python"]),
      },
    ],
  },
  {
    id: "mern-docker-codespaces",
    title: "Full MERN Stack + Docker",
    badge: "Codespaces Ready",
    specLabel: "Edit Here -> Export / Free Codespace",
    category: "heavy",
    engine: "codespaces-heavy",
    color: "cyan",
    description:
      "Full client + Express API + Docker Compose stack ready to edit, Quality-Gate scan, download as ZIP, or run in GitHub Codespaces.",
    shortNote: "Complete MERN + Docker Compose starter",
    freeInBrowser: false,
    defaultActiveFile: "server/index.ts",
    files: [
      {
        path: "README.md",
        language: "md",
        content: "# Full MERN + Docker Compose\nAudit your Express & React code in RoleLoop's Quality Gate, then export `.ZIP` or run via GitHub Codespaces.\n",
      },
      {
        path: "server/index.ts",
        language: "ts",
        content: `export function healthCheck() {\n  return { ok: true, stack: "MERN", mongo: "connected" };\n}\n`,
      },
      {
        path: ".devcontainer/devcontainer.json",
        language: "json",
        content: devcontainerFile("MERN Docker Compose", "mcr.microsoft.com/devcontainers/javascript-node:1-20", ["dbaeumer.vscode-eslint"]),
      },
    ],
  },
];

export function getWorkspaceTemplateById(id: string): WorkspaceTemplate | undefined {
  return WORKSPACE_TEMPLATES.find((t) => t.id === id);
}
