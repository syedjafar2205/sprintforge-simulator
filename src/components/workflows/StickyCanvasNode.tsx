"use client";

import React from "react";
import type { NodeProps } from "@xyflow/react";
import { Trash2 } from "lucide-react";
import type { CanvasNodeData } from "./WorkflowCanvasNode";

const STICKY_THEMES: Record<
  "amber" | "emerald" | "sky" | "violet" | "rose",
  { wrap: string; dot: string }
> = {
  amber: {
    wrap: "bg-amber-100/95 dark:bg-amber-950/75 border-amber-300 dark:border-amber-700 text-amber-950 dark:text-amber-100",
    dot: "bg-amber-400",
  },
  emerald: {
    wrap: "bg-emerald-100/95 dark:bg-emerald-950/75 border-emerald-300 dark:border-emerald-700 text-emerald-950 dark:text-emerald-100",
    dot: "bg-emerald-400",
  },
  sky: {
    wrap: "bg-sky-100/95 dark:bg-sky-950/75 border-sky-300 dark:border-sky-700 text-sky-950 dark:text-sky-100",
    dot: "bg-sky-400",
  },
  violet: {
    wrap: "bg-violet-100/95 dark:bg-violet-950/75 border-violet-300 dark:border-violet-700 text-violet-950 dark:text-violet-100",
    dot: "bg-violet-400",
  },
  rose: {
    wrap: "bg-rose-100/95 dark:bg-rose-950/75 border-rose-300 dark:border-rose-700 text-rose-950 dark:text-rose-100",
    dot: "bg-rose-400",
  },
};

export interface StickyNodeData extends CanvasNodeData {
  onUpdateSticky?: (
    nodeId: string,
    patch: { stickyText?: string; stickyColor?: "amber" | "emerald" | "sky" | "violet" | "rose" }
  ) => void;
}

export function StickyCanvasNode({ id, data, selected }: NodeProps) {
  const sData = data as StickyNodeData;
  const colorKey = sData.config?.stickyColor ?? "amber";
  const theme = STICKY_THEMES[colorKey] ?? STICKY_THEMES.amber;

  return (
    <div
      className={`group min-w-[230px] max-w-[320px] rounded-xl border-2 p-2.5 shadow-sm transition-shadow ${theme.wrap} ${
        selected ? "ring-2 ring-[#4F46E5]/40" : ""
      }`}
    >
      <div className="flex items-center justify-between gap-2 pb-1.5 mb-1 border-b border-black/10 dark:border-white/10">
        <div className="flex items-center gap-1">
          {(["amber", "emerald", "sky", "violet", "rose"] as const).map((swatch) => (
            <button
              key={swatch}
              type="button"
              title={`Sticky color: ${swatch}`}
              onClick={(e) => {
                e.stopPropagation();
                sData.onUpdateSticky?.(id, { stickyColor: swatch });
              }}
              className={`h-3.5 w-3.5 rounded-full ${STICKY_THEMES[swatch].dot} cursor-pointer ${
                colorKey === swatch ? "ring-2 ring-black/40 dark:ring-white/60" : "opacity-75"
              }`}
            />
          ))}
        </div>
        <button
          type="button"
          title="Delete sticky note"
          onClick={(e) => {
            e.stopPropagation();
            sData.onDeleteNode?.(id);
          }}
          className="h-5 w-5 rounded hover:bg-black/10 dark:hover:bg-white/10 flex items-center justify-center opacity-70 group-hover:opacity-100 cursor-pointer"
        >
          <Trash2 className="h-3 w-3" />
        </button>
      </div>
      <textarea
        value={sData.config?.stickyText ?? ""}
        onChange={(e) => sData.onUpdateSticky?.(id, { stickyText: e.target.value })}
        onMouseDown={(e) => e.stopPropagation()}
        placeholder="Add workflow documentation or reminder..."
        rows={3}
        className="w-full resize-none bg-transparent text-[11px] leading-relaxed font-medium outline-none placeholder:opacity-60 nodrag nowheel"
      />
    </div>
  );
}
