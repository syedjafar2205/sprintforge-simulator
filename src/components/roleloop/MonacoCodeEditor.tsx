"use client";

import React, { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import type { IdeFileLanguage, QualityIssue } from "../../domain/types";
import { CodeEditorBox } from "./CodeEditorBox";

const MonacoEditor = dynamic(() => import("@monaco-editor/react"), {
  ssr: false,
});

function mapMonacoLanguage(lang: IdeFileLanguage | string): string {
  switch (lang) {
    case "tsx":
    case "ts":
      return "typescript";
    case "js":
      return "javascript";
    case "css":
      return "css";
    case "python":
      return "python";
    case "sql":
      return "sql";
    case "html":
      return "html";
    case "json":
      return "json";
    case "md":
      return "markdown";
    case "java":
      return "java";
    case "xml":
      return "xml";
    case "yaml":
      return "yaml";
    default:
      return "typescript";
  }
}

export function MonacoCodeEditor({
  id,
  value,
  language,
  onChange,
  onRun,
  height = 300,
  issues = [],
  ariaLabel = "RoleLoop code editor",
  forcePlainFallback = false,
}: {
  id?: string;
  value: string;
  language: IdeFileLanguage | string;
  onChange: (next: string) => void;
  onRun?: () => void;
  height?: number;
  issues?: QualityIssue[];
  ariaLabel?: string;
  forcePlainFallback?: boolean;
}) {
  const [isDarkTheme, setIsDarkTheme] = useState(true);
  const [monacoReady, setMonacoReady] = useState(false);
  const [monacoFailed, setMonacoFailed] = useState(false);
  const [viewportCompactHeight, setViewportCompactHeight] = useState(false);
  const [isNarrowViewport, setIsNarrowViewport] = useState(false);

  useEffect(() => {
    const syncNarrow = () => {
      const narrow = window.innerWidth < 640;
      setIsNarrowViewport(narrow);
      editorRef.current?.updateOptions({
        fontSize: narrow ? 16 : 13,
        lineHeight: narrow ? 24 : 20,
      });
    };
    syncNarrow();
    window.addEventListener("resize", syncNarrow, { passive: true });
    return () => window.removeEventListener("resize", syncNarrow);
  }, []);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const monacoRef = useRef<any>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const editorRef = useRef<any>(null);

  useEffect(() => {
    const sync = () => {
      const rootDark =
        document.documentElement.classList.contains("dark") ||
        document.documentElement.getAttribute("data-theme") === "dark";
      setIsDarkTheme(rootDark);
    };
    sync();
    const obs = new MutationObserver(sync);
    obs.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class", "data-theme"],
    });
    const syncLandscape = () => {
      setViewportCompactHeight(window.innerHeight <= 540 && window.innerWidth > window.innerHeight);
      setIsNarrowViewport(window.innerWidth < 640);
    };
    syncLandscape();
    window.addEventListener("resize", syncLandscape);
    return () => {
      obs.disconnect();
      window.removeEventListener("resize", syncLandscape);
    };
  }, []);

  useEffect(() => {
    if (!monacoRef.current || !editorRef.current) return;
    const model = editorRef.current.getModel?.();
    if (!model) return;
    const monaco = monacoRef.current;
    const markers = issues.map((issue) => ({
      startLineNumber: Math.max(1, issue.line),
      startColumn: 1,
      endLineNumber: Math.max(1, issue.line),
      endColumn: 80,
      message: `[${issue.rule}] ${issue.title} — ${issue.beginnerHint}`,
      severity:
        issue.severity === "blocker" || issue.severity === "high"
          ? monaco.MarkerSeverity.Error
          : issue.severity === "medium"
            ? monaco.MarkerSeverity.Warning
            : monaco.MarkerSeverity.Info,
    }));
    monaco.editor.setModelMarkers(model, "roleloop-quality-gate", markers);
  }, [issues, value, language]);

  if (forcePlainFallback || monacoFailed) {
    return (
      <CodeEditorBox
        id={id}
        rows={11}
        value={value}
        onChange={onChange}
        onRun={onRun}
        ariaLabel={ariaLabel}
      />
    );
  }

  const effectiveHeight = viewportCompactHeight ? Math.min(height, 195) : height;

  return (
    <div className="relative w-full" style={{ minHeight: `${effectiveHeight}px` }}>
      {!monacoReady && (
        <div className="w-full">
          <CodeEditorBox
            id={id}
            rows={viewportCompactHeight ? 7 : 11}
            value={value}
            onChange={onChange}
            onRun={onRun}
            ariaLabel={ariaLabel}
          />
        </div>
      )}
      <div className={monacoReady ? "block" : "hidden"}>
        <MonacoEditor
          height={`${effectiveHeight}px`}
          language={mapMonacoLanguage(language)}
          theme={isDarkTheme ? "vs-dark" : "light"}
          value={value}
          onChange={(val) => onChange(val ?? "")}
          loading={null}
          onMount={(editor, monaco) => {
            editorRef.current = editor;
            monacoRef.current = monaco;
            try {
              monaco.languages?.typescript?.typescriptDefaults?.setDiagnosticsOptions({
                noSemanticValidation: true,
                noSuggestionDiagnostics: true,
              });
              monaco.languages?.typescript?.javascriptDefaults?.setDiagnosticsOptions({
                noSemanticValidation: true,
                noSuggestionDiagnostics: true,
              });
            } catch {
              // ignore non-TS language worker init errors
            }
            setMonacoReady(true);
            if (onRun) {
              editor.addCommand(
                monaco.KeyMod.CtrlCmd | monaco.KeyCode.Enter,
                () => onRun()
              );
            }
          }}
          onValidate={(markers) => {
            if (!markers) setMonacoFailed(false);
          }}
          options={{
            minimap: { enabled: false },
            // Keep >=16px on phones so iOS Safari never auto-zooms when tapping the editor
            fontSize: isNarrowViewport ? 16 : 13,
            lineHeight: isNarrowViewport ? 24 : 20,
            tabSize: 2,
            automaticLayout: true,
            scrollBeyondLastLine: false,
            wordWrap: "on",
            wrappingStrategy: "advanced",
            wrappingIndent: "same",
            scrollbar: { horizontal: "hidden" },
            ...(isNarrowViewport
              ? { glyphMargin: false, folding: false, lineNumbersMinChars: 3 }
              : {}),
            suggestOnTriggerCharacters: true,
            quickSuggestions: true,
            padding: { top: 10, bottom: 10 },
          }}
        />
      </div>
    </div>
  );
}
