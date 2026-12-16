import { NextResponse } from "next/server";
import { parseBoundedJson, sanitizeText } from "../../../../../../../domain/security";
import { resumeWorkflowRunAfterApproval } from "../../../../../../../domain/workflows/engine";
import { authorizeWorkflowTenant } from "../../../../../../../lib/workflow-auth";
import { getWorkflowRunForTenant } from "../../../../../../../repositories/workflow-store";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string; runId: string }> }
) {
  const auth = await authorizeWorkflowTenant(request);
  if (!auth.ok) return auth.response;

  const { id, runId } = await context.params;
  const existing = await getWorkflowRunForTenant(auth.tenantId, id, runId);
  if (!existing) {
    return NextResponse.json(
      { error: "Workflow run not found in your workspace." },
      { status: 404 }
    );
  }

  if (existing.run.status !== "awaiting_approval") {
    return NextResponse.json(
      { error: "This workflow run is not awaiting approval." },
      { status: 409 }
    );
  }

  const parsed = await parseBoundedJson<{
    decision?: "approve" | "reject";
    note?: string;
  }>(request, 16_384);
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: parsed.status });
  }

  const decision = parsed.data.decision;
  if (decision !== "approve" && decision !== "reject") {
    return NextResponse.json(
      { error: 'Decision must be "approve" or "reject".' },
      { status: 400 }
    );
  }

  const note =
    typeof parsed.data.note === "string" ? sanitizeText(parsed.data.note, 300) : undefined;

  const result = await resumeWorkflowRunAfterApproval({
    tenantId: auth.tenantId,
    workflowId: id,
    runId,
    decision,
    note,
    actorId: auth.actorId,
  });

  return NextResponse.json({
    ok: true,
    ...result,
  });
}
