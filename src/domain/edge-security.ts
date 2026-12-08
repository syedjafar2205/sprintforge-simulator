export type EdgePrincipalType = "student" | "institute" | "superadmin";

export const CAMPUS_NAT_AUTH_IP_LIMIT = 1500;
export const CAMPUS_NAT_API_IP_LIMIT = 4000;
export const PER_ACCOUNT_AUTH_LIMIT = 15;

const rateBuckets = new Map<string, { count: number; resetAt: number }>();

/**
 * Edge-safe sliding-window rate limiter (no Node crypto dependency).
 * Prunes expired buckets lazily above threshold to bound RAM cleanly.
 */
export function checkRateLimit(
  key: string,
  maxRequests = 60,
  windowMs = 60_000
): boolean {
  const now = Date.now();
  if (rateBuckets.size > 4000) {
    for (const [k, v] of rateBuckets) {
      if (now > v.resetAt) rateBuckets.delete(k);
    }
  }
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

async function deriveEdgeAesKey(secret: string): Promise<CryptoKey> {
  const enc = new TextEncoder();
  const digest = await crypto.subtle.digest(
    "SHA-256",
    enc.encode(`roleloop-session-aes256gcm:${secret}`)
  );
  return crypto.subtle.importKey("raw", digest, { name: "AES-GCM" }, false, [
    "decrypt",
  ]);
}

export type EdgePlanState = "pending" | "free" | "pro";

export interface EdgeSessionClaims {
  id: string;
  type: EdgePrincipalType;
  planState?: EdgePlanState;
  trialEndsMs?: number;
  proExpiresMs?: number;
}

/**
 * Verifies and decrypts BOTH AES-256-GCM encrypted session tokens (`v1.iv.ctTag`)
 * and legacy HMAC-SHA256 tokens during zero-downtime transitions.
 */
export async function verifyEdgeSessionToken(
  token: string | undefined,
  secret: string
): Promise<EdgeSessionClaims | null> {
  if (!token) return null;
  const parts = token.split(".");

  // Encrypted AES-256-GCM format: v1.<iv_b64url>.<ciphertext_plus_tag_b64url>
  if (parts.length === 3 && parts[0] === "v1") {
    const iv = base64UrlToBytes(parts[1]);
    const ctTag = base64UrlToBytes(parts[2]);
    if (!iv || !ctTag || iv.length !== 12 || ctTag.length <= 16) return null;

    try {
      const aesKey = await deriveEdgeAesKey(secret);
      const plainBuf = await crypto.subtle.decrypt(
        {
          name: "AES-GCM",
          iv: iv as unknown as BufferSource,
          additionalData: new TextEncoder().encode("roleloop-session-v1"),
        },
        aesKey,
        ctTag as unknown as BufferSource
      );
      const json = new TextDecoder().decode(plainBuf);
      const parsed = JSON.parse(json) as {
        id?: string;
        type?: EdgePrincipalType;
        planState?: EdgePlanState;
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

  // Legacy signed format fallback (`data.sig`)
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

/**
 * Verifies same-origin for browser state-changing requests (CSRF defense-in-depth).
 */
export function isValidSameOriginRequest(request: Request): boolean {
  const method = request.method.toUpperCase();
  if (method === "GET" || method === "HEAD" || method === "OPTIONS") {
    return true;
  }
  const secFetchSite = request.headers.get("sec-fetch-site");
  if (secFetchSite === "cross-site") {
    return false;
  }
  const reqUrl = new URL(request.url);
  const allowedHosts = new Set<string>([reqUrl.host.toLowerCase()]);
  const fwdHost = request.headers.get("x-forwarded-host")?.split(",")[0]?.trim();
  const hostHdr = request.headers.get("host")?.split(",")[0]?.trim();
  if (fwdHost) allowedHosts.add(fwdHost.toLowerCase());
  if (hostHdr) allowedHosts.add(hostHdr.toLowerCase());

  const origin = request.headers.get("origin");
  if (origin) {
    if (origin === "null") return false;
    try {
      return allowedHosts.has(new URL(origin).host.toLowerCase());
    } catch {
      return false;
    }
  }
  const referer = request.headers.get("referer");
  if (referer) {
    try {
      return allowedHosts.has(new URL(referer).host.toLowerCase());
    } catch {
      return false;
    }
  }
  return true;
}
