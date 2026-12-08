import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { Building2, Clock, Mail, ShieldCheck } from "lucide-react";
import { PublicPageChrome } from "../../components/landing/PublicPageChrome";
import { ContactFormClient } from "../../components/landing/ContactFormClient";

export const metadata: Metadata = {
  title: "Contact RoleLoop — Support & Campus Partnerships",
  description:
    "Contact RoleLoop for student account & billing assistance, university batch licensing, recruiter shortlists, or press inquiries.",
};

const CHANNELS = [
  {
    icon: Mail,
    title: "Student & Billing Support",
    value: "support@roleloop.in",
    detail: "Account recovery, OTP verification assistance, subscription payment receipts, and bug reports.",
  },
  {
    icon: Building2,
    title: "University & Placement Pilots",
    value: "support@roleloop.in",
    detail: "Bulk student batch onboarding, dedicated recruiter boards, and placement readiness audits.",
  },
  {
    icon: ShieldCheck,
    title: "Security & Privacy Requests",
    value: "support@roleloop.in",
    detail: "Account data export/deletion requests and responsible vulnerability disclosures.",
  },
  {
    icon: Clock,
    title: "Support Response Window",
    value: "Mon–Sat · < 24 hrs",
    detail: "Typical response turnaround within 1 business day.",
  },
];

export default function ContactPage() {
  return (
    <PublicPageChrome activePath="/contact">
      <div className="mx-auto max-w-[1120px] px-4 sm:px-6 py-10 sm:py-14 space-y-10">
        <section className="rounded-[var(--r-lg)] border-2 border-[var(--ink)] bg-[var(--canvas)] p-6 sm:p-10 shadow-[var(--sh-lg)] space-y-3">
          <span className="inline-flex items-center rounded-full border-2 border-[var(--ink)] bg-[var(--yellow)] px-3 py-1 font-mono text-[10px] font-extrabold uppercase tracking-wider text-[var(--ink)]">
            Contact Us
          </span>
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-[var(--ink)]">
            Get in touch with the RoleLoop team.
          </h1>
          <p className="text-sm sm:text-base font-medium text-[var(--ink-2)] max-w-2xl">
            Whether you need help activating your student workspace, verifying a payment, or launching
            a university batch pilot, we are ready to assist.
          </p>
        </section>

        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-5 grid grid-cols-1 gap-4">
            {CHANNELS.map((ch) => {
              const Icon = ch.icon;
              return (
                <div
                  key={ch.title}
                  className="rounded-[var(--r-lg)] border-2 border-[var(--ink)] bg-[var(--paper-2)] p-5 space-y-1.5"
                >
                  <div className="flex items-center gap-2 text-sm font-extrabold text-[var(--ink)]">
                    <Icon className="h-4 w-4 text-[var(--accent)]" />
                    {ch.title}
                  </div>
                  <p className="font-mono text-xs font-extrabold text-[var(--ink)]">{ch.value}</p>
                  <p className="text-xs font-medium text-[var(--ink-2)] leading-relaxed">
                    {ch.detail}
                  </p>
                </div>
              );
            })}

            <div className="rounded-[var(--r-lg)] border border-[var(--line-mid)] bg-[var(--canvas)] p-4 text-xs font-medium text-[var(--ink-2)]">
              Looking for fast self-service answers first? Visit our{" "}
              <Link href="/help" className="font-bold text-[var(--ink)] underline">
                Help Center
              </Link>
              .
            </div>
          </div>

          <div className="lg:col-span-7">
            <ContactFormClient />
          </div>
        </section>
      </div>
    </PublicPageChrome>
  );
}
