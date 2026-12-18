"use client";

import React, { useState } from "react";
import Link from "next/link";
import { CheckCircle2, Loader2, MessageSquare, Send, Sparkles } from "lucide-react";
import { extractAgentReplyPayload } from "../../domain/workflows/extract-reply";

export interface HostedFormField {
  name: string;
  label: string;
  type: "text" | "email" | "textarea";
  required?: boolean;
}

export function HostedFormView({
  pathToken,
  uiToken,
  workflowName,
  formTitle,
  formDescription,
  fields,
}: {
  pathToken: string;
  uiToken?: string;
  workflowName: string;
  formTitle: string;
  formDescription: string;
  fields: HostedFormField[];
}) {
  const [values, setValues] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState<{
    ok: boolean;
    message: string;
    replyText?: string;
    rawJson?: string;
  } | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setSubmitted(null);
    try {
      const headers: Record<string, string> = {
        "Content-Type": "application/json",
        "X-RoleLoop-Source": "hosted-form",
      };
      if (uiToken) headers["X-RoleLoop-UI-Token"] = uiToken;
      const res = await fetch(`/api/webhooks/workflows/${encodeURIComponent(pathToken)}`, {
        method: "POST",
        headers,
        body: JSON.stringify({
          ...values,
          formTitle,
        }),
      });
      const json = (await res.json()) as {
        ok?: boolean;
        error?: string;
        output?: unknown;
        agentOutput?: unknown;
      };
      if (!res.ok || !json.ok) {
        setSubmitted({
          ok: false,
          message: json.error ?? "Could not trigger workflow for this form.",
        });
        return;
      }
      const parsed = extractAgentReplyPayload(json.output, json.agentOutput);
      setSubmitted({
        ok: true,
        message: "Executed cleanly! Here is your Agent's live response:",
        replyText: parsed.replyText,
        rawJson: parsed.rawJson,
      });
      setValues({});
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="min-h-dvh bg-[#090A10] px-4 pt-[max(2.5rem,env(safe-area-inset-top,0px))] pb-[max(2.5rem,env(safe-area-inset-bottom,0px))] sm:py-14 flex items-center justify-center">
      <div className="w-full max-w-lg rounded-3xl border border-white/15 bg-[var(--surface)] shadow-2xl overflow-hidden">
        <div className="bg-[#0F1221] text-white px-6 py-5 sm:px-8 border-b border-white/10 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 text-indigo-200 px-2.5 py-0.5 font-mono text-[10px] font-extrabold uppercase tracking-wider">
              <Sparkles className="h-3 w-3 text-emerald-300" />
              Live RoleLoop Agent · {workflowName}
            </span>
            <Link
              href={`/chat/${pathToken}`}
              className="inline-flex items-center gap-1.5 rounded-full bg-emerald-600 hover:bg-emerald-500 text-white px-2.5 py-1 text-[11px] font-extrabold no-underline transition-colors"
            >
              <MessageSquare className="h-3 w-3" />
              Live Chat Mode
            </Link>
          </div>
          <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-white">
            {formTitle}
          </h1>
          <p className="text-xs sm:text-sm text-white/70">{formDescription}</p>
        </div>
        <div className="p-6 sm:p-8 space-y-5">

          {submitted && (
            <div className="space-y-2.5">
              <div
                className={`rounded-xl border p-3 text-xs font-bold flex items-center gap-2 ${
                  submitted.ok
                    ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                    : "border-rose-500/40 bg-rose-500/10 text-rose-700 dark:text-rose-300"
                }`}
              >
                {submitted.ok && <CheckCircle2 className="h-4 w-4 shrink-0" />}
                <span>{submitted.message}</span>
              </div>
              {submitted.ok && submitted.replyText && (
                <div className="rounded-xl border border-[#4F46E5]/30 bg-[#4F46E5]/[0.06] p-3.5 space-y-1">
                  <p className="font-mono text-[10px] font-extrabold uppercase tracking-wider text-[#4F46E5]">
                    AI Agent Response
                  </p>
                  <p className="text-sm font-medium text-[var(--ink)] whitespace-pre-wrap leading-relaxed">
                    {submitted.replyText}
                  </p>
                </div>
              )}
              {submitted.ok && submitted.rawJson && !submitted.replyText && (
                <pre className="rounded-xl border border-slate-800 bg-[#0F172A] p-3 font-mono text-[11px] text-emerald-300 overflow-x-auto whitespace-pre-wrap break-words [overflow-wrap:anywhere] max-h-48">
                  {submitted.rawJson}
                </pre>
              )}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {fields.map((field) => (
              <div key={field.name}>
                <label className="block text-xs font-bold text-[var(--ink)] mb-1">
                  {field.label}
                  {field.required && <span className="text-rose-500 ml-0.5">*</span>}
                </label>
                {field.type === "textarea" ? (
                  <textarea
                    rows={4}
                    required={field.required}
                    value={values[field.name] ?? ""}
                    onChange={(e) =>
                      setValues((prev) => ({ ...prev, [field.name]: e.target.value }))
                    }
                    className="w-full rounded-xl border border-[var(--line-mid)] bg-[var(--field)] p-3 text-sm text-[var(--ink)]"
                  />
                ) : (
                  <input
                    type={field.type}
                    required={field.required}
                    value={values[field.name] ?? ""}
                    onChange={(e) =>
                      setValues((prev) => ({ ...prev, [field.name]: e.target.value }))
                    }
                    className="w-full h-10 rounded-xl border border-[var(--line-mid)] bg-[var(--field)] px-3 text-sm text-[var(--ink)]"
                  />
                )}
              </div>
            ))}

            <button
              type="submit"
              disabled={submitting}
              className="btn btn-primary press w-full !h-10 text-sm"
            >
              {submitting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Send className="h-4 w-4" />
              )}
              {submitting ? "Submitting..." : "Submit Form"}
            </button>
          </form>
        </div>
      </div>
    </main>
  );
}
