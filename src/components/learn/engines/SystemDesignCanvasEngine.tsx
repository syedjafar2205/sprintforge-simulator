"use client";

import { BeginnerExplainCard } from "./BeginnerExplainCard";

import React, { useEffect, useId, useRef } from "react";
import {
  Activity,
  CheckCircle2,
  Clock,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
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
  StagePlaybackButton,
  StepTimelineBar,
  useStageFullscreen,
} from "./AlgoCanvasEngine";

export interface TelemetryStripProps {
  cards: TelemetryCardSpec[];
  compact?: boolean;
}

/**
 * Adaptive 4-5 card telemetry HUD with left status accent stripe & tabular counters.
 */
export function TelemetryStrip({ cards, compact = false }: TelemetryStripProps) {
  if (!cards || cards.length === 0) return null;
  const colsClass = compact
    ? "flex flex-wrap items-stretch gap-1.5"
    : cards.length >= 5
      ? "grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2"
      : cards.length === 4
        ? "grid grid-cols-2 sm:grid-cols-4 gap-2"
        : "grid grid-cols-2 sm:grid-cols-3 gap-2";

  return (
    <div className={colsClass}>
      {cards.map((card, idx) => {
        const stripe =
          card.status === "bad"
            ? "border-l-[#e5534b] bg-[var(--coral)]/12"
            : card.status === "warn"
              ? "border-l-[#e8a33a] bg-[var(--yellow)]/18"
              : "border-l-[#4caf50] bg-[var(--acid)]/14";
        const valColor =
          card.status === "bad"
            ? "text-[var(--danger)]"
            : card.status === "warn"
              ? "text-[var(--warning)]"
              : "text-[var(--success)]";

        return (
          <div
            key={`${card.label}-${idx}`}
            className={`min-w-0 rounded-[var(--r-sm)] border-2 border-[var(--ink)] border-l-[5px] ${stripe} bg-[var(--surface)] ${
              compact ? "px-2.5 py-1.5 min-w-[92px]" : "px-2.5 py-2"
            } shadow-[var(--sh-sm)] learn-pop-in`}
          >
            <div className="truncate font-mono text-[9px] font-black uppercase tracking-wider text-[var(--ink-3)]">
              {card.label}
            </div>
            <div
              className={`truncate font-mono ${
                compact ? "text-xs" : "text-xs sm:text-sm"
              } font-black tabular-nums ${valColor}`}
            >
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
  {
    color: string;
    pillBg: string;
    pillText: string;
    shape: "circle" | "square" | "ping" | "cross";
    dashed?: boolean;
    dashPattern?: string;
  }
> = {
  request: {
    color: "#d97736",
    pillBg: "#f3b47f",
    pillText: "#111111",
    shape: "circle",
  },
  response: {
    color: "#2f8a43",
    pillBg: "#9fd28f",
    pillText: "#111111",
    shape: "circle",
  },
  handshake: {
    color: "#c98a16",
    pillBg: "#efb041",
    pillText: "#111111",
    shape: "circle",
  },
  heavy: {
    color: "#d4531f",
    pillBg: "#e8834d",
    pillText: "#111111",
    shape: "square",
  },
  health: {
    color: "#2f8a43",
    pillBg: "#f4fbef",
    pillText: "#111111",
    shape: "ping",
    dashed: true,
    dashPattern: "2 5",
  },
  miss: {
    color: "#6b54c2",
    pillBg: "#c9bcf5",
    pillText: "#111111",
    shape: "square",
    dashed: true,
    dashPattern: "5 4",
  },
  failed: {
    color: "#d4291b",
    pillBg: "#e5534b",
    pillText: "#ffffff",
    shape: "cross",
    dashed: true,
    dashPattern: "6 4",
  },
};

type SysArchetype = "crowd" | "device" | "cylinder" | "queue" | "diamond";
type SysIconKind =
  | "server"
  | "router"
  | "bolt"
  | "globe"
  | "video"
  | "shield"
  | "cube"
  | "signpost";

function getSysEntityArchetype(node: SysNodeSpec): {
  archetype: SysArchetype;
  icon: SysIconKind;
  isDown: boolean;
  pct: number | null;
} {
  const hay = `${node.id} ${node.label} ${node.sub}`.toLowerCase();
  const pillHay = `${node.loadPill ?? ""} ${node.label}`.toLowerCase();

  const isDown =
    /\b(offline|down|ejected|dead|crashed?|zombie|outage)\b/i.test(pillHay);

  const pctMatch = (node.loadPill ?? "").match(/(\d{1,3})\s*%/);
  const pct = pctMatch ? Math.max(0, Math.min(100, Number(pctMatch[1]))) : null;

  let archetype: SysArchetype = "diamond";
  if (
    /\b(users?|crowd|students?|creators?|followers?|cohorts?|subscribers?|visitors?|readers?)\b/i.test(
      hay
    ) &&
    !/\b(server|api|gateway|worker|service|db|cache|redis)\b/i.test(hay)
  ) {
    archetype = "crowd";
  } else if (
    /\b(browser|phone|mobile|device|laptop|alice|bob|aarav|client|sender|viewer)\b/i.test(
      hay
    ) &&
    !/\b(server|api|gateway|worker|service|db|cache|dns)\b/i.test(hay)
  ) {
    archetype = "device";
  } else if (
    /\b(queue|kafka|sqs|broker|dlq|pubsub|topic|stream|backlog)\b/i.test(hay)
  ) {
    archetype = "queue";
  } else if (
    /\b(postgres|postgresql|mysql|sql|nosql|shard|primary|replica|database|ledger|wal|db|metadata|table|index)\b/i.test(
      hay
    ) &&
    !/\b(redis|cache|api|proxy|router|bloom)\b/i.test(hay)
  ) {
    archetype = "cylinder";
  }

  let icon: SysIconKind = "server";
  if (/\b(lb|load\s*balanc|gateway|router|proxy|ingress)\b/i.test(hay)) {
    icon = "router";
  } else if (/\b(cache|redis|memcache|ttl|hit|bloom)\b/i.test(hay)) {
    icon = "bolt";
  } else if (/\b(cdn|edge|pop|dns|resolver|geo)\b/i.test(hay)) {
    icon = "globe";
  } else if (/\b(worker|transcod|video|consumer|job)\b/i.test(hay)) {
    icon = "video";
  } else if (/\b(auth|guard|vault|secret|policy|rate|limit|firewall|waf)\b/i.test(hay)) {
    icon = "shield";
  } else if (/\b(s3|object|blob|media|bucket|storage|archive)\b/i.test(hay)) {
    icon = "cube";
  } else if (/\b(session|registry|discovery|coordinator)\b/i.test(hay)) {
    icon = "signpost";
  }

  return { archetype, icon, isDown, pct };
}

function getDiamondColors(
  node: SysNodeSpec,
  icon: SysIconKind,
  isDown: boolean
) {
  if (isDown) {
    return {
      top: "#c7c3bc",
      lip: "#8c877f",
      text: "#2c2925",
      sub: "#4c4842",
      glow: "",
    };
  }
  if (node.state === "hot") {
    return {
      top: "#f3b0a6",
      lip: "#b85549",
      text: "#1d1b18",
      sub: "#571b14",
      glow: "#e5534b",
    };
  }
  if (node.state === "cached") {
    return {
      top: "#bfe8c6",
      lip: "#5d9e6b",
      text: "#1d1b18",
      sub: "#1c4a26",
      glow: "#7fc278",
    };
  }
  if (node.state === "added") {
    return {
      top: "#b6e2df",
      lip: "#4b9692",
      text: "#1d1b18",
      sub: "#15403e",
      glow: "#5eb5b0",
    };
  }
  if (node.state === "active") {
    if (icon === "router" || icon === "cube") {
      return {
        top: "#e7c39c",
        lip: "#a67b50",
        text: "#1d1b18",
        sub: "#4a331d",
        glow: "#efb041",
      };
    }
    if (icon === "globe" || icon === "video" || icon === "signpost") {
      return {
        top: "#c7dfbd",
        lip: "#6b935b",
        text: "#1d1b18",
        sub: "#224219",
        glow: "#7fc278",
      };
    }
    return {
      top: "#b3cbe8",
      lip: "#5e81ab",
      text: "#1d1b18",
      sub: "#1b3352",
      glow: "#8196f5",
    };
  }
  // Idle
  return {
    top: "var(--surface)",
    lip: "var(--surface-2)",
    text: "var(--ink)",
    sub: "var(--ink-3)",
    glow: "",
  };
}

function renderEntityIcon(icon: SysIconKind, strokeColor: string) {
  switch (icon) {
    case "router":
      return (
        <g stroke={strokeColor} strokeWidth="1.6" fill="none" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="-7" cy="0" r="2" fill={strokeColor} />
          <circle cx="7" cy="-4.5" r="2" />
          <circle cx="7" cy="4.5" r="2" />
          <path d="M -5 0 L 1 0 L 5 -4 M 1 0 L 5 4" />
        </g>
      );
    case "bolt":
      return (
        <path
          d="M 1 -8 L -5 1 L 0 1 L -1 8 L 5 -1 L 0 -1 Z"
          fill={strokeColor}
          stroke={strokeColor}
          strokeWidth="1"
          strokeLinejoin="round"
        />
      );
    case "globe":
      return (
        <g stroke={strokeColor} strokeWidth="1.5" fill="none">
          <circle cx="0" cy="0" r="7" />
          <ellipse cx="0" cy="0" rx="3.2" ry="7" />
          <line x1="-7" y1="0" x2="7" y2="0" />
        </g>
      );
    case "video":
      return (
        <g stroke={strokeColor} strokeWidth="1.5" fill="none" strokeLinejoin="round">
          <rect x="-8" y="-5" width="11" height="10" rx="2" />
          <polygon points="3,-2.5 8,-5 8,5 3,2.5" fill={strokeColor} />
        </g>
      );
    case "shield":
      return (
        <path
          d="M 0 -8 L 6.5 -5 V 0 C 6.5 4.2 3.4 7 0 8.5 C -3.4 7 -6.5 4.2 -6.5 0 V -5 Z"
          stroke={strokeColor}
          strokeWidth="1.6"
          fill="none"
          strokeLinejoin="round"
        />
      );
    case "cube":
      return (
        <g stroke={strokeColor} strokeWidth="1.5" fill="none" strokeLinejoin="round">
          <polygon points="0,-7.5 7,-3.5 0,0.5 -7,-3.5" />
          <path d="M -7 -3.5 V 4.5 L 0 8.5 L 7 4.5 V -3.5 M 0 0.5 V 8.5" />
        </g>
      );
    case "signpost":
      return (
        <g stroke={strokeColor} strokeWidth="1.5" fill="none" strokeLinecap="round" strokeLinejoin="round">
          <line x1="0" y1="-7" x2="0" y2="8" />
          <path d="M -6 -5 H 5 L 7 -3 L 5 -1 H -6 Z" />
          <path d="M 6 0 H -5 L -7 2 L -5 4 H 6 Z" />
        </g>
      );
    default:
      // Server rack icon
      return (
        <g stroke={strokeColor} strokeWidth="1.5" fill="none" strokeLinejoin="round">
          <rect x="-7.5" y="-6.5" width="15" height="5.5" rx="1.2" />
          <rect x="-7.5" y="1" width="15" height="5.5" rx="1.2" />
          <circle cx="-4" cy="-3.8" r="0.9" fill={strokeColor} />
          <circle cx="-4" cy="3.8" r="0.9" fill={strokeColor} />
        </g>
      );
  }
}

function splitNodeLines(txt: string, maxChars: number): string[] {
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
}

function getDiffChipStyle(diff: string): string {
  const t = diff.trim();
  if (t.startsWith("+")) return "bg-[#d7edc9] text-[#111]";
  if (t.startsWith("-") || t.startsWith("−") || t.startsWith("!")) {
    return "bg-[#fbd7d4] text-[#111]";
  }
  if (t.startsWith("~")) return "bg-[#fde8b8] text-[#111]";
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

/**
 * Pure Isometric System Design Simulator matching designed-to-scale.vercel.app:
 * 3D entity archetypes (Cylinders, Crowd Slabs, Mobile Devices, Queues, Diamonds),
 * shape-coded animated packet flows, integrated Telemetry HUD, Replay (R) & Pause (Space),
 * and zero mouse-over jitter.
 */
export function SystemDesignCanvasEngine({
  lesson,
  stepIdx,
  onStepChange,
  autoplay,
  playCompleted = false,
  onToggleAutoplay,
  paused,
  onTogglePaused,
  onReplay,
  replayNonce = 0,
  nextLessonTitle,
  onNextLesson,
}: SystemDesignCanvasEngineProps) {
  const uid = useId().replace(/:/g, "");
  const svgRef = useRef<SVGSVGElement | null>(null);
  const { stageWrapperRef, isFullscreen, toggleFullscreen } = useStageFullscreen();
  const [selectedNodeId, setSelectedNodeId] = React.useState<string | null>(null);
  const [clickPulseNonce, setClickPulseNonce] = React.useState(0);
  const prevLessonRef = useRef(lesson.id);

  useEffect(() => {
    if (prevLessonRef.current !== lesson.id) {
      prevLessonRef.current = lesson.id;
      setSelectedNodeId(null);
    }
  }, [lesson.id]);

  const total = lesson.steps.length;
  const clamped = Math.max(0, Math.min(stepIdx, Math.max(0, total - 1)));
  const cur = lesson.steps[clamped] ?? null;

  function handleNodeClick(nodeId: string) {
    setSelectedNodeId(nodeId);
    setClickPulseNonce((n) => n + 1);
    const curNode = cur?.nodes.find((n) => n.id === nodeId);
    const isFocusedHere =
      curNode &&
      (curNode.state === "active" ||
        curNode.state === "cached" ||
        curNode.state === "hot" ||
        cur?.packets.some((p) => p.fromId === nodeId || p.toId === nodeId));
    if (!isFocusedHere) {
      const targetStep = lesson.steps.findIndex((step, idx) => {
        if (idx === clamped) return false;
        const match = step.nodes.find((n) => n.id === nodeId);
        return Boolean(
          match &&
            (match.state === "active" ||
              match.state === "cached" ||
              match.state === "hot" ||
              step.packets.some((p) => p.fromId === nodeId || p.toId === nodeId))
        );
      });
      if (targetStep >= 0) {
        onStepChange(targetStep);
      }
    }
  }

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

  // Normalize node coordinates cleanly inside 820x440 isometric SVG stage
  const maxX = Math.max(100, ...cur.nodes.map((n) => n.x));
  const maxY = Math.max(100, ...cur.nodes.map((n) => n.y));
  const nodePos = new Map<string, { cx: number; cy: number; node: SysNodeSpec }>();

  for (const node of cur.nodes) {
    const nx = maxX <= 100 ? node.x / 100 : node.x / maxX;
    const ny = maxY <= 100 ? node.y / 100 : node.y / maxY;
    const cx = Math.max(96, Math.min(724, 96 + nx * 628));
    const cy = Math.max(76, Math.min(368, 76 + ny * 292));
    nodePos.set(node.id, { cx, cy, node });
  }

  const pairCounts = new Map<string, number>();
  for (const p of cur.packets) {
    const key = [p.fromId, p.toId].sort().join("::");
    pairCounts.set(key, (pairCounts.get(key) ?? 0) + 1);
  }
  const pairSeen = new Map<string, number>();

  const gridId = `sys-grid-${uid}`;
  const shadowId = `sys-shadow-${uid}`;
  const glowId = `sys-glow-${uid}`;
  const arrowId = `sys-arrow-${uid}`;
  const warnArrowId = `sys-arrow-warn-${uid}`;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
      {/* Left 7 Columns: Integrated Telemetry Stage Card + Bottom Timeline Rail (sticky on desktop so reading right explanation never leaves an empty left column) */}
      <div className="lg:col-span-7 min-w-0 space-y-3 lg:sticky lg:top-[124px] lg:max-h-[calc(100dvh-134px)] lg:overflow-y-auto rl-sidebar-scroll">
        <div
          ref={stageWrapperRef}
          className={
            isFullscreen
              ? "fixed inset-0 z-[90] flex h-dvh flex-col bg-[var(--paper)] p-4 sm:p-6 pt-[max(1rem,env(safe-area-inset-top,0px))] pb-[max(1rem,env(safe-area-inset-bottom,0px))] overflow-auto overscroll-contain"
              : "rounded-[var(--r)] border-2 border-[var(--ink)] bg-[var(--canvas)] shadow-[var(--sh)] overflow-hidden"
          }
        >
          {/* Integrated Stage Header: Left Telemetry HUD Chips + Right Replay / Pause / Play / Fullscreen */}
          <div className="flex flex-wrap items-start justify-between gap-2.5 border-b-2 border-[var(--ink)] bg-[var(--paper-2)] px-3 py-2.5">
            <div className="min-w-0 flex-1">
              <TelemetryStrip cards={cur.telemetry} compact />
            </div>

            <div className="flex flex-wrap items-center gap-1.5 shrink-0">
              <StagePlaybackButton
                playing={autoplay && !paused}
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

          {/* Interactive Isometric SVG Stage (Click any node to pulse packets & jump to its step) */}
          <div className="bg-[var(--paper)] p-2 sm:p-3">
            <svg
              key={`${lesson.id}-${clamped}-${replayNonce}-${clickPulseNonce}`}
              ref={svgRef}
              viewBox="0 0 820 440"
              className="w-full h-auto block rounded-[var(--r-sm)] border-2 border-[var(--ink)] bg-[var(--paper-2)] select-none"
              role="img"
              aria-label={`System design architecture diagram for ${cur.title}`}
            >
              <defs>
                {/* Faint isometric floor grid matching designed-to-scale */}
                <pattern
                  id={gridId}
                  width="56"
                  height="32"
                  patternUnits="userSpaceOnUse"
                >
                  <path
                    d="M 28 0 L 56 16 L 28 32 L 0 16 Z"
                    fill="none"
                    stroke="var(--line-soft)"
                    strokeWidth="1"
                  />
                </pattern>
                <filter id={shadowId} x="-12%" y="-12%" width="128%" height="132%">
                  <feDropShadow
                    dx="2"
                    dy="3.5"
                    stdDeviation="0"
                    floodColor="var(--shadow-color)"
                    floodOpacity="0.6"
                  />
                </filter>
                <filter id={glowId} x="-30%" y="-30%" width="160%" height="160%">
                  <feGaussianBlur stdDeviation="3.5" result="blur" />
                  <feMerge>
                    <feMergeNode in="blur" />
                    <feMergeNode in="SourceGraphic" />
                  </feMerge>
                </filter>
                <marker
                  id={arrowId}
                  viewBox="0 0 10 10"
                  refX="7"
                  refY="5"
                  markerWidth="5.5"
                  markerHeight="5.5"
                  orient="auto-start-reverse"
                >
                  <path d="M 0 1.5 L 8.5 5 L 0 8.5 z" fill="var(--ink)" />
                </marker>
                <marker
                  id={warnArrowId}
                  viewBox="0 0 10 10"
                  refX="7"
                  refY="5"
                  markerWidth="5.5"
                  markerHeight="5.5"
                  orient="auto-start-reverse"
                >
                  <path d="M 0 1.5 L 8.5 5 L 0 8.5 z" fill="#d4291b" />
                </marker>
              </defs>

              <rect width="820" height="440" fill={`url(#${gridId})`} />

              {/* Layer 1: Isometric Connection Links + Animated Shape-Coded Packets */}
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
                    : (seenIdx - (totalInPair - 1) / 2) * 116;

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
                      stroke={pkt.kind === "failed" ? "#d4291b" : pkt.kind === "health" ? "#2f8a43" : "var(--ink)"}
                      strokeOpacity={meta.dashed ? "0.75" : "0.78"}
                      strokeWidth={pkt.kind === "heavy" ? "2.8" : "2"}
                      strokeDasharray={meta.dashPattern}
                      className={pkt.kind === "health" || meta.dashed ? "learn-flow-edge" : undefined}
                      markerEnd={`url(#${pkt.kind === "failed" ? warnArrowId : arrowId})`}
                    />

                    {/* Shape-coded traveling packet */}
                    <g filter={`url(#${glowId})`}>
                      {meta.shape === "square" ? (
                        <rect
                          x="-5.5"
                          y="-5.5"
                          width="11"
                          height="11"
                          rx="2.5"
                          fill={meta.pillBg}
                          stroke="var(--ink)"
                          strokeWidth="1.8"
                        >
                          <animateMotion
                            dur={pkt.kind === "heavy" ? "2.5s" : "1.9s"}
                            begin={`${idx * 0.24}s`}
                            repeatCount="indefinite"
                          >
                            <mpath href={`#${pathId}`} />
                          </animateMotion>
                        </rect>
                      ) : meta.shape === "cross" ? (
                        <g>
                          <circle
                            r="6.5"
                            fill="#e5534b"
                            stroke="#111111"
                            strokeWidth="1.5"
                          />
                          <path
                            d="M -2.6 -2.6 L 2.6 2.6 M 2.6 -2.6 L -2.6 2.6"
                            stroke="#ffffff"
                            strokeWidth="1.7"
                            strokeLinecap="round"
                          />
                          <animateMotion
                            dur="2.1s"
                            begin={`${idx * 0.22}s`}
                            repeatCount="indefinite"
                          >
                            <mpath href={`#${pathId}`} />
                          </animateMotion>
                        </g>
                      ) : meta.shape === "ping" ? (
                        <circle
                          r="4.8"
                          fill="#f4fbef"
                          stroke="#2f8a43"
                          strokeWidth="2"
                        >
                          <animateMotion
                            dur="1.55s"
                            begin={`${idx * 0.2}s`}
                            repeatCount="indefinite"
                          >
                            <mpath href={`#${pathId}`} />
                          </animateMotion>
                        </circle>
                      ) : (
                        <circle
                          r="5.5"
                          fill={meta.pillBg}
                          stroke="var(--ink)"
                          strokeWidth="1.8"
                        >
                          <animateMotion
                            dur="1.85s"
                            begin={`${idx * 0.22}s`}
                            repeatCount="indefinite"
                          >
                            <mpath href={`#${pathId}`} />
                          </animateMotion>
                        </circle>
                      )}
                    </g>

                    {/* Destination arrival ripple */}
                    <circle
                      cx={to.cx}
                      cy={to.cy}
                      r="8"
                      fill="none"
                      stroke={meta.color}
                      strokeWidth="1.8"
                      strokeOpacity="0.45"
                    >
                      <animate
                        attributeName="r"
                        values="6;15"
                        dur="1.85s"
                        begin={`${idx * 0.24}s`}
                        repeatCount="indefinite"
                      />
                      <animate
                        attributeName="stroke-opacity"
                        values="0.55;0"
                        dur="1.85s"
                        begin={`${idx * 0.24}s`}
                        repeatCount="indefinite"
                      />
                    </circle>
                  </g>
                );
              })}

              {/* Layer 2: Isometric 3D Entities (Cylinders, Crowd Slabs, Phones, Queues, Diamonds) */}
              {cur.nodes.map((node) => {
                const pos = nodePos.get(node.id);
                if (!pos) return null;

                const { archetype, icon, isDown, pct } = getSysEntityArchetype(node);
                const labelLines = splitNodeLines(node.label, 18);
                const subLines = splitNodeLines(node.sub, 22);
                const cx = pos.cx;
                const cy = pos.cy;
                const isSelected = selectedNodeId === node.id;

                const interactiveProps = {
                  role: "button" as const,
                  tabIndex: 0,
                  "aria-label": `Inspect ${node.label}`,
                  onClick: () => handleNodeClick(node.id),
                  onKeyDown: (e: React.KeyboardEvent<SVGGElement>) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      handleNodeClick(node.id);
                    }
                  },
                  style: { cursor: "pointer", outline: "none" },
                };

                // Glow color under active/cached/hot entities or clicked node
                const floorGlow = isSelected
                  ? "#2563eb"
                  : isDown
                    ? ""
                    : node.state === "hot"
                      ? "#e5534b"
                      : node.state === "cached" || node.state === "added"
                        ? "#4caf50"
                        : node.state === "active"
                          ? "#8196f5"
                          : "";

                // Floating top status / visual CPU percentage meter bar
                const renderTopStatusBadge = (topAnchorY: number) => {
                  if (!node.loadPill) return null;
                  if (pct !== null) {
                    const meterBg =
                      pct >= 85
                        ? "#fbd7d4"
                        : pct >= 65
                          ? "#fde8b8"
                          : "#d7edc9";
                    const barColor =
                      pct >= 85
                        ? "#e5534b"
                        : pct >= 65
                          ? "#e8a33a"
                          : "#4caf50";
                    const mw = 92;
                    return (
                      <g transform={`translate(${cx}, ${Math.max(12, topAnchorY)})`}>
                        <rect
                          x={-mw / 2}
                          y="0"
                          width={mw}
                          height="18"
                          rx="9"
                          fill="var(--surface)"
                          stroke="var(--ink)"
                          strokeWidth="1.5"
                          filter={`url(#${shadowId})`}
                        />
                        <circle cx={-mw / 2 + 10} cy="9" r="4" fill={barColor} stroke="var(--ink)" strokeWidth="1" />
                        <rect
                          x={-mw / 2 + 18}
                          y="6"
                          width="42"
                          height="6"
                          rx="3"
                          fill={meterBg}
                          stroke="var(--ink)"
                          strokeWidth="0.8"
                        />
                        <rect
                          x={-mw / 2 + 18}
                          y="6"
                          width={Math.max(4, Math.round((42 * pct) / 100))}
                          height="6"
                          rx="3"
                          fill={barColor}
                        />
                        <text
                          x={mw / 2 - 7}
                          y="12.5"
                          textAnchor="end"
                          fill="var(--ink)"
                          fontSize="8.8"
                          fontWeight="900"
                          fontFamily="ui-monospace, monospace"
                        >
                          {pct}%
                        </text>
                      </g>
                    );
                  }

                  const pillW = Math.max(54, Math.min(144, node.loadPill.length * 6.0 + 16));
                  const isBad = isDown || node.state === "hot" || /miss|fail|oom|block|tamper/i.test(node.loadPill);
                  const isGood = !isBad && (node.state === "cached" || /✓|hit|clean|sync|leader|healthy|balanced/i.test(node.loadPill));
                  return (
                    <g transform={`translate(${cx}, ${Math.max(12, topAnchorY)})`}>
                      <rect
                        x={-pillW / 2}
                        y="0"
                        width={pillW}
                        height="18"
                        rx="9"
                        fill={isBad ? "#e5534b" : isGood ? "#dff0de" : "var(--ink)"}
                        stroke="var(--ink)"
                        strokeWidth="1.5"
                        filter={`url(#${shadowId})`}
                      />
                      <text
                        x="0"
                        y="12.2"
                        textAnchor="middle"
                        fill={isGood ? "#1d1b18" : "#ffffff"}
                        fontSize="8.5"
                        fontWeight="900"
                        fontFamily="ui-monospace, monospace"
                      >
                        {node.loadPill}
                      </text>
                    </g>
                  );
                };

                if (archetype === "cylinder") {
                  const colTop = isDown
                    ? "#c7c3bc"
                    : node.state === "hot"
                      ? "#f3b0a6"
                      : node.state === "cached" || node.state === "added"
                        ? "#cfe3b2"
                        : "#dcd2ee";
                  const colBody = isDown
                    ? "#9b968e"
                    : node.state === "hot"
                      ? "#df8d81"
                      : node.state === "cached" || node.state === "added"
                        ? "#b2d491"
                        : "#c4b6e0";
                  return (
                    <g key={node.id} {...interactiveProps}>
                      {floorGlow && (
                        <ellipse
                          cx={cx}
                          cy={cy + 20}
                          rx="46"
                          ry="18"
                          fill="none"
                          stroke={floorGlow}
                          strokeWidth="2.5"
                          strokeOpacity="0.65"
                          className="learn-algo-spotlight"
                        />
                      )}
                      <g filter={`url(#${shadowId})`}>
                        {/* Cylinder lower curve + body */}
                        <path
                          d={`M ${cx - 32} ${cy - 12} V ${cy + 14} A 32 13 0 0 0 ${cx + 32} ${cy + 14} V ${cy - 12} Z`}
                          fill={colBody}
                          stroke="var(--ink)"
                          strokeWidth="2"
                        />
                        {/* Mid cylindrical divider band */}
                        <path
                          d={`M ${cx - 32} ${cy + 1} A 32 11 0 0 0 ${cx + 32} ${cy + 1}`}
                          fill="none"
                          stroke="var(--ink)"
                          strokeWidth="1.4"
                          strokeOpacity="0.65"
                        />
                        {/* Cylinder isometric ellipse cap */}
                        <ellipse
                          cx={cx}
                          cy={cy - 12}
                          rx="32"
                          ry="13"
                          fill={colTop}
                          stroke="var(--ink)"
                          strokeWidth="2"
                        />
                      </g>
                      <text
                        x={cx}
                        y={cy - 9}
                        textAnchor="middle"
                        fill="#1d1b18"
                        fontSize="9.5"
                        fontWeight="900"
                        fontFamily="ui-monospace, monospace"
                      >
                        {labelLines[0]?.slice(0, 12)}
                      </text>
                      {renderTopStatusBadge(cy - 48)}
                      {/* Clean Label Pill below cylinder */}
                      <g transform={`translate(${cx}, ${cy + 28})`}>
                        <rect
                          x={-Math.min(84, Math.max(54, node.label.length * 3.8 + 14))}
                          y="0"
                          width={Math.min(168, Math.max(108, node.label.length * 7.6 + 24))}
                          height={subLines.length > 1 ? 34 : 28}
                          rx="6"
                          fill="var(--surface)"
                          stroke="var(--ink)"
                          strokeWidth="1.5"
                        />
                        <text
                          x="0"
                          y="12"
                          textAnchor="middle"
                          fill="var(--ink)"
                          fontSize="9.5"
                          fontWeight="900"
                          fontFamily="ui-monospace, monospace"
                        >
                          {node.label}
                        </text>
                        <text
                          x="0"
                          y="23"
                          textAnchor="middle"
                          fill="var(--ink-3)"
                          fontSize="8.2"
                          fontWeight="700"
                          fontFamily="ui-monospace, monospace"
                        >
                          {node.sub}
                        </text>
                      </g>
                    </g>
                  );
                }

                if (archetype === "crowd") {
                  const avatars = [
                    { dx: -32, dy: -6, shirt: "#8196f5" },
                    { dx: -12, dy: -10, shirt: "#e8834d" },
                    { dx: 10, dy: -10, shirt: "#7fc278" },
                    { dx: 30, dy: -6, shirt: "#efb041" },
                    { dx: -22, dy: 4, shirt: "#c9bcf5" },
                    { dx: 0, dy: 6, shirt: "#9fd28f" },
                    { dx: 22, dy: 4, shirt: "#fa9387" },
                  ];
                  return (
                    <g key={node.id} opacity={node.state === "idle" ? 0.65 : 1} {...interactiveProps}>
                      <g filter={`url(#${shadowId})`}>
                        <polygon
                          points={`${cx},${cy - 20} ${cx + 66},${cy + 2} ${cx},${cy + 24} ${cx - 66},${cy + 2}`}
                          fill="var(--surface)"
                          stroke="var(--ink)"
                          strokeWidth="2"
                          strokeLinejoin="round"
                        />
                        <path
                          d={`M ${cx - 66} ${cy + 2} V ${cy + 8} L ${cx} ${cy + 30} L ${cx + 66} ${cy + 8} V ${cy + 2}`}
                          fill="var(--surface-2)"
                          stroke="var(--ink)"
                          strokeWidth="2"
                          strokeLinejoin="round"
                        />
                      </g>
                      {avatars.map((av, aIdx) => (
                        <g key={aIdx} transform={`translate(${cx + av.dx}, ${cy + av.dy})`}>
                          <rect x="-4.5" y="-1" width="9" height="8" rx="3" fill={av.shirt} stroke="var(--ink)" strokeWidth="1.2" />
                          <circle cx="0" cy="-5" r="3.5" fill="#f7d7b9" stroke="var(--ink)" strokeWidth="1.2" />
                        </g>
                      ))}
                      {renderTopStatusBadge(cy - 44)}
                      <g transform={`translate(${cx}, ${cy + 34})`}>
                        <rect
                          x="-66"
                          y="0"
                          width="132"
                          height="20"
                          rx="10"
                          fill="var(--surface)"
                          stroke="var(--ink)"
                          strokeWidth="1.5"
                        />
                        <text
                          x="0"
                          y="13.5"
                          textAnchor="middle"
                          fill="var(--ink)"
                          fontSize="9"
                          fontWeight="900"
                          fontFamily="ui-monospace, monospace"
                        >
                          {node.label}
                        </text>
                      </g>
                    </g>
                  );
                }

                if (archetype === "device") {
                  return (
                    <g key={node.id} {...interactiveProps}>
                      {floorGlow && (
                        <ellipse
                          cx={cx}
                          cy={cy + 8}
                          rx="48"
                          ry="20"
                          fill="none"
                          stroke={floorGlow}
                          strokeWidth="2.5"
                          strokeOpacity="0.6"
                        />
                      )}
                      <g filter={`url(#${shadowId})`}>
                        <polygon
                          points={`${cx},${cy - 16} ${cx + 48},${cy + 4} ${cx},${cy + 24} ${cx - 48},${cy + 4}`}
                          fill="var(--surface)"
                          stroke="var(--ink)"
                          strokeWidth="2"
                          strokeLinejoin="round"
                        />
                        {/* Upright isometric phone */}
                        <rect
                          x={cx - 12}
                          y={cy - 30}
                          width="24"
                          height="38"
                          rx="4"
                          fill="#252830"
                          stroke="var(--ink)"
                          strokeWidth="2"
                        />
                        <rect
                          x={cx - 9}
                          y={cy - 25}
                          width="18"
                          height="28"
                          rx="2"
                          fill="#f4ebe0"
                        />
                        <rect x={cx - 5} y={cy - 20} width="10" height="4" rx="1" fill="#8196f5" />
                        <rect x={cx - 5} y={cy - 13} width="10" height="4" rx="1" fill="#9fd28f" />
                      </g>
                      {renderTopStatusBadge(cy - 54)}
                      <g transform={`translate(${cx}, ${cy + 28})`}>
                        <rect
                          x="-56"
                          y="0"
                          width="112"
                          height="20"
                          rx="10"
                          fill="var(--surface)"
                          stroke="var(--ink)"
                          strokeWidth="1.5"
                        />
                        <text
                          x="0"
                          y="13"
                          textAnchor="middle"
                          fill="var(--ink)"
                          fontSize="9"
                          fontWeight="900"
                          fontFamily="ui-monospace, monospace"
                        >
                          {node.label}
                        </text>
                      </g>
                    </g>
                  );
                }

                if (archetype === "queue") {
                  return (
                    <g key={node.id} {...interactiveProps}>
                      <g filter={`url(#${shadowId})`}>
                        <rect
                          x={cx - 72}
                          y={cy - 22}
                          width="144"
                          height="44"
                          rx="14"
                          fill="var(--paper)"
                          stroke="var(--ink)"
                          strokeWidth="2"
                          strokeDasharray="6 4"
                        />
                      </g>
                      <text
                        x={cx}
                        y={cy - 7}
                        textAnchor="middle"
                        fill="var(--ink-3)"
                        fontSize="8.5"
                        fontWeight="900"
                        fontFamily="ui-monospace, monospace"
                      >
                        QUEUE · {node.label.toUpperCase().slice(0, 14)}
                      </text>
                      {[-32, -16, 0, 16, 32].map((dx, qIdx) => (
                        <circle
                          key={qIdx}
                          cx={cx + dx}
                          cy={cy + 8}
                          r="4.5"
                          fill={qIdx === 4 ? "#e8834d" : "#efb041"}
                          stroke="var(--ink)"
                          strokeWidth="1.5"
                        />
                      ))}
                      {renderTopStatusBadge(cy - 44)}
                    </g>
                  );
                }

                // Default: True 3D Isometric Diamond Server / LB / Cache / CDN / Worker Block
                const colors = getDiamondColors(node, icon, isDown);
                const rx = 62;
                const ry = 28;
                const depth = 9;

                return (
                  <g key={node.id} {...interactiveProps}>
                    {floorGlow && (
                      <polygon
                        points={`${cx},${cy - ry - 6} ${cx + rx + 10},${cy} ${cx},${cy + ry + depth + 6} ${cx - rx - 10},${cy}`}
                        fill="none"
                        stroke={floorGlow}
                        strokeWidth="2.5"
                        strokeOpacity="0.65"
                        className="learn-algo-spotlight"
                      />
                    )}

                    {/* Isometric extruded side/bottom rim */}
                    <g filter={`url(#${shadowId})`}>
                      <polygon
                        points={`${cx - rx},${cy} ${cx},${cy + ry} ${cx + rx},${cy} ${cx + rx},${cy + depth} ${cx},${cy + ry + depth} ${cx - rx},${cy + depth}`}
                        fill={colors.lip}
                        stroke="var(--ink)"
                        strokeWidth="2"
                        strokeLinejoin="round"
                      />
                      {/* Top Isometric Diamond Face */}
                      <polygon
                        points={`${cx},${cy - ry} ${cx + rx},${cy} ${cx},${cy + ry} ${cx - rx},${cy}`}
                        fill={colors.top}
                        stroke="var(--ink)"
                        strokeWidth="2"
                        strokeLinejoin="round"
                      />
                    </g>

                    {/* Crisp Vector Archetype Icon */}
                    <g transform={`translate(${cx}, ${cy - 8})`}>
                      {renderEntityIcon(icon, colors.text)}
                    </g>

                    <text
                      x={cx}
                      y={cy + 12}
                      textAnchor="middle"
                      fill={colors.text}
                      fontSize="9.8"
                      fontWeight="900"
                      fontFamily="ui-sans-serif, system-ui, sans-serif"
                    >
                      {labelLines[0]}
                    </text>
                    {labelLines[1] && (
                      <text
                        x={cx}
                        y={cy + 22}
                        textAnchor="middle"
                        fill={colors.text}
                        fontSize="8.8"
                        fontWeight="800"
                        fontFamily="ui-sans-serif, system-ui, sans-serif"
                      >
                        {labelLines[1]}
                      </text>
                    )}

                    {/* Crashed / Down X Stamp */}
                    {isDown && (
                      <g transform={`translate(${cx}, ${cy - 2})`}>
                        <circle r="13" fill="#e5534b" stroke="#111111" strokeWidth="2" />
                        <path
                          d="M -5 -5 L 5 5 M 5 -5 L -5 5"
                          stroke="#ffffff"
                          strokeWidth="2.5"
                          strokeLinecap="round"
                        />
                      </g>
                    )}

                    {renderTopStatusBadge(cy - ry - 24)}
                  </g>
                );
              })}

              {/* Layer 3: Collision-Aware Packet Label Pills */}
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
                      : (seenIdx - (totalInPair - 1) / 2) * 116;
                  const ctrlX = (from.cx + to.cx) / 2 + nx * curveOffset;
                  const ctrlY = (from.cy + to.cy) / 2 + ny * curveOffset;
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
                    184,
                    Math.max(66, pkt.label.length * 6.1 + 16)
                  );
                  nodePos.forEach((nPos) => {
                    const withinX = Math.abs(pillX - nPos.cx) < 64 + pillW / 2;
                    const withinY = pillY > nPos.cy - 44 && pillY < nPos.cy + 36;
                    if (withinX && withinY) {
                      pillY = pillY >= nPos.cy ? nPos.cy + 44 : nPos.cy - 50;
                    }
                  });
                  for (const prev of placedPills) {
                    if (
                      Math.abs(pillX - prev.x) < (pillW + prev.w) / 2 + 8 &&
                      Math.abs(pillY - prev.y) < 24
                    ) {
                      pillY = prev.y + (pillY >= prev.y ? 26 : -26);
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
                          rx="9.5"
                          fill="var(--surface)"
                          stroke="var(--ink)"
                          strokeWidth="1.5"
                        />
                        <circle
                          cx={-pillW / 2 + 9}
                          cy="-0.5"
                          r="3.2"
                          fill={meta.pillBg}
                          stroke="var(--ink)"
                          strokeWidth="1"
                        />
                        <text
                          x="4"
                          y="3"
                          textAnchor="middle"
                          fill="var(--ink)"
                          fontSize="9"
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

          {/* Bottom-Left Shape-Matched Packet Legend + Interactive Component Inspector */}
          <div className="border-t-2 border-[var(--ink)] bg-[var(--paper-2)] px-3 py-2 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                {lesson.packetLegend.map((item) => {
                  const meta = PACKET_META[item.kind];
                  return (
                    <span
                      key={`${item.kind}-${item.label}`}
                      className="inline-flex items-center gap-1.5 rounded-[var(--r-sm)] border border-[var(--ink)] bg-[var(--surface)] px-2 py-0.5 font-mono text-[10px] font-bold text-[var(--ink)]"
                    >
                      {meta.shape === "square" ? (
                        <span
                          className="h-2.5 w-2.5 rounded-[2px] border border-[var(--ink)]/50 shrink-0"
                          style={{ backgroundColor: meta.pillBg }}
                        />
                      ) : meta.shape === "cross" ? (
                        <span className="inline-flex h-3 w-3 items-center justify-center rounded-full bg-[#e5534b] text-[8px] font-black text-white border border-[var(--ink)]/50 shrink-0">
                          ×
                        </span>
                      ) : meta.shape === "ping" ? (
                        <span className="h-2.5 w-2.5 rounded-full bg-[#f4fbef] border-2 border-[#2f8a43] shrink-0" />
                      ) : (
                        <span
                          className="h-2.5 w-2.5 rounded-full border border-[var(--ink)]/50 shrink-0"
                          style={{ backgroundColor: meta.pillBg }}
                        />
                      )}
                      {item.label}
                    </span>
                  );
                })}
              </div>
              <span className="font-mono text-[10px] font-bold text-[var(--ink-3)]">
                Tip: Click any diagram component to pulse traffic or inspect
              </span>
            </div>

            {(() => {
              const selNode = selectedNodeId
                ? cur.nodes.find((n) => n.id === selectedNodeId)
                : null;
              if (!selNode) return null;
              const touching = cur.packets.filter(
                (p) => p.fromId === selNode.id || p.toId === selNode.id
              );
              return (
                <div className="rounded-[var(--r-sm)] border-2 border-[var(--accent)] bg-[var(--surface)] px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-extrabold text-[var(--ink)]">
                        {selNode.label}
                      </span>
                      {selNode.loadPill && (
                        <Mark color="yellow" className="!text-[9.5px]">
                          {selNode.loadPill}
                        </Mark>
                      )}
                      <span className="font-mono text-[10.5px] text-[var(--ink-2)]">
                        {selNode.sub}
                      </span>
                    </div>
                    <p className="font-mono text-[10.5px] text-[var(--ink-3)]">
                      {touching.length > 0
                        ? `Traffic: ${touching.map((p) => p.label).join(" · ")}`
                        : "Idle in this step — click another active component or step forward."}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedNodeId(null)}
                    className="btn press !h-7 !px-2 text-[10.5px]"
                  >
                    Clear
                  </button>
                </div>
              );
            })()}
          </div>
        </div>

        {/* Bottom Connected Timeline Stepper Rail */}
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
                STEP {clamped + 1} / {total} · {getFriendlyStepTag(cur.tag)}
              </Mark>
              <Mark color="surface" className="!text-[10px]">
                <Clock className="h-3 w-3" />
                {lesson.duration} · {lesson.difficulty} · {total} steps
              </Mark>
            </div>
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
            trackId="sysdesign"
            lessonTitle={lesson.title}
            searchSource={`${cur.title} ${cur.explanation} ${cur.callout ?? ""} ${cur.whatChanged.join(" ")}`}
            exampleOutput={
              cur.whatChanged.length > 0
                ? `Step flow update: ${cur.whatChanged.join(" • ")}`
                : undefined
            }
          />

          {cur.callout && (
            <div
              className={`rounded-[var(--r-sm)] border border-[var(--line-mid)] border-l-4 px-3 py-2 text-xs font-bold text-[var(--ink)] leading-snug bg-[var(--paper-2)] ${
                cur.calloutTitle === "Watch out"
                  ? "border-l-[var(--coral)]"
                  : cur.calloutTitle === "Good to know"
                    ? "border-l-[var(--acid)]"
                    : "border-l-[var(--accent)]"
              }`}
            >
              <span className="font-black uppercase tracking-wide text-[10px] text-[var(--accent)] mr-1.5">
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
                      (idx / Math.max(1, lesson.goals.length - 1)) * (total - 1)
                    );
              const unlocked = clamped >= threshold;
              return (
                <li
                  key={goal}
                  className={`flex items-start gap-2 rounded-[var(--r-sm)] border px-2.5 py-1.5 text-xs transition-[background-color,border-color,color] ${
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
  );
}
