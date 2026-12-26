import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { GET as getAuth, POST as postAuth } from "../../src/app/api/auth/route";
import { GET as getGoogleOAuth } from "../../src/app/api/auth/google/route";
import { GET as getDaily } from "../../src/app/api/daily/route";
import {
  resetStoreForTests,
  upsertOAuthStudent,
} from "../../src/repositories/store";
import { signSessionToken } from "../../src/domain/security";

function jsonReq(url: string, body: unknown, cookie?: string) {
  const headers: Record<string, string> = { "content-type": "application/json" };
  if (cookie) headers.cookie = cookie;
  return new Request(url, {
    method: "POST",
    headers,
    body: JSON.stringify(body),
  });
}

describe("Google OAuth, onboarding completion & smart routing", () => {
  const origClientId = process.env.GOOGLE_CLIENT_ID;
  const origClientSecret = process.env.GOOGLE_CLIENT_SECRET;

  beforeEach(() => {
    resetStoreForTests();
  });

  afterEach(() => {
    if (origClientId === undefined) delete process.env.GOOGLE_CLIENT_ID;
    else process.env.GOOGLE_CLIENT_ID = origClientId;
    if (origClientSecret === undefined) delete process.env.GOOGLE_CLIENT_SECRET;
    else process.env.GOOGLE_CLIENT_SECRET = origClientSecret;
  });

  it("redirects cleanly to unconfigured when Google env vars are absent and to Google authorize URL when configured", async () => {
    delete process.env.GOOGLE_CLIENT_ID;
    delete process.env.GOOGLE_CLIENT_SECRET;
    const unconfRes = await getGoogleOAuth(
      new Request("https://roleloop.in/api/auth/google")
    );
    expect(unconfRes.status).toBe(307);
    expect(unconfRes.headers.get("location")).toBe(
      "https://roleloop.in/?google_oauth=unconfigured"
    );

    process.env.GOOGLE_CLIENT_ID = "test-google-client";
    process.env.GOOGLE_CLIENT_SECRET = "test-google-secret";
    const okRes = await getGoogleOAuth(
      new Request("https://roleloop.in/api/auth/google")
    );
    expect(okRes.status).toBe(307);
    const loc = okRes.headers.get("location") ?? "";
    expect(loc).toContain("https://accounts.google.com/o/oauth2/v2/auth");
    expect(loc).toContain("scope=openid+email+profile");
    expect(okRes.headers.get("set-cookie")).toContain("roleloop_google_oauth=");

    const meRes = await getAuth(new Request("https://roleloop.in/api/auth"));
    const meJson = (await meRes.json()) as { googleOAuthEnabled?: boolean };
    expect(meJson.googleOAuthEnabled).toBe(true);
  });

  it("creates new Google OAuth students with profileCompleted=false and planSelectionPending=true, prevents unverified email hijack, and avoids githubUsername collisions", () => {
    const existing = upsertOAuthStudent({
      provider: "google",
      oauthId: "g-existing-0",
      email: "existing_owner@gmail.com",
      name: "Existing Owner",
      emailVerified: true,
    });
    const first = upsertOAuthStudent({
      provider: "google",
      oauthId: "g-1001",
      email: `${existing.githubUsername}@outlook.com`,
      name: "Aarav Google",
      emailVerified: true,
    });

    expect(first.googleOAuthId).toBe("g-1001");
    expect(first.emailVerified).toBe(true);
    expect(first.profileCompleted).toBe(false);
    expect(first.planSelectionPending).toBe(true);
    expect(first.githubUsername).not.toBe(existing.githubUsername); // avoids existing owner's handle

    // Returning login by verified email links same user without duplicating
    const returning = upsertOAuthStudent({
      provider: "google",
      oauthId: "g-1001",
      email: first.email!,
      name: "Aarav Google",
      emailVerified: true,
    });
    expect(returning.id).toBe(first.id);

    // Unverified OAuth email must NEVER link to an existing account
    const unverified = upsertOAuthStudent({
      provider: "google",
      oauthId: "g-evil",
      email: first.email!,
      name: "Spoof",
      emailVerified: false,
    });
    expect(unverified.id).not.toBe(first.id);
  });

  it("smart-routes Campus Code onboarding to /workspace (active license) and Solo onboarding to /pricing (402 gated)", async () => {
    // 1. Unauthenticated complete_onboarding fails 401
    const unauth = await postAuth(
      jsonReq("http://localhost/api/auth", {
        action: "complete_onboarding",
        name: "Test",
        joiningMode: "solo",
        graduationYear: 2027,
      })
    );
    expect(unauth.status).toBe(401);

    // 2. Solo Google signup completes onboarding -> routed to /pricing, still 402 gated until plan selected
    const takenOwner = upsertOAuthStudent({
      provider: "google",
      oauthId: "g-taken-owner",
      email: "taken_owner@gmail.com",
      name: "Taken Owner",
      emailVerified: true,
    });
    const soloUser = upsertOAuthStudent({
      provider: "google",
      oauthId: "g-solo-1",
      email: "solo_student@gmail.com",
      name: "Meera Solo",
      emailVerified: true,
    });
    const soloCookie = `roleloop_session=${signSessionToken({ id: soloUser.id, type: "student" })}`;

    // Cannot claim someone else's githubUsername
    const dupHandleRes = await postAuth(
      jsonReq(
        "http://localhost/api/auth",
        {
          action: "complete_onboarding",
          name: "Meera Solo",
          joiningMode: "solo",
          college: "BMSCE",
          department: "ECE",
          graduationYear: 2028,
          githubUsername: takenOwner.githubUsername,
        },
        soloCookie
      )
    );
    expect(dupHandleRes.status).toBe(400);

    const soloDoneRes = await postAuth(
      jsonReq(
        "http://localhost/api/auth",
        {
          action: "complete_onboarding",
          name: "Meera Solo",
          joiningMode: "solo",
          college: "BMSCE Bangalore",
          department: "ECE",
          graduationYear: 2028,
          githubUsername: "meera_solo_28",
        },
        soloCookie
      )
    );
    expect(soloDoneRes.status).toBe(200);
    const soloDoneJson = (await soloDoneRes.json()) as {
      ok: boolean;
      redirectTo: string;
      user: {
        profileCompleted?: boolean;
        college: string;
        department?: string;
        graduationYear: number;
        academicStage?: string;
        githubUsername: string;
        planSelectionPending?: boolean;
      };
    };
    expect(soloDoneJson.redirectTo).toBe("/pricing?onboarding=1");
    expect(soloDoneJson.user.profileCompleted).toBe(true);
    expect(soloDoneJson.user.college).toBe("BMSCE Bangalore");
    expect(soloDoneJson.user.department).toBe("ECE");
    expect(soloDoneJson.user.graduationYear).toBe(2028);
    expect(soloDoneJson.user.academicStage).toBe("foundation");
    expect(soloDoneJson.user.githubUsername).toBe("meera_solo_28");
    expect(soloDoneJson.user.planSelectionPending).toBe(true);

    // Still 402 before selecting a plan on /pricing
    const gatedDaily = await getDaily(
      new Request("http://localhost/api/daily", { headers: { cookie: soloCookie } })
    );
    expect(gatedDaily.status).toBe(402);

    // 3. Campus Code Google signup completes onboarding -> routed to /workspace with Campus License
    const campusUser = upsertOAuthStudent({
      provider: "google",
      oauthId: "g-campus-1",
      email: "campus_student@vit.ac.in",
      name: "Karthik VIT",
      emailVerified: true,
    });
    const campusCookie = `roleloop_session=${signSessionToken({ id: campusUser.id, type: "student" })}`;

    const campusDoneRes = await postAuth(
      jsonReq(
        "http://localhost/api/auth",
        {
          action: "complete_onboarding",
          name: "Karthik VIT",
          joiningMode: "campus",
          institutionCode: "VIT-2026",
          department: "CSE",
          graduationYear: 2026,
          githubUsername: "karthik_vit_26",
        },
        campusCookie
      )
    );
    expect(campusDoneRes.status).toBe(200);
    const campusJson = (await campusDoneRes.json()) as {
      redirectTo: string;
      user: {
        institutionId?: string;
        planTier?: string;
        planSelectionPending?: boolean;
        profileCompleted?: boolean;
        roleSelected?: boolean;
        projectSelected?: boolean;
      };
    };
    expect(campusJson.redirectTo).toBe("/workspace");
    expect(campusJson.user.institutionId).toBe("inst-vit");
    expect(campusJson.user.planTier).toBe("pro");
    expect(campusJson.user.planSelectionPending).toBe(false);
    expect(campusJson.user.profileCompleted).toBe(true);
    expect(campusJson.user.roleSelected).toBe(false);
    expect(campusJson.user.projectSelected).toBe(false);

    // Unlocked immediately for campus student
    const unlockedDaily = await getDaily(
      new Request("http://localhost/api/daily", { headers: { cookie: campusCookie } })
    );
    expect(unlockedDaily.status).toBe(200);
  });

  it("allows Google OAuth students to set an optional RoleLoop password in onboarding and log in with email + password", async () => {
    const gUser = upsertOAuthStudent({
      provider: "google",
      oauthId: "g-hybrid-login-1",
      email: "hybrid.google@gmail.com",
      name: "Hybrid Google Student",
      emailVerified: true,
    });

    // Attempting email/password login before setting a RoleLoop password guides them clearly (never claims Institute Admin)
    const beforeSetRes = await postAuth(
      jsonReq("http://localhost/api/auth", {
        action: "login_student",
        email: gUser.email,
        password: "SomePassword1",
      })
    );
    expect(beforeSetRes.status).toBe(400);
    const beforeSetJson = (await beforeSetRes.json()) as { error?: string };
    expect(beforeSetJson.error).toMatch(/Google|Forgot password/i);
    expect(beforeSetJson.error).not.toMatch(/Institute Admin/i);

    // Completing onboarding with an optional RoleLoop password activates email+password sign-in alongside Google OAuth
    const gCookie = `roleloop_session=${signSessionToken({ id: gUser.id, type: "student" })}`;
    const doneRes = await postAuth(
      jsonReq(
        "http://localhost/api/auth",
        {
          action: "complete_onboarding",
          name: "Hybrid Google Student",
          joiningMode: "solo",
          college: "NIT Surathkal",
          department: "CSE",
          graduationYear: 2027,
          githubUsername: "hybrid_google_27",
          password: "RoleLoop@123",
          skillLevel: "zero",
        },
        gCookie
      )
    );
    expect(doneRes.status).toBe(200);
    const doneJson = (await doneRes.json()) as { user?: { skillLevel?: string } };
    expect(doneJson.user?.skillLevel).toBe("zero");

    const passLoginRes = await postAuth(
      jsonReq("http://localhost/api/auth", {
        action: "login_student",
        email: gUser.email,
        password: "RoleLoop@123",
      })
    );
    expect(passLoginRes.status).toBe(200);
    const passLoginJson = (await passLoginRes.json()) as { user?: { id: string; email: string } };
    expect(passLoginJson.user?.id).toBe(gUser.id);
    expect(passLoginJson.user?.email).toBe(gUser.email);
  });
});
