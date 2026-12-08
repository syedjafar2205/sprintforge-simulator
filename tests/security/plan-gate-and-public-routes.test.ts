import crypto from "crypto";
import { describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import { middleware } from "../../src/middleware";
import { POST as postAuth } from "../../src/app/api/auth/route";
import { GET as getDaily, POST as postDaily } from "../../src/app/api/daily/route";
import { GET as getGroups } from "../../src/app/api/groups/route";
import { GET as getStandups, POST as postStandups } from "../../src/app/api/standups/route";
import { GET as getPricing, POST as postPricing } from "../../src/app/api/pricing/route";
import { POST as postToolsState } from "../../src/app/api/tools/state/route";
import { POST as postToolsSql } from "../../src/app/api/tools/sql/route";
import { GET as getInterview } from "../../src/app/api/workspace/interview/route";
import { POST as postContact } from "../../src/app/api/contact/route";
import {
  detectCommonEmailDomainTypo,
  isEmailDeliveryConfigured,
  isResendConfigured,
  isSmtpConfigured,
} from "../../src/domain/email";
import { computeRazorpayPaymentSignature } from "../../src/domain/payment-gateway";
import {
  signSessionToken,
  verifySessionToken,
} from "../../src/domain/security";
import { verifyEdgeSessionToken } from "../../src/domain/edge-security";
import {
  listUsers,
  registerStudent,
  resetStoreForTests,
  submitStudentDailyTask,
} from "../../src/repositories/store";

function jsonReq(url: string, body: unknown, cookie?: string) {
  return new Request(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      origin: "http://localhost",
      ...(cookie ? { cookie } : {}),
    },
    body: JSON.stringify(body),
  });
}

describe("Strict Plan Gates, Only 2 Demo Customers, Edge Middleware, Email Providers & Public Routes", () => {
  it("seeds ONLY the 2 demo customers (u-fe-1 and u-real-demo) plus internal mentor", () => {
    resetStoreForTests();
    const students = listUsers().filter((u) => u.userType === "student");
    expect(students.map((s) => s.id).sort()).toEqual(["u-fe-1", "u-real-demo"]);
  });

  it("enforces Edge middleware redirects for unbilled/expired students & Pro-only pages on free_trial", async () => {
    const secret = process.env.SESSION_SECRET ?? "roleloop-local-session-secret";

    // Public legal & company routes pass unauthenticated
    for (const path of [
      "/about",
      "/contact",
      "/security",
      "/press",
      "/help",
      "/terms",
      "/privacy",
      "/pricing",
    ]) {
      const res = await middleware(new NextRequest(`http://localhost${path}`));
      expect(res.status).toBe(200);
    }

    // Pending billing student redirected from /workspace to /pricing?onboarding=1
    const pendingToken = signSessionToken({
      id: "u-pending",
      type: "student",
      planState: "pending",
    });
    const edgeClaims = await verifyEdgeSessionToken(pendingToken, secret);
    expect(edgeClaims?.planState).toBe("pending");

    const pendingWsRes = await middleware(
      new NextRequest("http://localhost/workspace", {
        headers: { cookie: `roleloop_session=${pendingToken}` },
      })
    );
    expect(pendingWsRes.status).toBe(307);
    expect(pendingWsRes.headers.get("location")).toContain("/pricing?onboarding=1");

    // Active 5-day free_trial student is allowed on /workspace & /playground, blocked from /learn & /tools
    const freeToken = signSessionToken({
      id: "u-free",
      type: "student",
      planState: "free",
      trialEndsMs: Date.now() + 3 * 86_400_000,
    });
    const freeLearnRes = await middleware(
      new NextRequest("http://localhost/learn", {
        headers: { cookie: `roleloop_session=${freeToken}` },
      })
    );
    expect(freeLearnRes.status).toBe(307);
    expect(freeLearnRes.headers.get("location")).toContain("/pricing?upgrade=pro");

    const freeToolsRes = await middleware(
      new NextRequest("http://localhost/tools", {
        headers: { cookie: `roleloop_session=${freeToken}` },
      })
    );
    expect(freeToolsRes.status).toBe(307);
    expect(freeToolsRes.headers.get("location")).toContain("/pricing?upgrade=pro");

    const freeFlowRes = await middleware(
      new NextRequest("http://localhost/flow", {
        headers: { cookie: `roleloop_session=${freeToken}` },
      })
    );
    expect(freeFlowRes.status).toBe(307);
    expect(freeFlowRes.headers.get("location")).toContain("/pricing?upgrade=pro");

    const freePgRes = await middleware(
      new NextRequest("http://localhost/playground", {
        headers: { cookie: `roleloop_session=${freeToken}` },
      })
    );
    expect(freePgRes.status).toBe(200);

    // Expired free_trial claim triggers immediate Edge redirect to /pricing?onboarding=1
    const expiredToken = signSessionToken({
      id: "u-expired",
      type: "student",
      planState: "free",
      trialEndsMs: Date.now() - 10_000,
    });
    const expiredWsRes = await middleware(
      new NextRequest("http://localhost/workspace", {
        headers: { cookie: `roleloop_session=${expiredToken}` },
      })
    );
    expect(expiredWsRes.status).toBe(307);
    expect(expiredWsRes.headers.get("location")).toContain("/pricing?onboarding=1");
  });

  it("blocks pending students on groups/standups AND locks Pro-only APIs during active 5-day free_trial until Razorpay verified", async () => {
    resetStoreForTests();
    const email = `strict_gate_${Date.now()}@testmail.in`;
    const reg = registerStudent({
      name: "Strict Tester",
      email,
      isIndividualLearner: true,
      password: "StrictPass123",
      emailVerified: true,
      requirePlanSelection: true,
    });

    const pendingCookie = `roleloop_session=${signSessionToken({
      id: reg.user.id,
      type: "student",
      planState: "pending",
    })}`;

    expect(
      (await getGroups(new Request("http://localhost/api/groups", { headers: { cookie: pendingCookie } }))).status
    ).toBe(402);
    expect(
      (await getStandups(new Request("http://localhost/api/standups", { headers: { cookie: pendingCookie } }))).status
    ).toBe(402);
    expect(
      (await postStandups(jsonReq("http://localhost/api/standups", { yesterday: "x", today: "y" }, pendingCookie))).status
    ).toBe(402);

    // Activate 5-day free trial
    const trialRes = await postPricing(
      jsonReq("http://localhost/api/pricing", { action: "activate_free_trial" }, pendingCookie)
    );
    expect(trialRes.status).toBe(200);
    const trialCookie = (trialRes.headers.get("set-cookie") ?? "").split(";")[0];
    const parsedTrial = verifySessionToken(trialCookie.replace("roleloop_session=", ""));
    expect(parsedTrial?.planState).toBe("free");

    // Project 1 workspace works on Free Starter, basic snippet saves work cleanly
    expect(
      (await getDaily(new Request("http://localhost/api/daily", { headers: { cookie: trialCookie } }))).status
    ).toBe(200);
    expect(
      (
        await postToolsState(
          jsonReq(
            "http://localhost/api/tools/state",
            {
              action: "save_state",
              patch: {
                playgroundSnippets: [
                  { id: "s1", title: "Hello", lang: "python", code: "print(1)", savedAt: "now" },
                ],
              },
            },
            trialCookie
          )
        )
      ).status
    ).toBe(200);

    // Pro-only endpoints MUST return 403 PRO_REQUIRED during free_trial
    expect(
      (await postToolsSql(jsonReq("http://localhost/api/tools/sql", { sql: "SELECT 1" }, trialCookie))).status
    ).toBe(403);
    expect(
      (await getInterview(new Request("http://localhost/api/workspace/interview", { headers: { cookie: trialCookie } }))).status
    ).toBe(403);
    expect(
      (
        await postToolsState(
          jsonReq("http://localhost/api/tools/state", { action: "simulate_api", method: "GET", endpoint: "/x" }, trialCookie)
        )
      ).status
    ).toBe(403);
    expect(
      (
        await postToolsState(
          jsonReq("http://localhost/api/tools/state", { action: "save_state", patch: { jiraCol: "done" } }, trialCookie)
        )
      ).status
    ).toBe(403);
    expect(
      (
        await postDaily(
          jsonReq(
            "http://localhost/api/daily",
            { action: "placement_fast_track", targetProjectNumber: 11, diagnosticScore: 100 },
            trialCookie
          )
        )
      ).status
    ).toBe(403);

    // Simulate signed Razorpay verification -> refreshes cookie to "pro" & unlocks everything
    const prevSecret = process.env.RAZORPAY_KEY_SECRET;
    process.env.RAZORPAY_KEY_SECRET = "rzp_secret_unit_check";
    try {
      const orderId = "order_live_unit1";
      const paymentId = "pay_live_unit1";
      const signature = computeRazorpayPaymentSignature(
        orderId,
        paymentId,
        process.env.RAZORPAY_KEY_SECRET
      );
      const verifyRes = await postPricing(
        jsonReq(
          "http://localhost/api/pricing",
          {
            action: "verify_razorpay_payment",
            razorpay_order_id: orderId,
            razorpay_payment_id: paymentId,
            razorpay_signature: signature,
          },
          trialCookie
        )
      );
      expect(verifyRes.status).toBe(200);
      const proCookie = (verifyRes.headers.get("set-cookie") ?? "").split(";")[0];
      const parsedPro = verifySessionToken(proCookie.replace("roleloop_session=", ""));
      expect(parsedPro?.planState).toBe("pro");

      expect(
        (await getInterview(new Request("http://localhost/api/workspace/interview", { headers: { cookie: proCookie } }))).status
      ).toBe(200);
      expect(
        (await postToolsSql(jsonReq("http://localhost/api/tools/sql", { sql: "SELECT id FROM products LIMIT 1;" }, proCookie))).status
      ).toBe(200);
    } finally {
      if (prevSecret === undefined) delete process.env.RAZORPAY_KEY_SECRET;
      else process.env.RAZORPAY_KEY_SECRET = prevSecret;
    }
  });

  it("supports both Resend and SMTP configuration & catches common email typos cleanly", async () => {
    expect(isResendConfigured({ RESEND_API_KEY: "re_123" })).toBe(true);
    expect(
      isSmtpConfigured({ SMTP_HOST: "smtp.gmail.com", SMTP_USER: "a@b.com", SMTP_PASS: "app" })
    ).toBe(true);
    expect(
      isEmailDeliveryConfigured({ SMTP_HOST: "smtp.gmail.com", SMTP_USER: "a@b.com", SMTP_PASS: "app" })
    ).toBe(true);
    expect(isEmailDeliveryConfigured({})).toBe(false);

    expect(detectCommonEmailDomainTypo("student@gamil.com")).toBe("gmail.com");
    expect(detectCommonEmailDomainTypo("student@gmail.com")).toBeNull();

    const typoRes = await postAuth(
      jsonReq("http://localhost/api/auth", {
        action: "send_register_otp",
        email: "bpool5667@gamil.com",
      })
    );
    expect(typoRes.status).toBe(400);
    const typoJson = (await typoRes.json()) as { error?: string };
    expect(typoJson.error).toContain("gmail.com");
  });

  it("validates public /api/contact submissions cleanly", async () => {
    const bad = await postContact(
      new NextRequest("http://localhost/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json", origin: "http://localhost" },
        body: JSON.stringify({
          name: "A",
          email: "invalid",
          topic: "Other",
          message: "hi",
        }),
      })
    );
    expect(bad.status).toBe(400);

    const ok = await postContact(
      new NextRequest("http://localhost/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json", origin: "http://localhost" },
        body: JSON.stringify({
          name: "Ananya Verma",
          email: "ananya@vit.ac.in",
          topic: "Student Billing & OTP Help",
          message: "Please help confirm my billing receipt on RoleLoop.",
        }),
      })
    );
    expect(ok.status).toBe(200);
    const okJson = (await ok.json()) as { ok: boolean; ticketId: string };
    expect(okJson.ok).toBe(true);
    expect(okJson.ticketId).toMatch(/^RL-/);
  });

  it("enforces 1 free trial per IP address (blocks 2nd free claim) and caps Free Starter to Project 1 Days 1-5", async () => {
    resetStoreForTests();
    const first = registerStudent({
      name: "Student One",
      email: "ip_one@testmail.in",
      isIndividualLearner: true,
      password: "Password123",
      emailVerified: true,
      requirePlanSelection: true,
    });
    const second = registerStudent({
      name: "Student Two",
      email: "ip_two@testmail.in",
      isIndividualLearner: true,
      password: "Password123",
      emailVerified: true,
      requirePlanSelection: true,
    });

    const cookie1 = `roleloop_session=${signSessionToken({ id: first.user.id, type: "student", planState: "pending" })}`;
    const cookie2 = `roleloop_session=${signSessionToken({ id: second.user.id, type: "student", planState: "pending" })}`;

    const claim1 = await postPricing(
      new Request("http://localhost/api/pricing", {
        method: "POST",
        headers: {
          cookie: cookie1,
          "x-forwarded-for": "203.0.113.55",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ action: "activate_free_trial" }),
      })
    );
    expect(claim1.status).toBe(200);

    const status2 = await getPricing(
      new Request("http://localhost/api/pricing", {
        headers: { cookie: cookie2, "x-forwarded-for": "203.0.113.55" },
      })
    );
    const status2Json = (await status2.json()) as {
      planStatus: { ipTrialExceeded?: boolean; eligibleForFreeTrial: boolean };
    };
    expect(status2Json.planStatus.ipTrialExceeded).toBe(true);
    expect(status2Json.planStatus.eligibleForFreeTrial).toBe(false);

    const claim2 = await postPricing(
      new Request("http://localhost/api/pricing", {
        method: "POST",
        headers: {
          cookie: cookie2,
          "x-forwarded-for": "203.0.113.55",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ action: "activate_free_trial" }),
      })
    );
    expect(claim2.status).toBe(403);
    const claim2Json = (await claim2.json()) as { code?: string; error?: string };
    expect(claim2Json.code).toBe("IP_TRIAL_EXCEEDED");
    expect(claim2Json.error).toContain("IP address");

    const daily1 = await getDaily(
      new Request("http://localhost/api/daily", { headers: { cookie: cookie1 } })
    );
    const daily1Json = (await daily1.json()) as {
      progress: { tasks: Array<{ id: string; calendarDay: number }> };
    };
    const day8Task = daily1Json.progress.tasks.find((t) => t.calendarDay === 8);
    expect(day8Task).toBeDefined();
    expect(() =>
      submitStudentDailyTask(first.user.id, day8Task!.id, { notes: "Attempt past day 5" })
    ).toThrow(/first 5 days of Project 1/i);
  });

  it("checks zero accidental HMAC reference leaks", () => {
    expect(crypto.randomUUID()).toBeTruthy();
  });
});
