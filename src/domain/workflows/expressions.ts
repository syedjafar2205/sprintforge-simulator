import { CronExpressionParser } from "cron-parser";

const FORBIDDEN_KEYS = new Set([
  "__proto__",
  "constructor",
  "prototype",
  "__defineGetter__",
  "__defineSetter__",
  "__lookupGetter__",
  "__lookupSetter__",
]);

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
      if (!Object.prototype.hasOwnProperty.call(cur, part)) {
        return undefined;
      }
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
  if (/^-?(?:0|[1-9]\d*)(?:\.\d+)?$/.test(trimmed)) return Number(trimmed);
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
    case "gt": {
      if (
        left === null ||
        left === undefined ||
        left === "" ||
        right === null ||
        right === undefined ||
        right === ""
      ) {
        return false;
      }
      const l = Number(left);
      const r = Number(right);
      if (Number.isNaN(l) || Number.isNaN(r)) return false;
      return l > r;
    }
    case "lt": {
      if (
        left === null ||
        left === undefined ||
        left === "" ||
        right === null ||
        right === undefined ||
        right === ""
      ) {
        return false;
      }
      const l = Number(left);
      const r = Number(right);
      if (Number.isNaN(l) || Number.isNaN(r)) return false;
      return l < r;
    }
    default:
      return false;
  }
}

function parseIpv4Octets(ip: string): [number, number, number, number] | null {
  const parts = ip.split(".");
  if (parts.length !== 4) return null;
  const nums: number[] = [];
  for (const part of parts) {
    if (!/^\d{1,3}$/.test(part)) return null;
    const n = Number(part);
    if (!Number.isInteger(n) || n < 0 || n > 255) return null;
    nums.push(n);
  }
  return [nums[0], nums[1], nums[2], nums[3]];
}

function isPrivateOrReservedIpv4(ip: string): boolean {
  const octets = parseIpv4Octets(ip);
  if (!octets) return false;
  const [a, b, c] = octets;
  if (a === 0) return true; // 0.0.0.0/8
  if (a === 10) return true; // 10.0.0.0/8 (RFC1918)
  if (a === 100 && b >= 64 && b <= 127) return true; // 100.64.0.0/10 (CGNAT)
  if (a === 127) return true; // 127.0.0.0/8 (loopback)
  if (a === 169 && b === 254) return true; // 169.254.0.0/16 (link-local & cloud metadata)
  if (a === 172 && b >= 16 && b <= 31) return true; // 172.16.0.0/12 (RFC1918)
  if (a === 192 && b === 0 && c === 0) return true; // 192.0.0.0/24
  if (a === 192 && b === 168) return true; // 192.168.0.0/16 (RFC1918)
  if (a === 198 && (b === 18 || b === 19)) return true; // 198.18.0.0/15
  if (a >= 224) return true; // Multicast / reserved / broadcast
  return false;
}

function expandIpv6Hextets(rawIp: string): number[] | null {
  let ip = rawIp.toLowerCase().replace(/^\[|\]$/g, "").split("%")[0];
  if (!ip.includes(":")) return null;

  const lastColon = ip.lastIndexOf(":");
  const tail = ip.slice(lastColon + 1);
  if (tail.includes(".")) {
    const octets = parseIpv4Octets(tail);
    if (!octets) return null;
    const hi = ((octets[0] << 8) | octets[1]).toString(16);
    const lo = ((octets[2] << 8) | octets[3]).toString(16);
    ip = `${ip.slice(0, lastColon + 1)}${hi}:${lo}`;
  }

  const halves = ip.split("::");
  if (halves.length > 2) return null;

  const leftParts = halves[0] ? halves[0].split(":") : [];
  const rightParts = halves.length === 2 && halves[1] ? halves[1].split(":") : [];

  let rawGroups: string[];
  if (halves.length === 2) {
    const missing = 8 - (leftParts.length + rightParts.length);
    if (missing < 0) return null;
    rawGroups = [...leftParts, ...Array<string>(missing).fill("0"), ...rightParts];
  } else {
    if (leftParts.length !== 8) return null;
    rawGroups = leftParts;
  }

  const hextets: number[] = [];
  for (const g of rawGroups) {
    if (!/^[0-9a-f]{1,4}$/.test(g)) return null;
    hextets.push(parseInt(g, 16));
  }
  return hextets;
}

function isPrivateOrReservedIpv6(rawIp: string): boolean {
  const ip = rawIp.toLowerCase().replace(/^\[|\]$/g, "").split("%")[0];
  if (!ip.includes(":")) return false;

  const h = expandIpv6Hextets(ip);
  if (!h) return true; // Fail closed on malformed IPv6 literals

  const [h0, h1, h2, h3, h4, h5] = h;

  // ::/96 (unspecified ::, loopback ::1, deprecated IPv4-compatible incl. 0:0:0:0:0:0:7f00:1)
  if (h0 === 0 && h1 === 0 && h2 === 0 && h3 === 0 && h4 === 0 && h5 === 0) return true;
  // ::ffff:0:0/96 (IPv4-mapped)
  if (h0 === 0 && h1 === 0 && h2 === 0 && h3 === 0 && h4 === 0 && h5 === 0xffff) return true;
  // 64:ff9b::/96 (NAT64 well-known)
  if (h0 === 0x0064 && h1 === 0xff9b && h2 === 0 && h3 === 0 && h4 === 0 && h5 === 0) return true;
  // 64:ff9b:1::/48 (RFC 8215 local-use IPv4/IPv6 translation)
  if (h0 === 0x0064 && h1 === 0xff9b && h2 === 0x0001) return true;
  // ::ffff:0:0:0/96 (RFC 2765 IPv4-translated)
  if (h0 === 0 && h1 === 0 && h2 === 0 && h3 === 0 && h4 === 0xffff && h5 === 0) return true;
  // 100::/64 (discard-only)
  if (h0 === 0x0100 && h1 === 0 && h2 === 0 && h3 === 0) return true;
  // 2001::/32 (Teredo tunneling — embeds IPv4)
  if (h0 === 0x2001 && h1 === 0) return true;
  // 2001:db8::/32 (documentation)
  if (h0 === 0x2001 && h1 === 0x0db8) return true;
  // 2002::/16 (6to4)
  if (h0 === 0x2002) return true;
  // fc00::/7 (ULA)
  if ((h0 & 0xfe00) === 0xfc00) return true;
  // fe80::/10 (link-local)
  if ((h0 & 0xffc0) === 0xfe80) return true;
  // fec0::/10 (deprecated site-local)
  if ((h0 & 0xffc0) === 0xfec0) return true;
  // ff00::/8 (multicast)
  if ((h0 & 0xff00) === 0xff00) return true;

  return false;
}

export function isPrivateOrReservedIp(rawIp: string): boolean {
  const cleaned = rawIp.trim().toLowerCase().replace(/^\[|\]$/g, "");
  if (!cleaned) return true;
  if (parseIpv4Octets(cleaned) !== null) {
    return isPrivateOrReservedIpv4(cleaned);
  }
  if (cleaned.includes(":")) {
    return isPrivateOrReservedIpv6(cleaned);
  }
  return false;
}

function isIpLiteral(host: string): boolean {
  return parseIpv4Octets(host) !== null || host.includes(":");
}

/**
 * Validates external HTTP endpoints triggered by tenant workflows to prevent SSRF attacks
 * targeting localhost, cloud metadata IPs, IPv6 private/ULA/link-local/mapped ranges, or private internal networks.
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
  if (parsed.username || parsed.password) {
    throw new Error("Embedded URL credentials are not permitted.");
  }
  const host = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, "").replace(/\.+$/, "");
  if (
    !host ||
    host === "localhost" ||
    host.endsWith(".localhost") ||
    host.endsWith(".local") ||
    host.endsWith(".internal") ||
    isPrivateOrReservedIp(host)
  ) {
    throw new Error(`Blocked internal/private network target host: ${host}`);
  }
  return parsed;
}

/**
 * Validates external HTTP endpoints AND performs DNS resolution (`dns.lookup(..., { all: true })`)
 * to verify every resolved IPv4/IPv6 address is public (prevents DNS rebinding & internal A/AAAA records).
 */
export async function assertSafePublicTargetUrlWithDns(rawUrl: string): Promise<URL> {
  const parsed = assertSafePublicTargetUrl(rawUrl);
  const host = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, "").replace(/\.+$/, "");
  if (isIpLiteral(host)) {
    return parsed;
  }
  const dnsModuleName = "node:dns/promises";
  const dns = (await import(/* webpackIgnore: true */ dnsModuleName)) as typeof import("node:dns/promises");
  const records = await dns.lookup(host, { all: true });
  if (!records || records.length === 0) {
    throw new Error(`Blocked target host "${host}": DNS resolution returned no addresses.`);
  }
  for (const record of records) {
    if (isPrivateOrReservedIp(record.address)) {
      throw new Error(
        `Blocked target host "${host}" resolving to private/internal IP: ${record.address}`
      );
    }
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
