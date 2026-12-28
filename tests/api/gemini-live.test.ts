import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST as postLiveSession } from "../../src/app/api/camera/live-session/route";
import { POST as postLiveTurns } from "../../src/app/api/camera/live-turns/route";
import { signSessionToken } from "../../src/domain/security";
import {
  buildLiveTurnsFromTranscriptEvents,
  mergeLiveTurnsAndFeedback,
} from "../../src/lib/gemini-live-client";
import * as personalAiKey from "../../src/lib/personal-ai-key";
import {
  listTurnsByNonce,
  resetCameraStoreForTests,
} from "../../src/repositories/camera-store";
import { activateStudentFreeTrial, activateStudentProSubscription, resetStoreForTests, upsertOAuthStudent } from "../../src/repositories/store";

function upgradePro(userId: string, tag: string) {
  activateStudentProSubscription({
    userId,
    razorpayOrderId: `order_${tag}`,
    razorpayPaymentId: `pay_${tag}`,
  });
}

function reqJson(url: string, body: unknown, cookie?: string) {
  const headers: Record<string, string> = { "content-type": "application/json" };
  if (cookie) headers.cookie = cookie;
  return new Request(url, {
    method: "POST",
    headers,
    body: JSON.stringify(body),
  });
}

describe("Gemini Live Voice API & transcript turn builder", () => {
  beforeEach(() => {
    resetStoreForTests();
    resetCameraStoreForTests();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("merges consecutive transcript chunks and pairs Q&A turns accurately", () => {
    const turns = buildLiveTurnsFromTranscriptEvents(
      [
        { source: "model", text: "Hi! Please", timestampSec: 1 },
        { source: "model", text: "introduce yourself.", timestampSec: 3 },
        { source: "user", text: "I am Priya,", timestampSec: 6 },
        { source: "user", text: "CSE final year.", timestampSec: 9 },
        { source: "model", text: "Why did you choose PostgreSQL?", timestampSec: 14 },
        { source: "user", text: "For ACID transactions on orders.", timestampSec: 20 },
      ],
      10
    );
    expect(turns).toHaveLength(2);
    expect(turns[0]?.questionText).toBe("Hi! Please introduce yourself.");
    expect(turns[0]?.answerText).toBe("I am Priya, CSE final year.");
    expect(turns[1]?.questionText).toBe("Why did you choose PostgreSQL?");
    expect(turns[1]?.answerText).toBe("For ACID transactions on orders.");
  });

  it("unions AI-graded feedback turns with partial transcript turns so zero wrong answers are dropped", () => {
    const merged = mergeLiveTurnsAndFeedback(
      [
        {
          turnNumber: 1,
          questionText: "Introduce yourself.",
          answerText: "",
          timestampSec: 0,
          durationSec: 15,
        },
      ],
      [
        {
          turnNumber: 1,
          questionText: "Introduce yourself.",
          answerText: "I am Jafar, final-year CSE student.",
          score: 82,
          mistake: "",
          correctAnswer: "Clear intro with name, branch, skills, and one project.",
          timestampSec: 0,
        },
        {
          turnNumber: 2,
          questionText: "Explain HashMap internals in Java.",
          answerText: "It stores key-value pairs.",
          score: 45,
          mistake: "Missed hashCode, equals, bucket collision handling, and O(1) lookup.",
          correctAnswer:
            "HashMap uses an array of buckets indexed by hashCode, resolves collisions with linked lists or trees, and gives O(1) average lookup.",
          timestampSec: 32,
        },
        {
          turnNumber: 3,
          questionText: "What does a SQL index do?",
          answerText: "It makes table faster.",
          score: 50,
          mistake: "Missed B-tree lookup and write overhead trade-off.",
          correctAnswer:
            "A SQL index uses a B-tree structure to speed up WHERE/JOIN reads without scanning every row, at the cost of extra disk and write overhead.",
          timestampSec: 75,
        },
      ],
      10
    );

    expect(merged).toHaveLength(3);
    expect(merged[0]?.answerText).toBe("I am Jafar, final-year CSE student.");
    expect(merged[0]?.score).toBe(82);
    expect(merged[1]?.questionText).toBe("Explain HashMap internals in Java.");
    expect(merged[1]?.score).toBe(45);
    expect(merged[1]?.correctAnswer).toContain("O(1) average lookup");
    expect(merged[2]?.turnNumber).toBe(3);
    expect(merged[2]?.correctAnswer).toContain("B-tree");
  });

  it("rejects unauthenticated requests and Free students without a personal Gemini key", async () => {
    const unauth = await postLiveSession(
      reqJson("http://localhost/api/camera/live-session", { mode: "tech_interview" })
    );
    expect(unauth.status).toBe(401);

    const student = upsertOAuthStudent({
      provider: "google",
      oauthId: "live-nokey-1",
      email: "nokey_live@vit.ac.in",
      name: "No Key Student",
      emailVerified: true,
    });
    const cookie = `roleloop_session=${signSessionToken({ id: student.id, type: "student" })}`;

    // Active Free trial students are blocked with 403 PRO_REQUIRED
    activateStudentFreeTrial(student.id, "203.0.113.12");
    const freeBlocked = await postLiveSession(
      reqJson("http://localhost/api/camera/live-session", { mode: "tech_interview" }, cookie)
    );
    expect(freeBlocked.status).toBe(403);

    upgradePro(student.id, "live_nokey_1");
    vi.spyOn(personalAiKey, "resolveUserAiAccess").mockResolvedValueOnce({
      tenantId: `student:${student.id}`,
      isPro: true,
      personalKey: null,
      personalKeyRing: [],
    });

    const noKeyRes = await postLiveSession(
      reqJson("http://localhost/api/camera/live-session", { mode: "tech_interview" }, cookie)
    );
    expect(noKeyRes.status).toBe(400);
    const body = (await noKeyRes.json()) as { code?: string };
    expect(body.code).toBe("GEMINI_KEY_REQUIRED");
  });

  it("mints an ephemeral Gemini Live token without exposing the raw API key and saves live turns", async () => {
    const student = upsertOAuthStudent({
      provider: "google",
      oauthId: "live-ok-1",
      email: "ok_live@vit.ac.in",
      name: "Live Student",
      emailVerified: true,
    });
    upgradePro(student.id, "live_ok_1");
    const other = upsertOAuthStudent({
      provider: "google",
      oauthId: "live-other-2",
      email: "other_live@vit.ac.in",
      name: "Other Student",
      emailVerified: true,
    });
    upgradePro(other.id, "live_other_2");
    const cookie = `roleloop_session=${signSessionToken({ id: student.id, type: "student" })}`;
    const otherCookie = `roleloop_session=${signSessionToken({ id: other.id, type: "student" })}`;
    const secretKey = "AIzaSecretTestKey_DO_NOT_LEAK";

    const mockEntry = {
      credentialId: "cred-gem-1",
      provider: "gemini" as const,
      apiKey: secretKey,
      maskedHint: "AIza...LEAK",
      label: "Gemini #1",
      quota: {
        remainingPct: 100,
        trackingMode: "observed_daily" as const,
        status: "healthy" as const,
        requestsUsedToday: 0,
        tokensUsedToday: 0,
        detailLabel: "Healthy",
      },
    };
    vi.spyOn(personalAiKey, "resolveUserAiAccess").mockResolvedValueOnce({
      tenantId: `student:${student.id}`,
      isPro: false,
      personalKey: mockEntry,
      personalKeyRing: [mockEntry],
    });

    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ id: "int_abc123" }), {
          status: 200,
          headers: { "content-type": "application/json" },
        })
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ auth_token: "auth_tokens/ephemeral_xyz" }), {
          status: 200,
          headers: { "content-type": "application/json" },
        })
      );

    const res = await postLiveSession(
      reqJson(
        "http://localhost/api/camera/live-session",
        {
          mode: "tech_interview",
          targetRole: "Java Backend Fresher",
          questionCount: 5,
          focusTopics: ["java", "sql"],
        },
        cookie
      )
    );
    expect(res.status).toBe(200);
    const rawText = await res.text();
    expect(rawText).not.toContain(secretKey);

    const json = JSON.parse(rawText) as {
      ok: boolean;
      nonceId: string;
      sessionNumber: number;
      authToken: string;
      webrtcUrl: string;
    };
    expect(json.ok).toBe(true);
    expect(json.sessionNumber).toBe(1);
    expect(json.authToken).toBe("auth_tokens/ephemeral_xyz");
    expect(json.webrtcUrl).toContain("/v1beta/interactions/int_abc123:webrtc");

    // Verify Gemini create request used v1beta gemini-live-1 with store:false, lowercase thinking_level & distinct Arjun voice
    const createBody = JSON.parse(String(fetchSpy.mock.calls[0]?.[1]?.body)) as {
      model: string;
      store: boolean;
      tools?: Array<{ name?: string; type?: string }>;
      generation_config: {
        thinking_level: string;
        speech_config: Array<{ voice: string; language: string }>;
        audio_config?: { start_of_speech_sensitivity?: string };
      };
    };
    expect(createBody.model).toBe("gemini-live-1");
    expect(createBody.store).toBe(false);
    expect(createBody.generation_config.thinking_level).toBe("minimal");
    expect(createBody.generation_config.speech_config[0]?.voice).toBe("Charon");
    expect(createBody.generation_config.audio_config?.start_of_speech_sensitivity).toBe("low");
    expect(createBody.tools?.[0]?.name).toBe("record_turn_feedback");

    // Cross-user turn injection must be blocked (404)
    const evilSave = await postLiveTurns(
      reqJson(
        "http://localhost/api/camera/live-turns",
        {
          nonceId: json.nonceId,
          turns: [{ turnNumber: 1, questionText: "Hi", answerText: "Hacked", timestampSec: 0, durationSec: 5 }],
        },
        otherCookie
      )
    );
    expect(evilSave.status).toBe(404);

    // Owner saves real live turns cleanly
    const saveRes = await postLiveTurns(
      reqJson(
        "http://localhost/api/camera/live-turns",
        {
          nonceId: json.nonceId,
          turns: [
            { turnNumber: 1, questionText: "Introduce yourself.", answerText: "I am Aarav.", timestampSec: 0, durationSec: 12 },
            {
              turnNumber: 2,
              questionText: "What is HashMap?",
              answerText: "Key-value store.",
              timestampSec: 15,
              durationSec: 10,
              score: 52,
              mistake: "Missed O(1) average lookup and null-key note.",
              correctAnswer: "HashMap stores key-value pairs using hashing for O(1) average lookup and allows one null key.",
            },
          ],
        },
        cookie
      )
    );
    expect(saveRes.status).toBe(200);
    const saved = await listTurnsByNonce(json.nonceId);
    expect(saved).toHaveLength(2);
    expect(saved[1]?.answerText).toBe("Key-value store.");
    expect(saved[1]?.evaluation?.scoreEstimate).toBe(52);
    expect(saved[1]?.evaluation?.modelAnswer30s).toContain("O(1) average lookup");
  });
});
