import { NextResponse } from "next/server";
import { buildAiTeamChatReplies } from "../../../../domain/ai-teammates";
import {
  parseBoundedJson,
  readVerifiedSessionFromRequest,
  sanitizeText,
} from "../../../../domain/security";
import { checkDistributedRateLimit } from "../../../../repositories/auth-state";
import { enforceStudentPlanAccess } from "../../../../lib/plan-guard";
import {
  ensurePostgresSeededOnce,
  flushPendingPgWrites,
  getGroupWorkspace,
  getPrimaryGroupIdForStudent,
  getStudentDailyWorkspace,
  hydrateScopedMessagesFromPostgres,
  hydrateStudentWorkspaceFromPostgres,
  listSquadMessages,
  postSquadMessage,
} from "../../../../repositories/store";

export async function GET(request: Request) {
  const session = readVerifiedSessionFromRequest(request);
  if (!session || session.type !== "student") {
    return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  }
  const scopedOk = await hydrateStudentWorkspaceFromPostgres(session.id);
  if (!scopedOk) {
    await ensurePostgresSeededOnce();
  }
  const blockedGet = enforceStudentPlanAccess(session);
  if (blockedGet) return blockedGet;
  const url = new URL(request.url);
  const channelKey = sanitizeText(url.searchParams.get("channel") ?? "default", 80);
  const ws = getStudentDailyWorkspace(session.id);
  const groupId = getPrimaryGroupIdForStudent(session.id);
  const sharedChannel = `squad:${groupId}:${channelKey}`;
  await hydrateScopedMessagesFromPostgres(sharedChannel);
  const messages = listSquadMessages(sharedChannel);
  let teamMembers: Array<{ id: string; name: string; roleName: string }> = [];
  if (groupId !== "open-cohort") {
    try {
      const gw = getGroupWorkspace(groupId);
      teamMembers = gw.memberships
        .filter((m) => m.phaseNumber === gw.group.currentPhase)
        .map((m) => {
          const u = gw.users.find((usr) => usr.id === m.userId);
          return {
            id: m.userId,
            name: u?.name ?? m.userId,
            roleName: m.roleId,
          };
        });
    } catch {
      // non-fatal
    }
  }
  return NextResponse.json({
    channelKey,
    groupId,
    groupName: ws.activeGroupName,
    teamMembersCount: teamMembers.length,
    roleName: ws.roleDef.name,
    projectName: ws.projectTrack.name,
    sprintNumber: ws.progress.sprintNumber,
    messages,
  });
}

export async function POST(request: Request) {
  const session = readVerifiedSessionFromRequest(request);
  if (!session || session.type !== "student") {
    return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  }
  if (!(await checkDistributedRateLimit(`chat-post:${session.id}`, 60, 60_000))) {
    return NextResponse.json(
      { error: "Rate limit exceeded. Please wait a minute." },
      { status: 429 }
    );
  }
  const scopedOk = await hydrateStudentWorkspaceFromPostgres(session.id);
  if (!scopedOk) {
    await ensurePostgresSeededOnce();
  }
  const blockedPost = enforceStudentPlanAccess(session);
  if (blockedPost) return blockedPost;
  try {
    const parsedReq = await parseBoundedJson<{
      channelKey?: string;
      text?: string;
      autoReplyType?: "review" | "qa" | "blocker";
      taskTitle?: string;
      includeBotReply?: boolean;
    }>(request, 32_768);
    if (!parsedReq.ok) {
      return NextResponse.json({ error: parsedReq.error }, { status: parsedReq.status });
    }
    const body = parsedReq.data;
    const text = sanitizeText(body.text ?? "", 1000);
    if (!text) {
      return NextResponse.json({ error: "Message text is required" }, { status: 400 });
    }
    const ws = getStudentDailyWorkspace(session.id);
    const groupId = getPrimaryGroupIdForStudent(session.id);
    const channel = `squad:${groupId}:${sanitizeText(body.channelKey ?? "default", 80)}`;

    const userMsg = postSquadMessage({
      channelKey: channel,
      userId: session.id,
      senderName: `${ws.user.name} (@${ws.user.githubUsername})`,
      roleBadge: ws.roleDef.shortLabel,
      badgeColor: "mint",
      text,
    });

    const shouldBotReply =
      Boolean(body.autoReplyType) || body.includeBotReply !== false;
    let replyMsg = null;
    if (shouldBotReply) {
      const botReplies = buildAiTeamChatReplies({
        text,
        autoReplyType: body.autoReplyType,
        projectName: ws.projectTrack.name,
        roleName: ws.roleDef.name,
        taskTitle: sanitizeText(
          body.taskTitle ?? ws.dailyState.todayTask?.title ?? ws.projectTrack.name,
          120
        ),
        calendarDay: ws.dailyState.currentCalendarDay,
      });
      for (const r of botReplies) {
        replyMsg = postSquadMessage({
          channelKey: channel,
          userId: r.userId,
          senderName: r.senderName,
          roleBadge: r.roleBadge,
          badgeColor: r.badgeColor,
          text: r.text,
          isAutoReply: true,
        });
      }
    }

    await flushPendingPgWrites();
    return NextResponse.json({
      userMessage: userMsg,
      replyMessage: replyMsg,
      messages: listSquadMessages(channel),
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to send chat message" },
      { status: 400 }
    );
  }
}
