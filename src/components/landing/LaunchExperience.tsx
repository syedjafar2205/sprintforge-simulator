"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Award,
  BookOpen,
  Building2,
  CheckCircle2,
  ChevronDown,
  Code2,
  Cpu,
  FileText,
  Layers,
  Menu,
  Mic,
  ShieldCheck,
  Trophy,
  Wrench,
  X,
} from "lucide-react";
import { RoleLoopBrand } from "../roleloop/RoleLoopLogo";
import { RoleLoopSocialLinks } from "./RoleLoopSocialLinks";
import { Button, Mark, ThemeToggle } from "../roleloop/ui";
import { HairlineFigure } from "../ui/HairlineFigure";

const HERO_STAGES = [
  { id: "learn", label: "Learn", badge: "Track 1 · SQL" },
  { id: "build", label: "Build", badge: "Project #1" },
  { id: "code", label: "Code", badge: "Browser IDE" },
  { id: "proof", label: "Proof", badge: "Verified Portfolio" },
] as const;

export interface OpenAuthModalOptions {
  portal?: "student" | "institute";
  studentTab?: "login" | "register";
  instituteTab?: "login" | "apply";
}

interface LaunchExperienceProps {
  onOpenAuth: (opts?: OpenAuthModalOptions) => void;
  onOpenPricing: () => void;
  sessionNotice?: "login_required" | "session_expired" | null;
}

const TRACK_PREVIEWS = [
  {
    id: "backend",
    label: "Java & Backend",
    title: "Java Basics to Algorithms, Spring APIs & Backend Delivery",
    summary:
      "Learn Java control flow, OOP, and algorithms with animated step-by-step diagrams, then run Java 17 code and backend tasks in the browser.",
    projectExample: "ShopFast Commerce: Flash-Sale Overbooking & Coupon Guard",
    skills: [
      "99 Java Visual Lessons",
      "120 Java Coding Arena Qs",
      "Browser Java Runner",
      "Timed Backend Exams",
    ],
  },
  {
    id: "python",
    label: "Python & AI",
    title: "Python Core, Algorithms, Machine Learning & 25 AI Live Labs",
    summary:
      "Master Python fundamentals and ML/LLM tracks visually, run Python inside WebAssembly, and test 25 real-time AI Live Labs in your browser.",
    projectExample: "AI Live #1 & #2: Hybrid RAG Search & Prompt Injection Firewall",
    skills: [
      "98 Python Visual Lessons",
      "120 Python Coding Arena Qs",
      "In-Browser Python WASM",
      "25 AI Live Labs (Pro)",
    ],
  },
  {
    id: "sql",
    label: "SQL & Data",
    title: "Interactive PostgreSQL Tables, Joins & Query Execution",
    summary:
      "Watch database rows filter, join, group, and update live in SQL Visual Lessons (Track 1 Free), then practice real SQL queries in the playground.",
    projectExample: "UPI PulseGuard: Failed Payment & Double-Debit Ledger",
    skills: [
      "57 SQL Visual Lessons (Free)",
      "120 SQL Coding Arena Qs",
      "Live Browser SQL Studio",
      "Joins & Aggregations",
    ],
  },
  {
    id: "frontend",
    label: "React & UI",
    title: "HTML, CSS, JavaScript, TypeScript & React Interfaces",
    summary:
      "Understand web layout, state, and async UI visually, preview live HTML/CSS changes inside the studio, and fix responsive bugs across phones.",
    projectExample: "PulseCare Triage: Clinic Double-Book & Waitlist Manager",
    skills: [
      "HTML/CSS & React Tracks",
      "Live Browser UI Preview",
      "Mobile Viewport Checks",
      "Design Specs Lab",
    ],
  },
  {
    id: "sysdesign",
    label: "System Design",
    title: "Queues, Rate Limiters, Caches & Production Reliability",
    summary:
      "Watch animated system diagrams trace traffic through load balancers, caches, queues, and databases step by step.",
    projectExample: "CrowdPass Queue: Fair Ticket Hold & Scalper Shield",
    skills: [
      "41 Visual System Lessons",
      "Rate Limiters & Caches",
      "Async Queues & Retries",
      "Scaling Trade-offs",
    ],
  },
  {
    id: "qa",
    label: "Security & Mocks",
    title: "Code Audit, Edge-Case Testing & 10 MNC Placement Mocks",
    summary:
      "Inspect code quality reports, audit PR security in Code & PR Lab, clear CI gates, and practice 300 real MNC placement questions.",
    projectExample: "AI Live #9: AI PR Security & Bug-Patch Verifier",
    skills: [
      "QA & Security Visual Track",
      "Code Audit & CI Gate",
      "10 Qualifier Mocks (300 Qs)",
      "Mock Interview Prep",
    ],
  },
] as const;

const WORKFLOW_STEPS = [
  {
    step: "01",
    title: "Plan & Spec",
    desc: "Read acceptance criteria on Sprint Board, check responsive layouts in Design Specs, and lock edge cases.",
  },
  {
    step: "02",
    title: "Code & Pull Requests",
    desc: "Build logic in Java, Python, or SQL inside the browser IDE and review pull requests in Code & PR Lab.",
  },
  {
    step: "03",
    title: "Audit & Tests",
    desc: "Verify edge cases, pass automated security checks, and resolve Error Monitor alerts before shipping.",
  },
  {
    step: "04",
    title: "Portfolio Proof",
    desc: "Turn completed sprints and passed exams into a shareable proof link and 1-page ATS resume.",
  },
] as const;

const HIGHLIGHT_CARDS = [
  {
    icon: Cpu,
    title: "Core CS Visual Track",
    desc: "17 animated OS, DBMS, CN & OOPs lessons with rapid-fire checks.",
  },
  {
    icon: Code2,
    title: "Must-Do 75 + 360 Arena",
    desc: "Focused placement problem ladders across Python, Java & SQL.",
  },
  {
    icon: Mic,
    title: "Voice Mock Interviewer",
    desc: "Speak answers via mic with structured rubric grading & follow-ups.",
  },
  {
    icon: Trophy,
    title: "Campus XP Leaderboard",
    desc: "Track daily streaks, compare cohort ranks & share score cards.",
  },
] as const;

export function LaunchExperience({
  onOpenAuth,
  onOpenPricing,
  sessionNotice,
}: LaunchExperienceProps) {
  const [openMenu, setOpenMenu] = useState<"platform" | "resources" | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [heroStageIdx, setHeroStageIdx] = useState(0);
  const [previewPaused, setPreviewPaused] = useState(false);
  const [prefersReduced, setPrefersReduced] = useState(false);
  const [activeTrackId, setActiveTrackId] =
    useState<(typeof TRACK_PREVIEWS)[number]["id"]>("backend");
  const navRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setPrefersReduced(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setPrefersReduced(e.matches);
    mq.addEventListener?.("change", onChange);
    return () => mq.removeEventListener?.("change", onChange);
  }, []);

  useEffect(() => {
    if (previewPaused || prefersReduced) return;
    const timer = window.setInterval(() => {
      setHeroStageIdx((idx) => (idx + 1) % HERO_STAGES.length);
    }, 4500);
    return () => window.clearInterval(timer);
  }, [previewPaused, prefersReduced]);

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (navRef.current && !navRef.current.contains(e.target as Node)) {
        setOpenMenu(null);
      }
    }
    function handleEsc(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setOpenMenu(null);
        setMobileMenuOpen(false);
      }
    }
    document.addEventListener("mousedown", handleOutside);
    window.addEventListener("keydown", handleEsc, true);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      window.removeEventListener("keydown", handleEsc, true);
    };
  }, []);

  function jumpToSection(id: string) {
    setOpenMenu(null);
    setMobileMenuOpen(false);
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  const currentTrack =
    TRACK_PREVIEWS.find((t) => t.id === activeTrackId) ?? TRACK_PREVIEWS[0];

  return (
    <div className="min-h-dvh bg-[var(--paper)] text-[var(--ink)] flex flex-col overflow-x-clip">
      {/* Minimal Sticky Navbar */}
      <header
        ref={navRef}
        className="sticky top-0 z-40 w-full border-b border-[var(--line-soft)] bg-[var(--surface)]/95 backdrop-blur-md pt-[env(safe-area-inset-top)]"
      >
        <div className="max-w-[1440px] mx-auto w-full h-[60px] sm:h-[64px] px-3.5 sm:px-6 lg:px-8 flex items-center justify-between gap-2 relative">
          <Link
            href="/"
            className="flex items-center no-underline shrink-0"
            aria-label="RoleLoop Home"
          >
            <span className="inline-flex sm:hidden">
              <RoleLoopBrand size={28} compact />
            </span>
            <span className="hidden sm:inline-flex">
              <RoleLoopBrand size={32} />
            </span>
          </Link>

          <nav
            aria-label="Primary launch navigation"
            className="hidden md:flex items-center gap-1 text-sm font-medium"
          >
            {/* Platform Dropdown */}
            <div className="relative">
              <button
                type="button"
                aria-expanded={openMenu === "platform"}
                onClick={() =>
                  setOpenMenu((prev) => (prev === "platform" ? null : "platform"))
                }
                className={`inline-flex items-center gap-1 rounded-lg px-3 py-2 cursor-pointer transition-colors ${
                  openMenu === "platform"
                    ? "bg-[var(--paper-2)] text-[var(--accent)]"
                    : "text-[var(--ink-2)] hover:text-[var(--ink)] hover:bg-[var(--paper-2)]/70"
                }`}
              >
                <span>Platform</span>
                <ChevronDown
                  className={`h-3.5 w-3.5 transition-transform duration-150 ${
                    openMenu === "platform" ? "rotate-180" : ""
                  }`}
                />
              </button>

              {openMenu === "platform" && (
                <div className="rl-dropdown-enter fixed md:absolute left-4 right-4 md:left-1/2 md:right-auto md:-translate-x-1/2 lg:left-0 lg:translate-x-0 top-[72px] md:top-[calc(100%+8px)] w-auto md:w-[360px] lg:w-[390px] max-w-[calc(100vw-2rem)] rounded-2xl border border-[var(--line-mid)] bg-[var(--surface)] p-2.5 shadow-[var(--sh-lg)] z-50 space-y-0.5">
                  {[
                    {
                      icon: Layers,
                      title: "14-Role Engineering Simulator",
                      desc: "Learn each sprint role and handoff across a real squad",
                      action: () => jumpToSection("workflow"),
                    },
                    {
                      icon: Code2,
                      title: "100 Core Projects + 25 AI Live Labs",
                      desc: "Ship Project #1 in 5 days, then scale through AI labs",
                      href: "/projects",
                    },
                    {
                      icon: Wrench,
                      title: "Work Tools & Browser IDE",
                      desc: "Task Board, Code Review, Database Lab & Bug Tracker",
                      action: () => jumpToSection("showcase"),
                    },
                    {
                      icon: ShieldCheck,
                      title: "Code Audit & 10 Qualifier Mocks",
                      desc: "Quality gates, skill exams & 300 placement questions",
                      action: () => jumpToSection("tracks"),
                    },
                    {
                      icon: BookOpen,
                      title: "Visual Learning Studio",
                      desc: "Step-by-step Java, Python, SQL & React tracks",
                      action: () => jumpToSection("tracks"),
                    },
                  ].map((item) => {
                    const Icon = item.icon;
                    const inner = (
                      <>
                        <span className="h-8 w-8 rounded-lg bg-[var(--accent)]/10 text-[var(--accent)] flex items-center justify-center shrink-0">
                          <Icon className="h-4 w-4" />
                        </span>
                        <span className="min-w-0">
                          <span className="block text-[13px] font-bold text-[var(--ink)]">
                            {item.title}
                          </span>
                          <span className="block text-xs text-[var(--ink-3)] leading-snug">
                            {item.desc}
                          </span>
                        </span>
                      </>
                    );
                    if ("href" in item && item.href) {
                      return (
                        <Link
                          key={item.title}
                          href={item.href}
                          onClick={() => setOpenMenu(null)}
                          className="w-full text-left flex items-start gap-3 rounded-xl p-2.5 hover:bg-[var(--paper-2)] transition-colors no-underline"
                        >
                          {inner}
                        </Link>
                      );
                    }
                    return (
                      <button
                        key={item.title}
                        type="button"
                        onClick={item.action}
                        className="w-full text-left flex items-start gap-3 rounded-xl p-2.5 hover:bg-[var(--paper-2)] transition-colors cursor-pointer"
                      >
                        {inner}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Resources Dropdown */}
            <div className="relative">
              <button
                type="button"
                aria-expanded={openMenu === "resources"}
                onClick={() =>
                  setOpenMenu((prev) => (prev === "resources" ? null : "resources"))
                }
                className={`inline-flex items-center gap-1 rounded-lg px-3 py-2 cursor-pointer transition-colors ${
                  openMenu === "resources"
                    ? "bg-[var(--paper-2)] text-[var(--accent)]"
                    : "text-[var(--ink-2)] hover:text-[var(--ink)] hover:bg-[var(--paper-2)]/70"
                }`}
              >
                <span>Resources</span>
                <ChevronDown
                  className={`h-3.5 w-3.5 transition-transform duration-150 ${
                    openMenu === "resources" ? "rotate-180" : ""
                  }`}
                />
              </button>

              {openMenu === "resources" && (
                <div className="rl-dropdown-enter absolute left-0 top-[calc(100%+8px)] w-[360px] max-w-[calc(100vw-2rem)] rounded-2xl border border-[var(--line-mid)] bg-[var(--surface)] p-2.5 shadow-[var(--sh-lg)] z-50 space-y-1">
                  <Link
                    href="/portfolio/priya_strict"
                    onClick={() => setOpenMenu(null)}
                    className="flex items-start gap-3 rounded-xl p-2.5 hover:bg-[var(--paper-2)] no-underline text-[var(--ink)] transition-colors"
                  >
                    <span className="h-8 w-8 rounded-lg bg-[var(--accent)]/10 text-[var(--accent)] flex items-center justify-center shrink-0">
                      <Award className="h-4 w-4" />
                    </span>
                    <span>
                      <span className="block text-[13px] font-bold">
                        Sample Student Portfolio
                      </span>
                      <span className="block text-xs text-[var(--ink-3)]">
                        Verified sprint proof &amp; ATS resume bullets
                      </span>
                    </span>
                  </Link>
                  <Link
                    href="/recruiter/VIT-2026"
                    onClick={() => setOpenMenu(null)}
                    className="flex items-start gap-3 rounded-xl p-2.5 hover:bg-[var(--paper-2)] no-underline text-[var(--ink)] transition-colors"
                  >
                    <span className="h-8 w-8 rounded-lg bg-[var(--accent)]/10 text-[var(--accent)] flex items-center justify-center shrink-0">
                      <Building2 className="h-4 w-4" />
                    </span>
                    <span>
                      <span className="block text-[13px] font-bold">
                        Recruiter Shortlist Portal
                      </span>
                      <span className="block text-xs text-[var(--ink-3)]">
                        Rank campus cohorts by real JD fit &amp; scores
                      </span>
                    </span>
                  </Link>
                  <div className="border-t border-[var(--line-soft)] pt-2 mt-1 flex flex-wrap gap-x-3 gap-y-1 px-2.5 text-xs font-semibold text-[var(--ink-3)]">
                    <Link href="/tracks" onClick={() => setOpenMenu(null)} className="hover:text-[var(--ink)]">
                      All Tracks
                    </Link>
                    <Link href="/about" onClick={() => setOpenMenu(null)} className="hover:text-[var(--ink)]">
                      About
                    </Link>
                    <Link href="/help" onClick={() => setOpenMenu(null)} className="hover:text-[var(--ink)]">
                      Help
                    </Link>
                    <Link href="/contact" onClick={() => setOpenMenu(null)} className="hover:text-[var(--ink)]">
                      Contact
                    </Link>
                  </div>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => {
                setOpenMenu(null);
                onOpenPricing();
              }}
              className="inline-flex items-center rounded-lg px-3 py-2 text-[var(--ink-2)] hover:text-[var(--ink)] hover:bg-[var(--paper-2)]/70 cursor-pointer transition-colors"
            >
              Pricing
            </button>
          </nav>

          {/* Clean Right Cluster */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <ThemeToggle className="!h-10 !w-10 sm:!w-auto sm:!px-3 !rounded-xl shrink-0" />
            <Button
              type="button"
              variant="primary"
              size="md"
              aria-label="Sign Up / Sign In"
              onClick={() => onOpenAuth({ portal: "student", studentTab: "login" })}
              className="hidden sm:inline-flex !h-10 !px-4 text-[13px] !rounded-xl whitespace-nowrap"
            >
              <span>Sign Up / Sign In</span>
            </Button>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="Toggle navigation menu"
              className="btn press md:hidden !h-10 !w-10 !p-0 !rounded-xl shrink-0"
            >
              {mobileMenuOpen ? <X className="h-4.5 w-4.5" /> : <Menu className="h-4.5 w-4.5" />}
            </button>
          </div>
        </div>

        {/* Clean Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="md:hidden border-t border-[var(--line-soft)] bg-[var(--surface)] px-4 py-3 space-y-2 shadow-lg">
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => jumpToSection("workflow")}
                className="btn press min-h-[44px] text-xs font-bold justify-center"
              >
                How It Works
              </button>
              <button
                type="button"
                onClick={() => jumpToSection("tracks")}
                className="btn press min-h-[44px] text-xs font-bold justify-center"
              >
                Tracks
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onOpenPricing();
                }}
                className="btn press min-h-[44px] text-xs font-bold justify-center"
              >
                Pricing
              </button>
              <Link
                href="/institution"
                onClick={() => setMobileMenuOpen(false)}
                className="btn press min-h-[44px] text-xs font-bold justify-center no-underline"
              >
                Institute Portal
              </Link>
            </div>
            <Button
              type="button"
              variant="primary"
              size="md"
              onClick={() => {
                setMobileMenuOpen(false);
                onOpenAuth({ portal: "student", studentTab: "login" });
              }}
              className="w-full min-h-[44px] justify-center text-xs font-bold !rounded-xl"
            >
              Sign In
            </Button>
          </div>
        )}
      </header>

      <main id="main-content" className="flex-1 w-full">
        {sessionNotice && (
          <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 pt-4">
            <div className="rounded-xl border border-[var(--line-mid)] border-l-4 border-l-[var(--accent)] bg-[var(--surface)] px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm font-semibold text-[var(--ink)]">
              <span>
                {sessionNotice === "session_expired"
                  ? "Session expired after inactivity. Sign in again to continue."
                  : "Create your free student account to start Track 1 — or sign in."}
              </span>
              <button
                type="button"
                onClick={() =>
                  onOpenAuth({
                    portal: "student",
                    studentTab: sessionNotice === "session_expired" ? "login" : "register",
                  })
                }
                className="underline font-bold text-[var(--accent)] cursor-pointer"
              >
                {sessionNotice === "session_expired" ? "Open Sign In →" : "Start Free Account →"}
              </button>
            </div>
          </div>
        )}

        {/* Section 1: Calm, Spacious Split Hero */}
        <section className="border-b border-[var(--line-soft)] bg-[var(--surface)]">
          <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-14 lg:py-16">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8 lg:gap-12 items-center">
              {/* Left Pitch */}
              <div className="lg:col-span-5 space-y-3 sm:space-y-5 text-left">
                <p
                  className="rl-hero-enter hidden sm:block font-mono text-xs font-medium text-[var(--accent)]"
                  style={{ animationDelay: "0ms" }}
                >
                  Simulated engineering workplace · 14 roles
                </p>

                <h1
                  className="rl-hero-enter text-[28px] sm:text-5xl lg:text-[52px] font-bold leading-[1.08] tracking-[-0.025em] text-[var(--ink)]"
                  style={{ animationDelay: "45ms" }}
                >
                  Real Company Workflow
                  <span className="block text-[var(--accent)] mt-0.5 sm:mt-1">
                    Zero Toy Clones
                  </span>
                </h1>

                <p
                  className="rl-hero-enter text-[14px] sm:text-base text-[var(--ink-2)] leading-snug sm:leading-relaxed max-w-lg"
                  style={{ animationDelay: "100ms" }}
                >
                  Learn visually from day one, pick a roadmap for your year, and build real software projects
                  <span className="hidden sm:inline"> across 14 team roles—with browser IDEs, code audits, and verified portfolio proof</span>.
                </p>

                <div
                  className="rl-hero-enter flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-2.5 pt-0.5 sm:pt-1"
                  style={{ animationDelay: "155ms" }}
                >
                  <Button
                    type="button"
                    variant="primary"
                    size="lg"
                    onClick={() => onOpenAuth({ portal: "student", studentTab: "register" })}
                    className="w-full sm:w-auto justify-center min-h-[46px] px-6 text-sm font-bold !rounded-xl"
                  >
                    <span className="sm:hidden">Get Started Free</span>
                    <span className="hidden sm:inline">Get Started</span>
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                  <Link
                    href="/institution"
                    className="btn press hidden sm:inline-flex w-full sm:w-auto items-center justify-center gap-2 min-h-[46px] px-5 text-sm font-semibold !rounded-xl no-underline"
                  >
                    <Building2 className="h-4 w-4 text-[var(--accent)]" />
                    Institute Portal
                  </Link>
                </div>

                <p
                  className="rl-hero-enter sm:hidden text-center text-[13px] font-medium text-[var(--ink-2)] pt-0.5"
                  style={{ animationDelay: "195ms" }}
                >
                  Already have an account?{" "}
                  <button
                    type="button"
                    onClick={() => onOpenAuth({ portal: "student", studentTab: "login" })}
                    className="font-bold text-[var(--accent)] underline underline-offset-2 cursor-pointer"
                  >
                    Sign in
                  </button>
                </p>

                <p
                  className="rl-hero-enter hidden sm:block text-xs font-medium text-[var(--ink-3)] leading-relaxed"
                  style={{ animationDelay: "210ms" }}
                >
                  Zero coding experience needed for Day 1 — Track 1 (57 SQL lessons) &amp; Project 1 Days 1–5 are free. Runs in your browser on 4GB lab PCs.
                </p>
              </div>

              {/* Right Interactive Animated Product Preview (replaces heavy launch video) */}
              <div
                id="showcase"
                className="rl-hero-enter lg:col-span-7 min-w-0 scroll-mt-24"
                style={{ animationDelay: "120ms" }}
                onMouseEnter={() => setPreviewPaused(true)}
                onMouseLeave={() => setPreviewPaused(false)}
                onFocusCapture={() => setPreviewPaused(true)}
                onBlurCapture={() => setPreviewPaused(false)}
              >
                {(() => {
                  const stage = HERO_STAGES[heroStageIdx] ?? HERO_STAGES[0];
                  return (
                    <div className="rounded-2xl border border-[var(--line-mid)] bg-[var(--surface)] shadow-[0_18px_48px_-24px_rgba(22,24,46,0.20)] dark:shadow-[0_22px_52px_-20px_rgba(0,0,0,0.55)] overflow-hidden">
                      <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 sm:px-4 py-2 border-b border-[var(--line-soft)] bg-[var(--surface)]">
                        <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--ink)]">
                          <span className="h-2 w-2 rounded-full bg-[#4F46E5]" aria-hidden="true" />
                          <span>Inside RoleLoop</span>
                        </span>
                        <div
                          role="tablist"
                          aria-label="Preview RoleLoop workflow steps"
                          className="inline-flex items-center gap-0.5 rounded-lg border border-[var(--line-soft)] bg-[var(--paper-2)] p-0.5"
                        >
                          {HERO_STAGES.map((item, idx) => {
                            const active = idx === heroStageIdx;
                            return (
                              <button
                                key={item.id}
                                type="button"
                                role="tab"
                                aria-selected={active}
                                onClick={() => setHeroStageIdx(idx)}
                                className={`min-h-[34px] sm:min-h-0 sm:h-7 px-2.5 rounded-md text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap ${
                                  active
                                    ? "bg-[#4F46E5] text-white shadow-xs"
                                    : "text-[var(--ink-2)] hover:text-[var(--ink)]"
                                }`}
                              >
                                {item.label}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {/* Animated hairline progress sweep */}
                      <div className="h-[2px] w-full bg-[var(--line-soft)] overflow-hidden">
                        <div
                          key={`${stage.id}-${previewPaused ? "p" : "r"}`}
                          className={
                            previewPaused || prefersReduced
                              ? "h-full w-full origin-left bg-[#4F46E5]/60 scale-x-100"
                              : "h-full w-full bg-[#4F46E5] rl-progress-sweep"
                          }
                        />
                      </div>

                      <div className="min-h-[210px] lg:min-h-[300px] bg-gradient-to-br from-[var(--paper)] via-[var(--surface)] to-[#EEF2FF]/60 dark:to-[#1B1B4B]/45 p-3.5 lg:p-6 flex flex-col justify-between gap-2.5 lg:gap-4">
                        <div key={stage.id} className="rl-stage-enter space-y-2.5 lg:space-y-4">
                          <div className="flex items-center justify-between gap-2">
                            <Mark color="surface" className="!text-[10px] font-mono">
                              Step {heroStageIdx + 1} / 4 · {stage.badge}
                            </Mark>
                            <span className="font-mono text-[10.5px] font-semibold text-[var(--ink-3)] tabular-nums">
                              {stage.id === "learn" && "57 Free Lessons"}
                              {stage.id === "build" && "125 Live Projects"}
                              {stage.id === "code" && "Zero Local Setup"}
                              {stage.id === "proof" && "ATS Ready PDF"}
                            </span>
                          </div>

                          {stage.id === "learn" && (
                            <div className="space-y-2 lg:space-y-3">
                              <p className="text-sm sm:text-base lg:text-lg font-bold text-[var(--ink)]">
                                See how every SQL query filters real rows
                              </p>
                              <div className="grid grid-cols-3 gap-2 text-center">
                                {["1. Table", "2. Filter", "3. Result"].map((label, i) => (
                                  <div
                                    key={label}
                                    className={`rounded-xl border px-2 py-1.5 lg:px-2.5 lg:py-2 text-[11px] font-bold ${
                                      i === 2
                                        ? "border-[#4F46E5]/40 bg-[#4F46E5]/10 text-[#4F46E5] dark:text-[#A5B4FC]"
                                        : "border-[var(--line-mid)] bg-[var(--surface)] text-[var(--ink-2)]"
                                    }`}
                                  >
                                    {label}
                                  </div>
                                ))}
                              </div>
                              <div className="rounded-xl border border-[var(--line-mid)] bg-[#141629] px-3 py-2 lg:px-3.5 lg:py-3 font-mono text-[11px] sm:text-xs text-[#E5E8F4] leading-snug lg:leading-relaxed">
                                <span className="text-[#93C5FD]">SELECT</span> name, stock{" "}
                                <span className="text-[#93C5FD]">FROM</span> products{" "}
                                <span className="text-[#FDE68A]">WHERE</span> stock &lt;= 5;
                              </div>
                              <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                                <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                                <span>2 low-stock items highlighted visually</span>
                              </div>
                            </div>
                          )}

                          {stage.id === "build" && (
                            <div className="space-y-3">
                              <p className="text-base sm:text-lg font-bold text-[var(--ink)]">
                                Pick a project, choose your role, ship Day 1
                              </p>
                              <div className="rounded-xl border border-[var(--line-mid)] bg-[var(--surface)] p-3.5 space-y-2.5">
                                <div className="flex items-center justify-between gap-2">
                                  <span className="text-xs sm:text-sm font-bold text-[var(--ink)]">
                                    ShopFast Commerce · Day 1
                                  </span>
                                  <span className="rounded-full bg-[#4F46E5]/12 px-2 py-0.5 text-[10px] font-bold text-[#4F46E5] dark:text-[#A5B4FC]">
                                    Backend Dev
                                  </span>
                                </div>
                                <div className="space-y-1.5 text-xs text-[var(--ink-2)]">
                                  {[
                                    "Guard flash-sale coupon quantities",
                                    "Pass API validation & unit checks",
                                    "Submit work for team review",
                                  ].map((step) => (
                                    <div key={step} className="flex items-center gap-2">
                                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                                      <span>{step}</span>
                                    </div>
                                  ))}
                                </div>
                              </div>
                              <p className="text-[11px] font-medium text-[var(--ink-3)]">
                                Works across Backend, Frontend, QA, Data, Cloud, Security &amp; PM roles.
                              </p>
                            </div>
                          )}

                          {stage.id === "code" && (
                            <div className="space-y-3">
                              <p className="text-base sm:text-lg font-bold text-[var(--ink)]">
                                Write, run, and verify right in your browser
                              </p>
                              <div className="rounded-xl border border-[var(--line-mid)] bg-[#141629] px-3.5 py-3 font-mono text-[11.5px] sm:text-xs text-[#E5E8F4] leading-relaxed space-y-1">
                                <div>
                                  <span className="text-[#93C5FD]">def</span>{" "}
                                  <span className="text-[#A5B4FC]">can_apply_coupon</span>(stock, qty):
                                </div>
                                <div className="pl-4">
                                  <span className="text-[#93C5FD]">return</span> 0 &lt; qty &lt;= stock
                                </div>
                              </div>
                              <div className="grid grid-cols-3 gap-2 text-[11px] font-bold">
                                {["Check 1 ✓", "Check 2 ✓", "Check 3 ✓"].map((c) => (
                                  <div
                                    key={c}
                                    className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 py-1.5 text-center text-emerald-700 dark:text-emerald-300"
                                  >
                                    {c}
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}

                          {stage.id === "proof" && (
                            <div className="space-y-3">
                              <p className="text-base sm:text-lg font-bold text-[var(--ink)]">
                                Turn completed work into recruiter-ready proof
                              </p>
                              <div className="rounded-xl border border-[#1B1B4B]/20 bg-gradient-to-br from-[#1B1B4B] to-[#312E81] p-4 text-white flex items-center justify-between gap-4">
                                <div className="space-y-1 min-w-0">
                                  <span className="inline-flex items-center gap-1 text-[10px] font-mono text-emerald-300">
                                    <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
                                    Verified Portfolio
                                  </span>
                                  <p className="text-sm sm:text-base font-extrabold truncate">
                                    Aarav Mehta · Class of 2027
                                  </p>
                                  <p className="text-[11px] text-indigo-200">
                                    4/14 Roles · A4 ATS Resume Ready
                                  </p>
                                </div>
                                <div className="shrink-0 rounded-xl bg-white/12 border border-white/15 px-3 py-2 text-center">
                                  <span className="block font-mono text-xl font-black leading-none tabular-nums">
                                    88
                                  </span>
                                  <span className="block text-[9.5px] font-semibold text-indigo-200 mt-0.5">
                                    ATS Score
                                  </span>
                                </div>
                              </div>
                            </div>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 lg:pt-3 border-t border-[var(--line-soft)]">
                          <div className="flex items-center gap-1.5" aria-hidden="true">
                            {HERO_STAGES.map((item, idx) => (
                              <span
                                key={item.id}
                                className={`h-1.5 rounded-full transition-colors duration-200 ${
                                  idx === heroStageIdx
                                    ? "w-6 bg-[#4F46E5]"
                                    : "w-1.5 bg-[var(--line-mid)]"
                                }`}
                              />
                            ))}
                          </div>
                          <span className="text-[11px] font-semibold text-[var(--ink-3)]">
                            {previewPaused || prefersReduced
                              ? "Tap any step to explore"
                              : "Auto-preview · Hover to pause"}
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })()}
              </div>
            </div>
          </div>
        </section>

        {/* Section 2: Clean 4-Step Workflow */}
        <section
          id="workflow"
          className="border-b border-[var(--line-soft)] bg-[var(--paper)] py-12 sm:py-16 scroll-mt-20"
        >
          <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
            <div className="max-w-2xl space-y-2">
              <p className="font-mono text-xs font-medium text-[var(--accent)]">
                How it works
              </p>
              <h2 className="text-2xl sm:text-4xl font-bold tracking-[-0.02em] text-[var(--ink)]">
                From problem spec to verified proof, like a real engineering team
              </h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {WORKFLOW_STEPS.map((card) => (
                <div
                  key={card.step}
                  className="rl-launch-card rounded-2xl border border-[var(--line-mid)] bg-[var(--surface)] p-5 space-y-2.5"
                >
                  <span className="font-mono text-xs font-semibold tabular-nums text-[var(--accent)]">
                    {card.step}
                  </span>
                  <h3 className="text-base font-semibold text-[var(--ink)]">{card.title}</h3>
                  <p className="text-[13px] text-[var(--ink-2)] leading-relaxed">{card.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Section 3: Interactive Curriculum Tracks */}
        <section
          id="tracks"
          className="border-b border-[var(--line-soft)] bg-[var(--surface)] py-12 sm:py-16 scroll-mt-20"
        >
          <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="space-y-2 min-w-0">
                <p className="font-mono text-xs font-medium text-[var(--accent)]">
                  Curriculum preview
                </p>
                <h2 className="text-2xl sm:text-4xl font-bold tracking-[-0.02em] text-[var(--ink)]">
                  18 visual tracks built for real software jobs
                </h2>
                <p className="text-xs sm:text-sm font-medium text-[var(--ink-2)] max-w-xl">
                  582 visual lessons, 176 AI lessons, 125 real-time projects, 360 coding problems, and 10 placement mocks.
                </p>
              </div>
              <HairlineFigure
                name="branches"
                size="md"
                label="Interactive curriculum tracks branching across 14 engineering roles"
                className="mx-auto md:!mx-0 !w-[190px] sm:!w-[240px] md:!w-[260px] shrink-0"
              />
            </div>

            <div className="relative">
              <div className="flex flex-nowrap overflow-x-auto no-scrollbar sm:flex-wrap gap-2 pb-1 pr-6 sm:pr-0 sm:pb-0">
                {TRACK_PREVIEWS.map((track) => {
                  const active = track.id === currentTrack.id;
                  return (
                    <button
                      key={track.id}
                      type="button"
                      onClick={() => setActiveTrackId(track.id)}
                      className={`shrink-0 whitespace-nowrap min-h-[42px] sm:min-h-[38px] rounded-xl border px-3.5 text-xs sm:text-[13px] font-semibold cursor-pointer transition-colors ${
                        active
                          ? "border-[var(--accent)] bg-[var(--accent)] text-white"
                          : "border-[var(--line-mid)] bg-[var(--paper)] text-[var(--ink-2)] hover:border-[var(--accent)]/45 hover:text-[var(--ink)]"
                      }`}
                    >
                      {track.label}
                    </button>
                  );
                })}
              </div>
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-y-0 right-0 w-8 bg-gradient-to-l from-[var(--surface)] to-transparent sm:hidden"
              />
            </div>

            <div className="rounded-2xl border border-[var(--line-mid)] bg-[var(--paper)] p-5 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
              <div className="lg:col-span-7 space-y-3 min-w-0">
                <Mark color="indigo">{currentTrack.label}</Mark>
                <h3 className="text-xl sm:text-2xl font-bold tracking-[-0.015em] text-[var(--ink)]">
                  {currentTrack.title}
                </h3>
                <p className="text-sm text-[var(--ink-2)] leading-relaxed">
                  {currentTrack.summary}
                </p>
                <p className="text-xs sm:text-sm font-semibold text-[var(--ink)]">
                  Featured Project:{" "}
                  <span className="text-[var(--accent)]">{currentTrack.projectExample}</span>
                </p>
              </div>
              <div className="lg:col-span-5 rounded-xl border border-[var(--line-mid)] bg-[var(--surface)] p-5 space-y-3.5">
                <ul className="space-y-2 text-[13px] font-semibold text-[var(--ink)]">
                  {currentTrack.skills.map((skill) => (
                    <li key={skill} className="flex items-center gap-2">
                      <CheckCircle2 className="h-4 w-4 text-[var(--success)] shrink-0" />
                      <span>{skill}</span>
                    </li>
                  ))}
                </ul>
                <Button
                  type="button"
                  variant="primary"
                  size="md"
                  onClick={() => onOpenAuth({ portal: "student", studentTab: "register" })}
                  className="w-full min-h-[44px] !rounded-xl"
                >
                  {currentTrack.id === "sql"
                    ? "Start Track 1 (SQL & Data) Free"
                    : "Start Free · Track 1 & Day 1"}
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </div>
        </section>

        {/* Section 4: Verified Outcomes (Resume + Certificate + 4 Highlights) */}
        <section className="border-b border-[var(--line-soft)] bg-[var(--paper)] py-12 sm:py-16">
          <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
            <div className="max-w-2xl space-y-2">
              <p className="font-mono text-xs font-medium text-[var(--accent)]">
                Verified outcomes
              </p>
              <h2 className="text-2xl sm:text-4xl font-bold tracking-[-0.02em] text-[var(--ink)]">
                Graduate with a 92/100 ATS Resume and verified certificate
              </h2>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-stretch">
              {/* Calm ATS Resume Card */}
              <div className="rounded-2xl border border-[var(--line-mid)] bg-[var(--surface)] p-5 flex flex-col justify-between gap-4">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="h-8 w-8 rounded-lg bg-[var(--accent)]/10 text-[var(--accent)] flex items-center justify-center shrink-0">
                      <FileText className="h-4 w-4" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-extrabold text-[var(--ink)] truncate">
                        1-Page ATS Resume Studio
                      </p>
                      <p className="text-[11.5px] text-[var(--ink-3)]">Sample · 92 / 100 ATS READY</p>
                    </div>
                  </div>
                  <Link
                    href="/portfolio/priya_strict"
                    className="text-xs font-bold text-[var(--accent)] hover:underline shrink-0"
                  >
                    Preview →
                  </Link>
                </div>

                <div
                  className="rounded-xl border border-[var(--line-mid)] bg-white text-[#111] p-4 space-y-2 flex-1"
                  style={{ fontFamily: "Georgia, 'Times New Roman', serif" }}
                >
                  <div className="text-center border-b border-[#1B1B4B]/20 pb-2 space-y-0.5">
                    <p className="text-base font-bold tracking-wide text-[#1B1B4B]">PRIYA SHARMA</p>
                    <p className="text-[11px] text-[#333] break-words">
                      +91 98XXX XXXXX | priya@example.edu.in | portfolio/priya_strict
                    </p>
                  </div>
                  <p className="text-[11px] text-[#222] leading-snug">
                    B.Tech CSE · Engineered atomic flash-sale locks &amp; cut SQL P95 latency by 64% (94% test coverage).
                  </p>
                  <div className="grid grid-cols-2 gap-x-4 text-[10.5px] text-[#333] pt-1">
                    <span>• Java, Python, TypeScript</span>
                    <span>• PostgreSQL &amp; Indexing</span>
                    <span>• React, Next.js &amp; APIs</span>
                    <span>• OS, DBMS, CN &amp; OOPs</span>
                  </div>
                </div>
              </div>

              {/* Calm Certificate Card */}
              <div className="rounded-2xl border border-[var(--line-mid)] bg-[var(--surface)] p-5 flex flex-col justify-between gap-4">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="h-8 w-8 rounded-lg bg-[var(--accent)]/10 text-[var(--accent)] flex items-center justify-center shrink-0">
                      <Award className="h-4 w-4" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-extrabold text-[var(--ink)] truncate">
                        Verified Digital Certificate
                      </p>
                      <p className="text-[11.5px] text-[var(--ink-3)]">Issued upon real completion</p>
                    </div>
                  </div>
                  <Link
                    href="/tracks/core_cs"
                    className="text-xs font-bold text-[var(--accent)] hover:underline shrink-0"
                  >
                    Syllabus →
                  </Link>
                </div>

                <div className="rounded-xl border border-[#4F46E5]/20 bg-white text-[#16182E] p-4 flex flex-col justify-between gap-3 flex-1">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-[#1B1B4B]">RoleLoop Verified</span>
                    <span className="font-mono text-[11px] font-semibold tabular-nums text-[#047857]">ID: RL-2026</span>
                  </div>
                  <div className="text-center space-y-1 py-1">
                    <p className="font-mono text-[11px] font-medium text-[#4F46E5]">
                      Engineering readiness
                    </p>
                    <p className="text-lg font-bold text-[#1B1B4B]">Priya Sharma</p>
                    <p className="text-xs text-[#4A4E69]">
                      Full-Stack Engineering &amp; Core CS · Verified Sprint Proof
                    </p>
                  </div>
                  <p className="text-center font-mono text-[11px] text-[#4A4E69] border-t border-[#1B1B4B]/10 pt-2">
                    Sample preview · Unlocks after real milestone
                  </p>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
              {HIGHLIGHT_CARDS.map((feat) => {
                const Icon = feat.icon;
                return (
                  <div
                    key={feat.title}
                    className="rounded-2xl border border-[var(--line-mid)] bg-[var(--surface)] p-4 space-y-2"
                  >
                    <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--accent)]/10 text-[var(--accent)]">
                      <Icon className="h-4 w-4" />
                    </span>
                    <h3 className="text-sm font-extrabold text-[var(--ink)]">{feat.title}</h3>
                    <p className="text-xs text-[var(--ink-2)] leading-relaxed">{feat.desc}</p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Bottom CTA */}
        <section className="bg-[var(--surface)] py-12 sm:py-16">
          <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8">
            <div className="rounded-2xl bg-[#1B1B4B] p-6 sm:p-10 flex flex-col md:flex-row md:items-center justify-between gap-6 text-white">
              <div className="space-y-2 max-w-xl">
                <h2 className="text-2xl sm:text-3xl font-bold tracking-[-0.02em] text-white">
                  Ready to build verified engineering proof?
                </h2>
                <p className="text-sm text-indigo-100/85">
                  Start Track 1 free — no credit card required
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3 shrink-0">
                <Button
                  type="button"
                  size="lg"
                  onClick={() => onOpenAuth({ portal: "student", studentTab: "register" })}
                  className="min-h-[46px] px-6 text-sm !bg-white !text-[#1B1B4B] hover:!bg-[#EEF2FF] !border-transparent font-semibold !rounded-xl"
                >
                  Start for free
                  <ArrowRight className="h-4 w-4" />
                </Button>
                <button
                  type="button"
                  onClick={onOpenPricing}
                  className="btn press min-h-[46px] !bg-white/15 !text-white !border-white/40 hover:!bg-white/25 px-5 text-sm font-semibold !rounded-xl"
                >
                  View Plans
                </button>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Clean, De-duplicated Footer */}
      <footer className="border-t border-[var(--line-soft)] bg-[var(--surface)] text-[var(--ink)]">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 pt-10 pb-[max(2.5rem,env(safe-area-inset-bottom,0px))] space-y-8">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-8">
            <div className="md:col-span-4 space-y-3">
              <Link href="/" aria-label="RoleLoop Home" className="inline-flex items-center no-underline">
                <RoleLoopBrand size={32} />
              </Link>
              <p className="text-xs sm:text-[13px] text-[var(--ink-2)] leading-relaxed max-w-xs">
                Simulated software engineering workplace for students and colleges — 14 roles, 125 projects, and verified proof.
              </p>
              <div className="flex flex-wrap items-center gap-3">
                <a
                  href="mailto:support@roleloop.in"
                  className="text-xs font-bold text-[var(--ink)] underline hover:text-[var(--accent)]"
                >
                  support@roleloop.in
                </a>
                <RoleLoopSocialLinks />
              </div>
            </div>

            <div className="md:col-span-8 grid grid-cols-2 sm:grid-cols-4 gap-6 text-xs sm:text-[13px]">
              <div className="space-y-2">
                <p className="font-extrabold text-[var(--ink)]">Platform</p>
                <ul className="space-y-1.5 text-[var(--ink-2)]">
                  <li>
                    <button type="button" onClick={() => jumpToSection("workflow")} className="hover:text-[var(--ink)] cursor-pointer">
                      How It Works
                    </button>
                  </li>
                  <li>
                    <Link href="/projects" className="hover:text-[var(--ink)]">
                      Projects (125)
                    </Link>
                  </li>
                  <li>
                    <button type="button" onClick={onOpenPricing} className="hover:text-[var(--ink)] cursor-pointer">
                      Pricing
                    </button>
                  </li>
                </ul>
              </div>

              <div className="space-y-2">
                <p className="font-extrabold text-[var(--ink)]">Learning</p>
                <ul className="space-y-1.5 text-[var(--ink-2)]">
                  <li>
                    <Link href="/tracks" className="hover:text-[var(--ink)]">
                      All 18 Tracks
                    </Link>
                  </li>
                  <li>
                    <Link href="/ai-projects" className="hover:text-[var(--ink)]">
                      25 AI Live Labs
                    </Link>
                  </li>
                  <li>
                    <Link href="/mock-tests" className="hover:text-[var(--ink)]">
                      Mock Tests
                    </Link>
                  </li>
                </ul>
              </div>

              <div className="space-y-2">
                <p className="font-extrabold text-[var(--ink)]">Portals</p>
                <ul className="space-y-1.5 text-[var(--ink-2)]">
                  <li>
                    <button
                      type="button"
                      onClick={() => onOpenAuth({ portal: "student", studentTab: "login" })}
                      className="hover:text-[var(--ink)] cursor-pointer"
                    >
                      Student Sign In
                    </button>
                  </li>
                  <li>
                    <Link href="/institution" className="hover:text-[var(--ink)]">
                      Institute Portal
                    </Link>
                  </li>
                  <li>
                    <Link href="/portfolio/priya_strict" className="hover:text-[var(--ink)]">
                      Sample Portfolio
                    </Link>
                  </li>
                  <li>
                    <Link href="/recruiter/VIT-2026" className="hover:text-[var(--ink)]">
                      Recruiter Shortlist
                    </Link>
                  </li>
                </ul>
              </div>

              <div className="space-y-2">
                <p className="font-extrabold text-[var(--ink)]">Company &amp; Legal</p>
                <ul className="space-y-1.5 text-[var(--ink-2)]">
                  <li>
                    <Link href="/about" className="hover:text-[var(--ink)]">About</Link>
                  </li>
                  <li>
                    <Link href="/security" className="hover:text-[var(--ink)]">Security</Link>
                  </li>
                  <li>
                    <Link href="/help" className="hover:text-[var(--ink)]">Help</Link>
                  </li>
                  <li>
                    <Link href="/contact" className="hover:text-[var(--ink)]">Contact</Link>
                  </li>
                  <li>
                    <Link href="/privacy" className="hover:text-[var(--ink)]">Privacy Policy</Link>
                  </li>
                  <li>
                    <Link href="/terms" className="hover:text-[var(--ink)]">Terms of Service</Link>
                  </li>
                  <li>
                    <Link href="/refund" className="hover:text-[var(--ink)]">Refund Policy</Link>
                  </li>
                  <li>
                    <Link href="/cookies" className="hover:text-[var(--ink)]">Cookie Policy</Link>
                  </li>
                </ul>
              </div>
            </div>
          </div>

          <div className="pt-5 border-t border-[var(--line-soft)] flex flex-wrap items-center justify-between gap-3 text-xs text-[var(--ink-3)]">
            <span>&copy; {new Date().getFullYear()} RoleLoop. All rights reserved.</span>
            <span className="font-mono text-[11px]">Encrypted Session Auth</span>
          </div>
        </div>
      </footer>

    </div>
  );
}
