import crypto from "crypto";
import {
  checkRateLimit,
  clearFailedLogins,
  createScopedOtp,
  getFailedLoginCount,
  isAccountLocked,
  type OtpPurpose,
  recordFailedLogin,
  verifyAndConsumeScopedOtp,
} from "../domain/security";
import {
  checkAndIncrementPgRateLimit,
  deleteEncryptedAuthState,
  loadEncryptedAuthState,
  saveEncryptedAuthState,
} from "./pg-adapter";

interface PersistedLockRecord {
  failures: number;
  lockedUntil: number;
}

interface PersistedOtpRecord {
  purpose: OtpPurpose;
  codeHashHex: string;
  expiresAt: number;
  attempts: number;
}

function authKeyHash(prefix: string, identifier: string): string {
  const hash = crypto
    .createHash("sha256")
    .update(identifier.trim().toLowerCase())
    .digest("hex");
  return `${prefix}:${hash}`;
}

export async function isPersistedAccountLocked(identifier: string): Promise<boolean> {
  if (isAccountLocked(identifier)) return true;
  if (!process.env.DATABASE_URL) return false;
  const key = authKeyHash("lock", identifier);
  const remote = await loadEncryptedAuthState<PersistedLockRecord>(key);
  if (!remote || remote.failures < 5) return false;
  if (Date.now() > remote.lockedUntil) {
    await deleteEncryptedAuthState(key);
    return false;
  }
  return true;
}

/**
 * Uses atomic Postgres window counters across serverless instances when DATABASE_URL is configured,
 * falling back cleanly to bounded in-memory sliding windows locally and in unit tests.
 */
export async function checkDistributedRateLimit(
  key: string,
  maxRequests = 60,
  windowMs = 60_000
): Promise<boolean> {
  if (process.env.DATABASE_URL && !process.env.VITEST) {
    const allowedRemote = await checkAndIncrementPgRateLimit(
      key,
      maxRequests,
      windowMs
    );
    if (allowedRemote !== null) {
      return allowedRemote;
    }
  }
  return checkRateLimit(key, maxRequests, windowMs);
}

export async function recordPersistedFailedLogin(
  identifier: string,
  options?: { alreadyRecordedLocally?: boolean }
): Promise<number> {
  const localFailures = options?.alreadyRecordedLocally
    ? getFailedLoginCount(identifier)
    : recordFailedLogin(identifier);
  if (!process.env.DATABASE_URL) return localFailures;

  const key = authKeyHash("lock", identifier);
  const prev =
    (await loadEncryptedAuthState<PersistedLockRecord>(key)) ?? {
      failures: 0,
      lockedUntil: 0,
    };
  const failures = Math.max(localFailures, prev.failures + 1);
  const next: PersistedLockRecord = {
    failures,
    lockedUntil: failures >= 5 ? Date.now() + 5 * 60_000 : 0,
  };
  await saveEncryptedAuthState(key, next);
  return failures;
}

export async function clearPersistedFailedLogins(identifier: string): Promise<void> {
  clearFailedLogins(identifier);
  if (process.env.DATABASE_URL) {
    await deleteEncryptedAuthState(authKeyHash("lock", identifier));
  }
}

export async function issuePersistedOtp(
  email: string,
  purpose: OtpPurpose,
  ttlMs = 10 * 60_000
): Promise<string> {
  const cleanEmail = email.trim().toLowerCase();
  const code = createScopedOtp(cleanEmail, purpose, ttlMs);
  if (process.env.DATABASE_URL) {
    const codeHashHex = crypto
      .createHash("sha256")
      .update(`${purpose}:${code}`)
      .digest("hex");
    await saveEncryptedAuthState(authKeyHash(`otp:${purpose}`, cleanEmail), {
      purpose,
      codeHashHex,
      expiresAt: Date.now() + ttlMs,
      attempts: 0,
    } satisfies PersistedOtpRecord);
  }
  return code;
}

export async function issuePersistedPasswordResetOtp(
  email: string,
  ttlMs = 10 * 60_000
): Promise<string> {
  return issuePersistedOtp(email, "password_reset", ttlMs);
}

export async function verifyAndConsumePersistedOtp(
  email: string,
  code: string,
  purpose: OtpPurpose = "password_reset"
): Promise<boolean> {
  const cleanEmail = email.trim().toLowerCase();
  const trimmedCode = code.trim();
  const key = authKeyHash(`otp:${purpose}`, cleanEmail);

  // Check remote Postgres OTP first when DB is configured so verification works across serverless instances
  if (process.env.DATABASE_URL) {
    const remote = await loadEncryptedAuthState<PersistedOtpRecord>(key);
    if (remote) {
      if (
        remote.purpose !== purpose ||
        Date.now() > remote.expiresAt ||
        remote.attempts >= 5
      ) {
        await deleteEncryptedAuthState(key);
        return false;
      }
      if (!/^\d{6}$/.test(trimmedCode)) {
        const nextAttempts = remote.attempts + 1;
        if (nextAttempts >= 5) {
          await deleteEncryptedAuthState(key);
        } else {
          await saveEncryptedAuthState(key, {
            ...remote,
            attempts: nextAttempts,
          } satisfies PersistedOtpRecord);
        }
        return false;
      }
      const candidateHex = crypto
        .createHash("sha256")
        .update(`${purpose}:${trimmedCode}`)
        .digest("hex");
      const valid = crypto.timingSafeEqual(
        Buffer.from(remote.codeHashHex, "hex"),
        Buffer.from(candidateHex, "hex")
      );
      if (!valid) {
        const nextAttempts = remote.attempts + 1;
        if (nextAttempts >= 5) {
          await deleteEncryptedAuthState(key);
        } else {
          await saveEncryptedAuthState(key, {
            ...remote,
            attempts: nextAttempts,
          } satisfies PersistedOtpRecord);
        }
        return false;
      }
      await deleteEncryptedAuthState(key);
      // Clear local bucket too if present
      verifyAndConsumeScopedOtp(cleanEmail, trimmedCode, purpose);
      return true;
    }
  }

  return verifyAndConsumeScopedOtp(cleanEmail, trimmedCode, purpose);
}
