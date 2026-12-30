export const maxDuration = 60;

import { NextResponse } from "next/server";
import { getCameraPromptById, SEEDED_CAMERA_PROMPTS } from "../../../../domain/camera-prompts";
import { CameraFinalizeSchema } from "../../../../domain/camera-types";
import {
  parseBoundedJson,
  readVerifiedSessionFromRequest,
  sanitizeText,
} from "../../../../domain/security";
import {
  buildDeterministicRubricAndFixIts,
  gradeCompletedCameraInterview,
} from "../../../../lib/camera-interviewer-llm";
import { enforceStudentPlanAccess } from "../../../../lib/plan-guard";
import {
  resolveUserAiAccess,
} from "../../../../lib/personal-ai-key";
import {
  createR2PlaybackUrl,
  headR2Object,
  isR2Configured,
} from "../../../../lib/r2-storage";
import { checkDistributedRateLimit } from "../../../../repositories/auth-state";
import {
  attachTurnsToSubmission,
  consumeCameraNonceAtomically,
  finalizeVideoSubmission,
  getVideoSubmissionById,
  listTurnsByNonce,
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

  const allowed = await checkDistributedRateLimit(`cam-fin:${session.id}`, 20, 60_000);
  if (!allowed) {
    return NextResponse.json(
      { error: "Rate limit exceeded. Please wait a minute." },
      { status: 429 }
    );
  }

  const parsedReq = await parseBoundedJson<unknown>(request, 16_384);
  if (!parsedReq.ok) {
    return NextResponse.json({ error: parsedReq.error }, { status: parsedReq.status });
  }
  const parsed = CameraFinalizeSchema.safeParse(parsedReq.data);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid finalize payload" }, { status: 400 });
  }
  const input = parsed.data;

  const submission = await getVideoSubmissionById(input.submissionId);
  if (!submission || submission.userId !== session.id || submission.status === "deleted") {
    return NextResponse.json({ error: "Recording not found" }, { status: 404 });
  }

  // Hydrate user and enforce Pro plan gate BEFORE any R2 HEAD / AI work
  await hydrateStudentWorkspaceFromPostgres(session.id).then((ok) =>
    ok ? undefined : ensurePostgresSeededOnce()
  );
  const proGate = enforceStudentPlanAccess(session, "pro_interview");
  if (proGate) return proGate;

  // Verify uploaded object exists in Cloudflare R2 BEFORE burning nonce so transient R2 slowness allows retry
  let verifiedSize = submission.sizeBytes;
  let mediaMissing = false;
  if (isR2Configured() && !submission.r2Key.startsWith("local://")) {
    if (input.mediaUploadSkipped) {
      mediaMissing = true;
    } else {
      let raceTimer: ReturnType<typeof setTimeout> | undefined;
      const head = await Promise.race([
        headR2Object(submission.r2Key),
        new Promise<{ exists: false }>((resolve) => {
          raceTimer = setTimeout(() => resolve({ exists: false }), 3_000);
        }),
      ]).finally(() => {
        if (raceTimer) clearTimeout(raceTimer);
      });
      if (!head.exists) {
        mediaMissing = true;
      } else {
        verifiedSize = head.contentLength || submission.sizeBytes;
      }
    }
  }
  if (mediaMissing && submission.confidenceLevel === "camera_verified") {
    return NextResponse.json(
      { error: "Verified camera recording is missing from storage. Please retry upload." },
      { status: 400 }
    );
  }

  // Atomically consume nonce (blocks replay attacks & unauthorized turn/R2 reads!)
  const consumed = await consumeCameraNonceAtomically(input.nonceId, session.id);
  if (!consumed || consumed.promptId !== submission.promptId) {
    return NextResponse.json(
      { error: "Interview nonce is expired, invalid, or already used." },
      { status: 409 }
    );
  }

  const [turns, aiAccess] = await Promise.all([
    listTurnsByNonce(consumed.id),
    resolveUserAiAccess(session),
  ]);

  await attachTurnsToSubmission(consumed.id, submission.id);
  const prompt = getCameraPromptById(submission.promptId) ?? SEEDED_CAMERA_PROMPTS[0]!;

  const cleanFallbackTranscript = sanitizeText(input.localTranscriptFallback ?? "", 6000);
  const hasAnyTurnAnswer = turns.some((t) => Boolean(t.answerText?.trim()));
  const combinedTranscript =
    turns.length > 0
      ? hasAnyTurnAnswer || !cleanFallbackTranscript
        ? turns
            .map(
              (t) =>
                `Turn ${t.turnNumber} (${t.timestampSec}s)\nQ: ${t.questionText}\nA: ${t.answerText || "(no spoken answer)"}`
            )
            .join("\n\n")
        : cleanFallbackTranscript
      : cleanFallbackTranscript;

  // Security: NEVER skip server-side grading on verified camera submissions
  // (client-supplied live-turn scores could otherwise forge Merit Rank / recruiter scores).
  const allTurnsPreGraded =
    submission.confidenceLevel !== "camera_verified" &&
    turns.length > 0 &&
    turns.every((t) => Boolean(t.evaluation?.modelAnswer30s || (t.evaluation && t.evaluation.scoreEstimate >= 75)));
  let graded: Awaited<ReturnType<typeof gradeCompletedCameraInterview>>;
  if (allTurnsPreGraded && consumed.mode !== "pitch") {
    graded = buildDeterministicRubricAndFixIts({
      personaId: submission.personaId,
      prompt,
      turns,
    });
  } else {
    try {
      graded = await gradeCompletedCameraInterview({
      personaId: submission.personaId,
      prompt,
      turns,
      focusTopics: submission.focusTopics,
      difficulty: submission.difficulty,
      companyBar: consumed.companyBar,
      claims: consumed.claims,
      targetRole: submission.targetRole,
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
    } catch {
      graded = buildDeterministicRubricAndFixIts({
        personaId: submission.personaId,
        prompt,
        turns,
      });
    }
  }
  const { rubric, fixItCards } = graded;

  // Private admin/TPO review flags only — never auto-shame students publicly
  const reviewFlags = {
    tabSwitches: input.tabSwitches,
    unusualPauses: input.unusualPauses,
    status: (input.tabSwitches >= 3 || input.unusualPauses >= 5 ? "needs_review" : "ok") as
      | "ok"
      | "needs_review",
  };

  const finalized = await finalizeVideoSubmission(submission.id, session.id, {
    durationSeconds: input.durationSeconds,
    sizeBytes: verifiedSize,
    transcript: combinedTranscript,
    rubricJson: rubric,
    fixItCards,
    reviewFlags,
  });

  const playbackUrl =
    finalized && !mediaMissing
      ? await createR2PlaybackUrl(finalized.r2Key, { isPublic: false, expiresInSec: 3600 })
      : null;

  return NextResponse.json({
    ok: true,
    submission: finalized,
    turns,
    playbackUrl,
    ...(mediaMissing ? { mediaWarning: "Audio/video upload was skipped, but your full report & answers were saved." } : {}),
  });
}
