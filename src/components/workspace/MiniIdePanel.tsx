"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  CheckCircle2,
  Eye,
  FileCode2,
  GitBranch,
  Play,
  RotateCcw,
  Terminal,
  XCircle,
} from "lucide-react";
import { buildUiPreviewSrcdoc } from "../../domain/browser-runner";
import {
  executeIdeFileInBrowser,
  getStarterIdeFiles,
  runHiddenUnitTestsAsync,
  type IdeFile,
  type TestCaseResult,
} from "../../domain/code-runner";
import type { RoleId } from "../../domain/types";
import { CodeEditorBox } from "../roleloop/CodeEditorBox";

export function MiniIdePanel({
  editorId,
  roleId,
  projectSlug,
  onSyncToSubmission,
  onActiveCodeChange,
  onTestsUpdated,
  disablePaste = false,
  onPasteBlocked,
  compactFileTabs = false,
  taskKey,
}: {
  editorId?: string;
  roleId: RoleId;
  projectSlug: string;
  onSyncToSubmission?: (code: string, prUrl?: string) => void;
  onActiveCodeChange?: (code: string) => void;
  onTestsUpdated?: (allPassed: boolean, summary: string) => void;
  disablePaste?: boolean;
  onPasteBlocked?: () => void;
  compactFileTabs?: boolean;
  taskKey?: string;
}) {
  const draftStorageKey = `roleloop_ide_draft_${roleId}_${projectSlug}${taskKey ? `_${taskKey}` : ""}`;

  const [files, setFiles] = useState<IdeFile[]>(() =>
    getStarterIdeFiles(roleId, projectSlug)
  );
  const [activeFileIdx, setActiveFileIdx] = useState(0);
  const [testResults, setTestResults] = useState<TestCaseResult[] | null>(null);
  const [runOutput, setRunOutput] = useState<{
    ok: boolean;
    label: string;
    text: string;
  } | null>(null);
  const [runningCode, setRunningCode] = useState(false);
  const [previewWidth, setPreviewWidth] = useState<"mobile" | "desktop">("desktop");
  const [showPreview, setShowPreview] = useState(false);
  const [draftSavedAt, setDraftSavedAt] = useState<string | null>(null);
  const [branch, setBranch] = useState("main");
  const [staged, setStaged] = useState(false);
  const [committed, setCommitted] = useState(false);
  const [terminalCmd, setTerminalCmd] = useState("");
  const [terminalLog, setTerminalLog] = useState<string[]>([
    `$ git status`,
    `Zero-install ready · Press Run Code (Ctrl+Enter) or Run Unit Tests anytime.`,
  ]);
  const onActiveCodeChangeRef = useRef(onActiveCodeChange);
  onActiveCodeChangeRef.current = onActiveCodeChange;

  useEffect(() => {
    const starter = getStarterIdeFiles(roleId, projectSlug);
    let restoredFromDraft = false;
    let initialFiles = starter;
    try {
      const saved = localStorage.getItem(draftStorageKey);
      if (saved) {
        const parsed = JSON.parse(saved) as IdeFile[];
        if (Array.isArray(parsed) && parsed.length === starter.length) {
          initialFiles = parsed;
          restoredFromDraft = true;
          setDraftSavedAt("Restored saved draft");
        }
      }
    } catch {
      initialFiles = starter;
    }
    setFiles(initialFiles);
    // Automatically sync restored student drafts into submission state so clicking Submit never sends 0 chars
    if (restoredFromDraft) {
      onActiveCodeChangeRef.current?.(initialFiles[0]?.content ?? "");
    }
    setActiveFileIdx(0);
    setTestResults(null);
    setRunOutput(null);
    setShowPreview(roleId === "frontend" || roleId === "ui_ux");
    setBranch("main");
    setStaged(false);
    setCommitted(false);
  }, [roleId, projectSlug, draftStorageKey]);

  const activeFile = files[activeFileIdx] ?? files[0];
  const canPreviewUi =
    activeFile?.language === "html" || activeFile?.language === "tsx";

  const liveSrcDoc = useMemo(() => {
    if (!canPreviewUi || !activeFile) return "";
    return buildUiPreviewSrcdoc(activeFile.content);
  }, [canPreviewUi, activeFile]);

  function updateActiveContent(next: string) {
    setFiles((prev) => {
      const updated = prev.map((f, idx) =>
        idx === activeFileIdx ? { ...f, content: next } : f
      );
      try {
        localStorage.setItem(draftStorageKey, JSON.stringify(updated));
        setDraftSavedAt("Auto-saved");
      } catch {
        // Ignore storage quota issues
      }
      return updated;
    });
    onActiveCodeChange?.(next);
  }

  function handleResetStarter() {
    const starter = getStarterIdeFiles(roleId, projectSlug);
    setFiles(starter);
    setTestResults(null);
    setRunOutput(null);
    setDraftSavedAt("Reset to starter");
    try {
      localStorage.removeItem(draftStorageKey);
    } catch {
      // Ignore storage errors
    }
  }

  async function handleRunActiveCode() {
    if (!activeFile) return;
    onActiveCodeChangeRef.current?.(activeFile.content);
    setRunningCode(true);
    try {
      if (activeFile.language === "html") {
        setShowPreview(true);
      }
      const res = await executeIdeFileInBrowser(activeFile);
      setRunOutput({ ok: res.ok, label: res.runtimeLabel, text: res.output });
      setTerminalLog((prev) => [
        ...prev,
        `$ run ${activeFile.path} (${res.runtimeLabel})`,
        ...res.output.split("\n").slice(0, 6),
      ]);
    } finally {
      setRunningCode(false);
    }
  }

  async function handleRunTests() {
    const targetFile =
      files.find((f) => f.language === activeFile?.language) ?? files[0];
    if (!targetFile) return;
    setRunningCode(true);
    try {
      const results = await runHiddenUnitTestsAsync(
        roleId,
        targetFile.content,
        targetFile.language
      );
      setTestResults(results);
      const passedCount = results.filter((r) => r.passed).length;
      const summary = `${passedCount}/${results.length} Browser Unit Tests Passed`;
      onTestsUpdated?.(passedCount === results.length, summary);
      setTerminalLog((prev) => [
        ...prev,
        `$ npm test (${targetFile.path})`,
        `Tests: ${passedCount}/${results.length} passed (${
          passedCount === results.length ? "ALL GREEN" : "FIX FAILURES"
        })`,
      ]);
    } finally {
      setRunningCode(false);
    }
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
        `Commands: run | git status | git checkout -b feat/fix | git add . | git commit -m "fix" | npm test | git push | clear`,
      ]);
      return;
    }
    if (lower === "run" || lower.startsWith("python") || lower.startsWith("node")) {
      void handleRunActiveCode();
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
    if (lower === "npm test" || lower === "vitest run" || lower === "pytest") {
      void handleRunTests();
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
        onSyncToSubmission(activeFile?.content ?? files[0]?.content ?? "", prUrl);
      }
      return;
    }

    setTerminalLog((p) => [
      ...p,
      `$ ${raw}`,
      `Unknown command. Type "help" for available Git, Run & Test commands.`,
    ]);
  }

  return (
    <div className="rounded-[var(--r)] overflow-hidden border-2 border-[var(--ink)] bg-[#1E1E1E] text-[#D4D4D4] font-sans shadow-[var(--sh-sm)]">
      {/* VS Code Zero-Install Top Bar */}
      <div className="bg-[#252526] border-b border-[#333] px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <FileCode2 className="h-4 w-4 text-[#3794FF] shrink-0" />
          <span className="font-bold text-white">RoleLoop Zero-Install IDE</span>
          <span className="inline-flex items-center gap-1 rounded bg-[#333] px-2 py-0.5 text-[10px] font-mono text-[#4EC9B0]">
            <GitBranch className="h-3 w-3" />
            {branch}
          </span>
          {draftSavedAt && (
            <span className="text-[10px] font-mono text-[#9CDCFE]">{draftSavedAt}</span>
          )}
        </div>
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            disabled={runningCode}
            onClick={() => void handleRunActiveCode()}
            className="rounded bg-[#2EA043] hover:bg-[#3FB950] disabled:opacity-50 text-white px-2.5 py-1 text-[11px] font-bold inline-flex items-center gap-1"
          >
            <Play className="h-3 w-3" />
            {runningCode ? "Running..." : "Run Code"}
          </button>
          <button
            type="button"
            disabled={runningCode}
            onClick={() => void handleRunTests()}
            className="rounded bg-[#0E639C] hover:bg-[#1177BB] disabled:opacity-50 text-white px-2.5 py-1 text-[11px] font-bold inline-flex items-center gap-1"
          >
            <Play className="h-3 w-3" />
            Run Unit Tests
          </button>
          {canPreviewUi && (
            <button
              type="button"
              onClick={() => setShowPreview((v) => !v)}
              className="rounded bg-[#6E40C9] hover:bg-[#8957E5] text-white px-2.5 py-1 text-[11px] font-bold inline-flex items-center gap-1"
            >
              <Eye className="h-3 w-3" />
              {showPreview ? "Hide Preview" : "Live Preview"}
            </button>
          )}
          <button
            type="button"
            onClick={handleResetStarter}
            title="Reset code to clean starter"
            className="rounded border border-[#444] bg-[#2D2D30] hover:bg-[#3A3A3D] text-[#CCC] px-2 py-1 text-[11px] font-bold inline-flex items-center gap-1"
          >
            <RotateCcw className="h-3 w-3" />
            Reset
          </button>
          {onSyncToSubmission && (
            <button
              type="button"
              onClick={() =>
                onSyncToSubmission(
                  activeFile?.content ?? files[0]?.content ?? "",
                  committed ? `https://github.com/roleloop/${projectSlug}/pull/143` : undefined
                )
              }
              className="rounded bg-[#238636] hover:bg-[#2EA043] text-white px-2.5 py-1 text-[11px] font-bold"
            >
              Use Code in Submission ↓
            </button>
          )}
        </div>
      </div>

      {/* File Tabs + Code Area */}
      <div className={compactFileTabs ? "flex flex-col min-w-0" : "grid grid-cols-1 md:grid-cols-12"}>
        {compactFileTabs ? (
          <>
            <div className="bg-[#252526] border-b border-[#333] px-2.5 py-2 flex flex-wrap items-center gap-1.5 text-xs">
              <span className="text-[10px] uppercase tracking-wider text-[#858585] font-bold mr-1">
                Files ({files.length}):
              </span>
              {files.map((f, idx) => (
                <button
                  key={f.path}
                  type="button"
                  onClick={() => {
                    setActiveFileIdx(idx);
                    setRunOutput(null);
                  }}
                  className={`px-2 py-1 rounded text-[11px] font-mono inline-flex items-center gap-1.5 border ${
                    idx === activeFileIdx
                      ? "bg-[#37373D] border-[#555] text-white font-bold"
                      : "bg-[#1E1E1E] border-[#333] text-[#CCCCCC] hover:bg-[#2A2D2E]"
                  }`}
                >
                  <span className="truncate max-w-[180px]">{f.path.split("/").pop()}</span>
                  <span className="text-[9px] uppercase px-1 rounded bg-[#252526] text-[#9CDCFE] shrink-0">
                    {f.language}
                  </span>
                </button>
              ))}
            </div>
            {testResults && (
              <div className="border-b border-[#333] bg-[#252526] px-2.5 py-2 grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                {testResults.map((tr) => (
                  <div
                    key={tr.name}
                    className="rounded bg-[#1E1E1E] border border-[#333] px-2 py-1.5 text-[11px] space-y-0.5"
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
                    <p className="text-[10px] text-[#9CDCFE] truncate">{tr.detail}</p>
                  </div>
                ))}
              </div>
            )}
          </>
        ) : (
          <div className="md:col-span-4 lg:col-span-3 min-w-0 bg-[#252526] border-b md:border-b-0 md:border-r border-[#333] p-2.5 space-y-1 text-xs">
            <div className="text-[10px] uppercase tracking-wider text-[#858585] font-bold px-1 mb-1">
              Files ({files.length}) · Zero Install
            </div>
            {files.map((f, idx) => (
              <button
                key={f.path}
                type="button"
                onClick={() => {
                  setActiveFileIdx(idx);
                  setRunOutput(null);
                  onActiveCodeChangeRef.current?.(f.content);
                }}
                className={`w-full text-left px-2 py-1.5 rounded text-[11px] font-mono truncate flex items-center justify-between gap-1 ${
                  idx === activeFileIdx
                    ? "bg-[#37373D] text-white font-bold"
                    : "text-[#CCCCCC] hover:bg-[#2A2D2E]"
                }`}
              >
                <span className="truncate">{f.path}</span>
                <span className="text-[9px] uppercase px-1 rounded bg-[#1E1E1E] text-[#9CDCFE] shrink-0">
                  {f.language}
                </span>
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
        )}

        <div className={compactFileTabs ? "min-w-0 flex flex-col" : "md:col-span-8 lg:col-span-9 min-w-0 flex flex-col"}>
          <div className="border-b border-[#333]">
            <CodeEditorBox
              id={editorId}
              rows={10}
              value={activeFile?.content ?? ""}
              onChange={updateActiveContent}
              onRun={() => void handleRunActiveCode()}
              disablePaste={disablePaste}
              onPasteBlocked={onPasteBlocked}
              ariaLabel={`Edit ${activeFile?.path ?? "code"}`}
            />
          </div>

          {runOutput && (
            <div
              className={`border-b border-[#333] px-3 py-2 text-xs font-mono ${
                runOutput.ok ? "bg-[#0D1F17] text-[#6EE7B7]" : "bg-[#2D1215] text-[#FCA5A5]"
              }`}
            >
              <div className="text-[10px] uppercase opacity-80 mb-1">
                Live Output · {runOutput.label} (Ctrl+Enter)
              </div>
              <pre className="whitespace-pre-wrap overflow-x-auto text-[11px]">
                {runOutput.text}
              </pre>
            </div>
          )}

          {showPreview && canPreviewUi && (
            <div className="border-b border-[#333] bg-[#252526] p-2.5 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] font-mono">
                <span className="uppercase font-bold text-[#C9BCF5]">
                  Zero-Install Live UI Preview (Sandboxed)
                </span>
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={() => setPreviewWidth("mobile")}
                    className={`rounded px-2 py-0.5 font-bold ${
                      previewWidth === "mobile"
                        ? "bg-[#3554F5] text-white"
                        : "bg-[#333] text-[#CCC]"
                    }`}
                  >
                    Mobile 360px
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreviewWidth("desktop")}
                    className={`rounded px-2 py-0.5 font-bold ${
                      previewWidth === "desktop"
                        ? "bg-[#3554F5] text-white"
                        : "bg-[#333] text-[#CCC]"
                    }`}
                  >
                    Desktop Full
                  </button>
                </div>
              </div>
              <div className="overflow-x-auto flex justify-center bg-[#181818] rounded border border-[#333] p-2">
                <iframe
                  title="Live Component Preview"
                  sandbox="allow-scripts"
                  srcDoc={liveSrcDoc}
                  className="bg-white rounded border border-[#444] h-48"
                  style={{
                    width: previewWidth === "mobile" ? "320px" : "100%",
                    maxWidth: "100%",
                  }}
                />
              </div>
            </div>
          )}

          {/* Interactive Git & Test Terminal */}
          <div className="bg-[#141414] p-3 space-y-2 text-[11px] font-mono">
            <div className="flex flex-wrap items-center justify-between gap-2 text-[#858585] text-[10px] uppercase">
              <span className="inline-flex items-center gap-1">
                <Terminal className="h-3 w-3" /> Browser Console (Run, Git &amp; Tests)
              </span>
              <div className="flex flex-wrap gap-1.5">
                {[
                  "run",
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
                placeholder='Type "run", "npm test", "git status", or "help"...'
                className="flex-1 bg-transparent text-white focus:outline-none"
              />
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
