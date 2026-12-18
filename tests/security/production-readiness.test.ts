import { describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import {
  buildSafeErrorBody,
  getOrCreateRequestId,
  redactLogValue,
} from "../../src/lib/logger";
import {
  VERSIONED_SCHEMA_MIGRATIONS,
  claimPaymentAndActivateUserAtomically,
} from "../../src/repositories/pg-adapter";
import { middleware } from "../../src/middleware";
import type { User } from "../../src/domain/types";

describe("Production readiness checks (logging, request ID, migrations, Retry-After)", () => {
  it("redacts credentials, OTPs, cookies, Razorpay keys, and session tokens from structured logs", () => {
    const redacted = redactLogValue({
      userId: "u-123",
      password: "SuperSecretPassword!9",
      otp: "482910",
      cookie: "roleloop_session=v1.abc.def",
      razorpaySignature: "deadbeef1234",
      apiKey: "gsk_1234567890abcdef",
      note: "Auth Bearer my.secret.jwt and rzp_live_9876543210abcdef and v1.iv123.ct456",
      nested: {
        authorization: "Bearer abc",
        safeField: "ok",
      },
    }) as Record<string, unknown>;

    expect(redacted.userId).toBe("u-123");
    expect(redacted.password).toBe("[REDACTED]");
    expect(redacted.otp).toBe("[REDACTED]");
    expect(redacted.cookie).toBe("[REDACTED]");
    expect(redacted.razorpaySignature).toBe("[REDACTED]");
    expect(redacted.apiKey).toBe("[REDACTED]");
    expect(String(redacted.note)).not.toContain("my.secret.jwt");
    expect(String(redacted.note)).not.toContain("rzp_live_9876543210abcdef");
    expect(String(redacted.note)).not.toContain("v1.iv123.ct456");
    expect((redacted.nested as Record<string, unknown>).authorization).toBe("[REDACTED]");
    expect((redacted.nested as Record<string, unknown>).safeField).toBe("ok");
  });

  it("preserves safe x-request-id headers and rejects malformed values", () => {
    const valid = getOrCreateRequestId(
      new Request("https://www.roleloop.in/api/health", {
        headers: { "x-request-id": "req_abc-12345" },
      })
    );
    expect(valid).toBe("req_abc-12345");

    const sanitized = getOrCreateRequestId(
      new Request("https://www.roleloop.in/api/health", {
        headers: { "x-request-id": "bad header <script>alert(1)</script>" },
      })
    );
    expect(sanitized).toMatch(/^[a-zA-Z0-9._-]{6,64}$/);
    expect(sanitized).not.toContain("<script>");

    const errBody = buildSafeErrorBody("Temporary error. Please retry.", valid);
    expect(errBody).toEqual({
      error: "Temporary error. Please retry.",
      requestId: "req_abc-12345",
    });
  });

  it("keeps versioned schema migrations unique and strictly additive (no destructive DDL)", () => {
    const seen = new Set<string>();
    for (const mig of VERSIONED_SCHEMA_MIGRATIONS) {
      expect(seen.has(mig.version)).toBe(false);
      seen.add(mig.version);
      expect(mig.description.trim().length).toBeGreaterThan(5);
      expect(mig.sql).not.toMatch(/\b(DROP\s+TABLE|DROP\s+COLUMN|TRUNCATE\s+TABLE|ALTER\s+TABLE\s+\S+\s+RENAME)\b/i);
    }
    expect(VERSIONED_SCHEMA_MIGRATIONS.length).toBeGreaterThanOrEqual(1);
  });

  it("returns null gracefully from atomic payment claim when DATABASE_URL is unset", async () => {
    const prev = process.env.DATABASE_URL;
    delete process.env.DATABASE_URL;
    try {
      const dummyUser = {
        id: "u-atomic-test",
        email: "atomic@example.com",
        name: "Atomic Test",
        userType: "student",
        githubUsername: "atomic_test",
        college: "Test",
        graduationYear: 2027,
      } as User;
      const result = await claimPaymentAndActivateUserAtomically({
        paymentId: "pay_atomic_1",
        orderId: "order_atomic_1",
        userId: dummyUser.id,
        amountPaise: 19900,
        updatedUser: dummyUser,
      });
      expect(result).toBeNull();
    } finally {
      if (prev !== undefined) process.env.DATABASE_URL = prev;
    }
  });

  it("attaches X-Request-Id header via middleware on API requests", async () => {
    const req = new NextRequest("https://www.roleloop.in/api/health", {
      method: "GET",
      headers: { "x-forwarded-for": "198.51.100.77" },
    });
    const res = await middleware(req);
    const reqId = res.headers.get("x-request-id");
    expect(reqId).toBeTruthy();
    expect(reqId).toMatch(/^[a-zA-Z0-9._-]{6,64}$/);
  });
});
