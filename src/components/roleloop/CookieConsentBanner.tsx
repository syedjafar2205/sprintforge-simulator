"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ShieldCheck, X } from "lucide-react";

const COOKIE_NOTICE_KEY = "roleloop_cookie_notice_v1";

export function CookieConsentBanner() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    try {
      if (localStorage.getItem(COOKIE_NOTICE_KEY) !== "accepted") {
        setVisible(true);
      }
    } catch {
      // Ignore storage errors (e.g., restricted private mode)
    }
  }, []);

  function acknowledge() {
    setVisible(false);
    try {
      localStorage.setItem(COOKIE_NOTICE_KEY, "accepted");
    } catch {
      // Ignore storage errors
    }
  }

  if (!visible) return null;

  return (
    <aside
      role="region"
      aria-label="Essential cookies notice"
      className="fixed bottom-[calc(72px+env(safe-area-inset-bottom,0px))] md:bottom-4 left-3 right-3 sm:left-auto sm:right-4 sm:w-[400px] sm:max-w-[calc(100vw-2rem)] z-[75] print:hidden rounded-[var(--r-lg)] border-2 border-[var(--ink)] bg-[var(--surface)] p-3.5 shadow-[var(--sh-lg)]"
    >
      <div className="flex items-start gap-2.5">
        <span
          aria-hidden="true"
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[var(--r-sm)] border border-[var(--ink)] bg-[var(--cyan)] text-[var(--on-cat)]"
        >
          <ShieldCheck className="h-4 w-4" />
        </span>

        <div className="min-w-0 flex-1 space-y-2">
          <div className="flex items-start justify-between gap-2">
            <p className="text-xs font-medium text-[var(--ink-2)] leading-snug">
              <strong className="font-extrabold text-[var(--ink)]">Essential storage only.</strong>{" "}
              We use strictly necessary cookies and local storage to keep you signed in and save
              preferences — zero ad or tracking cookies.
            </p>
            <button
              type="button"
              onClick={acknowledge}
              aria-label="Dismiss cookie notice"
              className="shrink-0 -mt-1 -mr-1 inline-flex h-7 w-7 items-center justify-center rounded-[var(--r-sm)] text-[var(--ink-3)] hover:bg-[var(--paper-2)] hover:text-[var(--ink)] cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-3 text-[11px] font-bold">
              <Link
                href="/cookies"
                className="text-[var(--ink)] underline hover:text-[var(--accent)]"
              >
                Cookie Policy
              </Link>
              <Link
                href="/privacy"
                className="text-[var(--ink)] underline hover:text-[var(--accent)]"
              >
                Privacy Policy
              </Link>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={acknowledge}
                className="press min-h-[34px] rounded-[var(--r-sm)] border border-[var(--line-mid)] bg-[var(--paper-2)] px-3 py-1 text-[11px] font-bold text-[var(--ink)] hover:border-[var(--ink)] cursor-pointer whitespace-nowrap"
              >
                Essential Only
              </button>
              <button
                type="button"
                onClick={acknowledge}
                className="press min-h-[34px] rounded-[var(--r-sm)] border-2 border-[var(--ink)] bg-[var(--accent)] px-3 py-1 text-[11px] font-extrabold text-[var(--accent-fg)] shadow-[var(--sh-sm)] cursor-pointer whitespace-nowrap"
              >
                Got it
              </button>
            </div>
          </div>
        </div>
      </div>
    </aside>
  );
}
