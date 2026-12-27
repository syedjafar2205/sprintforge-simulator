import { NextResponse } from "next/server";
import { readVerifiedSessionFromRequest } from "../../../domain/security";
import { getOrLoadCachedValue } from "../../../lib/response-cache";
import { checkDistributedRateLimit } from "../../../repositories/auth-state";
import {
  ensurePostgresSeededOnce,
  getStudentLeaderboardSnapshot,
  hydrateStudentWorkspaceFromPostgres,
} from "../../../repositories/store";

const LEADERBOARD_CACHE_TTL_MS = 60_000;

export async function GET(request: Request) {
  const session = readVerifiedSessionFromRequest(request);
  if (!session) {
    return NextResponse.json(
      { error: "Authentication required" },
      { status: 401, headers: { "Cache-Control": "no-store, max-age=0" } }
    );
  }

  const allowed = await checkDistributedRateLimit(`leaderboard:${session.id}`, 60, 60_000);
  if (!allowed) {
    return NextResponse.json(
      { error: "Rate limit exceeded. Please wait a minute." },
      { status: 429, headers: { "Cache-Control": "no-store, max-age=0" } }
    );
  }

  const cacheKey = `leaderboard:${session.id}`;
  const snapshot = await getOrLoadCachedValue(cacheKey, LEADERBOARD_CACHE_TTL_MS, async () => {
    const ok = await hydrateStudentWorkspaceFromPostgres(session.id);
    if (!ok) {
      await ensurePostgresSeededOnce();
    }
    return getStudentLeaderboardSnapshot(session.id);
  });

  return NextResponse.json(
    { ok: true, ...snapshot },
    {
      status: 200,
      headers: {
        "Cache-Control": "private, max-age=30, stale-while-revalidate=60",
        Vary: "Cookie",
      },
    }
  );
}
