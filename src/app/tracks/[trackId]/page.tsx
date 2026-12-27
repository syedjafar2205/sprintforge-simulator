import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowRight, BookOpen, CheckCircle2, Lock } from "lucide-react";
import { PublicPageChrome } from "../../../components/landing/PublicPageChrome";
import { HairlineFigure } from "../../../components/ui/HairlineFigure";
import { CoreCsRapidFireQuiz } from "../../../components/learn/CoreCsRapidFireQuiz";
import {
  VISUAL_TRACK_CATALOG,
  loadVisualTrack,
} from "../../../domain/visual-syllabus/catalog";
import type { VisualTrackId } from "../../../domain/visual-syllabus/types";

export function generateStaticParams(): Array<{ trackId: string }> {
  return VISUAL_TRACK_CATALOG.map((t) => ({ trackId: t.id }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ trackId: string }>;
}): Promise<Metadata> {
  const { trackId } = await params;
  const meta = VISUAL_TRACK_CATALOG.find((t) => t.id === trackId);
  if (!meta) {
    return {
      title: "Track Not Found | RoleLoop",
      description: "The requested visual learning track could not be found. Browse all 18 interactive RoleLoop courses.",
    };
  }
  return {
    title: `${meta.name} Visual Course (${meta.lessonCount} Lessons) | RoleLoop`,
    description: `${meta.tagline}. Step-by-step interactive syllabus covering ${meta.moduleCount} modules and ${meta.lessonCount} visual lessons on RoleLoop.`,
    alternates: { canonical: `https://www.roleloop.in/tracks/${meta.id}` },
  };
}

export default async function PublicTrackDetailPage({
  params,
}: {
  params: Promise<{ trackId: string }>;
}) {
  const { trackId } = await params;
  const meta = VISUAL_TRACK_CATALOG.find((t) => t.id === trackId);
  if (!meta) {
    notFound();
  }

  const track = await loadVisualTrack(meta.id as VisualTrackId);
  const firstLesson = track.modules[0]?.lessons[0];
  const lessonOneTeaser = firstLesson?.steps?.[0]?.explanation ?? meta.tagline;
  const isFree = meta.id === "sql";

  const courseJsonLd = {
    "@context": "https://schema.org",
    "@type": "Course",
    name: `${meta.name} Visual Course`,
    description: meta.tagline,
    provider: {
      "@type": "Organization",
      name: "RoleLoop",
      sameAs: "https://www.roleloop.in",
    },
  };

  return (
    <PublicPageChrome activePath="/tracks">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(courseJsonLd).replace(/</g, "\\u003c"),
        }}
      />
      <div className="mx-auto max-w-[1120px] px-4 sm:px-6 py-10 sm:py-14 space-y-8">
        <div>
          <Link
            href="/tracks"
            className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[var(--ink-2)] hover:text-[var(--ink)] no-underline"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            All {VISUAL_TRACK_CATALOG.length} Visual Courses
          </Link>
        </div>

        <section className="rounded-[var(--r-lg)] border-2 border-[var(--ink)] bg-[var(--canvas)] p-6 sm:p-10 shadow-[var(--sh-lg)] space-y-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="space-y-3 min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full border-2 border-[var(--ink)] bg-[var(--yellow)] px-3 py-1 font-mono text-[10px] font-extrabold uppercase text-[#111]">
                  <BookOpen className="h-3.5 w-3.5" />
                  {meta.moduleCount} Modules · {meta.lessonCount} Lessons
                </span>
                <span
                  className={`inline-flex items-center gap-1 rounded-full border-2 border-[var(--ink)] px-3 py-1 font-mono text-[10px] font-extrabold ${
                    isFree ? "bg-[var(--acid)] text-[#111]" : "bg-[var(--paper-2)] text-[var(--ink)]"
                  }`}
                >
                  {isFree ? (
                    <>
                      <CheckCircle2 className="h-3.5 w-3.5" /> Track 1 Free After Login
                    </>
                  ) : (
                    <>
                      <Lock className="h-3.5 w-3.5" /> Unlocked in Pro (₹199/mo)
                    </>
                  )}
                </span>
              </div>

              <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-[var(--ink)] leading-[1.08]">
                {meta.name} — Interactive Visual Syllabus
              </h1>
              <p className="text-sm sm:text-base font-medium text-[var(--ink-2)] leading-relaxed max-w-3xl">
                {meta.tagline}
              </p>
            </div>
            <HairlineFigure
              name="phosphor"
              size="md"
              label="Interactive visual learning display"
              className="hidden md:block !mx-0 shrink-0"
            />
          </div>

          <div className="rounded-[var(--r)] border-2 border-[var(--ink)] bg-[var(--paper-2)] p-4 space-y-1.5">
            <p className="font-mono text-[10.5px] font-extrabold uppercase tracking-wider text-[var(--ink-3)]">
              Lesson 1 Sample Idea · {firstLesson?.title ?? "Foundation"}
            </p>
            <p className="text-xs sm:text-sm font-semibold text-[var(--ink)] leading-relaxed">
              {lessonOneTeaser}
            </p>
          </div>

          <div className="flex flex-wrap gap-3 pt-1">
            <Link
              href={isFree ? "/?login=required" : "/pricing?upgrade=pro"}
              className="btn btn-primary press !h-11 px-5 text-sm font-extrabold inline-flex items-center gap-2 no-underline"
            >
              {isFree
                ? "Sign In & Launch Track 1 →"
                : `Unlock All ${VISUAL_TRACK_CATALOG.length} Tracks (Pro ₹199/mo) →`}
            </Link>
            <Link
              href="/?login=required"
              className="btn press !h-11 px-5 text-sm font-extrabold inline-flex items-center gap-2 no-underline bg-[var(--surface)]"
            >
              Create Free Account
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </section>

        <section className="space-y-4">
          <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight text-[var(--ink)]">
            Complete Curriculum ({track.modules.length} Modules · {meta.lessonCount} Lessons)
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {track.modules.map((mod) => (
              <div
                key={mod.moduleNumber}
                className="rounded-[var(--r-lg)] border-2 border-[var(--ink)] bg-[var(--canvas)] p-5 shadow-[var(--sh-sm)] space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="rounded border border-[var(--ink)] bg-[var(--yellow)] px-2 py-0.5 font-mono text-[10px] font-extrabold text-[#111]">
                    Module {mod.moduleNumber}
                  </span>
                  <span className="font-mono text-[11px] font-bold text-[var(--ink-3)]">
                    {mod.lessons.length} lessons
                  </span>
                </div>
                <h3 className="text-base font-extrabold text-[var(--ink)]">{mod.title}</h3>
                <ul className="space-y-1.5 text-xs font-medium text-[var(--ink-2)]">
                  {mod.lessons.map((lesson, idx) => (
                    <li key={lesson.id} className="flex items-start gap-2">
                      <span className="font-mono text-[10.5px] font-bold text-[var(--ink-3)] shrink-0 mt-0.5">
                        {String(idx + 1).padStart(2, "0")}.
                      </span>
                      <span>{lesson.title}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </section>

        {meta.id === "core_cs" && <CoreCsRapidFireQuiz />}
      </div>
    </PublicPageChrome>
  );
}
