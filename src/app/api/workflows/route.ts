import { NextResponse } from "next/server";
import { parseBoundedJson, sanitizeText } from "../../../domain/security";
import {
  WORKFLOW_NODE_PALETTE,
  WORKFLOW_STARTER_TEMPLATES,
} from "../../../domain/workflows/templates";
import type { WorkflowGraphEdge, WorkflowGraphNode } from "../../../domain/workflows/types";
import { authorizeWorkflowTenant } from "../../../lib/workflow-auth";
import { checkDistributedRateLimit } from "../../../repositories/auth-state";
import {
  createWorkflowForTenant,
  getWorkflowWithActiveVersion,
  listWorkflowsForTenant,
} from "../../../repositories/workflow-store";

export async function GET(request: Request) {
  const auth = await authorizeWorkflowTenant(request);
  if (!auth.ok) return auth.response;

  let workflows = await listWorkflowsForTenant(auth.tenantId);

  // Auto-seed starter AI Workflow on first visit for Pro / Org users so canvas isn't blank
  if (workflows.length === 0) {
    const starter = WORKFLOW_STARTER_TEMPLATES[0];
    if (starter) {
      const created = await createWorkflowForTenant({
        tenantId: auth.tenantId,
        createdBy: auth.actorId,
        name: starter.name,
        description: starter.description,
        tags: starter.tags,
        nodes: starter.nodes,
        edges: starter.edges,
      });
      workflows = [created.workflow];
    }
  }

  const active = workflows[0]
    ? await getWorkflowWithActiveVersion(auth.tenantId, workflows[0].id)
    : null;

  return NextResponse.json({
    ok: true,
    tenantId: auth.tenantId,
    workflows,
    activeWorkflow: active?.workflow ?? null,
    activeVersion: active?.version ?? null,
    palette: WORKFLOW_NODE_PALETTE,
    templates: WORKFLOW_STARTER_TEMPLATES,
  });
}

export async function POST(request: Request) {
  const auth = await authorizeWorkflowTenant(request);
  if (!auth.ok) return auth.response;

  const allowed = await checkDistributedRateLimit(
    `wf-create:${auth.tenantId}:${auth.actorId}`,
    40,
    60_000
  );
  if (!allowed) {
    return NextResponse.json({ error: "Too many requests. Wait a minute." }, { status: 429 });
  }

  const parsed = await parseBoundedJson<{
    name?: string;
    description?: string;
    templateId?: string;
    nodes?: WorkflowGraphNode[];
    edges?: WorkflowGraphEdge[];
  }>(request, 524_288);
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: parsed.status });
  }

  const tpl = parsed.data.templateId
    ? WORKFLOW_STARTER_TEMPLATES.find((t) => t.id === parsed.data.templateId)
    : undefined;

  const nodes = Array.isArray(parsed.data.nodes) && parsed.data.nodes.length > 0
    ? parsed.data.nodes
    : tpl?.nodes ?? WORKFLOW_STARTER_TEMPLATES[0].nodes;
  const edges = Array.isArray(parsed.data.edges)
    ? parsed.data.edges
    : tpl?.edges ?? WORKFLOW_STARTER_TEMPLATES[0].edges;

  const created = await createWorkflowForTenant({
    tenantId: auth.tenantId,
    createdBy: auth.actorId,
    name: sanitizeText(parsed.data.name || tpl?.name || "New AI Workflow", 80),
    description: sanitizeText(parsed.data.description || tpl?.description || "", 240),
    tags: tpl?.tags,
    nodes,
    edges,
  });

  return NextResponse.json({
    ok: true,
    workflow: created.workflow,
    version: created.version,
  });
}
