"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  FlaskConical,
  Globe,
  MousePointerClick,
  Play,
} from "lucide-react";

export interface AutoQaTargetPreviewProps {
  projectNumber: number;
  shortName: string;
  stackLabel: string;
  uiItem: string;
  endpoint: string;
  field: string;
  shortBad: string;
  ideSyncCount: number;
}

type QaAnimPhase = 0 | 1 | 2 | 3 | 4;

export function AutoQaTargetPreview({
  projectNumber,
  shortName,
  stackLabel,
  uiItem,
  endpoint,
  field,
  shortBad,
  ideSyncCount,
}: AutoQaTargetPreviewProps) {
  const [phase, setPhase] = useState<QaAnimPhase>(0);
  const [isRunning, setIsRunning] = useState(false);
  const timersRef = useRef<number[]>([]);
  const prevSyncRef = useRef(ideSyncCount);

  const clearTimers = useCallback(() => {
    for (const id of timersRef.current) {
      window.clearTimeout(id);
    }
    timersRef.current = [];
  }, []);

  const triggerAnimation = useCallback(() => {
    clearTimers();
    setIsRunning(true);
    setPhase(1);
    const t2 = window.setTimeout(() => setPhase(2), 420);
    const t3 = window.setTimeout(() => setPhase(3), 880);
    const t4 = window.setTimeout(() => {
      setPhase(4);
      setIsRunning(false);
    }, 1360);
    timersRef.current = [t2, t3, t4];
  }, [clearTimers]);

  useEffect(() => {
    if (ideSyncCount > prevSyncRef.current) {
      prevSyncRef.current = ideSyncCount;
      triggerAnimation();
    } else {
      prevSyncRef.current = ideSyncCount;
    }
  }, [ideSyncCount, triggerAnimation]);

  useEffect(() => {
    return () => clearTimers();
  }, [clearTimers]);

  const timelineSteps: Array<{ step: QaAnimPhase; label: string }> = [
    { step: 1, label: "Open page" },
    { step: 2, label: `Type bad input (${shortBad})` },
    { step: 3, label: `Click "${uiItem}"` },
    { step: 4, label: `Assert [role="alert"] visible & HTTP 400 caught` },
  ];

  const inputValue = phase >= 2 ? shortBad : "";
  const buttonPressed = phase === 3;
  const alertVisible = phase >= 4;

  return (
    <section
      aria-label="Automation QA Target Screen Under Test"
      className="rounded-2xl border border-[var(--line-mid)] bg-[var(--surface)] shadow-[var(--sh-sm)] overflow-hidden min-w-0"
    >
      {/* Header */}
      <div className="px-3.5 py-2.5 border-b border-[var(--line-soft)] bg-[var(--paper-2)] flex flex-wrap items-center justify-between gap-2 min-w-0">
        <div className="flex flex-wrap items-center gap-1.5 min-w-0">
          <span className="inline-flex items-center gap-1 rounded-md bg-[#4F46E5]/12 border border-[#4F46E5]/25 px-2 py-0.5 text-[10px] font-extrabold text-[#4F46E5] dark:text-[#A5B4FC]">
            <FlaskConical className="h-3 w-3 shrink-0" />
            Target Screen Under Test
          </span>
          <span className="rounded-md border border-[var(--line-mid)] bg-[var(--surface)] px-2 py-0.5 font-mono text-[10px] font-bold text-[var(--ink-2)] truncate">
            {stackLabel}
          </span>
        </div>
        <button
          type="button"
          onClick={triggerAnimation}
          disabled={isRunning}
          className="inline-flex items-center gap-1 rounded-lg bg-[#4F46E5] hover:bg-[#4338CA] disabled:opacity-60 text-white px-2.5 py-1 text-[11px] font-extrabold cursor-pointer shrink-0 whitespace-nowrap"
        >
          <Play className="h-3 w-3 fill-current" />
          {isRunning ? "Simulating..." : "Simulate Test Run"}
        </button>
      </div>

      {/* Simulated Mini App Frame */}
      <div className="p-3.5 space-y-3 min-w-0 overflow-x-hidden">
        <div className="rounded-xl border border-[var(--line-mid)] bg-[var(--canvas)] p-3 space-y-2.5 min-w-0">
          <div className="flex items-center justify-between gap-2 border-b border-[var(--line-soft)] pb-2 text-[10.5px] font-mono text-[var(--ink-3)] min-w-0">
            <span className="inline-flex items-center gap-1.5 truncate min-w-0">
              <Globe className="h-3 w-3 text-[#4F46E5] shrink-0" />
              <span className="truncate">
                #{projectNumber} {shortName} · {endpoint}
              </span>
            </span>
            <span
              className={`shrink-0 rounded px-1.5 py-0.5 text-[9.5px] font-extrabold ${
                alertVisible
                  ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                  : phase >= 1
                    ? "bg-[#4F46E5]/12 text-[#4F46E5] dark:text-[#A5B4FC]"
                    : "bg-[var(--paper-2)] text-[var(--ink-3)]"
              }`}
            >
              {alertVisible
                ? "400 Caught ✓"
                : phase >= 1
                  ? "Testing..."
                  : "Idle"}
            </span>
          </div>

          <div className="space-y-2 min-w-0">
            <div className="space-y-1">
              <label className="block text-[10.5px] font-mono font-bold text-[var(--ink-2)]">
                Field: <code>{field}</code>
              </label>
              <div
                className={`rounded-lg border px-2.5 py-1.5 font-mono text-xs transition-[background-color,border-color,color] truncate ${
                  phase === 2
                    ? "border-[#4F46E5] ring-2 ring-[#4F46E5]/25 bg-[var(--surface)] text-amber-700 dark:text-amber-300 font-bold"
                    : "border-[var(--line-mid)] bg-[var(--paper-2)] text-[var(--ink)]"
                }`}
              >
                {inputValue || `Ready for test input (try "${shortBad}")...`}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <span
                className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-extrabold transition-[background-color,border-color,color] ${
                  buttonPressed
                    ? "border-[#4F46E5] bg-[#4F46E5] text-white scale-[0.98] ring-2 ring-[#4F46E5]/30"
                    : "border-[var(--ink)] bg-[var(--surface)] text-[var(--ink)]"
                }`}
              >
                <MousePointerClick className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">{uiItem}</span>
              </span>
              <span className="text-[10px] font-mono text-[var(--ink-3)]">
                POST {endpoint}
              </span>
            </div>

            {alertVisible && (
              <div
                role="alert"
                className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-2.5 py-2 text-[11px] font-bold text-rose-800 dark:text-rose-200 flex items-start gap-1.5 min-w-0"
              >
                <AlertTriangle className="h-3.5 w-3.5 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
                <span className="min-w-0 break-words">
                  [role=&quot;alert&quot;] HTTP 400 · Blocked &quot;{shortBad}&quot; cleanly before saving.
                </span>
              </div>
            )}
          </div>
        </div>

        {/* 4-Step Animated Assertion Progress */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 min-w-0">
          {timelineSteps.map((s) => {
            const done = phase >= s.step;
            const current = phase === s.step && isRunning;
            return (
              <div
                key={s.step}
                className={`rounded-lg border px-2.5 py-1.5 text-[11px] flex items-center gap-1.5 min-w-0 transition-colors ${
                  done
                    ? "border-emerald-500/35 bg-emerald-500/10 text-emerald-800 dark:text-emerald-200 font-bold"
                    : current
                      ? "border-[#4F46E5] bg-[#4F46E5]/10 text-[var(--ink)] font-bold"
                      : "border-[var(--line-soft)] bg-[var(--paper-2)] text-[var(--ink-3)]"
                }`}
              >
                {done ? (
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                ) : (
                  <span className="h-4 w-4 rounded-full border border-current text-[9.5px] font-mono font-black flex items-center justify-center shrink-0">
                    {s.step}
                  </span>
                )}
                <span className="min-w-0 break-words">
                  {s.step}. {s.label}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
