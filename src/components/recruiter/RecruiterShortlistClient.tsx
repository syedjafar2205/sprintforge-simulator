"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { Award, ExternalLink, Search, ShieldCheck } from "lucide-react";
import { Card, Input, Label, Mark, ThemeToggle } from "../jellykit/ui";
import { ROLE_CATALOG } from "../../domain/roles";
import type { RoleId } from "../../domain/types";
import type { RecruiterShortlistCandidate } from "../../repositories/store";

export function RecruiterShortlistClient({
  institutionName,
  institutionCode,
  city,
  candidates,
}: {
  institutionName: string;
  institutionCode: string;
  city: string;
  candidates: RecruiterShortlistCandidate[];
}) {
  const [roleFilter, setRoleFilter] = useState<string>("all");
  const [search, setSearch] = useState("");

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return candidates.filter((c) => {
      if (roleFilter !== "all" && c.roleId !== roleFilter) return false;
      if (q && !`${c.name} ${c.githubUsername} ${c.roleName}`.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [candidates, roleFilter, search]);

  return (
    <div className="min-h-screen bg-[var(--paper)] text-[var(--ink)] flex flex-col">
      <header
        className="sticky top-0 z-30 flex items-center justify-between border-b-2 border-[var(--ink)] bg-[var(--surface)] px-4 lg:px-8"
        style={{ height: "var(--header-height)" }}
      >
        <div className="flex items-center gap-3">
          <span className="mark text-sm font-black px-2 py-1">SPRINTFORGE</span>
          <Mark color="acid">
            <ShieldCheck className="h-3.5 w-3.5" />
            Verified Campus Recruiter Room (Read-Only)
          </Mark>
        </div>
        <ThemeToggle />
      </header>

      <main className="flex-1 p-4 lg:p-8 max-w-6xl w-full mx-auto space-y-6">
        <Card variant="accent" accentColor="yellow" className="p-6 lg:p-8 space-y-3">
          <div className="flex flex-wrap gap-2">
            <Mark color="surface">{institutionCode}</Mark>
            <Mark color="mint">{city}</Mark>
            <Mark color="lavender">{candidates.length} Verified Candidates</Mark>
          </div>
          <h1 className="display text-3xl sm:text-4xl">
            {institutionName} — Verified Engineering Shortlist
          </h1>
          <p className="text-sm font-medium text-[var(--ink-2)]">
            Every student listed below has completed daily locked company sprints
            with verified code, edge-case handling, and peer/automated checks.
          </p>
        </Card>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <Label>Showing {filtered.length} Shortlisted Engineers</Label>
          <div className="flex flex-wrap gap-2">
            <div className="relative">
              <Search className="h-3.5 w-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--ink-3)]" />
              <Input
                placeholder="Search candidate or role..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="!pl-8 !h-9 text-xs w-52"
              />
            </div>
            <select
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
              className="h-9 rounded-[var(--r)] border-2 border-[var(--ink)] bg-[var(--surface)] px-3 text-xs font-bold"
            >
              <option value="all">All 14 Engineering Roles</option>
              {(Object.keys(ROLE_CATALOG) as RoleId[]).map((rId) => (
                <option key={rId} value={rId}>
                  {ROLE_CATALOG[rId].name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((c) => (
            <Card key={c.githubUsername} className="p-4 flex flex-col justify-between gap-4">
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <Mark color={c.roleColor} className="text-[10px]">
                    {c.roleName}
                  </Mark>
                  <span className="text-xs font-black text-[var(--success)] inline-flex items-center gap-1">
                    <Award className="h-3.5 w-3.5" />
                    {c.reliabilityScore}% Score
                  </span>
                </div>
                <div>
                  <h2 className="text-base font-extrabold">{c.name}</h2>
                  <p className="text-xs text-[var(--ink-2)] font-mono">
                    @{c.githubUsername} · Class of {c.graduationYear}
                  </p>
                </div>
                <div className="flex flex-wrap gap-1.5 text-[10px] font-mono pt-1">
                  <span className="rounded bg-[var(--paper-2)] px-2 py-0.5">
                    Project {c.projectNumber}/100
                  </span>
                  <span className="rounded bg-[var(--paper-2)] px-2 py-0.5">
                    Roles Covered: {c.rolesCovered}/14
                  </span>
                </div>
              </div>

              <Link
                href={`/portfolio/${c.githubUsername}?view=institute`}
                className="btn btn-primary press w-full text-xs"
              >
                Inspect Verified Portfolio
                <ExternalLink className="h-3.5 w-3.5" />
              </Link>
            </Card>
          ))}
        </div>
      </main>
    </div>
  );
}
