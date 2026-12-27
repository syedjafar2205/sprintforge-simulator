import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, ClipboardCheck, Lock, Timer } from "lucide-react";
import { PublicPageChrome } from "../../components/landing/PublicPageChrome";
import { HairlineFigure } from "../../components/ui/HairlineFigure";
import {
  QUALIFIER_ALL_APTITUDE,
  QUALIFIER_ALL_CODING,
  QUALIFIER_MOCKS,
} from "../../domain/qualifier-tests";

export const metadata: Metadata = {
  title: "MNC Placement Qualifier Mock Tests — 10 Tests, 300 Qs | RoleLoop",
  description:
    "Prepare for campus & off-campus IT placement tests with 10 full-length Qualifier Mocks (300 Aptitude & Coding MCQs), weekly Monday fresh drops, and instant solutions.",
  alternates: { canonical: "https://www.roleloop.in/mock-tests" },
};

export default function PublicMockTestsPage() {
  const sampleQuestions = [QUALIFIER_ALL_APTITUDE[0], QUALIFIER_ALL_CODING[0]].filter(Boolean);

  return (
    <PublicPageChrome activePath="/mock-tests">
      <div className="mx-auto max-w-[1120px] px-4 sm:px-6 py-10 sm:py-14 space-y-8">
        <section className="rounded-[var(--r-lg)] border-2 border-[var(--ink)] bg-[var(--canvas)] p-6 sm:p-10 shadow-[var(--sh-lg)] flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-4 min-w-0 flex-1">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--line-mid)] bg-[var(--paper-2)] px-3 py-1 font-mono text-[10px] font-extrabold uppercase text-[var(--ink)]">
              <ClipboardCheck className="h-3.5 w-3.5" />
              10 Placement Qualifier Mocks · 300 Verified Questions
            </span>
            <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-[var(--ink)] leading-[1.08]">
              Practice Real MNC Placement Aptitude &amp; Coding Tests Under Exam Pressure.
            </h1>
            <p className="text-sm sm:text-base font-medium text-[var(--ink-2)] leading-relaxed max-w-3xl">
              Every Qualifier Mock contains <strong>15 Aptitude</strong> + <strong>15 Coding &amp; CS</strong>{" "}
              questions with a 45-minute countdown timer, detailed step-by-step solutions, and new
              weekly question drops every Monday at 04:00 AM IST.
            </p>
            <div className="flex flex-wrap gap-3 pt-1">
              <Link
                href="/pricing?upgrade=pro"
                className="btn btn-primary press !h-11 px-5 text-sm font-extrabold inline-flex items-center gap-2 no-underline"
              >
                <Lock className="h-4 w-4" />
                Unlock All 10 Mocks (Pro ₹199/mo) →
              </Link>
              <Link
                href="/?login=required"
                className="btn press !h-11 px-5 text-sm font-extrabold inline-flex items-center gap-2 no-underline bg-[var(--surface)]"
              >
                Sign In / Create Account
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
          <HairlineFigure
            name="plot"
            size="md"
            label="Placement test score curve and analytics plot"
            className="hidden md:block !mx-0 shrink-0"
          />
        </section>

        {/* 2 Public Teaser Questions */}
        <section className="space-y-4">
          <h2 className="text-xl sm:text-2xl font-extrabold text-[var(--ink)]">
            Try 2 Sample Placement Questions (298 More Locked in Pro)
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {sampleQuestions.map((q, idx) => (
              <div
                key={q.id}
                className="rounded-[var(--r-lg)] border-2 border-[var(--ink)] bg-[var(--canvas)] p-5 shadow-[var(--sh-sm)] space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="rounded border border-[var(--ink)] bg-[var(--mint)]/60 px-2 py-0.5 font-mono text-[10px] font-extrabold text-[#111]">
                    Sample #{idx + 1} · {q.section.toUpperCase()} · {q.topic}
                  </span>
                  <span className="font-mono text-[10px] font-bold text-[var(--ink-3)]">
                    {q.companyTag}
                  </span>
                </div>
                <p className="text-sm font-extrabold text-[var(--ink)] leading-snug whitespace-pre-line">
                  {q.prompt}
                </p>
                {q.codeSnippet && (
                  <pre className="rounded-[var(--r-sm)] border border-[var(--ink)] bg-[#141414] text-[#e5e7eb] p-3 text-xs font-mono overflow-x-hidden whitespace-pre-wrap break-words [overflow-wrap:anywhere]">
                    <code>{q.codeSnippet}</code>
                  </pre>
                )}
                <ul className="space-y-1 text-xs font-medium text-[var(--ink-2)]">
                  {q.options.map((opt, optIdx) => (
                    <li key={opt} className="rounded border border-[var(--line-soft)] bg-[var(--paper-2)] px-2.5 py-1.5">
                      <strong>{String.fromCharCode(65 + optIdx)}.</strong> {opt}
                    </li>
                  ))}
                </ul>
                <details className="rounded-[var(--r-sm)] border border-[var(--ink)] bg-[var(--paper-2)] p-3 text-xs">
                  <summary className="font-extrabold text-[var(--ink)] cursor-pointer">
                    Reveal Answer &amp; Explanation
                  </summary>
                  <p className="mt-2 font-bold text-[var(--success)]">
                    Correct Option: {String.fromCharCode(65 + q.answerIndex)} ({q.options[q.answerIndex]})
                  </p>
                  <p className="mt-1 text-[var(--ink-2)] leading-relaxed">{q.explanation}</p>
                </details>
              </div>
            ))}
          </div>
        </section>

        {/* Full 10-Mock Syllabus List */}
        <section className="space-y-4">
          <h2 className="text-xl sm:text-2xl font-extrabold text-[var(--ink)]">
            All 10 Qualifier Mock Tests Inside RoleLoop Pro
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {QUALIFIER_MOCKS.map((mock) => (
              <div
                key={mock.id}
                className="rounded-[var(--r-lg)] border-2 border-[var(--ink)] bg-[var(--canvas)] p-5 shadow-[var(--sh-sm)] space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1 font-mono text-[10.5px] font-extrabold text-[var(--ink-3)]">
                    <Timer className="h-3.5 w-3.5" /> {mock.durationMinutes} min · {mock.questions.length} Qs
                  </span>
                  <span className="inline-flex items-center gap-1 rounded border border-[var(--line-mid)] bg-[var(--paper-2)] px-2 py-0.5 font-mono text-[10px] font-extrabold text-[var(--ink)]">
                    <Lock className="h-3 w-3" /> Pro Required
                  </span>
                </div>
                <h3 className="text-base font-extrabold text-[var(--ink)]">{mock.title}</h3>
                <p className="text-xs font-medium text-[var(--ink-2)] leading-relaxed">
                  {mock.subtitle}
                </p>
              </div>
            ))}
          </div>
        </section>
      </div>
    </PublicPageChrome>
  );
}
