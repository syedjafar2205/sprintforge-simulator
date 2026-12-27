import { NextResponse } from "next/server";
import { readVerifiedSessionFromRequest } from "../../../domain/security";
import { createR2PlaybackUrl } from "../../../lib/r2-storage";
import {
  getIdeaCardBySubmissionId,
  getVideoFeedbackSummary,
  listPublicSpotlightVideos,
} from "../../../repositories/camera-store";
import { ensurePostgresSeededOnce, listUsers } from "../../../repositories/store";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const rawLimit = Number(url.searchParams.get("limit") ?? 12);
  const rawOffset = Number(url.searchParams.get("offset") ?? 0);
  const limit = Number.isFinite(rawLimit) ? Math.max(1, Math.min(30, Math.floor(rawLimit))) : 12;
  const offset = Number.isFinite(rawOffset) ? Math.max(0, Math.floor(rawOffset)) : 0;

  const session = readVerifiedSessionFromRequest(request);
  const viewerId = session?.type === "student" ? session.id : null;

  await ensurePostgresSeededOnce();
  const usersById = new Map(listUsers().map((u) => [u.id, u]));
  const { items, total } = await listPublicSpotlightVideos(limit, offset);

  const enriched = await Promise.all(
    items.map(async (sub) => {
      const [ideaCard, feedback, playbackUrl] = await Promise.all([
        getIdeaCardBySubmissionId(sub.id),
        getVideoFeedbackSummary(sub.id, viewerId),
        createR2PlaybackUrl(sub.r2Key, { isPublic: true, expiresInSec: 1800 }),
      ]);
      const owner = usersById.get(sub.userId);
      const rawName = (owner?.name || owner?.githubUsername || "Graduate Builder").trim();
      const parts = rawName.split(/\s+/).filter(Boolean);
      const displayName =
        parts.length >= 2
          ? `${parts[0]} ${parts[parts.length - 1]![0]?.toUpperCase() ?? ""}.`
          : rawName;

      // Never expose private reviewFlags, fixItCards, or owner email
      return {
        id: sub.id,
        mode: sub.mode,
        confidenceLevel: sub.confidenceLevel,
        personaId: sub.personaId,
        domain: sub.domain,
        targetRole: sub.targetRole ?? null,
        durationSeconds: sub.durationSeconds,
        overallScore: sub.rubricJson?.overall ?? null,
        summary: sub.rubricJson?.summary ?? "",
        createdAt: sub.createdAt,
        playbackUrl,
        ideaCard,
        feedback,
        owner: {
          displayName,
          username: owner?.githubUsername ?? "student",
          college: (owner?.college || "Open Cohort").trim(),
        },
      };
    })
  );

  return NextResponse.json(
    {
      ok: true,
      items: enriched,
      total,
      limit,
      offset,
      hasMore: offset + enriched.length < total,
    },
    { headers: { "Cache-Control": "private, no-store, max-age=0" } }
  );
}
