import { describe, expect, it } from "vitest";
import { POST as postHelpAgent } from "../../src/app/api/help-agent/route";
import {
  answerHelpQuestion,
  getQuickHelpChipsForPath,
  messageProbability,
} from "../../src/domain/help-agent";
import { signSessionToken } from "../../src/domain/security";

describe("RoleLoop conversational Help Agent engine & API", () => {
  it("returns page-aware quick chips for key student routes", () => {
    expect(getQuickHelpChipsForPath("/learn").map((c) => c.label)).toContain(
      "Where are all topics?"
    );
    expect(getQuickHelpChipsForPath("/workspace").map((c) => c.label)).toContain(
      "How do I submit Day 1?"
    );
    expect(getQuickHelpChipsForPath("/playground").map((c) => c.label)).toContain(
      "How do I run code?"
    );
    expect(getQuickHelpChipsForPath("/").map((c) => c.label)).toContain(
      "How do I start Day 1?"
    );
  });

  it("handles greetings, capability questions, and thanks with live context instead of repeating one fallback", () => {
    const hi = answerHelpQuestion("hi", "/workspace", {
      studentName: "Priya Sharma",
      activeRoleName: "Backend Developer",
      projectNumber: 1,
    });
    expect(hi.title).toContain("Priya");
    expect(hi.title).toContain("My Role Workspace");
    expect(hi.steps[0]).toContain("Backend Developer");

    const cap = answerHelpQuestion("what can you do?", "/");
    expect(cap.title).toContain("RoleLoop Help Guide");

    const thx = answerHelpQuestion("thanks!", "/learn");
    expect(thx.title.toLowerCase()).toContain("welcome");

    expect(
      messageProbability(["how", "are", "you", "doing"], ["what", "how", "are", "you", "doing"], false, ["you", "doing"])
    ).toBeGreaterThan(50);
    expect(
      messageProbability(["how", "are"], ["what", "how", "are", "you", "doing"], false, ["you", "doing"])
    ).toBe(0);

    expect(answerHelpQuestion("how are you doing?", "/").title).toContain("doing great");
    expect(answerHelpQuestion("what language do you speak?", "/").title).toContain("English");
    expect(answerHelpQuestion("bye", "/").title).toContain("Okay! Hope to see you again.");
  });

  it("matches synonyms, casual phrasing, and never duplicates trailing arrows inside action labels", () => {
    const proPrice = answerHelpQuestion("how much cost pro upgrade", "/");
    expect(proPrice.title).toContain("199");
    for (const act of proPrice.actions ?? []) {
      expect(act.label).not.toContain("→");
    }

    const ciAudit = answerHelpQuestion("where is code audit ci gate", "/workspace");
    expect(ciAudit.title).toContain("Code Audit");

    const exams = answerHelpQuestion("where are the 40 exams and 120 questions", "/workspace");
    expect(exams.title).toContain("Exams");

    const wifi = answerHelpQuestion("college wifi free limit blocked", "/pricing");
    expect(wifi.title.toLowerCase()).toContain("campus");

    const day1 = answerHelpQuestion("How do I start Day 1?", "/");
    for (const act of day1.actions ?? []) {
      expect(act.label).not.toContain("→");
    }
  });

  it("answers navigation, glossary, and fallback queries in clear English without Hinglish", () => {
    const day1 = answerHelpQuestion("How do I start Day 1?", "/");
    expect(day1.title).toContain("Day 1");
    expect(day1.steps.length).toBeGreaterThanOrEqual(3);
    expect("hinglishTip" in day1).toBe(false);
    expect(day1.actions?.some((a) => a.href === "/learn")).toBe(true);

    const submitReply = answerHelpQuestion("How do I submit Day 1?", "/");
    expect(submitReply.title).toContain("Workspace");
    expect(submitReply.steps.join(" ")).toContain("Submit Work");

    const unknownReply = answerHelpQuestion("zxqv blarggibberish 999", "/workspace");
    expect(unknownReply.title).toContain("Workspace");
    expect(unknownReply.actions?.some((a) => a.action === "open_support")).toBe(true);
  });

  it("enforces authentication on POST /api/help-agent and returns context-aware local replies when no LLM key is configured", async () => {
    const unauthRes = await postHelpAgent(
      new Request("http://localhost/api/help-agent", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: "hi", pathname: "/workspace" }),
      })
    );
    expect(unauthRes.status).toBe(401);

    const token = signSessionToken({
      id: "student_help_test_1",
      type: "student",
      planState: "free",
    });

    const authRes = await postHelpAgent(
      new Request("http://localhost/api/help-agent", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          cookie: `roleloop_session=${encodeURIComponent(token)}`,
        },
        body: JSON.stringify({
          message: "hi",
          pathname: "/workspace",
          context: { studentName: "Aarav", activeRoleName: "Backend Developer", projectNumber: 1 },
        }),
      })
    );
    expect(authRes.status).toBe(200);
    const data = (await authRes.json()) as { reply?: { title?: string; mode?: string } };
    expect(data.reply?.title).toContain("Aarav");
    expect(data.reply?.mode).toBe("smart_local");
  });

  it("answers coding interview concepts, live projects, and roles with rich answers, code snippets, and followUps", () => {
    const bsearch = answerHelpQuestion("Explain binary search with code", "/playground");
    expect(bsearch.answer).toBeTruthy();
    expect(bsearch.codeExample?.code).toContain("binary_search");
    expect(bsearch.followUps?.length).toBeGreaterThanOrEqual(2);

    const sqlRank = answerHelpQuestion("How to find second highest salary in sql?", "/learn");
    expect(sqlRank.codeExample?.language).toBe("sql");
    expect(sqlRank.codeExample?.code).toContain("second_highest");

    const proj2 = answerHelpQuestion("what is project 2 UPI PulseGuard?", "/projects");
    expect(proj2.title).toContain("Project #2");
    expect(proj2.answer).toBeTruthy();
    expect(proj2.steps.join(" ")).toContain("paise");

    const roleGuide = answerHelpQuestion("what does a backend developer do?", "/workspace");
    expect(roleGuide.title).toContain("Backend Developer");
    expect(roleGuide.answer).toBeTruthy();
    expect(roleGuide.followUps?.length).toBeGreaterThanOrEqual(2);

    for (const overviewQ of [
      "what this tool will do",
      "what is this app",
      "what is the use of this",
      "how student get help from this",
    ]) {
      const reply = answerHelpQuestion(overviewQ, "/");
      expect(reply.title.toLowerCase()).toContain("roleloop");
      expect(reply.steps.length).toBeGreaterThanOrEqual(2);
    }

    // Typo tolerance & upgraded product knowledge checks
    expect(answerHelpQuestion("what is compnay tools", "/").title).toContain("Company Tools");
    expect(answerHelpQuestion("open codng arenna", "/challenges", { isPro: true }).title).toContain("Coding Arena");

    // Pro users must never see "Unlock Pro" pricing upsells in Coding Arena, AI Academy, or Greeting
    const proArena = answerHelpQuestion("what is coding arena?", "/challenges", { isPro: true });
    expect(proArena.steps.join(" ")).not.toContain("₹199/mo");
    expect(proArena.actions?.some((a) => a.action === "open_pricing" || a.href === "/pricing")).toBe(false);
    const proGreet = answerHelpQuestion("hi", "/", { studentName: "Priya", isPro: true });
    expect(proGreet.steps.join(" ")).not.toContain("₹199 Pro");
    expect(getQuickHelpChipsForPath("/challenges", true).map((c) => c.label)).not.toContain("Free vs Pro challenges");
    expect(answerHelpQuestion("digital certficate unlock", "/portfolio/priya_strict").title).toContain(
      "Digital Certificate"
    );
    expect(answerHelpQuestion("where is core cs dbms", "/learn").title).toContain("Core CS");
    expect(answerHelpQuestion("how xp leaderboard rank works", "/").title).toContain("Leaderboard");
  });
});
