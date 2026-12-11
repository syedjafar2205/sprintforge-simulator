"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AppShell } from "../../components/roleloop/AppShell";
import { BackButton } from "../../components/roleloop/BackButton";
import { MandatoryPlanOverlay } from "../../components/roleloop/MandatoryPlanOverlay";
import { PricingPlansSection } from "../../components/roleloop/PricingPlansSection";
import { RoleLoopBrand } from "../../components/roleloop/RoleLoopLogo";
import { useScreenReady } from "../../components/roleloop/ScreenLoader";
import { Button, Card, Label, ThemeToggle } from "../../components/roleloop/ui";
import type { UserPlanStatus } from "../../domain/plans";
import type { User } from "../../domain/types";

interface PricingApiPayload {
  authenticated: boolean;
  planStatus: UserPlanStatus;
  razorpayConfigured?: boolean;
}

export default function PricingPage() {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [pricingCtx, setPricingCtx] = useState<PricingApiPayload | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [upgradeHighlighted, setUpgradeHighlighted] = useState(false);

  useScreenReady(loaded, "Loading plans & billing...");

  useEffect(() => {
    if (typeof window !== "undefined") {
      setUpgradeHighlighted(
        new URLSearchParams(window.location.search).get("upgrade") === "pro"
      );
    }
    try {
      const saved = localStorage.getItem("roleloop_user");
      if (saved) setUser(JSON.parse(saved) as User);
    } catch {
      // ignore storage errors
    }
    let cancelled = false;
    void Promise.all([
      fetch("/api/pricing").then((r) => (r.ok ? r.json() : null)),
      fetch("/api/auth").then((r) => (r.ok ? r.json() : null)),
    ])
      .then(
        ([d, authData]: [
          PricingApiPayload | null,
          { authenticated?: boolean; type?: string; user?: User } | null,
        ]) => {
          if (cancelled) return;
          if (authData?.authenticated && authData.type === "student" && authData.user) {
            setUser(authData.user);
            try {
              localStorage.setItem("roleloop_user", JSON.stringify(authData.user));
            } catch {
              // ignore storage errors
            }
            if (authData.user.profileCompleted === false) {
              router.replace("/onboarding");
              return;
            }
          } else if (authData && !authData.authenticated) {
            setUser(null);
          }
          if (d) setPricingCtx(d);
        }
      )
      .finally(() => {
        if (!cancelled) setLoaded(true);
      });
    return () => {
      cancelled = true;
    };
  }, [router]);

  const planLocked = Boolean(
    pricingCtx?.authenticated &&
      (pricingCtx.planStatus.planSelectionPending ||
        pricingCtx.planStatus.trialExpired)
  );

  if (planLocked && pricingCtx) {
    return (
      <MandatoryPlanOverlay
        user={user}
        planStatus={pricingCtx.planStatus}
        razorpayConfigured={pricingCtx.razorpayConfigured ?? true}
      />
    );
  }

  const pageBody = (
    <div className="max-w-5xl w-full mx-auto space-y-3">
      {pricingCtx?.authenticated && (
        <Card
          variant="accent"
          accentColor={
            pricingCtx.planStatus.trialExpired
              ? "coral"
              : pricingCtx.planStatus.planSelectionPending
                ? "yellow"
                : "mint"
          }
          className="px-3.5 py-2 flex flex-wrap items-center justify-between gap-2"
        >
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            <Label className="!text-[10px] shrink-0">
              {pricingCtx.planStatus.proExpired
                ? "Pro Ended"
                : pricingCtx.planStatus.trialExpired
                  ? "Trial Ended"
                  : pricingCtx.planStatus.planSelectionPending
                    ? "Step 2 of 2"
                    : "Plan"}
            </Label>
            <p className="headline text-sm sm:text-base truncate">
              {pricingCtx.planStatus.badgeLabel}
              {user?.name ? ` · ${user.name}` : ""}
            </p>
            {pricingCtx.planStatus.proExpired ? (
              <span className="text-[11px] font-semibold text-[var(--ink)]">
                · Renew Pro (₹199/mo) below
              </span>
            ) : pricingCtx.planStatus.trialExpired ? (
              <span className="text-[11px] font-semibold text-[var(--ink)]">
                · Choose RoleLoop Pro (₹199/mo) to restore access
              </span>
            ) : pricingCtx.planStatus.planSelectionPending ? (
              <span className="text-[11px] font-semibold text-[var(--ink)]">
                · Choose Free Starter or Pro below
              </span>
            ) : null}
          </div>
          {!planLocked && (
            <Button
              type="button"
              size="sm"
              className="!h-7 !px-2.5 text-[11px] shrink-0"
              onClick={() => {
                window.location.href = user?.roleSelected === false ? "/" : "/workspace";
              }}
            >
              {user?.roleSelected === false ? "Choose Role in Lobby →" : "Go to Workspace →"}
            </Button>
          )}
        </Card>
      )}

      <PricingPlansSection
        currentUser={user}
        planStatus={pricingCtx?.planStatus ?? null}
        razorpayConfigured={pricingCtx?.razorpayConfigured ?? true}
        highlightPro={upgradeHighlighted}
        compactHeader
        onStartFreeTrial={() => {
          router.push("/?mode=register");
        }}
      />

      <div className="rounded-[var(--r-lg)] border-2 border-[var(--ink)] bg-[var(--paper-2)] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-[var(--ink-2)] shadow-[var(--sh-sm)]">
        <div className="space-y-1">
          <p className="font-mono text-[10px] font-black uppercase tracking-wider text-[var(--ink-3)]">
            For Colleges &amp; Placement Cells (B2B Bulk Licensing)
          </p>
          <p className="text-xs sm:text-sm font-extrabold text-[var(--ink)]">
            Onboarding 100–3,000+ students? Launch a tracked Campus Batch + Recruiter Shortlist.
          </p>
          <p className="text-[11px]">
            Includes instant student code onboarding, Cohort Progress Tracker, and live ATS Recruiter Shortlist links.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Link href="/recruiter/VIT-2026" className="btn press !h-9 px-3 text-xs bg-[var(--surface)]">
            View Recruiter Shortlist Demo
          </Link>
          <Link href="/?portal=institute" className="btn btn-primary press !h-9 px-3.5 text-xs">
            Apply for Campus Pilot &rarr;
          </Link>
        </div>
      </div>
    </div>
  );

  if (pricingCtx?.authenticated || user) {
    return (
      <AppShell
        groupName="Account & Billing"
        activeRoleLabel={pricingCtx?.planStatus.badgeLabel ?? "Plans & Billing"}
        activeRoleColor="yellow"
        portfolioUsername={user?.githubUsername}
        currentUser={user}
      >
        {pageBody}
      </AppShell>
    );
  }

  return (
    <div className="min-h-dvh bg-[var(--paper)] text-[var(--ink)] flex flex-col overflow-x-clip">
      <header className="sticky top-0 z-40 w-full border-b-2 border-[var(--ink)] bg-[var(--surface)] pt-[env(safe-area-inset-top)]">
        <div className="max-w-7xl mx-auto w-full h-[48px] px-3 sm:px-5 lg:px-8 flex flex-nowrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <BackButton fallbackHref="/" label="Home" hideLabelOnMobile />
            <Link
              href="/"
              className="flex items-center no-underline shrink-0"
              aria-label="RoleLoop Home"
            >
              <RoleLoopBrand size={22} />
            </Link>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <Link href="/?login=required" className="btn btn-primary press !h-8 text-xs">
              Sign In / Register
            </Link>
            <ThemeToggle />
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 py-4">
        {pageBody}
      </main>
    </div>
  );
}
