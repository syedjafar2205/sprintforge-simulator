"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Building2,
  FolderKanban,
  LogOut,
  Users,
} from "lucide-react";
import { Button, Card, Label, Mark, ThemeToggle } from "../../components/jellykit/ui";
import type { Group, Institution, Sprint, User } from "../../domain/types";

interface InstituteProject {
  group: Group;
  activeSprint?: Sprint;
  totalStories: number;
  totalSubtasks: number;
  doneSubtasks: number;
  memberCount: number;
}

interface InstitutePayload {
  institution: Institution;
  projects: InstituteProject[];
  students: User[];
}

export default function InstituteDashboardPage() {
  const router = useRouter();
  const [data, setData] = useState<InstitutePayload | null>(null);

  useEffect(() => {
    const raw = localStorage.getItem("sprintforge_institute");
    const inst = raw ? (JSON.parse(raw) as Institution) : null;
    const instId = inst?.id ?? "inst-vit";
    void fetch(`/api/institute?institutionId=${encodeURIComponent(instId)}`)
      .then((r) => r.json())
      .then((json: InstitutePayload) => setData(json));
  }, []);

  function handleSignOut() {
    localStorage.removeItem("sprintforge_institute");
    router.push("/");
  }

  return (
    <div className="min-h-screen bg-[var(--paper)] text-[var(--ink)] flex flex-col">
      <header
        className="sticky top-0 z-30 flex items-center justify-between border-b-2 border-[var(--ink)] bg-[var(--surface)] px-4 lg:px-8"
        style={{ height: "var(--header-height)" }}
      >
        <div className="flex items-center gap-3">
          <span className="mark text-sm font-black px-2 py-1">SPRINTFORGE</span>
          <Mark color="lavender">
            <Building2 className="h-3.5 w-3.5" />
            {data?.institution.name ?? "Institute Portal"}
          </Mark>
          {data?.institution.code && (
            <Mark color="yellow">Code: {data.institution.code}</Mark>
          )}
        </div>
        <div className="flex items-center gap-2">
          <Button size="sm" onClick={handleSignOut}>
            <LogOut className="h-3.5 w-3.5" />
            Sign Out
          </Button>
          <ThemeToggle />
        </div>
      </header>

      <main className="flex-1 p-4 lg:p-8 max-w-6xl w-full mx-auto space-y-8">
        {/* Summary Banner */}
        <Card variant="accent" accentColor="lavender" className="p-6 lg:p-8">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-1.5">
              <Label>Institution Overview · {data?.institution.city}</Label>
              <h1 className="display text-3xl sm:text-4xl">
                {data?.institution.name ?? "Loading..."} Projects &amp; Sprints
              </h1>
              <p className="text-sm font-medium text-[var(--ink-2)]">
                Share institution code{" "}
                <strong>{data?.institution.code ?? "..."}</strong> with your
                students so they can register and join squads.
              </p>
            </div>
            <div className="flex gap-3">
              <Card className="p-4 text-center min-w-[120px]">
                <Label>Projects</Label>
                <p className="display text-3xl mt-1">
                  {data?.projects.length ?? 0}
                </p>
              </Card>
              <Card className="p-4 text-center min-w-[120px]">
                <Label>Students</Label>
                <p className="display text-3xl mt-1">
                  {data?.students.length ?? 0}
                </p>
              </Card>
            </div>
          </div>
        </Card>

        {/* All Projects & Sprint Progress */}
        <section className="space-y-4">
          <div className="flex items-center gap-2">
            <FolderKanban className="h-5 w-5" />
            <h2 className="headline text-2xl">Active Projects &amp; Sprint Progress</h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {data?.projects.map((p) => {
              const sprintPct = Math.round((p.group.currentSprint / 100) * 100);
              const taskPct =
                p.totalSubtasks === 0
                  ? 0
                  : Math.round((p.doneSubtasks / p.totalSubtasks) * 100);

              return (
                <Card key={p.group.id} className="p-5 space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <Mark color="yellow">
                      Phase {p.group.currentPhase}/10 · Sprint{" "}
                      {p.group.currentSprint}/100
                    </Mark>
                    <Mark color="mint">Invite: {p.group.inviteCode}</Mark>
                  </div>

                  <div>
                    <h3 className="text-lg font-extrabold">{p.group.name}</h3>
                    <p className="text-xs text-[var(--ink-2)] mt-1">
                      {p.activeSprint?.goal}
                    </p>
                  </div>

                  {/* Sprint Progress Bar */}
                  <div className="space-y-1.5">
                    <div className="flex justify-between text-xs font-bold">
                      <span>100-Sprint Degree Progress</span>
                      <span>{sprintPct}%</span>
                    </div>
                    <div className="h-3 w-full rounded-[var(--r-sm)] border-2 border-[var(--ink)] bg-[var(--paper-2)] overflow-hidden">
                      <div
                        className="h-full bg-[var(--acid)]"
                        style={{ width: `${Math.max(4, sprintPct)}%` }}
                      />
                    </div>
                  </div>

                  {/* Current Sprint Task Progress */}
                  <div className="grid grid-cols-3 gap-2 pt-1 text-center">
                    <div className="card-flat p-2">
                      <Label className="text-[10px]">Squad Size</Label>
                      <p className="text-sm font-extrabold mt-0.5">
                        {p.memberCount}/{p.group.maxSeats}
                      </p>
                    </div>
                    <div className="card-flat p-2">
                      <Label className="text-[10px]">Stories</Label>
                      <p className="text-sm font-extrabold mt-0.5">
                        {p.totalStories}
                      </p>
                    </div>
                    <div className="card-flat p-2">
                      <Label className="text-[10px]">Tasks Done</Label>
                      <p className="text-sm font-extrabold mt-0.5">
                        {p.doneSubtasks}/{p.totalSubtasks} ({taskPct}%)
                      </p>
                    </div>
                  </div>

                  <div className="flex gap-2 pt-1">
                    <Link
                      href={`/groups/${p.group.id}/workspace`}
                      className="btn btn-primary press flex-1 text-xs"
                    >
                      Inspect Sprint Board
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                    <Link
                      href={`/groups/${p.group.id}/roles`}
                      className="btn press flex-1 text-xs"
                    >
                      View Role Rotation
                    </Link>
                  </div>
                </Card>
              );
            })}
          </div>
        </section>

        {/* Registered Students */}
        <section className="space-y-3">
          <div className="flex items-center gap-2">
            <Users className="h-5 w-5" />
            <h2 className="headline text-xl">
              Registered Students ({data?.students.length ?? 0})
            </h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {data?.students.map((st) => (
              <Card
                key={st.id}
                variant="flat"
                className="p-3.5 flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <p className="text-sm font-extrabold truncate">{st.name}</p>
                  <p className="text-xs text-[var(--ink-2)] truncate">
                    {st.email}
                  </p>
                </div>
                <Link
                  href={`/portfolio/${st.githubUsername}`}
                  className="btn press !h-8 text-xs shrink-0"
                >
                  Portfolio
                </Link>
              </Card>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}
