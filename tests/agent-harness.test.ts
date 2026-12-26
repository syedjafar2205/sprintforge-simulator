import { describe, expect, it } from "vitest";
import {
  buildHarnessSystemPrompt,
  HARNESS_INTERVIEW_PRESETS,
  HARNESS_STUDIO_PRESETS,
  selectActivePlugins,
  verifyHarnessOutput,
} from "../src/domain/agent-harness";
import {
  isValidPersonalAiProvider,
  PERSONAL_AI_PROVIDERS,
  PERSONAL_AI_RING_ORDER,
} from "../src/lib/personal-ai-key";
import {
  computeAdaptiveHarnessDirective,
  isDuplicateQuestion,
} from "../src/lib/camera-interviewer-llm";

describe("RoleLoop unified agent harness & DeepSeek provider", () => {
  it("registers deepseek as a first-class BYOK provider in the Key Ring", () => {
    expect(isValidPersonalAiProvider("deepseek")).toBe(true);
    expect(PERSONAL_AI_RING_ORDER).toContain("deepseek");
    expect(PERSONAL_AI_PROVIDERS.deepseek.endpoint).toBe(
      "https://api.deepseek.com/chat/completions"
    );
    expect(PERSONAL_AI_PROVIDERS.deepseek.fastModels).toContain("deepseek-flash");
    expect(PERSONAL_AI_PROVIDERS.deepseek.architectModels).toContain("deepseek-v4-pro");
  });

  it("selects context-appropriate plugins and builds system prompt", () => {
    const studioPlugins = selectActivePlugins("ai_studio");
    expect(studioPlugins.map((p) => p.id)).toContain("clean_code");
    const prompt = buildHarnessSystemPrompt("ai_studio", studioPlugins);
    expect(prompt).toContain("[Clean Code]");

    const interviewPlugins = selectActivePlugins("interview", ["interview_coach", "edge_cases"]);
    expect(interviewPlugins.map((p) => p.id)).toEqual(["edge_cases", "interview_coach"]);
    expect(HARNESS_STUDIO_PRESETS.length).toBeGreaterThanOrEqual(3);
    expect(HARNESS_INTERVIEW_PRESETS.length).toBeGreaterThanOrEqual(3);
  });

  it("verifies generated output against activated plugins", () => {
    const plugins = selectActivePlugins("ai_studio", ["overview", "clean_code", "edge_cases"]);
    const checks = verifyHarnessOutput(
      `## Overview\nThis shows a clean validation pattern with clear error handling for edge cases and invalid input.\n\n\`\`\`ts\nexport function validate(x: string): boolean { return x.trim().length > 0; }\n\`\`\`\n\n## Edge Cases\nReject empty strings and enforce input validation.`,
      plugins
    );
    expect(checks.every((c) => c.passed)).toBe(true);
  });

  it("steers Arjun & Meera adaptively using resume, weak answers, and strong streaks", () => {
    const resumeDir = computeAdaptiveHarnessDirective({
      previousTurns: [{ questionText: "Tell me about yourself", answerText: "I am Priya." }],
      latestScore: 70,
      latestAnswer: "I built an expense tracker using Spring Boot and PostgreSQL.",
      missingConcepts: [],
      resumeContext: {
        source: "resume_upload",
        skills: ["Java", "PostgreSQL"],
        projects: ["Expense Tracker API"],
        education: "B.Tech",
        experience: [],
      } as never,
      nextTurnNumber: 2,
      personaId: "arjun",
    });
    expect(resumeDir.mode).toBe("resume_deep_dive");
    expect(resumeDir.instruction).toContain("Expense Tracker API");

    const supportDir = computeAdaptiveHarnessDirective({
      previousTurns: [],
      latestScore: 30,
      latestAnswer: "not sure",
      missingConcepts: ["indexing"],
      resumeContext: null,
      nextTurnNumber: 3,
      personaId: "arjun",
    });
    expect(supportDir.mode).toBe("step_down_hint");

    const escalateDir = computeAdaptiveHarnessDirective({
      previousTurns: [
        {
          questionText: "Explain HashMap internals",
          answerText: "Uses buckets and linked list or red-black tree.",
          evaluation: {
            coveredConcepts: ["buckets"],
            missingConcepts: [],
            needsHint: false,
            strengthNote: "Great",
            gentleNote: "Nice",
            scoreEstimate: 84,
          },
        },
      ],
      latestScore: 86,
      latestAnswer: "HashMap handles collisions via chaining and treeifies past threshold 8 with load factor 0.75.",
      missingConcepts: [],
      resumeContext: null,
      nextTurnNumber: 5,
      personaId: "arjun",
    });
    expect(escalateDir.mode).toBe("probe_deeper");
  });

  it("blocks duplicate AI interviewer questions across turns", () => {
    const prev = [
      { questionText: "Explain difference between INNER JOIN and LEFT JOIN in PostgreSQL" },
    ];
    expect(
      isDuplicateQuestion(
        "Can you explain the difference between INNER JOIN and LEFT JOIN in PostgreSQL?",
        prev
      )
    ).toBe(true);
    expect(
      isDuplicateQuestion("How would you optimize a slow search API with database indexes?", prev)
    ).toBe(false);
  });
});
