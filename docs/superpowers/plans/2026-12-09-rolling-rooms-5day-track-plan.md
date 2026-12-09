# Rolling 5-Day Track, 14-Slot Daily Rooms & Beginner Campus Upgrades Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Convert Projects 1–4 into Rolling 5-Day Sprints (`5` days matching Free Trial; `4 x 5 + 10 = 30` days matching ₹199/mo Pro), add Option A (`+1`/day) Fast-Track unlocks, and replace static Open Teams with 14-slot Rolling Daily Rooms (`⚡ Quick Match`, `🤖 AI Co-Workers`, 36h reclaim, Live Squad Pulse Bar, Hinglish glossary toggle, and Campus Live Room Board + Day-5 Interview/Share Proof).

**Architecture:** Extend `StudentProgress`, `Group`, and `GroupMembership` cleanly in `src/domain/types.ts` with backward-compatible optional fields persisted through `src/repositories/store.ts` and normalized Postgres tables (`src/repositories/pg-adapter.ts`). Keep deterministic AI co-workers, compact mobile task briefs, and `₹0` runtime compute (zero paid WebSocket/LLM services).

**Tech Stack:** Next.js 15 App Router, React 19, TypeScript, Tailwind CSS v4, PostgreSQL (`pg`), Vitest, Chromium/Playwright E2E.

**Spec:** `docs/superpowers/specs/2026-12-09-rolling-rooms-5day-track-design.md`

## Global Constraints
- Express Projects 1–4 run `5` continuous active working days (`D1..D5`, zero calendar weekend pause inside Projects 1–4); `PRO_MONTHLY_DURATION_DAYS = 30`.
- Fast-Track unlock (`Option A`): max `+1` bonus calendar day per RoleLoop calendar day (`04:00 AM IST` boundary), strictly blocked until current active day passes evaluation.
- Rolling Rooms: `maxSeats = 14`, spawn next open public room at `10/14` (`ROLLING_ROOM_OVERFLOW_THRESHOLD = 10`), only `isRollingPublicRoom` seats reclaim after `36h` inactivity.
- Task briefs on mobile (`390px`): max 2-sentence plain summary + 3 short action bullets (<= 12 words each).
- Zero external third-party brand names anywhere in RoleLoop UI or feature copy; ₹0 extra SaaS/LLM runtime cost.

## Review Focus
- Concurrent `Quick Match` joins in a 100-student college hall must never exceed `14` human members per room or leave >2 empty `0/14` rooms sitting idle.
- Calling Fast-Track unlock twice in the same RoleLoop calendar day or before completing today's task must fail cleanly with `400`.
- Private invite friend rooms (`isRollingPublicRoom === false`) must never automatically kick inactive friends at 36h.
- Reclaiming a 36h inactive student from a public room must preserve all of their `StudentProgress` completed tasks when they Quick-Match back in.
- Existing `classic` / full-sprint invariants (Projects 5–100 Pro 10-day sprint option and RoleLoop design tokens/brand hygiene) must stay verified across `tsc --noEmit`, Vitest, and `next build`.

---

### Task 1: Domain Types, Hinglish Glossary Field & 5-Day Express Progression + Option A Fast-Track

**Files:**
- Modify: `src/domain/types.ts:171-212`
- Modify: `src/domain/progression.ts:40-115, 934-1200`
- Modify: `src/domain/plain-english.ts:1-155`
- Test: `tests/domain/rolling-rooms-and-5day-track.test.ts`

**Interfaces:**
- Produces: `FOUNDATION_EXPRESS_PROJECTS = 4`, `EXPRESS_SPRINT_DAYS = 5`, `unlockBonusDayForStudent(progress: StudentProgress, todayIsoDate?: string): StudentProgress`, `buildSprintDailyTasks(projectNumber, sprintNumber, roleId, paceMode?)`

- [ ] **Step 1: Write the failing unit tests for 5-Day Projects 1–4, 30-Day buffer framing, concise mobile bullets, and Option A bonus unlock rules**

```ts
// tests/domain/rolling-rooms-and-5day-track.test.ts
it("creates continuous 5-day tasks (no weekend pauses) for express Projects 1-4 and enforces +1 bonus unlock per day", () => {
  const prog = createInitialStudentProgress("u1", 0, "2026-12-09", "fullstack_backend", "express_5d");
  expect(prog.tasks).toHaveLength(5);
  expect(prog.tasks.every((t) => !t.isWeekend)).toBe(true);
  expect(() => unlockBonusDayForStudent(prog, "2026-12-09")).toThrow(/complete today/i);
  // Complete Day 1 -> +1 bonus allowed once on same calendar date -> second same-day unlock rejected
});
```

- [ ] **Step 2: Run test to verify it fails**
Run: `node ./node_modules/vitest/vitest.mjs run tests/domain/rolling-rooms-and-5day-track.test.ts`
Expected: FAIL (`unlockBonusDayForStudent` not exported / `prog.tasks` has 14 days).

- [ ] **Step 3: Extend types in `src/domain/types.ts` and implement 5-Day Express + `unlockBonusDayForStudent` + concise briefs in `src/domain/progression.ts` + Hinglish analogies in `src/domain/plain-english.ts`**
  - Add optional `paceMode`, `bonusUnlockDate`, `bonusUnlocksUsedToday`, `roomPaceBadge` on `StudentProgress`, room fields on `Group`/`GroupMembership`, and `hinglishMeaning?: string` on `PlainEnglishTerm`.
  - Keep `buildSprintDailyTasks(..., paceMode = projectNumber <= 4 ? "express_5d" : "full_sprint")` generating 5 continuous active days for Express mode (shipping project cleanly on Day 5 completion!) while preserving 14-day / 10-working-day sprints for `full_sprint` mode.
  - Trim `resolveRichTaskDetails` bullets to 3 crisp <=12-word steps and 2-line plain summary.

- [ ] **Step 4: Run Vitest on domain tests**
Run: `node ./node_modules/vitest/vitest.mjs run tests/domain/rolling-rooms-and-5day-track.test.ts tests/domain/progression.test.ts tests/domain/multi-role-day-and-rollover.test.ts`
Expected: PASS (keep `progression.test.ts` updated intentionally if default P1–P4 days shifted cleanly).

---

### Task 2: Rolling 14-Slot Daily Rooms, Role-Affinity `⚡ Quick Match`, `🤖 AI Co-Workers` & 36h Ghost Reclaim

**Files:**
- Modify: `src/repositories/store.ts:2074-2200, 3836-4030`
- Modify: `src/repositories/pg-adapter.ts` (persist new optional JSON/metadata fields cleanly via existing upserts)
- Test: `tests/domain/rolling-rooms-and-5day-track.test.ts`

**Interfaces:**
- Consumes: `StudentProgress`, `Group`, `GroupMembership`, `CAREER_TRACKS`, `ROLE_CATALOG`
- Produces: `ROLLING_ROOM_OVERFLOW_THRESHOLD = 10`, `GHOST_RECLAIM_HOURS = 36`, `quickMatchStudentToRollingRoom(userId: string, preferredTrack?: CareerTrackId)`, `buildRoomRosterSlots(groupId: string)`, `reclaimInactiveRoomSeats(now?: Date)`, `mergeStudentToActiveRoom(userId: string)`

- [ ] **Step 1: Write failing unit tests for 10/14 auto-overflow, 100-student role-affinity packing, AI fallback roster, 36h public reclaim preserving progress, and private invite safety**

```ts
it("auto-spawns Room #2 when Room #1 hits 10/14, packs 100 backend-skewed students cleanly into 14-seat rooms, and preserves progress on 36h reclaim", () => {
  // Verify room1 spawns room2 strictly at 10th human seat, private rooms survive >48h idle, public rooms reclaim >=36h idle seats cleanly
});
```

- [ ] **Step 2: Run test to verify it fails**
Run: `node ./node_modules/vitest/vitest.mjs run tests/domain/rolling-rooms-and-5day-track.test.ts`
Expected: FAIL (`quickMatchStudentToRollingRoom` not defined).

- [ ] **Step 3: Implement rolling room lifecycle helpers in `src/repositories/store.ts`**
  - Implement `reclaimInactiveRoomSeats` (public rolling rooms only, `36h` threshold), `quickMatchStudentToRollingRoom` (prioritize campus `institutionId` first, pick fullest `< 14` open room, resolve primary role or Career Track fallback role, auto-spawn `Room #(N+1)` at `>= 10/14`), `buildRoomRosterSlots` (all 14 roles showing human teammate progress or `🤖 AI <Role>`), and `mergeStudentToActiveRoom`.
  - Update `completeStudentOnboarding`: when `skillLevel === "zero"`, default starter role cleanly + set `paceMode: "express_5d"` + run `quickMatchStudentToRollingRoom`.

- [ ] **Step 4: Run store & API tests to verify pass**
Run: `node ./node_modules/vitest/vitest.mjs run tests/domain/rolling-rooms-and-5day-track.test.ts tests/api/workflow-api.test.ts tests/api/google-oauth-onboarding.test.ts`
Expected: PASS.

---

### Task 3: API Endpoints (`/api/daily`, `/api/groups`, `/api/recruiter`) for Fast-Track, Quick Match, Pulse Cheer & Live Rooms

**Files:**
- Modify: `src/app/api/daily/route.ts:20-256`
- Modify: `src/app/api/groups/route.ts:39-256`
- Modify: `src/app/recruiter/[code]/page.tsx`
- Test: `tests/api/rolling-rooms-api.test.ts`

**Interfaces:**
- Consumes: `unlockBonusDayForStudent`, `quickMatchStudentToRollingRoom`, `buildRoomRosterSlots`, `mergeStudentToActiveRoom`, `getStudentDailyWorkspace`
- Produces: `POST /api/daily` actions `"unlock_bonus_day"` & `"set_pace_mode"`; `GET /api/groups` rolling room summary (`openRooms`, `inMatchCount`, `activeHumansTotal`); `POST /api/groups` actions `"quick_match"`, `"merge_room"`, `"cheer"`

- [ ] **Step 1: Write failing API route tests for `"unlock_bonus_day"`, `"quick_match"`, `"cheer"`, `"merge_room"`, and Pro-gated `"create"` custom friend squad**
- [ ] **Step 2: Run test to verify it fails**
Run: `node ./node_modules/vitest/vitest.mjs run tests/api/rolling-rooms-api.test.ts`
Expected: FAIL (actions return 400).
- [ ] **Step 3: Implement route handlers in `src/app/api/daily/route.ts` and `src/app/api/groups/route.ts` with rate limiting, scoped Postgres hydration + flush, and Pro checks on private room creation**
- [ ] **Step 4: Run API & security tests to verify pass**
Run: `node ./node_modules/vitest/vitest.mjs run tests/api/rolling-rooms-api.test.ts tests/security/plan-gate-and-public-routes.test.ts`
Expected: PASS.

---

### Task 4: Frontend UX — 3-Tap Onboarding, Rolling Rooms Lobby, Live Squad Pulse Bar, Hinglish Glossary & Day-5 Ship Proof

**Files:**
- Modify: `src/app/onboarding/page.tsx:220-450`
- Modify: `src/app/page.tsx:1300-1750`
- Modify: `src/app/workspace/page.tsx:820-1200, 1750-1920`
- Modify: `src/components/roleloop/PlainEnglishDictionary.tsx:1-140`
- Create: `src/components/workspace/SquadPulseBar.tsx`
- Create: `src/components/portfolio/ShippedProjectCardModal.tsx`
- Modify: `src/components/recruiter/RecruiterShortlistClient.tsx:190-260`
- Test: `tests/ui/roleloop-tokens.test.ts`, `e2e/roleloop.spec.ts`

**Interfaces:**
- Consumes: `/api/daily` (`unlock_bonus_day`, `set_pace_mode`), `/api/groups` (`quick_match`, `cheer`, `merge_room`, `create`), `PlainEnglishTerm.hinglishMeaning`
- Produces: `<SquadPulseBar />`, `<ShippedProjectCardModal />`, concise 3-tap beginner Onboarding, Lobby `⚡ Quick Match` + `🔥 In Match` strip, Campus Live Room Board on `/recruiter/[code]`

- [ ] **Step 1: Add UI token/hygiene assertions & update E2E assertions cleanly for 5-Day P1–P4, Fast-Track, Quick Match & Hinglish toggle**
- [ ] **Step 2: Implement streamlined beginner Onboarding (`Starting from Zero` skips career picker visually), Hinglish glossary toggle in `PlainEnglishDictionary.tsx`, Lobby Quick Match + In Match rooms in `src/app/page.tsx`, and `<SquadPulseBar />` + `"⚡ Unlock Day N+1 Now"` + `<ShippedProjectCardModal />` (with 3-bullet interview prep & downloadable SVG/PNG badge) in `src/app/workspace/page.tsx`**
- [ ] **Step 3: Add read-only Live Auditorium Rooms counter strip onto `RecruiterShortlistClient.tsx` for college visits**
- [ ] **Step 4: Run full TypeScript, Vitest, Production `next build`, and real-Chromium Desktop (`1280px`) + Mobile (`390px`) walkthrough**
Run: `node ./node_modules/typescript/bin/tsc --noEmit; node ./node_modules/vitest/vitest.mjs run; node ./node_modules/next/dist/bin/next build`
Expected: `0` TypeScript errors, all Vitest suites passing, clean `next build`.
