import { NextResponse } from "next/server";
import {
  listNotifications,
  markNotificationsRead,
} from "../../../repositories/store";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const userId = searchParams.get("userId") ?? "u-fe-1";
  return NextResponse.json({ notifications: listNotifications(userId) });
}

export async function POST(request: Request) {
  const body = (await request.json()) as { userId?: string };
  const userId = body.userId ?? "u-fe-1";
  return NextResponse.json({ notifications: markNotificationsRead(userId) });
}
