# Design Spec: Google + GitHub OAuth, "Join on RoleLoop" Auth Cards, 10-Second Onboarding & Reset Password

**Date:** 2026-12-08  
**Status:** Approved (Approach A)  
**Target Directory:** `C:\Users\Syedj\.gemini\antigravity\scratch\company-sprint-simulator`

---

## 1. Intent & Why

RoleLoop currently shows an 8-field upfront registration form (`Name`, `Email`, `Verify`, `OTP`, `Password`, `Campus Code`, `Dept`, `Year`, `GitHub Username`) and hides password reset in a small inline box below the Institute portal. Meanwhile, GitHub OAuth bypasses both profile collection and the `/pricing` trial gate, and Email OTP alone hits Resend's 100 emails/day free limit.

This design brings RoleLoop's auth flow in line with modern SaaS conversion ergonomics (matching the user's Front-style "Join on RoleLoop" and Aboard-style "Reset password" references) rendered strictly in RoleLoop's tactile neobrutalist theme (`--paper`, `--surface`, `--ink`, `--sh`, `--accent`, `--mint`).

---

## 2. Goals, Non-Goals & Anti-Goals

### Goals
- Add **Google OAuth** (`/api/auth/google`, `/api/auth/google/callback`) using `GOOGLE_CLIENT_ID` & `GOOGLE_CLIENT_SECRET`, reusing encrypted CSRF state cookies and verified-email account matching.
- Refactor shared OAuth cookie/session helpers into `src/domain/oauth.ts` so Google and GitHub share identical security checks and scoped Postgres lookups (`hydrateUserByEmailFromPostgres` + `ensurePostgresSeededOnce`).
- Close the OAuth free-trial & profile bypass: first-time OAuth and Step-1 email signups enter `profileCompleted = false` + `planSelectionPending = true` and complete a 10-second `/onboarding` card before entering `/workspace` or `/pricing`.
- Implement **Smart Routing after Onboarding**:
  - **Valid Campus Code:** Assigns student to their institution's squad & role, activates Campus License (`planTier: "pro"`, `planSelectionPending: false`), and redirects straight to `/workspace`.
  - **Solo / Self-Taught:** Saves college, department, graduation year (setting `academicStage`), and unique portfolio handle (`githubUsername`), keeps `planSelectionPending: true`, and redirects to `/pricing?onboarding=1` ("Step 2 of 2 · Choose Your Plan").
- Redesign Student **Register ("Join on RoleLoop")**, **Login**, and **Reset Password** UI in RoleLoop's tactile card theme (with `/reset-password` standalone route + in-dialog support, and `/onboarding` dedicated route).

### Non-Goals
- Microsoft OAuth (explicitly declined in favor of Google + GitHub).
- Changing Institute Portal authentication rules or removing 6-digit Email OTP protection on email/password signups.

### Anti-Goals
- Never link an OAuth login to an existing student account unless the OAuth provider verifies the email (`email_verified === true` / GitHub verified primary email).
- Never let OAuth bypass the 1-time 5-day Free Starter / `₹199/mo` Pro gate (`402 PLAN_REQUIRED`) for solo students.

---

## 3. Selected Approach (Approach A)

Keep the `RoleLoop Account Access` dialog on `/` for seamless landing-page entry (`/?login=required`, `"Start for free"`, `"Sign In"`) while sharing modular RoleLoop-themed auth card components (`src/components/auth/AuthCards.tsx`) that also power standalone `/reset-password` and `/onboarding` routes.

---

## 4. Architecture & Data Contracts

1. **`User` model (`src/domain/types.ts`):**
   - `googleOAuthId?: string`
   - `profileCompleted?: boolean` (existing/seeded/full-API-registered users default to `true`; new OAuth & minimal Step-1 signups start `false` until `/onboarding` completes).
2. **OAuth helper & routes (`src/domain/oauth.ts`, `/api/auth/google/*`, `/api/auth/github/*`):**
   - `createOAuthStateRedirect(request, provider, authUrl)` & `verifyOAuthStateCookie(request, cookieName, stateParam)`.
   - `completeOAuthCallbackSession(request, user, cookieName)` -> routes to `/onboarding` if `user.profileCompleted === false`, `/pricing?onboarding=1` if `planSelectionPending || trialExpired`, else `/workspace`.
3. **Store & API (`src/repositories/store.ts`, `src/app/api/auth/route.ts`):**
   - Unified `upsertOAuthStudent({ provider, oauthId, email, name, githubUsername?, emailVerified })` (`upsertGithubOAuthStudent` preserved as thin wrapper for backwards compatibility).
   - `registerStudent(..., requireOnboarding?: boolean)` supports minimal Step-1 email registration (`name` optional fallback to email local-part, `profileCompleted: !requireOnboarding`).
   - New `POST /api/auth` action `"complete_onboarding"` calls `completeStudentOnboarding(session.id, input)` (hydrates institution by code if campus mode, checks unique `githubUsername`, assigns squad/role or solo cohort, persists `upsertNormalizedUser`, `upsertNormalizedMembership`, `saveStudentProgressRow`).
   - `GET /api/auth` returns `googleOAuthEnabled` and `githubOAuthEnabled`.
4. **Routing & Guards (`src/middleware.ts`, `src/components/roleloop/SessionGuard.tsx`, `/onboarding`, `/reset-password`, `/workspace`, `/pricing`):**
   - `/reset-password` added to `isPublicPage` & `isPublicUnauthenticatedPath`.
   - `/onboarding` protected by session cookie; if `user.profileCompleted` is already `true`, forwards to `/pricing` (if pending) or `/workspace`.
   - `/workspace` & `/pricing` redirect to `/onboarding` if `user.profileCompleted === false`.
5. **UI Components (`src/components/auth/StudentAuthViews.tsx`, `src/app/page.tsx`, `src/app/onboarding/page.tsx`, `src/app/reset-password/page.tsx`):**
   - **Join on RoleLoop (`register`):** Centered tactile card, heading `Join on RoleLoop` / `Let's create your account`, full-width `Continue with Google` + `Continue with GitHub` buttons (always visible; show clear config hint if OAuth env vars are absent locally), `Or` divider, `Email` + `Password` inputs, primary `Continue` CTA -> Step 2 `Verify your email` (6-digit OTP) -> `/onboarding`.
   - **Login (`login`):** Same clean card with `Continue with Google` + `Continue with GitHub`, `Or` divider, `Email`, `Password` + `Forgot password?`, `Continue` CTA.
   - **Reset Password:** Matches Image 2 in RoleLoop's theme (`RoleLoopBrand` at top, `Reset password` heading, `Email address`, `Send reset code` primary button, mint `Reset instructions sent` banner + clean 6-digit code & new password confirmation step, `Return to log in` secondary button).
   - **10-Second Onboarding (`/onboarding`):** Clean RoleLoop card with `Campus Student (Code)` vs `Individual / Solo`, `Full Name`, `Campus Code` or `College Name`, pill buttons for `Department` & `Graduation Year`, editable `Portfolio Handle`, and smart routing on submit.
