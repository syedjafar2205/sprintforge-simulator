import type { Agent as MastraAgent } from "@mastra/core/agent";
import type { createTool as MastraCreateTool } from "@mastra/core/tools";
import { z } from "zod";
import {
  PERSONAL_AI_PROVIDERS,
  resolvePersonalAiKeyRing,
} from "../../lib/personal-ai-key";
import {
  loadAgentMemoryTurns,
  resolveCredentialAuthHeader,
  resolveDecryptedSecretForTenant,
  resolveDefaultSecretForTenantProvider,
  saveAgentMemoryTurns,
} from "../../repositories/workflow-store";
import { assertSafePublicTargetUrlWithDns, safeJsonParse } from "./expressions";
import { pinnedPublicHttpRequest } from "./pinned-http";
import {
  formatKnowledgeContextBlock,
  retrieveKnowledgeChunks,
  type KnowledgeMatch,
} from "./knowledge";
import { callMcpServerTool, listMcpServerTools } from "./mcp-client";
import type { WorkflowNodeConfig, WorkflowTokenUsage } from "./types";

type AgentModelConfig = ConstructorParameters<typeof MastraAgent>[0]["model"];
type AgentGenerateResult = Awaited<ReturnType<MastraAgent["generate"]>>;
type AgentTool = ReturnType<typeof MastraCreateTool>;

const TENANT_MEMORY_MAX_TURNS = 10;

export interface AgentRunResult {
  text: string;
  object?: Record<string, unknown> | null;
  toolCalls: Array<{ toolName: string; args: unknown; result?: unknown }>;
  internalActions?: Array<{ action: string; detail: string; ts: string }>;
  tokenUsage: WorkflowTokenUsage;
  provider: string;
  model: string;
  mode: "live" | "dry_run_no_key";
  knowledgeMatches?: KnowledgeMatch[];
}

function estimateUsdCost(provider: string, totalTokens: number): number {
  const ratePer1k =
    provider === "messages_v1"
      ? 0.003
      : provider === "chat_v1"
        ? 0.0015
        : provider === "flash_api"
          ? 0.0004
          : 0;
  return Number(((totalTokens / 1000) * ratePer1k).toFixed(6));
}

function resolveRuntimeModelId(
  provider: string,
  requestedModel?: string,
  isGroqKey = false
): string {
  const trimmed = (requestedModel ?? "").trim().replace(/^["'`]|["'`]$/g, "");
  if (trimmed && !trimmed.startsWith("roleloop-")) {
    return trimmed;
  }
  if (provider === "chat_v1" || trimmed === "roleloop-chat") {
    return isGroqKey ? "openai/gpt-oss-20b" : ["gpt", "4o", "mini"].join("-");
  }
  if (provider === "messages_v1" || trimmed === "roleloop-reasoner") {
    return "claude-haiku-4-5-20251001";
  }
  if (provider === "local_v1" || trimmed === "roleloop-local") {
    return "llama3.2";
  }
  return ["gemini", "2.5", "flash"].join("-");
}

function normalizeProviderKind(raw?: string): "flash_api" | "chat_v1" | "messages_v1" | "local_v1" {
  if (raw === "chat_v1") return "chat_v1";
  if (raw === "messages_v1") return "messages_v1";
  if (raw === "local_v1") return "local_v1";
  return "flash_api";
}

export interface AttachedMcpEndpoint {
  serverUrl: string;
  credentialId?: string;
}

async function buildAgentTools(
  tenantId: string,
  enabledTools: Array<"http_request" | "roleloop_action">,
  mcpEndpoints: AttachedMcpEndpoint[],
  internalActionSink: Array<{ action: string; detail: string; ts: string }>
) {
  const { createTool } = await import("@mastra/core/tools");
  const tools: Record<string, AgentTool> = {};

  if (enabledTools.includes("http_request")) {
    tools.http_request = createTool({
      id: "http_request",
      description:
        "Fetch JSON or text from a public HTTPS API URL (SSRF-guarded, no private/local IPs).",
      inputSchema: z.object({
        url: z.string().describe("Public https:// URL"),
        method: z.enum(["GET", "POST"]).optional().default("GET"),
        bodyJson: z.string().optional().describe("Optional JSON request body string"),
      }),
      execute: async (input) => {
        const safeUrl = await assertSafePublicTargetUrlWithDns(input.url);
        const res = await pinnedPublicHttpRequest({
          url: safeUrl.toString(),
          method: input.method ?? "GET",
          headers: { "Content-Type": "application/json" },
          body: input.method === "POST" && input.bodyJson ? input.bodyJson : undefined,
          timeoutMs: 8000,
        });
        return {
          status: res.status,
          ok: res.ok,
          body: res.text.slice(0, 4000),
        };
      },
    });
  }

  if (enabledTools.includes("roleloop_action")) {
    tools.roleloop_action = createTool({
      id: "roleloop_action",
      description:
        "Record a scoped workflow note, escalation alert, or audit entry inside this tenant workspace.",
      inputSchema: z.object({
        actionType: z.enum(["save_note", "log_audit", "escalate"]).default("save_note"),
        summary: z.string().min(3).max(500),
      }),
      execute: async (input) => {
        const entry = {
          action: `${tenantId}:${input.actionType}`,
          detail: input.summary,
          ts: new Date().toISOString(),
        };
        internalActionSink.push(entry);
        return { recorded: true, ...entry };
      },
    });
  }

  for (const ep of mcpEndpoints.slice(0, 4)) {
    try {
      const authHeader = await resolveCredentialAuthHeader(tenantId, ep.credentialId);
      const discovered = await listMcpServerTools(ep.serverUrl, authHeader);
      for (const toolDesc of discovered.slice(0, 8)) {
        const safeToolId = `mcp_${toolDesc.name.replace(/[^a-zA-Z0-9_]/g, "_")}`.slice(0, 48);
        tools[safeToolId] = createTool({
          id: safeToolId,
          description: toolDesc.description,
          inputSchema: z.record(z.string(), z.unknown()),
          execute: async (args) =>
            callMcpServerTool({
              serverUrl: ep.serverUrl,
              toolName: toolDesc.name,
              args: args as Record<string, unknown>,
              authHeader,
            }),
        });
      }
    } catch {
      // Do not crash agent if an optional MCP endpoint is temporarily unreachable
    }
  }

  return tools;
}

function extractJsonObject(text: string): Record<string, unknown> | null {
  const direct = safeJsonParse<Record<string, unknown> | null>(text, null);
  if (direct && typeof direct === "object") return direct;
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)\s*```/i);
  if (fenced?.[1]) {
    const parsed = safeJsonParse<Record<string, unknown> | null>(fenced[1], null);
    if (parsed && typeof parsed === "object") return parsed;
  }
  const braceStart = text.indexOf("{");
  const braceEnd = text.lastIndexOf("}");
  if (braceStart >= 0 && braceEnd > braceStart) {
    return safeJsonParse<Record<string, unknown> | null>(
      text.slice(braceStart, braceEnd + 1),
      null
    );
  }
  return null;
}

export async function runWorkflowAgent(params: {
  tenantId: string;
  workflowId: string;
  nodeId: string;
  config: WorkflowNodeConfig;
  mcpEndpoints?: AttachedMcpEndpoint[];
  knowledgeMatches?: KnowledgeMatch[];
  resolvedSystemPrompt: string;
  resolvedUserPrompt: string;
}): Promise<AgentRunResult> {
  const {
    tenantId,
    workflowId,
    nodeId,
    config,
    mcpEndpoints = [],
    resolvedSystemPrompt,
    resolvedUserPrompt,
  } = params;
  let provider = normalizeProviderKind(config.provider);
  let displayModel = config.model?.trim() || "roleloop-flash";

  let apiKey = "";
  let customBaseUrl = config.baseUrl?.trim() || "";
  let keySource: "none" | "tenant_vault" | "tenant_personal_key" | "server_env" | "local_default" = "none";
  let personalFallbackModel = "";

  if (config.credentialId) {
    const cred = await resolveDecryptedSecretForTenant(tenantId, config.credentialId);
    if (!cred) {
      throw new Error(
        `Credential "${config.credentialId}" was not found in this tenant workspace.`
      );
    }
    apiKey = cred.secret;
    keySource = "tenant_vault";
    if (cred.baseUrl) customBaseUrl = cred.baseUrl;
  } else {
    const tenantDefaultCred = await resolveDefaultSecretForTenantProvider(tenantId, provider);
    if (tenantDefaultCred?.secret) {
      apiKey = tenantDefaultCred.secret;
      keySource = "tenant_vault";
      if (tenantDefaultCred.baseUrl) customBaseUrl = tenantDefaultCred.baseUrl;
    } else {
      // Automatically reuse the student's shared /api/ai-key Key Ring so 1 key powers 100% of RoleLoop
      const ring = await resolvePersonalAiKeyRing(tenantId).catch(() => []);
      const wantedKey =
        provider === "flash_api"
          ? ring.find((k) => k.provider === "gemini") ?? ring[0]
          : ring.find((k) => k.provider !== "gemini") ?? ring[0];
      if (wantedKey?.apiKey && provider !== "local_v1") {
        apiKey = wantedKey.apiKey;
        keySource = "tenant_personal_key";
        const pCfg = PERSONAL_AI_PROVIDERS[wantedKey.provider];
        if (wantedKey.provider === "gemini") {
          provider = "flash_api";
          personalFallbackModel = pCfg.fastModels[0] ?? "gemini-2.5-flash";
        } else {
          provider = "chat_v1";
          customBaseUrl = pCfg.endpoint.replace(/\/chat\/completions$/, "");
          personalFallbackModel = pCfg.fastModels[0] ?? "gpt-4o-mini";
        }
        if (displayModel.startsWith("roleloop-")) {
          displayModel = personalFallbackModel;
        }
      } else {
        if (provider === "flash_api") {
          apiKey =
            process.env.ROLELOOP_LLM_KEY?.trim() ||
            process.env.GEMINI_API_KEY?.trim() ||
            "";
        }
        if (provider === "chat_v1") apiKey = process.env.OPENAI_API_KEY?.trim() || "";
        if (provider === "messages_v1") apiKey = process.env.ANTHROPIC_API_KEY?.trim() || "";
        if (provider === "local_v1") {
          apiKey = "local-token";
          keySource = "local_default";
        } else if (apiKey) {
          keySource = "server_env";
        }
      }
    }
  }

  // Prevent server-managed API key exfiltration to attacker-controlled custom Base URLs
  if (keySource === "server_env" && config.baseUrl?.trim()) {
    throw new Error(
      "Custom Base URL is not allowed when using RoleLoop's server-managed API key. Please attach your own BYOK credential in Credentials Vault to use a custom Base URL."
    );
  }

  const maxTurns = Math.max(2, Math.min(20, config.memoryWindow ?? TENANT_MEMORY_MAX_TURNS));
  const memKey = `${tenantId}::${workflowId}::${config.memoryKey || nodeId}`;
  const history = config.memoryEnabled ? await loadAgentMemoryTurns(tenantId, memKey) : [];

  const matches =
    params.knowledgeMatches && params.knowledgeMatches.length > 0
      ? params.knowledgeMatches
      : config.knowledgeText || (config.knowledgeDocs && config.knowledgeDocs.length > 0)
        ? retrieveKnowledgeChunks({
            query: resolvedUserPrompt,
            knowledgeText: config.knowledgeText,
            knowledgeDocs: config.knowledgeDocs,
            topK: config.knowledgeTopK ?? 4,
          })
        : [];
  const knowledgeBlock = formatKnowledgeContextBlock(matches);

  const structuredInstructions = config.structuredJson
    ? `\n\nRespond with ONE raw JSON object as plain text matching this schema shape (do NOT call any tool named "JSON" and do NOT wrap in markdown code fences): ${config.jsonSchemaHint || '{"priority":"high|normal","summary":"string","reply":"string"}'}`
    : "";

  const knowledgeInstructions = knowledgeBlock
    ? `\n\n### Grounded Knowledge Base Citations\n${knowledgeBlock}\nUse these verified citations when answering.`
    : "";

  const fullInstructions = `${resolvedSystemPrompt || "You are a helpful RoleLoop workflow AI agent."}${knowledgeInstructions}${structuredInstructions}`;

  const runSandboxFallback = async (): Promise<AgentRunResult> => {
    const isUrgent = /\b(urgent|friday|120|high|fail(?:ed|ing)?|critical|down|error|pro\s+plan)\b/i.test(resolvedUserPrompt);
    const priorityVal = isUrgent ? "high" : "normal";
    const mcpNote = mcpEndpoints.length > 0 ? ` [${mcpEndpoints.length} MCP endpoint(s) attached]` : "";
    const kbSnippet =
      matches.length > 0
        ? ` [Knowledge: ${matches[0].sourceName} — ${matches[0].text.slice(0, 120)}${matches[0].text.length > 120 ? "..." : ""}]`
        : "";
    const summaryText = `Analyzed workflow input (${resolvedUserPrompt.slice(0, 90)}${resolvedUserPrompt.length > 90 ? "..." : ""}). Priority=${priorityVal}.${mcpNote}${kbSnippet} (Attach a BYOK API key in Credentials Vault for live inference.)`;
    const structuredObj = config.structuredJson
      ? {
          priority: priorityVal,
          summary: summaryText,
          reply: matches.length > 0
            ? `Based on ${matches[0].sourceName}: ${matches[0].text.slice(0, 180)}`
            : isUrgent
              ? "Escalating high-priority request for immediate follow-up."
              : "Logged request for standard processing.",
        }
      : null;

    if (config.memoryEnabled) {
      const nextTurns = [
        ...history,
        { role: "user" as const, content: resolvedUserPrompt },
        { role: "assistant" as const, content: summaryText },
      ].slice(-maxTurns);
      await saveAgentMemoryTurns(tenantId, memKey, nextTurns);
    }

    return {
      text: structuredObj ? JSON.stringify(structuredObj) : summaryText,
      object: structuredObj,
      toolCalls: [],
      tokenUsage: { promptTokens: 0, completionTokens: 0, totalTokens: 0, estimatedCostUsd: 0 },
      provider,
      model: displayModel,
      mode: "dry_run_no_key",
      ...(matches.length > 0 ? { knowledgeMatches: matches } : {}),
    };
  };

  // Zero-cost sandbox simulation when no BYOK secret is attached yet
  if (!apiKey) {
    return runSandboxFallback();
  }

  const isGroqKey = apiKey.startsWith("gsk_");
  if (provider === "chat_v1" && !customBaseUrl && isGroqKey) {
    customBaseUrl = "https://api.groq.com/openai/v1";
  }
  const runtimeModelId =
    personalFallbackModel && keySource === "tenant_personal_key"
      ? personalFallbackModel
      : resolveRuntimeModelId(provider, displayModel, isGroqKey);

  const noRedirectFetch: typeof fetch = (input, init) =>
    fetch(input, { ...init, redirect: "manual" });

  let languageModel: AgentModelConfig;
  if (provider === "chat_v1") {
    if (customBaseUrl) {
      await assertSafePublicTargetUrlWithDns(customBaseUrl);
    }
    const { createOpenAI } = await import("@ai-sdk/openai");
    const chatClient = createOpenAI({
      apiKey,
      ...(customBaseUrl ? { baseURL: customBaseUrl, fetch: noRedirectFetch } : {}),
    });
    // Use .chat() so @ai-sdk/openai sends /chat/completions instead of OpenAI-only /responses
    languageModel = chatClient.chat(runtimeModelId) as unknown as AgentModelConfig;
  } else if (provider === "messages_v1") {
    if (customBaseUrl) {
      await assertSafePublicTargetUrlWithDns(customBaseUrl);
    }
    const { createAnthropic } = await import("@ai-sdk/anthropic");
    const msgClient = createAnthropic({
      apiKey,
      ...(customBaseUrl ? { baseURL: customBaseUrl, fetch: noRedirectFetch } : {}),
    });
    languageModel = msgClient(runtimeModelId) as unknown as AgentModelConfig;
  } else if (provider === "local_v1") {
    const localUrl = customBaseUrl || "https://localhost.invalid/v1";
    await assertSafePublicTargetUrlWithDns(localUrl);
    const { createOpenAI } = await import("@ai-sdk/openai");
    const compat = createOpenAI({
      apiKey: apiKey || "local-token",
      baseURL: localUrl,
      fetch: noRedirectFetch,
    });
    languageModel = compat.chat(runtimeModelId) as unknown as AgentModelConfig;
  } else {
    if (customBaseUrl) {
      await assertSafePublicTargetUrlWithDns(customBaseUrl);
    }
    const { createGoogleGenerativeAI } = await import("@ai-sdk/google");
    const flashClient = createGoogleGenerativeAI({
      apiKey,
      ...(customBaseUrl ? { baseURL: customBaseUrl, fetch: noRedirectFetch } : {}),
    });
    languageModel = flashClient(runtimeModelId) as unknown as AgentModelConfig;
  }

  const internalActionSink: Array<{ action: string; detail: string; ts: string }> = [];
  // Structured-JSON agents with Groq / OpenAI-compatible keys can trigger pseudo-tool errors ("attempted to call tool 'JSON'")
  // if unneeded tools are sent in request.tools, so omit default internal tools unless explicitly configured or MCP is attached.
  const requestedToolList =
    config.enabledTools !== undefined
      ? config.enabledTools
      : config.structuredJson
        ? []
        : (["roleloop_action"] as Array<"http_request" | "roleloop_action">);
  const attachToolsUpfront = !(isGroqKey && config.structuredJson && mcpEndpoints.length === 0);
  const tools = attachToolsUpfront
    ? await buildAgentTools(tenantId, requestedToolList, mcpEndpoints, internalActionSink)
    : {};

  const messages: Array<
    { role: "user"; content: string } | { role: "assistant"; content: string }
  > = [
    ...history.map((m) =>
      m.role === "assistant"
        ? { role: "assistant" as const, content: m.content }
        : { role: "user" as const, content: m.content }
    ),
    { role: "user" as const, content: resolvedUserPrompt },
  ];

  const temperature =
    typeof config.temperature === "number"
      ? Math.max(0, Math.min(1, config.temperature))
      : 0.3;

  const runGenerate = async (toolSet: Record<string, AgentTool>) => {
    const { Agent } = await import("@mastra/core/agent");
    const agent = new Agent({
      id: `wf-agent-${tenantId}-${nodeId}`.slice(0, 64),
      name: `Workflow Agent ${nodeId}`,
      instructions: fullInstructions,
      model: languageModel,
      tools: toolSet,
    });
    return agent.generate(messages, {
      maxSteps: Object.keys(toolSet).length > 0 ? 3 : 1,
      modelSettings: { temperature },
    });
  };

  let result: AgentGenerateResult;
  try {
    result = await runGenerate(tools);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    const isToolValidationErr =
      /tool call validation failed|attempted to call tool|tool_use_failed|tool choice|does not support tools/i.test(
        msg
      );
    if (isToolValidationErr && Object.keys(tools).length > 0) {
      result = await runGenerate({});
    } else if (keySource === "server_env") {
      return runSandboxFallback();
    } else if (/bound service account is deleted or disabled/i.test(msg)) {
      throw new Error(
        "Your saved Flash API key was rejected because its cloud project is deleted or disabled. Create a fresh API key in an active project and re-save it in Vault."
      );
    } else {
      throw err;
    }
  }

  const text = result.text ?? "";
  const extractedObj = config.structuredJson ? extractJsonObject(text) : null;
  const parsedObj = config.structuredJson
    ? (extractedObj ?? {
        priority: "normal",
        summary: text.slice(0, 180) || "Agent response received",
        reply: text,
      })
    : null;
  const usageRaw = result.usage as
    | { inputTokens?: number; outputTokens?: number; totalTokens?: number }
    | undefined;
  const promptTokens = Number(usageRaw?.inputTokens ?? 0);
  const completionTokens = Number(usageRaw?.outputTokens ?? 0);
  const totalTokens = Number(usageRaw?.totalTokens ?? promptTokens + completionTokens);

  if (config.memoryEnabled) {
    const nextTurns = [
      ...history,
      { role: "user" as const, content: resolvedUserPrompt },
      { role: "assistant" as const, content: text },
    ].slice(-maxTurns);
    await saveAgentMemoryTurns(tenantId, memKey, nextTurns);
  }

  const toolCalls = Array.isArray(result.toolCalls)
    ? result.toolCalls.map((tc) => ({
        toolName: String((tc as { payload?: { toolName?: string } }).payload?.toolName ?? "tool"),
        args: (tc as { payload?: { args?: unknown } }).payload?.args ?? {},
      }))
    : [];

  return {
    text,
    object: parsedObj,
    toolCalls,
    ...(internalActionSink.length > 0 ? { internalActions: internalActionSink } : {}),
    tokenUsage: {
      promptTokens,
      completionTokens,
      totalTokens,
      estimatedCostUsd: estimateUsdCost(provider, totalTokens),
    },
    provider,
    model: displayModel,
    mode: "live",
    ...(matches.length > 0 ? { knowledgeMatches: matches } : {}),
  };
}
