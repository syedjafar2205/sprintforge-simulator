# Company Sprint Simulator Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the Company Sprint Simulator web application with a 10–15 student group workspace, 9-role concurrent sprint pipeline, 10-Phase × 10-Sprint (100 Sprints) mandatory role rotation, deterministic fallback unblocking, GitHub PR/CI webhook verification, and a Jellykit-inspired (`jellykit.site`) neubrutalist paper-and-ink UI.

**Architecture:** Next.js (App Router, TypeScript) application using a clean domain-first architecture (`src/domain/` for role rotation, state machine, fallback engine, and 100-sprint blueprint generator; `src/repositories/` for a swappable storage layer supporting both instant local JSON/SQLite-style persistence and Supabase PostgreSQL; `src/components/jellykit/` for the exact `jellykit.site` design system). Automated tests use Vitest for all domain, API, and workflow logic.

**Tech Stack:** Next.js 15 (App Router, TypeScript), Tailwind CSS v4, Vitest, Lucide React, Supabase PostgreSQL schema + Local Dev Store, GitHub Actions/Webhooks.

**Spec:** `docs/superpowers/specs/2026-12-04-company-sprint-simulator-design.md`

## Global Constraints
- Groups support `min_seats = 10` and `max_seats = 15` across 9 core roles (with up to 2 co-seats on PO, Solution Designer, Scrum Master, and Test Lead when group size > 9).
- Phases 1–9 enforce `UNIQUE (group_id, user_id, role_id)` so no student repeats a role; Phase 10 (Sprints 91–100) is Capstone/Specialization allowing any role.
- 100 Sprints total = 10 Phases × 10 Sprints per Phase, 2-week sprint cadence (configurable demo acceleration).
- Zero runtime LLM cost: fallbacks and post-production incident logs are deterministic templates.
- UI must strictly match `https://jellykit.site` design tokens: warm paper `#eee9df` / surface `#f8f5ee`, ink `#2b2a27`, `2px` solid ink borders, hard offset shadows (`4px 4px 0 #3a3833`), tactile `.press` buttons, uppercase display headlines, mono `.label`s, `248px` sidebar, `56px` header, and light/dark mode (`[data-theme=dark]`).

## Review Focus
- **15-student Phase 9 rotation:** A 15-student group completing Phase 9 must never leave a student with zero valid unplayed roles.
- **Bug rework loop:** Manual QA rejecting a story spawns/reopens a bug subtask and moves the relevant Dev subtask back to `in_progress` without losing prior artifact history.
- **Fallback unblocking:** Triggering fallback on a stalled subtask sets `is_fallback_simulated = true`, attaches a deterministic template artifact, and unblocks downstream roles without corrupting Sprint N+1.
- **Sprint closure carryover:** Closing a sprint with unfinished stories carries them over to Sprint N+1 while marking finished stories `sprint_done`.
- **Tamper-resistant GitHub webhook:** Invalid webhook signatures are rejected with `401`, and valid `pull_request` / `check_run` events update the matching subtask's `ci_status`.

---

### Task 1: Project Scaffold & Jellykit Design System Tokens

**Files:**
- Create: `package.json`, `tsconfig.json`, `vitest.config.ts`, `next.config.ts`
- Create: `src/app/globals.css`, `src/app/layout.tsx`
- Create: `src/components/jellykit/ui.tsx` (Button, Card, Badge/Mark, Label, Input, ThemeToggle)
- Test: `tests/ui/jellykit-tokens.test.ts`

**Interfaces:**
- Produces: `Button`, `Card`, `Mark`, `Label`, `Input`, `ThemeToggle` in `src/components/jellykit/ui.tsx` and CSS custom properties (`--paper`, `--surface`, `--ink`, `--shadow-color`, `--bw`, `--sh`, `--blue`, `--coral`, `--acid`, `--yellow`, `--lavender`, `--pink`, `--mint`, `--orange`, `--cyan`) in `src/app/globals.css`.

- [ ] **Step 1: Initialize Next.js + TypeScript + Tailwind + Vitest project**
  Scaffold `package.json`, `tsconfig.json`, `next.config.ts`, and `vitest.config.ts` in `C:\Users\Syedj\.gemini\antigravity\scratch\company-sprint-simulator` and install dependencies (`next`, `react`, `react-dom`, `lucide-react`, `vitest`, `@vitejs/plugin-react`, `typescript`, `@types/react`, `@types/node`, `tailwindcss`).
- [ ] **Step 2: Write failing test for Jellykit design tokens**
  Create `tests/ui/jellykit-tokens.test.ts` asserting `src/app/globals.css` defines `--paper:#eee9df`, `--surface:#f8f5ee`, `--ink:#2b2a27`, `--bw:2px`, `--sh:4px 4px 0 var(--shadow-color)`, `.btn`, `.card`, `.press`, `.mark`, and `html[data-theme=dark]`.
- [ ] **Step 3: Run test to verify it fails**
  Run: `npx vitest run tests/ui/jellykit-tokens.test.ts` -> Expected: FAIL.
- [ ] **Step 4: Implement `src/app/globals.css`, `src/app/layout.tsx`, and `src/components/jellykit/ui.tsx`**
  Add exact `jellykit.site` CSS tokens, tactile `.press` / `.btn` / `.card` / `.mark` / `.label` / `.headline` classes, Inter + JetBrains Mono fonts, and reusable Jellykit React primitives.
- [ ] **Step 5: Run test to verify it passes**
  Run: `npx vitest run tests/ui/jellykit-tokens.test.ts` -> Expected: PASS.
- [ ] **Step 6: Commit**
  `git add -A && git commit -m "chore: scaffold Next.js app with Jellykit design tokens"`

---

### Task 2: Domain Models, Role Seat Allocation & 10-Phase Role Rotation Engine

**Files:**
- Create: `src/domain/types.ts`
- Create: `src/domain/roles.ts`
- Test: `tests/domain/role-rotation.test.ts`

**Interfaces:**
- Produces:
  - `RoleId` (`'po' | 'designer' | 'scrum_master' | 'frontend' | 'backend' | 'test_lead' | 'manual_qa' | 'auto_qa' | 'prod_ops'`)
  - `ROLE_CATALOG: Record<RoleId, RoleDefinition>` (with Jellykit color token per role: `--yellow`, `--lavender`, `--orange`, `--blue`, `--mint`, `--pink`, `--coral`, `--cyan`, `--acid`)
  - `getAvailableRolesForMember(groupMemberships: GroupMembership[], userId: string, phaseNumber: number, maxSeats?: number): RoleAvailability[]`
  - `assignRoleForPhase(groupMemberships: GroupMembership[], userId: string, roleId: RoleId, phaseNumber: number): GroupMembership`

- [ ] **Step 1: Write failing tests for role rotation & 15-student non-deadlock**
  Test in `tests/domain/role-rotation.test.ts`:
  - Rejects duplicate role in Phases 1–9 for the same student.
  - Allows up to 2 co-seats on single-seat roles when group size > 9 so 15 students can all rotate through Phases 1–9 without deadlock.
  - Allows any role in Phase 10 (Capstone).
- [ ] **Step 2: Run test to verify it fails**
  Run: `npx vitest run tests/domain/role-rotation.test.ts` -> Expected: FAIL.
- [ ] **Step 3: Implement `src/domain/types.ts` and `src/domain/roles.ts`**
  Define all core domain types (`User`, `Group`, `GroupMembership`, `Sprint`, `Story`, `Subtask`, `SubtaskArtifact`, `Standup`, `SprintBlueprint`) and the rotation/seat-allocation functions.
- [ ] **Step 4: Run test to verify it passes**
  Run: `npx vitest run tests/domain/role-rotation.test.ts` -> Expected: PASS.
- [ ] **Step 5: Commit**
  `git add src/domain/ tests/domain/ && git commit -m "feat: add 9-role catalog and 10-phase rotation engine"`

---

### Task 3: Ticket Hierarchy, State Machine & Deterministic Fallback Engine

**Files:**
- Create: `src/domain/workflow.ts`
- Test: `tests/domain/workflow.test.ts`

**Interfaces:**
- Consumes: `src/domain/types.ts` (`Story`, `Subtask`, `RoleId`, `SubtaskArtifact`)
- Produces:
  - `advanceSubtask(subtask: Subtask, artifact: Omit<SubtaskArtifact, 'id' | 'createdAt'>): { subtask: Subtask; artifact: SubtaskArtifact }`
  - `reportBugOnStory(story: Story, subtasks: Subtask[], targetRole: 'frontend' | 'backend', bugReport: { title: string; steps: string; expected: string; actual: string }, reporterId: string): { subtasks: Subtask[]; bugSubtask: Subtask }`
  - `triggerFallbackUnblock(subtask: Subtask, triggeredByUserId: string, actorRole: 'scrum_master' | 'mentor' | 'quorum'): { subtask: Subtask; artifact: SubtaskArtifact }`
  - `computeStoryStatus(subtasks: Subtask[]): StoryStatus`
  - `closeSprintWithCarryover(sprint: Sprint, stories: Story[], nextSprintId: string): { closedSprint: Sprint; completedCount: number; carriedOverStories: Story[] }`

- [ ] **Step 1: Write failing tests for concurrent subtasks, bug rework loops, fallback unblocking, and sprint carryover**
  Test in `tests/domain/workflow.test.ts`:
  - FE and BE subtasks can run concurrently once `design` is `done`.
  - `reportBugOnStory` increments `reworkCount` and moves target Dev subtask back to `in_progress`.
  - `triggerFallbackUnblock` sets `isFallbackSimulated = true`, `status = 'done'`, and attaches a deterministic template artifact.
  - `closeSprintWithCarryover` carries unfinished stories to `nextSprintId` and marks finished stories `sprint_done`.
- [ ] **Step 2: Run test to verify it fails**
  Run: `npx vitest run tests/domain/workflow.test.ts` -> Expected: FAIL.
- [ ] **Step 3: Implement `src/domain/workflow.ts`**
  Implement state transitions, peer-review gate for Dev PRs, bug rework loop, deterministic fallback artifact templates per role, and sprint closure carryover.
- [ ] **Step 4: Run test to verify it passes**
  Run: `npx vitest run tests/domain/workflow.test.ts` -> Expected: PASS.
- [ ] **Step 5: Commit**
  `git add src/domain/workflow.ts tests/domain/workflow.test.ts && git commit -m "feat: add story/subtask state machine, bug loops, and fallback engine"`

---

### Task 4: 100-Sprint Blueprint Engine (Sprints 1–3 + Sprints 4–100 Generator)

**Files:**
- Create: `src/domain/blueprints.ts`
- Test: `tests/domain/blueprints.test.ts`

**Interfaces:**
- Consumes: `src/domain/types.ts`
- Produces:
  - `PHASE_THEMES: PhaseTheme[]` (10 Phases)
  - `getSprintBlueprint(sprintNumber: number): SprintBlueprint` (1..100; Sprints 1–3 hand-authored rich blueprints, Sprints 4–100 deterministic parameterized generator)
  - `instantiateSprintStories(sprintId: string, blueprint: SprintBlueprint): { stories: Story[]; subtasks: Subtask[] }`

- [ ] **Step 1: Write failing tests for 100-sprint generator**
  Test in `tests/domain/blueprints.test.ts`:
  - `getSprintBlueprint(1)`..`getSprintBlueprint(100)` all succeed and map to Phases 1..10.
  - Every generated sprint spawns subtasks covering all active engineering/QA/release roles.
  - Rejects `sprintNumber < 1` or `> 100`.
- [ ] **Step 2: Run test to verify it fails**
  Run: `npx vitest run tests/domain/blueprints.test.ts` -> Expected: FAIL.
- [ ] **Step 3: Implement `src/domain/blueprints.ts`**
  Author Sprints 1–3 for the canonical E-Commerce/SaaS product and the 10-Phase deterministic generator for Sprints 4–100.
- [ ] **Step 4: Run test to verify it passes**
  Run: `npx vitest run tests/domain/blueprints.test.ts` -> Expected: PASS.
- [ ] **Step 5: Commit**
  `git add src/domain/blueprints.ts tests/domain/blueprints.test.ts && git commit -m "feat: add 100-sprint blueprint engine across 10 phases"`

---

### Task 5: Persistence Layer (Supabase Schema + Local Store & API Routes)

**Files:**
- Create: `supabase/migrations/001_initial_schema.sql`
- Create: `src/repositories/store.ts` (JSON-backed local store with seeded demo group of 12 students + Sprint 1 active so the app is immediately usable and testable)
- Create: `src/app/api/groups/route.ts`, `src/app/api/sprints/route.ts`, `src/app/api/subtasks/[id]/route.ts`, `src/app/api/standups/route.ts`
- Test: `tests/api/workflow-api.test.ts`

**Interfaces:**
- Consumes: `src/domain/roles.ts`, `src/domain/workflow.ts`, `src/domain/blueprints.ts`
- Produces: Typed store methods (`getGroupState`, `createGroup`, `joinGroupWithRole`, `submitSubtaskArtifact`, `reportBug`, `triggerFallback`, `closeSprint`, `addStandup`, `getPortfolioByUsername`) and REST endpoints.

- [ ] **Step 1: Write failing integration test for store & end-to-end sprint flow**
  Test creating a group, joining with roles, submitting artifacts across PO -> Designer -> FE/BE -> Manual QA (with bug loop) -> Auto QA -> Test Lead -> Prod Release, and closing Sprint 1 into Sprint 2.
- [ ] **Step 2: Run test to verify it fails**
  Run: `npx vitest run tests/api/workflow-api.test.ts` -> Expected: FAIL.
- [ ] **Step 3: Implement `supabase/migrations/001_initial_schema.sql`, `src/repositories/store.ts`, and API routes**
- [ ] **Step 4: Run test to verify it passes**
  Run: `npx vitest run tests/api/workflow-api.test.ts` -> Expected: PASS.
- [ ] **Step 5: Commit**
  `git add supabase/ src/repositories/ src/app/api/ tests/api/ && git commit -m "feat: add Supabase schema, local store, and sprint API routes"`

---

### Task 6: Jellykit Shell, Group Onboarding & 10-Phase Role Picker UI

**Files:**
- Create: `src/components/jellykit/AppShell.tsx` (`248px` sidebar + `56px` sticky header + mobile drawer + theme toggle + current user/role switcher)
- Create: `src/app/page.tsx` (Landing / Group Lobby + Quick Demo Login as Student or Mentor)
- Create: `src/app/groups/[groupId]/roles/page.tsx` (10–15 seat map + Phase-locked Role Picker)

**Interfaces:**
- Consumes: `src/components/jellykit/ui.tsx`, `src/domain/roles.ts`, `/api/groups`
- Produces: Complete Jellykit-styled navigation shell and Group/Role onboarding screens.

- [ ] **Step 1: Implement `AppShell.tsx` matching `jellykit.site` (`248px` sidebar, `56px` header, category color pills, tactile `.press` nav items)**
- [ ] **Step 2: Implement `src/app/page.tsx` and `src/app/groups/[groupId]/roles/page.tsx`**
- [ ] **Step 3: Verify TypeScript build passes**
  Run: `npx next typegen && npx tsc --noEmit` -> Expected: 0 errors.
- [ ] **Step 4: Commit**
  `git add src/components/ src/app/ && git commit -m "feat: add Jellykit navigation shell, lobby, and phase-locked role picker"`

---

### Task 7: Role-Filtered Sprint Workspace, Subtask Forms, Standup & Retro UI

**Files:**
- Create: `src/app/groups/[groupId]/workspace/page.tsx` (Role-filtered "My Queue" vs. "Full Team Board" toggle, 2-week Sprint countdown, Phase/Sprint progress bar 1–100)
- Create: `src/components/workspace/SubtaskDrawer.tsx` (Role-specific artifact submission forms for all 9 roles, Peer Review gate, Bug Report modal, and Scrum Master/Mentor "Unblock with Fallback" action)
- Create: `src/components/workspace/StandupPanel.tsx` (Async Daily Standup & Sprint Retro board)

**Interfaces:**
- Consumes: `src/components/jellykit/AppShell.tsx`, `/api/sprints`, `/api/subtasks/[id]`, `/api/standups`

- [ ] **Step 1: Implement `workspace/page.tsx`, `SubtaskDrawer.tsx`, and `StandupPanel.tsx` using Jellykit `.card`, `.card-accent`, `.btn`, `.mark`, and `.label` components**
- [ ] **Step 2: Verify TypeScript build passes**
  Run: `npx tsc --noEmit` -> Expected: 0 errors.
- [ ] **Step 3: Commit**
  `git add src/app/groups/ src/components/workspace/ && git commit -m "feat: add role-filtered sprint workspace, artifact drawer, and standups"`

---

### Task 8: GitHub PR/CI Webhook, Starter CI Workflow & Public Proof-of-Work Portfolio

**Files:**
- Create: `src/app/api/webhooks/github/route.ts` (HMAC-SHA256 signature verification + `pull_request`/`check_run` status sync)
- Create: `.github/workflows/sprint-ci-template.yml` (Starter CI template for group repos)
- Create: `src/app/portfolio/[username]/page.tsx` (Public Verified Graduation Portfolio across Phases 1–10 with verification hash)
- Test: `tests/api/github-webhook.test.ts`

**Interfaces:**
- Consumes: `src/repositories/store.ts`
- Produces: Verified GitHub webhook endpoint + shareable `/portfolio/[username]` page.

- [ ] **Step 1: Write failing test for GitHub webhook signature verification & CI status update**
- [ ] **Step 2: Run test to verify it fails**
  Run: `npx vitest run tests/api/github-webhook.test.ts` -> Expected: FAIL.
- [ ] **Step 3: Implement `src/app/api/webhooks/github/route.ts`, `.github/workflows/sprint-ci-template.yml`, and `src/app/portfolio/[username]/page.tsx`**
- [ ] **Step 4: Run full test suite and production build**
  Run: `npx vitest run && npm run build` -> Expected: All tests PASS and Next.js build succeeds.
- [ ] **Step 5: Commit**
  `git add -A && git commit -m "feat: add GitHub CI webhook, workflow template, and public portfolio"`
