import crypto from "crypto";
import {
  clearFailedLogins,
  createPasswordResetOtp,
  isAccountLocked,
  recordFailedLogin,
  verifyAndConsumePasswordResetOtp,
} from "../domain/security";
import {
  deleteEncryptedAuthState,
  loadEncryptedAuthState,
  saveEncryptedAuthState,
} from "./pg-adapter";

interface PersistedLockRecord {
  failures: number;
  lockedUntil: number;
}

interface PersistedOtpRecord {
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

export async function recordPersistedFailedLogin(identifier: string): Promise<number> {
  const localFailures = recordFailedLogin(identifier);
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

export async function issuePersistedPasswordResetOtp(
  email: string,
  ttlMs = 10 * 60_000
): Promise<string> {
  const code = createPasswordResetOtp(email, ttlMs);
  if (process.env.DATABASE_URL) {
    const codeHashHex = crypto.createHash("sha256").update(code).digest("hex");
    await saveEncryptedAuthState(authKeyHash("otp", email), {
      codeHashHex,
      expiresAt: Date.now() + ttlMs,
      attempts: 0,
    } satisfies PersistedOtpRecord);
  }
  return code;
}

export async function verifyAndConsumePersistedOtp(
  email: string,
  code: string
): Promise<boolean> {
  const cleanEmail = email.trim().toLowerCase();
  const key = authKeyHash("otp", cleanEmail);

  // Check remote Postgres OTP first when DB is configured so verification works across serverless instances
  if (process.env.DATABASE_URL) {
    const remote = await loadEncryptedAuthState<PersistedOtpRecord>(key);
    if (remote) {
      if (Date.now() > remote.expiresAt || remote.attempts >= 5) {
        await deleteEncryptedAuthState(key);
        return false;
      }
      const candidateHex = crypto
        .createHash("sha256")
        .update(code.trim())
        .digest("hex");
      const valid = crypto.timingSafeEqual(
        Buffer.from(remote.codeHashHex, "hex"),
        Buffer.from(candidateHex, "hex")
      );
      if (!valid) {
        await saveEncryptedAuthState(key, {
          ...remote,
          attempts: remote.attempts + 1,
        } satisfies PersistedOtpRecord);
        return false;
      }
      await deleteEncryptedAuthState(key);
      // Clear local bucket too if present
      verifyAndConsumePasswordResetOtp(cleanEmail, code);
      return true;
    }
  }

  return verifyAndConsumePasswordResetOtp(cleanEmail, code);
}
