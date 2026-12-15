export type WorkflowNodeCategory = "trigger" | "agent" | "logic" | "action";

export type WorkflowNodeKind =
  | "trigger_manual"
  | "trigger_webhook"
  | "trigger_cron"
  | "trigger_event"
  | "ai_agent"
  | "logic_if"
  | "logic_switch"
  | "logic_delay"
  | "logic_transform"
  | "action_http"
  | "action_roleloop"
  | "action_output";

export type WorkflowProviderId =
  | "openai"
  | "anthropic"
  | "google"
  | "ollama"
  | "http_bearer";

export type WorkflowStatus = "draft" | "published";
export type WorkflowRunStatus = "queued" | "running" | "success" | "error" | "cancelled";
export type WorkflowStepStatus = "idle" | "running" | "success" | "error" | "skipped";

export interface WorkflowNodeConfig {
  // Trigger configs
  samplePayloadJson?: string;
  cronExpression?: string;
  eventName?: "task_submitted" | "qualifier_completed" | "project_shipped" | "manual";

  // AI Agent configs (Mastra)
  provider?: "openai" | "anthropic" | "google" | "ollama";
  model?: string;
  credentialId?: string;
  baseUrl?: string;
  systemPrompt?: string;
  userPrompt?: string;
  temperature?: number;
  memoryEnabled?: boolean;
  memoryKey?: string;
  structuredJson?: boolean;
  jsonSchemaHint?: string;
  enabledTools?: Array<"http_request" | "roleloop_action">;

  // Logic configs
  conditionLeft?: string;
  conditionOp?: "equals" | "not_equals" | "contains" | "gt" | "lt" | "exists" | "is_empty";
  conditionRight?: string;
  switchExpression?: string;
  switchCases?: string[];
  delayMs?: number;
  transformTemplateJson?: string;

  // Action configs
  httpMethod?: "GET" | "POST" | "PUT" | "DELETE";
  httpUrl?: string;
  httpHeadersJson?: string;
  httpBodyJson?: string;
  roleloopAction?: "save_note" | "log_audit" | "award_xp";
  roleloopPayload?: string;
  outputTemplateJson?: string;
}

export interface WorkflowGraphNode {
  id: string;
  kind: WorkflowNodeKind;
  label: string;
  position: { x: number; y: number };
  config: WorkflowNodeConfig;
}

export interface WorkflowGraphEdge {
  id: string;
  source: string;
  target: string;
  sourceHandle?: string;
  targetHandle?: string;
  label?: string;
}

export interface WorkflowSettings {
  timeoutMs: number;
  maxRetries: number;
}

export interface WorkflowRecord {
  id: string;
  tenantId: string;
  createdBy: string;
  name: string;
  description: string;
  status: WorkflowStatus;
  activeVersionId: string;
  createdAt: string;
  updatedAt: string;
}

export interface WorkflowVersionRecord {
  id: string;
  workflowId: string;
  tenantId: string;
  versionNum: number;
  nodes: WorkflowGraphNode[];
  edges: WorkflowGraphEdge[];
  settings: WorkflowSettings;
  createdAt: string;
}

export interface WorkflowTokenUsage {
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
  estimatedCostUsd: number;
}

export interface WorkflowStepLogRecord {
  id: string;
  runId: string;
  tenantId: string;
  nodeId: string;
  nodeLabel: string;
  nodeKind: WorkflowNodeKind;
  status: WorkflowStepStatus;
  attempt: number;
  input: unknown;
  output: unknown;
  errorMessage?: string;
  tokenUsage?: WorkflowTokenUsage;
  durationMs: number;
  createdAt: string;
}

export interface WorkflowRunRecord {
  id: string;
  workflowId: string;
  versionId: string;
  tenantId: string;
  triggerType: string;
  status: WorkflowRunStatus;
  triggerPayload: unknown;
  finalOutput: unknown;
  totalTokens: number;
  estimatedCostUsd: number;
  startedAt: string;
  finishedAt?: string;
  errorMessage?: string;
}

export interface WorkflowCredentialMeta {
  id: string;
  tenantId: string;
  name: string;
  provider: WorkflowProviderId;
  maskedHint: string;
  baseUrl?: string;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface WorkflowCredentialStored extends WorkflowCredentialMeta {
  encryptedSecret: unknown;
}

export interface WorkflowWebhookRecord {
  id: string;
  workflowId: string;
  tenantId: string;
  pathToken: string;
  method: "POST" | "GET";
  isActive: boolean;
  hasHmacSecret: boolean;
  createdAt: string;
}

export interface WorkflowWebhookStored extends WorkflowWebhookRecord {
  encryptedHmacSecret?: unknown;
}

/**
 * Deterministic multi-tenant scope resolver using RoleLoop's User / Institution model.
 * Non-open-cohort org/campus seats share `org:<institutionId>`; individual Pro users get `user:<userId>`.
 */
export function resolveWorkflowTenantId(actor: {
  id: string;
  institutionId?: string;
  userType?: string;
}): string {
  const inst = actor.institutionId?.trim();
  if (
    inst &&
    inst !== "inst-open-cohort" &&
    inst !== "inst-ind"
  ) {
    return `org:${inst}`;
  }
  return `user:${actor.id}`;
}
