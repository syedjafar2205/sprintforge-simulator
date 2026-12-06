import { NextResponse } from "next/server";
import { readVerifiedSessionFromRequest } from "../../../domain/security";
import {
  flushPendingPgWrites,
  hydrateNotificationsFromPostgres,
  hydrateStoreFromPostgres,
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
    await hydrateStoreFromPostgres();
  }
  return NextResponse.json({ notifications: listNotifications(session.id) });
}

export async function POST(request: Request) {
  const session = readVerifiedSessionFromRequest(request);
  if (!session || session.type !== "student") {
    return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  }
  const ok = await hydrateNotificationsFromPostgres(session.id);
  if (!ok) {
    await hydrateStoreFromPostgres();
  }
  const notifications = markNotificationsRead(session.id);
  await flushPendingPgWrites();
  return NextResponse.json({ notifications });
}
