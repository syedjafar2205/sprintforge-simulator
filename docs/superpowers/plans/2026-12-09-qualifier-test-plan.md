# Qualifier Test Implementation Plan

**Goal:** Build `/qualifier` with 10 timed Indian IT MNC placement mock tests (300 authentic, mathematically verified questions: 15 Aptitude + 15 Coding/CS each), scorecard & step-by-step review, sidebar navigation, Free Starter access to Mock #1 + Pro gating on Mocks #2–#10, and persistent scores.

**Architecture:** Modular lazy-friendly domain bank split cleanly across domain files (`qualifier-types.ts`, `qualifier-aptitude.ts`, `qualifier-coding.ts`, `qualifier-tests.ts`), persisted in `StudentToolWorkspace.qualifierAttempts` via `/api/tools/state`, rendered inside `/qualifier` in RoleLoop's Neo-Brutalist UI.

**Tech Stack:** Next.js 15 App Router, TypeScript, React, Tailwind CSS, Vitest, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-09-qualifier-test-design.md`

---

### Task 1: Domain Types, 10 Mock Definitions & Persistence Contract
- Add `QualifierAttempt` and `qualifierAttempts` to `src/domain/types.ts` and sanitize it inside `src/app/api/tools/state/route.ts` (blocking `free_trial` saves for mocks > 1 via plan guard).
- Create `src/domain/qualifier-types.ts` defining `QualifierQuestion`, `QualifierMockSpec`, `QualifierSection` (`"aptitude" | "coding"`), and scoring helpers.

### Task 2: 150 Authentic Aptitude & Reasoning MCQs (`src/domain/qualifier-aptitude.ts`)
- Author 150 real Indian MNC placement aptitude questions (15 per mock across Mocks 1–10), verified mathematically for unique prompts, exact 4 options, valid `answerIndex`, company tag, topic tag, and step-by-step solution.

### Task 3: 150 Authentic Coding, Pseudo-Code & CS Fundamentals MCQs (`src/domain/qualifier-coding.ts`)
- Author 150 real Indian MNC coding/technical questions (15 per mock across Mocks 1–10: C/Java/Python output, Capgemini/Accenture pseudo-code, DSA/SQL/OOPS/OS/CN), verified carefully for exact outputs, unique prompts, 4 options, and clear explanations.

### Task 4: Mock Assembly, Sidebar Nav, Middleware & `/qualifier` Exam Simulator UI
- Assemble 10 mocks (`QUALIFIER_MOCKS`) in `src/domain/qualifier-tests.ts`.
- Add `Qualifier Test` to `AppShell.tsx` under **More Company Tools** (`href: "/qualifier"`), and protect `/qualifier` from institute accounts in `src/middleware.ts`.
- Build `src/app/qualifier/page.tsx` with Mock Selector grid (Mock #1 Free, #2–#10 Pro), 45-min countdown timer, Section A (1–15) & Section B (16–30) Question Palette, Mark for Review, mobile-friendly navigation, Scorecard, and filterable Answer Review.

### Task 5: Comprehensive Unit Verification, Build & E2E
- Add `tests/domain/qualifier-tests.test.ts` validating all 10 mocks × 30 questions = 300 questions (15 aptitude + 15 coding per mock, unique IDs, unique prompts, 4 distinct options, valid `answerIndex`, non-empty solutions), scoring logic, and `/api/tools/state` persistence + Mock #2 Pro gate.
- Add `/qualifier` smoke check to `e2e/roleloop.spec.ts`.
- Run `tsc --noEmit`, full `vitest run`, `next build`, and Playwright E2E.
