"use client";

import React, { useEffect, useState } from "react";
import { CheckCircle2, FileCode2, GitBranch, Play, Terminal, XCircle } from "lucide-react";
import {
  getStarterIdeFiles,
  runHiddenUnitTestsAsync,
  type IdeFile,
  type TestCaseResult,
} from "../../domain/code-runner";
import type { RoleId } from "../../domain/types";

export function MiniIdePanel({
  roleId,
  projectSlug,
  onSyncToSubmission,
}: {
  roleId: RoleId;
  projectSlug: string;
  onSyncToSubmission?: (code: string, prUrl?: string) => void;
}) {
  const [files, setFiles] = useState<IdeFile[]>(() =>
    getStarterIdeFiles(roleId, projectSlug)
  );
  const [activeFileIdx, setActiveFileIdx] = useState(0);
  const [testResults, setTestResults] = useState<TestCaseResult[] | null>(null);
  const [branch, setBranch] = useState("main");
  const [staged, setStaged] = useState(false);
  const [committed, setCommitted] = useState(false);
  const [terminalCmd, setTerminalCmd] = useState("");
  const [terminalLog, setTerminalLog] = useState<string[]>([
    `$ git status`,
    `On branch main — edit files and run "npm test" or "git checkout -b feat/${projectSlug}"`,
  ]);

  useEffect(() => {
    setFiles(getStarterIdeFiles(roleId, projectSlug));
    setActiveFileIdx(0);
    setTestResults(null);
    setBranch("main");
    setStaged(false);
    setCommitted(false);
  }, [roleId, projectSlug]);

  const activeFile = files[activeFileIdx] ?? files[0];

  function updateActiveContent(next: string) {
    setFiles((prev) =>
      prev.map((f, idx) => (idx === activeFileIdx ? { ...f, content: next } : f))
    );
  }

  async function handleRunTests() {
    const results = await runHiddenUnitTestsAsync(roleId, files[0]?.content ?? "");
    setTestResults(results);
    const passedCount = results.filter((r) => r.passed).length;
    setTerminalLog((prev) => [
      ...prev,
      `$ npm test`,
      `Tests: ${passedCount}/${results.length} passed (${
        passedCount === results.length ? "ALL GREEN" : "FIX FAILURES"
      })`,
    ]);
  }

  function runTerminalCommand(e: React.FormEvent) {
    e.preventDefault();
    const raw = terminalCmd.trim();
    if (!raw) return;
    setTerminalCmd("");
    const lower = raw.toLowerCase();

    if (lower === "clear") {
      setTerminalLog([]);
      return;
    }
    if (lower === "help") {
      setTerminalLog((p) => [
        ...p,
        `$ ${raw}`,
        `Commands: git status | git checkout -b feat/fix | git add . | git commit -m "fix" | npm test | git push | clear`,
      ]);
      return;
    }
    if (lower === "git status") {
      setTerminalLog((p) => [
        ...p,
        `$ ${raw}`,
        `On branch ${branch}. ${staged ? "Changes staged for commit." : "Modified: " + (activeFile?.path ?? "file")}`,
      ]);
      return;
    }
    if (lower.startsWith("git checkout -b ")) {
      const nextBranch = raw.slice("git checkout -b ".length).trim() || `feat/${projectSlug}`;
      setBranch(nextBranch);
      setTerminalLog((p) => [...p, `$ ${raw}`, `Switched to a new branch '${nextBranch}'`]);
      return;
    }
    if (lower === "git add .") {
      setStaged(true);
      setTerminalLog((p) => [...p, `$ ${raw}`, `Staged all modified files.`]);
      return;
    }
    if (lower.startsWith("git commit")) {
      if (!staged) {
        setTerminalLog((p) => [...p, `$ ${raw}`, `Nothing staged. Run "git add ." first.`]);
        return;
      }
      setCommitted(true);
      setTerminalLog((p) => [
        ...p,
        `$ ${raw}`,
        `[${branch} a4f92c1] Committed ${files.length} files cleanly.`,
      ]);
      return;
    }
    if (lower === "npm test" || lower === "vitest run") {
      handleRunTests();
      return;
    }
    if (lower === "git push" || lower.startsWith("git push ")) {
      if (!committed) {
        setTerminalLog((p) => [...p, `$ ${raw}`, `Commit changes first ("git add ." then "git commit -m '...'").`]);
        return;
      }
      const prUrl = `https://github.com/roleloop/${projectSlug}/pull/143`;
      setTerminalLog((p) => [
        ...p,
        `$ ${raw}`,
        `remote: Create a pull request for '${branch}' on GitHub:`,
        `remote:   ${prUrl}`,
      ]);
      if (onSyncToSubmission) {
        onSyncToSubmission(files[0]?.content ?? "", prUrl);
      }
      return;
    }

    setTerminalLog((p) => [
      ...p,
      `$ ${raw}`,
      `Unknown command. Type "help" for available Git & Test commands.`,
    ]);
  }

  return (
    <div className="rounded-[var(--r)] overflow-hidden border-2 border-[var(--ink)] bg-[#1E1E1E] text-[#D4D4D4] font-sans shadow-[var(--sh-sm)]">
      {/* VS Code Top Bar */}
      <div className="bg-[#252526] border-b border-[#333] px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2">
          <FileCode2 className="h-4 w-4 text-[#3794FF]" />
          <span className="font-bold text-white">RoleLoop Mini-IDE</span>
          <span className="inline-flex items-center gap-1 rounded bg-[#333] px-2 py-0.5 text-[10px] font-mono text-[#4EC9B0]">
            <GitBranch className="h-3 w-3" />
            {branch}
          </span>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={handleRunTests}
            className="rounded bg-[#0E639C] hover:bg-[#1177BB] text-white px-3 py-1 text-[11px] font-bold inline-flex items-center gap-1"
          >
            <Play className="h-3 w-3" />
            Run Unit Tests
          </button>
          {onSyncToSubmission && (
            <button
              type="button"
              onClick={() =>
                onSyncToSubmission(
                  files[0]?.content ?? "",
                  committed ? `https://github.com/roleloop/${projectSlug}/pull/143` : undefined
                )
              }
              className="rounded bg-[#238636] hover:bg-[#2EA043] text-white px-3 py-1 text-[11px] font-bold"
            >
              Use Code in Submission ↓
            </button>
          )}
        </div>
      </div>

      {/* File Tabs + Code Area */}
      <div className="grid grid-cols-1 md:grid-cols-12">
        <div className="md:col-span-3 min-w-0 bg-[#252526] border-b md:border-b-0 md:border-r border-[#333] p-2.5 space-y-1 text-xs">
          <div className="text-[10px] uppercase tracking-wider text-[#858585] font-bold px-1 mb-1">
            Explorer
          </div>
          {files.map((f, idx) => (
            <button
              key={f.path}
              type="button"
              onClick={() => setActiveFileIdx(idx)}
              className={`w-full text-left px-2 py-1.5 rounded text-[11px] font-mono truncate ${
                idx === activeFileIdx
                  ? "bg-[#37373D] text-white font-bold"
                  : "text-[#CCCCCC] hover:bg-[#2A2D2E]"
              }`}
            >
              {f.path}
            </button>
          ))}

          {testResults && (
            <div className="pt-3 border-t border-[#333] space-y-1.5">
              <div className="text-[10px] uppercase tracking-wider text-[#858585] font-bold px-1">
                Hidden Test Cases
              </div>
              {testResults.map((tr) => (
                <div
                  key={tr.name}
                  className="rounded bg-[#1E1E1E] border border-[#333] p-2 text-[11px] space-y-0.5"
                >
                  <div className="flex items-center gap-1.5 font-bold">
                    {tr.passed ? (
                      <CheckCircle2 className="h-3.5 w-3.5 text-[#4EC9B0] shrink-0" />
                    ) : (
                      <XCircle className="h-3.5 w-3.5 text-[#F48771] shrink-0" />
                    )}
                    <span className={tr.passed ? "text-[#4EC9B0]" : "text-[#F48771]"}>
                      {tr.name}
                    </span>
                  </div>
                  <p className="text-[10px] text-[#9CDCFE]">{tr.detail}</p>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="md:col-span-9 min-w-0 flex flex-col">
          <textarea
            rows={8}
            value={activeFile?.content ?? ""}
            onChange={(e) => updateActiveContent(e.target.value)}
            spellCheck={false}
            className="w-full bg-[#1E1E1E] text-[#D4D4D4] p-3 text-xs font-mono focus:outline-none border-b border-[#333]"
          />

          {/* Interactive Git & Test Terminal */}
          <div className="bg-[#141414] p-3 space-y-2 text-[11px] font-mono">
            <div className="flex flex-wrap items-center justify-between gap-2 text-[#858585] text-[10px] uppercase">
              <span className="inline-flex items-center gap-1">
                <Terminal className="h-3 w-3" /> Integrated Terminal (Git &amp; Tests)
              </span>
              <div className="flex flex-wrap gap-1.5">
                {[
                  `git checkout -b feat/${projectSlug}`,
                  "git add .",
                  'git commit -m "fix"',
                  "npm test",
                  "git push",
                ].map((quick) => (
                  <button
                    key={quick}
                    type="button"
                    onClick={() => setTerminalCmd(quick)}
                    className="rounded bg-[#252526] hover:bg-[#333] px-1.5 py-0.5 text-[10px] text-[#9CDCFE]"
                  >
                    {quick.split(" ").slice(0, 2).join(" ")}
                  </button>
                ))}
              </div>
            </div>
            <div className="max-h-24 overflow-y-auto space-y-0.5 text-[#CCCCCC]">
              {terminalLog.map((line, i) => (
                <p key={i} className={line.startsWith("$") ? "text-[#4EC9B0]" : ""}>
                  {line}
                </p>
              ))}
            </div>
            <form onSubmit={runTerminalCommand} className="flex gap-2">
              <span className="text-[#4EC9B0] font-bold">$</span>
              <input
                value={terminalCmd}
                onChange={(e) => setTerminalCmd(e.target.value)}
                placeholder='Type "npm test" or "git status" or "help"...'
                className="flex-1 bg-transparent text-white focus:outline-none"
              />
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
