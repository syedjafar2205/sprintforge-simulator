import { z } from "zod";
import type { WorkflowGraphEdge, WorkflowGraphNode, WorkflowNodeKind } from "./types";

const ALLOWED_NODE_KINDS: [WorkflowNodeKind, ...WorkflowNodeKind[]] = [
  "trigger_manual",
  "trigger_webhook",
  "trigger_cron",
  "trigger_event",
  "trigger_form",
  "ai_agent",
  "sub_model",
  "sub_memory",
  "sub_tool",
  "sub_mcp",
  "sub_knowledge",
  "logic_if",
  "logic_switch",
  "logic_delay",
  "logic_transform",
  "logic_code",
  "logic_loop",
  "logic_merge",
  "logic_approval",
  "action_http",
  "action_connector",
  "action_email",
  "action_subworkflow",
  "action_roleloop",
  "action_output",
  "sticky_note",
];

const PortableNodeSchema = z.object({
  id: z.string().min(1).max(80),
  kind: z.enum(ALLOWED_NODE_KINDS),
  label: z.string().min(1).max(120),
  position: z.object({
    x: z.number().finite(),
    y: z.number().finite(),
  }),
  config: z.record(z.string(), z.unknown()).optional().default({}),
  disabled: z.boolean().optional(),
  pinnedDataJson: z.string().optional(),
  settings: z.record(z.string(), z.unknown()).optional(),
});

const PortableEdgeSchema = z.object({
  id: z.string().min(1).max(80),
  source: z.string().min(1).max(80),
  target: z.string().min(1).max(80),
  sourceHandle: z.string().optional(),
  targetHandle: z.string().optional(),
  label: z.string().optional(),
});

export const PortableWorkflowSchema = z.object({
  schemaVersion: z.number().optional(),
  name: z.string().min(1).max(120).optional(),
  description: z.string().max(400).optional(),
  tags: z.array(z.string().max(32)).max(12).optional(),
  nodes: z.array(PortableNodeSchema).max(150),
  edges: z.array(PortableEdgeSchema).max(300).optional().default([]),
  exportedAt: z.string().optional(),
});

export interface PortableWorkflowDocument {
  schemaVersion: 1;
  name: string;
  description: string;
  tags: string[];
  nodes: WorkflowGraphNode[];
  edges: WorkflowGraphEdge[];
  exportedAt: string;
}

function stripNodeCredentials(node: WorkflowGraphNode): WorkflowGraphNode {
  const cfg = { ...(node.config ?? {}) };
  delete cfg.credentialId;
  delete cfg.httpCredentialId;
  delete cfg.mcpCredentialId;

  return {
    id: node.id,
    kind: node.kind,
    label: node.label,
    position: {
      x: Math.round(node.position?.x ?? 0),
      y: Math.round(node.position?.y ?? 0),
    },
    config: cfg,
    ...(node.disabled ? { disabled: true } : {}),
    ...(node.pinnedDataJson ? { pinnedDataJson: node.pinnedDataJson } : {}),
    ...(node.settings ? { settings: { ...node.settings } } : {}),
  };
}

/**
 * Produces a portable JSON export of a workflow with all Vault credential IDs stripped cleanly.
 */
export function exportWorkflowToPortableJson(params: {
  name: string;
  description?: string;
  tags?: string[];
  nodes: WorkflowGraphNode[];
  edges: WorkflowGraphEdge[];
}): PortableWorkflowDocument {
  return {
    schemaVersion: 1,
    name: params.name.trim() || "Untitled AI Workflow",
    description: (params.description ?? "").trim(),
    tags: Array.isArray(params.tags) ? params.tags.filter(Boolean).slice(0, 8) : [],
    nodes: params.nodes.map(stripNodeCredentials),
    edges: params.edges.map((e) => ({
      id: e.id,
      source: e.source,
      target: e.target,
      ...(e.sourceHandle ? { sourceHandle: e.sourceHandle } : {}),
      ...(e.targetHandle ? { targetHandle: e.targetHandle } : {}),
      ...(e.label ? { label: e.label } : {}),
    })),
    exportedAt: new Date().toISOString(),
  };
}

/**
 * Parses and schema-validates an imported workflow JSON document while stripping any credential references.
 */
export function validateAndParseImportedWorkflowJson(rawText: string):
  | {
      ok: true;
      data: {
        name: string;
        description: string;
        tags: string[];
        nodes: WorkflowGraphNode[];
        edges: WorkflowGraphEdge[];
      };
    }
  | { ok: false; error: string } {
  let rawObj: unknown;
  try {
    rawObj = JSON.parse(rawText);
  } catch {
    return { ok: false, error: "Invalid JSON syntax." };
  }

  const parsed = PortableWorkflowSchema.safeParse(rawObj);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0];
    return {
      ok: false,
      error: `Invalid workflow schema (${firstIssue?.path.join(".") || "root"}): ${firstIssue?.message || "check nodes/edges"}`,
    };
  }

  const cleanNodes = parsed.data.nodes.map((n) =>
    stripNodeCredentials(n as unknown as WorkflowGraphNode)
  );
  const cleanEdges: WorkflowGraphEdge[] = parsed.data.edges.map((e) => ({
    id: e.id,
    source: e.source,
    target: e.target,
    ...(e.sourceHandle ? { sourceHandle: e.sourceHandle } : {}),
    ...(e.targetHandle ? { targetHandle: e.targetHandle } : {}),
    ...(e.label ? { label: e.label } : {}),
  }));

  return {
    ok: true,
    data: {
      name: (parsed.data.name ?? "Imported AI Workflow").trim(),
      description: (parsed.data.description ?? "").trim(),
      tags: parsed.data.tags ?? [],
      nodes: cleanNodes,
      edges: cleanEdges,
    },
  };
}
