import crypto from "crypto";
import { beforeEach, describe, expect, it } from "vitest";
import { GET as getAuth, POST as postAuth } from "../../src/app/api/auth/route";
import { POST as postAdmin } from "../../src/app/api/admin/route";
import { GET as getGithubCallback } from "../../src/app/api/auth/github/callback/route";
import {
  clearFailedLogins,
  hashPassword,
  isAccountLocked,
  isStrongPassword,
  signSessionToken,
  verifyPassword,
  verifySessionToken,
} from "../../src/domain/security";
import { verifyEdgeSessionToken } from "../../src/domain/edge-security";
import { issuePersistedOtp } from "../../src/repositories/auth-state";
import {
  approveInstituteApplication,
  grantProAccessByEmail,
  loginStudent,
  resetStoreForTests,
  selectStudentProject,
  selectStudentRoleAndJoinRoom,
  submitInstituteApplication,
  upsertOAuthStudent,
} from "../../src/repositories/store";

function jsonPost(url: string, body: unknown, cookie?: string) {
  const headers: Record<string, string> = { "content-type": "application/json" };
  if (cookie) headers.cookie = cookie;
  return new Request(url, {
    method: "POST",
    headers,
    body: JSON.stringify(body),
  });
}

async function registerStudentViaOtp(email: string, password: string, name: string) {
  const otpRes = await postAuth(
    jsonPost("http://localhost/api/auth", {
      action: "send_register_otp",
      email,
    })
  );
  expect(otpRes.status).toBe(200);
  const { devPreviewCode } = (await otpRes.json()) as { devPreviewCode: string };
  expect(devPreviewCode).toMatch(/^\d{6}$/);

  const regRes = await postAuth(
    jsonPost("http://localhost/api/auth", {
      action: "register_student",
      name,
      email,
      otp: devPreviewCode,
      password,
      isIndividualLearner: true,
    })
  );
  expect(regRes.status).toBe(201);
  const cookie = (regRes.headers.get("set-cookie") ?? "").split(";")[0];
  return { regRes, cookie };
}

describe("Exhaustive Password, Auth & Session Security Suite", () => {
  beforeEach(() => {
    resetStoreForTests();
  });

  it("enforces exact scrypt verification, salt uniqueness, and rejects malformed hashes or variants", () => {
    const pw = "Strict@Pass99";
    const h1 = hashPassword(pw);
    const h2 = hashPassword(pw);
    expect(h1).not.toBe(h2);
    expect(h1).toMatch(/^[0-9a-f]{32}:[0-9a-f]{64}$/i);

    expect(verifyPassword(pw, h1)).toBe(true);
    expect(verifyPassword(pw.toLowerCase(), h1)).toBe(false);
    expect(verifyPassword(`${pw} `, h1)).toBe(false);
    expect(verifyPassword(` ${pw}`, h1)).toBe(false);
    expect(verifyPassword(pw.slice(0, -1), h1)).toBe(false);
    expect(verifyPassword(`${pw}1`, h1)).toBe(false);
    expect(verifyPassword("", h1)).toBe(false);
    expect(verifyPassword(null as unknown as string, h1)).toBe(false);
    expect(verifyPassword(["Strict@Pass99"] as unknown as string, h1)).toBe(false);

    // Malformed hashes always fail closed
    expect(verifyPassword(pw, "")).toBe(false);
    expect(verifyPassword(pw, "not-a-hash")).toBe(false);
    expect(verifyPassword(pw, ":")).toBe(false);
    expect(verifyPassword(pw, `${"a".repeat(32)}:${"z".repeat(64)}`)).toBe(false);
    expect(verifyPassword(pw, `${h1}:extra`)).toBe(false);

    // Runtime type confusion on password strength validator
    expect(isStrongPassword(pw)).toBe(true);
    expect(isStrongPassword(["A", "B", "C", "D", "E", "F", "G", "@"] as unknown as string)).toBe(
      false
    );
    expect(isStrongPassword({} as unknown as string)).toBe(false);
  });

  it("strictly isolates passwords across multiple accounts and clears stale cookies on failed login", async () => {
    const ts = Date.now();
    const emailA = `alice_${ts}@testmail.in`;
    const passA = "Alice@Pass111";
    const emailB = `bob_${ts}@testmail.in`;
    const passB = "Bob@Pass222";

    const { cookie: cookieA } = await registerStudentViaOtp(emailA, passA, "Alice");
    const { cookie: cookieB } = await registerStudentViaOtp(emailB, passB, "Bob");
    expect(cookieA).toContain("roleloop_session=v1.");
    expect(cookieB).toContain("roleloop_session=v1.");

    // Cross-password login MUST fail for every wrong/swapped/modified password (stays below 5-attempt lock)
    for (const badPass of [passB, "Wrong@Pass999", "alice@pass111", `${passA} `]) {
      const failA = await postAuth(
        jsonPost("http://localhost/api/auth", {
          action: "login_student",
          email: emailA,
          password: badPass,
        })
      );
      expect(failA.status).toBe(400);
      expect((await failA.json()).error).toMatch(/invalid email or password/i);
    }

    // Swapped password on Bob must fail and clears any stale Alice cookie sent on the request
    const failWithStaleCookie = await postAuth(
      jsonPost(
        "http://localhost/api/auth",
        {
          action: "login_student",
          email: emailB,
          password: passA,
        },
        cookieA
      )
    );
    expect(failWithStaleCookie.status).toBe(400);
    const setCookieHeader = failWithStaleCookie.headers.get("set-cookie") ?? "";
    expect(setCookieHeader).toContain("roleloop_session=;");

    // Non-string JSON payloads rejected cleanly without throwing 500
    const objPass = await postAuth(
      jsonPost("http://localhost/api/auth", {
        action: "login_student",
        email: emailA,
        password: { bad: true },
      })
    );
    expect(objPass.status).toBe(400);

    // Valid passwords work cleanly and return stripped users without passwordHash
    const okA = await postAuth(
      jsonPost("http://localhost/api/auth", {
        action: "login_student",
        email: emailA,
        password: passA,
      })
    );
    expect(okA.status).toBe(200);
    const jsonA = (await okA.json()) as { user?: { email?: string; passwordHash?: string } };
    expect(jsonA.user?.email).toBe(emailA);
    expect(jsonA.user?.passwordHash).toBeUndefined();
  });

  it("blocks lockout bypass via email whitespace padding and unlocks after password reset", async () => {
    const email = `lock_${Date.now()}@testmail.in`;
    const pass1 = "Lock@Pass123";
    const pass2 = "Reset@Pass456";
    clearFailedLogins(email);
    await registerStudentViaOtp(email, pass1, "Lock Student");

    for (let i = 0; i < 5; i++) {
      const r = await postAuth(
        jsonPost("http://localhost/api/auth", {
          action: "login_student",
          email: i % 2 === 0 ? email : `  ${email.toUpperCase()}  `,
          password: `Wrong@${i}999`,
        })
      );
      expect(r.status).toBe(400);
    }

    expect(isAccountLocked(` ${email} `)).toBe(true);
    const lockedRes = await postAuth(
      jsonPost("http://localhost/api/auth", {
        action: "login_student",
        email: `  ${email} `,
        password: pass1,
      })
    );
    expect(lockedRes.status).toBe(429);

    // Password reset OTP flow invalidates old password immediately & accepts new password
    const wrongOtp = "000000";
    const badReset = await postAuth(
      jsonPost("http://localhost/api/auth", {
        action: "forgot_password_confirm",
        email,
        otp: wrongOtp,
        newPassword: pass2,
      })
    );
    expect(badReset.status).toBe(400);

    const regOtp = await issuePersistedOtp(email, "register_verify");
    const crossPurposeReset = await postAuth(
      jsonPost("http://localhost/api/auth", {
        action: "forgot_password_confirm",
        email,
        otp: regOtp,
        newPassword: pass2,
      })
    );
    expect(crossPurposeReset.status).toBe(400);

    const realResetOtp = await issuePersistedOtp(email, "password_reset_student");
    const okReset = await postAuth(
      jsonPost("http://localhost/api/auth", {
        action: "forgot_password_confirm",
        email,
        otp: realResetOtp,
        newPassword: pass2,
      })
    );
    expect(okReset.status).toBe(200);

    // Single-use reset OTP cannot be replayed
    const replayReset = await postAuth(
      jsonPost("http://localhost/api/auth", {
        action: "forgot_password_confirm",
        email,
        otp: realResetOtp,
        newPassword: "Another@Pass789",
      })
    );
    expect(replayReset.status).toBe(400);

    // Old password now rejected; new password succeeds
    expect(
      (
        await postAuth(
          jsonPost("http://localhost/api/auth", {
            action: "login_student",
            email,
            password: pass1,
          })
        )
      ).status
    ).toBe(400);

    expect(
      (
        await postAuth(
          jsonPost("http://localhost/api/auth", {
            action: "login_student",
            email,
            password: pass2,
          })
        )
      ).status
    ).toBe(200);
  });

  it("blocks passwordless OAuth accounts from opening with arbitrary passwords, and validates institute/superadmin auth", async () => {
    const oauthUser = upsertOAuthStudent({
      provider: "google",
      oauthId: `g-sec-${Date.now()}`,
      email: `oauth_only_${Date.now()}@gmail.com`,
      name: "OAuth Student",
      emailVerified: true,
    });
    expect(oauthUser.passwordHash).toBeUndefined();
    expect(() => loginStudent(oauthUser.email, "AnyRandom@99")).toThrow(/invalid email or password/i);

    const apiOauthLogin = await postAuth(
      jsonPost("http://localhost/api/auth", {
        action: "login_student",
        email: oauthUser.email,
        password: "AnyRandom@99",
      })
    );
    expect(apiOauthLogin.status).toBe(400);

    // Institute password check
    const app = submitInstituteApplication({
      institutionName: "PSG Tech",
      adminEmail: `tpo_${Date.now()}@psgtech.ac.in`,
      contactName: "TPO",
      contactPhone: "9999999999",
      city: "Coimbatore",
      requestedSeats: 50,
      password: "Institute@Pass99",
    });
    const approved = approveInstituteApplication({
      applicationId: app.id,
      code: `PSG-${Date.now().toString().slice(-4)}`,
      seatLimit: 50,
    });
    const badInst = await postAuth(
      jsonPost("http://localhost/api/auth", {
        action: "login_institute",
        institutionCode: approved.code,
        adminEmail: approved.adminEmail,
        password: "WrongInst@Password",
      })
    );
    expect(badInst.status).toBe(400);

    // SuperAdmin auth rejects wrong secrets and clears stale cookie
    const badAdmin = await postAuth(
      jsonPost("http://localhost/api/auth", {
        action: "login_superadmin",
        secret: "wrong-admin-secret",
      })
    );
    expect(badAdmin.status).toBe(401);

    // Legacy 2-part HMAC tokens rejected everywhere; production fails closed without SESSION_SECRET
    const secret = process.env.SESSION_SECRET ?? "roleloop-local-session-secret";
    const fakeData = Buffer.from(
      JSON.stringify({ id: "superadmin", type: "superadmin", exp: Date.now() + 60_000 })
    ).toString("base64url");
    const fakeSig = crypto.createHmac("sha256", secret).update(fakeData).digest("base64url");
    const legacyToken = `${fakeData}.${fakeSig}`;
    expect(verifySessionToken(legacyToken)).toBeNull();
    expect(await verifyEdgeSessionToken(legacyToken, secret)).toBeNull();

    const prevNodeEnv = process.env.NODE_ENV;
    const prevSecret = process.env.SESSION_SECRET;
    try {
      (process.env as Record<string, string | undefined>).NODE_ENV = "production";
      delete process.env.SESSION_SECRET;
      expect(() => signSessionToken({ id: "u-1", type: "student" })).toThrow(/SESSION_SECRET/);
      const defaultSigned = "v1.AAAAAAAAAAAA.BBBBBBBBBBBBBBBBBBBBBBBBBBBB";
      expect(verifySessionToken(defaultSigned)).toBeNull();
    } finally {
      (process.env as Record<string, string | undefined>).NODE_ENV = prevNodeEnv;
      if (prevSecret === undefined) delete process.env.SESSION_SECRET;
      else process.env.SESSION_SECRET = prevSecret;
    }

    // Authenticated GET /api/auth never returns passwordHash
    const { cookie } = await registerStudentViaOtp(
      `me_${Date.now()}@testmail.in`,
      "SafeMe@Pass99",
      "Safe User"
    );
    const meRes = await getAuth(
      new Request("http://localhost/api/auth", { headers: { cookie } })
    );
    const meJson = (await meRes.json()) as {
      authenticated: boolean;
      hasPassword?: boolean;
      user?: Record<string, unknown>;
    };
    expect(meJson.authenticated).toBe(true);
    expect(meJson.hasPassword).toBe(true);
    expect(meJson.user?.passwordHash).toBeUndefined();

    // Missing OAuth code fails closed safely
    const ghNoCode = await getGithubCallback(
      new Request("https://www.roleloop.in/api/auth/github/callback")
    );
    expect(ghNoCode.status).toBe(307);
    expect(ghNoCode.headers.get("location")).toContain("github_oauth=missing_code");
  });

  it("never auto-assigns roles on registration and resets user Day-1 progress without deleting accounts or plans", async () => {
    const email = `keep_acct_${Date.now()}@testmail.in`;
    const pass = "KeepAcct@Pass99";
    const { regRes } = await registerStudentViaOtp(email, pass, "Aarav Keep");
    const regBody = (await regRes.json()) as {
      assignedRole: unknown;
      user: { id: string; roleSelected?: boolean; projectSelected?: boolean };
    };
    expect(regBody.assignedRole).toBeNull();
    expect(regBody.user.roleSelected).toBe(false);
    expect(regBody.user.projectSelected).toBe(false);

    // Grant Pro and advance project & role selection
    await grantProAccessByEmail({ email, durationDays: 90 });
    selectStudentProject(regBody.user.id, 3);
    const joined = selectStudentRoleAndJoinRoom(regBody.user.id, "backend");
    expect(joined.assignedRole).toBe("backend");

    // Admin calls non-destructive reset_users_progress_day1
    const adminCookie = `roleloop_session=${signSessionToken({ id: "superadmin", type: "superadmin" })}`;
    const resetRes = await postAdmin(
      jsonPost(
        "http://localhost/api/admin",
        { action: "reset_users_progress_day1", email },
        adminCookie
      )
    );
    expect(resetRes.status).toBe(200);
    const resetJson = (await resetRes.json()) as {
      ok: boolean;
      resetUsersCount: number;
      scope: string;
    };
    expect(resetJson.ok).toBe(true);
    expect(resetJson.resetUsersCount).toBe(1);
    expect(resetJson.scope).toBe("single");

    // Same account, password & Pro tier are preserved while project/role selections reset to Day 1
    const loginRes = await postAuth(
      jsonPost("http://localhost/api/auth", {
        action: "login_student",
        email,
        password: pass,
      })
    );
    expect(loginRes.status).toBe(200);
    const loginData = (await loginRes.json()) as {
      user: {
        planTier?: string;
        projectSelected?: boolean;
        roleSelected?: boolean;
      };
    };
    expect(loginData.user.planTier).toBe("pro");
    expect(loginData.user.projectSelected).toBe(false);
    expect(loginData.user.roleSelected).toBe(false);
  });
});
