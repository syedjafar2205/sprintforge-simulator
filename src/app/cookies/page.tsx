import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { PublicPageChrome } from "../../components/landing/PublicPageChrome";

export const metadata: Metadata = {
  title: "Cookie & Browser Storage Policy — RoleLoop",
  description:
    "Exact list of essential cookies and localStorage keys used by RoleLoop. Zero advertising, analytics, or cross-site tracking cookies.",
};

const SUPPORT_EMAIL = "support@roleloop.in";

const STORAGE_KEYS = [
  {
    name: "roleloop_session",
    type: "HTTP-only Cookie",
    category: "Strictly Necessary",
    purpose:
      "Encrypted AES-256-GCM session token (SameSite=Lax, Secure in production) that keeps you signed in and verifies your active plan tier.",
    duration: "Session / expiry",
  },
  {
    name: "roleloop-theme",
    type: "localStorage",
    category: "Preference",
    purpose:
      "Saves your selected light or dark appearance so pages render with the right theme immediately without flashing.",
    duration: "Until cleared",
  },
  {
    name: "roleloop_cookie_notice_v1",
    type: "localStorage",
    category: "Preference",
    purpose:
      "Records that you dismissed the essential cookies & local storage notice banner so it stays out of your way.",
    duration: "Until cleared",
  },
  {
    name: "roleloop_guide_pos",
    type: "localStorage",
    category: "Functional",
    purpose:
      "Remembers where you dragged the optional floating guide widget on screen.",
    duration: "Until cleared",
  },
  {
    name: "roleloop_sidebar_hidden",
    type: "localStorage",
    category: "Preference",
    purpose:
      "Remembers whether you collapsed or expanded the workspace navigation sidebar.",
    duration: "Until cleared",
  },
  {
    name: "roleloop_sidebar_collapsed_sections",
    type: "localStorage",
    category: "Preference",
    purpose:
      "Remembers which sidebar groups (AI Suite, Learn, Practice, Get Hired) you expanded or collapsed.",
    duration: "Until cleared",
  },
  {
    name: "roleloop_ai_studio_threads_v1",
    type: "localStorage",
    category: "Functional",
    purpose:
      "Stores your saved RoleLoop AI Studio project conversation threads locally in your browser (never includes raw API keys).",
    duration: "Until deleted / cleared",
  },
  {
    name: "roleloop_pwa_installed",
    type: "localStorage",
    category: "Preference",
    purpose:
      "Hides the install-app button once you have installed RoleLoop on your home screen or desktop.",
    duration: "Until cleared",
  },
  {
    name: "roleloop_user",
    type: "localStorage",
    category: "Functional",
    purpose:
      "Caches basic signed-in user display metadata in your browser for smoother navigation between server checks.",
    duration: "Cleared on sign-out",
  },
  {
    name: "roleloop_last_active",
    type: "localStorage",
    category: "Functional",
    purpose:
      "Stores the timestamp of your last workspace interaction for client-side session hygiene.",
    duration: "Cleared on sign-out",
  },
];

export default function CookiesPage() {
  return (
    <PublicPageChrome activePath="/cookies">
      <div className="mx-auto max-w-[980px] px-4 sm:px-6 py-10 sm:py-14 space-y-8">
        <section className="rounded-[var(--r-lg)] border-2 border-[var(--ink)] bg-[var(--canvas)] p-6 sm:p-8 shadow-[var(--sh-lg)] space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center rounded-full border-2 border-[var(--ink)] bg-[var(--cyan)] px-3 py-1 font-mono text-[10px] font-extrabold uppercase tracking-wider text-[var(--on-cat)]">
              Cookies &amp; Storage
            </span>
            <span className="font-mono text-xs font-bold text-[var(--ink-3)]">
              Last updated: December 2026
            </span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-[var(--ink)]">
            Cookie &amp; Browser Storage Policy
          </h1>
          <p className="text-sm sm:text-base font-medium text-[var(--ink-2)] leading-relaxed max-w-2xl">
            RoleLoop only stores what is required to keep you signed in, remember your interface
            preferences, and process checkout securely. We use{" "}
            <strong className="text-[var(--ink)]">zero advertising or tracking cookies</strong>.
          </p>
        </section>

        {/* Zero Ad Tracking Callout */}
        <section className="rounded-[var(--r-lg)] border-2 border-[var(--ink)] bg-[var(--paper-2)] p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <p className="font-mono text-[10px] font-extrabold uppercase tracking-wider text-[var(--accent)]">
              Privacy-First Default
            </p>
            <h2 className="text-base sm:text-lg font-extrabold text-[var(--ink)]">
              No ad pixels, no third-party analytics, no cross-site tracking
            </h2>
            <p className="text-xs sm:text-sm font-medium text-[var(--ink-2)] leading-relaxed">
              RoleLoop does not load marketing cookies, behavioral retargeting scripts, or data
              broker trackers. Every item stored in your browser serves a direct product function.
            </p>
          </div>
        </section>

        <article className="rounded-[var(--r-lg)] border-2 border-[var(--ink)] bg-[var(--canvas)] divide-y divide-[var(--line-soft)] shadow-[var(--sh-sm)]">
          {/* 01 Inventory */}
          <section id="inventory" className="p-6 sm:p-8 scroll-mt-24 space-y-4">
            <div className="flex items-center gap-2.5">
              <span className="font-mono text-xs font-extrabold rounded-[var(--r-sm)] border border-[var(--line-mid)] bg-[var(--paper-2)] px-2 py-0.5 text-[var(--ink-2)]">
                01
              </span>
              <h2 className="text-lg sm:text-xl font-extrabold text-[var(--ink)]">
                Cookies &amp; localStorage Keys RoleLoop Uses
              </h2>
            </div>
            <p className="text-sm font-medium text-[var(--ink-2)] leading-relaxed">
              Below is the complete inventory of first-party cookie and browser{" "}
              <code className="rounded bg-[var(--paper-2)] px-1.5 py-0.5 font-mono text-xs text-[var(--ink)]">
                localStorage
              </code>{" "}
              keys set by RoleLoop:
            </p>

            <div className="overflow-x-auto rounded-[var(--r)] border border-[var(--line-mid)]">
              <table className="w-full min-w-[600px] text-left border-collapse text-xs sm:text-[13px]">
                <thead>
                  <tr className="border-b border-[var(--line-mid)] bg-[var(--paper-2)]">
                    <th className="py-2.5 px-3 font-extrabold text-[var(--ink)]">Key</th>
                    <th className="py-2.5 px-3 font-extrabold text-[var(--ink)]">Storage</th>
                    <th className="py-2.5 px-3 font-extrabold text-[var(--ink)]">Type</th>
                    <th className="py-2.5 px-3 font-extrabold text-[var(--ink)]">Purpose</th>
                    <th className="py-2.5 px-3 font-extrabold text-[var(--ink)]">Retention</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--line-soft)]">
                  {STORAGE_KEYS.map((item) => (
                    <tr key={item.name} className="align-top">
                      <td className="py-3 px-3 font-mono font-bold text-[var(--ink)] whitespace-nowrap">
                        {item.name}
                      </td>
                      <td className="py-3 px-3 font-medium text-[var(--ink-2)] whitespace-nowrap">
                        {item.type}
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        <span className="inline-flex rounded-full border border-[var(--line-mid)] bg-[var(--paper)] px-2 py-0.5 font-mono text-[10px] font-bold text-[var(--ink-2)]">
                          {item.category}
                        </span>
                      </td>
                      <td className="py-3 px-3 font-medium text-[var(--ink-2)] leading-relaxed">
                        {item.purpose}
                      </td>
                      <td className="py-3 px-3 font-medium text-[var(--ink-3)] whitespace-nowrap">
                        {item.duration}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* 02 Razorpay */}
          <section id="third-party" className="p-6 sm:p-8 scroll-mt-24 space-y-3">
            <div className="flex items-center gap-2.5">
              <span className="font-mono text-xs font-extrabold rounded-[var(--r-sm)] border border-[var(--line-mid)] bg-[var(--paper-2)] px-2 py-0.5 text-[var(--ink-2)]">
                02
              </span>
              <h2 className="text-lg sm:text-xl font-extrabold text-[var(--ink)]">
                Essential Checkout Cookies (Razorpay)
              </h2>
            </div>
            <p className="text-sm font-medium text-[var(--ink-2)] leading-relaxed">
              When you choose to purchase a paid one-time pass (₹199/mo, ₹499/3mo, or ₹1,199/yr),
              our PCI-DSS compliant payment partner, <strong>Razorpay</strong>, may set its own
              strictly necessary cookies or session storage strictly inside the checkout flow to
              prevent fraud, complete 3DS/UPI verification, and keep your payment session valid.
              These are not loaded for advertising or cross-site tracking.
            </p>
          </section>

          {/* 03 Zero Ad Tracking */}
          <section id="no-trackers" className="p-6 sm:p-8 scroll-mt-24 space-y-3">
            <div className="flex items-center gap-2.5">
              <span className="font-mono text-xs font-extrabold rounded-[var(--r-sm)] border border-[var(--line-mid)] bg-[var(--paper-2)] px-2 py-0.5 text-[var(--ink-2)]">
                03
              </span>
              <h2 className="text-lg sm:text-xl font-extrabold text-[var(--ink)]">
                Zero Ad, Analytics, or Fingerprinting Cookies
              </h2>
            </div>
            <p className="text-sm font-medium text-[var(--ink-2)] leading-relaxed">
              RoleLoop does not sell browser data, embed third-party ad networks, or deploy
              cross-site tracking cookies. Because only strictly necessary cookies and local UI
              preferences are used, declining non-essential tracking is already our default
              behavior for every visitor.
            </p>
          </section>

          {/* 04 How to Clear */}
          <section id="manage" className="p-6 sm:p-8 scroll-mt-24 space-y-3">
            <div className="flex items-center gap-2.5">
              <span className="font-mono text-xs font-extrabold rounded-[var(--r-sm)] border border-[var(--line-mid)] bg-[var(--paper-2)] px-2 py-0.5 text-[var(--ink-2)]">
                04
              </span>
              <h2 className="text-lg sm:text-xl font-extrabold text-[var(--ink)]">
                How to Manage or Clear Cookies &amp; Storage
              </h2>
            </div>
            <ul className="space-y-2 pt-1 text-sm font-medium text-[var(--ink-2)] list-disc pl-5 leading-relaxed">
              <li>
                <strong>Sign Out:</strong> Signing out of RoleLoop invalidates your session and
                clears local sign-in metadata (<code>roleloop_user</code> and{" "}
                <code>roleloop_last_active</code>).
              </li>
              <li>
                <strong>Browser Settings:</strong> You can delete cookies and site data for{" "}
                <code>roleloop.in</code> anytime through your browser&apos;s Privacy &amp; Site Data
                settings (Chrome, Edge, Safari, or Firefox).
              </li>
              <li>
                <strong>Impact of Blocking Essential Cookies:</strong> Because{" "}
                <code>roleloop_session</code> is strictly necessary for authentication, blocking
                cookies for <code>roleloop.in</code> will prevent you from staying signed in to the
                workspace. Clearing <code>localStorage</code> resets theme, sidebar, guide position,
                and the dismissed cookie notice banner.
              </li>
            </ul>
          </section>

          {/* 05 Contact */}
          <section id="contact" className="p-6 sm:p-8 scroll-mt-24 space-y-3">
            <div className="flex items-center gap-2.5">
              <span className="font-mono text-xs font-extrabold rounded-[var(--r-sm)] border border-[var(--line-mid)] bg-[var(--paper-2)] px-2 py-0.5 text-[var(--ink-2)]">
                05
              </span>
              <h2 className="text-lg sm:text-xl font-extrabold text-[var(--ink)]">
                Questions About Cookies or Privacy
              </h2>
            </div>
            <p className="text-sm font-medium text-[var(--ink-2)] leading-relaxed">
              If you have any questions about how RoleLoop stores data in your browser, contact our
              privacy team at{" "}
              <a
                href={`mailto:${SUPPORT_EMAIL}`}
                className="font-bold text-[var(--ink)] underline hover:text-[var(--accent)]"
              >
                {SUPPORT_EMAIL}
              </a>
              .
            </p>
          </section>
        </article>

        <div className="flex flex-wrap items-center justify-between gap-4 rounded-[var(--r-lg)] border border-[var(--line-mid)] bg-[var(--paper-2)] p-5">
          <div className="text-xs font-medium text-[var(--ink-2)]">
            Read our full{" "}
            <Link href="/privacy" className="font-bold text-[var(--ink)] underline">
              Privacy Policy
            </Link>
            ,{" "}
            <Link href="/terms" className="font-bold text-[var(--ink)] underline">
              Terms of Service
            </Link>
            , or{" "}
            <Link href="/refund" className="font-bold text-[var(--ink)] underline">
              Refund Policy
            </Link>
            .
          </div>
          <Link href="/contact" className="btn btn-primary press text-xs font-extrabold no-underline">
            Contact Privacy Team &rarr;
          </Link>
        </div>
      </div>
    </PublicPageChrome>
  );
}
