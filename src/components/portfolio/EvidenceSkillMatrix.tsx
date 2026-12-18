import React from "react";
import Link from "next/link";
import { ArrowRight, CheckCircle2, Circle, Clock3, ShieldCheck } from "lucide-react";
import type { EvidenceSkillMatrixResult, SkillVerificationLevel } from "../../domain/skill-matrix";

const LEVEL_STYLES: Record<
  SkillVerificationLevel,
  { badge: string; label: string; border: string }
> = {
  verified: {
    badge: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30",
    label: "Verified",
    border: "border-emerald-500/30",
  },
  practicing: {
    badge: "bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30",
    label: "Practicing",
    border: "border-amber-500/25",
  },
  not_started: {
    badge: "bg-[var(--paper-2)] text-[var(--ink-3)] border-[var(--line-mid)]",
    label: "Not Started",
    border: "border-[var(--line-soft)]",
  },
};

export function EvidenceSkillMatrix({
  matrix,
}: {
  matrix: EvidenceSkillMatrixResult;
}) {
  return (
    <section
      aria-label="Evidence-Backed Skill Matrix"
      className="rounded-2xl border border-[var(--line-mid)] bg-[var(--surface)] p-4 sm:p-5 shadow-[var(--sh-sm)] space-y-4"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="space-y-0.5 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#4F46E5]/10 border border-[#4F46E5]/25 px-2.5 py-0.5 font-mono text-[10px] font-extrabold uppercase tracking-wider text-[#4F46E5] dark:text-[#A5B4FC]">
              <ShieldCheck className="h-3 w-3" />
              Evidence-Backed Skill Matrix
            </span>
            <span className="font-mono text-[11px] font-bold text-[var(--ink-2)] tabular-nums">
              {matrix.verifiedCount}/8 Verified · {matrix.practicingCount} In Progress
            </span>
          </div>
          <p className="text-xs text-[var(--ink-2)]">
            Every skill status is computed strictly from passed code checks, sprint deliverables, lessons, and timed assessments — never self-claimed.
          </p>
        </div>

        <Link
          href={matrix.nextRecommendedSkill.practiceHref}
          className="inline-flex items-center justify-center gap-1.5 h-9 px-3.5 rounded-xl bg-[#4F46E5] hover:bg-[#4338CA] text-white text-xs font-extrabold no-underline shrink-0 transition-colors"
        >
          <span>Next Focus: {matrix.nextRecommendedSkill.label}</span>
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
        {matrix.skills.map((skill) => {
          const style = LEVEL_STYLES[skill.level];
          return (
            <div
              key={skill.id}
              className={`rounded-xl border ${style.border} bg-[var(--paper)] p-3 flex flex-col justify-between gap-2 min-w-0`}
            >
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-xs font-extrabold text-[var(--ink)] truncate">
                    {skill.label}
                  </h3>
                  <span
                    className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-mono text-[9.5px] font-extrabold shrink-0 ${style.badge}`}
                  >
                    {skill.level === "verified" ? (
                      <CheckCircle2 className="h-2.5 w-2.5" />
                    ) : skill.level === "practicing" ? (
                      <Clock3 className="h-2.5 w-2.5" />
                    ) : (
                      <Circle className="h-2.5 w-2.5" />
                    )}
                    {style.label}
                  </span>
                </div>
                <p className="text-[11px] text-[var(--ink-2)] leading-relaxed break-words">
                  {skill.evidenceSummary}
                </p>
              </div>

              <Link
                href={skill.practiceHref}
                className="inline-flex items-center gap-1 text-[11px] font-bold text-[#4F46E5] dark:text-[#A5B4FC] hover:underline no-underline pt-1"
              >
                {skill.practiceLabel}
                <ArrowRight className="h-3 w-3" />
              </Link>
            </div>
          );
        })}
      </div>
    </section>
  );
}
