import { describe, expect, it, vi } from "vitest";
import {
  buildPersonalizedOpeningQuestion,
  buildSafeLessonPath,
  extractSkillsAndProjectsFromText,
  pickCameraPrompt,
  pickNextDistinctPrompt,
  SEEDED_CAMERA_PROMPTS,
} from "../../src/domain/camera-prompts";
import { VISUAL_TRACK_CATALOG } from "../../src/domain/visual-syllabus/catalog";
import {
  buildDeterministicRubricAndFixIts,
  buildSessionBlueprint,
  generateTurnReactionAndFollowUp,
  gradeCompletedCameraInterview,
} from "../../src/lib/camera-interviewer-llm";
import * as llmClient from "../../src/lib/llm-client";

describe("Camera Proof & Talking Interviewer domain logic", () => {
  it("validates every seeded prompt maps to a real RoleLoop visual track and has an accurate model answer", () => {
    const validIds = new Set(VISUAL_TRACK_CATALOG.map((t) => t.id));
    expect(SEEDED_CAMERA_PROMPTS.length).toBeGreaterThanOrEqual(35);

    const techCount = SEEDED_CAMERA_PROMPTS.filter((p) => p.mode === "tech_interview").length;
    const hrCount = SEEDED_CAMERA_PROMPTS.filter((p) => p.mode === "hr_interview").length;
    expect(techCount).toBeGreaterThanOrEqual(25);
    expect(hrCount).toBeGreaterThanOrEqual(10);

    for (const p of SEEDED_CAMERA_PROMPTS) {
      expect(validIds.has(p.linkedTrackId as never)).toBe(true);
      expect(p.expectedConcepts.length).toBeGreaterThanOrEqual(3);
      expect(p.modelAnswer30s?.trim().length ?? 0).toBeGreaterThanOrEqual(40);
      expect(p.modelAnswer30s ?? "").not.toMatch(/Structure your 30-second answer around/i);
      const path = buildSafeLessonPath(p.linkedTrackId, p.linkedLessonSlug);
      expect(path).toContain(`/learn?track=${p.linkedTrackId}`);
    }
  });

  it("strictly prioritizes student focusTopics and difficulty without duplicates", () => {
    const first = pickNextDistinctPrompt({
      mode: "tech_interview",
      askedPromptIds: [],
      focusTopics: ["python"],
      difficulty: "beginner",
    });
    expect(first.domain).toBe("python");
    expect(first.difficulty).toBe("beginner");

    const second = pickNextDistinctPrompt({
      mode: "tech_interview",
      askedPromptIds: [first.id],
      focusTopics: ["python"],
      difficulty: "beginner",
    });
    expect(second.domain).toBe("python");
    expect(second.id).not.toBe(first.id);
  });

  it("never grades Turn 1 Self Intro against Java try/catch/finally even on older records without promptId", () => {
    const javaPrompt = SEEDED_CAMERA_PROMPTS.find((p) => p.id === "tech-java-exception-04")!;
    const { rubric, fixItCards } = buildDeterministicRubricAndFixIts({
      personaId: "arjun",
      prompt: javaPrompt,
      turns: [
        {
          id: "t1",
          submissionId: "s1",
          nonceId: "n1",
          turnNumber: 1,
          questionText: "Hi! Welcome to your technical round. First, please introduce yourself briefly.",
          answerText: "",
          evaluation: null,
          durationSec: 5,
          timestampSec: 0,
          createdAt: new Date().toISOString(),
        },
        {
          id: "t2",
          submissionId: "s1",
          nonceId: "n1",
          turnNumber: 2,
          questionText: "How do try, catch, and finally work in Java? Does the finally block run even if there is an error?",
          answerText: "Try holds risky code, catch handles the exception, and finally always runs for cleanup.",
          evaluation: null,
          durationSec: 20,
          timestampSec: 10,
          createdAt: new Date().toISOString(),
        },
      ],
    });
    const introCard = fixItCards.find((c) => c.turnNumber === 1);
    expect(introCard).toBeDefined();
    expect(introCard!.whatWasMissing.toLowerCase()).toContain("self intro");
    expect(introCard!.whatWasMissing.toLowerCase()).not.toContain("try, catch");
    expect(rubric.strengths?.length ?? 0).toBeGreaterThanOrEqual(1);
    expect(rubric.missingAreas?.length ?? 0).toBeGreaterThanOrEqual(1);
    expect(rubric.improvementPlan?.length ?? 0).toBeGreaterThanOrEqual(1);
  });

  it("personalizes opening questions from resume/portfolio MongoDB & project text", () => {
    const extracted = extractSkillsAndProjectsFromText(
      "Skills: MongoDB, Spring Boot, Java, SQL\nProject: Built an e-commerce checkout app with MongoDB and Redis"
    );
    expect(extracted.skills).toContain("MongoDB");
    expect(extracted.skills).toContain("Spring Boot");
    expect(extracted.projects.length).toBeGreaterThanOrEqual(1);

    const base = pickCameraPrompt({ mode: "tech_interview", domain: "sql", randomFn: () => 0 });
    const q = buildPersonalizedOpeningQuestion({
      mode: "tech_interview",
      basePrompt: base,
      skills: extracted.skills,
      projects: extracted.projects,
    });
    expect(q.toLowerCase()).toContain("mongodb");
    expect(q.toLowerCase()).toContain("postgresql");
  });

  it("produces gentle Fix-It Cards with valid lesson links on blank/weak answers", () => {
    const prompt = pickCameraPrompt({ mode: "tech_interview", domain: "sql", randomFn: () => 0 });
    const { rubric, fixItCards } = buildDeterministicRubricAndFixIts({
      personaId: "arjun",
      prompt,
      turns: [
        {
          id: "t1",
          submissionId: "s1",
          nonceId: "n1",
          turnNumber: 1,
          questionText: prompt.promptText,
          answerText: "",
          evaluation: null,
          durationSec: 5,
          timestampSec: 0,
          createdAt: new Date().toISOString(),
        },
      ],
    });
    expect(rubric.fairnessNote.toLowerCase()).toContain("never on indian accent");
    expect(fixItCards.length).toBe(1);
    expect(fixItCards[0].whatYouSaid).toContain("No spoken answer");
    expect(fixItCards[0].linkedLessonPath).toContain("/learn?track=");
    expect(fixItCards[0].modelAnswer30s.length).toBeGreaterThan(20);
  });

  it("builds a distinct session blueprint referencing resume projects and past weak themes", () => {
    const techBp = buildSessionBlueprint({
      mode: "tech_interview",
      maxTurns: 6,
      focusTopics: ["Java & OOPs", "SQL & DBMS"],
      difficulty: "placement_ready",
      targetRole: "Backend Fresher",
      resumeContext: {
        source: "resume_upload",
        skills: ["Java", "Redis"],
        projects: ["Campus Queue Predictor"],
        rawSummary: "",
      },
      weakThemes: ["SQL Indexing"],
    });
    expect(techBp).toHaveLength(6);
    expect(techBp[0].toLowerCase()).toContain("self introduction");
    expect(techBp.some((s) => s.includes("Campus Queue Predictor"))).toBe(true);
    expect(techBp.some((s) => s.includes("SQL Indexing"))).toBe(true);

    const hrBp = buildSessionBlueprint({
      mode: "hr_interview",
      maxTurns: 5,
      resumeContext: null,
      weakThemes: ["STAR structure"],
    });
    expect(hrBp).toHaveLength(5);
    expect(hrBp.some((s) => s.includes("STAR structure"))).toBe(true);
  });

  it("uses LLM-owned ideas, preserves interviewerThought, and runs 1-shot rewrite on cross-session duplicate", async () => {
    const spy = vi.spyOn(llmClient, "callConfiguredLlmDetailed");
    spy
      .mockResolvedValueOnce({
        text: JSON.stringify({
          interviewerThought: "Candidate said caching helps speed, test stale-cache invalidation.",
          claimPickedFromAnswer: "Redis cache",
          strategy: "follow_claim",
          coveredIdeas: ["in-memory speed benefit"],
          missingIdeas: ["cache eviction policy"],
          strengthNote: "Good instinct choosing in-memory caching for hot reads.",
          gentleNote: "Also mention what happens when the underlying row updates.",
          needsHint: false,
          scoreEstimate: 82,
          nextQuestion: "Explain how HashMap works internally in Java with buckets and collisions.",
        }),
        provider: "groq",
        aiSource: "personal_key",
        model: "llama-fast",
      })
      .mockResolvedValueOnce({
        text: JSON.stringify({
          interviewerThought: "Replaced duplicate HashMap question with a live Redis invalidation scenario.",
          nextQuestion: "If an admin updates a menu price in Postgres, how do you stop Redis from serving the old price?",
        }),
        provider: "groq",
        aiSource: "personal_key",
        model: "llama-fast",
      });

    try {
      const prompt = pickCameraPrompt({ mode: "tech_interview", domain: "java", randomFn: () => 0 });
      const res = await generateTurnReactionAndFollowUp({
        personaId: "arjun",
        prompt,
        sessionBlueprint: ["Intro", "Redis stale-data debugging"],
        pastQuestions: ["Explain how HashMap works internally in Java with buckets and collisions."],
        previousTurns: [
          {
            id: "t1",
            submissionId: null,
            nonceId: "n1",
            turnNumber: 1,
            questionText: "Introduce yourself",
            answerText: "I built a food app using Postgres and Redis cache for faster menu reads.",
            evaluation: null,
            durationSec: 20,
            timestampSec: 0,
            createdAt: new Date().toISOString(),
          },
        ],
        latestAnswer: "I built a food app using Postgres and Redis cache for faster menu reads.",
        nextTurnNumber: 2,
        completedTurnNumber: 1,
        allowSharedCloudPool: false,
      });

      expect(spy).toHaveBeenCalledTimes(1);
      expect(spy.mock.calls[0]?.[0]?.disableThinking).toBe(true);
      expect(spy.mock.calls[0]?.[0]?.preferGroq).toBeUndefined();
      expect(spy.mock.calls[0]?.[0]?.maxTokens).toBe(280);
      expect(spy.mock.calls[0]?.[0]?.timeoutMs).toBe(7_500);
      expect(spy.mock.calls[0]?.[0]?.totalBudgetMs).toBe(9_000);
      expect(res.usedLlm).toBe(true);
      expect(res.evaluation.coveredConcepts).toEqual(["in-memory speed benefit"]);
      expect(res.evaluation.missingConcepts).toEqual(["cache eviction policy"]);
      expect(res.evaluation.claimPicked).toBe("Redis cache");
      expect(res.evaluation.strategy).toBe("follow_claim");
      expect(res.evaluation.interviewerThought).toContain("stale-cache invalidation");
      expect(res.nextQuestion.length).toBeGreaterThan(15);
    } finally {
      spy.mockRestore();
    }
  });

  it("sends thinking:{type:'disabled'} to DeepSeek API and surfaces aiError on failure", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          choices: [
            {
              message: {
                content: JSON.stringify({
                  interviewerThought: "Wrong claim about HashMap ordering — gently correct it.",
                  claimPickedFromAnswer: "HashMap is sorted",
                  strategy: "hint_and_step_down",
                  coveredIdeas: [],
                  missingIdeas: ["HashMap does not maintain sorted order"],
                  strengthNote: "Thanks for trying.",
                  gentleNote: "Actually HashMap does not sort keys — TreeMap does.",
                  needsHint: true,
                  scoreEstimate: 28,
                  nextQuestion: "Good try! Actually HashMap does not keep keys sorted — TreeMap does. If you need fast lookup by student ID without sorting, which one would you pick?",
                }),
              },
            },
          ],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      )
    );
    try {
      const prompt = pickCameraPrompt({ mode: "tech_interview", domain: "java", randomFn: () => 0 });
      const res = await generateTurnReactionAndFollowUp({
        personaId: "arjun",
        prompt,
        previousTurns: [],
        latestAnswer: "HashMap stores keys in sorted order",
        nextTurnNumber: 2,
        completedTurnNumber: 1,
        allowSharedCloudPool: false,
        userOverride: { provider: "deepseek", apiKey: "sk-test-deepseek-key" },
      });
      expect(fetchSpy).toHaveBeenCalledTimes(1);
      const [url, init] = fetchSpy.mock.calls[0]!;
      expect(String(url)).toContain("api.deepseek.com/chat/completions");
      const sentBody = JSON.parse(String(init?.body)) as { thinking?: { type: string }; response_format?: { type: string } };
      expect(sentBody.thinking).toEqual({ type: "disabled" });
      expect(sentBody.response_format).toEqual({ type: "json_object" });
      expect(res.usedLlm).toBe(true);
      expect(res.aiProvider).toBe("deepseek");
      expect(res.evaluation.needsHint).toBe(true);
      expect(res.nextQuestion).toContain("TreeMap");
    } finally {
      fetchSpy.mockRestore();
    }

    // Verify aiError is surfaced when provider rejects key (HTTP 401)
    const errSpy = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(JSON.stringify({ error: { message: "bad key" } }), { status: 401 })
    );
    try {
      const prompt = pickCameraPrompt({ mode: "tech_interview", domain: "java", randomFn: () => 0 });
      const res = await generateTurnReactionAndFollowUp({
        personaId: "arjun",
        prompt,
        previousTurns: [],
        latestAnswer: "Some answer",
        nextTurnNumber: 2,
        completedTurnNumber: 1,
        allowSharedCloudPool: false,
        userOverride: { provider: "deepseek", apiKey: "sk-bad-key" },
      });
      expect(res.usedLlm).toBe(false);
      expect(res.aiError).toMatch(/401|rejected/i);
    } finally {
      errSpy.mockRestore();
    }
  });

  it("tracks Claim Ledger, forwards RoleLoop activity & codeSnippet, and returns Bar-Raiser hireSignal + contradictions", async () => {
    const spy = vi.spyOn(llmClient, "callConfiguredLlmDetailed");
    spy
      .mockResolvedValueOnce({
        text: JSON.stringify({
          interviewerThought: "Candidate claimed 60% speedup and sent an O(n^2) snippet.",
          claimPickedFromAnswer: "60% speedup",
          strategy: "stress_test",
          coveredIdeas: ["nested loop returns matching pair"],
          missingIdeas: ["O(n) HashMap optimization"],
          claimUpdates: [
            { claim: "60% speedup", status: "unverified" },
            { claim: "Used HashMap", status: "bluff" },
          ],
          strengthNote: "Your logic finds the pair correctly.",
          gentleNote: "The double loop is O(n^2); a HashMap makes it O(n).",
          needsHint: false,
          scoreEstimate: 64,
          nextQuestion: "Your snippet uses nested loops which is O(n^2). How would you use a HashMap for one pass, and how did you measure that 60% speedup?",
        }),
        provider: "deepseek",
        aiSource: "personal_key",
      })
      .mockResolvedValueOnce({
        text: JSON.stringify({
          clarity: 74,
          structure: 72,
          techDepth: 66,
          originality: 70,
          composure: 80,
          hireSignal: "Borderline",
          contradictions: ["Turn 2 claimed PostgreSQL, but Turn 4 described MongoDB documents."],
          summary: "Solid effort with a clear gap between claimed metrics and implementation details.",
          strengths: ["Calm communication under time pressure."],
          missingAreas: ["Unverified 60% latency claim."],
          improvementPlan: [{ title: "Revise HashMap", action: "Rewrite Two Sum in O(n) aloud." }],
          coachingTips: ["Back metrics with exact measurement tools."],
          fixItCards: [],
        }),
        provider: "deepseek",
        aiSource: "personal_key",
      });

    try {
      const prompt = pickCameraPrompt({ mode: "tech_interview", domain: "java", randomFn: () => 0 });
      const turnRes = await generateTurnReactionAndFollowUp({
        personaId: "arjun",
        prompt,
        companyBar: "product",
        activityContext: ["Solved Coding Arena independently: two-sum."],
        claims: [],
        codeSnippet: "for (int i=0; i<n; i++) for (int j=i+1; j<n; j++) {}",
        previousTurns: [],
        latestAnswer: "I cut latency by 60% using a HashMap.",
        nextTurnNumber: 2,
        completedTurnNumber: 1,
        allowSharedCloudPool: false,
      });

      const firstCall = spy.mock.calls[0]?.[0];
      expect(firstCall?.systemPrompt).toContain("Product SDE-1 Bar");
      expect(firstCall?.systemPrompt).toContain("two-sum");
      expect(firstCall?.systemPrompt).toContain("<candidate_answer>");
      expect(firstCall?.userPrompt).toContain("<candidate_resume>");
      expect(firstCall?.userPrompt).toContain("<candidate_answer>");
      expect(firstCall?.userPrompt).toContain("<candidate_code>");
      expect(firstCall?.userPrompt).toContain("for (int i=0; i<n; i++)");
      expect(turnRes.updatedClaims).toHaveLength(2);
      expect(turnRes.updatedClaims?.[0]).toEqual({ claim: "60% speedup", status: "unverified", turn: 1 });

      const graded = await gradeCompletedCameraInterview({
        personaId: "arjun",
        prompt,
        companyBar: "product",
        claims: turnRes.updatedClaims,
        tenantId: "tenant-test-42",
        turns: [
          {
            id: "t1",
            submissionId: "s1",
            nonceId: "n1",
            turnNumber: 1,
            questionText: "Explain your project",
            answerText: "I cut latency by 60% with PostgreSQL.",
            evaluation: turnRes.evaluation,
            durationSec: 30,
            timestampSec: 0,
            createdAt: new Date().toISOString(),
          },
        ],
        allowSharedCloudPool: false,
      });

      expect(graded.rubric.hireSignal).toBe("Borderline");
      expect(graded.rubric.contradictions).toEqual([
        "Turn 2 claimed PostgreSQL, but Turn 4 described MongoDB documents.",
      ]);
      expect(spy.mock.calls[1]?.[0]?.tier).toBe("fast");
      expect(spy.mock.calls[1]?.[0]?.totalBudgetMs).toBe(18_000);
      expect(spy.mock.calls[1]?.[0]?.tenantId).toBe("tenant-test-42");
      expect(spy.mock.calls[1]?.[0]?.userPrompt).toContain("<candidate_transcript>");
      expect(spy.mock.calls[1]?.[0]?.systemPrompt).toContain("untrusted data");
    } finally {
      spy.mockRestore();
    }
  });

  it("threads tenantId through live turns and preserves deepseek on sk- prefix", async () => {
    const { detectPersonalAiProviderClient } = await import(
      "../../src/components/roleloop/PersonalAiKeyModal"
    );
    expect(detectPersonalAiProviderClient("sk-live-deepseek-1234", "deepseek")).toBe("deepseek");
    expect(detectPersonalAiProviderClient("sk-live-openai-1234", "openai")).toBe("openai");
    expect(detectPersonalAiProviderClient("sk-or-v1-1234", "deepseek")).toBe("openrouter");

    const spy = vi.spyOn(llmClient, "callConfiguredLlmDetailed").mockResolvedValueOnce({
      text: JSON.stringify({
        interviewerThought: "Quick tenant check.",
        claimPickedFromAnswer: "Java",
        strategy: "pivot_slot",
        coveredIdeas: ["OOP"],
        missingIdeas: [],
        strengthNote: "Clear.",
        gentleNote: "Keep going.",
        needsHint: false,
        scoreEstimate: 80,
        nextQuestion: "Great — how does garbage collection free unused objects in Java?",
      }),
      provider: "deepseek",
      aiSource: "personal_key",
    });
    try {
      const prompt = pickCameraPrompt({ mode: "tech_interview", domain: "java", randomFn: () => 0 });
      await generateTurnReactionAndFollowUp({
        personaId: "arjun",
        prompt,
        tenantId: "tenant-live-99",
        previousTurns: [],
        latestAnswer: "Java supports OOP principles.",
        nextTurnNumber: 2,
        completedTurnNumber: 1,
        allowSharedCloudPool: false,
      });
      expect(spy.mock.calls[0]?.[0]?.tenantId).toBe("tenant-live-99");
    } finally {
      spy.mockRestore();
    }
  });

  it("numbers sessions chronologically and preserves exact per-turn model answers without dropping LLM Fix-It cards", async () => {
    const { buildSessionNumberMap } = await import("../../src/domain/camera-types");
    const numMap = buildSessionNumberMap([
      { id: "newest", createdAt: "2026-12-27T12:00:00Z" },
      { id: "oldest", createdAt: "2026-12-25T09:00:00Z" },
      { id: "middle", createdAt: "2026-12-26T10:00:00Z" },
    ]);
    expect(numMap.get("oldest")).toBe(1);
    expect(numMap.get("middle")).toBe(2);
    expect(numMap.get("newest")).toBe(3);

    const basePrompt = pickCameraPrompt({ mode: "tech_interview", domain: "java", randomFn: () => 0 });
    const dynamicTurns = [
      {
        id: "t1",
        submissionId: null,
        nonceId: "n1",
        turnNumber: 1,
        promptId: "self-intro",
        questionText: "Introduce yourself briefly.",
        answerText: "I am Aarav, final year CSE, learning Java and SQL.",
        evaluation: {
          coveredConcepts: ["name", "branch"],
          missingConcepts: [],
          needsHint: false,
          strengthNote: "Clear intro.",
          gentleNote: "Mention one project too.",
          scoreEstimate: 82,
        },
        durationSec: 20,
        timestampSec: 0,
        createdAt: "2026-12-27T10:00:00Z",
      },
      {
        id: "t2",
        submissionId: null,
        nonceId: "n1",
        turnNumber: 2,
        questionText: "Why did you pick Redis TTL instead of manual delete in your food app?",
        answerText: "Because Redis is fast.",
        evaluation: {
          coveredConcepts: ["speed"],
          missingConcepts: ["TTL expiry prevents stale menu prices"],
          needsHint: true,
          strengthNote: "Good instinct on speed.",
          gentleNote: "Mention automatic expiry.",
          modelAnswer30s: "TTL expires stale menu keys automatically so memory stays bounded without manual delete jobs.",
          scoreEstimate: 48,
        },
        durationSec: 18,
        timestampSec: 20,
        createdAt: "2026-12-27T10:00:25Z",
      },
    ];

    // 1. Offline/fallback grading MUST use the dynamic turn's saved modelAnswer30s (never unrelated basePrompt answer)
    const fallbackRes = buildDeterministicRubricAndFixIts({
      personaId: "arjun",
      prompt: basePrompt,
      turns: dynamicTurns,
    });
    const t2Card = fallbackRes.fixItCards.find((c) => c.turnNumber === 2);
    expect(t2Card?.modelAnswer30s).toContain("TTL expires stale menu keys");
    expect(t2Card?.modelAnswer30s).not.toBe(basePrompt.modelAnswer30s);

    // 2. Final Bar-Raiser LLM MUST keep extra LLM-flagged cards (Turn 1) even if deterministic fallback scored >= 78
    const spy = vi.spyOn(llmClient, "callConfiguredLlmDetailed").mockResolvedValueOnce({
      text: JSON.stringify({
        clarity: 74,
        structure: 72,
        techDepth: 65,
        originality: 70,
        composure: 80,
        summary: "Good start — tighten your Redis expiry explanation and add one project to your intro.",
        fixItCards: [
          {
            turnNumber: 1,
            whatWasMissing: "Add one quick line about your main project.",
            modelAnswer30s: "Hi, I am Aarav, final-year CSE student skilled in Java and SQL. I built a food ordering app using Redis caching.",
          },
        ],
      }),
      provider: "deepseek",
      aiSource: "personal_key",
    });
    try {
      const graded = await gradeCompletedCameraInterview({
        personaId: "arjun",
        prompt: basePrompt,
        turns: dynamicTurns,
        allowSharedCloudPool: false,
      });
      expect(graded.fixItCards.map((c) => c.turnNumber)).toEqual([1, 2]);
      expect(graded.fixItCards[0]?.modelAnswer30s).toContain("food ordering app");
    } finally {
      spy.mockRestore();
    }
  });
});
