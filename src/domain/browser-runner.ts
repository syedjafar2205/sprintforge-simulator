export interface BrowserRunResult {
  ok: boolean;
  output: string;
  runtime: "js-worker" | "pyodide" | "fallback";
}

/**
 * Executes JavaScript in an isolated Web Worker with a 2-second timeout.
 * Zero server cost.
 */
export function runJavaScriptInSandbox(code: string): Promise<BrowserRunResult> {
  return new Promise((resolve) => {
    if (typeof window === "undefined" || typeof Worker === "undefined") {
      resolve({
        ok: false,
        output: "Web Worker sandbox is only available in browser.",
        runtime: "fallback",
      });
      return;
    }

    const workerSource = `
      self.onmessage = function(e) {
        const logs = [];
        const console = {
          log: (...args) => logs.push(args.map(a => typeof a === 'object' ? JSON.stringify(a) : String(a)).join(' ')),
          error: (...args) => logs.push('ERROR: ' + args.map(String).join(' ')),
          warn: (...args) => logs.push('WARN: ' + args.map(String).join(' ')),
        };
        try {
          const fn = new Function('console', e.data);
          const ret = fn(console);
          if (ret !== undefined) logs.push(String(ret));
          self.postMessage({ ok: true, output: logs.join('\\n') || '(Executed cleanly — no console output)' });
        } catch (err) {
          self.postMessage({ ok: false, output: (err && err.stack) ? String(err.message) : String(err) });
        }
      };
    `;

    const blob = new Blob([workerSource], { type: "application/javascript" });
    const url = URL.createObjectURL(blob);
    const worker = new Worker(url);

    const timer = setTimeout(() => {
      worker.terminate();
      URL.revokeObjectURL(url);
      resolve({
        ok: false,
        output: "Execution timed out after 2000ms (infinite loop protection).",
        runtime: "js-worker",
      });
    }, 2000);

    worker.onmessage = (ev: MessageEvent<{ ok: boolean; output: string }>) => {
      clearTimeout(timer);
      worker.terminate();
      URL.revokeObjectURL(url);
      resolve({
        ok: ev.data.ok,
        output: ev.data.output,
        runtime: "js-worker",
      });
    };

    worker.onerror = (err) => {
      clearTimeout(timer);
      worker.terminate();
      URL.revokeObjectURL(url);
      resolve({
        ok: false,
        output: err.message || "Runtime error",
        runtime: "js-worker",
      });
    };

    worker.postMessage(code);
  });
}

interface PyodideInstance {
  runPythonAsync: (code: string) => Promise<unknown>;
  setStdout: (opts: { batched: (msg: string) => void }) => void;
  setStderr: (opts: { batched: (msg: string) => void }) => void;
}

declare global {
  interface Window {
    loadPyodide?: (opts: { indexURL: string }) => Promise<PyodideInstance>;
    __sprintforgePyodide?: PyodideInstance;
  }
}

async function getPyodide(): Promise<PyodideInstance | null> {
  if (typeof window === "undefined") return null;
  if (window.__sprintforgePyodide) return window.__sprintforgePyodide;

  if (!window.loadPyodide) {
    await new Promise<void>((resolve, reject) => {
      const script = document.createElement("script");
      script.src = "https://cdn.jsdelivr.net/pyodide/v0.27.2/full/pyodide.js";
      script.async = true;
      script.onload = () => resolve();
      script.onerror = () => reject(new Error("Pyodide CDN unavailable"));
      document.head.appendChild(script);
    });
  }

  if (!window.loadPyodide) return null;
  const pyodide = await window.loadPyodide({
    indexURL: "https://cdn.jsdelivr.net/pyodide/v0.27.2/full/",
  });
  window.__sprintforgePyodide = pyodide;
  return pyodide;
}

/**
 * Executes real Python in WebAssembly (Pyodide) inside the student's browser.
 * Falls back cleanly if offline/CDN-blocked.
 */
export async function runPythonInPyodide(code: string): Promise<BrowserRunResult> {
  try {
    const pyodide = await getPyodide();
    if (!pyodide) {
      return {
        ok: false,
        output: "Pyodide unavailable",
        runtime: "fallback",
      };
    }

    const lines: string[] = [];
    pyodide.setStdout({ batched: (msg) => lines.push(msg) });
    pyodide.setStderr({ batched: (msg) => lines.push(`STDERR: ${msg}`) });

    await pyodide.runPythonAsync(code);
    return {
      ok: true,
      output: lines.join("\n") || "(Executed cleanly in Pyodide Python 3.12)",
      runtime: "pyodide",
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.includes("CDN unavailable")) {
      return { ok: false, output: msg, runtime: "fallback" };
    }
    return {
      ok: false,
      output: msg,
      runtime: "pyodide",
    };
  }
}
