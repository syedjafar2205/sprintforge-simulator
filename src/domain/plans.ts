import type { User } from "./types";

export const FREE_STARTER_TRIAL_DAYS = 5;
export const MAX_FREE_TRIAL_DAYS_PROJECT1 = 5;
export const PRO_MONTHLY_DURATION_DAYS = 30;

export const PRICING_PLANS = {
  freeTrial: {
    id: "free_starter" as const,
    name: "Free Starter",
    pill: "5-Day Free Access",
    originalPriceInr: 0,
    priceInr: 0,
    periodLabel: "/ 5 days",
    subHeading: "5 Days Free Trial",
    billingNote: "No card required · Interactive Demo + First 5 Days of Project 1",
    ctaLabel: "Start Day 1 Free →",
    features: [
      { text: "Visual Learning Track 1 Free (57 SQL & DB Visual Lessons)", included: true },
      { text: "Project 1 Sprint Simulator (5 Days Access)", included: true },
      { text: "Browser IDE (Java, Python, JS/TS, SQL, HTML)", included: true },
      { text: "Visual Learning Tracks 2–12 (Java, Python, System Design & More)", included: false },
      { text: "120 Interview Coding Questions & 40 Auto-Graded Exams", included: false },
      { text: "All 100 Real-World Projects & 500 Sprints", included: false },
      { text: "Full 14-Role Company Rotation", included: false },
      { text: "Interactive Company Tools Lab (Sprint Board, Code Review Gate, SQL Lab)", included: false },
      { text: "Verified Work Portfolio & Recruiter JD Match", included: false },
    ],
  },
  pro: {
    id: "pro_monthly" as const,
    name: "RoleLoop Pro",
    pill: "Early Launch · 34% OFF",
    originalPriceInr: 300,
    priceInr: 199,
    savingsInr: 101,
    periodLabel: "/mo",
    offerTag: "LAUNCH OFFER · SAVE ₹101/MO",
    billingNote: "Billed monthly · Cancel anytime · Instant full access",
    ctaLabel: "Unlock Everything for ₹199/mo ->",
    features: [
      { text: "All 100 Real-World Company Projects (Easy -> Production)", included: true },
      { text: "Complete 14-Role Company Rotation (BA, UI/UX, Dev, QA, DevOps, Security)", included: true },
      { text: "414 Visual Learning Lessons Across All 12 Tech Tracks", included: true },
      { text: "120 Interview Coding Questions & 40 Auto-Graded Exams (Java/Py/JS/SQL)", included: true },
      { text: "Interactive Tools Lab (Sprint Board, Code Review Gate, Design Spec, SQL Lab, API Tester, Bug Monitor)", included: true },
      { text: "Daily Animated Previews, Super Hints & Line-by-Line Expected Results", included: true },
      { text: "Role-Specific Mock Interviews & Squad Standup Reviews", included: true },
      { text: "Verified Public Portfolio Link + ATS Recruiter JD Score", included: true },
    ],
  },
} as const;

export interface UserPlanStatus {
  tier: "free_trial" | "pro" | "demo";
  hasProAccess: boolean;
  canUseVisualHub: boolean;
  canUseStarterVisualTrack: boolean;
  canUseCompanyTools: boolean;
  canUseExamsAndQuestions: boolean;
  canAccessAllProjects: boolean;
  canUseMultiFileStudio: boolean;
  canUseQualityDashboard: boolean;
  planSelectionPending: boolean;
  freeTrialUsed: boolean;
  eligibleForFreeTrial: boolean;
  ipTrialExceeded?: boolean;
  trialDaysLeft: number;
  trialExpired: boolean;
  trialEndsAt?: string;
  proExpired?: boolean;
  proDaysLeft?: number;
  proExpiresAt?: string;
  badgeLabel: string;
}

export interface StudentSessionPlanClaim {
  planState: "pending" | "free" | "pro";
  trialEndsMs?: number;
  proExpiresMs?: number;
}

export function getUserPlanStatus(
  user: Pick<
    User,
    | "userType"
    | "institutionId"
    | "isSandboxTester"
    | "isDemoAdvanceEnabled"
    | "planTier"
    | "planSelectionPending"
    | "freeTrialUsed"
    | "trialEndsAt"
    | "proActivatedAt"
    | "proExpiresAt"
  > | null | undefined,
  now: Date = new Date()
): UserPlanStatus {
  if (!user) {
    return {
      tier: "free_trial",
      hasProAccess: false,
      canUseVisualHub: false,
      canUseStarterVisualTrack: false,
      canUseCompanyTools: false,
      canUseExamsAndQuestions: false,
      canAccessAllProjects: false,
      canUseMultiFileStudio: false,
      canUseQualityDashboard: false,
      planSelectionPending: false,
      freeTrialUsed: false,
      eligibleForFreeTrial: true,
      trialDaysLeft: FREE_STARTER_TRIAL_DAYS,
      trialExpired: false,
      badgeLabel: "Free Starter (5 Days)",
    };
  }

  if (user.isSandboxTester || user.isDemoAdvanceEnabled) {
    return {
      tier: "demo",
      hasProAccess: true,
      canUseVisualHub: true,
      canUseStarterVisualTrack: true,
      canUseCompanyTools: true,
      canUseExamsAndQuestions: true,
      canAccessAllProjects: true,
      canUseMultiFileStudio: true,
      canUseQualityDashboard: true,
      planSelectionPending: false,
      freeTrialUsed: Boolean(user.freeTrialUsed),
      eligibleForFreeTrial: false,
      trialDaysLeft: FREE_STARTER_TRIAL_DAYS,
      trialExpired: false,
      badgeLabel: "Demo Full Preview",
    };
  }

  const isCampusMember = Boolean(
    user.institutionId &&
      user.institutionId !== "inst-open-cohort" &&
      user.institutionId !== "inst-ind"
  );
  if (user.planTier === "pro" || user.userType !== "student" || isCampusMember) {
    if (!isCampusMember && user.userType === "student" && user.planTier === "pro") {
      const expiresMs = user.proExpiresAt
        ? Date.parse(user.proExpiresAt)
        : user.proActivatedAt
          ? Date.parse(user.proActivatedAt) + PRO_MONTHLY_DURATION_DAYS * 86_400_000
          : null;
      if (expiresMs !== null && Number.isFinite(expiresMs)) {
        const diffMs = expiresMs - now.getTime();
        const proExpired = diffMs <= 0;
        const expiresIso = new Date(expiresMs).toISOString();
        if (proExpired) {
          return {
            tier: "pro",
            hasProAccess: false,
            canUseVisualHub: false,
            canUseStarterVisualTrack: false,
            canUseCompanyTools: false,
            canUseExamsAndQuestions: false,
            canAccessAllProjects: false,
            canUseMultiFileStudio: false,
            canUseQualityDashboard: false,
            planSelectionPending: false,
            freeTrialUsed: true,
            eligibleForFreeTrial: false,
            trialDaysLeft: 0,
            trialExpired: true,
            proExpired: true,
            proDaysLeft: 0,
            proExpiresAt: expiresIso,
            badgeLabel: "Pro Expired · Renew ₹199",
          };
        }
        const proDaysLeft = Math.max(1, Math.ceil(diffMs / 86_400_000));
        return {
          tier: "pro",
          hasProAccess: true,
          canUseVisualHub: true,
          canUseStarterVisualTrack: true,
          canUseCompanyTools: true,
          canUseExamsAndQuestions: true,
          canAccessAllProjects: true,
          canUseMultiFileStudio: true,
          canUseQualityDashboard: true,
          planSelectionPending: false,
          freeTrialUsed: Boolean(user.freeTrialUsed),
          eligibleForFreeTrial: false,
          trialDaysLeft: 0,
          trialExpired: false,
          proExpired: false,
          proDaysLeft,
          proExpiresAt: expiresIso,
          badgeLabel: "Pro · ₹199/mo",
        };
      }
    }
    return {
      tier: "pro",
      hasProAccess: true,
      canUseVisualHub: true,
      canUseStarterVisualTrack: true,
      canUseCompanyTools: true,
      canUseExamsAndQuestions: true,
      canAccessAllProjects: true,
      canUseMultiFileStudio: true,
      canUseQualityDashboard: true,
      planSelectionPending: false,
      freeTrialUsed: Boolean(user.freeTrialUsed),
      eligibleForFreeTrial: false,
      trialDaysLeft: 0,
      trialExpired: false,
      proExpired: false,
      badgeLabel: user.planTier === "pro" ? "Pro · ₹199/mo" : "Campus License",
    };
  }

  if (user.planTier === "free_trial") {
    const planSelectionPending = Boolean(user.planSelectionPending);
    const hasUsedTrialFlag = Boolean(user.freeTrialUsed || !planSelectionPending);
    if (planSelectionPending) {
      return {
        tier: "free_trial",
        hasProAccess: false,
        canUseVisualHub: false,
        canUseStarterVisualTrack: false,
        canUseCompanyTools: false,
        canUseExamsAndQuestions: false,
        canAccessAllProjects: false,
        canUseMultiFileStudio: false,
        canUseQualityDashboard: false,
        planSelectionPending: true,
        freeTrialUsed: hasUsedTrialFlag,
        eligibleForFreeTrial: !hasUsedTrialFlag,
        trialDaysLeft: FREE_STARTER_TRIAL_DAYS,
        trialExpired: false,
        trialEndsAt: user.trialEndsAt,
        badgeLabel: "Choose Plan to Start",
      };
    }

    const endMs = user.trialEndsAt
      ? Date.parse(user.trialEndsAt)
      : now.getTime() + FREE_STARTER_TRIAL_DAYS * 86_400_000;
    const diffMs = endMs - now.getTime();
    const trialExpired = diffMs <= 0;
    const trialDaysLeft = trialExpired ? 0 : Math.max(1, Math.ceil(diffMs / 86_400_000));
    return {
      tier: "free_trial",
      hasProAccess: false,
      canUseVisualHub: false,
      canUseStarterVisualTrack: !trialExpired,
      canUseCompanyTools: false,
      canUseExamsAndQuestions: false,
      canAccessAllProjects: false,
      canUseMultiFileStudio: false,
      canUseQualityDashboard: false,
      planSelectionPending: false,
      freeTrialUsed: true,
      eligibleForFreeTrial: false,
      trialDaysLeft,
      trialExpired,
      trialEndsAt: user.trialEndsAt,
      badgeLabel: trialExpired
        ? "Trial Ended · Upgrade ₹199"
        : `Free Trial · ${trialDaysLeft}d Left`,
    };
  }

  return {
    tier: "pro",
    hasProAccess: true,
    canUseVisualHub: true,
    canUseStarterVisualTrack: true,
    canUseCompanyTools: true,
    canUseExamsAndQuestions: true,
    canAccessAllProjects: true,
    canUseMultiFileStudio: true,
    canUseQualityDashboard: true,
    planSelectionPending: false,
    freeTrialUsed: Boolean(user.freeTrialUsed),
    eligibleForFreeTrial: false,
    trialDaysLeft: 0,
    trialExpired: false,
    badgeLabel: "Active Access",
  };
}

export function getStudentSessionPlanClaim(
  user: Pick<
    User,
    | "userType"
    | "institutionId"
    | "isSandboxTester"
    | "isDemoAdvanceEnabled"
    | "planTier"
    | "planSelectionPending"
    | "freeTrialUsed"
    | "trialEndsAt"
    | "proActivatedAt"
    | "proExpiresAt"
  > | null | undefined,
  now: Date = new Date()
): StudentSessionPlanClaim {
  const plan = getUserPlanStatus(user, now);
  if (plan.planSelectionPending || plan.trialExpired || plan.proExpired) {
    return { planState: "pending" };
  }
  if (plan.hasProAccess) {
    const proExpiresMs = plan.proExpiresAt ? Date.parse(plan.proExpiresAt) : undefined;
    return {
      planState: "pro",
      ...(typeof proExpiresMs === "number" && Number.isFinite(proExpiresMs)
        ? { proExpiresMs }
        : {}),
    };
  }
  const endMs = user?.trialEndsAt ? Date.parse(user.trialEndsAt) : undefined;
  return {
    planState: "free",
    ...(typeof endMs === "number" && Number.isFinite(endMs) ? { trialEndsMs: endMs } : {}),
  };
}
