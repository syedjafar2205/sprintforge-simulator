import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { HelpCircle } from "lucide-react";
import { PublicPageChrome } from "../../components/landing/PublicPageChrome";
import { HelpCenterClient } from "../../components/landing/HelpCenterClient";
import { HairlineFigure } from "../../components/ui/HairlineFigure";

export const metadata: Metadata = {
  title: "Help Center — RoleLoop",
  description:
    "Guides and FAQs for RoleLoop account verification, 5-Day Trial & Pro billing, 14-Role Workspace, Visual Learning Studio, and Campus portals.",
};

export default function HelpPage() {
  return (
    <PublicPageChrome activePath="/help">
      <div className="mx-auto max-w-[980px] px-4 sm:px-6 py-10 sm:py-14 space-y-8">
        <section className="rounded-[var(--r-lg)] border-2 border-[var(--ink)] bg-[var(--canvas)] p-6 sm:p-8 shadow-[var(--sh-lg)] flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-3 min-w-0 flex-1">
            <span className="inline-flex items-center gap-1.5 rounded-full border-2 border-[var(--ink)] bg-[var(--cyan)] px-3 py-1 font-mono text-[10px] font-extrabold uppercase tracking-wider text-[#181816]">
              <HelpCircle className="h-3.5 w-3.5" />
              Help Center &amp; Guides
            </span>
            <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-[var(--ink)]">
              How can we help you today?
            </h1>
            <p className="text-sm sm:text-base font-medium text-[var(--ink-2)] max-w-2xl">
              Browse quick answers covering registration OTP codes, billing gates, Free Starter vs
              RoleLoop Pro access, and using your daily engineering workspace.
            </p>
          </div>
          <HairlineFigure
            name="cabinet"
            size="sm"
            label="Organized help guides and documentation cabinet"
            className="hidden md:block !mx-0 shrink-0"
          />
        </section>

        <HelpCenterClient />

        <section className="rounded-[var(--r-lg)] border-2 border-[var(--ink)] bg-[var(--paper-2)] p-6 flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <p className="text-sm font-extrabold text-[var(--ink)]">Still need hands-on help?</p>
            <p className="text-xs font-medium text-[var(--ink-2)]">
              Reach our team directly via email at{" "}
              <a
                href="mailto:support@roleloop.in"
                className="font-bold text-[var(--ink)] underline hover:text-[var(--accent)]"
              >
                support@roleloop.in
              </a>{" "}
              or submit a ticket.
            </p>
          </div>
          <Link href="/contact" className="btn btn-primary press text-xs font-extrabold no-underline">
            Contact Support &rarr;
          </Link>
        </section>
      </div>
    </PublicPageChrome>
  );
}
