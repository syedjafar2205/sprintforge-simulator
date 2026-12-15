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
        {
          email: "student@roleloop.in",
          message: "I need help preparing for my backend interview.",
          priority: "high",
        },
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
        { event: "lead.created", body: { email: "lead@roleloop.in", plan: "pro" } },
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

  // AI Agent & Sub-nodes
  {
    kind: "ai_agent",
    category: "agent",
    label: "AI Agent",
    description: "Autonomous workflow agent with Model, Memory, JSON Parser & Tools",
    defaultConfig: {
      provider: "flash_api",
      model: "roleloop-flash",
      systemPrompt:
        "You are a concise, accurate workflow AI assistant. Classify the incoming message and suggest the next concrete action.",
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
  {
    kind: "sub_model",
    category: "subnode",
    label: "Chat Model (Sub-Node)",
    description: "Attach a dedicated LLM model & BYOK key directly to an AI Agent",
    defaultConfig: {
      provider: "flash_api",
      model: "roleloop-flash",
      temperature: 0.2,
    },
  },
  {
    kind: "sub_memory",
    category: "subnode",
    label: "Window Memory (Sub-Node)",
    description: "Attach scoped multi-turn conversation buffer to an AI Agent",
    defaultConfig: {
      memoryEnabled: true,
      memoryKey: "default-thread",
      memoryWindow: 10,
    },
  },
  {
    kind: "sub_tool",
    category: "subnode",
    label: "Agent Tool (Sub-Node)",
    description: "Attach callable HTTP or RoleLoop workspace actions to an AI Agent",
    defaultConfig: {
      toolSubKind: "roleloop_action",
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
    label: "Wait / Delay",
    description: "Pause safely for a bounded duration before the next step",
    defaultConfig: {
      delayMs: 500,
    },
  },
  {
    kind: "logic_transform",
    category: "logic",
    label: "Edit Fields (Mapper)",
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
      httpMethod: "GET",
      httpUrl: "https://api.roleloop.in/api/health",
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
    label: "Respond / Output",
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

  // Canvas Annotation
  {
    kind: "sticky_note",
    category: "annotation",
    label: "Sticky Note",
    description: "Add an editable annotation box anywhere on your workflow canvas",
    defaultConfig: {
      stickyText: "## Workflow Section\nDescribe how these nodes handle incoming events.",
      stickyColor: "amber",
    },
  },
];

export interface WorkflowStarterTemplate {
  id: string;
  name: string;
  description: string;
  tags: string[];
  nodes: WorkflowGraphNode[];
  edges: WorkflowGraphEdge[];
}

export const WORKFLOW_STARTER_TEMPLATES: WorkflowStarterTemplate[] = [
  {
    id: "ai-triage-router",
    name: "AI Lead & Support Triage Agent",
    description:
      "Webhook / Manual trigger -> AI Agent cluster with attached Model & Tool sub-nodes -> If High Priority branch -> Action & JSON Output",
    tags: ["AI Agent", "Routing"],
    nodes: [
      {
        id: "note_1",
        kind: "sticky_note",
        label: "Canvas Note",
        position: { x: 40, y: 18 },
        config: {
          stickyText:
            "## Triage & Escalation Flow\nIncoming requests are classified by the **AI Agent** using its connected Model & Workspace Tool sub-nodes.",
          stickyColor: "amber",
        },
      },
      {
        id: "trigger_1",
        kind: "trigger_manual",
        label: "When chat / webhook arrives",
        position: { x: 60, y: 175 },
        config: {
          samplePayloadJson: JSON.stringify(
            {
              body: {
                email: "learner@roleloop.in",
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
        label: "AI Triage Agent",
        position: { x: 360, y: 160 },
        config: {
          provider: "flash_api",
          model: "roleloop-flash",
          systemPrompt:
            "You classify inbound requests for RoleLoop. Decide if priority is high or normal and write a 1-sentence suggested reply.",
          userPrompt:
            "Sender: {{trigger.body.email}}\nSubject: {{trigger.body.subject}}\nMessage: {{trigger.message}}",
          temperature: 0.2,
          memoryEnabled: true,
          memoryKey: "triage-thread",
          memoryWindow: 10,
          structuredJson: true,
          jsonSchemaHint: '{"priority":"high","summary":"string","reply":"string"}',
          enabledTools: ["roleloop_action"],
        },
      },
      {
        id: "sub_model_1",
        kind: "sub_model",
        label: "Flash Model",
        position: { x: 300, y: 365 },
        config: {
          provider: "flash_api",
          model: "roleloop-flash",
          temperature: 0.2,
        },
      },
      {
        id: "sub_mem_1",
        kind: "sub_memory",
        label: "Window Memory",
        position: { x: 445, y: 365 },
        config: {
          memoryEnabled: true,
          memoryKey: "triage-thread",
          memoryWindow: 10,
        },
      },
      {
        id: "sub_tool_1",
        kind: "sub_tool",
        label: "Workspace Action",
        position: { x: 590, y: 365 },
        config: {
          toolSubKind: "roleloop_action",
        },
      },
      {
        id: "if_1",
        kind: "logic_if",
        label: "High Priority?",
        position: { x: 700, y: 175 },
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
        position: { x: 1010, y: 75 },
        config: {
          roleloopAction: "save_note",
          roleloopPayload: "HIGH PRIORITY from {{trigger.body.email}}: {{agent_1.output.text}}",
        },
      },
      {
        id: "out_norm",
        kind: "action_output",
        label: "Standard Response",
        position: { x: 1010, y: 275 },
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
      {
        id: "es1",
        source: "sub_model_1",
        target: "agent_1",
        targetHandle: "sub_model",
      },
      {
        id: "es2",
        source: "sub_mem_1",
        target: "agent_1",
        targetHandle: "sub_memory",
      },
      {
        id: "es3",
        source: "sub_tool_1",
        target: "agent_1",
        targetHandle: "sub_tool",
      },
    ],
  },
];
