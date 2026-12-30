import { NextResponse } from "next/server";
import {
  isSafeHttpsUrl,
  parseBoundedJson,
  readVerifiedSessionFromRequest,
  sanitizeSubmissionPayload,
  sanitizeText,
} from "../../../../domain/security";
import type { ArtifactType, CiStatus } from "../../../../domain/types";
import { enforceStudentPlanAccess } from "../../../../lib/plan-guard";
import { checkDistributedRateLimit } from "../../../../repositories/auth-state";
import {
  addMentorFeedback,
  approveSubtaskPeerReview,
  canSessionAccessGroupTarget,
  flushPendingPgWrites,
  hydrateStoreFromPostgres,
  hydrateSubtaskContextFromPostgres,
  isUserScrumMasterForSubtask,
  reportSubtaskBug,
  submitSubtaskArtifact,
  triggerSubtaskFallback,
} from "../../../../repositories/store";

const ALLOWED_CI_STATUS = new Set<CiStatus>([
  "not_required",
  "pending",
  "passed",
  "failed",
]);

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = readVerifiedSessionFromRequest(request);
  if (!session) {
    return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  }
  const allowed = await checkDistributedRateLimit(`subtask:${session.id}`, 120, 60_000);
  if (!allowed) {
    return NextResponse.json(
      { error: "Rate limit exceeded. Please wait a moment." },
      { status: 429 }
    );
  }
  const { id } = await context.params;
  try {
    const parsedReq = await parseBoundedJson<{
      action:
        | "submit_artifact"
        | "approve_peer_review"
        | "report_bug"
        | "trigger_fallback"
        | "add_feedback";
      submittedBy?: string;
      artifactType?: ArtifactType;
      payload?: Record<string, unknown>;
      ciStatus?: CiStatus;
      reviewerUserId?: string;
      storyId?: string;
      targetRole?: "frontend" | "backend";
      bugReport?: { title: string; steps: string; expected: string; actual: string };
      actorRole?: "scrum_master" | "mentor" | "quorum";
      mentorId?: string;
      comment?: string;
    }>(request, 65_536);
    if (!parsedReq.ok) {
      return NextResponse.json({ error: parsedReq.error }, { status: parsedReq.status });
    }
    const body = parsedReq.data;

    const scopedOk = await hydrateSubtaskContextFromPostgres(
      body.action === "report_bug" ? { storyId: body.storyId } : { subtaskId: id }
    );
    if (!scopedOk && !process.env.DATABASE_URL) {
      await hydrateStoreFromPostgres();
    }
    const blocked = enforceStudentPlanAccess(session);
    if (blocked) return blocked;

    const actorId = session.id;
    const accessTarget =
      body.action === "report_bug"
        ? { storyId: body.storyId }
        : { subtaskId: id };
    if (!canSessionAccessGroupTarget(session, accessTarget)) {
      return NextResponse.json(
        { error: "Access denied for this squad task" },
        { status: 403 }
      );
    }

    if (body.action === "submit_artifact") {
      const rawPayload =
        body.payload && typeof body.payload === "object" ? body.payload : {};
      const cleanPayload = sanitizeSubmissionPayload(rawPayload, 8000);
      cleanPayload.notes =
        typeof cleanPayload.notes === "string" ? cleanPayload.notes : "";
      if (typeof rawPayload.prUrl === "string" && rawPayload.prUrl.trim()) {
        if (!isSafeHttpsUrl(rawPayload.prUrl)) {
          return NextResponse.json(
            { error: "Invalid PR URL scheme; must be http(s)://" },
            { status: 400 }
          );
        }
        cleanPayload.prUrl = rawPayload.prUrl.trim();
      }
      const res = submitSubtaskArtifact(id, {
        submittedBy: actorId,
        artifactType: body.artifactType ?? "user_story",
        payload: cleanPayload,
        ciStatus: "not_required",
      });
      await flushPendingPgWrites();
      return NextResponse.json(res, {
        status: res.evaluation.passed ? 200 : 422,
      });
    }

    if (body.action === "approve_peer_review") {
      const subtask = approveSubtaskPeerReview(id, actorId);
      await flushPendingPgWrites();
      return NextResponse.json({ subtask });
    }

    if (body.action === "report_bug") {
      if (
        !body.storyId ||
        (body.targetRole !== "frontend" && body.targetRole !== "backend") ||
        !body.bugReport
      ) {
        return NextResponse.json({ error: "Missing bug report fields" }, { status: 400 });
      }
      const res = reportSubtaskBug(body.storyId, body.targetRole, actorId, {
        title: sanitizeText(body.bugReport.title, 200),
        steps: sanitizeText(body.bugReport.steps, 2000),
        expected: sanitizeText(body.bugReport.expected, 1000),
        actual: sanitizeText(body.bugReport.actual, 1000),
      });
      await flushPendingPgWrites();
      return NextResponse.json(res);
    }

    if (body.action === "trigger_fallback") {
      let safeActorRole: "mentor" | "scrum_master";
      if (session.type === "institute" || session.type === "superadmin") {
        safeActorRole = "mentor";
      } else if (isUserScrumMasterForSubtask(actorId, id)) {
        safeActorRole = "scrum_master";
      } else {
        return NextResponse.json(
          { error: "Only your squad's Scrum Master or a mentor can trigger fallback unblock." },
          { status: 403 }
        );
      }
      const res = triggerSubtaskFallback(
        id,
        actorId,
        safeActorRole
      );
      await flushPendingPgWrites();
      return NextResponse.json(res);
    }

    if (body.action === "add_feedback") {
      if (session.type !== "institute" && session.type !== "superadmin") {
        return NextResponse.json(
          { error: "Mentor or Institute authorization required" },
          { status: 403 }
        );
      }
      if (!body.comment?.trim()) {
        return NextResponse.json({ error: "comment is required" }, { status: 400 });
      }
      const feedback = addMentorFeedback({
        subtaskId: id,
        mentorId: session.id,
        comment: sanitizeText(body.comment, 1000),
      });
      await flushPendingPgWrites();
      return NextResponse.json({ feedback }, { status: 201 });
    }

    return NextResponse.json({ error: "Unknown action" }, { status: 400 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Action failed" },
      { status: 400 }
    );
  }
}
