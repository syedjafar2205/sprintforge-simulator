export type EdgePrincipalType = "student" | "institute" | "superadmin";

const rateBuckets = new Map<string, { count: number; resetAt: number }>();

/**
 * Edge-safe sliding-window rate limiter (no Node crypto dependency).
 */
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

function base64UrlToBytes(b64url: string): Uint8Array | null {
  try {
    const pad = "=".repeat((4 - (b64url.length % 4)) % 4);
    const b64 = (b64url + pad).replace(/-/g, "+").replace(/_/g, "/");
    const bin = atob(b64);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) {
      out[i] = bin.charCodeAt(i);
    }
    return out;
  } catch {
    return null;
  }
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let bin = "";
  for (let i = 0; i < bytes.length; i++) {
    bin += String.fromCharCode(bytes[i]);
  }
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function constantTimeEquals(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

/**
 * Edge-Runtime compatible HMAC-SHA256 session verifier using Web Crypto API.
 */
export async function verifyEdgeSessionToken(
  token: string | undefined,
  secret: string
): Promise<{ id: string; type: EdgePrincipalType } | null> {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [data, sig] = parts;
  if (!data || !sig) return null;

  try {
    const enc = new TextEncoder();
    const key = await crypto.subtle.importKey(
      "raw",
      enc.encode(secret),
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["sign"]
    );
    const sigBuf = await crypto.subtle.sign("HMAC", key, enc.encode(data));
    const expectedSig = bytesToBase64Url(new Uint8Array(sigBuf));
    if (!constantTimeEquals(sig, expectedSig)) return null;

    const payloadBytes = base64UrlToBytes(data);
    if (!payloadBytes) return null;
    const json = new TextDecoder().decode(payloadBytes);
    const parsed = JSON.parse(json) as {
      id?: string;
      type?: EdgePrincipalType;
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
