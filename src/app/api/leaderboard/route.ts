import { NextResponse } from "next/server";
import { readVerifiedSessionFromRequest } from "../../../domain/security";
import { checkDistributedRateLimit } from "../../../repositories/auth-state";
import {
  ensurePostgresSeededOnce,
  getStudentLeaderboardSnapshot,
  hydrateStudentWorkspaceFromPostgres,
} from "../../../repositories/store";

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

  const ok = await hydrateStudentWorkspaceFromPostgres(session.id);
  if (!ok) {
    await ensurePostgresSeededOnce();
  }

  const snapshot = getStudentLeaderboardSnapshot(session.id);
  return NextResponse.json(
    { ok: true, ...snapshot },
    { status: 200, headers: { "Cache-Control": "no-store, max-age=0" } }
  );
}
