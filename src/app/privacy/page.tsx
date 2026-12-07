import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { PublicPageChrome } from "../../components/landing/PublicPageChrome";

export const metadata: Metadata = {
  title: "Privacy Policy — RoleLoop",
  description:
    "How RoleLoop collects, uses, secures, and minimizes student, campus, and recruiter portfolio data.",
};

const PRIVACY_SECTIONS = [
  {
    id: "collect",
    num: "01",
    title: "Information We Collect",
    subsections: [
      {
        heading: "Student Account & Verification Information",
        text: "When you register on RoleLoop, we collect your name, username handle, verified email address, password hash (scrypt salted digest), college/organization label, academic department, graduation year, and optional public GitHub handle.",
      },
      {
        heading: "Learning, Code & Workspace Telemetry",
        text: "To power the 14-role engineering workflow and generate verifiable proof of work, we store sprint task completions, Quality Gate verdicts, automated exam scores, standup replies, SQL/code playground edits, and integrity timestamps (such as workspace tab focus events during evaluated coding assessments).",
      },
      {
        heading: "Campus & Recruiter Portal Data",
        text: "When college placement coordinators issue batch access codes or review cohorts, we record authorized faculty emails, batch identifiers, and student shortlist readiness metrics.",
      },
      {
        heading: "Payment & Subscription Metadata",
        text: "We store your active plan status (Pending, Free Trial with exact 5-day expiry timestamp, RoleLoop Pro, or Campus Batch), payment gateway order IDs, payment transaction verification status, and billing dates. RoleLoop never sees or stores raw credit card numbers, CVVs, or UPI PINs.",
      },
    ],
  },
  {
    id: "use",
    num: "02",
    title: "How We Use Your Information",
    bullets: [
      "Deliver personalized sprint tasks, automated code checks, and progression across Project 1 through Project 100.",
      "Send transactional 6-digit email OTP verification codes and password-reset confirmations.",
      "Enforce plan entitlements and prevent duplicate ₹0 trial abuse across accounts.",
      "Calculate RoleLoop Readiness Scores and ATS recruiter skill summaries for students who share or opt into campus recruiter shortlists.",
      "Diagnose platform errors, defend against unauthorized access attempts, and maintain uptime.",
    ],
  },
  {
    id: "sharing",
    num: "03",
    title: "Sharing, Disclosure & Zero Data Selling",
    body: [
      "RoleLoop does NOT sell, rent, or trade student profiles or learning records to data brokers or advertising networks.",
      "We share limited operational data solely with infrastructure providers essential to delivering RoleLoop: managed database storage, transactional email relays, serverless edge hosting, and our PCI-DSS compliant payment checkout partner strictly to process RoleLoop Pro subscriptions.",
      "Public portfolio views (/portfolio/<handle>) and campus recruiter boards (/recruiter/<batch>) expose only verified learning proofs and student portfolio identifiers configured for showcase.",
    ],
  },
  {
    id: "security",
    num: "04",
    title: "Encryption & Security Safeguards",
    bullets: [
      "Authenticated sessions are sealed inside AES-256-GCM encrypted, HttpOnly, SameSite=Lax cookies verified at both the edge and API layers.",
      "Passwords are never stored in plaintext; every credential uses cryptographically salted scrypt key derivation and timing-safe comparisons.",
      "All production traffic is enforced over HTTPS/TLS with strict Content-Security-Policy, CSRF origin verification, and frame-ancestors protection.",
      "Database access uses strictly parameterized queries with isolated access controls for admin and mentor review endpoints.",
    ],
  },
  {
    id: "retention",
    num: "05",
    title: "Data Retention & Deletion Rights",
    body: [
      "OTP verification codes automatically expire within minutes and cannot be reused after verification.",
      "We retain your learning progress and verified portfolio history while your account remains active. You can request a full export or permanent deletion of your student account and personal records at any time by writing to support@roleloop.in from your registered email.",
    ],
  },
  {
    id: "cookies",
    num: "06",
    title: "Cookies & Browser Storage",
    body: [
      "RoleLoop uses strictly necessary functional cookies (roleloop_session) to maintain your authenticated workspace and billing tier, plus lightweight browser storage for theme preference (light/dark) and in-progress editor buffers. We do not deploy third-party ad-tracking cookies.",
    ],
  },
  {
    id: "minors",
    num: "07",
    title: "Age Requirements & Campus Cohorts",
    body: [
      "RoleLoop is designed for learners aged 16 and older, undergraduate engineering students, and bootcamp cohorts. If we learn personal information was submitted by an underage child without required guardian or institutional consent, we promptly delete it upon notification.",
    ],
  },
  {
    id: "contact",
    num: "08",
    title: "Contact & Policy Updates",
    body: [
      "If we update this Privacy Policy materially, we will update the date at the top of this page and notify registered users where required. Reach our privacy team anytime at support@roleloop.in.",
    ],
  },
];

export default function PrivacyPage() {
  return (
    <PublicPageChrome activePath="/privacy">
      <div className="mx-auto max-w-[980px] px-4 sm:px-6 py-10 sm:py-14 space-y-8">
        <section className="rounded-[var(--r-lg)] border-2 border-[var(--ink)] bg-[var(--canvas)] p-6 sm:p-8 shadow-[var(--sh-lg)] space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center rounded-full border-2 border-[var(--ink)] bg-[var(--mint)] px-3 py-1 font-mono text-[10px] font-extrabold uppercase tracking-wider text-[var(--ink)]">
              Privacy &amp; Data Protection
            </span>
            <span className="font-mono text-xs font-bold text-[var(--ink-3)]">
              Last updated: December 2026
            </span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-[var(--ink)]">
            Privacy Policy
          </h1>
          <p className="text-sm sm:text-base font-medium text-[var(--ink-2)] leading-relaxed max-w-2xl">
            RoleLoop collects only the minimum student, verification, and learning data needed to
            run realistic engineering sprints and protect verified recruiter portfolios.
          </p>
        </section>

        <article className="rounded-[var(--r-lg)] border-2 border-[var(--ink)] bg-[var(--canvas)] divide-y divide-[var(--line-soft)] shadow-[var(--sh-sm)]">
          {PRIVACY_SECTIONS.map((section) => (
            <section
              key={section.id}
              id={section.id}
              className="p-6 sm:p-8 scroll-mt-24 space-y-3.5"
            >
              <div className="flex items-center gap-2.5">
                <span className="font-mono text-xs font-extrabold rounded-[var(--r-sm)] border border-[var(--line-mid)] bg-[var(--paper-2)] px-2 py-0.5 text-[var(--ink-2)]">
                  {section.num}
                </span>
                <h2 className="text-lg sm:text-xl font-extrabold text-[var(--ink)]">
                  {section.title}
                </h2>
              </div>

              {section.subsections && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
                  {section.subsections.map((sub) => (
                    <div
                      key={sub.heading}
                      className="rounded-[var(--r)] border border-[var(--line-soft)] bg-[var(--paper)] p-4 space-y-1.5"
                    >
                      <h3 className="text-xs font-extrabold uppercase tracking-wide text-[var(--ink)]">
                        {sub.heading}
                      </h3>
                      <p className="text-xs sm:text-[13px] font-medium text-[var(--ink-2)] leading-relaxed">
                        {sub.text}
                      </p>
                    </div>
                  ))}
                </div>
              )}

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

        <div className="flex flex-wrap items-center justify-between gap-4 rounded-[var(--r-lg)] border border-[var(--line-mid)] bg-[var(--paper-2)] p-5">
          <div className="text-xs font-medium text-[var(--ink-2)]">
            Review our security architecture on our{" "}
            <Link href="/security" className="font-bold text-[var(--ink)] underline">
              Security page
            </Link>{" "}
            or inspect our{" "}
            <Link href="/terms" className="font-bold text-[var(--ink)] underline">
              Terms of Service
            </Link>
            .
          </div>
          <Link href="/contact" className="btn btn-primary press text-xs font-extrabold no-underline">
            Privacy Request &rarr;
          </Link>
        </div>
      </div>
    </PublicPageChrome>
  );
}
