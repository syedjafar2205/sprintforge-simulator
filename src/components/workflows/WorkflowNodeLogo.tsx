"use client";

import React from "react";
import {
  BookOpen,
  Bot,
  Braces,
  ClipboardList,
  Clock,
  Cpu,
  GitBranch,
  GitMerge,
  Globe,
  Play,
  Plug,
  Repeat,
  Send,
  ShieldCheck,
  Sparkles,
  Workflow,
  Wrench,
  Zap,
} from "lucide-react";
import type { WorkflowNodeConfig, WorkflowNodeKind } from "../../domain/workflows/types";

export type WorkflowBrandIconId =
  | "auto"
  | "whatsapp"
  | "telegram"
  | "slack"
  | "discord"
  | "github"
  | "email"
  | "sheets"
  | "notion"
  | "crm"
  | "jira"
  | "twilio"
  | "postgres"
  | "javascript"
  | "webhook"
  | "ai_agent"
  | "ai_lightning"
  | "mcp"
  | "roleloop"
  | "http"
  | "form"
  | "cron"
  | "manual"
  | "logic_if"
  | "logic_switch"
  | "logic_loop"
  | "logic_merge"
  | "logic_delay"
  | "logic_transform"
  | "subworkflow"
  | "output"
  | "tool"
  | "knowledge"
  | "approval"
  | "sticky";

export const WORKFLOW_ICON_CHOICES: Array<{ id: WorkflowBrandIconId; label: string }> = [
  { id: "auto", label: "Auto" },
  { id: "whatsapp", label: "WhatsApp" },
  { id: "telegram", label: "Telegram" },
  { id: "slack", label: "Team Chat" },
  { id: "discord", label: "Discord" },
  { id: "github", label: "GitHub" },
  { id: "email", label: "Email" },
  { id: "sheets", label: "Sheets" },
  { id: "notion", label: "Notion" },
  { id: "crm", label: "CRM" },
  { id: "jira", label: "Tracker" },
  { id: "twilio", label: "Messaging" },
  { id: "postgres", label: "Database" },
  { id: "javascript", label: "JS Code" },
  { id: "webhook", label: "Webhook" },
  { id: "ai_agent", label: "AI Agent" },
  { id: "http", label: "HTTP API" },
];

export interface ResolvedNodeIdentity {
  iconId: WorkflowBrandIconId;
  stripClass: string;
  badgeBgClass: string;
  badgeLabel?: string;
}

const DEFAULT_BY_KIND: Record<WorkflowNodeKind, ResolvedNodeIdentity> = {
  trigger_manual: { iconId: "manual", stripClass: "bg-sky-500", badgeBgClass: "bg-sky-500 text-white" },
  trigger_webhook: { iconId: "webhook", stripClass: "bg-sky-600", badgeBgClass: "bg-sky-600 text-white" },
  trigger_form: { iconId: "form", stripClass: "bg-cyan-600", badgeBgClass: "bg-cyan-600 text-white" },
  trigger_cron: { iconId: "cron", stripClass: "bg-indigo-500", badgeBgClass: "bg-indigo-500 text-white" },
  trigger_event: { iconId: "roleloop", stripClass: "bg-emerald-500", badgeBgClass: "bg-emerald-600 text-white" },
  ai_agent: { iconId: "ai_agent", stripClass: "bg-[#4F46E5]", badgeBgClass: "bg-[#4F46E5] text-white" },
  sub_model: { iconId: "ai_lightning", stripClass: "bg-indigo-600", badgeBgClass: "bg-indigo-600 text-white" },
  sub_memory: { iconId: "postgres", stripClass: "bg-[#336791]", badgeBgClass: "bg-[#336791] text-white" },
  sub_tool: { iconId: "tool", stripClass: "bg-teal-600", badgeBgClass: "bg-teal-600 text-white" },
  sub_mcp: { iconId: "mcp", stripClass: "bg-fuchsia-600", badgeBgClass: "bg-fuchsia-600 text-white" },
  sub_knowledge: { iconId: "knowledge", stripClass: "bg-emerald-600", badgeBgClass: "bg-emerald-600 text-white" },
  logic_if: { iconId: "logic_if", stripClass: "bg-amber-500", badgeBgClass: "bg-amber-500 text-white" },
  logic_switch: { iconId: "logic_switch", stripClass: "bg-amber-600", badgeBgClass: "bg-amber-600 text-white" },
  logic_code: { iconId: "javascript", stripClass: "bg-amber-400", badgeBgClass: "bg-[#F7DF1E] text-[#111827]" },
  logic_loop: { iconId: "logic_loop", stripClass: "bg-orange-500", badgeBgClass: "bg-orange-500 text-white" },
  logic_merge: { iconId: "logic_merge", stripClass: "bg-amber-700", badgeBgClass: "bg-amber-700 text-white" },
  logic_delay: { iconId: "logic_delay", stripClass: "bg-slate-600", badgeBgClass: "bg-slate-600 text-white" },
  logic_transform: { iconId: "logic_transform", stripClass: "bg-violet-500", badgeBgClass: "bg-violet-500 text-white" },
  logic_approval: { iconId: "approval", stripClass: "bg-amber-600", badgeBgClass: "bg-amber-600 text-white" },
  action_http: { iconId: "http", stripClass: "bg-emerald-600", badgeBgClass: "bg-emerald-600 text-white" },
  action_connector: { iconId: "http", stripClass: "bg-emerald-700", badgeBgClass: "bg-emerald-700 text-white" },
  action_email: { iconId: "email", stripClass: "bg-[#EA4335]", badgeBgClass: "bg-[#EA4335] text-white" },
  action_subworkflow: { iconId: "subworkflow", stripClass: "bg-indigo-700", badgeBgClass: "bg-indigo-700 text-white" },
  action_roleloop: { iconId: "roleloop", stripClass: "bg-[#4F46E5]", badgeBgClass: "bg-[#4F46E5] text-white" },
  action_output: { iconId: "output", stripClass: "bg-teal-600", badgeBgClass: "bg-teal-600 text-white" },
  sticky_note: { iconId: "sticky", stripClass: "bg-amber-400", badgeBgClass: "bg-amber-400 text-[#111827]" },
};

const ICON_BRAND_STYLES: Partial<Record<WorkflowBrandIconId, Omit<ResolvedNodeIdentity, "iconId">>> = {
  whatsapp: { stripClass: "bg-[#25D366]", badgeBgClass: "bg-[#25D366] text-white", badgeLabel: "WhatsApp" },
  telegram: { stripClass: "bg-[#26A5E4]", badgeBgClass: "bg-[#26A5E4] text-white", badgeLabel: "Telegram" },
  slack: { stripClass: "bg-[#4A154B]", badgeBgClass: "bg-[#4A154B] text-white", badgeLabel: "Team Chat" },
  discord: { stripClass: "bg-[#5865F2]", badgeBgClass: "bg-[#5865F2] text-white", badgeLabel: "Discord" },
  github: { stripClass: "bg-[#181717]", badgeBgClass: "bg-[#181717] text-white", badgeLabel: "GitHub" },
  email: { stripClass: "bg-[#EA4335]", badgeBgClass: "bg-[#EA4335] text-white", badgeLabel: "Email" },
  sheets: { stripClass: "bg-[#0F9D58]", badgeBgClass: "bg-[#0F9D58] text-white", badgeLabel: "Sheets" },
  notion: { stripClass: "bg-[#1F2937]", badgeBgClass: "bg-[#1F2937] text-white", badgeLabel: "Notion" },
  crm: { stripClass: "bg-[#FF7A59]", badgeBgClass: "bg-[#FF7A59] text-white", badgeLabel: "CRM" },
  jira: { stripClass: "bg-[#0052CC]", badgeBgClass: "bg-[#0052CC] text-white", badgeLabel: "Issue Tracker" },
  twilio: { stripClass: "bg-[#F22F46]", badgeBgClass: "bg-[#F22F46] text-white", badgeLabel: "Messaging" },
  postgres: { stripClass: "bg-[#336791]", badgeBgClass: "bg-[#336791] text-white", badgeLabel: "Memory DB" },
  javascript: { stripClass: "bg-amber-400", badgeBgClass: "bg-[#F7DF1E] text-[#111827]", badgeLabel: "JS Script" },
  ai_lightning: { stripClass: "bg-[#F55036]", badgeBgClass: "bg-[#F55036] text-white" },
};

/** Infers the cleanest visual brand/service emblem for any workflow node from config, label, preset, and kind. */
export function resolveNodeVisualIdentity(params: {
  kind: WorkflowNodeKind;
  label?: string;
  config?: WorkflowNodeConfig;
}): ResolvedNodeIdentity {
  const { kind, label = "", config } = params;
  const base = DEFAULT_BY_KIND[kind] ?? DEFAULT_BY_KIND.action_http;

  const explicit = config?.brandIcon as WorkflowBrandIconId | undefined;
  if (explicit && explicit !== "auto") {
    const custom = ICON_BRAND_STYLES[explicit];
    if (custom) return { iconId: explicit, ...custom };
    return { ...base, iconId: explicit };
  }

  // Keep AI brain and pure logic nodes visually distinct unless manually overridden
  if (kind === "ai_agent" || kind === "sub_model") {
    const useLightning = config?.provider === "chat_v1" || /oss|instant|versatile|fast/i.test(config?.model || "");
    return useLightning
      ? { iconId: "ai_lightning", stripClass: base.stripClass, badgeBgClass: "bg-[#F55036] text-white" }
      : base;
  }

  if (kind.startsWith("logic_") || kind === "sub_memory" || kind === "sub_mcp") {
    return base;
  }

  const hay = `${label} ${config?.connectorPreset ?? ""} ${config?.httpUrl ?? ""} ${config?.mcpServerUrl ?? ""}`;

  let detected: WorkflowBrandIconId | null = null;
  if (/whatsapp|\bwa\b/i.test(hay)) detected = "whatsapp";
  else if (/telegram/i.test(hay)) detected = "telegram";
  else if (/slack|team_chat_webhook/i.test(hay)) detected = "slack";
  else if (/discord/i.test(hay)) detected = "discord";
  else if (/github|\bpr\b|pull request/i.test(hay)) detected = "github";
  else if (/gmail|email|smtp/i.test(hay) || kind === "action_email") detected = "email";
  else if (/sheet|rest_table_row|spreadsheet|csv/i.test(hay)) detected = "sheets";
  else if (/notion|wiki/i.test(hay)) detected = "notion";
  else if (/crm|crm_lead_api|hubspot|salesforce/i.test(hay)) detected = "crm";
  else if (/jira|issue_tracker|issue tracker|ticket|bug/i.test(hay)) detected = "jira";
  else if (/twilio|sms/i.test(hay)) detected = "twilio";
  else if (/postgres|database|sql/i.test(hay)) detected = "postgres";

  if (detected) {
    const style = ICON_BRAND_STYLES[detected];
    if (style) return { iconId: detected, ...style };
  }

  return base;
}

function renderBrandSvg(iconId: WorkflowBrandIconId, className = "h-4 w-4") {
  switch (iconId) {
    case "whatsapp":
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
          <path
            d="M12 2.25a9.75 9.75 0 0 0-8.42 14.66L2.25 21.75l4.98-1.31A9.75 9.75 0 1 0 12 2.25Z"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <path
            d="M9.4 8.2c-.22-.48-.44-.49-.65-.5h-.55c-.2 0-.52.08-.8.38s-1.04 1.02-1.04 2.48 1.07 2.88 1.22 3.08c.15.2 2.06 3.3 5.08 4.49 2.51.99 3.02.79 3.57.74.55-.05 1.76-.72 2.01-1.41.25-.7.25-1.29.17-1.41-.07-.12-.27-.2-.57-.35s-1.76-.87-2.03-.97c-.27-.1-.47-.15-.67.15-.2.3-.77.97-.95 1.17-.17.2-.35.22-.65.07-.3-.15-1.26-.47-2.4-1.49-.89-.79-1.49-1.77-1.66-2.07-.17-.3-.02-.46.13-.61.13-.13.3-.35.45-.52.15-.18.2-.3.3-.5.1-.2.05-.37-.02-.52-.08-.15-.66-1.63-.92-2.19Z"
            fill="currentColor"
          />
        </svg>
      );
    case "telegram":
      return (
        <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true">
          <path d="M21.2 4.3 2.9 11.4c-.9.35-.89 1.64.02 1.98l4.46 1.64 1.73 5.26c.28.86 1.38 1.08 1.97.4l2.48-2.85 4.78 3.52c.78.57 1.88.14 2.08-.81L22.9 5.95c.23-1.08-.77-2.01-1.7-1.65Zm-3.18 4.2-8.4 7.53-.34 3.24-1.38-4.18 10.12-6.59Z" />
        </svg>
      );
    case "slack":
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
          <rect x="3" y="9" width="7" height="2.4" rx="1.2" fill="#36C5F0" />
          <rect x="8.8" y="3" width="2.4" height="7" rx="1.2" fill="#36C5F0" />
          <rect x="13" y="3" width="2.4" height="7" rx="1.2" fill="#2EB67D" />
          <rect x="14" y="8.8" width="7" height="2.4" rx="1.2" fill="#2EB67D" />
          <rect x="14" y="13" width="7" height="2.4" rx="1.2" fill="#ECB22E" />
          <rect x="12.8" y="14" width="2.4" height="7" rx="1.2" fill="#ECB22E" />
          <rect x="8.8" y="14" width="2.4" height="7" rx="1.2" fill="#E01E5A" />
          <rect x="3" y="12.8" width="7" height="2.4" rx="1.2" fill="#E01E5A" />
        </svg>
      );
    case "discord":
      return (
        <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true">
          <path d="M19.3 5.3A15.4 15.4 0 0 0 15.4 4l-.2.4a11.7 11.7 0 0 1 3.3 1.7 12.6 12.6 0 0 0-13 0A11.8 11.8 0 0 1 8.8 4.4L8.6 4a15.4 15.4 0 0 0-3.9 1.3C2.4 8.7 1.8 12 2.1 15.3A15.5 15.5 0 0 0 6.8 18l1-1.6a10.4 10.4 0 0 1-1.5-.7l.4-.3a11.1 11.1 0 0 0 10.6 0l.4.3c-.5.3-1 .5-1.5.7l1 1.6a15.4 15.4 0 0 0 4.7-2.7c.4-3.8-.6-7.1-2.6-10ZM9 13.7c-.8 0-1.4-.7-1.4-1.6s.6-1.6 1.4-1.6 1.4.7 1.4 1.6-.6 1.6-1.4 1.6Zm6 0c-.8 0-1.4-.7-1.4-1.6s.6-1.6 1.4-1.6 1.4.7 1.4 1.6-.6 1.6-1.4 1.6Z" />
        </svg>
      );
    case "github":
      return (
        <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true">
          <path d="M12 2a10 10 0 0 0-3.16 19.49c.5.09.68-.22.68-.48v-1.7c-2.78.6-3.37-1.18-3.37-1.18-.45-1.15-1.11-1.46-1.11-1.46-.91-.62.07-.61.07-.61 1 .07 1.54 1.04 1.54 1.04.89 1.53 2.34 1.09 2.91.83.09-.65.35-1.09.64-1.34-2.22-.25-4.56-1.11-4.56-4.95 0-1.09.39-1.99 1.03-2.69-.1-.25-.45-1.28.1-2.66 0 0 .84-.27 2.75 1.03A9.5 9.5 0 0 1 12 6.84c.85 0 1.71.11 2.51.34 1.91-1.3 2.75-1.03 2.75-1.03.55 1.38.2 2.41.1 2.66.64.7 1.03 1.6 1.03 2.69 0 3.85-2.34 4.7-4.57 4.94.36.31.68.92.68 1.85v2.75c0 .27.18.58.69.48A10 10 0 0 0 12 2Z" />
        </svg>
      );
    case "email":
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
          <rect x="3" y="5" width="18" height="14" rx="2.5" stroke="currentColor" strokeWidth="2" />
          <path d="m4 7 8 6 8-6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case "sheets":
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
          <rect x="3.5" y="3.5" width="17" height="17" rx="2.5" stroke="currentColor" strokeWidth="2" />
          <path d="M3.5 9.5h17M3.5 14.5h17M9.5 9.5v11" stroke="currentColor" strokeWidth="1.8" />
        </svg>
      );
    case "notion":
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
          <path
            d="M5 5.5 14.5 4 19 6.5V19l-10 1.2L5 17.8V5.5Z"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinejoin="round"
          />
          <path d="M9.5 16V9.2l4.8 6.8V9.2" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case "crm":
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
          <circle cx="12" cy="12" r="3.2" stroke="currentColor" strokeWidth="2" />
          <circle cx="18" cy="6" r="2" fill="currentColor" />
          <circle cx="6" cy="18" r="2" fill="currentColor" />
          <circle cx="18" cy="18" r="2" fill="currentColor" />
          <path d="m14.2 9.8 2.6-2.6M9.8 14.2l-2.6 2.6M14.2 14.2l2.6 2.6" stroke="currentColor" strokeWidth="1.8" />
        </svg>
      );
    case "jira":
      return (
        <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true">
          <path d="M12 3 4.5 10.5l4.2 4.2L16.2 7.2 12 3Zm0 7.3-3.7 3.7L12 17.7l7.5-7.5-3.7-3.7L12 10.3Z" />
        </svg>
      );
    case "twilio":
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
          <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="2" />
          <circle cx="9.2" cy="9.2" r="1.5" fill="currentColor" />
          <circle cx="14.8" cy="9.2" r="1.5" fill="currentColor" />
          <circle cx="9.2" cy="14.8" r="1.5" fill="currentColor" />
          <circle cx="14.8" cy="14.8" r="1.5" fill="currentColor" />
        </svg>
      );
    case "postgres":
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
          <ellipse cx="12" cy="6.5" rx="7" ry="3" stroke="currentColor" strokeWidth="2" />
          <path d="M5 6.5v11c0 1.66 3.13 3 7 3s7-1.34 7-3v-11" stroke="currentColor" strokeWidth="2" />
          <path d="M5 12c0 1.66 3.13 3 7 3s7-1.34 7-3" stroke="currentColor" strokeWidth="1.8" />
        </svg>
      );
    case "javascript":
      return (
        <span className="font-mono text-[10px] font-black tracking-tighter leading-none" aria-hidden="true">
          JS
        </span>
      );
    case "webhook":
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
          <path
            d="M18 16.5a3.5 3.5 0 1 1-4.8-3.25L10.5 8.6a3.5 3.5 0 1 1 3 0l2.7 4.65A3.5 3.5 0 0 1 18 16.5ZM6 16.5a3.5 3.5 0 1 1 5.2 3.06M12 5.5v.01M6 16.5h.01M18 16.5h.01"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
    case "ai_lightning":
      return <Zap className={className} />;
    case "ai_agent":
      return <Bot className={className} />;
    case "mcp":
      return <Plug className={className} />;
    case "roleloop":
      return <Sparkles className={className} />;
    case "form":
      return <ClipboardList className={className} />;
    case "cron":
    case "logic_delay":
      return <Clock className={className} />;
    case "manual":
      return <Play className={className} />;
    case "logic_if":
    case "logic_switch":
      return <GitBranch className={className} />;
    case "logic_loop":
      return <Repeat className={className} />;
    case "logic_merge":
      return <GitMerge className={className} />;
    case "logic_transform":
      return <Braces className={className} />;
    case "subworkflow":
      return <Workflow className={className} />;
    case "output":
      return <Send className={className} />;
    case "tool":
      return <Wrench className={className} />;
    case "knowledge":
      return <BookOpen className={className} />;
    case "approval":
      return <ShieldCheck className={className} />;
    case "http":
      return <Globe className={className} />;
    case "sticky":
      return <Sparkles className={className} />;
    default:
      return <Cpu className={className} />;
  }
}

export function WorkflowNodeLogo({
  kind,
  label,
  config,
  size = "md",
  rounded = "lg",
}: {
  kind: WorkflowNodeKind;
  label?: string;
  config?: WorkflowNodeConfig;
  size?: "sm" | "md" | "lg";
  rounded?: "lg" | "full";
}) {
  const identity = resolveNodeVisualIdentity({ kind, label, config });
  const boxCls =
    size === "sm"
      ? "h-6 w-6"
      : size === "lg"
        ? "h-8 w-8"
        : "h-7 w-7";
  const iconCls = size === "sm" ? "h-3.5 w-3.5" : size === "lg" ? "h-4.5 w-4.5" : "h-4 w-4";
  const roundCls = rounded === "full" ? "rounded-full" : "rounded-lg";

  return (
    <span
      className={`${boxCls} ${roundCls} ${identity.badgeBgClass} flex items-center justify-center shrink-0 shadow-xs`}
    >
      {renderBrandSvg(identity.iconId, iconCls)}
    </span>
  );
}
