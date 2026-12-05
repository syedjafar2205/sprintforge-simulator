import { NextResponse } from "next/server";
import type { RoleId } from "../../../domain/types";
import { addStandup, getGroupWorkspace } from "../../../repositories/store";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const groupId = searchParams.get("groupId") ?? "group-alpha";
  const ws = getGroupWorkspace(groupId);
  return NextResponse.json({ standups: ws.standups });
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      sprintId: string;
      userId: string;
      roleId: RoleId;
      yesterday: string;
      today: string;
      blocker: string;
    };
    const standup = addStandup(body);
    return NextResponse.json({ standup }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to save standup" },
      { status: 400 }
    );
  }
}
