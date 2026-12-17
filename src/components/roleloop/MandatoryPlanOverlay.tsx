"use client";

import React, { useRef } from "react";
import { Lock, LogOut, Sparkles } from "lucide-react";
import type { UserPlanStatus } from "../../domain/plans";
import type { User } from "../../domain/types";
import { SESSION_AUTH_EVENT } from "./SessionGuard";
import { useDialogFocusTrap } from "./useDialogFocusTrap";
import { PricingPlansSection } from "./PricingPlansSection";
import { RoleLoopBrand } from "./RoleLoopLogo";
import { Button, Label, Mark } from "./ui";

export interface MandatoryPlanOverlayProps {
  user?: User | null;
  planStatus: UserPlanStatus;
  razorpayConfigured?: boolean;
  /** Optional live workspace view to display blurred behind the overlay */
  backgroundContent?: React.ReactNode;
}

function DefaultBlurredWorkspaceBackdrop({ user }: { user?: User | null }) {
  const firstName = user?.name ? user.name.split(" ")[0] : "Engineer";
  return (
    <div className="min-h-dvh bg-[var(--paper)] text-[var(--ink)] flex overflow-hidden">
      {/* Non-clickable sidebar preview matching Screenshot 1 */}
      <aside
        className="hidden lg:flex flex-col shrink-0 border-r-2 border-[var(--ink)] bg-[var(--surface)]"
        style={{ width: "var(--sidebar-width)" }}
      >
        <div className="h-[48px] px-3 border-b-2 border-[var(--ink)] flex items-center">
          <RoleLoopBrand size={22} />
        </div>
        <div className="p-3 space-y-2.5 text-xs font-bold">
          <div className="rounded-[var(--r)] border border-[var(--line-mid)] bg-[var(--paper-2)] p-2.5">
            <span className="font-mono text-[10px] uppercase text-[var(--ink-3)] block">
              Active Track · Project 1 · Week 1
            </span>
            <span className="text-xs font-extrabold">ShopFast Commerce</span>
          </div>
          {[
            { label: "Visual Learning Hub", pro: false },
            { label: "Coding Playground", pro: false },
            { label: "My Role Workspace", pro: false },
            { label: "Verified Portfolio", pro: false },
          ].map((item, idx) => (
            <div
              key={item.label}
              className={`rounded-[var(--r)] px-2.5 py-2 border flex items-center justify-between gap-2 ${
                idx === 2
                  ? "border-[var(--ink)] bg-[var(--paper)]"
                  : "border-transparent text-[var(--ink-2)]"
              }`}
            >
              <span>{item.label}</span>
              {item.pro && (
                <span className="inline-flex items-center gap-0.5 rounded bg-[var(--yellow)] border border-[var(--ink)] px-1.5 py-0.5 font-mono text-[9px] font-black text-[#111]">
                  Pro
                </span>
              )}
            </div>
          ))}
        </div>
      </aside>

      {/* Main Lobby skeleton cards */}
      <div className="flex-1 flex flex-col min-w-0">
        <div className="h-[48px] px-5 border-b-2 border-[var(--ink)] bg-[var(--surface)] flex items-center justify-between">
          <Mark color="yellow">Project 1 · Starter Ready</Mark>
          <span className="font-mono text-xs text-[var(--ink-2)]">
            @{user?.githubUsername ?? "student"}
          </span>
        </div>

        <div className="p-5 sm:p-7 space-y-5 max-w-6xl w-full mx-auto">
          <div className="rounded-[var(--r-lg)] border-2 border-[var(--ink)] border-l-[6px] bg-[var(--surface)] px-5 py-4 flex items-center justify-between">
            <div>
              <span className="font-mono text-xs text-[var(--ink-2)]">
                {user?.name ?? "Verified Student"} · {user?.college ?? "RoleLoop Cohort"}
              </span>
              <p className="headline text-2xl sm:text-3xl mt-1">Welcome back, {firstName}</p>
            </div>
            <span className="btn btn-primary text-xs">Open My Role Workspace</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="rounded-[var(--r)] border-2 border-[var(--ink)] bg-[var(--canvas)] p-4 h-36 space-y-2">
              <Label>Today&apos;s Task</Label>
              <p className="font-extrabold text-sm">Project 1 of 4 · 5-Day Express</p>
              <p className="text-xs text-[var(--ink-2)]">Days 1–5 Starter Workspace</p>
            </div>
            <div className="rounded-[var(--r)] border-2 border-[var(--ink)] bg-[var(--canvas)] p-4 h-36 space-y-2">
              <Label>Visual Learning Hub</Label>
              <p className="font-extrabold text-sm">Track 1 SQL Free (57 Lessons)</p>
              <p className="text-xs text-[var(--ink-2)]">Tracks 2–12 with RoleLoop Pro</p>
            </div>
            <div className="rounded-[var(--r)] border-2 border-[var(--ink)] bg-[var(--canvas)] p-4 h-36 space-y-2">
              <Label>Coding Playground</Label>
              <p className="font-extrabold text-sm">5 Browser IDE Consoles</p>
              <p className="text-xs text-[var(--ink-2)]">Java, Python, JS, SQL &amp; HTML</p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
            <div className="md:col-span-7 rounded-[var(--r)] border-2 border-[var(--ink)] bg-[var(--canvas)] p-5 h-44" />
            <div className="md:col-span-5 rounded-[var(--r)] border border-[var(--line-mid)] bg-[var(--paper-2)] p-5 h-44" />
          </div>
        </div>
      </div>
    </div>
  );
}

export function MandatoryPlanOverlay({
  user,
  planStatus,
  razorpayConfigured = true,
  backgroundContent,
}: MandatoryPlanOverlayProps) {
  const isExpired = Boolean(planStatus.trialExpired);
  const isIpBlocked = false;
  const dialogRef = useRef<HTMLDivElement | null>(null);

  useDialogFocusTrap(true, dialogRef);

  async function handleSignOut() {
    try {
      localStorage.removeItem("roleloop_user");
      localStorage.removeItem("roleloop_institute");
      localStorage.removeItem("roleloop_last_active");
    } catch {
      // ignore storage errors
    }
    window.dispatchEvent(new Event(SESSION_AUTH_EVENT));
    await fetch("/api/auth", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "logout" }),
    }).catch(() => {});
    window.location.href = "/";
  }

  return (
    <div className="relative min-h-dvh overflow-hidden">
      {/* Visible but blurred and non-clickable application dashboard */}
      <div
        aria-hidden="true"
        className="pointer-events-none select-none blur-[6px] opacity-80"
      >
        {backgroundContent ?? <DefaultBlurredWorkspaceBackdrop user={user} />}
      </div>

      {/* Centered, non-dismissible Pricing Selection Overlay */}
      <div
        ref={dialogRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label="Choose Your RoleLoop Plan"
        className="fixed inset-0 z-50 flex items-start sm:items-center justify-center bg-[var(--ink)]/35 backdrop-blur-md p-3 sm:p-6 pt-[max(0.75rem,env(safe-area-inset-top,0px))] pb-[max(0.75rem,env(safe-area-inset-bottom,0px))] overflow-y-auto overscroll-contain"
      >
        <div className="w-full max-w-4xl rounded-[var(--r-lg)] border-2 border-[var(--ink)] bg-[var(--paper)] p-3.5 sm:p-5 shadow-[var(--sh-xl)] space-y-3 my-auto">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[var(--line-soft)]">
            <div className="flex flex-wrap items-center gap-2">
              <Mark color={isExpired || isIpBlocked ? "coral" : "yellow"}>
                {isExpired || isIpBlocked ? (
                  <Lock className="h-3 w-3 mr-1 inline" />
                ) : (
                  <Sparkles className="h-3 w-3 mr-1 inline" />
                )}
                {isExpired
                  ? "5-Day Trial Ended · Pro Plan Required"
                  : isIpBlocked
                    ? "Shared Wi-Fi Detected · Enter Campus Code or Upgrade"
                    : "Start Day 1 Free (or Unlock All 100 Projects)"}
              </Mark>
              {user?.name && (
                <span className="text-xs font-bold text-[var(--ink-2)]">
                  {user.name}
                </span>
              )}
            </div>

            <Button
              type="button"
              size="sm"
              onClick={() => void handleSignOut()}
              className="!h-8 text-xs"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign Out
            </Button>
          </div>

          <PricingPlansSection
            compactHeader
            currentUser={user}
            planStatus={planStatus}
            razorpayConfigured={razorpayConfigured}
          />

          <p className="text-[11px] font-medium text-center text-[var(--ink-3)] pt-1 border-t border-[var(--line-soft)]">
            {isExpired
              ? "Your 5-day free trial ended. Complete RoleLoop Pro (₹199/mo) checkout to continue."
              : isIpBlocked
                ? "Joining from a college workshop Wi-Fi? Enter your Campus Event Code above or unlock RoleLoop Pro (₹199/mo)."
                : "Click Start Day 1 Free → for Visual Track 1 + Project 1 (Days 1–5), or unlock RoleLoop Pro (₹199/mo)."}
          </p>
        </div>
      </div>
    </div>
  );
}
