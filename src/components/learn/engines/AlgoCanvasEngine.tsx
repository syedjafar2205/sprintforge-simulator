"use client";

import { BeginnerExplainCard } from "./BeginnerExplainCard";

import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import {
  Check,
  Copy,
  Maximize,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
  Terminal,
  X,
  ZoomIn,
  ZoomOut,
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
 * Connected horizontal step stepper rail matching Algo Lab:
 * circular numbered nodes joined by a progressive connector track + concise titles.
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
        <span className="font-mono text-[10.5px] font-black uppercase tracking-wider text-[var(--ink-2)]">
          In this lesson · Step {clamped + 1} of {total}
        </span>
        <span className="hidden sm:inline font-mono text-[10px] font-bold text-[var(--ink-3)]">
          &larr; &rarr; to step · R to replay
        </span>
      </div>

      <div className="grid grid-cols-2 sm:flex sm:flex-wrap sm:items-start gap-1.5 pb-1">
        {steps.map((s, idx) => {
          const active = idx === clamped;
          const done = idx < clamped;
          const shortTitle =
            s.title.length > 26 ? `${s.title.slice(0, 24).trimEnd()}…` : s.title;
          return (
            <div key={`${idx}-${s.tag}-${s.title}`} className="flex items-start min-w-0 sm:shrink-0">
              <button
                type="button"
                onClick={() => onStepChange(idx)}
                className={`group flex flex-col items-center gap-1 rounded-[var(--r-sm)] px-2 py-1 text-center transition-all w-full sm:w-auto sm:min-w-[96px] sm:max-w-[138px] ${
                  active
                    ? "bg-[var(--yellow)]/35 ring-2 ring-[var(--ink)]"
                    : "hover:bg-[var(--paper-2)]"
                }`}
                title={`${idx + 1}. ${s.title}`}
              >
                <span
                  className={`inline-flex h-6 w-6 items-center justify-center rounded-full border-2 border-[var(--ink)] font-mono text-[10.5px] font-black tabular-nums transition-all ${
                    active
                      ? "bg-[#e2705a] text-white shadow-[0_0_0_3px_rgba(226,112,90,0.28)]"
                      : done
                        ? "bg-[var(--acid)] text-[#111]"
                        : "bg-[var(--paper)] text-[var(--ink-2)] group-hover:bg-[var(--yellow)] group-hover:text-[#111]"
                  }`}
                >
                  {idx + 1}
                </span>
                <span
                  className={`font-mono text-[9.5px] font-extrabold leading-tight line-clamp-2 ${
                    active ? "text-[var(--ink)]" : "text-[var(--ink-3)]"
                  }`}
                >
                  {shortTitle}
                </span>
              </button>
              {idx < total - 1 && (
                <div
                  aria-hidden="true"
                  className={`mt-4 h-[2.5px] w-4 sm:w-6 shrink-0 rounded-full transition-colors ${
                    done ? "bg-[#e2705a]" : "bg-[var(--line-mid)]"
                  }`}
                />
              )}
            </div>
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
      <div className="flex flex-wrap items-center justify-between gap-2 min-h-[26px]">
        <div className="flex flex-wrap items-center gap-1 min-w-0">
          {items.map((item, idx) => {
            const isSel = item.id === selectedId;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectId(isSel ? null : item.id)}
                className={`rounded-[var(--r-sm)] border px-2 py-0.5 font-mono text-[10px] font-black transition-colors ${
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

        <Button
          type="button"
          size="sm"
          onClick={() => onSelectId(null)}
          aria-label="Clear selected item"
          className={`!h-6 !px-1.5 shrink-0 ${current ? "opacity-100" : "opacity-0 pointer-events-none"}`}
          tabIndex={current ? 0 : -1}
        >
          <X className="h-3 w-3" />
        </Button>
      </div>

      {/* Fixed-height inspector slot so hovering never causes vertical page jump */}
      <div className="min-h-[68px] flex flex-col justify-center">
        {current ? (
          <div className="rounded-[var(--r-sm)] border-2 border-[#2645e8] bg-[var(--surface)] px-3 py-2 space-y-1">
            <div className="flex flex-wrap items-center justify-between gap-1.5">
              <span className="font-mono text-xs font-black text-[var(--ink)] truncate">
                {current.title}
              </span>
              <Mark color="blue" className="!text-[9.5px] shrink-0">
                {current.badge}
              </Mark>
            </div>
            <p className="text-xs leading-snug text-[var(--ink-2)] line-clamp-2">
              {current.detail}
            </p>
            {current.tip && (
              <p className="font-mono text-[10.5px] font-bold text-[#12804a] truncate">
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
          <div className="rounded-[var(--r-sm)] border border-dashed border-[var(--line-mid)] bg-[var(--paper)] px-3 py-2.5">
            <p className="font-mono text-[10.5px] font-bold text-[var(--ink-3)]">
              {promptText}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

export interface LineCodeCardProps {
  langLabel: string;
  code: string;
  activeLines?: number[];
  linkedHoverLines?: number[];
  hoveredLine?: number | null;
  onLineHover?: (lineNo: number | null) => void;
  headerRight?: React.ReactNode;
  footer?: React.ReactNode;
}

/**
 * Line-numbered dark code viewer with warm coral/amber step highlights and hover tracing.
 */
export function LineCodeCard({
  langLabel,
  code,
  activeLines = [],
  linkedHoverLines = [],
  hoveredLine = null,
  onLineHover,
  headerRight,
  footer,
}: LineCodeCardProps) {
  const [copied, setCopied] = useState(false);
  const activeSet = new Set(activeLines);
  const linkedSet = new Set(linkedHoverLines);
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

      <div
        className="bg-[#1B1B1A] text-[#F5F2EA] overflow-x-auto py-2 font-mono text-[11px] leading-5"
        onMouseLeave={() => onLineHover?.(null)}
      >
        {lines.map((lineText, idx) => {
          const lineNo = idx + 1;
          const isActive = activeSet.has(lineNo);
          const isDirectlyHovered = hoveredLine === lineNo;
          const isLinkedHover = !isDirectlyHovered && linkedSet.has(lineNo);
          return (
            <div
              key={lineNo}
              onMouseEnter={() => onLineHover?.(lineNo)}
              className={`flex min-w-full w-max px-2.5 transition-colors ${
                onLineHover ? "cursor-pointer" : ""
              } ${
                isDirectlyHovered
                  ? "bg-[#3554f5]/35 border-l-4 border-[#7cdbe4] text-white font-semibold"
                  : isLinkedHover
                    ? "bg-[#3554f5]/25 border-l-4 border-[#fadd7c] text-white font-semibold"
                    : isActive
                      ? "bg-[#e8694e]/22 border-l-4 border-[#e8694e] text-[#fff7e6] font-semibold"
                      : "border-l-4 border-transparent text-[#d6d1c6] hover:bg-white/[0.04]"
              }`}
            >
              <span
                className={`select-none w-7 shrink-0 pr-2 text-right text-[10px] tabular-nums ${
                  isDirectlyHovered || isLinkedHover
                    ? "text-[#7cdbe4] font-black"
                    : isActive
                      ? "text-[#fadd7c] font-black"
                      : "text-[#7a746a]"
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

interface AlgoTraceItem extends InteractiveItemSpec {
  tokens: string[];
}

interface AlgoInspectorRow {
  id: string;
  badge: string;
  label: string;
  value: string;
  tone: "active" | "match" | "dim" | "default";
  itemId?: string;
}

function isStackTowerLesson(lesson: AlgoVisualLesson): boolean {
  if (lesson.visualMode !== "stack_queue_heap") return false;
  const hay = `${lesson.id} ${lesson.title}`.toLowerCase();
  return (
    hay.includes("stack") ||
    hay.includes("recursion") ||
    hay.includes("bracket") ||
    hay.includes("lifo")
  );
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function lineMatchesTokens(lineText: string, tokens: string[]): boolean {
  if (!lineText.trim() || tokens.length === 0) return false;
  const lower = lineText.toLowerCase();
  return tokens.some((rawTok) => {
    const tok = rawTok.trim();
    if (!tok) return false;
    if (/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(tok)) {
      if (["int", "string", "var", "let", "const", "def", "return", "for", "if", "else", "in"].includes(tok.toLowerCase())) {
        return false;
      }
      const re = new RegExp(`\\b${escapeRegExp(tok)}\\b`, "i");
      return re.test(lineText);
    }
    return lower.includes(tok.toLowerCase());
  });
}

function buildAlgoInteractiveData(
  cur: AlgoVisualLesson["steps"][number],
  lesson: AlgoVisualLesson,
  displayedCode: string
): {
  items: AlgoTraceItem[];
  inspectorTitle: string;
  inspectorRows: AlgoInspectorRow[];
} {
  const items: AlgoTraceItem[] = [];
  const inspectorRows: AlgoInspectorRow[] = [];
  let inspectorTitle = cur.readoutLabel;
  const codeLines = displayedCode.split("\n");

  if (cur.buckets) {
    inspectorTitle = "Buckets & Key-Value Map";
    cur.buckets.forEach((b, idx) => {
      const tokenParts = b.key
        .split(/[\s(=:,[\]]+/)
        .filter((w) => w.length >= 1);
      const valParts = String(b.val)
        .split(/[\s(=:,[\]]+/)
        .filter((w) => w.length >= 1);
      const tokens = Array.from(new Set([b.key, ...tokenParts, ...valParts])).slice(0, 6);
      const matchingLine = codeLines.find((l) => lineMatchesTokens(l, tokens));
      const itemId = `bucket-${idx}`;
      items.push({
        id: itemId,
        badge: `#${idx}`,
        title: `${b.key} -> ${String(b.val)}`,
        detail: b.highlight
          ? `Active slot in this step: "${b.key}" holds ${String(b.val)}.`
          : `Stored bucket "${b.key}" holds ${String(b.val)}.`,
        tip: matchingLine ? `Code trace: ${matchingLine.trim()}` : undefined,
        tokens,
      });
      inspectorRows.push({
        id: `ins-${itemId}`,
        badge: `#${idx}`,
        label: b.key,
        value: String(b.val),
        tone: b.highlight ? "match" : "default",
        itemId,
      });
    });
  }

  if (cur.bars) {
    inspectorTitle = "Work Done & Growth Scale";
    cur.bars.forEach((bar, idx) => {
      const itemId = `bar-${idx}`;
      const tokens = Array.from(
        new Set([
          bar.label,
          bar.unitLabel,
          ...bar.label.split(/[\s()]+/).filter((w) => w.length >= 1),
        ])
      );
      items.push({
        id: itemId,
        badge: bar.label,
        title: `${bar.label} = ${bar.unitLabel}`,
        detail: `Shows work needed (${bar.unitLabel}) for ${bar.label}. Taller columns mean steeper growth as n scales.`,
        tip: bar.accent === "coral" ? "Watch out: this grows rapidly on large inputs!" : undefined,
        tokens,
      });
      inspectorRows.push({
        id: `ins-${itemId}`,
        badge: bar.label,
        label: bar.accent === "coral" ? "Bottleneck" : "Complexity",
        value: bar.unitLabel,
        tone: bar.accent === "coral" ? "active" : bar.accent === "acid" ? "match" : "default",
        itemId,
      });
    });
  }

  if (cur.cells) {
    inspectorTitle = "Pointers & Array Slots";
    cur.cells.forEach((cell, idx) => {
      const itemId = `cell-${idx}`;
      const ptrTokens = cell.pointer
        ? cell.pointer.split(/[\s,=/]+/).filter((w) => w.length >= 1)
        : [];
      const tokens = Array.from(
        new Set([String(cell.val), `[${cell.idx}]`, ...ptrTokens])
      );
      const matchingLine = codeLines.find((l) => lineMatchesTokens(l, tokens));
      items.push({
        id: itemId,
        badge: cell.pointer ? `${cell.pointer} [${cell.idx}]` : `[${cell.idx}]`,
        title: `Index [${cell.idx}] = ${String(cell.val)}${cell.pointer ? ` (${cell.pointer})` : ""}`,
        detail:
          cell.state === "match"
            ? `Matched element at index [${cell.idx}] (value ${String(cell.val)}).`
            : cell.state === "active"
              ? `Currently inspecting slot [${cell.idx}] = ${String(cell.val)}.`
              : cell.state === "dim"
                ? `Already ruled out / outside window at [${cell.idx}].`
                : `Unvisited slot [${cell.idx}] holding ${String(cell.val)}.`,
        tip: matchingLine ? `Code trace: ${matchingLine.trim()}` : undefined,
        tokens,
      });
      if (cell.pointer || cell.state === "active" || cell.state === "match" || cur.cells!.length <= 6) {
        inspectorRows.push({
          id: `ins-${itemId}`,
          badge: cell.pointer || `[${cell.idx}]`,
          label: `index ${cell.idx}`,
          value: String(cell.val),
          tone:
            cell.state === "match"
              ? "match"
              : cell.state === "active"
                ? "active"
                : cell.state === "dim"
                  ? "dim"
                  : "default",
          itemId,
        });
      }
    });
  }

  if (cur.nodes) {
    const isStack = isStackTowerLesson(lesson);
    const isLinked = lesson.visualMode === "linked_nodes";
    inspectorTitle = isStack
      ? "Stack Frames (LIFO)"
      : isLinked
        ? "In Memory (Heap Addresses)"
        : "Structure Nodes";

    cur.nodes.forEach((node, idx) => {
      const itemId = `node-${idx}`;
      const hexAddr = `0x${(0x14 + idx * 0x18).toString(16).toUpperCase()}`;
      const nextAddr =
        idx < cur.nodes!.length - 1
          ? `0x${(0x14 + (idx + 1) * 0x18).toString(16).toUpperCase()}`
          : node.next || "null";
      const labelTokens = node.label
        .split(/[\s()=,:->]+/)
        .filter((w) => w.length >= 1);
      const badgeTokens = (node.badge ?? "")
        .split(/[\s()=,:->]+/)
        .filter((w) => w.length >= 1);
      const tokens = Array.from(new Set([node.id, node.label, ...labelTokens, ...badgeTokens]));
      const matchingLine = codeLines.find((l) => lineMatchesTokens(l, tokens));
      items.push({
        id: itemId,
        badge: isLinked ? `${hexAddr}` : node.badge || `#${idx + 1}`,
        title: `${node.label}${node.next ? ` -> ${node.next}` : ""}`,
        detail: isLinked
          ? `Heap node at ${hexAddr} storing "${node.label}" with next -> ${nextAddr}.`
          : node.state === "match"
            ? `Completed frame "${node.label}".`
            : node.state === "active"
              ? `Active frame "${node.label}" at the execution point.`
              : `Node "${node.label}" (${node.state ?? "waiting"}).`,
        tip: matchingLine ? `Code trace: ${matchingLine.trim()}` : undefined,
        tokens,
      });

      inspectorRows.push({
        id: `ins-${itemId}`,
        badge: isLinked ? hexAddr : node.badge || `#${idx + 1}`,
        label: idx === 0 && isLinked ? `${node.label} (head)` : node.label,
        value: isLinked ? `next: ${nextAddr}` : node.next ?? (node.state || "ready"),
        tone:
          node.state === "match"
            ? "match"
            : node.state === "active"
              ? "active"
              : node.state === "dim"
                ? "dim"
                : "default",
        itemId,
      });
    });
  }

  if (cur.graphNodes) {
    inspectorTitle = "Traversal Frontier & Nodes";
    cur.graphNodes.forEach((gn) => {
      const edges = (cur.graphEdges ?? []).filter((e) => e.from === gn.id || e.to === gn.id);
      const itemId = `graph-${gn.id}`;
      const tokens = [gn.id, ...gn.id.split(/[\s_-]+/).filter((w) => w.length >= 1)];
      items.push({
        id: itemId,
        badge: gn.id,
        title: `Node ${gn.id}${gn.dist !== undefined ? ` (dist: ${gn.dist})` : ""}`,
        detail: `State: ${gn.state}. Connected via ${edges.length} edge(s).`,
        tokens,
      });
      if (gn.state === "active" || gn.state === "queued" || gn.state === "visited" || cur.graphNodes!.length <= 7) {
        inspectorRows.push({
          id: `ins-${itemId}`,
          badge: gn.id,
          label: gn.dist !== undefined ? `dist ${gn.dist}` : `${edges.length} edges`,
          value: gn.state,
          tone:
            gn.state === "visited"
              ? "match"
              : gn.state === "active" || gn.state === "queued"
                ? "active"
                : "dim",
          itemId,
        });
      }
    });
  }

  if (cur.matrix) {
    inspectorTitle = "DP Matrix Subproblems";
    let activeCount = 0;
    let filledCount = 0;
    let emptyCount = 0;
    cur.matrix.rows.forEach((row, rIdx) => {
      row.forEach((cell, cIdx) => {
        if (cell.state === "active") activeCount++;
        else if (cell.state === "filled" || cell.state === "best") filledCount++;
        else emptyCount++;

        const rLbl = cur.matrix?.rowLabels[rIdx] ?? String(rIdx);
        const cLbl = cur.matrix?.colLabels[cIdx] ?? String(cIdx);
        const itemId = `mat-${rIdx}-${cIdx}`;
        items.push({
          id: itemId,
          badge: `[${rLbl},${cLbl}]`,
          title: `Cell (${rLbl}, ${cLbl}) = ${String(cell.val)}`,
          detail: `Subproblem state: ${cell.state}. Derived from top, left, or diagonal neighbors.`,
          tokens: [`dp[${rIdx}]`, `dp[${rIdx}][${cIdx}]`, String(cell.val), rLbl, cLbl].filter(
            (t) => t !== "-" && t.length > 0
          ),
        });
        if (cell.state === "active" || cell.state === "best") {
          inspectorRows.push({
            id: `ins-${itemId}`,
            badge: `[${rLbl},${cLbl}]`,
            label: cell.state === "best" ? "Best Answer" : "Computing",
            value: String(cell.val),
            tone: cell.state === "best" ? "match" : "active",
            itemId,
          });
        }
      });
    });
    if (inspectorRows.length === 0) {
      inspectorRows.push({
        id: "ins-mat-summary",
        badge: "Grid",
        label: `${filledCount} solved · ${activeCount} active`,
        value: `${emptyCount} remaining`,
        tone: "default",
      });
    }
  }

  if (cur.bits) {
    inspectorTitle = `Bit Operation (${cur.bits.opLabel})`;
    const bitItem: AlgoTraceItem = {
      id: "bits-0",
      badge: cur.bits.opLabel,
      title: `${cur.bits.label} -> ${cur.bits.resultRow}`,
      detail: `Row A (${cur.bits.bitRowA})${cur.bits.bitRowB ? ` ${cur.bits.opLabel} Row B (${cur.bits.bitRowB})` : ""} gives ${cur.bits.resultRow}.`,
      tokens: [cur.bits.opLabel, ">>", "<<", "&", "|", "^", "~"],
    };
    items.push(bitItem);
    inspectorRows.push(
      { id: "ins-bit-a", badge: "A", label: "Input Bits", value: cur.bits.bitRowA, tone: "default", itemId: "bits-0" },
      ...(cur.bits.bitRowB
        ? [{ id: "ins-bit-b", badge: cur.bits.opLabel, label: "Mask / B", value: cur.bits.bitRowB, tone: "active" as const, itemId: "bits-0" }]
        : []),
      { id: "ins-bit-out", badge: "OUT", label: "Result Bits", value: cur.bits.resultRow, tone: "match", itemId: "bits-0" }
    );
  }

  return { items, inspectorTitle, inspectorRows };
}

/**
 * Interactive Isometric SVG Algorithm Canvas + 4-Way Synchronized Java/Python Code Explorer.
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
  onReplay,
  replayNonce = 0,
  onOpenPythonSandbox,
  onOpenJavaSandbox,
  nextLessonTitle,
  onNextLesson,
}: AlgoCanvasEngineProps) {
  const uid = useId().replace(/:/g, "");
  const gridPatternId = `algo-grid-${uid}`;
  const hatchPatternId = `algo-hatch-${uid}`;
  const coralHatchPatternId = `algo-coral-hatch-${uid}`;
  const shadowFilterId = `algo-shadow-${uid}`;
  const arrowId = `algo-arrow-${uid}`;
  const activeArrowId = `algo-arrow-active-${uid}`;

  const { stageWrapperRef, isFullscreen, toggleFullscreen } = useStageFullscreen();
  const [selectedItemId, setSelectedItemId] = useState<string | null>(null);
  const [hoveredItemId, setHoveredItemId] = useState<string | null>(null);
  const [hoveredCodeLine, setHoveredCodeLine] = useState<number | null>(null);
  const [stageZoom, setStageZoom] = useState<number>(1);
  const [followActive, setFollowActive] = useState<boolean>(true);
  const clearHoverTimerRef = useRef<number | null>(null);

  const scheduleHoverItem = useCallback((nextId: string | null) => {
    if (clearHoverTimerRef.current !== null) {
      window.clearTimeout(clearHoverTimerRef.current);
      clearHoverTimerRef.current = null;
    }
    if (nextId !== null) {
      setHoveredItemId(nextId);
    } else {
      clearHoverTimerRef.current = window.setTimeout(() => {
        setHoveredItemId(null);
        clearHoverTimerRef.current = null;
      }, 45);
    }
  }, []);

  useEffect(() => {
    return () => {
      if (clearHoverTimerRef.current !== null) {
        window.clearTimeout(clearHoverTimerRef.current);
      }
    };
  }, []);

  const total = lesson.steps.length;
  const clamped = Math.max(0, Math.min(stepIdx, Math.max(0, total - 1)));
  const cur = lesson.steps[clamped] ?? null;

  useEffect(() => {
    setSelectedItemId(null);
    setHoveredItemId(null);
    setHoveredCodeLine(null);
  }, [lesson.id, clamped]);

  const effectiveLang = lockedLang ?? algoLang;
  const displayedCode = cur ? (effectiveLang === "python" ? cur.pythonCode : cur.javaCode) : "";
  const baseActiveLines = useMemo(
    () => (cur ? (effectiveLang === "python" ? cur.pythonActiveLines : cur.javaActiveLines) : []),
    [cur, effectiveLang]
  );

  const { items: interactiveItems, inspectorTitle, inspectorRows } = useMemo(
    () =>
      cur
        ? buildAlgoInteractiveData(cur, lesson, displayedCode)
        : { items: [], inspectorTitle: "", inspectorRows: [] },
    [cur, lesson, displayedCode]
  );

  const effectiveItemId = hoveredItemId ?? selectedItemId;

  const { highlightedIds, linkedHoverLines, activeInspectionCallout } = useMemo(() => {
    const ids = new Set<string>();
    const codeLines = displayedCode.split("\n");
    const extraLines: number[] = [];
    let callout: string | null = null;

    if (effectiveItemId) {
      ids.add(effectiveItemId);
      const found = interactiveItems.find((it) => it.id === effectiveItemId);
      if (found) {
        codeLines.forEach((line, lIdx) => {
          if (lineMatchesTokens(line, found.tokens)) {
            extraLines.push(lIdx + 1);
          }
        });
        callout =
          extraLines.length > 0
            ? `${found.title} · Linked to Line${extraLines.length > 1 ? "s" : ""} ${extraLines.join(", ")}`
            : found.title;
      }
    } else if (hoveredCodeLine !== null) {
      const hoveredText = codeLines[hoveredCodeLine - 1] ?? "";
      interactiveItems.forEach((it) => {
        if (lineMatchesTokens(hoveredText, it.tokens)) {
          ids.add(it.id);
        }
      });
      if (ids.size > 0) {
        callout = `Line ${hoveredCodeLine} highlights ${ids.size} matching visual element${ids.size > 1 ? "s" : ""}`;
      }
    }

    return {
      highlightedIds: ids,
      linkedHoverLines: extraLines,
      activeInspectionCallout: callout,
    };
  }, [effectiveItemId, hoveredCodeLine, interactiveItems, displayedCode]);

  if (!cur) return null;

  const tagColor =
    cur.tag === "WATCH OUT"
      ? "coral"
      : cur.tag === "GROW" || cur.tag === "FILL"
        ? "acid"
        : cur.tag === "NARROW"
          ? "cyan"
          : "yellow";

  const hasHoverActive = Boolean(hoveredItemId || hoveredCodeLine !== null || selectedItemId);

  function toggleItemSelection(id: string) {
    setSelectedItemId((prev) => (prev === id ? null : id));
  }

  const stackTowerMode = isStackTowerLesson(lesson);

  // Compute stacked section offsets cleanly inside 640-wide SVG
  interface Section {
    kind: "bars" | "cells" | "nodes" | "stack_tower" | "buckets" | "graph" | "matrix" | "bits";
    y: number;
    h: number;
  }

  const sections: Section[] = [];
  let cursorY = 18;

  if (cur.bars && cur.bars.length > 0) {
    sections.push({ kind: "bars", y: cursorY, h: 224 });
    cursorY += 236;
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
    const ptrStaggerExtra = cur.cells.some(
      (c, i) => i > 0 && Boolean(c.pointer) && Boolean(cur.cells?.[i - 1]?.pointer)
    )
      ? 18
      : 0;
    const h = (cur.windowBadge ? 44 : 22) + ptrStaggerExtra + rows * (hasTallCell ? 122 : 112);
    sections.push({ kind: "cells", y: cursorY, h });
    cursorY += h + 16;
  }
  if (cur.nodes && cur.nodes.length > 0) {
    if (stackTowerMode) {
      const stackH = Math.max(220, 96 + Math.min(6, cur.nodes.length) * 44);
      sections.push({ kind: "stack_tower", y: cursorY, h: stackH });
      cursorY += stackH + 14;
    } else {
      const chainRows = computeChainNodeRows(cur.nodes);
      const h = 42 + chainRows.length * 108;
      sections.push({ kind: "nodes", y: cursorY, h });
      cursorY += h + 16;
    }
  }
  if (cur.buckets && cur.buckets.length > 0) {
    const forceSingleCol =
      cur.buckets.length <= 4 ||
      cur.buckets.some((b) => b.key.length + String(b.val).length > 26);
    const rowCount = forceSingleCol ? cur.buckets.length : Math.ceil(cur.buckets.length / 2);
    const rowStep = forceSingleCol ? 50 : 44;
    const h = 28 + rowCount * rowStep;
    sections.push({ kind: "buckets", y: cursorY, h });
    cursorY += h + 14;
  }
  if (cur.graphNodes && cur.graphNodes.length > 0) {
    sections.push({ kind: "graph", y: cursorY, h: 258 });
    cursorY += 270;
  }
  if (cur.matrix) {
    const rCount = cur.matrix.rowLabels.length;
    const h = 58 + rCount * 36;
    sections.push({ kind: "matrix", y: cursorY, h });
    cursorY += h + 16;
  }
  if (cur.bits) {
    const h = cur.bits.bitRowB ? 188 : 144;
    sections.push({ kind: "bits", y: cursorY, h });
    cursorY += h + 14;
  }

  const svgHeight = Math.max(255, cursorY + 8);
  const focusActiveInSvg = highlightedIds.size > 0;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
      {/* Left 7 Columns: Isometric Stage + Bottom Stepper Rail */}
      <div className="lg:col-span-7 min-w-0 space-y-3">
        <div
          ref={stageWrapperRef}
          className={
            isFullscreen
              ? "fixed inset-0 z-50 flex flex-col bg-[var(--paper)] p-4 sm:p-6 overflow-auto"
              : "rounded-[var(--r)] border-2 border-[var(--ink)] bg-[var(--canvas)] shadow-[var(--sh)] overflow-hidden"
          }
        >
          {/* Stage Top Toolbar (Fixed height pill slot to prevent hover wrapping/jump) */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-[var(--ink)] bg-[var(--paper-2)] px-3 py-2 min-h-[46px]">
            <div className="flex items-center gap-1.5 min-w-0 h-6 overflow-hidden">
              <Mark color="blue" className="!text-[10px] shrink-0">
                Algo Lab Stage
              </Mark>
              <span className="font-mono text-[10px] font-bold text-[var(--ink-2)] truncate">
                {lesson.visualMode.replace(/_/g, " ")}
              </span>
              {hasHoverActive ? (
                <Mark color="acid" className="!text-[9.5px] shrink-0 whitespace-nowrap">
                  4-Way Algo Hover Active
                </Mark>
              ) : (
                <span className="hidden sm:inline font-mono text-[9.5px] font-bold text-[var(--ink-3)] whitespace-nowrap truncate">
                  · Hover blocks, code lines, or memory rows
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-1">
              <button
                type="button"
                onClick={() => setFollowActive((f) => !f)}
                className={`inline-flex items-center gap-1 rounded-[var(--r-sm)] border border-[var(--ink)] px-2 py-1 font-mono text-[10px] font-black transition-colors ${
                  followActive
                    ? "bg-[var(--acid)] text-[#111]"
                    : "bg-[var(--surface)] text-[var(--ink-2)] hover:bg-[var(--hover)]"
                }`}
                title="Auto-focus active step element"
              >
                Follow
              </button>
              <Button
                type="button"
                size="sm"
                onClick={onReplay}
                className="!h-7 !px-2 !text-[10.5px]"
                title="Replay step from start (R)"
                aria-label="Replay step"
              >
                <RotateCcw className="h-3 w-3" />
                <span className="hidden sm:inline">Replay</span>
              </Button>
              <StagePlaybackButton
                playing={autoplay}
                playCompleted={playCompleted}
                onPlayAction={onToggleAutoplay}
              />
              <div className="hidden sm:inline-flex items-center rounded-[var(--r-sm)] border border-[var(--ink)] bg-[var(--surface)] overflow-hidden">
                <button
                  type="button"
                  onClick={() => setStageZoom((z) => Math.max(0.75, +(z - 0.15).toFixed(2)))}
                  className="px-1.5 py-1 text-[var(--ink)] hover:bg-[var(--hover)]"
                  aria-label="Zoom out"
                  title="Zoom out"
                >
                  <ZoomOut className="h-3 w-3" />
                </button>
                <span className="border-x border-[var(--line-mid)] px-1.5 font-mono text-[9.5px] font-black tabular-nums text-[var(--ink-2)]">
                  {Math.round(stageZoom * 100)}%
                </span>
                <button
                  type="button"
                  onClick={() => setStageZoom((z) => Math.min(1.45, +(z + 0.15).toFixed(2)))}
                  className="px-1.5 py-1 text-[var(--ink)] hover:bg-[var(--hover)]"
                  aria-label="Zoom in"
                  title="Zoom in"
                >
                  <ZoomIn className="h-3 w-3" />
                </button>
                <button
                  type="button"
                  onClick={() => setStageZoom(1)}
                  className="border-l border-[var(--line-mid)] px-1.5 py-1 text-[var(--ink)] hover:bg-[var(--hover)]"
                  aria-label="Reset zoom"
                  title="Reset zoom (Fit)"
                >
                  <Maximize className="h-3 w-3" />
                </button>
              </div>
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

          {/* Fixed-Height Callout Pill Banner (Hover Sync or Active Comparison) */}
          {(activeInspectionCallout || cur.windowBadge || cur.readoutValue) && (
            <div className="h-8 min-h-[32px] border-b border-[var(--line-mid)] bg-[var(--surface)] px-3 flex items-center justify-between gap-2 overflow-hidden">
              <div className="flex items-center gap-1.5 min-w-0">
                <span
                  className={`inline-block h-2 w-2 rounded-full shrink-0 ${
                    activeInspectionCallout ? "bg-[#2645e8]" : "bg-[#e2705a]"
                  }`}
                />
                <span className="font-mono text-[10.5px] font-extrabold text-[var(--ink)] truncate whitespace-nowrap">
                  {activeInspectionCallout ?? cur.windowBadge ?? `${cur.readoutLabel}: ${cur.readoutValue}`}
                </span>
              </div>
              {selectedItemId && (
                <button
                  type="button"
                  onClick={() => setSelectedItemId(null)}
                  className="font-mono text-[9.5px] font-black text-[#2645e8] hover:underline shrink-0 whitespace-nowrap"
                >
                  Clear lock ×
                </button>
              )}
            </div>
          )}

          {/* Isometric SVG Stage */}
          <div
            key={`${lesson.id}-${replayNonce}`}
            className="bg-[var(--paper)] p-2 sm:p-3 overflow-auto"
          >
            <div
              className="mx-auto transition-transform duration-200 origin-top"
              style={stageZoom !== 1 ? { transform: `scale(${stageZoom})` } : undefined}
            >
              <svg
                viewBox={`0 0 640 ${svgHeight}`}
                className="w-full h-auto block rounded-[var(--r-sm)] border-2 border-[var(--ink)] bg-[var(--paper-2)]"
                role="img"
                aria-label={`Algorithm visual diagram for ${cur.title}`}
                onMouseLeave={() => scheduleHoverItem(null)}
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
                  {/* Diagonal ink hatch */}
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
                      strokeOpacity="0.18"
                      strokeWidth="2.5"
                    />
                  </pattern>
                  {/* Signature Algo-Lab Coral Isometric Face Hatch */}
                  <pattern
                    id={coralHatchPatternId}
                    width="7"
                    height="7"
                    patternUnits="userSpaceOnUse"
                    patternTransform="rotate(42)"
                  >
                    <rect width="7" height="7" fill="#fcebe6" />
                    <line
                      x1="0"
                      y1="0"
                      x2="0"
                      y2="7"
                      stroke="#e2705a"
                      strokeWidth="3"
                    />
                  </pattern>
                  {/* Distinct dot matrix texture */}
                  <pattern
                    id={`${gridPatternId}-dots`}
                    width="9"
                    height="9"
                    patternUnits="userSpaceOnUse"
                  >
                    <circle cx="3" cy="3" r="1.2" fill="#111111" fillOpacity="0.14" />
                  </pattern>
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
                    <path d="M 0 1 L 10 5 L 0 9 z" fill="#e2705a" />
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
                      highlightedIds,
                      focusActiveInSvg,
                      scheduleHoverItem,
                      toggleItemSelection
                    );
                  }
                  if (sec.kind === "cells" && cur.cells) {
                    return renderCells(
                      cur.cells,
                      cur.windowBadge,
                      sec.y,
                      hatchPatternId,
                      coralHatchPatternId,
                      dotsPatternId,
                      shadowFilterId,
                      highlightedIds,
                      focusActiveInSvg,
                      followActive,
                      scheduleHoverItem,
                      toggleItemSelection
                    );
                  }
                  if (sec.kind === "stack_tower" && cur.nodes) {
                    return renderStackTower(
                      cur.nodes,
                      lesson,
                      sec.y,
                      sec.h,
                      coralHatchPatternId,
                      dotsPatternId,
                      shadowFilterId,
                      arrowId,
                      highlightedIds,
                      focusActiveInSvg,
                      followActive,
                      scheduleHoverItem,
                      toggleItemSelection
                    );
                  }
                  if (sec.kind === "nodes" && cur.nodes) {
                    return renderChainNodes(
                      cur.nodes,
                      lesson.visualMode === "stack_queue_heap",
                      lesson.visualMode === "linked_nodes",
                      sec.y,
                      hatchPatternId,
                      coralHatchPatternId,
                      dotsPatternId,
                      shadowFilterId,
                      arrowId,
                      highlightedIds,
                      focusActiveInSvg,
                      scheduleHoverItem,
                      toggleItemSelection
                    );
                  }
                  if (sec.kind === "buckets" && cur.buckets) {
                    return renderBuckets(
                      cur.buckets,
                      sec.y,
                      dotsPatternId,
                      shadowFilterId,
                      highlightedIds,
                      focusActiveInSvg,
                      scheduleHoverItem,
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
                      highlightedIds,
                      focusActiveInSvg,
                      scheduleHoverItem,
                      toggleItemSelection
                    );
                  }
                  if (sec.kind === "matrix" && cur.matrix) {
                    return renderMatrix(
                      cur.matrix,
                      sec.y,
                      hatchPatternId,
                      coralHatchPatternId,
                      shadowFilterId,
                      highlightedIds,
                      focusActiveInSvg,
                      scheduleHoverItem,
                      toggleItemSelection
                    );
                  }
                  if (sec.kind === "bits" && cur.bits) {
                    return renderBits(
                      cur.bits,
                      sec.y,
                      shadowFilterId,
                      highlightedIds,
                      scheduleHoverItem,
                      toggleItemSelection
                    );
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
          </div>

          <InteractiveFocusBar
            items={interactiveItems}
            selectedId={selectedItemId}
            onSelectId={(id) => {
              setHoveredItemId(null);
              setSelectedItemId(id);
            }}
            promptText="Hover or click any block, pointer, node, or code line to trace all 4 views simultaneously"
          />
        </div>

        {/* Bottom Connected Step Rail */}
        <StepTimelineBar
          steps={lesson.steps}
          stepIdx={clamped}
          onStepChange={onStepChange}
        />
      </div>

      {/* Right 5 Columns: Narrative + Live Memory/State Inspector + Synced Code */}
      <div className="lg:col-span-5 min-w-0 space-y-3">
        {/* Step Narrative Card */}
        <div className="rounded-[var(--r)] border-2 border-[var(--ink)] bg-[var(--canvas)] p-4 shadow-[var(--sh)] space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Mark color={tagColor} className="!text-[10px]">
              Step {clamped + 1} / {total} · {getFriendlyStepTag(cur.tag)}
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

        {/* Dynamic Memory / Partition / Frontier State Inspector Card */}
        <div className="rounded-[var(--r)] border-2 border-[var(--ink)] bg-[var(--paper-2)] px-3.5 py-2.5 shadow-[var(--sh-sm)] space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Label className="!text-[11px]">{inspectorTitle}</Label>
            <span className="rounded-[var(--r-sm)] border-2 border-[var(--ink)] bg-[var(--acid)] text-[#111] px-2.5 py-0.5 font-mono text-[11px] font-black">
              {cur.readoutValue}
            </span>
          </div>

          {inspectorRows.length > 0 && (
            <div className="grid grid-cols-1 gap-1 pt-0.5">
              {inspectorRows.slice(0, 6).map((row) => {
                const isRowActive = Boolean(row.itemId && highlightedIds.has(row.itemId));
                return (
                  <button
                    key={row.id}
                    type="button"
                    onMouseEnter={() => row.itemId && scheduleHoverItem(row.itemId)}
                    onMouseLeave={() => row.itemId && scheduleHoverItem(null)}
                    onClick={() => row.itemId && toggleItemSelection(row.itemId)}
                    className={`flex items-center justify-between gap-2 rounded-[var(--r-sm)] border px-2 py-1 text-left font-mono text-[10.5px] transition-all ${
                      isRowActive
                        ? "border-[#2645e8] bg-[#2645e8]/15 text-[var(--ink)] shadow-[var(--sh-sm)]"
                        : row.tone === "match"
                          ? "border-[var(--ink)]/40 bg-[var(--acid)]/35 text-[var(--ink)] hover:border-[var(--ink)]"
                          : row.tone === "active"
                            ? "border-[var(--ink)]/40 bg-[var(--yellow)]/45 text-[var(--ink)] hover:border-[var(--ink)]"
                            : "border-[var(--line-mid)] bg-[var(--surface)] text-[var(--ink-2)] hover:border-[var(--ink)]"
                    }`}
                  >
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="rounded bg-[var(--ink)] px-1.5 py-0.5 text-[9.5px] font-black text-[var(--surface)] shrink-0 tabular-nums">
                        {row.badge}
                      </span>
                      <span className="font-bold truncate">{row.label}</span>
                    </div>
                    <span className="font-black text-[var(--ink)] shrink-0 tabular-nums">
                      {row.value}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Synchronized Java / Python Code Card with Hover Tracing */}
        <LineCodeCard
          langLabel={effectiveLang === "python" ? "Python 3" : "Java 17"}
          code={displayedCode}
          activeLines={baseActiveLines}
          linkedHoverLines={linkedHoverLines}
          hoveredLine={hoveredCodeLine}
          onLineHover={setHoveredCodeLine}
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
  highlightedIds: Set<string>,
  hasFocus: boolean,
  onHover: (id: string | null) => void,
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
      {/* Subtle isometric ground slab */}
      <rect
        x="42"
        y={baseY}
        width="556"
        height="8"
        rx="3"
        fill="var(--ink)"
        fillOpacity="0.14"
      />
      {bars.map((bar, idx) => {
        const cx = 50 + idx * slotW + slotW / 2;
        const bx = cx - barW / 2;
        const bh = Math.max(18, Math.round((bar.value / maxVal) * maxBarH));
        const by = baseY - bh;
        const style = BAR_COLORS[bar.accent ?? "acid"];
        const itemId = `bar-${idx}`;
        const isSel = highlightedIds.has(itemId);
        const dimmed = hasFocus && !isSel;
        const maxAxisChars = Math.max(9, Math.floor((slotW - 10) / 6.5));
        const axisLines = splitSvgLabelLines(bar.label, maxAxisChars);
        const unitFontSize = bar.unitLabel.length * 6.6 > slotW - 4 ? "9.5" : "11";

        return (
          <g
            key={`${bar.label}-${idx}`}
            onMouseEnter={() => onHover(itemId)}
            onMouseLeave={() => onHover(null)}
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
            style={{
              cursor: "pointer",
              opacity: dimmed ? 0.38 : 1,
              transition: "opacity 180ms ease",
            }}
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
                stroke={isSel ? "#2645e8" : "var(--ink)"}
                strokeWidth="2"
                strokeLinejoin="round"
                className="learn-smooth"
              />
              {/* Right isometric side face */}
              <polygon
                points={`${bx + barW},${by} ${bx + barW + dx},${by - dy} ${bx + barW + dx},${baseY - dy} ${bx + barW},${baseY}`}
                fill={style.side}
                stroke={isSel ? "#2645e8" : "var(--ink)"}
                strokeWidth="2"
                strokeLinejoin="round"
                className="learn-smooth"
              />
            </g>
            {/* Unit label pill */}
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
              y={baseY + (axisLines.length > 1 ? 20 : 22)}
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
  coralHatchId: string,
  dotsId: string,
  shadowId: string,
  highlightedIds: Set<string>,
  hasFocus: boolean,
  followActive: boolean,
  onHover: (id: string | null) => void,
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
  const badgeOffset = (windowBadge ? 38 : 10) + (hasDoublePointer ? 18 : 0);
  const dx = 8;
  const dy = 6;
  const winW = windowBadge ? Math.max(260, Math.min(580, windowBadge.length * 7.6 + 28)) : 290;
  const rowStride = maxValLen > 9 ? 122 : 112;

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
            fill="#e2705a"
            stroke="var(--ink)"
            strokeWidth="2"
            filter={`url(#${shadowId})`}
          />
          <text
            x="0"
            y="16"
            textAnchor="middle"
            fill="#ffffff"
            fontSize="10.5"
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
          Math.max(44, Math.floor((540 - (slice.length - 1) * gap) / slice.length))
        );
        const maxCharsInCell = Math.max(4, Math.floor((cellW - 12) / 7.4));
        const hasAnyWrappedVal = slice.some((c) => String(c.val).length > maxCharsInCell);
        const cellH = hasAnyWrappedVal ? 56 : 48;
        const totalRowW = slice.length * cellW + (slice.length - 1) * gap;
        const startX = (640 - totalRowW) / 2;
        const cellY = startY + badgeOffset + rIdx * rowStride + 28;

        // Isometric beveled base slab sitting beneath this array row (Algo Lab motif)
        const slabX = startX - 14;
        const slabY = cellY + cellH - 6;
        const slabW = totalRowW + 28;
        const slabH = 22;

        return (
          <g key={`cell-row-${rIdx}`}>
            {/* Base Slab top + dark beveled front edge + coral hatched right side */}
            <g filter={`url(#${shadowId})`}>
              <polygon
                points={`${slabX},${slabY} ${slabX + 10},${slabY - 8} ${slabX + slabW + 10},${slabY - 8} ${slabX + slabW},${slabY}`}
                fill="var(--surface)"
                stroke="var(--ink)"
                strokeWidth="1.5"
              />
              <rect
                x={slabX}
                y={slabY}
                width={slabW}
                height={slabH}
                rx="3"
                fill="var(--ink)"
                fillOpacity="0.9"
              />
              <polygon
                points={`${slabX + slabW},${slabY} ${slabX + slabW + 10},${slabY - 8} ${slabX + slabW + 10},${slabY + slabH - 8} ${slabX + slabW},${slabY + slabH}`}
                fill={`url(#${coralHatchId})`}
                stroke="var(--ink)"
                strokeWidth="1.5"
              />
            </g>

            {slice.map((cell, cIdx) => {
              const globalIdx = rIdx * perRow + cIdx;
              const itemId = `cell-${globalIdx}`;
              const isSel = highlightedIds.has(itemId);
              const dimmed = hasFocus && !isSel;
              const x = startX + cIdx * (cellW + gap);
              const st = getCellStyle(cell.state);
              const isActiveLift = cell.state === "active" && followActive;
              const liftOffset = cell.state === "active" ? -4 : 0;
              const prevPtr = cIdx > 0 ? slice[cIdx - 1]?.pointer : undefined;
              const ptrYOffset = prevPtr ? (cIdx % 2 === 1 ? -22 : -40) : 0;
              const ptrW = cell.pointer
                ? Math.min(cellW + 48, Math.max(46, cell.pointer.length * 6.8 + 16))
                : 46;
              const valStr = String(cell.val);
              const valLines = splitSvgLabelLines(valStr, maxCharsInCell);

              return (
                <g
                  key={`${cell.idx}-${cIdx}`}
                  onMouseEnter={() => onHover(itemId)}
                  onMouseLeave={() => onHover(null)}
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
                  style={{
                    cursor: "pointer",
                    opacity: dimmed ? 0.36 : 1,
                    transition: "opacity 180ms ease",
                  }}
                >
                  {/* Stationary transparent hit zone so hover motion never shifts pointer target */}
                  <rect
                    x={x - 3}
                    y={cellY - 8}
                    width={cellW + dx + 6}
                    height={cellH + 16}
                    fill="transparent"
                    pointerEvents="all"
                  />
                  {/* Pin Pointer Callout with Stem */}
                  {cell.pointer && (
                    <g transform={`translate(${x + cellW / 2}, ${cellY - 26 + ptrYOffset + liftOffset})`}>
                      <g className="learn-pop-in">
                        <line
                          x1="0"
                          y1="15"
                          x2="0"
                          y2={24 - ptrYOffset}
                          stroke="var(--ink)"
                          strokeWidth="2"
                        />
                        <circle cx="0" cy={24 - ptrYOffset} r="2.6" fill="#e2705a" stroke="var(--ink)" strokeWidth="1" />
                        <rect
                          x={-ptrW / 2}
                          y="-2"
                          width={ptrW}
                          height="18"
                          rx="4"
                          fill="#e2705a"
                          stroke="var(--ink)"
                          strokeWidth="1.5"
                        />
                        <text
                          x="0"
                          y="10"
                          textAnchor="middle"
                          fill="#ffffff"
                          fontSize="9.5"
                          fontWeight="900"
                          fontFamily="ui-monospace, monospace"
                        >
                          {cell.pointer}
                        </text>
                      </g>
                    </g>
                  )}

                  {/* Ground shadow oval inside array slot when cube floats */}
                  {isActiveLift && (
                    <rect
                      x={x + 4}
                      y={cellY + cellH - 5}
                      width={cellW - 4}
                      height="6"
                      rx="2"
                      fill="var(--ink)"
                      fillOpacity="0.22"
                    />
                  )}

                  <g
                    transform={liftOffset !== 0 ? `translate(0, ${liftOffset})` : undefined}
                    pointerEvents="none"
                    className={cell.state === "active" && followActive ? "learn-algo-float" : undefined}
                  >
                    <g filter={`url(#${shadowId})`}>
                      <polygon
                        points={`${x},${cellY} ${x + dx},${cellY - dy} ${x + cellW + dx},${cellY - dy} ${x + cellW},${cellY}`}
                        fill={st.top}
                        stroke={isSel ? "#2645e8" : "var(--ink)"}
                        strokeWidth="2"
                        strokeLinejoin="round"
                      />
                      <polygon
                        points={`${x + cellW},${cellY} ${x + cellW + dx},${cellY - dy} ${x + cellW + dx},${cellY + cellH - dy} ${x + cellW},${cellY + cellH}`}
                        fill={
                          cell.state === "active" || isSel
                            ? `url(#${coralHatchId})`
                            : st.side
                        }
                        stroke={isSel ? "#2645e8" : "var(--ink)"}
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
                  </g>

                  {/* Index label printed crisp along the dark beveled slab edge */}
                  <text
                    x={x + cellW / 2}
                    y={slabY + 15}
                    textAnchor="middle"
                    fill="#f5f2ea"
                    fontSize="10"
                    fontWeight="800"
                    fontFamily="ui-monospace, monospace"
                  >
                    [{cell.idx}]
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

/**
 * Vertical LIFO Isometric Stack & Recursion Call Stack Tower matching Algo Lab.
 */
function renderStackTower(
  nodes: AlgoChainNode[],
  lesson: AlgoVisualLesson,
  startY: number,
  height: number,
  coralHatchId: string,
  dotsId: string,
  shadowId: string,
  arrowId: string,
  highlightedIds: Set<string>,
  hasFocus: boolean,
  followActive: boolean,
  onHover: (id: string | null) => void,
  onSelect: (id: string) => void
) {
  const isRecursion =
    lesson.id.includes("recursion") || lesson.title.toLowerCase().includes("recursion");
  const baseLabel = isRecursion ? "CALL STACK (LIFO)" : "STACK SYSTEM (LIFO)";
  const baseY = startY + height - 34;
  const cx = 310;
  const boxW = 148;
  const boxH = 34;
  const dx = 12;
  const dy = 8;

  // Separate active stack items vs POPPED items so popped frames float toward OUTPUT
  const stacked = nodes.slice(0, 6);
  const cageH = Math.max(122, stacked.length * 40 + 20);
  const cageY = baseY - cageH - 4;

  return (
    <g key="stack-tower-group">
      {/* Left INPUT & Right OUTPUT isometric pads */}
      <g transform={`translate(56, ${baseY - 34})`}>
        <polygon
          points="0,0 10,-6 84,-6 74,0"
          fill="var(--surface)"
          stroke="var(--ink)"
          strokeWidth="1.5"
        />
        <rect
          x="0"
          y="0"
          width="74"
          height="24"
          rx="3"
          fill="var(--ink)"
        />
        <polygon
          points="74,0 84,-6 84,18 74,24"
          fill={`url(#${coralHatchId})`}
          stroke="var(--ink)"
          strokeWidth="1.5"
        />
        <text
          x="37"
          y="16"
          textAnchor="middle"
          fill="#f5f2ea"
          fontSize="9.5"
          fontWeight="900"
          fontFamily="ui-monospace, monospace"
        >
          INPUT
        </text>
        <line
          x1="88"
          y1="8"
          x2="138"
          y2="8"
          stroke="var(--ink)"
          strokeWidth="2"
          markerEnd={`url(#${arrowId})`}
        />
      </g>

      <g transform={`translate(510, ${baseY - 34})`}>
        <polygon
          points="0,0 10,-6 84,-6 74,0"
          fill="var(--surface)"
          stroke="var(--ink)"
          strokeWidth="1.5"
        />
        <rect
          x="0"
          y="0"
          width="74"
          height="24"
          rx="3"
          fill="var(--ink)"
        />
        <polygon
          points="74,0 84,-6 84,18 74,24"
          fill={`url(#${coralHatchId})`}
          stroke="var(--ink)"
          strokeWidth="1.5"
        />
        <text
          x="37"
          y="16"
          textAnchor="middle"
          fill="#f5f2ea"
          fontSize="9.5"
          fontWeight="900"
          fontFamily="ui-monospace, monospace"
        >
          OUTPUT
        </text>
        <line
          x1="-52"
          y1="8"
          x2="-6"
          y2="8"
          stroke="var(--ink)"
          strokeWidth="2"
          markerEnd={`url(#${arrowId})`}
        />
      </g>

      {/* Main Isometric STACK SYSTEM Base Slab */}
      <g filter={`url(#${shadowId})`}>
        <polygon
          points={`${cx - 106},${baseY - 12} ${cx - 90},${baseY - 24} ${cx + 122},${baseY - 24} ${cx + 106},${baseY - 12}`}
          fill="var(--surface)"
          stroke="var(--ink)"
          strokeWidth="2"
        />
        <rect
          x={cx - 106}
          y={baseY - 12}
          width="212"
          height="26"
          rx="3"
          fill="var(--ink)"
        />
        <polygon
          points={`${cx + 106},${baseY - 12} ${cx + 122},${baseY - 24} ${cx + 122},${baseY + 2} ${cx + 106},${baseY + 14}`}
          fill={`url(#${coralHatchId})`}
          stroke="var(--ink)"
          strokeWidth="2"
        />
        <text
          x={cx}
          y={baseY + 5}
          textAnchor="middle"
          fill="#f5f2ea"
          fontSize="10"
          fontWeight="900"
          fontFamily="ui-monospace, monospace"
        >
          {baseLabel}
        </text>
      </g>

      {/* Dashed Capacity Wireframe Cage */}
      <rect
        x={cx - boxW / 2 - 14}
        y={cageY}
        width={boxW + 28}
        height={cageH - 12}
        rx="6"
        fill="none"
        stroke="var(--ink-3)"
        strokeWidth="1.5"
        strokeDasharray="5 4"
      />
      <g transform={`translate(${cx - boxW / 2 - 96}, ${cageY + 8})`}>
        <rect
          width="74"
          height="20"
          rx="4"
          fill="var(--surface)"
          stroke="var(--ink)"
          strokeWidth="1.5"
        />
        <text
          x="37"
          y="13.5"
          textAnchor="middle"
          fill="var(--ink)"
          fontSize="9"
          fontWeight="900"
          fontFamily="ui-monospace, monospace"
        >
          {stacked.length} {stacked.length === 1 ? "frame" : "frames"}
        </text>
        <line
          x1="74"
          y1="10"
          x2="86"
          y2="10"
          stroke="var(--ink-3)"
          strokeWidth="1.5"
        />
      </g>

      {/* Stacked Frames Bottom -> Top */}
      {stacked.map((node, idx) => {
        const itemId = `node-${idx}`;
        const isSel = highlightedIds.has(itemId);
        const dimmed = hasFocus && !isSel;
        const st = getNodeStateColor(node.state);
        const isPopped =
          (node.badge ?? "").toUpperCase().includes("POP") ||
          (node.next ?? "").toLowerCase().includes("popped");
        const isTop = idx === stacked.length - 1 && !isPopped;
        const bx = isPopped ? cx + 44 : cx - boxW / 2;
        const by = baseY - 56 - idx * 38 - (isTop ? 6 : 0);

        return (
          <g
            key={`${node.id}-${idx}`}
            onMouseEnter={() => onHover(itemId)}
            onMouseLeave={() => onHover(null)}
            onClick={() => onSelect(itemId)}
            role="button"
            tabIndex={0}
            aria-label={`Inspect stack frame ${node.label}`}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                onSelect(itemId);
              }
            }}
            style={{
              cursor: "pointer",
              opacity: dimmed ? 0.35 : isPopped ? 0.72 : 1,
              transition: "opacity 180ms ease",
            }}
          >
            <rect
              x={bx - 3}
              y={by - 8}
              width={boxW + dx + 6}
              height={boxH + 14}
              fill="transparent"
              pointerEvents="all"
            />
            <g pointerEvents="none" className={isTop && followActive ? "learn-algo-float" : undefined}>
              <g filter={`url(#${shadowId})`}>
                <polygon
                  points={`${bx},${by} ${bx + dx},${by - dy} ${bx + boxW + dx},${by - dy} ${bx + boxW},${by}`}
                  fill={st.top}
                  stroke={isSel ? "#2645e8" : "var(--ink)"}
                  strokeWidth="2"
                  strokeLinejoin="round"
                />
                <polygon
                  points={`${bx + boxW},${by} ${bx + boxW + dx},${by - dy} ${bx + boxW + dx},${by + boxH - dy} ${bx + boxW},${by + boxH}`}
                  fill={`url(#${coralHatchId})`}
                  stroke={isSel ? "#2645e8" : "var(--ink)"}
                  strokeWidth="2"
                  strokeLinejoin="round"
                />
                <rect
                  x={bx}
                  y={by}
                  width={boxW}
                  height={boxH}
                  rx="3"
                  fill={st.fill}
                  stroke={isSel ? "#2645e8" : "var(--ink)"}
                  strokeWidth={isSel ? "3.5" : "2"}
                />
                {st.texture === "dots" && (
                  <rect
                    x={bx}
                    y={by}
                    width={boxW}
                    height={boxH}
                    rx="3"
                    fill={`url(#${dotsId})`}
                  />
                )}
              </g>

              <text
                x={bx + boxW / 2}
                y={by + 21}
                textAnchor="middle"
                fill={st.text}
                fontSize="12"
                fontWeight="900"
                fontFamily="ui-monospace, monospace"
              >
                {node.label.length > 18 ? `${node.label.slice(0, 16)}…` : node.label}
              </text>

              {/* Right dependency / TOP callout pin */}
              {node.badge && (
                <g transform={`translate(${bx + boxW + dx + 16}, ${by + 5})`}>
                  <line
                    x1="-14"
                    y1="10"
                    x2="0"
                    y2="10"
                    stroke="var(--ink)"
                    strokeWidth="1.5"
                  />
                  <rect
                    width={Math.max(46, Math.min(116, node.badge.length * 6.8 + 14))}
                    height="20"
                    rx="4"
                    fill={node.state === "active" ? "#e2705a" : "var(--surface)"}
                    stroke="var(--ink)"
                    strokeWidth="1.5"
                  />
                  <text
                    x={Math.max(46, Math.min(116, node.badge.length * 6.8 + 14)) / 2}
                    y="13.5"
                    textAnchor="middle"
                    fill={node.state === "active" ? "#ffffff" : "var(--ink)"}
                    fontSize="9"
                    fontWeight="900"
                    fontFamily="ui-monospace, monospace"
                  >
                    {node.badge}
                  </text>
                </g>
              )}
            </g>
          </g>
        );
      })}
    </g>
  );
}

function renderChainNodes(
  nodes: AlgoChainNode[],
  isStackQueueHeap: boolean,
  isLinkedList: boolean,
  startY: number,
  hatchId: string,
  coralHatchId: string,
  dotsId: string,
  shadowId: string,
  arrowId: string,
  highlightedIds: Set<string>,
  hasFocus: boolean,
  onHover: (id: string | null) => void,
  onSelect: (id: string) => void
) {
  const layoutRows = computeChainNodeRows(nodes);
  const gap = 34;
  const dx = 8;
  const dy = 6;

  return (
    <g key="nodes-group">
      {/* Platform title pill */}
      {(isStackQueueHeap || isLinkedList) && (
        <text
          x="24"
          y={startY + 12}
          fill="var(--ink-3)"
          fontSize="10"
          fontWeight="900"
          fontFamily="ui-monospace, monospace"
        >
          {isLinkedList ? "LINKED LIST · SCATTERED HEAP NODES" : "QUEUE / LINEAR STRUCTURE VIEW"}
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
        const y = startY + 34 + rIdx * 108;
        const platformW = Math.min(580, rowNodesW + tailExtraW + 26);
        const platformX = Math.max(14, cursorX - 13);

        return (
          <g key={`chain-row-${rIdx}`}>
            {/* Isometric Base Slab beneath nodes */}
            {isLinkedList && (
              <g filter={`url(#${shadowId})`}>
                <rect
                  x={platformX}
                  y={y + 42}
                  width={platformW}
                  height="16"
                  rx="3"
                  fill="var(--ink)"
                  fillOpacity="0.88"
                />
                <polygon
                  points={`${platformX + platformW},${y + 42} ${platformX + platformW + 9},${y + 35} ${platformX + platformW + 9},${y + 51} ${platformX + platformW},${y + 58}`}
                  fill={`url(#${coralHatchId})`}
                  stroke="var(--ink)"
                  strokeWidth="1.5"
                />
                <text
                  x={platformX + 12}
                  y={y + 53}
                  fill="#f5f2ea"
                  fontSize="8.5"
                  fontWeight="900"
                  fontFamily="ui-monospace, monospace"
                >
                  LINKED LIST
                </text>
              </g>
            )}

            {rowItems.map((item, idx) => {
              const { node, globalIdx, w: nodeW, h: nodeH, lines } = item;
              const x = cursorX;
              cursorX += nodeW + gap;
              const st = getNodeStateColor(node.state);
              const hasNextInRow = idx < rowItems.length - 1;
              const isLastOverall = globalIdx === nodes.length - 1;
              const itemId = `node-${globalIdx}`;
              const isSel = highlightedIds.has(itemId);
              const dimmed = hasFocus && !isSel;
              const badgeW = node.badge
                ? Math.max(50, Math.min(nodeW + 20, node.badge.length * 6.8 + 16))
                : 50;
              const badgeFontSize = node.badge && node.badge.length * 6.8 > badgeW ? "8.5" : "9.5";
              const nextBoxW = node.next
                ? Math.max(42, node.next.length * 7 + 16)
                : 42;
              const ptrCompartmentW = isLinkedList && nodeW >= 96 ? 20 : 0;
              const textCenterX = x + (nodeW - ptrCompartmentW) / 2;

              return (
                <g
                  key={node.id}
                  onMouseEnter={() => onHover(itemId)}
                  onMouseLeave={() => onHover(null)}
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
                  style={{
                    cursor: "pointer",
                    opacity: dimmed ? 0.36 : 1,
                    transition: "opacity 180ms ease",
                  }}
                >
                  {/* Stationary transparent hit zone so hover motion never shifts pointer target */}
                  <rect
                    x={x - 3}
                    y={y - 8}
                    width={nodeW + dx + 6}
                    height={nodeH + 16}
                    fill="transparent"
                    pointerEvents="all"
                  />
                  {node.badge && (
                    <g transform={`translate(${x + nodeW / 2}, ${y - 24})`}>
                      <rect
                        x={-badgeW / 2}
                        y="0"
                        width={badgeW}
                        height="17"
                        rx="4"
                        fill={node.state === "active" ? "#e2705a" : "#7cdbe4"}
                        stroke="var(--ink)"
                        strokeWidth="1.5"
                      />
                      <text
                        x="0"
                        y="11.5"
                        textAnchor="middle"
                        fill={node.state === "active" ? "#ffffff" : "#111111"}
                        fontSize={badgeFontSize}
                        fontWeight="900"
                        fontFamily="ui-monospace, monospace"
                      >
                        {node.badge}
                      </text>
                    </g>
                  )}

                  <g
                    pointerEvents="none"
                    className={node.state === "active" ? "learn-algo-float" : undefined}
                    filter={`url(#${shadowId})`}
                  >
                    <polygon
                      points={`${x},${y} ${x + dx},${y - dy} ${x + nodeW + dx},${y - dy} ${x + nodeW},${y}`}
                      fill={st.top}
                      stroke={isSel ? "#2645e8" : "var(--ink)"}
                      strokeWidth="2"
                      strokeLinejoin="round"
                    />
                    <polygon
                      points={`${x + nodeW},${y} ${x + nodeW + dx},${y - dy} ${x + nodeW + dx},${y + nodeH - dy} ${x + nodeW},${y + nodeH}`}
                      fill={`url(#${coralHatchId})`}
                      stroke={isSel ? "#2645e8" : "var(--ink)"}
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
                    {/* Pointer-dot compartment divider for Linked List nodes (Algo Lab style) */}
                    {ptrCompartmentW > 0 && (
                      <>
                        <line
                          x1={x + nodeW - ptrCompartmentW}
                          y1={y + 2}
                          x2={x + nodeW - ptrCompartmentW}
                          y2={y + nodeH - 2}
                          stroke="var(--ink)"
                          strokeWidth="1.5"
                          strokeDasharray="2 2"
                        />
                        <circle
                          cx={x + nodeW - ptrCompartmentW / 2}
                          cy={y + nodeH / 2}
                          r="3.2"
                          fill="#111111"
                        />
                      </>
                    )}
                  </g>

                  {/* Traversal Order Bead */}
                  {isLinkedList && (
                    <g transform={`translate(${x + 2}, ${y - 4})`} className="learn-algo-bead-pop">
                      <circle cx="0" cy="0" r="8" fill="#e2705a" stroke="var(--ink)" strokeWidth="1.5" />
                      <text
                        x="0"
                        y="3.5"
                        textAnchor="middle"
                        fill="#ffffff"
                        fontSize="8.5"
                        fontWeight="900"
                        fontFamily="ui-monospace, monospace"
                      >
                        {globalIdx + 1}
                      </text>
                    </g>
                  )}

                  <text
                    x={textCenterX}
                    y={lines.length > 1 ? y + 21 : y + 26}
                    textAnchor="middle"
                    fill={st.text}
                    fontSize={lines.length > 1 ? "11" : "12"}
                    fontWeight="900"
                    fontFamily="ui-monospace, monospace"
                  >
                    {lines.map((ln, lIdx) => (
                      <tspan key={lIdx} x={textCenterX} dy={lIdx === 0 ? 0 : 14}>
                        {ln}
                      </tspan>
                    ))}
                  </text>

                  {hasNextInRow && (
                    <line
                      x1={x + nodeW + dx - 1}
                      y1={y + nodeH / 2 - 2}
                      x2={x + nodeW + gap - 4}
                      y2={y + nodeH / 2 - 2}
                      stroke={node.state === "active" ? "#e2705a" : "var(--ink)"}
                      strokeWidth="2.5"
                      className={node.state === "active" ? "learn-flow-edge" : undefined}
                      markerEnd={`url(#${arrowId})`}
                    />
                  )}

                  {isLastOverall && node.next && (
                    <g transform={`translate(${x + nodeW + dx + 6}, ${y + (nodeH - 22) / 2})`}>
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
            })}
          </g>
        );
      })}
    </g>
  );
}

function renderBuckets(
  buckets: AlgoBucketItem[],
  startY: number,
  dotsId: string,
  shadowId: string,
  highlightedIds: Set<string>,
  hasFocus: boolean,
  onHover: (id: string | null) => void,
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
        const isSel = highlightedIds.has(itemId);
        const dimmed = hasFocus && !isSel;
        const keyStr = bucket.key;
        const valStr = String(bucket.val);
        const stackedInside =
          forceSingleCol && keyStr.length + valStr.length > 52;

        return (
          <g
            key={`${bucket.key}-${idx}`}
            onMouseEnter={() => onHover(itemId)}
            onMouseLeave={() => onHover(null)}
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
            style={{
              cursor: "pointer",
              opacity: dimmed ? 0.38 : 1,
              transition: "opacity 180ms ease",
            }}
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
  highlightedIds: Set<string>,
  hasFocus: boolean,
  onHover: (id: string | null) => void,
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
        const touchesFocused =
          highlightedIds.has(`graph-${edge.from}`) ||
          highlightedIds.has(`graph-${edge.to}`);

        return (
          <g
            key={`${edge.from}-${edge.to}-${idx}`}
            style={{
              opacity: hasFocus && !touchesFocused ? 0.25 : 1,
              transition: "opacity 180ms ease",
            }}
          >
            <line
              x1={x1}
              y1={y1}
              x2={x2}
              y2={y2}
              stroke={edge.active || touchesFocused ? "#e2705a" : "var(--ink-3)"}
              strokeWidth={edge.active || touchesFocused ? 3.5 : 2}
              className={edge.active || touchesFocused ? "learn-flow-edge" : undefined}
              markerEnd={`url(#${edge.active || touchesFocused ? activeArrowId : arrowId})`}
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
        const isSel = highlightedIds.has(itemId);
        const dimmed = hasFocus && !isSel;

        return (
          <g
            key={node.id}
            onMouseEnter={() => onHover(itemId)}
            onMouseLeave={() => onHover(null)}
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
            style={{
              cursor: "pointer",
              opacity: dimmed ? 0.36 : 1,
              transition: "opacity 180ms ease",
            }}
          >
            {/* Active Spotlight Halo */}
            {(node.state === "active" || isSel) && !isWide && (
              <circle
                cx={pt.cx}
                cy={pt.cy}
                r="29"
                fill="none"
                stroke={isSel ? "#2645e8" : "#e2705a"}
                strokeWidth="2.5"
                strokeDasharray="4 3"
                pointerEvents="none"
                className="learn-algo-spotlight"
              />
            )}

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
                  fill="#e2705a"
                  stroke="var(--ink)"
                  strokeWidth="1.5"
                />
                <text
                  x="0"
                  y="11"
                  textAnchor="middle"
                  fill="#ffffff"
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
  coralHatchId: string,
  shadowId: string,
  highlightedIds: Set<string>,
  hasFocus: boolean,
  onHover: (id: string | null) => void,
  onSelect: (id: string) => void
) {
  const cols = Math.max(1, matrix.colLabels.length);
  const maxRowLabelLen = Math.max(4, ...matrix.rowLabels.map((r) => String(r).length));
  const labelW = Math.max(76, Math.min(126, maxRowLabelLen * 7.2 + 16));
  const cellW = Math.min(58, Math.max(34, Math.floor((560 - labelW) / cols)));
  const cellH = 34;
  const gridW = cols * cellW;
  const startX = Math.max(18, (640 - (labelW + gridW)) / 2);
  const gridX = startX + labelW;
  const gridY = startY + 28;
  const gridH = matrix.rows.length * cellH;

  return (
    <g key="matrix-group">
      {/* Isometric DP Slab Platform */}
      <g filter={`url(#${shadowId})`}>
        <rect
          x={gridX - 8}
          y={gridY - 4}
          width={gridW + 16}
          height={gridH + 14}
          rx="6"
          fill="var(--paper)"
          stroke="var(--ink)"
          strokeWidth="2"
        />
        <polygon
          points={`${gridX + gridW + 8},${gridY - 4} ${gridX + gridW + 16},${gridY - 10} ${gridX + gridW + 16},${gridY + gridH + 4} ${gridX + gridW + 8},${gridY + gridH + 10}`}
          fill={`url(#${coralHatchId})`}
          stroke="var(--ink)"
          strokeWidth="1.5"
        />
        <rect
          x={gridX - 8}
          y={gridY + gridH + 6}
          width={gridW + 16}
          height="10"
          rx="2"
          fill="var(--ink)"
          fillOpacity="0.88"
        />
      </g>

      {matrix.colLabels.map((cl, cIdx) => (
        <text
          key={`col-${cIdx}`}
          x={gridX + cIdx * cellW + cellW / 2}
          y={gridY - 10}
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
              x={gridX - 16}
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
              const isSel = highlightedIds.has(cellId);
              const isNeighborFocus =
                highlightedIds.has(`mat-${rIdx + 1}-${cIdx}`) ||
                highlightedIds.has(`mat-${rIdx}-${cIdx + 1}`) ||
                highlightedIds.has(`mat-${rIdx + 1}-${cIdx + 1}`);
              const dimmed = hasFocus && !isSel && !isNeighborFocus;

              return (
                <g
                  key={`cell-${rIdx}-${cIdx}`}
                  onMouseEnter={() => onHover(cellId)}
                  onMouseLeave={() => onHover(null)}
                  onClick={() => onSelect(cellId)}
                  style={{
                    cursor: "pointer",
                    opacity: dimmed ? 0.38 : 1,
                    transition: "opacity 180ms ease",
                  }}
                >
                  <rect
                    x={x + 2}
                    y={y + 2}
                    width={cellW - 4}
                    height={cellH - 4}
                    rx="4"
                    fill={fill}
                    stroke={
                      isSel
                        ? "#2645e8"
                        : isNeighborFocus
                          ? "#e2705a"
                          : cell.state === "empty"
                            ? "#e2705a"
                            : "var(--ink)"
                    }
                    strokeWidth={
                      isSel
                        ? 3.2
                        : isNeighborFocus || cell.state === "active" || cell.state === "best"
                          ? 2.2
                          : 1.5
                    }
                    strokeDasharray={cell.state === "empty" ? "3 2" : undefined}
                    filter={cell.state !== "empty" ? `url(#${shadowId})` : undefined}
                    className="learn-smooth"
                  />
                  {cell.state === "active" && (
                    <rect
                      x={x + 2}
                      y={y + 2}
                      width={cellW - 4}
                      height={cellH - 4}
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

      {/* Dependency transition indicator lines into active or hovered DP cell */}
      {(() => {
        let targetR = -1;
        let targetC = -1;
        for (let r = 0; r < matrix.rows.length; r++) {
          for (let c = 0; c < (matrix.rows[r]?.length ?? 0); c++) {
            const id = `mat-${r}-${c}`;
            if (highlightedIds.has(id) || (targetR === -1 && matrix.rows[r]?.[c]?.state === "active")) {
              if (highlightedIds.has(id) || targetR === -1) {
                targetR = r;
                targetC = c;
              }
            }
          }
        }
        if (targetR <= 0 && targetC <= 0) return null;
        const cx = gridX + targetC * cellW + cellW / 2;
        const cy = gridY + targetR * cellH + cellH / 2;
        const sources: Array<[number, number]> = [];
        if (targetR > 0) sources.push([targetR - 1, targetC]);
        if (targetC > 0) sources.push([targetR, targetC - 1]);
        if (targetR > 0 && targetC > 0) sources.push([targetR - 1, targetC - 1]);

        return (
          <g pointerEvents="none">
            {sources.map(([sr, sc]) => {
              const sx = gridX + sc * cellW + cellW / 2;
              const sy = gridY + sr * cellH + cellH / 2;
              return (
                <line
                  key={`dep-${sr}-${sc}`}
                  x1={sx}
                  y1={sy}
                  x2={cx}
                  y2={cy}
                  stroke="#e2705a"
                  strokeWidth="2"
                  className="learn-flow-edge"
                />
              );
            })}
          </g>
        );
      })()}
    </g>
  );
}

function renderBits(
  bits: AlgoBitView,
  startY: number,
  shadowId: string,
  highlightedIds: Set<string>,
  onHover: (id: string | null) => void,
  onSelect: (id: string) => void
) {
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
  const isSel = highlightedIds.has("bits-0");

  return (
    <g
      key="bits-group"
      onMouseEnter={() => onHover("bits-0")}
      onMouseLeave={() => onHover(null)}
      onClick={() => onSelect("bits-0")}
      style={{ cursor: "pointer" }}
    >
      <rect
        x={320 - bitsHeaderW / 2}
        y={startY}
        width={bitsHeaderW}
        height="22"
        rx="4"
        fill={isSel ? "#2645e8" : "#7cdbe4"}
        stroke="var(--ink)"
        strokeWidth="1.5"
      />
      <text
        x="320"
        y={startY + 15}
        textAnchor="middle"
        fill={isSel ? "#ffffff" : "#111111"}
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
            fill="#e2705a"
            stroke="var(--ink)"
            strokeWidth="1.5"
          />
          <text
            x="59"
            y={rowBY + 19}
            textAnchor="middle"
            fill="#ffffff"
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
