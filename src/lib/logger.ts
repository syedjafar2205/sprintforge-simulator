export type LogLevel = "info" | "warn" | "error";

const REDACTED_KEY_PATTERN =
  /pass(word)?|secret|token|authorization|cookie|otp|api[-_]?key|signature|razorpay|credential|private[-_]?key/i;

const MAX_STRING_LEN = 500;
const MAX_DEPTH = 4;

export function getOrCreateRequestId(request?: Request | null): string {
  const incoming = request?.headers?.get("x-request-id")?.trim();
  if (incoming && /^[a-zA-Z0-9._-]{6,64}$/.test(incoming)) {
    return incoming;
  }
  if (typeof globalThis.crypto?.randomUUID === "function") {
    return globalThis.crypto.randomUUID();
  }
  return `rl-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export function redactLogValue(value: unknown, depth = 0): unknown {
  if (value === null || value === undefined) return value;
  if (typeof value === "string") {
    const trimmed = value.length > MAX_STRING_LEN ? `${value.slice(0, MAX_STRING_LEN)}…` : value;
    // Mask Bearer tokens or long hex/base64-like secrets embedded in strings
    return trimmed
      .replace(/Bearer\s+[A-Za-z0-9._~+/=-]+/gi, "Bearer [REDACTED]")
      .replace(/\b(rzp_(?:live|test)_[A-Za-z0-9]+)\b/g, "[REDACTED_KEY]")
      .replace(/\b(gsk_[A-Za-z0-9_-]{12,})\b/g, "[REDACTED_KEY]")
      .replace(/\b(nvapi-[A-Za-z0-9_-]{12,})\b/g, "[REDACTED_KEY]")
      .replace(/\b(AIza[A-Za-z0-9_-]{12,})\b/g, "[REDACTED_KEY]")
      .replace(/\b(sk-or-(?:v1-)?[A-Za-z0-9_-]{12,})\b/g, "[REDACTED_KEY]")
      .replace(/\b(sk-[A-Za-z0-9_-]{16,})\b/g, "[REDACTED_KEY]")
      .replace(/\b(v1\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+)\b/g, "[REDACTED_SESSION]");
  }
  if (typeof value === "number" || typeof value === "boolean") return value;
  if (value instanceof Error) {
    return {
      name: value.name,
      message: redactLogValue(value.message, depth + 1),
    };
  }
  if (depth >= MAX_DEPTH) return "[TRUNCATED]";
  if (Array.isArray(value)) {
    return value.slice(0, 20).map((item) => redactLogValue(item, depth + 1));
  }
  if (typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (REDACTED_KEY_PATTERN.test(k)) {
        out[k] = "[REDACTED]";
      } else {
        out[k] = redactLogValue(v, depth + 1);
      }
    }
    return out;
  }
  return String(value);
}

export interface StructuredLogEntry {
  level: LogLevel;
  event: string;
  requestId?: string;
  route?: string;
  method?: string;
  status?: number;
  durationMs?: number;
  meta?: Record<string, unknown>;
}

/**
 * Emits single-line structured JSON logs with automatic credential/PII redaction.
 * Safe for Cloudflare Observability, Datadog, Better Stack, and local troubleshooting.
 */
export function logStructuredEvent(entry: StructuredLogEntry): void {
  const payload = {
    ts: new Date().toISOString(),
    service: "roleloop",
    level: entry.level,
    event: entry.event,
    ...(entry.requestId ? { requestId: entry.requestId } : {}),
    ...(entry.route ? { route: entry.route } : {}),
    ...(entry.method ? { method: entry.method } : {}),
    ...(typeof entry.status === "number" ? { status: entry.status } : {}),
    ...(typeof entry.durationMs === "number" ? { durationMs: Math.round(entry.durationMs) } : {}),
    ...(entry.meta ? { meta: redactLogValue(entry.meta) } : {}),
  };
  const line = JSON.stringify(payload);
  if (entry.level === "error") {
    console.error(line);
  } else if (entry.level === "warn") {
    console.warn(line);
  } else {
    console.info(line);
  }
}

export function buildSafeErrorBody(
  publicMessage: string,
  requestId: string
): { error: string; requestId: string } {
  return {
    error: publicMessage,
    requestId,
  };
}
