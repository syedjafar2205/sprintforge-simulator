import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { PublicPageChrome } from "../../components/landing/PublicPageChrome";

export const metadata: Metadata = {
  title: "Terms of Service — RoleLoop",
  description:
    "Terms of Service governing access to the RoleLoop engineering company simulator, Visual Learning Hub, Coding Playground, and billing plans.",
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

interface TermsSection {
  id: string;
  num: string;
  title: string;
  body?: React.ReactNode[];
  bullets?: React.ReactNode[];
}

const TERMS_SECTIONS: TermsSection[] = [
  {
    id: "services",
    num: "01",
    title: "The RoleLoop Services",
    body: [
      "RoleLoop operates an interactive software engineering workplace simulator, multi-track Visual Learning Studio, browser-based Coding Playground, Company Tools Lab, automated Quality Gate audits, and verified portfolio hosting at roleloop.in (collectively, the \"Services\").",
      "The Services allow students, independent learners, campus cohorts, and placement teams to experience cross-functional software delivery across 14 simulated roles and structured projects.",
    ],
  },
  {
    id: "accounts",
    num: "02",
    title: "Eligibility & Accounts",
    body: [
      "Under India's Digital Personal Data Protection Act, 2023 (DPDP Act), you must be at least 18 years old — or aged 16–17 with verifiable parent/guardian consent or through an authorized college, university, or training institution — to register an account. By creating an account, you confirm that your name, email address, academic details, and billing selections are truthful and accurate.",
      "You are responsible for maintaining the confidentiality of your password, email OTP codes, and encrypted login sessions. Account sharing, multi-account creation to extend free-trial limits, or automated account farming is strictly prohibited and may result in immediate termination.",
    ],
  },
  {
    id: "your-data",
    num: "03",
    title: "Your Submissions & Code Ownership",
    body: [
      "You retain ownership of original source code, pull-request justifications, SQL solutions, architecture notes, and standup artifacts you author inside RoleLoop (\"User Work\").",
      "To operate automated Quality Gate grading, display progress in your workspace, and generate shareable recruiter portfolio pages when you opt in or publish your portfolio link, you grant RoleLoop a worldwide, royalty-free license to host, execute, index, and display your User Work strictly within the scope of providing the Services.",
    ],
  },
  {
    id: "acceptable-use",
    num: "04",
    title: "Acceptable Use & Academic Integrity",
    bullets: [
      "Do not probe, bypass, or manipulate trial limits, Edge route guards, payment verification checks, or sandboxed browser runtimes.",
      "Do not submit abusive scripts, denial-of-service loops, malicious SQL/shell payloads, or unauthorized scraping tools against any RoleLoop route or compiler worker.",
      "Do not falsify verified completion metrics, manipulate audit logs, or claim simulated demo environments as real employment relationships.",
      "Do not distribute paid curriculum assets, exam questions, or automated grading answers in bulk outside authorized classroom use.",
    ],
  },
  {
    id: "simulation-tools",
    num: "05",
    title: "Simulated Workspaces & Demo Tooling",
    body: [
      "Inside RoleLoop's workplace simulation and Company Tools Lab, learners interact with RoleLoop's own educational sandbox tools (RoleLoop Sprint Board, RoleLoop UI Spec, RoleLoop PR Gate, SQL Lab, API Sandbox, Bug Monitor, and Copy Studio). These sandboxes exist strictly to teach industry workflows.",
      "Automated test verdicts, Super Hints, Quality Gate approvals, and mock interview scoring provide structured educational feedback and do not constitute formal academic credit or an employment guarantee.",
    ],
  },
  {
    id: "pricing-billing",
    num: "06",
    title: "Billing Gate, 5-Day Trial & One-Time Passes",
    bullets: [
      "Mandatory Plan Selection: Every newly registered independent student must choose a plan on the billing screen immediately after account creation before unlocking workspace tools.",
      "Free Starter (5-Day Trial): Eligible once per student account. Grants strictly scoped access to Project 1 and the basic Browser IDE for 5 calendar days from activation. Visual Learning tracks, Coding Exams, Interview Question Bank, Company Tools Lab, and Projects 2–125 (including AI Live Labs #101–#125) remain locked until upgraded.",
      "Expiry Rule: When the 5-day trial window ends, workspace and API access is automatically paused until a paid RoleLoop pass is completed; accounts cannot re-claim the ₹0 starter tier.",
      "RoleLoop Pro Passes: Billed via Razorpay Orders (PCI-DSS compliant checkout) at the active plan rate — currently ₹199/mo, ₹499/3mo, or ₹1,199/yr — with immediate activation upon payment verification.",
      <>
        No Auto-Renewal &amp; Refunds: <strong>One-time payment — does not auto-renew; access expires at the end of your selected pass.</strong>{" "}
        For duplicate debits, billing-error reviews, and campus agreements, see our{" "}
        <Link href="/refund" className="font-bold text-[var(--ink)] underline hover:text-[var(--accent)]">
          Refund &amp; Cancellation Policy
        </Link>
        . Institutional batch licenses follow mutually executed campus agreements.
      </>,
    ],
  },
  {
    id: "availability",
    num: "07",
    title: "Service Availability & Evolving Curriculum",
    body: [
      "We strive to keep RoleLoop fast and reliably available across web browsers, though scheduled maintenance, third-party hosting maintenance, or sandbox updates may occur periodically.",
      "We reserve the right to update coding lessons, project tracks, Quality Gate rules, and user interface components to continuously improve educational clarity.",
    ],
  },
  {
    id: "liability",
    num: "08",
    title: "Disclaimer & Limitation of Liability",
    body: [
      "To the maximum extent permitted by applicable law, RoleLoop provides the Services \"as is\" and \"as available\" without warranties of uninterrupted service or fitness for a particular placement outcome.",
      "Neither RoleLoop nor its team shall be liable for any indirect, incidental, special, consequential, or punitive damages, or loss of data or profits. RoleLoop's aggregate liability arising out of or relating to the Services will not exceed the total fees paid by you to RoleLoop during the three (3) months immediately preceding the claim.",
    ],
  },
  {
    id: "governing-law",
    num: "09",
    title: "Governing Law & Jurisdiction",
    body: [
      "These Terms of Service and any disputes arising out of or related to your use of RoleLoop are governed by and construed in accordance with the laws of India, without regard to conflict-of-law principles. Subject to applicable consumer protection laws, courts in India shall have jurisdiction over disputes arising under these Terms.",
    ],
  },
  {
    id: "changes",
    num: "10",
    title: "Termination & Changes to These Terms",
    body: [
      "We may suspend or terminate access if these Terms, academic integrity rules, or billing security controls are violated. Sections covering ownership, limitation of liability, governing law, and dispute resolution survive termination.",
      "If we revise these Terms materially, we will update the date at the top of this page and notify registered users where appropriate.",
    ],
  },
  {
    id: "contact",
    num: "11",
    title: "Entity Details, Grievance Officer & Legal Notices",
    body: [
      <>
        <strong>Operator:</strong> RoleLoop (India). For billing clarifications, legal notices,
        privacy grievances, or institutional contract inquiries, contact our team and Grievance
        Officer at {SUPPORT_LINK} or use the structured inquiry form on our{" "}
        <Link href="/contact" className="font-bold text-[var(--ink)] underline hover:text-[var(--accent)]">
          Contact page
        </Link>
        . Inquiries are acknowledged within 24–48 business hours (IST).
      </>,
      <>
        Related policies:{" "}
        <Link href="/privacy" className="font-bold text-[var(--ink)] underline hover:text-[var(--accent)]">
          Privacy Policy
        </Link>
        ,{" "}
        <Link href="/cookies" className="font-bold text-[var(--ink)] underline hover:text-[var(--accent)]">
          Cookie Policy
        </Link>
        , and{" "}
        <Link href="/refund" className="font-bold text-[var(--ink)] underline hover:text-[var(--accent)]">
          Refund &amp; Cancellation Policy
        </Link>
        .
      </>,
    ],
  },
];

export default function TermsPage() {
  return (
    <PublicPageChrome activePath="/terms">
      <div className="mx-auto max-w-[980px] px-4 sm:px-6 py-10 sm:py-14 space-y-8">
        {/* Document Header */}
        <section className="rounded-[var(--r-lg)] border-2 border-[var(--ink)] bg-[var(--canvas)] p-6 sm:p-8 shadow-[var(--sh-lg)] space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center rounded-full border-2 border-[var(--ink)] bg-[var(--yellow)] px-3 py-1 font-mono text-[10px] font-extrabold uppercase tracking-wider text-[var(--on-cat)]">
              Legal Documentation
            </span>
            <span className="font-mono text-xs font-bold text-[var(--ink-3)]">
              Last updated: December 2026
            </span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-[var(--ink)]">
            Terms of Service
          </h1>
          <p className="text-sm sm:text-base font-medium text-[var(--ink-2)] leading-relaxed max-w-2xl">
            These Terms of Service govern your access to and use of RoleLoop&apos;s simulated software
            engineering workspace, curriculum tracks, coding runtimes, and one-time passes.
          </p>
        </section>

        {/* Quick Table of Contents */}
        <nav
          aria-label="Terms Sections"
          className="rounded-[var(--r-lg)] border border-[var(--line-mid)] bg-[var(--paper-2)] p-4 sm:p-5"
        >
          <p className="font-mono text-[10px] font-extrabold uppercase tracking-wider text-[var(--ink-3)] mb-2.5">
            Table of Contents
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs font-bold">
            {TERMS_SECTIONS.map((s) => (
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

        {/* Full Legal Clauses */}
        <article className="rounded-[var(--r-lg)] border-2 border-[var(--ink)] bg-[var(--canvas)] divide-y divide-[var(--line-soft)] shadow-[var(--sh-sm)]">
          {TERMS_SECTIONS.map((section) => (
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
            Questions about our billing rules or privacy practices? Read our{" "}
            <Link href="/privacy" className="font-bold text-[var(--ink)] underline">
              Privacy Policy
            </Link>
            ,{" "}
            <Link href="/cookies" className="font-bold text-[var(--ink)] underline">
              Cookie Policy
            </Link>
            , and{" "}
            <Link href="/refund" className="font-bold text-[var(--ink)] underline">
              Refund Policy
            </Link>
            .
          </div>
          <Link href="/contact" className="btn btn-primary press text-xs font-extrabold no-underline">
            Contact RoleLoop Team &rarr;
          </Link>
        </div>
      </div>
    </PublicPageChrome>
  );
}
