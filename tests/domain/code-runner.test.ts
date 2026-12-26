import { describe, expect, it } from "vitest";
import {
  buildUiPreviewSrcdoc,
  prepareJavaForSandbox,
  stripLightweightTypeScript,
} from "../../src/domain/browser-runner";
import {
  executeIdeFileInBrowser,
  getStarterIdeFiles,
  runHiddenUnitTestsAsync,
} from "../../src/domain/code-runner";
import { getProjectRoleReference } from "../../src/domain/process-tracker";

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
      `export function Card({ stock }: { stock: number }) { if (stock <= 0) return <span>Out of Stock</span>; }`,
      "DocuTruth RAG"
    );
    expect(tsxPreview).toContain("Test Stock = 0");
    expect(tsxPreview).toContain("DocuTruth RAG");
    expect(tsxPreview).not.toContain("ShopFast Component Preview");
  });

  it("executes React TSX files in React TSX Preview Runtime without Unexpected token '<' and validates all coding role references", async () => {
    const feRef = getProjectRoleReference({
      projectNumber: 3,
      sprintNumber: 1,
      roleId: "frontend",
      projectSlug: "ragbot",
      projectName: "DocuTruth RAG",
      taskTitle: "Question Box",
      roleName: "Frontend Developer",
      isCodingRole: true,
    });
    expect(feRef.filePath).toContain("RagbotCard.tsx");
    expect(feRef.referenceCode).not.toContain("ProductCard");
    expect(feRef.expectedOutput).toContain("RagbotCard");

    const tsxExec = await executeIdeFileInBrowser({
      path: feRef.filePath,
      language: "tsx",
      content: feRef.referenceCode,
    });
    expect(tsxExec.ok).toBe(true);
    expect(tsxExec.output).not.toContain("Unexpected token '<'");
    expect(tsxExec.runtimeLabel).toBe("React TSX Preview Runtime");

    for (const roleId of ["frontend", "backend", "data_eng", "auto_qa", "devops"] as const) {
      const ref = getProjectRoleReference({
        projectNumber: 3,
        sprintNumber: 1,
        roleId,
        projectSlug: "ragbot",
        projectName: "DocuTruth RAG",
        taskTitle: "Daily Task",
        roleName: roleId,
        isCodingRole: true,
      });
      const lang = ref.language as "sql" | "tsx" | "ts" | "python" | "html";
      const execRes = await executeIdeFileInBrowser({
        path: ref.filePath,
        language: lang,
        content: ref.referenceCode,
      });
      if (execRes.runtimeLabel !== "JS Sandbox Fallback") {
        expect(execRes.ok, `Execution failed for ${roleId}: ${execRes.output}`).toBe(true);
      }
      const unitRes = await runHiddenUnitTestsAsync(roleId, ref.referenceCode, lang);
      expect(unitRes.every((t) => t.passed), `Unit checks failed for ${roleId}`).toBe(true);
    }
  });

  it("prepares Java stdlib constructs (StringBuilder, ArrayDeque, PriorityQueue, Collections, Character) cleanly", () => {
    const javaCode = `
      import java.util.*;
      public class Solution {
        public static void main(String[] args) {
          StringBuilder sb = new StringBuilder("abc");
          ArrayDeque<Integer> q = new ArrayDeque<>();
          PriorityQueue<Integer> pq = new PriorityQueue<>();
          ArrayList<Integer> numsList = new ArrayList<>();
          numsList.add(3);
          numsList.add(1);
          Collections.sort(numsList);
          boolean ok = Character.isDigit('5');
          System.out.println(sb.toString() + ok + q.isEmpty() + pq.isEmpty());
        }
      }
    `;
    const prep = prepareJavaForSandbox(javaCode);
    expect(prep.ok).toBe(true);
    if (prep.ok) {
      expect(prep.js).toContain("new StringBuilder(\"abc\")");
      expect(prep.js).toContain("new ArrayDeque()");
      expect(prep.js).toContain("new PriorityQueue()");
      expect(prep.js).toContain("Collections.sort");
      expect(prep.js).toContain("Character.isDigit");
    }
  });
});
