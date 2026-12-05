"use client";

import React, { useState } from "react";
import { MessageSquare, Send } from "lucide-react";
import { Button, Card, Input, Label, Mark } from "../jellykit/ui";

interface ChatMessage {
  id: string;
  sender: string;
  role: string;
  badgeColor: "yellow" | "blue" | "coral" | "mint";
  text: string;
  time: string;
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
  const [messages, setMessages] = useState<ChatMessage[]>([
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
  ]);
  const [draft, setDraft] = useState("");

  function postStudentMessage(text: string, autoReplyType?: "review" | "qa" | "blocker") {
    const clean = text.trim();
    if (!clean) return;
    const now = "Just now";
    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      sender: `You (${roleName})`,
      role: "YOU",
      badgeColor: "mint",
      text: clean,
      time: now,
    };

    const reply: ChatMessage | null =
      autoReplyType === "review"
        ? {
            id: `r-${Date.now() + 1}`,
            sender: "Arjun · Senior Tech Lead",
            role: "LEAD",
            badgeColor: "blue",
            text: `Reviewed! Make sure your edge-case guard handles null/0 inputs and includes expected vs actual verification in Task 3.`,
            time: now,
          }
        : autoReplyType === "qa"
          ? {
              id: `r-${Date.now() + 1}`,
              sender: "Meera · QA Engineer",
              role: "QA",
              badgeColor: "coral",
              text: `On it! I ran boundary checks—ensure your error message is clear and returns HTTP 400 / disabled UI state.`,
              time: now,
            }
          : autoReplyType === "blocker"
            ? {
                id: `r-${Date.now() + 1}`,
                sender: "Priya · Product Manager",
                role: "PM",
                badgeColor: "yellow",
                text: `Thanks for flagging early! Check the Zero-to-Hero Learning Hub or Company Tools tab for the exact spec, and drop your STAR note once unblocked.`,
                time: now,
              }
            : null;

    setMessages((prev) => (reply ? [...prev, userMsg, reply] : [...prev, userMsg]));
    setDraft("");
  }

  return (
    <Card className="p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[var(--line-soft)]">
        <div className="flex items-center gap-2">
          <MessageSquare className="h-4 w-4" />
          <Label>Live Squad Channel · #{projectName.toLowerCase().replace(/[^a-z0-9]+/g, "-")}</Label>
        </div>
        <div className="flex flex-wrap gap-1.5">
          <Button
            size="sm"
            onClick={() =>
              postStudentMessage(
                "Hey @Arjun, can you review my approach for today's task?",
                "review"
              )
            }
          >
            Ask Tech Lead Review
          </Button>
          <Button
            size="sm"
            onClick={() =>
              postStudentMessage("Hey @Meera, ready for QA boundary check!", "qa")
            }
          >
            Ping QA Engineer
          </Button>
          <Button
            size="sm"
            onClick={() =>
              postStudentMessage("Flagging a blocker on edge-case validation.", "blocker")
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
          postStudentMessage(draft, "review");
        }}
        className="flex gap-2"
      >
        <Input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder="Message your squad (#standup, #pr-reviews)..."
          className="text-xs"
        />
        <Button type="submit" variant="primary" size="sm">
          <Send className="h-3.5 w-3.5" />
          Send
        </Button>
      </form>
    </Card>
  );
}
