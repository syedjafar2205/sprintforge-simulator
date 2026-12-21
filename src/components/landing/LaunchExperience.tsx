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
  Database,
  Download,
  FileText,
  GitBranch,
  GraduationCap,
  Layers,
  Lock,
  Maximize2,
  Menu,
  Mic,
  Pause,
  Play,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Trophy,
  Users,
  Volume2,
  VolumeX,
  Wrench,
  X,
} from "lucide-react";
import { RoleLoopBrand, RoleLoopLogo } from "../roleloop/RoleLoopLogo";
import { RoleLoopIsoIcon, type IsoIconName } from "../roleloop/RoleLoopIsoIcon";
import { PWA_INSTALL_TRIGGER_EVENT } from "../roleloop/PwaInstallPrompt";
import {
  checkPwaInstalledAsync,
  isPwaInstalledSync,
  PWA_INSTALLED_EVENT,
} from "@/lib/pwa-install-state";
import { useDialogFocusTrap } from "../roleloop/useDialogFocusTrap";
import { RoleLoopSocialLinks } from "./RoleLoopSocialLinks";
import { LaunchIsoInteractiveStudio, LaunchIsoStepArt } from "./LaunchIsoIllustrations";
import { Button, Label, Mark, ThemeToggle } from "../roleloop/ui";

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
    skills: ["99 Java Visual Lessons", "120 Java Coding Arena Qs", "Browser Java Runner", "Timed Backend Exams"],
  },
  {
    id: "python",
    label: "Python & AI",
    title: "Python Core, Algorithms, Machine Learning & 25 AI Live Labs",
    summary:
      "Master Python fundamentals and ML/LLM tracks visually, run Python inside WebAssembly, and test 25 real-time AI Live Labs in your browser.",
    projectExample: "AI Live #1 & #2: Hybrid RAG Search & Prompt Injection Firewall",
    skills: ["98 Python Visual Lessons", "120 Python Coding Arena Qs", "In-Browser Python WASM", "25 AI Live Labs (Pro)"],
  },
  {
    id: "sql",
    label: "SQL & Data",
    title: "Interactive PostgreSQL Tables, Joins & Query Execution",
    summary:
      "Watch database rows filter, join, group, and update live in SQL Visual Lessons (Track 1 Free!), then practice real SQL queries in the playground.",
    projectExample: "UPI PulseGuard: Failed Payment & Double-Debit Ledger",
    skills: ["57 SQL Visual Lessons (Free!)", "120 SQL Coding Arena Qs", "Live Browser SQL Studio", "Joins & Aggregations"],
  },
  {
    id: "frontend",
    label: "React & UI",
    title: "HTML, CSS, JavaScript, TypeScript & React Interfaces",
    summary:
      "Understand web layout, state, and async UI visually, preview live HTML/CSS changes inside the studio, and fix responsive bugs across phones.",
    projectExample: "PulseCare Triage: Clinic Double-Book & Waitlist Manager",
    skills: ["HTML/CSS & React Tracks", "Live Browser UI Preview", "Mobile Viewport Checks", "Design Specs Lab"],
  },
  {
    id: "sysdesign",
    label: "System Design",
    title: "Queues, Rate Limiters, Caches & Production Reliability",
    summary:
      "Watch animated isometric system diagrams trace traffic through load balancers, caches, queues, and databases step by step.",
    projectExample: "CrowdPass Queue: Fair Ticket Hold & Scalper Shield",
    skills: ["41 Isometric Visual Lessons", "Rate Limiters & Caches", "Async Queues & Retries", "Scaling Trade-offs"],
  },
  {
    id: "qa",
    label: "Security & Mocks",
    title: "Code Audit, Edge-Case Testing & 10 MNC Placement Mocks",
    summary:
      "Inspect code quality reports, audit PR security in Code & PR Lab, clear CI gates, and practice 300 real MNC placement questions.",
    projectExample: "AI Live #9: AI PR Security & Bug-Patch Verifier",
    skills: ["QA & Security Visual Track", "Code Audit & CI Gate", "10 Qualifier Mocks (300 Qs)", "Mock Interview Prep"],
  },
] as const;

const MARQUEE_ITEMS = [
  { role: "Backend APIs", stack: "Node · Java · REST" },
  { role: "PostgreSQL DBA", stack: "Locks · Indexes · ACID" },
  { role: "Frontend UI", stack: "React · Accessibility · CSS" },
  { role: "Security Audit", stack: "OWASP · IDOR · CSRF" },
  { role: "QA Automation", stack: "Edge Cases · Regression" },
  { role: "System Design", stack: "Queues · Cache · Scale" },
  { role: "Python & AI", stack: "WASM Runtime · Eval" },
  { role: "SRE Telemetry", stack: "Logs · Latency · Alerts" },
  { role: "Product Spec", stack: "Acceptance Criteria" },
  { role: "Release Lead", stack: "PR Gate · Versioning" },
] as const;

const ROLE_CONTEXT_PILLS = [
  { id: "be", label: "Backend API", deliverable: "Validates inputs, idempotency & transaction safety." },
  { id: "fe", label: "Frontend UI", deliverable: "Handles loading states, validation & mobile polish." },
  { id: "sql", label: "SQL DBA", deliverable: "Writes atomic migrations, joins & index tuning." },
  { id: "sec", label: "Security", deliverable: "Patches auth bypasses, XSS & injection boundaries." },
  { id: "qa", label: "QA Engineer", deliverable: "Automates boundary tests & regression coverage." },
  { id: "sre", label: "SRE & Ops", deliverable: "Inspects error traces, healthchecks & latency spikes." },
  { id: "po", label: "Product Spec", deliverable: "Defines acceptance criteria & sprint scope." },
] as const;

function FlipNavLabel({ text }: { text: string }) {
  return (
    <span className="rl-nav-flip">
      <span className="rl-nav-flip-inner">
        <span>{text}</span>
        <span aria-hidden="true">{text}</span>
      </span>
    </span>
  );
}

export function LaunchExperience({
  onOpenAuth,
  onOpenPricing,
  sessionNotice,
}: LaunchExperienceProps) {
  const [openMenu, setOpenMenu] = useState<"platform" | "resources" | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [isAppInstalled, setIsAppInstalled] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    setIsAppInstalled(isPwaInstalledSync());
    void checkPwaInstalledAsync().then((installed) => {
      if (installed) setIsAppInstalled(true);
    });
    const onInstalled = () => setIsAppInstalled(true);
    window.addEventListener(PWA_INSTALLED_EVENT, onInstalled);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener(PWA_INSTALLED_EVENT, onInstalled);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);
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
  const [activeRolePillId, setActiveRolePillId] =
    useState<(typeof ROLE_CONTEXT_PILLS)[number]["id"]>("be");
  const navRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const vid = heroVideoRef.current;
    if (!vid) return;
    vid.muted = true;
    const playRes = vid.play();
    if (playRes && typeof playRes.catch === "function") {
      playRes.catch(() => {
        setHeroVideoPlaying(false);
      });
    }

    if (typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry || !heroVideoRef.current) return;
        if (!entry.isIntersecting) {
          if (!heroVideoRef.current.paused) {
            heroVideoRef.current.pause();
          }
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

  function handleHeroVideoClick() {
    setHeroControlsVisible(true);
    const vid = heroVideoRef.current;
    if (vid && vid.paused) {
      heroUserPausedRef.current = false;
      const p = vid.play();
      if (p && typeof p.catch === "function") {
        p.catch(() => {});
      }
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
      if (p && typeof p.catch === "function") {
        p.catch(() => {});
      }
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
    if (p && typeof p.catch === "function") {
      p.catch(() => {});
    }
    setHeroVideoPlaying(true);
  }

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

  useEffect(() => {
    if (typeof window === "undefined") return;
    const nodes = Array.from(document.querySelectorAll<HTMLElement>(".rl-reveal"));
    if (nodes.length === 0) return;
    const revealVisible = () => {
      const vh = window.innerHeight || 800;
      for (const n of nodes) {
        const rect = n.getBoundingClientRect();
        if (rect.top <= vh + 40) {
          n.classList.add("rl-reveal-in");
        }
      }
    };
    revealVisible();
    if (typeof IntersectionObserver === "undefined") {
      nodes.forEach((n) => n.classList.add("rl-reveal-in"));
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            entry.target.classList.add("rl-reveal-in");
            observer.unobserve(entry.target);
          }
        }
      },
      { threshold: 0.06, rootMargin: "0px 0px -20px 0px" }
    );
    nodes.forEach((n) => observer.observe(n));
    const safetyTimer = window.setTimeout(() => {
      nodes.forEach((n) => n.classList.add("rl-reveal-in"));
    }, 900);
    return () => {
      observer.disconnect();
      window.clearTimeout(safetyTimer);
    };
  }, []);

  function jumpToSection(id: string) {
    setOpenMenu(null);
    setMobileMenuOpen(false);
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }

  const currentTrack =
    TRACK_PREVIEWS.find((t) => t.id === activeTrackId) ?? TRACK_PREVIEWS[0];
  const currentRolePill =
    ROLE_CONTEXT_PILLS.find((r) => r.id === activeRolePillId) ?? ROLE_CONTEXT_PILLS[0];

  return (
    <div className="min-h-dvh bg-[var(--paper)] text-[var(--ink)] flex flex-col overflow-x-clip">
      {/* Sticky Architectural Launch Navbar */}
      <header
        ref={navRef}
        className="sticky top-0 z-40 w-full border-b border-[var(--line-mid)] bg-[var(--surface)]/95 backdrop-blur-md pt-[env(safe-area-inset-top)]"
      >
        <div className="max-w-[1440px] mx-auto w-full h-[64px] sm:h-[74px] px-2.5 min-[400px]:px-4 sm:px-4 lg:px-8 flex items-center justify-between gap-1.5 sm:gap-2 lg:gap-4 relative">
          {/* Brand Logo */}
          <Link
            href="/"
            className="flex items-center no-underline shrink-0"
            aria-label="RoleLoop Home"
          >
            <span className="inline-flex lg:hidden">
              <RoleLoopBrand size={30} compact />
            </span>
            <span className="hidden lg:inline-flex">
              <RoleLoopBrand size={38} />
            </span>
          </Link>

          {/* Center Navigation Pill Capsule */}
          <nav
            aria-label="Primary launch navigation"
            className="hidden md:flex items-center gap-1 rounded-full border border-[var(--line-mid)] bg-[var(--paper-2)] p-1 text-sm font-bold shadow-[var(--sh-sm)]"
          >
            {/* Platform Dropdown Trigger */}
            <div className="relative">
              <button
                type="button"
                aria-expanded={openMenu === "platform"}
                onClick={() =>
                  setOpenMenu((prev) => (prev === "platform" ? null : "platform"))
                }
                className={`inline-flex items-center gap-1.5 rounded-full px-2.5 lg:px-4 py-2 transition-colors ${
                  openMenu === "platform"
                    ? "bg-[var(--surface)] border border-[var(--line-mid)] shadow-[var(--sh-sm)] text-[var(--accent)]"
                    : "border border-transparent text-[var(--ink-2)] hover:text-[var(--ink)] hover:bg-[var(--surface)]/80"
                }`}
              >
                <FlipNavLabel text="Platform" />
                <ChevronDown
                  className={`h-4 w-4 transition-transform duration-150 ${
                    openMenu === "platform" ? "rotate-180" : ""
                  }`}
                />
              </button>

              {openMenu === "platform" && (
                <div className="rl-dropdown-enter absolute left-0 top-[calc(100%+12px)] w-[430px] max-w-[calc(100vw-2rem)] rounded-[var(--r-lg)] border border-[var(--line-mid)] bg-[var(--surface)] p-3.5 shadow-[var(--sh-lg)] z-50 space-y-2">
                  <div className="flex items-center justify-between px-2 pb-1.5 border-b border-[var(--line-soft)]">
                    <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-[var(--ink-3)]">
                      Inside RoleLoop Platform
                    </span>
                    <Mark color="indigo" className="!text-[10px] !py-0.5">
                      Browser IDE Ready
                    </Mark>
                  </div>
                  <div className="space-y-1">
                    {[
                      {
                        icon: Layers,
                        title: "14-Role Engineering Simulator",
                        desc: "Pick your live project & role after a guided tour across 14 squad seats",
                        action: () => jumpToSection("workflow"),
                      },
                      {
                        icon: Code2,
                        title: "100 Core Projects + 25 AI Live Labs",
                        desc: "Ship Project #1 in 5 days, then unlock 99 Core Projects & 25 Real-Time AI Live Labs",
                        href: "/projects",
                      },
                      {
                        icon: Wrench,
                        title: "RoleLoop Work Tools",
                        desc: "Sprint Board, Design Specs, Code & PR Lab, SQL Studio, Test Runner & Error Monitor",
                        action: () => jumpToSection("showcase"),
                      },
                      {
                        icon: ShieldCheck,
                        title: "Code Audit, Exams & Mocks",
                        desc: "Automated quality gates, 12 Skill Assessments & 10 Qualifier Mocks (300 Qs)",
                        action: () => jumpToSection("workflow"),
                      },
                      {
                        icon: BookOpen,
                        title: "Visual Learning Studio",
                        desc: "Interactive step-by-step Java, Python, SQL & UI tracks",
                        action: () => jumpToSection("tracks"),
                      },
                    ].map((item) => {
                      const Icon = item.icon;
                      const inner = (
                        <>
                          <span className="h-9 w-9 rounded-[var(--r-sm)] border border-[#4F46E5]/20 bg-[#EEF2FF] dark:bg-[#312E81]/50 dark:border-[#6366F1]/35 flex items-center justify-center shrink-0 text-[#4F46E5] dark:text-[#A5B4FC]">
                            <Icon className="h-4.5 w-4.5" />
                          </span>
                          <span className="min-w-0">
                            <span className="block text-[13px] font-bold text-[var(--ink)]">
                              {item.title}
                            </span>
                            <span className="block text-xs font-medium text-[var(--ink-2)] leading-snug">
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
                            className="press w-full text-left flex items-start gap-3 rounded-[var(--r)] p-2.5 border border-transparent hover:border-[var(--line-mid)] hover:bg-[var(--paper-2)] transition-colors no-underline"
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
                          className="press w-full text-left flex items-start gap-3 rounded-[var(--r)] p-2.5 border border-transparent hover:border-[var(--line-mid)] hover:bg-[var(--paper-2)] transition-colors"
                        >
                          {inner}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* Resources 2-Column Dropdown Trigger with Visual Preview Cards */}
            <div className="relative">
              <button
                type="button"
                aria-expanded={openMenu === "resources"}
                onClick={() =>
                  setOpenMenu((prev) => (prev === "resources" ? null : "resources"))
                }
                className={`inline-flex items-center gap-1.5 rounded-full px-2.5 lg:px-4 py-2 transition-colors ${
                  openMenu === "resources"
                    ? "bg-[var(--surface)] border border-[var(--line-mid)] shadow-[var(--sh-sm)] text-[var(--accent)]"
                    : "border border-transparent text-[var(--ink-2)] hover:text-[var(--ink)] hover:bg-[var(--surface)]/80"
                }`}
              >
                <FlipNavLabel text="Resources" />
                <ChevronDown
                  className={`h-4 w-4 transition-transform duration-150 ${
                    openMenu === "resources" ? "rotate-180" : ""
                  }`}
                />
              </button>

              {openMenu === "resources" && (
                <div className="rl-dropdown-enter absolute left-0 top-[calc(100%+12px)] w-[580px] max-w-[calc(100vw-2rem)] rounded-[var(--r-lg)] border border-[var(--line-mid)] bg-[var(--surface)] p-4 shadow-[var(--sh-lg)] z-50 grid grid-cols-12 gap-4">
                  <div className="col-span-7 space-y-2 border-r border-[var(--line-soft)] pr-4">
                    <p className="font-mono text-[10.5px] font-bold uppercase tracking-wider text-[var(--ink-3)]">
                      Explore Live Work
                    </p>
                    <Link
                      href="/portfolio/priya_strict"
                      onClick={() => setOpenMenu(null)}
                      className="press flex items-start gap-3 rounded-[var(--r)] border border-transparent hover:border-[var(--line-mid)] p-2.5 hover:bg-[var(--paper-2)] no-underline text-[var(--ink)] transition-colors"
                    >
                      <span className="h-8 w-8 rounded-[var(--r-sm)] border border-[#4F46E5]/20 bg-[#EEF2FF] dark:bg-[#312E81]/50 dark:border-[#6366F1]/35 flex items-center justify-center shrink-0">
                        <Award className="h-4 w-4 text-[#4F46E5] dark:text-[#A5B4FC]" />
                      </span>
                      <span>
                        <span className="block text-[13px] font-bold">
                          Sample Student Portfolio
                        </span>
                        <span className="block text-xs font-medium text-[var(--ink-2)]">
                          Inspect verified PRs &amp; ATS resume bullets
                        </span>
                      </span>
                    </Link>
                    <Link
                      href="/recruiter/VIT-2026"
                      onClick={() => setOpenMenu(null)}
                      className="press flex items-start gap-3 rounded-[var(--r)] border border-transparent hover:border-[var(--line-mid)] p-2.5 hover:bg-[var(--paper-2)] no-underline text-[var(--ink)] transition-colors"
                    >
                      <span className="h-8 w-8 rounded-[var(--r-sm)] border border-[#7C3AED]/20 bg-[#F5F3FF] dark:bg-[#4C1D95]/50 dark:border-[#8B5CF6]/35 flex items-center justify-center shrink-0">
                        <Building2 className="h-4 w-4 text-[#7C3AED] dark:text-[#C4B5FD]" />
                      </span>
                      <span>
                        <span className="block text-[13px] font-bold">
                          Recruiter Shortlist Portal
                        </span>
                        <span className="block text-xs font-medium text-[var(--ink-2)]">
                          Rank campus cohorts by real JD fit &amp; scores
                        </span>
                      </span>
                    </Link>
                  </div>

                  <div className="col-span-5 space-y-2">
                    <p className="font-mono text-[10.5px] font-extrabold uppercase tracking-wider text-[var(--ink-3)] px-1">
                      Curriculum Tracks
                    </p>
                    <div className="space-y-1">
                      {TRACK_PREVIEWS.map((track) => (
                        <button
                          key={track.id}
                          type="button"
                          onClick={() => {
                            setActiveTrackId(track.id);
                            jumpToSection("tracks");
                          }}
                          className="w-full text-left rounded-[var(--r-sm)] px-2.5 py-1.5 text-[12.5px] font-bold text-[var(--ink-2)] hover:text-[var(--ink)] hover:bg-[var(--paper-2)] transition-colors"
                        >
                          {track.label}
                        </button>
                      ))}
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setOpenMenu(null);
                        onOpenAuth({ portal: "institute", instituteTab: "apply" });
                      }}
                      className="w-full text-left rounded-[var(--r-sm)] px-2.5 py-1.5 text-[12.5px] font-extrabold text-[var(--accent)] hover:bg-[var(--paper-2)]"
                    >
                      Campus Pilot Licensing &rarr;
                    </button>
                    <div className="pt-2 mt-1 border-t border-[var(--line-soft)] flex flex-wrap gap-x-3 gap-y-1 px-2 text-[11.5px] font-bold">
                      <Link href="/about" onClick={() => setOpenMenu(null)} className="text-[var(--ink-2)] hover:text-[var(--ink)]">
                        About
                      </Link>
                      <Link href="/security" onClick={() => setOpenMenu(null)} className="text-[var(--ink-2)] hover:text-[var(--ink)]">
                        Security
                      </Link>
                      <Link href="/help" onClick={() => setOpenMenu(null)} className="text-[var(--ink-2)] hover:text-[var(--ink)]">
                        Help
                      </Link>
                      <Link href="/press" onClick={() => setOpenMenu(null)} className="text-[var(--ink-2)] hover:text-[var(--ink)]">
                        Press
                      </Link>
                      <Link href="/contact" onClick={() => setOpenMenu(null)} className="text-[var(--ink-2)] hover:text-[var(--ink)]">
                        Contact
                      </Link>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Pricing Modal Trigger */}
            <button
              type="button"
              onClick={() => {
                setOpenMenu(null);
                onOpenPricing();
              }}
              className="inline-flex items-center rounded-full px-2.5 lg:px-4 py-2 border border-transparent text-[var(--ink-2)] hover:text-[var(--ink)] hover:bg-[var(--surface)]/80 transition-colors"
            >
              <FlipNavLabel text="Pricing" />
            </button>
          </nav>

          {/* Right Action Cluster (~18% enlarged on sm+, compact on 360px mobile) */}
          <div className="flex items-center gap-1 sm:gap-2.5 shrink-0">
            {!isAppInstalled && (
              <button
                type="button"
                onClick={() => window.dispatchEvent(new Event(PWA_INSTALL_TRIGGER_EVENT))}
                aria-label="Install RoleLoop App"
                title="Install RoleLoop App to Home Screen"
                className="btn press lg:hidden !h-10 !w-10 !p-0 !rounded-full shrink-0"
              >
                <Download className="h-4 w-4 text-[var(--accent)]" />
              </button>
            )}
            <Button
              type="button"
              variant="primary"
              size="md"
              aria-label="Sign Up / Sign In"
              onClick={() => onOpenAuth({ portal: "student", studentTab: "login" })}
              className="!h-10 sm:!h-11 !px-2.5 md:!px-3.5 lg:!px-5 text-[11px] sm:text-xs lg:text-sm !rounded-full whitespace-nowrap"
            >
              <span className="hidden sm:inline">Sign Up / Sign In</span>
              <span className="sm:hidden">Sign Up / In</span>
              <ArrowRight className="hidden lg:inline h-4 w-4" />
            </Button>
            <ThemeToggle className="!h-10 sm:!h-11 !px-2 sm:!px-3.5 text-xs sm:text-sm !rounded-full" />
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="Toggle navigation menu"
              className="btn press md:hidden !h-10 !w-10 !p-0 !rounded-full shrink-0"
            >
              {mobileMenuOpen ? <X className="h-4.5 w-4.5 sm:h-5 sm:w-5" /> : <Menu className="h-4.5 w-4.5 sm:h-5 sm:w-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Drawer Menu (< 768px) */}
        {mobileMenuOpen && (
          <div className="md:hidden border-t border-[var(--line-mid)] bg-[var(--surface)] px-4 py-3.5 space-y-2.5 shadow-[var(--sh)]">
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => jumpToSection("workflow")}
                className="btn press !h-10 text-sm justify-center"
              >
                Platform
              </button>
              <button
                type="button"
                onClick={() => jumpToSection("tracks")}
                className="btn press !h-10 text-sm justify-center"
              >
                Tracks
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onOpenPricing();
                }}
                className="btn press !h-10 text-sm justify-center"
              >
                <Sparkles className="h-4 w-4 text-[#4F46E5] dark:text-[#818CF8]" />
                Pricing
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onOpenAuth({ portal: "student", studentTab: "login" });
                }}
                className="btn btn-primary press !h-10 text-sm justify-center !border-transparent"
              >
                Sign Up / Sign In
              </button>
            </div>
          </div>
        )}
      </header>

      <main id="main-content" className="flex-1 w-full">
        {/* Session Notice Banner */}
        {sessionNotice && (
          <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 pt-4">
            <div className="rounded-[var(--r)] border border-[var(--line-mid)] border-l-4 border-l-[#4F46E5] bg-[var(--surface)] px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm font-bold text-[var(--ink)] shadow-[var(--sh-sm)]">
              <span>
                {sessionNotice === "session_expired"
                  ? "Session Expired — You were logged out after 5 minutes of inactivity. Sign in again to continue."
                  : "Create your free student account (10 sec) to start Track 1 — or log in if you already have one."}
              </span>
              <button
                type="button"
                onClick={() =>
                  onOpenAuth({
                    portal: "student",
                    studentTab: sessionNotice === "session_expired" ? "login" : "register",
                  })
                }
                className="underline font-extrabold text-[var(--accent)]"
              >
                {sessionNotice === "session_expired" ? "Open Sign In →" : "Start Free Account →"}
              </button>
            </div>
          </div>
        )}

        {/* Section 1: Wide Edge-to-Edge Split Hero (Branding & CTAs First on Mobile Top, Video Below) */}
        <section className="relative border-b border-[var(--line-mid)] bg-gradient-to-br from-[#EEF2FF] via-white to-[#F5F3FF] dark:from-[#0F1020] dark:via-[#141629] dark:to-[#1B1B4B]/60">
          <div className="max-w-[1440px] mx-auto px-3 sm:px-6 lg:px-8 pt-4 sm:pt-10 lg:pt-12 pb-6 sm:pb-14 lg:pb-16">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-8 lg:gap-10 items-center">
              {/* Editorial Pitch & CTAs (First on Mobile Top & Left on Desktop) */}
              <div className="lg:col-span-5 order-1 space-y-3 sm:space-y-5 text-left">
                <div className="rl-stagger-1 inline-flex items-center gap-2 rounded-full border border-[#4F46E5]/25 bg-[#EEF2FF] dark:bg-[#312E81]/60 dark:border-[#6366F1]/40 px-3 sm:px-3.5 py-1 sm:py-1.5 font-mono text-[10.5px] sm:text-[11px] font-bold uppercase tracking-wider text-[#4F46E5] dark:text-[#C7D2FE]">
                  <Sparkles className="h-3.5 w-3.5 shrink-0" />
                  Simulated Engineering Workplace · 14 Roles
                </div>

                <h1 className="rl-stagger-2 display text-[30px] sm:text-5xl lg:text-[56px] leading-[1.03] tracking-[-0.03em] text-[var(--ink)]">
                  Real Company Workflow.
                  <span className="block bg-gradient-to-r from-[#4F46E5] to-[#7C3AED] dark:from-[#818CF8] dark:to-[#A78BFA] bg-clip-text text-transparent mt-1 sm:mt-1.5">
                    Zero Toy Clones.
                  </span>
                </h1>

                <p className="text-[13px] sm:text-base font-medium text-[var(--ink-2)] leading-relaxed max-w-xl">
                  Pick your live project and role after a guided walkthrough, learn visually first, and ship real code inside 14-slot squads—with pull requests, SQL sandboxes, automated audits, and verified portfolio proof.
                </p>

                <p className="inline-flex items-center gap-1.5 rounded-[var(--r-sm)] border border-[#4F46E5]/20 bg-white/90 dark:bg-[var(--surface)] px-2.5 sm:px-3 py-1.5 text-[11.5px] sm:text-[13px] font-bold text-[var(--ink)] shadow-[var(--sh-sm)]">
                  <Sparkles className="h-3.5 w-3.5 text-[#4F46E5] dark:text-[#818CF8] shrink-0" />
                  Zero coding experience needed for Day 1 — Track 1 (57 SQL lessons) &amp; Project 1 Day 1–5 are free.
                </p>

                <div className="rl-stagger-3 flex flex-wrap items-center gap-2.5 sm:gap-3 pt-0.5 sm:pt-1">
                  <Button
                    type="button"
                    variant="primary"
                    size="lg"
                    onClick={() => onOpenAuth({ portal: "student", studentTab: "register" })}
                    className="w-full sm:w-auto justify-center !h-11 sm:!h-12 px-5 sm:px-6 text-sm sm:text-base shadow-md shadow-[#4F46E5]/20"
                  >
                    Get Started
                    <ArrowRight className="h-4 w-4" />
                  </Button>

                  <Button
                    type="button"
                    size="lg"
                    onClick={() => onOpenAuth({ portal: "institute", instituteTab: "login" })}
                    className="w-full sm:w-auto justify-center !h-11 sm:!h-12 px-4 sm:px-5 text-sm"
                  >
                    <Building2 className="h-4 w-4 text-[#4F46E5] dark:text-[#818CF8]" />
                    Institute Portal
                  </Button>
                </div>

                <div className="pt-1 sm:pt-2 flex flex-wrap items-center gap-x-5 gap-y-1.5 text-[11.5px] sm:text-xs font-bold text-[var(--ink-2)]">
                  <span className="inline-flex items-center gap-1.5">
                    <CheckCircle2 className="h-4 w-4 text-[var(--success)]" />
                    Runs in browser on 4GB lab PCs
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <ShieldCheck className="h-4 w-4 text-[var(--accent)]" />
                    Test &amp; Quality-Verified Proof
                  </span>
                </div>
              </div>

              {/* Main Product Walkthrough Video Showcase (Second on Mobile below Branding, Right on Desktop) */}
              <div id="showcase" className="lg:col-span-7 order-2 min-w-0 space-y-2.5 sm:space-y-3 scroll-mt-24">
                <div className="rounded-[var(--r-lg)] border border-[var(--line-soft)] bg-[var(--surface)] shadow-[0_18px_46px_-22px_rgba(22,24,46,0.22)] dark:border-[var(--line-mid)] dark:shadow-[0_22px_52px_-20px_rgba(0,0,0,0.62)] overflow-hidden">
                  {/* Window Chrome */}
                  <div className="border-b border-[var(--line-soft)] bg-[var(--surface)]/95 backdrop-blur-sm px-3 sm:px-4 py-2 sm:py-2.5 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="inline-flex items-center gap-1.5 shrink-0" aria-hidden="true">
                        <span className="h-2.5 w-2.5 sm:h-3 sm:w-3 rounded-full bg-rose-400/90" />
                        <span className="h-2.5 w-2.5 sm:h-3 sm:w-3 rounded-full bg-amber-400/90" />
                        <span className="h-2.5 w-2.5 sm:h-3 sm:w-3 rounded-full bg-emerald-400/90" />
                      </span>
                      <Mark color="indigo" className="!text-[10px] sm:!text-[11px] shrink-0">
                        <Play className="h-3 w-3 mr-1 inline" />
                        Inside RoleLoop
                      </Mark>
                      <span className="hidden min-[390px]:inline text-xs font-bold text-[var(--ink)] truncate">
                        Live Walkthrough
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setDemoVideoOpen(true)}
                      aria-label="Open full-screen walkthrough video"
                      className="inline-flex items-center gap-1.5 rounded-[var(--r-sm)] border border-[var(--line-mid)] bg-[var(--paper)] px-2.5 py-1 text-[11px] font-bold text-[var(--ink)] hover:bg-[#EEF2FF] hover:text-[#4F46E5] hover:border-[#4F46E5]/30 dark:hover:bg-[#312E81]/50 dark:hover:text-[#C7D2FE] shrink-0 cursor-pointer transition-colors"
                    >
                      <Maximize2 className="h-3 w-3" />
                      Full View
                    </button>
                  </div>

                  {/* Auto-playing muted hero walkthrough video: zero controls on initial launch; click/tap reveals sticky bottom-left controls (never centered on mobile) */}
                  <div
                    onClick={handleHeroVideoClick}
                    className="relative bg-[#0F1020] w-full flex items-center justify-center cursor-pointer overflow-hidden select-none"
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
                      className="rl-hero-inline-video w-full aspect-video max-h-[56svh] sm:max-h-[68svh] object-contain block bg-[#070913]"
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
                          className="inline-flex items-center gap-1 min-h-[36px] sm:min-h-0 rounded-full bg-[var(--accent)] px-2.5 py-1 text-[11px] font-bold text-white cursor-pointer hover:opacity-95"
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
                          className="inline-flex h-9 w-9 sm:h-6 sm:w-6 items-center justify-center rounded-full border border-[var(--line-mid)] bg-[var(--paper)] text-[var(--ink)] hover:bg-[#EEF2FF] hover:text-[#4F46E5] dark:hover:bg-[#312E81]/60 dark:hover:text-[#C7D2FE] cursor-pointer transition-colors"
                        >
                          <RotateCcw className="h-3 w-3 shrink-0" />
                        </button>
                        <button
                          type="button"
                          onClick={handleToggleHeroMute}
                          aria-label={heroVideoMuted ? "Unmute calm soundtrack" : "Mute walkthrough audio"}
                          title={heroVideoMuted ? "Turn calm sound on" : "Mute sound"}
                          className="inline-flex h-9 w-9 sm:h-6 sm:w-6 items-center justify-center rounded-full border border-[var(--line-mid)] bg-[var(--paper)] text-[var(--ink)] hover:bg-[#EEF2FF] hover:text-[#4F46E5] dark:hover:bg-[#312E81]/60 dark:hover:text-[#C7D2FE] cursor-pointer transition-colors"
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

                  <div className="border-t border-[var(--line-mid)] bg-[var(--paper-2)] px-3 sm:px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px] font-bold text-[var(--ink-2)]">
                    <span className="leading-snug">
                      4K · 18 Visual Tracks · AI Studio &amp; Key Ring · Workflows · 125 Projects · Mobile PWA
                    </span>
                    <button
                      type="button"
                      onClick={() => onOpenAuth({ portal: "student", studentTab: "register" })}
                      className="inline-flex items-center gap-1 text-[var(--accent)] hover:underline shrink-0 font-extrabold"
                    >
                      Start Day 1 Free
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                {/* Live Animated Execution Waveform Capsule */}
                <div className="flex items-center justify-between gap-3 rounded-full border border-[var(--line-mid)] bg-[var(--surface)] px-4 py-2 shadow-[var(--sh-sm)]">
                  <div className="flex items-center gap-2.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-emerald-500 ring-4 ring-emerald-500/20" />
                    <span className="font-mono text-[11px] font-bold text-[var(--ink)]">
                      Deterministic Evaluator · Zero Fake Clones
                    </span>
                  </div>
                  <div className="flex items-center gap-1 h-5" aria-hidden="true">
                    {[0, 0.12, 0.24, 0.36, 0.18, 0.42, 0.08, 0.3].map((delay, i) => (
                      <span
                        key={i}
                        className="rl-wave-bar w-1 h-4 rounded-full bg-[var(--accent)]"
                        style={{ animationDelay: `${delay}s` }}
                      />
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Section 2: Full-Bleed Role & Stack Marquee Band (Midnight Indigo Contrast) */}
        <section
          aria-label="Engineering roles covered in RoleLoop"
          className="border-b border-white/10 bg-[#1B1B4B] text-white py-6 overflow-hidden"
        >
          <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 mb-3 flex flex-wrap items-center justify-between gap-2">
            <span className="font-mono text-[11px] font-bold uppercase tracking-widest text-[#A5B4FC]">
              14 Engineering Roles Inside Every Cohort
            </span>
            <span className="text-xs font-medium text-indigo-200/80">
              One workspace covering spec, code, SQL, PR audit &amp; monitoring
            </span>
          </div>

          <div className="rl-marquee-wrap overflow-hidden w-full">
            <div className="rl-marquee-track gap-3 pr-3">
              {[...MARQUEE_ITEMS, ...MARQUEE_ITEMS].map((item, idx) => (
                <div
                  key={`${item.role}-${idx}`}
                  className="inline-flex items-center gap-2.5 rounded-[var(--r)] border border-white/15 bg-white/[0.07] px-4 py-2 shrink-0"
                >
                  <span className="h-2 w-2 rounded-full bg-emerald-400" />
                  <span className="text-sm font-bold text-white">{item.role}</span>
                  <span className="font-mono text-[11px] text-indigo-200/75">{item.stack}</span>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Section 2.5: Interactive Cel-Shaded 3D Isometric Live Preview Studio */}
        <LaunchIsoInteractiveStudio
          onStartFree={() => onOpenAuth({ portal: "student", studentTab: "register" })}
        />

        {/* Section 3: Centered Highlight Statement + 50/50 Workflow Graphic + 4 Step Cards */}
        <section
          id="workflow"
          className="border-b border-[var(--line-mid)] bg-[var(--surface)] py-14 sm:py-20 scroll-mt-20"
        >
          <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 space-y-14">
            {/* Editorial Statement with Indigo Highlight Underline */}
            <div className="rl-reveal max-w-4xl mx-auto text-center space-y-4">
              <Label>How One RoleLoop Sprint Works</Label>
              <h2 className="display text-3xl sm:text-5xl tracking-tight text-[var(--ink)]">
                From problem spec to verified proof, build{" "}
                <span className="relative inline-block px-1">
                  <span className="relative z-10 text-[#4F46E5] dark:text-[#818CF8]">like a real team.</span>
                  <span
                    aria-hidden="true"
                    className="absolute left-0 right-0 bottom-0.5 h-3 bg-[#4F46E5]/15 dark:bg-[#6366F1]/25 rounded-sm"
                  />
                </span>
              </h2>
              <p className="text-sm sm:text-base font-medium text-[var(--ink-2)] max-w-2xl mx-auto">
                Move seamlessly from product requirements and UI specs to backend logic, code reviews, automated quality audits, and recruiter shortlists.
              </p>
            </div>

            {/* 50/50 Animated Floating Desk Split + 4 Steps */}
            <div className="rl-reveal grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
              <div className="lg:col-span-6 rounded-[var(--r-lg)] border border-[var(--line-mid)] bg-gradient-to-br from-[#F8FAFC] to-[#EEF2FF]/70 dark:from-[#16182D] dark:to-[#1B1B4B]/45 p-6 sm:p-8 shadow-[var(--sh)] relative overflow-hidden">
                {/* Floating RoleLoop Tool Badges */}
                <div className="flex flex-wrap gap-2 mb-5">
                  {[
                    {
                      name: "Sprint Board",
                      iso: "tool_sprint" as IsoIconName,
                      cls: "bg-[#EEF2FF] text-[#3730A3] border-[#4F46E5]/25 dark:bg-[#312E81]/60 dark:text-[#C7D2FE] dark:border-[#6366F1]/40",
                    },
                    {
                      name: "Code & PR Lab",
                      iso: "tool_pr" as IsoIconName,
                      cls: "bg-[#ECFDF5] text-[#047857] border-[#10B981]/25 dark:bg-[#064E3B]/55 dark:text-[#A7F3D0] dark:border-[#34D399]/35",
                    },
                    {
                      name: "SQL Studio",
                      iso: "tool_db" as IsoIconName,
                      cls: "bg-[#ECFEFF] text-[#0E7490] border-[#06B6D4]/25 dark:bg-[#164E63]/55 dark:text-[#A5F3FC] dark:border-[#22D3EE]/35",
                    },
                    {
                      name: "Design Specs",
                      iso: "tool_ui" as IsoIconName,
                      cls: "bg-[#F5F3FF] text-[#5B21B6] border-[#7C3AED]/25 dark:bg-[#4C1D95]/55 dark:text-[#DDD6FE] dark:border-[#8B5CF6]/40",
                    },
                    {
                      name: "Error Monitor",
                      iso: "tool_bug" as IsoIconName,
                      cls: "bg-[#FEF2F2] text-[#B91C1C] border-[#EF4444]/25 dark:bg-[#7F1D1D]/55 dark:text-[#FECACA] dark:border-[#F87171]/35",
                    },
                  ].map((tool, i) => (
                    <span
                      key={tool.name}
                      className={`rl-float-slow inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold shadow-[var(--sh-sm)] ${tool.cls}`}
                      style={{ animationDelay: `${i * 0.25}s` }}
                    >
                      <RoleLoopIsoIcon name={tool.iso} size={16} />
                      {tool.name}
                    </span>
                  ))}
                </div>

                {/* Inner Workspace Card Preview */}
                <div className="rounded-[var(--r)] border border-indigo-400/20 bg-[#1B1B4B] text-white p-5 space-y-4 shadow-[var(--sh)]">
                  <div className="flex items-center justify-between border-b border-white/10 pb-3 gap-2">
                    <div>
                      <p className="font-mono text-[10px] uppercase tracking-wider text-[#A5B4FC]">
                        Active Sprint Ticket · RL-208
                      </p>
                      <p className="text-sm font-bold text-white">
                        Prevent Duplicate Coupon Redemption
                      </p>
                    </div>
                    <span className="rounded-full border border-emerald-400/35 bg-emerald-400/15 px-2.5 py-0.5 font-mono text-[10px] font-bold text-emerald-300 shrink-0">
                      VERIFIED
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    <div className="rounded-[var(--r-sm)] border border-white/12 bg-white/[0.06] p-3 space-y-1">
                      <p className="font-mono text-[10px] text-indigo-200/80">DAY 1–2 · SPEC &amp; SCHEMA</p>
                      <p className="font-semibold text-white">UNIQUE constraint + 409 conflict spec</p>
                    </div>
                    <div className="rounded-[var(--r-sm)] border border-emerald-400/35 bg-emerald-500/10 p-3 space-y-1">
                      <p className="font-mono text-[10px] text-emerald-300">DAY 3–5 · SHIP &amp; AUDIT</p>
                      <p className="font-semibold text-white">PR tests pass · Portfolio updated</p>
                    </div>
                  </div>
                </div>
              </div>

              <div className="lg:col-span-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
                {[
                  {
                    step: "01",
                    title: "Plan & Spec",
                    art: "plan" as const,
                    badgeCls:
                      "bg-[#EEF2FF] text-[#3730A3] border-[#4F46E5]/25 dark:bg-[#312E81]/60 dark:text-[#C7D2FE] dark:border-[#6366F1]/40",
                    desc: "Read acceptance criteria on Sprint Board, review responsive spacing in Design Specs, and lock edge cases.",
                  },
                  {
                    step: "02",
                    title: "Code & Pull Requests",
                    art: "code" as const,
                    badgeCls:
                      "bg-[#ECFDF5] text-[#047857] border-[#10B981]/25 dark:bg-[#064E3B]/55 dark:text-[#A7F3D0] dark:border-[#34D399]/35",
                    desc: "Implement logic in Python, Java, or TypeScript, run SQL queries, and complete Code & PR Lab reviews.",
                  },
                  {
                    step: "03",
                    title: "Code Audit & CI Gate",
                    art: "audit" as const,
                    badgeCls:
                      "bg-[#F5F3FF] text-[#5B21B6] border-[#7C3AED]/25 dark:bg-[#4C1D95]/55 dark:text-[#DDD6FE] dark:border-[#8B5CF6]/40",
                    desc: "Validate boundary failures, pass automated security checks, and resolve Error Monitor alerts.",
                  },
                  {
                    step: "04",
                    title: "Verified Portfolio Proof",
                    art: "proof" as const,
                    badgeCls:
                      "bg-[#EFF6FF] text-[#1D4ED8] border-[#3B82F6]/25 dark:bg-[#1E3A8A]/50 dark:text-[#BFDBFE] dark:border-[#60A5FA]/35",
                    desc: "Export realistic ATS resume bullets backed by shipped deliverables and verified portfolio links.",
                  },
                ].map((card) => (
                  <div
                    key={card.step}
                    className="rounded-[var(--r)] border border-[var(--line-mid)] bg-[var(--surface)] p-5 shadow-[var(--sh-sm)] hover:shadow-[var(--sh)] transition-shadow space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span
                        className={`inline-flex items-center justify-center rounded-full border px-2.5 py-0.5 font-mono text-[11px] font-bold ${card.badgeCls}`}
                      >
                        STEP {card.step}
                      </span>
                      <LaunchIsoStepArt kind={card.art} size={54} />
                    </div>
                    <h3 className="text-base font-extrabold text-[var(--ink)]">{card.title}</h3>
                    <p className="text-xs sm:text-[13px] text-[var(--ink-2)] leading-relaxed">
                      {card.desc}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Section 4: Interactive 14-Role Context Matrix */}
        <section className="border-b border-[var(--line-mid)] bg-[var(--paper)] py-12 sm:py-16">
          <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8">
            <div className="rl-reveal grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
              <div className="lg:col-span-6 rounded-[var(--r-lg)] border border-indigo-400/20 bg-[#1B1B4B] text-white p-6 sm:p-8 shadow-[var(--sh-lg)] space-y-5">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs font-bold uppercase tracking-wider text-[#A5B4FC]">
                    Interactive Role Matrix
                  </span>
                  <Cpu className="h-5 w-5 text-[#A78BFA]" />
                </div>
                <div className="flex flex-nowrap overflow-x-auto no-scrollbar sm:flex-wrap gap-2 pb-1 sm:pb-0">
                  {ROLE_CONTEXT_PILLS.map((role) => {
                    const active = role.id === currentRolePill.id;
                    return (
                      <button
                        key={role.id}
                        type="button"
                        onClick={() => setActiveRolePillId(role.id)}
                        className={`shrink-0 whitespace-nowrap min-h-[38px] sm:min-h-0 rounded-[var(--r-sm)] border px-3.5 py-2 text-xs font-bold transition-colors cursor-pointer ${
                          active
                            ? "border-[#818CF8] bg-[#4F46E5]/40 text-white shadow-sm"
                            : "border-white/15 bg-white/[0.06] text-indigo-100/80 hover:border-white/35 hover:text-white"
                        }`}
                      >
                        {role.label}
                      </button>
                    );
                  })}
                </div>
                <div className="rounded-[var(--r)] border border-[#818CF8]/40 bg-white/[0.07] p-4">
                  <p className="font-mono text-[10.5px] uppercase text-[#C4B5FD] mb-1">
                    Active Deliverable · {currentRolePill.label}
                  </p>
                  <p className="text-sm font-semibold text-white">{currentRolePill.deliverable}</p>
                </div>
              </div>

              <div className="lg:col-span-6 space-y-3 lg:pl-4">
                <Label>Every Perspective Matters</Label>
                <h2 className="headline text-2xl sm:text-4xl">
                  Train across backend, frontend, SQL, security, and QA.
                </h2>
                <p className="text-sm sm:text-base text-[var(--ink-2)] leading-relaxed">
                  Click any role chip to see what that team member owns in every sprint. Beginners can start from zero with guided visual lessons, while 3rd/4th-year students jump straight into Coding Arena, AI &amp; Agentic AI, and Timed Exams.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Section 5: Interactive Curriculum Tracks (#tracks) */}
        <section
          id="tracks"
          className="border-b border-[var(--line-mid)] bg-[var(--surface)] py-12 sm:py-16 scroll-mt-20"
        >
          <div className="rl-reveal max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
              <div className="space-y-2">
                <Label>Zero-to-Hero Curriculum Preview</Label>
                <h2 className="headline text-2xl sm:text-4xl">
                  Interactive tracks tailored to real software jobs.
                </h2>
              </div>
              <p className="text-xs sm:text-sm font-semibold text-[var(--ink-2)] max-w-md">
                360 Coding Arena problems + 12 Skill Assessments, 176 AI &amp; Agentic AI visual lessons + Visual Stories, 25 Interactive AI Labs, 582 3D visual lessons across 18 tracks, and 10 Qualifier Mocks.
              </p>
            </div>

            <div className="flex flex-nowrap overflow-x-auto no-scrollbar sm:flex-wrap gap-2 pb-1 sm:pb-0">
              {TRACK_PREVIEWS.map((track) => {
                const active = track.id === currentTrack.id;
                return (
                  <button
                    key={track.id}
                    type="button"
                    onClick={() => setActiveTrackId(track.id)}
                    className={`shrink-0 whitespace-nowrap min-h-[40px] sm:min-h-0 rounded-[var(--r)] border px-4 py-2 text-xs sm:text-sm font-bold transition-colors cursor-pointer ${
                      active
                        ? "border-[#4F46E5] bg-[#4F46E5] text-white shadow-[var(--sh-sm)]"
                        : "border-[var(--line-mid)] bg-[var(--paper)] text-[var(--ink-2)] hover:border-[#4F46E5]/40 hover:text-[var(--ink)]"
                    }`}
                  >
                    {track.label}
                  </button>
                );
              })}
            </div>

            <div className="rounded-[var(--r-lg)] border border-[var(--line-mid)] bg-[var(--paper)] p-6 sm:p-8 shadow-[var(--sh)] grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
              <div className="lg:col-span-7 space-y-3">
                <Mark color="indigo">{currentTrack.label}</Mark>
                <h3 className="headline text-xl sm:text-3xl">{currentTrack.title}</h3>
                <p className="text-sm text-[var(--ink-2)] leading-relaxed">
                  {currentTrack.summary}
                </p>
                <p className="text-xs sm:text-sm font-bold text-[var(--ink)]">
                  Featured Project:{" "}
                  <span className="font-mono text-[var(--accent)]">
                    {currentTrack.projectExample}
                  </span>
                </p>
              </div>
              <div className="lg:col-span-5 rounded-[var(--r)] border border-[var(--line-mid)] bg-[var(--surface)] p-5 shadow-[var(--sh-sm)] space-y-3">
                <Label className="!text-[10.5px]">Included Milestones</Label>
                <ul className="space-y-2.5 text-xs sm:text-[13px] font-bold">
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
                  className="w-full"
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

        {/* Section 6: Verified Placement Outcomes (ATS Resume + Digital Certificate + Core Edge) */}
        <section className="border-b border-[var(--line-mid)] bg-[var(--paper)] py-12 sm:py-16">
          <div className="rl-reveal max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
              <div className="space-y-2">
                <Label>Verified Placement Outcomes</Label>
                <h2 className="headline text-2xl sm:text-4xl">
                  Graduate with a 92/100 ATS Resume &amp; Verified Certificate.
                </h2>
              </div>
              <p className="text-xs sm:text-sm font-semibold text-[var(--ink-2)] max-w-md">
                Every sprint project, passed coding exam, and Core CS drill feeds directly into recruiter-ready placement proof.
              </p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
              {/* Left Outcome Card: Executive Navy-Serif Editable 1-Page ATS Resume Preview */}
              <div className="rounded-[var(--r-lg)] border border-[var(--line-mid)] bg-[var(--surface)] p-5 sm:p-6 shadow-[var(--sh)] flex flex-col justify-between gap-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span className="inline-flex h-8 w-8 items-center justify-center rounded-[var(--r-sm)] border border-[#4F46E5]/20 bg-[#EEF2FF] dark:bg-[#312E81]/50 dark:border-[#6366F1]/35 text-[#4F46E5] dark:text-[#A5B4FC]">
                      <FileText className="h-4 w-4" />
                    </span>
                    <div>
                      <p className="text-sm font-extrabold text-[var(--ink)]">
                        Editable 1-Page ATS Resume Studio
                      </p>
                      <p className="text-[11px] font-semibold text-[var(--ink-2)]">
                        Executive Navy-Serif Format · Pro Export
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="rounded-full border border-[var(--line-mid)] bg-[var(--paper-2)] px-2.5 py-0.5 font-mono text-[10px] font-bold text-[var(--ink-2)]">
                      Sample / Illustrative Data
                    </span>
                    <span className="rounded-full border border-emerald-500/25 bg-[#ECFDF5] dark:bg-[#064E3B]/50 px-2.5 py-0.5 font-mono text-[10.5px] font-bold text-[#047857] dark:text-[#A7F3D0]">
                      92 / 100 ATS READY
                    </span>
                  </div>
                </div>

                {/* Crisp White Paper A4 Mini Sheet */}
                <div
                  className="rounded-[var(--r)] border border-[var(--line-mid)] bg-white text-[#111] p-4 sm:p-5 shadow-[var(--sh-sm)] space-y-2.5 flex-1"
                  style={{ fontFamily: "Georgia, 'Times New Roman', serif" }}
                >
                  <div className="text-center space-y-0.5 border-b border-[#1B1B4B]/20 pb-2">
                    <p className="text-base sm:text-lg font-bold tracking-wide text-[#1B1B4B]">
                      PRIYA SHARMA
                    </p>
                    <p className="text-[10px] sm:text-[11px] text-[#333] break-words">
                      +91 98XXX XXXXX | priya@example.edu.in | portfolio/priya_strict
                    </p>
                  </div>
                  <div className="space-y-1 text-[10.5px] sm:text-[11px]">
                    <p className="font-bold uppercase tracking-wider text-[#1B1B4B] border-b border-[#1B1B4B] pb-0.5">
                      OBJECTIVE
                    </p>
                    <p className="text-[#222] leading-snug">
                      Computer Science Engineer with verified full-stack sprints &amp; SQL optimization ready for SDE-1 roles.
                    </p>
                  </div>
                  <div className="space-y-1 text-[10.5px] sm:text-[11px]">
                    <div className="flex items-baseline justify-between gap-2 font-bold uppercase tracking-wider text-[#1B1B4B] border-b border-[#1B1B4B] pb-0.5">
                      <span>EDUCATION</span>
                      <span className="text-[10px] italic font-normal text-[#333]">2022 – 2026</span>
                    </div>
                    <div className="flex flex-wrap items-baseline justify-between gap-2 font-bold text-[#111]">
                      <span>VELLORE INSTITUTE OF TECHNOLOGY</span>
                      <span className="font-normal text-[#333]">B.Tech CSE · 8.9 CGPA</span>
                    </div>
                  </div>
                  <div className="space-y-1 text-[10.5px] sm:text-[11px]">
                    <p className="font-bold uppercase tracking-wider text-[#1B1B4B] border-b border-[#1B1B4B] pb-0.5">
                      VERIFIED EXPERIENCE &amp; SKILLS
                    </p>
                    <ul className="list-disc pl-4 space-y-0.5 text-[#222]">
                      <li>Engineered atomic flash-sale locks &amp; cut SQL P95 latency by 64% (94% test coverage).</li>
                    </ul>
                    <ul className="grid grid-cols-1 min-[400px]:grid-cols-2 gap-x-4 list-disc pl-4 pt-1 text-[10px] text-[#222]">
                      <li>Java, Python, TypeScript</li>
                      <li>PostgreSQL &amp; Indexing</li>
                      <li>React, Next.js &amp; APIs</li>
                      <li>OS, DBMS, CN &amp; OOPs</li>
                    </ul>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
                  <span className="font-semibold text-[var(--ink-2)]">
                    Reorder sections ↑↓ · Add/Edit items · 1-Click PDF
                  </span>
                  <Link
                    href="/portfolio/priya_strict"
                    className="font-extrabold text-[var(--accent)] hover:underline inline-flex items-center gap-1"
                  >
                    Preview Portfolio &amp; Resume →
                  </Link>
                </div>
              </div>

              {/* Right Outcome Card: Indigo-Framed Digital Certificate Preview */}
              <div className="rounded-[var(--r-lg)] border border-[var(--line-mid)] bg-[var(--surface)] p-5 sm:p-6 shadow-[var(--sh)] flex flex-col justify-between gap-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span className="inline-flex h-8 w-8 items-center justify-center rounded-[var(--r-sm)] border border-[#7C3AED]/20 bg-[#F5F3FF] dark:bg-[#4C1D95]/50 dark:border-[#8B5CF6]/35 text-[#7C3AED] dark:text-[#C4B5FD]">
                      <Award className="h-4 w-4" />
                    </span>
                    <div>
                      <p className="text-sm font-extrabold text-[var(--ink)]">
                        Verified Digital Certificate
                      </p>
                      <p className="text-[11px] font-semibold text-[var(--ink-2)]">
                        Issued Only Upon Real Completion · Shareable Link &amp; QR Ready
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="rounded-full border border-[var(--line-mid)] bg-[var(--paper-2)] px-2.5 py-0.5 font-mono text-[10px] font-bold text-[var(--ink-2)]">
                      Sample / Illustrative Data
                    </span>
                    <span className="rounded-full border border-[#4F46E5]/25 bg-[#EEF2FF] dark:bg-[#312E81]/60 px-2.5 py-0.5 font-mono text-[10.5px] font-bold text-[#3730A3] dark:text-[#C7D2FE]">
                      QR-Verifiable
                    </span>
                  </div>
                </div>

                {/* Crisp Double-Framed Mini Certificate */}
                <div className="rounded-[var(--r)] border border-[#4F46E5]/25 bg-gradient-to-br from-[#F8FAFF] to-[#EEF2FF] text-[#16182E] p-3 sm:p-4 shadow-[var(--sh-sm)] flex-1 flex">
                  <div className="w-full rounded-lg border border-[#1B1B4B]/20 bg-white p-4 flex flex-col justify-between gap-3">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1B1B4B]/12 pb-2">
                      <div className="flex items-center gap-2">
                        <span className="h-6 w-6 rounded bg-[#4F46E5] text-white font-black text-[10px] flex items-center justify-center">
                          RL
                        </span>
                        <span className="text-xs font-extrabold text-[#1B1B4B]">RoleLoop Verified</span>
                      </div>
                      <span className="rounded-full border border-emerald-500/30 bg-[#ECFDF5] text-[#047857] px-2 py-0.5 font-mono text-[9.5px] font-bold">
                        ✓ CODE &amp; TEST VERIFIED
                      </span>
                    </div>

                    <div className="text-center space-y-1.5 py-1">
                      <p className="font-mono text-[9.5px] font-bold uppercase tracking-widest text-[#4F46E5]">
                        Certificate of Engineering Readiness
                      </p>
                      <p className="text-lg sm:text-xl font-black tracking-tight text-[#1B1B4B] border-b border-[#4F46E5]/30 inline-block px-4 pb-0.5">
                        Priya Sharma
                      </p>
                      <p className="text-[10.5px] font-medium text-[#4A4E69]">
                        Passed live sprint checks, SQL optimization &amp; placement evaluation in
                      </p>
                      <span className="inline-block rounded-full border border-[#4F46E5]/25 bg-[#EEF2FF] text-[#3730A3] px-3 py-1 text-[11px] font-bold">
                        Full-Stack Engineering &amp; Core CS
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#1B1B4B]/12 text-[10px]">
                      <div className="min-w-0">
                        <p className="font-serif italic font-bold text-xs text-[#1B1B4B]">
                          RoleLoop Evaluation Engine
                        </p>
                        <p className="font-mono text-[#6C7293]">ATS 94/100 · 18 Solo Solves</p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="h-9 w-9 shrink-0 rounded-full border border-[#4F46E5]/30 bg-[#1B1B4B] text-white font-mono text-[8.5px] font-bold flex items-center justify-center text-center leading-tight">
                          100%
                          <br />
                          PRO
                        </span>
                        <span className="rounded border border-[#1B1B4B]/20 bg-[#F7F8FC] text-[#1B1B4B] px-2 py-1 font-mono text-[9px] font-bold whitespace-nowrap shrink-0">
                          ID: RL-2026
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
                  <span className="font-semibold text-[var(--ink-2)]">
                    Watermarked Demo until Project #1 or Exam milestone is complete
                  </span>
                  <Link
                    href="/tracks/core_cs"
                    className="font-extrabold text-[var(--accent)] hover:underline inline-flex items-center gap-1"
                  >
                    Explore Core CS Syllabus →
                  </Link>
                </div>
              </div>
            </div>

            {/* 4 Clean Highlight Cards for New Placement Features */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
              {[
                {
                  icon: Cpu,
                  iconCls:
                    "border-[#7C3AED]/20 bg-[#F5F3FF] text-[#7C3AED] dark:bg-[#4C1D95]/50 dark:text-[#C4B5FD] dark:border-[#8B5CF6]/35",
                  title: "Core CS Visual Track",
                  desc: "17 animated OS, DBMS, CN & OOPs lessons plus a rapid-fire interview check.",
                },
                {
                  icon: Code2,
                  iconCls:
                    "border-[#10B981]/20 bg-[#ECFDF5] text-[#047857] dark:bg-[#064E3B]/50 dark:text-[#A7F3D0] dark:border-[#34D399]/35",
                  title: "Must-Do (75) + 360 Arena",
                  desc: "Focused 25-per-language placement ladder across Python, Java & SQL.",
                },
                {
                  icon: Mic,
                  iconCls:
                    "border-[#4F46E5]/20 bg-[#EEF2FF] text-[#4F46E5] dark:bg-[#312E81]/50 dark:text-[#A5B4FC] dark:border-[#6366F1]/35",
                  title: "Voice Mock Interviewer",
                  desc: "Speak answers via mic with instant engineering rubric grading & follow-up probes.",
                },
                {
                  icon: Trophy,
                  iconCls:
                    "border-[#3B82F6]/20 bg-[#EFF6FF] text-[#1D4ED8] dark:bg-[#1E3A8A]/50 dark:text-[#BFDBFE] dark:border-[#60A5FA]/35",
                  title: "Campus XP Leaderboard",
                  desc: "Track daily streaks, compare Top-10 college ranks & share score cards cleanly.",
                },
              ].map((feat) => {
                const Icon = feat.icon;
                return (
                  <div
                    key={feat.title}
                    className="rounded-[var(--r)] border border-[var(--line-mid)] bg-[var(--surface)] p-4 shadow-[var(--sh-sm)] hover:shadow-[var(--sh)] transition-shadow space-y-2"
                  >
                    <span className={`inline-flex h-8 w-8 items-center justify-center rounded-[var(--r-sm)] border ${feat.iconCls}`}>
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

        {/* Bottom Callout CTA Band (Midnight Indigo Showcase) */}
        <section className="bg-[var(--surface)] py-12 sm:py-16">
          <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8">
            <div className="rl-reveal rounded-[var(--r-lg)] border border-indigo-400/20 bg-gradient-to-br from-[#1B1B4B] via-[#232262] to-[#312E81] p-6 sm:p-10 shadow-[var(--sh-lg)] flex flex-col md:flex-row md:items-center justify-between gap-6 text-white">
              <div className="space-y-2.5 max-w-2xl">
                <span className="inline-flex items-center rounded-full border border-white/20 bg-white/10 px-3 py-1 font-mono text-[10.5px] font-bold uppercase tracking-wider text-[#C7D2FE]">
                  5-Day Free Starter · Instant Campus Codes
                </span>
                <h2 className="display text-2xl sm:text-4xl !text-white">
                  Ready to build verified engineering proof?
                </h2>
                <p className="text-sm font-medium text-indigo-100/85">
                  Sign up in 10 seconds with Single Sign-On or Email OTP—or launch a free 50-student campus batch audit.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3 shrink-0">
                <Button
                  type="button"
                  size="lg"
                  onClick={() => onOpenAuth({ portal: "student", studentTab: "register" })}
                  className="!h-12 px-6 text-sm !bg-white !text-[#1B1B4B] hover:!bg-[#EEF2FF] !border-transparent font-extrabold shadow-md"
                >
                  Start for free
                  <ArrowRight className="h-4 w-4" />
                </Button>
                <button
                  type="button"
                  onClick={onOpenPricing}
                  className="btn press !h-12 !bg-white/10 !text-white !border-white/25 hover:!bg-white/20 px-5 text-sm font-bold"
                >
                  View Plans
                </button>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* 4-Column Architectural Footer + Oversized Brand Footer Wordmark */}
      <footer className="border-t border-[var(--line-mid)] bg-[var(--surface)] text-[var(--ink)] overflow-hidden">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 pt-12 pb-6">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-8">
            <div className="md:col-span-4 space-y-3">
              <Link href="/" aria-label="RoleLoop Home" className="inline-flex items-center no-underline">
                <RoleLoopBrand size={36} />
              </Link>
              <p className="text-xs sm:text-sm text-[var(--ink-2)] leading-relaxed max-w-sm">
                The simulated software engineering workspace for students and colleges. Master 14 roles across 125 Real-Time Projects, 25 AI Live Labs, 360 Coding Arena problems &amp; 176 AI visual lessons with verified proof.
              </p>
              <div className="flex flex-wrap items-center gap-3">
                <a
                  href="mailto:support@roleloop.in"
                  className="inline-block text-xs sm:text-sm font-extrabold text-[var(--ink)] underline hover:text-[var(--accent)]"
                >
                  support@roleloop.in
                </a>
                <RoleLoopSocialLinks />
              </div>
            </div>

            <div className="md:col-span-8 grid grid-cols-2 sm:grid-cols-4 gap-6 text-xs sm:text-[13px]">
              <div className="space-y-2.5">
                <p className="font-extrabold text-[var(--ink)]">Platform</p>
                <ul className="space-y-2 text-[var(--ink-2)] font-medium">
                  <li>
                    <button type="button" onClick={() => jumpToSection("workflow")} className="hover:text-[var(--ink)] hover:underline text-left">
                      14-Role Workflow
                    </button>
                  </li>
                  <li>
                    <Link href="/projects" className="hover:text-[var(--ink)] hover:underline">
                      Real-Time Projects (125) &amp; AI Labs
                    </Link>
                  </li>
                  <li>
                    <button type="button" onClick={onOpenPricing} className="hover:text-[var(--ink)] hover:underline text-left">
                      Pricing
                    </button>
                  </li>
                </ul>
              </div>

              <div className="space-y-2.5">
                <p className="font-extrabold text-[var(--ink)]">Learning &amp; Prep</p>
                <ul className="space-y-2 text-[var(--ink-2)] font-medium">
                  {TRACK_PREVIEWS.slice(0, 4).map((t) => (
                    <li key={t.id}>
                      <button
                        type="button"
                        onClick={() => {
                          setActiveTrackId(t.id);
                          jumpToSection("tracks");
                        }}
                        className="hover:text-[var(--ink)] hover:underline text-left"
                      >
                        {t.label}
                      </button>
                    </li>
                  ))}
                  <li>
                    <Link href="/tracks" className="hover:text-[var(--ink)] hover:underline">
                      All 18 Visual Courses
                    </Link>
                  </li>
                  <li>
                    <Link href="/ai-projects" className="hover:text-[var(--ink)] hover:underline">
                      25 AI Live Labs
                    </Link>
                  </li>
                  <li>
                    <Link href="/mock-tests" className="hover:text-[var(--ink)] hover:underline">
                      Placement Mock Tests
                    </Link>
                  </li>
                </ul>
              </div>

              <div className="space-y-2.5">
                <p className="font-extrabold text-[var(--ink)]">Portals &amp; Proof</p>
                <ul className="space-y-2 text-[var(--ink-2)] font-medium">
                  <li>
                    <button
                      type="button"
                      onClick={() => onOpenAuth({ portal: "student", studentTab: "login" })}
                      className="hover:text-[var(--ink)] hover:underline text-left"
                    >
                      Student Sign In
                    </button>
                  </li>
                  <li>
                    <button
                      type="button"
                      onClick={() => onOpenAuth({ portal: "student", studentTab: "register" })}
                      className="hover:text-[var(--ink)] hover:underline text-left"
                    >
                      Student Registration
                    </button>
                  </li>
                  <li>
                    <button
                      type="button"
                      onClick={() => onOpenAuth({ portal: "institute", instituteTab: "login" })}
                      className="hover:text-[var(--ink)] hover:underline text-left"
                    >
                      Institute Portal
                    </button>
                  </li>
                  <li>
                    <Link href="/portfolio/priya_strict" className="hover:text-[var(--ink)] hover:underline">
                      Sample Portfolio
                    </Link>
                  </li>
                  <li>
                    <Link href="/recruiter/VIT-2026" className="hover:text-[var(--ink)] hover:underline">
                      Recruiter Shortlist
                    </Link>
                  </li>
                </ul>
              </div>

              <div className="space-y-2.5">
                <p className="font-extrabold text-[var(--ink)]">Company &amp; Legal</p>
                <ul className="space-y-2 text-[var(--ink-2)] font-medium">
                  <li>
                    <Link href="/about" className="hover:text-[var(--ink)] hover:underline">
                      About RoleLoop
                    </Link>
                  </li>
                  <li>
                    <Link href="/security" className="hover:text-[var(--ink)] hover:underline">
                      Security
                    </Link>
                  </li>
                  <li>
                    <Link href="/help" className="hover:text-[var(--ink)] hover:underline">
                      Help Center
                    </Link>
                  </li>
                  <li>
                    <Link href="/press" className="hover:text-[var(--ink)] hover:underline">
                      Press &amp; Brand
                    </Link>
                  </li>
                  <li>
                    <Link href="/contact" className="hover:text-[var(--ink)] hover:underline">
                      Contact Us
                    </Link>
                  </li>
                  <li>
                    <Link href="/privacy" className="hover:text-[var(--ink)] hover:underline">
                      Privacy Policy
                    </Link>
                  </li>
                  <li>
                    <Link href="/terms" className="hover:text-[var(--ink)] hover:underline">
                      Terms of Service
                    </Link>
                  </li>
                  <li>
                    <Link href="/refund" className="hover:text-[var(--ink)] hover:underline">
                      Refund Policy
                    </Link>
                  </li>
                  <li>
                    <Link href="/cookies" className="hover:text-[var(--ink)] hover:underline">
                      Cookie Policy
                    </Link>
                  </li>
                </ul>
              </div>
            </div>
          </div>

          {/* Oversized Editorial Footer Wordmark (RoleLoop Palette) */}
          <div className="mt-10 pt-6 border-t border-[var(--line-soft)] flex items-center justify-center gap-4 sm:gap-6 select-none py-4">
            <RoleLoopLogo size={72} className="hidden sm:block" />
            <p className="font-sans font-black tracking-tighter text-[54px] sm:text-[96px] lg:text-[132px] leading-none">
              <span className="text-[var(--ink)]">Role</span>
              <span className="text-[var(--accent)]">Loop</span>
            </p>
          </div>

          <div className="mt-4 pt-5 pb-[calc(4.75rem+env(safe-area-inset-bottom,0px))] lg:pb-0 border-t border-[var(--line-soft)] flex flex-wrap items-center justify-between gap-3 text-xs font-semibold text-[var(--ink-3)]">
            <div className="flex flex-wrap items-center gap-4">
              <span>&copy; {new Date().getFullYear()} RoleLoop. All rights reserved.</span>
              <Link href="/about" className="hover:underline">
                About
              </Link>
              <Link href="/security" className="hover:underline">
                Security
              </Link>
              <Link href="/help" className="hover:underline">
                Help
              </Link>
              <Link href="/contact" className="hover:underline">
                Contact
              </Link>
              <Link href="/privacy" className="hover:underline">
                Privacy Policy
              </Link>
              <Link href="/terms" className="hover:underline">
                Terms of Service
              </Link>
            </div>
            <div className="flex items-center gap-3">
              <span className="font-mono text-[11px]">Encrypted Session Auth</span>
              <ThemeToggle />
            </div>
          </div>
        </div>
      </footer>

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
          <div className="w-full max-w-4xl max-h-[94dvh] flex flex-col rounded-[var(--r-lg)] border border-[var(--line-mid)] bg-[var(--surface)] shadow-[var(--sh-xl)] overflow-hidden">
            <div className="flex items-center justify-between gap-3 border-b border-[var(--line-mid)] bg-[var(--surface)] px-3 sm:px-4 py-2.5 shrink-0">
              <div className="flex items-center gap-2 min-w-0">
                <Mark color="indigo" className="shrink-0 !text-[10.5px]">
                  Inside RoleLoop
                </Mark>
                <span className="text-xs sm:text-sm font-bold text-[var(--ink)] truncate">
                  Visual Hub → AI Studio → AI Workflows → Browser IDE → 125 Projects → Mobile PWA
                </span>
              </div>
              <button
                ref={demoCloseBtnRef}
                type="button"
                aria-label="Close demo video"
                onClick={() => setDemoVideoOpen(false)}
                className="inline-flex h-8 w-8 items-center justify-center rounded-[var(--r-sm)] border border-[var(--line-mid)] bg-[var(--paper)] text-[var(--ink)] hover:bg-[#EEF2FF] hover:text-[#4F46E5] dark:hover:bg-[#312E81]/60 dark:hover:text-[#C7D2FE] shrink-0 focus:outline-none focus:ring-2 focus:ring-[var(--accent)] cursor-pointer transition-colors"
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
            <div className="flex flex-wrap items-center justify-between gap-2 sm:gap-3 border-t border-[var(--line-mid)] bg-[var(--paper-2)] px-3 sm:px-4 py-2.5 shrink-0">
              <p className="text-[11px] sm:text-xs font-semibold text-[var(--ink-2)]">
                42s True 4K (3840×2160) film with calm ambient sound — unmute to listen. Track 1 (57 SQL lessons) &amp; Project 1 Days 1–5 are free.
              </p>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <a
                  href="/demo-walkthrough.mp4"
                  download="RoleLoop-Launch-4K.mp4"
                  className="inline-flex items-center gap-1.5 rounded-[var(--r-sm)] border border-[var(--line-mid)] bg-[var(--surface)] px-3 h-8 text-xs font-bold text-[var(--ink)] hover:bg-[#EEF2FF] hover:text-[#4F46E5] hover:border-[#4F46E5]/30 dark:hover:bg-[#312E81]/50 dark:hover:text-[#C7D2FE] transition-colors no-underline"
                >
                  <Download className="h-3.5 w-3.5 shrink-0" />
                  Download 4K MP4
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
                  Start Free Account
                  <ArrowRight className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}
      {/* Native Mobile App Sticky Bottom Launch CTA Bar */}
      <div className="rl-mobile-tabbar fixed bottom-0 left-0 right-0 z-40 lg:hidden print:hidden border-t border-[var(--line-mid)] px-3 pt-2 pb-[max(0.6rem,env(safe-area-inset-bottom,0px))] shadow-[0_-4px_20px_rgba(22,24,46,0.08)]">
        <div className="flex items-center gap-2 max-w-lg mx-auto">
          <button
            type="button"
            onClick={() => onOpenAuth({ portal: "student", studentTab: "login" })}
            className="btn press min-h-[42px] px-4 text-xs font-extrabold shrink-0"
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => onOpenAuth({ portal: "student", studentTab: "register" })}
            className="btn press btn-primary flex-1 min-h-[42px] text-xs font-extrabold shadow-md shadow-[#4F46E5]/20"
          >
            Start Free on Day 1
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}
