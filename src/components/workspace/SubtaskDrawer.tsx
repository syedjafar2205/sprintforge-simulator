"use client";

import React, { useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  GitPullRequest,
  HelpCircle,
  MessageSquareHeart,
  ShieldAlert,
  Wrench,
  X,
} from "lucide-react";
import { Button, Card, Input, Label, Mark } from "../roleloop/ui";
import { ROLE_CATALOG, ROLE_HINTS } from "../../domain/roles";
import type {
  ArtifactType,
  MentorFeedback,
  Story,
  Subtask,
  SubtaskArtifact,
  User,
} from "../../domain/types";

interface SubtaskDrawerProps {
  subtask: Subtask;
  story?: Story;
  artifacts: SubtaskArtifact[];
  feedbacks: MentorFeedback[];
  users: User[];
  activeUserId: string;
  onClose: () => void;
  onUpdated: () => Promise<void>;
}

function defaultArtifactType(roleId: Subtask["roleId"]): ArtifactType {
  switch (roleId) {
    case "ba":
    case "po":
      return "user_story";
    case "ui_ux":
    case "designer":
    case "data_eng":
      return "design_spec";
    case "scrum_master":
      return "sprint_ceremony";
    case "frontend":
    case "backend":
      return "github_pr";
    case "security":
    case "manual_qa":
      return "manual_test_run";
    case "auto_qa":
      return "auto_test_pr";
    case "test_lead":
      return "qa_signoff";
    case "devops":
    case "prod_ops":
      return "prod_release";
  }
}

export function SubtaskDrawer({
  subtask,
  story,
  artifacts,
  feedbacks,
  users,
  activeUserId,
  onClose,
  onUpdated,
}: SubtaskDrawerProps) {
  const roleDef = ROLE_CATALOG[subtask.roleId];
  const hints = ROLE_HINTS[subtask.roleId];
  const [notes, setNotes] = useState("");
  const [prUrl, setPrUrl] = useState(
    subtask.prUrl ?? "https://github.com/roleloop-templates/shopfast-alpha/pull/42"
  );
  const [bugTitle, setBugTitle] = useState("");
  const [bugSteps, setBugSteps] = useState("");
  const [bugTarget, setBugTarget] = useState<"frontend" | "backend">("frontend");
  const [showBugForm, setShowBugForm] = useState(false);
  const [showHints, setShowHints] = useState(false);
  const [feedbackComment, setFeedbackComment] = useState("");
  const [evalResult, setEvalResult] = useState<{
    passed: boolean;
    score: number;
    errors: string[];
    suggestions: string[];
  } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isPrRole =
    subtask.roleId === "frontend" ||
    subtask.roleId === "backend" ||
    subtask.roleId === "auto_qa";

  async function postSubtaskAction(payload: Record<string, unknown>) {
    setBusy(true);
    setError(null);
    setEvalResult(null);
    try {
      const res = await fetch(`/api/subtasks/${subtask.id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as {
        error?: string;
        evaluation?: {
          passed: boolean;
          score: number;
          errors: string[];
          suggestions: string[];
        };
      };
      if (data.evaluation) {
        setEvalResult(data.evaluation);
        if (!data.evaluation.passed) {
          await onUpdated();
          return;
        }
      }
      if (!res.ok) throw new Error(data.error ?? "Action failed");
      await onUpdated();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Action failed");
    } finally {
      setBusy(false);
    }
  }

  async function handleSubmitDeliverable(e: React.FormEvent) {
    e.preventDefault();
    await postSubtaskAction({
      action: "submit_artifact",
      submittedBy: activeUserId,
      artifactType: defaultArtifactType(subtask.roleId),
      ciStatus: isPrRole ? "passed" : "not_required",
      payload: isPrRole
        ? { prUrl: prUrl.trim(), notes: notes.trim() || "PR ready for peer review" }
        : { notes: notes.trim() || `${roleDef.deliverableType} completed` },
    });
  }

  async function handleApprovePeerReview() {
    const reviewer =
      users.find((u) => u.userType === "student" && u.id !== subtask.assigneeId)
        ?.id ?? "u-fe-1";
    await postSubtaskAction({
      action: "approve_peer_review",
      reviewerUserId: reviewer,
    });
  }

  async function handleReportBug(e: React.FormEvent) {
    e.preventDefault();
    if (!story) return;
    await postSubtaskAction({
      action: "report_bug",
      storyId: story.id,
      targetRole: bugTarget,
      submittedBy: activeUserId,
      bugReport: {
        title: bugTitle.trim() || "Edge case failure",
        steps: bugSteps.trim() || "Reproduce on slow 3G",
        expected: "Handled gracefully",
        actual: "Unexpected state",
      },
    });
    setShowBugForm(false);
  }

  async function handleFallback() {
    await postSubtaskAction({
      action: "trigger_fallback",
      submittedBy: activeUserId || "u-fe-1",
      actorRole: "scrum_master",
    });
  }

  async function handleAddFeedback(e: React.FormEvent) {
    e.preventDefault();
    if (!feedbackComment.trim()) return;
    await postSubtaskAction({
      action: "add_feedback",
      mentorId: "mentor-1",
      comment: feedbackComment.trim(),
    });
    setFeedbackComment("");
  }

  return (
    <div className="fixed inset-0 z-[115] flex justify-end bg-black/40">
      <div className="h-dvh w-full max-w-lg overflow-y-auto overscroll-contain border-l-2 border-[var(--ink)] bg-[var(--paper)] px-5 pt-[max(1.25rem,env(safe-area-inset-top,0px))] pb-[max(1.25rem,env(safe-area-inset-bottom,0px))] space-y-5">
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <Mark color={roleDef.color}>{roleDef.shortLabel}</Mark>
              {story && <Mark color="surface">{story.storyKey}</Mark>}
              <Mark
                color={
                  subtask.status === "done"
                    ? "acid"
                    : subtask.status === "bug_rework"
                      ? "coral"
                      : "yellow"
                }
              >
                {subtask.status.replace("_", " ")}
              </Mark>
            </div>
            <h2 className="headline text-xl">{subtask.title}</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="btn press !h-9 !px-2.5"
            aria-label="Close drawer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {story && (
          <Card variant="flat" className="p-3.5 space-y-2">
            <Label>Parent Story · {story.title}</Label>
            <p className="text-xs text-[var(--ink-2)]">{story.description}</p>
            <ul className="list-disc pl-4 text-xs space-y-0.5">
              {story.acceptanceCriteria.map((ac) => (
                <li key={ac}>{ac}</li>
              ))}
            </ul>
          </Card>
        )}

        {error && (
          <Card variant="accent" accentColor="coral" className="p-3 text-xs font-bold">
            {error}
          </Card>
        )}

        {evalResult && !evalResult.passed && (
          <Card variant="accent" accentColor="coral" className="p-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <Label>Evaluation Failed ({evalResult.score}%)</Label>
              <Mark color="surface">Needs Fixes</Mark>
            </div>
            <div className="space-y-1">
              <p className="text-xs font-extrabold">Errors Found:</p>
              <ul className="list-disc pl-4 text-xs space-y-0.5">
                {evalResult.errors.map((err) => (
                  <li key={err}>{err}</li>
                ))}
              </ul>
            </div>
            <div className="space-y-1 pt-1 border-t border-[var(--ink)]">
              <p className="text-xs font-extrabold">Suggestions to Fix:</p>
              <ul className="list-disc pl-4 text-xs space-y-0.5">
                {evalResult.suggestions.map((sug) => (
                  <li key={sug}>{sug}</li>
                ))}
              </ul>
            </div>
          </Card>
        )}

        {evalResult && evalResult.passed && (
          <Card variant="accent" accentColor="acid" className="p-3 text-xs font-bold">
            Evaluation Passed ({evalResult.score}%) — Submitted work matches expected criteria!
          </Card>
        )}

        {/* Role Deliverable Submission */}
        {subtask.status !== "done" && subtask.status !== "peer_review" && (
          <Card className="p-4 space-y-3">
            <Label>Submit Today&apos;s Work ({roleDef.deliverableType})</Label>
            <form onSubmit={handleSubmitDeliverable} className="space-y-3">
              {isPrRole && (
                <div className="space-y-1">
                  <Label htmlFor="pr-url">RoleLoop Pull Request URL</Label>
                  <Input
                    id="pr-url"
                    value={prUrl}
                    onChange={(e) => setPrUrl(e.target.value)}
                    required
                  />
                </div>
              )}
              <div className="space-y-1">
                <Label htmlFor="deliverable-notes">
                  {subtask.roleId === "designer"
                    ? "API Contract / Schema Spec"
                    : subtask.roleId === "prod_ops"
                      ? "Release & Post-Prod Verification Notes"
                      : "Implementation / Verification Summary"}
                </Label>
                <textarea
                  id="deliverable-notes"
                  rows={3}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder={`Describe what you built or checked as ${roleDef.name}...`}
                  className="w-full rounded-[var(--r)] border-2 border-[var(--ink)] bg-[var(--field)] p-2.5 text-sm"
                />
              </div>
              <Button
                type="submit"
                variant="accent"
                accentColor={roleDef.color}
                className="w-full"
                disabled={busy}
              >
                {isPrRole ? (
                  <GitPullRequest className="h-4 w-4" />
                ) : (
                  <CheckCircle2 className="h-4 w-4" />
                )}
                {isPrRole ? "Submit Code for Teammate Review" : "Submit Today's Work"}
              </Button>
            </form>
          </Card>
        )}

        {/* Peer Review Gate */}
        {subtask.status === "peer_review" && (
          <Card variant="accent" accentColor="lavender" className="p-4 space-y-3">
            <Label>Teammate Review Step</Label>
            <p className="text-xs font-medium">
              PR submitted ({subtask.prUrl}). Another teammate must approve before
              QA can start.
            </p>
            <Button
              variant="primary"
              onClick={handleApprovePeerReview}
              disabled={busy}
              className="w-full"
            >
              <CheckCircle2 className="h-4 w-4" />
              Approve Peer PR (Teammate Sign-off)
            </Button>
          </Card>
        )}

        {/* Manual QA Bug Rework Loop */}
        {subtask.roleId === "manual_qa" && (
          <Card className="p-4 space-y-3">
            <div className="flex items-center justify-between">
              <Label>QA Defect Escalation</Label>
              <Button
                size="sm"
                variant="accent"
                accentColor="coral"
                onClick={() => setShowBugForm((v) => !v)}
              >
                <AlertTriangle className="h-3.5 w-3.5" />
                {showBugForm ? "Cancel" : "Report Bug -> Dev"}
              </Button>
            </div>
            {showBugForm && (
              <form onSubmit={handleReportBug} className="space-y-2.5 pt-1">
                <select
                  value={bugTarget}
                  onChange={(e) =>
                    setBugTarget(e.target.value as "frontend" | "backend")
                  }
                  className="h-9 w-full rounded-[var(--r)] border-2 border-[var(--ink)] bg-[var(--field)] px-2.5 text-xs font-bold"
                >
                  <option value="frontend">Route Bug to Frontend Dev</option>
                  <option value="backend">Route Bug to Backend Dev</option>
                </select>
                <Input
                  placeholder="Bug title (e.g., Coupon applies twice)"
                  value={bugTitle}
                  onChange={(e) => setBugTitle(e.target.value)}
                  required
                />
                <Input
                  placeholder="Reproduction steps"
                  value={bugSteps}
                  onChange={(e) => setBugSteps(e.target.value)}
                  required
                />
                <Button type="submit" variant="danger" className="w-full" disabled={busy}>
                  Send Bug Back to Dev
                </Button>
              </form>
            )}
          </Card>
        )}

        {/* Scrum Master / Mentor Deterministic Fallback */}
        {subtask.status !== "done" && (
          <Card variant="flat" className="p-4 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div>
                <Label>Teammate Absent / Blocked?</Label>
                <p className="text-xs text-[var(--ink-2)]">
                  Scrum Master or Mentor can unblock with a deterministic template.
                </p>
              </div>
              <Button size="sm" onClick={handleFallback} disabled={busy}>
                <Wrench className="h-3.5 w-3.5" />
                Unblock Fallback
              </Button>
            </div>
          </Card>
        )}

        {/* Role Hints (Between Reviews) */}
        <Card variant="flat" className="p-3.5 space-y-2">
          <div className="flex items-center justify-between">
            <Label className="flex items-center gap-1.5">
              <HelpCircle className="h-3.5 w-3.5" />
              Stuck? Role Hints
            </Label>
            <Button size="sm" onClick={() => setShowHints((v) => !v)}>
              {showHints ? "Hide Hints" : "Show Hints"}
            </Button>
          </div>
          {showHints && (
            <ul className="list-disc pl-4 text-xs space-y-1 text-[var(--ink-2)]">
              {hints.map((h) => (
                <li key={h}>{h}</li>
              ))}
            </ul>
          )}
        </Card>

        {/* Artifact History */}
        <div className="space-y-2">
          <Label>Submitted Artifacts ({artifacts.length})</Label>
          {artifacts.length === 0 ? (
            <p className="text-xs text-[var(--ink-3)]">No artifacts submitted yet.</p>
          ) : (
            artifacts.map((art) => (
              <Card key={art.id} variant="flat" className="p-3 space-y-1">
                <div className="flex items-center justify-between">
                  <Mark color="surface">{art.artifactType}</Mark>
                  <span className="label text-[10px]">CI: {art.ciStatus}</span>
                </div>
                <pre className="text-[11px] font-mono whitespace-pre-wrap text-[var(--ink-2)]">
                  {JSON.stringify(art.payload, null, 2)}
                </pre>
              </Card>
            ))
          )}
        </div>

        {/* Mentor / Instructor Feedback */}
        <Card className="p-4 space-y-3">
          <Label className="flex items-center gap-1.5">
            <MessageSquareHeart className="h-3.5 w-3.5" />
            Mentor Feedback ({feedbacks.length})
          </Label>
          {feedbacks.map((fb) => (
            <div
              key={fb.id}
              className="rounded-[var(--r)] border-2 border-[var(--line-mid)] bg-[var(--field)] p-2.5 text-xs space-y-1"
            >
              <span className="font-extrabold">{fb.mentorName}</span>
              <p className="text-[var(--ink-2)]">{fb.comment}</p>
            </div>
          ))}
          <form onSubmit={handleAddFeedback} className="flex gap-2">
            <Input
              placeholder="Leave mentor feedback on this deliverable..."
              value={feedbackComment}
              onChange={(e) => setFeedbackComment(e.target.value)}
            />
            <Button type="submit" size="sm" variant="primary" disabled={busy}>
              Send
            </Button>
          </form>
        </Card>

        {subtask.isFallbackSimulated && (
          <div className="flex items-center gap-2 text-xs font-bold text-[var(--warning)]">
            <ShieldAlert className="h-4 w-4" />
            Completed via Scrum Master / Mentor Fallback Template
          </div>
        )}
      </div>
    </div>
  );
}
