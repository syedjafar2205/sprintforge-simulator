"use client";

import { BeginnerExplainCard } from "./BeginnerExplainCard";
import { SqlFilterPlayground } from "./SqlFilterPlayground";
import {
  VISUAL_COLOR_GRAMMAR,
  extractSqlExecutionOrder,
  getOverlapDelayMs,
} from "./motion";

import React, {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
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
  RotateCcw,
  Table2,
  Terminal,
} from "lucide-react";
import type {
  SqlBTreeView,
  SqlPartitionBand,
  SqlTxEvent,
  SqlVisualLesson,
  SqlVisualTable,
} from "../../../domain/visual-syllabus/types";
import { Button, Label, Mark } from "../../roleloop/ui";
import {
  getFriendlyStepTag,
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
  nextLessonTitle?: string;
  onNextLesson?: () => void;
}

interface SqlRowLinkEntry {
  resultIdx: number;
  dbRefs: Array<{ tIdx: number; rIdx: number }>;
  appIdx: number | null;
}

interface CrossZoneArrowPath {
  key: string;
  d: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  kind: "db-res" | "res-app";
}

function buildSqlRowLinks(cur: SqlVisualLesson["steps"][number]): SqlRowLinkEntry[] {
  const { tables, resultCols, resultRows, connectors, appImpact } = cur;
  const previewItems = appImpact.previewItems;
  const usedSingleTableRows = new Set<number>();

  return resultRows.map((resRow, resIdx) => {
    const dbRefs: Array<{ tIdx: number; rIdx: number }> = [];

    if (tables.length === 1 && tables[0]) {
      const tbl = tables[0];
      const normRes = resRow.map((v) => v.trim().toLowerCase());
      let bestRow = -1;
      let bestScore = 0;
      tbl.rows.forEach((dbRow, rIdx) => {
        if (usedSingleTableRows.has(rIdx) && tbl.rows.length >= resultRows.length) return;
        let score = 0;
        const normDb = dbRow.map((v) => v.trim().toLowerCase());
        resultCols.forEach((col, cIdx) => {
          const cleanCol = col.includes(".") ? (col.split(".").pop() ?? col) : col;
          const tColIdx = tbl.cols.findIndex((c) => c.toLowerCase() === cleanCol.toLowerCase());
          if (tColIdx >= 0 && dbRow[tColIdx] === resRow[cIdx]) {
            score += cleanCol.toLowerCase() === "id" ? 10 : 3;
          }
        });
        if (score === 0) {
          normRes.forEach((val) => {
            if (val && normDb.includes(val)) score += 2;
          });
        }
        if (tbl.highlightRows?.includes(rIdx) && score > 0) score += 1;
        if (score > bestScore) {
          bestScore = score;
          bestRow = rIdx;
        }
      });
      if (bestRow >= 0) {
        usedSingleTableRows.add(bestRow);
        dbRefs.push({ tIdx: 0, rIdx: bestRow });
      }
    } else if (tables.length >= 2) {
      tables.forEach((tbl, tIdx) => {
        let bestRow = -1;
        let bestScore = 0;
        tbl.rows.forEach((dbRow, rIdx) => {
          let score = 0;
          resultCols.forEach((col, cIdx) => {
            const cleanCol = col.includes(".") ? (col.split(".").pop() ?? col) : col;
            const tColIdx = tbl.cols.findIndex((c) => c.toLowerCase() === cleanCol.toLowerCase());
            if (tColIdx >= 0 && dbRow[tColIdx] === resRow[cIdx]) {
              score += cleanCol.toLowerCase().endsWith("id") ? 8 : 3;
            }
          });
          if (score === 0) {
            dbRow.forEach((cell) => {
              if (cell && resRow.includes(cell)) score += 2;
            });
          }
          if (tbl.highlightRows?.includes(rIdx) && score > 0) score += 1;
          if (score > bestScore) {
            bestScore = score;
            bestRow = rIdx;
          }
        });
        if (bestRow >= 0) {
          dbRefs.push({ tIdx, rIdx: bestRow });
        }
      });
      if (connectors && dbRefs.length === 1) {
        const anchor = dbRefs[0];
        connectors.forEach((cn) => {
          if (cn.matched !== false) {
            if (cn.fromTable === anchor.tIdx && cn.fromRow === anchor.rIdx) {
              dbRefs.push({ tIdx: cn.toTable, rIdx: cn.toRow });
            } else if (cn.toTable === anchor.tIdx && cn.toRow === anchor.rIdx) {
              dbRefs.push({ tIdx: cn.fromTable, rIdx: cn.fromRow });
            }
          }
        });
      }
    }

    let appIdx: number | null = null;
    if (previewItems.length > 0) {
      if (previewItems.length === resultRows.length) {
        appIdx = resIdx;
      } else {
        const resTokens = resRow.map((v) => v.trim().toLowerCase()).filter((v) => v.length >= 2);
        let bestApp = -1;
        let bestAppScore = 0;
        previewItems.forEach((itemTxt, pIdx) => {
          const lower = itemTxt.toLowerCase();
          let score = 0;
          resTokens.forEach((tok) => {
            if (lower.includes(tok)) score += tok.length > 3 ? 4 : 2;
          });
          if (score > bestAppScore) {
            bestAppScore = score;
            bestApp = pIdx;
          }
        });
        if (bestApp >= 0) appIdx = bestApp;
      }
    }

    return { resultIdx: resIdx, dbRefs, appIdx };
  });
}

function getActiveFilterColumns(sql: string, knownCols: string[]): Set<string> {
  const clauseMatch = sql.match(/\b(?:WHERE|ON|ORDER\s+BY|GROUP\s+BY|HAVING)\b([\s\S]*)/i);
  const tail = (clauseMatch?.[1] ?? "").toLowerCase();
  const matched = new Set<string>();
  knownCols.forEach((col) => {
    const clean = (col.includes(".") ? (col.split(".").pop() ?? col) : col).toLowerCase();
    if (clean && new RegExp(`\\b${clean.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`).test(tail)) {
      matched.add(col.toLowerCase());
    }
  });
  return matched;
}

function getCompactQueryCallout(sql: string): string {
  const line = sql
    .split("\n")
    .map((l) => l.trim())
    .find((l) => l && !l.startsWith("--"));
  if (!line) return "SELECT * FROM ...";
  return line.length > 56 ? `${line.slice(0, 53)}...` : line;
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
    dot: "bg-[#3b82f6]",
    rowBg: "bg-[#eff6ff] dark:bg-[#1e293b]/80 text-[#0f172a] dark:text-[#f1f5f9] shadow-[inset_3px_0_0_#2563eb]",
    border: "border-[#cbd5e1] dark:border-[#343a44]",
  },
  cyan: {
    dot: "bg-[#64748b]",
    rowBg: "bg-[#f1f5f9] dark:bg-[#252c38] text-[#0f172a] dark:text-[#f1f5f9] shadow-[inset_3px_0_0_#475569]",
    border: "border-[#cbd5e1] dark:border-[#343a44]",
  },
  acid: {
    dot: "bg-[#10b981]",
    rowBg: "bg-[#ecfdf5]/80 dark:bg-[#132a24] text-[#0f172a] dark:text-[#f1f5f9] shadow-[inset_3px_0_0_#059669]",
    border: "border-[#cbd5e1] dark:border-[#343a44]",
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
function parseAppPreviewItem(raw: string): {
  primary: string;
  meta: string | null;
} {
  const parts = raw
    .split(/\s+·\s+/)
    .map((p) => p.trim())
    .filter(Boolean);
  if (parts.length <= 1) {
    return { primary: raw, meta: null };
  }
  return {
    primary: parts.slice(0, -1).join(" · "),
    meta: parts[parts.length - 1] ?? null,
  };
}

export function SqlCanvasEngine({
  lesson,
  stepIdx,
  onStepChange,
  autoplay,
  playCompleted = false,
  onToggleAutoplay,
  onReplay,
  replayNonce = 0,
  onOpenSqlSandbox,
  nextLessonTitle,
  onNextLesson,
}: SqlCanvasEngineProps) {
  const [selectedItemId, setSelectedItemId] = useState<string | null>(null);
  const [hoveredItemId, setHoveredItemId] = useState<string | null>(null);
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
  const [appFrameMode, setAppFrameMode] = useState<"desktop" | "mobile">("desktop");
  const { stageWrapperRef, isFullscreen, toggleFullscreen } = useStageFullscreen();

  const contentRef = useRef<HTMLDivElement | null>(null);
  const dbZoneRef = useRef<HTMLDivElement | null>(null);
  const rowRefs = useRef<Record<string, HTMLTableRowElement | null>>({});
  const resRowRefs = useRef<Record<number, HTMLTableRowElement | null>>({});
  const appCardRefs = useRef<Record<number, HTMLButtonElement | null>>({});
  const [connectorPaths, setConnectorPaths] = useState<ComputedConnectorPath[]>([]);
  const [crossZoneArrows, setCrossZoneArrows] = useState<CrossZoneArrowPath[]>([]);

  const total = lesson.steps.length;
  const clamped = Math.max(0, Math.min(stepIdx, Math.max(0, total - 1)));
  const cur = lesson.steps[clamped];
  const sqlExecutionOrder = useMemo(
    () => extractSqlExecutionOrder(cur?.sql),
    [cur?.sql]
  );

  useEffect(() => {
    setSelectedItemId(null);
    setHoveredItemId(null);
  }, [lesson.id, clamped]);

  const measureConnectors = useCallback(() => {
    const zoneEl = dbZoneRef.current;
    const list = cur?.connectors;
    if (!zoneEl || !list || list.length === 0) {
      setConnectorPaths([]);
      return;
    }

    const zoneRect = zoneEl.getBoundingClientRect();
    const scale = 1;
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

    setConnectorPaths((prev) =>
      prev.length === nextPaths.length &&
      prev.every((p, i) => p.key === nextPaths[i]?.key && p.d === nextPaths[i]?.d)
        ? prev
        : nextPaths
    );
  }, [cur]);

  const rowLinks = useMemo(() => (cur ? buildSqlRowLinks(cur) : []), [cur]);
  const effectiveItemId = hoveredItemId ?? selectedItemId;

  const activeLink: SqlRowLinkEntry | null = useMemo(() => {
    if (!effectiveItemId || !cur) return null;
    if (effectiveItemId.startsWith("res-") || effectiveItemId.startsWith("rs-")) {
      const idx = Number(effectiveItemId.split("-")[1]);
      return rowLinks.find((l) => l.resultIdx === idx) ?? null;
    }
    if (effectiveItemId.startsWith("app-")) {
      const aIdx = Number(effectiveItemId.split("-")[1]);
      return rowLinks.find((l) => l.appIdx === aIdx) ?? null;
    }
    if (effectiveItemId.startsWith("db-")) {
      const parts = effectiveItemId.split("-");
      const tIdx = Number(parts[1]);
      const rIdx = Number(parts[2]);
      const match = rowLinks.find((l) =>
        l.dbRefs.some((d) => d.tIdx === tIdx && d.rIdx === rIdx)
      );
      if (match) return match;
      return { resultIdx: -1, dbRefs: [{ tIdx, rIdx }], appIdx: null };
    }
    return null;
  }, [effectiveItemId, cur, rowLinks]);

  const hasRowHighlight = Boolean(activeLink);

  const measureCrossZoneArrows = useCallback(() => {
    const ctEl = contentRef.current;
    if (!ctEl || !activeLink) {
      setCrossZoneArrows((prev) => (prev.length === 0 ? prev : []));
      return;
    }
    const ctRect = ctEl.getBoundingClientRect();
    const scale = 1;
    const nextArrows: CrossZoneArrowPath[] = [];

    const resEl =
      activeLink.resultIdx >= 0 ? resRowRefs.current[activeLink.resultIdx] : null;
    if (resEl) {
      const rRect = resEl.getBoundingClientRect();
      const rx1 = (rRect.left - ctRect.left) / scale;
      const rx2 = (rRect.right - ctRect.left) / scale;
      const rMidY = (rRect.top + rRect.height / 2 - ctRect.top) / scale;

      activeLink.dbRefs.forEach((refItem, idx) => {
        const dbEl = rowRefs.current[`${refItem.tIdx}-${refItem.rIdx}`];
        if (!dbEl) return;
        const dRect = dbEl.getBoundingClientRect();
        const x1 = (dRect.left + dRect.width * 0.5 - ctRect.left) / scale;
        const y1 = (dRect.bottom - ctRect.top) / scale;
        const x2 = (rRect.left + Math.min(80, rRect.width * 0.35) - ctRect.left) / scale;
        const y2 = (rRect.top + rRect.height * 0.35 - ctRect.top) / scale;
        const cy1 = y1 + Math.max(24, (y2 - y1) * 0.45);
        const cy2 = y2 - Math.max(24, (y2 - y1) * 0.45);
        nextArrows.push({
          key: `db-res-${refItem.tIdx}-${refItem.rIdx}-${idx}`,
          d: `M ${x1} ${y1} C ${x1} ${cy1}, ${x2} ${cy2}, ${x2} ${y2}`,
          x1,
          y1,
          x2,
          y2,
          kind: "db-res",
        });
      });

      if (activeLink.appIdx !== null) {
        const appEl = appCardRefs.current[activeLink.appIdx];
        if (appEl) {
          const aRect = appEl.getBoundingClientRect();
          const ax = (aRect.left - ctRect.left) / scale;
          const aMidY = (aRect.top + aRect.height / 2 - ctRect.top) / scale;
          const x1 = rx2;
          const y1 = rMidY;
          const x2 = ax;
          const y2 = aMidY;
          const dx = Math.max(22, Math.abs(x2 - x1) * 0.45);
          nextArrows.push({
            key: `res-app-${activeLink.resultIdx}-${activeLink.appIdx}`,
            d:
              x2 >= x1 - 12
                ? `M ${x1} ${y1} C ${x1 + dx} ${y1}, ${x2 - dx} ${y2}, ${x2} ${y2}`
                : `M ${rx1} ${y1} C ${rx1 - 24} ${y1}, ${ax - 24} ${y2}, ${ax} ${y2}`,
            x1: x2 >= x1 - 12 ? x1 : rx1,
            y1,
            x2,
            y2,
            kind: "res-app",
          });
        }
      }
    }

    setCrossZoneArrows((prev) =>
      prev.length === nextArrows.length &&
      prev.every((p, i) => p.key === nextArrows[i]?.key && p.d === nextArrows[i]?.d)
        ? prev
        : nextArrows
    );
  }, [activeLink]);

  useLayoutEffect(() => {
    measureConnectors();
    const zoneEl = dbZoneRef.current;
    const ctEl = contentRef.current;
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => {
      measureConnectors();
      measureCrossZoneArrows();
    });
    if (zoneEl) ro.observe(zoneEl);
    if (ctEl) ro.observe(ctEl);
    return () => ro.disconnect();
  }, [measureConnectors, measureCrossZoneArrows, clamped, lesson.id, isFullscreen]);

  useLayoutEffect(() => {
    measureCrossZoneArrows();
  }, [measureCrossZoneArrows, hoveredItemId, selectedItemId]);

  if (!cur) return null;

  const tagColor =
    cur.tag === "WATCH OUT"
      ? "coral"
      : cur.tag === "QUERY"
        ? "acid"
        : cur.tag === "PATTERN"
          ? "cyan"
          : "yellow";

  const activeFilterCols = getActiveFilterColumns(cur.sql, [
    ...cur.resultCols,
    ...cur.tables.flatMap((t) => t.cols),
  ]);
  const queryCallout = getCompactQueryCallout(cur.sql);
  const splitColSides: Array<"left" | "right" | "neutral"> = cur.resultCols.map((col) => {
    if (cur.tables.length < 2) return "neutral";
    const clean = (col.includes(".") ? (col.split(".").pop() ?? col) : col).toLowerCase();
    const inLeft = cur.tables[0]?.cols.some((c) => c.toLowerCase() === clean) ?? false;
    const inRight = cur.tables[1]?.cols.some((c) => c.toLowerCase() === clean) ?? false;
    if (inLeft && !inRight) return "left";
    if (inRight && !inLeft) return "right";
    return "neutral";
  });

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
      {/* Left 7 Columns: 3-Zone SQL Canvas + Bottom Step Bar (sticky on desktop so reading right explanation never leaves an empty left column) */}
      <div className="lg:col-span-7 min-w-0 space-y-3 lg:sticky lg:top-[124px] lg:max-h-[calc(100dvh-134px)] lg:overflow-y-auto rl-sidebar-scroll">
        <div
          ref={stageWrapperRef}
          className={
            isFullscreen
              ? "fixed inset-0 z-[90] flex h-dvh flex-col bg-[var(--paper)] p-4 sm:p-6 pt-[max(1rem,env(safe-area-inset-top,0px))] pb-[max(1rem,env(safe-area-inset-bottom,0px))] overflow-auto overscroll-contain"
              : "rounded-[var(--r)] border-2 border-[var(--ink)] bg-[var(--canvas)] shadow-[var(--sh)] overflow-hidden"
          }
        >
          {/* Canvas Controls Toolbar (Fixed status slot prevents hover wrapping/jump) */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-[var(--ink)] bg-[var(--paper-2)] px-3 py-2 min-h-[46px]">
            <div className="flex items-center gap-1.5 min-w-0 h-6 overflow-hidden">
              <Mark color="mint" className="!text-[10px] shrink-0">
                Data Flow: DB &rarr; Result &rarr; App
              </Mark>
              {cur.tables.map((t, idx) => (
                <span
                  key={`${t.name}-leg-${idx}`}
                  className="hidden sm:inline-flex items-center gap-1 rounded-[var(--r-sm)] border border-[var(--line-mid)] bg-[var(--surface)] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[var(--ink-2)] shrink-0"
                >
                  <span
                    className={`h-2 w-2 rounded-full ${
                      idx === 0 ? "bg-[#ea580c]" : "bg-[#0891b2]"
                    }`}
                  />
                  {t.name}
                </span>
              ))}
              {hasRowHighlight && (
                <Mark color="coral" className="!text-[9.5px] shrink-0 whitespace-nowrap">
                  4-Way Linked Hover Active
                </Mark>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-1">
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

          {/* Interactive 3-Zone Visual Viewport */}
          <div
            className="relative overflow-hidden bg-[var(--paper)] p-3 sm:p-4 select-none"
            style={{
              backgroundImage:
                "radial-gradient(var(--line-soft) 1.2px, transparent 1.2px)",
              backgroundSize: "16px 16px",
            }}
          >
            <div
              ref={contentRef}
              key={`${lesson.id}-${replayNonce}`}
              className="relative w-full min-w-0 space-y-3"
            >
              {/* Cross-Zone 4-Way Hover Connector SVG Overlay */}
              {crossZoneArrows.length > 0 && (
                <svg
                  className="pointer-events-none absolute inset-0 z-30 h-full w-full overflow-visible"
                  aria-hidden="true"
                >
                  {crossZoneArrows.map((arr) => (
                    <g key={arr.key}>
                      <path
                        d={arr.d}
                        fill="none"
                        stroke={arr.kind === "db-res" ? "#ea580c" : "#10b981"}
                        strokeWidth="2.5"
                        strokeDasharray="6 4"
                        className="learn-flow-edge"
                      />
                      <circle
                        cx={arr.x1}
                        cy={arr.y1}
                        r="3.5"
                        fill={arr.kind === "db-res" ? "#fb923c" : "#34d399"}
                        stroke="#111"
                        strokeWidth="1.5"
                      />
                      <circle
                        cx={arr.x2}
                        cy={arr.y2}
                        r="4"
                        fill={arr.kind === "db-res" ? "#ea580c" : "#059669"}
                        stroke="#111"
                        strokeWidth="1.5"
                      />
                    </g>
                  ))}
                </svg>
              )}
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

              {/* Compact Shared Semantic Color Grammar (wraps cleanly on 360px mobile) */}
              <div
                className="flex flex-wrap items-center gap-x-3 gap-y-1 px-0.5 text-[9.5px] font-mono font-bold text-[var(--ink-3)]"
                aria-label="Visual color key"
              >
                {VISUAL_COLOR_GRAMMAR.map((token) => (
                  <span key={token.role} className="inline-flex items-center gap-1 whitespace-nowrap">
                    <span
                      className="h-2 w-2 rounded-full shrink-0"
                      style={{ backgroundColor: token.colorVar }}
                      aria-hidden="true"
                    />
                    {token.label}
                  </span>
                ))}
              </div>

              {/* Zone 1: DATABASE (Real SQL Database Table Grid) */}
              <div className="rounded-[6px] border border-[#cbd5e1] dark:border-[#343a44] bg-[#f8fafc] dark:bg-[#171a1f] p-3 shadow-sm space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    data-interactive="true"
                    onClick={() =>
                      setSelectedItemId((p) => (p === "zone-db" ? null : "zone-db"))
                    }
                    className="inline-flex items-center gap-1.5 rounded-[4px] border border-[#334155] bg-[#1e2430] text-[#f8fafc] px-2.5 py-1 font-mono text-[10px] font-bold uppercase tracking-wider hover:bg-[#0f172a] transition-colors cursor-pointer"
                  >
                    <Database className="h-3.5 w-3.5 text-[#94a3b8]" />
                    1. DATABASE · Stored Tables
                  </button>
                  {cur.connectors && cur.connectors.length > 0 ? (
                    <div className="flex items-center gap-2 text-[10px] font-mono font-bold text-[#475569] dark:text-[#94a3b8]">
                      <span className="inline-flex items-center gap-1">
                        <span className="inline-block h-1.5 w-4 rounded bg-[var(--success)]" />
                        Match
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <span className="inline-block h-1.5 w-4 rounded border border-dashed border-[var(--danger)]" />
                        No Match
                      </span>
                    </div>
                  ) : (
                    <span className="rounded-[4px] border border-[#cbd5e1] dark:border-[#343a44] bg-white dark:bg-[#222732] px-2 py-0.5 font-mono text-[9.5px] font-semibold text-[#475569] dark:text-[#94a3b8]">
                      PostgreSQL · public schema
                    </span>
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
                    const hasHighlights = (tbl.highlightRows?.length ?? 0) > 0;
                    return (
                      <div
                        key={`${tbl.name}-${tIdx}`}
                        className={`relative z-10 min-w-0 rounded-[4px] border ${accent.border} bg-white dark:bg-[#181c23] overflow-hidden`}
                      >
                        <div className="flex items-center justify-between gap-1.5 bg-[#eef2f6] dark:bg-[#232833] border-b border-[#cbd5e1] dark:border-[#343a44] px-2.5 py-1.5">
                          <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-bold text-[#0f172a] dark:text-[#f1f5f9] truncate">
                            <span
                              className={`h-2 w-2 rounded-full shrink-0 ${accent.dot}`}
                            />
                            public.{tbl.name}
                          </span>
                          <span className="rounded border border-[#cbd5e1] dark:border-[#3b4252] bg-white dark:bg-[#1a1f29] px-1.5 py-0.5 font-mono text-[9px] font-semibold text-[#475569] dark:text-[#94a3b8] shrink-0">
                            {tbl.rows.length} rows
                          </span>
                        </div>
                        <div className="overflow-x-auto">
                          <table className="w-full border-collapse text-[10.5px] font-mono tabular-nums">
                            <thead>
                              <tr className="border-b border-[#cbd5e1] dark:border-[#343a44] bg-[#f8fafc] dark:bg-[#202530] text-[#475569] dark:text-[#94a3b8]">
                                <th className="w-7 px-2 py-1 text-center font-bold border-r border-[#e2e8f0] dark:border-[#2e3440]">
                                  #
                                </th>
                                {tbl.cols.map((col) => {
                                  const isFilterCol = activeFilterCols.has(col.toLowerCase());
                                  return (
                                    <th
                                      key={col}
                                      className={`px-2.5 py-1 text-left font-bold border-r border-[#e2e8f0] dark:border-[#2e3440] last:border-r-0 whitespace-nowrap ${
                                        isFilterCol ? "border-b-2 border-b-[#ea580c] text-[#9a3412] dark:text-[#fdba74]" : ""
                                      }`}
                                    >
                                      {col}
                                    </th>
                                  );
                                })}
                              </tr>
                            </thead>
                            <tbody>
                              {tbl.rows.map((row, rIdx) => {
                                const isHighlighted =
                                  tbl.highlightRows?.includes(rIdx) ?? false;
                                const isFilteredOut = hasHighlights && !isHighlighted;
                                const rowId = `db-${tIdx}-${rIdx}`;
                                const isLinkedRow = Boolean(
                                  activeLink?.dbRefs.some(
                                    (d) => d.tIdx === tIdx && d.rIdx === rIdx
                                  )
                                );
                                const isSel = selectedItemId === rowId || isLinkedRow;
                                const isDimmed = hasRowHighlight && !isLinkedRow;
                                return (
                                  <tr
                                    key={`${tbl.name}-r-${rIdx}`}
                                    ref={(el) => {
                                      rowRefs.current[`${tIdx}-${rIdx}`] = el;
                                    }}
                                    data-interactive="true"
                                    tabIndex={0}
                                    onMouseEnter={() => scheduleHoverItem(rowId)}
                                    onMouseLeave={() => scheduleHoverItem(null)}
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
                            ? "border-t border-[#cbd5e1] dark:border-[#343a44] bg-[#ffedd5] dark:bg-[#7c2d12]/45 ring-2 ring-inset ring-[#ea580c] font-bold text-[#0f172a] dark:text-[#fff7ed]"
                            : isDimmed
                              ? "border-t border-[#e2e8f0] dark:border-[#2c323d] bg-[#fafafa] dark:bg-[#15181e] text-[#64748b] opacity-35 learn-smooth"
                              : isHighlighted
                                ? `border-t border-[#e2e8f0] dark:border-[#2c323d] ${accent.rowBg} font-semibold hover:bg-[#ffedd5]/70 dark:hover:bg-[#7c2d12]/25 learn-smooth`
                                : isFilteredOut
                                  ? "border-t border-[#e2e8f0] dark:border-[#2c323d] bg-[#fafafa] dark:bg-[#15181e] text-[#64748b] dark:text-[#94a3b8] line-through opacity-55 hover:opacity-100 learn-smooth"
                                  : "border-t border-[#e2e8f0] dark:border-[#2c323d] bg-white dark:bg-[#181c23] even:bg-[#f8fafc] dark:even:bg-[#1d222b] text-[#0f172a] dark:text-[#f1f5f9] hover:bg-[#ffedd5]/55 dark:hover:bg-[#7c2d12]/20 learn-smooth"
                        }
                                  >
                                    <td className="px-2 py-1 text-center text-[10px] text-[#64748b] dark:text-[#64748b] border-r border-[#e2e8f0] dark:border-[#2c323d]">
                                      {rIdx + 1}
                                    </td>
                                    {row.map((cell, cIdx) => (
                                      <td
                                        key={cIdx}
                                        className="px-2.5 py-1 border-r border-[#e2e8f0] dark:border-[#2c323d] last:border-r-0 whitespace-nowrap"
                                      >
                                        <span className="inline-flex items-center gap-1.5">
                                          <span>{cell}</span>
                                          {isFilteredOut && cIdx === row.length - 1 && (
                                            <span className="no-underline rounded bg-[#fee2e2] dark:bg-[#7f1d1d] px-1 py-0.5 text-[8.5px] font-bold text-[#991b1b] dark:text-[#fecaca]">
                                              {cur.tables.length >= 2 ? "no match" : "filtered"}
                                            </span>
                                          )}
                                        </span>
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

              {/* Visual Data-Flow Connector Strip + Query & Card Count Callout */}
              <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] font-mono font-bold text-[#475569] dark:text-[#94a3b8]">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[#ea580c] bg-[#fff7ed] dark:bg-[#431407] px-2.5 py-0.5 text-[#9a3412] dark:text-[#fdba74] truncate max-w-full">
                  &larr; {queryCallout}
                </span>
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="rounded-full border border-[var(--ink)] bg-[var(--acid)]/65 px-2.5 py-0.5 text-[#111]">
                    {cur.resultRows.length} rows &rarr; {cur.appImpact.previewItems.length} cards
                  </span>
                  <button
                    type="button"
                    onClick={() => setSelectedItemId((p) => (p === "zone-res" ? null : "zone-res"))}
                    className={`hidden sm:inline-flex items-center gap-1.5 rounded-full border border-[#94a3b8] dark:border-[#475569] bg-white dark:bg-[#1e222a] text-[var(--ink)] px-2 py-0.5 cursor-pointer transition-[border-color,box-shadow,transform] duration-150 ease-out active:scale-[0.97] ${
                      selectedItemId === "zone-res" ? "ring-2 ring-[#2563eb]" : ""
                    }`}
                  >
                    <span className="h-1.5 w-1.5 rounded-full bg-[#10b981]" />
                    2. Query Result
                  </button>
                </div>
              </div>

              {/* Real Database Execution-Order Strip (auto-derived from cur.sql) */}
              {sqlExecutionOrder.length > 0 && (
                <>
                  <div className="hairline-rule-in h-px w-full bg-[var(--line-mid)]" aria-hidden="true" />
                  <div
                    key={`order-${lesson.id}-${clamped}-${replayNonce}`}
                    className="flex flex-wrap items-center gap-1 rounded-[var(--r-sm)] border border-[var(--line-soft)] bg-[var(--surface)] px-2.5 py-1.5 text-[9.5px] font-mono"
                    aria-label="SQL execution order"
                  >
                    <span className="font-black uppercase tracking-wider text-[var(--ink-3)] mr-1 whitespace-nowrap">
                      Order:
                    </span>
                    {sqlExecutionOrder.map((clause, cIdx) => (
                      <React.Fragment key={`${clause}-${cIdx}`}>
                        <span
                          className={`rounded px-1.5 py-0.5 font-bold whitespace-nowrap ${
                            clause === "WHERE" || clause === "HAVING" || clause === "JOIN"
                              ? "bg-[var(--warning)]/15 text-[var(--warning)] border border-[var(--warning)]/35"
                              : clause === "SELECT" || clause === "DISTINCT"
                                ? "bg-[var(--success)]/15 text-[var(--success)] border border-[var(--success)]/35"
                                : "bg-[var(--accent)]/12 text-[var(--accent)] border border-[var(--accent)]/25"
                          }`}
                        >
                          {cIdx + 1}. {clause}
                        </span>
                        {cIdx < sqlExecutionOrder.length - 1 && (
                          <span aria-hidden="true" className="text-[var(--ink-4)]">
                            &rarr;
                          </span>
                        )}
                      </React.Fragment>
                    ))}
                  </div>
                </>
              )}

              {/* Zone 2 & Zone 3 Pipeline */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 items-stretch">
                {/* Zone 2: QUERY RESULT (Real-Time SQL Output Console Grid) */}
                <div className="min-w-0 rounded-[6px] border border-[#cbd5e1] dark:border-[#343a44] bg-[#f8fafc] dark:bg-[#171a1f] p-3 shadow-sm space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <button
                      type="button"
                      data-interactive="true"
                      onClick={() =>
                        setSelectedItemId((p) => (p === "zone-res" ? null : "zone-res"))
                      }
                      className="inline-flex items-center gap-1.5 rounded-[4px] border border-[#334155] bg-[#1e2430] text-[#f8fafc] px-2.5 py-1 font-mono text-[10px] font-bold uppercase tracking-wider hover:bg-[#0f172a] transition-colors cursor-pointer"
                    >
                      <Table2 className="h-3.5 w-3.5 text-[#94a3b8]" />
                      2. QUERY RESULT
                    </button>
                    {!cur.errorMsg && (
                      <span className="inline-flex items-center gap-1.5 rounded-[4px] border border-[#cbd5e1] dark:border-[#343a44] bg-white dark:bg-[#222732] px-2 py-0.5 font-mono text-[9.5px] font-bold text-[#334155] dark:text-[#cbd5e1]">
                        <span className="h-1.5 w-1.5 rounded-full bg-[#10b981]" />
                        Live · {cur.resultRows.length} rows
                      </span>
                    )}
                  </div>

                  {cur.errorMsg ? (
                    <div className="rounded-[4px] border border-[#dc2626] bg-[#fef2f2] dark:bg-[#450a0a]/60 text-[#b91c1c] dark:text-[#fca5a5] p-2.5 text-xs font-mono font-bold flex items-start gap-2">
                      <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                      <span>{cur.errorMsg}</span>
                    </div>
                  ) : (
                    <div className="rounded-[4px] border border-[#cbd5e1] dark:border-[#343a44] bg-white dark:bg-[#181c23] overflow-x-auto">
                      <table className="w-full border-collapse text-[10.5px] font-mono tabular-nums">
                        <thead>
                          <tr className="border-b border-[#cbd5e1] dark:border-[#343a44] bg-[#eef2f6] dark:bg-[#232833] text-[#475569] dark:text-[#94a3b8]">
                            <th className="w-7 px-2 py-1 text-center font-bold border-r border-[#e2e8f0] dark:border-[#2e3440]">
                              #
                            </th>
                            {cur.resultCols.map((c, cIdx) => {
                              const side = splitColSides[cIdx];
                              const isFilterCol = activeFilterCols.has(c.toLowerCase());
                              return (
                                <th
                                  key={c}
                                  className={`px-2.5 py-1 text-left font-bold border-r border-[#e2e8f0] dark:border-[#2e3440] last:border-r-0 whitespace-nowrap ${
                                    side === "left"
                                      ? "bg-[#ffedd5]/60 dark:bg-[#7c2d12]/30"
                                      : side === "right"
                                        ? "bg-[#cffafe]/60 dark:bg-[#164e63]/30"
                                        : ""
                                  } ${isFilterCol ? "border-b-2 border-b-[#ea580c] text-[#9a3412] dark:text-[#fdba74]" : ""}`}
                                >
                                  {c}
                                </th>
                              );
                            })}
                          </tr>
                        </thead>
                        <tbody>
                          {cur.resultRows.length === 0 ? (
                            <tr>
                              <td
                                colSpan={Math.max(1, cur.resultCols.length + 1)}
                                className="px-2.5 py-2.5 text-center text-[#64748b]"
                              >
                                (0 rows returned)
                              </td>
                            </tr>
                          ) : (
                            cur.resultRows.map((row, rIdx) => {
                              const resId = `res-${rIdx}`;
                              const isLinkedRes = activeLink?.resultIdx === rIdx;
                              const isSel = selectedItemId === resId || isLinkedRes;
                              const isDimmed = hasRowHighlight && !isLinkedRes;
                              return (
                                <tr
                                  key={`${lesson.id}-${clamped}-${replayNonce}-r-${rIdx}`}
                                  ref={(el) => {
                                    resRowRefs.current[rIdx] = el;
                                  }}
                                  data-interactive="true"
                                  tabIndex={0}
                                  onMouseEnter={() => scheduleHoverItem(resId)}
                                  onMouseLeave={() => scheduleHoverItem(null)}
                                  onClick={() =>
                                    setSelectedItemId((p) => (p === resId ? null : resId))
                                  }
                                  onKeyDown={(e) => {
                                    if (e.key === "Enter" || e.key === " ") {
                                      e.preventDefault();
                                      setSelectedItemId((p) => (p === resId ? null : resId));
                                    }
                                  }}
                                  style={{
                                    cursor: "pointer",
                                    animationDelay: `${getOverlapDelayMs(rIdx)}ms`,
                                  }}
                                  className={
                                    isSel
                                      ? "learn-row-enter border-t border-[#cbd5e1] dark:border-[#343a44] bg-[#ffedd5] dark:bg-[#7c2d12]/45 ring-2 ring-inset ring-[#ea580c] font-bold text-[#0f172a] dark:text-[#fff7ed]"
                                      : isDimmed
                                        ? "border-t border-[#e2e8f0] dark:border-[#2c323d] bg-[#fafafa] dark:bg-[#15181e] text-[#64748b] opacity-35 learn-smooth"
                                        : "learn-row-enter border-t border-[#e2e8f0] dark:border-[#2c323d] bg-white dark:bg-[#181c23] even:bg-[#f8fafc] dark:even:bg-[#1d222b] text-[#0f172a] dark:text-[#f1f5f9] hover:bg-[#ffedd5]/55 dark:hover:bg-[#7c2d12]/20 learn-smooth"
                                  }
                                >
                                  <td className="px-2 py-1 text-center text-[10px] text-[#64748b] border-r border-[#e2e8f0] dark:border-[#2c323d]">
                                    {rIdx + 1}
                                  </td>
                                  {row.map((cell, cIdx) => {
                                    const side = splitColSides[cIdx];
                                    return (
                                      <td
                                        key={cIdx}
                                        className={`px-2.5 py-1 border-r border-[#e2e8f0] dark:border-[#2c323d] last:border-r-0 whitespace-nowrap ${
                                          !isSel && side === "left"
                                            ? "border-l-2 border-l-[#fb923c]/60 bg-[#fff7ed]/40 dark:bg-[#431407]/20"
                                            : !isSel && side === "right"
                                              ? "bg-[#ecfeff]/40 dark:bg-[#083344]/20"
                                              : ""
                                        }`}
                                      >
                                        {cell}
                                      </td>
                                    );
                                  })}
                                </tr>
                              );
                            })
                          )}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>

                {/* Zone 3: APP PREVIEW (Authentic Windows Desktop App or Mobile App) */}
                {(() => {
                  const renderPreviewList = (compact: boolean) => (
                    <ul className={`space-y-1.5 ${compact ? "p-2" : "p-2.5"}`}>
                      {cur.appImpact.previewItems.map((item, iIdx) => {
                        const appId = `app-${iIdx}`;
                        const isLinkedApp = activeLink?.appIdx === iIdx;
                        const isSel = selectedItemId === appId || isLinkedApp;
                        const isDimmed = hasRowHighlight && activeLink?.appIdx !== null && !isLinkedApp;
                        const { primary, meta } = parseAppPreviewItem(item);
                        const metaClass = meta
                          ? /buy|add|pay|active|live|ok|confirmed/i.test(meta)
                            ? "bg-[#2563eb] text-white"
                            : /out|err|fail|block|0/i.test(meta)
                              ? "bg-[#fee2e2] text-[#b91c1c] dark:bg-[#7f1d1d] dark:text-[#fecaca]"
                              : "bg-[#e2e8f0] text-[#334155] dark:bg-[#334155] dark:text-[#e2e8f0]"
                          : "";
                        return (
                          <li
                            key={`${lesson.id}-${clamped}-${replayNonce}-a-${item}-${iIdx}`}
                            className="learn-row-enter"
                            style={{ animationDelay: `${getOverlapDelayMs(iIdx) + 36}ms` }}
                          >
                            <button
                              ref={(el) => {
                                appCardRefs.current[iIdx] = el;
                              }}
                              type="button"
                              data-interactive="true"
                              onMouseEnter={() => scheduleHoverItem(appId)}
                              onMouseLeave={() => scheduleHoverItem(null)}
                              onClick={() =>
                                setSelectedItemId((p) => (p === appId ? null : appId))
                              }
                              className={`w-full flex items-center justify-between gap-2 text-left rounded-[5px] border ${
                                compact ? "px-2 py-1.5 text-[10.5px]" : "px-2.5 py-1.5 text-[11px]"
                              } font-semibold transition-[transform,border-color,background-color,opacity] duration-150 ease-out active:scale-[0.98] cursor-pointer ${
                                isSel
                                  ? "border-[#ea580c] bg-[#ffedd5] dark:bg-[#7c2d12]/50 ring-2 ring-[#ea580c] text-[#0f172a] dark:text-white"
                                  : isDimmed
                                    ? "border-[#e2e8f0] dark:border-[#2c3548] bg-[#f8fafc] dark:bg-[#1b2232] opacity-35 text-[#64748b]"
                                    : "border-[#e2e8f0] dark:border-[#2c3548] bg-[#f8fafc] dark:bg-[#1b2232] hover:border-[#ea580c] hover:bg-white dark:hover:bg-[#232c40] text-[#0f172a] dark:text-[#f1f5f9]"
                              }`}
                            >
                              <span className="flex items-center gap-1.5 min-w-0">
                                {!compact && (
                                  <span className="h-2 w-2 rounded-full bg-[#3b82f6] shrink-0" />
                                )}
                                <span className="truncate">{primary}</span>
                              </span>
                              {meta && (
                                <span
                                  className={`shrink-0 rounded-[4px] px-1.5 py-0.5 font-mono text-[9px] font-bold ${metaClass}`}
                                >
                                  {meta}
                                </span>
                              )}
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  );

                  return (
                    <div className="min-w-0 rounded-[8px] border-2 border-[#2563eb] dark:border-[#3b82f6] bg-gradient-to-br from-[#eff6ff] via-[#f8fafc] to-[#dbeafe] dark:from-[#0f172a] dark:via-[#111827] dark:to-[#172554] p-3 shadow-sm flex flex-col justify-between gap-2.5">
                      <div className="space-y-2.5">
                        <div className="flex flex-wrap items-center justify-between gap-1.5">
                          <button
                            type="button"
                            data-interactive="true"
                            onClick={() =>
                              setSelectedItemId((p) => (p === "zone-app" ? null : "zone-app"))
                            }
                            className="inline-flex items-center gap-1.5 rounded-[4px] border border-[#1d4ed8] bg-[#2563eb] text-white px-2.5 py-1 font-mono text-[10px] font-bold uppercase tracking-wider hover:bg-[#1d4ed8] transition-colors cursor-pointer shadow-xs"
                          >
                            <LayoutGrid className="h-3.5 w-3.5" />
                            3. APP SCREEN
                          </button>

                          {/* Windows App / Mobile App Toggle */}
                          <div
                            className="inline-flex items-center rounded-[5px] border border-[#cbd5e1] dark:border-[#334155] bg-white dark:bg-[#1e293b] p-0.5"
                            role="group"
                            aria-label="App preview device frame"
                          >
                            <button
                              type="button"
                              data-interactive="true"
                              aria-pressed={appFrameMode === "desktop"}
                              onClick={() => setAppFrameMode("desktop")}
                              className={`inline-flex items-center gap-1 rounded-[3px] px-2 py-0.5 font-mono text-[9.5px] font-bold transition-colors cursor-pointer ${
                                appFrameMode === "desktop"
                                  ? "bg-[#2563eb] text-white"
                                  : "text-[#475569] dark:text-[#cbd5e1] hover:bg-[#f1f5f9] dark:hover:bg-[#334155]"
                              }`}
                            >
                              <svg className="h-2.5 w-2.5 shrink-0" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
                                <path d="M1 2.5L7.3 1.6v5.9H1V2.5zm7.2-1l6.8-1v7h-6.8v-6zM1 8.5h6.3v5.9L1 13.5V8.5zm7.2 0H15v7l-6.8-1V8.5z" />
                              </svg>
                              Windows
                            </button>
                            <button
                              type="button"
                              data-interactive="true"
                              aria-pressed={appFrameMode === "mobile"}
                              onClick={() => setAppFrameMode("mobile")}
                              className={`inline-flex items-center gap-1 rounded-[3px] px-2 py-0.5 font-mono text-[9.5px] font-bold transition-colors cursor-pointer ${
                                appFrameMode === "mobile"
                                  ? "bg-[#2563eb] text-white"
                                  : "text-[#475569] dark:text-[#cbd5e1] hover:bg-[#f1f5f9] dark:hover:bg-[#334155]"
                              }`}
                            >
                              <svg className="h-2.5 w-2.5 shrink-0" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
                                <rect x="4" y="1.5" width="8" height="13" rx="1.6" />
                                <line x1="7" y1="12.2" x2="9" y2="12.2" />
                              </svg>
                              Mobile
                            </button>
                          </div>
                        </div>

                        {appFrameMode === "desktop" ? (
                          <div className="rounded-[6px] border border-[#94a3b8] dark:border-[#475569] bg-white dark:bg-[#131722] shadow-md overflow-hidden">
                            <div className="flex items-center justify-between gap-2 bg-[#e2e8f0] dark:bg-[#1e293b] border-b border-[#cbd5e1] dark:border-[#334155] pl-2.5 pr-1 py-1">
                              <div className="flex items-center gap-1.5 min-w-0">
                                <span className="inline-flex h-3.5 w-3.5 items-center justify-center rounded-[3px] bg-[#2563eb] text-white text-[8px] font-black shrink-0">
                                  A
                                </span>
                                <p className="font-sans text-[10.5px] font-bold text-[#0f172a] dark:text-[#f1f5f9] truncate">
                                  {lesson.appTitle}
                                </p>
                              </div>
                              <div className="flex items-center gap-0.5 text-[10px] font-mono text-[#475569] dark:text-[#94a3b8] shrink-0" aria-hidden="true">
                                <span className="px-1.5 py-0.5 leading-none">&minus;</span>
                                <span className="px-1.5 py-0.5 leading-none">&#9633;</span>
                                <span className="px-1.5 py-0.5 leading-none text-[#dc2626] font-bold">&times;</span>
                              </div>
                            </div>

                            <div className="flex flex-wrap items-center justify-between gap-1.5 border-b border-[#e2e8f0] dark:border-[#2c3548] bg-[#f8fafc] dark:bg-[#181e2c] px-2.5 py-1.5">
                              <span className="font-mono text-[9.5px] text-[#64748b] dark:text-[#94a3b8] truncate">
                                app://campus.store/live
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

                            {renderPreviewList(false)}
                          </div>
                        ) : (
                          <div className="mx-auto w-full max-w-[235px] rounded-[18px] border-[3px] border-[#0f172a] dark:border-[#475569] bg-white dark:bg-[#131722] shadow-md overflow-hidden">
                            <div className="flex items-center justify-between bg-[#0f172a] text-white px-3 py-1 font-mono text-[8.5px]">
                              <span>9:41</span>
                              <span className="h-1.5 w-10 rounded-full bg-[#334155]" aria-hidden="true" />
                              <span>5G</span>
                            </div>

                            <div className="flex items-center justify-between gap-1.5 bg-[#2563eb] text-white px-2.5 py-1.5">
                              <p className="font-sans text-[10.5px] font-bold truncate">
                                {lesson.appTitle}
                              </p>
                              <span className="rounded bg-white/20 px-1.5 py-0.5 font-mono text-[8.5px] font-bold shrink-0">
                                {cur.appImpact.badge}
                              </span>
                            </div>

                            {renderPreviewList(true)}

                            <div className="flex justify-center pb-1.5 pt-0.5" aria-hidden="true">
                              <span className="h-1 w-12 rounded-full bg-[#cbd5e1] dark:bg-[#475569]" />
                            </div>
                          </div>
                        )}
                      </div>
                      <p className="text-[11px] font-semibold text-[#1e3a8a] dark:text-[#bfdbfe] leading-snug">
                        {cur.appImpact.detail}
                      </p>
                    </div>
                  );
                })()}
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
            promptText="Hover or tap any DB row, Query Result row, Result Set row, or App card to trace live links"
          />
        </div>

        {/* Bottom Step Bar */}
        <StepTimelineBar
          steps={lesson.steps}
          stepIdx={clamped}
          onStepChange={onStepChange}
        />

        {/* Phase 3 Interactive SQL WHERE & JOIN Playground */}
        <SqlFilterPlayground />
      </div>

      {/* Right 5 Columns: Narrative + Result Set + SQL Syntax & Live Runner */}
      <div className="lg:col-span-5 min-w-0 space-y-3">
        {/* Step Narrative Card */}
        <div className="rounded-[var(--r)] border-2 border-[var(--ink)] bg-[var(--canvas)] p-4 shadow-[var(--sh)] space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Mark color={tagColor} className="!text-[10px]">
              Step {clamped + 1} of {total} · {getFriendlyStepTag(cur.tag)}
            </Mark>
            <div className="flex items-center gap-1.5 min-w-0 w-full sm:w-auto">
              <Button
                type="button"
                size="sm"
                className="shrink-0"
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
                  className="flex-1 sm:flex-none min-w-0 max-w-full sm:max-w-[230px] justify-center overflow-hidden"
                >
                  <span className="truncate min-w-0">
                    Next: {nextLessonTitle ?? "Next Lesson"}
                  </span>
                  <span aria-hidden="true" className="shrink-0">&rarr;</span>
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
            trackId="sql"
            codeSnippet={cur.sql}
            lessonTitle={lesson.title}
            searchSource={`${cur.title} ${cur.explanation} ${cur.callout ?? ""} ${cur.sql}`}
            exampleOutput={
              cur.resultRows.length > 0
                ? `Returns ${cur.resultRows.length} row(s): ${cur.resultCols.map((c, idx) => `${c}=${cur.resultRows[0]?.[idx] ?? ""}`).join(", ")}`
                : cur.errorMsg
                  ? `Expected Guard Error: ${cur.errorMsg}`
                  : undefined
            }
          />

          {cur.callout && (
            <div className="rounded-[var(--r-sm)] border border-[var(--line-mid)] border-l-4 border-l-[var(--accent)] bg-[var(--paper-2)] text-[var(--ink)] px-3 py-2 text-xs font-bold leading-snug">
              {cur.callout}
            </div>
          )}
        </div>

        {/* Result Set Card — Real-Time SQL Output Grid */}
        <div className="rounded-[var(--r)] border-2 border-[var(--ink)] bg-[var(--surface)] p-3.5 shadow-[var(--sh-sm)] space-y-2">
          <div className="flex items-center justify-between gap-2">
            <Label className="!text-[11px] flex items-center gap-1.5">
              <Table2 className="h-3.5 w-3.5 text-[#475569] dark:text-[#94a3b8]" />
              Live Query Result
            </Label>
            {cur.errorMsg ? (
              <span className="inline-flex items-center gap-1 rounded border border-[#dc2626] bg-[#fef2f2] dark:bg-[#450a0a] px-2 py-0.5 font-mono text-[9.5px] font-bold text-[#b91c1c] dark:text-[#fca5a5]">
                ERROR
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 rounded border border-[#cbd5e1] dark:border-[#343a44] bg-[#f8fafc] dark:bg-[#1e222a] px-2 py-0.5 font-mono text-[9.5px] font-bold text-[#334155] dark:text-[#cbd5e1]">
                <span className="h-1.5 w-1.5 rounded-full bg-[#10b981]" />
                OK · {cur.resultRows.length} row(s)
              </span>
            )}
          </div>

          {cur.errorMsg ? (
            <p className="rounded-[4px] border border-[#dc2626] bg-[#fef2f2] dark:bg-[#450a0a]/60 px-2.5 py-2 font-mono text-[11px] font-bold text-[#b91c1c] dark:text-[#fca5a5]">
              {cur.errorMsg}
            </p>
          ) : (
            <div className="rounded-[4px] border border-[#cbd5e1] dark:border-[#343a44] bg-white dark:bg-[#181c23] overflow-x-auto max-h-44">
              <table className="w-full border-collapse text-[11px] font-mono tabular-nums">
                <thead>
                  <tr className="border-b border-[#cbd5e1] dark:border-[#343a44] bg-[#eef2f6] dark:bg-[#232833] text-[#475569] dark:text-[#94a3b8]">
                    <th className="w-7 px-2 py-1 text-center font-bold border-r border-[#cbd5e1] dark:border-[#343a44]">
                      #
                    </th>
                    {cur.resultCols.map((c) => {
                      const isFilterCol = activeFilterCols.has(c.toLowerCase());
                      return (
                        <th
                          key={c}
                          className={`px-2.5 py-1 text-left font-bold border-r border-[#e2e8f0] dark:border-[#2e3440] last:border-r-0 whitespace-nowrap ${
                            isFilterCol ? "border-b-2 border-b-[#ea580c] text-[#9a3412] dark:text-[#fdba74]" : ""
                          }`}
                        >
                          {c}
                        </th>
                      );
                    })}
                  </tr>
                </thead>
                <tbody>
                  {cur.resultRows.length === 0 ? (
                    <tr>
                      <td
                        colSpan={cur.resultCols.length + 1}
                        className="px-2.5 py-2 text-center text-[10.5px] text-[var(--ink-3)]"
                      >
                        (0 rows returned)
                      </td>
                    </tr>
                  ) : (
                    cur.resultRows.map((row, idx) => {
                      const rsId = `rs-${idx}`;
                      const isLinkedRs = activeLink?.resultIdx === idx;
                      const isDimmed = hasRowHighlight && !isLinkedRs;
                      return (
                        <tr
                          key={idx}
                          onMouseEnter={() => scheduleHoverItem(rsId)}
                          onMouseLeave={() => scheduleHoverItem(null)}
                          onClick={() =>
                            setSelectedItemId((p) => (p === rsId ? null : rsId))
                          }
                          style={{ cursor: "pointer" }}
                          className={
                            isLinkedRs
                              ? "border-t border-[#ea580c] bg-[#ffedd5] dark:bg-[#7c2d12]/45 ring-2 ring-inset ring-[#ea580c] font-bold text-[#0f172a] dark:text-[#fff7ed]"
                              : isDimmed
                                ? "border-t border-[#e2e8f0] dark:border-[#2c323d] bg-[#fafafa] dark:bg-[#15181e] text-[#64748b] opacity-35 learn-smooth"
                                : "border-t border-[#e2e8f0] dark:border-[#2c323d] even:bg-[#f8fafc] dark:even:bg-[#1d222b] text-[#0f172a] dark:text-[#f1f5f9] hover:bg-[#ffedd5]/60 dark:hover:bg-[#7c2d12]/25 learn-smooth"
                          }
                        >
                        <td className="px-2 py-1 text-center text-[10px] text-[var(--ink-3)] border-r border-[#e2e8f0] dark:border-[#2c323d] bg-[#f8fafc] dark:bg-[#1e232c]">
                          {idx + 1}
                        </td>
                        {row.map((val, cIdx) => (
                          <td
                            key={cIdx}
                            className="px-2.5 py-1 border-r border-[#e2e8f0] dark:border-[#2c323d] last:border-r-0 whitespace-nowrap"
                          >
                            {val}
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
        viewBox="0 0 640 230"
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
        {(() => {
          const rootText = `ROOT: ${btree.root}`;
          const rootW = Math.max(190, Math.min(460, rootText.length * 7.2 + 28));
          return (
            <g transform={`translate(${320 - rootW / 2}, 12)`}>
              <rect
                width={rootW}
                height="32"
                rx="5"
                fill="#fadd7c"
                stroke="var(--ink)"
                strokeWidth="2"
              />
              <text
                x={rootW / 2}
                y="20"
                textAnchor="middle"
                fill="#111111"
                fontSize="11"
                fontWeight="900"
                fontFamily="ui-monospace, monospace"
              >
                {rootText}
              </text>
            </g>
          );
        })()}

        {/* Internal Nodes */}
        {btree.internals.map((node, idx) => {
          const w = Math.min(182, Math.floor(580 / internalCount) - 8);
          const cx = ((idx + 0.5) / internalCount) * 580 + 30;
          const maxChars = Math.max(10, Math.floor((w - 10) / 6.3));
          const twoLines = node.label.length > maxChars;
          const splitAt = twoLines ? Math.ceil(node.label.length / 2) : 0;
          return (
            <g key={`int-${idx}`} transform={`translate(${cx - w / 2}, 90)`}>
              <rect
                width={w}
                height={twoLines ? "38" : "34"}
                rx="5"
                fill={node.active ? "#fadd7c" : "var(--surface)"}
                stroke="var(--ink)"
                strokeWidth={node.active ? 2.5 : 1.5}
              />
              <text
                x={w / 2}
                y={twoLines ? "15" : "21"}
                textAnchor="middle"
                fill={node.active ? "#111111" : "var(--ink)"}
                fontSize={twoLines ? "9.5" : "10.5"}
                fontWeight="800"
                fontFamily="ui-monospace, monospace"
              >
                {twoLines ? (
                  <>
                    <tspan x={w / 2} dy="0">{node.label.slice(0, splitAt).trim()}</tspan>
                    <tspan x={w / 2} dy="11">{node.label.slice(splitAt).trim()}</tspan>
                  </>
                ) : (
                  node.label
                )}
              </text>
            </g>
          );
        })}

        {/* Leaf Nodes */}
        {btree.leaves.map((leaf, idx) => {
          const w = Math.min(156, Math.floor(600 / leafCount) - 6);
          const cx = ((idx + 0.5) / leafCount) * 600 + 20;
          const maxChars = Math.max(10, Math.floor((w - 10) / 6.1));
          const twoLines = leaf.label.length > maxChars;
          const splitAt = twoLines ? Math.ceil(leaf.label.length / 2) : 0;
          return (
            <g key={`leaf-${idx}`} transform={`translate(${cx - w / 2}, 164)`}>
              <rect
                width={w}
                height={twoLines ? "42" : "36"}
                rx="5"
                fill={leaf.active ? "#c9f07a" : "var(--surface)"}
                stroke="var(--ink)"
                strokeWidth={leaf.active ? 2.5 : 1.5}
              />
              <text
                x={w / 2}
                y={twoLines ? "16" : "22"}
                textAnchor="middle"
                fill={leaf.active ? "#111111" : "var(--ink)"}
                fontSize={twoLines ? "9" : "10"}
                fontWeight="800"
                fontFamily="ui-monospace, monospace"
              >
                {twoLines ? (
                  <>
                    <tspan x={w / 2} dy="0">{leaf.label.slice(0, splitAt).trim()}</tspan>
                    <tspan x={w / 2} dy="11">{leaf.label.slice(splitAt).trim()}</tspan>
                  </>
                ) : (
                  leaf.label
                )}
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
