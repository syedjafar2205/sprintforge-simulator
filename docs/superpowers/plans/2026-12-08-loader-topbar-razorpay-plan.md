# Role Switch Loader, Lobby Transition, Top Bar Pinning & Razorpay Upgrade Flow Plan

> **For agentic workers:** Follow Superpowers TDD (Red -> Green -> Refactor) and verification-before-completion.

**Goal:** Ensure switching roles displays an immediate workspace loader while keeping the top bar aligned, show a real loader when navigating to Lobby from other pages, enable one-click Razorpay Pro upgrades from anywhere in the app, and validate all features end-to-end.

**Architecture:** Fix `ScreenLoader.tsx` cross-route gate clearing and `page.tsx` `!authChecked` fallback + parallel Lobby hydration; add `switchingRoleId` loader overlay and pinned two-zone top bar in `workspace/page.tsx` + `AppShell.tsx`; add a universal `Switch to Pro` / `Upgrade ₹199` modal trigger in `AppShell.tsx`, fix Demo checkout visibility in `PricingPlansSection.tsx`, and verify full E2E including Razorpay Checkout order -> signature verify -> Pro upgrade.

**Tech Stack:** Next.js 15 App Router, React 19, TypeScript, Tailwind CSS, Vitest, Playwright.

---

### Task 1: Workspace Role-Switch Loader & Fixed Top-Bar Alignment
- **Files:** `src/app/workspace/page.tsx`, `src/components/roleloop/AppShell.tsx`, `e2e/roleloop.spec.ts`
- **Changes:**
  - Add `switchingRoleId` state in `workspace/page.tsx`, showing `Loader2` in the `Switch Role` button without resizing it, plus a centered `<ScreenLoaderCard label="Loading <Role> workspace..." />` overlay until `/api/daily` resolves.
  - Structure top Row 1 (`workspace/page.tsx`) as `flex-col sm:flex-row sm:items-center sm:justify-between` with `flex-1 min-w-0` truncated left badges/title (`max-w-[165px]` role pill) and `shrink-0` pinned right controls with `tabular-nums`.
  - Ensure `AppShell.tsx` role pill + header controls stay `shrink-0` / `whitespace-nowrap`.
- **Verification:** Playwright asserts role switch triggers `[aria-label*="Loading"]` status card and Switch Role button bounding-box `right` edge & `y` stay aligned (`<= 2px`) across short and long role names (`Manual QA`, `Database & Data Engineer`, `Application Security`).

### Task 2: Lobby Navigation Loader & Parallel Returning Hydration
- **Files:** `src/components/roleloop/ScreenLoader.tsx`, `src/app/page.tsx`, `tests/ui/screen-loader-and-lobby.test.ts`
- **Changes:**
  - In `ScreenLoader.tsx`, only reset `pendingGates` on route query updates if `pathname === trackedPath && pathname === "/"` (never wipe gates on cross-route navigation to `/`), and extend `SAFETY_TIMEOUT_MS` to `5000`ms while still releasing immediately when `useScreenReady(true)` fires.
  - In `src/app/page.tsx`, replace the `!authChecked` bare hero shell with `<ScreenLoaderCard label="Loading RoleLoop Lobby..." />`, and launch `/api/pricing`, `/api/groups`, `/api/daily`, `/api/tools/state` in parallel with `/api/auth` when `roleloop_user` is cached locally.
- **Verification:** React SSR / RTL unit check + Playwright click from `/workspace` sidebar `Lobby` link confirms the bare `"Real Company Workflow. Zero Toy Clones."` flash never renders for logged-in users and Lobby dashboard loads smoothly behind `<ScreenLoaderCard />`.

### Task 3: Always-Accessible Switch-to-Pro & Razorpay Gateway Flow
- **Files:** `src/components/roleloop/AppShell.tsx`, `src/components/roleloop/PricingPlansSection.tsx`, `src/app/pricing/page.tsx`, `src/app/api/pricing/route.ts`, `src/repositories/store.ts`, `tests/security/plan-gate-and-public-routes.test.ts`, `e2e/roleloop.spec.ts`
- **Changes:**
  - Fix `PricingPlansSection.tsx` so Demo (`tier === "demo"`) accounts do NOT set `isProActive = true`, keeping `"Pay ₹199/mo & Unlock Pro ->"` interactive for Demo evaluators and trial users alike, and support optional `onPaymentSuccess` + `autoOpenCheckout` prop on `?upgrade=pro`.
  - Add a universal **`Switch to Pro`** (`Upgrade · ₹199/mo`) button in `AppShell.tsx` header (visible across mobile & desktop for Free Trial, Pending, and Demo previewers; Pro shows `Pro Active ✓`) that opens a blurred in-app Razorpay Upgrade modal (`PricingPlansSection`) from any workspace page, fetching live `/api/pricing` config cleanly.
  - On `/api/pricing`, handle Demo preview Razorpay verification cleanly while preserving permanent `planTier: "pro"` upgrades on registered students (plus `Cache-Control: no-store` on `/api/pricing`).
- **Verification:** TDD unit + API tests + Playwright E2E intercepting Razorpay `checkout.js` / `new window.Razorpay` handler to prove order creation -> checkout UI launch -> HMAC-SHA256 signature verify -> Pro unlock -> unlocked Pro routes end-to-end.

### Task 4: Full Superpowers Verification & Live Deployment
- Run `npx.cmd tsc --noEmit`, `npx.cmd vitest run`, `npx.cmd next build`, full `e2e/roleloop.spec.ts` against production build, visual screenshot audit, git commit/merge/push, and live production check on `https://www.roleloop.in`.
