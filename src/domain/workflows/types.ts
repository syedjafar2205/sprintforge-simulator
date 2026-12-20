export type WorkflowNodeCategory =
  | "trigger"
  | "agent"
  | "logic"
  | "action"
  | "subnode"
  | "annotation";

export type WorkflowNodeKind =
  | "trigger_manual"
  | "trigger_webhook"
  | "trigger_cron"
  | "trigger_event"
  | "trigger_form"
  | "ai_agent"
  | "sub_model"
  | "sub_memory"
  | "sub_tool"
  | "sub_mcp"
  | "sub_knowledge"
  | "logic_if"
  | "logic_switch"
  | "logic_delay"
  | "logic_transform"
  | "logic_code"
  | "logic_loop"
  | "logic_merge"
  | "logic_approval"
  | "action_http"
  | "action_connector"
  | "action_email"
  | "action_subworkflow"
  | "action_roleloop"
  | "action_output"
  | "sticky_note";

export type WorkflowProviderId =
  | "flash_api"
  | "chat_v1"
  | "messages_v1"
  | "local_v1"
  | "http_bearer"
  | "oauth2_token"
  | "personal_ai";

export type WorkflowStatus = "draft" | "published";
export type WorkflowRunStatus =
  | "queued"
  | "running"
  | "awaiting_approval"
  | "rejected"
  | "success"
  | "error"
  | "cancelled";
export type WorkflowStepStatus =
  | "idle"
  | "running"
  | "awaiting_approval"
  | "success"
  | "error"
  | "skipped";

export interface WorkflowNodeRuntimeSettings {
  alwaysOutputData?: boolean;
  executeOnce?: boolean;
  retryOnFail?: boolean;
  maxTries?: number;
  waitBetweenTriesMs?: number;
  onError?: "stop" | "continue" | "error_output";
  note?: string;
  displayNoteInFlow?: boolean;
}

export interface WorkflowEvalCase {
  id: string;
  name: string;
  inputJson: string;
  expectedContains: string;
}

export interface WorkflowNodeConfig {
  // Trigger configs
  samplePayloadJson?: string;
  cronExpression?: string;
  eventName?: "task_submitted" | "qualifier_completed" | "project_shipped" | "manual";
  formTitle?: string;
  formDescription?: string;
  formFields?: Array<{
    name: string;
    label: string;
    type: "text" | "email" | "textarea";
    required?: boolean;
  }>;

  // AI Agent & Sub-node configs
  provider?: "flash_api" | "chat_v1" | "messages_v1" | "local_v1";
  model?: string;
  credentialId?: string;
  baseUrl?: string;
  systemPrompt?: string;
  userPrompt?: string;
  temperature?: number;
  memoryEnabled?: boolean;
  memoryKey?: string;
  memoryWindow?: number;
  structuredJson?: boolean;
  jsonSchemaHint?: string;
  enabledTools?: Array<"http_request" | "roleloop_action">;
  toolSubKind?: "http_request" | "roleloop_action";
  mcpServerUrl?: string;
  mcpCredentialId?: string;
  knowledgeText?: string;
  knowledgeDocs?: Array<{ name: string; content: string; size?: number }>;
  knowledgeTopK?: number;
  knowledgeQueryExpr?: string;

  // Logic configs
  conditionLeft?: string;
  conditionOp?: "equals" | "not_equals" | "contains" | "gt" | "lt" | "exists" | "is_empty";
  conditionRight?: string;
  switchExpression?: string;
  switchCases?: string[];
  delayMs?: number;
  transformTemplateJson?: string;
  codeScript?: string;
  loopItemsExpr?: string;
  loopMaxItems?: number;
  mergeMode?: "combine" | "append";
  approvalTitle?: string;
  approvalMessage?: string;

  // Action configs
  httpMethod?: "GET" | "POST" | "PUT" | "DELETE";
  httpUrl?: string;
  httpHeadersJson?: string;
  httpBodyJson?: string;
  httpCredentialId?: string;
  connectorPreset?:
    | "team_chat_webhook"
    | "rest_table_row"
    | "issue_tracker_rest"
    | "crm_lead_api";
  emailTo?: string;
  emailSubject?: string;
  emailBody?: string;
  subWorkflowId?: string;
  subWorkflowPayloadJson?: string;
  roleloopAction?: "save_note" | "log_audit" | "award_xp";
  roleloopPayload?: string;
  outputTemplateJson?: string;

  // Sticky Note annotation configs
  stickyText?: string;
  stickyColor?: "amber" | "emerald" | "sky" | "violet" | "rose";
  stickyWidth?: number;
  stickyHeight?: number;

  // Optional custom UI brand/channel icon identifier ("auto", "whatsapp", "slack", "github", etc.)
  brandIcon?: string;
}

export interface WorkflowGraphNode {
  id: string;
  kind: WorkflowNodeKind;
  label: string;
  position: { x: number; y: number };
  config: WorkflowNodeConfig;
  disabled?: boolean;
  pinnedDataJson?: string;
  settings?: WorkflowNodeRuntimeSettings;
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
  tags?: string[];
  evaluations?: WorkflowEvalCase[];
}

export interface WorkflowRecord {
  id: string;
  tenantId: string;
  createdBy: string;
  name: string;
  description: string;
  status: WorkflowStatus;
  activeVersionId: string;
  tags?: string[];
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

export interface WorkflowApprovalCheckpoint {
  pendingNodeId: string;
  pendingNodeLabel: string;
  approvalTitle?: string;
  approvalMessage?: string;
  prevOutput: unknown;
  context: Record<string, unknown>;
  remainingQueue: Array<{ nodeId: string; prevOutput: unknown }>;
  visitedNodeIds: string[];
  collectedMergeInputs?: Record<string, unknown[]>;
  decisionNote?: string;
  decidedAt?: string;
  decidedBy?: string;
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
  approvalCheckpoint?: WorkflowApprovalCheckpoint;
}

export interface WorkflowCredentialMeta {
  id: string;
  tenantId: string;
  name: string;
  label?: string;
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
  lastCapturedPayload?: unknown;
  lastCapturedAt?: string;
}

export interface WorkflowWebhookStored extends WorkflowWebhookRecord {
  encryptedHmacSecret?: unknown;
}

export interface WorkflowCronStateRecord {
  workflowId: string;
  tenantId: string;
  lastSlot: string;
  nextRunAt: string;
  updatedAt: string;
}

/**
 * Deterministic multi-tenant scope resolver using RoleLoop's User / Institution model.
 * Every student is strictly isolated to `user:<userId>`; only institute sessions use `org:<institutionId>`.
 */
export function resolveWorkflowTenantId(actor: {
  id: string;
  institutionId?: string;
  userType?: string;
}): string {
  if (actor.userType === "institute") {
    const inst = actor.institutionId?.trim() || actor.id;
    return `org:${inst}`;
  }
  return `user:${actor.id}`;
}
