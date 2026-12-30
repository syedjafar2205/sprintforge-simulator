"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import dagre from "@dagrejs/dagre";
import { HairlineFigure } from "../ui/HairlineFigure";
import { AnimatedEmptyState } from "../ui/AnimatedEmptyState";
import { SkeletonBlock } from "../ui/SkeletonTransition";
import {
  addEdge,
  Background,
  BackgroundVariant,
  Controls,
  ReactFlow,
  useEdgesState,
  useNodesState,
  type Connection,
  type Edge,
  type EdgeTypes,
  type Node,
  type NodeTypes,
  type ReactFlowInstance,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import {
  Check,
  CheckCircle2,
  Code2,
  Copy,
  Download,
  ExternalLink,
  FlaskConical,
  Globe,
  History,
  KeyRound,
  LayoutGrid,
  LayoutTemplate,
  Loader2,
  Lock,
  Maximize2,
  MessageSquare,
  Minimize2,
  MoreHorizontal,
  PanelRightClose,
  PanelRightOpen,
  Pencil,
  Pin,
  Play,
  Plus,
  RefreshCw,
  Save,
  Search,
  ShieldCheck,
  Sparkles,
  StickyNote,
  Tag,
  Trash2,
  Upload,
  Workflow,
  X,
  XCircle,
} from "lucide-react";
import { getUserPlanStatus } from "../../domain/plans";
import type { User } from "../../domain/types";
import { buildSmartNodeDefaultsForAdd } from "../../domain/workflows/channel-presets";
import {
  exportWorkflowToPortableJson,
  validateAndParseImportedWorkflowJson,
} from "../../domain/workflows/portable-json";
import {
  WORKFLOW_NODE_PALETTE,
  WORKFLOW_STARTER_TEMPLATES,
  type WorkflowPaletteItem,
  type WorkflowTemplateCategory,
} from "../../domain/workflows/templates";
import type {
  WorkflowCredentialMeta,
  WorkflowEvalCase,
  WorkflowGraphEdge,
  WorkflowGraphNode,
  WorkflowNodeCategory,
  WorkflowNodeConfig,
  WorkflowRecord,
  WorkflowRunRecord,
  WorkflowStepLogRecord,
  WorkflowVersionRecord,
  WorkflowWebhookRecord,
} from "../../domain/workflows/types";
import { Card, Mark, Button } from "../roleloop/ui";
import { InteractiveWorkflowEdge, type InteractiveEdgeData } from "./InteractiveWorkflowEdge";
import { NodeInspectorPanel } from "./NodeInspectorPanel";
import { RoleLoopIsoIcon } from "../roleloop/RoleLoopIsoIcon";
import { StickyCanvasNode } from "./StickyCanvasNode";
import { WorkflowCanvasNode, type CanvasNodeData } from "./WorkflowCanvasNode";
import { WorkflowNodeLogo } from "./WorkflowNodeLogo";
import { WorkflowVaultModal } from "./WorkflowVaultModal";

const NODE_TYPES: NodeTypes = {
  wfNode: WorkflowCanvasNode,
  stickyNote: StickyCanvasNode,
};

const EDGE_TYPES: EdgeTypes = {
  wfEdge: InteractiveWorkflowEdge,
};

const CATEGORY_GROUPS: Array<{ id: WorkflowNodeCategory; title: string }> = [
  { id: "trigger", title: "Triggers" },
  { id: "agent", title: "AI Agents" },
  { id: "subnode", title: "Agent Sub-Nodes" },
  { id: "logic", title: "Logic & Flow" },
  { id: "action", title: "Actions & Output" },
  { id: "annotation", title: "Annotations" },
];

type InsertContext =
  | { kind: "standalone" }
  | { kind: "after_node"; sourceNodeId: string }
  | { kind: "between_edge"; edgeId: string; source: string; target: string; sourceHandle?: string | null };

type WorkflowDirectoryItem = {
  id: string;
  name: string;
  description: string;
  status: WorkflowRecord["status"];
  pathToken: string | null;
  runCount: number;
  totalTokens: number;
  lastRunStatus: WorkflowRunRecord["status"] | null;
  updatedAt: string;
  nodeCount: number;
};

function fromReactFlowGraph(
  rfNodes: Array<Node<CanvasNodeData>>,
  rfEdges: Edge[]
): { nodes: WorkflowGraphNode[]; edges: WorkflowGraphEdge[] } {
  return {
    nodes: rfNodes.map((n) => ({
      id: n.id,
      kind: n.data.kind,
      label: n.data.label,
      position: { x: Math.round(n.position.x), y: Math.round(n.position.y) },
      config: n.data.config ?? {},
      ...(n.data.disabled ? { disabled: true } : {}),
      ...(n.data.pinnedDataJson ? { pinnedDataJson: n.data.pinnedDataJson } : {}),
      ...(n.data.settings ? { settings: n.data.settings } : {}),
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
  const [wfTags, setWfTags] = useState<string[]>([]);
  const [addingTag, setAddingTag] = useState(false);
  const [newTagInput, setNewTagInput] = useState("");

  const [viewTab, setViewTab] = useState<"editor" | "executions" | "evaluations" | "agents">("editor");
  const [evalCases, setEvalCases] = useState<WorkflowEvalCase[]>([
    {
      id: "ev_1",
      name: "Urgent escalation classification",
      inputJson: JSON.stringify({ message: "Urgent checkout outage by Friday", body: { email: "vip@roleloop.in" } }),
      expectedContains: "high",
    },
  ]);
  const [evalResults, setEvalResults] = useState<
    Array<{
      id: string;
      name: string;
      passed: boolean;
      durationMs: number;
      totalTokens?: number;
      actualPreview: string;
    }>
  >([]);
  const [evalCompareMode, setEvalCompareMode] = useState(false);
  const [evalVariantA, setEvalVariantA] = useState<{
    label: string;
    provider: NonNullable<WorkflowNodeConfig["provider"]>;
    model: string;
    systemPrompt: string;
  }>({
    label: "Variant A (Baseline)",
    provider: "flash_api",
    model: "",
    systemPrompt: "",
  });
  const [evalVariantB, setEvalVariantB] = useState<{
    label: string;
    provider: NonNullable<WorkflowNodeConfig["provider"]>;
    model: string;
    systemPrompt: string;
  }>({
    label: "Variant B (Challenger)",
    provider: "flash_api",
    model: "",
    systemPrompt:
      "You are an ultra-concise, structured workflow assistant. Classify priority='high' for urgent blockers and return 1 crisp next action.",
  });
  const [evalCompareData, setEvalCompareData] = useState<{
    summaryA: {
      label: string;
      passedCount: number;
      total: number;
      passRatePct: number;
      avgLatencyMs: number;
      totalTokens: number;
    };
    summaryB?: {
      label: string;
      passedCount: number;
      total: number;
      passRatePct: number;
      avgLatencyMs: number;
      totalTokens: number;
    };
    resultsB?: Array<{
      id: string;
      name: string;
      passed: boolean;
      durationMs: number;
      totalTokens?: number;
      actualPreview: string;
    }>;
  } | null>(null);
  const [evalRunning, setEvalRunning] = useState(false);
  const [templatesOpen, setTemplatesOpen] = useState(false);
  const [templateCategory, setTemplateCategory] = useState<"All" | WorkflowTemplateCategory>("All");
  const [templateQuery, setTemplateQuery] = useState("");
  const [rfNodes, setRfNodes, onNodesChange] = useNodesState<Node<CanvasNodeData>>([]);
  const [rfEdges, setRfEdges, onEdgesChange] = useEdgesState<Edge>([]);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [modalEditorNodeId, setModalEditorNodeId] = useState<string | null>(null);

  const [nodesDrawerOpen, setNodesDrawerOpen] = useState(false);
  const [insertContext, setInsertContext] = useState<InsertContext>({ kind: "standalone" });
  const [paletteQuery, setPaletteQuery] = useState("");
  const [mobilePane, setMobilePane] = useState<"canvas" | "palette" | "inspector">("canvas");
  const [isMobileViewport, setIsMobileViewport] = useState(false);
  const [mobileCanvasPan, setMobileCanvasPan] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const mq = window.matchMedia("(max-width: 1023px)");
    const sync = () => setIsMobileViewport(mq.matches);
    sync();
    mq.addEventListener?.("change", sync);
    return () => mq.removeEventListener?.("change", sync);
  }, []);

  const [credentials, setCredentials] = useState<WorkflowCredentialMeta[]>([]);
  const [webhook, setWebhook] = useState<WorkflowWebhookRecord | null>(null);
  const [plainWebhookSecret, setPlainWebhookSecret] = useState<string | null>(null);
  const [runs, setRuns] = useState<Array<{ run: WorkflowRunRecord; steps: WorkflowStepLogRecord[] }>>([]);
  const [latestSteps, setLatestSteps] = useState<WorkflowStepLogRecord[]>([]);
  const [execFilter, setExecFilter] = useState<"all" | "success" | "awaiting_approval" | "error">("all");
  const [selectedExecIdx, setSelectedExecIdx] = useState(0);
  const [approvalNote, setApprovalNote] = useState("");
  const [approvalSubmitting, setApprovalSubmitting] = useState(false);

  const [vaultOpen, setVaultOpen] = useState(false);
  const [agentDirectory, setAgentDirectory] = useState<WorkflowDirectoryItem[]>([]);
  const [directoryLoading, setDirectoryLoading] = useState(false);
  const [copiedAgentAction, setCopiedAgentAction] = useState<string | null>(null);
  const [embedModalOpen, setEmbedModalOpen] = useState(false);
  const [copiedEmbed, setCopiedEmbed] = useState(false);
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [importJsonText, setImportJsonText] = useState("");
  const [importTargetMode, setImportTargetMode] = useState<"replace" | "create">("replace");
  const [bottomDockOpen, setBottomDockOpen] = useState(true);
  const [bottomDockTab, setBottomDockTab] = useState<"config" | "logs">("config");
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [optionsMenuOpen, setOptionsMenuOpen] = useState(false);
  const [renamePopoverOpen, setRenamePopoverOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<{ id: string; name: string } | null>(null);
  const [deletingWorkflow, setDeletingWorkflow] = useState(false);
  const rfInstanceRef = useRef<ReactFlowInstance<Node<CanvasNodeData>, Edge> | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [running, setRunning] = useState(false);
  const [statusBanner, setStatusBanner] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);
  const [copiedLiveUrl, setCopiedLiveUrl] = useState<"page" | "webhook" | "embed" | null>(null);
  const [shareEmbedMenuOpen, setShareEmbedMenuOpen] = useState(false);
  const shareEmbedMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!shareEmbedMenuOpen) return;
    function onOutside(e: MouseEvent) {
      if (shareEmbedMenuRef.current && !shareEmbedMenuRef.current.contains(e.target as globalThis.Node)) {
        setShareEmbedMenuOpen(false);
      }
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setShareEmbedMenuOpen(false);
    }
    document.addEventListener("mousedown", onOutside);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onOutside);
      window.removeEventListener("keydown", onKey);
    };
  }, [shareEmbedMenuOpen]);

  const importInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const id = setTimeout(() => {
      rfInstanceRef.current?.fitView({ padding: 0.2, duration: 200 });
    }, 60);
    return () => clearTimeout(id);
  }, [bottomDockOpen, isFullscreen, activeWorkflow?.id]);

  const stepLogMap = useMemo(() => {
    const m = new Map<string, WorkflowStepLogRecord>();
    for (const s of latestSteps) {
      m.set(s.nodeId, s);
    }
    return m;
  }, [latestSteps]);

  const toCanvasNodes = useCallback(
    (
      nodes: WorkflowGraphNode[],
      stepsMap: Map<string, WorkflowStepLogRecord>,
      handlers: {
        onQuickAddAfter: (id: string) => void;
        onAddSubNode: (
          id: string,
          subKind: "sub_model" | "sub_memory" | "sub_tool" | "sub_mcp" | "sub_knowledge"
        ) => void;
        onExecuteStep: (id: string) => void;
        onToggleDisable: (id: string) => void;
        onOpenEditor: (id: string) => void;
        onDeleteNode: (id: string) => void;
        onUpdateSticky: (
          id: string,
          patch: { stickyText?: string; stickyColor?: "amber" | "emerald" | "sky" | "violet" | "rose" }
        ) => void;
      }
    ): Array<Node<CanvasNodeData>> =>
      nodes.map((n) => {
        const st = stepsMap.get(n.id);
        return {
          id: n.id,
          type: n.kind === "sticky_note" ? "stickyNote" : "wfNode",
          position: n.position ?? { x: 80, y: 120 },
          data: {
            label: n.label,
            kind: n.kind,
            config: n.config ?? {},
            disabled: n.disabled,
            pinnedDataJson: n.pinnedDataJson,
            settings: n.settings,
            stepStatus: st?.status ?? "idle",
            durationMs: st?.durationMs,
            tokensUsed: st?.tokenUsage?.totalTokens,
            errorMessage: st?.errorMessage,
            ...handlers,
          },
        };
      }),
    []
  );

  const toCanvasEdges = useCallback(
    (
      edges: WorkflowGraphEdge[],
      stepsMap: Map<string, WorkflowStepLogRecord>,
      handlers: {
        onInsertBetween: (
          edgeId: string,
          source: string,
          target: string,
          sourceHandle?: string | null
        ) => void;
        onDeleteEdge: (edgeId: string) => void;
      }
    ): Edge[] =>
      edges.map((e) => {
        const isSub =
          e.targetHandle === "sub_model" ||
          e.targetHandle === "sub_memory" ||
          e.targetHandle === "sub_tool" ||
          e.targetHandle === "sub_mcp" ||
          e.targetHandle === "sub_knowledge";
        const srcLog = stepsMap.get(e.source);
        const executedOk = srcLog?.status === "success";
        return {
          id: e.id,
          source: e.source,
          target: e.target,
          sourceHandle: e.sourceHandle,
          targetHandle: e.targetHandle,
          label: e.label,
          type: "wfEdge",
          data: {
            isSubEdge: isSub,
            executedOk,
            edgeLabel: e.label,
            onInsertBetween: handlers.onInsertBetween,
            onDeleteEdge: handlers.onDeleteEdge,
          } satisfies InteractiveEdgeData,
        };
      }),
    []
  );

  // Canvas action callbacks kept in stable refs so nodes & edges never go stale
  const handleDeleteNode = useCallback(
    (nodeId: string) => {
      setRfNodes((prev) => prev.filter((n) => n.id !== nodeId));
      setRfEdges((prev) => prev.filter((e) => e.source !== nodeId && e.target !== nodeId));
      setSelectedNodeId((cur) => (cur === nodeId ? null : cur));
      setModalEditorNodeId((cur) => (cur === nodeId ? null : cur));
      setDirty(true);
    },
    [setRfEdges, setRfNodes]
  );

  const handleToggleDisable = useCallback(
    (nodeId: string) => {
      setRfNodes((prev) =>
        prev.map((n) =>
          n.id === nodeId
            ? { ...n, data: { ...n.data, disabled: !n.data.disabled } }
            : n
        )
      );
      setDirty(true);
    },
    [setRfNodes]
  );

  const handleUpdateSticky = useCallback(
    (
      nodeId: string,
      patch: { stickyText?: string; stickyColor?: "amber" | "emerald" | "sky" | "violet" | "rose" }
    ) => {
      setRfNodes((prev) =>
        prev.map((n) =>
          n.id === nodeId
            ? { ...n, data: { ...n.data, config: { ...n.data.config, ...patch } } }
            : n
        )
      );
      setDirty(true);
    },
    [setRfNodes]
  );

  const handleDeleteEdge = useCallback(
    (edgeId: string) => {
      setRfEdges((prev) => prev.filter((e) => e.id !== edgeId));
      setDirty(true);
    },
    [setRfEdges]
  );

  const handleOpenQuickAddAfter = useCallback((sourceNodeId: string) => {
    setInsertContext({ kind: "after_node", sourceNodeId });
    setNodesDrawerOpen(true);
    if (typeof window !== "undefined" && window.innerWidth < 1024) {
      setMobilePane("palette");
    }
  }, []);

  const handleOpenInsertBetween = useCallback(
    (edgeId: string, source: string, target: string, sourceHandle?: string | null) => {
      setInsertContext({ kind: "between_edge", edgeId, source, target, sourceHandle });
      setNodesDrawerOpen(true);
      if (typeof window !== "undefined" && window.innerWidth < 1024) {
        setMobilePane("palette");
      }
    },
    []
  );

  const handleAddSubNode = useCallback(
    (
      agentNodeId: string,
      subKind: "sub_model" | "sub_memory" | "sub_tool" | "sub_mcp" | "sub_knowledge"
    ) => {
      const paletteItem = WORKFLOW_NODE_PALETTE.find((p) => p.kind === subKind);
      if (!paletteItem) return;
      const agentNode = rfNodes.find((n) => n.id === agentNodeId);
      const basePos = agentNode?.position ?? { x: 360, y: 160 };
      const offsetX =
        subKind === "sub_model"
          ? -110
          : subKind === "sub_memory"
            ? 0
            : subKind === "sub_tool"
              ? 110
              : subKind === "sub_mcp"
                ? 220
                : 330;
      const newId = `${subKind}_${Date.now().toString(36).slice(-4)}`;
      const edgeId = `esub_${Date.now().toString(36).slice(-4)}`;

      const handlers = nodeHandlersRef.current;
      const edgeHandlers = edgeHandlersRef.current;

      const newNode: Node<CanvasNodeData> = {
        id: newId,
        type: "wfNode",
        position: { x: basePos.x + offsetX, y: basePos.y + 205 },
        data: {
          label: paletteItem.label.replace(" (Sub-Node)", ""),
          kind: paletteItem.kind,
          config: { ...paletteItem.defaultConfig },
          stepStatus: "idle",
          ...handlers,
        },
      };

      const newEdge: Edge = {
        id: edgeId,
        source: newId,
        target: agentNodeId,
        targetHandle: subKind,
        type: "wfEdge",
        data: {
          isSubEdge: true,
          onInsertBetween: edgeHandlers.onInsertBetween,
          onDeleteEdge: edgeHandlers.onDeleteEdge,
        } satisfies InteractiveEdgeData,
      };

      setRfNodes((prev) => [...prev, newNode]);
      setRfEdges((prev) => [...prev, newEdge]);
      setSelectedNodeId(newId);
      setDirty(true);
    },
    [rfNodes, setRfEdges, setRfNodes]
  );

  const executeStepRef = useRef<(nodeId: string) => void>(() => {});
  const nodeHandlersRef = useRef({
    onQuickAddAfter: handleOpenQuickAddAfter,
    onAddSubNode: handleAddSubNode,
    onExecuteStep: (id: string) => executeStepRef.current(id),
    onToggleDisable: handleToggleDisable,
    onOpenEditor: (id: string) => setModalEditorNodeId(id),
    onDeleteNode: handleDeleteNode,
    onUpdateSticky: handleUpdateSticky,
  });
  nodeHandlersRef.current = {
    onQuickAddAfter: handleOpenQuickAddAfter,
    onAddSubNode: handleAddSubNode,
    onExecuteStep: (id: string) => executeStepRef.current(id),
    onToggleDisable: handleToggleDisable,
    onOpenEditor: (id: string) => setModalEditorNodeId(id),
    onDeleteNode: handleDeleteNode,
    onUpdateSticky: handleUpdateSticky,
  };

  const edgeHandlersRef = useRef({
    onInsertBetween: handleOpenInsertBetween,
    onDeleteEdge: handleDeleteEdge,
  });
  edgeHandlersRef.current = {
    onInsertBetween: handleOpenInsertBetween,
    onDeleteEdge: handleDeleteEdge,
  };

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
      setRfEdges((prev) =>
        prev.map((e) => {
          const src = map.get(e.source);
          return {
            ...e,
            data: {
              ...(e.data ?? {}),
              executedOk: src?.status === "success",
            },
          };
        })
      );
    },
    [setRfEdges, setRfNodes]
  );

  const loadWorkflowDetails = useCallback(
    async (workflowId: string) => {
      const [wfRes, runsRes, whRes] = await Promise.all([
        fetch(`/api/workflows/${encodeURIComponent(workflowId)}`, { cache: "no-store" }),
        fetch(`/api/workflows/${encodeURIComponent(workflowId)}/run`, { cache: "no-store" }),
        fetch(`/api/workflows/${encodeURIComponent(workflowId)}/webhook`, { cache: "no-store" }),
      ]);
      let loadedStatus: WorkflowRecord["status"] = "draft";
      if (wfRes.ok) {
        const json = (await wfRes.json()) as {
          workflow: WorkflowRecord;
          version: WorkflowVersionRecord;
        };
        loadedStatus = json.workflow.status;
        setActiveWorkflow(json.workflow);
        setWfName(json.workflow.name);
        setWfTags(json.workflow.tags ?? json.version.settings?.tags ?? []);
        if (Array.isArray(json.version.settings?.evaluations) && json.version.settings.evaluations.length > 0) {
          setEvalCases(json.version.settings.evaluations);
        }
        setEvalResults([]);
        setRfNodes(toCanvasNodes(json.version.nodes, new Map(), nodeHandlersRef.current));
        setRfEdges(toCanvasEdges(json.version.edges, new Map(), edgeHandlersRef.current));
        setSelectedNodeId(json.version.nodes[0]?.id ?? null);
        setLatestSteps([]);
        setDirty(false);
      }
      if (runsRes.ok) {
        const rj = (await runsRes.json()) as {
          runs: Array<{ run: WorkflowRunRecord; steps: WorkflowStepLogRecord[] }>;
        };
        setRuns(rj.runs ?? []);
      }
      if (whRes.ok) {
        const wj = (await whRes.json()) as { webhook: WorkflowWebhookRecord | null };
        let resolvedWebhook = wj.webhook ?? null;
        if (!resolvedWebhook && loadedStatus === "published") {
          const provisionRes = await fetch(
            `/api/workflows/${encodeURIComponent(workflowId)}/webhook`,
            {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ rotate: false }),
            }
          );
          if (provisionRes.ok) {
            const pj = (await provisionRes.json()) as {
              webhook: WorkflowWebhookRecord;
              plainHmacSecret?: string;
            };
            resolvedWebhook = pj.webhook ?? null;
            setPlainWebhookSecret(pj.plainHmacSecret ?? null);
          }
        } else {
          setPlainWebhookSecret(null);
        }
        setWebhook(resolvedWebhook);
      }
    },
    [setRfEdges, setRfNodes, toCanvasEdges, toCanvasNodes]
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
      // fallback to server gate check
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
          return;
        }
        setHasProAccess(true);
        setPlanChecked(true);
        if (wfRes.ok) {
          const json = (await wfRes.json()) as {
            tenantId: string;
            workflows: WorkflowRecord[];
            activeWorkflow: WorkflowRecord | null;
            activeVersion: WorkflowVersionRecord | null;
          };
          setTenantId(json.tenantId ?? "");
          setWorkflows(json.workflows ?? []);
          if (json.activeWorkflow && json.activeVersion) {
            setActiveWorkflow(json.activeWorkflow);
            setWfName(json.activeWorkflow.name);
            setWfTags(
              json.activeWorkflow.tags ?? json.activeVersion.settings?.tags ?? []
            );
            setRfNodes(
              toCanvasNodes(json.activeVersion.nodes, new Map(), nodeHandlersRef.current)
            );
            setRfEdges(
              toCanvasEdges(json.activeVersion.edges, new Map(), edgeHandlersRef.current)
            );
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
  }, [loadWorkflowDetails, setRfEdges, setRfNodes, toCanvasEdges, toCanvasNodes]);

  const loadAgentsDirectory = useCallback(async () => {
    setDirectoryLoading(true);
    try {
      const listRes = await fetch("/api/workflows", { cache: "no-store" });
      let wfList = workflows;
      if (listRes.ok) {
        const listJson = (await listRes.json()) as { workflows?: WorkflowRecord[] };
        if (Array.isArray(listJson.workflows)) {
          wfList = listJson.workflows;
          setWorkflows(listJson.workflows);
        }
      }
      const items = await Promise.all(
        wfList.map(async (wf): Promise<WorkflowDirectoryItem> => {
          const [wfRes, runsRes, whRes] = await Promise.all([
            fetch(`/api/workflows/${encodeURIComponent(wf.id)}`, { cache: "no-store" }),
            fetch(`/api/workflows/${encodeURIComponent(wf.id)}/run`, { cache: "no-store" }),
            fetch(`/api/workflows/${encodeURIComponent(wf.id)}/webhook`, { cache: "no-store" }),
          ]);
          let nodeCount = 0;
          if (wfRes.ok) {
            const wfJson = (await wfRes.json()) as { version?: WorkflowVersionRecord };
            nodeCount = Array.isArray(wfJson.version?.nodes) ? wfJson.version.nodes.length : 0;
          }
          let runCount = 0;
          let totalTokens = 0;
          let lastRunStatus: WorkflowRunRecord["status"] | null = null;
          if (runsRes.ok) {
            const runsJson = (await runsRes.json()) as {
              runs?: Array<{ run: WorkflowRunRecord }>;
            };
            const list = runsJson.runs ?? [];
            runCount = list.length;
            totalTokens = list.reduce((sum, item) => sum + (Number(item.run.totalTokens) || 0), 0);
            lastRunStatus = list[0]?.run.status ?? null;
          }
          let pathToken: string | null = null;
          if (whRes.ok) {
            const whJson = (await whRes.json()) as { webhook?: WorkflowWebhookRecord | null };
            pathToken = whJson.webhook?.pathToken ?? null;
          }
          return {
            id: wf.id,
            name: wf.name,
            description: wf.description ?? "",
            status: wf.status,
            pathToken,
            runCount,
            totalTokens,
            lastRunStatus,
            updatedAt: wf.updatedAt,
            nodeCount,
          };
        })
      );
      setAgentDirectory(items);
    } finally {
      setDirectoryLoading(false);
    }
  }, [workflows]);

  useEffect(() => {
    if (viewTab === "agents" && hasProAccess) {
      void loadAgentsDirectory();
    }
  }, [hasProAccess, loadAgentsDirectory, viewTab]);

  const handleSaveWorkflow = useCallback(
    async (nextStatus?: "draft" | "published", silent = false) => {
      if (!activeWorkflow) return null;
      const isPublishingAction = nextStatus === "published";
      setSaving(true);
      if (isPublishingAction) setPublishing(true);
      if (!silent) setStatusBanner(null);
      try {
        const { nodes, edges } = fromReactFlowGraph(rfNodes, rfEdges);
        const res = await fetch(`/api/workflows/${encodeURIComponent(activeWorkflow.id)}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: wfName.trim() || activeWorkflow.name,
            tags: wfTags,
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
        if (!res.ok || !json.workflow) {
          if (!silent) {
            setStatusBanner({ ok: false, message: json.error ?? "Failed to save workflow." });
          }
          return null;
        }
        setActiveWorkflow(json.workflow);
        setWorkflows((prev) => prev.map((w) => (w.id === json.workflow!.id ? json.workflow! : w)));
        setDirty(false);
        if (json.workflow.status === "published" && !webhook) {
          const provisionRes = await fetch(
            `/api/workflows/${encodeURIComponent(json.workflow.id)}/webhook`,
            {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ rotate: false }),
            }
          );
          if (provisionRes.ok) {
            const pj = (await provisionRes.json()) as {
              webhook: WorkflowWebhookRecord;
              plainHmacSecret?: string;
            };
            if (pj.webhook) setWebhook(pj.webhook);
            if (pj.plainHmacSecret) setPlainWebhookSecret(pj.plainHmacSecret);
          }
        }
        if (!silent) {
          setStatusBanner({
            ok: true,
            message: `Saved "${json.workflow.name}" (${json.workflow.status.toUpperCase()}).`,
          });
        }
        return json.workflow;
      } catch {
        if (!silent) {
          setStatusBanner({ ok: false, message: "Network error while saving workflow. Please retry." });
        }
        return null;
      } finally {
        setSaving(false);
        if (isPublishingAction) setPublishing(false);
      }
    },
    [activeWorkflow, rfEdges, rfNodes, webhook, wfName, wfTags]
  );

  // Clean 2-second draft auto-save while editing canvas nodes/tags/title
  useEffect(() => {
    if (!dirty || !activeWorkflow || saving || running) return;
    const timer = setTimeout(() => {
      void handleSaveWorkflow(undefined, true);
    }, 2000);
    return () => clearTimeout(timer);
  }, [activeWorkflow, dirty, handleSaveWorkflow, running, saving]);

  const onConnect = useCallback(
    (params: Connection) => {
      setRfEdges((eds) =>
        addEdge(
          {
            ...params,
            type: "wfEdge",
            data: {
              isSubEdge:
                params.targetHandle === "sub_model" ||
                params.targetHandle === "sub_memory" ||
                params.targetHandle === "sub_tool" ||
                params.targetHandle === "sub_mcp" ||
                params.targetHandle === "sub_knowledge",
              onInsertBetween: edgeHandlersRef.current.onInsertBetween,
              onDeleteEdge: edgeHandlersRef.current.onDeleteEdge,
            } satisfies InteractiveEdgeData,
            ...(params.sourceHandle ? { label: params.sourceHandle.toUpperCase() } : {}),
          },
          eds
        )
      );
      setDirty(true);
    },
    [setRfEdges]
  );

  const selectedGraphNode = useMemo<WorkflowGraphNode | null>(() => {
    const targetId = modalEditorNodeId ?? selectedNodeId;
    const found = rfNodes.find((n) => n.id === targetId);
    if (!found) return null;
    return {
      id: found.id,
      kind: found.data.kind,
      label: found.data.label,
      position: found.position,
      config: found.data.config,
      disabled: found.data.disabled,
      pinnedDataJson: found.data.pinnedDataJson,
      settings: found.data.settings,
    };
  }, [modalEditorNodeId, rfNodes, selectedNodeId]);

  const allGraphNodes = useMemo(
    () => fromReactFlowGraph(rfNodes, rfEdges).nodes,
    [rfNodes, rfEdges]
  );

  function handleAddNodeFromPalette(item: WorkflowPaletteItem) {
    const id = `${item.kind.split("_").pop()}_${Date.now().toString(36).slice(-4)}`;

    if (item.kind === "sticky_note") {
      const noteNode: Node<CanvasNodeData> = {
        id,
        type: "stickyNote",
        position: { x: 180 + ((rfNodes.length * 40) % 240), y: 40 },
        data: {
          label: "Sticky Note",
          kind: "sticky_note",
          config: { ...item.defaultConfig },
          ...nodeHandlersRef.current,
        },
      };
      setRfNodes((prev) => [...prev, noteNode]);
      setSelectedNodeId(id);
      setNodesDrawerOpen(false);
      setDirty(true);
      setMobilePane("canvas");
      return;
    }

    let nextPos = {
      x: 140 + ((rfNodes.length * 70) % 460),
      y: 140 + ((rfNodes.length * 50) % 220),
    };

    if (insertContext.kind === "after_node") {
      const src = rfNodes.find((n) => n.id === insertContext.sourceNodeId);
      if (src) {
        nextPos = { x: src.position.x + 290, y: src.position.y };
      }
    } else if (insertContext.kind === "between_edge") {
      const src = rfNodes.find((n) => n.id === insertContext.source);
      const tgt = rfNodes.find((n) => n.id === insertContext.target);
      if (src && tgt) {
        nextPos = {
          x: Math.round((src.position.x + tgt.position.x) / 2),
          y: Math.round((src.position.y + tgt.position.y) / 2),
        };
      }
    }

    const smart = buildSmartNodeDefaultsForAdd(item, allGraphNodes);
    const newNode: Node<CanvasNodeData> = {
      id,
      type: "wfNode",
      position: nextPos,
      data: {
        label: smart.label,
        kind: item.kind,
        config: smart.config,
        stepStatus: "idle",
        ...nodeHandlersRef.current,
      },
    };

    setRfNodes((prev) => [...prev, newNode]);

    if (insertContext.kind === "after_node") {
      setRfEdges((prev) => [
        ...prev,
        {
          id: `e_${Date.now().toString(36).slice(-5)}`,
          source: insertContext.sourceNodeId,
          target: id,
          type: "wfEdge",
          data: {
            onInsertBetween: edgeHandlersRef.current.onInsertBetween,
            onDeleteEdge: edgeHandlersRef.current.onDeleteEdge,
          } satisfies InteractiveEdgeData,
        },
      ]);
    } else if (insertContext.kind === "between_edge") {
      setRfEdges((prev) => [
        ...prev.filter((e) => e.id !== insertContext.edgeId),
        {
          id: `eb1_${Date.now().toString(36).slice(-4)}`,
          source: insertContext.source,
          target: id,
          ...(insertContext.sourceHandle ? { sourceHandle: insertContext.sourceHandle } : {}),
          type: "wfEdge",
          data: {
            onInsertBetween: edgeHandlersRef.current.onInsertBetween,
            onDeleteEdge: edgeHandlersRef.current.onDeleteEdge,
          } satisfies InteractiveEdgeData,
        },
        {
          id: `eb2_${Date.now().toString(36).slice(-4)}`,
          source: id,
          target: insertContext.target,
          type: "wfEdge",
          data: {
            onInsertBetween: edgeHandlersRef.current.onInsertBetween,
            onDeleteEdge: edgeHandlersRef.current.onDeleteEdge,
          } satisfies InteractiveEdgeData,
        },
      ]);
    }

    setInsertContext({ kind: "standalone" });
    setSelectedNodeId(id);
    setNodesDrawerOpen(false);
    setDirty(true);
    setMobilePane("canvas");
  }

  function handleAutoLayout() {
    const g = new dagre.graphlib.Graph();
    g.setDefaultEdgeLabel(() => ({}));
    g.setGraph({ rankdir: "LR", nodesep: 75, ranksep: 120 });
    rfNodes
      .filter((n) => n.type !== "stickyNote" && !n.data.kind.startsWith("sub_"))
      .forEach((n) => g.setNode(n.id, { width: 260, height: 120 }));
    rfEdges
      .filter((e) => !(e.data as InteractiveEdgeData | undefined)?.isSubEdge)
      .forEach((e) => {
        if (g.hasNode(e.source) && g.hasNode(e.target)) {
          g.setEdge(e.source, e.target);
        }
      });
    dagre.layout(g);
    setRfNodes((prev) =>
      prev.map((n) => {
        if (n.type === "stickyNote" || n.data.kind.startsWith("sub_")) return n;
        const pos = g.node(n.id);
        if (!pos) return n;
        return {
          ...n,
          position: { x: Math.round(pos.x - 130), y: Math.round(pos.y - 60) },
        };
      })
    );
    setDirty(true);
  }

  const handleTestRun = useCallback(
    async (targetNodeId?: string) => {
      if (!activeWorkflow) return;
      setRunning(true);
      setStatusBanner(null);
      try {
        await handleSaveWorkflow(undefined, true);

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
            body: JSON.stringify({
              triggerPayload,
              ...(targetNodeId ? { targetNodeId } : {}),
            }),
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
          setStatusBanner({ ok: false, message: json.error ?? "Workflow execution failed." });
          return;
        }
        applyStepStatusesToCanvas(json.steps);
        setRuns((prev) => [{ run: json.run!, steps: json.steps! }, ...prev].slice(0, 25));
        setBottomDockTab("logs");
        setBottomDockOpen(true);
        setStatusBanner({
          ok: json.run.status === "success" || json.run.status === "awaiting_approval",
          message:
            json.run.status === "awaiting_approval"
              ? "Paused at Human Approval Gate — review and Approve or Reject in Logs or Executions."
              : json.run.status === "success"
                ? `Run succeeded across ${json.steps.length} node(s) (${json.run.totalTokens} tokens). Click any node to view Input/Output.`
                : json.run.errorMessage ?? "Workflow failed on a node.",
        });
      } catch {
        setStatusBanner({ ok: false, message: "Network error while running workflow. Please retry." });
      } finally {
        setRunning(false);
      }
    },
    [activeWorkflow, applyStepStatusesToCanvas, handleSaveWorkflow, rfNodes]
  );

  const handleApprovalDecision = useCallback(
    async (runId: string, decision: "approve" | "reject") => {
      if (!activeWorkflow) return;
      setApprovalSubmitting(true);
      try {
        const res = await fetch(
          `/api/workflows/${encodeURIComponent(activeWorkflow.id)}/runs/${encodeURIComponent(runId)}/approve`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              decision,
              ...(approvalNote.trim() ? { note: approvalNote.trim() } : {}),
            }),
          }
        );
        const json = (await res.json()) as {
          ok?: boolean;
          run?: WorkflowRunRecord;
          steps?: WorkflowStepLogRecord[];
          error?: string;
        };
        if (!res.ok || !json.run || !json.steps) {
          setStatusBanner({ ok: false, message: json.error ?? "Approval update failed." });
          return;
        }
        setRuns((prev) =>
          prev.map((item) =>
            item.run.id === json.run!.id ? { run: json.run!, steps: json.steps! } : item
          )
        );
        if (runs[0]?.run.id === json.run.id || latestSteps.some((s) => s.runId === json.run!.id)) {
          applyStepStatusesToCanvas(json.steps);
        }
        setApprovalNote("");
        setStatusBanner({
          ok: json.run.status === "success" || json.run.status === "awaiting_approval",
          message:
            decision === "approve"
              ? json.run.status === "awaiting_approval"
                ? "Approved! Paused at the next approval gate."
                : `Approved & resumed cleanly (${json.steps.length} step(s)).`
              : "Run stopped at Human Approval Gate (Rejected).",
        });
      } finally {
        setApprovalSubmitting(false);
      }
    },
    [activeWorkflow, applyStepStatusesToCanvas, approvalNote, latestSteps, runs]
  );

  executeStepRef.current = (nodeId: string) => {
    void handleTestRun(nodeId);
  };

  // Keyboard shortcuts: N = Nodes Drawer, Shift+S = Sticky Note, Ctrl/Cmd+Enter = Execute, Esc = Close Modal
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      const target = e.target as HTMLElement | null;
      const inInput =
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable);

      if (e.key === "Escape") {
        if (
          modalEditorNodeId ||
          nodesDrawerOpen ||
          optionsMenuOpen ||
          embedModalOpen ||
          importModalOpen
        ) {
          setModalEditorNodeId(null);
          setNodesDrawerOpen(false);
          setOptionsMenuOpen(false);
          setEmbedModalOpen(false);
          setImportModalOpen(false);
        } else if (isFullscreen) {
          setIsFullscreen(false);
        }
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
        e.preventDefault();
        void handleTestRun();
        return;
      }
      if (inInput) return;
      if (e.key === "n" || e.key === "N") {
        e.preventDefault();
        setInsertContext({ kind: "standalone" });
        setNodesDrawerOpen((v) => !v);
      } else if (e.shiftKey && (e.key === "S" || e.key === "s")) {
        e.preventDefault();
        const sticky = WORKFLOW_NODE_PALETTE.find((p) => p.kind === "sticky_note");
        if (sticky) handleAddNodeFromPalette(sticky);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  });

  async function handleCreateNewWorkflow(duplicateFromCurrent = false) {
    setSaving(true);
    setOptionsMenuOpen(false);
    try {
      const currGraph = duplicateFromCurrent ? fromReactFlowGraph(rfNodes, rfEdges) : null;
      const res = await fetch("/api/workflows", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: duplicateFromCurrent
            ? `${wfName || "Workflow"} (Copy)`
            : `AI Workflow #${workflows.length + 1}`,
          nodes: currGraph ? currGraph.nodes : [],
          edges: currGraph ? currGraph.edges : [],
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
        setWfTags(json.workflow.tags ?? json.version.settings?.tags ?? []);
        setWebhook(null);
        setPlainWebhookSecret(null);
        setEvalCases(
          Array.isArray(json.version.settings?.evaluations)
            ? json.version.settings.evaluations
            : []
        );
        setEvalResults([]);
        setRfNodes(toCanvasNodes(json.version.nodes, new Map(), nodeHandlersRef.current));
        setRfEdges(toCanvasEdges(json.version.edges, new Map(), edgeHandlersRef.current));
        setSelectedNodeId(json.version.nodes[0]?.id ?? null);
        setLatestSteps([]);
        setDirty(false);
        setStatusBanner({
          ok: true,
          message: duplicateFromCurrent
            ? `Duplicated "${json.workflow.name}".`
            : `Created blank "${json.workflow.name}". Click + Add first step.`,
        });
      }
    } finally {
      setSaving(false);
    }
  }

  async function confirmDeleteWorkflow() {
    if (!deleteTarget || deletingWorkflow) return;
    setDeletingWorkflow(true);
    setOptionsMenuOpen(false);
    try {
      const res = await fetch(`/api/workflows/${encodeURIComponent(deleteTarget.id)}`, {
        method: "DELETE",
      });
      const json = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (!res.ok) {
        setStatusBanner({
          ok: false,
          message: json.error ?? `Could not delete "${deleteTarget.name}". Please retry.`,
        });
        return;
      }
      const deletedId = deleteTarget.id;
      const deletedName = deleteTarget.name;
      const remaining = workflows.filter((w) => w.id !== deletedId);
      setWorkflows(remaining);
      setAgentDirectory((prev) => prev.filter((item) => item.id !== deletedId));
      setDeleteTarget(null);

      if (activeWorkflow?.id === deletedId) {
        if (remaining[0]) {
          await loadWorkflowDetails(remaining[0].id);
        } else {
          setActiveWorkflow(null);
          setWfName("");
          setWfTags([]);
          setWebhook(null);
          setPlainWebhookSecret(null);
          setRfNodes([]);
          setRfEdges([]);
          setSelectedNodeId(null);
          setRuns([]);
          setLatestSteps([]);
          setEvalResults([]);
          setDirty(false);
        }
      }

      setStatusBanner({
        ok: true,
        message: `Deleted workflow "${deletedName}".`,
      });
    } catch {
      setStatusBanner({
        ok: false,
        message: `Network error while deleting "${deleteTarget.name}". Please retry.`,
      });
    } finally {
      setDeletingWorkflow(false);
    }
  }

  function handleExportJson() {
    if (!activeWorkflow) return;
    const { nodes, edges } = fromReactFlowGraph(rfNodes, rfEdges);
    const payload = exportWorkflowToPortableJson({
      name: wfName,
      description: activeWorkflow.description,
      tags: wfTags,
      nodes,
      edges,
    });
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${wfName.toLowerCase().replace(/[^a-z0-9]+/g, "-") || "workflow"}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setOptionsMenuOpen(false);
    setStatusBanner({
      ok: true,
      message: "Exported portable workflow JSON (all credential secrets stripped).",
    });
  }

  async function applyImportedJsonText(rawText: string, mode: "replace" | "create") {
    const validated = validateAndParseImportedWorkflowJson(rawText);
    if (!validated.ok) {
      setStatusBanner({ ok: false, message: validated.error });
      return;
    }

    if (mode === "create" || !activeWorkflow) {
      setSaving(true);
      try {
        const res = await fetch("/api/workflows", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: validated.data.name,
            description: validated.data.description,
            nodes: validated.data.nodes,
            edges: validated.data.edges,
          }),
        });
        const json = (await res.json()) as {
          ok?: boolean;
          workflow?: WorkflowRecord;
          version?: WorkflowVersionRecord;
          error?: string;
        };
        if (!res.ok || !json.workflow || !json.version) {
          setStatusBanner({ ok: false, message: json.error ?? "Failed to create imported workflow." });
          return;
        }
        setWorkflows((prev) => [json.workflow!, ...prev]);
        setActiveWorkflow(json.workflow);
        setWfName(json.workflow.name);
        setWfTags(validated.data.tags);
        setWebhook(null);
        setPlainWebhookSecret(null);
        setRfNodes(toCanvasNodes(json.version.nodes, new Map(), nodeHandlersRef.current));
        setRfEdges(toCanvasEdges(json.version.edges, new Map(), edgeHandlersRef.current));
        setSelectedNodeId(json.version.nodes[0]?.id ?? null);
        setLatestSteps([]);
        setDirty(false);
        setImportModalOpen(false);
        setImportJsonText("");
        setStatusBanner({
          ok: true,
          message: `Imported "${json.workflow.name}" as a new workflow (credentials stripped).`,
        });
      } finally {
        setSaving(false);
      }
      return;
    }

    setWfName(validated.data.name);
    setWfTags(validated.data.tags);
    setRfNodes(toCanvasNodes(validated.data.nodes, new Map(), nodeHandlersRef.current));
    setRfEdges(toCanvasEdges(validated.data.edges, new Map(), edgeHandlersRef.current));
    setSelectedNodeId(validated.data.nodes[0]?.id ?? null);
    setLatestSteps([]);
    setDirty(true);
    setImportModalOpen(false);
    setImportJsonText("");
    setStatusBanner({
      ok: true,
      message: "Replaced draft canvas from imported JSON (credentials stripped).",
    });
  }

  function handleImportJson(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const content = String(reader.result || "");
      if (importModalOpen) {
        setImportJsonText(content);
      } else {
        void applyImportedJsonText(content, importTargetMode);
      }
    };
    reader.readAsText(file);
    e.target.value = "";
  }

  function handlePinExecutionToEditor(steps: WorkflowStepLogRecord[]) {
    const stepMap = new Map(steps.map((s) => [s.nodeId, s]));
    setRfNodes((prev) =>
      prev.map((n) => {
        const log = stepMap.get(n.id);
        if (!log || log.output === undefined || log.output === null) return n;
        return {
          ...n,
          data: {
            ...n.data,
            pinnedDataJson: JSON.stringify(log.output, null, 2),
            stepStatus: log.status,
            durationMs: log.durationMs,
          },
        };
      })
    );
    setViewTab("editor");
    setDirty(true);
    setStatusBanner({
      ok: true,
      message: "Copied execution outputs as pinned mock data on the canvas for debugging.",
    });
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
            Build, test, and run visual AI helpers, shareable links, smart routers, and your own free AI key inside RoleLoop. Upgrade to <strong>RoleLoop Pro (₹199/mo)</strong> to unlock your private automation workspace.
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

  const filteredRuns = runs.filter((item) =>
    execFilter === "all" ? true : item.run.status === execFilter
  );
  const activeExec = filteredRuns[selectedExecIdx] ?? filteredRuns[0] ?? null;
  const latestWebhookRun = runs.find((item) => item.run.triggerType === "webhook") ?? null;
  const latestWebhookPayload =
    webhook?.lastCapturedPayload ?? latestWebhookRun?.run.triggerPayload ?? undefined;
  const latestWebhookCapturedAt =
    webhook?.lastCapturedAt ?? latestWebhookRun?.run.startedAt ?? null;
  const latestPendingApprovalRun =
    runs.find((item) => item.run.status === "awaiting_approval")?.run ?? null;
  const originUrl =
    typeof window !== "undefined" ? window.location.origin : "https://www.roleloop.in";
  const embedScriptCode = webhook
    ? `<!-- RoleLoop AI Workflow Chat Widget -->\n<script\n  src="${originUrl}/api/workflows/widget/${webhook.pathToken}"\n  async\n></script>`
    : "";

  return (
    <div
      className={
        isFullscreen
          ? viewTab === "editor"
            ? "fixed inset-0 z-[75] h-dvh bg-[var(--paper)] p-2 sm:p-3 pt-[env(safe-area-inset-top,0px)] pb-[env(safe-area-inset-bottom,0px)] sm:pt-3 sm:pb-3 flex flex-col gap-1.5 overflow-hidden"
            : "fixed inset-0 z-[75] h-dvh bg-[var(--paper)] p-2 sm:p-3 pt-[env(safe-area-inset-top,0px)] pb-[env(safe-area-inset-bottom,0px)] sm:pt-3 sm:pb-3 flex flex-col gap-1.5 overflow-y-auto"
          : viewTab === "editor"
            ? "flex flex-col gap-1.5 min-w-0 lg:[@media(min-height:640px)]:h-[calc(100dvh-72px)] lg:[@media(min-height:640px)]:overflow-hidden"
            : "flex flex-col gap-1.5 min-w-0"
      }
    >
      <input
        ref={importInputRef}
        type="file"
        accept="application/json"
        onChange={handleImportJson}
        className="hidden"
      />

      {/* Single-Row Top Studio Header */}
      <div className="shrink-0 rounded-xl border border-[var(--line-mid)] bg-[var(--surface)] px-2.5 py-1.5 shadow-[var(--sh-sm)] flex flex-wrap 2xl:flex-nowrap items-center justify-between gap-2 relative z-50">
        {/* Left: Workspace icon + Workflow switcher + Rename/Tags Popover */}
        <div className="flex items-center gap-1.5 min-w-0 relative">
          <span className="h-7 w-7 rounded-lg bg-[#4F46E5] text-white flex items-center justify-center shrink-0">
            <Workflow className="h-3.5 w-3.5" />
          </span>
          <select
            aria-label="Select workflow"
            value={activeWorkflow?.id ?? ""}
            disabled={workflows.length === 0}
            onChange={(e) => void loadWorkflowDetails(e.target.value)}
            className="min-h-[38px] sm:min-h-0 sm:h-7.5 rounded-lg border border-[var(--line-mid)] bg-[var(--paper-2)] px-2 text-base sm:text-xs font-extrabold text-[var(--ink)] max-w-[165px] xl:max-w-[210px] truncate disabled:opacity-60"
          >
            {workflows.length === 0 ? (
              <option value="">No workflows</option>
            ) : (
              workflows.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.name}
                </option>
              ))
            )}
          </select>
          <button
            type="button"
            aria-label="Rename or tag workflow"
            title="Rename or manage tags"
            disabled={!activeWorkflow}
            onClick={() => setRenamePopoverOpen((v) => !v)}
            className={`btn press min-h-[36px] min-w-[36px] sm:min-h-0 sm:min-w-0 !h-7.5 !w-7.5 !p-0 shrink-0 disabled:opacity-40 ${
              renamePopoverOpen ? "border-[#4F46E5] text-[#4F46E5]" : ""
            }`}
          >
            <Pencil className="h-3.5 w-3.5" />
          </button>
          {activeWorkflow && (
            <button
              type="button"
              aria-label="Delete workflow"
              title="Delete workflow"
              onClick={() => {
                setOptionsMenuOpen(false);
                setRenamePopoverOpen(false);
                setDeleteTarget({ id: activeWorkflow.id, name: activeWorkflow.name });
              }}
              className="btn press min-h-[36px] min-w-[36px] sm:min-h-0 sm:min-w-0 !h-7.5 !w-7.5 !p-0 shrink-0 hover:!border-rose-500/50 hover:!bg-rose-500/10 hover:!text-rose-600 dark:hover:!text-rose-300"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          )}

          {renamePopoverOpen && (
            <div className="absolute left-0 top-9 z-50 w-[min(18rem,calc(100vw-2rem))] rounded-xl border border-[var(--line-mid)] bg-[var(--surface)] shadow-xl p-3 space-y-2.5 origin-top-left transition-transform duration-150">
              <div className="flex items-center justify-between">
                <span className="font-mono text-[10px] font-extrabold uppercase tracking-wider text-[var(--ink-3)]">
                  {tenantId.startsWith("org:") ? "Org" : "Personal"} Workflow
                </span>
                <button
                  type="button"
                  onClick={() => setRenamePopoverOpen(false)}
                  className="text-xs font-bold text-[var(--ink-3)] hover:text-[var(--ink)] cursor-pointer"
                >
                  Done
                </button>
              </div>
              <div>
                <label className="block text-[10.5px] font-bold text-[var(--ink-2)] mb-1">
                  Workflow Name
                </label>
                <input
                  aria-label="Workflow name"
                  value={wfName}
                  onChange={(e) => {
                    setWfName(e.target.value);
                    setDirty(true);
                  }}
                  className="w-full min-h-[40px] sm:min-h-0 sm:h-8 rounded-lg border border-[var(--line-mid)] bg-[var(--field)] px-2.5 text-base sm:text-xs font-bold text-[var(--ink)]"
                />
              </div>
              <div className="space-y-1.5">
                <span className="block text-[10.5px] font-bold text-[var(--ink-2)]">Tags</span>
                <div className="flex flex-wrap items-center gap-1">
                  {wfTags.map((tag) => (
                    <span
                      key={tag}
                      className="inline-flex items-center gap-1 rounded-full border border-[var(--line-soft)] bg-[var(--paper-2)] px-2 py-0.5 text-[10px] font-bold text-[var(--ink-2)]"
                    >
                      {tag}
                      <button
                        type="button"
                        onClick={() => {
                          setWfTags((prev) => prev.filter((t) => t !== tag));
                          setDirty(true);
                        }}
                        className="hover:text-rose-500 cursor-pointer"
                      >
                        ×
                      </button>
                    </span>
                  ))}
                  {addingTag ? (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        const clean = newTagInput.trim();
                        if (clean && !wfTags.includes(clean)) {
                          setWfTags((prev) => [...prev, clean].slice(0, 8));
                          setDirty(true);
                        }
                        setNewTagInput("");
                        setAddingTag(false);
                      }}
                    >
                      <input
                        autoFocus
                        value={newTagInput}
                        onChange={(e) => setNewTagInput(e.target.value)}
                        onBlur={() => setAddingTag(false)}
                        placeholder="Tag..."
                        className="h-6 w-20 rounded-full border border-[#4F46E5] bg-[var(--field)] px-2 text-[10px] font-bold focus-visible:outline-2 focus-visible:outline-[var(--accent)] focus-visible:outline-offset-1"
                      />
                    </form>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setAddingTag(true)}
                      className="inline-flex items-center gap-0.5 rounded-full border border-dashed border-[var(--line-mid)] px-2 py-0.5 text-[10px] font-bold text-[var(--ink-3)] hover:text-[#4F46E5] cursor-pointer"
                    >
                      <Tag className="h-2.5 w-2.5" />
                      Tag
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Center: Segmented Editor | Executions | Evaluations | Published Agents Switch */}
        <div className="flex overflow-x-auto no-scrollbar sm:inline-flex items-center rounded-lg border border-[var(--line-mid)] bg-[var(--paper-2)] p-0.5 gap-0.5 w-full sm:w-auto max-w-full">
          <button
            type="button"
            onClick={() => setViewTab("editor")}
            className={`min-h-[38px] sm:min-h-0 justify-center rounded-md px-1.5 sm:px-2 py-1 text-[10.5px] sm:text-[11px] font-extrabold inline-flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap ${
              viewTab === "editor"
                ? "bg-[var(--surface)] text-[var(--ink)] shadow-xs"
                : "text-[var(--ink-3)] hover:text-[var(--ink)]"
            }`}
          >
            <RoleLoopIsoIcon name="wf_editor" size={14} />
            Editor
          </button>
          <button
            type="button"
            onClick={() => setViewTab("executions")}
            className={`min-h-[38px] sm:min-h-0 justify-center rounded-md px-1.5 sm:px-2 py-1 text-[10.5px] sm:text-[11px] font-extrabold inline-flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap ${
              viewTab === "executions"
                ? "bg-[var(--surface)] text-[var(--ink)] shadow-xs"
                : "text-[var(--ink-3)] hover:text-[var(--ink)]"
            }`}
          >
            <RoleLoopIsoIcon name="wf_runs" size={14} />
            <span className="sm:hidden">Runs</span>
            <span className="hidden sm:inline">Executions ({runs.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setViewTab("evaluations")}
            className={`min-h-[38px] sm:min-h-0 justify-center rounded-md px-1.5 sm:px-2 py-1 text-[10.5px] sm:text-[11px] font-extrabold inline-flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap ${
              viewTab === "evaluations"
                ? "bg-[var(--surface)] text-[var(--ink)] shadow-xs"
                : "text-[var(--ink-3)] hover:text-[var(--ink)]"
            }`}
          >
            <RoleLoopIsoIcon name="wf_evals" size={14} />
            <span className="sm:hidden">Evals</span>
            <span className="hidden sm:inline">Evaluations</span>
          </button>
          <button
            type="button"
            onClick={() => setViewTab("agents")}
            className={`min-h-[38px] sm:min-h-0 justify-center rounded-md px-1.5 sm:px-2 py-1 text-[10.5px] sm:text-[11px] font-extrabold inline-flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap ${
              viewTab === "agents"
                ? "bg-[var(--surface)] text-[var(--ink)] shadow-xs"
                : "text-[var(--ink-3)] hover:text-[var(--ink)]"
            }`}
          >
            <RoleLoopIsoIcon name="wf_live" size={14} />
            <span className="sm:hidden">Live</span>
            <span className="hidden sm:inline">Published Agents</span>
          </button>
        </div>

        {/* Right: Primary Studio Actions */}
        <div className="flex flex-wrap items-center justify-end gap-1.5 relative max-w-full">
          {activeWorkflow && (
            <button
              type="button"
              disabled={saving || publishing}
              onClick={() =>
                void handleSaveWorkflow(
                  activeWorkflow.status === "published" ? "draft" : "published"
                )
              }
              className={`min-h-[36px] min-w-[36px] sm:min-h-0 sm:min-w-0 h-7.5 rounded-full border px-2.5 text-[11px] font-extrabold inline-flex items-center gap-1 cursor-pointer disabled:opacity-70 transition-[background-color,border-color,transform] duration-150 ease-out active:scale-[0.97] ${
                publishing
                  ? "border-[#4F46E5]/40 bg-[#4F46E5]/12 text-[#4F46E5] dark:text-[#A5B4FC]"
                  : activeWorkflow.status === "published"
                    ? "border-emerald-500/40 bg-emerald-500/12 text-emerald-700 dark:text-emerald-300"
                    : "border-amber-500/40 bg-amber-500/12 text-amber-700 dark:text-amber-300"
              }`}
            >
              {publishing && <Loader2 className="h-3 w-3 animate-spin shrink-0" />}
              {publishing
                ? "Publishing..."
                : activeWorkflow.status === "published"
                  ? "Published ✓"
                  : "Publish"}
            </button>
          )}

          <Button
            type="button"
            size="sm"
            aria-label="Templates"
            onClick={() => setTemplatesOpen(true)}
            className="min-h-[36px] min-w-[36px] sm:min-h-0 sm:min-w-0 !h-7.5 !px-2.5 text-[11px] rounded-full"
          >
            <LayoutTemplate className="h-3.5 w-3.5 text-[#4F46E5] dark:text-[#A5B4FC]" />
            <span className="hidden sm:inline">Templates</span>
            <span className="rounded-full bg-[#4F46E5]/12 dark:bg-[#818CF8]/20 text-[#4338CA] dark:text-[#C7D2FE] px-1.5 py-0.5 font-mono text-[9.5px] font-black leading-none tabular-nums">
              {WORKFLOW_STARTER_TEMPLATES.length}
            </span>
          </Button>
          <Button type="button" size="sm" onClick={() => setVaultOpen(true)} className="min-h-[36px] min-w-[36px] sm:min-h-0 sm:min-w-0 !h-7.5 !px-2 text-[11px] rounded-full">
            <KeyRound className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Vault ({credentials.length})</span>
          </Button>
          <Button
            type="button"
            size="sm"
            disabled={saving}
            onClick={() => void handleSaveWorkflow()}
            className="min-h-[36px] min-w-[36px] sm:min-h-0 sm:min-w-0 !h-7.5 !px-2.5 text-[11px] rounded-full"
          >
            <Save className="h-3.5 w-3.5" />
            <span className="hidden md:inline">
              {saving ? "Saving..." : dirty ? "Save*" : "Saved"}
            </span>
          </Button>
          <Button
            type="button"
            size="sm"
            onClick={() => setIsFullscreen((v) => !v)}
            aria-label={isFullscreen ? "Exit Fullscreen Console" : "Enter Fullscreen Console"}
            className="min-h-[36px] min-w-[36px] sm:min-h-0 sm:min-w-0 !h-7.5 !px-2 text-[11px] rounded-full"
          >
            {isFullscreen ? (
              <Minimize2 className="h-3.5 w-3.5" />
            ) : (
              <Maximize2 className="h-3.5 w-3.5" />
            )}
          </Button>

          {/* ... Options Menu (New, Duplicate, Export, Import, Delete) */}
          <button
            type="button"
            aria-label="Workflow options menu"
            onClick={() => setOptionsMenuOpen((v) => !v)}
            className="btn press min-h-[36px] min-w-[36px] sm:min-h-0 sm:min-w-0 !h-7.5 !w-7.5 !p-0 rounded-full"
          >
            <MoreHorizontal className="h-4 w-4" />
          </button>

          {optionsMenuOpen && (
            <div className="absolute right-0 top-9 z-50 w-48 rounded-xl border border-[var(--line-mid)] bg-[var(--surface)] shadow-xl p-1 text-xs">
              <button
                type="button"
                onClick={() => {
                  setOptionsMenuOpen(false);
                  void handleCreateNewWorkflow(false);
                }}
                className="w-full flex items-center gap-2 rounded-lg px-2.5 py-1.5 hover:bg-[var(--paper-2)] text-left font-bold cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5 text-[#4F46E5]" /> New Blank Workflow
              </button>
              <button
                type="button"
                onClick={() => void handleCreateNewWorkflow(true)}
                className="w-full flex items-center gap-2 rounded-lg px-2.5 py-1.5 hover:bg-[var(--paper-2)] text-left font-bold cursor-pointer"
              >
                <Copy className="h-3.5 w-3.5" /> Duplicate Workflow
              </button>
              <button
                type="button"
                onClick={handleExportJson}
                className="w-full flex items-center gap-2 rounded-lg px-2.5 py-1.5 hover:bg-[var(--paper-2)] text-left font-bold cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" /> Export JSON
              </button>
              <button
                type="button"
                onClick={() => {
                  setOptionsMenuOpen(false);
                  setImportModalOpen(true);
                }}
                className="w-full flex items-center gap-2 rounded-lg px-2.5 py-1.5 hover:bg-[var(--paper-2)] text-left font-bold cursor-pointer"
              >
                <Upload className="h-3.5 w-3.5" /> Import JSON
              </button>
              {activeWorkflow && (
                <button
                  type="button"
                  onClick={() => {
                    setOptionsMenuOpen(false);
                    setDeleteTarget({ id: activeWorkflow.id, name: activeWorkflow.name });
                  }}
                  className="w-full flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-left font-bold text-rose-600 dark:text-rose-300 hover:bg-rose-500/10 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5 shrink-0" /> Delete Workflow
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {publishing && (
        <div
          role="status"
          aria-live="polite"
          className="shrink-0 rounded-xl border border-[#4F46E5]/30 bg-[#4F46E5]/[0.08] px-3 py-1.5 flex items-center gap-2 text-xs font-bold text-[#4F46E5] dark:text-[#A5B4FC]"
        >
          <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" />
          <span>Publishing live AI agent &amp; generating shareable Chat and Form URLs...</span>
        </div>
      )}

      {!publishing && activeWorkflow?.status === "published" && webhook && (
        <div className="shrink-0 rounded-xl border border-emerald-500/25 bg-emerald-500/[0.06] px-2.5 py-1 flex flex-wrap lg:flex-nowrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 min-w-0 flex-1">
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-600 text-white px-2 py-0.5 font-mono text-[9.5px] font-extrabold uppercase tracking-wider shrink-0">
              <Globe className="h-3 w-3" />
              Live
            </span>
            <span className="font-mono text-[11px] font-bold text-[var(--ink)] truncate">
              {typeof window !== "undefined" ? window.location.origin : "https://www.roleloop.in"}
              /chat/{webhook.pathToken}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-1.5 w-full lg:w-auto lg:shrink-0">
            <Link
              href={`/chat/${webhook.pathToken}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 rounded-full bg-emerald-600 hover:bg-emerald-500 text-white px-2.5 py-0.5 min-h-[36px] sm:min-h-0 h-6.5 text-[11px] font-extrabold no-underline whitespace-nowrap shrink-0 transition-colors"
            >
              <MessageSquare className="h-3 w-3" />
              Open Live Chat
            </Link>
            <Link
              href={`/forms/${webhook.pathToken}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 rounded-full bg-[#4F46E5] hover:bg-[#4338CA] text-white px-2.5 py-0.5 min-h-[36px] sm:min-h-0 h-6.5 text-[11px] font-extrabold no-underline whitespace-nowrap shrink-0 transition-colors"
            >
              <ExternalLink className="h-3 w-3" />
              Open Form
            </Link>
            <div ref={shareEmbedMenuRef} className="relative">
              <button
                type="button"
                aria-haspopup="menu"
                aria-expanded={shareEmbedMenuOpen}
                onClick={() => setShareEmbedMenuOpen((v) => !v)}
                className="btn press min-h-[36px] sm:min-h-0 !h-6.5 !px-2.5 text-[10.5px] rounded-full whitespace-nowrap shrink-0"
              >
                <Copy className="h-3 w-3" />
                {copiedLiveUrl ? "Copied ✓" : "Share / Embed ▾"}
              </button>
              {shareEmbedMenuOpen && (
                <div
                  role="menu"
                  aria-label="Share and embed workflow links"
                  className="rl-popover-enter absolute left-0 sm:left-auto sm:right-0 top-[calc(100%+6px)] z-50 w-52 rounded-xl border border-[var(--line-mid)] bg-[var(--surface)] p-1.5 shadow-[var(--sh-xl)]"
                >
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      const origin =
                        typeof window !== "undefined" ? window.location.origin : "https://www.roleloop.in";
                      void navigator.clipboard?.writeText(`${origin}/chat/${webhook.pathToken}`);
                      setCopiedLiveUrl("page");
                      setShareEmbedMenuOpen(false);
                      setTimeout(() => setCopiedLiveUrl(null), 1800);
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-semibold text-[var(--ink)] hover:bg-[var(--paper-2)] cursor-pointer"
                  >
                    <Copy className="h-3.5 w-3.5 shrink-0" />
                    {copiedLiveUrl === "page" ? "Copied ✓" : "Copy Chat URL"}
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      void navigator.clipboard?.writeText(embedScriptCode);
                      setCopiedLiveUrl("embed");
                      setShareEmbedMenuOpen(false);
                      setEmbedModalOpen(true);
                      setTimeout(() => setCopiedLiveUrl(null), 1800);
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-semibold text-[#4F46E5] hover:bg-[var(--paper-2)] cursor-pointer"
                  >
                    <Code2 className="h-3.5 w-3.5 shrink-0" />
                    Copy Embed &lt;script&gt;
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      const origin =
                        typeof window !== "undefined" ? window.location.origin : "https://www.roleloop.in";
                      void navigator.clipboard?.writeText(
                        `${origin}/api/webhooks/workflows/${webhook.pathToken}`
                      );
                      setCopiedLiveUrl("webhook");
                      setShareEmbedMenuOpen(false);
                      setTimeout(() => setCopiedLiveUrl(null), 1800);
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-semibold text-[var(--ink)] hover:bg-[var(--paper-2)] cursor-pointer"
                  >
                    <Copy className="h-3.5 w-3.5 shrink-0" />
                    {copiedLiveUrl === "webhook" ? "Copied API ✓" : "Copy API Webhook"}
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {statusBanner && viewTab !== "editor" && (
        <div
          className={`shrink-0 rounded-xl border px-3 py-1.5 text-xs flex items-center justify-between gap-2 ${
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

      {viewTab === "agents" ? (
        /* PUBLISHED AGENTS CONTROL CENTER VIEW */
        <div className="rounded-xl border border-[var(--line-mid)] bg-[var(--surface)] p-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[var(--line-soft)]">
            <div className="min-w-0">
              <h2 className="text-sm font-extrabold text-[var(--ink)] flex items-center gap-2">
                <Globe className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                Published Agents &amp; Workflow Directory ({agentDirectory.length || workflows.length})
              </h2>
              <p className="text-xs text-[var(--ink-3)] mt-0.5">
                Launch live chat portals, copy hosted form links or embed widgets, and jump directly into any workflow flow.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                size="sm"
                onClick={() => void loadAgentsDirectory()}
                disabled={directoryLoading}
                className="!h-8 !px-3 text-xs"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${directoryLoading ? "animate-spin" : ""}`} />
                {directoryLoading ? "Refreshing..." : "Refresh"}
              </Button>
              <Button
                type="button"
                variant="primary"
                size="sm"
                onClick={() => setViewTab("editor")}
                className="!h-8 !px-3 text-xs"
              >
                Back to Editor
              </Button>
            </div>
          </div>

          {directoryLoading && agentDirectory.length === 0 ? (
            <div aria-busy="true" className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {[0, 1, 2, 3].map((i) => (
                <div
                  key={i}
                  className="rounded-xl border border-[var(--line-soft)] bg-[var(--surface)] p-4 space-y-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <SkeletonBlock className="h-4 w-36" />
                    <SkeletonBlock className="h-5 w-14 rounded-full" />
                  </div>
                  <SkeletonBlock className="h-3 w-full" />
                  <SkeletonBlock className="h-3 w-2/3" />
                </div>
              ))}
            </div>
          ) : (agentDirectory.length === 0 && workflows.length === 0) ? (
            <AnimatedEmptyState
              className="py-10"
              title="No workflows found yet."
              description="Create one in the Editor or start from a template."
              action={
                <Button type="button" size="sm" onClick={() => setViewTab("editor")}>
                  Go to Canvas Editor
                </Button>
              }
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {(agentDirectory.length > 0
                ? agentDirectory
                : workflows.map((wf) => ({
                    id: wf.id,
                    name: wf.name,
                    description: wf.description ?? "",
                    status: wf.status,
                    pathToken: wf.id === activeWorkflow?.id ? webhook?.pathToken ?? null : null,
                    runCount: wf.id === activeWorkflow?.id ? runs.length : 0,
                    totalTokens: 0,
                    lastRunStatus: null,
                    updatedAt: wf.updatedAt,
                    nodeCount: wf.id === activeWorkflow?.id ? rfNodes.length : 0,
                  }))
              ).map((item) => {
                const isPublished = item.status === "published";
                const canOpenLive = isPublished && Boolean(item.pathToken);
                const chatPath = item.pathToken ? `/chat/${item.pathToken}` : "";
                const formPath = item.pathToken ? `/forms/${item.pathToken}` : "";
                const itemEmbedScript = item.pathToken
                  ? `<!-- RoleLoop AI Workflow Chat Widget -->\n<script\n  src="${originUrl}/api/workflows/widget/${item.pathToken}"\n  async\n></script>`
                  : "";

                return (
                  <article
                    key={item.id}
                    className="rounded-xl border border-[var(--line-soft)] bg-[var(--paper-2)]/60 p-4 flex flex-col justify-between gap-3 min-w-0"
                  >
                    <div className="space-y-2 min-w-0">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          <h3 className="text-sm font-extrabold text-[var(--ink)] break-words">
                            {item.name}
                          </h3>
                          <p className="text-xs text-[var(--ink-2)] mt-0.5 break-words">
                            {item.description || "AI agent & automation workflow."}
                          </p>
                        </div>
                        <span
                          className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 font-mono text-[10.5px] font-extrabold shrink-0 ${
                            isPublished
                              ? "border-emerald-500/35 bg-emerald-500/12 text-emerald-700 dark:text-emerald-300"
                              : "border-amber-500/35 bg-amber-500/12 text-amber-700 dark:text-amber-300"
                          }`}
                        >
                          {isPublished ? "Published" : "Draft"}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono text-[var(--ink-3)]">
                        <span className="rounded-md border border-[var(--line-soft)] bg-[var(--surface)] px-2 py-0.5 text-[var(--ink-2)] tabular-nums">
                          {item.runCount} {item.runCount === 1 ? "run" : "runs"}
                        </span>
                        <span className="rounded-md border border-[var(--line-soft)] bg-[var(--surface)] px-2 py-0.5 text-[var(--ink-2)] tabular-nums">
                          {item.nodeCount} {item.nodeCount === 1 ? "node" : "nodes"}
                        </span>
                        <span>
                          Updated {new Date(item.updatedAt).toLocaleDateString()}
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-[var(--line-soft)]">
                      {canOpenLive ? (
                        <Link
                          href={chatPath}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white px-2.5 h-7.5 text-[11px] font-extrabold no-underline transition-colors"
                        >
                          <MessageSquare className="h-3 w-3" />
                          Open Live Chat
                          <ExternalLink className="h-2.5 w-2.5 opacity-80" />
                        </Link>
                      ) : (
                        <button
                          type="button"
                          disabled
                          title="Publish this workflow to activate live chat"
                          className="inline-flex items-center gap-1 rounded-lg border border-[var(--line-soft)] bg-[var(--surface)] text-[var(--ink-3)] px-2.5 h-7.5 text-[11px] font-bold opacity-60 cursor-not-allowed"
                        >
                          <MessageSquare className="h-3 w-3" />
                          Open Live Chat
                        </button>
                      )}

                      <button
                        type="button"
                        disabled={!canOpenLive}
                        onClick={() => {
                          if (!canOpenLive) return;
                          void navigator.clipboard?.writeText(`${originUrl}${chatPath}`);
                          setCopiedAgentAction(`chat:${item.id}`);
                          setTimeout(() => setCopiedAgentAction(null), 1800);
                        }}
                        className="btn press !h-7.5 !px-2.5 text-[11px] disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        {copiedAgentAction === `chat:${item.id}` ? (
                          <Check className="h-3 w-3 text-emerald-600" />
                        ) : (
                          <Copy className="h-3 w-3" />
                        )}
                        {copiedAgentAction === `chat:${item.id}` ? "Copied ✓" : "Copy Chat URL"}
                      </button>

                      {canOpenLive ? (
                        <Link
                          href={formPath}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 rounded-lg bg-[#4F46E5] hover:bg-[#4338CA] text-white px-2.5 h-7.5 text-[11px] font-extrabold no-underline transition-colors"
                        >
                          <ExternalLink className="h-3 w-3" />
                          Open Form
                        </Link>
                      ) : (
                        <button
                          type="button"
                          disabled
                          title="Publish this workflow to activate hosted form"
                          className="inline-flex items-center gap-1 rounded-lg border border-[var(--line-soft)] bg-[var(--surface)] text-[var(--ink-3)] px-2.5 h-7.5 text-[11px] font-bold opacity-60 cursor-not-allowed"
                        >
                          <ExternalLink className="h-3 w-3" />
                          Open Form
                        </button>
                      )}

                      <button
                        type="button"
                        disabled={!canOpenLive}
                        onClick={() => {
                          if (!canOpenLive || !itemEmbedScript) return;
                          void navigator.clipboard?.writeText(itemEmbedScript);
                          setCopiedAgentAction(`embed:${item.id}`);
                          setTimeout(() => setCopiedAgentAction(null), 1800);
                        }}
                        className="btn press !h-7.5 !px-2.5 text-[11px] text-[#4F46E5] border-[#4F46E5]/35 disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        {copiedAgentAction === `embed:${item.id}` ? (
                          <Check className="h-3 w-3 text-emerald-600" />
                        ) : (
                          <Code2 className="h-3 w-3" />
                        )}
                        {copiedAgentAction === `embed:${item.id}`
                          ? "Copied <script> ✓"
                          : "Copy Embed <script>"}
                      </button>

                      <button
                        type="button"
                        aria-label={`Delete ${item.name}`}
                        title={`Delete ${item.name}`}
                        onClick={() => setDeleteTarget({ id: item.id, name: item.name })}
                        className="inline-flex items-center gap-1 rounded-lg border border-rose-500/30 bg-rose-500/8 hover:bg-rose-500/15 text-rose-600 dark:text-rose-300 px-2 h-7.5 text-[11px] font-bold cursor-pointer transition-colors"
                      >
                        <Trash2 className="h-3 w-3" />
                        Delete
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          void loadWorkflowDetails(item.id);
                          setViewTab("editor");
                        }}
                        className="inline-flex items-center gap-1 rounded-lg border border-[var(--line-mid)] bg-[var(--surface)] hover:border-[#4F46E5] text-[var(--ink)] px-2.5 h-7.5 text-[11px] font-extrabold cursor-pointer transition-colors ml-auto"
                      >
                        Edit Flow &rarr;
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      ) : viewTab === "evaluations" ? (
        /* EVALUATIONS DATASET & A/B COMPARE SCORER VIEW */
        <div className="rounded-xl border border-[var(--line-mid)] bg-[var(--surface)] p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[var(--line-soft)]">
            <div>
              <h2 className="text-sm font-extrabold text-[var(--ink)]">
                Workflow Evaluations ({evalCases.length} cases)
              </h2>
              <p className="text-xs text-[var(--ink-3)]">
                Test your workflow and AI Agent across multiple input scenarios or compare Prompt/Model A vs B side by side.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                size="sm"
                onClick={() => setEvalCompareMode((v) => !v)}
                className={
                  evalCompareMode
                    ? "!border-[#4F46E5] !bg-[#4F46E5]/10 !text-[#4F46E5]"
                    : ""
                }
              >
                <FlaskConical className="h-3.5 w-3.5" />
                {evalCompareMode ? "A/B Compare: ON" : "A/B Compare Mode"}
              </Button>
              <Button
                type="button"
                size="sm"
                onClick={() =>
                  setEvalCases((prev) => [
                    ...prev,
                    {
                      id: `ev_${Date.now().toString(36).slice(-4)}`,
                      name: `Test Case #${prev.length + 1}`,
                      inputJson: '{"message":"Standard inquiry"}',
                      expectedContains: "",
                    },
                  ])
                }
              >
                <Plus className="h-3.5 w-3.5" />
                Add Case
              </Button>
              <Button
                type="button"
                variant="primary"
                size="sm"
                disabled={evalRunning || !activeWorkflow}
                onClick={async () => {
                  if (!activeWorkflow) return;
                  setEvalRunning(true);
                  try {
                    await handleSaveWorkflow(undefined, true);
                    const res = await fetch(
                      `/api/workflows/${encodeURIComponent(activeWorkflow.id)}/eval`,
                      {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({
                          cases: evalCases,
                          ...(evalCompareMode
                            ? {
                                variantA: evalVariantA,
                                variantB: evalVariantB,
                              }
                            : {}),
                        }),
                      }
                    );
                    const json = (await res.json()) as {
                      ok?: boolean;
                      passedCount?: number;
                      total?: number;
                      results?: Array<{
                        id: string;
                        name: string;
                        passed: boolean;
                        durationMs: number;
                        totalTokens?: number;
                        actualPreview: string;
                      }>;
                      summaryA?: {
                        label: string;
                        passedCount: number;
                        total: number;
                        passRatePct: number;
                        avgLatencyMs: number;
                        totalTokens: number;
                      };
                      resultsB?: Array<{
                        id: string;
                        name: string;
                        passed: boolean;
                        durationMs: number;
                        totalTokens?: number;
                        actualPreview: string;
                      }>;
                      summaryB?: {
                        label: string;
                        passedCount: number;
                        total: number;
                        passRatePct: number;
                        avgLatencyMs: number;
                        totalTokens: number;
                      };
                    };
                    if (res.ok && json.results) {
                      setEvalResults(json.results);
                      if (json.summaryA) {
                        setEvalCompareData({
                          summaryA: json.summaryA,
                          summaryB: json.summaryB,
                          resultsB: json.resultsB,
                        });
                      } else {
                        setEvalCompareData(null);
                      }
                      setStatusBanner({
                        ok: json.passedCount === json.total,
                        message: json.summaryB
                          ? `A/B Eval done: A=${json.summaryA?.passRatePct ?? 0}% vs B=${json.summaryB.passRatePct}%`
                          : `Evaluations finished: ${json.passedCount}/${json.total} passed.`,
                      });
                    }
                  } finally {
                    setEvalRunning(false);
                  }
                }}
              >
                {evalRunning ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Play className="h-3.5 w-3.5" />
                )}
                {evalCompareMode ? "Run A/B Comparison" : "Run Evaluation Suite"}
              </Button>
            </div>
          </div>

          {evalCompareMode && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 rounded-xl bg-[#4F46E5]/[0.04] p-3 text-xs">
              {(
                [
                  {
                    key: "A",
                    state: evalVariantA,
                    setter: setEvalVariantA,
                    badge: "bg-slate-800 text-white",
                  },
                  {
                    key: "B",
                    state: evalVariantB,
                    setter: setEvalVariantB,
                    badge: "bg-[#4F46E5] text-white",
                  },
                ] as const
              ).map(({ key, state, setter, badge }) => (
                <div
                  key={key}
                  className="rounded-xl border border-[var(--line-soft)] bg-[var(--surface)] p-3 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className={`rounded-full px-2 py-0.5 font-mono text-[10px] font-extrabold ${badge}`}>
                      Variant {key}
                    </span>
                    <input
                      value={state.label}
                      onChange={(e) => setter((prev) => ({ ...prev, label: e.target.value }))}
                      className="flex-1 h-10 sm:h-7 rounded border border-[var(--line-mid)] bg-[var(--field)] px-2 text-base sm:text-xs font-bold"
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <select
                      value={state.provider}
                      onChange={(e) =>
                        setter((prev) => ({
                          ...prev,
                          provider: e.target.value as NonNullable<WorkflowNodeConfig["provider"]>,
                        }))
                      }
                      className="h-10 sm:h-7 rounded border border-[var(--line-mid)] bg-[var(--field)] px-2 text-base sm:text-xs"
                    >
                      <option value="flash_api">Flash LLM Engine</option>
                      <option value="chat_v1">Chat Completions (/v1)</option>
                      <option value="messages_v1">Messages Reasoning API</option>
                      <option value="local_v1">Local / Custom (/v1)</option>
                    </select>
                    <input
                      value={state.model}
                      onChange={(e) => setter((prev) => ({ ...prev, model: e.target.value }))}
                      placeholder="Model override (optional)"
                      className="h-10 sm:h-7 rounded border border-[var(--line-mid)] bg-[var(--field)] px-2 font-mono text-base sm:text-xs"
                    />
                  </div>
                  <textarea
                    rows={2}
                    value={state.systemPrompt}
                    onChange={(e) => setter((prev) => ({ ...prev, systemPrompt: e.target.value }))}
                    placeholder={
                      key === "A"
                        ? "Optional System Prompt override for A (blank = canvas default)"
                        : "System Prompt for Variant B..."
                    }
                    className="w-full rounded border border-[var(--line-mid)] bg-[var(--field)] p-2 text-base sm:text-xs"
                  />
                </div>
              ))}
            </div>
          )}

          {evalCompareMode && evalCompareData?.summaryB && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              {[evalCompareData.summaryA, evalCompareData.summaryB].map((sum, idx) => (
                <div
                  key={sum.label + idx}
                  className={`rounded-xl border p-3 flex items-center justify-between gap-2 ${
                    idx === 1 && sum.passRatePct >= evalCompareData.summaryA.passRatePct
                      ? "border-[#4F46E5]/50 bg-[#4F46E5]/[0.06]"
                      : "border-[var(--line-soft)] bg-[var(--paper-2)]"
                  }`}
                >
                  <div>
                    <p className="font-extrabold text-[var(--ink)]">{sum.label}</p>
                    <p className="text-[11px] text-[var(--ink-3)]">
                      {sum.passedCount}/{sum.total} cases passed · Avg {sum.avgLatencyMs}ms · {sum.totalTokens} tokens
                    </p>
                  </div>
                  <span className="rounded-full bg-[var(--surface)] border border-[var(--line-mid)] px-2.5 py-1 font-mono text-sm font-black text-[var(--ink)]">
                    {sum.passRatePct}%
                  </span>
                </div>
              ))}
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
            <div className="space-y-2">
              {evalCases.map((c, idx) => (
                <div
                  key={c.id}
                  className="rounded-xl border border-[var(--line-soft)] bg-[var(--paper-2)] p-3 space-y-2 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <input
                      value={c.name}
                      onChange={(e) =>
                        setEvalCases((prev) =>
                          prev.map((row, rIdx) =>
                            rIdx === idx ? { ...row, name: e.target.value } : row
                          )
                        )
                      }
                      className="flex-1 min-h-[40px] sm:min-h-0 sm:h-7 rounded border border-[var(--line-mid)] bg-[var(--field)] px-2 text-base sm:text-xs font-bold"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setEvalCases((prev) => prev.filter((_, rIdx) => rIdx !== idx))
                      }
                      className="btn press !h-7 !px-2 text-rose-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <textarea
                    rows={2}
                    value={c.inputJson}
                    onChange={(e) =>
                      setEvalCases((prev) =>
                        prev.map((row, rIdx) =>
                          rIdx === idx ? { ...row, inputJson: e.target.value } : row
                        )
                      )
                    }
                    className="w-full rounded border border-[var(--line-mid)] bg-[var(--field)] p-2 font-mono text-base sm:text-[11px] whitespace-pre-wrap break-words [overflow-wrap:anywhere]"
                  />
                  <input
                    value={c.expectedContains}
                    onChange={(e) =>
                      setEvalCases((prev) =>
                        prev.map((row, rIdx) =>
                          rIdx === idx ? { ...row, expectedContains: e.target.value } : row
                        )
                      )
                    }
                    placeholder="Expected output keyword (e.g. high)"
                    className="w-full min-h-[40px] sm:min-h-0 sm:h-7 rounded border border-[var(--line-mid)] bg-[var(--field)] px-2 font-mono text-base sm:text-[11px]"
                  />
                </div>
              ))}
            </div>

            <div className="space-y-2">
              {evalResults.length === 0 ? (
                <p className="text-xs text-[var(--ink-3)] py-8 text-center border border-dashed border-[var(--line-mid)] rounded-xl">
                  Click <strong>{evalCompareMode ? "Run A/B Comparison" : "Run Evaluation Suite"}</strong> to score all cases.
                </p>
              ) : (
                evalResults.map((res, idx) => {
                  const resB = evalCompareMode ? evalCompareData?.resultsB?.[idx] : undefined;
                  if (resB) {
                    return (
                      <div
                        key={res.id}
                        className="rounded-xl border border-[var(--line-soft)] bg-[var(--paper-2)] p-3 space-y-2 text-xs"
                      >
                        <p className="font-extrabold text-[var(--ink)]">{res.name}</p>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {[
                            { label: evalCompareData?.summaryA.label ?? "Variant A", item: res },
                            { label: evalCompareData?.summaryB?.label ?? "Variant B", item: resB },
                          ].map((side) => (
                            <div
                              key={side.label}
                              className={`rounded-lg border p-2 space-y-1 ${
                                side.item.passed
                                  ? "border-emerald-500/40 bg-emerald-500/10"
                                  : "border-rose-500/40 bg-rose-500/10"
                              }`}
                            >
                              <div className="flex items-center justify-between gap-1 font-bold text-[11px]">
                                <span className="truncate">{side.label}</span>
                                <span>{side.item.passed ? "PASS ✓" : "FAIL ✕"}</span>
                              </div>
                              <p className="font-mono text-[10px] text-[var(--ink-3)]">
                                {side.item.durationMs}ms · {side.item.totalTokens ?? 0} tok
                              </p>
                              <p className="font-mono text-[10px] text-[var(--ink-2)] break-all">
                                {side.item.actualPreview}
                              </p>
                            </div>
                          ))}
                        </div>
                      </div>
                    );
                  }
                  return (
                    <div
                      key={res.id}
                      className={`rounded-xl border p-3 space-y-1 text-xs ${
                        res.passed
                          ? "border-emerald-500/40 bg-emerald-500/10"
                          : "border-rose-500/40 bg-rose-500/10"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 font-extrabold">
                        <span>
                          {res.passed ? "PASS ✓" : "FAIL ✕"} · {res.name}
                        </span>
                        <span className="font-mono text-[10px]">
                          {res.durationMs}ms · {res.totalTokens ?? 0} tok
                        </span>
                      </div>
                      <p className="font-mono text-[10.5px] text-[var(--ink-2)] break-all">
                        {res.actualPreview}
                      </p>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      ) : viewTab === "executions" ? (
        /* EXECUTIONS HISTORY & TIME-TRAVEL DEBUG VIEW */
        <div className="rounded-xl border border-[var(--line-mid)] bg-[var(--surface)] p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[var(--line-soft)]">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-sm font-extrabold text-[var(--ink)]">Execution Logs</h2>
              <div className="flex rounded-lg border border-[var(--line-mid)] bg-[var(--paper-2)] p-0.5 text-[11px] font-bold">
                {(["all", "success", "awaiting_approval", "error"] as const).map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setExecFilter(f)}
                    className={`px-2 py-0.5 rounded capitalize cursor-pointer ${
                      execFilter === f ? "bg-[#4F46E5] text-white" : "text-[var(--ink-3)]"
                    }`}
                  >
                    {f === "awaiting_approval" ? "Pending" : f}
                  </button>
                ))}
              </div>
            </div>
            {activeExec && (
              <Button
                type="button"
                variant="primary"
                size="sm"
                onClick={() => handlePinExecutionToEditor(activeExec.steps)}
                className="!h-8 !px-3 text-xs"
              >
                <Pin className="h-3.5 w-3.5" />
                Copy to Editor (Pin Outputs)
              </Button>
            )}
          </div>

          {filteredRuns.length === 0 ? (
            <AnimatedEmptyState
              className="py-10"
              icon={
                <HairlineFigure
                  name="relay"
                  size="md"
                  label="Interactive relay nodes awaiting workflow execution runs"
                />
              }
              title="No matching executions yet."
              description="Switch to Editor and click Run Flow."
              action={
                <Button type="button" size="sm" onClick={() => setViewTab("editor")}>
                  Go to Canvas Editor
                </Button>
              }
            />
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
              <div className="lg:col-span-5 space-y-1.5">
                {filteredRuns.map(({ run, steps }, idx) => (
                  <button
                    key={run.id}
                    type="button"
                    onClick={() => setSelectedExecIdx(idx)}
                    className={`w-full text-left rounded-lg border p-2.5 space-y-1 transition-colors cursor-pointer ${
                      activeExec?.run.id === run.id
                        ? "border-[#4F46E5] bg-[#4F46E5]/5"
                        : "border-[var(--line-soft)] bg-[var(--paper-2)]"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span
                        className={`font-extrabold ${
                          run.status === "success"
                            ? "text-emerald-600"
                            : run.status === "awaiting_approval"
                              ? "text-amber-600"
                              : "text-rose-600"
                        }`}
                      >
                        {run.status.toUpperCase()} · {run.triggerType}
                      </span>
                      <span className="font-mono text-[10px] text-[var(--ink-3)]">
                        {run.totalTokens} tok · ${run.estimatedCostUsd}
                      </span>
                    </div>
                    <p className="font-mono text-[10px] text-[var(--ink-2)]">
                      {steps.length} step(s) · {new Date(run.startedAt).toLocaleString()}
                    </p>
                  </button>
                ))}
              </div>
              <div className="lg:col-span-7 space-y-2">
                {activeExec?.run.status === "awaiting_approval" && (
                  <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 space-y-2 text-xs">
                    <div className="flex items-center gap-1.5 font-extrabold text-amber-800 dark:text-amber-200">
                      <ShieldCheck className="h-4 w-4 text-amber-600 shrink-0" />
                      <span>
                        {activeExec.run.approvalCheckpoint?.approvalTitle ||
                          "Human Approval Required"}
                      </span>
                    </div>
                    {activeExec.run.approvalCheckpoint?.approvalMessage && (
                      <p className="text-[11.5px] text-[var(--ink-2)]">
                        {activeExec.run.approvalCheckpoint.approvalMessage}
                      </p>
                    )}
                    <input
                      value={approvalNote}
                      onChange={(e) => setApprovalNote(e.target.value)}
                      placeholder="Optional reviewer note..."
                      className="w-full min-h-[40px] sm:min-h-0 sm:h-8 rounded-lg border border-amber-500/35 bg-[var(--field)] px-2.5 text-base sm:text-xs text-[var(--ink)]"
                    />
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={approvalSubmitting}
                        onClick={() => void handleApprovalDecision(activeExec.run.id, "approve")}
                        className="btn btn-primary press min-h-[40px] sm:min-h-0 sm:!h-8 !px-3 text-xs active:scale-[0.98]"
                      >
                        {approvalSubmitting ? "Resuming..." : "Approve & Continue"}
                      </button>
                      <button
                        type="button"
                        disabled={approvalSubmitting}
                        onClick={() => void handleApprovalDecision(activeExec.run.id, "reject")}
                        className="btn press min-h-[40px] sm:min-h-0 sm:!h-8 !px-3 text-xs text-rose-600 border-rose-500/40 active:scale-[0.98]"
                      >
                        Reject & Stop
                      </button>
                    </div>
                  </div>
                )}

                {activeExec?.steps.map((s) => (
                  <div
                    key={s.id}
                    className="rounded-xl border border-[var(--line-soft)] bg-[var(--paper-2)] p-2.5 space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-extrabold text-[var(--ink)]">
                        {s.nodeLabel}{" "}
                        <span className="font-mono text-[10px] text-[var(--ink-3)]">
                          ({s.status})
                        </span>
                      </span>
                      <span className="font-mono text-[10px] text-[var(--ink-3)]">
                        {s.durationMs}ms
                      </span>
                    </div>
                    <pre className="rounded-lg border border-slate-800 bg-[#0F172A] p-2 font-mono text-[10px] text-emerald-300 overflow-x-hidden whitespace-pre-wrap break-words [overflow-wrap:anywhere] max-h-36">
                      {JSON.stringify(s.output ?? { error: s.errorMessage }, null, 2)}
                    </pre>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      ) : (
        /* EDITOR VIEW */
        <>
          {/* Mobile Pane Switcher (< lg) */}
          <div className="grid grid-cols-3 gap-1 lg:hidden rounded-xl border border-[var(--line-mid)] bg-[var(--surface)] p-1">
            {(
              [
                { id: "palette", label: "1. Add Nodes" },
                { id: "canvas", label: "2. Canvas" },
                { id: "inspector", label: "3. Config" },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setMobilePane(tab.id)}
                className={`min-h-[40px] rounded-lg py-1.5 text-[11px] font-extrabold cursor-pointer active:scale-[0.98] transition-[background-color,color,transform] ${
                  mobilePane === tab.id ? "bg-[#4F46E5] text-white" : "text-[var(--ink-2)]"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div
            className={`w-full flex flex-col lg:flex-row lg:gap-2.5 ${
              isFullscreen ? "flex-1 min-h-0" : "lg:flex-1 lg:min-h-[260px]"
            }`}
          >
            {/* LEFT 70% CONSOLE: Visual Dotted Canvas + Floating Actions */}
            <section
              aria-label="Workflow Visual Canvas"
              className={`${
                mobilePane === "canvas" ? "block" : "hidden lg:block"
              } w-full ${
                bottomDockOpen ? "lg:w-[70%]" : "lg:w-full"
              } lg:min-w-0 rounded-xl border border-[var(--line-mid)] bg-[var(--paper-2)] overflow-hidden ${
                isFullscreen
                  ? "flex-1 min-h-0"
                  : "h-[calc(100dvh-290px)] min-h-[320px] max-h-[460px] lg:h-[62vh] lg:min-h-[460px] lg:max-h-none lg:flex-1 lg:[@media(min-height:640px)]:min-h-[260px]"
              } relative`}
            >
              {/* Floating Single-Line Status Toast (Zero Layout Shift) */}
              {statusBanner && (
                <div className="pointer-events-none absolute top-12 lg:top-2.5 left-3 right-14 lg:left-1/2 lg:right-auto lg:-translate-x-1/2 lg:w-auto z-30 max-w-[540px] flex justify-center">
                  <div
                    className={`pointer-events-auto rounded-full border px-3 py-1 text-[11px] font-extrabold shadow-lg backdrop-blur-md flex items-center gap-2 ${
                      statusBanner.ok
                        ? "border-emerald-500/45 bg-emerald-950/90 text-emerald-200"
                        : "border-rose-500/50 bg-rose-950/92 text-rose-200"
                    }`}
                  >
                    {statusBanner.ok ? (
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                    ) : (
                      <XCircle className="h-3.5 w-3.5 shrink-0 text-rose-400" />
                    )}
                    <span className="truncate">{statusBanner.message}</span>
                    <button
                      type="button"
                      aria-label="Dismiss notification"
                      onClick={() => setStatusBanner(null)}
                      className="opacity-75 hover:opacity-100 cursor-pointer shrink-0"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </div>
                </div>
              )}
              {/* Empty Canvas Add First Step / Templates Prompt */}
              {rfNodes.length === 0 && (
                <div className="absolute inset-0 z-20 flex items-center justify-center pointer-events-none pt-12 pr-14 pb-10 pl-3 lg:p-4">
                  <div className="pointer-events-auto flex flex-col sm:flex-row items-stretch gap-3 rounded-2xl border border-[var(--line-mid)] bg-[var(--surface)]/95 backdrop-blur-xs p-3 shadow-xl">
                    <button
                      type="button"
                      onClick={() => {
                        setInsertContext({ kind: "standalone" });
                        setNodesDrawerOpen(true);
                      }}
                      className="flex flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-[#4F46E5]/50 bg-[var(--paper-2)] px-4 py-3 sm:px-7 sm:py-5 hover:border-[#4F46E5] transition-colors cursor-pointer"
                    >
                      <Plus className="h-5 w-5 text-[#4F46E5]" />
                      <span className="text-xs font-extrabold text-[var(--ink)]">
                        Add first step...
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setTemplatesOpen(true)}
                      className="flex flex-col items-center justify-center gap-2 rounded-xl border border-[#4F46E5]/30 bg-[#0B0D17] text-white px-4 py-3 sm:px-7 sm:py-5 hover:bg-[#16192C] transition-colors cursor-pointer"
                    >
                      <LayoutTemplate className="h-5 w-5 text-indigo-300" />
                      <span className="text-xs font-extrabold">
                        Browse {WORKFLOW_STARTER_TEMPLATES.length} Agent Templates
                      </span>
                    </button>
                  </div>
                </div>
              )}

              {/* Top-Right Floating Vertical Tool Rail (+ Nodes, Sticky Note, Tidy Up) */}
              <div className="absolute top-3 right-3 z-20 flex flex-col gap-1.5 rounded-xl border border-[var(--line-mid)] bg-[var(--surface)]/95 backdrop-blur-xs p-1 shadow-md">
                <button
                  type="button"
                  title="Add Node (Shortcut: N)"
                  aria-label="Open Nodes Drawer"
                  onClick={() => {
                    setInsertContext({ kind: "standalone" });
                    if (typeof window !== "undefined" && window.innerWidth < 1024) {
                      setMobilePane("palette");
                    } else {
                      setNodesDrawerOpen((v) => !v);
                    }
                  }}
                  className="h-8 w-8 rounded-lg hover:bg-[#4F46E5]/10 text-[#4F46E5] flex items-center justify-center cursor-pointer"
                >
                  <Plus className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  title="Add Sticky Note (Shortcut: Shift+S)"
                  aria-label="Add Sticky Note"
                  onClick={() => {
                    const sticky = WORKFLOW_NODE_PALETTE.find((p) => p.kind === "sticky_note");
                    if (sticky) handleAddNodeFromPalette(sticky);
                  }}
                  className="h-8 w-8 rounded-lg hover:bg-amber-500/15 text-amber-600 flex items-center justify-center cursor-pointer"
                >
                  <StickyNote className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  title="Tidy up workflow layout"
                  aria-label="Tidy up workflow"
                  onClick={handleAutoLayout}
                  className="h-8 w-8 rounded-lg hover:bg-[var(--paper-2)] text-[var(--ink-2)] flex items-center justify-center cursor-pointer"
                >
                  <LayoutGrid className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  title={bottomDockOpen ? "Collapse Node Config Panel" : "Open Node Config Panel"}
                  aria-label={bottomDockOpen ? "Collapse Node Config Panel" : "Open Node Config Panel"}
                  onClick={() => setBottomDockOpen((v) => !v)}
                  className="hidden lg:flex h-8 w-8 rounded-lg hover:bg-[var(--paper-2)] text-[var(--ink-2)] items-center justify-center cursor-pointer border-t border-[var(--line-soft)]"
                >
                  {bottomDockOpen ? (
                    <PanelRightClose className="h-3.5 w-3.5" />
                  ) : (
                    <PanelRightOpen className="h-3.5 w-3.5 text-[#4F46E5]" />
                  )}
                </button>
              </div>

              {/* Floating Bottom-Center Execute Pill on Desktop Console */}
              <div className="hidden lg:flex items-center gap-1.5 absolute bottom-3 left-1/2 -translate-x-1/2 z-20 rounded-full border border-white/15 bg-[#0F1221]/92 backdrop-blur-md p-1 shadow-xl">
                <button
                  type="button"
                  disabled={running}
                  aria-label="Execute Workflow"
                  onClick={() => void handleTestRun()}
                  className="inline-flex items-center justify-center gap-1.5 rounded-full bg-[#4F46E5] hover:bg-[#4338CA] text-white px-4 py-1.5 text-[11px] font-extrabold shadow-xs transition-[background-color,transform,opacity] active:scale-[0.97] disabled:opacity-60 cursor-pointer shrink-0"
                >
                  {running ? (
                    <Loader2 className="h-3 w-3 animate-spin" />
                  ) : (
                    <Play className="h-3 w-3 fill-current" />
                  )}
                  {running ? "Running..." : "Run Flow"}
                </button>
                {!bottomDockOpen && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setBottomDockTab("config");
                        setBottomDockOpen(true);
                      }}
                      className="rounded-full px-2.5 py-1 text-[11px] font-bold text-white/85 hover:text-white hover:bg-white/10 cursor-pointer"
                    >
                      Node Config
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setBottomDockTab("logs");
                        setBottomDockOpen(true);
                      }}
                      className="rounded-full px-2.5 py-1 text-[11px] font-bold text-white/85 hover:text-white hover:bg-white/10 cursor-pointer"
                    >
                      Logs ({latestSteps.length})
                    </button>
                  </>
                )}
              </div>

              {/* Slide-Over Nodes Drawer (Desktop & Mobile Palette) */}
              {nodesDrawerOpen && (
                <div className="absolute top-3 right-14 bottom-16 z-30 w-72 max-w-[calc(100%-4.5rem)] rounded-2xl border border-[var(--line-mid)] bg-[var(--surface)] shadow-2xl flex flex-col overflow-hidden">
                  <div className="p-2.5 border-b border-[var(--line-soft)] flex items-center justify-between gap-2 bg-[var(--paper-2)]">
                    <span className="text-xs font-extrabold text-[var(--ink)]">
                      {insertContext.kind === "between_edge"
                        ? "Insert Node on Connection"
                        : insertContext.kind === "after_node"
                          ? "Add Next Step"
                          : "What happens next?"}
                    </span>
                    <button
                      type="button"
                      onClick={() => setNodesDrawerOpen(false)}
                      className="btn press !h-6 !w-6 !p-0"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <div className="p-2 border-b border-[var(--line-soft)]">
                    <div className="relative">
                      <Search className="h-3.5 w-3.5 text-[var(--ink-3)] absolute left-2.5 top-2.5" />
                      <input
                        autoFocus
                        value={paletteQuery}
                        onChange={(e) => setPaletteQuery(e.target.value)}
                        placeholder="Search nodes..."
                        className="w-full min-h-[40px] sm:min-h-0 sm:h-8 rounded-lg border border-[var(--line-mid)] bg-[var(--field)] pl-8 pr-2 text-base sm:text-xs text-[var(--ink)]"
                      />
                    </div>
                  </div>
                  <div className="flex-1 overflow-y-auto p-2 space-y-3">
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
                              className="w-full text-left rounded-lg border border-[var(--line-soft)] bg-[var(--paper-2)] hover:border-[#4F46E5]/50 hover:bg-[#4F46E5]/[0.06] p-2 transition-colors cursor-pointer flex items-start gap-2"
                            >
                              <WorkflowNodeLogo
                                kind={item.kind}
                                label={item.label}
                                config={item.defaultConfig}
                                size="sm"
                              />
                              <div className="min-w-0 flex-1">
                                <p className="text-[11.5px] font-extrabold text-[var(--ink)]">
                                  + {item.label}
                                </p>
                                <p className="text-[10px] text-[var(--ink-3)] leading-snug line-clamp-2">
                                  {item.description}
                                </p>
                              </div>
                            </button>
                          ))}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Mobile Scroll/Pan Lock Pill (prevents canvas from hijacking vertical phone scrolling) */}
              <div className="lg:hidden absolute top-2.5 left-2.5 z-20">
                <button
                  type="button"
                  onClick={() => setMobileCanvasPan((p) => !p)}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 min-h-[34px] text-[11px] font-extrabold shadow-md backdrop-blur-md cursor-pointer transition-colors ${
                    mobileCanvasPan
                      ? "border-[#818CF8] bg-[#4F46E5] text-white"
                      : "border-white/20 bg-slate-900/85 text-white/95"
                  }`}
                >
                  <span>{mobileCanvasPan ? "Pan Canvas: ON" : "Scroll Page (Tap to Pan)"}</span>
                </button>
              </div>

              <ReactFlow
                data-mobile-scroll={isMobileViewport && !mobileCanvasPan ? "true" : undefined}
                nodes={rfNodes}
                edges={rfEdges}
                nodeTypes={NODE_TYPES}
                edgeTypes={EDGE_TYPES}
                onInit={(inst) => {
                  rfInstanceRef.current = inst;
                }}
                onNodesChange={onNodesChange}
                onNodeDragStop={() => setDirty(true)}
                onEdgesChange={onEdgesChange}
                onConnect={onConnect}
                onNodeClick={(_evt, node) => {
                  setSelectedNodeId(node.id);
                  if (typeof window !== "undefined" && window.innerWidth < 1024) {
                    setMobilePane("inspector");
                  }
                }}
                onNodeDoubleClick={(_evt, node) => {
                  if (node.type !== "stickyNote") {
                    setModalEditorNodeId(node.id);
                  }
                }}
                preventScrolling={false}
                zoomOnScroll={!isMobileViewport || mobileCanvasPan}
                panOnDrag={!isMobileViewport || mobileCanvasPan}
                zoomOnPinch={!isMobileViewport || mobileCanvasPan}
                nodesDraggable={!isMobileViewport || mobileCanvasPan}
                fitView
                fitViewOptions={{ padding: 0.22 }}
                proOptions={{ hideAttribution: true }}
                className="bg-[var(--paper-2)]"
              >
                <Background variant={BackgroundVariant.Dots} gap={18} size={1.2} />
                <Controls />
              </ReactFlow>
            </section>

            {/* Mobile Palette Fallback Tab (< lg) */}
            {mobilePane === "palette" && (
              <aside className="lg:hidden rounded-xl border border-[var(--line-mid)] bg-[var(--surface)] p-2.5 space-y-2.5">
                <input
                  value={paletteQuery}
                  onChange={(e) => setPaletteQuery(e.target.value)}
                  placeholder="Search nodes..."
                  enterKeyHint="search"
                  className="w-full min-h-[40px] rounded-lg border border-[var(--line-mid)] bg-[var(--field)] px-2.5 text-base sm:text-xs"
                />
                {CATEGORY_GROUPS.map((grp) => {
                  const items = filteredPalette.filter((p) => p.category === grp.id);
                  if (items.length === 0) return null;
                  return (
                    <div key={grp.id} className="space-y-1">
                      <p className="font-mono text-[9.5px] font-black uppercase tracking-wider text-[var(--ink-3)]">
                        {grp.title}
                      </p>
                      {items.map((item) => (
                        <button
                          key={item.kind}
                          type="button"
                          onClick={() => handleAddNodeFromPalette(item)}
                          className="w-full text-left rounded-lg border border-[var(--line-soft)] bg-[var(--paper-2)] p-2 text-xs font-bold flex items-center gap-2"
                        >
                          <WorkflowNodeLogo
                            kind={item.kind}
                            label={item.label}
                            config={item.defaultConfig}
                            size="sm"
                          />
                          <span>+ {item.label}</span>
                        </button>
                      ))}
                    </div>
                  );
                })}
              </aside>
            )}

            {/* RIGHT 30% NODE CONFIG & LOGS PANEL (Desktop Side Split + Mobile Tab 3) */}
            <aside
              aria-label="Node Config & Execution Logs"
              className={`${
                mobilePane === "inspector" ? "flex" : "hidden"
              } ${
                bottomDockOpen ? "lg:flex" : "lg:hidden"
              } flex-col lg:w-[30%] lg:min-w-[300px] lg:max-w-[430px] shrink-0 rounded-xl border border-[var(--line-mid)] bg-[var(--surface)] overflow-hidden ${
                isFullscreen ? "lg:h-full" : "max-h-[540px] lg:max-h-none lg:h-auto lg:min-h-[260px]"
              }`}
            >
              {/* Unified Side Panel Tabs & Quick Tools */}
              <div className="px-2.5 py-1.5 flex items-center justify-between gap-1.5 bg-[var(--paper-2)] border-b border-[var(--line-soft)] text-xs shrink-0">
                <div className="flex items-center gap-1 min-w-0">
                  <button
                    type="button"
                    onClick={() => {
                      setBottomDockTab("config");
                      setBottomDockOpen(true);
                    }}
                    className={`rounded-lg px-2.5 py-1 text-[11px] font-extrabold transition-colors cursor-pointer shrink-0 ${
                      bottomDockTab === "config"
                        ? "bg-[#4F46E5] text-white"
                        : "text-[var(--ink-2)] hover:bg-[var(--surface)]"
                    }`}
                  >
                    Node Config
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setBottomDockTab("logs");
                      setBottomDockOpen(true);
                    }}
                    className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-extrabold transition-colors cursor-pointer shrink-0 ${
                      bottomDockTab === "logs"
                        ? "bg-[#4F46E5] text-white"
                        : "text-[var(--ink-2)] hover:bg-[var(--surface)]"
                    }`}
                  >
                    <Sparkles className="h-3 w-3" />
                    Logs ({latestSteps.length})
                  </button>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  {selectedNodeId && (
                    <button
                      type="button"
                      title="Open 3-Pane Node Editor"
                      aria-label="Open 3-Pane Node Editor"
                      onClick={() => setModalEditorNodeId(selectedNodeId)}
                      className="btn press !h-7 !px-2 text-[10.5px] text-[#4F46E5]"
                    >
                      <Maximize2 className="h-3 w-3" />
                      <span className="hidden xl:inline">3-Pane</span>
                    </button>
                  )}
                  {latestSteps.length > 0 && (
                    <button
                      type="button"
                      title="Clear execution logs"
                      onClick={() => applyStepStatusesToCanvas([])}
                      className="text-[10.5px] font-bold text-[var(--ink-3)] hover:text-rose-500 px-1.5 cursor-pointer"
                    >
                      Clear
                    </button>
                  )}
                  <button
                    type="button"
                    aria-label="Collapse side panel"
                    onClick={() => setBottomDockOpen(false)}
                    className="hidden lg:inline-flex btn press !h-7 !w-7 !p-0"
                  >
                    <PanelRightClose className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              {/* Scrollable Inspector / Logs Body */}
              <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain">
                {bottomDockTab === "config" ? (
                  <NodeInspectorPanel
                    node={selectedGraphNode}
                    allNodes={allGraphNodes}
                    workflows={workflows}
                    credentials={credentials}
                    webhook={webhook}
                    plainWebhookSecret={plainWebhookSecret}
                    latestWebhookPayload={latestWebhookPayload}
                    latestWebhookCapturedAt={latestWebhookCapturedAt}
                    latestStepLog={selectedNodeId ? stepLogMap.get(selectedNodeId) ?? null : null}
                    stepLogByNodeId={stepLogMap}
                    layoutMode="drawer"
                    runningStep={running}
                    onExecuteStep={(nodeId) => handleTestRun(nodeId)}
                    onOpenModal={() => {
                      if (selectedNodeId) setModalEditorNodeId(selectedNodeId);
                    }}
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
                                  ...(patch.disabled !== undefined ? { disabled: patch.disabled } : {}),
                                  ...(patch.pinnedDataJson !== undefined
                                    ? { pinnedDataJson: patch.pinnedDataJson }
                                    : {}),
                                  ...(patch.settings !== undefined ? { settings: patch.settings } : {}),
                                },
                              }
                            : n
                        )
                      );
                      setDirty(true);
                    }}
                    onDeleteNode={handleDeleteNode}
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
                    onRefreshWebhookCapture={() =>
                      activeWorkflow ? loadWorkflowDetails(activeWorkflow.id) : Promise.resolve()
                    }
                    onOpenVault={() => setVaultOpen(true)}
                  />
                ) : (
                  <div className="p-2.5 space-y-2">
                    {latestPendingApprovalRun && (
                      <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-2.5 space-y-2 text-xs">
                        <div className="flex items-center gap-1.5 font-extrabold text-amber-800 dark:text-amber-200">
                          <ShieldCheck className="h-3.5 w-3.5 text-amber-600 shrink-0" />
                          <span className="truncate">
                            {latestPendingApprovalRun.approvalCheckpoint?.approvalTitle ||
                              "Human Approval Required"}
                          </span>
                        </div>
                        {latestPendingApprovalRun.approvalCheckpoint?.approvalMessage && (
                          <p className="text-[11px] text-[var(--ink-2)]">
                            {latestPendingApprovalRun.approvalCheckpoint.approvalMessage}
                          </p>
                        )}
                        <input
                          value={approvalNote}
                          onChange={(e) => setApprovalNote(e.target.value)}
                          placeholder="Optional note..."
                          className="w-full min-h-[40px] sm:min-h-0 sm:h-7 rounded-lg border border-amber-500/35 bg-[var(--field)] px-2 text-base sm:text-[11px] text-[var(--ink)]"
                        />
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={approvalSubmitting}
                            onClick={() =>
                              void handleApprovalDecision(latestPendingApprovalRun.id, "approve")
                            }
                            className="btn btn-primary press !h-7 !px-2.5 text-[11px]"
                          >
                            {approvalSubmitting ? "Resuming..." : "Approve & Continue"}
                          </button>
                          <button
                            type="button"
                            disabled={approvalSubmitting}
                            onClick={() =>
                              void handleApprovalDecision(latestPendingApprovalRun.id, "reject")
                            }
                            className="btn press !h-7 !px-2.5 text-[11px] text-rose-600 border-rose-500/40"
                          >
                            Reject
                          </button>
                        </div>
                      </div>
                    )}
                    {latestSteps.length === 0 ? (
                      <p className="text-[11px] text-[var(--ink-3)] py-6 text-center">
                        No runs yet. Click Run Flow or press Ctrl+Enter to test.
                      </p>
                    ) : (
                      latestSteps.map((s) => (
                        <button
                          key={s.id}
                          type="button"
                          onClick={() => {
                            setSelectedNodeId(s.nodeId);
                            setModalEditorNodeId(s.nodeId);
                          }}
                          className="w-full flex items-center justify-between gap-2 rounded-lg border border-[var(--line-soft)] bg-[var(--paper-2)] hover:border-[#4F46E5]/50 px-2.5 py-2 text-left text-[11px] cursor-pointer"
                        >
                          <span className="font-bold text-[var(--ink)] truncate">
                            <span
                              className={`mr-1.5 inline-block h-2 w-2 rounded-full ${
                                s.status === "success"
                                  ? "bg-emerald-500"
                                  : s.status === "error"
                                    ? "bg-rose-500"
                                    : "bg-amber-400"
                              }`}
                            />
                            {s.nodeLabel} ({s.status})
                          </span>
                          <span className="font-mono text-[10px] text-[var(--ink-3)] shrink-0">
                            {s.durationMs}ms
                          </span>
                        </button>
                      ))
                    )}
                  </div>
                )}
              </div>
            </aside>
          </div>

          {/* Mobile Execute Workflow Bar (< lg only) */}
          <div className="lg:hidden rounded-xl border border-[var(--line-mid)] bg-[var(--surface)] p-2 shrink-0">
            <button
              type="button"
              disabled={running}
              aria-label="Execute Workflow"
              onClick={() => void handleTestRun()}
              className="w-full inline-flex items-center justify-center gap-1.5 rounded-full bg-[#18181B] hover:bg-[#27272A] dark:bg-[#4F46E5] dark:hover:bg-[#4338CA] text-white px-4 py-2 text-xs font-extrabold shadow-xs transition-[background-color,transform,opacity] active:scale-[0.97] disabled:opacity-60 cursor-pointer"
            >
              {running ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Play className="h-3.5 w-3.5 fill-current" />
              )}
              {running ? "Running..." : "Run Flow"}
            </button>
          </div>
        </>
      )}

      {/* Full 3-Pane Node Editor Modal */}
      {modalEditorNodeId && selectedGraphNode && (
        <NodeInspectorPanel
          node={selectedGraphNode}
          allNodes={allGraphNodes}
          workflows={workflows}
          credentials={credentials}
          webhook={webhook}
          plainWebhookSecret={plainWebhookSecret}
          latestWebhookPayload={latestWebhookPayload}
          latestWebhookCapturedAt={latestWebhookCapturedAt}
          latestStepLog={stepLogMap.get(modalEditorNodeId) ?? null}
          stepLogByNodeId={stepLogMap}
          layoutMode="modal"
          runningStep={running}
          onExecuteStep={(nodeId) => handleTestRun(nodeId)}
          onCloseModal={() => setModalEditorNodeId(null)}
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
                        ...(patch.disabled !== undefined ? { disabled: patch.disabled } : {}),
                        ...(patch.pinnedDataJson !== undefined
                          ? { pinnedDataJson: patch.pinnedDataJson }
                          : {}),
                        ...(patch.settings !== undefined ? { settings: patch.settings } : {}),
                      },
                    }
                  : n
              )
            );
            setDirty(true);
          }}
          onDeleteNode={handleDeleteNode}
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
          onRefreshWebhookCapture={() =>
            activeWorkflow ? loadWorkflowDetails(activeWorkflow.id) : Promise.resolve()
          }
          onOpenVault={() => setVaultOpen(true)}
        />
      )}

      <WorkflowVaultModal
        open={vaultOpen}
        onClose={() => setVaultOpen(false)}
        credentials={credentials}
        onRefresh={refreshCredentials}
      />

      {/* Website Chat Bubble Embed Snippet Modal */}
      {embedModalOpen && webhook && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Website Chat Bubble Embed Snippet"
          className="fixed inset-0 z-[90] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 overscroll-contain"
          onClick={(e) => {
            if (e.target === e.currentTarget) setEmbedModalOpen(false);
          }}
        >
          <div className="w-full max-w-lg rounded-2xl border border-[var(--line-mid)] bg-[var(--surface)] shadow-2xl p-3.5 sm:p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="h-8 w-8 rounded-xl bg-[#4F46E5]/15 text-[#4F46E5] flex items-center justify-center">
                  <Code2 className="h-4 w-4" />
                </span>
                <div>
                  <h3 className="text-sm font-extrabold text-[var(--ink)]">
                    Embed Chat Bubble on Any Website
                  </h3>
                  <p className="text-[11px] text-[var(--ink-3)]">
                    Paste this 3-line snippet before <code>&lt;/body&gt;</code> on your portfolio or landing page.
                  </p>
                </div>
              </div>
              <button
                type="button"
                aria-label="Close embed modal"
                onClick={() => setEmbedModalOpen(false)}
                className="btn press !h-7.5 !w-7.5 !p-0"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <pre className="rounded-xl border border-slate-800 bg-[#0F172A] p-3 font-mono text-[11px] text-emerald-300 overflow-x-hidden whitespace-pre-wrap break-words [overflow-wrap:anywhere]">
              {embedScriptCode}
            </pre>
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] text-[var(--ink-3)]">
                Talks directly to your live Published workflow endpoint.
              </span>
              <button
                type="button"
                onClick={() => {
                  void navigator.clipboard?.writeText(embedScriptCode);
                  setCopiedEmbed(true);
                  setTimeout(() => setCopiedEmbed(false), 1800);
                }}
                className="btn btn-primary press !h-8 !px-3 text-xs"
              >
                <Copy className="h-3.5 w-3.5" />
                {copiedEmbed ? "Copied Snippet ✓" : "Copy Embed Code"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Portable Workflow JSON Import Modal */}
      {importModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Import Workflow JSON"
          className="fixed inset-0 z-[90] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 overscroll-contain"
          onClick={(e) => {
            if (e.target === e.currentTarget) setImportModalOpen(false);
          }}
        >
          <div className="w-full max-w-lg rounded-2xl border border-[var(--line-mid)] bg-[var(--surface)] shadow-2xl p-3.5 sm:p-5 space-y-3 text-xs">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-extrabold text-[var(--ink)]">
                  Import Portable Workflow JSON
                </h3>
                <p className="text-[11px] text-[var(--ink-3)]">
                  Upload a <code>.json</code> export or paste JSON below. Schema is validated and credential IDs are stripped safely.
                </p>
              </div>
              <button
                type="button"
                aria-label="Close import modal"
                onClick={() => setImportModalOpen(false)}
                className="btn press !h-7.5 !w-7.5 !p-0"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex rounded-lg border border-[var(--line-mid)] bg-[var(--paper-2)] p-0.5 font-bold">
                <button
                  type="button"
                  onClick={() => setImportTargetMode("replace")}
                  className={`px-2.5 py-1 rounded cursor-pointer ${
                    importTargetMode === "replace" ? "bg-[#4F46E5] text-white" : "text-[var(--ink-3)]"
                  }`}
                >
                  Replace Current Draft
                </button>
                <button
                  type="button"
                  onClick={() => setImportTargetMode("create")}
                  className={`px-2.5 py-1 rounded cursor-pointer ${
                    importTargetMode === "create" ? "bg-[#4F46E5] text-white" : "text-[var(--ink-3)]"
                  }`}
                >
                  Create New Workflow
                </button>
              </div>
              <button
                type="button"
                onClick={() => importInputRef.current?.click()}
                className="btn press !h-7.5 !px-2.5 text-[11px]"
              >
                <Upload className="h-3.5 w-3.5" />
                Choose .json File
              </button>
            </div>

            <textarea
              rows={8}
              value={importJsonText}
              onChange={(e) => setImportJsonText(e.target.value)}
              placeholder='{"name":"My Workflow","nodes":[...],"edges":[...]}'
              className="w-full rounded-xl border border-[var(--line-mid)] bg-[var(--field)] p-2.5 font-mono text-base sm:text-[11px] text-[var(--ink)] whitespace-pre-wrap break-words [overflow-wrap:anywhere]"
            />

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setImportModalOpen(false)}
                className="btn press !h-8 !px-3"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={!importJsonText.trim() || saving}
                onClick={() => void applyImportedJsonText(importJsonText, importTargetMode)}
                className="btn btn-primary press !h-8 !px-3"
              >
                {saving ? "Importing..." : "Validate & Import"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Editorial Agent Templates Gallery Modal */}
      {templatesOpen && (() => {
        const categories: Array<"All" | WorkflowTemplateCategory> = [
          "All",
          "Support & WhatsApp",
          "Lead & Sales",
          "Career & Study",
          "Ops & Engineering",
          "Content & Automation",
        ];
        const q = templateQuery.trim().toLowerCase();
        const visibleTemplates = WORKFLOW_STARTER_TEMPLATES.filter((tpl) => {
          const catOk = templateCategory === "All" || tpl.category === templateCategory;
          const qOk =
            !q ||
            tpl.name.toLowerCase().includes(q) ||
            tpl.description.toLowerCase().includes(q) ||
            tpl.category.toLowerCase().includes(q) ||
            tpl.tags.some((tag) => tag.toLowerCase().includes(q));
          return catOk && qOk;
        });

        return (
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Starter Workflow Templates Gallery"
            className="fixed inset-0 z-[90] flex items-center justify-center bg-black/65 backdrop-blur-sm p-3 sm:p-5 overscroll-contain"
            onClick={(e) => {
              if (e.target === e.currentTarget) setTemplatesOpen(false);
            }}
          >
            <div className="w-full max-w-4xl rounded-3xl border border-white/15 bg-[var(--surface)] shadow-2xl overflow-hidden flex flex-col max-h-[88dvh]">
              {/* Dark Monochrome Editorial Header */}
              <div className="bg-[#090A10] text-white px-5 py-4 sm:px-6 sm:py-5 border-b border-white/10 space-y-3.5 shrink-0">
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1">
                    <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-indigo-300">
                      <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                      01–{String(WORKFLOW_STARTER_TEMPLATES.length).padStart(2, "0")} · Ready-to-Publish Agents
                    </span>
                    <h2 className="text-lg sm:text-xl font-extrabold tracking-tight text-white">
                      Launch a Real AI Agent in One Click ({WORKFLOW_STARTER_TEMPLATES.length} Templates)
                    </h2>
                  </div>
                  <button
                    type="button"
                    aria-label="Close templates gallery"
                    onClick={() => setTemplatesOpen(false)}
                    className="h-8 w-8 rounded-full border border-white/15 bg-white/10 hover:bg-white/20 text-white flex items-center justify-center cursor-pointer shrink-0 transition-colors"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                {/* Search + Category Filter Pills */}
                <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
                  <div className="relative sm:w-64 shrink-0">
                    <Search className="h-3.5 w-3.5 text-white/50 absolute left-3 top-2.5" />
                    <input
                      value={templateQuery}
                      onChange={(e) => setTemplateQuery(e.target.value)}
                      placeholder="Search WhatsApp, Chatbot, Lead..."
                      className="w-full min-h-[40px] sm:min-h-0 sm:h-8.5 rounded-full border border-white/15 bg-white/[0.07] pl-8.5 pr-3 text-base sm:text-xs text-white placeholder:text-white/45 outline-none focus:border-indigo-400"
                    />
                  </div>
                  <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 no-scrollbar">
                    {categories.map((cat) => {
                      const active = templateCategory === cat;
                      return (
                        <button
                          key={cat}
                          type="button"
                          onClick={() => setTemplateCategory(cat)}
                          className={`shrink-0 rounded-full px-3 py-1 text-[11px] font-bold transition-colors cursor-pointer ${
                            active
                              ? "bg-white text-[#090A10]"
                              : "border border-white/15 bg-white/[0.06] text-white/80 hover:bg-white/15"
                          }`}
                        >
                          {cat}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* 20-Template Responsive Card Grid */}
              <div className="p-4 sm:p-5 grid grid-cols-1 md:grid-cols-2 gap-3 overflow-y-auto flex-1 min-h-0 bg-[var(--paper)]">
                {visibleTemplates.length === 0 ? (
                  <p className="md:col-span-2 text-center py-10 text-xs font-semibold text-[var(--ink-3)]">
                    No templates match &ldquo;{templateQuery}&rdquo;. Try clearing your search.
                  </p>
                ) : (
                  visibleTemplates.map((tpl) => {
                    const globalNum =
                      WORKFLOW_STARTER_TEMPLATES.findIndex((x) => x.id === tpl.id) + 1;
                    return (
                      <button
                        key={tpl.id}
                        type="button"
                        onClick={async () => {
                          setTemplatesOpen(false);
                          setSaving(true);
                          try {
                            const res = await fetch("/api/workflows", {
                              method: "POST",
                              headers: { "Content-Type": "application/json" },
                              body: JSON.stringify({ name: tpl.name, templateId: tpl.id }),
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
                              setWfTags(tpl.tags);
                              setRfNodes(
                                toCanvasNodes(json.version.nodes, new Map(), nodeHandlersRef.current)
                              );
                              setRfEdges(
                                toCanvasEdges(json.version.edges, new Map(), edgeHandlersRef.current)
                              );
                              setSelectedNodeId(json.version.nodes[0]?.id ?? null);
                              setWebhook(null);
                              setDirty(false);
                              setStatusBanner({
                                ok: true,
                                message: `Loaded template "${tpl.name}".`,
                              });
                            }
                          } finally {
                            setSaving(false);
                          }
                        }}
                        className="group text-left rounded-2xl border border-[var(--line-mid)] bg-[var(--surface)] hover:border-[#4F46E5] p-4 space-y-2.5 transition-[border-color,box-shadow,transform] duration-150 hover:-translate-y-0.5 motion-reduce:hover:translate-y-0 active:scale-[0.99] shadow-xs hover:shadow-md cursor-pointer flex flex-col justify-between"
                      >
                        <div className="space-y-2">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono text-[10px] font-extrabold text-[var(--ink-3)] tracking-wider">
                              {String(globalNum).padStart(2, "0")} / {WORKFLOW_STARTER_TEMPLATES.length} ·{" "}
                              {tpl.category.toUpperCase()}
                            </span>
                            <span className="rounded-full border border-[var(--line-soft)] bg-[var(--paper-2)] px-2 py-0.5 font-mono text-[9.5px] font-bold text-[var(--ink-2)] shrink-0">
                              {tpl.triggerLabel}
                            </span>
                          </div>
                          <p className="text-[13.5px] font-extrabold text-[var(--ink)] group-hover:text-[#4F46E5] transition-colors leading-snug">
                            {tpl.name}
                          </p>
                          <p className="text-[11.5px] text-[var(--ink-2)] leading-relaxed line-clamp-2">
                            {tpl.description}
                          </p>
                        </div>

                        <div className="pt-2 border-t border-[var(--line-soft)] flex items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-1 min-w-0">
                            {tpl.flowPreview.slice(0, 3).map((step, i) => (
                              <span
                                key={step}
                                className="inline-flex items-center gap-1 font-mono text-[9.5px] font-bold text-[var(--ink-2)]"
                              >
                                {i > 0 && <span className="text-[var(--ink-3)]">→</span>}
                                <span className="rounded bg-[var(--paper-2)] px-1.5 py-0.5 border border-[var(--line-soft)]">
                                  {step}
                                </span>
                              </span>
                            ))}
                          </div>
                          <span className="text-[11px] font-extrabold text-[#4F46E5] shrink-0 transition-transform group-hover:translate-x-0.5">
                            Load →
                          </span>
                        </div>
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          </div>
        );
      })()}
      {deleteTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Delete workflow"
          className="fixed inset-0 z-[95] flex items-center justify-center bg-black/60 backdrop-blur-xs p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget && !deletingWorkflow) setDeleteTarget(null);
          }}
        >
          <div className="w-full max-w-sm rounded-2xl border border-[var(--line-mid)] bg-[var(--surface)] p-5 shadow-2xl space-y-3.5">
            <div className="flex items-start gap-3">
              <span className="mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-rose-500/12 text-rose-600 dark:text-rose-300">
                <Trash2 className="h-4 w-4" />
              </span>
              <div className="space-y-1 min-w-0">
                <h2 className="text-sm font-extrabold text-[var(--ink)]">
                  Delete &ldquo;{deleteTarget.name}&rdquo;?
                </h2>
                <p className="text-xs text-[var(--ink-2)] leading-relaxed">
                  This permanently removes the workflow, its versions, webhook URL, and execution logs.
                </p>
              </div>
            </div>
            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                disabled={deletingWorkflow}
                onClick={() => setDeleteTarget(null)}
                className="btn press !h-8.5 !px-3.5 text-xs font-bold"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deletingWorkflow}
                onClick={() => void confirmDeleteWorkflow()}
                className="inline-flex items-center justify-center gap-1.5 h-8.5 px-3.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold cursor-pointer disabled:opacity-60 transition-colors"
              >
                {deletingWorkflow ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    Deleting…
                  </>
                ) : (
                  <>
                    <Trash2 className="h-3.5 w-3.5" />
                    Delete Workflow
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
