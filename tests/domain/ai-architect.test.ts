import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PUT as putAiKey } from "../../src/app/api/ai-key/route";
import { POST as postAiArchitect } from "../../src/app/api/ai-architect/route";
import {
  buildArchitectGroundingContext,
  buildDeterministicProjectArchitectFallback,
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

describe("RoleLoop AI Studio — Grounding, Parser & Hybrid SSE Routing", () => {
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
    // Directory tree with ├── └── should NOT appear in runnable codeFiles
    expect(parsed.codeFiles.some((f) => f.code.includes("├──"))).toBe(false);
    expect(parsed.codeFiles.some((f) => f.filename === "db/001_rides.sql")).toBe(true);
    expect(parsed.codeFiles.some((f) => f.filename === "src/app/api/rides/route.ts")).toBe(true);
  });

  it("grounds prompts against projects-100.ts and roles.ts", () => {
    const g1 = buildArchitectGroundingContext({
      prompt: "Audit my Project #1 architecture for concurrency & edge cases",
      attachedRoleId: "backend",
    });
    expect(g1.matchedProject?.projectNumber).toBe(1);
    expect(g1.matchedRole?.id).toBe("backend");
    expect(g1.contextSummary).toContain("Project #1");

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

  it("Free student WITHOUT personal key NEVER calls shared server pool and receives deterministic blueprint", async () => {
    vi.stubEnv("GROQ_API_KEY", "gsk_SERVER_SHARED_SHOULD_NOT_BE_CALLED");
    vi.stubEnv("GEMINI_API_KEY", "AIzaSERVER_SHARED_SHOULD_NOT_BE_CALLED");

    const fetchSpy = vi.fn();
    vi.stubGlobal("fetch", fetchSpy);

    const freeStudent = createStudent("free_nostudio@test.in", "Free NoKey", false);
    const res = await postAiArchitect(
      new NextRequest("http://localhost/api/ai-architect", {
        method: "POST",
        headers: { "Content-Type": "application/json", cookie: freeStudent.cookie },
        body: JSON.stringify({
          message: "Design Project #1 architecture",
          mode: "architecture",
          tier: "architect",
        }),
      })
    );
    expect(res.status).toBe(200);
    expect(fetchSpy).not.toHaveBeenCalled();

    const events = await readAllSseEvents(res);
    const done = events.find((e) => e.type === "done");
    const combinedText = events
      .filter((e) => e.type === "delta" && typeof e.text === "string")
      .map((e) => String(e.text))
      .join("");

    expect(done?.aiSource).toBe("builtin");
    expect(done?.hasPersonalKey).toBe(false);
    expect(done?.canUseSharedHybrid).toBe(false);
    expect(combinedText).toContain("## Overview & Ideas");
    expect(combinedText).toContain("Offline Mode");
  });

  it("Free student WITH personal Groq key streams using llama-3.3-70b-versatile with NO response_format JSON mode", async () => {
    vi.stubEnv("GROQ_API_KEY", "gsk_SERVER_SHARED_KEY_UNUSED");
    const freeStudent = createStudent("free_byok_studio@test.in", "Free BYOK", false);
    const personalKey = "gsk_PERSONAL_STUDENT_STUDIO_KEY_9988";

    const putRes = await putAiKey(
      new NextRequest("http://localhost/api/ai-key", {
        method: "PUT",
        headers: { "Content-Type": "application/json", cookie: freeStudent.cookie },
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
      expect(parsedBody.model).toBe("llama-3.3-70b-versatile");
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
        headers: { "Content-Type": "application/json", cookie: freeStudent.cookie },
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
    expect(done?.model).toBe("llama-3.3-70b-versatile");
    expect(combinedText).toContain("Live BYOK response!");
  });

  it("Verified Pro student WITHOUT personal key prioritizes Gemini gemini-2.5-flash SSE in architect mode", async () => {
    vi.stubEnv("GEMINI_API_KEYS", "AIzaSHARED_PRO_GEMINI_KEY_1122");
    vi.stubEnv("GROQ_API_KEYS", "gsk_SHARED_PRO_GROQ_KEY_3344");

    const proStudent = createStudent("pro_studio@test.in", "Pro Studio", true);

    const fetchSpy = vi.fn().mockImplementation(async (url: string) => {
      expect(url).toContain("generativelanguage.googleapis.com");
      expect(url).toContain("gemini-2.5-flash:streamGenerateContent?alt=sse");
      return makeSseResponse([
        `data: ${JSON.stringify({ candidates: [{ content: { parts: [{ text: "## Overview & Ideas\nPro Gemini stream!" }] } }] })}\n\n`,
      ]);
    });
    vi.stubGlobal("fetch", fetchSpy);

    const res = await postAiArchitect(
      new NextRequest("http://localhost/api/ai-architect", {
        method: "POST",
        headers: { "Content-Type": "application/json", cookie: proStudent.cookie },
        body: JSON.stringify({
          message: "Design a scalable ride booking system",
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

    expect(done?.aiSource).toBe("cloud_pool");
    expect(done?.provider).toBe("gemini");
    expect(done?.canUseSharedHybrid).toBe(true);
    expect(combinedText).toContain("Pro Gemini stream!");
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
});
