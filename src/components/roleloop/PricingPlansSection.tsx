"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Check,
  CheckCircle2,
  Loader2,
  Sparkles,
  X,
} from "lucide-react";
import { PRICING_PLANS, type UserPlanStatus } from "../../domain/plans";
import type { ProUpgradeRequest, User } from "../../domain/types";
import { Button, Card, Input, Label, Mark } from "./ui";

export interface PricingPlansSectionProps {
  currentUser?: User | null;
  planStatus?: UserPlanStatus | null;
  latestRequest?: ProUpgradeRequest | null;
  onStartFreeTrial?: () => void;
  compactHeader?: boolean;
}

export function PricingPlansSection({
  currentUser,
  planStatus,
  latestRequest: initialRequest = null,
  onStartFreeTrial,
  compactHeader = false,
}: PricingPlansSectionProps) {
  const router = useRouter();
  const [modalOpen, setModalOpen] = useState(false);
  const [name, setName] = useState(currentUser?.name ?? "");
  const [email, setEmail] = useState(currentUser?.email ?? "");
  const [upiReference, setUpiReference] = useState("");
  const [note, setNote] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [trialBusy, setTrialBusy] = useState(false);
  const [trialErr, setTrialErr] = useState<string | null>(null);
  const [submitErr, setSubmitErr] = useState<string | null>(null);
  const [submittedReq, setSubmittedReq] = useState<ProUpgradeRequest | null>(
    initialRequest
  );

  const freePlan = PRICING_PLANS.freeTrial;
  const proPlan = PRICING_PLANS.pro;
  const isProAlready =
    planStatus?.hasProAccess && planStatus.tier === "pro";
  const freeTrialBlocked = Boolean(
    currentUser && planStatus && !planStatus.eligibleForFreeTrial
  );
  const trialEnded = Boolean(planStatus?.trialExpired);

  function handleOpenUpgradeModal() {
    if (currentUser?.name && !name) setName(currentUser.name);
    if (currentUser?.email && !email) setEmail(currentUser.email);
    setSubmitErr(null);
    setModalOpen(true);
  }

  async function handleFreeCta() {
    setTrialErr(null);
    if (!currentUser) {
      if (onStartFreeTrial) {
        onStartFreeTrial();
        return;
      }
      router.push("/?mode=register");
      return;
    }

    if (planStatus?.eligibleForFreeTrial) {
      setTrialBusy(true);
      try {
        const res = await fetch("/api/pricing", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "activate_free_trial" }),
        });
        const data = (await res.json()) as {
          ok?: boolean;
          user?: User;
          error?: string;
        };
        if (!res.ok || !data.ok) {
          setTrialErr(
            data.error ??
              "Not eligible for 5-day free trial again. Upgrade to RoleLoop Pro."
          );
          return;
        }
        if (data.user) {
          localStorage.setItem("roleloop_user", JSON.stringify(data.user));
          localStorage.setItem("roleloop_last_active", String(Date.now()));
          window.dispatchEvent(new Event("roleloop:auth-changed"));
        }
        window.location.href = "/workspace";
      } catch {
        setTrialErr("Network error activating free trial. Please retry.");
      } finally {
        setTrialBusy(false);
      }
      return;
    }

    if (!trialEnded && !planStatus?.planSelectionPending) {
      router.push("/workspace");
    }
  }

  async function handleSubmitProUpgrade(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setSubmitErr(null);
    try {
      const res = await fetch("/api/pricing", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim(),
          upiReference: upiReference.trim(),
          note: note.trim() || undefined,
        }),
      });
      const json = (await res.json()) as {
        ok?: boolean;
        request?: ProUpgradeRequest;
        error?: string;
      };
      if (!res.ok) {
        setSubmitErr(json.error ?? "Could not submit Pro upgrade request.");
        return;
      }
      if (json.request) setSubmittedReq(json.request);
      setUpiReference("");
      setNote("");
    } catch {
      setSubmitErr("Network error submitting Pro request. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section id="pricing-plans" className="w-full space-y-6">
      <div className="space-y-2">
        <Mark color="yellow" className="!text-[10.5px] uppercase tracking-wider">
          Plan &amp; Billing
        </Mark>
        <h2
          className={
            compactHeader
              ? "headline text-2xl sm:text-3xl"
              : "display text-3xl sm:text-4xl"
          }
        >
          Simple Student-Friendly Pricing
        </h2>
        <p className="text-xs sm:text-sm font-medium text-[var(--ink-2)] max-w-3xl leading-relaxed">
          Try free for 5 days in Project 1, or unlock all 100 real-company sprints,
          14 IT roles, Visual Learning Hub &amp; coding exams for less than ₹7/day.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Card 1: Free Starter (₹0 / 5 days) */}
        <Card className="lg:col-span-5 flex flex-col overflow-hidden p-0">
          <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3.5 border-b-2 border-[var(--ink)] bg-[var(--paper-2)]">
            <div className="flex items-center gap-2.5 text-sm sm:text-base font-black text-[var(--ink)]">
              <span
                className="inline-block h-4 w-4 rounded-full border-2 border-[var(--ink)] bg-[var(--surface)] shrink-0"
                aria-hidden="true"
              />
              <span>{freePlan.name}</span>
            </div>
            <span className="rounded-full border-2 border-[var(--ink)] bg-[var(--surface)] px-3 py-0.5 font-mono text-[10.5px] font-black text-[var(--ink)]">
              {freePlan.pill}
            </span>
          </div>

          <div className="px-5 pt-6 pb-5 text-center space-y-1.5">
            <p className="text-[11.5px] font-bold text-[var(--ink-3)]">
              {freePlan.subHeading}
            </p>
            <div className="flex items-baseline justify-center gap-1">
              <span className="text-2xl font-black text-[var(--ink)]">₹</span>
              <span className="display text-5xl leading-none text-[var(--ink)]">
                {freePlan.priceInr}
              </span>
              <span className="text-sm font-bold text-[var(--ink-2)]">
                {freePlan.periodLabel}
              </span>
            </div>
            <p className="text-xs font-semibold text-[var(--ink-3)] pt-1">
              {freePlan.billingNote}
            </p>
          </div>

          <div className="mx-5 border-t-2 border-dotted border-[var(--line-mid)]" />

          <ul className="px-5 py-5 space-y-3 flex-1">
            {freePlan.features.map((feat) => (
              <li
                key={feat.text}
                className={`flex items-start gap-2.5 text-xs sm:text-[13px] leading-snug ${
                  feat.included
                    ? "font-semibold text-[var(--ink)]"
                    : "font-medium text-[var(--ink-3)] line-through"
                }`}
              >
                {feat.included ? (
                  <span
                    className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[var(--success)] text-white text-[10.5px] font-black mt-0.5"
                    aria-hidden="true"
                  >
                    <Check className="h-3 w-3 stroke-[3]" />
                  </span>
                ) : (
                  <span
                    className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-[var(--ink-3)] text-[var(--ink-3)] text-[10px] font-bold mt-0.5"
                    aria-hidden="true"
                  >
                    <X className="h-3 w-3" />
                  </span>
                )}
                <span>{feat.text}</span>
              </li>
            ))}
          </ul>

          <div className="px-5 pb-5 pt-1 space-y-2">
            {trialErr && (
              <p className="text-xs font-bold text-[var(--danger)]">{trialErr}</p>
            )}
            <Button
              type="button"
              size="lg"
              variant="default"
              disabled={
                trialBusy ||
                isProAlready ||
                Boolean(
                  currentUser &&
                    planStatus &&
                    !planStatus.eligibleForFreeTrial &&
                    (trialEnded || planStatus.freeTrialUsed)
                )
              }
              onClick={() => void handleFreeCta()}
              className="w-full"
            >
              {trialBusy
                ? "Activating 5-Day Trial..."
                : isProAlready
                  ? "Included in Pro"
                  : currentUser && planStatus?.eligibleForFreeTrial
                    ? "Activate 5-Day Free Trial (₹0)"
                    : freeTrialBlocked
                      ? "Free Trial Already Used (₹0 Unavailable)"
                      : freePlan.ctaLabel}
            </Button>
          </div>
        </Card>

        {/* Card 2: RoleLoop Pro (₹300̶ -> ₹199/mo) */}
        <Card
          variant="accent"
          accentColor="surface"
          className="lg:col-span-7 flex flex-col overflow-hidden p-0 shadow-[var(--sh-lg)]"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3.5 border-b-2 border-[var(--ink)] bg-[var(--yellow)] text-[#111]">
            <div className="flex items-center gap-2.5 text-sm sm:text-base font-black text-[#111]">
              <span
                className="inline-block h-4 w-4 rounded-full border-2 border-[#111] bg-[var(--accent)] shadow-[inset_0_0_0_2.5px_#f8f5ee] shrink-0"
                aria-hidden="true"
              />
              <span>{proPlan.name}</span>
            </div>
            <span className="rounded-full border-2 border-[#111] bg-[var(--acid)] px-3 py-0.5 font-mono text-[10.5px] font-black text-[#111]">
              {proPlan.pill}
            </span>
          </div>

          <div className="px-5 pt-6 pb-5 text-center space-y-1.5">
            <div className="flex flex-wrap items-center justify-center gap-2.5">
              <span className="text-xl font-black text-[var(--ink-3)] line-through decoration-[var(--danger)] decoration-[2.5px]">
                ₹{proPlan.originalPriceInr}
              </span>
              <span className="rounded-[var(--r-sm)] border-2 border-[var(--ink)] bg-[var(--coral)] px-2 py-0.5 font-mono text-[10.5px] font-black text-[#111]">
                {proPlan.offerTag}
              </span>
            </div>
            <div className="flex items-baseline justify-center gap-1">
              <span className="text-2xl font-black text-[var(--ink)]">₹</span>
              <span className="display text-5xl sm:text-6xl leading-none text-[var(--ink)]">
                {proPlan.priceInr}
              </span>
              <span className="text-base font-bold text-[var(--ink-2)]">
                {proPlan.periodLabel}
              </span>
            </div>
            <p className="text-xs font-semibold text-[var(--ink-3)] pt-1">
              {proPlan.billingNote}
            </p>
          </div>

          <div className="mx-5 border-t-2 border-dotted border-[var(--line-mid)]" />

          <ul className="px-5 py-5 space-y-3 flex-1">
            {proPlan.features.map((feat) => (
              <li
                key={feat.text}
                className="flex items-start gap-2.5 text-xs sm:text-[13px] font-semibold leading-snug text-[var(--ink)]"
              >
                <span
                  className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[var(--success)] text-white text-[10.5px] font-black mt-0.5"
                  aria-hidden="true"
                >
                  <Check className="h-3 w-3 stroke-[3]" />
                </span>
                <span>{feat.text}</span>
              </li>
            ))}
          </ul>

          <div className="px-5 pb-5 pt-1">
            {isProAlready ? (
              <Button
                type="button"
                size="lg"
                variant="accent"
                accentColor="acid"
                onClick={() => router.push("/workspace")}
                className="w-full"
              >
                <CheckCircle2 className="h-4 w-4" />
                RoleLoop Pro Active · Open Workspace
              </Button>
            ) : (
              <Button
                type="button"
                size="lg"
                variant="primary"
                onClick={handleOpenUpgradeModal}
                className="w-full"
              >
                <Sparkles className="h-4 w-4" />
                {proPlan.ctaLabel}
              </Button>
            )}
          </div>
        </Card>
      </div>

      {/* Pro Upgrade / UPI Activation Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-3 sm:p-5 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-label="Unlock RoleLoop Pro for ₹199/mo"
          onClick={() => setModalOpen(false)}
        >
          <div
            className="w-full max-w-lg rounded-[var(--r)] border-2 border-[var(--ink)] bg-[var(--paper)] text-[var(--ink)] shadow-[var(--sh-xl)] overflow-hidden my-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2 px-5 py-3.5 border-b-2 border-[var(--ink)] bg-[var(--yellow)] text-[#111]">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 shrink-0" />
                <span className="headline text-base sm:text-lg">
                  Unlock RoleLoop Pro · ₹199/mo
                </span>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Close Pro Upgrade Modal"
                className="btn press !h-8 !w-8 !p-0 bg-white text-[#111]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              <div className="rounded-[var(--r-sm)] border-2 border-[var(--ink)] bg-[var(--surface)] p-3.5 space-y-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Label>Early Launch Offer Summary</Label>
                  <Mark color="acid" className="!text-[10px]">
                    <span className="line-through opacity-60 mr-1">₹300</span> ₹199 / month
                  </Mark>
                </div>
                <p className="text-xs text-[var(--ink-2)] leading-relaxed pt-1">
                  Pay <strong>₹199</strong> via UPI or submit your activation request below to unlock all{" "}
                  <strong>100 Projects</strong>, <strong>14 Roles</strong>,{" "}
                  <strong>414 Visual Lessons</strong>, <strong>120 Interview Qs</strong> &amp;{" "}
                  <strong>40 Coding Exams</strong>. Need instant help? Email{" "}
                  <a
                    href="mailto:support@roleloop.in"
                    className="font-bold underline text-[var(--accent)]"
                  >
                    support@roleloop.in
                  </a>
                  .
                </p>
              </div>

              {submittedReq ? (
                <Card variant="accent" accentColor="acid" className="p-4 space-y-2">
                  <p className="text-sm font-black flex items-center gap-1.5">
                    <CheckCircle2 className="h-4 w-4 text-[var(--success)]" />
                    Pro Activation Request Submitted!
                  </p>
                  <p className="text-xs text-[var(--ink-2)]">
                    Request ID: <strong>{submittedReq.id}</strong> · Email:{" "}
                    <strong>{submittedReq.email}</strong> · Reference:{" "}
                    <strong>{submittedReq.upiReference}</strong>
                  </p>
                  <p className="text-xs font-semibold text-[var(--ink)]">
                    Your account upgrades to RoleLoop Pro immediately once verified.
                  </p>
                  <Button
                    type="button"
                    size="sm"
                    variant="primary"
                    onClick={() => setModalOpen(false)}
                    className="mt-1"
                  >
                    Done
                  </Button>
                </Card>
              ) : (
                <form onSubmit={handleSubmitProUpgrade} className="space-y-3">
                  <div className="space-y-1">
                    <Label htmlFor="pro-req-name">Student Full Name</Label>
                    <Input
                      id="pro-req-name"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="e.g., Aarav Mehta"
                      required
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="pro-req-email">Registered RoleLoop Email</Label>
                    <Input
                      id="pro-req-email"
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="student@college.edu"
                      required
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="pro-req-ref">
                      UPI Transaction Ref / Upgrade Request Note
                    </Label>
                    <Input
                      id="pro-req-ref"
                      value={upiReference}
                      onChange={(e) => setUpiReference(e.target.value)}
                      placeholder="e.g., UPI Ref 412985... or Request Invoice Link"
                      required
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="pro-req-note">College / Phone (Optional)</Label>
                    <Input
                      id="pro-req-note"
                      value={note}
                      onChange={(e) => setNote(e.target.value)}
                      placeholder="Optional note or phone number"
                    />
                  </div>
                  {submitErr && (
                    <p className="text-xs font-bold text-[var(--danger)]">
                      {submitErr}
                    </p>
                  )}
                  <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                    <Button
                      type="button"
                      variant="default"
                      onClick={() => setModalOpen(false)}
                    >
                      Cancel
                    </Button>
                    <Button
                      type="submit"
                      variant="primary"
                      disabled={submitting}
                    >
                      {submitting ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin" />
                          Submitting...
                        </>
                      ) : (
                        "Submit ₹199/mo Activation Request"
                      )}
                    </Button>
                  </div>
                </form>
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
