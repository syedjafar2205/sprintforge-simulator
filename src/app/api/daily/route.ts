import { NextResponse } from "next/server";
import { verifyPublicGithubPrUrl } from "../../../domain/github-verify";
import type { CiStatus, RoleId } from "../../../domain/types";
import {
  checkRateLimit,
  isSafeHttpsUrl,
  readVerifiedSessionFromRequest,
  sanitizeText,
} from "../../../domain/security";
import {
  advanceStudentDemoDay,
  fastTrackStudentPlacement,
  flushPendingPgWrites,
  getStudentDailyWorkspace,
  hydrateStoreFromPostgres,
  hydrateStudentWorkspaceFromPostgres,
  submitStudentDailyTask,
  switchSandboxRole,
} from "../../../repositories/store";

export async function GET(request: Request) {
  const session = readVerifiedSessionFromRequest(request);
  if (!session || session.type !== "student") {
    return NextResponse.json(
      { error: "Student authentication required" },
      { status: 401 }
    );
  }
  const scopedOk = await hydrateStudentWorkspaceFromPostgres(session.id);
  if (!scopedOk) {
    await hydrateStoreFromPostgres();
  }
  const userId = session.id;
  try {
    return NextResponse.json(getStudentDailyWorkspace(userId));
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "User not found" },
      { status: 404 }
    );
  }
}

export async function POST(request: Request) {
  const session = readVerifiedSessionFromRequest(request);
  if (!session || session.type !== "student") {
    return NextResponse.json(
      { error: "Student authentication required" },
      { status: 401 }
    );
  }
  const scopedOk = await hydrateStudentWorkspaceFromPostgres(session.id);
  if (!scopedOk) {
    await hydrateStoreFromPostgres();
  }
  try {
    const body = (await request.json()) as {
      action:
        | "submit"
        | "advance_demo_day"
        | "switch_sandbox_role"
        | "placement_fast_track";
      userId?: string;
      taskId?: string;
      subItemId?: string;
      roleId?: RoleId;
      targetProjectNumber?: 11 | 41;
      diagnosticScore?: number;
      preferredTechStack?: string;
      payload?: Record<string, unknown>;
      ciStatus?: CiStatus;
    };

    const effectiveUserId = session.id;

    if (!effectiveUserId) {
      return NextResponse.json({ error: "userId is required" }, { status: 400 });
    }

    if (body.action === "switch_sandbox_role") {
      if (!body.roleId) {
        return NextResponse.json({ error: "roleId is required" }, { status: 400 });
      }
      const workspace = switchSandboxRole(effectiveUserId, body.roleId);
      await flushPendingPgWrites();
      return NextResponse.json({ workspace });
    }

    if (body.action === "advance_demo_day") {
      const workspace = advanceStudentDemoDay(effectiveUserId);
      await flushPendingPgWrites();
      return NextResponse.json({ workspace });
    }

    if (body.action === "placement_fast_track") {
      if (body.targetProjectNumber !== 11 && body.targetProjectNumber !== 41) {
        return NextResponse.json(
          { error: "Pass 2+ diagnostic questions to fast-track to Project 11 or 41." },
          { status: 400 }
        );
      }
      const workspace = fastTrackStudentPlacement(
        effectiveUserId,
        body.targetProjectNumber,
        Number(body.diagnosticScore ?? 0),
        typeof body.preferredTechStack === "string"
          ? sanitizeText(body.preferredTechStack)
          : undefined
      );
      await flushPendingPgWrites();
      return NextResponse.json({ workspace });
    }

    if (!checkRateLimit(`daily:${effectiveUserId}`, 120, 60_000)) {
      return NextResponse.json(
        { error: "Rate limit exceeded. Please wait a moment." },
        { status: 429 }
      );
    }

    if (body.action === "submit") {
      if (!body.taskId) {
        return NextResponse.json({ error: "taskId is required" }, { status: 400 });
      }
      const rawPayload = body.payload ?? {};
      const cleanPayload: Record<string, unknown> = {
        ...rawPayload,
        notes:
          typeof rawPayload.notes === "string"
            ? sanitizeText(rawPayload.notes)
            : "",
      };
      if (typeof rawPayload.prUrl === "string" && rawPayload.prUrl.trim()) {
        if (!isSafeHttpsUrl(rawPayload.prUrl)) {
          return NextResponse.json(
            { error: "Invalid PR URL scheme; must be http(s)://" },
            { status: 400 }
          );
        }
        cleanPayload.prUrl = rawPayload.prUrl.trim();
      }
      let prVerification = undefined;
      if (typeof cleanPayload.prUrl === "string") {
        prVerification = await verifyPublicGithubPrUrl(cleanPayload.prUrl);
        if (prVerification.status === "verified") {
          cleanPayload.prVerification = prVerification;
        }
      }
      const res = submitStudentDailyTask(
        effectiveUserId,
        body.taskId,
        cleanPayload,
        body.ciStatus ?? "not_required",
        body.subItemId
      );
      await flushPendingPgWrites();
      return NextResponse.json(
        { ...res, prVerification },
        {
          status: res.evaluation.passed ? 200 : 422,
        }
      );
    }

    return NextResponse.json({ error: "Invalid action" }, { status: 400 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Action failed" },
      { status: 400 }
    );
  }
}
