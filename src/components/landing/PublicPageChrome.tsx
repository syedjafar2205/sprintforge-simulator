"use client";

import React from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { RoleLoopBrand } from "../roleloop/RoleLoopLogo";
import { RoleLoopSocialLinks } from "./RoleLoopSocialLinks";
import { ThemeToggle } from "../roleloop/ui";

const NAV_LINKS = [
  { href: "/about", label: "About" },
  { href: "/security", label: "Security" },
  { href: "/help", label: "Help Center" },
  { href: "/press", label: "Press" },
  { href: "/contact", label: "Contact" },
  { href: "/pricing", label: "Pricing" },
];

export function PublicPageChrome({
  activePath,
  children,
}: {
  activePath: string;
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-dvh flex flex-col bg-[var(--paper)] text-[var(--ink)] overflow-x-clip">
      {/* Shared RoleLoop Sticky Navigation */}
      <header className="sticky top-0 z-40 border-b border-[var(--line-soft)] bg-[var(--paper)]/92 backdrop-blur-md pt-[env(safe-area-inset-top)]">
        <div className="mx-auto max-w-[1220px] px-3 sm:px-6 h-16 flex items-center justify-between gap-2 sm:gap-4">
          <div className="flex items-center gap-2 sm:gap-4 min-w-0">
            <Link href="/" aria-label="RoleLoop Home" className="shrink-0">
              <RoleLoopBrand size={26} />
            </Link>

            <nav
              aria-label="Company Navigation"
              className="hidden lg:flex items-center gap-0.5 rounded-full border border-[var(--line-mid)] bg-[var(--paper-2)]/85 p-1 text-xs font-bold"
            >
              {NAV_LINKS.map((item) => {
                const active = activePath === item.href;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`rounded-full px-3 py-1.5 border transition-colors no-underline ${
                      active
                        ? "border-[var(--ink)] bg-[var(--accent)] text-white shadow-[var(--sh-sm)]"
                        : "border-transparent text-[var(--ink-2)] hover:text-[var(--ink)] hover:bg-[var(--surface)]/75"
                    }`}
                  >
                    {item.label}
                  </Link>
                );
              })}
            </nav>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <Link
              href="/"
              aria-label="Back to Home"
              className="btn press !h-9 !px-2.5 sm:!px-3.5 text-xs font-bold inline-flex items-center gap-1.5 no-underline !rounded-full"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Home</span>
            </Link>
            <Link
              href="/?login=required"
              className="btn btn-primary press !h-9 !px-3 sm:!px-4 text-xs font-extrabold inline-flex items-center gap-1.5 no-underline !rounded-full whitespace-nowrap"
            >
              Sign In
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
            <ThemeToggle className="!h-9 !rounded-full" />
          </div>
        </div>
      </header>

      {/* Mobile & Tablet Nav Pill Bar (wraps cleanly across 360px+ viewports with zero clipping) */}
      <div className="lg:hidden border-b border-[var(--line-soft)] bg-[var(--paper-2)] px-3 py-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {NAV_LINKS.map((item) => {
            const active = activePath === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`rounded-full px-2.5 py-1 text-[11px] font-bold border transition-colors no-underline ${
                  active
                    ? "border-[var(--ink)] bg-[var(--accent)] text-white"
                    : "border-[var(--line-mid)] bg-[var(--paper)] text-[var(--ink-2)]"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </div>
      </div>

      {/* Main Document Content */}
      <main id="main-content" className="flex-1">{children}</main>

      {/* Architectural 4-Column Footer Matching Launch Experience */}
      <footer className="border-t-2 border-[var(--ink)] bg-[var(--paper-2)] py-12 px-4 sm:px-6 mt-12">
        <div className="mx-auto max-w-[1220px]">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-8 items-start">
            <div className="md:col-span-4 space-y-3">
              <Link href="/" aria-label="RoleLoop Home" className="inline-flex items-center no-underline">
                <RoleLoopBrand size={28} />
              </Link>
              <p className="text-xs font-medium text-[var(--ink-2)] leading-relaxed max-w-xs">
                RoleLoop bridges college fundamentals and day-one IT readiness through simulated
                team sprints, 14 engineering roles, visual tracks, and verified recruiter proof.
              </p>
              <p className="font-mono text-[11px] font-bold text-[var(--ink-3)]">
                roleloop.in &middot;{" "}
                <a href="mailto:support@roleloop.in" className="hover:text-[var(--ink)] hover:underline">
                  support@roleloop.in
                </a>
              </p>
              <RoleLoopSocialLinks />
            </div>

            <div className="md:col-span-8 grid grid-cols-2 sm:grid-cols-4 gap-6 text-xs">
              <div className="space-y-2.5">
                <p className="font-extrabold text-[var(--ink)]">Company</p>
                <ul className="space-y-2 text-[var(--ink-2)] font-medium">
                  <li>
                    <Link href="/about" className="hover:text-[var(--ink)] hover:underline">
                      About RoleLoop
                    </Link>
                  </li>
                  <li>
                    <Link href="/security" className="hover:text-[var(--ink)] hover:underline">
                      Security
                    </Link>
                  </li>
                  <li>
                    <Link href="/press" className="hover:text-[var(--ink)] hover:underline">
                      Press &amp; Brand
                    </Link>
                  </li>
                  <li>
                    <Link href="/contact" className="hover:text-[var(--ink)] hover:underline">
                      Contact Us
                    </Link>
                  </li>
                </ul>
              </div>

              <div className="space-y-2.5">
                <p className="font-extrabold text-[var(--ink)]">Platform</p>
                <ul className="space-y-2 text-[var(--ink-2)] font-medium">
                  <li>
                    <Link href="/#workflow" className="hover:text-[var(--ink)] hover:underline">
                      14-Role Simulator
                    </Link>
                  </li>
                  <li>
                    <Link href="/projects" className="hover:text-[var(--ink)] hover:underline">
                      125 Real Projects
                    </Link>
                  </li>
                  <li>
                    <Link href="/#tracks" className="hover:text-[var(--ink)] hover:underline">
                      Visual Learning Hub
                    </Link>
                  </li>
                  <li>
                    <Link href="/pricing" className="hover:text-[var(--ink)] hover:underline">
                      Plans &amp; Billing
                    </Link>
                  </li>
                </ul>
              </div>

              <div className="space-y-2.5">
                <p className="font-extrabold text-[var(--ink)]">Support &amp; Proof</p>
                <ul className="space-y-2 text-[var(--ink-2)] font-medium">
                  <li>
                    <Link href="/help" className="hover:text-[var(--ink)] hover:underline">
                      Help Center
                    </Link>
                  </li>
                  <li>
                    <Link href="/portfolio/priya_strict" className="hover:text-[var(--ink)] hover:underline">
                      Sample Portfolio
                    </Link>
                  </li>
                  <li>
                    <Link href="/recruiter/VIT-2026" className="hover:text-[var(--ink)] hover:underline">
                      Recruiter Shortlist
                    </Link>
                  </li>
                  <li>
                    <a href="mailto:support@roleloop.in" className="hover:text-[var(--ink)] hover:underline">
                      support@roleloop.in
                    </a>
                  </li>
                </ul>
              </div>

              <div className="space-y-2.5">
                <p className="font-extrabold text-[var(--ink)]">Legal</p>
                <ul className="space-y-2 text-[var(--ink-2)] font-medium">
                  <li>
                    <Link href="/terms" className="hover:text-[var(--ink)] hover:underline">
                      Terms of Service
                    </Link>
                  </li>
                  <li>
                    <Link href="/privacy" className="hover:text-[var(--ink)] hover:underline">
                      Privacy Policy
                    </Link>
                  </li>
                  <li>
                    <Link href="/refund" className="hover:text-[var(--ink)] hover:underline">
                      Refund Policy
                    </Link>
                  </li>
                  <li>
                    <Link href="/cookies" className="hover:text-[var(--ink)] hover:underline">
                      Cookie Policy
                    </Link>
                  </li>
                  <li>
                    <Link href="/security" className="hover:text-[var(--ink)] hover:underline">
                      Compliance &amp; Trust
                    </Link>
                  </li>
                </ul>
              </div>
            </div>
          </div>

          <div className="mt-10 pt-5 border-t border-[var(--line-soft)] flex flex-wrap items-center justify-between gap-3 text-[11px] font-semibold text-[var(--ink-3)]">
            <span>&copy; {new Date().getFullYear()} RoleLoop. All rights reserved.</span>
            <div className="flex flex-wrap items-center gap-4">
              <Link href="/about" className="hover:underline">About</Link>
              <Link href="/security" className="hover:underline">Security</Link>
              <Link href="/help" className="hover:underline">Help</Link>
              <Link href="/privacy" className="hover:underline">Privacy</Link>
              <Link href="/terms" className="hover:underline">Terms</Link>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
