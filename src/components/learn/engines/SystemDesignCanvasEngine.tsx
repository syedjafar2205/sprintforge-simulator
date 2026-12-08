"use client";

import { BeginnerExplainCard } from "./BeginnerExplainCard";

import React, { useEffect, useId, useRef, useState } from "react";
import {
  Activity,
  CheckCircle2,
  Clock,
  Maximize2,
  Minimize2,
} from "lucide-react";
import type {
  PacketKind,
  SysDesignVisualLesson,
  SysNodeSpec,
  TelemetryCardSpec,
} from "../../../domain/visual-syllabus/types";
import { Button, Mark } from "../../roleloop/ui";
import {
  getFriendlyStepTag,
  InteractiveFocusBar,
  StagePlaybackButton,
  StepTimelineBar,
  useStageFullscreen,
  type InteractiveItemSpec,
} from "./AlgoCanvasEngine";

export interface TelemetryStripProps {
  cards: TelemetryCardSpec[];
}

/**
 * Adaptive 4-5 card telemetry strip with green/amber/red left accent stripe.
 */
export function TelemetryStrip({ cards }: TelemetryStripProps) {
  if (!cards || cards.length === 0) return null;
  const colsClass =
    cards.length >= 5
      ? "grid-cols-2 sm:grid-cols-3 lg:grid-cols-5"
      : cards.length === 4
        ? "grid-cols-2 sm:grid-cols-4"
        : "grid-cols-2 sm:grid-cols-3";

  return (
    <div className={`grid ${colsClass} gap-2`}>
      {cards.map((card, idx) => {
        const stripe =
          card.status === "bad"
            ? "border-l-[#d4291b] bg-[var(--coral)]/15"
            : card.status === "warn"
              ? "border-l-[#f59e0b] bg-[var(--yellow)]/20"
              : "border-l-[#12804a] bg-[var(--acid)]/15";
        const valColor =
          card.status === "bad"
            ? "text-[var(--danger)]"
            : card.status === "warn"
              ? "text-[var(--warning)]"
              : "text-[var(--success)]";

        return (
          <div
            key={`${card.label}-${idx}`}
            className={`min-w-0 rounded-[var(--r-sm)] border-2 border-[var(--ink)] border-l-[6px] ${stripe} bg-[var(--surface)] px-2.5 py-2 shadow-[var(--sh-sm)]`}
          >
            <div className="truncate font-mono text-[9.5px] font-black uppercase tracking-wide text-[var(--ink-3)]">
              {card.label}
            </div>
            <div className={`truncate font-mono text-xs sm:text-sm font-black ${valColor}`}>
              {card.value}
            </div>
          </div>
        );
      })}
    </div>
  );
}

const PACKET_META: Record<
  PacketKind,
  { color: string; pillBg: string; pillText: string; dashed?: boolean }
> = {
  request: { color: "#8196f5", pillBg: "#8196f5", pillText: "#111111" },
  response: { color: "#12804a", pillBg: "#8be4b6", pillText: "#111111" },
  handshake: { color: "#d99b00", pillBg: "#fadd7c", pillText: "#111111" },
  heavy: { color: "#ea7a17", pillBg: "#fab775", pillText: "#111111" },
  health: { color: "#0ea5b7", pillBg: "#7cdbe4", pillText: "#111111" },
  miss: { color: "#7c65d6", pillBg: "#c9bcf5", pillText: "#111111", dashed: true },
  failed: { color: "#d4291b", pillBg: "#fa9387", pillText: "#111111", dashed: true },
};

function getNodeVisualStyle(state: SysNodeSpec["state"]) {
  switch (state) {
    case "active":
      return {
        fill: "#fadd7c",
        lip: "#c9a834",
        text: "#111111",
        sub: "#3a3210",
        glow: "#fadd7c",
      };
    case "cached":
      return {
        fill: "#8be4b6",
        lip: "#4fb482",
        text: "#111111",
        sub: "#124029",
        glow: "#8be4b6",
      };
    case "hot":
      return {
        fill: "#fa9387",
        lip: "#cc5b4e",
        text: "#111111",
        sub: "#4a130d",
        glow: "#fa9387",
      };
    case "added":
      return {
        fill: "#7cdbe4",
        lip: "#41a4ae",
        text: "#111111",
        sub: "#0d3b40",
        glow: "#7cdbe4",
      };
    default:
      return {
        fill: "var(--surface)",
        lip: "var(--surface-2)",
        text: "var(--ink)",
        sub: "var(--ink-3)",
        glow: "",
      };
  }
}

function getDiffChipStyle(diff: string): string {
  const t = diff.trim();
  if (t.startsWith("+")) return "bg-[var(--acid)] text-[#111]";
  if (t.startsWith("-") || t.startsWith("−") || t.startsWith("!")) {
    return "bg-[var(--coral)] text-[#111]";
  }
  if (t.startsWith("~")) return "bg-[var(--yellow)] text-[#111]";
  return "bg-[var(--cyan)] text-[#111]";
}

export interface SystemDesignCanvasEngineProps {
  lesson: SysDesignVisualLesson;
  stepIdx: number;
  onStepChange: (idx: number) => void;
  autoplay: boolean;
  playCompleted?: boolean;
  onToggleAutoplay: () => void;
  paused: boolean;
  onTogglePaused: () => void;
  onReplay: () => void;
  replayNonce?: number;
  nextLessonTitle?: string;
  onNextLesson?: () => void;
}

export function SystemDesignCanvasEngine({
  lesson,
  stepIdx,
  onStepChange,
  autoplay,
  playCompleted = false,
  onToggleAutoplay,
  paused,
  replayNonce = 0,
  nextLessonTitle,
  onNextLesson,
}: SystemDesignCanvasEngineProps) {
  const uid = useId().replace(/:/g, "");
  const svgRef = useRef<SVGSVGElement | null>(null);
  const { stageWrapperRef, isFullscreen, toggleFullscreen } = useStageFullscreen();
  const [selectedItemId, setSelectedItemId] = useState<string | null>(null);
  const [hoveredItemId, setHoveredItemId] = useState<string | null>(null);

  const total = lesson.steps.length;
  const clamped = Math.max(0, Math.min(stepIdx, Math.max(0, total - 1)));
  const cur = lesson.steps[clamped];

  useEffect(() => {
    setSelectedItemId(null);
    setHoveredItemId(null);
  }, [lesson.id, clamped]);

  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    if (paused) {
      if (typeof svg.pauseAnimations === "function") {
        svg.pauseAnimations();
      }
    } else if (typeof svg.unpauseAnimations === "function") {
      svg.unpauseAnimations();
    }
  }, [paused, clamped, lesson.id, replayNonce]);

  if (!cur) return null;

  const tagColor =
    cur.tag === "WATCH OUT" || cur.tag === "PROBLEM"
      ? "coral"
      : cur.tag === "SCALE" || cur.tag === "TECHNIQUE"
        ? "acid"
        : "yellow";

  // Normalize node coordinates cleanly inside 760x390 SVG
  const maxX = Math.max(100, ...cur.nodes.map((n) => n.x));
  const maxY = Math.max(100, ...cur.nodes.map((n) => n.y));
  const nodePos = new Map<string, { cx: number; cy: number; node: SysNodeSpec }>();

  for (const node of cur.nodes) {
    const nx = maxX <= 100 ? node.x / 100 : node.x / maxX;
    const ny = maxY <= 100 ? node.y / 100 : node.y / maxY;
    const cx = Math.max(84, Math.min(736, 86 + nx * 648));
    const cy = Math.max(54, Math.min(384, 58 + ny * 316));
    nodePos.set(node.id, { cx, cy, node });
  }

  // Track parallel/bidirectional edges to offset curves cleanly
  const pairCounts = new Map<string, number>();
  for (const p of cur.packets) {
    const key = [p.fromId, p.toId].sort().join("::");
    pairCounts.set(key, (pairCounts.get(key) ?? 0) + 1);
  }
  const pairSeen = new Map<string, number>();

  const gridId = `sys-grid-${uid}`;
  const shadowId = `sys-shadow-${uid}`;
  const glowId = `sys-glow-${uid}`;

  return (
    <div className="space-y-3">
      {/* Adaptive 4-5 Card Telemetry Strip */}
      <TelemetryStrip cards={cur.telemetry} />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Left 7 Columns: Isometric Network Stage + Legend/Controls Dock + Step Bar */}
        <div className="lg:col-span-7 min-w-0 space-y-3">
          <div
            ref={stageWrapperRef}
            className={
              isFullscreen
                ? "fixed inset-0 z-50 flex flex-col bg-[var(--paper)] p-4 sm:p-6 overflow-auto"
                : "rounded-[var(--r)] border-2 border-[var(--ink)] bg-[var(--canvas)] shadow-[var(--sh)] overflow-hidden"
            }
          >
            {/* Stage Header */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-[var(--ink)] bg-[var(--paper-2)] px-3 py-2">
              <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                <Mark color="cyan" className="!text-[10px]">
                  How Requests Travel Live
                </Mark>
                {paused && (
                  <Mark color="coral" className="!text-[9px]">
                    PAUSED
                  </Mark>
                )}
              </div>
              <StagePlaybackButton
                playing={autoplay && !paused}
                playCompleted={playCompleted}
                onPlayAction={onToggleAutoplay}
              />
            </div>

            {/* Isometric SVG Network Canvas */}
            <div className="bg-[var(--paper)] p-2 sm:p-3">
              <svg
                key={`${lesson.id}-${replayNonce}`}
                ref={svgRef}
                viewBox="0 0 820 440"
                className="w-full h-auto block rounded-[var(--r-sm)] border-2 border-[var(--ink)] bg-[var(--paper-2)]"
                role="img"
                aria-label={`System design architecture diagram for ${cur.title}`}
              >
                <defs>
                  <pattern
                    id={gridId}
                    width="52"
                    height="30"
                    patternUnits="userSpaceOnUse"
                  >
                    <path
                      d="M 26 0 L 52 15 L 26 30 L 0 15 Z"
                      fill="none"
                      stroke="var(--line-soft)"
                      strokeWidth="1"
                    />
                  </pattern>
                  <pattern id={`${gridId}-dots`} width="10" height="10" patternUnits="userSpaceOnUse">
                    <circle cx="3" cy="3" r="1.2" fill="#111111" fillOpacity="0.14" />
                  </pattern>
                  <pattern id={`${gridId}-hatch`} width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
                    <line x1="0" y1="0" x2="0" y2="8" stroke="#111111" strokeOpacity="0.16" strokeWidth="2" />
                  </pattern>
                  <filter id={shadowId} x="-10%" y="-10%" width="125%" height="128%">
                    <feDropShadow
                      dx="3"
                      dy="4"
                      stdDeviation="0"
                      floodColor="var(--shadow-color)"
                      floodOpacity="0.85"
                    />
                  </filter>
                  <filter id={glowId} x="-30%" y="-30%" width="160%" height="160%">
                    <feGaussianBlur stdDeviation="4" result="blur" />
                    <feMerge>
                      <feMergeNode in="blur" />
                      <feMergeNode in="SourceGraphic" />
                    </feMerge>
                  </filter>
                </defs>

                <rect width="820" height="440" fill={`url(#${gridId})`} />

                {/* Connection Edges + Animated Packet Markers */}
                {cur.packets.map((pkt, idx) => {
                  const from = nodePos.get(pkt.fromId);
                  const to = nodePos.get(pkt.toId);
                  if (!from || !to) return null;

                  const pairKey = [pkt.fromId, pkt.toId].sort().join("::");
                  const totalInPair = pairCounts.get(pairKey) ?? 1;
                  const seenIdx = pairSeen.get(pairKey) ?? 0;
                  pairSeen.set(pairKey, seenIdx + 1);

                  const [canonAId, canonBId] =
                    pkt.fromId <= pkt.toId
                      ? [pkt.fromId, pkt.toId]
                      : [pkt.toId, pkt.fromId];
                  const canonA = nodePos.get(canonAId) ?? from;
                  const canonB = nodePos.get(canonBId) ?? to;
                  const cdx = canonB.cx - canonA.cx;
                  const cdy = canonB.cy - canonA.cy;
                  const dist = Math.hypot(cdx, cdy) || 1;
                  const nx = -cdy / dist;
                  const ny = cdx / dist;

                  const curveOffset =
                    totalInPair === 1
                      ? 0
                      : (seenIdx - (totalInPair - 1) / 2) * 128;

                  const ctrlX = (from.cx + to.cx) / 2 + nx * curveOffset;
                  const ctrlY = (from.cy + to.cy) / 2 + ny * curveOffset;
                  const pathD =
                    from.cx === to.cx && from.cy === to.cy
                      ? `M ${from.cx} ${from.cy - 28} C ${from.cx + 60} ${from.cy - 75}, ${from.cx - 60} ${from.cy - 75}, ${from.cx} ${from.cy - 28}`
                      : `M ${from.cx} ${from.cy} Q ${ctrlX} ${ctrlY} ${to.cx} ${to.cy}`;

                  const meta = PACKET_META[pkt.kind];
                  const pathId = `pkt-path-${uid}-${clamped}-${replayNonce}-${idx}`;

                  return (
                    <g key={pathId}>
                      <path
                        id={pathId}
                        d={pathD}
                        fill="none"
                        stroke={meta.color}
                        strokeWidth="2.5"
                        className={meta.dashed ? "learn-flow-edge" : "learn-smooth"}
                        strokeOpacity="0.92"
                      />

                      {/* Animated Packet Dot */}
                      <g filter={`url(#${glowId})`}>
                        <circle
                          r="6.5"
                          fill={meta.pillBg}
                          stroke="var(--ink)"
                          strokeWidth="2"
                        >
                          <animateMotion
                            dur={pkt.kind === "heavy" ? "2.6s" : "1.8s"}
                            begin={`${idx * 0.22}s`}
                            repeatCount="indefinite"
                          >
                            <mpath href={`#${pathId}`} />
                          </animateMotion>
                        </circle>
                      </g>
                    </g>
                  );
                })}

                {/* System Component Nodes */}
                {cur.nodes.map((node) => {
                  const pos = nodePos.get(node.id);
                  if (!pos) return null;
                  const st = getNodeVisualStyle(node.state);
                  const splitNodeLines = (txt: string, maxChars: number): string[] => {
                    const clean = txt.trim();
                    if (clean.length <= maxChars) return [clean];
                    const mid = Math.floor(clean.length / 2);
                    let splitAt = -1;
                    let bestDist = Infinity;
                    for (let i = 2; i < clean.length - 2; i++) {
                      const ch = clean[i];
                      if (ch === " " || ch === "," || ch === "/" || ch === "-") {
                        const d = Math.abs(i - mid);
                        if (d < bestDist) {
                          bestDist = d;
                          splitAt = ch === " " ? i : i + 1;
                        }
                      }
                    }
                    if (splitAt > 1 && splitAt < clean.length - 1) {
                      return [clean.slice(0, splitAt).trim(), clean.slice(splitAt).trim()];
                    }
                    return [clean.slice(0, maxChars).trim(), clean.slice(maxChars).trim()];
                  };
                  const labelLines = splitNodeLines(node.label, 18);
                  const subLines = splitNodeLines(node.sub, 22);
                  const w = Math.min(
                    168,
                    Math.max(
                      126,
                      Math.max(...labelLines.map((l) => l.length)) * 7.0 + 22,
                      Math.max(...subLines.map((l) => l.length)) * 5.9 + 20
                    )
                  );
                  const h = labelLines.length > 1 || subLines.length > 1 ? 62 : 52;
                  const x = Math.max(8, Math.min(820 - w - 8, pos.cx - w / 2));
                  const cxBox = x + w / 2;
                  const y = Math.max(18, Math.min(440 - h - 12, pos.cy - h / 2));
                  const itemId = `sysnode-${node.id}`;
                  const isSel = selectedItemId === itemId || hoveredItemId === itemId;
                  const pillWidth = node.loadPill
                    ? Math.max(48, Math.min(156, node.loadPill.length * 6.0 + 14))
                    : 48;

                  return (
                    <g
                      key={node.id}
                      onMouseEnter={() => setHoveredItemId(itemId)}
                      onMouseLeave={() =>
                        setHoveredItemId((curr) => (curr === itemId ? null : curr))
                      }
                      onClick={() =>
                        setSelectedItemId((p) => (p === itemId ? null : itemId))
                      }
                      role="button"
                      tabIndex={0}
                      aria-label={`Inspect ${node.label}`}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          setSelectedItemId((p) => (p === itemId ? null : itemId));
                        }
                      }}
                      style={{ cursor: "pointer" }}
                    >
                      {/* Status Glow Halo */}
                      {st.glow && (
                        <rect
                          x={x - 5}
                          y={y - 5}
                          width={w + 10}
                          height={h + 12}
                          rx="10"
                          fill="none"
                          stroke={st.glow}
                          strokeWidth="3"
                          strokeOpacity="0.65"
                          filter={`url(#${glowId})`}
                        />
                      )}

                      {/* 3D Isometric Bottom Extrusion Lip */}
                      <rect
                        x={x}
                        y={y + 6}
                        width={w}
                        height={h}
                        rx="6"
                        fill={st.lip}
                        stroke="var(--ink)"
                        strokeWidth="2"
                      />

                      {/* Main Component Card */}
                      <rect
                        x={x}
                        y={y}
                        width={w}
                        height={h}
                        rx="6"
                        fill={st.fill}
                        stroke={isSel ? "#2645e8" : "var(--ink)"}
                        strokeWidth={isSel ? "3.5" : "2"}
                        filter={`url(#${shadowId})`}
                      />
                      {node.state !== "idle" && (
                        <rect
                          x={x}
                          y={y}
                          width={w}
                          height={h}
                          rx="6"
                          fill={`url(#${
                            node.state === "cached" || node.state === "added"
                              ? `${gridId}-dots`
                              : `${gridId}-hatch`
                          })`}
                        />
                      )}

                      <text
                        x={cxBox}
                        y={labelLines.length > 1 ? y + 17 : y + 23}
                        textAnchor="middle"
                        fill={st.text}
                        fontSize={labelLines.length > 1 ? "10.5" : "11.5"}
                        fontWeight="900"
                        fontFamily="ui-sans-serif, system-ui, sans-serif"
                      >
                        {labelLines.map((ln, lIdx) => (
                          <tspan key={lIdx} x={cxBox} dy={lIdx === 0 ? 0 : 12}>
                            {ln}
                          </tspan>
                        ))}
                      </text>
                      <text
                        x={cxBox}
                        y={labelLines.length > 1 ? y + 44 : y + 40}
                        textAnchor="middle"
                        fill={st.sub}
                        fontSize="9"
                        fontWeight="700"
                        fontFamily="ui-monospace, monospace"
                      >
                        {subLines.map((ln, lIdx) => (
                          <tspan key={lIdx} x={cxBox} dy={lIdx === 0 ? 0 : 10}>
                            {ln}
                          </tspan>
                        ))}
                      </text>

                      {/* Optional Load / Status Pill */}
                      {node.loadPill && (
                        <g transform={`translate(${Math.min(814, x + w - 4)}, ${Math.max(4, y - 9)})`}>
                          <rect
                            x={-pillWidth}
                            y="0"
                            width={pillWidth}
                            height="17"
                            rx="4"
                            fill={node.state === "hot" ? "#d4291b" : "var(--ink)"}
                            stroke="var(--ink)"
                            strokeWidth="1.5"
                          />
                          <text
                            x={-pillWidth / 2}
                            y="11.5"
                            textAnchor="middle"
                            fill="#ffffff"
                            fontSize="8.8"
                            fontWeight="900"
                            fontFamily="ui-monospace, monospace"
                          >
                            {node.loadPill}
                          </text>
                        </g>
                      )}
                    </g>
                  );
                })}

                {/* Collision-Aware Packet Label Pills Rendered Above Edges & Nodes */}
                {(() => {
                  const pillSeen = new Map<string, number>();
                  const placedPills: Array<{ x: number; y: number; w: number }> = [];
                  return cur.packets.map((pkt, idx) => {
                    const from = nodePos.get(pkt.fromId);
                    const to = nodePos.get(pkt.toId);
                    if (!from || !to) return null;
                    const pairKey = [pkt.fromId, pkt.toId].sort().join("::");
                    const totalInPair = pairCounts.get(pairKey) ?? 1;
                    const seenIdx = pillSeen.get(pairKey) ?? 0;
                    pillSeen.set(pairKey, seenIdx + 1);

                    const [canonAId, canonBId] =
                      pkt.fromId <= pkt.toId
                        ? [pkt.fromId, pkt.toId]
                        : [pkt.toId, pkt.fromId];
                    const canonA = nodePos.get(canonAId) ?? from;
                    const canonB = nodePos.get(canonBId) ?? to;
                    const cdx = canonB.cx - canonA.cx;
                    const cdy = canonB.cy - canonA.cy;
                    const dist = Math.hypot(cdx, cdy) || 1;
                    const nx = -cdy / dist;
                    const ny = cdx / dist;
                    const curveOffset =
                      totalInPair === 1
                        ? 0
                        : (seenIdx - (totalInPair - 1) / 2) * 128;
                    const ctrlX = (from.cx + to.cx) / 2 + nx * curveOffset;
                    const ctrlY = (from.cy + to.cy) / 2 + ny * curveOffset;
                    const t = 0.5;
                    let pillX =
                      from.cx === to.cx && from.cy === to.cy
                        ? from.cx
                        : 0.25 * from.cx + 0.5 * ctrlX + 0.25 * to.cx;
                    let pillY =
                      from.cx === to.cx && from.cy === to.cy
                        ? from.cy - 56
                        : 0.25 * from.cy + 0.5 * ctrlY + 0.25 * to.cy;
                    if (Math.abs(from.cy - to.cy) < 28 && totalInPair === 1) {
                      pillY -= 19;
                    }

                    const pillW = Math.min(
                      196,
                      Math.max(68, pkt.label.length * 6.3 + 18)
                    );
                    // Nudge away from any node card + top corner loadPill badge
                    nodePos.forEach((nPos) => {
                      const withinX = Math.abs(pillX - nPos.cx) < 64 + pillW / 2;
                      const withinY = pillY > nPos.cy - 48 && pillY < nPos.cy + 38;
                      if (withinX && withinY) {
                        pillY = pillY >= nPos.cy ? nPos.cy + 46 : nPos.cy - 54;
                      }
                    });
                    // Separate against other pills vertically if close
                    for (const prev of placedPills) {
                      if (
                        Math.abs(pillX - prev.x) < (pillW + prev.w) / 2 + 8 &&
                        Math.abs(pillY - prev.y) < 26
                      ) {
                        pillY = prev.y + (pillY >= prev.y ? 28 : -28);
                      }
                    }
                    pillX = Math.max(pillW / 2 + 8, Math.min(820 - pillW / 2 - 8, pillX));
                    pillY = Math.max(16, Math.min(424, pillY));
                    placedPills.push({ x: pillX, y: pillY, w: pillW });

                    const meta = PACKET_META[pkt.kind];
                    return (
                      <g
                        key={`pill-${idx}`}
                        transform={`translate(${pillX}, ${pillY})`}
                      >
                        <g className="learn-pop-in">
                          <rect
                            x={-pillW / 2}
                            y="-10"
                            width={pillW}
                            height="19"
                            rx="4"
                            fill={meta.pillBg}
                            stroke="var(--ink)"
                            strokeWidth="1.5"
                          />
                          <text
                            x="0"
                            y="3"
                            textAnchor="middle"
                            fill={meta.pillText}
                            fontSize="9.5"
                            fontWeight="900"
                            fontFamily="ui-monospace, monospace"
                          >
                            {pkt.label}
                          </text>
                        </g>
                      </g>
                    );
                  });
                })()}
              </svg>
            </div>

            {/* Bottom-Left Packet Legend + Bottom-Right Controls Dock */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-t-2 border-[var(--ink)] bg-[var(--paper-2)] px-3 py-2">
              <div className="flex flex-wrap items-center gap-2">
                {lesson.packetLegend.map((item) => {
                  const meta = PACKET_META[item.kind];
                  return (
                    <span
                      key={`${item.kind}-${item.label}`}
                      className="inline-flex items-center gap-1.5 rounded-[var(--r-sm)] border border-[var(--ink)] bg-[var(--surface)] px-2 py-0.5 font-mono text-[10px] font-bold text-[var(--ink)]"
                    >
                      <span
                        className="h-2.5 w-2.5 rounded-full border border-black shrink-0"
                        style={{ backgroundColor: meta.pillBg }}
                      />
                      {item.label}
                    </span>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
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

            <InteractiveFocusBar
              items={cur.nodes.map((n) => {
                const touching = cur.packets.filter((pk) => pk.fromId === n.id || pk.toId === n.id);
                return {
                  id: `sysnode-${n.id}`,
                  badge: n.label,
                  title: `${n.label} (${n.sub})${n.loadPill ? ` · ${n.loadPill}` : ""}`,
                  detail:
                    touching.length > 0
                      ? `Currently handling: ${touching.map((pk) => `${pk.fromId} -> ${pk.toId} (${pk.label})`).join("; ")}.`
                      : `Component status on this step: ${n.state}.`,
                };
              })}
              selectedId={hoveredItemId ?? selectedItemId}
              onSelectId={setSelectedItemId}
              promptText="Hover or tap any server, browser, cache, or database box above to inspect its role & live traffic"
            />
          </div>

          {/* Step Timeline */}
          <StepTimelineBar
            steps={lesson.steps}
            stepIdx={clamped}
            onStepChange={onStepChange}
          />
        </div>

        {/* Right 5 Columns: Narrative + What Changed + Auto-Checked You'll Learn */}
        <div className="lg:col-span-5 min-w-0 space-y-3">
          {/* Step Narrative Card */}
          <div className="rounded-[var(--r)] border-2 border-[var(--ink)] bg-[var(--canvas)] p-4 shadow-[var(--sh)] space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <Mark color={tagColor} className="!text-[10px]">
                  Step {clamped + 1} of {total} · {getFriendlyStepTag(cur.tag)}
                </Mark>
                <Mark color="surface" className="!text-[10px]">
                  <Clock className="h-3 w-3" />
                  {lesson.duration} · {lesson.difficulty}
                </Mark>
              </div>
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
              searchSource={`${cur.title} ${cur.explanation} ${cur.callout ?? ""} ${cur.whatChanged.join(" ")}`}
              exampleOutput={
                cur.whatChanged.length > 0
                  ? `Step flow update: ${cur.whatChanged.join(" • ")}`
                  : undefined
              }
            />

            {cur.callout && (
              <div
                className={`rounded-[var(--r-sm)] border-2 border-[var(--ink)] px-3 py-2 text-xs font-bold text-[#111] leading-snug ${
                  cur.calloutTitle === "Watch out"
                    ? "bg-[var(--coral)]"
                    : cur.calloutTitle === "Good to know"
                      ? "bg-[var(--cyan)]"
                      : "bg-[var(--yellow)]"
                }`}
              >
                <span className="font-black uppercase tracking-wide text-[10px] mr-1.5">
                  {cur.calloutTitle ?? "Key idea"}:
                </span>
                {cur.callout}
              </div>
            )}

            {/* What Changed Diff Chips */}
            {cur.whatChanged.length > 0 && (
              <div className="space-y-1.5 pt-1 border-t border-[var(--line-soft)]">
                <span className="font-mono text-[10px] font-black uppercase tracking-wide text-[var(--ink-3)]">
                  What changed
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {cur.whatChanged.map((diff, idx) => (
                    <span
                      key={`${diff}-${idx}`}
                      className={`rounded-[var(--r-sm)] border-2 border-[var(--ink)] px-2 py-0.5 font-mono text-[10.5px] font-black ${getDiffChipStyle(diff)}`}
                    >
                      {diff}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Auto-Checked You'll Learn Card */}
          <div className="rounded-[var(--r)] border-2 border-[var(--ink)] bg-[var(--paper-2)] p-4 shadow-[var(--sh-sm)] space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-black uppercase tracking-wide text-[var(--ink)]">
                <Activity className="h-3.5 w-3.5 text-[var(--accent)]" />
                You&apos;ll learn
              </span>
              <span className="font-mono text-[10px] font-bold text-[var(--ink-3)]">
                Auto-checked as you step
              </span>
            </div>

            <ul className="space-y-2">
              {lesson.goals.map((goal, idx) => {
                const threshold =
                  total <= 1
                    ? 0
                    : Math.round(
                        (idx / Math.max(1, lesson.goals.length - 1)) *
                          (total - 1)
                      );
                const unlocked = clamped >= threshold;
                return (
                  <li
                    key={goal}
                    className={`flex items-start gap-2 rounded-[var(--r-sm)] border px-2.5 py-1.5 text-xs transition-all ${
                      unlocked
                        ? "border-[var(--ink)] bg-[var(--surface)] font-bold text-[var(--ink)]"
                        : "border-transparent bg-transparent text-[var(--ink-3)]"
                    }`}
                  >
                    <CheckCircle2
                      className={`h-4 w-4 shrink-0 mt-0.5 ${
                        unlocked ? "text-[var(--success)]" : "opacity-35"
                      }`}
                    />
                    <span className="leading-snug">{goal}</span>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
