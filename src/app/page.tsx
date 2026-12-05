"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, Plus, ShieldCheck, Users } from "lucide-react";
import { AppShell } from "../components/jellykit/AppShell";
import { Button, Card, Input, Label, Mark } from "../components/jellykit/ui";
import { ROLE_CATALOG } from "../domain/roles";
import type { Group, RoleId } from "../domain/types";

export default function LobbyPage() {
  const [groups, setGroups] = useState<Group[]>([]);
  const [groupName, setGroupName] = useState("");
  const [repoUrl, setRepoUrl] = useState(
    "https://github.com/sprintforge-templates/shopfast-starter"
  );
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function loadGroups() {
    const res = await fetch("/api/groups");
    const data = (await res.json()) as { groups: Group[] };
    setGroups(data.groups ?? []);
  }

  useEffect(() => {
    void loadGroups();
  }, []);

  async function handleCreateGroup(e: React.FormEvent) {
    e.preventDefault();
    if (!groupName.trim()) return;
    setCreating(true);
    setError(null);
    try {
      const res = await fetch("/api/groups", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "create",
          name: groupName.trim(),
          mentorId: "mentor-1",
          githubRepoUrl: repoUrl.trim(),
        }),
      });
      if (!res.ok) {
        const body = (await res.json()) as { error?: string };
        throw new Error(body.error ?? "Failed to create group");
      }
      setGroupName("");
      await loadGroups();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create group");
    } finally {
      setCreating(false);
    }
  }

  return (
    <AppShell>
      <div className="space-y-8">
        {/* Hero Banner */}
        <Card variant="accent" accentColor="yellow" className="p-6 lg:p-8">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
            <div className="space-y-3 max-w-2xl">
              <div className="flex flex-wrap gap-2">
                <Mark color="surface">10–15 Students / Squad</Mark>
                <Mark color="acid">10 Phases × 10 Sprints = 100 Sprints</Mark>
                <Mark color="blue">2-Week Agile Cadence</Mark>
              </div>
              <h1 className="display text-3xl sm:text-5xl">
                Real Company Workflow. Zero Toy Clones.
              </h1>
              <p className="text-sm sm:text-base font-medium text-[var(--ink-2)]">
                Work inside a real 10–15 student engineering squad from Product
                Owner &amp; Solution Design to Frontend, Backend, Manual/Auto QA,
                and Production Release—rotating roles every 10 sprints until
                graduation.
              </p>
            </div>
            <div className="flex flex-col sm:flex-row lg:flex-col gap-3 shrink-0">
              <Link
                href="/groups/group-alpha/workspace"
                className="btn btn-lg btn-primary press"
              >
                Enter Squad Alpha Workspace
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/groups/group-alpha/roles"
                className="btn btn-lg press bg-[var(--surface)]"
              >
                View 10-Phase Role Rotation
              </Link>
            </div>
          </div>
        </Card>

        {/* 9 Roles Showcase */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <Label>Role-Filtered Workspaces</Label>
              <h2 className="headline text-2xl mt-1">
                Pick Any Role — See Only Your Work
              </h2>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {(Object.keys(ROLE_CATALOG) as RoleId[]).map((roleId) => {
              const role = ROLE_CATALOG[roleId];
              return (
                <Link
                  key={role.id}
                  href={`/groups/group-alpha/workspace?role=${role.id}`}
                  className="no-underline"
                >
                  <Card interactive className="p-4 h-full flex flex-col justify-between gap-3">
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <Mark color={role.color}>{role.shortLabel}</Mark>
                        <span className="label text-[10px]">
                          {role.expandedMaxSeats} seat(s)
                        </span>
                      </div>
                      <h3 className="text-base font-extrabold">{role.name}</h3>
                      <p className="text-xs text-[var(--ink-2)]">
                        {role.description}
                      </p>
                    </div>
                    <div className="pt-2 border-t border-[var(--line-soft)] flex items-center justify-between">
                      <span className="label text-[10px]">
                        {role.deliverableType}
                      </span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </div>
                  </Card>
                </Link>
              );
            })}
          </div>
        </section>

        {/* Active Squads + Create New Group */}
        <section className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-3">
            <Label>Active Project Squads</Label>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {groups.map((g) => (
                <Card key={g.id} className="p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <Mark color="mint">Code: {g.inviteCode}</Mark>
                    <span className="label">
                      {g.minSeats}–{g.maxSeats} seats
                    </span>
                  </div>
                  <h3 className="text-lg font-extrabold">{g.name}</h3>
                  <p className="text-xs font-mono text-[var(--ink-2)] truncate">
                    {g.githubRepoUrl}
                  </p>
                  <div className="flex items-center gap-2 pt-1">
                    <Mark color="yellow">Phase {g.currentPhase}/10</Mark>
                    <Mark color="cyan">Sprint {g.currentSprint}/100</Mark>
                  </div>
                  <div className="flex gap-2 pt-2">
                    <Link
                      href={`/groups/${g.id}/workspace`}
                      className="btn btn-primary press flex-1 text-xs"
                    >
                      Workspace
                    </Link>
                    <Link
                      href={`/groups/${g.id}/roles`}
                      className="btn press flex-1 text-xs"
                    >
                      <Users className="h-3.5 w-3.5" />
                      Join / Rotate
                    </Link>
                  </div>
                </Card>
              ))}
            </div>
          </div>

          <Card className="p-5 space-y-4 h-fit">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-5 w-5" />
              <div>
                <Label>Mentor / Cohort Admin</Label>
                <h3 className="text-lg font-extrabold">Create New Squad</h3>
              </div>
            </div>
            <form onSubmit={handleCreateGroup} className="space-y-3">
              <div className="space-y-1">
                <Label htmlFor="squad-name">Squad Name</Label>
                <Input
                  id="squad-name"
                  placeholder="e.g., CSE 2027 · Squad Beta"
                  value={groupName}
                  onChange={(e) => setGroupName(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="repo-url">Starter GitHub Repo</Label>
                <Input
                  id="repo-url"
                  value={repoUrl}
                  onChange={(e) => setRepoUrl(e.target.value)}
                  required
                />
              </div>
              {error && (
                <p className="text-xs font-bold text-[var(--danger)]">{error}</p>
              )}
              <Button
                type="submit"
                variant="accent"
                accentColor="acid"
                className="w-full"
                disabled={creating}
              >
                <Plus className="h-4 w-4" />
                {creating ? "Provisioning Sprint 1..." : "Create 100-Sprint Squad"}
              </Button>
            </form>
          </Card>
        </section>
      </div>
    </AppShell>
  );
}
