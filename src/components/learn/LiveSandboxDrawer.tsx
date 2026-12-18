"use client";

import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Play, RotateCcw, Sparkles, Terminal, Trash2, X } from "lucide-react";
import {
  runJavaInSandbox,
  runJavaScriptInSandbox,
  runPythonInPyodide,
  runSqlInBrowserWasm,
  type BrowserRunResult,
} from "../../domain/browser-runner";
import { CodeEditorBox } from "../roleloop/CodeEditorBox";
import { Button, Label, Mark } from "../roleloop/ui";
import { useDialogFocusTrap } from "../roleloop/useDialogFocusTrap";

export type SandboxLang = "java" | "python" | "sql" | "javascript";

export interface LiveSandboxDrawerProps {
  open: boolean;
  onClose: () => void;
  lang: SandboxLang;
  onLangChange: (lang: SandboxLang) => void;
  code: string;
  onCodeChange: (next: string) => void;
  defaultCode: string;
  lessonTitle?: string;
  isJavaAlgoContext?: boolean;
  pythonEquivalentCode?: string;
}

/**
 * Collapsible right-hand live browser execution drawer supporting Python (Pyodide),
 * SQL (SQLite WASM + /api/tools/sql offline fallback note), and JS/TS (Web Worker).
 */
export function LiveSandboxDrawer({
  open,
  onClose,
  lang,
  onLangChange,
  code,
  onCodeChange,
  defaultCode,
  lessonTitle,
  isJavaAlgoContext = false,
  pythonEquivalentCode,
}: LiveSandboxDrawerProps) {
  const [stdinText, setStdinText] = useState("");
  const [running, setRunning] = useState(false);
  const [result, setResult] = useState<{
    ok: boolean;
    output: string;
    runtimeLabel: string;
    durationMs?: number;
    fallbackNote?: string;
  } | null>(null);
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const outputRef = useRef<HTMLDivElement | null>(null);

  useDialogFocusTrap(open, dialogRef, undefined, onClose);

  useEffect(() => {
    setResult(null);
  }, [lang, lessonTitle, defaultCode]);

  useEffect(() => {
    if (result && outputRef.current) {
      outputRef.current.scrollIntoView({ behavior: "smooth", block: "end" });
    }
  }, [result]);

  if (!open || typeof document === "undefined") return null;

  async function executeCode(targetLang: SandboxLang, sourceCode: string) {
    setRunning(true);
    try {
      if (targetLang === "java") {
        const javaRes = await runJavaInSandbox(sourceCode, stdinText);
        setResult({
          ok: javaRes.ok,
          output: javaRes.output,
          runtimeLabel: "Java 17 Browser Console",
          durationMs: javaRes.durationMs,
        });
        return;
      }

      if (targetLang === "python") {
        const res: BrowserRunResult = await runPythonInPyodide(sourceCode, stdinText);
        setResult({
          ok: res.ok,
          output: res.output,
          runtimeLabel: res.runtime === "pyodide" ? "Pyodide Python 3.12 (WASM)" : "Python Fallback",
          durationMs: res.durationMs,
          fallbackNote:
            res.runtime === "fallback"
              ? "Pyodide CDN could not be reached offline. Connect online once to cache Python WASM."
              : undefined,
        });
        return;
      }

      if (targetLang === "sql") {
        const wasmRes = await runSqlInBrowserWasm(sourceCode);
        if (wasmRes.runtime !== "fallback") {
          setResult({
            ok: wasmRes.ok,
            output: wasmRes.output,
            runtimeLabel: "SQLite WASM (Browser)",
            durationMs: wasmRes.durationMs,
          });
          return;
        }

        // Offline / CDN-blocked fallback to /api/tools/sql
        try {
          const apiRes = await fetch("/api/tools/sql", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ sql: sourceCode }),
          });
          const data = (await apiRes.json()) as {
            ok?: boolean;
            error?: string;
            plan?: string;
            latency?: string;
            rows?: Array<Record<string, unknown>>;
          };
          if (apiRes.ok && data.ok) {
            setResult({
              ok: true,
              output: `${data.plan ?? "Executed"} (${data.latency ?? "server"})\n${JSON.stringify(data.rows ?? [], null, 2)}`,
              runtimeLabel: "/api/tools/sql Fallback",
              fallbackNote:
                "Browser SQLite WASM CDN unavailable — executed safely via /api/tools/sql fallback.",
            });
          } else {
            setResult({
              ok: false,
              output: data.error ?? `SQL fallback error (HTTP ${apiRes.status})`,
              runtimeLabel: "/api/tools/sql Fallback",
              fallbackNote:
                "Browser SQLite WASM CDN is offline and /api/tools/sql returned an error.",
            });
          }
        } catch {
          setResult({
            ok: false,
            output: wasmRes.output || "SQLite WASM unavailable offline.",
            runtimeLabel: "Offline Fallback",
            fallbackNote:
              "Offline note: Browser SQLite WASM CDN is unreachable and /api/tools/sql fallback could not connect.",
          });
        }
        return;
      }

      const jsRes = await runJavaScriptInSandbox(sourceCode);
      setResult({
        ok: jsRes.ok,
        output: jsRes.output,
        runtimeLabel: "Isolated JS/TS Web Worker",
        durationMs: jsRes.durationMs,
      });
    } finally {
      setRunning(false);
    }
  }

  function handleLoadAndRunPython() {
    if (!pythonEquivalentCode) return;
    onLangChange("python");
    onCodeChange(pythonEquivalentCode);
    void executeCode("python", pythonEquivalentCode);
  }

  return createPortal(
    <div
      ref={dialogRef}
      tabIndex={-1}
      className="fixed inset-0 z-[115] flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label="Live browser code and SQL sandbox"
    >
      <div
        className="fixed inset-0 bg-black/50 backdrop-blur-[2px]"
        onClick={onClose}
        aria-hidden="true"
      />
      <aside className="relative z-10 flex h-dvh w-full md:w-1/2 max-w-none flex-col border-l-2 border-[var(--ink)] bg-[var(--surface)] shadow-[var(--sh-xl)] pt-[env(safe-area-inset-top,0px)] pb-[env(safe-area-inset-bottom,0px)] overscroll-contain">
        {/* Drawer Header */}
        <div className="flex items-center justify-between gap-2 border-b-2 border-[var(--ink)] bg-[var(--paper-2)] px-4 py-3">
          <div className="min-w-0 space-y-0.5">
            <div className="flex items-center gap-1.5">
              <Mark color="mint" className="!text-[10px]">
                <Terminal className="h-3 w-3" />
                Live Browser Sandbox
              </Mark>
              <Mark color="surface" className="!text-[10px]">
                Zero Install
              </Mark>
            </div>
            {lessonTitle && (
              <p className="text-xs font-extrabold text-[var(--ink)] truncate">
                {lessonTitle}
              </p>
            )}
          </div>
          <Button
            type="button"
            size="sm"
            onClick={onClose}
            aria-label="Close live sandbox"
            className="!h-8 !w-8 !p-0 shrink-0"
          >
            <X className="h-4 w-4" />
          </Button>
        </div>

        <div className="flex-1 overflow-y-auto overscroll-contain p-4 pb-[calc(2rem+env(safe-area-inset-bottom,0px))] space-y-3">
          {/* Language Switcher */}
          {/* Active Language Header & Reset (locked to lesson language so code always matches runner) */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="inline-flex items-center gap-1.5 rounded-[var(--r-sm)] border-2 border-[var(--ink)] bg-[var(--accent)] px-2.5 py-1 text-[11px] font-extrabold text-white shadow-[1px_1px_0_var(--ink)]">
                {lang === "java"
                  ? "Java 17"
                  : lang === "python"
                    ? "Python (Pyodide)"
                    : lang === "sql"
                      ? "SQL (WASM)"
                      : "JS / TS (Worker)"}
              </span>
              {lang === "java" && isJavaAlgoContext && pythonEquivalentCode && (
                <Button
                  type="button"
                  size="sm"
                  onClick={handleLoadAndRunPython}
                  disabled={running}
                  className="!text-[11px]"
                >
                  Switch to Python
                </Button>
              )}
            </div>
            <Button
              type="button"
              size="sm"
              onClick={() => {
                onCodeChange(defaultCode);
                setResult(null);
              }}
              className="!text-[11px]"
            >
              <RotateCcw className="h-3 w-3" />
              Reset
            </Button>
          </div>

          {lang === "java" && isJavaAlgoContext && pythonEquivalentCode && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-[var(--r-sm)] border border-[var(--line-mid)] bg-[var(--paper-2)] px-3 py-2 text-[11px]">
              <span className="font-bold text-[var(--ink-2)] flex items-center gap-1.5">
                <Sparkles className="h-3.5 w-3.5 text-[var(--accent)]" />
                Java 17 Trace Console ready (preloaded with sample <code>nums</code> &amp; <code>target</code>).
              </span>
              <Button
                type="button"
                size="sm"
                onClick={handleLoadAndRunPython}
                disabled={running}
                className="!h-7 !text-[10.5px]"
              >
                Also Run in Python
              </Button>
            </div>
          )}

          {lang === "sql" && (
            <div className="rounded-[var(--r-sm)] border border-[var(--line-mid)] bg-[var(--paper-2)] px-3 py-2 text-[11px] font-mono text-[var(--ink-2)]">
              Pre-seeded tables: <strong>products</strong>(id, title, category, stock, price_paise), <strong>orders</strong>(id, user_id, product_id, total_paise, status), <strong>users</strong>(id, name, tier). Falls back to <code>/api/tools/sql</code> if offline.
            </div>
          )}

          {/* Editor */}
          <div className="overflow-hidden rounded-[12px] border-2 border-[var(--ink)] shadow-[var(--sh-sm)]">
            <CodeEditorBox
              value={code}
              language={lang}
              onChange={onCodeChange}
              onRun={() => void executeCode(lang, code)}
              rows={13}
              ariaLabel="Live sandbox code editor"
              placeholder={
                lang === "sql"
                  ? "SELECT title, stock FROM products WHERE stock = 0;"
                  : lang === "java"
                    ? 'System.out.println("Hello Java 17!");'
                    : lang === "python"
                      ? "print('Hello from Pyodide!')"
                      : "console.log('Hello from JS Worker!');"
              }
            />
          </div>

          {(lang === "python" || lang === "java") && (
            <div className="space-y-1">
              <Label htmlFor="sandbox-stdin">Optional stdin (one line per input() call)</Label>
              <input
                id="sandbox-stdin"
                type="text"
                value={stdinText}
                onChange={(e) => setStdinText(e.target.value)}
                placeholder="e.g. 5"
                className="rl-input !py-1.5 !text-xs font-mono"
              />
            </div>
          )}

          {/* Action Buttons */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Button
              type="button"
              variant="accent"
              accentColor="acid"
              onClick={() => void executeCode(lang, code)}
              disabled={running || !code.trim()}
            >
              <Play className="h-3.5 w-3.5" />
              {running ? "Running..." : `Run ${lang.toUpperCase()} Live`}
            </Button>
            {result && (
              <Button
                type="button"
                size="sm"
                onClick={() => setResult(null)}
                className="!text-xs"
              >
                <Trash2 className="h-3 w-3" />
                Clear Output
              </Button>
            )}
          </div>

          {/* Output Console */}
          {result && (
            <div
              ref={outputRef}
              className="rounded-[var(--r)] border-2 border-[var(--ink)] bg-[var(--paper)] p-3 space-y-2 scroll-mb-6"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <Mark color={result.ok ? "acid" : "coral"} className="!text-[10px]">
                    {result.ok ? "EXECUTED" : "ERROR"}
                  </Mark>
                  <span className="font-mono text-[10px] font-bold text-[var(--ink-2)]">
                    {result.runtimeLabel}
                    {typeof result.durationMs === "number" ? ` · ${result.durationMs}ms` : ""}
                  </span>
                </div>
              </div>
              {result.fallbackNote && (
                <p className="rounded border border-[var(--line-mid)] bg-[var(--yellow)] text-[#111] px-2.5 py-1.5 text-[11px] font-bold">
                  {result.fallbackNote}
                </p>
              )}
              <pre className="rounded-[var(--r-sm)] border border-[var(--ink)] bg-[#1B1B1A] text-[#F5F2EA] p-3 text-xs font-mono overflow-x-hidden overflow-y-auto max-h-[50dvh] sm:max-h-72 whitespace-pre-wrap break-words [overflow-wrap:anywhere]">
                {result.output}
              </pre>
            </div>
          )}
        </div>
      </aside>
    </div>,
    document.body
  );
}
