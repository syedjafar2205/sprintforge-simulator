# Hybrid Career Tracks, Cross-Role Tools & End-to-End Navigation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans / TDD to implement task-by-task. Every behavior has a failing test verified before production code is written.

**Goal:** Implement the Best Hybrid Career Track & Role-Switching Model, replace Company Tool hard-locks with a Cross-Role Sandbox + Recommended Role section, make every Project in the 100-Project Roadmap clickable/openable, and fix every broken navigation flow across Lobby, Sidebar, Mobile Drawer, Session Expiry, and ScreenLoader.

**Architecture:** Domain progression helpers in `src/domain/roles.ts` and `src/domain/progression.ts` handle Career Tracks, `canSwitchRoleInWorkspace(progress, user)`, `rolesExperienced`, and Cross-Functional badge status while keeping existing foundation tests compatible. Client navigation reliability pairs URL/focus auth reactivity in `page.tsx` and `SessionGuard.tsx` with non-blocking transitions in `ScreenLoader.tsx` and `AppShell.tsx` (`prefetch={false}` on auth-gated links + `router.refresh()` on login).

**Tech Stack:** Next.js 15 App Router, React 19, TypeScript, Tailwind CSS v4, Vitest, Playwright.

---

### Task 1: Domain Career Tracks, Hybrid Role Switching & Cross-Functional Badge (TDD)
- **Files:** `src/domain/types.ts`, `src/domain/roles.ts`, `src/domain/progression.ts`, `tests/domain/hybrid-role-career-tracks.test.ts`
- Write failing tests for:
  1. `CAREER_TRACKS` (`fullstack_backend`, `frontend_ui`, `data_ai`, `qa_devops_sec`, `full_14_rotation`) and starting role assignment for Project 1.
  2. `canSwitchRoleInWorkspace(progress, user)`: Pro users, placement-year (`graduationYear <= 2027` / `academicStage === "placement"`), Sandbox Testers, or students past Project 1 / Sprint 1 can switch among all 14 roles immediately; brand-new Project 1 Free Trial foundation users wait until Sprint 1 completion or Pro upgrade.
  3. `getCrossFunctionalStatus(progress)`: prompts `"Finish 1 sprint in QA & 1 in PO to earn the Cross-Functional Engineering Badge"` until `rolesExperienced` covers both a QA role and PO/BA, then sets `badgeEarned = true`.
- Verify RED -> Implement cleanly -> Verify GREEN.

### Task 2: Onboarding Track Picker, Store/API Project Selection & Workspace UI
- **Files:** `src/app/onboarding/page.tsx`, `src/app/api/auth/route.ts`, `src/app/api/daily/route.ts`, `src/repositories/store.ts`, `src/app/workspace/page.tsx`
- Add Career Track selector UI on `/onboarding`, wire `careerTrack` into `completeStudentOnboarding` -> `getOrCreateStudentProgress`.
- Wire `canSwitchRoleInWorkspace` & `crossFunctionalStatus` into `getStudentDailyWorkspace` and `switchSandboxRole` + add `selectStudentProject` (`action: "select_project"`) so clicking unlocked projects in `100-Project Roadmap` opens that project directly in `/workspace`.
- Render the Career Track chip, Cross-Functional badge / Recommended Next Role nudge banner cleanly inside `/workspace`.

### Task 3: Company Tools Cross-Role Sandbox (`Recommended` + `Explore All 7 Tools`)
- **Files:** `src/app/tools/page.tsx`, `tests/ui/tools-cross-role-and-nav.test.ts`
- Write failing test verifying `/tools` renders ALL 7 tools without `disabled` options or `"Locked"` barriers inside the Pro/Demo workbench while pinning `Recommended for Today's Role` and displaying a friendly Cross-Role Sandbox info banner when inspecting non-primary role tools.
- Verify RED -> Implement cleanly -> Verify GREEN.

### Task 4: Fix All Navigation Deadlocks, Session Expiry Bounce, ScreenLoader Blocker & Mobile Drawer
- **Files:** `src/app/page.tsx`, `src/components/roleloop/AppShell.tsx`, `src/components/roleloop/ScreenLoader.tsx`, `src/components/roleloop/SessionGuard.tsx`
- Root fixes:
  1. Wrap `LobbyPage` query handling with `useSearchParams()` so `?login=required` or `?session=expired` (even after client-side middleware `307` on `/`) clears phantom `currentUser` and opens Sign-In modal immediately instead of leaving Lobby stuck non-navigable.
  2. Call `router.refresh()` in `handleStudentAuthComplete` and add `prefetch={false}` on protected links (`Lobby` & `AppShell`) so Next.js router cache never replays stale pre-auth `307` redirects.
  3. Remove fullscreen `pointer-events-auto` click lock from `ScreenLoader` on normal route switches and clear `pendingGates` cleanly when `pathname` or `searchParams` changes so `/flow`, `/tools`, `/workspace`, `/learn`, and `/playground` are never click-blocked.
  4. Re-probe `/api/auth` on window focus / visibility in `SessionGuard.tsx` to sync expired cookies cleanly.

### Task 5: Full Verification Suite, Exhaustive Playwright All-Navigation E2E, Screenshots & Live Deployment
- **Files:** `e2e/roleloop.spec.ts`
- Test EVERY Lobby CTA, Lobby quick chip (`100 Real-World Projects`), ALL 9 Sidebar links (`My Role Workspace`, `100-Project Roadmap`, `Delivery Flow`, `Verified Portfolio`, `Visual Learning Hub`, `Coding Playground`, `Company Tools`, `Plan & Billing`, `Lobby`), Mobile `375px` drawer navigation, Roadmap project clicking, Cross-Role Sandbox switching in `/tools`, Onboarding career track + immediate Pro role switching, and expired-cookie recovery on `/`.
- Run `tsc --noEmit`, `vitest run`, `next build`, Playwright E2E, inspect screenshots, commit, merge to `main`, push to `origin`, and verify HTTP `200` on `https://www.roleloop.in`.
