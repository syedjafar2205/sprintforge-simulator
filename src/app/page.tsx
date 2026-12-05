"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  KeyRound,
  LogOut,
  Plus,
  ShieldCheck,
  UserCheck,
  Users,
} from "lucide-react";
import { AppShell } from "../components/jellykit/AppShell";
import {
  Button,
  Card,
  Input,
  Label,
  Mark,
  ThemeToggle,
} from "../components/jellykit/ui";
import { ROLE_CATALOG } from "../domain/roles";
import type { Group, RoleId, User } from "../domain/types";

export default function LobbyPage() {
  const router = useRouter();
  const [groups, setGroups] = useState<Group[]>([]);
  const [demoUsers, setDemoUsers] = useState<User[]>([]);
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [authChecked, setAuthChecked] = useState(false);

  const [authName, setAuthName] = useState("");
  const [authEmail, setAuthEmail] = useState("");
  const [authGithub, setAuthGithub] = useState("");
  const [authRoleType, setAuthRoleType] = useState<"student" | "mentor">(
    "student"
  );
  const [authError, setAuthError] = useState<string | null>(null);

  const [startTab, setStartTab] = useState<"open" | "invite" | "create">("open");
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
    setDemoUsers(data.users ?? []);
    const saved = localStorage.getItem("sprintforge_user");
    if (saved) {
      setCurrentUser(JSON.parse(saved) as User);
    }
    setAuthChecked(true);
  }

  useEffect(() => {
    void loadGroups();
  }, []);

  async function handlePortableLogin(e: React.FormEvent) {
    e.preventDefault();
    setAuthError(null);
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
    const data = (await res.json()) as { user?: User; error?: string };
    if (!res.ok || !data.user) {
      setAuthError(data.error ?? "Login failed");
      return;
    }
    setCurrentUser(data.user);
    localStorage.setItem("sprintforge_user", JSON.stringify(data.user));
    setAuthName("");
    setAuthEmail("");
    setAuthGithub("");
  }

  function handleDemoLogin(userId: string) {
    const found = demoUsers.find((u) => u.id === userId) ?? demoUsers[0];
    if (!found) return;
    setCurrentUser(found);
    localStorage.setItem("sprintforge_user", JSON.stringify(found));
  }

  function handleSignOut() {
    localStorage.removeItem("sprintforge_user");
    setCurrentUser(null);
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
      setStartTab("open");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create group");
    } finally {
      setCreating(false);
    }
  }

  if (!authChecked) {
    return (
      <div className="min-h-screen bg-[var(--paper)] flex items-center justify-center p-6">
        <Card className="p-6 text-sm font-bold">Loading SprintForge...</Card>
      </div>
    );
  }

  // Dedicated Login Screen First
  if (!currentUser) {
    return (
      <div className="min-h-screen bg-[var(--paper)] text-[var(--ink)] flex flex-col">
        <header
          className="flex items-center justify-between border-b-2 border-[var(--ink)] bg-[var(--surface)] px-4 lg:px-8"
          style={{ height: "var(--header-height)" }}
        >
          <div className="flex items-center gap-2">
            <span className="mark text-sm font-black px-2 py-1">
              SPRINTFORGE
            </span>
            <span className="label text-[10px] hidden sm:inline">
              10-Phase Company Sprint Simulator
            </span>
          </div>
          <ThemeToggle />
        </header>

        <main className="flex-1 flex items-center justify-center p-4 lg:p-8">
          <div className="w-full max-w-4xl grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
            {/* Left Info Card */}
            <Card
              variant="accent"
              accentColor="yellow"
              className="p-6 lg:p-8 flex flex-col justify-between gap-6"
            >
              <div className="space-y-3">
                <div className="flex flex-wrap gap-2">
                  <Mark color="surface">One Portable Login</Mark>
                  <Mark color="acid">100 Sprints</Mark>
                </div>
                <h1 className="display text-3xl sm:text-4xl">
                  Real Company Workflow. Zero Toy Clones.
                </h1>
                <p className="text-sm font-medium text-[var(--ink-2)]">
                  Keep one student account across college cohorts and open
                  teams. Rotate through all 9 tech roles across 10 phases and
                  build a verified Proof-of-Work portfolio.
                </p>
              </div>

              <div className="space-y-2 pt-4 border-t-2 border-[var(--ink)]">
                <Label>Quick Demo Access</Label>
                <div className="flex flex-col sm:flex-row gap-2">
                  <Button
                    variant="primary"
                    onClick={() => handleDemoLogin("u-fe-1")}
                    className="flex-1"
                  >
                    Demo Student (@aarav_fe)
                  </Button>
                  <Button
                    onClick={() => handleDemoLogin("mentor-1")}
                    className="flex-1 bg-[var(--surface)]"
                  >
                    <ShieldCheck className="h-4 w-4" />
                    Demo Mentor
                  </Button>
                </div>
              </div>
            </Card>

            {/* Right Login / Sign-Up Form */}
            <Card className="p-6 lg:p-8 flex flex-col justify-center space-y-5">
              <div>
                <Label>Student &amp; Mentor Sign In</Label>
                <h2 className="headline text-2xl mt-1">
                  Enter Your Account
                </h2>
                <p className="text-xs text-[var(--ink-2)] mt-1">
                  New here? Entering your email creates your portable account
                  automatically.
                </p>
              </div>

              <form onSubmit={handlePortableLogin} className="space-y-3">
                <div className="space-y-1">
                  <Label htmlFor="login-name">Full Name</Label>
                  <Input
                    id="login-name"
                    placeholder="e.g., Priya Sharma"
                    value={authName}
                    onChange={(e) => setAuthName(e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="login-email">Email Address</Label>
                  <Input
                    id="login-email"
                    type="email"
                    placeholder="priya@college.edu"
                    value={authEmail}
                    onChange={(e) => setAuthEmail(e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="login-github">GitHub Username</Label>
                  <Input
                    id="login-github"
                    placeholder="priya_dev"
                    value={authGithub}
                    onChange={(e) => setAuthGithub(e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="login-type">Account Type</Label>
                  <select
                    id="login-type"
                    value={authRoleType}
                    onChange={(e) =>
                      setAuthRoleType(e.target.value as "student" | "mentor")
                    }
                    className="h-10 w-full rounded-[var(--r)] border-2 border-[var(--ink)] bg-[var(--field)] px-3 text-xs font-bold"
                  >
                    <option value="student">Student</option>
                    <option value="mentor">Mentor / Instructor</option>
                  </select>
                </div>
                {authError && (
                  <p className="text-xs font-bold text-[var(--danger)]">
                    {authError}
                  </p>
                )}
                <Button
                  type="submit"
                  variant="accent"
                  accentColor="blue"
                  size="lg"
                  className="w-full"
                >
                  Continue to Workspace
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </form>
            </Card>
          </div>
        </main>
      </div>
    );
  }

  const openTeams = groups.filter((g) => g.isOpenTeam);
  const collegeTeams = groups.filter((g) => !g.isOpenTeam);

  return (
    <AppShell
      portfolioUsername={currentUser.githubUsername}
      headerRight={
        <div className="flex items-center gap-2">
          <Mark color="mint" className="hidden sm:inline-flex">
            <UserCheck className="h-3 w-3" />@{currentUser.githubUsername}
          </Mark>
          <Button size="sm" onClick={handleSignOut}>
            <LogOut className="h-3.5 w-3.5" />
            Sign Out
          </Button>
        </div>
      }
    >
      <div className="space-y-8">
        {/* Clean Hero */}
        <Card variant="accent" accentColor="yellow" className="p-6 lg:p-8">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="space-y-2.5 max-w-2xl">
              <div className="flex flex-wrap gap-2">
                <Mark color="surface">Welcome, {currentUser.name}</Mark>
                <Mark color="acid">10 Phases × 10 Sprints</Mark>
              </div>
              <h1 className="display text-3xl sm:text-4xl">
                Pick Your Squad &amp; Start Shipping.
              </h1>
              <p className="text-sm font-medium text-[var(--ink-2)]">
                Join a college squad with an invite code or jump into an open
                team—every sprint builds your verified Proof-of-Work portfolio.
              </p>
            </div>
            <div className="flex flex-wrap gap-3 shrink-0">
              <Link
                href="/groups/group-alpha/workspace"
                className="btn btn-lg btn-primary press"
              >
                Open Sprint Board
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href={`/portfolio/${currentUser.githubUsername}`}
                className="btn btn-lg press bg-[var(--surface)]"
              >
                My Portfolio
              </Link>
            </div>
          </div>
        </Card>

        {/* Single Tabbed "Get Started" Card */}
        <Card className="p-5 lg:p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[var(--line-soft)]">
            <div>
              <Label>Get Started</Label>
              <h2 className="headline text-xl mt-0.5">
                Choose How to Join a Squad
              </h2>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button
                size="sm"
                variant={startTab === "open" ? "primary" : "default"}
                onClick={() => setStartTab("open")}
              >
                <Users className="h-3.5 w-3.5" />
                Open Teams ({openTeams.length})
              </Button>
              <Button
                size="sm"
                variant={startTab === "invite" ? "primary" : "default"}
                onClick={() => setStartTab("invite")}
              >
                <KeyRound className="h-3.5 w-3.5" />
                College Invite
              </Button>
              <Button
                size="sm"
                variant={startTab === "create" ? "primary" : "default"}
                onClick={() => setStartTab("create")}
              >
                <Plus className="h-3.5 w-3.5" />
                Create Squad
              </Button>
            </div>
          </div>

          {startTab === "open" && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {openTeams.map((g) => (
                <Card key={g.id} variant="flat" className="p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <Mark color="acid">Open Seats</Mark>
                    <span className="label text-[10px]">
                      Phase {g.currentPhase} · Sprint {g.currentSprint}
                    </span>
                  </div>
                  <h3 className="text-base font-extrabold">{g.name}</h3>
                  <div className="flex gap-2">
                    <Link
                      href={`/groups/${g.id}/roles`}
                      className="btn btn-primary press flex-1 text-xs"
                    >
                      Pick Role &amp; Join
                    </Link>
                    <Link
                      href={`/groups/${g.id}/workspace`}
                      className="btn press flex-1 text-xs"
                    >
                      Preview Board
                    </Link>
                  </div>
                </Card>
              ))}
            </div>
          )}

          {startTab === "invite" && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-start">
              <form onSubmit={handleJoinByInvite} className="space-y-3">
                <Label htmlFor="invite-input">Instructor Invite Code</Label>
                <div className="flex gap-2">
                  <Input
                    id="invite-input"
                    placeholder="e.g., ALPHA-2026"
                    value={inviteCode}
                    onChange={(e) => setInviteCode(e.target.value)}
                    required
                  />
                  <Button type="submit" variant="accent" accentColor="blue">
                    Join
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                </div>
                {inviteError && (
                  <p className="text-xs font-bold text-[var(--danger)]">
                    {inviteError}
                  </p>
                )}
              </form>

              <div className="space-y-2">
                <Label>Active College Squads</Label>
                {collegeTeams.map((g) => (
                  <Card
                    key={g.id}
                    variant="flat"
                    className="p-3 flex items-center justify-between gap-2"
                  >
                    <div>
                      <p className="text-sm font-extrabold">{g.name}</p>
                      <span className="label text-[10px]">
                        Code: {g.inviteCode}
                      </span>
                    </div>
                    <Link
                      href={`/groups/${g.id}/roles`}
                      className="btn press !h-8 text-xs"
                    >
                      Enter
                    </Link>
                  </Card>
                ))}
              </div>
            </div>
          )}

          {startTab === "create" && (
            <form
              onSubmit={handleCreateGroup}
              className="grid grid-cols-1 md:grid-cols-3 gap-3 items-end"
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
              <div className="flex items-center gap-3">
                <label className="flex items-center gap-2 text-xs font-bold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isOpenTeam}
                    onChange={(e) => setIsOpenTeam(e.target.checked)}
                  />
                  Open Team
                </label>
                <Button
                  type="submit"
                  variant="accent"
                  accentColor="acid"
                  disabled={creating}
                  className="flex-1"
                >
                  <Plus className="h-4 w-4" />
                  {creating ? "Creating..." : "Create"}
                </Button>
              </div>
              {error && (
                <p className="text-xs font-bold text-[var(--danger)] md:col-span-3">
                  {error}
                </p>
              )}
            </form>
          )}
        </Card>

        {/* Role-Filtered Workspaces */}
        <section className="space-y-3">
          <div>
            <Label>Role-Filtered Workspaces</Label>
            <h2 className="headline text-2xl mt-1">Jump Into Any Role View</h2>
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
      </div>
    </AppShell>
  );
}
