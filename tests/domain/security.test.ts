import { describe, expect, it } from "vitest";
import {
  checkRateLimit,
  clearFailedLogins,
  hashPassword,
  isAccountLocked,
  isSafeHttpsUrl,
  recordFailedLogin,
  sanitizeText,
  signSessionToken,
  verifyPassword,
  verifySessionToken,
} from "../../src/domain/security";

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
});
