import { NextRequest } from "next/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { POST as postAiTutor } from "../../src/app/api/ai-tutor/route";
import {
  buildLessonMultiExamples,
  buildQuestionDeepGuide,
} from "../../src/domain/deep-teaching";
import { INTERVIEW_BANK_ALL } from "../../src/domain/interview-bank-60";
import { signSessionToken } from "../../src/domain/security";
import { callConfiguredLlm, clearLlmCache, getLlmCacheStats } from "../../src/lib/llm-client";

describe("Deep Kid-Friendly Teaching & Multi-Example Engine", () => {
  it("generates constraints, everyday analogy, brute-vs-optimal, and 3 worked examples for every one of the 360 problems", () => {
    expect(INTERVIEW_BANK_ALL).toHaveLength(360);
    for (const q of INTERVIEW_BANK_ALL) {
      const guide = buildQuestionDeepGuide(q);
      expect(guide.constraints.length).toBeGreaterThanOrEqual(2);
      expect(guide.kidFriendlyAnalogy.length).toBeGreaterThan(30);
      expect(guide.bruteForceVsOptimal.brute.length).toBeGreaterThan(15);
      expect(guide.bruteForceVsOptimal.optimal.length).toBeGreaterThan(15);
      expect(guide.workedExamples).toHaveLength(3);
    }
  });

  it("builds multi-example beginner breakdowns for visual lessons", () => {
    const res = buildLessonMultiExamples(
      "LEFT JOIN orders ON products.id = orders.product_id",
      "Returned 2 unordered products"
    );
    expect(res.analogy.length).toBeGreaterThan(20);
    expect(res.examples.length).toBeGreaterThanOrEqual(2);
    expect(res.mistake.length).toBeGreaterThan(15);
  });
});

describe("Groq Free-Tier Cache & /api/ai-tutor Endpoint", () => {
  afterEach(() => {
    clearLlmCache();
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it("blocks unauthenticated requests on /api/ai-tutor and returns structured fallback for logged-in students", async () => {
    const anonRes = await postAiTutor(
      new NextRequest("http://localhost/api/ai-tutor", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: "explain_simple", topicId: "iq-py-01", title: "Two Sum" }),
      })
    );
    expect(anonRes.status).toBe(401);

    vi.stubEnv("GEMINI_API_KEY", "");
    vi.stubEnv("GROQ_API_KEY", "");
    vi.stubEnv("OPENAI_API_KEY", "");

    const studentToken = signSessionToken({ id: "u-tutor-1", type: "student" });
    const authedRes = await postAiTutor(
      new NextRequest("http://localhost/api/ai-tutor", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          cookie: `roleloop_session=${studentToken}`,
        },
        body: JSON.stringify({
          mode: "debug_code",
          topicId: "iq-py-01",
          title: "1. Two Sum Order Pair",
          lang: "python",
          userCode: "def solve(nums, target): return []",
          errorOutput: "0/4 Test Cases Passed",
        }),
      })
    );
    expect(authedRes.status).toBe(200);
    const data = (await authedRes.json()) as {
      ok: boolean;
      source: string;
      reply: { headline: string; analogy: string; examples: unknown[]; commonMistake: string };
    };
    expect(data.ok).toBe(true);
    expect(data.source).toBe("builtin");
    expect(data.reply.headline).toContain("Two Sum");
    expect(data.reply.examples.length).toBeGreaterThanOrEqual(2);
  });

  it("routes fast requests to Groq 8B first and caches reusable explanations across students", async () => {
    vi.stubEnv("GROQ_API_KEY", "test-groq-key");
    vi.stubEnv("GEMINI_API_KEY", "");

    const fetchSpy = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        choices: [
          {
            message: {
              content: JSON.stringify({
                headline: "Two Sum — Receipt Match",
                analogy: "Write seen prices on a sticky board.",
                examples: [{ label: "Ex 1", detail: "[2,7], 9 -> [0,1]" }],
                commonMistake: "Don't reuse index 0 twice.",
                complexityTip: "O(n) time, O(n) space",
              }),
            },
          },
        ],
      }),
    });
    vi.stubGlobal("fetch", fetchSpy);

    const first = await callConfiguredLlm({
      systemPrompt: "Sys",
      userPrompt: "Explain Two Sum",
      tier: "fast",
      preferGroq: true,
      cacheKey: "test-cache-two-sum",
    });
    const second = await callConfiguredLlm({
      systemPrompt: "Sys",
      userPrompt: "Explain Two Sum",
      tier: "fast",
      preferGroq: true,
      cacheKey: "test-cache-two-sum",
    });

    expect(first).toContain("Two Sum");
    expect(second).toBe(first);
    // Cached on 2nd call -> only 1 external Groq API call made!
    expect(fetchSpy).toHaveBeenCalledTimes(1);
    const callInit = fetchSpy.mock.calls[0]![1] as { body: string };
    expect(JSON.parse(callInit.body).model).toBe("llama-3.1-8b-instant");
    expect(getLlmCacheStats().size).toBe(1);
  });
});
