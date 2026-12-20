import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { PublicPageChrome } from "../../components/landing/PublicPageChrome";

export const metadata: Metadata = {
  title: "Privacy Policy — RoleLoop",
  description:
    "How RoleLoop collects, uses, secures, and minimizes student, campus, and recruiter portfolio data.",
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

interface PrivacySection {
  id: string;
  num: string;
  title: string;
  subsections?: { heading: string; text: React.ReactNode }[];
  body?: React.ReactNode[];
  bullets?: React.ReactNode[];
}

const PRIVACY_SECTIONS: PrivacySection[] = [
  {
    id: "collect",
    num: "01",
    title: "Information We Collect",
    subsections: [
      {
        heading: "Student Account & Verification Information",
        text: "When you register on RoleLoop, we collect your name, RoleLoop username handle, verified email address, password hash (scrypt salted digest), college/organization label, academic department, and graduation year. If you choose optional Google or GitHub OAuth sign-in, we receive basic profile details (name, email, provider ID) authorized by you.",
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
        heading: "Payment & Pass Metadata",
        text: "We store your active plan status (Pending, Free Trial with exact 5-day expiry timestamp, paid RoleLoop Pro one-time pass, or Campus Batch), Razorpay order IDs, payment verification status, and billing dates. RoleLoop never sees or stores raw credit card numbers, CVVs, or UPI PINs.",
      },
    ],
  },
  {
    id: "byok",
    num: "02",
    title: "Personal BYOK AI Keys",
    body: [
      "RoleLoop lets students optionally connect their own Bring-Your-Own-Key (BYOK) API keys for Google Gemini, NVIDIA NIM, Groq, OpenRouter, or OpenAI to power in-workspace AI guidance and RoleLoop AI Studio.",
    ],
    bullets: [
      "Every BYOK key is encrypted at rest using AES-256-GCM before storage and is strictly isolated per student account.",
      "Stored keys are never returned in plaintext to the browser, API responses, logs, or other users after saving.",
      "When you ask an AI question using your connected key, RoleLoop decrypts it transiently in memory solely to forward your request to your chosen AI provider (Google Gemini, NVIDIA NIM, Groq, OpenRouter, or OpenAI).",
      "RoleLoop does not share your personal API key across accounts or use it for background training. You can replace or permanently remove your key anytime from your settings.",
    ],
  },
  {
    id: "use",
    num: "03",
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
    id: "processors",
    num: "04",
    title: "Third-Party Processors & Zero Data Selling",
    body: [
      "RoleLoop does NOT sell, rent, or trade student profiles or learning records to data brokers or advertising networks.",
      "We share limited operational data solely with the infrastructure processors required to operate RoleLoop:",
    ],
    bullets: [
      <>
        <strong>Razorpay</strong> — PCI-DSS compliant payment checkout for one-time student passes
        (₹199/mo, ₹499/3mo, ₹1,199/yr). See our{" "}
        <Link href="/refund" className="font-bold text-[var(--ink)] underline hover:text-[var(--accent)]">
          Refund &amp; Cancellation Policy
        </Link>
        .
      </>,
      <>
        <strong>Resend / Brevo / SMTP Email Relay</strong> — Transactional delivery (with automatic
        failover) of 6-digit OTP verification codes, password resets, and critical account notices.
      </>,
      <>
        <strong>jsDelivr CDN</strong> — Serves open-source browser WebAssembly runtimes (Pyodide,
        PGlite, esbuild, and sql.js) so code runs locally inside your browser sandbox.
      </>,
      <>
        <strong>PostgreSQL Database Host</strong> — Managed relational database storing encrypted
        credentials, learning progress, and verified portfolio records.
      </>,
      <>
        <strong>Google / GitHub OAuth (Optional)</strong> — Used only when you choose to sign in
        via Google or GitHub instead of email and password.
      </>,
      <>
        <strong>Self-Hosted Typography</strong> — Web fonts (<code>Inter</code> and{" "}
        <code>JetBrains Mono</code>) are bundled directly at build time via{" "}
        <code>next/font/google</code> so browsers do not ping external Google Fonts servers at
        runtime.
      </>,
      "Public portfolio views (/portfolio/<handle>) and campus recruiter boards (/recruiter/<batch>) expose only verified learning proofs and student portfolio identifiers configured for showcase.",
    ],
  },
  {
    id: "security",
    num: "05",
    title: "Encryption & Security Safeguards",
    bullets: [
      "Authenticated sessions are sealed inside AES-256-GCM encrypted, HttpOnly, SameSite=Lax cookies verified at both the edge and API layers.",
      "Passwords are never stored in plaintext; every credential uses cryptographically salted scrypt key derivation and timing-safe comparisons.",
      "Optional BYOK AI keys are encrypted with AES-256-GCM at rest and strictly scoped per account.",
      "All production traffic is enforced over HTTPS/TLS with strict Content-Security-Policy, CSRF origin verification, and frame-ancestors protection.",
      "Database access uses strictly parameterized queries with isolated access controls for admin and mentor review endpoints.",
    ],
  },
  {
    id: "retention",
    num: "06",
    title: "Data Retention Windows",
    bullets: [
      "OTP verification codes automatically expire within minutes and cannot be reused after verification.",
      "Active account data, learning progress, and verified portfolio records are retained while your account remains active.",
      "After you submit an account deletion request, personal data and learning records are permanently purged from active systems within 30 calendar days, except tax, invoicing, and Razorpay payment records that must be retained to satisfy legally mandated Indian accounting and tax obligations.",
    ],
  },
  {
    id: "rights-export-delete",
    num: "07",
    title: "Self-Service Data Export & Account Deletion",
    body: [
      <>
        You can download a copy of your account data or permanently delete your account directly
        using self-service controls inside the RoleLoop app: open the{" "}
        <strong>RoleLoop menu &rarr; Privacy &amp; Data</strong>.
      </>,
      <>
        If you cannot access your account or need manual assistance with a data export, correction,
        or deletion request, email {SUPPORT_LINK} from your registered email address.
      </>,
    ],
  },
  {
    id: "cookies",
    num: "08",
    title: "Cookies & Browser Storage",
    body: [
      <>
        RoleLoop uses strictly necessary functional cookies (<code>roleloop_session</code>) to
        maintain your authenticated workspace and billing tier, plus lightweight{" "}
        <code>localStorage</code> keys for theme preference, sidebar state, floating guide
        position, cookie notice dismissal, and session hygiene. We do not deploy third-party
        ad-tracking cookies. Read the exact key-by-key breakdown on our{" "}
        <Link href="/cookies" className="font-bold text-[var(--ink)] underline hover:text-[var(--accent)]">
          Cookie &amp; Browser Storage Policy
        </Link>
        .
      </>,
    ],
  },
  {
    id: "minors",
    num: "09",
    title: "Age Requirements & Campus Cohorts",
    body: [
      "RoleLoop is intended for learners aged 18 and older, or learners aged 16–17 accessing the platform with verifiable parent/guardian consent or through an authorized college, university, or training institution. If we learn personal information was submitted by an underage child without required consent, we promptly delete it upon notification.",
    ],
  },
  {
    id: "dpdp-grievance",
    num: "10",
    title: "India DPDP Act 2023, IT Rules 2021 & Grievance Officer",
    body: [
      "In alignment with India's Digital Personal Data Protection Act, 2023 (DPDP Act) and the Information Technology (Intermediary Guidelines and Digital Media Ethics Code) Rules, 2021, eligible users have the right to:",
    ],
    bullets: [
      "Access a summary of personal data processed by RoleLoop and export your records.",
      "Request correction, completion, or updating of inaccurate personal information.",
      "Withdraw consent or request permanent erasure of your personal data (subject to statutory billing retention).",
      "Nominate another individual to exercise your data rights in accordance with applicable law, or raise a grievance with our Grievance Officer.",
      <>
        <strong>Grievance Officer &amp; Entity Contact:</strong> RoleLoop (India). For privacy
        requests, DPDP rights inquiries, or grievances, contact our Grievance Officer at{" "}
        {SUPPORT_LINK}. Inquiries are acknowledged within <strong>24–48 business hours (IST)</strong>{" "}
        and resolved within statutory timelines (up to 30 days where applicable).
      </>,
    ],
  },
  {
    id: "contact",
    num: "11",
    title: "Contact & Policy Updates",
    body: [
      <>
        If we update this Privacy Policy materially, we will update the date at the top of this page
        and notify registered users where required. Reach our privacy team anytime at{" "}
        {SUPPORT_LINK}.
      </>,
    ],
  },
];

export default function PrivacyPage() {
  return (
    <PublicPageChrome activePath="/privacy">
      <div className="mx-auto max-w-[980px] px-4 sm:px-6 py-10 sm:py-14 space-y-8">
        <section className="rounded-[var(--r-lg)] border-2 border-[var(--ink)] bg-[var(--canvas)] p-6 sm:p-8 shadow-[var(--sh-lg)] space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center rounded-full border-2 border-[var(--ink)] bg-[var(--mint)] px-3 py-1 font-mono text-[10px] font-extrabold uppercase tracking-wider text-[var(--on-cat)]">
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
            Review our{" "}
            <Link href="/cookies" className="font-bold text-[var(--ink)] underline">
              Cookie Policy
            </Link>
            ,{" "}
            <Link href="/refund" className="font-bold text-[var(--ink)] underline">
              Refund Policy
            </Link>
            ,{" "}
            <Link href="/security" className="font-bold text-[var(--ink)] underline">
              Security page
            </Link>
            , or{" "}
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
