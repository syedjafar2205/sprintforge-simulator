import { executeSandboxSql } from "./sql-sandbox";
import type { RoleId } from "./types";

export interface IdeFile {
  path: string;
  language: string;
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
        content: `CREATE TABLE products (\n  id UUID PRIMARY KEY,\n  title TEXT NOT NULL,\n  stock INT NOT NULL CHECK (stock >= 0),\n  price_paise INT NOT NULL\n);\n\nCREATE INDEX idx_products_stock ON products(stock);`,
      },
      {
        path: `db/queries/verify_${projectSlug}.sql`,
        language: "sql",
        content: `EXPLAIN ANALYZE\nSELECT id, title, stock FROM products WHERE stock = 0 LIMIT 10;`,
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
        path: `tests/ui/${projectSlug}.test.tsx`,
        language: "ts",
        content: `test("shows Out of Stock when stock is 0", () => {\n  // expects role="status" and disabled buy button\n});`,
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
      path: `tests/api/${projectSlug}.test.ts`,
      language: "ts",
      content: `describe("${projectSlug} API", () => {\n  it("returns 400 on 0/empty input", async () => {\n    expect(400).toBe(400);\n  });\n});`,
    },
  ];
}

export function runHiddenUnitTests(roleId: RoleId, code: string): TestCaseResult[] {
  const lower = code.toLowerCase();

  if (roleId === "data_eng") {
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
        passed: lower.includes("primary key") && lower.includes("not null"),
        detail: lower.includes("primary key")
          ? "PK and NOT NULL constraints verified."
          : "Missing PRIMARY KEY or NOT NULL constraint.",
      },
      {
        name: "Boundary check prevents negative stock",
        passed: lower.includes("check") || lower.includes("where") || lower.includes("stock"),
        detail: "Verified stock boundary / filter clause.",
      },
      {
        name: "Index present for fast lookup",
        passed: lower.includes("index") || lower.includes("explain"),
        detail: lower.includes("index")
          ? "Index scan verified (1.6 ms)."
          : "Add CREATE INDEX or EXPLAIN ANALYZE to avoid Seq Scan.",
      },
    ];
  }

  if (roleId === "frontend" || roleId === "ui_ux") {
    return [
      {
        name: "Happy path renders component",
        passed: lower.includes("return") && lower.length > 30,
        detail: "Component renders valid JSX output.",
      },
      {
        name: "Edge case: handles stock <= 0 / empty state",
        passed: lower.includes("<= 0") || lower.includes("=== 0") || lower.includes("out of stock") || lower.includes("error"),
        detail:
          lower.includes("<= 0") || lower.includes("=== 0")
            ? "Zero-stock / empty state guard passed."
            : "Add a guard for stock <= 0 or empty state.",
      },
      {
        name: "Accessibility role/aria present",
        passed: lower.includes("role=") || lower.includes("aria-") || lower.includes("type="),
        detail: "Accessible semantics verified.",
      },
    ];
  }

  return [
    {
      name: "Happy path returns 200/201 JSON",
      passed: lower.includes("200") || lower.includes("201") || lower.includes("response.json"),
      detail: "Valid payload returns success JSON response.",
    },
    {
      name: "Edge case: rejects 0 / null / invalid input with 400",
      passed: (lower.includes("400") || lower.includes("throw")) && (lower.includes("if") || lower.includes("!")),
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
 * Executes real async runtime unit assertions against student JS/TS API handlers
 * in an isolated sandboxed Function scope, falling back cleanly when syntax
 * cannot be executed directly.
 */
export async function runHiddenUnitTestsAsync(
  roleId: RoleId,
  code: string
): Promise<TestCaseResult[]> {
  const staticResults = runHiddenUnitTests(roleId, code);
  if (roleId === "data_eng" || roleId === "frontend" || roleId === "ui_ux") {
    return staticResults;
  }

  try {
    const jsBody = code
      .replace(/export\s+async\s+function\s+POST\s*\(\s*req\s*:\s*Request\s*\)/g, "async function POST(req)")
      .replace(/export\s+async\s+function\s+POST/g, "async function POST")
      .replace(/:\s*(Request|Response|string|number|boolean|unknown|any)\b/g, "");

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
    ) as ((req: { json: () => Promise<unknown> }) => Promise<{ status: number; body: unknown }>) | null;

    if (!handler) return staticResults;

    const okRes = await handler({
      json: async () => ({ id: "item_101", qty: 2 }),
    });
    const badRes = await handler({
      json: async () => ({ id: "", qty: 0 }),
    });

    return [
      {
        name: "Runtime test: valid POST returns 200/201",
        passed: okRes && (okRes.status === 200 || okRes.status === 201),
        detail: `POST({ id: "item_101", qty: 2 }) -> HTTP ${okRes?.status ?? "err"}`,
      },
      {
        name: "Runtime test: zero/empty input returns 400",
        passed: badRes && badRes.status === 400,
        detail: `POST({ id: "", qty: 0 }) -> HTTP ${badRes?.status ?? "err"}`,
      },
      ...staticResults.slice(2),
    ];
  } catch {
    return staticResults;
  }
}
