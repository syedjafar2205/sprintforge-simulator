"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ShieldCheck } from "lucide-react";
import { AppShell } from "../roleloop/AppShell";
import { BackButton } from "../roleloop/BackButton";
import { RoleLoopBrand } from "../roleloop/RoleLoopLogo";
import { useScreenReady } from "../roleloop/ScreenLoader";
import { ThemeToggle } from "../roleloop/ui";

export function PortfolioShell({
  username,
  isInstituteView,
  children,
}: {
  username: string;
  isInstituteView?: boolean;
  children: React.ReactNode;
}) {
  const [viewerMode, setViewerMode] = useState<"readonly" | "student">(
    isInstituteView ? "readonly" : "readonly"
  );
  const [hasInstituteSession, setHasInstituteSession] = useState(
    Boolean(isInstituteView)
  );
  const [shellReady, setShellReady] = useState(false);

  useScreenReady(shellReady, "Loading verified proof-of-work portfolio...");

  useEffect(() => {
    const inst = localStorage.getItem("roleloop_institute");
    const student = localStorage.getItem("roleloop_user");
    setHasInstituteSession(Boolean(isInstituteView || inst));
    if (!isInstituteView && student && !inst) {
      setViewerMode("student");
    } else {
      setViewerMode("readonly");
    }
    setShellReady(true);
  }, [isInstituteView]);

  if (viewerMode === "student") {
    return <AppShell portfolioUsername={username}>{children}</AppShell>;
  }

  return (
    <div className="min-h-dvh bg-[var(--paper)] text-[var(--ink)] flex flex-col overflow-x-clip">
      <header
        className="sticky top-0 z-40 w-full border-b border-[var(--line-soft)] bg-[var(--surface)]/95 backdrop-blur-md pt-[env(safe-area-inset-top)]"
      >
        <div className="max-w-6xl mx-auto w-full h-[56px] px-3 sm:px-5 lg:px-8 flex flex-nowrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <BackButton
              fallbackHref={hasInstituteSession ? "/institute" : "/"}
              label={hasInstituteSession ? "Back to Institute" : "Back"}
              hideLabelOnMobile
            />
            <Link href="/" aria-label="RoleLoop Home" className="inline-flex items-center shrink-0 no-underline">
              <RoleLoopBrand size={32} />
            </Link>
            <span className="hidden md:inline-flex items-center gap-1.5 rounded-full bg-emerald-500/10 border border-emerald-500/25 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 truncate">
              <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
              Verified Portfolio Only (Read-Only)
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <ThemeToggle />
          </div>
        </div>
      </header>
      <main className="flex-1 p-4 lg:p-8 max-w-5xl w-full mx-auto">
        {children}
      </main>
    </div>
  );
}
