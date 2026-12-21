import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { Newspaper, Palette, Sparkles } from "lucide-react";
import { PublicPageChrome } from "../../components/landing/PublicPageChrome";
import { RoleLoopSocialLinks } from "../../components/landing/RoleLoopSocialLinks";
import { RoleLoopBrand, RoleLoopLogo } from "../../components/roleloop/RoleLoopLogo";

export const metadata: Metadata = {
  title: "Press & Brand Kit — RoleLoop",
  description:
    "RoleLoop company overview, platform facts, brand colors, logos, and media contact details.",
};

const FACT_SHEET = [
  { label: "Platform Name", value: "RoleLoop" },
  { label: "Domain", value: "https://www.roleloop.in" },
  { label: "Category", value: "Interactive Engineering Workplace Simulator & Career Readiness Platform" },
  { label: "Core Curriculum", value: "125 Projects (100 Core + 25 AI Labs) · 14 IT Team Roles" },
  { label: "Learning & Prep", value: "582 Visual Lessons · 360 Coding Arena Qs · 40 Timed Exams · 10 Qualifier Mocks" },
  { label: "Official LinkedIn", value: "https://www.linkedin.com/company/roleloop" },
  { label: "Official Instagram", value: "https://www.instagram.com/roleloop.in/" },
  { label: "Official YouTube", value: "https://www.youtube.com/@RoleLoop" },
  { label: "Media Contact", value: "support@roleloop.in" },
];

const BRAND_SWATCHES = [
  { name: "RoleLoop Paper", hex: "#F7F4EC", role: "Warm editorial canvas" },
  { name: "Signal Yellow", hex: "#FADD7C", role: "Primary brand mark & highlights" },
  { name: "Royal Cobalt", hex: "#2645E8", role: "Interactive CTAs & active accent" },
  { name: "Ink Charcoal", hex: "#181816", role: "Borders, typography & crisp contrast" },
];

export default function PressPage() {
  return (
    <PublicPageChrome activePath="/press">
      <div className="mx-auto max-w-[1120px] px-4 sm:px-6 py-10 sm:py-14 space-y-10">
        <section className="rounded-[var(--r-lg)] border-2 border-[var(--ink)] bg-[var(--canvas)] p-6 sm:p-10 shadow-[var(--sh-lg)] space-y-4">
          <span className="inline-flex items-center gap-1.5 rounded-full border-2 border-[var(--ink)] bg-[var(--yellow)] px-3 py-1 font-mono text-[10px] font-extrabold uppercase tracking-wider text-[var(--ink)]">
            <Newspaper className="h-3.5 w-3.5" />
            Press &amp; Media Kit
          </span>
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-[var(--ink)]">
            RoleLoop Media &amp; Brand Resources
          </h1>
          <p className="text-sm sm:text-base font-medium text-[var(--ink-2)] leading-relaxed max-w-3xl">
            Official boilerplate copy, platform specifications, and approved RoleLoop brand identity
            assets for campus announcements, technical publications, and partner directories.
          </p>
        </section>

        {/* Company Boilerplate & Fact Sheet */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-6 rounded-[var(--r-lg)] border-2 border-[var(--ink)] bg-[var(--canvas)] p-6 space-y-3 shadow-[var(--sh-sm)]">
            <p className="font-mono text-[10px] font-extrabold uppercase tracking-wider text-[var(--accent)]">
              Approved Company Boilerplate
            </p>
            <h2 className="text-xl font-extrabold text-[var(--ink)]">About RoleLoop</h2>
            <p className="text-xs sm:text-sm font-medium text-[var(--ink-2)] leading-relaxed">
              RoleLoop is an interactive software engineering workplace simulator that trains students
              and early-career engineers through realistic cross-functional sprints across 14 industry
              roles, 125 multi-sprint projects, an animated 582-lesson Visual Learning Studio, and a
              browser-native coding playground—converting completed engineering work into verifiable
              recruiter proof of work.
            </p>
            <div className="pt-2 flex flex-wrap items-center gap-2">
              <Link href="/about" className="btn press text-xs font-bold no-underline">
                Read Full Story
              </Link>
              <Link
                href="/contact?topic=Press%20%26%20General%20Inquiry"
                className="btn btn-primary press text-xs font-extrabold no-underline"
              >
                Press Inquiry &rarr;
              </Link>
              <RoleLoopSocialLinks className="w-full sm:w-auto sm:ml-auto" />
            </div>
          </div>

          <div className="lg:col-span-6 rounded-[var(--r-lg)] border-2 border-[var(--ink)] bg-[var(--canvas)] p-6 shadow-[var(--sh-sm)] space-y-3">
            <p className="font-mono text-[10px] font-extrabold uppercase tracking-wider text-[var(--accent)]">
              Platform Fact Sheet
            </p>
            <dl className="divide-y divide-[var(--line-soft)] text-xs">
              {FACT_SHEET.map((row) => (
                <div key={row.label} className="py-2.5 flex flex-col sm:flex-row sm:justify-between gap-1 min-w-0">
                  <dt className="font-extrabold text-[var(--ink)] shrink-0">{row.label}</dt>
                  <dd className="font-medium text-[var(--ink-2)] sm:text-right break-words min-w-0">
                    {row.value.includes("@") && !row.value.startsWith("http") ? (
                      <a
                        href={`mailto:${row.value}`}
                        className="font-bold text-[var(--accent)] underline hover:text-[var(--ink)] break-words"
                      >
                        {row.value}
                      </a>
                    ) : row.value.startsWith("http") ? (
                      <a
                        href={row.value}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-semibold text-[var(--accent)] underline hover:text-[var(--ink)] break-words"
                      >
                        {row.value}
                      </a>
                    ) : (
                      row.value
                    )}
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        {/* Approved Brand Identity */}
        <section className="rounded-[var(--r-lg)] border-2 border-[var(--ink)] bg-[var(--paper-2)] p-6 sm:p-8 space-y-6">
          <div className="flex items-center gap-2">
            <Palette className="h-5 w-5 text-[var(--ink)]" />
            <h2 className="text-xl font-extrabold text-[var(--ink)]">Brand Mark &amp; Color Palette</h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="rounded-[var(--r)] border-2 border-[var(--ink)] bg-[var(--canvas)] p-6 flex items-center justify-between gap-4">
              <div>
                <p className="font-mono text-[10px] font-bold uppercase text-[var(--ink-3)]">
                  Primary Lockup
                </p>
                <div className="mt-2">
                  <RoleLoopBrand size={48} />
                </div>
              </div>
              <div className="flex flex-col items-center">
                <p className="font-mono text-[10px] font-bold uppercase text-[var(--ink-3)] mb-2">
                  Icon Mark
                </p>
                <RoleLoopLogo size={48} />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              {BRAND_SWATCHES.map((swatch) => (
                <div
                  key={swatch.name}
                  className="rounded-[var(--r)] border border-[var(--line-mid)] bg-[var(--canvas)] p-3 flex items-center gap-3"
                >
                  <span
                    className="h-9 w-9 shrink-0 rounded-[var(--r-sm)] border-2 border-[var(--ink)]"
                    style={{ backgroundColor: swatch.hex }}
                  />
                  <div className="min-w-0">
                    <p className="text-xs font-extrabold text-[var(--ink)] truncate">{swatch.name}</p>
                    <p className="font-mono text-[10px] font-bold text-[var(--ink-3)]">{swatch.hex}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-[var(--r)] border border-[var(--line-mid)] bg-[var(--canvas)] p-4 flex items-start gap-3 text-xs font-medium text-[var(--ink-2)]">
            <Sparkles className="h-4 w-4 shrink-0 text-[var(--accent)] mt-0.5" />
            <div className="space-y-1">
              <p>
                Usage note: Preserve generous clear space around the RoleLoop emblem and avoid altering
                the cobalt/yellow two-tone wordmark contrast.
              </p>
              <p className="text-[11px] text-[var(--ink-3)]">
                <strong>Open-Source &amp; Media Licensing:</strong> Typography uses{" "}
                <code>Inter</code> and <code>JetBrains Mono</code> (SIL Open Font License 1.1,
                self-hosted via <code>next/font/google</code>). UI icons use{" "}
                <code>lucide-react</code> (ISC License). All RoleLoop logos, isometric diagrams,
                stickers, and product walkthrough media are original RoleLoop assets.
              </p>
            </div>
          </div>
        </section>
      </div>
    </PublicPageChrome>
  );
}
