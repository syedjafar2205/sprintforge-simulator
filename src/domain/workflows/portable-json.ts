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

const BLOCKED_KEYS = new Set([
  "__proto__",
  "constructor",
  "prototype",
  "__defineGetter__",
  "__defineSetter__",
  "__lookupGetter__",
  "__lookupSetter__",
]);

const RESERVED_NODE_IDS = new Set([
  ...BLOCKED_KEYS,
  "trigger",
  "input",
]);

function stripBlockedKeysDeep(value: unknown, seen = new WeakSet<object>()): unknown {
  if (value === null || typeof value !== "object") {
    return value;
  }
  if (seen.has(value)) {
    return undefined;
  }
  seen.add(value);
  if (Array.isArray(value)) {
    return value.map((item) => stripBlockedKeysDeep(item, seen));
  }
  const out: Record<string, unknown> = {};
  for (const key of Object.keys(value as Record<string, unknown>)) {
    if (BLOCKED_KEYS.has(key)) continue;
    out[key] = stripBlockedKeysDeep((value as Record<string, unknown>)[key], seen);
  }
  return out;
}

const PortableNodeSchema = z.object({
  id: z
    .string()
    .min(1)
    .max(80)
    .refine((id) => !RESERVED_NODE_IDS.has(id), {
      message: "Reserved or disallowed node id",
    }),
  kind: z.enum(ALLOWED_NODE_KINDS),
  label: z.string().min(1).max(120),
  position: z.object({
    x: z.number().finite(),
    y: z.number().finite(),
  }),
  config: z
    .record(z.string(), z.unknown())
    .optional()
    .default({})
    .transform((cfg) => stripBlockedKeysDeep(cfg) as Record<string, unknown>),
  disabled: z.boolean().optional(),
  pinnedDataJson: z.string().optional(),
  settings: z
    .record(z.string(), z.unknown())
    .optional()
    .transform((s) => (s ? (stripBlockedKeysDeep(s) as Record<string, unknown>) : undefined)),
});

const PortableEdgeSchema = z.object({
  id: z.string().min(1).max(80),
  source: z.string().min(1).max(80),
  target: z.string().min(1).max(80),
  sourceHandle: z.string().optional(),
  targetHandle: z.string().optional(),
  label: z.string().optional(),
});

export const PortableWorkflowSchema = z
  .object({
    schemaVersion: z.number().optional(),
    name: z.string().min(1).max(120).optional(),
    description: z.string().max(400).optional(),
    tags: z.array(z.string().max(32)).max(12).optional(),
    nodes: z.array(PortableNodeSchema).max(150),
    edges: z.array(PortableEdgeSchema).max(300).optional().default([]),
    exportedAt: z.string().optional(),
  })
  .superRefine((wf, ctx) => {
    const seenIds = new Set<string>();
    for (let i = 0; i < wf.nodes.length; i += 1) {
      const nodeId = wf.nodes[i].id;
      if (seenIds.has(nodeId)) {
        ctx.addIssue({
          code: "custom",
          path: ["nodes", i, "id"],
          message: `Duplicate node id "${nodeId}"`,
        });
      }
      seenIds.add(nodeId);
    }
    for (let i = 0; i < wf.edges.length; i += 1) {
      const edge = wf.edges[i];
      if (!seenIds.has(edge.source)) {
        ctx.addIssue({
          code: "custom",
          path: ["edges", i, "source"],
          message: `Edge source "${edge.source}" references missing node`,
        });
      }
      if (!seenIds.has(edge.target)) {
        ctx.addIssue({
          code: "custom",
          path: ["edges", i, "target"],
          message: `Edge target "${edge.target}" references missing node`,
        });
      }
    }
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
  const cfg = (stripBlockedKeysDeep(node.config ?? {}) ?? {}) as Record<string, unknown>;
  delete cfg.credentialId;
  delete cfg.httpCredentialId;
  delete cfg.mcpCredentialId;

  const cleanSettings = node.settings
    ? ((stripBlockedKeysDeep(node.settings) ?? {}) as Record<string, unknown>)
    : undefined;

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
    ...(cleanSettings ? { settings: cleanSettings } : {}),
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
