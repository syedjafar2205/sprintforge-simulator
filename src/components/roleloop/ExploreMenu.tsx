"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight, BookOpen, Briefcase, ChevronDown, Code2, Compass, Layers, Workflow } from "lucide-react";

type PillarId = "learn" | "practice" | "create" | "hired";

const PILLARS: Array<{
  id: PillarId;
  label: string;
  icon: React.ElementType;
  items: Array<{ title: string; subtitle: string; href: string; tag?: string }>;
}> = [
  {
    id: "learn",
    label: "Learn",
    icon: BookOpen,
    items: [
      {
        title: "Visual Courses (Zero to Hero)",
        subtitle: "Java, Python, SQL, JS/React, Core CS & System Design with quizzes",
        href: "/learn",
        tag: "Start Here",
      },
      {
        title: "Generative & Agentic AI Academy",
        subtitle: "40 visual AI lessons, 25 interactive labs & 25 real AI projects",
        href: "/ai-academy",
      },
      {
        title: "Browser Code Playground",
        subtitle: "Run 5-line starter programs in Java, Python, SQL & JS right in browser",
        href: "/playground",
        tag: "Free",
      },
    ],
  },
  {
    id: "practice",
    label: "Practice",
    icon: Code2,
    items: [
      {
        title: "Coding Arena (360 Problems)",
        subtitle: "Must-Do 75, Easy/Medium/Hard lists & 12 Skill Assessments",
        href: "/challenges",
      },
      {
        title: "My Projects (125)",
        subtitle: "Pick any core or AI project, join your squad & ship daily",
        href: "/workspace?tab=roadmap",
        tag: "Popular",
      },
      {
        title: "My Team (14-Role Squad)",
        subtitle: "Pick your engineering role and see exact team handoffs & SDLC/ADLC",
        href: "/flow",
      },
      {
        title: "My Work (Live IDE)",
        subtitle: "VS Code-style workspace with daily tickets, unit tests & live preview",
        href: "/workspace",
      },
      {
        title: "Work Tools (7 Sandboxes)",
        subtitle: "API Sandbox, DB Studio, Sprint Board, PR Gate, UI Spec & Bug Monitor",
        href: "/tools",
      },
    ],
  },
  {
    id: "create",
    label: "Create",
    icon: Workflow,
    items: [
      {
        title: "AI Workflows & Agents",
        subtitle: "Multi-tenant visual node automation builder with AI Agents & BYOK vault",
        href: "/workflows",
        tag: "New",
      },
      {
        title: "Agent Guide (10 Slides)",
        subtitle: "Zero-to-live step-by-step guide for AI Agents, Chatbots & WhatsApp",
        href: "/agent-guide",
        tag: "Beginner",
      },
    ],
  },
  {
    id: "hired",
    label: "Get Hired",
    icon: Briefcase,
    items: [
      {
        title: "4-Round Fresher Interview Prep",
        subtitle: "Aptitude -> Technical -> Managerial -> HR real-time fresher Q&A",
        href: "/interviews",
        tag: "New",
      },
      {
        title: "Qualifier Placement Mocks",
        subtitle: "10 timed 30-MCQ campus screening mocks with weak-spots review",
        href: "/qualifier",
      },
      {
        title: "Resume Skill Matcher & Portfolio",
        subtitle: "Map your resume skills, get personalized recs & export ATS PDF",
        href: "/interviews#resume-matcher",
      },
    ],
  },
];

export function ExploreMenu({
  portfolioHref,
  onOpenChange,
}: {
  portfolioHref?: string;
  onOpenChange?: (open: boolean) => void;
}) {
  const [open, setOpen] = useState(false);
  const [activePillar, setActivePillar] = useState<PillarId>("learn");
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    onOpenChange?.(open);
  }, [open, onOpenChange]);

  useEffect(() => {
    if (!open) return;
    function onClickOutside(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", onClickOutside);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onClickOutside);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  const currentPillar = PILLARS.find((p) => p.id === activePillar) ?? PILLARS[0];

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-label="Explore RoleLoop catalog"
        className="inline-flex items-center gap-1.5 h-8 sm:h-9 px-2.5 rounded-[var(--r)] border border-[var(--line-mid)] bg-[var(--paper-2)] hover:border-[var(--ink)] text-xs font-extrabold text-[var(--ink)] cursor-pointer transition-colors"
      >
        <Compass className="h-3.5 w-3.5 text-[var(--accent)] shrink-0" />
        <span className="hidden sm:inline">Explore</span>
        <ChevronDown
          className={`h-3.5 w-3.5 text-[var(--ink-3)] transition-transform ${open ? "rotate-180" : ""}`}
        />
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Explore RoleLoop"
          className="fixed sm:absolute left-3 right-3 sm:left-0 sm:right-auto top-[calc(60px+env(safe-area-inset-top,0px))] sm:top-full sm:mt-2 z-50 sm:w-[540px] rounded-[12px] border border-[var(--line-mid)] bg-[var(--surface)] shadow-2xl overflow-hidden overscroll-contain"
        >
          <div className="grid grid-cols-1 sm:grid-cols-12">
            {/* Left 3-Pillar Rail */}
            <div className="sm:col-span-4 bg-[#18192A] text-white p-2.5 flex sm:flex-col gap-1 overflow-x-auto">
              {PILLARS.map((p) => {
                const Icon = p.icon;
                const active = p.id === activePillar;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setActivePillar(p.id)}
                    onMouseEnter={() => setActivePillar(p.id)}
                    className={`shrink-0 sm:w-full flex items-center justify-between gap-2 px-3 py-2 rounded-[8px] text-xs font-bold transition-colors cursor-pointer ${
                      active
                        ? "bg-white text-[#18192A]"
                        : "text-white/80 hover:bg-white/10 hover:text-white"
                    }`}
                  >
                    <span className="inline-flex items-center gap-2">
                      <Icon className="h-3.5 w-3.5 shrink-0" />
                      {p.label}
                    </span>
                    <ArrowRight className="hidden sm:inline h-3 w-3 opacity-60" />
                  </button>
                );
              })}
            </div>

            {/* Right Clean Item List */}
            <div className="sm:col-span-8 p-3 space-y-1.5 max-h-[65dvh] overflow-y-auto">
              <p className="px-2 pt-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-[var(--ink-3)]">
                {currentPillar.label}
              </p>
              {currentPillar.items.map((item) => {
                const href =
                  item.href === "/interviews#resume-matcher" && portfolioHref
                    ? item.href
                    : item.href;
                return (
                  <Link
                    key={item.title}
                    href={href}
                    onClick={() => setOpen(false)}
                    className="block rounded-[8px] px-2.5 py-2 hover:bg-[var(--paper-2)] transition-colors no-underline"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-extrabold text-[var(--ink)]">
                        {item.title}
                      </span>
                      {item.tag && (
                        <span className="rounded-full bg-[var(--accent)]/12 px-2 py-0.5 font-mono text-[9.5px] font-bold text-[var(--accent)] shrink-0">
                          {item.tag}
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-[var(--ink-2)] mt-0.5 leading-snug">
                      {item.subtitle}
                    </p>
                  </Link>
                );
              })}
              {portfolioHref && activePillar === "hired" && (
                <Link
                  href={portfolioHref}
                  onClick={() => setOpen(false)}
                  className="flex items-center justify-between gap-2 rounded-[8px] border-t border-[var(--line-soft)] px-2.5 pt-2.5 pb-1 text-xs font-extrabold text-[var(--accent)] hover:underline no-underline"
                >
                  <span className="inline-flex items-center gap-1.5">
                    <Layers className="h-3.5 w-3.5" />
                    Open Verified Portfolio &amp; ATS Resume
                  </span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
