import crypto from "crypto";
import { getDataEncryptionSecret } from "../security";

export type PublicWorkflowUiPurpose = "hosted-form" | "public-chat" | "embed-widget";

const DEFAULT_UI_TOKEN_TTL_MS = 24 * 60 * 60 * 1000;

function signPayload(payloadB64: string): string {
  return crypto
    .createHmac("sha256", getDataEncryptionSecret())
    .update(`wf-ui-token-v1:${payloadB64}`)
    .digest("base64url");
}

/**
 * Issues a short-lived HMAC-signed token authorizing a browser UI rendered by
 * `/forms/[pathToken]`, `/chat/[pathToken]`, or `/api/workflows/widget/[pathToken]`
 * to invoke that specific workflow's webhook without exposing its raw HMAC secret.
 */
export function issueWorkflowUiToken(
  pathToken: string,
  purpose: PublicWorkflowUiPurpose,
  ttlMs = DEFAULT_UI_TOKEN_TTL_MS
): string {
  const payload = {
    p: pathToken,
    u: purpose,
    exp: Date.now() + Math.max(60_000, ttlMs),
  };
  const payloadB64 = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const sig = signPayload(payloadB64);
  return `${payloadB64}.${sig}`;
}

export function verifyWorkflowUiToken(
  token: string | null | undefined,
  expectedPathToken: string,
  allowedPurposes?: PublicWorkflowUiPurpose[]
): PublicWorkflowUiPurpose | null {
  if (!token || typeof token !== "string") return null;
  const parts = token.trim().split(".");
  if (parts.length !== 2) return null;
  const [payloadB64, providedSig] = parts;
  if (!payloadB64 || !providedSig) return null;
  const expectedSig = signPayload(payloadB64);
  const a = Buffer.from(expectedSig, "utf8");
  const b = Buffer.from(providedSig, "utf8");
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;

  try {
    const parsed = JSON.parse(
      Buffer.from(payloadB64, "base64url").toString("utf8")
    ) as { p?: unknown; u?: unknown; exp?: unknown };
    if (parsed.p !== expectedPathToken) return null;
    if (typeof parsed.exp !== "number" || Date.now() > parsed.exp) return null;
    const purpose = parsed.u;
    if (
      purpose !== "hosted-form" &&
      purpose !== "public-chat" &&
      purpose !== "embed-widget"
    ) {
      return null;
    }
    if (allowedPurposes && !allowedPurposes.includes(purpose)) return null;
    return purpose;
  } catch {
    return null;
  }
}
