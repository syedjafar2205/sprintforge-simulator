"use client";

import React, { useState } from "react";
import Link from "next/link";
import { CheckCircle2, ExternalLink, GitPullRequest } from "lucide-react";
import { ROLE_CATALOG } from "../../domain/roles";
import type { Subtask, User } from "../../domain/types";
import { Button, Card, Label, Mark } from "../roleloop/ui";

export function PeerReviewsCard({
  groupId,
  groupName,
  subtasks,
  users,
  currentUserId,
  onApproved,
}: {
  groupId: string;
  groupName: string;
  subtasks: Subtask[];
  users: User[];
  currentUserId: string;
  onApproved: () => Promise<void>;
}) {
  const [approvingId, setApprovingId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const prioritized = [...subtasks]
    .sort((a, b) => {
      const rank = (s: Subtask) =>
        s.status === "peer_review" ? 0 : s.status === "in_progress" ? 1 : s.status === "todo" ? 2 : 3;
      return rank(a) - rank(b);
    })
    .slice(0, 6);

  async function handleApprovePeer(sub: Subtask) {
    setApprovingId(sub.id);
    setNotice(null);
    try {
      const res = await fetch(`/api/subtasks/${encodeURIComponent(sub.id)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "approve_peer_review" }),
      });
      if (!res.ok) {
        const err = (await res.json().catch(() => ({}))) as { error?: string };
        setNotice(err.error ?? "Could not approve peer deliverable.");
        return;
      }
      setNotice(`Approved "${sub.title}" cleanly — sprint story status updated!`);
      await onApproved();
    } finally {
      setApprovingId(null);
    }
  }

  if (subtasks.length === 0) {
    return null;
  }

  return (
    <Card className="p-4 sm:p-5 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[var(--line-soft)]">
        <div>
          <Label className="flex items-center gap-1.5">
            <GitPullRequest className="h-3.5 w-3.5" />
            Teammate Code &amp; Task Reviews · {groupName}
          </Label>
          <p className="text-xs text-[var(--ink-2)] mt-0.5">
            Review classmates&apos; sprint tasks and approve PRs ready for QA &amp; release.
          </p>
        </div>
        <Link
          href={`/groups/${encodeURIComponent(groupId)}/workspace`}
          className="btn press !h-8 text-xs shrink-0"
        >
          Open Full Squad Board
          <ExternalLink className="h-3 w-3" />
        </Link>
      </div>

      {notice && (
        <div className="rounded-[var(--r-sm)] border-2 border-[var(--ink)] bg-[var(--acid)] text-[#111] px-3 py-1.5 text-xs font-extrabold">
          {notice}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
        {prioritized.map((sub) => {
          const role = ROLE_CATALOG[sub.roleId];
          const assignee = users.find((u) => u.id === sub.assigneeId);
          const isMine = sub.assigneeId === currentUserId;
          const canApprove = sub.status === "peer_review" && !isMine;
          return (
            <div
              key={sub.id}
              className="rounded-[var(--r-sm)] border-2 border-[var(--ink)] bg-[var(--paper-2)] p-3 flex flex-col justify-between gap-2 text-xs"
            >
              <div className="space-y-1">
                <div className="flex flex-wrap items-center justify-between gap-1.5">
                  <Mark color={role.color} className="text-[10px]">
                    {role.shortLabel}
                  </Mark>
                  <Mark
                    color={
                      sub.status === "done"
                        ? "acid"
                        : sub.status === "peer_review"
                          ? "yellow"
                          : "surface"
                    }
                    className="text-[10px]"
                  >
                    {sub.status.replace("_", " ")}
                  </Mark>
                </div>
                <p className="font-extrabold leading-snug">{sub.title}</p>
                <p className="text-[11px] text-[var(--ink-2)]">
                  Assignee: {assignee?.name ?? "Squad Seat"}
                  {isMine ? " (You)" : ""} · CI: {sub.ciStatus}
                </p>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-[var(--line-soft)]">
                {sub.prUrl ? (
                  <a
                    href={sub.prUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[11px] font-mono font-bold text-[var(--accent)] underline"
                  >
                    Inspect PR →
                  </a>
                ) : (
                  <span className="text-[10px] font-mono text-[var(--ink-3)]">
                    No PR link attached yet
                  </span>
                )}
                {sub.status === "done" ? (
                  <span className="inline-flex items-center gap-1 text-[11px] font-extrabold text-[var(--success)]">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Peer Approved
                  </span>
                ) : canApprove ? (
                  <Button
                    type="button"
                    size="sm"
                    variant="primary"
                    disabled={approvingId === sub.id}
                    onClick={() => void handleApprovePeer(sub)}
                    className="!h-7 text-[11px]"
                  >
                    {approvingId === sub.id ? "Approving..." : "Approve PR ✓"}
                  </Button>
                ) : (
                  <span className="text-[10px] font-mono text-[var(--ink-3)]">
                    {sub.status === "peer_review"
                      ? "Awaiting Peer Review"
                      : "In Progress (PR not submitted)"}
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </Card>
  );
}
