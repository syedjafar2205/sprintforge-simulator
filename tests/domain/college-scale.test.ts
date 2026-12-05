import { beforeEach, describe, expect, it } from "vitest";
import { detectBatchDuplicateSubmissions } from "../../src/domain/plagiarism";
import { buildPortfolioResumeBullets } from "../../src/domain/portfolio-export";
import {
  createInitialStudentProgress,
  getVisibleDailyState,
} from "../../src/domain/progression";
import {
  getInstituteDashboard,
  getStudentDailyWorkspace,
  getStudentToolWorkspace,
  resetStoreForTests,
  saveStudentToolWorkspace,
  toggleInstituteExamHoliday,
} from "../../src/repositories/store";

describe("Zero-Cost College Scale & Placement Readiness Features", () => {
  beforeEach(() => {
    resetStoreForTests();
  });

  it("flags near-identical copied submissions across students while ignoring tool evidence blocks and self-edits", () => {
    const baseCode = `
      export async function fetchPaginatedLedger(cursor: string, limit: number) {
        if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
          throw new Error("Invalid pagination limit");
        }
        const rows = await db.query("SELECT id, amount_cents FROM ledger WHERE id > $1 ORDER BY id ASC LIMIT $2", [cursor, limit]);
        return { items: rows, nextCursor: rows.at(-1)?.id ?? null };
      }
    `;

    const alerts = detectBatchDuplicateSubmissions([
      {
        userId: "u-a",
        studentName: "Aarav Sharma",
        githubUsername: "aarav-dev",
        taskTitle: "Implement cursor pagination endpoint",
        notes: `${baseCode}\n\n[MNC Workbench Evidence · SQL] SELECT 1;`,
      },
      {
        userId: "u-b",
        studentName: "Priya Nair",
        githubUsername: "priya-codes",
        taskTitle: "Implement cursor pagination endpoint",
        // Identical logic with comments tweaked & different proof block
        notes: `// My original solution\n${baseCode.replace(/\s+/g, " ")}\n[MNC Workbench Evidence · API] 200 OK`,
      },
      {
        userId: "u-a",
        studentName: "Aarav Sharma",
        githubUsername: "aarav-dev",
        taskTitle: "Implement cursor pagination endpoint",
        notes: baseCode,
      },
      {
        userId: "u-c",
        studentName: "Rohan Verma",
        githubUsername: "rohan-v",
        taskTitle: "Implement cursor pagination endpoint",
        notes: `function uniqueImplementation(offset: number, size: number) { const slice = records.slice(offset, offset + size); return { total: records.length, slice }; }`,
      },
    ]);

    expect(alerts).toHaveLength(1);
    expect(alerts[0].studentAGithub).toBe("aarav-dev");
    expect(alerts[0].studentBGithub).toBe("priya-codes");
    expect(alerts[0].similarityPct).toBeGreaterThanOrEqual(85);
  });

  it("freezes missed sprint task penalties when an institution activates Semester Exam Holiday Pause", () => {
    const progress = createInitialStudentProgress("u-exam", 5, "2026-12-01");
    expect(progress.tasks.length).toBeGreaterThan(0);

    const normalView = getVisibleDailyState(progress, "2026-12-05", false);
    expect(normalView.examPaused).toBe(false);
    expect(normalView.missedTasks.length).toBeGreaterThanOrEqual(1);

    const pausedView = getVisibleDailyState(progress, "2026-12-05", true);
    expect(pausedView.examPaused).toBe(true);
    expect(pausedView.missedTasks).toHaveLength(0);

    // Verify store-level toggle propagates cleanly to workspace & institute dashboard
    toggleInstituteExamHoliday("inst-vit", true, "End-Semester University Exams");
    const dashPaused = getInstituteDashboard("inst-vit");
    expect(dashPaused?.institution.examHoliday?.paused).toBe(true);
    expect(dashPaused?.institution.examHoliday?.reason).toContain("End-Semester");

    const studentWs = getStudentDailyWorkspace("u-fe-1");
    expect(studentWs.dailyState.examPaused).toBe(true);
    expect(studentWs.examHoliday?.paused).toBe(true);
  });

  it("syncs /learn masteredTopicIds and /playground snippets without clobbering sibling tool state", () => {
    saveStudentToolWorkspace("u-fe-1", {
      sqlStatements: ["CREATE TABLE orders (id INT);"],
    });
    saveStudentToolWorkspace("u-fe-1", {
      masteredTopicIds: ["fe-1", "fe-2", "sys-4"],
    });
    const afterLearn = saveStudentToolWorkspace("u-fe-1", {
      playgroundSnippets: [
        {
          id: "snip-1",
          title: "Debounce Hook",
          lang: "js",
          code: "const debounce = (fn, ms) => fn;",
          savedAt: "2026-12-05T10:00:00Z",
        },
      ],
    });

    expect(afterLearn.sqlStatements).toEqual(["CREATE TABLE orders (id INT);"]);
    expect(afterLearn.masteredTopicIds).toEqual(["fe-1", "fe-2", "sys-4"]);
    expect(afterLearn.playgroundSnippets).toHaveLength(1);
    expect(getStudentToolWorkspace("u-fe-1").playgroundSnippets?.[0].title).toBe(
      "Debounce Hook"
    );
  });

  it("generates deterministic ATS-ready resume bullets from verified sprint work and metrics", () => {
    const bullets = buildPortfolioResumeBullets({
      studentName: "Diya Menon",
      githubUsername: "diya-m",
      rolesCoveredCount: 5,
      currentProjectNumber: 3,
      reliabilityScore: 94,
      interviewAverageScore: 88,
      dailyDeliverables: [
        {
          title: "Build Zero-Downtime Webhook Retry Queue",
          roleName: "Backend Engineer",
          projectNumber: 2,
          sprintNumber: 1,
          prUrl: "https://github.com/acme/repo/pull/42",
          starSummary: "Implemented exponential backoff worker cutting failed webhooks by 91%.",
        },
      ],
      completedSubtasks: [
        {
          title: "Add Redis Rate Limiter",
          ciStatus: "passed",
          prUrl: "https://github.com/acme/repo/pull/19",
        },
      ],
      verificationHash: "SF-2026-99AB",
    });

    expect(bullets.length).toBeGreaterThanOrEqual(3);
    expect(bullets[0]).toContain("5/14 IT MNC roles");
    expect(bullets[0]).toContain("94%");
    expect(bullets[1]).toContain("[Backend Engineer]");
    expect(bullets[1]).toContain("https://github.com/acme/repo/pull/42");
    expect(bullets.at(-1)).toContain("88% average STAR rubric score");
    expect(bullets.at(-1)).toContain("SF-2026-99AB");
  });
});
