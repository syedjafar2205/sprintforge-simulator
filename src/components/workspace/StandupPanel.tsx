"use client";

import React, { useState } from "react";
import { MessageSquarePlus } from "lucide-react";
import { Button, Card, Input, Label, Mark } from "../jellykit/ui";
import { ROLE_CATALOG } from "../../domain/roles";
import type { RoleId, Standup, User } from "../../domain/types";

interface StandupPanelProps {
  sprintId: string;
  standups: Standup[];
  users: User[];
  activeUserId: string;
  activeRoleId: RoleId;
  onSubmitted: () => Promise<void>;
}

export function StandupPanel({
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

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!yesterday.trim() || !today.trim()) return;
    setSaving(true);
    try {
      await fetch("/api/standups", {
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
      setYesterday("");
      setToday("");
      setBlocker("None");
      await onSubmitted();
    } finally {
      setSaving(false);
    }
  }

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
        <Label>Squad Standup Feed ({standups.length})</Label>
        {standups.map((st) => {
          const user = users.find((u) => u.id === st.userId);
          const role = ROLE_CATALOG[st.roleId];
          return (
            <Card key={st.id} className="p-4 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Mark color={role.color}>{role.shortLabel}</Mark>
                  <span className="text-sm font-extrabold">
                    {user?.name ?? st.userId}
                  </span>
                </div>
                <span className="label text-[10px]">
                  {new Date(st.createdAt).toLocaleDateString()}
                </span>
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
        })}
      </div>
    </div>
  );
}
