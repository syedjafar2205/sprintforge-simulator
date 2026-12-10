import { NextResponse } from "next/server";
import {
  parseBoundedJson,
  readVerifiedSessionFromRequest,
  sanitizeText,
} from "../../../../domain/security";
import { enforceStudentPlanAccess } from "../../../../lib/plan-guard";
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
    }>(request, 32_768);
    if (!parsedReq.ok) {
      return NextResponse.json({ error: parsedReq.error }, { status: parsedReq.status });
    }
    const body = parsedReq.data;
    const score = Math.max(0, Math.min(100, Math.round(Number(body.score ?? 0))));
    const ws = getStudentDailyWorkspace(session.id);
    const saved = saveMockInterviewScore({
      userId: session.id,
      projectNumber: ws.progress.projectNumber,
      sprintNumber: ws.progress.sprintNumber,
      roleId: ws.progress.roleId,
      taskTitle: sanitizeText(body.taskTitle ?? "Daily Sprint Interview", 180),
      score,
      feedback: (body.feedback ?? []).slice(0, 6).map((f) => sanitizeText(String(f), 300)),
    });
    await flushPendingPgWrites();
    return NextResponse.json({
      record: saved,
      scores: listStudentInterviewScores(session.id),
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to save interview score" },
      { status: 400 }
    );
  }
}
