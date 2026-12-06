"use client";

import React, { useEffect, useState } from "react";
import { Pause, Play, RotateCcw, SkipBack, SkipForward } from "lucide-react";
import type { AlgoVisualScenario } from "../../domain/visual-lessons";
import { Button, Mark } from "../jellykit/ui";

interface AlgoStepCanvasProps {
  scenario: AlgoVisualScenario;
  defaultLang?: "java" | "python";
  onLoadPracticePython?: (code: string) => void;
}

export function AlgoStepCanvas({
  scenario,
  defaultLang = "java",
  onLoadPracticePython,
}: AlgoStepCanvasProps) {
  const [stepIdx, setStepIdx] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [codeLang, setCodeLang] = useState<"java" | "python">(defaultLang);

  const total = scenario.steps.length;
  const clampedIdx = Math.min(stepIdx, Math.max(0, total - 1));
  const cur = scenario.steps[clampedIdx];

  useEffect(() => {
    setStepIdx(0);
    setPlaying(false);
  }, [scenario.id]);

  useEffect(() => {
    setCodeLang(defaultLang);
  }, [defaultLang]);

  useEffect(() => {
    if (!playing) return;
    const id = window.setInterval(() => {
      setStepIdx((s) => (s + 1 >= total ? 0 : s + 1));
    }, 2400);
    return () => window.clearInterval(id);
  }, [playing, total]);

  if (!cur) return null;

  const tagColor =
    cur.tag === "WATCH OUT"
      ? "coral"
      : cur.tag === "GROW" || cur.tag === "TRACE"
        ? "acid"
        : "yellow";

  const displayedCode = codeLang === "python" ? cur.pythonCode : cur.javaCode;

  return (
    <div className="rounded-[var(--r)] border-2 border-[var(--ink)] bg-[var(--paper)] p-3.5 sm:p-4 space-y-3.5">
      {/* Header + Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0 space-y-0.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="label text-[10px]">
              Algo &amp; Code Visual Stepper
            </span>
            <Mark color="lavender" className="text-[10px]">
              {cur.stepsTaken}
            </Mark>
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
            aria-label="Previous algorithm step"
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
            aria-label="Next algorithm step"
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
            aria-label="Reset algorithm animation"
          >
            <RotateCcw className="h-3 w-3" />
          </button>
        </div>
      </div>

      {/* Interactive Dark Visual Diagram Stage (Tactile Bars / Pointers / Stack / Graph) */}
      <div className="rounded-[var(--r-sm)] border-2 border-[var(--ink)] bg-[#1B1B1A] text-[#F5F2EA] p-3.5 space-y-3">
        {cur.bars && cur.bars.length > 0 && (() => {
          const maxVal = Math.max(1, ...cur.bars.map((b) => b.value));
          return (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 items-end min-h-[140px] pt-3">
              {cur.bars.map((bar) => {
                const heightPct = Math.max(12, Math.round((bar.value / maxVal) * 100));
                const fill =
                  bar.accent === "coral"
                    ? "bg-[#f68674]"
                    : bar.accent === "yellow"
                      ? "bg-[#fadd7c]"
                      : bar.accent === "blue"
                        ? "bg-[#8196f5]"
                        : "bg-[#c9f07a]";
                return (
                  <div key={bar.label} className="flex flex-col items-center gap-1.5">
                    <span className="text-[10px] font-mono font-bold text-[#e5e0d4]">
                      {bar.unitLabel}
                    </span>
                    <div className="w-full h-24 flex items-end justify-center rounded border border-white/15 bg-white/5 p-1.5">
                      <div
                        style={{ height: `${heightPct}%` }}
                        className={`w-full rounded-xs border-2 border-[#111] transition-all duration-300 ${fill}`}
                      />
                    </div>
                    <span className="text-xs font-mono font-black text-white">
                      {bar.label}
                    </span>
                  </div>
                );
              })}
            </div>
          );
        })()}

        {cur.arrayItems && cur.arrayItems.length > 0 && (
          <div className="grid grid-cols-4 sm:grid-cols-8 gap-1.5">
            {cur.arrayItems.map((item) => (
              <div
                key={item.idx}
                className={`rounded-[var(--r-sm)] border-2 p-2 text-center transition-all ${
                  item.state === "match"
                    ? "border-white bg-[#c9f07a] text-[#111] scale-[1.03]"
                    : item.state === "active"
                      ? "border-white bg-[#fadd7c] text-[#111] scale-[1.03]"
                      : item.state === "dim"
                        ? "border-white/20 bg-white/5 text-white/40"
                        : "border-white/40 bg-white/10 text-white"
                }`}
              >
                <div className="text-[9px] font-mono opacity-75">idx {item.idx}</div>
                <div className="text-sm font-black font-mono">{item.val}</div>
                <div className="text-[9px] font-extrabold min-h-[14px] truncate">
                  {item.tag ?? ""}
                </div>
              </div>
            ))}
          </div>
        )}

        {cur.stackOrMap && cur.stackOrMap.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {cur.stackOrMap.map((entry) => (
              <div
                key={entry.key}
                className={`rounded-[var(--r-sm)] border-2 px-3 py-2 flex items-center justify-between gap-2 text-xs font-mono ${
                  entry.highlight
                    ? "border-white bg-[#c9f07a] text-[#111] font-extrabold"
                    : "border-white/30 bg-white/10 text-white"
                }`}
              >
                <span>{entry.key}</span>
                <span className="truncate">{entry.val}</span>
              </div>
            ))}
          </div>
        )}

        {cur.treeNodes && cur.treeNodes.length > 0 && (
          <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
            {cur.treeNodes.map((node) => (
              <div
                key={node.id}
                className={`rounded-[var(--r-sm)] border-2 p-2 text-center transition-all ${
                  node.state === "active"
                    ? "border-white bg-[#fadd7c] text-[#111] scale-[1.04]"
                    : node.state === "visited"
                      ? "border-white bg-[#c9f07a] text-[#111]"
                      : node.state === "queued"
                        ? "border-white bg-[#9be8f0] text-[#111]"
                        : "border-white/30 bg-white/10 text-white/55"
                }`}
              >
                <div className="text-sm font-black font-mono">{node.id}</div>
                <div className="text-[9px] font-bold uppercase">
                  {node.state} (L{node.level})
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Step Narrative + Java/Python Side-by-Side Toggle */}
      <div className="rounded-[var(--r-sm)] border-2 border-[var(--ink)] bg-[var(--surface)] p-3 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <Mark color={tagColor} className="text-[10px]">
              {cur.tag}
            </Mark>
            <h3 className="text-xs sm:text-sm font-black">{cur.title}</h3>
          </div>
          <div className="flex items-center gap-1.5">
            <Button
              type="button"
              size="sm"
              variant={codeLang === "java" ? "primary" : "default"}
              onClick={() => setCodeLang("java")}
            >
              Java
            </Button>
            <Button
              type="button"
              size="sm"
              variant={codeLang === "python" ? "primary" : "default"}
              onClick={() => setCodeLang("python")}
            >
              Python
            </Button>
          </div>
        </div>

        <p className="text-xs text-[var(--ink)] leading-relaxed">
          {cur.explanation}
        </p>

        {cur.notice && (
          <p className="text-[11px] font-bold text-[var(--ink-2)] bg-[var(--paper-2)] rounded px-2.5 py-1.5 border border-[var(--line-mid)]">
            Notice: {cur.notice}
          </p>
        )}

        <pre className="rounded-[var(--r-sm)] border border-[var(--ink)] bg-[#1B1B1A] text-[#F5F2EA] p-2.5 text-[11px] font-mono overflow-x-auto">
          {displayedCode}
        </pre>

        {onLoadPracticePython && codeLang === "python" && (
          <div className="flex justify-end">
            <Button
              type="button"
              size="sm"
              variant="accent"
              accentColor="mint"
              onClick={() => onLoadPracticePython(cur.pythonCode)}
            >
              Run This Python Code Live &rarr;
            </Button>
          </div>
        )}
      </div>

      {/* Step Switcher Pills */}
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
