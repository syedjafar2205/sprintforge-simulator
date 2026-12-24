"use client";

import React, { useRef, useState } from "react";
import Link from "next/link";
import { CheckCircle2, CreditCard, Lock, Sparkles, XCircle, Zap } from "lucide-react";
import {
  PRICING_PLANS,
  PRO_PLAN_OPTIONS,
  getUserPlanStatus,
  type ProPlanOptionId,
  type UserPlanStatus,
} from "../../domain/plans";
import { TOTAL_VISUAL_LESSONS } from "../../domain/visual-syllabus/catalog";
import type { User } from "../../domain/types";
import { Button, Card, Label, Mark } from "./ui";
import { SESSION_AUTH_EVENT } from "./SessionGuard";

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => {
      open: () => void;
      on: (event: string, handler: (resp: { error?: { description?: string } }) => void) => void;
    };
  }
}

export interface PricingPlansSectionProps {
  currentUser?: User | null;
  planStatus?: UserPlanStatus | null;
  razorpayConfigured?: boolean;
  onStartFreeTrial?: () => void;
  onOpenLogin?: () => void;
  onPaymentSuccess?: (updatedUser?: User, planStatus?: UserPlanStatus) => void;
  redirectPathAfterUpgrade?: string | null;
  highlightPro?: boolean;
  compactHeader?: boolean;
}

function loadRazorpayCheckoutScript(): Promise<boolean> {
  if (typeof window === "undefined") return Promise.resolve(false);
  if (window.Razorpay) return Promise.resolve(true);
  return new Promise((resolve) => {
    const existing = document.querySelector<HTMLScriptElement>(
      'script[src="https://checkout.razorpay.com/v1/checkout.js"]'
    );
    if (existing) {
      existing.addEventListener("load", () => resolve(Boolean(window.Razorpay)), { once: true });
      existing.addEventListener("error", () => resolve(false), { once: true });
      return;
    }
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.async = true;
    script.onload = () => resolve(Boolean(window.Razorpay));
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

export function PricingPlansSection({
  currentUser,
  planStatus,
  razorpayConfigured = true,
  onStartFreeTrial,
  onOpenLogin,
  onPaymentSuccess,
  redirectPathAfterUpgrade = "/workspace",
  highlightPro = false,
  compactHeader = false,
}: PricingPlansSectionProps) {
  const effectiveStatus = planStatus ?? (currentUser ? getUserPlanStatus(currentUser) : null);

  const [trialBusy, setTrialBusy] = useState(false);
  const [proBusy, setProBusy] = useState(false);
  const trialBusyRef = useRef(false);
  const proBusyRef = useRef(false);
  const [selectedProPlanId, setSelectedProPlanId] = useState<ProPlanOptionId>("pro_monthly");
  const [campusEventCode, setCampusEventCode] = useState("");
  const [showCampusCodeInput, setShowCampusCodeInput] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const activeProOption = PRO_PLAN_OPTIONS[selectedProPlanId];

  const isSignedInStudent = Boolean(currentUser && currentUser.userType === "student");
  const isProActive = Boolean(
    isSignedInStudent &&
      effectiveStatus &&
      effectiveStatus.tier === "pro" &&
      effectiveStatus.hasProAccess
  );
  const isTrialActive = Boolean(
    isSignedInStudent &&
      effectiveStatus &&
      effectiveStatus.tier === "free_trial" &&
      !effectiveStatus.planSelectionPending &&
      !effectiveStatus.trialExpired
  );
  const isTrialExpired = Boolean(isSignedInStudent && effectiveStatus?.trialExpired);
  const isIpExceeded = false;
  const freeTrialDisallowed = Boolean(
    isSignedInStudent &&
      effectiveStatus &&
      (effectiveStatus.freeTrialUsed ||
        effectiveStatus.trialExpired ||
        !effectiveStatus.eligibleForFreeTrial)
  );

  async function handleStartTrial() {
    if (trialBusyRef.current) return;
    setStatusMsg(null);
    if (!isSignedInStudent) {
      onStartFreeTrial?.();
      return;
    }
    const cleanCampusCode = campusEventCode.trim();
    if (isIpExceeded && !cleanCampusCode) {
      setShowCampusCodeInput(true);
      setStatusMsg({
        ok: false,
        text: "Shared college Wi-Fi limit reached on this IP. Enter your Campus Event Code below (e.g. VIT-2026) or purchase RoleLoop Pro (₹199/mo).",
      });
      return;
    }
    if (freeTrialDisallowed && !(isIpExceeded && cleanCampusCode && !effectiveStatus?.freeTrialUsed)) {
      setStatusMsg({
        ok: false,
        text: "Your one-time 5-day Free Trial has already been claimed. Complete RoleLoop Pro checkout below to continue.",
      });
      return;
    }
    trialBusyRef.current = true;
    setTrialBusy(true);
    try {
      const res = await fetch("/api/pricing", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "activate_free_trial",
          ...(cleanCampusCode ? { campusEventCode: cleanCampusCode } : {}),
        }),
      });
      const json = (await res.json()) as {
        ok?: boolean;
        error?: string;
        user?: User;
        redirectTo?: string;
      };
      if (!res.ok) {
        setStatusMsg({
          ok: false,
          text: json.error ?? "Could not start Free Trial.",
        });
        return;
      }
      if (json.user) {
        try {
          localStorage.setItem("roleloop_user", JSON.stringify(json.user));
          window.dispatchEvent(new Event(SESSION_AUTH_EVENT));
        } catch {
          // ignore storage errors
        }
      }
      const nextRoute = json.redirectTo ?? "/workspace";
      setStatusMsg({
        ok: true,
        text: "5-Day Free Trial activated! Opening Project -> Role -> Workspace setup...",
      });
      setTimeout(() => {
        window.location.href = nextRoute;
      }, 650);
    } catch {
      setStatusMsg({ ok: false, text: "Network error starting trial. Please retry." });
    } finally {
      trialBusyRef.current = false;
      setTrialBusy(false);
    }
  }

  async function handleUnlockProCheckout() {
    if (proBusyRef.current) return;
    setStatusMsg(null);
    if (!isSignedInStudent) {
      if (onOpenLogin) {
        onOpenLogin();
      } else if (onStartFreeTrial) {
        onStartFreeTrial();
      } else {
        window.location.href = "/?login=required";
      }
      return;
    }

    proBusyRef.current = true;
    setProBusy(true);
    try {
      const orderRes = await fetch("/api/create-order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        cache: "no-store",
        body: JSON.stringify({
          planId: activeProOption.id,
          amount: activeProOption.priceInr * 100,
          currency: "INR",
        }),
      });
      const orderJson = (await orderRes.json()) as {
        ok?: boolean;
        error?: string;
        order_id?: string;
        orderId?: string;
        amount?: number;
        amountPaise?: number;
        currency?: string;
        keyId?: string;
        prefill?: { name?: string; email?: string };
      };
      const resolvedOrderId = orderJson.order_id ?? orderJson.orderId;
      const resolvedKeyId =
        orderJson.keyId ?? process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID ?? "";
      if (!orderRes.ok || !resolvedOrderId || !resolvedKeyId) {
        setStatusMsg({
          ok: false,
          text:
            orderJson.error ??
            "Unable to initialize payment gateway checkout. Please try again shortly.",
        });
        proBusyRef.current = false;
        setProBusy(false);
        return;
      }

      const loaded = await loadRazorpayCheckoutScript();
      if (!loaded || !window.Razorpay) {
        setStatusMsg({
          ok: false,
          text: "Could not load payment gateway checkout script. Check your network connection and retry.",
        });
        proBusyRef.current = false;
        setProBusy(false);
        return;
      }

      const razorpay = new window.Razorpay({
        key: resolvedKeyId,
        amount: orderJson.amount ?? orderJson.amountPaise ?? activeProOption.priceInr * 100,
        currency: orderJson.currency ?? "INR",
        name: `RoleLoop Pro · ${activeProOption.name}`,
        description: `${activeProOption.shortLabel} Full Access · 125 Projects, 14 Roles, ${TOTAL_VISUAL_LESSONS} Visual Lessons & 360 Arena Qs`,
        order_id: resolvedOrderId,
        prefill: orderJson.prefill ?? {},
        theme: { color: "#4F46E5" },
        modal: {
          ondismiss: () => {
            proBusyRef.current = false;
            setProBusy(false);
            setStatusMsg({
              ok: false,
              text: "Checkout closed before payment completed. Click unlock anytime to resume.",
            });
          },
        },
        handler: async (paymentResponse: {
          razorpay_order_id?: string;
          razorpay_payment_id?: string;
          razorpay_signature?: string;
        }) => {
          try {
            const verifyRes = await fetch("/api/verify-payment", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              cache: "no-store",
              body: JSON.stringify({
                razorpay_order_id: paymentResponse.razorpay_order_id,
                razorpay_payment_id: paymentResponse.razorpay_payment_id,
                razorpay_signature: paymentResponse.razorpay_signature,
              }),
            });
            const verifyJson = (await verifyRes.json()) as {
              ok?: boolean;
              error?: string;
              user?: User;
              planStatus?: UserPlanStatus;
            };
            if (!verifyRes.ok) {
              setStatusMsg({
                ok: false,
                text:
                  verifyJson.error ??
                  "Payment verification failed. Contact support@roleloop.in if debited.",
              });
              proBusyRef.current = false;
              setProBusy(false);
              return;
            }
            if (verifyJson.user) {
              try {
                localStorage.setItem("roleloop_user", JSON.stringify(verifyJson.user));
                window.dispatchEvent(new Event(SESSION_AUTH_EVENT));
              } catch {
                // ignore storage errors
              }
            }
            setStatusMsg({
              ok: true,
              text: `Payment verified! RoleLoop Pro (₹${activeProOption.priceInr}${activeProOption.periodLabel}) is now active. Entering Workspace...`,
            });
            proBusyRef.current = false;
            setProBusy(false);
            if (onPaymentSuccess) {
              onPaymentSuccess(verifyJson.user, verifyJson.planStatus);
            } else if (redirectPathAfterUpgrade) {
              setTimeout(() => {
                window.location.href = redirectPathAfterUpgrade;
              }, 650);
            }
          } catch {
            setStatusMsg({
              ok: false,
              text: "Network error while verifying payment signature.",
            });
            proBusyRef.current = false;
            setProBusy(false);
          }
        },
      });

      razorpay.on("payment.failed", (resp) => {
        proBusyRef.current = false;
        setProBusy(false);
        setStatusMsg({
          ok: false,
          text:
            resp?.error?.description ??
            "Payment was declined or failed. Please try another UPI/card method.",
        });
      });

      razorpay.open();
    } catch {
      setStatusMsg({ ok: false, text: "Network error creating payment order." });
      proBusyRef.current = false;
      setProBusy(false);
    }
  }

  const freePlan = PRICING_PLANS.freeTrial;
  const proPlan = PRICING_PLANS.pro;

  return (
    <div className={compactHeader ? "space-y-2.5" : "space-y-5"}>
      <div className={compactHeader ? "flex flex-wrap items-center justify-between gap-2" : "text-center max-w-2xl mx-auto space-y-2"}>
        <div className={compactHeader ? "flex items-center gap-2 flex-wrap" : "flex justify-center"}>
          <Mark color="surface">Plan &amp; Billing</Mark>
          {compactHeader && (
            <h2 className="headline text-lg sm:text-xl">
              Simple Student-Friendly Pricing
            </h2>
          )}
        </div>
        {!compactHeader && (
          <h2 className="headline text-2xl sm:text-4xl">
            Simple Student-Friendly Pricing
          </h2>
        )}
        <p className={compactHeader ? "text-[11px] sm:text-xs text-[var(--ink-2)]" : "text-xs sm:text-sm text-[var(--ink-2)]"}>
          Start 5 days free in Project 1, or unlock all 125 projects, 14 roles, 580+ visual lessons &amp; 360 coding challenges from ₹100/mo on the 1-Year Pass.
        </p>
      </div>

      {statusMsg && (
        <div
          role="status"
          className={`rounded-xl border p-3 text-xs font-bold flex items-center gap-2 ${
            statusMsg.ok
              ? "border-emerald-500/35 bg-emerald-500/10 text-emerald-800 dark:text-emerald-200"
              : "border-rose-500/35 bg-rose-500/10 text-rose-800 dark:text-rose-200"
          }`}
        >
          {statusMsg.ok ? (
            <CheckCircle2 className="h-4 w-4 shrink-0" />
          ) : (
            <XCircle className="h-4 w-4 shrink-0" />
          )}
          <span>{statusMsg.text}</span>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-stretch">
        {/* Plan 1: 5-Day Free Trial */}
        <Card className="p-0 overflow-hidden flex flex-col border border-[var(--line-mid)] bg-[var(--surface)] shadow-[var(--sh-sm)]">
          <div className={compactHeader ? "px-4 py-2.5 border-b border-[var(--line-soft)] bg-[var(--paper-2)] flex items-center justify-between gap-2" : "px-5 py-3.5 border-b border-[var(--line-soft)] bg-[var(--paper-2)] flex items-center justify-between gap-2"}>
            <div className="flex items-center gap-2">
              <span className="h-4 w-4 rounded-full border-2 border-[#4F46E5]/50 inline-flex items-center justify-center">
                {isTrialActive && <span className="h-2 w-2 rounded-full bg-[#4F46E5]" />}
              </span>
              <span className="font-extrabold text-sm text-[var(--ink)]">{freePlan.name}</span>
            </div>
            <span className="rounded-full border border-[var(--line-mid)] bg-[var(--surface)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--ink-2)]">
              {isTrialExpired
                ? "Trial Expired"
                : isTrialActive
                  ? `${effectiveStatus?.trialDaysLeft ?? 5}d Left`
                  : freePlan.pill}
            </span>
          </div>

          <div className={compactHeader ? "p-3.5 flex-1 flex flex-col justify-between gap-2.5" : "p-5 sm:p-6 flex-1 flex flex-col justify-between gap-5"}>
            <div className={compactHeader ? "space-y-2" : "space-y-4"}>
              <div className={compactHeader ? "flex items-baseline justify-between gap-2 pb-1.5 border-b border-dashed border-[var(--line-soft)]" : "text-center space-y-1 pb-3 border-b border-dashed border-[var(--line-soft)]"}>
                <p className={compactHeader ? "text-xs font-extrabold text-[var(--ink-2)]" : "text-xs font-bold text-[var(--ink-2)]"}>{freePlan.subHeading}</p>
                <p className={compactHeader ? "headline text-2xl font-extrabold" : "headline text-3xl sm:text-4xl font-extrabold"}>
                  ₹{freePlan.priceInr}
                  <span className="text-xs font-bold text-[var(--ink-3)] ml-1">
                    {freePlan.periodLabel}
                  </span>
                </p>
                {!compactHeader && (
                  <p className="text-[11px] font-medium text-[var(--ink-3)]">
                    {freePlan.billingNote}
                  </p>
                )}
              </div>

              <ul className={compactHeader ? "space-y-1 text-[11px] leading-snug" : "space-y-2.5 text-xs sm:text-[13px]"}>
                {freePlan.features.map((feat) => (
                  <li key={feat.text} className="flex items-start gap-2">
                    {feat.included ? (
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-[var(--success)] mt-0.5" />
                    ) : (
                      <XCircle className="h-4 w-4 shrink-0 text-[var(--ink-3)] mt-0.5 opacity-60" />
                    )}
                    <span
                      className={
                        feat.included
                          ? "font-semibold text-[var(--ink)]"
                          : "text-[var(--ink-3)] line-through"
                      }
                    >
                      {feat.text}
                    </span>
                  </li>
                ))}
              </ul>
            </div>

            {isTrialExpired ? (
              <div className="rounded-[var(--r)] border border-rose-500/40 bg-rose-500/10 p-3 text-center space-y-1">
                <p className="text-xs font-extrabold text-rose-700 dark:text-rose-300 flex items-center justify-center gap-1.5">
                  <Lock className="h-3.5 w-3.5" />
                  Free Trial Ended — Only Paid Available
                </p>
                <p className="text-[11px] font-medium text-rose-800/90 dark:text-rose-200/90">
                  Your 5-day free trial has expired. Purchase RoleLoop Pro right next door to continue.
                </p>
              </div>
            ) : isTrialActive ? (
              <Button
                type="button"
                variant="default"
                className="w-full"
                onClick={() => {
                  window.location.href = "/workspace";
                }}
              >
                Continue Project 1 Trial ({effectiveStatus?.trialDaysLeft}d left) &rarr;
              </Button>
            ) : isIpExceeded ? (
              <div className="rounded-[var(--r)] border border-rose-500/40 bg-rose-500/10 p-3 text-center space-y-2.5">
                <p className="text-xs font-extrabold text-rose-700 dark:text-rose-300 flex items-center justify-center gap-1.5">
                  <Lock className="h-3.5 w-3.5" />
                  Shared Wi-Fi Limit Reached on This IP
                </p>
                <p className="text-[11px] font-medium text-rose-800/90 dark:text-rose-200/90">
                  Joining from a college lab or auditorium? Enter your Campus Event / Demo Code to start Day 1 Free, or unlock RoleLoop Pro (₹199/mo).
                </p>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    value={campusEventCode}
                    onChange={(e) => setCampusEventCode(e.target.value.toUpperCase())}
                    placeholder="Campus Event Code (e.g. VIT-2026)"
                    aria-label="Campus Event Code"
                    className="flex-1 rounded-[var(--r-sm)] border border-[var(--line-mid)] bg-[var(--field)] px-2.5 py-2 text-xs font-mono font-bold uppercase text-[var(--ink)] placeholder:text-[var(--ink-3)]"
                  />
                  <Button
                    type="button"
                    variant="primary"
                    size="sm"
                    disabled={trialBusy || !campusEventCode.trim()}
                    onClick={handleStartTrial}
                    className="!h-9 whitespace-nowrap"
                  >
                    {trialBusy ? "Activating..." : freePlan.ctaLabel}
                  </Button>
                </div>
              </div>
            ) : (
              <div className="space-y-2">
                <Button
                  type="button"
                  variant="default"
                  className="w-full"
                  disabled={trialBusy || freeTrialDisallowed}
                  onClick={handleStartTrial}
                >
                  {freeTrialDisallowed
                    ? "5-Day Free Trial Already Claimed"
                    : trialBusy
                      ? "Activating Free Trial..."
                      : freePlan.ctaLabel}
                </Button>
                {!freeTrialDisallowed && isSignedInStudent && (
                  <div className="text-center">
                    {!showCampusCodeInput ? (
                      <button
                        type="button"
                        onClick={() => setShowCampusCodeInput(true)}
                        className="text-[11px] font-bold underline text-[var(--ink-3)] hover:text-[var(--ink)]"
                      >
                        In a college workshop? Enter Campus Event Code
                      </button>
                    ) : (
                      <div className="flex items-center gap-1.5 pt-1">
                        <input
                          type="text"
                          value={campusEventCode}
                          onChange={(e) => setCampusEventCode(e.target.value.toUpperCase())}
                          placeholder="Campus Event Code (e.g. VIT-2026)"
                          aria-label="Campus Event Code"
                          className="flex-1 rounded-[var(--r-sm)] border border-[var(--ink)] bg-[var(--canvas)] px-2.5 py-1.5 text-xs font-mono font-bold uppercase"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            setCampusEventCode("");
                            setShowCampusCodeInput(false);
                          }}
                          className="text-[11px] font-bold px-2 py-1 text-[var(--ink-3)] hover:text-[var(--ink)]"
                        >
                          Clear
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        </Card>

        {/* Plan 2: RoleLoop Pro (₹199/mo · ₹499/3mo · ₹1,199/yr via Razorpay Checkout) */}
        <Card
          className={`p-0 overflow-hidden flex flex-col border-2 border-[#4F46E5] shadow-[var(--sh-lg)] bg-[var(--surface)] ${
            highlightPro ? "ring-4 ring-[#4F46E5]/25" : ""
          }`}
        >
          <div className={compactHeader ? "px-4 py-2.5 border-b border-white/10 bg-gradient-to-r from-[#1B1B4B] to-[#312E81] flex items-center justify-between gap-2 text-white" : "px-5 py-3.5 border-b border-white/10 bg-gradient-to-r from-[#1B1B4B] to-[#312E81] flex items-center justify-between gap-2 text-white"}>
            <div className="flex items-center gap-2">
              <span className="h-4 w-4 rounded-full border-2 border-indigo-300 inline-flex items-center justify-center bg-white">
                <span className="h-2 w-2 rounded-full bg-[#4F46E5]" />
              </span>
              <span className="font-extrabold text-sm text-white">{proPlan.name}</span>
            </div>
            <span className="rounded-full bg-[#4F46E5] border border-indigo-300/40 text-white px-2.5 py-0.5 text-[10.5px] font-extrabold">
              {activeProOption.pill}
            </span>
          </div>

          <div className={compactHeader ? "p-3.5 flex-1 flex flex-col justify-between gap-2.5" : "p-5 sm:p-6 flex-1 flex flex-col justify-between gap-5"}>
            <div className={compactHeader ? "space-y-2.5" : "space-y-4"}>
              {/* Duration Switcher: 1 Month (₹199) | 3 Months (₹499) | 1 Year (₹1,199) */}
              <div
                role="tablist"
                aria-label="Choose Pro duration"
                className="grid grid-cols-3 gap-1.5 rounded-xl border border-[var(--line-mid)] bg-[var(--paper-2)] p-1"
              >
                {(Object.values(PRO_PLAN_OPTIONS) as Array<(typeof PRO_PLAN_OPTIONS)[ProPlanOptionId]>).map((opt) => {
                  const activeOpt = opt.id === activeProOption.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      role="tab"
                      aria-selected={activeOpt}
                      onClick={() => setSelectedProPlanId(opt.id)}
                      className={`rounded-lg px-1.5 py-1.5 text-center transition-[background-color,border-color,color] cursor-pointer ${
                        activeOpt
                          ? "bg-[#4F46E5] text-white shadow-sm"
                          : "text-[var(--ink-2)] hover:bg-[var(--surface)] hover:text-[var(--ink)]"
                      }`}
                    >
                      <span className="block text-[10.5px] font-extrabold leading-tight">
                        {opt.shortLabel}
                      </span>
                      <span className="block font-mono text-[10.5px] font-bold opacity-95 tabular-nums">
                        ₹{opt.priceInr.toLocaleString("en-IN")}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className={compactHeader ? "flex items-center justify-between gap-2 pb-2 border-b border-dashed border-[var(--line-soft)]" : "text-center space-y-1.5 pb-3 border-b border-dashed border-[var(--line-soft)]"}>
                <div className="flex items-center gap-1.5 flex-wrap justify-center">
                  <span className="text-xs font-bold line-through text-[var(--ink-3)] tabular-nums">
                    ₹{activeProOption.originalPriceInr.toLocaleString("en-IN")}
                  </span>
                  <span className="inline-flex items-center rounded-full bg-emerald-500/12 border border-emerald-500/30 px-2 py-0.5 font-mono text-[9.5px] font-extrabold text-emerald-700 dark:text-emerald-300">
                    {activeProOption.offerTag}
                  </span>
                </div>
                <p className={compactHeader ? "headline text-2xl sm:text-3xl font-extrabold text-[var(--ink)] tabular-nums" : "headline text-4xl sm:text-5xl font-extrabold text-[var(--ink)] tabular-nums"}>
                  ₹{activeProOption.priceInr.toLocaleString("en-IN")}
                  <span className="text-xs font-bold text-[var(--ink-2)] ml-1">
                    {activeProOption.periodLabel}
                  </span>
                </p>
                {!compactHeader && (
                  <p className="text-[11px] font-medium text-[var(--ink-2)]">
                    {proPlan.billingNote}
                  </p>
                )}
              </div>

              <ul className={compactHeader ? "space-y-1 text-[11px] leading-snug" : "space-y-2.5 text-xs sm:text-[13px]"}>
                {proPlan.features.map((feat) => (
                  <li key={feat.text} className="flex items-start gap-2">
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-[var(--success)] mt-0.5" />
                    <span className="font-semibold text-[var(--ink)]">{feat.text}</span>
                  </li>
                ))}
              </ul>
            </div>

            {isProActive ? (
              <div className="rounded-xl border border-emerald-500/35 bg-emerald-500/12 p-3 text-center text-xs font-extrabold text-emerald-800 dark:text-emerald-200 flex items-center justify-center gap-2">
                <Sparkles className="h-4 w-4 text-emerald-600 dark:text-emerald-300" />
                Active: {effectiveStatus?.badgeLabel} · All Features Unlocked
              </div>
            ) : (
              <div className="space-y-2">
                <Button
                  type="button"
                  variant="primary"
                  size="lg"
                  className="w-full"
                  disabled={proBusy}
                  onClick={handleUnlockProCheckout}
                >
                  <Zap className="h-4 w-4" />
                  {proBusy
                    ? "Opening Razorpay Checkout..."
                    : isSignedInStudent
                      ? `Pay ₹${activeProOption.priceInr.toLocaleString("en-IN")}${activeProOption.periodLabel} & Unlock Pro ->`
                      : activeProOption.id === "pro_monthly"
                        ? proPlan.ctaLabel
                        : `Unlock ${activeProOption.shortLabel} for ₹${activeProOption.priceInr.toLocaleString("en-IN")} ->`}
                </Button>
                <p className="text-[10.5px] font-semibold text-center text-[var(--ink-3)] flex items-center justify-center gap-1.5">
                  <CreditCard className="h-3.5 w-3.5" />
                  {razorpayConfigured
                    ? "Instant activation via Razorpay (UPI, Card, NetBanking)"
                    : "Payment checkout pending server gateway setup"}
                </p>
                <p className="text-[10.5px] font-semibold text-center text-[var(--ink-2)] leading-snug">
                  One-time payment &middot; Does not auto-renew &middot; Prices shown in INR (inclusive of applicable taxes).{" "}
                  <Link href="/refund" className="underline font-bold text-[var(--accent)] hover:text-[var(--ink)]">
                    Refund Policy
                  </Link>
                </p>
                {!isSignedInStudent && (
                  <Label className="block text-center !text-[10px] text-[var(--ink-3)]">
                    Register once &amp; upgrade immediately from any plan
                  </Label>
                )}
              </div>
            )}
          </div>
        </Card>
      </div>

      <div className="rounded-xl border border-[var(--line-mid)] bg-[var(--paper-2)] px-4 py-3 text-center text-xs text-[var(--ink-2)]">
        <strong className="font-extrabold text-[var(--ink)]">
          RoleLoop Pro Unlocks Everything:
        </strong>{" "}
        580+ Visual Lessons (Core CS, Java, Python, SQL &amp; AI), Interactive Interview Prep Studio, 1-Page ATS Portfolio, 360 Coding Challenges, 12 Skill Assessments &amp; 125 Projects · Instant Razorpay activation.
      </div>
    </div>
  );
}
