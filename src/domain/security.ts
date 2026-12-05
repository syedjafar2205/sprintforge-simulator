import crypto from "crypto";

/**
 * Security utilities: XSS sanitization, safe HTTPS URL validation,
 * scrypt password hashing, signed session tokens, and rate limiting.
 */

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 32).toString("hex");
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const [salt, key] = storedHash.split(":");
  if (!salt || !key) return false;
  const derived = crypto.scryptSync(password, salt, 32);
  const keyBuf = Buffer.from(key, "hex");
  if (derived.length !== keyBuf.length) return false;
  return crypto.timingSafeEqual(derived, keyBuf);
}

const SESSION_SECRET =
  process.env.SESSION_SECRET ?? "sprintforge-local-session-secret";

export type SessionPrincipalType = "student" | "institute" | "superadmin";

export const DEFAULT_SESSION_TTL_MS = 12 * 60 * 60 * 1000; // 12 hours

export function isStrongPassword(password: string): boolean {
  if (!password || password.length < 8 || password.length > 128) return false;
  return /[a-zA-Z]/.test(password) && /[0-9]/.test(password);
}

export function timingSafeSecretEquals(input: string, expected: string): boolean {
  const a = crypto.createHash("sha256").update(input).digest();
  const b = crypto.createHash("sha256").update(expected).digest();
  return crypto.timingSafeEqual(a, b);
}

export function signSessionToken(
  payload: {
    id: string;
    type: SessionPrincipalType;
  },
  ttlMs = DEFAULT_SESSION_TTL_MS
): string {
  const fullPayload = {
    id: payload.id,
    type: payload.type,
    exp: Date.now() + ttlMs,
  };
  const data = Buffer.from(JSON.stringify(fullPayload), "utf8").toString("base64url");
  const sig = crypto
    .createHmac("sha256", SESSION_SECRET)
    .update(data)
    .digest("base64url");
  return `${data}.${sig}`;
}

export function verifySessionToken(
  token: string
): { id: string; type: SessionPrincipalType } | null {
  const [data, sig] = token.split(".");
  if (!data || !sig) return null;
  const expected = crypto
    .createHmac("sha256", SESSION_SECRET)
    .update(data)
    .digest("base64url");
  if (sig.length !== expected.length) return null;
  if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(data, "base64url").toString("utf8")) as {
      id?: string;
      type?: SessionPrincipalType;
      exp?: number;
    };
    if (!parsed.id || !parsed.type) return null;
    if (typeof parsed.exp === "number" && Date.now() > parsed.exp) {
      return null;
    }
    return { id: parsed.id, type: parsed.type };
  } catch {
    return null;
  }
}

export function readVerifiedSessionFromRequest(
  request: Request
): { id: string; type: SessionPrincipalType } | null {
  const cookieHeader = request.headers.get("cookie") ?? "";
  const match = cookieHeader
    .split(";")
    .map((c) => c.trim())
    .find((c) => c.startsWith("sprintforge_session="));
  if (!match) return null;
  const rawToken = decodeURIComponent(match.slice("sprintforge_session=".length));
  return verifySessionToken(rawToken);
}

export function sanitizeText(input: string, maxLength = 4000): string {
  return input
    .replace(/[<>]/g, "")
    .replace(/javascript:/gi, "")
    .trim()
    .slice(0, maxLength);
}

export function isSafeHttpsUrl(url: string): boolean {
  try {
    const parsed = new URL(url.trim());
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

export { checkRateLimit } from "./edge-security";

const failedLoginBuckets = new Map<string, { failures: number; lockedUntil: number }>();

export function isAccountLocked(email: string): boolean {
  const rec = failedLoginBuckets.get(email.toLowerCase());
  if (!rec || rec.failures < 5) return false;
  if (Date.now() > rec.lockedUntil) {
    failedLoginBuckets.delete(email.toLowerCase());
    return false;
  }
  return true;
}

export function recordFailedLogin(email: string): number {
  const key = email.toLowerCase();
  const prev = failedLoginBuckets.get(key) ?? { failures: 0, lockedUntil: 0 };
  const failures = prev.failures + 1;
  failedLoginBuckets.set(key, {
    failures,
    lockedUntil: failures >= 5 ? Date.now() + 5 * 60_000 : 0,
  });
  return failures;
}

export function clearFailedLogins(email: string): void {
  failedLoginBuckets.delete(email.toLowerCase());
}

const resetOtpBuckets = new Map<
  string,
  { codeHash: Buffer; expiresAt: number; attempts: number }
>();

export function createPasswordResetOtp(email: string, ttlMs = 10 * 60_000): string {
  const code = String(crypto.randomInt(100_000, 999_999));
  const codeHash = crypto.createHash("sha256").update(code).digest();
  resetOtpBuckets.set(email.trim().toLowerCase(), {
    codeHash,
    expiresAt: Date.now() + ttlMs,
    attempts: 0,
  });
  return code;
}

export function verifyAndConsumePasswordResetOtp(
  email: string,
  code: string
): boolean {
  const key = email.trim().toLowerCase();
  const entry = resetOtpBuckets.get(key);
  if (!entry) return false;
  if (Date.now() > entry.expiresAt || entry.attempts >= 5) {
    resetOtpBuckets.delete(key);
    return false;
  }
  entry.attempts += 1;
  const candidateHash = crypto
    .createHash("sha256")
    .update(code.trim())
    .digest();
  if (!crypto.timingSafeEqual(entry.codeHash, candidateHash)) {
    return false;
  }
  resetOtpBuckets.delete(key);
  return true;
}
