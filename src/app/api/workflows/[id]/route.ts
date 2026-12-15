import { NextResponse } from "next/server";
import { parseBoundedJson, sanitizeText } from "../../../../domain/security";
import type {
  WorkflowGraphEdge,
  WorkflowGraphNode,
  WorkflowSettings,
  WorkflowStatus,
} from "../../../../domain/workflows/types";
import { authorizeWorkflowTenant } from "../../../../lib/workflow-auth";
import {
  deleteWorkflowForTenant,
  getWorkflowWithActiveVersion,
  saveWorkflowRevision,
} from "../../../../repositories/workflow-store";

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
  return NextResponse.json({ ok: true, ...found });
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await authorizeWorkflowTenant(request);
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const parsed = await parseBoundedJson<{
    name?: string;
    description?: string;
    tags?: string[];
    status?: WorkflowStatus;
    nodes?: WorkflowGraphNode[];
    edges?: WorkflowGraphEdge[];
    settings?: WorkflowSettings;
  }>(request, 524_288);
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: parsed.status });
  }

  const saved = await saveWorkflowRevision({
    tenantId: auth.tenantId,
    workflowId: id,
    name: parsed.data.name !== undefined ? sanitizeText(parsed.data.name, 80) : undefined,
    description:
      parsed.data.description !== undefined
        ? sanitizeText(parsed.data.description, 240)
        : undefined,
    tags: Array.isArray(parsed.data.tags)
      ? parsed.data.tags.map((t) => sanitizeText(String(t), 24)).filter(Boolean)
      : undefined,
    status: parsed.data.status,
    nodes: Array.isArray(parsed.data.nodes) ? parsed.data.nodes : undefined,
    edges: Array.isArray(parsed.data.edges) ? parsed.data.edges : undefined,
    settings: parsed.data.settings,
  });
  if (!saved) {
    return NextResponse.json({ error: "Workflow not found in your workspace." }, { status: 404 });
  }
  return NextResponse.json({ ok: true, ...saved });
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await authorizeWorkflowTenant(request);
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const deleted = await deleteWorkflowForTenant(auth.tenantId, id);
  if (!deleted) {
    return NextResponse.json({ error: "Workflow not found in your workspace." }, { status: 404 });
  }
  return NextResponse.json({ ok: true });
}
