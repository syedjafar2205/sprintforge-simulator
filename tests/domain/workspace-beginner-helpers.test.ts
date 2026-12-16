import fs from "node:fs";
import path from "node:path";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { AutoQaTargetPreview } from "../../src/components/workspace/AutoQaTargetPreview";
import { ZeroCodeSoftwareSandbox } from "../../src/components/workspace/ZeroCodeSoftwareSandbox";
import { runHiddenUnitTests } from "../../src/domain/code-runner";
import { buildGuidedBlankTemplate } from "../../src/domain/guided-starters";
import {
  getDefaultRoleRepoFileIndex,
  getProjectWorkspaceFiles,
} from "../../src/domain/process-tracker";
import type { PreferredProjectLanguage, RoleId } from "../../src/domain/types";

const ROOT = process.cwd();

const FORBIDDEN_THIRD_PARTY_BRANDS =
  /\b(jira|figma|postman|github|contentful|sentry|pgadmin|gitlab|linear|notion|slack|vercel|stripe|razorpay|databricks|snowflake)\b/i;

function fillTemplateBlanks(
  templateCode: string,
  blanks: Array<{ answerSnippet: string }>
): string {
  let filled = templateCode;
  for (const blank of blanks) {
    filled = filled.replace("____", blank.answerSnippet);
  }
  return filled;
}

describe("Workspace Beginner Helpers & Automation QA Preview", () => {
  it("builds guided fill-in-the-blank templates across dev & auto_qa stacks with 1-2 blanks", () => {
    const devCases: Array<{
      roleId: RoleId;
      preferredLanguage?: PreferredProjectLanguage;
      expectedMatch: RegExp;
      testLang?: "ts" | "tsx" | "python" | "sql";
    }> = [
      { roleId: "backend", preferredLanguage: "javascript", expectedMatch: /export async function POST/i, testLang: "ts" },
      { roleId: "backend", preferredLanguage: "python", expectedMatch: /def validate_/i, testLang: "python" },
      { roleId: "backend", preferredLanguage: "java", expectedMatch: /@RestController/i },
      { roleId: "backend", preferredLanguage: "sql", expectedMatch: /handleTransaction/i, testLang: "ts" },
      { roleId: "frontend", preferredLanguage: "javascript", expectedMatch: /export function/i, testLang: "tsx" },
      { roleId: "data_eng", preferredLanguage: "sql", expectedMatch: /CREATE TABLE/i, testLang: "sql" },
      { roleId: "data_eng", preferredLanguage: "python", expectedMatch: /def validate_row/i },
      { roleId: "data_eng", preferredLanguage: "java", expectedMatch: /SELECT id/i },
      { roleId: "devops", preferredLanguage: "cloud_devops", expectedMatch: /verify_release:/i, testLang: "ts" },
    ];

    for (const tc of devCases) {
      const res = buildGuidedBlankTemplate({
        projectNumber: 1,
        roleId: tc.roleId,
        trackName: "ShopFast Commerce",
        workingDay: 1,
        preferredLanguage: tc.preferredLanguage,
      });

      expect(res.blanks.length).toBeGreaterThanOrEqual(1);
      expect(res.blanks.length).toBeLessThanOrEqual(2);
      expect(res.templateCode).toContain("____");
      expect(res.templateCode).toMatch(/BLANK 1/i);
      expect(res.templateCode).toMatch(tc.expectedMatch);
      expect(res.templateCode).not.toMatch(FORBIDDEN_THIRD_PARTY_BRANDS);

      for (const b of res.blanks) {
        expect(b.id).toBeTruthy();
        expect(b.label).toBeTruthy();
        expect(b.hint).toBeTruthy();
        expect(b.answerSnippet).toBeTruthy();
      }

      const filled = fillTemplateBlanks(res.templateCode, res.blanks);
      expect(filled).not.toContain("____");

      if (tc.testLang) {
        const unitResults = runHiddenUnitTests(tc.roleId, filled, tc.testLang);
        expect(unitResults.length).toBeGreaterThan(0);
        expect(unitResults.every((r) => r.passed)).toBe(true);
      }
    }
  });

  it("builds strict role-isolated auto_qa starters for JS Playwright, Python Playwright, and Java Selenium", () => {
    const jsQa = buildGuidedBlankTemplate({
      projectNumber: 1,
      roleId: "auto_qa",
      trackName: "ShopFast Commerce",
      workingDay: 1,
      preferredLanguage: "javascript",
    });
    expect(jsQa.blanks).toHaveLength(2);
    expect(jsQa.templateCode).toContain("Playwright");
    expect(jsQa.templateCode).toContain("____");
    expect(jsQa.templateCode).not.toMatch(FORBIDDEN_THIRD_PARTY_BRANDS);
    const jsFilled = fillTemplateBlanks(jsQa.templateCode, jsQa.blanks);
    expect(runHiddenUnitTests("auto_qa", jsFilled, "ts").every((r) => r.passed)).toBe(true);

    const pyQa = buildGuidedBlankTemplate({
      projectNumber: 2,
      roleId: "auto_qa",
      trackName: "UPI PulseGuard",
      workingDay: 2,
      preferredLanguage: "python",
    });
    expect(pyQa.blanks).toHaveLength(2);
    expect(pyQa.templateCode).toContain("playwright.sync_api");
    expect(pyQa.templateCode).toContain("Pay Now Button");
    expect(pyQa.templateCode).not.toMatch(/@RestController|APIRouter/i);
    expect(pyQa.templateCode).not.toMatch(FORBIDDEN_THIRD_PARTY_BRANDS);

    const javaQa = buildGuidedBlankTemplate({
      projectNumber: 4,
      roleId: "auto_qa",
      trackName: "PulseCare",
      workingDay: 1,
      preferredLanguage: "java",
    });
    expect(javaQa.blanks).toHaveLength(2);
    expect(javaQa.templateCode).toContain("Selenium");
    expect(javaQa.templateCode).toContain("WebDriver");
    expect(javaQa.templateCode).not.toMatch(/@RestController|APIRouter/i);
    expect(javaQa.templateCode).not.toMatch(FORBIDDEN_THIRD_PARTY_BRANDS);
  });

  it("builds guided fill-in-the-blank starters for non-coding roles", () => {
    const nonCodingRoles: RoleId[] = [
      "ba",
      "po",
      "manual_qa",
      "ui_ux",
      "designer",
      "security",
      "scrum_master",
      "test_lead",
      "prod_ops",
    ];
    for (const roleId of nonCodingRoles) {
      const res = buildGuidedBlankTemplate({
        projectNumber: 1,
        roleId,
        trackName: "ShopFast Commerce",
        workingDay: 1,
      });
      expect(res.blanks.length).toBeGreaterThanOrEqual(1);
      expect(res.blanks.length).toBeLessThanOrEqual(2);
      expect(res.templateCode).toContain("____");
      expect(res.templateCode).not.toMatch(FORBIDDEN_THIRD_PARTY_BRANDS);
      const filled = fillTemplateBlanks(res.templateCode, res.blanks);
      expect(filled.length).toBeGreaterThanOrEqual(25);
      expect(filled.split(/\s+/).length).toBeGreaterThanOrEqual(5);
    }
  });

  it("contains zero third-party company brand names across new domain and UI components", () => {
    const ownedNewFiles = [
      "src/domain/guided-starters.ts",
      "src/components/workspace/ZeroCodeSoftwareSandbox.tsx",
      "src/components/workspace/AutoQaTargetPreview.tsx",
    ];
    for (const relPath of ownedNewFiles) {
      const content = fs.readFileSync(path.join(ROOT, relPath), "utf8");
      expect(content).not.toMatch(FORBIDDEN_THIRD_PARTY_BRANDS);
    }
  });

  it("renders ZeroCodeSoftwareSandbox and AutoQaTargetPreview cleanly with mobile-safe classes", () => {
    const sandboxHtml = renderToStaticMarkup(
      React.createElement(ZeroCodeSoftwareSandbox, {
        projectName: "ShopFast Commerce",
        uiItem: "Buy Sneakers Button",
        endpoint: "/api/checkout",
        tableName: "cart_items",
        badInput: "0 qty",
      })
    );
    expect(sandboxHtml).toContain("Save Order (Valid)");
    expect(sandboxHtml).toContain("Send Empty / 0 Input (Mistake)");
    expect(sandboxHtml).toContain("Step 1: Browser UI");
    expect(sandboxHtml).toContain("Step 2: Backend API");
    expect(sandboxHtml).toContain("Step 3: Database");
    expect(sandboxHtml).toContain("Step 4: QA Check");
    expect(sandboxHtml).toContain("min-w-0");
    expect(sandboxHtml).toContain("overflow-x-hidden");
    expect(sandboxHtml).not.toMatch(FORBIDDEN_THIRD_PARTY_BRANDS);

    const qaHtml = renderToStaticMarkup(
      React.createElement(AutoQaTargetPreview, {
        projectNumber: 1,
        shortName: "ShopFast",
        stackLabel: "Python + Playwright",
        uiItem: "Buy Sneakers Button",
        endpoint: "/api/checkout",
        field: "qty",
        shortBad: "0 qty",
        ideSyncCount: 0,
      })
    );
    expect(qaHtml).toContain("Target Screen Under Test");
    expect(qaHtml).toContain("Python + Playwright");
    expect(qaHtml).toContain("Simulate Test Run");
    expect(qaHtml).toContain("Buy Sneakers Button");
    expect(qaHtml).toContain("Open page");
    expect(qaHtml).toContain("min-w-0");
    expect(qaHtml).not.toMatch(FORBIDDEN_THIRD_PARTY_BRANDS);
  });

  it("preserves workspace empty-by-default editor and E2E selectors", () => {
    const wsSrc = fs.readFileSync(
      path.join(ROOT, "src/app/workspace/page.tsx"),
      "utf8"
    );
    const ideSrc = fs.readFileSync(
      path.join(ROOT, "src/components/workspace/MiniIdePanel.tsx"),
      "utf8"
    );

    expect(wsSrc).toContain("startEmptyForTask={true}");
    expect(wsSrc).toContain('editorId="daily-notes"');
    expect(wsSrc).toContain('id="daily-notes"');
    expect(wsSrc).toContain('data-tour="ws-submit"');
    expect(wsSrc).toContain("New to Coding? See How Software Works in 3 Mins");
    expect(wsSrc).toContain("AutoQaTargetPreview");
    expect(wsSrc).toContain("Guided Starter (Fill Blanks)");
    expect(ideSrc).toContain("Guided Starter (Fill Blanks)");
    expect(ideSrc).toContain("Check Blank #");
    expect(ideSrc).toContain("Switching IDE to {switchingLanguageLabel}");
    expect(ideSrc).toContain('preferredLanguage ?? "javascript"');
    expect(wsSrc).toContain("switchingLanguageLabel=");
  });

  it("switches IDE workspace default file cleanly across JS/TS, Python, and Java without stale TS tabs", () => {
    const jsFiles = getProjectWorkspaceFiles({
      projectNumber: 1,
      sprintNumber: 1,
      roleId: "backend",
      projectSlug: "shopfast",
      projectName: "ShopFast Commerce",
      preferredLanguage: "javascript",
    });
    const jsIdx = getDefaultRoleRepoFileIndex(jsFiles, "backend", "javascript");
    expect(jsFiles[jsIdx]?.path).toMatch(/\.ts$/);

    const pyFiles = getProjectWorkspaceFiles({
      projectNumber: 1,
      sprintNumber: 1,
      roleId: "backend",
      projectSlug: "shopfast",
      projectName: "ShopFast Commerce",
      preferredLanguage: "python",
    });
    const pyIdx = getDefaultRoleRepoFileIndex(pyFiles, "backend", "python");
    expect(pyFiles[pyIdx]?.path).toMatch(/_router\.py$/);
    expect(pyFiles[pyIdx]?.language).toBe("python");

    const javaFiles = getProjectWorkspaceFiles({
      projectNumber: 1,
      sprintNumber: 1,
      roleId: "backend",
      projectSlug: "shopfast",
      projectName: "ShopFast Commerce",
      preferredLanguage: "java",
    });
    const javaIdx = getDefaultRoleRepoFileIndex(javaFiles, "backend", "java");
    expect(javaFiles[javaIdx]?.path).toMatch(/Controller\.java$/);
    expect(javaFiles[javaIdx]?.language).toBe("java");

    const pyQaFiles = getProjectWorkspaceFiles({
      projectNumber: 1,
      sprintNumber: 1,
      roleId: "auto_qa",
      projectSlug: "shopfast",
      projectName: "ShopFast Commerce",
      preferredLanguage: "python",
    });
    const pyQaIdx = getDefaultRoleRepoFileIndex(pyQaFiles, "auto_qa", "python");
    expect(pyQaFiles[pyQaIdx]?.path).toMatch(/_playwright_test\.py$/);

    const javaQaFiles = getProjectWorkspaceFiles({
      projectNumber: 1,
      sprintNumber: 1,
      roleId: "auto_qa",
      projectSlug: "shopfast",
      projectName: "ShopFast Commerce",
      preferredLanguage: "java",
    });
    const javaQaIdx = getDefaultRoleRepoFileIndex(javaQaFiles, "auto_qa", "java");
    expect(javaQaFiles[javaQaIdx]?.path).toMatch(/SeleniumTest\.java$/);
  });

  it("shows a loading spinner and banner while publishing an AI workflow until the live URL renders", () => {
    const wfSrc = fs.readFileSync(
      path.join(ROOT, "src/components/workflows/WorkflowBuilderShell.tsx"),
      "utf8"
    );
    expect(wfSrc).toContain("const [publishing, setPublishing] = useState(false)");
    expect(wfSrc).toContain("Publishing...");
    expect(wfSrc).toContain(
      "Publishing live AI agent &amp; generating shareable Chat and Form URLs..."
    );
  });
});
