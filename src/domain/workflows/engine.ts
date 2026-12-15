import crypto from "crypto";
import { saveWorkflowRunAndLogs } from "../../repositories/workflow-store";
import { runMastraWorkflowAgent } from "./agent-runtime";
import {
  assertSafePublicTargetUrl,
  evaluateConditionExpr,
  resolveExpressionOperand,
  resolveTemplateString,
  resolveTemplateValue,
  safeJsonParse,
  validateCronSchedule,
} from "./expressions";
import type {
  WorkflowGraphEdge,
  WorkflowGraphNode,
  WorkflowRunRecord,
  WorkflowStepLogRecord,
  WorkflowVersionRecord,
} from "./types";

const MAX_GRAPH_HOPS = 40;
const MAX_INLINE_DELAY_MS = 5000;

export interface WorkflowExecutionRequest {
  tenantId: string;
  workflowId: string;
  version: WorkflowVersionRecord;
  triggerType: string;
  triggerPayload: unknown;
}

export interface WorkflowExecutionResponse {
  run: WorkflowRunRecord;
  steps: WorkflowStepLogRecord[];
}

/**
 * Clean queue interface: runs serverless inline on ₹0 Vercel + Neon Postgres today,
 * and allows zero-rewrite swap to BullMQ + Redis workers when scaling dedicated infra.
 */
export interface WorkflowQueueAdapter {
  enqueueAndExecute(req: WorkflowExecutionRequest): Promise<WorkflowExecutionResponse>;
}

function findTriggerNode(nodes: WorkflowGraphNode[]): WorkflowGraphNode | null {
  return (
    nodes.find((n) => n.kind.startsWith("trigger_")) ??
    nodes[0] ??
    null
  );
}

function findNextEdges(
  node: WorkflowGraphNode,
  edges: WorkflowGraphEdge[],
  branchHandle?: string
): WorkflowGraphEdge[] {
  const outgoing = edges.filter((e) => e.source === node.id);
  if (!branchHandle) return outgoing;
  const matched = outgoing.filter(
    (e) => (e.sourceHandle || "").toLowerCase() === branchHandle.toLowerCase()
  );
  if (matched.length > 0) return matched;
  return outgoing.filter((e) => (e.sourceHandle || "").toLowerCase() === "default");
}

async function executeSingleNode(params: {
  tenantId: string;
  workflowId: string;
  node: WorkflowGraphNode;
  triggerPayload: unknown;
  prevOutput: unknown;
  context: Record<string, unknown>;
}): Promise<{ output: unknown; branchHandle?: string; tokenUsage?: WorkflowStepLogRecord["tokenUsage"] }> {
  const { tenantId, workflowId, node, triggerPayload, prevOutput, context } = params;
  const cfg = node.config ?? {};

  switch (node.kind) {
    case "trigger_manual":
    case "trigger_webhook":
    case "trigger_event": {
      const sampleFallback = safeJsonParse<Record<string, unknown>>(cfg.samplePayloadJson, {});
      const resolvedPayload =
        triggerPayload &&
        typeof triggerPayload === "object" &&
        Object.keys(triggerPayload as Record<string, unknown>).length > 0
          ? triggerPayload
          : sampleFallback;
      return {
        output: {
          ...((resolvedPayload as Record<string, unknown>) ?? {}),
          receivedAt: new Date().toISOString(),
        },
      };
    }

    case "trigger_cron": {
      const cronCheck = validateCronSchedule(cfg.cronExpression || "0 9 * * 1-5");
      if (!cronCheck.valid) {
        throw new Error(`Invalid cron expression: ${cronCheck.error}`);
      }
      return {
        output: {
          scheduledRun: true,
          cron: cfg.cronExpression,
          nextRunIso: cronCheck.nextRunIso,
          triggeredAt: new Date().toISOString(),
        },
      };
    }

    case "ai_agent": {
      const sysPrompt = resolveTemplateString(cfg.systemPrompt || "", context);
      const usrPrompt = resolveTemplateString(
        cfg.userPrompt || "Summarize {{input}}",
        context
      );
      const agentRes = await runMastraWorkflowAgent({
        tenantId,
        workflowId,
        nodeId: node.id,
        config: cfg,
        resolvedSystemPrompt: sysPrompt,
        resolvedUserPrompt: usrPrompt,
      });
      return {
        output: agentRes,
        tokenUsage: agentRes.tokenUsage,
      };
    }

    case "logic_if": {
      const matched = evaluateConditionExpr(
        cfg.conditionLeft || "",
        cfg.conditionOp || "equals",
        cfg.conditionRight || "",
        context
      );
      return {
        output: {
          passed: matched,
          branch: matched ? "true" : "false",
          left: resolveExpressionOperand(cfg.conditionLeft || "", context),
          right: resolveExpressionOperand(cfg.conditionRight || "", context),
        },
        branchHandle: matched ? "true" : "false",
      };
    }

    case "logic_switch": {
      const val = String(resolveExpressionOperand(cfg.switchExpression || "", context) ?? "");
      const cases = cfg.switchCases ?? [];
      const exactCase = cases.find((c) => c.toLowerCase() === val.toLowerCase());
      const branch = exactCase || "default";
      return {
        output: { matchedCase: branch, value: val },
        branchHandle: branch,
      };
    }

    case "logic_delay": {
      const ms = Math.max(0, Math.min(MAX_INLINE_DELAY_MS, Number(cfg.delayMs ?? 250)));
      if (ms > 0) {
        await new Promise((r) => setTimeout(r, ms));
      }
      return { output: { delayedMs: ms, input: prevOutput } };
    }

    case "logic_transform": {
      const rawObj = safeJsonParse<Record<string, unknown>>(
        cfg.transformTemplateJson,
        { mapped: prevOutput }
      );
      return { output: resolveTemplateValue(rawObj, context) };
    }

    case "action_http": {
      const targetUrl = resolveTemplateString(cfg.httpUrl || "", context);
      const safeUrl = assertSafePublicTargetUrl(targetUrl);
      const method = cfg.httpMethod ?? "GET";
      const headers = resolveTemplateValue(
        safeJsonParse<Record<string, string>>(cfg.httpHeadersJson, {
          "Content-Type": "application/json",
        }),
        context
      ) as Record<string, string>;
      const bodyRaw =
        method === "GET" || method === "DELETE"
          ? undefined
          : JSON.stringify(
              resolveTemplateValue(safeJsonParse(cfg.httpBodyJson, {}), context)
            );
      const res = await fetch(safeUrl.toString(), {
        method,
        headers,
        body: bodyRaw,
        signal: AbortSignal.timeout(8000),
      });
      const text = await res.text();
      const jsonBody = safeJsonParse<unknown>(text, null);
      if (!res.ok) {
        throw new Error(`HTTP ${res.status} from ${safeUrl.hostname}: ${text.slice(0, 200)}`);
      }
      return {
        output: {
          status: res.status,
          url: safeUrl.toString(),
          body: jsonBody ?? text.slice(0, 2000),
        },
      };
    }

    case "action_roleloop": {
      const detail = resolveTemplateString(cfg.roleloopPayload || "", context);
      return {
        output: {
          recorded: true,
          tenantId,
          action: cfg.roleloopAction ?? "save_note",
          detail,
          timestamp: new Date().toISOString(),
        },
      };
    }

    case "action_output": {
      const rawOut = safeJsonParse<Record<string, unknown>>(
        cfg.outputTemplateJson,
        { result: prevOutput }
      );
      return { output: resolveTemplateValue(rawOut, context) };
    }
  }
}

export async function executeWorkflowGraph(
  req: WorkflowExecutionRequest
): Promise<WorkflowExecutionResponse> {
  const startedAt = new Date().toISOString();
  const runId = `wfr_${crypto.randomBytes(8).toString("hex")}`;
  const { nodes, edges, settings } = req.version;

  const startNode = findTriggerNode(nodes);
  if (!startNode) {
    throw new Error("Workflow has zero nodes to execute.");
  }

  const nodeMap = new Map(nodes.map((n) => [n.id, n]));
  const stepLogs: WorkflowStepLogRecord[] = [];
  const context: Record<string, unknown> = {
    trigger: req.triggerPayload ?? {},
    input: req.triggerPayload ?? {},
  };

  let finalOutput: unknown = null;
  let runError: string | undefined;
  let totalTokens = 0;
  let estimatedCostUsd = 0;

  const queue: Array<{ nodeId: string; prevOutput: unknown }> = [
    { nodeId: startNode.id, prevOutput: req.triggerPayload ?? {} },
  ];
  const visitedCount = new Map<string, number>();
  let hops = 0;

  while (queue.length > 0 && hops < MAX_GRAPH_HOPS) {
    const item = queue.shift()!;
    const node = nodeMap.get(item.nodeId);
    if (!node) continue;

    const seen = visitedCount.get(node.id) ?? 0;
    if (seen >= 1) {
      throw new Error(`Cycle detected in workflow graph at node "${node.label}" (${node.id}).`);
    }
    visitedCount.set(node.id, seen + 1);
    hops += 1;

    context.input = item.prevOutput;
    const stepStarted = Date.now();
    const maxAttempts = Math.max(1, Math.min(3, (settings?.maxRetries ?? 0) + 1));
    let lastErr: unknown;
    let stepResult:
      | { output: unknown; branchHandle?: string; tokenUsage?: WorkflowStepLogRecord["tokenUsage"] }
      | undefined;

    for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
      try {
        stepResult = await executeSingleNode({
          tenantId: req.tenantId,
          workflowId: req.workflowId,
          node,
          triggerPayload: req.triggerPayload,
          prevOutput: item.prevOutput,
          context,
        });
        break;
      } catch (err) {
        lastErr = err;
      }
    }

    const durationMs = Math.max(1, Date.now() - stepStarted);

    if (!stepResult) {
      const msg = lastErr instanceof Error ? lastErr.message : String(lastErr ?? "Node failed");
      stepLogs.push({
        id: `wfsl_${crypto.randomBytes(8).toString("hex")}`,
        runId,
        tenantId: req.tenantId,
        nodeId: node.id,
        nodeLabel: node.label,
        nodeKind: node.kind,
        status: "error",
        attempt: maxAttempts,
        input: item.prevOutput,
        output: null,
        errorMessage: msg,
        durationMs,
        createdAt: new Date().toISOString(),
      });
      runError = `Node "${node.label}" failed: ${msg}`;
      break;
    }

    if (node.kind.startsWith("trigger_")) {
      context.trigger = stepResult.output;
    }
    context[node.id] = { output: stepResult.output };
    finalOutput = stepResult.output;

    if (stepResult.tokenUsage) {
      totalTokens += stepResult.tokenUsage.totalTokens;
      estimatedCostUsd = Number(
        (estimatedCostUsd + stepResult.tokenUsage.estimatedCostUsd).toFixed(6)
      );
    }

    stepLogs.push({
      id: `wfsl_${crypto.randomBytes(8).toString("hex")}`,
      runId,
      tenantId: req.tenantId,
      nodeId: node.id,
      nodeLabel: node.label,
      nodeKind: node.kind,
      status: "success",
      attempt: 1,
      input: item.prevOutput,
      output: stepResult.output,
      tokenUsage: stepResult.tokenUsage,
      durationMs,
      createdAt: new Date().toISOString(),
    });

    const nextEdges = findNextEdges(node, edges, stepResult.branchHandle);
    for (const edge of nextEdges) {
      queue.push({ nodeId: edge.target, prevOutput: stepResult.output });
    }
  }

  const run: WorkflowRunRecord = {
    id: runId,
    workflowId: req.workflowId,
    versionId: req.version.id,
    tenantId: req.tenantId,
    triggerType: req.triggerType,
    status: runError ? "error" : "success",
    triggerPayload: req.triggerPayload ?? {},
    finalOutput,
    totalTokens,
    estimatedCostUsd,
    startedAt,
    finishedAt: new Date().toISOString(),
    ...(runError ? { errorMessage: runError } : {}),
  };

  await saveWorkflowRunAndLogs(run, stepLogs);
  return { run, steps: stepLogs };
}

export const ServerlessWorkflowQueueAdapter: WorkflowQueueAdapter = {
  async enqueueAndExecute(req) {
    return executeWorkflowGraph(req);
  },
};
