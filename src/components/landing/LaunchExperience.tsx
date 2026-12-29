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
  Download,
  FileText,
  Layers,
  Maximize2,
  Menu,
  Mic,
  Pause,
  Play,
  RotateCcw,
  ShieldCheck,
  Trophy,
  Volume2,
  VolumeX,
  Wrench,
  X,
} from "lucide-react";
import { RoleLoopBrand } from "../roleloop/RoleLoopLogo";
import { useDialogFocusTrap } from "../roleloop/useDialogFocusTrap";
import { RoleLoopSocialLinks } from "./RoleLoopSocialLinks";
import { Button, Mark, ThemeToggle } from "../roleloop/ui";
import { HairlineFigure } from "../ui/HairlineFigure";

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
  const [demoVideoOpen, setDemoVideoOpen] = useState(false);
  const [heroControlsVisible, setHeroControlsVisible] = useState(false);
  const [heroVideoPlaying, setHeroVideoPlaying] = useState(true);
  const [heroVideoMuted, setHeroVideoMuted] = useState(true);
  const heroVideoRef = useRef<HTMLVideoElement>(null);
  const heroUserPausedRef = useRef(false);
  const heroPausedByModalRef = useRef(false);
  const demoVideoOpenRef = useRef(demoVideoOpen);
  demoVideoOpenRef.current = demoVideoOpen;
  const demoDialogRef = useRef<HTMLDivElement>(null);
  const demoCloseBtnRef = useRef<HTMLButtonElement>(null);
  useDialogFocusTrap(demoVideoOpen, demoDialogRef, demoCloseBtnRef, () =>
    setDemoVideoOpen(false)
  );
  const [activeTrackId, setActiveTrackId] =
    useState<(typeof TRACK_PREVIEWS)[number]["id"]>("backend");
  const navRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const vid = heroVideoRef.current;
    if (!vid) return;
    vid.muted = true;
    const playRes = vid.play();
    if (playRes && typeof playRes.catch === "function") {
      playRes.catch(() => setHeroVideoPlaying(false));
    }

    if (typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry || !heroVideoRef.current) return;
        if (!entry.isIntersecting) {
          if (!heroVideoRef.current.paused) heroVideoRef.current.pause();
        } else if (!heroUserPausedRef.current && !demoVideoOpenRef.current) {
          const p = heroVideoRef.current.play();
          if (p && typeof p.catch === "function") p.catch(() => {});
        }
      },
      { threshold: 0.1 }
    );
    io.observe(vid);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    const vid = heroVideoRef.current;
    if (!vid) return;
    if (demoVideoOpen) {
      if (!vid.paused) {
        heroPausedByModalRef.current = true;
        vid.pause();
      }
    } else if (heroPausedByModalRef.current && !heroUserPausedRef.current) {
      heroPausedByModalRef.current = false;
      const p = vid.play();
      if (p && typeof p.catch === "function") p.catch(() => {});
    }
  }, [demoVideoOpen]);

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
        setDemoVideoOpen(false);
      }
    }
    document.addEventListener("mousedown", handleOutside);
    window.addEventListener("keydown", handleEsc, true);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      window.removeEventListener("keydown", handleEsc, true);
    };
  }, []);

  function handleHeroVideoClick() {
    setHeroControlsVisible(true);
    const vid = heroVideoRef.current;
    if (vid && vid.paused) {
      heroUserPausedRef.current = false;
      const p = vid.play();
      if (p && typeof p.catch === "function") p.catch(() => {});
      setHeroVideoPlaying(true);
    }
  }

  function handleToggleHeroPlay(e: React.MouseEvent) {
    e.stopPropagation();
    setHeroControlsVisible(true);
    const vid = heroVideoRef.current;
    if (!vid) return;
    if (vid.paused) {
      heroUserPausedRef.current = false;
      const p = vid.play();
      if (p && typeof p.catch === "function") p.catch(() => {});
      setHeroVideoPlaying(true);
    } else {
      heroUserPausedRef.current = true;
      vid.pause();
      setHeroVideoPlaying(false);
    }
  }

  function handleToggleHeroMute(e: React.MouseEvent) {
    e.stopPropagation();
    setHeroControlsVisible(true);
    const vid = heroVideoRef.current;
    if (!vid) return;
    const nextMuted = !vid.muted;
    vid.muted = nextMuted;
    setHeroVideoMuted(nextMuted);
    if (!nextMuted && vid.paused) {
      heroUserPausedRef.current = false;
      const p = vid.play();
      if (p && typeof p.catch === "function") p.catch(() => {});
      setHeroVideoPlaying(true);
    }
  }

  function handleRestartHeroVideo(e: React.MouseEvent) {
    e.stopPropagation();
    setHeroControlsVisible(true);
    const vid = heroVideoRef.current;
    if (!vid) return;
    heroUserPausedRef.current = false;
    vid.currentTime = 0;
    const p = vid.play();
    if (p && typeof p.catch === "function") p.catch(() => {});
    setHeroVideoPlaying(true);
  }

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
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onOpenAuth({ portal: "institute", instituteTab: "login" });
                }}
                className="btn press min-h-[44px] text-xs font-bold justify-center"
              >
                Institute Portal
              </button>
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
                <p className="hidden sm:block font-mono text-xs font-medium text-[var(--accent)]">
                  Simulated engineering workplace · 14 roles
                </p>

                <h1 className="text-[28px] sm:text-5xl lg:text-[52px] font-bold leading-[1.08] tracking-[-0.025em] text-[var(--ink)]">
                  Real Company Workflow
                  <span className="block text-[var(--accent)] mt-0.5 sm:mt-1">
                    Zero Toy Clones
                  </span>
                </h1>

                <p className="text-[14px] sm:text-base text-[var(--ink-2)] leading-snug sm:leading-relaxed max-w-lg">
                  Learn visually from day one, pick a roadmap for your year, and build real software projects
                  <span className="hidden sm:inline"> across 14 team roles—with browser IDEs, code audits, and verified portfolio proof</span>.
                </p>

                <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-2.5 pt-0.5 sm:pt-1">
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
                  <Button
                    type="button"
                    size="lg"
                    onClick={() => onOpenAuth({ portal: "institute", instituteTab: "login" })}
                    className="hidden sm:inline-flex w-full sm:w-auto justify-center min-h-[46px] px-5 text-sm font-semibold !rounded-xl"
                  >
                    <Building2 className="h-4 w-4 text-[var(--accent)]" />
                    Institute Portal
                  </Button>
                </div>

                <p className="sm:hidden text-center text-[13px] font-medium text-[var(--ink-2)] pt-0.5">
                  Already have an account?{" "}
                  <button
                    type="button"
                    onClick={() => onOpenAuth({ portal: "student", studentTab: "login" })}
                    className="font-bold text-[var(--accent)] underline underline-offset-2 cursor-pointer"
                  >
                    Sign in
                  </button>
                </p>

                <p className="hidden sm:block text-xs font-medium text-[var(--ink-3)] leading-relaxed">
                  Zero coding experience needed for Day 1 — Track 1 (57 SQL lessons) &amp; Project 1 Days 1–5 are free. Runs in your browser on 4GB lab PCs.
                </p>
              </div>

              {/* Right Video Showcase (clean frame, zero fake waveform/traffic lights) */}
              <div id="showcase" className="lg:col-span-7 min-w-0 scroll-mt-24">
                <div className="rounded-2xl border border-[var(--line-mid)] bg-[var(--surface)] shadow-[0_18px_48px_-24px_rgba(22,24,46,0.22)] dark:shadow-[0_22px_52px_-20px_rgba(0,0,0,0.6)] overflow-hidden">
                  <div className="flex items-center justify-between gap-2 px-3.5 sm:px-4 py-2.5 border-b border-[var(--line-soft)] bg-[var(--surface)]">
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--ink)]">
                      <Play className="h-3.5 w-3.5 text-[var(--accent)] shrink-0" />
                      <span>Inside RoleLoop</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => setDemoVideoOpen(true)}
                      aria-label="Open full-screen walkthrough video"
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--line-mid)] bg-[var(--paper)] px-2.5 min-h-[32px] text-[11px] font-bold text-[var(--ink)] hover:border-[var(--accent)]/45 hover:text-[var(--accent)] cursor-pointer transition-colors"
                    >
                      <Maximize2 className="h-3 w-3" />
                      Full View
                    </button>
                  </div>

                  <div
                    onClick={handleHeroVideoClick}
                    className="relative bg-[#070913] w-full flex items-center justify-center cursor-pointer overflow-hidden select-none"
                  >
                    <video
                      ref={heroVideoRef}
                      src="/demo-walkthrough.mp4"
                      poster="/demo-poster.jpg"
                      autoPlay
                      muted={heroVideoMuted}
                      loop
                      playsInline
                      preload="metadata"
                      disablePictureInPicture
                      disableRemotePlayback
                      aria-label="Inside RoleLoop 4K Launch Walkthrough"
                      onPlay={() => setHeroVideoPlaying(true)}
                      onPause={() => setHeroVideoPlaying(false)}
                      onVolumeChange={(e) => setHeroVideoMuted(e.currentTarget.muted)}
                      className="w-full aspect-video max-h-[56svh] sm:max-h-[64svh] object-contain block bg-[#070913]"
                    />
                    {heroControlsVisible && (
                      <div
                        role="group"
                        aria-label="Hero walkthrough video controls"
                        onClick={(e) => e.stopPropagation()}
                        className="absolute bottom-2.5 left-2.5 z-20 inline-flex items-center gap-1.5 rounded-full border border-[var(--line-mid)] bg-[var(--surface)]/95 backdrop-blur-sm px-2 py-1 shadow-[var(--sh)]"
                      >
                        <button
                          type="button"
                          onClick={handleToggleHeroPlay}
                          aria-label={heroVideoPlaying ? "Pause walkthrough video" : "Play walkthrough video"}
                          className="inline-flex items-center gap-1 min-h-[36px] sm:min-h-0 rounded-full bg-[var(--accent)] px-2.5 py-1 text-[11px] font-bold text-white cursor-pointer"
                        >
                          {heroVideoPlaying ? (
                            <Pause className="h-3 w-3 shrink-0" />
                          ) : (
                            <Play className="h-3 w-3 shrink-0" />
                          )}
                          <span>{heroVideoPlaying ? "Pause" : "Play"}</span>
                        </button>
                        <button
                          type="button"
                          onClick={handleRestartHeroVideo}
                          aria-label="Restart walkthrough video"
                          title="Restart video"
                          className="inline-flex h-9 w-9 sm:h-6 sm:w-6 items-center justify-center rounded-full border border-[var(--line-mid)] bg-[var(--paper)] text-[var(--ink)] hover:text-[var(--accent)] cursor-pointer"
                        >
                          <RotateCcw className="h-3 w-3 shrink-0" />
                        </button>
                        <button
                          type="button"
                          onClick={handleToggleHeroMute}
                          aria-label={heroVideoMuted ? "Unmute calm soundtrack" : "Mute walkthrough audio"}
                          title={heroVideoMuted ? "Turn calm sound on" : "Mute sound"}
                          className="inline-flex h-9 w-9 sm:h-6 sm:w-6 items-center justify-center rounded-full border border-[var(--line-mid)] bg-[var(--paper)] text-[var(--ink)] hover:text-[var(--accent)] cursor-pointer"
                        >
                          {heroVideoMuted ? (
                            <VolumeX className="h-3 w-3 shrink-0" />
                          ) : (
                            <Volume2 className="h-3 w-3 shrink-0" />
                          )}
                        </button>
                      </div>
                    )}
                  </div>
                </div>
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
                  className="rounded-2xl border border-[var(--line-mid)] bg-[var(--surface)] p-5 space-y-2.5"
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
                    <button
                      type="button"
                      onClick={() => onOpenAuth({ portal: "institute", instituteTab: "login" })}
                      className="hover:text-[var(--ink)] cursor-pointer"
                    >
                      Institute Portal
                    </button>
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

      {/* Full-Screen Demo Video Dialog */}
      {demoVideoOpen && (
        <div
          ref={demoDialogRef}
          tabIndex={-1}
          role="dialog"
          aria-modal="true"
          aria-label="Inside RoleLoop Full-Screen Product Tour"
          onClick={(e) => {
            if (e.target === e.currentTarget) setDemoVideoOpen(false);
          }}
          onKeyDown={(e) => {
            if (e.key === "Escape") {
              e.preventDefault();
              e.stopPropagation();
              setDemoVideoOpen(false);
            }
          }}
          className="fixed inset-0 z-[90] flex items-center justify-center bg-black/75 backdrop-blur-sm p-2 sm:p-6"
        >
          <div className="w-full max-w-4xl max-h-[94dvh] flex flex-col rounded-2xl border border-[var(--line-mid)] bg-[var(--surface)] shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between gap-3 border-b border-[var(--line-soft)] bg-[var(--surface)] px-4 py-2.5 shrink-0">
              <span className="text-xs sm:text-sm font-bold text-[var(--ink)] truncate">
                Inside RoleLoop — Full Product Walkthrough
              </span>
              <button
                ref={demoCloseBtnRef}
                type="button"
                aria-label="Close demo video"
                onClick={() => setDemoVideoOpen(false)}
                className="inline-flex h-9 w-9 sm:h-8 sm:w-8 items-center justify-center rounded-lg border border-[var(--line-mid)] bg-[var(--paper)] text-[var(--ink)] hover:text-[var(--accent)] shrink-0 focus:outline-none focus:ring-2 focus:ring-[var(--accent)] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="bg-[#070913] flex-1 min-h-0 flex items-center justify-center overflow-hidden">
              <video
                src="/demo-walkthrough.mp4"
                poster="/demo-poster.jpg"
                controls
                autoPlay
                muted
                loop
                playsInline
                preload="metadata"
                disableRemotePlayback
                aria-label="RoleLoop Demo Walkthrough Video"
                className="w-full h-full max-h-[68dvh] aspect-video object-contain block bg-[#070913]"
              />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--line-soft)] bg-[var(--paper)] px-4 py-2.5 shrink-0">
              <p className="text-[11px] sm:text-xs text-[var(--ink-2)]">
                Track 1 (57 SQL lessons) &amp; Project 1 Days 1–5 are free.
              </p>
              <div className="flex items-center gap-2 shrink-0">
                <a
                  href="/demo-walkthrough.mp4"
                  download="RoleLoop-Launch-4K.mp4"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--line-mid)] bg-[var(--surface)] px-3 h-9 text-xs font-bold text-[var(--ink)] hover:text-[var(--accent)] no-underline"
                >
                  <Download className="h-3.5 w-3.5 shrink-0" />
                  Download
                </a>
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  onClick={() => {
                    setDemoVideoOpen(false);
                    onOpenAuth({ portal: "student", studentTab: "register" });
                  }}
                >
                  Start Free
                  <ArrowRight className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
