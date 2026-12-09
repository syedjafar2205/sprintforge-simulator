import { describe, expect, it } from "vitest";
import {
  answerHelpQuestion,
  getQuickHelpChipsForPath,
} from "../../src/domain/help-agent";

describe("RoleLoop zero-cost moving Help Agent knowledge engine", () => {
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

  it("answers navigation, glossary, and fallback queries in plain English with Hinglish tips", () => {
    const day1 = answerHelpQuestion("How do I start Day 1?", "/");
    expect(day1.title).toContain("Day 1");
    expect(day1.steps.length).toBeGreaterThanOrEqual(3);
    expect(day1.hinglishTip).toBeTruthy();
    expect(day1.actions?.some((a) => a.href === "/learn")).toBe(true);

    const submitReply = answerHelpQuestion("How do I submit Day 1?", "/");
    expect(submitReply.title).toContain("Workspace");
    expect(submitReply.steps.join(" ")).toContain("Submit Work");

    const unknownReply = answerHelpQuestion("zxqv unknown query 999", "/workspace");
    expect(unknownReply.title).toContain("Workspace");
    expect(unknownReply.actions?.some((a) => a.action === "open_support")).toBe(true);
  });
});
