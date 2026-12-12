import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";
import { POST as postToolsState, GET as getToolsState } from "../../src/app/api/tools/state/route";
import { buildProofCardCaption, buildWhatsAppProofUrl } from "../../src/domain/proof-card-canvas";
import { signSessionToken } from "../../src/domain/security";
import {
  enqueueWrongAnswers,
  markReviewItemResult,
  splitReviewQueue,
} from "../../src/domain/spaced-repetition";
import {
  activateStudentFreeTrial,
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
});
