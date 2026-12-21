"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  Briefcase,
  ClipboardCheck,
  Clock,
  Code2,
  Layers,
  Loader2,
  Lock,
  Mic,
  Puzzle,
  Sparkles,
  Terminal,
  Trophy,
  X,
} from "lucide-react";
import { getUserPlanStatus } from "../../domain/plans";
import type { User } from "../../domain/types";
import { TOTAL_VISUAL_LESSONS } from "../../domain/visual-syllabus/catalog";
import {
  formatRelativeResumeTime,
  readRecentLearning,
  RECENT_LEARNING_UPDATED_EVENT,
  removeRecentLearningItem,
  type RecentLearningItem,
  type RecentLearningKind,
} from "../../lib/recent-learning";
import { RoleLoopIsoIcon, type IsoIconName } from "../roleloop/RoleLoopIsoIcon";
import { dispatchOpenAiKeyModal } from "../roleloop/PersonalAiKeyModal";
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
  activeClass: string;
  inactiveHoverClass: string;
  cardHoverBorder: string;
}> = [
  {
    id: "all",
    label: "All Tools",
    icon: Layers,
    accentText: "text-[#4F46E5] dark:text-[#A5B4FC]",
    accentBg: "bg-[#4F46E5]/10",
    accentBorder: "border-[#4F46E5]/35",
    activeClass: "bg-[#1B1B4B] border-[#1B1B4B] text-white dark:bg-[#4F46E5] dark:border-[#4F46E5] shadow-sm",
    inactiveHoverClass: "hover:border-[#4F46E5]/45 hover:text-[var(--ink)]",
    cardHoverBorder: "hover:border-[#4F46E5]/55",
  },
  {
    id: "learn",
    label: "Learn",
    stepNum: "01",
    tagline: "Visual Concepts",
    icon: BookOpen,
    accentText: "text-sky-700 dark:text-sky-300",
    accentBg: "bg-sky-500/12",
    accentBorder: "border-sky-500/35",
    activeClass: "bg-sky-700 border-sky-700 text-white dark:bg-sky-600 dark:border-sky-600 shadow-sm",
    inactiveHoverClass: "hover:border-sky-500/50 hover:bg-sky-500/[0.06] hover:text-sky-800 dark:hover:text-sky-200",
    cardHoverBorder: "hover:border-sky-500/60",
  },
  {
    id: "ai_suite",
    label: "AI Suite",
    stepNum: "02",
    tagline: "Build With AI",
    icon: Sparkles,
    accentText: "text-violet-700 dark:text-violet-300",
    accentBg: "bg-violet-500/12",
    accentBorder: "border-violet-500/35",
    activeClass: "bg-violet-600 border-violet-600 text-white dark:bg-violet-500 dark:border-violet-500 shadow-sm",
    inactiveHoverClass: "hover:border-violet-500/50 hover:bg-violet-500/[0.06] hover:text-violet-800 dark:hover:text-violet-200",
    cardHoverBorder: "hover:border-violet-500/60",
  },
  {
    id: "practice",
    label: "Practice",
    stepNum: "03",
    tagline: "Ship Real Work",
    icon: Puzzle,
    accentText: "text-emerald-700 dark:text-emerald-300",
    accentBg: "bg-emerald-500/12",
    accentBorder: "border-emerald-500/35",
    activeClass: "bg-emerald-700 border-emerald-700 text-white dark:bg-emerald-600 dark:border-emerald-600 shadow-sm",
    inactiveHoverClass: "hover:border-emerald-500/50 hover:bg-emerald-500/[0.06] hover:text-emerald-800 dark:hover:text-emerald-200",
    cardHoverBorder: "hover:border-emerald-500/60",
  },
  {
    id: "hired",
    label: "Get Hired",
    stepNum: "04",
    tagline: "Prove & Apply",
    icon: Briefcase,
    accentText: "text-amber-700 dark:text-amber-300",
    accentBg: "bg-amber-500/12",
    accentBorder: "border-amber-500/35",
    activeClass: "bg-amber-700 border-amber-700 text-white dark:bg-amber-600 dark:border-amber-600 shadow-sm",
    inactiveHoverClass: "hover:border-amber-500/50 hover:bg-amber-500/[0.06] hover:text-amber-800 dark:hover:text-amber-200",
    cardHoverBorder: "hover:border-amber-500/60",
  },
];

const RECENT_KIND_STYLE: Record<
  RecentLearningKind,
  {
    icon: React.ElementType;
    label: string;
    barClass: string;
    badgeClass: string;
    dotClass: string;
    hoverBorder: string;
  }
> = {
  visual_track: {
    icon: BookOpen,
    label: "Learn",
    barClass: "bg-sky-500",
    badgeClass: "bg-sky-500/12 text-sky-700 dark:text-sky-300",
    dotClass: "bg-sky-500",
    hoverBorder: "hover:border-sky-500/55",
  },
  ai_academy: {
    icon: Sparkles,
    label: "AI Suite",
    barClass: "bg-violet-500",
    badgeClass: "bg-violet-500/12 text-violet-700 dark:text-violet-300",
    dotClass: "bg-violet-500",
    hoverBorder: "hover:border-violet-500/55",
  },
  workspace_project: {
    icon: Code2,
    label: "Practice",
    barClass: "bg-emerald-500",
    badgeClass: "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300",
    dotClass: "bg-emerald-500",
    hoverBorder: "hover:border-emerald-500/55",
  },
  bug_drill: {
    icon: Terminal,
    label: "Debug",
    barClass: "bg-emerald-500",
    badgeClass: "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300",
    dotClass: "bg-emerald-500",
    hoverBorder: "hover:border-emerald-500/55",
  },
  coding_arena: {
    icon: Trophy,
    label: "Arena",
    barClass: "bg-emerald-500",
    badgeClass: "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300",
    dotClass: "bg-emerald-500",
    hoverBorder: "hover:border-emerald-500/55",
  },
  qualifier: {
    icon: ClipboardCheck,
    label: "Get Hired",
    barClass: "bg-amber-500",
    badgeClass: "bg-amber-500/12 text-amber-700 dark:text-amber-300",
    dotClass: "bg-amber-500",
    hoverBorder: "hover:border-amber-500/55",
  },
  interviews: {
    icon: Mic,
    label: "Interview",
    barClass: "bg-amber-500",
    badgeClass: "bg-amber-500/12 text-amber-700 dark:text-amber-300",
    dotClass: "bg-amber-500",
    hoverBorder: "hover:border-amber-500/55",
  },
};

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
  const [category, setCategory] = useState<HubCategory>("all");
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [recentItems, setRecentItems] = useState<RecentLearningItem[]>([]);

  useEffect(() => {
    const loadUser = () => {
      try {
        const raw = window.localStorage.getItem("roleloop_user");
        setUser(raw ? (JSON.parse(raw) as User) : null);
      } catch {
        setUser(null);
      }
      setRecentItems(readRecentLearning());
    };
    const loadRecent = () => setRecentItems(readRecentLearning());
    loadUser();
    window.addEventListener(SESSION_AUTH_EVENT, loadUser);
    window.addEventListener(RECENT_LEARNING_UPDATED_EVENT, loadRecent);
    window.addEventListener("storage", loadUser);
    return () => {
      window.removeEventListener(SESSION_AUTH_EVENT, loadUser);
      window.removeEventListener(RECENT_LEARNING_UPDATED_EVENT, loadRecent);
      window.removeEventListener("storage", loadUser);
    };
  }, []);

  const planStatus = useMemo(() => (user ? getUserPlanStatus(user) : null), [user]);
  const isProLocked = Boolean(planStatus && !planStatus.hasProAccess);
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
    return shortcuts.filter((item) => {
      if (category !== "all" && item.category !== category) return false;
      return true;
    });
  }, [shortcuts, category]);

  function handleNavigate(id: string) {
    setPendingId(id);
    triggerScreenLoad();
    window.setTimeout(() => setPendingId(null), 1100);
  }

  function handleRemoveRecent(id: string) {
    setRecentItems(removeRecentLearningItem(id));
  }

  return (
    <div className="mx-auto w-full max-w-[1320px] px-3 sm:px-5 lg:px-6 pb-4 sm:pb-6 pt-1 sm:pt-2 space-y-4 min-w-0">
      <h1 className="sr-only">RoleLoop Home Shortcuts</h1>

      {/* Sticky Category Filter Bar */}
      <div
        role="region"
        aria-label="Filter home shortcuts"
        className="sticky top-[calc(56px+env(safe-area-inset-top,0px))] z-20 -mx-3 sm:-mx-5 lg:-mx-6 px-3 sm:px-5 lg:px-6 py-2.5 bg-[var(--paper)]/92 backdrop-blur-md border-b border-[var(--line-soft)] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 min-w-0"
      >
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5 min-w-0">
          {CATEGORY_META.map((cat) => {
            const Icon = cat.icon;
            const active = category === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setCategory(cat.id)}
                aria-pressed={active}
                className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-xs font-extrabold whitespace-nowrap shrink-0 cursor-pointer transition-[background-color,border-color,color,transform] duration-150 ease-out active:scale-[0.97] motion-reduce:transition-none ${
                  active
                    ? cat.activeClass
                    : `bg-[var(--surface)] border-[var(--line-mid)] text-[var(--ink-2)] ${cat.inactiveHoverClass}`
                }`}
              >
                <Icon
                  className={`h-4 w-4 shrink-0 ${
                    active ? "text-white" : cat.accentText
                  }`}
                />
                <span>{cat.label}</span>
                {cat.stepNum && (
                  <span
                    className={`font-mono text-[10px] font-bold tabular-nums ${
                      active ? "text-white/85" : "text-[var(--ink-3)]"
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

      {/* Interactive Recent Activity — shown ONLY when student has real activity */}
      {recentItems.length > 0 && (
        <section
          aria-label="Recent activity"
          className="rounded-2xl border border-[var(--line-mid)] bg-[var(--surface)] p-3.5 sm:p-4 space-y-3 shadow-[var(--sh-sm)] min-w-0"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <span className="inline-flex h-2 w-2 rounded-full bg-emerald-500 shrink-0" aria-hidden="true" />
              <h2 className="text-[12.5px] font-extrabold uppercase tracking-wider text-[var(--ink)] truncate">
                Recent Activity
              </h2>
              <span className="rounded-full bg-[var(--paper-2)] px-2 py-0.5 font-mono text-[10px] font-extrabold text-[var(--ink-2)] tabular-nums shrink-0">
                {recentItems.length}
              </span>
            </div>
            <span className="hidden sm:inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--ink-3)] shrink-0">
              <Clock className="h-3.5 w-3.5" />
              Pick up right where you stopped
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-2.5">
            {recentItems.map((item) => {
              const style = RECENT_KIND_STYLE[item.kind] ?? RECENT_KIND_STYLE.visual_track;
              const KindIcon = style.icon;
              const isPending = pendingId === `recent-${item.id}`;
              return (
                <div
                  key={item.id}
                  className={`group relative flex flex-col justify-between gap-2.5 rounded-xl border border-[var(--line-mid)] bg-[var(--paper)] p-3 transition-[border-color,box-shadow,transform] duration-150 ease-out hover:shadow-[var(--sh-sm)] active:scale-[0.985] motion-reduce:transition-none min-w-0 ${style.hoverBorder}`}
                >
                  <button
                    type="button"
                    onClick={() => handleRemoveRecent(item.id)}
                    aria-label={`Remove ${item.title} from recent activity`}
                    title="Dismiss"
                    className="absolute top-2 right-2 z-10 inline-flex h-6 w-6 items-center justify-center rounded-md text-[var(--ink-3)] hover:bg-[var(--surface-2)] hover:text-[var(--ink)] cursor-pointer transition-colors"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>

                  <Link
                    href={item.href}
                    onClick={() => handleNavigate(`recent-${item.id}`)}
                    className="flex flex-col gap-2 no-underline min-w-0 pr-5 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] rounded-lg"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className={`inline-flex h-8 w-8 items-center justify-center rounded-lg shrink-0 ${style.badgeClass}`}
                      >
                        {isPending ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <KindIcon className="h-4 w-4" />
                        )}
                      </span>
                      <div className="min-w-0">
                        <p className="text-[12px] font-extrabold text-[var(--ink)] truncate">
                          {item.title}
                        </p>
                        <p className="text-[10.5px] font-semibold text-[var(--ink-3)] truncate">
                          {formatRelativeResumeTime(item.updatedAt)} · {item.progressLabel}
                        </p>
                      </div>
                    </div>

                    <div className="space-y-1">
                      <div className="h-1.5 w-full rounded-full bg-[var(--surface-2)] overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-[width] duration-300 ease-out motion-reduce:transition-none ${style.barClass}`}
                          style={{ width: `${Math.max(item.percent > 0 ? 6 : 0, item.percent)}%` }}
                        />
                      </div>
                      <div className="flex items-center justify-between text-[10.5px]">
                        <span className="inline-flex items-center gap-1 font-bold text-[var(--ink-2)]">
                          <span className={`h-1.5 w-1.5 rounded-full ${style.dotClass}`} aria-hidden="true" />
                          {style.label}
                        </span>
                        <span className="font-mono font-extrabold text-[var(--ink)] tabular-nums">
                          {item.percent}%
                        </span>
                      </div>
                    </div>
                  </Link>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Visual Shortcuts Grid */}
      <section aria-label="Quick launch visual shortcuts" className="space-y-3 min-w-0">
        <div className="grid grid-cols-1 min-[440px]:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
          {filteredShortcuts.map((item) => {
            const isPending = pendingId === item.id;
            const catStyle = CATEGORY_META.find((c) => c.id === item.category);
            return (
              <Link
                key={item.id}
                href={item.href}
                onClick={() => handleNavigate(item.id)}
                className={`group relative flex flex-col justify-between gap-3 rounded-2xl border border-[var(--line-mid)] bg-[var(--surface)] p-3.5 no-underline shadow-[var(--sh-sm)] hover:shadow-[var(--sh)] transition-[border-color,box-shadow,transform] duration-150 ease-out active:scale-[0.985] motion-reduce:transition-none min-w-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] ${
                  catStyle?.cardHoverBorder ?? "hover:border-[#4F46E5]/55"
                }`}
              >
                <div className="flex items-start justify-between gap-2.5">
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="inline-flex h-[52px] w-[52px] items-center justify-center rounded-xl border border-[var(--line-soft)] bg-[var(--paper)] shrink-0 transition-transform duration-150 ease-out group-hover:scale-105 motion-reduce:transition-none">
                      {isPending ? (
                        <Loader2 className="h-6 w-6 animate-spin text-[#4F46E5]" />
                      ) : (
                        <RoleLoopIsoIcon name={item.isoIcon} size={36} />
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
                            : `${catStyle?.accentBg ?? "bg-[#4F46E5]/10"} ${catStyle?.accentText ?? "text-[#4F46E5] dark:text-[#A5B4FC]"}`
                        }`}
                      >
                        {item.proOnly && <Lock className="h-2.5 w-2.5" />}
                        {item.badge}
                      </span>
                    )}
                  </div>
                  <span
                    className={`inline-flex items-center gap-1 text-[11px] font-extrabold group-hover:translate-x-0.5 transition-transform duration-150 motion-reduce:transition-none ${
                      catStyle?.accentText ?? "text-[#4F46E5] dark:text-[#A5B4FC]"
                    }`}
                  >
                    Open
                    <ArrowRight className="h-3.5 w-3.5" />
                  </span>
                </div>
              </Link>
            );
          })}
        </div>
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
