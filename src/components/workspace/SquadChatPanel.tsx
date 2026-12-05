"use client";

import React, { useEffect, useState } from "react";
import { MessageSquare, Send } from "lucide-react";
import { Button, Card, Input, Label, Mark } from "../jellykit/ui";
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
      text: `I'll verify your ${roleName} deliverable in Postman/UI as soon as you submit today's 4 tasks.`,
      time: "10:05 AM",
    },
  ];

  const [messages, setMessages] = useState<ChatMessage[]>(defaultMessages);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);

  useEffect(() => {
    void fetch(`/api/workspace/chat?channel=${encodeURIComponent(channelKey)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { messages?: SquadMessage[] } | null) => {
        if (d?.messages && d.messages.length > 0) {
          setMessages([...defaultMessages, ...d.messages.map(mapStoredMessage)]);
        }
      })
      .catch(() => {});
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
        body: JSON.stringify({ channelKey, text: clean, autoReplyType }),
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
        <div className="flex items-center gap-2">
          <MessageSquare className="h-4 w-4" />
          <Label>Live Squad Channel · #{channelKey}</Label>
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
          void postStudentMessage(draft, "review");
        }}
        className="flex gap-2"
      >
        <Input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder="Message your squad (#standup, #pr-reviews)..."
          className="text-xs"
        />
        <Button type="submit" variant="primary" size="sm" disabled={sending}>
          <Send className="h-3.5 w-3.5" />
          Send
        </Button>
      </form>
    </Card>
  );
}
