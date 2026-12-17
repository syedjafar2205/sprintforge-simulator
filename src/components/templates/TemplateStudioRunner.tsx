"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  CheckCircle2,
  Database,
  Download,
  ExternalLink,
  FileCode2,
  HardDrive,
  Play,
  RotateCcw,
  Send,
  ShieldCheck,
  Terminal,
} from "lucide-react";
import {
  buildUiPreviewSrcdoc,
  runJavaInSandbox,
  runJavaScriptInSandbox,
  runPythonInPyodide,
  stripLightweightTypeScript,
} from "../../domain/browser-runner";
import { executeIdeFileInBrowser, type IdeFile } from "../../domain/code-runner";
import { buildGitHubCodespacesUrl } from "../../domain/process-tracker";
import { analyzeCodeQuality } from "../../domain/quality-gate";
import { executeSandboxSql } from "../../domain/sql-sandbox";
import {
  MINI_REACT_SHIM_SOURCE,
  buildCombinedHtmlSrcdoc,
  buildReactBundleSrcdoc,
  resolveRunnableTemplateFile,
} from "../../domain/template-preview";
import type { ProjectRepoFile, WorkspaceTemplate } from "../../domain/types";
import {
  downloadWorkspaceAsZip,
  loadIdeDraftOffline,
  saveIdeDraftOffline,
} from "../../lib/ide-storage";
import { MonacoCodeEditor } from "../roleloop/MonacoCodeEditor";
import { Button, Card, Label, Mark } from "../roleloop/ui";

let esbuildInitPromise: Promise<typeof import("esbuild-wasm")> | null = null;

async function getEsbuildInitialized(): Promise<typeof import("esbuild-wasm")> {
  if (!esbuildInitPromise) {
    esbuildInitPromise = (async () => {
      const esbuild = await import("esbuild-wasm");
      try {
        await esbuild.initialize({
          wasmURL: "https://cdn.jsdelivr.net/npm/esbuild-wasm@0.28.2/esbuild.wasm",
          worker: false,
        });
      } catch (err) {
        if (
          !(err instanceof Error && err.message.includes("initialize"))
        ) {
          throw err;
        }
      }
      return esbuild;
    })();
  }
  return esbuildInitPromise;
}

export function TemplateStudioRunner({
  template,
}: {
  template: WorkspaceTemplate;
}) {
  const storageKey = `roleloop_tpl_draft_${template.id}`;
  const [files, setFiles] = useState<ProjectRepoFile[]>(template.files);
  const [activeFileIdx, setActiveFileIdx] = useState(() => {
    const idx = template.files.findIndex((f) => f.path === template.defaultActiveFile);
    return idx >= 0 ? idx : 0;
  });
  const [offlineNote, setOfflineNote] = useState("IndexedDB Ready");
  const [running, setRunning] = useState(false);
  const [runError, setRunError] = useState(false);
  const [consoleOut, setConsoleOut] = useState<string>(
    `Template "${template.title}" ready (${template.specLabel}). Click Run to execute directly in-browser.`
  );
  const [compiledHtmlPreview, setCompiledHtmlPreview] = useState<string>("");

  // PostgreSQL PGlite rows output
  const [pgRows, setPgRows] = useState<Record<string, unknown>[] | null>(null);
  const [pgEngineLabel, setPgEngineLabel] = useState("PostgreSQL PGlite WASM");

  // REST HTTP tester state
  const [httpMethod, setHttpMethod] = useState<"GET" | "POST" | "PATCH" | "DELETE">(
    template.sampleRequests?.[0]?.method ?? "POST"
  );
  const [httpPath, setHttpPath] = useState(
    template.sampleRequests?.[0]?.path ?? "/api/orders"
  );
  const [httpBody, setHttpBody] = useState(
    template.sampleRequests?.[0]?.body ?? '{"itemId":"sku-22","qty":2}'
  );

  // Jupyter Notebook cell outputs
  const [cellOutputs, setCellOutputs] = useState<Record<string, string>>({});

  useEffect(() => {
    let active = true;
    setFiles(template.files);
    const idx = template.files.findIndex((f) => f.path === template.defaultActiveFile);
    setActiveFileIdx(idx >= 0 ? idx : 0);
    setConsoleOut(`Loaded ${template.title}. Ready in <1s (${template.specLabel}).`);
    setRunError(false);
    setPgRows(null);
    setCompiledHtmlPreview("");
    setCellOutputs({});
    if (template.sampleRequests?.[0]) {
      setHttpMethod(template.sampleRequests[0].method);
      setHttpPath(template.sampleRequests[0].path);
      setHttpBody(template.sampleRequests[0].body ?? "");
    }

    void loadIdeDraftOffline(storageKey).then((saved) => {
      if (!active || !saved || saved.files.length === 0) return;
      setFiles(saved.files);
      setOfflineNote("Restored IndexedDB draft");
    });

    return () => {
      active = false;
    };
  }, [template, storageKey]);

  const activeFile = files[activeFileIdx] ?? files[0];
  const qualityReport = useMemo(() => analyzeCodeQuality(files), [files]);

  function handleCodeChange(next: string) {
    setFiles((prev) => {
      const updated = prev.map((f, idx) =>
        idx === activeFileIdx ? { ...f, content: next } : f
      );
      void saveIdeDraftOffline(storageKey, {
        files: updated,
        qualityReport,
      }).then((res) => {
        setOfflineNote(`Saved Offline (${res.latencyMs}ms)`);
      });
      return updated;
    });
  }

  async function transpileTsIfPossible(source: string): Promise<string> {
    try {
      const esbuild = await getEsbuildInitialized();
      const res = await esbuild.transform(source, { loader: "ts" });
      return res.code;
    } catch {
      return stripLightweightTypeScript(source);
    }
  }

  async function handleRunTemplate(forceHttpRoute = false) {
    const targetFile = forceHttpRoute
      ? files.find((f) => f.path === "routes/orders.ts") ??
        resolveRunnableTemplateFile(template, files, activeFile)
      : template.engine === "node-rest" &&
          activeFile &&
          !activeFile.path.endsWith(".md") &&
          !activeFile.path.endsWith(".json")
        ? activeFile
        : resolveRunnableTemplateFile(template, files, activeFile) ?? activeFile;

    if (!targetFile && template.engine !== "pyodide-notebook") return;
    setRunning(true);
    setRunError(false);
    try {
      if (template.engine === "pyodide-notebook" && template.notebookCells) {
        const nextOutputs: Record<string, string> = {};
        let anyErr = false;
        for (const cell of template.notebookCells) {
          if (cell.kind === "code") {
            const res = await runPythonInPyodide(cell.source);
            nextOutputs[cell.id] = res.output;
            if (!res.ok) anyErr = true;
          }
        }
        setCellOutputs(nextOutputs);
        setRunError(anyErr);
        setConsoleOut(`Executed ${Object.keys(nextOutputs).length} Jupyter Python cells.`);
        return;
      }

      if (!targetFile) return;

      if (template.engine === "esbuild-react") {
        try {
          const esbuild = await getEsbuildInitialized();
          const fileMap = new Map<string, ProjectRepoFile>();
          for (const f of files) {
            const normalized = f.path.replace(/^\/+/, "");
            fileMap.set(normalized, f);
          }

          const appTarget = files.find((f) => f.path.endsWith("App.tsx")) ?? targetFile;
          const entryScript = `import React from "react";\nimport { mountRoot } from "react";\nimport * as AppMod from "./${appTarget.path}";\nconst Target = AppMod.App || AppMod.default;\nconst container = document.getElementById("root");\nif (container && Target) mountRoot(Target, container);\n`;

          const built = await esbuild.build({
            stdin: {
              contents: entryScript,
              resolveDir: "/",
              loader: "tsx",
            },
            bundle: true,
            write: false,
            format: "iife",
            jsx: "transform",
            jsxFactory: "React.createElement",
            jsxFragment: "React.Fragment",
            plugins: [
              {
                name: "roleloop-virtual-fs",
                setup(build) {
                  build.onResolve({ filter: /^react(\/.*)?$/ }, () => ({
                    path: "react-shim",
                    namespace: "rl-shim",
                  }));
                  build.onLoad({ filter: /.*/, namespace: "rl-shim" }, () => ({
                    contents: MINI_REACT_SHIM_SOURCE,
                    loader: "js",
                  }));
                  build.onResolve({ filter: /^\./ }, (args) => {
                    const baseParts = (args.resolveDir || "/").split("/").filter(Boolean);
                    if (args.importer && args.importer.includes("/")) {
                      const impParts = args.importer.split("/").filter(Boolean);
                      impParts.pop();
                      baseParts.splice(0, baseParts.length, ...impParts);
                    }
                    for (const seg of args.path.split("/")) {
                      if (seg === "." || seg === "") continue;
                      if (seg === "..") baseParts.pop();
                      else baseParts.push(seg);
                    }
                    const joined = baseParts.join("/");
                    const candidates = [
                      joined,
                      `${joined}.tsx`,
                      `${joined}.ts`,
                      `${joined}.jsx`,
                      `${joined}.js`,
                    ];
                    const match = candidates.find((c) => fileMap.has(c));
                    return match
                      ? { path: match, namespace: "rl-vfs" }
                      : undefined;
                  });
                  build.onLoad({ filter: /.*/, namespace: "rl-vfs" }, (args) => {
                    const found = fileMap.get(args.path);
                    return {
                      contents: found?.content ?? "",
                      loader:
                        args.path.endsWith(".tsx")
                          ? "tsx"
                          : args.path.endsWith(".ts")
                            ? "ts"
                            : "jsx",
                    };
                  });
                },
              },
            ],
          });

          const outText = built.outputFiles?.[0]?.text ?? "";
          setCompiledHtmlPreview(buildReactBundleSrcdoc(outText));
          setConsoleOut(
            `esbuild-wasm bundled ${files.length} files (${outText.length} bytes JS) cleanly -> Live interactive React UI mounted!`
          );
        } catch (err) {
          const stripped = stripLightweightTypeScript(targetFile.content);
          setCompiledHtmlPreview(buildUiPreviewSrcdoc(targetFile.content));
          setConsoleOut(
            `Compiled TSX offline preview (${stripped.length} chars). Note: ${
              err instanceof Error ? err.message : "offline mode"
            }`
          );
        }
        return;
      }

      if (template.engine === "pglite-postgres") {
        try {
          const cdnUrl =
            "https://cdn.jsdelivr.net/npm/@electric-sql/pglite@0.6.2/dist/index.js";
          const mod = (await import(
            /* webpackIgnore: true */ cdnUrl
          )) as {
            PGlite: new () => {
              query: <T extends Record<string, unknown>>(
                sql: string
              ) => Promise<{ rows: T[] }>;
            };
          };
          const pg = new mod.PGlite();
          const statements = targetFile.content
            .split(";")
            .map((s) => s.trim())
            .filter(Boolean);
          let lastRows: Record<string, unknown>[] = [];
          for (const stmt of statements) {
            const res = await pg.query<Record<string, unknown>>(stmt);
            if (Array.isArray(res.rows) && res.rows.length > 0) {
              lastRows = res.rows;
            }
          }
          setPgEngineLabel("PostgreSQL PGlite WASM (Real Engine)");
          setPgRows(lastRows);
          setConsoleOut(
            `Executed ${statements.length} PostgreSQL statements via @electric-sql/pglite · Returned ${lastRows.length} rows.`
          );
        } catch {
          const cleanSql = targetFile.content.replace(/,\s*RANK\(\)\s+OVER\s*\([^)]*\)\s+AS\s+\w+/gi, "");
          const fallback = executeSandboxSql(cleanSql);
          setPgEngineLabel("SQL Sandbox Fallback");
          setPgRows(fallback.rows ?? []);
          setRunError(!fallback.ok);
          setConsoleOut(
            fallback.ok
              ? `Executed SQL (${fallback.latency}): ${fallback.plan ?? "OK"} · Returned ${(fallback.rows ?? []).length} rows.`
              : fallback.error ?? "SQL error"
          );
        }
        return;
      }

      if (template.engine === "mingo-mongo") {
        try {
          const { Aggregator } = await import("mingo");
          const pipeline = JSON.parse(targetFile.content) as Array<Record<string, unknown>>;
          const seedDocs = template.mongoCollectionSeed?.orders ?? [];
          const result = new Aggregator(pipeline).run(seedDocs as Record<string, unknown>[]);
          setConsoleOut(JSON.stringify(result, null, 2));
        } catch (err) {
          setRunError(true);
          setConsoleOut(
            `MongoDB Pipeline Error: ${err instanceof Error ? err.message : "Invalid JSON pipeline"}`
          );
        }
        return;
      }

      if (template.engine === "node-rest") {
        const routeFile = files.find((f) => f.path === "routes/orders.ts");
        const shouldSimulateHttp = forceHttpRoute || targetFile.path === routeFile?.path;
        if (shouldSimulateHttp && routeFile) {
          const compiledRoute = await transpileTsIfPossible(routeFile.content);
          const cleanRoute = compiledRoute.replace(/^\s*export\s+/gm, "");
          const harness = `${cleanRoute}\n;console.log("\\n--- HTTP ${httpMethod} ${httpPath} ---\\n" + JSON.stringify(handleRequest(${JSON.stringify(
            httpMethod
          )}, ${JSON.stringify(httpPath)}, ${httpBody || "undefined"}), null, 2));`;
          const res = await runJavaScriptInSandbox(harness);
          setRunError(!res.ok);
          setConsoleOut(res.output);
        } else {
          const compiledActive = await transpileTsIfPossible(targetFile.content);
          const res = await runJavaScriptInSandbox(compiledActive.replace(/^\s*export\s+/gm, ""));
          setRunError(!res.ok);
          setConsoleOut(res.output);
        }
        return;
      }

      if (template.engine === "java-sandbox" || targetFile.language === "java") {
        const javaRes = await runJavaInSandbox(targetFile.content);
        setRunError(!javaRes.ok);
        setConsoleOut(`[Java 17 Sandbox]\n${javaRes.output}`);
        return;
      }

      if (template.engine === "html-preview") {
        setCompiledHtmlPreview(buildCombinedHtmlSrcdoc(files, targetFile));
        setConsoleOut("Combined HTML + CSS + JS rendered cleanly into Live Browser Output!");
        return;
      }

      if (targetFile.language === "ts" || targetFile.language === "tsx" || targetFile.language === "js") {
        const compiled = await transpileTsIfPossible(targetFile.content);
        const res = await runJavaScriptInSandbox(compiled.replace(/^\s*export\s+/gm, ""));
        setRunError(!res.ok);
        setConsoleOut(`[JS/TS Sandbox · ${res.durationMs ?? 1}ms]\n${res.output}`);
        return;
      }

      const execFile: IdeFile = {
        path: targetFile.path,
        language:
          targetFile.language === "sql" ||
          targetFile.language === "python" ||
          targetFile.language === "html"
            ? targetFile.language
            : "ts",
        content: targetFile.content,
      };
      const res = await executeIdeFileInBrowser(execFile);
      setRunError(!res.ok);
      setConsoleOut(`[${res.runtimeLabel}]\n${res.output}`);
    } finally {
      setRunning(false);
    }
  }

  async function runNotebookCell(cellId: string, source: string) {
    setRunning(true);
    try {
      const res = await runPythonInPyodide(source);
      setCellOutputs((prev) => ({
        ...prev,
        [cellId]: res.output,
      }));
    } finally {
      setRunning(false);
    }
  }

  const liveHtmlSrcDoc = useMemo(() => {
    if (compiledHtmlPreview) return compiledHtmlPreview;
    if (template.engine === "html-preview") {
      return buildCombinedHtmlSrcdoc(files, activeFile);
    }
    return "";
  }, [compiledHtmlPreview, template.engine, files, activeFile]);

  return (
    <Card className="p-0 overflow-hidden border-2 border-[var(--ink)] bg-[#1E1E1E] text-[#D4D4D4] shadow-[var(--sh)]">
      {/* Studio Top Bar */}
      <div className="bg-[#252526] border-b border-[#333] px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <FileCode2 className="h-4 w-4 text-[#3794FF] shrink-0" />
          <span className="font-extrabold text-white">{template.title}</span>
          <Mark color={template.color} className="!text-[10px]">
            {template.badge}
          </Mark>
          <span className="hidden sm:inline-flex items-center gap-1 text-[10px] font-mono text-[#9CDCFE]">
            <HardDrive className="h-3 w-3" />
            {offlineNote}
          </span>
          <span
            className={`inline-flex items-center gap-1 rounded px-2 py-0.5 text-[10px] font-bold ${
              qualityReport.status === "Passed"
                ? "bg-[#1B3A24] text-[#6EE7B7]"
                : qualityReport.status === "Pending Review"
                  ? "bg-[#2D2D30] text-[#E5E7EB]"
                  : "bg-[#3C1B1E] text-[#FCA5A5]"
            }`}
          >
            <ShieldCheck className="h-3 w-3" />
            Quality: {qualityReport.status} (Sec {qualityReport.securityGrade})
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <Button
            size="sm"
            variant="primary"
            disabled={running}
            onClick={() => void handleRunTemplate()}
            className="!h-8 text-xs"
          >
            <Play className="h-3.5 w-3.5" />
            {running
              ? "Running..."
              : template.engine === "mingo-mongo"
                ? "Run Pipeline"
                : template.engine === "codespaces-heavy"
                  ? "Dry-Run File"
                  : "Run in Browser"}
          </Button>
          <button
            type="button"
            onClick={() =>
              void downloadWorkspaceAsZip(`roleloop-${template.id}.zip`, files)
            }
            className="rounded border border-[#444] bg-[#2D2D30] hover:bg-[#3A3A3D] text-white px-2.5 py-1.5 text-[11px] font-bold inline-flex items-center gap-1"
          >
            <Download className="h-3.5 w-3.5" />
            Download .ZIP
          </button>
          <a
            href={buildGitHubCodespacesUrl(template.id)}
            target="_blank"
            rel="noopener noreferrer"
            className="rounded bg-[#0E639C] hover:bg-[#1177BB] text-white px-2.5 py-1.5 text-[11px] font-bold inline-flex items-center gap-1 no-underline"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            Open in GitHub Codespaces
          </a>
          <button
            type="button"
            onClick={() => {
              setFiles(template.files);
              setOfflineNote("Reset to template starter");
            }}
            className="rounded border border-[#444] bg-[#2D2D30] hover:bg-[#3A3A3D] text-[#CCC] px-2 py-1.5 text-[11px] font-bold inline-flex items-center gap-1"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset
          </button>
        </div>
      </div>

      {/* Interactive Jupyter Cells OR Multi-File Studio */}
      {template.engine === "pyodide-notebook" && template.notebookCells ? (
        <div className="p-4 space-y-3 bg-[#181818]">
          {template.notebookCells.map((cell) =>
            cell.kind === "markdown" ? (
              <div
                key={cell.id}
                className="rounded border border-[#333] bg-[#252526] p-3 text-xs text-[#D4D4D4] whitespace-pre-wrap"
              >
                {cell.source}
              </div>
            ) : (
              <div
                key={cell.id}
                className="rounded border border-[#333] bg-[#1E1E1E] overflow-hidden"
              >
                <div className="flex items-center justify-between px-3 py-1.5 bg-[#252526] border-b border-[#333] text-[10px] font-mono">
                  <span className="text-[#9CDCFE]">In [{cell.id}]: Python 3.12 (Pyodide)</span>
                  <button
                    type="button"
                    disabled={running}
                    onClick={() => void runNotebookCell(cell.id, cell.source)}
                    className="rounded bg-[#2EA043] hover:bg-[#3FB950] text-white px-2 py-0.5 font-bold inline-flex items-center gap-1"
                  >
                    <Play className="h-3 w-3" />
                    Run Cell
                  </button>
                </div>
                <pre className="p-3 text-xs font-mono text-[#D4D4D4] overflow-x-hidden whitespace-pre-wrap break-words [overflow-wrap:anywhere]">
                  {cell.source}
                </pre>
                {cellOutputs[cell.id] && (
                  <div className="border-t border-[#333] bg-[#0D1F17] p-3 text-xs font-mono text-[#6EE7B7]">
                    {cellOutputs[cell.id]}
                  </div>
                )}
              </div>
            )
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12">
          {/* File Explorer */}
          <div className="lg:col-span-3 bg-[#252526] border-b lg:border-b-0 lg:border-r border-[#333] p-3 space-y-1.5">
            <p className="text-[10px] font-mono uppercase tracking-wider text-[#858585] font-bold">
              Template Files ({files.length})
            </p>
            {files.map((f, idx) => (
              <button
                key={f.path}
                type="button"
                onClick={() => setActiveFileIdx(idx)}
                className={`w-full text-left px-2.5 py-1.5 rounded text-xs font-mono truncate flex items-center justify-between gap-2 ${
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

            {template.engine === "node-rest" && (
              <div className="pt-3 border-t border-[#333] space-y-2">
                <p className="text-[10px] font-mono uppercase text-[#9CDCFE] font-bold">
                  HTTP Request Tester
                </p>
                {template.sampleRequests && template.sampleRequests.length > 0 && (
                  <select
                    aria-label="Choose preset API request"
                    onChange={(e) => {
                      const picked = template.sampleRequests?.[Number(e.target.value)];
                      if (!picked) return;
                      setHttpMethod(picked.method);
                      setHttpPath(picked.path);
                      setHttpBody(picked.body ?? "");
                    }}
                    className="w-full rounded border border-[#444] bg-[#1E1E1E] px-2 py-1 text-[11px] font-mono text-white"
                  >
                    {template.sampleRequests.map((sr, i) => (
                      <option key={`${sr.method}-${sr.path}-${i}`} value={i}>
                        {sr.method} {sr.path}
                      </option>
                    ))}
                  </select>
                )}
                <div className="flex gap-1">
                  {(["GET", "POST", "PATCH", "DELETE"] as const).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setHttpMethod(m)}
                      className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-bold ${
                        httpMethod === m ? "bg-[#0E639C] text-white" : "bg-[#1E1E1E] text-[#AAA]"
                      }`}
                    >
                      {m}
                    </button>
                  ))}
                </div>
                <input
                  value={httpPath}
                  onChange={(e) => setHttpPath(e.target.value)}
                  className="w-full rounded border border-[#444] bg-[#1E1E1E] px-2 py-1 text-xs font-mono text-white"
                  placeholder="/api/orders"
                />
                {httpMethod !== "GET" && (
                  <textarea
                    rows={2}
                    value={httpBody}
                    onChange={(e) => setHttpBody(e.target.value)}
                    className="w-full rounded border border-[#444] bg-[#1E1E1E] px-2 py-1 text-[11px] font-mono text-white whitespace-pre-wrap break-words [overflow-wrap:anywhere]"
                  />
                )}
                <button
                  type="button"
                  onClick={() => void handleRunTemplate(true)}
                  className="w-full rounded bg-[#2EA043] hover:bg-[#3FB950] text-white py-1 text-[11px] font-bold inline-flex items-center justify-center gap-1"
                >
                  <Send className="h-3 w-3" />
                  Send {httpMethod}
                </button>
              </div>
            )}

            {template.engine === "pglite-postgres" &&
              template.sqlStarterQueries &&
              template.sqlStarterQueries.length > 0 && (
                <div className="pt-3 border-t border-[#333] space-y-1.5">
                  <p className="text-[10px] font-mono uppercase text-[#9CDCFE] font-bold">
                    Quick SQL Snippets
                  </p>
                  <select
                    aria-label="Insert starter SQL snippet"
                    defaultValue=""
                    onChange={(e) => {
                      const q = template.sqlStarterQueries?.[Number(e.target.value)];
                      if (!q) return;
                      handleCodeChange(`${activeFile?.content ?? ""}\n\n${q}`);
                    }}
                    className="w-full rounded border border-[#444] bg-[#1E1E1E] px-2 py-1 text-[11px] font-mono text-white"
                  >
                    <option value="">+ Append SQL snippet...</option>
                    {template.sqlStarterQueries.map((q, idx) => (
                      <option key={q} value={idx}>
                        {q.slice(0, 40)}...
                      </option>
                    ))}
                  </select>
                </div>
              )}
          </div>

          {/* Code Editor + Output */}
          <div className="lg:col-span-9 min-w-0 flex flex-col">
            <div className="border-b border-[#333]">
              <MonacoCodeEditor
                value={activeFile?.content ?? ""}
                language={activeFile?.language ?? "ts"}
                onChange={handleCodeChange}
                onRun={() => void handleRunTemplate()}
                issues={qualityReport.issues.filter((i) => i.filePath === activeFile?.path)}
                height={290}
              />
            </div>

            {liveHtmlSrcDoc && (
              <div className="border-b border-[#333] bg-[#252526] p-3">
                <p className="text-[10px] font-mono uppercase text-[#C9BCF5] font-bold mb-1.5">
                  Live Browser Output
                </p>
                <iframe
                  title="Template Live Preview"
                  sandbox="allow-scripts"
                  srcDoc={liveHtmlSrcDoc}
                  className="w-full h-64 bg-white rounded border border-[#444]"
                />
              </div>
            )}

            {pgRows && pgRows.length > 0 && (
              <div className="border-b border-[#333] bg-[#141414] p-3 overflow-x-auto space-y-1.5">
                <div className="flex items-center gap-1.5 text-[10px] font-mono text-[#4EC9B0] uppercase">
                  <Database className="h-3.5 w-3.5" />
                  {pgEngineLabel} · {pgRows.length} rows
                </div>
                <table className="w-full text-left text-xs font-mono border-collapse">
                  <thead>
                    <tr className="border-b border-[#333] text-[#9CDCFE]">
                      {Object.keys(pgRows[0]).map((col) => (
                        <th key={col} className="py-1 pr-4">
                          {col}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {pgRows.map((row, rIdx) => (
                      <tr key={rIdx} className="border-b border-[#252526] text-[#D4D4D4]">
                        {Object.keys(pgRows[0]).map((col) => (
                          <td key={col} className="py-1 pr-4">
                            {String(row[col] ?? "")}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            <div className="bg-[#141414] p-3 text-xs font-mono space-y-1">
              <div className="flex items-center justify-between text-[10px] uppercase text-[#858585]">
                <span className="inline-flex items-center gap-1">
                  <Terminal className="h-3 w-3" /> Console &amp; Engine Output
                </span>
                <span className="inline-flex items-center gap-1 text-[#4EC9B0]">
                  <CheckCircle2 className="h-3 w-3" /> Quality Gate {qualityReport.status}
                </span>
              </div>
              <pre
                className={`whitespace-pre-wrap text-[11px] max-h-48 overflow-y-auto ${
                  runError ? "text-[#FCA5A5]" : "text-[#6EE7B7]"
                }`}
              >
                {consoleOut}
              </pre>
            </div>
          </div>
        </div>
      )}
    </Card>
  );
}
