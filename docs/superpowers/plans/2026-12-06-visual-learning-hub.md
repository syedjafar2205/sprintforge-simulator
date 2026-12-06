# Visual Learning Hub Complete Rebuild Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Completely replace RoleLoop’s `/learn` page with a clean-slate interactive visual learning studio delivering `57` SQL lessons (`9` modules), `86` Java & Python Algorithm lessons (`14` modules), `40` System Design lessons (`9` modules), and `76` Applied Engineering visual lessons (`Backend APIs`, `JS & React`, `DevOps & CI`, `Company Tools`, `ML`, `LLMs` = `259` total) with bespoke animated SVG engines in RoleLoop’s Jellykit Neo-Brutalist theme.

**Architecture:** Modular lazy-loaded track datasets under `src/domain/visual-syllabus/` feed 4 specialized SVG/Telemetry visual engines (`SqlCanvasEngine`, `AlgoCanvasEngine`, `SystemDesignCanvasEngine`, `AppliedTechCanvasEngine`) inside a stripped-down, clutter-free Studio Shell on `/learn` (Course Accordion Drawer + Animated Stage + Bottom Step Bar + Right Narrative/Code/Telemetry Panel + Collapsible Live Code/SQL Drawer + Top-Bar Cheatsheets & Search).

**Tech Stack:** Next.js 15 App Router, React 19, TypeScript, Tailwind v4 + Jellykit CSS tokens, custom SVG isometric/grid animators, Pyodide WASM + Web Worker JS + `sql-sandbox` / browser SQL WASM, Vitest, Playwright E2E.

**Spec:** `docs/superpowers/specs/2026-12-06-visual-learning-hub-design.md`

## Global Constraints
- 100% original copy, SVG art, schemas, code snippets, and telemetry data authored for RoleLoop (no verbatim third-party prose or source).
- Every track (`sql`, `algo`/`java`/`python`/`dsa`, `sysdesign`, `backend`, `js_react`, `devops`, `tools`, `ml`, `llm`) MUST render via interactive animated visual canvas + bottom `1..N` step bar + right step card—never old bullet-list text cards.
- Jellykit Neo-Brutalist UI framework (`--paper`, `--surface`, `--ink`, `--yellow`, `--acid`, `--coral`, `--cyan`, `--lavender`) supporting both Light and Dark themes cleanly.
- Zero horizontal overflow at `375×812` Mobile and `1440×900` Desktop; `/learn` First Load JS kept lean via `dynamic import` per track.
- Preserve `<AppShell>` outer chrome (`Hide menu` / `Show menu` toggles) plus a Fullscreen Stage button on the canvas toolbar.
- Legacy query params (`?track=java|python|dsa|sql|sysdesign|devops|tools|js_react|ml|llm&phase=N`) resolve cleanly without broken links.
- Never stage or touch the untracked `founder/` directory.

## Review Focus
- Deep-link compatibility across `/workspace`, `roles.ts`, `tech-interview-engine.ts`, and `pr-bug-hunt.ts` (`?track=` + legacy `?phase=1..15` mapping).
- Zero horizontal scroll (`scrollWidth <= innerWidth`) on `375×812` across pan/zoom SQL tables, 3D Algo stages, Telemetry cards, and Course Drawer.
- Dark mode contrast parity (`#1b1b1a` / dark surfaces vs `--yellow`/`--acid`/`--coral` fills always keep readable foreground text).
- Auto-completion & `/api/tools/state` persistence (`masteredTopicIds`) when reaching final step without spamming redundant network calls.
- Collapsible Live Sandbox Drawer switches cleanly between Python (WASM), SQL, JS, and read-only Java + `"Run Equivalent Python"` prompt.

---

### Task 1: Visual Syllabus Contracts, Catalog & Legacy Deep-Link Resolver

**Files:**
- Create: `src/domain/visual-syllabus/types.ts`
- Create: `src/domain/visual-syllabus/catalog.ts`
- Modify: `src/domain/roles.ts:436-453`
- Test: `tests/domain/visual-syllabus.test.ts`

**Interfaces:**
- Exports `VisualTrackId`, `VisualTrackMeta`, `VisualStepTag`, `SqlVisualLesson`, `AlgoVisualLesson`, `SysDesignVisualLesson`, `AppliedVisualLesson`, `AnyVisualLesson`, `VisualModule<T>`, `VisualTrack<T>`.
- Exports `VISUAL_TRACK_CATALOG`, `resolveLegacyTrackAndModule(trackParam, phaseParam)`, `loadVisualTrack(trackId)`, `searchAllVisualLessons(query)`.

- [ ] **Step 1: Write failing unit tests in `tests/domain/visual-syllabus.test.ts` testing catalog counts (9 tracks, 259 planned topics) and legacy `?track=python&phase=6` / `?track=sql&phase=12` resolution.**
- [ ] **Step 2: Create `src/domain/visual-syllabus/types.ts` with crisp discriminated interfaces for all 4 engine families (`sql`, `algo`, `sysdesign`, `applied`).**
- [ ] **Step 3: Create `src/domain/visual-syllabus/catalog.ts` with track metadata, `resolveTrackRoute`, lazy `loadVisualTrack(id)`, and full-catalog search helper.**
- [ ] **Step 4: Update `getLearnLinkForRole` in `src/domain/roles.ts` so `backend` points to `/learn?track=backend&module=1` while `data_eng` points to `/learn?track=sql&phase=3` (auto-mapped to Joins/Queries).**
- [ ] **Step 5: Run Vitest on `tests/domain/visual-syllabus.test.ts` to verify core contracts pass.**

---

### Task 2: Complete SQL DB (`9` Modules · `57` Lessons) Visual Syllabus

**Files:**
- Create: `src/domain/visual-syllabus/sql-part1.ts` (Modules 01–03: Tables & Queries [8], Joins [8], Aggregation [8] = 24 lessons)
- Create: `src/domain/visual-syllabus/sql-part2.ts` (Modules 04–06: Subqueries/CTEs/Sets [7], Window Functions [6], Changing Data [5] = 18 lessons)
- Create: `src/domain/visual-syllabus/sql-part3.ts` (Modules 07–09: Indexes & Performance [5], Databases in Real Apps [5], Designing Tables [5] = 15 lessons)
- Create: `src/domain/visual-syllabus/sql.ts` (combines 9 modules = 57 lessons)

- [ ] **Step 1: Author `sql-part1.ts` (`24` lessons) with genuine step-by-step table states, row highlights, connector mode (`tables_join` / `agg_bucket`), `Runs As` clauses, `Result Set`, App preview, `CONCEPT / QUERY / WATCH OUT`, and sandbox-compatible demo queries.**
- [ ] **Step 2: Author `sql-part2.ts` (`18` lessons) using `tables_join` (CTEs/Union/Intersect/Except), `partition_bands` (`PARTITION BY`, `ROW_NUMBER/RANK`, `LAG/LEAD`, running totals), and `schema_tx` (`INSERT/UPDATE/DELETE`, Cascades, Upserts, Transactions).**
- [ ] **Step 3: Author `sql-part3.ts` (`15` lessons) using `btree_index` (Index lookup, B-Trees, Composite indexes, Query plans) and `schema_tx` (SQL injection vs params, N+1, Keyset Pagination, Concurrency, Normalization, Denormalization).**
- [ ] **Step 4: Export unified `SQL_VISUAL_TRACK` in `sql.ts` and assert all 9 modules / 57 lessons in `tests/domain/visual-syllabus.test.ts`.**

---

### Task 3: Complete Java & Python Algo (`14` Modules · `86` Lessons) Visual Syllabus

**Files:**
- Create: `src/domain/visual-syllabus/algo-part1.ts` (Modules 01–04: Foundations [4], Arrays & Strings [10], Linked Lists [6], Stacks & Queues [7] = 27 lessons)
- Create: `src/domain/visual-syllabus/algo-part2.ts` (Modules 05–08: Hashing [5], Trees [8], Heaps [6], Graphs [13] = 32 lessons)
- Create: `src/domain/visual-syllabus/algo-part3.ts` (Modules 09–14: Sorting & Searching [8], Greedy [3], Backtracking [4], Dynamic Programming [8], Bit Manipulation [3], Hard Problems [1] = 27 lessons)
- Create: `src/domain/visual-syllabus/algo.ts` (combines 14 modules = 86 dual-language lessons)

- [ ] **Step 1: Author `algo-part1.ts` (`27` lessons) with `complexity_bars`, `array_pointers`, `linked_nodes`, `stack_queue_heap` visuals, both `javaCode` & `pythonCode`, `activeLines`, `Notice`, and `Steps taken` readouts.**
- [ ] **Step 2: Author `algo-part2.ts` (`32` lessons) with `hash_buckets`, `tree_graph`, and `stack_queue_heap` visuals + full Java & Python synchronized code steps.**
- [ ] **Step 3: Author `algo-part3.ts` (`27` lessons) with `array_pointers` (Binary Search / Sorts), `dp_matrix_bits` (DP slabs / Bitmasks / Backtracking), and `complexity_bars` (P vs NP) in Java & Python.**
- [ ] **Step 4: Export `ALGO_VISUAL_TRACK` in `algo.ts` and validate all 14 modules / 86 lessons (`javaCode`, `pythonCode`, `steps.length >= 3`, valid visual stage data) in Vitest.**

---

### Task 4: System Design (`9` Modules · `40` Lessons) + Applied Tracks (`76` Lessons)

**Files:**
- Create: `src/domain/visual-syllabus/sysdesign.ts` (9 modules · 40 lessons with packet legends, isometric topologies, adaptive telemetry metrics, `What changed` diffs, `You'll learn` goals)
- Create: `src/domain/visual-syllabus/applied-backend-devops-tools.ts` (`Backend APIs (Java & Python)` [12], `DevOps & CI` [12], `Company Tools` [12] using animated packet/pipeline & telemetry engine)
- Create: `src/domain/visual-syllabus/applied-js-ai.ts` (`JS & React` [16], `Machine Learning` [12], `LLMs & Agents` [12] using animated UI/EventLoop/Tensor/RAG SVG engine)

- [ ] **Step 1: Author `sysdesign.ts` covering all 40 lessons across Modules 01–09.**
- [ ] **Step 2: Author `applied-backend-devops-tools.ts` (`36` lessons) reusing rich network/pipeline/telemetry visual animations.**
- [ ] **Step 3: Author `applied-js-ai.ts` (`40` lessons) with interactive state-diagram stages (Event Loop, VDOM Reconciliation, Gradient Descent, RAG Pipeline).**
- [ ] **Step 4: Expand `tests/domain/visual-syllabus.test.ts` to assert all 259 lessons across every track pass schema, code/SQL validity, and step checks.**

---

### Task 5: Build the 4 Visual Canvas Engines & Clean Studio UI Components

**Files:**
- Create: `src/components/learn/engines/SqlCanvasEngine.tsx`
- Create: `src/components/learn/engines/AlgoCanvasEngine.tsx`
- Create: `src/components/learn/engines/SystemDesignCanvasEngine.tsx`
- Create: `src/components/learn/engines/AppliedTechCanvasEngine.tsx`
- Create: `src/components/learn/CourseDrawer.tsx`
- Create: `src/components/learn/CheatsheetModal.tsx`
- Create: `src/components/learn/LiveSandboxDrawer.tsx`
- Create: `src/components/learn/VisualStudioShell.tsx`

- [ ] **Step 1: Build `SqlCanvasEngine.tsx` (pan/zoom stage, 3-zone Database->Result->App curved SVG connectors, `partition_bands`, `btree_index`, `schema_tx`, Autoplay `P`, Replay `R`, Camera Fit `F`, Result Set table, `Runs As` clause strip).**
- [ ] **Step 2: Build `AlgoCanvasEngine.tsx` (isometric diamond SVG grid, subtle shadow filters & hatched blocks, renderers for bars, arrays/pointers, linked lists, stacks/queues/heaps, hash buckets, trees/graphs, DP slabs, bit masks, plus Java ⇄ Python line-highlighted code card and readout panel).**
- [ ] **Step 3: Build `SystemDesignCanvasEngine.tsx` (isometric 3D nodes, animated moving packet dots along paths, adaptive 4–5 card Telemetry Bar, server load pills, `What changed` diffs, `You'll learn` auto-checks, `Space`/`R`/Fullscreen controls).**
- [ ] **Step 4: Build `AppliedTechCanvasEngine.tsx` (matching Studio look-and-feel for Event Loop / React VDOM / Tensor Loss / RAG Vector flow + line-highlighted JS/Python code & state inspector).**
- [ ] **Step 5: Build `CourseDrawer.tsx` (single-open module accordion + checkmarks + progress), `CheatsheetModal.tsx` (SQL / Algo Big-O / System Design / HTTP / Git quick cards), `LiveSandboxDrawer.tsx` (Pyodide Python + Browser SQL + JS Worker + Read-only Java note), and `VisualStudioShell.tsx` tying keyboard shortcuts (`ArrowLeft`/`ArrowRight`/`P`/`R`/`Space`/`Ctrl+K`), search, auto-completion persistence (`/api/tools/state`), and responsive Mobile `375px` layout together cleanly.**

---

### Task 6: Wire `/learn`, Retire Legacy Bloat, Full Verification & Deploy

**Files:**
- Replace: `src/app/learn/page.tsx`
- Clean up / retire: `src/domain/academy.ts`, `src/domain/academy-types.ts`, `src/domain/academy-catalog.ts`, `src/domain/academy-tracks/*`, `src/domain/academy-data-*`, `src/domain/academy-extra-1.ts`, `src/domain/visual-lessons.ts`, `src/components/learn/VisualStepper.tsx`, `src/components/learn/SqlVisualCanvas.tsx`, `src/components/learn/AlgoStepCanvas.tsx`, `src/components/learn/SystemDesignFlowCanvas.tsx`, `src/components/learn/InteractiveLearningEngine.tsx`, `tests/domain/academy.test.ts`, `tests/domain/visual-lessons.test.ts` (verify no remaining imports across `src/` or `tests/` first!)
- Check/Update: `src/domain/tech-interview-engine.ts`, `src/domain/pr-bug-hunt.ts`, `e2e/roleloop.spec.ts`

- [ ] **Step 1: Replace `src/app/learn/page.tsx` with clean `VisualStudioShell` inside `<AppShell>`.**
- [ ] **Step 2: Grep for any remaining imports of retired `academy*` or old `VisualStepper`/`visual-lessons` files across `src/`, `tests/`, and `e2e/`, update or remove legacy files safely.**
- [ ] **Step 3: Run `tsc --noEmit`, full `vitest run`, `next build`, and full `@playwright/test` E2E (`roleloop.spec.ts`) on a clean DB.**
- [ ] **Step 4: Visual Browser QA check on Desktop (`1440×900`) & Mobile (`375×812`) across SQL, Java/Python Algo, System Design, Backend APIs, DevOps, JS/React, ML & LLM tracks + Dark Mode.**
- [ ] **Step 5: Commit clean chunks, push to `feat/mvp-simulator` & `main`, and verify `200 OK` live on `https://www.roleloop.in`.**
