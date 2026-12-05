import { NextResponse } from "next/server";
import {
  readVerifiedSessionFromRequest,
  sanitizeText,
} from "../../../domain/security";
import type { RoleId } from "../../../domain/types";
import {
  addStandup,
  getGroupWorkspace,
  hydrateStoreFromPostgres,
} from "../../../repositories/store";

export async function GET(request: Request) {
  await hydrateStoreFromPostgres();
  const session = readVerifiedSessionFromRequest(request);
  if (!session) {
    return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  }
  const { searchParams } = new URL(request.url);
  const groupId = searchParams.get("groupId") ?? "group-alpha";
  const ws = getGroupWorkspace(groupId);
  return NextResponse.json({ standups: ws.standups });
}

export async function POST(request: Request) {
  await hydrateStoreFromPostgres();
  const session = readVerifiedSessionFromRequest(request);
  if (!session || session.type !== "student") {
    return NextResponse.json(
      { error: "Student authentication required" },
      { status: 401 }
    );
  }
  try {
    const body = (await request.json()) as {
      sprintId: string;
      userId?: string;
      roleId: RoleId;
      yesterday: string;
      today: string;
      blocker: string;
    };
    const standup = addStandup({
      sprintId: sanitizeText(body.sprintId, 100),
      userId: session.id,
      roleId: body.roleId,
      yesterday: sanitizeText(body.yesterday, 1000),
      today: sanitizeText(body.today, 1000),
      blocker: sanitizeText(body.blocker, 500),
    });
    return NextResponse.json({ standup }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to save standup" },
      { status: 400 }
    );
  }
}
