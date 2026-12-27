import { beforeEach, describe, expect, it } from "vitest";
import {
  appendAuditEvent,
  listRecentAuditEvents,
  resetAuditLogForTests,
  verifyAuditChain,
} from "../../src/lib/audit-log";
import {
  clearResponseCacheForTests,
  getOrLoadCachedValue,
} from "../../src/lib/response-cache";
import {
  loginInstitute,
  loginStudent,
  resetStoreForTests,
} from "../../src/repositories/store";

describe("Production hardening: generic login errors, tamper-evident audit chain & cache stampede guard", () => {
  beforeEach(() => {
    resetStoreForTests();
    resetAuditLogForTests();
    clearResponseCacheForTests();
  });

  it("returns identical generic error messages for missing user vs bad password", () => {
    let missingErr = "";
    try {
      loginStudent("nobody_exists_123@example.com", "WrongPass#123");
    } catch (e) {
      missingErr = e instanceof Error ? e.message : "";
    }
    expect(missingErr).toBe("Invalid email or password.");

    let instErr = "";
    try {
      loginInstitute({
        code: "NO-SUCH-CODE",
        adminEmail: "nobody@college.edu",
        password: "WrongPass#123",
      });
    } catch (e) {
      instErr = e instanceof Error ? e.message : "";
    }
    expect(instErr).toBe("Invalid institution credentials.");
  });

  it("maintains a tamper-evident SHA-256 hash chain and redacts secret metadata", async () => {
    const e1 = await appendAuditEvent({
      actorId: "superadmin",
      actorType: "superadmin",
      action: "login_superadmin",
      target: "admin_console",
      meta: { token: "sk-should-be-redacted-123456" },
    });
    const e2 = await appendAuditEvent({
      actorId: "superadmin",
      actorType: "superadmin",
      action: "grant_pro_access",
      target: "student@vit.ac.in",
      meta: { durationDays: 30 },
    });

    expect(e1.meta.token).toBe("[REDACTED]");
    expect(e2.prevHash).toBe(e1.entryHash);
    expect(verifyAuditChain([e1, e2])).toEqual({ ok: true, brokenAtIndex: null });

    // Tampering with any field breaks verification
    const tampered = { ...e1, action: "tampered_action" };
    expect(verifyAuditChain([tampered, e2])).toEqual({ ok: false, brokenAtIndex: 0 });

    const listed = await listRecentAuditEvents(10);
    expect(listed).toHaveLength(2);
    expect(listed[0]?.id).toBe(e2.id);
  });

  it("coalesces concurrent cache misses (single-flight stampede protection)", async () => {
    let loaderCalls = 0;
    const loader = async () => {
      loaderCalls += 1;
      await new Promise((r) => setTimeout(r, 25));
      return { total: 42 };
    };

    const results = await Promise.all(
      Array.from({ length: 10 }, () =>
        getOrLoadCachedValue("stampede:test", 10_000, loader)
      )
    );
    expect(loaderCalls).toBe(1);
    expect(results.every((r) => r.total === 42)).toBe(true);
  });
});
