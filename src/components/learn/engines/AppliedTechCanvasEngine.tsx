"use client";

import React, { useEffect, useId, useRef, useState } from "react";
import {
  CheckCircle2,
  Cpu,
  Maximize2,
  Minimize2,
  Terminal,
} from "lucide-react";
import type { AppliedVisualLesson } from "../../../domain/visual-syllabus/types";
import { Button, Label, Mark } from "../../roleloop/ui";
import {
  InteractiveFocusBar,
  LineCodeCard,
  StagePlaybackButton,
  StepTimelineBar,
  useStageFullscreen,
} from "./AlgoCanvasEngine";
import { TelemetryStrip } from "./SystemDesignCanvasEngine";

export interface AppliedTechCanvasEngineProps {
  lesson: AppliedVisualLesson;
  stepIdx: number;
  onStepChange: (idx: number) => void;
  autoplay: boolean;
  playCompleted?: boolean;
  onToggleAutoplay: () => void;
  paused: boolean;
  onTogglePaused: () => void;
  onReplay: () => void;
  replayNonce?: number;
  onOpenRunnableSandbox: (code: string, lang: "python" | "javascript") => void;
}

const DOMAIN_BADGES: Record<AppliedVisualLesson["domainKind"], { label: string; color: string }> = {
  backend: { label: "Backend API Request Flow", color: "orange" },
  js_react: { label: "Browser JS & React Flow", color: "lavender" },
  devops: { label: "Deploy & Server Pipeline", color: "acid" },
  tools: { label: "Engineering Team Flow", color: "yellow" },
  ml: { label: "Machine Learning Flow", color: "pink" },
  llm: { label: "AI & Smart Search Flow", color: "cyan" },
};

function getStageVisualStyle(state: "idle" | "active" | "done" | "error") {
  switch (state) {
    case "active":
      return {
        fill: "#fadd7c",
        lip: "#cca832",
        text: "#111111",
        sub: "#382f0e",
        glow: "#fadd7c",
      };
    case "done":
      return {
        fill: "#c9f07a",
        lip: "#8ebb3c",
        text: "#111111",
        sub: "#1f3509",
        glow: "",
      };
    case "error":
      return {
        fill: "#fa9387",
        lip: "#ca574a",
        text: "#111111",
        sub: "#4a110a",
        glow: "#fa9387",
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

/**
 * Interactive Visual Canvas for Backend APIs, JS/React, DevOps, Company Tools, ML, and LLMs.
 */
export function AppliedTechCanvasEngine({
  lesson,
  stepIdx,
  onStepChange,
  autoplay,
  playCompleted = false,
  onToggleAutoplay,
  paused,
  replayNonce = 0,
  onOpenRunnableSandbox,
}: AppliedTechCanvasEngineProps) {
  const uid = useId().replace(/:/g, "");
  const svgRef = useRef<SVGSVGElement | null>(null);
  const { stageWrapperRef, isFullscreen, toggleFullscreen } = useStageFullscreen();
  const [selectedItemId, setSelectedItemId] = useState<string | null>(null);

  const total = lesson.steps.length;
  const clamped = Math.max(0, Math.min(stepIdx, Math.max(0, total - 1)));
  const cur = lesson.steps[clamped];
  const domainKind = lesson.domainKind;

  useEffect(() => {
    setSelectedItemId(null);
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

  const domainMeta = DOMAIN_BADGES[domainKind];
  const tagColor =
    cur.tag === "WATCH OUT"
      ? "coral"
      : cur.tag === "FLOW" || cur.tag === "TRACE"
        ? "acid"
        : cur.tag === "STATE"
          ? "cyan"
          : "yellow";

  const stages = cur.stages;
  const perRow = stages.length <= 4 ? Math.max(1, stages.length) : 4;
  const rows = Math.ceil(stages.length / perRow);
  const svgW = 680;
  const svgH = rows <= 1 ? 232 : 332;
  const cardW = perRow <= 2 ? 185 : perRow === 3 ? 168 : 138;
  const cardH = 66;

  // Compute deterministic coordinates per stage with breathing room for track metaphors
  const stageCenters = stages.map((st, idx) => {
    const r = Math.floor(idx / perRow);
    const c = idx % perRow;
    const rowSliceCount =
      r === rows - 1 ? stages.length - r * perRow : perRow;
    const gap = rowSliceCount <= 2 ? 68 : rowSliceCount === 3 ? 44 : 26;
    const totalRowW = rowSliceCount * cardW + (rowSliceCount - 1) * gap;
    const startX = (svgW - totalRowW) / 2;
    const x = startX + c * (cardW + gap) + cardW / 2;
    const y = rows <= 1 ? 124 : r === 0 ? 96 : 246;
    return { st, idx, cx: x, cy: y };
  });

  // Identify active edge for glowing pulse
  const activeIdx = stages.findIndex(
    (s) => s.state === "active" || s.state === "error"
  );

  const gridId = `app-grid-${uid}`;
  const shadowId = `app-shadow-${uid}`;
  const glowId = `app-glow-${uid}`;
  const arrowId = `app-arrow-${uid}`;

  const sandboxLang: "python" | "javascript" =
    lesson.codeLang === "python" ? "python" : "javascript";

  return (
    <div className="space-y-3">
      {/* Adaptive Telemetry Strip */}
      <TelemetryStrip cards={cur.telemetry} />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Left 7 Columns: SVG Pipeline Stage + Live State Inspector + Step Bar */}
        <div className="lg:col-span-7 min-w-0 space-y-3">
          <div
            ref={stageWrapperRef}
            className={
              isFullscreen
                ? "fixed inset-0 z-50 flex flex-col bg-[var(--paper)] p-4 sm:p-6 overflow-auto"
                : "rounded-[var(--r)] border-2 border-[var(--ink)] bg-[var(--surface)] shadow-[var(--sh)] overflow-hidden"
            }
          >
            {/* Stage Controls Toolbar */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-[var(--ink)] bg-[var(--paper-2)] px-3 py-2">
              <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                <Mark color={domainMeta.color} className="!text-[10px]">
                  {domainMeta.label}
                </Mark>
                {paused && (
                  <Mark color="coral" className="!text-[9px]">
                    PAUSED
                  </Mark>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-1">
                <StagePlaybackButton
                  playing={autoplay && !paused}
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

            {/* Interactive SVG Stage */}
            <div className="bg-[var(--paper)] p-2 sm:p-3">
              <svg
                key={`${lesson.id}-${replayNonce}`}
                ref={svgRef}
                viewBox={`0 0 ${svgW} ${svgH}`}
                className="w-full h-auto block rounded-[var(--r-sm)] border-2 border-[var(--ink)] bg-[var(--paper-2)]"
                role="img"
                aria-label={`Pipeline flow diagram for ${cur.title}`}
              >
                <defs>
                  <pattern
                    id={gridId}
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
                  <pattern id={`${gridId}-dots`} width="10" height="10" patternUnits="userSpaceOnUse">
                    <circle cx="3" cy="3" r="1.2" fill="#111111" fillOpacity="0.14" />
                  </pattern>
                  <pattern id={`${gridId}-hatch`} width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
                    <line x1="0" y1="0" x2="0" y2="8" stroke="#111111" strokeOpacity="0.16" strokeWidth="2" />
                  </pattern>
                  <filter id={shadowId} x="-10%" y="-10%" width="125%" height="128%">
                    <feDropShadow
                      dx="3"
                      dy="3"
                      stdDeviation="0"
                      floodColor="var(--shadow-color)"
                      floodOpacity="0.85"
                    />
                  </filter>
                  <filter id={glowId} x="-35%" y="-35%" width="170%" height="170%">
                    <feGaussianBlur stdDeviation="4.5" result="blur" />
                    <feMerge>
                      <feMergeNode in="blur" />
                      <feMergeNode in="SourceGraphic" />
                    </feMerge>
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
                </defs>

                <rect width={svgW} height={svgH} fill={`url(#${gridId})`} />

                {/* Track-Specific Ambient Visual Metaphor Layer */}
                {domainKind === "backend" && (
                  <g aria-hidden="true">
                    {/* Network Tiers & Latency Swimlane Guide */}
                    <line
                      x1="28"
                      y1={svgH - 22}
                      x2={svgW - 28}
                      y2={svgH - 22}
                      stroke="var(--line-mid)"
                      strokeWidth="1.5"
                      strokeDasharray="4 4"
                    />
                    {[
                      { x: 42, lbl: "CLIENT REQ" },
                      { x: 245, lbl: "AUTH & ROUTE" },
                      { x: 465, lbl: "DB / CACHE" },
                      { x: 618, lbl: "JSON RES" },
                    ].map((lane) => (
                      <text
                        key={lane.lbl}
                        x={lane.x}
                        y={svgH - 9}
                        textAnchor="middle"
                        fill="var(--ink-3)"
                        fontSize="8.5"
                        fontWeight="800"
                        fontFamily="ui-monospace, monospace"
                      >
                        {lane.lbl}
                      </text>
                    ))}
                  </g>
                )}

                {domainKind === "js_react" && (
                  <g aria-hidden="true">
                    {/* Animated Browser Event Loop Orbit Dial in bottom-left */}
                    <g transform={`translate(46, ${svgH - 24})`}>
                      <circle r="13" fill="var(--surface)" stroke="var(--ink)" strokeWidth="1.5" />
                      <circle
                        r="9"
                        fill="none"
                        stroke="#7c3aed"
                        strokeWidth="2.5"
                        strokeDasharray="16 12"
                      >
                        <animateTransform
                          attributeName="transform"
                          type="rotate"
                          from="0"
                          to="360"
                          dur="2.4s"
                          repeatCount="indefinite"
                        />
                      </circle>
                      <text
                        x="20"
                        y="3.5"
                        fill="var(--ink-3)"
                        fontSize="8.5"
                        fontWeight="800"
                        fontFamily="ui-monospace, monospace"
                      >
                        EVENT LOOP TICK · VIRTUAL DOM DIFF
                      </text>
                    </g>
                  </g>
                )}

                {domainKind === "devops" && stageCenters.length > 0 && (
                  <g aria-hidden="true">
                    {/* Continuous CI/CD Conveyor Track Rail */}
                    <rect
                      x="24"
                      y={svgH - 26}
                      width={svgW - 48}
                      height="10"
                      rx="5"
                      fill="var(--surface-2)"
                      stroke="var(--ink)"
                      strokeWidth="1.5"
                    />
                    <line
                      x1="34"
                      y1={svgH - 21}
                      x2={svgW - 34}
                      y2={svgH - 21}
                      stroke="#12804a"
                      strokeWidth="2"
                      strokeDasharray="10 8"
                    >
                      <animate
                        attributeName="stroke-dashoffset"
                        from="0"
                        to="-36"
                        dur="1.1s"
                        repeatCount="indefinite"
                      />
                    </line>
                    <text
                      x={svgW / 2}
                      y={svgH - 5}
                      textAnchor="middle"
                      fill="var(--ink-3)"
                      fontSize="8.5"
                      fontWeight="800"
                      fontFamily="ui-monospace, monospace"
                    >
                      CI/CD CONTAINER DEPLOY PIPELINE · ROLLING HEALTH CHECK
                    </text>
                  </g>
                )}

                {domainKind === "ml" && (
                  <g aria-hidden="true">
                    {/* Animated Gradient Descent Loss Curve Along Bottom */}
                    <path
                      id={`ml-loss-${uid}-${replayNonce}`}
                      d={`M 36 ${svgH - 36} Q 180 ${svgH - 30} 320 ${svgH - 18} T 644 ${svgH - 12}`}
                      fill="none"
                      stroke="#ec4899"
                      strokeWidth="2"
                      strokeDasharray="4 3"
                    />
                    <circle r="4.5" fill="#ec4899" stroke="var(--ink)" strokeWidth="1.5">
                      <animateMotion dur="2.6s" repeatCount="indefinite">
                        <mpath href={`#ml-loss-${uid}-${replayNonce}`} />
                      </animateMotion>
                    </circle>
                    <text
                      x={svgW - 34}
                      y={svgH - 20}
                      textAnchor="end"
                      fill="var(--ink-3)"
                      fontSize="8.5"
                      fontWeight="800"
                      fontFamily="ui-monospace, monospace"
                    >
                      GRADIENT LOSS DESCENT ↘ CONVERGING
                    </text>
                  </g>
                )}

                {domainKind === "llm" && (
                  <g aria-hidden="true">
                    {/* Subtle Transformer Attention Matrix & Token Stream Label */}
                    <g transform={`translate(28, ${svgH - 30})`}>
                      {[0, 1, 2, 3, 4].map((col) =>
                        [0, 1].map((row) => (
                          <rect
                            key={`attn-${col}-${row}`}
                            x={col * 9}
                            y={row * 9}
                            width="7"
                            height="7"
                            rx="1.5"
                            fill="#06b6d4"
                            fillOpacity={0.22 + ((col + row) % 3) * 0.25}
                          >
                            <animate
                              attributeName="fill-opacity"
                              values="0.2;0.85;0.2"
                              dur={`${1.2 + col * 0.25}s`}
                              repeatCount="indefinite"
                            />
                          </rect>
                        ))
                      )}
                      <text
                        x="54"
                        y="12"
                        fill="var(--ink-3)"
                        fontSize="8.5"
                        fontWeight="800"
                        fontFamily="ui-monospace, monospace"
                      >
                        MULTI-HEAD ATTENTION · VECTOR RAG · STREAMING TOKENS
                      </text>
                    </g>
                  </g>
                )}

                {/* Active Packet Pill Banner */}
                {cur.activePacketLabel && (
                  <g transform={`translate(${svgW / 2}, 10)`}>
                    <rect
                      x={-Math.min(260, Math.max(120, cur.activePacketLabel.length * 3.8 + 26))}
                      y="0"
                      width={Math.min(520, Math.max(240, cur.activePacketLabel.length * 7.6 + 52))}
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
                      fontSize="10.5"
                      fontWeight="900"
                      fontFamily="ui-monospace, monospace"
                    >
                      {cur.activePacketLabel.length > 56
                        ? `${cur.activePacketLabel.slice(0, 55)}…`
                        : cur.activePacketLabel}
                    </text>
                  </g>
                )}

                {/* Track-Specific Animated Connector Paths + Domain Payloads */}
                {stageCenters.slice(0, -1).map((fromNode, idx) => {
                  const toNode = stageCenters[idx + 1];
                  const sameRow = Math.abs(fromNode.cy - toNode.cy) < 10;
                  const pathId = `app-edge-${uid}-${clamped}-${replayNonce}-${idx}`;

                  let d = "";
                  if (sameRow) {
                    const x1 = fromNode.cx + cardW / 2;
                    const x2 = toNode.cx - cardW / 2 - 4;
                    if (domainKind === "js_react") {
                      const midX = (x1 + x2) / 2;
                      d = `M ${x1} ${fromNode.cy - 6} Q ${midX} ${fromNode.cy - 34} ${x2} ${toNode.cy - 6}`;
                    } else {
                      d = `M ${x1} ${fromNode.cy} L ${x2} ${toNode.cy}`;
                    }
                  } else {
                    const x1 = fromNode.cx;
                    const y1 = fromNode.cy + cardH / 2 + 6;
                    const x2 = toNode.cx;
                    const y2 = toNode.cy - cardH / 2 - 4;
                    const midY = (y1 + y2) / 2;
                    d = `M ${x1} ${y1} C ${x1} ${midY}, ${x2} ${midY}, ${x2} ${y2}`;
                  }

                  const isLitEdge =
                    activeIdx === idx + 1 ||
                    (activeIdx === -1 && fromNode.st.state === "done") ||
                    fromNode.st.state === "done";
                  const shouldPulse =
                    activeIdx === idx + 1 ||
                    (activeIdx === 0 && idx === 0) ||
                    (activeIdx === -1 && idx === stageCenters.length - 2);

                  const edgeColor =
                    domainKind === "backend"
                      ? isLitEdge
                        ? "#2563eb"
                        : "var(--ink-3)"
                      : domainKind === "js_react"
                        ? isLitEdge
                          ? "#7c3aed"
                          : "var(--ink-3)"
                        : domainKind === "devops"
                          ? isLitEdge
                            ? "#12804a"
                            : "var(--ink-3)"
                          : domainKind === "ml"
                            ? isLitEdge
                              ? "#db2777"
                              : "var(--ink-3)"
                            : domainKind === "llm"
                              ? isLitEdge
                                ? "#0891b2"
                                : "var(--ink-3)"
                              : isLitEdge
                                ? "#12804a"
                                : "var(--ink-3)";

                  return (
                    <g key={pathId}>
                      {/* Secondary Parallel Neural / Attention / Return Strands */}
                      {sameRow && (domainKind === "ml" || domainKind === "llm") && (
                        <>
                          <path
                            d={`M ${fromNode.cx + cardW / 2} ${fromNode.cy - 12} Q ${(fromNode.cx + toNode.cx) / 2} ${fromNode.cy - 26} ${toNode.cx - cardW / 2 - 4} ${toNode.cy - 12}`}
                            fill="none"
                            stroke={domainKind === "ml" ? "#f472b6" : "#22d3ee"}
                            strokeWidth="1.5"
                            strokeOpacity="0.65"
                            strokeDasharray="3 3"
                          />
                          <path
                            d={`M ${fromNode.cx + cardW / 2} ${fromNode.cy + 12} Q ${(fromNode.cx + toNode.cx) / 2} ${fromNode.cy + 26} ${toNode.cx - cardW / 2 - 4} ${toNode.cy + 12}`}
                            fill="none"
                            stroke={domainKind === "ml" ? "#f472b6" : "#22d3ee"}
                            strokeWidth="1.5"
                            strokeOpacity="0.65"
                            strokeDasharray="3 3"
                          />
                        </>
                      )}

                      {sameRow && domainKind === "backend" && isLitEdge && (
                        <path
                          d={`M ${toNode.cx - cardW / 2 - 4} ${toNode.cy + 14} L ${fromNode.cx + cardW / 2 + 4} ${fromNode.cy + 14}`}
                          fill="none"
                          stroke="#10b981"
                          strokeWidth="1.6"
                          strokeDasharray="4 3"
                          markerEnd={`url(#${arrowId})`}
                        />
                      )}

                      <path
                        id={pathId}
                        d={d}
                        fill="none"
                        stroke={edgeColor}
                        strokeWidth={isLitEdge ? 3 : 2}
                        className={isLitEdge ? "learn-smooth" : "learn-flow-edge"}
                        markerEnd={`url(#${arrowId})`}
                      />

                      {shouldPulse &&
                        (domainKind === "backend" ? (
                          <g filter={`url(#${glowId})`}>
                            <rect
                              x="-10"
                              y="-6"
                              width="20"
                              height="12"
                              rx="3"
                              fill="#2563eb"
                              stroke="var(--ink)"
                              strokeWidth="1.5"
                            />
                            <text
                              x="0"
                              y="2.5"
                              textAnchor="middle"
                              fill="#ffffff"
                              fontSize="6.5"
                              fontWeight="900"
                              fontFamily="ui-monospace, monospace"
                            >
                              JSON
                            </text>
                            <animateMotion dur="1.35s" repeatCount="indefinite">
                              <mpath href={`#${pathId}`} />
                            </animateMotion>
                          </g>
                        ) : domainKind === "devops" ? (
                          <g filter={`url(#${glowId})`}>
                            <rect
                              x="-8"
                              y="-6"
                              width="16"
                              height="12"
                              rx="2"
                              fill="#12804a"
                              stroke="var(--ink)"
                              strokeWidth="1.5"
                            />
                            <line x1="-3" y1="-4" x2="-3" y2="4" stroke="#ffffff" strokeWidth="1" />
                            <line x1="3" y1="-4" x2="3" y2="4" stroke="#ffffff" strokeWidth="1" />
                            <animateMotion dur="1.4s" repeatCount="indefinite">
                              <mpath href={`#${pathId}`} />
                            </animateMotion>
                          </g>
                        ) : domainKind === "llm" ? (
                          <g filter={`url(#${glowId})`}>
                            <rect
                              x="-9"
                              y="-5.5"
                              width="18"
                              height="11"
                              rx="3"
                              fill="#06b6d4"
                              stroke="var(--ink)"
                              strokeWidth="1.5"
                            />
                            <text
                              x="0"
                              y="2.5"
                              textAnchor="middle"
                              fill="#111111"
                              fontSize="6.5"
                              fontWeight="900"
                              fontFamily="ui-monospace, monospace"
                            >
                              TOK
                            </text>
                            <animateMotion dur="1.25s" repeatCount="indefinite">
                              <mpath href={`#${pathId}`} />
                            </animateMotion>
                          </g>
                        ) : (
                          <circle
                            r="6.5"
                            fill={
                              domainKind === "ml"
                                ? "#ec4899"
                                : domainKind === "js_react"
                                  ? "#a855f7"
                                  : "#fadd7c"
                            }
                            stroke="var(--ink)"
                            strokeWidth="2"
                            filter={`url(#${glowId})`}
                          >
                            <animateMotion dur="1.35s" repeatCount="indefinite">
                              <mpath href={`#${pathId}`} />
                            </animateMotion>
                          </circle>
                        ))}
                    </g>
                  );
                })}

                {/* Domain-Styled Interactive Stage Cards */}
                {stageCenters.map(({ st, idx, cx, cy }) => {
                  const style = getStageVisualStyle(st.state);
                  const x = cx - cardW / 2;
                  const y = cy - cardH / 2;
                  const maxChars = cardW < 150 ? 17 : 22;
                  const itemId = `stage-${st.id}-${idx}`;
                  const isSel = selectedItemId === itemId;
                  const rx = domainKind === "ml" ? 14 : domainKind === "llm" ? 9 : 6;

                  return (
                    <g
                      key={`${st.id}-${idx}`}
                      onClick={() =>
                        setSelectedItemId((p) => (p === itemId ? null : itemId))
                      }
                      role="button"
                      tabIndex={0}
                      aria-label={`Inspect stage ${st.label}`}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          setSelectedItemId((p) => (p === itemId ? null : itemId));
                        }
                      }}
                      style={{ cursor: "pointer" }}
                    >
                      {style.glow && (
                        <rect
                          x={x - 5}
                          y={y - 5}
                          width={cardW + 10}
                          height={cardH + 12}
                          rx={rx + 4}
                          fill="none"
                          stroke={style.glow}
                          strokeWidth="3"
                          strokeOpacity="0.65"
                          filter={`url(#${glowId})`}
                        >
                          {st.state === "active" && (
                            <animate
                              attributeName="stroke-opacity"
                              values="0.35;0.95;0.35"
                              dur="1.4s"
                              repeatCount="indefinite"
                            />
                          )}
                        </rect>
                      )}

                      {/* Isometric Lip */}
                      <rect
                        x={x}
                        y={y + 6}
                        width={cardW}
                        height={cardH}
                        rx={rx}
                        fill={style.lip}
                        stroke="var(--ink)"
                        strokeWidth="2"
                      />

                      {/* Stage Card */}
                      <rect
                        x={x}
                        y={y}
                        width={cardW}
                        height={cardH}
                        rx={rx}
                        fill={style.fill}
                        stroke={isSel ? "#2645e8" : "var(--ink)"}
                        strokeWidth={isSel ? "3.5" : "2"}
                        filter={`url(#${shadowId})`}
                      />
                      {st.state !== "idle" && (
                        <rect
                          x={x}
                          y={y}
                          width={cardW}
                          height={cardH}
                          rx={rx}
                          fill={`url(#${
                            st.state === "done" ? `${gridId}-dots` : `${gridId}-hatch`
                          })`}
                        />
                      )}

                      {/* Category-Specific Micro Header / Live Indicator */}
                      {domainKind === "js_react" && (
                        <g transform={`translate(${x + 10}, ${y + 10})`} aria-hidden="true">
                          <circle cx="0" cy="0" r="2.2" fill="#fa9387" stroke="#111" strokeWidth="0.7" />
                          <circle cx="7" cy="0" r="2.2" fill="#fadd7c" stroke="#111" strokeWidth="0.7" />
                          <circle cx="14" cy="0" r="2.2" fill="#c9f07a" stroke="#111" strokeWidth="0.7" />
                        </g>
                      )}

                      {domainKind === "backend" && (
                        <circle
                          cx={x + cardW - 11}
                          cy={y + 12}
                          r="3.2"
                          fill={
                            st.state === "error"
                              ? "#ef4444"
                              : st.state === "done"
                                ? "#10b981"
                                : st.state === "active"
                                  ? "#2563eb"
                                  : "var(--ink-3)"
                          }
                          stroke="#111"
                          strokeWidth="1"
                        >
                          {st.state === "active" && (
                            <animate
                              attributeName="opacity"
                              values="1;0.25;1"
                              dur="0.9s"
                              repeatCount="indefinite"
                            />
                          )}
                        </circle>
                      )}

                      {domainKind === "devops" && st.state === "active" && (
                        <g transform={`translate(${x + cardW - 13}, ${y + 13})`} aria-hidden="true">
                          <circle r="4.5" fill="none" stroke="#12804a" strokeWidth="2" strokeDasharray="3 2">
                            <animateTransform
                              attributeName="transform"
                              type="rotate"
                              from="0"
                              to="360"
                              dur="2.2s"
                              repeatCount="indefinite"
                            />
                          </circle>
                        </g>
                      )}

                      {domainKind === "ml" && (
                        <g transform={`translate(${x + 11}, ${y + cardH / 2})`} aria-hidden="true">
                          <circle cy="-8" r="2.2" fill="#ec4899" />
                          <circle cy="0" r="2.2" fill="#ec4899" />
                          <circle cy="8" r="2.2" fill="#ec4899" />
                        </g>
                      )}

                      {domainKind === "llm" && st.state === "active" && (
                        <rect
                          x={cx + Math.min(cardW / 2 - 12, (Math.min(maxChars, st.label.length) * 6.5) / 2 + 4)}
                          y={y + 16}
                          width="2.5"
                          height="12"
                          fill="#0891b2"
                        >
                          <animate
                            attributeName="opacity"
                            values="1;0;1"
                            dur="0.8s"
                            repeatCount="indefinite"
                          />
                        </rect>
                      )}

                      <text
                        x={cx}
                        y={y + 28}
                        textAnchor="middle"
                        fill={style.text}
                        fontSize="11.5"
                        fontWeight="900"
                        fontFamily="ui-sans-serif, system-ui, sans-serif"
                      >
                        {st.label.length > maxChars
                          ? `${st.label.slice(0, maxChars - 1)}…`
                          : st.label}
                      </text>
                      <text
                        x={cx}
                        y={y + 47}
                        textAnchor="middle"
                        fill={style.sub}
                        fontSize="9.5"
                        fontWeight="700"
                        fontFamily="ui-monospace, monospace"
                      >
                        {st.sub.length > maxChars + 2
                          ? `${st.sub.slice(0, maxChars + 1)}…`
                          : st.sub}
                      </text>

                      {st.badge && (
                        <g transform={`translate(${cx}, ${y - 10})`}>
                          <rect
                            x={-Math.min(64, Math.max(30, st.badge.length * 3.5 + 10))}
                            y="0"
                            width={Math.min(128, Math.max(60, st.badge.length * 7 + 20))}
                            height="17"
                            rx="4"
                            fill="var(--ink)"
                            stroke="var(--ink)"
                            strokeWidth="1.5"
                          />
                          <text
                            x="0"
                            y="11.5"
                            textAnchor="middle"
                            fill="var(--paper)"
                            fontSize="9"
                            fontWeight="900"
                            fontFamily="ui-monospace, monospace"
                          >
                            {st.badge.length > 16
                              ? `${st.badge.slice(0, 15)}…`
                              : st.badge}
                          </text>
                        </g>
                      )}
                    </g>
                  );
                })}
              </svg>
            </div>

            <InteractiveFocusBar
              items={stages.map((s, idx) => ({
                id: `stage-${s.id}-${idx}`,
                badge: `${idx + 1}. ${s.label}`,
                title: `${s.label} — ${s.sub}${s.badge ? ` (${s.badge})` : ""}`,
                detail:
                  s.state === "done"
                    ? "Completed cleanly and passed data onward to the next stage."
                    : s.state === "active"
                      ? `Currently executing this step (${cur.activePacketLabel ?? s.sub}).`
                      : s.state === "error"
                        ? "Flagged an error or security block here—stops unsafe work early."
                        : "Waiting in the pipeline until earlier stages pass.",
              }))}
              selectedId={selectedItemId}
              onSelectId={setSelectedItemId}
              promptText="Click any pipeline box above to highlight it and inspect what happens here"
            />
          </div>

          {/* Live State Inspector Card */}
          <div className="rounded-[var(--r)] border-2 border-[var(--ink)] bg-[var(--surface)] p-3.5 shadow-[var(--sh-sm)] space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <Label className="!text-[11px] flex items-center gap-1.5">
                <Cpu className="h-3.5 w-3.5 text-[var(--accent)]" />
                Live State Inspector
              </Label>
              <span className="font-mono text-[10px] font-bold text-[var(--ink-3)]">
                {cur.stateInspect.length} variable(s)
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {cur.stateInspect.map((item, idx) => (
                <div
                  key={`${item.key}-${idx}`}
                  className={`flex items-center justify-between gap-2 rounded-[var(--r-sm)] border-2 px-2.5 py-1.5 font-mono text-xs ${
                    item.highlight
                      ? "border-[var(--ink)] bg-[var(--yellow)] text-[#111] font-black shadow-[var(--sh-sm)]"
                      : "border-[var(--line-mid)] bg-[var(--paper-2)] text-[var(--ink)] font-semibold"
                  }`}
                >
                  <span className="truncate flex items-center gap-1">
                    {item.highlight && (
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#12804a]" />
                    )}
                    {item.key}
                  </span>
                  <span className="truncate font-black text-right">{item.val}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Bottom Step Timeline */}
          <StepTimelineBar
            steps={lesson.steps}
            stepIdx={clamped}
            onStepChange={onStepChange}
          />
        </div>

        {/* Right 5 Columns: Step Narrative + Line-Highlighted Code Card */}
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

            {cur.notice && (
              <div className="rounded-[var(--r-sm)] border-2 border-[var(--ink)] bg-[var(--yellow)] text-[#111] px-3 py-2 text-xs font-bold leading-snug">
                <span className="font-black uppercase tracking-wide text-[10px] mr-1.5">
                  Notice:
                </span>
                {cur.notice}
              </div>
            )}
          </div>

          {/* Line-Highlighted Code Card */}
          <LineCodeCard
            langLabel={lesson.codeLang.toUpperCase()}
            code={cur.code}
            activeLines={cur.activeLines}
            footer={
              lesson.runnableSnippet ? (
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[11px] font-bold text-[var(--ink-2)]">
                    Test this pattern in browser sandbox
                  </span>
                  <Button
                    type="button"
                    size="sm"
                    variant="accent"
                    accentColor="mint"
                    onClick={() =>
                      onOpenRunnableSandbox(lesson.runnableSnippet!, sandboxLang)
                    }
                  >
                    <Terminal className="h-3.5 w-3.5" />
                    Run Live &rarr;
                  </Button>
                </div>
              ) : undefined
            }
          />
        </div>
      </div>
    </div>
  );
}
