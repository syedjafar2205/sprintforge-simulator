import { beforeEach, describe, expect, it } from "vitest";
import { GET as getClip } from "../../src/app/api/camera/[id]/route";
import { POST as postIdeaCard } from "../../src/app/api/camera/[id]/idea-card/route";
import { POST as postFeedback } from "../../src/app/api/camera/[id]/feedback/route";
import { POST as postReport } from "../../src/app/api/camera/[id]/report/route";
import { GET as getReports, PATCH as patchReport } from "../../src/app/api/camera/reports/route";
import { GET as getSpotlight } from "../../src/app/api/spotlight/route";
import { GET as getMeritLeaderboard } from "../../src/app/api/leaderboard/merit/route";
import { GET as getRecruiterReels } from "../../src/app/api/recruiter/[code]/reels/route";
import { signSessionToken } from "../../src/domain/security";
import { clearResponseCacheForTests } from "../../src/lib/response-cache";
import {
  createVideoSubmission,
  resetCameraStoreForTests,
} from "../../src/repositories/camera-store";
import {
  listInstitutions,
  resetStoreForTests,
  upsertOAuthStudent,
} from "../../src/repositories/store";

function reqJson(url: string, method: string, body?: unknown, cookie?: string) {
  const headers: Record<string, string> = { "content-type": "application/json" };
  if (cookie) headers.cookie = cookie;
  return new Request(url, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

describe("Camera Proof Phases 2–4: Idea Cards, Merit Rank, Reels, Spotlight, Feedback & Moderation", () => {
  beforeEach(() => {
    resetStoreForTests();
    resetCameraStoreForTests();
    clearResponseCacheForTests();
  });

  async function seedSubmission(opts: {
    id: string;
    userId: string;
    mode?: "tech_interview" | "pitch";
    visibility: "private" | "recruiter" | "public";
    isPinned: boolean;
    overall: number;
  }) {
    return createVideoSubmission({
      id: opts.id,
      userId: opts.userId,
      promptId: "prompt-1",
      projectRef: null,
      mode: opts.mode ?? "tech_interview",
      confidenceLevel: "camera_verified",
      personaId: "arjun",
      domain: "java",
      r2Key: `ranked/${opts.userId}/${opts.id}.webm`,
      mimeType: "video/webm",
      sizeBytes: 12000,
      durationSeconds: 60,
      visibility: opts.visibility,
      isPinned: opts.isPinned,
      status: "ready",
      transcript: "Sample verified transcript",
      rubricJson: {
        clarity: opts.overall,
        structure: opts.overall,
        techDepth: opts.overall,
        originality: opts.overall,
        composure: opts.overall,
        overall: opts.overall,
        summary: "Solid explanation",
        coachingTips: [],
        gradedBy: "builtin",
        fairnessNote: "Fairness protected",
      },
      fixItCards: [
        {
          turnNumber: 1,
          questionText: "Private fix-it",
          whatYouSaid: "Short",
          whatWasMissing: "Missing detail",
          modelAnswer30s: "Model answer",
          linkedTrackId: "java",
          linkedLessonSlug: "intro",
          linkedLessonPath: "/learn",
          linkedLessonLabel: "Java",
          retryPrompt: "Retry",
        },
      ],
      reviewFlags: { tabSwitches: 2, unusualPauses: 1, status: "needs_review" },
      expiresAt: null,
    });
  }

  it("enforces owner-only Idea Card creation and returns it on GET /api/camera/[id]", async () => {
    const owner = upsertOAuthStudent({
      provider: "google",
      oauthId: "p2-owner",
      email: "p2owner@vit.ac.in",
      name: "Aarav Patel",
      emailVerified: true,
    });
    const other = upsertOAuthStudent({
      provider: "google",
      oauthId: "p2-other",
      email: "p2other@vit.ac.in",
      name: "Priya Rao",
      emailVerified: true,
    });
    const ownerCookie = `roleloop_session=${signSessionToken({ id: owner.id, type: "student" })}`;
    const otherCookie = `roleloop_session=${signSessionToken({ id: other.id, type: "student" })}`;

    await seedSubmission({
      id: "sub-idea-1",
      userId: owner.id,
      mode: "pitch",
      visibility: "public",
      isPinned: true,
      overall: 85,
    });

    const unauth = await postIdeaCard(
      reqJson("http://localhost/api/camera/sub-idea-1/idea-card", "POST", {
        title: "Queue Predictor",
        problem: "Long lines in campus mess at peak hours",
        solution: "Predict queue length from historical check-in data",
      }),
      { params: Promise.resolve({ id: "sub-idea-1" }) }
    );
    expect(unauth.status).toBe(401);

    const forbidden = await postIdeaCard(
      reqJson(
        "http://localhost/api/camera/sub-idea-1/idea-card",
        "POST",
        {
          title: "Hijack Attempt",
          problem: "Trying to edit another student card",
          solution: "Should be blocked by ownership check",
        },
        otherCookie
      ),
      { params: Promise.resolve({ id: "sub-idea-1" }) }
    );
    expect(forbidden.status).toBe(403);

    const ok = await postIdeaCard(
      reqJson(
        "http://localhost/api/camera/sub-idea-1/idea-card",
        "POST",
        {
          title: "Mess Queue Predictor",
          problem: "Students wait 25 minutes during peak lunch rush",
          solution: "Built a Redis-backed live counter with 10-min forecast",
          architectureNote: "Spring Boot + Redis + React",
          targetImpact: "Saves 10 min per student daily",
          tags: ["Java", "Redis", "React"],
        },
        ownerCookie
      ),
      { params: Promise.resolve({ id: "sub-idea-1" }) }
    );
    expect(ok.status).toBe(200);

    const detail = await getClip(
      reqJson("http://localhost/api/camera/sub-idea-1", "GET", undefined, ownerCookie),
      { params: Promise.resolve({ id: "sub-idea-1" }) }
    );
    expect(detail.status).toBe(200);
    const detailJson = (await detail.json()) as {
      ideaCard: { title: string; tags: string[] } | null;
    };
    expect(detailJson.ideaCard?.title).toBe("Mess Queue Predictor");
    expect(detailJson.ideaCard?.tags).toEqual(["Java", "Redis", "React"]);
  });

  it("handles feedback chip toggle uniqueness, self-vote block, reports & superadmin moderation", async () => {
    const owner = upsertOAuthStudent({
      provider: "google",
      oauthId: "p4-owner",
      email: "p4owner@vit.ac.in",
      name: "Meera Nair",
      emailVerified: true,
    });
    const peer = upsertOAuthStudent({
      provider: "google",
      oauthId: "p4-peer",
      email: "p4peer@vit.ac.in",
      name: "Rohan Verma",
      emailVerified: true,
    });
    const ownerCookie = `roleloop_session=${signSessionToken({ id: owner.id, type: "student" })}`;
    const peerCookie = `roleloop_session=${signSessionToken({ id: peer.id, type: "student" })}`;
    const adminCookie = `roleloop_session=${signSessionToken({ id: "superadmin", type: "superadmin" })}`;

    await seedSubmission({
      id: "sub-pub-1",
      userId: owner.id,
      visibility: "public",
      isPinned: true,
      overall: 80,
    });

    // Self-vote blocked
    const selfRes = await postFeedback(
      reqJson("http://localhost/api/camera/sub-pub-1/feedback", "POST", { chipType: "clear_explanation" }, ownerCookie),
      { params: Promise.resolve({ id: "sub-pub-1" }) }
    );
    expect(selfRes.status).toBe(400);

    // Toggle on -> 1
    const onRes = await postFeedback(
      reqJson("http://localhost/api/camera/sub-pub-1/feedback", "POST", { chipType: "clear_explanation" }, peerCookie),
      { params: Promise.resolve({ id: "sub-pub-1" }) }
    );
    expect(onRes.status).toBe(200);
    const onJson = (await onRes.json()) as { active: boolean; counts: { clear_explanation: number } };
    expect(onJson.active).toBe(true);
    expect(onJson.counts.clear_explanation).toBe(1);

    // Toggle off -> 0
    const offRes = await postFeedback(
      reqJson("http://localhost/api/camera/sub-pub-1/feedback", "POST", { chipType: "clear_explanation" }, peerCookie),
      { params: Promise.resolve({ id: "sub-pub-1" }) }
    );
    const offJson = (await offRes.json()) as { active: boolean; counts: { clear_explanation: number } };
    expect(offJson.active).toBe(false);
    expect(offJson.counts.clear_explanation).toBe(0);

    // Report creation
    const repRes = await postReport(
      reqJson("http://localhost/api/camera/sub-pub-1/report", "POST", { reason: "Off-topic audio content" }, peerCookie),
      { params: Promise.resolve({ id: "sub-pub-1" }) }
    );
    expect(repRes.status).toBe(201);
    const repJson = (await repRes.json()) as { report: { id: string } };

    // Student blocked from moderation queue
    expect((await getReports(reqJson("http://localhost/api/camera/reports", "GET", undefined, peerCookie))).status).toBe(403);
    expect((await getReports(reqJson("http://localhost/api/camera/reports", "GET"))).status).toBe(401);

    // Superadmin can list & resolve report
    const adminList = await getReports(reqJson("http://localhost/api/camera/reports", "GET", undefined, adminCookie));
    expect(adminList.status).toBe(200);
    const listJson = (await adminList.json()) as { reports: Array<{ id: string; status: string }> };
    expect(listJson.reports.some((r) => r.id === repJson.report.id && r.status === "open")).toBe(true);

    const resolveRes = await patchReport(
      reqJson("http://localhost/api/camera/reports", "PATCH", { reportId: repJson.report.id, status: "reviewed" }, adminCookie)
    );
    expect(resolveRes.status).toBe(200);
  });

  it("isolates Spotlight, Merit Rank (40/30/20/10) and Recruiter Reels from private/unpinned clips", async () => {
    const inst = listInstitutions()[0];
    const student = upsertOAuthStudent({
      provider: "google",
      oauthId: "p3-student",
      email: "p3student@vit.ac.in",
      name: "Kiran Desai",
      emailVerified: true,
    });
    const peer = upsertOAuthStudent({
      provider: "google",
      oauthId: "p3-peer",
      email: "p3peer@vit.ac.in",
      name: "Sneha Iyer",
      emailVerified: true,
    });
    if (inst) {
      student.institutionId = inst.id;
      student.college = inst.name;
    }
    const peerCookie = `roleloop_session=${signSessionToken({ id: peer.id, type: "student" })}`;

    await seedSubmission({
      id: "sub-priv",
      userId: student.id,
      visibility: "private",
      isPinned: true,
      overall: 99,
    });
    await seedSubmission({
      id: "sub-unpinned",
      userId: student.id,
      visibility: "public",
      isPinned: false,
      overall: 95,
    });
    await seedSubmission({
      id: "sub-tech-pub",
      userId: student.id,
      mode: "tech_interview",
      visibility: "public",
      isPinned: true,
      overall: 80,
    });
    await seedSubmission({
      id: "sub-pitch-pub",
      userId: student.id,
      mode: "pitch",
      visibility: "public",
      isPinned: true,
      overall: 90,
    });

    // Give 2 unique peer signals on sub-tech-pub (worth 20 peerScore -> 2 merit pts)
    await postFeedback(
      reqJson("http://localhost/api/camera/sub-tech-pub/feedback", "POST", { chipType: "clear_explanation" }, peerCookie),
      { params: Promise.resolve({ id: "sub-tech-pub" }) }
    );
    await postFeedback(
      reqJson("http://localhost/api/camera/sub-tech-pub/feedback", "POST", { chipType: "learned_something" }, peerCookie),
      { params: Promise.resolve({ id: "sub-tech-pub" }) }
    );

    // Spotlight only returns pinned + public, and never exposes reviewFlags/fixItCards
    const spotRes = await getSpotlight(new Request("http://localhost/api/spotlight?limit=10"));
    const spotJson = (await spotRes.json()) as {
      items: Array<{ id: string; reviewFlags?: unknown; fixItCards?: unknown }>;
    };
    const spotIds = spotJson.items.map((i) => i.id).sort();
    expect(spotIds).toEqual(["sub-pitch-pub", "sub-tech-pub"]);
    expect(spotJson.items[0]?.reviewFlags).toBeUndefined();
    expect(spotJson.items[0]?.fixItCards).toBeUndefined();

    // Merit Rank requires auth (401 unauthenticated)
    const meritUnauth = await getMeritLeaderboard(new Request("http://localhost/api/leaderboard/merit"));
    expect(meritUnauth.status).toBe(401);

    // Merit Rank = 0.4 * 0 (no tasks yet) + 0.3 * 99 (best non-pitch pinned) + 0.2 * 90 + 0.1 * 20
    // = 0 + 29.7 + 18 + 2 = 49.7 -> rounded 50
    const meritRes = await getMeritLeaderboard(
      new Request("http://localhost/api/leaderboard/merit", { headers: { cookie: peerCookie } })
    );
    const meritJson = (await meritRes.json()) as {
      entries: Array<{ username: string; interviewScore: number; pitchScore: number; peerScore: number; meritScore: number }>;
    };
    const entry = meritJson.entries.find((e) => e.username === student.githubUsername);
    expect(entry).toBeDefined();
    expect(entry?.interviewScore).toBe(99);
    expect(entry?.pitchScore).toBe(90);
    expect(entry?.peerScore).toBe(20);
    expect(entry?.meritScore).toBe(50);

    // Recruiter reels exclude private & unpinned clips
    if (inst) {
      const reelRes = await getRecruiterReels(
        new Request(`http://localhost/api/recruiter/${inst.code}/reels`),
        { params: Promise.resolve({ code: inst.code }) }
      );
      expect(reelRes.status).toBe(200);
      const reelJson = (await reelRes.json()) as {
        reels: Array<{ id: string; reviewFlags?: unknown; fixItCards?: unknown }>;
      };
      expect(reelJson.reels.map((r) => r.id).sort()).toEqual(["sub-pitch-pub", "sub-tech-pub"]);
      expect(reelJson.reels[0]?.reviewFlags).toBeUndefined();
      expect(reelJson.reels[0]?.fixItCards).toBeUndefined();
    }
  });
});
