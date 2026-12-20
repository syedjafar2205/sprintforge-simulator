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
    description:
      "Connect your own HTTPS MCP JSON-RPC tool server URL dynamically to an AI Agent (default URL is a placeholder)",
    defaultConfig: {
      mcpServerUrl: "https://mcp.example.com/mcp",
    },
  },
  {
    kind: "sub_knowledge",
    category: "subnode",
    label: "Knowledge Base (RAG)",
    description: "Local $0 document & FAQ chunking (TF-IDF/BM25) for grounded AI answers",
    defaultConfig: {
      knowledgeText:
        "Refund Policy: Full refunds are available within 14 days of purchase.\nSupport Hours: Monday to Friday, 9 AM to 6 PM IST.",
      knowledgeDocs: [],
      knowledgeTopK: 4,
      knowledgeQueryExpr: "{{trigger.message}}",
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
    kind: "logic_approval",
    category: "logic",
    label: "Human Approval Gate",
    description: "Pause workflow run and wait for Approve or Reject before downstream actions",
    defaultConfig: {
      approvalTitle: "Approve Action Before Continuing",
      approvalMessage: "Review the upstream AI output and decide whether to proceed.",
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
      httpMethod: "POST",
      httpUrl: "https://www.roleloop.in/api/health",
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
      httpUrl: "https://www.roleloop.in/api/health",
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

export type WorkflowTemplateCategory =
  | "Support & WhatsApp"
  | "Lead & Sales"
  | "Career & Study"
  | "Ops & Engineering"
  | "Content & Automation";

export interface WorkflowStarterTemplate {
  id: string;
  name: string;
  category: WorkflowTemplateCategory;
  triggerLabel: string;
  flowPreview: string[];
  description: string;
  tags: string[];
  nodes: WorkflowGraphNode[];
  edges: WorkflowGraphEdge[];
}

export const WORKFLOW_STARTER_TEMPLATES: WorkflowStarterTemplate[] = [
  {
    id: "ai-triage-router",
    name: "AI Lead & Support Triage Agent",
    category: "Lead & Sales",
    triggerLabel: "Manual / Webhook",
    flowPreview: ["Trigger", "AI Agent + Memory", "If High?", "Alert / Reply"],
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
          jsonSchemaHint: '{"priority":"high|normal","summary":"string","reply":"string"}',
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
    category: "Lead & Sales",
    triggerLabel: "Hosted Web Form",
    flowPreview: ["Hosted Form", "Summary Agent", "Send Email"],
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
          jsonSchemaHint: '{"priority":"high|normal","summary":"string","reply":"string"}',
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
          emailBody: "{{agent_1.output.object.reply}}",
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
    category: "Ops & Engineering",
    triggerLabel: "Schedule (Cron)",
    flowPreview: ["Cron 9 AM", "JS Script", "REST Hook"],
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
          httpMethod: "POST",
          httpUrl: "https://www.roleloop.in/api/health",
          httpBodyJson: JSON.stringify(
            {
              digestTitle: "{{code_1.output.digestTitle}}",
              cron: "{{code_1.output.cron}}",
              status: "{{code_1.output.status}}",
            },
            null,
            2
          ),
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
    category: "Ops & Engineering",
    triggerLabel: "Manual / Batch",
    flowPreview: ["Batch Trigger", "Loop Items", "JS Summarize"],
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
    category: "Ops & Engineering",
    triggerLabel: "Manual / API",
    flowPreview: ["Query Trigger", "MCP AI Agent", "Output JSON"],
    description:
      "AI Agent paired with an HTTPS MCP Tool Sub-Node and Persistent Memory to dynamically invoke external tools. Replace the placeholder mcp.example.com URL with your own HTTPS MCP server for live calls.",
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
        label: "HTTPS MCP Server (replace URL)",
        position: { x: 410, y: 360 },
        config: { mcpServerUrl: "https://mcp.example.com/mcp" },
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
  {
    id: "whatsapp-support-agent",
    name: "WhatsApp AI Customer Support Bot",
    category: "Support & WhatsApp",
    triggerLabel: "Webhook",
    flowPreview: ["WhatsApp Hook", "Support Agent + Memory", "Needs Human?", "Reply / Escalate"],
    description:
      "Receives inbound WhatsApp messages via Webhook, keeps per-sender memory, escalates urgent issues, and sends concise replies.",
    tags: ["WhatsApp", "Support", "Memory"],
    nodes: [
      {
        id: "wa_trig",
        kind: "trigger_webhook",
        label: "WhatsApp Webhook",
        position: { x: 60, y: 170 },
        config: {
          samplePayloadJson: JSON.stringify(
            {
              body: {
                From: "+919876543210",
                ProfileName: "Aarav",
                Body: "Hi, my order #ORD-449 hasn't delivered yet. Is it stuck?",
              },
              message: "Hi, my order #ORD-449 hasn't delivered yet. Is it stuck?",
            },
            null,
            2
          ),
        },
      },
      {
        id: "wa_agent",
        kind: "ai_agent",
        label: "WhatsApp Support Agent",
        position: { x: 370, y: 155 },
        config: {
          provider: "flash_api",
          model: "roleloop-flash",
          systemPrompt:
            "You are a concise, polite WhatsApp support assistant. Reply in under 3 short lines. Set priority='high' if payment, damage, or urgent escalations are mentioned.",
          userPrompt:
            "Customer: {{trigger.body.ProfileName}} ({{trigger.body.From}})\nMessage: {{trigger.body.Body}}",
          temperature: 0.2,
          memoryEnabled: true,
          memoryKey: "{{trigger.body.From}}",
          memoryWindow: 12,
          structuredJson: true,
          jsonSchemaHint: '{"priority":"high|normal","summary":"string","reply":"string"}',
        },
      },
      {
        id: "wa_if",
        kind: "logic_if",
        label: "Escalate to Human?",
        position: { x: 690, y: 170 },
        config: {
          conditionLeft: "{{wa_agent.output.object.priority}}",
          conditionOp: "equals",
          conditionRight: "high",
        },
      },
      {
        id: "wa_escalate",
        kind: "action_roleloop",
        label: "Alert Support Lead",
        position: { x: 990, y: 75 },
        config: {
          roleloopAction: "save_note",
          roleloopPayload: "WhatsApp Escalation {{trigger.body.From}}: {{wa_agent.output.text}}",
        },
      },
      {
        id: "wa_reply",
        kind: "action_output",
        label: "Send WhatsApp Reply",
        position: { x: 990, y: 265 },
        config: {
          outputTemplateJson: JSON.stringify(
            {
              ok: true,
              channel: "whatsapp",
              to: "{{trigger.body.From}}",
              priority: "{{wa_agent.output.object.priority}}",
              reply: "{{wa_agent.output.object.reply}}",
            },
            null,
            2
          ),
        },
      },
    ],
    edges: [
      { id: "wae1", source: "wa_trig", target: "wa_agent" },
      { id: "wae2", source: "wa_agent", target: "wa_if" },
      { id: "wae3", source: "wa_if", target: "wa_escalate", sourceHandle: "true", label: "True" },
      { id: "wae4", source: "wa_if", target: "wa_reply", sourceHandle: "false", label: "False" },
    ],
  },
  {
    id: "website-memory-chatbot",
    name: "Website Chatbot with Per-User Memory",
    category: "Support & WhatsApp",
    triggerLabel: "Webhook / Chat",
    flowPreview: ["Chat Hook", "Bot + Memory", "JSON Reply"],
    description:
      "Stateful conversational chatbot that remembers up to 16 turns per userId cleanly inside PostgreSQL.",
    tags: ["Chatbot", "Memory", "API"],
    nodes: [
      {
        id: "chat_trig",
        kind: "trigger_webhook",
        label: "Incoming Chat Message",
        position: { x: 60, y: 170 },
        config: {
          samplePayloadJson: JSON.stringify(
            {
              body: {
                userId: "visitor_802",
                message: "What courses help me learn System Design from zero?",
              },
              message: "What courses help me learn System Design from zero?",
            },
            null,
            2
          ),
        },
      },
      {
        id: "chat_agent",
        kind: "ai_agent",
        label: "Site Assistant Agent",
        position: { x: 370, y: 155 },
        config: {
          provider: "flash_api",
          model: "roleloop-flash",
          systemPrompt:
            "You are a helpful live website assistant. Answer questions directly, remember user preferences, and keep replies conversational.",
          userPrompt: "{{trigger.message}}",
          temperature: 0.4,
          memoryEnabled: true,
          memoryKey: "{{trigger.body.userId}}",
          memoryWindow: 16,
          structuredJson: true,
          jsonSchemaHint: '{"reply":"string","followUpQuestion":"string"}',
        },
      },
      {
        id: "chat_out",
        kind: "action_output",
        label: "Chat JSON Response",
        position: { x: 700, y: 170 },
        config: {
          outputTemplateJson: JSON.stringify(
            {
              ok: true,
              userId: "{{trigger.body.userId}}",
              reply: "{{chat_agent.output.text}}",
            },
            null,
            2
          ),
        },
      },
    ],
    edges: [
      { id: "ce_bot1", source: "chat_trig", target: "chat_agent" },
      { id: "ce_bot2", source: "chat_agent", target: "chat_out" },
    ],
  },
  {
    id: "ecommerce-order-tracker",
    name: "Order Status & Refund Triage Agent",
    category: "Support & WhatsApp",
    triggerLabel: "Hosted Web Form",
    flowPreview: ["Support Form", "Classifier Agent", "Refund?", "Email / Escalate"],
    description:
      "Reads customer support requests, classifies category (refund / delay / general), and routes automatically.",
    tags: ["E-Commerce", "Router", "Support"],
    nodes: [
      {
        id: "ord_form",
        kind: "trigger_form",
        label: "Order Help Form",
        position: { x: 60, y: 175 },
        config: {
          formTitle: "Order & Refund Support",
          formDescription: "Enter your order ID and issue for instant AI triage.",
          formFields: [
            { name: "name", label: "Customer Name", type: "text", required: true },
            { name: "email", label: "Email Address", type: "email", required: true },
            { name: "message", label: "Order ID & Question", type: "textarea", required: true },
          ],
          samplePayloadJson: JSON.stringify(
            {
              body: {
                name: "Neha",
                email: "neha@roleloop.in",
                message: "Order #8812 arrived damaged, requesting refund.",
              },
              message: "Order #8812 arrived damaged, requesting refund.",
            },
            null,
            2
          ),
        },
      },
      {
        id: "ord_agent",
        kind: "ai_agent",
        label: "Order Triage Agent",
        position: { x: 370, y: 165 },
        config: {
          provider: "flash_api",
          model: "roleloop-flash",
          systemPrompt:
            "Classify support tickets into category ('refund' | 'delay' | 'general') and write a reassuring 2-sentence reply.",
          userPrompt: "Customer: {{trigger.body.name}}\nTicket: {{trigger.message}}",
          structuredJson: true,
          jsonSchemaHint: '{"category":"refund|delay|general","priority":"high|normal","reply":"string"}',
        },
      },
      {
        id: "ord_if",
        kind: "logic_if",
        label: "Refund Request?",
        position: { x: 680, y: 175 },
        config: {
          conditionLeft: "{{ord_agent.output.object.category}}",
          conditionOp: "equals",
          conditionRight: "refund",
        },
      },
      {
        id: "ord_refund",
        kind: "action_roleloop",
        label: "Flag Finance Queue",
        position: { x: 980, y: 80 },
        config: {
          roleloopAction: "save_note",
          roleloopPayload: "REFUND QUEUE ({{trigger.body.email}}): {{ord_agent.output.text}}",
        },
      },
      {
        id: "ord_mail",
        kind: "action_email",
        label: "Send Status Update",
        position: { x: 980, y: 265 },
        config: {
          emailTo: "{{trigger.body.email}}",
          emailSubject: "Update on your support request",
          emailBody: "{{ord_agent.output.object.reply}}",
        },
      },
    ],
    edges: [
      { id: "oe1", source: "ord_form", target: "ord_agent" },
      { id: "oe2", source: "ord_agent", target: "ord_if" },
      { id: "oe3", source: "ord_if", target: "ord_refund", sourceHandle: "true", label: "True" },
      { id: "oe4", source: "ord_if", target: "ord_mail", sourceHandle: "false", label: "False" },
    ],
  },
  {
    id: "clinic-appointment-concierge",
    name: "Appointment Booking Concierge Agent",
    category: "Support & WhatsApp",
    triggerLabel: "Hosted Web Form",
    flowPreview: ["Booking Form", "Concierge Agent", "Send Email"],
    description:
      "Turns messy booking messages into structured preferred date/service details and emails a confirmation checklist.",
    tags: ["Booking", "Concierge", "Email"],
    nodes: [
      {
        id: "bk_form",
        kind: "trigger_form",
        label: "Booking Request Form",
        position: { x: 60, y: 170 },
        config: {
          formTitle: "Book an Appointment",
          formDescription: "Tell us your preferred service and timing.",
          formFields: [
            { name: "name", label: "Full Name", type: "text", required: true },
            { name: "email", label: "Email", type: "email", required: true },
            { name: "message", label: "Preferred Date, Time & Reason", type: "textarea", required: true },
          ],
          samplePayloadJson: JSON.stringify(
            {
              body: {
                name: "Vikram",
                email: "vikram@roleloop.in",
                message: "Need dental checkup this Saturday at 11 AM.",
              },
              message: "Need dental checkup this Saturday at 11 AM.",
            },
            null,
            2
          ),
        },
      },
      {
        id: "bk_agent",
        kind: "ai_agent",
        label: "Booking Concierge AI",
        position: { x: 370, y: 165 },
        config: {
          provider: "flash_api",
          model: "roleloop-flash",
          systemPrompt:
            "Extract requested service and timing, confirm availability steps politely, and return concise confirmation text.",
          userPrompt: "Visitor: {{trigger.body.name}}\nRequest: {{trigger.message}}",
          structuredJson: true,
          jsonSchemaHint: '{"service":"string","preferredSlot":"string","reply":"string"}',
        },
      },
      {
        id: "bk_mail",
        kind: "action_email",
        label: "Email Confirmation",
        position: { x: 700, y: 170 },
        config: {
          emailTo: "{{trigger.body.email}}",
          emailSubject: "Appointment Request Received — {{trigger.body.name}}",
          emailBody: "{{bk_agent.output.object.reply}}",
        },
      },
    ],
    edges: [
      { id: "bke1", source: "bk_form", target: "bk_agent" },
      { id: "bke2", source: "bk_agent", target: "bk_mail" },
    ],
  },
  {
    id: "sales-lead-qualifier",
    name: "B2B Inbound Lead Qualifier (Score + CRM)",
    category: "Lead & Sales",
    triggerLabel: "Hosted Web Form",
    flowPreview: ["Lead Form", "Lead Scorer AI", "Hot Lead?", "CRM / Nurture"],
    description:
      "Qualifies inbound prospects on need, team size, and urgency; pushes hot leads to CRM webhook and nurtures others.",
    tags: ["Sales", "Lead Scoring", "CRM"],
    nodes: [
      {
        id: "sl_form",
        kind: "trigger_form",
        label: "Demo & Enterprise Form",
        position: { x: 60, y: 175 },
        config: {
          formTitle: "Request Enterprise Campus Access",
          formDescription: "Tell us about your batch size and timeline.",
          formFields: [
            { name: "name", label: "Name & Role", type: "text", required: true },
            { name: "email", label: "Work / College Email", type: "email", required: true },
            { name: "message", label: "Batch Size & Timeline", type: "textarea", required: true },
          ],
          samplePayloadJson: JSON.stringify(
            {
              body: {
                name: "Dr. Rao, Placement Dean",
                email: "placement@college.edu",
                message: "Urgent onboarding for 600 final-year CS students next Monday.",
              },
              message: "Urgent onboarding for 600 final-year CS students next Monday.",
            },
            null,
            2
          ),
        },
      },
      {
        id: "sl_agent",
        kind: "ai_agent",
        label: "Lead Scoring AI",
        position: { x: 370, y: 165 },
        config: {
          provider: "flash_api",
          model: "roleloop-flash",
          systemPrompt:
            "Score B2B inquiries. Set tier='hot' if batch size >= 50 or timeline is immediate/urgent; otherwise tier='warm'. Draft a crisp outreach reply.",
          userPrompt: "Lead: {{trigger.body.name}} ({{trigger.body.email}})\nDetails: {{trigger.message}}",
          structuredJson: true,
          jsonSchemaHint: '{"tier":"hot|warm","estimatedSeats":"string","reply":"string"}',
        },
      },
      {
        id: "sl_if",
        kind: "logic_if",
        label: "Hot Enterprise Lead?",
        position: { x: 690, y: 175 },
        config: {
          conditionLeft: "{{sl_agent.output.object.tier}}",
          conditionOp: "equals",
          conditionRight: "hot",
        },
      },
      {
        id: "sl_crm",
        kind: "action_connector",
        label: "Push to CRM Hook",
        position: { x: 990, y: 80 },
        config: {
          connectorPreset: "crm_lead_api",
          httpMethod: "POST",
          httpUrl: "https://www.roleloop.in/api/health",
          httpBodyJson: JSON.stringify(
            {
              name: "{{trigger.body.name}}",
              email: "{{trigger.body.email}}",
              tier: "{{sl_agent.output.object.tier}}",
              estimatedSeats: "{{sl_agent.output.object.estimatedSeats}}",
              reply: "{{sl_agent.output.object.reply}}",
            },
            null,
            2
          ),
        },
      },
      {
        id: "sl_mail",
        kind: "action_email",
        label: "Send Brochure Email",
        position: { x: 990, y: 265 },
        config: {
          emailTo: "{{trigger.body.email}}",
          emailSubject: "Thanks for contacting us, {{trigger.body.name}}",
          emailBody: "{{sl_agent.output.object.reply}}",
        },
      },
    ],
    edges: [
      { id: "sle1", source: "sl_form", target: "sl_agent" },
      { id: "sle2", source: "sl_agent", target: "sl_if" },
      { id: "sle3", source: "sl_if", target: "sl_crm", sourceHandle: "true", label: "True" },
      { id: "sle4", source: "sl_if", target: "sl_mail", sourceHandle: "false", label: "False" },
    ],
  },
  {
    id: "review-feedback-responder",
    name: "Customer Review & NPS Sentiment Agent",
    category: "Lead & Sales",
    triggerLabel: "Webhook",
    flowPreview: ["Review Hook", "Sentiment AI", "Urgent / Unhappy?", "Escalate / Output"],
    description:
      "Analyzes incoming product reviews or NPS feedback, alerts the team on negative experiences, and drafts empathetic replies.",
    tags: ["Reviews", "Sentiment", "NPS"],
    nodes: [
      {
        id: "rv_trig",
        kind: "trigger_webhook",
        label: "NPS Review Webhook",
        position: { x: 60, y: 175 },
        config: {
          samplePayloadJson: JSON.stringify(
            {
              body: { email: "user@mail.com", rating: 2, comment: "Login page timed out on mobile." },
              message: "Rating 2/5: Login page timed out on mobile.",
            },
            null,
            2
          ),
        },
      },
      {
        id: "rv_agent",
        kind: "ai_agent",
        label: "Sentiment Analyzer AI",
        position: { x: 370, y: 165 },
        config: {
          provider: "flash_api",
          model: "roleloop-flash",
          systemPrompt:
            "Analyze review sentiment. Set priority='high' if negative/bug reported, else 'normal'. Draft a concise empathetic response.",
          userPrompt: "{{trigger.message}}",
          structuredJson: true,
          jsonSchemaHint: '{"priority":"high|normal","sentiment":"negative|neutral|positive","reply":"string"}',
        },
      },
      {
        id: "rv_if",
        kind: "logic_if",
        label: "Negative Review?",
        position: { x: 690, y: 175 },
        config: {
          conditionLeft: "{{rv_agent.output.object.priority}}",
          conditionOp: "equals",
          conditionRight: "high",
        },
      },
      {
        id: "rv_alert",
        kind: "action_roleloop",
        label: "Escalate Unhappy User",
        position: { x: 990, y: 80 },
        config: {
          roleloopAction: "save_note",
          roleloopPayload: "NPS ALERT: {{rv_agent.output.text}}",
        },
      },
      {
        id: "rv_out",
        kind: "action_output",
        label: "Return Draft Reply",
        position: { x: 990, y: 265 },
        config: {
          outputTemplateJson: JSON.stringify({ ok: true, reply: "{{rv_agent.output.text}}" }, null, 2),
        },
      },
    ],
    edges: [
      { id: "rve1", source: "rv_trig", target: "rv_agent" },
      { id: "rve2", source: "rv_agent", target: "rv_if" },
      { id: "rve3", source: "rv_if", target: "rv_alert", sourceHandle: "true", label: "True" },
      { id: "rve4", source: "rv_if", target: "rv_out", sourceHandle: "false", label: "False" },
    ],
  },
  {
    id: "resume-ats-reviewer",
    name: "Resume Bullet & ATS Keyword Reviewer Agent",
    category: "Career & Study",
    triggerLabel: "Hosted Web Form",
    flowPreview: ["Resume Form", "ATS Coach AI", "Scored Feedback"],
    description:
      "Students paste resume bullets + target role and instantly get quantified bullet rewrites and missing ATS keywords.",
    tags: ["Resume", "ATS", "Career"],
    nodes: [
      {
        id: "res_form",
        kind: "trigger_form",
        label: "Resume Check Form",
        position: { x: 60, y: 170 },
        config: {
          formTitle: "AI Resume & ATS Bullet Reviewer",
          formDescription: "Paste 2-3 project bullets and target role for instant upgrade suggestions.",
          formFields: [
            { name: "name", label: "Target Role (e.g. Java Backend)", type: "text", required: true },
            { name: "email", label: "Student Email", type: "email", required: true },
            { name: "message", label: "Paste Resume Bullets", type: "textarea", required: true },
          ],
          samplePayloadJson: JSON.stringify(
            {
              body: {
                name: "Backend Engineer Intern",
                email: "student@roleloop.in",
                message: "Built a shopping website using React and Node. Fixed bugs and added login.",
              },
              message: "Built a shopping website using React and Node. Fixed bugs and added login.",
            },
            null,
            2
          ),
        },
      },
      {
        id: "res_agent",
        kind: "ai_agent",
        label: "ATS Career Coach AI",
        position: { x: 370, y: 165 },
        config: {
          provider: "flash_api",
          model: "roleloop-flash",
          systemPrompt:
            "Rewrite weak resume bullets into crisp XYZ-format engineering bullets with measurable verbs and list 3 missing ATS keywords for the target role.",
          userPrompt: "Target Role: {{trigger.body.name}}\nCurrent Bullets: {{trigger.message}}",
          structuredJson: true,
          jsonSchemaHint: '{"rewrittenBullets":"string","missingKeywords":"string","reply":"string"}',
        },
      },
      {
        id: "res_out",
        kind: "action_output",
        label: "ATS Review Result",
        position: { x: 690, y: 170 },
        config: {
          outputTemplateJson: JSON.stringify({ ok: true, review: "{{res_agent.output.text}}" }, null, 2),
        },
      },
    ],
    edges: [
      { id: "rese1", source: "res_form", target: "res_agent" },
      { id: "rese2", source: "res_agent", target: "res_out" },
    ],
  },
  {
    id: "mock-interview-coach",
    name: "Fresher Mock Interview Evaluator Agent",
    category: "Career & Study",
    triggerLabel: "Hosted Web Form",
    flowPreview: ["Answer Form", "Interviewer AI + Memory", "Feedback JSON"],
    description:
      "Grades a student's behavioral or technical interview answer, highlights gaps, and provides a 10/10 model answer.",
    tags: ["Interview", "Career", "Coaching"],
    nodes: [
      {
        id: "iv_form",
        kind: "trigger_form",
        label: "Submit Interview Answer",
        position: { x: 60, y: 175 },
        config: {
          formTitle: "AI Mock Interview Evaluator",
          formDescription: "Paste your interview question & your answer for structured feedback.",
          formFields: [
            { name: "name", label: "Round (Tech / Managerial / HR)", type: "text", required: true },
            { name: "email", label: "Student Email", type: "email", required: true },
            { name: "message", label: "Question & Your Answer", type: "textarea", required: true },
          ],
          samplePayloadJson: JSON.stringify(
            {
              body: {
                name: "HR Round",
                email: "meera@roleloop.in",
                message: "Q: Tell me about a challenge. A: Our database was slow so I added an index.",
              },
              message: "Q: Tell me about a challenge. A: Our database was slow so I added an index.",
            },
            null,
            2
          ),
        },
      },
      {
        id: "iv_agent",
        kind: "ai_agent",
        label: "Interview Coach AI",
        position: { x: 370, y: 165 },
        config: {
          provider: "flash_api",
          model: "roleloop-flash",
          systemPrompt:
            "Evaluate fresher interview answers constructively using STAR structure. Set priority='high' if the answer is too brief, score it out of 10, and provide an improved sample answer.",
          userPrompt: "Round: {{trigger.body.name}}\nSubmission: {{trigger.message}}",
          memoryEnabled: true,
          memoryKey: "{{trigger.body.email}}",
          structuredJson: true,
          jsonSchemaHint: '{"priority":"high|normal","scoreOutOf10":"number","reply":"string"}',
        },
      },
      {
        id: "iv_out",
        kind: "action_output",
        label: "Structured Feedback",
        position: { x: 690, y: 175 },
        config: {
          outputTemplateJson: JSON.stringify({ ok: true, feedback: "{{iv_agent.output.text}}" }, null, 2),
        },
      },
    ],
    edges: [
      { id: "ive1", source: "iv_form", target: "iv_agent" },
      { id: "ive2", source: "iv_agent", target: "iv_out" },
    ],
  },
  {
    id: "study-notes-flashcards",
    name: "Lecture Notes -> Summary & Quick Quiz Agent",
    category: "Career & Study",
    triggerLabel: "Hosted Web Form",
    flowPreview: ["Notes Form", "Tutor AI Agent", "Flashcards JSON"],
    description:
      "Converts raw classroom or reading notes into a beginner-friendly 3-bullet summary plus 3 practice check questions.",
    tags: ["Study", "Quiz", "Education"],
    nodes: [
      {
        id: "st_form",
        kind: "trigger_form",
        label: "Paste Class Notes",
        position: { x: 60, y: 170 },
        config: {
          formTitle: "Notes -> Summary & Quick Quiz",
          formDescription: "Paste any topic notes to generate revision flashcards.",
          formFields: [
            { name: "name", label: "Topic Name", type: "text", required: true },
            { name: "email", label: "Your Email", type: "email", required: true },
            { name: "message", label: "Paste Notes Here", type: "textarea", required: true },
          ],
          samplePayloadJson: JSON.stringify(
            {
              body: {
                name: "SQL Joins",
                email: "dev@roleloop.in",
                message: "INNER JOIN keeps matching rows. LEFT JOIN keeps all left rows even without matches.",
              },
              message: "INNER JOIN keeps matching rows. LEFT JOIN keeps all left rows even without matches.",
            },
            null,
            2
          ),
        },
      },
      {
        id: "st_agent",
        kind: "ai_agent",
        label: "Study Tutor Agent",
        position: { x: 370, y: 165 },
        config: {
          provider: "flash_api",
          model: "roleloop-flash",
          systemPrompt:
            "Summarize notes clearly in 3 simple points for complete beginners, then generate 3 short practice check questions with answers.",
          userPrompt: "Topic: {{trigger.body.name}}\nNotes: {{trigger.message}}",
          structuredJson: true,
          jsonSchemaHint: '{"summary":"string","quizQuestions":"string","reply":"string"}',
        },
      },
      {
        id: "st_out",
        kind: "action_output",
        label: "Revision Pack Output",
        position: { x: 690, y: 170 },
        config: {
          outputTemplateJson: JSON.stringify({ ok: true, studyPack: "{{st_agent.output.text}}" }, null, 2),
        },
      },
    ],
    edges: [
      { id: "ste1", source: "st_form", target: "st_agent" },
      { id: "ste2", source: "st_agent", target: "st_out" },
    ],
  },
  {
    id: "bug-report-triager",
    name: "Engineering Bug Repro & Severity Agent",
    category: "Ops & Engineering",
    triggerLabel: "Webhook",
    flowPreview: ["Bug Hook", "Engineering AI", "P0 / P1?", "Page Team / Log"],
    description:
      "Analyzes bug reports from QA or GitHub webhooks, assigns P0-P3 severity, guesses root module, and pages team on P0/P1.",
    tags: ["Engineering", "QA", "Bugs"],
    nodes: [
      {
        id: "bug_trig",
        kind: "trigger_webhook",
        label: "Bug Report Webhook",
        position: { x: 60, y: 175 },
        config: {
          samplePayloadJson: JSON.stringify(
            {
              body: { repo: "roleloop-web", title: "Checkout payment verification throws 500" },
              message: "500 error in /api/verify-payment when Razorpay signature fails",
            },
            null,
            2
          ),
        },
      },
      {
        id: "bug_agent",
        kind: "ai_agent",
        label: "QA Bug Triage AI",
        position: { x: 370, y: 165 },
        config: {
          provider: "flash_api",
          model: "roleloop-flash",
          systemPrompt:
            "Assign severity ('high' for checkout/auth crashes, else 'normal'), extract likely root file/module, and list 2 verification steps.",
          userPrompt: "Repo: {{trigger.body.repo}}\nBug: {{trigger.message}}",
          structuredJson: true,
          jsonSchemaHint: '{"priority":"high|normal","module":"string","reply":"string"}',
        },
      },
      {
        id: "bug_if",
        kind: "logic_if",
        label: "Critical Crash?",
        position: { x: 690, y: 175 },
        config: {
          conditionLeft: "{{bug_agent.output.object.priority}}",
          conditionOp: "equals",
          conditionRight: "high",
        },
      },
      {
        id: "bug_hook",
        kind: "action_connector",
        label: "Post Issue Tracker",
        position: { x: 990, y: 80 },
        config: {
          connectorPreset: "issue_tracker_rest",
          httpMethod: "POST",
          httpUrl: "https://www.roleloop.in/api/health",
          httpBodyJson: JSON.stringify(
            {
              repo: "{{trigger.body.repo}}",
              title: "{{trigger.body.title}}",
              priority: "{{bug_agent.output.object.priority}}",
              module: "{{bug_agent.output.object.module}}",
              reply: "{{bug_agent.output.object.reply}}",
            },
            null,
            2
          ),
        },
      },
      {
        id: "bug_out",
        kind: "action_output",
        label: "Standard Triage Log",
        position: { x: 990, y: 265 },
        config: {
          outputTemplateJson: JSON.stringify({ ok: true, triage: "{{bug_agent.output.text}}" }, null, 2),
        },
      },
    ],
    edges: [
      { id: "bge1", source: "bug_trig", target: "bug_agent" },
      { id: "bge2", source: "bug_agent", target: "bug_if" },
      { id: "bge3", source: "bug_if", target: "bug_hook", sourceHandle: "true", label: "True" },
      { id: "bge4", source: "bug_if", target: "bug_out", sourceHandle: "false", label: "False" },
    ],
  },
  {
    id: "release-notes-drafter",
    name: "Commit Log -> Clean Release Notes Agent",
    category: "Content & Automation",
    triggerLabel: "Manual / Webhook",
    flowPreview: ["Commits Input", "Writer AI Agent", "Markdown Output"],
    description:
      "Turns raw git commit subjects into user-friendly release notes grouped by Features, Improvements, and Bug Fixes.",
    tags: ["DevRel", "Release Notes", "Docs"],
    nodes: [
      {
        id: "rl_trig",
        kind: "trigger_manual",
        label: "Commit List Trigger",
        position: { x: 60, y: 170 },
        config: {
          samplePayloadJson: JSON.stringify(
            {
              message:
                "feat: add 20 workflow templates\nfix: mobile canvas scroll\nperf: faster workflow run logs",
            },
            null,
            2
          ),
        },
      },
      {
        id: "rl_agent",
        kind: "ai_agent",
        label: "Changelog Writer AI",
        position: { x: 370, y: 165 },
        config: {
          provider: "flash_api",
          model: "roleloop-flash",
          systemPrompt:
            "Convert raw commits into clean customer-facing release notes grouped under New Features, Improvements, and Bug Fixes.",
          userPrompt: "Commits:\n{{trigger.message}}",
          structuredJson: true,
          jsonSchemaHint: '{"releaseNotes":"string","reply":"string"}',
        },
      },
      {
        id: "rl_out",
        kind: "action_output",
        label: "Changelog JSON",
        position: { x: 690, y: 170 },
        config: {
          outputTemplateJson: JSON.stringify({ ok: true, notes: "{{rl_agent.output.text}}" }, null, 2),
        },
      },
    ],
    edges: [
      { id: "rle1", source: "rl_trig", target: "rl_agent" },
      { id: "rle2", source: "rl_agent", target: "rl_out" },
    ],
  },
  {
    id: "social-content-repurposer",
    name: "Announcement -> LinkedIn & X Post Generator",
    category: "Content & Automation",
    triggerLabel: "Hosted Web Form",
    flowPreview: ["Topic Form", "Social Copy AI", "Char Check JS", "Final Posts"],
    description:
      "Takes a product update or blog summary and writes ready-to-publish LinkedIn + X posts with character counts.",
    tags: ["Social", "Marketing", "Content"],
    nodes: [
      {
        id: "soc_form",
        kind: "trigger_form",
        label: "Product Update Form",
        position: { x: 60, y: 170 },
        config: {
          formTitle: "Content Repurposing Studio",
          formDescription: "Enter a feature launch or milestone to draft LinkedIn & X copy.",
          formFields: [
            { name: "name", label: "Product / Project Name", type: "text", required: true },
            { name: "email", label: "Author Email", type: "email", required: true },
            { name: "message", label: "Key Announcement Points", type: "textarea", required: true },
          ],
          samplePayloadJson: JSON.stringify(
            {
              body: {
                name: "RoleLoop AI Workflows",
                email: "team@roleloop.in",
                message: "Launched 20 real AI agent templates with one-click Publish Live URLs.",
              },
              message: "Launched 20 real AI agent templates with one-click Publish Live URLs.",
            },
            null,
            2
          ),
        },
      },
      {
        id: "soc_agent",
        kind: "ai_agent",
        label: "Social Copywriter AI",
        position: { x: 370, y: 165 },
        config: {
          provider: "flash_api",
          model: "roleloop-flash",
          systemPrompt:
            "Write 1 crisp social launch post (no fluff, clear hook) and 1 concise microblog post under 240 chars.",
          userPrompt: "Product: {{trigger.body.name}}\nUpdate: {{trigger.message}}",
          structuredJson: true,
          jsonSchemaHint: '{"linkedinPost":"string","xPost":"string","reply":"string"}',
        },
      },
      {
        id: "soc_code",
        kind: "logic_code",
        label: "Count X Characters",
        position: { x: 680, y: 170 },
        config: {
          codeScript:
            "const reply = String(($input.object && $input.object.xPost) || '');\nreturn { draft: reply, totalChars: reply.length, withinLimit: reply.length <= 280 };",
        },
      },
    ],
    edges: [
      { id: "soce1", source: "soc_form", target: "soc_agent" },
      { id: "soce2", source: "soc_agent", target: "soc_code" },
    ],
  },
  {
    id: "student-project-reviewer",
    name: "Workspace Deliverable -> Mentor Review Agent",
    category: "Career & Study",
    triggerLabel: "RoleLoop Event",
    flowPreview: ["Task Submitted", "Mentor AI", "Save Mentor Note"],
    description:
      "Fires automatically when a student submits a workspace task, reviews edge-case coverage, and posts mentor feedback.",
    tags: ["RoleLoop Event", "Mentor", "Study"],
    nodes: [
      {
        id: "spr_ev",
        kind: "trigger_event",
        label: "On Task Submitted",
        position: { x: 60, y: 170 },
        config: {
          eventName: "task_submitted",
          samplePayloadJson: JSON.stringify(
            { event: "task_submitted", projectNumber: 1, day: 3, message: "Submitted PR with 3/3 unit tests passing." },
            null,
            2
          ),
        },
      },
      {
        id: "spr_agent",
        kind: "ai_agent",
        label: "Senior Mentor AI",
        position: { x: 370, y: 165 },
        config: {
          provider: "flash_api",
          model: "roleloop-flash",
          systemPrompt:
            "Act as a supportive senior engineer reviewing a fresher's daily task submission. Give 1 praise point and 1 production-grade improvement tip.",
          userPrompt: "Event: {{trigger.message}}",
          structuredJson: true,
          jsonSchemaHint: '{"praise":"string","improvement":"string","reply":"string"}',
        },
      },
      {
        id: "spr_act",
        kind: "action_roleloop",
        label: "Save Mentor Feedback",
        position: { x: 690, y: 170 },
        config: {
          roleloopAction: "save_note",
          roleloopPayload: "Mentor AI Review: {{spr_agent.output.text}}",
        },
      },
    ],
    edges: [
      { id: "spre1", source: "spr_ev", target: "spr_agent" },
      { id: "spre2", source: "spr_agent", target: "spr_act" },
    ],
  },
  {
    id: "meeting-notes-action-items",
    name: "Meeting Notes -> Action Items Extractor Agent",
    category: "Content & Automation",
    triggerLabel: "Hosted Web Form",
    flowPreview: ["Notes Form", "Extractor AI", "Tasks JSON"],
    description:
      "Turns messy standup or client meeting transcripts into owners, deadlines, and crisp action-item checklists.",
    tags: ["Meetings", "Productivity", "JSON"],
    nodes: [
      {
        id: "mt_form",
        kind: "trigger_form",
        label: "Meeting Transcript Form",
        position: { x: 60, y: 170 },
        config: {
          formTitle: "Meeting Notes -> Action Items",
          formDescription: "Paste raw standup or call notes to extract clean owners and next steps.",
          formFields: [
            { name: "name", label: "Meeting Name", type: "text", required: true },
            { name: "email", label: "Your Email", type: "email", required: true },
            { name: "message", label: "Raw Notes / Transcript", type: "textarea", required: true },
          ],
          samplePayloadJson: JSON.stringify(
            {
              body: {
                name: "Sprint 4 Standup",
                email: "pm@roleloop.in",
                message: "Riya will finish auth tests by Wednesday. Aarav is fixing mobile header CSS today.",
              },
              message: "Riya will finish auth tests by Wednesday. Aarav is fixing mobile header CSS today.",
            },
            null,
            2
          ),
        },
      },
      {
        id: "mt_agent",
        kind: "ai_agent",
        label: "Action Item AI",
        position: { x: 370, y: 165 },
        config: {
          provider: "flash_api",
          model: "roleloop-flash",
          systemPrompt:
            "Extract exact owners, tasks, and deadlines cleanly. Highlight any blockers if mentioned.",
          userPrompt: "Meeting: {{trigger.body.name}}\nNotes: {{trigger.message}}",
          structuredJson: true,
          jsonSchemaHint: '{"actionItems":"string","blockers":"string","reply":"string"}',
        },
      },
      {
        id: "mt_out",
        kind: "action_output",
        label: "Checklist Output",
        position: { x: 690, y: 170 },
        config: {
          outputTemplateJson: JSON.stringify({ ok: true, summary: "{{mt_agent.output.text}}" }, null, 2),
        },
      },
    ],
    edges: [
      { id: "mte1", source: "mt_form", target: "mt_agent" },
      { id: "mte2", source: "mt_agent", target: "mt_out" },
    ],
  },
  {
    id: "invoice-expense-classifier",
    name: "Invoice & Expense Auto-Categorizer Agent",
    category: "Content & Automation",
    triggerLabel: "Webhook",
    flowPreview: ["Receipt Hook", "Finance AI", "Edit Fields", "Output JSON"],
    description:
      "Reads vendor descriptions/receipts via Webhook, assigns accounting category (Cloud, SaaS, Travel, Ops), and normalizes JSON.",
    tags: ["Finance", "Ops", "JSON"],
    nodes: [
      {
        id: "inv_trig",
        kind: "trigger_webhook",
        label: "Expense Webhook",
        position: { x: 60, y: 170 },
        config: {
          samplePayloadJson: JSON.stringify(
            {
              body: { vendor: "CloudHost Co", amount: 20, currency: "USD", memo: "Pro hosting plan" },
              message: "Vendor: CloudHost Co, Amount: $20 USD, Memo: Pro hosting plan",
            },
            null,
            2
          ),
        },
      },
      {
        id: "inv_agent",
        kind: "ai_agent",
        label: "Expense Classifier AI",
        position: { x: 370, y: 165 },
        config: {
          provider: "flash_api",
          model: "roleloop-flash",
          systemPrompt:
            "Categorize expense into Cloud Hosting | AI APIs | Marketing | Office Ops and write a clean 1-line ledger memo.",
          userPrompt: "{{trigger.message}}",
          structuredJson: true,
          jsonSchemaHint: '{"category":"string","ledgerMemo":"string","reply":"string"}',
        },
      },
      {
        id: "inv_map",
        kind: "logic_transform",
        label: "Normalize Ledger Row",
        position: { x: 690, y: 170 },
        config: {
          transformTemplateJson: JSON.stringify(
            {
              vendor: "{{trigger.body.vendor}}",
              amount: "{{trigger.body.amount}}",
              classified: "{{inv_agent.output.text}}",
            },
            null,
            2
          ),
        },
      },
    ],
    edges: [
      { id: "inve1", source: "inv_trig", target: "inv_agent" },
      { id: "inve2", source: "inv_agent", target: "inv_map" },
    ],
  },
];
