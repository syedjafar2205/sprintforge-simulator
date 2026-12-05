import crypto from "crypto";
import { NextResponse } from "next/server";
import {
  hydrateStoreFromPostgres,
  updateSubtaskCiByPrUrl,
} from "../../../../repositories/store";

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
  await hydrateStoreFromPostgres();
  const rawBody = await request.text();
  const signature = request.headers.get("x-hub-signature-256");
  const configuredSecret = process.env.GITHUB_WEBHOOK_SECRET;
  if (process.env.NODE_ENV === "production" && !configuredSecret) {
    return NextResponse.json(
      { error: "Webhook verification secret is not configured" },
      { status: 503 }
    );
  }
  const secret = configuredSecret ?? "sprintforge-dev-secret";

  if (!verifySignature(rawBody, signature, secret)) {
    return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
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
    const conclusion = event.check_run.conclusion;
    const ciStatus =
      conclusion === "success"
        ? "passed"
        : conclusion === "failure" || conclusion === "timed_out"
          ? "failed"
          : "pending";

    for (const pr of event.check_run.pull_requests ?? []) {
      if (pr.html_url) {
        updateSubtaskCiByPrUrl(pr.html_url, ciStatus);
      }
    }
  }

  return NextResponse.json({ ok: true });
}
