# RoleLoop — Day-1 Operations, Suppliers & Risk Register (`founder-ops`)

## 1. Daily Operating Cycle
1. **Monitor system & campus rate limits** (Vercel Logs + Neon Postgres storage/compute % — *automated, 5 min*).
2. **Verify new `/apply` Campus Pilot requests** (`/admin` super-admin queue -> confirm real college email/TPO phone before issuing College Invite Code — *customer-visible, 15 min*).
3. **Outreach & Recruiter seeding** (10–15 targeted TPO messages + 3–5 hiring-manager follow-ups — *customer-visible, 90 min*).
4. **Pilot cohort check-in** (check Day-3 & Day-14 submission completion rates and duplicate-code flags for active test colleges — *customer-visible, 20 min*).
5. **Reconcile invoices & feedback log** (log bug reports/feature requests, backup DB export check — *internal, 10 min*).

## 2. Real Suppliers & Infrastructure Costs
| Category | Primary Supplier | Backup Supplier | Published Cost | Lead Time / Terms |
| --- | --- | --- | --- | --- |
| **App Hosting & Edge CDN** | Vercel ([vercel.com/pricing](https://vercel.com/pricing)) | Cloudflare Pages / Railway | `$0/mo` Hobby (<1,500 users) -> `$20/mo` Pro | Instant / monthly card |
| **Managed Postgres Database** | Neon Serverless Postgres ([neon.tech/pricing](https://neon.tech/pricing)) | Supabase / Railway Postgres | `$0/mo` Free (0.5 GB) -> `$19/mo` Launch | Instant / monthly card |
| **Payment Gateway (India/Global)** | Razorpay ([razorpay.com/pricing](https://razorpay.com/pricing/)) | Cashfree / Stripe | `~2% + GST` standard UPI/card domestic (`~$0.18` modeled/seat) | 3–7 business days KYC |
| **Custom Domain & DNS** | Cloudflare Registrar / Namecheap | Porkbun | `~$10–$15/yr` (`.com` / `.in`) | Instant |
| **Transactional Email (OTP/Invites)** | Resend ([resend.com/pricing](https://resend.com/pricing)) | Zoho Mail / Brevo | `$0/mo` Free tier (3,000 emails/mo) | 1 day DNS SPF/DKIM setup |

*Cost alignment check:* Matches `founder/numbers.json` (`$39/mo` Month-4+ cloud reserve, `$1.25/mo` domain, `$0.18` gateway/unit). No CFO file edit required.

## 3. Staffing & Day-1 SOPs
- **Months 1–3 (Solo Founder):** Founder runs sales outreach, recruiter partnerships, and pilot onboarding (`~20–25 hrs/week`) at `$0` salary draw.
- **Month 4+ (At `>=600` paid seats):** Budgeted `$120/mo (~₹10,200/mo)` for part-time college onboarding / support assistant (`~15 hrs/week` Tier-2/3 student intern or ops coordinator) aligned with India intern/part-time stipends; confirm statutory compliance with local CA.

### Standard Operating Procedures (1-Page Runbooks)
- **SOP-1: 14-Day Free College Pilot Launch:** Verify TPO domain -> Generate unique `INST-CODE` in `/admin` (`seatLimit: 50`) -> Send 1-page student quickstart PDF -> Remind TPO to press **Exam Holiday Pause** if internal exams occur -> Day 14 export Readiness + `>=85%` Duplicate Report PDF -> Present Cohort Upgrade Invoice.
- **SOP-2: Duplicate Submission Escalation:** When `/institute` flags `>=85%` similarity across students, TPO/mentor reviews excerpt (already strips boilerplate/comments) before issuing warning; students can appeal via GitHub commit timestamps.
- **SOP-3: Semester Exam Pause:** College Admin toggles `Exam Holiday Pause` on `/institute` with exam name; all batch `missedTasks` freeze automatically until resumed.

## 4. Indian Registrations, Licences & Compliance Checklist (Confirm With CA — Not Legal Advice)
1. **Business Registration:** Udyam MSME Registration (free, [udyamregistration.gov.in](https://udyamregistration.gov.in)) + Sole Proprietorship / LLP / Pvt Ltd incorporation via [mca.gov.in](https://www.mca.gov.in).
2. **Taxation:** PAN + **GST Registration** (mandatory for inter-state SaaS/EdTech digital supplies in India depending on threshold/B2B billing — check [gst.gov.in](https://www.gst.gov.in) with a Chartered Accountant).
3. **Banking & Payments:** Current bank account + Razorpay merchant KYC (`website Terms, Privacy Policy, Refund/Cancellation Policy` — `/terms` and `/privacy` routes already live!).
4. **Data Protection:** Follow India DPDP Act student consent norms cleanly (minimal PII, encrypted DB at rest already implemented).

## 5. Risk Register (Top 10 Operational & Go-To-Market Risks)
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
