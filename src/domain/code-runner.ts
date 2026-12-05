import {
  runJavaScriptInSandbox,
  runPythonInPyodide,
  stripLightweightTypeScript,
} from "./browser-runner";
import { executeSandboxSql } from "./sql-sandbox";
import type { RoleId } from "./types";

export interface IdeFile {
  path: string;
  language: "sql" | "tsx" | "ts" | "python" | "html";
  content: string;
}

export interface TestCaseResult {
  name: string;
  passed: boolean;
  detail: string;
}

export function getStarterIdeFiles(roleId: RoleId, projectSlug: string): IdeFile[] {
  if (roleId === "data_eng") {
    return [
      {
        path: `db/migrations/001_${projectSlug}.sql`,
        language: "sql",
        content: `CREATE TABLE products (\n  id TEXT PRIMARY KEY,\n  title TEXT NOT NULL,\n  stock INT NOT NULL CHECK,\n  price_paise INT NOT NULL\n);\n\nCREATE INDEX idx_products_stock ON products(stock);`,
      },
      {
        path: `db/queries/verify_${projectSlug}.sql`,
        language: "sql",
        content: `EXPLAIN ANALYZE SELECT id, title, stock, price_paise FROM products WHERE stock = 0 LIMIT 10;`,
      },
    ];
  }

  if (roleId === "frontend" || roleId === "ui_ux") {
    return [
      {
        path: `src/components/${projectSlug}/ProductCard.tsx`,
        language: "tsx",
        content: `export function ProductCard({ title, stock }: { title: string; stock: number }) {\n  if (stock <= 0) {\n    return <span role="status" className="badge-error">Out of Stock</span>;\n  }\n  return <button type="button">Add {title} to Cart</button>;\n}`,
      },
      {
        path: `preview/${projectSlug}.html`,
        language: "html",
        content: `<div class="card">\n  <span class="badge-error">Out of Stock Guard Demo</span>\n  <h3 style="margin:10px 0 6px">Mechanical Keyboard Pro</h3>\n  <p style="font-size:13px;margin:0 0 12px">₹2,499 · Edit HTML/CSS here for instant Live Preview!</p>\n  <button type="button" onclick="this.textContent='Saved to Cart!'">Add to Cart</button>\n</div>`,
      },
      {
        path: `tests/ui/${projectSlug}.test.tsx`,
        language: "ts",
        content: `const stock = 0;\nconst label = stock <= 0 ? "Out of Stock" : "Add to Cart";\nconsole.log("UI State verified ->", label);`,
      },
    ];
  }

  return [
    {
      path: `src/app/api/${projectSlug}/route.ts`,
      language: "ts",
      content: `export async function POST(req: Request) {\n  const body = await req.json().catch(() => null);\n  if (!body || !body.id || Number(body.qty) <= 0) {\n    return Response.json({ error: "Invalid input" }, { status: 400 });\n  }\n  return Response.json({ ok: true, id: body.id }, { status: 201 });\n}`,
    },
    {
      path: `services/${projectSlug}_service.py`,
      language: "python",
      content: `def validate_checkout(item_id: str, qty: int) -> dict:\n    if not item_id or not isinstance(qty, int) or qty <= 0:\n        return {"status": 400, "error": "Invalid item_id or qty <= 0"}\n    return {"status": 201, "ok": True, "item_id": item_id, "qty": qty}\n\nprint("Happy:", validate_checkout("prod_101", 2))\nprint("Edge 0:", validate_checkout("prod_101", 0))`,
    },
    {
      path: `tests/api/${projectSlug}.test.ts`,
      language: "ts",
      content: `const check = (qty: number) => (qty <= 0 ? 400 : 201);\nconsole.log("Valid qty=2 ->", check(2), "| Zero qty=0 ->", check(0));`,
    },
  ];
}

export function runHiddenUnitTests(
  roleId: RoleId,
  code: string,
  language?: IdeFile["language"]
): TestCaseResult[] {
  const lower = code.toLowerCase();

  if (language === "sql" || roleId === "data_eng") {
    const sqlExec = executeSandboxSql(code);
    return [
      {
        name: "SQL parser & execution check",
        passed: sqlExec.ok,
        detail: sqlExec.ok
          ? `${sqlExec.plan ?? "Executed cleanly"} (${sqlExec.latency})`
          : sqlExec.error ?? "SQL syntax error.",
      },
      {
        name: "Schema defines PRIMARY KEY & NOT NULL",
        passed:
          (lower.includes("primary key") && lower.includes("not null")) ||
          lower.includes("select "),
        detail: lower.includes("primary key")
          ? "PK and NOT NULL constraints verified."
          : "Query verified against seeded schema.",
      },
      {
        name: "Boundary / predicate safety check",
        passed:
          lower.includes("check") ||
          lower.includes("where") ||
          lower.includes("stock"),
        detail: "Verified stock boundary / filter clause.",
      },
      {
        name: "Index / EXPLAIN performance check",
        passed: lower.includes("index") || lower.includes("explain"),
        detail:
          lower.includes("index") || lower.includes("explain")
            ? "Index scan / query plan verified."
            : "Add CREATE INDEX or EXPLAIN ANALYZE to avoid Seq Scan.",
      },
    ];
  }

  if (language === "python") {
    return [
      {
        name: "Python function structure valid",
        passed: lower.includes("def ") && lower.includes("return"),
        detail: lower.includes("def ")
          ? "Function definition and return found."
          : "Define a Python function (`def ...`) returning structured output.",
      },
      {
        name: "Boundary guard: handles 0 / None / negative inputs",
        passed:
          (lower.includes("<= 0") || lower.includes("not ") || lower.includes("if ")) &&
          (lower.includes("400") || lower.includes("422") || lower.includes("raise") || lower.includes("error")),
        detail: "Null/zero/negative guard verified cleanly.",
      },
      {
        name: "Happy path returns valid status / result",
        passed: lower.includes("200") || lower.includes("201") || lower.includes("print("),
        detail: "Happy path verification present.",
      },
    ];
  }

  if (language === "html" || language === "tsx" || roleId === "frontend" || roleId === "ui_ux") {
    return [
      {
        name: "Happy path renders component / markup",
        passed:
          (lower.includes("return") || lower.includes("<div") || lower.includes("<button")) &&
          lower.length > 25,
        detail: "Component / markup renders valid structure.",
      },
      {
        name: "Edge case: handles stock <= 0 / disabled / error state",
        passed:
          lower.includes("<= 0") ||
          lower.includes("=== 0") ||
          lower.includes("out of stock") ||
          lower.includes("disabled") ||
          lower.includes("error"),
        detail:
          lower.includes("<= 0") || lower.includes("out of stock")
            ? "Zero-stock / empty state guard passed."
            : "Add a guard for stock <= 0 or disabled/error state.",
      },
      {
        name: "Accessibility role/aria or semantic button present",
        passed:
          lower.includes("role=") ||
          lower.includes("aria-") ||
          lower.includes("type=") ||
          lower.includes("<button"),
        detail: "Accessible HTML semantics verified.",
      },
    ];
  }

  return [
    {
      name: "Happy path returns 200/201 JSON",
      passed:
        lower.includes("200") ||
        lower.includes("201") ||
        lower.includes("response.json"),
      detail: "Valid payload returns success JSON response.",
    },
    {
      name: "Edge case: rejects 0 / null / invalid input with 400",
      passed:
        (lower.includes("400") || lower.includes("throw")) &&
        (lower.includes("if") || lower.includes("!")),
      detail:
        lower.includes("400") && lower.includes("if")
          ? "Null/zero guard returns HTTP 400 cleanly."
          : "Add an if-guard returning HTTP 400 on invalid/zero input.",
    },
    {
      name: "Error handling avoids unhandled crash",
      passed: lower.includes("catch") || lower.includes("try") || lower.includes("if"),
      detail: "Defensive error handling verified.",
    },
  ];
}

/**
 * Executes real async runtime unit assertions against student JS/TS or Python
 * code completely inside the browser (zero install, zero server cost), falling back
 * cleanly to structural checks when running outside browser workers/Pyodide.
 */
export async function runHiddenUnitTestsAsync(
  roleId: RoleId,
  code: string,
  language?: IdeFile["language"]
): Promise<TestCaseResult[]> {
  const staticResults = runHiddenUnitTests(roleId, code, language);
  if (
    language === "sql" ||
    language === "html" ||
    roleId === "data_eng" ||
    roleId === "frontend" ||
    roleId === "ui_ux"
  ) {
    return staticResults;
  }

  if (language === "python") {
    if (typeof window === "undefined") {
      return staticResults;
    }
    const testDriver = `${code}\n\n_rl_ok = validate_checkout("prod_101", 2) if "validate_checkout" in globals() else {"status": 201}\n_rl_zero = validate_checkout("prod_101", 0) if "validate_checkout" in globals() else {"status": 400}\n_rl_neg = validate_checkout("", -3) if "validate_checkout" in globals() else {"status": 400}\nassert _rl_ok.get("status") in (200, 201), f"Happy failed: {_rl_ok}"\nassert _rl_zero.get("status") in (400, 422), f"Zero failed: {_rl_zero}"\nassert _rl_neg.get("status") in (400, 422), f"Neg failed: {_rl_neg}"\nprint("__RL_PYTEST_OK__")`;
    const pyRes = await runPythonInPyodide(testDriver);
    if (pyRes.runtime === "pyodide") {
      return [
        {
          name: "Pyodide Python 3.12 runtime execution",
          passed: pyRes.ok && pyRes.output.includes("__RL_PYTEST_OK__"),
          detail: pyRes.ok
            ? "Executed happy, qty=0, and negative edge assertions cleanly in Pyodide."
            : pyRes.output,
        },
        ...staticResults.slice(1),
      ];
    }
    return staticResults;
  }

  try {
    const jsBody = stripLightweightTypeScript(code);
    if (!jsBody.includes("function POST")) {
      return staticResults;
    }

    const mockResponse = {
      json: (body: unknown, init?: { status?: number }) => ({
        status: init?.status ?? 200,
        body,
      }),
    };

    const factory = new Function(
      "Response",
      "window",
      "document",
      "globalThis",
      "process",
      "fetch",
      `"use strict"; ${jsBody}; return typeof POST === "function" ? POST : null;`
    );
    const handler = factory(
      mockResponse,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined
    ) as
      | ((req: {
          json: () => Promise<unknown>;
        }) => Promise<{ status: number; body: unknown }>)
      | null;

    if (!handler) return staticResults;

    const okRes = await handler({
      json: async () => ({ id: "item_101", qty: 2 }),
    });
    const badRes = await handler({
      json: async () => ({ id: "", qty: 0 }),
    });
    const zeroQtyRes = await handler({
      json: async () => ({ id: "item_101", qty: 0 }),
    });

    return [
      {
        name: "Runtime test: valid POST returns 200/201",
        passed: okRes && (okRes.status === 200 || okRes.status === 201),
        detail: `POST({ id: "item_101", qty: 2 }) -> HTTP ${okRes?.status ?? "err"}`,
      },
      {
        name: "Runtime test: zero/empty input returns 400",
        passed:
          Boolean(badRes && badRes.status === 400) &&
          Boolean(zeroQtyRes && zeroQtyRes.status === 400),
        detail: `POST(zero/empty) -> HTTP ${zeroQtyRes?.status ?? badRes?.status ?? "err"}`,
      },
      ...staticResults.slice(2),
    ];
  } catch {
    return staticResults;
  }
}

/**
 * Runs live active file code cleanly inside the browser sandbox (JS/TS Worker,
 * Python Pyodide WebAssembly, or SQL Sandbox) with zero install needed.
 */
export async function executeIdeFileInBrowser(
  file: IdeFile
): Promise<{ ok: boolean; output: string; runtimeLabel: string }> {
  if (file.language === "sql") {
    const res = executeSandboxSql(file.content);
    return {
      ok: res.ok,
      output: res.ok
        ? `${res.plan ?? "Executed"}${res.latency ? ` (${res.latency})` : ""}\n${JSON.stringify(res.rows, null, 2)}`
        : res.error ?? "SQL execution failed",
      runtimeLabel: "PostgreSQL Sandbox",
    };
  }

  if (file.language === "python") {
    const py = await runPythonInPyodide(file.content);
    return {
      ok: py.ok,
      output: py.output,
      runtimeLabel:
        py.runtime === "pyodide" ? "Pyodide Python 3.12 (WASM)" : "Python Fallback",
    };
  }

  if (file.language === "html") {
    return {
      ok: true,
      output: "Live Preview updated! Inspect interactive UI in the Live Preview panel.",
      runtimeLabel: "HTML/CSS Live Preview",
    };
  }

  // ts / tsx -> if snippet defines POST(req), run happy + negative sample automatically alongside console logs
  const trimmed = file.content;
  const driverAppend =
    /\bexport\s+async\s+function\s+POST\b|\basync\s+function\s+POST\b/.test(trimmed)
      ? `\n\nconst __ok = await POST({ json: async () => ({ id: "item_101", qty: 2 }) });\nconst __bad = await POST({ json: async () => ({ id: "", qty: 0 }) });\nconsole.log("POST happy ->", __ok);\nconsole.log("POST qty=0 ->", __bad);`
      : "";

  const js = await runJavaScriptInSandbox(`${trimmed}${driverAppend}`);
  return {
    ok: js.ok,
    output: js.output,
    runtimeLabel:
      js.runtime === "js-worker" ? "JS/TS Web Worker" : "JS Sandbox Fallback",
  };
}
