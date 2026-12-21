"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Clock,
  Loader2,
  Lock,
  X,
} from "lucide-react";
import { WobliIcon, type WobliIconName } from "../roleloop/WobliIcon";
import { getUserPlanStatus } from "../../domain/plans";
import type { User } from "../../domain/types";
import { TOTAL_VISUAL_LESSONS } from "../../domain/visual-syllabus/catalog";
import {
  formatRelativeResumeTime,
  readRecentLearning,
  RECENT_LEARNING_UPDATED_EVENT,
  removeRecentLearningItem,
  type RecentLearningItem,
} from "../../lib/recent-learning";
import { useScreenTransition } from "../roleloop/ScreenLoader";
import { SESSION_AUTH_EVENT } from "../roleloop/SessionGuard";

type HubCategory = "all" | "learn" | "ai_suite" | "practice" | "hired";

interface HubShortcut {
  id: string;
  title: string;
  category: Exclude<HubCategory, "all">;
  href: string;
  wobliIcon: WobliIconName;
  purpose: string;
  meta: string;
  locked?: boolean;
}

const CATEGORY_TABS: Array<{ id: HubCategory; label: string }> = [
  { id: "all", label: "All" },
  { id: "learn", label: "Learn" },
  { id: "ai_suite", label: "AI Suite" },
  { id: "practice", label: "Practice" },
  { id: "hired", label: "Get Hired" },
];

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
        id: "visual-hub",
        title: "Visual Learning Hub",
        category: "learn",
        href: "/learn",
        wobliIcon: "visual_hub",
        purpose: "Animated lessons for SQL, Java DSA, Python, React & System Design.",
        meta: `${TOTAL_VISUAL_LESSONS} lessons`,
      },
      {
        id: "ai-academy",
        title: "AI & Agentic AI",
        category: "learn",
        href: "/ai-academy",
        wobliIcon: "ai_academy",
        purpose: "LLMs, ML math, RAG, fine-tuning, evals & live browser labs.",
        meta: "176 lessons",
      },
      {
        id: "playground",
        title: "Coding Playground",
        category: "learn",
        href: "/playground",
        wobliIcon: "playground",
        purpose: "Run Java, Python, SQL, JS/TS & HTML/CSS live in browser.",
        meta: "5 IDEs",
      },
      {
        id: "ai-studio",
        title: "AI Studio",
        category: "ai_suite",
        href: "/ai-studio",
        wobliIcon: "ai_studio",
        purpose: "Architecture blueprints, SQL DDL, APIs & starter code on your key.",
        meta: "BYOK",
      },
      {
        id: "workflows",
        title: "AI Workflows",
        category: "ai_suite",
        href: isProLocked ? "/pricing?upgrade=pro" : "/workflows",
        wobliIcon: "workflows",
        purpose: "Visual node builder for AI agents, approvals & automated evals.",
        meta: isProLocked ? "Pro" : "Builder",
        locked: isProLocked,
      },
      {
        id: "agent-guide",
        title: "Agent Guide",
        category: "ai_suite",
        href: "/agent-guide",
        wobliIcon: "agent_guide",
        purpose: "Step-by-step guide to building RAG, MCP & tool-calling agents.",
        meta: "Guide",
      },
      {
        id: "my-work",
        title: "My Work",
        category: "practice",
        href: "/workspace",
        wobliIcon: "my_work",
        purpose: "Daily engineering tickets, code verification & sprint standups.",
        meta: "14 roles",
      },
      {
        id: "challenges",
        title: "Coding Arena",
        category: "practice",
        href: "/challenges",
        wobliIcon: "coding_arena",
        purpose: "Interview problems in Python, Java & SQL with live test judge.",
        meta: "360 problems",
      },
      {
        id: "my-projects",
        title: "My Projects",
        category: "practice",
        href: "/workspace?tab=roadmap",
        wobliIcon: "projects",
        purpose: "Pick from beginner foundations to AI capstone builds.",
        meta: "125 projects",
      },
      {
        id: "my-team",
        title: "My Team",
        category: "practice",
        href: isProLocked ? "/pricing?upgrade=pro" : "/flow",
        wobliIcon: "team",
        purpose: "See how BA, Dev, QA, Security & DevOps hand off tickets.",
        meta: isProLocked ? "Pro" : "Sprint flow",
        locked: isProLocked,
      },
      {
        id: "work-tools",
        title: "Work Tools",
        category: "practice",
        href: isProLocked ? "/pricing?upgrade=pro" : "/tools",
        wobliIcon: "work_tools",
        purpose: "API Sandbox, DB Studio, PR Gate, Sprint Board & Bug Monitor.",
        meta: isProLocked ? "Pro" : "7 tools",
        locked: isProLocked,
      },
      {
        id: "qualifier",
        title: "Qualifier Test",
        category: "hired",
        href: isProLocked ? "/pricing?upgrade=pro" : "/qualifier",
        wobliIcon: "qualifier",
        purpose: "Timed placement aptitude and coding mock assessments.",
        meta: isProLocked ? "Pro" : "10 mocks",
        locked: isProLocked,
      },
      {
        id: "interviews",
        title: "Interview Prep",
        category: "hired",
        href: "/interviews",
        wobliIcon: "interviews",
        purpose: "Role-specific Tech, System Design, Managerial & HR practice.",
        meta: "4 rounds",
      },
      {
        id: "portfolio",
        title: "My Portfolio",
        category: "hired",
        href: isProLocked ? "/portfolio/priya_strict" : `/portfolio/${portfolioSlug}`,
        wobliIcon: "portfolio",
        purpose: "Shareable proof-of-work profile & 1-page ATS resume builder.",
        meta: isProLocked ? "Preview" : "Live",
      },
    ],
    [isProLocked, portfolioSlug]
  );

  const filteredShortcuts = useMemo(
    () =>
      category === "all"
        ? shortcuts
        : shortcuts.filter((item) => item.category === category),
    [shortcuts, category]
  );

  const upNext = recentItems[0] ?? null;
  const secondaryRecent = recentItems.slice(1, 5);

  function handleNavigate(id: string) {
    setPendingId(id);
    triggerScreenLoad();
    window.setTimeout(() => setPendingId(null), 900);
  }

  function handleRemoveRecent(id: string) {
    setRecentItems(removeRecentLearningItem(id));
  }

  return (
    <div className="mx-auto w-full max-w-[1160px] space-y-6 min-w-0">
      <h1 className="sr-only">RoleLoop Home Shortcuts</h1>

      {/* 1. Primary "Continue Where You Left Off" / Up Next Card (1 clear primary CTA + Wobli centerpiece) */}
      <section
        aria-label="Continue where you left off"
        className="rounded-2xl border border-[var(--line-soft)] bg-[var(--surface)] p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 min-w-0"
      >
        <div className="flex items-center gap-4 min-w-0 flex-1">
          <div className="hidden min-[440px]:flex shrink-0 items-center justify-center rounded-2xl bg-[var(--paper)] border border-[var(--line-soft)] p-1.5">
            <WobliIcon
              name={upNext?.kind === "ai_academy" ? "ai_academy" : upNext?.kind === "workspace_project" ? "my_work" : upNext?.kind === "coding_arena" ? "coding_arena" : upNext?.kind === "qualifier" ? "qualifier" : upNext?.kind === "interviews" ? "interviews" : "visual_hub"}
              size={58}
              loop={true}
            />
          </div>
          <div className="space-y-1.5 min-w-0 flex-1">
            <p className="font-mono text-[11px] font-bold uppercase tracking-wider text-[var(--ink-3)]">
              {upNext ? "Continue where you left off" : "Up next"}
            </p>
            <h2 className="text-lg sm:text-xl font-bold tracking-tight text-[var(--ink)] truncate">
              {upNext ? upNext.title : "Start Visual SQL Track"}
            </h2>
            <p className="text-sm text-[var(--ink-2)] truncate">
              {upNext
                ? `${upNext.progressLabel} · ${formatRelativeResumeTime(upNext.updatedAt)}`
                : "57 free interactive lessons — master databases visually from zero."}
            </p>
            {upNext && (
              <div className="pt-1.5 flex items-center gap-3 max-w-sm">
                <div className="h-1.5 flex-1 rounded-full bg-[var(--paper-2)] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[var(--accent)]"
                    style={{ width: `${Math.max(upNext.percent > 0 ? 4 : 0, upNext.percent)}%` }}
                  />
                </div>
                <span className="font-mono text-xs font-semibold text-[var(--ink-2)] tabular-nums shrink-0">
                  {upNext.percent}%
                </span>
              </div>
            )}
          </div>
        </div>

        <Link
          href={upNext ? upNext.href : "/learn?track=sql"}
          onClick={() => handleNavigate("up-next")}
          className="btn btn-primary press shrink-0 !h-11 !px-5 text-sm font-bold no-underline self-start sm:self-center"
        >
          {pendingId === "up-next" ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : null}
          <span>{upNext ? "Continue" : "Start learning"}</span>
          <ArrowRight className="h-4 w-4" />
        </Link>
      </section>

      {/* Optional compact Recent Activity rows — shown only when user has >= 2 real items */}
      {secondaryRecent.length > 0 && (
        <section aria-label="Recent activity" className="space-y-2.5 min-w-0">
          <div className="flex items-center justify-between gap-2 px-0.5">
            <h2 className="text-xs font-bold uppercase tracking-wider text-[var(--ink-3)] flex items-center gap-1.5">
              <Clock className="h-3.5 w-3.5" />
              Recent activity
            </h2>
            <span className="font-mono text-[11px] text-[var(--ink-3)] tabular-nums">
              {secondaryRecent.length} saved
            </span>
          </div>
          <div className="divide-y divide-[var(--line-soft)] rounded-xl border border-[var(--line-soft)] bg-[var(--surface)] overflow-hidden">
            {secondaryRecent.map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-[var(--paper)] transition-colors min-w-0"
              >
                <Link
                  href={item.href}
                  onClick={() => handleNavigate(`recent-${item.id}`)}
                  className="flex items-center justify-between gap-3 flex-1 min-w-0 no-underline"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[var(--ink)] truncate">
                      {item.title}
                    </p>
                    <p className="text-xs text-[var(--ink-3)] truncate">
                      {item.progressLabel} · {formatRelativeResumeTime(item.updatedAt)}
                    </p>
                  </div>
                  <span className="font-mono text-xs font-semibold text-[var(--ink-2)] tabular-nums shrink-0">
                    {item.percent}%
                  </span>
                </Link>
                <button
                  type="button"
                  onClick={() => handleRemoveRecent(item.id)}
                  aria-label={`Remove ${item.title} from recent activity`}
                  title="Dismiss"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[var(--ink-3)] hover:bg-[var(--paper-2)] hover:text-[var(--ink)] cursor-pointer shrink-0 transition-colors"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* 2. Calm Shortcut Grid with minimal segmented filter */}
      <section aria-label="Quick launch visual shortcuts" className="space-y-4 min-w-0">
        <div
          role="region"
          aria-label="Filter home shortcuts"
          className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--line-soft)] pb-3 min-w-0"
        >
          <div
            role="tablist"
            aria-label="Shortcut categories"
            className="flex items-center gap-1 overflow-x-auto no-scrollbar min-w-0"
          >
            {CATEGORY_TABS.map((tab) => {
              const active = category === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setCategory(tab.id)}
                  className={`min-h-[36px] rounded-lg px-3 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                    active
                      ? "bg-[var(--ink)] text-[var(--surface)]"
                      : "text-[var(--ink-2)] hover:text-[var(--ink)] hover:bg-[var(--paper-2)]"
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
          <span className="font-mono text-xs text-[var(--ink-3)] tabular-nums shrink-0">
            {filteredShortcuts.length} {filteredShortcuts.length === 1 ? "tool" : "tools"}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
          {filteredShortcuts.map((item) => {
            const isPending = pendingId === item.id;
            return (
              <Link
                key={item.id}
                href={item.href}
                onClick={() => handleNavigate(item.id)}
                className="group flex flex-col justify-between gap-3 rounded-xl border border-[var(--line-soft)] bg-[var(--surface)] p-5 no-underline hover:border-[var(--line-mid)] transition-colors duration-150 min-w-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
              >
                <div className="flex items-start justify-between gap-3 min-w-0">
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="inline-flex h-12 w-12 items-center justify-center rounded-xl bg-[var(--paper)] border border-[var(--line-soft)] shrink-0">
                      {isPending ? (
                        <Loader2 className="h-5 w-5 animate-spin text-[var(--accent)]" />
                      ) : (
                        <WobliIcon
                          name={item.wobliIcon}
                          size={44}
                          loop={false}
                          replayOnHover={true}
                        />
                      )}
                    </span>
                    <h3 className="text-sm font-bold text-[var(--ink)] truncate">
                      {item.title}
                    </h3>
                  </div>

                  <span className="inline-flex items-center gap-1 font-mono text-[11px] font-medium text-[var(--ink-3)] tabular-nums shrink-0 whitespace-nowrap pt-0.5">
                    {item.locked && <Lock className="h-3 w-3" />}
                    {item.meta}
                  </span>
                </div>

                <p className="text-[13px] leading-relaxed text-[var(--ink-2)] line-clamp-2">
                  {item.purpose}
                </p>
              </Link>
            );
          })}
        </div>
      </section>
    </div>
  );
}
