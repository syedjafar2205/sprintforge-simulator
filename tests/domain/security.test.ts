import { describe, expect, it } from "vitest";
import {
  checkRateLimit,
  clearFailedLogins,
  createPasswordResetOtp,
  hashPassword,
  isAccountLocked,
  isSafeHttpsUrl,
  isStrongPassword,
  recordFailedLogin,
  sanitizeText,
  signSessionToken,
  timingSafeSecretEquals,
  verifyAndConsumePasswordResetOtp,
  verifyPassword,
  verifySessionToken,
} from "../../src/domain/security";
import { verifyEdgeSessionToken } from "../../src/domain/edge-security";

describe("Application security hardening", () => {
  it("strips script/HTML tags and javascript: schemes from text input", () => {
    const clean = sanitizeText('<script>alert(1)</script> Hello javascript:evil()');
    expect(clean).not.toContain("<script>");
    expect(clean.toLowerCase()).not.toContain("javascript:");
    expect(clean).toContain("Hello");
  });

  it("blocks dangerous URL schemes and allows valid https URLs", () => {
    expect(isSafeHttpsUrl("https://github.com/org/repo/pull/1")).toBe(true);
    expect(isSafeHttpsUrl("javascript:alert(1)")).toBe(false);
    expect(isSafeHttpsUrl("data:text/html,<script>1</script>")).toBe(false);
  });

  it("enforces per-key rate limits", () => {
    const key = `test-ip-${Date.now()}`;
    expect(checkRateLimit(key, 2, 60_000)).toBe(true);
    expect(checkRateLimit(key, 2, 60_000)).toBe(true);
    expect(checkRateLimit(key, 2, 60_000)).toBe(false);
  });

  it("hashes passwords with scrypt and signs/verifies session tokens", () => {
    const hash = hashPassword("MySecret123!");
    expect(verifyPassword("MySecret123!", hash)).toBe(true);
    expect(verifyPassword("WrongPass", hash)).toBe(false);

    const token = signSessionToken({ id: "u-1", type: "student" });
    expect(verifySessionToken(token)).toEqual({ id: "u-1", type: "student" });
    expect(verifySessionToken(`${token}tampered`)).toBeNull();
  });

  it("locks account after 5 failed login attempts and clears on reset", () => {
    const email = "locktest@vit.ac.in";
    clearFailedLogins(email);
    for (let i = 0; i < 4; i++) {
      recordFailedLogin(email);
      expect(isAccountLocked(email)).toBe(false);
    }
    recordFailedLogin(email);
    expect(isAccountLocked(email)).toBe(true);
    clearFailedLogins(email);
    expect(isAccountLocked(email)).toBe(false);
  });

  it("rejects expired session tokens and verifies tokens via Edge Web Crypto", async () => {
    const expired = signSessionToken({ id: "u-9", type: "student" }, -1000);
    expect(verifySessionToken(expired)).toBeNull();
    expect(
      await verifyEdgeSessionToken(
        expired,
        process.env.SESSION_SECRET ?? "sprintforge-local-session-secret"
      )
    ).toBeNull();

    const valid = signSessionToken({ id: "u-9", type: "student" }, 60_000);
    expect(
      await verifyEdgeSessionToken(
        valid,
        process.env.SESSION_SECRET ?? "sprintforge-local-session-secret"
      )
    ).toEqual({ id: "u-9", type: "student" });
  });

  it("enforces strong passwords and constant-time secret comparison", () => {
    expect(isStrongPassword("short1")).toBe(false);
    expect(isStrongPassword("alllettersonly")).toBe(false);
    expect(isStrongPassword("StrongPass99")).toBe(true);

    expect(timingSafeSecretEquals("my-admin-key", "my-admin-key")).toBe(true);
    expect(timingSafeSecretEquals("my-admin-key", "wrong-key")).toBe(false);
  });

  it("generates single-use 6-digit password reset OTPs and rejects reuse or wrong codes", () => {
    const code = createPasswordResetOtp("student@vit.ac.in");
    expect(code).toMatch(/^\d{6}$/);
    expect(verifyAndConsumePasswordResetOtp("student@vit.ac.in", "000000")).toBe(false);
    expect(verifyAndConsumePasswordResetOtp("student@vit.ac.in", code)).toBe(true);
    // Single-use: second attempt with same code must fail
    expect(verifyAndConsumePasswordResetOtp("student@vit.ac.in", code)).toBe(false);
  });
});
