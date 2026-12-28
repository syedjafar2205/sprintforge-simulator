import { NextResponse } from "next/server";
import { VideoFeedbackSchema } from "../../../../../domain/camera-types";
import {
  parseBoundedJson,
  readVerifiedSessionFromRequest,
} from "../../../../../domain/security";
import { checkDistributedRateLimit } from "../../../../../repositories/auth-state";
import {
  getVideoSubmissionById,
  toggleVideoFeedbackChip,
} from "../../../../../repositories/camera-store";
import {
  ensurePostgresSeededOnce,
  hydrateUserByIdFromPostgres,
  listUsers,
} from "../../../../../repositories/store";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const session = readVerifiedSessionFromRequest(request);
  if (!session || session.type !== "student") {
    return NextResponse.json({ error: "Sign in as a student to react." }, { status: 401 });
  }

  const allowed = await checkDistributedRateLimit(`video-feedback:${session.id}`, 60, 60_000);
  if (!allowed) {
    return NextResponse.json({ error: "Too many reactions. Please wait a minute." }, { status: 429 });
  }

  const sub = await getVideoSubmissionById(id);
  if (!sub || sub.status !== "ready") {
    return NextResponse.json({ error: "Recording not found" }, { status: 404 });
  }
  if (sub.userId === session.id) {
    return NextResponse.json(
      { error: "You cannot give feedback chips on your own recording." },
      { status: 400 }
    );
  }
  if (!sub.isPinned || sub.visibility === "private") {
    return NextResponse.json({ error: "Recording is not shared for feedback." }, { status: 403 });
  }
  if (sub.visibility === "recruiter") {
    const [viewerH, ownerH] = await Promise.all([
      hydrateUserByIdFromPostgres(session.id),
      hydrateUserByIdFromPostgres(sub.userId),
    ]);
    if (!viewerH || !ownerH) await ensurePostgresSeededOnce();
    const viewer = viewerH ?? listUsers().find((u) => u.id === session.id);
    const owner = ownerH ?? listUsers().find((u) => u.id === sub.userId);
    const sameInstitute =
      Boolean(viewer?.institutionId) && viewer?.institutionId === owner?.institutionId;
    if (!sameInstitute) {
      return NextResponse.json({ error: "Recording is restricted to its campus." }, { status: 403 });
    }
  }

  const parsedReq = await parseBoundedJson<unknown>(request, 2_048);
  if (!parsedReq.ok) {
    return NextResponse.json({ error: parsedReq.error }, { status: parsedReq.status });
  }
  const parsed = VideoFeedbackSchema.safeParse(parsedReq.data);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid feedback chip type." }, { status: 400 });
  }

  const result = await toggleVideoFeedbackChip(sub.id, session.id, parsed.data.chipType);
  return NextResponse.json({ ok: true, ...result });
}
