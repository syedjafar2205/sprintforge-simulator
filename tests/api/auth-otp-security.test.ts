import { beforeEach, describe, expect, it } from "vitest";
import { GET as getAuth, POST as postAuth } from "../../src/app/api/auth/route";
import { GET as getDaily, POST as postDaily } from "../../src/app/api/daily/route";
import { GET as getGroups, POST as postGroups } from "../../src/app/api/groups/route";
import { GET as getInstitute, POST as postInstitute } from "../../src/app/api/institute/route";
import { GET as getAdmin, POST as postAdmin } from "../../src/app/api/admin/route";
import { GET as getRecruiter, PATCH as patchRecruiter } from "../../src/app/api/recruiter/route";
import { POST as postSql } from "../../src/app/api/tools/sql/route";
import { POST as postWebhook } from "../../src/app/api/webhooks/github/route";
import { issuePersistedOtp } from "../../src/repositories/auth-state";
import { signSessionToken } from "../../src/domain/security";
import { resetStoreForTests, upsertGithubOAuthStudent } from "../../src/repositories/store";

function jsonReq(url: string, body: unknown, cookie?: string) {
  const headers: Record<string, string> = {
    "content-type": "application/json",
  };
  if (cookie) headers.cookie = cookie;
  return new Request(url, {
    method: "POST",
    headers,
    body: JSON.stringify(body),
  });
}

describe("End-to-end OTP Registration & Security Boundaries", () => {
  beforeEach(() => {
    resetStoreForTests();
  });

  it("enforces email OTP verification during registration, prevents code reuse/brute force, and logs in with password", async () => {
    const email = `verified_${Date.now()}@vit.ac.in`;

    // 1. Registering without OTP fails 400
    const missingOtpRes = await postAuth(
      jsonReq("http://localhost/api/auth", {
        action: "register_student",
        name: "Ananya Rao",
        email,
        password: "StrongPass99",
        isIndividualLearner: true,
      })
    );
    expect(missingOtpRes.status).toBe(400);

    // 2. Request email verification OTP
    const otpRes = await postAuth(
      jsonReq("http://localhost/api/auth", {
        action: "send_register_otp",
        email,
      })
    );
    expect(otpRes.status).toBe(200);
    const otpData = (await otpRes.json()) as {
      ok: boolean;
      devPreviewCode?: string;
    };
    expect(otpData.ok).toBe(true);
    expect(otpData.devPreviewCode).toMatch(/^\d{6}$/);
    const code = otpData.devPreviewCode!;

    // 3. Issuing a password_reset OTP cannot satisfy registration
    const resetOtp = await issuePersistedOtp(email, "password_reset");
    const crossPurposeRes = await postAuth(
      jsonReq("http://localhost/api/auth", {
        action: "register_student",
        name: "Ananya Rao",
        email,
        otp: resetOtp,
        password: "StrongPass99",
        isIndividualLearner: true,
      })
    );
    expect(crossPurposeRes.status).toBe(400);

    // 4. Typo in institution code must NOT burn the valid OTP
    const badCodeRes = await postAuth(
      jsonReq("http://localhost/api/auth", {
        action: "register_student",
        name: "Ananya Rao",
        email,
        otp: code,
        password: "StrongPass99",
        institutionCode: "WRONG-CODE",
        isIndividualLearner: false,
      })
    );
    expect(badCodeRes.status).toBe(400);

    // 5. Valid registration succeeds (201) with verified email and NO plaintext password
    const okRegRes = await postAuth(
      jsonReq("http://localhost/api/auth", {
        action: "register_student",
        name: "Ananya Rao",
        email,
        otp: code,
        password: "StrongPass99",
        isIndividualLearner: true,
      })
    );
    expect(okRegRes.status).toBe(201);
    const regJson = (await okRegRes.json()) as {
      ok: boolean;
      registered: boolean;
      emailVerified: boolean;
      user: { email: string; emailVerified?: boolean; passwordHash?: string };
    };
    expect(regJson.registered).toBe(true);
    expect(regJson.emailVerified).toBe(true);
    expect(regJson.user.passwordHash).toBeUndefined();

    // 6. Duplicate registration or OTP resend for already registered email is blocked (409)
    const dupOtpRes = await postAuth(
      jsonReq("http://localhost/api/auth", {
        action: "send_register_otp",
        email,
      })
    );
    expect(dupOtpRes.status).toBe(409);

    // 7. Replaying same registration OTP fails
    const replayRes = await postAuth(
      jsonReq("http://localhost/api/auth", {
        action: "register_student",
        name: "Ananya Rao",
        email,
        otp: code,
        password: "StrongPass99",
        isIndividualLearner: true,
      })
    );
    expect(replayRes.status).toBe(400);

    // 8. Wrong password login fails, valid password succeeds and issues encrypted HttpOnly session
    const wrongLoginRes = await postAuth(
      jsonReq("http://localhost/api/auth", {
        action: "login_student",
        email,
        password: "WrongPass99",
      })
    );
    expect(wrongLoginRes.status).toBe(400);

    const loginRes = await postAuth(
      jsonReq("http://localhost/api/auth", {
        action: "login_student",
        email,
        password: "StrongPass99",
      })
    );
    expect(loginRes.status).toBe(200);
    const setCookie = loginRes.headers.get("set-cookie") ?? "";
    expect(setCookie).toContain("roleloop_session=v1.");
    expect(setCookie.toLowerCase()).toContain("httponly");

    const sessionCookie = setCookie.split(";")[0];
    const meRes = await getAuth(
      new Request("http://localhost/api/auth", {
        headers: { cookie: sessionCookie },
      })
    );
    const meJson = (await meRes.json()) as {
      authenticated: boolean;
      user?: { emailVerified?: boolean };
    };
    expect(meJson.authenticated).toBe(true);
    expect(meJson.user?.emailVerified).toBe(true);
  });

  it("fails closed (503) in production if RESEND_API_KEY is unconfigured", async () => {
    const prevNodeEnv = process.env.NODE_ENV;
    const prevResend = process.env.RESEND_API_KEY;
    const prevE2E = process.env.ROLELOOP_E2E_LOCAL_MAILBOX;
    try {
      (process.env as Record<string, string | undefined>).NODE_ENV = "production";
      delete process.env.RESEND_API_KEY;
      delete process.env.ROLELOOP_E2E_LOCAL_MAILBOX;

      const res = await postAuth(
        jsonReq("https://www.roleloop.in/api/auth", {
          action: "send_register_otp",
          email: "prodtest@vit.ac.in",
        })
      );
      expect(res.status).toBe(503);
      const body = (await res.json()) as { devPreviewCode?: string; error?: string };
      expect(body.devPreviewCode).toBeUndefined();
      expect(body.error).toBeTruthy();
    } finally {
      (process.env as Record<string, string | undefined>).NODE_ENV = prevNodeEnv;
      if (prevResend) process.env.RESEND_API_KEY = prevResend;
      if (prevE2E) process.env.ROLELOOP_E2E_LOCAL_MAILBOX = prevE2E;
    }
  });

  it("enforces fail-closed 401/403 authorization boundaries, anti-IDOR, SQL limits, and OAuth hijack immunity", async () => {
    // 1. Unauthenticated access rejected with 401 across all protected endpoints
    expect((await getDaily(new Request("http://localhost/api/daily"))).status).toBe(401);
    expect((await getGroups(new Request("http://localhost/api/groups"))).status).toBe(401);
    expect((await getInstitute(new Request("http://localhost/api/institute"))).status).toBe(401);
    expect((await getAdmin(new Request("http://localhost/api/admin"))).status).toBe(401);
    expect((await getRecruiter(new Request("http://localhost/api/recruiter"))).status).toBe(401);

    // 2. Role isolation: student session blocked from institute/admin/recruiter APIs
    const studentCookie = `roleloop_session=${signSessionToken({ id: "u-fe-1", type: "student" })}`;
    expect(
      (await getInstitute(new Request("http://localhost/api/institute", { headers: { cookie: studentCookie } }))).status
    ).toBe(401);
    expect(
      (await postInstitute(jsonReq("http://localhost/api/institute", { action: "toggle_exam_holiday" }, studentCookie))).status
    ).toBe(401);
    expect(
      (await postAdmin(jsonReq("http://localhost/api/admin", { action: "create_institution" }, studentCookie))).status
    ).toBe(401);
    expect(
      (
        await patchRecruiter(
          new Request("http://localhost/api/recruiter", {
            method: "PATCH",
            headers: { "content-type": "application/json", cookie: studentCookie },
            body: JSON.stringify({ requestId: "req-1", status: "accepted" }),
          })
        )
      ).status
    ).toBe(401);

    // 3. Cross-tenant invite lookup IDOR blocked (rival institute cannot view VIT private squad invite)
    const rivalInstCookie = `roleloop_session=${signSessionToken({ id: "inst-srm", type: "institute" })}`;
    const idorInviteRes = await postGroups(
      jsonReq(
        "http://localhost/api/groups",
        { action: "join_by_invite", inviteCode: "VIT-SQ1" },
        rivalInstCookie
      )
    );
    expect(idorInviteRes.status).toBe(403);

    // 4. Student /api/daily ignores forged client prVerification payload
    const forgedDailyRes = await postDaily(
      jsonReq(
        "http://localhost/api/daily",
        {
          action: "submit",
          taskId: "nonexistent-task",
          payload: {
            notes: "<script>alert(1)</script> fixed check",
            prVerification: { status: "verified", owner: "attacker" },
          },
        },
        studentCookie
      )
    );
    const forgedJson = (await forgedDailyRes.json()) as { prVerification?: unknown };
    expect(forgedJson.prVerification).toBeUndefined();

    // 5. SQL sandbox caps oversized multi-statement floods & >8KB payloads
    const floodedSql = Array.from({ length: 20 }, () => "SELECT 1").join("; ");
    const floodRes = await postSql(
      jsonReq("http://localhost/api/tools/sql", { sql: floodedSql }, studentCookie)
    );
    expect(floodRes.status).toBe(400);

    // 6. GitHub webhook rejects oversized bodies (>256KB) cleanly
    const hugeWebhookRes = await postWebhook(
      new Request("http://localhost/api/webhooks/github", {
        method: "POST",
        headers: { "x-hub-signature-256": "sha256=abc" },
        body: "x".repeat(300_000),
      })
    );
    expect(hugeWebhookRes.status).toBe(413);

    // 7. GitHub OAuth cannot hijack an existing student merely by matching an unverified githubUsername
    const attackerOAuth = upsertGithubOAuthStudent({
      githubOAuthId: "gh-attacker-999",
      githubUsername: "aarav_fe",
      name: "Attacker",
      email: "attacker@evil.test",
      emailVerifiedByGithub: true,
    });
    expect(attackerOAuth.id).not.toBe("u-fe-1");
    expect(attackerOAuth.email).toBe("attacker@evil.test");

    // 8. Interactive Demo login enforces server-side Demo1234 password without leaking secret
    const badDemoRes = await postAuth(
      jsonReq("http://localhost/api/auth", {
        action: "demo_login",
        userId: "u-real-demo",
        password: "WrongPass",
      })
    );
    expect(badDemoRes.status).toBe(401);
    const badDemoJson = (await badDemoRes.json()) as { error?: string };
    expect(badDemoJson.error).not.toContain("Demo1234");

    const okDemoRes = await postAuth(
      jsonReq("http://localhost/api/auth", {
        action: "demo_login",
        userId: "u-real-demo",
        password: "Demo1234",
      })
    );
    expect(okDemoRes.status).toBe(200);
    const setCookieHeader = okDemoRes.headers.get("set-cookie") ?? "";
    expect(setCookieHeader).toContain("roleloop_session=");

    // 9. Active session sliding refresh succeeds with valid cookie & rejects unauthenticated/expired calls
    const unauthRefresh = await postAuth(
      jsonReq("http://localhost/api/auth", { action: "refresh_session" })
    );
    expect(unauthRefresh.status).toBe(401);

    const sessionCookiePair = setCookieHeader.split(";")[0];
    const okRefresh = await postAuth(
      jsonReq("http://localhost/api/auth", { action: "refresh_session" }, sessionCookiePair)
    );
    expect(okRefresh.status).toBe(200);
    expect(okRefresh.headers.get("set-cookie")).toContain("roleloop_session=");
  });
});
