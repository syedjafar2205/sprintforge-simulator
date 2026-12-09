# RoleLoop — Founder Board Brief

Read this brief objectively. You are evaluating a live, deployed MVP SaaS product before any paid GTM spend or contracts are signed.

## Core Concept (`founder/idea.md`)
- **Product:** RoleLoop (`https://roleloop.vercel.app`) — a 14-role IT company sprint simulator and placement-readiness platform.
- **How students use it:**
  1. Students join either a college squad (assigned by their institute admin/invite code) or an Open Team (`B2C`).
  2. Each student works strictly in ONE assigned IT MNC role per 5-sprint project (BA, PO, UI/UX, Designer/Architect, Scrum Master, Frontend, Backend, Data Eng, Security, Manual QA, Auto QA, Test Lead, DevOps, Prod Ops), rotating automatically across 14 roles over multi-project progression.
  3. Students receive structured daily deliverables + project board stories/subtasks, build code/queries inside a zero-install browser `/playground` (Python via Pyodide, JavaScript, HTML/CSS, in-memory SQL sandbox, API/Jira/PR/Sentry workbenches), study from 280 structured engineering topics (`/learn`), and log mock interview rubrics.
  4. Output: Every completed deliverable generates a cryptographically verifiable `/portfolio/[username]` proof-of-work transcript, print-to-PDF certificate, and deterministic ATS resume bullets.
- **How colleges & recruiters use it:**
  - `/institute`: TPOs & faculty view cohort readiness scores, at-risk/missed task counts, batch near-duplicate code plagiarism alerts (`>= 85%` similarity flagging), toggle Semester Exam Holiday Pauses so students don't suffer false missed penalties during university exams, and export/approve candidates.
  - `/recruiter/[code]`: Colleges can generate a recruiter portal link showcasing vetted top students with proof links, GitHub handles, reliability scores, and STAR summaries.

## Target Market & Go-To-Market
- **Dual Funnel:**
  - **B2B Primary:** Indian Tier-2 and Tier-3 engineering colleges & placement cells (TPOs) needing scalable placement readiness & verifiable coding proof for batches of 100–2,000 students.
  - **B2C Secondary:** Individual Indian CS/IT engineering students and recent graduates struggling to get real-world SDLC team experience beyond generic CRUD clones and LeetCode grinding.
- **Initial Channel:** Direct TPO/faculty outreach across Indian Tier-2/3 colleges + Campus Pilot request form built directly onto the landing page; B2C organic discovery.
- **Pricing Status:** **No fixed price yet** — Founder wants the customer panel and unit economics to determine the right B2B per-seat / B2C pricing rather than guessing upfront.

## Current Technical & Financial Reality (Verified Facts)
- **Stage:** Live deployed Next.js 15 + Neon Postgres MVP with security controls (AES-256-GCM at-rest encryption, HMAC sessions, CSRF checks, campus-NAT-aware rate limiting at 1,500 auth / 4,000 API per shared IP), responsive dark/light design, mobile/iPad support, and 70 passing automated tests.
- **Infrastructure Cost:** **$0/month** right now (runs cleanly on Vercel Hobby + Neon Postgres free tier because code execution, linting, SQL sandbox, evaluation rubrics, and ATS bullet generation run client-side or deterministically without paid AI API tokens). Free tier handles ~1,500+ active students cleanly before any cloud upgrade is triggered.
- **Cash Budget:** Bootstrapped `₹0–₹5,000` launch budget (no outside funding or paid ad budget yet).

## Note on Unknowns
- Market size, exact competitor pricing in India, customer acquisition cost (CAC), willingness-to-pay, and conversion rates have NOT been measured with external data yet. Treat these as open questions where appropriate.
