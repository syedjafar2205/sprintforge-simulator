import { NextResponse } from "next/server";
import { buildAiTeamChatReplies } from "../../../../domain/ai-teammates";
import {
  parseBoundedJson,
  readVerifiedSessionFromRequest,
  sanitizeText,
} from "../../../../domain/security";
import { checkDistributedRateLimit } from "../../../../repositories/auth-state";
import { enforceStudentPlanAccess } from "../../../../lib/plan-guard";
import { callConfiguredLlmDetailed } from "../../../../lib/llm-client";
import { resolveUserAiAccess } from "../../../../lib/personal-ai-key";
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
    let replyMode: "llm" | "builtin" = "builtin";
    const aiAccess = await resolveUserAiAccess(session);
    const metaFlags = {
      hasPersonalKey: Boolean(aiAccess.personalKey),
      canUseSharedHybrid: aiAccess.isPro,
      personalKeyProvider: aiAccess.personalKey?.provider ?? null,
    };
    let aiSource: "personal_key" | "cloud_pool" | "builtin" = "builtin";
    let personalKeyError: { code: string; message: string } | undefined;

    if (shouldBotReply) {
      const taskTitle = sanitizeText(
        body.taskTitle ?? ws.dailyState.todayTask?.title ?? ws.projectTrack.name,
        120
      );
      let usedLlm = false;
      const persona =
        body.autoReplyType === "qa"
          ? {
              userId: "bot-qa",
              senderName: "Meera · QA Engineer (AI)",
              roleBadge: "QA",
              badgeColor: "coral" as const,
              personaInstruction:
                "You are Meera, a pragmatic QA Engineer. Give 2-3 concrete edge cases or test assertions the student should verify for their active task.",
            }
          : body.autoReplyType === "blocker"
            ? {
                userId: "bot-pm",
                senderName: "Priya · Product Manager (AI)",
                roleBadge: "PM",
                badgeColor: "yellow" as const,
                personaInstruction:
                  "You are Priya, a pragmatic Product Manager & Scrum Lead. Help unblock the student with clear scope priority and the next concrete step.",
              }
            : {
                userId: "ai-tech-lead",
                senderName: "Arjun · Senior Tech Lead (AI)",
                roleBadge: "LEAD",
                badgeColor: "blue" as const,
                personaInstruction:
                  "You are Arjun, a pragmatic Senior Tech Lead inside a simulated IT sprint squad room. Reply concisely in 2-3 practical sentences with concrete implementation, SQL, or debugging guidance tied to the student's active project and task.",
              };

      const llmResult = await callConfiguredLlmDetailed({
        systemPrompt: persona.personaInstruction,
        userPrompt: [
          `Project: ${ws.projectTrack.name}`,
          `Student Role: ${ws.roleDef.name}`,
          `Sprint Calendar Day: ${ws.dailyState.currentCalendarDay}`,
          `Active Task: ${taskTitle}`,
          `Student Message: ${text}`,
        ].join("\n"),
        timeoutMs: 4200,
        maxTokens: 240,
        temperature: 0.4,
        userOverride: aiAccess.personalKey ?? undefined,
        allowSharedCloudPool: aiAccess.isPro,
      });
      aiSource = llmResult.aiSource;
      personalKeyError = llmResult.personalKeyError;
      if (llmResult.text) {
        usedLlm = true;
        replyMode = "llm";
        replyMsg = postSquadMessage({
          channelKey: channel,
          userId: persona.userId,
          senderName: persona.senderName,
          roleBadge: persona.roleBadge,
          badgeColor: persona.badgeColor,
          text: sanitizeText(llmResult.text, 900),
          isAutoReply: true,
        });
      }
      if (!usedLlm) {
        const botReplies = buildAiTeamChatReplies({
          text,
          autoReplyType: body.autoReplyType,
          projectName: ws.projectTrack.name,
          roleName: ws.roleDef.name,
          taskTitle,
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
    }

    await flushPendingPgWrites();
    return NextResponse.json({
      userMessage: userMsg,
      replyMessage: replyMsg,
      replyMode,
      aiSource,
      ...metaFlags,
      ...(personalKeyError ? { personalKeyError } : {}),
      messages: listSquadMessages(channel),
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to send chat message" },
      { status: 400 }
    );
  }
}
