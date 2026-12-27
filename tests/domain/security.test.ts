import { describe, expect, it } from "vitest";
import {
  buildUiPreviewSrcdoc,
  prepareJavaForSandbox,
} from "../../src/domain/browser-runner";
import {
  checkRateLimit,
  clearFailedLogins,
  createPasswordResetOtp,
  createScopedOtp,
  decryptAtRest,
  DEFAULT_SESSION_TTL_MS,
  encryptAtRest,
  hashPassword,
  isAccountLocked,
  isEncryptedEnvelope,
  isHttpsRequest,
  isSafeHttpsUrl,
  isStrongPassword,
  isValidEmailAddress,
  parseBoundedJson,
  recordFailedLogin,
  sanitizeSubmissionPayload,
  sanitizeText,
  signSessionToken,
  timingSafeSecretEquals,
  verifyAndConsumePasswordResetOtp,
  verifyAndConsumeScopedOtp,
  verifyPassword,
  verifySessionToken,
} from "../../src/domain/security";
import {
  CAMPUS_NAT_AUTH_IP_LIMIT,
  isValidSameOriginRequest,
  PER_ACCOUNT_AUTH_LIMIT,
  verifyEdgeSessionToken,
} from "../../src/domain/edge-security";
import {
  canSessionAccessGroupTarget,
  getPortfolioByUsername,
  loginInstitute,
  loginStudent,
  registerStudent,
  resetStoreForTests,
} from "../../src/repositories/store";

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
        process.env.SESSION_SECRET ?? "roleloop-local-session-secret"
      )
    ).toBeNull();

    const valid = signSessionToken({ id: "u-9", type: "student" }, 60_000);
    expect(
      await verifyEdgeSessionToken(
        valid,
        process.env.SESSION_SECRET ?? "roleloop-local-session-secret"
      )
    ).toEqual({ id: "u-9", type: "student" });
  });

  it("enforces strong passwords and constant-time secret comparison", () => {
    expect(isStrongPassword("short1")).toBe(false);
    expect(isStrongPassword("alllettersonly")).toBe(false);
    expect(isStrongPassword("StrongPass99")).toBe(false);
    expect(isStrongPassword("lower@case1")).toBe(false);
    expect(isStrongPassword("Strong@Pass99")).toBe(true);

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

  it("encrypts session tokens with AES-256-GCM (v1) so cookie payloads are unreadable and tamper-proof", async () => {
    const token = signSessionToken({ id: "u-secret-42", type: "institute" }, 60_000);
    expect(token.startsWith("v1.")).toBe(true);
    expect(token.split(".")).toHaveLength(3);
    // Plaintext ID/role must not be readable in raw cookie bytes
    const decodedMiddle = Buffer.from(token.split(".")[1], "base64url").toString("utf8");
    expect(decodedMiddle).not.toContain("u-secret-42");

    expect(verifySessionToken(token)).toEqual({
      id: "u-secret-42",
      type: "institute",
    });

    const secret =
      process.env.SESSION_SECRET ?? "roleloop-local-session-secret";
    expect(await verifyEdgeSessionToken(token, secret)).toEqual({
      id: "u-secret-42",
      type: "institute",
    });

    // Tampered ciphertext must fail authentication in both Node & Edge
    const tampered = `${token.slice(0, -4)}XXXX`;
    expect(verifySessionToken(tampered)).toBeNull();
    expect(await verifyEdgeSessionToken(tampered, secret)).toBeNull();
  });

  it("encrypts PII at rest with AES-256-GCM and rejects tampered ciphertext", () => {
    const secretRecord = {
      email: "student@vit.ac.in",
      phone: "+91-9876543210",
      score: 98,
    };
    const envelope = encryptAtRest(secretRecord);
    expect(isEncryptedEnvelope(envelope)).toBe(true);
    expect(JSON.stringify(envelope)).not.toContain("student@vit.ac.in");
    expect(decryptAtRest<typeof secretRecord>(envelope)).toEqual(secretRecord);

    // Tampered auth tag / ciphertext must throw
    expect(() =>
      decryptAtRest({ ...envelope, ct: `${envelope.ct.slice(0, -4)}AAAA` })
    ).toThrow();

    // Legacy plaintext record compatibility
    expect(decryptAtRest<{ legacy: boolean }>({ legacy: true })).toEqual({
      legacy: true,
    });
  });

  it("blocks cross-site state-changing requests (CSRF) while allowing same-origin", () => {
    const sameOriginPost = new Request("https://roleloop.in/api/daily", {
      method: "POST",
      headers: {
        origin: "https://roleloop.in",
        "sec-fetch-site": "same-origin",
      },
    });
    expect(isValidSameOriginRequest(sameOriginPost)).toBe(true);

    const crossOriginPost = new Request("https://roleloop.in/api/daily", {
      method: "POST",
      headers: {
        origin: "https://evil-attacker.com",
        "sec-fetch-site": "cross-site",
      },
    });
    expect(isValidSameOriginRequest(crossOriginPost)).toBe(false);

    const crossRefererPost = new Request("https://roleloop.in/api/daily", {
      method: "POST",
      headers: {
        referer: "https://evil-attacker.com/phish",
      },
    });
    expect(isValidSameOriginRequest(crossRefererPost)).toBe(false);
  });

  it("enforces cross-tenant group and subtask isolation against IDOR", () => {
    const reg = registerStudent({
      name: "IDOR Check Student",
      email: "idor.check@vit.ac.in",
      institutionCode: "VIT-2026",
      password: "Password99",
      githubUsername: "idor_check",
    });
    const sid = reg.user.id;

    // Member can access their own squad and open squads
    expect(
      canSessionAccessGroupTarget(
        { id: sid, type: "student" },
        { groupId: "group-alpha" }
      )
    ).toBe(true);
    expect(
      canSessionAccessGroupTarget(
        { id: sid, type: "student" },
        { groupId: "group-open-1" }
      )
    ).toBe(true);

    // Rival institution admin cannot access private VIT squad (IDOR blocked)
    expect(
      canSessionAccessGroupTarget(
        { id: "inst-srm", type: "institute" },
        { groupId: "group-alpha" }
      )
    ).toBe(false);

    // Non-existent squad or subtask fails closed
    expect(
      canSessionAccessGroupTarget(
        { id: sid, type: "student" },
        { groupId: "non-existent-inst-squad" }
      )
    ).toBe(false);
    expect(
      canSessionAccessGroupTarget(
        { id: sid, type: "student" },
        { subtaskId: "non-existent-subtask" }
      )
    ).toBe(false);

    expect(
      canSessionAccessGroupTarget(
        { id: "superadmin", type: "superadmin" },
        { groupId: "group-alpha" }
      )
    ).toBe(true);
  });

  it("enforces 5-minute default idle session TTL and strips PII from public portfolios", () => {
    expect(DEFAULT_SESSION_TTL_MS).toBe(5 * 60 * 1000);
    const portfolio = getPortfolioByUsername("priya_strict");
    expect(portfolio).not.toBeNull();
    expect(portfolio?.user.email).toBe("");
    expect(portfolio?.user.passwordHash).toBeUndefined();
  });

  it("supports 1,000+ simultaneous logins from a shared campus NAT IP while throttling per-account abuse", () => {
    const campusIpKey = `campus-auth-${Date.now()}`;
    for (let i = 0; i < 1050; i++) {
      expect(checkRateLimit(campusIpKey, CAMPUS_NAT_AUTH_IP_LIMIT, 60_000)).toBe(true);
    }

    const victimKey = `target-victim-${Date.now()}`;
    for (let i = 0; i < PER_ACCOUNT_AUTH_LIMIT; i++) {
      expect(checkRateLimit(victimKey, PER_ACCOUNT_AUTH_LIMIT, 60_000)).toBe(true);
    }
    expect(checkRateLimit(victimKey, PER_ACCOUNT_AUTH_LIMIT, 60_000)).toBe(false);
    // Classmate on same campus Wi-Fi remains completely unblocked
    expect(checkRateLimit(`target-classmate-${Date.now()}`, PER_ACCOUNT_AUTH_LIMIT, 60_000)).toBe(
      true
    );
  });

  it("prevents claiming passwordless imported student or institute accounts via arbitrary passwords and detects HTTPS accurately", () => {
    resetStoreForTests();
    const oauthStudent = registerStudent({
      name: "No Password Student",
      email: "nopass@vit.ac.in",
      institutionCode: "VIT-2026",
      githubUsername: "nopass_student",
    });
    expect(oauthStudent.user.passwordHash).toBeUndefined();
    expect(() => loginStudent("nopass@vit.ac.in", "attackerPass99")).toThrow(
      /invalid email or password/i
    );
    expect(() =>
      loginInstitute({
        code: "VIT-2026",
        adminEmail: "placement@vit.ac.in",
        password: "attackerPass99",
      })
    ).toThrow(/invalid institution credentials/i);

    expect(
      isHttpsRequest(
        new Request("http://localhost:3000/api/auth", {
          headers: { "x-forwarded-proto": "https" },
        })
      )
    ).toBe(true);
    expect(isHttpsRequest(new Request("https://www.roleloop.in/api/auth"))).toBe(true);
    expect(isHttpsRequest(new Request("http://127.0.0.1:3000/api/auth"))).toBe(false);
  });

  it("blocks credentialed/SSRF URLs, oversized payloads, Worker escapes & external iframe requests", async () => {
    expect(isSafeHttpsUrl("https://user:pass@evil.test/steal")).toBe(false);
    expect(isSafeHttpsUrl("http://169.254.169.254/latest/meta-data")).toBe(false);
    expect(isSafeHttpsUrl("http://db.internal/admin")).toBe(false);

    const nullOriginPost = new Request("https://roleloop.in/api/daily", {
      method: "POST",
      headers: { origin: "null" },
    });
    expect(isValidSameOriginRequest(nullOriginPost)).toBe(false);

    const hugeReq = new Request("https://roleloop.in/api/auth", {
      method: "POST",
      body: JSON.stringify({ data: "x".repeat(40_000) }),
    });
    const bounded = await parseBoundedJson(hugeReq, 32_768);
    expect(bounded.ok).toBe(false);
    if (!bounded.ok) expect(bounded.status).toBe(413);

    const workerEscape = prepareJavaForSandbox('fetch("/api/daily"); globalThis.postMessage("x");');
    expect(workerEscape.ok).toBe(false);

    const srcdoc = buildUiPreviewSrcdoc("<html><head></head><body><img src='https://evil.test/x'></body></html>");
    expect(srcdoc).toContain("Content-Security-Policy");
    expect(srcdoc).toContain("default-src 'none'");
  });

  it("isolates OTP purposes, invalidates after 5 wrong guesses, and strips prototype/forged submission keys", () => {
    const regOtp = createScopedOtp("otp-iso@vit.ac.in", "register_verify");
    const rstOtp = createScopedOtp("otp-iso@vit.ac.in", "password_reset");
    expect(regOtp).toMatch(/^\d{6}$/);
    expect(rstOtp).toMatch(/^\d{6}$/);

    // Cannot replay registration OTP as password_reset or vice versa
    expect(verifyAndConsumeScopedOtp("otp-iso@vit.ac.in", regOtp, "password_reset")).toBe(false);
    expect(verifyAndConsumeScopedOtp("otp-iso@vit.ac.in", rstOtp, "register_verify")).toBe(false);

    // 5 failed attempts destroy the live OTP even if the 6th try uses the real code
    const bruteCode = createScopedOtp("brute@vit.ac.in", "register_verify");
    for (let i = 0; i < 5; i++) {
      expect(verifyAndConsumeScopedOtp("brute@vit.ac.in", "000001", "register_verify")).toBe(false);
    }
    expect(verifyAndConsumeScopedOtp("brute@vit.ac.in", bruteCode, "register_verify")).toBe(false);

    // Email validation & payload sanitization
    expect(isValidEmailAddress("priya@vit.ac.in")).toBe(true);
    expect(isValidEmailAddress("bad\r\nBcc:evil@x.com")).toBe(false);
    expect(isValidEmailAddress("not-an-email")).toBe(false);

    const dirty = JSON.parse(
      '{"notes":"<script>x</script>safe","prVerification":{"status":"verified"},"__proto__":{"pwn":true},"sql":"SELECT * FROM products WHERE stock > 0"}'
    ) as Record<string, unknown>;
    const sanitized = sanitizeSubmissionPayload(dirty);
    expect(sanitized.notes).toBe("scriptx/scriptsafe");
    expect(sanitized.sql).toBe("SELECT * FROM products WHERE stock > 0");
    expect("prVerification" in sanitized).toBe(false);
    expect(({} as Record<string, unknown>).pwn).toBeUndefined();
  });
});
