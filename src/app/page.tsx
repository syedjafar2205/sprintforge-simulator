"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  KeyRound,
  Plus,
  ShieldCheck,
  UserCheck,
  Users,
} from "lucide-react";
import { AppShell } from "../components/jellykit/AppShell";
import { Button, Card, Input, Label, Mark } from "../components/jellykit/ui";
import { ROLE_CATALOG } from "../domain/roles";
import type { Group, RoleId, User } from "../domain/types";

export default function LobbyPage() {
  const router = useRouter();
  const [groups, setGroups] = useState<Group[]>([]);
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [authName, setAuthName] = useState("");
  const [authEmail, setAuthEmail] = useState("");
  const [authGithub, setAuthGithub] = useState("");
  const [authRoleType, setAuthRoleType] = useState<"student" | "mentor">("student");

  const [inviteCode, setInviteCode] = useState("ALPHA-2026");
  const [inviteError, setInviteError] = useState<string | null>(null);

  const [groupName, setGroupName] = useState("");
  const [repoUrl, setRepoUrl] = useState(
    "https://github.com/sprintforge-templates/shopfast-starter"
  );
  const [isOpenTeam, setIsOpenTeam] = useState(true);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function loadGroups() {
    const res = await fetch("/api/groups");
    const data = (await res.json()) as { groups: Group[]; users: User[] };
    setGroups(data.groups ?? []);
    const saved = localStorage.getItem("sprintforge_user");
    if (saved) {
      setCurrentUser(JSON.parse(saved) as User);
    } else if (data.users?.length) {
      const demo = data.users.find((u) => u.id === "u-fe-1") ?? data.users[0];
      setCurrentUser(demo);
    }
  }

  useEffect(() => {
    void loadGroups();
  }, []);

  async function handlePortableLogin(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/auth", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: authName,
        email: authEmail,
        githubUsername: authGithub,
        userType: authRoleType,
      }),
    });
    if (res.ok) {
      const data = (await res.json()) as { user: User };
      setCurrentUser(data.user);
      localStorage.setItem("sprintforge_user", JSON.stringify(data.user));
      setAuthName("");
      setAuthEmail("");
      setAuthGithub("");
    }
  }

  async function handleJoinByInvite(e: React.FormEvent) {
    e.preventDefault();
    setInviteError(null);
    const res = await fetch("/api/groups", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "join_by_invite", inviteCode }),
    });
    const data = (await res.json()) as { group?: Group; error?: string };
    if (!res.ok || !data.group) {
      setInviteError(data.error ?? "Invalid invite code");
      return;
    }
    router.push(`/groups/${data.group.id}/roles`);
  }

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
          mentorId: currentUser?.id ?? "mentor-1",
          githubRepoUrl: repoUrl.trim(),
          isOpenTeam,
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

  const openTeams = groups.filter((g) => g.isOpenTeam);
  const collegeTeams = groups.filter((g) => !g.isOpenTeam);

  return (
    <AppShell portfolioUsername={currentUser?.githubUsername ?? "aarav_fe"}>
      <div className="space-y-8">
        {/* Hero Banner */}
        <Card variant="accent" accentColor="yellow" className="p-6 lg:p-8">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
            <div className="space-y-3 max-w-2xl">
              <div className="flex flex-wrap gap-2">
                <Mark color="surface">One Portable Login</Mark>
                <Mark color="acid">10 Phases × 10 Sprints = 100 Sprints</Mark>
                <Mark color="blue">College OR Open Teams</Mark>
              </div>
              <h1 className="display text-3xl sm:text-5xl">
                Real Company Workflow. Zero Toy Clones.
              </h1>
              <p className="text-sm sm:text-base font-medium text-[var(--ink-2)]">
                Join with your college invite or sign up individually into an
                open squad. Keep one account, one project history, and one
                verified portfolio across every team and role.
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
                href={`/portfolio/${currentUser?.githubUsername ?? "aarav_fe"}`}
                className="btn btn-lg press bg-[var(--surface)]"
              >
                View My Proof Portfolio
              </Link>
            </div>
          </div>
        </Card>

        {/* Two Ways to Start + Portable Account */}
        <section className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Portable Login */}
          <Card className="p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <Label>1. Portable Student / Mentor Login</Label>
                <h2 className="text-lg font-extrabold mt-0.5">
                  {currentUser ? `Signed in: ${currentUser.name}` : "Sign In"}
                </h2>
              </div>
              <UserCheck className="h-5 w-5" />
            </div>
            {currentUser && (
              <div className="flex flex-wrap gap-1.5">
                <Mark color="mint">@{currentUser.githubUsername}</Mark>
                <Mark color="lavender">{currentUser.userType}</Mark>
              </div>
            )}
            <form onSubmit={handlePortableLogin} className="space-y-2.5">
              <Input
                placeholder="Full name"
                value={authName}
                onChange={(e) => setAuthName(e.target.value)}
                required
              />
              <Input
                type="email"
                placeholder="Email (keeps your history)"
                value={authEmail}
                onChange={(e) => setAuthEmail(e.target.value)}
                required
              />
              <Input
                placeholder="GitHub username"
                value={authGithub}
                onChange={(e) => setAuthGithub(e.target.value)}
                required
              />
              <select
                value={authRoleType}
                onChange={(e) =>
                  setAuthRoleType(e.target.value as "student" | "mentor")
                }
                className="h-9 w-full rounded-[var(--r)] border-2 border-[var(--ink)] bg-[var(--field)] px-2.5 text-xs font-bold"
              >
                <option value="student">Student Account</option>
                <option value="mentor">Mentor / Instructor Account</option>
              </select>
              <Button type="submit" variant="primary" className="w-full">
                Switch / Create Portable Account
              </Button>
            </form>
          </Card>

          {/* Path A: Join College Classroom */}
          <Card className="p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <Label>2A. College Classroom</Label>
                <h2 className="text-lg font-extrabold mt-0.5">
                  Join with Invite Code
                </h2>
              </div>
              <KeyRound className="h-5 w-5" />
            </div>
            <p className="text-xs text-[var(--ink-2)]">
              Got a classroom code from your instructor? Enter it to claim your
              role in your college squad.
            </p>
            <form onSubmit={handleJoinByInvite} className="space-y-3">
              <Input
                placeholder="e.g., ALPHA-2026"
                value={inviteCode}
                onChange={(e) => setInviteCode(e.target.value)}
                required
              />
              {inviteError && (
                <p className="text-xs font-bold text-[var(--danger)]">
                  {inviteError}
                </p>
              )}
              <Button
                type="submit"
                variant="accent"
                accentColor="blue"
                className="w-full"
              >
                Join Classroom Squad
                <ArrowRight className="h-4 w-4" />
              </Button>
            </form>
            <div className="pt-2 border-t border-[var(--line-soft)] space-y-2">
              <Label>Active College Squads</Label>
              {collegeTeams.map((g) => (
                <div
                  key={g.id}
                  className="flex items-center justify-between text-xs font-bold"
                >
                  <span className="truncate">{g.name}</span>
                  <Link
                    href={`/groups/${g.id}/roles`}
                    className="underline shrink-0 ml-2"
                  >
                    {g.inviteCode}
                  </Link>
                </div>
              ))}
            </div>
          </Card>

          {/* Path B: Join Open Team */}
          <Card className="p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <Label>2B. Individual Freshers</Label>
                <h2 className="text-lg font-extrabold mt-0.5">
                  Join an Open Team
                </h2>
              </div>
              <Users className="h-5 w-5" />
            </div>
            <p className="text-xs text-[var(--ink-2)]">
              No college cohort? Join any open squad below and start shipping
              real sprints today.
            </p>
            <div className="space-y-3">
              {openTeams.map((g) => (
                <Card key={g.id} variant="flat" className="p-3 space-y-2">
                  <div className="flex items-center justify-between">
                    <Mark color="acid">Open Seats</Mark>
                    <span className="label text-[10px]">
                      Phase {g.currentPhase} · Sprint {g.currentSprint}
                    </span>
                  </div>
                  <p className="text-sm font-extrabold">{g.name}</p>
                  <div className="flex gap-2">
                    <Link
                      href={`/groups/${g.id}/roles`}
                      className="btn btn-primary press flex-1 text-xs !h-8"
                    >
                      Pick Role &amp; Join
                    </Link>
                    <Link
                      href={`/groups/${g.id}/workspace`}
                      className="btn press flex-1 text-xs !h-8"
                    >
                      Preview Board
                    </Link>
                  </div>
                </Card>
              ))}
            </div>
          </Card>
        </section>

        {/* 9 Roles Showcase */}
        <section className="space-y-3">
          <div>
            <Label>Role-Filtered Workspaces</Label>
            <h2 className="headline text-2xl mt-1">
              Pick Any Role — See Only Your Work
            </h2>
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
                  <Card
                    interactive
                    className="p-4 h-full flex flex-col justify-between gap-3"
                  >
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

        {/* Create New Squad (Mentor / Team Lead) */}
        <Card className="p-5 space-y-4">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5" />
            <div>
              <Label>Mentor / Cohort Admin</Label>
              <h3 className="text-lg font-extrabold">Create New Squad</h3>
            </div>
          </div>
          <form
            onSubmit={handleCreateGroup}
            className="grid grid-cols-1 md:grid-cols-4 gap-3 items-end"
          >
            <div className="space-y-1">
              <Label htmlFor="squad-name">Squad Name</Label>
              <Input
                id="squad-name"
                placeholder="e.g., CSE 2027 · Squad Gamma"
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
            <label className="flex items-center gap-2 h-10 text-xs font-bold cursor-pointer">
              <input
                type="checkbox"
                checked={isOpenTeam}
                onChange={(e) => setIsOpenTeam(e.target.checked)}
              />
              List as Open Team for solo freshers
            </label>
            <Button
              type="submit"
              variant="accent"
              accentColor="acid"
              disabled={creating}
            >
              <Plus className="h-4 w-4" />
              {creating ? "Provisioning..." : "Create Squad"}
            </Button>
          </form>
          {error && (
            <p className="text-xs font-bold text-[var(--danger)]">{error}</p>
          )}
        </Card>
      </div>
    </AppShell>
  );
}
