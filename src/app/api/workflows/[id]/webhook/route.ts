import { NextResponse } from "next/server";
import { parseBoundedJson } from "../../../../../domain/security";
import { authorizeWorkflowTenant } from "../../../../../lib/workflow-auth";
import { getOrCreateWebhookForWorkflow } from "../../../../../repositories/workflow-store";

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await authorizeWorkflowTenant(request);
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const info = await getOrCreateWebhookForWorkflow(auth.tenantId, id, false);
  if (!info) {
    return NextResponse.json({ error: "Workflow not found in your workspace." }, { status: 404 });
  }
  return NextResponse.json({ ok: true, ...info });
}

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await authorizeWorkflowTenant(request);
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const parsed = await parseBoundedJson<{ rotate?: boolean }>(request, 16_384);
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: parsed.status });
  }

  const info = await getOrCreateWebhookForWorkflow(
    auth.tenantId,
    id,
    Boolean(parsed.data.rotate)
  );
  if (!info) {
    return NextResponse.json({ error: "Workflow not found in your workspace." }, { status: 404 });
  }
  return NextResponse.json({ ok: true, ...info });
}
