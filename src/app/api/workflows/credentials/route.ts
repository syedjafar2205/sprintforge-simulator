import { NextResponse } from "next/server";
import { parseBoundedJson, sanitizeText } from "../../../../domain/security";
import type { WorkflowProviderId } from "../../../../domain/workflows/types";
import { authorizeWorkflowTenant } from "../../../../lib/workflow-auth";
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

  const credentials = await listCredentialsForTenant(auth.tenantId);
  return NextResponse.json({ ok: true, credentials });
}

export async function POST(request: Request) {
  const auth = await authorizeWorkflowTenant(request);
  if (!auth.ok) return auth.response;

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

  const credential = await upsertCredentialForTenant({
    tenantId: auth.tenantId,
    createdBy: auth.actorId,
    name: sanitizeText(parsed.data.name || `${provider.toUpperCase()} Key`, 60),
    provider,
    secretValue,
    baseUrl: parsed.data.baseUrl ? sanitizeText(parsed.data.baseUrl, 240) : undefined,
  });

  return NextResponse.json({ ok: true, credential });
}

export async function DELETE(request: Request) {
  const auth = await authorizeWorkflowTenant(request);
  if (!auth.ok) return auth.response;

  const url = new URL(request.url);
  const credentialId = url.searchParams.get("id")?.trim() ?? "";
  if (!credentialId) {
    return NextResponse.json({ error: "Missing credential id." }, { status: 400 });
  }

  const deleted = await deleteCredentialForTenant(auth.tenantId, credentialId);
  if (!deleted) {
    return NextResponse.json({ error: "Credential not found in workspace." }, { status: 404 });
  }
  return NextResponse.json({ ok: true });
}
