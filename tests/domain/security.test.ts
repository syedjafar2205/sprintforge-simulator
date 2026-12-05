import { describe, expect, it } from "vitest";
import {
  checkRateLimit,
  isSafeHttpsUrl,
  sanitizeText,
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
});
