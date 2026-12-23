import { NextResponse } from "next/server";
import {
  parseBoundedJson,
  readVerifiedSessionFromRequest,
  sanitizeText,
} from "../../../../domain/security";
import { enforceStudentPlanAccess } from "../../../../lib/plan-guard";
import { callConfiguredLlmDetailed } from "../../../../lib/llm-client";
import { resolveUserAiAccess } from "../../../../lib/personal-ai-key";
import { checkDistributedRateLimit } from "../../../../repositories/auth-state";
import {
  ensurePostgresSeededOnce,
  flushPendingPgWrites,
  getStudentDailyWorkspace,
  hydrateStudentWorkspaceFromPostgres,
  listStudentInterviewScores,
  saveMockInterviewScore,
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
  const blockedGet = enforceStudentPlanAccess(session, "pro_interview");
  if (blockedGet) return blockedGet;
  return NextResponse.json({
    scores: listStudentInterviewScores(session.id),
  });
}

export async function POST(request: Request) {
  const session = readVerifiedSessionFromRequest(request);
  if (!session || session.type !== "student") {
    return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  }
  const allowed = await checkDistributedRateLimit(`interview:${session.id}`, 60, 60_000);
  if (!allowed) {
    return NextResponse.json(
      { error: "Rate limit exceeded. Please wait a minute." },
      { status: 429 }
    );
  }
  const scopedOk = await hydrateStudentWorkspaceFromPostgres(session.id);
  if (!scopedOk) {
    await ensurePostgresSeededOnce();
  }
  const blockedPost = enforceStudentPlanAccess(session, "pro_interview");
  if (blockedPost) return blockedPost;
  try {
    const parsedReq = await parseBoundedJson<{
      taskTitle?: string;
      score?: number;
      feedback?: string[];
      projectName?: string;
      roleName?: string;
      qaPairs?: Array<{
        id: string;
        prompt: string;
        answer: string;
        keywords?: string[];
      }>;
    }>(request, 32_768);
    if (!parsedReq.ok) {
      return NextResponse.json({ error: parsedReq.error }, { status: parsedReq.status });
    }
    const body = parsedReq.data;
    const ws = getStudentDailyWorkspace(session.id);

    const qaList = Array.isArray(body.qaPairs) ? body.qaPairs.slice(0, 4) : [];
    const nonEmptyAnswers = qaList.filter((q) => typeof q?.answer === "string" && q.answer.trim().length >= 8);
    const avgWords =
      nonEmptyAnswers.length > 0
        ? nonEmptyAnswers.reduce((sum, q) => sum + q.answer.trim().split(/\s+/).length, 0) / nonEmptyAnswers.length
        : 0;
    let finalScore =
      nonEmptyAnswers.length === 0
        ? 0
        : Math.max(20, Math.min(82, Math.round((nonEmptyAnswers.length / Math.max(1, qaList.length)) * 50 + Math.min(32, avgWords * 1.1))));
    let finalFeedback =
      nonEmptyAnswers.length === 0
        ? ["Answer the interview questions with concrete technical trade-offs before submitting."]
        : nonEmptyAnswers.map((_, idx) => `Answer ${idx + 1} recorded; add latency, failure-mode, or complexity trade-offs to reach Tier-1 bar.`);
    let evalMode: "llm" | "builtin" = "builtin";
    let followUpQuestion = `In ${sanitizeText(body.projectName ?? ws.projectTrack.name, 80)}, what single failure mode or edge case would break your design first under 10x traffic?`;
    let followUpHint = "Discuss boundary validation, idempotency, database locks, or fallback latency.";

    const aiAccess = await resolveUserAiAccess(session);
    const metaFlags = {
      hasPersonalKey: Boolean(aiAccess.personalKey),
      canUseSharedHybrid: aiAccess.isPro,
      personalKeyProvider: aiAccess.personalKey?.provider ?? null,
    };
    let aiSource: "personal_key" | "cloud_pool" | "builtin" = "builtin";
    let personalKeyError: { code: string; message: string } | undefined;

    if (Array.isArray(body.qaPairs) && body.qaPairs.length > 0) {
      const qaText = body.qaPairs
        .slice(0, 4)
        .map(
          (item, idx) =>
            `Q${idx + 1} (${sanitizeText(item.id, 16)}): ${sanitizeText(item.prompt, 240)}\nStudent Answer: ${sanitizeText(item.answer, 600)}`
        )
        .join("\n\n");

      const llmResult = await callConfiguredLlmDetailed({
        systemPrompt: `You are a tough yet supportive Indian Tier-1 SDE Interviewer grading a student's mock interview answers.
Respond ONLY with valid JSON:
{
  "score": number (0 to 100),
  "feedback": ["1 concise actionable critique per question referencing what they actually wrote (3-4 items)"],
  "followUpQuestion": "1 realistic follow-up probe digging deeper into an edge case or trade-off from their answers",
  "followUpHint": "1 short 1-sentence hint for answering that follow-up"
}`,
        userPrompt: [
          `Project: ${sanitizeText(body.projectName ?? ws.projectTrack.name, 100)}`,
          `Role: ${sanitizeText(body.roleName ?? ws.roleDef.name, 60)}`,
          `Task: ${sanitizeText(body.taskTitle ?? "Sprint Deliverable", 140)}`,
          "",
          qaText,
        ].join("\n"),
        timeoutMs: 4200,
        maxTokens: 520,
        temperature: 0.35,
        jsonMode: true,
        tier: "deep",
        preferGroq: true,
        userOverride: aiAccess.personalKey ?? undefined,
        userKeyRing: aiAccess.personalKeyRing,
        tenantId: aiAccess.tenantId,
        signal: request.signal,
        allowSharedCloudPool: aiAccess.isPro,
      });
      aiSource = llmResult.aiSource;
      personalKeyError = llmResult.personalKeyError;

      if (llmResult.text) {
        try {
          const stripped = llmResult.text
            .replace(/^```(?:json)?\s*/i, "")
            .replace(/```$/i, "")
            .trim();
          const jsonMatch = stripped.match(/\{[\s\S]*\}/);
          const llmParsed = JSON.parse(jsonMatch ? jsonMatch[0] : stripped) as {
            score?: unknown;
            feedback?: unknown;
            followUpQuestion?: unknown;
            followUpHint?: unknown;
          };
          const parsedScore = Number(llmParsed.score);
          const parsedFeedback = Array.isArray(llmParsed.feedback)
            ? llmParsed.feedback
                .filter((x): x is string => typeof x === "string" && x.trim().length > 0)
                .slice(0, 5)
                .map((s) => sanitizeText(s, 300))
            : [];
          if (Number.isFinite(parsedScore) && parsedFeedback.length > 0) {
            finalScore = Math.max(0, Math.min(100, Math.round(parsedScore)));
            finalFeedback = parsedFeedback;
            evalMode = "llm";
            if (typeof llmParsed.followUpQuestion === "string" && llmParsed.followUpQuestion.trim()) {
              followUpQuestion = sanitizeText(llmParsed.followUpQuestion, 260);
            }
            if (typeof llmParsed.followUpHint === "string" && llmParsed.followUpHint.trim()) {
              followUpHint = sanitizeText(llmParsed.followUpHint, 220);
            }
          }
        } catch {
          // Keep deterministic score/feedback seamlessly at ₹0
        }
      }
    }

    const saved = saveMockInterviewScore({
      userId: session.id,
      projectNumber: ws.progress.projectNumber,
      sprintNumber: ws.progress.sprintNumber,
      roleId: ws.progress.roleId,
      taskTitle: sanitizeText(body.taskTitle ?? "Daily Sprint Interview", 180),
      score: finalScore,
      feedback: finalFeedback,
    });
    await flushPendingPgWrites();
    return NextResponse.json({
      record: saved,
      scores: listStudentInterviewScores(session.id),
      aiSource,
      ...metaFlags,
      ...(personalKeyError ? { personalKeyError } : {}),
      evaluation: {
        total: finalScore,
        feedback: finalFeedback,
        mode: evalMode,
        followUpQuestion,
        followUpHint,
      },
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to save interview score" },
      { status: 400 }
    );
  }
}
