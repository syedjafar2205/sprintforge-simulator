import { beforeEach, describe, expect, it } from "vitest";
import crypto from "crypto";
import { POST as postAuth } from "../../src/app/api/auth/route";
import { POST as postSprints } from "../../src/app/api/sprints/route";
import { POST as postRazorpayWebhook } from "../../src/app/api/webhooks/razorpay/route";
import { POST as postWorkflowWebhook } from "../../src/app/api/webhooks/workflows/[pathToken]/route";
import {
  activateStudentProSubscription,
  completeStudentOnboarding,
  listGroups,
  listUsers,
  resetStoreForTests,
  upsertOAuthStudent,
} from "../../src/repositories/store";
import {
  issuePersistedOtp,
  verifyAndConsumePersistedOtp,
} from "../../src/repositories/auth-state";
import { signSessionToken } from "../../src/domain/security";
import { assertSafePublicTargetUrl } from "../../src/domain/workflows/expressions";
import {
  issueWorkflowUiToken,
  verifyWorkflowUiToken,
} from "../../src/domain/workflows/public-ui-token";
import { executeSandboxedTransformCode } from "../../src/domain/workflows/code-sandbox";
import {
  createWorkflowForTenant,
  getOrCreateWebhookForWorkflow,
  saveWorkflowRevision,
} from "../../src/repositories/workflow-store";

function jsonReq(url: string, body: unknown, cookie?: string) {
  const headers: Record<string, string> = { "content-type": "application/json" };
  if (cookie) headers.cookie = cookie;
  return new Request(url, {
    method: "POST",
    headers,
    body: JSON.stringify(body),
  });
}

describe("Security audit regression tests", () => {
  beforeEach(() => {
    resetStoreForTests();
  });

  it("prevents same-user Razorpay payment replay from extending proExpiresAt", () => {
    const student = upsertOAuthStudent({
      provider: "google",
      oauthId: "g-replay-1",
      email: "replay.test@vit.ac.in",
      name: "Replay Guard",
      emailVerified: true,
    });
    const first = activateStudentProSubscription({
      userId: student.id,
      email: student.email,
      razorpayOrderId: "order_replay_1",
      razorpayPaymentId: "pay_replay_1",
      durationDays: 30,
    });
    const firstExpiry = first.proExpiresAt;
    expect(firstExpiry).toBeTruthy();

    const replayed = activateStudentProSubscription({
      userId: student.id,
      email: student.email,
      razorpayOrderId: "order_replay_1",
      razorpayPaymentId: "pay_replay_1",
      durationDays: 30,
    });
    expect(replayed.proExpiresAt).toBe(firstExpiry);
  });

  it("blocks complete_onboarding re-invocation after profileCompleted is true (409)", async () => {
    const user = upsertOAuthStudent({
      provider: "google",
      oauthId: "g-onboard-lock",
      email: "onboard.lock@gmail.com",
      name: "Locked Student",
      emailVerified: true,
    });
    completeStudentOnboarding(user.id, {
      name: "Locked Student",
      joiningMode: "solo",
      college: "PES University",
      department: "CSE",
      graduationYear: 2027,
      githubUsername: "locked_student_27",
    });

    const cookie = `roleloop_session=${signSessionToken({ id: user.id, type: "student" })}`;
    const res = await postAuth(
      jsonReq(
        "http://localhost/api/auth",
        {
          action: "complete_onboarding",
          name: "Locked Student",
          joiningMode: "campus",
          institutionCode: "VIT-2026",
          graduationYear: 2027,
        },
        cookie
      )
    );
    expect(res.status).toBe(409);
  });

  it("rejects refresh_session for deleted/missing accounts with 401", async () => {
    const ghostCookie = `roleloop_session=${signSessionToken({
      id: "ghost-student-id",
      type: "student",
    })}`;
    const res = await postAuth(
      jsonReq("http://localhost/api/auth", { action: "refresh_session" }, ghostCookie)
    );
    expect(res.status).toBe(401);
  });

  it("binds password reset OTPs separately for student and institute accounts", async () => {
    const email = "shared-admin@vit.ac.in";
    const studentOtp = await issuePersistedOtp(email, "password_reset_student");
    expect(
      await verifyAndConsumePersistedOtp(email, studentOtp, "password_reset_institute")
    ).toBe(false);
    expect(
      await verifyAndConsumePersistedOtp(email, studentOtp, "password_reset_student")
    ).toBe(true);
  });

  it("blocks students from closing active sprints (403)", async () => {
    const student = upsertOAuthStudent({
      provider: "google",
      oauthId: "g-sprint-close-test",
      email: "sprint.close@vit.ac.in",
      name: "Sprint Student",
      emailVerified: true,
    });
    activateStudentProSubscription({
      userId: student.id,
      email: student.email,
      razorpayOrderId: "order_sprint_guard",
      razorpayPaymentId: "pay_sprint_guard",
      durationDays: 30,
    });
    const groupId = listGroups()[0]?.id ?? "g-sprint-1";
    const studentCookie = `roleloop_session=${signSessionToken({
      id: student.id,
      type: "student",
      planState: "pro",
    })}`;
    const res = await postSprints(
      jsonReq(
        "http://localhost/api/sprints",
        { action: "close", groupId },
        studentCookie
      )
    );
    expect(res.status).toBe(403);
  });

  it("validates Razorpay webhook payment id, amount, and INR currency", async () => {
    const prevSecret = process.env.RAZORPAY_WEBHOOK_SECRET;
    process.env.RAZORPAY_WEBHOOK_SECRET = "test_wh_secret_123";
    try {
      const sign = (raw: string) =>
        crypto.createHmac("sha256", "test_wh_secret_123").update(raw).digest("hex");

      const missingIdRaw = JSON.stringify({
        event: "payment.captured",
        payload: {
          payment: { entity: { amount: 19900, currency: "INR", email: "x@y.com" } },
        },
      });
      const r1 = await postRazorpayWebhook(
        new Request("http://localhost/api/webhooks/razorpay", {
          method: "POST",
          headers: { "x-razorpay-signature": sign(missingIdRaw) },
          body: missingIdRaw,
        })
      );
      expect(r1.status).toBe(400);

      const nonInrRaw = JSON.stringify({
        event: "payment.captured",
        payload: {
          payment: {
            entity: {
              id: "pay_usd_1",
              amount: 19900,
              currency: "USD",
              email: "x@y.com",
            },
          },
        },
      });
      const r2 = await postRazorpayWebhook(
        new Request("http://localhost/api/webhooks/razorpay", {
          method: "POST",
          headers: { "x-razorpay-signature": sign(nonInrRaw) },
          body: nonInrRaw,
        })
      );
      expect(r2.status).toBe(400);

      const missingAmtRaw = JSON.stringify({
        event: "payment.captured",
        payload: {
          payment: { entity: { id: "pay_noamt_1", currency: "INR", email: "x@y.com" } },
        },
      });
      const r3 = await postRazorpayWebhook(
        new Request("http://localhost/api/webhooks/razorpay", {
          method: "POST",
          headers: { "x-razorpay-signature": sign(missingAmtRaw) },
          body: missingAmtRaw,
        })
      );
      expect(r3.status).toBe(400);
    } finally {
      if (prevSecret === undefined) delete process.env.RAZORPAY_WEBHOOK_SECRET;
      else process.env.RAZORPAY_WEBHOOK_SECRET = prevSecret;
    }
  });

  it("blocks spoofed Sec-Fetch-Site/X-RoleLoop-Source webhook calls without UI token or HMAC", async () => {
    const wf = await createWorkflowForTenant({
      tenantId: "tenant-sec-audit",
      createdBy: "u-sec",
      name: "UI Token Guard Workflow",
      nodes: [
        {
          id: "n-hook",
          kind: "trigger_webhook",
          label: "Webhook Trigger",
          position: { x: 0, y: 0 },
          config: { httpMethod: "POST" },
        },
      ],
      edges: [],
    });
    await saveWorkflowRevision({
      tenantId: "tenant-sec-audit",
      workflowId: wf.workflow.id,
      status: "published",
    });
    const wh = await getOrCreateWebhookForWorkflow("tenant-sec-audit", wf.workflow.id);
    const pathToken = wh!.webhook.pathToken;

    // UI token helper binds strictly to pathToken
    const validToken = issueWorkflowUiToken(pathToken, "public-chat");
    expect(verifyWorkflowUiToken(validToken, pathToken)).toBe("public-chat");
    expect(verifyWorkflowUiToken(validToken, "different-token")).toBeNull();
    expect(verifyWorkflowUiToken(`${validToken}tamper`, pathToken)).toBeNull();

    // Spoofed headers without X-RoleLoop-UI-Token must be rejected with 401
    const spoofed = await postWorkflowWebhook(
      new Request(`http://localhost/api/webhooks/workflows/${pathToken}`, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "sec-fetch-site": "same-origin",
          origin: "http://localhost",
          "x-roleloop-source": "public-chat",
        },
        body: JSON.stringify({ message: "hi" }),
      }),
      { params: Promise.resolve({ pathToken }) }
    );
    expect(spoofed.status).toBe(401);

    // Legitimate server-minted UI token succeeds
    const legit = await postWorkflowWebhook(
      new Request(`http://localhost/api/webhooks/workflows/${pathToken}`, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-roleloop-source": "public-chat",
          "x-roleloop-ui-token": validToken,
        },
        body: JSON.stringify({ message: "hi" }),
      }),
      { params: Promise.resolve({ pathToken }) }
    );
    expect(legit.status).toBe(200);
  });

  it("blocks IPv4-compatible IPv6, 6to4, discard, and doc SSRF targets", () => {
    expect(() => assertSafePublicTargetUrl("http://[::7f00:1]/")).toThrow();
    expect(() => assertSafePublicTargetUrl("http://[::a9fe:a9fe]/")).toThrow();
    expect(() => assertSafePublicTargetUrl("http://[2002:7f00:0001::]/")).toThrow();
    expect(() => assertSafePublicTargetUrl("http://[100::1]/")).toThrow();
    expect(() => assertSafePublicTargetUrl("http://[2001:db8::1]/")).toThrow();
    expect(assertSafePublicTargetUrl("https://api.example.com/hook").hostname).toBe(
      "api.example.com"
    );
  });

  it("rejects quantified alternation ReDoS regexes in workflow code sandbox", () => {
    expect(() =>
      executeSandboxedTransformCode({
        codeScript: 'return /(a|aa)+/.test("aaaaaaaaaaaaaaaaaaaa!");',
        input: {},
        trigger: {},
        context: {},
      })
    ).toThrow(/alternation|Unsafe regular expression/i);
  });
});
