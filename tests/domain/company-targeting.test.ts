import { describe, expect, test } from "vitest";
import {
  buildCompanyOaExam,
  COMPANY_OA_PRESET_SPECS,
  filterByCompanyTarget,
  inferCompanyTargets,
  COMPANY_TARGET_FILTERS,
  buildHrBehavioralQuestions,
  evaluateHrBehavioralAnswers,
  companyFilterCounts,
  buildOaAttemptSummary,
  formatOaCountdown,
  isOaTimeCritical,
} from "../../src/domain/company-targeting";
import { INTERVIEW_BANK_ALL } from "../../src/domain/interview-bank-60";
import type { InterviewBankQuestion } from "../../src/domain/interview-bank-types";
import type { InterviewBankAttempt } from "../../src/domain/types";

const ALL_IDS = new Set(INTERVIEW_BANK_ALL.map((q) => q.id));

describe("Company Target Filters (360-question bank tagging)", () => {
  test("exposes the 4 safe category filters (All, Top Product, Unicorn Startups, Mass Recruiters)", () => {
    const ids = COMPANY_TARGET_FILTERS.map((f) => f.id);
    expect(ids).toContain("all");
    expect(ids).toContain("top_product");
    expect(ids).toContain("unicorn_startups");
    expect(ids).toContain("mass_recruiters");
    expect(ids).toHaveLength(4);
    for (const f of COMPANY_TARGET_FILTERS) {
      expect(f.label.length).toBeGreaterThan(3);
      expect(f.matchKeywords.length).toBeGreaterThan(0);
    }
  });

  test("every one of the 360 real bank questions is classifiable into at least one company target category", () => {
    expect(INTERVIEW_BANK_ALL.length).toBe(360);
    for (const q of INTERVIEW_BANK_ALL) {
      const targets = inferCompanyTargets(q);
      expect(
        targets.length,
        `${q.id} (${q.title}) must match at least one company target category`
      ).toBeGreaterThanOrEqual(1);
      for (const t of targets) {
        expect(COMPANY_TARGET_FILTERS.some((f) => f.id === t)).toBe(true);
      }
    }
  });

  test("filterByCompanyTarget returns real bank questions only and narrows the list per category", () => {
    const all = filterByCompanyTarget(INTERVIEW_BANK_ALL, "all");
    expect(all.length).toBe(360);

    const topProduct = filterByCompanyTarget(INTERVIEW_BANK_ALL, "top_product");
    expect(topProduct.length).toBeGreaterThan(0);
    expect(topProduct.length).toBeLessThan(360);
    for (const q of topProduct) {
      expect(ALL_IDS.has(q.id)).toBe(true);
      expect(inferCompanyTargets(q)).toContain("top_product");
    }

    const unicorn = filterByCompanyTarget(INTERVIEW_BANK_ALL, "unicorn_startups");
    expect(unicorn.length).toBeGreaterThan(0);
    expect(unicorn.length).toBeLessThan(360);
    for (const q of unicorn) expect(ALL_IDS.has(q.id)).toBe(true);

    const mass = filterByCompanyTarget(INTERVIEW_BANK_ALL, "mass_recruiters");
    expect(mass.length).toBeGreaterThan(0);
    expect(mass.length).toBeLessThan(360);
    for (const q of mass) expect(ALL_IDS.has(q.id)).toBe(true);
  });

  test("keeps stable per-language ordering (by question number) after filtering", () => {
    const top = filterByCompanyTarget(INTERVIEW_BANK_ALL, "top_product");
    for (const lang of ["python", "java", "sql"] as const) {
      const nums = top.filter((q) => q.lang === lang).map((q) => q.number);
      const sorted = [...nums].sort((a, b) => a - b);
      expect(nums).toEqual(sorted);
    }
  });
});

describe("Company OA Timed Exam Presets (built from REAL bank questions)", () => {
  test("defines exactly 3 presets: Amazon 45m, Google 60m, Mass Recruiter 30m", () => {
    expect(COMPANY_OA_PRESET_SPECS.map((p) => p.id)).toEqual([
      "amazon_sde_45",
      "google_swe_60",
      "mass_recruiter_30",
    ]);
    expect(COMPANY_OA_PRESET_SPECS.map((p) => p.durationMinutes)).toEqual([45, 60, 30]);
    for (const spec of COMPANY_OA_PRESET_SPECS) {
      expect(spec.title.length).toBeGreaterThan(3);
      // Nominative-fair-use safety disclaimer must be present on every preset
      expect(spec.disclaimer).toContain("not affiliated with");
      expect(spec.disclaimer).toContain("respective owners");
    }
  });

  test("builds an 8-question timed exam per preset using only real, unique bank questions", () => {
    for (const spec of COMPANY_OA_PRESET_SPECS) {
      const exam = buildCompanyOaExam(spec.id, INTERVIEW_BANK_ALL);
      expect(exam, `${spec.id} must build an exam`).not.toBeNull();
      expect(exam!.spec.id).toBe(spec.id);
      expect(exam!.durationMinutes).toBe(spec.durationMinutes);
      expect(exam!.questions).toHaveLength(8);

      const ids = exam!.questions.map((q) => q.id);
      expect(new Set(ids).size).toBe(8);
      for (const id of ids) {
        expect(ALL_IDS.has(id), `${id} must be a real Coding Arena question`).toBe(true);
      }
      for (const q of exam!.questions) {
        expect(inferCompanyTargets(q).length).toBeGreaterThanOrEqual(1);
      }
      // Mixed difficulty like a real OA
      const diffs = new Set(exam!.questions.map((q) => q.difficulty));
      expect(diffs.size).toBeGreaterThanOrEqual(2);
    }

    const amazon = buildCompanyOaExam("amazon_sde_45", INTERVIEW_BANK_ALL, "python")!;
    const google = buildCompanyOaExam("google_swe_60", INTERVIEW_BANK_ALL, "python")!;
    expect(amazon.questions).toHaveLength(8);
    expect(google.questions).toHaveLength(8);
    expect(amazon.questions.every((q) => q.lang === "python")).toBe(true);
    expect(google.questions.every((q) => q.lang === "python")).toBe(true);
    const amazonIds = new Set(amazon.questions.map((q) => q.id));
    const shared = google.questions.filter((q) => amazonIds.has(q.id));
    expect(shared.length).toBeLessThan(8);
  });

  test("supports language-scoped OAs for Python, Java, and SQL", () => {
    for (const lang of ["python", "java", "sql"] as const) {
      for (const spec of COMPANY_OA_PRESET_SPECS) {
        const exam = buildCompanyOaExam(spec.id, INTERVIEW_BANK_ALL, lang)!;
        expect(exam.lang).toBe(lang);
        expect(exam.questions).toHaveLength(8);
        expect(exam.questions.every((q) => q.lang === lang)).toBe(true);
      }
    }
  });

  test("returns null for an unknown preset id (defensive)", () => {
    expect(buildCompanyOaExam("nope", INTERVIEW_BANK_ALL)).toBeNull();
  });

  test("exam questions keep starter code + reference solutions (real solvable tasks, not stubs)", () => {
    for (const spec of COMPANY_OA_PRESET_SPECS) {
      const exam = buildCompanyOaExam(spec.id, INTERVIEW_BANK_ALL)!;
      for (const q of exam.questions) {
        expect(q.starterCode.length).toBeGreaterThan(10);
        expect(q.referenceSolution.length).toBeGreaterThan(10);
        expect(q.prompt.length).toBeGreaterThan(10);
      }
    }
  });
});

describe("UI support helpers (filter chips + OA summary)", () => {
  test("companyFilterCounts returns per-filter counts including All = full bank", () => {
    const counts = companyFilterCounts(INTERVIEW_BANK_ALL);
    expect(counts.all).toBe(360);
    expect(counts.top_product).toBeGreaterThan(0);
    expect(counts.top_product).toBeLessThan(360);
    expect(counts.unicorn_startups).toBeGreaterThan(0);
    expect(counts.mass_recruiters).toBeGreaterThan(0);
  });

  test("buildOaAttemptSummary tracks attempted and passed from the real attempts record", () => {
    const exam = buildCompanyOaExam("amazon_sde_45", INTERVIEW_BANK_ALL)!;
    const before = buildOaAttemptSummary(exam.questions, {});
    expect(before.attempted).toBe(0);
    expect(before.passed).toBe(0);
    expect(before.total).toBe(8);
    expect(before.readyForNextRound).toBe(false);

    const q1 = exam.questions[0]!;
    const q2 = exam.questions[1]!;
    const attempts: Record<string, InterviewBankAttempt> = {
      [q1.id]: {
        questionId: q1.id,
        attemptsRun: 2,
        hintsUnlocked: 0,
        solutionViewed: false,
        solvedIndependently: true,
        updatedAt: new Date().toISOString(),
      },
      [q2.id]: {
        questionId: q2.id,
        attemptsRun: 1,
        hintsUnlocked: 1,
        solutionViewed: true,
        solvedIndependently: false,
        updatedAt: new Date().toISOString(),
      },
    };
    const after = buildOaAttemptSummary(exam.questions, attempts);
    expect(after.attempted).toBe(2);
    expect(after.passed).toBe(1);
    expect(after.total).toBe(8);
    expect(after.readyForNextRound).toBe(false);

    // q1 already solved; mark 5 more (indices 1..5) → 6 of 8 independently solved
    for (let i = 1; i <= 5; i += 1) {
      const q = exam.questions[i]!;
      attempts[q.id] = {
        questionId: q.id,
        attemptsRun: 1,
        hintsUnlocked: 0,
        solutionViewed: false,
        solvedIndependently: true,
        updatedAt: new Date().toISOString(),
      };
    }
    const done = buildOaAttemptSummary(exam.questions, attempts);
    expect(done.passed).toBe(6);
    expect(done.readyForNextRound).toBe(true);
  });

  test("formatOaCountdown renders mm:ss and 5-minute critical warning", () => {
    expect(formatOaCountdown(45 * 60)).toBe("45:00");
    expect(formatOaCountdown(305)).toBe("05:05");
    expect(formatOaCountdown(0)).toBe("00:00");
    expect(isOaTimeCritical(299)).toBe(true);
    expect(isOaTimeCritical(301)).toBe(false);
  });
});

describe("HR & Behavioral STAR Interview Mode", () => {
  test("builds 3 unique HR questions with STAR rubric, keywords, and model answers", () => {
    const qs = buildHrBehavioralQuestions({
      projectName: "Payments Sprint",
      roleName: "Backend Developer",
      attemptSeed: 0,
    });
    expect(qs).toHaveLength(3);
    expect(new Set(qs.map((q) => q.id)).size).toBe(3);
    for (const q of qs) {
      expect(q.id).toMatch(/^hr-/);
      expect(q.prompt.length).toBeGreaterThan(20);
      expect(q.whyAsked.length).toBeGreaterThan(20);
      expect(q.keywords).toContain("situation");
      expect(q.keywords).toContain("action");
      expect(q.keywords).toContain("result");
      expect(q.sample.toLowerCase()).toContain("situation");
      expect(q.sample.toLowerCase()).toContain("action");
      expect(q.sample.toLowerCase()).toContain("result");
    }
  });

  test("rotates question variants across attempt seeds (not one static set)", () => {
    const seed0 = buildHrBehavioralQuestions({
      projectName: "P",
      roleName: "R",
      attemptSeed: 0,
    });
    const seed1 = buildHrBehavioralQuestions({
      projectName: "P",
      roleName: "R",
      attemptSeed: 1,
    });
    const seed1Prompts = seed1.map((q) => q.prompt).join(" | ");
    const seed0Prompts = seed0.map((q) => q.prompt).join(" | ");
    expect(seed1Prompts).not.toBe(seed0Prompts);
  });

  test("covers core HR themes: conflict/pressure, ownership/failure, and culture/motivation", () => {
    const all = [0, 1, 2, 3, 4].flatMap((seed) =>
      buildHrBehavioralQuestions({ projectName: "P", roleName: "R", attemptSeed: seed })
    );
    const joined = all.map((q) => q.prompt.toLowerCase()).join(" | ");
    expect(joined).toContain("conflict");
    expect(joined).toContain("deadline");
    expect(joined).toContain("failure");
    expect(joined).toContain("why should we hire");
  });

  test("evaluateHrBehavioralAnswers grades STAR signals across all 3 responses", () => {
    const qs = buildHrBehavioralQuestions({
      projectName: "Payments",
      roleName: "Backend Developer",
      attemptSeed: 0,
    });
    const res = evaluateHrBehavioralAnswers(qs, {
      [qs[0]!.id]: "Situation: our API conflicted before release and risked missing the deadline.",
      [qs[1]!.id]: "Action: I fixed the root cause regression and added postmortem guardrails.",
      [qs[2]!.id]: "Why should we hire me? Result: reduced defects by 45% with zero rollbacks.",
    });
    expect(res.total).toBe(100);
    expect(res.starCheck).toEqual({ situation: true, action: true, result: true });
    expect(res.feedback).toHaveLength(3);
  });
});
