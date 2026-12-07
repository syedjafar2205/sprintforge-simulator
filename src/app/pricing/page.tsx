"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { BackButton } from "../../components/roleloop/BackButton";
import { PricingPlansSection } from "../../components/roleloop/PricingPlansSection";
import { RoleLoopBrand } from "../../components/roleloop/RoleLoopLogo";
import { useScreenReady } from "../../components/roleloop/ScreenLoader";
import { Button, Card, Label, Mark, ThemeToggle } from "../../components/roleloop/ui";
import type { UserPlanStatus } from "../../domain/plans";
import type { ProUpgradeRequest, User } from "../../domain/types";

interface PricingApiPayload {
  authenticated: boolean;
  planStatus: UserPlanStatus;
  latestRequest: ProUpgradeRequest | null;
}

export default function PricingPage() {
  const [user, setUser] = useState<User | null>(null);
  const [pricingCtx, setPricingCtx] = useState<PricingApiPayload | null>(null);
  const [loaded, setLoaded] = useState(false);

  useScreenReady(loaded, "Loading plans & billing...");

  useEffect(() => {
    try {
      const saved = localStorage.getItem("roleloop_user");
      if (saved) setUser(JSON.parse(saved) as User);
    } catch {
      // ignore storage errors
    }
    void fetch("/api/pricing")
      .then((r) => (r.ok ? r.json() : null))
      .then((d: PricingApiPayload | null) => {
        if (d) setPricingCtx(d);
      })
      .finally(() => setLoaded(true));
  }, []);

  return (
    <div className="min-h-dvh bg-[var(--paper)] text-[var(--ink)] flex flex-col overflow-x-clip">
      <header className="sticky top-0 z-40 w-full border-b-2 border-[var(--ink)] bg-[var(--surface)] pt-[env(safe-area-inset-top)]">
        <div className="max-w-7xl mx-auto w-full h-[56px] px-3 sm:px-5 lg:px-8 flex flex-nowrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <BackButton fallbackHref="/" label="Home" hideLabelOnMobile />
            <Link
              href="/"
              className="flex items-center no-underline shrink-0"
              aria-label="RoleLoop Home"
            >
              <RoleLoopBrand size={24} />
            </Link>
            <Mark color="yellow" className="hidden sm:inline-flex !text-[10.5px]">
              Plans &amp; Billing
            </Mark>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {pricingCtx?.authenticated ? (
              <Link href="/workspace" className="btn btn-primary press !h-8 sm:!h-9 text-xs">
                Open Workspace
              </Link>
            ) : (
              <Link href="/" className="btn btn-primary press !h-8 sm:!h-9 text-xs">
                Sign In / Try Demo
              </Link>
            )}
            <ThemeToggle />
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-8">
        {pricingCtx?.authenticated && (
          <Card variant="accent" accentColor="mint" className="p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-0.5">
              <Label>Your Current Account Plan</Label>
              <p className="headline text-base sm:text-lg">
                {pricingCtx.planStatus.badgeLabel}
                {user?.name ? ` · ${user.name}` : ""}
              </p>
            </div>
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
          </Card>
        )}

        <PricingPlansSection
          currentUser={user}
          planStatus={pricingCtx?.planStatus ?? null}
          latestRequest={pricingCtx?.latestRequest ?? null}
        />

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2">
          <Card className="p-4 space-y-1.5">
            <Label>How Does Free Starter Work?</Label>
            <p className="text-xs text-[var(--ink-2)] leading-relaxed">
              Every new student gets <strong>5 free days</strong> inside{" "}
              <strong>Project 1</strong> with the full in-browser IDE (`Java, Python, JS/TS, SQL, HTML`) with no card required.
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
      </main>
    </div>
  );
}
