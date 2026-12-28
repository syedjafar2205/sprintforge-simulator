import fs from "node:fs";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  getEmailDeliveryProviders,
  isBrevoConfigured,
  isEmailDeliveryConfigured,
  sendRoleLoopEmail,
} from "../../src/domain/email";
import {
  clearResponseCacheForTests,
  getCachedValue,
  invalidateCachePrefix,
  setCachedValue,
} from "../../src/lib/response-cache";
import { isTransientPgError, withPgRetry } from "../../src/repositories/pg-adapter";
import { GET as getHealth } from "../../src/app/api/health/route";
import {
  bulkRegisterStudentsFromCsv,
  createCommercialInstitution,
  listUsers,
} from "../../src/repositories/store";

describe("Zero-cost scale & reliability upgrades", () => {
  const originalEnv = { ...process.env };

  afterEach(() => {
    process.env = { ...originalEnv };
    clearResponseCacheForTests();
    vi.restoreAllMocks();
  });

  it("1. supports Resend -> Brevo failover in email delivery", async () => {
    expect(isBrevoConfigured({ BREVO_API_KEY: "xkeysib-test" })).toBe(true);
    expect(isEmailDeliveryConfigured({ BREVO_API_KEY: "xkeysib-test" })).toBe(true);
    expect(
      getEmailDeliveryProviders({
        RESEND_API_KEY: "re_test",
        BREVO_API_KEY: "xkeysib-test",
      })
    ).toEqual({ resend: true, brevo: true, smtp: false });

    process.env.RESEND_API_KEY = "re_test_key";
    process.env.BREVO_API_KEY = "xkeysib_test_key";
    process.env.BREVO_FROM_EMAIL = "RoleLoop <no-reply@roleloop.in>";
    delete process.env.SMTP_HOST;
    delete process.env.SMTP_USER;
    delete process.env.SMTP_PASS;

    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(new Response("rate limited", { status: 429 }))
      .mockResolvedValueOnce(new Response('{"messageId":"brevo-1"}', { status: 201 }));

    const result = await sendRoleLoopEmail({
      to: "student@example.edu",
      subject: "Your OTP",
      text: "123456",
      isTransactional: true,
    });

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(String(fetchMock.mock.calls[0]?.[0])).toContain("api.resend.com");
    expect(String(fetchMock.mock.calls[1]?.[0])).toContain("api.brevo.com");
    expect(result).toEqual({ sent: true, provider: "brevo" });
  });

  it("2. enforces TTL expiry, eviction, and prefix invalidation in response cache", () => {
    setCachedValue("recruiter:VIT-1", { candidates: 5 }, 1000, { nowMs: 100, maxEntries: 2 });
    expect(getCachedValue<{ candidates: number }>("recruiter:VIT-1", 500)).toEqual({
      candidates: 5,
    });
    expect(getCachedValue("recruiter:VIT-1", 1200)).toBeUndefined();

    setCachedValue("recruiter:A", 1, 5000, { nowMs: 100, maxEntries: 2 });
    setCachedValue("recruiter:B", 2, 5000, { nowMs: 100, maxEntries: 2 });
    setCachedValue("leaderboard:u1", 3, 5000, { nowMs: 100, maxEntries: 2 });
    expect(getCachedValue("recruiter:A", 200)).toBeUndefined();
    expect(getCachedValue("leaderboard:u1", 200)).toBe(3);

    setCachedValue("recruiter:C", 4, 5000, { nowMs: 200, maxEntries: 5 });
    invalidateCachePrefix("recruiter:");
    expect(getCachedValue("recruiter:B", 200)).toBeUndefined();
    expect(getCachedValue("recruiter:C", 200)).toBeUndefined();
    expect(getCachedValue("leaderboard:u1", 200)).toBe(3);
  });

  it("3. retries only transient PG connection errors and fails fast on non-transient errors", async () => {
    expect(isTransientPgError({ code: "ECONNRESET" })).toBe(true);
    expect(isTransientPgError({ code: "57P01" })).toBe(true);
    expect(isTransientPgError(new Error("Connection terminated unexpectedly"))).toBe(true);
    expect(isTransientPgError({ code: "23505" })).toBe(false);
    expect(isTransientPgError(new Error("invalid input syntax"))).toBe(false);

    let transientAttempts = 0;
    const okValue = await withPgRetry(
      async () => {
        transientAttempts += 1;
        if (transientAttempts === 1) {
          const err = new Error("reset") as Error & { code?: string };
          err.code = "ECONNRESET";
          throw err;
        }
        return "recovered";
      },
      { maxAttempts: 2, baseDelayMs: 0 }
    );
    expect(okValue).toBe("recovered");
    expect(transientAttempts).toBe(2);

    let conflictAttempts = 0;
    await expect(
      withPgRetry(
        async () => {
          conflictAttempts += 1;
          const err = new Error("duplicate key") as Error & { code?: string };
          err.code = "23505";
          throw err;
        },
        { maxAttempts: 3, baseDelayMs: 0 }
      )
    ).rejects.toThrow("duplicate key");
    expect(conflictAttempts).toBe(1);
  });

  it("4. redacts diagnostics publicly and exposes readiness warnings to superadmin in /api/health", async () => {
    delete process.env.DATABASE_URL;
    delete process.env.RESEND_API_KEY;
    delete process.env.BREVO_API_KEY;
    delete process.env.SMTP_HOST;

    const pubRes = await getHealth(new Request("http://localhost/api/health"));
    const pubJson = (await pubRes.json()) as Record<string, unknown>;
    expect(pubRes.status).toBe(200);
    expect(pubJson.ok).toBe(true);
    expect(pubJson.storage).toBeUndefined();
    expect(pubJson.emailProviders).toBeUndefined();
    expect(pubJson.warnings).toBeUndefined();

    const { signSessionToken } = await import("../../src/domain/security");
    const adminCookie = `roleloop_session=${signSessionToken({ id: "superadmin", type: "superadmin" })}`;
    const res = await getHealth(
      new Request("http://localhost/api/health", { headers: { cookie: adminCookie } })
    );
    const json = (await res.json()) as {
      ok: boolean;
      storage: string;
      emailProviders: { resend: boolean; brevo: boolean; smtp: boolean };
      warnings: string[];
    };
    expect(res.status).toBe(200);
    expect(json.ok).toBe(true);
    expect(json.storage).toBe("local-encrypted-json");
    expect(json.emailProviders).toEqual({ resend: false, brevo: false, smtp: false });
    expect(Array.isArray(json.warnings)).toBe(true);
    expect(json.warnings.some((w) => w.includes("No email provider"))).toBe(true);
  });

  it("5. keeps /api and opaque responses out of service worker WASM caching", () => {
    const swPath = path.join(process.cwd(), "public", "sw.js");
    const sw = fs.readFileSync(swPath, "utf8");
    expect(sw).toContain('const WASM_CACHE_NAME = "roleloop-wasm-v1"');
    expect(sw).toContain("cdn.jsdelivr.net/pyodide/v0.27.2/full/");
    expect(sw).toContain("cdn.jsdelivr.net/npm/sql.js@1.10.3/dist/");
    expect(sw).toContain('url.pathname.startsWith("/api/")');
    expect(sw).toContain('url.pathname.startsWith("/_next/data/")');
    expect(sw).not.toContain('res.type === "opaque"');
  });

  it("6. pre-verifies campus CSV students with zero OTP and deduplicates batch emails", () => {
    const inst = createCommercialInstitution({
      name: "Zero OTP Test Institute",
      code: `ZOTP-${Date.now().toString(36).slice(-5).toUpperCase()}`,
      adminEmail: `admin-${Date.now()}@zotp.edu`,
      adminPassword: "StrongPassword123",
      city: "Hyderabad",
      seatLimit: 50,
    });
    const uniqueEmail = `zotp.student.${Date.now()}@zotp.edu`;
    const result = bulkRegisterStudentsFromCsv(
      inst.id,
      [
        "name,email",
        `Aarav Rao,${uniqueEmail}`,
        `Aarav Duplicate,${uniqueEmail}`,
        "Bad Row Only",
      ].join("\n")
    );

    expect(result.createdCount).toBe(1);
    expect(result.zeroOtpVerifiedCount).toBe(1);
    expect(result.skippedCount).toBe(1);
    expect(result.errors.length).toBe(1);

    const created = listUsers().find((u) => u.email === uniqueEmail);
    expect(created).toBeDefined();
    expect(created?.emailVerified).toBe(true);
    expect(created?.emailVerifiedAt).toBeTruthy();
  });
});
