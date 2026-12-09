# Unit economics: RoleLoop (B2B Campus Cohort Standard + Solo Pro)

## The CFO's Note (Plain Words)
- **The margin:** **84% operating margin** at planned steady-state (`20` paid seats/day = `600/mo`), earning **`$4.50` contribution (`90%`)** on every `$5.00` annual student seat after gateway fees (`$0.18`), a `5%` guarantee reserve (`$0.25`), and scaled Postgres overhead (`$0.07`).
- **The line to watch:** **Cohort conversion volume (ramp)** is the single biggest driver — at `50%` lower volume (`--volume 0.5`), Year 1 operating profit drops from **`$22,062`** to **`$9,980`**, pushing break-even payback from Month 3 to Month 4. Note also that our board condition to test `$3.50/student/year` (`500+` bulk) still earns **`77%` margin (`$14,007` Year 1 profit)** at plan volume.
- **Cash needed before it pays for itself:** **`$235`** total (`$60` domain/launch print startup + Month 1 free-pilot `$175` fixed reserve). Note: Actual Month 1 cloud infrastructure bill is **`$0`** below `~1,500` active students, so true out-of-pocket Month 1 cash burn can stay inside the founder's `₹5,000 (~$60)` budget if onboarding support stays founder-run until first college invoices clear.
- **Three ways to improve margin:**
  1. Keep `<1,500` pilot students on `$0` Vercel Hobby + Neon Free during Months 1–3 (`saves $117` early fixed spend).
  2. Batch-sell `500+` seat department renewals instead of solo B2C upgrades (`cuts gateway & onboarding cost per seat`, preserving `77%+` margin even at `$3.50/seat`).
  3. Require a **50-student 14-day pilot milestone** before full cohort billing rather than cash refunds on un-started seats (`protects the 5% refund reserve`).
- **Board money conditions check:** Free-tier scale limit (`~1,500+`) and paid Month 4 cloud step-up (`$39/mo`) are built directly into fixed costs; GST, Indian corporate entity registration, and Razorpay tax withholding should be verified with an Indian Chartered Accountant before issuing paid invoices (not financial, tax, or legal advice).

Every number below comes from the input file (`founder/numbers.json`). Nothing is looked up or guessed.

## One annual student seat

| line | per annual student seat |
| --- | ---: |
| Price | $5.00 |
| Razorpay / Stripe gateway fee (~2.5% + fixed allocation) | -$0.18 |
| Guarantee / refund reserve (5% allowance) | -$0.25 |
| Postgres storage & pooled compute overage (est. above free tier) | -$0.07 |
| **Contribution** (what each annual student seat leaves to pay the fixed costs) | **$4.50** (90%) |

## The margin that matters

Fixed costs: $175 a month (Custom domain + email DNS amortization (est. $15/yr) $1, Vercel Pro + Neon Launch Postgres (est. from Month 4 scale-up) $39, TPO outreach & batch onboarding comms (est. SIM/WhatsApp/workspace tools) $15, Part-time cohort onboarding / support contractor allocation (est. founder ops buffer) $120).

- **Break-even: 2 annual student seats a day.** Below that you lose money every month.
- **Profit margin at your plan** (20 a day): **84%** of every sale, after every cost.
- Capacity: 500 a day.

## Year 1, month by month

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

## What if

| scenario | margin at plan | break-even a day | year 1 profit |
| --- | ---: | ---: | ---: |
| Base plan | 84% | 2 | $22,062 |
| Price -10% | 82% | 2 | $19,377 |
| Volume -20% | 83% | 2 | $17,229 |
| Unit costs +15% | 83% | 2 | $21,659 |

No red flags in these numbers. They are only as good as the inputs: check every cost against a real quote.
