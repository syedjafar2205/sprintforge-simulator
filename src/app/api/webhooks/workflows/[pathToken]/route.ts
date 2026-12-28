import crypto from "crypto";
import { NextResponse } from "next/server";
import { ServerlessWorkflowQueueAdapter } from "../../../../../domain/workflows/engine";
import { verifyWorkflowUiToken } from "../../../../../domain/workflows/public-ui-token";
import { checkDistributedRateLimit } from "../../../../../repositories/auth-state";
import {
  getWorkflowWithActiveVersion,
  lookupWebhookByPathToken,
  recordWebhookCaptureForWorkflow,
} from "../../../../../repositories/workflow-store";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers":
    "Content-Type, X-RoleLoop-Signature, X-RoleLoop-Timestamp, X-RoleLoop-Source, X-RoleLoop-UI-Token",
};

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

  if (method === "POST") {
    const contentLengthHeader = Number(request.headers.get("content-length") ?? "0");
    if (Number.isFinite(contentLengthHeader) && contentLengthHeader > 262_144) {
      return NextResponse.json(
        { error: "Webhook payload exceeds 256 KB limit." },
        { status: 413, headers: CORS_HEADERS }
      );
    }
  }
  const rawText = method === "POST" ? await request.text() : "";
  if (Buffer.byteLength(rawText, "utf8") > 262_144) {
    return NextResponse.json(
      { error: "Webhook payload exceeds 256 KB limit." },
      { status: 413, headers: CORS_HEADERS }
    );
  }

  // Enforce HMAC verification whenever hmacSecret is configured on the webhook,
  // except for requests bearing a cryptographically signed, short-lived server UI token
  // minted by /forms/[pathToken], /chat/[pathToken], or /api/workflows/widget/[pathToken].
  const sigHeader = request.headers.get("x-roleloop-signature")?.trim();
  const uiTokenHeader = request.headers.get("x-roleloop-ui-token")?.trim();
  const hasEnabledWebhookTrigger = loaded.version.nodes.some(
    (n) => n.kind === "trigger_webhook" && !n.disabled
  );
  const hasEnabledFormTrigger = loaded.version.nodes.some(
    (n) => n.kind === "trigger_form" && !n.disabled
  );
  const verifiedUiPurpose = verifyWorkflowUiToken(uiTokenHeader, pathToken);
  const isHostedFormCall =
    verifiedUiPurpose === "hosted-form" && hasEnabledFormTrigger;
  const isPublicChatWidgetCall =
    (verifiedUiPurpose === "public-chat" || verifiedUiPurpose === "embed-widget") &&
    (hasEnabledWebhookTrigger || hasEnabledFormTrigger);

  if (hmacSecret) {
    if (sigHeader) {
      const tsHeader = request.headers.get("x-roleloop-timestamp")?.trim();
      const tsMs = Number(tsHeader);
      if (!tsHeader || !Number.isFinite(tsMs) || Math.abs(Date.now() - tsMs) > 5 * 60_000) {
        return NextResponse.json(
          { error: "Missing or expired X-RoleLoop-Timestamp header." },
          { status: 401, headers: CORS_HEADERS }
        );
      }
      const expected = crypto
        .createHmac("sha256", hmacSecret)
        .update(`${tsHeader}.${rawText}`)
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
      const replayAllowed = await checkDistributedRateLimit(
        `wf-wh-replay:${pathToken}:${provided.slice(0, 32)}`,
        1,
        5 * 60_000
      );
      if (!replayAllowed) {
        return NextResponse.json(
          { error: "Duplicate webhook delivery rejected." },
          { status: 409, headers: CORS_HEADERS }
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
