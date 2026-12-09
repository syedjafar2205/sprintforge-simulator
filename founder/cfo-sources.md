# CFO Assumptions & Sources (`founder/numbers.json`)

*All figures in USD (`1 USD ≈ ₹85 INR`) to stay consistent with `unit_economics.py` and `van_westendorp.py`. Clearly labeled as verified public pricing vs founder-constrained estimates. Not financial, tax, or legal advice — confirm Indian GST / Razorpay merchant fees / income tax rules with a Chartered Accountant before billing.*

1. **Unit Price (`$5.00 / annual student seat` ≈ ₹425/yr):** Sits directly at the Van Westendorp Indifference Price Point (`$4.98 IPP` from v2 panel `founder/pricing-curve.md`, `OPP $3.03`, `PMC $2.02`).
2. **Variable Cost (`$0.50 / seat-year`, `$4.50` or `90%` contribution margin):**
   - Payment gateway (`$0.18`): Estimate based on Razorpay standard domestic India fee `~2%` + GST (`~$0.12`) plus international/invoice settlement buffer ([razorpay.com/pricing](https://razorpay.com/pricing/)).
   - Refund / Activation Guarantee reserve (`$0.25`): `5%` reserve modeled to cover the **30-Day Cohort Activation Guarantee** (`founder/offer.md`).
   - Postgres row & connection overage (`$0.07`): Conservative per-seat allowance above Neon free tier (`0.5 GB` storage, `UNNEST` Hash-Diff already minimizes writes).
3. **Fixed Monthly Costs (`$175.25 / month` blended operating baseline):**
   - Custom domain (`$1.25/mo`): `~$15/yr` amortized (`roleloop.in` / `.com`). *(Note: buyer panel flagged `.vercel.app` as a major trust killer.)*
   - Cloud scale-up buffer (`$39.00/mo`): Vercel Pro (`$20/mo` published, [vercel.com/pricing](https://vercel.com/pricing)) + Neon Launch (`$19/mo` published, [neon.tech/pricing](https://neon.tech/pricing)). **Note:** In Months 1–3 (`<1,500` students), actual cloud spend is **`$0/month`**! Modeled across Year 1 so the margin doesn't look artificially free once college cohorts scale past 1,500 accounts.
   - Outreach tools (`$15.00/mo`): Estimate for Google Workspace / domain email (`~$7/mo`) + phone outreach/WhatsApp Business data.
   - Part-time support / onboarding buffer (`$120.00/mo`): Conservative estimate (`~₹10,000/mo`) for onboarding & support help once multiple colleges run simultaneously (founder currently works for `$0` draw in Months 1–3).
4. **Startup Spend (`$60.00` ≈ ₹5,100 INR):** Fits cleanly inside the user's stated `₹0–₹5,000` bootstrapped launch budget (`~$25` custom domain + `$35` pilot materials).
5. **Ramp Sanity-Check Against Panel Results:**
   - Month 1 = `0 seats/day` (**Free-only 14-day pilot cohorts + recruiter seeding**, directly reflecting our `0/20` cold-purchase panel score).
   - Months 2–3 = `3–5 seats/day` (`90–150 paid seats/mo`, equivalent to ~1–2 small college department pilots converting at 50–150 seats).
   - Steady state `plan_per_day = 20 seats/day` (`~600 seats/month`, e.g., 2–3 Tier-2/3 college batch renewals per month across Year 1 = `5,370 total paid seats/year`, well within `capacity_per_day = 500` software throughput).
