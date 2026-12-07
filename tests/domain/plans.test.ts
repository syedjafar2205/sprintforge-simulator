import { describe, expect, it } from "vitest";
import {
  computeRazorpayPaymentSignature,
  verifyRazorpayPaymentSignature,
  verifyRazorpayWebhookSignature,
} from "../../src/domain/payment-gateway";
import crypto from "crypto";
import {
  getStudentSessionPlanClaim,
  getUserPlanStatus,
  PRICING_PLANS,
} from "../../src/domain/plans";
import {
  activateStudentFreeTrial,
  activateStudentProSubscription,
  getStudentPlanContext,
  registerStudent,
  submitStudentDailyTask,
  switchSandboxRole,
} from "../../src/repositories/store";

describe("Pricing Plans, Billing Gate, 5-Day Trial Lock & Razorpay Pro Activation", () => {
  it("matches approved pricing numbers (₹0 / 5 days vs ₹300 -> ₹199/mo)", () => {
    expect(PRICING_PLANS.freeTrial.priceInr).toBe(0);
    expect(PRICING_PLANS.freeTrial.periodLabel).toBe("/ 5 days");
    expect(PRICING_PLANS.pro.originalPriceInr).toBe(300);
    expect(PRICING_PLANS.pro.priceInr).toBe(199);
  });

  it("enforces billing gate on new student -> 1-time 5-day Free Trial -> expired lock -> Razorpay Pro unlock", () => {
    const email = `trial_${Date.now()}@testmail.in`;
    const reg = registerStudent({
      name: "Kiran Trial",
      email,
      isIndividualLearner: true,
      password: "TrialUser123",
      emailVerified: true,
      requirePlanSelection: true,
    });

    // Newly registered student starts locked at billing gate
    expect(reg.user.planSelectionPending).toBe(true);
    expect(getStudentSessionPlanClaim(reg.user).planState).toBe("pending");
    expect(() =>
      submitStudentDailyTask(reg.user.id, "t-1", { notes: "bypass attempt" })
    ).toThrow(/select your 1-time 5-day Free Starter/i);

    // Activate 1-time Free Trial
    activateStudentFreeTrial(reg.user.id);
    const activeTrialStatus = getUserPlanStatus(reg.user);
    expect(activeTrialStatus.tier).toBe("free_trial");
    expect(activeTrialStatus.planSelectionPending).toBe(false);
    expect(activeTrialStatus.trialDaysLeft).toBe(5);
    expect(activeTrialStatus.trialExpired).toBe(false);
    expect(activeTrialStatus.canUseVisualHub).toBe(false);
    expect(activeTrialStatus.canUseCompanyTools).toBe(false);
    expect(activeTrialStatus.canUseExamsAndQuestions).toBe(false);
    expect(activeTrialStatus.canAccessAllProjects).toBe(false);
    expect(getStudentSessionPlanClaim(reg.user).planState).toBe("free");

    // Cannot freely rotate into Pro roles while on Free Trial
    expect(() => switchSandboxRole(reg.user.id, "devops")).toThrow(/RoleLoop Pro/i);

    // Expired trial blocks submissions cleanly and rejects second ₹0 trial claim
    reg.user.trialEndsAt = new Date(Date.now() - 3600_000).toISOString();
    expect(getUserPlanStatus(reg.user).trialExpired).toBe(true);
    expect(() =>
      submitStudentDailyTask(reg.user.id, "t-1", { notes: "test expired" })
    ).toThrow(/5-day Free Starter trial has ended/i);
    expect(() => activateStudentFreeTrial(reg.user.id)).toThrow(/already used your one-time/i);

    // Verifies signed Razorpay HMAC checkout & unlocks Pro immediately
    const secret = "rzp_test_secret_123456";
    const orderId = "order_RL999888";
    const paymentId = "pay_RL777666";
    const sig = computeRazorpayPaymentSignature(orderId, paymentId, secret);
    expect(
      verifyRazorpayPaymentSignature({ orderId, paymentId, signature: sig }, secret)
    ).toBe(true);
    expect(
      verifyRazorpayPaymentSignature(
        { orderId, paymentId, signature: sig.replace(/^./, sig[0] === "a" ? "b" : "a") },
        secret
      )
    ).toBe(false);

    activateStudentProSubscription({
      userId: reg.user.id,
      email,
      razorpayOrderId: orderId,
      razorpayPaymentId: paymentId,
    });

    const ctx = getStudentPlanContext(reg.user.id);
    expect(ctx.planStatus.tier).toBe("pro");
    expect(ctx.planStatus.hasProAccess).toBe(true);
    expect(ctx.planStatus.canUseVisualHub).toBe(true);
    expect(ctx.planStatus.canUseCompanyTools).toBe(true);
    expect(ctx.planStatus.canUseExamsAndQuestions).toBe(true);
    expect(getStudentSessionPlanClaim(reg.user).planState).toBe("pro");
  });

  it("validates Razorpay webhook HMAC-SHA256 signatures accurately", () => {
    const body = JSON.stringify({ event: "payment.captured" });
    const whSecret = "whsec_roleloop_test";
    const valid = crypto.createHmac("sha256", whSecret).update(body).digest("hex");
    expect(verifyRazorpayWebhookSignature(body, valid, whSecret)).toBe(true);
    expect(verifyRazorpayWebhookSignature(body, "0".repeat(64), whSecret)).toBe(false);
    expect(verifyRazorpayWebhookSignature(body, "", whSecret)).toBe(false);
  });

  it("keeps demo & campus college users unlocked cleanly", () => {
    const demoStatus = getUserPlanStatus({
      userType: "student",
      institutionId: "inst-open-cohort",
      isSandboxTester: true,
      isDemoAdvanceEnabled: true,
    });
    expect(demoStatus.hasProAccess).toBe(true);
    expect(demoStatus.canUseVisualHub).toBe(true);
    expect(demoStatus.canUseCompanyTools).toBe(true);
    expect(demoStatus.canUseExamsAndQuestions).toBe(true);

    const campusStatus = getUserPlanStatus({
      userType: "student",
      institutionId: "inst-vit",
      planTier: "pro",
    });
    expect(campusStatus.hasProAccess).toBe(true);
  });
});
