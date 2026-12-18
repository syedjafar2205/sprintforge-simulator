import { describe, expect, it } from "vitest";
import {
  evaluateProductionBugDrill,
  PRODUCTION_BUG_DRILLS,
} from "../../src/domain/production-bug-drills";
import { computeEvidenceSkillMatrix } from "../../src/domain/skill-matrix";
import { buildAuthenticProjectBundle } from "../../src/lib/project-code-export";

describe("Production Bug-Fixing Drills (functional + sandbox security)", () => {
  it("fails every broken starter snippet and passes every reference fix across all 12 incidents", () => {
    expect(PRODUCTION_BUG_DRILLS.length).toBe(12);
    for (const drill of PRODUCTION_BUG_DRILLS) {
      const brokenRes = evaluateProductionBugDrill(drill.id, drill.brokenCode);
      expect(
        brokenRes.passedAll,
        `Broken code for ${drill.id} should NOT pass`
      ).toBe(false);

      const fixedRes = evaluateProductionBugDrill(drill.id, drill.referenceFix);
      expect(
        fixedRes.passedAll,
        `Reference fix for ${drill.id} failed: ${JSON.stringify(fixedRes.results)}`
      ).toBe(true);
    }
  });

  it("blocks dangerous globals, prototype pollution, and infinite loops in JS drills", () => {
    const attacks = [
      `function calculatePayable() { return process.env; }`,
      `function calculatePayable() { return eval("1+1"); }`,
      `function calculatePayable() { return ({}).__proto__; }`,
      `function calculatePayable() { while (true) {} }`,
    ];
    for (const payload of attacks) {
      const res = evaluateProductionBugDrill("bug-coupon-zero", payload);
      expect(res.passedAll).toBe(false);
    }
  });
});

describe("Evidence-Backed Skill Matrix", () => {
  it("never inflates skills for a brand-new student with zero completed work", () => {
    const matrix = computeEvidenceSkillMatrix({
      masteredTopicIds: [],
      oaPassedCount: 0,
      independentSolves: 0,
      dailyDeliverablesCount: 0,
      completedSubtasksCount: 0,
      rolesCoveredCount: 0,
      qualifierQualifiedCount: 0,
      interviewAverageScore: 0,
      publishedWorkflowsCount: 0,
      hasQualityGatePass: false,
    });
    expect(matrix.skills).toHaveLength(8);
    expect(matrix.verifiedCount).toBe(0);
    expect(matrix.practicingCount).toBe(0);
    expect(matrix.nextRecommendedSkill.practiceHref).toBe("/learn?track=sql");
  });

  it("verifies skills strictly when backed by real completed evidence", () => {
    const matrix = computeEvidenceSkillMatrix({
      masteredTopicIds: [
        "sql-01",
        "sql-02",
        "sql-03",
        "sql-04",
        "sql-05",
        "ai-01",
        "ai-02",
      ],
      oaPassedCount: 4,
      independentSolves: 6,
      dailyDeliverablesCount: 4,
      completedSubtasksCount: 3,
      rolesCoveredCount: 2,
      qualifierQualifiedCount: 1,
      interviewAverageScore: 78,
      publishedWorkflowsCount: 1,
      hasQualityGatePass: true,
    });
    expect(matrix.verifiedCount).toBeGreaterThanOrEqual(5);
    expect(
      matrix.skills.find((s) => s.id === "sql-databases")?.level
    ).toBe("verified");
    expect(
      matrix.skills.find((s) => s.id === "dsa-coding")?.level
    ).toBe("verified");
    expect(
      matrix.skills.find((s) => s.id === "ai-workflows")?.level
    ).toBe("verified");
  });
});

describe("Authentic Own-Code Project Export (authenticity + ZIP-slip security)", () => {
  it("refuses export when student has zero completed tasks", () => {
    const bundle = buildAuthenticProjectBundle({
      studentName: "Aarav",
      projectNumber: 1,
      projectName: "Checkout Guard",
      projectDomain: "FinTech",
      roleName: "Backend Developer",
      stackLabel: "TypeScript / Node",
      completedTasks: [],
    });
    expect(bundle.canExport).toBe(false);
    expect(bundle.files).toHaveLength(0);
  });

  it("exports sanitized README, VERIFICATION, and student code with zero path traversal", () => {
    const bundle = buildAuthenticProjectBundle({
      studentName: "Aarav",
      githubUsername: "aarav_dev",
      projectNumber: 4,
      projectName: "../../../etc/passwd",
      projectDomain: "HealthTech",
      roleName: "Backend Developer",
      stackLabel: "Python",
      completedTasks: [
        {
          calendarDay: 1,
          roleName: "Backend Developer",
          title: "../../malicious\\..\\file",
          submissionNotes: "def triage(slot):\n    return {'ok': True}\n",
          score: 94,
        },
      ],
    });
    expect(bundle.canExport).toBe(true);
    expect(bundle.archiveFilename).not.toContain("..");
    expect(bundle.files.map((f) => f.path)).toContain("README.md");
    expect(bundle.files.map((f) => f.path)).toContain("VERIFICATION.md");
    for (const file of bundle.files) {
      expect(file.path).not.toContain("..");
      expect(file.path.startsWith("/")).toBe(false);
    }
    const codeFile = bundle.files.find((f) => f.path.startsWith("src/"));
    expect(codeFile?.path.endsWith(".py")).toBe(true);
    expect(codeFile?.content).toContain("def triage");
  });
});
