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

const TENANT_MEMORY_MAX_TURNS = 10;
const MAX_TOOL_STEPS = 3;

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

export interface AttachedMcpEndpoint {
  serverUrl: string;
  credentialId?: string;
}

interface AgentToolDef {
  id: string;
  description: string;
  parameters: Record<string, unknown>;
  execute: (args: Record<string, unknown>) => Promise<unknown>;
}

interface ChatTurn {
  role: "user" | "assistant";
  content: string;
}

interface ProviderGenerateResult {
  text: string;
  toolCalls: Array<{ toolName: string; args: unknown }>;
  usage: { inputTokens: number; outputTokens: number; totalTokens: number };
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

async function buildAgentTools(
  tenantId: string,
  enabledTools: Array<"http_request" | "roleloop_action">,
  mcpEndpoints: AttachedMcpEndpoint[],
  internalActionSink: Array<{ action: string; detail: string; ts: string }>
): Promise<Record<string, AgentToolDef>> {
  const tools: Record<string, AgentToolDef> = {};

  if (enabledTools.includes("http_request")) {
    tools.http_request = {
      id: "http_request",
      description:
        "Fetch JSON or text from a public HTTPS API URL (SSRF-guarded, no private/local IPs).",
      parameters: {
        type: "object",
        properties: {
          url: { type: "string", description: "Public https:// URL" },
          method: { type: "string", enum: ["GET", "POST"], description: "HTTP method" },
          bodyJson: { type: "string", description: "Optional JSON request body string" },
        },
        required: ["url"],
      },
      execute: async (input) => {
        const url = String(input.url ?? "");
        const method = input.method === "POST" ? "POST" : "GET";
        const bodyJson = typeof input.bodyJson === "string" ? input.bodyJson : undefined;
        const safeUrl = await assertSafePublicTargetUrlWithDns(url);
        const res = await pinnedPublicHttpRequest({
          url: safeUrl.toString(),
          method,
          headers: { "Content-Type": "application/json" },
          body: method === "POST" && bodyJson ? bodyJson : undefined,
          timeoutMs: 8000,
        });
        return {
          status: res.status,
          ok: res.ok,
          body: res.text.slice(0, 4000),
        };
      },
    };
  }

  if (enabledTools.includes("roleloop_action")) {
    tools.roleloop_action = {
      id: "roleloop_action",
      description:
        "Record a scoped workflow note, escalation alert, or audit entry inside this tenant workspace.",
      parameters: {
        type: "object",
        properties: {
          actionType: {
            type: "string",
            enum: ["save_note", "log_audit", "escalate"],
          },
          summary: { type: "string", description: "Concise action summary (3-500 chars)" },
        },
        required: ["summary"],
      },
      execute: async (input) => {
        const actionType =
          input.actionType === "log_audit" || input.actionType === "escalate"
            ? input.actionType
            : "save_note";
        const summary = String(input.summary ?? "").slice(0, 500);
        const entry = {
          action: `${tenantId}:${actionType}`,
          detail: summary,
          ts: new Date().toISOString(),
        };
        internalActionSink.push(entry);
        return { recorded: true, ...entry };
      },
    };
  }

  for (const ep of mcpEndpoints.slice(0, 4)) {
    try {
      const authHeader = await resolveCredentialAuthHeader(tenantId, ep.credentialId);
      const discovered = await listMcpServerTools(ep.serverUrl, authHeader);
      for (const toolDesc of discovered.slice(0, 8)) {
        const safeToolId = `mcp_${toolDesc.name.replace(/[^a-zA-Z0-9_]/g, "_")}`.slice(0, 48);
        tools[safeToolId] = {
          id: safeToolId,
          description: toolDesc.description,
          parameters: { type: "object", properties: {} },
          execute: async (args) =>
            callMcpServerTool({
              serverUrl: ep.serverUrl,
              toolName: toolDesc.name,
              args,
              authHeader,
            }),
        };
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

function addUsage(
  acc: { inputTokens: number; outputTokens: number; totalTokens: number },
  prompt: number,
  completion: number,
  total?: number
) {
  acc.inputTokens += Number(prompt || 0);
  acc.outputTokens += Number(completion || 0);
  acc.totalTokens += Number(total ?? (prompt || 0) + (completion || 0));
}

async function readErrorBody(res: Response): Promise<string> {
  const raw = await res.text().catch(() => "");
  const parsed = safeJsonParse<{ error?: { message?: string } | string; message?: string } | null>(
    raw,
    null
  );
  if (typeof parsed?.error === "string") return parsed.error;
  if (parsed?.error?.message) return parsed.error.message;
  if (parsed?.message) return parsed.message;
  return raw.slice(0, 300) || `HTTP ${res.status}`;
}

async function runOpenAiCompatAgent(opts: {
  baseUrl: string;
  apiKey: string;
  model: string;
  system: string;
  history: ChatTurn[];
  temperature: number;
  tools: Record<string, AgentToolDef>;
  fetchImpl: typeof fetch;
}): Promise<ProviderGenerateResult> {
  const cleanBase = opts.baseUrl.replace(/\/+$/, "");
  const endpoint = cleanBase.endsWith("/chat/completions")
    ? cleanBase
    : `${cleanBase}/chat/completions`;
  const toolList = Object.values(opts.tools);
  const openAiTools = toolList.map((t) => ({
    type: "function",
    function: { name: t.id, description: t.description, parameters: t.parameters },
  }));
  const messages: Array<Record<string, unknown>> = [
    { role: "system", content: opts.system },
    ...opts.history.map((m) => ({ role: m.role, content: m.content })),
  ];
  const recordedCalls: Array<{ toolName: string; args: unknown }> = [];
  const usage = { inputTokens: 0, outputTokens: 0, totalTokens: 0 };
  const maxSteps = toolList.length > 0 ? MAX_TOOL_STEPS : 1;
  let lastText = "";

  for (let step = 0; step < maxSteps; step++) {
    const res = await opts.fetchImpl(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${opts.apiKey}`,
      },
      body: JSON.stringify({
        model: opts.model,
        messages,
        temperature: opts.temperature,
        ...(openAiTools.length > 0 ? { tools: openAiTools } : {}),
      }),
    });
    if (!res.ok) throw new Error(await readErrorBody(res));
    const json = (await res.json()) as {
      choices?: Array<{
        message?: {
          content?: string | null;
          tool_calls?: Array<{
            id?: string;
            function?: { name?: string; arguments?: string };
          }>;
        };
      }>;
      usage?: { prompt_tokens?: number; completion_tokens?: number; total_tokens?: number };
    };
    addUsage(
      usage,
      json.usage?.prompt_tokens ?? 0,
      json.usage?.completion_tokens ?? 0,
      json.usage?.total_tokens
    );
    const msg = json.choices?.[0]?.message;
    lastText = typeof msg?.content === "string" ? msg.content : "";
    const calls = msg?.tool_calls ?? [];
    if (calls.length === 0 || step === maxSteps - 1) {
      break;
    }
    messages.push({ role: "assistant", content: msg?.content ?? null, tool_calls: calls });
    for (const tc of calls) {
      const name = tc.function?.name ?? "";
      const args = safeJsonParse<Record<string, unknown>>(tc.function?.arguments ?? "{}", {});
      recordedCalls.push({ toolName: name, args });
      const toolDef = opts.tools[name];
      let output: unknown = { error: `Unknown tool: ${name}` };
      if (toolDef) {
        try {
          output = await toolDef.execute(args);
        } catch (err) {
          output = { error: err instanceof Error ? err.message : String(err) };
        }
      }
      messages.push({
        role: "tool",
        tool_call_id: tc.id ?? name,
        content: JSON.stringify(output).slice(0, 6000),
      });
    }
  }

  return { text: lastText, toolCalls: recordedCalls, usage };
}

async function runAnthropicAgent(opts: {
  baseUrl: string;
  apiKey: string;
  model: string;
  system: string;
  history: ChatTurn[];
  temperature: number;
  tools: Record<string, AgentToolDef>;
  fetchImpl: typeof fetch;
}): Promise<ProviderGenerateResult> {
  const cleanBase = opts.baseUrl.replace(/\/+$/, "");
  const endpoint = cleanBase.endsWith("/messages")
    ? cleanBase
    : cleanBase.endsWith("/v1")
      ? `${cleanBase}/messages`
      : `${cleanBase}/v1/messages`;
  const toolList = Object.values(opts.tools);
  const anthropicTools = toolList.map((t) => ({
    name: t.id,
    description: t.description,
    input_schema: t.parameters,
  }));
  const messages: Array<Record<string, unknown>> = opts.history.map((m) => ({
    role: m.role,
    content: m.content,
  }));
  const recordedCalls: Array<{ toolName: string; args: unknown }> = [];
  const usage = { inputTokens: 0, outputTokens: 0, totalTokens: 0 };
  const maxSteps = toolList.length > 0 ? MAX_TOOL_STEPS : 1;
  let lastText = "";

  for (let step = 0; step < maxSteps; step++) {
    const res = await opts.fetchImpl(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": opts.apiKey,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model: opts.model,
        max_tokens: 1024,
        system: opts.system,
        temperature: opts.temperature,
        messages,
        ...(anthropicTools.length > 0 ? { tools: anthropicTools } : {}),
      }),
    });
    if (!res.ok) throw new Error(await readErrorBody(res));
    const json = (await res.json()) as {
      content?: Array<{
        type?: string;
        text?: string;
        id?: string;
        name?: string;
        input?: Record<string, unknown>;
      }>;
      usage?: { input_tokens?: number; output_tokens?: number };
    };
    addUsage(usage, json.usage?.input_tokens ?? 0, json.usage?.output_tokens ?? 0);
    const blocks = json.content ?? [];
    lastText = blocks
      .filter((b) => b.type === "text" && typeof b.text === "string")
      .map((b) => b.text as string)
      .join("\n");
    const toolUses = blocks.filter((b) => b.type === "tool_use" && b.name);
    if (toolUses.length === 0 || step === maxSteps - 1) {
      break;
    }
    messages.push({ role: "assistant", content: blocks });
    const toolResults: Array<Record<string, unknown>> = [];
    for (const tu of toolUses) {
      const name = tu.name ?? "";
      const args = tu.input ?? {};
      recordedCalls.push({ toolName: name, args });
      const toolDef = opts.tools[name];
      let output: unknown = { error: `Unknown tool: ${name}` };
      if (toolDef) {
        try {
          output = await toolDef.execute(args);
        } catch (err) {
          output = { error: err instanceof Error ? err.message : String(err) };
        }
      }
      toolResults.push({
        type: "tool_result",
        tool_use_id: tu.id ?? name,
        content: JSON.stringify(output).slice(0, 6000),
      });
    }
    messages.push({ role: "user", content: toolResults });
  }

  return { text: lastText, toolCalls: recordedCalls, usage };
}

async function runGeminiAgent(opts: {
  baseUrl: string;
  apiKey: string;
  model: string;
  system: string;
  history: ChatTurn[];
  temperature: number;
  tools: Record<string, AgentToolDef>;
  fetchImpl: typeof fetch;
}): Promise<ProviderGenerateResult> {
  const cleanBase = opts.baseUrl.replace(/\/+$/, "");
  const modelId = opts.model.replace(/^models\//, "");
  const endpoint = `${cleanBase}/models/${encodeURIComponent(modelId)}:generateContent`;
  const toolList = Object.values(opts.tools);
  const functionDeclarations = toolList.map((t) => ({
    name: t.id,
    description: t.description,
    parameters: t.parameters,
  }));
  const contents: Array<Record<string, unknown>> = opts.history.map((m) => ({
    role: m.role === "assistant" ? "model" : "user",
    parts: [{ text: m.content }],
  }));
  const recordedCalls: Array<{ toolName: string; args: unknown }> = [];
  const usage = { inputTokens: 0, outputTokens: 0, totalTokens: 0 };
  const maxSteps = toolList.length > 0 ? MAX_TOOL_STEPS : 1;
  let lastText = "";

  for (let step = 0; step < maxSteps; step++) {
    const res = await opts.fetchImpl(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": opts.apiKey,
      },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: opts.system }] },
        contents,
        generationConfig: { temperature: opts.temperature },
        ...(functionDeclarations.length > 0 ? { tools: [{ functionDeclarations }] } : {}),
      }),
    });
    if (!res.ok) throw new Error(await readErrorBody(res));
    const json = (await res.json()) as {
      candidates?: Array<{
        content?: {
          parts?: Array<{
            text?: string;
            functionCall?: { name?: string; args?: Record<string, unknown> };
          }>;
        };
      }>;
      usageMetadata?: {
        promptTokenCount?: number;
        candidatesTokenCount?: number;
        totalTokenCount?: number;
      };
    };
    addUsage(
      usage,
      json.usageMetadata?.promptTokenCount ?? 0,
      json.usageMetadata?.candidatesTokenCount ?? 0,
      json.usageMetadata?.totalTokenCount
    );
    const parts = json.candidates?.[0]?.content?.parts ?? [];
    lastText = parts
      .filter((p) => typeof p.text === "string")
      .map((p) => p.text as string)
      .join("");
    const calls = parts.filter((p) => p.functionCall?.name);
    if (calls.length === 0 || step === maxSteps - 1) {
      break;
    }
    contents.push({ role: "model", parts });
    const responseParts: Array<Record<string, unknown>> = [];
    for (const part of calls) {
      const name = part.functionCall?.name ?? "";
      const args = part.functionCall?.args ?? {};
      recordedCalls.push({ toolName: name, args });
      const toolDef = opts.tools[name];
      let output: unknown = { error: `Unknown tool: ${name}` };
      if (toolDef) {
        try {
          output = await toolDef.execute(args);
        } catch (err) {
          output = { error: err instanceof Error ? err.message : String(err) };
        }
      }
      responseParts.push({
        functionResponse: {
          name,
          response: { result: output },
        },
      });
    }
    contents.push({ role: "user", parts: responseParts });
  }

  return { text: lastText, toolCalls: recordedCalls, usage };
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
  let keySource: "none" | "tenant_vault" | "tenant_personal_key" | "server_env" | "local_default" =
    "none";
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
    const isUrgent = /\b(urgent|friday|120|high|fail(?:ed|ing)?|critical|down|error|pro\s+plan)\b/i.test(
      resolvedUserPrompt
    );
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
          reply:
            matches.length > 0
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

  let effectiveBaseUrl: string;
  let fetchImpl: typeof fetch = fetch;
  if (provider === "chat_v1") {
    if (customBaseUrl) {
      await assertSafePublicTargetUrlWithDns(customBaseUrl);
      fetchImpl = noRedirectFetch;
    }
    effectiveBaseUrl = customBaseUrl || "https://api.openai.com/v1";
  } else if (provider === "messages_v1") {
    if (customBaseUrl) {
      await assertSafePublicTargetUrlWithDns(customBaseUrl);
      fetchImpl = noRedirectFetch;
    }
    effectiveBaseUrl = customBaseUrl || "https://api.anthropic.com/v1";
  } else if (provider === "local_v1") {
    const localUrl = customBaseUrl || "https://localhost.invalid/v1";
    await assertSafePublicTargetUrlWithDns(localUrl);
    effectiveBaseUrl = localUrl;
    fetchImpl = noRedirectFetch;
  } else {
    if (customBaseUrl) {
      await assertSafePublicTargetUrlWithDns(customBaseUrl);
      fetchImpl = noRedirectFetch;
    }
    effectiveBaseUrl = customBaseUrl || "https://generativelanguage.googleapis.com/v1beta";
  }

  const internalActionSink: Array<{ action: string; detail: string; ts: string }> = [];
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

  const messages: ChatTurn[] = [
    ...history.map((m) => ({
      role: m.role === "assistant" ? ("assistant" as const) : ("user" as const),
      content: m.content,
    })),
    { role: "user", content: resolvedUserPrompt },
  ];

  const temperature =
    typeof config.temperature === "number"
      ? Math.max(0, Math.min(1, config.temperature))
      : 0.3;

  const runGenerate = (toolSet: Record<string, AgentToolDef>) => {
    const common = {
      baseUrl: effectiveBaseUrl,
      apiKey,
      model: runtimeModelId,
      system: fullInstructions,
      history: messages,
      temperature,
      tools: toolSet,
      fetchImpl,
    };
    if (provider === "messages_v1") return runAnthropicAgent(common);
    if (provider === "flash_api") return runGeminiAgent(common);
    return runOpenAiCompatAgent(common);
  };

  let result: ProviderGenerateResult;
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

  if (config.memoryEnabled) {
    const nextTurns = [
      ...history,
      { role: "user" as const, content: resolvedUserPrompt },
      { role: "assistant" as const, content: text },
    ].slice(-maxTurns);
    await saveAgentMemoryTurns(tenantId, memKey, nextTurns);
  }

  return {
    text,
    object: parsedObj,
    toolCalls: result.toolCalls,
    ...(internalActionSink.length > 0 ? { internalActions: internalActionSink } : {}),
    tokenUsage: {
      promptTokens: result.usage.inputTokens,
      completionTokens: result.usage.outputTokens,
      totalTokens: result.usage.totalTokens,
      estimatedCostUsd: estimateUsdCost(provider, result.usage.totalTokens),
    },
    provider,
    model: displayModel,
    mode: "live",
    ...(matches.length > 0 ? { knowledgeMatches: matches } : {}),
  };
}
