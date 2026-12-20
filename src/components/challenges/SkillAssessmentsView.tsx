"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, Check, Clock, Lock, RefreshCw, ShieldCheck } from "lucide-react";
import {
  SKILL_ASSESSMENTS,
  type AssessmentIconKind,
  type SkillAssessmentSpec,
} from "../../domain/skill-assessments";
import { Button, Card } from "../roleloop/ui";

function AssessmentTopicIcon({ kind, size = "md" }: { kind: AssessmentIconKind; size?: "md" | "lg" }) {
  const cls = size === "lg" ? "h-14 w-14" : "h-12 w-12";
  switch (kind) {
    case "ai":
      return (
        <svg viewBox="0 0 48 48" className={cls} aria-hidden="true">
          <rect width="48" height="48" rx="12" fill="#EEF2FF" />
          <path d="M16 26c-3 0-5-2.2-5-5s2-5 5-5c.8-3 3.5-5 6.8-5 3.6 0 6.5 2.5 7 5.8 2.5.4 4.2 2.4 4.2 4.8 0 2.7-2.2 4.4-5 4.4H16z" fill="#A5B4FC" stroke="#4F46E5" strokeWidth="1.8" />
          <rect x="20" y="17" width="8" height="7" rx="1.5" fill="#4F46E5" />
          <text x="24" y="22.5" textAnchor="middle" fontSize="6.5" fontWeight="900" fill="#FFFFFF" fontFamily="monospace">AI</text>
          <path d="M18 26v7M24 26v9M30 26v7" stroke="#4F46E5" strokeWidth="1.8" strokeLinecap="round" />
          <circle cx="18" cy="34" r="2" fill="#4F46E5" />
          <circle cx="24" cy="36" r="2" fill="#4F46E5" />
          <circle cx="30" cy="34" r="2" fill="#4F46E5" />
        </svg>
      );
    case "java":
      return (
        <svg viewBox="0 0 48 48" className={cls} aria-hidden="true">
          <rect width="48" height="48" rx="12" fill="#FFF7ED" />
          <rect x="9" y="12" width="26" height="18" rx="3" fill="#FFFFFF" stroke="#EA580C" strokeWidth="1.8" />
          <path d="M14 18h16M14 22h11" stroke="#EA580C" strokeWidth="1.8" strokeLinecap="round" />
          <rect x="28" y="22" width="10" height="14" rx="2" fill="#EA580C" />
          <text x="33" y="31" textAnchor="middle" fontSize="6" fontWeight="900" fill="#FFFFFF" fontFamily="monospace">JVM</text>
        </svg>
      );
    case "python":
      return (
        <svg viewBox="0 0 48 48" className={cls} aria-hidden="true">
          <rect width="48" height="48" rx="12" fill="#EFF6FF" />
          <path d="M24 10c-5.8 0-5.4 2.5-5.4 2.5v2.7h5.6v.9H16s-4.5-.5-4.5 5.9 3.9 5.9 3.9 5.9h2.3v-2.9s-.2-3.9 3.8-3.9h6.3s3.6 0 3.6-3.4v-4.2S31.9 10 24 10z" fill="#3776AB" />
          <path d="M24 38c5.8 0 5.4-2.5 5.4-2.5v-2.7h-5.6v-.9h8.2s4.5.5 4.5-5.9-3.9-5.9-3.9-5.9h-2.3v2.9s.2 3.9-3.8 3.9h-6.3s-3.6 0-3.6 3.4v4.2S16.1 38 24 38z" fill="#FFD43B" />
        </svg>
      );
    case "sql":
    case "db":
      return (
        <svg viewBox="0 0 48 48" className={cls} aria-hidden="true">
          <rect width="48" height="48" rx="12" fill="#F0FDFA" />
          <rect x="9" y="13" width="24" height="17" rx="3" fill="#FFFFFF" stroke="#0F766E" strokeWidth="1.8" />
          <text x="21" y="24" textAnchor="middle" fontSize="8.5" fontWeight="900" fill="#0F766E" fontFamily="monospace">SQL</text>
          <ellipse cx="34" cy="28" rx="5.5" ry="2.2" fill="#0F766E" />
          <path d="M28.5 28v7c0 1.2 2.5 2.2 5.5 2.2s5.5-1 5.5-2.2v-7" fill="#14B8A6" stroke="#0F766E" strokeWidth="1.4" />
        </svg>
      );
    case "dsa":
    case "js":
    case "cs":
      return (
        <svg viewBox="0 0 48 48" className={cls} aria-hidden="true">
          <rect width="48" height="48" rx="12" fill="#EEF2FF" />
          <circle cx="24" cy="14" r="4" fill="#4F46E5" />
          <circle cx="14" cy="32" r="4" fill="#6366F1" />
          <circle cx="34" cy="32" r="4" fill="#6366F1" />
          <path d="M22 17.5 16 28.5M26 17.5 32 28.5M18 32h12" stroke="#4F46E5" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
  }
}

export function SkillAssessmentsView({
  solvedCountByLang,
  onStartAssessment,
}: {
  solvedCountByLang: { python: number; java: number; sql: number };
  onStartAssessment: (spec: SkillAssessmentSpec) => void;
}) {
  const [selected, setSelected] = useState<SkillAssessmentSpec | null>(null);

  if (selected) {
    const solvedInLang = solvedCountByLang[selected.targetLang] ?? 0;
    const languageReady = solvedInLang >= 3;

    return (
      <div className="space-y-5">
        {/* Crisp Royal Indigo Assessment Banner (Screenshot 5) */}
        <div className="rounded-[14px] bg-[#2563EB] text-white px-5 py-6 sm:px-7 sm:py-8 shadow-[var(--sh)]">
          <button
            type="button"
            onClick={() => setSelected(null)}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-white/85 hover:text-white mb-4 cursor-pointer"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            All Assessments
          </button>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1.5 max-w-2xl">
              <p className="font-mono text-[10.5px] font-bold uppercase tracking-widest text-white/80">
                Assessments
              </p>
              <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
                {selected.title}
              </h2>
              <p className="text-xs sm:text-sm text-white/90 leading-relaxed">
                {selected.subtitle}
              </p>
            </div>
            <div className="shrink-0">
              <AssessmentTopicIcon kind={selected.icon} size="lg" />
            </div>
          </div>
        </div>

        {/* 2-Column Body: Overview + Topics Covered + Prep Courses | Sticky Take Assessment Card */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-8 space-y-6">
            <section className="space-y-2">
              <h3 className="text-base font-extrabold text-[var(--ink)]">Assessment Overview</h3>
              <p className="text-xs sm:text-sm text-[var(--ink-2)] leading-relaxed">
                {selected.overview}
              </p>
            </section>

            <section className="space-y-2.5">
              <h3 className="text-base font-extrabold text-[var(--ink)]">Topics Covered</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {selected.topicsCovered.map((topic) => (
                  <div
                    key={topic}
                    className="flex items-center gap-2 text-xs font-semibold text-[var(--ink-2)]"
                  >
                    <Check className="h-3.5 w-3.5 text-[var(--accent)] shrink-0" />
                    <span>{topic}</span>
                  </div>
                ))}
              </div>
            </section>

            <section className="space-y-2.5">
              <h3 className="text-base font-extrabold text-[var(--ink)]">
                Prepare for this Assessment
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {selected.prepCourses.map((course) => (
                  <Card
                    key={course.title}
                    className="p-4 bg-[var(--surface)] flex flex-col justify-between gap-3"
                  >
                    <div className="space-y-1">
                      <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[var(--ink-3)]">
                        Course · {course.level}
                      </span>
                      <p className="text-sm font-extrabold text-[var(--ink)]">{course.title}</p>
                    </div>
                    <div className="flex justify-end">
                      <Link
                        href={course.href}
                        className="btn press !h-8 text-xs inline-flex items-center gap-1"
                      >
                        Get Started
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                    </div>
                  </Card>
                ))}
              </div>
            </section>
          </div>

          {/* Right Action & Badge Card */}
          <Card className="lg:col-span-4 p-5 bg-[var(--surface)] flex flex-col items-center text-center space-y-4">
            <Button
              type="button"
              variant="primary"
              onClick={() => onStartAssessment(selected)}
              className="w-full justify-center"
            >
              Take Assessment
            </Button>

            <div className="space-y-1.5 text-xs text-[var(--ink-2)]">
              <p className="inline-flex items-center gap-1.5 font-semibold">
                <Clock className="h-3.5 w-3.5 text-[var(--ink-3)]" />
                {selected.durationMinutes} minutes
              </p>
              <p className="flex items-center justify-center gap-1.5 font-semibold">
                <RefreshCw className="h-3.5 w-3.5 text-[var(--ink-3)]" />
                {selected.maxAttempts} attempts
              </p>
            </div>

            {/* Skill Badge Seal */}
            <div
              className={`h-28 w-28 rounded-full border-4 flex flex-col items-center justify-center gap-1 px-2 ${
                languageReady
                  ? "border-[#4F46E5] bg-[#4F46E5]/10 text-[#4F46E5]"
                  : "border-[var(--line-mid)] bg-[var(--paper-2)] text-[var(--ink-3)]"
              }`}
            >
              {languageReady ? (
                <>
                  <ShieldCheck className="h-6 w-6" />
                  <span className="font-mono text-[9.5px] font-black uppercase tracking-wider leading-tight text-center">
                    Language Ready
                  </span>
                </>
              ) : (
                <>
                  <Lock className="h-5 w-5" />
                  <span className="font-mono text-[10px] font-black uppercase tracking-wider">
                    Locked
                  </span>
                </>
              )}
            </div>
            <p className="text-[11px] text-[var(--ink-3)] leading-snug">
              {languageReady
                ? `${solvedInLang}+ ${selected.targetLang.toUpperCase()} solves completed — take the timed assessment to verify mastery.`
                : `Complete at least 3 ${selected.targetLang.toUpperCase()} solves to reach Language Ready, then take the timed assessment to verify mastery.`}
            </p>
          </Card>
        </div>
      </div>
    );
  }

  // Screenshot 3: Clean 2-Column Skill Assessments Grid
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
      {SKILL_ASSESSMENTS.map((spec) => (
        <Card
          key={spec.id}
          className="p-4 sm:p-5 bg-[var(--surface)] hover:border-[var(--accent)] transition-colors flex items-center gap-4"
        >
          <div className="shrink-0">
            <AssessmentTopicIcon kind={spec.icon} />
          </div>
          <div className="min-w-0 flex-1 space-y-2.5">
            <div className="space-y-0.5">
              <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-[var(--ink-3)]">
                Assessment
              </p>
              <h3 className="text-sm sm:text-[15px] font-extrabold text-[var(--ink)] leading-snug">
                {spec.title}
              </h3>
            </div>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setSelected(spec)}
                className="inline-flex items-center gap-1.5 rounded-[8px] border border-[var(--line-mid)] bg-[var(--surface)] hover:border-[var(--accent)] hover:text-[var(--accent)] px-3 py-1.5 text-xs font-bold text-[var(--ink)] transition-colors cursor-pointer"
              >
                Preview
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </Card>
      ))}
    </div>
  );
}
