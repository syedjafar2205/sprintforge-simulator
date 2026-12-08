import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { PricingPlansSection } from "../../src/components/roleloop/PricingPlansSection";
import * as ScreenLoaderMod from "../../src/components/roleloop/ScreenLoader";
import type { User } from "../../src/domain/types";

function makeStudent(overrides: Partial<User> = {}): User {
  return {
    id: "u-test-ui",
    name: "Test Student",
    email: "student@example.edu",
    college: "Test College",
    githubUsername: "test_stu",
    userType: "student",
    graduationYear: 2026,
    planTier: "free_trial",
    planSelectionPending: false,
    freeTrialUsed: true,
    ...overrides,
  };
}

describe("Loader gating & Razorpay upgrade CTA rendering", () => {
  it("does not wipe ScreenLoader pending gates when navigating to Lobby (/) from another page", () => {
    const fn = (
      ScreenLoaderMod as unknown as {
        shouldResetPendingGatesOnRouteChange?: (args: {
          nextPathname: string;
          prevTrackedPath: string;
          nextRouteKey: string;
          prevTrackedRouteKey: string;
        }) => boolean;
      }
    ).shouldResetPendingGatesOnRouteChange;

    expect(typeof fn).toBe("function");
    expect(
      fn!({
        nextPathname: "/",
        prevTrackedPath: "/workspace",
        nextRouteKey: "/?",
        prevTrackedRouteKey: "/workspace?",
      })
    ).toBe(false);

    expect(
      fn!({
        nextPathname: "/",
        prevTrackedPath: "/",
        nextRouteKey: "/?login=required",
        prevTrackedRouteKey: "/?",
      })
    ).toBe(true);
  });

  it("keeps Razorpay Pro checkout CTA interactive for Demo accounts and Trial accounts, hiding it only when Pro is active", () => {
    const demoUser = makeStudent({
      id: "u-fe-1",
      isSandboxTester: true,
      isDemoAdvanceEnabled: true,
    });
    const trialUser = makeStudent({
      id: "u-trial-1",
      planTier: "free_trial",
      trialEndsAt: new Date(Date.now() + 3 * 86_400_000).toISOString(),
    });
    const proUser = makeStudent({
      id: "u-pro-1",
      planTier: "pro",
      proActivatedAt: new Date().toISOString(),
    });

    const demoHtml = renderToStaticMarkup(
      React.createElement(PricingPlansSection, {
        currentUser: demoUser,
        razorpayConfigured: true,
      })
    );
    const trialHtml = renderToStaticMarkup(
      React.createElement(PricingPlansSection, {
        currentUser: trialUser,
        razorpayConfigured: true,
      })
    );
    const proHtml = renderToStaticMarkup(
      React.createElement(PricingPlansSection, {
        currentUser: proUser,
        razorpayConfigured: true,
      })
    );

    expect(demoHtml).toContain("Pay ₹199/mo &amp; Unlock Pro");
    expect(trialHtml).toContain("Pay ₹199/mo &amp; Unlock Pro");
    expect(proHtml).not.toContain("Pay ₹199/mo &amp; Unlock Pro");
    expect(proHtml).toContain("All Features Unlocked");
  });
});
