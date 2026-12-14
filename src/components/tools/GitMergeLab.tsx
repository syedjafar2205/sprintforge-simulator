"use client";

import React, { useState } from "react";
import { CheckCircle2, GitMerge, Terminal } from "lucide-react";
import { CodeEditorBox } from "../roleloop/CodeEditorBox";
import {
  createInitialGitSession,
  GIT_MERGE_SCENARIOS,
  runGitCommand,
  verifyConflictFreeContent,
  type GitSandboxSession,
} from "../../domain/git-sandbox";

export function GitMergeLab({
  gitMergeSolvedIds,
  onMarkSolved,
}: {
  gitMergeSolvedIds: string[];
  onMarkSolved: (scenarioId: string) => void;
}) {
  const [scenarioId, setScenarioId] = useState(GIT_MERGE_SCENARIOS[0].id);
  const [sessionsByScenario, setSessionsByScenario] = useState<
    Record<string, GitSandboxSession>
  >(() => ({
    [GIT_MERGE_SCENARIOS[0].id]: createInitialGitSession(GIT_MERGE_SCENARIOS[0].id),
  }));
  const [cmdInput, setCmdInput] = useState("");
  const [logsByScenario, setLogsByScenario] = useState<
    Record<string, Array<{ cmd: string; out: string }>>
  >({});

  const scenario =
    GIT_MERGE_SCENARIOS.find((s) => s.id === scenarioId) ?? GIT_MERGE_SCENARIOS[0];
  const session =
    sessionsByScenario[scenario.id] ?? createInitialGitSession(scenario.id);
  const logs = logsByScenario[scenario.id] ?? [];
  const conflictCheck = verifyConflictFreeContent(scenario, session.fileContent);
  const isSolved = gitMergeSolvedIds.includes(scenario.id) || session.pushed;

  function updateSession(next: GitSandboxSession) {
    setSessionsByScenario((prev) => ({ ...prev, [scenario.id]: next }));
  }

  function execCommand(raw: string) {
    const trimmed = raw.trim();
    if (!trimmed) return;
    if (trimmed === "clear") {
      setLogsByScenario((prev) => ({ ...prev, [scenario.id]: [] }));
      setCmdInput("");
      return;
    }
    const res = runGitCommand(session, trimmed);
    updateSession(res.next);
    setLogsByScenario((prev) => ({
      ...prev,
      [scenario.id]: [...(prev[scenario.id] ?? []), { cmd: trimmed, out: res.output }].slice(-12),
    }));
    setCmdInput("");
    if (res.solvedNow) {
      onMarkSolved(scenario.id);
    }
  }

  const quickCommands = [
    `git checkout -b ${scenario.targetBranch}`,
    "git merge main",
    "git status",
    "git add .",
    'git commit -m "fix: resolve conflict"',
    `git push origin ${scenario.targetBranch}`,
  ];

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded border border-[#30363D] bg-[#161B22] p-3">
        <div className="space-y-0.5 min-w-0">
          <p className="text-xs font-extrabold text-[#58A6FF] flex items-center gap-1.5">
            <GitMerge className="h-4 w-4 shrink-0" />
            Interactive Git Branching &amp; Merge-Conflict Sandbox
          </p>
          <p className="text-[11px] text-[#8B949E]">
            Practice branching off <code>main</code>, running <code>git merge main</code>, deleting{" "}
            <code>&lt;&lt;&lt;&lt;&lt;&lt;&lt; HEAD</code> markers, staging, committing, and pushing safely.
          </p>
        </div>
        <span
          className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold shrink-0 ${
            isSolved ? "bg-[#238636] text-white" : "bg-[#1F6FEB] text-white"
          }`}
        >
          {isSolved
            ? "Scenario Pushed ✓"
            : `${gitMergeSolvedIds.length}/${GIT_MERGE_SCENARIOS.length} Scenarios Complete`}
        </span>
      </div>

      {/* Scenario Switcher */}
      <div className="flex flex-wrap gap-1.5">
        {GIT_MERGE_SCENARIOS.map((sc) => {
          const solved = gitMergeSolvedIds.includes(sc.id);
          const active = sc.id === scenario.id;
          return (
            <button
              key={sc.id}
              type="button"
              onClick={() => setScenarioId(sc.id)}
              className={`rounded border px-2.5 py-1.5 text-[11px] font-bold transition-colors ${
                active
                  ? "border-[#58A6FF] bg-[#1F6FEB]/25 text-white"
                  : "border-[#30363D] bg-[#161B22] text-[#C9D1D9] hover:border-[#8B949E]"
              }`}
            >
              {solved ? "✓ " : ""}
              {sc.title}
            </button>
          );
        })}
      </div>

      <div className="rounded border border-[#30363D] bg-[#161B22] p-3 text-[11px] text-[#C9D1D9] space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-bold text-white">{scenario.title}</span>
          <span className="rounded bg-[#21262D] border border-[#30363D] px-2 py-0.5 text-[10px] font-mono text-[#58A6FF]">
            HEAD -&gt; {session.currentBranch}
          </span>
        </div>
        <p className="text-[#8B949E]">{scenario.storySummary}</p>

        {/* Visual Branch Commit Graph */}
        <div className="rounded border border-[#21262D] bg-[#0D1117] px-3 py-2 space-y-1.5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[10px]">
            <span className="font-bold uppercase tracking-wider text-[#8B949E]">
              Live Branch &amp; Commit Graph
            </span>
            <span className="text-[#8B949E]">
              Branches: <strong className="text-[#E6EDF3]">{session.branches.join(", ")}</strong> ·{" "}
              {session.commits.length} commit{session.commits.length === 1 ? "" : "s"}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {session.commits.map((c, i) => (
              <React.Fragment key={`${c.sha}-${i}`}>
                {i > 0 && <span className="text-[#484F58] font-mono">-&gt;</span>}
                <button
                  type="button"
                  onClick={() => setCmdInput(`git cherry-pick ${c.sha}`)}
                  title={`Click to populate git cherry-pick ${c.sha}`}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 font-mono text-[10px] ${
                    c.branch === session.currentBranch
                      ? "border-[#58A6FF] bg-[#1F6FEB]/20 text-[#E6EDF3]"
                      : "border-[#30363D] bg-[#161B22] text-[#8B949E]"
                  }`}
                >
                  <span className="h-2 w-2 rounded-full bg-[#3FB950]" />
                  <span>{c.sha}</span>
                  <span className="text-[#58A6FF]">({c.branch})</span>
                </button>
              </React.Fragment>
            ))}
            {session.pushed && (
              <span className="rounded-full bg-[#238636] px-2 py-0.5 text-[10px] font-bold text-white">
                origin/{session.currentBranch} ✓
              </span>
            )}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-stretch">
        {/* Left: Virtual Git Terminal */}
        <div className="lg:col-span-6 rounded border border-[#30363D] bg-[#0D1117] overflow-hidden flex flex-col">
          <div className="bg-[#161B22] px-3 py-2 border-b border-[#30363D] flex items-center justify-between text-[11px] font-mono">
            <span className="flex items-center gap-1.5 text-[#E6EDF3] font-bold">
              <Terminal className="h-3.5 w-3.5 text-[#3FB950]" />
              git-bash ({session.currentBranch})
            </span>
            <button
              type="button"
              onClick={() => {
                updateSession(createInitialGitSession(scenario.id));
                setLogsByScenario((prev) => ({ ...prev, [scenario.id]: [] }));
              }}
              className="text-[10px] text-[#8B949E] hover:text-white underline"
            >
              Reset Repo
            </button>
          </div>

          <div className="p-2.5 border-b border-[#21262D] bg-[#161B22]/60 flex flex-wrap gap-1.5">
            {quickCommands.map((qc) => (
              <button
                key={qc}
                type="button"
                onClick={() => execCommand(qc)}
                className="rounded border border-[#30363D] bg-[#21262D] hover:border-[#58A6FF] px-2 py-0.5 text-[10px] font-mono text-[#C9D1D9]"
              >
                $ {qc}
              </button>
            ))}
            {["git rebase main", "git cherry-pick a1b2c3d", "git log --oneline", "git status"].map(
              (extraCmd) => (
                <button
                  key={extraCmd}
                  type="button"
                  onClick={() => execCommand(extraCmd)}
                  className="rounded border border-[#30363D] bg-[#0D1117] hover:border-[#3FB950] px-2 py-0.5 text-[10px] font-mono text-[#8B949E] hover:text-white"
                >
                  $ {extraCmd}
                </button>
              )
            )}
          </div>

          <div className="p-3 min-h-[210px] max-h-[300px] overflow-y-auto font-mono text-[11px] space-y-2 flex-1">
            {logs.length === 0 && (
              <p className="text-[#8B949E]">
                Click a starter command above or type <code>help</code> to begin.
              </p>
            )}
            {logs.map((entry, idx) => (
              <div key={idx} className="space-y-0.5">
                <p className="text-[#58A6FF]">$ {entry.cmd}</p>
                <pre className="whitespace-pre-wrap text-[#C9D1D9] font-mono text-[11px] leading-snug">
                  {entry.out}
                </pre>
              </div>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              execCommand(cmdInput);
            }}
            className="border-t border-[#30363D] bg-[#161B22] p-2 flex gap-2"
          >
            <input
              value={cmdInput}
              onChange={(e) => setCmdInput(e.target.value)}
              placeholder={`Type git command (e.g. git checkout -b ${scenario.targetBranch})`}
              aria-label="Git terminal command"
              className="flex-1 min-w-0 rounded border border-[#30363D] bg-[#0D1117] px-2.5 py-1.5 font-mono text-[11px] text-white"
            />
            <button
              type="submit"
              className="rounded bg-[#238636] text-white px-3 py-1.5 font-bold text-[11px] shrink-0"
            >
              Run
            </button>
          </form>
        </div>

        {/* Right: Conflict Resolution Editor */}
        <div className="lg:col-span-6 rounded border border-[#30363D] bg-[#0D1117] overflow-hidden">
          <div className="bg-[#161B22] px-3 py-2 border-b border-[#30363D] flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono">
            <span className="truncate">{scenario.conflictFilePath}</span>
            <span
              className={`inline-flex items-center gap-1 rounded px-2 py-0.5 text-[10px] font-sans font-bold ${
                conflictCheck.ok
                  ? "bg-[#238636] text-white"
                  : "bg-[#F85149]/25 text-[#FFA198]"
              }`}
            >
              {conflictCheck.ok && <CheckCircle2 className="h-3 w-3" />}
              {conflictCheck.ok ? "Conflict Resolved" : "Conflict Active"}
            </span>
          </div>
          <div className="p-2.5 space-y-2">
            <div className="rounded border border-[#30363D] overflow-hidden">
              <CodeEditorBox
                rows={11}
                showWindowChrome={false}
                value={session.fileContent}
                onChange={(next) => updateSession({ ...session, fileContent: next })}
                ariaLabel="Merge conflict file editor"
              />
            </div>
            <p className="text-[11px] text-[#8B949E]">
              <strong className="text-[#E6EDF3]">Hint:</strong> {scenario.resolutionHint}
            </p>
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
              <span className={conflictCheck.ok ? "text-[#3FB950] font-bold" : "text-[#F78166]"}>
                {conflictCheck.reason}
              </span>
              {conflictCheck.ok && !session.pushed && (
                <button
                  type="button"
                  onClick={() => {
                    execCommand("git add .");
                  }}
                  className="rounded bg-[#1F6FEB] text-white px-2.5 py-1 font-bold text-[11px]"
                >
                  Stage Clean File (`git add .`)
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
