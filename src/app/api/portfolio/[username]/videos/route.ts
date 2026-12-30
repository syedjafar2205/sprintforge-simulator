import { NextResponse } from "next/server";
import {
  extractClientIpAddress,
  readVerifiedSessionFromRequest,
} from "../../../../../domain/security";
import { createR2PlaybackUrl } from "../../../../../lib/r2-storage";
import { checkDistributedRateLimit } from "../../../../../repositories/auth-state";
import {
  getIdeaCardBySubmissionId,
  getVideoFeedbackSummary,
  listPortfolioVideosForViewer,
  listTurnsBySubmission,
} from "../../../../../repositories/camera-store";
import {
  getPortfolioByUsername,
  hydratePortfolioByUsernameFromPostgres,
} from "../../../../../repositories/store";

export async function GET(
  request: Request,
  context: { params: Promise<{ username: string }> }
) {
  const clientIp = extractClientIpAddress(request) ?? "local-client";
  if (!(await checkDistributedRateLimit(`portfolio-videos:${clientIp}`, 120, 60_000))) {
    return NextResponse.json({ error: "Rate limit exceeded." }, { status: 429 });
  }
  const { username } = await context.params;
  await hydratePortfolioByUsernameFromPostgres(username);
  const portfolio = getPortfolioByUsername(username);
  if (!portfolio) {
    return NextResponse.json({ error: "Portfolio not found" }, { status: 404 });
  }

  const session = readVerifiedSessionFromRequest(request);
  const isOwner = session?.type === "student" && session.id === portfolio.user.id;
  const isRecruiterOrAdmin =
    session?.type === "superadmin" ||
    (session?.type === "institute" &&
      Boolean(portfolio.user.institutionId) &&
      session.id === portfolio.user.institutionId);

  const viewerRole = isOwner
    ? "owner"
    : isRecruiterOrAdmin
      ? "recruiter_or_admin"
      : "public";

  const subs = await listPortfolioVideosForViewer(portfolio.user.id, viewerRole);
  const videos = await Promise.all(
    subs.map(async (sub) => {
      const [turns, playbackUrl, ideaCard, feedback] = await Promise.all([
        listTurnsBySubmission(sub.id),
        createR2PlaybackUrl(sub.r2Key, {
          isPublic: sub.visibility === "public",
          expiresInSec: 1800,
        }),
        getIdeaCardBySubmissionId(sub.id),
        getVideoFeedbackSummary(sub.id, session?.type === "student" ? session.id : null),
      ]);
      return {
        id: sub.id,
        mode: sub.mode,
        confidenceLevel: sub.confidenceLevel,
        personaId: sub.personaId,
        domain: sub.domain,
        durationSeconds: sub.durationSeconds,
        visibility: sub.visibility,
        isPinned: sub.isPinned,
        rubricJson: sub.rubricJson,
        transcript: sub.transcript,
        fixItCards: isOwner ? sub.fixItCards : [],
        ideaCard,
        feedbackCounts: feedback.counts,
        createdAt: sub.createdAt,
        playbackUrl,
        turns: turns.map((t) => ({
          turnNumber: t.turnNumber,
          questionText: t.questionText,
          answerText: t.answerText,
          timestampSec: t.timestampSec,
          durationSec: t.durationSec,
        })),
      };
    })
  );

  return NextResponse.json({ ok: true, videos });
}
