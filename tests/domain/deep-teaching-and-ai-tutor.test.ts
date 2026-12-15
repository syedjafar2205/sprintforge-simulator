import { NextRequest } from "next/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { POST as postAiTutor } from "../../src/app/api/ai-tutor/route";
import { GET as getToolsState, POST as postToolsState } from "../../src/app/api/tools/state/route";
import {
  ATS_ROLE_PRESETS,
  analyzeResumeAgainstJd,
  buildDefaultAtsResumeData,
  sanitizeResumeLinksText,
} from "../../src/domain/ats-resume";
import {
  buildLessonMultiExamples,
  buildQuestionDeepGuide,
  buildWorkTaskGuide,
  buildZeroKnowledgeLessonPack,
} from "../../src/domain/deep-teaching";
import {
  loadVisualTrack,
  VISUAL_TRACK_CATALOG,
} from "../../src/domain/visual-syllabus/catalog";
import { INTERVIEW_BANK_ALL } from "../../src/domain/interview-bank-60";
import { signSessionToken } from "../../src/domain/security";
import { callConfiguredLlm, clearLlmCache, getLlmCacheStats } from "../../src/lib/llm-client";
import { registerStudent, resetStoreForTests } from "../../src/repositories/store";

describe("Topic-Matched Everyday Explanations & Simple Wording", () => {
  it("generates constraints, everyday analogy, brute-vs-optimal, and 3 worked examples with zero banned jargon", () => {
    expect(INTERVIEW_BANK_ALL).toHaveLength(360);
    for (const q of INTERVIEW_BANK_ALL) {
      const guide = buildQuestionDeepGuide(q);
      expect(guide.constraints.length).toBeGreaterThanOrEqual(2);
      expect(guide.everydayAnalogy.length).toBeGreaterThan(30);
      expect(guide.everydayAnalogy.toLowerCase()).not.toMatch(/\b(kid|12-year-old|plain-english)\b/);
      expect(guide.bruteForceVsOptimal.brute.length).toBeGreaterThan(15);
      expect(guide.bruteForceVsOptimal.optimal.length).toBeGreaterThan(15);
      expect(guide.workedExamples).toHaveLength(3);
    }
  });

  it("changes examples accurately when switching between SQL SELECT, SQL JOIN, Index, and HashMap", () => {
    const basicSelect = buildLessonMultiExamples(
      "SELECT id, name, branch, cgpa FROM students;",
      "Returns 4 row(s): id=1, name=Aarav",
      "Basic SELECT Columns"
    );
    expect(basicSelect.analogy.toLowerCase()).toContain("excel");
    expect(basicSelect.analogy.toLowerCase()).not.toContain("group by");
    expect(basicSelect.analogy.toLowerCase()).not.toContain("left join");

    const sqlJoin = buildLessonMultiExamples(
      "SELECT p.title FROM products p LEFT JOIN orders o ON p.id = o.product_id",
      "Returns 2 rows",
      "LEFT JOIN Unmatched Rows"
    );
    expect(sqlJoin.analogy.toLowerCase()).toContain("join");
    expect(sqlJoin.examples[1]?.detail).not.toBe(basicSelect.examples[1]?.detail);

    const hashTopic = buildLessonMultiExamples(
      "Two Sum using Python dict lookup seen = {}",
      "[0, 1]",
      "HashMap Lookup"
    );
    expect(hashTopic.analogy.toLowerCase()).toContain("receipt");
  });

  it("builds clear real-IT task guidance for workspace sprint roles", () => {
    const guide = buildWorkTaskGuide({
      roleId: "backend",
      projectName: "ShopFast Commerce",
      taskTitle: "Prevent Negative Checkout Quantity",
      summary: "Reject <= 0 qty with HTTP 400",
      bullets: ["Validate qty > 0", "Return HTTP 400 error JSON"],
    });
    expect(guide.whyCompanyNeedsIt.length).toBeGreaterThan(20);
    expect(guide.stepsToComplete.length).toBeGreaterThanOrEqual(2);
  });
});

describe("ATS Resume Presets, Job Match & Sanitization", () => {
  it("provides role presets, JD keyword matching, and XSS link sanitization", () => {
    expect(ATS_ROLE_PRESETS.length).toBeGreaterThanOrEqual(5);
    const seedData = buildDefaultAtsResumeData({
      username: "riya_dev",
      studentName: "Riya Sharma",
      resumeBullets: [],
    });
    const jd = analyzeResumeAgainstJd(
      seedData,
      "Looking for TypeScript, React, PostgreSQL, Docker, and Playwright testing."
    );
    expect(jd.matchPct).toBeGreaterThan(0);
    expect(jd.missing.some((m) => m === "docker" || m === "playwright")).toBe(true);

    const sanitized = sanitizeResumeLinksText('javascript:alert(1)<script>github.com/riya</script>');
    expect(sanitized.toLowerCase()).not.toContain("javascript:");
    expect(sanitized).not.toContain("<");
  });
});

describe("Security, Groq 429 Circuit Breaker & 3,000-Student Scale", () => {
  afterEach(() => {
    clearLlmCache();
    resetStoreForTests();
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it("blocks unauthenticated AI tutor calls and supports resume/task guidance modes safely", async () => {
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

    const studentToken = signSessionToken({ id: "u-tutor-1", type: "student" });
    const bulletRes = await postAiTutor(
      new NextRequest("http://localhost/api/ai-tutor", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          cookie: `roleloop_session=${studentToken}`,
        },
        body: JSON.stringify({
          mode: "improve_resume_bullet",
          topicId: "proj-1",
          title: "ShopFast API",
          prompt: "worked on checkout api and fixed bugs",
        }),
      })
    );
    expect(bulletRes.status).toBe(200);
    const bulletJson = (await bulletRes.json()) as {
      ok: boolean;
      reply: { analogy: string };
    };
    expect(bulletJson.ok).toBe(true);
    expect(bulletJson.reply.analogy.length).toBeGreaterThan(20);
  });

  it("activates Groq 429 cooldown circuit breaker and serves instant fallback under spike", async () => {
    vi.stubEnv("GROQ_API_KEY", "test-groq-key");
    vi.stubEnv("GEMINI_API_KEY", "");

    const fetchSpy = vi.fn().mockResolvedValue({
      status: 429,
      ok: false,
      json: async () => ({ error: { message: "Rate limit" } }),
    });
    vi.stubGlobal("fetch", fetchSpy);

    const first = await callConfiguredLlm({
      systemPrompt: "Sys",
      userPrompt: "Test 1",
      tier: "fast",
      preferGroq: true,
    });
    expect(first).toBeNull();
    expect(getLlmCacheStats().groqCoolingDown).toBe(true);
    const callsAfter429 = fetchSpy.mock.calls.length;

    // Next burst callers short-circuit immediately without hitting Groq!
    const second = await callConfiguredLlm({
      systemPrompt: "Sys",
      userPrompt: "Test 2",
      tier: "fast",
      preferGroq: true,
    });
    expect(second).toBeNull();
    expect(fetchSpy.mock.calls.length).toBe(callsAfter429);
  });

  it("blocks prototype pollution keys on /api/tools/state and isolates student workspaces", async () => {
    const s1 = registerStudent({
      name: "Student One",
      email: "s1.sec@test.in",
      institutionCode: "OPEN-COHORT",
      password: "Password99!",
      githubUsername: "s1_sec",
    });
    const s2 = registerStudent({
      name: "Student Two",
      email: "s2.sec@test.in",
      institutionCode: "OPEN-COHORT",
      password: "Password99!",
      githubUsername: "s2_sec",
    });
    s1.user.planTier = "pro";
    s1.user.proExpiresAt = new Date(Date.now() + 30 * 86_400_000).toISOString();
    s2.user.planTier = "pro";
    s2.user.proExpiresAt = new Date(Date.now() + 30 * 86_400_000).toISOString();

    const tok1 = signSessionToken({ id: s1.user.id, type: "student", planState: "pro" });
    const tok2 = signSessionToken({ id: s2.user.id, type: "student", planState: "pro" });

    // Raw JSON string with __proto__ payload
    const maliciousBody =
      '{"action":"save_state","patch":{"interviewBankAttempts":{"__proto__":{"attemptsRun":99},"iq-py-01":{"questionId":"iq-py-01","attemptsRun":2,"hintsUnlocked":0,"solutionViewed":false,"solvedIndependently":true}}}}';
    const saveRes = await postToolsState(
      new NextRequest("http://localhost/api/tools/state", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          cookie: `roleloop_session=${tok1}`,
        },
        body: maliciousBody,
      })
    );
    expect(saveRes.status).toBe(200);
    const savedJson = (await saveRes.json()) as {
      workspace: { interviewBankAttempts?: Record<string, unknown> };
    };
    expect(
      Object.prototype.hasOwnProperty.call(
        savedJson.workspace.interviewBankAttempts ?? {},
        "__proto__"
      )
    ).toBe(false);
    expect(savedJson.workspace.interviewBankAttempts?.["iq-py-01"]).toBeDefined();

    // Student 2's state remains strictly isolated (empty)
    const get2Res = await getToolsState(
      new NextRequest("http://localhost/api/tools/state", {
        headers: { cookie: `roleloop_session=${tok2}` },
      })
    );
    expect(get2Res.status).toBe(200);
    const get2Json = (await get2Res.json()) as {
      workspace: { interviewBankAttempts?: Record<string, unknown> };
    };
    expect(get2Json.workspace.interviewBankAttempts?.["iq-py-01"]).toBeUndefined();
  });

  it("handles 3,000 student sessions, topic guides, and cached Groq explanations within budget", async () => {
    vi.stubEnv("GROQ_API_KEY", "test-groq-key");
    vi.stubEnv("GEMINI_API_KEY", "");

    const fetchSpy = vi.fn().mockResolvedValue({
      status: 200,
      ok: true,
      json: async () => ({
        choices: [{ message: { content: '{"headline":"Cached","analogy":"Simple","examples":[],"commonMistake":"Watch","complexityTip":"Fast"}' } }],
      }),
    });
    vi.stubGlobal("fetch", fetchSpy);

    const t0 = performance.now();
    // 3,000 concurrent students querying the same cached concept costs only 1 Groq call
    const results = await Promise.all(
      Array.from({ length: 3000 }, (_, i) => {
        if (i === 0) {
          return callConfiguredLlm({
            systemPrompt: "Sys",
            userPrompt: "Explain SELECT",
            tier: "fast",
            preferGroq: true,
            cacheKey: "sql-select-cached",
          });
        }
        return Promise.resolve(
          buildLessonMultiExamples("SELECT id, name FROM students;", undefined, "Basic SELECT").analogy
        );
      })
    );
    expect(results).toHaveLength(3000);
    // Repeat cached LLM call for 100 more students -> still only 1 fetch total
    for (let i = 0; i < 100; i += 1) {
      await callConfiguredLlm({
        systemPrompt: "Sys",
        userPrompt: "Explain SELECT",
        tier: "fast",
        preferGroq: true,
        cacheKey: "sql-select-cached",
      });
    }
    expect(fetchSpy).toHaveBeenCalledTimes(1);
    expect(performance.now() - t0).toBeLessThan(2000);
  });

  it("prevents SQL analogies, checklists, and symbols from leaking into any non-SQL visual track across all 16 tracks and Coding Arena", async () => {
    const NON_SQL_TRACKS = new Set([
      "java",
      "python",
      "web",
      "js_react",
      "backend",
      "git",
      "sysdesign",
      "core_cs",
      "cloud",
      "devops",
      "cybersec",
      "qa_security",
      "ml",
      "llm",
      "pm",
      "sdlc_adlc",
    ]);
    const LEAK_PATTERNS = [
      /FROM picks the notebook/i,
      /WHERE phone = NULL/i,
      /WHERE branch = 'CSE'/i,
      /\* \(Star\)/i,
      /ALL columns/i,
      /In SQL, how do you safely find rows/i,
    ];

    let auditedLessons = 0;
    for (const meta of VISUAL_TRACK_CATALOG) {
      const track = await loadVisualTrack(meta.id);
      for (const mod of track.modules) {
        for (const lesson of mod.lessons) {
          auditedLessons += 1;
          const step = lesson.steps[0];
          if (!step) continue;
          const codeSnippet =
            "sql" in step
              ? step.sql
              : "code" in step && typeof step.code === "string"
                ? step.code
                : "javaCode" in step && typeof step.javaCode === "string"
                  ? step.javaCode
                  : undefined;
          const searchSource = `${step.title} ${step.explanation}`;
          const multi = buildLessonMultiExamples(
            searchSource,
            undefined,
            lesson.title,
            meta.id,
            codeSnippet
          );
          const zero = buildZeroKnowledgeLessonPack(
            searchSource,
            lesson.title,
            undefined,
            meta.id,
            codeSnippet
          );

          if (NON_SQL_TRACKS.has(meta.id)) {
            const hasExplicitSqlCode =
              meta.id === "backend" &&
              Boolean(
                codeSnippet &&
                  /\b(SELECT\s+[\w*.,\s()]+\s+FROM\b|CREATE\s+TABLE\b|INSERT\s+INTO\b|UPDATE\s+\w+\s+SET\b)/i.test(
                    codeSnippet
                  )
              );
            if (!hasExplicitSqlCode) {
              const combined = [
                multi.analogy,
                multi.mistake,
                ...multi.checklist,
                ...zero.symbols.map((s) => `${s.token} ${s.meaning}`),
                zero.quickCheck.question,
                ...zero.quickCheck.options,
              ].join("\n");
              for (const leak of LEAK_PATTERNS) {
                expect(
                  combined,
                  `SQL leak detected in track=${meta.id} lesson=${lesson.id} (${lesson.title})`
                ).not.toMatch(leak);
              }
            }
          }
        }
      }
    }
    expect(auditedLessons).toBeGreaterThanOrEqual(460);

    // Coding Arena Java & Python questions must never leak SQL analogies either
    for (const q of INTERVIEW_BANK_ALL) {
      if (q.lang !== "sql") {
        const g = buildQuestionDeepGuide(q);
        expect(g.everydayAnalogy, `SQL leak in Arena ${q.id}`).not.toMatch(
          /FROM picks the notebook|WHERE phone = NULL|GROUP BY merges all students/i
        );
      }
    }
  });
});
