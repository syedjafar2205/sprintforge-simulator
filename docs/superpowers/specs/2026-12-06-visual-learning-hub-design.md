# Design Specification: Complete Visual Learning Hub Rebuild (`/learn`)

**Date:** 2026-12-06  
**Approach Selected:** Approach A — Clean-Slate Visual Engine Replacement & Full Syllabus Rebuild (Jellykit Neo-Brutalist Theme)  
**Workflow:** Superpowers (`brainstorming` → Builder Check Resolved → `writing-plans` → `subagent-driven-development`)

---

## 1. Intent & Why
Replace RoleLoop’s existing text-heavy `/learn` completely with an interactive, visual-first learning studio modeled strictly on the UX mechanics, step-driven diagrams, and complete module curricula of:
1. **SQL DB** (`9` modules · `57` lessons — matching *Well-Structured Queries* syllabus)
2. **Algorithms for Java & Python** (`14` modules · `86` dual-language lessons in **both Java and Python** — matching *Algo Lab / Byte-Sized Algorithms* syllabus)
3. **System Design** (`9` modules · `40` lessons — matching *Designed to Scale* syllabus)
4. **Backend APIs + Applied Role Tracks** (`Backend APIs (Java Spring & Python FastAPI)` `12`, `JS & React` `16`, `DevOps & CI` `12`, `Company Tools` `12`, `Machine Learning` `12`, `LLMs & Agents` `12` — totaling **259** bespoke interactive visual lessons across 9 clean tracks, with `?track=dsa`, `?track=java`, and `?track=python` opening the unified Algo Lab pre-set to the chosen language!)

### Goals & Anti-Goals
- **Remove Old Clutter:** Strip out `Simple Human Explanation`, bulleted line-by-line dumps, inline `Simple Words Dictionary`, static `Quick Flow` boxes, `Spot the Production Bug` MCQ blocks, `Flashcards`, `2-Q Phase Checks`, `Review Queue`, and legacy 15-phase dropdowns from `/learn`.
- **Keep Focused Practice Clean:** Keep a compact top-bar **`Cheatsheets`** view (matching the reference sites), auto-mark lesson completion on visiting the final step (`Progress X/Y` persisted via `/api/tools/state` `masteredTopicIds` + `localStorage`), a collapsible **`Run Code / SQL Live` Drawer** (tucked cleanly behind a toggle button until clicked), and direct top-bar links to **Playground (`120 Coding Qs & 30 Exams`)**.
- **100% Original Authoring:** Match the exact curriculum taxonomy and visual mechanics observed, while authoring **100% original** plain-English explanations, SVG components, SQL schemas/queries, Java & Python code, and telemetry scenarios in RoleLoop's Jellykit Neo-Brutalist theme (Light & Dark mode, Desktop `1440×900`, Mobile `375×812`).
- **Keep Global Workspace Integration Alive:** Render inside `<AppShell>` (preserving RoleLoop sidebar + dark-mode + `Hide menu`/`Show menu` E2E selectors) with a **Fullscreen Canvas** toggle that expands the animated studio stage to full viewport. Map all legacy `/learn?track=...&phase=1..15` deep-links from `/workspace`, `roles.ts`, `tech-interview-engine.ts`, and `pr-bug-hunt.ts` cleanly onto the new track/module IDs.

---

## 2. Canonical Track & Module Taxonomy (259 Interactive Visual Lessons)

### Track A: SQL DB (`sql` — `9` Modules · `57` Lessons)
1. **01. Tables & Queries (8):** How apps talk to databases; Tables, rows & columns; SELECT; Filtering with WHERE; ORDER BY & LIMIT; DISTINCT; NULL; CASE
2. **02. Joins (8):** Keys & relationships; INNER JOIN; LEFT JOIN; RIGHT & FULL OUTER JOIN; CROSS JOIN; Self join; The WHERE that undoes a LEFT JOIN; EXISTS & NOT EXISTS
3. **03. Aggregation (8):** COUNT, SUM, AVG, MIN, MAX; Working with dates; GROUP BY; Row explosion; WHERE vs HAVING; COUNT(*) vs COUNT(column); Pivoting; The order a query runs in
4. **04. Subqueries, CTEs & Sets (7):** Subqueries; Correlated subqueries; CTEs; Recursive CTEs; Views; UNION & UNION ALL; INTERSECT & EXCEPT
5. **05. Window Functions (6):** Windows vs GROUP BY; PARTITION BY; ROW_NUMBER, RANK, DENSE_RANK; Top N per group; Running totals & moving averages; LAG & LEAD
6. **06. Changing Data (5):** INSERT, UPDATE, DELETE; Keys & constraints; Foreign keys & cascades; Upserts; Transactions
7. **07. Indexes & Performance (5):** How an index works; B-trees; Composite indexes; The cost of indexes; Reading a query plan
8. **08. Databases in Real Apps (5):** SQL injection & parameters; N+1 queries; Pagination that holds up; Two users at once; Changing a live schema
9. **09. Designing Tables (5):** Normalization; One-to-many & many-to-many; Choosing keys; Data types; When to denormalize

### Track B: Algorithms for Java & Python (`algo` / `?track=java` / `?track=python` / `?track=dsa` — `14` Modules · `86` Lessons)
Every lesson includes both **Java** and **Python** synchronized code cards, line highlights, and interactive isometric/SVG visualizations:
1. **01. Foundations (4):** Big-O Notation; Memory & Pointers; Recursion; Divide & Conquer
2. **02. Arrays & Strings (10):** Arrays; Dynamic Arrays; Two Pointers; Sliding Window; Prefix Sums; Maximum Subarray; Merge Intervals; Pattern Matching; KMP Search; 2D Arrays
3. **03. Linked Lists (6):** Singly Linked Lists; Doubly Linked Lists; Fast & Slow Pointers; Reversing a List; Merging Sorted Lists; LRU Cache
4. **04. Stacks & Queues (7):** Stacks; Balanced Brackets; Queues; Circular Buffer; Deques; Monotonic Stack; Monotonic Queue
5. **05. Hashing (5):** Hash Tables; Collision Handling; Resizing & Rehashing; Sets & Maps; Bloom Filters
6. **06. Trees (8):** Binary Trees; Tree Traversals; Lowest Common Ancestor; Binary Search Trees; BST Deletion; Balanced Trees; Tries; Segment Trees
7. **07. Heaps (6):** Binary Heaps; Building a Heap; Priority Queues; Top-K Problems; Median of a Stream; Heap Sort
8. **08. Graphs (13):** Graph Representation; Breadth-First Search; Depth-First Search; Connected Components; Cycle Detection; Topological Sort; Strongly Connected Components; Shortest Paths; Bellman–Ford; Floyd–Warshall; Union-Find; Minimum Spanning Trees; Prim’s Algorithm
9. **09. Sorting & Searching (8):** Binary Search; Binary Search on the Answer; Simple Sorts; Merge Sort; Quick Sort; Quickselect; Counting & Radix Sort; Stability & the Sorting Limit
10. **10. Greedy Algorithms (3):** Interval Scheduling; Huffman Coding; When Greedy Fails
11. **11. Backtracking (4):** Subsets; Permutations; N-Queens; Solving a Maze
12. **12. Dynamic Programming (8):** Memoization; Tabulation; Grid Paths; Knapsack; Coin Change; Longest Increasing Subsequence; Sequences; Edit Distance
13. **13. Bit Manipulation (3):** Bits & Masks; Bit Tricks; Bitsets
14. **14. Hard Problems (1):** P vs NP

### Track C: System Design (`sysdesign` — `9` Modules · `40` Lessons)
1. **01. Foundations (3):** How a Request Travels; Latency & Throughput; Napkin Math
2. **02. Scaling (5):** Vertical vs Horizontal; Load Balancing; Stateless Services; Caching; Content Delivery
3. **03. Data & Storage (11):** SQL vs NoSQL; Indexes; Storage Engines; Replication; Sharding; Consistent Hashing; Unique IDs at Scale; CAP & Consistency; Consensus & Leaders; Transactions & Isolation; Files & Media
4. **04. Communication (4):** REST, RPC & GraphQL; Message Queues; Pub/Sub & Events; Real-time Updates
5. **05. Reliability (4):** Redundancy & Failover; Rate Limiting; Timeouts & Retries; Observability
6. **06. Architecture (4):** Monolith vs Microservices; Service Discovery; Sagas & Distributed Tx; Batch & Stream Processing
7. **07. Security (3):** Authentication; Authorization; Encryption & Secrets
8. **08. Shipping (2):** Testing; CI/CD & Deployments
9. **09. Whole Systems (4):** HLD & LLD; Design a URL Shortener; Design a News Feed; Design a Chat System

### Track D–I: Applied Engineering Visual Tracks (`76` Curated Visual Lessons)
- **Backend APIs — Java Spring & Python FastAPI (`backend` — `12` lessons across 3 modules):** REST Routing & Validation; Auth, ORM & Migrations; Async Jobs, Caching & Rate Guards.
- **JS & React (`js_react` — `16` lessons across 4 modules):** Event Loop & Closures; TypeScript Narrowing; React State & Reconciliation; Forms, Accessibility & Optimistic UI.
- **DevOps & CI (`devops` — `12` lessons across 3 modules):** Docker Multi-Stage & Nginx; CI/CD Pipelines & Env Secrets; Observability, Alerts & Zero-Downtime Rollbacks.
- **Company Tools (`tools` — `12` lessons across 3 modules):** Jira Acceptance Criteria & Estimations; Git Branching, Rebasing & Code Reviews; Postman API Testing & Sentry Crash Triage.
- **Machine Learning (`ml` — `12` lessons across 3 modules):** Pandas/NumPy Features & Splits; Linear/Tree Models & Gradient Descent; Precision/Recall Curves, Cross-Validation & Drift.
- **LLMs & Agents (`llm` — `12` lessons across 3 modules):** Tokens & Embeddings; Vector Search & Chunking (RAG); Structured JSON Tools, Evals & Guardrails.

---

## 3. Clean-Slate Layout, Engines & Execution Rules

### 3.1 Clean Studio Layout
- **Top Studio Header:** Course Accordion Drawer toggle + progress pill (`N / Total`), Compact Track tabs + `Search (Ctrl+K)` + `Cheatsheets` toggle + `Run Code / SQL Live` drawer toggle + `Practice Exams` link.
- **Left/Center Visual Stage:** Floating dock (`Autoplay P`, `Replay R`, `Pause Space`, Pan/Zoom `-` `Fit F` `+` for SQL, `Fullscreen` button) + Domain SVG Engine + Bottom Horizontal Step Bar (`In this lesson · Step N / M` with `<` / `>` buttons and `ArrowLeft`/`ArrowRight` shortcuts).
- **Right Narrative & Synchronized Cards:**
  - Step card: `STEP N / M` + tag (`CONCEPT`, `QUERY`, `PATTERN`, `GROW`, `NARROW`, `STEP`, `FILL`, `SETUP`, `TECHNIQUE`, `PROBLEM`, `WATCH OUT`), plain-English explanation, `Notice`/`Key Idea` callout, `Back`/`Next` buttons.
  - Lower synced cards: `Result Set` + `SQL` (`Runs As` clause strip) for SQL; `Java ⇄ Python` toggle + active-line code + state metrics for Algo; `What Changed` diffs + `You'll Learn` checklist (paired with top-bar Telemetry Strip) for System Design / Backend / DevOps / Tools; Synced Code + State Pipeline readout for JS/ML/LLM.

### 3.2 Live Sandbox Drawer Rules (`Run Code / SQL Live`)
- **SQL:** Uses browser SQL execution (`runSqlInBrowserWasm` backed by `sql.js` installed as a lightweight dependency for both browser + Vitest verification, or SQLite-compatible table seeding per lesson, with clearPostgres/SQL notes where a lesson demonstrates Postgres syntax like `ILIKE` or `EXPLAIN`).
- **Python & JS/React:** Executes live in browser via Pyodide WASM and isolated Web Worker JS sandbox.
- **Java:** Since browser has no zero-cost JVM compiler, Algo lessons show full Java + Python reference steps, and if a user opens the live runner while in Java view, offers a 1-click **"Run Equivalent Python Live (WASM)"** note + link to Java Guided Practice in `/playground`.

### 3.3 Legacy URL & Cleanup Decisions (Settled)
- `/learn?track=sql` → SQL DB (`57`)
- `/learn?track=java` → Algo Lab (`86`, Java default)
- `/learn?track=python` → Algo Lab (`86`, Python default)
- `/learn?track=dsa` → Algo Lab (`86`, Python/Java selectable)
- `/learn?track=backend` → Backend APIs (`12`, Spring Boot & FastAPI)
- `/learn?track=sysdesign`, `devops`, `tools`, `js_react`, `ml`, `llm` → respective visual tracks.
- Legacy `?phase=N` params map cleanly to module index (`Math.min(Math.floor((phase - 1) * moduleCount / 15), moduleCount - 1)`), and backend-specific deep links from `roles.ts` / `pr-bug-hunt.ts` update cleanly to `backend` or module targets where helpful.
- Legacy `src/domain/academy-tracks/*`, `src/domain/academy.ts`, and `src/domain/visual-lessons.ts` are cleanly retired and replaced by lazy-loaded modules under `src/domain/visual-syllabus/` once migration & tests (`tests/domain/visual-syllabus.test.ts` replacing `academy.test.ts`) pass 100%.

---

## 4. What Is Left to the Implementation Plan (`writing-plans`)
- Exact module file splits inside `src/domain/visual-syllabus/` (`sql-part1..3.ts`, `algo-part1..5.ts`, `sysdesign.ts`, `applied-tracks.ts`, `index.ts`) so bundle chunks stay tiny and files remain easy to verify.
- Exact SVG primitive props and component signatures across `SqlCanvasEngine`, `AlgoCanvasEngine`, `SystemDesignCanvasEngine`, `AppliedTechCanvasEngine`.
- Milestone-by-milestone Vitest + Playwright verification gates.
