"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ShieldCheck } from "lucide-react";
import { AppShell } from "../jellykit/AppShell";
import { useScreenReady } from "../jellykit/ScreenLoader";
import { Mark, ThemeToggle } from "../jellykit/ui";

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
    const inst = localStorage.getItem("sprintforge_institute");
    const student = localStorage.getItem("sprintforge_user");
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
        className="sticky top-0 z-30 flex flex-wrap items-center justify-between gap-2 border-b-2 border-[var(--ink)] bg-[var(--surface)] px-4 lg:px-8 py-2 pt-[max(0.5rem,env(safe-area-inset-top))] min-h-[56px]"
      >
        <div className="flex items-center gap-3">
          <span className="mark text-sm font-black px-2 py-1">ROLELOOP</span>
          <Mark color="acid">
            <ShieldCheck className="h-3.5 w-3.5" />
            Verified Portfolio Only (Read-Only)
          </Mark>
        </div>
        <div className="flex items-center gap-2">
          {hasInstituteSession && (
            <Link href="/institute" className="btn press !h-9 text-xs">
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to Institute Hub
            </Link>
          )}
          <ThemeToggle />
        </div>
      </header>
      <main className="flex-1 p-4 lg:p-8 max-w-5xl w-full mx-auto">
        {children}
      </main>
    </div>
  );
}
