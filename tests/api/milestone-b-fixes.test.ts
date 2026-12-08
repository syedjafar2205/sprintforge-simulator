import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { POST as postContact } from "../../src/app/api/contact/route";
import { GET as getGoogleOAuth } from "../../src/app/api/auth/google/route";
import {
  createOAuthStateRedirect,
  verifyOAuthStateWithIntent,
} from "../../src/domain/oauth";
import {
  IDLE_TIMEOUT_MS,
  shouldTriggerIdleLogout,
} from "../../src/domain/session-idle";
import { buildPlainEnglishTaskGuide } from "../../src/domain/expected-vault";
import {
  loginExistingOAuthStudent,
  loginStudent,
  resetStoreForTests,
  upsertOAuthStudent,
} from "../../src/repositories/store";

describe("Milestone B reliability, auth gates, idle session & support mailbox routing", () => {
  const origResend = process.env.RESEND_API_KEY;
  const origSupportInbox = process.env.SUPPORT_INBOX_EMAIL;

  beforeEach(() => {
    resetStoreForTests();
    delete process.env.SUPPORT_INBOX_EMAIL;
  });

  afterEach(() => {
    vi.restoreAllMocks();
    if (origResend === undefined) delete process.env.RESEND_API_KEY;
    else process.env.RESEND_API_KEY = origResend;
    if (origSupportInbox === undefined) delete process.env.SUPPORT_INBOX_EMAIL;
    else process.env.SUPPORT_INBOX_EMAIL = origSupportInbox;
  });

  it("routes all contact inquiries to support@roleloop.in with sender reply_to header", async () => {
    process.env.RESEND_API_KEY = "re_test_key";
    const fetchMock = vi.fn(
      async (_input: RequestInfo | URL, _init?: RequestInit) =>
        new Response(JSON.stringify({ id: "mail_1" }), { status: 200 })
    );
    vi.stubGlobal("fetch", fetchMock);

    const req = new NextRequest("https://www.roleloop.in/api/contact", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        name: "Priya Nair",
        email: "priya.nair@vit.edu",
        topic: "Press & General Inquiry",
        message: "Requesting campus batch onboarding kit and press facts for our placement brochure.",
      }),
    });
    const res = await postContact(req);
    expect(res.status).toBe(200);
    const json = (await res.json()) as { routedTo?: string; mailDelivered?: boolean };
    expect(json.routedTo).toBe("support@roleloop.in");
    expect(json.mailDelivered).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const firstInit = fetchMock.mock.calls[0]?.[1];
    const callBody = JSON.parse(String(firstInit?.body ?? "{}")) as {
      to?: string[];
      reply_to?: string;
    };
    expect(callBody.to).toEqual(["support@roleloop.in"]);
    expect(callBody.reply_to).toBe("priya.nair@vit.edu");
  });

  it("enforces idle expiration strictly after confirmed login + 5m inactivity (never on Launch Page while browsing signed out)", () => {
    const now = 1_750_000_000_000;
    // Signed out on Launch Page with stale timestamp must NEVER expire
    expect(
      shouldTriggerIdleLogout({
        serverAuthenticated: false,
        nowMs: now,
        lastActivityMs: now - IDLE_TIMEOUT_MS - 60_000,
      })
    ).toBe(false);

    // Logged in + recently active (2m ago) must stay active
    expect(
      shouldTriggerIdleLogout({
        serverAuthenticated: true,
        nowMs: now,
        lastActivityMs: now - 2 * 60_000,
      })
    ).toBe(false);

    // Logged in + genuinely idle for >= 5 minutes must expire cleanly
    expect(
      shouldTriggerIdleLogout({
        serverAuthenticated: true,
        nowMs: now,
        lastActivityMs: now - IDLE_TIMEOUT_MS,
      })
    ).toBe(true);
  });

  it("blocks login without prior signup across both password login and OAuth Login intent", async () => {
    expect(() =>
      loginStudent("never.signed.up@student.edu", "VerifyPass99")
    ).toThrow(/Please sign up first/i);

    expect(
      loginExistingOAuthStudent({
        provider: "google",
        oauthId: "g-unregistered-999",
        email: "unregistered.oauth@gmail.com",
        emailVerified: true,
      })
    ).toBeNull();

    // Preserves OAuth intent=login safely in signed cookie
    process.env.GOOGLE_CLIENT_ID = "gid-test";
    process.env.GOOGLE_CLIENT_SECRET = "gsec-test";
    const oauthInitRes = await getGoogleOAuth(
      new Request("https://www.roleloop.in/api/auth/google?intent=login")
    );
    expect(oauthInitRes.status).toBe(307);
    const loc = new URL(oauthInitRes.headers.get("location") ?? "");
    const state = loc.searchParams.get("state");
    const cookieHeader = oauthInitRes.headers.get("set-cookie") ?? "";
    const parsedCheck = verifyOAuthStateWithIntent(
      new Request("https://www.roleloop.in/api/auth/google/callback", {
        headers: { cookie: cookieHeader.split(";")[0] ?? "" },
      }),
      "google",
      state
    );
    expect(parsedCheck.valid).toBe(true);
    expect(parsedCheck.intent).toBe("login");

    // Once signed up via register intent, OAuth login succeeds!
    const created = upsertOAuthStudent({
      provider: "google",
      oauthId: "g-registered-101",
      email: "signedup.student@gmail.com",
      name: "Signed Up",
      emailVerified: true,
    });
    const signedIn = loginExistingOAuthStudent({
      provider: "google",
      oauthId: "g-registered-101",
      email: "signedup.student@gmail.com",
      emailVerified: true,
    });
    expect(signedIn?.id).toBe(created.id);

    // Ensure createOAuthStateRedirect default intent remains 'register'
    const defaultRedir = createOAuthStateRedirect(
      new Request("https://www.roleloop.in/api/auth/github"),
      new URL("https://github.com/login/oauth/authorize"),
      "github",
      "abc-state"
    );
    expect(
      verifyOAuthStateWithIntent(
        new Request("https://www.roleloop.in/api/auth/github/callback", {
          headers: { cookie: (defaultRedir.headers.get("set-cookie") ?? "").split(";")[0] ?? "" },
        }),
        "github",
        "abc-state"
      ).intent
    ).toBe("register");
  });

  it("generates clear problem-first plain-English daily task explanations", () => {
    const guide = buildPlainEnglishTaskGuide({
      projectNumber: 1,
      sprintNumber: 1,
      workingDay: 1,
      roleId: "backend",
      focus: "Stop sold-out items from selling",
      trackName: "ShopFast Commerce",
      scenario: "Two shoppers click Buy at once.",
      friendlyToolLabel: "API Tester (Demo)",
    });
    expect(guide.plainEnglishSummary).toContain("Real Problem to Solve");
    expect(guide.bulletPoints).toHaveLength(4);
    expect(guide.bulletPoints[0]).toContain("Step 1");
  });
});
