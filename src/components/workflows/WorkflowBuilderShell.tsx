"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import dagre from "@dagrejs/dagre";
import {
  addEdge,
  Background,
  Controls,
  MiniMap,
  ReactFlow,
  useEdgesState,
  useNodesState,
  type Connection,
  type Edge,
  type Node,
  type NodeTypes,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import {
  CheckCircle2,
  History,
  KeyRound,
  LayoutGrid,
  Loader2,
  Lock,
  Play,
  Plus,
  Save,
  Search,
  Sparkles,
  Workflow,
  X,
  XCircle,
} from "lucide-react";
import type { User } from "../../domain/types";
import { getUserPlanStatus } from "../../domain/plans";
import { WORKFLOW_NODE_PALETTE, type WorkflowPaletteItem } from "../../domain/workflows/templates";
import type {
  WorkflowCredentialMeta,
  WorkflowGraphEdge,
  WorkflowGraphNode,
  WorkflowNodeCategory,
  WorkflowRecord,
  WorkflowRunRecord,
  WorkflowStepLogRecord,
  WorkflowVersionRecord,
  WorkflowWebhookRecord,
} from "../../domain/workflows/types";
import { Button, Card, Mark } from "../roleloop/ui";
import { NodeInspectorPanel } from "./NodeInspectorPanel";
import { WorkflowCanvasNode, type CanvasNodeData } from "./WorkflowCanvasNode";
import { WorkflowVaultModal } from "./WorkflowVaultModal";

const NODE_TYPES: NodeTypes = {
  wfNode: WorkflowCanvasNode,
};

const CATEGORY_GROUPS: Array<{ id: WorkflowNodeCategory; title: string }> = [
  { id: "trigger", title: "Triggers" },
  { id: "agent", title: "AI Agents" },
  { id: "logic", title: "Logic & Data" },
  { id: "action", title: "Actions" },
];

function toReactFlowNodes(
  nodes: WorkflowGraphNode[],
  stepMap: Map<string, WorkflowStepLogRecord>
): Array<Node<CanvasNodeData>> {
  return nodes.map((n) => {
    const step = stepMap.get(n.id);
    return {
      id: n.id,
      type: "wfNode",
      position: n.position,
      data: {
        label: n.label,
        kind: n.kind,
        config: n.config,
        stepStatus: step?.status ?? "idle",
        durationMs: step?.durationMs,
        tokensUsed: step?.tokenUsage?.totalTokens,
        errorMessage: step?.errorMessage,
      },
    };
  });
}

function toReactFlowEdges(edges: WorkflowGraphEdge[]): Edge[] {
  return edges.map((e) => ({
    id: e.id,
    source: e.source,
    target: e.target,
    sourceHandle: e.sourceHandle,
    targetHandle: e.targetHandle,
    label: e.label,
    animated: true,
    style: { stroke: "#4F46E5", strokeWidth: 2 },
  }));
}

function fromReactFlowGraph(
  rfNodes: Array<Node<CanvasNodeData>>,
  rfEdges: Edge[]
): { nodes: WorkflowGraphNode[]; edges: WorkflowGraphEdge[] } {
  return {
    nodes: rfNodes.map((n) => ({
      id: n.id,
      kind: n.data.kind,
      label: n.data.label,
      position: n.position,
      config: n.data.config,
    })),
    edges: rfEdges.map((e) => ({
      id: e.id,
      source: e.source,
      target: e.target,
      ...(e.sourceHandle ? { sourceHandle: e.sourceHandle } : {}),
      ...(e.targetHandle ? { targetHandle: e.targetHandle } : {}),
      ...(typeof e.label === "string" && e.label ? { label: e.label } : {}),
    })),
  };
}

export function WorkflowBuilderShell() {
  const [planChecked, setPlanChecked] = useState(false);
  const [hasProAccess, setHasProAccess] = useState(true);
  const [tenantId, setTenantId] = useState<string>("");

  const [workflows, setWorkflows] = useState<WorkflowRecord[]>([]);
  const [activeWorkflow, setActiveWorkflow] = useState<WorkflowRecord | null>(null);
  const [wfName, setWfName] = useState("");
  const [rfNodes, setRfNodes, onNodesChange] = useNodesState<Node<CanvasNodeData>>([]);
  const [rfEdges, setRfEdges, onEdgesChange] = useEdgesState<Edge>([]);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);

  const [credentials, setCredentials] = useState<WorkflowCredentialMeta[]>([]);
  const [webhook, setWebhook] = useState<WorkflowWebhookRecord | null>(null);
  const [plainWebhookSecret, setPlainWebhookSecret] = useState<string | null>(null);
  const [runs, setRuns] = useState<Array<{ run: WorkflowRunRecord; steps: WorkflowStepLogRecord[] }>>([]);
  const [latestSteps, setLatestSteps] = useState<WorkflowStepLogRecord[]>([]);

  const [paletteQuery, setPaletteQuery] = useState("");
  const [mobilePane, setMobilePane] = useState<"canvas" | "palette" | "inspector">("canvas");
  const [vaultOpen, setVaultOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [running, setRunning] = useState(false);
  const [statusBanner, setStatusBanner] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);

  const stepLogMap = useMemo(() => {
    const m = new Map<string, WorkflowStepLogRecord>();
    for (const s of latestSteps) {
      m.set(s.nodeId, s);
    }
    return m;
  }, [latestSteps]);

  const applyStepStatusesToCanvas = useCallback(
    (steps: WorkflowStepLogRecord[]) => {
      setLatestSteps(steps);
      const map = new Map(steps.map((s) => [s.nodeId, s]));
      setRfNodes((prev) =>
        prev.map((n) => {
          const st = map.get(n.id);
          return {
            ...n,
            data: {
              ...n.data,
              stepStatus: st?.status ?? "idle",
              durationMs: st?.durationMs,
              tokensUsed: st?.tokenUsage?.totalTokens,
              errorMessage: st?.errorMessage,
            },
          };
        })
      );
    },
    []
  );

  const loadWorkflowDetails = useCallback(
    async (workflowId: string) => {
      const [wfRes, runsRes, whRes] = await Promise.all([
        fetch(`/api/workflows/${encodeURIComponent(workflowId)}`, { cache: "no-store" }),
        fetch(`/api/workflows/${encodeURIComponent(workflowId)}/run`, { cache: "no-store" }),
        fetch(`/api/workflows/${encodeURIComponent(workflowId)}/webhook`, { cache: "no-store" }),
      ]);
      if (wfRes.ok) {
        const json = (await wfRes.json()) as {
          workflow: WorkflowRecord;
          version: WorkflowVersionRecord;
        };
        setActiveWorkflow(json.workflow);
        setWfName(json.workflow.name);
        setRfNodes(toReactFlowNodes(json.version.nodes, new Map()));
        setRfEdges(toReactFlowEdges(json.version.edges));
        setSelectedNodeId(json.version.nodes[0]?.id ?? null);
        setLatestSteps([]);
      }
      if (runsRes.ok) {
        const rj = (await runsRes.json()) as {
          runs: Array<{ run: WorkflowRunRecord; steps: WorkflowStepLogRecord[] }>;
        };
        setRuns(rj.runs ?? []);
      }
      if (whRes.ok) {
        const wj = (await whRes.json()) as { webhook: WorkflowWebhookRecord | null };
        setWebhook(wj.webhook ?? null);
        setPlainWebhookSecret(null);
      }
    },
    []
  );

  const refreshCredentials = useCallback(async () => {
    const res = await fetch("/api/workflows/credentials", { cache: "no-store" });
    if (res.ok) {
      const json = (await res.json()) as { credentials: WorkflowCredentialMeta[] };
      setCredentials(json.credentials ?? []);
    }
  }, []);

  useEffect(() => {
    let active = true;
    try {
      const rawUser = localStorage.getItem("roleloop_user");
      const parsedUser = rawUser ? (JSON.parse(rawUser) as User) : null;
      if (parsedUser && parsedUser.userType === "student") {
        const status = getUserPlanStatus(parsedUser);
        if (!status.hasProAccess) {
          setHasProAccess(false);
          setPlanChecked(true);
          setLoading(false);
          return;
        }
      }
    } catch {
      // fallback to API check below
    }

    void Promise.all([
      fetch("/api/workflows", { cache: "no-store" }),
      fetch("/api/workflows/credentials", { cache: "no-store" }),
    ])
      .then(async ([wfRes, credRes]) => {
        if (!active) return;
        if (wfRes.status === 403) {
          setHasProAccess(false);
          setPlanChecked(true);
          setLoading(false);
          return;
        }
        if (wfRes.ok) {
          const json = (await wfRes.json()) as {
            tenantId: string;
            workflows: WorkflowRecord[];
            activeWorkflow: WorkflowRecord | null;
            activeVersion: WorkflowVersionRecord | null;
          };
          setHasProAccess(true);
          setPlanChecked(true);
          setTenantId(json.tenantId);
          setWorkflows(json.workflows ?? []);
          if (json.activeWorkflow && json.activeVersion) {
            setActiveWorkflow(json.activeWorkflow);
            setWfName(json.activeWorkflow.name);
            setRfNodes(toReactFlowNodes(json.activeVersion.nodes, new Map()));
            setRfEdges(toReactFlowEdges(json.activeVersion.edges));
            setSelectedNodeId(json.activeVersion.nodes[0]?.id ?? null);
            void loadWorkflowDetails(json.activeWorkflow.id);
          }
        }
        if (credRes.ok) {
          const cj = (await credRes.json()) as { credentials: WorkflowCredentialMeta[] };
          setCredentials(cj.credentials ?? []);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [loadWorkflowDetails]);

  const onConnect = useCallback(
    (params: Connection) =>
      setRfEdges((eds) =>
        addEdge(
          {
            ...params,
            animated: true,
            style: { stroke: "#4F46E5", strokeWidth: 2 },
            ...(params.sourceHandle
              ? { label: params.sourceHandle.toUpperCase() }
              : {}),
          },
          eds
        )
      ),
    []
  );

  const selectedGraphNode = useMemo<WorkflowGraphNode | null>(() => {
    const found = rfNodes.find((n) => n.id === selectedNodeId);
    if (!found) return null;
    return {
      id: found.id,
      kind: found.data.kind,
      label: found.data.label,
      position: found.position,
      config: found.data.config,
    };
  }, [rfNodes, selectedNodeId]);

  const allGraphNodes = useMemo(
    () => fromReactFlowGraph(rfNodes, rfEdges).nodes,
    [rfNodes, rfEdges]
  );

  function handleAddNodeFromPalette(item: WorkflowPaletteItem) {
    const id = `${item.kind.split("_").pop()}_${Date.now().toString(36).slice(-4)}`;
    const nextPos = {
      x: 140 + ((rfNodes.length * 60) % 420),
      y: 120 + ((rfNodes.length * 45) % 240),
    };
    const newNode: Node<CanvasNodeData> = {
      id,
      type: "wfNode",
      position: nextPos,
      data: {
        label: item.label,
        kind: item.kind,
        config: { ...item.defaultConfig },
        stepStatus: "idle",
      },
    };
    setRfNodes((prev) => [...prev, newNode]);
    setSelectedNodeId(id);
    setMobilePane("canvas");
  }

  function handleAutoLayout() {
    const g = new dagre.graphlib.Graph();
    g.setDefaultEdgeLabel(() => ({}));
    g.setGraph({ rankdir: "LR", nodesep: 65, ranksep: 110 });
    rfNodes.forEach((n) => g.setNode(n.id, { width: 240, height: 110 }));
    rfEdges.forEach((e) => g.setEdge(e.source, e.target));
    dagre.layout(g);
    setRfNodes((prev) =>
      prev.map((n) => {
        const pos = g.node(n.id);
        if (!pos) return n;
        return {
          ...n,
          position: { x: Math.round(pos.x - 120), y: Math.round(pos.y - 55) },
        };
      })
    );
  }

  async function handleSaveWorkflow(nextStatus?: "draft" | "published") {
    if (!activeWorkflow) return null;
    setSaving(true);
    setStatusBanner(null);
    try {
      const { nodes, edges } = fromReactFlowGraph(rfNodes, rfEdges);
      const res = await fetch(`/api/workflows/${encodeURIComponent(activeWorkflow.id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: wfName.trim() || activeWorkflow.name,
          status: nextStatus ?? activeWorkflow.status,
          nodes,
          edges,
        }),
      });
      const json = (await res.json()) as {
        ok?: boolean;
        workflow?: WorkflowRecord;
        error?: string;
      };
      if (!res.ok || !json.ok || !json.workflow) {
        setStatusBanner({ ok: false, message: json.error ?? "Failed to save workflow." });
        return null;
      }
      setActiveWorkflow(json.workflow);
      setWorkflows((prev) =>
        prev.map((w) => (w.id === json.workflow!.id ? json.workflow! : w))
      );
      setStatusBanner({
        ok: true,
        message: `Saved "${json.workflow.name}" (${json.workflow.status.toUpperCase()}).`,
      });
      return json.workflow;
    } finally {
      setSaving(false);
    }
  }

  async function handleTestRun() {
    if (!activeWorkflow) return;
    setRunning(true);
    setStatusBanner(null);
    // Show running highlight on canvas while waiting
    setRfNodes((prev) =>
      prev.map((n) => ({ ...n, data: { ...n.data, stepStatus: "running" } }))
    );

    try {
      await handleSaveWorkflow();
      const triggerNode = rfNodes.find((n) => n.data.kind.startsWith("trigger_"));
      let triggerPayload: Record<string, unknown> = {};
      if (triggerNode?.data.config.samplePayloadJson) {
        try {
          triggerPayload = JSON.parse(triggerNode.data.config.samplePayloadJson) as Record<
            string,
            unknown
          >;
        } catch {
          triggerPayload = {};
        }
      }

      const res = await fetch(
        `/api/workflows/${encodeURIComponent(activeWorkflow.id)}/run`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ triggerPayload }),
        }
      );
      const json = (await res.json()) as {
        ok?: boolean;
        run?: WorkflowRunRecord;
        steps?: WorkflowStepLogRecord[];
        error?: string;
      };
      if (!res.ok || !json.run || !json.steps) {
        applyStepStatusesToCanvas([]);
        setStatusBanner({ ok: false, message: json.error ?? "Workflow test run failed." });
        return;
      }
      applyStepStatusesToCanvas(json.steps);
      setRuns((prev) => [{ run: json.run!, steps: json.steps! }, ...prev].slice(0, 20));
      setStatusBanner({
        ok: json.run.status === "success",
        message:
          json.run.status === "success"
            ? `Test Run succeeded across ${json.steps.length} nodes (${json.run.totalTokens} tokens). Click any node to inspect JSON output.`
            : json.run.errorMessage ?? "Workflow failed on a node.",
      });
    } finally {
      setRunning(false);
    }
  }

  async function handleCreateNewWorkflow() {
    setSaving(true);
    try {
      const res = await fetch("/api/workflows", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: `AI Workflow #${workflows.length + 1}`,
          templateId: "ai-triage-router",
        }),
      });
      const json = (await res.json()) as {
        ok?: boolean;
        workflow?: WorkflowRecord;
        version?: WorkflowVersionRecord;
      };
      if (res.ok && json.ok && json.workflow && json.version) {
        setWorkflows((prev) => [json.workflow!, ...prev]);
        setActiveWorkflow(json.workflow);
        setWfName(json.workflow.name);
        setRfNodes(toReactFlowNodes(json.version.nodes, new Map()));
        setRfEdges(toReactFlowEdges(json.version.edges));
        setSelectedNodeId(json.version.nodes[0]?.id ?? null);
        setLatestSteps([]);
        setStatusBanner({ ok: true, message: `Created "${json.workflow.name}".` });
      }
    } finally {
      setSaving(false);
    }
  }

  if (planChecked && !hasProAccess) {
    return (
      <div className="max-w-3xl mx-auto py-8">
        <Card variant="accent" accentColor="surface" className="p-6 sm:p-8 space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <Mark color="surface">
              <Lock className="h-3.5 w-3.5" />
              RoleLoop Pro Feature
            </Mark>
            <Mark color="blue">Multi-Tenant AI Workflows</Mark>
          </div>
          <h1 className="headline text-2xl sm:text-3xl text-[var(--ink)]">
            Visual Workflow &amp; AI Agent Builder
          </h1>
          <p className="text-sm text-[var(--ink-2)] leading-relaxed">
            Build, test, and run visual AI Agents, tenant-isolated webhooks, conditional routers, and encrypted BYOK LLM keys inside RoleLoop. Upgrade to <strong>RoleLoop Pro (₹199/mo)</strong> to unlock your private automation workspace.
          </p>
          <div className="flex flex-wrap gap-3 pt-1">
            <Link href="/pricing?upgrade=pro" className="btn btn-primary press">
              Unlock Pro Workflows · ₹199/mo →
            </Link>
            <Link href="/workspace" className="btn press">
              Back to My Work
            </Link>
          </div>
        </Card>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="p-8 text-center space-y-2">
        <Loader2 className="h-6 w-6 animate-spin mx-auto text-[#4F46E5]" />
        <p className="text-xs font-bold text-[var(--ink-2)]">Loading Visual Workflow Studio...</p>
      </div>
    );
  }

  const filteredPalette = WORKFLOW_NODE_PALETTE.filter(
    (item) =>
      !paletteQuery.trim() ||
      item.label.toLowerCase().includes(paletteQuery.toLowerCase()) ||
      item.description.toLowerCase().includes(paletteQuery.toLowerCase())
  );

  return (
    <div className="space-y-2.5 min-w-0">
      {/* Top Studio Bar */}
      <div className="rounded-xl border border-[var(--line-mid)] bg-[var(--surface)] px-3 py-2 shadow-[var(--sh-sm)] flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2 min-w-0 flex-1">
          <span className="h-8 w-8 rounded-lg bg-[#4F46E5] text-white flex items-center justify-center shrink-0">
            <Workflow className="h-4 w-4" />
          </span>
          <select
            aria-label="Select workflow"
            value={activeWorkflow?.id ?? ""}
            onChange={(e) => void loadWorkflowDetails(e.target.value)}
            className="h-8 rounded-lg border border-[var(--line-mid)] bg-[var(--paper-2)] px-2 text-xs font-bold text-[var(--ink)] max-w-[180px]"
          >
            {workflows.map((w) => (
              <option key={w.id} value={w.id}>
                {w.name}
              </option>
            ))}
          </select>
          <input
            aria-label="Workflow name"
            value={wfName}
            onChange={(e) => setWfName(e.target.value)}
            className="h-8 rounded-lg border border-[var(--line-mid)] bg-[var(--field)] px-2.5 text-xs font-extrabold text-[var(--ink)] min-w-[140px] flex-1 sm:max-w-[220px]"
          />
          {tenantId && (
            <span className="hidden xl:inline-flex items-center gap-1 rounded-md bg-[var(--paper-2)] border border-[var(--line-soft)] px-2 py-1 font-mono text-[10px] font-bold text-[var(--ink-3)]">
              Tenant: {tenantId}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {activeWorkflow && (
            <button
              type="button"
              onClick={() =>
                void handleSaveWorkflow(
                  activeWorkflow.status === "published" ? "draft" : "published"
                )
              }
              className={`h-8 rounded-lg border px-2.5 text-[11px] font-extrabold cursor-pointer transition-colors ${
                activeWorkflow.status === "published"
                  ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                  : "border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300"
              }`}
            >
              {activeWorkflow.status === "published" ? "Published ✓" : "Draft"}
            </button>
          )}
          <Button type="button" size="sm" onClick={() => void handleCreateNewWorkflow()} className="!h-8 !px-2 text-[11px]">
            <Plus className="h-3.5 w-3.5" />
            New
          </Button>
          <Button type="button" size="sm" onClick={handleAutoLayout} className="!h-8 !px-2 text-[11px]">
            <LayoutGrid className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Layout</span>
          </Button>
          <Button type="button" size="sm" onClick={() => setVaultOpen(true)} className="!h-8 !px-2 text-[11px]">
            <KeyRound className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Vault ({credentials.length})</span>
          </Button>
          <Button type="button" size="sm" onClick={() => setHistoryOpen((v) => !v)} className="!h-8 !px-2 text-[11px]">
            <History className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Runs ({runs.length})</span>
          </Button>
          <Button type="button" size="sm" disabled={saving} onClick={() => void handleSaveWorkflow()} className="!h-8 !px-2.5 text-[11px]">
            <Save className="h-3.5 w-3.5" />
            {saving ? "Saving..." : "Save"}
          </Button>
          <Button
            type="button"
            variant="primary"
            size="sm"
            disabled={running}
            onClick={() => void handleTestRun()}
            className="!h-8 !px-3 text-[11px]"
          >
            {running ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Play className="h-3.5 w-3.5" />}
            Test Run
          </Button>
        </div>
      </div>

      {statusBanner && (
        <div
          className={`rounded-xl border px-3 py-2 text-xs flex items-center justify-between gap-2 ${
            statusBanner.ok
              ? "border-emerald-500/35 bg-emerald-500/10 text-emerald-800 dark:text-emerald-200 font-bold"
              : "border-rose-500/35 bg-rose-500/10 text-rose-800 dark:text-rose-200 font-bold"
          }`}
        >
          <span className="inline-flex items-center gap-1.5">
            {statusBanner.ok ? (
              <CheckCircle2 className="h-4 w-4 shrink-0" />
            ) : (
              <XCircle className="h-4 w-4 shrink-0" />
            )}
            {statusBanner.message}
          </span>
          <button type="button" onClick={() => setStatusBanner(null)} className="cursor-pointer">
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Mobile Pane Switcher (< lg) */}
      <div className="grid grid-cols-3 gap-1 lg:hidden rounded-xl border border-[var(--line-mid)] bg-[var(--surface)] p-1">
        {(
          [
            { id: "palette", label: "1. Add Nodes" },
            { id: "canvas", label: "2. Flow Canvas" },
            { id: "inspector", label: "3. Config" },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setMobilePane(tab.id)}
            className={`rounded-lg py-1.5 text-[11px] font-extrabold cursor-pointer ${
              mobilePane === tab.id
                ? "bg-[#4F46E5] text-white"
                : "text-[var(--ink-2)]"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Main 3-Column n8n-Style Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-2.5 items-stretch">
        {/* Left Palette */}
        <aside
          className={`${
            mobilePane === "palette" ? "block" : "hidden lg:block"
          } lg:col-span-3 xl:col-span-2 rounded-xl border border-[var(--line-mid)] bg-[var(--surface)] p-2.5 space-y-2.5 overflow-y-auto lg:h-[calc(100dvh-205px)]`}
        >
          <div className="relative">
            <Search className="h-3.5 w-3.5 text-[var(--ink-3)] absolute left-2.5 top-2.5" />
            <input
              value={paletteQuery}
              onChange={(e) => setPaletteQuery(e.target.value)}
              placeholder="Search nodes..."
              className="w-full h-8 rounded-lg border border-[var(--line-mid)] bg-[var(--field)] pl-8 pr-2 text-xs text-[var(--ink)]"
            />
          </div>

          <div className="space-y-3">
            {CATEGORY_GROUPS.map((grp) => {
              const items = filteredPalette.filter((p) => p.category === grp.id);
              if (items.length === 0) return null;
              return (
                <div key={grp.id} className="space-y-1">
                  <p className="font-mono text-[9.5px] font-black uppercase tracking-wider text-[var(--ink-3)] px-1">
                    {grp.title}
                  </p>
                  {items.map((item) => (
                    <button
                      key={item.kind}
                      type="button"
                      onClick={() => handleAddNodeFromPalette(item)}
                      className="w-full text-left rounded-lg border border-[var(--line-soft)] bg-[var(--paper-2)] hover:border-[#4F46E5]/50 hover:bg-[#4F46E5]/[0.06] p-2 transition-colors cursor-pointer"
                    >
                      <p className="text-[11.5px] font-extrabold text-[var(--ink)]">
                        + {item.label}
                      </p>
                      <p className="text-[10px] text-[var(--ink-3)] leading-snug line-clamp-2">
                        {item.description}
                      </p>
                    </button>
                  ))}
                </div>
              );
            })}
          </div>
        </aside>

        {/* Center React Flow Canvas */}
        <section
          aria-label="Workflow Visual Canvas"
          className={`${
            mobilePane === "canvas" ? "block" : "hidden lg:block"
          } lg:col-span-5 xl:col-span-6 rounded-xl border border-[var(--line-mid)] bg-[var(--paper-2)] overflow-hidden h-[500px] lg:h-[calc(100dvh-205px)] relative`}
        >
          <ReactFlow
            nodes={rfNodes}
            edges={rfEdges}
            nodeTypes={NODE_TYPES}
            onNodesChange={onNodesChange}
            onEdgesChange={onEdgesChange}
            onConnect={onConnect}
            onNodeClick={(_evt, node) => {
              setSelectedNodeId(node.id);
              if (typeof window !== "undefined" && window.innerWidth < 1024) {
                setMobilePane("inspector");
              }
            }}
            fitView
            className="bg-[var(--paper-2)]"
          >
            <Background gap={16} size={1} />
            <Controls />
            <MiniMap zoomable pannable className="!hidden sm:!block" />
          </ReactFlow>
        </section>

        {/* Right Node Inspector */}
        <aside
          className={`${
            mobilePane === "inspector" ? "block" : "hidden lg:block"
          } lg:col-span-4 rounded-xl border border-[var(--line-mid)] bg-[var(--surface)] overflow-y-auto lg:h-[calc(100dvh-205px)]`}
        >
          <NodeInspectorPanel
            node={selectedGraphNode}
            allNodes={allGraphNodes}
            credentials={credentials}
            webhook={webhook}
            plainWebhookSecret={plainWebhookSecret}
            latestStepLog={selectedNodeId ? stepLogMap.get(selectedNodeId) ?? null : null}
            onChangeNode={(nodeId, patch) => {
              setRfNodes((prev) =>
                prev.map((n) =>
                  n.id === nodeId
                    ? {
                        ...n,
                        data: {
                          ...n.data,
                          ...(patch.label !== undefined ? { label: patch.label } : {}),
                          ...(patch.config !== undefined ? { config: patch.config } : {}),
                        },
                      }
                    : n
                )
              );
            }}
            onDeleteNode={(nodeId) => {
              setRfNodes((prev) => prev.filter((n) => n.id !== nodeId));
              setRfEdges((prev) =>
                prev.filter((e) => e.source !== nodeId && e.target !== nodeId)
              );
              setSelectedNodeId(null);
            }}
            onRotateWebhook={async () => {
              if (!activeWorkflow) return;
              const res = await fetch(
                `/api/workflows/${encodeURIComponent(activeWorkflow.id)}/webhook`,
                {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ rotate: Boolean(webhook) }),
                }
              );
              if (res.ok) {
                const json = (await res.json()) as {
                  webhook: WorkflowWebhookRecord;
                  plainHmacSecret?: string;
                };
                setWebhook(json.webhook);
                setPlainWebhookSecret(json.plainHmacSecret ?? null);
              }
            }}
            onOpenVault={() => setVaultOpen(true)}
          />
        </aside>
      </div>

      {/* Run History Drawer */}
      {historyOpen && (
        <div className="rounded-xl border border-[var(--line-mid)] bg-[var(--surface)] p-3.5 space-y-2.5 shadow-[var(--sh-sm)]">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-[var(--ink)] flex items-center gap-1.5">
              <Sparkles className="h-3.5 w-3.5 text-[#4F46E5]" />
              Execution Run History ({runs.length})
            </h3>
            <button
              type="button"
              onClick={() => setHistoryOpen(false)}
              className="btn press !h-7 !px-2 text-xs"
            >
              Close
            </button>
          </div>
          {runs.length === 0 ? (
            <p className="text-xs text-[var(--ink-3)]">
              No runs yet. Click <strong>Test Run</strong> to execute your workflow step by step.
            </p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2 max-h-60 overflow-y-auto">
              {runs.map(({ run, steps }) => (
                <button
                  key={run.id}
                  type="button"
                  onClick={() => applyStepStatusesToCanvas(steps)}
                  className="text-left rounded-lg border border-[var(--line-soft)] bg-[var(--paper-2)] hover:border-[#4F46E5]/50 p-2.5 space-y-1 cursor-pointer"
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span
                      className={`font-extrabold ${
                        run.status === "success" ? "text-emerald-600" : "text-rose-600"
                      }`}
                    >
                      {run.status.toUpperCase()} · {run.triggerType}
                    </span>
                    <span className="font-mono text-[10px] text-[var(--ink-3)]">
                      {run.totalTokens} tok · ${run.estimatedCostUsd}
                    </span>
                  </div>
                  <p className="font-mono text-[10px] text-[var(--ink-2)] truncate">
                    {steps.length} step(s) · {new Date(run.startedAt).toLocaleString()}
                  </p>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      <WorkflowVaultModal
        open={vaultOpen}
        onClose={() => setVaultOpen(false)}
        credentials={credentials}
        onRefresh={refreshCredentials}
      />
    </div>
  );
}
