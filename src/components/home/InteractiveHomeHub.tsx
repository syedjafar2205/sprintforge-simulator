"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  Briefcase,
  CheckCircle2,
  KeyRound,
  Layers,
  Loader2,
  Lock,
  Puzzle,
  Search,
  Sparkles,
  X,
} from "lucide-react";
import { getUserPlanStatus } from "../../domain/plans";
import type { User } from "../../domain/types";
import { TOTAL_VISUAL_LESSONS, VISUAL_TRACK_CATALOG } from "../../domain/visual-syllabus/catalog";
import { ContinueLearningShelf } from "../roleloop/ContinueLearningShelf";
import { RoleLoopIsoIcon, type IsoIconName } from "../roleloop/RoleLoopIsoIcon";
import {
  AI_KEY_UPDATED_EVENT,
  dispatchOpenAiKeyModal,
  type PersonalAiKeyMetaClient,
} from "../roleloop/PersonalAiKeyModal";
import { useScreenTransition } from "../roleloop/ScreenLoader";
import { SESSION_AUTH_EVENT } from "../roleloop/SessionGuard";

type HubCategory = "all" | "ai_suite" | "learn" | "practice" | "hired";

interface HubShortcut {
  id: string;
  title: string;
  shortTitle: string;
  category: Exclude<HubCategory, "all">;
  href: string;
  isoIcon: IsoIconName;
  stat: string;
  description: string;
  badge?: string;
  proOnly?: boolean;
  accentHex: string;
  bars: number[];
}

const CATEGORY_META: Array<{
  id: HubCategory;
  label: string;
  stepNum?: string;
  tagline?: string;
  icon: React.ElementType;
  accentText: string;
  accentBg: string;
  accentBorder: string;
}> = [
  {
    id: "all",
    label: "All Tools",
    icon: Layers,
    accentText: "text-[#4F46E5] dark:text-[#A5B4FC]",
    accentBg: "bg-[#4F46E5]/10",
    accentBorder: "border-[#4F46E5]/35",
  },
  {
    id: "learn",
    label: "Learn",
    stepNum: "01",
    tagline: "Visual Concepts",
    icon: BookOpen,
    accentText: "text-sky-700 dark:text-sky-300",
    accentBg: "bg-sky-500/10",
    accentBorder: "border-sky-500/35",
  },
  {
    id: "ai_suite",
    label: "AI Suite",
    stepNum: "02",
    tagline: "Build With AI",
    icon: Sparkles,
    accentText: "text-violet-700 dark:text-violet-300",
    accentBg: "bg-violet-500/10",
    accentBorder: "border-violet-500/35",
  },
  {
    id: "practice",
    label: "Practice",
    stepNum: "03",
    tagline: "Ship Real Work",
    icon: Puzzle,
    accentText: "text-emerald-700 dark:text-emerald-300",
    accentBg: "bg-emerald-500/10",
    accentBorder: "border-emerald-500/35",
  },
  {
    id: "hired",
    label: "Get Hired",
    stepNum: "04",
    tagline: "Prove & Apply",
    icon: Briefcase,
    accentText: "text-amber-700 dark:text-amber-300",
    accentBg: "bg-amber-500/10",
    accentBorder: "border-amber-500/35",
  },
];

const JOURNEY_STAGES: Array<{
  id: Exclude<HubCategory, "all">;
  step: string;
  title: string;
  metric: string;
  desc: string;
  href: string;
  isoIcon: IsoIconName;
  dotClass: string;
  ringClass: string;
}> = [
  {
    id: "learn",
    step: "01",
    title: "Learn Visually",
    metric: `${VISUAL_TRACK_CATALOG.length} Tracks`,
    desc: `${TOTAL_VISUAL_LESSONS} animated lessons + SQL free`,
    href: "/learn",
    isoIcon: "visual_hub",
    dotClass: "bg-sky-500",
    ringClass: "border-sky-500/30 hover:border-sky-500/65",
  },
  {
    id: "ai_suite",
    step: "02",
    title: "AI Suite",
    metric: "Eco Saver",
    desc: "Architect Studio, Key Ring & Workflows",
    href: "/ai-studio",
    isoIcon: "ai_academy",
    dotClass: "bg-violet-500",
    ringClass: "border-violet-500/30 hover:border-violet-500/65",
  },
  {
    id: "practice",
    step: "03",
    title: "Real Projects",
    metric: "125 Apps",
    desc: "14 roles, daily sprints & 360 Arena Qs",
    href: "/workspace",
    isoIcon: "my_work",
    dotClass: "bg-emerald-500",
    ringClass: "border-emerald-500/30 hover:border-emerald-500/65",
  },
  {
    id: "hired",
    step: "04",
    title: "Get Hired",
    metric: "ATS Ready",
    desc: "10 mocks, 4-round prep & share link",
    href: "/qualifier",
    isoIcon: "portfolio",
    dotClass: "bg-amber-500",
    ringClass: "border-amber-500/30 hover:border-amber-500/65",
  },
];

function getTimeGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return "Good Morning";
  if (hour < 17) return "Good Afternoon";
  return "Good Evening";
}

function MiniVisualBars({
  bars,
  color,
}: {
  bars: number[];
  color: string;
}) {
  return (
    <div
      className="flex items-end gap-[3px] h-6 shrink-0"
      aria-hidden="true"
    >
      {bars.map((pct, i) => (
        <span
          key={i}
          className="w-[4px] rounded-full transition-transform duration-200 ease-out group-hover:scale-y-110 origin-bottom"
          style={{
            height: `${Math.max(20, pct)}%`,
            backgroundColor: color,
            opacity: i === bars.length - 1 ? 0.95 : 0.35 + i * 0.14,
          }}
        />
      ))}
    </div>
  );
}

export function InteractiveHomeHub() {
  const { triggerScreenLoad } = useScreenTransition();
  const [user, setUser] = useState<User | null>(null);
  const [aiKeyMeta, setAiKeyMeta] = useState<PersonalAiKeyMetaClient>({
    configured: false,
    provider: null,
    maskedHint: null,
    updatedAt: null,
    keys: [],
  });
  const [category, setCategory] = useState<HubCategory>("all");
  const [query, setQuery] = useState("");
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [greeting, setGreeting] = useState("Welcome back");

  useEffect(() => {
    setGreeting(getTimeGreeting());
    const loadUser = () => {
      try {
        const raw = window.localStorage.getItem("roleloop_user");
        setUser(raw ? (JSON.parse(raw) as User) : null);
      } catch {
        setUser(null);
      }
    };
    loadUser();
    window.addEventListener(SESSION_AUTH_EVENT, loadUser);
    window.addEventListener("storage", loadUser);
    return () => {
      window.removeEventListener(SESSION_AUTH_EVENT, loadUser);
      window.removeEventListener("storage", loadUser);
    };
  }, []);

  useEffect(() => {
    let active = true;
    const fetchKey = async () => {
      try {
        const res = await fetch("/api/ai-key", { cache: "no-store" });
        if (!res.ok || !active) return;
        const data = (await res.json()) as PersonalAiKeyMetaClient;
        if (active) setAiKeyMeta(data);
      } catch {
        // non-blocking metadata check
      }
    };
    void fetchKey();
    const onKeyUpdate = () => void fetchKey();
    window.addEventListener(AI_KEY_UPDATED_EVENT, onKeyUpdate);
    return () => {
      active = false;
      window.removeEventListener(AI_KEY_UPDATED_EVENT, onKeyUpdate);
    };
  }, []);

  const planStatus = useMemo(() => (user ? getUserPlanStatus(user) : null), [user]);
  const isProLocked = Boolean(planStatus && !planStatus.hasProAccess);
  const firstName = user?.name?.trim().split(/\s+/)[0] || "Builder";
  const portfolioSlug = user?.githubUsername?.trim() || "priya_strict";

  const shortcuts: HubShortcut[] = useMemo(
    () => [
      {
        id: "ai-studio",
        title: "AI Studio",
        shortTitle: "AI Studio",
        category: "ai_suite",
        href: "/ai-studio",
        isoIcon: "ai_academy",
        stat: "Eco · ~70% Saved",
        description: "Chat & 8-section Blueprint Artifacts on your private multi-key ring.",
        badge: "Start",
        accentHex: "#7C3AED",
        bars: [42, 65, 58, 86, 100],
      },
      {
        id: "workflows",
        title: "AI Workflows",
        shortTitle: "Workflows",
        category: "ai_suite",
        href: isProLocked ? "/pricing?upgrade=pro" : "/workflows",
        isoIcon: "workflows",
        stat: "Visual Graph",
        description: "Drag-and-drop triggers, LLM nodes, approvals & automated evals.",
        badge: isProLocked ? "Pro" : "New",
        proOnly: isProLocked,
        accentHex: "#6D28D9",
        bars: [30, 52, 74, 62, 88],
      },
      {
        id: "agent-guide",
        title: "Agent Guide",
        shortTitle: "Agent Guide",
        category: "ai_suite",
        href: "/agent-guide",
        isoIcon: "agent_guide",
        stat: "Step-by-Step",
        description: "Interactive blueprints for building real RAG, MCP & tool-calling agents.",
        badge: "New",
        accentHex: "#4F46E5",
        bars: [45, 55, 70, 82, 92],
      },
      {
        id: "visual-hub",
        title: "Visual Learning Hub",
        shortTitle: "Visual Hub",
        category: "learn",
        href: "/learn",
        isoIcon: "visual_hub",
        stat: `${TOTAL_VISUAL_LESSONS} Lessons`,
        description: "18 animated tracks: SQL (57 Free), Java DSA, Python, React & System Design.",
        badge: "Free SQL",
        accentHex: "#0284C7",
        bars: [50, 72, 60, 88, 96],
      },
      {
        id: "ai-academy",
        title: "AI & Agentic AI",
        shortTitle: "AI Academy",
        category: "learn",
        href: "/ai-academy",
        isoIcon: "ai_academy",
        stat: "176 Lessons · 25 Labs",
        description: "LLMs, ML math, RAG, fine-tuning, evals & live interactive browser labs.",
        accentHex: "#6366F1",
        bars: [38, 60, 78, 84, 94],
      },
      {
        id: "playground",
        title: "Coding Playground",
        shortTitle: "Playground",
        category: "learn",
        href: "/playground",
        isoIcon: "playground",
        stat: "5 Browser IDEs",
        description: "Run Java, Python WASM, SQL, JS/TS & HTML/CSS live with step debugger.",
        accentHex: "#0EA5E9",
        bars: [48, 66, 75, 70, 90],
      },
      {
        id: "challenges",
        title: "Coding Arena",
        shortTitle: "Arena",
        category: "practice",
        href: "/challenges",
        isoIcon: "coding_arena",
        stat: "360 Problems",
        description: "Python, Java & SQL interview questions with live judge & hints.",
        badge: "New",
        accentHex: "#059669",
        bars: [55, 68, 79, 91, 84],
      },
      {
        id: "my-work",
        title: "My Work",
        shortTitle: "My Work",
        category: "practice",
        href: "/workspace",
        isoIcon: "my_work",
        stat: "14 Team Roles",
        description: "Daily engineering tickets, code checks, standups & quality gates.",
        accentHex: "#10B981",
        bars: [42, 74, 82, 68, 95],
      },
      {
        id: "my-projects",
        title: "My Projects",
        shortTitle: "Projects",
        category: "practice",
        href: "/workspace?tab=roadmap",
        isoIcon: "projects",
        stat: "125 Projects",
        description: "Full roadmap from beginner foundations to 25 AI Live Lab capstones.",
        accentHex: "#14B8A6",
        bars: [34, 58, 66, 85, 92],
      },
      {
        id: "my-team",
        title: "My Team",
        shortTitle: "Team",
        category: "practice",
        href: isProLocked ? "/pricing?upgrade=pro" : "/flow",
        isoIcon: "team",
        stat: "Sprint Flow",
        description: "Visualize how BA, Dev, QA, Security & DevOps hand off tickets live.",
        badge: isProLocked ? "Pro" : undefined,
        proOnly: isProLocked,
        accentHex: "#0D9488",
        bars: [40, 62, 55, 76, 82],
      },
      {
        id: "work-tools",
        title: "Work Tools",
        shortTitle: "Tools",
        category: "practice",
        href: isProLocked ? "/pricing?upgrade=pro" : "/tools",
        isoIcon: "work_tools",
        stat: "7 Real Tools",
        description: "API Sandbox, DB Studio, PR Gate, Sprint Board, UI Spec & Bug Monitor.",
        badge: isProLocked ? "Pro" : undefined,
        proOnly: isProLocked,
        accentHex: "#047857",
        bars: [46, 54, 72, 86, 80],
      },
      {
        id: "qualifier",
        title: "Qualifier Test",
        shortTitle: "Qualifier",
        category: "hired",
        href: isProLocked ? "/pricing?upgrade=pro" : "/qualifier",
        isoIcon: "qualifier",
        stat: "10 Full Mocks",
        description: "300 timed aptitude & coding questions modeled after real hiring tests.",
        badge: isProLocked ? "Pro" : undefined,
        proOnly: isProLocked,
        accentHex: "#D97706",
        bars: [50, 64, 78, 82, 90],
      },
      {
        id: "interviews",
        title: "Interview Prep",
        shortTitle: "Interviews",
        category: "hired",
        href: "/interviews",
        isoIcon: "interviews",
        stat: "4 Rounds",
        description: "Role-specific Tech, System Design, Managerial & HR mock practice.",
        badge: "New",
        accentHex: "#2563EB",
        bars: [44, 60, 72, 84, 96],
      },
      {
        id: "portfolio",
        title: "My Portfolio",
        shortTitle: "Portfolio",
        category: "hired",
        href: isProLocked ? "/portfolio/priya_strict" : `/portfolio/${portfolioSlug}`,
        isoIcon: "portfolio",
        stat: "ATS PDF + Link",
        description: "Shareable proof-of-work profile, verified projects & resume builder.",
        badge: isProLocked ? "Preview" : undefined,
        accentHex: "#EA580C",
        bars: [36, 56, 70, 88, 98],
      },
    ],
    [isProLocked, portfolioSlug]
  );

  const filteredShortcuts = useMemo(() => {
    const q = query.trim().toLowerCase();
    return shortcuts.filter((item) => {
      if (category !== "all" && item.category !== category) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        item.stat.toLowerCase().includes(q)
      );
    });
  }, [shortcuts, category, query]);

  const primaryKey = aiKeyMeta.keys?.[0];
  const keyPct = primaryKey?.quota?.remainingPct;
  const keyStatus = primaryKey?.quota?.status;

  function handleNavigate(id: string) {
    setPendingId(id);
    triggerScreenLoad();
    window.setTimeout(() => setPendingId(null), 1100);
  }

  return (
    <div className="mx-auto w-full max-w-[1320px] px-3 sm:px-5 lg:px-6 py-4 sm:py-6 space-y-5 min-w-0">
      {/* 1. Compact Visual Command Header */}
      <section
        aria-label="Home Dashboard overview"
        className="relative overflow-hidden rounded-2xl border border-[var(--line-mid)] bg-[var(--surface)] p-4 sm:p-5 shadow-[var(--sh-sm)]"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-20 -right-16 h-56 w-56 rounded-full bg-[#4F46E5]/12 blur-3xl dark:bg-[#6366F1]/20"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 left-12 h-48 w-48 rounded-full bg-sky-500/10 blur-3xl dark:bg-sky-400/12"
        />

        <div className="relative flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-1.5 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#4F46E5]/25 bg-[#4F46E5]/8 px-2.5 py-0.5 font-mono text-[10px] font-extrabold uppercase tracking-wider text-[#4F46E5] dark:text-[#A5B4FC]">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                RoleLoop Home
              </span>
              {planStatus && (
                <span className="inline-flex items-center gap-1 rounded-full border border-[var(--line-mid)] bg-[var(--paper)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--ink-2)]">
                  <CheckCircle2 className="h-3 w-3 text-emerald-500 shrink-0" />
                  {planStatus.badgeLabel}
                </span>
              )}
            </div>
            <h1 className="text-xl sm:text-2xl lg:text-[28px] font-black tracking-tight text-[var(--ink)] leading-tight">
              {greeting}, {firstName} — where do you want to go?
            </h1>
            <p className="text-xs sm:text-sm text-[var(--ink-2)] max-w-2xl">
              Tap any visual card or map stage below to jump directly into learning, AI building, real engineering sprints, or interview prep.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => dispatchOpenAiKeyModal()}
              className="inline-flex items-center justify-between gap-2.5 rounded-xl border border-[var(--line-mid)] bg-[var(--paper)] hover:border-[#4F46E5]/45 px-3 py-2 text-left transition-[border-color,transform] duration-150 ease-out active:scale-[0.98] cursor-pointer"
            >
              <span className="flex items-center gap-2 min-w-0">
                <span
                  className={`inline-flex h-8 w-8 items-center justify-center rounded-lg shrink-0 ${
                    !aiKeyMeta.configured
                      ? "bg-[#4F46E5]/12 text-[#4F46E5] dark:text-[#A5B4FC]"
                      : keyStatus === "cooldown"
                        ? "bg-rose-500/15 text-rose-600 dark:text-rose-300"
                        : keyStatus === "low"
                          ? "bg-amber-500/15 text-amber-700 dark:text-amber-300"
                          : "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                  }`}
                >
                  <KeyRound className="h-4 w-4" />
                </span>
                <span className="min-w-0">
                  <span className="block text-[10px] font-bold uppercase tracking-wider text-[var(--ink-3)]">
                    AI Key Ring
                  </span>
                  <span className="block text-xs font-extrabold text-[var(--ink)] tabular-nums truncate">
                    {!aiKeyMeta.configured
                      ? "Add Free Key"
                      : keyStatus === "cooldown"
                        ? "Cooldown · 0%"
                        : typeof keyPct === "number"
                          ? `${keyPct}% left · Ready`
                          : "Connected"}
                  </span>
                </span>
              </span>
              <ArrowRight className="h-3.5 w-3.5 text-[var(--ink-3)] shrink-0" />
            </button>

            <div className="relative min-w-0 sm:w-[220px]">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--ink-3)]"
                aria-hidden="true"
              />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                aria-label="Search tools and shortcuts"
                placeholder="Jump to tool..."
                className="w-full h-12 sm:h-11 rounded-xl border border-[var(--line-mid)] bg-[var(--paper)] pl-9 pr-8 text-base sm:text-xs font-semibold text-[var(--ink)] placeholder:text-[var(--ink-3)] focus:outline-none focus:border-[#4F46E5] focus:ring-2 focus:ring-[#4F46E5]/20"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery("")}
                  aria-label="Clear shortcut search"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 inline-flex h-5 w-5 items-center justify-center rounded-full text-[var(--ink-3)] hover:bg-[var(--hover)] hover:text-[var(--ink)] cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>
        </div>

        {/* 2. Interactive Pictorial Journey Map (4 Connected Stages) */}
        <div className="relative mt-5 pt-4 border-t border-[var(--line-soft)]">
          <div className="flex items-center justify-between gap-2 mb-3">
            <p className="font-mono text-[10.5px] font-extrabold uppercase tracking-wider text-[var(--ink-3)]">
              Interactive Visual Map · Click a Stage to Filter or Launch
            </p>
            {category !== "all" && (
              <button
                type="button"
                onClick={() => setCategory("all")}
                className="text-[11px] font-bold text-[#4F46E5] dark:text-[#A5B4FC] hover:underline cursor-pointer"
              >
                Show all stages
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3 relative">
            {JOURNEY_STAGES.map((stage, idx) => {
              const selected = category === stage.id;
              return (
                <div key={stage.id} className="relative flex flex-col min-w-0">
                  {idx < JOURNEY_STAGES.length - 1 && (
                    <span
                      aria-hidden="true"
                      className="hidden lg:flex pointer-events-none absolute -right-2.5 top-1/2 -translate-y-1/2 z-10 h-5 w-5 items-center justify-center rounded-full border border-[var(--line-mid)] bg-[var(--surface)] text-[var(--ink-3)] shadow-xs"
                    >
                      <ArrowRight className="h-3 w-3" />
                    </span>
                  )}
                  <div
                    className={`group flex flex-col justify-between gap-2.5 rounded-xl border bg-[var(--paper)] p-3 transition-[border-color,box-shadow,transform] duration-150 ease-out ${
                      selected
                        ? "border-[#4F46E5] ring-2 ring-[#4F46E5]/18 shadow-[var(--sh-sm)]"
                        : stage.ringClass
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() =>
                        setCategory((prev) => (prev === stage.id ? "all" : stage.id))
                      }
                      aria-pressed={selected}
                      className="flex items-start justify-between gap-2 text-left cursor-pointer w-full"
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--line-soft)] bg-[var(--surface)] shrink-0 shadow-xs transition-transform duration-150 ease-out group-hover:scale-105">
                          <RoleLoopIsoIcon name={stage.isoIcon} size={26} />
                        </span>
                        <span className="min-w-0">
                          <span className="flex items-center gap-1.5 font-mono text-[9.5px] font-extrabold text-[var(--ink-3)] uppercase tracking-wider">
                            <span className={`h-1.5 w-1.5 rounded-full ${stage.dotClass}`} />
                            Step {stage.step}
                          </span>
                          <span className="block text-[13.5px] font-extrabold text-[var(--ink)] truncate">
                            {stage.title}
                          </span>
                        </span>
                      </span>
                      <span className="rounded-md bg-[var(--surface)] border border-[var(--line-soft)] px-1.5 py-0.5 font-mono text-[9.5px] font-bold text-[var(--ink-2)] whitespace-nowrap shrink-0 tabular-nums">
                        {stage.metric}
                      </span>
                    </button>

                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] text-[var(--ink-2)] truncate">
                        {stage.desc}
                      </span>
                      <Link
                        href={stage.href}
                        onClick={() => handleNavigate(`stage-${stage.id}`)}
                        className="inline-flex items-center gap-1 rounded-lg bg-[var(--surface)] border border-[var(--line-mid)] hover:border-[#4F46E5]/50 hover:text-[#4F46E5] dark:hover:text-[#A5B4FC] px-2 py-1 text-[10.5px] font-extrabold text-[var(--ink)] no-underline shrink-0 transition-[border-color,color,transform] duration-150 active:scale-[0.97]"
                      >
                        {pendingId === `stage-${stage.id}` ? (
                          <Loader2 className="h-3 w-3 animate-spin" />
                        ) : (
                          <>
                            Open
                            <ArrowRight className="h-3 w-3" />
                          </>
                        )}
                      </Link>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 3. Continue Learning (Recent 5 with real %) */}
      <ContinueLearningShelf
        onNavigate={() => triggerScreenLoad()}
      />

      {/* 4. Visual Shortcuts Grid with Category Tabs */}
      <section aria-label="Quick launch visual shortcuts" className="space-y-3 min-w-0">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
            {CATEGORY_META.map((cat) => {
              const Icon = cat.icon;
              const active = category === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setCategory(cat.id)}
                  aria-pressed={active}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-extrabold whitespace-nowrap shrink-0 cursor-pointer transition-[background-color,border-color,color,transform] duration-150 ease-out active:scale-[0.97] ${
                    active
                      ? "bg-[#1B1B4B] border-[#1B1B4B] text-white dark:bg-[#4F46E5] dark:border-[#4F46E5]"
                      : "bg-[var(--surface)] border-[var(--line-mid)] text-[var(--ink-2)] hover:border-[#4F46E5]/40 hover:text-[var(--ink)]"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" />
                  <span>{cat.label}</span>
                  {cat.stepNum && (
                    <span
                      className={`font-mono text-[9.5px] opacity-80 tabular-nums ${
                        active ? "text-indigo-200" : "text-[var(--ink-3)]"
                      }`}
                    >
                      {cat.stepNum}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
          <span className="font-mono text-[11px] font-bold text-[var(--ink-3)] tabular-nums shrink-0">
            {filteredShortcuts.length} shortcut{filteredShortcuts.length === 1 ? "" : "s"}
          </span>
        </div>

        {filteredShortcuts.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[var(--line-mid)] bg-[var(--surface)] p-8 text-center space-y-2">
            <p className="text-sm font-extrabold text-[var(--ink)]">
              No shortcuts match &ldquo;{query}&rdquo;
            </p>
            <button
              type="button"
              onClick={() => {
                setQuery("");
                setCategory("all");
              }}
              className="text-xs font-bold text-[#4F46E5] dark:text-[#A5B4FC] hover:underline cursor-pointer"
            >
              Reset filters
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 min-[440px]:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
            {filteredShortcuts.map((item) => {
              const isPending = pendingId === item.id;
              return (
                <Link
                  key={item.id}
                  href={item.href}
                  onClick={() => handleNavigate(item.id)}
                  className="group relative flex flex-col justify-between gap-3 rounded-2xl border border-[var(--line-mid)] bg-[var(--surface)] p-3.5 no-underline shadow-[var(--sh-sm)] hover:border-[#4F46E5]/55 hover:shadow-[var(--sh)] transition-[border-color,box-shadow,transform] duration-150 ease-out active:scale-[0.985] min-w-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                >
                  <div className="flex items-start justify-between gap-2.5">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-[var(--line-soft)] bg-[var(--paper)] shrink-0 transition-transform duration-150 ease-out group-hover:scale-105">
                        {isPending ? (
                          <Loader2 className="h-5 w-5 animate-spin text-[#4F46E5]" />
                        ) : (
                          <RoleLoopIsoIcon name={item.isoIcon} size={28} />
                        )}
                      </span>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <h2 className="text-[13.5px] font-extrabold text-[var(--ink)] truncate">
                            {item.title}
                          </h2>
                        </div>
                        <span className="font-mono text-[10px] font-bold text-[var(--ink-3)] tabular-nums block truncate">
                          {item.stat}
                        </span>
                      </div>
                    </div>

                    <MiniVisualBars bars={item.bars} color={item.accentHex} />
                  </div>

                  <p className="text-[11.5px] leading-relaxed text-[var(--ink-2)] line-clamp-2">
                    {item.description}
                  </p>

                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-[var(--line-soft)]">
                    <div className="flex items-center gap-1.5 min-w-0">
                      {item.badge && (
                        <span
                          className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 font-mono text-[9.5px] font-extrabold uppercase tracking-wider shrink-0 ${
                            item.proOnly
                              ? "bg-[var(--paper-2)] text-[var(--ink-2)] border border-[var(--line-mid)]"
                              : "bg-[#4F46E5]/10 text-[#4F46E5] dark:text-[#A5B4FC]"
                          }`}
                        >
                          {item.proOnly && <Lock className="h-2.5 w-2.5" />}
                          {item.badge}
                        </span>
                      )}
                    </div>
                    <span className="inline-flex items-center gap-1 text-[11px] font-extrabold text-[#4F46E5] dark:text-[#A5B4FC] group-hover:translate-x-0.5 transition-transform duration-150">
                      Open
                      <ArrowRight className="h-3.5 w-3.5" />
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </section>

      {/* 5. First-Time Quick Start Strip */}
      <section
        aria-label="First-time quick start"
        className="rounded-2xl border border-[var(--line-mid)] bg-[var(--paper)] p-3.5 sm:p-4 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3"
      >
        <div className="space-y-0.5 min-w-0">
          <p className="font-mono text-[10px] font-extrabold uppercase tracking-wider text-[#4F46E5] dark:text-[#A5B4FC]">
            First time here? 3 fast moves
          </p>
          <p className="text-xs font-bold text-[var(--ink)]">
            Every sidebar dropdown stays neatly closed until you click it — use this visual Home tab anytime.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Link
            href="/learn?track=sql"
            onClick={() => handleNavigate("qs-sql")}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--line-mid)] bg-[var(--surface)] px-3 py-2 text-xs font-extrabold text-[var(--ink)] hover:border-sky-500/50 no-underline transition-colors"
          >
            1. Free SQL Track
          </Link>
          <button
            type="button"
            onClick={() => dispatchOpenAiKeyModal()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--line-mid)] bg-[var(--surface)] px-3 py-2 text-xs font-extrabold text-[var(--ink)] hover:border-violet-500/50 cursor-pointer transition-colors"
          >
            2. Add AI Key
          </button>
          <Link
            href="/workspace"
            onClick={() => handleNavigate("qs-work")}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#4F46E5] px-3 py-2 text-xs font-extrabold text-white hover:bg-[#4338CA] no-underline transition-colors"
          >
            3. Start Day 1
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </section>
    </div>
  );
}
