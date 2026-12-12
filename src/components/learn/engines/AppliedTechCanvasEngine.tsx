"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  CheckCircle2,
  Cpu,
  Maximize2,
  Minimize2,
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
  llm: { label: "AI & Smart Search Flow", color: "cyan" },
  core_cs: { label: "Core CS · OS / DBMS / CN / OOPs", color: "lavender" },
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

              {/* Scrollable Horizontal 3D Node Track */}
              <div className="w-full overflow-x-auto pt-5 pb-4 px-1">
                <div className="flex items-center justify-start lg:justify-center min-w-max mx-auto px-1">
                  {stages.map((st, idx) => {
                    const itemId = `stage-${st.id}-${idx}`;
                    const isSelected =
                      selectedItemId === itemId || hoveredLineStageIdx === idx;
                    const iconId = resolvePipelineIconId(
                      st.id,
                      st.label,
                      st.sub,
                      domainKind
                    );
                    const stateClass =
                      st.state === "active"
                        ? "pipe-state-active"
                        : st.state === "done"
                          ? "pipe-state-done"
                          : st.state === "error"
                            ? "pipe-state-error"
                            : "pipe-state-idle";

                    const nextEdgeActive =
                      activeIdx === idx + 1 ||
                      (activeIdx === 0 && idx === 0) ||
                      (st.state === "done" && idx < stages.length - 1 && stages[idx + 1]?.state === "active");
                    const wireDone = st.state === "done" && !nextEdgeActive;
                    const wireError = st.state === "error";

                    return (
                      <React.Fragment key={`${st.id}-${idx}`}>
                        <button
                          type="button"
                          onMouseEnter={() => scheduleHoverItem(itemId)}
                          onMouseLeave={() => scheduleHoverItem(null)}
                          onClick={() =>
                            setSelectedItemId((p) => (p === itemId ? null : itemId))
                          }
                          aria-label={`Inspect stage ${st.label}`}
                          className={`pipe-node ${stateClass} min-w-[132px] w-[136px] sm:w-[144px] min-h-[120px] h-auto px-2 pt-3.5 pb-3 flex flex-col items-center justify-between gap-1.5 text-center shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--focus)] ${
                            isSelected || hoveredItemId === itemId
                              ? "outline-2 outline-dashed outline-[#ea580c] outline-offset-4"
                              : ""
                          }`}
                        >
                          {/* Top Floating Dark Status Pill */}
                          {st.badge && (
                            <span className="pointer-events-none inline-block rounded-md bg-[#242424] text-white px-2.5 py-0.5 font-mono text-[10px] font-black whitespace-nowrap shadow-sm">
                              {st.badge}
                            </span>
                          )}

                          {/* Active-Only Animated SVG Icon */}
                          <div className="pointer-events-none relative z-10 flex items-center justify-center h-10 shrink-0">
                            <PipelineNodeSvgIcon iconId={iconId} cardTone={st.state} />
                          </div>

                          {/* Title & Monospace Subtitle */}
                          <div className="pointer-events-none relative z-10 w-full min-w-0 space-y-1">
                            <p className="text-[12px] font-extrabold leading-snug break-words">
                              {st.label}
                            </p>
                            <p
                              className={`font-mono text-[10px] font-bold leading-snug break-words ${
                                st.state === "idle" ? "text-[var(--ink-3)]" : "text-[#423f37]"
                              }`}
                            >
                              {st.sub}
                            </p>
                          </div>
                        </button>

                        {/* Connector Wire + Arrow + Traveling Packet Dot */}
                        {idx < stages.length - 1 && (
                          <div
                            className="relative w-5 sm:w-6 h-6 flex items-center shrink-0"
                            aria-hidden="true"
                          >
                            <div
                              className={`w-full h-0 ${
                                wireError
                                  ? "border-t-[3.5px] border-[#C95B53]"
                                  : wireDone
                                    ? "border-t-[3.5px] border-[#1E7E45]"
                                    : nextEdgeActive
                                      ? "border-t-[3.5px] border-[#D4AF37]"
                                      : "border-t-[2.5px] border-dashed border-[var(--ink-3)]"
                              }`}
                            />
                            <div
                              className="absolute right-0 w-0 h-0 border-y-[5.5px] border-y-transparent border-l-[8px]"
                              style={{
                                borderLeftColor: wireError
                                  ? "#C95B53"
                                  : wireDone
                                    ? "#1E7E45"
                                    : "var(--ink)",
                              }}
                            />
                            {nextEdgeActive && !paused && (
                              <span className="pipe-packet-glide absolute top-1/2 -translate-y-1/2 w-3.5 h-3.5 rounded-full bg-[#F5D779] border-2 border-[#222222] shadow-[0_0_8px_rgba(245,215,121,0.9)] z-20" />
                            )}
                          </div>
                        )}
                      </React.Fragment>
                    );
                  })}
                </div>
              </div>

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

        {/* Right 5 Columns: Step Narrative + Line-Highlighted Code Card */}
        <div className="lg:col-span-5 min-w-0 space-y-3">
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
              lessonTitle={lesson.title}
              searchSource={`${cur.title} ${cur.explanation} ${cur.notice ?? ""}`}
            />

            {cur.notice && (
              <div className="rounded-[var(--r-sm)] border border-[var(--line-mid)] border-l-4 border-l-[var(--accent)] bg-[var(--paper-2)] text-[var(--ink)] px-3 py-2 text-xs font-bold leading-snug">
                <span className="font-black uppercase tracking-wide text-[10px] text-[var(--accent)] mr-1.5">
                  Notice:
                </span>
                {cur.notice}
              </div>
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
