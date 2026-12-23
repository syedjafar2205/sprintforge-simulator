"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  Clock,
  Loader2,
  Lock,
  X,
} from "lucide-react";
import { AppIconTile, type AppIconName } from "../roleloop/AppIconTile";
import { getUserPlanStatus } from "../../domain/plans";
import type { User } from "../../domain/types";
import { TOTAL_VISUAL_LESSONS } from "../../domain/visual-syllabus/catalog";
import {
  formatRelativeResumeTime,
  hasRealLearningProgress,
  mergeAndStoreServerRecentLearning,
  readRecentLearning,
  RECENT_LEARNING_UPDATED_EVENT,
  removeRecentLearningItem,
  type RecentLearningItem,
} from "../../lib/recent-learning";
import { useScreenTransition } from "../roleloop/ScreenLoader";
import { SESSION_AUTH_EVENT } from "../roleloop/SessionGuard";
import {
  buildYearPhases,
  formatStudyYearLabel,
  getActiveDailyFocus,
  getRoadmapTrack,
  inferStudyProfile,
  readLocalStudyProfile,
  saveLocalStudyProfile,
  STUDY_PROFILE_UPDATED_EVENT,
  type StudyProfile,
} from "../../domain/year-roadmaps";

type HubCategory = "all" | "learn" | "ai_suite" | "practice" | "hired";

interface HubShortcut {
  id: string;
  title: string;
  category: Exclude<HubCategory, "all">;
  href: string;
  icon: AppIconName;
  purpose: string;
  meta: string;
  badgeTone: string;
  hoverBorder: string;
  locked?: boolean;
}

const CATEGORY_TABS: Array<{
  id: HubCategory;
  label: string;
  icon: AppIconName;
  activeClass: string;
}> = [
  {
    id: "all",
    label: "All",
    icon: "cat_all",
    activeClass: "border-[var(--ink)] bg-[var(--ink)]/8 text-[var(--ink)] font-bold",
  },
  {
    id: "learn",
    label: "Learn",
    icon: "cat_learn",
    activeClass: "border-[#0284C7]/50 bg-[#0284C7]/10 text-[#0369A1] dark:text-[#7DD3FC] font-bold",
  },
  {
    id: "ai_suite",
    label: "AI Suite",
    icon: "cat_ai_suite",
    activeClass: "border-[#7C3AED]/50 bg-[#7C3AED]/10 text-[#6D28D9] dark:text-[#C4B5FD] font-bold",
  },
  {
    id: "practice",
    label: "Practice",
    icon: "cat_practice",
    activeClass: "border-[#059669]/50 bg-[#059669]/10 text-[#047857] dark:text-[#6EE7B7] font-bold",
  },
  {
    id: "hired",
    label: "Get Hired",
    icon: "cat_hired",
    activeClass: "border-[#D97706]/50 bg-[#D97706]/10 text-[#B45309] dark:text-[#FCD34D] font-bold",
  },
];

function resolveRecentIcon(kind: RecentLearningItem["kind"]): AppIconName {
  switch (kind) {
    case "ai_academy":
      return "ai_academy";
    case "workspace_project":
      return "my_work";
    case "bug_drill":
      return "bug_monitor";
    case "coding_arena":
      return "coding_arena";
    case "qualifier":
      return "qualifier";
    case "interviews":
      return "interviews";
    default:
      return "visual_hub";
  }
}

export function InteractiveHomeHub() {
  const { triggerScreenLoad } = useScreenTransition();
  const [user, setUser] = useState<User | null>(null);
  const [category, setCategory] = useState<HubCategory>("all");
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [recentItems, setRecentItems] = useState<RecentLearningItem[]>([]);
  const [planOpen, setPlanOpen] = useState(false);
  const [roadmapOpen, setRoadmapOpen] = useState(false);
  const [studyProfile, setStudyProfile] = useState<StudyProfile | null>(null);
  const [todayCounts, setTodayCounts] = useState({ learn: false, code: false, quiz: false });

  useEffect(() => {
    const loadUser = () => {
      try {
        const raw = window.localStorage.getItem("roleloop_user");
        const parsedUser = raw ? (JSON.parse(raw) as User) : null;
        setUser(parsedUser);
        if (parsedUser?.id) {
          const lp = readLocalStudyProfile(parsedUser.id);
          if (lp?.studyProgram || lp?.studyYear || lp?.roadmapTrackId) {
            setStudyProfile(
              inferStudyProfile({
                studyProgram: lp.studyProgram,
                studyYear: lp.studyYear,
                roadmapTrackId: lp.roadmapTrackId,
                graduationYear: parsedUser.graduationYear,
              })
            );
          } else {
            setStudyProfile(inferStudyProfile({ graduationYear: parsedUser.graduationYear }));
          }
        }
      } catch {
        setUser(null);
      }
      setRecentItems(readRecentLearning().filter(hasRealLearningProgress));
    };
    const loadRecent = () => setRecentItems(readRecentLearning().filter(hasRealLearningProgress));
    const syncFromServer = () => {
      try {
        if (!window.localStorage.getItem("roleloop_user")) return;
      } catch {
        return;
      }
      void fetch("/api/tools/state", { cache: "no-store" })
        .then((res) => (res.ok ? res.json() : null))
        .then(
          (
            data: {
              workspace?: {
                recentLearning?: unknown[];
                interviewBankAttempts?: Record<string, { updatedAt?: string }>;
                qualifierAttempts?: Record<string, { completedAt?: string }>;
                oaResults?: Array<{ passedAt?: string }>;
                studyProgram?: string;
                studyYear?: number;
                roadmapTrackId?: string;
              };
            } | null
          ) => {
            const ws = data?.workspace;
            if (ws?.studyProgram || ws?.studyYear || ws?.roadmapTrackId) {
              let localUserGrad: number | undefined;
              let uid = "";
              try {
                const rawU = window.localStorage.getItem("roleloop_user");
                const u = rawU ? (JSON.parse(rawU) as User) : null;
                localUserGrad = u?.graduationYear;
                uid = u?.id ?? "";
              } catch {
                // ignore
              }
              const nextProfile = inferStudyProfile({
                studyProgram: ws.studyProgram,
                studyYear: ws.studyYear,
                roadmapTrackId: ws.roadmapTrackId,
                graduationYear: localUserGrad,
              });
              setStudyProfile(nextProfile);
              if (uid) saveLocalStudyProfile(uid, nextProfile);
            }
            if (Array.isArray(ws?.recentLearning)) {
              const merged = mergeAndStoreServerRecentLearning(ws.recentLearning);
              setRecentItems(merged.filter(hasRealLearningProgress));
            }
            const todayKey = new Date().toISOString().slice(0, 10);
            const isToday = (val?: string | number) => {
              if (!val) return false;
              const d = typeof val === "number" ? new Date(val) : new Date(val);
              return Number.isFinite(d.getTime()) && d.toISOString().slice(0, 10) === todayKey;
            };
            const learnDone = Array.isArray(ws?.recentLearning)
              ? ws.recentLearning.some((r) => {
                  const item = r as { kind?: string; updatedAt?: number; quizAttempted?: boolean };
                  return (
                    (item.kind === "visual_track" || item.kind === "ai_academy") &&
                    item.quizAttempted &&
                    isToday(item.updatedAt)
                  );
                })
              : false;
            const codeDone =
              Object.values(ws?.interviewBankAttempts ?? {}).some((a) => isToday(a?.updatedAt)) ||
              (ws?.oaResults ?? []).some((r) => isToday(r?.passedAt));
            const quizDone = Object.values(ws?.qualifierAttempts ?? {}).some((a) =>
              isToday(a?.completedAt)
            );
            setTodayCounts({ learn: learnDone, code: codeDone, quiz: quizDone });
          }
        )
        .catch(() => {
          // keep local state if offline
        });
    };
    const onVisibility = () => {
      if (document.visibilityState === "visible") {
        loadRecent();
        syncFromServer();
      }
    };
    loadUser();
    syncFromServer();
    const onProfileUpdate = (e: Event) => {
      const detail = (e as CustomEvent<StudyProfile>).detail;
      if (detail?.studyProgram && detail?.studyYear && detail?.roadmapTrackId) {
        setStudyProfile(detail);
      }
    };
    window.addEventListener(SESSION_AUTH_EVENT, loadUser);
    window.addEventListener(RECENT_LEARNING_UPDATED_EVENT, loadRecent);
    window.addEventListener(STUDY_PROFILE_UPDATED_EVENT, onProfileUpdate);
    window.addEventListener("storage", loadUser);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.removeEventListener(SESSION_AUTH_EVENT, loadUser);
      window.removeEventListener(RECENT_LEARNING_UPDATED_EVENT, loadRecent);
      window.removeEventListener(STUDY_PROFILE_UPDATED_EVENT, onProfileUpdate);
      window.removeEventListener("storage", loadUser);
      document.removeEventListener("visibilitychange", onVisibility);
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
        icon: "visual_hub",
        purpose: "Animated lessons for SQL, Java DSA, Python, React & System Design.",
        meta: `${TOTAL_VISUAL_LESSONS} lessons`,
        badgeTone: "bg-[#0284C7]/10 text-[#0369A1] dark:text-[#7DD3FC] border-[#0284C7]/25",
        hoverBorder: "hover:border-[#0284C7]/45",
      },
      {
        id: "ai-academy",
        title: "AI & Agentic AI",
        category: "learn",
        href: "/ai-academy",
        icon: "ai_academy",
        purpose: "LLMs, ML math, RAG, fine-tuning, evals & live browser labs.",
        meta: "176 lessons",
        badgeTone: "bg-[#7C3AED]/10 text-[#6D28D9] dark:text-[#C4B5FD] border-[#7C3AED]/25",
        hoverBorder: "hover:border-[#7C3AED]/45",
      },
      {
        id: "playground",
        title: "Coding Playground",
        category: "learn",
        href: "/playground",
        icon: "playground",
        purpose: "Run Java, Python, SQL, JS/TS & HTML/CSS live in browser.",
        meta: "5 IDEs",
        badgeTone: "bg-[#0F766E]/10 text-[#0F766E] dark:text-[#5EEAD4] border-[#0F766E]/25",
        hoverBorder: "hover:border-[#0F766E]/45",
      },
      {
        id: "ai-studio",
        title: "AI Studio",
        category: "ai_suite",
        href: "/ai-studio",
        icon: "ai_studio",
        purpose: "Architecture blueprints, SQL DDL, APIs & starter code on your key.",
        meta: "BYOK",
        badgeTone: "bg-[#6D28D9]/10 text-[#6D28D9] dark:text-[#C4B5FD] border-[#6D28D9]/25",
        hoverBorder: "hover:border-[#6D28D9]/45",
      },
      {
        id: "workflows",
        title: "AI Workflows",
        category: "ai_suite",
        href: isProLocked ? "/pricing?upgrade=pro" : "/workflows",
        icon: "workflows",
        purpose: "Visual node builder for AI agents, approvals & automated evals.",
        meta: isProLocked ? "Pro" : "Builder",
        badgeTone: "bg-[#9333EA]/10 text-[#7E22CE] dark:text-[#D8B4FE] border-[#9333EA]/25",
        hoverBorder: "hover:border-[#9333EA]/45",
        locked: isProLocked,
      },
      {
        id: "agent-guide",
        title: "Agent Guide",
        category: "ai_suite",
        href: "/agent-guide",
        icon: "agent_guide",
        purpose: "Step-by-step guide to building RAG, MCP & tool-calling agents.",
        meta: "Guide",
        badgeTone: "bg-[#2563EB]/10 text-[#1D4ED8] dark:text-[#93C5FD] border-[#2563EB]/25",
        hoverBorder: "hover:border-[#2563EB]/45",
      },
      {
        id: "my-work",
        title: "My Work",
        category: "practice",
        href: "/workspace",
        icon: "my_work",
        purpose: "Daily engineering tickets, code verification & sprint standups.",
        meta: "14 roles",
        badgeTone: "bg-[#059669]/10 text-[#047857] dark:text-[#6EE7B7] border-[#059669]/25",
        hoverBorder: "hover:border-[#059669]/45",
      },
      {
        id: "challenges",
        title: "Coding Arena",
        category: "practice",
        href: "/challenges",
        icon: "coding_arena",
        purpose: "Interview problems in Python, Java & SQL with live test judge.",
        meta: "360 problems",
        badgeTone: "bg-[#D97706]/10 text-[#B45309] dark:text-[#FCD34D] border-[#D97706]/25",
        hoverBorder: "hover:border-[#D97706]/45",
      },
      {
        id: "my-projects",
        title: "My Projects",
        category: "practice",
        href: "/workspace?tab=roadmap",
        icon: "projects",
        purpose: "Pick from beginner foundations to AI capstone builds.",
        meta: "125 projects",
        badgeTone: "bg-[#EA580C]/10 text-[#C2410C] dark:text-[#FDBA74] border-[#EA580C]/25",
        hoverBorder: "hover:border-[#EA580C]/45",
      },
      {
        id: "my-team",
        title: "My Team",
        category: "practice",
        href: isProLocked ? "/pricing?upgrade=pro" : "/flow",
        icon: "team",
        purpose: "See how BA, Dev, QA, Security & DevOps hand off tickets.",
        meta: isProLocked ? "Pro" : "Sprint flow",
        badgeTone: "bg-[#0EA5E9]/10 text-[#0369A1] dark:text-[#7DD3FC] border-[#0EA5E9]/25",
        hoverBorder: "hover:border-[#0EA5E9]/45",
        locked: isProLocked,
      },
      {
        id: "work-tools",
        title: "Work Tools",
        category: "practice",
        href: isProLocked ? "/pricing?upgrade=pro" : "/tools",
        icon: "work_tools",
        purpose: "API Sandbox, DB Studio, PR Gate, Sprint Board & Bug Monitor.",
        meta: isProLocked ? "Pro" : "7 tools",
        badgeTone: "bg-[#475569]/12 text-[#334155] dark:text-[#CBD5E1] border-[#475569]/25",
        hoverBorder: "hover:border-[#475569]/45",
        locked: isProLocked,
      },
      {
        id: "qualifier",
        title: "Qualifier Test",
        category: "hired",
        href: isProLocked ? "/pricing?upgrade=pro" : "/qualifier",
        icon: "qualifier",
        purpose: "Timed placement aptitude and coding mock assessments.",
        meta: isProLocked ? "Pro" : "10 mocks",
        badgeTone: "bg-[#0D9488]/10 text-[#0F766E] dark:text-[#5EEAD4] border-[#0D9488]/25",
        hoverBorder: "hover:border-[#0D9488]/45",
        locked: isProLocked,
      },
      {
        id: "interviews",
        title: "Interview Prep",
        category: "hired",
        href: "/interviews",
        icon: "interviews",
        purpose: "Role-specific Tech, System Design, Managerial & HR practice.",
        meta: "4 rounds",
        badgeTone: "bg-[#E11D48]/10 text-[#BE123C] dark:text-[#FDA4AF] border-[#E11D48]/25",
        hoverBorder: "hover:border-[#E11D48]/45",
      },
      {
        id: "portfolio",
        title: "My Portfolio",
        category: "hired",
        href: isProLocked ? "/portfolio/priya_strict" : `/portfolio/${portfolioSlug}`,
        icon: "portfolio",
        purpose: "Shareable proof-of-work profile & 1-page ATS resume builder.",
        meta: isProLocked ? "Preview" : "Live",
        badgeTone: "bg-[#4338CA]/10 text-[#4338CA] dark:text-[#A5B4FC] border-[#4338CA]/25",
        hoverBorder: "hover:border-[#4338CA]/45",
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
  const secondaryRecent = recentItems.slice(1, 3);
  const firstName = (user?.name || "").trim().split(/\s+/)[0] || "";

  function handleNavigate(id: string) {
    setPendingId(id);
    triggerScreenLoad();
    window.setTimeout(() => setPendingId(null), 900);
  }

  function handleRemoveRecent(id: string) {
    setRecentItems(removeRecentLearningItem(id));
  }

  return (
    <div className="mx-auto w-full max-w-[1160px] space-y-6 pb-8 min-w-0">
      <h1 className="sr-only">RoleLoop Home Shortcuts</h1>

      {/* 1. Elevated Hero Card ("Continue Where You Left Off" or "Start Your First Lesson") */}
      <section
        aria-label="Continue where you left off"
        className="relative overflow-hidden rounded-2xl border border-[#4F46E5]/20 dark:border-[#6366F1]/30 bg-gradient-to-br from-[#EEF2FF] via-[var(--surface)] to-[#F5F3FF] dark:from-[#1B1D3B] dark:via-[#15172F] dark:to-[#201A3B] p-5 sm:p-6 shadow-[0_8px_28px_-14px_rgba(79,70,229,0.28)] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-5 min-w-0"
      >
        <div className="flex items-center gap-4 min-w-0 flex-1">
          <div className="hidden min-[440px]:flex shrink-0 items-center justify-center rounded-2xl bg-[var(--surface)]/80 border border-[var(--line-soft)] p-1.5 shadow-sm">
            <AppIconTile
              name={upNext ? resolveRecentIcon(upNext.kind) : "visual_hub"}
              size={52}
            />
          </div>
          <div className="space-y-1.5 min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center rounded-full bg-[#4F46E5]/12 dark:bg-[#818CF8]/20 border border-[#4F46E5]/20 px-2.5 py-0.5 font-mono text-[10.5px] font-bold uppercase tracking-wider text-[#4338CA] dark:text-[#C7D2FE]">
                {upNext
                  ? "Continue learning"
                  : firstName
                    ? `Welcome, ${firstName}`
                    : "Start here"}
              </span>
              {upNext && (
                <span className="font-mono text-[11px] font-semibold text-[var(--ink-3)] tabular-nums">
                  {formatRelativeResumeTime(upNext.updatedAt)}
                </span>
              )}
            </div>
            <h2 className="text-lg sm:text-[22px] font-extrabold tracking-[-0.02em] text-[var(--ink)] truncate">
              {upNext ? upNext.title : "Start Visual SQL Track"}
            </h2>
            <p className="text-sm text-[var(--ink-2)] leading-snug line-clamp-2 sm:line-clamp-none sm:truncate">
              {upNext
                ? `${upNext.progressLabel}${/^quiz\s+tried/i.test(upNext.progressLabel) ? "" : " completed"} · pick up right where you paused.`
                : "57 free interactive lessons — try or complete your first quiz to track progress here."}
            </p>
            {upNext && (
              <div className="pt-1.5 flex items-center gap-3 max-w-sm">
                <div className="h-2 flex-1 rounded-full bg-[#4F46E5]/12 dark:bg-white/10 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#4F46E5] to-[#7C3AED]"
                    style={{ width: `${Math.max(4, upNext.percent)}%` }}
                  />
                </div>
                <span className="font-mono text-xs font-extrabold text-[#4338CA] dark:text-[#C7D2FE] tabular-nums shrink-0">
                  {upNext.percent}%
                </span>
              </div>
            )}
          </div>
        </div>

        <Link
          href={upNext ? upNext.href : "/learn?track=sql"}
          onClick={() => handleNavigate("up-next")}
          className="btn btn-primary press shrink-0 !h-11 !px-5 !rounded-xl text-sm font-bold no-underline self-start sm:self-center shadow-[0_6px_16px_-6px_rgba(79,70,229,0.55)] active:scale-[0.97] transition-transform duration-150 ease-[cubic-bezier(0.23,1,0.32,1)]"
        >
          {pendingId === "up-next" ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : null}
          <span>{upNext ? "Continue" : "Start learning"}</span>
          <ArrowRight className="h-4 w-4" />
        </Link>
      </section>

      {/* 1b. Slim Collapsible Daily Plan Strip + Year Roadmap (0 extra clutter until clicked) */}
      {(() => {
        const activeProfile = studyProfile ?? inferStudyProfile({ graduationYear: user?.graduationYear });
        const focus = getActiveDailyFocus(activeProfile);
        const trackSpec = getRoadmapTrack(activeProfile.roadmapTrackId);
        const phases = buildYearPhases(activeProfile);
        const steps = [
          {
            id: "learn",
            label: focus.learn,
            href: focus.learnHref,
            done: todayCounts.learn,
          },
          {
            id: "code",
            label: focus.code,
            href: focus.codeHref,
            done: todayCounts.code,
          },
          {
            id: "quiz",
            label: focus.check,
            href: focus.checkHref,
            done: todayCounts.quiz,
          },
        ];
        const doneCount = steps.filter((s) => s.done).length;
        const nextStep = steps.find((s) => !s.done) ?? steps[0];
        return (
          <div className="rounded-xl border border-[var(--line-mid)] bg-[var(--surface)] shadow-[0_1px_4px_-2px_rgba(22,24,46,0.06)]">
            <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5">
              <button
                type="button"
                onClick={() => setPlanOpen((o) => !o)}
                aria-expanded={planOpen}
                className="flex min-w-0 flex-1 items-center gap-2.5 text-left text-xs font-bold text-[var(--ink)] cursor-pointer"
              >
                <span className="shrink-0 rounded-full border border-[var(--line-soft)] bg-[var(--paper-2)] px-2 py-0.5 font-mono text-[10.5px] font-bold text-[var(--accent)] tabular-nums">
                  Today {doneCount}/3
                </span>
                <span className="truncate text-[var(--ink-2)] font-semibold">
                  {doneCount === 3
                    ? "Daily goal complete — great momentum."
                    : `Next: ${nextStep.label}`}
                </span>
                <ChevronDown
                  className={`h-4 w-4 shrink-0 text-[var(--ink-3)] transition-transform duration-150 ${
                    planOpen ? "rotate-180" : ""
                  }`}
                />
              </button>
              <Link
                href="/profile"
                className="shrink-0 rounded-full border border-[var(--line-soft)] bg-[var(--paper-2)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--ink-2)] hover:border-[var(--accent)]/45 hover:text-[var(--accent)] no-underline transition-colors"
              >
                {formatStudyYearLabel(activeProfile.studyProgram, activeProfile.studyYear)} · {trackSpec.label}
              </Link>
            </div>
            {planOpen && (
              <div className="border-t border-[var(--line-soft)] divide-y divide-[var(--line-soft)]">
                {steps.map((s) => (
                  <Link
                    key={s.id}
                    href={s.href}
                    className="flex items-center justify-between gap-3 px-4 py-2.5 text-xs font-semibold text-[var(--ink)] hover:bg-[var(--paper-2)]/70 no-underline transition-colors"
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <CheckCircle2
                        className={`h-4 w-4 shrink-0 ${
                          s.done ? "text-[var(--success)]" : "text-[var(--ink-3)]/50"
                        }`}
                      />
                      <span className={s.done ? "line-through text-[var(--ink-3)]" : ""}>
                        {s.label}
                      </span>
                    </span>
                    <span className="shrink-0 font-mono text-[10.5px] font-bold text-[var(--accent)]">
                      {s.done ? "Done" : "Open →"}
                    </span>
                  </Link>
                ))}
                <div className="px-4 py-2 bg-[var(--paper-2)]/40">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => setRoadmapOpen((r) => !r)}
                      aria-expanded={roadmapOpen}
                      className="text-[11px] font-bold text-[var(--accent)] hover:underline cursor-pointer"
                    >
                      {roadmapOpen ? "Hide year roadmap" : `View ${trackSpec.label} roadmap →`}
                    </button>
                    <Link
                      href="/profile"
                      className="text-[11px] font-semibold text-[var(--ink-3)] hover:text-[var(--ink)] no-underline"
                    >
                      Change year / goal
                    </Link>
                  </div>
                  {roadmapOpen && (
                    <div className="mt-2.5 grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {phases.map((ph) => {
                        const isCurrent = ph.year === activeProfile.studyYear;
                        return (
                          <div
                            key={ph.year}
                            className={`rounded-xl border p-3 text-xs space-y-1.5 ${
                              isCurrent
                                ? "border-[var(--accent)]/45 bg-[var(--surface)]"
                                : "border-[var(--line-soft)] bg-[var(--paper)] opacity-75"
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-extrabold text-[var(--ink)]">{ph.title}</span>
                              {isCurrent && (
                                <span className="rounded-full bg-[var(--accent)]/12 px-2 py-0.5 font-mono text-[9.5px] font-bold text-[var(--accent)]">
                                  Now
                                </span>
                              )}
                            </div>
                            <p className="text-[11px] text-[var(--ink-3)]">{ph.subtitle}</p>
                            {isCurrent && (
                              <div className="flex flex-wrap gap-1.5 pt-1">
                                {ph.steps.map((st) => (
                                  <Link
                                    key={st.id}
                                    href={st.href}
                                    className="rounded-lg border border-[var(--line-soft)] bg-[var(--paper-2)] px-2 py-1 text-[10.5px] font-bold text-[var(--ink)] hover:border-[var(--accent)]/50 no-underline"
                                  >
                                    {st.label} →
                                  </Link>
                                ))}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        );
      })()}

      {/* 2. Completed Recent Activity rows (only shown when student completed >= 2 tracks/projects) */}
      {secondaryRecent.length > 0 && (
        <section aria-label="Recent activity" className="space-y-2.5 min-w-0">
          <div className="flex items-center justify-between gap-2 px-0.5">
            <h2 className="text-xs font-extrabold uppercase tracking-wider text-[var(--ink-2)] flex items-center gap-1.5">
              <Clock className="h-3.5 w-3.5 text-[#4F46E5] dark:text-[#A5B4FC]" />
              Recent learning
            </h2>
            <span className="font-mono text-[11px] font-semibold text-[var(--ink-3)] tabular-nums">
              {secondaryRecent.length} active
            </span>
          </div>
          <div className="divide-y divide-[var(--line-soft)] rounded-2xl border border-[var(--line-mid)] bg-[var(--surface)] shadow-[var(--sh-sm)] overflow-hidden">
            {secondaryRecent.map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-[var(--paper)] transition-colors duration-150 min-w-0"
              >
                <Link
                  href={item.href}
                  onClick={() => handleNavigate(`recent-${item.id}`)}
                  className="flex items-center gap-3 flex-1 min-w-0 no-underline"
                >
                  <AppIconTile name={resolveRecentIcon(item.kind)} size={34} />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-bold text-[var(--ink)] truncate">
                      {item.title}
                    </p>
                    <p className="text-xs text-[var(--ink-3)] truncate">
                      {item.progressLabel} · {formatRelativeResumeTime(item.updatedAt)}
                    </p>
                  </div>
                  <div className="hidden sm:flex items-center gap-2 shrink-0 w-28">
                    <div className="h-1.5 flex-1 rounded-full bg-[var(--paper-2)] overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[#4F46E5]"
                        style={{ width: `${Math.max(5, item.percent)}%` }}
                      />
                    </div>
                    <span className="font-mono text-xs font-bold text-[var(--ink-2)] tabular-nums w-8 text-right">
                      {item.percent}%
                    </span>
                  </div>
                  <span className="sm:hidden font-mono text-xs font-bold text-[var(--ink-2)] tabular-nums shrink-0">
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

      {/* 3. Polished Shortcut Grid with Sticky Category Pills & Brand Icon Tiles */}
      <section aria-label="Quick launch visual shortcuts" className="space-y-4 min-w-0">
        <div className="sticky top-[calc(56px+env(safe-area-inset-top,0px))] z-20 -mx-1 px-1 py-2 bg-[var(--paper)]">
          <div
            role="region"
            aria-label="Filter home shortcuts"
            className="flex flex-nowrap items-center justify-between gap-2 sm:gap-3 rounded-xl border border-[var(--line-mid)] bg-[var(--surface)] p-1.5 sm:p-2 shadow-[var(--sh-sm)] min-w-0"
          >
            <div
              role="tablist"
              aria-label="Shortcut categories"
              className="flex items-center gap-1.5 overflow-x-auto no-scrollbar min-w-0 flex-1"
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
                    className={`inline-flex items-center gap-1.5 min-h-[36px] rounded-[8px] border px-2.5 sm:px-3 py-1 text-xs whitespace-nowrap shrink-0 cursor-pointer active:scale-[0.97] transition-[background-color,border-color,color,transform] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] ${
                      active
                        ? `${tab.activeClass} shadow-xs`
                        : "border-transparent bg-transparent text-[var(--ink-2)] hover:bg-[var(--paper-2)] hover:text-[var(--ink)] font-semibold"
                    }`}
                  >
                    <AppIconTile name={tab.icon} size={18} />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>
            <span className="hidden sm:inline font-mono text-[11px] font-semibold text-[var(--ink-3)] tabular-nums px-2 shrink-0">
              {filteredShortcuts.length} {filteredShortcuts.length === 1 ? "tool" : "tools"}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5 sm:gap-4">
          {filteredShortcuts.map((item) => {
            const isPending = pendingId === item.id;
            return (
              <Link
                key={item.id}
                href={item.href}
                onClick={() => handleNavigate(item.id)}
                className={`group flex flex-col justify-between gap-3.5 rounded-2xl border border-[var(--line-mid)] bg-[var(--surface)] p-5 no-underline shadow-[0_2px_8px_-4px_rgba(22,24,46,0.08)] dark:shadow-none hover:shadow-[0_10px_24px_-12px_rgba(22,24,46,0.18)] active:scale-[0.98] transition-[border-color,box-shadow,transform] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] min-w-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] ${item.hoverBorder}`}
              >
                <div className="flex items-start justify-between gap-3 min-w-0">
                  <div className="flex items-center gap-3 min-w-0">
                    {isPending ? (
                      <span className="inline-flex h-10 w-10 items-center justify-center rounded-[10px] bg-[#EEF2FF] dark:bg-[#4F46E5]/20 shrink-0">
                        <Loader2 className="h-5 w-5 animate-spin text-[#4F46E5] dark:text-[#C7D2FE]" />
                      </span>
                    ) : (
                      <AppIconTile
                        name={item.icon}
                        size={40}
                        className="shadow-sm"
                      />
                    )}
                    <h3 className="text-[14.5px] font-extrabold tracking-[-0.01em] text-[var(--ink)] truncate">
                      {item.title}
                    </h3>
                  </div>

                  <span
                    className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-mono text-[10.5px] font-bold tabular-nums shrink-0 whitespace-nowrap ${item.badgeTone}`}
                  >
                    {item.locked && <Lock className="h-2.5 w-2.5" />}
                    {item.meta}
                  </span>
                </div>

                <p className="text-[13px] leading-relaxed text-[var(--ink-2)] line-clamp-2">
                  {item.purpose}
                </p>

                <div className="flex items-center justify-end pt-0.5">
                  <span className="inline-flex items-center gap-1 text-xs font-bold text-[var(--ink-3)] group-hover:text-[var(--accent)] transition-colors duration-150">
                    <span>{item.locked ? "Preview" : "Open"}</span>
                    <ArrowRight className="h-3.5 w-3.5 transition-transform duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] group-hover:translate-x-0.5" />
                  </span>
                </div>
              </Link>
            );
          })}
        </div>
      </section>
    </div>
  );
}
