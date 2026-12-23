"use client";

import React, { useEffect, useState } from "react";
import { CheckCircle2, Send } from "lucide-react";

const TOPICS = [
  "Student Billing & OTP Help",
  "Campus Pilot Licensing",
  "Recruiter Shortlist Portal",
  "Bug or Curriculum Report",
  "Press & General Inquiry",
];

export function ContactFormClient() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [topic, setTopic] = useState(TOPICS[0]);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [ticketId, setTicketId] = useState("");

  useEffect(() => {
    if (typeof window === "undefined") return;
    const requestedTopic = new URLSearchParams(window.location.search).get("topic");
    if (requestedTopic && TOPICS.includes(requestedTopic)) {
      setTopic(requestedTopic);
    }
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setTicketId("");
    setBusy(true);
    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, topic, message }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data?.error ?? "Unable to send inquiry. Please verify your details.");
        return;
      }
      setTicketId(data.ticketId ?? "RL-OK");
      setName("");
      setEmail("");
      setMessage("");
    } catch {
      setError("Network error while sending message. Email support@roleloop.in directly.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-[var(--r-lg)] border-2 border-[var(--ink)] bg-[var(--canvas)] p-6 sm:p-8 shadow-[var(--sh)] space-y-4"
    >
      <div className="space-y-1">
        <p className="font-mono text-[10px] font-extrabold uppercase tracking-wider text-[var(--accent)]">
          Send a Direct Message
        </p>
        <h2 className="text-xl font-extrabold text-[var(--ink)]">Contact RoleLoop Support</h2>
      </div>

      {ticketId && (
        <div
          role="status"
          className="rounded-[var(--r)] border-2 border-[var(--ink)] bg-[var(--mint)] p-4 flex items-start gap-3 text-xs font-bold text-[#181816]"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
          <div>
            Inquiry logged under reference <span className="font-mono underline">{ticketId}</span>.
            Our team responds within 1 business day.
          </div>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="rounded-[var(--r)] border border-[var(--danger)]/50 bg-rose-500/10 p-3 text-xs font-bold text-[var(--danger)]"
        >
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <label className="block space-y-1.5">
          <span className="block text-xs font-extrabold text-[var(--ink)]">Your Name</span>
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Priya Nair"
            className="w-full rounded-[var(--r)] border-2 border-[var(--ink)] bg-[var(--paper)] px-3 py-2 text-sm font-semibold text-[var(--ink)] outline-none focus:bg-[var(--canvas)]"
          />
        </label>

        <label className="block space-y-1.5">
          <span className="block text-xs font-extrabold text-[var(--ink)]">Email Address</span>
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@college.edu"
            className="w-full rounded-[var(--r)] border-2 border-[var(--ink)] bg-[var(--paper)] px-3 py-2 text-sm font-semibold text-[var(--ink)] outline-none focus:bg-[var(--canvas)]"
          />
        </label>
      </div>

      <label className="block space-y-1.5">
        <span className="block text-xs font-extrabold text-[var(--ink)]">Inquiry Topic</span>
        <select
          value={topic}
          onChange={(e) => setTopic(e.target.value)}
          className="w-full rounded-[var(--r)] border-2 border-[var(--ink)] bg-[var(--paper)] px-3 py-2 text-sm font-semibold text-[var(--ink)] outline-none focus:bg-[var(--canvas)]"
        >
          {TOPICS.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>
      </label>

      <label className="block space-y-1.5">
        <span className="block text-xs font-extrabold text-[var(--ink)]">Details</span>
        <textarea
          required
          rows={5}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="Tell us your account handle, college batch, or billing question..."
          className="w-full rounded-[var(--r)] border-2 border-[var(--ink)] bg-[var(--paper)] px-3 py-2 text-sm font-semibold text-[var(--ink)] outline-none focus:bg-[var(--canvas)] resize-y"
        />
      </label>

      <button
        type="submit"
        disabled={busy}
        className="btn btn-primary press w-full sm:w-auto inline-flex items-center justify-center gap-2 text-xs font-extrabold"
      >
        <Send className="h-3.5 w-3.5" />
        {busy ? "Sending..." : "Send Inquiry ->"}
      </button>
    </form>
  );
}
