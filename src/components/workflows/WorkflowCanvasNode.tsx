"use client";

import React from "react";
import { Handle, Position, type NodeProps } from "@xyflow/react";
import {
  CheckCircle2,
  Loader2,
  PauseCircle,
  Pin,
  Play,
  Plus,
  Power,
  Sliders,
  Trash2,
  XCircle,
  Zap,
} from "lucide-react";
import type {
  WorkflowNodeConfig,
  WorkflowNodeKind,
  WorkflowNodeRuntimeSettings,
  WorkflowStepStatus,
} from "../../domain/workflows/types";
import { resolveNodeVisualIdentity, WorkflowNodeLogo } from "./WorkflowNodeLogo";

export interface CanvasNodeData extends Record<string, unknown> {
  label: string;
  kind: WorkflowNodeKind;
  config: WorkflowNodeConfig;
  disabled?: boolean;
  pinnedDataJson?: string;
  settings?: WorkflowNodeRuntimeSettings;
  stepStatus?: WorkflowStepStatus;
  durationMs?: number;
  tokensUsed?: number;
  errorMessage?: string;
  onQuickAddAfter?: (sourceNodeId: string) => void;
  onAddSubNode?: (
    agentNodeId: string,
    subKind: "sub_model" | "sub_memory" | "sub_tool" | "sub_mcp" | "sub_knowledge"
  ) => void;
  onExecuteStep?: (nodeId: string) => void;
  onToggleDisable?: (nodeId: string) => void;
  onOpenEditor?: (nodeId: string) => void;
  onDeleteNode?: (nodeId: string) => void;
}

const KIND_STYLES: Record<WorkflowNodeKind, { badge: string }> = {
  trigger_manual: { badge: "Manual Trigger" },
  trigger_webhook: { badge: "Webhook Trigger" },
  trigger_form: { badge: "Hosted Form" },
  trigger_cron: { badge: "Cron Schedule" },
  trigger_event: { badge: "RoleLoop Event" },
  ai_agent: { badge: "AI Agent" },
  sub_model: { badge: "Chat Model" },
  sub_memory: { badge: "Memory" },
  sub_tool: { badge: "Agent Tool" },
  sub_mcp: { badge: "MCP Server" },
  sub_knowledge: { badge: "Knowledge Base" },
  logic_if: { badge: "If / Else" },
  logic_switch: { badge: "Switch Router" },
  logic_code: { badge: "Code Script" },
  logic_loop: { badge: "Loop Batch" },
  logic_merge: { badge: "Merge" },
  logic_delay: { badge: "Wait / Delay" },
  logic_transform: { badge: "Edit Fields" },
  logic_approval: { badge: "Human Approval" },
  action_http: { badge: "HTTP Request" },
  action_connector: { badge: "REST Connector" },
  action_email: { badge: "Send Email" },
  action_subworkflow: { badge: "Sub-Workflow" },
  action_roleloop: { badge: "RoleLoop Action" },
  action_output: { badge: "Respond / Output" },
  sticky_note: { badge: "Sticky Note" },
};

const PROVIDER_DISPLAY: Record<string, string> = {
  flash_api: "Flash LLM",
  chat_v1: "Chat API",
  messages_v1: "Reasoning API",
  local_v1: "Local LLM",
};

export function WorkflowCanvasNode({ id, data, selected }: NodeProps) {
  const nodeData = data as CanvasNodeData;
  const meta = KIND_STYLES[nodeData.kind] ?? KIND_STYLES.action_http;
  const identity = resolveNodeVisualIdentity({
    kind: nodeData.kind,
    label: nodeData.label,
    config: nodeData.config,
  });
  const isTrigger = nodeData.kind.startsWith("trigger_");
  const isSubNode = nodeData.kind.startsWith("sub_");
  const isAgent = nodeData.kind === "ai_agent";
  const status = nodeData.stepStatus ?? "idle";
  const isDisabled = Boolean(nodeData.disabled);
  const isPinned = Boolean(nodeData.pinnedDataJson && nodeData.pinnedDataJson.trim());

  const borderClass = isDisabled
    ? "border-dashed border-slate-400/70 opacity-65"
    : selected
      ? "border-[#4F46E5] ring-2 ring-[#4F46E5]/30"
      : status === "error"
        ? "border-rose-500"
        : status === "awaiting_approval"
          ? "border-amber-500 ring-2 ring-amber-500/25"
          : status === "success"
            ? "border-emerald-500"
            : status === "running"
              ? "border-[#4F46E5] animate-pulse"
              : "border-[var(--line-mid)]";

  // Circular Sub-node card (Model / Memory / Tool / Knowledge hanging under AI Agent)
  if (isSubNode) {
    const docCount =
      nodeData.kind === "sub_knowledge"
        ? (nodeData.config.knowledgeDocs?.length ?? 0) +
          (nodeData.config.knowledgeText?.trim() ? 1 : 0)
        : 0;
    return (
      <div className="group relative flex flex-col items-center">
        <Handle
          type="source"
          position={Position.Top}
          className="!h-2.5 !w-2.5 !border-2 !border-white !bg-[#4F46E5]"
        />
        {nodeData.kind === "sub_knowledge" && (
          <>
            <Handle
              type="target"
              position={Position.Left}
              className="!h-2.5 !w-2.5 !border-2 !border-white !bg-emerald-500"
            />
            <Handle
              type="source"
              id="pipeline"
              position={Position.Right}
              className="!h-2.5 !w-2.5 !border-2 !border-white !bg-emerald-500"
            />
          </>
        )}
        <div
          className={`h-12 w-12 rounded-full border-2 bg-[var(--surface)] shadow-[var(--sh-sm)] flex items-center justify-center transition-[border-color,box-shadow] ${borderClass}`}
        >
          <WorkflowNodeLogo
            kind={nodeData.kind}
            label={nodeData.label}
            config={nodeData.config}
            size="lg"
            rounded="full"
          />
        </div>
        <span className="mt-1 max-w-[125px] truncate rounded bg-[var(--surface)]/95 px-1.5 py-0.5 text-[10.5px] font-extrabold text-[var(--ink)] border border-[var(--line-soft)] shadow-xs">
          {nodeData.label}
          {docCount > 0 ? ` (${docCount})` : ""}
        </span>
      </div>
    );
  }

  let subtitle = "";
  if (nodeData.settings?.displayNoteInFlow && nodeData.settings.note?.trim()) {
    subtitle = nodeData.settings.note.trim();
  } else if (isAgent) {
    const pLabel = PROVIDER_DISPLAY[nodeData.config.provider ?? "flash_api"] ?? "AI Engine";
    subtitle = `${pLabel} · ${nodeData.config.model || "roleloop-flash"}`;
  } else if (nodeData.kind === "logic_if") {
    subtitle = `${nodeData.config.conditionLeft || "value"} ${nodeData.config.conditionOp || "=="} ${nodeData.config.conditionRight || ""}`;
  } else if (nodeData.kind === "action_http") {
    subtitle = `${nodeData.config.httpMethod || "GET"} ${nodeData.config.httpUrl || "https://..."}`;
  } else if (nodeData.kind === "trigger_cron") {
    subtitle = `cron: ${nodeData.config.cronExpression || "0 9 * * 1-5"}`;
  } else if (nodeData.kind === "logic_approval") {
    subtitle = nodeData.config.approvalTitle || "Pause for Approve / Reject";
  } else {
    subtitle = meta.badge;
  }

  const switchCases =
    nodeData.kind === "logic_switch"
      ? nodeData.config.switchCases?.length
        ? nodeData.config.switchCases
        : ["default"]
      : [];

  return (
    <div
      className={`group relative ${
        isAgent ? "min-w-[270px] max-w-[300px]" : "min-w-[220px] max-w-[255px]"
      } ${
        isTrigger ? "rounded-l-[24px] rounded-r-xl" : "rounded-xl"
      } border-2 bg-[var(--surface)] shadow-[var(--sh-sm)] transition-[border-color,box-shadow] overflow-visible ${borderClass}`}
    >
      {/* Floating Hover Action Toolbar (Execute step, Disable, Edit, Delete) */}
      <div
        className={`absolute -top-7 right-1 z-20 flex items-center gap-0.5 rounded-lg border border-[var(--line-mid)] bg-[var(--surface)] px-1 py-0.5 shadow-sm transition-opacity ${
          selected ? "opacity-100" : "opacity-0 group-hover:opacity-100"
        }`}
      >
        <button
          type="button"
          title="Execute this step"
          aria-label={`Execute ${nodeData.label}`}
          onClick={(e) => {
            e.stopPropagation();
            nodeData.onExecuteStep?.(id);
          }}
          className="h-5 w-5 rounded hover:bg-[#4F46E5]/10 text-[var(--ink-2)] hover:text-[#4F46E5] flex items-center justify-center cursor-pointer"
        >
          <Play className="h-3 w-3" />
        </button>
        <button
          type="button"
          title={isDisabled ? "Enable node" : "Deactivate node"}
          aria-label={`Toggle ${nodeData.label}`}
          onClick={(e) => {
            e.stopPropagation();
            nodeData.onToggleDisable?.(id);
          }}
          className={`h-5 w-5 rounded hover:bg-amber-500/10 flex items-center justify-center cursor-pointer ${
            isDisabled ? "text-amber-600" : "text-[var(--ink-2)]"
          }`}
        >
          <Power className="h-3 w-3" />
        </button>
        <button
          type="button"
          title="Open 3-pane editor"
          aria-label={`Edit ${nodeData.label}`}
          onClick={(e) => {
            e.stopPropagation();
            nodeData.onOpenEditor?.(id);
          }}
          className="h-5 w-5 rounded hover:bg-[#4F46E5]/10 text-[var(--ink-2)] hover:text-[#4F46E5] flex items-center justify-center cursor-pointer"
        >
          <Sliders className="h-3 w-3" />
        </button>
        <button
          type="button"
          title="Delete node"
          aria-label={`Delete ${nodeData.label}`}
          onClick={(e) => {
            e.stopPropagation();
            nodeData.onDeleteNode?.(id);
          }}
          className="h-5 w-5 rounded hover:bg-rose-500/10 text-[var(--ink-2)] hover:text-rose-600 flex items-center justify-center cursor-pointer"
        >
          <Trash2 className="h-3 w-3" />
        </button>
      </div>

      {/* Trigger left lightning bolt */}
      {isTrigger && (
        <span
          title="Workflow Trigger"
          className="absolute -left-6 top-1/2 -translate-y-1/2 h-5 w-5 rounded-full bg-amber-500 text-white shadow-xs flex items-center justify-center pointer-events-none"
        >
          <Zap className="h-3 w-3 fill-current" />
        </span>
      )}

      {!isTrigger && (
        <Handle
          type="target"
          position={Position.Left}
          className="!h-3 !w-2.5 !rounded-sm !border-2 !border-white !bg-[#4F46E5]"
        />
      )}

      <div
        className={`h-1.5 w-full ${
          isTrigger ? "rounded-tl-[22px] rounded-tr-[10px]" : "rounded-t-[10px]"
        } ${identity.stripClass}`}
      />

      <div className="p-2.5 space-y-1.5">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <WorkflowNodeLogo
              kind={nodeData.kind}
              label={nodeData.label}
              config={nodeData.config}
              size="md"
            />
            <div className="min-w-0">
              <p className="text-xs font-extrabold text-[var(--ink)] truncate">
                {nodeData.label}
              </p>
              <p className="font-mono text-[9.5px] font-bold uppercase tracking-wider text-[var(--ink-3)] truncate">
                {identity.badgeLabel ?? meta.badge}
                {isDisabled ? " · MUTED" : ""}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            {isPinned && (
              <span title="Pinned output data">
                <Pin className="h-3.5 w-3.5 text-amber-500" />
              </span>
            )}
            {status === "running" && <Loader2 className="h-4 w-4 text-[#4F46E5] animate-spin" />}
            {status === "awaiting_approval" && (
              <span title="Awaiting Human Approval">
                <PauseCircle className="h-4 w-4 text-amber-500" />
              </span>
            )}
            {status === "success" && <CheckCircle2 className="h-4 w-4 text-emerald-500" />}
            {status === "error" && <XCircle className="h-4 w-4 text-rose-500" />}
          </div>
        </div>

        <p className="font-mono text-[10px] text-[var(--ink-2)] truncate rounded bg-[var(--paper-2)] px-2 py-1 border border-[var(--line-soft)]">
          {subtitle}
        </p>

        {(typeof nodeData.durationMs === "number" ||
          (typeof nodeData.tokensUsed === "number" && nodeData.tokensUsed > 0)) && (
          <div className="flex items-center justify-between gap-1 font-mono text-[9.5px] font-bold text-[var(--ink-3)]">
            {typeof nodeData.durationMs === "number" && (
              <span className="text-emerald-600 dark:text-emerald-400">
                {nodeData.durationMs}ms · 1 item
              </span>
            )}
            {typeof nodeData.tokensUsed === "number" && nodeData.tokensUsed > 0 && (
              <span>{nodeData.tokensUsed} tok</span>
            )}
          </div>
        )}
      </div>

      {/* AI Agent Bottom Sub-Node Ports (Chat Model*, Memory, Tool, MCP, Docs) */}
      {isAgent && (
        <div className="relative border-t border-[var(--line-soft)] bg-[var(--paper-2)]/70 rounded-b-[10px] px-2 pt-1.5 pb-2.5 grid grid-cols-5 gap-1 text-center">
          {(
            [
              { handle: "sub_model", label: "Model*", kind: "sub_model" as const },
              { handle: "sub_memory", label: "Memory", kind: "sub_memory" as const },
              { handle: "sub_tool", label: "Tool", kind: "sub_tool" as const },
              { handle: "sub_mcp", label: "MCP", kind: "sub_mcp" as const },
              { handle: "sub_knowledge", label: "Docs", kind: "sub_knowledge" as const },
            ] as const
          ).map((slot, idx) => {
            const leftPct = `${10 + idx * 20}%`;
            return (
              <div key={slot.handle} className="relative flex flex-col items-center gap-0.5">
                <span className="font-mono text-[8.5px] font-extrabold text-[var(--ink-3)]">
                  {slot.label}
                </span>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    nodeData.onAddSubNode?.(id, slot.kind);
                  }}
                  title={`Attach ${slot.label} sub-node`}
                  className="h-4 w-4 rounded border border-dashed border-[var(--line-mid)] bg-[var(--surface)] hover:border-[#4F46E5] text-[#4F46E5] flex items-center justify-center cursor-pointer"
                >
                  <Plus className="h-2.5 w-2.5" />
                </button>
                <Handle
                  type="target"
                  id={slot.handle}
                  position={Position.Bottom}
                  style={{ left: leftPct, bottom: -6 }}
                  className="!h-2.5 !w-2.5 !rotate-45 !rounded-[2px] !border-2 !border-white !bg-[#4F46E5]"
                />
              </div>
            );
          })}
        </div>
      )}

      {/* Right Output Handles + Quick Trailing '+' button */}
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
        <>
          <Handle
            type="source"
            position={Position.Right}
            className="!h-3 !w-3 !border-2 !border-white !bg-[#4F46E5]"
          />
          <button
            type="button"
            title="Add next node"
            aria-label={`Add node after ${nodeData.label}`}
            onClick={(e) => {
              e.stopPropagation();
              nodeData.onQuickAddAfter?.(id);
            }}
            className="opacity-0 group-hover:opacity-100 absolute -right-7 top-1/2 -translate-y-1/2 h-5 w-5 rounded border border-[var(--line-mid)] bg-[var(--surface)] hover:border-[#4F46E5] text-[#4F46E5] shadow-xs flex items-center justify-center transition-opacity cursor-pointer"
          >
            <Plus className="h-3 w-3" />
          </button>
        </>
      ) : null}
    </div>
  );
}
