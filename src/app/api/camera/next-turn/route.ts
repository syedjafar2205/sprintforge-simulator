import { NextResponse } from "next/server";
import {
  getCameraPromptById,
  pickNextDistinctPrompt,
} from "../../../../domain/camera-prompts";
import { CAMERA_LIMITS, INTERVIEW_PERSONAS } from "../../../../domain/camera-types";
import {
  readVerifiedSessionFromRequest,
  sanitizeText,
} from "../../../../domain/security";
import { generateTurnReactionAndFollowUp } from "../../../../lib/camera-interviewer-llm";
import { resolveUserAiAccess } from "../../../../lib/personal-ai-key";
import {
  synthesizeInterviewerSpeech,
  transcribeAudioTurn,
} from "../../../../lib/speech-providers";
import { checkDistributedRateLimit } from "../../../../repositories/auth-state";
import {
  getCameraNonceById,
  listTurnsByNonce,
  upsertInterviewTurn,
} from "../../../../repositories/camera-store";
import {
  ensurePostgresSeededOnce,
  hydrateStudentWorkspaceFromPostgres,
} from "../../../../repositories/store";

export async function POST(request: Request) {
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
  let audioBytes: ArrayBuffer | null = null;
  let audioMime = "audio/webm";

  const contentType = request.headers.get("content-type") ?? "";
  try {
    if (contentType.includes("multipart/form-data")) {
      const form = await request.formData();
      nonceId = String(form.get("nonceId") ?? "").trim();
      turnNumber = Number(form.get("turnNumber") ?? 1);
      durationSec = Math.max(0, Math.min(180, Number(form.get("durationSec") ?? 0)));
      timestampSec = Math.max(0, Math.min(420, Number(form.get("timestampSec") ?? 0)));
      clientFallbackTranscript = String(form.get("clientTranscript") ?? "").slice(0, 4000);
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
      const json = (await request.json()) as {
        nonceId?: string;
        turnNumber?: number;
        durationSec?: number;
        timestampSec?: number;
        clientTranscript?: string;
      };
      nonceId = String(json.nonceId ?? "").trim();
      turnNumber = Number(json.turnNumber ?? 1);
      durationSec = Math.max(0, Math.min(180, Number(json.durationSec ?? 0)));
      timestampSec = Math.max(0, Math.min(420, Number(json.timestampSec ?? 0)));
      clientFallbackTranscript = String(json.clientTranscript ?? "").slice(0, 4000);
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

  const nonce = await getCameraNonceById(nonceId);
  if (!nonce || nonce.userId !== session.id) {
    return NextResponse.json({ error: "Interview session not found" }, { status: 404 });
  }
  if (nonce.consumedAt) {
    return NextResponse.json({ error: "Interview session already finalized" }, { status: 409 });
  }
  if (Date.parse(nonce.expiresAt) <= Date.now()) {
    return NextResponse.json({ error: "Interview session expired. Please start a new round." }, { status: 410 });
  }

  const prompt = getCameraPromptById(nonce.promptId);
  if (!prompt) {
    return NextResponse.json({ error: "Interview prompt not found" }, { status: 404 });
  }

  const ok = await hydrateStudentWorkspaceFromPostgres(session.id);
  if (!ok) await ensurePostgresSeededOnce();

  // Transcribe current turn audio (Deepgram Nova-3 en-IN, dev fallback to browser transcript)
  const stt = await transcribeAudioTurn({
    audioBytes,
    mimeType: audioMime,
    clientFallbackTranscript,
  });
  const cleanAnswer = sanitizeText(stt.transcript, 3500);

  const existingTurns = await listTurnsByNonce(nonceId);
  const currentTurn = existingTurns.find((t) => t.turnNumber === turnNumber);
  const currentPrompt =
    (currentTurn?.promptId && getCameraPromptById(currentTurn.promptId)) || prompt;
  const currentQuestion = currentTurn?.questionText ?? currentPrompt.promptText;

  // Pick a fresh, unasked prompt for the NEXT question so all 10 turns feel like a real interview!
  const askedIds = existingTurns
    .map((t) => t.promptId)
    .filter((id): id is string => Boolean(id));
  if (turnNumber === 1) {
    // Allow Turn 2 to use the personalized resume topic OR the first fresher Java OOPs question
    askedIds.push("self-intro");
  }
  const nextPromptObj = pickNextDistinctPrompt({
    mode: nonce.mode,
    askedPromptIds: askedIds,
    preferredDomain: currentPrompt.domain,
    focusTopics: nonce.focusTopics,
    difficulty: nonce.difficulty,
  });

  const aiAccess = await resolveUserAiAccess(session);
  const isFinalTurn = turnNumber >= nonce.maxTurns;
  const nextTurnNumber = turnNumber + 1;

  const { evaluation, nextQuestion, usedLlm } = await generateTurnReactionAndFollowUp({
    personaId: nonce.personaId,
    prompt: currentPrompt,
    nextPrompt: nextPromptObj,
    resumeContext: nonce.resumeContext,
    focusTopics: nonce.focusTopics,
    difficulty: nonce.difficulty,
    targetRole: nonce.targetRole,
    maxTurns: nonce.maxTurns,
    completedTurnNumber: turnNumber,
    previousTurns: [
      ...existingTurns.filter((t) => t.turnNumber !== turnNumber),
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

  await upsertInterviewTurn({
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

  if (isFinalTurn) {
    return NextResponse.json({
      ok: true,
      done: true,
      turnNumber,
      transcript: cleanAnswer,
      sttProvider: stt.provider,
      evaluation,
      usedLlm,
    });
  }

  const nextTimestampPlaceholder = Math.round(timestampSec + durationSec);
  await upsertInterviewTurn({
    submissionId: null,
    nonceId,
    turnNumber: nextTurnNumber,
    promptId: nextPromptObj.id,
    questionText: nextQuestion,
    answerText: "",
    evaluation: null,
    durationSec: 0,
    timestampSec: nextTimestampPlaceholder,
  });

  const persona = INTERVIEW_PERSONAS[nonce.personaId];
  const tts = await synthesizeInterviewerSpeech({
    text: nextQuestion,
    voice: persona.ttsVoice,
    cacheable: false,
  });

  return NextResponse.json({
    ok: true,
    done: false,
    turnNumber,
    nextTurnNumber,
    transcript: cleanAnswer,
    sttProvider: stt.provider,
    evaluation,
    usedLlm,
    nextQuestionText: nextQuestion,
    tts,
  });
}
