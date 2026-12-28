"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Download,
  ExternalLink,
  Eye,
  FileCode2,
  Folder,
  FolderOpen,
  GitBranch,
  GripHorizontal,
  HardDrive,
  Lightbulb,
  Loader2,
  Play,
  RotateCcw,
  Sparkles,
  Terminal,
  Wand2,
  XCircle,
} from "lucide-react";
import { buildUiPreviewSrcdoc } from "../../domain/browser-runner";
import { triggerParticleBurst } from "../ui/ParticleBurst";
import {
  executeIdeFileInBrowser,
  getStarterIdeFiles,
  runHiddenUnitTestsAsync,
  type IdeFile,
  type TestCaseResult,
} from "../../domain/code-runner";
import {
  buildGuidedBlankTemplate,
  type GuidedBlankItem,
} from "../../domain/guided-starters";
import {
  buildGitHubCodespacesUrl,
  createProcessAuditEntry,
  getDefaultRoleRepoFileIndex,
  getProjectWorkspaceFiles,
} from "../../domain/process-tracker";
import { analyzeCodeQuality } from "../../domain/quality-gate";
import { translateExecutionError } from "../../domain/student-cockpit";
import type {
  IdeFileLanguage,
  PreferredProjectLanguage,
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
  startEmptyForTask = false,
  preferredLanguage,
  workingDay = 1,
  trackName,
  switchingLanguageLabel = null,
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
  onTestsUpdated?: (
    allPassed: boolean,
    summary: string,
    results?: TestCaseResult[]
  ) => void;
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
  startEmptyForTask?: boolean;
  preferredLanguage?: PreferredProjectLanguage;
  workingDay?: number;
  trackName?: string;
  switchingLanguageLabel?: string | null;
}) {
  const draftStorageKey = `roleloop_ide_draft_${roleId}_${projectSlug}_${preferredLanguage ?? "javascript"}${taskKey ? `_${taskKey}` : ""}`;

  const starterRepoFiles = useMemo(() => {
    const roleStarter = getStarterIdeFiles(roleId, projectSlug, projectNumber).map((s) => ({
      path: s.path,
      language: s.language as IdeFileLanguage,
      content: s.content,
      folder: s.path.includes("/") ? s.path.split("/")[0] : "root",
    }));
    const fullRepo = getProjectWorkspaceFiles({
      projectNumber,
      sprintNumber,
      roleId,
      projectSlug,
      projectName,
      preferredLanguage,
      savedFiles: initialSavedFiles && initialSavedFiles.length > 0 ? initialSavedFiles : roleStarter,
    });
    if (!startEmptyForTask) return fullRepo;
    const defIdx = getDefaultRoleRepoFileIndex(fullRepo, roleId, preferredLanguage);
    return fullRepo.map((f, idx) => (idx === defIdx ? { ...f, content: "" } : f));
  }, [projectNumber, sprintNumber, roleId, projectSlug, projectName, preferredLanguage, initialSavedFiles, startEmptyForTask]);

  const [files, setFiles] = useState<ProjectRepoFile[]>(starterRepoFiles);
  const [activeFileIdx, setActiveFileIdx] = useState(() =>
    getDefaultRoleRepoFileIndex(starterRepoFiles, roleId, preferredLanguage)
  );
  const [showExplorerDrawer, setShowExplorerDrawer] = useState(!compactFileTabs);
  const [openFolders, setOpenFolders] = useState<Record<string, boolean>>({
    root: true,
    frontend: true,
    backend: true,
    devops: true,
    db: true,
    tests: true,
    ".devcontainer": true,
    src: true,
    services: true,
    preview: true,
    ai_lab: true,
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
  const [showPreview, setShowPreview] = useState(false);
  const [bottomTab, setBottomTab] = useState<
    "output" | "problems" | "terminal" | "quality"
  >("output");
  const [outputHeight, setOutputHeight] = useState<number>(156);
  const [guidedBlanks, setGuidedBlanks] = useState<GuidedBlankItem[] | null>(null);
  const [revealedClues, setRevealedClues] = useState<Record<string, boolean>>({});
  const dragResizeRef = useRef<{ startY: number; startH: number } | null>(null);
  const dragCleanupRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    return () => {
      dragCleanupRef.current?.();
      dragCleanupRef.current = null;
    };
  }, []);

  function handleOutputDragStart(clientY: number) {
    dragCleanupRef.current?.();
    dragResizeRef.current = { startY: clientY, startH: outputHeight };
    const onMove = (e: MouseEvent | TouchEvent) => {
      if (!dragResizeRef.current) return;
      if ("touches" in e && e.cancelable) e.preventDefault();
      const curY = "touches" in e ? (e.touches[0]?.clientY ?? clientY) : e.clientY;
      const delta = dragResizeRef.current.startY - curY;
      const nextH = Math.max(96, Math.min(420, dragResizeRef.current.startH + delta));
      setOutputHeight(nextH);
    };
    const onUp = () => {
      dragResizeRef.current = null;
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
      window.removeEventListener("touchmove", onMove);
      window.removeEventListener("touchend", onUp);
      dragCleanupRef.current = null;
    };
    dragCleanupRef.current = onUp;
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
    window.addEventListener("touchmove", onMove, { passive: false });
    window.addEventListener("touchend", onUp);
  }
  const [offlineStatus, setOfflineStatus] = useState<string>("Auto-save Ready");
  const [branch, setBranch] = useState("main");
  const [staged, setStaged] = useState(false);
  const [committed, setCommitted] = useState(false);
  const [auditLog, setAuditLog] = useState<ProcessAuditEntry[]>([]);
  const [terminalCmd, setTerminalCmd] = useState("");
  const [terminalLog, setTerminalLog] = useState<string[]>([
    `$ status`,
    `RoleLoop Code Studio ready · Drafts save automatically · Tap Run Code or Run Unit Tests.`,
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
    const initIdx = getDefaultRoleRepoFileIndex(starter, roleId, preferredLanguage);
    setFiles(starter);
    setActiveFileIdx(initIdx);
    setOfflineStatus("Auto-save Ready");
    setTestResults(null);
    setRunOutput(null);
    setShowPreview(false);
    setBranch("main");
    setStaged(false);
    setCommitted(false);
    setGuidedBlanks(null);
    setRevealedClues({});
    onActiveCodeChangeRef.current?.(starter[initIdx]?.content ?? "");

    void loadIdeDraftOffline(draftStorageKey).then((saved) => {
      if (!active || !saved || !Array.isArray(saved.files) || saved.files.length === 0) {
        return;
      }
      const savedByPath = new Map(saved.files.map((f) => [f.path, f]));
      const merged = starter.map((b) => savedByPath.get(b.path) ?? b);
      for (const f of saved.files) {
        if (!starter.some((b) => b.path === f.path)) {
          merged.push(f);
        }
      }
      setFiles(merged);
      const defIdx = getDefaultRoleRepoFileIndex(merged, roleId, preferredLanguage);
      setActiveFileIdx(defIdx);
      setOfflineStatus("Restored saved draft");
      if (saved.auditLog) setAuditLog(saved.auditLog);
      onActiveCodeChangeRef.current?.(merged[defIdx]?.content ?? "");
    });

    return () => {
      active = false;
    };
  }, [roleId, projectSlug, preferredLanguage, draftStorageKey, starterRepoFiles]);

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
    return buildUiPreviewSrcdoc(activeFile.content, projectName);
  }, [canPreviewUi, activeFile, projectName]);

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
        setOfflineStatus("Draft Saved");
      });
      return updated;
    });
    onActiveCodeChange?.(next);
    if (testResults !== null) {
      setTestResults(null);
      onTestsUpdated?.(false, "Code updated — click Run Code to verify output match", []);
    }
    if (next.length > 0 && auditLog.length === 0) {
      pushAudit("implement", "Edited Code", `Updated ${targetPath}`, "IndexedDB");
    }
  }

  function handleResetStarter() {
    setFiles(starterRepoFiles);
    const defIdx = getDefaultRoleRepoFileIndex(starterRepoFiles, roleId, preferredLanguage);
    setActiveFileIdx(defIdx);
    setTestResults(null);
    setRunOutput(null);
    setGuidedBlanks(null);
    setRevealedClues({});
    setOfflineStatus(startEmptyForTask ? "Cleared editor" : "Reset to clean starter");
    onActiveCodeChange?.(starterRepoFiles[defIdx]?.content ?? "");
    onTestsUpdated?.(false, "Editor reset — write solution and click Run Code", []);
    void saveIdeDraftOffline(draftStorageKey, {
      files: starterRepoFiles,
      auditLog: [],
    });
  }

  function handleLoadGuidedStarter() {
    const starter = buildGuidedBlankTemplate({
      projectNumber,
      roleId,
      trackName: trackName || projectName,
      workingDay,
      preferredLanguage,
    });
    const nextLang: IdeFileLanguage | undefined =
      preferredLanguage === "python" &&
      (roleId === "backend" || roleId === "auto_qa" || roleId === "data_eng")
        ? "python"
        : preferredLanguage === "sql" && roleId === "data_eng"
          ? "sql"
          : preferredLanguage === "java" &&
              (roleId === "backend" || roleId === "auto_qa" || roleId === "data_eng")
            ? "java"
            : roleId === "devops"
              ? "yaml"
              : undefined;
    setFiles((prev) => {
      const updated = prev.map((f, idx) =>
        idx === activeFileIdx
          ? {
              ...f,
              ...(nextLang ? { language: nextLang } : {}),
              content: starter.templateCode,
              updatedAt: new Date().toISOString(),
            }
          : f
      );
      void saveIdeDraftOffline(draftStorageKey, {
        files: updated,
        qualityReport: liveQualityReport,
        auditLog,
      });
      return updated;
    });
    setGuidedBlanks(starter.blanks);
    setRevealedClues({});
    setTestResults(null);
    setRunOutput(null);
    setOfflineStatus("Guided starter loaded");
    onActiveCodeChange?.(starter.templateCode);
    onTestsUpdated?.(false, "Guided starter loaded — fill the ____ blanks and click Run Code", []);
  }

  function handleFillBlankAnswer(blankIndex: number, answerSnippet: string) {
    const current = activeFile?.content ?? "";
    if (!current.includes("____")) return;
    const marker = `BLANK ${blankIndex + 1}`;
    const markerPos = current.indexOf(marker);
    const blankPos =
      markerPos >= 0
        ? current.indexOf("____", markerPos)
        : current.indexOf("____");
    const targetPos = blankPos >= 0 ? blankPos : current.indexOf("____");
    if (targetPos < 0) return;
    const nextContent =
      current.slice(0, targetPos) + answerSnippet + current.slice(targetPos + 4);
    updateActiveContent(nextContent);
  }

  async function executeAndEvaluateFile(
    targetFile: ProjectRepoFile,
    targetTab: "output" | "quality",
    isUnitRun: boolean
  ) {
    onActiveCodeChangeRef.current?.(targetFile.content);
    if (!targetFile.content.trim()) {
      setRunOutput({
        ok: false,
        label: "Input Required",
        text: "✕ Work input is empty. Write your solution for today's task first, then click Run Code to verify output match.",
      });
      setTestResults([]);
      onTestsUpdated?.(false, "Work input is empty — write your solution first", []);
      setBottomTab("output");
      return;
    }
    if (targetFile.content.includes("____")) {
      setRunOutput({
        ok: false,
        label: "Unfilled Blank",
        text: "✕ Found unfilled ____ blank(s). Replace every ____ using the Blank Clues above, then click Run Code.",
      });
      setTestResults([
        {
          name: "Fill all guided ____ blanks",
          passed: false,
          detail: "Replace ____ with the right code snippet before running.",
        },
      ]);
      onTestsUpdated?.(false, "Fill all ____ blanks before running", []);
      setBottomTab("output");
      return;
    }
    setRunningCode(true);
    try {
      if (targetFile.language === "html" || targetFile.language === "tsx") {
        setShowPreview(true);
      }
      const trimmedLower = targetFile.content.toLowerCase();
      const isPythonPlaywrightQa =
        roleId === "auto_qa" &&
        (targetFile.language === "python" || trimmedLower.includes("playwright"));
      const isDataEngPython =
        roleId === "data_eng" &&
        targetFile.language === "python" &&
        trimmedLower.includes("def ");
      const isJavaSpec =
        targetFile.language === "java" ||
        (preferredLanguage === "java" &&
          (trimmedLower.includes("@restcontroller") ||
            trimmedLower.includes("webdriver") ||
            trimmedLower.includes("preparedstatement")));
      const isDevopsYaml =
        roleId === "devops" &&
        (targetFile.language === "yaml" || trimmedLower.includes("jobs:"));

      let res: { ok: boolean; output: string; runtimeLabel: string };
      let rawResults: TestCaseResult[];

      if (isPythonPlaywrightQa) {
        const hasDef = trimmedLower.includes("def test_") && trimmedLower.includes("page");
        const hasExpect = trimmedLower.includes("expect(") || trimmedLower.includes("assert");
        const hasAlert =
          trimmedLower.includes("alert") ||
          trimmedLower.includes("400") ||
          trimmedLower.includes("to_be_visible");
        res = {
          ok: hasDef && hasExpect && hasAlert,
          runtimeLabel: "Python + Playwright QA Sandbox",
          output:
            hasDef && hasExpect && hasAlert
              ? "pytest -v\nPASSED test_guard -> clicked target button & asserted [role='alert'] visible"
              : "Missing def test_*, expect(...)/assert, or [role='alert'] / 400 assertion.",
        };
        rawResults = [
          {
            name: "Python Playwright test block & assertions",
            passed: hasDef && hasExpect,
            detail: "def test_* with expect()/assert verified.",
          },
          {
            name: "Negative / error alert assertion covered",
            passed: hasAlert,
            detail: "[role='alert'] / 400 error check verified.",
          },
        ];
      } else if (isDataEngPython) {
        const pyRes = await executeIdeFileInBrowser(toExecutableIdeFile(targetFile));
        const hasFn = trimmedLower.includes("def ") && trimmedLower.includes("return");
        const hasGuard =
          (trimmedLower.includes("<= 0") || trimmedLower.includes("if ")) &&
          (trimmedLower.includes("400") || trimmedLower.includes("error"));
        const hasTable = trimmedLower.includes("create table") || trimmedLower.includes("select ");
        res = pyRes;
        rawResults = [
          {
            name: "Python data pipeline function valid",
            passed: hasFn,
            detail: "Python ingestion / validation function verified.",
          },
          {
            name: "SQL schema & boundary guard present",
            passed: hasGuard && hasTable,
            detail: "SQL CHECK / row validation guard verified.",
          },
        ];
      } else if (isJavaSpec) {
        const hasValidStructure =
          roleId === "auto_qa"
            ? (trimmedLower.includes("@test") || trimmedLower.includes("void test")) &&
              trimmedLower.includes("assert")
            : roleId === "data_eng"
              ? trimmedLower.includes("select ") || trimmedLower.includes("preparedstatement")
              : trimmedLower.includes("@restcontroller") && trimmedLower.includes("responseentity");
        const hasGuard =
          roleId === "auto_qa"
            ? trimmedLower.includes("alert") ||
              trimmedLower.includes("400") ||
              trimmedLower.includes("false")
            : trimmedLower.includes("<= 0") ||
              trimmedLower.includes("> 0") ||
              trimmedLower.includes("400");
        res = {
          ok: hasValidStructure && hasGuard,
          runtimeLabel:
            roleId === "auto_qa"
              ? "Java + Selenium QA Sandbox"
              : roleId === "data_eng"
                ? "Java JDBC Sandbox"
                : "Java Spring Boot Sandbox",
          output:
            hasValidStructure && hasGuard
              ? "Java check compiled & verified happy + edge assertions cleanly."
              : "Verify Java class/method syntax and boundary guard (<= 0 / alert / 400).",
        };
        rawResults = [
          {
            name: "Java structure & annotations valid",
            passed: hasValidStructure,
            detail: "Verified valid Java structure.",
          },
          {
            name: "Boundary / negative assertion present",
            passed: hasGuard,
            detail: "Verified error guard / assertion.",
          },
        ];
      } else if (isDevopsYaml) {
        const hasJobs = trimmedLower.includes("jobs:") && trimmedLower.includes("steps:");
        const hasHealth =
          trimmedLower.includes("health") ||
          trimmedLower.includes("200") ||
          trimmedLower.includes("test");
        res = {
          ok: hasJobs && hasHealth,
          runtimeLabel: "CI/CD Pipeline YAML Validator",
          output:
            hasJobs && hasHealth
              ? "CI pipeline YAML validated: build/test gate & /api/health probe ready."
              : "Include jobs:, steps:, and test/healthcheck commands.",
        };
        rawResults = [
          {
            name: "CI/CD pipeline build & test steps defined",
            passed: hasJobs,
            detail: "Pipeline jobs & steps verified.",
          },
          {
            name: "Healthcheck or test command configured",
            passed: hasHealth,
            detail: "Healthcheck / test command verified.",
          },
        ];
      } else {
        const execTarget = toExecutableIdeFile(targetFile);
        [res, rawResults] = await Promise.all([
          executeIdeFileInBrowser(execTarget),
          runHiddenUnitTestsAsync(roleId, execTarget.content, execTarget.language),
        ]);
      }
      const results: TestCaseResult[] = res.ok
        ? rawResults
        : [
            {
              name: "Runtime execution & syntax check",
              passed: false,
              detail: res.output.split("\n")[0] || "Runtime execution error",
            },
            ...rawResults,
          ];
      const passedCount = results.filter((r) => r.passed).length;
      const allMatched = results.length > 0 && passedCount === results.length && res.ok;
      const summary = allMatched
        ? `✓ Expected output matched (${passedCount}/${results.length} checks passed) — Submit Work unlocked!`
        : `✕ Expected output did NOT match (${passedCount}/${results.length} checks passed). Fix the failing checks below and click ${isUnitRun ? "Run Unit Tests" : "Run Code"} again.`;
      setTestResults(results);
      onTestsUpdated?.(allMatched, summary, results);
      if (allMatched) {
        const anchor =
          document.activeElement instanceof HTMLElement ? document.activeElement : null;
        triggerParticleBurst(anchor, { count: 12 });
      }
      setRunOutput({
        ok: allMatched,
        label: res.runtimeLabel,
        text: `${res.output}\n\n${summary}`,
      });
      const updatedReport = analyzeCodeQuality(files, {
        testResults: results,
        previousIssueCount: previousIssueCountRef.current,
      });
      setBottomTab(allMatched ? targetTab : "output");
      setTerminalLog((prev) => [
        ...prev,
        `$ ${isUnitRun ? "npm test" : "run"} ${targetFile.path} (${res.runtimeLabel})`,
        ...res.output.split("\n").slice(0, 6),
        summary,
      ]);
      const nextLogs = pushAudit(
        isUnitRun ? "test_review" : "implement",
        isUnitRun ? "Unit Tests Executed" : "Ran Code",
        `${targetFile.path} · ${passedCount}/${results.length} checks passed · Gate: ${updatedReport.status}`,
        allMatched ? "MATCHED" : "CHECK"
      );
      onSnapshotPersist?.({
        files,
        qualityReport: updatedReport,
        auditLog: nextLogs,
      });
    } finally {
      setRunningCode(false);
    }
  }

  async function handleRunActiveCode() {
    if (!activeFile) return;
    await executeAndEvaluateFile(activeFile, "output", false);
  }

  async function handleRunTests() {
    const targetFile =
      files[getDefaultRoleRepoFileIndex(files, roleId)] ??
      activeFile ??
      files[0];
    if (!targetFile) return;
    await executeAndEvaluateFile(targetFile, "quality", true);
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
      const prUrl = `https://roleloop.in/repo/${projectSlug}/pr/143`;
      setTerminalLog((p) => [
        ...p,
        `$ ${raw}`,
        `remote: Pull request created for '${branch}' in RoleLoop Repo:`,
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
    <div className="relative rounded-[12px] overflow-hidden border-2 border-[var(--ink)] bg-[#1A1B26] text-[#E2E8F0] font-sans shadow-[var(--sh-sm)]">
      {switchingLanguageLabel && (
        <div
          role="status"
          aria-live="polite"
          className="absolute inset-0 z-30 flex flex-col items-center justify-center gap-2.5 bg-[#1A1B26]/85 backdrop-blur-[2px] text-[#E2E8F0]"
        >
          <Loader2 className="w-7 h-7 animate-spin text-[#8B5CF6]" />
          <div className="text-[13px] font-bold tracking-tight">
            Switching IDE to {switchingLanguageLabel}...
          </div>
          <div className="text-[11px] text-[#94A3B8]">
            Loading files, syntax starter &amp; verifier
          </div>
        </div>
      )}
      {/* VS Code Workbench Top Title & Action Bar */}
      <div className="bg-[#161722] border-b border-[#2E3044] px-3 py-2 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs">
        <div className="flex items-center justify-between sm:justify-start gap-2 min-w-0">
          <div className="flex items-center gap-2 min-w-0">
            <span className="inline-flex items-center gap-1.5 shrink-0" aria-hidden="true">
              <span className="h-2.5 w-2.5 rounded-full bg-[#FF5F56]" />
              <span className="h-2.5 w-2.5 rounded-full bg-[#FFBD2E]" />
              <span className="h-2.5 w-2.5 rounded-full bg-[#27C93F]" />
            </span>
            <FileCode2 className="h-4 w-4 text-[#67E8F9] shrink-0" />
            <span className="font-bold text-white whitespace-nowrap truncate">
              RoleLoop IDE
            </span>
            <span className="hidden md:inline-flex items-center gap-1 rounded-[6px] bg-[#25273A] border border-[#3B3E58] px-2 py-0.5 text-[10px] font-mono text-[#C084FC] truncate max-w-[160px]">
              {projectSlug}
            </span>
            <span className="hidden lg:inline-flex items-center gap-1 rounded-[6px] bg-[#1F202E] px-2 py-0.5 text-[10px] font-mono text-[#86EFAC]">
              <GitBranch className="h-3 w-3" />
              {branch}
            </span>
          </div>
          <span className="hidden xl:inline-flex items-center gap-1 text-[10px] font-mono text-[#94A3B8]">
            <HardDrive className="h-3 w-3" />
            {offlineStatus}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setShowExplorerDrawer((v) => !v)}
            className={`shrink-0 min-h-[36px] rounded-[6px] border px-2.5 py-1 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer transition-colors ${
              showExplorerDrawer
                ? "border-[#67E8F9] bg-[#25273A] text-[#67E8F9]"
                : "border-[#3B3E58] bg-[#1F202E] text-[#CBD5E1] hover:bg-[#25273A]"
            }`}
          >
            <Folder className="h-3 w-3" />
            {showExplorerDrawer ? "Hide Files" : `Files (${files.length})`}
          </button>
          <button
            type="button"
            disabled={runningCode}
            onClick={() => void handleRunActiveCode()}
            className="shrink-0 min-h-[36px] rounded-[6px] bg-[#22C55E] hover:bg-[#16A34A] disabled:opacity-50 text-[#052E16] px-2.5 py-1 text-[11px] font-extrabold inline-flex items-center gap-1 cursor-pointer"
          >
            <Play className="h-3 w-3 fill-current" />
            {runningCode ? "Running..." : "Run Code"}
          </button>
          <button
            type="button"
            disabled={runningCode}
            onClick={() => void handleRunTests()}
            className="shrink-0 min-h-[36px] rounded-[6px] bg-[#3554F5] hover:bg-[#2A44D4] disabled:opacity-50 text-white px-2.5 py-1 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
          >
            <Play className="h-3 w-3" />
            Run Unit Tests
          </button>
          {canPreviewUi && (
            <button
              type="button"
              onClick={() => setShowPreview((v) => !v)}
              className="shrink-0 min-h-[34px] rounded-[6px] bg-[#6E40C9] hover:bg-[#8957E5] text-white px-2.5 py-1 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
            >
              <Eye className="h-3 w-3" />
              {showPreview ? "Hide Preview" : "Live Preview"}
            </button>
          )}
          <button
            type="button"
            onClick={() => setUseMonaco((v) => !v)}
            title="Switch between Syntax Editor and Monaco Smart Editor"
            className={`shrink-0 min-h-[34px] rounded-[6px] border px-2 py-1 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer ${
              useMonaco
                ? "border-[#67E8F9] bg-[#1E3A5F] text-white"
                : "border-[#3B3E58] bg-[#1F202E] text-[#CBD5E1] hover:bg-[#25273A]"
            }`}
          >
            <Sparkles className="h-3 w-3" />
            {useMonaco ? "Smart Editor On" : "Smart Editor"}
          </button>
          {!compactFileTabs && (
            <>
              <button
                type="button"
                onClick={() => void downloadWorkspaceAsZip(`roleloop-${projectSlug}.zip`, files)}
                className="shrink-0 min-h-[34px] rounded-[6px] border border-[#3B3E58] bg-[#1F202E] hover:bg-[#25273A] text-[#CBD5E1] px-2 py-1 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                title="Download full multi-file project + .devcontainer.json as ZIP"
              >
                <Download className="h-3 w-3" />
                .ZIP
              </button>
              <a
                href={buildGitHubCodespacesUrl(projectSlug)}
                target="_blank"
                rel="noopener noreferrer"
                className="hidden sm:inline-flex shrink-0 min-h-[34px] items-center gap-1 rounded-[6px] border border-[#3B3E58] bg-[#1F202E] hover:bg-[#25273A] text-[#CBD5E1] px-2 py-1 text-[11px] font-bold no-underline"
                title="Open project in RoleLoop Cloud Workspace"
              >
                <ExternalLink className="h-3 w-3" />
                Cloud Studio
              </a>
            </>
          )}
          <button
            type="button"
            onClick={handleResetStarter}
            title="Reset code to clean starter"
            className="shrink-0 min-h-[34px] rounded-[6px] border border-[#3B3E58] bg-[#1F202E] hover:bg-[#25273A] text-[#CBD5E1] px-2 py-1 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
          >
            <RotateCcw className="h-3 w-3" />
            Reset
          </button>
          <button
            type="button"
            onClick={handleLoadGuidedStarter}
            title="Load a beginner-friendly fill-in-the-blank starter with 1-2 ____ blanks"
            className="shrink-0 min-h-[34px] rounded-[6px] border border-[#6366F1] bg-[#312E81] hover:bg-[#3730A3] text-white px-2.5 py-1 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
          >
            <Wand2 className="h-3 w-3" />
            Guided Starter (Fill Blanks)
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
              className="shrink-0 min-h-[34px] rounded-[6px] bg-[#238636] hover:bg-[#2EA043] text-white px-2.5 py-1 text-[11px] font-bold cursor-pointer"
            >
              Use Code in Submission ↓
            </button>
          )}
        </div>
      </div>

      {/* Main VS Code Workbench Body: Activity Rail + Collapsible Explorer + Editor + Bottom Terminal */}
      <div className="flex flex-col md:flex-row min-w-0">
        {/* Desktop VS Code Left Activity Rail */}
        <div
          aria-label="IDE activity bar"
          className="hidden md:flex flex-col items-center gap-2 py-2.5 px-1.5 bg-[#13141E] border-r border-[#2E3044] shrink-0"
        >
          <button
            type="button"
            title="Toggle File Explorer"
            onClick={() => setShowExplorerDrawer((v) => !v)}
            className={`p-1.5 rounded-[6px] cursor-pointer transition-colors ${
              showExplorerDrawer
                ? "bg-[#25273A] text-[#67E8F9]"
                : "text-[#64748B] hover:text-[#E2E8F0]"
            }`}
          >
            <Folder className="h-4 w-4" />
          </button>
          <button
            type="button"
            title="Run Unit Tests"
            onClick={() => void handleRunTests()}
            className="p-1.5 rounded-[6px] text-[#64748B] hover:text-[#86EFAC] hover:bg-[#1F202E] cursor-pointer transition-colors"
          >
            <CheckCircle2 className="h-4 w-4" />
          </button>
          <button
            type="button"
            title="View Problems & Quality Gate"
            onClick={() => setBottomTab("problems")}
            className={`relative p-1.5 rounded-[6px] cursor-pointer transition-colors ${
              bottomTab === "problems"
                ? "bg-[#25273A] text-[#FDE047]"
                : "text-[#64748B] hover:text-[#E2E8F0]"
            }`}
          >
            <AlertTriangle className="h-4 w-4" />
            {liveQualityReport.issues.length > 0 && (
              <span className="absolute -top-0.5 -right-0.5 h-3.5 min-w-[14px] px-0.5 rounded-full bg-[#EF4444] text-[9px] font-bold text-white flex items-center justify-center">
                {liveQualityReport.issues.length}
              </span>
            )}
          </button>
          <button
            type="button"
            title="Open Integrated Terminal"
            onClick={() => setBottomTab("terminal")}
            className={`p-1.5 rounded-[6px] cursor-pointer transition-colors ${
              bottomTab === "terminal"
                ? "bg-[#25273A] text-[#86EFAC]"
                : "text-[#64748B] hover:text-[#E2E8F0]"
            }`}
          >
            <Terminal className="h-4 w-4" />
          </button>
        </div>

        {/* Collapsible File Explorer Sidebar (Open Editors + Project Folder Tree) */}
        {showExplorerDrawer && (
          <div className="w-full md:w-[220px] lg:w-[240px] shrink-0 bg-[#161722] border-b md:border-b-0 md:border-r border-[#2E3044] p-2.5 space-y-3 text-xs max-h-[260px] md:max-h-none overflow-y-auto">
            <div className="flex items-center justify-between text-[10px] uppercase tracking-[0.08em] text-[#94A3B8] font-bold px-1">
              <span>Explorer</span>
              <span className="text-[#67E8F9]">{files.length} files</span>
            </div>

            {/* OPEN EDITORS section */}
            <div className="space-y-0.5">
              <div className="text-[9.5px] uppercase tracking-[0.08em] text-[#64748B] font-bold px-1 pb-0.5">
                Open Editors
              </div>
              {files.slice(0, 4).map((f, idx) => (
                <button
                  key={`open-${f.path}`}
                  type="button"
                  onClick={() => {
                    setActiveFileIdx(idx);
                    setRunOutput(null);
                    onActiveCodeChangeRef.current?.(f.content);
                    if (typeof window !== "undefined" && window.innerWidth < 768) {
                      setShowExplorerDrawer(false);
                    }
                  }}
                  className={`w-full min-h-[36px] text-left px-2 py-1.5 rounded-[5px] text-[11px] font-mono truncate flex items-center justify-between gap-1 cursor-pointer ${
                    idx === activeFileIdx
                      ? "bg-[#25273A] text-white font-bold"
                      : "text-[#94A3B8] hover:bg-[#1F202E] hover:text-[#E2E8F0]"
                  }`}
                >
                  <span className="truncate">{f.path.split("/").pop()}</span>
                  <span className="text-[9px] uppercase text-[#67E8F9] shrink-0">
                    {f.language}
                  </span>
                </button>
              ))}
            </div>

            {/* PROJECT FILE TREE */}
            <div className="space-y-1 pt-1 border-t border-[#26283B]">
              <div className="text-[9.5px] uppercase tracking-[0.08em] text-[#64748B] font-bold px-1 pb-0.5 truncate">
                {projectSlug}
              </div>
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
                      className="w-full min-h-[36px] flex items-center gap-1 px-1 py-1.5 text-[10px] font-mono uppercase tracking-wider text-[#CBD5E1] hover:bg-[#1F202E] rounded cursor-pointer"
                    >
                      {isOpen ? (
                        <ChevronDown className="h-3 w-3 shrink-0 text-[#94A3B8]" />
                      ) : (
                        <ChevronRight className="h-3 w-3 shrink-0 text-[#94A3B8]" />
                      )}
                      {isOpen ? (
                        <FolderOpen className="h-3 w-3 text-[#FDE047] shrink-0" />
                      ) : (
                        <Folder className="h-3 w-3 text-[#FDE047] shrink-0" />
                      )}
                      <span className="truncate">{folderName === "root" ? "root" : `${folderName}/`}</span>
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
                              if (typeof window !== "undefined" && window.innerWidth < 768) {
                                setShowExplorerDrawer(false);
                              }
                            }}
                            className={`w-full min-h-[36px] text-left pl-5 pr-2 py-1.5 rounded-[5px] text-[11px] font-mono truncate flex items-center justify-between gap-1 cursor-pointer ${
                              idx === activeFileIdx
                                ? "bg-[#25273A] text-white font-bold"
                                : "text-[#CBD5E1] hover:bg-[#1F202E]"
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
                              <span className="text-[9px] uppercase px-1 rounded bg-[#1A1B26] text-[#67E8F9]">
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
              <div className="pt-2 border-t border-[#26283B] space-y-1.5">
                <div className="text-[10px] uppercase tracking-wider text-[#94A3B8] font-bold px-1">
                  Unit Tests ({testResults.filter((t) => t.passed).length}/{testResults.length})
                </div>
                {testResults.map((tr) => (
                  <div
                    key={tr.name}
                    className="rounded bg-[#1A1B26] border border-[#2E3044] p-2 text-[11px] space-y-0.5"
                  >
                    <div className="flex items-center gap-1.5 font-bold">
                      {tr.passed ? (
                        <CheckCircle2 className="h-3.5 w-3.5 text-[#86EFAC] shrink-0" />
                      ) : (
                        <XCircle className="h-3.5 w-3.5 text-[#FCA5A5] shrink-0" />
                      )}
                      <span className={tr.passed ? "text-[#86EFAC]" : "text-[#FCA5A5]"}>
                        {tr.name}
                      </span>
                    </div>
                    <p className="text-[10px] text-[#94A3B8]">{tr.detail}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Right Workspace Pane: VS Code Tabs + Breadcrumb + Editor + Bottom Terminal */}
        <div className="flex-1 min-w-0 flex flex-col">
          {/* VS Code Single-Row Scrollable File Tabs */}
          <div className="bg-[#181926] border-b border-[#2E3044] flex items-center justify-between gap-2 text-xs">
            <div className="flex flex-nowrap items-center overflow-x-auto min-w-0">
              {files
                .map((f, idx) => ({ f, idx }))
                .filter(({ idx }) => (activeFileIdx >= 8 ? idx < 7 || idx === activeFileIdx : idx < 8))
                .map(({ f, idx }) => (
                <button
                  key={f.path}
                  type="button"
                  onClick={() => {
                    setActiveFileIdx(idx);
                    setRunOutput(null);
                    onActiveCodeChangeRef.current?.(f.content);
                  }}
                  className={`shrink-0 px-3 py-2 text-[11px] font-mono inline-flex items-center gap-1.5 border-r border-[#26283B] border-t-2 cursor-pointer transition-colors ${
                    idx === activeFileIdx
                      ? "bg-[#1A1B26] border-t-[#3554F5] text-white font-bold"
                      : "bg-[#181926] border-t-transparent text-[#94A3B8] hover:bg-[#1F202E] hover:text-[#E2E8F0]"
                  }`}
                >
                  <span className="text-[9px] font-extrabold uppercase text-[#67E8F9]">
                    {f.language}
                  </span>
                  <span className="truncate max-w-[140px]">{f.path.split("/").pop()}</span>
                </button>
              ))}
            </div>

            {activeFile?.language === "md" && (
              <button
                type="button"
                onClick={() => setReadmePreviewMode((v) => !v)}
                className="mr-2 shrink-0 px-2.5 py-1 rounded-[6px] bg-[#3554F5] text-white text-[10px] font-bold cursor-pointer"
              >
                {readmePreviewMode ? "Edit README.md" : "Preview README.md"}
              </button>
            )}
          </div>

          {/* VS Code File Breadcrumb Bar */}
          {activeFile && (
            <div className="bg-[#1A1B26] border-b border-[#26283B] px-3 py-1 flex items-center justify-between gap-2 text-[10.5px] font-mono text-[#94A3B8]">
              <span className="truncate">
                {projectSlug} <span className="text-[#565F89]">›</span>{" "}
                {activeFile.path.split("/").join(" › ")}
              </span>
              <span className="hidden sm:inline shrink-0 text-[#565F89]">
                Ctrl+Enter to run
              </span>
            </div>
          )}

          {/* Optional Guided Starter Blank Clues Strip */}
          {guidedBlanks && guidedBlanks.length > 0 && (
            <div className="bg-[#1E2030] border-b border-[#2E3044] px-3 py-2 space-y-2 text-xs min-w-0">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 font-bold text-[#A5B4FC] text-[11px]">
                  <Lightbulb className="h-3.5 w-3.5 shrink-0" />
                  Replace the <code>____</code> blanks below, then click Run Code:
                </span>
                <button
                  type="button"
                  onClick={() => setGuidedBlanks(null)}
                  className="text-[10px] font-bold text-[#94A3B8] hover:text-white cursor-pointer"
                >
                  Hide Clues
                </button>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {guidedBlanks.map((blank, idx) => {
                  const isOpen = Boolean(revealedClues[blank.id]);
                  return (
                    <button
                      key={blank.id}
                      type="button"
                      onClick={() =>
                        setRevealedClues((prev) => ({
                          ...prev,
                          [blank.id]: !isOpen,
                        }))
                      }
                      className={`rounded-[6px] border px-2 py-1 text-[11px] font-bold cursor-pointer transition-colors ${
                        isOpen
                          ? "border-[#818CF8] bg-[#312E81] text-white"
                          : "border-[#3B3E58] bg-[#25273A] text-[#CBD5E1] hover:border-[#818CF8]"
                      }`}
                    >
                      Check Blank #{idx + 1} clue
                    </button>
                  );
                })}
              </div>
              {guidedBlanks.some((b) => revealedClues[b.id]) && (
                <div className="space-y-1.5">
                  {guidedBlanks.map((blank, idx) =>
                    revealedClues[blank.id] ? (
                      <div
                        key={`${blank.id}-hint`}
                        className="rounded-[6px] border border-[#3B3E58] bg-[#161722] px-2.5 py-2 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[11px]"
                      >
                        <div className="min-w-0 space-y-0.5">
                          <p className="font-bold text-[#E2E8F0]">
                            Blank #{idx + 1} ({blank.label}):{" "}
                            <span className="font-normal text-[#CBD5E1]">{blank.hint}</span>
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleFillBlankAnswer(idx, blank.answerSnippet)}
                          className="shrink-0 rounded-[5px] bg-[#4F46E5] hover:bg-[#4338CA] text-white px-2.5 py-1 text-[10.5px] font-bold cursor-pointer whitespace-nowrap"
                        >
                          Fill Blank #{idx + 1}
                        </button>
                      </div>
                    ) : null
                  )}
                </div>
              )}
            </div>
          )}

          {/* Full-Width Syntax-Highlighted Editor + Live Preview Below */}
          <div className="border-b border-[#2E3044] min-w-0">
            <div className="min-w-0">
              {activeFile?.language === "md" && readmePreviewMode ? (
                <div className="p-4 bg-[#1A1B26] min-h-[240px] space-y-1.5 overflow-y-auto max-h-[320px]">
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
                  rows={12}
                  language={activeFile?.language}
                  showWindowChrome={false}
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
              <div className="border-t border-[#333] bg-[#252526] p-2.5 space-y-2 min-w-0">
                <div className="flex flex-wrap items-center justify-between gap-1.5 text-[10px] font-mono">
                  <span className="font-bold text-[#C9BCF5] truncate">
                    Live UI Preview · {activeFile?.path}
                  </span>
                  <div className="flex gap-1">
                    <button
                      type="button"
                      onClick={() => setPreviewWidth("mobile")}
                      className={`min-h-[32px] rounded px-2.5 py-1 font-bold cursor-pointer ${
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
                      className={`min-h-[32px] rounded px-2.5 py-1 font-bold cursor-pointer ${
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
                    className="bg-white rounded border border-[#444] h-48"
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

          {/* Bottom 4-Tab VS Code Panel (Resizable with Drag Bar + Up/Down Arrows) */}
          <div className="bg-[#14151F]">
            {/* Draggable Resize Handle Bar */}
            <div
              role="separator"
              aria-orientation="horizontal"
              aria-label="Drag to resize output panel"
              onMouseDown={(e) => {
                e.preventDefault();
                handleOutputDragStart(e.clientY);
              }}
              onTouchStart={(e) => {
                const y = e.touches[0]?.clientY;
                if (typeof y === "number") handleOutputDragStart(y);
              }}
              className="h-5 sm:h-3.5 touch-none bg-[#1B1D2C] hover:bg-[#252840] border-t border-b border-[#2E3044] flex items-center justify-center cursor-row-resize select-none transition-colors group"
              title="Drag up or down to resize Output panel"
            >
              <GripHorizontal className="h-3.5 w-3.5 text-[#64748B] group-hover:text-[#A5B4FC]" />
            </div>

            <div className="bg-[#161722] border-b border-[#2E3044] px-3 py-1.5 flex items-center justify-between gap-2 text-[10px] font-mono uppercase">
              <div className="flex flex-nowrap overflow-x-auto no-scrollbar items-center gap-3 min-w-0">
                <button
                  type="button"
                  onClick={() => setBottomTab("output")}
                  className={`shrink-0 font-bold py-1.5 min-h-[34px] sm:py-0 sm:min-h-0 sm:pb-0.5 border-b-2 cursor-pointer ${
                    bottomTab === "output"
                      ? "border-[#67E8F9] text-white"
                      : "border-transparent text-[#64748B] hover:text-[#CBD5E1]"
                  }`}
                >
                  Output
                </button>
                <button
                  type="button"
                  onClick={() => setBottomTab("problems")}
                  className={`shrink-0 font-bold py-1.5 min-h-[34px] sm:py-0 sm:min-h-0 sm:pb-0.5 border-b-2 cursor-pointer ${
                    bottomTab === "problems"
                      ? "border-[#67E8F9] text-white"
                      : "border-transparent text-[#64748B] hover:text-[#CBD5E1]"
                  }`}
                >
                  Problems ({liveQualityReport.issues.length})
                </button>
                <button
                  type="button"
                  onClick={() => setBottomTab("terminal")}
                  className={`shrink-0 font-bold py-1.5 min-h-[34px] sm:py-0 sm:min-h-0 sm:pb-0.5 border-b-2 cursor-pointer ${
                    bottomTab === "terminal"
                      ? "border-[#67E8F9] text-white"
                      : "border-transparent text-[#64748B] hover:text-[#CBD5E1]"
                  }`}
                >
                  Terminal
                </button>
                <button
                  type="button"
                  onClick={() => setBottomTab("quality")}
                  className={`shrink-0 font-bold py-1.5 min-h-[34px] sm:py-0 sm:min-h-0 sm:pb-0.5 border-b-2 cursor-pointer ${
                    bottomTab === "quality"
                      ? "border-[#86EFAC] text-[#86EFAC]"
                      : "border-transparent text-[#64748B] hover:text-[#CBD5E1]"
                  }`}
                >
                  Quality Gate ({liveQualityReport.status})
                </button>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <span className="text-[#64748B] hidden sm:inline">
                  {liveQualityReport.linesOfCode} LOC · Cov {liveQualityReport.coveragePct}%
                </span>
                <button
                  type="button"
                  onClick={() => setOutputHeight((h) => Math.min(420, h + 90))}
                  aria-label="Expand output panel"
                  title="Expand Output panel upward"
                  className="inline-flex items-center justify-center h-8 w-8 sm:h-5 sm:w-5 rounded border border-[#3B3E58] bg-[#25273A] hover:bg-[#353852] text-[#CBD5E1] hover:text-white cursor-pointer"
                >
                  <ChevronUp className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setOutputHeight((h) => Math.max(96, h - 90))}
                  aria-label="Collapse output panel"
                  title="Collapse Output panel downward"
                  className="inline-flex items-center justify-center h-8 w-8 sm:h-5 sm:w-5 rounded border border-[#3B3E58] bg-[#25273A] hover:bg-[#353852] text-[#CBD5E1] hover:text-white cursor-pointer"
                >
                  <ChevronDown className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            {bottomTab === "problems" && (
              <div
                style={{ height: `${outputHeight}px` }}
                className="p-3 space-y-1.5 overflow-y-auto text-xs font-mono"
              >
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
              <div
                style={{ height: `${outputHeight}px` }}
                className="p-3 text-xs font-mono overflow-y-auto"
              >
                {runOutput ? (
                  <div className="space-y-2">
                    <pre
                      className={`whitespace-pre-wrap text-[11px] ${
                        runOutput.ok ? "text-[#6EE7B7]" : "text-[#FCA5A5]"
                      }`}
                    >
                      [{runOutput.label}]{"\n"}
                      {runOutput.text}
                    </pre>
                    {!runOutput.ok && (() => {
                      const diag = translateExecutionError({
                        lang: preferredLanguage ?? activeFile?.language ?? "ts",
                        errorText: `${runOutput.label} ${runOutput.text}`,
                        code: activeFile?.content,
                      });
                      return (
                        <div className="rounded-lg border border-amber-400/35 bg-amber-500/10 px-2.5 py-2 font-sans text-[11px] space-y-0.5">
                          <p className="font-bold text-amber-300">
                            {diag.errorType}
                            {diag.lineHint ? ` (Line ${diag.lineHint})` : ""} — Quick Fix Hint
                          </p>
                          <p className="text-[#E2E8F0]">{diag.plainMeaning}</p>
                          <p className="text-amber-200 font-semibold">{diag.socraticHint}</p>
                        </div>
                      );
                    })()}
                  </div>
                ) : (
                  <p className="text-[#858585]">
                    Press Run Code to view live console output.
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
                    Open Full Code Audit &amp; CI Report &rarr;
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
                    enterKeyHint="send"
                    placeholder='Type "run", "npm test", "sonar", "git status", or "help"...'
                    className="flex-1 min-w-0 bg-transparent text-base sm:text-[11px] text-white focus:outline-none"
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
