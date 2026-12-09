"use client";

import React, { useEffect, useState } from "react";
import { MessageSquarePlus, RefreshCw, Users } from "lucide-react";
import { Button, Card, Input, Label, Mark } from "../roleloop/ui";
import {
  startVisibilityAwarePoll,
  WORKSPACE_POLL_INTERVAL_MS,
} from "../../lib/visibility-polling";
import { buildAiTeammateStandups } from "../../domain/ai-teammates";
import { ROLE_CATALOG } from "../../domain/roles";
import type { RoleId, Standup, User } from "../../domain/types";

interface StandupPanelProps {
  groupId?: string;
  groupName?: string;
  projectName?: string;
  projectNumber?: number;
  sprintNumber?: number;
  sprintId: string;
  standups: Standup[];
  users: User[];
  activeUserId: string;
  activeRoleId: RoleId;
  onSubmitted: () => Promise<void>;
}

export function StandupPanel({
  groupId = "group-alpha",
  groupName = "Your Team",
  projectName = "Active Project",
  projectNumber = 1,
  sprintNumber = 1,
  sprintId,
  standups,
  users,
  activeUserId,
  activeRoleId,
  onSubmitted,
}: StandupPanelProps) {
  const [yesterday, setYesterday] = useState("");
  const [today, setToday] = useState("");
  const [blocker, setBlocker] = useState("None");
  const [saving, setSaving] = useState(false);
  const [feedError, setFeedError] = useState<string | null>(null);
  const [liveStandups, setLiveStandups] = useState<Standup[]>(standups);
  const [syncing, setSyncing] = useState(false);

  useEffect(() => {
    setLiveStandups(standups);
  }, [standups]);

  async function refreshStandups() {
    setSyncing(true);
    try {
      const res = await fetch(`/api/standups?groupId=${encodeURIComponent(groupId)}`);
      if (res.ok) {
        const d = (await res.json()) as { standups?: Standup[] };
        if (d.standups) setLiveStandups(d.standups);
      }
    } finally {
      setSyncing(false);
    }
  }

  useEffect(() => {
    return startVisibilityAwarePoll(refreshStandups, WORKSPACE_POLL_INTERVAL_MS);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [groupId]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!yesterday.trim() || !today.trim()) return;
    setSaving(true);
    setFeedError(null);
    try {
      const res = await fetch("/api/standups", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sprintId,
          userId: activeUserId,
          roleId: activeRoleId,
          yesterday: yesterday.trim(),
          today: today.trim(),
          blocker: blocker.trim() || "None",
        }),
      });
      if (!res.ok) {
        const err = (await res.json().catch(() => ({}))) as { error?: string };
        setFeedError(err.error ?? "Failed to post standup.");
        return;
      }
      setYesterday("");
      setToday("");
      setBlocker("None");
      await refreshStandups();
      await onSubmitted();
    } finally {
      setSaving(false);
    }
  }

  const aiStandups = buildAiTeammateStandups({
    projectName,
    projectNumber,
    sprintNumber,
    activeRoleId,
    takenHumanRoles: liveStandups.map((s) => s.roleId),
  });
  const totalStandupCount = liveStandups.length + aiStandups.length;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      <Card className="p-5 space-y-4 h-fit">
        <div>
          <Label>Async Daily Standup</Label>
          <h3 className="headline text-xl mt-1">30-Second Check-In</h3>
        </div>
        <form onSubmit={handleSubmit} className="space-y-3">
          <div className="space-y-1">
            <Label htmlFor="std-yesterday">Yesterday</Label>
            <Input
              id="std-yesterday"
              placeholder="What did you ship?"
              value={yesterday}
              onChange={(e) => setYesterday(e.target.value)}
              required
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="std-today">Today</Label>
            <Input
              id="std-today"
              placeholder="What are you working on?"
              value={today}
              onChange={(e) => setToday(e.target.value)}
              required
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="std-blocker">Blockers</Label>
            <Input
              id="std-blocker"
              value={blocker}
              onChange={(e) => setBlocker(e.target.value)}
            />
          </div>
          {feedError && (
            <p className="text-xs font-bold text-[var(--danger)]">{feedError}</p>
          )}
          <Button
            type="submit"
            variant="accent"
            accentColor="mint"
            className="w-full"
            disabled={saving}
          >
            <MessageSquarePlus className="h-4 w-4" />
            {saving ? "Posting..." : "Post Standup"}
          </Button>
        </form>
      </Card>

      <div className="lg:col-span-2 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <Label>Squad Standup Feed ({totalStandupCount})</Label>
            <Mark color="cyan" className="text-[10px]">
              <Users className="h-3 w-3" />
              {groupName}
            </Mark>
          </div>
          <Button
            type="button"
            size="sm"
            onClick={() => void refreshStandups()}
            disabled={syncing}
            className="!h-7 text-[11px]"
          >
            <RefreshCw className={`h-3 w-3 ${syncing ? "animate-spin" : ""}`} />
            {syncing ? "Syncing..." : "Sync Team"}
          </Button>
        </div>
        {(() => {
          const mergedStandups: Array<{
            id: string;
            displayName: string;
            roleId: RoleId;
            yesterday: string;
            today: string;
            blocker: string;
            isAiBot?: boolean;
            dateLabel: string;
          }> = [
            ...liveStandups.map((st) => {
              const user = users.find((u) => u.id === st.userId);
              return {
                id: st.id,
                displayName: user?.name ?? st.userId,
                roleId: st.roleId,
                yesterday: st.yesterday,
                today: st.today,
                blocker: st.blocker,
                isAiBot: false,
                dateLabel: new Date(st.createdAt).toLocaleDateString(),
              };
            }),
            ...aiStandups.map((ai) => ({
              id: ai.id,
              displayName: ai.teammateName,
              roleId: ai.roleId,
              yesterday: ai.yesterday,
              today: ai.today,
              blocker: ai.blocker,
              isAiBot: true,
              dateLabel: "Today",
            })),
          ];

          return mergedStandups.map((st) => {
            const role = ROLE_CATALOG[st.roleId];
            return (
              <Card key={st.id} className="p-4 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <Mark color={role.color}>{role.shortLabel}</Mark>
                    {st.isAiBot && (
                      <Mark color="surface" className="!text-[9.5px]">
                        AI Room Seat
                      </Mark>
                    )}
                    <span className="text-sm font-extrabold">{st.displayName}</span>
                  </div>
                  <span className="label text-[10px]">{st.dateLabel}</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs pt-1">
                  <div>
                    <span className="label block text-[10px]">Yesterday</span>
                    <p className="mt-0.5">{st.yesterday}</p>
                  </div>
                  <div>
                    <span className="label block text-[10px]">Today</span>
                    <p className="mt-0.5">{st.today}</p>
                  </div>
                  <div>
                    <span className="label block text-[10px]">Blocker</span>
                    <p
                      className={`mt-0.5 font-bold ${
                        st.blocker !== "None" ? "text-[var(--danger)]" : ""
                      }`}
                    >
                      {st.blocker}
                    </p>
                  </div>
                </div>
              </Card>
            );
          });
        })()}
      </div>
    </div>
  );
}
