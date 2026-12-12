import { NextResponse } from "next/server";
import { ROLE_CATALOG } from "../../../domain/roles";
import {
  isSafeHttpsUrl,
  parseBoundedJson,
  readVerifiedSessionFromRequest,
  sanitizeText,
} from "../../../domain/security";
import { checkDistributedRateLimit } from "../../../repositories/auth-state";
import type { CareerTrackId, RoleId, User } from "../../../domain/types";
import { CAREER_TRACKS } from "../../../domain/progression";
import { enforceStudentPlanAccess } from "../../../lib/plan-guard";
import {
  buildRoomRosterSlots,
  canSessionAccessGroupTarget,
  cheerRollingRoom,
  createGroup,
  findGroupByInviteCode,
  flushPendingPgWrites,
  getGroupWorkspace,
  getRollingRoomsDirectory,
  getStudentDailyWorkspace,
  hydrateGroupBundleFromPostgres,
  hydrateGroupsSummaryFromPostgres,
  hydrateStoreFromPostgres,
  hydrateUserByIdFromPostgres,
  joinGroupWithRole,
  listGroups,
  listUsers,
  mergeStudentToActiveRoom,
  quickMatchStudentToRollingRoom,
  selectStudentRoleAndJoinRoom,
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
  if (!(await checkDistributedRateLimit(`groups-get:${session.id}`, 180, 60_000))) {
    return NextResponse.json(
      { error: "Too many squad requests. Please wait a moment." },
      { status: 429 }
    );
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
        rosterSlots: buildRoomRosterSlots(groupId),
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
  const rollingRooms = getRollingRoomsDirectory(callerInstId || "inst-open-cohort");
  return NextResponse.json({
    groups: scopedGroups,
    users: scopedUsers.map(toPublicTeammateSummary),
    rollingRooms,
  });
}

export async function POST(request: Request) {
  const session = readVerifiedSessionFromRequest(request);
  if (!session) {
    return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  }
  if (!(await checkDistributedRateLimit(`groups-get:${session.id}`, 180, 60_000))) {
    return NextResponse.json(
      { error: "Too many squad requests. Please wait a moment." },
      { status: 429 }
    );
  }
  if (!(await checkDistributedRateLimit(`groups-post:${session.id}`, 60, 60_000))) {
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
      action:
        | "create"
        | "join"
        | "join_by_invite"
        | "quick_match"
        | "select_role"
        | "merge_room"
        | "cheer";
      name?: string;
      mentorId?: string;
      githubRepoUrl?: string;
      isOpenTeam?: boolean;
      inviteCode?: string;
      groupId?: string;
      userId?: string;
      roleId?: RoleId;
      preferredTrack?: CareerTrackId;
    }>(request, 32_768);
    if (!parsedReq.ok) {
      return NextResponse.json({ error: parsedReq.error }, { status: parsedReq.status });
    }
    const body = parsedReq.data;

    if (body.action === "join" && body.groupId) {
      const ok = await hydrateGroupBundleFromPostgres(body.groupId);
      if (!ok && !process.env.DATABASE_URL) await hydrateStoreFromPostgres();
    } else if (
      body.action === "join_by_invite" ||
      body.action === "quick_match" ||
      body.action === "select_role" ||
      body.action === "merge_room" ||
      body.action === "cheer"
    ) {
      const ok = await hydrateGroupsSummaryFromPostgres();
      if (!ok) await hydrateStoreFromPostgres();
    } else {
      await hydrateStoreFromPostgres();
    }

    const caller =
      session.type === "student"
        ? listUsers().find((u) => u.id === session.id)
        : null;

    if (body.action === "quick_match") {
      if (session.type !== "student") {
        return NextResponse.json(
          { error: "Student session required for Quick Match" },
          { status: 403 }
        );
      }
      const track =
        body.preferredTrack && body.preferredTrack in CAREER_TRACKS
          ? body.preferredTrack
          : undefined;
      const matched = quickMatchStudentToRollingRoom(session.id, track);
      await flushPendingPgWrites();
      return NextResponse.json({
        ...matched,
        workspace: getStudentDailyWorkspace(session.id),
      });
    }

    if (body.action === "select_role") {
      if (session.type !== "student") {
        return NextResponse.json(
          { error: "Student session required to select a role" },
          { status: 403 }
        );
      }
      if (!body.roleId || !(body.roleId in ROLE_CATALOG)) {
        return NextResponse.json(
          { error: "Please choose a valid engineering role" },
          { status: 400 }
        );
      }
      const matched = selectStudentRoleAndJoinRoom(session.id, body.roleId);
      await flushPendingPgWrites();
      return NextResponse.json(matched);
    }

    if (body.action === "merge_room") {
      if (session.type !== "student") {
        return NextResponse.json(
          { error: "Student session required for room merge" },
          { status: 403 }
        );
      }
      const res = mergeStudentToActiveRoom(session.id);
      await flushPendingPgWrites();
      return NextResponse.json({
        ...res,
        workspace: getStudentDailyWorkspace(session.id),
      });
    }

    if (body.action === "cheer") {
      if (!body.groupId) {
        return NextResponse.json({ error: "groupId is required" }, { status: 400 });
      }
      if (!canSessionAccessGroupTarget(session, { groupId: body.groupId })) {
        return NextResponse.json(
          { error: "Access denied for this room" },
          { status: 403 }
        );
      }
      const group = cheerRollingRoom(body.groupId, session.id);
      await flushPendingPgWrites();
      return NextResponse.json({ group });
    }

    if (body.action === "create") {
      if (session.type === "student" && body.isOpenTeam === false) {
        const proErr = enforceStudentPlanAccess(session, "pro_projects");
        if (proErr) return proErr;
      }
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
      if (!(await checkDistributedRateLimit(`invite-lookup:${session.id}`, 30, 60_000))) {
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
