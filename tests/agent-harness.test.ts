import { beforeEach, describe, expect, it } from "vitest";
import { POST as postHarnessRun } from "../src/app/api/harness/run/route";
import { detectPersonalAiProviderClient } from "../src/components/roleloop/PersonalAiKeyModal";
import {
  buildHarnessSystemPrompt,
  selectActivePlugins,
  verifyHarnessOutput,
} from "../src/domain/agent-harness";
import { signSessionToken } from "../src/domain/security";
import {
  isValidPersonalAiProvider,
  PERSONAL_AI_PROVIDERS,
  PERSONAL_AI_RING_ORDER,
} from "../src/lib/personal-ai-key";
import {
  computeAdaptiveHarnessDirective,
  isDuplicateQuestion,
} from "../src/lib/camera-interviewer-llm";
import { resetStoreForTests, upsertOAuthStudent } from "../src/repositories/store";

describe("RoleLoop unified agent harness & DeepSeek provider", () => {
  beforeEach(() => {
    resetStoreForTests();
  });

  it("registers deepseek as a first-class BYOK provider in the Key Ring", () => {
    expect(isValidPersonalAiProvider("deepseek")).toBe(true);
    expect(PERSONAL_AI_RING_ORDER).toContain("deepseek");
    expect(PERSONAL_AI_PROVIDERS.deepseek.endpoint).toBe(
      "https://api.deepseek.com/chat/completions"
    );
    expect(PERSONAL_AI_PROVIDERS.deepseek.fastModels).toContain("deepseek-flash");
    expect(PERSONAL_AI_PROVIDERS.deepseek.architectModels).toContain("deepseek-v4-pro");
  });

  it("preserves explicit deepseek/openai selection on shared sk- key prefix", () => {
    expect(detectPersonalAiProviderClient("sk-deepseek-test-12345", "deepseek")).toBe("deepseek");
    expect(detectPersonalAiProviderClient("sk-openai-test-12345", "openai")).toBe("openai");
    expect(detectPersonalAiProviderClient("sk-ambiguous-12345", "groq")).toBeNull();
    expect(detectPersonalAiProviderClient("gsk_abc123", "deepseek")).toBe("groq");
  });

  it("selects context-appropriate plugins and builds system prompt", () => {
    const studioPlugins = selectActivePlugins("ai_studio");
    expect(studioPlugins.map((p) => p.id)).toContain("clean_code");
    const prompt = buildHarnessSystemPrompt("ai_studio", studioPlugins);
    expect(prompt).toContain("[Clean Code]");

    const interviewPlugins = selectActivePlugins("interview", ["interview_coach", "edge_cases"]);
    expect(interviewPlugins.map((p) => p.id)).toEqual(["edge_cases", "interview_coach"]);
  });

  it("verifies generated output against activated plugins", () => {
    const plugins = selectActivePlugins("ai_studio", ["overview", "clean_code", "edge_cases"]);
    const checks = verifyHarnessOutput(
      `## Overview\nThis shows a clean validation pattern with clear error handling for edge cases and invalid input.\n\n\`\`\`ts\nexport function validate(x: string): boolean { return x.trim().length > 0; }\n\`\`\`\n\n## Edge Cases\nReject empty strings and enforce input validation.`,
      plugins
    );
    expect(checks.every((c) => c.passed)).toBe(true);
  });

  it("steers Arjun & Meera adaptively (incl. trailing ungraded turn, short skill word-boundaries & plain-English answers)", () => {
    // 1. Word-boundary skill check: "choose" and "across" must NOT falsely mark "OS" as probed
    const osDir = computeAdaptiveHarnessDirective({
      previousTurns: [
        {
          questionText: "Why did you choose this design across the app?",
          answerText: "Because it keeps things simple and fast.",
        },
      ],
      latestScore: 70,
      latestAnswer: "Because it keeps things simple and fast for students.",
      missingConcepts: [],
      resumeContext: {
        source: "resume_upload",
        skills: ["OS"],
        projects: [],
        rawSummary: "OS basics",
      },
      nextTurnNumber: 4,
      personaId: "arjun",
    });
    expect(osDir.mode).toBe("resume_deep_dive");
    expect(osDir.instruction).toContain('"OS"');

    // 2. Trailing ungraded current turn (evaluation: null) must NOT kill strong-streak escalation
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
        {
          questionText: "How does load factor affect HashMap?",
          answerText: "Resizes buckets at 0.75 load factor so lookups stay near O(1).",
          evaluation: null,
        },
      ],
      latestScore: 77,
      latestAnswer: "Resizes buckets at 0.75 load factor so lookups stay near O(1).",
      missingConcepts: [],
      resumeContext: null,
      nextTurnNumber: 5,
      personaId: "arjun",
    });
    expect(escalateDir.mode).toBe("probe_deeper");

    // 3. Multi-word plain-English answer with low keyword score must NOT force step_down_hint
    const plainEnglishDir = computeAdaptiveHarnessDirective({
      previousTurns: [],
      latestScore: 28,
      latestAnswer: "It stops two people from buying the very last seat at the same time safely.",
      missingConcepts: ["isolation"],
      resumeContext: null,
      nextTurnNumber: 3,
      personaId: "arjun",
    });
    expect(plainEnglishDir.mode).toBe("followup_gap");

    // 4. Truly brief/blank answer still triggers compassionate step_down_hint
    const supportDir = computeAdaptiveHarnessDirective({
      previousTurns: [],
      latestScore: 20,
      latestAnswer: "not sure",
      missingConcepts: ["indexing"],
      resumeContext: null,
      nextTurnNumber: 3,
      personaId: "arjun",
    });
    expect(supportDir.mode).toBe("step_down_hint");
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

  it("guards POST /api/harness/run auth, invalid plugins array, and missing BYOK key", async () => {
    const unauth = await postHarnessRun(
      new Request("http://localhost/api/harness/run", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ prompt: "Explain REST APIs" }),
      })
    );
    expect(unauth.status).toBe(401);

    const student = upsertOAuthStudent({
      provider: "google",
      oauthId: "harness-test-1",
      email: "harness@vit.ac.in",
      name: "Harness User",
      emailVerified: true,
    });
    const cookie = `roleloop_session=${signSessionToken({ id: student.id, type: "student" })}`;

    const badPlugins = await postHarnessRun(
      new Request("http://localhost/api/harness/run", {
        method: "POST",
        headers: { "content-type": "application/json", cookie },
        body: JSON.stringify({ prompt: "Explain REST APIs", plugins: "plan" }),
      })
    );
    expect(badPlugins.status).toBe(400);

    const missingKey = await postHarnessRun(
      new Request("http://localhost/api/harness/run", {
        method: "POST",
        headers: { "content-type": "application/json", cookie },
        body: JSON.stringify({ prompt: "Explain REST APIs", plugins: ["overview"] }),
      })
    );
    expect(missingKey.status).toBe(403);
  });
});
