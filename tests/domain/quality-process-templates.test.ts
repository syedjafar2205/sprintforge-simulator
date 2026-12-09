import { describe, expect, it } from "vitest";
import { Aggregator } from "mingo";
import { PGlite } from "@electric-sql/pglite";
import { prepareJavaForSandbox, stripLightweightTypeScript } from "../../src/domain/browser-runner";
import { getUserPlanStatus } from "../../src/domain/plans";
import {
  buildGitHubCodespacesUrl,
  computeProcessStages,
  createProcessAuditEntry,
  getProjectWorkspaceFiles,
} from "../../src/domain/process-tracker";
import { analyzeCodeQuality } from "../../src/domain/quality-gate";
import {
  buildCombinedHtmlSrcdoc,
  buildReactBundleSrcdoc,
  resolveRunnableTemplateFile,
} from "../../src/domain/template-preview";
import { WORKSPACE_TEMPLATES, getWorkspaceTemplateById } from "../../src/domain/templates";
import type { User } from "../../src/domain/types";

describe("SonarQube-Style Quality Gate Engine (analyzeCodeQuality)", () => {
  it("passes clean multi-file starter projects with zero false-positive style noise", () => {
    const files = getProjectWorkspaceFiles({
      projectNumber: 1,
      sprintNumber: 1,
      roleId: "frontend",
      projectSlug: "shopfast",
      projectName: "ShopFast Storefront",
    });

    const report = analyzeCodeQuality(files, {
      testResults: [
        { name: "Happy path", passed: true },
        { name: "Zero stock", passed: true },
      ],
    });

    expect(report.status).toBe("Passed");
    expect(report.securityGrade).toBe("A");
    expect(report.reliabilityGrade).toBe("A");
    expect(report.securityIssues).toBe(0);
    expect(report.reliabilityBugs).toBe(0);
    expect(report.coveragePct).toBe(100);
    expect(report.duplicationPct).toBe(0);
  });

  it("flags SQL injection, eval(), XSS, hardcoded secrets, and invalid JSON", () => {
    const files = [
      {
        path: "backend/unsafe.ts",
        language: "ts",
        content: `const apiKey = "sk_live_9876543210secretkey";
export function run(userId: string, rawJson: string) {
  const query = "SELECT * FROM users WHERE id = " + userId;
  const parsed = JSON.parse(rawJson);
  return eval(query + parsed);
}`,
      },
      {
        path: "frontend/Card.tsx",
        language: "tsx",
        content: `export function Unsafe({ html }: { html: string }) {
  return <div dangerouslySetInnerHTML={{ __html: html }} />;
}`,
      },
      {
        path: "package.json",
        language: "json",
        content: `{ "broken": `,
      },
    ];

    const report = analyzeCodeQuality(files, {
      testResults: [{ passed: false }],
    });

    expect(report.status).toBe("Failed");
    expect(report.securityIssues).toBeGreaterThanOrEqual(4);
    expect(report.securityGrade).toBe("E");
    expect(report.reliabilityBugs).toBeGreaterThanOrEqual(2);
    expect(report.issues.some((i) => i.rule === "RL-SEC-001")).toBe(true);
    expect(report.issues.some((i) => i.rule === "RL-SEC-002")).toBe(true);
    expect(report.issues.some((i) => i.rule === "RL-SEC-003")).toBe(true);
    expect(report.issues.some((i) => i.rule === "RL-SEC-004")).toBe(true);
    expect(report.issues.some((i) => i.rule === "RL-REL-001")).toBe(true);
    expect(report.issues.some((i) => i.rule === "RL-REL-JSON")).toBe(true);
  });

  it("detects repeated multi-line code blocks and calculates duplication %", () => {
    const block = `const normalizedItem = input.trim().toLowerCase();\nif (!normalizedItem.startsWith("sku-")) {\n  return { valid: false, reason: "invalid_prefix" };\n}`;
    const report = analyzeCodeQuality([
      {
        path: "backend/a.ts",
        language: "ts",
        content: `export function checkA(input: string) {\n${block}\nreturn { valid: true };\n}`,
      },
      {
        path: "backend/b.ts",
        language: "ts",
        content: `export function checkB(input: string) {\n${block}\nreturn { valid: true };\n}`,
      },
    ]);

    expect(report.duplicationLines).toBeGreaterThanOrEqual(4);
    expect(report.duplicationPct).toBeGreaterThan(0);
    expect(report.issues.some((i) => i.rule === "RL-MNT-003")).toBe(true);
  });
});

describe("Real SDLC Process Tracker & Project Repo Evolution", () => {
  it("preserves edited files when loading multi-folder workspace files", () => {
    const base = getProjectWorkspaceFiles({
      projectNumber: 2,
      sprintNumber: 2,
      roleId: "backend",
      projectSlug: "cartflow",
      projectName: "CartFlow API",
    });
    expect(base.some((f) => f.path === "README.md")).toBe(true);
    expect(base.some((f) => f.path === ".devcontainer/devcontainer.json")).toBe(true);

    const edited = base.map((f) =>
      f.path.startsWith("backend/") ? { ...f, content: "// student edit kept" } : f
    );
    const merged = getProjectWorkspaceFiles({
      projectNumber: 2,
      sprintNumber: 2,
      roleId: "backend",
      projectSlug: "cartflow",
      projectName: "CartFlow API",
      savedFiles: edited,
    });
    expect(merged.find((f) => f.path.startsWith("backend/"))?.content).toBe(
      "// student edit kept"
    );
  });

  it("tracks all 5 SDLC stages accurately across Quality Gate states", () => {
    const blockedStages = computeProcessStages({
      hasStartedNotes: true,
      hasEditedIde: true,
      qualityReport: {
        status: "Failed",
        analyzedAt: new Date().toISOString(),
        linesOfCode: 40,
        securityGrade: "E",
        reliabilityGrade: "A",
        maintainabilityGrade: "A",
        securityIssues: 1,
        reliabilityBugs: 0,
        maintainabilitySmells: 0,
        severityCounts: {
          security: { h: 1, m: 0, l: 0 },
          reliability: { h: 0, m: 0, l: 0 },
          maintainability: { h: 0, m: 0, l: 0 },
        },
        securityHotspots: 1,
        acceptedIssues: 0,
        coveragePct: 50,
        linesToCover: 18,
        duplicationPct: 0,
        duplicationLines: 0,
        newIssuesCount: 1,
        fixedSinceLastRun: 0,
        issues: [],
        fileSummaries: [],
      },
      allTestsPassed: false,
      hasPrOrCommit: false,
      isDayCompleted: false,
    });

    expect(blockedStages).toHaveLength(5);
    expect(blockedStages[0].status).toBe("done");
    expect(blockedStages.find((s) => s.id === "quality_gate")?.status).toBe("blocked");

    const audit = createProcessAuditEntry("deliver", "Submitted", "Student", "Verified");
    expect(audit.stage).toBe("deliver");
    expect(buildGitHubCodespacesUrl("react-vite-ts")).toContain("github.com/codespaces/new");
  });

  it("marks untouched starter code as Pending Review instead of falsely Passed", () => {
    const starterFiles = getProjectWorkspaceFiles({
      projectNumber: 1,
      sprintNumber: 1,
      roleId: "frontend",
      projectSlug: "shopfast",
      projectName: "ShopFast Storefront",
    });

    const untestedReport = analyzeCodeQuality(starterFiles);
    expect(untestedReport.status).toBe("Pending Review");
    expect(untestedReport.coveragePct).toBe(0);

    const initialStages = computeProcessStages({
      hasStartedNotes: false,
      hasEditedIde: false,
      qualityReport: untestedReport,
      allTestsPassed: false,
      hasPrOrCommit: false,
      isDayCompleted: false,
    });
    expect(initialStages[0].status).toBe("active");
    expect(initialStages.slice(1).every((s) => s.status === "pending")).toBe(true);
  });

  it("never reports Quality Gate as Done on Pending Review even when day is completed, and adapts copy for non-coding roles", () => {
    const starterFiles = getProjectWorkspaceFiles({
      projectNumber: 1,
      sprintNumber: 1,
      roleId: "po",
      projectSlug: "shopfast",
      projectName: "ShopFast Storefront",
    });
    const pendingReport = analyzeCodeQuality(starterFiles);

    const beforeScan = computeProcessStages({
      isCodingRole: false,
      hasStartedNotes: true,
      hasEditedIde: false,
      qualityReport: pendingReport,
      allTestsPassed: false,
      hasPrOrCommit: false,
      isDayCompleted: true,
    });

    expect(beforeScan[1].label).toBe("Draft Deliverable");
    expect(beforeScan[2].label).toBe("Validate Deliverable");
    expect(beforeScan[3].status).not.toBe("done");
    expect(beforeScan[4].status).not.toBe("done");

    const passedReport = analyzeCodeQuality(starterFiles, {
      testResults: [
        { name: "Deliverable Audit", passed: true },
        { name: "Starter Repo Scan", passed: true },
      ],
    });
    const afterScan = computeProcessStages({
      isCodingRole: false,
      hasStartedNotes: true,
      hasEditedIde: true,
      qualityReport: passedReport,
      allTestsPassed: true,
      hasPrOrCommit: false,
      isDayCompleted: true,
    });

    expect(afterScan.every((s) => s.status === "done")).toBe(true);
  });
});

describe("13 VS Code Templates Hub & Genuine In-Browser Engines", () => {
  it("contains 10 free WASM templates and 3 GitHub Codespaces starters", () => {
    expect(WORKSPACE_TEMPLATES).toHaveLength(13);
    expect(WORKSPACE_TEMPLATES.filter((t) => t.freeInBrowser)).toHaveLength(10);
    expect(WORKSPACE_TEMPLATES.filter((t) => !t.freeInBrowser)).toHaveLength(3);
  });

  it("executes MongoDB aggregation pipeline cleanly using mingo", () => {
    const mongoTpl = getWorkspaceTemplateById("mongodb-sandbox")!;
    const pipeline = JSON.parse(mongoTpl.files[0].content) as Array<Record<string, unknown>>;
    const rows = new Aggregator(pipeline).run(
      (mongoTpl.mongoCollectionSeed?.orders ?? []) as Array<Record<string, unknown>>
    );

    expect(rows[0]).toMatchObject({
      _id: "Electronics",
      totalRevenueInr: 7498,
      orderCount: 2,
    });
  });

  it("executes genuine PostgreSQL queries using PGlite WASM", async () => {
    const pgTpl = getWorkspaceTemplateById("postgresql-studio")!;
    const pg = new PGlite();
    const statements = pgTpl.files[0].content
      .split(";")
      .map((s) => s.trim())
      .filter(Boolean);
    let lastRows: Array<Record<string, unknown>> = [];
    for (const stmt of statements) {
      const res = await pg.query<Record<string, unknown>>(stmt);
      if (res.rows.length > 0) lastRows = res.rows;
    }

    expect(lastRows.length).toBe(4);
    expect(lastRows[0]).toMatchObject({ name: "Meera", score: 97 });

    const trackAvgFile = pgTpl.files.find((f) => f.path === "db/track_averages.sql");
    expect(trackAvgFile).toBeDefined();
    const avgStatements = trackAvgFile!.content
      .split(";")
      .map((s) => s.trim())
      .filter(Boolean);
    let avgRows: Array<Record<string, unknown>> = [];
    for (const stmt of avgStatements) {
      const res = await pg.query<Record<string, unknown>>(stmt);
      if (res.rows.length > 0) avgRows = res.rows;
    }
    expect(avgRows.length).toBeGreaterThanOrEqual(2);
  }, 45_000);

  it("compiles TypeScript starter files cleanly without Unexpected token syntax errors and preserves object literals", () => {
    for (const id of ["node-express-rest", "js-ts-dsa"]) {
      const tpl = getWorkspaceTemplateById(id)!;
      expect(tpl).toBeDefined();
      for (const file of tpl.files.filter((f) => f.path.endsWith(".ts"))) {
        const js = stripLightweightTypeScript(file.content);
        expect(() => new Function("require", "exports", "module", js)).not.toThrow();
      }
    }

    const objPreserved = stripLightweightTypeScript(
      `export async function POST(req: Request) { return Response.json({ ok: true, id: body?.id }, { status: 200 }); }`
    );
    expect(objPreserved).toContain("ok: true");
    expect(objPreserved).not.toContain("req: Request");
  });

  it("ensures every one of all 13 templates has >=3 files, clean quality scan, valid JSON/Java & runnable target resolution", () => {
    for (const tpl of WORKSPACE_TEMPLATES) {
      expect(tpl.files.length).toBeGreaterThanOrEqual(3);
      const q = analyzeCodeQuality(tpl.files);
      expect(q.securityIssues).toBe(0);
      expect(q.reliabilityBugs).toBe(0);

      for (const f of tpl.files) {
        if (f.path.endsWith(".json")) {
          expect(() => JSON.parse(f.content)).not.toThrow();
        }
        if (f.path.endsWith(".java")) {
          const javaCheck = prepareJavaForSandbox(f.content);
          expect(javaCheck.ok).toBe(true);
        }
      }

      if (tpl.engine !== "pyodide-notebook") {
        const readme = tpl.files.find((f) => f.path === "README.md");
        const resolved = resolveRunnableTemplateFile(tpl, tpl.files, readme);
        expect(resolved).toBeDefined();
        expect(resolved?.path).not.toBe("README.md");
      }
    }

    const htmlTpl = getWorkspaceTemplateById("html-tailwind")!;
    const htmlDoc = buildCombinedHtmlSrcdoc(htmlTpl.files, htmlTpl.files[1]);
    expect(htmlDoc).toContain(".checkout-card");
    expect(htmlDoc).toContain("updateCheckoutTotal");

    const reactDoc = buildReactBundleSrcdoc('console.log("ok")');
    expect(reactDoc).toContain('<div id="root"></div>');
  });
});

describe("Pricing Plan Matrix for Multi-File Studio & Quality Gate", () => {
  it("gates Templates Hub & Quality Dashboard in free_trial while unlocking pro", () => {
    const baseUser: Pick<
      User,
      "userType" | "institutionId" | "isSandboxTester" | "isDemoAdvanceEnabled" | "planTier" | "trialEndsAt"
    > = {
      userType: "student",
      institutionId: "inst-open-cohort",
      isSandboxTester: false,
      isDemoAdvanceEnabled: false,
      planTier: "free_trial",
      trialEndsAt: new Date(Date.now() + 3 * 86_400_000).toISOString(),
    };

    const trialPlan = getUserPlanStatus(baseUser);
    expect(trialPlan.canUseMultiFileStudio).toBe(false);
    expect(trialPlan.canUseQualityDashboard).toBe(false);

    const campusPlan = getUserPlanStatus({ ...baseUser, institutionId: "inst-vit", planTier: "pro" });
    expect(campusPlan.canUseMultiFileStudio).toBe(true);
    expect(campusPlan.canUseQualityDashboard).toBe(true);

    const proPlan = getUserPlanStatus({ ...baseUser, planTier: "pro" });
    expect(proPlan.canUseMultiFileStudio).toBe(true);
    expect(proPlan.canUseQualityDashboard).toBe(true);
  });

  it("blocks workspace until post-registration plan choice and revokes ₹0 eligibility after use or 5-day expiry", () => {
    const baseUser: Pick<
      User,
      | "userType"
      | "institutionId"
      | "isSandboxTester"
      | "isDemoAdvanceEnabled"
      | "planTier"
      | "trialEndsAt"
      | "planSelectionPending"
      | "freeTrialUsed"
    > = {
      userType: "student",
      institutionId: "inst-open-cohort",
      isSandboxTester: false,
      isDemoAdvanceEnabled: false,
      planTier: "free_trial",
      trialEndsAt: new Date(Date.now() + 5 * 86_400_000).toISOString(),
      planSelectionPending: true,
      freeTrialUsed: false,
    };

    const pending = getUserPlanStatus(baseUser);
    expect(pending.planSelectionPending).toBe(true);
    expect(pending.eligibleForFreeTrial).toBe(true);

    const activeFirstTrial = getUserPlanStatus({
      ...baseUser,
      planSelectionPending: false,
      freeTrialUsed: true,
    });
    expect(activeFirstTrial.trialExpired).toBe(false);
    expect(activeFirstTrial.eligibleForFreeTrial).toBe(false);

    const expiredTrial = getUserPlanStatus({
      ...baseUser,
      planSelectionPending: false,
      freeTrialUsed: true,
      trialEndsAt: new Date(Date.now() - 86_400_000).toISOString(),
    });
    expect(expiredTrial.trialExpired).toBe(true);
    expect(expiredTrial.eligibleForFreeTrial).toBe(false);
    expect(expiredTrial.trialDaysLeft).toBe(0);
  });
});
