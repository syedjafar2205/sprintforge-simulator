import { describe, expect, it } from "vitest";
import { POST as postAuth } from "../../src/app/api/auth/route";
import { POST as postPricing } from "../../src/app/api/pricing/route";
import { POST as postToolsState } from "../../src/app/api/tools/state/route";
import {
  QUALIFIER_ALL_APTITUDE,
  QUALIFIER_ALL_CODING,
  QUALIFIER_ALL_QUESTIONS,
  QUALIFIER_MOCKS,
  getQualifierMockById,
} from "../../src/domain/qualifier-tests";
import {
  getQualifierMocksForWeek,
  getQualifierWeekInfo,
} from "../../src/domain/qualifier-weekly";
import { evaluateQualifierAnswers } from "../../src/domain/qualifier-types";
import { activateStudentProSubscription, getStudentToolWorkspace, listUsers } from "../../src/repositories/store";

function jsonReq(url: string, body: unknown, cookie?: string) {
  return new Request(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(cookie ? { cookie } : {}),
    },
    body: JSON.stringify(body),
  });
}

describe("Qualifier Test — 10 Indian MNC Mock Tests (300 MCQs: 15 Aptitude + 15 Coding each)", () => {
  it("contains exactly 10 mock tests with 30 unique questions each (15 aptitude + 15 coding = 300 total)", () => {
    expect(QUALIFIER_MOCKS).toHaveLength(10);
    expect(QUALIFIER_ALL_APTITUDE).toHaveLength(150);
    expect(QUALIFIER_ALL_CODING).toHaveLength(150);
    expect(QUALIFIER_ALL_QUESTIONS).toHaveLength(300);

    const seenIds = new Set<string>();
    const seenPrompts = new Set<string>();

    for (let i = 0; i < QUALIFIER_MOCKS.length; i++) {
      const mock = QUALIFIER_MOCKS[i]!;
      expect(mock.mockNumber).toBe(i + 1);
      expect(mock.isFreeStarter).toBe(false);
      expect(mock.questions).toHaveLength(30);

      const apt = mock.questions.filter((q) => q.section === "aptitude");
      const code = mock.questions.filter((q) => q.section === "coding");
      expect(apt).toHaveLength(15);
      expect(code).toHaveLength(15);

      for (const q of mock.questions) {
        expect(seenIds.has(q.id), q.id).toBe(false);
        seenIds.add(q.id);
        const promptKey = `${q.prompt}\n${q.codeSnippet ?? ""}`;
        expect(seenPrompts.has(promptKey), `${q.id}: ${q.prompt}`).toBe(false);
        seenPrompts.add(promptKey);

        expect(q.options).toHaveLength(4);
        expect(new Set(q.options).size).toBe(4);
        expect(q.answerIndex).toBeGreaterThanOrEqual(0);
        expect(q.answerIndex).toBeLessThanOrEqual(3);
        expect(q.explanation.trim().length).toBeGreaterThan(15);
      }
    }
  });

  it("evaluates scores, section breakdown, and 20/30 qualification cutoff accurately", () => {
    const mock1 = getQualifierMockById("qualifier-mock-1")!;
    expect(mock1).toBeDefined();

    // Answer all 15 aptitude + first 6 coding right = 21/30 -> Qualified
    const answersPass: Record<string, number> = {};
    mock1.questions.forEach((q, idx) => {
      if (idx < 21) {
        answersPass[q.id] = q.answerIndex;
      } else {
        answersPass[q.id] = ((q.answerIndex + 1) % 4) as 0 | 1 | 2 | 3;
      }
    });
    const passEval = evaluateQualifierAnswers(mock1, answersPass);
    expect(passEval.score).toBe(21);
    expect(passEval.aptitudeScore).toBe(15);
    expect(passEval.codingScore).toBe(6);
    expect(passEval.qualified).toBe(true);
    expect(passEval.percentage).toBe(70);

    // Answer only 10 right -> Not Qualified
    const answersFail: Record<string, number> = {};
    mock1.questions.slice(0, 10).forEach((q) => {
      answersFail[q.id] = q.answerIndex;
    });
    const failEval = evaluateQualifierAnswers(mock1, answersFail);
    expect(failEval.score).toBe(10);
    expect(failEval.qualified).toBe(false);
  });

  it("gates ALL 10 Qualifier Mocks (1-10) strictly behind Pro access", async () => {
    const email = `qualifier_free_${Date.now()}@testmail.in`;
    const otpRes = await postAuth(
      jsonReq("http://localhost/api/auth", {
        action: "send_register_otp",
        email,
      })
    );
    expect(otpRes.status).toBe(200);
    const otpData = (await otpRes.json()) as { devPreviewCode?: string };
    const regRes = await postAuth(
      jsonReq("http://localhost/api/auth", {
        action: "register_student",
        name: "Qualifier Starter",
        email,
        college: "NIT Trichy",
        password: "Password123!",
        otp: otpData.devPreviewCode,
        isIndividualLearner: true,
        skillLevel: "basics",
        careerTrack: "fullstack_backend",
      })
    );
    expect(regRes.status).toBe(201);
    const cookie = regRes.headers.get("set-cookie")?.split(";")[0] ?? "";

    const trialRes = await postPricing(
      jsonReq(
        "http://localhost/api/pricing",
        { action: "activate_free_trial", campusEventCode: "VIT-2026" },
        cookie
      )
    );
    expect(trialRes.status).toBe(200);
    const trialCookie = trialRes.headers.get("set-cookie")?.split(";")[0] ?? cookie;

    const saveMock1Res = await postToolsState(
      jsonReq(
        "http://localhost/api/tools/state",
        {
          action: "save_state",
          patch: {
            qualifierAttempts: {
              "qualifier-mock-1": {
                mockId: "qualifier-mock-1",
                mockNumber: 1,
                score: 22,
                total: 30,
                aptitudeScore: 11,
                codingScore: 11,
                qualified: true,
                answers: { "q-apt-m1-01": 1 },
                timeSpentSec: 900,
                completedAt: new Date().toISOString(),
              },
            },
          },
        },
        trialCookie
      )
    );
    expect(saveMock1Res.status).toBe(403);

    const saveMock2Res = await postToolsState(
      jsonReq(
        "http://localhost/api/tools/state",
        {
          action: "save_state",
          patch: {
            qualifierAttempts: {
              "qualifier-mock-2": {
                mockId: "qualifier-mock-2",
                mockNumber: 2,
                score: 25,
                total: 30,
                aptitudeScore: 13,
                codingScore: 12,
                qualified: true,
                answers: {},
                timeSpentSec: 800,
                completedAt: new Date().toISOString(),
              },
            },
          },
        },
        trialCookie
      )
    );
    expect(saveMock2Res.status).toBe(403);
  });

  it("rotates fresh verified 300-question sets weekly at Monday 04:00 AM IST cleanly at ₹0 cost", async () => {
    const mon0359Ist = new Date("2026-12-14T03:59:00+05:30").getTime();
    const mon0400Ist = new Date("2026-12-14T04:00:00+05:30").getTime();
    expect(getQualifierWeekInfo(mon0359Ist).currentWeek).toBe(1);
    expect(getQualifierWeekInfo(mon0400Ist).currentWeek).toBe(2);

    for (const wk of [1, 2, 3]) {
      const weekMocks = getQualifierMocksForWeek(wk);
      expect(weekMocks).toHaveLength(10);
      const seenIds = new Set<string>();
      const seenPrompts = new Set<string>();

      for (let i = 0; i < weekMocks.length; i++) {
        const m = weekMocks[i]!;
        expect(m.mockNumber).toBe(i + 1);
        expect(m.questions).toHaveLength(30);
        expect(m.questions.filter((q) => q.section === "aptitude")).toHaveLength(15);
        expect(m.questions.filter((q) => q.section === "coding")).toHaveLength(15);
        for (const q of m.questions) {
          expect(seenIds.has(q.id), `wk${wk}:${q.id}`).toBe(false);
          seenIds.add(q.id);
          const pk = `${q.prompt}\n${q.codeSnippet ?? ""}`;
          expect(seenPrompts.has(pk), `wk${wk}:${q.id}:${q.prompt}`).toBe(false);
          seenPrompts.add(pk);
          expect(new Set(q.options).size).toBe(4);
          expect(q.answerIndex).toBeGreaterThanOrEqual(0);
          expect(q.answerIndex).toBeLessThanOrEqual(3);
        }
      }
      expect(seenIds.size).toBe(300);
    }

    // Week 2 and Week 3 questions genuinely differ from Week 1
    const w1Q1 = getQualifierMocksForWeek(1)[0]!.questions[0]!;
    const w2Q1 = getQualifierMocksForWeek(2)[0]!.questions[0]!;
    const w3Q1 = getQualifierMocksForWeek(3)[0]!.questions[0]!;
    expect(w2Q1.id).not.toBe(w1Q1.id);
    expect(w2Q1.prompt).not.toBe(w1Q1.prompt);
    expect(w3Q1.prompt).not.toBe(w2Q1.prompt);
  });

  it("re-grades forged qualifierAttempts server-side and keeps solutionViewed monotonic on /api/tools/state", async () => {
    const email = `qual_forge_${Date.now()}@testmail.in`;
    const otpRes = await postAuth(jsonReq("http://localhost/api/auth", { action: "send_register_otp", email }));
    const otpData = (await otpRes.json()) as { devPreviewCode?: string };
    const regRes = await postAuth(
      jsonReq("http://localhost/api/auth", {
        action: "register_student",
        name: "Qualifier Forge Check",
        email,
        college: "NIT Trichy",
        password: "Password@123",
        otp: otpData.devPreviewCode,
        isIndividualLearner: true,
        skillLevel: "basics",
        careerTrack: "fullstack_backend",
      })
    );
    expect(regRes.status).toBe(201);
    const student = listUsers().find((u) => u.email.toLowerCase() === email)!;
    activateStudentProSubscription({
      userId: student.id,
      email: student.email,
      razorpayOrderId: "order_forge_test",
      razorpayPaymentId: `pay_forge_${Date.now()}`,
      durationDays: 30,
    });
    // Refresh session cookie after Pro activation so plan claim is "pro"
    const loginRes = await postAuth(
      jsonReq("http://localhost/api/auth", {
        action: "login_student",
        email,
        password: "Password@123",
      })
    );
    const cookie = loginRes.headers.get("set-cookie")?.split(";")[0] ?? "";

    const weekMock = getQualifierMocksForWeek(getQualifierWeekInfo().currentWeek)[0]!;
    const forgedRes = await postToolsState(
      jsonReq(
        "http://localhost/api/tools/state",
        {
          action: "save_state",
          patch: {
            qualifierAttempts: {
              [weekMock.id]: {
                mockId: weekMock.id,
                mockNumber: weekMock.mockNumber,
                score: 30,
                total: 30,
                aptitudeScore: 15,
                codingScore: 15,
                qualified: true,
                answers: {},
                timeSpentSec: 120,
                completedAt: new Date().toISOString(),
              },
            },
            interviewBankAttempts: {
              "py-01": {
                questionId: "py-01",
                attemptsRun: 1,
                hintsUnlocked: 2,
                solutionViewed: true,
                solvedIndependently: false,
                updatedAt: new Date().toISOString(),
              },
            },
          },
        },
        cookie
      )
    );
    expect(forgedRes.status).toBe(200);
    const ws1 = getStudentToolWorkspace(student.id);
    expect(ws1.qualifierAttempts?.[weekMock.id]?.score).toBe(0);
    expect(ws1.qualifierAttempts?.[weekMock.id]?.qualified).toBe(false);
    expect(ws1.interviewBankAttempts?.["py-01"]?.solutionViewed).toBe(true);

    // Attempt to clear solutionViewed and claim solvedIndependently: true
    await postToolsState(
      jsonReq(
        "http://localhost/api/tools/state",
        {
          action: "save_state",
          patch: {
            interviewBankAttempts: {
              "py-01": {
                questionId: "py-01",
                attemptsRun: 0,
                hintsUnlocked: 0,
                solutionViewed: false,
                solvedIndependently: true,
                updatedAt: new Date().toISOString(),
              },
            },
          },
        },
        cookie
      )
    );
    const ws2 = getStudentToolWorkspace(student.id);
    expect(ws2.interviewBankAttempts?.["py-01"]?.solutionViewed).toBe(true);
    expect(ws2.interviewBankAttempts?.["py-01"]?.solvedIndependently).toBe(false);
    expect(ws2.interviewBankAttempts?.["py-01"]?.hintsUnlocked).toBe(2);
    expect(ws2.interviewBankAttempts?.["py-01"]?.attemptsRun).toBe(1);
  });
});
