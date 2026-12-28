import crypto from "crypto";
import { NextResponse } from "next/server";
import { getCameraPromptById } from "../../../../domain/camera-prompts";
import {
  CAMERA_LIMITS,
  CameraUploadUrlSchema,
  isAllowedCameraMime,
  normalizeBaseMime,
} from "../../../../domain/camera-types";
import { getUserPlanStatus } from "../../../../domain/plans";
import {
  parseBoundedJson,
  readVerifiedSessionFromRequest,
} from "../../../../domain/security";
import { enforceStudentPlanAccess } from "../../../../lib/plan-guard";
import {
  buildR2SubmissionKey,
  createR2PresignedPutUrl,
  isR2Configured,
} from "../../../../lib/r2-storage";
import { checkDistributedRateLimit } from "../../../../repositories/auth-state";
import {
  createVideoSubmissionWithinQuota,
  getCameraNonceById,
  getCameraQuotaInfo,
  getCameraTierForUser,
} from "../../../../repositories/camera-store";
import {
  ensurePostgresSeededOnce,
  hydrateStudentWorkspaceFromPostgres,
  listUsers,
} from "../../../../repositories/store";

export async function POST(request: Request) {
  const session = readVerifiedSessionFromRequest(request);
  if (!session || session.type !== "student") {
    return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  }

  const allowed = await checkDistributedRateLimit(`cam-upload:${session.id}`, 20, 60_000);
  if (!allowed) {
    return NextResponse.json(
      { error: "Too many upload attempts. Please wait a minute." },
      { status: 429 }
    );
  }

  const parsedReq = await parseBoundedJson<unknown>(request, 8_192);
  if (!parsedReq.ok) {
    return NextResponse.json({ error: parsedReq.error }, { status: parsedReq.status });
  }
  const parsed = CameraUploadUrlSchema.safeParse(parsedReq.data);
  if (!parsed.success) {
    return NextResponse.json(
      { error: `Invalid upload details (max ${Math.round(CAMERA_LIMITS.MAX_UPLOAD_BYTES / (1024 * 1024))} MB).` },
      { status: 400 }
    );
  }
  const input = parsed.data;

  if (!isAllowedCameraMime(input.mimeType)) {
    return NextResponse.json(
      { error: "Unsupported media format. Use WebM or MP4 recording." },
      { status: 400 }
    );
  }

  const nonce = await getCameraNonceById(input.nonceId);
  if (!nonce || nonce.userId !== session.id) {
    return NextResponse.json({ error: "Invalid interview session nonce" }, { status: 404 });
  }
  if (nonce.consumedAt) {
    return NextResponse.json({ error: "Nonce already used" }, { status: 409 });
  }
  if (Date.parse(nonce.expiresAt) <= Date.now()) {
    return NextResponse.json({ error: "Session expired. Start a new recording." }, { status: 410 });
  }

  const ok = await hydrateStudentWorkspaceFromPostgres(session.id);
  if (!ok) await ensurePostgresSeededOnce();
  const user = listUsers().find((u) => u.id === session.id);
  if (!user) {
    return NextResponse.json({ error: "Account not found" }, { status: 404 });
  }
  const proGate = enforceStudentPlanAccess(session, "pro_interview");
  if (proGate) return proGate;

  const plan = getUserPlanStatus(user);
  const tier = getCameraTierForUser({
    hasProAccess: plan.hasProAccess,
    hasInstitutionLicense: plan.hasProAccess && plan.badgeLabel === "Campus License",
  });
  const quota = await getCameraQuotaInfo(session.id, tier);
  if (nonce.confidenceLevel === "camera_verified" && quota.remaining <= 0) {
    return NextResponse.json(
      { error: "Monthly ranked camera interview quota reached.", code: "CAMERA_QUOTA_REACHED", quota },
      { status: 429 }
    );
  }

  const submissionId = `vs-${crypto.randomUUID()}`;
  const prompt = getCameraPromptById(nonce.promptId);
  const r2Ready = isR2Configured();
  const r2Key = r2Ready
    ? buildR2SubmissionKey({
        confidenceLevel: nonce.confidenceLevel,
        userId: session.id,
        submissionId,
        mimeType: input.mimeType,
      })
    : `local://${session.id}/${submissionId}`;

  const uploadUrl = r2Ready
    ? await createR2PresignedPutUrl({
        key: r2Key,
        mimeType: input.mimeType,
        sizeBytes: input.sizeBytes,
        expiresInSec: 300,
      })
    : null;

  const expiresAt =
    nonce.confidenceLevel === "audio_only"
      ? new Date(
          Date.now() + CAMERA_LIMITS.PRACTICE_RETENTION_DAYS * 24 * 60 * 60 * 1000
        ).toISOString()
      : null;

  const created = await createVideoSubmissionWithinQuota({
    id: submissionId,
    userId: session.id,
    promptId: nonce.promptId,
    projectRef: input.projectRef ?? null,
    mode: nonce.mode,
    confidenceLevel: nonce.confidenceLevel,
    personaId: nonce.personaId,
    domain:
      nonce.focusTopics && nonce.focusTopics.length > 0
        ? nonce.focusTopics[0]
        : prompt?.domain ?? "general",
    focusTopics: nonce.focusTopics,
    difficulty: nonce.difficulty,
    targetRole: nonce.targetRole,
    r2Key,
    mimeType: normalizeBaseMime(input.mimeType),
    sizeBytes: input.sizeBytes,
    durationSeconds: input.durationSeconds,
    visibility: "private", // Default strictly private
    isPinned: false,
    status: "uploading",
    transcript: "",
    rubricJson: null,
    fixItCards: [],
    reviewFlags: { tabSwitches: 0, unusualPauses: 0, status: "ok" },
    expiresAt,
  }, tier);
  if (!created.ok) {
    return NextResponse.json(
      { error: "Monthly ranked camera interview quota reached.", code: "CAMERA_QUOTA_REACHED", quota: created.quota },
      { status: 429 }
    );
  }
  const submission = created.submission;

  return NextResponse.json({
    ok: true,
    submissionId: submission.id,
    r2Key,
    uploadUrl,
    uploadMode: uploadUrl ? "r2_presigned_put" : "local_dev_no_r2",
    expiresAt,
  });
}
