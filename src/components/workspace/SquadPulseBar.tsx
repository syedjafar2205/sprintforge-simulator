"use client";

import React, { useState } from "react";
import { ChevronDown, ChevronUp, Flame, Users, ArrowRightLeft, Zap } from "lucide-react";
import { Button, Mark } from "../roleloop/ui";

export interface RoomRosterSlotView {
  roleId: string;
  roleName: string;
  shortLabel: string;
  userId?: string;
  teammateName: string;
  githubUsername?: string;
  isBot: boolean;
  status: "ready" | "active" | "shipped";
  completedDays: number;
  totalDays: number;
}

export interface RollingRoomSummaryView {
  group: {
    id: string;
    name: string;
    cheersCount?: number;
  };
  roomNumber: number;
  humanSeats: number;
  aiSeats: number;
  maxSeats: number;
  isFull: boolean;
  cheersCount: number;
  rosterSlots: RoomRosterSlotView[];
  lowPopulationCanMerge: boolean;
}

interface SquadPulseBarProps {
  roomSummary?: RollingRoomSummaryView | null;
  currentUserId: string;
  onCheer?: (groupId: string) => Promise<void>;
  onMergeRoom?: () => Promise<void>;
  onQuickMatch?: () => Promise<void>;
}

export function SquadPulseBar({
  roomSummary,
  currentUserId,
  onCheer,
  onMergeRoom,
  onQuickMatch,
}: SquadPulseBarProps) {
  const [expanded, setExpanded] = useState(false);
  const [cheering, setCheering] = useState(false);
  const [cheered, setCheered] = useState(false);
  const [merging, setMerging] = useState(false);

  if (!roomSummary) {
    if (!onQuickMatch) return null;
    return (
      <div className="rounded-[var(--r)] border border-[var(--line-mid)] bg-[var(--paper-2)] px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="font-bold text-[var(--ink-2)] flex items-center gap-1.5 min-w-0">
          <Users className="h-3.5 w-3.5 shrink-0 text-[var(--accent)]" />
          <span className="truncate">Not in today&apos;s 14-slot rolling squad room yet.</span>
        </span>
        <Button
          size="sm"
          variant="accent"
          accentColor="yellow"
          onClick={() => void onQuickMatch()}
          className="!h-7 !px-2.5 text-[11px] shrink-0"
        >
          <Zap className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          Quick Match Room
        </Button>
      </div>
    );
  }

  const peerHighlight = roomSummary.rosterSlots.find(
    (s) => !s.isBot && s.userId !== currentUserId && s.completedDays > 0
  );

  async function handleCheer() {
    if (!onCheer || cheering) return;
    setCheering(true);
    try {
      await onCheer(roomSummary!.group.id);
      setCheered(true);
    } finally {
      setCheering(false);
    }
  }

  async function handleMerge() {
    if (!onMergeRoom || merging) return;
    setMerging(true);
    try {
      await onMergeRoom();
    } finally {
      setMerging(false);
    }
  }

  return (
    <div className="rounded-[var(--r)] border border-[var(--ink)] bg-[var(--surface)] px-3 py-1.5 shadow-[var(--sh-sm)] space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap items-center gap-1.5 min-w-0">
          <Mark color={roomSummary.isFull ? "acid" : "yellow"} className="!text-[10px] shrink-0">
            Room #{roomSummary.roomNumber} · {roomSummary.humanSeats}/{roomSummary.maxSeats} Humans
          </Mark>
          <span className="font-mono text-[10.5px] font-bold text-[var(--ink-2)] whitespace-nowrap">
            + {roomSummary.aiSeats} AI
          </span>
          <span className="hidden sm:inline text-[11px] font-semibold text-[var(--ink-2)] truncate max-w-[260px] md:max-w-none">
            {peerHighlight
              ? `✓ ${peerHighlight.teammateName} (${peerHighlight.shortLabel}) shipped ${peerHighlight.completedDays}d`
              : "· AI teammates ready"}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
          {roomSummary.lowPopulationCanMerge && onMergeRoom && (
            <Button
              size="sm"
              variant="accent"
              accentColor="mint"
              disabled={merging}
              onClick={() => void handleMerge()}
              className="!h-7 !px-2 text-[11px]"
            >
              <ArrowRightLeft className="h-3 w-3 shrink-0" />
              {merging ? "Merging..." : "Merge to Active Room"}
            </Button>
          )}
          {onCheer && (
            <Button
              size="sm"
              variant={cheered ? "primary" : "default"}
              disabled={cheering}
              onClick={() => void handleCheer()}
              className="!h-7 !px-2 text-[11px]"
            >
              <Flame className="h-3 w-3 shrink-0 text-[var(--coral)]" />
              Cheer ({roomSummary.cheersCount})
            </Button>
          )}
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            className="btn press !h-7 !px-2 text-[11px]"
          >
            <span>14 Seats</span>
            {expanded ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
          </button>
        </div>
      </div>

      {expanded && (
        <div className="pt-2 border-t border-[var(--line-soft)] grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-1.5">
          {roomSummary.rosterSlots.map((slot) => (
            <div
              key={slot.roleId}
              className={`rounded-[var(--r-sm)] border px-2 py-1.5 text-[10.5px] min-w-0 ${
                slot.isBot
                  ? "border-dashed border-[var(--line-mid)] bg-[var(--paper-2)] text-[var(--ink-3)]"
                  : slot.userId === currentUserId
                    ? "border-[var(--ink)] bg-[var(--yellow)]/40 font-extrabold text-[var(--ink)]"
                    : "border-[var(--ink)] bg-[var(--paper)] text-[var(--ink)]"
              }`}
            >
              <div className="flex items-center justify-between gap-1 font-mono text-[9.5px] font-black">
                <span className="truncate">{slot.shortLabel}</span>
                <span>{slot.isBot ? "AI" : `${slot.completedDays}/${slot.totalDays}`}</span>
              </div>
              <p className="truncate font-bold mt-0.5">{slot.teammateName}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
