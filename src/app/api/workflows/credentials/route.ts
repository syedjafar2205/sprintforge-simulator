import { NextResponse } from "next/server";
import { parseBoundedJson, sanitizeText } from "../../../../domain/security";
import { assertSafePublicTargetUrl } from "../../../../domain/workflows/expressions";
import type { WorkflowProviderId } from "../../../../domain/workflows/types";
import { authorizeWorkflowTenant } from "../../../../lib/workflow-auth";
import { checkDistributedRateLimit } from "../../../../repositories/auth-state";
import {
  deleteCredentialForTenant,
  listCredentialsForTenant,
  upsertCredentialForTenant,
} from "../../../../repositories/workflow-store";

const ALLOWED_PROVIDERS = new Set<WorkflowProviderId>([
  "flash_api",
  "chat_v1",
  "messages_v1",
  "local_v1",
  "http_bearer",
  "oauth2_token",
]);

export async function GET(request: Request) {
  const auth = await authorizeWorkflowTenant(request);
  if (!auth.ok) return auth.response;
  if (!(await checkDistributedRateLimit(`wf-creds-get:${auth.actorId}`, 60, 60_000))) {
    return NextResponse.json({ error: "Rate limit exceeded." }, { status: 429 });
  }

  const credentials = (await listCredentialsForTenant(auth.tenantId)).filter(
    (c) => c.provider !== "personal_ai"
  );
  return NextResponse.json({ ok: true, credentials });
}

export async function POST(request: Request) {
  const auth = await authorizeWorkflowTenant(request);
  if (!auth.ok) return auth.response;
  if (!(await checkDistributedRateLimit(`wf-creds-post:${auth.actorId}`, 30, 60_000))) {
    return NextResponse.json({ error: "Rate limit exceeded." }, { status: 429 });
  }

  const parsed = await parseBoundedJson<{
    name?: string;
    provider?: WorkflowProviderId;
    secretValue?: string;
    baseUrl?: string;
  }>(request, 32_768);
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: parsed.status });
  }

  const provider = parsed.data.provider;
  if (!provider || !ALLOWED_PROVIDERS.has(provider)) {
    return NextResponse.json({ error: "Unsupported credential provider." }, { status: 400 });
  }
  const secretValue = (parsed.data.secretValue ?? "").trim();
  if (!secretValue || secretValue.length < 4) {
    return NextResponse.json(
      { error: "API key or secret must be at least 4 characters." },
      { status: 400 }
    );
  }

  let safeBaseUrl: string | undefined;
  if (parsed.data.baseUrl && parsed.data.baseUrl.trim()) {
    const rawBaseUrl = sanitizeText(parsed.data.baseUrl, 240);
    try {
      const checked = assertSafePublicTargetUrl(rawBaseUrl);
      safeBaseUrl = checked.toString();
    } catch {
      return NextResponse.json(
        {
          error: "Invalid or unsafe credential base URL.",
        },
        { status: 400 }
      );
    }
  }

  const credential = await upsertCredentialForTenant({
    tenantId: auth.tenantId,
    createdBy: auth.actorId,
    name: sanitizeText(parsed.data.name || `${provider.toUpperCase()} Key`, 60),
    provider,
    secretValue,
    baseUrl: safeBaseUrl,
  });

  return NextResponse.json({ ok: true, credential });
}

export async function DELETE(request: Request) {
  const auth = await authorizeWorkflowTenant(request);
  if (!auth.ok) return auth.response;
  if (!(await checkDistributedRateLimit(`wf-creds-del:${auth.actorId}`, 30, 60_000))) {
    return NextResponse.json({ error: "Rate limit exceeded." }, { status: 429 });
  }

  const url = new URL(request.url);
  const credentialId = url.searchParams.get("id")?.trim() ?? "";
  if (!credentialId) {
    return NextResponse.json({ error: "Missing credential id." }, { status: 400 });
  }

  const existing = (await listCredentialsForTenant(auth.tenantId)).find(
    (c) => c.id === credentialId && c.provider !== "personal_ai"
  );
  if (!existing) {
    return NextResponse.json({ error: "Credential not found in workspace." }, { status: 404 });
  }
  const deleted = await deleteCredentialForTenant(auth.tenantId, credentialId);
  if (!deleted) {
    return NextResponse.json({ error: "Credential not found in workspace." }, { status: 404 });
  }
  return NextResponse.json({ ok: true });
}
