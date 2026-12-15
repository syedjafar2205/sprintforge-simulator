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
  const [submitted, setSubmitted] = useState<{ ok: boolean; message: string } | null>(null);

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
      const json = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !json.ok) {
        setSubmitted({
          ok: false,
          message: json.error ?? "Could not trigger workflow for this form.",
        });
        return;
      }
      setSubmitted({
        ok: true,
        message: "Submitted successfully! Automated workflow executed.",
      });
      setValues({});
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="min-h-screen bg-[var(--paper)] px-4 py-12 flex items-center justify-center">
      <div className="w-full max-w-lg rounded-2xl border-2 border-[var(--line-strong)] bg-[var(--surface)] shadow-xl overflow-hidden">
        <div className="h-2 w-full bg-[#4F46E5]" />
        <div className="p-6 sm:p-8 space-y-5">
          <div className="space-y-1.5">
            <span className="inline-flex items-center gap-1 rounded-full bg-[#4F46E5]/10 text-[#4F46E5] px-2.5 py-0.5 font-mono text-[10px] font-extrabold uppercase tracking-wider">
              <Sparkles className="h-3 w-3" />
              RoleLoop Hosted Workflow Form · {workflowName}
            </span>
            <h1 className="text-xl sm:text-2xl font-extrabold text-[var(--ink)]">{formTitle}</h1>
            <p className="text-sm text-[var(--ink-2)]">{formDescription}</p>
          </div>

          {submitted && (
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
