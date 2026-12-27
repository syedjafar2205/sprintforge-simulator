"use client";

import React, { useState } from "react";
import {
  CheckCircle2,
  GitBranch,
  Lightbulb,
  Play,
  RotateCcw,
  Terminal,
} from "lucide-react";
import {
  GIT_LINUX_PUZZLES,
  evaluateGitLinuxCommand,
} from "../../domain/interactive-labs";
import { Button, Card, Mark } from "../roleloop/ui";

export function GitLinuxLabPanel() {
  const [puzzleIdx, setPuzzleIdx] = useState(0);
  const puzzle = GIT_LINUX_PUZZLES[puzzleIdx] ?? GIT_LINUX_PUZZLES[0]!;
  const [completedByPuzzle, setCompletedByPuzzle] = useState<Record<string, string[]>>({});
  const [historyByPuzzle, setHistoryByPuzzle] = useState<
    Record<string, Array<{ cmd: string; output: string; isError: boolean }>>
  >({});
  const [cmdInput, setCmdInput] = useState("");
  const [showHint, setShowHint] = useState(false);

  const completedSteps = completedByPuzzle[puzzle.id] ?? [];
  const history = historyByPuzzle[puzzle.id] ?? [];
  const allSolved = puzzle.expectedSteps.every((s) => completedSteps.includes(s.id));

  function runCommand(raw: string) {
    const trimmed = raw.trim();
    if (!trimmed) return;
    const res = evaluateGitLinuxCommand(puzzle, trimmed, completedSteps);
    setHistoryByPuzzle((prev) => ({
      ...prev,
      [puzzle.id]: [
        ...(prev[puzzle.id] ?? []),
        { cmd: trimmed, output: res.output, isError: res.isError },
      ],
    }));
    if (res.matchedStepId && !completedSteps.includes(res.matchedStepId)) {
      setCompletedByPuzzle((prev) => ({
        ...prev,
        [puzzle.id]: [...(prev[puzzle.id] ?? []), res.matchedStepId!],
      }));
    }
    setCmdInput("");
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
      {/* LEFT: Puzzle Picker + Live Goal Checklist */}
      <Card className="lg:col-span-5 p-4 space-y-3.5">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <Mark color="indigo">Interactive Shell · Browser Lab</Mark>
            <span className="font-mono text-[11px] font-bold text-[var(--ink-2)]">
              {completedSteps.length}/{puzzle.expectedSteps.length} Steps
            </span>
          </div>
          <h2 className="headline text-base sm:text-lg text-[var(--ink)] flex items-center gap-2">
            <GitBranch className="h-4 w-4 text-[#4F46E5] shrink-0" />
            Git &amp; Linux Hands-On Puzzles
          </h2>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {GIT_LINUX_PUZZLES.map((p, idx) => {
            const done = p.expectedSteps.every((s) =>
              (completedByPuzzle[p.id] ?? []).includes(s.id)
            );
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => {
                  setPuzzleIdx(idx);
                  setShowHint(false);
                  setCmdInput("");
                }}
                className={`rounded-lg border px-2.5 py-1.5 text-[11px] font-extrabold cursor-pointer transition-colors inline-flex items-center gap-1 ${
                  idx === puzzleIdx
                    ? "border-[#4F46E5] bg-[#4F46E5] text-white"
                    : "border-[var(--line-mid)] bg-[var(--paper-2)] text-[var(--ink-2)] hover:text-[var(--ink)]"
                }`}
              >
                {done && <CheckCircle2 className="h-3 w-3 text-emerald-300 shrink-0" />}
                <span>#{idx + 1} {p.category.toUpperCase()}</span>
              </button>
            );
          })}
        </div>

        <div className="rounded-xl border border-[var(--line-mid)] bg-[var(--paper-2)] p-3 space-y-2">
          <p className="text-xs sm:text-sm font-extrabold text-[var(--ink)]">{puzzle.title}</p>
          <p className="text-xs text-[var(--ink-2)] leading-relaxed">{puzzle.goal}</p>

          <div className="space-y-1.5 pt-1">
            {puzzle.expectedSteps.map((step) => {
              const isDone = completedSteps.includes(step.id);
              return (
                <div
                  key={step.id}
                  className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold flex items-center gap-2 ${
                    isDone
                      ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-800 dark:text-emerald-200"
                      : "border-[var(--line-soft)] bg-[var(--surface)] text-[var(--ink)]"
                  }`}
                >
                  <CheckCircle2
                    className={`h-3.5 w-3.5 shrink-0 ${
                      isDone ? "text-emerald-600" : "text-[var(--ink-3)]"
                    }`}
                  />
                  <span>{step.label}</span>
                </div>
              );
            })}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button type="button" size="sm" onClick={() => setShowHint((v) => !v)}>
            <Lightbulb className="h-3.5 w-3.5 text-amber-500" />
            {showHint ? "Hide Hint" : "Show Command Hint"}
          </Button>
          <Button
            type="button"
            size="sm"
            onClick={() => {
              setCompletedByPuzzle((prev) => ({ ...prev, [puzzle.id]: [] }));
              setHistoryByPuzzle((prev) => ({ ...prev, [puzzle.id]: [] }));
            }}
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset
          </Button>
        </div>

        {showHint && (
          <div className="rounded-xl border border-amber-500/35 bg-amber-500/[0.08] p-3 space-y-1.5 text-xs">
            <p className="font-bold text-amber-900 dark:text-amber-200">{puzzle.hint}</p>
            <div className="flex flex-wrap gap-1.5">
              {puzzle.sampleSolution.map((sample) => (
                <button
                  key={sample}
                  type="button"
                  onClick={() => runCommand(sample)}
                  className="rounded border border-amber-500/40 bg-[var(--surface)] px-2 py-0.5 font-mono text-[11px] font-bold text-[var(--ink)] hover:border-[#4F46E5] cursor-pointer"
                >
                  Run: {sample}
                </button>
              ))}
            </div>
          </div>
        )}
      </Card>

      {/* RIGHT: Interactive Terminal */}
      <Card className="lg:col-span-7 p-0 overflow-hidden border-2 border-[var(--ink)] bg-[#0F111A] text-[#E2E8F0]">
        <div className="px-3.5 py-2.5 bg-[#161926] border-b border-[#2D3148] flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0 font-mono text-xs font-bold text-[#A5B4FC]">
            <Terminal className="h-3.5 w-3.5 shrink-0" />
            <span className="min-w-0 truncate">{puzzle.starterPrompt}</span>
          </div>
          {allSolved && (
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 border border-emerald-400/40 px-2.5 py-0.5 font-mono text-[10.5px] font-extrabold text-emerald-300 shrink-0 whitespace-nowrap">
              <CheckCircle2 className="h-3 w-3 shrink-0" />
              Puzzle Complete!
            </span>
          )}
        </div>

        <div className="p-3.5 font-mono text-xs space-y-2.5 min-h-[260px] max-h-[360px] overflow-y-auto">
          <p className="text-[#94A3B8]">
            # Type real {puzzle.category.toUpperCase()} commands below and press Enter (type &apos;help&apos; for hints).
          </p>
          {history.map((entry, idx) => (
            <div key={idx} className="space-y-1">
              <p className="text-[#93C5FD] font-bold">
                <span className="text-emerald-400">$</span> {entry.cmd}
              </p>
              <pre
                className={`whitespace-pre-wrap text-[11.5px] pl-3 ${
                  entry.isError ? "text-rose-300" : "text-emerald-300"
                }`}
              >
                {entry.output}
              </pre>
            </div>
          ))}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            runCommand(cmdInput);
          }}
          className="p-2.5 bg-[#161926] border-t border-[#2D3148] flex items-center gap-2"
        >
          <span className="font-mono text-xs font-black text-emerald-400 pl-1">$</span>
          <input
            type="text"
            value={cmdInput}
            onChange={(e) => setCmdInput(e.target.value)}
            aria-label="Enter Git or Linux command"
            placeholder={puzzle.sampleSolution[0] || "Type command..."}
            className="flex-1 min-w-0 bg-transparent text-xs font-mono text-white placeholder:text-[#64748B] focus:outline-none"
          />
          <button
            type="submit"
            className="inline-flex items-center gap-1 rounded-lg bg-[#4F46E5] hover:bg-[#4338CA] text-white px-3 h-8 text-xs font-extrabold cursor-pointer shrink-0"
          >
            <Play className="h-3 w-3" />
            Run
          </button>
        </form>
      </Card>
    </div>
  );
}
