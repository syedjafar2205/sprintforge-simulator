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
        <div
          className={`rounded-2xl border px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 shadow-[var(--sh-sm)] ${
            pricingCtx.planStatus.trialExpired
              ? "border-rose-500/35 bg-rose-500/10"
              : pricingCtx.planStatus.planSelectionPending
                ? "border-[#4F46E5]/35 bg-[#4F46E5]/10"
                : "border-emerald-500/35 bg-emerald-500/10"
          }`}
        >
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            <span className="inline-flex items-center rounded-md bg-[var(--surface)] border border-[var(--line-soft)] px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-[var(--ink-2)] shrink-0">
              {pricingCtx.planStatus.proExpired
                ? "Pro Ended"
                : pricingCtx.planStatus.trialExpired
                  ? "Trial Ended"
                  : pricingCtx.planStatus.planSelectionPending
                    ? "Step 2 of 2"
                    : "Active Plan"}
            </span>
            <p className="headline text-sm sm:text-base truncate text-[var(--ink)]">
              {pricingCtx.planStatus.badgeLabel}
              {user?.name ? ` · ${user.name}` : ""}
            </p>
            {pricingCtx.planStatus.proExpired ? (
              <span className="text-[11px] font-semibold text-[var(--ink-2)]">
                · Renew Pro (₹199/mo or ₹1,199/yr) below
              </span>
            ) : pricingCtx.planStatus.trialExpired ? (
              <span className="text-[11px] font-semibold text-[var(--ink-2)]">
                · Choose RoleLoop Pro (₹199/mo or ₹1,199/yr) to restore access
              </span>
            ) : pricingCtx.planStatus.planSelectionPending ? (
              <span className="text-[11px] font-semibold text-[var(--ink-2)]">
                · Choose Free Starter or Pro below
              </span>
            ) : null}
          </div>
          {!planLocked && (
            <Button
              type="button"
              size="sm"
              variant="primary"
              className="!h-7 !px-3 text-[11px] shrink-0"
              onClick={() => {
                window.location.href = "/learn";
              }}
            >
              Go to Learning Hub →
            </Button>
          )}
        </div>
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
      <header className="sticky top-0 z-40 w-full border-b border-[var(--line-mid)] bg-[var(--surface)]/95 backdrop-blur-sm pt-[env(safe-area-inset-top)]">
        <div className="max-w-7xl mx-auto w-full h-[56px] px-2.5 sm:px-5 lg:px-8 flex flex-nowrap items-center justify-between gap-1.5 sm:gap-2">
          <div className="flex items-center gap-1.5 sm:gap-2.5 min-w-0">
            <BackButton fallbackHref="/" label="Home" hideLabelOnMobile className="!h-11 !w-11 sm:!h-9 sm:!w-auto" />
            <Link
              href="/"
              className="flex items-center min-h-[44px] sm:min-h-0 no-underline shrink-0"
              aria-label="RoleLoop Home"
            >
              <RoleLoopBrand size={32} />
            </Link>
          </div>
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <Link
              href="/?login=required"
              className="btn btn-primary press !h-11 !px-3.5 sm:!h-9 sm:!px-3.5 text-xs whitespace-nowrap"
            >
              <span className="sm:hidden">Sign In</span>
              <span className="hidden sm:inline">Sign In / Register</span>
            </Link>
            <ThemeToggle className="!h-11 !w-11 !p-0 sm:!h-9 sm:!w-auto sm:!px-2.5" />
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 py-4">
        {pageBody}
      </main>
    </div>
  );
}
