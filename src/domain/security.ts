import crypto from "crypto";

/**
 * Security utilities: XSS sanitization, safe HTTPS URL validation,
 * scrypt password hashing, signed session tokens, and rate limiting.
 */

const SCRYPT_STORED_HASH_RE = /^[0-9a-f]{32}:[0-9a-f]{64}$/i;

export function hashPassword(password: string): string {
  if (typeof password !== "string" || password.length === 0) {
    throw new Error("Password must be a non-empty string.");
  }
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 32).toString("hex");
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  if (
    typeof password !== "string" ||
    password.length === 0 ||
    typeof storedHash !== "string" ||
    !SCRYPT_STORED_HASH_RE.test(storedHash)
  ) {
    return false;
  }
  const [salt, key] = storedHash.split(":");
  if (!salt || !key) return false;
  try {
    const derived = crypto.scryptSync(password, salt, 32);
    const keyBuf = Buffer.from(key, "hex");
    if (derived.length !== keyBuf.length) return false;
    return crypto.timingSafeEqual(derived, keyBuf);
  } catch {
    return false;
  }
}

function getSessionSecret(): string {
  const configured = process.env.SESSION_SECRET?.trim();
  if (configured) return configured;
  if (
    process.env.VERCEL_ENV === "production" ||
    process.env.VERCEL_ENV === "preview" ||
    (process.env.NODE_ENV === "production" &&
      process.env.ROLELOOP_E2E_LOCAL_MAILBOX !== "1")
  ) {
    throw new Error("SESSION_SECRET must be configured in production and preview.");
  }
  return "roleloop-local-session-secret";
}

export function getDataEncryptionSecret(): string {
  return process.env.DATA_ENCRYPTION_KEY?.trim() || getSessionSecret();
}

function deriveKey(purpose: string, secret: string): Buffer {
  return crypto.createHash("sha256").update(`${purpose}:${secret}`).digest();
}

export interface EncryptedEnvelope {
  __enc: "aes-256-gcm-v1";
  iv: string;
  ct: string;
}

export function isEncryptedEnvelope(val: unknown): val is EncryptedEnvelope {
  return (
    typeof val === "object" &&
    val !== null &&
    (val as EncryptedEnvelope).__enc === "aes-256-gcm-v1" &&
    typeof (val as EncryptedEnvelope).iv === "string" &&
    typeof (val as EncryptedEnvelope).ct === "string"
  );
}

/**
 * Encrypts sensitive JSON payloads at rest (PostgreSQL & local store) using AES-256-GCM.
 */
export function encryptAtRestWithSecret(payload: unknown, secret: string): EncryptedEnvelope {
  const key = deriveKey("roleloop-data-at-rest-aes256gcm", secret);
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  cipher.setAAD(Buffer.from("roleloop-data-v1", "utf8"));
  const json = JSON.stringify(payload);
  const encrypted = Buffer.concat([cipher.update(json, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  const combined = Buffer.concat([encrypted, tag]);
  return {
    __enc: "aes-256-gcm-v1",
    iv: iv.toString("base64url"),
    ct: combined.toString("base64url"),
  };
}

export function encryptAtRest(payload: unknown): EncryptedEnvelope {
  return encryptAtRestWithSecret(payload, getDataEncryptionSecret());
}

/**
 * Decrypts AES-256-GCM payloads stored at rest using an explicit secret.
 */
export function decryptAtRestWithSecret<T>(raw: unknown, secret: string): T {
  if (!isEncryptedEnvelope(raw)) {
    return raw as T;
  }
  const key = deriveKey("roleloop-data-at-rest-aes256gcm", secret);
  const iv = Buffer.from(raw.iv, "base64url");
  const combined = Buffer.from(raw.ct, "base64url");
  if (iv.length !== 12 || combined.length <= 16) {
    throw new Error("Corrupted encrypted record");
  }
  const encrypted = combined.subarray(0, combined.length - 16);
  const tag = combined.subarray(combined.length - 16);
  const decipher = crypto.createDecipheriv("aes-256-gcm", key, iv);
  decipher.setAAD(Buffer.from("roleloop-data-v1", "utf8"));
  decipher.setAuthTag(tag);
  const plain = Buffer.concat([decipher.update(encrypted), decipher.final()]).toString(
    "utf8"
  );
  return JSON.parse(plain) as T;
}

/**
 * Decrypts AES-256-GCM payloads stored at rest; also reads unencrypted legacy records cleanly
 * and supports seamless key rotation via NEW_DATA_ENCRYPTION_KEY.
 */
export function decryptAtRest<T>(raw: unknown): T {
  if (!isEncryptedEnvelope(raw)) {
    return raw as T;
  }
  const primary = getDataEncryptionSecret();
  try {
    return decryptAtRestWithSecret<T>(raw, primary);
  } catch (err) {
    const rotated = process.env.NEW_DATA_ENCRYPTION_KEY?.trim();
    if (rotated && rotated !== primary) {
      return decryptAtRestWithSecret<T>(raw, rotated);
    }
    throw err;
  }
}

export type SessionPrincipalType = "student" | "institute" | "superadmin";

export const DEFAULT_SESSION_TTL_MS = 5 * 60 * 1000; // 5-minute inactivity timeout

export const PASSWORD_POLICY_ERROR =
  "Password must be at least 8 characters and include 1 letter, 1 uppercase letter, and 1 special character.";

export function isStrongPassword(password: string): boolean {
  if (typeof password !== "string" || !password || password.length < 8 || password.length > 128) {
    return false;
  }
  return (
    /[a-zA-Z]/.test(password) &&
    /[A-Z]/.test(password) &&
    /[^a-zA-Z0-9\s]/.test(password)
  );
}

export function timingSafeSecretEquals(input: string, expected: string): boolean {
  if (typeof input !== "string" || typeof expected !== "string") return false;
  const a = crypto.createHash("sha256").update(input).digest();
  const b = crypto.createHash("sha256").update(expected).digest();
  return crypto.timingSafeEqual(a, b);
}

/**
 * Signs & ENCRYPTS the session token using AES-256-GCM (`v1.iv.ctTag`)
 * so cookie contents are unreadable and tamper-proof end-to-end.
 */
export type SessionPlanState = "pending" | "free" | "pro";

export interface VerifiedSessionPayload {
  id: string;
  type: SessionPrincipalType;
  planState?: SessionPlanState;
  trialEndsMs?: number;
  proExpiresMs?: number;
}

export function signSessionToken(
  payload: {
    id: string;
    type: SessionPrincipalType;
    planState?: SessionPlanState;
    trialEndsMs?: number;
    proExpiresMs?: number;
  },
  ttlMs = DEFAULT_SESSION_TTL_MS
): string {
  const fullPayload = {
    id: payload.id,
    type: payload.type,
    ...(payload.planState ? { planState: payload.planState } : {}),
    ...(typeof payload.trialEndsMs === "number" && Number.isFinite(payload.trialEndsMs)
      ? { trialEndsMs: payload.trialEndsMs }
      : {}),
    ...(typeof payload.proExpiresMs === "number" && Number.isFinite(payload.proExpiresMs)
      ? { proExpiresMs: payload.proExpiresMs }
      : {}),
    exp: Date.now() + ttlMs,
    jti: crypto.randomBytes(8).toString("hex"),
  };
  const key = deriveKey("roleloop-session-aes256gcm", getSessionSecret());
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  cipher.setAAD(Buffer.from("roleloop-session-v1", "utf8"));
  const encrypted = Buffer.concat([
    cipher.update(JSON.stringify(fullPayload), "utf8"),
    cipher.final(),
  ]);
  const tag = cipher.getAuthTag();
  const combined = Buffer.concat([encrypted, tag]);
  return `v1.${iv.toString("base64url")}.${combined.toString("base64url")}`;
}

/**
 * Decrypts & verifies AES-256-GCM session tokens (`v1.iv.ctTag`).
 */
export function verifySessionToken(
  token: string
): VerifiedSessionPayload | null {
  if (typeof token !== "string" || !token) return null;
  const parts = token.split(".");

  if (parts.length !== 3 || parts[0] !== "v1") {
    return null;
  }
  try {
    const key = deriveKey("roleloop-session-aes256gcm", getSessionSecret());
    const iv = Buffer.from(parts[1], "base64url");
    const combined = Buffer.from(parts[2], "base64url");
    if (iv.length !== 12 || combined.length <= 16) return null;
    const encrypted = combined.subarray(0, combined.length - 16);
    const tag = combined.subarray(combined.length - 16);
    const decipher = crypto.createDecipheriv("aes-256-gcm", key, iv);
    decipher.setAAD(Buffer.from("roleloop-session-v1", "utf8"));
    decipher.setAuthTag(tag);
    const plain = Buffer.concat([
      decipher.update(encrypted),
      decipher.final(),
    ]).toString("utf8");
    const parsed = JSON.parse(plain) as {
      id?: string;
      type?: SessionPrincipalType;
      planState?: SessionPlanState;
      trialEndsMs?: number;
      proExpiresMs?: number;
      exp?: number;
    };
    if (!parsed.id || !parsed.type) return null;
    if (typeof parsed.exp === "number" && Date.now() > parsed.exp) {
      return null;
    }
    return {
      id: parsed.id,
      type: parsed.type,
      planState: parsed.planState,
      trialEndsMs: parsed.trialEndsMs,
      proExpiresMs: parsed.proExpiresMs,
    };
  } catch {
    return null;
  }
}

export function readVerifiedSessionFromRequest(
  request: Request
): VerifiedSessionPayload | null {
  const cookieHeader = request.headers.get("cookie") ?? "";
  const match = cookieHeader
    .split(";")
    .map((c) => c.trim())
    .find((c) => c.startsWith("roleloop_session="));
  if (!match) return null;
  const rawToken = decodeURIComponent(match.slice("roleloop_session=".length));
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
    if (parsed.protocol !== "https:") {
      return false;
    }
    // Reject embedded credentials (user:pass@host) and cloud metadata / private IP SSRF targets
    if (parsed.username || parsed.password) {
      return false;
    }
    const host = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, "");
    if (
      host === "localhost" ||
      host === "127.0.0.1" ||
      host === "0.0.0.0" ||
      host === "::1" ||
      host === "::" ||
      host === "169.254.169.254" ||
      host.startsWith("169.254.") ||
      host.startsWith("10.") ||
      host.startsWith("192.168.") ||
      host.startsWith("127.") ||
      host.startsWith("0.") ||
      /^172\.(1[6-9]|2\d|3[0-1])\./.test(host) ||
      /^100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\./.test(host) ||
      /^::ffff:(127\.|10\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[0-1])\.|0\.|100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.)/.test(host) ||
      host.startsWith("fc") ||
      host.startsWith("fd") ||
      /^fe[89ab]/.test(host) ||
      host.endsWith(".local") ||
      host.endsWith(".internal")
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

/**
 * Safely parses JSON bodies while rejecting oversized payloads cleanly (HTTP 413 defense).
 */
export async function parseBoundedJson<T>(
  request: Request,
  maxBytes = 65_536
): Promise<{ ok: true; data: T } | { ok: false; error: string; status: 400 | 413 }> {
  const lenHeader = Number(request.headers.get("content-length") ?? "0");
  if (Number.isFinite(lenHeader) && lenHeader > maxBytes) {
    return {
      ok: false,
      error: `Request body too large (max ${Math.round(maxBytes / 1024)} KB).`,
      status: 413,
    };
  }
  const raw = await request.text();
  if (Buffer.byteLength(raw, "utf8") > maxBytes) {
    return {
      ok: false,
      error: `Request body too large (max ${Math.round(maxBytes / 1024)} KB).`,
      status: 413,
    };
  }
  try {
    return { ok: true, data: JSON.parse(raw) as T };
  } catch {
    return { ok: false, error: "Malformed JSON payload", status: 400 };
  }
}

export {
  CAMPUS_NAT_API_IP_LIMIT,
  CAMPUS_NAT_AUTH_IP_LIMIT,
  checkRateLimit,
  PER_ACCOUNT_AUTH_LIMIT,
} from "./edge-security";

const MAX_FAILED_LOGIN_BUCKETS = 10_000;
const failedLoginBuckets = new Map<string, { failures: number; lockedUntil: number }>();

export function isAccountLocked(email: string): boolean {
  const key = email.trim().toLowerCase();
  const rec = failedLoginBuckets.get(key);
  if (!rec || rec.failures < 5) return false;
  if (Date.now() > rec.lockedUntil) {
    failedLoginBuckets.delete(key);
    return false;
  }
  return true;
}

export function recordFailedLogin(email: string): number {
  const now = Date.now();
  if (failedLoginBuckets.size >= MAX_FAILED_LOGIN_BUCKETS) {
    for (const [k, v] of failedLoginBuckets) {
      if (v.lockedUntil > 0 && now > v.lockedUntil) failedLoginBuckets.delete(k);
    }
    if (failedLoginBuckets.size >= MAX_FAILED_LOGIN_BUCKETS) {
      const oldest = failedLoginBuckets.keys().next().value;
      if (oldest !== undefined) failedLoginBuckets.delete(oldest);
    }
  }
  const key = email.trim().toLowerCase();
  const prev = failedLoginBuckets.get(key) ?? { failures: 0, lockedUntil: 0 };
  const failures = prev.failures + 1;
  failedLoginBuckets.set(key, {
    failures,
    lockedUntil: failures >= 5 ? now + 5 * 60_000 : 0,
  });
  return failures;
}

export function clearFailedLogins(email: string): void {
  failedLoginBuckets.delete(email.trim().toLowerCase());
}

export function getFailedLoginCount(email: string): number {
  return failedLoginBuckets.get(email.trim().toLowerCase())?.failures ?? 0;
}

export type OtpPurpose =
  | "register_verify"
  | "password_reset"
  | "password_reset_student"
  | "password_reset_institute";

const scopedOtpBuckets = new Map<
  string,
  { purpose: OtpPurpose; codeHash: Buffer; expiresAt: number; attempts: number }
>();

export function isValidEmailAddress(email: string): boolean {
  const clean = email.trim();
  if (!clean || clean.length > 254 || /[\r\n\s<>]/.test(clean)) {
    return false;
  }
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(clean);
}

export function sanitizeSubmissionPayload(
  raw: Record<string, unknown>,
  maxStringLength = 8000
): Record<string, unknown> {
  const blockedKeys = new Set([
    "__proto__",
    "constructor",
    "prototype",
    "prVerification",
  ]);
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(raw).slice(0, 24)) {
    const cleanKey = sanitizeText(k, 64);
    if (!cleanKey || blockedKeys.has(cleanKey) || blockedKeys.has(k)) continue;
    if (typeof v === "string") {
      out[cleanKey] =
        cleanKey === "code" || cleanKey === "sql"
          ? v.slice(0, maxStringLength)
          : sanitizeText(v, maxStringLength);
    } else if (typeof v === "number" && Number.isFinite(v)) {
      out[cleanKey] = v;
    } else if (typeof v === "boolean") {
      out[cleanKey] = v;
    } else if (Array.isArray(v)) {
      out[cleanKey] = v
        .slice(0, 30)
        .filter((item) => typeof item === "string" || typeof item === "number" || typeof item === "boolean")
        .map((item) => (typeof item === "string" ? sanitizeText(item, 500) : item));
    }
  }
  return out;
}

export function createScopedOtp(
  email: string,
  purpose: OtpPurpose,
  ttlMs = 10 * 60_000
): string {
  const cleanEmail = email.trim().toLowerCase();
  const code = String(crypto.randomInt(100_000, 1_000_000));
  const codeHash = crypto.createHash("sha256").update(`${purpose}:${code}`).digest();
  scopedOtpBuckets.set(`${purpose}:${cleanEmail}`, {
    purpose,
    codeHash,
    expiresAt: Date.now() + ttlMs,
    attempts: 0,
  });
  return code;
}

export function verifyAndConsumeScopedOtp(
  email: string,
  code: string,
  purpose: OtpPurpose
): boolean {
  const key = `${purpose}:${email.trim().toLowerCase()}`;
  const entry = scopedOtpBuckets.get(key);
  if (!entry || entry.purpose !== purpose) return false;
  if (Date.now() > entry.expiresAt || entry.attempts >= 5) {
    scopedOtpBuckets.delete(key);
    return false;
  }
  entry.attempts += 1;
  const trimmed = code.trim();
  if (!/^\d{6}$/.test(trimmed)) {
    if (entry.attempts >= 5) scopedOtpBuckets.delete(key);
    return false;
  }
  const candidateHash = crypto
    .createHash("sha256")
    .update(`${purpose}:${trimmed}`)
    .digest();
  if (!crypto.timingSafeEqual(entry.codeHash, candidateHash)) {
    if (entry.attempts >= 5) scopedOtpBuckets.delete(key);
    return false;
  }
  scopedOtpBuckets.delete(key);
  return true;
}

export function createPasswordResetOtp(email: string, ttlMs = 10 * 60_000): string {
  return createScopedOtp(email, "password_reset", ttlMs);
}

export function verifyAndConsumePasswordResetOtp(
  email: string,
  code: string
): boolean {
  return verifyAndConsumeScopedOtp(email, code, "password_reset");
}

/**
 * Determines whether the incoming request arrived over HTTPS (either directly or behind a TLS-terminating proxy).
 * Ensures `Secure` session cookies are enforced in production HTTPS while preserving local HTTP Playwright/E2E runs.
 */
export function isHttpsRequest(request: Request): boolean {
  const proto = request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim();
  if (proto) return proto === "https";
  try {
    return new URL(request.url).protocol === "https:";
  } catch {
    return false;
  }
}

/**
 * Normalizes and extracts the caller client IP across reverse proxies (Vercel / Cloudflare)
 * or falls back cleanly to "loopback" for local test/dev connections.
 */
export function extractClientIpAddress(request: Request): string {
  const candidate =
    request.headers.get("x-vercel-forwarded-for")?.split(",")[0]?.trim() ||
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    request.headers.get("cf-connecting-ip")?.trim() ||
    request.headers.get("x-real-ip")?.trim() ||
    "";
  const cleaned = candidate.replace(/^::ffff:/i, "").trim().toLowerCase();
  if (!cleaned || cleaned === "127.0.0.1" || cleaned === "::1" || cleaned === "localhost") {
    return "loopback";
  }
  return cleaned;
}

/**
 * Deterministically hashes an IP address with HMAC-SHA256 for privacy-safe persistence
 * in the anti-abuse free-trial IP ledger.
 */
export function hashClientIp(rawIp: string): string {
  const normalized = rawIp.trim().toLowerCase() || "loopback";
  return crypto
    .createHmac("sha256", getDataEncryptionSecret())
    .update(`trial-ip:${normalized}`)
    .digest("hex");
}
