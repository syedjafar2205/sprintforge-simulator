"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Box,
  Captions,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Cpu,
  Layers,
  ListOrdered,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  StickyNote,
  Terminal,
} from "lucide-react";
import { MobileBottomSheet } from "../../mobile/MobileBottomSheet";
import type {
  AppliedStep,
  AppliedVisualLesson,
  IsoFloorZone,
  StageNoteCard,
} from "../../../domain/visual-syllabus/types";
import { Button, Label, Mark } from "../../roleloop/ui";
import { BeginnerExplainCard } from "./BeginnerExplainCard";
import { DomainMiniVisualizer } from "./DomainMiniVisualizers";
import {
  getFriendlyStepTag,
  InteractiveFocusBar,
  LineCodeCard,
  StepTimelineBar,
  useStageFullscreen,
} from "./AlgoCanvasEngine";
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
  speedMultiplier?: number;
  onSpeedChange?: (s: number) => void;
}

interface IsoCamera {
  yaw: number;
  pitch: number;
  panX: number;
  panY: number;
  zoom: number;
}

const DEFAULT_CAMERA: IsoCamera = {
  yaw: 0,
  pitch: 1,
  panX: 0,
  panY: 0,
  zoom: 1,
};

const SPEED_OPTIONS = [0.75, 1, 1.25, 1.5] as const;

const TEXT_SIZE_CLASSES = {
  sm: {
    body: "text-[11.5px] sm:text-xs leading-relaxed",
    caption: "text-[11px] leading-snug",
    meta: "text-[11px] leading-snug",
  },
  md: {
    body: "text-xs sm:text-[13px] leading-relaxed",
    caption: "text-xs leading-snug",
    meta: "text-[11.5px] leading-snug",
  },
  lg: {
    body: "text-[13.5px] sm:text-[14.5px] leading-relaxed",
    caption: "text-[13px] leading-snug",
    meta: "text-xs sm:text-[13px] leading-snug",
  },
} as const;

const DOMAIN_BADGES: Record<
  AppliedVisualLesson["domainKind"],
  { label: string; color: string }
> = {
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
  pm: { label: "Product & Sprint Strategy", color: "indigo" },
  sdlc_adlc: { label: "SDLC & Agentic Lifecycle", color: "cyan" },
};

const ZONE_TONE_STYLES: Record<
  NonNullable<IsoFloorZone["tone"]>,
  { fill: string; stroke: string; labelBg: string; labelText: string }
> = {
  indigo: {
    fill: "rgba(79, 70, 229, 0.055)",
    stroke: "#4F46E5",
    labelBg: "#EEF2FF",
    labelText: "#312E81",
  },
  emerald: {
    fill: "rgba(5, 150, 105, 0.055)",
    stroke: "#059669",
    labelBg: "#ECFDF5",
    labelText: "#065F46",
  },
  amber: {
    fill: "rgba(217, 119, 6, 0.06)",
    stroke: "#D97706",
    labelBg: "#FEF3C7",
    labelText: "#92400E",
  },
  rose: {
    fill: "rgba(225, 29, 72, 0.065)",
    stroke: "#E11D48",
    labelBg: "#FFF1F2",
    labelText: "#9F1239",
  },
  sky: {
    fill: "rgba(2, 132, 199, 0.055)",
    stroke: "#0284C7",
    labelBg: "#E0F2FE",
    labelText: "#075985",
  },
};

const PACKET_TONE_COLORS: Record<
  "indigo" | "emerald" | "amber" | "violet" | "rose" | "sky",
  { bg: string; dot: string }
> = {
  indigo: { bg: "#4F46E5", dot: "#C7D2FE" },
  emerald: { bg: "#059669", dot: "#A7F3D0" },
  amber: { bg: "#D97706", dot: "#FDE68A" },
  violet: { bg: "#4F46E5", dot: "#DDD6FE" },
  rose: { bg: "#E11D48", dot: "#FECDD3" },
  sky: { bg: "#0284C7", dot: "#BAE6FD" },
};

function clampVal(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function projectPoint(
  x: number,
  y: number,
  z: number,
  cam: IsoCamera,
  originX = 380,
  originY = 172
): { x: number; y: number; depth: number; scale: number } {
  const dx = x - originX;
  const dy = y - originY;
  const cosY = Math.cos(cam.yaw);
  const sinY = Math.sin(cam.yaw);
  const rx = dx * cosY - dy * sinY;
  const ry = dx * sinY + dy * cosY;
  const py = ry * cam.pitch - z;
  const sx = originX + rx * cam.zoom + cam.panX;
  const sy = originY + py * cam.zoom + cam.panY;
  const perspective = clampVal(1 + ry * 0.00042, 0.88, 1.12);
  return {
    x: sx,
    y: sy,
    depth: ry,
    scale: cam.zoom * perspective,
  };
}

function isCameraModified(cam: IsoCamera): boolean {
  return (
    Math.abs(cam.yaw - DEFAULT_CAMERA.yaw) > 0.001 ||
    Math.abs(cam.pitch - DEFAULT_CAMERA.pitch) > 0.001 ||
    Math.abs(cam.panX - DEFAULT_CAMERA.panX) > 0.5 ||
    Math.abs(cam.panY - DEFAULT_CAMERA.panY) > 0.5 ||
    Math.abs(cam.zoom - DEFAULT_CAMERA.zoom) > 0.001
  );
}

function truncateText(text: string, max: number): string {
  return text.length > max ? `${text.slice(0, max - 1)}…` : text;
}

function firstSentence(text: string): string {
  const cleaned = text.replace(/`/g, "").trim();
  const match = cleaned.match(/^.+?[.!?](?=\s|$)/);
  const out = match ? match[0] : cleaned;
  return out.length > 150 ? `${out.slice(0, 147).trimEnd()}…` : out;
}

function synthesizeZones(
  stages: AppliedStep["stages"],
  tag: AppliedStep["tag"]
): IsoFloorZone[] {
  const n = stages.length;
  if (n === 0) return [];
  const hasAnyError = stages.some((s) => s.state === "error") || tag === "WATCH OUT";
  if (n <= 3) {
    return [
      {
        id: "zone-main",
        label: hasAnyError ? "ALERT & EXECUTION ZONE" : "EXECUTION PIPELINE",
        fromIdx: 0,
        toIdx: n - 1,
        tone: hasAnyError ? "rose" : "indigo",
      },
    ];
  }
  const split = Math.floor(n / 2);
  const leftError = stages.slice(0, split).some((s) => s.state === "error");
  const rightError = stages.slice(split).some((s) => s.state === "error");
  return [
    {
      id: "zone-ingress",
      label: leftError ? "INGRESS · FAULT" : "INGRESS & CONTEXT",
      fromIdx: 0,
      toIdx: split - 1,
      tone: leftError ? "rose" : "indigo",
    },
    {
      id: "zone-core",
      label: rightError ? "CORE · HAZARD" : "CORE & OUTPUT",
      fromIdx: split,
      toIdx: n - 1,
      tone: rightError ? "rose" : "emerald",
    },
  ];
}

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
    .filter(
      (t) =>
        t.length >= 3 &&
        !["the", "and", "for", "with", "into", "from"].includes(t)
    );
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

function renderSvgNoteCard(card: StageNoteCard) {
  const rows = card.rows.slice(0, 4);
  const hasSpark = card.kind === "sparkline" && card.sparkline && card.sparkline.length >= 2;
  const rowH = card.kind === "bars" ? 22 : 18;
  const headerH = 26;
  const sparkH = hasSpark ? 42 : 0;
  const cardW = 212;
  const cardH = Math.max(66, headerH + sparkH + rows.length * rowH + 10);

  let sparkPoints = "";
  let sparkArea = "";
  if (hasSpark && card.sparkline) {
    const vals = card.sparkline;
    const minV = Math.min(...vals);
    const maxV = Math.max(...vals);
    const span = Math.max(1e-6, maxV - minV);
    const x0 = 12;
    const w = cardW - 24;
    const yTop = headerH + 4;
    const h = 30;
    const pts = vals.map((v, idx) => {
      const px = x0 + (w * idx) / Math.max(1, vals.length - 1);
      const py = yTop + h - ((v - minV) / span) * h;
      return { px, py };
    });
    sparkPoints = pts.map((p) => `${p.px.toFixed(1)},${p.py.toFixed(1)}`).join(" ");
    sparkArea = `${x0},${yTop + h} ${sparkPoints} ${x0 + w},${yTop + h}`;
  }

  return (
    <g transform="translate(14, 14)">
      <rect
        x="0"
        y="0"
        width={cardW}
        height={cardH}
        rx="10"
        fill="#FFFFFF"
        fillOpacity="0.95"
        stroke="#1B1B4B"
        strokeOpacity="0.18"
        strokeWidth="1.25"
      />
      <rect x="0" y="0" width={cardW} height="22" rx="10" fill="#EEF2FF" />
      <rect x="0" y="12" width={cardW} height="10" fill="#EEF2FF" />
      <circle cx="11" cy="11" r="3" fill="#4F46E5" />
      <text
        x="19"
        y="14.5"
        fontSize="9"
        fontWeight="800"
        fontFamily="ui-monospace, monospace"
        fill="#1B1B4B"
      >
        {truncateText(card.title.toUpperCase(), 26)}
      </text>

      {hasSpark && (
        <g>
          <polygon points={sparkArea} fill="#4F46E5" fillOpacity="0.12" />
          <polyline
            points={sparkPoints}
            fill="none"
            stroke="#4F46E5"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </g>
      )}

      {rows.map((row, idx) => {
        const ry = headerH + sparkH + idx * rowH;
        const pct = clampVal(row.pct ?? 60, 4, 100);
        if (card.kind === "bars") {
          return (
            <g key={`${row.label}-${idx}`} transform={`translate(10, ${ry})`}>
              <text
                x="0"
                y="8"
                fontSize="8.5"
                fontWeight="700"
                fill="#1B1B4B"
              >
                {truncateText(row.label, 18)}
              </text>
              <text
                x={cardW - 20}
                y="8"
                textAnchor="end"
                fontSize="8.5"
                fontWeight="800"
                fontFamily="ui-monospace, monospace"
                fill="#4F46E5"
              >
                {truncateText(row.value, 8)}
              </text>
              <rect
                x="0"
                y="12"
                width={cardW - 20}
                height="5"
                rx="2.5"
                fill="#E2E8F0"
              />
              <rect
                x="0"
                y="12"
                width={((cardW - 20) * pct) / 100}
                height="5"
                rx="2.5"
                fill={idx === 0 ? "#4F46E5" : "#0284C7"}
              />
            </g>
          );
        }

        return (
          <g key={`${row.label}-${idx}`} transform={`translate(10, ${ry})`}>
            <text
              x="0"
              y="10"
              fontSize="8.5"
              fontWeight="700"
              fill="#334155"
            >
              {truncateText(row.label, 16)}
            </text>
            {row.badge ? (
              <g transform={`translate(${cardW - 22}, 1)`}>
                <rect
                  x="-54"
                  y="0"
                  width="54"
                  height="13"
                  rx="4"
                  fill="#EEF2FF"
                  stroke="#4F46E5"
                  strokeOpacity="0.3"
                  strokeWidth="0.8"
                />
                <text
                  x="-27"
                  y="9.5"
                  textAnchor="middle"
                  fontSize="7.5"
                  fontWeight="800"
                  fontFamily="ui-monospace, monospace"
                  fill="#312E81"
                >
                  {truncateText(row.badge, 9)}
                </text>
              </g>
            ) : (
              <text
                x={cardW - 20}
                y="10"
                textAnchor="end"
                fontSize="8.5"
                fontWeight="800"
                fontFamily="ui-monospace, monospace"
                fill="#1B1B4B"
              >
                {truncateText(row.value, 14)}
              </text>
            )}
          </g>
        );
      })}
    </g>
  );
}

/**
 * Interactive 7-Layer 3D Isometric Visual Canvas for RoleLoop Applied Tech Tracks.
 */
export function AppliedTechCanvasEngine({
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
  onOpenRunnableSandbox,
  nextLessonTitle,
  onNextLesson,
  speedMultiplier,
  onSpeedChange,
}: AppliedTechCanvasEngineProps) {
  const { stageWrapperRef, isFullscreen, toggleFullscreen } = useStageFullscreen();
  const [selectedItemId, setSelectedItemId] = useState<string | null>(null);
  const [hoveredItemId, setHoveredItemId] = useState<string | null>(null);
  const [hoveredCodeLine, setHoveredCodeLine] = useState<number | null>(null);
  const [diagramStyle, setDiagramStyle] = useState<"flat" | "isometric">("isometric");
  const [camera, setCamera] = useState<IsoCamera>(DEFAULT_CAMERA);
  const [isDraggingCam, setIsDraggingCam] = useState(false);
  const [internalSpeed, setInternalSpeed] = useState<number>(1);
  const [ccEnabled, setCcEnabled] = useState<boolean>(true);
  const [textSize, setTextSize] = useState<"sm" | "md" | "lg">("md");
  const [noteCardOpen, setNoteCardOpen] = useState<boolean>(false);
  const [rightTab, setRightTab] = useState<"explain" | "scenes">("explain");
  const [mobileControlsOpen, setMobileControlsOpen] = useState(false);

  const clearHoverTimerRef = useRef<number | null>(null);
  const scrubberScrollRef = useRef<HTMLDivElement | null>(null);
  const dragStateRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    startCam: IsoCamera;
    shiftKey: boolean;
    moved: boolean;
  } | null>(null);
  const suppressNextNodeClickRef = useRef<boolean>(false);

  const effectiveSpeed = speedMultiplier ?? internalSpeed;
  const handleSpeedSelect = useCallback(
    (s: number) => {
      setInternalSpeed(s);
      onSpeedChange?.(s);
    },
    [onSpeedChange]
  );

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
    setNoteCardOpen(Boolean(cur?.noteCard));
  }, [lesson.id, clamped, cur?.noteCard]);

  // Keep active step pill centered in the horizontal timeline scrubber
  useEffect(() => {
    const strip = scrubberScrollRef.current;
    if (!strip) return;
    const activeEl = strip.querySelector<HTMLElement>('[data-active-step="true"]');
    if (activeEl) {
      activeEl.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "center" });
    }
  }, [clamped, lesson.id]);

  // Keyboard shortcuts (respecting e.defaultPrevented so parent shells never double-fire)
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.defaultPrevented) return;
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
      } else if (e.key === " ") {
        if (target && (target.tagName === "BUTTON" || target.tagName === "A")) return;
        e.preventDefault();
        if (autoplay && paused) {
          onTogglePaused();
        } else {
          onToggleAutoplay();
        }
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [clamped, total, onStepChange, autoplay, paused, onTogglePaused, onToggleAutoplay]);

  const activeNoteCard: StageNoteCard | null = useMemo(() => {
    if (!cur) return null;
    if (cur.noteCard) return cur.noteCard;
    if (cur.attentionBars && cur.attentionBars.length > 0) {
      return {
        title: "Signal Focus Weights",
        kind: "bars",
        rows: cur.attentionBars.slice(0, 4).map((b) => ({
          label: b.label,
          value: `${b.weight}%`,
          pct: b.weight,
        })),
      };
    }
    return null;
  }, [cur]);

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
  const inspIdx = inspId
    ? stages.findIndex((s, i) => `stage-${s.id}-${i}` === inspId)
    : -1;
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
          findMatchedLinesForStage(cur.code, s, i, stages.length).includes(
            hoveredCodeLine
          )
        )
      : -1;

  const activeCodeLang = cur.codeLang ?? lesson.codeLang;
  const sandboxLang: "python" | "javascript" =
    activeCodeLang === "python" ? "python" : "javascript";

  const isPlaying = autoplay && !paused;
  const handlePlayPause = () => {
    if (autoplay && paused) {
      onTogglePaused();
    } else {
      onToggleAutoplay();
    }
  };
  const handleRestart = () => {
    onStepChange(0);
    onReplay();
  };

  const renderCam: IsoCamera =
    diagramStyle === "flat"
      ? { ...camera, yaw: 0, pitch: 1 }
      : camera;
  const cameraMoved = isCameraModified(camera);

  const count = Math.max(1, stages.length);
  const svgW = 760;
  const svgH = count >= 4 ? 356 : 320;
  const padX = 104;
  const usableW = svgW - padX * 2;

  const coords = stages.map((_, idx) => {
    const cx =
      count === 1
        ? svgW / 2
        : count === 2
          ? idx === 0
            ? 220
            : 540
          : padX + (usableW * idx) / (count - 1);
    const cy =
      count <= 2
        ? svgH / 2 + 4
        : count === 3
          ? idx === 0
            ? 142
            : idx === 1
              ? 206
              : 146
          : idx % 2 === 0
            ? 136
            : 224;
    return { cx, cy };
  });

  const projectedEntities = stages.map((st, idx) => {
    const base = coords[idx]!;
    const proj = projectPoint(base.cx, base.cy, 0, renderCam, svgW / 2, svgH / 2 + 8);
    return { st, idx, base, proj };
  });
  const sortedEntities = [...projectedEntities].sort(
    (a, b) => a.proj.depth - b.proj.depth
  );

  const floorZones =
    cur.zones && cur.zones.length > 0
      ? cur.zones
      : synthesizeZones(stages, cur.tag);

  const computedLinks = stages.slice(0, -1).map((st, idx) => {
    const from = coords[idx]!;
    const to = coords[idx + 1]!;
    const midX = (from.cx + to.cx) / 2;
    const elbowY =
      Math.abs(from.cy - to.cy) < 12
        ? from.cy + 46
        : Math.max(from.cy, to.cy) + 28;
    const pFrom = projectPoint(from.cx, from.cy + 14, -4, renderCam, svgW / 2, svgH / 2 + 8);
    const pMid = projectPoint(midX, elbowY, -4, renderCam, svgW / 2, svgH / 2 + 8);
    const pTo = projectPoint(to.cx, to.cy + 14, -4, renderCam, svgW / 2, svgH / 2 + 8);
    const pathD = `M ${pFrom.x.toFixed(1)} ${pFrom.y.toFixed(1)} L ${pMid.x.toFixed(1)} ${pMid.y.toFixed(1)} L ${pTo.x.toFixed(1)} ${pTo.y.toFixed(1)}`;

    const nextEdgeActive =
      activeIdx === idx + 1 ||
      (activeIdx === 0 && idx === 0) ||
      (st.state === "done" && stages[idx + 1]?.state === "active");
    const wireDone = st.state === "done" && !nextEdgeActive;
    const wireError =
      st.state === "error" || stages[idx + 1]?.state === "error";

    const tone: "indigo" | "emerald" | "rose" | "sky" = wireError
      ? "rose"
      : nextEdgeActive
        ? "indigo"
        : wireDone
          ? "emerald"
          : "sky";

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
        : wireDone
          ? "#059669"
          : "#0284C7";

    const packetText = truncateText(
      nextEdgeActive && cur.activePacketLabel
        ? cur.activePacketLabel.split("·")[0]!.trim()
        : st.badge || st.sub,
      18
    );

    return {
      idx,
      st,
      pathD,
      pMid,
      nextEdgeActive,
      wireDone,
      wireError,
      tone,
      strokeColor,
      pillBg,
      packetText,
    };
  });

  const derivedPacketLegend =
    cur.packetLegend && cur.packetLegend.length > 0
      ? cur.packetLegend
      : (() => {
          const items: Array<{
            label: string;
            tone: "indigo" | "emerald" | "amber" | "violet" | "rose" | "sky";
          }> = [];
          if (computedLinks.some((l) => l.nextEdgeActive)) {
            items.push({ label: "Active Payload", tone: "indigo" });
          }
          if (computedLinks.some((l) => l.wireDone)) {
            items.push({ label: "Verified Flow", tone: "emerald" });
          }
          if (computedLinks.some((l) => l.wireError)) {
            items.push({ label: "Blocked / Error", tone: "rose" });
          }
          if (
            items.length === 0 ||
            computedLinks.some((l) => !l.nextEdgeActive && !l.wireDone && !l.wireError)
          ) {
            items.push({ label: "Queued Path", tone: "sky" });
          }
          return items;
        })();

  const topRightKpis = cur.telemetry.slice(0, 3);
  const extraTelemetry = cur.telemetry.slice(3);
  const ccText =
    cur.caption || cur.keyIdea || firstSentence(cur.explanation);
  const sizeStyles = TEXT_SIZE_CLASSES[textSize];

  return (
    <div className="space-y-3 min-w-0">
      {extraTelemetry.length > 0 && <TelemetryStrip cards={extraTelemetry} />}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Left 7 Columns: 7-Layer 3D Isometric Animated Stage + Scrubber + Focus Inspector */}
        <div className="lg:col-span-7 min-w-0 space-y-3 lg:sticky lg:top-[124px] lg:max-h-[calc(100dvh-134px)] lg:overflow-y-auto rl-sidebar-scroll">
          <div
            ref={stageWrapperRef}
            className={
              isFullscreen
                ? "fixed inset-0 z-[90] flex h-dvh flex-col bg-[var(--paper)] p-3 sm:p-5 pt-[max(0.75rem,env(safe-area-inset-top,0px))] pb-[max(0.75rem,env(safe-area-inset-bottom,0px))] overflow-auto overscroll-contain"
                : "rounded-[var(--r)] border-2 border-[var(--ink)] bg-[var(--canvas)] shadow-[var(--sh)] overflow-hidden"
            }
          >
            {/* Full Controls Toolbar */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-[var(--ink)] bg-[var(--paper-2)] px-2.5 sm:px-3 py-2">
              <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                <Mark color={domainMeta.color} className="!text-[10px]">
                  {domainMeta.label}
                </Mark>
                {paused && (
                  <Mark color="coral" className="!text-[9px]">
                    PAUSED
                  </Mark>
                )}
                {activeNoteCard && (
                  <button
                    type="button"
                    onClick={() => setNoteCardOpen((o) => !o)}
                    aria-pressed={noteCardOpen}
                    className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 font-mono text-[10px] font-extrabold cursor-pointer transition-colors ${
                      noteCardOpen
                        ? "border-[#4F46E5] bg-[#4F46E5] text-white"
                        : "border-[var(--line-mid)] bg-[var(--surface)] text-[#1B1B4B] dark:text-[var(--ink)] hover:border-[#4F46E5]"
                    }`}
                    title="Toggle floating stage note card"
                  >
                    <StickyNote className="h-3 w-3" />
                    Note Card
                  </button>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {/* Previous Step */}
                <Button
                  type="button"
                  size="sm"
                  onClick={() => onStepChange(Math.max(0, clamped - 1))}
                  disabled={clamped === 0}
                  aria-label="Previous scene"
                  title="Previous scene (←)"
                  className="!h-7 !px-2 !text-[11px]"
                >
                  &larr; <span className="hidden sm:inline">Prev</span>
                </Button>

                {/* Play / Pause */}
                <Button
                  type="button"
                  size="sm"
                  variant={isPlaying ? "accent" : "primary"}
                  accentColor={isPlaying ? "indigo" : undefined}
                  onClick={handlePlayPause}
                  aria-label={isPlaying ? "Pause playback" : "Play playback"}
                  title="Play / Pause (Space)"
                  className="!h-7 !px-2.5 !text-[11px]"
                >
                  {isPlaying ? (
                    <Pause className="h-3 w-3" />
                  ) : (
                    <Play className="h-3 w-3" />
                  )}
                  {isPlaying ? "Pause" : playCompleted ? "Replay" : "Play"}
                </Button>

                {/* Mobile-only Controls pill (opens crisp bottom sheet; reclaims ~90px above the fold) */}
                <Button
                  type="button"
                  size="sm"
                  onClick={() => setMobileControlsOpen(true)}
                  aria-label="Open lesson controls"
                  className="md:hidden min-h-[38px] !px-2.5 !text-[11px] font-bold"
                >
                  <SlidersHorizontal className="h-3.5 w-3.5" />
                  Controls
                </Button>

                {/* Inline secondary controls on md+ desktop */}
                <div className="hidden md:flex md:flex-wrap md:items-center md:gap-1.5">
                {/* Speed Selector (0.75×, 1×, 1.25×, 1.5×) */}
                <div
                  role="group"
                  aria-label="Animation speed"
                  className="inline-flex h-7 items-center rounded-md border border-[var(--line-mid)] bg-[var(--surface)] p-0.5 font-mono text-[10px] font-black shrink-0"
                >
                  {SPEED_OPTIONS.map((spd) => (
                    <button
                      key={spd}
                      type="button"
                      onClick={() => handleSpeedSelect(spd)}
                      className={`h-full px-1.5 rounded cursor-pointer transition-colors tabular-nums whitespace-nowrap shrink-0 ${
                        effectiveSpeed === spd
                          ? "bg-[#4F46E5] text-white"
                          : "text-[var(--ink-3)] hover:text-[var(--ink)]"
                      }`}
                      title={`Set animation speed to ${spd}×`}
                    >
                      {spd}×
                    </button>
                  ))}
                </div>

                {/* CC Toggle */}
                <button
                  type="button"
                  onClick={() => setCcEnabled((c) => !c)}
                  aria-pressed={ccEnabled}
                  aria-label="Toggle live captions"
                  title="Toggle stage subtitle pill (CC)"
                  className={`inline-flex h-7 items-center gap-1 rounded-md border px-2 font-mono text-[10px] font-black cursor-pointer transition-colors ${
                    ccEnabled
                      ? "border-[#1B1B4B] bg-[#1B1B4B] text-white"
                      : "border-[var(--line-mid)] bg-[var(--surface)] text-[var(--ink-2)] hover:text-[var(--ink)]"
                  }`}
                >
                  <Captions className="h-3 w-3" />
                  CC
                </button>

                {/* Restart */}
                <Button
                  type="button"
                  size="sm"
                  onClick={handleRestart}
                  aria-label="Restart lesson from scene 1"
                  title="Restart from Scene 1"
                  className="!h-7 !px-2 !text-[11px]"
                >
                  <RotateCcw className="h-3 w-3" />
                </Button>

                {/* Flat / 3D Switch */}
                <div
                  role="group"
                  aria-label="Diagram view style"
                  className="inline-flex h-7 items-center rounded-md border border-[var(--line-mid)] bg-[var(--surface)] p-0.5 text-[10px] font-extrabold shrink-0"
                >
                  <button
                    type="button"
                    onClick={() => setDiagramStyle("flat")}
                    className={`inline-flex h-full items-center gap-1 px-1.5 rounded cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                      diagramStyle === "flat"
                        ? "bg-[#4F46E5] text-white"
                        : "text-[var(--ink-3)] hover:text-[var(--ink)]"
                    }`}
                  >
                    <Layers className="h-2.5 w-2.5" />
                    Flat
                  </button>
                  <button
                    type="button"
                    onClick={() => setDiagramStyle("isometric")}
                    className={`inline-flex h-full items-center gap-1 px-1.5 rounded cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                      diagramStyle === "isometric"
                        ? "bg-[#4F46E5] text-white"
                        : "text-[var(--ink-3)] hover:text-[var(--ink)]"
                    }`}
                  >
                    <Box className="h-2.5 w-2.5" />
                    3D
                  </button>
                </div>

                {/* S / M / L Text Size Switcher */}
                <div
                  role="group"
                  aria-label="Explanation and caption text size"
                  className="inline-flex h-7 items-center rounded-md border border-[var(--line-mid)] bg-[var(--surface)] p-0.5 font-mono text-[10px] font-black shrink-0"
                >
                  {(["sm", "md", "lg"] as const).map((sz) => (
                    <button
                      key={sz}
                      type="button"
                      onClick={() => setTextSize(sz)}
                      className={`h-full px-1.5 rounded cursor-pointer uppercase transition-colors whitespace-nowrap shrink-0 ${
                        textSize === sz
                          ? "bg-[#1B1B4B] text-white"
                          : "text-[var(--ink-3)] hover:text-[var(--ink)]"
                      }`}
                      title={`Text size: ${sz.toUpperCase()}`}
                    >
                      {sz === "sm" ? "S" : sz === "md" ? "M" : "L"}
                    </button>
                  ))}
                </div>

                {/* Fullscreen */}
                <Button
                  type="button"
                  size="sm"
                  onClick={toggleFullscreen}
                  aria-label={isFullscreen ? "Exit fullscreen" : "Enter fullscreen"}
                  title="Fullscreen stage"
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
            </div>

            <MobileBottomSheet
              open={mobileControlsOpen}
              onClose={() => setMobileControlsOpen(false)}
              title="Stage Controls"
              subtitle="Adjust speed, style, text size & captions"
            >
              <div className="space-y-4 pb-2">
                <div className="space-y-1.5">
                  <Label className="!text-[10.5px]">Playback Speed</Label>
                  <div className="grid grid-cols-4 gap-1.5">
                    {SPEED_OPTIONS.map((spd) => (
                      <button
                        key={spd}
                        type="button"
                        onClick={() => handleSpeedSelect(spd)}
                        className={`min-h-[44px] rounded-xl border text-xs font-extrabold tabular-nums transition-transform active:scale-95 cursor-pointer ${
                          effectiveSpeed === spd
                            ? "border-[#4F46E5] bg-[#4F46E5] text-white"
                            : "border-[var(--line-mid)] bg-[var(--paper-2)] text-[var(--ink-2)]"
                        }`}
                      >
                        {spd}×
                      </button>
                    ))}
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label className="!text-[10.5px]">Diagram Style</Label>
                    <div className="grid grid-cols-2 gap-1.5">
                      {(["flat", "isometric"] as const).map((style) => (
                        <button
                          key={style}
                          type="button"
                          onClick={() => setDiagramStyle(style)}
                          className={`min-h-[44px] rounded-xl border text-xs font-extrabold inline-flex items-center justify-center gap-1 transition-transform active:scale-95 cursor-pointer ${
                            diagramStyle === style
                              ? "border-[#4F46E5] bg-[#4F46E5] text-white"
                              : "border-[var(--line-mid)] bg-[var(--paper-2)] text-[var(--ink-2)]"
                          }`}
                        >
                          {style === "flat" ? <Layers className="h-3.5 w-3.5" /> : <Box className="h-3.5 w-3.5" />}
                          {style === "flat" ? "Flat" : "3D"}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <Label className="!text-[10.5px]">Text Size</Label>
                    <div className="grid grid-cols-3 gap-1.5">
                      {(["sm", "md", "lg"] as const).map((sz) => (
                        <button
                          key={sz}
                          type="button"
                          onClick={() => setTextSize(sz)}
                          className={`min-h-[44px] rounded-xl border text-xs font-extrabold uppercase transition-transform active:scale-95 cursor-pointer ${
                            textSize === sz
                              ? "border-[#1B1B4B] bg-[#1B1B4B] text-white"
                              : "border-[var(--line-mid)] bg-[var(--paper-2)] text-[var(--ink-2)]"
                          }`}
                        >
                          {sz === "sm" ? "S" : sz === "md" ? "M" : "L"}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setCcEnabled((c) => !c)}
                    className={`min-h-[44px] rounded-xl border text-xs font-extrabold inline-flex items-center justify-center gap-1.5 transition-transform active:scale-95 cursor-pointer ${
                      ccEnabled
                        ? "border-[#1B1B4B] bg-[#1B1B4B] text-white"
                        : "border-[var(--line-mid)] bg-[var(--paper-2)] text-[var(--ink-2)]"
                    }`}
                  >
                    <Captions className="h-4 w-4" />
                    CC
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      handleRestart();
                      setMobileControlsOpen(false);
                    }}
                    className="min-h-[44px] rounded-xl border border-[var(--line-mid)] bg-[var(--paper-2)] text-xs font-extrabold text-[var(--ink)] inline-flex items-center justify-center gap-1.5 transition-transform active:scale-95 cursor-pointer"
                  >
                    <RotateCcw className="h-4 w-4" />
                    Reset
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      toggleFullscreen();
                      setMobileControlsOpen(false);
                    }}
                    className="min-h-[44px] rounded-xl border border-[var(--line-mid)] bg-[var(--paper-2)] text-xs font-extrabold text-[var(--ink)] inline-flex items-center justify-center gap-1.5 transition-transform active:scale-95 cursor-pointer"
                  >
                    {isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
                    {isFullscreen ? "Exit" : "Full"}
                  </button>
                </div>
              </div>
            </MobileBottomSheet>

            {/* Interactive 7-Layer 3D Stage */}
            <div
              key={`${lesson.id}-${clamped}-${replayNonce}`}
              className="pipe-diamond-bg p-2.5 sm:p-3.5 space-y-2.5"
              role="region"
              aria-label={`Pipeline flow diagram for ${cur.title}`}
            >
              {/* Active Execution Banner */}
              {cur.activePacketLabel && (
                <div className="flex justify-center">
                  <div className="rounded-[var(--r-sm)] border border-[var(--accent)]/35 bg-[var(--accent)]/10 text-[var(--ink)] px-3 py-1 font-mono text-[11px] sm:text-xs font-extrabold shadow-2xs text-center break-words max-w-full">
                    <span className="inline-block h-2 w-2 rounded-full bg-[var(--accent)] mr-2 align-middle" />
                    {cur.activePacketLabel}
                  </div>
                </div>
              )}

              {/* Stage Viewport Frame with Top-Right Frosted KPI Strip + CC Pill + Camera Controls */}
              <div className="relative rounded-2xl border border-[var(--line-mid)] bg-[var(--paper-2)] shadow-inner overflow-hidden">
                {/* KPI Cards in normal flow above SVG so badges never overlap nodes */}
                {topRightKpis.length > 0 && (
                  <div className="flex flex-wrap items-center justify-end gap-1.5 px-2.5 pt-2.5 pb-1">
                    {topRightKpis.map((card, idx) => {
                      const dotColor =
                        card.status === "bad"
                          ? "bg-[#E11D48]"
                          : card.status === "warn"
                            ? "bg-[#D97706]"
                            : "bg-[#059669]";
                      const valTone =
                        card.status === "bad"
                          ? "text-[#E11D48]"
                          : card.status === "warn"
                            ? "text-[#B45309]"
                            : "text-[#047857]";
                      return (
                        <div
                          key={`${card.label}-${idx}`}
                          className="pointer-events-auto rounded-lg border border-[var(--line-mid)] bg-[var(--surface)]/92 backdrop-blur-md px-2 py-1 shadow-xs min-w-[78px] max-w-[140px]"
                        >
                          <div className="flex items-center gap-1">
                            <span className={`h-1.5 w-1.5 rounded-full shrink-0 ${dotColor}`} />
                            <span className="truncate font-mono text-[8.5px] font-bold uppercase tracking-wider text-[var(--ink-3)]">
                              {card.label}
                            </span>
                          </div>
                          <div className={`truncate font-mono text-[10.5px] font-black tabular-nums ${valTone}`}>
                            {card.value}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Horizontally Scrollable Safe Container for 360px Mobile SVG */}
                <div className="w-full overflow-x-auto">
                  <div className="min-w-[460px] sm:min-w-0">
                    <svg
                      viewBox={`0 0 ${svgW} ${svgH}`}
                      onDoubleClick={() => setCamera(DEFAULT_CAMERA)}
                      onPointerDown={(e) => {
                        if (e.button !== 0) return;
                        dragStateRef.current = {
                          pointerId: e.pointerId,
                          startX: e.clientX,
                          startY: e.clientY,
                          startCam: camera,
                          shiftKey: e.shiftKey,
                          moved: false,
                        };
                      }}
                      onPointerMove={(e) => {
                        const drag = dragStateRef.current;
                        if (!drag || drag.pointerId !== e.pointerId) return;
                        const dx = e.clientX - drag.startX;
                        const dy = e.clientY - drag.startY;
                        if (!drag.moved && dx * dx + dy * dy > 16) {
                          drag.moved = true;
                          setIsDraggingCam(true);
                          try {
                            e.currentTarget.setPointerCapture(e.pointerId);
                          } catch {
                            // ignore capture failure on synthetic events
                          }
                        }
                        if (!drag.moved) return;
                        if (drag.shiftKey) {
                          setCamera({
                            ...drag.startCam,
                            panX: clampVal(drag.startCam.panX + dx, -200, 200),
                            panY: clampVal(drag.startCam.panY + dy, -140, 140),
                          });
                        } else {
                          setCamera({
                            ...drag.startCam,
                            yaw: clampVal(drag.startCam.yaw + dx * 0.0045, -0.48, 0.48),
                            pitch: clampVal(drag.startCam.pitch - dy * 0.0032, 0.76, 1.24),
                          });
                        }
                      }}
                      onPointerUp={(e) => {
                        const drag = dragStateRef.current;
                        if (!drag || drag.pointerId !== e.pointerId) return;
                        if (drag.moved) {
                          suppressNextNodeClickRef.current = true;
                          window.setTimeout(() => {
                            suppressNextNodeClickRef.current = false;
                          }, 50);
                          try {
                            if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                              e.currentTarget.releasePointerCapture(e.pointerId);
                            }
                          } catch {
                            // ignore
                          }
                        }
                        dragStateRef.current = null;
                        setIsDraggingCam(false);
                      }}
                      onPointerCancel={() => {
                        dragStateRef.current = null;
                        setIsDraggingCam(false);
                      }}
                      onWheel={(e) => {
                        if (!e.ctrlKey && !e.metaKey) return;
                        e.preventDefault();
                        const delta = e.deltaY < 0 ? 0.1 : -0.1;
                        setCamera((prev) => ({
                          ...prev,
                          zoom: clampVal(Number((prev.zoom + delta).toFixed(2)), 0.75, 1.65),
                        }));
                      }}
                      className={`w-full h-auto block select-none ${
                        isDraggingCam ? "cursor-grabbing" : "cursor-grab"
                      }`}
                      role="img"
                      aria-label={`Interactive 7-layer 3D visual architecture for ${cur.title}`}
                    >
                      <defs>
                        <filter
                          id={`rl-iso-pill-${lesson.id}-${clamped}`}
                          x="-20%"
                          y="-20%"
                          width="140%"
                          height="150%"
                        >
                          <feDropShadow
                            dx="0"
                            dy="2"
                            stdDeviation="2.5"
                            floodColor="#1B1B4B"
                            floodOpacity="0.14"
                          />
                        </filter>
                        <style>{`
                          @keyframes rlIsoFloat {
                            0%, 100% { transform: translateY(0px); }
                            50% { transform: translateY(-2.6px); }
                          }
                          .rl-iso-float {
                            animation: rlIsoFloat 2.4s ease-in-out infinite;
                          }
                          @media (prefers-reduced-motion: reduce) {
                            .rl-iso-float { animation: none !important; }
                          }
                        `}</style>
                      </defs>

                      {/* Subtle Architectural Grid Backdrop */}
                      <rect
                        x="0"
                        y="0"
                        width={svgW}
                        height={svgH}
                        fill="#F8FAFC"
                      />

                      {/* LAYER 1: Isometric Dashed Floor Zones */}
                      <g id="layer-zones">
                        {floorZones.map((zone) => {
                          const fromI = clampVal(zone.fromIdx, 0, coords.length - 1);
                          const toI = clampVal(zone.toIdx, fromI, coords.length - 1);
                          const slice = coords.slice(fromI, toI + 1);
                          const minX = Math.min(...slice.map((c) => c.cx)) - 68;
                          const maxX = Math.max(...slice.map((c) => c.cx)) + 68;
                          const minY = Math.min(...slice.map((c) => c.cy)) - 48;
                          const maxY = Math.max(...slice.map((c) => c.cy)) + 64;
                          const corners = [
                            projectPoint(minX, minY, -24, renderCam, svgW / 2, svgH / 2 + 8),
                            projectPoint(maxX, minY, -24, renderCam, svgW / 2, svgH / 2 + 8),
                            projectPoint(maxX, maxY, -24, renderCam, svgW / 2, svgH / 2 + 8),
                            projectPoint(minX, maxY, -24, renderCam, svgW / 2, svgH / 2 + 8),
                          ];
                          const tone = ZONE_TONE_STYLES[zone.tone ?? "indigo"];
                          const polyPts = corners
                            .map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`)
                            .join(" ");
                          return (
                            <polygon
                              key={zone.id}
                              points={polyPts}
                              fill={tone.fill}
                              stroke={tone.stroke}
                              strokeWidth="1.4"
                              strokeDasharray="6 4"
                              strokeLinejoin="round"
                              opacity="0.92"
                            />
                          );
                        })}
                      </g>

                      {/* LAYER 2: 3D-Projected Isometric Connecting Links */}
                      <g id="layer-links">
                        {computedLinks.map((lnk) => (
                          <g key={`link-${lnk.idx}`}>
                            {lnk.nextEdgeActive && (
                              <path
                                d={lnk.pathD}
                                fill="none"
                                stroke="#4F46E5"
                                strokeWidth="6"
                                opacity="0.16"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                              />
                            )}
                            <path
                              d={lnk.pathD}
                              fill="none"
                              stroke={lnk.strokeColor}
                              strokeWidth={lnk.nextEdgeActive || lnk.wireError ? 2.5 : 2}
                              strokeDasharray={
                                !lnk.nextEdgeActive && !lnk.wireDone && !lnk.wireError
                                  ? "5 5"
                                  : undefined
                              }
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              opacity={
                                lnk.nextEdgeActive || lnk.wireDone || lnk.wireError
                                  ? 0.88
                                  : 0.45
                              }
                            />
                          </g>
                        ))}
                      </g>

                      {/* LAYER 3: Continuously Gliding Colored Packet Pills */}
                      <g id="layer-packets">
                        {computedLinks.map((lnk) => {
                          const pillText = lnk.packetText;
                          const pillW = Math.max(
                            68,
                            Math.min(152, pillText.length * 6.0 + 30)
                          );
                          const baseDur = lnk.nextEdgeActive ? 2.1 : 3.2;
                          const scaledDur = `${(baseDur / effectiveSpeed).toFixed(2)}s`;

                          if (lnk.wireError) {
                            return (
                              <g
                                key={`pkt-err-${lnk.idx}`}
                                transform={`translate(${lnk.pMid.x.toFixed(1)}, ${lnk.pMid.y.toFixed(1)})`}
                                filter={`url(#rl-iso-pill-${lesson.id}-${clamped})`}
                              >
                                <rect
                                  x={-pillW / 2}
                                  y="-10"
                                  width={pillW}
                                  height="20"
                                  rx="10"
                                  fill="#E11D48"
                                />
                                <circle
                                  cx={-pillW / 2 + 10}
                                  cy="0"
                                  r="3.2"
                                  fill="#FECDD3"
                                  stroke="#FFFFFF"
                                  strokeWidth="1.2"
                                />
                                <text
                                  x="5"
                                  y="3.2"
                                  textAnchor="middle"
                                  fontSize="8.5"
                                  fontWeight="800"
                                  fontFamily="ui-monospace, monospace"
                                  fill="#FFFFFF"
                                >
                                  {pillText}
                                </text>
                              </g>
                            );
                          }

                          if (!lnk.nextEdgeActive && !lnk.wireDone) return null;

                          if (paused) {
                            return (
                              <g
                                key={`pkt-paused-${lnk.idx}`}
                                transform={`translate(${lnk.pMid.x.toFixed(1)}, ${lnk.pMid.y.toFixed(1)})`}
                                filter={`url(#rl-iso-pill-${lesson.id}-${clamped})`}
                              >
                                <rect
                                  x={-pillW / 2}
                                  y="-10"
                                  width={pillW}
                                  height="20"
                                  rx="10"
                                  fill={lnk.pillBg}
                                />
                                <circle
                                  cx={-pillW / 2 + 10}
                                  cy="0"
                                  r="3.2"
                                  fill="#FFFFFF"
                                  stroke="#1B1B4B"
                                  strokeWidth="0.9"
                                />
                                <text
                                  x="5"
                                  y="3.2"
                                  textAnchor="middle"
                                  fontSize="8.5"
                                  fontWeight="800"
                                  fontFamily="ui-monospace, monospace"
                                  fill="#FFFFFF"
                                >
                                  {pillText}
                                </text>
                              </g>
                            );
                          }

                          return (
                            <g
                              key={`pkt-anim-${lnk.idx}-${effectiveSpeed}`}
                              filter={`url(#rl-iso-pill-${lesson.id}-${clamped})`}
                            >
                              <g>
                                <rect
                                  x={-pillW / 2}
                                  y="-10"
                                  width={pillW}
                                  height="20"
                                  rx="10"
                                  fill={lnk.pillBg}
                                />
                                <circle
                                  cx={-pillW / 2 + 10}
                                  cy="0"
                                  r="3.2"
                                  fill="#FFFFFF"
                                  stroke="#1B1B4B"
                                  strokeWidth="0.8"
                                />
                                <text
                                  x="5"
                                  y="3.2"
                                  textAnchor="middle"
                                  fontSize="8.5"
                                  fontWeight="800"
                                  fontFamily="ui-monospace, monospace"
                                  fill="#FFFFFF"
                                >
                                  {pillText}
                                </text>
                                <animateMotion
                                  dur={scaledDur}
                                  repeatCount="indefinite"
                                  path={lnk.pathD}
                                />
                              </g>
                            </g>
                          );
                        })}
                      </g>

                      {/* LAYER 4: 3D Isometric Entities (Sorted Back-to-Front by Camera Depth) */}
                      <g id="layer-ents">
                        {sortedEntities.map(({ st, idx, proj }) => {
                          const itemId = `stage-${st.id}-${idx}`;
                          const isSelected =
                            selectedItemId === itemId || hoveredLineStageIdx === idx;
                          const isHovered = hoveredItemId === itemId;
                          const isActive = st.state === "active";
                          const isDone = st.state === "done";
                          const isError = st.state === "error";
                          const isoKind = resolveIsoPrimitive(
                            st.id,
                            st.label,
                            st.sub,
                            domainKind
                          );
                          const pulseDur = `${(1.6 / effectiveSpeed).toFixed(2)}s`;

                          return (
                            <g
                              key={`${st.id}-${idx}`}
                              role="button"
                              tabIndex={0}
                              aria-label={`Inspect stage ${st.label}`}
                              className="pipe-node cursor-pointer focus:outline-none"
                              onMouseEnter={() => scheduleHoverItem(itemId)}
                              onMouseLeave={() => scheduleHoverItem(null)}
                              onClick={() => {
                                if (suppressNextNodeClickRef.current) return;
                                setSelectedItemId((p) => (p === itemId ? null : itemId));
                              }}
                              onKeyDown={(e) => {
                                if (e.key === "Enter" || e.key === " ") {
                                  e.preventDefault();
                                  setSelectedItemId((p) => (p === itemId ? null : itemId));
                                }
                              }}
                            >
                              {/* Selection / Active Pulsing Floor Ring */}
                              {(isActive || isError || isSelected || isHovered) && (
                                <ellipse
                                  cx={proj.x}
                                  cy={proj.y + 16 * proj.scale}
                                  rx={44 * proj.scale}
                                  ry={16 * proj.scale}
                                  fill="none"
                                  stroke={
                                    isError
                                      ? "#E11D48"
                                      : isSelected || isHovered
                                        ? "#D97706"
                                        : "#4F46E5"
                                  }
                                  strokeWidth="2.2"
                                  strokeDasharray={
                                    isSelected || isHovered ? "4 3" : undefined
                                  }
                                  opacity={st.dimmed ? 0.25 : 0.78}
                                >
                                  {(isActive || isError) && !paused && (
                                    <animate
                                      attributeName="opacity"
                                      values="0.25;0.88;0.25"
                                      dur={pulseDur}
                                      repeatCount="indefinite"
                                    />
                                  )}
                                </ellipse>
                              )}

                              {diagramStyle === "isometric" ? (
                                <IsoVisualObject
                                  kind={isoKind}
                                  state={st.state}
                                  cx={proj.x}
                                  cy={proj.y}
                                  scale={proj.scale}
                                  dimmed={Boolean(st.dimmed)}
                                  selected={isSelected}
                                  hovered={isHovered}
                                  paused={paused}
                                />
                              ) : (
                                <g
                                  transform={`translate(${proj.x.toFixed(2)}, ${proj.y.toFixed(2)}) scale(${proj.scale.toFixed(3)})`}
                                  opacity={st.dimmed ? 0.36 : 1}
                                >
                                  <rect
                                    x="-54"
                                    y="-22"
                                    width="108"
                                    height="44"
                                    rx="10"
                                    fill={
                                      isActive
                                        ? "#EEF2FF"
                                        : isDone
                                          ? "#ECFDF5"
                                          : isError
                                            ? "#FFF1F2"
                                            : "#FFFFFF"
                                    }
                                    stroke={
                                      isActive
                                        ? "#4F46E5"
                                        : isDone
                                          ? "#059669"
                                          : isError
                                            ? "#E11D48"
                                            : "#94A3B8"
                                    }
                                    strokeWidth="2"
                                  />
                                  <text
                                    x="0"
                                    y="4"
                                    textAnchor="middle"
                                    fontSize="10"
                                    fontWeight="800"
                                    fontFamily="ui-monospace, monospace"
                                    fill={
                                      isActive
                                        ? "#312E81"
                                        : isDone
                                          ? "#065F46"
                                          : isError
                                            ? "#9F1239"
                                            : "#1B1B4B"
                                    }
                                  >
                                    {isoKind.toUpperCase()}
                                  </text>
                                </g>
                              )}

                              {/* Clean Floating Label & Subtitle Below Entity */}
                              <g opacity={st.dimmed ? 0.42 : 1}>
                                <text
                                  x={proj.x}
                                  y={proj.y + 45 * proj.scale}
                                  textAnchor="middle"
                                  fontSize={Math.max(10, Math.min(13.5, 11.5 * proj.scale))}
                                  fontWeight="800"
                                  fill="#1B1B4B"
                                >
                                  {truncateText(st.label, 20)}
                                </text>
                                <text
                                  x={proj.x}
                                  y={proj.y + 59 * proj.scale}
                                  textAnchor="middle"
                                  fontSize={Math.max(8.5, Math.min(11, 9.5 * proj.scale))}
                                  fontWeight="600"
                                  fill="#475569"
                                >
                                  {truncateText(st.sub, 24)}
                                </text>
                              </g>
                            </g>
                          );
                        })}
                      </g>

                      {/* LAYER 5: Floating Crisp Callout Speech Bubbles */}
                      <g id="layer-over">
                        {projectedEntities.map(({ st, idx, proj }) => {
                          const isActive = st.state === "active";
                          const isDone = st.state === "done";
                          const isError = st.state === "error";
                          const bubbleText = st.badge
                            ? truncateText(st.badge, 18)
                            : isActive
                              ? "Running Live"
                              : isError
                                ? "Blocked!"
                                : isDone
                                  ? "Verified ✓"
                                  : "";
                          if (!bubbleText) return null;
                          const bubbleW = Math.max(
                            70,
                            Math.min(132, bubbleText.length * 6.1 + 18)
                          );
                          return (
                            <g
                              key={`over-${st.id}-${idx}`}
                              transform={`translate(${proj.x.toFixed(1)}, ${(proj.y - 47 * proj.scale).toFixed(1)})`}
                              filter={`url(#rl-iso-pill-${lesson.id}-${clamped})`}
                              opacity={st.dimmed ? 0.4 : 1}
                            >
                              <rect
                                x={-bubbleW / 2}
                                y="-11"
                                width={bubbleW}
                                height="21"
                                rx="6"
                                fill="#FFFFFF"
                                stroke={
                                  isError
                                    ? "#E11D48"
                                    : isActive
                                      ? "#4F46E5"
                                      : isDone
                                        ? "#059669"
                                        : "#CBD5E1"
                                }
                                strokeWidth="1.25"
                              />
                              <polygon
                                points="-4,10 4,10 0,15"
                                fill="#FFFFFF"
                                stroke={
                                  isError
                                    ? "#E11D48"
                                    : isActive
                                      ? "#4F46E5"
                                      : isDone
                                        ? "#059669"
                                        : "#CBD5E1"
                                }
                                strokeWidth="1"
                              />
                              <text
                                x="0"
                                y="2.5"
                                textAnchor="middle"
                                fontSize="9.2"
                                fontWeight="800"
                                fill={
                                  isError
                                    ? "#9F1239"
                                    : isActive
                                      ? "#312E81"
                                      : isDone
                                        ? "#065F46"
                                        : "#1B1B4B"
                                }
                              >
                                {bubbleText}
                              </text>
                            </g>
                          );
                        })}
                      </g>

                      {/* LAYER 6: Uppercase Monospace Floor Zone Labels (bottom-left edge, clear of icons & badges) */}
                      <g id="layer-zone-labels">
                        {floorZones.map((zone) => {
                          const fromI = clampVal(zone.fromIdx, 0, coords.length - 1);
                          const toI = clampVal(zone.toIdx, fromI, coords.length - 1);
                          const slice = coords.slice(fromI, toI + 1);
                          const minX = Math.min(...slice.map((c) => c.cx)) - 68;
                          const maxY = Math.max(...slice.map((c) => c.cy)) + 64;
                          const anchor = projectPoint(
                            minX + 10,
                            maxY + 2,
                            -24,
                            renderCam,
                            svgW / 2,
                            svgH / 2 + 8
                          );
                          const tone = ZONE_TONE_STYLES[zone.tone ?? "indigo"];
                          const zTxt = truncateText(zone.label.toUpperCase(), 26);
                          const zw = Math.max(76, zTxt.length * 5.8 + 16);
                          return (
                            <g
                              key={`zlbl-${zone.id}`}
                              transform={`translate(${anchor.x.toFixed(1)}, ${anchor.y.toFixed(1)})`}
                            >
                              <rect
                                x="0"
                                y="-9"
                                width={zw}
                                height="16"
                                rx="4"
                                fill={tone.labelBg}
                                fillOpacity="0.98"
                                stroke={tone.stroke}
                                strokeOpacity="0.55"
                                strokeWidth="1"
                              />
                              <text
                                x="8"
                                y="2"
                                fontSize="8"
                                fontWeight="800"
                                fontFamily="ui-monospace, monospace"
                                fill={tone.labelText}
                              >
                                {zTxt}
                              </text>
                            </g>
                          );
                        })}
                      </g>

                      {/* LAYER 7: Floating SVG Note / Chart Card */}
                      <g id="layer-notes">
                        {noteCardOpen && activeNoteCard && renderSvgNoteCard(activeNoteCard)}
                      </g>
                    </svg>
                  </div>
                </div>

                {/* Floating Midnight Indigo CC Subtitle Pill */}
                {ccEnabled && ccText && (
                  <div className="px-3 pb-2 flex justify-center pointer-events-none">
                    <div
                      className={`pointer-events-auto max-w-[96%] sm:max-w-[88%] rounded-full border border-white/15 bg-[#1B1B4B]/92 backdrop-blur-md px-3.5 py-1.5 text-center font-medium text-white shadow-md ${sizeStyles.caption}`}
                    >
                      <span className="inline-block mr-1.5 rounded bg-[#4F46E5] px-1.5 py-0.5 font-mono text-[9px] font-black uppercase tracking-wider text-white align-middle">
                        CC
                      </span>
                      <span className="align-middle">{ccText}</span>
                    </div>
                  </div>
                )}

                {/* Camera Hint Bar + Zoom Toolbar */}
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--line-soft)] bg-[var(--surface)]/90 px-3 py-1.5 text-[10px] font-mono text-[var(--ink-3)]">
                  <span className="truncate">
                    drag to rotate · shift-drag to pan · double-click to reset
                  </span>
                  <div className="inline-flex items-center gap-1 font-bold text-[var(--ink)] shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        setCamera((c) => ({
                          ...c,
                          zoom: clampVal(Number((c.zoom - 0.15).toFixed(2)), 0.75, 1.65),
                        }))
                      }
                      aria-label="Zoom out diagram"
                      className="rounded border border-[var(--line-mid)] bg-[var(--paper-2)] px-2 py-1 hover:border-[var(--accent)] hover:text-[var(--accent)] cursor-pointer min-h-[30px] min-w-[30px]"
                    >
                      −
                    </button>
                    <span className="px-1 tabular-nums">{Math.round(camera.zoom * 100)}%</span>
                    <button
                      type="button"
                      onClick={() =>
                        setCamera((c) => ({
                          ...c,
                          zoom: clampVal(Number((c.zoom + 0.15).toFixed(2)), 0.75, 1.65),
                        }))
                      }
                      aria-label="Zoom in diagram"
                      className="rounded border border-[var(--line-mid)] bg-[var(--paper-2)] px-2 py-1 hover:border-[var(--accent)] hover:text-[var(--accent)] cursor-pointer min-h-[30px] min-w-[30px]"
                    >
                      +
                    </button>
                    {cameraMoved && (
                      <button
                        type="button"
                        onClick={() => setCamera(DEFAULT_CAMERA)}
                        className="ml-0.5 rounded border border-[var(--accent)]/35 bg-[var(--accent)]/10 px-2 py-1 text-[var(--accent)] hover:bg-[var(--accent)] hover:text-white cursor-pointer transition-colors min-h-[30px]"
                      >
                        Reset view
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {/* Packet Color Legend + Node State Legend */}
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--line-soft)] bg-[var(--surface)]/90 px-3 py-1.5 text-[10.5px] font-bold text-[var(--ink-2)]">
                <div className="flex flex-wrap items-center gap-2.5 min-w-0">
                  <span className="font-mono text-[9.5px] font-black uppercase tracking-wider text-[var(--ink-3)]">
                    Packets:
                  </span>
                  {derivedPacketLegend.map((item) => {
                    const clr = PACKET_TONE_COLORS[item.tone ?? "indigo"];
                    return (
                      <span
                        key={`${item.label}-${item.tone}`}
                        className="inline-flex items-center gap-1.5 font-mono text-[10px]"
                      >
                        <span
                          className="inline-flex h-3 w-5 items-center rounded-full px-0.5"
                          style={{ backgroundColor: clr.bg }}
                        >
                          <span
                            className="h-1.5 w-1.5 rounded-full bg-white"
                          />
                        </span>
                        <span>{item.label}</span>
                      </span>
                    );
                  })}
                </div>

                <div className="flex flex-wrap items-center gap-2.5 text-[10px]">
                  <span className="inline-flex items-center gap-1">
                    <span className="w-2.5 h-2.5 rounded-xs bg-[#4F46E5]" />
                    Active
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="w-2.5 h-2.5 rounded-xs bg-[#059669]" />
                    Done
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="w-2.5 h-2.5 rounded-xs bg-[#E11D48]" />
                    Blocked
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="w-2.5 h-2.5 rounded-xs border border-[#1B1B4B]/40 bg-[#E2E8F0]" />
                    Waiting
                  </span>
                </div>
              </div>

              {/* Optional Attention / Signal Weight Heatmap Card */}
              {cur.attentionBars && cur.attentionBars.length > 0 && (
                <div className="rounded-[var(--r-sm)] border border-[var(--line-mid)] bg-[var(--surface)]/95 p-3 space-y-2 shadow-[var(--sh-sm)]">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[10px] font-black uppercase tracking-wider text-[#4F46E5] dark:text-[#A5B4FC] flex items-center gap-1">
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
                          <span
                            className={
                              bar.highlight
                                ? "text-[var(--ink)] font-extrabold"
                                : "text-[var(--ink-2)]"
                            }
                          >
                            {bar.label}
                          </span>
                          <span className="font-mono tabular-nums text-[var(--ink)]">
                            {bar.weight}%
                          </span>
                        </div>
                        <div className="h-2 w-full rounded-full bg-[var(--paper-2)] overflow-hidden border border-[var(--line-soft)]">
                          <div
                            className={`h-full rounded-full transition-[width] duration-500 ${
                              bar.highlight
                                ? "bg-[#4F46E5]"
                                : "bg-[var(--ink-3)]/50"
                            }`}
                            style={{
                              width: `${Math.max(2, Math.min(100, bar.weight))}%`,
                            }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Interactive Timeline Scrubber (< Earlier | Scrollable Step Strip | Later >) */}
            <div className="border-t-2 border-[var(--ink)] bg-[var(--surface)] px-2.5 py-2 flex items-center gap-1.5 min-w-0">
              <button
                type="button"
                onClick={() => onStepChange(Math.max(0, clamped - 1))}
                disabled={clamped === 0}
                aria-label="Earlier step"
                className="inline-flex h-7 items-center gap-0.5 rounded-md border border-[var(--line-mid)] bg-[var(--paper-2)] px-2 font-mono text-[10px] font-black text-[var(--ink)] hover:border-[#4F46E5] disabled:opacity-40 cursor-pointer shrink-0"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Earlier</span>
              </button>

              <div
                ref={scrubberScrollRef}
                className="flex-1 min-w-0 flex items-center gap-1.5 overflow-x-auto py-0.5 no-scrollbar"
                role="tablist"
                aria-label="Scene timeline scrubber"
              >
                {lesson.steps.map((s, idx) => {
                  const isCur = idx === clamped;
                  const isDoneStep = idx < clamped;
                  return (
                    <button
                      key={`scrub-${idx}-${s.title}`}
                      type="button"
                      role="tab"
                      aria-selected={isCur}
                      data-active-step={isCur ? "true" : undefined}
                      onClick={() => onStepChange(idx)}
                      className={`shrink-0 inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-mono text-[10px] font-extrabold transition-[background-color,border-color,color] cursor-pointer ${
                        isCur
                          ? "border-[#4F46E5] bg-[#4F46E5] text-white shadow-xs"
                          : isDoneStep
                            ? "border-[#059669]/35 bg-[#ECFDF5] text-[#065F46] hover:border-[#059669]"
                            : "border-[var(--line-mid)] bg-[var(--paper-2)] text-[var(--ink-2)] hover:border-[#4F46E5]/50"
                      }`}
                      title={`${idx + 1}. ${s.title}`}
                    >
                      <span className="tabular-nums">{idx + 1}.</span>
                      <span className="max-w-[130px] truncate">
                        {s.title.replace(/^\d+\.\s*/, "")}
                      </span>
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => onStepChange(Math.min(total - 1, clamped + 1))}
                disabled={clamped >= total - 1}
                aria-label="Later step"
                className="inline-flex h-7 items-center gap-0.5 rounded-md border border-[var(--line-mid)] bg-[var(--paper-2)] px-2 font-mono text-[10px] font-black text-[var(--ink)] hover:border-[#4F46E5] disabled:opacity-40 cursor-pointer shrink-0"
              >
                <span className="hidden sm:inline">Later</span>
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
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
              promptText="Hover or tap any 3D node above to inspect what runs at that stage"
            />
          </div>

          {/* Live State Inspector Card */}
          <div className="rounded-[var(--r)] border-2 border-[var(--ink)] bg-[var(--surface)] p-3.5 shadow-[var(--sh-sm)] space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <Label className="!text-[11px] flex items-center gap-1.5">
                <Cpu className="h-3.5 w-3.5 text-[#4F46E5]" />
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
                      ? "border-[var(--ink)] border-l-4 border-l-[#4F46E5] bg-[var(--surface)] text-[var(--ink)] font-black shadow-[var(--sh-sm)]"
                      : "border-[var(--line-mid)] bg-[var(--paper-2)] text-[var(--ink)] font-semibold"
                  }`}
                >
                  <span className="truncate flex items-center gap-1">
                    {item.highlight && (
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#059669]" />
                    )}
                    {item.key}
                  </span>
                  <span className="truncate font-black text-right">{item.val}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Bottom Connected Step Timeline */}
          <StepTimelineBar
            steps={lesson.steps}
            stepIdx={clamped}
            onStepChange={onStepChange}
          />

          {/* Phase 2 Interactive Domain Mini-Lab (HTML/CSS, Git DAG, LLM Attention, Core CS TCP) */}
          <DomainMiniVisualizer domainKind={lesson.domainKind} />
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
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                      rightTab === "scenes"
                        ? "bg-[#4F46E5] text-white shadow-xs"
                        : "text-[var(--ink-3)] hover:text-[var(--ink)]"
                    }`}
                  >
                    <ListOrdered className="h-3 w-3" />
                    Scenes ({total})
                  </button>
                </div>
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
                      Next: {nextLessonTitle ?? "Topic Quiz"}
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
                          ? "border-[#4F46E5] bg-[#4F46E5]/10 text-[var(--ink)]"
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
                        <p className={`${sizeStyles.body} text-[var(--ink-2)]`}>
                          {cur.explanation}
                        </p>
                      );
                    }
                    return (
                      <ul className={`space-y-1.5 ${sizeStyles.body} text-[var(--ink-2)]`}>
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
                  <div
                    className={`rounded-xl border border-[#4F46E5]/30 bg-[#4F46E5]/[0.07] px-3.5 py-2.5 text-[var(--ink)] flex items-start gap-2 ${sizeStyles.meta}`}
                  >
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
                    <ul className={`space-y-0.5 ${sizeStyles.meta} text-[var(--ink-2)]`}>
                      {cur.whatChanged.map((delta) => (
                        <li key={delta} className="flex items-start gap-1.5">
                          <span className="text-[#4F46E5] font-black">+</span>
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
                  <div
                    className={`rounded-[var(--r-sm)] border border-[var(--line-mid)] border-l-4 border-l-[#4F46E5] bg-[var(--paper-2)] text-[var(--ink)] px-3 py-2 font-bold ${sizeStyles.meta}`}
                  >
                    <span className="font-black uppercase tracking-wide text-[10px] text-[#4F46E5] dark:text-[#A5B4FC] mr-1.5">
                      Engineering Tip:
                    </span>
                    {cur.notice}
                  </div>
                )}
              </>
            )}
          </div>

          <LineCodeCard
            langLabel={activeCodeLang.toUpperCase()}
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
