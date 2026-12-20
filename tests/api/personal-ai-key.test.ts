import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  DELETE as deleteAiKey,
  GET as getAiKey,
  PATCH as patchAiKey,
  PUT as putAiKey,
} from "../../src/app/api/ai-key/route";
import { POST as postAiTutor } from "../../src/app/api/ai-tutor/route";
import { POST as postHelpAgent } from "../../src/app/api/help-agent/route";
import { GET as getWorkflowCreds } from "../../src/app/api/workflows/credentials/route";
import { signSessionToken } from "../../src/domain/security";
import { clearLlmCache } from "../../src/lib/llm-client";
import {
  clearAiKeyQuotaStoreForTests,
  getAiKeyQuotaSnapshot,
  recordAiKeyHeadersQuota,
  recordAiKeyObservedUsage,
} from "../../src/lib/ai-key-quota";
import { redactLogValue } from "../../src/lib/logger";
import { registerStudent, resetStoreForTests } from "../../src/repositories/store";
import { resetWorkflowStoreForTests } from "../../src/repositories/workflow-store";

function createTestStudent(email: string, name: string, pro: boolean) {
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

describe("Student BYOK Personal AI Key & Hybrid Pro Cloud Routing", () => {
  beforeEach(() => {
    clearLlmCache();
    clearAiKeyQuotaStoreForTests();
    resetStoreForTests();
    resetWorkflowStoreForTests();
  });

  afterEach(() => {
    clearLlmCache();
    clearAiKeyQuotaStoreForTests();
    resetStoreForTests();
    resetWorkflowStoreForTests();
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it("blocks unauthenticated calls to /api/ai-key", async () => {
    const res = await getAiKey(new NextRequest("http://localhost/api/ai-key"));
    expect(res.status).toBe(401);
  });

  it("allows Free & Pro students to save, mask, update, and delete personal keys with strict tenant isolation", async () => {
    const freeA = createTestStudent("freeA@test.in", "Free A", false);
    const freeB = createTestStudent("freeB@test.in", "Free B", false);

    const secretA = "gsk_TEST_STUDENT_A_SECRET_KEY_1234";
    const secretAUpdated = "AIzaSyTEST_STUDENT_A_GEMINI_KEY_9876";

    const fetchSpy = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        choices: [{ message: { content: "OK" } }],
        candidates: [{ content: { parts: [{ text: "OK" }] } }],
      }),
    });
    vi.stubGlobal("fetch", fetchSpy);

    // Free A saves a Groq key with verification
    const putRes = await putAiKey(
      new NextRequest("http://localhost/api/ai-key", {
        method: "PUT",
        headers: { "Content-Type": "application/json", cookie: freeA.cookie },
        body: JSON.stringify({ provider: "auto", apiKey: secretA, testKey: true }),
      })
    );
    expect(putRes.status).toBe(200);
    const putJson = (await putRes.json()) as {
      ok: boolean;
      configured: boolean;
      provider: string;
      maskedHint: string;
    };
    expect(putJson.ok).toBe(true);
    expect(putJson.configured).toBe(true);
    expect(putJson.provider).toBe("groq");
    expect(putJson.maskedHint).not.toContain(secretA);
    expect(JSON.stringify(putJson)).not.toContain(secretA);

    // GET A returns masked metadata ONLY (no plaintext)
    const getARes = await getAiKey(
      new NextRequest("http://localhost/api/ai-key", {
        headers: { cookie: freeA.cookie },
      })
    );
    const getAJson = (await getARes.json()) as { configured: boolean; provider: string; maskedHint: string };
    expect(getAJson.configured).toBe(true);
    expect(getAJson.provider).toBe("groq");
    expect(JSON.stringify(getAJson)).not.toContain(secretA);

    // Tenant isolation: Free B sees NOT configured
    const getBRes = await getAiKey(
      new NextRequest("http://localhost/api/ai-key", {
        headers: { cookie: freeB.cookie },
      })
    );
    const getBJson = (await getBRes.json()) as { configured: boolean; provider: string | null };
    expect(getBJson.configured).toBe(false);
    expect(getBJson.provider).toBeNull();

    // Workflow credentials route must NOT expose personal chat keys
    const wfCredsRes = await getWorkflowCreds(
      new NextRequest("http://localhost/api/workflows/credentials", {
        headers: { cookie: freeA.cookie },
      })
    );
    if (wfCredsRes.status === 200) {
      const wfCredsJson = (await wfCredsRes.json()) as { credentials: unknown[] };
      expect(wfCredsJson.credentials).toHaveLength(0);
    }

    // Free B deleting cannot delete Free A's key
    await deleteAiKey(
      new NextRequest("http://localhost/api/ai-key", {
        method: "DELETE",
        headers: { cookie: freeB.cookie },
      })
    );
    const stillThere = await getAiKey(
      new NextRequest("http://localhost/api/ai-key", {
        headers: { cookie: freeA.cookie },
      })
    );
    expect(((await stillThere.json()) as { configured: boolean }).configured).toBe(true);

    // Free A adds Gemini key -> Multi-provider Key Ring keeps Groq AND promotes Gemini as primary
    const updateRes = await putAiKey(
      new NextRequest("http://localhost/api/ai-key", {
        method: "PUT",
        headers: { "Content-Type": "application/json", cookie: freeA.cookie },
        body: JSON.stringify({ apiKey: secretAUpdated, testKey: true }),
      })
    );
    const updateJson = (await updateRes.json()) as {
      ok: boolean;
      provider: string;
      maskedHint: string;
      keys?: Array<{ provider: string; isPrimary: boolean }>;
    };
    expect(updateJson.ok).toBe(true);
    expect(updateJson.provider).toBe("gemini");
    expect(updateJson.keys?.length).toBe(2);
    expect(JSON.stringify(updateJson)).not.toContain(secretAUpdated);

    // Free A deletes all keys cleanly
    const delRes = await deleteAiKey(
      new NextRequest("http://localhost/api/ai-key", {
        method: "DELETE",
        headers: { cookie: freeA.cookie },
      })
    );
    expect(delRes.status).toBe(200);
    const afterDel = await getAiKey(
      new NextRequest("http://localhost/api/ai-key", {
        headers: { cookie: freeA.cookie },
      })
    );
    expect(((await afterDel.json()) as { configured: boolean }).configured).toBe(false);
  });

  it("supports NVIDIA NIM (nvapi-) auto-detection, redaction, Key Ring preference & selective provider delete", async () => {
    const student = createTestStudent("keyring@test.in", "Key Ring", false);
    const geminiKey = "AIzaTEST_KEYRING_GEMINI_111111";
    const nvidiaKey = "nvapi-TEST_KEYRING_NVIDIA_222222";
    const groqKey = "gsk_TEST_KEYRING_GROQ_333333";

    expect(redactLogValue(`Error calling with ${nvidiaKey}`)).not.toContain(nvidiaKey);

    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({
          choices: [{ message: { content: "OK" } }],
          candidates: [{ content: { parts: [{ text: "OK" }] } }],
        }),
      })
    );

    // Save Gemini + NVIDIA NIM + Groq simultaneously
    for (const apiKey of [geminiKey, nvidiaKey, groqKey]) {
      const res = await putAiKey(
        new NextRequest("http://localhost/api/ai-key", {
          method: "PUT",
          headers: { "Content-Type": "application/json", cookie: student.cookie },
          body: JSON.stringify({ provider: "auto", apiKey, testKey: true }),
        })
      );
      expect(res.status).toBe(200);
    }

    const metaRes = await getAiKey(
      new NextRequest("http://localhost/api/ai-key", { headers: { cookie: student.cookie } })
    );
    const metaJson = (await metaRes.json()) as {
      configured: boolean;
      provider: string;
      keys: Array<{ provider: string; isPrimary: boolean; maskedHint: string }>;
    };
    expect(metaJson.configured).toBe(true);
    expect(metaJson.provider).toBe("gemini");
    expect(metaJson.keys.map((k) => k.provider)).toEqual(["gemini", "nvidia", "groq"]);
    expect(JSON.stringify(metaJson)).not.toContain(nvidiaKey);

    // Switch preferred primary provider to NVIDIA NIM
    const patchRes = await patchAiKey(
      new NextRequest("http://localhost/api/ai-key", {
        method: "PATCH",
        headers: { "Content-Type": "application/json", cookie: student.cookie },
        body: JSON.stringify({ preferredProvider: "nvidia" }),
      })
    );
    expect(patchRes.status).toBe(200);
    const patchJson = (await patchRes.json()) as { provider: string };
    expect(patchJson.provider).toBe("nvidia");

    // Selectively delete ONLY NVIDIA NIM -> Gemini & Groq remain intact!
    const delNvidia = await deleteAiKey(
      new NextRequest("http://localhost/api/ai-key?provider=nvidia", {
        method: "DELETE",
        headers: { cookie: student.cookie },
      })
    );
    expect(delNvidia.status).toBe(200);
    const delJson = (await delNvidia.json()) as {
      configured: boolean;
      provider: string;
      keys: Array<{ provider: string }>;
    };
    expect(delJson.configured).toBe(true);
    expect(delJson.provider).toBe("gemini");
    expect(delJson.keys.map((k) => k.provider)).toEqual(["gemini", "groq"]);
  });

  it("blocks Free students without a personal key from touching shared server GROQ_API_KEY / GEMINI_API_KEY", async () => {
    vi.stubEnv("GROQ_API_KEY", "gsk_SERVER_SHARED_POOL_KEY_0001");
    vi.stubEnv("GEMINI_API_KEY", "AIzaSERVER_SHARED_GEMINI_KEY_0002");

    const freeStudent = createTestStudent("freenokey@test.in", "Free NoKey", false);
    const fetchSpy = vi.fn();
    vi.stubGlobal("fetch", fetchSpy);

    const tutorRes = await postAiTutor(
      new NextRequest("http://localhost/api/ai-tutor", {
        method: "POST",
        headers: { "Content-Type": "application/json", cookie: freeStudent.cookie },
        body: JSON.stringify({
          mode: "explain_simple",
          topicId: "sql-01",
          title: "SELECT basics",
          // Spoofed client isPro must be ignored by server!
          isPro: true,
        }),
      })
    );
    expect(tutorRes.status).toBe(200);
    const tutorJson = (await tutorRes.json()) as {
      aiSource: string;
      hasPersonalKey: boolean;
      canUseSharedHybrid: boolean;
    };
    expect(tutorJson.aiSource).toBe("builtin");
    expect(tutorJson.hasPersonalKey).toBe(false);
    expect(tutorJson.canUseSharedHybrid).toBe(false);
    expect(fetchSpy).not.toHaveBeenCalled();

    const helpRes = await postHelpAgent(
      new NextRequest("http://localhost/api/help-agent", {
        method: "POST",
        headers: { "Content-Type": "application/json", cookie: freeStudent.cookie },
        body: JSON.stringify({
          message: "Explain binary search with code",
          pathname: "/learn",
          context: { isPro: true },
        }),
      })
    );
    expect(helpRes.status).toBe(200);
    const helpJson = (await helpRes.json()) as {
      aiSource: string;
      canUseSharedHybrid: boolean;
    };
    expect(helpJson.aiSource).toBe("builtin");
    expect(helpJson.canUseSharedHybrid).toBe(false);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("uses a Free student's personal key cleanly and returns personalKeyError on 401 without falling into shared pool", async () => {
    vi.stubEnv("GROQ_API_KEY", "gsk_SERVER_SHARED_POOL_KEY_SHOULD_NOT_BE_USED");
    const freeStudent = createTestStudent("freebyok@test.in", "Free BYOK", false);
    const studentKey = "gsk_PERSONAL_STUDENT_KEY_ABCDE9999";

    const fetchSpy = vi
      .fn()
      // 1) testKey verification during save
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({ choices: [{ message: { content: "OK" } }] }),
      })
      // 2) valid tutor call using personal key
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          choices: [
            {
              message: {
                content: JSON.stringify({
                  headline: "Personal Key Answer",
                  analogy: "Think of it like a neat index card.",
                  examples: [{ label: "Ex 1", detail: "1 -> 2" }],
                  commonMistake: "Check empty input.",
                  complexityTip: "One pass O(n).",
                }),
              },
            },
          ],
        }),
      })
      // 3) revoked personal key returns 401
      .mockResolvedValueOnce({
        ok: false,
        status: 401,
        json: async () => ({ error: { message: "Invalid API key" } }),
      });
    vi.stubGlobal("fetch", fetchSpy);

    const saveRes = await putAiKey(
      new NextRequest("http://localhost/api/ai-key", {
        method: "PUT",
        headers: { "Content-Type": "application/json", cookie: freeStudent.cookie },
        body: JSON.stringify({ provider: "groq", apiKey: studentKey, testKey: true }),
      })
    );
    expect(saveRes.status).toBe(200);

    const okTutor = await postAiTutor(
      new NextRequest("http://localhost/api/ai-tutor", {
        method: "POST",
        headers: { "Content-Type": "application/json", cookie: freeStudent.cookie },
        body: JSON.stringify({ mode: "explain_simple", topicId: "byok-1", title: "HashMap" }),
      })
    );
    const okJson = (await okTutor.json()) as {
      aiSource: string;
      hasPersonalKey: boolean;
      canUseSharedHybrid: boolean;
      reply: { headline: string };
    };
    expect(okJson.aiSource).toBe("personal_key");
    expect(okJson.hasPersonalKey).toBe(true);
    expect(okJson.canUseSharedHybrid).toBe(false);
    expect(okJson.reply.headline).toBe("Personal Key Answer");

    // Confirm fetch used student's key and NEVER server's shared key
    const authHeader = (fetchSpy.mock.calls[1]?.[1] as RequestInit)?.headers as Record<string, string>;
    expect(authHeader.Authorization).toBe(`Bearer ${studentKey}`);

    // Now personal key returns 401 -> clean builtin fallback + personalKeyError, zero leak, zero shared key call
    const errTutor = await postAiTutor(
      new NextRequest("http://localhost/api/ai-tutor", {
        method: "POST",
        headers: { "Content-Type": "application/json", cookie: freeStudent.cookie },
        body: JSON.stringify({ mode: "explain_simple", topicId: "byok-2", title: "Trees" }),
      })
    );
    expect(errTutor.status).toBe(200);
    const errJson = (await errTutor.json()) as {
      aiSource: string;
      personalKeyError?: { code: string; message: string };
    };
    expect(errJson.aiSource).toBe("builtin");
    expect(errJson.personalKeyError?.code).toBe("invalid_key");
    expect(JSON.stringify(errJson)).not.toContain(studentKey);
    expect(fetchSpy).toHaveBeenCalledTimes(3); // never touched server pool!
  });

  it("rotates across multi-key GROQ_API_KEYS pool for Pro students without a personal key", async () => {
    vi.stubEnv("GROQ_API_KEYS", "gsk_POOL_KEY_1111111,gsk_POOL_KEY_2222222");
    vi.stubEnv("GROQ_API_KEY", "");
    vi.stubEnv("GEMINI_API_KEYS", "");
    vi.stubEnv("GEMINI_API_KEY", "");

    const proStudent = createTestStudent("procloud@test.in", "Pro User", true);
    const fetchSpy = vi
      .fn()
      .mockResolvedValueOnce({
        ok: false,
        status: 429,
        json: async () => ({ error: { message: "Rate limited" } }),
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          choices: [
            {
              message: {
                content: JSON.stringify({
                  headline: "Pro Hybrid Pool Success",
                  analogy: "Rotated cleanly to key 2.",
                  examples: [{ label: "Ex", detail: "Pool rotated" }],
                  commonMistake: "Avoid single key bottleneck.",
                  complexityTip: "Round-robin + 60s cooldown.",
                }),
              },
            },
          ],
        }),
      });
    vi.stubGlobal("fetch", fetchSpy);

    const res = await postAiTutor(
      new NextRequest("http://localhost/api/ai-tutor", {
        method: "POST",
        headers: { "Content-Type": "application/json", cookie: proStudent.cookie },
        body: JSON.stringify({ mode: "explain_simple", topicId: "pro-pool-1", title: "Stacks" }),
      })
    );
    expect(res.status).toBe(200);
    const json = (await res.json()) as {
      aiSource: string;
      canUseSharedHybrid: boolean;
      reply: { headline: string };
    };
    expect(json.aiSource).toBe("cloud_pool");
    expect(json.canUseSharedHybrid).toBe(true);
    expect(json.reply.headline).toBe("Pro Hybrid Pool Success");
    expect(fetchSpy).toHaveBeenCalledTimes(2);
    expect(JSON.stringify(json)).not.toContain("gsk_POOL_KEY");
  });

  it("redacts gsk_, AIza, sk-or-, and sk- secrets in structured logs", () => {
    const redacted = redactLogValue({
      msg: "Keys: gsk_abcdef1234567890 AIzaSyAbCdEfGhIjKlMnOp sk-or-v1-1234567890abcdef sk-1234567890abcdefghij",
    }) as { msg: string };
    expect(redacted.msg).not.toContain("gsk_abcdef");
    expect(redacted.msg).not.toContain("AIzaSyAbCd");
    expect(redacted.msg).not.toContain("sk-or-v1-1234");
    expect(redacted.msg).not.toContain("sk-1234567890");
    expect(redacted.msg).toContain("[REDACTED_KEY]");
  });

  it("supports multiple distinct keys for the same provider, fingerprint dedup, credentialId switch/delete & live/est quota tracking", async () => {
    const student = createTestStudent("multig@test.in", "Multi Gemini", false);
    const geminiKey1 = "AIzaMULTIG_FIRST_KEY_1111111";
    const geminiKey2 = "AIzaMULTIG_SECOND_KEY_222222";
    const nvidiaKey1 = "nvapi-MULTIG_NVIDIA_3333333";

    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        headers: new Headers({
          "x-ratelimit-remaining-requests": "18",
          "x-ratelimit-limit-requests": "100",
          "x-ratelimit-reset-requests": "45s",
        }),
        json: async () => ({
          choices: [{ message: { content: "OK" } }],
          candidates: [{ content: { parts: [{ text: "OK" }] } }],
        }),
      })
    );

    // Save Gemini #1
    const r1 = await putAiKey(
      new NextRequest("http://localhost/api/ai-key", {
        method: "PUT",
        headers: { "Content-Type": "application/json", cookie: student.cookie },
        body: JSON.stringify({ provider: "gemini", apiKey: geminiKey1, label: "Gemini Main", testKey: true }),
      })
    );
    expect(r1.status).toBe(200);
    const j1 = (await r1.json()) as {
      savedCredentialId: string;
      keys: Array<{ id: string; label: string; quota: { remainingPct: number; trackingMode: string; status: string } }>;
    };
    const cred1Id = j1.savedCredentialId;
    expect(j1.keys).toHaveLength(1);
    expect(j1.keys[0].label).toBe("Gemini Main");
    expect(j1.keys[0].quota.trackingMode).toBe("live_headers");
    expect(j1.keys[0].quota.remainingPct).toBe(18);
    expect(j1.keys[0].quota.status).toBe("low");

    // Re-pasting exact SAME Gemini #1 deduplicates (still 1 key)
    const rDup = await putAiKey(
      new NextRequest("http://localhost/api/ai-key", {
        method: "PUT",
        headers: { "Content-Type": "application/json", cookie: student.cookie },
        body: JSON.stringify({ provider: "gemini", apiKey: geminiKey1, label: "Gemini Main Updated", testKey: true }),
      })
    );
    const jDup = (await rDup.json()) as { keys: Array<{ id: string; label: string }> };
    expect(jDup.keys).toHaveLength(1);
    expect(jDup.keys[0].label).toBe("Gemini Main Updated");
    const dedupedId = jDup.keys[0].id;

    // Save a SECOND distinct Gemini key + NVIDIA key -> 3 keys stored side-by-side!
    const r2 = await putAiKey(
      new NextRequest("http://localhost/api/ai-key", {
        method: "PUT",
        headers: { "Content-Type": "application/json", cookie: student.cookie },
        body: JSON.stringify({ provider: "gemini", apiKey: geminiKey2, label: "Gemini Backup", testKey: false }),
      })
    );
    const j2 = (await r2.json()) as { savedCredentialId: string; keys: Array<{ id: string; label: string }> };
    expect(j2.keys).toHaveLength(2);

    const r3 = await putAiKey(
      new NextRequest("http://localhost/api/ai-key", {
        method: "PUT",
        headers: { "Content-Type": "application/json", cookie: student.cookie },
        body: JSON.stringify({ provider: "nvidia", apiKey: nvidiaKey1, label: "NVIDIA Pool", testKey: false }),
      })
    );
    const j3 = (await r3.json()) as { keys: Array<{ id: string; label: string; provider: string }> };
    expect(j3.keys).toHaveLength(3);
    expect(j3.keys.filter((k) => k.provider === "gemini")).toHaveLength(2);

    // Switch primary by exact credentialId (Gemini Backup)
    const patchRes = await patchAiKey(
      new NextRequest("http://localhost/api/ai-key", {
        method: "PATCH",
        headers: { "Content-Type": "application/json", cookie: student.cookie },
        body: JSON.stringify({ credentialId: j2.savedCredentialId }),
      })
    );
    expect(patchRes.status).toBe(200);
    const patchJson = (await patchRes.json()) as { keys: Array<{ id: string; isPrimary: boolean; label: string }> };
    expect(patchJson.keys[0].id).toBe(j2.savedCredentialId);
    expect(patchJson.keys[0].label).toBe("Gemini Backup");
    expect(patchJson.keys[0].isPrimary).toBe(true);

    // Delete ONLY Gemini Main by ?id= -> Gemini Backup & NVIDIA remain intact!
    const delOne = await deleteAiKey(
      new NextRequest(`http://localhost/api/ai-key?id=${encodeURIComponent(dedupedId)}`, {
        method: "DELETE",
        headers: { cookie: student.cookie },
      })
    );
    expect(delOne.status).toBe(200);
    const afterDel = (await delOne.json()) as { keys: Array<{ id: string; label: string }> };
    expect(afterDel.keys).toHaveLength(2);
    expect(afterDel.keys.some((k) => k.id === j2.savedCredentialId)).toBe(true);
    expect(cred1Id).not.toBe(j2.savedCredentialId);

    // Quota tracker: observed_daily + 429 cooldown
    const obs = recordAiKeyObservedUsage({
      tenantId: "t_quota",
      credentialId: "c_obs",
      provider: "gemini",
      inputChars: 400,
      outputChars: 400,
    });
    expect(obs.trackingMode).toBe("observed_daily");
    expect(obs.requestsUsedToday).toBe(1);
    expect(obs.detailLabel).toContain("~Est.");

    const cooled = recordAiKeyHeadersQuota({
      tenantId: "t_quota",
      credentialId: "c_obs",
      provider: "gemini",
      status: 429,
      headers: new Headers({ "retry-after": "60" }),
    });
    expect(cooled.status).toBe("cooldown");
    expect(cooled.remainingPct).toBe(0);
    expect(
      getAiKeyQuotaSnapshot({ tenantId: "t_quota", credentialId: "c_obs", provider: "gemini" }).status
    ).toBe("cooldown");
  });
});
