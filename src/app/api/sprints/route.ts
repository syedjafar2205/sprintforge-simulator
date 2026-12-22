import { NextResponse } from "next/server";
import {
  isSafeHttpsUrl,
  parseBoundedJson,
  readVerifiedSessionFromRequest,
  sanitizeText,
} from "../../../domain/security";
import { enforceStudentPlanAccess } from "../../../lib/plan-guard";
import { checkDistributedRateLimit } from "../../../repositories/auth-state";
import {
  canSessionAccessGroupTarget,
  closeActiveSprint,
  ensurePostgresSeededOnce,
  flushPendingPgWrites,
  getGroupWorkspace,
  hydrateGroupBundleFromPostgres,
  hydrateUserByIdFromPostgres,
  submitSprintDemo,
} from "../../../repositories/store";

export async function GET(request: Request) {
  const session = readVerifiedSessionFromRequest(request);
  if (!session) {
    return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  }
  if (!(await checkDistributedRateLimit(`sprints-get:${session.id}`, 120, 60_000))) {
    return NextResponse.json(
      { error: "Rate limit exceeded. Please wait a minute." },
      { status: 429 }
    );
  }
  const { searchParams } = new URL(request.url);
  const groupId = searchParams.get("groupId") ?? "group-alpha";
  const [groupOk] = await Promise.all([
    hydrateGroupBundleFromPostgres(groupId),
    session.type === "student" ? hydrateUserByIdFromPostgres(session.id) : Promise.resolve(null),
  ]);
  if (!groupOk) {
    await ensurePostgresSeededOnce();
  }
  const blockedGet = enforceStudentPlanAccess(session);
  if (blockedGet) return blockedGet;
  try {
    const ws = getGroupWorkspace(groupId);
    if (!canSessionAccessGroupTarget(session, { groupId })) {
      return NextResponse.json({ error: "Access denied for this squad" }, { status: 403 });
    }
    return NextResponse.json({
      ...ws,
      users: ws.users.map((u) => ({
        id: u.id,
        name: u.name,
        userType: u.userType,
        githubUsername: u.githubUsername,
        college: u.college,
      })),
    });
  } catch {
    return NextResponse.json(
      { error: "Squad workspace not found." },
      { status: 404 }
    );
  }
}

export async function POST(request: Request) {
  const session = readVerifiedSessionFromRequest(request);
  if (!session) {
    return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  }
  const blockedPost = enforceStudentPlanAccess(session);
  if (blockedPost) return blockedPost;
  const allowed = await checkDistributedRateLimit(`sprints-post:${session.id}`, 60, 60_000);
  if (!allowed) {
    return NextResponse.json(
      { error: "Rate limit exceeded. Please wait a minute." },
      { status: 429 }
    );
  }
  try {
    const parsedReq = await parseBoundedJson<{
      action: "close" | "submit_demo";
      groupId: string;
      demoUrl?: string;
      summary?: string;
      retroWentWell?: string;
      retroImprove?: string;
      submittedBy?: string;
    }>(request, 32_768);
    if (!parsedReq.ok) {
      return NextResponse.json({ error: parsedReq.error }, { status: parsedReq.status });
    }
    const body = parsedReq.data;
    if (!body.groupId) {
      return NextResponse.json({ error: "groupId required" }, { status: 400 });
    }
    const groupOk = await hydrateGroupBundleFromPostgres(body.groupId);
    if (session.type === "student") {
      await hydrateUserByIdFromPostgres(session.id);
    }
    if (!groupOk) {
      await ensurePostgresSeededOnce();
    }
    if (!canSessionAccessGroupTarget(session, { groupId: body.groupId })) {
      return NextResponse.json({ error: "Access denied for this squad" }, { status: 403 });
    }
    if (body.action === "submit_demo") {
      if (body.demoUrl && !isSafeHttpsUrl(body.demoUrl)) {
        return NextResponse.json(
          { error: "Invalid demo URL scheme; must be http(s)://" },
          { status: 400 }
        );
      }
      const sprint = submitSprintDemo(body.groupId, {
        demoUrl: body.demoUrl?.trim() ?? "",
        summary: sanitizeText(body.summary ?? "", 2000),
        retroWentWell: sanitizeText(body.retroWentWell ?? "", 1000),
        retroImprove: sanitizeText(body.retroImprove ?? "", 1000),
        submittedBy: session.id,
      });
      await flushPendingPgWrites();
      return NextResponse.json({ sprint });
    }
    if (body.action !== "close") {
      return NextResponse.json({ error: "Invalid action" }, { status: 400 });
    }
    if (session.type !== "institute" && session.type !== "superadmin") {
      return NextResponse.json(
        { error: "Only an Institute Admin or Mentor can close the active sprint." },
        { status: 403 }
      );
    }
    const result = closeActiveSprint(body.groupId);
    await flushPendingPgWrites();
    return NextResponse.json(result);
  } catch {
    return NextResponse.json(
      { error: "Failed to update sprint." },
      { status: 400 }
    );
  }
}
