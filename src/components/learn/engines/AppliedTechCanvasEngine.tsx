"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Box,
  CheckCircle2,
  Cpu,
  Layers,
  ListOrdered,
  Maximize2,
  Minimize2,
  RotateCcw,
  Sparkles,
  Terminal,
} from "lucide-react";
import type { AppliedVisualLesson } from "../../../domain/visual-syllabus/types";
import { Button, Label, Mark } from "../../roleloop/ui";
import { BeginnerExplainCard } from "./BeginnerExplainCard";
import {
  getFriendlyStepTag,
  InteractiveFocusBar,
  LineCodeCard,
  StagePlaybackButton,
  StepTimelineBar,
  useStageFullscreen,
} from "./AlgoCanvasEngine";
import {
  PipelineNodeSvgIcon,
  resolvePipelineIconId,
} from "./PipelineSvgIcons";
import {
  IsoVisualObject,
  resolveIsoPrimitive,
} from "./IsometricVisualObjects";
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
  nextLessonTitle?: string;
  onNextLesson?: () => void;
}

const DOMAIN_BADGES: Record<AppliedVisualLesson["domainKind"], { label: string; color: string }> = {
  backend: { label: "Backend API Request Flow", color: "orange" },
  js_react: { label: "Browser JS & React Flow", color: "lavender" },
  web: { label: "HTML, CSS & Responsive UI Flow", color: "pink" },
  git: { label: "Git & Team Repo Workflow", color: "mint" },
  qa_security: { label: "QA Testing & App Security", color: "coral" },
  devops: { label: "Deploy & Server Pipeline", color: "acid" },
  tools: { label: "Engineering Team Flow", color: "yellow" },
  ml: { label: "Machine Learning Flow", color: "pink" },
  llm: { label: "AI & Agentic Architecture", color: "cyan" },
  core_cs: { label: "Core CS · OS / DBMS / CN / OOPs", color: "lavender" },
  data_eng: { label: "Data Engineering & Lakehouse", color: "mint" },
  cloud: { label: "Cloud Architecture & Infra", color: "blue" },
  cybersec: { label: "Cybersecurity & Zero Trust", color: "coral" },
  aiops: { label: "AIOps & MLOps Pipeline", color: "yellow" },
  stories: { label: "RoleLoop Visual Story", color: "lavender" },
};

function findMatchedLinesForStage(
  code: string,
  stage: { label: string; sub: string } | undefined,
  stageIdx: number,
  totalStages: number
): number[] {
  const lines = code.split("\n");
  if (lines.length === 0 || !stage) return [];
  const rawTokens = `${stage.label} ${stage.sub}`
    .toLowerCase()
    .split(/[^a-z0-9_]+/)
    .filter((t) => t.length >= 3 && !["the", "and", "for", "with", "into", "from"].includes(t));
  const matched: number[] = [];
  for (let i = 0; i < lines.length; i++) {
    const low = lines[i]!.toLowerCase();
    if (rawTokens.some((tok) => low.includes(tok))) {
      matched.push(i + 1);
    }
  }
  if (matched.length > 0) return matched.slice(0, 3);
  const safeTotal = Math.max(1, totalStages);
  const targetLine = Math.min(
    lines.length,
    Math.max(1, Math.floor((stageIdx / safeTotal) * lines.length) + 1)
  );
  return [targetLine];
}

/**
 * Interactive Visual Canvas for Backend APIs, JS & React, DevOps, ML, and LLMs.
 * Renders 3D-extruded pipeline cards with domain-specific active-only SVG micro-animations.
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
  nextLessonTitle,
  onNextLesson,
}: AppliedTechCanvasEngineProps) {
  const { stageWrapperRef, isFullscreen, toggleFullscreen } = useStageFullscreen();
  const [selectedItemId, setSelectedItemId] = useState<string | null>(null);
  const [hoveredItemId, setHoveredItemId] = useState<string | null>(null);
  const [hoveredCodeLine, setHoveredCodeLine] = useState<number | null>(null);
  const [diagramStyle, setDiagramStyle] = useState<"flat" | "isometric">("isometric");
  const [stageZoom, setStageZoom] = useState<number>(1);
  const [rightTab, setRightTab] = useState<"explain" | "scenes">("explain");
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
      }, 65);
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
  const cur = lesson.steps[clamped];
  const domainKind = lesson.domainKind;

  useEffect(() => {
    setSelectedItemId(null);
    setHoveredItemId(null);
    setHoveredCodeLine(null);
  }, [lesson.id, clamped]);

  // Keyboard shortcuts (Left/Right arrows to step scenes cleanly when not typing in an input)
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable)
      ) {
        return;
      }
      if (e.key === "ArrowRight" && clamped < total - 1) {
        e.preventDefault();
        onStepChange(clamped + 1);
      } else if (e.key === "ArrowLeft" && clamped > 0) {
        e.preventDefault();
        onStepChange(clamped - 1);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [clamped, total, onStepChange]);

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
  const activeIdx = stages.findIndex(
    (s) => s.state === "active" || s.state === "error"
  );
  const inspId = hoveredItemId ?? selectedItemId;
  const inspIdx = inspId ? stages.findIndex((s, i) => `stage-${s.id}-${i}` === inspId) : -1;
  const linkedCodeLines =
    inspIdx >= 0
      ? findMatchedLinesForStage(cur.code, stages[inspIdx], inspIdx, stages.length)
      : [];
  const effectiveActiveLines =
    cur.activeLines && cur.activeLines.length > 0
      ? cur.activeLines
      : findMatchedLinesForStage(
          cur.code,
          stages[activeIdx >= 0 ? activeIdx : 0],
          activeIdx >= 0 ? activeIdx : 0,
          stages.length
        );
  const hoveredLineStageIdx =
    hoveredCodeLine !== null
      ? stages.findIndex((s, i) =>
          findMatchedLinesForStage(cur.code, s, i, stages.length).includes(hoveredCodeLine)
        )
      : -1;

  const sandboxLang: "python" | "javascript" =
    lesson.codeLang === "python" ? "python" : "javascript";

  return (
    <div className="space-y-3">
      <TelemetryStrip cards={cur.telemetry} />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Left 7 Columns: 3D Extruded Animated Node Pipeline + Inspector + Timeline (sticky on desktop so left column never shows blank scroll gap) */}
        <div className="lg:col-span-7 min-w-0 space-y-3 lg:sticky lg:top-[66px] lg:max-h-[calc(100dvh-76px)] lg:overflow-y-auto rl-sidebar-scroll">
          <div
            ref={stageWrapperRef}
            className={
              isFullscreen
                ? "fixed inset-0 z-50 flex flex-col bg-[var(--paper)] p-4 sm:p-6 overflow-auto"
                : "rounded-[var(--r)] border-2 border-[var(--ink)] bg-[var(--canvas)] shadow-[var(--sh)] overflow-hidden"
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
                <div
                  role="group"
                  aria-label="Diagram view style"
                  className="inline-flex items-center rounded-md border border-[var(--line-mid)] bg-[var(--surface)] p-0.5 text-[10px] font-extrabold"
                >
                  <button
                    type="button"
                    onClick={() => setDiagramStyle("flat")}
                    className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded cursor-pointer transition-colors ${
                      diagramStyle === "flat"
                        ? "bg-[var(--accent)] text-white"
                        : "text-[var(--ink-3)] hover:text-[var(--ink)]"
                    }`}
                  >
                    <Layers className="h-2.5 w-2.5" />
                    Flat
                  </button>
                  <button
                    type="button"
                    onClick={() => setDiagramStyle("isometric")}
                    className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded cursor-pointer transition-colors ${
                      diagramStyle === "isometric"
                        ? "bg-[var(--accent)] text-white"
                        : "text-[var(--ink-3)] hover:text-[var(--ink)]"
                    }`}
                  >
                    <Box className="h-2.5 w-2.5" />
                    3D
                  </button>
                </div>
                <StagePlaybackButton
                  playing={autoplay && !paused}
                  playCompleted={playCompleted}
                  onPlayAction={onToggleAutoplay}
                />
                {clamped > 0 && (
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => onStepChange(0)}
                    aria-label="Restart lesson steps"
                    title="Restart from Scene 1"
                    className="!h-7 !px-2 !text-[11px]"
                  >
                    <RotateCcw className="h-3 w-3" />
                  </Button>
                )}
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

            {/* Diamond-Lattice Visual Pipeline Stage */}
            <div
              key={`${lesson.id}-${clamped}-${replayNonce}`}
              className="pipe-diamond-bg p-3 sm:p-4 space-y-3"
              role="region"
              aria-label={`Pipeline flow diagram for ${cur.title}`}
            >
              {/* Cyan Endpoint / Execution Banner */}
              {cur.activePacketLabel && (
                <div className="flex justify-center">
                  <div className="rounded-[var(--r-sm)] border-2 border-[var(--ink)] bg-[#7CE3F6] text-[#111] px-3.5 py-1.5 font-mono text-[11px] sm:text-xs font-extrabold shadow-[var(--sh-sm)] text-center break-all">
                    {cur.activePacketLabel}
                  </div>
                </div>
              )}

              {/* Real-Time 3D Isometric Illustrated Visual Canvas (Default) & Flat Blueprint Mode */}
              {(() => {
                const count = Math.max(1, stages.length);
                const svgW = 760;
                const svgH = count >= 4 ? 320 : 280;
                const padX = 96;
                const usableW = svgW - padX * 2;

                // Diagonal/spatial isometric layout coordinates
                const coords = stages.map((_, idx) => {
                  const cx =
                    count === 1
                      ? svgW / 2
                      : padX + (usableW * idx) / (count - 1);
                  const cy =
                    count <= 2
                      ? svgH / 2 - 6
                      : count === 3
                        ? idx === 0
                          ? 105
                          : idx === 1
                            ? 168
                            : 112
                        : idx % 2 === 0
                          ? 102
                          : 204;
                  return { cx, cy };
                });

                const truncateText = (text: string, max: number) =>
                  text.length > max ? `${text.slice(0, max - 1)}…` : text;

                return (
                  <div className="w-full overflow-x-auto py-1">
                    <div className="min-w-[540px] sm:min-w-0 relative">
                      <div className="absolute right-2.5 bottom-2 z-10 inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white/90 px-1.5 py-0.5 text-[10px] font-mono font-bold text-slate-600 shadow-xs">
                        <button
                          type="button"
                          onClick={() => setStageZoom((z) => Math.max(0.85, Number((z - 0.15).toFixed(2))))}
                          aria-label="Zoom out diagram"
                          className="px-1 hover:text-indigo-600 cursor-pointer"
                        >
                          −
                        </button>
                        <span>{Math.round(stageZoom * 100)}%</span>
                        <button
                          type="button"
                          onClick={() => setStageZoom((z) => Math.min(1.45, Number((z + 0.15).toFixed(2))))}
                          aria-label="Zoom in diagram"
                          className="px-1 hover:text-indigo-600 cursor-pointer"
                        >
                          +
                        </button>
                        {stageZoom !== 1 && (
                          <button
                            type="button"
                            onClick={() => setStageZoom(1)}
                            className="px-1 text-indigo-600 hover:underline cursor-pointer"
                          >
                            Reset
                          </button>
                        )}
                      </div>
                      <svg
                        viewBox={`0 0 ${svgW} ${svgH}`}
                        onDoubleClick={() => setStageZoom(1)}
                        style={{ transform: `scale(${stageZoom})`, transformOrigin: "center center" }}
                        className="w-full h-auto block select-none transition-transform duration-200"
                        role="img"
                        aria-label={`Animated 3D visual architecture for ${cur.title}`}
                      >
                        <defs>
                          <filter id={`rl-iso-pill-${lesson.id}-${clamped}`} x="-15%" y="-15%" width="130%" height="140%">
                            <feDropShadow dx="0" dy="2" stdDeviation="2.5" floodColor="#0F172A" floodOpacity="0.12" />
                          </filter>
                        </defs>

                        {/* Clean Airy Canvas Backdrop */}
                        <rect
                          x="2"
                          y="2"
                          width={svgW - 4}
                          height={svgH - 4}
                          rx="16"
                          fill="#F8FAFC"
                          stroke="#E2E8F0"
                          strokeWidth="1"
                        />

                        {/* Crisp Isometric Diagonal Connectors + Animated Colored Pill Packets */}
                        {stages.map((st, idx) => {
                          if (idx >= stages.length - 1) return null;
                          const from = coords[idx]!;
                          const to = coords[idx + 1]!;
                          const midX = (from.cx + to.cx) / 2;
                          const elbowY =
                            Math.abs(from.cy - to.cy) < 12
                              ? from.cy + 44
                              : Math.max(from.cy, to.cy) + 26;
                          const pathD = `M ${from.cx} ${from.cy + 14} L ${midX} ${elbowY} L ${to.cx} ${to.cy + 14}`;
                          const midY = elbowY;

                          const nextEdgeActive =
                            activeIdx === idx + 1 ||
                            (activeIdx === 0 && idx === 0) ||
                            (st.state === "done" && stages[idx + 1]?.state === "active");
                          const wireDone = st.state === "done" && !nextEdgeActive;
                          const wireError = st.state === "error" || stages[idx + 1]?.state === "error";
                          const strokeColor = wireError
                            ? "#E11D48"
                            : wireDone
                              ? "#059669"
                              : nextEdgeActive
                                ? "#4F46E5"
                                : "#94A3B8";
                          const pillBg = wireError
                            ? "#E11D48"
                            : nextEdgeActive
                              ? "#4F46E5"
                              : "#0D9488";
                          const packetText = truncateText(
                            nextEdgeActive && cur.activePacketLabel
                              ? cur.activePacketLabel.split("·")[0]!.trim()
                              : st.badge || st.sub,
                            18
                          );
                          const pillW = Math.max(66, Math.min(124, packetText.length * 6.1 + 18));

                          return (
                            <g key={`edge-${st.id}-${idx}`}>
                              <path
                                d={pathD}
                                fill="none"
                                stroke={strokeColor}
                                strokeWidth={nextEdgeActive ? 2.5 : 2}
                                strokeDasharray={!nextEdgeActive && !wireDone && !wireError ? "5 5" : undefined}
                                opacity={nextEdgeActive || wireDone || wireError ? 0.85 : 0.45}
                              />

                              {/* Gliding Labeled Pill Packet (or glowing dot) along the line */}
                              {(nextEdgeActive || wireDone) && !paused && (
                                <g>
                                  <circle
                                    r={nextEdgeActive ? 5.5 : 4}
                                    fill={pillBg}
                                    stroke="#FFFFFF"
                                    strokeWidth="2"
                                  >
                                    <animateMotion
                                      dur={nextEdgeActive ? "1.6s" : "2.6s"}
                                      repeatCount="indefinite"
                                      path={pathD}
                                    />
                                  </circle>
                                </g>
                              )}

                              {/* Clean Floating Edge Label Pill (like "too costly" / "JSON") */}
                              {(nextEdgeActive || wireError) && (
                                <g transform={`translate(${midX}, ${midY})`} filter={`url(#rl-iso-pill-${lesson.id}-${clamped})`}>
                                  <rect
                                    x={-pillW / 2}
                                    y="-11"
                                    width={pillW}
                                    height="22"
                                    rx="11"
                                    fill={pillBg}
                                  />
                                  <text
                                    x="0"
                                    y="3.5"
                                    textAnchor="middle"
                                    fontSize="9.5"
                                    fontWeight="800"
                                    fill="#FFFFFF"
                                  >
                                    {packetText}
                                  </text>
                                </g>
                              )}
                            </g>
                          );
                        })}

                        {/* Illustrated 3D Isometric Objects (or Flat Cards) */}
                        {stages.map((st, idx) => {
                          const pos = coords[idx]!;
                          const itemId = `stage-${st.id}-${idx}`;
                          const isSelected =
                            selectedItemId === itemId || hoveredLineStageIdx === idx;
                          const isHovered = hoveredItemId === itemId;
                          const isActive = st.state === "active";
                          const isDone = st.state === "done";
                          const isError = st.state === "error";
                          const isoKind = resolveIsoPrimitive(st.id, st.label, st.sub, domainKind);
                          const bubbleText = st.badge
                            ? truncateText(st.badge, 18)
                            : isActive
                              ? "Running Live"
                              : isError
                                ? "Blocked!"
                                : isDone
                                  ? "Verified ✓"
                                  : "";
                          const bubbleW = Math.max(72, Math.min(134, bubbleText.length * 6.2 + 20));

                          return (
                            <g
                              key={`${st.id}-${idx}`}
                              role="button"
                              tabIndex={0}
                              aria-label={`Inspect stage ${st.label}`}
                              className="pipe-node cursor-pointer focus:outline-none"
                              onMouseEnter={() => scheduleHoverItem(itemId)}
                              onMouseLeave={() => scheduleHoverItem(null)}
                              onClick={() =>
                                setSelectedItemId((p) => (p === itemId ? null : itemId))
                              }
                              onKeyDown={(e) => {
                                if (e.key === "Enter" || e.key === " ") {
                                  e.preventDefault();
                                  setSelectedItemId((p) => (p === itemId ? null : itemId));
                                }
                              }}
                            >
                              {/* Selection / Active Pulsing Ring around 3D Object */}
                              {(isActive || isSelected || isHovered) && (
                                <ellipse
                                  cx={pos.cx}
                                  cy={pos.cy + 14}
                                  rx="44"
                                  ry="16"
                                  fill="none"
                                  stroke={isSelected || isHovered ? "#EA580C" : "#4F46E5"}
                                  strokeWidth="2.2"
                                  strokeDasharray={isSelected || isHovered ? "4 3" : undefined}
                                  opacity="0.7"
                                >
                                  {isActive && !paused && (
                                    <animate
                                      attributeName="opacity"
                                      values="0.2;0.85;0.2"
                                      dur="1.6s"
                                      repeatCount="indefinite"
                                    />
                                  )}
                                </ellipse>
                              )}

                              {/* Floating Crisp Callout Speech Bubble Above Object */}
                              {bubbleText && (
                                <g
                                  transform={`translate(${pos.cx}, ${pos.cy - 48})`}
                                  filter={`url(#rl-iso-pill-${lesson.id}-${clamped})`}
                                >
                                  <rect
                                    x={-bubbleW / 2}
                                    y="-12"
                                    width={bubbleW}
                                    height="22"
                                    rx="6"
                                    fill="#FFFFFF"
                                    stroke={isError ? "#E11D48" : isActive ? "#4F46E5" : "#CBD5E1"}
                                    strokeWidth="1.25"
                                  />
                                  <polygon
                                    points="-4,10 4,10 0,15"
                                    fill="#FFFFFF"
                                    stroke={isError ? "#E11D48" : isActive ? "#4F46E5" : "#CBD5E1"}
                                    strokeWidth="1"
                                  />
                                  <text
                                    x="0"
                                    y="2.5"
                                    textAnchor="middle"
                                    fontSize="9.5"
                                    fontWeight="800"
                                    fill={isError ? "#BE123C" : isActive ? "#3730A3" : "#1E293B"}
                                  >
                                    {bubbleText}
                                  </text>
                                </g>
                              )}

                              {/* Render 3D Isometric Illustrated Object OR Crisp Flat Card */}
                              {diagramStyle === "isometric" ? (
                                <IsoVisualObject
                                  kind={isoKind}
                                  state={st.state}
                                  cx={pos.cx}
                                  cy={pos.cy}
                                />
                              ) : (
                                <g transform={`translate(${pos.cx}, ${pos.cy})`}>
                                  <rect
                                    x="-56"
                                    y="-22"
                                    width="112"
                                    height="46"
                                    rx="10"
                                    fill={isActive ? "#EEF2FF" : isDone ? "#ECFDF5" : isError ? "#FEF2F2" : "#FFFFFF"}
                                    stroke={isActive ? "#4F46E5" : isDone ? "#059669" : isError ? "#E11D48" : "#94A3B8"}
                                    strokeWidth="2"
                                  />
                                  <text
                                    x="0"
                                    y="4"
                                    textAnchor="middle"
                                    fontSize="10"
                                    fontWeight="800"
                                    fontFamily="monospace"
                                    fill={isActive ? "#3730A3" : isDone ? "#065F46" : isError ? "#9F1239" : "#334155"}
                                  >
                                    {isoKind.toUpperCase()}
                                  </text>
                                </g>
                              )}

                              {/* Clean Floating Label & Muted Subtitle Below Object */}
                              <text
                                x={pos.cx}
                                y={pos.cy + 46}
                                textAnchor="middle"
                                fontSize="12"
                                fontWeight="800"
                                fill="#0F172A"
                              >
                                {truncateText(st.label, 20)}
                              </text>
                              <text
                                x={pos.cx}
                                y={pos.cy + 61}
                                textAnchor="middle"
                                fontSize="9.5"
                                fontWeight="600"
                                fill="#64748B"
                              >
                                {truncateText(st.sub, 24)}
                              </text>
                            </g>
                          );
                        })}
                      </svg>
                    </div>
                  </div>
                );
              })()}

              {/* Optional Attention / Signal Weight Heatmap Card (Multimodal VQA, RAG, Transformers) */}
              {cur.attentionBars && cur.attentionBars.length > 0 && (
                <div className="rounded-[var(--r-sm)] border border-[var(--line-mid)] bg-[var(--surface)]/95 p-3 space-y-2 shadow-[var(--sh-sm)]">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[10px] font-black uppercase tracking-wider text-[var(--accent)] flex items-center gap-1">
                      <Sparkles className="h-3 w-3" />
                      Live Attention / Signal Weights
                    </span>
                    <span className="font-mono text-[10px] text-[var(--ink-3)]">
                      Illustrative focus distribution
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {cur.attentionBars.map((bar) => (
                      <div key={bar.label} className="space-y-1">
                        <div className="flex items-center justify-between text-[11px] font-bold">
                          <span className={bar.highlight ? "text-[var(--ink)] font-extrabold" : "text-[var(--ink-2)]"}>
                            {bar.label}
                          </span>
                          <span className="font-mono tabular-nums text-[var(--ink)]">
                            {bar.weight}%
                          </span>
                        </div>
                        <div className="h-2 w-full rounded-full bg-[var(--paper-2)] overflow-hidden border border-[var(--line-soft)]">
                          <div
                            className={`h-full rounded-full transition-all duration-500 ${
                              bar.highlight ? "bg-[var(--accent)]" : "bg-[var(--ink-3)]/50"
                            }`}
                            style={{ width: `${Math.max(2, Math.min(100, bar.weight))}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Compact State Legend */}
              <div className="flex flex-wrap items-center justify-center gap-3 text-[11px] font-bold text-[var(--ink-2)] pt-1">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-3 h-3 rounded-xs border border-[var(--ink)] bg-[var(--surface)]" />
                  Waiting
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-3 h-3 rounded-xs border border-[#111] bg-[#F5D779]" />
                  Active
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-3 h-3 rounded-xs border border-[#111] bg-[#BFEA7C]" />
                  Completed
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-3 h-3 rounded-xs border border-[#111] bg-[#F79D8E]" />
                  Blocked / Error
                </span>
              </div>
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
              selectedId={hoveredItemId ?? selectedItemId}
              onSelectId={setSelectedItemId}
              promptText="Hover or tap any pipeline node card above to inspect what runs at that stage"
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
                  className={`flex items-center justify-between gap-2 rounded-[var(--r-sm)] border px-2.5 py-1.5 font-mono text-xs ${
                    item.highlight
                      ? "border-[var(--ink)] border-l-4 border-l-[var(--accent)] bg-[var(--surface)] text-[var(--ink)] font-black shadow-[var(--sh-sm)]"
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

        {/* Right 5 Columns: Explain / Scenes Panel + Line-Highlighted Code Card */}
        <div className="lg:col-span-5 min-w-0 space-y-3">
          <div className="rounded-2xl border border-[var(--line-mid)] bg-[var(--canvas)] p-4 shadow-[var(--sh-sm)] space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <Mark color={tagColor} className="!text-[10px]">
                  Scene {clamped + 1}/{total} · {getFriendlyStepTag(cur.tag)}
                </Mark>
                <div className="inline-flex items-center rounded-md border border-[var(--line-mid)] bg-[var(--paper-2)] p-0.5 text-[10.5px] font-extrabold">
                  <button
                    type="button"
                    onClick={() => setRightTab("explain")}
                    className={`px-2 py-0.5 rounded cursor-pointer transition-colors ${
                      rightTab === "explain"
                        ? "bg-[var(--surface)] text-[var(--ink)] shadow-xs"
                        : "text-[var(--ink-3)] hover:text-[var(--ink)]"
                    }`}
                  >
                    Explain
                  </button>
                  <button
                    type="button"
                    onClick={() => setRightTab("scenes")}
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded cursor-pointer transition-colors ${
                      rightTab === "scenes"
                        ? "bg-[var(--accent)] text-white shadow-xs"
                        : "text-[var(--ink-3)] hover:text-[var(--ink)]"
                    }`}
                  >
                    <ListOrdered className="h-3 w-3" />
                    Scenes ({total})
                  </button>
                </div>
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
                    Next: {nextLessonTitle ?? "Topic Quiz"} &rarr;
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

            {rightTab === "scenes" ? (
              <div className="space-y-1.5 max-h-[280px] overflow-y-auto pr-1">
                {lesson.steps.map((s, idx) => {
                  const isCurrent = idx === clamped;
                  const isVisited = idx < clamped;
                  return (
                    <button
                      key={`${s.title}-${idx}`}
                      type="button"
                      onClick={() => {
                        onStepChange(idx);
                        setRightTab("explain");
                      }}
                      className={`w-full text-left rounded-[var(--r-sm)] border px-3 py-2 flex items-start justify-between gap-2 transition-colors cursor-pointer ${
                        isCurrent
                          ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--ink)]"
                          : "border-[var(--line-mid)] bg-[var(--paper-2)] hover:border-[var(--ink)] text-[var(--ink-2)]"
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-extrabold text-[var(--ink)] truncate">
                          {idx + 1}. {s.title}
                        </p>
                        <p className="text-[11px] text-[var(--ink-3)] truncate">
                          {s.activePacketLabel}
                        </p>
                      </div>
                      <span className="font-mono text-[9.5px] font-black uppercase px-1.5 py-0.5 rounded bg-[var(--surface)] border border-[var(--line-mid)] shrink-0">
                        {isVisited ? "✓ " : ""}
                        {s.tag}
                      </span>
                    </button>
                  );
                })}
              </div>
            ) : (
              <>
                <div className="rounded-xl border border-[var(--line-soft)] bg-[var(--surface)] p-3.5 space-y-2 shadow-2xs">
                  <h3 className="headline text-base sm:text-lg text-[var(--ink)] leading-snug">
                    {cur.title}
                  </h3>
                  {(() => {
                    const sentences = cur.explanation
                      .split(/(?<=[.!?])\s+/)
                      .map((s) => s.trim())
                      .filter(Boolean);
                    if (sentences.length <= 1) {
                      return (
                        <p className="text-xs sm:text-[13px] leading-relaxed text-[var(--ink-2)]">
                          {cur.explanation}
                        </p>
                      );
                    }
                    return (
                      <ul className="space-y-1.5 text-xs sm:text-[13px] leading-relaxed text-[var(--ink-2)]">
                        {sentences.map((sentence, sIdx) => (
                          <li key={sIdx} className="flex items-start gap-2">
                            <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-[#4F46E5] shrink-0" />
                            <span className="min-w-0 break-words">{sentence}</span>
                          </li>
                        ))}
                      </ul>
                    );
                  })()}
                </div>

                {cur.keyIdea && (
                  <div className="rounded-xl border border-[#4F46E5]/30 bg-[#4F46E5]/[0.07] px-3.5 py-2.5 text-xs text-[var(--ink)] leading-snug flex items-start gap-2">
                    <Sparkles className="h-3.5 w-3.5 text-[#4F46E5] dark:text-[#A5B4FC] shrink-0 mt-0.5" />
                    <div className="min-w-0">
                      <span className="font-mono font-extrabold uppercase tracking-wider text-[10px] text-[#4F46E5] dark:text-[#A5B4FC] mr-1.5">
                        Key Takeaway:
                      </span>
                      <span className="font-semibold">{cur.keyIdea}</span>
                    </div>
                  </div>
                )}

                {cur.whatChanged && cur.whatChanged.length > 0 && (
                  <div className="rounded-[var(--r-sm)] border border-[var(--line-mid)] bg-[var(--paper-2)] px-3 py-2 space-y-1">
                    <p className="font-mono text-[10px] font-black uppercase tracking-wider text-[var(--ink-3)]">
                      What Changed in This Scene
                    </p>
                    <ul className="space-y-0.5 text-[11.5px] text-[var(--ink-2)]">
                      {cur.whatChanged.map((delta) => (
                        <li key={delta} className="flex items-start gap-1.5">
                          <span className="text-[var(--accent)] font-black">+</span>
                          <span>{delta}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                <BeginnerExplainCard
                  trackId={lesson.domainKind}
                  codeSnippet={cur.code}
                  lessonTitle={lesson.title}
                  searchSource={`${cur.title} ${cur.explanation} ${cur.notice ?? ""}`}
                />

                {cur.notice && (
                  <div className="rounded-[var(--r-sm)] border border-[var(--line-mid)] border-l-4 border-l-[var(--accent)] bg-[var(--paper-2)] text-[var(--ink)] px-3 py-2 text-xs font-bold leading-snug">
                    <span className="font-black uppercase tracking-wide text-[10px] text-[var(--accent)] mr-1.5">
                      Engineering Tip:
                    </span>
                    {cur.notice}
                  </div>
                )}
              </>
            )}
          </div>

          <LineCodeCard
            langLabel={lesson.codeLang.toUpperCase()}
            code={cur.code}
            activeLines={effectiveActiveLines}
            linkedHoverLines={linkedCodeLines}
            hoveredLine={hoveredCodeLine}
            onLineHover={setHoveredCodeLine}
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
