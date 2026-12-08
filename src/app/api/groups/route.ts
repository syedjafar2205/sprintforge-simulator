import { NextResponse } from "next/server";
import { ROLE_CATALOG } from "../../../domain/roles";
import {
  checkRateLimit,
  isSafeHttpsUrl,
  parseBoundedJson,
  readVerifiedSessionFromRequest,
  sanitizeText,
} from "../../../domain/security";
import type { RoleId, User } from "../../../domain/types";
import { enforceStudentPlanAccess } from "../../../lib/plan-guard";
import {
  canSessionAccessGroupTarget,
  createGroup,
  findGroupByInviteCode,
  flushPendingPgWrites,
  getGroupWorkspace,
  hydrateGroupBundleFromPostgres,
  hydrateGroupsSummaryFromPostgres,
  hydrateStoreFromPostgres,
  hydrateUserByIdFromPostgres,
  joinGroupWithRole,
  listGroups,
  listUsers,
} from "../../../repositories/store";

function toPublicTeammateSummary(u: User) {
  return {
    id: u.id,
    name: u.name,
    userType: u.userType,
    githubUsername: u.githubUsername,
    college: u.college,
    department: u.department,
    graduationYear: u.graduationYear,
  };
}

export async function GET(request: Request) {
  const session = readVerifiedSessionFromRequest(request);
  if (!session) {
    return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  }
  const { searchParams } = new URL(request.url);
  const groupId = searchParams.get("groupId");
  if (groupId) {
    const [scopedGroupOk, scopedUser] = await Promise.all([
      hydrateGroupBundleFromPostgres(groupId),
      session.type === "student" ? hydrateUserByIdFromPostgres(session.id) : Promise.resolve(null),
    ]);
    if (!scopedGroupOk || (session.type === "student" && !scopedUser)) {
      await hydrateStoreFromPostgres();
    }
  } else {
    const [summaryOk, scopedUser] = await Promise.all([
      hydrateGroupsSummaryFromPostgres(),
      session.type === "student" ? hydrateUserByIdFromPostgres(session.id) : Promise.resolve(null),
    ]);
    if (!summaryOk || (session.type === "student" && !scopedUser)) {
      await hydrateStoreFromPostgres();
    }
  }
  const blockedGet = enforceStudentPlanAccess(session);
  if (blockedGet) return blockedGet;
  const caller =
    session.type === "student"
      ? listUsers().find((u) => u.id === session.id)
      : null;
  const callerInstId =
    session.type === "institute"
      ? session.id
      : caller?.institutionId;

  if (groupId) {
    try {
      const ws = getGroupWorkspace(groupId);
      if (
        session.type !== "superadmin" &&
        callerInstId &&
        ws.group.institutionId !== callerInstId &&
        !ws.group.isOpenTeam
      ) {
        return NextResponse.json({ error: "Access denied for this squad" }, { status: 403 });
      }
      return NextResponse.json({
        ...ws,
        users: ws.users.map(toPublicTeammateSummary),
      });
    } catch (err) {
      return NextResponse.json(
        { error: err instanceof Error ? err.message : "Group not found" },
        { status: 404 }
      );
    }
  }
  const allGroups = listGroups();
  const scopedGroups =
    session.type === "superadmin"
      ? allGroups
      : callerInstId
        ? allGroups.filter(
            (g) => g.institutionId === callerInstId || g.isOpenTeam
          )
        : allGroups.filter((g) => g.isOpenTeam);
  const scopedUsers =
    session.type === "superadmin"
      ? listUsers()
      : callerInstId
        ? listUsers().filter(
            (u) => u.institutionId === callerInstId || u.id === session.id
          )
        : listUsers().filter((u) => u.id === session.id);
  return NextResponse.json({
    groups: scopedGroups,
    users: scopedUsers.map(toPublicTeammateSummary),
  });
}

export async function POST(request: Request) {
  const session = readVerifiedSessionFromRequest(request);
  if (!session) {
    return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  }
  if (!checkRateLimit(`groups-post:${session.id}`, 60, 60_000)) {
    return NextResponse.json(
      { error: "Rate limit exceeded. Please wait a minute." },
      { status: 429 }
    );
  }
  if (session.type === "student") {
    await hydrateUserByIdFromPostgres(session.id);
  }
  const blockedPost = enforceStudentPlanAccess(session);
  if (blockedPost) return blockedPost;
  try {
    const parsedReq = await parseBoundedJson<{
      action: "create" | "join" | "join_by_invite";
      name?: string;
      mentorId?: string;
      githubRepoUrl?: string;
      isOpenTeam?: boolean;
      inviteCode?: string;
      groupId?: string;
      userId?: string;
      roleId?: RoleId;
    }>(request, 32_768);
    if (!parsedReq.ok) {
      return NextResponse.json({ error: parsedReq.error }, { status: parsedReq.status });
    }
    const body = parsedReq.data;

    if (body.action === "join" && body.groupId) {
      const ok = await hydrateGroupBundleFromPostgres(body.groupId);
      if (!ok) await hydrateStoreFromPostgres();
    } else if (body.action === "join_by_invite") {
      const ok = await hydrateGroupsSummaryFromPostgres();
      if (!ok) await hydrateStoreFromPostgres();
    } else {
      await hydrateStoreFromPostgres();
    }

    const caller =
      session.type === "student"
        ? listUsers().find((u) => u.id === session.id)
        : null;

    if (body.action === "create") {
      if (!body.name?.trim()) {
        return NextResponse.json({ error: "name is required" }, { status: 400 });
      }
      const repoUrl =
        body.githubRepoUrl?.trim() ||
        "https://github.com/roleloop-templates/shopfast";
      if (!isSafeHttpsUrl(repoUrl)) {
        return NextResponse.json(
          { error: "Invalid repository URL scheme; must be https://" },
          { status: 400 }
        );
      }
      const ownerInstId =
        session.type === "institute"
          ? session.id
          : caller?.institutionId;
      const created = createGroup({
        name: sanitizeText(body.name, 120),
        mentorId: session.id,
        institutionId: ownerInstId,
        githubRepoUrl: repoUrl,
        isOpenTeam: session.type === "student" ? Boolean(body.isOpenTeam ?? true) : Boolean(body.isOpenTeam),
      });
      await flushPendingPgWrites();
      return NextResponse.json(created, { status: 201 });
    }

    if (body.action === "join_by_invite") {
      if (!checkRateLimit(`invite-lookup:${session.id}`, 30, 60_000)) {
        return NextResponse.json(
          { error: "Too many invite lookups. Please wait a minute." },
          { status: 429 }
        );
      }
      if (!body.inviteCode?.trim()) {
        return NextResponse.json(
          { error: "inviteCode is required" },
          { status: 400 }
        );
      }
      const group = findGroupByInviteCode(sanitizeText(body.inviteCode, 40));
      if (!canSessionAccessGroupTarget(session, { groupId: group.id })) {
        return NextResponse.json(
          { error: "Access denied for this institution's squad" },
          { status: 403 }
        );
      }
      return NextResponse.json({ group });
    }

    if (body.action === "join") {
      const targetUserId = session.type === "student" ? session.id : body.userId;
      if (!body.groupId || !targetUserId || !body.roleId) {
        return NextResponse.json(
          { error: "groupId, userId, and roleId are required" },
          { status: 400 }
        );
      }
      if (!(body.roleId in ROLE_CATALOG)) {
        return NextResponse.json({ error: "Invalid roleId" }, { status: 400 });
      }
      if (session.type === "institute") {
        const targetStudent = listUsers().find((u) => u.id === targetUserId);
        if (!targetStudent || targetStudent.institutionId !== session.id) {
          return NextResponse.json(
            { error: "Student does not belong to your institution" },
            { status: 403 }
          );
        }
      }
      if (!canSessionAccessGroupTarget(session, { groupId: body.groupId })) {
        return NextResponse.json(
          { error: "Access denied for this institution's squad" },
          { status: 403 }
        );
      }
      const membership = joinGroupWithRole(body.groupId, targetUserId, body.roleId);
      await flushPendingPgWrites();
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
