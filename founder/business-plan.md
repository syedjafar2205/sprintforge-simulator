# RoleLoop (formerly SprintForge Simulator) · Business plan

**Verdict: Not yet**

- ✓ Each annual student seat earns $4.50 before fixed costs (90% contribution).
- ✓ Year 1 operating profit: $22,062.
- ✓ Break-even is 2 annual student seats a day against a capacity of 500.
- ✗ 0 of 20 simulated buyers buy (0%, the bar is 25%).

| key number | |
| --- | ---: |
| Price | $5.00 a annual student seat |
| Profit margin at plan | 84% per annual student seat |
| Break-even | 2 annual student seats a day |
| Year 1 operating profit | $22,062 |
| Startup spend | $60 |
| Cash needed before it pays for itself | $235 |
| Startup money earned back | month 3 |
| Buyer panel | 0 buy · 20 pass |

## The idea

- What it is: An online 14-role IT engineering sprint simulator (`https://roleloop.vercel.app`) where students work inside simulated agile squads across 100 multi-sprint projects (BA, PO, UI/UX, Architect, Scrum Master, Frontend, Backend, Data Eng, Security, QA, Auto QA, Test Lead, DevOps, Prod Ops), complete daily deliverables in a zero-install browser IDE (Pyodide Python, JS, SQLite/Postgres sandbox, HTML/CSS), learn across 280 interactive topics (`/learn`), and build verified `/portfolio/[username]` transcripts + ATS resume bullets while colleges get an `/institute` oversight, plagiarism detection, exam-pause, and recruiter shortlisting portal.
- Who it is for: Dual funnel — (1) B2B Indian Tier-2/3 engineering colleges, Training & Placement Officers (TPOs), and faculty managing 100–2,000+ student cohorts; (2) B2C Indian CS/IT college students and freshers preparing for campus placements and off-campus software roles.
- What it sells, at what price: Dual B2B college seat license + B2C student Pro / verified credential tier. No fixed price yet — using the founder consumer panel and pricing module to discover willingness-to-pay (`Van Westendorp` range).
- Where and how: Hosted online at `https://roleloop.vercel.app`; initial go-to-market in India Tier-2/3 college circuits via direct TPO/faculty outreach (Campus Pilot applications built into the landing page) alongside organic B2C student onboarding (`Open Teams`).
- Budget and constraints: Bootstrapped solo founder with ₹0–₹5,000 launch cash budget. Current cloud infrastructure costs **$0/month** (Vercel Hobby + Neon Postgres free tier + browser-side execution + deterministic evaluators/ATS bullets; zero paid LLM/AI API calls; scoped DB queries and campus-NAT rate limiting already built and live).

## Summary

RoleLoop is an engineering sprint simulator and campus placement proof engine where CS/IT students build verified Python, JS, SQL, API, and PR work inside a zero-install browser IDE while colleges get automated near-duplicate plagiarism alerts (`>=85%`), exam-holiday pauses, and shareable recruiter shortlists. It targets Indian Tier-2/3 college Training & Placement Officers (B2B batch buyers) first, with solo B2C Open Teams as a proof feeder.

- **Computed Verdict: `Not yet`.** All financial unit-economics checks pass on paper — **`84%` profit margin at planned volume (`$4.50` / `90%` contribution per `$5.00` annual seat), `2` seats/day break-even, and `$22,062` projected Year 1 operating profit on `$26,850` revenue (`$235` peak cash needed, `$60` startup spend)**. However, **the demand check fails decisively (`0 / 20` simulated buyers buy in both v1 and v2 panels vs. a `25%` bar)**.
- **Where the Board and Consumer Panel agreed & disagreed:** All three board members voted conditional `FUND IF` (`5.7 / 10` average), praising the `$0/month` client-side architecture (`~1,500+` free users) and campus-specific craft, while warning that recruiter proof and B2B distribution were unverified. The 20-buyer consumer panel proved more ruthless than the board: dropping price from `$8` to the Van Westendorp sweet spot (`$5.00/yr`, `IPP $4.98`) and adding a 14-day free pilot + 30-day guarantee still left **`17/20` buyers passing on `trust`**. Buyers want proof that **real companies actually shortlist from `/recruiter/[code]`**, and object to buying on a `.vercel.app` domain.
- **Biggest risk & fix (`founder-launch` / `founder-offer`):** Selling colleges or students cold before recruiters validate the output stalls at `0%`. Fix by flipping launch order: lock `5+` startups/hiring managers into free `/recruiter/[code]` access first, move off `.vercel.app` to a custom domain (`roleloop.in`), separate the B2B college landing flow from the solo student pitch, and run **2 free 50-student college cohorts** to prove recruiter interviews before billing.
- **Cash & Test Needed to Start:** **`$235` peak cash reserve (`₹5,000` startup spend covers custom domain + pilot flyers; `$0/mo` cloud bill `<1,500` users)**. Real validation gate: secure **`>=5` written recruiter commitments** and run **2 free 50-seat college audits with `>=60%` Sprint-1 completion**.
- **The One Thing to Do This Week:** Buy `roleloop.in` (custom domain), separate the B2B college pitch from the solo student pitch on the homepage, and message 25 hiring managers/founders to sign up 5 seed recruiters on `/recruiter/[code]` **before** emailing a single college TPO.

*(Honest disclosure: Consumer panel figures come from simulated buyers and CFO numbers are modeled projections; real recruiters, real TPOs, and verified supplier quotes confirm them. Not financial, legal, or tax advice.)*

## What the board said

### 1. The Vote & Score
- **Verdict:** **3 × FUND IF (Unanimous Conditional Pass)** — Average Score: **5.7 / 10**
  - Offers lens: **6 / 10** (`FUND IF`)
  - Monopoly lens: **5 / 10** (`FUND IF`)
  - Product lens: **6 / 10** (`FUND IF`)

### 2. Risks Raised by Multiple Members (Highest Priority)
1. **Unverified Recruiter Credibility & Final-Mile Pull (Offers + Monopoly + Product):**
   The core promise ends at `/portfolio/[username]` and `/recruiter/[code]`, yet there is zero evidence yet that Indian corporate recruiters or startups treat RoleLoop sprint links as stronger hiring proof than GitHub repos, DSA scores, or real internships. If recruiters ignore the links, both B2B TPOs and B2C students view the simulator as busywork.
2. **Dual-Funnel Dilution & Unproven B2B GTM on ₹0–₹5,000 Cash (Offers + Monopoly + Product):**
   Attempting to serve B2B Tier-2/3 TPOs AND B2C Open Team students AND recruiters simultaneously—while selling five combined surfaces (`14-role sprints`, `IDE/workbenches`, `280-topic LMS`, `mock interviews`, `institute/recruiter portal`)—risks muddy positioning and stalling slow institutional sales before a tight regional beachhead is won.
3. **High Student Effort, Delayed Payoff & Forced Non-Target Role Friction (Offers + Product):**
   Mandatory 5-sprint rotations through 14 roles (including BA, PO, Scrum Master, Prod Ops) plus 280 topics require heavy sustained effort before placement payoff, and create teammate-flake handoff risks and frustration for students solely focused on software engineering coding rounds.
4. **Low Switching Moat Against Incumbent Copycats (Monopoly + Offers):**
   Client-side Pyodide/SQL execution, static modules, exam pauses, and plagiarism checks run cheaply at `$0/mo` (~1,500+ students), which is an operating advantage today—but an incumbent college vendor (LMS or assessment suite) can copy the workflows within six months unless RoleLoop locks in recruiter network effects or regional college distribution first.

### 3. Merged Conditions Checklist (To Be Verified Across the Pack)
- [ ] **Anchor on ONE Beachhead Buyer First:** Validate whether **B2B Indian Tier-2/3 college TPOs** (focused regional cluster) or **B2C students** convert faster and pay reliably (`founder-consumer` + `founder-pricing`).
- [ ] **Establish Explicit Pricing & Paid Value Stack:** Test willingness-to-pay (`Van Westendorp`) and lock an offer with a **7–14 day quick cohort win** (e.g., rapid placement-readiness diagnostic + anti-plagiarism cohort audit) + semester intake window + risk-reversal guarantee (`founder-pricing` + `founder-offer`).
- [ ] **Benchmark Competitors & Copycat Speed:** Map exact public pricing, reviews, and complaints of campus placement suites, job simulations, and coding prep tools (`founder-competitors`).
- [ ] **Prove Unit Economics Past the Free Tier:** Model customer acquisition cost (CAC), founder onboarding/support time per 100–2,000 student batch, and Vercel Pro / Neon Postgres upgrade step-ups once cohorts exceed ~1,500 students (`founder-cfo`).
- [ ] **Simplify Day-One Product Focus & Insulate Seams:** Surface the sharpest sprint-to-proof loop upfront without drowning new students in 5 tools, and prove teammate-flake resilience.
- [ ] **Validate Real Recruiter Usage of `/recruiter/[code]`:** Test real recruiter/TPO feedback before signing multi-campus commitments (`founder-launch`).

### 4. Strongest Version of RoleLoop (Board Consensus View)
Rather than positioning as an unpriced "everything-edtech" suite for both solo students and colleges at once, the strongest RoleLoop is a **B2B-first "Campus Placement Readiness & Anti-Cheat Proof Engine" for a tight regional cluster of Indian Tier-2/3 engineering colleges**: sold to placement cells at a clear annual per-student cohort fee (backed by ₹0/month client-side execution margin), delivering a **14-day Placement Diagnostic + Integrity Report** immediately and funneling verified student cohorts onto `/recruiter/[code]` shortlists—while B2C Open Teams serve strictly as a low-friction free acquisition & social-proof feeder rather than competing for sales focus.

## The competition

*Sources: Public websites, pricing pages, review platforms (G2, Capterra, Trustpilot), Reddit (`r/developersIndia`, `r/indiandevs`), and Indian consumer/forum records retrieved `2026-12-05`.*

### 1. Competitor Table (Sorted Direct to Substitute)

| Competitor | Type | Public Price | Core Offering | Key Strength | Public Complaint / Weakness | Source Link |
| --- | --- | --- | --- | --- | --- | --- |
| **iamneo (NeoPAT)** | Direct B2B Campus | Custom institutional quote | Coding assessments + aptitude + VILT training | Built for Tier-2/3 technical clearing | Focused on standalone coding tests; lacks placement ERP workflows or cross-role sprint squads | [iamneo.ai](https://iamneo.ai) |
| **Superset** | Adjacent B2B Campus | Custom quote per batch | Campus placement workflow ERP + corporate drives (~4.8/5 rating) | Eliminates TPO Excel chaos & connects national recruiters | Pure placement automation/lock-in templates; does not train or verify student engineering skills | [joinsuperset.com](https://joinsuperset.com) |
| **Pod.ai** | Adjacent B2B Campus | Custom institutional quote | Campus career network, alumni + mobile apps | Unified student/alumni/recruiter workflow | Rigid platform-generated resume lock-ins cited on Reddit | [pod.ai](https://pod.ai) |
| **The Forage** | Direct Job Sim | `$0` for students (employer pays) | 3–6 hour guided company job modules | Big-brand names (JPMorgan, BCG) at zero student cost | Zero human grading, overly rigid static model answers, **recruiters don't count it as internship work experience** | [theforage.com](https://www.theforage.com) |
| **Crio.Do** | Direct B2C Work-Sim | **₹1.3L – ₹2.0L** (upfront / NBFC loans) | "Learn-by-doing" work-like tech projects | Strong accountability & machine coding | **Aggressive tele-sales, rigid no-refund loan traps, 100x too expensive for Tier-2/3 bulk cohorts** | [crio.do](https://www.crio.do) |
| **HackerRank** | Indirect B2B Assessment | `$948/yr` – `$5,028/yr`+ | Coding tests & plagiarism monitoring (4.5/5 G2) | Industry-standard recruiter trust | Rigid automated test-case graders, outdated compilers, pure test screen (no team SDLC workflow) | [hackerrank.com](https://www.hackerrank.com) |
| **Unstop Pro** | Indirect B2C / Campus | ₹2,500 promo (up to ₹6,599–₹10,999 listed) | Hackathons, hiring challenges, prep | Huge student reach & campus contests | Generalist discovery/contest platform rather than verified multi-sprint team engineering proof | [unstop.com](https://unstop.com) |
| **GeeksforGeeks** | Indirect B2C Prep | ₹2,500–₹5,000 self-paced; ₹10k–₹25k live | DSA courses & interview archives | High value-for-money self-paced DSA | Self-paced isolation, shallow/rushed system design for beginners | [geeksforgeeks.org](https://www.geeksforgeeks.org) |
| **Coding Ninjas** | Indirect B2C Bootcamp | ₹40,000 – ₹1,00,000+ (EMI / PAP) | DSA & full-stack bootcamps with TA help | Structured beginner hand-holding | High loan/EMI distress complaints, lower actual CTC outcomes vs marketing | [codingninjas.com](https://www.codingninjas.com) |
| **Internshala** | Indirect B2C Guarantee | ₹30,000 – ₹40,000 | Placement-guarantee courses | Brand recognition for internships | Refund "guarantee" loopholes if a single step is missed, low-quality startup leads | [internshala.com](https://internshala.com) |
| **LeetCode** | Indirect B2C DSA | `$35/mo` or `$159/yr` (~₹13,500/yr) | Algorithmic DSA bank & contests | Gold standard for FAANG-style DSA | Expensive in INR for Indian college students, zero team SDLC / BA / QA / DevOps exposure | [leetcode.com](https://leetcode.com) |
| **DIY (GitHub + YouTube + Excel)** | Free Substitute | `₹0` | Solo CRUD clones + manual TPO sheets | Free & universally understood | Copy-pasted YouTube clones with zero authenticity or integrity verification | [github.com](https://github.com) |

### 2. Comparable Price Range
- **B2C Career / Work-Simulation Programs (India):** `₹2,500/yr` (Unstop/GfG self-paced) -> **median ~₹30,000–₹40,000** (Internshala) -> `₹1,30,000–₹2,00,000` (Crio/Coding Ninjas bootcamps). Note: **Forage is ₹0** (employer-subsidized).
- **B2B Assessment / Campus SaaS:** `$948–$5,028/yr` (~₹80k–₹4.2L/yr HackerRank self-serve) and **Custom institutional per-seat quotes** (iamneo, Superset, Pod.ai — estimated enterprise annual contracts requiring live outreach/quotes to verify exact Tier-3 per-seat floor).

### 3. Positioning Map (Team SDLC Proof Depth vs. Campus Affordability)
```
                      HIGH TEAM SDLC / MULTI-ROLE REALISM
                                       |
     Crio.Do (₹1.5L+)                  |          ★ ROLELOOP (Target Gap:
                                       |            Multi-role 2-wk sprints +
                                       |            plagiarism/exam/ATS proof at
                                       |            Tier-2/3 college price)
  LOW CAMPUS                           +------------------------------- HIGH CAMPUS
  AFFORDABILITY                        |                                AFFORDABILITY
  (₹30k–₹2L/student)                   |
     Coding Ninjas (₹40k–1L)           |     Forage ($0, 4hr shallow)
     Internshala (₹30k–40k)            |     GfG / Unstop (₹2.5k–5k solo DSA)
     LeetCode ($159/yr)                |     iamneo / HackerRank / Superset (tests/ERP)
                                       |
                      SOLO DSA / STATIC / ADMIN-ONLY
```

### 4. Ranked Customer Complaints (With Public Evidence)
1. **Loan traps, aggressive tele-sales & unreachable "guarantees" (Crio, Coding Ninjas, Internshala):** Multiple Reddit (`r/developersIndia`) and consumer forum complaints warn against ₹30k–₹2L financing and strict refund loopholes ([source](https://www.reddit.com/r/developersIndia/), [consumercomplaints.in](https://www.consumercomplaints.in)).
2. **Shallow 4-hour simulations with zero real recruiter credibility (Forage):** Students report employers do not treat 4-hour certificates as work experience, and rigid model answers frustrate learners ([Reddit](https://www.reddit.com/), [StudentRoom](https://www.thestudentroom.co.uk/)).
3. **Solo grind with copy-pasted clone portfolios & outdated/rigid graders (GfG, HackerRank, DIY GitHub):** TPOs and recruiters see identical cloned GitHub repos across an entire Tier-3 class, while students hate HackerRank's rigid test cases without team context.
4. **Pure ERP or pure DSA splits placement workflows (Superset vs iamneo):** Superset organizes drives (`4.8/5`) without training students; iamneo runs coding labs without non-dev SDLC workflow or verified portfolio links.

### 5. The Gap RoleLoop Can Own
**Nobody owns "Affordable, Anti-Cheat Multi-Role Engineering Sprints Built Specifically for Indian Tier-2/3 College Batches."**
- **Below Crio (`₹1.5L`):** 95% of Tier-2/3 Indian engineering students cannot pay ₹30k–₹2L loans, leaving them stuck on solo DSA or copy-pasted YouTube CRUD clones.
- **Deeper than Forage (`$0`, 4 hours):** RoleLoop takes students through real cross-functional sprint rituals (Jira/PR/SQL/Sentry, 14 roles, near-duplicate plagiarism defense at `>= 85%`, and campus exam-holiday pauses) — solving the exact authenticity problem that plagues DIY GitHub clones and college batches, without needing Superset's recruiter ERP or Crio's ₹1.5L mentor overhead (`$0/mo` client-side runtime!).

### 6. Copycat Threat (Highest Danger)
- **Fastest potential copycat:** **iamneo (NeoPAT)** or **Unstop** — both already sell directly to Indian Tier-2/3 college TPOs and own browser IDEs. They could clone a "team sprint role board + exam holiday toggle" inside their existing LMS in **1–2 quarters**.
- **Defensibility implication:** RoleLoop cannot win on features alone; it must build **regional college cluster density + trusted recruiter verification (`/recruiter/[code]`)** and undercut legacy training bloat with unbeatable zero-install deployment speed.

## The buyer panel

**0 buy · 20 pass** (0% buy) out of 20 simulated buyers. Seed 42, so the same cards can be dealt again.

These are simulated buyers, not customers. Use this to find objections and weak spots, then confirm the big ones with real people before you spend.

### By segment

| group | buyers | buy rate |
| --- | ---: | ---: |
| Self-Taught / Recent Graduate Job Seeker (off-campus developer role seeker; annual income shown) | 4 | 0%  (thin) |
| Tier-2/3 College TPO / Placement Faculty (B2B batch buyer deciding for 100-500 students; annual dept tool budget shown as income) | 8 | 0% |
| CS/IT College Student (3rd/4th year Tier-2/3 campus placement seeker; annual internship/family discretionary budget shown) | 8 | 0% |

### By buying behaviour

| group | buyers | buy rate |
| --- | ---: | ---: |
| Anti-cheat & accountability seeker | 3 | 0%  (thin) |
| DSA / LeetCode loyalist | 4 | 0%  (thin) |
| Placement-ROI sceptic | 5 | 0%  (thin) |
| Budget-tight deal hunter | 4 | 0%  (thin) |
| Overloaded semester juggler | 2 | 0%  (thin) |
| Hands-on builder | 2 | 0%  (thin) |

### By income

| group | buyers | buy rate |
| --- | ---: | ---: |
| $6,000 and up | 8 | 0% |
| under $4,000 | 5 | 0%  (thin) |
| $4,000 to $6,000 | 7 | 0%  (thin) |

### Why they pass

| reason | buyers | in their words |
| --- | ---: | --- |
| trust | 17 | "This reads like it's built for college TPOs running campus batch audits, not an off-campus developer like me trying to get interviews on LinkedIn. Even at $5 a year, an unfamiliar verified transcript won't impress recruiters unless companies actually hire from it." (P001) · "Students here get screened out in online DSA rounds, not team PR workflows, and after watching Crio and Coding Ninjas fail to move placement numbers, I won't spend department budget when LeetCode and GitHub are free." (P002) |
| need | 2 | "My students clear campus drives by grinding DSA and aptitude OAs on HackerRank and LeetCode, not by doing sprint workflows or PRs. We already have Superset, HackerRank, and free Forage or YouTube, so paying ₹425 per student for another platform doesn't fix our real placement bottleneck." (P019) · "We already use Superset, HackerRank, and free Forage or YouTube resources, and between internal exams and attendance rules I do not have the bandwidth to roll out another platform. Even with a free 14-day pilot, getting 50 students onboarded and chasing HOD approval for a new tool is more friction than I can take on this semester." (P020) |
| habit | 1 | "Our campus recruiters filter students on CGPA and DSA coding tests, so spending department budget on engineering sprint workflows feels secondary to drilling LeetCode and OA problems. Getting college management approval for an unproven tool also takes more than a month, even with a free audit." (P009) |

### Why they buy

| reason | buyers | in their words |
| --- | ---: | --- |

### What would flip a no

- An explicit solo off-campus cohort option with real peer accountability and proof of actual tech companies actively hiring from the shortlist portal.
- Seeing actual campus recruiters confirm they shortlist from RoleLoop plus our 50-student free pilot measurably lifting OA clearance rates over campus Wi-Fi.
- Real proof that specific companies hiring at Tier-2/3 campuses actively shortlist candidates from the RoleLoop portal or waive an initial screening round for it.
- Real campus hiring companies or trusted TPOs in my college placement WhatsApp groups confirming that recruiters actively shortlist from RoleLoop.
- My college TPO adopts the free 50-student pilot first and at least two real visiting recruiters confirm they use the RoleLoop Shortlist Portal to interview students.
- If my college TPO adopted it for campus drives or I saw real companies shortlisting candidates from RoleLoop transcripts.
- Showing named tech companies or campus hiring partners actively shortlisting candidates through the RoleLoop Recruiter Shortlist Portal.
- Proof that real off-campus recruiters actively shortlist from RoleLoop transcripts, and a solo track with lightweight low-bandwidth support that doesn't freeze on slow Wi-Fi.
- Proof from partner recruiters that they actually shortlist off RoleLoop transcripts alongside a live test showing the browser IDE runs smoothly on 4GB RAM lab machines over weak Wi-Fi.
- If my college TPO ran the free 14-day pilot on our lab Wi-Fi and I saw real hiring managers actually using the Recruiter Shortlist Portal to shortlist students from colleges like mine.
- Show real hiring partners actively shortlisting from RoleLoop transcripts or verifiable off-campus interview outcomes from students like me.
- Seeing real companies on LinkedIn or our college placement WhatsApp group explicitly shortlisting candidates or waiving first-round OAs based on RoleLoop transcripts.

20 buyers gave all four price answers. Run founder-pricing's van_westendorp.py on the answers folder.

## Pricing

### 1. What Buyers Said (Van Westendorp · n = 20, Seed 42, USD/student/year)
| Point | Price (USD/yr) | Approx INR (₹85/USD) | Meaning |
| --- | ---: | ---: | --- |
| **PMC** | `$2.04` | ~₹173/yr | Below this, buyers doubt quality & reliability ("too cheap") |
| **OPP** | `$2.05` | ~₹174/yr | Optimal Price Point — equal share say "too cheap" vs "too expensive" |
| **IPP** | `$5.04` | ~₹428/yr | Indifference Price — equal share call it a bargain vs expensive |
| **PME** | `$10.01` | ~₹851/yr | Marginal Expensiveness ceiling — above this, resistance spikes sharply |

*Median buyer benchmarks:* Too cheap `$2.00` · Bargain **`$5.00`** · Getting expensive `$10.00` · Too expensive `$15.00`.
Notice our initial test price (**`$8.00/yr`**) sat in the upper "getting expensive" zone near `PME ($10.01)` — and every buyer passed due to lack of trust + over-priced perception vs. free substitutes.

### 2. What Competitors Charge (`founder/competitors.md`)
- **The Forage:** `$0` for students (employer-sponsored), shallow 4-hr non-graded modules.
- **GeeksforGeeks / Unstop Pro:** `₹2,500–₹5,000/yr` (`$29–$59/yr`) self-paced individual prep.
- **Internshala / Coding Ninjas / Crio.Do:** `₹30,000–₹2,00,000` (`$350–$2,350`), loan-heavy B2C bootcamps.
- **HackerRank:** `$948–$5,028/yr` enterprise/self-serve test suite; **iamneo / Superset:** custom campus quotes.
**Insight:** Moving from `$8.00` down to **`$4.99/student/year` (~₹425/yr)** hits right on `IPP ($5.04)` and median "bargain" (`$5.00`), sits **6x–50x cheaper than Crio/Coding Ninjas/Unstop Pro**, yet clears `$2.04 PMC` quality credibility!

### 3. Recommended Price & Tier Ladder (Good / Better / Best)
Because infra costs `$0/month` up to `~1,500` active students and stays `<$50/mo` (~`$0.04–$0.08/student/yr`) at `5,000+` accounts (`founder-cfo`), **$5.00/student/year** delivers `~94%+` gross margin after payment fees (`$0.30`/unit Stripe/Razorpay allocation).

| Tier | Target | Price | What It Includes (Why Step Up) |
| --- | --- | --- | --- |
| **Starter (Free)** | Solo B2C Explorers | `$0` (Free) | **1 Sprint Sandbox preview** + IDE `/playground` access (excludes verified PDF transcript, ATS export, full 100-project lock, & recruiter portal) |
| **Campus Cohort Standard (Recommended)** | Colleges (100–499 seats) | **`$5.00` / student / year** (~₹425/yr) | Full 14-role SDLC sprints + `/learn` (280 topics) + `/institute` dashboard + `>=85%` plagiarism scanner + Exam Holiday Pause + `/recruiter/[code]` portal + verified ATS PDFs |
| **University Bulk (500+ seats)** | Multi-branch Tier-2/3 Colleges | **`$3.50` / student / year** (~₹298/yr, `$1,750/yr` min 500) | Everything above + multi-department TPO logins + dedicated batch onboarding clinic + custom CSV placement readiness export |
| **Solo Placement Pro (B2C Upgrade)** | Unaffiliated Graduates | **`$9.00` / year** (~₹765/yr) or `$2.00/mo` | Unlocks full verified `/portfolio/[username]` transcript, ATS bullets, mock interview rubric tracker & open team priority matching |

### 4. Opening Launch Offer (Strict Real Window)
**"Founding Campus Audit Pilot (Academic Intake Batch — Limited to First 10 Colleges)":**
Colleges get a **Free 14-Day 50-Student Cohort Readiness & Plagiarism Audit** on day one with zero upfront fee. Only convert to the **`$5.00/student/year`** Cohort Pass after receiving your batch readiness score & duplicate-repo report — with a **30-Day Activation Guarantee** (`100%` refund/waiver if `<60%` of seated students submit their first sprint).

### 5. A/B Tests for Real Buyers & Top Price Objections
- **Live landing-page split test:** Test `$5.00/student/yr` vs `$3.50/student/yr` (`500+` bulk) on a real Razorpay/waitlist Pilot Request form for 2 weeks; measure actual college TPO calls booked per 50 outreach messages.
- **Top panel price/trust objections for marketing:**
  1. *"Not paying upfront for an unverified vercel.app site when recruiters haven't validated it."*
  2. *"Campus drives eliminate students in Round 1 DSA/OA tests first."*
  3. *"Students already copy GitHub clones or use free Open Teams/Forage."*

## The offer

**Offer Name:** **The Zero-Risk Campus Placement & Anti-Cheat Cohort Pass (`$5.00/student/year`, ~₹425/yr)**

### 1. Problem List (Extracted Directly from Panel v1 `0/20` Passes & `competitors.md`)
1. TPOs fear paying `$8/student` upfront to an unproven new app without proof recruiters care.
2. Colleges worry Tier-2/3 students fail Round 1 OA/DSA coding screens before team experience matters.
3. TPOs see 80% of students copying identical GitHub CRUD repos before placement drives.
4. University mid-sem & end-sem exams break daily coding streaks, triggering false dropouts.
5. College lab PCs (4GB RAM, blocked terminals) and shared campus Wi-Fi crash heavy cloud setups & trip strict rate limits.
6. Students feel BA/PO/Scrum roles slow down pure engineering/coding focus.
7. Flaky teammates stall shared group projects and leave active builders stuck.
8. Students already burn out on daily streaks on top of attendance & lab journals.
9. Solo B2C trial (`Open Teams`) previously cannibalized paid conversion by giving the whole product away.
10. Freshers fear another scammy ₹30k–₹2L Crio/Coding Ninjas style loan trap with zero refunds.

### 2. Solution Value Stack (High Buyer Value · Near-Zero Delivery Cost)
| Stack Component | Kills Which Objection | Buyer Value (1–5) | Delivery Cost (1–5) |
| --- | --- | ---: | ---: |
| **Core:** 100 Verified SDLC Sprints + Coding/SQL/API/PR Workbenches | Copy-pasted clones, weak real-world engineering depth | 5 | 1 (`$0` browser IDE) |
| **Bonus 1:** Free **14-Day 50-Student Placement & Plagiarism Audit** before billing | "Zero proof before paying" (`P001`, `P004`, `P015`) | 5 | 1 (`$0.05` Postgres rows) |
| **Bonus 2:** Engineering-Track Priority + **Weekend Async Sprint Mode** & Flake Insulation | "Don't force me out of coding / flaky teammates / lab load" (`P003`, `P006`, `P010`) | 4 | 1 (`$0` logic config) |
| **Bonus 3:** Campus-Guard Pack (Exam Holiday Pause, Campus-NAT 4,000 req whitelist, `>=85%` Copy Detector) | "Breaks on college Wi-Fi & exams" (`P009`, `P018`) | 5 | 1 (Already built) |
| **Bonus 4:** 280-Topic OA/CS/System Primer (`/learn`) + Verifiable `/recruiter/[code]` Shortlist + ATS Bullets | "Need Round 1 prep + employer-verifiable shortlist" (`P002`, `P019`, `P020`) | 5 | 1 (Deterministic, `$0`) |
| **Guarantee:** **30-Day Cohort Activation Guarantee** (`100%` refund/no-charge if `<60%` of batch ships Sprint 1) | Loan/refund trauma (`Crio/Internshala`) + institutional procurement risk | 5 | 1 (Refund reserve modeled at 5% in CFO) |

*Urgency (Real):* Free 50-student diagnostic pilots capped to **10 college intakes per academic semester** due to manual TPO onboarding & recruiter shortlist curation bandwidth.

### 3. Value Equation Score (1–10 Scale)
| Dimension | v1 Raw Pitch | v2 Grand Slam Offer | What Changed It |
| --- | ---: | ---: | --- |
| **Dream Outcome** | 6 | 8 | Ties coding sprints + 280 OA/CS modules directly to shortlist-ready proof for recruiters |
| **Perceived Likelihood** | **2** | **7** | **14-day Free 50-Student Cohort Audit BEFORE paying** + 30-day 60%-activation refund guarantee + named custom portal |
| **Time Delay** | 3 (high wait) | **7** (fast 14-day audit) | TPO gets an actionable cohort plagiarism & readiness report in 14 days instead of 6 months |
| **Effort & Sacrifice** | 3 (heavy daily grind) | **6** | Zero-install browser IDE + Weekend Async option + Engineering track priority + Exam Holiday Pause |

*Pricing cut from `$8.00/yr` to `$5.00/student/yr` (Van Westendorp IPP `$5.04`, median bargain `$5.00`). Free explorer tier trimmed to a 1-sprint preview (verified PDFs, plagiarism dashboard, and recruiter portal stay paid).*

### 4. Re-Test Result (`founder/panel` v1 vs v2 · Seed 42, n = 20)
- **Before (v1 pitch @ `$8.00/yr`):** `0 buy · 20 pass (0%)` (`15 trust, 4 need, 1 habit`)
- **After (v2 Grand Slam Offer @ `$5.00/yr` + 14-Day Free 50-Seat Audit + 30-Day Guarantee + Weekend Async):** **`0 buy · 20 pass (0%)`** (`17 trust, 2 need, 1 habit`)
- **Did objections move?** **Buy rate stayed `0%`.** Price objection fell cleanly inside Van Westendorp (`IPP = $4.98`, `OPP = $3.03`), and exam/Wi-Fi complaints narrowed (`habit` held at `1`, `need` dropped from `4` to `2`), **but `trust` rose to `17/20`!**
- **Honest diagnosis:** The blocker is **cold market proof & two-sided sequencing, not price or copy.** Neither B2B TPOs nor B2C students will buy cold from a new `.vercel.app` site until:
  1. **Real named recruiters/startups actively shortlist from `/recruiter/[code]`** (or a trusted college TPO validates a **free** cohort first), AND
  2. **The B2B TPO pitch and B2C Solo pitch are separated** (mixing TPO anti-cheat admin features into a solo developer pitch confused off-campus seekers like `P001` and `P016`).

## The numbers

### The CFO's Note (Plain Words)
- **The margin:** **84% operating margin** at planned steady-state (`20` paid seats/day = `600/mo`), earning **`$4.50` contribution (`90%`)** on every `$5.00` annual student seat after gateway fees (`$0.18`), a `5%` guarantee reserve (`$0.25`), and scaled Postgres overhead (`$0.07`).
- **The line to watch:** **Cohort conversion volume (ramp)** is the single biggest driver — at `50%` lower volume (`--volume 0.5`), Year 1 operating profit drops from **`$22,062`** to **`$9,980`**, pushing break-even payback from Month 3 to Month 4. Note also that our board condition to test `$3.50/student/year` (`500+` bulk) still earns **`77%` margin (`$14,007` Year 1 profit)** at plan volume.
- **Cash needed before it pays for itself:** **`$235`** total (`$60` domain/launch print startup + Month 1 free-pilot `$175` fixed reserve). Note: Actual Month 1 cloud infrastructure bill is **`$0`** below `~1,500` active students, so true out-of-pocket Month 1 cash burn can stay inside the founder's `₹5,000 (~$60)` budget if onboarding support stays founder-run until first college invoices clear.
- **Three ways to improve margin:**
  1. Keep `<1,500` pilot students on `$0` Vercel Hobby + Neon Free during Months 1–3 (`saves $117` early fixed spend).
  2. Batch-sell `500+` seat department renewals instead of solo B2C upgrades (`cuts gateway & onboarding cost per seat`, preserving `77%+` margin even at `$3.50/seat`).
  3. Require a **50-student 14-day pilot milestone** before full cohort billing rather than cash refunds on un-started seats (`protects the 5% refund reserve`).
- **Board money conditions check:** Free-tier scale limit (`~1,500+`) and paid Month 4 cloud step-up (`$39/mo`) are built directly into fixed costs; GST, Indian corporate entity registration, and Razorpay tax withholding should be verified with an Indian Chartered Accountant before issuing paid invoices (not financial, tax, or legal advice).

Every number below comes from the input file (`founder/numbers.json`). Nothing is looked up or guessed.

### One annual student seat

| line | per annual student seat |
| --- | ---: |
| Price | $5.00 |
| Razorpay / Stripe gateway fee (~2.5% + fixed allocation) | -$0.18 |
| Guarantee / refund reserve (5% allowance) | -$0.25 |
| Postgres storage & pooled compute overage (est. above free tier) | -$0.07 |
| **Contribution** (what each annual student seat leaves to pay the fixed costs) | **$4.50** (90%) |

### The margin that matters

Fixed costs: $175 a month (Custom domain + email DNS amortization (est. $15/yr) $1, Vercel Pro + Neon Launch Postgres (est. from Month 4 scale-up) $39, TPO outreach & batch onboarding comms (est. SIM/WhatsApp/workspace tools) $15, Part-time cohort onboarding / support contractor allocation (est. founder ops buffer) $120).

- **Break-even: 2 annual student seats a day.** Below that you lose money every month.
- **Profit margin at your plan** (20 a day): **84%** of every sale, after every cost.
- Capacity: 500 a day.

### Year 1, month by month

| month | annual student seats a day | revenue | profit | cumulative (after $60 startup) |
| ---: | ---: | ---: | ---: | ---: |
| 1 | 0 | $0 | -$175 | -$235 |
| 2 | 3 | $450 | $230 | -$6 |
| 3 | 5 | $750 | $500 | $494 |
| 4 | 10 | $1,500 | $1,175 | $1,669 |
| 5 | 12 | $1,800 | $1,445 | $3,114 |
| 6 | 15 | $2,250 | $1,850 | $4,964 |
| 7 | 18 | $2,700 | $2,255 | $7,218 |
| 8 | 20 | $3,000 | $2,525 | $9,743 |
| 9 | 22 | $3,300 | $2,795 | $12,538 |
| 10 | 24 | $3,600 | $3,065 | $15,602 |
| 11 | 25 | $3,750 | $3,200 | $18,802 |
| 12 | 25 | $3,750 | $3,200 | $22,002 |

- **Year 1 operating profit: $22,062** on $26,850 of revenue.
- After the $60 startup spend: $22,002.
- Startup money earned back: month 3.
- Cash you need before it pays for itself: **$235**.

### What if

| scenario | margin at plan | break-even a day | year 1 profit |
| --- | ---: | ---: | ---: |
| Base plan | 84% | 2 | $22,062 |
| Price -10% | 82% | 2 | $19,377 |
| Volume -20% | 83% | 2 | $17,229 |
| Unit costs +15% | 83% | 2 | $21,659 |

No red flags in these numbers. They are only as good as the inputs: check every cost against a real quote.

## Marketing

### 1. Evidence Check (`founder/panel/results.md`, `competitors.md`, `offer.md`)
- **Critical insight from 20 simulated buyers (`v1 -> v2` both `0/20` cold purchase):** **`17/20` passed due to `trust`**, not price (`IPP $4.98`, `OPP $3.03`). Neither TPOs nor students buy cold until:
  1. **Named startups/recruiters actively verify & shortlist from `/recruiter/[code]`**, and
  2. **RoleLoop runs on a real custom domain** (`roleloop.in` / `.com`, NOT `.vercel.app`).
- **Audience decision:** Stop marketing RoleLoop as a generic dual B2B+B2C `.vercel.app` site. **Market to ONE primary buyer first:** Indian Tier-2/3 College TPOs & Engineering Dept Heads (batch buyers for `100–500` seats), preceded by a **Recruiter Seeding Sprint** (recruiting partners come first so TPO outreach carries real company proof).

### 2. Positioning Options
1. *For Tier-2/3 college TPOs tired of 80% copy-pasted GitHub CRUD clones and ₹40k+ student bootcamp debt, RoleLoop is a verified campus engineering sprint cohort that proves genuine SDLC + OA coding skills—unlike solo LeetCode practice or 4-hour Forage videos.*
2. *(Recommended — backed by `P001, P004, P015, P017` panel evidence)*: **"For Indian Tier-2/3 engineering colleges whose students build identical clone repos before placement season, RoleLoop is the `$5/student/year` anti-cheat engineering cohort & recruiter shortlist platform that delivers verified coding, SQL, and team proof in 14 days—without heavy bootcamp fees or lab IT setup."**
3. *For placed-hungry engineering cohorts stuck on Round 1 OA/coding screens, RoleLoop combines browser-based Python/JS/SQL sprints with 280 CS topics and verified transcripts recruiters can audit in one click.*

### 3. Initial Channels (Strictly ₹0–₹5,000 Cash Budget)
1. **Direct Recruiter & Startup Founder Outreach (Week -2 to 0 — Cold LinkedIn + Founder Warm Network, ₹0):**
   - *Goal:* Sign 5–10 seed-stage startups / IT hiring managers to review `/recruiter/[code]` shortlists for **free** (no fee to recruiters) in exchange for permission to display their hiring interest to pilot colleges.
   - *Success metric:* `5+` hiring managers confirm in writing they will interview top verified finishers.
2. **Direct Tier-2/3 TPO & CSE HOD Outreach (LinkedIn InMail/Connect + Personalized Loom/PDF Cohort Audit Offer + WhatsApp Follow-up, ~₹2,000 for domain + print handouts):**
   - *Goal:* Pitch the **Free 14-Day 50-Student Placement & Plagiarism Audit** (zero upfront fee, campus-Wi-Fi & exam-pause ready).
   - *Success metric:* `>=15%` reply rate on 50 colleges (`7–8` demo calls -> `2–3` active free pilots).
3. **B2C Open Team / Campus Ambassador Proof Funnel (₹0, deferred monetization):**
   - Free 1-sprint sandbox on `Open Teams` used purely to collect real working sample portfolios & screenshots for TPO demos—NOT promoted via paid ads.
- *Explicitly NOT doing at launch:* Meta/Google Paid Ads (contribution is `$4.50/seat`; paid click CPC destroys unit margin), tele-sales call centers (exact cause of `Crio/Coding Ninjas` backlash).

### 4. Ten Hooks (Built Directly From Panel Objections)
1. **TPO LinkedIn opener:** *"Your students have 400 GitHub repos—why do 320 look like the exact same YouTube clone? Audit 50 students free in 14 days."*
2. **Domain/Trust opener:** *"We built zero-install coding sprints that survive 4GB lab PCs, shared campus Wi-Fi, and university semester exams."*
3. **Anti-bootcamp hook:** *"Your students don't need a ₹1.5 Lakh coding loan. Verified multi-role engineering proof at ₹425/student/year."*
4. **Shortlist hook:** *"Send visiting IT recruiters one link (`/recruiter/VIT-2026`) backed by verified Python, SQL, and PR proof—zero unverified resume claims."*
5. **Round-1 OA hook (`P002/P009` answer):** *"Team sprints PLUS 280 CS, DSA, SQL, and System Design topics inside the browser so students clear Round 1 before interviews."*
6. **Lab-Wi-Fi hook (`P009` answer):** *"Built for real college computer labs: runs in any browser and handles 4,000 shared-IP requests smoothly without rate-limit bans."*
7. **Exam-pause hook:** *"Mid-sem week? One click on Exam Holiday Pause freezes sprint deadlines across the whole college cohort."*
8. **Guarantee hook:** *"Zero budget risk: start a free 50-student diagnostic pilot, and pay nothing unless >=60% ship verified work in 30 days."*
9. **Solo B2C hook:** *"Tired of tutorial hell & solo CRUD repos? Build verified weekend engineering sprints recruiters can actually inspect."*
10. **Founder teardown post:** *"We tested 1,000 lines of college project submissions—here is why deterministic duplicate-code flagging changes placement readiness."*

### 5. 30-Day Launch Calendar (`T-14` to `T+16`)
- **`T-14 to T-8` (Trust Foundation):** Register custom `.in/.com` domain (`roleloop.in`), publish live sample verified portfolio + real startup hiring criteria; message `50` startup engineering managers/HRs for free `/recruiter/[code]` early access (`Goal: 5 logos/commitments`).
- **`T-7 to T-1` (Pilot List):** Build list of `50` Tier-2/3 CSE HODs & TPOs in target city circuit; launch `10` personalized 60-sec Looms/messages/day offering Free 14-Day 50-Student Cohort Audit (`Goal: 5 pilot calls`).
- **`T-Day` (Launch):** Activate first 2 college **50-student Free Diagnostic Cohorts** (`0` billing); publish LinkedIn launch breakdown showing real anonymised duplicate-detection + browser SQL/Pyodide speed test.
- **`T+1 to T+16` (Convert Proof -> Paid Renewals):** Deliver **14-Day Placement & Duplicate Report PDF** to Pilot Colleges 1 & 2; convert `>=1` college to full **150–300 seat `$5/student/year` Cohort Standard**, publish public pilot completion stats, expand outreach batch #2 (`50` more TPOs).
- **Empty-day fallback content:** Behind-the-scenes engineering posts (e.g., how `Pyodide` runs Python with zero server cost, how exam-holiday pauses protect students, UI walkthroughs).

### 6. Budget & Weekly Kill-Thresholds
- **Channel Spend (`₹0–₹5,000` budget):** Domain `₹1,500` + outreach materials `₹2,000` + `₹1,500` transport/meetups (`₹0` paid ad spend).
- **Max Allowable CAC:** At `$4.50` Year-1 contribution per seat (`100`-seat college cohort = `$450` batch contribution), max acquisition budget is **~$50–$90 per college** (~`10–20%` of batch contribution), leaving `~80%+` margin.
- **Weekly numbers to watch:**
  1. `Recruiter Commitments` (`Trigger if <3 by Launch Day: pause college cold outreach and recruit more hiring managers first`).
  2. `Pilot Cohort Start Rate` (`Trigger if <60% of 50 students submit Day-3 work: simplify Day-1 onboarding before charging`).
  3. `TPO Reply Rate` (`Trigger if <10% after 50 colleges: switch opener from "sprint simulator" to "14-Day Pre-Placement Coding & Plagiarism Audit"`).

## Brand

### 1. Name & Critical Trust Fix
- **Current Name:** **RoleLoop** — Strong, memorable, works cleanly at `32px` icon size (`RL` loop glyph), avoids borrowing or infringing any competitor name (`iamneo`, `Superset`, `Pod.ai`, `Forage`, `Crio`, `Unstop`, `LeetCode`).
- **Immediate Brand Blocker Discovered by Consumer Panel:** **`roleloop.vercel.app` killed buyer trust across `P001`, `P003`, and `P008`** (`"not paying upfront for a new vercel.app site"`). A custom domain (`roleloop.in` or `getroleloop.com`) is a Day-1 non-negotiable launch dependency, not an optional nice-to-have.
- **Alternative Brand Names (if custom domain/trademark conflicts arise):** `SprintProof`, `CohortLoop`, `RoleCraft`, `ProofSprint`, `BatchForge`, `VerifyStack`, `SprintLedger`, `DevCohort`, `HireSprint`, `CampusSprint`.
- **Checks the Founder Must Finish Before Registering (Not Legal Advice):**
  - *India Trademark Public Search (`ipindiaonline.gov.in`):* Check Wordmark **"RoleLoop"** under **Class 9** (downloadable/hosted software), **Class 41** (education/training services), and **Class 42** (SaaS platforms). Also check USPTO (`tmsearch.uspto.gov`) if expanding globally.
  - *Domains & Handles:* Verify live availability via registrar for `roleloop.in`, `roleloop.co`, `roleloop.dev`, `getroleloop.com`, and matching LinkedIn / GitHub / X / YouTube `@roleloop` or `@roleloop_in` before printing materials. Only a trademark attorney can clear final registration.

### 2. Promise, Taglines & Brand Voice
- **One-Line Promise:** *"Real engineering sprint proof—verified in the browser, trusted by colleges and hiring teams."*
- **Three Tagline Options:**
  1. *"Real sprints. Verified code. Placement ready."* (Recommended — hits proof & placement)
  2. *"Stop cloning repos. Ship verifiable engineering work."*
  3. *"Every role. Real deadlines. Proof recruiters can click."*
- **Voice (3 Adjectives + Before/After):**
  1. **Grounded** (Do: cite specific verified deliverables and code outputs; Don't: promise guaranteed 20 LPA salaries like bootcamp ads).
  2. **Technical** (Do: speak plainly like an engineering lead — PRs, SQL, latencies, unit tests; Don't: use fluffy "AI-powered transformation" buzzwords).
  3. **Respectful of College Reality** (Do: highlight 4GB RAM lab PCs, shared Wi-Fi, and semester exams; Don't: look down on Tier-2/3 students).
  - *Before (`pitch-v1.md`):* `"Students work in 14 real IT roles across 2-week browser sprints..."`
  - *After (`pitch.md`):* `"Instead of copy-pasted CRUD clones or ₹40k+ bootcamps, students ship verified code, SQL, and PR proof on college lab Wi-Fi—and TPOs verify an entire batch free in 14 days."`

### 3. Visual System Brief (Matches Existing Jellykit Design Tokens)
- **Colours (WCAG AA Checked):**
  - `#232321` **Charcoal Ink** (Primary headlines, borders, dark mode surface; `#F8F5EE` text on `#232321` achieves >12:1 contrast — exceeds WCAG AAA).
  - `#F8F5EE` **Warm Cream** (Light canvas background; `#232321` ink exceeds WCAG AAA).
  - `#D8F878` **Acid Mint** (Primary highlight/CTA surface — always pair with `#232321` ink text, never white text, maintaining `~13:1` WCAG AAA contrast!).
- **Typography (Free Open-Source):**
  - Display & UI headings: **Plus Jakarta Sans / Inter** (already loaded/Google Fonts free license, crisp readability on 1366×768 college monitors).
  - Code & verification hashes: **JetBrains Mono** (SIL Open Font License, free).
- **Logo & Touchpoints:**
  - *Logo mark:* Two interlocking geometric sprint brackets (`< >` / loop arrows) in `#232321` on `#D8F878` tile (`32px` favicon crispness, zero gradients/text clutter).
  - *First 5 Touchpoints:* (1) Custom-domain homepage hero tailored clearly to **College Placement Audit** vs **Solo Builder** tabs; (2) Shareable `/portfolio/[username]` verification badge & PDF certificate header; (3) Clean `/recruiter/[code]` executive shortlist card; (4) First TPO LinkedIn/WhatsApp PDF 1-pager; (5) Friendly `"Sprint Paused for Exams"` student banner (`workspace/page.tsx`).

## Operations

### 1. Daily Operating Cycle
1. **Monitor system & campus rate limits** (Vercel Logs + Neon Postgres storage/compute % — *automated, 5 min*).
2. **Verify new `/apply` Campus Pilot requests** (`/admin` super-admin queue -> confirm real college email/TPO phone before issuing College Invite Code — *customer-visible, 15 min*).
3. **Outreach & Recruiter seeding** (10–15 targeted TPO messages + 3–5 hiring-manager follow-ups — *customer-visible, 90 min*).
4. **Pilot cohort check-in** (check Day-3 & Day-14 submission completion rates and duplicate-code flags for active test colleges — *customer-visible, 20 min*).
5. **Reconcile invoices & feedback log** (log bug reports/feature requests, backup DB export check — *internal, 10 min*).

### 2. Real Suppliers & Infrastructure Costs
| Category | Primary Supplier | Backup Supplier | Published Cost | Lead Time / Terms |
| --- | --- | --- | --- | --- |
| **App Hosting & Edge CDN** | Vercel ([vercel.com/pricing](https://vercel.com/pricing)) | Cloudflare Pages / Railway | `$0/mo` Hobby (<1,500 users) -> `$20/mo` Pro | Instant / monthly card |
| **Managed Postgres Database** | Neon Serverless Postgres ([neon.tech/pricing](https://neon.tech/pricing)) | Supabase / Railway Postgres | `$0/mo` Free (0.5 GB) -> `$19/mo` Launch | Instant / monthly card |
| **Payment Gateway (India/Global)** | Razorpay ([razorpay.com/pricing](https://razorpay.com/pricing/)) | Cashfree / Stripe | `~2% + GST` standard UPI/card domestic (`~$0.18` modeled/seat) | 3–7 business days KYC |
| **Custom Domain & DNS** | Cloudflare Registrar / Namecheap | Porkbun | `~$10–$15/yr` (`.com` / `.in`) | Instant |
| **Transactional Email (OTP/Invites)** | Resend ([resend.com/pricing](https://resend.com/pricing)) | Zoho Mail / Brevo | `$0/mo` Free tier (3,000 emails/mo) | 1 day DNS SPF/DKIM setup |

*Cost alignment check:* Matches `founder/numbers.json` (`$39/mo` Month-4+ cloud reserve, `$1.25/mo` domain, `$0.18` gateway/unit). No CFO file edit required.

### 3. Staffing & Day-1 SOPs
- **Months 1–3 (Solo Founder):** Founder runs sales outreach, recruiter partnerships, and pilot onboarding (`~20–25 hrs/week`) at `$0` salary draw.
- **Month 4+ (At `>=600` paid seats):** Budgeted `$120/mo (~₹10,200/mo)` for part-time college onboarding / support assistant (`~15 hrs/week` Tier-2/3 student intern or ops coordinator) aligned with India intern/part-time stipends; confirm statutory compliance with local CA.

#### Standard Operating Procedures (1-Page Runbooks)
- **SOP-1: 14-Day Free College Pilot Launch:** Verify TPO domain -> Generate unique `INST-CODE` in `/admin` (`seatLimit: 50`) -> Send 1-page student quickstart PDF -> Remind TPO to press **Exam Holiday Pause** if internal exams occur -> Day 14 export Readiness + `>=85%` Duplicate Report PDF -> Present Cohort Upgrade Invoice.
- **SOP-2: Duplicate Submission Escalation:** When `/institute` flags `>=85%` similarity across students, TPO/mentor reviews excerpt (already strips boilerplate/comments) before issuing warning; students can appeal via GitHub commit timestamps.
- **SOP-3: Semester Exam Pause:** College Admin toggles `Exam Holiday Pause` on `/institute` with exam name; all batch `missedTasks` freeze automatically until resumed.

### 4. Indian Registrations, Licences & Compliance Checklist (Confirm With CA — Not Legal Advice)
1. **Business Registration:** Udyam MSME Registration (free, [udyamregistration.gov.in](https://udyamregistration.gov.in)) + Sole Proprietorship / LLP / Pvt Ltd incorporation via [mca.gov.in](https://www.mca.gov.in).
2. **Taxation:** PAN + **GST Registration** (mandatory for inter-state SaaS/EdTech digital supplies in India depending on threshold/B2B billing — check [gst.gov.in](https://www.gst.gov.in) with a Chartered Accountant).
3. **Banking & Payments:** Current bank account + Razorpay merchant KYC (`website Terms, Privacy Policy, Refund/Cancellation Policy` — `/terms` and `/privacy` routes already live!).
4. **Data Protection:** Follow India DPDP Act student consent norms cleanly (minimal PII, encrypted DB at rest already implemented).

### 5. Risk Register (Top 10 Operational & Go-To-Market Risks)
1. **Recruiters ignore `/recruiter/[code]` links (`High / Critical`):** *Mitigation:* Seed 5–10 hiring managers BEFORE charging any college (`founder/launch.md`).
2. **College TPO stalls on HOD/Principal bureaucracy (`High / High`):** *Mitigation:* Offer zero-budget **50-student 14-day Free Audit** requiring zero procurement PO upfront.
3. **Free-tier Neon Postgres 0.5 GB fill-up (`Medium / High`):** *Mitigation:* `UNNEST` Hash-Diff + scoped queries active; upgrade to Neon Launch (`$19/mo`) immediately at 1,200 active users.
4. **Campus lab 1-IP rate-limit false block (`Low / Medium`):** *Mitigation:* Campus-NAT awareness (`1,500` auth / `4,000` API per IP) already deployed; monitor 429 logs in Pilot 1.
5. **Teammate flakes stalling Open Teams (`High / Medium`):** *Mitigation:* Insulate solo deliverables from blocked peers & allow Weekend Async checkpoints (`founder/offer.md`).
6. **College students paste ChatGPT solutions bypassing simple diffs (`Medium / High`):** *Mitigation:* Current shingle check flags shared batch copies (`>=85%`); roadmap follow-up checks coding cadence/execution proof.
7. **`.vercel.app` domain triggers IT firewall or buyer distrust (`High / High`):** *Mitigation:* Switch to custom `.in/.com` domain (`$15/yr`) in Week 1 before outreach.
8. **Razorpay settlement hold or refund dispute (`Low / Medium`):** *Mitigation:* Clear written 30-Day Activation terms on `/terms` + 5% reserve in CFO numbers.
9. **Pyodide cold-load delay on 2G/weak hostel Wi-Fi (`Medium / Medium`):** *Mitigation:* Verify JS/SQL tracks run instant fallback while Pyodide caches in browser storage.
10. **Copycat launch by incumbent (`iamneo` / `Unstop`) (`Medium / High`):** *Mitigation:* Lock in multi-campus cluster adoption + verified recruiter feedback loop within 6 months.

## Launch plan

*Note: All calendar dates anchored to today's session date (`2026-12-05`) assuming an immediate `21-day` sprint to Cohort Launch (`2026-12-26`).*

### Step 1: Test Before You Spend (`Zero-Cash Real Buyer Gate`)
Because our simulated panel returned **`0/20` cold purchases** solely due to lack of **verified recruiter pull + custom domain trust**, **DO NOT build new paid tiers or spend money on ads until two real-world gates pass:**
1. **Recruiter Pull Gate (`2026-12-06` – `2026-12-12`):** Pitch 25 startup founders / engineering managers for free access to verified student shortlists (`/recruiter/[code]`).
   - **Pass bar:** `>= 5` real hiring managers/recruiters agree in writing to review top Sprint-1 completers.
   - **If it fails:** Adjust `/portfolio` output format based on what those recruiters ask to see BEFORE emailing colleges!
2. **Real TPO Conversion Gate (`2026-12-13` – `2026-12-26`):** Launch custom domain (`roleloop.in` / `.com`) + pricing waitlist/pilot landing test (`$5.00/student/yr` vs `$3.50/student/yr` bulk). Pitch 50 Tier-2/3 TPOs.
   - **Pass bar:** `>= 2` colleges launch a Free 50-Student 14-Day Cohort Audit AND `>= 60%` of those pilot students finish Sprint 1 (`>= 60/100` active seats). If real conversion matches or falls below panel expectations, return to `/founder-offer` / `/founder-pricing` before scaling.

### Step 2: Launch Countdown (`2026-12-05` to `2026-12-26`)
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

### Step 3: Cohort Launch-Day Run Sheet (`2026-12-26`)
- **09:00 AM:** Confirm `/apply` & `/institute` health, Neon compute <30%, backup snapshot verified.
- **10:00 AM:** Send invite codes + 1-page setup guide to Pilot Colleges #1 & #2 TPOs.
- **02:00 PM:** Live 20-min Google Meet kickoff with Cohort #1 students (first 5 minutes live inside `/playground` SQL/Python so zero students stall).
- **06:00 PM:** Publish public LinkedIn launch announcement + sample verified `/portfolio` link; monitor errors & support WhatsApp channel (Fallback: if Pyodide stalls on a campus proxy, direct students to instant JS/SQL sprints while debugging).

### Step 4: First 30-Day Review Cadence
- **Day 7 Check (`2027-01-02`):** % of seated pilot students completing Sprint Task 1 (`Target: >=70%`; if `<50%`, simplify Sprint 1 Task 1).
- **Day 14 Check (`2027-01-09`):** Generate & deliver **Cohort Readiness & Plagiarism PDF** to Pilot TPOs + share top 10 shortlists with the `5` seed recruiters. Measure: do recruiters actually click/book interviews?
- **Day 30 Gate (`2027-01-25`):** Paid Cohort conversion count (`Target: >=1–2 colleges converting to $3.50–$5.00/seat paid annual cohort`, putting revenue on track for CFO Month 2 target `~$450/mo`). If `<1` converts, pause all spend and diagnose recruiter-side value directly with the pilot TPOs.

_The panel is simulated buyers and the numbers are projections from your inputs. Confirm demand with real customers and costs with real quotes before you spend. Not financial, legal or tax advice._
