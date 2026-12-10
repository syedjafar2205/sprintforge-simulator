import { NextResponse } from "next/server";
import { readVerifiedSessionFromRequest } from "../../../domain/security";
import { checkDistributedRateLimit } from "../../../repositories/auth-state";
import {
  ensurePostgresSeededOnce,
  flushPendingPgWrites,
  hydrateNotificationsFromPostgres,
  listNotifications,
  markNotificationsRead,
} from "../../../repositories/store";

export async function GET(request: Request) {
  const session = readVerifiedSessionFromRequest(request);
  if (!session || session.type !== "student") {
    return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  }
  const ok = await hydrateNotificationsFromPostgres(session.id);
  if (!ok) {
    await ensurePostgresSeededOnce();
  }
  return NextResponse.json({ notifications: listNotifications(session.id) });
}

export async function POST(request: Request) {
  const session = readVerifiedSessionFromRequest(request);
  if (!session || session.type !== "student") {
    return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  }
  const allowed = await checkDistributedRateLimit(`notifs:${session.id}`, 60, 60_000);
  if (!allowed) {
    return NextResponse.json(
      { error: "Rate limit exceeded. Please wait a minute." },
      { status: 429 }
    );
  }
  const ok = await hydrateNotificationsFromPostgres(session.id);
  if (!ok) {
    await ensurePostgresSeededOnce();
  }
  const notifications = markNotificationsRead(session.id);
  await flushPendingPgWrites();
  return NextResponse.json({ notifications });
}
