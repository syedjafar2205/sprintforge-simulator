# Google OAuth, Auth UI Redesign, Onboarding & Reset Password Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add Google OAuth alongside GitHub OAuth, redesign Signup ("Join on RoleLoop"), Login, and Reset Password in RoleLoop's theme, and route first-time users through a 10-second `/onboarding` flow into `/workspace` (Campus) or `/pricing` (Solo).

**Architecture:** Extract shared OAuth CSRF state/session helpers (`src/domain/oauth.ts`), unify `upsertOAuthStudent` & add `completeStudentOnboarding` in `src/repositories/store.ts`, expose `/api/auth/google/*` and `complete_onboarding` on `/api/auth`, build shared RoleLoop-themed auth UI components (`src/components/auth/`), add `/onboarding` & `/reset-password` pages, and update `e2e/roleloop.spec.ts` + Vitest tests.

**Tech Stack:** Next.js 15 App Router, React 19, TypeScript 5.8, Tailwind CSS v4, Vitest 3.2, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-08-google-oauth-auth-ui-design.md`

## Global Constraints

- Maintain 100% compatibility with `tests/api/auth-otp-security.test.ts` and `tests/api/features-persistence.test.ts` (`upsertGithubOAuthStudent`, `register_student` OTP + `requirePlanSelection`, `402 PLAN_REQUIRED`).
- Always verify `email_verified === true` before linking an OAuth login to an existing account; never match existing accounts by unverified `githubUsername`.
- Style every new view using RoleLoop's CSS custom properties (`--paper`, `--surface`, `--ink`, `--accent`, `--mint`, `--yellow`, `btn`, `card`, `Input`, `Label`).

---

### Task 1: Backend OAuth, Onboarding & Scoped Callback Persistence

**Files:**
- Modify: `src/domain/types.ts`
- Create: `src/domain/oauth.ts`
- Modify: `src/repositories/store.ts`
- Create: `src/app/api/auth/google/route.ts`
- Create: `src/app/api/auth/google/callback/route.ts`
- Modify: `src/app/api/auth/github/route.ts`
- Modify: `src/app/api/auth/github/callback/route.ts`
- Modify: `src/app/api/auth/route.ts`
- Modify: `.env.example`
- Test: `tests/api/google-oauth-onboarding.test.ts`

- [ ] **Step 1: Write failing tests for Google/GitHub OAuth state verification, OAuth trial gating (`profileCompleted: false`, `planSelectionPending: true`), and `complete_onboarding` smart routing (Campus -> `/workspace`, Solo -> `/pricing`)**
- [ ] **Step 2: Run `tests/api/google-oauth-onboarding.test.ts` to confirm RED**
- [ ] **Step 3: Implement `User` fields, `src/domain/oauth.ts`, `upsertOAuthStudent`, `completeStudentOnboarding`, `/api/auth/google/*`, refactored `/api/auth/github/*`, `complete_onboarding` + `googleOAuthEnabled` in `/api/auth/route.ts`, and `.env.example`**
- [ ] **Step 4: Run `tests/api/google-oauth-onboarding.test.ts` + `tests/api/auth-otp-security.test.ts` + `tests/api/features-persistence.test.ts` to verify GREEN**

### Task 2: Middleware, SessionGuard & Redirect Guards for `/onboarding` and `/reset-password`

**Files:**
- Modify: `src/middleware.ts`
- Modify: `src/components/roleloop/SessionGuard.tsx`
- Modify: `src/app/pricing/page.tsx`
- Modify: `src/app/workspace/page.tsx`
- Test: `tests/ui/roleloop-tokens.test.ts`

- [ ] **Step 1: Write failing test confirming `/reset-password` is public in middleware while `/onboarding` requires auth**
- [ ] **Step 2: Run `tests/ui/roleloop-tokens.test.ts` to confirm RED**
- [ ] **Step 3: Update `src/middleware.ts`, `SessionGuard.tsx`, `pricing/page.tsx`, and `workspace/page.tsx` so `profileCompleted === false` routes cleanly to `/onboarding`**
- [ ] **Step 4: Run `tests/ui/roleloop-tokens.test.ts` to verify GREEN**

### Task 3: RoleLoop-Themed Auth Cards, `/onboarding` Page, `/reset-password` Page & `/` Integration

**Files:**
- Create: `src/components/auth/StudentAuthCard.tsx`
- Create: `src/components/auth/ResetPasswordCard.tsx`
- Create: `src/app/onboarding/page.tsx`
- Create: `src/app/reset-password/page.tsx`
- Modify: `src/app/page.tsx`

- [ ] **Step 1: Build `ResetPasswordCard.tsx` (matching Image 2 in RoleLoop theme with `RoleLoopBrand`, email step, mint confirmation box, inline OTP + new password step, and `Return to log in`) and `/reset-password/page.tsx`**
- [ ] **Step 2: Build `StudentAuthCard.tsx` (matching Image 1 in RoleLoop theme with `"Join on RoleLoop"`, `Continue with Google` + `Continue with GitHub`, `Or` divider, clean `Email + Password` -> 6-digit OTP verification -> `/onboarding` redirect, plus matching Login view + `Forgot password?`)**
- [ ] **Step 3: Build `/onboarding/page.tsx` (10-second profile card with Solo vs Campus Code, College Name, Dept/Grad Year pills, Portfolio Handle, and smart routing to `/workspace` or `/pricing?onboarding=1`)**
- [ ] **Step 4: Wire `StudentAuthCard` and `ResetPasswordCard` into `src/app/page.tsx` dialog (handling `?google_oauth=`, `?github_oauth=`, and `Forgot password?` cleanly while preserving Institute Portal & Demo login)**

### Task 4: Verification (Vitest, `tsc --noEmit`, `next build`, and E2E Update)

**Files:**
- Modify: `e2e/roleloop.spec.ts`

- [ ] **Step 1: Update `e2e/roleloop.spec.ts` student signup test for the new 2-step Join -> OTP -> 10s Onboarding -> `/pricing` -> `/workspace` -> Login flow**
- [ ] **Step 2: Run `tsc --noEmit` and full `vitest run`**
- [ ] **Step 3: Run `next build` to verify all routes compile**
