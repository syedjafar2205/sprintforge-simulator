"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Cookie, X } from "lucide-react";

const STORAGE_KEY = "roleloop_cookie_notice_v1";

const PUBLIC_NOTICE_PREFIXES = [
  "/about",
  "/pricing",
  "/contact",
  "/help",
  "/press",
  "/privacy",
  "/terms",
  "/refund",
  "/cookies",
  "/cookie-policy",
  "/refund-policy",
  "/security",
  "/tracks",
  "/projects",
  "/mock-tests",
  "/ai-projects",
];

function isPublicMarketingPath(pathname: string): boolean {
  if (pathname === "/") return true;
  return PUBLIC_NOTICE_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );
}

export function CookieConsentBanner() {
  const pathname = usePathname() || "/";
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved !== "accepted") {
        setVisible(true);
      }
    } catch {
      setVisible(true);
    }
  }, []);

  function dismiss() {
    setVisible(false);
    try {
      window.localStorage.setItem(STORAGE_KEY, "accepted");
    } catch {
      // Ignore storage errors in strict/private browsing contexts
    }
  }

  if (!visible || !isPublicMarketingPath(pathname)) return null;

  return (
    <div
      role="region"
      aria-label="Essential cookies notice"
      className="fixed bottom-[max(0.75rem,env(safe-area-inset-bottom,0px))] left-3 right-3 sm:left-1/2 sm:right-auto sm:-translate-x-1/2 sm:w-fit sm:max-w-[calc(100vw-2rem)] z-[75] print:hidden rounded-[var(--r-lg)] border-2 border-[var(--ink)] bg-[var(--surface)]/98 backdrop-blur-sm px-3.5 py-2.5 shadow-[var(--sh-lg)]"
    >
      <div className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2 min-w-0">
          <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-[var(--ink)] bg-[var(--paper-2)] text-[var(--ink)]">
            <Cookie className="h-3.5 w-3.5" aria-hidden="true" />
          </span>
          <p className="text-[11px] font-semibold leading-snug text-[var(--ink-2)]">
            <strong className="font-extrabold text-[var(--ink)]">Essential cookies only</strong> — no ads or tracking.{" "}
            <Link
              href="/cookies"
              className="font-bold text-[var(--accent)] underline underline-offset-2 whitespace-nowrap"
            >
              Cookie Policy
            </Link>{" "}
            ·{" "}
            <Link
              href="/privacy"
              className="font-bold text-[var(--accent)] underline underline-offset-2 whitespace-nowrap"
            >
              Privacy
            </Link>
          </p>
        </div>
        <div className="flex items-center gap-1.5 shrink-0 ml-auto">
          <button
            type="button"
            onClick={dismiss}
            className="press min-h-[40px] sm:min-h-[32px] rounded-[var(--r-sm)] border-2 border-[var(--ink)] bg-[var(--accent)] px-3.5 py-1 text-[11px] font-extrabold text-white shadow-[var(--sh-sm)] cursor-pointer whitespace-nowrap"
          >
            Got it
          </button>
          <button
            type="button"
            onClick={dismiss}
            aria-label="Close cookie notice"
            className="inline-flex h-10 w-10 sm:h-8 sm:w-8 shrink-0 items-center justify-center rounded-md border border-[var(--line-mid)] bg-[var(--paper-2)] text-[var(--ink-2)] hover:border-[var(--ink)] hover:text-[var(--ink)] cursor-pointer"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
}
