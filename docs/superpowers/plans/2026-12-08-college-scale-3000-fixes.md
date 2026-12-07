# RoleLoop 3,000-Student Scale & Persistence Hardening Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Eliminate the 5 production scale/persistence bottlenecks so RoleLoop reliably supports 3,000+ active students without breaking existing features, UI behavior, or local dev/test flows.

**Architecture:** Fix scoped cold-start Postgres persistence (`pgHydrated = false` paths), introduce indexed SQL lookup columns (`github_username`, `institution_id`, `assignee_id`, `submitted_by`) with AES-encrypted backfill so `/portfolio`, `/institute`, and `/recruiter` hydrate only needed rows, accelerate & cache batch plagiarism scanning, and replace 5s/6s background polling with 30s visibility-aware polling.

**Tech Stack:** Next.js 15, React 19, TypeScript 5.8, PostgreSQL (`pg`), Vitest 3.2.

## Global Constraints

- Preserve all existing API shapes, UI rendering (`duplicateAlerts` visible on `/institute`), and local dev/test mode (`!process.env.DATABASE_URL` continues using `.data/roleloop-db.json` and seed state).
- Backfill new `sf_users`, `sf_subtasks`, and `sf_artifacts` lookup columns from AES-256-GCM encrypted `data` via JS `decryptAtRest` on startup so pre-existing Postgres rows never 404.
- Keep `PG_POOL_MAX` bounded cleanly (`3` on Vercel serverless, `5` default elsewhere unless overridden by `process.env.PG_POOL_MAX`).

## Review Focus

- Cold-start serverless request on `/api/daily` advancing sprint or switching role when `pgHydrated === false` must still persist `sf_student_progress` to Postgres.
- Pre-existing Postgres user rows created before `github_username`/`institution_id` columns existed must resolve on `/portfolio/[username]` and `/institute`.
- Brand-new empty Postgres database must still auto-seed demo institutions/users on first scoped load.
- Identical/near-identical large submission batches must detect exact/shingle duplicates without $O(N^2)$ hangs on repeated `/institute` searches/pagination.
- Background browser tabs (`visibilityState === "hidden"`) must pause chat/standup polling and immediately sync once visible again.

---

### Task 1: Fix Cold-Start Postgres Writes & Local JSON Dump Guard

**Files:**
- Modify: `src/repositories/pg-adapter.ts`
- Modify: `src/repositories/store.ts`
- Test: `tests/domain/scale-hardening.test.ts`

- [ ] **Step 1: Write failing tests for cold-start persistence & JSON dump guard**
- [ ] **Step 2: Run targeted vitest file to verify failure**
- [ ] **Step 3: Implement `upsertNormalizedInstitution`, `shouldWriteLocalDbFile()`, and direct normalized writes in `submitStudentDailyTask`, `switchSandboxRole`, `toggleInstituteExamHoliday`, `addInstituteMentorNote`, `resetStudentPasswordByInstitute`**
- [ ] **Step 4: Run targeted vitest file to verify pass**

### Task 2: Indexed Pool & Scoped Loaders for Portfolio, Institute & Recruiter

**Files:**
- Modify: `src/repositories/pg-adapter.ts`
- Modify: `src/repositories/store.ts`
- Modify: `src/app/api/institute/route.ts`
- Modify: `src/app/portfolio/[username]/page.tsx`
- Modify: `src/app/portfolio/[username]/opengraph-image.tsx`
- Modify: `src/app/recruiter/[code]/page.tsx`
- Test: `tests/domain/pg-adapter.test.ts`

- [ ] **Step 1: Write failing tests for `getDefaultPgPoolMax` and scoped portfolio/institution loader contracts without `DATABASE_URL`**
- [ ] **Step 2: Run targeted vitest file to verify failure**
- [ ] **Step 3: Implement `getDefaultPgPoolMax`, indexed lookup columns + AES backfill in `ensureTables()`, `loadScopedPortfolioByUsernameFromPostgres()`, `hydratePortfolioByUsernameFromPostgres()`, `ensurePostgresSeededOnce()`, and wire routes**
- [ ] **Step 4: Run targeted vitest file to verify pass**

### Task 3: Fast, Cached Plagiarism Scanning in `plagiarism.ts` & `store.ts`

**Files:**
- Modify: `src/domain/plagiarism.ts`
- Modify: `src/repositories/store.ts`
- Test: `tests/domain/scale-hardening.test.ts`

- [ ] **Step 1: Write failing tests verifying exact-hash fast path, 3,000-sample batch completion under budget, and cached dashboard invalidation when a student submits new work**
- [ ] **Step 2: Run targeted vitest file to verify failure**
- [ ] **Step 3: Optimize `detectBatchDuplicateSubmissions` with exact-hash pre-grouping & bounded candidate comparison, and add per-institution TTL cache + invalidation in `store.ts`**
- [ ] **Step 4: Run targeted vitest file to verify pass**

### Task 4: Visibility-Aware Polling for `SquadChatPanel` & `StandupPanel`

**Files:**
- Create: `src/lib/visibility-polling.ts`
- Modify: `src/components/workspace/SquadChatPanel.tsx`
- Modify: `src/components/workspace/StandupPanel.tsx`
- Test: `tests/domain/scale-hardening.test.ts`

- [ ] **Step 1: Write failing test for `startVisibilityAwarePoll` (pauses when hidden, fires on visible, runs at 30s)**
- [ ] **Step 2: Run targeted vitest file to verify failure**
- [ ] **Step 3: Implement `startVisibilityAwarePoll` and wire `SquadChatPanel` & `StandupPanel` to 30,000ms**
- [ ] **Step 4: Run targeted vitest file to verify pass**

### Task 5: Full Suite, Typecheck, Build & Diff Review

- [ ] **Step 1: Run `npx vitest run` (all 22 test files)**
- [ ] **Step 2: Run `npm run lint` (`tsc --noEmit`)**
- [ ] **Step 3: Run `npm run build` (`next build`)**
- [ ] **Step 4: Inspect `git diff` cleanly to ensure zero regressions or stray edits**
