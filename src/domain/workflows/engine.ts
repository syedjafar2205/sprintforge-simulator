import crypto from "crypto";
import { CronExpressionParser } from "cron-parser";
import { sendRoleLoopEmail } from "../email";
import { checkDistributedRateLimit } from "../../repositories/auth-state";
import { listUsers } from "../../repositories/store";
import {
  claimCronExecutionSlot,
  getWorkflowRunForTenant,
  getWorkflowVersionForTenant,
  getWorkflowWithActiveVersion,
  listPublishedWorkflowsWithVersion,
  resolveCredentialAuthHeader,
  saveWorkflowRunAndLogs,
} from "../../repositories/workflow-store";
import { runWorkflowAgent, type AttachedMcpEndpoint } from "./agent-runtime";
import { executeSandboxedTransformCode } from "./code-sandbox";
import {
  formatKnowledgeContextBlock,
  retrieveKnowledgeChunks,
  type KnowledgeDocumentInput,
  type KnowledgeMatch,
} from "./knowledge";
import {
  assertSafePublicTargetUrl,
  assertSafePublicTargetUrlWithDns,
  evaluateConditionExpr,
  isPrivateOrReservedIp,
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
    edge.targetHandle === "sub_mcp" ||
    edge.targetHandle === "sub_knowledge"
  ) {
    return true;
  }
  return false;
}

function canAnyNodeReachTarget(
  startIds: string[],
  targetId: string,
  edges: WorkflowGraphEdge[],
  nodeMap: Map<string, WorkflowGraphNode>
): boolean {
  const seen = new Set<string>();
  const stack = [...startIds];
  while (stack.length > 0) {
    const curId = stack.pop()!;
    if (curId === targetId) return true;
    if (seen.has(curId)) continue;
    seen.add(curId);
    for (const edge of edges) {
      if (edge.source !== curId) continue;
      if (isSubNodeEdge(edge, nodeMap)) continue;
      if (!seen.has(edge.target)) {
        stack.push(edge.target);
      }
    }
  }
  return false;
}

async function pinnedPublicHttpRequest(params: {
  url: string;
  method: string;
  headers: Record<string, string>;
  body?: string;
  timeoutMs?: number;
}): Promise<{ ok: boolean; status: number; text: string }> {
  const parsed = new URL(params.url);
  const isHttps = parsed.protocol === "https:";
  const httpModName = isHttps ? "node:https" : "node:http";
  const dnsModName = "node:dns";
  const transport = (await import(/* webpackIgnore: true */ httpModName)) as typeof import("node:https");
  const dns = (await import(/* webpackIgnore: true */ dnsModName)) as typeof import("node:dns");

  const reqHeaders: Record<string, string> = { ...params.headers };
  if (
    params.body !== undefined &&
    !Object.keys(reqHeaders).some((k) => k.toLowerCase() === "content-length")
  ) {
    reqHeaders["Content-Length"] = String(Buffer.byteLength(params.body, "utf8"));
  }

  const pinnedLookup = (
    hostname: string,
    options: Parameters<typeof dns.lookup>[1],
    callback: (
      err: NodeJS.ErrnoException | null,
      address: string | Array<{ address: string; family: number }>,
      family?: number
    ) => void
  ) => {
    const opts = typeof options === "object" && options !== null ? options : {};
    const wantAll = Boolean((opts as { all?: boolean }).all);
    dns.lookup(hostname, { ...opts, all: true }, (err, records) => {
      if (err) {
        callback(err, wantAll ? [] : "", 4);
        return;
      }
      const list = Array.isArray(records) ? records : [];
      if (list.length === 0) {
        callback(
          new Error(`Blocked target host "${hostname}": DNS resolution returned no addresses.`),
          wantAll ? [] : "",
          4
        );
        return;
      }
      for (const rec of list) {
        if (isPrivateOrReservedIp(rec.address)) {
          callback(
            new Error(
              `Blocked target host "${hostname}" resolving to private/internal IP: ${rec.address}`
            ),
            wantAll ? [] : "",
            4
          );
          return;
        }
      }
      if (wantAll) {
        callback(null, list);
      } else {
        callback(null, list[0].address, list[0].family);
      }
    });
  };

  return new Promise((resolve, reject) => {
    const req = transport.request(
      parsed,
      {
        method: params.method,
        headers: reqHeaders,
        lookup: pinnedLookup as unknown as typeof dns.lookup,
        signal: AbortSignal.timeout(params.timeoutMs ?? 8000),
      },
      (res) => {
        const chunks: Buffer[] = [];
        res.on("data", (chunk: Buffer | string) => {
          chunks.push(typeof chunk === "string" ? Buffer.from(chunk) : chunk);
        });
        res.on("end", () => {
          const status = res.statusCode ?? 0;
          resolve({
            ok: status >= 200 && status < 300,
            status,
            text: Buffer.concat(chunks).toString("utf8"),
          });
        });
        res.on("error", reject);
      }
    );
    req.on("error", reject);
    if (params.body !== undefined) {
      req.write(params.body);
    }
    req.end();
  });
}

function findTriggerNode(nodes: WorkflowGraphNode[]): WorkflowGraphNode | null {
  const executable = nodes.filter(
    (n) => !isNonExecutableMetaNode(n.kind) && n.kind !== "sub_knowledge"
  );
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
): {
  config: WorkflowNodeConfig;
  mcpEndpoints: AttachedMcpEndpoint[];
  knowledgeSources: Array<{ text?: string; docs?: KnowledgeDocumentInput[]; topK?: number }>;
} {
  const nodeMap = new Map(nodes.map((n) => [n.id, n]));
  const merged: WorkflowNodeConfig = { ...agentNode.config };
  const attachedTools = new Set<"http_request" | "roleloop_action">(
    agentNode.config.enabledTools ?? []
  );
  const mcpEndpoints: AttachedMcpEndpoint[] = [];
  const knowledgeSources: Array<{ text?: string; docs?: KnowledgeDocumentInput[]; topK?: number }> = [];

  if (agentNode.config.knowledgeText?.trim() || (agentNode.config.knowledgeDocs?.length ?? 0) > 0) {
    knowledgeSources.push({
      text: agentNode.config.knowledgeText,
      docs: agentNode.config.knowledgeDocs,
      topK: agentNode.config.knowledgeTopK,
    });
  }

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
    } else if (sub.kind === "sub_knowledge") {
      knowledgeSources.push({
        text: sub.config.knowledgeText,
        docs: sub.config.knowledgeDocs,
        topK: sub.config.knowledgeTopK,
      });
    }
  }

  merged.enabledTools = Array.from(attachedTools);
  return { config: merged, mcpEndpoints, knowledgeSources };
}

function resolveKnowledgeQuery(
  cfg: WorkflowNodeConfig,
  prevOutput: unknown,
  context: Record<string, unknown>
): string {
  if (cfg.knowledgeQueryExpr?.trim()) {
    const resolved = resolveTemplateString(cfg.knowledgeQueryExpr, context).trim();
    if (resolved) return resolved;
  }
  const prevObj = prevOutput && typeof prevOutput === "object" ? (prevOutput as Record<string, unknown>) : null;
  if (prevObj) {
    if (typeof prevObj.message === "string" && prevObj.message.trim()) return prevObj.message.trim();
    if (typeof prevObj.text === "string" && prevObj.text.trim()) return prevObj.text.trim();
    if (typeof prevObj.query === "string" && prevObj.query.trim()) return prevObj.query.trim();
    const prevBody = prevObj.body && typeof prevObj.body === "object" ? (prevObj.body as Record<string, unknown>) : null;
    if (prevBody) {
      if (typeof prevBody.Body === "string" && prevBody.Body.trim()) return prevBody.Body.trim();
      if (typeof prevBody.message === "string" && prevBody.message.trim()) return prevBody.message.trim();
    }
  }
  const trig = context.trigger && typeof context.trigger === "object" ? (context.trigger as Record<string, unknown>) : null;
  if (trig && typeof trig.message === "string" && trig.message.trim()) {
    return trig.message.trim();
  }
  return typeof prevOutput === "string" ? prevOutput : JSON.stringify(prevOutput ?? "");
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
    const output = safeJsonParse<unknown>(node.pinnedDataJson, prevOutput);
    let branchHandle: string | undefined;
    if (output && typeof output === "object" && !Array.isArray(output)) {
      const outObj = output as Record<string, unknown>;
      if (node.kind === "logic_if") {
        if (typeof outObj.branch === "string" && outObj.branch.trim()) {
          branchHandle = outObj.branch.trim();
        } else if (typeof outObj.passed === "boolean") {
          branchHandle = outObj.passed ? "true" : "false";
        }
      } else if (node.kind === "logic_switch") {
        branchHandle =
          typeof outObj.matchedCase === "string" && outObj.matchedCase.trim()
            ? outObj.matchedCase.trim()
            : "default";
      }
    } else if (node.kind === "logic_switch") {
      branchHandle = "default";
    }
    return { output, ...(branchHandle ? { branchHandle } : {}) };
  }

  const cfg = node.config ?? {};

  switch (node.kind) {
    case "trigger_manual":
    case "trigger_webhook":
    case "trigger_event":
    case "trigger_form": {
      const sampleFallback = safeJsonParse<unknown>(cfg.samplePayloadJson, {});
      const resolvedPayload = triggerPayload != null ? triggerPayload : sampleFallback;
      const receivedAt = new Date().toISOString();
      if (Array.isArray(resolvedPayload)) {
        return {
          output: {
            items: resolvedPayload,
            receivedAt,
          },
        };
      }
      return {
        output: {
          ...(resolvedPayload && typeof resolvedPayload === "object"
            ? (resolvedPayload as Record<string, unknown>)
            : { value: resolvedPayload }),
          receivedAt,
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

    case "sub_knowledge": {
      const query = resolveKnowledgeQuery(cfg, prevOutput, context);
      const matches = retrieveKnowledgeChunks({
        query,
        knowledgeText: cfg.knowledgeText,
        knowledgeDocs: cfg.knowledgeDocs,
        topK: cfg.knowledgeTopK ?? 4,
      });
      return {
        output: {
          query,
          matchCount: matches.length,
          matches,
          contextText: formatKnowledgeContextBlock(matches),
          input: prevOutput,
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

      // Gather RAG matches from attached sub_knowledge sub-nodes or upstream pipeline sub_knowledge output
      let knowledgeMatches: KnowledgeMatch[] = [];
      if (merged.knowledgeSources.length > 0) {
        const combinedText = merged.knowledgeSources
          .map((ks) => ks.text || "")
          .filter(Boolean)
          .join("\n\n");
        const combinedDocs = merged.knowledgeSources.flatMap((ks) => ks.docs ?? []);
        const topK = merged.knowledgeSources.reduce(
          (mx, ks) => Math.max(mx, ks.topK ?? 4),
          4
        );
        knowledgeMatches = retrieveKnowledgeChunks({
          query: usrPrompt,
          knowledgeText: combinedText,
          knowledgeDocs: combinedDocs,
          topK,
        });
      } else if (
        prevOutput &&
        typeof prevOutput === "object" &&
        Array.isArray((prevOutput as { matches?: unknown }).matches)
      ) {
        knowledgeMatches = (prevOutput as { matches: KnowledgeMatch[] }).matches;
      }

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
        knowledgeMatches,
        resolvedSystemPrompt: sysPrompt,
        resolvedUserPrompt: usrPrompt,
      });
      return {
        output: agentRes,
        tokenUsage: agentRes.tokenUsage,
      };
    }

    case "logic_approval": {
      const approvalTitle = resolveTemplateString(
        cfg.approvalTitle || "Human Approval Required",
        context
      );
      const approvalMessage = resolveTemplateString(
        cfg.approvalMessage || "Review upstream output before continuing.",
        context
      );
      return {
        output: {
          awaitingApproval: true,
          title: approvalTitle,
          message: approvalMessage,
          preview: prevOutput,
        },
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
      const rawDelay = Number(cfg.delayMs ?? 250);
      const safeDelay = Number.isFinite(rawDelay) ? rawDelay : 250;
      const ms = Math.max(0, Math.min(MAX_INLINE_DELAY_MS, safeDelay));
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
          : resolvedList !== undefined && resolvedList !== null
            ? [resolvedList]
            : [];
      const rawCap = Number(cfg.loopMaxItems ?? 10);
      const safeCap = Number.isFinite(rawCap) ? rawCap : 10;
      const cap = Math.max(1, Math.min(MAX_LOOP_ITEMS, safeCap));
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
      const hasAuthHeader = Object.keys(parsedHeaders).some(
        (k) => k.toLowerCase() === "authorization"
      );
      const headers: Record<string, string> = {
        ...parsedHeaders,
        ...(vaultAuth && !hasAuthHeader ? { Authorization: vaultAuth } : {}),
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

      const rewrittenUrl = new URL(safeUrl.toString());
      if (rewrittenUrl.hostname === "api.roleloop.in") {
        rewrittenUrl.protocol = "https:";
        rewrittenUrl.hostname = "www.roleloop.in";
      }
      const fetchUrl = rewrittenUrl.toString();

      await assertSafePublicTargetUrlWithDns(fetchUrl);

      const res = await pinnedPublicHttpRequest({
        url: fetchUrl,
        method,
        headers,
        body: bodyRaw,
        timeoutMs: 8000,
      });
      const text = res.text;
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
      const to = resolveTemplateString(cfg.emailTo || "", context).trim();
      const subject = resolveTemplateString(
        cfg.emailSubject || "RoleLoop Workflow Notification",
        context
      ).trim();
      const textBody = resolveTemplateString(cfg.emailBody || "", context);

      // Prevent external email relay abuse: non-superadmin tenants can only send live external
      // emails to their own verified email address; all other recipients run in dry-run preview mode.
      const isSuperAdminTenant = tenantId.startsWith("admin:");
      if (!isSuperAdminTenant) {
        const normalizedTo = to.toLowerCase();
        let canSendLive = false;
        if (tenantId.startsWith("user:")) {
          const studentId = tenantId.slice("user:".length);
          const owner = listUsers().find((u) => u.id === studentId);
          canSendLive = Boolean(
            owner?.emailVerified && owner.email.trim().toLowerCase() === normalizedTo
          );
        } else if (tenantId.startsWith("org:")) {
          const instId = tenantId.slice("org:".length);
          canSendLive = listUsers().some(
            (u) =>
              u.institutionId === instId &&
              u.emailVerified &&
              u.email.trim().toLowerCase() === normalizedTo
          );
        }
        if (!canSendLive) {
          return {
            output: {
              to,
              subject,
              sent: false,
              simulated: true,
              provider: "sandbox_preview",
              previewBody: textBody.slice(0, 500),
              note: "Simulated in dry-run preview mode: student workflows can only send live emails to their own verified email address.",
            },
          };
        }
      }

      const allowed = await checkDistributedRateLimit(`wf-email:${tenantId}`, 15, 3_600_000);
      if (!allowed) {
        throw new Error("Hourly workflow email limit reached for this tenant.");
      }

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

async function runGraphLoop(params: {
  runId: string;
  tenantId: string;
  workflowId: string;
  version: WorkflowVersionRecord;
  triggerType: string;
  triggerPayload: unknown;
  targetNodeId?: string;
  depth: number;
  startedAt: string;
  initialQueue: Array<{ nodeId: string; prevOutput: unknown }>;
  initialContext: Record<string, unknown>;
  initialStepLogs: WorkflowStepLogRecord[];
  initialVisited: Map<string, number>;
  initialMergeInputs: Map<string, unknown[]>;
  initialTotalTokens: number;
  initialEstimatedCostUsd: number;
  initialFinalOutput: unknown;
  initialApprovalCheckpoint?: WorkflowRunRecord["approvalCheckpoint"];
}): Promise<WorkflowExecutionResponse> {
  const {
    runId,
    tenantId,
    workflowId,
    version,
    triggerType,
    triggerPayload,
    targetNodeId,
    depth,
    startedAt,
  } = params;
  const { nodes, edges, settings } = version;
  const nodeMap = new Map(nodes.map((n) => [n.id, n]));
  const stepLogs = [...params.initialStepLogs];
  const context: Record<string, unknown> = { ...params.initialContext };
  const queue = [...params.initialQueue];
  const visitedCount = new Map(params.initialVisited);
  const collectedMergeInputs = new Map(params.initialMergeInputs);

  let finalOutput: unknown = params.initialFinalOutput;
  let runError: string | undefined;
  let pausedAtApproval = false;
  let approvalCheckpoint: WorkflowRunRecord["approvalCheckpoint"] =
    params.initialApprovalCheckpoint;
  let totalTokens = params.initialTotalTokens;
  let estimatedCostUsd = params.initialEstimatedCostUsd;
  let hops = 0;

  while (queue.length > 0 && hops < MAX_GRAPH_HOPS) {
    const item = queue.shift()!;
    const node = nodeMap.get(item.nodeId);
    if (!node || isNonExecutableMetaNode(node.kind)) continue;

    if (node.kind === "logic_merge") {
      const prevArr = collectedMergeInputs.get(node.id) ?? [];
      prevArr.push(item.prevOutput);
      collectedMergeInputs.set(node.id, prevArr);
      const pendingStarts = queue.map((q) => q.nodeId);
      if (
        pendingStarts.length > 0 &&
        canAnyNodeReachTarget(pendingStarts, node.id, edges, nodeMap)
      ) {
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
        tenantId,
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
      if (!targetNodeId) {
        for (const edge of findNextEdges(node, edges, nodeMap)) {
          queue.push({ nodeId: edge.target, prevOutput: item.prevOutput });
        }
      }
      continue;
    }

    // Pause execution at Human Approval Gate when running full DAG
    if (node.kind === "logic_approval" && !targetNodeId && !(node.pinnedDataJson && node.pinnedDataJson.trim())) {
      context.input = item.prevOutput;
      const approvalTitle = resolveTemplateString(
        node.config?.approvalTitle || "Human Approval Required",
        context
      );
      const approvalMessage = resolveTemplateString(
        node.config?.approvalMessage || "Review upstream output before continuing.",
        context
      );
      const pauseOutput = {
        awaitingApproval: true,
        nodeId: node.id,
        title: approvalTitle,
        message: approvalMessage,
        preview: item.prevOutput,
      };
      stepLogs.push({
        id: `wfsl_${crypto.randomBytes(8).toString("hex")}`,
        runId,
        tenantId,
        nodeId: node.id,
        nodeLabel: node.label,
        nodeKind: node.kind,
        status: "awaiting_approval",
        attempt: 1,
        input: item.prevOutput,
        output: pauseOutput,
        durationMs: 1,
        createdAt: new Date().toISOString(),
      });
      pausedAtApproval = true;
      finalOutput = pauseOutput;
      approvalCheckpoint = {
        pendingNodeId: node.id,
        pendingNodeLabel: node.label,
        approvalTitle,
        approvalMessage,
        prevOutput: item.prevOutput,
        context: safeJsonParse<Record<string, unknown>>(JSON.stringify(context), {}),
        remainingQueue: [...queue],
        visitedNodeIds: Array.from(visitedCount.keys()),
        collectedMergeInputs: Object.fromEntries(collectedMergeInputs.entries()),
      };
      break;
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
          tenantId,
          workflowId,
          node,
          allNodes: nodes,
          allEdges: edges,
          triggerPayload,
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
        tenantId,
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
        if (!targetNodeId) {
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
      tenantId,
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

    if (!targetNodeId) {
      for (const edge of findNextEdges(node, edges, nodeMap, stepResult.branchHandle)) {
        queue.push({ nodeId: edge.target, prevOutput: normalizedOutput });
      }
    }
  }

  if (queue.length > 0 && !runError && !pausedAtApproval) {
    runError = `Workflow execution exceeded the maximum hop limit (${MAX_GRAPH_HOPS}) with ${queue.length} pending step(s) remaining.`;
  }

  const run: WorkflowRunRecord = {
    id: runId,
    workflowId,
    versionId: version.id,
    tenantId,
    triggerType: targetNodeId ? `step:${targetNodeId}` : triggerType,
    status: runError ? "error" : pausedAtApproval ? "awaiting_approval" : "success",
    triggerPayload: triggerPayload ?? {},
    finalOutput,
    totalTokens,
    estimatedCostUsd,
    startedAt,
    ...(pausedAtApproval ? {} : { finishedAt: new Date().toISOString() }),
    ...(runError ? { errorMessage: runError } : {}),
    ...(approvalCheckpoint ? { approvalCheckpoint } : {}),
  };

  await saveWorkflowRunAndLogs(run, stepLogs);
  return { run, steps: stepLogs };
}

export async function executeWorkflowGraph(
  req: WorkflowExecutionRequest
): Promise<WorkflowExecutionResponse> {
  const startedAt = new Date().toISOString();
  const runId = `wfr_${crypto.randomBytes(8).toString("hex")}`;
  const { nodes } = req.version;
  const depth = req.depth ?? 0;

  const nodeMap = new Map(nodes.map((n) => [n.id, n]));
  const startNode = req.targetNodeId ? nodeMap.get(req.targetNodeId) ?? null : findTriggerNode(nodes);
  if (!startNode) {
    throw new Error("Workflow has zero nodes to execute.");
  }

  return runGraphLoop({
    runId,
    tenantId: req.tenantId,
    workflowId: req.workflowId,
    version: req.version,
    triggerType: req.triggerType,
    triggerPayload: req.triggerPayload,
    targetNodeId: req.targetNodeId,
    depth,
    startedAt,
    initialQueue: [{ nodeId: startNode.id, prevOutput: req.triggerPayload ?? {} }],
    initialContext: {
      trigger: req.triggerPayload ?? {},
      input: req.triggerPayload ?? {},
    },
    initialStepLogs: [],
    initialVisited: new Map(),
    initialMergeInputs: new Map(),
    initialTotalTokens: 0,
    initialEstimatedCostUsd: 0,
    initialFinalOutput: null,
  });
}

/**
 * Resumes or rejects a workflow run paused at a `logic_approval` gate.
 */
export async function resumeWorkflowRunAfterApproval(params: {
  tenantId: string;
  workflowId: string;
  runId: string;
  decision: "approve" | "reject";
  note?: string;
  actorId?: string;
}): Promise<WorkflowExecutionResponse> {
  const found = await getWorkflowRunForTenant(params.tenantId, params.workflowId, params.runId);
  if (!found) {
    throw new Error("Workflow run not found in this tenant workspace.");
  }
  const { run, steps } = found;
  if (run.status !== "awaiting_approval" || !run.approvalCheckpoint) {
    throw new Error("This workflow run is not awaiting human approval.");
  }

  const checkpoint = run.approvalCheckpoint;
  const decidedAt = new Date().toISOString();
  const cleanNote = params.note?.trim() || "";

  if (params.decision === "reject") {
    const updatedSteps = steps.map((s) =>
      s.nodeId === checkpoint.pendingNodeId && s.status === "awaiting_approval"
        ? {
            ...s,
            status: "error" as const,
            errorMessage: cleanNote ? `Rejected: ${cleanNote}` : "Rejected by human reviewer",
            output: {
              approved: false,
              decision: "reject",
              note: cleanNote,
              input: checkpoint.prevOutput,
            },
          }
        : s
    );
    const rejectedRun: WorkflowRunRecord = {
      ...run,
      status: "rejected",
      finishedAt: decidedAt,
      errorMessage: cleanNote
        ? `Approval rejected: ${cleanNote}`
        : "Stopped at Human Approval Gate (Rejected).",
      finalOutput: {
        approved: false,
        decision: "reject",
        note: cleanNote,
      },
      approvalCheckpoint: {
        ...checkpoint,
        decisionNote: cleanNote || undefined,
        decidedAt,
        decidedBy: params.actorId,
      },
    };
    await saveWorkflowRunAndLogs(rejectedRun, updatedSteps);
    return { run: rejectedRun, steps: updatedSteps };
  }

  const version =
    (await getWorkflowVersionForTenant(params.tenantId, params.workflowId, run.versionId)) ??
    (await getWorkflowWithActiveVersion(params.tenantId, params.workflowId))?.version;
  if (!version) {
    throw new Error("Workflow version not found for resuming run.");
  }

  const nodeMap = new Map(version.nodes.map((n) => [n.id, n]));
  const pendingNode = nodeMap.get(checkpoint.pendingNodeId);
  const approvedOutput = {
    approved: true,
    decision: "approve",
    note: cleanNote,
    decidedAt,
    input: checkpoint.prevOutput,
  };

  const updatedSteps = steps.map((s) =>
    s.nodeId === checkpoint.pendingNodeId && s.status === "awaiting_approval"
      ? {
          ...s,
          status: "success" as const,
          output: approvedOutput,
        }
      : s
  );

  const nextContext: Record<string, unknown> = {
    ...(checkpoint.context ?? {}),
    [checkpoint.pendingNodeId]: { output: approvedOutput },
  };
  const nextVisited = new Map<string, number>();
  for (const nid of checkpoint.visitedNodeIds ?? []) {
    nextVisited.set(nid, 1);
  }
  const nextMerge = new Map<string, unknown[]>(
    Object.entries(checkpoint.collectedMergeInputs ?? {})
  );
  const nextQueue: Array<{ nodeId: string; prevOutput: unknown }> = [];
  if (pendingNode) {
    for (const edge of findNextEdges(pendingNode, version.edges, nodeMap)) {
      nextQueue.push({ nodeId: edge.target, prevOutput: approvedOutput });
    }
  }
  for (const qItem of checkpoint.remainingQueue ?? []) {
    nextQueue.push(qItem);
  }

  return runGraphLoop({
    runId: run.id,
    tenantId: params.tenantId,
    workflowId: params.workflowId,
    version,
    triggerType: run.triggerType,
    triggerPayload: run.triggerPayload,
    depth: 0,
    startedAt: run.startedAt,
    initialQueue: nextQueue,
    initialContext: nextContext,
    initialStepLogs: updatedSteps,
    initialVisited: nextVisited,
    initialMergeInputs: nextMerge,
    initialTotalTokens: run.totalTokens ?? 0,
    initialEstimatedCostUsd: run.estimatedCostUsd ?? 0,
    initialFinalOutput: approvedOutput,
    initialApprovalCheckpoint: {
      ...checkpoint,
      decisionNote: cleanNote || undefined,
      decidedAt,
      decidedBy: params.actorId,
    },
  });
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
        // Use +1ms for prev() so exact :00.000Z resolves to the current minute while
        // :59.001Z–:59.999Z never jumps ahead into the next minute (which caused negative diffMs).
        const prevRun = CronExpressionParser.parse(expr, {
          currentDate: new Date(now.getTime() + 1),
          tz: "UTC",
        })
          .prev()
          .toDate();
        const nextRun = CronExpressionParser.parse(expr, {
          currentDate: now,
          tz: "UTC",
        })
          .next()
          .toDate();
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
