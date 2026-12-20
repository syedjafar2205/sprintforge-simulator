import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { PublicPageChrome } from "../../components/landing/PublicPageChrome";

export const metadata: Metadata = {
  title: "Refund & Cancellation Policy — RoleLoop",
  description:
    "Clear refund, duplicate-debit reversal, and non-auto-renewing one-time pass rules for RoleLoop plans (₹199/mo, ₹499/3mo, ₹1,199/yr via Razorpay Orders).",
};

const SUPPORT_EMAIL = "support@roleloop.in";

const SUPPORT_LINK = (
  <a
    href={`mailto:${SUPPORT_EMAIL}`}
    className="font-bold text-[var(--ink)] underline hover:text-[var(--accent)]"
  >
    {SUPPORT_EMAIL}
  </a>
);

interface LegalSection {
  id: string;
  num: string;
  title: string;
  body?: React.ReactNode[];
  bullets?: React.ReactNode[];
}

const REFUND_SECTIONS: LegalSection[] = [
  {
    id: "one-time-passes",
    num: "01",
    title: "One-Time Passes — No Auto-Renewal",
    body: [
      <>
        All paid RoleLoop student passes — <strong>₹199 / month</strong>,{" "}
        <strong>₹499 / 3 months</strong>, and <strong>₹1,199 / year</strong> — are billed as{" "}
        <strong>one-time Razorpay Orders</strong>. They do <strong>not</strong> auto-renew, and we
        do not store payment mandates or auto-debit your card, UPI handle, or bank account when a
        pass ends.
      </>,
      "Because there is no recurring subscription, there is nothing you need to cancel to avoid future charges. When your selected pass duration ends, paid access simply expires until you choose to purchase another pass.",
    ],
  },
  {
    id: "free-starter",
    num: "02",
    title: "5-Day Free Starter Trial Before Paying",
    body: [
      "Every new independent student account can activate a 5-day Free Starter trial (₹0, no card or UPI mandate required) to explore Project 1 and the basic Browser IDE before purchasing a paid pass.",
      "We encourage learners to test browser compatibility, workflow fit, and learning pace during the Free Starter window before paying.",
    ],
  },
  {
    id: "duplicate-failed",
    num: "03",
    title: "Duplicate or Failed Payment Debits",
    body: [
      "If a payment attempt fails during checkout (for example, due to a bank timeout, UPI interruption, or network drop) and an amount is temporarily debited without activating your RoleLoop pass, Razorpay and your issuing bank typically initiate an automatic reversal within 5–7 business days.",
      <>
        If a failed or duplicate debit has not reversed after 7 business days, email {SUPPORT_LINK}{" "}
        with your Razorpay Payment ID, registered RoleLoop email, and transaction date so we can
        verify the settlement status and assist immediately.
      </>,
    ],
  },
  {
    id: "billing-errors",
    num: "04",
    title: "Billing-Error Review (Within 7 Days)",
    bullets: [
      "Accidental duplicate orders placed for the same account within a short window will be reviewed and refunded in full once verified.",
      "If payment succeeded in Razorpay but your RoleLoop pass failed to activate, we will immediately activate the pass (or issue a full refund if you prefer not to keep it).",
      <>
        All billing-error refund requests must be submitted within{" "}
        <strong>7 calendar days</strong> of the transaction date by writing to {SUPPORT_LINK}.
      </>,
      "Approved refunds are always returned to the original payment method through Razorpay. Bank/UPI posting times are generally 5–7 business days after approval.",
    ],
  },
  {
    id: "non-refundable",
    num: "05",
    title: "Non-Refundable Used & Partial Access Periods",
    body: [
      "Because RoleLoop provides immediate digital access to projects, interactive visual tracks, automated Quality Gate grading, coding exams, and downloadable learning artifacts upon activation, partial or unused periods of an already-activated paid pass are generally non-refundable once accessed.",
      "However, if you experience a verified technical defect on RoleLoop's side that prevents core access and our team cannot resolve it within a reasonable window, we will review a prorated or full refund on a case-by-case basis.",
    ],
  },
  {
    id: "campus-licenses",
    num: "06",
    title: "Campus & Institutional Batch Licenses",
    body: [
      "College, university, and training-cohort batch licenses are governed by the billing, refund, and cancellation terms in the mutually executed institutional agreement or invoice issued to your organization.",
    ],
  },
  {
    id: "how-to-request",
    num: "07",
    title: "How to Request a Refund or Billing Review",
    bullets: [
      <>
        Send an email from your registered RoleLoop email address to {SUPPORT_LINK} with the
        subject line <strong>&ldquo;Billing / Refund Request&rdquo;</strong>.
      </>,
      "Include your Razorpay Order ID or Payment ID (found in your Razorpay payment receipt email), payment date, pass purchased (₹199/mo, ₹499/3mo, or ₹1,199/yr), and a brief description of the issue.",
      "Our support team acknowledges billing inquiries within 2 business days (IST) and keeps you updated until resolved.",
    ],
  },
];

export default function RefundPage() {
  return (
    <PublicPageChrome activePath="/refund">
      <div className="mx-auto max-w-[980px] px-4 sm:px-6 py-10 sm:py-14 space-y-8">
        <section className="rounded-[var(--r-lg)] border-2 border-[var(--ink)] bg-[var(--canvas)] p-6 sm:p-8 shadow-[var(--sh-lg)] space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center rounded-full border-2 border-[var(--ink)] bg-[var(--orange)] px-3 py-1 font-mono text-[10px] font-extrabold uppercase tracking-wider text-[var(--on-cat)]">
              Billing &amp; Refunds
            </span>
            <span className="font-mono text-xs font-bold text-[var(--ink-3)]">
              Last updated: December 2026
            </span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-[var(--ink)]">
            Refund &amp; Cancellation Policy
          </h1>
          <p className="text-sm sm:text-base font-medium text-[var(--ink-2)] leading-relaxed max-w-2xl">
            RoleLoop uses straightforward one-time Razorpay Orders with zero auto-renewals. Try our
            5-day Free Starter first, and know exactly how duplicate debits, billing errors, and
            refund requests are handled.
          </p>
        </section>

        {/* Quick At-a-Glance Summary */}
        <section
          aria-label="Billing summary"
          className="grid grid-cols-1 sm:grid-cols-3 gap-4"
        >
          <div className="rounded-[var(--r-lg)] border-2 border-[var(--ink)] bg-[var(--canvas)] p-4 shadow-[var(--sh-sm)] space-y-1">
            <p className="font-mono text-[10px] font-extrabold uppercase tracking-wider text-[var(--accent)]">
              Auto-Renewal
            </p>
            <p className="text-base font-extrabold text-[var(--ink)]">None (One-Time)</p>
            <p className="text-xs font-medium text-[var(--ink-2)] leading-snug">
              ₹199/mo, ₹499/3mo, and ₹1,199/yr passes expire naturally with zero recurring charges.
            </p>
          </div>
          <div className="rounded-[var(--r-lg)] border-2 border-[var(--ink)] bg-[var(--canvas)] p-4 shadow-[var(--sh-sm)] space-y-1">
            <p className="font-mono text-[10px] font-extrabold uppercase tracking-wider text-[var(--accent)]">
              Try Before Paying
            </p>
            <p className="text-base font-extrabold text-[var(--ink)]">5-Day Free Starter</p>
            <p className="text-xs font-medium text-[var(--ink-2)] leading-snug">
              Explore Project 1 and the basic Browser IDE at ₹0 before buying any paid pass.
            </p>
          </div>
          <div className="rounded-[var(--r-lg)] border-2 border-[var(--ink)] bg-[var(--canvas)] p-4 shadow-[var(--sh-sm)] space-y-1">
            <p className="font-mono text-[10px] font-extrabold uppercase tracking-wider text-[var(--accent)]">
              Reversal Window
            </p>
            <p className="text-base font-extrabold text-[var(--ink)]">5–7 Business Days</p>
            <p className="text-xs font-medium text-[var(--ink-2)] leading-snug">
              Typical auto-reversal timeline for failed/duplicate Razorpay debits via your bank.
            </p>
          </div>
        </section>

        {/* Table of Contents */}
        <nav
          aria-label="Refund Policy Sections"
          className="rounded-[var(--r-lg)] border border-[var(--line-mid)] bg-[var(--paper-2)] p-4 sm:p-5"
        >
          <p className="font-mono text-[10px] font-extrabold uppercase tracking-wider text-[var(--ink-3)] mb-2.5">
            Table of Contents
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs font-bold">
            {REFUND_SECTIONS.map((s) => (
              <a
                key={s.id}
                href={`#${s.id}`}
                className="flex items-center gap-2 rounded-[var(--r-sm)] px-2.5 py-1.5 text-[var(--ink-2)] hover:text-[var(--ink)] hover:bg-[var(--paper)] transition-colors no-underline"
              >
                <span className="font-mono text-[10px] text-[var(--accent)]">{s.num}</span>
                <span>{s.title}</span>
              </a>
            ))}
          </div>
        </nav>

        {/* Full Clauses */}
        <article className="rounded-[var(--r-lg)] border-2 border-[var(--ink)] bg-[var(--canvas)] divide-y divide-[var(--line-soft)] shadow-[var(--sh-sm)]">
          {REFUND_SECTIONS.map((section) => (
            <section
              key={section.id}
              id={section.id}
              className="p-6 sm:p-8 scroll-mt-24 space-y-3"
            >
              <div className="flex items-center gap-2.5">
                <span className="font-mono text-xs font-extrabold rounded-[var(--r-sm)] border border-[var(--line-mid)] bg-[var(--paper-2)] px-2 py-0.5 text-[var(--ink-2)]">
                  {section.num}
                </span>
                <h2 className="text-lg sm:text-xl font-extrabold text-[var(--ink)]">
                  {section.title}
                </h2>
              </div>

              {section.body?.map((para, i) => (
                <p
                  key={i}
                  className="text-sm font-medium text-[var(--ink-2)] leading-relaxed"
                >
                  {para}
                </p>
              ))}

              {section.bullets && (
                <ul className="space-y-2 pt-1 text-sm font-medium text-[var(--ink-2)] list-disc pl-5 leading-relaxed">
                  {section.bullets.map((bullet, i) => (
                    <li key={i}>{bullet}</li>
                  ))}
                </ul>
              )}
            </section>
          ))}
        </article>

        {/* Footer Action Bar */}
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-[var(--r-lg)] border border-[var(--line-mid)] bg-[var(--paper-2)] p-5">
          <div className="text-xs font-medium text-[var(--ink-2)]">
            Also review our{" "}
            <Link href="/terms" className="font-bold text-[var(--ink)] underline">
              Terms of Service
            </Link>
            ,{" "}
            <Link href="/privacy" className="font-bold text-[var(--ink)] underline">
              Privacy Policy
            </Link>
            , and{" "}
            <Link href="/cookies" className="font-bold text-[var(--ink)] underline">
              Cookie Policy
            </Link>
            .
          </div>
          <a
            href={`mailto:${SUPPORT_EMAIL}?subject=Billing%20%2F%20Refund%20Request`}
            className="btn btn-primary press text-xs font-extrabold no-underline"
          >
            Email Billing Support &rarr;
          </a>
        </div>
      </div>
    </PublicPageChrome>
  );
}
