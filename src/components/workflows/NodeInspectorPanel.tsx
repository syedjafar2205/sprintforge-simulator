"use client";

import React, { useMemo, useState } from "react";
import {
  Check,
  Copy,
  RefreshCw,
  Sliders,
  Sparkles,
  Trash2,
} from "lucide-react";
import { validateCronSchedule } from "../../domain/workflows/expressions";
import type {
  WorkflowCredentialMeta,
  WorkflowGraphNode,
  WorkflowNodeConfig,
  WorkflowStepLogRecord,
  WorkflowWebhookRecord,
} from "../../domain/workflows/types";

export interface NodeInspectorPanelProps {
  node: WorkflowGraphNode | null;
  allNodes: WorkflowGraphNode[];
  credentials: WorkflowCredentialMeta[];
  webhook: WorkflowWebhookRecord | null;
  plainWebhookSecret?: string | null;
  latestStepLog?: WorkflowStepLogRecord | null;
  onChangeNode: (nodeId: string, patch: Partial<WorkflowGraphNode>) => void;
  onDeleteNode: (nodeId: string) => void;
  onRotateWebhook: () => Promise<void>;
  onOpenVault: () => void;
}

export function NodeInspectorPanel({
  node,
  allNodes,
  credentials,
  webhook,
  plainWebhookSecret,
  latestStepLog,
  onChangeNode,
  onDeleteNode,
  onRotateWebhook,
  onOpenVault,
}: NodeInspectorPanelProps) {
  const [copiedUrl, setCopiedUrl] = useState(false);

  const variableChips = useMemo(() => {
    const chips = [
      "{{trigger.message}}",
      "{{trigger.body.email}}",
      "{{input.text}}",
    ];
    for (const n of allNodes) {
      if (node && n.id === node.id) continue;
      if (n.kind === "ai_agent") {
        chips.push(`{{${n.id}.output.text}}`);
        chips.push(`{{${n.id}.output.object.priority}}`);
      } else if (!n.kind.startsWith("trigger_")) {
        chips.push(`{{${n.id}.output}}`);
      }
    }
    return Array.from(new Set(chips)).slice(0, 8);
  }, [allNodes, node]);

  if (!node) {
    return (
      <div className="p-4 text-center space-y-2 text-xs text-[var(--ink-3)]">
        <Sliders className="h-6 w-6 mx-auto text-[#4F46E5]/60" />
        <p className="font-bold text-[var(--ink-2)]">Click any node on the canvas</p>
        <p>Configure triggers, Mastra AI Agent prompts/models, variables, or inspect run logs.</p>
      </div>
    );
  }

  const cfg = node.config ?? {};
  const updateConfig = (patch: Partial<WorkflowNodeConfig>) => {
    onChangeNode(node.id, { config: { ...cfg, ...patch } });
  };

  const cronStatus =
    node.kind === "trigger_cron"
      ? validateCronSchedule(cfg.cronExpression || "0 9 * * 1-5")
      : null;

  const origin =
    typeof window !== "undefined" ? window.location.origin : "https://www.roleloop.in";
  const webhookUrl = webhook
    ? `${origin}/api/webhooks/workflows/${webhook.pathToken}`
    : "";

  return (
    <div className="p-3.5 space-y-3.5 text-xs">
      <div className="flex items-center justify-between gap-2 pb-2 border-b border-[var(--line-soft)]">
        <div className="min-w-0 flex-1">
          <label className="block font-mono text-[9.5px] font-extrabold uppercase tracking-wider text-[var(--ink-3)] mb-1">
            Node Label ({node.id})
          </label>
          <input
            value={node.label}
            onChange={(e) => onChangeNode(node.id, { label: e.target.value })}
            className="w-full h-8 rounded-lg border border-[var(--line-mid)] bg-[var(--field)] px-2.5 text-xs font-bold text-[var(--ink)]"
          />
        </div>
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

      {/* Dynamic Variable Chips */}
      <div className="space-y-1">
        <span className="font-mono text-[9.5px] font-extrabold uppercase tracking-wider text-[var(--ink-3)]">
          Variables (Click to Copy)
        </span>
        <div className="flex flex-wrap gap-1">
          {variableChips.map((chip) => (
            <button
              key={chip}
              type="button"
              onClick={() => {
                if (typeof navigator !== "undefined" && navigator.clipboard) {
                  void navigator.clipboard.writeText(chip);
                }
              }}
              className="rounded-md border border-[#4F46E5]/30 bg-[#4F46E5]/10 px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#4F46E5] dark:text-[#A5B4FC] hover:bg-[#4F46E5]/20 cursor-pointer"
            >
              {chip}
            </button>
          ))}
        </div>
      </div>

      {/* TRIGGER: Manual / Webhook / Event */}
      {(node.kind === "trigger_manual" ||
        node.kind === "trigger_webhook" ||
        node.kind === "trigger_event") && (
        <div className="space-y-2.5">
          {node.kind === "trigger_webhook" && (
            <div className="rounded-xl border border-sky-500/30 bg-sky-500/5 p-2.5 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-[11px] text-[var(--ink)]">
                  Tenant Webhook Endpoint
                </span>
                <button
                  type="button"
                  onClick={() => void onRotateWebhook()}
                  className="inline-flex items-center gap-1 text-[10px] font-bold text-[#4F46E5] cursor-pointer hover:underline"
                >
                  <RefreshCw className="h-3 w-3" />
                  {webhook ? "Rotate" : "Generate"}
                </button>
              </div>
              {webhookUrl ? (
                <div className="flex items-center gap-1.5">
                  <input
                    readOnly
                    value={webhookUrl}
                    className="flex-1 h-7 rounded border border-[var(--line-mid)] bg-[var(--surface)] px-2 font-mono text-[10px] text-[var(--ink)]"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (typeof navigator !== "undefined" && navigator.clipboard) {
                        void navigator.clipboard.writeText(webhookUrl);
                        setCopiedUrl(true);
                        window.setTimeout(() => setCopiedUrl(false), 1500);
                      }
                    }}
                    className="btn press !h-7 !px-2 text-[10px] shrink-0"
                  >
                    {copiedUrl ? <Check className="h-3 w-3 text-emerald-500" /> : <Copy className="h-3 w-3" />}
                  </button>
                </div>
              ) : (
                <p className="text-[10.5px] text-[var(--ink-3)]">
                  Publish workflow &amp; click Generate for a tenant-isolated endpoint.
                </p>
              )}
              {plainWebhookSecret && (
                <p className="font-mono text-[10px] text-amber-700 dark:text-amber-300 break-all">
                  HMAC Secret (save now): {plainWebhookSecret}
                </p>
              )}
            </div>
          )}

          {node.kind === "trigger_event" && (
            <div>
              <label className="block text-[11px] font-bold text-[var(--ink-2)] mb-1">
                RoleLoop Event
              </label>
              <select
                value={cfg.eventName ?? "task_submitted"}
                onChange={(e) =>
                  updateConfig({
                    eventName: e.target.value as NonNullable<WorkflowNodeConfig["eventName"]>,
                  })
                }
                className="w-full h-8 rounded-lg border border-[var(--line-mid)] bg-[var(--field)] px-2 text-xs text-[var(--ink)]"
              >
                <option value="task_submitted">Task Submitted</option>
                <option value="qualifier_completed">Qualifier Completed</option>
                <option value="project_shipped">Project Shipped</option>
              </select>
            </div>
          )}

          <div>
            <label className="block text-[11px] font-bold text-[var(--ink-2)] mb-1">
              Test Input JSON Payload
            </label>
            <textarea
              rows={5}
              value={cfg.samplePayloadJson ?? "{}"}
              onChange={(e) => updateConfig({ samplePayloadJson: e.target.value })}
              className="w-full rounded-lg border border-[var(--line-mid)] bg-[var(--field)] p-2 font-mono text-[11px] text-[var(--ink)]"
            />
          </div>
        </div>
      )}

      {/* TRIGGER: Cron */}
      {node.kind === "trigger_cron" && (
        <div className="space-y-2">
          <label className="block text-[11px] font-bold text-[var(--ink-2)]">
            Cron Expression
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

      {/* AI AGENT (Mastra) */}
      {node.kind === "ai_agent" && (
        <div className="space-y-2.5">
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-[11px] font-bold text-[var(--ink-2)] mb-1">
                Provider
              </label>
              <select
                value={cfg.provider ?? "google"}
                onChange={(e) =>
                  updateConfig({
                    provider: e.target.value as WorkflowNodeConfig["provider"],
                  })
                }
                className="w-full h-8 rounded-lg border border-[var(--line-mid)] bg-[var(--field)] px-2 text-xs text-[var(--ink)]"
              >
                <option value="google">Google Gemini</option>
                <option value="openai">OpenAI / Compat</option>
                <option value="anthropic">Anthropic</option>
                <option value="ollama">Ollama Local</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-bold text-[var(--ink-2)] mb-1">
                Model
              </label>
              <input
                value={cfg.model ?? "gemini-2.5-flash"}
                onChange={(e) => updateConfig({ model: e.target.value })}
                className="w-full h-8 rounded-lg border border-[var(--line-mid)] bg-[var(--field)] px-2 font-mono text-[11px] text-[var(--ink)]"
              />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between gap-2 mb-1">
              <label className="text-[11px] font-bold text-[var(--ink-2)]">
                API Key Credential (BYOK)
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
              <option value="">Free Sandbox Fallback / Platform Env</option>
              {credentials.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.maskedHint})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-bold text-[var(--ink-2)] mb-1">
              System Prompt
            </label>
            <textarea
              rows={3}
              value={cfg.systemPrompt ?? ""}
              onChange={(e) => updateConfig({ systemPrompt: e.target.value })}
              className="w-full rounded-lg border border-[var(--line-mid)] bg-[var(--field)] p-2 text-xs text-[var(--ink)]"
            />
          </div>

          <div>
            <label className="block text-[11px] font-bold text-[var(--ink-2)] mb-1">
              User Message Template
            </label>
            <textarea
              rows={3}
              value={cfg.userPrompt ?? ""}
              onChange={(e) => updateConfig({ userPrompt: e.target.value })}
              className="w-full rounded-lg border border-[var(--line-mid)] bg-[var(--field)] p-2 font-mono text-[11px] text-[var(--ink)]"
            />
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

          <div className="flex flex-wrap gap-3 pt-1">
            <label className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[var(--ink)] cursor-pointer">
              <input
                type="checkbox"
                checked={Boolean(cfg.memoryEnabled)}
                onChange={(e) => updateConfig({ memoryEnabled: e.target.checked })}
                className="accent-[#4F46E5]"
              />
              Memory
            </label>
            <label className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[var(--ink)] cursor-pointer">
              <input
                type="checkbox"
                checked={Boolean(cfg.structuredJson)}
                onChange={(e) => updateConfig({ structuredJson: e.target.checked })}
                className="accent-[#4F46E5]"
              />
              Structured JSON
            </label>
          </div>

          {cfg.structuredJson && (
            <div>
              <label className="block text-[11px] font-bold text-[var(--ink-2)] mb-1">
                JSON Output Schema Hint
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
              Attach Mastra Tools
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
        </div>
      )}

      {/* LOGIC: IF/ELSE */}
      {node.kind === "logic_if" && (
        <div className="space-y-2">
          <div>
            <label className="block text-[11px] font-bold text-[var(--ink-2)] mb-1">
              Left Value Expression
            </label>
            <input
              value={cfg.conditionLeft ?? ""}
              onChange={(e) => updateConfig({ conditionLeft: e.target.value })}
              className="w-full h-8 rounded-lg border border-[var(--line-mid)] bg-[var(--field)] px-2 font-mono text-[11px] text-[var(--ink)]"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold text-[var(--ink-2)] mb-1">
              Operator
            </label>
            <select
              value={cfg.conditionOp ?? "equals"}
              onChange={(e) =>
                updateConfig({
                  conditionOp: e.target.value as WorkflowNodeConfig["conditionOp"],
                })
              }
              className="w-full h-8 rounded-lg border border-[var(--line-mid)] bg-[var(--field)] px-2 text-xs text-[var(--ink)]"
            >
              <option value="equals">Equals</option>
              <option value="not_equals">Not Equals</option>
              <option value="contains">Contains</option>
              <option value="gt">Greater Than (&gt;)</option>
              <option value="lt">Less Than (&lt;)</option>
              <option value="exists">Exists (Non-empty)</option>
              <option value="is_empty">Is Empty</option>
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-bold text-[var(--ink-2)] mb-1">
              Compare Value
            </label>
            <input
              value={cfg.conditionRight ?? ""}
              onChange={(e) => updateConfig({ conditionRight: e.target.value })}
              className="w-full h-8 rounded-lg border border-[var(--line-mid)] bg-[var(--field)] px-2 font-mono text-[11px] text-[var(--ink)]"
            />
          </div>
        </div>
      )}

      {/* LOGIC: SWITCH */}
      {node.kind === "logic_switch" && (
        <div className="space-y-2">
          <div>
            <label className="block text-[11px] font-bold text-[var(--ink-2)] mb-1">
              Expression
            </label>
            <input
              value={cfg.switchExpression ?? ""}
              onChange={(e) => updateConfig({ switchExpression: e.target.value })}
              className="w-full h-8 rounded-lg border border-[var(--line-mid)] bg-[var(--field)] px-2 font-mono text-[11px] text-[var(--ink)]"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold text-[var(--ink-2)] mb-1">
              Cases (comma separated)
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

      {/* LOGIC: TRANSFORM OR ACTION: OUTPUT */}
      {(node.kind === "logic_transform" || node.kind === "action_output") && (
        <div>
          <label className="block text-[11px] font-bold text-[var(--ink-2)] mb-1">
            JSON Template Output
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
            className="w-full rounded-lg border border-[var(--line-mid)] bg-[var(--field)] p-2 font-mono text-[11px] text-[var(--ink)]"
          />
        </div>
      )}

      {/* ACTION: HTTP */}
      {node.kind === "action_http" && (
        <div className="space-y-2">
          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="block text-[11px] font-bold text-[var(--ink-2)] mb-1">
                Method
              </label>
              <select
                value={cfg.httpMethod ?? "POST"}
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
            <label className="block text-[11px] font-bold text-[var(--ink-2)] mb-1">
              JSON Body Template
            </label>
            <textarea
              rows={4}
              value={cfg.httpBodyJson ?? "{}"}
              onChange={(e) => updateConfig({ httpBodyJson: e.target.value })}
              className="w-full rounded-lg border border-[var(--line-mid)] bg-[var(--field)] p-2 font-mono text-[11px] text-[var(--ink)]"
            />
          </div>
        </div>
      )}

      {/* ACTION: ROLELOOP */}
      {node.kind === "action_roleloop" && (
        <div className="space-y-2">
          <div>
            <label className="block text-[11px] font-bold text-[var(--ink-2)] mb-1">
              Action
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
              className="w-full rounded-lg border border-[var(--line-mid)] bg-[var(--field)] p-2 font-mono text-[11px] text-[var(--ink)]"
            />
          </div>
        </div>
      )}

      {/* Latest Step Execution Trace */}
      {latestStepLog && (
        <div className="pt-2 border-t border-[var(--line-soft)] space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1 font-mono text-[10px] font-black uppercase tracking-wider text-[var(--ink)]">
              <Sparkles className="h-3 w-3 text-[#4F46E5]" />
              Last Step Run ({latestStepLog.status})
            </span>
            <span className="font-mono text-[10px] text-[var(--ink-3)]">
              {latestStepLog.durationMs}ms
            </span>
          </div>
          {latestStepLog.errorMessage && (
            <p className="rounded-lg bg-rose-500/10 border border-rose-500/30 p-2 text-[11px] font-bold text-rose-600 dark:text-rose-300">
              {latestStepLog.errorMessage}
            </p>
          )}
          <pre className="rounded-xl border border-slate-800 bg-[#0F172A] p-2.5 font-mono text-[10.5px] text-emerald-300 overflow-x-auto max-h-48">
            {JSON.stringify(
              {
                input: latestStepLog.input,
                output: latestStepLog.output,
                ...(latestStepLog.tokenUsage ? { tokenUsage: latestStepLog.tokenUsage } : {}),
              },
              null,
              2
            )}
          </pre>
        </div>
      )}
    </div>
  );
}
