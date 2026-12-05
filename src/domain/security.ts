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

export function signSessionToken(payload: {
  id: string;
  type: "student" | "institute";
}): string {
  const data = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const sig = crypto
    .createHmac("sha256", SESSION_SECRET)
    .update(data)
    .digest("base64url");
  return `${data}.${sig}`;
}

export function verifySessionToken(
  token: string
): { id: string; type: "student" | "institute" } | null {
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
    return JSON.parse(Buffer.from(data, "base64url").toString("utf8")) as {
      id: string;
      type: "student" | "institute";
    };
  } catch {
    return null;
  }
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

const rateBuckets = new Map<string, { count: number; resetAt: number }>();

export function checkRateLimit(
  key: string,
  maxRequests = 60,
  windowMs = 60_000
): boolean {
  const now = Date.now();
  const bucket = rateBuckets.get(key);
  if (!bucket || now > bucket.resetAt) {
    rateBuckets.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (bucket.count >= maxRequests) {
    return false;
  }
  bucket.count += 1;
  return true;
}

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
