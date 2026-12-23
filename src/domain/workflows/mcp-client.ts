import { assertSafePublicTargetUrlWithDns, safeJsonParse } from "./expressions";
import { pinnedPublicHttpRequest } from "./pinned-http";

export interface McpToolDescriptor {
  name: string;
  description: string;
  inputSchema?: Record<string, unknown>;
}

/**
 * Connects to an external tenant-specified HTTPS MCP JSON-RPC 2.0 endpoint
 * (`tools/list`) with strict SSRF protection & short timeouts.
 */
export async function listMcpServerTools(
  rawUrl: string,
  authHeader?: string
): Promise<McpToolDescriptor[]> {
  const safeUrl = await assertSafePublicTargetUrlWithDns(rawUrl);
  const res = await pinnedPublicHttpRequest({
    url: safeUrl.toString(),
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(authHeader ? { Authorization: authHeader } : {}),
    },
    body: JSON.stringify({
      jsonrpc: "2.0",
      id: "rl_mcp_list",
      method: "tools/list",
      params: {},
    }),
    timeoutMs: 5000,
  });

  const text = res.text;
  if (!res.ok) {
    throw new Error(`MCP tools/list HTTP ${res.status}: ${text.slice(0, 160)}`);
  }

  const parsed = safeJsonParse<{
    result?: { tools?: Array<{ name?: string; description?: string; inputSchema?: Record<string, unknown> }> };
  }>(text, {});
  const tools = Array.isArray(parsed.result?.tools) ? parsed.result!.tools : [];
  return tools
    .filter((t) => typeof t?.name === "string" && t.name.trim().length > 0)
    .slice(0, 12)
    .map((t) => ({
      name: t.name!.trim(),
      description: String(t.description || `Remote MCP tool ${t.name}`),
      inputSchema: t.inputSchema,
    }));
}

export async function callMcpServerTool(params: {
  serverUrl: string;
  toolName: string;
  args: Record<string, unknown>;
  authHeader?: string;
}): Promise<unknown> {
  const safeUrl = await assertSafePublicTargetUrlWithDns(params.serverUrl);
  const res = await pinnedPublicHttpRequest({
    url: safeUrl.toString(),
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(params.authHeader ? { Authorization: params.authHeader } : {}),
    },
    body: JSON.stringify({
      jsonrpc: "2.0",
      id: `rl_mcp_${Date.now()}`,
      method: "tools/call",
      params: {
        name: params.toolName,
        arguments: params.args ?? {},
      },
    }),
    timeoutMs: 8000,
  });

  const text = res.text;
  if (!res.ok) {
    throw new Error(`MCP tools/call HTTP ${res.status}: ${text.slice(0, 200)}`);
  }
  const parsed = safeJsonParse<{ result?: unknown; error?: { message?: string } }>(text, {});
  if (parsed.error?.message) {
    throw new Error(`MCP tool error: ${parsed.error.message}`);
  }
  return parsed.result ?? text.slice(0, 2000);
}
