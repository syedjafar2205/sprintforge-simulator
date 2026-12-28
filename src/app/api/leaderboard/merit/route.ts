import { NextResponse } from "next/server";
import type { MeritRankEntry } from "../../../../domain/camera-types";
import { readVerifiedSessionFromRequest } from "../../../../domain/security";
import { getOrLoadCachedValue } from "../../../../lib/response-cache";
import { checkDistributedRateLimit } from "../../../../repositories/auth-state";
import { listAllReadySubmissionsForMerit } from "../../../../repositories/camera-store";
import {
  ensurePostgresSeededOnce,
  getStudentQualifierScores,
  hydrateUserByIdFromPostgres,
  listUsers,
} from "../../../../repositories/store";

const MERIT_CACHE_KEY = "merit:leaderboard:v1";
const MERIT_CACHE_TTL_MS = 60_000;

function safeDisplayName(name: string, username: string): string {
  const cleaned = name.replace(/\s*\(Interactive Demo\)/gi, "").trim();
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0]} ${parts[parts.length - 1]![0]?.toUpperCase() ?? ""}.`;
  }
  return cleaned || username || "Learner";
}

/**
 * Verified Merit Rank — strictly separate from Campus XP / likes.
 * Weights: 40% Qualifier/Tasks + 30% Talking Camera Interview + 20% Pitch/Idea Card + 10% Peer Signal.
 */
export async function GET(request: Request) {
  const session = readVerifiedSessionFromRequest(request);
  if (!session) {
    return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  }
  const allowed = await checkDistributedRateLimit(`merit:${session.id}`, 60, 60_000);
  if (!allowed) {
    return NextResponse.json({ error: "Rate limit exceeded. Please wait a minute." }, { status: 429 });
  }
  const payload = await getOrLoadCachedValue<{ entries: MeritRankEntry[]; totalRanked: number }>(
    MERIT_CACHE_KEY,
    MERIT_CACHE_TTL_MS,
    async () => {
      await ensurePostgresSeededOnce();
      const [{ submissions, ideaCardSubmissionIds, peerChipsByUser }] = await Promise.all([
        listAllReadySubmissionsForMerit(),
      ]);

      const knownUsers = new Map(listUsers().map((u) => [u.id, u]));
      const missingIds = Array.from(new Set(submissions.map((s) => s.userId))).filter(
        (id) => !knownUsers.has(id)
      );
      if (missingIds.length > 0) {
        const hydrated = await Promise.all(
          missingIds.map((id) => hydrateUserByIdFromPostgres(id))
        );
        for (const u of hydrated) {
          if (u) knownUsers.set(u.id, u);
        }
      }

      const studentsById = new Map(
        Array.from(knownUsers.values())
          .filter((u) => u.userType === "student" && !u.isSandboxTester)
          .map((u) => [u.id, u])
      );

      // Only include students who have at least one pinned verified interview/pitch or qualifier activity
      const candidateIds = new Set<string>();
      const bestInterviewByUser = new Map<string, number>();
      const bestPitchByUser = new Map<string, number>();
      const pinnedCountByUser = new Map<string, number>();
      const hasIdeaCardByUser = new Map<string, boolean>();

      for (const sub of submissions) {
        if (!studentsById.has(sub.userId)) continue;
        candidateIds.add(sub.userId);
        pinnedCountByUser.set(sub.userId, (pinnedCountByUser.get(sub.userId) ?? 0) + 1);
        const overall = sub.rubricJson?.overall ?? 0;
        const hasIdea = ideaCardSubmissionIds.has(sub.id);
        if (hasIdea) hasIdeaCardByUser.set(sub.userId, true);

        if (sub.mode === "pitch" || hasIdea) {
          bestPitchByUser.set(sub.userId, Math.max(bestPitchByUser.get(sub.userId) ?? 0, overall));
        }
        if (sub.mode !== "pitch") {
          bestInterviewByUser.set(
            sub.userId,
            Math.max(bestInterviewByUser.get(sub.userId) ?? 0, overall)
          );
        }
      }

      const qualifierMap = getStudentQualifierScores(Array.from(candidateIds));

      const ranked: Omit<MeritRankEntry, "rank">[] = [];
      for (const uid of candidateIds) {
        const user = studentsById.get(uid)!;
        const qualifierScore = Math.round(qualifierMap.get(uid) ?? 0);
        const interviewScore = Math.round(bestInterviewByUser.get(uid) ?? 0);
        const pitchScore = Math.round(bestPitchByUser.get(uid) ?? 0);
        const peerChips = peerChipsByUser.get(uid) ?? 0;
        const peerScore = Math.min(100, peerChips * 10);

        const meritScore = Math.round(
          qualifierScore * 0.4 +
            interviewScore * 0.3 +
            pitchScore * 0.2 +
            peerScore * 0.1
        );

        ranked.push({
          userId: uid,
          name: safeDisplayName(user.name, user.githubUsername),
          username: user.githubUsername,
          collegeName: (user.college || "Open Cohort").trim(),
          qualifierScore,
          interviewScore,
          pitchScore,
          peerScore,
          meritScore,
          pinnedVideos: pinnedCountByUser.get(uid) ?? 0,
          hasIdeaCard: Boolean(hasIdeaCardByUser.get(uid)),
        });
      }

      ranked.sort(
        (a, b) =>
          b.meritScore - a.meritScore ||
          b.interviewScore - a.interviewScore ||
          b.pitchScore - a.pitchScore ||
          a.username.localeCompare(b.username)
      );

      const entries: MeritRankEntry[] = ranked.slice(0, 50).map((item, idx) => ({
        ...item,
        rank: idx + 1,
      }));
      return { entries, totalRanked: ranked.length };
    }
  );

  return NextResponse.json(
    { ok: true, ...payload },
    { headers: { "Cache-Control": "private, max-age=15, stale-while-revalidate=30" } }
  );
}
