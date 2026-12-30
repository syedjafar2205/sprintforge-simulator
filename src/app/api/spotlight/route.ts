import { NextResponse } from "next/server";
import {
  extractClientIpAddress,
  readVerifiedSessionFromRequest,
} from "../../../domain/security";
import { createR2PlaybackUrl } from "../../../lib/r2-storage";
import { checkDistributedRateLimit } from "../../../repositories/auth-state";
import {
  listIdeaCardsBySubmissionIds,
  listPublicSpotlightVideos,
  listVideoFeedbackSummariesBySubmissionIds,
} from "../../../repositories/camera-store";
import {
  ensurePostgresSeededOnce,
  hydrateUserByIdFromPostgres,
  listUsers,
} from "../../../repositories/store";

export async function GET(request: Request) {
  const clientIp = extractClientIpAddress(request) ?? "local-client";
  if (!(await checkDistributedRateLimit(`spotlight:${clientIp}`, 120, 60_000))) {
    return NextResponse.json({ error: "Rate limit exceeded." }, { status: 429 });
  }
  const url = new URL(request.url);
  const rawLimit = Number(url.searchParams.get("limit") ?? 12);
  const rawOffset = Number(url.searchParams.get("offset") ?? 0);
  const limit = Number.isFinite(rawLimit) ? Math.max(1, Math.min(30, Math.floor(rawLimit))) : 12;
  const offset = Number.isFinite(rawOffset) ? Math.max(0, Math.floor(rawOffset)) : 0;

  const session = readVerifiedSessionFromRequest(request);
  const viewerId = session?.type === "student" ? session.id : null;

  await ensurePostgresSeededOnce();
  const { items, total } = await listPublicSpotlightVideos(limit, offset);
  const subIds = items.map((s) => s.id);
  const ownerIds = Array.from(new Set(items.map((s) => s.userId)));

  const existingUsers = new Map(listUsers().map((u) => [u.id, u]));
  const missingOwnerIds = ownerIds.filter((id) => !existingUsers.has(id));
  const [ideaMap, feedbackMap, hydratedOwners, playbackUrls] = await Promise.all([
    listIdeaCardsBySubmissionIds(subIds),
    listVideoFeedbackSummariesBySubmissionIds(subIds, viewerId),
    Promise.all(missingOwnerIds.map((id) => hydrateUserByIdFromPostgres(id))),
    Promise.all(
      items.map((sub) => createR2PlaybackUrl(sub.r2Key, { isPublic: true, expiresInSec: 1800 }))
    ),
  ]);
  for (const u of hydratedOwners) {
    if (u) existingUsers.set(u.id, u);
  }

  const enriched = items.map((sub, idx) => {
    const ideaCard = ideaMap.get(sub.id) ?? null;
    const feedback = feedbackMap.get(sub.id) ?? {
      counts: { clear_explanation: 0, strong_hook: 0, learned_something: 0, build_with_me: 0 },
      myChips: [],
    };
    const playbackUrl = playbackUrls[idx] ?? null;
    const owner = existingUsers.get(sub.userId);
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
  });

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
