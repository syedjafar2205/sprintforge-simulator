import { describe, expect, it } from "vitest";
import {
  PRO_ANNUAL_DURATION_DAYS,
  PRO_PLAN_OPTIONS,
  PRO_QUARTERLY_DURATION_DAYS,
  resolveProDurationDaysFromAmountPaise,
  resolveProPlanOption,
} from "../../src/domain/plans";
import {
  activateStudentProSubscription,
  getStudentPlanContext,
  registerStudent,
  resetStoreForTests,
} from "../../src/repositories/store";

describe("Pro Plan Durations & Razorpay Server Amount Mapping", () => {
  it("resolves monthly, quarterly (90d), and annual (365d) Pro options accurately", () => {
    expect(Object.keys(PRO_PLAN_OPTIONS)).toHaveLength(3);
    expect(resolveProPlanOption("pro_monthly").priceInr).toBe(199);
    expect(resolveProPlanOption("pro_monthly").durationDays).toBe(30);

    expect(resolveProPlanOption("pro_quarterly").priceInr).toBe(499);
    expect(resolveProPlanOption("pro_quarterly").durationDays).toBe(PRO_QUARTERLY_DURATION_DAYS);
    expect(resolveProPlanOption("pro_quarterly").durationDays).toBe(90);

    expect(resolveProPlanOption("pro_annual").priceInr).toBe(1199);
    expect(resolveProPlanOption("pro_annual").durationDays).toBe(PRO_ANNUAL_DURATION_DAYS);
    expect(resolveProPlanOption("pro_annual").durationDays).toBe(365);

    expect(resolveProPlanOption("unknown_plan").id).toBe("pro_monthly");
  });

  it("maps paid Razorpay paise amounts directly to server-enforced Pro durations", () => {
    expect(resolveProDurationDaysFromAmountPaise(19900)).toBe(30);
    expect(resolveProDurationDaysFromAmountPaise(49900)).toBe(90);
    expect(resolveProDurationDaysFromAmountPaise(119900)).toBe(365);
    expect(resolveProDurationDaysFromAmountPaise(undefined)).toBe(30);
  });

  it("activates 90-day and 365-day Pro subscriptions with matching expiry days left", () => {
    resetStoreForTests();
    const qUser = registerStudent({
      name: "Quarter Buyer",
      email: "quarter@example.com",
      isIndividualLearner: true,
      password: "StrongPassword123",
      emailVerified: true,
      requirePlanSelection: true,
    });
    activateStudentProSubscription({
      userId: qUser.user.id,
      razorpayOrderId: "order_q_1",
      razorpayPaymentId: "pay_q_1",
      durationDays: 90,
    });
    const qCtx = getStudentPlanContext(qUser.user.id);
    expect(qCtx.planStatus.hasProAccess).toBe(true);
    expect(qCtx.planStatus.proDaysLeft).toBeGreaterThanOrEqual(89);
    expect(qCtx.planStatus.proDaysLeft).toBeLessThanOrEqual(91);

    const yUser = registerStudent({
      name: "Annual Buyer",
      email: "annual@example.com",
      isIndividualLearner: true,
      password: "StrongPassword123",
      emailVerified: true,
      requirePlanSelection: true,
    });
    activateStudentProSubscription({
      userId: yUser.user.id,
      razorpayOrderId: "order_y_1",
      razorpayPaymentId: "pay_y_1",
      durationDays: 365,
    });
    const yCtx = getStudentPlanContext(yUser.user.id);
    expect(yCtx.planStatus.hasProAccess).toBe(true);
    expect(yCtx.planStatus.proDaysLeft).toBeGreaterThanOrEqual(364);
    expect(yCtx.planStatus.proDaysLeft).toBeLessThanOrEqual(366);
  });
});
