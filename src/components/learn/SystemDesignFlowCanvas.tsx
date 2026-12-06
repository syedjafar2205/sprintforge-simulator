"use client";

import React, { useEffect, useState } from "react";
import {
  Activity,
  ArrowRight,
  CheckCircle2,
  Pause,
  Play,
  RotateCcw,
  SkipBack,
  SkipForward,
} from "lucide-react";
import type { SystemDesignVisualScenario } from "../../domain/visual-lessons";
import { Mark } from "../jellykit/ui";

interface SystemDesignFlowCanvasProps {
  scenario: SystemDesignVisualScenario;
}

export function SystemDesignFlowCanvas({
  scenario,
}: SystemDesignFlowCanvasProps) {
  const [stepIdx, setStepIdx] = useState(0);
  const [playing, setPlaying] = useState(false);

  const total = scenario.steps.length;
  const clampedIdx = Math.min(stepIdx, Math.max(0, total - 1));
  const cur = scenario.steps[clampedIdx];

  useEffect(() => {
    setStepIdx(0);
    setPlaying(false);
  }, [scenario.id]);

  useEffect(() => {
    if (!playing) return;
    const id = window.setInterval(() => {
      setStepIdx((s) => (s + 1 >= total ? 0 : s + 1));
    }, 2600);
    return () => window.clearInterval(id);
  }, [playing, total]);

  if (!cur) return null;

  const badgeColor =
    cur.tag === "WATCH OUT"
      ? "coral"
      : cur.tag === "SCALE" || cur.tag === "TECHNIQUE"
        ? "acid"
        : "yellow";

  const packetColor =
    cur.activePacket.kind === "response"
      ? "bg-[#c9f07a] text-[#111]"
      : cur.activePacket.kind === "handshake"
        ? "bg-[#fadd7c] text-[#111]"
        : "bg-[#8196f5] text-[#111]";

  return (
    <div className="rounded-[var(--r)] border-2 border-[var(--ink)] bg-[var(--paper)] p-3.5 sm:p-4 space-y-3.5">
      {/* Header + Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0 space-y-0.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="label text-[10px]">
              System Architecture &amp; Latency Simulator
            </span>
            {scenario.isFlagship && (
              <Mark color="cyan" className="text-[10px]">
                Live Telemetry
              </Mark>
            )}
          </div>
          <p className="text-xs font-extrabold text-[var(--ink)] truncate">
            {scenario.subtitle}
          </p>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              setPlaying(false);
              setStepIdx((s) => Math.max(0, s - 1));
            }}
            disabled={clampedIdx === 0}
            className="btn press !h-7 !px-2 text-[11px]"
            aria-label="Previous architecture step"
          >
            <SkipBack className="h-3 w-3" />
          </button>
          <button
            type="button"
            onClick={() => setPlaying((p) => !p)}
            className="btn press btn-primary !h-7 !px-2.5 text-[11px]"
          >
            {playing ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
            {playing ? "Pause" : "Animate"}
          </button>
          <button
            type="button"
            onClick={() => {
              setPlaying(false);
              setStepIdx((s) => (s + 1 >= total ? 0 : s + 1));
            }}
            className="btn press !h-7 !px-2 text-[11px]"
            aria-label="Next architecture step"
          >
            <SkipForward className="h-3 w-3" />
          </button>
          <button
            type="button"
            onClick={() => {
              setPlaying(false);
              setStepIdx(0);
            }}
            className="btn press !h-7 !px-2 text-[11px]"
            aria-label="Reset architecture animation"
          >
            <RotateCcw className="h-3 w-3" />
          </button>
        </div>
      </div>

      {/* Live Latency Telemetry Strip + Server Load Meter */}
      <div className="grid grid-cols-2 sm:grid-cols-6 gap-1.5">
        {(
          [
            ["DNS", `${cur.latency.dnsMs}ms`],
            ["Connect", `${cur.latency.connectMs}ms`],
            ["Server", `${cur.latency.serverMs}ms`],
            ["Download", `${cur.latency.downloadMs}ms`],
            ["Total", `${cur.latency.totalMs}ms`],
          ] as const
        ).map(([lbl, val]) => (
          <div
            key={lbl}
            className={`rounded-[var(--r-sm)] border-2 border-[var(--ink)] px-2 py-1.5 text-center ${
              lbl === "Total"
                ? cur.latency.totalMs > 200
                  ? "bg-[var(--coral)] text-[#111]"
                  : "bg-[var(--acid)] text-[#111]"
                : "bg-[var(--surface)]"
            }`}
          >
            <div className="text-[9px] font-black uppercase opacity-75">{lbl}</div>
            <div className="text-xs font-mono font-black">{val}</div>
          </div>
        ))}
        <div className="rounded-[var(--r-sm)] border-2 border-[var(--ink)] px-2 py-1.5 bg-[var(--surface)] flex flex-col justify-between">
          <div className="flex items-center justify-between text-[9px] font-black uppercase">
            <span>Load</span>
            <span>{cur.serverLoadPct}%</span>
          </div>
          <div className="h-2 w-full rounded-full bg-[var(--paper-2)] overflow-hidden border border-[var(--ink)]">
            <div
              style={{ width: `${cur.serverLoadPct}%` }}
              className={`h-full transition-all duration-300 ${
                cur.serverLoadPct >= 75
                  ? "bg-[#f68674]"
                  : cur.serverLoadPct >= 45
                    ? "bg-[#fadd7c]"
                    : "bg-[#c9f07a]"
              }`}
            />
          </div>
        </div>
      </div>

      {/* Packet Flow Nodes Stage */}
      <div className="rounded-[var(--r-sm)] border-2 border-[var(--ink)] bg-[#1B1B1A] text-white p-3.5 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2 text-[10px]">
          <div className="flex items-center gap-2 font-mono">
            <span className="inline-flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-full bg-[#8196f5]" />
              request
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-full bg-[#c9f07a]" />
              response
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-full bg-[#fadd7c]" />
              handshake
            </span>
          </div>
          <span
            className={`rounded px-2 py-0.5 font-mono font-black border border-black ${packetColor}`}
          >
            Active Packet: {cur.activePacket.label}
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 items-stretch">
          {cur.nodes.map((node, idx) => (
            <div key={node.id} className="flex items-center gap-1.5 min-w-0">
              <div
                className={`flex-1 min-w-0 rounded-[var(--r-sm)] border-2 p-2.5 text-center space-y-0.5 transition-all ${
                  node.state === "hot"
                    ? "border-white bg-[#f68674] text-[#111]"
                    : node.state === "cached" || node.state === "added"
                      ? "border-white bg-[#c9f07a] text-[#111]"
                      : node.state === "active"
                        ? "border-white bg-[#fadd7c] text-[#111]"
                        : "border-white/25 bg-white/10 text-white/70"
                }`}
              >
                <p className="text-xs font-black leading-tight break-words">
                  {node.label}
                </p>
                <p className="text-[10px] font-mono font-bold opacity-85 break-words">
                  {node.sub}
                </p>
              </div>
              {idx < cur.nodes.length - 1 && (
                <ArrowRight className="hidden sm:block h-3.5 w-3.5 shrink-0 text-white/50" />
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Explanation + What Changed + Auto-Checked You'll Learn */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
        <div className="md:col-span-7 rounded-[var(--r-sm)] border-2 border-[var(--ink)] bg-[var(--surface)] p-3 space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <Mark color={badgeColor} className="text-[10px]">
              {cur.tag}
            </Mark>
            <h3 className="text-xs sm:text-sm font-black">{cur.title}</h3>
          </div>
          <p className="text-xs text-[var(--ink)] leading-relaxed">
            {cur.explanation}
          </p>
          {cur.keyIdea && (
            <p className="text-[11px] font-bold text-[var(--ink-2)] bg-[var(--paper-2)] rounded px-2.5 py-1.5 border border-[var(--line-mid)]">
              Key idea: {cur.keyIdea}
            </p>
          )}
          <div className="flex flex-wrap gap-1.5 pt-0.5">
            {cur.whatChanged.map((diff) => (
              <span
                key={diff}
                className={`rounded border border-[var(--ink)] px-2 py-0.5 text-[10px] font-mono font-bold ${
                  diff.startsWith("!")
                    ? "bg-[var(--coral)] text-[#111]"
                    : "bg-[var(--acid)] text-[#111]"
                }`}
              >
                {diff}
              </span>
            ))}
          </div>
        </div>

        <div className="md:col-span-5 rounded-[var(--r-sm)] border-2 border-[var(--ink)] bg-[var(--paper-2)] p-3 space-y-2">
          <span className="inline-flex items-center gap-1 text-[10px] font-black uppercase tracking-wide text-[var(--ink)]">
            <Activity className="h-3 w-3" />
            You&apos;ll Learn
          </span>
          <ul className="space-y-1.5">
            {scenario.goals.map((goal, idx) => {
              const unlocked = clampedIdx >= Math.min(idx, total - 1);
              return (
                <li
                  key={goal}
                  className={`flex items-start gap-1.5 text-[11px] leading-snug ${
                    unlocked
                      ? "font-bold text-[var(--ink)]"
                      : "text-[var(--ink-3)]"
                  }`}
                >
                  <CheckCircle2
                    className={`h-3.5 w-3.5 shrink-0 mt-0.5 ${
                      unlocked ? "text-[var(--success)]" : "opacity-35"
                    }`}
                  />
                  <span>{goal}</span>
                </li>
              );
            })}
          </ul>
        </div>
      </div>

      {/* Horizontal Step Timeline */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
        <div className="flex flex-wrap gap-1.5">
          {scenario.steps.map((s, idx) => (
            <button
              key={s.title}
              type="button"
              onClick={() => {
                setPlaying(false);
                setStepIdx(idx);
              }}
              className={`rounded-[var(--r-sm)] border-2 border-[var(--ink)] px-2.5 py-1 text-[11px] font-black transition-all ${
                clampedIdx === idx
                  ? "bg-[var(--yellow)] text-[#111] shadow-[var(--sh-sm)]"
                  : "bg-[var(--surface)] text-[var(--ink-2)] hover:bg-[var(--paper-2)]"
              }`}
            >
              {idx + 1} · {s.tag}
            </button>
          ))}
        </div>
        <span className="text-[10px] font-mono font-bold text-[var(--ink-3)]">
          Step {clampedIdx + 1} of {total}
        </span>
      </div>
    </div>
  );
}
