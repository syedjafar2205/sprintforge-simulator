import { describe, expect, it } from "vitest";
import {
  buildUiPreviewSrcdoc,
  stripLightweightTypeScript,
} from "../../src/domain/browser-runner";
import {
  executeIdeFileInBrowser,
  getStarterIdeFiles,
  runHiddenUnitTestsAsync,
} from "../../src/domain/code-runner";

describe("Zero-Install Browser Coding Runners & Starters", () => {
  it("generates role-appropriate multi-language starter files cleanly", () => {
    const backendFiles = getStarterIdeFiles("backend", "shopfast");
    expect(backendFiles.some((f) => f.language === "ts")).toBe(true);
    expect(backendFiles.some((f) => f.language === "python")).toBe(true);

    const feFiles = getStarterIdeFiles("frontend", "shopfast");
    expect(feFiles.some((f) => f.language === "tsx")).toBe(true);
    expect(feFiles.some((f) => f.language === "html")).toBe(true);

    const dataFiles = getStarterIdeFiles("data_eng", "shopfast");
    expect(dataFiles.every((f) => f.language === "sql")).toBe(true);
  });

  it("strips lightweight TypeScript syntax cleanly for Web Worker execution", () => {
    const raw = `export async function POST(req: Request): Promise<Response> {\n  const id: string = "a1";\n  return Response.json({ id }, { status: 201 });\n}`;
    const cleaned = stripLightweightTypeScript(raw);
    expect(cleaned).not.toContain("export async");
    expect(cleaned).not.toContain(": Request");
    expect(cleaned).not.toContain(": Promise<Response>");
    expect(cleaned).toContain("async function POST(req)");
  });

  it("executes behavioral HTTP 201 and 400 checks against backend starter & catches broken handlers", async () => {
    const starter = getStarterIdeFiles("backend", "shopfast")[0];
    const passResults = await runHiddenUnitTestsAsync("backend", starter.content, "ts");
    expect(passResults.every((r) => r.passed)).toBe(true);

    const brokenCode = `export async function POST(req: Request) { return Response.json({ ok: true }, { status: 201 }); }`;
    const failResults = await runHiddenUnitTestsAsync("backend", brokenCode, "ts");
    const zeroCheck = failResults.find((r) => r.name.includes("zero/empty"));
    expect(zeroCheck?.passed).toBe(false);
  });

  it("executes starter SQL queries and builds live HTML/JSX preview documents", async () => {
    const sqlFiles = getStarterIdeFiles("data_eng", "shopfast");
    const sqlRes = await executeIdeFileInBrowser(sqlFiles[1]);
    expect(sqlRes.ok).toBe(true);

    const feHtml = buildUiPreviewSrcdoc(`<div class="card">Hello</div>`);
    expect(feHtml).toContain("<!doctype html>");
    expect(feHtml).toContain("Hello");

    const tsxPreview = buildUiPreviewSrcdoc(
      `export function Card({ stock }: { stock: number }) { if (stock <= 0) return <span>Out of Stock</span>; }`
    );
    expect(tsxPreview).toContain("Test Stock = 0");
  });
});
