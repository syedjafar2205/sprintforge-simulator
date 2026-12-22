import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PUT as putAiKey } from "../../src/app/api/ai-key/route";
import { POST as postAiArchitect } from "../../src/app/api/ai-architect/route";
import {
  ARCHITECT_FOLLOWUP_CHIPS,
  ARCHITECT_TIER_CONFIGS,
  buildArchitectGroundingContext,
  buildArchitectSystemPrompt,
  buildDeterministicProjectArchitectFallback,
  classifyStudioIntent,
  parseArchitectBlueprint,
} from "../../src/domain/ai-architect";
import { signSessionToken } from "../../src/domain/security";
import { clearLlmCache, streamConfiguredLlmDetailed } from "../../src/lib/llm-client";
import { registerStudent, resetStoreForTests } from "../../src/repositories/store";
import { resetWorkflowStoreForTests } from "../../src/repositories/workflow-store";

function createStudent(email: string, name: string, pro: boolean) {
  const created = registerStudent({
    name,
    email,
    institutionCode: "OPEN-COHORT",
    password: "Password99!",
    githubUsername: email.split("@")[0].replace(/[^a-z0-9]/gi, "_"),
  });
  if (pro) {
    created.user.planTier = "pro";
    created.user.proExpiresAt = new Date(Date.now() + 30 * 86_400_000).toISOString();
  } else {
    created.user.planTier = "free_trial";
    created.user.trialStartedAt = new Date().toISOString();
    created.user.trialEndsAt = new Date(Date.now() + 5 * 86_400_000).toISOString();
  }
  const token = signSessionToken({
    id: created.user.id,
    type: "student",
    planState: pro ? "pro" : "free",
  });
  return { user: created.user, cookie: `roleloop_session=${token}` };
}

function makeSseResponse(chunks: string[]) {
  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      for (const chunk of chunks) {
        controller.enqueue(encoder.encode(chunk));
      }
      controller.close();
    },
  });
  return new Response(stream, {
    status: 200,
    headers: { "Content-Type": "text/event-stream" },
  });
}

async function readAllSseEvents(res: Response): Promise<Array<Record<string, unknown>>> {
  const text = await res.text();
  return text
    .split("\n\n")
    .map((block) => block.trim())
    .filter(Boolean)
    .map((block) => block.split("\n").find((l) => l.startsWith("data:")))
    .filter((line): line is string => Boolean(line))
    .map((line) => JSON.parse(line.slice(5).trim()) as Record<string, unknown>);
}

describe("RoleLoop AI Studio — Strict BYOK Gate, Zero Shared Keys & High Accuracy", () => {
  beforeEach(() => {
    clearLlmCache();
    resetStoreForTests();
    resetWorkflowStoreForTests();
  });

  afterEach(() => {
    clearLlmCache();
    resetStoreForTests();
    resetWorkflowStoreForTests();
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it("parses all 8 Blueprint Artifact sections, extracts code files, skips directory trees, and sanitizes script tags", () => {
    const md = `
## Overview & Ideas
Build a clean ride-sharing backend. <script>alert("xss")</script>

## Architecture Flow
\`\`\`text
[Client] -> [API] -> [PostgreSQL]
\`\`\`

## Database Schema & Indexes
\`\`\`sql -- db/001_rides.sql
CREATE TABLE rides (id TEXT PRIMARY KEY);
\`\`\`

## API Endpoints & Validation
- POST /api/rides -> 201 Created

## Design & Folder Structure
\`\`\`text
app/
├── src/
│   └── route.ts
└── db/
\`\`\`

## Step-by-Step Build Plan
1. Day 1: DB schema

## Edge Cases & Security Checklist
- [ ] Idempotency key guard

## Starter Code
\`\`\`ts // src/app/api/rides/route.ts
export function ok() { return true; }
\`\`\`
`;

    const parsed = parseArchitectBlueprint(md);
    expect(parsed.sectionCount).toBe(8);
    expect(parsed.hasStructuredBlueprint).toBe(true);
    expect(parsed.sections.overview).toContain("[script removed]");
    expect(parsed.sections.overview).not.toContain("<script>");
    expect(parsed.sections.databaseSchema).toContain("CREATE TABLE rides");
    expect(parsed.sections.apiEndpoints).toContain("POST /api/rides");
    expect(parsed.sections.buildPlan).toContain("Day 1");
    expect(parsed.sections.edgeCasesSecurity).toContain("Idempotency");
    expect(parsed.codeFiles.some((f) => f.code.includes("├──"))).toBe(false);
    expect(parsed.codeFiles.some((f) => f.filename === "db/001_rides.sql")).toBe(true);
    expect(parsed.codeFiles.some((f) => f.filename === "src/app/api/rides/route.ts")).toBe(true);
  });

  it("grounds prompts against projects-100.ts and roles.ts with strict cross-consistency rules", () => {
    const g1 = buildArchitectGroundingContext({
      prompt: "Audit my Project #1 architecture for concurrency & edge cases",
      attachedRoleId: "backend",
    });
    expect(g1.matchedProject?.projectNumber).toBe(1);
    expect(g1.matchedRole?.id).toBe("backend");
    expect(g1.contextSummary).toContain("Project #1");

    const sysPrompt = buildArchitectSystemPrompt("architecture", g1);
    expect(sysPrompt).toContain("DIRECT ANSWER & HONEST TRADEOFFS FIRST");
    expect(sysPrompt).toContain("VERIFICATION COMMANDS AT THE END");
    expect(sysPrompt).toContain("CROSS-CHECK CONSISTENCY");
    expect(sysPrompt).toContain("PostgreSQL 16+");
    expect(sysPrompt).toContain("Accuracy & Consistency Check");

    const g2 = buildArchitectGroundingContext({
      prompt: "Explain DocuTruth RAG citation rules",
    });
    expect(g2.matchedProject?.projectNumber).toBe(3);

    const fallback = buildDeterministicProjectArchitectFallback({
      prompt: "Design a payment ledger",
      mode: "architecture",
      grounding: g1,
    });
    const parsed = parseArchitectBlueprint(fallback);
    expect(parsed.sectionCount).toBe(8);
    expect(parsed.codeFiles.length).toBeGreaterThanOrEqual(2);
  });

  it("returns 401 for unauthenticated callers on POST /api/ai-architect", async () => {
    const res = await postAiArchitect(
      new NextRequest("http://localhost/api/ai-architect", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: "Design an e-commerce app" }),
      })
    );
    expect(res.status).toBe(401);
  });

  it("blocks Free AND Pro users without a personal API key with HTTP 403 and NEVER touches shared server keys", async () => {
    vi.stubEnv("GROQ_API_KEYS", "gsk_SERVER_SHARED_SHOULD_NOT_BE_CALLED");
    vi.stubEnv("GEMINI_API_KEYS", "AIzaSERVER_SHARED_SHOULD_NOT_BE_CALLED");

    const fetchSpy = vi.fn();
    vi.stubGlobal("fetch", fetchSpy);

    const freeStudent = createStudent("free_locked@test.in", "Free Locked", false);
    const proStudent = createStudent("pro_locked@test.in", "Pro Locked", true);

    for (const student of [freeStudent, proStudent]) {
      const res = await postAiArchitect(
        new NextRequest("http://localhost/api/ai-architect", {
          method: "POST",
          headers: { "Content-Type": "application/json", cookie: student.cookie },
          body: JSON.stringify({
            message: "Design Project #1 architecture",
            mode: "architecture",
            tier: "architect",
          }),
        })
      );
      expect(res.status).toBe(403);
      const json = (await res.json()) as { code?: string; error?: string };
      expect(json.code).toBe("api_key_required");
    }

    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("streams with personal Groq key using openai/gpt-oss-120b, temp 0.15, max_tokens 6000, and NO shared pool", async () => {
    vi.stubEnv("GROQ_API_KEY", "gsk_SERVER_SHARED_KEY_UNUSED");
    const student = createStudent("byok_groq@test.in", "BYOK Groq", false);
    const personalKey = "gsk_PERSONAL_STUDENT_STUDIO_KEY_9988";

    const putRes = await putAiKey(
      new NextRequest("http://localhost/api/ai-key", {
        method: "PUT",
        headers: { "Content-Type": "application/json", cookie: student.cookie },
        body: JSON.stringify({ provider: "groq", apiKey: personalKey, testKey: false }),
      })
    );
    expect(putRes.status).toBe(200);

    const fetchSpy = vi.fn().mockImplementation(async (url: string, init?: RequestInit) => {
      const parsedBody = JSON.parse(String(init?.body ?? "{}")) as Record<string, unknown>;
      expect(url).toContain("api.groq.com");
      expect(init?.headers && (init.headers as Record<string, string>).Authorization).toBe(
        `Bearer ${personalKey}`
      );
      expect(parsedBody.model).toBe("openai/gpt-oss-120b");
      expect(parsedBody.max_tokens).toBe(6000);
      expect(parsedBody.temperature).toBe(0.15);
      expect(parsedBody.stream).toBe(true);
      expect(parsedBody.response_format).toBeUndefined();

      return makeSseResponse([
        `data: ${JSON.stringify({ choices: [{ delta: { content: "## Overview & Ideas\n" } }] })}\n\n`,
        `data: ${JSON.stringify({ choices: [{ delta: { content: "Live BYOK response!" } }] })}\n\n`,
        "data: [DONE]\n\n",
      ]);
    });
    vi.stubGlobal("fetch", fetchSpy);

    const res = await postAiArchitect(
      new NextRequest("http://localhost/api/ai-architect", {
        method: "POST",
        headers: { "Content-Type": "application/json", cookie: student.cookie },
        body: JSON.stringify({
          message: "Design a habit tracker SaaS",
          mode: "architecture",
          tier: "architect",
        }),
      })
    );
    expect(res.status).toBe(200);

    const events = await readAllSseEvents(res);
    const done = events.find((e) => e.type === "done");
    const combinedText = events
      .filter((e) => e.type === "delta" && typeof e.text === "string")
      .map((e) => String(e.text))
      .join("");

    expect(fetchSpy).toHaveBeenCalledTimes(1);
    expect(done?.aiSource).toBe("personal_key");
    expect(done?.provider).toBe("groq");
    expect(done?.canUseSharedHybrid).toBe(false);
    expect(done?.model).toBe("openai/gpt-oss-120b");
    expect(combinedText).toContain("Live BYOK response!");
  });

  it("streams personal Gemini key using native systemInstruction and gemini-3.8-flash SSE", async () => {
    const student = createStudent("byok_gemini@test.in", "BYOK Gemini", false);
    const personalKey = "AIzaPERSONAL_STUDENT_GEMINI_KEY_1122";

    await putAiKey(
      new NextRequest("http://localhost/api/ai-key", {
        method: "PUT",
        headers: { "Content-Type": "application/json", cookie: student.cookie },
        body: JSON.stringify({ provider: "gemini", apiKey: personalKey, testKey: false }),
      })
    );

    const fetchSpy = vi.fn().mockImplementation(async (url: string, init?: RequestInit) => {
      const body = JSON.parse(String(init?.body ?? "{}")) as {
        systemInstruction?: { parts?: Array<{ text?: string }> };
        generationConfig?: { maxOutputTokens?: number; temperature?: number };
      };
      expect(url).toContain("generativelanguage.googleapis.com");
      expect(url).toContain("gemini-3.8-flash:streamGenerateContent?alt=sse");
      expect(body.systemInstruction?.parts?.[0]?.text).toContain("CROSS-CHECK CONSISTENCY");
      expect(body.generationConfig?.maxOutputTokens).toBe(6000);
      expect(body.generationConfig?.temperature).toBe(0.15);

      return makeSseResponse([
        `data: ${JSON.stringify({ candidates: [{ content: { parts: [{ text: "## Overview & Ideas\nGemini accurate!" }] } }] })}\n\n`,
      ]);
    });
    vi.stubGlobal("fetch", fetchSpy);

    const res = await postAiArchitect(
      new NextRequest("http://localhost/api/ai-architect", {
        method: "POST",
        headers: { "Content-Type": "application/json", cookie: student.cookie },
        body: JSON.stringify({
          message: "Design a ride booking backend",
          mode: "architecture",
          tier: "architect",
        }),
      })
    );
    expect(res.status).toBe(200);
    const events = await readAllSseEvents(res);
    expect(events.find((e) => e.type === "done")?.provider).toBe("gemini");
  });

  it("emits an SSE error (NO offline fallback, NO shared pool) when a saved personal key is rejected", async () => {
    vi.stubEnv("GROQ_API_KEYS", "gsk_SERVER_SHARED_UNUSED");
    const student = createStudent("byok_revoked@test.in", "BYOK Revoked", true);

    await putAiKey(
      new NextRequest("http://localhost/api/ai-key", {
        method: "PUT",
        headers: { "Content-Type": "application/json", cookie: student.cookie },
        body: JSON.stringify({ provider: "groq", apiKey: "gsk_REVOKED_KEY_123456", testKey: false }),
      })
    );

    const fetchSpy = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ error: { message: "Invalid API Key" } }), {
        status: 401,
        headers: { "Content-Type": "application/json" },
      })
    );
    vi.stubGlobal("fetch", fetchSpy);

    const res = await postAiArchitect(
      new NextRequest("http://localhost/api/ai-architect", {
        method: "POST",
        headers: { "Content-Type": "application/json", cookie: student.cookie },
        body: JSON.stringify({
          message: "Design a payment API",
          mode: "architecture",
          tier: "architect",
        }),
      })
    );
    expect(res.status).toBe(200);
    expect(fetchSpy).toHaveBeenCalledTimes(1); // NEVER retried with shared pool

    const events = await readAllSseEvents(res);
    const errEvent = events.find((e) => e.type === "error");
    const deltas = events.filter((e) => e.type === "delta");
    expect(errEvent?.code).toBe("invalid_key");
    expect(deltas.length).toBe(0);
  });

  it("falls back to next active model and /models discovery when Groq returns HTTP 404 for retired model IDs", async () => {
    const student = createStudent("groq_404_fallback@test.in", "Groq 404", false);
    let callCount = 0;
    vi.stubGlobal(
      "fetch",
      vi.fn().mockImplementation(async (url: string) => {
        callCount += 1;
        if (String(url).endsWith("/models")) {
          return new Response(
            JSON.stringify({ data: [{ id: "openai/gpt-oss-120b" }, { id: "whisper-large-v3" }] }),
            { status: 200, headers: { "Content-Type": "application/json" } }
          );
        }
        return new Response(
          JSON.stringify({ error: { message: "The model does not exist" } }),
          { status: 404, headers: { "Content-Type": "application/json" } }
        );
      })
    );

    const res = await putAiKey(
      new NextRequest("http://localhost/api/ai-key", {
        method: "PUT",
        headers: { "Content-Type": "application/json", cookie: student.cookie },
        body: JSON.stringify({
          provider: "groq",
          apiKey: "gsk_ACTIVE_KEY_WITH_404_MODEL_FALLBACK",
          testKey: true,
        }),
      })
    );
    expect(res.status).toBe(200);
    expect(callCount).toBeGreaterThanOrEqual(2);
    const json = (await res.json()) as { ok?: boolean; configured?: boolean };
    expect(json.ok).toBe(true);
    expect(json.configured).toBe(true);
  });

  it("rejects spoofed 200 OK empty payloads during live key verification on PUT /api/ai-key", async () => {
    const student = createStudent("spoof_key@test.in", "Spoof Key", false);
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify({}), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        })
      )
    );

    const res = await putAiKey(
      new NextRequest("http://localhost/api/ai-key", {
        method: "PUT",
        headers: { "Content-Type": "application/json", cookie: student.cookie },
        body: JSON.stringify({
          provider: "gemini",
          apiKey: "AIzaSPOOFED_KEY_VALUE_12345",
          testKey: true,
        }),
      })
    );
    expect(res.status).toBe(400);
    const json = (await res.json()) as { ok?: boolean; code?: string };
    expect(json.ok).toBe(false);
    expect(json.code).toBe("invalid_key");
  });

  it("falls back cleanly to non-streaming call when SSE stream emits empty chunks", async () => {
    const fetchSpy = vi
      .fn()
      .mockResolvedValueOnce(makeSseResponse(["data: [DONE]\n\n"]))
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ choices: [{ message: { content: "Fallback non-stream ok" } }] }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        )
      );
    vi.stubGlobal("fetch", fetchSpy);

    const chunks: string[] = [];
    const result = await streamConfiguredLlmDetailed(
      {
        systemPrompt: "sys",
        userPrompt: "usr",
        tier: "architect",
        userOverride: { provider: "groq", apiKey: "gsk_FALLBACK_TEST_KEY" },
        allowSharedCloudPool: false,
      },
      { onDelta: (c) => chunks.push(c) }
    );

    expect(result.text).toBe("Fallback non-stream ok");
    expect(result.aiSource).toBe("personal_key");
    expect(chunks.join("")).toBe("Fallback non-stream ok");
  });

  it("configures all 5 ArchitectTier modes with Eco prompt strictly shorter than Architect", () => {
    const grounding = buildArchitectGroundingContext({ prompt: "Design an e-commerce app" });
    const fullPrompt = buildArchitectSystemPrompt("architecture", grounding, "architect");
    const ecoPrompt = buildArchitectSystemPrompt("architecture", grounding, "eco");
    const oneShotPrompt = buildArchitectSystemPrompt("architecture", grounding, "oneshot");
    const codeOnlyPrompt = buildArchitectSystemPrompt("architecture", grounding, "code_only");

    expect(Object.keys(ARCHITECT_TIER_CONFIGS)).toEqual([
      "architect",
      "eco",
      "oneshot",
      "code_only",
      "fast",
    ]);
    expect(ecoPrompt.length).toBeLessThan(fullPrompt.length * 0.5);
    expect(ARCHITECT_TIER_CONFIGS.eco.maxTokens).toBe(1400);
    expect(ARCHITECT_TIER_CONFIGS.eco.historyTurns).toBe(2);
    expect(ARCHITECT_TIER_CONFIGS.oneshot.historyTurns).toBe(1);
    expect(ARCHITECT_TIER_CONFIGS.code_only.temperature).toBe(0.1);
    expect(oneShotPrompt).toContain("One-Shot Pack");
    expect(codeOnlyPrompt).toContain("Code & Schema Only");
  });

  it("automatically fails over from Gemini 429 to NVIDIA NIM inside the student's own Key Ring (never shared server pool)", async () => {
    vi.stubEnv("GROQ_API_KEYS", "gsk_SERVER_SHARED_MUST_NEVER_BE_USED");
    const student = createStudent("failover_ring@test.in", "Failover Ring", false);

    await putAiKey(
      new NextRequest("http://localhost/api/ai-key", {
        method: "PUT",
        headers: { "Content-Type": "application/json", cookie: student.cookie },
        body: JSON.stringify({ provider: "gemini", apiKey: "AIzaSTUDENT_GEMINI_429_KEY", testKey: false }),
      })
    );
    await putAiKey(
      new NextRequest("http://localhost/api/ai-key", {
        method: "PUT",
        headers: { "Content-Type": "application/json", cookie: student.cookie },
        body: JSON.stringify({ provider: "nvidia", apiKey: "nvapi-STUDENT_NVIDIA_BACKUP_KEY", testKey: false }),
      })
    );

    const fetchSpy = vi.fn().mockImplementation(async (url: string) => {
      if (String(url).includes("generativelanguage.googleapis.com")) {
        return new Response(JSON.stringify({ error: { message: "Quota exceeded" } }), {
          status: 429,
          headers: { "Content-Type": "application/json" },
        });
      }
      if (String(url).includes("integrate.api.nvidia.com")) {
        return makeSseResponse([
          `data: ${JSON.stringify({ choices: [{ delta: { content: "## Overview & Ideas\nServed by NVIDIA NIM backup!" } }] })}\n\n`,
          "data: [DONE]\n\n",
        ]);
      }
      throw new Error(`Unexpected endpoint called: ${url}`);
    });
    vi.stubGlobal("fetch", fetchSpy);

    const res = await postAiArchitect(
      new NextRequest("http://localhost/api/ai-architect", {
        method: "POST",
        headers: { "Content-Type": "application/json", cookie: student.cookie },
        body: JSON.stringify({
          message: "Design a habit tracker",
          mode: "architecture",
          tier: "eco",
        }),
      })
    );
    expect(res.status).toBe(200);
    const events = await readAllSseEvents(res);
    const done = events.find((e) => e.type === "done");
    const failoverMeta = events.find((e) => e.type === "meta" && e.failoverFrom === "gemini");
    const combinedText = events
      .filter((e) => e.type === "delta" && typeof e.text === "string")
      .map((e) => String(e.text))
      .join("");

    expect(failoverMeta?.provider).toBe("nvidia");
    expect(done?.aiSource).toBe("personal_key");
    expect(done?.provider).toBe("nvidia");
    expect(done?.failoverFrom).toBe("gemini");
    expect(combinedText).toContain("Served by NVIDIA NIM backup!");
  });

  it("uses adaptive Fast Chat format vs Decision Matrix 8-section prompt and fails over same-provider Gemini #1 -> Gemini #2", async () => {
    const g = buildArchitectGroundingContext({ prompt: "Why use composite index?" });
    const fastPrompt = buildArchitectSystemPrompt("architecture", g, "fast");
    expect(fastPrompt).toContain("Direct Answer");
    expect(fastPrompt).toContain("Why / Tradeoff Table");
    expect(fastPrompt).toContain("Exact Code Fix");
    expect(fastPrompt).toContain("Quick Verify Step");
    expect(fastPrompt).not.toContain("## Design & Folder Structure");

    const archPrompt = buildArchitectSystemPrompt("architecture", g, "architect");
    expect(archPrompt).toContain("Decision Table");
    expect(archPrompt).toContain("REST Endpoints Table");
    expect(archPrompt).toContain("Copy-Paste Verification Checklist");
    expect(ARCHITECT_FOLLOWUP_CHIPS).toContain("Try to Break This Design (Failure Modes)");
    expect(ARCHITECT_FOLLOWUP_CHIPS).toContain("Cross-Check SQL vs API & Fix Mismatches");

    // Save 2 distinct Gemini keys -> Gemini #1 returns 429 -> seamlessly fails over to Gemini #2!
    const student = createStudent("sameprov@test.in", "Same Provider", false);
    const put1 = await putAiKey(
      new NextRequest("http://localhost/api/ai-key", {
        method: "PUT",
        headers: { "Content-Type": "application/json", cookie: student.cookie },
        body: JSON.stringify({
          provider: "gemini",
          apiKey: "AIzaSAMEPROV_GEMINI_FIRST_11111",
          label: "Gemini #1",
          testKey: false,
        }),
      })
    );
    const j1 = (await put1.json()) as { savedCredentialId: string };
    await putAiKey(
      new NextRequest("http://localhost/api/ai-key", {
        method: "PUT",
        headers: { "Content-Type": "application/json", cookie: student.cookie },
        body: JSON.stringify({
          provider: "gemini",
          apiKey: "AIzaSAMEPROV_GEMINI_SECOND_2222",
          label: "Gemini #2",
          testKey: false,
        }),
      })
    );

    const fetchSpy = vi.fn().mockImplementation(async (url: string) => {
      if (String(url).includes("AIzaSAMEPROV_GEMINI_FIRST_11111")) {
        return new Response(JSON.stringify({ error: { message: "Rate limit" } }), {
          status: 429,
          headers: { "Content-Type": "application/json", "retry-after": "60" },
        });
      }
      return makeSseResponse([
        `data: ${JSON.stringify({ candidates: [{ content: { parts: [{ text: "## Direct Answer\nServed by Gemini #2!" }] } }], usageMetadata: { totalTokenCount: 120 } })}\n\n`,
      ]);
    });
    vi.stubGlobal("fetch", fetchSpy);

    const res = await postAiArchitect(
      new NextRequest("http://localhost/api/ai-architect", {
        method: "POST",
        headers: { "Content-Type": "application/json", cookie: student.cookie },
        body: JSON.stringify({
          message: "Quick index explanation",
          mode: "architecture",
          tier: "fast",
        }),
      })
    );
    expect(res.status).toBe(200);
    const events = await readAllSseEvents(res);
    const done = events.find((e) => e.type === "done") as {
      provider?: string;
      failoverFrom?: string;
      failoverFromLabel?: string;
      keyLabel?: string;
      quota?: { remainingPct: number; trackingMode: string };
    };
    const combinedText = events
      .filter((e) => e.type === "delta" && typeof e.text === "string")
      .map((e) => String(e.text))
      .join("");

    expect(done?.provider).toBe("gemini");
    expect(done?.quota?.trackingMode).toBe("observed_daily");
    expect(combinedText).toContain("Served by Gemini #2!");
    expect(j1.savedCredentialId).toBeTruthy();
  });

  it("classifies all 5 adaptive intents accurately and never forces blueprints onto greetings, concepts, or vague builds", () => {
    const g = buildArchitectGroundingContext({ prompt: "general" });

    // Mode 5: Casual / Meta / Greeting
    expect(classifyStudioIntent({ message: "Hi", mode: "architecture", tier: "eco" })).toBe("greeting");
    expect(classifyStudioIntent({ message: "Who are you?", tier: "architect" })).toBe("greeting");
    expect(classifyStudioIntent({ message: "What can you do?" })).toBe("greeting");
    const greetingPrompt = buildArchitectSystemPrompt("architecture", g, "eco", "greeting");
    expect(greetingPrompt).toContain("1–3 short sentences");
    expect(greetingPrompt).toContain("STRICTLY DO NOT output headings");

    // Mode 1: Direct Question / Concept Explanation
    expect(classifyStudioIntent({ message: "What is Java?", mode: "architecture", tier: "eco" })).toBe("concept");
    expect(classifyStudioIntent({ message: "Explain REST vs GraphQL", mode: "schema_api", tier: "architect" })).toBe("concept");
    expect(classifyStudioIntent({ message: "How does JWT work?" })).toBe("concept");
    const conceptPrompt = buildArchitectSystemPrompt("architecture", g, "eco", "concept");
    expect(conceptPrompt).toContain("STRICTLY DO NOT output: design documents");
    expect(conceptPrompt).not.toContain("## Database Schema & Indexes");

    // Mode 2: Open-Ended Build Request (missing details)
    expect(classifyStudioIntent({ message: "Create me a website", mode: "architecture", tier: "eco" })).toBe("open_build");
    expect(classifyStudioIntent({ message: "Build an app" })).toBe("open_build");
    expect(classifyStudioIntent({ message: "Make a backend" })).toBe("open_build");
    expect(classifyStudioIntent({ message: "I want a SaaS product" })).toBe("open_build");
    const openBuildPrompt = buildArchitectSystemPrompt("architecture", g, "eco", "open_build");
    expect(openBuildPrompt).toContain("3–5 short, focused clarifying questions");
    expect(openBuildPrompt).toContain("STRICTLY DO NOT dump a full design doc");

    // Mode 3: Multi-turn follow-up after clarifying questions -> Full A-to-Z blueprint!
    const followUpIntent = classifyStudioIntent({
      message: "An e-commerce site for handmade shoes using Next.js and PostgreSQL",
      history: [
        { role: "user", content: "Create me a website" },
        {
          role: "assistant",
          content:
            "I can help design and build that step by step! Quick questions:\n1. What type of site?\n2. Preferred tech stack?\n3. Do you need a database?",
        },
      ],
      mode: "architecture",
      tier: "eco",
    });
    expect(followUpIntent).toBe("blueprint");
    expect(
      classifyStudioIntent({ message: "Audit my Project #1 architecture", mode: "build_code", tier: "eco" })
    ).toBe("blueprint");
    expect(
      classifyStudioIntent({ message: "Design a complete end-to-end E-Commerce backend & database schema" })
    ).toBe("blueprint");

    // Mode 4: Formal Learning Lesson / Curriculum Module Request
    expect(
      classifyStudioIntent({ message: "Teach me Binary Search Trees", mode: "architecture", tier: "eco" })
    ).toBe("lesson");
    expect(
      classifyStudioIntent({ message: "Lesson on SQL Indexing", tier: "architect" })
    ).toBe("lesson");
    const lessonPrompt = buildArchitectSystemPrompt("architecture", g, "eco", "lesson");
    expect(lessonPrompt).toContain("Cambridge CS rigor");
    expect(lessonPrompt).toContain("Topic & Scope");
    expect(lessonPrompt).toContain("Common Mistakes & Edge Cases");
    expect(lessonPrompt).toContain("Quick Check / Mini Exercise");
    expect(lessonPrompt).toContain("MANDATORY SILENT SELF-AUDIT");

    // Mode 5: Specific Coding / Debugging / Refactor Task
    expect(
      classifyStudioIntent({ message: "Fix this TypeError: Cannot read properties of undefined", tier: "eco" })
    ).toBe("coding_task");
    expect(
      classifyStudioIntent({ message: "Write a login endpoint in Express", tier: "architect" })
    ).toBe("coding_task");
    expect(
      classifyStudioIntent({ message: "Optimize this SQL query", tier: "eco" })
    ).toBe("coding_task");
    const codingPrompt = buildArchitectSystemPrompt("build_code", g, "eco", "coding_task");
    expect(codingPrompt).toContain("Return the exact, clean, complete, working fix/code");
    expect(codingPrompt).toContain("STRICTLY DO NOT include unrelated design documents");

    // Greeting with concrete build details stays blueprint, not greeting
    expect(
      classifyStudioIntent({
        message: "Hi, build me an e-commerce backend with Next.js and PostgreSQL",
        tier: "eco",
      })
    ).toBe("blueprint");
  });
});
