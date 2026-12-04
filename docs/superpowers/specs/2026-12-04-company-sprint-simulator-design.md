# Design Document: Company Sprint Simulator (10-Phase Role-Rotation Platform)

**Date:** 2026-12-04  
**Status:** Ready for Approval  
**Target Directory:** `C:\Users\Syedj\.gemini\antigravity\scratch\company-sprint-simulator`

---

## 1. Intent & Why

Freshers—especially from tier-2/tier-3 colleges—graduate knowing textbook definitions and isolated toy projects, but have zero experience working inside a real software engineering organization. They fail interviews and struggle in their first job because they have never experienced:
- A 2-week Agile sprint lifecycle
- Cross-role handoffs (Product Owner -> Solution Designer -> Devs -> QA -> Production)
- Real Git/PR workflows, peer code review, bug triage, test sign-off, and post-production support

**Company Sprint Simulator** solves this by placing groups of **10–15 students** onto **1 shared software product** across **10 Phases × 10 Sprints (100 Sprints total, 2 weeks per sprint)** until graduation. After every 10-sprint Phase, students **must rotate to a new role** they have not played yet—graduating with verified, end-to-end Proof-of-Work across every role in a real tech company.

---

## 2. Goals, Non-Goals, and Anti-Goals

### Goals
- Support **10–15 student project groups** collaborating on a shared canonical software product.
- Support **9 distinct tech roles** with strict **role-filtered workspaces** (a student sees and works on their role's subtasks, while viewing upstream/downstream story dependencies).
- Enforce a **10-Phase × 10-Sprint (100 Sprints)** progression with **2-week sprint cycles** and **mandatory role rotation** between Phases 1–9 (with Phase 10 as Capstone/Lead).
- Provide **Approach 2 (Multiplayer + Deterministic Template Fallback)** so if a group has <15 students or a teammate misses a deadline, the Scrum Master, Mentor, or Team Quorum can trigger a fallback artifact so the sprint never stalls.
- Include **real company rituals** (async Daily Standups, Peer PR Review gate, Sprint Retrospectives, and Post-Production Incident Response).
- Generate a **Verified Graduation Proof-of-Work Portfolio** tracking every role played, tickets completed, PRs merged, bugs logged, and releases shipped across all 10 phases.

### Non-Goals (Version 1)
- Hosting full-blown cloud IDEs or running arbitrary user Docker containers on our servers (code execution and staging checks run ephemerally via GitHub Actions).
- Built-in live video/voice calling (teams use external tools; the app handles tickets, async standups, handoffs, and deliverables).
- Hand-authoring all 100 sprints × 9 roles as static pages (we build the Sprint Engine + Sprints 1–3 fully populated + a deterministic 10-Phase Sprint Blueprint Generator for Sprints 4–100).

### Anti-Goals
- **Not another LeetCode/quiz app:** Every task produces a real engineering artifact (user story, API schema, GitHub PR, bug report, Playwright script, or release checklist).
- **Not a deadlocked group project:** A missing teammate must never permanently block the other 9–14 students from finishing their sprint.

---

## 3. Constraints

- **Low-data / mobile-friendly web UI:** Built lightweight and responsive for tier-2/tier-3 students on mobile data.
- **Zero/minimal runtime execution cost:** Automated grading and staging builds run in GitHub Actions; fallbacks and post-prod incident logs are deterministic templates (zero runtime LLM cost).
- **Scalable content model:** 100 Sprints × 9 Roles are driven by structured JSON Sprint Blueprints.

---

## 4. Approaches Considered

### Approach 1: Pure Multiplayer Group Workspace
- 10–15 students join a group, claim roles, and depend strictly on each other to advance every ticket.
- **Trade-off:** Simpler to build, but if 1 student drops out or misses a deadline, downstream roles are permanently blocked.

### Approach 2: Multiplayer Group Workspace + Deterministic Fallback *(Selected)*
- Full 10–15 student multiplayer workspace with 10-Phase role rotation, **plus** an **"Unblock with Fallback"** action (usable by Scrum Master, Mentor, or Team Quorum after a 48h blocker timeout). Triggering fallback applies a pre-built template artifact/patch and records `is_fallback_simulated = true`.
- **Trade-off:** Slightly more state logic, but guarantees every active student can finish all 100 sprints on schedule.

---

## 5. System Architecture & Core Decisions

### 5.1 Tech Stack
- **Frontend & Backend:** Next.js (App Router, TypeScript) + Tailwind CSS + shadcn/ui
- **Database & Auth:** Supabase (PostgreSQL + Row-Level Security + GitHub OAuth & Email Auth)
- **Code, CI & Provisioning:** GitHub App (auto-forks the canonical starter repo per group, listens to PR/check-run webhooks, and can commit fallback patches when triggered)
- **Canonical Starter Product:** A platform-provided Fullstack E-Commerce / SaaS starter repo (Next.js/React + Node/Express API + PostgreSQL/SQLite + Jest + Playwright) so Sprints 1–100 and CI tests align out-of-the-box.

### 5.2 User Personas & Role Seat Allocation (10–15 Students)
- **Personas:** `student` (rotates through the 9 roles) and `mentor` (college/cohort admin who creates groups, monitors cohort health, and can override/unblock stalled sprints).
- **The 9 Roles & Co-Seat Math:**
  To prevent mathematical deadlock when 10–15 students rotate across 9 roles over 10 phases:
  1. **Product Owner** (1–2 seats: Lead + Co-PO if group > 9)
  2. **Solution Designer** (1–2 seats)
  3. **Scrum Master** (1–2 seats)
  4. **Frontend Developer** (1–3 seats)
  5. **Backend Developer** (1–3 seats)
  6. **Test Lead** (1–2 seats)
  7. **Manual Tester** (1–2 seats)
  8. **Automation Tester** (1–2 seats)
  9. **Production Build & Post-Prod Engineer** (1–2 seats)
- **Phase Lock & Rotation Rule:**
  - Across **Phases 1–9**, a student cannot pick a `role_id` they already completed in that group (`UNIQUE (group_id, user_id, role_id)` for `phase_number <= 9`).
  - **Phase 10 (Sprints 91–100)** is the **Capstone / Specialization Phase**, where students may pick any role as a Senior/Lead.

### 5.3 Ticket Hierarchy, Concurrent Work & Rework Loops
To support concurrent work across roles without blocking:
- **Parent User Story (`stories`):** Owned by Product Owner (`Backlog -> Ready for Design -> In Sprint -> Ready for Release -> Deployed -> Sprint Done`).
- **Role Subtasks (`subtasks`):** Each story spawns role-specific subtasks that can run concurrently where appropriate:
  - `design` (Solution Designer: API contract + schema)
  - `frontend` (Frontend Dev: GitHub PR + Peer Review + CI lint/build)
  - `backend` (Backend Dev: GitHub PR + Peer Review + CI unit/API tests)
  - `manual_qa` (Manual Tester: Test execution checklist; can spawn a `bug` subtask that loops Dev back to `In Progress`)
  - `auto_qa` (Automation Tester: Playwright/API regression PR + CI pass)
  - `qa_signoff` (Test Lead: Final QA approval)
  - `prod_release` (Prod & Post-Prod Engineer: Release checklist, GitHub Actions staging build verification, and simulated post-prod incident resolution)

### 5.4 Sprint Cadence, Closure & 100-Sprint Blueprint Engine
- **2-Week Sprint Cadence:** Each sprint tracks a 14-day target countdown (configurable acceleration for demos).
- **Sprint Closure & Carryover:** Scrum Master (or Mentor) can close a sprint once all stories are `Sprint Done` (real or fallback) OR carry over unfinished stories into the next sprint.
- **100-Sprint Curriculum (10 Phases × 10 Sprints):**
  - **Sprints 1–3:** Hand-authored end-to-end with starter repo branches and full test suites.
  - **Sprints 4–100:** Driven by a deterministic **Sprint Blueprint Generator** organized into 10 themed Phases (e.g., Phase 1: Core Storefront, Phase 2: Auth & Roles, Phase 3: Cart & Checkout, Phase 4: Payments & Edge Cases, Phase 5: Search & Performance, Phase 6: Notifications & Webhooks, Phase 7: Analytics & Admin, Phase 8: Security Hardening, Phase 9: Scale & Caching, Phase 10: Capstone & Live Incident Drills).

### 5.5 Additional High-Value Company Features
- **Async Daily Standup & Sprint Retro:** 30-second daily check-in ("Yesterday / Today / Blocker") and end-of-sprint retrospective board.
- **Peer Code Review Gate:** Dev PRs require at least 1 peer approval checklist before moving to `Ready for QA`.
- **Verified Graduation Portfolio (`/portfolio/[username]`):** Public recruiter link with a verification hash, showing all 10 phases, roles played, merged PRs, bug reports, and reliability score.

---

## 6. Data Model (Core Tables)
- `users` (`id`, `name`, `email`, `user_type` [`student`|`mentor`], `github_username`, `college`, `graduation_year`)
- `groups` (`id`, `name`, `invite_code`, `mentor_id`, `github_repo_url`, `current_phase`, `current_sprint`, `min_seats`, `max_seats`)
- `group_memberships` (`id`, `group_id`, `user_id`, `phase_number`, `role_id`, `joined_at`)
- `sprints` (`id`, `group_id`, `phase_number`, `sprint_number`, `status`, `start_date`, `end_date`, `goal`)
- `stories` (`id`, `sprint_id`, `story_key`, `title`, `description`, `acceptance_criteria`, `status`, `priority`)
- `subtasks` (`id`, `story_id`, `role_id`, `assignee_id`, `status`, `is_fallback_simulated`, `rework_count`)
- `subtask_artifacts` (`id`, `subtask_id`, `submitted_by`, `artifact_type`, `payload_json`, `ci_status`, `created_at`)
- `standups` (`id`, `sprint_id`, `user_id`, `yesterday`, `today`, `blocker`, `created_at`)
- `sprint_blueprints` (`phase_number`, `sprint_number`, `theme`, `stories_template_json`)

---

## 7. Implementation Scope (Next Step: Detailed Plan)
1. **Scaffold Next.js + Supabase + Tailwind/shadcn** project in `C:\Users\Syedj\.gemini\antigravity\scratch\company-sprint-simulator`.
2. **Database Schema, RLS & Auth** (Student + Mentor personas, GitHub OAuth).
3. **Group & 10-Phase Role Rotation Engine** (10–15 seats, co-seat support, Phases 1–9 unique role lock, Phase 10 Capstone).
4. **Role-Filtered Sprint Workspace & Story/Subtask Pipeline** (9 role views, concurrent subtasks, bug rework loops, async standups, fallback unblocking).
5. **GitHub App / Actions Integration** + Canonical Starter Repo & Sprints 1–3 + Sprint 4–100 Blueprint Generator.
6. **Public Verified Graduation Portfolio Page**.
