import type { WorkflowPaletteItem } from "./templates";
import type { WorkflowGraphNode, WorkflowNodeConfig } from "./types";

export type WorkflowChannelPresetId =
  | "whatsapp"
  | "chatbot"
  | "telegram"
  | "slack"
  | "github"
  | "email"
  | "general";

export const WORKFLOW_CHANNEL_PRESETS: Array<{
  id: Exclude<WorkflowChannelPresetId, "general">;
  label: string;
  brandIcon: string;
}> = [
  { id: "whatsapp", label: "WhatsApp", brandIcon: "whatsapp" },
  { id: "chatbot", label: "ChatGPT / Bot", brandIcon: "ai_agent" },
  { id: "telegram", label: "Telegram", brandIcon: "telegram" },
  { id: "slack", label: "Slack", brandIcon: "slack" },
  { id: "github", label: "GitHub", brandIcon: "github" },
  { id: "email", label: "Email", brandIcon: "email" },
];

export function findPrimaryAgentId(nodes: WorkflowGraphNode[]): string {
  const agent = nodes.find((n) => n.kind === "ai_agent");
  return agent?.id || "agent_1";
}

export function detectCanvasChannel(nodes: WorkflowGraphNode[]): WorkflowChannelPresetId {
  for (const n of nodes) {
    const icon = n.config?.brandIcon;
    const hay = `${n.label} ${n.config?.httpUrl ?? ""} ${n.config?.userPrompt ?? ""}`;
    if (icon === "whatsapp" || /whatsapp|\bwa\b/i.test(hay)) return "whatsapp";
    if (icon === "telegram" || /telegram/i.test(hay)) return "telegram";
    if (icon === "slack" || /slack/i.test(hay)) return "slack";
    if (icon === "github" || /github|pull request|\bpr\b/i.test(hay)) return "github";
    if (/website chat|chat hook|chatbot|visitor|chatgpt/i.test(hay)) return "chatbot";
    if (icon === "email" || n.kind === "action_email") return "email";
  }
  return "general";
}

function defaultTriggerPayloadForPreset(preset: WorkflowChannelPresetId): string {
  switch (preset) {
    case "whatsapp":
      return JSON.stringify(
        {
          body: {
            From: "+919876543210",
            ProfileName: "Aarav",
            Body: "Hi, where is my order #ORD-449?",
          },
          message: "Hi, where is my order #ORD-449?",
        },
        null,
        2
      );
    case "chatbot":
      return JSON.stringify(
        {
          body: {
            userId: "visitor_101",
            name: "Riya",
            message: "Remember my goal is Backend Java. What should I study first?",
          },
          message: "Remember my goal is Backend Java. What should I study first?",
        },
        null,
        2
      );
    case "telegram":
      return JSON.stringify(
        {
          body: {
            chatId: "tg_88421",
            username: "aarav_dev",
            text: "Hey bot, summarize today's schedule!",
          },
          message: "Hey bot, summarize today's schedule!",
        },
        null,
        2
      );
    case "slack":
      return JSON.stringify(
        {
          body: {
            channel: "#support-triage",
            user: "priya",
            text: "Customer reported login timeout on mobile checkout.",
          },
          message: "Customer reported login timeout on mobile checkout.",
        },
        null,
        2
      );
    case "github":
      return JSON.stringify(
        {
          body: {
            repo: "roleloop/backend-service",
            prNumber: 42,
            diffSummary: "Added SQL index and retry backoff on /api/orders",
          },
          message: "Review PR #42: Added SQL index and retry backoff on /api/orders",
        },
        null,
        2
      );
    case "email":
      return JSON.stringify(
        {
          body: {
            name: "Kiran",
            email: "kiran@roleloop.in",
            subject: "Onboarding question",
            message: "Can you share the 4-week project timeline?",
          },
          message: "Can you share the 4-week project timeline?",
        },
        null,
        2
      );
    default:
      return JSON.stringify({ message: "Hello from RoleLoop trigger!" }, null, 2);
  }
}

function defaultAgentConfigForPreset(
  preset: WorkflowChannelPresetId,
  base: WorkflowNodeConfig
): Partial<WorkflowNodeConfig> {
  switch (preset) {
    case "whatsapp":
      return {
        systemPrompt:
          "You are a polite WhatsApp support assistant. Reply warmly in 2-3 short friendly lines.",
        userPrompt:
          "Sender: {{trigger.body.ProfileName}} ({{trigger.body.From}})\nMessage: {{trigger.body.Body}}",
        memoryEnabled: true,
        memoryKey: "{{trigger.body.From}}",
        structuredJson: false,
      };
    case "chatbot":
      return {
        systemPrompt:
          "You are a helpful ChatGPT-style assistant. Give clear, concise answers and remember what the user shared earlier.",
        userPrompt: "{{trigger.message}}",
        memoryEnabled: true,
        memoryKey: "{{trigger.body.userId}}",
        structuredJson: false,
      };
    case "telegram":
      return {
        systemPrompt:
          "You are a fast Telegram bot assistant. Reply clearly with crisp formatting in 2-4 lines.",
        userPrompt:
          "Telegram user @{{trigger.body.username}} ({{trigger.body.chatId}}): {{trigger.body.text}}",
        memoryEnabled: true,
        memoryKey: "{{trigger.body.chatId}}",
        structuredJson: false,
      };
    case "slack":
      return {
        systemPrompt:
          "You are a helpful engineering Slack copilot. Summarize root cause and next steps clearly.",
        userPrompt:
          "Channel {{trigger.body.channel}} from {{trigger.body.user}}: {{trigger.body.text}}",
        memoryEnabled: true,
        memoryKey: "{{trigger.body.channel}}",
        structuredJson: false,
      };
    case "github":
      return {
        systemPrompt:
          "You are a senior code reviewer. List 1 strength, 1 edge-case risk, and 1 test check for this PR.",
        userPrompt:
          "Repo: {{trigger.body.repo}} PR #{{trigger.body.prNumber}}\nChanges: {{trigger.body.diffSummary}}",
        memoryEnabled: false,
        structuredJson: false,
      };
    case "email":
      return {
        systemPrompt:
          "Write a warm, professional email reply addressing the sender's question concisely.",
        userPrompt:
          "From: {{trigger.body.name}} ({{trigger.body.email}})\nSubject: {{trigger.body.subject}}\nMessage: {{trigger.message}}",
        memoryEnabled: false,
        structuredJson: false,
      };
    default:
      return base;
  }
}

function defaultOutputTemplateForPreset(
  preset: WorkflowChannelPresetId,
  agentId: string
): string {
  if (preset === "whatsapp") {
    return JSON.stringify(
      {
        ok: true,
        channel: "whatsapp",
        to: "{{trigger.body.From}}",
        reply: `{{${agentId}.output.text}}`,
      },
      null,
      2
    );
  }
  if (preset === "chatbot") {
    return JSON.stringify(
      {
        ok: true,
        channel: "web_chat",
        userId: "{{trigger.body.userId}}",
        reply: `{{${agentId}.output.text}}`,
      },
      null,
      2
    );
  }
  if (preset === "telegram") {
    return JSON.stringify(
      {
        ok: true,
        channel: "telegram",
        chatId: "{{trigger.body.chatId}}",
        reply: `{{${agentId}.output.text}}`,
      },
      null,
      2
    );
  }
  if (preset === "slack") {
    return JSON.stringify(
      {
        ok: true,
        channel: "{{trigger.body.channel}}",
        reply: `{{${agentId}.output.text}}`,
      },
      null,
      2
    );
  }
  return JSON.stringify(
    {
      ok: true,
      reply: `{{${agentId}.output.text}}`,
    },
    null,
    2
  );
}

/** Auto-configures newly added canvas nodes using the active workflow channel and real AI Agent ID. */
export function buildSmartNodeDefaultsForAdd(
  item: WorkflowPaletteItem,
  existingNodes: WorkflowGraphNode[]
): { label: string; config: WorkflowNodeConfig } {
  const channel = detectCanvasChannel(existingNodes);
  const agentId = findPrimaryAgentId(existingNodes);
  const baseConfig: WorkflowNodeConfig = { ...item.defaultConfig };

  if (item.kind === "ai_agent" && channel !== "general") {
    return {
      label: item.label,
      config: {
        ...baseConfig,
        ...defaultAgentConfigForPreset(channel, baseConfig),
      },
    };
  }

  if (item.kind === "action_output") {
    const channelLabel =
      channel === "whatsapp"
        ? "Send WhatsApp Reply"
        : channel === "chatbot"
          ? "Send Chat Reply"
          : channel === "telegram"
            ? "Send Telegram Reply"
            : item.label;
    return {
      label: channelLabel,
      config: {
        ...baseConfig,
        ...(channel === "whatsapp" || channel === "telegram" ? { brandIcon: channel } : {}),
        outputTemplateJson: defaultOutputTemplateForPreset(channel, agentId),
      },
    };
  }

  if (item.kind === "action_email") {
    return {
      label: item.label,
      config: {
        ...baseConfig,
        emailBody: `Hello,\n\n{{${agentId}.output.text}}\n\nSent automatically by RoleLoop Workflows.`,
      },
    };
  }

  if (item.kind === "action_http" && channel === "whatsapp") {
    return {
      label: "Send WhatsApp API Reply",
      config: {
        ...baseConfig,
        brandIcon: "whatsapp",
        httpBodyJson: JSON.stringify(
          { to: "{{trigger.body.From}}", body: `{{${agentId}.output.text}}` },
          null,
          2
        ),
      },
    };
  }

  if (item.kind === "logic_if") {
    return {
      label: item.label,
      config: {
        ...baseConfig,
        conditionLeft: `{{${agentId}.output.object.priority}}`,
      },
    };
  }

  return { label: item.label, config: baseConfig };
}

const GENERIC_OR_PRESET_LABELS = new Set([
  "Webhook Trigger",
  "Manual Trigger",
  "WhatsApp Webhook",
  "Website Chat Hook",
  "Telegram Webhook",
  "Slack Webhook",
  "GitHub Webhook",
  "Email Webhook",
  "Respond / Output",
  "Send WhatsApp Reply",
  "Send Chat Reply",
  "Send Telegram Reply",
  "Send Slack Reply",
  "AI Agent",
]);

/** Builds a 1-click Node patch when a user switches channel preset (WhatsApp, Chatbot, Telegram, Slack, etc.). */
export function buildChannelPresetPatch(params: {
  preset: Exclude<WorkflowChannelPresetId, "general">;
  node: WorkflowGraphNode;
  allNodes: WorkflowGraphNode[];
}): Partial<WorkflowGraphNode> {
  const { preset, node, allNodes } = params;
  const cfg = node.config ?? {};
  const agentId = findPrimaryAgentId(allNodes);
  const presetEntry = WORKFLOW_CHANNEL_PRESETS.find((p) => p.id === preset);
  const shouldRename = GENERIC_OR_PRESET_LABELS.has(node.label.trim());

  if (node.kind === "trigger_webhook" || node.kind === "trigger_manual") {
    const labelMap: Record<Exclude<WorkflowChannelPresetId, "general">, string> = {
      whatsapp: "WhatsApp Webhook",
      chatbot: "Website Chat Hook",
      telegram: "Telegram Webhook",
      slack: "Slack Webhook",
      github: "GitHub Webhook",
      email: "Email Webhook",
    };
    return {
      ...(shouldRename ? { label: labelMap[preset] } : {}),
      config: {
        ...cfg,
        brandIcon: presetEntry?.brandIcon,
        samplePayloadJson: defaultTriggerPayloadForPreset(preset),
      },
    };
  }

  if (node.kind === "ai_agent") {
    return {
      config: {
        ...cfg,
        ...defaultAgentConfigForPreset(preset, cfg),
      },
    };
  }

  if (node.kind === "action_output") {
    const outLabelMap: Record<Exclude<WorkflowChannelPresetId, "general">, string> = {
      whatsapp: "Send WhatsApp Reply",
      chatbot: "Send Chat Reply",
      telegram: "Send Telegram Reply",
      slack: "Send Slack Reply",
      github: "PR Review Reply",
      email: "Email Draft Reply",
    };
    return {
      ...(shouldRename ? { label: outLabelMap[preset] } : {}),
      config: {
        ...cfg,
        brandIcon: presetEntry?.brandIcon,
        outputTemplateJson: defaultOutputTemplateForPreset(preset, agentId),
      },
    };
  }

  return {
    config: {
      ...cfg,
      brandIcon: presetEntry?.brandIcon,
    },
  };
}
