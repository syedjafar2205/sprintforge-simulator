"use client";

import React, { useEffect, useState } from "react";
import { MessageSquare, Send, Users } from "lucide-react";
import { Button, Card, Input, Label, Mark } from "../roleloop/ui";
import {
  startVisibilityAwarePoll,
  WORKSPACE_POLL_INTERVAL_MS,
} from "../../lib/visibility-polling";
import type { SquadMessage } from "../../domain/types";

interface ChatMessage {
  id: string;
  sender: string;
  role: string;
  badgeColor: "yellow" | "blue" | "coral" | "mint";
  text: string;
  time: string;
}

function mapStoredMessage(m: SquadMessage): ChatMessage {
  const color: ChatMessage["badgeColor"] =
    m.badgeColor === "yellow" || m.badgeColor === "blue" || m.badgeColor === "coral"
      ? m.badgeColor
      : "mint";
  return {
    id: m.id,
    sender: m.senderName,
    role: m.roleBadge,
    badgeColor: color,
    text: m.text,
    time: new Date(m.createdAt).toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
    }),
  };
}

export function SquadChatPanel({
  projectName,
  roleName,
  sprintNumber,
  taskTitle,
}: {
  projectName: string;
  roleName: string;
  sprintNumber: number;
  taskTitle: string;
}) {
  const channelKey = `${projectName}-s${sprintNumber}`
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-");

  const defaultMessages: ChatMessage[] = [
    {
      id: "m1",
      sender: "Priya · Product Manager",
      role: "PM",
      badgeColor: "yellow",
      text: `Morning team! For ${projectName} (Sprint ${sprintNumber}/5), please prioritize "${taskTitle}" and handle 0/empty edge cases before standup.`,
      time: "09:30 AM",
    },
    {
      id: "m2",
      sender: "Arjun · Senior Tech Lead",
      role: "LEAD",
      badgeColor: "blue",
      text: `Tag me in #pr-reviews once your tests pass in the Mini-IDE. Remember: no hardcoded magic values and always return clear 400/404 errors.`,
      time: "09:42 AM",
    },
    {
      id: "m3",
      sender: "Meera · QA Engineer",
      role: "QA",
      badgeColor: "coral",
      text: `I'll verify your ${roleName} deliverable in API Sandbox / UI as soon as you submit today's tasks.`,
      time: "10:05 AM",
    },
  ];

  const [messages, setMessages] = useState<ChatMessage[]>(defaultMessages);
  const [groupId, setGroupId] = useState<string>("squad");
  const [groupName, setGroupName] = useState<string>("Open Cohort");
  const [teamMembersCount, setTeamMembersCount] = useState<number>(0);
  const [lastSyncedAt, setLastSyncedAt] = useState<string>("");
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [askBotOnSend, setAskBotOnSend] = useState(true);

  async function syncChat() {
    try {
      const r = await fetch(`/api/workspace/chat?channel=${encodeURIComponent(channelKey)}`);
      if (!r.ok) return;
      const d = (await r.json()) as {
        groupId?: string;
        groupName?: string;
        teamMembersCount?: number;
        messages?: SquadMessage[];
      };
      if (d.groupId) setGroupId(d.groupId);
      if (d.groupName) setGroupName(d.groupName);
      if (typeof d.teamMembersCount === "number") setTeamMembersCount(d.teamMembersCount);
      setLastSyncedAt(new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }));
      if (d.messages && d.messages.length > 0) {
        setMessages([...defaultMessages, ...d.messages.map(mapStoredMessage)]);
      } else {
        setMessages(defaultMessages);
      }
    } catch {
      // Non-fatal
    }
  }

  useEffect(() => {
    let cancelled = false;
    async function pollTick() {
      if (cancelled) return;
      await syncChat();
    }
    void pollTick();
    const stopPoll = startVisibilityAwarePoll(pollTick, WORKSPACE_POLL_INTERVAL_MS);
    return () => {
      cancelled = true;
      stopPoll();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [channelKey]);

  async function postStudentMessage(
    text: string,
    autoReplyType?: "review" | "qa" | "blocker"
  ) {
    const clean = text.trim();
    if (!clean || sending) return;
    setSending(true);
    try {
      const res = await fetch("/api/workspace/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          channelKey,
          text: clean,
          autoReplyType,
          taskTitle,
          includeBotReply: askBotOnSend,
        }),
      });
      if (res.ok) {
        const d = (await res.json()) as { messages?: SquadMessage[] };
        if (d.messages) {
          setMessages([...defaultMessages, ...d.messages.map(mapStoredMessage)]);
        }
        setDraft("");
        return;
      }
    } catch {
      // Fall back to optimistic display
    } finally {
      setSending(false);
    }
    setMessages((prev) => [
      ...prev,
      {
        id: `u-${Date.now()}`,
        sender: `You (${roleName})`,
        role: "YOU",
        badgeColor: "mint",
        text: clean,
        time: "Just now",
      },
    ]);
    setDraft("");
  }

  return (
    <Card className="p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[var(--line-soft)]">
        <div className="flex flex-wrap items-center gap-2">
          <MessageSquare className="h-4 w-4" />
          <Label>Squad Channel · #{channelKey}</Label>
          <Mark color="cyan" className="text-[10px]">
            <Users className="h-3 w-3" />
            {groupName}
            {teamMembersCount > 0 ? ` (${teamMembersCount} Members)` : ` (${groupId})`}
          </Mark>
          {lastSyncedAt && (
            <span className="text-[10px] font-mono text-[var(--ink-3)]">
              Synced {lastSyncedAt}
            </span>
          )}
        </div>
        <div className="flex flex-wrap gap-1.5">
          <Button
            size="sm"
            disabled={sending}
            onClick={() =>
              void postStudentMessage(
                "Hey @Arjun, can you review my approach for today's task?",
                "review"
              )
            }
          >
            Ask Tech Lead Review
          </Button>
          <Button
            size="sm"
            disabled={sending}
            onClick={() =>
              void postStudentMessage("Hey @Meera, ready for QA boundary check!", "qa")
            }
          >
            Ping QA Engineer
          </Button>
          <Button
            size="sm"
            disabled={sending}
            onClick={() =>
              void postStudentMessage(
                "Flagging a blocker on edge-case validation.",
                "blocker"
              )
            }
          >
            Flag Blocker
          </Button>
        </div>
      </div>

      <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
        {messages.map((m) => (
          <div
            key={m.id}
            className="rounded-[var(--r-sm)] border border-[var(--line-mid)] bg-[var(--paper-2)] p-3 space-y-1"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Mark color={m.badgeColor} className="text-[10px]">
                  {m.role}
                </Mark>
                <span className="text-xs font-extrabold">{m.sender}</span>
              </div>
              <span className="text-[10px] font-mono text-[var(--ink-3)]">{m.time}</span>
            </div>
            <p className="text-xs text-[var(--ink)] leading-relaxed">{m.text}</p>
          </div>
        ))}
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          void postStudentMessage(draft);
        }}
        className="space-y-2"
      >
        <div className="flex gap-2 items-center">
          <Input
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="Chat with your AI squadmates (@Arjun, @Meera, @Priya) or classmates..."
            className="text-xs min-w-0 flex-1"
          />
          <Button type="submit" variant="primary" size="sm" disabled={sending} className="shrink-0">
            <Send className="h-3.5 w-3.5" />
            Send
          </Button>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label className="flex items-center gap-1.5 text-[11px] font-semibold text-[var(--ink-2)] cursor-pointer">
            <input
              type="checkbox"
              checked={askBotOnSend}
              onChange={(e) => setAskBotOnSend(e.target.checked)}
            />
            AI squadmates reply live in discussion thread
          </label>
          <div className="flex flex-wrap items-center gap-1 text-[10px] font-mono">
            {["@Arjun", "@Meera", "@Ananya", "@Priya"].map((tag) => (
              <button
                key={tag}
                type="button"
                onClick={() =>
                  setDraft((prev) => (prev.includes(tag) ? prev : `${tag} ${prev}`.trimStart()))
                }
                className="rounded border border-[var(--line-mid)] bg-[var(--paper-2)] px-1.5 py-0.5 font-bold text-[var(--ink-2)] hover:border-[var(--ink)]"
              >
                {tag}
              </button>
            ))}
          </div>
        </div>
      </form>
    </Card>
  );
}
