import { spawnSync } from "child_process";
import { beforeEach, describe, expect, it } from "vitest";
import {
  INTERVIEW_BANK_ALL,
  INTERVIEW_BANK_JAVA,
  INTERVIEW_BANK_JAVA_PLACEMENT,
  INTERVIEW_BANK_JAVA_PRO,
  INTERVIEW_BANK_PYTHON,
  INTERVIEW_BANK_PYTHON_PLACEMENT,
  INTERVIEW_BANK_PYTHON_PRO,
  INTERVIEW_BANK_SQL,
  INTERVIEW_BANK_SQL_PRO,
  canUnlockHint1,
  canUnlockHint2,
  canUnlockSolution,
  evaluateJavaInterviewAttempt,
  evaluateSqlInterviewAttempt,
  getInterviewBankStats,
} from "../../src/domain/interview-bank-60";
import {
  OA_CHALLENGES,
  buildOaJudgeScript,
  judgeSqlOaChallenge,
  parseOaJudgeOutput,
  type OaChallenge,
} from "../../src/domain/oa-judge";
import {
  PLACEMENT_DIAGNOSTIC_QUESTIONS,
  evaluatePlacementDiagnostic,
  inferAcademicStage,
} from "../../src/domain/placement-diagnostic";
import {
  buildSprintDailyTasks,
  applyPlacementFastTrack,
  createInitialStudentProgress,
} from "../../src/domain/progression";
import {
  explainCodeLineInSimpleWords,
  extractMatchingTerms,
} from "../../src/domain/plain-english";
import { ROLE_CAREER_GUIDES } from "../../src/domain/role-guides";
import { ROLE_CATALOG } from "../../src/domain/roles";
import {
  TECH_STACK_BLUEPRINTS,
  evaluateTechInterviewSession,
  type TechStackId,
} from "../../src/domain/tech-interview-engine";
import type { InterviewBankAttempt, RoleId } from "../../src/domain/types";
import {
  fastTrackStudentPlacement,
  getPortfolioByUsername,
  getRecruiterShortlistByCode,
  registerStudent,
  resetStoreForTests,
  saveStudentToolWorkspace,
} from "../../src/repositories/store";

describe("60 Most-Asked Interview Bank, 14-Role Guides, Placement Fast-Track & Tech Readiness Engine", () => {
  beforeEach(() => {
    resetStoreForTests();
  });

  it("contains 360 unique interview questions (120 Python, 120 SQL, 120 Java) with complete hints & dry-run traces", () => {
    expect(INTERVIEW_BANK_PYTHON).toHaveLength(20);
    expect(INTERVIEW_BANK_PYTHON_PLACEMENT).toHaveLength(30);
    expect(INTERVIEW_BANK_PYTHON_PRO).toHaveLength(70);
    expect(INTERVIEW_BANK_SQL).toHaveLength(20);
    expect(INTERVIEW_BANK_SQL_PRO).toHaveLength(100);
    expect(INTERVIEW_BANK_JAVA).toHaveLength(20);
    expect(INTERVIEW_BANK_JAVA_PLACEMENT).toHaveLength(30);
    expect(INTERVIEW_BANK_JAVA_PRO).toHaveLength(70);
    expect(INTERVIEW_BANK_ALL).toHaveLength(360);

    const seen = new Set<string>();
    for (const q of INTERVIEW_BANK_ALL) {
      expect(seen.has(q.id)).toBe(false);
      seen.add(q.id);
      expect(q.hint1.length).toBeGreaterThan(15);
      expect(q.hint2.length).toBeGreaterThan(15);
      expect(q.referenceSolution.length).toBeGreaterThan(15);
      expect(q.explanation.length).toBeGreaterThan(15);
      expect(q.dryRunSteps.length).toBeGreaterThanOrEqual(2);
    }
  });

  it("executes all 120 Python interview questions (reference passes & starter fails) when Python is installed", () => {
    const pyCheck = spawnSync("python", ["--version"], { encoding: "utf8" });
    if (pyCheck.status !== 0) return;

    for (const q of [...INTERVIEW_BANK_PYTHON, ...INTERVIEW_BANK_PYTHON_PLACEMENT, ...INTERVIEW_BANK_PYTHON_PRO]) {
      const adapter: OaChallenge = {
        id: q.id,
        title: q.title,
        lang: "python",
        difficulty: "Medium",
        prompt: q.prompt,
        starterCode: q.starterCode,
        referenceSolution: q.referenceSolution,
        cases: q.pythonCases ?? [],
      };
      const passRun = spawnSync(
        "python",
        ["-c", buildOaJudgeScript(adapter, q.referenceSolution)],
        { encoding: "utf8" }
      );
      expect(passRun.status, `Python error on ${q.id}: ${passRun.stderr}`).toBe(0);
      const parsedPass = parseOaJudgeOutput(passRun.stdout);
      expect(parsedPass.allPassed, `Ref solution failed ${q.id}: ${parsedPass.firstFailure}`).toBe(true);

      const failRun = spawnSync(
        "python",
        ["-c", buildOaJudgeScript(adapter, q.starterCode)],
        { encoding: "utf8" }
      );
      const parsedFail = parseOaJudgeOutput(failRun.stdout);
      expect(parsedFail.allPassed, `Starter stub unexpectedly passed ${q.id}`).toBe(false);
    }
  }, 120_000);

  it("validates all 120 SQL interview queries and all 120 Java challenges strictly", () => {
    for (const q of [...INTERVIEW_BANK_SQL, ...INTERVIEW_BANK_SQL_PRO]) {
      const passRes = evaluateSqlInterviewAttempt(q, q.referenceSolution);
      expect(passRes.passed, `SQL ref failed ${q.id}: ${passRes.summary} (${passRes.details.join("; ")})`).toBe(true);

      const failRes = evaluateSqlInterviewAttempt(q, q.starterCode);
      expect(failRes.passed, `SQL starter unexpectedly passed ${q.id}`).toBe(false);
    }

    for (const q of [...INTERVIEW_BANK_JAVA, ...INTERVIEW_BANK_JAVA_PLACEMENT, ...INTERVIEW_BANK_JAVA_PRO]) {
      const passRes = evaluateJavaInterviewAttempt(q, q.referenceSolution);
      expect(passRes.passed, `Java ref failed ${q.id}: ${passRes.details.join("; ")}`).toBe(true);

      const failRes = evaluateJavaInterviewAttempt(q, q.starterCode);
      expect(failRes.passed, `Java starter unexpectedly passed ${q.id}`).toBe(false);
    }
  });

  it("enforces Attempt -> Hint 1 -> Hint 2 -> Solution gate and separates Independent Solves vs Guided Practice", () => {
    const step0: InterviewBankAttempt = {
      questionId: "iq-py-01",
      attemptsRun: 0,
      hintsUnlocked: 0,
      solutionViewed: false,
      solvedIndependently: false,
      updatedAt: "2026-12-06T00:00:00Z",
    };
    expect(canUnlockHint1(step0)).toBe(false);
    expect(canUnlockHint2(step0)).toBe(false);
    expect(canUnlockSolution(step0)).toBe(false);

    const step1 = { ...step0, attemptsRun: 1, hintsUnlocked: 1 };
    expect(canUnlockHint1(step1)).toBe(true);
    expect(canUnlockHint2(step1)).toBe(true);
    expect(canUnlockSolution(step1)).toBe(false);

    const step2 = { ...step1, hintsUnlocked: 2 };
    expect(canUnlockSolution(step2)).toBe(true);

    const realVit = registerStudent({
      name: "Priya Nair",
      email: "priya.vit@vit.ac.in",
      institutionCode: "VIT-2026",
      githubUsername: "priya_vit",
      password: "Password99",
    });

    saveStudentToolWorkspace(realVit.user.id, {
      interviewBankAttempts: {
        "iq-py-01": {
          questionId: "iq-py-01",
          attemptsRun: 2,
          hintsUnlocked: 0,
          solutionViewed: false,
          solvedIndependently: true,
          updatedAt: "2026-12-06T00:00:00Z",
        },
        "iq-sql-01": {
          questionId: "iq-sql-01",
          attemptsRun: 1,
          hintsUnlocked: 2,
          solutionViewed: true,
          solvedIndependently: true, // must NOT count as independent if solutionViewed=true!
          updatedAt: "2026-12-06T00:00:00Z",
        },
      },
    });

    const pf = getPortfolioByUsername("priya_vit");
    expect(pf?.interviewBankStats.independentSolves).toBe(1);
    expect(pf?.interviewBankStats.guidedPracticeSolves).toBe(1);

    const stats = getInterviewBankStats(INTERVIEW_BANK_ALL, {
      "iq-py-01": {
        questionId: "iq-py-01",
        attemptsRun: 1,
        hintsUnlocked: 0,
        solutionViewed: false,
        solvedIndependently: true,
        updatedAt: "",
      },
    });
    expect(stats.independentSolves).toBe(1);

    const shortlist = getRecruiterShortlistByCode("VIT-2026");
    const candidate = shortlist?.candidates.find((c) => c.githubUsername === "priya_vit");
    expect(candidate?.independentInterviewSolves).toBe(1);
    expect(candidate?.guidedInterviewPractice).toBe(1);
  });

  it("provides a complete Career Guide for all 14 IT MNC roles", () => {
    const roleIds = Object.keys(ROLE_CATALOG) as RoleId[];
    expect(roleIds).toHaveLength(14);
    for (const rid of roleIds) {
      const g = ROLE_CAREER_GUIDES[rid];
      expect(g).toBeDefined();
      expect(g.dayToDay).toHaveLength(3);
      expect(g.mustLearnSkills).toHaveLength(4);
      expect(g.interviewFocus).toHaveLength(3);
      expect(g.businessImpact.length).toBeGreaterThan(20);
      expect(g.learnHref.startsWith("/learn")).toBe(true);
    }
  });

  it("evaluates 5-Q placement diagnostic and fast-tracks 3rd/4th-year students cleanly without downgrading", () => {
    expect(inferAcademicStage(2028)).toBe("foundation");
    expect(inferAcademicStage(2026)).toBe("placement");

    const weakRes = evaluatePlacementDiagnostic([0, 0, 1, 0, 1]);
    expect(weakRes.recommendedProject).toBe(1);

    const correctAnswers = PLACEMENT_DIAGNOSTIC_QUESTIONS.map((q) => q.answerIndex);
    const strongRes = evaluatePlacementDiagnostic(correctAnswers);
    expect(strongRes.score).toBe(5);
    expect(strongRes.recommendedProject).toBe(41);

    const p1 = createInitialStudentProgress("u-test-ft", 0);
    const p41 = applyPlacementFastTrack(p1, 41, 5, "java_backend");
    expect(p41.projectNumber).toBe(41);
    expect(p41.placementDiagnosticScore).toBe(5);
    expect(p41.fastTrackedFromProject).toBe(1);

    // Must never downgrade from 41 back to 11
    const noDowngrade = applyPlacementFastTrack(p41, 11, 3);
    expect(noDowngrade.projectNumber).toBe(41);

    const reg = registerStudent({
      name: "FastTrack Student",
      email: "fasttrack.bank@vit.ac.in",
      institutionCode: "VIT-2026",
      password: "Password99",
      githubUsername: "fasttrack_bank",
    });
    const ws = fastTrackStudentPlacement(reg.user.id, 11, 3, "python_ai");
    expect(ws.progress.projectNumber).toBe(11);
    expect(ws.user.academicStage).toBe("placement");
  });

  it("evaluates end-to-end 4-round interviews across all 5 tech stacks and computes weak links", () => {
    const stacks = Object.keys(TECH_STACK_BLUEPRINTS) as TechStackId[];
    expect(stacks).toHaveLength(5);

    for (const sid of stacks) {
      for (const tier of ["service_mnc", "product_startup"] as const) {
        const rounds = TECH_STACK_BLUEPRINTS[sid].roundsByTier[tier];
        expect(rounds).toHaveLength(4);

        const weakEval = evaluateTechInterviewSession(rounds, {
          1: "short",
          2: "",
          3: "",
          4: "",
        });
        expect(weakEval.overallReadinessPct).toBeLessThan(30);
        expect(weakEval.weakLinks.length).toBe(4);

        const strongAnswers: Record<number, string> = {};
        for (const r of rounds) {
          strongAnswers[r.roundNumber] =
            `${r.modelTakeaway} ${r.requiredKeywords.join(" ")} ` +
            "detailed engineering explanation covering edge cases, safety, latency, and verification.";
        }
        const strongEval = evaluateTechInterviewSession(rounds, strongAnswers);
        expect(strongEval.overallReadinessPct).toBeGreaterThanOrEqual(80);
        expect(strongEval.weakLinks).toHaveLength(0);
      }
    }
  });

  it("provides plain-English jargon translations, simple code explanations, and role-specific sprint steps across all 14 roles", () => {
    const hits = extractMatchingTerms(
      "Build REST endpoint with HTTP 400 validation, composite index, and Idempotency key"
    );
    expect(hits.length).toBeGreaterThanOrEqual(3);
    expect(explainCodeLineInSimpleWords("def get_product(id):")).toContain("recipe called `get_product`");
    expect(explainCodeLineInSimpleWords("SELECT id FROM orders LEFT JOIN products ON orders.product_id = products.id;")).toContain("EVERY row");

    const roles = Object.keys(ROLE_CATALOG) as RoleId[];
    for (const rid of roles) {
      const expressTasks = buildSprintDailyTasks(1, 1, rid).filter((t) => !t.isWeekend);
      expect(expressTasks.length).toBe(5);
      const fullTasks = buildSprintDailyTasks(5, 1, rid, "full_sprint").filter((t) => !t.isWeekend);
      expect(fullTasks.length).toBe(10);
      expect(expressTasks[0].learnings[0]).toContain("In Simple Words");
      expect(expressTasks[0].subItems).toHaveLength(4);
      expect(expressTasks[0].subItems[0].steps.some((s) => s.includes("Open Sprint Tool"))).toBe(true);
    }
  });

  it("captures stdout logs and per-test caseLogs in OA judge output across coding & SQL checks", () => {
    const parsed = parseOaJudgeOutput(
      [
        "debug pair=(0,1)",
        '__OA_RESULT__:{"passed":2,"total":2,"allPassed":true,"caseLogs":[{"label":"Sample 1","passed":true,"hidden":false,"inputSummary":"[[2,7,11,15],9]","expectedSummary":"[0,1]","actualSummary":"[0,1]"},{"label":"Hidden 1","passed":true,"hidden":true,"inputSummary":"[hidden edge-case input]","expectedSummary":"Matched hidden check","actualSummary":"Matched hidden check"}]}',
      ].join("\n")
    );
    expect(parsed.found).toBe(true);
    expect(parsed.allPassed).toBe(true);
    expect(parsed.stdout).toBe("debug pair=(0,1)");
    expect(parsed.caseLogs).toHaveLength(2);
    expect(parsed.caseLogs?.[1].hidden).toBe(true);

    const jsChallenge: OaChallenge = {
      id: "test-js-logs",
      title: "Add Two",
      lang: "js",
      difficulty: "Easy",
      prompt: "Return a + b",
      starterCode: "function solve(a, b) { return a + b; }",
      referenceSolution: "function solve(a, b) { return a + b; }",
      cases: [{ label: "Sample 1", argsJson: "[2, 3]", expectedJson: "5", hidden: false }],
    };
    const harness = buildOaJudgeScript(jsChallenge, jsChallenge.referenceSolution);
    expect(harness).toContain("caseLogs: __caseLogs");

    const sqlChallenge = OA_CHALLENGES.find((c) => c.lang === "sql")!;
    const sqlRes = judgeSqlOaChallenge(sqlChallenge, sqlChallenge.referenceSolution);
    expect(sqlRes.allPassed).toBe(true);
    expect(sqlRes.caseLogs && sqlRes.caseLogs.length).toBeGreaterThan(0);
  });
});
