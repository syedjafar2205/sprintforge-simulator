import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, CheckCircle2, Cpu, Layers, Lock } from "lucide-react";
import { PublicPageChrome } from "../../components/landing/PublicPageChrome";
import { HairlineFigure } from "../../components/ui/HairlineFigure";
import { ProjectProductLogo } from "../../components/roleloop/ProjectProductLogo";
import { getDetailedProjectSpec } from "../../domain/projects-100";

export const metadata: Metadata = {
  title: "125 Real-World Software & AI Engineering Projects | RoleLoop",
  description:
    "Explore 100 full-stack real-world company projects plus 25 real-time AI Live Labs (RAG, Prompt Security, DPDP Privacy, Tool Calling, Agentic AI). Start Project #1 free.",
  alternates: { canonical: "https://www.roleloop.in/projects" },
};

export default function PublicProjectsCatalogPage() {
  const allProjects = Array.from({ length: 125 }, (_, idx) =>
    getDetailedProjectSpec(idx + 1)
  );
  const aiLabs = allProjects.slice(100);
  const starterAndCore = allProjects.slice(0, 30);

  return (
    <PublicPageChrome activePath="/projects">
      <div className="mx-auto max-w-[1120px] px-4 sm:px-6 py-10 sm:py-14 space-y-8">
        <section className="rounded-[var(--r-lg)] border-2 border-[var(--ink)] bg-[var(--canvas)] p-6 sm:p-10 shadow-[var(--sh-lg)] flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-4 min-w-0 flex-1">
            <span className="inline-flex items-center gap-1.5 rounded-full border-2 border-[var(--ink)] bg-[var(--yellow)] px-3 py-1 font-mono text-[10px] font-extrabold uppercase text-[#111]">
              <Layers className="h-3.5 w-3.5" />
              100 Core Projects + 25 AI Live Labs
            </span>
            <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-[var(--ink)] leading-[1.08]">
              Build Real Production Fixes Across 14 Team Roles — Zero Toy Clones.
            </h1>
            <p className="text-sm sm:text-base font-medium text-[var(--ink-2)] leading-relaxed max-w-3xl">
              Every RoleLoop project mirrors a genuine engineering problem: flash-sale overbooking,
              UPI double-debit ledgers, grounded RAG citations, prompt firewalls, and canary
              rollbacks. Start <strong>Project #1 free</strong>, or unlock all 125 with Pro.
            </p>
            <div className="flex flex-wrap gap-3 pt-1">
              <Link
                href="/?login=required"
                className="btn btn-primary press !h-11 px-5 text-sm font-extrabold inline-flex items-center gap-2 no-underline"
              >
                Start Project #1 Free
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/ai-projects"
                className="btn press !h-11 px-5 text-sm font-extrabold inline-flex items-center gap-2 no-underline bg-[var(--surface)]"
              >
                <Cpu className="h-4 w-4" />
                See 25 AI Live Labs (#101–#125)
              </Link>
            </div>
          </div>
          <HairlineFigure
            name="stack"
            size="md"
            label="Stacked layers of real-world engineering projects"
            className="hidden md:block !mx-0 shrink-0"
          />
        </section>

        {/* Highlighted AI Live Labs Strip */}
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-xl sm:text-2xl font-extrabold text-[var(--ink)]">
              Featured: 25 Real-Time Zero-Cost AI Live Labs (#101–#125)
            </h2>
            <Link href="/ai-projects" className="text-xs font-extrabold underline text-[var(--ink)]">
              Full AI Labs Breakdown →
            </Link>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {aiLabs.map((proj) => (
              <div
                key={proj.projectNumber}
                className="rounded-[var(--r-lg)] border-2 border-[var(--ink)] bg-[var(--canvas)] p-5 shadow-[var(--sh-sm)] space-y-2.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="rounded border border-[var(--ink)] bg-[var(--blue)]/15 px-2 py-0.5 font-mono text-[10px] font-extrabold text-[var(--ink)]">
                    Project #{proj.projectNumber} · {proj.domain}
                  </span>
                  <span className="inline-flex items-center gap-1 rounded border border-[var(--ink)] bg-[var(--yellow)] px-2 py-0.5 font-mono text-[10px] font-extrabold text-[#111]">
                    <Lock className="h-3 w-3" /> Pro ₹199/mo
                  </span>
                </div>
                <div className="flex items-start gap-3">
                  <ProjectProductLogo
                    projectNumber={proj.projectNumber}
                    name={proj.name}
                    domain={proj.domain}
                    size="md"
                    showMonogram={false}
                  />
                  <h3 className="text-base font-extrabold text-[var(--ink)] leading-snug pt-0.5">
                    {proj.name}
                  </h3>
                </div>
                <p className="text-xs font-medium text-[var(--ink-2)] leading-relaxed">
                  {proj.realWorldScenario}
                </p>
                <p className="text-[11px] font-mono font-bold text-[var(--ink-3)]">
                  Deliverable: {proj.keyDeliverable}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* First 30 Foundation & Applied Core Projects Preview */}
        <section className="space-y-4">
          <h2 className="text-xl sm:text-2xl font-extrabold text-[var(--ink)]">
            Core Engineering Curriculum Preview (Projects #1–#30 of 100)
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {starterAndCore.map((proj) => {
              const isFree = proj.projectNumber === 1;
              return (
                <div
                  key={proj.projectNumber}
                  className="rounded-[var(--r-lg)] border-2 border-[var(--ink)] bg-[var(--canvas)] p-4 shadow-[var(--sh-sm)] space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[10px] font-extrabold text-[var(--ink-3)]">
                      #{proj.projectNumber} · {proj.domain}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 rounded border border-[var(--ink)] px-1.5 py-0.5 font-mono text-[9.5px] font-extrabold ${
                        isFree ? "bg-[var(--acid)] text-[#111]" : "bg-[var(--paper-2)] text-[var(--ink)]"
                      }`}
                    >
                      {isFree ? (
                        <>
                          <CheckCircle2 className="h-2.5 w-2.5" /> Free Starter
                        </>
                      ) : (
                        <>
                          <Lock className="h-2.5 w-2.5" /> Pro
                        </>
                      )}
                    </span>
                  </div>
                  <div className="flex items-start gap-2.5">
                    <ProjectProductLogo
                      projectNumber={proj.projectNumber}
                      name={proj.name}
                      domain={proj.domain}
                      size="sm"
                      showMonogram={false}
                    />
                    <h3 className="text-sm font-extrabold text-[var(--ink)] leading-snug">
                      {proj.name}
                    </h3>
                  </div>
                  <p className="text-xs font-medium text-[var(--ink-2)] leading-relaxed line-clamp-3">
                    {proj.realWorldScenario}
                  </p>
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </PublicPageChrome>
  );
}
