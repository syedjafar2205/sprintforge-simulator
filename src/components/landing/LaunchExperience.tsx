"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  Activity,
  ArrowRight,
  Award,
  BookOpen,
  Building2,
  CheckCircle2,
  ChevronDown,
  Code2,
  Cpu,
  Database,
  FileCode2,
  GitBranch,
  GraduationCap,
  Layers,
  Lock,
  Menu,
  Play,
  ShieldCheck,
  Sparkles,
  Terminal,
  Users,
  Wrench,
  X,
} from "lucide-react";
import { RoleLoopBrand, RoleLoopLogo } from "../roleloop/RoleLoopLogo";
import { Button, Label, Mark, ThemeToggle } from "../roleloop/ui";
import { runJavaScriptInSandbox, runSqlInBrowserWasm } from "../../domain/browser-runner";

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
    id: "basics",
    label: "0. Learn Basics Visually",
    badge: "Visual Track 1 · Free Day 1",
    filePath: "visual-hub/lesson-01-tables.sql",
    hintTitle: "Visual Lesson 1 · Watch Every Step Animate",
    hintPrompt:
      "Learn with animated diagrams and simple analogies first—zero coding background needed to start.",
    chips: ["@lesson-01.sql", "@5-min-practice"],
    codeLines: [
      { n: 1, text: "-- A database table works like a neat spreadsheet", highlight: true },
      { n: 2, text: "SELECT title, price FROM books" },
      { n: 3, text: "WHERE price <= 200;" },
      { n: 4, text: "-- Matching rows light up step-by-step on mobile!", highlight: true },
    ],
    checks: [
      { label: "Animated Visual Trace", result: "Watch every row & arrow move", pass: true },
      { label: "Plain-English Guide", result: "Zero confusing tech jargon", pass: true },
      { label: "Track 1 Included Free", result: "57 Visual Lessons unlocked Day 1", pass: true },
    ],
  },
  {
    id: "api",
    label: "1. Fix API Stock Guard",
    badge: "RL-104 · Backend Developer",
    filePath: "src/routes/checkout.ts",
    hintTitle: "Super Hint · Edge Guard Verification",
    hintPrompt:
      "Reject zero, negative, or non-integer item quantities with HTTP 400 before reserving stock.",
    chips: ["@spec.md", "@checkout.ts"],
    codeLines: [
      { n: 1, text: "export async function reserveStock(sku: string, qty: number) {" },
      { n: 2, text: "  if (!Number.isInteger(qty) || qty <= 0) {", highlight: true },
      { n: 3, text: '    return { status: 400, error: "Quantity must be >= 1" };', highlight: true },
      { n: 4, text: "  }" },
      { n: 5, text: "  const updated = await db.decrementAvailable(sku, qty);" },
      { n: 6, text: '  if (!updated) return { status: 409, error: "Out of stock" };' },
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
    chips: ["@ci-gate.yml", "@audit.json"],
    codeLines: [
      { n: 1, text: "✓ Security Grade: A  (Input & auth guards clean)" },
      { n: 2, text: "✓ Reliability Grade: A  (Unhandled exceptions: 0)" },
      { n: 3, text: "✓ Unit + Edge Tests: Verified in browser runner", highlight: true },
      { n: 4, text: "✓ Quality Gate: Code audit checks passed" },
      { n: 5, text: "✓ Deliverables: Sprint specs & audit trail saved", highlight: true },
      { n: 6, text: "✓ Recruiter Portfolio: Signed proof ready" },
    ],
    checks: [
      { label: "Security Audit", result: "Pass · Clean input boundaries", pass: true },
      { label: "Browser Unit Tests", result: "All test cases passing", pass: true },
      { label: "Portfolio Sync", result: "Verified proof exported", pass: true },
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
    chips: ["@schema.sql", "@012_reserve.sql"],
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
    title: "Java Basics to Algorithms, Spring APIs & Backend Delivery",
    summary:
      "Learn Java control flow, OOP, and algorithms with animated step-by-step diagrams, then run Java 17 code and backend tasks in the browser.",
    projectExample: "ShopFast Commerce · Flash-Sale Overbooking & Coupon Guard",
    skills: ["99 Java Visual Lessons", "50 Java Interview Qs", "Browser Java 17 Runner", "Timed Backend Exams"],
  },
  {
    id: "python",
    label: "Python & AI",
    title: "Python Core, Algorithms, Machine Learning & LLM Workflows",
    summary:
      "Master Python fundamentals and data structures visually, run real Python scripts inside WebAssembly, and explore ML & LLM visual courses.",
    projectExample: "SupportAI Desk · Ticket Triage & Safe AI Gateway",
    skills: ["98 Python Visual Lessons", "50 Python Interview Qs", "In-Browser Python WASM", "ML & LLM Tracks"],
  },
  {
    id: "sql",
    label: "SQL & Data",
    title: "Interactive PostgreSQL Tables, Joins & Query Execution",
    summary:
      "Watch database rows filter, join, group, and update live in SQL Visual Lessons (Track 1 Free!), then practice real SQL queries in the playground.",
    projectExample: "LedgerDrift Auditor · Payment Variance & Audit Queries",
    skills: ["57 SQL Visual Lessons (Free!)", "20 SQL Interview Drills", "Live Browser SQL Studio", "Joins & Aggregations"],
  },
  {
    id: "frontend",
    label: "React & UI",
    title: "HTML, CSS, JavaScript, TypeScript & React Interfaces",
    summary:
      "Understand web layout, state, and async UI visually, preview live HTML/CSS changes inside the studio, and fix responsive bugs across phones.",
    projectExample: "MediBook Health · Mobile Appointment Slot & Error Banner UI",
    skills: ["HTML/CSS & React Tracks", "Live Browser UI Preview", "Mobile Viewport Checks", "UI Spec Lab"],
  },
  {
    id: "sysdesign",
    label: "System Design",
    title: "Queues, Rate Limiters, Caches & Production Reliability",
    summary:
      "Watch animated isometric system diagrams trace traffic through load balancers, caches, queues, and databases step by step.",
    projectExample: "ExamScale Queue · High-Traffic Submission Buffer",
    skills: ["40 Isometric Visual Lessons", "Rate Limiters & Caches", "Async Queues & Retries", "Scaling Trade-offs"],
  },
  {
    id: "qa",
    label: "Security & QA",
    title: "Code Audit, Edge-Case Testing & PR Review Workflow",
    summary:
      "Inspect code quality reports, validate boundary inputs, review pull requests inside Company Tools, and clear automated CI gates.",
    projectExample: "TenantLock RLS · Access Control & Boundary Verification",
    skills: ["QA & Security Visual Track", "Code Audit & CI Gate", "Interactive PR Review Lab", "Mock Interview Prep"],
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
  const [activeShowcaseId, setActiveShowcaseId] =
    useState<(typeof SHOWCASE_TABS)[number]["id"]>("basics");
  const [activeTrackId, setActiveTrackId] =
    useState<(typeof TRACK_PREVIEWS)[number]["id"]>("backend");
  const [activeRolePillId, setActiveRolePillId] =
    useState<(typeof ROLE_CONTEXT_PILLS)[number]["id"]>("be");
  const [demoPreviewOpen, setDemoPreviewOpen] = useState(false);
  const [demoPreviewTab, setDemoPreviewTab] = useState<"code" | "visual">("code");
  const [demoLang, setDemoLang] = useState<"js" | "sql">("js");
  const [demoCode, setDemoCode] = useState(
    `const myName = "Asha";\nconsole.log("Hello, " + myName + "!");\nconsole.log("Day 1 works with zero setup!");`
  );
  const [demoOutput, setDemoOutput] = useState<string | null>(null);
  const [demoRunning, setDemoRunning] = useState(false);
  const [demoVisualStep, setDemoVisualStep] = useState(0);
  const navRef = useRef<HTMLDivElement>(null);

  async function handleRunPublicDemo() {
    setDemoRunning(true);
    try {
      if (demoLang === "sql") {
        const res = await runSqlInBrowserWasm(demoCode);
        setDemoOutput(res.output || (res.ok ? "(no rows)" : "Check your SQL syntax."));
      } else {
        const res = await runJavaScriptInSandbox(demoCode);
        setDemoOutput(res.output || (res.ok ? "(finished)" : "Check your code."));
      }
    } finally {
      setDemoRunning(false);
    }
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
        setDemoPreviewOpen(false);
      }
    }
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleEsc);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleEsc);
    };
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const nodes = Array.from(document.querySelectorAll<HTMLElement>(".rl-reveal"));
    if (nodes.length === 0) return;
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
      { threshold: 0.08, rootMargin: "0px 0px -30px 0px" }
    );
    nodes.forEach((n) => observer.observe(n));
    return () => observer.disconnect();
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
  const currentRolePill =
    ROLE_CONTEXT_PILLS.find((r) => r.id === activeRolePillId) ?? ROLE_CONTEXT_PILLS[0];

  return (
    <div className="min-h-dvh bg-[var(--paper)] text-[var(--ink)] flex flex-col overflow-x-clip">
      {/* Sticky Enlarged Architectural Launch Navbar (72px height, wide container) */}
      <header
        ref={navRef}
        className="sticky top-0 z-40 w-full border-b-2 border-[var(--ink)] bg-[var(--surface)]/92 backdrop-blur-md pt-[env(safe-area-inset-top)]"
      >
        <div className="max-w-[1440px] mx-auto w-full h-[64px] sm:h-[74px] px-2.5 min-[400px]:px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-1.5 sm:gap-4 relative">
          {/* Brand Logo (~18% enlarged on sm+) */}
          <Link
            href="/"
            className="flex items-center no-underline shrink-0"
            aria-label="RoleLoop Home"
          >
            <span className="inline-flex sm:hidden">
              <RoleLoopBrand size={24} compact />
            </span>
            <span className="hidden sm:inline-flex">
              <RoleLoopBrand size={32} />
            </span>
          </Link>

          {/* Center Navigation Pill Capsule (+15-20% size & hover micro-motion) */}
          <nav
            aria-label="Primary launch navigation"
            className="hidden md:flex items-center gap-1 rounded-full border-2 border-[var(--ink)] bg-[var(--paper-2)] p-1.5 text-sm font-extrabold shadow-[var(--sh-sm)]"
          >
            {/* Platform Dropdown Trigger */}
            <div className="relative">
              <button
                type="button"
                aria-expanded={openMenu === "platform"}
                onClick={() =>
                  setOpenMenu((prev) => (prev === "platform" ? null : "platform"))
                }
                className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 transition-colors ${
                  openMenu === "platform"
                    ? "bg-[var(--surface)] border border-[var(--ink)] shadow-[var(--sh-sm)] text-[var(--ink)]"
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
                <div className="rl-dropdown-enter absolute left-0 top-[calc(100%+12px)] w-[430px] rounded-[var(--r-lg)] border-2 border-[var(--ink)] bg-[var(--canvas)] p-3.5 shadow-[var(--sh-lg)] z-50 space-y-2">
                  <div className="flex items-center justify-between px-2 pb-1.5 border-b border-[var(--line-soft)]">
                    <span className="font-mono text-[11px] font-black uppercase tracking-wider text-[var(--ink-3)]">
                      Inside RoleLoop Platform
                    </span>
                    <Mark color="yellow" className="!text-[10px] !py-0.5">
                      Browser IDE Ready
                    </Mark>
                  </div>
                  <div className="space-y-1">
                    {[
                      {
                        icon: Layers,
                        color: "var(--yellow)",
                        title: "14-Role Engineering Simulator",
                        desc: "Pick your live project & role after a guided tour across 14 squad seats",
                        action: () => jumpToSection("workflow"),
                      },
                      {
                        icon: Code2,
                        color: "var(--mint)",
                        title: "100 Real-World Projects (5-Day Express)",
                        desc: "Ship Project #1 in 5 days, then master FinTech, Health & Cloud scale",
                        action: () => jumpToSection("projects"),
                      },
                      {
                        icon: Wrench,
                        color: "var(--lavender)",
                        title: "RoleLoop Tools Lab",
                        desc: "Sprint Board, PR Gate, SQL Studio, API Sandbox & Error Monitor",
                        action: () => {
                          setActiveShowcaseId("sql");
                          jumpToSection("showcase");
                        },
                      },
                      {
                        icon: ShieldCheck,
                        color: "var(--acid)",
                        title: "Code Audit & CI Gate",
                        desc: "Automated security scans, anti-paste verification & 40 exams",
                        action: () => {
                          setActiveShowcaseId("audit");
                          jumpToSection("showcase");
                        },
                      },
                      {
                        icon: BookOpen,
                        color: "var(--pink)",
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
                          className="press w-full text-left flex items-start gap-3 rounded-[var(--r)] p-2.5 border border-transparent hover:border-[var(--ink)] hover:bg-[var(--paper-2)] transition-colors"
                        >
                          <span
                            className="h-9 w-9 rounded-[var(--r-sm)] border-2 border-[var(--ink)] flex items-center justify-center shrink-0 text-[#111]"
                            style={{ backgroundColor: item.color }}
                          >
                            <Icon className="h-4.5 w-4.5" />
                          </span>
                          <span className="min-w-0">
                            <span className="block text-[13px] font-extrabold text-[var(--ink)]">
                              {item.title}
                            </span>
                            <span className="block text-xs font-medium text-[var(--ink-2)] leading-snug">
                              {item.desc}
                            </span>
                          </span>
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
                className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 transition-colors ${
                  openMenu === "resources"
                    ? "bg-[var(--surface)] border border-[var(--ink)] shadow-[var(--sh-sm)] text-[var(--ink)]"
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
                <div className="rl-dropdown-enter absolute left-0 top-[calc(100%+12px)] w-[580px] rounded-[var(--r-lg)] border-2 border-[var(--ink)] bg-[var(--canvas)] p-4 shadow-[var(--sh-lg)] z-50 grid grid-cols-12 gap-4">
                  <div className="col-span-7 space-y-2 border-r border-[var(--line-soft)] pr-4">
                    <p className="font-mono text-[10.5px] font-extrabold uppercase tracking-wider text-[var(--ink-3)]">
                      Explore Live Work
                    </p>
                    <Link
                      href="/portfolio/priya_strict"
                      onClick={() => setOpenMenu(null)}
                      className="press flex items-start gap-3 rounded-[var(--r)] border border-transparent hover:border-[var(--ink)] p-2.5 hover:bg-[var(--paper-2)] no-underline text-[var(--ink)] transition-colors"
                    >
                      <span className="h-8 w-8 rounded-[var(--r-sm)] border-2 border-[var(--ink)] bg-[var(--mint)] flex items-center justify-center shrink-0">
                        <Award className="h-4 w-4 text-[#111]" />
                      </span>
                      <span>
                        <span className="block text-[13px] font-extrabold">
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
                      className="press flex items-start gap-3 rounded-[var(--r)] border border-transparent hover:border-[var(--ink)] p-2.5 hover:bg-[var(--paper-2)] no-underline text-[var(--ink)] transition-colors"
                    >
                      <span className="h-8 w-8 rounded-[var(--r-sm)] border-2 border-[var(--ink)] bg-[var(--blue)] flex items-center justify-center shrink-0">
                        <Building2 className="h-4 w-4 text-[#111]" />
                      </span>
                      <span>
                        <span className="block text-[13px] font-extrabold">
                          Recruiter Shortlist Portal
                        </span>
                        <span className="block text-xs font-medium text-[var(--ink-2)]">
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
                      className="press w-full text-left flex items-start gap-3 rounded-[var(--r)] border border-transparent hover:border-[var(--ink)] p-2.5 hover:bg-[var(--paper-2)] transition-colors"
                    >
                      <span className="h-8 w-8 rounded-[var(--r-sm)] border-2 border-[var(--ink)] bg-[var(--yellow)] flex items-center justify-center shrink-0">
                        <Play className="h-4 w-4 text-[#111]" />
                      </span>
                      <span>
                        <span className="block text-[13px] font-extrabold">
                          Evaluator / Admin Demo
                        </span>
                        <span className="block text-xs font-medium text-[var(--ink-2)]">
                          Full 14-role sandbox with evaluator key
                        </span>
                      </span>
                    </button>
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
              className="inline-flex items-center rounded-full px-4 py-2 border border-transparent text-[var(--ink-2)] hover:text-[var(--ink)] hover:bg-[var(--surface)]/80 transition-colors"
            >
              <FlipNavLabel text="Pricing" />
            </button>
          </nav>

          {/* Right Action Cluster (~18% enlarged on sm+, compact on 360px mobile) */}
          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            <Button
              type="button"
              variant="primary"
              size="md"
              onClick={() => onOpenAuth({ portal: "student", studentTab: "login" })}
              className="!h-9 sm:!h-11 !px-3 sm:!px-5 text-xs sm:text-sm !rounded-full whitespace-nowrap"
            >
              Sign In
              <ArrowRight className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
            </Button>
            <ThemeToggle className="!h-9 sm:!h-11 !px-2 sm:!px-3.5 text-xs sm:text-sm !rounded-full" />
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="Toggle navigation menu"
              className="btn press md:hidden !h-9 !w-9 sm:!h-10 sm:!w-10 !p-0 !rounded-full shrink-0"
            >
              {mobileMenuOpen ? <X className="h-4.5 w-4.5 sm:h-5 sm:w-5" /> : <Menu className="h-4.5 w-4.5 sm:h-5 sm:w-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Drawer Menu (< 768px) */}
        {mobileMenuOpen && (
          <div className="md:hidden border-t-2 border-[var(--ink)] bg-[var(--canvas)] px-4 py-3.5 space-y-2.5">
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
                <Sparkles className="h-4 w-4" />
                Pricing
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onOpenAuth({ portal: "student", studentTab: "login" });
                }}
                className="btn press !h-10 text-sm justify-center"
              >
                Sign In
              </button>
            </div>
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                setDemoPreviewOpen(true);
              }}
              className="btn press btn-accent-yellow w-full !h-10 text-sm justify-center"
            >
              Try Interactive Demo
            </button>
          </div>
        )}
      </header>

      <main className="flex-1 w-full">
        {/* Session Notice Banner */}
        {sessionNotice && (
          <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 pt-4">
            <div className="rounded-[var(--r)] border-2 border-[var(--ink)] bg-[var(--yellow)] px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm font-extrabold text-[#111] shadow-[var(--sh-sm)]">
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
                className="underline font-black"
              >
                {sessionNotice === "session_expired" ? "Open Sign In →" : "Start Free Account →"}
              </button>
            </div>
          </div>
        )}

        {/* Section 1: Wide Edge-to-Edge Split Hero + Live Animated RoleLoop Workbench */}
        <section className="relative border-b-2 border-[var(--ink)] bg-[var(--paper)]">
          <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 pt-8 sm:pt-12 pb-12 sm:pb-16">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
              {/* Left Column: High-Impact Editorial Pitch & CTAs */}
              <div className="lg:col-span-5 space-y-5 text-left">
                <div className="inline-flex items-center gap-2 rounded-full border-2 border-[var(--ink)] bg-[var(--yellow)] px-3.5 py-1.5 font-mono text-[11px] font-black uppercase tracking-wider text-[#111] shadow-[var(--sh-sm)]">
                  <Sparkles className="h-3.5 w-3.5" />
                  Simulated Engineering Workplace · 14 Roles
                </div>

                <h1 className="display text-4xl sm:text-5xl lg:text-[56px] leading-[1.04] tracking-tight text-[var(--ink)]">
                  Real Company Workflow.
                  <span className="block text-[var(--ink-3)] mt-1.5">
                    Zero Toy Clones.
                  </span>
                </h1>

                <p className="text-sm sm:text-base font-medium text-[var(--ink-2)] leading-relaxed max-w-xl">
                  Pick your live project and role after a guided walkthrough, learn visually first, and ship real code inside 14-slot squads—with pull requests, SQL sandboxes, automated audits, and verified portfolio proof.
                </p>

                <p className="inline-flex items-center gap-1.5 rounded-[var(--r-sm)] border border-[var(--line-mid)] bg-[var(--surface)] px-3 py-1.5 text-xs sm:text-[13px] font-extrabold text-[var(--ink)]">
                  <Sparkles className="h-3.5 w-3.5 text-[var(--accent)] shrink-0" />
                  Zero coding experience needed for Day 1 — Track 1 (57 SQL lessons) &amp; Project 1 Day 1–5 are free.
                </p>

                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <Button
                    type="button"
                    variant="accent"
                    accentColor="blue"
                    size="lg"
                    onClick={() => onOpenAuth({ portal: "student", studentTab: "register" })}
                    className="!h-12 px-6 text-sm sm:text-base"
                  >
                    Get Started
                    <ArrowRight className="h-4 w-4" />
                  </Button>

                  <Button
                    type="button"
                    size="lg"
                    onClick={() => onOpenAuth({ portal: "institute", instituteTab: "login" })}
                    className="!h-12 px-5 text-sm"
                  >
                    <Building2 className="h-4 w-4" />
                    Institute Portal
                  </Button>

                  <button
                    type="button"
                    onClick={() => setDemoPreviewOpen(true)}
                    className="inline-flex items-center gap-1.5 text-sm font-extrabold text-[var(--ink)] underline underline-offset-4 hover:text-[var(--accent)] px-2 py-2"
                  >
                    <Play className="h-4 w-4 shrink-0" />
                    Try Interactive Demo
                  </button>
                </div>

                <div className="pt-2 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-bold text-[var(--ink-2)]">
                  <span className="inline-flex items-center gap-1.5">
                    <CheckCircle2 className="h-4 w-4 text-[var(--success)]" />
                    Runs in browser on 4GB lab PCs
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <ShieldCheck className="h-4 w-4 text-[var(--accent)]" />
                    Anti-paste verified transcripts
                  </span>
                </div>
              </div>

              {/* Right Column: Live Interactive 3-Tab Showcase & Animated Pulse Bar */}
              <div id="showcase" className="lg:col-span-7 space-y-3 scroll-mt-24">
                <div
                  role="tablist"
                  aria-label="RoleLoop live workflow demonstrations"
                  className="flex flex-wrap items-center gap-2"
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
                        className={`rounded-full px-4 py-2 text-xs sm:text-[13px] font-extrabold transition-colors border-2 ${
                          selected
                            ? "border-[var(--ink)] bg-[var(--yellow)] text-[#111] shadow-[var(--sh-sm)]"
                            : "border-[var(--line-mid)] bg-[var(--surface)] text-[var(--ink-2)] hover:border-[var(--ink)]"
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
                  <div className="border-b-2 border-[var(--ink)] bg-[var(--surface)] px-4 py-3 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="inline-flex items-center gap-1.5 shrink-0" aria-hidden="true">
                        <span className="h-3 w-3 rounded-full bg-[var(--coral)] border border-[var(--ink)]" />
                        <span className="h-3 w-3 rounded-full bg-[var(--yellow)] border border-[var(--ink)]" />
                        <span className="h-3 w-3 rounded-full bg-[var(--mint)] border border-[var(--ink)]" />
                      </span>
                      <span className="font-mono text-xs font-bold text-[var(--ink-2)] truncate ml-2">
                        {currentShowcase.filePath}
                      </span>
                      <Mark color="surface" className="hidden sm:inline-flex !text-[10.5px]">
                        {currentShowcase.badge}
                      </Mark>
                    </div>
                    <button
                      type="button"
                      onClick={() => setDemoPreviewOpen(true)}
                      className="inline-flex items-center gap-1 text-xs font-extrabold text-[var(--accent)] hover:underline"
                    >
                      Try Live Sandbox
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  {/* Context Chips Strip (@file tag pills in RoleLoop Mint) */}
                  <div className="bg-[#20201e] px-4 py-2 border-b border-white/10 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      {currentShowcase.chips.map((chip) => (
                        <span
                          key={chip}
                          className="inline-flex items-center gap-1 rounded-[var(--r-sm)] border border-[var(--mint)] bg-[#142921] px-2 py-0.5 font-mono text-[11px] font-bold text-[var(--mint)]"
                        >
                          <FileCode2 className="h-3 w-3" />
                          {chip}
                        </span>
                      ))}
                    </div>
                    <span className="inline-flex items-center gap-1.5 font-mono text-[10.5px] font-bold text-[var(--yellow)]">
                      <Activity className="h-3.5 w-3.5" />
                      Live Sandbox Ready
                    </span>
                  </div>

                  {/* Split Showcase Body */}
                  <div className="grid grid-cols-1 xl:grid-cols-12">
                    <div className="xl:col-span-7 p-4 sm:p-5 bg-[#181817] text-[#f5f2ea] font-mono text-xs overflow-x-auto">
                      <div className="flex items-center justify-between pb-3 mb-3 border-b border-white/10 text-[10.5px] text-[#a9a397]">
                        <span>ROLELOOP BROWSER SANDBOX</span>
                        <span className="inline-flex items-center gap-1 text-[var(--acid)]">
                          <Terminal className="h-3.5 w-3.5" />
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
                            <pre className="whitespace-pre-wrap break-words text-[11.5px] sm:text-xs font-mono leading-relaxed min-w-0 flex-1">
                              {line.text}
                            </pre>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="xl:col-span-5 p-4 sm:p-5 bg-[var(--paper-2)] border-t-2 xl:border-t-0 xl:border-l-2 border-[var(--ink)] flex flex-col justify-between gap-4">
                      <div className="space-y-3">
                        <div className="flex items-center justify-between gap-2">
                          <Label className="!text-[10.5px]">{currentShowcase.hintTitle}</Label>
                          <Mark color="mint" className="!text-[10.5px]">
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
                              className="rounded-[var(--r-sm)] border border-[var(--line-mid)] bg-[var(--canvas)] px-3 py-2 flex flex-wrap items-center justify-between gap-x-2 gap-y-1 text-xs"
                            >
                              <span className="inline-flex items-center gap-1.5 font-bold text-[var(--ink)]">
                                <CheckCircle2 className="h-3.5 w-3.5 text-[var(--success)] shrink-0" />
                                {chk.label}
                              </span>
                              <span className="font-mono text-[10.5px] font-bold text-[var(--ink-2)]">
                                {chk.result}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>

                      <div className="flex items-center justify-between pt-2 border-t border-[var(--line-soft)] text-xs">
                        <span className="font-semibold text-[var(--ink-3)]">
                          Synced to Portfolio
                        </span>
                        <Link
                          href="/portfolio/priya_strict"
                          className="font-extrabold text-[var(--ink)] underline hover:text-[var(--accent)]"
                        >
                          Inspect Sample &rarr;
                        </Link>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Live Animated Execution Waveform Capsule (RoleLoop-native motion) */}
                <div className="flex items-center justify-between gap-3 rounded-full border-2 border-[var(--ink)] bg-[var(--canvas)] px-4 py-2 shadow-[var(--sh-sm)]">
                  <div className="flex items-center gap-2.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-[var(--mint)] border border-[var(--ink)]" />
                    <span className="font-mono text-[11px] font-extrabold text-[var(--ink)]">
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

        {/* Section 2: Full-Bleed Role & Stack Marquee Band (RoleLoop Ink Contrast) */}
        <section
          aria-label="Engineering roles covered in RoleLoop"
          className="border-b-2 border-[var(--ink)] bg-[#1f1e1b] text-[#f5f2ea] py-6 overflow-hidden"
        >
          <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 mb-3 flex flex-wrap items-center justify-between gap-2">
            <span className="font-mono text-[11px] font-extrabold uppercase tracking-widest text-[var(--yellow)]">
              14 Engineering Roles Inside Every Cohort
            </span>
            <span className="text-xs font-semibold text-[#d4cfc4]">
              One workspace covering spec, code, SQL, PR audit &amp; monitoring
            </span>
          </div>

          <div className="rl-marquee-wrap overflow-hidden w-full">
            <div className="rl-marquee-track gap-3 px-4">
              {[...MARQUEE_ITEMS, ...MARQUEE_ITEMS].map((item, idx) => (
                <div
                  key={`${item.role}-${idx}`}
                  className="inline-flex items-center gap-2.5 rounded-[var(--r)] border border-white/20 bg-[#2b2a27] px-4 py-2 shrink-0"
                >
                  <span className="h-2 w-2 rounded-full bg-[var(--mint)]" />
                  <span className="text-sm font-extrabold text-white">{item.role}</span>
                  <span className="font-mono text-[11px] text-[#a9a397]">{item.stack}</span>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Section 3: Centered Highlight Statement + 50/50 Workflow Graphic + 2 Side-by-Side Bento Cards */}
        <section
          id="workflow"
          className="border-b-2 border-[var(--ink)] bg-[var(--canvas)] py-14 sm:py-20 scroll-mt-20"
        >
          <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 space-y-14">
            {/* Editorial Statement with RoleLoop Brush Underline */}
            <div className="rl-reveal max-w-4xl mx-auto text-center space-y-4">
              <Label>How One RoleLoop Sprint Works</Label>
              <h2 className="display text-3xl sm:text-5xl tracking-tight text-[var(--ink)]">
                From problem spec to verified proof, build{" "}
                <span className="relative inline-block px-1">
                  <span className="relative z-10">like a real team.</span>
                  <span
                    aria-hidden="true"
                    className="absolute left-0 right-0 bottom-1 h-3.5 bg-[var(--yellow)] -rotate-1 border border-[var(--ink)] rounded-sm"
                  />
                </span>
              </h2>
              <p className="text-sm sm:text-base font-medium text-[var(--ink-2)] max-w-2xl mx-auto">
                Move seamlessly from product requirements and UI specs to backend logic, code reviews, automated quality audits, and recruiter shortlists.
              </p>
            </div>

            {/* 50/50 Animated Floating Desk Split + 4 Steps */}
            <div className="rl-reveal grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
              <div className="lg:col-span-6 rounded-[var(--r-lg)] border-2 border-[var(--ink)] bg-[var(--paper-2)] p-6 sm:p-8 shadow-[var(--sh-lg)] relative overflow-hidden">
                {/* Floating RoleLoop Tool Badges */}
                <div className="flex flex-wrap gap-2 mb-5">
                  {[
                    { name: "Sprint Board", bg: "var(--yellow)" },
                    { name: "Code Review PR", bg: "var(--mint)" },
                    { name: "SQL Studio", bg: "var(--cyan)" },
                    { name: "UI Spec Board", bg: "var(--lavender)" },
                    { name: "Error Monitor", bg: "var(--coral)" },
                  ].map((tool, i) => (
                    <span
                      key={tool.name}
                      className="rl-float-slow inline-flex items-center gap-1.5 rounded-full border-2 border-[var(--ink)] px-3 py-1 text-xs font-extrabold text-[#111] shadow-[var(--sh-sm)]"
                      style={{
                        backgroundColor: tool.bg,
                        animationDelay: `${i * 0.25}s`,
                      }}
                    >
                      {tool.name}
                    </span>
                  ))}
                </div>

                {/* Inner Workspace Card Preview */}
                <div className="rounded-[var(--r)] border-2 border-[var(--ink)] bg-[#181817] text-[#f5f2ea] p-5 space-y-4">
                  <div className="flex items-center justify-between border-b border-white/10 pb-3">
                    <div>
                      <p className="font-mono text-[10px] uppercase tracking-wider text-[var(--yellow)]">
                        Active Sprint Ticket · RL-208
                      </p>
                      <p className="text-sm font-extrabold">
                        Prevent Duplicate Coupon Redemption
                      </p>
                    </div>
                    <span className="rounded bg-[var(--mint)] px-2 py-0.5 font-mono text-[10px] font-black text-[#111]">
                      VERIFIED
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-3 text-xs">
                    <div className="rounded border border-white/15 bg-white/5 p-3 space-y-1">
                      <p className="font-mono text-[10px] text-[#a9a397]">DAY 1–2 · SPEC &amp; SCHEMA</p>
                      <p className="font-bold text-white">UNIQUE constraint + 409 conflict spec</p>
                    </div>
                    <div className="rounded border border-[var(--mint)]/60 bg-[#142921] p-3 space-y-1">
                      <p className="font-mono text-[10px] text-[var(--mint)]">DAY 3–5 · SHIP &amp; AUDIT</p>
                      <p className="font-bold text-white">PR tests pass · Portfolio updated</p>
                    </div>
                  </div>
                </div>
              </div>

              <div className="lg:col-span-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
                {[
                  {
                    step: "01",
                    title: "Plan & Spec",
                    color: "var(--yellow)",
                    desc: "Read acceptance criteria on Sprint Board, review responsive spacing in UI Spec Board, and lock edge cases.",
                  },
                  {
                    step: "02",
                    title: "Code & Pull Requests",
                    color: "var(--mint)",
                    desc: "Implement logic in Python, Java, or TypeScript, run PostgreSQL queries, and complete Code Review PR checks.",
                  },
                  {
                    step: "03",
                    title: "Code Audit & CI Gate",
                    color: "var(--lavender)",
                    desc: "Validate boundary failures, pass automated security checks, and resolve live Error Monitor incident alerts.",
                  },
                  {
                    step: "04",
                    title: "Verified Recruiter Proof",
                    color: "var(--acid)",
                    desc: "Export realistic ATS experience bullets backed by real deliverables and shareable anti-cheat proof links.",
                  },
                ].map((card) => (
                  <div
                    key={card.step}
                    className="rounded-[var(--r)] border-2 border-[var(--ink)] bg-[var(--surface)] p-5 shadow-[var(--sh-sm)] space-y-2.5"
                  >
                    <span
                      className="inline-flex items-center justify-center rounded-[var(--r-sm)] border-2 border-[var(--ink)] px-2.5 py-0.5 font-mono text-xs font-black text-[#111]"
                      style={{ backgroundColor: card.color }}
                    >
                      STEP {card.step}
                    </span>
                    <h3 className="text-base font-extrabold">{card.title}</h3>
                    <p className="text-xs sm:text-[13px] text-[var(--ink-2)] leading-relaxed">
                      {card.desc}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            {/* 2-Column Side-by-Side Bento Cards */}
            <div id="projects" className="rl-reveal grid grid-cols-1 lg:grid-cols-2 gap-6 scroll-mt-20">
              <div className="rounded-[var(--r-lg)] border-2 border-[var(--ink)] bg-[#1f1e1b] text-[#f5f2ea] p-6 sm:p-8 shadow-[var(--sh-lg)] flex flex-col justify-between gap-6">
                <div className="space-y-3">
                  <Mark color="yellow">100 Projects · 5-Day Express Track</Mark>
                  <h3 className="headline text-2xl sm:text-3xl text-white">
                    Choose your live project &amp; role, then ship real deliverables in 5 short days.
                  </h3>
                  <p className="text-sm text-[#d4cfc4] leading-relaxed">
                    Start with Project 1 (5 days · 15–20 mins/day) inside our 30-Day Placement Track, then browse all 100 industry projects across Frontend, Backend APIs, SQL, Security, QA &amp; SRE.
                  </p>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {["ShopFast Commerce", "FinTrack Ledger", "MediBook Health", "ExamScale Queue"].map((proj) => (
                    <div
                      key={proj}
                      className="rounded-[var(--r)] border border-white/20 bg-white/5 px-3 py-2 text-xs font-bold text-[var(--yellow)]"
                    >
                      {proj}
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded-[var(--r-lg)] border-2 border-[var(--ink)] bg-[var(--surface)] p-6 sm:p-8 shadow-[var(--sh-lg)] flex flex-col justify-between gap-6">
                <div className="space-y-3">
                  <Mark color="mint">Batch Mode, Auditorium Stage &amp; Recruiter Portal</Mark>
                  <h3 className="headline text-2xl sm:text-3xl text-[var(--ink)]">
                    Cohort anti-cheat audits, live stage counters, and instant HR shortlists.
                  </h3>
                  <p className="text-sm text-[var(--ink-2)] leading-relaxed">
                    Colleges onboard 50 to 2,000+ students with Campus-NAT safety, one-click Exam Holiday Pause, live Auditorium Stage Mode during seminars, anti-paste detection, and JD-ranked shortlists.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <Link
                    href="/recruiter/VIT-2026"
                    className="btn press bg-[var(--canvas)] !h-10 px-4 text-xs sm:text-sm font-extrabold"
                  >
                    View Sample Recruiter Shortlist &rarr;
                  </Link>
                  <Link
                    href="/recruiter/VIT-2026?stage=1"
                    className="btn press bg-[var(--yellow)] text-[#111] !h-10 px-4 text-xs sm:text-sm font-extrabold"
                  >
                    Live Auditorium Stage Mode &rarr;
                  </Link>
                  <button
                    type="button"
                    onClick={() => onOpenAuth({ portal: "institute", instituteTab: "apply" })}
                    className="btn btn-primary press !h-10 px-4 text-xs sm:text-sm font-extrabold"
                  >
                    Apply for Campus Pilot
                  </button>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Section 4: Staggered Feature Trio (Role Context Matrix + Edge Guard Proof + Anti-Cheat Integrity) */}
        <section className="border-b-2 border-[var(--ink)] bg-[var(--paper)] py-14 sm:py-20">
          <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 space-y-14">
            {/* Row A: Interactive 14-Role Context Matrix */}
            <div className="rl-reveal grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
              <div className="lg:col-span-6 rounded-[var(--r-lg)] border-2 border-[var(--ink)] bg-[#181817] text-[#f5f2ea] p-6 sm:p-8 shadow-[var(--sh-lg)] space-y-5">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs font-extrabold uppercase tracking-wider text-[var(--mint)]">
                    Interactive Role Matrix
                  </span>
                  <Cpu className="h-5 w-5 text-[var(--yellow)]" />
                </div>
                <div className="flex flex-wrap gap-2">
                  {ROLE_CONTEXT_PILLS.map((role) => {
                    const active = role.id === currentRolePill.id;
                    return (
                      <button
                        key={role.id}
                        type="button"
                        onClick={() => setActiveRolePillId(role.id)}
                        className={`rounded-[var(--r-sm)] border-2 px-3.5 py-2 text-xs font-extrabold transition-colors cursor-pointer ${
                          active
                            ? "border-[var(--mint)] bg-[#142921] text-[var(--mint)]"
                            : "border-white/20 bg-white/5 text-[#d4cfc4] hover:border-white/50"
                        }`}
                      >
                        {role.label}
                      </button>
                    );
                  })}
                </div>
                <div className="rounded-[var(--r)] border border-[var(--yellow)]/60 bg-white/5 p-4">
                  <p className="font-mono text-[10.5px] uppercase text-[var(--yellow)] mb-1">
                    Active Deliverable · {currentRolePill.label}
                  </p>
                  <p className="text-sm font-bold text-white">{currentRolePill.deliverable}</p>
                </div>
              </div>

              <div className="lg:col-span-6 space-y-3 lg:pl-4">
                <Label>Every Perspective Matters</Label>
                <h2 className="headline text-2xl sm:text-4xl">
                  Train across backend, frontend, SQL, security, and QA.
                </h2>
                <p className="text-sm sm:text-base text-[var(--ink-2)] leading-relaxed">
                  Click any role chip to see what that team member owns in every sprint. Beginners can start from zero with guided visual lessons, while 3rd/4th-year students jump straight into Placement Prep and Coding Exams.
                </p>
              </div>
            </div>

            {/* Row B: Staggered Catch -> Fix Edge Proof Card */}
            <div className="rl-reveal grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
              <div className="lg:col-span-6 space-y-3 order-2 lg:order-1 lg:pr-4">
                <Label>Verified Engineering Habits</Label>
                <h2 className="headline text-2xl sm:text-4xl">
                  Automated checks catch edge-case bugs before you ship.
                </h2>
                <p className="text-sm sm:text-base text-[var(--ink-2)] leading-relaxed">
                  414 interactive visual lessons and 40 timed browser coding exams bridge beginners from zero to production readiness—right inside Chrome on existing college computers.
                </p>
                <div className="pt-2">
                  <Button
                    type="button"
                    size="md"
                    variant="accent"
                    accentColor="blue"
                    onClick={() => onOpenAuth({ portal: "student", studentTab: "register" })}
                  >
                    Create Free Account
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                </div>
              </div>

              <div className="lg:col-span-6 order-1 lg:order-2 rounded-[var(--r-lg)] border-2 border-[var(--ink)] bg-[var(--canvas)] p-6 sm:p-8 shadow-[var(--sh-lg)] space-y-4">
                <div className="rounded-[var(--r)] border-2 border-[var(--ink)] bg-[var(--coral)]/25 p-4 flex items-center justify-between">
                  <div>
                    <p className="font-mono text-[10.5px] font-black text-[var(--danger)]">
                      EDGE CASE DETECTED
                    </p>
                    <p className="text-sm font-extrabold text-[var(--ink)]">
                      POST /checkout with qty = -3 decremented inventory!
                    </p>
                  </div>
                  <span className="font-mono text-xs font-black px-2 py-1 rounded bg-[var(--danger)] text-white">
                    FAIL
                  </span>
                </div>

                <div className="flex justify-center" aria-hidden="true">
                  <span className="inline-flex items-center gap-1.5 rounded-full border-2 border-[var(--ink)] bg-[var(--yellow)] px-3 py-1 font-mono text-[11px] font-black text-[#111]">
                    &darr; Super Hint Guard Applied
                  </span>
                </div>

                <div className="rounded-[var(--r)] border-2 border-[var(--ink)] bg-[var(--mint)]/35 p-4 flex items-center justify-between">
                  <div>
                    <p className="font-mono text-[10.5px] font-black text-[var(--success)]">
                      ALL ASSERTIONS PASSING · HASHED TO PORTFOLIO
                    </p>
                    <p className="text-sm font-extrabold text-[var(--ink)]">
                      HTTP 400 Rejected Cleanly · Zero Negative DB Write
                    </p>
                  </div>
                  <span className="font-mono text-xs font-black px-2 py-1 rounded bg-[var(--success)] text-white">
                    PASS
                  </span>
                </div>
              </div>
            </div>

            {/* Row C: 14-Slot Daily Squad Rooms, Guided Walkthrough & Day-5 Verified Ship */}
            <div className="rl-reveal grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
              <div className="lg:col-span-6 rounded-[var(--r-lg)] border-2 border-[var(--ink)] bg-[var(--canvas)] p-6 sm:p-8 shadow-[var(--sh-lg)] space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Mark color="yellow" className="!text-[10.5px]">
                    Room #104 · 11/14 Joined
                  </Mark>
                  <span className="font-mono text-[11px] font-extrabold text-[var(--ink-2)]">
                    3 AI Co-Workers Ready
                  </span>
                </div>

                {/* 14-Seat Visual Occupancy Graphic */}
                <div className="rounded-[var(--r)] border border-[var(--line-mid)] bg-[var(--paper-2)] p-3.5 space-y-2">
                  <div className="flex items-center justify-between text-[11px] font-extrabold">
                    <span>Rolling 14-Slot Daily Squad</span>
                    <span className="font-mono text-[var(--success)]">Zero Waiting ✓</span>
                  </div>
                  <div
                    className="grid gap-1"
                    style={{ gridTemplateColumns: "repeat(14, minmax(0, 1fr))" }}
                    aria-hidden="true"
                  >
                    {Array.from({ length: 14 }).map((_, i) => (
                      <span
                        key={i}
                        className={`h-2.5 rounded-full border ${
                          i < 11
                            ? "border-[var(--ink)] bg-[var(--acid)]"
                            : "border-[var(--ink)] bg-[var(--yellow)]"
                        }`}
                      />
                    ))}
                  </div>
                </div>

                {/* Guided Walkthrough Steps Visual */}
                <div className="grid grid-cols-3 gap-2 text-center">
                  {[
                    { n: "1", title: "Tour & Pick Project", bg: "var(--yellow)" },
                    { n: "2", title: "Visual + Playground", bg: "var(--acid)" },
                    { n: "3", title: "Ship Day 1–5", bg: "var(--mint)" },
                  ].map((s) => (
                    <div
                      key={s.n}
                      className="rounded-[var(--r-sm)] border-2 border-[var(--ink)] bg-[var(--surface)] p-2.5 space-y-1"
                    >
                      <span
                        className="inline-flex h-6 w-6 items-center justify-center rounded-full border-2 border-[var(--ink)] font-mono text-[11px] font-black text-[#111]"
                        style={{ backgroundColor: s.bg }}
                      >
                        {s.n}
                      </span>
                      <p className="text-[11px] font-extrabold text-[var(--ink)] leading-tight">
                        {s.title}
                      </p>
                    </div>
                  ))}
                </div>

                <div className="rounded-[var(--r-sm)] border-2 border-[var(--ink)] bg-[#181817] text-[#f5f2ea] px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs">
                  <span className="font-bold">5/5 Days Complete → Shareable SVG Badge &amp; HR Script</span>
                  <span className="font-mono text-[10px] font-black rounded bg-[var(--acid)] text-[#111] px-2 py-0.5 shrink-0">
                    DAY 5 SHIP
                  </span>
                </div>
              </div>

              <div className="lg:col-span-6 space-y-3 lg:pl-4">
                <Label>Guided From Minute One</Label>
                <h2 className="headline text-2xl sm:text-4xl">
                  Interactive walkthroughs, 14-slot squads &amp; AI teammates.
                </h2>
                <p className="text-sm sm:text-base text-[var(--ink-2)] leading-relaxed">
                  New learners get a spotlight tour of every Lobby and Workspace tool, then choose their own live project and role. Empty squad seats run deterministic AI peers so you start Day 1 immediately—and earn your first shipped project badge by Day 5.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Section 5: Interactive Curriculum Tracks (#tracks) */}
        <section
          id="tracks"
          className="border-b-2 border-[var(--ink)] bg-[var(--canvas)] py-14 sm:py-20 scroll-mt-20"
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
                40 auto-graded coding exams, 120 interview coding questions, 414 step-by-step animated lessons (Track 1 SQL Free), and real browser PostgreSQL + Python execution.
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              {TRACK_PREVIEWS.map((track) => {
                const active = track.id === currentTrack.id;
                return (
                  <button
                    key={track.id}
                    type="button"
                    onClick={() => setActiveTrackId(track.id)}
                    className={`rounded-[var(--r)] border-2 px-4 py-2 text-xs sm:text-sm font-extrabold transition-colors ${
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

            <div className="rounded-[var(--r-lg)] border-2 border-[var(--ink)] bg-[var(--surface)] p-6 sm:p-8 shadow-[var(--sh-lg)] grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
              <div className="lg:col-span-7 space-y-3">
                <Mark color="acid">{currentTrack.label}</Mark>
                <h3 className="headline text-xl sm:text-3xl">{currentTrack.title}</h3>
                <p className="text-sm text-[var(--ink-2)] leading-relaxed">
                  {currentTrack.summary}
                </p>
                <p className="text-xs sm:text-sm font-extrabold text-[var(--ink)]">
                  Featured Project:{" "}
                  <span className="font-mono text-[var(--accent)]">
                    {currentTrack.projectExample}
                  </span>
                </p>
              </div>
              <div className="lg:col-span-5 rounded-[var(--r)] border-2 border-[var(--ink)] bg-[var(--canvas)] p-5 space-y-3">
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
                  variant="accent"
                  accentColor="blue"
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

        {/* Section 6: Campus Trust & Anti-Cheat Badges + Bottom Split Callout CTA */}
        <section className="bg-[var(--paper)] py-14 sm:py-20">
          <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 space-y-14">
            {/* 3 Double-Ring Trust Badges (Adapted from reference into RoleLoop tactile style) */}
            <div className="rl-reveal text-center space-y-6">
              <div className="space-y-2">
                <Label>Built For Real Campus Labs</Label>
                <h2 className="headline text-2xl sm:text-3xl">
                  Zero-install reliability, anti-paste integrity, and encrypted auth.
                </h2>
              </div>

              <div className="flex flex-wrap justify-center gap-4 sm:gap-10">
                {[
                  {
                    icon: Cpu,
                    title: "4GB Lab Ready",
                    sub: "Runs inside Chrome",
                    bg: "var(--yellow)",
                  },
                  {
                    icon: Lock,
                    title: "Anti-Paste Guard",
                    sub: "Typing & dupe verification",
                    bg: "var(--mint)",
                  },
                  {
                    icon: Users,
                    title: "Campus-NAT Safe",
                    sub: "Exam pause & cohorts",
                    bg: "var(--lavender)",
                  },
                ].map((badge) => {
                  const Icon = badge.icon;
                  return (
                    <div
                      key={badge.title}
                      className="h-36 w-36 sm:h-40 sm:w-40 rounded-full border-2 border-[var(--ink)] bg-[var(--canvas)] p-2 shadow-[var(--sh)] flex items-center justify-center"
                    >
                      <div
                        className="h-full w-full rounded-full border-2 border-[var(--ink)] flex flex-col items-center justify-center p-3 text-center gap-1 text-[#111]"
                        style={{ backgroundColor: badge.bg }}
                      >
                        <Icon className="h-6 w-6" />
                        <span className="text-xs font-black leading-tight">{badge.title}</span>
                        <span className="text-[10.5px] font-bold leading-tight opacity-85">
                          {badge.sub}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Bottom Callout CTA Band */}
            <div className="rl-reveal rounded-[var(--r-lg)] border-2 border-[var(--ink)] bg-[var(--yellow)] p-6 sm:p-10 shadow-[var(--sh-lg)] flex flex-col md:flex-row md:items-center justify-between gap-6 text-[#111]">
              <div className="space-y-2 max-w-2xl">
                <span className="font-mono text-xs font-extrabold uppercase tracking-wider text-[#2b2a27]">
                  5-Day Free Starter · Instant Campus Codes
                </span>
                <h2 className="display text-2xl sm:text-4xl text-[#111]">
                  Ready to build verified engineering proof?
                </h2>
                <p className="text-sm font-medium text-[#2b2a27]">
                  Sign up in 10 seconds with Google or Email OTP—or launch a free 50-student campus batch audit.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3 shrink-0">
                <Button
                  type="button"
                  variant="primary"
                  size="lg"
                  onClick={() => onOpenAuth({ portal: "student", studentTab: "register" })}
                  className="!h-12 px-6 text-sm"
                >
                  Start for free
                  <ArrowRight className="h-4 w-4" />
                </Button>
                <button
                  type="button"
                  onClick={onOpenPricing}
                  className="btn press !h-12 bg-white text-[#111] border-2 border-[#111] px-5 text-sm font-extrabold"
                >
                  View Plans
                </button>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* 4-Column Architectural Footer + Oversized Brand Footer Wordmark */}
      <footer className="border-t-2 border-[var(--ink)] bg-[var(--surface)] text-[var(--ink)] overflow-hidden">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 pt-12 pb-6">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-8">
            <div className="md:col-span-4 space-y-3">
              <RoleLoopBrand size={28} />
              <p className="text-xs sm:text-sm text-[var(--ink-2)] leading-relaxed max-w-sm">
                The simulated software engineering workspace for students and colleges. Master 14 roles across 100 real-world projects with verified portfolio proof.
              </p>
              <a
                href="mailto:support@roleloop.in"
                className="inline-block text-xs sm:text-sm font-extrabold text-[var(--ink)] underline hover:text-[var(--accent)]"
              >
                support@roleloop.in
              </a>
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

          {/* Oversized Editorial Footer Wordmark (RoleLoop Palette) */}
          <div className="mt-10 pt-6 border-t border-[var(--line-soft)] flex items-center justify-center gap-4 sm:gap-6 select-none py-4">
            <RoleLoopLogo size={72} className="hidden sm:block" />
            <p className="font-sans font-black tracking-tighter text-[54px] sm:text-[96px] lg:text-[132px] leading-none">
              <span className="text-[var(--ink)]">Role</span>
              <span className="text-[var(--accent)]">Loop</span>
            </p>
          </div>

          <div className="mt-4 pt-5 border-t border-[var(--line-soft)] flex flex-wrap items-center justify-between gap-3 text-xs font-semibold text-[var(--ink-3)]">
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
              <span className="font-mono text-[11px]">Encrypted Session Auth</span>
              <ThemeToggle />
            </div>
          </div>
        </div>
      </footer>

      {demoPreviewOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Interactive Student Sandbox Preview"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-sm p-2.5 sm:p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setDemoPreviewOpen(false);
          }}
        >
          <div className="w-full max-w-2xl max-h-[90dvh] overflow-y-auto rounded-[var(--r-lg)] border-2 border-[var(--ink)] bg-[var(--surface)] p-4 sm:p-5 shadow-[var(--sh-xl)] space-y-3.5 text-left">
            <div className="flex items-start justify-between gap-2 pb-2 border-b border-[var(--line-soft)]">
              <div>
                <Mark color="yellow" className="!text-[10px]">
                  No Login Needed · Instant Browser Preview
                </Mark>
                <h2 className="headline text-lg sm:text-xl mt-1 text-[var(--ink)]">
                  Try RoleLoop in 30 Seconds
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setDemoPreviewOpen(false)}
                className="btn press !h-8 !w-8 !p-0 shrink-0"
                aria-label="Close interactive demo preview"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setDemoPreviewTab("code")}
                className={`rounded-[var(--r-sm)] border-2 border-[var(--ink)] py-2 text-xs font-extrabold cursor-pointer ${
                  demoPreviewTab === "code"
                    ? "bg-[var(--yellow)] text-[#111]"
                    : "bg-[var(--paper-2)] text-[var(--ink-2)]"
                }`}
              >
                1. Run Code Free
              </button>
              <button
                type="button"
                onClick={() => setDemoPreviewTab("visual")}
                className={`rounded-[var(--r-sm)] border-2 border-[var(--ink)] py-2 text-xs font-extrabold cursor-pointer ${
                  demoPreviewTab === "visual"
                    ? "bg-[var(--yellow)] text-[#111]"
                    : "bg-[var(--paper-2)] text-[var(--ink-2)]"
                }`}
              >
                2. Visual Lesson 1 Preview
              </button>
            </div>

            {demoPreviewTab === "code" ? (
              <div className="space-y-3">
                <div className="flex flex-wrap gap-1.5">
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => {
                      setDemoLang("js");
                      setDemoCode(
                        `const myName = "Asha";\nconsole.log("Hello, " + myName + "!");\nconsole.log("Day 1 works with zero setup!");`
                      );
                      setDemoOutput(null);
                    }}
                  >
                    Print Your Name
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => {
                      setDemoLang("js");
                      setDemoCode(
                        `const a = 12;\nconst b = 4;\nconsole.log("Sum =", a + b);\nconsole.log("Product =", a * b);`
                      );
                      setDemoOutput(null);
                    }}
                  >
                    Simple Calculator
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => {
                      setDemoLang("sql");
                      setDemoCode(`SELECT title, price_paise / 100 AS inr, stock FROM products WHERE stock > 0 LIMIT 3;`);
                      setDemoOutput(null);
                    }}
                  >
                    ShopFast SQL Query
                  </Button>
                </div>

                <textarea
                  aria-label="Interactive demo code editor"
                  rows={5}
                  value={demoCode}
                  onChange={(e) => setDemoCode(e.target.value)}
                  className="w-full rounded-[var(--r)] border-2 border-[var(--ink)] bg-[#181817] p-3 font-mono text-xs text-[#f5f2ea] focus:outline-none"
                />

                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    type="button"
                    variant="primary"
                    disabled={demoRunning}
                    onClick={() => void handleRunPublicDemo()}
                  >
                    <Play className="h-3.5 w-3.5" />
                    {demoRunning ? "Running..." : "Run Code"}
                  </Button>
                  <span className="text-[11px] font-semibold text-[var(--ink-2)]">
                    Runs live in your browser ({demoLang === "sql" ? "SQLite WASM" : "JS Sandbox"})
                  </span>
                </div>

                {demoOutput !== null && (
                  <pre className="rounded-[var(--r-sm)] border-2 border-[var(--ink)] bg-[#102218] p-3 font-mono text-xs text-[#6EE7B7] whitespace-pre-wrap break-words">
                    {demoOutput}
                  </pre>
                )}
              </div>
            ) : (
              <div className="space-y-3 rounded-[var(--r)] border-2 border-[var(--ink)] bg-[var(--paper-2)] p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <Mark color="mint">Lesson 1 · SELECT &amp; WHERE Filter</Mark>
                  <span className="font-mono text-[11px] font-bold">
                    Step {demoVisualStep + 1} / 3
                  </span>
                </div>
                <p className="text-xs font-bold text-[var(--ink)]">
                  {demoVisualStep === 0
                    ? "Step 1: Every SQL table stores items in clean rows & columns, just like Excel."
                    : demoVisualStep === 1
                      ? "Step 2: WHERE stock > 0 checks each row from top to bottom."
                      : "Step 3: Out-of-stock rows (0 left) are filtered out cleanly before display."}
                </p>
                <div className="grid grid-cols-3 gap-1.5 text-[11px] font-mono">
                  {[
                    { title: "Laptop Stand", price: "₹499", stock: 12, keep: true },
                    { title: "USB-C Cable", price: "₹199", stock: 0, keep: false },
                    { title: "Wireless Mouse", price: "₹799", stock: 5, keep: true },
                  ].map((row) => (
                    <div
                      key={row.title}
                      className={`rounded border-2 border-[var(--ink)] p-2 transition-all ${
                        demoVisualStep === 0
                          ? "bg-[var(--surface)]"
                          : demoVisualStep === 1
                            ? row.keep
                              ? "bg-[var(--acid)]/50 text-[#111]"
                              : "bg-[var(--coral)]/45 text-[#111]"
                            : row.keep
                              ? "bg-[var(--acid)]/60 text-[#111]"
                              : "opacity-35 line-through bg-[var(--surface)]"
                      }`}
                    >
                      <p className="font-extrabold truncate">{row.title}</p>
                      <p>
                        {row.price} · stock: {row.stock}
                      </p>
                    </div>
                  ))}
                </div>
                <div className="flex justify-between gap-2">
                  <Button
                    type="button"
                    size="sm"
                    disabled={demoVisualStep === 0}
                    onClick={() => setDemoVisualStep((s) => Math.max(0, s - 1))}
                  >
                    Prev Step
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="primary"
                    disabled={demoVisualStep === 2}
                    onClick={() => setDemoVisualStep((s) => Math.min(2, s + 1))}
                  >
                    Next Step
                  </Button>
                </div>
              </div>
            )}

            <div className="pt-2 border-t border-[var(--line-soft)] flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] font-semibold text-[var(--ink-2)]">
                Track 1 (57 SQL lessons) + Day 1 Workspace are free.
              </span>
              <Button
                type="button"
                variant="accent"
                accentColor="blue"
                onClick={() => {
                  setDemoPreviewOpen(false);
                  onOpenAuth({ portal: "student", studentTab: "register" });
                }}
              >
                Start Day 1 Free (10-Sec Sign Up) →
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
