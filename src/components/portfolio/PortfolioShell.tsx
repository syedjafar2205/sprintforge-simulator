"use client";

import React, { useEffect, useState } from "react";
import { ShieldCheck } from "lucide-react";
import { AppShell } from "../jellykit/AppShell";
import { BackButton } from "../jellykit/BackButton";
import { RoleLoopLogo } from "../jellykit/RoleLoopLogo";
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
        className="sticky top-0 z-40 flex flex-wrap sm:flex-nowrap items-center justify-between gap-2 border-b-2 border-[var(--ink)] bg-[var(--surface)] px-4 lg:px-8 py-2 pt-[max(0.5rem,env(safe-area-inset-top))] min-h-[56px] sm:h-[56px]"
      >
        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
          <BackButton
            fallbackHref={hasInstituteSession ? "/institute" : "/"}
            label={hasInstituteSession ? "Back to Institute" : "Back"}
            hideLabelOnMobile
          />
          <RoleLoopLogo size={24} className="shrink-0" />
          <span className="mark text-sm font-black px-2 py-1 shrink-0">ROLELOOP</span>
          <Mark color="acid" className="hidden sm:inline-flex truncate">
            <ShieldCheck className="h-3.5 w-3.5" />
            Verified Portfolio Only (Read-Only)
          </Mark>
        </div>
        <div className="flex items-center gap-2">
          <ThemeToggle />
        </div>
      </header>
      <main className="flex-1 p-4 lg:p-8 max-w-5xl w-full mx-auto">
        {children}
      </main>
    </div>
  );
}
