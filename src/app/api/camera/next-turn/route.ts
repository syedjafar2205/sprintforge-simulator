export const maxDuration = 30;

import { NextResponse } from "next/server";
import {
  getCameraPromptById,
  pickNextDistinctPrompt,
} from "../../../../domain/camera-prompts";
import { CAMERA_LIMITS } from "../../../../domain/camera-types";
import { enforceStudentPlanAccess } from "../../../../lib/plan-guard";
import {
  parseBoundedJson,
  readVerifiedSessionFromRequest,
  sanitizeText,
} from "../../../../domain/security";
import { generateTurnReactionAndFollowUp } from "../../../../lib/camera-interviewer-llm";
import { resolveUserAiAccess } from "../../../../lib/personal-ai-key";
import { transcribeAudioTurn } from "../../../../lib/speech-providers";
import { checkDistributedRateLimit } from "../../../../repositories/auth-state";
import {
  deleteTurnsAfter,
  getCameraNonceById,
  listTurnsByNonce,
  updateCameraNonceState,
  upsertInterviewTurn,
} from "../../../../repositories/camera-store";
import {
  ensurePostgresSeededOnce,
  hydrateStudentWorkspaceFromPostgres,
  listUsers,
} from "../../../../repositories/store";

export async function POST(request: Request) {
  const reqStartMs = Date.now();
  const session = readVerifiedSessionFromRequest(request);
  if (!session || session.type !== "student") {
    return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  }

  const allowed = await checkDistributedRateLimit(`cam-turn:${session.id}`, 45, 60_000);
  if (!allowed) {
    return NextResponse.json(
      { error: "Rate limit exceeded. Please wait a moment." },
      { status: 429 }
    );
  }

  let nonceId = "";
  let turnNumber = 1;
  let durationSec = 0;
  let timestampSec = 0;
  let clientFallbackTranscript = "";
  let codeSnippet = "";
  let isRetry = false;
  let audioBytes: ArrayBuffer | null = null;
  let audioMime = "audio/webm";

  const contentType = request.headers.get("content-type") ?? "";
  try {
    if (contentType.includes("multipart/form-data")) {
      const contentLen = Number(request.headers.get("content-length") ?? "0");
      if (Number.isFinite(contentLen) && contentLen > 7 * 1024 * 1024) {
        return NextResponse.json({ error: "Request payload too large (max 7 MB)." }, { status: 413 });
      }
      const form = await request.formData();
      nonceId = String(form.get("nonceId") ?? "").trim();
      turnNumber = Number(form.get("turnNumber") ?? 1);
      durationSec = Math.max(0, Math.min(180, Number(form.get("durationSec") ?? 0)));
      timestampSec = Math.max(0, Math.min(420, Number(form.get("timestampSec") ?? 0)));
      clientFallbackTranscript = String(form.get("clientTranscript") ?? "").slice(0, 4000);
      codeSnippet = String(form.get("codeSnippet") ?? "").slice(0, 1500);
      isRetry = String(form.get("isRetry") ?? "") === "true";
      const audio = form.get("audio");
      if (audio instanceof File && audio.size > 0) {
        if (audio.size > 6 * 1024 * 1024) {
          return NextResponse.json(
            { error: "Turn audio clip must be 6 MB or smaller." },
            { status: 400 }
          );
        }
        audioMime = audio.type || "audio/webm";
        audioBytes = await audio.arrayBuffer();
      }
    } else {
      const bounded = await parseBoundedJson<{
        nonceId?: string;
        turnNumber?: number;
        durationSec?: number;
        timestampSec?: number;
        clientTranscript?: string;
        codeSnippet?: string;
        isRetry?: boolean;
      }>(request, 65_536);
      if (!bounded.ok) {
        return NextResponse.json({ error: bounded.error }, { status: bounded.status });
      }
      const json = bounded.data;
      nonceId = String(json.nonceId ?? "").trim();
      turnNumber = Number(json.turnNumber ?? 1);
      durationSec = Math.max(0, Math.min(180, Number(json.durationSec ?? 0)));
      timestampSec = Math.max(0, Math.min(420, Number(json.timestampSec ?? 0)));
      clientFallbackTranscript = String(json.clientTranscript ?? "").slice(0, 4000);
      codeSnippet = String(json.codeSnippet ?? "").slice(0, 1500);
      isRetry = Boolean(json.isRetry);
    }
  } catch {
    return NextResponse.json({ error: "Invalid turn payload" }, { status: 400 });
  }

  if (
    !nonceId ||
    !Number.isInteger(turnNumber) ||
    turnNumber < 1 ||
    turnNumber > CAMERA_LIMITS.MAX_TURNS
  ) {
    return NextResponse.json(
      { error: `Invalid turn number. Maximum ${CAMERA_LIMITS.MAX_TURNS} turns allowed.` },
      { status: 400 }
    );
  }

  const [nonce, existingTurns] = await Promise.all([
    getCameraNonceById(nonceId),
    listTurnsByNonce(nonceId),
  ]);
  if (!nonce || nonce.userId !== session.id) {
    return NextResponse.json({ error: "Interview session not found" }, { status: 404 });
  }
  if (nonce.consumedAt) {
    return NextResponse.json({ error: "Interview session already finalized" }, { status: 409 });
  }
  if (Date.parse(nonce.expiresAt) <= Date.now()) {
    return NextResponse.json({ error: "Interview session expired. Please start a new round." }, { status: 410 });
  }
  if (turnNumber > nonce.maxTurns) {
    return NextResponse.json(
      { error: `Turn number exceeds this session's limit (${nonce.maxTurns}).` },
      { status: 400 }
    );
  }

  // On explicit retry, remove any unanswered future placeholder turns so history stays clean
  let activeTurns = existingTurns;
  if (isRetry) {
    await deleteTurnsAfter(nonceId, turnNumber);
    activeTurns = existingTurns.filter((t) => t.turnNumber <= turnNumber);
  }

  const prompt = getCameraPromptById(nonce.promptId);
  if (!prompt) {
    return NextResponse.json({ error: "Interview prompt not found" }, { status: 404 });
  }

  // Hydrate user (only if cold) and enforce Pro gate BEFORE spending paid Deepgram STT / AI lookup
  const warmUser = listUsers().find((u) => u.id === session.id);
  if (!warmUser) {
    const ok = await hydrateStudentWorkspaceFromPostgres(session.id);
    if (!ok) await ensurePostgresSeededOnce();
  }
  const proGate = enforceStudentPlanAccess(session, "pro_interview");
  if (proGate) return proGate;

  const [initialStt, aiAccess] = await Promise.all([
    transcribeAudioTurn({
      audioBytes,
      mimeType: audioMime,
      clientFallbackTranscript,
      // Prefer instant browser transcript when words were already captured so turns feel real-time;
      // only wait on Deepgram Nova-3 when browser capture missed the answer.
      preferDeepgram: !clientFallbackTranscript.trim(),
    }),
    resolveUserAiAccess(session),
  ]);
  let stt = initialStt;
  if (stt.provider === "none" && audioBytes && audioBytes.byteLength >= 1_000) {
    const userGeminiKey =
      aiAccess.personalKey?.provider === "gemini"
        ? aiAccess.personalKey.apiKey
        : aiAccess.personalKeyRing?.find((k) => k.provider === "gemini")?.apiKey;
    if (userGeminiKey) {
      stt = await transcribeAudioTurn({
        audioBytes,
        mimeType: audioMime,
        clientFallbackTranscript,
        geminiApiKey: userGeminiKey,
      });
    }
  }
  const cleanAnswer = sanitizeText(stt.transcript, 3500);

  const currentTurn = activeTurns.find((t) => t.turnNumber === turnNumber);
  const currentPrompt =
    (currentTurn?.promptId && getCameraPromptById(currentTurn.promptId)) || prompt;
  const currentQuestion = currentTurn?.questionText ?? currentPrompt.promptText;

  // Pick a fresh, unasked prompt for the NEXT question so all turns feel like a real interview!
  const askedIds = activeTurns
    .map((t) => t.promptId)
    .filter((id): id is string => Boolean(id));
  if (turnNumber === 1) {
    askedIds.push("self-intro");
  }
  const nextPromptObj = pickNextDistinctPrompt({
    mode: nonce.mode,
    askedPromptIds: askedIds,
    preferredDomain: currentPrompt.domain,
    focusTopics: nonce.focusTopics,
    difficulty: nonce.difficulty,
  });

  const isFinalTurn = turnNumber >= nonce.maxTurns;
  const nextTurnNumber = turnNumber + 1;

  const { evaluation, nextQuestion, updatedClaims, usedLlm, aiProvider, aiError, aiKeyWarning } = await generateTurnReactionAndFollowUp({
    personaId: nonce.personaId,
    prompt: currentPrompt,
    nextPrompt: nextPromptObj,
    resumeContext: nonce.resumeContext,
    focusTopics: nonce.focusTopics,
    difficulty: nonce.difficulty,
    companyBar: nonce.companyBar,
    targetRole: nonce.targetRole,
    sessionBlueprint: nonce.sessionBlueprint,
    weakThemes: nonce.weakThemes,
    pastQuestions: nonce.pastQuestions,
    activityContext: nonce.activityContext,
    claims: nonce.claims,
    codeSnippet: sanitizeText(codeSnippet, 1500),
    maxTurns: nonce.maxTurns,
    completedTurnNumber: turnNumber,
    previousTurns: [
      ...activeTurns.filter((t) => t.turnNumber !== turnNumber && t.turnNumber < turnNumber),
      {
        id: currentTurn?.id ?? "tmp",
        submissionId: null,
        nonceId,
        turnNumber,
        promptId: currentTurn?.promptId,
        questionText: currentQuestion,
        answerText: cleanAnswer,
        evaluation: null,
        durationSec,
        timestampSec,
        createdAt: new Date().toISOString(),
      },
    ],
    latestAnswer: cleanAnswer,
    nextTurnNumber: Math.min(nonce.maxTurns, nextTurnNumber),
    tenantId: aiAccess.tenantId,
    signal: request.signal,
    allowSharedCloudPool: aiAccess.isPro,
    userOverride: aiAccess.personalKey
      ? {
          credentialId: aiAccess.personalKey.credentialId,
          label: aiAccess.personalKey.label,
          provider: aiAccess.personalKey.provider,
          apiKey: aiAccess.personalKey.apiKey,
        }
      : undefined,
    userKeyRing: aiAccess.personalKeyRing?.map((k) => ({
      credentialId: k.credentialId,
      label: k.label,
      provider: k.provider,
      apiKey: k.apiKey,
    })),
  });

  const saveCurrent = upsertInterviewTurn({
    id: currentTurn?.id,
    submissionId: currentTurn?.submissionId ?? null,
    nonceId,
    turnNumber,
    promptId: currentTurn?.promptId,
    questionText: currentQuestion,
    answerText: cleanAnswer,
    evaluation,
    durationSec: Math.round(durationSec),
    timestampSec: Math.round(timestampSec),
  });

  const saveClaims = updatedClaims
    ? updateCameraNonceState(nonceId, session.id, { claims: updatedClaims })
    : Promise.resolve();

  if (isFinalTurn) {
    await Promise.all([saveCurrent, saveClaims]);
    return NextResponse.json({
      ok: true,
      done: true,
      turnNumber,
      transcript: cleanAnswer,
      sttProvider: stt.provider,
      evaluation,
      usedLlm,
      aiProvider: aiProvider ?? null,
      ...(aiError ? { aiError } : {}),
      ...(aiKeyWarning ? { aiKeyWarning } : {}),
    });
  }

  const nextTimestampPlaceholder = Math.round(timestampSec + durationSec);
  const isClaimFollowUp =
    evaluation.strategy === "follow_claim" || evaluation.strategy === "stress_test";
  await Promise.all([
    saveCurrent,
    saveClaims,
    upsertInterviewTurn({
      submissionId: null,
      nonceId,
      turnNumber: nextTurnNumber,
      // Do not pin an unrelated Java/SQL promptId onto resume/claim follow-up turns
      promptId: isClaimFollowUp ? undefined : nextPromptObj.id,
      questionText: nextQuestion,
      answerText: "",
      evaluation: null,
      durationSec: 0,
      timestampSec: nextTimestampPlaceholder,
    }),
  ]);

  // Return immediately without blocking 1-2.5s on remote MP3 synthesis; client speaks immediately.
  const tts = {
    audioUrl: null,
    audioDataUrl: null,
    provider: "browser_fallback" as const,
    cached: false,
  };

  const totalMs = Date.now() - reqStartMs;
  return NextResponse.json(
    {
      ok: true,
      done: false,
      turnNumber,
      nextTurnNumber,
      transcript: cleanAnswer,
      sttProvider: stt.provider,
      evaluation,
      usedLlm,
      aiProvider: aiProvider ?? null,
      turnMs: totalMs,
      ...(aiError ? { aiError } : {}),
      ...(aiKeyWarning ? { aiKeyWarning } : {}),
      nextQuestionText: nextQuestion,
      tts,
    },
    { headers: { "Server-Timing": `total;dur=${totalMs}` } }
  );
}
