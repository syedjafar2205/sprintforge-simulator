import { CronExpressionParser } from "cron-parser";

const FORBIDDEN_KEYS = new Set(["__proto__", "constructor", "prototype"]);

function readPath(obj: unknown, dotPath: string): unknown {
  const parts = dotPath
    .split(".")
    .map((p) => p.trim())
    .filter(Boolean);
  let cur: unknown = obj;
  for (const part of parts) {
    if (FORBIDDEN_KEYS.has(part) || cur === null || cur === undefined) {
      return undefined;
    }
    if (Array.isArray(cur)) {
      const idx = Number(part);
      cur = Number.isInteger(idx) && idx >= 0 && idx < cur.length ? cur[idx] : undefined;
      continue;
    }
    if (typeof cur === "object") {
      cur = (cur as Record<string, unknown>)[part];
      continue;
    }
    return undefined;
  }
  return cur;
}

/**
 * Safely interpolates `{{trigger.body.email}}` or `{{prev.output.text}}` expressions
 * strictly via object property traversal (zero eval / Function execution).
 */
export function resolveTemplateString(
  template: string,
  context: Record<string, unknown>
): string {
  if (!template) return "";
  return template.replace(/\{\{\s*([^}]+?)\s*\}\}/g, (_full, rawExpr: string) => {
    const val = readPath(context, rawExpr.trim());
    if (val === undefined || val === null) return "";
    if (typeof val === "object") {
      try {
        return JSON.stringify(val);
      } catch {
        return "[object]";
      }
    }
    return String(val);
  });
}

export function resolveTemplateValue(
  input: unknown,
  context: Record<string, unknown>
): unknown {
  if (typeof input === "string") {
    const singleExpr = input.match(/^\{\{\s*([^}]+?)\s*\}\}$/);
    if (singleExpr) {
      const direct = readPath(context, singleExpr[1].trim());
      if (direct !== undefined) return direct;
    }
    return resolveTemplateString(input, context);
  }
  if (Array.isArray(input)) {
    return input.map((item) => resolveTemplateValue(item, context));
  }
  if (input && typeof input === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(input)) {
      if (FORBIDDEN_KEYS.has(k)) continue;
      out[k] = resolveTemplateValue(v, context);
    }
    return out;
  }
  return input;
}

export function resolveExpressionOperand(
  raw: string,
  context: Record<string, unknown>
): unknown {
  const trimmed = raw.trim();
  const wrapped = trimmed.match(/^\{\{\s*([^}]+?)\s*\}\}$/);
  if (wrapped) {
    return readPath(context, wrapped[1].trim());
  }
  if (trimmed.includes("{{")) {
    return resolveTemplateString(trimmed, context);
  }
  if (trimmed === "true") return true;
  if (trimmed === "false") return false;
  if (trimmed === "null") return null;
  if (trimmed !== "" && !Number.isNaN(Number(trimmed))) return Number(trimmed);
  return trimmed;
}

export function evaluateConditionExpr(
  leftRaw: string,
  op: "equals" | "not_equals" | "contains" | "gt" | "lt" | "exists" | "is_empty",
  rightRaw: string,
  context: Record<string, unknown>
): boolean {
  const left = resolveExpressionOperand(leftRaw, context);
  const right = resolveExpressionOperand(rightRaw, context);

  switch (op) {
    case "exists":
      return left !== undefined && left !== null && String(left).trim() !== "";
    case "is_empty":
      return (
        left === undefined ||
        left === null ||
        (typeof left === "string" && left.trim() === "") ||
        (Array.isArray(left) && left.length === 0)
      );
    case "equals":
      return String(left ?? "") === String(right ?? "");
    case "not_equals":
      return String(left ?? "") !== String(right ?? "");
    case "contains":
      return String(left ?? "")
        .toLowerCase()
        .includes(String(right ?? "").toLowerCase());
    case "gt":
      return Number(left) > Number(right);
    case "lt":
      return Number(left) < Number(right);
    default:
      return false;
  }
}

const PRIVATE_IP_RE =
  /^(127\.|10\.|0\.|169\.254\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|::1$|fc00:|fd00:|fe80:)/i;

/**
 * Validates external HTTP endpoints triggered by tenant workflows to prevent SSRF attacks
 * targeting localhost, cloud metadata IPs, or private internal networks.
 */
export function assertSafePublicTargetUrl(rawUrl: string): URL {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    throw new Error("Invalid URL format.");
  }
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    throw new Error("Only http:// or https:// URLs are permitted.");
  }
  const host = parsed.hostname.toLowerCase();
  if (
    !host ||
    host === "localhost" ||
    host.endsWith(".localhost") ||
    host.endsWith(".local") ||
    host.endsWith(".internal") ||
    PRIVATE_IP_RE.test(host)
  ) {
    throw new Error(`Blocked internal/private network target host: ${host}`);
  }
  return parsed;
}

export function validateCronSchedule(expr: string): {
  valid: boolean;
  nextRunIso?: string;
  error?: string;
} {
  try {
    const interval = CronExpressionParser.parse(expr.trim());
    const next = interval.next();
    return {
      valid: true,
      nextRunIso: next.toDate().toISOString(),
    };
  } catch (err) {
    return {
      valid: false,
      error: err instanceof Error ? err.message : "Invalid cron expression",
    };
  }
}

export function safeJsonParse<T = unknown>(raw: string | undefined, fallback: T): T {
  if (!raw || !raw.trim()) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}
