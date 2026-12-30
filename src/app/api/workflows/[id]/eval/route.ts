import { NextResponse } from "next/server";
import { parseBoundedJson } from "../../../../../domain/security";
import { ServerlessWorkflowQueueAdapter } from "../../../../../domain/workflows/engine";
import { safeJsonParse } from "../../../../../domain/workflows/expressions";
import type {
  WorkflowEvalCase,
  WorkflowNodeConfig,
  WorkflowVersionRecord,
} from "../../../../../domain/workflows/types";
import { authorizeWorkflowTenant } from "../../../../../lib/workflow-auth";
import { checkDistributedRateLimit } from "../../../../../repositories/auth-state";
import {
  getWorkflowWithActiveVersion,
  saveWorkflowRevision,
} from "../../../../../repositories/workflow-store";

interface EvalVariantInput {
  label?: string;
  systemPrompt?: string;
  model?: string;
  provider?: WorkflowNodeConfig["provider"];
}

interface EvalCaseResultItem {
  id: string;
  name: string;
  passed: boolean;
  durationMs: number;
  totalTokens: number;
  actualPreview: string;
}

interface EvalVariantSummary {
  label: string;
  passedCount: number;
  total: number;
  passRatePct: number;
  avgLatencyMs: number;
  totalTokens: number;
}

function applyVariantToVersion(
  version: WorkflowVersionRecord,
  variant?: EvalVariantInput
): WorkflowVersionRecord {
  if (!variant) return version;
  const hasPrompt = typeof variant.systemPrompt === "string" && variant.systemPrompt.trim().length > 0;
  const hasModel = typeof variant.model === "string" && variant.model.trim().length > 0;
  const hasProvider = Boolean(variant.provider);
  if (!hasPrompt && !hasModel && !hasProvider) return version;

  return {
    ...version,
    nodes: version.nodes.map((node) => {
      if (node.kind === "ai_agent") {
        return {
          ...node,
          config: {
            ...node.config,
            ...(hasPrompt ? { systemPrompt: variant.systemPrompt!.trim() } : {}),
            ...(hasModel ? { model: variant.model!.trim() } : {}),
            ...(hasProvider ? { provider: variant.provider } : {}),
          },
        };
      }
      if (node.kind === "sub_model" && (hasModel || hasProvider)) {
        return {
          ...node,
          config: {
            ...node.config,
            ...(hasModel ? { model: variant.model!.trim() } : {}),
            ...(hasProvider ? { provider: variant.provider } : {}),
          },
        };
      }
      return node;
    }),
  };
}

async function runCasesForVariant(params: {
  tenantId: string;
  workflowId: string;
  version: WorkflowVersionRecord;
  cases: WorkflowEvalCase[];
  tag: string;
  label: string;
}): Promise<{ results: EvalCaseResultItem[]; summary: EvalVariantSummary }> {
  const results: EvalCaseResultItem[] = [];
  for (const c of params.cases) {
    const start = Date.now();
    const payload = safeJsonParse<Record<string, unknown>>(c.inputJson, {});
    const runRes = await ServerlessWorkflowQueueAdapter.enqueueAndExecute({
      tenantId: params.tenantId,
      workflowId: params.workflowId,
      version: params.version,
      triggerType: `eval:${params.tag}:${c.id}`,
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
      totalTokens: runRes.run.totalTokens ?? 0,
      actualPreview: serializedOut.slice(0, 320),
    });
  }

  const total = results.length;
  const passedCount = results.filter((r) => r.passed).length;
  const totalLatency = results.reduce((acc, r) => acc + r.durationMs, 0);
  const totalTokens = results.reduce((acc, r) => acc + r.totalTokens, 0);

  return {
    results,
    summary: {
      label: params.label,
      passedCount,
      total,
      passRatePct: total > 0 ? Math.round((passedCount / total) * 100) : 0,
      avgLatencyMs: total > 0 ? Math.round(totalLatency / total) : 0,
      totalTokens,
    },
  };
}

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

  const parsed = await parseBoundedJson<{
    cases?: WorkflowEvalCase[];
    variantA?: EvalVariantInput;
    variantB?: EvalVariantInput;
  }>(request, 262_144);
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

  try {
    const versionA = applyVariantToVersion(found.version, parsed.data.variantA);
    const runA = await runCasesForVariant({
      tenantId: auth.tenantId,
      workflowId: id,
      version: versionA,
      cases,
      tag: "A",
      label: parsed.data.variantA?.label?.trim() || "Variant A (Baseline)",
    });

    let runB: { results: EvalCaseResultItem[]; summary: EvalVariantSummary } | null = null;
    if (parsed.data.variantB) {
      const versionB = applyVariantToVersion(found.version, parsed.data.variantB);
      runB = await runCasesForVariant({
        tenantId: auth.tenantId,
        workflowId: id,
        version: versionB,
        cases,
        tag: "B",
        label: parsed.data.variantB.label?.trim() || "Variant B (Challenger)",
      });
    }

    return NextResponse.json({
      ok: true,
      total: runA.summary.total,
      passedCount: runA.summary.passedCount,
      results: runA.results,
      summaryA: runA.summary,
      ...(runB ? { resultsB: runB.results, summaryB: runB.summary } : {}),
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Evaluation failed.";
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}
