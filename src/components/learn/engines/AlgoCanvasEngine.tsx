"use client";

import { BeginnerExplainCard } from "./BeginnerExplainCard";

import React, { useCallback, useEffect, useId, useRef, useState } from "react";
import {
  Check,
  Copy,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
  Terminal,
  X,
} from "lucide-react";
import type {
  AlgoArrayCell,
  AlgoBar,
  AlgoBitView,
  AlgoBucketItem,
  AlgoChainNode,
  AlgoGraphEdge,
  AlgoGraphNode,
  AlgoLang,
  AlgoMatrixView,
  AlgoVisualLesson,
} from "../../../domain/visual-syllabus/types";
import { Button, Label, Mark } from "../../roleloop/ui";

/**
 * Provides native Fullscreen API with an automatic fixed-overlay React fallback
 * when browser or iframe policies block native requestFullscreen.
 */
export function useStageFullscreen() {
  const stageWrapperRef = useRef<HTMLDivElement | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);

  useEffect(() => {
    function handleFsChange() {
      const active = Boolean(document.fullscreenElement);
      if (!active) setIsFullscreen(false);
    }
    function handleEsc(e: KeyboardEvent) {
      if (e.key === "Escape" && isFullscreen && !document.fullscreenElement) {
        setIsFullscreen(false);
      }
    }
    document.addEventListener("fullscreenchange", handleFsChange);
    window.addEventListener("keydown", handleEsc);
    return () => {
      document.removeEventListener("fullscreenchange", handleFsChange);
      window.removeEventListener("keydown", handleEsc);
    };
  }, [isFullscreen]);

  const toggleFullscreen = useCallback(() => {
    const el = stageWrapperRef.current;
    if (isFullscreen) {
      if (document.fullscreenElement) {
        void document.exitFullscreen().catch(() => {});
      }
      setIsFullscreen(false);
      return;
    }
    if (el && typeof el.requestFullscreen === "function") {
      el.requestFullscreen()
        .then(() => setIsFullscreen(true))
        .catch(() => setIsFullscreen(true));
    } else {
      setIsFullscreen(true);
    }
  }, [isFullscreen]);

  return { stageWrapperRef, isFullscreen, toggleFullscreen };
}

export interface StepTimelineBarProps {
  steps: Array<{ tag: string; title: string }>;
  stepIdx: number;
  onStepChange: (idx: number) => void;
}

export function getFriendlyStepTag(tag: string): string {
  switch (tag.toUpperCase()) {
    case "CONCEPT":
      return "Simple Idea";
    case "FILL":
    case "GROW":
    case "STEP":
    case "FLOW":
      return "How It Works";
    case "QUERY":
    case "PATTERN":
    case "STATE":
    case "TRACE":
      return "Worked Example";
    case "NARROW":
      return "Step-by-Step";
    case "WATCH OUT":
      return "Beginner Tip";
    default:
      return tag;
  }
}

/**
 * Shared bottom step pill bar: clickable plain-English steps without redundant arrows.
 */
export function StepTimelineBar({
  steps,
  stepIdx,
  onStepChange,
}: StepTimelineBarProps) {
  const total = steps.length;
  const clamped = Math.max(0, Math.min(stepIdx, Math.max(0, total - 1)));
  return (
    <div className="rounded-[var(--r)] border-2 border-[var(--ink)] bg-[var(--surface)] px-3 py-2.5 shadow-[var(--sh-sm)] space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-mono text-[11px] font-extrabold text-[var(--ink-2)]">
          Lesson Steps · {clamped + 1} of {total}
        </span>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {steps.map((s, idx) => {
          const active = idx === clamped;
          return (
            <button
              key={`${idx}-${s.tag}-${s.title}`}
              type="button"
              onClick={() => onStepChange(idx)}
              className={`rounded-[var(--r-sm)] border-2 border-[var(--ink)] px-2.5 py-1 font-mono text-[10.5px] font-black transition-all ${
                active
                  ? "bg-[var(--yellow)] text-[#111] shadow-[var(--sh-sm)]"
                  : idx < clamped
                    ? "bg-[var(--acid)]/40 text-[var(--ink)] hover:bg-[var(--paper-2)]"
                    : "bg-[var(--paper)] text-[var(--ink-2)] hover:bg-[var(--paper-2)]"
              }`}
              title={s.title}
            >
              {idx + 1}. {getFriendlyStepTag(s.tag)}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/**
 * Single Play -> Pause -> Replay button (plays step-by-step once cleanly, then shows Replay).
 */
export function StagePlaybackButton({
  playing,
  playCompleted = false,
  onPlayAction,
}: {
  playing: boolean;
  playCompleted?: boolean;
  onPlayAction: () => void;
}) {
  const icon = playing ? (
    <Pause className="h-3 w-3" />
  ) : playCompleted ? (
    <RotateCcw className="h-3 w-3" />
  ) : (
    <Play className="h-3 w-3" />
  );
  const label = playing ? "Pause" : playCompleted ? "Replay" : "Play";

  return (
    <Button
      type="button"
      size="sm"
      variant={playing ? "accent" : "default"}
      accentColor="acid"
      onClick={onPlayAction}
      className="!h-7 !px-2.5 !text-[11px]"
      aria-label={`${label} lesson animation`}
      title={playing ? "Pause animation (P)" : playCompleted ? "Replay from Step 1 (P)" : "Play once from current step (P)"}
    >
      {icon}
      {label}
    </Button>
  );
}

export interface InteractiveItemSpec {
  id: string;
  badge: string;
  title: string;
  detail: string;
  tip?: string;
  codeSnippet?: string;
}

/**
 * Clickable & step-navigable item inspector rendered cleanly below the visual stage.
 */
export function InteractiveFocusBar({
  items,
  selectedId,
  onSelectId,
  promptText = "Click any box, bar, row, or node above to highlight and inspect it",
}: {
  items: InteractiveItemSpec[];
  selectedId: string | null;
  onSelectId: (id: string | null) => void;
  promptText?: string;
}) {
  if (!items || items.length === 0) return null;
  const activeIdx = selectedId ? items.findIndex((i) => i.id === selectedId) : -1;
  const current = activeIdx >= 0 ? items[activeIdx] : null;

  return (
    <div className="border-t-2 border-[var(--ink)] bg-[var(--paper-2)] px-3 py-2.5 space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1 min-w-0">
          {items.map((item, idx) => {
            const isSel = item.id === selectedId;
            return (
                <button
                key={item.id}
                type="button"
                onMouseEnter={() => onSelectId(item.id)}
                onClick={() => onSelectId(isSel ? null : item.id)}
                className={`rounded-[var(--r-sm)] border px-2 py-0.5 font-mono text-[10px] font-black transition-all ${
                  isSel
                    ? "border-[var(--ink)] bg-[#2645e8] text-white shadow-[var(--sh-sm)]"
                    : "border-[var(--line-mid)] bg-[var(--surface)] text-[var(--ink-2)] hover:border-[var(--ink)] hover:bg-[var(--yellow)] hover:text-[#111]"
                }`}
              >
                {item.badge || `#${idx + 1}`}
              </button>
            );
          })}
        </div>

        {current && (
          <Button
            type="button"
            size="sm"
            onClick={() => onSelectId(null)}
            aria-label="Clear selected item"
            className="!h-6 !px-1.5 shrink-0"
          >
            <X className="h-3 w-3" />
          </Button>
        )}
      </div>

      {current ? (
        <div className="rounded-[var(--r-sm)] border-2 border-[#2645e8] bg-[var(--surface)] px-3 py-2 space-y-1">
          <div className="flex flex-wrap items-center justify-between gap-1.5">
            <span className="font-mono text-xs font-black text-[var(--ink)]">
              {current.title}
            </span>
            <Mark color="blue" className="!text-[9.5px]">
              {current.badge}
            </Mark>
          </div>
          <p className="text-xs leading-relaxed text-[var(--ink-2)]">
            {current.detail}
          </p>
          {current.tip && (
            <p className="font-mono text-[10.5px] font-bold text-[#12804a]">
              Tip: {current.tip}
            </p>
          )}
          {current.codeSnippet && (
            <pre className="mt-1 rounded border border-[var(--line-mid)] bg-[#1B1B1A] text-[#F5F2EA] px-2.5 py-1.5 font-mono text-[10.5px] overflow-x-auto whitespace-pre">
              {current.codeSnippet}
            </pre>
          )}
        </div>
      ) : (
        <p className="font-mono text-[10.5px] font-bold text-[var(--ink-3)]">
          {promptText}
        </p>
      )}
    </div>
  );
}

export interface LineCodeCardProps {
  langLabel: string;
  code: string;
  activeLines?: number[];
  headerRight?: React.ReactNode;
  footer?: React.ReactNode;
}

/**
 * Line-numbered dark code viewer with warm coral/amber line highlights for active steps.
 */
export function LineCodeCard({
  langLabel,
  code,
  activeLines = [],
  headerRight,
  footer,
}: LineCodeCardProps) {
  const [copied, setCopied] = useState(false);
  const activeSet = new Set(activeLines);
  const lines = code.split("\n");

  function handleCopy() {
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      void navigator.clipboard.writeText(code).then(() => {
        setCopied(true);
        window.setTimeout(() => setCopied(false), 1500);
      });
    }
  }

  return (
    <div className="rounded-[var(--r)] border-2 border-[var(--ink)] bg-[var(--surface)] shadow-[var(--sh-sm)] overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-[var(--ink)] bg-[var(--paper-2)] px-3 py-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <Mark color="surface" className="!text-[10px]">
            {langLabel}
          </Mark>
          {activeLines.length > 0 && (
            <span className="font-mono text-[10px] font-bold text-[var(--ink-3)] truncate">
              Line{activeLines.length > 1 ? "s" : ""} {activeLines.join(", ")}
            </span>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {headerRight}
          <Button
            type="button"
            size="sm"
            onClick={handleCopy}
            className="!h-7 !px-2 !text-[10px]"
            aria-label="Copy code"
          >
            {copied ? <Check className="h-3 w-3 text-[var(--success)]" /> : <Copy className="h-3 w-3" />}
            {copied ? "Copied" : "Copy"}
          </Button>
        </div>
      </div>

      <div className="bg-[#1B1B1A] text-[#F5F2EA] overflow-x-auto py-2 font-mono text-[11px] leading-5">
        {lines.map((lineText, idx) => {
          const lineNo = idx + 1;
          const isActive = activeSet.has(lineNo);
          return (
            <div
              key={lineNo}
              className={`flex min-w-max px-2.5 transition-colors ${
                isActive
                  ? "bg-[#fab775]/20 border-l-4 border-[#fa9387] text-[#fff7e6] font-semibold"
                  : "border-l-4 border-transparent text-[#d6d1c6]"
              }`}
            >
              <span
                className={`select-none w-7 shrink-0 pr-2 text-right text-[10px] ${
                  isActive ? "text-[#fadd7c] font-black" : "text-[#7a746a]"
                }`}
              >
                {lineNo}
              </span>
              <span className="whitespace-pre pr-4">{lineText || " "}</span>
            </div>
          );
        })}
      </div>

      {footer && (
        <div className="border-t-2 border-[var(--ink)] bg-[var(--paper-2)] px-3 py-2">
          {footer}
        </div>
      )}
    </div>
  );
}

export interface AlgoCanvasEngineProps {
  lesson: AlgoVisualLesson;
  stepIdx: number;
  onStepChange: (idx: number) => void;
  algoLang: AlgoLang;
  onAlgoLangChange: (lang: AlgoLang) => void;
  lockedLang?: AlgoLang;
  autoplay: boolean;
  playCompleted?: boolean;
  onToggleAutoplay: () => void;
  onReplay: () => void;
  replayNonce?: number;
  onOpenPythonSandbox: (code: string, fromJava: boolean) => void;
  onOpenJavaSandbox?: (code: string) => void;
  nextLessonTitle?: string;
  onNextLesson?: () => void;
}

const BAR_COLORS: Record<NonNullable<AlgoBar["accent"]>, { front: string; top: string; side: string; texture?: "hatch" | "dots" }> = {
  yellow: { front: "#fadd7c", top: "#fde9a6", side: "#d9b94c" },
  acid: { front: "#c9f07a", top: "#def8a7", side: "#9ec94b", texture: "dots" },
  coral: { front: "#fa9387", top: "#fcb6ae", side: "#d46256", texture: "hatch" },
  cyan: { front: "#7cdbe4", top: "#ade9ef", side: "#4bb3be", texture: "dots" },
};

function getCellStyle(state: AlgoArrayCell["state"]) {
  switch (state) {
    case "match":
      return { front: "#c9f07a", top: "#def8a7", side: "#9ec94b", text: "#111", texture: "dots" as const };
    case "active":
      return { front: "#fadd7c", top: "#fde9a6", side: "#d9b94c", text: "#111", texture: "hatch" as const };
    case "dim":
      return { front: "var(--surface-2)", top: "var(--paper)", side: "var(--paper-2)", text: "var(--ink-3)", texture: undefined };
    default:
      return { front: "var(--surface)", top: "var(--field)", side: "var(--surface-2)", text: "var(--ink)", texture: undefined };
  }
}

function getNodeStateColor(state: AlgoChainNode["state"]) {
  switch (state) {
    case "match":
      return { fill: "#c9f07a", top: "#def8a7", text: "#111", texture: "dots" as const };
    case "active":
      return { fill: "#fadd7c", top: "#fde9a6", text: "#111", texture: "hatch" as const };
    case "dim":
      return { fill: "var(--surface-2)", top: "var(--paper)", text: "var(--ink-3)", texture: undefined };
    default:
      return { fill: "var(--surface)", top: "var(--field)", text: "var(--ink)", texture: undefined };
  }
}

/**
 * Interactive Isometric SVG Algorithm Canvas + synchronized Java/Python Code Explorer.
 */
export function AlgoCanvasEngine({
  lesson,
  stepIdx,
  onStepChange,
  algoLang,
  onAlgoLangChange,
  lockedLang,
  autoplay,
  playCompleted = false,
  onToggleAutoplay,
  replayNonce = 0,
  onOpenPythonSandbox,
  onOpenJavaSandbox,
  nextLessonTitle,
  onNextLesson,
}: AlgoCanvasEngineProps) {
  const uid = useId().replace(/:/g, "");
  const gridPatternId = `algo-grid-${uid}`;
  const hatchPatternId = `algo-hatch-${uid}`;
  const shadowFilterId = `algo-shadow-${uid}`;
  const arrowId = `algo-arrow-${uid}`;
  const activeArrowId = `algo-arrow-active-${uid}`;

  const { stageWrapperRef, isFullscreen, toggleFullscreen } = useStageFullscreen();
  const [selectedItemId, setSelectedItemId] = useState<string | null>(null);

  const total = lesson.steps.length;
  const clamped = Math.max(0, Math.min(stepIdx, Math.max(0, total - 1)));
  const cur = lesson.steps[clamped];

  useEffect(() => {
    setSelectedItemId(null);
  }, [lesson.id, clamped]);

  if (!cur) return null;

  const tagColor =
    cur.tag === "WATCH OUT"
      ? "coral"
      : cur.tag === "GROW" || cur.tag === "FILL"
        ? "acid"
        : cur.tag === "NARROW"
          ? "cyan"
          : "yellow";

  const effectiveLang = lockedLang ?? algoLang;
  const displayedCode = effectiveLang === "python" ? cur.pythonCode : cur.javaCode;
  const baseActiveLines =
    effectiveLang === "python" ? cur.pythonActiveLines : cur.javaActiveLines;

  // Build clickable/inspectable metadata for every visible element on this step
  const interactiveItems: InteractiveItemSpec[] = [];
  if (cur.buckets) {
    cur.buckets.forEach((b, idx) => {
      const codeLines = displayedCode.split("\n");
      const token = b.key.split(/[\s(=:]+/).filter((w) => w.length >= 2).pop() ?? b.key;
      const matchingLine = codeLines.find((l) => l.toLowerCase().includes(token.toLowerCase()));
      interactiveItems.push({
        id: `bucket-${idx}`,
        badge: `#${idx}`,
        title: `${b.key} -> ${String(b.val)}`,
        detail: b.highlight
          ? `Active box in this step: "${b.key}" currently holds ${String(b.val)}.`
          : `Stored box "${b.key}" holds ${String(b.val)} while the step runs.`,
        tip: matchingLine ? `Used directly in your code: ${matchingLine.trim()}` : undefined,
      });
    });
  }
  if (cur.bars) {
    cur.bars.forEach((bar, idx) => {
      interactiveItems.push({
        id: `bar-${idx}`,
        badge: bar.label,
        title: `${bar.label} = ${bar.unitLabel}`,
        detail: `Shows work needed (${bar.unitLabel}) for ${bar.label}. Taller bars mean more steps as data grows.`,
        tip: bar.accent === "coral" ? "Watch out: this grows fast on large inputs!" : undefined,
      });
    });
  }
  if (cur.cells) {
    cur.cells.forEach((cell, idx) => {
      interactiveItems.push({
        id: `cell-${idx}`,
        badge: `[${cell.idx}]`,
        title: `Index [${cell.idx}] = ${String(cell.val)}${cell.pointer ? ` (${cell.pointer})` : ""}`,
        detail:
          cell.state === "match"
            ? `Matched item at slot [${cell.idx}] with value ${String(cell.val)}.`
            : cell.state === "active"
              ? `Currently inspecting slot [${cell.idx}] (value ${String(cell.val)}).`
              : cell.state === "dim"
                ? `Already ruled out / outside the current window at [${cell.idx}].`
                : `Waiting slot [${cell.idx}] holding ${String(cell.val)}.`,
      });
    });
  }
  if (cur.nodes) {
    cur.nodes.forEach((node, idx) => {
      interactiveItems.push({
        id: `node-${idx}`,
        badge: node.badge || `Node ${idx + 1}`,
        title: `${node.label}${node.next ? ` -> ${node.next}` : ""}`,
        detail:
          node.state === "match"
            ? `Completed/matched node "${node.label}".`
            : node.state === "active"
              ? `Currently running / active node "${node.label}".`
              : `Node "${node.label}" in sequence (${node.state ?? "idle"}).`,
      });
    });
  }
  if (cur.graphNodes) {
    cur.graphNodes.forEach((gn, idx) => {
      const edges = (cur.graphEdges ?? []).filter((e) => e.from === gn.id || e.to === gn.id);
      interactiveItems.push({
        id: `graph-${gn.id}`,
        badge: gn.id,
        title: `Node ${gn.id}${gn.dist !== undefined ? ` (dist: ${gn.dist})` : ""}`,
        detail: `State: ${gn.state}. Connects to ${edges.length} edge(s) in the graph.`,
      });
    });
  }
  if (cur.matrix) {
    cur.matrix.rows.forEach((row, rIdx) => {
      row.forEach((cell, cIdx) => {
        if (cell.state === "active" || cell.state === "best" || interactiveItems.length < 10) {
          interactiveItems.push({
            id: `mat-${rIdx}-${cIdx}`,
            badge: `[${cur.matrix?.rowLabels[rIdx] ?? rIdx},${cur.matrix?.colLabels[cIdx] ?? cIdx}]`,
            title: `Cell (${cur.matrix?.rowLabels[rIdx] ?? rIdx}, ${cur.matrix?.colLabels[cIdx] ?? cIdx}) = ${String(cell.val)}`,
            detail: `DP table state: ${cell.state}.`,
          });
        }
      });
    });
  }

  // Also highlight code lines matching the clicked item
  const selectedItemObj = interactiveItems.find((i) => i.id === selectedItemId) ?? null;
  const activeLines = (() => {
    if (!selectedItemObj || !cur.buckets) return baseActiveLines;
    const matchToken = selectedItemObj.title.split(/[\s(=:->]+/).filter((w) => w.length >= 2);
    const codeLines = displayedCode.split("\n");
    const extra: number[] = [];
    codeLines.forEach((line, lIdx) => {
      if (matchToken.some((tok) => tok !== "int" && tok !== "String" && line.toLowerCase().includes(tok.toLowerCase()))) {
        extra.push(lIdx + 1);
      }
    });
    return extra.length > 0 ? extra : baseActiveLines;
  })();

  function toggleItemSelection(id: string) {
    setSelectedItemId((prev) => (prev === id ? null : id));
  }

  // Compute stacked section offsets cleanly inside 640-wide SVG
  interface Section {
    kind: "bars" | "cells" | "nodes" | "buckets" | "graph" | "matrix" | "bits";
    y: number;
    h: number;
  }

  const sections: Section[] = [];
  let cursorY = 18;

  if (cur.bars && cur.bars.length > 0) {
    sections.push({ kind: "bars", y: cursorY, h: 220 });
    cursorY += 232;
  }
  if (cur.cells && cur.cells.length > 0) {
    const maxValLen = Math.max(1, ...cur.cells.map((c) => String(c.val).length));
    const cellPerRow =
      maxValLen > 12
        ? Math.min(3, cur.cells.length)
        : maxValLen > 7
          ? Math.min(5, cur.cells.length)
          : cur.cells.length > 10
            ? 8
            : cur.cells.length;
    const rows = Math.ceil(cur.cells.length / Math.max(1, cellPerRow));
    const hasTallCell = maxValLen > 9;
    const ptrStaggerExtra = cur.cells.some((c, i) => i > 0 && Boolean(c.pointer) && Boolean(cur.cells?.[i - 1]?.pointer)) ? 18 : 0;
    const h = (cur.windowBadge ? 40 : 18) + ptrStaggerExtra + rows * (hasTallCell ? 116 : 104);
    sections.push({ kind: "cells", y: cursorY, h });
    cursorY += h + 14;
  }
  if (cur.nodes && cur.nodes.length > 0) {
    const chainRows = computeChainNodeRows(cur.nodes);
    const h = 28 + chainRows.length * 106;
    sections.push({ kind: "nodes", y: cursorY, h });
    cursorY += h + 14;
  }
  if (cur.buckets && cur.buckets.length > 0) {
    const forceSingleCol =
      cur.buckets.length <= 4 ||
      cur.buckets.some((b) => b.key.length + String(b.val).length > 26);
    const rowCount = forceSingleCol
      ? cur.buckets.length
      : Math.ceil(cur.buckets.length / 2);
    const rowStep = forceSingleCol ? 50 : 44;
    const h = 24 + rowCount * rowStep;
    sections.push({ kind: "buckets", y: cursorY, h });
    cursorY += h + 14;
  }
  if (cur.graphNodes && cur.graphNodes.length > 0) {
    sections.push({ kind: "graph", y: cursorY, h: 255 });
    cursorY += 268;
  }
  if (cur.matrix) {
    const rCount = cur.matrix.rowLabels.length;
    const h = 44 + rCount * 36;
    sections.push({ kind: "matrix", y: cursorY, h });
    cursorY += h + 14;
  }
  if (cur.bits) {
    const h = cur.bits.bitRowB ? 185 : 140;
    sections.push({ kind: "bits", y: cursorY, h });
    cursorY += h + 14;
  }

  const svgHeight = Math.max(250, cursorY + 8);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
      {/* Left 7 Columns: Isometric Stage + Bottom Step Bar */}
      <div className="lg:col-span-7 min-w-0 space-y-3">
        <div
          ref={stageWrapperRef}
          className={
            isFullscreen
              ? "fixed inset-0 z-50 flex flex-col bg-[var(--paper)] p-4 sm:p-6 overflow-auto"
              : "rounded-[var(--r)] border-2 border-[var(--ink)] bg-[var(--canvas)] shadow-[var(--sh)] overflow-hidden"
          }
        >
          {/* Stage Top Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-[var(--ink)] bg-[var(--paper-2)] px-3 py-2">
            <div className="flex flex-wrap items-center gap-1.5 min-w-0">
              <Mark color="blue" className="!text-[10px]">
                Step-by-Step Visual Stage
              </Mark>
              <span className="font-mono text-[10px] font-bold text-[var(--ink-2)] truncate">
                {lesson.visualMode.replace(/_/g, " ")}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <StagePlaybackButton
                playing={autoplay}
                playCompleted={playCompleted}
                onPlayAction={onToggleAutoplay}
              />
              <Button
                type="button"
                size="sm"
                onClick={toggleFullscreen}
                className="!h-7 !px-2 !text-[11px]"
                aria-label={isFullscreen ? "Exit fullscreen" : "Enter fullscreen"}
              >
                {isFullscreen ? (
                  <Minimize2 className="h-3 w-3" />
                ) : (
                  <Maximize2 className="h-3 w-3" />
                )}
              </Button>
            </div>
          </div>

          {/* Isometric SVG Stage */}
          <div
            key={`${lesson.id}-${replayNonce}`}
            className="bg-[var(--paper)] p-2 sm:p-3"
          >
            <svg
              viewBox={`0 0 640 ${svgHeight}`}
              className="w-full h-auto block rounded-[var(--r-sm)] border-2 border-[var(--ink)] bg-[var(--paper-2)]"
              role="img"
              aria-label={`Algorithm visual diagram for ${cur.title}`}
            >
              <defs>
                {/* Diamond isometric floor grid */}
                <pattern
                  id={gridPatternId}
                  width="48"
                  height="28"
                  patternUnits="userSpaceOnUse"
                >
                  <path
                    d="M 24 0 L 48 14 L 24 28 L 0 14 Z"
                    fill="none"
                    stroke="var(--line-soft)"
                    strokeWidth="1"
                  />
                </pattern>
                {/* Diagonal hatch for active blocks */}
                <pattern
                  id={hatchPatternId}
                  width="8"
                  height="8"
                  patternUnits="userSpaceOnUse"
                  patternTransform="rotate(45)"
                >
                  <line
                    x1="0"
                    y1="0"
                    x2="0"
                    y2="8"
                    stroke="#111111"
                    strokeOpacity="0.16"
                    strokeWidth="2.5"
                  />
                </pattern>
                {/* Distinct dot matrix texture for matched/completed items */}
                <pattern
                  id={`${gridPatternId}-dots`}
                  width="9"
                  height="9"
                  patternUnits="userSpaceOnUse"
                >
                  <circle cx="3" cy="3" r="1.2" fill="#111111" fillOpacity="0.13" />
                </pattern>
                {/* Hard Neo-Brutalist isometric shadow */}
                <filter id={shadowFilterId} x="-8%" y="-8%" width="124%" height="124%">
                  <feDropShadow
                    dx="3"
                    dy="3"
                    stdDeviation="0"
                    floodColor="var(--shadow-color)"
                    floodOpacity="0.85"
                  />
                </filter>
                <marker
                  id={arrowId}
                  viewBox="0 0 10 10"
                  refX="8"
                  refY="5"
                  markerWidth="6"
                  markerHeight="6"
                  orient="auto-start-reverse"
                >
                  <path d="M 0 1 L 10 5 L 0 9 z" fill="var(--ink)" />
                </marker>
                <marker
                  id={activeArrowId}
                  viewBox="0 0 10 10"
                  refX="8"
                  refY="5"
                  markerWidth="6"
                  markerHeight="6"
                  orient="auto-start-reverse"
                >
                  <path d="M 0 1 L 10 5 L 0 9 z" fill="#d4291b" />
                </marker>
              </defs>

              <rect width="640" height={svgHeight} fill={`url(#${gridPatternId})`} />

              {sections.map((sec) => {
                const dotsPatternId = `${gridPatternId}-dots`;
                if (sec.kind === "bars" && cur.bars) {
                  return renderBars(
                    cur.bars,
                    sec.y,
                    sec.h,
                    hatchPatternId,
                    dotsPatternId,
                    shadowFilterId,
                    selectedItemId,
                    toggleItemSelection
                  );
                }
                if (sec.kind === "cells" && cur.cells) {
                  return renderCells(
                    cur.cells,
                    cur.windowBadge,
                    sec.y,
                    hatchPatternId,
                    dotsPatternId,
                    shadowFilterId,
                    selectedItemId,
                    toggleItemSelection
                  );
                }
                if (sec.kind === "nodes" && cur.nodes) {
                  return renderChainNodes(
                    cur.nodes,
                    lesson.visualMode === "stack_queue_heap",
                    sec.y,
                    hatchPatternId,
                    dotsPatternId,
                    shadowFilterId,
                    arrowId,
                    selectedItemId,
                    toggleItemSelection
                  );
                }
                if (sec.kind === "buckets" && cur.buckets) {
                  return renderBuckets(
                    cur.buckets,
                    sec.y,
                    dotsPatternId,
                    shadowFilterId,
                    selectedItemId,
                    toggleItemSelection
                  );
                }
                if (sec.kind === "graph" && cur.graphNodes) {
                  return renderGraph(
                    cur.graphNodes,
                    cur.graphEdges ?? [],
                    sec.y,
                    sec.h,
                    hatchPatternId,
                    dotsPatternId,
                    shadowFilterId,
                    arrowId,
                    activeArrowId,
                    selectedItemId,
                    toggleItemSelection
                  );
                }
                if (sec.kind === "matrix" && cur.matrix) {
                  return renderMatrix(
                    cur.matrix,
                    sec.y,
                    hatchPatternId,
                    shadowFilterId,
                    selectedItemId,
                    toggleItemSelection
                  );
                }
                if (sec.kind === "bits" && cur.bits) {
                  return renderBits(cur.bits, sec.y, shadowFilterId);
                }
                return null;
              })}

              {sections.length === 0 && (
                <g transform="translate(140, 85)">
                  <rect
                    width="360"
                    height="80"
                    rx="8"
                    fill="var(--surface)"
                    stroke="var(--ink)"
                    strokeWidth="2"
                    filter={`url(#${shadowFilterId})`}
                  />
                  <text
                    x="180"
                    y="36"
                    textAnchor="middle"
                    fill="var(--ink)"
                    fontSize="13"
                    fontWeight="800"
                    fontFamily="ui-monospace, monospace"
                  >
                    {cur.readoutLabel}
                  </text>
                  <text
                    x="180"
                    y="58"
                    textAnchor="middle"
                    fill="var(--accent)"
                    fontSize="14"
                    fontWeight="900"
                    fontFamily="ui-monospace, monospace"
                  >
                    {cur.readoutValue}
                  </text>
                </g>
              )}
            </svg>
          </div>

          <InteractiveFocusBar
            items={interactiveItems}
            selectedId={selectedItemId}
            onSelectId={setSelectedItemId}
            promptText="Click any box, bar, cell, or node above (or use < > arrows) to highlight it and see matching code lines"
          />
        </div>

        {/* Bottom Step Timeline */}
        <StepTimelineBar
          steps={lesson.steps}
          stepIdx={clamped}
          onStepChange={onStepChange}
        />
      </div>

      {/* Right 5 Columns: Narrative + Java/Python Code + State Readout */}
      <div className="lg:col-span-5 min-w-0 space-y-3">
        {/* Step Narrative Card */}
        <div className="rounded-[var(--r)] border-2 border-[var(--ink)] bg-[var(--canvas)] p-4 shadow-[var(--sh)] space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Mark color={tagColor} className="!text-[10px]">
              Step {clamped + 1} of {total} · {getFriendlyStepTag(cur.tag)}
            </Mark>
            <div className="flex items-center gap-1.5">
              <Button
                type="button"
                size="sm"
                onClick={() => onStepChange(Math.max(0, clamped - 1))}
                disabled={clamped === 0}
              >
                &larr; Back
              </Button>
              {clamped >= total - 1 && onNextLesson ? (
                <Button
                  type="button"
                  size="sm"
                  variant="accent"
                  accentColor="mint"
                  onClick={onNextLesson}
                  className="max-w-[200px] truncate"
                >
                  Next: {nextLessonTitle ?? "Next Lesson"} &rarr;
                </Button>
              ) : (
                <Button
                  type="button"
                  size="sm"
                  variant="primary"
                  onClick={() => onStepChange(Math.min(total - 1, clamped + 1))}
                  disabled={clamped >= total - 1}
                >
                  Next &rarr;
                </Button>
              )}
            </div>
          </div>

          <div className="space-y-1.5">
            <h3 className="headline text-base sm:text-lg text-[var(--ink)]">
              {cur.title}
            </h3>
            <p className="text-xs sm:text-[13px] leading-relaxed text-[var(--ink-2)]">
              {cur.explanation}
            </p>
          </div>

          <BeginnerExplainCard
            searchSource={`${cur.title} ${cur.explanation} ${cur.notice ?? ""} ${displayedCode}`}
            exampleOutput={
              cur.readoutValue
                ? `${cur.readoutLabel}: ${cur.readoutValue}`
                : undefined
            }
          />

          {cur.notice && (
            <div className="rounded-[var(--r-sm)] border-2 border-[var(--ink)] bg-[var(--yellow)] text-[#111] px-3 py-2 text-xs font-bold leading-snug">
              <span className="font-black uppercase tracking-wide text-[10px] mr-1.5">
                Notice:
              </span>
              {cur.notice}
            </div>
          )}
        </div>

        {/* State Readout Card */}
        <div className="rounded-[var(--r)] border-2 border-[var(--ink)] bg-[var(--paper-2)] px-3.5 py-2.5 shadow-[var(--sh-sm)] flex flex-wrap items-center justify-between gap-2">
          <Label className="!text-[11px]">{cur.readoutLabel}</Label>
          <span className="rounded-[var(--r-sm)] border-2 border-[var(--ink)] bg-[var(--acid)] text-[#111] px-2.5 py-1 font-mono text-xs font-black">
            {cur.readoutValue}
          </span>
        </div>

        {/* Synchronized Java / Python Code Card */}
        <LineCodeCard
          langLabel={effectiveLang === "python" ? "Python 3" : "Java 17"}
          code={displayedCode}
          activeLines={activeLines}
          headerRight={
            lockedLang ? (
              <Mark color={effectiveLang === "python" ? "yellow" : "blue"} className="!text-[10px]">
                {effectiveLang === "python" ? "Python 3" : "Java 17"}
              </Mark>
            ) : (
              <div className="inline-flex rounded-[var(--r-sm)] border-2 border-[var(--ink)] bg-[var(--surface)] overflow-hidden">
                <button
                  type="button"
                  onClick={() => onAlgoLangChange("java")}
                  className={`px-2 py-1 text-[10px] font-black transition-colors ${
                    effectiveLang === "java"
                      ? "bg-[var(--yellow)] text-[#111]"
                      : "text-[var(--ink-2)] hover:bg-[var(--hover)]"
                  }`}
                >
                  Java
                </button>
                <button
                  type="button"
                  onClick={() => onAlgoLangChange("python")}
                  className={`border-l-2 border-[var(--ink)] px-2 py-1 text-[10px] font-black transition-colors ${
                    effectiveLang === "python"
                      ? "bg-[var(--yellow)] text-[#111]"
                      : "text-[var(--ink-2)] hover:bg-[var(--hover)]"
                  }`}
                >
                  Python
                </button>
              </div>
            )
          }
          footer={
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] font-bold text-[var(--ink-2)]">
                {effectiveLang === "java"
                  ? "Run and edit this Java code right in your browser"
                  : "Run and edit this Python code right in your browser"}
              </span>
              {effectiveLang === "java" && onOpenJavaSandbox ? (
                <Button
                  type="button"
                  size="sm"
                  variant="accent"
                  accentColor="acid"
                  onClick={() => onOpenJavaSandbox(cur.javaCode)}
                >
                  <Terminal className="h-3.5 w-3.5" />
                  Run Java Live &rarr;
                </Button>
              ) : (
                <Button
                  type="button"
                  size="sm"
                  variant="accent"
                  accentColor="mint"
                  onClick={() =>
                    onOpenPythonSandbox(
                      lesson.pythonRunnable || cur.pythonCode,
                      effectiveLang === "java"
                    )
                  }
                >
                  <Terminal className="h-3.5 w-3.5" />
                  Run Python Live &rarr;
                </Button>
              )}
            </div>
          }
        />
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Isometric SVG Primitive Renderers                                          */
/* -------------------------------------------------------------------------- */

function splitSvgLabelLines(text: string, maxCharsPerLine: number): string[] {
  const clean = text.trim();
  if (clean.length <= maxCharsPerLine) return [clean];

  const mid = Math.floor(clean.length / 2);
  let splitAt = -1;
  let bestDist = Infinity;
  for (let i = 2; i < clean.length - 2; i++) {
    const ch = clean[i];
    if (ch === " " || ch === ":" || ch === "," || ch === "|") {
      const dist = Math.abs(i - mid);
      if (dist < bestDist) {
        bestDist = dist;
        splitAt = ch === " " ? i : i + 1;
      }
    }
  }
  if (splitAt > 1 && splitAt < clean.length - 1) {
    const first = clean.slice(0, splitAt).trim();
    const second = clean.slice(splitAt).trim();
    if (first && second && first.length <= maxCharsPerLine + 4 && second.length <= maxCharsPerLine + 4) {
      return [first, second];
    }
  }
  return [clean.slice(0, maxCharsPerLine).trim(), clean.slice(maxCharsPerLine).trim()];
}

interface ChainLayoutItem {
  node: AlgoChainNode;
  globalIdx: number;
  w: number;
  h: number;
  lines: string[];
}

function computeChainNodeRows(nodes: AlgoChainNode[]): ChainLayoutItem[][] {
  const items: ChainLayoutItem[] = nodes.map((node, globalIdx) => {
    const lines = splitSvgLabelLines(node.label, 15);
    const maxLineLen = Math.max(...lines.map((l) => l.length));
    const badgeNeed = node.badge ? Math.min(150, node.badge.length * 6.8 + 14) : 0;
    const w = Math.max(94, Math.min(186, Math.max(maxLineLen * 7.8 + 24, badgeNeed)));
    const h = lines.length > 1 ? 52 : 44;
    return { node, globalIdx, w, h, lines };
  });

  const gap = 34;
  const maxRowW = 568;
  const rows: ChainLayoutItem[][] = [];
  let curRow: ChainLayoutItem[] = [];
  let curW = 0;

  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    const nextExtra = i === items.length - 1 && item.node.next ? 56 : 0;
    const needed = curRow.length === 0 ? item.w + nextExtra : curW + gap + item.w + nextExtra;
    if (curRow.length > 0 && needed > maxRowW) {
      rows.push(curRow);
      curRow = [item];
      curW = item.w + nextExtra;
    } else {
      curRow.push(item);
      curW = curRow.length === 1 ? item.w : curW + gap + item.w;
    }
  }
  if (curRow.length > 0) rows.push(curRow);
  return rows;
}

function renderBars(
  bars: AlgoBar[],
  startY: number,
  height: number,
  hatchId: string,
  dotsId: string,
  shadowId: string,
  selectedId: string | null,
  onSelect: (id: string) => void
) {
  const maxVal = Math.max(1, ...bars.map((b) => b.value));
  const areaW = 540;
  const n = bars.length;
  const slotW = areaW / Math.max(1, n);
  const barW = Math.min(72, Math.max(32, slotW * 0.58));
  const dx = 12;
  const dy = 8;
  const baseY = startY + height - 38;
  const maxBarH = height - 86;

  return (
    <g key="bars-group">
      {bars.map((bar, idx) => {
        const cx = 50 + idx * slotW + slotW / 2;
        const bx = cx - barW / 2;
        const bh = Math.max(18, Math.round((bar.value / maxVal) * maxBarH));
        const by = baseY - bh;
        const style = BAR_COLORS[bar.accent ?? "acid"];
        const itemId = `bar-${idx}`;
        const isSel = selectedId === itemId;
        const maxAxisChars = Math.max(9, Math.floor((slotW - 10) / 6.5));
        const axisLines = splitSvgLabelLines(bar.label, maxAxisChars);
        const unitFontSize = bar.unitLabel.length * 6.6 > slotW - 4 ? "9.5" : "11";

        return (
          <g
            key={`${bar.label}-${idx}`}
            onClick={() => onSelect(itemId)}
            role="button"
            tabIndex={0}
            aria-label={`Inspect ${bar.label}`}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                onSelect(itemId);
              }
            }}
            style={{ cursor: "pointer" }}
          >
            <g filter={`url(#${shadowId})`} className="learn-smooth">
              {/* Front face */}
              <rect
                x={bx}
                y={by}
                width={barW}
                height={bh}
                fill={style.front}
                stroke={isSel ? "#2645e8" : "var(--ink)"}
                strokeWidth={isSel ? "3.5" : "2"}
                className="learn-smooth"
              />
              {style.texture && (
                <rect
                  x={bx}
                  y={by}
                  width={barW}
                  height={bh}
                  fill={`url(#${style.texture === "dots" ? dotsId : hatchId})`}
                  className="learn-smooth"
                />
              )}
              {/* Top isometric face */}
              <polygon
                points={`${bx},${by} ${bx + dx},${by - dy} ${bx + barW + dx},${by - dy} ${bx + barW},${by}`}
                fill={style.top}
                stroke="var(--ink)"
                strokeWidth="2"
                strokeLinejoin="round"
                className="learn-smooth"
              />
              {/* Right isometric side face */}
              <polygon
                points={`${bx + barW},${by} ${bx + barW + dx},${by - dy} ${bx + barW + dx},${baseY - dy} ${bx + barW},${baseY}`}
                fill={style.side}
                stroke="var(--ink)"
                strokeWidth="2"
                strokeLinejoin="round"
                className="learn-smooth"
              />
            </g>
            {/* Unit label pill (outside shadow filter so glyphs stay razor-sharp) */}
            <text
              x={cx + dx * 0.4}
              y={by - dy - 10}
              textAnchor="middle"
              fill="var(--ink)"
              fontSize={unitFontSize}
              fontWeight="900"
              fontFamily="ui-monospace, monospace"
            >
              {bar.unitLabel}
            </text>
            {/* Axis label with clean 2-line wrap when narrow */}
            <text
              x={cx}
              y={baseY + (axisLines.length > 1 ? 16 : 20)}
              textAnchor="middle"
              fill="var(--ink)"
              fontSize={axisLines.length > 1 ? "10" : "11"}
              fontWeight="800"
              fontFamily="ui-monospace, monospace"
            >
              {axisLines.map((ln, lIdx) => (
                <tspan key={lIdx} x={cx} dy={lIdx === 0 ? 0 : 12}>
                  {ln}
                </tspan>
              ))}
            </text>
          </g>
        );
      })}
    </g>
  );
}

function renderCells(
  cells: AlgoArrayCell[],
  windowBadge: string | undefined,
  startY: number,
  hatchId: string,
  dotsId: string,
  shadowId: string,
  selectedId: string | null,
  onSelect: (id: string) => void
) {
  const maxValLen = Math.max(1, ...cells.map((c) => String(c.val).length));
  const perRow =
    maxValLen > 12
      ? Math.min(3, cells.length)
      : maxValLen > 7
        ? Math.min(5, cells.length)
        : cells.length > 10
          ? 8
          : cells.length;
  const rows = Math.ceil(cells.length / Math.max(1, perRow));
  const hasDoublePointer = cells.some(
    (c, i) => i > 0 && Boolean(c.pointer) && Boolean(cells[i - 1]?.pointer)
  );
  const badgeOffset = (windowBadge ? 36 : 8) + (hasDoublePointer ? 18 : 0);
  const dx = 8;
  const dy = 6;
  const winW = windowBadge ? Math.max(260, Math.min(580, windowBadge.length * 7.6 + 28)) : 290;
  const rowStride = maxValLen > 9 ? 116 : 104;

  return (
    <g key="cells-group">
      {windowBadge && (
        <g transform={`translate(320, ${startY + 4})`}>
          <rect
            x={-winW / 2}
            y="0"
            width={winW}
            height="24"
            rx="5"
            fill="#7cdbe4"
            stroke="var(--ink)"
            strokeWidth="2"
            filter={`url(#${shadowId})`}
          />
          <text
            x="0"
            y="16"
            textAnchor="middle"
            fill="#111111"
            fontSize="11"
            fontWeight="900"
            fontFamily="ui-monospace, monospace"
          >
            {windowBadge}
          </text>
        </g>
      )}

      {Array.from({ length: rows }, (_, rIdx) => {
        const slice = cells.slice(rIdx * perRow, (rIdx + 1) * perRow);
        const gap = 14;
        const maxDesiredW = maxValLen > 12 ? 174 : maxValLen > 7 ? 112 : 64;
        const cellW = Math.min(
          maxDesiredW,
          Math.max(44, Math.floor((560 - (slice.length - 1) * gap) / slice.length))
        );
        const maxCharsInCell = Math.max(4, Math.floor((cellW - 12) / 7.4));
        const hasAnyWrappedVal = slice.some((c) => String(c.val).length > maxCharsInCell);
        const cellH = hasAnyWrappedVal ? 56 : 48;
        const totalRowW = slice.length * cellW + (slice.length - 1) * gap;
        const startX = (640 - totalRowW) / 2;
        const cellY = startY + badgeOffset + rIdx * rowStride + 28;

        return slice.map((cell, cIdx) => {
          const globalIdx = rIdx * perRow + cIdx;
          const itemId = `cell-${globalIdx}`;
          const isSel = selectedId === itemId;
          const x = startX + cIdx * (cellW + gap);
          const st = getCellStyle(cell.state);
          const prevPtr = cIdx > 0 ? slice[cIdx - 1]?.pointer : undefined;
          const ptrYOffset = prevPtr ? (cIdx % 2 === 1 ? -22 : -40) : 0;
          const ptrW = cell.pointer ? Math.min(cellW + 46, Math.max(46, cell.pointer.length * 6.8 + 16)) : 46;
          const valStr = String(cell.val);
          const valLines = splitSvgLabelLines(valStr, maxCharsInCell);

          return (
            <g
              key={`${cell.idx}-${cIdx}`}
              onClick={() => onSelect(itemId)}
              role="button"
              tabIndex={0}
              aria-label={`Inspect index ${cell.idx}`}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  onSelect(itemId);
                }
              }}
              style={{ cursor: "pointer" }}
            >
              {cell.pointer && (
                <g transform={`translate(${x + cellW / 2}, ${cellY - 26 + ptrYOffset})`}>
                  <g className="learn-pop-in">
                    <rect
                      x={-ptrW / 2}
                      y="-2"
                      width={ptrW}
                      height="18"
                      rx="4"
                      fill="#fa9387"
                      stroke="var(--ink)"
                      strokeWidth="1.5"
                    />
                    <text
                      x="0"
                      y="10"
                      textAnchor="middle"
                      fill="#111111"
                      fontSize="9.5"
                      fontWeight="900"
                      fontFamily="ui-monospace, monospace"
                    >
                      {cell.pointer}
                    </text>
                    <line
                      x1="0"
                      y1="16"
                      x2="0"
                      y2={24 - ptrYOffset}
                      stroke="var(--ink)"
                      strokeWidth="2"
                    />
                  </g>
                </g>
              )}

              <g filter={`url(#${shadowId})`}>
                <polygon
                  points={`${x},${cellY} ${x + dx},${cellY - dy} ${x + cellW + dx},${cellY - dy} ${x + cellW},${cellY}`}
                  fill={st.top}
                  stroke="var(--ink)"
                  strokeWidth="2"
                  strokeLinejoin="round"
                />
                <polygon
                  points={`${x + cellW},${cellY} ${x + cellW + dx},${cellY - dy} ${x + cellW + dx},${cellY + cellH - dy} ${x + cellW},${cellY + cellH}`}
                  fill={st.side}
                  stroke="var(--ink)"
                  strokeWidth="2"
                  strokeLinejoin="round"
                />
                <rect
                  x={x}
                  y={cellY}
                  width={cellW}
                  height={cellH}
                  fill={st.front}
                  stroke={isSel ? "#2645e8" : "var(--ink)"}
                  strokeWidth={isSel ? "3.5" : "2"}
                />
                {st.texture && (
                  <rect
                    x={x}
                    y={cellY}
                    width={cellW}
                    height={cellH}
                    fill={`url(#${st.texture === "dots" ? dotsId : hatchId})`}
                  />
                )}
              </g>

              <text
                x={x + cellW / 2}
                y={valLines.length > 1 ? cellY + cellH / 2 - 4 : cellY + cellH / 2 + 5}
                textAnchor="middle"
                fill={st.text}
                fontSize={valStr.length > 10 ? "11" : valStr.length > 6 ? "12" : "14"}
                fontWeight="900"
                fontFamily="ui-monospace, monospace"
              >
                {valLines.map((ln, lIdx) => (
                  <tspan key={lIdx} x={x + cellW / 2} dy={lIdx === 0 ? 0 : 14}>
                    {ln}
                  </tspan>
                ))}
              </text>

              <text
                x={x + cellW / 2}
                y={cellY + cellH + 16}
                textAnchor="middle"
                fill="var(--ink-3)"
                fontSize="10"
                fontWeight="700"
                fontFamily="ui-monospace, monospace"
              >
                [{cell.idx}]
              </text>
            </g>
          );
        });
      })}
    </g>
  );
}

function renderChainNodes(
  nodes: AlgoChainNode[],
  isStackQueueHeap: boolean,
  startY: number,
  hatchId: string,
  dotsId: string,
  shadowId: string,
  arrowId: string,
  selectedId: string | null,
  onSelect: (id: string) => void
) {
  const layoutRows = computeChainNodeRows(nodes);
  const gap = 34;
  const dx = 7;
  const dy = 5;

  return (
    <g key="nodes-group">
      {isStackQueueHeap && (
        <text
          x="24"
          y={startY + 12}
          fill="var(--ink-3)"
          fontSize="10"
          fontWeight="900"
          fontFamily="ui-monospace, monospace"
        >
          LINEAR STRUCTURE VIEW
        </text>
      )}
      {layoutRows.map((rowItems, rIdx) => {
        const lastInRow = rowItems[rowItems.length - 1];
        const hasTailNext =
          rIdx === layoutRows.length - 1 && Boolean(lastInRow?.node.next);
        const tailExtraW = hasTailNext
          ? Math.max(46, String(lastInRow.node.next).length * 7 + 22)
          : 0;
        const rowNodesW =
          rowItems.reduce((s, it) => s + it.w, 0) +
          Math.max(0, rowItems.length - 1) * gap;
        let cursorX = Math.max(22, (640 - (rowNodesW + tailExtraW)) / 2);
        const y = startY + 28 + rIdx * 106;

        return rowItems.map((item, idx) => {
          const { node, globalIdx, w: nodeW, h: nodeH, lines } = item;
          const x = cursorX;
          cursorX += nodeW + gap;
          const st = getNodeStateColor(node.state);
          const hasNextInRow = idx < rowItems.length - 1;
          const isLastOverall = globalIdx === nodes.length - 1;
          const itemId = `node-${globalIdx}`;
          const isSel = selectedId === itemId;
          const badgeW = node.badge
            ? Math.max(50, Math.min(nodeW + 20, node.badge.length * 6.8 + 16))
            : 50;
          const badgeFontSize = node.badge && node.badge.length * 6.8 > badgeW ? "8.5" : "9.5";
          const nextBoxW = node.next
            ? Math.max(42, node.next.length * 7 + 16)
            : 42;

          return (
            <g
              key={node.id}
              onClick={() => onSelect(itemId)}
              role="button"
              tabIndex={0}
              aria-label={`Inspect node ${node.label}`}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  onSelect(itemId);
                }
              }}
              style={{ cursor: "pointer" }}
            >
              {node.badge && (
                <g transform={`translate(${x + nodeW / 2}, ${y - 24})`}>
                  <rect
                    x={-badgeW / 2}
                    y="0"
                    width={badgeW}
                    height="17"
                    rx="4"
                    fill="#7cdbe4"
                    stroke="var(--ink)"
                    strokeWidth="1.5"
                  />
                  <text
                    x="0"
                    y="11.5"
                    textAnchor="middle"
                    fill="#111111"
                    fontSize={badgeFontSize}
                    fontWeight="900"
                    fontFamily="ui-monospace, monospace"
                  >
                    {node.badge}
                  </text>
                </g>
              )}

              <g filter={`url(#${shadowId})`}>
                <polygon
                  points={`${x},${y} ${x + dx},${y - dy} ${x + nodeW + dx},${y - dy} ${x + nodeW},${y}`}
                  fill={st.top}
                  stroke="var(--ink)"
                  strokeWidth="2"
                  strokeLinejoin="round"
                />
                <rect
                  x={x}
                  y={y}
                  width={nodeW}
                  height={nodeH}
                  rx="4"
                  fill={st.fill}
                  stroke={isSel ? "#2645e8" : "var(--ink)"}
                  strokeWidth={isSel ? "3.5" : "2"}
                />
                {st.texture && (
                  <rect
                    x={x}
                    y={y}
                    width={nodeW}
                    height={nodeH}
                    rx="4"
                    fill={`url(#${st.texture === "dots" ? dotsId : hatchId})`}
                  />
                )}
              </g>

              <text
                x={x + nodeW / 2}
                y={lines.length > 1 ? y + 21 : y + 26}
                textAnchor="middle"
                fill={st.text}
                fontSize={lines.length > 1 ? "11" : "12"}
                fontWeight="900"
                fontFamily="ui-monospace, monospace"
              >
                {lines.map((ln, lIdx) => (
                  <tspan key={lIdx} x={x + nodeW / 2} dy={lIdx === 0 ? 0 : 14}>
                    {ln}
                  </tspan>
                ))}
              </text>

              {hasNextInRow && (
                <line
                  x1={x + nodeW + 4}
                  y1={y + nodeH / 2}
                  x2={x + nodeW + gap - 4}
                  y2={y + nodeH / 2}
                  stroke="var(--ink)"
                  strokeWidth="2.5"
                  markerEnd={`url(#${arrowId})`}
                />
              )}

              {isLastOverall && node.next && (
                <g transform={`translate(${x + nodeW + 10}, ${y + (nodeH - 22) / 2})`}>
                  <rect
                    width={nextBoxW}
                    height="22"
                    rx="4"
                    fill="var(--paper)"
                    stroke="var(--ink)"
                    strokeWidth="1.5"
                    strokeDasharray="3 2"
                  />
                  <text
                    x={nextBoxW / 2}
                    y="15"
                    textAnchor="middle"
                    fill="var(--ink-2)"
                    fontSize="9.5"
                    fontWeight="800"
                    fontFamily="ui-monospace, monospace"
                  >
                    {node.next}
                  </text>
                </g>
              )}
            </g>
          );
        });
      })}
    </g>
  );
}

function renderBuckets(
  buckets: AlgoBucketItem[],
  startY: number,
  dotsId: string,
  shadowId: string,
  selectedId: string | null,
  onSelect: (id: string) => void
) {
  const forceSingleCol =
    buckets.length <= 4 ||
    buckets.some((b) => b.key.length + String(b.val).length > 26);
  const twoCols = !forceSingleCol;
  const colW = twoCols ? 278 : 580;
  const rowH = forceSingleCol ? 42 : 36;
  const rowStride = forceSingleCol ? 50 : 44;

  return (
    <g key="buckets-group">
      {buckets.map((bucket, idx) => {
        const col = twoCols ? idx % 2 : 0;
        const row = twoCols ? Math.floor(idx / 2) : idx;
        const x = twoCols ? 32 + col * 298 : 30;
        const y = startY + 12 + row * rowStride;
        const bg = bucket.highlight ? "#c9f07a" : "var(--surface)";
        const textFill = bucket.highlight ? "#111111" : "var(--ink)";
        const itemId = `bucket-${idx}`;
        const isSel = selectedId === itemId;
        const keyStr = bucket.key;
        const valStr = String(bucket.val);
        const stackedInside =
          forceSingleCol && keyStr.length + valStr.length > 52;

        return (
          <g
            key={`${bucket.key}-${idx}`}
            onClick={() => onSelect(itemId)}
            role="button"
            tabIndex={0}
            aria-label={`Inspect ${bucket.key}`}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                onSelect(itemId);
              }
            }}
            style={{ cursor: "pointer" }}
          >
            {isSel && (
              <rect
                x={x - 4}
                y={y - 4}
                width={colW + 8}
                height={rowH + 8}
                rx="7"
                fill="none"
                stroke="#2645e8"
                strokeWidth="3"
              />
            )}
            <rect
              x={x}
              y={y}
              width={colW}
              height={rowH}
              rx="5"
              fill={bg}
              stroke={isSel ? "#2645e8" : "var(--ink)"}
              strokeWidth={isSel ? "2.5" : "2"}
              filter={`url(#${shadowId})`}
              className="learn-smooth"
            />
            {bucket.highlight && (
              <rect
                x={x}
                y={y}
                width={colW}
                height={rowH}
                rx="5"
                fill={`url(#${dotsId})`}
              />
            )}
            <rect
              x={x + 6}
              y={y + (rowH - 24) / 2}
              width="30"
              height="24"
              rx="3"
              fill="var(--paper-2)"
              stroke="var(--ink)"
              strokeWidth="1.5"
            />
            <text
              x={x + 21}
              y={y + rowH / 2 + 4}
              textAnchor="middle"
              fill="var(--ink)"
              fontSize="10"
              fontWeight="900"
              fontFamily="ui-monospace, monospace"
            >
              #{idx}
            </text>
            {stackedInside ? (
              <>
                <text
                  x={x + 44}
                  y={y + 16}
                  fill={textFill}
                  fontSize="10.5"
                  fontWeight="900"
                  fontFamily="ui-monospace, monospace"
                >
                  {keyStr}
                </text>
                <text
                  x={x + 44}
                  y={y + 32}
                  fill={textFill}
                  fontSize="10"
                  fontWeight="800"
                  fontFamily="ui-monospace, monospace"
                >
                  &rarr; {valStr}
                </text>
              </>
            ) : (
              <>
                <text
                  x={x + 46}
                  y={y + rowH / 2 + 4}
                  fill={textFill}
                  fontSize={twoCols ? "11" : "11.5"}
                  fontWeight="900"
                  fontFamily="ui-monospace, monospace"
                >
                  {keyStr}
                </text>
                <text
                  x={x + colW - 12}
                  y={y + rowH / 2 + 4}
                  textAnchor="end"
                  fill={textFill}
                  fontSize={twoCols ? "11" : "11.5"}
                  fontWeight="800"
                  fontFamily="ui-monospace, monospace"
                >
                  &rarr; {valStr}
                </text>
              </>
            )}
          </g>
        );
      })}
    </g>
  );
}

function renderGraph(
  nodes: AlgoGraphNode[],
  edges: AlgoGraphEdge[],
  startY: number,
  height: number,
  hatchId: string,
  dotsId: string,
  shadowId: string,
  arrowId: string,
  activeArrowId: string,
  selectedId: string | null,
  onSelect: (id: string) => void
) {
  const maxX = Math.max(100, ...nodes.map((n) => n.x));
  const maxY = Math.max(100, ...nodes.map((n) => n.y));
  const minX = Math.min(0, ...nodes.map((n) => n.x));
  const minY = Math.min(0, ...nodes.map((n) => n.y));

  const posMap = new Map<string, { cx: number; cy: number }>();
  for (const n of nodes) {
    const nx = maxX <= 100 && minX >= 0 ? n.x / 100 : (n.x - minX) / Math.max(1, maxX - minX);
    const ny = maxY <= 100 && minY >= 0 ? n.y / 100 : (n.y - minY) / Math.max(1, maxY - minY);
    posMap.set(n.id, {
      cx: 75 + nx * 490,
      cy: startY + 38 + ny * (height - 76),
    });
  }

  return (
    <g key="graph-group">
      {/* Edges */}
      {edges.map((edge, idx) => {
        const a = posMap.get(edge.from);
        const b = posMap.get(edge.to);
        if (!a || !b) return null;
        const dx = b.cx - a.cx;
        const dy = b.cy - a.cy;
        const dist = Math.hypot(dx, dy) || 1;
        const padFrom = edge.from.length > 3 ? 26 : 24;
        const padTo = edge.to.length > 3 ? 26 : 24;
        const x1 = a.cx + (dx / dist) * padFrom;
        const y1 = a.cy + (dy / dist) * padFrom;
        const x2 = b.cx - (dx / dist) * padTo;
        const y2 = b.cy - (dy / dist) * padTo;
        const mx = (x1 + x2) / 2;
        const my = (y1 + y2) / 2;
        const weightStr = edge.weight !== undefined ? String(edge.weight) : "";
        const pillW = Math.max(26, weightStr.length * 6.8 + 12);

        return (
          <g key={`${edge.from}-${edge.to}-${idx}`}>
            <line
              x1={x1}
              y1={y1}
              x2={x2}
              y2={y2}
              stroke={edge.active ? "#d4291b" : "var(--ink-3)"}
              strokeWidth={edge.active ? 3.5 : 2}
              markerEnd={`url(#${edge.active ? activeArrowId : arrowId})`}
            />
            {edge.weight !== undefined && (
              <g transform={`translate(${mx}, ${my})`}>
                <rect
                  x={-pillW / 2}
                  y="-10"
                  width={pillW}
                  height="18"
                  rx="4"
                  fill={edge.active ? "#fadd7c" : "var(--surface)"}
                  stroke="var(--ink)"
                  strokeWidth="1.5"
                />
                <text
                  x="0"
                  y="3"
                  textAnchor="middle"
                  fill={edge.active ? "#111111" : "var(--ink)"}
                  fontSize="9.5"
                  fontWeight="900"
                  fontFamily="ui-monospace, monospace"
                >
                  {weightStr}
                </text>
              </g>
            )}
          </g>
        );
      })}

      {/* Nodes */}
      {nodes.map((node) => {
        const pt = posMap.get(node.id);
        if (!pt) return null;
        const fill =
          node.state === "visited"
            ? "#c9f07a"
            : node.state === "active"
              ? "#fadd7c"
              : node.state === "queued"
                ? "#7cdbe4"
                : "var(--surface)";
        const textFill = node.state === "waiting" ? "var(--ink)" : "#111111";
        const isWide = node.id.length > 3;
        const boxW = Math.max(48, Math.min(138, node.id.length * 7.8 + 20));
        const boxH = 38;
        const distLabel = node.dist !== undefined ? String(node.dist) : "";
        const distW = Math.max(32, distLabel.length * 6.4 + 14);
        const rawDistX = pt.cx + (isWide ? boxW / 2 - 4 : 18);
        const safeDistX = Math.max(distW / 2 + 8, Math.min(632 - distW / 2, rawDistX));
        const safeDistY = Math.max(startY + 4, pt.cy - (isWide ? boxH / 2 + 6 : 24));

        const itemId = `graph-${node.id}`;
        const isSel = selectedId === itemId;

        return (
          <g
            key={node.id}
            onClick={() => onSelect(itemId)}
            role="button"
            tabIndex={0}
            aria-label={`Inspect node ${node.id}`}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                onSelect(itemId);
              }
            }}
            style={{ cursor: "pointer" }}
          >
            {isWide ? (
              <>
                <rect
                  x={pt.cx - boxW / 2 + 2}
                  y={pt.cy - boxH / 2 + 4}
                  width={boxW}
                  height={boxH}
                  rx="14"
                  fill="var(--ink)"
                />
                <rect
                  x={pt.cx - boxW / 2}
                  y={pt.cy - boxH / 2}
                  width={boxW}
                  height={boxH}
                  rx="14"
                  fill={fill}
                  stroke={isSel ? "#2645e8" : "var(--ink)"}
                  strokeWidth={isSel ? "3.5" : "2.5"}
                  filter={`url(#${shadowId})`}
                />
                {(node.state === "active" || node.state === "visited" || node.state === "queued") && (
                  <rect
                    x={pt.cx - boxW / 2}
                    y={pt.cy - boxH / 2}
                    width={boxW}
                    height={boxH}
                    rx="14"
                    fill={`url(#${node.state === "active" ? hatchId : dotsId})`}
                  />
                )}
              </>
            ) : (
              <>
                <circle cx={pt.cx + 2} cy={pt.cy + 4} r="22" fill="var(--ink)" />
                <circle
                  cx={pt.cx}
                  cy={pt.cy}
                  r="22"
                  fill={fill}
                  stroke={isSel ? "#2645e8" : "var(--ink)"}
                  strokeWidth={isSel ? "3.5" : "2.5"}
                  filter={`url(#${shadowId})`}
                />
                {(node.state === "active" || node.state === "visited" || node.state === "queued") && (
                  <circle
                    cx={pt.cx}
                    cy={pt.cy}
                    r="22"
                    fill={`url(#${node.state === "active" ? hatchId : dotsId})`}
                  />
                )}
              </>
            )}
            <text
              x={pt.cx}
              y={pt.cy + 4.5}
              textAnchor="middle"
              fill={textFill}
              fontSize={isWide ? "11" : "13"}
              fontWeight="900"
              fontFamily="ui-monospace, monospace"
            >
              {node.id.length > 13 ? `${node.id.slice(0, 12)}…` : node.id}
            </text>
            {node.dist !== undefined && (
              <g transform={`translate(${safeDistX}, ${safeDistY})`}>
                <rect
                  x={-distW / 2}
                  y="0"
                  width={distW}
                  height="16"
                  rx="4"
                  fill="#fa9387"
                  stroke="var(--ink)"
                  strokeWidth="1.5"
                />
                <text
                  x="0"
                  y="11"
                  textAnchor="middle"
                  fill="#111111"
                  fontSize="9"
                  fontWeight="900"
                  fontFamily="ui-monospace, monospace"
                >
                  {distLabel}
                </text>
              </g>
            )}
          </g>
        );
      })}
    </g>
  );
}

function renderMatrix(
  matrix: AlgoMatrixView,
  startY: number,
  hatchId: string,
  shadowId: string,
  selectedId: string | null,
  onSelect: (id: string) => void
) {
  const cols = Math.max(1, matrix.colLabels.length);
  const maxRowLabelLen = Math.max(4, ...matrix.rowLabels.map((r) => String(r).length));
  const labelW = Math.max(76, Math.min(126, maxRowLabelLen * 7.2 + 16));
  const cellW = Math.min(58, Math.max(34, Math.floor((580 - labelW) / cols)));
  const cellH = 34;
  const gridW = cols * cellW;
  const startX = Math.max(18, (640 - (labelW + gridW)) / 2);
  const gridX = startX + labelW;
  const gridY = startY + 26;

  return (
    <g key="matrix-group">
      {matrix.colLabels.map((cl, cIdx) => (
        <text
          key={`col-${cIdx}`}
          x={gridX + cIdx * cellW + cellW / 2}
          y={gridY - 8}
          textAnchor="middle"
          fill="var(--ink-2)"
          fontSize="10.5"
          fontWeight="900"
          fontFamily="ui-monospace, monospace"
        >
          {cl}
        </text>
      ))}

      {matrix.rows.map((row, rIdx) => {
        const y = gridY + rIdx * cellH;
        return (
          <g key={`row-${rIdx}`}>
            <text
              x={gridX - 10}
              y={y + 22}
              textAnchor="end"
              fill="var(--ink-2)"
              fontSize="10.5"
              fontWeight="900"
              fontFamily="ui-monospace, monospace"
            >
              {matrix.rowLabels[rIdx] ?? rIdx}
            </text>
            {row.map((cell, cIdx) => {
              const x = gridX + cIdx * cellW;
              const fill =
                cell.state === "best"
                  ? "#c9f07a"
                  : cell.state === "active"
                    ? "#fadd7c"
                    : cell.state === "filled"
                      ? "var(--surface)"
                      : "var(--paper)";
              const txtColor =
                cell.state === "best" || cell.state === "active"
                  ? "#111111"
                  : cell.state === "empty"
                    ? "var(--ink-3)"
                    : "var(--ink)";

              const cellId = `mat-${rIdx}-${cIdx}`;
              const isSel = selectedId === cellId;

              return (
                <g
                  key={`cell-${rIdx}-${cIdx}`}
                  onClick={() => onSelect(cellId)}
                  style={{ cursor: "pointer" }}
                >
                  <rect
                    x={x + 1}
                    y={y + 1}
                    width={cellW - 2}
                    height={cellH - 2}
                    rx="4"
                    fill={fill}
                    stroke={isSel ? "#2645e8" : "var(--ink)"}
                    strokeWidth={isSel ? 3.2 : cell.state === "active" || cell.state === "best" ? 2.2 : 1.5}
                    strokeDasharray={cell.state === "empty" ? "3 2" : undefined}
                    filter={`url(#${shadowId})`}
                    className="learn-smooth"
                  />
                  {cell.state === "active" && (
                    <rect
                      x={x + 1}
                      y={y + 1}
                      width={cellW - 2}
                      height={cellH - 2}
                      rx="4"
                      fill={`url(#${hatchId})`}
                    />
                  )}
                  <text
                    x={x + cellW / 2}
                    y={y + 22}
                    textAnchor="middle"
                    fill={txtColor}
                    fontSize="12"
                    fontWeight="900"
                    fontFamily="ui-monospace, monospace"
                  >
                    {String(cell.val)}
                  </text>
                </g>
              );
            })}
          </g>
        );
      })}
    </g>
  );
}

function renderBits(bits: AlgoBitView, startY: number, shadowId: string) {
  function drawBitRow(raw: string, y: number, rowColor: string, tag: string) {
    const clean = raw.replace(/\s+/g, "");
    const chars = clean.split("");
    const tileW = Math.min(34, Math.max(22, Math.floor(420 / Math.max(1, chars.length))));
    const gap = 5;
    const totalW = chars.length * tileW + (chars.length - 1) * gap;
    const x0 = Math.max(96, (640 - totalW) / 2 + 24);

    return (
      <g>
        <text
          x={x0 - 14}
          y={y + 20}
          textAnchor="end"
          fill="var(--ink-2)"
          fontSize="11"
          fontWeight="900"
          fontFamily="ui-monospace, monospace"
        >
          {tag}
        </text>
        {chars.map((bit, idx) => {
          const isOne = bit === "1";
          const x = x0 + idx * (tileW + gap);
          return (
            <g key={idx}>
              <rect
                x={x}
                y={y}
                width={tileW}
                height="30"
                rx="4"
                fill={isOne ? rowColor : "var(--surface-2)"}
                stroke="var(--ink)"
                strokeWidth={isOne ? 2 : 1.5}
                filter={isOne ? `url(#${shadowId})` : undefined}
                className="learn-smooth"
              />
              <text
                x={x + tileW / 2}
                y={y + 20}
                textAnchor="middle"
                fill={isOne ? "#111111" : "var(--ink-3)"}
                fontSize="13"
                fontWeight="900"
                fontFamily="ui-monospace, monospace"
              >
                {bit}
              </text>
            </g>
          );
        })}
      </g>
    );
  }

  const rowBY = startY + 70;
  const lineY = bits.bitRowB ? startY + 112 : startY + 72;
  const resY = lineY + 14;

  const bitsHeaderW = Math.max(220, Math.min(540, bits.label.length * 7.6 + 30));

  return (
    <g key="bits-group">
      <rect
        x={320 - bitsHeaderW / 2}
        y={startY}
        width={bitsHeaderW}
        height="22"
        rx="4"
        fill="#7cdbe4"
        stroke="var(--ink)"
        strokeWidth="1.5"
      />
      <text
        x="320"
        y={startY + 15}
        textAnchor="middle"
        fill="#111111"
        fontSize="10.5"
        fontWeight="900"
        fontFamily="ui-monospace, monospace"
      >
        {bits.label}
      </text>

      {drawBitRow(bits.bitRowA, startY + 32, "#fadd7c", "A")}
      {bits.bitRowB && (
        <>
          <rect
            x="40"
            y={rowBY + 4}
            width="38"
            height="22"
            rx="4"
            fill="#fa9387"
            stroke="var(--ink)"
            strokeWidth="1.5"
          />
          <text
            x="59"
            y={rowBY + 19}
            textAnchor="middle"
            fill="#111111"
            fontSize="11"
            fontWeight="900"
            fontFamily="ui-monospace, monospace"
          >
            {bits.opLabel}
          </text>
          {drawBitRow(bits.bitRowB, rowBY, "#7cdbe4", "B")}
        </>
      )}

      <line
        x1="96"
        y1={lineY}
        x2="560"
        y2={lineY}
        stroke="var(--ink)"
        strokeWidth="2.5"
      />

      {drawBitRow(bits.resultRow, resY, "#c9f07a", bits.bitRowB ? "OUT" : bits.opLabel)}
    </g>
  );
}
