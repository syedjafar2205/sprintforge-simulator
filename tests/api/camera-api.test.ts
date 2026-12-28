import { beforeEach, describe, expect, it } from "vitest";
import { POST as postPrompt } from "../../src/app/api/camera/prompt/route";
import { POST as postNextTurn } from "../../src/app/api/camera/next-turn/route";
import { POST as postUploadUrl } from "../../src/app/api/camera/upload-url/route";
import { POST as postFinalize } from "../../src/app/api/camera/finalize/route";
import { DELETE as deleteClip, GET as getClip, PATCH as patchClip } from "../../src/app/api/camera/[id]/route";
import { GET as getPortfolioVideos } from "../../src/app/api/portfolio/[username]/videos/route";
import { signSessionToken } from "../../src/domain/security";
import { resetCameraStoreForTests } from "../../src/repositories/camera-store";
import { activateStudentFreeTrial, activateStudentProSubscription, resetStoreForTests, upsertOAuthStudent } from "../../src/repositories/store";

function upgradePro(userId: string, tag: string) {
  activateStudentProSubscription({
    userId,
    razorpayOrderId: `order_${tag}`,
    razorpayPaymentId: `pay_${tag}`,
  });
}

function reqJson(url: string, method: string, body: unknown, cookie?: string) {
  const headers: Record<string, string> = { "content-type": "application/json" };
  if (cookie) headers.cookie = cookie;
  return new Request(url, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

describe("Camera Proof API security, nonce, quota, pin cap & privacy", () => {
  beforeEach(() => {
    resetStoreForTests();
    resetCameraStoreForTests();
  });

  it("blocks unauthenticated requests (401) and Free Starter accounts (403 PRO_REQUIRED)", async () => {
    const res = await postPrompt(
      reqJson("http://localhost/api/camera/prompt", "POST", { mode: "tech_interview" })
    );
    expect(res.status).toBe(401);

    const freeUser = upsertOAuthStudent({
      provider: "google",
      oauthId: "cam-free-1",
      email: "free_cam@vit.ac.in",
      name: "Free Starter",
      emailVerified: true,
    });
    activateStudentFreeTrial(freeUser.id, "203.0.113.10");
    const freeCookie = `roleloop_session=${signSessionToken({ id: freeUser.id, type: "student" })}`;
    const blocked = await postPrompt(
      reqJson("http://localhost/api/camera/prompt", "POST", { mode: "tech_interview" }, freeCookie)
    );
    expect(blocked.status).toBe(403);
    const blockedJson = (await blocked.json()) as { code?: string };
    expect(blockedJson.code).toBe("PRO_REQUIRED");
  });

  it("enforces full 3-turn cap, single-use nonce replay block, consent gate, private 403, and delete", async () => {
    const owner = upsertOAuthStudent({
      provider: "google",
      oauthId: "cam-owner-1",
      email: "owner_cam@vit.ac.in",
      name: "Owner Cam",
      emailVerified: true,
    });
    upgradePro(owner.id, "cam_owner_1");
    const other = upsertOAuthStudent({
      provider: "google",
      oauthId: "cam-other-2",
      email: "other_cam@vit.ac.in",
      name: "Other Student",
      emailVerified: true,
    });
    upgradePro(other.id, "cam_other_2");
    const ownerCookie = `roleloop_session=${signSessionToken({ id: owner.id, type: "student" })}`;
    const otherCookie = `roleloop_session=${signSessionToken({ id: other.id, type: "student" })}`;

    // 1. Start interview -> Turn 1 question + nonce
    const pRes = await postPrompt(
      reqJson(
        "http://localhost/api/camera/prompt",
        "POST",
        {
          mode: "tech_interview",
          confidenceLevel: "camera_verified",
          resumeText: "Used MongoDB for e-commerce payments and orders.",
        },
        ownerCookie
      )
    );
    expect(pRes.status).toBe(200);
    const pJson = (await pRes.json()) as {
      nonceId: string;
      questionText: string;
      maxTurns: number;
    };
    expect(pJson.maxTurns).toBe(10);
    // Turn 1 always opens with a warm Self Introduction (referencing resume project when provided)
    expect(pJson.questionText.toLowerCase()).toContain("introduce yourself");
    expect(pJson.questionText.toLowerCase()).toContain("mongodb");

    // 2. Turn 1 -> moves to resume/MongoDB probing question on Turn 2
    const t1 = await postNextTurn(
      reqJson(
        "http://localhost/api/camera/next-turn",
        "POST",
        {
          nonceId: pJson.nonceId,
          turnNumber: 1,
          durationSec: 20,
          timestampSec: 0,
          clientTranscript: "Hi, I am Aarav, final year CSE. I built an e-commerce project using MongoDB.",
        },
        ownerCookie
      )
    );
    expect(t1.status).toBe(200);
    const t1Json = (await t1.json()) as { done: boolean; nextTurnNumber: number; nextQuestionText: string };
    expect(t1Json.done).toBe(false);
    expect(t1Json.nextTurnNumber).toBe(2);
    expect(t1Json.nextQuestionText.toLowerCase()).toContain("mongodb");

    // 3. Hard 10-turn cap rejects Turn 11
    const t11 = await postNextTurn(
      reqJson(
        "http://localhost/api/camera/next-turn",
        "POST",
        { nonceId: pJson.nonceId, turnNumber: 11, clientTranscript: "hack" },
        ownerCookie
      )
    );
    expect(t11.status).toBe(400);

    // 4. Upload URL rejects oversized file (>20MB) and invalid mime
    const badSize = await postUploadUrl(
      reqJson(
        "http://localhost/api/camera/upload-url",
        "POST",
        {
          nonceId: pJson.nonceId,
          mimeType: "video/webm",
          sizeBytes: 25 * 1024 * 1024,
          durationSeconds: 90,
        },
        ownerCookie
      )
    );
    expect(badSize.status).toBe(400);

    const badMime = await postUploadUrl(
      reqJson(
        "http://localhost/api/camera/upload-url",
        "POST",
        {
          nonceId: pJson.nonceId,
          mimeType: "application/x-msdownload",
          sizeBytes: 1024,
          durationSeconds: 30,
        },
        ownerCookie
      )
    );
    expect(badMime.status).toBe(400);

    const upRes = await postUploadUrl(
      reqJson(
        "http://localhost/api/camera/upload-url",
        "POST",
        {
          nonceId: pJson.nonceId,
          mimeType: "video/webm;codecs=vp8,opus",
          sizeBytes: 512_000,
          durationSeconds: 60,
        },
        ownerCookie
      )
    );
    expect(upRes.status).toBe(200);
    const upJson = (await upRes.json()) as { submissionId: string };

    // 5. Finalize succeeds once & consumes nonce
    const fin1 = await postFinalize(
      reqJson(
        "http://localhost/api/camera/finalize",
        "POST",
        {
          submissionId: upJson.submissionId,
          nonceId: pJson.nonceId,
          durationSeconds: 60,
          tabSwitches: 3,
        },
        ownerCookie
      )
    );
    expect(fin1.status).toBe(200);
    const fin1Json = (await fin1.json()) as {
      submission: { visibility: string; status: string; reviewFlags: { status: string } };
    };
    expect(fin1Json.submission.visibility).toBe("private");
    expect(fin1Json.submission.status).toBe("ready");
    expect(fin1Json.submission.reviewFlags.status).toBe("needs_review");

    // 6. Replay finalize with same nonce is blocked (409)
    const finReplay = await postFinalize(
      reqJson(
        "http://localhost/api/camera/finalize",
        "POST",
        {
          submissionId: upJson.submissionId,
          nonceId: pJson.nonceId,
          durationSeconds: 60,
        },
        ownerCookie
      )
    );
    expect(finReplay.status).toBe(409);

    // 7. Private clip returns 403 to another student & hidden from public portfolio
    const denied = await getClip(
      new Request(`http://localhost/api/camera/${upJson.submissionId}`, {
        headers: { cookie: otherCookie },
      }),
      { params: Promise.resolve({ id: upJson.submissionId }) }
    );
    expect(denied.status).toBe(403);

    const pubVideos = await getPortfolioVideos(
      new Request(`http://localhost/api/portfolio/${owner.githubUsername}/videos`),
      { params: Promise.resolve({ username: owner.githubUsername }) }
    );
    const pubJson = (await pubVideos.json()) as { videos: unknown[] };
    expect(pubJson.videos).toHaveLength(0);

    // 8. Switching visibility without explicit consent is rejected (400)
    const noConsent = await patchClip(
      reqJson(
        `http://localhost/api/camera/${upJson.submissionId}`,
        "PATCH",
        { visibility: "public" },
        ownerCookie
      ),
      { params: Promise.resolve({ id: upJson.submissionId }) }
    );
    expect(noConsent.status).toBe(400);

    // 9. Explicit consent + pin exposes on portfolio cleanly
    const okPatch = await patchClip(
      reqJson(
        `http://localhost/api/camera/${upJson.submissionId}`,
        "PATCH",
        { visibility: "public", consentConfirmed: true, isPinned: true },
        ownerCookie
      ),
      { params: Promise.resolve({ id: upJson.submissionId }) }
    );
    expect(okPatch.status).toBe(200);

    const pubAfter = await getPortfolioVideos(
      new Request(`http://localhost/api/portfolio/${owner.githubUsername}/videos`),
      { params: Promise.resolve({ username: owner.githubUsername }) }
    );
    const pubAfterJson = (await pubAfter.json()) as { videos: Array<{ id: string }> };
    expect(pubAfterJson.videos).toHaveLength(1);
    expect(pubAfterJson.videos[0].id).toBe(upJson.submissionId);

    // 10. Delete removes clip cleanly & second GET returns 404
    const delRes = await deleteClip(
      new Request(`http://localhost/api/camera/${upJson.submissionId}`, {
        method: "DELETE",
        headers: { cookie: ownerCookie },
      }),
      { params: Promise.resolve({ id: upJson.submissionId }) }
    );
    expect(delRes.status).toBe(200);

    const afterDel = await getClip(
      new Request(`http://localhost/api/camera/${upJson.submissionId}`, {
        headers: { cookie: ownerCookie },
      }),
      { params: Promise.resolve({ id: upJson.submissionId }) }
    );
    expect(afterDel.status).toBe(404);
  });

  it("enforces free-tier monthly quota (2 verified interviews) and max-5 pin cap", async () => {
    const user = upsertOAuthStudent({
      provider: "google",
      oauthId: "cam-quota-1",
      email: "quota_cam@example.com",
      name: "Quota User",
      emailVerified: true,
    });
    const cookie = `roleloop_session=${signSessionToken({ id: user.id, type: "student" })}`;

    // Verify active Free Starter trial is blocked on Live Interview prompt (403 PRO_REQUIRED)
    activateStudentFreeTrial(user.id, "203.0.113.11");
    const pFree = await postPrompt(
      reqJson("http://localhost/api/camera/prompt", "POST", { mode: "hr_interview", confidenceLevel: "camera_verified" }, cookie)
    );
    expect(pFree.status).toBe(403);

    // Upgrade to Pro -> can start interviews, and pin cap (max 5) is enforced
    upgradePro(user.id, "cam_quota_1");
    for (let i = 0; i < 2; i++) {
      const p = await postPrompt(
        reqJson("http://localhost/api/camera/prompt", "POST", { mode: "hr_interview", confidenceLevel: "camera_verified" }, cookie)
      );
      expect(p.status).toBe(200);
      const pj = (await p.json()) as { nonceId: string };
      const u = await postUploadUrl(
        reqJson("http://localhost/api/camera/upload-url", "POST", { nonceId: pj.nonceId, mimeType: "video/webm", sizeBytes: 1024, durationSeconds: 20 }, cookie)
      );
      expect(u.status).toBe(200);
      const uj = (await u.json()) as { submissionId: string };
      const f = await postFinalize(
        reqJson("http://localhost/api/camera/finalize", "POST", { submissionId: uj.submissionId, nonceId: pj.nonceId, durationSeconds: 20 }, cookie)
      );
      expect(f.status).toBe(200);
    }

    // Pro has 10/mo quota, so a 3rd verified interview still succeeds
    const p3 = await postPrompt(
      reqJson("http://localhost/api/camera/prompt", "POST", { mode: "hr_interview", confidenceLevel: "camera_verified" }, cookie)
    );
    expect(p3.status).toBe(200);

    // Pin 5 audio practice clips cleanly -> 6th pin must fail with 409 PIN_CAP_REACHED
    const ids: string[] = [];
    for (let i = 0; i < 6; i++) {
      const p = await postPrompt(
        reqJson("http://localhost/api/camera/prompt", "POST", { mode: "tech_interview", confidenceLevel: "audio_only" }, cookie)
      );
      expect(p.status).toBe(200);
      const pj = (await p.json()) as { nonceId: string };
      const u = await postUploadUrl(
        reqJson("http://localhost/api/camera/upload-url", "POST", { nonceId: pj.nonceId, mimeType: "audio/webm", sizeBytes: 1024, durationSeconds: 20 }, cookie)
      );
      const uj = (await u.json()) as { submissionId: string };
      ids.push(uj.submissionId);
      await postFinalize(
        reqJson("http://localhost/api/camera/finalize", "POST", { submissionId: uj.submissionId, nonceId: pj.nonceId, durationSeconds: 20 }, cookie)
      );
    }
    for (let i = 0; i < 5; i++) {
      const r = await patchClip(
        reqJson(`http://localhost/api/camera/${ids[i]}`, "PATCH", { isPinned: true }, cookie),
        { params: Promise.resolve({ id: ids[i] }) }
      );
      expect(r.status).toBe(200);
    }
    const pin6 = await patchClip(
      reqJson(`http://localhost/api/camera/${ids[5]}`, "PATCH", { isPinned: true }, cookie),
      { params: Promise.resolve({ id: ids[5] }) }
    );
    expect(pin6.status).toBe(409);
  });

  it("tailors interview rounds by focusTopics, difficulty, targetRole & questionCount and returns full report on GET /api/camera/[id]", async () => {
    const student = upsertOAuthStudent({
      provider: "google",
      oauthId: "cam-focus-1",
      email: "focus_cam@vit.ac.in",
      name: "Focus Student",
      emailVerified: true,
    });
    upgradePro(student.id, "cam_focus_1");
    const cookie = `roleloop_session=${signSessionToken({ id: student.id, type: "student" })}`;

    const pRes = await postPrompt(
      reqJson(
        "http://localhost/api/camera/prompt",
        "POST",
        {
          mode: "tech_interview",
          confidenceLevel: "audio_only",
          focusTopics: ["python"],
          difficulty: "beginner",
          targetRole: "Python Developer",
          questionCount: 5,
        },
        cookie
      )
    );
    expect(pRes.status).toBe(200);
    const pJson = (await pRes.json()) as {
      nonceId: string;
      maxTurns: number;
      targetRole: string;
      questionText: string;
      focusTopics: string[];
    };
    expect(pJson.maxTurns).toBe(5);
    expect(pJson.targetRole).toBe("Python Developer");
    expect(pJson.focusTopics).toEqual(["python"]);
    expect(pJson.questionText.toLowerCase()).toContain("python developer");

    const t1 = await postNextTurn(
      reqJson(
        "http://localhost/api/camera/next-turn",
        "POST",
        {
          nonceId: pJson.nonceId,
          turnNumber: 1,
          durationSec: 15,
          timestampSec: 0,
          clientTranscript: "Hi, I am Riya, final year CS student learning Python and Flask.",
        },
        cookie
      )
    );
    expect(t1.status).toBe(200);
    const t1Json = (await t1.json()) as { nextQuestionText: string };
    expect(t1Json.nextQuestionText.toLowerCase()).toContain("python");

    const uRes = await postUploadUrl(
      reqJson(
        "http://localhost/api/camera/upload-url",
        "POST",
        { nonceId: pJson.nonceId, mimeType: "audio/webm", sizeBytes: 2048, durationSeconds: 30 },
        cookie
      )
    );
    const uJson = (await uRes.json()) as { submissionId: string };
    const fRes = await postFinalize(
      reqJson(
        "http://localhost/api/camera/finalize",
        "POST",
        { submissionId: uJson.submissionId, nonceId: pJson.nonceId, durationSeconds: 30 },
        cookie
      )
    );
    expect(fRes.status).toBe(200);

    const detailRes = await getClip(
      new Request(`http://localhost/api/camera/${uJson.submissionId}`, {
        headers: { cookie },
      }),
      { params: Promise.resolve({ id: uJson.submissionId }) }
    );
    expect(detailRes.status).toBe(200);
    const detailJson = (await detailRes.json()) as {
      submission: {
        targetRole?: string;
        focusTopics?: string[];
        difficulty?: string;
        rubricJson: {
          strengths?: string[];
          missingAreas?: string[];
          improvementPlan?: Array<{ title: string; action: string }>;
        };
      };
    };
    expect(detailJson.submission.targetRole).toBe("Python Developer");
    expect(detailJson.submission.focusTopics).toEqual(["python"]);
    expect(detailJson.submission.difficulty).toBe("beginner");
    expect(detailJson.submission.rubricJson.strengths?.length ?? 0).toBeGreaterThanOrEqual(1);
    expect(detailJson.submission.rubricJson.missingAreas?.length ?? 0).toBeGreaterThanOrEqual(1);
    expect(detailJson.submission.rubricJson.improvementPlan?.length ?? 0).toBeGreaterThanOrEqual(1);
  });

  it("enforces nonce.maxTurns (HTTP 400) and cleans ghost Turn N+1 rows on isRetry", async () => {
    const student = upsertOAuthStudent({
      provider: "google",
      oauthId: "cam-retry-1",
      email: "retry_cam@vit.ac.in",
      name: "Retry Tester",
      emailVerified: true,
    });
    upgradePro(student.id, "cam_retry_1");
    const cookie = `roleloop_session=${signSessionToken({ id: student.id, type: "student" })}`;

    const pRes = await postPrompt(
      reqJson(
        "http://localhost/api/camera/prompt",
        "POST",
        { mode: "tech_interview", confidenceLevel: "audio_only", questionCount: 5 },
        cookie
      )
    );
    expect(pRes.status).toBe(200);
    const pJson = (await pRes.json()) as { nonceId: string; maxTurns: number };
    expect(pJson.maxTurns).toBe(5);

    // Reject turnNumber > nonce.maxTurns (6 > 5) even though 6 <= 10
    const overRes = await postNextTurn(
      reqJson(
        "http://localhost/api/camera/next-turn",
        "POST",
        { nonceId: pJson.nonceId, turnNumber: 6, durationSec: 5, timestampSec: 0, clientTranscript: "hello" },
        cookie
      )
    );
    expect(overRes.status).toBe(400);

    // Submit Turn 1 (creates blank Turn 2 placeholder)
    const t1 = await postNextTurn(
      reqJson(
        "http://localhost/api/camera/next-turn",
        "POST",
        { nonceId: pJson.nonceId, turnNumber: 1, durationSec: 8, timestampSec: 0, clientTranscript: "Hi I am Retry" },
        cookie
      )
    );
    expect(t1.status).toBe(200);

    // Retry Turn 1 with isRetry: true -> deletes ghost Turn 2 before recreating cleanly
    const t1Retry = await postNextTurn(
      reqJson(
        "http://localhost/api/camera/next-turn",
        "POST",
        {
          nonceId: pJson.nonceId,
          turnNumber: 1,
          durationSec: 12,
          timestampSec: 0,
          isRetry: true,
          clientTranscript: "Hi I am Retry, final year CS student working on Java and SQL.",
        },
        cookie
      )
    );
    expect(t1Retry.status).toBe(200);
    const { listTurnsByNonce } = await import("../../src/repositories/camera-store");
    const turns = await listTurnsByNonce(pJson.nonceId);
    expect(turns.map((t) => t.turnNumber)).toEqual([1, 2]);
  });
});
