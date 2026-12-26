"use client";

import React from "react";
import {
  BaseEdge,
  EdgeLabelRenderer,
  getBezierPath,
  type EdgeProps,
} from "@xyflow/react";
import { Plus, X } from "lucide-react";

export interface InteractiveEdgeData extends Record<string, unknown> {
  isSubEdge?: boolean;
  executedOk?: boolean;
  edgeLabel?: string;
  onInsertBetween?: (edgeId: string, source: string, target: string, sourceHandle?: string | null) => void;
  onDeleteEdge?: (edgeId: string) => void;
}

export function InteractiveWorkflowEdge({
  id,
  source,
  target,
  sourceHandleId,
  sourceX,
  sourceY,
  targetX,
  targetY,
  sourcePosition,
  targetPosition,
  style = {},
  markerEnd,
  data,
  label,
}: EdgeProps) {
  const edgeData = (data ?? {}) as InteractiveEdgeData;
  const isSub = Boolean(edgeData.isSubEdge);
  const executedOk = Boolean(edgeData.executedOk);

  const [edgePath, labelX, labelY] = getBezierPath({
    sourceX,
    sourceY,
    sourcePosition,
    targetX,
    targetY,
    targetPosition,
  });

  const displayLabel =
    (typeof label === "string" && label) ||
    edgeData.edgeLabel ||
    (executedOk && !isSub ? "1 item" : "");

  return (
    <>
      <BaseEdge
        path={edgePath}
        markerEnd={markerEnd}
        style={{
          ...style,
          stroke: isSub ? "#6366F1" : executedOk ? "#10B981" : "#64748B",
          strokeWidth: executedOk ? 2.4 : 1.8,
          ...(isSub ? { strokeDasharray: "5 4" } : {}),
        }}
      />
      <EdgeLabelRenderer>
        <div
          style={{
            position: "absolute",
            transform: `translate(-50%, -50%) translate(${labelX}px,${labelY}px)`,
            pointerEvents: "all",
          }}
          className="group flex items-center gap-1 nodrag nopan"
        >
          {displayLabel && (
            <span
              className={`rounded-full px-1.5 py-0.5 font-mono text-[9px] font-black border shadow-xs ${
                executedOk
                  ? "bg-emerald-50 dark:bg-emerald-950/90 border-emerald-400 text-emerald-700 dark:text-emerald-300"
                  : "bg-[var(--surface)] border-[var(--line-mid)] text-[var(--ink-2)]"
              }`}
            >
              {displayLabel}
            </span>
          )}

          {!isSub && (
            <div className="opacity-0 group-hover:opacity-100 flex items-center gap-0.5 rounded-full border border-[var(--line-mid)] bg-[var(--surface)] px-1 py-0.5 shadow-sm transition-opacity">
              <button
                type="button"
                title="Insert node here"
                onClick={(e) => {
                  e.stopPropagation();
                  edgeData.onInsertBetween?.(id, source, target, sourceHandleId);
                }}
                className="h-4 w-4 rounded-full hover:bg-[#4F46E5] hover:text-white text-[#4F46E5] flex items-center justify-center cursor-pointer"
              >
                <Plus className="h-2.5 w-2.5" />
              </button>
              <button
                type="button"
                title="Remove connection"
                onClick={(e) => {
                  e.stopPropagation();
                  edgeData.onDeleteEdge?.(id);
                }}
                className="h-4 w-4 rounded-full hover:bg-rose-500 hover:text-white text-rose-500 flex items-center justify-center cursor-pointer"
              >
                <X className="h-2.5 w-2.5" />
              </button>
            </div>
          )}
        </div>
      </EdgeLabelRenderer>
    </>
  );
}
