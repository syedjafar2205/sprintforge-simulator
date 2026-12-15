import { NextResponse } from "next/server";
import { parseBoundedJson } from "../../../../../domain/security";
import { ServerlessWorkflowQueueAdapter } from "../../../../../domain/workflows/engine";
import { safeJsonParse } from "../../../../../domain/workflows/expressions";
import type { WorkflowEvalCase } from "../../../../../domain/workflows/types";
import { authorizeWorkflowTenant } from "../../../../../lib/workflow-auth";
import { checkDistributedRateLimit } from "../../../../../repositories/auth-state";
import {
  getWorkflowWithActiveVersion,
  saveWorkflowRevision,
} from "../../../../../repositories/workflow-store";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await authorizeWorkflowTenant(request);
  if (!auth.ok) return auth.response;

  const allowed = await checkDistributedRateLimit(
    `wf-eval:${auth.tenantId}:${auth.actorId}`,
    15,
    60_000
  );
  if (!allowed) {
    return NextResponse.json({ error: "Evaluation rate limit exceeded." }, { status: 429 });
  }

  const { id } = await context.params;
  const found = await getWorkflowWithActiveVersion(auth.tenantId, id);
  if (!found) {
    return NextResponse.json({ error: "Workflow not found in your workspace." }, { status: 404 });
  }

  const parsed = await parseBoundedJson<{ cases?: WorkflowEvalCase[] }>(request, 262_144);
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: parsed.status });
  }

  const cases = Array.isArray(parsed.data.cases) ? parsed.data.cases.slice(0, 15) : [];
  await saveWorkflowRevision({
    tenantId: auth.tenantId,
    workflowId: id,
    settings: {
      ...found.version.settings,
      evaluations: cases,
    },
  });

  const results: Array<{
    id: string;
    name: string;
    passed: boolean;
    durationMs: number;
    actualPreview: string;
  }> = [];

  for (const c of cases) {
    const start = Date.now();
    const payload = safeJsonParse<Record<string, unknown>>(c.inputJson, {});
    const runRes = await ServerlessWorkflowQueueAdapter.enqueueAndExecute({
      tenantId: auth.tenantId,
      workflowId: id,
      version: found.version,
      triggerType: `eval:${c.id}`,
      triggerPayload: payload,
    });
    const serializedOut = JSON.stringify(runRes.run.finalOutput ?? "");
    const needle = (c.expectedContains || "").trim().toLowerCase();
    const passed =
      runRes.run.status === "success" &&
      (!needle || serializedOut.toLowerCase().includes(needle));
    results.push({
      id: c.id,
      name: c.name || c.id,
      passed,
      durationMs: Math.max(1, Date.now() - start),
      actualPreview: serializedOut.slice(0, 320),
    });
  }

  const passedCount = results.filter((r) => r.passed).length;
  return NextResponse.json({
    ok: true,
    total: results.length,
    passedCount,
    results,
  });
}
