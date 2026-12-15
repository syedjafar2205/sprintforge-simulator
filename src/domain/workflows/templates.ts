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
    kind: "trigger_form",
    category: "trigger",
    label: "Hosted Web Form",
    description: "Generates a shareable public web form that triggers this workflow",
    defaultConfig: {
      formTitle: "RoleLoop Intake Form",
      formDescription: "Submit your details to trigger our automated AI workflow.",
      formFields: [
        { name: "name", label: "Full Name", type: "text", required: true },
        { name: "email", label: "Email Address", type: "email", required: true },
        { name: "message", label: "Request Details", type: "textarea", required: true },
      ],
      samplePayloadJson: JSON.stringify(
        {
          body: {
            name: "Aarav Mehta",
            email: "aarav@roleloop.in",
            message: "Looking for an automated backend code review summary.",
          },
          message: "Looking for an automated backend code review summary.",
        },
        null,
        2
      ),
    },
  },
  {
    kind: "trigger_cron",
    category: "trigger",
    label: "Schedule (Cron)",
    description: "Automated recurring schedule (runs via 5-minute background ticks)",
    defaultConfig: {
      cronExpression: "0 9 * * 1-5",
      samplePayloadJson: JSON.stringify({ scheduledRun: true }, null, 2),
    },
  },
  {
    kind: "trigger_event",
    category: "trigger",
    label: "RoleLoop Event",
    description: "Fires automatically when a workspace task or Qualifier completes",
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
    description: "Autonomous workflow agent with Model, Persistent Memory, JSON Parser & Tools",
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
    label: "Persistent Memory (Sub-Node)",
    description: "Attach PostgreSQL-backed conversation turns to an AI Agent",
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
  {
    kind: "sub_mcp",
    category: "subnode",
    label: "MCP Tool Server (Sub-Node)",
    description: "Connect an HTTPS MCP JSON-RPC tool server dynamically to an AI Agent",
    defaultConfig: {
      mcpServerUrl: "https://api.roleloop.in/mcp",
    },
  },

  // Logic & Developer Flow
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
    kind: "logic_code",
    category: "logic",
    label: "Code Script (JS)",
    description: "Run sandboxed JavaScript transforms over $input and $trigger",
    defaultConfig: {
      codeScript:
        "const text = String($input.text || $trigger.message || '');\nreturn {\n  wordCount: text.trim().split(/\\s+/).filter(Boolean).length,\n  upperSummary: text.slice(0, 120).toUpperCase(),\n  timestamp: new Date().toISOString()\n};",
    },
  },
  {
    kind: "logic_loop",
    category: "logic",
    label: "Loop Over Items",
    description: "Iterate safely over arrays (up to 25 items per batch)",
    defaultConfig: {
      loopItemsExpr: "{{trigger.items}}",
      loopMaxItems: 10,
    },
  },
  {
    kind: "logic_merge",
    category: "logic",
    label: "Merge Branches",
    description: "Combine outputs from parallel workflow branches cleanly",
    defaultConfig: {
      mergeMode: "combine",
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
    description: "SSRF-guarded GET/POST/PUT/DELETE with optional Vault Bearer/OAuth2 auth",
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
    kind: "action_connector",
    category: "action",
    label: "REST / Webhook Connector",
    description: "Universal connector presets (Team Chat, REST Table, CRM, Issue Tracker)",
    defaultConfig: {
      connectorPreset: "team_chat_webhook",
      httpMethod: "POST",
      httpUrl: "https://api.roleloop.in/api/health",
      httpHeadersJson: JSON.stringify({ "Content-Type": "application/json" }, null, 2),
      httpBodyJson: JSON.stringify(
        { channel: "alerts", text: "{{agent_1.output.text}}" },
        null,
        2
      ),
    },
  },
  {
    kind: "action_email",
    category: "action",
    label: "Send Email",
    description: "Deliver transactional workflow email summaries & alerts",
    defaultConfig: {
      emailTo: "{{trigger.body.email}}",
      emailSubject: "RoleLoop Update: {{trigger.body.subject}}",
      emailBody: "Hello,\n\n{{agent_1.output.text}}\n\nSent automatically by RoleLoop Workflows.",
    },
  },
  {
    kind: "action_subworkflow",
    category: "action",
    label: "Call Sub-Workflow",
    description: "Invoke another published or draft workflow in your workspace cleanly",
    defaultConfig: {
      subWorkflowId: "",
      subWorkflowPayloadJson: JSON.stringify({ forwarded: "{{input}}" }, null, 2),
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
      "Trigger -> AI Agent cluster (Model, Persistent Memory, Tool) -> If High Priority branch -> RoleLoop Action & JSON Output",
    tags: ["AI Agent", "Routing"],
    nodes: [
      {
        id: "note_1",
        kind: "sticky_note",
        label: "Canvas Note",
        position: { x: 40, y: 18 },
        config: {
          stickyText:
            "## Triage & Escalation Flow\nIncoming requests are classified by the **AI Agent** using its connected Model, Memory & Workspace Tool sub-nodes.",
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
        position: { x: 280, y: 365 },
        config: { provider: "flash_api", model: "roleloop-flash", temperature: 0.2 },
      },
      {
        id: "sub_mem_1",
        kind: "sub_memory",
        label: "Window Memory",
        position: { x: 415, y: 365 },
        config: { memoryEnabled: true, memoryKey: "triage-thread", memoryWindow: 10 },
      },
      {
        id: "sub_tool_1",
        kind: "sub_tool",
        label: "Workspace Action",
        position: { x: 550, y: 365 },
        config: { toolSubKind: "roleloop_action" },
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
      { id: "es1", source: "sub_model_1", target: "agent_1", targetHandle: "sub_model" },
      { id: "es2", source: "sub_mem_1", target: "agent_1", targetHandle: "sub_memory" },
      { id: "es3", source: "sub_tool_1", target: "agent_1", targetHandle: "sub_tool" },
    ],
  },
  {
    id: "form-ai-email",
    name: "Public Form -> AI Summary -> Email Alert",
    description:
      "Hosted web form collects user inquiries, summarizes them with AI, and emails a confirmation reply.",
    tags: ["Form", "Email"],
    nodes: [
      {
        id: "form_1",
        kind: "trigger_form",
        label: "Intake Web Form",
        position: { x: 60, y: 170 },
        config: {
          formTitle: "Project Intake Form",
          formDescription: "Share your request and our AI workflow responds right away.",
          formFields: [
            { name: "name", label: "Your Name", type: "text", required: true },
            { name: "email", label: "Email", type: "email", required: true },
            { name: "message", label: "How can we help?", type: "textarea", required: true },
          ],
          samplePayloadJson: JSON.stringify(
            {
              body: {
                name: "Riya",
                email: "riya@roleloop.in",
                message: "Urgent onboarding inquiry for 50 students",
              },
              message: "Urgent onboarding inquiry for 50 students",
            },
            null,
            2
          ),
        },
      },
      {
        id: "agent_1",
        kind: "ai_agent",
        label: "Summary Agent",
        position: { x: 370, y: 170 },
        config: {
          provider: "flash_api",
          model: "roleloop-flash",
          systemPrompt: "Write a warm 2-sentence acknowledgement summarizing the user's request.",
          userPrompt: "Name: {{trigger.body.name}}\nMessage: {{trigger.body.message}}",
          structuredJson: true,
        },
      },
      {
        id: "email_1",
        kind: "action_email",
        label: "Send Confirmation Email",
        position: { x: 700, y: 170 },
        config: {
          emailTo: "{{trigger.body.email}}",
          emailSubject: "We received your RoleLoop request, {{trigger.body.name}}",
          emailBody: "{{agent_1.output.text}}",
        },
      },
    ],
    edges: [
      { id: "fe1", source: "form_1", target: "agent_1" },
      { id: "fe2", source: "agent_1", target: "email_1" },
    ],
  },
  {
    id: "cron-digest-connector",
    name: "Scheduled Digest -> JS Transform -> REST Hook",
    description:
      "Runs on a Cron schedule, formats metrics in sandboxed JavaScript, and delivers via REST / Webhook Connector.",
    tags: ["Cron", "Connector"],
    nodes: [
      {
        id: "cron_1",
        kind: "trigger_cron",
        label: "Weekday 9 AM Cron",
        position: { x: 60, y: 170 },
        config: { cronExpression: "0 9 * * 1-5" },
      },
      {
        id: "code_1",
        kind: "logic_code",
        label: "Format Digest Payload",
        position: { x: 370, y: 170 },
        config: {
          codeScript:
            "return { digestTitle: 'Daily Automation Digest', cron: $input.cron || '0 9 * * 1-5', status: 'healthy' };",
        },
      },
      {
        id: "conn_1",
        kind: "action_connector",
        label: "Webhook Digest Sink",
        position: { x: 690, y: 170 },
        config: {
          connectorPreset: "team_chat_webhook",
          httpMethod: "GET",
          httpUrl: "https://api.roleloop.in/api/health",
        },
      },
    ],
    edges: [
      { id: "ce1", source: "cron_1", target: "code_1" },
      { id: "ce2", source: "code_1", target: "conn_1" },
    ],
  },
  {
    id: "batch-loop-enricher",
    name: "Batch Loop Iterator & Script Transform",
    description:
      "Splits an array of items via Loop Over Items, transforms each batch in sandboxed JS, and emits final JSON.",
    tags: ["Loop", "Code"],
    nodes: [
      {
        id: "trig_loop",
        kind: "trigger_manual",
        label: "Batch Input Trigger",
        position: { x: 60, y: 170 },
        config: {
          samplePayloadJson: JSON.stringify(
            { items: ["backend-task-1", "frontend-task-2", "qa-task-3"] },
            null,
            2
          ),
        },
      },
      {
        id: "loop_1",
        kind: "logic_loop",
        label: "Loop Tasks",
        position: { x: 360, y: 170 },
        config: { loopItemsExpr: "{{trigger.items}}", loopMaxItems: 15 },
      },
      {
        id: "code_loop",
        kind: "logic_code",
        label: "Summarize Batch",
        position: { x: 660, y: 170 },
        config: {
          codeScript:
            "const rows = Array.isArray($input.items) ? $input.items : [];\nreturn { totalProcessed: rows.length, labels: rows.map(r => String(r.item).toUpperCase()) };",
        },
      },
    ],
    edges: [
      { id: "le1", source: "trig_loop", target: "loop_1" },
      { id: "le2", source: "loop_1", target: "code_loop" },
    ],
  },
  {
    id: "agent-mcp-researcher",
    name: "AI Agent + MCP Tool Server",
    description:
      "AI Agent paired with an HTTPS MCP Tool Sub-Node and Persistent Memory to dynamically invoke external tools.",
    tags: ["AI Agent", "MCP"],
    nodes: [
      {
        id: "trig_mcp",
        kind: "trigger_manual",
        label: "Research Query",
        position: { x: 60, y: 165 },
        config: {
          samplePayloadJson: JSON.stringify(
            { message: "Check system health and summarize findings." },
            null,
            2
          ),
        },
      },
      {
        id: "agent_mcp",
        kind: "ai_agent",
        label: "MCP Tool Agent",
        position: { x: 370, y: 150 },
        config: {
          provider: "flash_api",
          model: "roleloop-flash",
          systemPrompt: "Use attached MCP and workspace tools when needed to answer accurately.",
          userPrompt: "{{trigger.message}}",
          memoryEnabled: true,
        },
      },
      {
        id: "sub_mcp_1",
        kind: "sub_mcp",
        label: "HTTPS MCP Server",
        position: { x: 410, y: 360 },
        config: { mcpServerUrl: "https://api.roleloop.in/mcp" },
      },
      {
        id: "out_mcp",
        kind: "action_output",
        label: "Agent Answer",
        position: { x: 720, y: 165 },
        config: {
          outputTemplateJson: JSON.stringify(
            { ok: true, answer: "{{agent_mcp.output.text}}" },
            null,
            2
          ),
        },
      },
    ],
    edges: [
      { id: "me1", source: "trig_mcp", target: "agent_mcp" },
      { id: "me2", source: "agent_mcp", target: "out_mcp" },
      { id: "mes1", source: "sub_mcp_1", target: "agent_mcp", targetHandle: "sub_mcp" },
    ],
  },
];
