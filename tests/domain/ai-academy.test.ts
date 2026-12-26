import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";
import {
  AI_ACADEMY_FREE_LESSON_IDS,
  AI_ACADEMY_LESSONS,
  AI_ACADEMY_MODULES,
} from "../../src/domain/ai-academy-curriculum";
import { answerHelpQuestion, getQuickHelpChipsForPath } from "../../src/domain/help-agent";
import { signSessionToken } from "../../src/domain/security";
import { middleware } from "../../src/middleware";

describe("AI & Agentic AI Academy (/ai-academy)", () => {
  it("contains 10 progressive modules and 40 unique lessons with crisp mobile-safe stage labels", () => {
    expect(AI_ACADEMY_MODULES).toHaveLength(10);
    expect(AI_ACADEMY_LESSONS).toHaveLength(40);
    expect(AI_ACADEMY_FREE_LESSON_IDS.size).toBe(4);

    const seenIds = new Set<string>();
    for (const lesson of AI_ACADEMY_LESSONS) {
      expect(seenIds.has(lesson.id)).toBe(false);
      seenIds.add(lesson.id);
      expect(lesson.steps.length).toBeGreaterThanOrEqual(2);
      for (const step of lesson.steps) {
        expect(step.stages.length).toBeGreaterThanOrEqual(2);
        for (const st of step.stages) {
          expect(st.label.length, `${lesson.id} stage label too long`).toBeLessThanOrEqual(24);
          expect(st.sub.length, `${lesson.id} stage sub too long`).toBeLessThanOrEqual(34);
          if (st.badge) {
            expect(st.badge.length, `${lesson.id} badge too long`).toBeLessThanOrEqual(14);
          }
        }
      }
    }
  });

  it("locks /ai-academy behind login, blocks institutes, and lets free & pro students access", async () => {
    const anonRes = await middleware(new NextRequest("http://localhost/ai-academy"));
    expect(anonRes.status).toBe(307);
    expect(anonRes.headers.get("location")).toContain("login=required");

    const instRes = await middleware(
      new NextRequest("http://localhost/ai-academy", {
        headers: {
          cookie: `roleloop_session=${signSessionToken({ id: "inst-1", type: "institute" })}`,
        },
      })
    );
    expect(instRes.status).toBe(307);
    expect(instRes.headers.get("location")).toContain("/institute");

    const freeRes = await middleware(
      new NextRequest("http://localhost/ai-academy", {
        headers: {
          cookie: `roleloop_session=${signSessionToken({
            id: "u-free",
            type: "student",
            planState: "free",
            trialEndsMs: Date.now() + 86_400_000,
          })}`,
        },
      })
    );
    expect(freeRes.status).toBe(200);
  });

  it("answers Agentic AI questions and exposes /ai-academy quick chips in Ask Help", () => {
    const chips = getQuickHelpChipsForPath("/ai-academy");
    expect(chips.length).toBe(3);

    const ans = answerHelpQuestion("What is agentic ai and how do AI agents work?", "/ai-academy");
    expect(ans.actions?.some((a) => a.href === "/ai-academy")).toBe(true);
  });
});
