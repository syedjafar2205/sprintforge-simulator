import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, BookOpen, CheckCircle2, Lock, Sparkles } from "lucide-react";
import { PublicPageChrome } from "../../components/landing/PublicPageChrome";
import { HairlineFigure } from "../../components/ui/HairlineFigure";
import {
  TOTAL_VISUAL_LESSONS,
  VISUAL_TRACK_CATALOG,
} from "../../domain/visual-syllabus/catalog";

export const metadata: Metadata = {
  title: `Visual Engineering Courses — ${TOTAL_VISUAL_LESSONS} Animated Lessons | RoleLoop`,
  description:
    "Browse all 18 RoleLoop interactive visual courses across SQL, Java DSA, Python, System Design, Backend APIs, React, DevOps, Cloud, Data Engineering, Cybersecurity, PM, SDLC/ADLC, Core CS, Machine Learning & LLMs/RAG.",
  alternates: { canonical: "https://www.roleloop.in/tracks" },
};

export default function PublicTracksHubPage() {
  return (
    <PublicPageChrome activePath="/tracks">
      <div className="mx-auto max-w-[1120px] px-4 sm:px-6 py-10 sm:py-14 space-y-8">
        <section className="rounded-[var(--r-lg)] border-2 border-[var(--ink)] bg-[var(--canvas)] p-6 sm:p-10 shadow-[var(--sh-lg)] flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-4 min-w-0 flex-1">
            <span className="inline-flex items-center gap-1.5 rounded-full border-2 border-[var(--ink)] bg-[var(--yellow)] px-3 py-1 font-mono text-[10px] font-extrabold uppercase tracking-wider text-[var(--ink)]">
              <BookOpen className="h-3.5 w-3.5" />
              18 Visual Courses · {TOTAL_VISUAL_LESSONS} Lessons
            </span>
            <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-[var(--ink)] leading-[1.08]">
              Learn Coding, SQL, DSA &amp; System Design Visually — Zero Passive Videos.
            </h1>
            <p className="text-sm sm:text-base font-medium text-[var(--ink-2)] leading-relaxed max-w-3xl">
              Explore the full syllabus for every RoleLoop interactive track below. Track 1
              (<strong>SQL &amp; Databases · 57 lessons</strong>) is free after creating an account;
              Tracks 2–18 unlock with RoleLoop Pro (₹199/mo).
            </p>
            <div className="flex flex-wrap gap-3 pt-1">
              <Link
                href="/?login=required"
                className="btn btn-primary press !h-11 px-5 text-sm font-extrabold inline-flex items-center gap-2 no-underline"
              >
                Start Free Account (Unlock SQL Track)
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/ai-projects"
                className="btn press !h-11 px-5 text-sm font-extrabold inline-flex items-center gap-2 no-underline bg-[var(--surface)]"
              >
                Explore 25 AI Live Labs →
              </Link>
            </div>
          </div>
          <HairlineFigure
            name="branches"
            size="md"
            label="18 interactive engineering learning tracks branching outward"
            className="mx-auto md:!mx-0 !w-[190px] sm:!w-[240px] md:!w-[260px] shrink-0"
          />
        </section>

        <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {VISUAL_TRACK_CATALOG.map((track) => {
            const isFree = track.id === "sql";
            return (
              <Link
                key={track.id}
                href={`/tracks/${track.id}`}
                className="group rounded-[var(--r-lg)] border-2 border-[var(--ink)] bg-[var(--canvas)] p-5 shadow-[var(--sh-sm)] hover:-translate-y-0.5 hover:shadow-[var(--sh)] transition-[transform,box-shadow] no-underline flex flex-col justify-between gap-4"
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded border border-[var(--ink)] bg-[var(--paper-2)] px-2 py-0.5 font-mono text-[10px] font-extrabold text-[var(--ink)]">
                      {track.moduleCount} Modules · {track.lessonCount} Lessons
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 rounded px-2 py-0.5 font-mono text-[10px] font-extrabold border border-[var(--ink)] ${
                        isFree ? "bg-[var(--acid)] text-[#111]" : "bg-[var(--yellow)] text-[#111]"
                      }`}
                    >
                      {isFree ? (
                        <>
                          <CheckCircle2 className="h-3 w-3" /> Free Track 1
                        </>
                      ) : (
                        <>
                          <Lock className="h-3 w-3" /> Pro ₹199/mo
                        </>
                      )}
                    </span>
                  </div>
                  <h2 className="text-lg font-extrabold text-[var(--ink)] group-hover:underline">
                    {track.name}
                  </h2>
                  <p className="text-xs font-medium text-[var(--ink-2)] leading-relaxed">
                    {track.tagline}
                  </p>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-[var(--line-soft)] text-xs font-extrabold text-[var(--ink)]">
                  <span>View Full {track.lessonCount}-Lesson Syllabus</span>
                  <ArrowRight className="h-4 w-4 group-hover:translate-x-0.5 transition-transform" />
                </div>
              </Link>
            );
          })}
        </section>

        <section className="rounded-[var(--r-lg)] border-2 border-[var(--ink)] bg-[var(--paper-2)] p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <p className="inline-flex items-center gap-1.5 font-mono text-[11px] font-extrabold text-[var(--ink)]">
              <Sparkles className="h-3.5 w-3.5" /> Preparing for Campus Placements?
            </p>
            <p className="text-sm font-bold text-[var(--ink-2)]">
              Also check out our 10 MNC Placement Qualifier Mock Tests (300 Qs) and 125 Real-World Projects.
            </p>
          </div>
          <div className="flex flex-wrap gap-2 shrink-0">
            <Link href="/mock-tests" className="btn press !h-10 px-4 text-xs font-extrabold no-underline bg-[var(--surface)]">
              Mock Tests (300 Qs)
            </Link>
            <Link href="/projects" className="btn btn-primary press !h-10 px-4 text-xs font-extrabold no-underline">
              125 Projects →
            </Link>
          </div>
        </section>
      </div>
    </PublicPageChrome>
  );
}
