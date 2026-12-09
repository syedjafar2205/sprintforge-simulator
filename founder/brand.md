# RoleLoop — Brand Identity & Trust Brief (`founder-brand`)

## 1. Name & Critical Trust Fix
- **Current Name:** **RoleLoop** — Strong, memorable, works cleanly at `32px` icon size (`RL` loop glyph), avoids borrowing or infringing any competitor name (`iamneo`, `Superset`, `Pod.ai`, `Forage`, `Crio`, `Unstop`, `LeetCode`).
- **Immediate Brand Blocker Discovered by Consumer Panel:** **`roleloop.vercel.app` killed buyer trust across `P001`, `P003`, and `P008`** (`"not paying upfront for a new vercel.app site"`). A custom domain (`roleloop.in` or `getroleloop.com`) is a Day-1 non-negotiable launch dependency, not an optional nice-to-have.
- **Alternative Brand Names (if custom domain/trademark conflicts arise):** `SprintProof`, `CohortLoop`, `RoleCraft`, `ProofSprint`, `BatchForge`, `VerifyStack`, `SprintLedger`, `DevCohort`, `HireSprint`, `CampusSprint`.
- **Checks the Founder Must Finish Before Registering (Not Legal Advice):**
  - *India Trademark Public Search (`ipindiaonline.gov.in`):* Check Wordmark **"RoleLoop"** under **Class 9** (downloadable/hosted software), **Class 41** (education/training services), and **Class 42** (SaaS platforms). Also check USPTO (`tmsearch.uspto.gov`) if expanding globally.
  - *Domains & Handles:* Verify live availability via registrar for `roleloop.in`, `roleloop.co`, `roleloop.dev`, `getroleloop.com`, and matching LinkedIn / GitHub / X / YouTube `@roleloop` or `@roleloop_in` before printing materials. Only a trademark attorney can clear final registration.

## 2. Promise, Taglines & Brand Voice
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

## 3. Visual System Brief (Matches Existing Jellykit Design Tokens)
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
