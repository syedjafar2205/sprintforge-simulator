import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { DatabaseZap, FileCheck2, KeyRound, Lock, ShieldAlert, ShieldCheck } from "lucide-react";
import { PublicPageChrome } from "../../components/landing/PublicPageChrome";
import { HairlineFigure } from "../../components/ui/HairlineFigure";

export const metadata: Metadata = {
  title: "Security & Trust — RoleLoop",
  description:
    "How RoleLoop protects student accounts, AES-256-GCM encrypted sessions, Edge plan enforcement, payment security, and exam integrity.",
};

const SECURITY_CONTROLS = [
  {
    icon: Lock,
    badge: "Auth & Cookies",
    title: "AES-256-GCM Encrypted Sessions",
    desc: "All authenticated student, campus, and admin sessions are sealed inside authenticated encryption tokens stored in HttpOnly, SameSite=Lax cookies and validated at both Edge middleware and API handlers.",
  },
  {
    icon: KeyRound,
    badge: "Access Control",
    title: "Mandatory Billing & Role Gate Enforcement",
    desc: "Edge middleware and server API routes independently validate subscription status. Unbilled or expired trial accounts receive HTTP 402/403 enforcement across workspace endpoints and cannot escalate into Pro tools or Projects 2–100.",
  },
  {
    icon: ShieldCheck,
    badge: "Payments",
    title: "Tokenized Checkout & HMAC Verification",
    desc: "Subscription checkout is handled directly by a PCI-DSS Level 1 compliant gateway. Every order completion is cryptographically verified via HMAC-SHA256 signatures and webhook verification before upgrading account entitlements.",
  },
  {
    icon: ShieldAlert,
    badge: "Edge Hardening",
    title: "Strict CSP, Origin Checks & Frame Protection",
    desc: "Every response enforces Content-Security-Policy, X-Frame-Options: DENY, frame-ancestors 'none', Referrer-Policy, and same-origin mutation validation to block CSRF and clickjacking attacks.",
  },
  {
    icon: DatabaseZap,
    badge: "Persistence",
    title: "Parameterized Queries & Salted Password Hashes",
    desc: "Credentials use per-user salted scrypt hashing with constant-time comparison. SQL queries remain strictly parameterized with least-privilege separation between student workspaces and administrative moderation.",
  },
  {
    icon: FileCheck2,
    badge: "Assessments",
    title: "Anti-Cheat & Authentic Proof Telemetry",
    desc: "Assessment tabs, OTP single-use bounds, rate-limiting on registration and password reset, and signed Quality Gate verdicts protect the credibility of every student portfolio reviewed by recruiters.",
  },
];

export default function SecurityPage() {
  return (
    <PublicPageChrome activePath="/security">
      <div className="mx-auto max-w-[1120px] px-4 sm:px-6 py-10 sm:py-14 space-y-10">
        <section className="rounded-[var(--r-lg)] border-2 border-[var(--ink)] bg-[var(--canvas)] p-6 sm:p-10 shadow-[var(--sh-lg)] flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-4 min-w-0 flex-1">
            <span className="inline-flex items-center gap-1.5 rounded-full border-2 border-[var(--ink)] bg-[var(--mint)] px-3 py-1 font-mono text-[10px] font-extrabold uppercase tracking-wider text-[var(--ink)]">
              <ShieldCheck className="h-3.5 w-3.5" />
              Security Architecture
            </span>
            <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-[var(--ink)] max-w-3xl">
              Built with defense-in-depth across sessions, billing entitlements, and academic integrity.
            </h1>
            <p className="text-sm sm:text-base font-medium text-[var(--ink-2)] leading-relaxed max-w-3xl">
              RoleLoop combines Edge route isolation, server-verified subscription enforcement, encrypted
              session cookies, and verified payment signatures so students, colleges, and hiring partners
              can trust every submission on the platform.
            </p>
          </div>
          <HairlineFigure
            name="lockers"
            size="md"
            label="Isolated encrypted lockers representing defense-in-depth security"
            className="hidden md:block !mx-0 shrink-0"
          />
        </section>

        <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {SECURITY_CONTROLS.map((ctrl) => {
            const Icon = ctrl.icon;
            return (
              <div
                key={ctrl.title}
                className="rounded-[var(--r-lg)] border-2 border-[var(--ink)] bg-[var(--canvas)] p-5 sm:p-6 shadow-[var(--sh-sm)] space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex h-9 w-9 items-center justify-center rounded-[var(--r)] border-2 border-[var(--ink)] bg-[var(--paper-2)]">
                    <Icon className="h-4 w-4 text-[var(--ink)]" />
                  </span>
                  <span className="font-mono text-[10px] font-extrabold uppercase tracking-wider rounded-full border border-[var(--line-mid)] bg-[var(--paper)] px-2.5 py-0.5 text-[var(--ink-2)]">
                    {ctrl.badge}
                  </span>
                </div>
                <h2 className="text-base font-extrabold text-[var(--ink)]">{ctrl.title}</h2>
                <p className="text-xs sm:text-[13px] font-medium text-[var(--ink-2)] leading-relaxed">
                  {ctrl.desc}
                </p>
              </div>
            );
          })}
        </section>

        <section className="rounded-[var(--r-lg)] border-2 border-[var(--ink)] bg-[var(--paper-2)] p-6 sm:p-8 space-y-3">
          <h2 className="text-xl font-extrabold text-[var(--ink)]">
            Responsible Security Disclosure
          </h2>
          <p className="text-xs sm:text-sm font-medium text-[var(--ink-2)] leading-relaxed max-w-3xl">
            If you discover a potential vulnerability affecting authentication, OTP verification, payment
            entitlements, or workspace isolation, please report it confidentially with reproduction steps
            before public disclosure.
          </p>
          <div className="flex flex-wrap items-center gap-3 pt-1">
            <a
              href="mailto:support@roleloop.in?subject=RoleLoop%20Security%20Report"
              className="btn btn-primary press text-xs font-extrabold no-underline"
            >
              Report to support@roleloop.in &rarr;
            </a>
            <Link href="/privacy" className="btn press text-xs font-bold no-underline">
              Read Privacy Policy
            </Link>
          </div>
        </section>
      </div>
    </PublicPageChrome>
  );
}
