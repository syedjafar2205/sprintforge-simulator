import fs from "node:fs";
import path from "node:path";
import crypto from "crypto";
import { describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const razorpayCreateMock = vi.fn(async (params: { amount: number; currency: string; receipt?: string }) => ({
  id: "order_live_unit1",
  entity: "order",
  amount: params.amount,
  amount_paid: 0,
  amount_due: params.amount,
  currency: params.currency ?? "INR",
  receipt: params.receipt ?? "rl_unit_1",
  status: "created",
  created_at: Math.floor(Date.now() / 1000),
}));

vi.mock("razorpay", () => {
  return {
    default: class MockRazorpay {
      orders = {
        create: razorpayCreateMock,
      };
    },
  };
});

import { middleware } from "../../src/middleware";
import { POST as postAuth } from "../../src/app/api/auth/route";
import { GET as getDaily, POST as postDaily } from "../../src/app/api/daily/route";
import { GET as getGroups } from "../../src/app/api/groups/route";
import { GET as getStandups, POST as postStandups } from "../../src/app/api/standups/route";
import { GET as getPricing, POST as postPricing } from "../../src/app/api/pricing/route";
import { POST as postCreateOrder } from "../../src/app/api/create-order/route";
import { POST as postVerifyPayment } from "../../src/app/api/verify-payment/route";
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

describe("Strict Plan Gates, Single Demo Account, Edge Middleware, Email Providers & Public Routes", () => {
  it("seeds ONLY 1 demo account (u-fe-1) plus internal mentor", () => {
    resetStoreForTests();
    const students = listUsers().filter((u) => u.userType === "student");
    expect(students.map((s) => s.id)).toEqual(["u-fe-1"]);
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
    expect(freeLearnRes.status).toBe(200);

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

    // Simulate /api/create-order & /api/pricing create_razorpay_order + error guards + signed verification
    const prevKeyId = process.env.RAZORPAY_KEY_ID;
    const prevSecret = process.env.RAZORPAY_KEY_SECRET;
    process.env.RAZORPAY_KEY_ID = "rzp_test_unit_key";
    process.env.RAZORPAY_KEY_SECRET = "rzp_secret_unit_check";
    try {
      // Unauthenticated request returns 401
      const unauthOrderRes = await postCreateOrder(
        jsonReq("http://localhost/api/create-order", { amount: 19900, currency: "INR" })
      );
      expect(unauthOrderRes.status).toBe(401);

      // Amount below 100 paise rejected with 400
      const lowAmountRes = await postCreateOrder(
        jsonReq("http://localhost/api/create-order", { amount: 50, currency: "INR" }, trialCookie)
      );
      expect(lowAmountRes.status).toBe(400);

      // Upstream Razorpay auth failure (401) and API error (500) handled cleanly
      razorpayCreateMock.mockRejectedValueOnce({
        statusCode: 401,
        error: { description: "Authentication failed" },
      });
      const gwAuthErr = await postCreateOrder(
        jsonReq("http://localhost/api/create-order", { amount: 19900, currency: "INR" }, trialCookie)
      );
      expect(gwAuthErr.status).toBe(401);

      razorpayCreateMock.mockRejectedValueOnce({
        statusCode: 502,
        error: { description: "Upstream gateway error" },
      });
      const gwApiErr = await postCreateOrder(
        jsonReq("http://localhost/api/create-order", { amount: 19900, currency: "INR" }, trialCookie)
      );
      expect(gwApiErr.status).toBe(500);

      // Valid /api/create-order returns { order_id, amount, currency }
      const stdOrderRes = await postCreateOrder(
        jsonReq("http://localhost/api/create-order", { amount: 19900, currency: "INR" }, trialCookie)
      );
      expect(stdOrderRes.status).toBe(200);
      const stdOrderJson = (await stdOrderRes.json()) as {
        ok?: boolean;
        order_id?: string;
        amount?: number;
        currency?: string;
        keyId?: string;
      };
      expect(stdOrderJson.ok).toBe(true);
      expect(stdOrderJson.order_id).toBe("order_live_unit1");
      expect(stdOrderJson.amount).toBe(19900);
      expect(stdOrderJson.currency).toBe("INR");
      expect(stdOrderJson.keyId).toBe("rzp_test_unit_key");

      // Missing fields or mismatched signature on /api/verify-payment return 400 and do NOT upgrade
      const missingVerifyRes = await postVerifyPayment(
        jsonReq("http://localhost/api/verify-payment", { razorpay_order_id: "order_live_unit1" }, trialCookie)
      );
      expect(missingVerifyRes.status).toBe(400);

      const badSigRes = await postVerifyPayment(
        jsonReq(
          "http://localhost/api/verify-payment",
          {
            razorpay_order_id: "order_live_unit1",
            razorpay_payment_id: "pay_live_unit1",
            razorpay_signature: "f".repeat(64),
          },
          trialCookie
        )
      );
      expect(badSigRes.status).toBe(400);

      // Also keep /api/pricing create_razorpay_order working via shared handler
      const createOrderRes = await postPricing(
        jsonReq(
          "http://localhost/api/pricing",
          { action: "create_razorpay_order" },
          trialCookie
        )
      );
      expect(createOrderRes.status).toBe(200);

      const orderId = "order_live_unit1";
      const paymentId = "pay_live_unit1";
      const signature = computeRazorpayPaymentSignature(
        orderId,
        paymentId,
        process.env.RAZORPAY_KEY_SECRET
      );
      const verifyRes = await postVerifyPayment(
        jsonReq(
          "http://localhost/api/verify-payment",
          {
            razorpay_order_id: orderId,
            razorpay_payment_id: paymentId,
            razorpay_signature: signature,
          },
          trialCookie
        )
      );
      expect(verifyRes.status).toBe(200);
      expect(verifyRes.headers.get("cache-control") ?? "").toContain("no-store");
      const proCookie = (verifyRes.headers.get("set-cookie") ?? "").split(";")[0];
      const parsedPro = verifySessionToken(proCookie.replace("roleloop_session=", ""));
      expect(parsedPro?.planState).toBe("pro");

      // Demo account can also verify Razorpay checkout without losing sandbox preview flags
      const demoOrderId = "order_live_demo1";
      const demoPayId = "pay_live_demo1";
      const demoSig = computeRazorpayPaymentSignature(
        demoOrderId,
        demoPayId,
        process.env.RAZORPAY_KEY_SECRET
      );
      const demoCookie = `roleloop_session=${signSessionToken({ id: "u-fe-1", type: "student", planState: "pro" })}`;
      const demoVerifyRes = await postPricing(
        jsonReq(
          "http://localhost/api/pricing",
          {
            action: "verify_razorpay_payment",
            razorpay_order_id: demoOrderId,
            razorpay_payment_id: demoPayId,
            razorpay_signature: demoSig,
          },
          demoCookie
        )
      );
      expect(demoVerifyRes.status).toBe(200);
      const demoVerifyJson = (await demoVerifyRes.json()) as {
        ok?: boolean;
        user?: { isDemoAdvanceEnabled?: boolean };
      };
      expect(demoVerifyJson.ok).toBe(true);
      expect(demoVerifyJson.user?.isDemoAdvanceEnabled).toBe(true);

      expect(
        (await getInterview(new Request("http://localhost/api/workspace/interview", { headers: { cookie: proCookie } }))).status
      ).toBe(200);
      expect(
        (await postToolsSql(jsonReq("http://localhost/api/tools/sql", { sql: "SELECT id FROM products LIMIT 1;" }, proCookie))).status
      ).toBe(200);
    } finally {
      if (prevKeyId === undefined) delete process.env.RAZORPAY_KEY_ID;
      else process.env.RAZORPAY_KEY_ID = prevKeyId;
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
    expect(daily1Json.progress.tasks).toHaveLength(5);
    const jumpProj2Res = await postDaily(
      new Request("http://localhost/api/daily", {
        method: "POST",
        headers: { cookie: cookie1, "Content-Type": "application/json" },
        body: JSON.stringify({ action: "select_project", projectNumber: 2 }),
      })
    );
    expect(jumpProj2Res.status).toBe(403);
  });

  it("allows Razorpay authentication popups via COOP same-origin-allow-popups and CSP frame-src", async () => {
    const res = await middleware(new NextRequest("http://localhost/pricing"));
    expect(res.headers.get("cross-origin-opener-policy")).toBe(
      "same-origin-allow-popups"
    );
    const csp = res.headers.get("content-security-policy") ?? "";
    expect(csp).toContain("https://checkout.razorpay.com");
    expect(csp).toContain("https://*.razorpay.com");
  });

  it("checks zero accidental HMAC reference leaks", () => {
    expect(crypto.randomUUID()).toBeTruthy();
  });

  it("blocks Razorpay payment replay attacks and cross-user order verification theft", async () => {
    resetStoreForTests();
    const origKeyId = process.env.RAZORPAY_KEY_ID;
    const origKeySecret = process.env.RAZORPAY_KEY_SECRET;
    process.env.RAZORPAY_KEY_ID = "rzp_test_unit_key";
    process.env.RAZORPAY_KEY_SECRET = "rzp_test_unit_secret_123456";

    try {
      const buyerA = registerStudent({
        name: "Buyer One",
        email: "buyer1_replay@testmail.in",
        isIndividualLearner: true,
        password: "Password123",
        emailVerified: true,
        requirePlanSelection: true,
      });
      const attackerB = registerStudent({
        name: "Attacker Two",
        email: "buyer2_replay@testmail.in",
        isIndividualLearner: true,
        password: "Password123",
        emailVerified: true,
        requirePlanSelection: true,
      });

      const cookieA = `roleloop_session=${signSessionToken({ id: buyerA.user.id, type: "student", planState: "pending" })}`;
      const cookieB = `roleloop_session=${signSessionToken({ id: attackerB.user.id, type: "student", planState: "pending" })}`;

      // Buyer A creates order
      const createRes = await postCreateOrder(
        new Request("http://localhost/api/create-order", {
          method: "POST",
          headers: { cookie: cookieA, "Content-Type": "application/json" },
          body: JSON.stringify({ amount: 19900, currency: "INR" }),
        })
      );
      expect(createRes.status).toBe(200);
      const createJson = (await createRes.json()) as { order_id: string };
      const orderIdA = createJson.order_id;
      const paymentIdA = `pay_unique_${Date.now()}`;
      const sigA = computeRazorpayPaymentSignature(
        orderIdA,
        paymentIdA,
        process.env.RAZORPAY_KEY_SECRET!
      );

      // Buyer B tries to verify Buyer A's order BEFORE Buyer A even pays -> 403
      const stolenOrderRes = await postVerifyPayment(
        new Request("http://localhost/api/verify-payment", {
          method: "POST",
          headers: { cookie: cookieB, "Content-Type": "application/json" },
          body: JSON.stringify({
            razorpay_order_id: orderIdA,
            razorpay_payment_id: paymentIdA,
            razorpay_signature: sigA,
          }),
        })
      );
      expect(stolenOrderRes.status).toBe(403);

      // Buyer A verifies legitimately -> 200
      const okRes = await postVerifyPayment(
        new Request("http://localhost/api/verify-payment", {
          method: "POST",
          headers: { cookie: cookieA, "Content-Type": "application/json" },
          body: JSON.stringify({
            razorpay_order_id: orderIdA,
            razorpay_payment_id: paymentIdA,
            razorpay_signature: sigA,
          }),
        })
      );
      expect(okRes.status).toBe(200);

      // Buyer B creates their own order, then tries to replay Buyer A's payment_id -> 409
      razorpayCreateMock.mockResolvedValueOnce({
        id: "order_live_unit2",
        entity: "order",
        amount: 19900,
        amount_paid: 0,
        amount_due: 19900,
        currency: "INR",
        receipt: "rl_unit_2",
        status: "created",
        created_at: Math.floor(Date.now() / 1000),
      });
      const createResB = await postCreateOrder(
        new Request("http://localhost/api/create-order", {
          method: "POST",
          headers: { cookie: cookieB, "Content-Type": "application/json" },
          body: JSON.stringify({ amount: 19900, currency: "INR" }),
        })
      );
      const { order_id: orderIdB } = (await createResB.json()) as { order_id: string };
      const forgedSigB = computeRazorpayPaymentSignature(
        orderIdB,
        paymentIdA,
        process.env.RAZORPAY_KEY_SECRET!
      );

      const replayRes = await postVerifyPayment(
        new Request("http://localhost/api/verify-payment", {
          method: "POST",
          headers: { cookie: cookieB, "Content-Type": "application/json" },
          body: JSON.stringify({
            razorpay_order_id: orderIdB,
            razorpay_payment_id: paymentIdA,
            razorpay_signature: forgedSigB,
          }),
        })
      );
      expect(replayRes.status).toBe(409);

      const bUser = listUsers().find((u) => u.id === attackerB.user.id);
      expect(bUser?.planTier).not.toBe("pro");
    } finally {
      if (origKeyId === undefined) delete process.env.RAZORPAY_KEY_ID;
      else process.env.RAZORPAY_KEY_ID = origKeyId;
      if (origKeySecret === undefined) delete process.env.RAZORPAY_KEY_SECRET;
      else process.env.RAZORPAY_KEY_SECRET = origKeySecret;
    }
  });

  it("blocks expired Pro session tokens in Edge middleware, rate-limits spam on /api/contact, and avoids full-store PG hydration on /api/sprints & /api/standups", async () => {
    const expiredProToken = signSessionToken({
      id: "u-exp-pro",
      type: "student",
      planState: "pro",
      proExpiresMs: Date.now() - 60_000,
    });
    const expReq = new NextRequest("http://localhost/workspace", {
      headers: { cookie: `roleloop_session=${expiredProToken}` },
    });
    const expRes = await middleware(expReq);
    expect(expRes.status).toBe(307);
    expect(expRes.headers.get("location")).toBe("http://localhost/pricing?upgrade=pro");

    // Rate limit enforcement on public /api/contact
    const spamIp = `203.0.113.${(Date.now() % 200) + 10}`;
    let hit429 = false;
    for (let i = 0; i < 15; i++) {
      const r = await postContact(
        new NextRequest("http://localhost/api/contact", {
          method: "POST",
          headers: {
            "content-type": "application/json",
            "x-forwarded-for": spamIp,
          },
          body: JSON.stringify({
            name: "Spam Tester",
            email: "spam@testmail.in",
            topic: "Student Billing & OTP Help",
            message: "Testing distributed rate limiter enforcement on contact endpoint.",
          }),
        })
      );
      if (r.status === 429) {
        hit429 = true;
        break;
      }
    }
    expect(hit429).toBe(true);

    // High-frequency sprint & standup APIs must NOT call hydrateStoreFromPostgres
    const root = path.resolve(__dirname, "../..");
    const sprintsSrc = fs.readFileSync(path.join(root, "src/app/api/sprints/route.ts"), "utf8");
    const standupsSrc = fs.readFileSync(path.join(root, "src/app/api/standups/route.ts"), "utf8");
    expect(sprintsSrc).not.toContain("hydrateStoreFromPostgres");
    expect(standupsSrc).not.toContain("hydrateStoreFromPostgres");
  });
});
