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
    <div className="max-w-6xl w-full mx-auto space-y-6">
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
          className="p-4 flex flex-wrap items-center justify-between gap-3"
        >
          <div className="space-y-0.5">
            <Label>
              {pricingCtx.planStatus.proExpired
                ? "Monthly Pro Pass Ended · Renewal Required"
                : pricingCtx.planStatus.trialExpired
                  ? "5-Day Free Trial Ended · Payment Required"
                  : pricingCtx.planStatus.planSelectionPending
                    ? "Step 2 of 2 · Choose Your Plan"
                    : "Account & Billing"}
            </Label>
            <p className="headline text-base sm:text-lg">
              {pricingCtx.planStatus.badgeLabel}
              {user?.name ? ` · ${user.name}` : ""}
            </p>
            {pricingCtx.planStatus.proExpired ? (
              <p className="text-xs font-semibold text-[var(--ink)]">
                Your 30-day RoleLoop Pro pass has ended. Renew below (₹199/mo) to restore full 100-project &amp; Visual Learning access.
              </p>
            ) : (
              pricingCtx.planStatus.trialExpired && (
                <p className="text-xs font-semibold text-[var(--ink)]">
                  Your 5-day free trial is over. You are not eligible for ₹0 again—choose RoleLoop Pro (₹199/mo) to restore access.
                </p>
              )
            )}
            {pricingCtx.planStatus.planSelectionPending && (
              <p className="text-xs font-semibold text-[var(--ink)]">
                Activate your 1-time 5-day Free Trial or upgrade to Pro (₹199/mo) below to unlock your Workspace.
              </p>
            )}
          </div>
          {!planLocked && (
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                size="sm"
                onClick={() => {
                  window.location.href = "/workspace";
                }}
              >
                Go to My Role Workspace
              </Button>
            </div>
          )}
        </Card>
      )}

      <PricingPlansSection
        currentUser={user}
        planStatus={pricingCtx?.planStatus ?? null}
        razorpayConfigured={pricingCtx?.razorpayConfigured ?? true}
        highlightPro={upgradeHighlighted}
        onStartFreeTrial={() => {
          router.push("/?mode=register");
        }}
      />

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2">
        <Card className="p-4 space-y-1.5">
          <Label>How Does Free Starter Work?</Label>
          <p className="text-xs text-[var(--ink-2)] leading-relaxed">
            Every new student gets <strong>1 one-time 5-day Free Trial</strong> inside{" "}
            <strong>Project 1</strong> (`Java, Python, JS/TS, SQL, HTML`) with no card required. After 5 days, Pro is required.
          </p>
        </Card>
        <Card className="p-4 space-y-1.5">
          <Label>What Unlocks With ₹199/mo Pro?</Label>
          <p className="text-xs text-[var(--ink-2)] leading-relaxed">
            Instant access to all <strong>100 projects</strong>, <strong>14 IT roles</strong>, all{" "}
            <strong>414 visual lessons</strong>, <strong>120 interview Qs</strong>,{" "}
            <strong>40 exams</strong>, tools lab, and your verified public portfolio.
          </p>
        </Card>
        <Card className="p-4 space-y-1.5">
          <Label>Hiring for a College / Placement Batch?</Label>
          <p className="text-xs text-[var(--ink-2)] leading-relaxed">
            Placement cells can onboard 100–2,000+ students with verified Recruiter Shortlist access via the{" "}
            <Link href="/?portal=institute" className="font-bold underline text-[var(--accent)]">
              Institute Portal
            </Link>
            .
          </p>
        </Card>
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

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
        {pageBody}
      </main>
    </div>
  );
}
