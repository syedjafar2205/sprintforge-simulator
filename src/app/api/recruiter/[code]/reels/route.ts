import { NextResponse } from "next/server";
import { extractClientIpAddress } from "../../../../../domain/security";
import { createR2PlaybackUrl } from "../../../../../lib/r2-storage";
import { NO_STORE_HEADERS } from "../../../../../lib/razorpay-checkout-handlers";
import { checkDistributedRateLimit } from "../../../../../repositories/auth-state";
import {
  listIdeaCardsBySubmissionIds,
  listRecruiterReelVideosForUsers,
  listVideoFeedbackSummariesBySubmissionIds,
} from "../../../../../repositories/camera-store";
import {
  getRecruiterShortlistByCode,
  hydrateInstitutionFromPostgres,
  listUsers,
} from "../../../../../repositories/store";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ code: string }> }
) {
  const ip = extractClientIpAddress(request) || "local-client";
  const allowed = await checkDistributedRateLimit(`recruiter-reels:${ip}`, 45, 60_000);
  if (!allowed) {
    return NextResponse.json(
      { error: "Too many reel requests. Please wait a minute." },
      { status: 429, headers: NO_STORE_HEADERS }
    );
  }

  const { code } = await params;
  const cleanCode = decodeURIComponent(code ?? "").trim();
  if (!/^[A-Za-z0-9_-]{2,40}$/.test(cleanCode)) {
    return NextResponse.json(
      { error: "Invalid campus code format" },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  await hydrateInstitutionFromPostgres(cleanCode);
  const shortlist = getRecruiterShortlistByCode(cleanCode);
  if (!shortlist) {
    return NextResponse.json(
      { error: "Campus code not found" },
      { status: 404, headers: NO_STORE_HEADERS }
    );
  }

  const candidateByUsername = new Map(
    shortlist.candidates.map((c) => [c.githubUsername.toLowerCase(), c])
  );
  const users = listUsers().filter((u) =>
    candidateByUsername.has((u.githubUsername || "").toLowerCase())
  );
  const usersById = new Map(users.map((u) => [u.id, u]));
  const subs = await listRecruiterReelVideosForUsers(users.map((u) => u.id));

  const subIds = subs.map((s) => s.id);
  const [ideaMap, feedbackMap, playbackUrls] = await Promise.all([
    listIdeaCardsBySubmissionIds(subIds),
    listVideoFeedbackSummariesBySubmissionIds(subIds, null),
    Promise.all(
      subs.map((sub) =>
        createR2PlaybackUrl(sub.r2Key, {
          isPublic: sub.visibility === "public",
          expiresInSec: 1800,
        })
      )
    ),
  ]);

  const reels = subs.map((sub, idx) => {
      const owner = usersById.get(sub.userId);
      const candidate = owner
        ? candidateByUsername.get((owner.githubUsername || "").toLowerCase())
        : undefined;
      const ideaCard = ideaMap.get(sub.id) ?? null;
      const feedback = feedbackMap.get(sub.id) ?? {
        counts: { clear_explanation: 0, strong_hook: 0, learned_something: 0, build_with_me: 0 },
        myChips: [],
      };
      const playbackUrl = playbackUrls[idx] ?? null;

      // Never expose private reviewFlags or fixItCards to recruiters
      return {
        id: sub.id,
        mode: sub.mode,
        confidenceLevel: sub.confidenceLevel,
        personaId: sub.personaId,
        domain: sub.domain,
        targetRole: sub.targetRole ?? null,
        durationSeconds: sub.durationSeconds,
        visibility: sub.visibility,
        overallScore: sub.rubricJson?.overall ?? null,
        summary: sub.rubricJson?.summary ?? "",
        createdAt: sub.createdAt,
        playbackUrl,
        ideaCard,
        feedbackCounts: feedback.counts,
        candidate: {
          name: candidate?.name ?? owner?.name ?? "Candidate",
          username: candidate?.githubUsername ?? owner?.githubUsername ?? "",
          roleName: candidate?.roleName ?? "Engineer",
          graduationYear: candidate?.graduationYear ?? owner?.graduationYear ?? 0,
        },
      };
  });

  return NextResponse.json(
    {
      ok: true,
      institutionCode: shortlist.institutionCode,
      institutionName: shortlist.institutionName,
      reels,
    },
    { headers: NO_STORE_HEADERS }
  );
}
