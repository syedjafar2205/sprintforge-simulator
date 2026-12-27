import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Cpu, Lock, ShieldCheck } from "lucide-react";
import { PublicPageChrome } from "../../components/landing/PublicPageChrome";
import { HairlineFigure } from "../../components/ui/HairlineFigure";
import { ProjectProductLogo } from "../../components/roleloop/ProjectProductLogo";
import { AI_LIVE_LAB_SPECS } from "../../domain/ai-live-labs";
import { getDetailedProjectSpec } from "../../domain/projects-100";

export const metadata: Metadata = {
  title: "25 Real-Time AI Engineering Projects (RAG, Firewall, Evals) | RoleLoop",
  description:
    "Build 25 real-world 2026 AI engineering projects directly in your browser: Hybrid RAG Search, Prompt Injection Firewall, DPDP Privacy Proxy, Agentic Workflows, Guardrails & Evals.",
  alternates: { canonical: "https://www.roleloop.in/ai-projects" },
};

export default function PublicAiProjectsPage() {
  const labs = Object.values(AI_LIVE_LAB_SPECS).map((lab) => ({
    lab,
    spec: getDetailedProjectSpec(lab.projectNumber),
  }));

  return (
    <PublicPageChrome activePath="/ai-projects">
      <div className="mx-auto max-w-[1120px] px-4 sm:px-6 py-10 sm:py-14 space-y-8">
        <section className="rounded-[var(--r-lg)] border-2 border-[var(--ink)] bg-[var(--canvas)] p-6 sm:p-10 shadow-[var(--sh-lg)] flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-4 min-w-0 flex-1">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--line-mid)] bg-[var(--paper-2)] px-3 py-1 font-mono text-[10px] font-extrabold uppercase text-[var(--ink)]">
              <Cpu className="h-3.5 w-3.5" />
              Projects #101–#125 · Real-Time In-Browser AI Labs
            </span>
            <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-[var(--ink)] leading-[1.08]">
              25 Real-World AI Engineering Labs Built for 2026 Tech Interviews.
            </h1>
            <p className="text-sm sm:text-base font-medium text-[var(--ink-2)] leading-relaxed max-w-3xl">
              Stop building basic AI wrappers. Ship production AI safety, retrieval, privacy,
              cost control, and automated eval pipelines inside RoleLoop&apos;s interactive
              browser workbench with Python &amp; TypeScript starters.
            </p>
            <div className="flex flex-wrap gap-3 pt-1">
              <Link
                href="/pricing?upgrade=pro"
                className="btn btn-primary press !h-11 px-5 text-sm font-extrabold inline-flex items-center gap-2 no-underline"
              >
                <Lock className="h-4 w-4" />
                Unlock All 25 AI Live Labs (Pro ₹199/mo) →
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
            name="hub"
            size="md"
            label="Connected AI engineering labs and evaluation hub"
            className="hidden md:block !mx-0 shrink-0"
          />
        </section>

        <section className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {labs.map(({ lab, spec }) => (
            <div
              key={lab.projectNumber}
              className="rounded-[var(--r-lg)] border-2 border-[var(--ink)] bg-[var(--canvas)] p-6 shadow-[var(--sh-sm)] space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="rounded border border-[var(--line-mid)] bg-[var(--paper-2)] px-2.5 py-0.5 font-mono text-[10px] font-extrabold text-[var(--ink)]">
                  {lab.code} · Project #{lab.projectNumber}
                </span>
                <span className="inline-flex items-center gap-1 rounded border border-[var(--ink)] bg-[var(--paper-2)] px-2 py-0.5 font-mono text-[10px] font-extrabold text-[var(--ink)]">
                  <ShieldCheck className="h-3 w-3" /> Real-Time Sandbox · Pro
                </span>
              </div>
              <div className="flex items-start gap-3">
                <ProjectProductLogo
                  projectNumber={lab.projectNumber}
                  name={spec.name}
                  domain={spec.domain}
                  size="md"
                  showMonogram={false}
                />
                <h2 className="text-lg font-extrabold text-[var(--ink)] leading-snug pt-0.5">
                  {spec.name}
                </h2>
              </div>
              <p className="text-xs font-medium text-[var(--ink-2)] leading-relaxed">
                {lab.realTimeDescription}
              </p>
              <div className="rounded-[var(--r-sm)] border border-[var(--line-mid)] bg-[var(--paper-2)] p-3 space-y-1">
                <p className="font-mono text-[10px] font-extrabold uppercase tracking-wider text-[var(--ink-3)]">
                  Live Test Scenarios Included
                </p>
                <p className="text-xs font-bold text-[var(--ink)]">
                  {lab.presets.map((p) => p.label).join(" · ")}
                </p>
              </div>
              <div className="flex flex-wrap gap-1.5 pt-1">
                {spec.techStack.map((tag) => (
                  <span
                    key={tag}
                    className="rounded border border-[var(--line-mid)] bg-[var(--surface)] px-2 py-0.5 font-mono text-[10px] font-bold text-[var(--ink-2)]"
                  >
                    {tag}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </section>
      </div>
    </PublicPageChrome>
  );
}
