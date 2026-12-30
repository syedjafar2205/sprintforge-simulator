import crypto from "crypto";
import { NextResponse } from "next/server";
import { isSafeHttpsUrl } from "../../../../domain/security";
import {
  flushPendingPgWrites,
  hydrateStoreFromPostgres,
  updateSubtaskCiByPrUrl,
} from "../../../../repositories/store";

const MAX_WEBHOOK_BYTES = 262_144;
const MAX_DELIVERY_CACHE = 2_000;
const DELIVERY_TTL_MS = 24 * 60 * 60 * 1000;
const seenDeliveries = new Map<string, number>();

function isDuplicateGithubDelivery(deliveryId: string | null): boolean {
  if (!deliveryId) return false;
  const clean = deliveryId.trim().slice(0, 128);
  if (!clean) return false;
  const now = Date.now();
  if (seenDeliveries.size >= MAX_DELIVERY_CACHE) {
    for (const [k, exp] of seenDeliveries) {
      if (now > exp) seenDeliveries.delete(k);
    }
    if (seenDeliveries.size >= MAX_DELIVERY_CACHE) {
      const oldest = seenDeliveries.keys().next().value;
      if (oldest !== undefined) seenDeliveries.delete(oldest);
    }
  }
  const existing = seenDeliveries.get(clean);
  if (existing && now <= existing) return true;
  seenDeliveries.set(clean, now + DELIVERY_TTL_MS);
  return false;
}

function verifySignature(
  payload: string,
  signatureHeader: string | null,
  secret: string
): boolean {
  if (!signatureHeader || !signatureHeader.startsWith("sha256=")) {
    return false;
  }
  const expected =
    "sha256=" +
    crypto.createHmac("sha256", secret).update(payload).digest("hex");

  const expectedBuf = Buffer.from(expected, "utf8");
  const actualBuf = Buffer.from(signatureHeader, "utf8");
  if (expectedBuf.length !== actualBuf.length) return false;
  return crypto.timingSafeEqual(expectedBuf, actualBuf);
}

export async function POST(request: Request) {
  const configuredSecret = process.env.GITHUB_WEBHOOK_SECRET;
  const allowDevSecret =
    process.env.ROLELOOP_E2E_LOCAL_MAILBOX === "1" || Boolean(process.env.VITEST);
  if (!configuredSecret && (process.env.NODE_ENV === "production" || !allowDevSecret)) {
    return NextResponse.json(
      { error: "Webhook verification secret is not configured" },
      { status: 503 }
    );
  }

  const lenHeader = Number(request.headers.get("content-length") ?? "0");
  if (Number.isFinite(lenHeader) && lenHeader > MAX_WEBHOOK_BYTES) {
    return NextResponse.json(
      { error: "Webhook payload too large" },
      { status: 413 }
    );
  }

  const rawBody = await request.text();
  if (Buffer.byteLength(rawBody, "utf8") > MAX_WEBHOOK_BYTES) {
    return NextResponse.json(
      { error: "Webhook payload too large" },
      { status: 413 }
    );
  }

  const signature = request.headers.get("x-hub-signature-256");
  const secret = configuredSecret ?? "roleloop-dev-secret";

  if (!verifySignature(rawBody, signature, secret)) {
    return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
  }

  if (isDuplicateGithubDelivery(request.headers.get("x-github-delivery"))) {
    return NextResponse.json({ ok: true, duplicate: true });
  }

  let event: {
    action?: string;
    check_run?: {
      conclusion?: string | null;
      pull_requests?: Array<{ html_url?: string }>;
    };
    pull_request?: { html_url?: string };
  };
  try {
    event = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ error: "Malformed JSON payload" }, { status: 400 });
  }

  if (event.check_run) {
    const validPrUrls = (event.check_run.pull_requests ?? [])
      .map((pr) => pr.html_url)
      .filter(
        (url): url is string =>
          Boolean(url) &&
          isSafeHttpsUrl(url!) &&
          url!.toLowerCase().startsWith("https://github.com/")
      );
    if (validPrUrls.length === 0) {
      return NextResponse.json({ ok: true });
    }

    await hydrateStoreFromPostgres();

    const conclusion = event.check_run.conclusion;
    const ciStatus =
      conclusion === "success"
        ? "passed"
        : conclusion === "failure" || conclusion === "timed_out"
          ? "failed"
          : "pending";

    for (const prUrl of validPrUrls) {
      updateSubtaskCiByPrUrl(prUrl, ciStatus);
    }
    await flushPendingPgWrites();
  }

  return NextResponse.json({ ok: true });
}
