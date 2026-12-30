import { describe, expect, it } from "vitest";
import { shouldShowVoiceTeacher } from "../../src/domain/voice-teacher";
import { isPrivateOrReservedIp } from "../../src/domain/workflows/expressions";
import { sanitizePersonalAiKeyErrorMessage } from "../../src/lib/personal-ai-key";
import { prepareJavaForSandbox } from "../../src/domain/browser-runner";
import { listAllReadySubmissionsForMerit } from "../../src/repositories/camera-store";
import type { VideoSubmissionRecord } from "../../src/domain/camera-types";

describe("Final security hardening regressions", () => {
  it("shouldShowVoiceTeacher fails closed on traversal, encoding, empty, and exam routes", () => {
    expect(shouldShowVoiceTeacher("")).toBe(false);
    expect(shouldShowVoiceTeacher(null)).toBe(false);
    expect(shouldShowVoiceTeacher(undefined)).toBe(false);
    expect(shouldShowVoiceTeacher("/learn/../interviews")).toBe(false);
    expect(shouldShowVoiceTeacher("/%69nterviews")).toBe(false);
    expect(shouldShowVoiceTeacher("//qualifier")).toBe(false);
    expect(shouldShowVoiceTeacher("/INTERVIEWS/live")).toBe(false);
    expect(shouldShowVoiceTeacher("/learn/js")).toBe(true);
    expect(shouldShowVoiceTeacher("/home")).toBe(true);
    expect(shouldShowVoiceTeacher("/workspace")).toBe(true);
  });

  it("isPrivateOrReservedIp blocks NAT64 local-use, Teredo, and IPv4-translated IPv6", () => {
    expect(isPrivateOrReservedIp("64:ff9b:1::1")).toBe(true);
    expect(isPrivateOrReservedIp("2001::1")).toBe(true);
    expect(isPrivateOrReservedIp("::ffff:0:127.0.0.1")).toBe(true);
    expect(isPrivateOrReservedIp("2606:4700:4700::1111")).toBe(false);
  });

  it("sanitizePersonalAiKeyErrorMessage redacts query-string API keys", () => {
    const cleaned = sanitizePersonalAiKeyErrorMessage(
      "Fetch failed for https://example.com/v1/models?foo=1&key=secret-token-xyz&bar=2"
    );
    expect(cleaned).not.toContain("secret-token-xyz");
    expect(cleaned).toContain("key=[REDACTED]");
  });

  it("prepareJavaForSandbox blocks Worker, SharedWorker, and sendBeacon", () => {
    expect(prepareJavaForSandbox("new Worker('x.js');").ok).toBe(false);
    expect(prepareJavaForSandbox("new SharedWorker('x.js');").ok).toBe(false);
    expect(prepareJavaForSandbox("navigator.sendBeacon('https://evil.test');").ok).toBe(false);
  });

  it("listAllReadySubmissionsForMerit excludes audio_only submissions while keeping camera_verified", async () => {
    const path = await import("path");
    const g = globalThis as unknown as {
      __roleloopCameraPath?: string;
      __roleloopCameraState?: {
        nonces: unknown[];
        submissions: VideoSubmissionRecord[];
        turns: unknown[];
        ideaCards: unknown[];
        feedback: Array<{
          id: string;
          submissionId: string;
          voterId: string;
          chipType: string;
          createdAt: string;
        }>;
        reports: unknown[];
      };
    };
    const prev = g.__roleloopCameraState;
    const prevPath = g.__roleloopCameraPath;
    const override = process.env.ROLELOOP_DB_FILE?.trim();
    const activePath = override
      ? (path.isAbsolute(override) ? override : path.resolve(process.cwd(), override)).replace(/\.json$/i, "") + ".camera.json"
      : path.resolve(process.cwd(), ".data", "roleloop-camera.json");
    const base = {
      mode: "hr_interview" as const,
      personaId: "arjun" as const,
      domain: "Backend",
      targetRole: "Backend Developer",
      promptId: "prompt-1",
      projectRef: null,
      r2Key: "videos/u1/s.webm",
      mimeType: "video/webm",
      sizeBytes: 1024,
      durationSeconds: 45,
      isPinned: true,
      status: "ready" as const,
      rubricJson: null,
      transcript: "",
      fixItCards: [],
      reviewFlags: { tabSwitches: 0, unusualPauses: 0, status: "ok" as const },
      expiresAt: null,
      createdAt: "2026-01-01T00:00:00.000Z",
      updatedAt: "2026-01-01T00:00:00.000Z",
    };
    g.__roleloopCameraPath = activePath;
    g.__roleloopCameraState = {
      nonces: [],
      submissions: [
        { ...base, id: "sub-ok", userId: "u1", confidenceLevel: "camera_verified", visibility: "public" },
        { ...base, id: "sub-recruiter", userId: "u2", confidenceLevel: "camera_verified", visibility: "recruiter" },
        { ...base, id: "sub-audio", userId: "u4", confidenceLevel: "audio_only", visibility: "public" },
      ],
      turns: [],
      ideaCards: [],
      feedback: [
        { id: "f1", submissionId: "sub-ok", voterId: "peer-1", chipType: "clear_explanation", createdAt: base.createdAt },
        { id: "f3", submissionId: "sub-audio", voterId: "peer-1", chipType: "clear_explanation", createdAt: base.createdAt },
      ],
      reports: [],
    };
    try {
      const res = await listAllReadySubmissionsForMerit();
      const ids = res.submissions.map((s) => s.id).sort();
      expect(ids).toEqual(["sub-ok", "sub-recruiter"]);
      expect(res.peerChipsByUser.get("u1")).toBe(1);
      expect(res.peerChipsByUser.has("u4")).toBe(false);
    } finally {
      g.__roleloopCameraState = prev;
      g.__roleloopCameraPath = prevPath;
    }
  });

  it("blocks Free students from Loop Guru APIs with 403 PRO_REQUIRED", async () => {
    const { POST: askVoice } = await import("../../src/app/api/voice-teacher/ask/route");
    const { POST: sessionVoice } = await import("../../src/app/api/voice-teacher/session/route");
    const { signSessionToken } = await import("../../src/domain/security");
    const { resetStoreForTests, upsertOAuthStudent } = await import("../../src/repositories/store");
    resetStoreForTests();
    const freeStudent = upsertOAuthStudent({
      provider: "google",
      oauthId: "g-voice-free",
      email: "voice.free@test.in",
      name: "Free Student",
      emailVerified: true,
    });
    const cookie = `roleloop_session=${signSessionToken({ id: freeStudent.id, type: "student" })}`;

    const askRes = await askVoice(
      new Request("http://localhost/api/voice-teacher/ask", {
        method: "POST",
        headers: { "Content-Type": "application/json", cookie },
        body: JSON.stringify({ question: "Explain closures", pagePath: "/learn/js" }),
      })
    );
    expect(askRes.status).toBe(403);
    expect(((await askRes.json()) as { code?: string }).code).toBe("PRO_REQUIRED");

    const sessRes = await sessionVoice(
      new Request("http://localhost/api/voice-teacher/session", {
        method: "POST",
        headers: { "Content-Type": "application/json", cookie },
        body: JSON.stringify({ languageId: "en", pagePath: "/learn/js" }),
      })
    );
    expect(sessRes.status).toBe(403);
    expect(((await sessRes.json()) as { code?: string }).code).toBe("PRO_REQUIRED");
  });
});
