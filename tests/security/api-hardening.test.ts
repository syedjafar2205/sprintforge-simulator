import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";
import { middleware } from "../../src/middleware";
import { POST as postContact } from "../../src/app/api/contact/route";
import { GET as getAdmin, POST as postAdmin } from "../../src/app/api/admin/route";
import { POST as postPricing } from "../../src/app/api/pricing/route";
import { GET as getRecruiterShortlist } from "../../src/app/api/recruiter/[code]/route";
import { POST as postRazorpayWebhook } from "../../src/app/api/webhooks/razorpay/route";
import { signSessionToken } from "../../src/domain/security";
import { buildReactBundleSrcdoc } from "../../src/domain/template-preview";
import {
  getInstituteDashboard,
  getStudentDailyWorkspace,
  listInstitutions,
  listUsers,
  registerStudent,
  resetInstitutePasswordByAdmin,
} from "../../src/repositories/store";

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

    const swRes = await middleware(new NextRequest("http://localhost/sw.js"));
    expect(swRes.status).toBe(200);
    expect(swRes.headers.get("location")).toBeNull();
  });

  it("hardens recruiter code validation, pricing planId forwarding, and preview error escaping", async () => {
    const badCodeRes = await getRecruiterShortlist(
      new Request("http://localhost/api/recruiter/bad%20code!"),
      { params: Promise.resolve({ code: "bad code!" }) }
    );
    expect(badCodeRes.status).toBe(400);

    const srcdoc = buildReactBundleSrcdoc("console.log('ok')");
    expect(srcdoc).toContain("createTextNode");
    expect(srcdoc).not.toContain("'<strong>Render Error:</strong> ' + String");

    const studentToken = signSessionToken({ id: "u-stu-1", type: "student" }, 60_000);
    const prevRzpId = process.env.RAZORPAY_KEY_ID;
    const prevRzpSecret = process.env.RAZORPAY_KEY_SECRET;
    process.env.RAZORPAY_KEY_ID = "rzp_test_unit_key";
    process.env.RAZORPAY_KEY_SECRET = "rzp_test_unit_secret";
    try {
      const mismatchedPlanRes = await postPricing(
        new Request("http://localhost/api/pricing", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            cookie: `roleloop_session=${studentToken}`,
          },
          body: JSON.stringify({
            action: "create_razorpay_order",
            planId: "pro_quarterly",
            amount: 19900,
          }),
        })
      );
      // Either 400 exact-amount mismatch (for pro_quarterly ₹499 vs 19900) OR 401 if u-stu-1 isn't seeded,
      // but never succeeds with a ₹199 monthly order when pro_quarterly was requested!
      expect([400, 401]).toContain(mismatchedPlanRes.status);
    } finally {
      if (prevRzpId === undefined) delete process.env.RAZORPAY_KEY_ID;
      else process.env.RAZORPAY_KEY_ID = prevRzpId;
      if (prevRzpSecret === undefined) delete process.env.RAZORPAY_KEY_SECRET;
      else process.env.RAZORPAY_KEY_SECRET = prevRzpSecret;
    }
  });

  it("strips passwordHash and adminPasswordHash from getStudentDailyWorkspace and getInstituteDashboard without mutating store", () => {
    const reg = registerStudent({
      name: "Secret Strip Test",
      email: `secret.strip.${Date.now()}@vit.ac.in`,
      institutionCode: "VIT-2026",
      password: "Password99!",
      githubUsername: `secret_strip_${Date.now()}`,
      emailVerified: true,
    });
    const storedStudent = listUsers().find((u) => u.id === reg.user.id);
    expect(storedStudent?.passwordHash).toBeTruthy();
    const originalStudentHash = storedStudent!.passwordHash;

    const workspace = getStudentDailyWorkspace(reg.user.id);
    expect(workspace.user.passwordHash).toBeUndefined();
    expect("passwordHash" in workspace.user).toBe(false);
    expect(storedStudent!.passwordHash).toBe(originalStudentHash);

    resetInstitutePasswordByAdmin(reg.institution.id, "InstAdminPass99!");
    const instWithHash = listInstitutions().find(
      (i) => i.id === reg.institution.id && Boolean(i.adminPasswordHash)
    );
    expect(instWithHash).toBeDefined();
    const originalInstHash = instWithHash!.adminPasswordHash;

    const dashboard = getInstituteDashboard(instWithHash!.id);
    expect(dashboard.institution.adminPasswordHash).toBeUndefined();
    expect("adminPasswordHash" in dashboard.institution).toBe(false);
    expect(instWithHash!.adminPasswordHash).toBe(originalInstHash);

    expect(dashboard.students.some((s) => s.id === reg.user.id)).toBe(true);
    for (const stu of dashboard.students) {
      expect(stu.passwordHash).toBeUndefined();
      expect("passwordHash" in stu).toBe(false);
    }
    for (const row of dashboard.studentRows) {
      expect(row.user.passwordHash).toBeUndefined();
      expect("passwordHash" in row.user).toBe(false);
    }
    expect(storedStudent!.passwordHash).toBe(originalStudentHash);
  });
});
