import crypto from "crypto";
import { CronExpressionParser } from "cron-parser";
import { sendRoleLoopEmail } from "../email";
import { checkDistributedRateLimit } from "../../repositories/auth-state";
import {
  claimCronExecutionSlot,
  getWorkflowWithActiveVersion,
  listPublishedWorkflowsWithVersion,
  resolveCredentialAuthHeader,
  saveWorkflowRunAndLogs,
} from "../../repositories/workflow-store";
import { runWorkflowAgent, type AttachedMcpEndpoint } from "./agent-runtime";
import { executeSandboxedTransformCode } from "./code-sandbox";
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
  WorkflowNodeConfig,
  WorkflowRunRecord,
  WorkflowStepLogRecord,
  WorkflowVersionRecord,
} from "./types";

const MAX_GRAPH_HOPS = 40;
const MAX_INLINE_DELAY_MS = 5000;
const MAX_SUBWORKFLOW_DEPTH = 3;
const MAX_LOOP_ITEMS = 25;

export interface WorkflowExecutionRequest {
  tenantId: string;
  workflowId: string;
  version: WorkflowVersionRecord;
  triggerType: string;
  triggerPayload: unknown;
  /** Execute a single step in isolation */
  targetNodeId?: string;
  /** Recursion depth for action_subworkflow */
  depth?: number;
}

export interface WorkflowExecutionResponse {
  run: WorkflowRunRecord;
  steps: WorkflowStepLogRecord[];
}

export interface WorkflowQueueAdapter {
  enqueueAndExecute(req: WorkflowExecutionRequest): Promise<WorkflowExecutionResponse>;
}

function isNonExecutableMetaNode(kind: WorkflowGraphNode["kind"]): boolean {
  return (
    kind === "sticky_note" ||
    kind === "sub_model" ||
    kind === "sub_memory" ||
    kind === "sub_tool" ||
    kind === "sub_mcp"
  );
}

function isSubNodeEdge(edge: WorkflowGraphEdge, nodeMap: Map<string, WorkflowGraphNode>): boolean {
  const src = nodeMap.get(edge.source);
  const tgt = nodeMap.get(edge.target);
  if (src && isNonExecutableMetaNode(src.kind)) return true;
  if (tgt && isNonExecutableMetaNode(tgt.kind)) return true;
  if (
    edge.targetHandle === "sub_model" ||
    edge.targetHandle === "sub_memory" ||
    edge.targetHandle === "sub_tool" ||
    edge.targetHandle === "sub_mcp"
  ) {
    return true;
  }
  return false;
}

function findTriggerNode(nodes: WorkflowGraphNode[]): WorkflowGraphNode | null {
  const executable = nodes.filter((n) => !isNonExecutableMetaNode(n.kind));
  return executable.find((n) => n.kind.startsWith("trigger_")) ?? executable[0] ?? null;
}

function findNextEdges(
  node: WorkflowGraphNode,
  edges: WorkflowGraphEdge[],
  nodeMap: Map<string, WorkflowGraphNode>,
  branchHandle?: string
): WorkflowGraphEdge[] {
  const outgoing = edges.filter((e) => e.source === node.id && !isSubNodeEdge(e, nodeMap));
  if (!branchHandle) return outgoing;
  const matched = outgoing.filter(
    (e) => (e.sourceHandle || "").toLowerCase() === branchHandle.toLowerCase()
  );
  if (matched.length > 0) return matched;
  return outgoing.filter((e) => (e.sourceHandle || "").toLowerCase() === "default");
}

function mergeConnectedSubNodeConfig(
  agentNode: WorkflowGraphNode,
  nodes: WorkflowGraphNode[],
  edges: WorkflowGraphEdge[]
): { config: WorkflowNodeConfig; mcpEndpoints: AttachedMcpEndpoint[] } {
  const nodeMap = new Map(nodes.map((n) => [n.id, n]));
  const merged: WorkflowNodeConfig = { ...agentNode.config };
  const attachedTools = new Set<"http_request" | "roleloop_action">(
    agentNode.config.enabledTools ?? []
  );
  const mcpEndpoints: AttachedMcpEndpoint[] = [];

  for (const edge of edges) {
    if (edge.target !== agentNode.id) continue;
    const sub = nodeMap.get(edge.source);
    if (!sub || sub.disabled) continue;

    if (sub.kind === "sub_model") {
      const hasExplicitAgentModel =
        Boolean(agentNode.config?.model?.trim()) &&
        !agentNode.config!.model!.trim().startsWith("roleloop-");
      if (sub.config.provider && !hasExplicitAgentModel) merged.provider = sub.config.provider;
      if (sub.config.model && !hasExplicitAgentModel) merged.model = sub.config.model;
      if (sub.config.credentialId && !agentNode.config?.credentialId) {
        merged.credentialId = sub.config.credentialId;
      }
      if (typeof sub.config.temperature === "number" && agentNode.config?.temperature === undefined) {
        merged.temperature = sub.config.temperature;
      }
    } else if (sub.kind === "sub_memory") {
      merged.memoryEnabled = true;
      if (sub.config.memoryKey) merged.memoryKey = sub.config.memoryKey;
      if (typeof sub.config.memoryWindow === "number") {
        merged.memoryWindow = sub.config.memoryWindow;
      }
    } else if (sub.kind === "sub_tool") {
      attachedTools.add(sub.config.toolSubKind ?? "roleloop_action");
    } else if (sub.kind === "sub_mcp" && sub.config.mcpServerUrl?.trim()) {
      mcpEndpoints.push({
        serverUrl: sub.config.mcpServerUrl.trim(),
        credentialId: sub.config.mcpCredentialId,
      });
    }
  }

  merged.enabledTools = Array.from(attachedTools);
  return { config: merged, mcpEndpoints };
}

async function executeSingleNode(params: {
  tenantId: string;
  workflowId: string;
  node: WorkflowGraphNode;
  allNodes: WorkflowGraphNode[];
  allEdges: WorkflowGraphEdge[];
  triggerPayload: unknown;
  prevOutput: unknown;
  context: Record<string, unknown>;
  upstreamBranchOutputs: unknown[];
  depth: number;
}): Promise<{
  output: unknown;
  branchHandle?: string;
  tokenUsage?: WorkflowStepLogRecord["tokenUsage"];
}> {
  const {
    tenantId,
    workflowId,
    node,
    allNodes,
    allEdges,
    triggerPayload,
    prevOutput,
    context,
    upstreamBranchOutputs,
    depth,
  } = params;

  if (node.pinnedDataJson && node.pinnedDataJson.trim()) {
    return {
      output: safeJsonParse<unknown>(node.pinnedDataJson, prevOutput),
    };
  }

  const cfg = node.config ?? {};

  switch (node.kind) {
    case "trigger_manual":
    case "trigger_webhook":
    case "trigger_event":
    case "trigger_form": {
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
      const merged = mergeConnectedSubNodeConfig(node, allNodes, allEdges);
      const sysPrompt = resolveTemplateString(merged.config.systemPrompt || "", context);
      const usrPrompt = resolveTemplateString(
        merged.config.userPrompt || "Summarize {{input}}",
        context
      );
      const resolvedMemExpr = merged.config.memoryKey
        ? resolveTemplateString(merged.config.memoryKey, context).trim()
        : "";
      const triggerBody = (context.trigger as { body?: { chatSessionId?: unknown } } | undefined)
        ?.body;
      const chatSid =
        typeof triggerBody?.chatSessionId === "string" ? triggerBody.chatSessionId.trim() : "";
      const effectiveMemoryKey =
        resolvedMemExpr && resolvedMemExpr !== merged.config.memoryKey
          ? resolvedMemExpr
          : chatSid
            ? `${resolvedMemExpr || node.id}:${chatSid}`
            : resolvedMemExpr || merged.config.memoryKey;
      const agentRes = await runWorkflowAgent({
        tenantId,
        workflowId,
        nodeId: node.id,
        config: {
          ...merged.config,
          memoryKey: effectiveMemoryKey,
          ...(chatSid ? { memoryEnabled: true } : {}),
        },
        mcpEndpoints: merged.mcpEndpoints,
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
      const rawObj = safeJsonParse<Record<string, unknown>>(cfg.transformTemplateJson, {
        mapped: prevOutput,
      });
      return { output: resolveTemplateValue(rawObj, context) };
    }

    case "logic_code": {
      const result = executeSandboxedTransformCode({
        codeScript: cfg.codeScript || "return { ...$input, transformed: true };",
        input: prevOutput,
        trigger: triggerPayload,
        context,
      });
      return { output: result ?? {} };
    }

    case "logic_loop": {
      const resolvedList = resolveExpressionOperand(cfg.loopItemsExpr || "{{input}}", context);
      const rawArray = Array.isArray(resolvedList)
        ? resolvedList
        : resolvedList && typeof resolvedList === "object"
          ? Object.entries(resolvedList as Record<string, unknown>).map(([key, value]) => ({
              key,
              value,
            }))
          : resolvedList !== undefined
            ? [resolvedList]
            : [];
      const cap = Math.max(1, Math.min(MAX_LOOP_ITEMS, Number(cfg.loopMaxItems ?? 10)));
      const sliced = rawArray.slice(0, cap).map((item, index) => ({ index, item }));
      return {
        output: {
          count: sliced.length,
          truncated: rawArray.length > cap,
          items: sliced,
        },
      };
    }

    case "logic_merge": {
      const branches = upstreamBranchOutputs.length > 0 ? upstreamBranchOutputs : [prevOutput];
      if (cfg.mergeMode === "append") {
        return {
          output: {
            count: branches.length,
            items: branches,
          },
        };
      }
      const combined: Record<string, unknown> = {};
      for (const entry of branches) {
        if (entry && typeof entry === "object" && !Array.isArray(entry)) {
          Object.assign(combined, entry);
        }
      }
      return {
        output: {
          ...combined,
          _mergedBranches: branches.length,
        },
      };
    }

    case "action_http":
    case "action_connector": {
      const targetUrl = resolveTemplateString(cfg.httpUrl || "", context);
      const safeUrl = assertSafePublicTargetUrl(targetUrl);
      const method = cfg.httpMethod ?? "POST";
      const parsedHeaders = resolveTemplateValue(
        safeJsonParse<Record<string, string>>(cfg.httpHeadersJson, {
          "Content-Type": "application/json",
        }),
        context
      ) as Record<string, string>;

      const vaultAuth = await resolveCredentialAuthHeader(tenantId, cfg.httpCredentialId);
      const headers: Record<string, string> = {
        ...parsedHeaders,
        ...(vaultAuth && !parsedHeaders.Authorization && !parsedHeaders.authorization
          ? { Authorization: vaultAuth }
          : {}),
      };

      const bodyRaw =
        method === "GET" || method === "DELETE"
          ? undefined
          : JSON.stringify(resolveTemplateValue(safeJsonParse(cfg.httpBodyJson, {}), context));

      // Built-in RoleLoop sandbox echo for legacy template health/webhook sink placeholders
      if (
        (safeUrl.hostname === "api.roleloop.in" || safeUrl.hostname === "www.roleloop.in") &&
        safeUrl.pathname === "/api/health" &&
        method !== "GET"
      ) {
        return {
          output: {
            status: 200,
            ok: true,
            simulatedSink: true,
            method,
            preset: cfg.connectorPreset,
            url: safeUrl.toString(),
            body: bodyRaw ? safeJsonParse<unknown>(bodyRaw, {}) : null,
          },
        };
      }

      const fetchUrl =
        safeUrl.hostname === "api.roleloop.in"
          ? safeUrl.toString().replace("https://api.roleloop.in", "https://www.roleloop.in")
          : safeUrl.toString();

      const res = await fetch(fetchUrl, {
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
          preset: cfg.connectorPreset,
          url: safeUrl.toString(),
          body: jsonBody ?? text.slice(0, 2000),
        },
      };
    }

    case "action_email": {
      const allowed = await checkDistributedRateLimit(`wf-email:${tenantId}`, 15, 3_600_000);
      if (!allowed) {
        throw new Error("Hourly workflow email limit reached for this tenant.");
      }
      const to = resolveTemplateString(cfg.emailTo || "", context).trim();
      const subject = resolveTemplateString(
        cfg.emailSubject || "RoleLoop Workflow Notification",
        context
      ).trim();
      const textBody = resolveTemplateString(cfg.emailBody || "", context);
      const sendRes = await sendRoleLoopEmail({
        to,
        subject,
        heading: subject,
        text: textBody,
      });
      return {
        output: {
          to,
          subject,
          sent: sendRes.sent,
          provider: sendRes.provider,
          note: sendRes.sent ? "Delivered cleanly" : sendRes.reason ?? "SMTP/Resend not configured",
        },
      };
    }

    case "action_subworkflow": {
      if (depth >= MAX_SUBWORKFLOW_DEPTH) {
        throw new Error(`Sub-workflow recursion depth exceeded max limit (${MAX_SUBWORKFLOW_DEPTH}).`);
      }
      const targetWfId = (cfg.subWorkflowId || "").trim();
      if (!targetWfId || targetWfId === workflowId) {
        throw new Error("Select a different valid workflow in this workspace to invoke.");
      }
      const loaded = await getWorkflowWithActiveVersion(tenantId, targetWfId);
      if (!loaded) {
        throw new Error(`Sub-workflow "${targetWfId}" was not found in this tenant workspace.`);
      }
      const payloadObj = resolveTemplateValue(
        safeJsonParse<Record<string, unknown>>(cfg.subWorkflowPayloadJson, {
          forwardedInput: prevOutput,
        }),
        context
      );
      const subRes = await executeWorkflowGraph({
        tenantId,
        workflowId: loaded.workflow.id,
        version: loaded.version,
        triggerType: `subworkflow:${workflowId}`,
        triggerPayload: payloadObj,
        depth: depth + 1,
      });
      if (subRes.run.status === "error") {
        throw new Error(subRes.run.errorMessage ?? "Sub-workflow failed.");
      }
      return {
        output: {
          subWorkflowId: loaded.workflow.id,
          runId: subRes.run.id,
          finalOutput: subRes.run.finalOutput,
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
      const rawOut = safeJsonParse<Record<string, unknown>>(cfg.outputTemplateJson, {
        result: prevOutput,
      });
      return { output: resolveTemplateValue(rawOut, context) };
    }

    default:
      return { output: prevOutput };
  }
}

export async function executeWorkflowGraph(
  req: WorkflowExecutionRequest
): Promise<WorkflowExecutionResponse> {
  const startedAt = new Date().toISOString();
  const runId = `wfr_${crypto.randomBytes(8).toString("hex")}`;
  const { nodes, edges, settings } = req.version;
  const depth = req.depth ?? 0;

  const nodeMap = new Map(nodes.map((n) => [n.id, n]));
  const startNode = req.targetNodeId ? nodeMap.get(req.targetNodeId) ?? null : findTriggerNode(nodes);
  if (!startNode) {
    throw new Error("Workflow has zero nodes to execute.");
  }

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
  const collectedMergeInputs = new Map<string, unknown[]>();
  let hops = 0;

  while (queue.length > 0 && hops < MAX_GRAPH_HOPS) {
    const item = queue.shift()!;
    const node = nodeMap.get(item.nodeId);
    if (!node || isNonExecutableMetaNode(node.kind)) continue;

    if (node.kind === "logic_merge") {
      const prevArr = collectedMergeInputs.get(node.id) ?? [];
      prevArr.push(item.prevOutput);
      collectedMergeInputs.set(node.id, prevArr);
      const inboundCount = edges.filter(
        (e) => e.target === node.id && !isSubNodeEdge(e, nodeMap)
      ).length;
      if (prevArr.length < inboundCount && queue.some((q) => q.nodeId === node.id)) {
        continue;
      }
    }

    const seen = visitedCount.get(node.id) ?? 0;
    if (seen >= 1) {
      throw new Error(`Cycle detected in workflow graph at node "${node.label}" (${node.id}).`);
    }
    visitedCount.set(node.id, seen + 1);
    hops += 1;

    if (node.disabled) {
      stepLogs.push({
        id: `wfsl_${crypto.randomBytes(8).toString("hex")}`,
        runId,
        tenantId: req.tenantId,
        nodeId: node.id,
        nodeLabel: node.label,
        nodeKind: node.kind,
        status: "skipped",
        attempt: 0,
        input: item.prevOutput,
        output: item.prevOutput,
        durationMs: 0,
        createdAt: new Date().toISOString(),
      });
      context[node.id] = { output: item.prevOutput };
      finalOutput = item.prevOutput;
      if (!req.targetNodeId) {
        for (const edge of findNextEdges(node, edges, nodeMap)) {
          queue.push({ nodeId: edge.target, prevOutput: item.prevOutput });
        }
      }
      continue;
    }

    context.input = item.prevOutput;
    const stepStarted = Date.now();
    const nodeRetries = node.settings?.retryOnFail
      ? Math.max(1, Math.min(5, node.settings.maxTries ?? 2))
      : Math.max(1, Math.min(3, (settings?.maxRetries ?? 0) + 1));
    const retryWaitMs = Math.max(0, Math.min(1000, node.settings?.waitBetweenTriesMs ?? 50));

    let lastErr: unknown;
    let attemptsMade = 0;
    let stepResult:
      | { output: unknown; branchHandle?: string; tokenUsage?: WorkflowStepLogRecord["tokenUsage"] }
      | undefined;

    for (let attempt = 1; attempt <= nodeRetries; attempt += 1) {
      attemptsMade = attempt;
      try {
        stepResult = await executeSingleNode({
          tenantId: req.tenantId,
          workflowId: req.workflowId,
          node,
          allNodes: nodes,
          allEdges: edges,
          triggerPayload: req.triggerPayload,
          prevOutput: item.prevOutput,
          context,
          upstreamBranchOutputs: collectedMergeInputs.get(node.id) ?? [],
          depth,
        });
        break;
      } catch (err) {
        lastErr = err;
        if (attempt < nodeRetries && retryWaitMs > 0) {
          await new Promise((r) => setTimeout(r, retryWaitMs));
        }
      }
    }

    const durationMs = Math.max(1, Date.now() - stepStarted);

    if (!stepResult) {
      const msg = lastErr instanceof Error ? lastErr.message : String(lastErr ?? "Node failed");
      const onErrorMode = node.settings?.onError ?? "stop";
      stepLogs.push({
        id: `wfsl_${crypto.randomBytes(8).toString("hex")}`,
        runId,
        tenantId: req.tenantId,
        nodeId: node.id,
        nodeLabel: node.label,
        nodeKind: node.kind,
        status: "error",
        attempt: attemptsMade,
        input: item.prevOutput,
        output: onErrorMode !== "stop" ? { error: msg, input: item.prevOutput } : null,
        errorMessage: msg,
        durationMs,
        createdAt: new Date().toISOString(),
      });

      if (onErrorMode === "continue" || onErrorMode === "error_output") {
        const errorFallbackOut = { error: msg, input: item.prevOutput };
        context[node.id] = { output: errorFallbackOut };
        finalOutput = errorFallbackOut;
        if (!req.targetNodeId) {
          for (const edge of findNextEdges(
            node,
            edges,
            nodeMap,
            onErrorMode === "error_output" ? "false" : undefined
          )) {
            queue.push({ nodeId: edge.target, prevOutput: errorFallbackOut });
          }
        }
        continue;
      }

      runError = `Node "${node.label}" failed: ${msg}`;
      break;
    }

    const normalizedOutput =
      (stepResult.output === null || stepResult.output === undefined) &&
      node.settings?.alwaysOutputData
        ? {}
        : stepResult.output;

    if (node.kind.startsWith("trigger_")) {
      context.trigger = normalizedOutput;
    }
    context[node.id] = { output: normalizedOutput };
    finalOutput = normalizedOutput;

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
      attempt: attemptsMade,
      input: item.prevOutput,
      output: normalizedOutput,
      tokenUsage: stepResult.tokenUsage,
      durationMs,
      createdAt: new Date().toISOString(),
    });

    if (!req.targetNodeId) {
      for (const edge of findNextEdges(node, edges, nodeMap, stepResult.branchHandle)) {
        queue.push({ nodeId: edge.target, prevOutput: normalizedOutput });
      }
    }
  }

  const run: WorkflowRunRecord = {
    id: runId,
    workflowId: req.workflowId,
    versionId: req.version.id,
    tenantId: req.tenantId,
    triggerType: req.targetNodeId ? `step:${req.targetNodeId}` : req.triggerType,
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

/** Dispatches matching Published tenant workflows listening for RoleLoop internal events in parallel batches. */
export async function dispatchRoleLoopWorkflowEvent(
  tenantId: string,
  eventName: "task_submitted" | "qualifier_completed" | "project_shipped",
  payload: Record<string, unknown>
): Promise<number> {
  const published = await listPublishedWorkflowsWithVersion(tenantId);
  const matching = published.filter((item) =>
    item.version.nodes.some(
      (n) =>
        n.kind === "trigger_event" &&
        !n.disabled &&
        (n.config.eventName ?? "task_submitted") === eventName
    )
  );
  if (matching.length === 0) return 0;

  let triggered = 0;
  for (let i = 0; i < matching.length; i += 10) {
    const batch = matching.slice(i, i + 10);
    const settled = await Promise.allSettled(
      batch.map((item) =>
        ServerlessWorkflowQueueAdapter.enqueueAndExecute({
          tenantId,
          workflowId: item.workflow.id,
          version: item.version,
          triggerType: `event:${eventName}`,
          triggerPayload: { event: eventName, ...payload },
        })
      )
    );
    triggered += settled.filter((r) => r.status === "fulfilled").length;
  }
  return triggered;
}

/** Evaluates Published workflows containing active Schedule (Cron) triggers in bounded parallel batches. */
export async function runDueCronWorkflows(now = new Date()): Promise<{
  checked: number;
  executed: number;
}> {
  const published = await listPublishedWorkflowsWithVersion();
  const candidates = published
    .map((item) => ({
      item,
      cronNode: item.version.nodes.find((n) => n.kind === "trigger_cron" && !n.disabled),
    }))
    .filter((entry): entry is { item: (typeof published)[number]; cronNode: WorkflowGraphNode } =>
      Boolean(entry.cronNode)
    );

  const checked = candidates.length;
  let executed = 0;

  for (let i = 0; i < candidates.length; i += 10) {
    const batch = candidates.slice(i, i + 10);
    const settled = await Promise.allSettled(
      batch.map(async ({ item, cronNode }) => {
        const expr = (cronNode.config.cronExpression || "0 9 * * 1-5").trim();
        const parser = CronExpressionParser.parse(expr, { currentDate: now });
        const prevRun = parser.prev().toDate();
        const nextRun = CronExpressionParser.parse(expr, { currentDate: now }).next().toDate();
        const diffMs = now.getTime() - prevRun.getTime();
        if (diffMs < 0 || diffMs > 5 * 60_000) return false;

        const slotKey = prevRun.toISOString().slice(0, 16);
        const claimed = await claimCronExecutionSlot(
          item.workflow.tenantId,
          item.workflow.id,
          slotKey,
          nextRun.toISOString()
        );
        if (!claimed) return false;

        await ServerlessWorkflowQueueAdapter.enqueueAndExecute({
          tenantId: item.workflow.tenantId,
          workflowId: item.workflow.id,
          version: item.version,
          triggerType: `cron:${slotKey}`,
          triggerPayload: {
            scheduledRun: true,
            slotKey,
            cron: expr,
          },
        });
        return true;
      })
    );
    executed += settled.filter((r) => r.status === "fulfilled" && r.value === true).length;
  }

  return { checked, executed };
}
