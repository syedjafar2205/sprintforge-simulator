import { NextResponse } from "next/server";
import {
  createGroup,
  findGroupByInviteCode,
  getGroupWorkspace,
  hydrateStoreFromPostgres,
  joinGroupWithRole,
  listGroups,
  listUsers,
} from "../../../repositories/store";
import type { RoleId } from "../../../domain/types";

export async function GET(request: Request) {
  await hydrateStoreFromPostgres();
  const { searchParams } = new URL(request.url);
  const groupId = searchParams.get("groupId");
  if (groupId) {
    try {
      return NextResponse.json(getGroupWorkspace(groupId));
    } catch (err) {
      return NextResponse.json(
        { error: err instanceof Error ? err.message : "Group not found" },
        { status: 404 }
      );
    }
  }
  return NextResponse.json({ groups: listGroups(), users: listUsers() });
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      action: "create" | "join" | "join_by_invite";
      name?: string;
      mentorId?: string;
      githubRepoUrl?: string;
      isOpenTeam?: boolean;
      inviteCode?: string;
      groupId?: string;
      userId?: string;
      roleId?: RoleId;
    };

    if (body.action === "create") {
      if (!body.name || !body.mentorId) {
        return NextResponse.json(
          { error: "name and mentorId are required" },
          { status: 400 }
        );
      }
      const created = createGroup({
        name: body.name,
        mentorId: body.mentorId,
        githubRepoUrl:
          body.githubRepoUrl ?? "https://github.com/sprintforge-templates/shopfast",
        isOpenTeam: body.isOpenTeam ?? false,
      });
      return NextResponse.json(created, { status: 201 });
    }

    if (body.action === "join_by_invite") {
      if (!body.inviteCode) {
        return NextResponse.json(
          { error: "inviteCode is required" },
          { status: 400 }
        );
      }
      const group = findGroupByInviteCode(body.inviteCode);
      return NextResponse.json({ group });
    }

    if (body.action === "join") {
      if (!body.groupId || !body.userId || !body.roleId) {
        return NextResponse.json(
          { error: "groupId, userId, and roleId are required" },
          { status: 400 }
        );
      }
      const membership = joinGroupWithRole(body.groupId, body.userId, body.roleId);
      return NextResponse.json({ membership }, { status: 201 });
    }

    return NextResponse.json({ error: "Invalid action" }, { status: 400 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Request failed" },
      { status: 400 }
    );
  }
}
