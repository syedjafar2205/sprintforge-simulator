import { NextResponse } from "next/server";
import {
  buildSessionNumberMap,
  CameraPatchSchema,
} from "../../../../domain/camera-types";
import {
  extractClientIpAddress,
  parseBoundedJson,
  readVerifiedSessionFromRequest,
} from "../../../../domain/security";
import {
  createR2PlaybackUrl,
  deleteR2Object,
} from "../../../../lib/r2-storage";
import { checkDistributedRateLimit } from "../../../../repositories/auth-state";
import {
  deleteVideoSubmissionRecord,
  getIdeaCardBySubmissionId,
  getVideoFeedbackSummary,
  getVideoSubmissionById,
  listTurnsBySubmission,
  listUserVideoSubmissions,
  patchVideoSubmission,
} from "../../../../repositories/camera-store";
import {
  ensurePostgresSeededOnce,
  hydrateUserByIdFromPostgres,
  listUsers,
} from "../../../../repositories/store";

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const session = readVerifiedSessionFromRequest(request);
  const rateKey = session
    ? `cam-get:${session.id}`
    : `cam-get-ip:${extractClientIpAddress(request) ?? "local-client"}`;
  if (!(await checkDistributedRateLimit(rateKey, 120, 60_000))) {
    return NextResponse.json({ error: "Rate limit exceeded." }, { status: 429 });
  }
  const sub = await getVideoSubmissionById(id);
  if (!sub || sub.status === "deleted") {
    return NextResponse.json({ error: "Recording not found" }, { status: 404 });
  }

  const isOwner = session?.type === "student" && session.id === sub.userId;
  const isAdmin = session?.type === "superadmin";
  let isInstitute = false;
  let owner = listUsers().find((u) => u.id === sub.userId);
  if (!owner) {
    owner = (await hydrateUserByIdFromPostgres(sub.userId)) ?? undefined;
    if (!owner) {
      await ensurePostgresSeededOnce();
      owner = listUsers().find((u) => u.id === sub.userId);
    }
  }
  if (session?.type === "institute") {
    isInstitute = Boolean(owner?.institutionId && owner.institutionId === session.id);
  }

  if (sub.visibility === "private" && !isOwner && !isAdmin) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  if (sub.visibility === "recruiter" && !isOwner && !isAdmin && !isInstitute) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const [turns, playbackUrl, ideaCard, feedback, ownerSubs] = await Promise.all([
    listTurnsBySubmission(sub.id),
    createR2PlaybackUrl(sub.r2Key, {
      isPublic: sub.visibility === "public",
      expiresInSec: 1800,
    }),
    getIdeaCardBySubmissionId(sub.id),
    getVideoFeedbackSummary(sub.id, session?.type === "student" ? session.id : null),
    isOwner || isAdmin || isInstitute
      ? listUserVideoSubmissions(sub.userId, { includeUnready: false }).catch(() => [])
      : Promise.resolve([]),
  ]);
  const sessionNumber = ownerSubs.length
    ? buildSessionNumberMap(ownerSubs).get(sub.id) ?? null
    : null;

  // Never expose private reviewFlags, r2Key, userId, or fixItCards outside owner/admin/institute
  const safeSub =
    isOwner || isAdmin || isInstitute
      ? sub
      : {
          id: sub.id,
          mode: sub.mode,
          confidenceLevel: sub.confidenceLevel,
          personaId: sub.personaId,
          domain: sub.domain,
          targetRole: sub.targetRole,
          durationSeconds: sub.durationSeconds,
          visibility: sub.visibility,
          isPinned: sub.isPinned,
          rubricJson: sub.rubricJson,
          transcript: sub.transcript,
          createdAt: sub.createdAt,
          updatedAt: sub.updatedAt,
          status: sub.status,
          reviewFlags: { tabSwitches: 0, unusualPauses: 0, status: "ok" as const },
        };

  return NextResponse.json({
    ok: true,
    submission: safeSub,
    studentName: owner?.name || null,
    sessionNumber,
    turns,
    playbackUrl,
    ideaCard,
    feedback,
  });
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const session = readVerifiedSessionFromRequest(request);
  if (!session || session.type !== "student") {
    return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  }
  if (!(await checkDistributedRateLimit(`cam-patch:${session.id}`, 60, 60_000))) {
    return NextResponse.json({ error: "Rate limit exceeded." }, { status: 429 });
  }

  const parsedReq = await parseBoundedJson<unknown>(request, 4_096);
  if (!parsedReq.ok) {
    return NextResponse.json({ error: parsedReq.error }, { status: parsedReq.status });
  }
  const parsed = CameraPatchSchema.safeParse(parsedReq.data);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid update payload" }, { status: 400 });
  }
  const input = parsed.data;

  // Require explicit consent before moving a recording out of 'private'
  if (
    (input.visibility === "recruiter" || input.visibility === "public") &&
    input.consentConfirmed !== true
  ) {
    return NextResponse.json(
      { error: "Explicit consent is required before sharing a recording." },
      { status: 400 }
    );
  }

  const res = await patchVideoSubmission(id, session.id, {
    visibility: input.visibility,
    isPinned: input.isPinned,
  });
  if (!res.ok) {
    return NextResponse.json({ error: res.error, code: res.code }, { status: res.status });
  }
  return NextResponse.json({ ok: true, submission: res.submission });
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const session = readVerifiedSessionFromRequest(request);
  if (!session || (session.type !== "student" && session.type !== "superadmin")) {
    return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  }
  if (!(await checkDistributedRateLimit(`cam-del:${session.id}`, 30, 60_000))) {
    return NextResponse.json({ error: "Rate limit exceeded." }, { status: 429 });
  }

  const deleted = await deleteVideoSubmissionRecord(
    id,
    session.id,
    session.type === "superadmin"
  );
  if (!deleted) {
    return NextResponse.json({ error: "Recording not found" }, { status: 404 });
  }

  await deleteR2Object(deleted.r2Key);
  return NextResponse.json({ ok: true, deletedId: deleted.id });
}
