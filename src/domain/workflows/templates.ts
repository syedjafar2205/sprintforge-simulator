import type {
  WorkflowGraphEdge,
  WorkflowGraphNode,
  WorkflowNodeCategory,
  WorkflowNodeKind,
} from "./types";

export interface WorkflowPaletteItem {
  kind: WorkflowNodeKind;
  category: WorkflowNodeCategory;
  label: string;
  description: string;
  defaultConfig: WorkflowGraphNode["config"];
}

export const WORKFLOW_NODE_PALETTE: WorkflowPaletteItem[] = [
  // Triggers
  {
    kind: "trigger_manual",
    category: "trigger",
    label: "Manual Trigger",
    description: "Run on demand with a custom JSON test payload",
    defaultConfig: {
      samplePayloadJson: JSON.stringify(
        { email: "student@roleloop.in", message: "I need help preparing for my backend interview.", priority: "high" },
        null,
        2
      ),
    },
  },
  {
    kind: "trigger_webhook",
    category: "trigger",
    label: "Webhook Trigger",
    description: "Tenant-scoped HTTP endpoint that triggers this workflow live",
    defaultConfig: {
      samplePayloadJson: JSON.stringify(
        { event: "lead.created", body: { email: "founder@acme.in", plan: "pro" } },
        null,
        2
      ),
    },
  },
  {
    kind: "trigger_cron",
    category: "trigger",
    label: "Schedule (Cron)",
    description: "Recurring timer schedule (e.g. every weekday at 9:00 AM)",
    defaultConfig: {
      cronExpression: "0 9 * * 1-5",
      samplePayloadJson: JSON.stringify({ scheduledRun: true }, null, 2),
    },
  },
  {
    kind: "trigger_event",
    category: "trigger",
    label: "RoleLoop Event",
    description: "Fires when a workspace task, qualifier, or project completes",
    defaultConfig: {
      eventName: "task_submitted",
      samplePayloadJson: JSON.stringify(
        { event: "task_submitted", projectNumber: 1, day: 2, status: "completed" },
        null,
        2
      ),
    },
  },

  // AI Agent (Mastra)
  {
    kind: "ai_agent",
    category: "agent",
    label: "AI Agent (Mastra)",
    description: "Autonomous LLM agent with prompt, memory, JSON schema & tools",
    defaultConfig: {
      provider: "google",
      model: "gemini-2.5-flash",
      systemPrompt:
        "You are a concise, accurate SaaS workflow AI assistant. Classify the incoming message and suggest the next concrete action.",
      userPrompt:
        "Analyze this incoming payload and produce a clear response:\nEmail: {{trigger.body.email}}\nMessage: {{trigger.message}}",
      temperature: 0.3,
      memoryEnabled: true,
      memoryKey: "default-thread",
      structuredJson: true,
      jsonSchemaHint: '{"priority":"high|normal","summary":"string","reply":"string"}',
      enabledTools: ["roleloop_action"],
    },
  },

  // Logic & Data
  {
    kind: "logic_if",
    category: "logic",
    label: "If / Else Condition",
    description: "Branch execution along True or False paths",
    defaultConfig: {
      conditionLeft: "{{agent_1.output.object.priority}}",
      conditionOp: "equals",
      conditionRight: "high",
    },
  },
  {
    kind: "logic_switch",
    category: "logic",
    label: "Switch / Router",
    description: "Route execution dynamically across named case branches",
    defaultConfig: {
      switchExpression: "{{trigger.event}}",
      switchCases: ["lead.created", "task_submitted", "default"],
    },
  },
  {
    kind: "logic_delay",
    category: "logic",
    label: "Delay Wait",
    description: "Pause safely for a bounded duration before the next step",
    defaultConfig: {
      delayMs: 500,
    },
  },
  {
    kind: "logic_transform",
    category: "logic",
    label: "Data Mapper",
    description: "Shape JSON fields with {{node.output}} template expressions",
    defaultConfig: {
      transformTemplateJson: JSON.stringify(
        {
          recipient: "{{trigger.body.email}}",
          summary: "{{agent_1.output.text}}",
          handledAt: "{{trigger.receivedAt}}",
        },
        null,
        2
      ),
    },
  },

  // Actions
  {
    kind: "action_http",
    category: "action",
    label: "HTTP Request",
    description: "SSRF-guarded GET/POST/PUT/DELETE request to external APIs",
    defaultConfig: {
      httpMethod: "POST",
      httpUrl: "https://httpbin.org/post",
      httpHeadersJson: JSON.stringify({ "Content-Type": "application/json" }, null, 2),
      httpBodyJson: JSON.stringify(
        { email: "{{trigger.body.email}}", aiSummary: "{{agent_1.output.text}}" },
        null,
        2
      ),
    },
  },
  {
    kind: "action_roleloop",
    category: "action",
    label: "RoleLoop Action",
    description: "Save an internal note, audit log, or workflow checkpoint",
    defaultConfig: {
      roleloopAction: "save_note",
      roleloopPayload: "Processed {{trigger.message}} via AI Agent",
    },
  },
  {
    kind: "action_output",
    category: "action",
    label: "Workflow Output",
    description: "Define the final JSON output returned by this workflow run",
    defaultConfig: {
      outputTemplateJson: JSON.stringify(
        {
          ok: true,
          summary: "{{agent_1.output.text}}",
          structured: "{{agent_1.output.object}}",
        },
        null,
        2
      ),
    },
  },
];

export interface WorkflowStarterTemplate {
  id: string;
  name: string;
  description: string;
  nodes: WorkflowGraphNode[];
  edges: WorkflowGraphEdge[];
}

export const WORKFLOW_STARTER_TEMPLATES: WorkflowStarterTemplate[] = [
  {
    id: "ai-triage-router",
    name: "AI Lead & Support Triage Agent",
    description:
      "Webhook / Manual trigger -> Mastra AI Agent classifier -> If High Priority branch -> RoleLoop Action & JSON Output",
    nodes: [
      {
        id: "trigger_1",
        kind: "trigger_manual",
        label: "Webhook / Manual Trigger",
        position: { x: 60, y: 170 },
        config: {
          samplePayloadJson: JSON.stringify(
            {
              body: {
                email: "priya@campus.edu",
                subject: "Urgent Pro onboarding question",
              },
              message: "We want to onboard 120 final-year students by Friday.",
            },
            null,
            2
          ),
        },
      },
      {
        id: "agent_1",
        kind: "ai_agent",
        label: "Mastra Triage Agent",
        position: { x: 360, y: 170 },
        config: {
          provider: "google",
          model: "gemini-2.5-flash",
          systemPrompt:
            "You classify inbound requests for a developer SaaS. Decide if priority is high or normal and write a 1-sentence suggested reply.",
          userPrompt:
            "Sender: {{trigger.body.email}}\nSubject: {{trigger.body.subject}}\nMessage: {{trigger.message}}",
          temperature: 0.2,
          memoryEnabled: false,
          structuredJson: true,
          jsonSchemaHint: '{"priority":"high","summary":"string","reply":"string"}',
          enabledTools: ["roleloop_action"],
        },
      },
      {
        id: "if_1",
        kind: "logic_if",
        label: "High Priority?",
        position: { x: 670, y: 170 },
        config: {
          conditionLeft: "{{agent_1.output.object.priority}}",
          conditionOp: "equals",
          conditionRight: "high",
        },
      },
      {
        id: "act_high",
        kind: "action_roleloop",
        label: "Log Priority Alert",
        position: { x: 980, y: 70 },
        config: {
          roleloopAction: "save_note",
          roleloopPayload: "HIGH PRIORITY from {{trigger.body.email}}: {{agent_1.output.text}}",
        },
      },
      {
        id: "out_norm",
        kind: "action_output",
        label: "Standard Response",
        position: { x: 980, y: 270 },
        config: {
          outputTemplateJson: JSON.stringify(
            { ok: true, routed: "standard", agentReply: "{{agent_1.output.text}}" },
            null,
            2
          ),
        },
      },
    ],
    edges: [
      { id: "e1", source: "trigger_1", target: "agent_1" },
      { id: "e2", source: "agent_1", target: "if_1" },
      { id: "e3", source: "if_1", target: "act_high", sourceHandle: "true", label: "True" },
      { id: "e4", source: "if_1", target: "out_norm", sourceHandle: "false", label: "False" },
    ],
  },
];
