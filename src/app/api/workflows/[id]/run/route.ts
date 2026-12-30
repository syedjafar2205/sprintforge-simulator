import { NextResponse } from "next/server";
import { parseBoundedJson } from "../../../../../domain/security";
import { ServerlessWorkflowQueueAdapter } from "../../../../../domain/workflows/engine";
import { authorizeWorkflowTenant } from "../../../../../lib/workflow-auth";
import { checkDistributedRateLimit } from "../../../../../repositories/auth-state";
import {
  getWorkflowWithActiveVersion,
  listWorkflowRunsForTenant,
} from "../../../../../repositories/workflow-store";

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await authorizeWorkflowTenant(request);
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const found = await getWorkflowWithActiveVersion(auth.tenantId, id);
  if (!found) {
    return NextResponse.json({ error: "Workflow not found in your workspace." }, { status: 404 });
  }

  const runs = await listWorkflowRunsForTenant(auth.tenantId, id);
  return NextResponse.json({ ok: true, runs });
}

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await authorizeWorkflowTenant(request);
  if (!auth.ok) return auth.response;

  const allowed = await checkDistributedRateLimit(
    `wf-run:${auth.tenantId}:${auth.actorId}`,
    30,
    60_000
  );
  if (!allowed) {
    return NextResponse.json({ error: "Execution rate limit exceeded." }, { status: 429 });
  }

  const { id } = await context.params;
  const found = await getWorkflowWithActiveVersion(auth.tenantId, id);
  if (!found) {
    return NextResponse.json({ error: "Workflow not found in your workspace." }, { status: 404 });
  }

  const parsed = await parseBoundedJson<{
    triggerPayload?: unknown;
    targetNodeId?: string;
  }>(request, 262_144);
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: parsed.status });
  }

  try {
    const result = await ServerlessWorkflowQueueAdapter.enqueueAndExecute({
      tenantId: auth.tenantId,
      workflowId: id,
      version: found.version,
      triggerType: parsed.data.targetNodeId ? "step_test" : "manual_test",
      triggerPayload: parsed.data.triggerPayload ?? {},
      ...(parsed.data.targetNodeId ? { targetNodeId: parsed.data.targetNodeId } : {}),
    });

    return NextResponse.json({ ok: true, ...result });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Workflow execution failed.";
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}
