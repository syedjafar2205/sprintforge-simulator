import { NextResponse } from "next/server";
import { readVerifiedSessionFromRequest } from "../../../domain/security";
import { getCachedValue, invalidateCachePrefix, setCachedValue } from "../../../lib/response-cache";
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
  const cacheKey = `notifs:${session.id}`;
  if (!process.env.VITEST) {
    const cached = getCachedValue<{ notifications: ReturnType<typeof listNotifications> }>(cacheKey);
    if (cached) {
      return NextResponse.json(cached);
    }
  }
  const ok = await hydrateNotificationsFromPostgres(session.id);
  if (!ok) {
    await ensurePostgresSeededOnce();
  }
  const payload = { notifications: listNotifications(session.id) };
  if (!process.env.VITEST) {
    setCachedValue(cacheKey, payload, 20_000);
  }
  return NextResponse.json(payload);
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
  invalidateCachePrefix(`notifs:${session.id}`);
  return NextResponse.json({ notifications });
}
