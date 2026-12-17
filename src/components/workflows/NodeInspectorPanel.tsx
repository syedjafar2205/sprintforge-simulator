"use client";

import React, { useMemo, useState } from "react";
import {
  Check,
  Copy,
  FileText,
  Maximize2,
  Pin,
  PinOff,
  Play,
  Power,
  RefreshCw,
  Settings2,
  ShieldCheck,
  Sliders,
  Sparkles,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import {
  buildChannelPresetPatch,
  WORKFLOW_CHANNEL_PRESETS,
} from "../../domain/workflows/channel-presets";
import {
  resolveTemplateString,
  safeJsonParse,
  validateCronSchedule,
} from "../../domain/workflows/expressions";
import { chunkKnowledgeDocuments } from "../../domain/workflows/knowledge";
import type {
  WorkflowCredentialMeta,
  WorkflowGraphNode,
  WorkflowNodeConfig,
  WorkflowNodeRuntimeSettings,
  WorkflowRecord,
  WorkflowStepLogRecord,
  WorkflowWebhookRecord,
} from "../../domain/workflows/types";
import {
  WORKFLOW_ICON_CHOICES,
  WorkflowNodeLogo,
  type WorkflowBrandIconId,
} from "./WorkflowNodeLogo";

export interface NodeInspectorPanelProps {
  node: WorkflowGraphNode | null;
  allNodes: WorkflowGraphNode[];
  workflows?: WorkflowRecord[];
  credentials: WorkflowCredentialMeta[];
  webhook: WorkflowWebhookRecord | null;
  plainWebhookSecret?: string | null;
  latestWebhookPayload?: unknown;
  latestWebhookCapturedAt?: string | null;
  latestStepLog?: WorkflowStepLogRecord | null;
  stepLogByNodeId?: Map<string, WorkflowStepLogRecord>;
  layoutMode?: "drawer" | "modal";
  runningStep?: boolean;
  onExecuteStep?: (nodeId: string) => Promise<void> | void;
  onOpenModal?: () => void;
  onCloseModal?: () => void;
  onChangeNode: (nodeId: string, patch: Partial<WorkflowGraphNode>) => void;
  onDeleteNode: (nodeId: string) => void;
  onRotateWebhook: () => Promise<void>;
  onRefreshWebhookCapture?: () => Promise<void> | void;
  onOpenVault: () => void;
}

const SAMPLE_TRIGGER_PAYLOADS: Array<{ label: string; payload: Record<string, unknown> }> = [
  {
    label: "WhatsApp Message",
    payload: {
      body: {
        From: "+919876543210",
        ProfileName: "Aarav",
        Body: "Hi, my order #ORD-449 is delayed. Can I get an update?",
      },
      message: "Hi, my order #ORD-449 is delayed. Can I get an update?",
    },
  },
  {
    label: "Support Ticket Form",
    payload: {
      body: {
        name: "Riya Sharma",
        email: "riya@roleloop.in",
        category: "billing",
        message: "Urgent: Charged twice for Pro renewal this morning.",
      },
      message: "Urgent: Charged twice for Pro renewal this morning.",
    },
  },
  {
    label: "E-Commerce Order",
    payload: {
      event: "order.created",
      body: {
        orderId: "ORD-9921",
        customerEmail: "kiran@roleloop.in",
        totalInr: 2499,
        items: ["Mechanical Keyboard", "USB-C Cable"],
      },
      message: "New order ORD-9921 worth ₹2,499 placed by kiran@roleloop.in",
    },
  },
  {
    label: "Resume Lead",
    payload: {
      body: {
        candidateName: "Meenakshi S",
        email: "meenakshi@roleloop.in",
        targetRole: "Backend Engineer",
        skills: ["Node.js", "PostgreSQL", "TypeScript"],
      },
      message: "Backend Engineer candidate Meenakshi S submitted portfolio.",
    },
  },
];

type DataViewMode = "schema" | "table" | "json";

function flattenSchemaEntries(
  obj: unknown,
  prefix: string,
  out: Array<{ path: string; typeTag: string; sample: string }> = [],
  depth = 0
): Array<{ path: string; typeTag: string; sample: string }> {
  if (depth > 3 || obj === null || obj === undefined) return out;
  if (typeof obj !== "object") {
    out.push({
      path: prefix || "value",
      typeTag: typeof obj === "number" ? "#" : typeof obj === "boolean" ? "✓" : "Aa",
      sample: String(obj).slice(0, 48),
    });
    return out;
  }
  if (Array.isArray(obj)) {
    out.push({ path: prefix, typeTag: "[]", sample: `${obj.length} items` });
    return out;
  }
  for (const [k, v] of Object.entries(obj)) {
    const nextPath = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === "object" && !Array.isArray(v)) {
      out.push({ path: nextPath, typeTag: "{}", sample: "{...}" });
      flattenSchemaEntries(v, nextPath, out, depth + 1);
    } else {
      flattenSchemaEntries(v, nextPath, out, depth + 1);
    }
    if (out.length >= 20) break;
  }
  return out;
}

function DataJsonTableSchemaView({
  data,
  mode,
  prefixForExpr,
  onCopyExpr,
}: {
  data: unknown;
  mode: DataViewMode;
  prefixForExpr?: string;
  onCopyExpr?: (expr: string) => void;
}) {
  if (data === null || data === undefined) {
    return (
      <p className="text-[11px] text-[var(--ink-3)] py-6 text-center">
        No data yet. Run the workflow or this step to inspect live values.
      </p>
    );
  }

  if (mode === "json") {
    return (
      <pre className="rounded-xl border border-slate-800 bg-[#0F172A] p-2.5 font-mono text-[10.5px] text-emerald-300 overflow-x-hidden whitespace-pre-wrap break-words [overflow-wrap:anywhere] max-h-[360px]">
        {JSON.stringify(data, null, 2)}
      </pre>
    );
  }

  const entries = flattenSchemaEntries(data, prefixForExpr ?? "");
  if (mode === "table") {
    return (
      <div className="overflow-x-auto rounded-lg border border-[var(--line-soft)]">
        <table className="w-full text-left font-mono text-[10px]">
          <thead className="bg-[var(--paper-2)] text-[var(--ink-3)]">
            <tr>
              <th className="px-2 py-1.5 font-bold">Field</th>
              <th className="px-2 py-1.5 font-bold">Value</th>
            </tr>
          </thead>
          <tbody>
            {entries.map((entry) => (
              <tr key={entry.path} className="border-t border-[var(--line-soft)]">
                <td className="px-2 py-1 font-bold text-[var(--ink)]">{entry.path}</td>
                <td className="px-2 py-1 text-[var(--ink-2)] truncate max-w-[160px]">
                  {entry.sample}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }

  return (
    <div className="space-y-1">
      {entries.map((entry) => {
        const expr = `{{${entry.path}}}`;
        return (
          <button
            key={entry.path}
            type="button"
            onClick={() => onCopyExpr?.(expr)}
            title={`Click to copy ${expr}`}
            className="w-full flex items-center justify-between gap-2 rounded-lg border border-[var(--line-soft)] bg-[var(--paper-2)] hover:border-[#4F46E5]/50 px-2 py-1 text-left transition-colors cursor-pointer"
          >
            <span className="flex items-center gap-1.5 min-w-0">
              <span className="rounded bg-[#4F46E5]/10 text-[#4F46E5] px-1 py-0.5 font-mono text-[9px] font-black shrink-0">
                {entry.typeTag}
              </span>
              <span className="font-mono text-[10.5px] font-bold text-[var(--ink)] truncate">
                {entry.path.split(".").pop()}
              </span>
            </span>
            <span className="font-mono text-[10px] text-[var(--ink-3)] truncate max-w-[110px]">
              {entry.sample}
            </span>
          </button>
        );
      })}
    </div>
  );
}

export function NodeInspectorPanel({
  node,
  allNodes,
  workflows = [],
  credentials,
  webhook,
  plainWebhookSecret,
  latestWebhookPayload,
  latestWebhookCapturedAt,
  latestStepLog,
  stepLogByNodeId,
  layoutMode = "drawer",
  runningStep = false,
  onExecuteStep,
  onOpenModal,
  onCloseModal,
  onChangeNode,
  onDeleteNode,
  onRotateWebhook,
  onRefreshWebhookCapture,
  onOpenVault,
}: NodeInspectorPanelProps) {
  const [copiedText, setCopiedText] = useState<string | null>(null);
  const [centerTab, setCenterTab] = useState<"parameters" | "settings">("parameters");
  const [mobileModalPane, setMobileModalPane] = useState<"input" | "params" | "output">("params");
  const [inputMode, setInputMode] = useState<DataViewMode>("schema");
  const [outputMode, setOutputMode] = useState<DataViewMode>("json");
  const [editingOutput, setEditingOutput] = useState(false);
  const [draftPinText, setDraftPinText] = useState("");
  const [selectedInputNodeId, setSelectedInputNodeId] = useState<string>("__trigger");

  const upstreamNodes = useMemo(
    () =>
      allNodes.filter(
        (n) =>
          (!node || n.id !== node.id) &&
          n.kind !== "sticky_note" &&
          !n.kind.startsWith("sub_")
      ),
    [allNodes, node]
  );

  const previewContext = useMemo(() => {
    const ctx: Record<string, unknown> = {};
    const trig = allNodes.find((n) => n.kind.startsWith("trigger_"));
    const trigStep = trig && stepLogByNodeId ? stepLogByNodeId.get(trig.id) : undefined;
    const trigData =
      trigStep?.output ??
      safeJsonParse<Record<string, unknown>>(trig?.config.samplePayloadJson, {
        message: "Sample workflow event",
        body: { email: "student@roleloop.in" },
      });
    ctx.trigger = trigData;
    ctx.input = trigData;
    for (const n of allNodes) {
      const log = stepLogByNodeId?.get(n.id);
      if (log?.output !== undefined) {
        ctx[n.id] = { output: log.output };
      } else if (n.pinnedDataJson) {
        ctx[n.id] = { output: safeJsonParse(n.pinnedDataJson, {}) };
      } else if (n.kind === "ai_agent") {
        ctx[n.id] = {
          output: {
            text: "Classified priority=high",
            object: { priority: "high", summary: "Sample summary" },
          },
        };
      }
    }
    return ctx;
  }, [allNodes, stepLogByNodeId]);

  const activeInputData = useMemo(() => {
    if (selectedInputNodeId === "__trigger") {
      return previewContext.trigger ?? {};
    }
    const foundLog = stepLogByNodeId?.get(selectedInputNodeId);
    if (foundLog?.output !== undefined) return foundLog.output;
    return (previewContext[selectedInputNodeId] as { output?: unknown } | undefined)?.output ?? {};
  }, [previewContext, selectedInputNodeId, stepLogByNodeId]);

  const variableChips = useMemo(() => {
    const chips = ["{{trigger.message}}", "{{trigger.body.email}}", "{{input.text}}"];
    for (const n of upstreamNodes) {
      if (n.kind === "ai_agent") {
        chips.push(`{{${n.id}.output.text}}`);
        chips.push(`{{${n.id}.output.object.priority}}`);
      } else if (!n.kind.startsWith("trigger_")) {
        chips.push(`{{${n.id}.output}}`);
      }
    }
    return Array.from(new Set(chips)).slice(0, 8);
  }, [upstreamNodes]);

  if (!node) {
    return (
      <div className="p-5 text-center space-y-2 text-xs text-[var(--ink-3)]">
        <Sliders className="h-6 w-6 mx-auto text-[#4F46E5]/60" />
        <p className="font-bold text-[var(--ink-2)]">Select any node on the canvas</p>
        <p>
          Configure triggers, AI Agents, variables, error handling, or open the 3-pane editor to inspect live Input &amp; Output.
        </p>
      </div>
    );
  }

  const cfg = node.config ?? {};
  const settings = node.settings ?? {};
  const isPinned = Boolean(node.pinnedDataJson && node.pinnedDataJson.trim());
  const isTrigger = node.kind.startsWith("trigger_");

  const updateConfig = (patch: Partial<WorkflowNodeConfig>) => {
    onChangeNode(node.id, { config: { ...cfg, ...patch } });
  };

  const updateSettings = (patch: Partial<WorkflowNodeRuntimeSettings>) => {
    onChangeNode(node.id, { settings: { ...settings, ...patch } });
  };

  function copyToken(token: string) {
    void navigator.clipboard?.writeText(token);
    setCopiedText(token);
    setTimeout(() => setCopiedText(null), 1500);
  }

  const cronStatus =
    node.kind === "trigger_cron"
      ? validateCronSchedule(cfg.cronExpression || "0 9 * * 1-5")
      : null;

  const origin =
    typeof window !== "undefined" ? window.location.origin : "https://www.roleloop.in";
  const webhookUrl = webhook
    ? `${origin}/api/webhooks/workflows/${webhook.pathToken}`
    : "";

  const currentOutputData = isPinned
    ? safeJsonParse(node.pinnedDataJson, {})
    : latestStepLog?.output ?? null;

  const showChannelPresets =
    node.kind === "trigger_webhook" ||
    node.kind === "trigger_manual" ||
    node.kind === "ai_agent" ||
    node.kind === "action_output";

  const renderParametersForm = () => (
    <div className="space-y-3 text-xs">
      {/* 1-Click Channel Auto-Presets (Auto-fills WhatsApp / ChatGPT / Telegram / Slack / Email payloads & prompts) */}
      {showChannelPresets && (
        <div className="space-y-1.5 rounded-xl border border-[#4F46E5]/20 bg-[#4F46E5]/[0.04] p-2">
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-[9.5px] font-extrabold uppercase tracking-wider text-[#4F46E5]">
              1-Click Channel Preset (Auto-Fills Prompts & JSON)
            </span>
            {copiedText?.startsWith("preset:") && (
              <span className="font-mono text-[9.5px] font-extrabold text-emerald-600">
                Applied ✓
              </span>
            )}
          </div>
          <div className="flex flex-wrap gap-1">
            {WORKFLOW_CHANNEL_PRESETS.map((preset) => {
              const active = cfg.brandIcon === preset.brandIcon;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => {
                    onChangeNode(
                      node.id,
                      buildChannelPresetPatch({ preset: preset.id, node, allNodes })
                    );
                    setCopiedText(`preset:${preset.id}`);
                    setTimeout(() => setCopiedText(null), 1500);
                  }}
                  className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[10.5px] font-extrabold cursor-pointer transition-colors ${
                    active
                      ? "border-[#4F46E5] bg-[#4F46E5] text-white"
                      : "border-[var(--line-soft)] bg-[var(--surface)] text-[var(--ink)] hover:border-[#4F46E5]/50"
                  }`}
                >
                  <WorkflowNodeLogo
                    kind={node.kind}
                    label={preset.label}
                    config={{ ...cfg, brandIcon: preset.brandIcon }}
                    size="sm"
                  />
                  <span>{preset.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Dynamic Variable Chips */}
      <div className="space-y-1">
        <span className="font-mono text-[9.5px] font-extrabold uppercase tracking-wider text-[var(--ink-3)]">
          Expressions (Click to Copy)
        </span>
        <div className="flex flex-wrap gap-1">
          {variableChips.map((chip) => (
            <button
              key={chip}
              type="button"
              onClick={() => copyToken(chip)}
              className="rounded-md border border-[var(--line-soft)] bg-[var(--paper-2)] hover:border-[#4F46E5]/50 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#4F46E5] cursor-pointer"
            >
              {copiedText === chip ? "Copied ✓" : chip}
            </button>
          ))}
        </div>
      </div>

      {/* TRIGGER FORMS */}
      {node.kind === "trigger_webhook" && (
        <div className="space-y-2 rounded-xl border border-[var(--line-soft)] bg-[var(--paper-2)] p-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-[10px] font-extrabold uppercase text-[var(--ink-2)]">
              Tenant Webhook URL
            </span>
            <button
              type="button"
              onClick={() => void onRotateWebhook()}
              className="inline-flex items-center gap-1 text-[10.5px] font-bold text-[#4F46E5] hover:underline cursor-pointer"
            >
              <RefreshCw className="h-3 w-3" />
              {webhook ? "Rotate Token" : "Generate URL"}
            </button>
          </div>
          {webhookUrl ? (
            <div className="space-y-1.5">
              <div className="flex items-center gap-1">
                <input
                  readOnly
                  value={webhookUrl}
                  className="flex-1 h-7 rounded border border-[var(--line-mid)] bg-[var(--field)] px-2 font-mono text-[10px] text-[var(--ink)]"
                />
                <button
                  type="button"
                  onClick={() => copyToken(webhookUrl)}
                  className="btn press !h-7 !px-2"
                >
                  {copiedText === webhookUrl ? (
                    <Check className="h-3 w-3 text-emerald-500" />
                  ) : (
                    <Copy className="h-3 w-3" />
                  )}
                </button>
              </div>
              {plainWebhookSecret && (
                <p className="rounded bg-amber-500/10 border border-amber-500/30 p-1.5 font-mono text-[10px] text-amber-700 dark:text-amber-300 break-all">
                  HMAC Secret (save now): {plainWebhookSecret}
                </p>
              )}
              <p className="text-[10px] text-[var(--ink-3)]">
                Switch workflow to <strong>Published</strong> to accept live traffic.
              </p>
            </div>
          ) : (
            <p className="text-[11px] text-[var(--ink-3)]">
              Click Generate URL to provision a tenant-scoped HTTPS endpoint.
            </p>
          )}
        </div>
      )}

      {node.kind === "trigger_form" && (
        <div className="space-y-2 rounded-xl border border-[var(--line-soft)] bg-[var(--paper-2)] p-2.5">
          <div>
            <label className="block text-[11px] font-bold text-[var(--ink-2)] mb-1">
              Hosted Form Title
            </label>
            <input
              value={cfg.formTitle ?? ""}
              onChange={(e) => updateConfig({ formTitle: e.target.value })}
              className="w-full h-8 rounded-lg border border-[var(--line-mid)] bg-[var(--field)] px-2 text-xs text-[var(--ink)]"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold text-[var(--ink-2)] mb-1">
              Form Description
            </label>
            <input
              value={cfg.formDescription ?? ""}
              onChange={(e) => updateConfig({ formDescription: e.target.value })}
              className="w-full h-8 rounded-lg border border-[var(--line-mid)] bg-[var(--field)] px-2 text-xs text-[var(--ink)]"
            />
          </div>
          <div className="pt-1 border-t border-[var(--line-soft)] space-y-1">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[10px] font-extrabold uppercase text-[var(--ink-2)]">
                Public Hosted Form URL
              </span>
              <button
                type="button"
                onClick={() => void onRotateWebhook()}
                className="text-[10.5px] font-bold text-[#4F46E5] hover:underline cursor-pointer"
              >
                {webhook ? "Regenerate Link" : "Generate Link"}
              </button>
            </div>
            {webhook ? (
              <div className="flex items-center gap-1">
                <input
                  readOnly
                  value={`${origin}/forms/${webhook.pathToken}`}
                  className="flex-1 h-7 rounded border border-[var(--line-mid)] bg-[var(--field)] px-2 font-mono text-[10px]"
                />
                <button
                  type="button"
                  onClick={() => copyToken(`${origin}/forms/${webhook.pathToken}`)}
                  className="btn press !h-7 !px-2"
                >
                  <Copy className="h-3 w-3" />
                </button>
              </div>
            ) : (
              <p className="text-[10.5px] text-[var(--ink-3)]">
                Generate link &amp; Publish workflow so anyone can submit this form publicly.
              </p>
            )}
          </div>
        </div>
      )}

      {node.kind === "trigger_cron" && (
        <div className="space-y-1.5">
          <label className="block text-[11px] font-bold text-[var(--ink-2)]">
            Cron Expression (5 fields)
          </label>
          <input
            value={cfg.cronExpression ?? "0 9 * * 1-5"}
            onChange={(e) => updateConfig({ cronExpression: e.target.value })}
            className="w-full h-8 rounded-lg border border-[var(--line-mid)] bg-[var(--field)] px-2.5 font-mono text-xs text-[var(--ink)]"
          />
          {cronStatus && (
            <p
              className={`text-[10.5px] font-semibold ${
                cronStatus.valid ? "text-emerald-600" : "text-rose-600"
              }`}
            >
              {cronStatus.valid
                ? `Next run: ${cronStatus.nextRunIso}`
                : `Invalid cron: ${cronStatus.error}`}
            </p>
          )}
        </div>
      )}

      {node.kind === "trigger_event" && (
        <div>
          <label className="block text-[11px] font-bold text-[var(--ink-2)] mb-1">
            RoleLoop Event Type
          </label>
          <select
            value={cfg.eventName ?? "task_submitted"}
            onChange={(e) =>
              updateConfig({ eventName: e.target.value as WorkflowNodeConfig["eventName"] })
            }
            className="w-full h-8 rounded-lg border border-[var(--line-mid)] bg-[var(--field)] px-2 text-xs text-[var(--ink)]"
          >
            <option value="task_submitted">Workspace Task Submitted</option>
            <option value="qualifier_completed">Qualifier Test Completed</option>
            <option value="project_shipped">Project Shipped</option>
          </select>
        </div>
      )}

      {isTrigger && (
        <div className="space-y-2.5">
          {(node.kind === "trigger_webhook" ||
            node.kind === "trigger_manual" ||
            node.kind === "trigger_form") && (
            <div className="space-y-1.5 rounded-xl border border-[var(--line-soft)] bg-[var(--paper-2)] p-2.5">
              <span className="block font-mono text-[9.5px] font-extrabold uppercase tracking-wider text-[var(--ink-3)]">
                1-Click Sample Payloads
              </span>
              <div className="flex flex-wrap gap-1">
                {SAMPLE_TRIGGER_PAYLOADS.map((sample) => (
                  <button
                    key={sample.label}
                    type="button"
                    onClick={() =>
                      updateConfig({ samplePayloadJson: JSON.stringify(sample.payload, null, 2) })
                    }
                    className="rounded-lg border border-[var(--line-soft)] bg-[var(--surface)] hover:border-[#4F46E5]/60 px-2 py-1 text-[10.5px] font-bold text-[var(--ink)] cursor-pointer transition-colors"
                  >
                    {sample.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div>
            <label className="block text-[11px] font-bold text-[var(--ink-2)] mb-1">
              Sample Test Payload (JSON)
            </label>
            <textarea
              rows={4}
              value={cfg.samplePayloadJson ?? "{}"}
              onChange={(e) => updateConfig({ samplePayloadJson: e.target.value })}
              className="w-full rounded-lg border border-[var(--line-mid)] bg-[var(--field)] p-2 font-mono text-[11px] text-[var(--ink)] whitespace-pre-wrap break-words [overflow-wrap:anywhere]"
            />
          </div>

          {(node.kind === "trigger_webhook" ||
            node.kind === "trigger_manual" ||
            node.kind === "trigger_form") && (
            <div className="space-y-2 rounded-xl border border-[#4F46E5]/25 bg-[#4F46E5]/[0.04] p-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-[9.5px] font-extrabold uppercase tracking-wider text-[#4F46E5]">
                  Live Webhook Request Debugger
                </span>
                {onRefreshWebhookCapture && (
                  <button
                    type="button"
                    onClick={() => void onRefreshWebhookCapture()}
                    className="inline-flex items-center gap-1 text-[10px] font-bold text-[#4F46E5] hover:underline cursor-pointer"
                  >
                    <RefreshCw className="h-2.5 w-2.5" />
                    Refresh
                  </button>
                )}
              </div>
              {latestWebhookPayload !== undefined && latestWebhookPayload !== null ? (
                <>
                  {latestWebhookCapturedAt && (
                    <p className="font-mono text-[9.5px] text-[var(--ink-3)]">
                      Captured: {new Date(latestWebhookCapturedAt).toLocaleString()}
                    </p>
                  )}
                  <pre className="rounded-lg border border-slate-800 bg-[#0F172A] p-2 font-mono text-[10px] text-emerald-300 overflow-x-hidden whitespace-pre-wrap break-words [overflow-wrap:anywhere] max-h-36">
                    {JSON.stringify(latestWebhookPayload, null, 2)}
                  </pre>
                  <button
                    type="button"
                    onClick={() =>
                      updateConfig({
                        samplePayloadJson: JSON.stringify(latestWebhookPayload, null, 2),
                      })
                    }
                    className="btn press !h-7 !px-2.5 text-[10.5px] text-[#4F46E5]"
                  >
                    Load Last Live Webhook into Test Payload
                  </button>
                </>
              ) : (
                <p className="text-[10.5px] text-[var(--ink-3)]">
                  No live webhook request captured yet. Publish and send a POST request to inspect and replay it here.
                </p>
              )}
            </div>
          )}
        </div>
      )}

      {/* AI AGENT OR CHAT MODEL SUB-NODE */}
      {(node.kind === "ai_agent" || node.kind === "sub_model") && (
        <div className="space-y-2.5">
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-[11px] font-bold text-[var(--ink-2)] mb-1">
                LLM Engine Adapter
              </label>
              <select
                value={cfg.provider ?? "flash_api"}
                onChange={(e) => {
                  const nextProv = e.target.value as WorkflowNodeConfig["provider"];
                  const curModel = (cfg.model ?? "").trim();
                  const nextModel =
                    !curModel || curModel.startsWith("roleloop-")
                      ? nextProv === "chat_v1"
                        ? "roleloop-chat"
                        : nextProv === "messages_v1"
                          ? "roleloop-reasoner"
                          : nextProv === "local_v1"
                            ? "roleloop-local"
                            : "roleloop-flash"
                      : curModel;
                  updateConfig({
                    provider: nextProv,
                    model: nextModel,
                  });
                }}
                className="w-full h-8 rounded-lg border border-[var(--line-mid)] bg-[var(--field)] px-2 text-xs text-[var(--ink)]"
              >
                <option value="flash_api">Flash LLM Engine</option>
                <option value="chat_v1">Chat Completions (/v1)</option>
                <option value="messages_v1">Messages Reasoning API</option>
                <option value="local_v1">Local / Custom (/v1)</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-bold text-[var(--ink-2)] mb-1">
                Model ID
              </label>
              <input
                value={cfg.model ?? "roleloop-flash"}
                onChange={(e) => updateConfig({ model: e.target.value })}
                className="w-full h-8 rounded-lg border border-[var(--line-mid)] bg-[var(--field)] px-2 font-mono text-[11px] text-[var(--ink)]"
              />
              {cfg.provider === "chat_v1" && (
                <p className="mt-1 text-[10px] text-[var(--ink-3)]">
                  Leave <code>roleloop-chat</code> for auto-select, or enter <code>openai/gpt-oss-20b</code>.
                </p>
              )}
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between gap-2 mb-1">
              <label className="text-[11px] font-bold text-[var(--ink-2)]">
                API Key Credential (BYOK Vault)
              </label>
              <button
                type="button"
                onClick={onOpenVault}
                className="text-[10.5px] font-bold text-[#4F46E5] hover:underline cursor-pointer"
              >
                + Manage Vault
              </button>
            </div>
            <select
              value={cfg.credentialId ?? ""}
              onChange={(e) => updateConfig({ credentialId: e.target.value || undefined })}
              className="w-full h-8 rounded-lg border border-[var(--line-mid)] bg-[var(--field)] px-2 text-xs text-[var(--ink)]"
            >
              <option value="">Auto (Latest Vault Key or Free Sandbox)</option>
              {credentials.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.maskedHint})
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center justify-between gap-2">
            <label className="text-[11px] font-bold text-[var(--ink-2)]">
              Temperature: {cfg.temperature ?? 0.3}
            </label>
            <input
              type="range"
              min="0"
              max="1"
              step="0.1"
              value={cfg.temperature ?? 0.3}
              onChange={(e) => updateConfig({ temperature: Number(e.target.value) })}
              className="w-32 accent-[#4F46E5]"
            />
          </div>

          {node.kind === "ai_agent" && (
            <>
              <div>
                <label className="block text-[11px] font-bold text-[var(--ink-2)] mb-1">
                  System Instructions
                </label>
                <textarea
                  rows={3}
                  value={cfg.systemPrompt ?? ""}
                  onChange={(e) => updateConfig({ systemPrompt: e.target.value })}
                  className="w-full rounded-lg border border-[var(--line-mid)] bg-[var(--field)] p-2 text-xs text-[var(--ink)]"
                />
              </div>

              <div>
                <div className="flex items-center justify-between gap-2 mb-1">
                  <label className="text-[11px] font-bold text-[var(--ink-2)]">
                    User Prompt
                  </label>
                  <span className="rounded bg-[#4F46E5]/10 text-[#4F46E5] px-1.5 py-0.5 font-mono text-[9px] font-bold">
                    Expression
                  </span>
                </div>
                <textarea
                  rows={3}
                  value={cfg.userPrompt ?? ""}
                  onChange={(e) => updateConfig({ userPrompt: e.target.value })}
                  className="w-full rounded-lg border border-[var(--line-mid)] bg-[var(--field)] p-2 font-mono text-[11px] text-[var(--ink)] whitespace-pre-wrap break-words [overflow-wrap:anywhere]"
                />
                {cfg.userPrompt && cfg.userPrompt.includes("{{") && (
                  <p className="mt-1 rounded bg-[var(--paper-2)] border border-[var(--line-soft)] px-2 py-1 font-mono text-[10px] text-[var(--ink-2)] truncate">
                    Preview: {resolveTemplateString(cfg.userPrompt, previewContext)}
                  </p>
                )}
              </div>

              <div className="flex flex-wrap gap-3 pt-1">
                <label className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[var(--ink)] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(cfg.memoryEnabled)}
                    onChange={(e) => updateConfig({ memoryEnabled: e.target.checked })}
                    className="accent-[#4F46E5]"
                  />
                  Window Memory
                </label>
                <label className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[var(--ink)] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(cfg.structuredJson)}
                    onChange={(e) => updateConfig({ structuredJson: e.target.checked })}
                    className="accent-[#4F46E5]"
                  />
                  Output Parser (JSON)
                </label>
              </div>

              {cfg.memoryEnabled && (
                <div>
                  <label className="block text-[11px] font-bold text-[var(--ink-2)] mb-1">
                    Memory Session Key
                  </label>
                  <input
                    value={cfg.memoryKey ?? "default-thread"}
                    onChange={(e) => updateConfig({ memoryKey: e.target.value })}
                    placeholder="{{trigger.body.From}} or {{trigger.body.userId}}"
                    className="w-full h-8 rounded-lg border border-[var(--line-mid)] bg-[var(--field)] px-2 font-mono text-[11px] text-[var(--ink)]"
                  />
                </div>
              )}

              {cfg.structuredJson && (
                <div>
                  <label className="block text-[11px] font-bold text-[var(--ink-2)] mb-1">
                    JSON Output Schema Shape
                  </label>
                  <input
                    value={cfg.jsonSchemaHint ?? '{"priority":"high","summary":"string"}'}
                    onChange={(e) => updateConfig({ jsonSchemaHint: e.target.value })}
                    className="w-full h-8 rounded-lg border border-[var(--line-mid)] bg-[var(--field)] px-2 font-mono text-[10.5px] text-[var(--ink)]"
                  />
                </div>
              )}

              <div className="space-y-1">
                <span className="block text-[11px] font-bold text-[var(--ink-2)]">
                  Attach Agent Tools
                </span>
                <div className="flex flex-wrap gap-3">
                  {(["http_request", "roleloop_action"] as const).map((toolId) => {
                    const enabled = (cfg.enabledTools ?? []).includes(toolId);
                    return (
                      <label
                        key={toolId}
                        className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[var(--ink)] cursor-pointer"
                      >
                        <input
                          type="checkbox"
                          checked={enabled}
                          onChange={(e) => {
                            const prev = cfg.enabledTools ?? [];
                            const next = e.target.checked
                              ? Array.from(new Set([...prev, toolId]))
                              : prev.filter((t) => t !== toolId);
                            updateConfig({ enabledTools: next });
                          }}
                          className="accent-[#4F46E5]"
                        />
                        {toolId}
                      </label>
                    );
                  })}
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {/* SUB-NODES: MEMORY & TOOL */}
      {node.kind === "sub_memory" && (
        <div className="space-y-2">
          <div>
            <label className="block text-[11px] font-bold text-[var(--ink-2)] mb-1">
              Session Key
            </label>
            <input
              value={cfg.memoryKey ?? "default-thread"}
              onChange={(e) => updateConfig({ memoryKey: e.target.value })}
              className="w-full h-8 rounded-lg border border-[var(--line-mid)] bg-[var(--field)] px-2 font-mono text-xs text-[var(--ink)]"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold text-[var(--ink-2)] mb-1">
              Context Window Turns (2–20)
            </label>
            <input
              type="number"
              min={2}
              max={20}
              value={cfg.memoryWindow ?? 10}
              onChange={(e) => updateConfig({ memoryWindow: Number(e.target.value) })}
              className="w-full h-8 rounded-lg border border-[var(--line-mid)] bg-[var(--field)] px-2 font-mono text-xs text-[var(--ink)]"
            />
          </div>
        </div>
      )}

      {node.kind === "sub_tool" && (
        <div>
          <label className="block text-[11px] font-bold text-[var(--ink-2)] mb-1">
            Sub-Node Tool Capability
          </label>
          <select
            value={cfg.toolSubKind ?? "roleloop_action"}
            onChange={(e) =>
              updateConfig({ toolSubKind: e.target.value as "http_request" | "roleloop_action" })
            }
            className="w-full h-8 rounded-lg border border-[var(--line-mid)] bg-[var(--field)] px-2 text-xs text-[var(--ink)]"
          >
            <option value="roleloop_action">RoleLoop Action (Save Note / Audit)</option>
            <option value="http_request">HTTP Request (Public HTTPS Fetch)</option>
          </select>
        </div>
      )}

      {node.kind === "sub_mcp" && (
        <div className="space-y-2">
          <div>
            <label className="block text-[11px] font-bold text-[var(--ink-2)] mb-1">
              HTTPS MCP Server URL (JSON-RPC 2.0)
            </label>
            <input
              value={cfg.mcpServerUrl ?? ""}
              onChange={(e) => updateConfig({ mcpServerUrl: e.target.value })}
              placeholder="https://api.example.com/mcp"
              className="w-full h-8 rounded-lg border border-[var(--line-mid)] bg-[var(--field)] px-2 font-mono text-[11px] text-[var(--ink)]"
            />
          </div>
          <div>
            <div className="flex items-center justify-between gap-2 mb-1">
              <label className="text-[11px] font-bold text-[var(--ink-2)]">
                Bearer / OAuth2 Auth Credential
              </label>
              <button
                type="button"
                onClick={onOpenVault}
                className="text-[10.5px] font-bold text-[#4F46E5] hover:underline cursor-pointer"
              >
                + Vault
              </button>
            </div>
            <select
              value={cfg.mcpCredentialId ?? ""}
              onChange={(e) => updateConfig({ mcpCredentialId: e.target.value || undefined })}
              className="w-full h-8 rounded-lg border border-[var(--line-mid)] bg-[var(--field)] px-2 text-xs text-[var(--ink)]"
            >
              <option value="">No Auth Header</option>
              {credentials.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.maskedHint})
                </option>
              ))}
            </select>
          </div>
        </div>
      )}

      {node.kind === "sub_knowledge" && (() => {
        const docs = cfg.knowledgeDocs ?? [];
        const totalChunks = chunkKnowledgeDocuments({
          knowledgeText: cfg.knowledgeText,
          knowledgeDocs: docs,
        }).length;

        return (
          <div className="space-y-2.5">
            <div className="rounded-xl border border-emerald-500/25 bg-emerald-500/[0.05] p-2.5 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-[9.5px] font-extrabold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
                  Local Knowledge Base (TF-IDF / BM25)
                </span>
                <span className="rounded-full bg-emerald-600 text-white px-2 py-0.5 font-mono text-[9.5px] font-bold">
                  {totalChunks} chunks
                </span>
              </div>
              <label className="flex items-center justify-center gap-1.5 rounded-lg border border-dashed border-emerald-500/50 bg-[var(--surface)] hover:border-emerald-500 px-3 py-2 text-[11px] font-extrabold text-[var(--ink)] cursor-pointer transition-colors">
                <Upload className="h-3.5 w-3.5 text-emerald-600" />
                Upload .txt / .md / .csv / .json
                <input
                  type="file"
                  multiple
                  accept=".txt,.md,.csv,.json,text/plain,text/markdown,text/csv,application/json"
                  className="hidden"
                  onChange={(e) => {
                    const files = Array.from(e.target.files ?? []).slice(0, 6);
                    if (files.length === 0) return;
                    Promise.all(
                      files.map(
                        (file) =>
                          new Promise<{ name: string; content: string; size: number }>((resolve) => {
                            const reader = new FileReader();
                            reader.onload = () =>
                              resolve({
                                name: file.name,
                                content: String(reader.result ?? "").slice(0, 120_000),
                                size: file.size,
                              });
                            reader.onerror = () =>
                              resolve({ name: file.name, content: "", size: file.size });
                            reader.readAsText(file);
                          })
                      )
                    ).then((loadedDocs) => {
                      const valid = loadedDocs.filter((d) => d.content.trim().length > 0);
                      if (valid.length > 0) {
                        const existingByName = new Map(docs.map((d) => [d.name, d]));
                        for (const d of valid) existingByName.set(d.name, d);
                        updateConfig({ knowledgeDocs: Array.from(existingByName.values()) });
                      }
                    });
                    e.target.value = "";
                  }}
                />
              </label>

              {docs.length > 0 && (
                <div className="space-y-1">
                  {docs.map((d) => (
                    <div
                      key={d.name}
                      className="flex items-center justify-between gap-2 rounded-lg border border-[var(--line-soft)] bg-[var(--surface)] px-2 py-1 text-[10.5px]"
                    >
                      <span className="inline-flex items-center gap-1.5 min-w-0 font-bold text-[var(--ink)]">
                        <FileText className="h-3 w-3 text-emerald-600 shrink-0" />
                        <span className="truncate">{d.name}</span>
                      </span>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="font-mono text-[9.5px] text-[var(--ink-3)]">
                          {d.content.length} chars
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            updateConfig({
                              knowledgeDocs: docs.filter((item) => item.name !== d.name),
                            })
                          }
                          className="text-rose-500 hover:text-rose-600 cursor-pointer"
                          aria-label={`Remove ${d.name}`}
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div>
              <label className="block text-[11px] font-bold text-[var(--ink-2)] mb-1">
                Paste FAQ / Policy / Product Docs
              </label>
              <textarea
                rows={5}
                value={cfg.knowledgeText ?? ""}
                onChange={(e) => updateConfig({ knowledgeText: e.target.value })}
                placeholder="Paste your pricing, refund policy, API docs, or syllabus notes here..."
                className="w-full rounded-lg border border-[var(--line-mid)] bg-[var(--field)] p-2 text-xs text-[var(--ink)]"
              />
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div className="col-span-2">
                <label className="block text-[11px] font-bold text-[var(--ink-2)] mb-1">
                  Search Query Expression
                </label>
                <input
                  value={cfg.knowledgeQueryExpr ?? "{{trigger.message}}"}
                  onChange={(e) => updateConfig({ knowledgeQueryExpr: e.target.value })}
                  className="w-full h-8 rounded-lg border border-[var(--line-mid)] bg-[var(--field)] px-2 font-mono text-[11px] text-[var(--ink)]"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-[var(--ink-2)] mb-1">
                  Top K (1–10)
                </label>
                <input
                  type="number"
                  min={1}
                  max={10}
                  value={cfg.knowledgeTopK ?? 4}
                  onChange={(e) => updateConfig({ knowledgeTopK: Number(e.target.value) })}
                  className="w-full h-8 rounded-lg border border-[var(--line-mid)] bg-[var(--field)] px-2 font-mono text-xs text-[var(--ink)]"
                />
              </div>
            </div>
          </div>
        );
      })()}

      {/* LOGIC: HUMAN APPROVAL GATE */}
      {node.kind === "logic_approval" && (
        <div className="space-y-2 rounded-xl border border-amber-500/30 bg-amber-500/[0.06] p-2.5">
          <div className="flex items-center gap-1.5 font-mono text-[9.5px] font-extrabold uppercase tracking-wider text-amber-700 dark:text-amber-300">
            <ShieldCheck className="h-3.5 w-3.5" />
            Human-in-the-Loop Gate
          </div>
          <div>
            <label className="block text-[11px] font-bold text-[var(--ink-2)] mb-1">
              Approval Checkpoint Title
            </label>
            <input
              value={cfg.approvalTitle ?? "Approve Action Before Continuing"}
              onChange={(e) => updateConfig({ approvalTitle: e.target.value })}
              className="w-full h-8 rounded-lg border border-[var(--line-mid)] bg-[var(--field)] px-2 text-xs text-[var(--ink)]"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold text-[var(--ink-2)] mb-1">
              Reviewer Prompt / Context Message
            </label>
            <textarea
              rows={3}
              value={cfg.approvalMessage ?? ""}
              onChange={(e) => updateConfig({ approvalMessage: e.target.value })}
              placeholder="Review {{agent_1.output.text}} before sending email..."
              className="w-full rounded-lg border border-[var(--line-mid)] bg-[var(--field)] p-2 text-xs text-[var(--ink)]"
            />
          </div>
          <p className="text-[10.5px] text-[var(--ink-3)]">
            Pauses the run at this step so a teammate can click <strong>Approve &amp; Continue</strong> or <strong>Reject</strong> in Logs or Executions.
          </p>
        </div>
      )}

      {/* LOGIC: IF */}
      {node.kind === "logic_if" && (
        <div className="space-y-2">
          <div>
            <label className="block text-[11px] font-bold text-[var(--ink-2)] mb-1">
              Value 1 (Expression)
            </label>
            <input
              value={cfg.conditionLeft ?? ""}
              onChange={(e) => updateConfig({ conditionLeft: e.target.value })}
              className="w-full h-8 rounded-lg border border-[var(--line-mid)] bg-[var(--field)] px-2 font-mono text-[11px] text-[var(--ink)]"
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-[11px] font-bold text-[var(--ink-2)] mb-1">
                Operator
              </label>
              <select
                value={cfg.conditionOp ?? "equals"}
                onChange={(e) =>
                  updateConfig({ conditionOp: e.target.value as WorkflowNodeConfig["conditionOp"] })
                }
                className="w-full h-8 rounded-lg border border-[var(--line-mid)] bg-[var(--field)] px-2 text-xs text-[var(--ink)]"
              >
                <option value="equals">equals</option>
                <option value="not_equals">not equals</option>
                <option value="contains">contains</option>
                <option value="gt">greater than</option>
                <option value="lt">less than</option>
                <option value="exists">exists</option>
                <option value="is_empty">is empty</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-bold text-[var(--ink-2)] mb-1">
                Value 2
              </label>
              <input
                value={cfg.conditionRight ?? ""}
                onChange={(e) => updateConfig({ conditionRight: e.target.value })}
                className="w-full h-8 rounded-lg border border-[var(--line-mid)] bg-[var(--field)] px-2 font-mono text-[11px] text-[var(--ink)]"
              />
            </div>
          </div>
        </div>
      )}

      {/* LOGIC: SWITCH */}
      {node.kind === "logic_switch" && (
        <div className="space-y-2">
          <div>
            <label className="block text-[11px] font-bold text-[var(--ink-2)] mb-1">
              Routing Expression
            </label>
            <input
              value={cfg.switchExpression ?? ""}
              onChange={(e) => updateConfig({ switchExpression: e.target.value })}
              className="w-full h-8 rounded-lg border border-[var(--line-mid)] bg-[var(--field)] px-2 font-mono text-[11px] text-[var(--ink)]"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold text-[var(--ink-2)] mb-1">
              Output Routes (comma separated)
            </label>
            <input
              value={(cfg.switchCases ?? []).join(", ")}
              onChange={(e) =>
                updateConfig({
                  switchCases: e.target.value
                    .split(",")
                    .map((s) => s.trim())
                    .filter(Boolean),
                })
              }
              className="w-full h-8 rounded-lg border border-[var(--line-mid)] bg-[var(--field)] px-2 font-mono text-[11px] text-[var(--ink)]"
            />
          </div>
        </div>
      )}

      {/* LOGIC: DELAY */}
      {node.kind === "logic_delay" && (
        <div>
          <label className="block text-[11px] font-bold text-[var(--ink-2)] mb-1">
            Delay Duration (ms, max 5000)
          </label>
          <input
            type="number"
            min={0}
            max={5000}
            value={cfg.delayMs ?? 500}
            onChange={(e) => updateConfig({ delayMs: Number(e.target.value) })}
            className="w-full h-8 rounded-lg border border-[var(--line-mid)] bg-[var(--field)] px-2 font-mono text-xs text-[var(--ink)]"
          />
        </div>
      )}

      {/* LOGIC: CODE SCRIPT */}
      {node.kind === "logic_code" && (
        <div className="space-y-1.5">
          <label className="block text-[11px] font-bold text-[var(--ink-2)]">
            JavaScript Transform (uses $input, $trigger, returns JSON)
          </label>
          <textarea
            rows={6}
            value={cfg.codeScript ?? "return { ...$input };"}
            onChange={(e) => updateConfig({ codeScript: e.target.value })}
            className="w-full rounded-lg border border-slate-800 bg-[#0F172A] p-2 font-mono text-[11px] text-emerald-300 whitespace-pre-wrap break-words [overflow-wrap:anywhere]"
          />
        </div>
      )}

      {/* LOGIC: LOOP OVER ITEMS */}
      {node.kind === "logic_loop" && (
        <div className="grid grid-cols-3 gap-2">
          <div className="col-span-2">
            <label className="block text-[11px] font-bold text-[var(--ink-2)] mb-1">
              Array Expression
            </label>
            <input
              value={cfg.loopItemsExpr ?? "{{trigger.items}}"}
              onChange={(e) => updateConfig({ loopItemsExpr: e.target.value })}
              className="w-full h-8 rounded-lg border border-[var(--line-mid)] bg-[var(--field)] px-2 font-mono text-[11px]"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold text-[var(--ink-2)] mb-1">
              Max (≤25)
            </label>
            <input
              type="number"
              min={1}
              max={25}
              value={cfg.loopMaxItems ?? 10}
              onChange={(e) => updateConfig({ loopMaxItems: Number(e.target.value) })}
              className="w-full h-8 rounded-lg border border-[var(--line-mid)] bg-[var(--field)] px-2 font-mono text-xs"
            />
          </div>
        </div>
      )}

      {/* LOGIC: MERGE */}
      {node.kind === "logic_merge" && (
        <div>
          <label className="block text-[11px] font-bold text-[var(--ink-2)] mb-1">
            Merge Mode
          </label>
          <select
            value={cfg.mergeMode ?? "combine"}
            onChange={(e) =>
              updateConfig({ mergeMode: e.target.value as "combine" | "append" })
            }
            className="w-full h-8 rounded-lg border border-[var(--line-mid)] bg-[var(--field)] px-2 text-xs text-[var(--ink)]"
          >
            <option value="combine">Combine Objects</option>
            <option value="append">Append Array Items</option>
          </select>
        </div>
      )}

      {/* LOGIC: TRANSFORM OR ACTION: OUTPUT */}
      {(node.kind === "logic_transform" || node.kind === "action_output") && (
        <div>
          <label className="block text-[11px] font-bold text-[var(--ink-2)] mb-1">
            JSON Output Mapping
          </label>
          <textarea
            rows={5}
            value={
              node.kind === "logic_transform"
                ? cfg.transformTemplateJson ?? "{}"
                : cfg.outputTemplateJson ?? "{}"
            }
            onChange={(e) =>
              updateConfig(
                node.kind === "logic_transform"
                  ? { transformTemplateJson: e.target.value }
                  : { outputTemplateJson: e.target.value }
              )
            }
            className="w-full rounded-lg border border-[var(--line-mid)] bg-[var(--field)] p-2 font-mono text-[11px] text-[var(--ink)] whitespace-pre-wrap break-words [overflow-wrap:anywhere]"
          />
        </div>
      )}

      {/* ACTION: HTTP & REST CONNECTOR */}
      {(node.kind === "action_http" || node.kind === "action_connector") && (
        <div className="space-y-2">
          {node.kind === "action_connector" && (
            <div>
              <label className="block text-[11px] font-bold text-[var(--ink-2)] mb-1">
                Connector Preset
              </label>
              <select
                value={cfg.connectorPreset ?? "team_chat_webhook"}
                onChange={(e) =>
                  updateConfig({
                    connectorPreset: e.target.value as WorkflowNodeConfig["connectorPreset"],
                  })
                }
                className="w-full h-8 rounded-lg border border-[var(--line-mid)] bg-[var(--field)] px-2 text-xs text-[var(--ink)]"
              >
                <option value="team_chat_webhook">Team Messaging Webhook</option>
                <option value="rest_table_row">REST Table / Spreadsheet API</option>
                <option value="issue_tracker_rest">Issue Tracker REST API</option>
                <option value="crm_lead_api">CRM / Lead Webhook API</option>
              </select>
            </div>
          )}
          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="block text-[11px] font-bold text-[var(--ink-2)] mb-1">
                Method
              </label>
              <select
                value={cfg.httpMethod ?? "GET"}
                onChange={(e) =>
                  updateConfig({
                    httpMethod: e.target.value as WorkflowNodeConfig["httpMethod"],
                  })
                }
                className="w-full h-8 rounded-lg border border-[var(--line-mid)] bg-[var(--field)] px-2 text-xs text-[var(--ink)]"
              >
                <option value="GET">GET</option>
                <option value="POST">POST</option>
                <option value="PUT">PUT</option>
                <option value="DELETE">DELETE</option>
              </select>
            </div>
            <div className="col-span-2">
              <label className="block text-[11px] font-bold text-[var(--ink-2)] mb-1">
                Public HTTPS URL
              </label>
              <input
                value={cfg.httpUrl ?? ""}
                onChange={(e) => updateConfig({ httpUrl: e.target.value })}
                placeholder="https://api.example.com/hook"
                className="w-full h-8 rounded-lg border border-[var(--line-mid)] bg-[var(--field)] px-2 font-mono text-[11px] text-[var(--ink)]"
              />
            </div>
          </div>
          <div>
            <div className="flex items-center justify-between gap-2 mb-1">
              <label className="text-[11px] font-bold text-[var(--ink-2)]">
                Vault Auth (Bearer / OAuth2)
              </label>
              <button
                type="button"
                onClick={onOpenVault}
                className="text-[10.5px] font-bold text-[#4F46E5] hover:underline cursor-pointer"
              >
                + Vault
              </button>
            </div>
            <select
              value={cfg.httpCredentialId ?? ""}
              onChange={(e) => updateConfig({ httpCredentialId: e.target.value || undefined })}
              className="w-full h-8 rounded-lg border border-[var(--line-mid)] bg-[var(--field)] px-2 text-xs text-[var(--ink)]"
            >
              <option value="">None (Use JSON Headers below)</option>
              {credentials.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.maskedHint})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-bold text-[var(--ink-2)] mb-1">
              JSON Body Template
            </label>
            <textarea
              rows={4}
              value={cfg.httpBodyJson ?? "{}"}
              onChange={(e) => updateConfig({ httpBodyJson: e.target.value })}
              className="w-full rounded-lg border border-[var(--line-mid)] bg-[var(--field)] p-2 font-mono text-[11px] text-[var(--ink)] whitespace-pre-wrap break-words [overflow-wrap:anywhere]"
            />
          </div>
        </div>
      )}

      {/* ACTION: EMAIL */}
      {node.kind === "action_email" && (
        <div className="space-y-2">
          <div>
            <label className="block text-[11px] font-bold text-[var(--ink-2)] mb-1">
              Recipient Email
            </label>
            <input
              value={cfg.emailTo ?? ""}
              onChange={(e) => updateConfig({ emailTo: e.target.value })}
              placeholder="{{trigger.body.email}}"
              className="w-full h-8 rounded-lg border border-[var(--line-mid)] bg-[var(--field)] px-2 font-mono text-[11px]"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold text-[var(--ink-2)] mb-1">
              Subject
            </label>
            <input
              value={cfg.emailSubject ?? ""}
              onChange={(e) => updateConfig({ emailSubject: e.target.value })}
              className="w-full h-8 rounded-lg border border-[var(--line-mid)] bg-[var(--field)] px-2 text-xs"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold text-[var(--ink-2)] mb-1">
              Email Body Template
            </label>
            <textarea
              rows={4}
              value={cfg.emailBody ?? ""}
              onChange={(e) => updateConfig({ emailBody: e.target.value })}
              className="w-full rounded-lg border border-[var(--line-mid)] bg-[var(--field)] p-2 font-mono text-[11px] whitespace-pre-wrap break-words [overflow-wrap:anywhere]"
            />
          </div>
        </div>
      )}

      {/* ACTION: SUB-WORKFLOW */}
      {node.kind === "action_subworkflow" && (
        <div className="space-y-2">
          <div>
            <label className="block text-[11px] font-bold text-[var(--ink-2)] mb-1">
              Target Workflow in Workspace
            </label>
            <select
              value={cfg.subWorkflowId ?? ""}
              onChange={(e) => updateConfig({ subWorkflowId: e.target.value })}
              className="w-full h-8 rounded-lg border border-[var(--line-mid)] bg-[var(--field)] px-2 text-xs text-[var(--ink)]"
            >
              <option value="">Select target workflow...</option>
              {workflows.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.name} ({w.status})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-bold text-[var(--ink-2)] mb-1">
              Forwarded JSON Payload
            </label>
            <textarea
              rows={4}
              value={cfg.subWorkflowPayloadJson ?? "{}"}
              onChange={(e) => updateConfig({ subWorkflowPayloadJson: e.target.value })}
              className="w-full rounded-lg border border-[var(--line-mid)] bg-[var(--field)] p-2 font-mono text-[11px] whitespace-pre-wrap break-words [overflow-wrap:anywhere]"
            />
          </div>
        </div>
      )}

      {/* ACTION: ROLELOOP */}
      {node.kind === "action_roleloop" && (
        <div className="space-y-2">
          <div>
            <label className="block text-[11px] font-bold text-[var(--ink-2)] mb-1">
              Workspace Action
            </label>
            <select
              value={cfg.roleloopAction ?? "save_note"}
              onChange={(e) =>
                updateConfig({
                  roleloopAction: e.target.value as WorkflowNodeConfig["roleloopAction"],
                })
              }
              className="w-full h-8 rounded-lg border border-[var(--line-mid)] bg-[var(--field)] px-2 text-xs text-[var(--ink)]"
            >
              <option value="save_note">Save Workspace Note</option>
              <option value="log_audit">Log SDLC Audit Entry</option>
              <option value="award_xp">Checkpoint Milestone</option>
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-bold text-[var(--ink-2)] mb-1">
              Payload Template
            </label>
            <textarea
              rows={3}
              value={cfg.roleloopPayload ?? ""}
              onChange={(e) => updateConfig({ roleloopPayload: e.target.value })}
              className="w-full rounded-lg border border-[var(--line-mid)] bg-[var(--field)] p-2 font-mono text-[11px] text-[var(--ink)] whitespace-pre-wrap break-words [overflow-wrap:anywhere]"
            />
          </div>
        </div>
      )}
    </div>
  );

  const renderSettingsForm = () => (
    <div className="space-y-3 text-xs">
      <label className="flex items-center justify-between gap-2 rounded-lg border border-[var(--line-soft)] bg-[var(--paper-2)] px-2.5 py-2 cursor-pointer">
        <span className="font-bold text-[var(--ink)]">Always Output Data</span>
        <input
          type="checkbox"
          checked={Boolean(settings.alwaysOutputData)}
          onChange={(e) => updateSettings({ alwaysOutputData: e.target.checked })}
          className="accent-[#4F46E5]"
        />
      </label>

      <label className="flex items-center justify-between gap-2 rounded-lg border border-[var(--line-soft)] bg-[var(--paper-2)] px-2.5 py-2 cursor-pointer">
        <span className="font-bold text-[var(--ink)]">Execute Once</span>
        <input
          type="checkbox"
          checked={Boolean(settings.executeOnce)}
          onChange={(e) => updateSettings({ executeOnce: e.target.checked })}
          className="accent-[#4F46E5]"
        />
      </label>

      <div className="rounded-lg border border-[var(--line-soft)] bg-[var(--paper-2)] p-2.5 space-y-2">
        <label className="flex items-center justify-between gap-2 cursor-pointer">
          <span className="font-bold text-[var(--ink)]">Retry On Fail</span>
          <input
            type="checkbox"
            checked={Boolean(settings.retryOnFail)}
            onChange={(e) => updateSettings({ retryOnFail: e.target.checked })}
            className="accent-[#4F46E5]"
          />
        </label>
        {settings.retryOnFail && (
          <div className="grid grid-cols-2 gap-2 pt-1">
            <div>
              <label className="block text-[10.5px] font-bold text-[var(--ink-3)] mb-1">
                Max Tries (1–5)
              </label>
              <input
                type="number"
                min={1}
                max={5}
                value={settings.maxTries ?? 2}
                onChange={(e) => updateSettings({ maxTries: Number(e.target.value) })}
                className="w-full h-7 rounded border border-[var(--line-mid)] bg-[var(--field)] px-2 font-mono text-xs"
              />
            </div>
            <div>
              <label className="block text-[10.5px] font-bold text-[var(--ink-3)] mb-1">
                Wait (ms)
              </label>
              <input
                type="number"
                min={0}
                max={1000}
                value={settings.waitBetweenTriesMs ?? 150}
                onChange={(e) => updateSettings({ waitBetweenTriesMs: Number(e.target.value) })}
                className="w-full h-7 rounded border border-[var(--line-mid)] bg-[var(--field)] px-2 font-mono text-xs"
              />
            </div>
          </div>
        )}
      </div>

      <div>
        <label className="block text-[11px] font-bold text-[var(--ink-2)] mb-1">
          On Error Behavior
        </label>
        <select
          value={settings.onError ?? "stop"}
          onChange={(e) =>
            updateSettings({ onError: e.target.value as WorkflowNodeRuntimeSettings["onError"] })
          }
          className="w-full h-8 rounded-lg border border-[var(--line-mid)] bg-[var(--field)] px-2 text-xs text-[var(--ink)]"
        >
          <option value="stop">Stop Workflow</option>
          <option value="continue">Continue Workflow (Pass Error JSON)</option>
          <option value="error_output">Continue via False / Error Output</option>
        </select>
      </div>

      <div className="space-y-1.5">
        <label className="block text-[11px] font-bold text-[var(--ink-2)]">
          Node Logo / Service Icon (Free Brand Badges)
        </label>
        <div className="grid grid-cols-4 sm:grid-cols-6 gap-1.5">
          {WORKFLOW_ICON_CHOICES.map((opt) => {
            const active = (cfg.brandIcon ?? "auto") === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => updateConfig({ brandIcon: opt.id === "auto" ? undefined : opt.id })}
                className={`flex flex-col items-center gap-1 rounded-lg border p-1.5 text-[9.5px] font-bold cursor-pointer transition-colors ${
                  active
                    ? "border-[#4F46E5] bg-[#4F46E5]/10 text-[#4F46E5]"
                    : "border-[var(--line-soft)] bg-[var(--paper-2)] text-[var(--ink-2)] hover:border-[var(--line-mid)]"
                }`}
              >
                <WorkflowNodeLogo
                  kind={node.kind}
                  label={opt.id === "auto" ? node.label : opt.label}
                  config={
                    opt.id === "auto"
                      ? { ...cfg, brandIcon: undefined }
                      : { ...cfg, brandIcon: opt.id as WorkflowBrandIconId }
                  }
                  size="sm"
                />
                <span className="truncate w-full text-center">{opt.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="space-y-1.5">
        <label className="block text-[11px] font-bold text-[var(--ink-2)]">
          Node Note
        </label>
        <textarea
          rows={2}
          value={settings.note ?? ""}
          onChange={(e) => updateSettings({ note: e.target.value })}
          placeholder="Explain what this step does for teammates..."
          className="w-full rounded-lg border border-[var(--line-mid)] bg-[var(--field)] p-2 text-xs text-[var(--ink)]"
        />
        <label className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[var(--ink)] cursor-pointer">
          <input
            type="checkbox"
            checked={Boolean(settings.displayNoteInFlow)}
            onChange={(e) => updateSettings({ displayNoteInFlow: e.target.checked })}
            className="accent-[#4F46E5]"
          />
          Display note as card subtitle in canvas
        </label>
      </div>
    </div>
  );

  // Drawer Quick Mode (compact right sidebar + button to launch full 3-pane modal)
  if (layoutMode === "drawer") {
    return (
      <div className="p-3.5 space-y-3 text-xs">
        <div className="flex items-center justify-between gap-2 pb-2 border-b border-[var(--line-soft)]">
          <div className="min-w-0 flex-1">
            <label className="block font-mono text-[9.5px] font-extrabold uppercase tracking-wider text-[var(--ink-3)] mb-1">
              Node ({node.id})
            </label>
            <div className="flex items-center gap-2">
              <WorkflowNodeLogo kind={node.kind} label={node.label} config={cfg} size="md" />
              <input
                value={node.label}
                onChange={(e) => onChangeNode(node.id, { label: e.target.value })}
                className="flex-1 min-w-0 h-8 rounded-lg border border-[var(--line-mid)] bg-[var(--field)] px-2.5 text-xs font-bold text-[var(--ink)]"
              />
            </div>
          </div>
          {onOpenModal && (
            <button
              type="button"
              onClick={onOpenModal}
              title="Open 3-Pane Node Editor"
              aria-label="Open 3-Pane Node Editor"
              className="btn press !h-8 !px-2 text-[#4F46E5] mt-4 shrink-0"
            >
              <Maximize2 className="h-3.5 w-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={() => onDeleteNode(node.id)}
            title="Delete node"
            aria-label="Delete selected node"
            className="btn press !h-8 !px-2 text-rose-600 mt-4 shrink-0"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* Quick Action Row */}
        <div className="flex flex-wrap items-center gap-1.5">
          {onExecuteStep && (
            <button
              type="button"
              disabled={runningStep}
              onClick={() => void onExecuteStep(node.id)}
              className="btn btn-primary press !h-7 !px-2.5 text-[11px]"
            >
              <Play className="h-3 w-3" />
              {runningStep ? "Running..." : "Execute step"}
            </button>
          )}
          <button
            type="button"
            onClick={() => onChangeNode(node.id, { disabled: !node.disabled })}
            className={`btn press !h-7 !px-2 text-[11px] ${
              node.disabled ? "text-amber-600 border-amber-400" : ""
            }`}
          >
            <Power className="h-3 w-3" />
            {node.disabled ? "Enable" : "Mute"}
          </button>
          {onOpenModal && (
            <button
              type="button"
              onClick={onOpenModal}
              className="btn press !h-7 !px-2 text-[11px] text-[#4F46E5]"
            >
              Input / Output View
            </button>
          )}
        </div>

        {/* Parameters | Settings segmented switch */}
        <div className="grid grid-cols-2 rounded-lg border border-[var(--line-soft)] bg-[var(--paper-2)] p-0.5">
          <button
            type="button"
            onClick={() => setCenterTab("parameters")}
            className={`rounded-md py-1 text-[11px] font-extrabold cursor-pointer ${
              centerTab === "parameters" ? "bg-[var(--surface)] text-[var(--ink)] shadow-xs" : "text-[var(--ink-3)]"
            }`}
          >
            Parameters
          </button>
          <button
            type="button"
            onClick={() => setCenterTab("settings")}
            className={`rounded-md py-1 text-[11px] font-extrabold cursor-pointer ${
              centerTab === "settings" ? "bg-[var(--surface)] text-[var(--ink)] shadow-xs" : "text-[var(--ink-3)]"
            }`}
          >
            Settings
          </button>
        </div>

        {centerTab === "parameters" ? renderParametersForm() : renderSettingsForm()}

        {latestStepLog && (
          <div className="pt-2 border-t border-[var(--line-soft)] space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1 font-mono text-[10px] font-black uppercase tracking-wider text-[var(--ink)]">
                <Sparkles className="h-3 w-3 text-[#4F46E5]" />
                Last Step Output ({latestStepLog.status})
              </span>
              <span className="font-mono text-[10px] text-[var(--ink-3)]">
                {latestStepLog.durationMs}ms
              </span>
            </div>
            <pre className="rounded-xl border border-slate-800 bg-[#0F172A] p-2.5 font-mono text-[10.5px] text-emerald-300 overflow-x-hidden whitespace-pre-wrap break-words [overflow-wrap:anywhere] max-h-44">
              {JSON.stringify(currentOutputData, null, 2)}
            </pre>
          </div>
        )}
      </div>
    );
  }

  // Full 3-Pane Node Editor Modal (INPUT | Parameters & Settings | OUTPUT)
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Node Editor: ${node.label}`}
      className="fixed inset-0 z-[85] flex items-center justify-center bg-black/55 backdrop-blur-sm p-2 sm:p-4 overscroll-contain"
      onClick={(e) => {
        if (e.target === e.currentTarget) onCloseModal?.();
      }}
    >
      <div className="w-full max-w-6xl h-[90dvh] rounded-2xl border border-[var(--line-mid)] bg-[var(--surface)] shadow-2xl flex flex-col overflow-hidden">
        {/* Modal Top Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 border-b border-[var(--line-soft)] bg-[var(--paper-2)] shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <WorkflowNodeLogo kind={node.kind} label={node.label} config={cfg} size="md" />
            <input
              aria-label="Edit node title"
              value={node.label}
              onChange={(e) => onChangeNode(node.id, { label: e.target.value })}
              className="h-8 rounded-lg border border-[var(--line-mid)] bg-[var(--field)] px-2.5 text-sm font-extrabold text-[var(--ink)] max-w-[230px]"
            />
            <span className="rounded-md bg-[var(--surface)] border border-[var(--line-soft)] px-2 py-0.5 font-mono text-[10px] font-bold uppercase text-[var(--ink-3)]">
              {node.kind}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {onExecuteStep && (
              <button
                type="button"
                disabled={runningStep}
                onClick={() => void onExecuteStep(node.id)}
                className="btn btn-primary press !h-8 !px-3 text-xs"
              >
                <Play className="h-3.5 w-3.5" />
                {runningStep ? "Executing..." : "Execute step"}
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                if (isPinned) {
                  onChangeNode(node.id, { pinnedDataJson: undefined });
                } else {
                  const seed = latestStepLog?.output ?? { pinned: true, node: node.id };
                  onChangeNode(node.id, { pinnedDataJson: JSON.stringify(seed, null, 2) });
                }
              }}
              className={`btn press !h-8 !px-2.5 text-xs ${
                isPinned ? "border-amber-400 text-amber-700 dark:text-amber-300 bg-amber-500/10" : ""
              }`}
            >
              {isPinned ? <PinOff className="h-3.5 w-3.5" /> : <Pin className="h-3.5 w-3.5" />}
              {isPinned ? "Unpin Data" : "Pin Data"}
            </button>
            <button
              type="button"
              onClick={() => onChangeNode(node.id, { disabled: !node.disabled })}
              className="btn press !h-8 !px-2.5 text-xs"
            >
              <Power className="h-3.5 w-3.5" />
              {node.disabled ? "Enable" : "Mute"}
            </button>
            <button
              type="button"
              onClick={onCloseModal}
              aria-label="Close node editor"
              className="btn press !h-8 !w-8 !p-0"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Mobile 3-pane switcher */}
        <div className="grid grid-cols-3 gap-1 p-1.5 border-b border-[var(--line-soft)] bg-[var(--paper-2)] lg:hidden shrink-0">
          {!isTrigger && (
            <button
              type="button"
              onClick={() => setMobileModalPane("input")}
              className={`rounded-lg py-1 text-[11px] font-extrabold ${
                mobileModalPane === "input" ? "bg-[#4F46E5] text-white" : "text-[var(--ink-2)]"
              }`}
            >
              Input
            </button>
          )}
          <button
            type="button"
            onClick={() => setMobileModalPane("params")}
            className={`${isTrigger ? "col-span-2" : ""} rounded-lg py-1 text-[11px] font-extrabold ${
              mobileModalPane === "params" ? "bg-[#4F46E5] text-white" : "text-[var(--ink-2)]"
            }`}
          >
            Parameters
          </button>
          <button
            type="button"
            onClick={() => setMobileModalPane("output")}
            className={`rounded-lg py-1 text-[11px] font-extrabold ${
              mobileModalPane === "output" ? "bg-[#4F46E5] text-white" : "text-[var(--ink-2)]"
            }`}
          >
            Output
          </button>
        </div>

        {/* 3-Column Body */}
        <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 overflow-hidden">
          {/* LEFT: INPUT (omitted on Trigger nodes) */}
          {!isTrigger && (
            <div
              className={`${
                mobileModalPane === "input" ? "flex" : "hidden lg:flex"
              } lg:col-span-3 flex-col border-r border-[var(--line-soft)] min-h-0 bg-[var(--paper-2)]/50`}
            >
              <div className="p-2.5 border-b border-[var(--line-soft)] flex items-center justify-between gap-2 shrink-0">
                <span className="font-mono text-[10px] font-black uppercase tracking-wider text-[var(--ink)]">
                  INPUT
                </span>
                <div className="flex rounded-md border border-[var(--line-mid)] bg-[var(--surface)] p-0.5 text-[10px] font-bold">
                  {(["schema", "table", "json"] as const).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setInputMode(m)}
                      className={`px-1.5 py-0.5 rounded capitalize cursor-pointer ${
                        inputMode === m ? "bg-[#4F46E5] text-white" : "text-[var(--ink-3)]"
                      }`}
                    >
                      {m}
                    </button>
                  ))}
                </div>
              </div>
              <div className="p-2.5 border-b border-[var(--line-soft)] shrink-0">
                <select
                  aria-label="Inspect upstream node input"
                  value={selectedInputNodeId}
                  onChange={(e) => setSelectedInputNodeId(e.target.value)}
                  className="w-full h-7 rounded border border-[var(--line-mid)] bg-[var(--field)] px-2 text-[11px] font-bold text-[var(--ink)]"
                >
                  <option value="__trigger">Trigger Payload</option>
                  {upstreamNodes.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.label} ({u.id})
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex-1 overflow-y-auto p-2.5">
                <DataJsonTableSchemaView
                  data={activeInputData}
                  mode={inputMode}
                  prefixForExpr={
                    selectedInputNodeId === "__trigger"
                      ? "trigger"
                      : `${selectedInputNodeId}.output`
                  }
                  onCopyExpr={copyToken}
                />
              </div>
            </div>
          )}

          {/* CENTER: PARAMETERS & SETTINGS */}
          <div
            className={`${
              mobileModalPane === "params" ? "flex" : "hidden lg:flex"
            } ${
              isTrigger ? "lg:col-span-6" : "lg:col-span-5"
            } flex-col border-r border-[var(--line-soft)] min-h-0`}
          >
            <div className="px-3 pt-2 border-b border-[var(--line-soft)] flex items-center gap-4 shrink-0">
              <button
                type="button"
                onClick={() => setCenterTab("parameters")}
                className={`pb-2 text-xs font-extrabold border-b-2 transition-colors cursor-pointer ${
                  centerTab === "parameters"
                    ? "border-[#4F46E5] text-[#4F46E5]"
                    : "border-transparent text-[var(--ink-3)]"
                }`}
              >
                Parameters
              </button>
              <button
                type="button"
                onClick={() => setCenterTab("settings")}
                className={`pb-2 text-xs font-extrabold border-b-2 inline-flex items-center gap-1 transition-colors cursor-pointer ${
                  centerTab === "settings"
                    ? "border-[#4F46E5] text-[#4F46E5]"
                    : "border-transparent text-[var(--ink-3)]"
                }`}
              >
                <Settings2 className="h-3.5 w-3.5" />
                Settings
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-3.5">
              {centerTab === "parameters" ? renderParametersForm() : renderSettingsForm()}
            </div>
          </div>

          {/* RIGHT: OUTPUT (Schema / Table / JSON + Mock Pinning) */}
          <div
            className={`${
              mobileModalPane === "output" ? "flex" : "hidden lg:flex"
            } ${
              isTrigger ? "lg:col-span-6" : "lg:col-span-4"
            } flex-col min-h-0 bg-[var(--paper-2)]/50`}
          >
            <div className="p-2.5 border-b border-[var(--line-soft)] flex items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-2">
                <span className="font-mono text-[10px] font-black uppercase tracking-wider text-[var(--ink)]">
                  OUTPUT
                </span>
                {currentOutputData !== null && (
                  <span className="rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 px-1.5 py-0.5 font-mono text-[9.5px] font-bold">
                    1 item{latestStepLog ? ` · ${latestStepLog.durationMs}ms` : ""}
                  </span>
                )}
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    if (!editingOutput) {
                      setDraftPinText(
                        JSON.stringify(
                          currentOutputData ?? { sample: "pinned output" },
                          null,
                          2
                        )
                      );
                    }
                    setEditingOutput((v) => !v);
                  }}
                  className="text-[10.5px] font-bold text-[#4F46E5] hover:underline cursor-pointer"
                >
                  {editingOutput ? "Cancel" : "Mock JSON"}
                </button>
                <div className="flex rounded-md border border-[var(--line-mid)] bg-[var(--surface)] p-0.5 text-[10px] font-bold">
                  {(["schema", "table", "json"] as const).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setOutputMode(m)}
                      className={`px-1.5 py-0.5 rounded capitalize cursor-pointer ${
                        outputMode === m ? "bg-[#4F46E5] text-white" : "text-[var(--ink-3)]"
                      }`}
                    >
                      {m}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {isPinned && (
              <div className="px-3 py-1.5 bg-amber-500/15 border-b border-amber-500/30 flex items-center justify-between gap-2 text-[11px] font-bold text-amber-800 dark:text-amber-200 shrink-0">
                <span className="inline-flex items-center gap-1">
                  <Pin className="h-3 w-3" />
                  This output data is pinned
                </span>
                <button
                  type="button"
                  onClick={() => onChangeNode(node.id, { pinnedDataJson: undefined })}
                  className="underline cursor-pointer"
                >
                  Unpin
                </button>
              </div>
            )}

            <div className="flex-1 overflow-y-auto p-2.5 space-y-2">
              {editingOutput ? (
                <div className="space-y-2">
                  <textarea
                    rows={12}
                    value={draftPinText}
                    onChange={(e) => setDraftPinText(e.target.value)}
                    className="w-full rounded-xl border border-[var(--line-mid)] bg-[var(--field)] p-2.5 font-mono text-[11px] text-[var(--ink)] whitespace-pre-wrap break-words [overflow-wrap:anywhere]"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      onChangeNode(node.id, { pinnedDataJson: draftPinText });
                      setEditingOutput(false);
                    }}
                    className="btn btn-primary press !h-8 !px-3 text-xs"
                  >
                    <Pin className="h-3.5 w-3.5" />
                    Save &amp; Pin Output
                  </button>
                </div>
              ) : (
                <DataJsonTableSchemaView
                  data={currentOutputData}
                  mode={outputMode}
                  prefixForExpr={`${node.id}.output`}
                  onCopyExpr={copyToken}
                />
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
