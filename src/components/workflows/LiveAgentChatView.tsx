"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  Bot,
  CheckCheck,
  FileText,
  Loader2,
  MessageSquare,
  Plus,
  Send,
  Smartphone,
  Sparkles,
  User,
} from "lucide-react";
import { extractAgentReplyPayload } from "../../domain/workflows/extract-reply";
import { WorkflowNodeLogo } from "./WorkflowNodeLogo";

interface ChatMessage {
  id: string;
  role: "user" | "assistant" | "error";
  text: string;
  time: string;
  priority?: string;
  tokens?: number;
}

const STARTER_PROMPTS = [
  "Hi! What can you help me with?",
  "My name is Aarav and my goal is Backend Engineering. Remember this!",
  "Urgent: My order #ORD-449 is delayed and I need an immediate update.",
  "What did I just tell you my name and goal are?",
];

function nowTimeLabel(): string {
  const d = new Date();
  return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

function makeThreadId(): string {
  return `chat_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}

export function LiveAgentChatView({
  pathToken,
  uiToken,
  workflowName,
  workflowDescription,
  defaultMode = "chatgpt",
}: {
  pathToken: string;
  uiToken?: string;
  workflowName: string;
  workflowDescription?: string;
  defaultMode?: "chatgpt" | "whatsapp";
}) {
  const [chatMode, setChatMode] = useState<"chatgpt" | "whatsapp">(defaultMode);
  const [sessionId, setSessionId] = useState<string>(() => makeThreadId());
  const [senderPhone, setSenderPhone] = useState("+919876543210");
  const [senderName, setSenderName] = useState("Student");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, sending]);

  function handleNewChat() {
    setMessages([]);
    setSessionId(makeThreadId());
    setInput("");
  }

  async function handleSend(textOverride?: string) {
    const text = (textOverride ?? input).trim();
    if (!text || sending) return;

    const userMsg: ChatMessage = {
      id: `u_${Date.now()}`,
      role: "user",
      text,
      time: nowTimeLabel(),
    };
    setMessages((prev) => [...prev, userMsg]);
    if (!textOverride) setInput("");
    setSending(true);

    try {
      const cleanPhone = senderPhone.trim() || "+919876543210";
      const cleanName = senderName.trim() || "Student";
      const activeKey = chatMode === "whatsapp" ? `${cleanPhone}:${sessionId}` : sessionId;

      const headers: Record<string, string> = {
        "Content-Type": "application/json",
        "X-RoleLoop-Source": "public-chat",
      };
      if (uiToken) headers["X-RoleLoop-UI-Token"] = uiToken;
      const res = await fetch(`/api/webhooks/workflows/${encodeURIComponent(pathToken)}`, {
        method: "POST",
        headers,
        body: JSON.stringify({
          chatSessionId: activeKey,
          userId: activeKey,
          From: cleanPhone,
          ProfileName: cleanName,
          name: cleanName,
          email: `${activeKey}@chat.roleloop.in`,
          Body: text,
          message: text,
          channel: chatMode,
        }),
      });
      const json = (await res.json()) as {
        ok?: boolean;
        status?: string;
        error?: string;
        output?: unknown;
        agentOutput?: unknown;
        totalTokens?: number;
      };

      if (res.ok && json.status === "awaiting_approval") {
        setMessages((prev) => [
          ...prev,
          {
            id: `a_${Date.now()}`,
            role: "assistant",
            text: "Submitted for human approval. A reviewer will approve & continue shortly.",
            time: nowTimeLabel(),
          },
        ]);
        return;
      }

      if (!res.ok || !json.ok) {
        setMessages((prev) => [
          ...prev,
          {
            id: `e_${Date.now()}`,
            role: "error",
            text: json.error ?? "Agent could not reply. Check Publish status or Vault key.",
            time: nowTimeLabel(),
          },
        ]);
        return;
      }

      const extracted = extractAgentReplyPayload(json.output, json.agentOutput);
      const replyBody =
        extracted.replyText || extracted.summary || extracted.rawJson || "Workflow executed cleanly.";
      setMessages((prev) => [
        ...prev,
        {
          id: `a_${Date.now()}`,
          role: "assistant",
          text: replyBody,
          time: nowTimeLabel(),
          priority: extracted.priority,
          tokens: typeof json.totalTokens === "number" ? json.totalTokens : undefined,
        },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `e_${Date.now()}`,
          role: "error",
          text: "Network error reaching the live AI Agent.",
          time: nowTimeLabel(),
        },
      ]);
    } finally {
      setSending(false);
    }
  }

  return (
    <main className="min-h-dvh bg-[#090A10] text-white flex flex-col">
      {/* Editorial Studio Header */}
      <header className="sticky top-0 z-30 border-b border-white/10 bg-[#0D101B]/95 backdrop-blur-md px-3 sm:px-6 pb-2.5 pt-[max(0.625rem,env(safe-area-inset-top,0px))] flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="h-8 w-8 rounded-xl bg-[#4F46E5] text-white flex items-center justify-center shrink-0">
            <Bot className="h-4 w-4" />
          </span>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="text-sm font-extrabold text-white truncate max-w-[180px] sm:max-w-[320px]">
                {workflowName}
              </h1>
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 border border-emerald-500/35 px-2 py-0.5 font-mono text-[9.5px] font-bold text-emerald-300 shrink-0">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                Live Agent
              </span>
            </div>
            {workflowDescription && (
              <p className="hidden sm:block text-[11px] text-white/60 truncate max-w-[420px]">
                {workflowDescription}
              </p>
            )}
          </div>
        </div>

        {/* Mode Switcher: Conversational AI vs WhatsApp Simulator + Form View + New Chat */}
        <div className="flex flex-wrap items-center gap-1.5">
          <div
            role="tablist"
            aria-label="Chat Interface Style"
            className="flex items-center rounded-full border border-white/15 bg-white/[0.06] p-0.5"
          >
            <button
              type="button"
              role="tab"
              aria-selected={chatMode === "chatgpt"}
              onClick={() => setChatMode("chatgpt")}
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold transition-colors cursor-pointer ${
                chatMode === "chatgpt"
                  ? "bg-white text-[#090A10]"
                  : "text-white/75 hover:text-white"
              }`}
            >
              <MessageSquare className="h-3 w-3" />
              AI Chat
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={chatMode === "whatsapp"}
              onClick={() => setChatMode("whatsapp")}
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold transition-colors cursor-pointer ${
                chatMode === "whatsapp"
                  ? "bg-[#25D366] text-[#052E16]"
                  : "text-white/75 hover:text-white"
              }`}
            >
              <Smartphone className="h-3 w-3" />
              WhatsApp Mode
            </button>
          </div>

          <button
            type="button"
            onClick={handleNewChat}
            className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-white/[0.07] hover:bg-white/15 px-2.5 py-1 text-[11px] font-bold text-white cursor-pointer transition-colors"
          >
            <Plus className="h-3 w-3" />
            New Chat
          </button>
          <Link
            href={`/forms/${pathToken}`}
            className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-white/[0.07] hover:bg-white/15 px-2.5 py-1 text-[11px] font-bold text-white/90 no-underline transition-colors"
          >
            <FileText className="h-3 w-3" />
            Form View
          </Link>
        </div>
      </header>

      {/* Main Conversational Viewport */}
      {chatMode === "whatsapp" ? (
        /* AUTHENTIC WHATSAPP PHONE SIMULATOR */
        <div className="flex-1 flex flex-col items-center justify-center p-3 sm:p-6 gap-3">
          {/* Sender Number / Name Controls for Multi-User Testing */}
          <div className="w-full max-w-[430px] flex items-center gap-2 rounded-2xl border border-white/15 bg-white/[0.05] px-3 py-2 text-xs">
            <div className="flex-1 min-w-0">
              <label className="block font-mono text-[9px] uppercase text-white/55">
                Simulated Phone
              </label>
              <input
                value={senderPhone}
                onChange={(e) => setSenderPhone(e.target.value)}
                className="w-full bg-transparent font-mono text-[11px] font-bold text-emerald-300 outline-none"
              />
            </div>
            <div className="w-28 min-w-0 border-l border-white/10 pl-2">
              <label className="block font-mono text-[9px] uppercase text-white/55">
                Name
              </label>
              <input
                value={senderName}
                onChange={(e) => setSenderName(e.target.value)}
                className="w-full bg-transparent text-[11px] font-bold text-white outline-none"
              />
            </div>
          </div>

          {/* Phone Container */}
          <div className="w-full max-w-[430px] h-[540px] max-h-[calc(100dvh-200px)] rounded-[28px] border-4 border-slate-700 bg-[#0B141A] shadow-2xl overflow-hidden flex flex-col">
            {/* WhatsApp Header */}
            <div className="bg-[#075E54] px-4 py-3 flex items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <WorkflowNodeLogo
                  kind="trigger_webhook"
                  label="WhatsApp"
                  size="lg"
                  rounded="full"
                />
                <div className="min-w-0">
                  <p className="text-xs font-extrabold text-white truncate">{workflowName}</p>
                  <p className="text-[10px] text-emerald-100/85">
                    {sending ? "typing..." : "online · live AI agent"}
                  </p>
                </div>
              </div>
              <span className="rounded-full bg-black/25 px-2 py-0.5 font-mono text-[9px] text-emerald-100">
                WhatsApp
              </span>
            </div>

            {/* WhatsApp Message Stream */}
            <div className="flex-1 overflow-y-auto p-3 space-y-2.5 bg-[#0B141A]">
              {messages.length === 0 && (
                <div className="text-center py-6 space-y-3">
                  <span className="inline-block rounded-lg bg-[#182229] border border-white/5 px-3 py-1.5 text-[11px] text-amber-200/90">
                    Messages go directly to your live AI Workflow with per-number memory.
                  </span>
                  <div className="flex flex-col gap-1.5 px-2">
                    {STARTER_PROMPTS.slice(0, 3).map((prompt) => (
                      <button
                        key={prompt}
                        type="button"
                        onClick={() => void handleSend(prompt)}
                        className="text-left rounded-xl border border-white/10 bg-[#1F2C34] hover:bg-[#2A3942] px-3 py-2 text-[11.5px] text-white/90 transition-colors cursor-pointer"
                      >
                        {prompt}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {messages.map((m) => (
                <div
                  key={m.id}
                  className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}
                >
                  <div
                    className={`max-w-[85%] rounded-2xl px-3 py-2 text-xs leading-relaxed shadow-xs ${
                      m.role === "user"
                        ? "bg-[#005C4B] text-white rounded-tr-xs"
                        : m.role === "error"
                          ? "bg-rose-950/80 border border-rose-500/40 text-rose-200 rounded-tl-xs"
                          : "bg-[#202C33] text-slate-100 rounded-tl-xs"
                    }`}
                  >
                    <p className="whitespace-pre-wrap break-words">{m.text}</p>
                    <div className="mt-1 flex items-center justify-end gap-1 text-[9.5px] text-white/55 font-mono">
                      <span>{m.time}</span>
                      {m.role === "user" && <CheckCheck className="h-3 w-3 text-sky-300" />}
                    </div>
                  </div>
                </div>
              ))}

              {sending && (
                <div className="flex justify-start">
                  <div className="rounded-2xl rounded-tl-xs bg-[#202C33] px-3.5 py-2.5 text-xs text-white/75 inline-flex items-center gap-2">
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-emerald-400" />
                    Thinking...
                  </div>
                </div>
              )}
              <div ref={bottomRef} />
            </div>

            {/* WhatsApp Input Bar */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void handleSend();
              }}
              className="p-2.5 bg-[#1F2C34] border-t border-white/10 flex items-center gap-2 shrink-0"
            >
              <input
                aria-label="Chat message"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Type a WhatsApp message..."
                className="flex-1 min-w-0 h-9 rounded-full bg-[#2A3942] px-3.5 text-xs text-white placeholder:text-white/45 outline-none"
              />
              <button
                type="submit"
                disabled={sending || !input.trim()}
                aria-label="Send message"
                className="h-9 w-9 rounded-full bg-[#25D366] hover:bg-[#1EBE5D] text-[#052E16] flex items-center justify-center shrink-0 disabled:opacity-50 cursor-pointer transition-transform active:scale-95"
              >
                <Send className="h-4 w-4" />
              </button>
            </form>
          </div>
        </div>
      ) : (
        /* CHATGPT-STYLE CONVERSATIONAL THREAD UI */
        <div className="flex-1 flex flex-col max-w-3xl w-full mx-auto px-3 sm:px-6 pb-4">
          <div className="flex-1 overflow-y-auto py-5 space-y-4">
            {messages.length === 0 ? (
              <div className="py-8 sm:py-14 text-center space-y-5">
                <div className="mx-auto h-12 w-12 rounded-2xl bg-[#4F46E5]/15 border border-[#4F46E5]/40 flex items-center justify-center">
                  <Sparkles className="h-6 w-6 text-indigo-300" />
                </div>
                <div className="space-y-1.5 max-w-md mx-auto">
                  <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight text-white">
                    Chat Live with {workflowName}
                  </h2>
                  <p className="text-xs sm:text-sm text-white/65">
                    Real-time multi-turn conversation backed by your Workflow AI Agent &amp; PostgreSQL session memory.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-left max-w-2xl mx-auto pt-2">
                  {STARTER_PROMPTS.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      onClick={() => void handleSend(prompt)}
                      className="rounded-2xl border border-white/12 bg-white/[0.04] hover:bg-white/[0.09] hover:border-indigo-400/50 p-3.5 text-xs font-semibold text-white/90 transition-colors cursor-pointer"
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              messages.map((m) => (
                <div
                  key={m.id}
                  className={`flex items-start gap-3 ${
                    m.role === "user" ? "justify-end" : "justify-start"
                  }`}
                >
                  {m.role !== "user" && (
                    <span className="h-8 w-8 rounded-xl bg-[#4F46E5] text-white flex items-center justify-center shrink-0 mt-0.5">
                      <Bot className="h-4 w-4" />
                    </span>
                  )}

                  <div
                    className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                      m.role === "user"
                        ? "bg-[#4F46E5] text-white rounded-tr-xs"
                        : m.role === "error"
                          ? "border border-rose-500/40 bg-rose-500/10 text-rose-200"
                          : "border border-white/12 bg-white/[0.06] text-white/95 rounded-tl-xs"
                    }`}
                  >
                    <p className="whitespace-pre-wrap break-words">{m.text}</p>
                    {m.role === "assistant" && (m.priority || m.tokens !== undefined) && (
                      <div className="mt-2 pt-1.5 border-t border-white/10 flex flex-wrap items-center gap-2 font-mono text-[10px] text-white/55">
                        {m.priority && (
                          <span className="rounded bg-white/10 px-1.5 py-0.5 text-indigo-200 uppercase">
                            priority: {m.priority}
                          </span>
                        )}
                        {m.tokens !== undefined && <span>{m.tokens} tokens</span>}
                        <span>{m.time}</span>
                      </div>
                    )}
                  </div>

                  {m.role === "user" && (
                    <span className="h-8 w-8 rounded-xl bg-white/12 text-white flex items-center justify-center shrink-0 mt-0.5">
                      <User className="h-4 w-4" />
                    </span>
                  )}
                </div>
              ))
            )}

            {sending && (
              <div className="flex items-start gap-3">
                <span className="h-8 w-8 rounded-xl bg-[#4F46E5] text-white flex items-center justify-center shrink-0">
                  <Bot className="h-4 w-4" />
                </span>
                <div className="rounded-2xl border border-white/12 bg-white/[0.06] px-4 py-3 text-sm text-white/75 inline-flex items-center gap-2">
                  <Loader2 className="h-4 w-4 animate-spin text-indigo-300" />
                  Agent is thinking...
                </div>
              </div>
            )}
            <div ref={bottomRef} />
          </div>

          {/* Composer Bar */}
          <div className="pb-[max(0.75rem,env(safe-area-inset-bottom,0px))]">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void handleSend();
              }}
              className="rounded-2xl border border-white/15 bg-[#121624] p-2 flex items-center gap-2 shadow-xl"
            >
              <input
                aria-label="Chat message"
                enterKeyHint="send"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder={`Message ${workflowName}...`}
                className="flex-1 min-w-0 h-10 bg-transparent px-3 text-sm text-white placeholder:text-white/40 outline-none"
              />
              <button
                type="submit"
                disabled={sending || !input.trim()}
                aria-label="Send message"
                className="h-10 rounded-xl bg-white hover:bg-white/90 text-[#090A10] px-4 text-xs font-extrabold inline-flex items-center gap-1.5 disabled:opacity-40 cursor-pointer transition-transform active:scale-95 shrink-0"
              >
                <Send className="h-3.5 w-3.5" />
                Send
              </button>
            </form>
          </div>
        </div>
      )}
    </main>
  );
}
