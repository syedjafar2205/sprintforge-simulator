import { describe, expect, it } from "vitest";
import {
  buildPlacementLadder75,
  buildPlacementLadderIdSet,
  getPlacementLadderStats,
  inferLadderPattern,
} from "../../src/domain/coding-ladder";
import { INTERVIEW_BANK_ALL } from "../../src/domain/interview-bank-60";
import {
  buildDefaultAtsResumeData,
  evaluateAtsResumeScore,
} from "../../src/domain/ats-resume";
import { signSessionToken } from "../../src/domain/security";
import { GET as getLeaderboard } from "../../src/app/api/leaderboard/route";
import { registerStudent, resetStoreForTests } from "../../src/repositories/store";

describe("Top 75 Ladder, Privacy-Safe Leaderboard API & Editable 100% ATS Resume Studio", () => {
  it("selects 75 balanced Must-Do placement challenges (25 Py + 25 Java + 25 SQL) and infers patterns", () => {
    const map = buildPlacementLadder75(INTERVIEW_BANK_ALL);
    expect(map.python).toHaveLength(25);
    expect(map.java).toHaveLength(25);
    expect(map.sql).toHaveLength(25);

    const idSet = buildPlacementLadderIdSet(INTERVIEW_BANK_ALL);
    expect(idSet.size).toBe(75);

    const stats = getPlacementLadderStats(INTERVIEW_BANK_ALL, {
      [map.python[0]!.question.id]: {
        questionId: map.python[0]!.question.id,
        attemptsRun: 1,
        hintsUnlocked: 0,
        solutionViewed: false,
        solvedIndependently: true,
        updatedAt: new Date().toISOString(),
      },
    });
    expect(stats.total).toBe(75);
    expect(stats.solvedTotal).toBe(1);
    expect(stats.byLang.python.solved).toBe(1);
    expect(inferLadderPattern(map.sql[0]!.question).length).toBeGreaterThan(3);
  });

  it("builds a complete 1-page A4 executive template and computes honest real-time ATS scores", () => {
    const clean = buildDefaultAtsResumeData({
      username: "priya_strict",
      studentName: "Priya Sharma",
      college: "VIT Vellore",
      graduationYear: 2026,
      projectTitle: "ShopFast Flash-Sale Engine",
      techStack: ["Next.js", "PostgreSQL", "Redis"],
      rolesCoveredCount: 4,
      oaPassedCount: 6,
      independentSolves: 18,
      atsScore: 94,
      verificationHash: "PROOF-PRIYA98VIT",
      resumeBullets: [
        "Engineered idempotent checkout inventory guards eliminating 100% of flash-sale overbooking.",
        "Optimized PostgreSQL composite indexes cutting P95 latency by 64% across concurrent APIs.",
        "Automated Playwright regression & OWASP API checks achieving 94% coverage.",
      ],
    });
    const fullAudit = evaluateAtsResumeScore(clean);
    expect(clean.templateStyle).toBe("modern_executive");
    expect(clean.accentColor).toBe("#0891B2");
    expect(clean.iconStyle).toBe("clean_icons");
    expect(clean.projects.length).toBe(2);
    expect(clean.experiences[0]!.bullets.length).toBeGreaterThanOrEqual(4);
    expect(fullAudit.score).toBeGreaterThanOrEqual(90);
    expect(fullAudit.a4FillStatus).toBe("optimal");

    // Day-1 fresh account still gets full editable A4 template without "0%" or "Solved 0" strings
    const fresh = buildDefaultAtsResumeData({
      username: "jafar_day1",
      studentName: "Jafar Syed",
      college: "BCA",
      graduationYear: 2027,
      projectTitle: "ShopFast Commerce",
      techStack: ["Next.js", "PostgreSQL"],
      rolesCoveredCount: 1,
      oaPassedCount: 0,
      independentSolves: 0,
      atsScore: 4,
      resumeBullets: [
        "Completed verified engineering work with 0% on-time delivery reliability.",
      ],
    });
    expect(fresh.educationSchool).toBe("Institute of Engineering & Technology");
    expect(fresh.educationDegree).toContain("BCA");
    expect(fresh.experiences[0]?.bullets.join(" ")).not.toContain("0%");
    expect(fresh.achievements.join(" ")).not.toContain("Solved 0");
    expect(evaluateAtsResumeScore(fresh).score).toBeGreaterThanOrEqual(85);

    // Stripping content & metrics immediately drops the real-time ATS score
    const sparseWeak = {
      ...clean,
      email: "bad-email",
      experiences: [
        {
          id: "e1",
          title: "Intern",
          subtitleOrStack: "Co",
          dateOrMeta: "2026",
          bullets: ["worked on coding tasks"],
        },
      ],
      projects: [],
      achievements: [],
    };
    const weakAudit = evaluateAtsResumeScore(sparseWeak);
    expect(weakAudit.score).toBeLessThan(45);
    expect(weakAudit.a4FillStatus).toBe("sparse");

    // Pasting a demanding JD dynamically recalculates keyword coverage
    const mismatchedJdAudit = evaluateAtsResumeScore(
      clean,
      "Looking for Kubernetes AWS Terraform Java Spring Boot Docker Redis GraphQL CI/CD Python FastAPI"
    );
    expect(mismatchedJdAudit.score).not.toBe(fullAudit.score);
  });

  it("enforces authentication on GET /api/leaderboard and never leaks PII fields", async () => {
    resetStoreForTests();
    const unauth = await getLeaderboard(new Request("http://localhost/api/leaderboard"));
    expect(unauth.status).toBe(401);

    const reg = registerStudent({
      name: "Aarav Verma",
      email: "aarav.secret@vitstudent.ac.in",
      isIndividualLearner: true,
      password: "Password123!",
      emailVerified: true,
      requirePlanSelection: false,
    });
    reg.user.college = "VIT Vellore";
    const cookie = `roleloop_session=${signSessionToken({
      id: reg.user.id,
      type: "student",
      planState: "pro",
    })}`;

    const res = await getLeaderboard(
      new Request("http://localhost/api/leaderboard", { headers: { cookie } })
    );
    expect(res.status).toBe(200);
    const jsonText = await res.text();
    const parsed = JSON.parse(jsonText) as {
      ok: boolean;
      myCollegeTop10: Array<{ handle: string; displayName: string }>;
      allCampusTop10: Array<{ handle: string }>;
    };
    expect(parsed.ok).toBe(true);
    expect(parsed.myCollegeTop10.length).toBeGreaterThanOrEqual(1);
    expect(parsed.myCollegeTop10[0]?.displayName).toBe("Aarav V.");
    // Zero PII leakage check
    expect(jsonText).not.toContain("aarav.secret@vitstudent.ac.in");
    expect(jsonText).not.toContain("passwordHash");
  });
});
