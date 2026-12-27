import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { Award, Code2, Layers, ShieldCheck, Sparkles, Users } from "lucide-react";
import { PublicPageChrome } from "../../components/landing/PublicPageChrome";
import { HairlineFigure } from "../../components/ui/HairlineFigure";

export const metadata: Metadata = {
  title: "About RoleLoop — Learn by Shipping Inside a Real Team",
  description:
    "Why RoleLoop exists: replacing passive coding videos with a 14-role engineering team simulator, visual algorithms, and verified proof of work.",
};

const METRICS = [
  { value: "125", label: "Real-World Projects", note: "100 Core + 25 Live AI Labs" },
  { value: "14", label: "Engineering Team Roles", note: "BA, Design, Dev, QA & Ops" },
  { value: "582", label: "Visual Learning Lessons", note: "18 Interactive Tech Tracks (incl. Core CS)" },
  { value: "400", label: "Coding Arena & Timed Exams", note: "360 Coding Qs + 40 Auto-Graded Exams" },
];

const PILLARS = [
  {
    icon: Layers,
    color: "bg-[var(--yellow)]",
    title: "Cross-Functional Reality",
    desc: "Real software fails between handoffs—misread specs, unguarded API inputs, missing SQL locks, or untested edge cases. Students rotate across all 14 software team roles instead of coding in isolation.",
  },
  {
    icon: Code2,
    color: "bg-[var(--cyan)]",
    title: "Visual & Hands-On Mastery",
    desc: "Every concept from Java memory models and SQL joins to distributed rate limiters is taught visually step-by-step and immediately tested inside browser consoles and Company Tools Lab.",
  },
  {
    icon: Award,
    color: "bg-[var(--mint)]",
    title: "Verified Proof Over Certificates",
    desc: "Passive completion badges carry zero hiring trust. RoleLoop measures code boundary guards, peer standups, PR reviews, and real test runs to generate ATS-ready evidence.",
  },
];

export default function AboutPage() {
  return (
    <PublicPageChrome activePath="/about">
      <div className="mx-auto max-w-[1120px] px-4 sm:px-6 py-10 sm:py-14 space-y-10">
        {/* Hero */}
        <section className="rounded-[var(--r-lg)] border-2 border-[var(--ink)] bg-[var(--canvas)] p-6 sm:p-10 shadow-[var(--sh-lg)] flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-5 min-w-0 flex-1">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--line-mid)] bg-[var(--paper-2)] px-3 py-1 font-mono text-[10px] font-extrabold uppercase tracking-wider text-[var(--ink)]">
              <Sparkles className="h-3.5 w-3.5" />
              About RoleLoop
            </span>
            <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-[var(--ink)] leading-[1.08] max-w-4xl">
              Stop studying software like a spectator. Start shipping like an engineering squad.
            </h1>
            <p className="text-sm sm:text-base font-medium text-[var(--ink-2)] leading-relaxed max-w-3xl">
              Millions of students graduate knowing syntax, yet freeze on Day 1 at their
              first engineering job—because college syllabi rarely teach ticket triage, pull-request reviews,
              database concurrency bugs, QA edge testing, or production deployments. RoleLoop (roleloop.in)
              exists to close that exact gap.
            </p>
          </div>
          <HairlineFigure
            name="terrain"
            size="md"
            label="Isometric engineering terrain representing career growth"
            className="hidden md:block !mx-0 shrink-0"
          />
        </section>

        {/* Metrics Strip */}
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {METRICS.map((m) => (
            <div
              key={m.label}
              className="rounded-[var(--r-lg)] border-2 border-[var(--ink)] bg-[var(--canvas)] p-5 shadow-[var(--sh-sm)]"
            >
              <p className="text-3xl sm:text-4xl font-extrabold text-[var(--ink)] font-mono">
                {m.value}
              </p>
              <p className="text-xs sm:text-sm font-extrabold text-[var(--ink)] mt-1">{m.label}</p>
              <p className="text-[11px] font-medium text-[var(--ink-2)] mt-0.5">{m.note}</p>
            </div>
          ))}
        </section>

        {/* Three Architectural Pillars */}
        <section className="space-y-4">
          <h2 className="text-2xl font-extrabold tracking-tight text-[var(--ink)]">
            How RoleLoop Prepares Engineers Differently
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {PILLARS.map((pillar) => {
              const Icon = pillar.icon;
              return (
                <div
                  key={pillar.title}
                  className="rounded-[var(--r-lg)] border-2 border-[var(--ink)] bg-[var(--canvas)] p-6 shadow-[var(--sh-sm)] space-y-3"
                >
                  <span
                    className={`inline-flex h-10 w-10 items-center justify-center rounded-[var(--r)] border-2 border-[var(--ink)] ${pillar.color}`}
                  >
                    <Icon className="h-5 w-5 text-[var(--ink)]" />
                  </span>
                  <h3 className="text-lg font-extrabold text-[var(--ink)]">{pillar.title}</h3>
                  <p className="text-xs sm:text-sm font-medium text-[var(--ink-2)] leading-relaxed">
                    {pillar.desc}
                  </p>
                </div>
              );
            })}
          </div>
        </section>

        {/* Built for Students, Campuses & Recruiters */}
        <section className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="rounded-[var(--r-lg)] border-2 border-[var(--ink)] bg-[var(--paper-2)] p-6 space-y-3">
            <div className="flex items-center gap-2 font-extrabold text-sm text-[var(--ink)]">
              <Users className="h-4 w-4 text-[var(--accent)]" />
              For Independent Learners &amp; Placement Prep
            </div>
            <p className="text-xs sm:text-sm font-medium text-[var(--ink-2)] leading-relaxed">
              Start with our 5-Day Free Trial on Project 1 + Browser IDE, or unlock the full 125-project
              curriculum, Visual Learning Studio, Company Tools Lab, and verified ATS portfolio on RoleLoop Pro.
            </p>
          </div>
          <div className="rounded-[var(--r-lg)] border-2 border-[var(--ink)] bg-[var(--paper-2)] p-6 space-y-3">
            <div className="flex items-center gap-2 font-extrabold text-sm text-[var(--ink)]">
              <ShieldCheck className="h-4 w-4 text-[var(--success)]" />
              For Universities &amp; Hiring Partners
            </div>
            <p className="text-xs sm:text-sm font-medium text-[var(--ink-2)] leading-relaxed">
              Campus coordinators onboard entire cohorts with verified anti-cheat telemetry, live readiness
              boards, and downloadable JD-matched shortlists backed by inspected PRs rather than resumes alone.
            </p>
          </div>
        </section>

        {/* CTA Banner */}
        <section className="rounded-[var(--r-lg)] border-2 border-[var(--ink)] border-l-4 border-l-[var(--accent)] bg-[var(--surface)] p-6 sm:p-8 shadow-[var(--sh)] flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-xl sm:text-2xl font-extrabold text-[var(--ink)]">
              Ready to step inside your first sprint team?
            </h2>
            <p className="text-xs sm:text-sm font-semibold text-[var(--ink-2)]">
              Inspect a live verified student portfolio or compare plans directly.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <Link
              href="/portfolio/priya_strict"
              className="btn press text-xs font-extrabold no-underline bg-white text-[#181816]"
            >
              Inspect Sample Portfolio
            </Link>
            <Link
              href="/pricing"
              className="btn btn-primary press text-xs font-extrabold no-underline"
            >
              Explore Plans &rarr;
            </Link>
          </div>
        </section>
      </div>
    </PublicPageChrome>
  );
}
