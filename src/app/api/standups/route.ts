import { NextResponse } from "next/server";
import { ROLE_CATALOG } from "../../../domain/roles";
import {
  checkRateLimit,
  parseBoundedJson,
  readVerifiedSessionFromRequest,
  sanitizeText,
} from "../../../domain/security";
import type { RoleId } from "../../../domain/types";
import { enforceStudentPlanAccess } from "../../../lib/plan-guard";
import {
  addStandup,
  canSessionAccessGroupTarget,
  ensurePostgresSeededOnce,
  flushPendingPgWrites,
  getGroupWorkspace,
  hydrateScopedStandupsFromPostgres,
  hydrateStoreFromPostgres,
  hydrateStudentWorkspaceFromPostgres,
} from "../../../repositories/store";

export async function GET(request: Request) {
  const session = readVerifiedSessionFromRequest(request);
  if (!session) {
    return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  }
  const scopedOk =
    session.type === "student"
      ? await hydrateStudentWorkspaceFromPostgres(session.id)
      : false;
  if (!scopedOk) {
    if (session.type === "student") {
      await ensurePostgresSeededOnce();
    } else {
      await hydrateStoreFromPostgres();
    }
  }
  const blockedGet = enforceStudentPlanAccess(session);
  if (blockedGet) return blockedGet;
  const { searchParams } = new URL(request.url);
  const groupId = searchParams.get("groupId") ?? "group-alpha";
  if (!canSessionAccessGroupTarget(session, { groupId })) {
    return NextResponse.json({ error: "Access denied for this squad" }, { status: 403 });
  }
  const ws = getGroupWorkspace(groupId);
  if (ws.activeSprint?.id) {
    await hydrateScopedStandupsFromPostgres(ws.activeSprint.id);
  }
  const refreshed = getGroupWorkspace(groupId);
  return NextResponse.json({ standups: refreshed.standups });
}

export async function POST(request: Request) {
  const session = readVerifiedSessionFromRequest(request);
  if (!session || session.type !== "student") {
    return NextResponse.json(
      { error: "Student authentication required" },
      { status: 401 }
    );
  }
  if (!checkRateLimit(`standups-post:${session.id}`, 60, 60_000)) {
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
      sprintId: string;
      userId?: string;
      roleId: RoleId;
      yesterday: string;
      today: string;
      blocker: string;
    }>(request, 32_768);
    if (!parsedReq.ok) {
      return NextResponse.json({ error: parsedReq.error }, { status: parsedReq.status });
    }
    const body = parsedReq.data;
    const sprintId = sanitizeText(body.sprintId ?? "", 100);
    if (!body.roleId || !(body.roleId in ROLE_CATALOG)) {
      return NextResponse.json({ error: "Valid roleId is required" }, { status: 400 });
    }
    if (!canSessionAccessGroupTarget(session, { sprintId })) {
      return NextResponse.json({ error: "Access denied for this squad" }, { status: 403 });
    }
    const standup = addStandup({
      sprintId,
      userId: session.id,
      roleId: body.roleId,
      yesterday: sanitizeText(body.yesterday, 1000),
      today: sanitizeText(body.today, 1000),
      blocker: sanitizeText(body.blocker, 500),
    });
    await flushPendingPgWrites();
    return NextResponse.json({ standup }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to save standup" },
      { status: 400 }
    );
  }
}
