"use client";

import React, { useState } from "react";
import { CheckCircle2, Loader2, Send, Sparkles } from "lucide-react";

export interface HostedFormField {
  name: string;
  label: string;
  type: "text" | "email" | "textarea";
  required?: boolean;
}

export function HostedFormView({
  pathToken,
  workflowName,
  formTitle,
  formDescription,
  fields,
}: {
  pathToken: string;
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

  function extractReadableReply(
    output: unknown,
    agentOutput: unknown
  ): string | undefined {
    const candidates = [agentOutput, output];
    for (const item of candidates) {
      if (!item || typeof item !== "object") continue;
      const obj = item as Record<string, unknown>;
      if (obj.object && typeof obj.object === "object") {
        const inner = obj.object as Record<string, unknown>;
        if (typeof inner.reply === "string" && inner.reply.trim()) return inner.reply.trim();
        if (typeof inner.summary === "string" && inner.summary.trim()) return inner.summary.trim();
      }
      if (typeof obj.reply === "string" && obj.reply.trim()) return obj.reply.trim();
      if (typeof obj.text === "string" && obj.text.trim()) return obj.text.trim();
      if (typeof obj.summary === "string" && obj.summary.trim()) return obj.summary.trim();
    }
    return undefined;
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setSubmitted(null);
    try {
      const res = await fetch(`/api/webhooks/workflows/${encodeURIComponent(pathToken)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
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
      const replyText = extractReadableReply(json.output, json.agentOutput);
      const rawJson = JSON.stringify(json.agentOutput ?? json.output ?? {}, null, 2);
      setSubmitted({
        ok: true,
        message: "Executed cleanly! Here is your Agent's live response:",
        replyText,
        rawJson,
      });
      setValues({});
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="min-h-screen bg-[#090A10] px-4 py-10 sm:py-14 flex items-center justify-center">
      <div className="w-full max-w-lg rounded-3xl border border-white/15 bg-[var(--surface)] shadow-2xl overflow-hidden">
        <div className="bg-[#0F1221] text-white px-6 py-5 sm:px-8 border-b border-white/10 space-y-1.5">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 text-indigo-200 px-2.5 py-0.5 font-mono text-[10px] font-extrabold uppercase tracking-wider">
            <Sparkles className="h-3 w-3 text-emerald-300" />
            Live RoleLoop Agent · {workflowName}
          </span>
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
                <pre className="rounded-xl border border-slate-800 bg-[#0F172A] p-3 font-mono text-[11px] text-emerald-300 overflow-x-auto max-h-48">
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
