import { describe, expect, it } from "vitest";
import { getUserPlanStatus, PRICING_PLANS } from "../../src/domain/plans";
import {
  getStudentPlanContext,
  registerStudent,
  reviewProUpgradeRequest,
  submitProUpgradeRequest,
  submitStudentDailyTask,
} from "../../src/repositories/store";

describe("Pricing Plans, 5-Day Free Starter Trial & RoleLoop Pro Upgrade Flow", () => {
  it("matches approved pricing numbers (₹0 / 5 days vs ₹300 -> ₹199/mo)", () => {
    expect(PRICING_PLANS.freeTrial.priceInr).toBe(0);
    expect(PRICING_PLANS.freeTrial.periodLabel).toBe("/ 5 days");
    expect(PRICING_PLANS.pro.originalPriceInr).toBe(300);
    expect(PRICING_PLANS.pro.priceInr).toBe(199);
  });

  it("gives individual self-serve registrations 5-day Free Starter (gates Visual Hub & Exams until Pro)", () => {
    const email = `trial_${Date.now()}@testmail.in`;
    const reg = registerStudent({
      name: "Kiran Trial",
      email,
      isIndividualLearner: true,
      password: "TrialUser123",
      emailVerified: true,
    });

    expect(reg.user.planTier).toBe("free_trial");
    const status = getUserPlanStatus(reg.user);
    expect(status.tier).toBe("free_trial");
    expect(status.trialDaysLeft).toBe(5);
    expect(status.trialExpired).toBe(false);
    expect(status.canUseVisualHub).toBe(false);
    expect(status.canUseExamsAndQuestions).toBe(false);
    expect(status.canAccessAllProjects).toBe(false);

    // Expired trial blocks submissions cleanly until upgraded
    const expiredStatus = getUserPlanStatus({
      ...reg.user,
      trialEndsAt: new Date(Date.now() - 3600_000).toISOString(),
    });
    expect(expiredStatus.trialExpired).toBe(true);
    expect(expiredStatus.trialDaysLeft).toBe(0);

    reg.user.trialEndsAt = new Date(Date.now() - 3600_000).toISOString();
    expect(() =>
      submitStudentDailyTask(reg.user.id, "t-1", { notes: "test expired" })
    ).toThrow(/5-day Free Starter trial has ended/i);

    // Submitting a Pro upgrade request and approving unlocks full RoleLoop Pro!
    const req = submitProUpgradeRequest({
      userId: reg.user.id,
      name: reg.user.name,
      email,
      upiReference: "UPI4123456789",
    });
    expect(req.amountInr).toBe(199);
    expect(req.status).toBe("pending");

    const approved = reviewProUpgradeRequest(req.id, "approved");
    expect(approved.status).toBe("approved");

    const ctx = getStudentPlanContext(reg.user.id);
    expect(ctx.planStatus.tier).toBe("pro");
    expect(ctx.planStatus.hasProAccess).toBe(true);
    expect(ctx.planStatus.canUseVisualHub).toBe(true);
    expect(ctx.planStatus.canUseExamsAndQuestions).toBe(true);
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
    expect(demoStatus.canUseExamsAndQuestions).toBe(true);

    const campusStatus = getUserPlanStatus({
      userType: "student",
      institutionId: "inst-vit",
      planTier: "pro",
    });
    expect(campusStatus.hasProAccess).toBe(true);
  });
});
