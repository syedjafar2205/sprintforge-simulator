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
  bulkRegisterStudentsFromCsv,
  createCommercialInstitution,
  getStudentPlanContext,
  grantProAccessByEmail,
  listInstitutions,
  registerStudent,
  removeInstitutionByAdmin,
  resetStoreForTests,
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

    // Unrestricted 14-role switching works cleanly across roles anytime
    const switchedWs = switchSandboxRole(reg.user.id, "devops");
    expect(switchedWs.progress.roleId).toBe("devops");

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

  it("keeps campus college users unlocked cleanly and denies Pro to free_trial even if legacy demo flags are set", () => {
    const blockedTrial = getUserPlanStatus({
      userType: "student",
      institutionId: "inst-open-cohort",
      planTier: "free_trial",
      isSandboxTester: true,
      isDemoAdvanceEnabled: true,
    });
    expect(blockedTrial.hasProAccess).toBe(false);
    expect(blockedTrial.canUseVisualHub).toBe(false);

    const campusStatus = getUserPlanStatus({
      userType: "student",
      institutionId: "inst-vit",
      planTier: "pro",
    });
    expect(campusStatus.hasProAccess).toBe(true);
  });

  it("sets 30-day proExpiresAt on Pro activation, expires access cleanly after 30 days, and extends on renewal", () => {
    const email = `pro_expiry_${Date.now()}@testmail.in`;
    const reg = registerStudent({
      name: "Meera Pro",
      email,
      isIndividualLearner: true,
      password: "ProUser123",
      emailVerified: true,
      requirePlanSelection: true,
    });

    const activated = activateStudentProSubscription({
      userId: reg.user.id,
      email,
      razorpayOrderId: "order_pro_exp_1",
      razorpayPaymentId: "pay_pro_exp_1",
    });
    expect(activated.proExpiresAt).toBeTruthy();

    const activeStatus = getUserPlanStatus(activated);
    expect(activeStatus.hasProAccess).toBe(true);
    expect(activeStatus.proExpired).toBe(false);
    expect(activeStatus.proDaysLeft).toBeGreaterThanOrEqual(29);
    const activeClaim = getStudentSessionPlanClaim(activated);
    expect(activeClaim.planState).toBe("pro");
    expect(typeof activeClaim.proExpiresMs).toBe("number");

    // Simulate 31 days later -> Pro access cleanly expires and forces renewal (no free trial eligibility)
    const after31Days = new Date(Date.now() + 31 * 86_400_000);
    const expiredStatus = getUserPlanStatus(activated, after31Days);
    expect(expiredStatus.hasProAccess).toBe(false);
    expect(expiredStatus.proExpired).toBe(true);
    expect(expiredStatus.eligibleForFreeTrial).toBe(false);
    expect(getStudentSessionPlanClaim(activated, after31Days).planState).toBe("pending");

    // Explicitly expire user record & verify daily submission throws renewal prompt
    activated.proExpiresAt = new Date(Date.now() - 60_000).toISOString();
    expect(() =>
      submitStudentDailyTask(activated.id, "t-1", { notes: "attempt while pro expired" })
    ).toThrow(/Pro.*ended|Renew RoleLoop Pro/i);

    // Renewal restores Pro cleanly for another 30 days, and a second early renewal stacks cleanly
    const renewed = activateStudentProSubscription({
      userId: activated.id,
      email,
      razorpayOrderId: "order_pro_exp_2",
      razorpayPaymentId: "pay_pro_exp_2",
    });
    const renewedEnd = Date.parse(renewed.proExpiresAt!);
    expect(renewedEnd).toBeGreaterThan(Date.now() + 28 * 86_400_000);
    const extended = activateStudentProSubscription({
      userId: activated.id,
      email,
      razorpayOrderId: "order_pro_exp_3",
      razorpayPaymentId: "pay_pro_exp_3",
    });
    expect(Date.parse(extended.proExpiresAt!)).toBeGreaterThan(renewedEnd + 25 * 86_400_000);
  });

  it("unlocks Visual Track 1 FREE for starter trial, uses RoleLoop-native pricing copy, exempts Campus Event Code from shared Wi-Fi IP cap, and supports GitHub-optional CSV", () => {
    resetStoreForTests();
    const combinedFeatureText = [
      ...PRICING_PLANS.freeTrial.features.map((f) => f.text),
      ...PRICING_PLANS.pro.features.map((f) => f.text),
    ].join(" | ");
    expect(combinedFeatureText).not.toMatch(/Jira|GitHub|Figma|Contentful|Postman|Sentry/i);
    expect(combinedFeatureText).toContain("Sprint Board");
    expect(combinedFeatureText).toContain("Code Review Gate");
    expect(combinedFeatureText).toContain("SQL Lab");
    expect(combinedFeatureText).toContain("API Tester");
    expect(combinedFeatureText).toContain("Bug Monitor");
    expect(PRICING_PLANS.freeTrial.ctaLabel).toMatch(/Start Day 1 Free/i);

    const s1 = registerStudent({
      name: "Stage Student 1",
      email: "aud1@testmail.in",
      isIndividualLearner: true,
      password: "Password123",
      emailVerified: true,
      requirePlanSelection: true,
    });
    const s2 = registerStudent({
      name: "Stage Student 2",
      email: "aud2@testmail.in",
      isIndividualLearner: true,
      password: "Password123",
      emailVerified: true,
      requirePlanSelection: true,
    });
    const sharedWifiIp = "203.0.113.88";
    activateStudentFreeTrial(s1.user.id, sharedWifiIp);
    const s1Status = getUserPlanStatus(s1.user);
    expect(s1Status.canUseStarterVisualTrack).toBe(true);
    expect(s1Status.canUseVisualHub).toBe(false);

    // Multiple free accounts on the same IP activate cleanly with zero IP restriction
    activateStudentFreeTrial(s2.user.id, sharedWifiIp);
    const s2Status = getUserPlanStatus(s2.user);
    expect(s2Status.canUseStarterVisualTrack).toBe(true);
    expect(s2.user.planSelectionPending).toBe(false);

    // GitHub-optional 2-column CSV bulk upload auto-generates unique RoleLoop usernames
    const csvRes = bulkRegisterStudentsFromCsv(
      "inst-vit",
      "name,email\nAsha Nair,asha.nogh@vit.ac.in\nKarthik Rao,karthik.nogh@vit.ac.in"
    );
    expect(csvRes.createdCount).toBe(2);
    expect(csvRes.errors).toEqual([]);
  });

  it("allows SuperAdmin Grant Pro Access by Email to unlock a registered Free account cleanly", async () => {
    resetStoreForTests();
    const email = `owner_${Date.now()}@gmail.com`;
    const reg = registerStudent({
      name: "Live Owner",
      email,
      isIndividualLearner: true,
      password: "OwnerPassword123",
      emailVerified: true,
      requirePlanSelection: true,
    });

    expect(getStudentPlanContext(reg.user.id).planStatus.hasProAccess).toBe(false);

    const granted = await grantProAccessByEmail({ email, durationDays: 365 });
    expect(granted.userId).toBe(reg.user.id);
    expect(granted.durationDays).toBe(365);

    const ctx = getStudentPlanContext(reg.user.id);
    expect(ctx.planStatus.tier).toBe("pro");
    expect(ctx.planStatus.hasProAccess).toBe(true);
    expect(ctx.planStatus.canUseVisualHub).toBe(true);
    expect(ctx.planStatus.canUseCompanyTools).toBe(true);
    expect(ctx.planStatus.canUseExamsAndQuestions).toBe(true);
    expect(ctx.planStatus.proDaysLeft).toBeGreaterThanOrEqual(360);

    await expect(
      grantProAccessByEmail({ email: "nobody_registered@gmail.com", durationDays: 30 })
    ).rejects.toThrow(/No registered student/i);
  });

  it("allows SuperAdmin to remove custom institutions while protecting OPEN-COHORT", () => {
    resetStoreForTests();
    const created = createCommercialInstitution({
      name: "Test Tech College",
      code: "TTC-2026",
      adminEmail: "admin@ttc.edu",
      city: "Pune",
      seatLimit: 100,
    });
    const student = registerStudent({
      name: "TTC Student",
      email: "student@ttc.edu",
      institutionCode: "TTC-2026",
      password: "Strong@Pass99",
      emailVerified: true,
    });

    expect(() => removeInstitutionByAdmin("inst-open-cohort")).toThrow(/Open Cohort/i);

    const res = removeInstitutionByAdmin(created.id);
    expect(res.removedId).toBe(created.id);
    expect(res.reassignedStudents).toBeGreaterThanOrEqual(1);
    expect(listInstitutions().some((i) => i.id === created.id)).toBe(false);
    expect(student.user.institutionId).toBe("inst-open-cohort");
  });
});
