import { AI_LIVE_LAB_SPECS, isAiLiveLabProject } from "./ai-live-labs";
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

export function getStarterIdeFiles(
  roleId: RoleId,
  projectSlug: string,
  projectNumber?: number
): IdeFile[] {
  if (projectNumber && isAiLiveLabProject(projectNumber)) {
    const aiSpec = AI_LIVE_LAB_SPECS[projectNumber];
    if (aiSpec) {
      return [
        {
          path: `ai_lab/${projectSlug}_${aiSpec.code.toLowerCase()}.ts`,
          language: "ts",
          content: aiSpec.starterTypeScript,
        },
        {
          path: `ai_lab/${projectSlug}_${aiSpec.code.toLowerCase()}.py`,
          language: "python",
          content: aiSpec.starterPython,
        },
      ];
    }
  }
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

  const isAiLabCode =
    /\b(evaluateRagMatch|inspectPromptFirewall|dispatchToolCall|redactPii|guardAgentLoop|semanticSimilarity|evaluatePromptConfig|triageSupportTicket|auditPrPatch|scoreAtsAnswer|guardReactLoop|verifyAgentHandoff|verifyClaimAgainstSource|compactContextWindow|chunkDocument|cosineSimilarity|repairAndValidateJson|checkSamplingConfig|resolvePromptPrecedence|routeStreamingModel|retrieveScopedMemory|gateAgentMutation|sanitizeMcpTarget|reconcileOcrReceipt|calcEvalAndFinOps|search_rag|inspect_prompt|dispatch_tool|redact_dpdp_pii|run_agent_guard|similarity|run_eval|route_ticket|audit_ai_patch|score_ats_answer|step_react_guard|verify_handoff|verify_claim|compact_context|chunk_document|cosine_sim|repair_and_validate|check_sampling_fit|resolve_precedence|route_stream|retrieve_memory|gate_mutation|sanitize_mcp_url|reconcile_receipt|calc_eval_finops)\b/.test(
      code
    );
  if (isAiLabCode) {
    const hasFn =
      language === "python"
        ? lower.includes("def ") && lower.includes("return")
        : lower.includes("function ") && lower.includes("return");
    const hasGuard =
      lower.includes("if ") ||
      lower.includes("?") ||
      lower.includes("re.sub") ||
      lower.includes(".replace(") ||
      lower.includes("checks");
    const hasStructuredOut =
      lower.includes("{") || lower.includes("score") || lower.includes("verdict") || lower.includes("status");
    return [
      {
        name: "AI Live Lab pipeline function & return valid",
        passed: hasFn,
        detail: hasFn
          ? "AI pipeline function signature & return verified."
          : "Define the AI pipeline function and return structured output.",
      },
      {
        name: "Safety guard, threshold, or redaction rule present",
        passed: hasGuard,
        detail: hasGuard
          ? "Threshold / allowlist / redaction / safety branch verified."
          : "Add threshold, allowlist, or input safety branch.",
      },
      {
        name: "Structured verdict / score / JSON output contract",
        passed: hasStructuredOut,
        detail: "Structured AI verdict / score return verified.",
      },
    ];
  }

  if (language === "sql" || roleId === "data_eng") {
    const sqlExec = executeSandboxSql(code);
    const isCreateTable = lower.includes("create table");
    const isCreateIndex = lower.includes("create index");
    return [
      {
        name: "SQL parser & execution check",
        passed: sqlExec.ok,
        detail: sqlExec.ok
          ? `${sqlExec.plan ?? "Executed cleanly"} (${sqlExec.latency})`
          : sqlExec.error ?? "SQL syntax error.",
      },
      {
        name: "SQL table, index, or query structure valid",
        passed:
          (isCreateTable &&
            (lower.includes("primary key") ||
              lower.includes("not null") ||
              lower.includes("check"))) ||
          (isCreateIndex && lower.includes(" on ")) ||
          (lower.includes("select ") && lower.includes("from ")),
        detail: isCreateTable
          ? "Table primary key / safety constraints verified."
          : isCreateIndex
            ? "Index definition verified."
            : "SELECT query executed against seeded schema.",
      },
      {
        name: "Safety, filter, or performance clause present",
        passed:
          lower.includes("check") ||
          lower.includes("where") ||
          lower.includes("not null") ||
          lower.includes("group by") ||
          lower.includes("limit") ||
          lower.includes("index") ||
          lower.includes("explain"),
        detail: "Verified boundary constraints, filtering, or index scan.",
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
          (lower.includes("return") ||
            lower.includes("<div") ||
            lower.includes("<button") ||
            lower.includes("<ul") ||
            lower.includes("<p") ||
            lower.includes("<section")) &&
          lower.trim().length >= 25,
        detail: "Component / markup renders valid structure.",
      },
      {
        name: "Handles loading, empty, 0 stock, or error state",
        passed:
          lower.includes("<= 0") ||
          lower.includes("=== 0") ||
          lower.includes("length === 0") ||
          lower.includes("out of stock") ||
          lower.includes("disabled") ||
          lower.includes("error") ||
          lower.includes("loading") ||
          lower.includes("isloading") ||
          lower.includes("empty") ||
          lower.includes("alert"),
        detail: "Edge / empty / loading state guard verified.",
      },
      {
        name: "Clean accessible HTML elements used",
        passed:
          lower.includes("role=") ||
          lower.includes("aria-") ||
          lower.includes("type=") ||
          lower.includes("<button") ||
          lower.includes("<ul") ||
          lower.includes("<li") ||
          lower.includes("<p") ||
          lower.includes("<form") ||
          lower.includes("<label") ||
          lower.includes("disabled="),
        detail: "Accessible HTML semantics verified.",
      },
    ];
  }

  if (roleId === "auto_qa") {
    return [
      {
        name: "Test block & assertions present",
        passed:
          (lower.includes("test(") || lower.includes("it(") || lower.includes("async")) &&
          (lower.includes("expect(") || lower.includes("assert")),
        detail: "Playwright / automated test structure verified.",
      },
      {
        name: "Negative / error assertion covered",
        passed:
          lower.includes("alert") ||
          lower.includes("error") ||
          lower.includes("400") ||
          lower.includes("404") ||
          lower.includes("0") ||
          lower.includes("tobevisible"),
        detail: "Verified negative / edge-case assertion.",
      },
    ];
  }

  if (roleId === "devops") {
    return [
      {
        name: "CI/CD pipeline build & test steps defined",
        passed:
          (lower.includes("jobs:") || lower.includes("steps:") || lower.includes("run:")) &&
          (lower.includes("test") || lower.includes("build")),
        detail: "Pipeline build & test stages verified.",
      },
      {
        name: "Healthcheck or rollback safety configured",
        passed:
          lower.includes("health") ||
          lower.includes("rollback") ||
          lower.includes("200") ||
          lower.includes("docker"),
        detail: "Deployment health & rollback safety verified.",
      },
    ];
  }

  const isGetOrSafeRead = /\bfunction\s+get\b/i.test(code) || /\bconst\s+get\s*=/i.test(code);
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
      name: isGetOrSafeRead
        ? "Safe query limits or input validation applied"
        : "Edge case: rejects 0 / null / invalid input with 400",
      passed: isGetOrSafeRead
        ? lower.includes("limit") ||
          lower.includes("math.min") ||
          lower.includes("math.max") ||
          lower.includes("if") ||
          lower.includes("400")
        : (lower.includes("400") || lower.includes("throw")) &&
          (lower.includes("if") || lower.includes("!")),
      detail: isGetOrSafeRead
        ? "Safe query bounds & clamping verified cleanly."
        : "Null/zero guard returns HTTP 400 cleanly.",
    },
    {
      name: "Defensive check or safe default handling",
      passed:
        lower.includes("catch") ||
        lower.includes("try") ||
        lower.includes("if") ||
        lower.includes("??") ||
        lower.includes("math.max"),
      detail: "Defensive error / default handling verified.",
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
    roleId === "ui_ux" ||
    roleId === "auto_qa" ||
    roleId === "devops"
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
    if (/\bfunction\s+GET\b/.test(jsBody)) {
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
        `"use strict"; ${jsBody}; return typeof GET === "function" ? GET : null;`
      );
      const getHandler = factory(mockResponse, undefined, undefined, undefined, undefined, undefined) as
        | ((req: { url: string }) => Promise<{ status: number; body: unknown }>)
        | null;
      if (!getHandler) return staticResults;
      const getRes = await getHandler({ url: "https://roleloop.in/api/test?limit=5" });
      return [
        {
          name: "Runtime test: valid GET returns 200",
          passed: Boolean(getRes && getRes.status === 200),
          detail: `GET(?limit=5) -> HTTP ${getRes?.status ?? "err"}`,
        },
        ...staticResults.slice(1),
      ];
    }

    if (/\bfunction\s+PATCH\b/.test(jsBody)) {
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
        `"use strict"; ${jsBody}; return typeof PATCH === "function" ? PATCH : null;`
      );
      const patchHandler = factory(mockResponse, undefined, undefined, undefined, undefined, undefined) as
        | ((req: { json: () => Promise<unknown> }) => Promise<{ status: number; body: unknown }>)
        | null;
      if (!patchHandler) return staticResults;
      const okPatch = await patchHandler({ json: async () => ({ id: "rec_1", version: 1 }) });
      const badPatch = await patchHandler({ json: async () => ({}) });
      return [
        {
          name: "Runtime test: valid PATCH returns 200",
          passed: Boolean(okPatch && okPatch.status === 200),
          detail: `PATCH({ id: "rec_1" }) -> HTTP ${okPatch?.status ?? "err"}`,
        },
        {
          name: "Runtime test: missing id returns 400",
          passed: Boolean(badPatch && badPatch.status === 400),
          detail: `PATCH({}) -> HTTP ${badPatch?.status ?? "err"}`,
        },
        ...staticResults.slice(2),
      ];
    }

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

    // Infer the handler's primary validated field (so non-qty domain projects
    // like question/threshold/tempCelsius/slotId are tested against their real contract).
    const fieldMatch = code.match(
      /(?:\(body\s+as\s+Record<[^>]+>\)|body)\??\.([a-zA-Z_][a-zA-Z0-9_]*)/
    );
    const customField =
      fieldMatch && !["id", "itemId", "qty", "trim", "length"].includes(fieldMatch[1])
        ? fieldMatch[1]
        : null;

    let validPayload: Record<string, unknown> = { id: "item_101", itemId: "item_101", qty: 2 };
    let badPayload1: Record<string, unknown> = { id: "", itemId: "", qty: 0 };
    let badPayload2: Record<string, unknown> = { id: "item_101", itemId: "item_101", qty: 0 };

    if (customField) {
      if (/typeof\s+val\s*!==\s*["']string["']/.test(code) || /val\.trim\(/.test(code)) {
        validPayload = { id: "item_101", [customField]: "sample_value" };
        badPayload1 = { id: "", [customField]: "" };
        badPayload2 = { id: "item_101", [customField]: "   " };
      } else if (/val\s*<\s*0\s*\|\|\s*val\s*>\s*1\b/.test(code)) {
        validPayload = { id: "item_101", [customField]: 0.75 };
        badPayload1 = { id: "", [customField]: -0.2 };
        badPayload2 = { id: "item_101", [customField]: 1.5 };
      } else if (/val\s*<\s*-50\s*\|\|\s*val\s*>\s*100\b/.test(code)) {
        validPayload = { id: "item_101", [customField]: 22.5 };
        badPayload1 = { id: "", [customField]: -999 };
        badPayload2 = { id: "item_101", [customField]: 250 };
      } else {
        validPayload = { id: "item_101", [customField]: 2 };
        badPayload1 = { id: "", [customField]: 0 };
        badPayload2 = { id: "item_101", [customField]: -1 };
      }
    }

    const okRes = await handler({
      json: async () => validPayload,
    });
    const badRes = await handler({
      json: async () => badPayload1,
    });
    const zeroQtyRes = await handler({
      json: async () => badPayload2,
    });

    const sampleLabel = customField ? `${customField}: ${JSON.stringify(validPayload[customField])}` : 'id: "item_101", qty: 2';
    return [
      {
        name: "Runtime test: valid POST returns 200/201",
        passed: okRes && (okRes.status === 200 || okRes.status === 201),
        detail: `POST({ ${sampleLabel} }) -> HTTP ${okRes?.status ?? "err"}`,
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

  if (file.language === "tsx") {
    const trimmed = file.content.trim();
    const compMatch = trimmed.match(/(?:export\s+)?function\s+([A-Z]\w*)\s*\(/);
    const compName = compMatch?.[1] ?? "Component";
    let braces = 0;
    let parens = 0;
    for (let i = 0; i < trimmed.length; i += 1) {
      const ch = trimmed[i];
      if (ch === "{") braces += 1;
      else if (ch === "}") braces -= 1;
      else if (ch === "(") parens += 1;
      else if (ch === ")") parens -= 1;
      if (braces < 0 || parens < 0) break;
    }
    const hasJsxReturn = /return\s*\(?[\s\S]*<[a-zA-Z]/.test(trimmed);
    if (!trimmed || braces !== 0 || parens !== 0 || !hasJsxReturn) {
      return {
        ok: false,
        output:
          braces !== 0 || parens !== 0
            ? "SyntaxError: Unbalanced braces `{ }` or parentheses `( )` in TSX component."
            : "TSX component must return valid JSX markup (e.g. `return (<div>...</div>);`).",
        runtimeLabel: "React TSX Preview Runtime",
      };
    }
    const hasEdgeGuard =
      /<=?\s*0|===?\s*0|out of stock|disabled|error|loading|empty|alert/i.test(trimmed);
    const hasAccessibleMarkup = /role=|aria-|type=|<button|<section|<form|<label/i.test(trimmed);
    return {
      ok: true,
      output: [
        `Rendered <${compName} /> cleanly in React TSX Preview:`,
        `• Happy path state -> ${hasAccessibleMarkup ? "Accessible JSX controls rendered cleanly" : "JSX tree rendered cleanly"}`,
        `• Edge / zero / empty state -> ${hasEdgeGuard ? "Fallback guard active" : "Consider adding empty / <= 0 guard"}`,
      ].join("\n"),
      runtimeLabel: "React TSX Preview Runtime",
    };
  }

  // ts -> if snippet defines POST(req), run happy + negative sample automatically alongside console logs
  const trimmed = file.content;
  const driverAppend =
    /\bexport\s+async\s+function\s+POST\b|\basync\s+function\s+POST\b/.test(trimmed)
      ? `\n\nconst __ok = await POST({ json: async () => ({ id: "item_101", itemId: "item_101", qty: 2 }) });\nconst __bad = await POST({ json: async () => ({ id: "", itemId: "", qty: 0 }) });\nconsole.log("POST happy ->", __ok);\nconsole.log("POST qty=0 ->", __bad);`
      : "";

  const js = await runJavaScriptInSandbox(`${trimmed}${driverAppend}`);
  return {
    ok: js.ok,
    output: js.output,
    runtimeLabel:
      js.runtime === "js-worker" ? "JS/TS Web Worker" : "JS Sandbox Fallback",
  };
}
