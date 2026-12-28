"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Check,
  ChevronDown,
  Clock,
  Loader2,
  Lock,
  Pencil,
  X,
} from "lucide-react";
import { AppIconTile, type AppIconName } from "../roleloop/AppIconTile";
import { HairlineStack } from "../roleloop/HairlineStack";
import { HairlineFigure } from "../ui/HairlineFigure";
import { SelectionStackPreview } from "../ui/SelectionStackPreview";
import { SelectionToolbar } from "../ui/SelectionToolbar";
import { SkeletonBlock, SkeletonTransition } from "../ui/SkeletonTransition";
import { SwipeActionRow } from "../ui/SwipeActionRow";
import { RoadmapPickerModal } from "../learn/RoadmapPickerModal";
import { OPEN_ROADMAP_PICKER_EVENT } from "../roleloop/RoadmapGateModal";
import { getUserPlanStatus } from "../../domain/plans";
import type { User } from "../../domain/types";
import {
  TOTAL_VISUAL_LESSONS,
  VISUAL_TRACK_CATALOG,
} from "../../domain/visual-syllabus/catalog";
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
  formatStudyYearLabel,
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
    id: "practice",
    label: "Practice",
    icon: "cat_practice",
    activeClass: "border-[#059669]/50 bg-[#059669]/10 text-[#047857] dark:text-[#6EE7B7] font-bold",
  },
  {
    id: "ai_suite",
    label: "AI Suite",
    icon: "cat_ai_suite",
    activeClass: "border-[#7C3AED]/50 bg-[#7C3AED]/10 text-[#6D28D9] dark:text-[#C4B5FD] font-bold",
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
  const [roadmapOpen, setRoadmapOpen] = useState(false);
  const [roadmapPickerOpen, setRoadmapPickerOpen] = useState(false);
  const [hasSavedRoadmap, setHasSavedRoadmap] = useState(false);
  const [profileChecked, setProfileChecked] = useState(false);
  const [studyProfile, setStudyProfile] = useState<StudyProfile | null>(null);
  const [masteredCount, setMasteredCount] = useState(0);
  const [selectMode, setSelectMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const toggleSelected = (id: string) =>
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );

  useEffect(() => {
    const loadUser = () => {
      try {
        const raw = window.localStorage.getItem("roleloop_user");
        const parsedUser = raw ? (JSON.parse(raw) as User) : null;
        setUser(parsedUser);
        if (parsedUser?.id) {
          let localMastered = 0;
          try {
            const rawDone = window.localStorage.getItem(`roleloop_learn_done_${parsedUser.id}`);
            if (rawDone) {
              const parsedDone = JSON.parse(rawDone) as unknown;
              if (Array.isArray(parsedDone)) {
                localMastered = parsedDone.filter((x) => typeof x === "string").length;
              }
            }
          } catch {
            // ignore storage errors
          }
          setMasteredCount(localMastered);
          const lp = readLocalStudyProfile(parsedUser.id);
          if (lp?.studyProgram || lp?.studyYear || lp?.roadmapTrackId) {
            if (lp.roadmapTrackId) {
              setHasSavedRoadmap(true);
              setProfileChecked(true);
            }
            setStudyProfile(
              inferStudyProfile({
                studyProgram: lp.studyProgram,
                studyYear: lp.studyYear,
                roadmapTrackId: lp.roadmapTrackId,
                graduationYear: parsedUser.graduationYear,
              })
            );
          } else {
            setHasSavedRoadmap(false);
            setStudyProfile(inferStudyProfile({ graduationYear: parsedUser.graduationYear }));
          }
        } else {
          setHasSavedRoadmap(false);
          setMasteredCount(0);
          setProfileChecked(true);
        }
      } catch {
        setUser(null);
        setMasteredCount(0);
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
                masteredTopicIds?: string[];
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
              if (ws.roadmapTrackId) setHasSavedRoadmap(true);
              if (uid) saveLocalStudyProfile(uid, nextProfile);
            }
            setProfileChecked(true);
            if (Array.isArray(ws?.recentLearning)) {
              const merged = mergeAndStoreServerRecentLearning(ws.recentLearning);
              setRecentItems(merged.filter(hasRealLearningProgress));
            }
            if (Array.isArray(ws?.masteredTopicIds)) {
              setMasteredCount(ws.masteredTopicIds.length);
            }
          }
        )
        .catch(() => {
          setProfileChecked(true);
        });
    };
    let lastServerSyncMs = 0;
    const onVisibility = () => {
      if (document.visibilityState === "visible") {
        loadRecent();
        const now = Date.now();
        if (now - lastServerSyncMs > 60_000) {
          lastServerSyncMs = now;
          syncFromServer();
        }
      }
    };
    loadUser();
    lastServerSyncMs = Date.now();
    syncFromServer();
    const onProfileUpdate = (e: Event) => {
      const detail = (e as CustomEvent<StudyProfile>).detail;
      if (detail?.studyProgram && detail?.studyYear && detail?.roadmapTrackId) {
        setStudyProfile(detail);
        setHasSavedRoadmap(true);
        setProfileChecked(true);
      }
    };
    const onOpenPicker = () => setRoadmapPickerOpen(true);
    try {
      const params = new URLSearchParams(window.location.search);
      if (params.get("chooseRoadmap") === "1") {
        setRoadmapPickerOpen(true);
        params.delete("chooseRoadmap");
        const qs = params.toString();
        window.history.replaceState(
          window.history.state,
          "",
          `${window.location.pathname}${qs ? `?${qs}` : ""}${window.location.hash}`
        );
      }
    } catch {
      // ignore URL errors
    }
    window.addEventListener(SESSION_AUTH_EVENT, loadUser);
    window.addEventListener(RECENT_LEARNING_UPDATED_EVENT, loadRecent);
    window.addEventListener(STUDY_PROFILE_UPDATED_EVENT, onProfileUpdate);
    window.addEventListener(OPEN_ROADMAP_PICKER_EVENT, onOpenPicker);
    window.addEventListener("storage", loadUser);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.removeEventListener(SESSION_AUTH_EVENT, loadUser);
      window.removeEventListener(RECENT_LEARNING_UPDATED_EVENT, loadRecent);
      window.removeEventListener(STUDY_PROFILE_UPDATED_EVENT, onProfileUpdate);
      window.removeEventListener(OPEN_ROADMAP_PICKER_EVENT, onOpenPicker);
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
        meta: isProLocked ? "Project 1 Free" : "125 projects",
        badgeTone: "bg-[#EA580C]/10 text-[#C2410C] dark:text-[#FDBA74] border-[#EA580C]/25",
        hoverBorder: "hover:border-[#EA580C]/45",
        locked: isProLocked,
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
        href: "/qualifier",
        icon: "qualifier",
        purpose: "Timed placement aptitude and coding mock assessments.",
        meta: isProLocked ? "Pro" : "10 mocks",
        badgeTone: "bg-[#0D9488]/10 text-[#0F766E] dark:text-[#5EEAD4] border-[#0D9488]/25",
        hoverBorder: "hover:border-[#0D9488]/45",
        locked: isProLocked,
      },
      {
        id: "interviews",
        title: "Live Interview",
        category: "hired",
        href: "/interviews",
        icon: "interviews",
        purpose: "10-minute real-time AI Technical & HR interviews with mistake reports.",
        meta: "Live AI",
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

  const activeProfile = useMemo(
    () => studyProfile ?? inferStudyProfile({ graduationYear: user?.graduationYear }),
    [studyProfile, user?.graduationYear]
  );
  const roadmapSpec = useMemo(
    () => getRoadmapTrack(activeProfile.roadmapTrackId),
    [activeProfile.roadmapTrackId]
  );
  const roadmapProgress = useMemo(() => {
    const byId = new Map(VISUAL_TRACK_CATALOG.map((m) => [m.id, m]));
    const recentByTrack = new Map<string, RecentLearningItem>();
    for (const item of recentItems) {
      if (item.id.startsWith("track:")) {
        recentByTrack.set(item.id.slice("track:".length), item);
      }
    }
    const tracks = roadmapSpec.trackOrder
      .map((tid, idx) => {
        const meta = byId.get(tid);
        if (!meta) return null;
        const recent = recentByTrack.get(tid);
        const fraction = recent ? /^(\d+)\s*\/\s*(\d+)/.exec(recent.progressLabel.trim()) : null;
        const done = fraction ? Math.min(meta.lessonCount, Math.max(0, Number(fraction[1]))) : 0;
        const total = meta.lessonCount;
        const percent = total > 0 ? Math.min(100, Math.round((done / total) * 100)) : 0;
        return {
          id: tid,
          step: idx + 1,
          shortLabel: meta.pillLabel.replace(/\s*\(\d+\)\s*$/, ""),
          done,
          total,
          percent,
          completed: total > 0 && done >= total,
          href: `/learn?track=${encodeURIComponent(tid)}`,
        };
      })
      .filter((t): t is NonNullable<typeof t> => t !== null);

    const doneLessons = tracks.reduce((sum, t) => sum + t.done, 0);
    const totalLessons = tracks.reduce((sum, t) => sum + t.total, 0);
    const doneTracks = tracks.filter((t) => t.completed).length;
    const percent =
      totalLessons > 0 ? Math.min(100, Math.round((doneLessons / totalLessons) * 100)) : 0;
    const nextTrack = tracks.find((t) => !t.completed) ?? tracks[0] ?? null;

    return { tracks, doneLessons, totalLessons, doneTracks, percent, nextTrack };
  }, [roadmapSpec.trackOrder, recentItems]);
  const firstRoadmapTrack = roadmapProgress.tracks[0] ?? null;

  function handleNavigate(id: string) {
    setPendingId(id);
    triggerScreenLoad();
    window.setTimeout(() => setPendingId(null), 900);
  }

  function handleRemoveRecent(id: string) {
    setRecentItems(removeRecentLearningItem(id));
  }

  function handleSaveRoadmap(next: StudyProfile) {
    setStudyProfile(next);
    setHasSavedRoadmap(true);
    setProfileChecked(true);
    setRoadmapPickerOpen(false);
    const uid = user?.id || "anon";
    saveLocalStudyProfile(uid, next);
    window.dispatchEvent(new CustomEvent(STUDY_PROFILE_UPDATED_EVENT, { detail: next }));
    void fetch("/api/tools/state", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ patch: next }),
    }).catch(() => {});
  }

  return (
    <div className="mx-auto w-full max-w-[1160px] space-y-6 pb-8 min-w-0">
      <h1 className="sr-only">RoleLoop Home Shortcuts</h1>

      {/* 1. Unified Hero + Roadmap Progress Card (zero duplicate Start/Continue cards) */}
      {upNext ? (
        <section
          aria-label="Continue where you left off"
          className="relative overflow-hidden rounded-2xl border border-[#4F46E5]/20 dark:border-[#6366F1]/30 bg-gradient-to-br from-[#EEF2FF] via-[var(--surface)] to-[#F5F3FF] dark:from-[#1B1D3B] dark:via-[#15172F] dark:to-[#201A3B] p-3.5 sm:p-6 shadow-[0_8px_28px_-14px_rgba(79,70,229,0.28)] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 sm:gap-5 min-w-0"
        >
          <div className="flex items-center gap-4 min-w-0 flex-1">
            <div className="hidden min-[440px]:flex shrink-0 items-center justify-center rounded-2xl bg-[var(--surface)]/80 border border-[var(--line-soft)] p-1.5 shadow-sm">
              <AppIconTile name={resolveRecentIcon(upNext.kind)} size={52} />
            </div>
            <div className="space-y-1.5 min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center rounded-full bg-[#4F46E5]/12 dark:bg-[#818CF8]/20 border border-[#4F46E5]/20 px-2.5 py-0.5 font-mono text-[10.5px] font-bold uppercase tracking-wider text-[#4338CA] dark:text-[#C7D2FE]">
                  Continue learning
                </span>
                <span className="font-mono text-[11px] font-semibold text-[var(--ink-3)] tabular-nums">
                  {formatRelativeResumeTime(upNext.updatedAt)}
                </span>
              </div>
              <h2 className="text-lg sm:text-[22px] font-extrabold tracking-[-0.02em] text-[var(--ink)] truncate">
                {upNext.title}
              </h2>
              <p className="text-sm text-[var(--ink-2)] leading-snug line-clamp-2 sm:line-clamp-none sm:truncate">
                {`${upNext.progressLabel}${/^quiz\s+tried/i.test(upNext.progressLabel) ? "" : " completed"} · pick up right where you paused.`}
              </p>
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
            </div>
          </div>

          <HairlineFigure
            name="elevator"
            size="sm"
            label="Pick up your learning progress right where you paused"
            className="hidden md:block !mx-0 !w-[136px] shrink-0"
          />

          <Link
            href={upNext.href}
            onClick={() => handleNavigate("up-next")}
            className="btn btn-primary press shrink-0 !h-11 !px-5 !rounded-xl text-sm font-bold no-underline self-start sm:self-center shadow-[0_6px_16px_-6px_rgba(79,70,229,0.55)] active:scale-[0.97] transition-transform duration-150 ease-[cubic-bezier(0.23,1,0.32,1)]"
          >
            {pendingId === "up-next" ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : null}
            <span>Continue</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
        </section>
      ) : null}

      {/* 1b. Active Roadmap Card (Unified hero when starting fresh; slim strip when returning) */}
      <section
        aria-label="Active roadmap progress"
        className={`rounded-2xl overflow-hidden min-w-0 ${
          !upNext
            ? "border border-[#4F46E5]/20 dark:border-[#6366F1]/30 bg-gradient-to-br from-[#EEF2FF] via-[var(--surface)] to-[#F5F3FF] dark:from-[#1B1D3B] dark:via-[#15172F] dark:to-[#201A3B] shadow-[0_8px_28px_-14px_rgba(79,70,229,0.28)]"
            : "border border-[var(--line-mid)] bg-[var(--surface)] shadow-[0_1px_4px_-2px_rgba(22,24,46,0.06)]"
        }`}
      >
        {profileChecked && !hasSavedRoadmap ? (
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 p-3.5 sm:p-6 min-w-0">
            <div className="flex items-center gap-3.5 min-w-0 flex-1">
              <AppIconTile name="roadmap" size={48} />
              <div className="min-w-0 space-y-1">
                <span className="inline-flex items-center rounded-full bg-[#4F46E5]/12 dark:bg-[#818CF8]/20 border border-[#4F46E5]/20 px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-[#4338CA] dark:text-[#C7D2FE]">
                  {firstName ? `Welcome, ${firstName}` : "Start here"}
                </span>
                <h2 className="text-lg sm:text-xl font-extrabold tracking-[-0.02em] text-[var(--ink)] truncate">
                  Choose your roadmap
                </h2>
                <p className="text-xs sm:text-sm text-[var(--ink-2)] leading-snug">
                  Aligns lessons, playground, projects &amp; team roles to your year and goal.
                </p>
              </div>
            </div>
            <div className="hidden md:block shrink-0">
              <HairlineStack compact />
            </div>
            <button
              type="button"
              onClick={() => setRoadmapPickerOpen(true)}
              className="btn btn-primary press inline-flex min-h-[44px] sm:!h-11 items-center justify-center gap-1.5 rounded-xl px-5 text-sm font-bold cursor-pointer whitespace-nowrap shrink-0 self-start sm:self-center shadow-[0_6px_16px_-6px_rgba(79,70,229,0.55)]"
            >
              <span>Set Roadmap</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        ) : (
        <>
        <div
          className={`flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 min-w-0 ${
            !upNext ? "p-3.5 sm:p-6" : "px-3.5 py-3 sm:px-5 sm:py-3.5"
          }`}
        >
          <div className="flex items-start sm:items-center justify-between gap-2.5 min-w-0 flex-1">
            <button
              type="button"
              onClick={() => setRoadmapOpen((r) => !r)}
              aria-expanded={roadmapOpen}
              className="flex min-w-0 flex-1 items-center gap-3 sm:gap-3.5 text-left cursor-pointer rounded-xl focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
            >
              {!upNext ? (
                <div className="hidden min-[440px]:flex shrink-0 items-center justify-center rounded-2xl bg-[var(--surface)]/80 border border-[var(--line-soft)] p-1.5 shadow-sm">
                  <AppIconTile name="roadmap" size={48} />
                </div>
              ) : (
                <AppIconTile name="roadmap" size={38} />
              )}
              <div className="min-w-0 flex-1 space-y-0.5">
                {!upNext && (
                  <span className="inline-flex items-center rounded-full bg-[#4F46E5]/12 dark:bg-[#818CF8]/20 border border-[#4F46E5]/20 px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-[#4338CA] dark:text-[#C7D2FE] mb-0.5">
                    {firstName ? `Welcome, ${firstName}` : "Your roadmap"}
                  </span>
                )}
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className={`font-extrabold tracking-[-0.02em] text-[var(--ink)] truncate ${
                      !upNext ? "text-lg sm:text-[21px]" : "text-[13.5px] sm:text-sm"
                    }`}
                  >
                    {roadmapSpec.label}
                  </span>
                  <span className="hidden min-[520px]:inline-flex shrink-0 items-center rounded-full border border-[var(--line-soft)] bg-[var(--paper-2)] px-2 py-0.5 text-[10.5px] font-semibold text-[var(--ink-2)] whitespace-nowrap">
                    {formatStudyYearLabel(activeProfile.studyProgram, activeProfile.studyYear)}
                  </span>
                  <ChevronDown
                    className={`h-4 w-4 shrink-0 text-[var(--ink-3)] transition-transform duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] ${
                      roadmapOpen ? "rotate-180" : ""
                    }`}
                  />
                </div>
                <p
                  className={`text-[var(--ink-2)] truncate tabular-nums ${
                    !upNext ? "text-xs sm:text-[13px]" : "text-[11.5px] text-[var(--ink-3)]"
                  }`}
                >
                  <span className="font-mono font-bold text-[var(--ink)]">
                    {roadmapProgress.doneTracks}/{roadmapProgress.tracks.length} tracks
                    <span className="md:hidden"> · {roadmapProgress.percent}%</span>
                  </span>
                  {roadmapProgress.nextTrack
                    ? ` · Next: ${roadmapProgress.nextTrack.step}. ${roadmapProgress.nextTrack.shortLabel} (${roadmapProgress.nextTrack.total} lessons)`
                    : ""}
                  {roadmapProgress.doneLessons === 0 && masteredCount > 0
                    ? ` · ${masteredCount} mastered`
                    : ""}
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setRoadmapPickerOpen(true)}
              aria-label="Change roadmap"
              title="Change roadmap"
              className="sm:hidden inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[var(--line-mid)] bg-[var(--surface)] text-[var(--ink-2)] hover:border-[var(--accent)]/45 hover:text-[var(--accent)] active:scale-[0.97] transition-[border-color,color,transform] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] cursor-pointer"
            >
              <Pencil className="h-4 w-4" />
            </button>
          </div>

          <div className="flex items-center justify-between sm:justify-end gap-2 sm:gap-2.5 shrink-0">
            <span className="min-[520px]:hidden inline-flex shrink-0 items-center rounded-full border border-[var(--line-soft)] bg-[var(--paper-2)] px-2.5 py-1 text-[11px] font-semibold text-[var(--ink-2)] whitespace-nowrap">
              {formatStudyYearLabel(activeProfile.studyProgram, activeProfile.studyYear)}
            </span>

            <div
              className="hidden md:flex items-center gap-2 w-28"
              role="progressbar"
              aria-valuenow={roadmapProgress.percent}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label={`${roadmapSpec.label} progress`}
            >
              <div className="h-2 flex-1 rounded-full bg-[var(--paper-2)] overflow-hidden">
                <div
                  className="h-full w-full origin-left rounded-full bg-[var(--accent)] transition-transform duration-300 ease-[cubic-bezier(0.23,1,0.32,1)]"
                  style={{ transform: `scaleX(${roadmapProgress.percent / 100})` }}
                />
              </div>
              <span className="font-mono text-[11px] font-extrabold text-[var(--ink-2)] tabular-nums w-8 text-right">
                {roadmapProgress.percent}%
              </span>
            </div>

            <button
              type="button"
              onClick={() => setRoadmapPickerOpen(true)}
              className={`hidden sm:inline-flex items-center gap-1.5 rounded-xl border border-[var(--line-mid)] bg-[var(--surface)] px-3 text-xs font-bold text-[var(--ink-2)] hover:border-[var(--accent)]/45 hover:text-[var(--accent)] active:scale-[0.97] transition-[border-color,color,transform] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] cursor-pointer whitespace-nowrap shrink-0 ${
                !upNext ? "min-h-[42px]" : "min-h-[36px]"
              }`}
            >
              <Pencil className="h-3 w-3 shrink-0" />
              <span>Change</span>
            </button>

            {!upNext && (
              <Link
                href={roadmapProgress.nextTrack?.href ?? "/learn"}
                onClick={() => handleNavigate("roadmap-continue")}
                className="btn btn-primary press inline-flex min-h-[44px] sm:!h-[42px] items-center gap-1.5 rounded-xl px-4 sm:px-5 text-xs sm:text-sm font-bold no-underline whitespace-nowrap shrink-0 shadow-[0_6px_16px_-6px_rgba(79,70,229,0.55)]"
              >
                {pendingId === "roadmap-continue" ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : null}
                <span>Start {firstRoadmapTrack?.shortLabel ?? "learning"}</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            )}
          </div>
        </div>

        {/* Full-width compact bar on phones & small tablets */}
        <div className={`md:hidden ${!upNext ? "px-5 pb-4 -mt-1" : "px-3.5 sm:px-5 pb-3 -mt-0.5"}`}>
          <div
            className="h-1.5 w-full rounded-full bg-[var(--paper-2)] overflow-hidden"
            role="progressbar"
            aria-valuenow={roadmapProgress.percent}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label={`${roadmapSpec.label} progress`}
          >
            <div
              className="h-full w-full origin-left rounded-full bg-[var(--accent)] transition-transform duration-300 ease-[cubic-bezier(0.23,1,0.32,1)]"
              style={{ transform: `scaleX(${roadmapProgress.percent / 100})` }}
            />
          </div>
        </div>

        {roadmapOpen && (
          <div className="border-t border-[var(--line-soft)] bg-[var(--paper-2)]/35 px-4 py-3.5 sm:px-5 space-y-3">
            <div className="grid grid-cols-1 min-[420px]:grid-cols-2 lg:grid-cols-4 gap-2">
              {roadmapProgress.tracks.map((tr) => {
                const isNext = roadmapProgress.nextTrack?.id === tr.id && !tr.completed;
                return (
                  <Link
                    key={tr.id}
                    href={tr.href}
                    onClick={() => handleNavigate(`roadmap-track-${tr.id}`)}
                    className={`flex items-center justify-between gap-2.5 rounded-xl border px-3 py-2.5 min-h-[44px] text-xs no-underline active:scale-[0.98] transition-[border-color,background-color,transform] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] min-w-0 ${
                      tr.completed
                        ? "border-[var(--success)]/35 bg-[var(--success)]/8 text-[var(--ink)]"
                        : isNext
                          ? "border-[var(--accent)]/45 bg-[var(--surface)] text-[var(--ink)]"
                          : "border-[var(--line-soft)] bg-[var(--surface)] text-[var(--ink-2)] hover:border-[var(--accent)]/40 hover:text-[var(--ink)]"
                    }`}
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <span
                        className={`inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full font-mono text-[10px] font-bold ${
                          tr.completed
                            ? "bg-[var(--success)] text-white"
                            : isNext
                              ? "bg-[var(--accent)]/15 text-[var(--accent)]"
                              : "bg-[var(--paper-2)] text-[var(--ink-3)]"
                        }`}
                      >
                        {tr.completed ? <Check className="h-3 w-3" /> : tr.step}
                      </span>
                      <span className="font-bold truncate">{tr.shortLabel}</span>
                    </span>
                    <span className="font-mono text-[10.5px] font-bold tabular-nums text-[var(--ink-3)] shrink-0">
                      {tr.done}/{tr.total}
                    </span>
                  </Link>
                );
              })}
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5 text-[11.5px]">
              <Link
                href="/workspace?tab=roadmap"
                onClick={() => handleNavigate("roadmap-projects")}
                className="font-bold text-[var(--accent)] hover:underline no-underline"
              >
                View roadmap projects →
              </Link>
            </div>
          </div>
        )}
        </>
        )}
      </section>

      <RoadmapPickerModal
        open={roadmapPickerOpen}
        initialProfile={activeProfile}
        fullHubAllowed={!isProLocked}
        onClose={() => setRoadmapPickerOpen(false)}
        onSave={handleSaveRoadmap}
      />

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
              <SwipeActionRow
                key={item.id}
                actionLabel="Dismiss"
                actionIcon={<X className="h-3.5 w-3.5" />}
                onAction={() => handleRemoveRecent(item.id)}
                className="!rounded-none"
              >
                <div className="flex items-center justify-between gap-3 bg-[var(--surface)] px-4 py-3 hover:bg-[var(--paper)] transition-colors duration-150 min-w-0">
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
                  className="inline-flex h-10 w-10 sm:h-8 sm:w-8 items-center justify-center rounded-lg text-[var(--ink-3)] hover:bg-[var(--paper-2)] hover:text-[var(--ink)] cursor-pointer shrink-0 transition-colors"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
              </SwipeActionRow>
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
                    className={`inline-flex items-center gap-1.5 min-h-[40px] sm:min-h-[36px] rounded-[8px] border px-2.5 sm:px-3 py-1 text-xs whitespace-nowrap shrink-0 cursor-pointer active:scale-[0.98] transition-[background-color,border-color,color,transform] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] ${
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
            <button
              type="button"
              onClick={() => {
                setSelectMode((v) => {
                  if (v) setSelectedIds([]);
                  return !v;
                });
              }}
              aria-pressed={selectMode}
              className={`hidden sm:inline-flex min-h-[32px] items-center gap-1 rounded-[8px] border px-2.5 text-[11.5px] font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus)] ${
                selectMode
                  ? "border-[var(--accent)] bg-[var(--active)] text-[var(--accent)]"
                  : "border-[var(--line-soft)] bg-[var(--paper)] text-[var(--ink-2)] hover:text-[var(--ink)]"
              }`}
            >
              {selectMode ? "Done" : "Select"}
            </button>
          </div>
        </div>

        {selectMode && selectedIds.length >= 2 && (
          <div className="flex items-center justify-between gap-3 rounded-xl border border-[var(--line-soft)] bg-[var(--paper)] px-4 py-2.5">
            <span className="text-xs font-medium text-[var(--ink-2)]">
              Stacked preview · <span className="font-semibold text-[var(--ink)] tabular-nums">{selectedIds.length}</span> selected tools
            </span>
            <SelectionStackPreview
              items={filteredShortcuts
                .filter((s) => selectedIds.includes(s.id))
                .map((s) => ({ id: s.id, label: s.title }))}
            />
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5 sm:gap-4">
          {filteredShortcuts.map((item, idx) => {
            const isPending = pendingId === item.id;
            const isSelected = selectedIds.includes(item.id);
            const cardSkeleton = (
              <div className="flex flex-col justify-between gap-3 rounded-2xl border border-[var(--line-soft)] bg-[var(--surface)] p-3.5 sm:p-5">
                <div className="flex items-center gap-3">
                  <SkeletonBlock className="h-10 w-10 rounded-[10px] shrink-0" />
                  <SkeletonBlock className="h-4 w-32" />
                </div>
                <div className="space-y-2">
                  <SkeletonBlock className="h-3 w-full" />
                  <SkeletonBlock className="h-3 w-2/3" />
                </div>
              </div>
            );
            return (
              <SkeletonTransition
                key={item.id}
                loading={!profileChecked && !user}
                skeleton={cardSkeleton}
                staggerIndex={idx}
              >
                <Link
                  href={item.href}
                  onClick={(e) => {
                    if (selectMode) {
                      e.preventDefault();
                      toggleSelected(item.id);
                      return;
                    }
                    handleNavigate(item.id);
                  }}
                  aria-current={selectMode && isSelected ? "true" : undefined}
                  className={`group flex h-full flex-col justify-between gap-3 rounded-2xl border bg-[var(--surface)] p-3.5 sm:p-5 no-underline shadow-[0_2px_8px_-4px_rgba(22,24,46,0.08)] dark:shadow-none hover:shadow-[0_10px_24px_-12px_rgba(22,24,46,0.18)] active:scale-[0.98] transition-[border-color,box-shadow,transform] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] min-w-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] ${
                    selectMode && isSelected
                      ? "border-[var(--accent)] ring-1 ring-[var(--accent)]"
                      : `border-[var(--line-mid)] ${item.hoverBorder}`
                  }`}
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

                    {selectMode ? (
                      <span
                        aria-hidden="true"
                        className={`inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full border transition-colors duration-150 ${
                          isSelected
                            ? "border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-fg)]"
                            : "border-[var(--line-mid)] bg-[var(--paper)]"
                        }`}
                      >
                        {isSelected && <Check className="h-3 w-3" strokeWidth={3} />}
                      </span>
                    ) : (
                      <span
                        className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-mono text-[10.5px] font-bold tabular-nums shrink-0 whitespace-nowrap ${item.badgeTone}`}
                      >
                        {item.locked && <Lock className="h-2.5 w-2.5" />}
                        {item.meta}
                      </span>
                    )}
                  </div>

                  <p className="text-[13px] leading-relaxed text-[var(--ink-2)] line-clamp-2">
                    {item.purpose}
                  </p>

                  <div className="flex items-center justify-end pt-0.5">
                    <span className="inline-flex items-center gap-1 text-xs font-bold text-[var(--ink-3)] group-hover:text-[var(--accent)] transition-colors duration-150">
                      <span>{selectMode ? (isSelected ? "Selected" : "Tap to select") : item.locked ? "Preview" : "Open"}</span>
                      {!selectMode && (
                        <ArrowRight className="h-3.5 w-3.5 transition-transform duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] group-hover:translate-x-0.5" />
                      )}
                    </span>
                  </div>
                </Link>
              </SkeletonTransition>
            );
          })}
        </div>

        <SelectionToolbar
          count={selectedIds.length}
          unitLabel={selectedIds.length === 1 ? "tool selected" : "tools selected"}
          onDismiss={() => {
            setSelectedIds([]);
            setSelectMode(false);
          }}
          actions={[
            {
              id: "open-first",
              label: "Open first",
              variant: "primary",
              onClick: () => {
                const first = filteredShortcuts.find((s) => selectedIds.includes(s.id));
                if (first) {
                  setSelectedIds([]);
                  setSelectMode(false);
                  handleNavigate(first.id);
                  window.location.href = first.href;
                }
              },
            },
          ]}
        />
      </section>
    </div>
  );
}
