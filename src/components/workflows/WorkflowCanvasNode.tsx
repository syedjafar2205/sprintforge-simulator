"use client";

import React from "react";
import { Handle, Position, type NodeProps } from "@xyflow/react";
import {
  Bot,
  Braces,
  CheckCircle2,
  Clock,
  GitBranch,
  Globe,
  Loader2,
  Play,
  Send,
  Sparkles,
  Webhook,
  XCircle,
} from "lucide-react";
import type {
  WorkflowNodeConfig,
  WorkflowNodeKind,
  WorkflowStepStatus,
} from "../../domain/workflows/types";

export interface CanvasNodeData extends Record<string, unknown> {
  label: string;
  kind: WorkflowNodeKind;
  config: WorkflowNodeConfig;
  stepStatus?: WorkflowStepStatus;
  durationMs?: number;
  tokensUsed?: number;
  errorMessage?: string;
}

const KIND_STYLES: Record<
  WorkflowNodeKind,
  {
    badge: string;
    strip: string;
    icon: React.ComponentType<{ className?: string }>;
  }
> = {
  trigger_manual: { badge: "Trigger", strip: "bg-sky-500", icon: Play },
  trigger_webhook: { badge: "Webhook", strip: "bg-sky-600", icon: Webhook },
  trigger_cron: { badge: "Schedule", strip: "bg-indigo-500", icon: Clock },
  trigger_event: { badge: "RoleLoop Event", strip: "bg-emerald-500", icon: Sparkles },
  ai_agent: { badge: "AI Agent · Mastra", strip: "bg-[#4F46E5]", icon: Bot },
  logic_if: { badge: "If / Else", strip: "bg-amber-500", icon: GitBranch },
  logic_switch: { badge: "Router", strip: "bg-amber-600", icon: GitBranch },
  logic_delay: { badge: "Delay", strip: "bg-slate-500", icon: Clock },
  logic_transform: { badge: "Data Mapper", strip: "bg-violet-500", icon: Braces },
  action_http: { badge: "HTTP Request", strip: "bg-emerald-600", icon: Globe },
  action_roleloop: { badge: "RoleLoop Action", strip: "bg-indigo-600", icon: Sparkles },
  action_output: { badge: "Output", strip: "bg-teal-600", icon: Send },
};

export function WorkflowCanvasNode({ data, selected }: NodeProps) {
  const nodeData = data as CanvasNodeData;
  const meta = KIND_STYLES[nodeData.kind] ?? KIND_STYLES.action_http;
  const Icon = meta.icon;
  const isTrigger = nodeData.kind.startsWith("trigger_");
  const status = nodeData.stepStatus ?? "idle";

  const borderClass = selected
    ? "border-[#4F46E5] ring-2 ring-[#4F46E5]/30"
    : status === "error"
      ? "border-rose-500"
      : status === "success"
        ? "border-emerald-500"
        : status === "running"
          ? "border-[#4F46E5] animate-pulse"
          : "border-[var(--line-mid)]";

  let subtitle = "";
  if (nodeData.kind === "ai_agent") {
    subtitle = `${nodeData.config.provider ?? "google"} · ${nodeData.config.model || "gemini-2.5-flash"}`;
  } else if (nodeData.kind === "logic_if") {
    subtitle = `${nodeData.config.conditionLeft || "value"} ${nodeData.config.conditionOp || "=="} ${nodeData.config.conditionRight || ""}`;
  } else if (nodeData.kind === "action_http") {
    subtitle = `${nodeData.config.httpMethod || "POST"} ${nodeData.config.httpUrl || "https://..."}`;
  } else if (nodeData.kind === "trigger_cron") {
    subtitle = `cron: ${nodeData.config.cronExpression || "0 9 * * 1-5"}`;
  } else {
    subtitle = meta.badge;
  }

  const switchCases =
    nodeData.kind === "logic_switch"
      ? (nodeData.config.switchCases?.length ? nodeData.config.switchCases : ["default"])
      : [];

  return (
    <div
      className={`min-w-[215px] max-w-[250px] rounded-xl border-2 bg-[var(--surface)] shadow-[var(--sh-sm)] transition-all overflow-visible ${borderClass}`}
    >
      {!isTrigger && (
        <Handle
          type="target"
          position={Position.Left}
          className="!h-3 !w-3 !border-2 !border-white !bg-[#4F46E5]"
        />
      )}

      <div className={`h-1.5 w-full rounded-t-[10px] ${meta.strip}`} />

      <div className="p-2.5 space-y-1.5">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span
              className={`h-7 w-7 rounded-lg ${meta.strip} text-white flex items-center justify-center shrink-0`}
            >
              <Icon className="h-3.5 w-3.5" />
            </span>
            <div className="min-w-0">
              <p className="text-xs font-extrabold text-[var(--ink)] truncate">
                {nodeData.label}
              </p>
              <p className="font-mono text-[9.5px] font-bold uppercase tracking-wider text-[var(--ink-3)] truncate">
                {meta.badge}
              </p>
            </div>
          </div>

          {status === "running" && (
            <Loader2 className="h-4 w-4 text-[#4F46E5] animate-spin shrink-0" />
          )}
          {status === "success" && (
            <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0" />
          )}
          {status === "error" && (
            <XCircle className="h-4 w-4 text-rose-500 shrink-0" />
          )}
        </div>

        <p className="font-mono text-[10px] text-[var(--ink-2)] truncate rounded bg-[var(--paper-2)] px-2 py-1 border border-[var(--line-soft)]">
          {subtitle}
        </p>

        {(typeof nodeData.durationMs === "number" ||
          (typeof nodeData.tokensUsed === "number" && nodeData.tokensUsed > 0)) && (
          <div className="flex items-center justify-between gap-1 font-mono text-[9.5px] font-bold text-[var(--ink-3)]">
            {typeof nodeData.durationMs === "number" && (
              <span className="text-emerald-600 dark:text-emerald-400">
                {nodeData.durationMs}ms
              </span>
            )}
            {typeof nodeData.tokensUsed === "number" && nodeData.tokensUsed > 0 && (
              <span>{nodeData.tokensUsed} tok</span>
            )}
          </div>
        )}
      </div>

      {nodeData.kind === "logic_if" ? (
        <>
          <Handle
            type="source"
            id="true"
            position={Position.Right}
            style={{ top: "36%" }}
            className="!h-3 !w-3 !border-2 !border-white !bg-emerald-500"
          />
          <span className="absolute right-[-32px] top-[28%] font-mono text-[9px] font-black text-emerald-600 pointer-events-none">
            TRUE
          </span>
          <Handle
            type="source"
            id="false"
            position={Position.Right}
            style={{ top: "74%" }}
            className="!h-3 !w-3 !border-2 !border-white !bg-rose-500"
          />
          <span className="absolute right-[-36px] top-[66%] font-mono text-[9px] font-black text-rose-600 pointer-events-none">
            FALSE
          </span>
        </>
      ) : nodeData.kind === "logic_switch" ? (
        switchCases.map((c, idx) => (
          <Handle
            key={c}
            type="source"
            id={c}
            position={Position.Right}
            style={{
              top: `${Math.round(((idx + 1) / (switchCases.length + 1)) * 100)}%`,
            }}
            className="!h-2.5 !w-2.5 !border-2 !border-white !bg-amber-500"
          />
        ))
      ) : nodeData.kind !== "action_output" ? (
        <Handle
          type="source"
          position={Position.Right}
          className="!h-3 !w-3 !border-2 !border-white !bg-[#4F46E5]"
        />
      ) : null}
    </div>
  );
}
