# Minimal Role Dropdown, Multi-Role Same-Day Tasks, Single Demo Auth, Security & 3k-Scale Plan

## Steps
1. **Domain & Progression (`src/domain/types.ts`, `src/domain/progression.ts`)**
   - Add `tasksByRole?: Partial<Record<RoleId, DailyTask[]>>` to `StudentProgress` so switching roles preserves completed/in-progress work per role within the active Sprint/Day (`chooseRoleWithHybridAccess` archives current `tasks` to `tasksByRole[progress.roleId]` and restores/creates `tasksByRole[newRoleId]`; sprint/project transitions initialize a fresh `tasksByRole` for the next sprint).
   - Add `getRoleloopCalendarDateIso(now?)` shifting `04:30 AM IST` (`UTC + 1 hour` net) as the daily calendar boundary for `getCurrentCalendarDay`, `createInitialStudentProgress`, `getVisibleDailyState`, and `submitStudentDailyWork`. Expose `nextUnlockLabel: "04:30 AM IST"` and `rolesCompletedToday` in workspace state.
   - Keep `submitStudentDailyWork` enforcing `task.calendarDay > currentCalendarDay` across every role (so even finishing all 14 roles on Day 1 leaves Day 2 locked until `04:30 AM IST` the next calendar day).

2. **Single Demo Account & App-Wide Security (`src/repositories/store.ts`, `src/app/api/auth/route.ts`, `src/app/api/groups/route.ts`, `src/domain/visual-syllabus/applied-web-git-qa.ts`)**
   - Remove second demo student `u-real-demo` from `createSeedState()` and clean any residual `u-real-demo` seed row cleanly without truncating user data.
   - Harden `demo_login` in `/api/auth`: ignore client-supplied `userId`, resolve only `u-fe-1`, require non-empty password validated via `timingSafeSecretEquals`, keep persistent IP lockout + per-IP rate limit, block OAuth / password-reset collision on `u-fe-1` (`aarav@student.edu`), remove hardcoded demo password text `"Demo1234"` from student lesson data (`applied-web-git-qa.ts`), and await `POST /api/auth` logout cleanly before client state reset.
   - Lock down `GET /api/groups` when `callerInstId` is missing so no caller can read full platform user lists.

3. **3,000-Student O(1) Postgres Scaling (`src/repositories/pg-adapter.ts`, `src/repositories/store.ts`, `src/app/api/*`)**
   - Skip redundant `backfillScopedLookupColumns` full scans once migration marker `schemaVersion === "v2_scoped_indexed"` is persisted in `sf_collections`, and add non-destructive single-row cleanup for removed `u-real-demo` seed.
   - Add O(1) SQL `countStudentsByInstitutionFromPostgres` and `loadScopedInterviewScoresFromPostgres` / `loadScopedNotificationsFromPostgres` helpers so signup (`send_register_otp`, `register_student`), `/api/tools/state` (including `simulate_api`), `/api/tools/sql`, `/api/workspace/interview`, `/api/standups`, `/api/workspace/chat`, and `/api/notifications` avoid calling full-table `hydrateStoreFromPostgres()`.
   - Replace full-store `persistState(state)` calls on per-student mutations (`registerStudent`, `completeStudentOnboarding`, `submitStudentDailyTask`, `advanceStudentDemoDay`, `switchSandboxRole`, `selectStudentProject`, `activateStudentFreeTrial`, `activateStudentProSubscription`) with `persistStateIfLocal(state)` + single-row PG upserts.

4. **Frontend Role Switcher Dropdown, Hint-Only Reveal & Reliable Refresh (`src/app/workspace/page.tsx`, `src/app/page.tsx`, `src/app/tools/page.tsx`)**
   - Replace the bulky 14-button role panel in `/workspace` top bar with a compact, accessible custom dropdown menu (`aria-haspopup="listbox"`) listing all 14 roles with active checkmark, today's completion pills, and recommended badge.
   - Change `showInlinePreview` initial state to `false` so expected-outcome previews stay hidden until user clicks `Super Hint` or `Show Live Preview`, while automatic test/rubric grading results render immediately upon Run/Submit.
   - Update Login/Demo modal in `src/app/page.tsx` to render ONE Demo preview button under `#demo-access-password` (`autoComplete="new-password"`, always cleared on close/logout/sign-in) and await `logout` before reload/reset.
   - Add `{ cache: "no-store" }` and explicit abort/timeout + non-blocking loader states on dynamic client fetches in `workspace/page.tsx` and `tools/page.tsx`.

5. **Verification & Live Deployment**
   - Add/update tests in `tests/` and `e2e/roleloop.spec.ts`, run `npx.cmd tsc --noEmit`, `npx.cmd vitest run`, `npx.cmd next build`, and Playwright E2E, inspect screenshots, merge `feat/mvp-simulator` -> `main`, push to `origin`, and verify `https://www.roleloop.in`.
