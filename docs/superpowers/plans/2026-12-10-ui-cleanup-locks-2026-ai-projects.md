# RoleLoop UI Cleanup, Full Qualifier Lock, Mobile Polish & 2026 AI Projects Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan cleanly in this session, running tests and browser verification after completion. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Deliver all 10 user-requested UI, navigation, lock, portfolio, Hinglish/jargon-removal, blinking Tour, and 2026/AI project upgrades cleanly with zero mobile/tablet UI overlaps.

**Architecture:** Clean, localized updates across domain specs (`qualifier-tests.ts`, `projects-100.ts`, `plain-english.ts`, `help-agent.ts`), API guards (`/api/tools/state`, `/api/help-agent`), shared chrome/components (`AppShell.tsx`, `BackButton.tsx`, `LobbyWalkthrough.tsx`, `PortfolioActions.tsx`, `RoleLoopGuideAgent.tsx`, `PlainEnglishDictionary.tsx`, `FlowBlueprintDiagram.tsx`), and App Router pages (`/flow`, `/tools`, `/qualifier`, `/workspace`, `/portfolio/[username]`, `/`).

**Tech Stack:** Next.js 16 (App Router, Turbopack), React 19, TypeScript, Tailwind CSS v4, Vitest, Playwright.

---

### Task 1: Qualifier Complete Pro Lock, Portfolio Cleanup, Hinglish Removal & Jargon Button Removal

**Files:**
- Modify: `src/domain/qualifier-tests.ts`
- Modify: `src/app/qualifier/page.tsx`
- Modify: `src/app/api/tools/state/route.ts`
- Modify: `src/components/roleloop/AppShell.tsx`
- Modify: `src/components/portfolio/PortfolioActions.tsx`
- Modify: `src/app/portfolio/[username]/page.tsx`
- Modify: `src/repositories/store.ts`
- Modify: `src/components/roleloop/RoleLoopGuideAgent.tsx`
- Modify: `src/components/roleloop/PlainEnglishDictionary.tsx`
- Modify: `src/domain/plain-english.ts`
- Modify: `src/domain/help-agent.ts`
- Modify: `src/app/api/help-agent/route.ts`
- Modify: `src/app/page.tsx`
- Modify: `src/app/workspace/page.tsx`
- Modify: `src/components/roleloop/LobbyWalkthrough.tsx`

- [ ] **Step 1: Lock ALL 10 Qualifier Mocks for Free users & keep full access for Paid/Pro**
  - In `src/domain/qualifier-tests.ts`: set `isFreeStarter: false` on all mocks (`MOCK_METADATA` + `QUALIFIER_MOCKS`), and update Mock #1 subtitle so it reads cleanly as an MNC foundation mock without `"Free campus qualifier"`.
  - In `src/app/api/tools/state/route.ts`: remove `isFreeStarterKey` bypass in `qualifierAttempts` saving so `enforceStudentPlanAccess(session, "pro_tools")` gates mocks 1–10 consistently server-side.
  - In `src/app/qualifier/page.tsx`: lock every mock when `!canUseAllMocks` (`const locked = !canUseAllMocks;`), update header CTA to `"Unlock Qualifier Tests (₹199/mo)"`, and show clean Pro lock badge on all 10 cards for Free users.
  - In `src/components/roleloop/AppShell.tsx`: mark Qualifier Test nav link `locked: isProLocked` and `badge: isProLocked ? "Pro · 10 MNC Mocks" : "10 MNC Mocks · 300 Qs"`.

- [ ] **Step 2: Remove Certificate & Recruiter Link buttons + Demo wording from Student Portfolios**
  - In `src/components/portfolio/PortfolioActions.tsx`: remove `"Copy Recruiter Link"` (`handleCopyLink`) and `"Save / Print PDF Certificate"` (`handlePrintCertificate`), leaving `LobbyTourButton` + `"Copy ATS Resume Bullets"` (keeping Recruiter Shortlist Links exclusively inside `src/app/institute/page.tsx` and `/recruiter/[code]`).
  - In `src/app/portfolio/[username]/page.tsx` and `src/repositories/store.ts`: remove `"(Interactive Demo)"` from `Aarav Mehta` seeded display name (`store.ts:234`), and clean `"Current Track P2/100"` framing inside the portfolio summary card so printed/viewed portfolios read cleanly without awkward `"Demo"` or `"/100"` wording.

- [ ] **Step 3: Remove ALL Hinglish toggles/copy & `"What do these words mean?"` buttons everywhere**
  - Remove `showHinglish`, `Hinglish` header toggle button, and `hinglishTip` rendering from `src/components/roleloop/RoleLoopGuideAgent.tsx` and `src/app/api/help-agent/route.ts`.
  - Remove `hinglishTip` fields & Hinglish logic from `src/domain/help-agent.ts`, and update its Portfolio help reply so it no longer mentions `"Copy Recruiter Link"` or `"Save / Print PDF Certificate"`.
  - Remove `hinglishMeaning` property & values from `src/domain/plain-english.ts`, and remove Hinglish state/toggle/tips + `PlainEnglishHeaderButton` (`"What do these words mean?"`) from `src/components/roleloop/PlainEnglishDictionary.tsx`.
  - Remove `<PlainEnglishHeaderButton />` from `src/app/page.tsx` and `src/app/workspace/page.tsx`, and clean `LOBBY_WALKTHROUGH_STEPS` / `WORKSPACE_WALKTHROUGH_STEPS` copy in `src/components/roleloop/LobbyWalkthrough.tsx`.

---

### Task 2: `/flow` Single-Selection Filtering & `/tools` Single Dropdown Cleanup

**Files:**
- Modify: `src/components/flow/FlowBlueprintDiagram.tsx`
- Modify: `src/app/flow/page.tsx`
- Modify: `src/app/tools/page.tsx`

- [ ] **Step 1: Show ONLY selected stage/role on `/flow`**
  - Update `FlowBlueprintDiagram.tsx`: when `activeStageNumber > 0`, render **only** the selected stage (`stages.filter(s => s.stageNumber === activeStageNumber)`) cleanly as a focused full-width card instead of showing all 5 stages side-by-side; include compact stage switcher pills (`All Stages` | `1. Plan` | `2. Design` | `3. Build` | `4. Test` | `5. Launch`) so clicking `1. Plan` isolates Stage 1 completely.
  - Update `src/app/flow/page.tsx`: clean up redundant stage/mode UI in the top bar and ensure clicking a stage card (`onSelectStage`) shows only that stage's card and timeline roles; clicking a specific role can either isolate cleanly or let the student step back with `All Stages`.

- [ ] **Step 2: Keep ONLY the Company Tool Dropdown on `/tools` (remove duplicate pill bar)**
  - In `src/app/tools/page.tsx`: remove the duplicate `RECOMMENDED (...): [...]` and `EXPLORE ALL: [...]` pill button rows directly below the `COMPANY TOOL` `<select>` dropdown (`lines 624-680`), keeping the clean `<select>` dropdown (`Recommended` + `Explore All` optgroups), active sandbox tag, and `Run Demo` action button.

---

### Task 3: Blinking Attention `Tour` Button, Deterministic `BackButton`, & Mobile/Tablet UI Sweep

**Files:**
- Modify: `src/app/globals.css`
- Modify: `src/components/roleloop/LobbyWalkthrough.tsx`
- Modify: `src/components/roleloop/BackButton.tsx`
- Modify: `src/components/roleloop/AppShell.tsx`
- Modify: `src/app/page.tsx`
- Modify: `src/app/workspace/page.tsx`
- Modify: `src/app/learn/page.tsx` / `src/components/learn/VisualStudioShell.tsx`
- Modify: `src/app/playground/page.tsx`

- [ ] **Step 1: Blinking attention `Tour` button**
  - Add `@keyframes roleloop-tour-blink` and `.btn-tour-blink` utility in `src/app/globals.css` (gentle yellow/accent glow + border pulse + small animated ping dot, automatically disabled under `prefers-reduced-motion: reduce`).
  - Update `LobbyTourButton` in `src/components/roleloop/LobbyWalkthrough.tsx` to use `.btn-tour-blink`, an amber background accent (`bg-[var(--yellow)]/90 text-[#111]`), and a blinking indicator dot so `Tour` stands out immediately on every screen.

- [ ] **Step 2: Reliable Back navigation & Mobile/Tablet spacing sweep**
  - Improve `BackButton.tsx`: sync cleanly with Next navigation and `popstate`, avoid duplicate trailing stack entries on search param changes when appropriate, prevent self-loops, and ensure every screen's `BackButton` falls back deterministically (`fallbackHref`).
  - Audit and tighten mobile (`360px`–`430px`) & tablet (`768px`–`1024px`) flex/grid wrapping, overflow-x prevention, button heights (`min-h-[36px]`), and visual card spacing across `AppShell.tsx`, `page.tsx`, `workspace/page.tsx`, `flow/page.tsx`, `tools/page.tsx`, `qualifier/page.tsx`, `VisualStudioShell.tsx`, and `playground/page.tsx` (removing excess badges/redundant pills).

---

### Task 4: Upgrade Project Catalog to 2026 Real-World + AI Engineering Projects

**Files:**
- Modify: `src/domain/projects-100.ts`
- Modify: `src/app/workspace/page.tsx`

- [ ] **Step 1: Upgrade & enrich `PROJECTS_CATALOG` in `src/domain/projects-100.ts`**
  - Keep all 100 project slots (`1..100`) intact so student progress & indexes remain backwards compatible, and upgrade older/generic slots across Foundation (`#1–#10`), Intermediate (`#11–#40`), Advanced (`#41–#80`), and Production (`#81–#100`) with **2026 industry-standard AI & Systems projects**:
    - *RAG & Citation Verifier (`DocuTruth RAG`)*
    - *Agentic Support Router & Tool-Use Guardrails (MCP Safe Execution)*
    - *LLM Prompt Eval & Regression Gate (Accuracy & Latency Bench)*
    - *DPDP Privacy & PII Redactor for Enterprise Logs & LLMs*
    - *Multimodal Voice/OCR Invoice & Intake Extractor*
    - *AI PR Reviewer & Secret-Leak Scanner*
    - *Token-Budget & FinOps Guard for Multi-Agent Workflows*
    - *ONDC / UPI Instant Switch Ledger & WebGPU Offline Edge Sync*
- [ ] **Step 2: Spotlight AI & 2026 Projects in Workspace Roadmap**
  - Add an **`AI & 2026`** filter pill in the `/workspace?tab=roadmap` filter bar (`All 100 | AI & 2026 | Easy | Intermediate | Advanced | Production`) and show clean `[AI]` / `[2026]` visual emphasis on AI-powered engineering cards without visual clutter.

---

### Task 5: Update Tests, Run Typecheck, Full Test Suite, Build, & Real-Browser Mobile/Tablet/Desktop Verification

**Files:**
- Modify: `tests/domain/qualifier-tests.test.ts`
- Modify: `tests/domain/rolling-rooms-and-5day-track.test.ts`
- Modify: `tests/ui/help-agent.test.ts`
- Modify: `tests/ui/loader-topbar-and-upgrade.test.ts`
- Modify: `e2e/roleloop.spec.ts`

- [ ] **Step 1: Update unit tests & add new verification assertions**
  - Update assertions in `tests/domain/qualifier-tests.test.ts` (verify ALL 10 mocks require Pro for Free users including Mock #1; `isFreeStarter` is `false`).
  - Update `tests/domain/rolling-rooms-and-5day-track.test.ts` & `tests/ui/help-agent.test.ts` & `tests/ui/loader-topbar-and-upgrade.test.ts` (verify Hinglish is completely absent and `"What do these words mean?"` header button is gone; verify `LobbyTourButton` renders blinking class; verify `PortfolioActions` has no Recruiter Link or Print Certificate button; verify 2026 AI project coverage in `projects-100.ts`).
- [ ] **Step 2: Run checks & real Playwright visual verification**
  - Run `npx tsc --noEmit`
  - Run `npx vitest run`
  - Run `npm run build`
  - Launch local app & verify via browser subagent on `360x800`, `390x844`, `768x1024`, and `1280x800` viewports (`/`, `/workspace`, `/flow`, `/tools`, `/qualifier`, `/portfolio/aarav_fe`) for zero horizontal overflow, clean Back navigation, isolated `/flow` stage view, single dropdown on `/tools`, locked Qualifier cards on Free account, pulsing `Tour` button, and clean Portfolio actions.
