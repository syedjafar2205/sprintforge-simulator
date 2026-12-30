import { isPrivateOrReservedIp } from "./expressions";

const MAX_BODY_BYTES = 1_048_576; // 1 MB hard cap prevents OOM from oversized external responses

/**
 * Performs an HTTP/HTTPS request with DNS lookup pinned directly to the validated
 * public IP set (closing DNS-rebinding TOCTOU SSRF) and a hard 1 MB response cap.
 */
export async function pinnedPublicHttpRequest(params: {
  url: string;
  method: string;
  headers: Record<string, string>;
  body?: string;
  timeoutMs?: number;
}): Promise<{ ok: boolean; status: number; text: string }> {
  const parsed = new URL(params.url);
  const isHttps = parsed.protocol === "https:";
  const httpModName = isHttps ? "node:https" : "node:http";
  const dnsModName = "node:dns";
  const transport = (await import(/* webpackIgnore: true */ httpModName)) as typeof import("node:https");
  const dns = (await import(/* webpackIgnore: true */ dnsModName)) as typeof import("node:dns");

  const BLOCKED_USER_HEADERS = new Set([
    "host",
    "content-length",
    "transfer-encoding",
    "connection",
    "upgrade",
    "te",
    "keep-alive",
    "proxy-authorization",
  ]);
  const reqHeaders: Record<string, string> = {};
  for (const [k, v] of Object.entries(params.headers)) {
    if (!BLOCKED_USER_HEADERS.has(k.trim().toLowerCase())) {
      reqHeaders[k] = v;
    }
  }
  if (params.body !== undefined) {
    reqHeaders["Content-Length"] = String(Buffer.byteLength(params.body, "utf8"));
  }

  const pinnedLookup = (
    hostname: string,
    options: Parameters<typeof dns.lookup>[1],
    callback: (
      err: NodeJS.ErrnoException | null,
      address: string | Array<{ address: string; family: number }>,
      family?: number
    ) => void
  ) => {
    const opts = typeof options === "object" && options !== null ? options : {};
    const wantAll = Boolean((opts as { all?: boolean }).all);
    dns.lookup(hostname, { ...opts, all: true }, (err, records) => {
      if (err) {
        callback(err, wantAll ? [] : "", 4);
        return;
      }
      const list = Array.isArray(records) ? records : [];
      if (list.length === 0) {
        callback(
          new Error(`Blocked target host "${hostname}": DNS resolution returned no addresses.`),
          wantAll ? [] : "",
          4
        );
        return;
      }
      for (const rec of list) {
        if (isPrivateOrReservedIp(rec.address)) {
          callback(
            new Error(
              `Blocked target host "${hostname}" resolving to private/internal IP: ${rec.address}`
            ),
            wantAll ? [] : "",
            4
          );
          return;
        }
      }
      if (wantAll) {
        callback(null, list);
      } else {
        callback(null, list[0].address, list[0].family);
      }
    });
  };

  return new Promise((resolve, reject) => {
    const req = transport.request(
      parsed,
      {
        method: params.method,
        headers: reqHeaders,
        lookup: pinnedLookup as unknown as typeof dns.lookup,
        signal: AbortSignal.timeout(params.timeoutMs ?? 8000),
      },
      (res) => {
        let totalBytes = 0;
        const chunks: Buffer[] = [];
        let truncated = false;
        let settled = false;
        const finish = () => {
          if (settled) return;
          settled = true;
          const status = res.statusCode ?? 0;
          resolve({
            ok: status >= 200 && status < 300,
            status,
            text: Buffer.concat(chunks).toString("utf8"),
          });
        };
        res.on("data", (chunk: Buffer | string) => {
          const buf = typeof chunk === "string" ? Buffer.from(chunk) : chunk;
          const remaining = MAX_BODY_BYTES - totalBytes;
          if (remaining <= 0) {
            truncated = true;
            req.destroy();
            return;
          }
          if (buf.length > remaining) {
            chunks.push(buf.subarray(0, remaining));
            totalBytes = MAX_BODY_BYTES;
            truncated = true;
            req.destroy();
            return;
          }
          chunks.push(buf);
          totalBytes += buf.length;
        });
        res.on("end", finish);
        res.on("close", () => {
          if (truncated) finish();
        });
        res.on("error", (err) => {
          if (truncated) finish();
          else if (!settled) {
            settled = true;
            reject(err);
          }
        });
      }
    );
    req.on("error", (err) => {
      if ((err as NodeJS.ErrnoException)?.code === "ECONNRESET" && req.destroyed) return;
      reject(err);
    });
    if (params.body !== undefined) {
      req.write(params.body);
    }
    req.end();
  });
}
