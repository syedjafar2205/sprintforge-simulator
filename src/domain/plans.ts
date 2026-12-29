import type { User } from "./types";

export const FREE_STARTER_TRIAL_DAYS = 5;
export const MAX_FREE_TRIAL_DAYS_PROJECT1 = 5;
export const PRO_MONTHLY_DURATION_DAYS = 30;
export const PRO_QUARTERLY_DURATION_DAYS = 90;
export const PRO_ANNUAL_DURATION_DAYS = 365;

export type ProPlanOptionId = "pro_monthly" | "pro_quarterly" | "pro_annual";

export interface ProPlanOption {
  id: ProPlanOptionId;
  name: string;
  shortLabel: string;
  priceInr: number;
  originalPriceInr: number;
  durationDays: number;
  periodLabel: string;
  offerTag: string;
  pill: string;
}

export const PRO_PLAN_OPTIONS: Record<ProPlanOptionId, ProPlanOption> = {
  pro_monthly: {
    id: "pro_monthly",
    name: "1 Month Pro",
    shortLabel: "1 Month",
    priceInr: 199,
    originalPriceInr: 300,
    durationDays: PRO_MONTHLY_DURATION_DAYS,
    periodLabel: "/mo",
    offerTag: "SAVE ₹101 · 34% OFF",
    pill: "34% OFF",
  },
  pro_quarterly: {
    id: "pro_quarterly",
    name: "3-Month Placement Sprint",
    shortLabel: "3 Months",
    priceInr: 499,
    originalPriceInr: 597,
    durationDays: PRO_QUARTERLY_DURATION_DAYS,
    periodLabel: "/ 3 mo",
    offerTag: "SAVE ₹98 · ₹166/MO",
    pill: "MOST POPULAR",
  },
  pro_annual: {
    id: "pro_annual",
    name: "1-Year Campus Pass",
    shortLabel: "1 Year",
    priceInr: 1199,
    originalPriceInr: 2388,
    durationDays: PRO_ANNUAL_DURATION_DAYS,
    periodLabel: "/ yr",
    offerTag: "SAVE ₹1,189 (50% OFF) · ₹100/MO",
    pill: "BEST VALUE · 50% OFF",
  },
};

export function resolveProPlanOption(planId?: string): ProPlanOption {
  if (planId === "pro_quarterly") return PRO_PLAN_OPTIONS.pro_quarterly;
  if (planId === "pro_annual") return PRO_PLAN_OPTIONS.pro_annual;
  return PRO_PLAN_OPTIONS.pro_monthly;
}

export function resolveProDurationDaysFromAmountPaise(amountPaise?: number): number {
  if (!Number.isFinite(amountPaise)) return PRO_MONTHLY_DURATION_DAYS;
  if ((amountPaise ?? 0) >= PRO_PLAN_OPTIONS.pro_annual.priceInr * 100) {
    return PRO_ANNUAL_DURATION_DAYS;
  }
  if ((amountPaise ?? 0) >= PRO_PLAN_OPTIONS.pro_quarterly.priceInr * 100) {
    return PRO_QUARTERLY_DURATION_DAYS;
  }
  return PRO_MONTHLY_DURATION_DAYS;
}

export const PRICING_PLANS = {
  freeTrial: {
    id: "free_starter" as const,
    name: "Free Starter",
    pill: "5-Day Free Access",
    originalPriceInr: 0,
    priceInr: 0,
    periodLabel: "/ 5 days",
    subHeading: "5 Days Free Trial",
    billingNote: "No card required · Track 1 Visual Lessons + First 5 Days of Project 1",
    ctaLabel: "Start Day 1 Free →",
    features: [
      { text: "Visual Learning Track 1 Free (57 SQL & DB Visual Lessons)", included: true },
      { text: "AI Academy Starter (5 Free Visual Lessons (4 Starter + 1 Visual Story) + Live AI-101 Lab)", included: true },
      { text: "Coding Arena Starter (15 Easy Challenges · Python/Java/SQL)", included: true },
      { text: "Project 1 Sprint Simulator (5 Days Access) + Browser IDE", included: true },
      { text: "360 Coding Arena Problems & 40 Auto-Graded Exams", included: false },
      { text: "All 125 Real Projects (100 Core + 25 Live AI Labs)", included: false },
      { text: "Full 14-Role Company Rotation & Company Tools Lab", included: false },
      { text: "10 Weekly Qualifier Placement Mocks (300 Qs)", included: false },
      { text: "Verified Public Portfolio & Recruiter JD Match", included: false },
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
    billingNote: "Flexible passes: ₹199/mo · ₹499/3mo · ₹1,199/yr · Instant full access",
    ctaLabel: "Unlock Everything for ₹199/mo ->",
    features: [
      { text: "All 125 Real Projects (100 Core Sprints + 25 Live AI Labs)", included: true },
      { text: "Complete 14-Role Company Rotation (BA, UI/UX, Dev, QA, DevOps, Security)", included: true },
      { text: "582 Visual Track Lessons across 18 Tracks (496 unique; Java & Python share 86 DSA animations) + 142 Additional AI Academy Lessons (638 Unique Lessons Total)", included: true },
      { text: "360 Coding Arena Challenges (Py/Java/SQL) & 40 Auto-Graded Exams", included: true },
      { text: "10 Weekly Qualifier Placement Mocks (300 Aptitude + Coding Qs)", included: true },
      { text: "Interactive Company Tools Lab (Sprint Board, Code Review Gate, SQL Lab, API Tester, Bug Monitor)", included: true },
      { text: "Daily Animated Previews, Super Hints & Mock Interviews", included: true },
      { text: "Verified Public Portfolio, Shareable Proof + ATS Recruiter JD Score", included: true },
    ],
  },
} as const;

export interface UserPlanStatus {
  tier: "free_trial" | "pro";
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
