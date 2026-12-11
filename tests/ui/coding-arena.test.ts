import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";
import { buildFreeChallengeIdSet } from "../../src/components/challenges/CodingArena";
import { INTERVIEW_BANK_ALL } from "../../src/domain/interview-bank-60";
import { signSessionToken } from "../../src/domain/security";
import { middleware } from "../../src/middleware";

describe("Coding Arena (/challenges) free-starter isolation & route gates", () => {
  it("keeps exactly 15 Easy challenges (5 Python, 5 Java, 5 SQL) unlocked for Free Starter", () => {
    const freeIds = buildFreeChallengeIdSet(INTERVIEW_BANK_ALL);
    expect(freeIds.size).toBe(15);

    const byLang = { python: 0, java: 0, sql: 0 };
    for (const q of INTERVIEW_BANK_ALL) {
      if (freeIds.has(q.id)) {
        expect(q.difficulty).toBe("Easy");
        byLang[q.lang] += 1;
      }
    }
    expect(byLang.python).toBe(5);
    expect(byLang.java).toBe(5);
    expect(byLang.sql).toBe(5);
  });

  it("redirects unauthenticated users and blocks institutes from /challenges while allowing free & pro students", async () => {
    const anonRes = await middleware(new NextRequest("http://localhost/challenges"));
    expect(anonRes.status).toBe(307);
    expect(anonRes.headers.get("location")).toContain("login=required");

    const instToken = signSessionToken({
      id: "inst-1",
      type: "institute",
    });
    const instRes = await middleware(
      new NextRequest("http://localhost/challenges", {
        headers: { cookie: `roleloop_session=${instToken}` },
      })
    );
    expect(instRes.status).toBe(307);
    expect(instRes.headers.get("location")).toContain("/institute");

    const freeToken = signSessionToken({
      id: "u-free",
      type: "student",
      planState: "free",
      trialEndsMs: Date.now() + 86_400_000,
    });
    const freeRes = await middleware(
      new NextRequest("http://localhost/challenges", {
        headers: { cookie: `roleloop_session=${freeToken}` },
      })
    );
    expect(freeRes.status).toBe(200);
  });
});
