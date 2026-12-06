"use client";

import React, { useEffect, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  Database,
  LayoutGrid,
  Pause,
  Play,
  RotateCcw,
  SkipBack,
  SkipForward,
  Table2,
} from "lucide-react";
import type { SqlVisualScenario } from "../../domain/visual-lessons";
import { Button, Mark } from "../jellykit/ui";

interface SqlVisualCanvasProps {
  scenario: SqlVisualScenario;
  onLoadPracticeSql?: (sql: string) => void;
}

export function SqlVisualCanvas({
  scenario,
  onLoadPracticeSql,
}: SqlVisualCanvasProps) {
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
      : cur.tag === "QUERY"
        ? "acid"
        : "yellow";

  return (
    <div className="rounded-[var(--r)] border-2 border-[var(--ink)] bg-[var(--paper)] p-3.5 sm:p-4 space-y-3.5">
      {/* Header + Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0 space-y-0.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="label text-[10px]">SQL Cause-and-Effect Lab</span>
            {scenario.isFlagship && (
              <Mark color="mint" className="text-[10px]">
                3-Zone Visual Simulator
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
            aria-label="Previous SQL step"
          >
            <SkipBack className="h-3 w-3" />
          </button>
          <button
            type="button"
            onClick={() => setPlaying((p) => !p)}
            className="btn press btn-primary !h-7 !px-2.5 text-[11px]"
          >
            {playing ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
            {playing ? "Pause" : "Autoplay"}
          </button>
          <button
            type="button"
            onClick={() => {
              setPlaying(false);
              setStepIdx((s) => (s + 1 >= total ? 0 : s + 1));
            }}
            className="btn press !h-7 !px-2 text-[11px]"
            aria-label="Next SQL step"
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
            aria-label="Replay SQL animation"
          >
            <RotateCcw className="h-3 w-3" />
          </button>
        </div>
      </div>

      {/* 3-Zone Visual Canvas: Database -> Query Result -> Real App Impact */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 items-stretch">
        {/* Zone 1: DATABASE */}
        <div className="min-w-0 rounded-[var(--r-sm)] border-2 border-[var(--ink)] bg-[var(--surface)] p-2.5 space-y-2">
          <div className="flex items-center justify-between gap-1">
            <span className="inline-flex items-center gap-1 text-[10px] font-black uppercase tracking-wide text-[var(--ink-2)]">
              <Database className="h-3 w-3" />
              1. Database Tables
            </span>
          </div>
          {[cur.leftTable, cur.rightTable]
            .filter((t): t is NonNullable<typeof t> => Boolean(t))
            .map((tbl) => (
              <div
                key={tbl.name}
                className="rounded border border-[var(--line-mid)] bg-[var(--paper-2)] overflow-hidden"
              >
                <div className="px-2 py-0.5 bg-[var(--ink)] text-white text-[10px] font-mono font-bold">
                  {tbl.name}
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-[10px] font-mono">
                    <thead>
                      <tr className="border-b border-[var(--line-soft)] text-[var(--ink-3)]">
                        {tbl.cols.map((c) => (
                          <th key={c} className="px-1.5 py-0.5 text-left font-bold">
                            {c}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {tbl.rows.map((r, rIdx) => {
                        const hl = tbl.highlightRows?.includes(rIdx);
                        return (
                          <tr
                            key={`${tbl.name}-${rIdx}`}
                            className={
                              hl
                                ? "bg-[var(--yellow)]/70 text-[#111] font-extrabold"
                                : "border-t border-[var(--line-soft)]"
                            }
                          >
                            {r.map((cell, cIdx) => (
                              <td key={cIdx} className="px-1.5 py-0.5 break-all">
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
            ))}
        </div>

        {/* Zone 2: QUERY RESULT */}
        <div className="min-w-0 rounded-[var(--r-sm)] border-2 border-[var(--ink)] bg-[var(--surface)] p-2.5 space-y-2">
          <span className="inline-flex items-center gap-1 text-[10px] font-black uppercase tracking-wide text-[var(--ink-2)]">
            <Table2 className="h-3 w-3" />
            2. {cur.resultTitle}
          </span>
          {cur.errorMsg ? (
            <div className="rounded border-2 border-[var(--ink)] bg-[var(--coral)] text-[#111] p-2 text-[11px] font-mono font-bold flex items-start gap-1.5">
              <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{cur.errorMsg}</span>
            </div>
          ) : (
            <div className="rounded border border-[var(--line-mid)] bg-[var(--paper-2)] overflow-x-auto">
              <table className="w-full text-[10px] font-mono">
                <thead>
                  <tr className="border-b border-[var(--line-mid)] bg-[var(--ink)]/5">
                    {cur.resultCols.map((c) => (
                      <th key={c} className="px-1.5 py-1 text-left font-black">
                        {c}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {cur.resultRows.map((row, rIdx) => (
                    <tr
                      key={rIdx}
                      className="border-t border-[var(--line-soft)] bg-[var(--acid)]/20 font-semibold"
                    >
                      {row.map((cell, cIdx) => (
                        <td key={cIdx} className="px-1.5 py-1 break-all">
                          {cell}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {/* Execution Clause Order Strip */}
          <div className="pt-1 space-y-1">
            <span className="text-[9px] font-black uppercase tracking-wide text-[var(--ink-3)]">
              Runs as (Execution Order):
            </span>
            <div className="flex flex-wrap items-center gap-1">
              {cur.activeClauses.map((clause, idx) => (
                <React.Fragment key={clause}>
                  <span className="rounded bg-[#181816] text-white px-1.5 py-0.5 text-[9px] font-mono font-bold">
                    {clause}
                  </span>
                  {idx < cur.activeClauses.length - 1 && (
                    <ArrowRight className="h-2.5 w-2.5 text-[var(--ink-3)]" />
                  )}
                </React.Fragment>
              ))}
            </div>
          </div>
        </div>

        {/* Zone 3: REAL APP IMPACT */}
        <div className="min-w-0 rounded-[var(--r-sm)] border-2 border-[var(--ink)] bg-[var(--surface)] p-2.5 space-y-2 flex flex-col justify-between">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-1">
              <span className="inline-flex items-center gap-1 text-[10px] font-black uppercase tracking-wide text-[var(--ink-2)]">
                <LayoutGrid className="h-3 w-3" />
                3. Real App Preview
              </span>
              <Mark
                color={
                  cur.appImpact.severity === "error"
                    ? "coral"
                    : cur.appImpact.severity === "warn"
                      ? "yellow"
                      : "acid"
                }
                className="text-[9px]"
              >
                {cur.appImpact.badge}
              </Mark>
            </div>
            <div className="rounded border border-[var(--line-mid)] bg-[var(--paper-2)] p-2 space-y-1">
              <p className="text-[10px] font-mono text-[var(--ink-3)] truncate">
                {scenario.appTitle}
              </p>
              <ul className="space-y-1 text-[11px] font-bold">
                {cur.appImpact.previewItems.map((item) => (
                  <li
                    key={item}
                    className="rounded bg-[var(--surface)] border border-[var(--line-soft)] px-1.5 py-0.5 break-words"
                  >
                    {item}
                  </li>
                ))}
              </ul>
            </div>
          </div>
          <p className="text-[11px] text-[var(--ink-2)] font-medium leading-snug">
            {cur.appImpact.detail}
          </p>
        </div>
      </div>

      {/* Step Narrative + Read/Load SQL */}
      <div className="rounded-[var(--r-sm)] border-2 border-[var(--ink)] bg-[var(--surface)] p-3 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Mark color={badgeColor} className="text-[10px]">
              {cur.tag}
            </Mark>
            <h3 className="text-xs sm:text-sm font-black">{cur.title}</h3>
          </div>
          {onLoadPracticeSql && !cur.errorMsg && (
            <Button
              type="button"
              size="sm"
              variant="accent"
              accentColor="mint"
              onClick={() => onLoadPracticeSql(cur.sql)}
            >
              Run This SQL Live &rarr;
            </Button>
          )}
        </div>
        <p className="text-xs text-[var(--ink)] leading-relaxed">
          {cur.explanation}
        </p>
        {cur.callout && (
          <p className="text-[11px] font-bold text-[var(--ink-2)] bg-[var(--paper-2)] rounded px-2.5 py-1.5 border border-[var(--line-mid)]">
            {cur.callout}
          </p>
        )}
        <pre className="rounded-[var(--r-sm)] border border-[var(--ink)] bg-[#1B1B1A] text-[#F5F2EA] p-2.5 text-[11px] font-mono overflow-x-auto">
          {cur.sql}
        </pre>
      </div>

      {/* Horizontal Step Number Selector */}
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
