import { NextResponse } from "next/server";
import type { ArtifactType, CiStatus } from "../../../../domain/types";
import {
  addMentorFeedback,
  approveSubtaskPeerReview,
  reportSubtaskBug,
  submitSubtaskArtifact,
  triggerSubtaskFallback,
} from "../../../../repositories/store";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  try {
    const body = (await request.json()) as {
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
    };

    if (body.action === "submit_artifact") {
      const res = submitSubtaskArtifact(id, {
        submittedBy: body.submittedBy ?? "u-fe-1",
        artifactType: body.artifactType ?? "user_story",
        payload: body.payload ?? {},
        ciStatus: body.ciStatus ?? "not_required",
      });
      return NextResponse.json(res, {
        status: res.evaluation.passed ? 200 : 422,
      });
    }

    if (body.action === "approve_peer_review") {
      if (!body.reviewerUserId) {
        return NextResponse.json({ error: "reviewerUserId required" }, { status: 400 });
      }
      const subtask = approveSubtaskPeerReview(id, body.reviewerUserId);
      return NextResponse.json({ subtask });
    }

    if (body.action === "report_bug") {
      if (!body.storyId || !body.targetRole || !body.bugReport) {
        return NextResponse.json({ error: "Missing bug report fields" }, { status: 400 });
      }
      const res = reportSubtaskBug(
        body.storyId,
        body.targetRole,
        body.submittedBy ?? "u-mqa-1",
        body.bugReport
      );
      return NextResponse.json(res);
    }

    if (body.action === "trigger_fallback") {
      const res = triggerSubtaskFallback(
        id,
        body.submittedBy ?? "u-sm",
        body.actorRole ?? "scrum_master"
      );
      return NextResponse.json(res);
    }

    if (body.action === "add_feedback") {
      if (!body.comment?.trim()) {
        return NextResponse.json({ error: "comment is required" }, { status: 400 });
      }
      const feedback = addMentorFeedback({
        subtaskId: id,
        mentorId: body.mentorId ?? "mentor-1",
        comment: body.comment.trim(),
      });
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
