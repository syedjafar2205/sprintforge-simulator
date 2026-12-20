import { NextResponse } from "next/server";
import { readVerifiedSessionFromRequest } from "../../../domain/security";
import { getCachedValue, setCachedValue } from "../../../lib/response-cache";
import { checkDistributedRateLimit } from "../../../repositories/auth-state";
import {
  ensurePostgresSeededOnce,
  getStudentLeaderboardSnapshot,
  hydrateStudentWorkspaceFromPostgres,
} from "../../../repositories/store";

const LEADERBOARD_CACHE_TTL_MS = 20_000;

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
  const cached = getCachedValue<ReturnType<typeof getStudentLeaderboardSnapshot>>(cacheKey);
  if (cached) {
    return NextResponse.json(
      { ok: true, ...cached },
      {
        status: 200,
        headers: {
          "Cache-Control": "private, max-age=15, stale-while-revalidate=30",
          Vary: "Cookie",
        },
      }
    );
  }

  const ok = await hydrateStudentWorkspaceFromPostgres(session.id);
  if (!ok) {
    await ensurePostgresSeededOnce();
  }

  const snapshot = getStudentLeaderboardSnapshot(session.id);
  setCachedValue(cacheKey, snapshot, LEADERBOARD_CACHE_TTL_MS);
  return NextResponse.json(
    { ok: true, ...snapshot },
    {
      status: 200,
      headers: {
        "Cache-Control": "private, max-age=15, stale-while-revalidate=30",
        Vary: "Cookie",
      },
    }
  );
}
