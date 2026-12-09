# RoleLoop — Launch Plan & Validation Gates (`founder-launch`)

*Note: All calendar dates anchored to today's session date (`2026-12-05`) assuming an immediate `21-day` sprint to Cohort Launch (`2026-12-26`).*

## Step 1: Test Before You Spend (`Zero-Cash Real Buyer Gate`)
Because our simulated panel returned **`0/20` cold purchases** solely due to lack of **verified recruiter pull + custom domain trust**, **DO NOT build new paid tiers or spend money on ads until two real-world gates pass:**
1. **Recruiter Pull Gate (`2026-12-06` – `2026-12-12`):** Pitch 25 startup founders / engineering managers for free access to verified student shortlists (`/recruiter/[code]`).
   - **Pass bar:** `>= 5` real hiring managers/recruiters agree in writing to review top Sprint-1 completers.
   - **If it fails:** Adjust `/portfolio` output format based on what those recruiters ask to see BEFORE emailing colleges!
2. **Real TPO Conversion Gate (`2026-12-13` – `2026-12-26`):** Launch custom domain (`roleloop.in` / `.com`) + pricing waitlist/pilot landing test (`$5.00/student/yr` vs `$3.50/student/yr` bulk). Pitch 50 Tier-2/3 TPOs.
   - **Pass bar:** `>= 2` colleges launch a Free 50-Student 14-Day Cohort Audit AND `>= 60%` of those pilot students finish Sprint 1 (`>= 60/100` active seats). If real conversion matches or falls below panel expectations, return to `/founder-offer` / `/founder-pricing` before scaling.

## Step 2: Launch Countdown (`2026-12-05` to `2026-12-26`)
- **Week 1 (`Dec 05 – Dec 11`) — Critical Path [Trust & Supply]:**
  - `[Founder]` Purchase & connect custom domain (`roleloop.in`), configure Resend SPF/DKIM email OTPs, add explicit **Landing Page split (`/apply` College Pilot vs Solo)** so B2B & B2C pitches stop colliding *(Fixes panel objection `P001`, `P016`)*.
  - `[Founder]` Outreach to 25 hiring managers / alumni founders -> lock `5` seed recruiter commitments on `/recruiter/[code]`.
  - `[Founder]` Consult CA on Sole Prop/Udyam + Razorpay merchant KYC prep.
- **Week 2 (`Dec 12 – Dec 18`) — Critical Path [Demand & Soft Open]:**
  - `[Founder]` Generate 2–3 real demo `/portfolio/[username]` profiles & 1 live sample `/recruiter/[code]` board.
  - `[Founder]` Send outreach batch #1 to `50` Tier-2/3 CSE HODs/TPOs offering the **14-Day Free 50-Student Cohort Placement & Plagiarism Audit**.
  - `[Founder]` Soft-open stress test: invite 15 real beta students from one local lab to test 4GB RAM + shared Wi-Fi Pyodide loading speeds (`Day 0 bugs fixed before TPO demos`).
- **Week 3 (`Dec 19 – Dec 26`) — Public Launch & First Cohort Go-Live:**
  - `[Founder]` Approve Pilot Colleges #1 & #2 in `/admin` (`Free 14-Day 50-Seat Cohort Audit`).
  - `[Founder]` Publish `/marketing.md` Day-0 LinkedIn case post (`How we caught 85%+ duplicate college submissions at $0/mo server cost`).

## Step 3: Cohort Launch-Day Run Sheet (`2026-12-26`)
- **09:00 AM:** Confirm `/apply` & `/institute` health, Neon compute <30%, backup snapshot verified.
- **10:00 AM:** Send invite codes + 1-page setup guide to Pilot Colleges #1 & #2 TPOs.
- **02:00 PM:** Live 20-min Google Meet kickoff with Cohort #1 students (first 5 minutes live inside `/playground` SQL/Python so zero students stall).
- **06:00 PM:** Publish public LinkedIn launch announcement + sample verified `/portfolio` link; monitor errors & support WhatsApp channel (Fallback: if Pyodide stalls on a campus proxy, direct students to instant JS/SQL sprints while debugging).

## Step 4: First 30-Day Review Cadence
- **Day 7 Check (`2027-01-02`):** % of seated pilot students completing Sprint Task 1 (`Target: >=70%`; if `<50%`, simplify Sprint 1 Task 1).
- **Day 14 Check (`2027-01-09`):** Generate & deliver **Cohort Readiness & Plagiarism PDF** to Pilot TPOs + share top 10 shortlists with the `5` seed recruiters. Measure: do recruiters actually click/book interviews?
- **Day 30 Gate (`2027-01-25`):** Paid Cohort conversion count (`Target: >=1–2 colleges converting to $3.50–$5.00/seat paid annual cohort`, putting revenue on track for CFO Month 2 target `~$450/mo`). If `<1` converts, pause all spend and diagnose recruiter-side value directly with the pilot TPOs.
