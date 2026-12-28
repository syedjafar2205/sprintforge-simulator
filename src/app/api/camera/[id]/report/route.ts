import { NextResponse } from "next/server";
import { VideoReportSchema } from "../../../../../domain/camera-types";
import {
  parseBoundedJson,
  readVerifiedSessionFromRequest,
  sanitizeText,
} from "../../../../../domain/security";
import { checkDistributedRateLimit } from "../../../../../repositories/auth-state";
import {
  ensurePostgresSeededOnce,
  hydrateUserByIdFromPostgres,
  listUsers,
} from "../../../../../repositories/store";
import {
  createVideoReport,
  getVideoSubmissionById,
} from "../../../../../repositories/camera-store";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const session = readVerifiedSessionFromRequest(request);
  if (!session || session.type !== "student") {
    return NextResponse.json({ error: "Sign in to report a recording." }, { status: 401 });
  }

  const allowed = await checkDistributedRateLimit(`video-report:${session.id}`, 10, 60_000);
  if (!allowed) {
    return NextResponse.json({ error: "Too many reports submitted. Please wait." }, { status: 429 });
  }

  const sub = await getVideoSubmissionById(id);
  if (!sub || sub.status === "deleted" || (!sub.isPinned && sub.userId !== session.id) || (sub.visibility === "private" && sub.userId !== session.id)) {
    return NextResponse.json({ error: "Recording not found" }, { status: 404 });
  }
  if (sub.visibility === "recruiter" && sub.userId !== session.id) {
    const [viewer, owner] = await Promise.all([
      hydrateUserByIdFromPostgres(session.id),
      hydrateUserByIdFromPostgres(sub.userId),
    ]);
    if (!viewer || !owner) {
      await ensurePostgresSeededOnce();
    }
    const v = viewer ?? listUsers().find((u) => u.id === session.id);
    const o = owner ?? listUsers().find((u) => u.id === sub.userId);
    const sameInstitute = Boolean(v?.institutionId) && v?.institutionId === o?.institutionId;
    if (!sameInstitute) {
      return NextResponse.json({ error: "Recording not found" }, { status: 404 });
    }
  }

  const parsedReq = await parseBoundedJson<unknown>(request, 4_096);
  if (!parsedReq.ok) {
    return NextResponse.json({ error: parsedReq.error }, { status: parsedReq.status });
  }
  const parsed = VideoReportSchema.safeParse(parsedReq.data);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Please provide a brief reason (5+ characters)." },
      { status: 400 }
    );
  }

  const report = await createVideoReport(
    sub.id,
    session.id,
    sanitizeText(parsed.data.reason, 400)
  );
  return NextResponse.json({ ok: true, report }, { status: 201 });
}
