import fs from "node:fs";
import path from "node:path";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";
import { POST as postChallengeSolution } from "../../src/app/api/challenges/solution/route";
import { GET as getQualifierMocks, POST as postQualifierMocks } from "../../src/app/api/qualifier/mocks/route";
import { POST as postToolsState, GET as getToolsState } from "../../src/app/api/tools/state/route";
import { PortfolioActions } from "../../src/components/portfolio/PortfolioActions";
import { insertEditorSnippet } from "../../src/components/roleloop/CodeEditorBox";
import {
  LobbyTourButton,
  WORKSPACE_WALKTHROUGH_STEPS,
  LEARN_WALKTHROUGH_STEPS,
  PLAYGROUND_WALKTHROUGH_STEPS,
  FLOW_WALKTHROUGH_STEPS,
  TOOLS_WALKTHROUGH_STEPS,
  PORTFOLIO_WALKTHROUGH_STEPS,
  CHALLENGES_WALKTHROUGH_STEPS,
  AI_ACADEMY_WALKTHROUGH_STEPS,
  QUALIFIER_WALKTHROUGH_STEPS,
  useFirstTimeScreenTour,
} from "../../src/components/roleloop/LobbyWalkthrough";
import { StudentAuthCard } from "../../src/components/auth/StudentAuthCard";
import { SqlCanvasEngine } from "../../src/components/learn/engines/SqlCanvasEngine";
import { AlgoCanvasEngine } from "../../src/components/learn/engines/AlgoCanvasEngine";
import { SystemDesignCanvasEngine } from "../../src/components/learn/engines/SystemDesignCanvasEngine";
import { shouldDisplayLoaderOverlay } from "../../src/components/roleloop/ScreenLoader";
import {
  buildDefaultAtsResumeData,
  computeResumeA4Fit,
  evaluateAtsResumeScore,
} from "../../src/domain/ats-resume";
import { buildZeroKnowledgeLessonPack } from "../../src/domain/deep-teaching";
import { buildProofCardCaption, buildWhatsAppProofUrl } from "../../src/domain/proof-card-canvas";
import { signSessionToken } from "../../src/domain/security";
import {
  enqueueWrongAnswers,
  markReviewItemResult,
  splitReviewQueue,
} from "../../src/domain/spaced-repetition";
import {
  activateStudentFreeTrial,
  activateStudentProSubscription,
  completeStudentOnboarding,
  registerStudent,
  resetStoreForTests,
} from "../../src/repositories/store";

describe("Spaced Repetition Queue, Proof Cards & Adaptive Onboarding", () => {
  it("progresses missed items from Day 3 to Day 7 to Mastered and resets on failure", () => {
    const t0 = Date.UTC(2026, 5, 1, 10, 0, 0);
    const queued = enqueueWrongAnswers(
      [],
      [
        {
          id: "q-code-m1-01",
          source: "qualifier",
          title: "JS Async Event Loop order",
          topic: "Accenture · JS Async",
          lang: "mcq",
        },
        {
          id: "iq-py-01",
          source: "arena",
          title: "Two Sum",
          topic: "HashMap",
          lang: "python",
        },
      ],
      t0
    );
    expect(queued).toHaveLength(2);
    expect(queued[0]!.intervalDays).toBe(3);

    // Day 3 pass advances to Day 7
    const afterDay3 = markReviewItemResult(queued, "q-code-m1-01", true, t0 + 3 * 86400_000);
    const itemDay7 = afterDay3.find((x) => x.id === "q-code-m1-01")!;
    expect(itemDay7.intervalDays).toBe(7);
    expect(itemDay7.resolved).toBe(false);

    // Day 7 pass marks Mastered
    const afterDay7 = markReviewItemResult(afterDay3, "q-code-m1-01", true, t0 + 10 * 86400_000);
    const masteredItem = afterDay7.find((x) => x.id === "q-code-m1-01")!;
    expect(masteredItem.resolved).toBe(true);

    // Fail resets back to Day 3
    const afterFail = markReviewItemResult(afterDay7, "iq-py-01", false, t0 + 4 * 86400_000);
    expect(afterFail.find((x) => x.id === "iq-py-01")!.intervalDays).toBe(3);

    const summary = splitReviewQueue(afterFail, t0 + 10 * 86400_000);
    expect(summary.active).toHaveLength(1);
    expect(summary.mastered).toHaveLength(1);
    expect(summary.dueNow).toHaveLength(1);
  });

  it("persists wrongAnswerQueue safely in /api/tools/state and placementTimeline in onboarding", async () => {
    resetStoreForTests();
    const reg = registerStudent({
      name: "Karthik Rao",
      email: `karthik_${Date.now()}@testmail.in`,
      isIndividualLearner: true,
      password: "Password123!",
      emailVerified: true,
      requirePlanSelection: true,
      requireOnboarding: true,
    });
    const onboarded = completeStudentOnboarding(reg.user.id, {
      name: "Karthik Rao",
      joiningMode: "solo",
      college: "PES University",
      graduationYear: 2027,
      careerTrack: "data_ai",
      placementTimeline: "30d",
    });
    expect(onboarded.user.placementTimeline).toBe("30d");
    activateStudentFreeTrial(reg.user.id, "203.0.113.42");

    const token = signSessionToken({ id: reg.user.id, type: "student", planState: "pro" });
    const postRes = await postToolsState(
      new NextRequest("http://localhost/api/tools/state", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          cookie: `roleloop_session=${encodeURIComponent(token)}`,
        },
        body: JSON.stringify({
          action: "save_state",
          patch: {
            wrongAnswerQueue: enqueueWrongAnswers([], [
              {
                id: "q-code-m1-10",
                source: "qualifier",
                title: "DENSE_RANK Window Function",
                topic: "SQL Window",
                lang: "mcq",
              },
            ]),
          },
        }),
      })
    );
    expect(postRes.status).toBe(200);
    const getRes = await getToolsState(
      new NextRequest("http://localhost/api/tools/state", {
        headers: { cookie: `roleloop_session=${encodeURIComponent(token)}` },
      })
    );
    const getJson = (await getRes.json()) as {
      workspace?: { wrongAnswerQueue?: Array<{ id: string }> };
    };
    expect(getJson.workspace?.wrongAnswerQueue?.[0]?.id).toBe("q-code-m1-10");
  });

  it("formats shareable proof card captions and WhatsApp share URLs cleanly", () => {
    const caption = buildProofCardCaption({
      studentName: "Priya Sharma",
      username: "priya_strict",
      headline: "Shipped Project #1: ShopFast Commerce",
      subheadline: "VIT Vellore · Class of 2026",
      statBadges: ["ATS Score: 92/100", "4/14 Roles Verified"],
      verificationHash: "PROOF-PRIYA98VIT",
    });
    expect(caption).toContain("PROOF-PRIYA98VIT");
    expect(caption).toContain("www.roleloop.in/portfolio/priya_strict");
    const waUrl = buildWhatsAppProofUrl(caption);
    expect(waUrl.startsWith("https://wa.me/?text=")).toBe(true);
  });

  it("auto-fits ATS Resume onto a single A4 page when content grows or shrinks", () => {
    const light = computeResumeA4Fit(640, 1020);
    expect(light.densityMode).toBe("spacious");
    expect(light.fitScale).toBeGreaterThan(1);
    expect(light.fitScale).toBeLessThanOrEqual(1.18);
    expect(light.sectionGapPx).toBeGreaterThanOrEqual(17);

    const balanced = computeResumeA4Fit(950, 1020);
    expect(balanced.densityMode).toBe("balanced");
    expect(balanced.fitScale).toBe(1);

    const dense = computeResumeA4Fit(1450, 1020);
    expect(dense.densityMode).toBe("compact");
    expect(dense.fitScale).toBeLessThan(0.75);
    expect(dense.fitScale).toBeGreaterThanOrEqual(0.56);
    expect(Math.round(1450 * dense.fitScale)).toBeLessThanOrEqual(1020);

    const defData = buildDefaultAtsResumeData({
      username: "priya_strict",
      studentName: "Priya Sharma",
      college: "VIT Vellore",
      resumeBullets: [],
    });
    expect(defData.phone).toBe("+91 00000 00000");
    expect(defData.email).toBe("");
    // Placeholder phone & missing email should not award full Contact points until filled in.
    expect(evaluateAtsResumeScore(defData).score).toBeLessThan(95);
    expect(
      evaluateAtsResumeScore({
        ...defData,
        email: "priya.sharma@vitstudent.ac.in",
        phone: "+91 98765 43210",
      }).score
    ).toBeGreaterThanOrEqual(95);
  });

  it("generates zero-knowledge symbol explanations, interactive cases & sanity check per lesson", () => {
    const pack = buildZeroKnowledgeLessonPack(
      "SELECT * FROM products WHERE stock = 0;",
      "Filtering Empty Stock",
      "Returns 2 rows"
    );
    expect(pack.symbols.some((s) => s.token.includes("SELECT"))).toBe(true);
    expect(pack.symbols.some((s) => s.token.includes("WHERE"))).toBe(true);
    expect(pack.tryCases).toHaveLength(3);
    expect(pack.quickCheck.options).toHaveLength(2);
    expect(pack.quickCheck.correctIdx).toBe(0);
  });

  it("shows ScreenLoader strictly while condition is loading and hides immediately once ready", () => {
    expect(
      shouldDisplayLoaderOverlay({
        pathChangedThisRender: false,
        hasPendingGates: true,
        navigatingHold: false,
      })
    ).toBe(true);
    expect(
      shouldDisplayLoaderOverlay({
        pathChangedThisRender: true,
        hasPendingGates: false,
        navigatingHold: false,
      })
    ).toBe(true);
    expect(
      shouldDisplayLoaderOverlay({
        pathChangedThisRender: false,
        hasPendingGates: false,
        navigatingHold: false,
      })
    ).toBe(false);
  });

  it("keeps Proof Card and Digital Certificate hidden before completing a task or project", () => {
    const beforeHtml = renderToStaticMarkup(
      React.createElement(PortfolioActions, {
        username: "new_student",
        studentName: "New Student",
        completedProjectsCount: 0,
        completedSubtasksCount: 0,
        deliverables: [],
        resumeBullets: ["Sample bullet"],
      })
    );
    expect(beforeHtml).not.toContain("Proof Card (1200×630)");
    expect(beforeHtml).not.toContain("Digital Certificate");

    const afterHtml = renderToStaticMarkup(
      React.createElement(PortfolioActions, {
        username: "done_student",
        studentName: "Done Student",
        completedProjectsCount: 1,
        completedSubtasksCount: 0,
        deliverables: [{ day: 1, roleName: "Frontend", taskTitle: "Hero Grid" }],
        resumeBullets: ["Shipped Project 1"],
      })
    );
    expect(afterHtml).toContain('aria-haspopup="menu"');
    expect(afterHtml).toContain("More");
    // Source-level guard confirming both actions live inside More menu strictly gated by hasCompletedTaskOrProject
    const fsMod = require("node:fs") as typeof import("node:fs");
    const pathMod = require("node:path") as typeof import("node:path");
    const src = fsMod.readFileSync(
      pathMod.resolve(__dirname, "../../src/components/portfolio/PortfolioActions.tsx"),
      "utf8"
    );
    expect(src).toMatch(/hasCompletedTaskOrProject\s*&&[\s\S]*Digital Certificate[\s\S]*Proof Card \(1200×630\)/);
  });

  it("inserts mobile quick code symbols cleanly between paired delimiters", () => {
    const res = insertEditorSnippet("def solve", 9, 9, "()", 1);
    expect(res.nextValue).toBe("def solve()");
    expect(res.nextCursor).toBe(10);
  });

  it("disables browser strong-password popup triggers on student account creation", () => {
    const signupHtml = renderToStaticMarkup(
      React.createElement(StudentAuthCard, {
        mode: "register",
        onModeChange: () => {},
        googleOAuthEnabled: false,
        githubOAuthEnabled: false,
        onAuthComplete: () => {},
        onForgotPassword: () => {},
      })
    );
    expect(signupHtml).toContain('id="signup-password"');
    expect(signupHtml).toContain('autoComplete="off"');
    expect(signupHtml).not.toContain('new-password');
  });

  it("exports up-to-date walkthrough tours and auto-open hook across all 10 major screens", () => {
    const allTours = [
      WORKSPACE_WALKTHROUGH_STEPS,
      LEARN_WALKTHROUGH_STEPS,
      PLAYGROUND_WALKTHROUGH_STEPS,
      FLOW_WALKTHROUGH_STEPS,
      TOOLS_WALKTHROUGH_STEPS,
      PORTFOLIO_WALKTHROUGH_STEPS,
      CHALLENGES_WALKTHROUGH_STEPS,
      AI_ACADEMY_WALKTHROUGH_STEPS,
      QUALIFIER_WALKTHROUGH_STEPS,
    ];
    for (const steps of allTours) {
      expect(steps.length).toBeGreaterThanOrEqual(2);
    }
    expect(typeof useFirstTimeScreenTour).toBe("function");
    expect(typeof LobbyTourButton).toBe("function");
    expect(typeof SqlCanvasEngine).toBe("function");
    expect(typeof AlgoCanvasEngine).toBe("function");
    expect(typeof SystemDesignCanvasEngine).toBe("function");
  });

  it("never bundles solution keys into CodingArena, Playground, or QualifierClient and gates them behind authenticated server APIs", async () => {
    const root = process.cwd();
    const arenaSrc = fs.readFileSync(path.join(root, "src/components/challenges/CodingArena.tsx"), "utf8");
    const pgSrc = fs.readFileSync(path.join(root, "src/app/playground/page.tsx"), "utf8");
    const qualClientSrc = fs.readFileSync(path.join(root, "src/components/qualifier/QualifierClient.tsx"), "utf8");

    expect(arenaSrc).not.toContain("INTERVIEW_BANK_ALL");
    expect(pgSrc).not.toContain("from \"../../domain/oa-judge\"");
    expect(pgSrc).not.toContain("INTERVIEW_BANK_ALL");
    expect(qualClientSrc).not.toContain("QUALIFIER_ALL_QUESTIONS");
    expect(qualClientSrc).not.toContain("from \"../../domain/qualifier-weekly\"");

    // Unauthenticated challenge solution request must return 401
    const unauthSol = await postChallengeSolution(
      new Request("http://localhost/api/challenges/solution", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ questionId: "iq-py-01" }),
      })
    );
    expect(unauthSol.status).toBe(401);

    // Unauthenticated qualifier mocks request must return 401
    const unauthQual = await getQualifierMocks(
      new Request("http://localhost/api/qualifier/mocks?week=1")
    );
    expect(unauthQual.status).toBe(401);

    // Authenticated GET /api/qualifier/mocks strips answerIndex & explanation completely
    resetStoreForTests();
    const reg = registerStudent({
      name: "Security Checker",
      email: `sec_${Date.now()}@testmail.in`,
      isIndividualLearner: true,
      password: "Password123!",
      emailVerified: true,
      requirePlanSelection: false,
      requireOnboarding: false,
    });
    const token = signSessionToken({
      id: reg.user.id,
      type: "student",
      planState: "pro",
    });
    const qualRes = await getQualifierMocks(
      new Request("http://localhost/api/qualifier/mocks?week=1", {
        headers: { cookie: `roleloop_session=${token}` },
      })
    );
    expect(qualRes.status).toBe(200);
    const qualJson = (await qualRes.json()) as {
      mocks: Array<{ questions: Array<Record<string, unknown>> }>;
    };
    expect(qualJson.mocks.length).toBe(10);
    for (const q of qualJson.mocks[0]!.questions) {
      expect("answerIndex" in q).toBe(false);
      expect("explanation" in q).toBe(false);
    }

    // POST /api/challenges/solution rejects until Hint 1 & Hint 2 are unlocked
    const lockedSol = await postChallengeSolution(
      new Request("http://localhost/api/challenges/solution", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          cookie: `roleloop_session=${token}`,
        },
        body: JSON.stringify({ questionId: "iq-py-01" }),
      })
    );
    expect(lockedSol.status).toBe(403);

    // Free store user must get 403 even with spoofed planState token
    const freeSubmit = await postQualifierMocks(
      new Request("http://localhost/api/qualifier/mocks", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          cookie: `roleloop_session=${token}`,
        },
        body: JSON.stringify({
          action: "submit",
          week: 1,
          mockId: "qualifier-mock-1",
          answers: {},
        }),
      })
    );
    expect(freeSubmit.status).toBe(403);

    // Server-side grading on POST /api/qualifier/mocks returns evalSummary & solutions cleanly for verified Pro users
    activateStudentProSubscription({
      userId: reg.user.id,
      razorpayOrderId: "order_test_qual_01",
      razorpayPaymentId: "pay_test_qual_01",
    });
    const submitRes = await postQualifierMocks(
      new Request("http://localhost/api/qualifier/mocks", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          cookie: `roleloop_session=${token}`,
        },
        body: JSON.stringify({
          action: "submit",
          week: 1,
          mockId: "qualifier-mock-1",
          answers: {},
        }),
      })
    );
    expect(submitRes.status).toBe(200);
    const submitJson = (await submitRes.json()) as {
      ok: boolean;
      evalSummary: { total: number; score: number };
      solutions: Record<string, { answerIndex: number; explanation: string }>;
    };
    expect(submitJson.ok).toBe(true);
    expect(submitJson.evalSummary.total).toBe(30);
    expect(Object.keys(submitJson.solutions).length).toBe(30);
  });
});
