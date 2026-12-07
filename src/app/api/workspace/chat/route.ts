import { NextResponse } from "next/server";
import {
  checkRateLimit,
  parseBoundedJson,
  readVerifiedSessionFromRequest,
  sanitizeText,
} from "../../../../domain/security";
import { enforceStudentPlanAccess } from "../../../../lib/plan-guard";
import {
  flushPendingPgWrites,
  getGroupWorkspace,
  getPrimaryGroupIdForStudent,
  getStudentDailyWorkspace,
  hydrateScopedMessagesFromPostgres,
  hydrateStoreFromPostgres,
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
    await hydrateStoreFromPostgres();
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
  if (!checkRateLimit(`chat-post:${session.id}`, 60, 60_000)) {
    return NextResponse.json(
      { error: "Rate limit exceeded. Please wait a minute." },
      { status: 429 }
    );
  }
  const scopedOk = await hydrateStudentWorkspaceFromPostgres(session.id);
  if (!scopedOk) {
    await hydrateStoreFromPostgres();
  }
  const blockedPost = enforceStudentPlanAccess(session);
  if (blockedPost) return blockedPost;
  try {
    const parsedReq = await parseBoundedJson<{
      channelKey?: string;
      text?: string;
      autoReplyType?: "review" | "qa" | "blocker";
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

    let replyMsg = null;
    if (body.autoReplyType === "review") {
      replyMsg = postSquadMessage({
        channelKey: channel,
        userId: "bot-lead",
        senderName: "Arjun · Senior Tech Lead",
        roleBadge: "LEAD",
        badgeColor: "blue",
        text: `Reviewed! Ensure your edge-case guard handles null/0 inputs cleanly and include Expected vs Actual proof in Task 3.`,
        isAutoReply: true,
      });
    } else if (body.autoReplyType === "qa") {
      replyMsg = postSquadMessage({
        channelKey: channel,
        userId: "bot-qa",
        senderName: "Meera · QA Engineer",
        roleBadge: "QA",
        badgeColor: "coral",
        text: `Verified boundary suite for ${ws.projectTrack.name}: confirm HTTP 400 / disabled UI state appears on invalid inputs.`,
        isAutoReply: true,
      });
    } else if (body.autoReplyType === "blocker") {
      replyMsg = postSquadMessage({
        channelKey: channel,
        userId: "bot-pm",
        senderName: "Priya · Product Manager",
        roleBadge: "PM",
        badgeColor: "yellow",
        text: `Thanks for flagging early! Review your Role Tools tab for the spec and document the tradeoff in your STAR reflection.`,
        isAutoReply: true,
      });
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
