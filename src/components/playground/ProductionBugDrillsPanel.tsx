"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  Bug,
  Check,
  CheckCircle2,
  Lightbulb,
  Loader2,
  Play,
  RotateCcw,
  Share2,
  Terminal,
  XCircle,
} from "lucide-react";
import {
  evaluateProductionBugDrillAsync,
  PRODUCTION_BUG_DRILLS,
  type BugDrillEvaluation,
  type BugDrillLanguage,
} from "../../domain/production-bug-drills";
import { clampRealPercent, recordRecentLearning } from "../../lib/recent-learning";
import { CodeEditorBox } from "../roleloop/CodeEditorBox";
import { Button, Card, Mark } from "../roleloop/ui";

const SOLVED_STORAGE_KEY = "roleloop_bug_drills_solved";

function loadSolvedIds(): string[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(SOLVED_STORAGE_KEY);
    const parsed = raw ? (JSON.parse(raw) as unknown) : [];
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return [];
  }
}

export function ProductionBugDrillsPanel() {
  const [langFilter, setLangFilter] = useState<"all" | BugDrillLanguage>("all");
  const [selectedId, setSelectedId] = useState<string>(PRODUCTION_BUG_DRILLS[0].id);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [solvedIds, setSolvedIds] = useState<string[]>(() => loadSolvedIds());
  const [evaluation, setEvaluation] = useState<BugDrillEvaluation | null>(null);
  const [runningTests, setRunningTests] = useState(false);
  const [showHint, setShowHint] = useState(false);
  const [sharedOk, setSharedOk] = useState(false);

  // Hydrate solved Bug Drills from Postgres so laptop & phone stay in sync
  useEffect(() => {
    let active = true;
    try {
      if (!window.localStorage.getItem("roleloop_user")) return;
    } catch {
      return;
    }
    void fetch("/api/tools/state", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { workspace?: { bugFixSolvedIds?: string[] } } | null) => {
        if (!active || !data?.workspace?.bugFixSolvedIds) return;
        const remoteIds = data.workspace.bugFixSolvedIds.filter((x): x is string => typeof x === "string");
        if (remoteIds.length === 0) return;
        setSolvedIds((prev) => {
          const merged = Array.from(new Set([...prev, ...remoteIds]));
          try {
            window.localStorage.setItem(SOLVED_STORAGE_KEY, JSON.stringify(merged));
          } catch {
            // ignore storage errors
          }
          return merged;
        });
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const filteredDrills = useMemo(() => {
    if (langFilter === "all") return PRODUCTION_BUG_DRILLS;
    return PRODUCTION_BUG_DRILLS.filter((d) => d.language === langFilter);
  }, [langFilter]);

  const activeDrill = useMemo(
    () =>
      PRODUCTION_BUG_DRILLS.find((d) => d.id === selectedId) ??
      filteredDrills[0] ??
      PRODUCTION_BUG_DRILLS[0],
    [selectedId, filteredDrills]
  );

  const currentCode = drafts[activeDrill.id] ?? activeDrill.brokenCode;

  function handleSelectDrill(id: string) {
    setSelectedId(id);
    setEvaluation(null);
    setShowHint(false);
    const chosen = PRODUCTION_BUG_DRILLS.find((d) => d.id === id);
    if (chosen) {
      recordRecentLearning({
        id: "lab:bug_drills",
        kind: "bug_drill",
        title: `${chosen.ticketKey} · ${chosen.title}`,
        subtitle: `${chosen.language.toUpperCase()} Production Incident`,
        href: "/playground?lab=bug_drills",
        percent: clampRealPercent(solvedIds.length, PRODUCTION_BUG_DRILLS.length),
        progressLabel: `${solvedIds.length}/${PRODUCTION_BUG_DRILLS.length} solved`,
      });
    }
    if (typeof window !== "undefined") {
      window.dispatchEvent(new Event("roleloop:action-pulse"));
    }
  }

  async function handleRunRegressionTests() {
    setRunningTests(true);
    try {
      const result = await evaluateProductionBugDrillAsync(activeDrill.id, currentCode);
      setEvaluation(result);
      let nextSolved = solvedIds;
      if (result.passedAll && !solvedIds.includes(activeDrill.id)) {
        nextSolved = [...solvedIds, activeDrill.id];
        setSolvedIds(nextSolved);
        try {
          window.localStorage.setItem(SOLVED_STORAGE_KEY, JSON.stringify(nextSolved));
        } catch {
          // ignore storage errors
        }
        void fetch("/api/tools/state", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "save_state",
            patch: { bugFixSolvedIds: nextSolved },
          }),
        }).catch(() => {});
      }
      recordRecentLearning({
        id: "lab:bug_drills",
        kind: "bug_drill",
        title: `${activeDrill.ticketKey} · ${activeDrill.title}`,
        subtitle: `${activeDrill.language.toUpperCase()} Production Incident`,
        href: "/playground?lab=bug_drills",
        percent: clampRealPercent(nextSolved.length, PRODUCTION_BUG_DRILLS.length),
        progressLabel: `${nextSolved.length}/${PRODUCTION_BUG_DRILLS.length} solved`,
      });
    } finally {
      setRunningTests(false);
    }
  }

  async function handleShareSolved() {
    const shareText = `Resolved real production bug ${activeDrill.ticketKey} (${activeDrill.language.toUpperCase()}): "${activeDrill.title}" on RoleLoop — ${solvedIds.length}/${PRODUCTION_BUG_DRILLS.length} incidents fixed. https://www.roleloop.in/playground?lab=bug_drills`;
    try {
      if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
        await navigator.share({
          title: `RoleLoop ${activeDrill.ticketKey} Resolved`,
          text: shareText,
        });
      } else {
        await navigator.clipboard.writeText(shareText);
      }
      setSharedOk(true);
      window.setTimeout(() => setSharedOk(false), 2000);
    } catch {
      // ignore cancelled share
    }
  }

  function handleReset() {
    setDrafts((prev) => {
      const next = { ...prev };
      delete next[activeDrill.id];
      return next;
    });
    setEvaluation(null);
  }

  return (
    <div className="space-y-4">
      {/* Header Bar */}
      <Card className="p-3.5 sm:p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="space-y-0.5 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <Mark color="coral" className="!text-[10px]">
                <Bug className="h-3 w-3" />
                Real Production Incidents
              </Mark>
              <span className="font-mono text-[11px] font-extrabold text-[var(--ink-2)] tabular-nums">
                {solvedIds.length}/{PRODUCTION_BUG_DRILLS.length} Resolved
              </span>
            </div>
            <h2 className="text-sm sm:text-base font-extrabold text-[var(--ink)]">
              Read Production Logs → Diagnose Root Cause → Ship Verified Fix
            </h2>
          </div>

          <div
            role="tablist"
            aria-label="Filter bug drills by language"
            className="flex flex-nowrap overflow-x-auto no-scrollbar max-w-full items-center gap-1 rounded-lg border border-[var(--line-mid)] bg-[var(--paper-2)] p-1"
          >
            {(
              [
                { id: "all", label: "All (12)" },
                { id: "javascript", label: "JS" },
                { id: "python", label: "Python" },
                { id: "java", label: "Java" },
                { id: "sql", label: "SQL" },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={langFilter === tab.id}
                onClick={() => {
                  setLangFilter(tab.id);
                  const firstMatch =
                    tab.id === "all"
                      ? PRODUCTION_BUG_DRILLS[0]
                      : PRODUCTION_BUG_DRILLS.find((d) => d.language === tab.id);
                  if (firstMatch) handleSelectDrill(firstMatch.id);
                }}
                className={`px-2.5 py-1 rounded-md text-[11px] font-extrabold whitespace-nowrap cursor-pointer transition-colors ${
                  langFilter === tab.id
                    ? "bg-[var(--accent)] text-white"
                    : "text-[var(--ink-2)] hover:text-[var(--ink)]"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Horizontal Incident Selector Strip */}
        <div className="flex flex-nowrap overflow-x-auto no-scrollbar gap-2 pb-0.5">
          {filteredDrills.map((drill) => {
            const isSelected = drill.id === activeDrill.id;
            const isSolved = solvedIds.includes(drill.id);
            return (
              <button
                key={drill.id}
                type="button"
                onClick={() => handleSelectDrill(drill.id)}
                className={`shrink-0 text-left rounded-xl border px-3 py-2 max-w-[235px] transition-all cursor-pointer ${
                  isSelected
                    ? "border-[var(--accent)] bg-[var(--accent-soft)] shadow-xs"
                    : "border-[var(--line-mid)] bg-[var(--surface)] hover:border-[var(--ink-3)]"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[10px] font-extrabold uppercase text-[var(--ink-3)]">
                    {drill.ticketKey} · {drill.language.toUpperCase()}
                  </span>
                  {isSolved ? (
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                  ) : (
                    <span
                      className={`rounded px-1.5 py-0.5 font-mono text-[9px] font-black ${
                        drill.severity === "P0"
                          ? "bg-red-500/15 text-red-600 dark:text-red-400"
                          : "bg-amber-500/15 text-amber-700 dark:text-amber-300"
                      }`}
                    >
                      {drill.severity}
                    </span>
                  )}
                </div>
                <p className="text-[11.5px] font-bold text-[var(--ink)] truncate mt-0.5">
                  {drill.title}
                </p>
              </button>
            );
          })}
        </div>
      </Card>

      {/* Main Split: Left Incident Log & Context | Right Code Fix & Regression Suite */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        <Card className="lg:col-span-5 p-3.5 sm:p-4 space-y-3 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-md bg-red-500/15 border border-red-500/30 px-2 py-0.5 font-mono text-[10px] font-black text-red-600 dark:text-red-400">
              {activeDrill.ticketKey} · {activeDrill.severity}
            </span>
            <span className="rounded-md bg-[var(--paper-2)] border border-[var(--line-mid)] px-2 py-0.5 font-mono text-[10px] font-bold text-[var(--ink-2)]">
              {activeDrill.category}
            </span>
          </div>

          <h3 className="text-sm sm:text-base font-extrabold text-[var(--ink)] leading-snug">
            {activeDrill.title}
          </h3>

          <p className="text-xs text-[var(--ink-2)] leading-relaxed">
            {activeDrill.symptom}
          </p>

          <div className="space-y-1.5">
            <div className="flex items-center gap-1.5 text-[11px] font-extrabold text-[var(--ink)]">
              <Terminal className="h-3.5 w-3.5 text-red-500" />
              Production Error Log
            </div>
            <pre className="rounded-xl border border-[#2E3044] bg-[#141624] p-3 font-mono text-[11px] leading-relaxed text-[#FCA5A5] whitespace-pre-wrap break-words [overflow-wrap:anywhere] overflow-x-hidden">
              {activeDrill.productionLog}
            </pre>
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-1">
            <Button
              type="button"
              size="sm"
              onClick={() => setShowHint((v) => !v)}
            >
              <Lightbulb className="h-3.5 w-3.5" />
              {showHint ? "Hide Root-Cause Hint" : "Show Root-Cause Hint"}
            </Button>
          </div>

          {showHint && (
            <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-[var(--ink)] leading-relaxed space-y-1">
              <p className="font-extrabold flex items-center gap-1.5">
                <AlertTriangle className="h-3.5 w-3.5 text-amber-600" />
                Root-Cause Hint
              </p>
              <p className="text-[var(--ink-2)]">{activeDrill.hint}</p>
            </div>
          )}
        </Card>

        <div className="lg:col-span-7 space-y-3 min-w-0">
          <Card className="p-3 sm:p-4 space-y-3">
            <div className="rounded-[12px] border border-[var(--line-mid)] overflow-hidden">
              <CodeEditorBox
                id="bug-drill-editor"
                value={currentCode}
                language={activeDrill.language}
                title={`${activeDrill.ticketKey} · ${activeDrill.language.toUpperCase()}`}
                rows={10}
                ariaLabel={`Fix code for ${activeDrill.title}`}
                onChange={(next) =>
                  setDrafts((prev) => ({ ...prev, [activeDrill.id]: next }))
                }
                onRun={handleRunRegressionTests}
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                variant="primary"
                disabled={runningTests}
                onClick={handleRunRegressionTests}
                className="flex-1 sm:flex-none"
              >
                {runningTests ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Play className="h-3.5 w-3.5" />
                )}
                {runningTests ? "Running Tests…" : "Run Regression Tests"}
              </Button>
              <Button type="button" onClick={handleReset}>
                <RotateCcw className="h-3.5 w-3.5" />
                Reset Broken Code
              </Button>
            </div>

            {evaluation && (
              <div
                className={`rounded-xl border p-3.5 space-y-2.5 ${
                  evaluation.passedAll
                    ? "border-emerald-500/40 bg-emerald-500/10"
                    : "border-red-500/35 bg-red-500/10"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-extrabold text-[var(--ink)] flex items-center gap-1.5">
                    {evaluation.passedAll ? (
                      <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                    ) : (
                      <XCircle className="h-4 w-4 text-red-600 shrink-0" />
                    )}
                    {evaluation.summary}
                  </p>
                </div>

                <ul className="space-y-1.5">
                  {evaluation.results.map((r) => (
                    <li
                      key={r.name}
                      className="flex items-start gap-2 rounded-lg bg-[var(--surface)]/80 border border-[var(--line-soft)] px-2.5 py-1.5 text-[11.5px]"
                    >
                      {r.passed ? (
                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0 mt-0.5" />
                      ) : (
                        <XCircle className="h-3.5 w-3.5 text-red-600 shrink-0 mt-0.5" />
                      )}
                      <div className="min-w-0">
                        <p className="font-bold text-[var(--ink)]">{r.name}</p>
                        <p className="text-[11px] text-[var(--ink-2)] break-words">{r.detail}</p>
                      </div>
                    </li>
                  ))}
                </ul>

                {evaluation.passedAll && (
                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--line-soft)] pt-2">
                    <p className="text-[11.5px] text-[var(--ink-2)] flex-1 min-w-[200px]">
                      <strong className="text-[var(--ink)]">Post-Mortem Takeaway:</strong>{" "}
                      {activeDrill.rootCauseSummary}
                    </p>
                    <button
                      type="button"
                      onClick={() => void handleShareSolved()}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-[var(--surface)] hover:bg-emerald-500/10 px-2.5 py-1 text-[11px] font-extrabold text-emerald-700 dark:text-emerald-300 cursor-pointer shrink-0"
                    >
                      {sharedOk ? <Check className="h-3.5 w-3.5" /> : <Share2 className="h-3.5 w-3.5" />}
                      {sharedOk ? "Copied!" : "Share Fix"}
                    </button>
                  </div>
                )}
              </div>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}
