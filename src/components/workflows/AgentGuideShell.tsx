"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Bot,
  Check,
  CheckCircle2,
  ClipboardCopy,
  GitBranch,
  Globe,
  KeyRound,
  Layers,
  Mail,
  MessageSquare,
  Play,
  ShieldAlert,
  Sparkles,
  Wrench,
  Zap,
} from "lucide-react";
import { Button } from "../roleloop/ui";
import { HairlineFigure } from "../ui/HairlineFigure";

interface FlowDiagramStep {
  title: string;
  subtitle: string;
  tone: "trigger" | "agent" | "logic" | "action";
}

interface CopySnippet {
  label: string;
  code: string;
}

interface SlideSection {
  heading: string;
  points: string[];
  tip?: string;
}

interface GuideSlide {
  id: string;
  stepLabel: string;
  title: string;
  summary: string;
  icon: React.ElementType;
  category: "Basics" | "Setup" | "Recipes" | "Pro Tips";
  diagram?: FlowDiagramStep[];
  sections: SlideSection[];
  snippets?: CopySnippet[];
  checklist?: string[];
  actionHref?: { label: string; href: string };
}

const TONE_STYLES: Record<FlowDiagramStep["tone"], string> = {
  trigger:
    "border-sky-500/40 bg-sky-500/10 text-sky-900 dark:text-sky-100",
  agent:
    "border-[#4F46E5]/50 bg-[#4F46E5]/10 text-[#1B1B4B] dark:text-indigo-100",
  logic:
    "border-amber-500/45 bg-amber-500/10 text-amber-950 dark:text-amber-100",
  action:
    "border-emerald-500/45 bg-emerald-500/10 text-emerald-950 dark:text-emerald-100",
};

const SLIDES: GuideSlide[] = [
  {
    id: "what-is-agent",
    stepLabel: "Slide 1 of 10",
    title: "What Is an AI Agent? (No Experience Needed)",
    summary:
      "Think of an AI Agent as a smart assistant at a reception desk: a message comes in, it reads and thinks, decides what to do next, and sends the right reply automatically.",
    icon: Sparkles,
    category: "Basics",
    diagram: [
      { title: "1. Message Arrives", subtitle: "Form, Webhook, or Chat", tone: "trigger" },
      { title: "2. AI Brain Thinks", subtitle: "Reads + Uses Memory", tone: "agent" },
      { title: "3. Smart Decision", subtitle: "Urgent vs Normal?", tone: "logic" },
      { title: "4. Real Action", subtitle: "Reply Email / WhatsApp / API", tone: "action" },
    ],
    sections: [
      {
        heading: "How an AI Agent differs from normal code",
        points: [
          "Normal automation only follows strict rules (like: 'if text contains the exact word refund, reply X'). If a customer writes 'my payment failed twice', strict rules break.",
          "An AI Agent understands human meaning, extracts details (name, urgency, question), remembers earlier replies, and writes a helpful answer in seconds.",
          "In RoleLoop, you connect boxes visually on a canvas — zero boilerplate setup required.",
        ],
        tip: "You do NOT need to understand machine learning to build agents. If you can write clear English instructions for a new teammate, you can build an AI Agent.",
      },
      {
        heading: "What you can build on this platform",
        points: [
          "Website Customer Chatbot (remembers conversation per user).",
          "WhatsApp Auto-Reply Agent (answers inquiries 24/7 via webhook + HTTP API).",
          "Hosted Form -> AI Summary -> Email Triage Bot (zero external website needed).",
          "Scheduled Daily Report Agent (runs automatically on a timer).",
        ],
      },
    ],
  },
  {
    id: "four-building-blocks",
    stepLabel: "Slide 2 of 10",
    title: "The 4 Building Blocks (Node Cheat Sheet)",
    summary:
      "Every agent in RoleLoop is built from just 4 colored box types on the canvas. Click '+' on the right side of the editor anytime to add them.",
    icon: Layers,
    category: "Basics",
    diagram: [
      { title: "Triggers", subtitle: "Start the flow", tone: "trigger" },
      { title: "AI Agent", subtitle: "Think & generate", tone: "agent" },
      { title: "Logic", subtitle: "Branch & clean data", tone: "logic" },
      { title: "Actions", subtitle: "Send & respond", tone: "action" },
    ],
    sections: [
      {
        heading: "1. Triggers — What wakes your workflow up",
        points: [
          "Manual Trigger: Click 'Execute Workflow' yourself with sample JSON while building.",
          "Hosted Web Form: RoleLoop gives you a live public webpage form anyone can submit.",
          "Webhook Trigger: Gives you a private HTTPS link that external apps (WhatsApp providers, websites, payment hooks) call whenever an event happens.",
          "Schedule (Cron): Wakes up automatically on a schedule (daily or custom times).",
          "RoleLoop Event: Fires when a student submits a workspace task or Qualifier test.",
        ],
      },
      {
        heading: "2. AI Agent + 3. Logic + 4. Actions",
        points: [
          "AI Agent: Your main LLM brain. Connects optional bottom sub-nodes for Model, Persistent Memory, Tools, and MCP Tool Servers.",
          "Logic Nodes: 'If / Else Condition' and 'Switch / Router' split paths (True vs False). 'Code Script (JS)' and 'Edit Fields' reshape JSON fields.",
          "Action Nodes: 'HTTP Request' / 'REST Connector' talk to any external HTTPS API; 'Send Email' sends alerts; 'Respond / Output' sends back the final reply.",
        ],
      },
    ],
  },
  {
    id: "api-keys-vault",
    stepLabel: "Slide 3 of 10",
    title: "Step 1: Adding a Free AI API Key in Vault",
    summary:
      "An API key is like a library card or SIM card that lets your workflow ask an AI model to think. You can test for free with zero key, or add a free Gemini / Groq key in 30 seconds.",
    icon: KeyRound,
    category: "Setup",
    sections: [
      {
        heading: "Option A — Zero-Key Free Sandbox (Great for first 10 minutes)",
        points: [
          "If you leave Vault empty, RoleLoop automatically runs Free Sandbox Simulation so you can practice triggers, branching, logs, and forms with zero setup.",
        ],
      },
      {
        heading: "Option B — Best Free Real AI Key: Google AI Studio (Gemini)",
        points: [
          "1. Open https://aistudio.google.com/apikey in a new tab and sign in with Google (no credit card needed).",
          "2. Click 'Create API key' -> IMPORTANT: choose 'Create API key in new project' (never reuse an old deleted Cloud project, or Google will reject it).",
          "3. Copy the key, open RoleLoop -> Create -> AI Workflows -> click 'Vault'.",
          "4. Select 'Flash LLM Engine Key', paste your key, and click 'Encrypt & Save Key'.",
        ],
        tip: "Once saved in Vault, RoleLoop automatically picks up your latest Flash key on AI Agent nodes — even if the node dropdown is left on Auto!",
      },
      {
        heading: "Option C — Fast Free Key: Groq API (Recommended for Speed)",
        points: [
          "1. Sign up free at https://console.groq.com/keys (no credit card needed) and create your own gsk_... key.",
          "2. In RoleLoop -> Create -> AI Workflows -> click 'Vault' -> choose 'Chat Completions (/v1) Key' -> paste your gsk_... key and click Save.",
          "3. Inside any AI Agent's right-side 'Node Config' panel, set Provider = 'Chat Completions (/v1)' and Model ID = 'openai/gpt-oss-20b' (or leave 'roleloop-chat' — RoleLoop auto-picks it for Groq keys).",
          "4. Every student uses their own Vault key in their own account, so 3,000+ students can run Groq bots without blocking each other.",
        ],
        tip: "With a gsk_... Groq key saved in Vault, RoleLoop automatically routes requests to https://api.groq.com/openai/v1 — you don't even have to type a custom URL.",
      },
      {
        heading: "All Supported Model IDs Cheat Sheet (By Provider)",
        points: [
          "Groq (Provider: Chat Completions (/v1), key gsk_...): openai/gpt-oss-20b (Fastest ~1,000 tok/s, default for roleloop-chat) | openai/gpt-oss-120b (Stronger 120B reasoning) | llama-3.1-8b-instant | llama-3.3-70b-versatile (Llama models require access in Groq Console).",
          "Google Gemini (Provider: Flash LLM Engine, key AIza...): gemini-3.8-flash (Latest coding & tool-calling Flash) | gemini-3.6-flash (Fast stable) | gemini-3.5-flash-lite (Lowest latency for high-volume chat) | gemini-2.5-flash (Fallback) | gemini-4-carbon / gemini-4-argon (Flagship, if enabled on project).",
          "OpenAI (Provider: Chat Completions (/v1), key sk-...): gpt-4o-mini (Default if left on roleloop-chat) | gpt-4.1-mini (1M context) | gpt-5-mini | gpt-5.",
          "Anthropic Claude (Provider: Messages Reasoning API, key sk-ant-...): claude-haiku-5-5 | claude-haiku-4-5 | claude-sonnet-5-5 | claude-opus-5-5.",
          "Local / Ollama / Custom (/v1) (Provider: Local / Custom (/v1)): llama3.2 (Default) | qwen2.5:7b | mistral (or any loaded model tag).",
        ],
      },
    ],
    snippets: [
      {
        label: "Fastest Free Groq Model ID (Chat Completions (/v1))",
        code: "openai/gpt-oss-20b",
      },
      {
        label: "Best Free Google Gemini Model IDs (Flash LLM Engine)",
        code: "gemini-3.8-flash\ngemini-3.5-flash-lite",
      },
      {
        label: "OpenAI & Anthropic Model IDs",
        code: "OpenAI (Chat Completions): gpt-4o-mini  |  gpt-4.1-mini\nAnthropic (Messages API): claude-haiku-5-5  |  claude-sonnet-5-5",
      },
    ],
  },
  {
    id: "first-ai-agent",
    stepLabel: "Slide 4 of 10",
    title: "Example 1: Build a Conversational AI Assistant (2 Nodes)",
    summary:
      "Start from a completely blank canvas and build your own live interactive AI study tutor, coding helper, or Q&A assistant in under 3 minutes.",
    icon: Bot,
    category: "Recipes",
    diagram: [
      { title: "Webhook Trigger", subtitle: "Receives chat messages", tone: "trigger" },
      { title: "AI Agent + Memory", subtitle: "Chat Completions (/v1)", tone: "agent" },
      { title: "Open Live Chat", subtitle: "Full AI Chat UI", tone: "action" },
    ],
    sections: [
      {
        heading: "Step-by-step from a Blank Canvas",
        points: [
          "Step 1: Go to Create -> AI Workflows -> click '...' (top-right options) -> choose 'New Blank Workflow'.",
          "Step 2: Click 'Add first step...' on the blank canvas -> pick 'Webhook Trigger'.",
          "Step 3: Click '+' (right tool rail) -> add 'AI Agent' -> drag a wire from the Trigger's right dot to the AI Agent's left dot.",
          "Step 4: Click the AI Agent node and configure it in the right 'Node Config' panel: Provider = 'Chat Completions (/v1)', Model ID = 'roleloop-chat', User Prompt = {{trigger.message}}, and tick 'Window Memory' (leave 'Output Parser (JSON)' unchecked for natural chat).",
          "Step 5: Click 'Execute Workflow' (bottom-center of canvas) -> verify green checkmarks in the right 'Logs' tab -> click 'Save' -> click 'Publish'.",
          "Step 6: Click 'Open Live Chat' in the green 'Live' bar at the top — you now have a full conversational AI thread ('AI Chat' tab) with memory and 'New Chat'!",
        ],
      },
      {
        heading: "3 Ways users reach your Agent after Publish",
        points: [
          "1. Live AI Chat & Messaging Screen: Click 'Open Live Chat' (/chat/...) in the green Live bar to talk to your agent directly.",
          "2. Public Intake Form: Use 'Hosted Web Form' as your Trigger and click 'Open Form' (/forms/...) for a shareable web form page.",
          "3. Developer API Webhook: Click 'API' in the green Live bar to copy the HTTPS endpoint and call it from your own React, mobile, or backend project.",
        ],
      },
    ],
    snippets: [
      {
        label: "Conversational AI System Instructions (Copy & Paste)",
        code: "You are a clear, helpful interactive coding and study assistant. Explain step by step with concise examples and remember what the user told you earlier.",
      },
      {
        label: "User Prompt Expression for AI Assistant",
        code: "{{trigger.message}}",
      },
    ],
    actionHref: { label: "Try Blank Workflow in Builder", href: "/workflows" },
  },
  {
    id: "website-chatbot",
    stepLabel: "Slide 5 of 10",
    title: "Example 2: Build a Website Customer Support Chatbot",
    summary:
      "Build an FAQ or campus portal chatbot that remembers every visitor separately by userId and works both in RoleLoop's Live Chat and on your own HTML/React site.",
    icon: MessageSquare,
    category: "Recipes",
    diagram: [
      { title: "Website Chat Hook", subtitle: "userId + message", tone: "trigger" },
      { title: "AI Agent + Memory", subtitle: "Session Key = userId", tone: "agent" },
      { title: "Live Chat / API", subtitle: "Returns agent reply", tone: "action" },
    ],
    sections: [
      {
        heading: "Build & connect your Website Chatbot step-by-step",
        points: [
          "1. Start from '...' -> 'New Blank Workflow' -> add 'Webhook Trigger' and rename it 'Website Chat Hook'.",
          "2. Add 'AI Agent' and connect Website Chat Hook -> AI Agent. Set System Instructions to your product/campus FAQs, and set User Prompt to: Visitor ({{trigger.body.userId}}): {{trigger.message}}",
          "3. Turn ON 'Window Memory', then click '+' under 'Memory' on the bottom of the AI Agent card -> set Session Key to {{trigger.body.userId}} so Visitor A never mixes with Visitor B.",
          "4. Keep 'Output Parser (JSON)' OFF for natural conversation replies, click 'Execute Workflow', then 'Save' and 'Publish'.",
          "5. Test immediately via 'Open Live Chat', or click 'API' in the green Live bar and POST { userId, message } JSON from your own website frontend.",
        ],
        tip: "RoleLoop saves conversation turns per Session Key cleanly in PostgreSQL — zero extra database or Redis setup needed.",
      },
    ],
    snippets: [
      {
        label: "Per-Visitor Memory Session Key Expression",
        code: "{{trigger.body.userId}}",
      },
      {
        label: "Sample POST JSON From Your Website to RoleLoop API",
        code: '{\n  "userId": "visitor_101",\n  "message": "Remember I am preparing for Backend Java. How much is Pro?"\n}',
      },
    ],
  },
  {
    id: "whatsapp-agent",
    stepLabel: "Slide 6 of 10",
    title: "Example 3: WhatsApp Auto-Reply Agent (Step-by-Step)",
    summary:
      "Build a real WhatsApp AI bot from a blank canvas with green WhatsApp badges, per-phone memory, instant browser testing in WhatsApp Mode, and optional real-phone webhook connection.",
    icon: PhoneBadgeIcon,
    category: "Recipes",
    diagram: [
      { title: "WhatsApp Webhook", subtitle: "From + ProfileName + Body", tone: "trigger" },
      { title: "AI Agent + Memory", subtitle: "Key = {{trigger.body.From}}", tone: "agent" },
      { title: "WhatsApp Reply", subtitle: "Live WhatsApp Mode / API", tone: "action" },
    ],
    sections: [
      {
        heading: "Part A — Build & test on RoleLoop in 3 minutes (Blank Canvas)",
        points: [
          "1. Click '...' -> 'New Blank Workflow' -> 'Add first step...' -> add 'Webhook Trigger' -> click the 1-Click 'WhatsApp' Channel Preset button inside Node Config (or rename it 'WhatsApp Webhook') to turn it green and auto-fill the WhatsApp test JSON.",
          "2. Add 'AI Agent' -> connect WhatsApp Webhook -> AI Agent. Your WhatsApp System Instructions, User Prompt, Window Memory, and Session Key ({{trigger.body.From}}) are filled automatically! Set Provider = 'Chat Completions (/v1)' and Model ID = 'openai/gpt-oss-20b' (or Flash + gemini-3.8-flash).",
          "3. Click '+' -> under Actions add 'Respond / Output' -> connect AI Agent -> Send WhatsApp Reply (auto-wired to your exact AI Agent ID automatically!).",
          "4. Click 'Execute Workflow' -> 'Save' -> 'Publish' -> click 'Open Live Chat' and switch to the 'WhatsApp Mode' tab to test multiple phone numbers with separate memory!",
        ],
      },
      {
        heading: "Part B — Connect to a Real Messaging Relay",
        points: [
          "To forward live mobile messages from your own phone: click 'API' in the green Live bar (or copy Tenant Webhook URL inside the Messaging Webhook Node Config) and paste that HTTPS URL into your Messaging Relay Sandbox or messaging webhook relay.",
          "To send the reply back automatically, attach an 'HTTP Request' node after AI Agent with Method = POST, URL = your provider's Messages API, and your Vault Bearer token.",
        ],
      },
    ],
    snippets: [
      {
        label: "WhatsApp AI Agent User Prompt (Copy & Paste)",
        code: "Sender: {{trigger.body.ProfileName}} ({{trigger.body.From}})\nMessage: {{trigger.body.Body}}",
      },
      {
        label: "WhatsApp Reply Output JSON (Replace agent_1 with your AI node id)",
        code: '{\n  "ok": true,\n  "channel": "whatsapp",\n  "to": "{{trigger.body.From}}",\n  "reply": "{{agent_1.output.text}}"\n}',
      },
    ],
  },
  {
    id: "form-email-triage",
    stepLabel: "Slide 7 of 10",
    title: "Build a Lead Form -> AI Router -> Auto-Email Agent",
    summary:
      "Don't even have a website yet? Use RoleLoop's built-in Hosted Web Form trigger to collect inquiries, score urgency with AI, and route urgent cases automatically.",
    icon: Mail,
    category: "Recipes",
    diagram: [
      { title: "Hosted Web Form", subtitle: "Shareable public link", tone: "trigger" },
      { title: "AI Agent (JSON)", subtitle: "Classifies urgency", tone: "agent" },
      { title: "If / Else", subtitle: "priority == high?", tone: "logic" },
      { title: "Email / Chat Alert", subtitle: "Sends auto-reply", tone: "action" },
    ],
    sections: [
      {
        heading: "How this works step-by-step",
        points: [
          "1. Open 'Templates' in AI Workflows and load 'Public Form -> AI Summary -> Email Alert' (or 'AI Lead & Support Triage Agent').",
          "2. Click the 'Hosted Web Form' trigger -> customize fields (Name, Email, Message) -> click 'Publish'. RoleLoop generates a shareable /forms/... page immediately!",
          "3. AI Agent runs with 'Structured JSON Output' ON, returning fields like priority ('high' or 'normal'), summary, and reply.",
          "4. 'If / Else Condition' checks {{agent_1.output.object.priority}} equals high -> True branch alerts your team; False branch sends a polite 'Send Email' confirmation using {{trigger.body.email}}.",
        ],
      },
    ],
    actionHref: { label: "Load Form Template in Builder", href: "/workflows" },
  },
  {
    id: "pass-the-parcel-expressions",
    stepLabel: "Slide 8 of 10",
    title: "Understanding {{ }} Variables (Zero Confusion)",
    summary:
      "Double curly braces {{ ... }} simply mean 'copy the value from an earlier step here'. Think of it like passing a labeled envelope from box to box.",
    icon: GitBranch,
    category: "Basics",
    sections: [
      {
        heading: "The 4 most useful expressions you'll ever need",
        points: [
          "{{trigger.message}} -> Reads a top-level 'message' field from your trigger payload.",
          "{{trigger.body.email}} -> Reads 'email' sent inside a Hosted Form or Webhook JSON body.",
          "{{agent_1.output.text}} -> Grabs the full written answer from your AI Agent.",
          "{{agent_1.output.object.priority}} -> Grabs one specific field ('priority') when Structured JSON Output is enabled on AI Agent.",
        ],
        tip: "Never guess field names! Double-click any node to open the 3-Pane Editor: run the previous node once, look at the left INPUT panel, and you'll see the exact key names.",
      },
    ],
    snippets: [
      {
        label: "Inspecting vs Reading Data (3-Pane Rule)",
        code: "Left Pane (INPUT) = What arrived from previous step\nMiddle Pane (PARAMETERS) = Where you type {{trigger.body.name}}\nRight Pane (OUTPUT) = What this step produced after running",
      },
    ],
  },
  {
    id: "tools-mcp-power",
    stepLabel: "Slide 9 of 10",
    title: "Giving Agents Superpowers (Tools, Code & MCP)",
    summary:
      "An AI without tools can only write text. When you attach Tools or Logic nodes, your agent can fetch live APIs, transform data with JS, and loop over lists.",
    icon: Wrench,
    category: "Pro Tips",
    sections: [
      {
        heading: "Ways to extend your AI Agent",
        points: [
          "Agent Tool Sub-Node (http_request): Lets the AI Agent decide on its own to call a public HTTPS JSON endpoint while answering a user's question.",
          "MCP Tool Server Sub-Node: Attach any public HTTPS Model Context Protocol JSON-RPC endpoint so your AI discovers external tools dynamically.",
          "Code Script (JS): Write short JavaScript transformations over $input and $trigger inside RoleLoop's safe sandbox (great for cleaning messy text or formatting dates).",
          "Loop Over Items + Merge Branches: Process lists cleanly up to 25 items per batch and re-join parallel branches.",
        ],
      },
    ],
    snippets: [
      {
        label: "Sample Code Script (JS) Node Transform",
        code: "const msg = String($input.text || $trigger.message || '');\nreturn {\n  preview: msg.slice(0, 120),\n  wordCount: msg.trim().split(/\\s+/).filter(Boolean).length\n};",
      },
    ],
  },
  {
    id: "testing-troubleshooting",
    stepLabel: "Slide 10 of 10",
    title: "Launch Checklist & Common Error Fixes",
    summary:
      "Use this quick checklist before sharing any agent live, and check the instant-fix table if any step ever turns red.",
    icon: ShieldAlert,
    category: "Pro Tips",
    checklist: [
      "Clicked 'Execute Workflow' and confirmed every box shows a green check in Logs",
      "Added my own active API key in Vault (or verified Free Sandbox output)",
      "Switched workflow status from 'Draft' to 'Publish' before calling live Webhook or Hosted Form",
      "Added at least 2 test cases in the 'Evaluations' tab and verified PASS",
      "Checked the 'Executions' tab to confirm run duration and token cost look healthy",
    ],
    sections: [
      {
        heading: "3 Golden Rules So Students Never Get Stuck",
        points: [
          "Rule 1 — Always check Node (<id>) at the top of Node Config: If your AI Agent node ID is agent_42, write {{agent_42.output.text}} instead of assuming agent_1.",
          "Rule 2 — Save & Publish before opening Live Chat or API: Draft workflows return 409 when called externally. Click 'Save', then 'Publish' to activate the green Live bar.",
          "Rule 3 — Keep 'Output Parser (JSON)' OFF for normal chatbots: Turn it ON only when an If / Else branch needs structured fields like priority ('high' vs 'normal').",
        ],
      },
      {
        heading: "Instant Fix Table for Beginners",
        points: [
          "Error: 'The bound service account is deleted or disabled' -> Your Flash API key belongs to a deleted project. Open aistudio.google.com/apikey -> Create API key in NEW project (or use a free Groq gsk_... key under Chat API).",
          "Error: 'Webhook returns 409' -> Your workflow is still in Draft mode. Click the amber 'Publish' button in the top bar.",
          "Issue: 'If/Else always goes False' -> Make sure 'Output Parser (JSON)' is checked on the AI Agent node so output.object.priority exists.",
          "Issue: 'Chatbot forgets earlier messages' -> Turn ON 'Window Memory' and attach '+' Memory with a dynamic Session Key like {{trigger.body.From}} or {{trigger.body.userId}}.",
        ],
      },
    ],
    actionHref: { label: "Open AI Workflows Builder Now", href: "/workflows" },
  },
];

function PhoneBadgeIcon({ className }: { className?: string }) {
  return <Globe className={className} />;
}

export function AgentGuideShell() {
  const [activeIdx, setActiveIdx] = useState(0);
  const [copiedLabel, setCopiedLabel] = useState<string | null>(null);
  const [checkedItems, setCheckedItems] = useState<Record<string, boolean>>({});

  const slide = SLIDES[activeIdx] ?? SLIDES[0];
  const SlideIcon = slide.icon;

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (
        document.activeElement?.tagName === "INPUT" ||
        document.activeElement?.tagName === "TEXTAREA"
      ) {
        return;
      }
      if (e.key === "ArrowRight") {
        setActiveIdx((i) => Math.min(SLIDES.length - 1, i + 1));
      } else if (e.key === "ArrowLeft") {
        setActiveIdx((i) => Math.max(0, i - 1));
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  async function handleCopy(label: string, text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedLabel(label);
      setTimeout(() => setCopiedLabel(null), 1800);
    } catch {
      // ignore clipboard errors in restricted browsers
    }
  }

  return (
    <div className="space-y-4 max-w-[1220px] mx-auto min-w-0">
      {/* Compact Slide Header */}
      <div className="rounded-xl border border-[var(--line-mid)] bg-[var(--surface)] px-3.5 py-3 shadow-[var(--sh-sm)] flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="h-9 w-9 rounded-xl bg-[#4F46E5] text-white flex items-center justify-center shrink-0">
            <BookOpen className="h-4.5 w-4.5" />
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-base sm:text-lg font-extrabold text-[var(--ink)] tracking-tight">
                AI Agent &amp; Automation Guide
              </h1>
              <span className="rounded-full bg-[#4F46E5]/10 px-2.5 py-0.5 font-mono text-[10px] font-extrabold text-[#4F46E5]">
                Zero-to-Live Slides
              </span>
            </div>
            <p className="text-xs text-[var(--ink-2)]">
              Slide-by-slide beginner guide to building AI Agents, Website Chatbots, WhatsApp Bots &amp; Auto-Emails.
            </p>
          </div>
        </div>

        <HairlineFigure
          name="router"
          size="sm"
          label="AI agent message routing flow"
          className="hidden md:block !mx-0 !w-[116px] shrink-0"
        />

        <Link
          href="/workflows"
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#4F46E5] hover:bg-[#4338CA] text-white px-3.5 py-2 text-xs font-extrabold no-underline shrink-0 transition-colors"
        >
          <Zap className="h-3.5 w-3.5" />
          Open AI Workflows
        </Link>
      </div>

      {/* Main Slide Deck Layout: Left Slide Outline + Right Active Slide */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Left Slide Outline Rail (Stacks as scrollable bar on mobile, sidebar on desktop) */}
        <aside
          aria-label="Agent Guide Slides"
          className="lg:col-span-4 rounded-xl border border-[var(--line-mid)] bg-[var(--surface)] p-2.5 space-y-1.5"
        >
          <div className="px-2 py-1 flex items-center justify-between gap-2 border-b border-[var(--line-soft)]">
            <span className="font-mono text-[10px] font-extrabold uppercase tracking-wider text-[var(--ink-3)]">
              All 10 Slides
            </span>
            <span className="font-mono text-[10px] font-bold text-[#4F46E5]">
              {activeIdx + 1} / {SLIDES.length}
            </span>
          </div>

          <div className="flex lg:flex-col gap-1.5 overflow-x-auto no-scrollbar lg:overflow-x-visible pb-1 lg:pb-0">
            {SLIDES.map((s, idx) => {
              const active = idx === activeIdx;
              const Icon = s.icon;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setActiveIdx(idx)}
                  className={`shrink-0 lg:w-full text-left rounded-lg border px-2.5 py-2 transition-colors flex items-center gap-2 cursor-pointer ${
                    active
                      ? "border-[#4F46E5] bg-[#4F46E5] text-white shadow-xs"
                      : "border-transparent hover:border-[var(--line-soft)] hover:bg-[var(--paper-2)] text-[var(--ink)]"
                  }`}
                >
                  <span
                    className={`h-6 w-6 rounded-md flex items-center justify-center shrink-0 text-[11px] font-black ${
                      active
                        ? "bg-white/20 text-white"
                        : "bg-[var(--paper-2)] text-[var(--ink-2)]"
                    }`}
                  >
                    {idx + 1}
                  </span>
                  <div className="min-w-0 flex-1 max-w-[190px] lg:max-w-none">
                    <p className="text-[11.5px] font-extrabold truncate">{s.title}</p>
                    <p
                      className={`font-mono text-[9.5px] uppercase tracking-wider ${
                        active ? "text-white/80" : "text-[var(--ink-3)]"
                      }`}
                    >
                      {s.category}
                    </p>
                  </div>
                  <Icon
                    className={`hidden sm:block h-3.5 w-3.5 shrink-0 ${
                      active ? "text-white" : "text-[var(--ink-3)]"
                    }`}
                  />
                </button>
              );
            })}
          </div>
        </aside>

        {/* Right Slide Presentation Card */}
        <article
          aria-label={slide.title}
          className="lg:col-span-8 rounded-2xl border border-[var(--line-mid)] bg-[var(--surface)] shadow-[var(--sh-sm)] overflow-hidden flex flex-col"
        >
          {/* Progress Bar */}
          <div className="h-1.5 w-full bg-[var(--paper-2)]">
            <div
              className="h-full bg-[#4F46E5] transition-[width] duration-300"
              style={{ width: `${((activeIdx + 1) / SLIDES.length) * 100}%` }}
            />
          </div>

          <div className="p-4 sm:p-6 space-y-5">
            {/* Slide Title Banner */}
            <div className="space-y-2 border-b border-[var(--line-soft)] pb-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[#4F46E5]/30 bg-[#4F46E5]/10 px-2.5 py-0.5 font-mono text-[10.5px] font-extrabold text-[#4F46E5]">
                  <SlideIcon className="h-3.5 w-3.5" />
                  {slide.stepLabel} · {slide.category}
                </span>
                <span className="font-mono text-[10px] text-[var(--ink-3)]">
                  Use Next / Prev or Keyboard ← →
                </span>
              </div>
              <h2 className="text-lg sm:text-2xl font-black text-[var(--ink)] leading-snug">
                {slide.title}
              </h2>
              <p className="text-sm text-[var(--ink-2)] leading-relaxed">
                {slide.summary}
              </p>
            </div>

            {/* Optional Visual Flow Diagram */}
            {slide.diagram && slide.diagram.length > 0 && (
              <div className="rounded-xl border border-[var(--line-soft)] bg-[var(--paper-2)] p-3 sm:p-4">
                <p className="font-mono text-[9.5px] font-extrabold uppercase tracking-wider text-[var(--ink-3)] mb-2.5">
                  Visual Flow Map
                </p>
                <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                  {slide.diagram.map((step, i) => (
                    <React.Fragment key={step.title}>
                      <div
                        className={`flex-1 rounded-xl border px-3 py-2.5 ${TONE_STYLES[step.tone]}`}
                      >
                        <p className="text-xs font-extrabold">{step.title}</p>
                        <p className="text-[11px] opacity-85 mt-0.5">{step.subtitle}</p>
                      </div>
                      {i < slide.diagram!.length - 1 && (
                        <ArrowRight className="h-4 w-4 text-[var(--ink-3)] shrink-0 self-center rotate-90 sm:rotate-0" />
                      )}
                    </React.Fragment>
                  ))}
                </div>
              </div>
            )}

            {/* Main Point-to-Point Sections */}
            <div className="space-y-4">
              {slide.sections.map((sec) => (
                <section
                  key={sec.heading}
                  className="rounded-xl border border-[var(--line-soft)] bg-[var(--paper)]/50 p-3.5 sm:p-4 space-y-2.5"
                >
                  <h3 className="text-sm font-extrabold text-[var(--ink)] flex items-center gap-2">
                    <span className="h-2 w-2 rounded-full bg-[#4F46E5] shrink-0" />
                    {sec.heading}
                  </h3>
                  <ul className="space-y-2">
                    {sec.points.map((pt) => (
                      <li
                        key={pt}
                        className="flex items-start gap-2.5 text-xs sm:text-[13px] text-[var(--ink-2)] leading-relaxed"
                      >
                        <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                        <span>{pt}</span>
                      </li>
                    ))}
                  </ul>
                  {sec.tip && (
                    <div className="rounded-lg border border-amber-500/35 bg-amber-500/10 px-3 py-2 text-xs font-semibold text-amber-950 dark:text-amber-200">
                      <span className="font-extrabold">Pro Tip: </span>
                      {sec.tip}
                    </div>
                  )}
                </section>
              ))}
            </div>

            {/* Interactive Checklist (Slide 10) */}
            {slide.checklist && slide.checklist.length > 0 && (
              <div className="rounded-xl border border-[var(--line-mid)] bg-[var(--paper-2)] p-3.5 space-y-2">
                <p className="font-mono text-[10px] font-extrabold uppercase tracking-wider text-[var(--ink-3)]">
                  Pre-Publish Beginner Checklist
                </p>
                {slide.checklist.map((item) => {
                  const isChecked = Boolean(checkedItems[item]);
                  return (
                    <label
                      key={item}
                      className="flex items-start gap-2.5 text-xs font-semibold text-[var(--ink)] cursor-pointer rounded-lg p-1.5 hover:bg-[var(--surface)]"
                    >
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={(e) =>
                          setCheckedItems((prev) => ({
                            ...prev,
                            [item]: e.target.checked,
                          }))
                        }
                        className="mt-0.5 accent-[#4F46E5]"
                      />
                      <span className={isChecked ? "line-through opacity-60" : ""}>{item}</span>
                    </label>
                  );
                })}
              </div>
            )}

            {/* Copyable Snippets / Prompts / Payloads */}
            {slide.snippets && slide.snippets.length > 0 && (
              <div className="space-y-2.5">
                {slide.snippets.map((snip) => (
                  <div
                    key={snip.label}
                    className="rounded-xl border border-slate-800 bg-[#0F172A] text-slate-100 overflow-hidden"
                  >
                    <div className="px-3 py-1.5 border-b border-slate-800 flex items-center justify-between gap-2 bg-slate-900/80">
                      <span className="font-mono text-[10px] font-bold text-slate-300">
                        {snip.label}
                      </span>
                      <button
                        type="button"
                        onClick={() => void handleCopy(snip.label, snip.code)}
                        className="inline-flex items-center gap-1 rounded bg-white/10 hover:bg-white/20 px-2 py-0.5 text-[10px] font-bold text-white cursor-pointer"
                      >
                        {copiedLabel === snip.label ? (
                          <>
                            <Check className="h-3 w-3 text-emerald-400" />
                            Copied
                          </>
                        ) : (
                          <>
                            <ClipboardCopy className="h-3 w-3" />
                            Copy
                          </>
                        )}
                      </button>
                    </div>
                    <pre className="p-3 font-mono text-[11px] text-emerald-300 overflow-x-auto whitespace-pre-wrap break-words">
                      {snip.code}
                    </pre>
                  </div>
                ))}
              </div>
            )}

            {/* Optional Direct CTA Inside Slide */}
            {slide.actionHref && (
              <div className="pt-1">
                <Link
                  href={slide.actionHref.href}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#4F46E5] hover:bg-[#4338CA] text-white px-4 py-2.5 text-xs font-extrabold no-underline transition-colors"
                >
                  <Play className="h-3.5 w-3.5 fill-current" />
                  {slide.actionHref.label}
                </Link>
              </div>
            )}
          </div>

          {/* Slide Navigation Footer */}
          <div className="px-4 sm:px-6 py-3 border-t border-[var(--line-soft)] bg-[var(--paper-2)] flex items-center justify-between gap-2">
            <Button
              type="button"
              size="sm"
              disabled={activeIdx === 0}
              onClick={() => setActiveIdx((i) => Math.max(0, i - 1))}
              className="!h-9 !px-3.5 text-xs"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Previous Slide
            </Button>

            <span className="font-mono text-[11px] font-extrabold text-[var(--ink-2)]">
              Slide {activeIdx + 1} of {SLIDES.length}
            </span>

            {activeIdx < SLIDES.length - 1 ? (
              <Button
                type="button"
                variant="primary"
                size="sm"
                onClick={() => setActiveIdx((i) => Math.min(SLIDES.length - 1, i + 1))}
                className="!h-9 !px-3.5 text-xs"
              >
                Next Slide
                <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            ) : (
              <Link
                href="/workflows"
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#4F46E5] hover:bg-[#4338CA] text-white px-3.5 py-2 text-xs font-extrabold no-underline"
              >
                Build First Agent
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            )}
          </div>
        </article>
      </div>
    </div>
  );
}
