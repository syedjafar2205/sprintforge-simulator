"use client";

import React, {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import {
  AlertTriangle,
  ArrowRight,
  Database,
  GitCommitHorizontal,
  Layers,
  LayoutGrid,
  Maximize2,
  Minimize2,
  Move,
  Table2,
  Terminal,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import type {
  SqlBTreeView,
  SqlPartitionBand,
  SqlTxEvent,
  SqlVisualLesson,
  SqlVisualTable,
} from "../../../domain/visual-syllabus/types";
import { Button, Label, Mark } from "../../jellykit/ui";
import {
  InteractiveFocusBar,
  LineCodeCard,
  StagePlaybackButton,
  StepTimelineBar,
  useStageFullscreen,
  type InteractiveItemSpec,
} from "./AlgoCanvasEngine";

export interface SqlCanvasEngineProps {
  lesson: SqlVisualLesson;
  stepIdx: number;
  onStepChange: (idx: number) => void;
  autoplay: boolean;
  playCompleted?: boolean;
  onToggleAutoplay: () => void;
  onReplay: () => void;
  replayNonce?: number;
  onOpenSqlSandbox: (sql: string) => void;
}

interface ComputedConnectorPath {
  key: string;
  d: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  mx: number;
  my: number;
  matched: boolean;
}

const TABLE_ACCENTS: Record<
  NonNullable<SqlVisualTable["legendColor"]>,
  { dot: string; rowBg: string; border: string }
> = {
  yellow: {
    dot: "bg-[var(--yellow)]",
    rowBg: "bg-[var(--yellow)]/75 text-[#111]",
    border: "border-[var(--yellow)]",
  },
  cyan: {
    dot: "bg-[var(--cyan)]",
    rowBg: "bg-[var(--cyan)]/70 text-[#111]",
    border: "border-[var(--cyan)]",
  },
  acid: {
    dot: "bg-[var(--acid)]",
    rowBg: "bg-[var(--acid)]/75 text-[#111]",
    border: "border-[var(--acid)]",
  },
};

const BAND_STYLES: Record<
  SqlPartitionBand["color"],
  { bg: string; badge: string }
> = {
  yellow: { bg: "bg-[var(--yellow)]/20", badge: "yellow" },
  cyan: { bg: "bg-[var(--cyan)]/20", badge: "cyan" },
  mint: { bg: "bg-[var(--mint)]/20", badge: "mint" },
  lavender: { bg: "bg-[var(--lavender)]/20", badge: "lavender" },
};

/**
 * Interactive Pan & Zoom SQL Cause-and-Effect Studio:
 * Database (with SVG Bezier join connectors) -> Query Result -> Real App Preview,
 * plus Partition Bands, B-Tree Index SVG, and Transaction Timelines.
 */
export function SqlCanvasEngine({
  lesson,
  stepIdx,
  onStepChange,
  autoplay,
  playCompleted = false,
  onToggleAutoplay,
  replayNonce = 0,
  onOpenSqlSandbox,
}: SqlCanvasEngineProps) {
  const [selectedItemId, setSelectedItemId] = useState<string | null>(null);
  const { stageWrapperRef, isFullscreen, toggleFullscreen } = useStageFullscreen();

  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const dragOriginRef = useRef<{
    startX: number;
    startY: number;
    panX: number;
    panY: number;
  } | null>(null);

  const viewportRef = useRef<HTMLDivElement | null>(null);
  const contentRef = useRef<HTMLDivElement | null>(null);
  const dbZoneRef = useRef<HTMLDivElement | null>(null);
  const rowRefs = useRef<Record<string, HTMLTableRowElement | null>>({});
  const [connectorPaths, setConnectorPaths] = useState<ComputedConnectorPath[]>([]);

  const clampPan = useCallback((nextX: number, nextY: number, z: number) => {
    const vp = viewportRef.current;
    const ct = contentRef.current;
    if (!vp || !ct) {
      return {
        x: Math.max(-48, Math.min(48, nextX)),
        y: Math.max(-48, Math.min(48, nextY)),
      };
    }
    const vpW = vp.clientWidth;
    const vpH = vp.clientHeight;
    const scaledW = ct.scrollWidth * z;
    const scaledH = ct.scrollHeight * z;
    const minX = Math.min(-24, vpW - scaledW - 24);
    const maxX = 24;
    const minY = Math.min(-24, vpH - scaledH - 24);
    const maxY = 24;
    return {
      x: Math.max(minX, Math.min(maxX, nextX)),
      y: Math.max(minY, Math.min(maxY, nextY)),
    };
  }, []);

  const total = lesson.steps.length;
  const clamped = Math.max(0, Math.min(stepIdx, Math.max(0, total - 1)));
  const cur = lesson.steps[clamped];

  const fitCanvas = useCallback(() => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  }, []);

  useEffect(() => {
    fitCanvas();
    setSelectedItemId(null);
  }, [lesson.id, fitCanvas]);

  useEffect(() => {
    setSelectedItemId(null);
  }, [clamped]);

  // 'F' shortcut fits the SQL canvas
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName;
      if (
        tag === "INPUT" ||
        tag === "TEXTAREA" ||
        tag === "SELECT" ||
        target?.isContentEditable
      ) {
        return;
      }
      if ((e.key === "f" || e.key === "F") && !e.ctrlKey && !e.metaKey) {
        e.preventDefault();
        fitCanvas();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [fitCanvas]);

  const measureConnectors = useCallback(() => {
    const zoneEl = dbZoneRef.current;
    const list = cur?.connectors;
    if (!zoneEl || !list || list.length === 0) {
      setConnectorPaths([]);
      return;
    }

    const zoneRect = zoneEl.getBoundingClientRect();
    const scale = zoom || 1;
    const nextPaths: ComputedConnectorPath[] = [];

    list.forEach((conn, idx) => {
      const fromEl = rowRefs.current[`${conn.fromTable}-${conn.fromRow}`];
      const toEl = rowRefs.current[`${conn.toTable}-${conn.toRow}`];
      if (!fromEl || !toEl) return;

      const fRect = fromEl.getBoundingClientRect();
      const tRect = toEl.getBoundingClientRect();

      const fLeft = (fRect.left - zoneRect.left) / scale;
      const fRight = (fRect.right - zoneRect.left) / scale;
      const fMidY = (fRect.top + fRect.height / 2 - zoneRect.top) / scale;

      const tLeft = (tRect.left - zoneRect.left) / scale;
      const tRight = (tRect.right - zoneRect.left) / scale;
      const tMidY = (tRect.top + tRect.height / 2 - zoneRect.top) / scale;

      let x1 = fRight;
      const y1 = fMidY;
      let x2 = tLeft;
      const y2 = tMidY;
      let d = "";

      if (fRight <= tLeft + 10) {
        const dx = Math.max(28, (tLeft - fRight) * 0.5);
        d = `M ${x1} ${y1} C ${x1 + dx} ${y1}, ${x2 - dx} ${y2}, ${x2} ${y2}`;
      } else if (tRight <= fLeft + 10) {
        x1 = fLeft;
        x2 = tRight;
        const dx = Math.max(28, (fLeft - tRight) * 0.5);
        d = `M ${x1} ${y1} C ${x1 - dx} ${y1}, ${x2 + dx} ${y2}, ${x2} ${y2}`;
      } else {
        // Vertically stacked tables (e.g. mobile 375px): arc neatly along right side
        x1 = fRight - 4;
        x2 = tRight - 4;
        const ctrlX = Math.max(x1, x2) + 28;
        d = `M ${x1} ${y1} C ${ctrlX} ${y1}, ${ctrlX} ${y2}, ${x2} ${y2}`;
      }

      nextPaths.push({
        key: `${conn.fromTable}-${conn.fromRow}-${conn.toTable}-${conn.toRow}-${idx}`,
        d,
        x1,
        y1,
        x2,
        y2,
        mx: (x1 + x2) / 2,
        my: (y1 + y2) / 2,
        matched: conn.matched !== false,
      });
    });

    setConnectorPaths(nextPaths);
  }, [cur, zoom]);

  useLayoutEffect(() => {
    measureConnectors();
    const zoneEl = dbZoneRef.current;
    if (!zoneEl || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => measureConnectors());
    ro.observe(zoneEl);
    return () => ro.disconnect();
  }, [measureConnectors, clamped, lesson.id, isFullscreen]);

  if (!cur) return null;

  const tagColor =
    cur.tag === "WATCH OUT"
      ? "coral"
      : cur.tag === "QUERY"
        ? "acid"
        : cur.tag === "PATTERN"
          ? "cyan"
          : "yellow";

  function handlePointerDown(e: React.PointerEvent<HTMLDivElement>) {
    const target = e.target as HTMLElement;
    if (target.closest("button, a, input, select, [data-interactive], tbody tr")) return;
    setDragging(true);
    dragOriginRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      panX: pan.x,
      panY: pan.y,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  }

  function handlePointerMove(e: React.PointerEvent<HTMLDivElement>) {
    if (!dragging || !dragOriginRef.current) return;
    const nextX = dragOriginRef.current.panX + (e.clientX - dragOriginRef.current.startX);
    const nextY = dragOriginRef.current.panY + (e.clientY - dragOriginRef.current.startY);
    setPan(clampPan(nextX, nextY, zoom));
  }

  function handlePointerUp(e: React.PointerEvent<HTMLDivElement>) {
    if (!dragging) return;
    setDragging(false);
    dragOriginRef.current = null;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore if already released
    }
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
      {/* Left 7 Columns: Pan & Zoom 3-Zone SQL Canvas + Bottom Step Bar */}
      <div className="lg:col-span-7 min-w-0 space-y-3">
        <div
          ref={stageWrapperRef}
          className={
            isFullscreen
              ? "fixed inset-0 z-50 flex flex-col bg-[var(--paper)] p-4 sm:p-6 overflow-auto"
              : "rounded-[var(--r)] border-2 border-[var(--ink)] bg-[var(--surface)] shadow-[var(--sh)] overflow-hidden"
          }
        >
          {/* Canvas Controls Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-[var(--ink)] bg-[var(--paper-2)] px-3 py-2">
            <div className="flex flex-wrap items-center gap-1.5 min-w-0">
              <Mark color="mint" className="!text-[10px]">
                Data Flow: DB &rarr; Result &rarr; App
              </Mark>
              <span className="hidden sm:inline-flex items-center gap-1 font-mono text-[10px] font-bold text-[var(--ink-3)]">
                <Move className="h-3 w-3" /> Drag to pan
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-1">
              <Button
                type="button"
                size="sm"
                onClick={() => {
                  const nextZ = Math.max(0.7, Number((zoom - 0.15).toFixed(2)));
                  setZoom(nextZ);
                  setPan((prev) => clampPan(prev.x, prev.y, nextZ));
                }}
                aria-label="Zoom out"
                className="!h-7 !px-2 !text-[11px]"
              >
                <ZoomOut className="h-3 w-3" />
              </Button>
              <Button
                type="button"
                size="sm"
                onClick={fitCanvas}
                title="Fit canvas (F)"
                className="!h-7 !px-2 !text-[11px] font-mono"
              >
                Fit (F) · {Math.round(zoom * 100)}%
              </Button>
              <Button
                type="button"
                size="sm"
                onClick={() => {
                  const nextZ = Math.min(1.65, Number((zoom + 0.15).toFixed(2)));
                  setZoom(nextZ);
                  setPan((prev) => clampPan(prev.x, prev.y, nextZ));
                }}
                aria-label="Zoom in"
                className="!h-7 !px-2 !text-[11px]"
              >
                <ZoomIn className="h-3 w-3" />
              </Button>
              <StagePlaybackButton
                playing={autoplay}
                playCompleted={playCompleted}
                onPlayAction={onToggleAutoplay}
              />
              <Button
                type="button"
                size="sm"
                onClick={toggleFullscreen}
                aria-label={isFullscreen ? "Exit fullscreen" : "Enter fullscreen"}
                className="!h-7 !px-2 !text-[11px]"
              >
                {isFullscreen ? (
                  <Minimize2 className="h-3 w-3" />
                ) : (
                  <Maximize2 className="h-3 w-3" />
                )}
              </Button>
            </div>
          </div>

          {/* Interactive Pan & Zoom Viewport */}
          <div
            ref={viewportRef}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            onDoubleClick={fitCanvas}
            className={`relative overflow-hidden bg-[var(--paper)] p-3 sm:p-4 select-none touch-pan-y ${
              dragging ? "cursor-grabbing" : "cursor-grab"
            }`}
            style={{
              backgroundImage:
                "radial-gradient(var(--line-soft) 1.2px, transparent 1.2px)",
              backgroundSize: "16px 16px",
            }}
          >
            <div
              ref={contentRef}
              key={`${lesson.id}-${replayNonce}`}
              style={{
                transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
                transformOrigin: "top left",
              }}
              className="w-full min-w-0 space-y-3 learn-smooth"
            >
              {/* Specialized Mode Views (Partition Bands / B-Tree / Transactions) */}
              {(lesson.visualMode === "partition_bands" ||
                (cur.partitionBands && cur.partitionBands.length > 0)) &&
                cur.partitionBands &&
                cur.partitionBands.length > 0 && (
                  <PartitionBandsView bands={cur.partitionBands} />
                )}

              {(lesson.visualMode === "btree_index" || Boolean(cur.btree)) &&
                cur.btree && <BTreeDiagramView btree={cur.btree} />}

              {(lesson.visualMode === "schema_tx" ||
                (cur.txEvents && cur.txEvents.length > 0)) &&
                cur.txEvents &&
                cur.txEvents.length > 0 && (
                  <TxTimelineView events={cur.txEvents} />
                )}

              {/* Zone 1: DATABASE (Warm Amber Blueprint Texture) */}
              <div className="rounded-[var(--r-sm)] border-2 border-[var(--ink)] tex-zone-db p-3 shadow-[var(--sh-sm)] space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-[var(--r-sm)] border-2 border-[var(--ink)] bg-[var(--yellow)] text-[#111] px-2 py-0.5 font-mono text-[10px] font-black uppercase tracking-wider">
                    <Database className="h-3.5 w-3.5" />
                    1. DATABASE · Stored Tables
                  </span>
                  {cur.connectors && cur.connectors.length > 0 && (
                    <div className="flex items-center gap-2 text-[10px] font-mono font-bold text-[var(--ink-2)]">
                      <span className="inline-flex items-center gap-1">
                        <span className="inline-block h-1.5 w-4 rounded bg-[var(--success)]" />
                        Match
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <span className="inline-block h-1.5 w-4 rounded border border-dashed border-[var(--danger)]" />
                        No Match
                      </span>
                    </div>
                  )}
                </div>

                <div
                  ref={dbZoneRef}
                  className={`relative grid gap-3 sm:gap-5 ${
                    cur.tables.length >= 2
                      ? "grid-cols-1 sm:grid-cols-2"
                      : "grid-cols-1"
                  }`}
                >
                  {cur.tables.map((tbl, tIdx) => {
                    const accent =
                      TABLE_ACCENTS[tbl.legendColor ?? "yellow"];
                    return (
                      <div
                        key={`${tbl.name}-${tIdx}`}
                        className="relative z-10 min-w-0 rounded-[var(--r-sm)] border-2 border-[var(--ink)] bg-[var(--paper-2)] overflow-hidden"
                      >
                        <div className="flex items-center justify-between gap-1.5 bg-[var(--ink)] text-[var(--paper)] px-2.5 py-1">
                          <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-black truncate">
                            <span
                              className={`h-2.5 w-2.5 rounded-full border border-black shrink-0 ${accent.dot}`}
                            />
                            {tbl.name}
                          </span>
                          <span className="font-mono text-[9px] opacity-75 shrink-0">
                            {tbl.rows.length} rows
                          </span>
                        </div>
                        <div className="overflow-x-auto">
                          <table className="w-full text-[10.5px] font-mono">
                            <thead>
                              <tr className="border-b border-[var(--line-mid)] bg-[var(--surface)] text-[var(--ink-2)]">
                                {tbl.cols.map((col) => (
                                  <th
                                    key={col}
                                    className="px-2 py-1 text-left font-black whitespace-nowrap"
                                  >
                                    {col}
                                  </th>
                                ))}
                              </tr>
                            </thead>
                            <tbody>
                              {tbl.rows.map((row, rIdx) => {
                                const isHighlighted =
                                  tbl.highlightRows?.includes(rIdx) ?? false;
                                const rowId = `db-${tIdx}-${rIdx}`;
                                const isSel = selectedItemId === rowId;
                                return (
                                  <tr
                                    key={`${tbl.name}-r-${rIdx}`}
                                    ref={(el) => {
                                      rowRefs.current[`${tIdx}-${rIdx}`] = el;
                                    }}
                                    data-interactive="true"
                                    tabIndex={0}
                                    onClick={() =>
                                      setSelectedItemId((p) => (p === rowId ? null : rowId))
                                    }
                                    onKeyDown={(e) => {
                                      if (e.key === "Enter" || e.key === " ") {
                                        e.preventDefault();
                                        setSelectedItemId((p) => (p === rowId ? null : rowId));
                                      }
                                    }}
                                    style={{ cursor: "pointer" }}
                                    className={
                                      isSel
                                        ? "bg-[#2645e8]/20 ring-2 ring-inset ring-[#2645e8] font-extrabold text-[var(--ink)]"
                                        : isHighlighted
                                          ? `${accent.rowBg} font-extrabold learn-row-flash hover:brightness-95`
                                          : "border-t border-[var(--line-soft)] text-[var(--ink)] hover:bg-[var(--yellow)]/30 learn-smooth"
                                    }
                                  >
                                    {row.map((cell, cIdx) => (
                                      <td
                                        key={cIdx}
                                        className="px-2 py-1 whitespace-nowrap"
                                      >
                                        {cell}
                                      </td>
                                    ))}
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    );
                  })}

                  {/* SVG Bezier Join Connector Overlay */}
                  {connectorPaths.length > 0 && (
                    <svg
                      className="pointer-events-none absolute inset-0 z-20 h-full w-full overflow-visible"
                      aria-hidden="true"
                    >
                      {connectorPaths.map((p) => (
                        <g key={p.key}>
                          <path
                            d={p.d}
                            fill="none"
                            stroke={p.matched ? "var(--success)" : "var(--danger)"}
                            strokeWidth="2.5"
                            className={p.matched ? "learn-smooth" : "learn-flow-edge"}
                          />
                          <circle
                            cx={p.x1}
                            cy={p.y1}
                            r="3.5"
                            fill={p.matched ? "var(--acid)" : "var(--coral)"}
                            stroke="var(--ink)"
                            strokeWidth="1.5"
                          />
                          <circle
                            cx={p.x2}
                            cy={p.y2}
                            r="3.5"
                            fill={p.matched ? "var(--acid)" : "var(--coral)"}
                            stroke="var(--ink)"
                            strokeWidth="1.5"
                          />
                        </g>
                      ))}
                    </svg>
                  )}
                </div>
              </div>

              {/* Visual Data-Flow Connector Strip */}
              <div className="flex flex-wrap items-center justify-center gap-2 text-[10px] font-mono font-black text-[var(--ink-2)]">
                <button
                  type="button"
                  onClick={() => setSelectedItemId((p) => (p === "zone-db" ? null : "zone-db"))}
                  className={`rounded-full border border-[var(--ink)] bg-[var(--yellow)] text-[#111] px-2 py-0.5 cursor-pointer transition-all ${
                    selectedItemId === "zone-db" ? "ring-2 ring-[#2645e8]" : ""
                  }`}
                >
                  1. Stored DB
                </button>
                <span>&rarr; filters into &rarr;</span>
                <button
                  type="button"
                  onClick={() => setSelectedItemId((p) => (p === "zone-res" ? null : "zone-res"))}
                  className={`rounded-full border border-[var(--ink)] bg-[var(--acid)] text-[#111] px-2 py-0.5 cursor-pointer transition-all ${
                    selectedItemId === "zone-res" ? "ring-2 ring-[#2645e8]" : ""
                  }`}
                >
                  2. Query Result
                </button>
                <span>&rarr; updates &rarr;</span>
                <button
                  type="button"
                  onClick={() => setSelectedItemId((p) => (p === "zone-app" ? null : "zone-app"))}
                  className={`rounded-full border border-[var(--ink)] bg-[var(--cyan)] text-[#111] px-2 py-0.5 cursor-pointer transition-all ${
                    selectedItemId === "zone-app" ? "ring-2 ring-[#2645e8]" : ""
                  }`}
                >
                  3. App Screen
                </button>
              </div>

              {/* Zone 2 & Zone 3 Pipeline */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 items-stretch">
                {/* Zone 2: QUERY RESULT (Fresh Mint Dot-Matrix Texture) */}
                <div className="min-w-0 rounded-[var(--r-sm)] border-2 border-[var(--ink)] tex-zone-result p-3 shadow-[var(--sh-sm)] space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 rounded-[var(--r-sm)] border-2 border-[var(--ink)] bg-[var(--acid)] text-[#111] px-2 py-0.5 font-mono text-[10px] font-black uppercase tracking-wider">
                      <Table2 className="h-3.5 w-3.5" />
                      2. QUERY RESULT
                    </span>
                    {!cur.errorMsg && (
                      <Mark color="acid" className="!text-[9px]">
                        {cur.resultRows.length} rows
                      </Mark>
                    )}
                  </div>

                  {cur.errorMsg ? (
                    <div className="rounded-[var(--r-sm)] border-2 border-[var(--ink)] bg-[var(--coral)] text-[#111] p-2.5 text-xs font-mono font-bold flex items-start gap-2">
                      <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                      <span>{cur.errorMsg}</span>
                    </div>
                  ) : (
                    <div className="rounded-[var(--r-sm)] border border-[var(--line-mid)] bg-[var(--paper-2)] overflow-x-auto">
                      <table className="w-full text-[10.5px] font-mono">
                        <thead>
                          <tr className="border-b border-[var(--line-mid)] bg-[var(--surface)]">
                            {cur.resultCols.map((c) => (
                              <th
                                key={c}
                                className="px-2 py-1 text-left font-black whitespace-nowrap"
                              >
                                {c}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {cur.resultRows.length === 0 ? (
                            <tr>
                              <td
                                colSpan={Math.max(1, cur.resultCols.length)}
                                className="px-2 py-2 text-center text-[var(--ink-3)]"
                              >
                                (0 rows returned)
                              </td>
                            </tr>
                          ) : (
                            cur.resultRows.map((row, rIdx) => {
                              const resId = `res-${rIdx}`;
                              const isSel = selectedItemId === resId;
                              return (
                                <tr
                                  key={rIdx}
                                  data-interactive="true"
                                  tabIndex={0}
                                  onClick={() =>
                                    setSelectedItemId((p) => (p === resId ? null : resId))
                                  }
                                  onKeyDown={(e) => {
                                    if (e.key === "Enter" || e.key === " ") {
                                      e.preventDefault();
                                      setSelectedItemId((p) => (p === resId ? null : resId));
                                    }
                                  }}
                                  style={{ cursor: "pointer" }}
                                  className={
                                    isSel
                                      ? "bg-[#2645e8]/20 ring-2 ring-inset ring-[#2645e8] font-extrabold"
                                      : "border-t border-[var(--line-soft)] bg-[var(--acid)]/20 hover:bg-[var(--acid)]/45 font-bold"
                                  }
                                >
                                  {row.map((cell, cIdx) => (
                                    <td
                                      key={cIdx}
                                      className="px-2 py-1 whitespace-nowrap"
                                    >
                                      {cell}
                                    </td>
                                  ))}
                                </tr>
                              );
                            })
                          )}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>

                {/* Zone 3: APP PREVIEW (Sky-Blue UI Grid Texture) */}
                <div className="min-w-0 rounded-[var(--r-sm)] border-2 border-[var(--ink)] tex-zone-app p-3 shadow-[var(--sh-sm)] flex flex-col justify-between gap-2">
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-1.5">
                      <span className="inline-flex items-center gap-1.5 rounded-[var(--r-sm)] border-2 border-[var(--ink)] bg-[var(--cyan)] text-[#111] px-2 py-0.5 font-mono text-[10px] font-black uppercase tracking-wider">
                        <LayoutGrid className="h-3.5 w-3.5" />
                        3. APP SCREEN
                      </span>
                      <Mark
                        color={
                          cur.appImpact.severity === "error"
                            ? "coral"
                            : cur.appImpact.severity === "warn"
                              ? "yellow"
                              : "acid"
                        }
                        className="!text-[9px]"
                      >
                        {cur.appImpact.badge}
                      </Mark>
                    </div>

                    <div className="rounded-[var(--r-sm)] border-2 border-[var(--ink)] bg-[var(--surface)] overflow-hidden space-y-1.5">
                      <div className="flex items-center gap-1.5 border-b border-[var(--line-mid)] bg-[var(--paper-2)] px-2.5 py-1">
                        <span className="h-2 w-2 rounded-full bg-[#fa9387] border border-black" />
                        <span className="h-2 w-2 rounded-full bg-[#fadd7c] border border-black" />
                        <span className="h-2 w-2 rounded-full bg-[#c9f07a] border border-black" />
                        <p className="ml-1 font-mono text-[10px] font-black text-[var(--ink-2)] truncate">
                          {lesson.appTitle}
                        </p>
                      </div>
                      <ul className="space-y-1 px-2.5 pb-2.5">
                        {cur.appImpact.previewItems.map((item, iIdx) => {
                          const appId = `app-${iIdx}`;
                          const isSel = selectedItemId === appId;
                          return (
                            <li key={`${item}-${iIdx}`}>
                              <button
                                type="button"
                                onClick={() =>
                                  setSelectedItemId((p) => (p === appId ? null : appId))
                                }
                                className={`w-full text-left rounded border px-2 py-1 text-[11px] font-bold break-words transition-all cursor-pointer ${
                                  isSel
                                    ? "border-[#2645e8] bg-[#2645e8]/15 ring-1 ring-[#2645e8] text-[var(--ink)]"
                                    : "border-[var(--line-soft)] bg-[var(--surface)] hover:border-[var(--ink)] text-[var(--ink)]"
                                }`}
                              >
                                {item}
                              </button>
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                  </div>
                  <p className="text-[11px] font-semibold text-[var(--ink-2)] leading-snug">
                    {cur.appImpact.detail}
                  </p>
                </div>
              </div>
            </div>
          </div>

          <InteractiveFocusBar
            items={(() => {
              const items: InteractiveItemSpec[] = [
                {
                  id: "zone-db",
                  badge: "DB Tables",
                  title: "1. DATABASE · Stored Tables",
                  detail: `All raw rows currently saved on disk (${cur.tables.map((t) => `${t.name} (${t.rows.length})`).join(", ")}).`,
                },
                {
                  id: "zone-res",
                  badge: "Query Result",
                  title: "2. QUERY RESULT",
                  detail: `Rows returned after SQL ran (${cur.resultRows.length} rows).`,
                },
                {
                  id: "zone-app",
                  badge: "App Screen",
                  title: "3. APP SCREEN",
                  detail: cur.appImpact.detail,
                },
              ];
              cur.tables.forEach((tbl, tIdx) => {
                tbl.rows.forEach((r, rIdx) => {
                  const kept = tbl.highlightRows?.includes(rIdx) ?? true;
                  items.push({
                    id: `db-${tIdx}-${rIdx}`,
                    badge: `${tbl.name} #${rIdx + 1}`,
                    title: `${tbl.name}: ${tbl.cols.map((c, ci) => `${c}=${r[ci] ?? ""}`).join(", ")}`,
                    detail: kept
                      ? "This stored database row matches the query conditions cleanly."
                      : "This stored row was skipped / filtered out by the SQL rule on this step.",
                  });
                });
              });
              cur.resultRows.forEach((r, rIdx) => {
                items.push({
                  id: `res-${rIdx}`,
                  badge: `Result #${rIdx + 1}`,
                  title: `Output Row ${rIdx + 1}: ${cur.resultCols.map((c, ci) => `${c}=${r[ci] ?? ""}`).join(" | ")}`,
                  detail: "Returned cleanly from the database to your backend & app screen.",
                });
              });
              cur.appImpact.previewItems.forEach((txt, iIdx) => {
                items.push({
                  id: `app-${iIdx}`,
                  badge: `UI #${iIdx + 1}`,
                  title: `App UI Card: ${txt}`,
                  detail: `Rendered on ${lesson.appTitle} directly from your Query Result.`,
                });
              });
              return items;
            })()}
            selectedId={selectedItemId}
            onSelectId={setSelectedItemId}
            promptText="Click any DB row, Query Result row, or App card above to inspect how they connect"
          />
        </div>

        {/* Bottom Step Bar */}
        <StepTimelineBar
          steps={lesson.steps}
          stepIdx={clamped}
          onStepChange={onStepChange}
        />
      </div>

      {/* Right 5 Columns: Narrative + Result Set + SQL Syntax & Live Runner */}
      <div className="lg:col-span-5 min-w-0 space-y-3">
        {/* Step Narrative Card */}
        <div className="rounded-[var(--r)] border-2 border-[var(--ink)] bg-[var(--surface)] p-4 shadow-[var(--sh)] space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Mark color={tagColor} className="!text-[10px]">
              STEP {clamped + 1} / {total} · {cur.tag}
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
              <Button
                type="button"
                size="sm"
                variant="primary"
                onClick={() => onStepChange(Math.min(total - 1, clamped + 1))}
                disabled={clamped >= total - 1}
              >
                Next &rarr;
              </Button>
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

          {cur.callout && (
            <div className="rounded-[var(--r-sm)] border-2 border-[var(--ink)] bg-[var(--yellow)] text-[#111] px-3 py-2 text-xs font-bold leading-snug">
              {cur.callout}
            </div>
          )}
        </div>

        {/* Result Set Card */}
        <div className="rounded-[var(--r)] border-2 border-[var(--ink)] bg-[var(--surface)] p-3.5 shadow-[var(--sh-sm)] space-y-2">
          <div className="flex items-center justify-between gap-2">
            <Label className="!text-[11px] flex items-center gap-1.5">
              <Table2 className="h-3.5 w-3.5" />
              Result Set
            </Label>
            <Mark color={cur.errorMsg ? "coral" : "acid"} className="!text-[9px]">
              {cur.errorMsg ? "Query Error" : `${cur.resultRows.length} row(s)`}
            </Mark>
          </div>

          {cur.errorMsg ? (
            <p className="rounded-[var(--r-sm)] border border-[var(--ink)] bg-[var(--coral)]/30 px-2.5 py-2 font-mono text-[11px] font-bold text-[var(--ink)]">
              {cur.errorMsg}
            </p>
          ) : (
            <div className="rounded-[var(--r-sm)] border border-[var(--line-mid)] bg-[var(--paper-2)] overflow-x-auto max-h-40">
              <table className="w-full text-[11px] font-mono">
                <thead>
                  <tr className="border-b border-[var(--line-mid)] bg-[var(--surface)]">
                    {cur.resultCols.map((c) => (
                      <th key={c} className="px-2 py-1 text-left font-black whitespace-nowrap">
                        {c}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {cur.resultRows.map((row, idx) => (
                    <tr key={idx} className="border-t border-[var(--line-soft)]">
                      {row.map((val, cIdx) => (
                        <td key={cIdx} className="px-2 py-1 whitespace-nowrap">
                          {val}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* SQL Syntax Card with Runs As Pills & Live Sandbox Launch */}
        <LineCodeCard
          langLabel="PostgreSQL / SQL"
          code={cur.sql}
          footer={
            <div className="space-y-2.5">
              <div className="space-y-1">
                <span className="font-mono text-[10px] font-black uppercase tracking-wide text-[var(--ink-3)]">
                  Runs As (Logical Execution Order):
                </span>
                <div className="flex flex-wrap items-center gap-1">
                  {cur.runsAs.map((clause, idx) => (
                    <React.Fragment key={`${clause}-${idx}`}>
                      <span className="rounded-[var(--r-sm)] border border-[var(--ink)] bg-[var(--surface)] px-1.5 py-0.5 font-mono text-[10px] font-black text-[var(--ink)]">
                        {clause}
                      </span>
                      {idx < cur.runsAs.length - 1 && (
                        <ArrowRight className="h-3 w-3 text-[var(--ink-3)] shrink-0" />
                      )}
                    </React.Fragment>
                  ))}
                </div>
              </div>

              <div className="flex justify-end">
                <Button
                  type="button"
                  size="sm"
                  variant="accent"
                  accentColor="mint"
                  onClick={() => onOpenSqlSandbox(lesson.sandboxSql || cur.sql)}
                >
                  <Terminal className="h-3.5 w-3.5" />
                  Run SQL Live &rarr;
                </Button>
              </div>
            </div>
          }
        />
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Specialized SQL Views: Partition Bands, B-Tree Index SVG, Tx Timeline      */
/* -------------------------------------------------------------------------- */

function PartitionBandsView({ bands }: { bands: SqlPartitionBand[] }) {
  return (
    <div className="rounded-[var(--r-sm)] border-2 border-[var(--ink)] bg-[var(--surface)] p-3 shadow-[var(--sh-sm)] space-y-2">
      <div className="flex items-center gap-1.5">
        <Layers className="h-3.5 w-3.5 text-[var(--accent)]" />
        <span className="font-mono text-[10px] font-black uppercase tracking-wider">
          Window / Group Partition Bands
        </span>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        {bands.map((band, idx) => {
          const st = BAND_STYLES[band.color];
          return (
            <div
              key={`${band.groupLabel}-${idx}`}
              className={`rounded-[var(--r-sm)] border-2 border-dashed border-[var(--ink)] ${st.bg} p-2.5 space-y-1.5`}
            >
              <Mark color={st.badge} className="!text-[10px]">
                {band.groupLabel}
              </Mark>
              <div className="space-y-1">
                {band.rows.map((r, rIdx) => (
                  <div
                    key={rIdx}
                    className="rounded border border-[var(--ink)] bg-[var(--surface)] px-2 py-1 font-mono text-[10.5px] font-bold text-[var(--ink)] flex flex-wrap gap-x-2"
                  >
                    {r.map((cell, cIdx) => (
                      <span key={cIdx}>{cell}</span>
                    ))}
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function BTreeDiagramView({ btree }: { btree: SqlBTreeView }) {
  const internalCount = Math.max(1, btree.internals.length);
  const leafCount = Math.max(1, btree.leaves.length);

  return (
    <div className="rounded-[var(--r-sm)] border-2 border-[var(--ink)] bg-[var(--surface)] p-3 shadow-[var(--sh-sm)] space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-mono text-[10px] font-black uppercase tracking-wider text-[var(--ink)]">
          B-Tree Index Traversal · {btree.indexName}
        </span>
        <div className="flex flex-wrap items-center gap-1.5">
          <Mark color="acid" className="!text-[10px]">
            Nodes Read: {btree.nodesRead}
          </Mark>
          <Mark color="cyan" className="!text-[10px]">
            At 1M Rows: ~{btree.scaleNodesAt1M.toLocaleString()} reads
          </Mark>
        </div>
      </div>

      <svg
        viewBox="0 0 640 215"
        className="w-full h-auto block rounded-[var(--r-sm)] border border-[var(--line-mid)] bg-[var(--paper-2)]"
        role="img"
        aria-label={`B-tree diagram for ${btree.indexName}`}
      >
        {/* Root -> Internals Connectors */}
        {btree.internals.map((node, idx) => {
          const ix = ((idx + 0.5) / internalCount) * 580 + 30;
          return (
            <line
              key={`r-i-${idx}`}
              x1="320"
              y1="44"
              x2={ix}
              y2="92"
              stroke={node.active ? "#d4291b" : "var(--ink-3)"}
              strokeWidth={node.active ? 2.5 : 1.5}
              strokeDasharray={node.active ? undefined : "4 3"}
            />
          );
        })}

        {/* Internals -> Leaves Connectors */}
        {btree.leaves.map((leaf, lIdx) => {
          const lx = ((lIdx + 0.5) / leafCount) * 600 + 20;
          const parentIdx = Math.min(
            internalCount - 1,
            Math.floor((lIdx / leafCount) * internalCount)
          );
          const ix = ((parentIdx + 0.5) / internalCount) * 580 + 30;
          return (
            <line
              key={`i-l-${lIdx}`}
              x1={ix}
              y1="126"
              x2={lx}
              y2="164"
              stroke={leaf.active ? "#12804a" : "var(--ink-3)"}
              strokeWidth={leaf.active ? 2.5 : 1.5}
              strokeDasharray={leaf.active ? undefined : "4 3"}
            />
          );
        })}

        {/* Root Node */}
        <g transform="translate(230, 12)">
          <rect
            width="180"
            height="32"
            rx="5"
            fill="#fadd7c"
            stroke="var(--ink)"
            strokeWidth="2"
          />
          <text
            x="90"
            y="20"
            textAnchor="middle"
            fill="#111111"
            fontSize="11"
            fontWeight="900"
            fontFamily="ui-monospace, monospace"
          >
            ROOT: {btree.root}
          </text>
        </g>

        {/* Internal Nodes */}
        {btree.internals.map((node, idx) => {
          const w = Math.min(165, Math.floor(560 / internalCount) - 10);
          const cx = ((idx + 0.5) / internalCount) * 580 + 30;
          return (
            <g key={`int-${idx}`} transform={`translate(${cx - w / 2}, 92)`}>
              <rect
                width={w}
                height="34"
                rx="5"
                fill={node.active ? "#fadd7c" : "var(--surface)"}
                stroke="var(--ink)"
                strokeWidth={node.active ? 2.5 : 1.5}
              />
              <text
                x={w / 2}
                y="21"
                textAnchor="middle"
                fill={node.active ? "#111111" : "var(--ink)"}
                fontSize="10.5"
                fontWeight="800"
                fontFamily="ui-monospace, monospace"
              >
                {node.label}
              </text>
            </g>
          );
        })}

        {/* Leaf Nodes */}
        {btree.leaves.map((leaf, idx) => {
          const w = Math.min(138, Math.floor(590 / leafCount) - 8);
          const cx = ((idx + 0.5) / leafCount) * 600 + 20;
          return (
            <g key={`leaf-${idx}`} transform={`translate(${cx - w / 2}, 164)`}>
              <rect
                width={w}
                height="36"
                rx="5"
                fill={leaf.active ? "#c9f07a" : "var(--surface)"}
                stroke="var(--ink)"
                strokeWidth={leaf.active ? 2.5 : 1.5}
              />
              <text
                x={w / 2}
                y="22"
                textAnchor="middle"
                fill={leaf.active ? "#111111" : "var(--ink)"}
                fontSize="10"
                fontWeight="800"
                fontFamily="ui-monospace, monospace"
              >
                {leaf.label}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

function TxTimelineView({ events }: { events: SqlTxEvent[] }) {
  return (
    <div className="rounded-[var(--r-sm)] border-2 border-[var(--ink)] bg-[var(--surface)] p-3 shadow-[var(--sh-sm)] space-y-2">
      <div className="flex items-center gap-1.5">
        <GitCommitHorizontal className="h-3.5 w-3.5 text-[var(--accent)]" />
        <span className="font-mono text-[10px] font-black uppercase tracking-wider">
          Transaction &amp; Lock Timeline
        </span>
      </div>
      <div className="space-y-1.5">
        {events.map((ev, idx) => {
          const badgeColor =
            ev.state === "error"
              ? "coral"
              : ev.state === "lock"
                ? "orange"
                : ev.state === "wait"
                  ? "yellow"
                  : "acid";
          return (
            <div
              key={`${ev.actor}-${idx}`}
              className="flex flex-wrap items-center justify-between gap-2 rounded-[var(--r-sm)] border border-[var(--ink)] bg-[var(--paper-2)] px-2.5 py-1.5 text-xs"
            >
              <div className="flex items-center gap-2 min-w-0">
                <span className="font-mono text-[10px] font-black text-[var(--ink-3)]">
                  #{idx + 1}
                </span>
                <Mark color="surface" className="!text-[10px]">
                  {ev.actor}
                </Mark>
                <span className="font-mono text-[11px] font-bold text-[var(--ink)] break-words">
                  {ev.action}
                </span>
              </div>
              <Mark color={badgeColor} className="!text-[9px] uppercase">
                {ev.state}
              </Mark>
            </div>
          );
        })}
      </div>
    </div>
  );
}
