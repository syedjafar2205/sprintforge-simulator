import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";
import { middleware } from "../../src/middleware";
import { POST as postContact } from "../../src/app/api/contact/route";
import { GET as getAdmin, POST as postAdmin } from "../../src/app/api/admin/route";
import { POST as postRazorpayWebhook } from "../../src/app/api/webhooks/razorpay/route";
import { signSessionToken } from "../../src/domain/security";

describe("Application-Wide API, CSRF, Payload & Header Security", () => {
  it("blocks oversized payloads on /api/contact and /api/webhooks/razorpay and rejects invalid HMAC", async () => {
    const hugeBody = JSON.stringify({
      name: "Attacker",
      email: "a@example.com",
      topic: "Bug or Curriculum Report",
      message: "x".repeat(20_000),
    });
    const bigContactRes = await postContact(
      new NextRequest("http://localhost/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: hugeBody,
      })
    );
    expect(bigContactRes.status).toBe(413);

    const bigWebhookRes = await postRazorpayWebhook(
      new Request("http://localhost/api/webhooks/razorpay", {
        method: "POST",
        headers: { "x-razorpay-signature": "a".repeat(64) },
        body: "x".repeat(270_000),
      })
    );
    expect(bigWebhookRes.status).toBe(413);

    const badSigRes = await postRazorpayWebhook(
      new Request("http://localhost/api/webhooks/razorpay", {
        method: "POST",
        headers: { "x-razorpay-signature": "0".repeat(64) },
        body: JSON.stringify({ event: "payment.captured" }),
      })
    );
    expect(badSigRes.status).toBe(401);
  });

  it("blocks non-superadmin / unauthenticated callers on /api/admin with no-store headers", async () => {
    const unauth = await getAdmin(new Request("http://localhost/api/admin"));
    expect(unauth.status).toBe(401);
    expect(unauth.headers.get("cache-control")).toContain("no-store");

    const studentToken = signSessionToken({ id: "u-stu-sec", type: "student" }, 60_000);
    const stuRes = await postAdmin(
      new Request("http://localhost/api/admin", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          cookie: `roleloop_session=${studentToken}`,
        },
        body: JSON.stringify({ action: "reset_users_progress_day1" }),
      })
    );
    expect(stuRes.status).toBe(401);
    expect(stuRes.headers.get("cache-control")).toContain("no-store");
  });

  it("enforces CSRF same-origin, API auth, and hardened response security headers in Edge middleware", async () => {
    const csrfCrossSite = await middleware(
      new NextRequest("http://localhost/api/daily", {
        method: "POST",
        headers: {
          host: "www.roleloop.in",
          origin: "https://evil.attacker.com",
          "sec-fetch-site": "cross-site",
        },
      })
    );
    expect(csrfCrossSite.status).toBe(403);
    expect(csrfCrossSite.headers.get("x-frame-options")).toBe("DENY");
    expect(csrfCrossSite.headers.get("x-content-type-options")).toBe("nosniff");
    expect(csrfCrossSite.headers.get("strict-transport-security")).toContain("max-age=");
    expect(csrfCrossSite.headers.get("content-security-policy")).toContain("frame-ancestors 'none'");

    for (const protectedApi of [
      "/api/daily",
      "/api/workspace/chat",
      "/api/tools/state",
      "/api/admin",
      "/api/institute",
    ]) {
      const res = await middleware(new NextRequest(`http://localhost${protectedApi}`));
      expect(res.status).toBe(401);
      expect(res.headers.get("cache-control")).toContain("no-store");
    }
  });
});
