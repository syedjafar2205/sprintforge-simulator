"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Download,
  ExternalLink,
  Eye,
  FileCode2,
  Folder,
  FolderOpen,
  GitBranch,
  HardDrive,
  Play,
  RotateCcw,
  ShieldCheck,
  Sparkles,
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
import {
  buildGitHubCodespacesUrl,
  createProcessAuditEntry,
  getProjectWorkspaceFiles,
} from "../../domain/process-tracker";
import { analyzeCodeQuality } from "../../domain/quality-gate";
import type {
  IdeFileLanguage,
  ProcessAuditEntry,
  ProjectRepoFile,
  QualityGateReport,
  RoleId,
} from "../../domain/types";
import {
  downloadWorkspaceAsZip,
  loadIdeDraftOffline,
  saveIdeDraftOffline,
} from "../../lib/ide-storage";
import { CodeEditorBox } from "../roleloop/CodeEditorBox";
import { MonacoCodeEditor } from "../roleloop/MonacoCodeEditor";

function toExecutableIdeFile(f: ProjectRepoFile): IdeFile {
  const mappedLang: IdeFile["language"] =
    f.language === "sql" ||
    f.language === "tsx" ||
    f.language === "python" ||
    f.language === "html"
      ? f.language
      : "ts";
  return {
    path: f.path,
    language: mappedLang,
    content: f.content,
  };
}

function getDefaultActiveFileIndex(
  files: ProjectRepoFile[],
  roleId: RoleId
): number {
  const preferredIdx = files.findIndex((f) => {
    if (roleId === "data_eng") return f.path.startsWith("db/");
    if (roleId === "frontend" || roleId === "ui_ux") {
      return f.path.startsWith("frontend/") && f.language === "tsx";
    }
    if (roleId === "auto_qa" || roleId === "manual_qa") {
      return f.path.startsWith("tests/");
    }
    return f.path.startsWith("backend/") || f.path.startsWith("src/");
  });
  return preferredIdx >= 0 ? preferredIdx : 0;
}

function renderSimpleMarkdown(md: string): React.ReactNode {
  return md.split(/\r?\n/).map((line, i) => {
    const trimmed = line.trim();
    if (!trimmed) return <div key={i} className="h-2" />;
    if (trimmed.startsWith("# ")) {
      return (
        <h2 key={i} className="text-base font-black text-white border-b border-[#333] pb-1 mt-1">
          {trimmed.slice(2)}
        </h2>
      );
    }
    if (trimmed.startsWith("## ")) {
      return (
        <h3 key={i} className="text-xs font-extrabold uppercase tracking-wider text-[#9CDCFE] mt-2">
          {trimmed.slice(3)}
        </h3>
      );
    }
    if (trimmed.startsWith("- ")) {
      return (
        <p key={i} className="text-xs text-[#D4D4D4] pl-3">
          • {trimmed.slice(2).replace(/\*\*/g, "")}
        </p>
      );
    }
    return (
      <p key={i} className="text-xs text-[#D4D4D4]">
        {trimmed.replace(/\*\*/g, "")}
      </p>
    );
  });
}

export function MiniIdePanel({
  editorId,
  roleId,
  projectSlug,
  projectNumber = 1,
  sprintNumber = 1,
  projectName = "Company Sprint Project",
  initialSavedFiles,
  onSyncToSubmission,
  onActiveCodeChange,
  onTestsUpdated,
  onQualityUpdated,
  onSnapshotPersist,
  onOpenQualityTab,
  disablePaste = false,
  onPasteBlocked,
  compactFileTabs = false,
  taskKey,
  useMonacoByDefault = false,
}: {
  editorId?: string;
  roleId: RoleId;
  projectSlug: string;
  projectNumber?: number;
  sprintNumber?: number;
  projectName?: string;
  initialSavedFiles?: ProjectRepoFile[];
  onSyncToSubmission?: (code: string, prUrl?: string) => void;
  onActiveCodeChange?: (code: string) => void;
  onTestsUpdated?: (allPassed: boolean, summary: string) => void;
  onQualityUpdated?: (
    report: QualityGateReport,
    files: ProjectRepoFile[],
    auditLog: ProcessAuditEntry[]
  ) => void;
  onSnapshotPersist?: (payload: {
    files: ProjectRepoFile[];
    qualityReport: QualityGateReport;
    auditLog: ProcessAuditEntry[];
  }) => void;
  onOpenQualityTab?: () => void;
  disablePaste?: boolean;
  onPasteBlocked?: () => void;
  compactFileTabs?: boolean;
  taskKey?: string;
  useMonacoByDefault?: boolean;
}) {
  const draftStorageKey = `roleloop_ide_draft_${roleId}_${projectSlug}${taskKey ? `_${taskKey}` : ""}`;

  const starterRepoFiles = useMemo(() => {
    const repo = getProjectWorkspaceFiles({
      projectNumber,
      sprintNumber,
      roleId,
      projectSlug,
      projectName,
      savedFiles: initialSavedFiles,
    });
    // Ensure primary role starter files keep exact executable templates first when role has specific files
    const roleStarter = getStarterIdeFiles(roleId, projectSlug);
    if (roleStarter.length > 0 && (!initialSavedFiles || initialSavedFiles.length === 0)) {
      const mergedPaths = new Set(repo.map((r) => r.path));
      const extras: ProjectRepoFile[] = roleStarter
        .filter((s) => !mergedPaths.has(s.path))
        .map((s) => ({
          path: s.path,
          language: s.language as IdeFileLanguage,
          content: s.content,
          folder: s.path.includes("/") ? s.path.split("/")[0] : "root",
        }));
      return [...extras, ...repo];
    }
    return repo;
  }, [projectNumber, sprintNumber, roleId, projectSlug, projectName, initialSavedFiles]);

  const [files, setFiles] = useState<ProjectRepoFile[]>(starterRepoFiles);
  const [activeFileIdx, setActiveFileIdx] = useState(() =>
    getDefaultActiveFileIndex(starterRepoFiles, roleId)
  );
  const [showExplorerDrawer, setShowExplorerDrawer] = useState(!compactFileTabs);
  const [openFolders, setOpenFolders] = useState<Record<string, boolean>>({
    root: true,
    frontend: true,
    backend: true,
    db: true,
    tests: true,
    ".devcontainer": true,
    src: true,
    services: true,
    preview: true,
  });
  const [readmePreviewMode, setReadmePreviewMode] = useState(true);
  const [useMonaco, setUseMonaco] = useState(useMonacoByDefault);
  const [testResults, setTestResults] = useState<TestCaseResult[] | null>(null);
  const [runOutput, setRunOutput] = useState<{
    ok: boolean;
    label: string;
    text: string;
  } | null>(null);
  const [runningCode, setRunningCode] = useState(false);
  const [previewWidth, setPreviewWidth] = useState<"mobile" | "desktop">("desktop");
  const [showPreview, setShowPreview] = useState(
    roleId === "frontend" || roleId === "ui_ux"
  );
  const [bottomTab, setBottomTab] = useState<
    "terminal" | "problems" | "output" | "quality"
  >("terminal");
  const [offlineStatus, setOfflineStatus] = useState<string>("IndexedDB Ready");
  const [branch, setBranch] = useState("main");
  const [staged, setStaged] = useState(false);
  const [committed, setCommitted] = useState(false);
  const [auditLog, setAuditLog] = useState<ProcessAuditEntry[]>([]);
  const [terminalCmd, setTerminalCmd] = useState("");
  const [terminalLog, setTerminalLog] = useState<string[]>([
    `$ git status`,
    `RoleLoop VS Code Studio ready · Auto-saving to IndexedDB (<1ms offline) · Run Code (Ctrl+Enter) or Run Unit Tests.`,
  ]);

  const onActiveCodeChangeRef = useRef(onActiveCodeChange);
  onActiveCodeChangeRef.current = onActiveCodeChange;
  const onQualityUpdatedRef = useRef(onQualityUpdated);
  onQualityUpdatedRef.current = onQualityUpdated;
  const previousIssueCountRef = useRef<number | undefined>(undefined);

  useEffect(() => {
    setShowExplorerDrawer(!compactFileTabs);
  }, [compactFileTabs]);

  useEffect(() => {
    let active = true;
    const starter = starterRepoFiles;
    setFiles(starter);
    setActiveFileIdx(getDefaultActiveFileIndex(starter, roleId));
    setTestResults(null);
    setRunOutput(null);
    setShowPreview(roleId === "frontend" || roleId === "ui_ux");
    setBranch("main");
    setStaged(false);
    setCommitted(false);

    void loadIdeDraftOffline(draftStorageKey).then((saved) => {
      if (!active || !saved || !Array.isArray(saved.files) || saved.files.length === 0) {
        return;
      }
      setFiles(saved.files);
      const defIdx = getDefaultActiveFileIndex(saved.files, roleId);
      setActiveFileIdx(defIdx);
      setOfflineStatus("Restored IndexedDB draft");
      if (saved.auditLog) setAuditLog(saved.auditLog);
      onActiveCodeChangeRef.current?.(saved.files[defIdx]?.content ?? "");
    });

    return () => {
      active = false;
    };
  }, [roleId, projectSlug, draftStorageKey, starterRepoFiles]);

  const activeFile = files[activeFileIdx] ?? files[0];
  const canPreviewUi =
    activeFile?.language === "html" || activeFile?.language === "tsx";

  const liveQualityReport = useMemo(() => {
    const report = analyzeCodeQuality(files, {
      testResults,
      previousIssueCount: previousIssueCountRef.current,
    });
    previousIssueCountRef.current = report.issues.length;
    return report;
  }, [files, testResults]);

  useEffect(() => {
    onQualityUpdatedRef.current?.(liveQualityReport, files, auditLog);
  }, [liveQualityReport, files, auditLog]);

  const activeFileIssues = useMemo(
    () =>
      liveQualityReport.issues.filter(
        (issue) => issue.filePath === activeFile?.path
      ),
    [liveQualityReport.issues, activeFile?.path]
  );

  const groupedFolders = useMemo(() => {
    const groups = new Map<string, Array<{ file: ProjectRepoFile; index: number }>>();
    files.forEach((file, index) => {
      const folder = file.path.includes("/") ? file.path.split("/")[0] : "root";
      const list = groups.get(folder) ?? [];
      list.push({ file, index });
      groups.set(folder, list);
    });
    return Array.from(groups.entries());
  }, [files]);

  const liveSrcDoc = useMemo(() => {
    if (!canPreviewUi || !activeFile) return "";
    return buildUiPreviewSrcdoc(activeFile.content);
  }, [canPreviewUi, activeFile]);

  function pushAudit(
    stage: ProcessAuditEntry["stage"],
    action: string,
    summary: string,
    badge?: string
  ): ProcessAuditEntry[] {
    const entry = createProcessAuditEntry(stage, action, "You", summary, badge);
    let nextList: ProcessAuditEntry[] = [];
    setAuditLog((prev) => {
      nextList = [entry, ...prev].slice(0, 30);
      return nextList;
    });
    return nextList;
  }

  function updateActiveContent(next: string) {
    const targetPath = activeFile?.path ?? "file";
    setFiles((prev) => {
      const updated = prev.map((f, idx) =>
        idx === activeFileIdx
          ? { ...f, content: next, updatedAt: new Date().toISOString() }
          : f
      );
      void saveIdeDraftOffline(draftStorageKey, {
        files: updated,
        qualityReport: liveQualityReport,
        auditLog,
      }).then((res) => {
        setOfflineStatus(`Saved Offline (${res.latencyMs}ms)`);
      });
      return updated;
    });
    onActiveCodeChange?.(next);
    if (next.length > 0 && auditLog.length === 0) {
      pushAudit("implement", "Edited Code", `Updated ${targetPath}`, "IndexedDB");
    }
  }

  function handleResetStarter() {
    setFiles(starterRepoFiles);
    setActiveFileIdx(getDefaultActiveFileIndex(starterRepoFiles, roleId));
    setTestResults(null);
    setRunOutput(null);
    setOfflineStatus("Reset to clean starter");
    void saveIdeDraftOffline(draftStorageKey, {
      files: starterRepoFiles,
      auditLog: [],
    });
  }

  async function handleRunActiveCode() {
    if (!activeFile) return;
    onActiveCodeChangeRef.current?.(activeFile.content);
    setRunningCode(true);
    try {
      if (activeFile.language === "html" || activeFile.language === "tsx") {
        setShowPreview(true);
      }
      const res = await executeIdeFileInBrowser(toExecutableIdeFile(activeFile));
      setRunOutput({ ok: res.ok, label: res.runtimeLabel, text: res.output });
      setBottomTab("output");
      setTerminalLog((prev) => [
        ...prev,
        `$ run ${activeFile.path} (${res.runtimeLabel})`,
        ...res.output.split("\n").slice(0, 6),
      ]);
      const nextLogs = pushAudit(
        "implement",
        "Ran Code",
        `${activeFile.path} via ${res.runtimeLabel}`,
        res.ok ? "OK" : "Error"
      );
      onSnapshotPersist?.({
        files,
        qualityReport: liveQualityReport,
        auditLog: nextLogs,
      });
    } finally {
      setRunningCode(false);
    }
  }

  async function handleRunTests() {
    const targetFile =
      files.find((f) => f.path === activeFile?.path) ??
      files.find((f) => f.language === "ts" || f.language === "sql") ??
      files[0];
    if (!targetFile) return;
    setRunningCode(true);
    try {
      const execTarget = toExecutableIdeFile(targetFile);
      const results = await runHiddenUnitTestsAsync(
        roleId,
        execTarget.content,
        execTarget.language
      );
      setTestResults(results);
      const passedCount = results.filter((r) => r.passed).length;
      const summary = `${passedCount}/${results.length} Browser Unit Tests Passed`;
      onTestsUpdated?.(passedCount === results.length, summary);
      const updatedReport = analyzeCodeQuality(files, {
        testResults: results,
        previousIssueCount: previousIssueCountRef.current,
      });
      const nextLogs = pushAudit(
        "test_review",
        "Unit Tests Executed",
        `${summary} · Quality Gate: ${updatedReport.status} (${updatedReport.coveragePct}%)`,
        passedCount === results.length ? "ALL PASS" : "CHECK"
      );
      setBottomTab("quality");
      setTerminalLog((prev) => [
        ...prev,
        `$ npm test (${targetFile.path})`,
        `Tests: ${passedCount}/${results.length} passed | Quality Gate: ${updatedReport.status} (${updatedReport.coveragePct}% Coverage)`,
      ]);
      onSnapshotPersist?.({
        files,
        qualityReport: updatedReport,
        auditLog: nextLogs,
      });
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
        `Commands: run | npm test | sonar | git status | git checkout -b feat/fix | git add . | git commit -m "fix" | git push | clear`,
      ]);
      return;
    }
    if (lower === "sonar" || lower === "lint") {
      setBottomTab("problems");
      setTerminalLog((p) => [
        ...p,
        `$ ${raw}`,
        `Quality Gate: ${liveQualityReport.status} | Security: ${liveQualityReport.securityIssues} (${liveQualityReport.securityGrade}) | Bugs: ${liveQualityReport.reliabilityBugs} | Duplication: ${liveQualityReport.duplicationPct}%`,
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
      const nextBranch =
        raw.slice("git checkout -b ".length).trim() || `feat/${projectSlug}`;
      setBranch(nextBranch);
      setTerminalLog((p) => [...p, `$ ${raw}`, `Switched to a new branch '${nextBranch}'`]);
      return;
    }
    if (lower === "git add .") {
      setStaged(true);
      setTerminalLog((p) => [...p, `$ ${raw}`, `Staged all ${files.length} workspace files.`]);
      return;
    }
    if (lower.startsWith("git commit")) {
      if (!staged) {
        setTerminalLog((p) => [...p, `$ ${raw}`, `Nothing staged. Run "git add ." first.`]);
        return;
      }
      setCommitted(true);
      pushAudit("test_review", "Git Commit", `Committed ${files.length} files on ${branch}`, branch);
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
        setTerminalLog((p) => [
          ...p,
          `$ ${raw}`,
          `Commit changes first ("git add ." then "git commit -m '...'").`,
        ]);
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
      `Unknown command. Type "help" for available Git, Sonar, Run & Test commands.`,
    ]);
  }

  return (
    <div className="rounded-[var(--r)] overflow-hidden border-2 border-[var(--ink)] bg-[#1E1E1E] text-[#D4D4D4] font-sans shadow-[var(--sh-sm)]">
      {/* VS Code Zero-Install Top Studio Bar */}
      <div className="bg-[#252526] border-b border-[#333] px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <FileCode2 className="h-4 w-4 text-[#3794FF] shrink-0" />
          <span className="font-bold text-white whitespace-nowrap">
            RoleLoop VS Code Studio
          </span>
          <span className="inline-flex items-center gap-1 rounded bg-[#333] px-2 py-0.5 text-[10px] font-mono text-[#4EC9B0]">
            <GitBranch className="h-3 w-3" />
            {branch}
          </span>
          <span className="hidden sm:inline-flex items-center gap-1 text-[10px] font-mono text-[#9CDCFE]">
            <HardDrive className="h-3 w-3" />
            {offlineStatus}
          </span>
          <button
            type="button"
            onClick={() => (onOpenQualityTab ? onOpenQualityTab() : setBottomTab("quality"))}
            className={`inline-flex items-center gap-1 rounded px-2 py-0.5 text-[10px] font-bold whitespace-nowrap ${
              liveQualityReport.status === "Passed"
                ? "bg-[#1B3A24] text-[#6EE7B7] border border-[#2EA043]"
                : "bg-[#3C1B1E] text-[#FCA5A5] border border-[#F48771]"
            }`}
          >
            <ShieldCheck className="h-3 w-3" />
            Quality: {liveQualityReport.status} ({liveQualityReport.securityGrade})
          </button>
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
            onClick={() => setUseMonaco((v) => !v)}
            title="Switch between Fast Text Editor and Full VS Code Monaco IntelliSense"
            className={`rounded border px-2 py-1 text-[11px] font-bold inline-flex items-center gap-1 ${
              useMonaco
                ? "border-[#3794FF] bg-[#094771] text-white"
                : "border-[#444] bg-[#2D2D30] text-[#CCC] hover:bg-[#3A3A3D]"
            }`}
          >
            <Sparkles className="h-3 w-3" />
            {useMonaco ? "Monaco On" : "VS Code Monaco"}
          </button>
          <button
            type="button"
            onClick={() => void downloadWorkspaceAsZip(`roleloop-${projectSlug}.zip`, files)}
            className="rounded border border-[#444] bg-[#2D2D30] hover:bg-[#3A3A3D] text-[#CCC] px-2 py-1 text-[11px] font-bold inline-flex items-center gap-1"
            title="Download full multi-file project + .devcontainer.json as ZIP"
          >
            <Download className="h-3 w-3" />
            .ZIP
          </button>
          <a
            href={buildGitHubCodespacesUrl(projectSlug)}
            target="_blank"
            rel="noopener noreferrer"
            className="hidden sm:inline-flex items-center gap-1 rounded border border-[#444] bg-[#2D2D30] hover:bg-[#3A3A3D] text-[#CCC] px-2 py-1 text-[11px] font-bold no-underline"
            title="Open heavy project in GitHub Codespaces (Free student quota)"
          >
            <ExternalLink className="h-3 w-3" />
            Codespaces
          </a>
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

      {/* Main Split Body: Explorer + Tabs + Editor (+ Simple Browser Split) */}
      <div className={compactFileTabs ? "flex flex-col min-w-0" : "grid grid-cols-1 md:grid-cols-12"}>
        {/* Folder Explorer (Full mode or toggled open cleanly) */}
        {(!compactFileTabs || showExplorerDrawer) && (
          <div className="md:col-span-4 lg:col-span-3 min-w-0 bg-[#252526] border-b md:border-b-0 md:border-r border-[#333] p-2.5 space-y-2 text-xs">
            <div className="flex items-center justify-between text-[10px] uppercase tracking-wider text-[#858585] font-bold px-1">
              <span>Explorer ({files.length} Files)</span>
              <span>₹0 WASM</span>
            </div>

            <div className="space-y-1">
              {groupedFolders.map(([folderName, entries]) => {
                const isOpen = openFolders[folderName] ?? true;
                return (
                  <div key={folderName} className="space-y-0.5">
                    <button
                      type="button"
                      onClick={() =>
                        setOpenFolders((prev) => ({
                          ...prev,
                          [folderName]: !isOpen,
                        }))
                      }
                      className="w-full flex items-center gap-1 px-1 py-1 text-[10px] font-mono uppercase tracking-wider text-[#BBBBBB] hover:bg-[#2A2D2E] rounded"
                    >
                      {isOpen ? (
                        <ChevronDown className="h-3 w-3 shrink-0" />
                      ) : (
                        <ChevronRight className="h-3 w-3 shrink-0" />
                      )}
                      {isOpen ? (
                        <FolderOpen className="h-3 w-3 text-[#DCB67A] shrink-0" />
                      ) : (
                        <Folder className="h-3 w-3 text-[#DCB67A] shrink-0" />
                      )}
                      <span>{folderName === "root" ? "PROJECT ROOT" : `${folderName}/`}</span>
                    </button>
                    {isOpen &&
                      entries.map(({ file: f, index: idx }) => {
                        const fileIssuesCount = liveQualityReport.issues.filter(
                          (iss) => iss.filePath === f.path
                        ).length;
                        return (
                          <button
                            key={f.path}
                            type="button"
                            onClick={() => {
                              setActiveFileIdx(idx);
                              setRunOutput(null);
                              onActiveCodeChangeRef.current?.(f.content);
                            }}
                            className={`w-full text-left pl-5 pr-2 py-1 rounded text-[11px] font-mono truncate flex items-center justify-between gap-1 ${
                              idx === activeFileIdx
                                ? "bg-[#37373D] text-white font-bold"
                                : "text-[#CCCCCC] hover:bg-[#2A2D2E]"
                            }`}
                          >
                            <span className="truncate">
                              {f.path.includes("/")
                                ? f.path.split("/").slice(1).join("/")
                                : f.path}
                            </span>
                            <span className="flex items-center gap-1 shrink-0">
                              {fileIssuesCount > 0 && (
                                <span className="h-2 w-2 rounded-full bg-[#F48771]" title={`${fileIssuesCount} Quality issues`} />
                              )}
                              <span className="text-[9px] uppercase px-1 rounded bg-[#1E1E1E] text-[#9CDCFE]">
                                {f.language}
                              </span>
                            </span>
                          </button>
                        );
                      })}
                  </div>
                );
              })}
            </div>

            {testResults && (
              <div className="pt-2 border-t border-[#333] space-y-1.5">
                <div className="text-[10px] uppercase tracking-wider text-[#858585] font-bold px-1">
                  Unit Tests ({testResults.filter((t) => t.passed).length}/{testResults.length})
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

        {/* Right Workspace Pane: Editor Tabs + Code/Markdown/Preview + Bottom Terminal */}
        <div
          className={
            compactFileTabs && !showExplorerDrawer
              ? "min-w-0 flex flex-col"
              : "md:col-span-8 lg:col-span-9 min-w-0 flex flex-col"
          }
        >
          {/* Compact File Tabs Bar + Folder Toggle */}
          <div className="bg-[#252526] border-b border-[#333] px-2.5 py-1.5 flex flex-wrap items-center justify-between gap-1.5 text-xs">
            <div className="flex flex-wrap items-center gap-1 min-w-0">
              {compactFileTabs && (
                <button
                  type="button"
                  onClick={() => setShowExplorerDrawer((v) => !v)}
                  className="px-2 py-1 rounded text-[10px] font-bold bg-[#1E1E1E] border border-[#444] text-[#DCB67A] hover:bg-[#333] inline-flex items-center gap-1"
                >
                  <Folder className="h-3 w-3" />
                  {showExplorerDrawer ? "Hide Tree" : `Tree (${files.length})`}
                </button>
              )}
              {files.slice(0, compactFileTabs ? 5 : 6).map((f, idx) => (
                <button
                  key={f.path}
                  type="button"
                  onClick={() => {
                    setActiveFileIdx(idx);
                    setRunOutput(null);
                    onActiveCodeChangeRef.current?.(f.content);
                  }}
                  className={`px-2 py-1 rounded text-[11px] font-mono inline-flex items-center gap-1 border ${
                    idx === activeFileIdx
                      ? "bg-[#37373D] border-[#555] text-white font-bold"
                      : "bg-[#1E1E1E] border-[#333] text-[#CCCCCC] hover:bg-[#2A2D2E]"
                  }`}
                >
                  <span className="truncate max-w-[140px]">{f.path.split("/").pop()}</span>
                  <span className="text-[9px] uppercase px-1 rounded bg-[#252526] text-[#9CDCFE]">
                    {f.language}
                  </span>
                </button>
              ))}
            </div>

            {activeFile?.language === "md" && (
              <button
                type="button"
                onClick={() => setReadmePreviewMode((v) => !v)}
                className="px-2 py-0.5 rounded bg-[#0E639C] text-white text-[10px] font-bold"
              >
                {readmePreviewMode ? "Edit README.md" : "Preview README.md"}
              </button>
            )}
          </div>

          {/* Code Editor + Split Simple Browser Preview Grid */}
          <div className={showPreview && canPreviewUi ? "grid grid-cols-1 lg:grid-cols-12 border-b border-[#333]" : "border-b border-[#333]"}>
            <div className={showPreview && canPreviewUi ? "lg:col-span-7 min-w-0 lg:border-r border-[#333]" : "min-w-0"}>
              {activeFile?.language === "md" && readmePreviewMode ? (
                <div className="p-4 bg-[#1E1E1E] min-h-[260px] space-y-1.5 overflow-y-auto max-h-[340px]">
                  {renderSimpleMarkdown(activeFile.content)}
                </div>
              ) : useMonaco ? (
                <MonacoCodeEditor
                  id={editorId}
                  value={activeFile?.content ?? ""}
                  language={activeFile?.language ?? "ts"}
                  onChange={updateActiveContent}
                  onRun={() => void handleRunActiveCode()}
                  issues={activeFileIssues}
                  ariaLabel={`Edit ${activeFile?.path ?? "code"}`}
                />
              ) : (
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
              )}
            </div>

            {showPreview && canPreviewUi && (
              <div className="lg:col-span-5 bg-[#252526] p-2.5 space-y-2 min-w-0">
                <div className="flex flex-wrap items-center justify-between gap-1.5 text-[10px] font-mono">
                  <span className="font-bold text-[#C9BCF5] truncate">
                    Simple Browser · https://preview.roleloop.local
                  </span>
                  <div className="flex gap-1">
                    <button
                      type="button"
                      onClick={() => setPreviewWidth("mobile")}
                      className={`rounded px-1.5 py-0.5 font-bold ${
                        previewWidth === "mobile"
                          ? "bg-[#3554F5] text-white"
                          : "bg-[#333] text-[#CCC]"
                      }`}
                    >
                      360px
                    </button>
                    <button
                      type="button"
                      onClick={() => setPreviewWidth("desktop")}
                      className={`rounded px-1.5 py-0.5 font-bold ${
                        previewWidth === "desktop"
                          ? "bg-[#3554F5] text-white"
                          : "bg-[#333] text-[#CCC]"
                      }`}
                    >
                      Full
                    </button>
                  </div>
                </div>
                <div className="overflow-x-auto flex justify-center bg-[#181818] rounded border border-[#333] p-2">
                  <iframe
                    title="Live Component Preview"
                    sandbox="allow-scripts"
                    srcDoc={liveSrcDoc}
                    className="bg-white rounded border border-[#444] h-56"
                    style={{
                      width: previewWidth === "mobile" ? "320px" : "100%",
                      maxWidth: "100%",
                    }}
                  />
                </div>
              </div>
            )}
          </div>

          {testResults && (compactFileTabs || !showExplorerDrawer) && (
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

          {/* Bottom 4-Tab VS Code Panel (PROBLEMS | OUTPUT | TERMINAL | QUALITY GATE) */}
          <div className="bg-[#141414]">
            <div className="bg-[#1E1E1E] border-b border-[#333] px-3 py-1.5 flex flex-wrap items-center justify-between gap-2 text-[10px] font-mono uppercase">
              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => setBottomTab("problems")}
                  className={`font-bold pb-0.5 border-b-2 ${
                    bottomTab === "problems"
                      ? "border-[#3794FF] text-white"
                      : "border-transparent text-[#858585] hover:text-[#CCC]"
                  }`}
                >
                  Problems ({liveQualityReport.issues.length})
                </button>
                <button
                  type="button"
                  onClick={() => setBottomTab("output")}
                  className={`font-bold pb-0.5 border-b-2 ${
                    bottomTab === "output"
                      ? "border-[#3794FF] text-white"
                      : "border-transparent text-[#858585] hover:text-[#CCC]"
                  }`}
                >
                  Output
                </button>
                <button
                  type="button"
                  onClick={() => setBottomTab("terminal")}
                  className={`font-bold pb-0.5 border-b-2 ${
                    bottomTab === "terminal"
                      ? "border-[#3794FF] text-white"
                      : "border-transparent text-[#858585] hover:text-[#CCC]"
                  }`}
                >
                  Terminal
                </button>
                <button
                  type="button"
                  onClick={() => setBottomTab("quality")}
                  className={`font-bold pb-0.5 border-b-2 ${
                    bottomTab === "quality"
                      ? "border-[#4EC9B0] text-[#4EC9B0]"
                      : "border-transparent text-[#858585] hover:text-[#CCC]"
                  }`}
                >
                  Quality Gate ({liveQualityReport.status})
                </button>
              </div>
              <span className="text-[#858585] hidden sm:inline">
                {liveQualityReport.linesOfCode} LOC · Cov {liveQualityReport.coveragePct}%
              </span>
            </div>

            {bottomTab === "problems" && (
              <div className="p-3 space-y-1.5 max-h-36 overflow-y-auto text-xs font-mono">
                {liveQualityReport.issues.length === 0 ? (
                  <p className="text-[#4EC9B0]">
                    ✓ No problems have been detected in the workspace so far.
                  </p>
                ) : (
                  liveQualityReport.issues.map((iss) => (
                    <button
                      key={iss.id}
                      type="button"
                      onClick={() => {
                        const target = files.findIndex((f) => f.path === iss.filePath);
                        if (target >= 0) setActiveFileIdx(target);
                      }}
                      className="w-full text-left flex items-start gap-2 rounded px-2 py-1 hover:bg-[#252526]"
                    >
                      <AlertTriangle className="h-3.5 w-3.5 text-[#F48771] shrink-0 mt-0.5" />
                      <div className="min-w-0">
                        <p className="text-[#FCA5A5] font-bold">
                          [{iss.rule}] {iss.title}{" "}
                          <span className="text-[#858585]">
                            ({iss.filePath}:{iss.line})
                          </span>
                        </p>
                        <p className="text-[10.5px] text-[#9CDCFE]">{iss.beginnerHint}</p>
                      </div>
                    </button>
                  ))
                )}
              </div>
            )}

            {bottomTab === "output" && (
              <div className="p-3 text-xs font-mono max-h-36 overflow-y-auto">
                {runOutput ? (
                  <pre
                    className={`whitespace-pre-wrap text-[11px] ${
                      runOutput.ok ? "text-[#6EE7B7]" : "text-[#FCA5A5]"
                    }`}
                  >
                    [{runOutput.label}]{"\n"}
                    {runOutput.text}
                  </pre>
                ) : (
                  <p className="text-[#858585]">
                    Press Run Code (Ctrl+Enter) to view live console output.
                  </p>
                )}
              </div>
            )}

            {bottomTab === "quality" && (
              <div className="p-3 flex flex-wrap items-center justify-between gap-3 text-xs font-mono">
                <div className="flex flex-wrap gap-2">
                  <span>
                    Status:{" "}
                    <strong
                      className={
                        liveQualityReport.status === "Passed"
                          ? "text-[#4EC9B0]"
                          : "text-[#F48771]"
                      }
                    >
                      {liveQualityReport.status}
                    </strong>
                  </span>
                  <span>Sec: {liveQualityReport.securityGrade}</span>
                  <span>Rel: {liveQualityReport.reliabilityGrade}</span>
                  <span>Maint: {liveQualityReport.maintainabilityGrade}</span>
                  <span>Cov: {liveQualityReport.coveragePct}%</span>
                  <span>Dup: {liveQualityReport.duplicationPct}%</span>
                </div>
                {onOpenQualityTab && (
                  <button
                    type="button"
                    onClick={onOpenQualityTab}
                    className="rounded bg-[#0E639C] hover:bg-[#1177BB] text-white px-2.5 py-1 text-[11px] font-bold"
                  >
                    Open Full Quality &amp; Process Report &rarr;
                  </button>
                )}
              </div>
            )}

            {bottomTab === "terminal" && (
              <div className="p-3 space-y-2 text-[11px] font-mono">
                <div className="flex flex-wrap items-center justify-between gap-2 text-[#858585] text-[10px] uppercase">
                  <span className="inline-flex items-center gap-1">
                    <Terminal className="h-3 w-3" /> Integrated Terminal (Run, Sonar, Git &amp; Tests)
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {[
                      "run",
                      "sonar",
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
                    placeholder='Type "run", "npm test", "sonar", "git status", or "help"...'
                    className="flex-1 bg-transparent text-white focus:outline-none"
                  />
                </form>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
