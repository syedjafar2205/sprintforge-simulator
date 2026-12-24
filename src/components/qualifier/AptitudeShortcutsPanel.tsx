"use client";

import React, { useMemo, useState } from "react";
import {
  AlertTriangle,
  Brain,
  CheckCircle2,
  Lightbulb,
  Play,
  Sparkles,
  XCircle,
} from "lucide-react";
import {
  APTITUDE_SHORTCUT_TOPICS,
  type AptitudeCategoryId,
} from "../../domain/aptitude-shortcuts";
import { Button, Card, Mark } from "../roleloop/ui";

export function AptitudeShortcutsPanel({
  onStartAptitudeMock,
}: {
  onStartAptitudeMock?: () => void;
}) {
  const [catFilter, setCatFilter] = useState<"all" | AptitudeCategoryId>("all");
  const [selectedId, setSelectedId] = useState<string>(APTITUDE_SHORTCUT_TOPICS[0]!.id);
  const [pickedOption, setPickedOption] = useState<number | null>(null);

  const visibleTopics = useMemo(
    () =>
      catFilter === "all"
        ? APTITUDE_SHORTCUT_TOPICS
        : APTITUDE_SHORTCUT_TOPICS.filter((t) => t.category === catFilter),
    [catFilter]
  );

  const activeTopic =
    visibleTopics.find((t) => t.id === selectedId) ?? visibleTopics[0] ?? APTITUDE_SHORTCUT_TOPICS[0]!;

  return (
    <div className="space-y-4">
      <Card className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <Mark color="indigo">Campus Round 1 · Zero-Math-Fear</Mark>
            <span className="font-mono text-[11px] font-bold text-[var(--ink-2)]">
              {APTITUDE_SHORTCUT_TOPICS.length} Visual Shortcut Playbooks
            </span>
          </div>
          <h2 className="headline text-base sm:text-lg text-[var(--ink)] flex items-center gap-2">
            <Brain className="h-4 w-4 text-[#4F46E5] shrink-0" />
            Visual Aptitude, Quant &amp; Core CS Shortcuts
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
          {(
            [
              { id: "all", label: "All (8)" },
              { id: "quant", label: "Quant (6)" },
              { id: "reasoning", label: "Logic (1)" },
              { id: "core_cs", label: "Core CS (1)" },
            ] as const
          ).map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => {
                setCatFilter(c.id);
                setPickedOption(null);
              }}
              className={`h-8 px-2.5 rounded-lg border text-xs font-extrabold cursor-pointer transition-colors ${
                catFilter === c.id
                  ? "border-[#4F46E5] bg-[#4F46E5] text-white"
                  : "border-[var(--line-mid)] bg-[var(--paper-2)] text-[var(--ink-2)] hover:text-[var(--ink)]"
              }`}
            >
              {c.label}
            </button>
          ))}
        </div>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* LEFT: Compact Topic Selector */}
        <div className="lg:col-span-4 space-y-2">
          {visibleTopics.map((topic, idx) => {
            const isSelected = topic.id === activeTopic.id;
            return (
              <button
                key={topic.id}
                type="button"
                onClick={() => {
                  setSelectedId(topic.id);
                  setPickedOption(null);
                }}
                className={`w-full text-left rounded-xl border p-3 transition-[background-color,border-color,color] cursor-pointer flex items-start justify-between gap-2 ${
                  isSelected
                    ? "border-[#4F46E5] bg-[#4F46E5]/10 shadow-xs"
                    : "border-[var(--line-mid)] bg-[var(--surface)] hover:border-[#4F46E5]/40"
                }`}
              >
                <div className="min-w-0">
                  <p className="font-mono text-[10px] font-extrabold uppercase text-[#4F46E5] dark:text-[#A5B4FC]">
                    #{idx + 1} · {topic.badge}
                  </p>
                  <p className="text-xs sm:text-[13px] font-extrabold text-[var(--ink)] leading-snug">
                    {topic.title}
                  </p>
                </div>
              </button>
            );
          })}
        </div>

        {/* RIGHT: Visual Formula + 3-Step Flow + Worked Example + 10s Check */}
        <Card className="lg:col-span-8 p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="space-y-0.5">
              <Mark color="yellow">{activeTopic.badge}</Mark>
              <h3 className="headline text-lg sm:text-xl text-[var(--ink)]">
                {activeTopic.title}
              </h3>
            </div>
            {onStartAptitudeMock && (
              <Button type="button" size="sm" variant="primary" onClick={onStartAptitudeMock}>
                <Play className="h-3.5 w-3.5" />
                Practice in Timed Mock
              </Button>
            )}
          </div>

          <div className="rounded-xl border-2 border-[#4F46E5]/40 bg-[#4F46E5]/[0.07] p-3.5 space-y-1">
            <p className="font-mono text-[10px] font-extrabold uppercase tracking-wider text-[#4F46E5] dark:text-[#A5B4FC] flex items-center gap-1">
              <Sparkles className="h-3 w-3" />
              Core Shortcut Formula
            </p>
            <p className="font-mono text-xs sm:text-sm font-black text-[var(--ink)] break-words">
              {activeTopic.shortcutFormula}
            </p>
            <p className="text-xs text-[var(--ink-2)] font-medium leading-relaxed">
              {activeTopic.plainRule}
            </p>
          </div>

          {/* 3-Step Visual Flow Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            {activeTopic.visualSteps.map((step, sIdx) => (
              <div
                key={step.label}
                className="rounded-xl border border-[var(--line-mid)] bg-[var(--paper-2)] p-3 space-y-1"
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="font-mono text-[10px] font-extrabold text-[#4F46E5] dark:text-[#A5B4FC]">
                    0{sIdx + 1} · {step.label}
                  </span>
                  {step.highlight && (
                    <span className="rounded bg-[#4F46E5]/12 px-1.5 py-0.5 font-mono text-[10px] font-black text-[#4F46E5] dark:text-[#C7D2FE]">
                      {step.highlight}
                    </span>
                  )}
                </div>
                <p className="text-xs font-semibold text-[var(--ink)] leading-snug">
                  {step.detail}
                </p>
              </div>
            ))}
          </div>

          {/* Worked 10-Second Example */}
          <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/[0.06] p-3.5 space-y-2">
            <p className="font-mono text-[10px] font-extrabold uppercase tracking-wider text-emerald-700 dark:text-emerald-300 flex items-center gap-1">
              <Lightbulb className="h-3 w-3" />
              Worked Campus Question
            </p>
            <p className="text-xs sm:text-sm font-bold text-[var(--ink)]">
              {activeTopic.workedExample.question}
            </p>
            <ol className="list-decimal pl-4 space-y-1 text-xs text-[var(--ink-2)] font-medium">
              {activeTopic.workedExample.fastSteps.map((st) => (
                <li key={st}>{st}</li>
              ))}
            </ol>
            <p className="text-xs font-extrabold text-emerald-800 dark:text-emerald-300">
              Fast Answer: {activeTopic.workedExample.answer}
            </p>
          </div>

          {/* Common Exam Trap */}
          <div className="rounded-xl border border-amber-500/35 bg-amber-500/[0.08] px-3.5 py-2.5 flex items-start gap-2 text-xs text-[var(--ink)]">
            <AlertTriangle className="h-4 w-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
            <span>
              <strong className="text-amber-800 dark:text-amber-300">Exam Trap:</strong>{" "}
              {activeTopic.trapWarning}
            </span>
          </div>

          {/* Quick 10-Second Practice Check */}
          <div className="rounded-xl border border-[var(--line-mid)] bg-[var(--paper-2)] p-3.5 space-y-2.5">
            <p className="font-mono text-[10px] font-extrabold uppercase tracking-wider text-[var(--ink-2)]">
              Quick 10-Second Check
            </p>
            <p className="text-xs sm:text-sm font-bold text-[var(--ink)]">
              {activeTopic.quickCheck.question}
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {activeTopic.quickCheck.options.map((opt, idx) => {
                const isPicked = pickedOption === idx;
                const isCorrect = idx === activeTopic.quickCheck.correctIdx;
                return (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => setPickedOption(idx)}
                    className={`rounded-lg border px-3 py-2 text-xs font-bold text-left flex items-center gap-2 cursor-pointer transition-colors ${
                      isPicked
                        ? isCorrect
                          ? "border-emerald-500 bg-emerald-500/12 text-emerald-800 dark:text-emerald-200"
                          : "border-rose-500 bg-rose-500/12 text-rose-800 dark:text-rose-200"
                        : "border-[var(--line-mid)] bg-[var(--surface)] text-[var(--ink)] hover:border-[#4F46E5]/50"
                    }`}
                  >
                    {isPicked ? (
                      isCorrect ? (
                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                      ) : (
                        <XCircle className="h-3.5 w-3.5 text-rose-600 shrink-0" />
                      )
                    ) : null}
                    <span>{opt}</span>
                  </button>
                );
              })}
            </div>
            {pickedOption !== null && (
              <p className="text-xs font-semibold text-[var(--ink-2)] pt-1">
                <strong className="text-[var(--ink)]">
                  {pickedOption === activeTopic.quickCheck.correctIdx
                    ? "Correct! "
                    : "Review shortcut: "}
                </strong>
                {activeTopic.quickCheck.explanation}
              </p>
            )}
          </div>
        </Card>
      </div>
    </div>
  );
}
