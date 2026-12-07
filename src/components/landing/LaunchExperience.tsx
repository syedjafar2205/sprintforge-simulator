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
  Database,
  GitBranch,
  GraduationCap,
  Layers,
  Menu,
  Play,
  ShieldCheck,
  Sparkles,
  Terminal,
  Wrench,
  X,
} from "lucide-react";
import { RoleLoopBrand } from "../roleloop/RoleLoopLogo";
import { Button, Label, Mark, ThemeToggle } from "../roleloop/ui";

export interface OpenAuthModalOptions {
  portal?: "student" | "institute";
  studentTab?: "login" | "register";
  instituteTab?: "login" | "apply";
  openDemo?: boolean;
}

interface LaunchExperienceProps {
  onOpenAuth: (opts?: OpenAuthModalOptions) => void;
  onOpenPricing: () => void;
  sessionNotice?: "login_required" | "session_expired" | null;
}

const SHOWCASE_TABS = [
  {
    id: "api",
    label: "1. Fix API Stock Guard",
    badge: "RL-104 · Backend Developer",
    filePath: "src/routes/checkout.ts",
    hintTitle: "Super Hint · Edge Guard Verification",
    hintPrompt:
      "Reject zero, negative, or non-integer item quantities with HTTP 400 before reserving stock.",
    codeLines: [
      { n: 1, text: "export async function reserveStock(sku: string, qty: number) {" },
      { n: 2, text: "  if (!Number.isInteger(qty) || qty <= 0) {", highlight: true },
      { n: 3, text: '    return { status: 400, error: "Quantity must be >= 1" };', highlight: true },
      { n: 4, text: "  }" },
      { n: 5, text: "  const updated = await db.decrementAvailable(sku, qty);" },
      { n: 6, text: "  if (!updated) return { status: 409, error: \"Out of stock\" };" },
      { n: 7, text: "  return { status: 200, ok: true, reserved: qty };" },
      { n: 8, text: "}" },
    ],
    checks: [
      { label: "Happy Path · qty = 2", result: "200 OK · Stock decremented", pass: true },
      { label: "Negative Edge · qty = 0", result: "400 Safe Reject · Protected", pass: true },
      { label: "Boundary Edge · qty = -3", result: "400 Safe Reject · No DB write", pass: true },
    ],
  },
  {
    id: "audit",
    label: "2. Code Audit & CI Gate",
    badge: "Automated Security & Coverage",
    filePath: "audit/ci-report.json",
    hintTitle: "Code Audit & CI Gate Summary",
    hintPrompt:
      "Every pull request passes automated security checks, boundary tests, and maintainability rules before merging.",
    codeLines: [
      { n: 1, text: "✓ Security Grade: A  (0 SQLi / IDOR / XSS findings)" },
      { n: 2, text: "✓ Reliability Grade: A  (Unhandled exceptions: 0)" },
      { n: 3, text: "✓ Unit + Edge Coverage: 94% across changed files", highlight: true },
      { n: 4, text: "✓ Branch Guard: feat/rl-104-stock-guard -> main" },
      { n: 5, text: "✓ PR Checklist: Jira (Demo) + Sentry Trace linked", highlight: true },
      { n: 6, text: "✓ Recruiter Portfolio Sync: Verified artifact hashed" },
    ],
    checks: [
      { label: "OWASP Input Check", result: "Pass · Type-checked schema", pass: true },
      { label: "Regression Suite", result: "14 / 14 Assertions Passing", pass: true },
      { label: "Portfolio Export", result: "Signed Proof Ready", pass: true },
    ],
  },
  {
    id: "sql",
    label: "3. Trace Live SQL Lock",
    badge: "SQL Studio · Concurrency Safe",
    filePath: "migrations/012_atomic_reserve.sql",
    hintTitle: "Row-Lock Execution Preview",
    hintPrompt:
      "Prevent double-spending during flash sales using row locks inside an atomic PostgreSQL transaction.",
    codeLines: [
      { n: 1, text: "BEGIN;" },
      { n: 2, text: "SELECT id, stock FROM products WHERE id = $1 FOR UPDATE;", highlight: true },
      { n: 3, text: "UPDATE products SET stock = stock - $2" },
      { n: 4, text: "  WHERE id = $1 AND stock >= $2 RETURNING stock;", highlight: true },
      { n: 5, text: "INSERT INTO reservations (order_id, sku, qty) VALUES ($3, $1, $2);" },
      { n: 6, text: "COMMIT;" },
    ],
    checks: [
      { label: "Concurrent Worker A", result: "Acquires lock -> Reserves 1 left", pass: true },
      { label: "Concurrent Worker B", result: "0 rows updated -> Safe 409 Conflict", pass: true },
      { label: "Table Integrity", result: "products.stock >= 0 Guaranteed", pass: true },
    ],
  },
] as const;

const TRACK_PREVIEWS = [
  {
    id: "backend",
    label: "Java & Backend",
    title: "Zero-to-Hero Java, Spring APIs & Concurrency",
    summary:
      "Master control flow, collections, REST endpoints, exception boundaries, and atomic database transactions through step-by-step trace animations.",
    projectExample: "ShopFast Commerce · Flash-Sale Overbooking & Coupon Guard",
    skills: ["REST Validation", "Idempotency Keys", "Row-Level Locks", "50 Java Challenges"],
  },
  {
    id: "python",
    label: "Python & AI",
    title: "Python Core, Data Pipelines & Tool-Using AI Workflows",
    summary:
      "Build modular API handlers, parse real logs, run in-browser Python scripts, and construct clean RAG & prompt-safety pipelines.",
    projectExample: "SupportAI Desk · Log Fingerprint Grouper & Safe Gateway",
    skills: ["Python WASM Console", "Prompt Guardrails", "Eval Harnesses", "50 Python Challenges"],
  },
  {
    id: "sql",
    label: "SQL & Data",
    title: "Interactive PostgreSQL Tables, Joins & Query Tuning",
    summary:
      "Watch rows filter, join, group, and acquire locks visually inside SQL Studio while solving real schema performance bottlenecks.",
    projectExample: "LedgerDrift Auditor · Nightly Payment Variance Query Engine",
    skills: ["Joins & Window Functions", "Composite Indexes", "ACID Rollbacks", "20 SQL Drills"],
  },
  {
    id: "frontend",
    label: "React & UI",
    title: "Semantic HTML, Responsive CSS & Accessible React Components",
    summary:
      "Inspect live DOM previews, eliminate horizontal phone overflow, prevent double-submit bugs, and match Figma (Demo) spacing specs.",
    projectExample: "MediBook Health · Mobile Appointment Slot & Error Banner UI",
    skills: ["375px Mobile Polish", "Loading & Error States", "XSS Safe JSX", "Playwright QA"],
  },
  {
    id: "sysdesign",
    label: "System Design",
    title: "Queues, Rate Limiters, Caches & Production Reliability",
    summary:
      "Trace packet-by-packet architecture flows covering caching, async job queues, OIDC auth, and zero-downtime rollbacks.",
    projectExample: "ExamScale Queue · 50k Concurrent Test Submission Buffer",
    skills: ["Token Bucket Limits", "Outbox Workers", "Healthcheck Rollback", "Latency Telemetry"],
  },
  {
    id: "qa",
    label: "Security & QA",
    title: "Code Audit, Spot-the-Bug PRs & Automated E2E Regression",
    summary:
      "Catch IDOR leaks, broken object auth, timezone edge bugs, and missing input bounds inside realistic GitHub pull request diffs.",
    projectExample: "TenantLock RLS · Cross-Tenant Data Isolation Suite",
    skills: ["IDOR & CSRF Guards", "Spot-2-Bugs PRs", "CI Pipeline Gates", "Playwright Specs"],
  },
] as const;

export function LaunchExperience({
  onOpenAuth,
  onOpenPricing,
  sessionNotice,
}: LaunchExperienceProps) {
  const [openMenu, setOpenMenu] = useState<"platform" | "resources" | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [activeShowcaseId, setActiveShowcaseId] = useState<(typeof SHOWCASE_TABS)[number]["id"]>("api");
  const [activeTrackId, setActiveTrackId] = useState<(typeof TRACK_PREVIEWS)[number]["id"]>("backend");
  const navRef = useRef<HTMLDivElement>(null);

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
    document.addEventListener("keydown", handleEsc);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleEsc);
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

  const currentShowcase =
    SHOWCASE_TABS.find((t) => t.id === activeShowcaseId) ?? SHOWCASE_TABS[0];
  const currentTrack =
    TRACK_PREVIEWS.find((t) => t.id === activeTrackId) ?? TRACK_PREVIEWS[0];

  return (
    <div className="min-h-dvh bg-[var(--paper)] text-[var(--ink)] flex flex-col overflow-x-clip">
      {/* Sticky Architectural Launch Navbar */}
      <header
        ref={navRef}
        className="sticky top-0 z-40 w-full border-b-2 border-[var(--ink)] bg-[var(--surface)] pt-[env(safe-area-inset-top)]"
      >
        <div className="max-w-7xl mx-auto w-full h-[56px] px-3 sm:px-6 lg:px-8 flex items-center justify-between gap-2 relative">
          {/* Brand Logo */}
          <Link
            href="/"
            className="flex items-center no-underline shrink-0"
            aria-label="RoleLoop Home"
          >
            <RoleLoopBrand size={25} />
          </Link>

          {/* Center Navigation: Platform Dropdown · Resources Dropdown · Pricing */}
          <nav
            aria-label="Primary launch navigation"
            className="hidden md:flex items-center gap-1 text-xs font-extrabold"
          >
            {/* Platform Dropdown Trigger */}
            <div className="relative">
              <button
                type="button"
                aria-expanded={openMenu === "platform"}
                onClick={() =>
                  setOpenMenu((prev) => (prev === "platform" ? null : "platform"))
                }
                className={`inline-flex items-center gap-1 rounded-full px-3.5 py-1.5 transition-colors ${
                  openMenu === "platform"
                    ? "bg-[var(--paper)] border-2 border-[var(--ink)] shadow-[var(--sh-sm)]"
                    : "hover:bg-[var(--paper-2)] border-2 border-transparent"
                }`}
              >
                Platform
                <ChevronDown
                  className={`h-3.5 w-3.5 transition-transform ${
                    openMenu === "platform" ? "rotate-180" : ""
                  }`}
                />
              </button>

              {openMenu === "platform" && (
                <div className="absolute left-0 top-[calc(100%+10px)] w-[360px] rounded-[var(--r-lg)] border-2 border-[var(--ink)] bg-[var(--canvas)] p-2.5 shadow-[var(--sh-lg)] z-50 space-y-1">
                  {[
                    {
                      icon: Layers,
                      title: "14-Role Engineering Simulator",
                      desc: "Rotate from Business Analyst specs to SRE deployment",
                      action: () => jumpToSection("workflow"),
                    },
                    {
                      icon: Code2,
                      title: "100 Real-World Projects",
                      desc: "FinTech, E-Commerce, AI & distributed scale workflows",
                      action: () => jumpToSection("projects"),
                    },
                    {
                      icon: Wrench,
                      title: "Company Tools Lab",
                      desc: "Jira (Demo), GitHub PRs, SQL Studio, API Tester & Figma",
                      action: () => {
                        setActiveShowcaseId("sql");
                        jumpToSection("showcase");
                      },
                    },
                    {
                      icon: ShieldCheck,
                      title: "Code Audit & CI Gate",
                      desc: "Automated security checks, coverage scans & 40 exams",
                      action: () => {
                        setActiveShowcaseId("audit");
                        jumpToSection("showcase");
                      },
                    },
                    {
                      icon: BookOpen,
                      title: "Visual Learning Studio",
                      desc: "Interactive step-by-step Java, Python, SQL & UI tracks",
                      action: () => jumpToSection("tracks"),
                    },
                  ].map((item) => {
                    const Icon = item.icon;
                    return (
                      <button
                        key={item.title}
                        type="button"
                        onClick={item.action}
                        className="w-full text-left flex items-start gap-3 rounded-[var(--r)] p-2.5 hover:bg-[var(--paper-2)] transition-colors"
                      >
                        <span className="h-8 w-8 rounded-[var(--r-sm)] border border-[var(--line-mid)] bg-[var(--paper)] flex items-center justify-center shrink-0">
                          <Icon className="h-4 w-4 text-[var(--ink)]" />
                        </span>
                        <span className="min-w-0">
                          <span className="block text-xs font-extrabold text-[var(--ink)]">
                            {item.title}
                          </span>
                          <span className="block text-[11px] font-medium text-[var(--ink-2)] leading-snug">
                            {item.desc}
                          </span>
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Resources 2-Column Dropdown Trigger */}
            <div className="relative">
              <button
                type="button"
                aria-expanded={openMenu === "resources"}
                onClick={() =>
                  setOpenMenu((prev) => (prev === "resources" ? null : "resources"))
                }
                className={`inline-flex items-center gap-1 rounded-full px-3.5 py-1.5 transition-colors ${
                  openMenu === "resources"
                    ? "bg-[var(--paper)] border-2 border-[var(--ink)] shadow-[var(--sh-sm)]"
                    : "hover:bg-[var(--paper-2)] border-2 border-transparent"
                }`}
              >
                Resources
                <ChevronDown
                  className={`h-3.5 w-3.5 transition-transform ${
                    openMenu === "resources" ? "rotate-180" : ""
                  }`}
                />
              </button>

              {openMenu === "resources" && (
                <div className="absolute left-0 top-[calc(100%+10px)] w-[540px] rounded-[var(--r-lg)] border-2 border-[var(--ink)] bg-[var(--canvas)] p-4 shadow-[var(--sh-lg)] z-50 grid grid-cols-12 gap-4">
                  <div className="col-span-6 space-y-2 border-r border-[var(--line-soft)] pr-3">
                    <p className="font-mono text-[10px] font-extrabold uppercase tracking-wider text-[var(--ink-3)]">
                      Explore Live Work
                    </p>
                    <Link
                      href="/portfolio/priya_strict"
                      onClick={() => setOpenMenu(null)}
                      className="flex items-start gap-2.5 rounded-[var(--r)] p-2 hover:bg-[var(--paper-2)] no-underline text-[var(--ink)]"
                    >
                      <Award className="h-4 w-4 shrink-0 mt-0.5 text-[var(--accent)]" />
                      <span>
                        <span className="block text-xs font-extrabold">Sample Student Portfolio</span>
                        <span className="block text-[11px] font-medium text-[var(--ink-2)]">
                          Inspect verified PRs &amp; ATS resume bullets
                        </span>
                      </span>
                    </Link>
                    <Link
                      href="/recruiter/VIT-2026"
                      onClick={() => setOpenMenu(null)}
                      className="flex items-start gap-2.5 rounded-[var(--r)] p-2 hover:bg-[var(--paper-2)] no-underline text-[var(--ink)]"
                    >
                      <Building2 className="h-4 w-4 shrink-0 mt-0.5 text-[var(--accent)]" />
                      <span>
                        <span className="block text-xs font-extrabold">Recruiter Shortlist Portal</span>
                        <span className="block text-[11px] font-medium text-[var(--ink-2)]">
                          Rank campus cohorts by real JD fit &amp; scores
                        </span>
                      </span>
                    </Link>
                    <button
                      type="button"
                      onClick={() => {
                        setOpenMenu(null);
                        onOpenAuth({ portal: "student", studentTab: "login", openDemo: true });
                      }}
                      className="w-full text-left flex items-start gap-2.5 rounded-[var(--r)] p-2 hover:bg-[var(--paper-2)]"
                    >
                      <Play className="h-4 w-4 shrink-0 mt-0.5 text-[var(--success)]" />
                      <span>
                        <span className="block text-xs font-extrabold">Interactive Demo Access</span>
                        <span className="block text-[11px] font-medium text-[var(--ink-2)]">
                          Preview full workspace with evaluator key
                        </span>
                      </span>
                    </button>
                  </div>

                  <div className="col-span-6 space-y-1.5">
                    <p className="font-mono text-[10px] font-extrabold uppercase tracking-wider text-[var(--ink-3)] px-1">
                      Curriculum Tracks
                    </p>
                    {TRACK_PREVIEWS.map((track) => (
                      <button
                        key={track.id}
                        type="button"
                        onClick={() => {
                          setActiveTrackId(track.id);
                          jumpToSection("tracks");
                        }}
                        className="w-full text-left rounded-[var(--r-sm)] px-2 py-1.5 text-xs font-bold text-[var(--ink-2)] hover:text-[var(--ink)] hover:bg-[var(--paper-2)] transition-colors"
                      >
                        {track.label}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => {
                        setOpenMenu(null);
                        onOpenAuth({ portal: "institute", instituteTab: "apply" });
                      }}
                      className="w-full text-left rounded-[var(--r-sm)] px-2 py-1.5 text-xs font-extrabold text-[var(--accent)] hover:bg-[var(--paper-2)]"
                    >
                      Campus Pilot Licensing &rarr;
                    </button>
                    <div className="pt-2 mt-2 border-t border-[var(--line-soft)] flex flex-wrap gap-x-3 gap-y-1 px-2 text-[11px] font-bold">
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

            {/* Pricing Modal Trigger (No Direct Price Numbers Shown Outside) */}
            <button
              type="button"
              onClick={() => {
                setOpenMenu(null);
                onOpenPricing();
              }}
              className="rounded-full px-3.5 py-1.5 hover:bg-[var(--paper-2)] border-2 border-transparent transition-colors"
            >
              Pricing
            </button>
          </nav>

          {/* Right Action Cluster: Sign In + Start for free + Theme Toggle */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onOpenAuth({ portal: "student", studentTab: "login" })}
              className="hidden sm:inline-flex items-center justify-center rounded-[var(--r)] px-3 py-1.5 text-xs font-extrabold text-[var(--ink)] hover:bg-[var(--paper-2)] transition-colors"
            >
              Sign In
            </button>
            <Button
              type="button"
              variant="accent"
              accentColor="blue"
              size="sm"
              onClick={() => onOpenAuth({ portal: "student", studentTab: "register" })}
              className="!h-8 sm:!h-9 px-3 sm:px-4 text-xs"
            >
              Start for free
            </Button>
            <ThemeToggle />
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="Toggle navigation menu"
              className="btn press md:hidden !h-8 !w-8 !p-0"
            >
              {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {/* Mobile Drawer Menu (< 768px) */}
        {mobileMenuOpen && (
          <div className="md:hidden border-t-2 border-[var(--ink)] bg-[var(--canvas)] px-4 py-3 space-y-2">
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => jumpToSection("workflow")}
                className="btn press !h-9 text-xs justify-center"
              >
                Platform
              </button>
              <button
                type="button"
                onClick={() => jumpToSection("tracks")}
                className="btn press !h-9 text-xs justify-center"
              >
                Tracks &amp; Docs
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onOpenPricing();
                }}
                className="btn press !h-9 text-xs justify-center"
              >
                <Sparkles className="h-3.5 w-3.5" />
                Pricing
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onOpenAuth({ portal: "student", studentTab: "login" });
                }}
                className="btn press !h-9 text-xs justify-center"
              >
                Sign In
              </button>
            </div>
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onOpenAuth({ portal: "student", studentTab: "login", openDemo: true });
              }}
              className="btn press btn-accent-yellow w-full !h-9 text-xs justify-center"
            >
              Try Interactive Demo
            </button>
          </div>
        )}
      </header>

      <main className="flex-1 w-full">
        {/* Session Notice Banner when redirected by Middleware */}
        {sessionNotice && (
          <div className="max-w-5xl mx-auto px-4 pt-4">
            <div className="rounded-[var(--r)] border-2 border-[var(--ink)] bg-[var(--yellow)] px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs font-extrabold text-[#111] shadow-[var(--sh-sm)]">
              <span>
                {sessionNotice === "session_expired"
                  ? "Session Expired — You were logged out after 5 minutes of inactivity. Sign in again to continue."
                  : "Authentication Required — Sign in to access your RoleLoop engineering workspace."}
              </span>
              <button
                type="button"
                onClick={() => onOpenAuth({ portal: "student", studentTab: "login" })}
                className="underline font-black"
              >
                Open Sign In &rarr;
              </button>
            </div>
          </div>
        )}

        {/* Section 1: Architectural Hero + Attached 3-Tab Product Showcase */}
        <section className="relative border-b-2 border-[var(--ink)] bg-[var(--paper)]">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 sm:pt-14 pb-12 sm:pb-16">
            {/* Hero Framing Header with Architectural Corner Brackets */}
            <div className="relative rounded-[var(--r-lg)] border border-[var(--line-mid)] bg-[var(--surface)]/75 px-5 sm:px-10 py-8 sm:py-11 text-center space-y-5">
              {/* Subtle Corner Registration Marks (Architectural geometric cue in RoleLoop ink) */}
              <span
                aria-hidden="true"
                className="hidden sm:block absolute -top-2 -left-2 font-mono text-sm font-bold text-[var(--ink-3)] select-none"
              >
                +
              </span>
              <span
                aria-hidden="true"
                className="hidden sm:block absolute -top-2 -right-2 font-mono text-sm font-bold text-[var(--ink-3)] select-none"
              >
                +
              </span>

              <div className="flex justify-center">
                <span className="inline-flex items-center gap-2 rounded-full border border-[var(--line-mid)] bg-[var(--yellow)] px-3 py-1 font-mono text-[10.5px] font-extrabold uppercase tracking-wider text-[#111]">
                  Simulated Engineering Workplace · 14 Roles
                </span>
              </div>

              <h1 className="display text-3xl sm:text-5xl lg:text-[54px] leading-[1.06] tracking-tight max-w-3xl mx-auto">
                Real Company Workflow.
                <span className="block text-[var(--ink-3)] mt-1">Zero Toy Clones.</span>
              </h1>

              <p className="max-w-2xl mx-auto text-sm sm:text-base font-medium text-[var(--ink-2)] leading-relaxed">
                Start from zero and master real software delivery through interactive visual lessons, pull requests, SQL sandboxes, and automated code audits.
              </p>

              <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={() =>
                    onOpenAuth({ portal: "student", studentTab: "login", openDemo: true })
                  }
                  className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-extrabold text-[var(--ink)] underline underline-offset-4 hover:text-[var(--accent)] px-2 py-2"
                >
                  <Play className="h-3.5 w-3.5 shrink-0" />
                  Try Interactive Demo
                </button>

                <Button
                  type="button"
                  variant="accent"
                  accentColor="blue"
                  size="lg"
                  onClick={() => onOpenAuth({ portal: "student", studentTab: "register" })}
                >
                  Start for free
                  <ArrowRight className="h-4 w-4" />
                </Button>

                <Button
                  type="button"
                  size="md"
                  onClick={() => onOpenAuth({ portal: "institute", instituteTab: "login" })}
                >
                  <Building2 className="h-3.5 w-3.5" />
                  Institute Portal
                </Button>
              </div>
            </div>

            {/* 3-Tab Live RoleLoop Product Window */}
            <div id="showcase" className="mt-8 sm:mt-10 space-y-3 scroll-mt-20">
              <div
                role="tablist"
                aria-label="RoleLoop live workflow demonstrations"
                className="flex flex-wrap items-center justify-center gap-2"
              >
                {SHOWCASE_TABS.map((tab) => {
                  const selected = tab.id === currentShowcase.id;
                  return (
                    <button
                      key={tab.id}
                      role="tab"
                      type="button"
                      aria-selected={selected}
                      onClick={() => setActiveShowcaseId(tab.id)}
                      className={`rounded-full px-3.5 py-1.5 text-xs font-extrabold transition-all border-2 ${
                        selected
                          ? "border-[var(--ink)] bg-[var(--yellow)] text-[#111] shadow-[var(--sh-sm)]"
                          : "border-transparent bg-[var(--surface)] text-[var(--ink-2)] hover:border-[var(--line-mid)]"
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>

              {/* Framed Browser/IDE Window */}
              <div className="rounded-[var(--r-lg)] border-2 border-[var(--ink)] bg-[var(--canvas)] shadow-[var(--sh-lg)] overflow-hidden">
                {/* Window Chrome */}
                <div className="border-b-2 border-[var(--ink)] bg-[var(--surface)] px-4 py-2.5 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="inline-flex items-center gap-1.5 shrink-0" aria-hidden="true">
                      <span className="h-2.5 w-2.5 rounded-full bg-[var(--coral)] border border-[var(--ink)]" />
                      <span className="h-2.5 w-2.5 rounded-full bg-[var(--yellow)] border border-[var(--ink)]" />
                      <span className="h-2.5 w-2.5 rounded-full bg-[var(--mint)] border border-[var(--ink)]" />
                    </span>
                    <span className="font-mono text-[11px] font-bold text-[var(--ink-2)] truncate ml-2">
                      {currentShowcase.filePath}
                    </span>
                    <Mark color="surface" className="hidden sm:inline-flex !text-[10px]">
                      {currentShowcase.badge}
                    </Mark>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      onOpenAuth({ portal: "student", studentTab: "login", openDemo: true })
                    }
                    className="inline-flex items-center gap-1 text-[11px] font-extrabold text-[var(--accent)] hover:underline"
                  >
                    Open Live Workspace
                    <ArrowRight className="h-3 w-3" />
                  </button>
                </div>

                {/* Split Showcase Body */}
                <div className="grid grid-cols-1 lg:grid-cols-12">
                  {/* Left: Crisp Code & Execution Buffer */}
                  <div className="lg:col-span-7 p-4 sm:p-5 bg-[#181817] text-[#f5f2ea] font-mono text-xs overflow-x-auto">
                    <div className="flex items-center justify-between pb-3 mb-3 border-b border-white/10 text-[10px] text-[#a9a397]">
                      <span>ROLELOOP BROWSER SANDBOX</span>
                      <span className="inline-flex items-center gap-1 text-[var(--acid)]">
                        <Terminal className="h-3 w-3" />
                        Verified Output
                      </span>
                    </div>
                    <div className="space-y-1">
                      {currentShowcase.codeLines.map((line) => (
                        <div
                          key={line.n}
                          className={`flex items-start gap-3 px-2 py-0.5 rounded ${
                            "highlight" in line && line.highlight
                              ? "bg-[#3554f5]/25 border-l-2 border-[#fadd7c]"
                              : ""
                          }`}
                        >
                          <span className="w-4 text-right text-[#7a746a] select-none shrink-0">
                            {line.n}
                          </span>
                          <pre className="whitespace-pre text-[11px] sm:text-xs font-mono leading-relaxed">
                            {line.text}
                          </pre>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Right: RoleLoop Tutor / Audit Output */}
                  <div className="lg:col-span-5 p-4 sm:p-5 bg-[var(--paper-2)] border-t-2 lg:border-t-0 lg:border-l-2 border-[var(--ink)] flex flex-col justify-between gap-4">
                    <div className="space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <Label className="!text-[10px]">{currentShowcase.hintTitle}</Label>
                        <Mark color="mint" className="!text-[10px]">
                          All Checks Pass
                        </Mark>
                      </div>
                      <p className="text-xs font-semibold text-[var(--ink-2)] leading-relaxed">
                        {currentShowcase.hintPrompt}
                      </p>

                      <div className="space-y-2 pt-1">
                        {currentShowcase.checks.map((chk) => (
                          <div
                            key={chk.label}
                            className="rounded-[var(--r-sm)] border border-[var(--line-mid)] bg-[var(--canvas)] px-3 py-2 flex items-center justify-between gap-2 text-xs"
                          >
                            <span className="inline-flex items-center gap-1.5 font-bold text-[var(--ink)]">
                              <CheckCircle2 className="h-3.5 w-3.5 text-[var(--success)] shrink-0" />
                              {chk.label}
                            </span>
                            <span className="font-mono text-[10px] font-bold text-[var(--ink-2)]">
                              {chk.result}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="flex items-center justify-between pt-2 border-t border-[var(--line-soft)] text-[11px]">
                      <span className="font-semibold text-[var(--ink-3)]">
                        Synced to Verified Portfolio
                      </span>
                      <Link
                        href="/portfolio/priya_strict"
                        className="font-extrabold text-[var(--ink)] underline hover:text-[var(--accent)]"
                      >
                        Inspect Sample Portfolio &rarr;
                      </Link>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Section 2: 4-Step Delivery Workflow */}
        <section id="workflow" className="border-b-2 border-[var(--ink)] bg-[var(--canvas)] py-12 sm:py-16 scroll-mt-16">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
            <div className="max-w-2xl space-y-2">
              <Label>How One RoleLoop Sprint Works</Label>
              <h2 className="headline text-2xl sm:text-3xl">
                Every day follows a real engineering release cycle.
              </h2>
              <p className="text-xs sm:text-sm text-[var(--ink-2)] leading-relaxed">
                Move seamlessly from product requirements and UI handoff to production code checks, automated audits, and recruiter-ready evidence.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {[
                {
                  step: "01",
                  title: "Plan & Spec",
                  color: "var(--yellow)",
                  desc: "Read acceptance criteria inside Jira (Demo), review responsive specs in Figma (Demo), and clarify edge cases.",
                },
                {
                  step: "02",
                  title: "Code & Pull Requests",
                  color: "var(--mint)",
                  desc: "Implement business logic in Python, Java, or TypeScript, execute PostgreSQL queries, and open peer-reviewed PRs.",
                },
                {
                  step: "03",
                  title: "Code Audit & CI Gate",
                  color: "var(--lavender)",
                  desc: "Validate boundary failures, pass automated security & coverage checks, and resolve live Sentry telemetry alerts.",
                },
                {
                  step: "04",
                  title: "Verified Recruiter Proof",
                  color: "var(--acid)",
                  desc: "Export realistic ATS experience bullets backed by real deliverables and shareable proof URLs.",
                },
              ].map((card) => (
                <div
                  key={card.step}
                  className="rounded-[var(--r)] border-2 border-[var(--ink)] bg-[var(--surface)] p-5 shadow-[var(--sh-sm)] flex flex-col justify-between gap-4"
                >
                  <div className="space-y-2.5">
                    <span
                      className="inline-flex items-center justify-center rounded-[var(--r-sm)] border-2 border-[var(--ink)] px-2 py-0.5 font-mono text-xs font-black text-[#111]"
                      style={{ backgroundColor: card.color }}
                    >
                      STEP {card.step}
                    </span>
                    <h3 className="text-base font-extrabold">{card.title}</h3>
                    <p className="text-xs text-[var(--ink-2)] leading-relaxed">
                      {card.desc}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Section 3: Platform Capabilities Grid (#projects) */}
        <section id="projects" className="border-b-2 border-[var(--ink)] bg-[var(--paper)] py-12 sm:py-16 scroll-mt-16">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div className="max-w-xl space-y-2">
                <Label>Zero Setup · Browser-Native Labs</Label>
                <h2 className="headline text-2xl sm:text-3xl">
                  Built for students, mentors, and college cohorts.
                </h2>
              </div>
              <Button
                type="button"
                size="sm"
                onClick={() => onOpenAuth({ portal: "student", studentTab: "register" })}
              >
                Create Free Account &rarr;
              </Button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div className="rounded-[var(--r-lg)] border-2 border-[var(--ink)] bg-[var(--canvas)] p-6 shadow-[var(--sh)] space-y-3">
                <div className="flex items-center gap-2">
                  <span className="h-8 w-8 rounded-[var(--r-sm)] border-2 border-[var(--ink)] bg-[var(--yellow)] flex items-center justify-center">
                    <GitBranch className="h-4 w-4 text-[#111]" />
                  </span>
                  <h3 className="text-lg font-extrabold">100 Projects Across 14 Roles</h3>
                </div>
                <p className="text-xs sm:text-sm text-[var(--ink-2)] leading-relaxed">
                  Progress from Foundation projects into scale systems across Business Analysis, UX, Frontend, Backend APIs, Data Engineering, Security, QA &amp; DevOps.
                </p>
                <div className="flex flex-wrap gap-1.5 pt-1">
                  <Mark color="surface">ShopFast Commerce</Mark>
                  <Mark color="surface">FinTrack Ledger</Mark>
                  <Mark color="surface">MediBook Health</Mark>
                  <Mark color="surface">ExamScale Queue</Mark>
                </div>
              </div>

              <div className="rounded-[var(--r-lg)] border-2 border-[var(--ink)] bg-[var(--canvas)] p-6 shadow-[var(--sh)] space-y-3">
                <div className="flex items-center gap-2">
                  <span className="h-8 w-8 rounded-[var(--r-sm)] border-2 border-[var(--ink)] bg-[var(--mint)] flex items-center justify-center">
                    <Wrench className="h-4 w-4 text-[#111]" />
                  </span>
                  <h3 className="text-lg font-extrabold">Realistic Company Tooling Included</h3>
                </div>
                <p className="text-xs sm:text-sm text-[var(--ink-2)] leading-relaxed">
                  Every project comes wired with Jira (Demo), GitHub PR reviews, PostgreSQL SQL Studio, Postman API Tester, Figma (Demo) inspector, and Sentry monitoring.
                </p>
                <div className="flex flex-wrap gap-1.5 pt-1">
                  <Mark color="mint">Jira (Demo)</Mark>
                  <Mark color="blue">GitHub PRs</Mark>
                  <Mark color="cyan">SQL Studio</Mark>
                  <Mark color="lavender">Figma (Demo)</Mark>
                </div>
              </div>

              <div className="rounded-[var(--r-lg)] border-2 border-[var(--ink)] bg-[var(--canvas)] p-6 shadow-[var(--sh)] space-y-3">
                <div className="flex items-center gap-2">
                  <span className="h-8 w-8 rounded-[var(--r-sm)] border-2 border-[var(--ink)] bg-[var(--pink)] flex items-center justify-center">
                    <Database className="h-4 w-4 text-[#111]" />
                  </span>
                  <h3 className="text-lg font-extrabold">Visual Learning Hub &amp; 40 Exams</h3>
                </div>
                <p className="text-xs sm:text-sm text-[var(--ink-2)] leading-relaxed">
                  Explore 414 step-by-step animated lessons across 12 technical tracks, 120 placement coding problems with hints &amp; dry runs, and 40 timed browser assessments.
                </p>
                <div className="flex flex-wrap gap-1.5 pt-1">
                  <Mark color="yellow">Java &amp; Python</Mark>
                  <Mark color="acid">SQL Tables</Mark>
                  <Mark color="orange">System Design</Mark>
                </div>
              </div>

              <div className="rounded-[var(--r-lg)] border-2 border-[var(--ink)] bg-[var(--canvas)] p-6 shadow-[var(--sh)] space-y-3">
                <div className="flex items-center gap-2">
                  <span className="h-8 w-8 rounded-[var(--r-sm)] border-2 border-[var(--ink)] bg-[var(--blue)] flex items-center justify-center">
                    <GraduationCap className="h-4 w-4 text-[#111]" />
                  </span>
                  <h3 className="text-lg font-extrabold">Batch Mode &amp; Recruiter Shortlists</h3>
                </div>
                <p className="text-xs sm:text-sm text-[var(--ink-2)] leading-relaxed">
                  Institutions onboard 100 to 2,000+ students in guided squads and publish live JD-ranked candidate portals for campus hiring drives.
                </p>
                <div className="flex flex-wrap gap-3 pt-1 text-xs font-extrabold">
                  <Link href="/recruiter/VIT-2026" className="underline hover:text-[var(--accent)]">
                    View Sample Recruiter Shortlist &rarr;
                  </Link>
                  <button
                    type="button"
                    onClick={() => onOpenAuth({ portal: "institute", instituteTab: "apply" })}
                    className="underline text-[var(--accent)]"
                  >
                    Apply for Campus Pilot
                  </button>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Section 4: Interactive Track Explorer (#tracks) */}
        <section id="tracks" className="border-b-2 border-[var(--ink)] bg-[var(--canvas)] py-12 sm:py-16 scroll-mt-16">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
            <div className="space-y-2">
              <Label>Zero-to-Hero Curriculum Preview</Label>
              <h2 className="headline text-2xl sm:text-3xl">
                Interactive tracks tailored to real software jobs.
              </h2>
            </div>

            <div className="flex flex-wrap gap-2">
              {TRACK_PREVIEWS.map((track) => {
                const active = track.id === currentTrack.id;
                return (
                  <button
                    key={track.id}
                    type="button"
                    onClick={() => setActiveTrackId(track.id)}
                    className={`rounded-[var(--r)] border-2 px-3.5 py-2 text-xs font-extrabold transition-all ${
                      active
                        ? "border-[var(--ink)] bg-[var(--yellow)] text-[#111] shadow-[var(--sh-sm)]"
                        : "border-[var(--line-mid)] bg-[var(--surface)] text-[var(--ink-2)] hover:border-[var(--ink)]"
                    }`}
                  >
                    {track.label}
                  </button>
                );
              })}
            </div>

            <div className="rounded-[var(--r-lg)] border-2 border-[var(--ink)] bg-[var(--surface)] p-6 shadow-[var(--sh)] grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
              <div className="lg:col-span-7 space-y-3">
                <Mark color="acid">{currentTrack.label}</Mark>
                <h3 className="headline text-xl sm:text-2xl">{currentTrack.title}</h3>
                <p className="text-xs sm:text-sm text-[var(--ink-2)] leading-relaxed">
                  {currentTrack.summary}
                </p>
                <p className="text-xs font-extrabold text-[var(--ink)]">
                  Featured Project:{" "}
                  <span className="font-mono text-[var(--accent)]">
                    {currentTrack.projectExample}
                  </span>
                </p>
              </div>
              <div className="lg:col-span-5 rounded-[var(--r)] border border-[var(--line-mid)] bg-[var(--canvas)] p-4 space-y-3">
                <Label className="!text-[10px]">Included Milestones</Label>
                <ul className="space-y-2 text-xs font-bold">
                  {currentTrack.skills.map((skill) => (
                    <li key={skill} className="flex items-center gap-2">
                      <CheckCircle2 className="h-3.5 w-3.5 text-[var(--success)] shrink-0" />
                      <span>{skill}</span>
                    </li>
                  ))}
                </ul>
                <Button
                  type="button"
                  variant="accent"
                  accentColor="blue"
                  size="sm"
                  onClick={() => onOpenAuth({ portal: "student", studentTab: "register" })}
                  className="w-full"
                >
                  Start {currentTrack.label} Free
                  <ArrowRight className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>
          </div>
        </section>

        {/* Section 5: Bottom Callout CTA Band */}
        <section className="bg-[var(--paper)] py-12 sm:py-16">
          <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="rounded-[var(--r-lg)] border-2 border-[var(--ink)] bg-[var(--yellow)] p-6 sm:p-10 shadow-[var(--sh-lg)] flex flex-col md:flex-row md:items-center justify-between gap-6 text-[#111]">
              <div className="space-y-2 max-w-xl">
                <span className="font-mono text-[10.5px] font-extrabold uppercase tracking-wider text-[#2b2a27]">
                  5-Day Free Trial · No Setup Required
                </span>
                <h2 className="display text-2xl sm:text-3xl text-[#111]">
                  Ready to build real engineering proof?
                </h2>
                <p className="text-xs sm:text-sm font-medium text-[#2b2a27]">
                  Create your student account with email OTP or open your campus batch portal in seconds.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3 shrink-0">
                <Button
                  type="button"
                  variant="primary"
                  size="lg"
                  onClick={() => onOpenAuth({ portal: "student", studentTab: "register" })}
                >
                  Start for free
                  <ArrowRight className="h-4 w-4" />
                </Button>
                <button
                  type="button"
                  onClick={onOpenPricing}
                  className="btn press !h-10 bg-white text-[#111] border-2 border-[#111] px-4 text-xs font-extrabold"
                >
                  View Plans
                </button>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* 4-Column Architectural Footer */}
      <footer className="border-t-2 border-[var(--ink)] bg-[var(--surface)] text-[var(--ink)]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-12">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-8">
            {/* Brand Summary Column */}
            <div className="md:col-span-4 space-y-3">
              <RoleLoopBrand size={25} />
              <p className="text-xs text-[var(--ink-2)] leading-relaxed max-w-xs">
                The simulated software company workspace for students and colleges. Master 14 roles across 100 real-world projects with verified portfolio proof.
              </p>
              <a
                href="mailto:support@roleloop.in"
                className="inline-block text-xs font-extrabold text-[var(--ink)] underline hover:text-[var(--accent)]"
              >
                support@roleloop.in
              </a>
            </div>

            {/* 4 Clean Navigation Columns */}
            <div className="md:col-span-8 grid grid-cols-2 sm:grid-cols-4 gap-6 text-xs">
              <div className="space-y-2.5">
                <p className="font-extrabold text-[var(--ink)]">Platform</p>
                <ul className="space-y-2 text-[var(--ink-2)] font-medium">
                  <li>
                    <button type="button" onClick={() => jumpToSection("workflow")} className="hover:text-[var(--ink)] hover:underline text-left">
                      14-Role Workflow
                    </button>
                  </li>
                  <li>
                    <button type="button" onClick={() => jumpToSection("projects")} className="hover:text-[var(--ink)] hover:underline text-left">
                      100 Real Projects
                    </button>
                  </li>
                  <li>
                    <button
                      type="button"
                      onClick={() => {
                        setActiveShowcaseId("audit");
                        jumpToSection("showcase");
                      }}
                      className="hover:text-[var(--ink)] hover:underline text-left"
                    >
                      Code Audit &amp; CI
                    </button>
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
                </ul>
              </div>
            </div>
          </div>

          <div className="mt-10 pt-5 border-t border-[var(--line-soft)] flex flex-wrap items-center justify-between gap-3 text-[11px] font-semibold text-[var(--ink-3)]">
            <div className="flex flex-wrap items-center gap-4">
              <span>&copy; 2026 RoleLoop. All rights reserved.</span>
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
              <span className="font-mono text-[10px]">Encrypted Session Auth</span>
              <ThemeToggle />
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
