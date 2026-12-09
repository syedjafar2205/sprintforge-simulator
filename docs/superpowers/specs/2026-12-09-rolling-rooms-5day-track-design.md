# Design Spec: 5-Day Rolling Track, 14-Slot Daily Rooms & Beginner Campus Upgrades (10/10 Blueprint)

**Date:** 2026-12-09  
**Status:** Ready for Review  
**Target Directory:** `C:\Users\Syedj\.gemini\antigravity\scratch\company-sprint-simulator`

---

## 1. Intent & Fixed Product Math

RoleLoop currently runs every project on `5 sprints x 14 calendar days` (**70 days / project**) with weekend pauses at **Days 6–7** and hard locks until `04:00 AM IST`, while Free Starter expires at **Day 5**. As a result, free students expire mid-Sprint 1 without ever shipping Project 1, Pro users see `Project 1/100` (~19 years), and auditorium pitches stall on static `Open Teams`.

This upgrade aligns every timer, pricing tier, and multiplayer mechanic cleanly:

| Metric | Updated Spec | RoleLoop Code Alignment |
|---|---|---|
| **Project 1 Length** | **5 active working days** (`D1..D5`, rolling from join date, no weekend gaps) | Matches `FREE_STARTER_TRIAL_DAYS = 5` — students ship Project #1 on Day 5. |
| **30-Day Placement Track** | **Projects 1–4 (`4 x 5 = 20` active days + `10` buffer/exam/review days = `30` days)** | Matches `PRO_MONTHLY_DURATION_DAYS = 30` (`₹199/mo`) -> ~₹50 per shipped project. |
| **Daily Pace & Fast-Track** | **15–20 mins/day** + **Option A (`+1` bonus Fast-Track unlock per calendar day after passing current task)** | Normal pace = 5 days; eager workshop pace = 3 days (`2+2+1`), preserving multi-day habit. |
| **Projects 5–100 (96 Scenarios)** | Pro toggle: **Express (`5 working days`)** or **Full Sprint (`10 working days`, all 14 roles)** | Eliminates 19-year framing while keeping 2-week production depth for final-year students. |
| **14-Slot Rolling Rooms** | **14 seats/room**, auto-spawn new room at **`10/14`**, lock full rooms into **`🔥 In Match`** | 100 college hall students fill **7 full `14/14` squads + 1 active room** in ~30s. |

---

## 2. Core Features (10/10 Scope)

### A. Rolling 5-Day Track & Smart Fast-Track (`src/domain/progression.ts`, `src/app/api/daily/route.ts`)
- Add `paceMode?: "express_5d" | "full_sprint"`, `bonusUnlockDate?: string`, `bonusUnlocksUsedToday?: number`, and `roomPaceBadge?: "cohort_5d" | "express_self_paced"` to `StudentProgress`.
- Projects 1–4 default to **Express 5-Day Mode** (`5` working tasks `D1..D5`, zero calendar Sat/Sun blocks). Projects 5–100 let Pro learners switch between Express (`5` days) and Full Sprint (`10` working days `D1..D5, D8..D12`).
- Add **`unlockBonusDayForStudent(progress, todayIso)`**: unlocks **at most +1 extra calendar day per `getRoleloopCalendarDateIso()`** (`bonusUnlocksUsedToday < 1`) ONLY after today's current task is `completed`, updating `roomPaceBadge = "express_self_paced"` while keeping demo-day abuse blocked (`advanceToNextDemoDay` remains sandbox-only).

### B. Rolling 14-Slot Daily Rooms + `🤖 AI Co-Workers` + `⚡ Quick Match` (`src/repositories/store.ts`, `src/app/api/groups/route.ts`)
- Extend `Group` with `isRollingPublicRoom?: boolean`, `roomNumber?: number`, `batchDateIso?: string`, and `GroupMembership` with `lastActiveAt?: string` + `reclaimedAt?: string`.
- **`quickMatchStudentToRollingRoom(userId, preferredTrack)`:**
  - Keeps **1–2 open public rooms** visible (`takenHumanSeats < 14`). When the newest room reaches **`10/14`**, automatically creates `Room #(N+1) (0/14)`.
  - Prioritizes same `institutionId` rooms for Campus students so classmates fill rooms together.
  - **Role-Affinity Fallback:** Checks track roles (`TRACK_ROLE_PRIORITY[careerTrack]`); if primary seat is filled, assigns the next open role in the room so 60% Backend cohorts pack `14/14` cleanly instead of spawning orphan rooms.
- **`🤖 AI Co-Workers` Roster Slots (`buildRoomRosterSlots`):** Every unclaimed role slot renders as `🤖 AI <RoleShortLabel>` with simulated ready status; real humans claim seats smoothly (`1/14 -> 14/14`).
- **36-Hour Ghost Reclaim & Active Merge:** `reclaimInactiveRoomSeats()` frees public-room (`isRollingPublicRoom`) seats untouched for >= 36h without deleting student `StudentProgress`; `mergeStudentToActiveRoom()` moves active users 1-click if a room drops below 7 humans by Day 2+.

### C. Beginner-First Flow, Live Squad Pulse Bar & Auditorium Mode
- **Onboarding (< 15s, 3 Taps) (`src/app/onboarding/page.tsx`, `src/repositories/store.ts`):** Selecting **`Starting from Zero`** skips career/role decision overhead, auto-assigns a beginner builder seat + Express 5-Day pace + silent `Quick Match`, and launches into Visual Track 1 (`/learn`).
- **Concise Mobile Briefs (`src/domain/progression.ts`):** Compact `plainEnglishSummary` to **<= 2 short sentences** and `bulletPoints` to **3 bullets (<= 12 words each)** so `390px` phone screens show the code editor without excessive scrolling.
- **Lobby (`src/app/page.tsx`) & Workspace (`src/app/workspace/page.tsx`):**
  - Replace static `Open Teams` with **`⚡ Quick Match`**, **`🔥 In Match` room counter**, **Browse Today's Rooms**, and **Pro Private Friend Squads (`Create Squad`)**.
  - Render compact **`Live Squad Pulse Bar`** (`Room #N · X/14 Humans + Y AI · ✓ Teammate shipped Day 1`) + lightweight 1-tap `🔥 Cheer` reaction via `POST /api/groups` (`action: "cheer"`).
- **Auditorium & Placement Payoff (`src/app/recruiter/[code]/page.tsx`, `src/app/portfolio/[username]/page.tsx`, `src/components/roleloop/PlainEnglishDictionary.tsx`):**
  - Live Campus Room Counter on `/recruiter/[code]` (`Rooms Filling Live` + `🔥 Full Squads`) + downloadable HOD/TPO batch summary CSV.
  - Optional **"Simple Hinglish Tip"** toggle inside `PlainEnglishDictionary` (strictly kept separate from English resume bullets).
  - **Project Shipped Card + 30-Sec Interview Prep Script + Downloadable PNG/SVG Milestone Card** on Day 5 completion inside Workspace & Portfolio.

---

## 3. Non-Goals & Constraints
- **Zero Paid Runtime Dependencies:** No external WebSocket SaaS (refresh via load + 30s focus-safe fetch), no external LLM token APIs (`🤖 AI Co-Workers` and HR interview crib cards stay 100% deterministic).
- **Zero Third-Party Brand Names:** Use RoleLoop-native names exclusively (`Sprint Board`, `PR Gate`, `UI Spec`, `SQL Studio`, `API Sandbox`, `Error Monitor`).
- **Atomic Concurrency Guard:** Room join & auto-overflow mutations run synchronously per batch cycle and persist normalized `Group`, `GroupMembership`, and `StudentProgress` rows without N+1 DB loops.
