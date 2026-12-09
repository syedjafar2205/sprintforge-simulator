import { spawnSync } from "child_process";
import vm from "vm";
import { beforeEach, describe, expect, it } from "vitest";
import portfolioOgImage from "../../src/app/portfolio/[username]/opengraph-image";
import recruiterOgImage from "../../src/app/recruiter/[code]/opengraph-image";
import {
  buildOaJudgeScript,
  judgeSqlOaChallenge,
  OA_CHALLENGES,
  parseOaJudgeOutput,
} from "../../src/domain/oa-judge";
import {
  detectBatchDuplicateSubmissions,
  detectSoloPasteRisk,
  normalizeSubmissionForSimilarity,
} from "../../src/domain/plagiarism";
import { buildPortfolioResumeBullets } from "../../src/domain/portfolio-export";
import {
  createInitialStudentProgress,
  getVisibleDailyState,
} from "../../src/domain/progression";
import {
  getInstituteDashboard,
  getPortfolioByUsername,
  getStudentDailyWorkspace,
  getStudentToolWorkspace,
  registerStudent,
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

    const reg = registerStudent({
      name: "Holiday Student",
      email: "holiday.exam@vit.ac.in",
      institutionCode: "VIT-2026",
      password: "Password99",
      githubUsername: "holiday_student",
    });
    const studentWs = getStudentDailyWorkspace(reg.user.id);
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
      projectName: "ShopFast Commerce: Checkout Integrity",
      techStack: ["TypeScript", "PostgreSQL"],
      dailyDeliverables: [
        {
          title: "Build Zero-Downtime Webhook Retry Queue",
          roleName: "Backend Engineer",
          projectNumber: 2,
          sprintNumber: 1,
          prUrl: "https://github.com/roleloop-demo/repo/pull/42",
          starSummary: "Implemented exponential backoff worker cutting failed webhooks by 91%.",
        },
      ],
      completedSubtasks: [
        {
          title: "Add Redis Rate Limiter",
          ciStatus: "passed",
          prUrl: "https://github.com/roleloop-demo/repo/pull/19",
        },
      ],
      verificationHash: "SF-2026-99AB",
    });

    expect(bullets.length).toBeGreaterThanOrEqual(3);
    expect(bullets[0]).toContain("ShopFast Commerce");
    expect(bullets[0]).toContain("94%");
    expect(bullets[1]).toContain("Backend Engineer");
    expect(bullets[1]).toContain("cutting failed webhooks by 91%");
    expect(bullets.at(-1)).toContain("88% average score");
  });

  it("verifies JS, Java, Python & SQL OA judge passes all 40 reference solutions and rejects unmodified starter stubs", async () => {
    expect(OA_CHALLENGES.length).toBeGreaterThanOrEqual(40);
    expect(OA_CHALLENGES.filter((c) => c.lang === "java").length).toBe(10);
    for (const challenge of OA_CHALLENGES.filter((c) => c.lang === "java")) {
      const logs: string[] = [];
      const refScript = buildOaJudgeScript(challenge, challenge.referenceSolution);
      vm.runInNewContext(refScript, {
        console: { log: (...args: unknown[]) => logs.push(args.map(String).join(" ")) },
      });
      const outcome = parseOaJudgeOutput(logs.join("\n"));
      expect(outcome.found, `Java OA missing result: ${challenge.title}`).toBe(true);
      expect(outcome.allPassed, `Java OA failed: ${challenge.title} -> ${outcome.firstFailure}`).toBe(true);
      expect(outcome.passed).toBe(challenge.cases.length);

      const stubLogs: string[] = [];
      const stubScript = buildOaJudgeScript(challenge, challenge.starterCode);
      vm.runInNewContext(stubScript, {
        console: { log: (...args: unknown[]) => stubLogs.push(args.map(String).join(" ")) },
      });
      const stubOutcome = parseOaJudgeOutput(stubLogs.join("\n"));
      expect(stubOutcome.allPassed, `Java OA stub unexpectedly passed: ${challenge.title}`).toBe(false);
    }
    for (const challenge of OA_CHALLENGES.filter((c) => c.lang === "sql")) {
      const refOutcome = judgeSqlOaChallenge(challenge, challenge.referenceSolution);
      expect(refOutcome.allPassed, `SQL OA ref failed: ${challenge.title} -> ${refOutcome.firstFailure}`).toBe(true);
      expect(refOutcome.passed).toBe(challenge.cases.length);
      const stubOutcome = judgeSqlOaChallenge(challenge, challenge.starterCode);
      expect(stubOutcome.allPassed, `SQL OA stub unexpectedly passed: ${challenge.title}`).toBe(false);
    }
    for (const challenge of OA_CHALLENGES.filter((c) => c.lang === "js")) {
      const logs: string[] = [];
      const refScript = buildOaJudgeScript(challenge, challenge.referenceSolution);
      vm.runInNewContext(refScript, {
        console: { log: (...args: unknown[]) => logs.push(args.map(String).join(" ")) },
      });
      const outcome = parseOaJudgeOutput(logs.join("\n"));
      expect(outcome.found).toBe(true);
      expect(outcome.allPassed).toBe(true);
      expect(outcome.passed).toBe(challenge.cases.length);

      // Starter stub must NOT pass the judge without user implementation
      const stubLogs: string[] = [];
      const stubScript = buildOaJudgeScript(challenge, challenge.starterCode);
      vm.runInNewContext(stubScript, {
        console: { log: (...args: unknown[]) => stubLogs.push(args.map(String).join(" ")) },
      });
      const stubOutcome = parseOaJudgeOutput(stubLogs.join("\n"));
      expect(stubOutcome.allPassed).toBe(false);
    }

    const pyCheck = spawnSync("python", ["--version"], { encoding: "utf8" });
    if (pyCheck.status === 0) {
      for (const challenge of OA_CHALLENGES.filter((c) => c.lang === "python")) {
        const refRes = spawnSync(
          "python",
          ["-c", buildOaJudgeScript(challenge, challenge.referenceSolution)],
          { encoding: "utf8" }
        );
        expect(refRes.status).toBe(0);
        const outcome = parseOaJudgeOutput(refRes.stdout);
        expect(outcome.found).toBe(true);
        expect(outcome.allPassed).toBe(true);
        expect(outcome.passed).toBe(challenge.cases.length);

        const stubRes = spawnSync(
          "python",
          ["-c", buildOaJudgeScript(challenge, challenge.starterCode)],
          { encoding: "utf8" }
        );
        const stubOutcome = parseOaJudgeOutput(stubRes.stdout);
        expect(stubOutcome.allPassed).toBe(false);
      }

      // True must NOT satisfy integer 1 assertions in Python judge
      const subsetChallenge = OA_CHALLENGES.find((c) => c.id === "oa-subsets-count-py")!;
      const boolHack = spawnSync(
        "python",
        ["-c", buildOaJudgeScript(subsetChallenge, "def solve(nums):\n    return True")],
        { encoding: "utf8" }
      );
      expect(parseOaJudgeOutput(boolHack.stdout).allPassed).toBe(false);
    }

    // Wrong code fails cleanly with hidden assertion masking
    const twoSum = OA_CHALLENGES[0];
    const logs: string[] = [];
    const buggyScript = buildOaJudgeScript(twoSum, "function solve() { return [0, 1]; }");
    vm.runInNewContext(buggyScript, {
      console: { log: (...args: unknown[]) => logs.push(args.map(String).join(" ")) },
    });
    const outcome = parseOaJudgeOutput(logs.join("\n"));
    expect(outcome.allPassed).toBe(false);
    expect(outcome.passed).toBeLessThan(twoSum.cases.length);

    // Plagiarism normalizer must preserve https:// URLs while stripping line comments
    const normUrl = normalizeSubmissionForSimilarity("  // note\n  See https://github.com/org/repo/pull/42");
    expect(normUrl).toContain("https://github.com/org/repo/pull/42");

    // Both OpenGraph image routes must render PNG ImageResponse (HTTP 200) cleanly
    const pfOg = await portfolioOgImage({
      params: Promise.resolve({ username: "aarav_fe" }),
    });
    expect(pfOg.status).toBe(200);
    expect(pfOg.headers.get("content-type")).toContain("image/png");

    const recOg = await recruiterOgImage({
      params: Promise.resolve({ code: "VIT2026" }),
    });
    expect(recOg.status).toBe(200);
    expect(recOg.headers.get("content-type")).toContain("image/png");
  }, 45_000);

  it("flags solo high-paste zero-run submissions while clearing active coders and links OA count into portfolio", () => {
    const pasteAlerts = detectSoloPasteRisk([
      {
        userId: "u-paste",
        studentName: "Paste User",
        githubUsername: "paste_u",
        taskTitle: "Implement Auth",
        pastedChars: 240,
        typedChars: 10,
        runCount: 0,
        totalChars: 250,
      },
      {
        userId: "u-coder",
        studentName: "Coder User",
        githubUsername: "coder_u",
        taskTitle: "Implement Auth",
        pastedChars: 240,
        typedChars: 10,
        runCount: 3,
        totalChars: 250,
      },
    ]);
    expect(pasteAlerts).toHaveLength(1);
    expect(pasteAlerts[0].githubUsername).toBe("paste_u");
    expect(pasteAlerts[0].pasteRatioPct).toBeGreaterThanOrEqual(90);

    const reg = registerStudent({
      name: "Aarav OA",
      email: "oa.student@vit.ac.in",
      institutionCode: "VIT-2026",
      password: "Password99",
      githubUsername: "oa_student",
    });
    saveStudentToolWorkspace(reg.user.id, {
      oaResults: [
        {
          challengeId: "oa-two-sum-js",
          lang: "js",
          passed: 4,
          total: 4,
          passedAt: "2026-12-06T00:00:00Z",
        },
      ],
    });
    const portfolio = getPortfolioByUsername(reg.user.githubUsername);
    expect(portfolio?.oaPassedCount).toBe(1);

    const bullets = buildPortfolioResumeBullets({
      studentName: "Aarav",
      githubUsername: "aarav_fe",
      rolesCoveredCount: 2,
      currentProjectNumber: 1,
      reliabilityScore: 100,
      interviewAverageScore: null,
      oaPassedCount: portfolio?.oaPassedCount,
      dailyDeliverables: [],
      completedSubtasks: [],
      verificationHash: "PROOF-123",
    });
    expect(bullets.some((b) => b.includes("Online Assessment"))).toBe(true);
  });
});
