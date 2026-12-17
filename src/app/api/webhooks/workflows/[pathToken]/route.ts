import crypto from "crypto";
import { NextResponse } from "next/server";
import { ServerlessWorkflowQueueAdapter } from "../../../../../domain/workflows/engine";
import { checkDistributedRateLimit } from "../../../../../repositories/auth-state";
import {
  getWorkflowWithActiveVersion,
  lookupWebhookByPathToken,
  recordWebhookCaptureForWorkflow,
} from "../../../../../repositories/workflow-store";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, X-RoleLoop-Signature, X-RoleLoop-Source",
};

function isSameOriginRequest(request: Request): boolean {
  const secFetchSite = request.headers.get("sec-fetch-site")?.trim().toLowerCase();
  if (secFetchSite === "same-origin") {
    return true;
  }

  let reqHost = "";
  try {
    const reqUrl = new URL(request.url);
    reqHost = (
      request.headers.get("x-forwarded-host")?.split(",")[0]?.trim() ||
      request.headers.get("host")?.trim() ||
      reqUrl.host
    ).toLowerCase();
  } catch {
    return false;
  }
  if (!reqHost) return false;

  const origin = request.headers.get("origin")?.trim();
  if (origin) {
    try {
      return new URL(origin).host.toLowerCase() === reqHost;
    } catch {
      return false;
    }
  }

  const referer = request.headers.get("referer")?.trim();
  if (referer) {
    try {
      return new URL(referer).host.toLowerCase() === reqHost;
    } catch {
      return false;
    }
  }

  return false;
}

async function handleIncomingWebhook(
  request: Request,
  pathToken: string,
  method: "GET" | "POST"
) {
  const lookup = await lookupWebhookByPathToken(pathToken);
  if (!lookup) {
    return NextResponse.json({ error: "Webhook not found or inactive." }, { status: 404 });
  }

  const { stored, hmacSecret } = lookup;
  const allowed = await checkDistributedRateLimit(
    `wf-webhook:${stored.tenantId}:${stored.id}`,
    60,
    60_000
  );
  if (!allowed) {
    return NextResponse.json({ error: "Webhook rate limit exceeded." }, { status: 429 });
  }

  const loaded = await getWorkflowWithActiveVersion(stored.tenantId, stored.workflowId);
  if (!loaded || loaded.workflow.status !== "published") {
    return NextResponse.json(
      { error: "Target workflow must be Published before accepting live webhook traffic." },
      { status: 409 }
    );
  }

  const rawText = method === "POST" ? await request.text() : "";
  if (rawText.length > 262_144) {
    return NextResponse.json({ error: "Webhook payload exceeds 256 KB limit." }, { status: 413 });
  }

  // Enforce HMAC verification whenever hmacSecret is configured on the webhook,
  // except for legitimate same-origin public hosted-form / live-chat / embed-widget UI submissions
  // targeting a workflow with an enabled trigger_webhook or trigger_form node.
  const sigHeader = request.headers.get("x-roleloop-signature")?.trim();
  const sourceHeader = request.headers.get("x-roleloop-source")?.trim().toLowerCase() ?? "";
  const hasEnabledWebhookTrigger = loaded.version.nodes.some(
    (n) => n.kind === "trigger_webhook" && !n.disabled
  );
  const hasEnabledFormTrigger = loaded.version.nodes.some(
    (n) => n.kind === "trigger_form" && !n.disabled
  );
  const sameOrigin = isSameOriginRequest(request);
  const isHostedFormCall =
    sourceHeader === "hosted-form" && hasEnabledFormTrigger && sameOrigin;
  const isPublicChatWidgetCall =
    (sourceHeader === "public-chat" || sourceHeader === "embed-widget") &&
    (hasEnabledWebhookTrigger || hasEnabledFormTrigger) &&
    sameOrigin;

  if (hmacSecret) {
    if (sigHeader) {
      const expected = crypto
        .createHmac("sha256", hmacSecret)
        .update(rawText)
        .digest("hex");
      const provided = sigHeader.replace(/^sha256=/i, "");
      const a = Buffer.from(expected, "utf8");
      const b = Buffer.from(provided, "utf8");
      if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
        return NextResponse.json(
          { error: "Invalid webhook HMAC signature." },
          { status: 401, headers: CORS_HEADERS }
        );
      }
    } else if (!isHostedFormCall && !isPublicChatWidgetCall) {
      return NextResponse.json(
        { error: "Missing required X-RoleLoop-Signature header." },
        { status: 401, headers: CORS_HEADERS }
      );
    }
  }

  let bodyObj: unknown = {};
  const contentType = request.headers.get("content-type")?.toLowerCase() ?? "";
  if (rawText.trim()) {
    if (contentType.includes("application/x-www-form-urlencoded")) {
      bodyObj = Object.fromEntries(new URLSearchParams(rawText).entries());
    } else {
      try {
        bodyObj = JSON.parse(rawText);
      } catch {
        bodyObj = { raw: rawText };
      }
    }
  }

  const url = new URL(request.url);
  const queryObj = Object.fromEntries(url.searchParams.entries());
  const triggerPayload = {
    method,
    query: queryObj,
    body: bodyObj,
    message:
      typeof (bodyObj as { message?: unknown })?.message === "string"
        ? (bodyObj as { message: string }).message
        : JSON.stringify(bodyObj),
  };

  await recordWebhookCaptureForWorkflow(stored.tenantId, stored.workflowId, triggerPayload);

  const result = await ServerlessWorkflowQueueAdapter.enqueueAndExecute({
    tenantId: stored.tenantId,
    workflowId: stored.workflowId,
    version: loaded.version,
    triggerType: "webhook",
    triggerPayload,
  });

  const agentStep = result.steps.find((s) => s.nodeKind === "ai_agent");

  return NextResponse.json(
    {
      ok: result.run.status === "success",
      runId: result.run.id,
      status: result.run.status,
      output: result.run.finalOutput,
      agentOutput: agentStep?.output ?? null,
      totalTokens: result.run.totalTokens,
    },
    { headers: CORS_HEADERS }
  );
}

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS });
}

export async function POST(
  request: Request,
  context: { params: Promise<{ pathToken: string }> }
) {
  const { pathToken } = await context.params;
  return handleIncomingWebhook(request, pathToken, "POST");
}

export async function GET(
  request: Request,
  context: { params: Promise<{ pathToken: string }> }
) {
  const { pathToken } = await context.params;
  return handleIncomingWebhook(request, pathToken, "GET");
}
