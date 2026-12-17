"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { CheckCircle2, Sparkles, Target, XCircle } from "lucide-react";
import {
  analyzeJdMatch,
  type JdCandidateSignals,
} from "../../domain/jd-matcher";

const SAMPLE_MNC_JD =
  "Hiring Software Engineer (Full-Stack / Backend): Build scalable REST APIs in TypeScript/Java/Python, design indexed PostgreSQL schemas, implement React UI with OWASP auth/XSS protection, maintain Git PR reviews & CI/CD tests, and solve DSA problems cleanly.";

export function JdMatcherPanel({
  signals,
}: {
  signals: JdCandidateSignals;
}) {
  const [expanded, setExpanded] = useState(false);
  const [jdText, setJdText] = useState("");

  const report = useMemo(() => {
    if (jdText.trim().length < 15) return null;
    return analyzeJdMatch(jdText, signals);
  }, [jdText, signals]);

  return (
    <section className="rounded-2xl border border-[var(--line-soft)] bg-[var(--surface)] p-5 shadow-[var(--sh-sm)] space-y-3.5 print:hidden">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="h-7 w-7 rounded-lg bg-[#4F46E5]/10 dark:bg-[#6366F1]/20 flex items-center justify-center shrink-0">
              <Target className="h-4 w-4 text-[#4F46E5] dark:text-[#A5B4FC]" />
            </span>
            <h2 className="text-sm font-bold text-[var(--ink)]">
              ATS Job Description Proof Matcher
            </h2>
          </div>
          <p className="text-xs text-[var(--ink-2)] mt-1">
            Paste any job post below to check how well your completed projects, coding exams, and mock interviews match what recruiters want.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className={`inline-flex items-center gap-1.5 h-9 px-3.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer shrink-0 ${
            expanded
              ? "border border-[var(--line-soft)] bg-[var(--paper-2)] text-[var(--ink)] hover:bg-[var(--surface-2)]"
              : "bg-[#4F46E5] hover:bg-[#4338CA] text-white shadow-sm"
          }`}
        >
          <Sparkles className="h-3.5 w-3.5" />
          {expanded ? "Hide JD Matcher" : "Check Fit vs Job Description"}
        </button>
      </div>

      {expanded && (
        <div className="space-y-3.5 pt-3 border-t border-[var(--line-soft)]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-medium text-[var(--ink-2)]">
              Paste a campus or software engineering Job Description below:
            </span>
            <button
              type="button"
              onClick={() => setJdText(SAMPLE_MNC_JD)}
              className="inline-flex items-center h-9 sm:h-7 px-2.5 rounded-lg border border-[var(--line-soft)] bg-[var(--paper-2)] hover:border-[#4F46E5]/40 text-[11px] font-semibold text-[var(--ink)] cursor-pointer transition-colors"
            >
              Load Sample SDE JD
            </button>
          </div>
          <textarea
            rows={3}
            value={jdText}
            onChange={(e) => setJdText(e.target.value)}
            placeholder="Paste requirements (e.g., REST APIs, SQL indexes, React TypeScript, Git PRs, DSA, OWASP security)..."
            aria-label="Job Description text"
            className="w-full rounded-xl border border-[var(--line-mid)] bg-[var(--field)] p-3 text-xs text-[var(--ink)] placeholder:text-[var(--ink-3)] focus:outline-none focus:border-[#4F46E5] focus:ring-2 focus:ring-[#4F46E5]/20"
          />

          {report && (
            <div className="space-y-3">
              <div
                className={`rounded-xl border p-4 space-y-1.5 ${
                  report.matchPct >= 75
                    ? "border-emerald-500/30 bg-emerald-500/10"
                    : report.matchPct >= 45
                      ? "border-amber-500/30 bg-amber-500/10"
                      : "border-rose-500/30 bg-rose-500/10"
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-bold text-sm text-[var(--ink)]">
                    Verified Proof Match: {report.matchPct}% ({report.matchedCount}/{report.detectedKeywords} JD Requirements)
                  </span>
                  <span className="rounded-full bg-[var(--surface)] border border-[var(--line-soft)] px-2.5 py-0.5 font-mono text-[10.5px] font-semibold text-[var(--ink-2)]">
                    Deterministic Proof Check
                  </span>
                </div>
                <p className="text-xs text-[var(--ink-2)] leading-relaxed">
                  {report.tailoredPitch}
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                {report.items.map((item) => (
                  <div
                    key={item.skill}
                    className="rounded-xl border border-[var(--line-soft)] bg-[var(--paper-2)]/70 p-3 flex items-start justify-between gap-2 text-xs"
                  >
                    <div className="space-y-0.5 min-w-0">
                      <p className="font-bold text-[var(--ink)] flex items-center gap-1.5">
                        {item.status === "matched" ? (
                          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                        ) : (
                          <XCircle className="h-3.5 w-3.5 text-rose-600 dark:text-rose-400 shrink-0" />
                        )}
                        <span className="truncate">{item.skill}</span>
                      </p>
                      <p className="text-[11px] text-[var(--ink-2)] leading-snug">
                        {item.status === "matched"
                          ? item.evidence
                          : "Complete projects or coding exams in this skill to verify it on your profile."}
                      </p>
                    </div>
                    {item.status === "gap" && (
                      <Link
                        href={item.recommendedHref}
                        className="inline-flex items-center h-9 sm:h-7 px-2.5 rounded-lg bg-[#4F46E5] hover:bg-[#4338CA] text-white text-[10.5px] font-semibold shrink-0 no-underline transition-colors"
                      >
                        Close Gap →
                      </Link>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
