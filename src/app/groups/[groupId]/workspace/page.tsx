"use client";

import React, { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { useParams, useSearchParams } from "next/navigation";
import {
  CalendarClock,
  CheckCircle2,
  FastForward,
  Filter,
  Layers,
} from "lucide-react";
import { AppShell } from "../../../../components/jellykit/AppShell";
import { Button, Card, Label, Mark } from "../../../../components/jellykit/ui";
import { StandupPanel } from "../../../../components/workspace/StandupPanel";
import { SubtaskDrawer } from "../../../../components/workspace/SubtaskDrawer";
import { ROLE_CATALOG } from "../../../../domain/roles";
import type {
  Group,
  GroupMembership,
  RoleId,
  Sprint,
  Standup,
  Story,
  Subtask,
  SubtaskArtifact,
  User,
} from "../../../../domain/types";

interface WorkspaceData {
  group: Group;
  users: User[];
  memberships: GroupMembership[];
  activeSprint: Sprint;
  stories: Story[];
  subtasks: Subtask[];
  artifacts: SubtaskArtifact[];
  standups: Standup[];
}

function SprintWorkspaceContent() {
  const params = useParams<{ groupId: string }>();
  const searchParams = useSearchParams();
  const groupId = params.groupId ?? "group-alpha";
  const initialRole = (searchParams.get("role") as RoleId | null) ?? "frontend";
  const initialTab = searchParams.get("tab") === "standups" ? "standups" : "board";

  const [data, setData] = useState<WorkspaceData | null>(null);
  const [selectedRole, setSelectedRole] = useState<RoleId>(initialRole);
  const [viewMode, setViewMode] = useState<"my_role" | "full_team">("my_role");
  const [activeTab, setActiveTab] = useState<"board" | "standups">(initialTab);
  const [openSubtaskId, setOpenSubtaskId] = useState<string | null>(null);
  const [closingSprint, setClosingSprint] = useState(false);

  const loadWorkspace = useCallback(async () => {
    const res = await fetch(`/api/sprints?groupId=${encodeURIComponent(groupId)}`);
    if (res.ok) {
      const json = (await res.json()) as WorkspaceData;
      setData(json);
    }
  }, [groupId]);

  useEffect(() => {
    void loadWorkspace();
  }, [loadWorkspace]);

  const roleDef = ROLE_CATALOG[selectedRole];

  const activeRoleUser = useMemo(() => {
    if (!data) return "u-fe-1";
    const mem = data.memberships.find(
      (m) => m.phaseNumber === data.group.currentPhase && m.roleId === selectedRole
    );
    return mem?.userId ?? "u-fe-1";
  }, [data, selectedRole]);

  const visibleSubtasks = useMemo(() => {
    if (!data) return [];
    if (viewMode === "full_team") return data.subtasks;
    return data.subtasks.filter((s) => s.roleId === selectedRole);
  }, [data, viewMode, selectedRole]);

  const openSubtask = useMemo(
    () => data?.subtasks.find((s) => s.id === openSubtaskId) ?? null,
    [data, openSubtaskId]
  );

  async function handleCloseSprint() {
    setClosingSprint(true);
    try {
      await fetch("/api/sprints", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "close", groupId }),
      });
      await loadWorkspace();
    } finally {
      setClosingSprint(false);
    }
  }

  return (
    <AppShell
      groupId={groupId}
      groupName={data?.group.name}
      phaseNumber={data?.group.currentPhase}
      sprintNumber={data?.group.currentSprint}
      activeRoleLabel={roleDef.name}
      activeRoleColor={roleDef.color}
    >
      <div className="space-y-6">
        {/* Sprint Header Banner */}
        <Card className="p-5 space-y-4">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <Mark color="yellow">
                  Phase {data?.group.currentPhase ?? 1} / 10
                </Mark>
                <Mark color="cyan">
                  Sprint {data?.group.currentSprint ?? 1} / 100
                </Mark>
                <span className="label flex items-center gap-1">
                  <CalendarClock className="h-3.5 w-3.5" />
                  2-Week Sprint ({data?.activeSprint.startDate} →{" "}
                  {data?.activeSprint.endDate})
                </span>
              </div>
              <h1 className="headline text-2xl sm:text-3xl">
                {data?.activeSprint.goal ?? "Loading Sprint..."}
              </h1>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Button
                variant={activeTab === "board" ? "primary" : "default"}
                onClick={() => setActiveTab("board")}
              >
                <Layers className="h-4 w-4" />
                Sprint Board
              </Button>
              <Button
                variant={activeTab === "standups" ? "primary" : "default"}
                onClick={() => setActiveTab("standups")}
              >
                Standups ({data?.standups.length ?? 0})
              </Button>
              <Button
                variant="accent"
                accentColor="orange"
                onClick={handleCloseSprint}
                disabled={closingSprint}
              >
                <FastForward className="h-4 w-4" />
                {closingSprint ? "Advancing..." : "Close Sprint -> Next"}
              </Button>
            </div>
          </div>

          {/* Role Switcher Pills */}
          <div className="pt-3 border-t border-[var(--line-soft)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="label mr-1 flex items-center gap-1">
                <Filter className="h-3 w-3" /> Role View:
              </span>
              {(Object.keys(ROLE_CATALOG) as RoleId[]).map((rId) => {
                const r = ROLE_CATALOG[rId];
                const active = selectedRole === rId;
                return (
                  <button
                    key={rId}
                    type="button"
                    onClick={() => setSelectedRole(rId)}
                    className={`press rounded-[var(--r-sm)] border-2 px-2.5 py-1 text-[11px] font-extrabold transition-all ${
                      active
                        ? "border-[var(--ink)] shadow-[var(--sh-sm)]"
                        : "border-transparent bg-[var(--paper-2)] hover:border-[var(--ink)]"
                    }`}
                    style={
                      active
                        ? { backgroundColor: `var(--${r.color})`, color: "#111" }
                        : undefined
                    }
                  >
                    {r.shortLabel}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <Button
                size="sm"
                variant={viewMode === "my_role" ? "primary" : "default"}
                onClick={() => setViewMode("my_role")}
              >
                My Role Queue
              </Button>
              <Button
                size="sm"
                variant={viewMode === "full_team" ? "primary" : "default"}
                onClick={() => setViewMode("full_team")}
              >
                Full Team Board
              </Button>
            </div>
          </div>
        </Card>

        {activeTab === "standups" && data ? (
          <StandupPanel
            sprintId={data.activeSprint.id}
            standups={data.standups}
            users={data.users}
            activeUserId={activeRoleUser}
            activeRoleId={selectedRole}
            onSubmitted={loadWorkspace}
          />
        ) : (
          /* Stories & Role-Filtered Subtasks */
          <div className="space-y-5">
            {data?.stories.map((story) => {
              const storyTasks = visibleSubtasks.filter(
                (s) => s.storyId === story.id
              );
              return (
                <Card key={story.id} className="p-5 space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-[var(--line-soft)]">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <Mark color="yellow">{story.storyKey}</Mark>
                        <Mark color="surface">{story.priority}</Mark>
                        <Mark color="mint">
                          {story.status.replace(/_/g, " ")}
                        </Mark>
                      </div>
                      <h2 className="text-lg font-extrabold">{story.title}</h2>
                      <p className="text-xs text-[var(--ink-2)]">
                        {story.description}
                      </p>
                    </div>
                  </div>

                  {storyTasks.length === 0 ? (
                    <p className="text-xs text-[var(--ink-3)]">
                      No tasks for {roleDef.name} on this story. Switch to Full
                      Team Board to view other roles.
                    </p>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                      {storyTasks.map((sub) => {
                        const subRole = ROLE_CATALOG[sub.roleId];
                        return (
                          <button
                            key={sub.id}
                            type="button"
                            onClick={() => setOpenSubtaskId(sub.id)}
                            className="card-flat press text-left p-3.5 space-y-2 hover:bg-[var(--field)]"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <Mark color={subRole.color} className="text-[10px]">
                                {subRole.shortLabel}
                              </Mark>
                              <span className="label text-[10px] flex items-center gap-1">
                                {sub.status === "done" && (
                                  <CheckCircle2 className="h-3 w-3 text-[var(--success)]" />
                                )}
                                {sub.status.replace("_", " ")}
                              </span>
                            </div>
                            <p className="text-xs font-bold leading-snug">
                              {sub.title}
                            </p>
                            <div className="flex items-center justify-between text-[10px] font-mono text-[var(--ink-3)]">
                              <span>CI: {sub.ciStatus}</span>
                              {sub.reworkCount > 0 && (
                                <span className="text-[var(--danger)] font-bold">
                                  Rework ×{sub.reworkCount}
                                </span>
                              )}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </Card>
              );
            })}
          </div>
        )}
      </div>

      {openSubtask && data && (
        <SubtaskDrawer
          subtask={openSubtask}
          story={data.stories.find((s) => s.id === openSubtask.storyId)}
          artifacts={data.artifacts.filter(
            (a) => a.subtaskId === openSubtask.id
          )}
          users={data.users}
          activeUserId={activeRoleUser}
          onClose={() => setOpenSubtaskId(null)}
          onUpdated={loadWorkspace}
        />
      )}
    </AppShell>
  );
}

export default function SprintWorkspacePage() {
  return (
    <Suspense fallback={<div className="p-6 text-sm font-bold">Loading workspace...</div>}>
      <SprintWorkspaceContent />
    </Suspense>
  );
}
