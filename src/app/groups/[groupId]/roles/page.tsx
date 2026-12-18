"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowRight, CheckCircle2, Lock, RotateCw, Users } from "lucide-react";
import { AppShell } from "../../../../components/roleloop/AppShell";
import { useScreenReady } from "../../../../components/roleloop/ScreenLoader";
import { Button, Card, Label, Mark } from "../../../../components/roleloop/ui";
import { ROLE_CATALOG, getAvailableRolesForMember } from "../../../../domain/roles";
import type { Group, GroupMembership, RoleId, User } from "../../../../domain/types";

interface WorkspacePayload {
  group: Group;
  users: User[];
  memberships: GroupMembership[];
}

export default function RoleRotationPage() {
  const params = useParams<{ groupId: string }>();
  const groupId = params.groupId ?? "group-alpha";

  const [data, setData] = useState<WorkspacePayload | null>(null);
  const [rolesLoaded, setRolesLoaded] = useState(false);
  const [selectedUserId, setSelectedUserId] = useState<string>("");
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [claimingSuccess, setClaimingSuccess] = useState(false);

  useScreenReady(rolesLoaded, "Loading squad role matrix...");

  async function loadData(isCancelled?: () => boolean) {
    try {
      const [res, authRes] = await Promise.all([
        fetch(`/api/groups?groupId=${encodeURIComponent(groupId)}`),
        fetch("/api/auth", { cache: "no-store" }),
      ]);
      if (isCancelled?.()) return;
      if (res.status === 401 || res.status === 403) {
        window.location.href = "/?login=required";
        return;
      }
      const authJson = authRes.ok
        ? ((await authRes.json()) as { user?: User })
        : null;
      if (isCancelled?.()) return;
      if (res.ok) {
        const json = (await res.json()) as WorkspacePayload;
        if (isCancelled?.()) return;
        setData(json);
        setSelectedUserId((prev) => {
          if (prev) return prev;
          if (authJson?.user?.id) return authJson.user.id;
          const firstStudent = (json.users ?? []).find((u) => u.userType === "student");
          return firstStudent?.id ?? "u-fe-1";
        });
      }
    } finally {
      if (!isCancelled?.()) setRolesLoaded(true);
    }
  }

  useEffect(() => {
    let cancelled = false;
    void loadData(() => cancelled);
    return () => {
      cancelled = true;
    };
  }, [groupId]);

  const students = useMemo(
    () => (data?.users ?? []).filter((u) => u.userType === "student"),
    [data]
  );

  const availability = useMemo(() => {
    if (!data) return [];
    return getAvailableRolesForMember(
      data.memberships,
      selectedUserId,
      data.group.currentPhase,
      data.group.maxSeats
    );
  }, [data, selectedUserId]);

  const studentHistory = useMemo(
    () =>
      (data?.memberships ?? []).filter((m) => m.userId === selectedUserId),
    [data, selectedUserId]
  );

  async function handleClaimRole(roleId: RoleId) {
    setStatusMsg(null);
    const res = await fetch("/api/groups", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "join",
        groupId,
        userId: selectedUserId,
        roleId,
      }),
    });
    const body = (await res.json()) as { error?: string };
    if (!res.ok) {
      setStatusMsg(body.error ?? "Could not assign role");
      return;
    }
    setStatusMsg(`Selected ${ROLE_CATALOG[roleId].name} for Phase ${data?.group.currentPhase}!`);
    setClaimingSuccess(true);
    await loadData();
  }

  return (
    <AppShell
      groupId={groupId}
      groupName={data?.group.name}
      phaseNumber={data?.group.currentPhase}
      sprintNumber={data?.group.currentSprint}
    >
      <div className="space-y-6">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <Label>Mandatory 14-Role Rotation (Projects 1–14)</Label>
            <h1 className="display text-3xl mt-1">
              Project {data?.group.currentPhase ?? 1} Seat Allocation
            </h1>
            <p className="text-sm text-[var(--ink-2)] mt-1">
              Students rotate into a new role each project across
              Projects 1–14. Project 15+ unlocks free role specialization.
            </p>
          </div>
          <div className="card-flat px-3 py-2 flex items-center gap-2">
            <Users className="h-4 w-4" />
            <span className="text-xs font-bold">
              {data?.memberships.filter((m) => m.phaseNumber === data.group.currentPhase).length ?? 0}{" "}
              / {data?.group.maxSeats ?? 14} Seats Filled
            </span>
          </div>
        </div>

        {/* Student Selector for Demo / Mentor Inspection */}
        <Card className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <Label htmlFor="student-select">Inspect Student Rotation Eligibility</Label>
            <p className="text-xs text-[var(--ink-2)]">
              Roles already completed in earlier phases are locked automatically.
            </p>
          </div>
          <select
            id="student-select"
            value={selectedUserId}
            onChange={(e) => setSelectedUserId(e.target.value)}
            className="h-10 rounded-[var(--r)] border-2 border-[var(--ink)] bg-[var(--field)] px-3 text-sm font-bold"
          >
            {students.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name} (@{s.githubUsername})
              </option>
            ))}
          </select>
        </Card>

        {statusMsg && (
          <Card variant="accent" accentColor="acid" className="p-3 text-sm font-bold flex flex-wrap items-center justify-between gap-2">
            <span>{statusMsg}</span>
            {claimingSuccess && (
              <Link href="/workspace" className="btn btn-primary press !h-8 text-xs shrink-0">
                Open My Role Workspace
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            )}
          </Card>
        )}

        {/* Role Seat Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {availability.map((item) => {
            const def = ROLE_CATALOG[item.roleId];
            return (
              <Card
                key={item.roleId}
                className={`p-4 flex flex-col justify-between gap-4 ${
                  !item.available ? "opacity-80" : ""
                }`}
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <Mark color={item.color}>{def.shortLabel}</Mark>
                    <span className="label text-[10px]">
                      {item.takenSeats}/{item.maxSeats} seats
                    </span>
                  </div>
                  <h3 className="text-base font-extrabold">{item.name}</h3>
                  <p className="text-xs text-[var(--ink-2)]">{def.description}</p>
                </div>

                {item.available ? (
                  <Button
                    variant="accent"
                    accentColor={item.color}
                    onClick={() => void handleClaimRole(item.roleId)}
                    className="w-full"
                  >
                    <RotateCw className="h-3.5 w-3.5" />
                    Claim Role for Phase {data?.group.currentPhase}
                  </Button>
                ) : (
                  <div className="rounded-[var(--r)] border-2 border-[var(--line-mid)] bg-[var(--paper-2)] px-3 py-2 text-xs font-bold flex items-center gap-2">
                    <Lock className="h-3.5 w-3.5 shrink-0" />
                    <span>{item.reason}</span>
                  </div>
                )}
              </Card>
            );
          })}
        </div>

        {/* Completed Roles History for Selected Student */}
        <Card className="p-4 space-y-3">
          <Label>Completed &amp; Active Phases for Selected Student</Label>
          <div className="flex flex-wrap gap-2">
            {studentHistory.length === 0 ? (
              <span className="text-xs text-[var(--ink-3)]">
                No roles claimed yet.
              </span>
            ) : (
              studentHistory.map((m) => (
                <Mark key={m.id} color={ROLE_CATALOG[m.roleId].color}>
                  <CheckCircle2 className="h-3 w-3 mr-1 inline" />
                  Phase {m.phaseNumber}: {ROLE_CATALOG[m.roleId].name}
                </Mark>
              ))
            )}
          </div>
        </Card>
      </div>
    </AppShell>
  );
}
