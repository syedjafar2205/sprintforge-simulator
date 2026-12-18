"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  Bot,
  Briefcase,
  Bug,
  ClipboardCheck,
  Code2,
  Loader2,
  Mic,
  PlayCircle,
  Sparkles,
} from "lucide-react";
import {
  formatRelativeResumeTime,
  readRecentLearning,
  RECENT_LEARNING_UPDATED_EVENT,
  type RecentLearningItem,
  type RecentLearningKind,
} from "../../lib/recent-learning";

const KIND_META: Record<
  RecentLearningKind,
  { icon: React.ElementType; label: string; colorClass: string; barClass: string }
> = {
  visual_track: {
    icon: BookOpen,
    label: "Visual Lesson",
    colorClass: "bg-[#4F46E5]/12 text-[#4F46E5] dark:text-[#A5B4FC]",
    barClass: "bg-[#4F46E5]",
  },
  ai_academy: {
    icon: Bot,
    label: "AI & Agentic",
    colorClass: "bg-violet-500/12 text-violet-600 dark:text-violet-300",
    barClass: "bg-violet-500",
  },
  workspace_project: {
    icon: Briefcase,
    label: "Company Sprint",
    colorClass: "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300",
    barClass: "bg-emerald-500",
  },
  bug_drill: {
    icon: Bug,
    label: "Bug Drill",
    colorClass: "bg-rose-500/12 text-rose-600 dark:text-rose-300",
    barClass: "bg-rose-500",
  },
  coding_arena: {
    icon: Code2,
    label: "Coding Arena",
    colorClass: "bg-sky-500/12 text-sky-600 dark:text-sky-300",
    barClass: "bg-sky-500",
  },
  qualifier: {
    icon: ClipboardCheck,
    label: "Qualifier Mock",
    colorClass: "bg-amber-500/12 text-amber-700 dark:text-amber-300",
    barClass: "bg-amber-500",
  },
  interviews: {
    icon: Mic,
    label: "Voice Interview",
    colorClass: "bg-cyan-500/12 text-cyan-700 dark:text-cyan-300",
    barClass: "bg-cyan-500",
  },
};

const STARTER_BUILDER_PATH: Array<{
  title: string;
  subtitle: string;
  href: string;
  step: string;
}> = [
  { step: "1", title: "SQL Visual Track", subtitle: "Master databases visually from zero", href: "/learn?track=sql" },
  { step: "2", title: "Company Sprint Day 1", subtitle: "Ship real tickets in My Work", href: "/workspace" },
  { step: "3", title: "Production Bug Drills", subtitle: "Fix real logs & failing APIs", href: "/playground?lab=bug_drills" },
  { step: "4", title: "Coding Arena", subtitle: "Timed JS, Python, Java & SQL", href: "/challenges" },
  { step: "5", title: "AI & Agentic Labs", subtitle: "Build real LLM workflows", href: "/ai-academy" },
];

export interface ContinueLearningShelfProps {
  /** Compact variant for drawer / tight containers */
  variant?: "shelf" | "compact";
  onNavigate?: (href: string) => void;
  className?: string;
}

export function ContinueLearningShelf({
  variant = "shelf",
  onNavigate,
  className = "",
}: ContinueLearningShelfProps) {
  const [items, setItems] = useState<RecentLearningItem[]>([]);
  const [mounted, setMounted] = useState(false);
  const [pendingId, setPendingId] = useState<string | null>(null);

  useEffect(() => {
    setMounted(true);
    const refresh = () => setItems(readRecentLearning());
    refresh();
    window.addEventListener(RECENT_LEARNING_UPDATED_EVENT, refresh);
    window.addEventListener("storage", refresh);
    return () => {
      window.removeEventListener(RECENT_LEARNING_UPDATED_EVENT, refresh);
      window.removeEventListener("storage", refresh);
    };
  }, []);

  if (!mounted) {
    return null;
  }

  function handleTap(id: string, href: string) {
    setPendingId(id);
    onNavigate?.(href);
    window.setTimeout(() => setPendingId(null), 1200);
  }

  if (variant === "compact") {
    if (items.length === 0) return null;
    const top = items[0];
    const meta = KIND_META[top.kind] ?? KIND_META.visual_track;
    const Icon = meta.icon;
    return (
      <Link
        href={top.href}
        onClick={() => handleTap(top.id, top.href)}
        className={`block rounded-[9px] border border-white/15 bg-white/[0.06] hover:bg-white/[0.11] p-2 no-underline transition-colors ${className}`}
      >
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1 font-mono text-[9.5px] font-bold uppercase tracking-wider text-indigo-200">
            <PlayCircle className="h-3 w-3 shrink-0" />
            Resume
          </span>
          <span className="font-mono text-[10px] font-extrabold text-emerald-300 tabular-nums">
            {top.percent}%
          </span>
        </div>
        <div className="flex items-center gap-1.5 mt-1 min-w-0">
          {pendingId === top.id ? (
            <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-indigo-200" />
          ) : (
            <Icon className="h-3.5 w-3.5 shrink-0 text-indigo-200" />
          )}
          <span className="text-[11.5px] font-bold text-white truncate">
            {top.title}
          </span>
        </div>
        <div className="mt-1.5 h-1 w-full rounded-full bg-white/15 overflow-hidden">
          <div
            className="h-full rounded-full bg-emerald-400 transition-all duration-300"
            style={{ width: `${Math.max(4, top.percent)}%` }}
          />
        </div>
      </Link>
    );
  }

  return (
    <section
      aria-label="Continue Learning — Recent 5"
      className={`rounded-2xl border border-[var(--line-mid)] bg-[var(--surface)] px-3.5 py-3 shadow-[var(--sh-sm)] space-y-2.5 min-w-0 ${className}`}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="inline-flex h-6 w-6 items-center justify-center rounded-lg bg-[#4F46E5]/12 text-[#4F46E5] dark:text-[#A5B4FC] shrink-0">
            {items.length > 0 ? (
              <PlayCircle className="h-3.5 w-3.5" />
            ) : (
              <Sparkles className="h-3.5 w-3.5" />
            )}
          </span>
          <div className="min-w-0">
            <h2 className="text-xs sm:text-[13px] font-extrabold text-[var(--ink)] tracking-tight truncate">
              {items.length > 0
                ? "Continue Where You Stopped"
                : "Your Builder Path · Start Here"}
            </h2>
            <p className="text-[10.5px] text-[var(--ink-3)] truncate">
              {items.length > 0
                ? `Last ${items.length} learning session${items.length === 1 ? "" : "s"} · real progress`
                : "Open any track, sprint, or bug drill — your recent 5 will save automatically"}
            </p>
          </div>
        </div>
        {items.length > 0 && (
          <span className="font-mono text-[10px] font-bold text-[var(--ink-3)] shrink-0 tabular-nums">
            {items.length}/5 recent
          </span>
        )}
      </div>

      {/* Horizontal scroll-snap carousel on mobile, clean grid on desktop */}
      <div className="flex flex-nowrap overflow-x-auto no-scrollbar snap-x snap-mandatory gap-2.5 pb-0.5 lg:grid lg:grid-cols-5 lg:overflow-visible">
        {items.length > 0
          ? items.map((item, idx) => {
              const meta = KIND_META[item.kind] ?? KIND_META.visual_track;
              const Icon = meta.icon;
              const isLatest = idx === 0;
              const isPending = pendingId === item.id;
              return (
                <Link
                  key={item.id}
                  href={item.href}
                  onClick={() => handleTap(item.id, item.href)}
                  className={`group snap-start shrink-0 w-[238px] sm:w-[228px] lg:w-auto rounded-xl border p-2.5 flex flex-col justify-between gap-2 no-underline transition-all ${
                    isLatest
                      ? "border-[#4F46E5]/45 bg-[#4F46E5]/[0.04] dark:bg-[#6366F1]/[0.08] shadow-xs"
                      : "border-[var(--line-soft)] bg-[var(--paper)] hover:border-[#4F46E5]/35"
                  }`}
                >
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex items-center justify-between gap-1.5">
                      <span
                        className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] font-bold shrink-0 ${meta.colorClass}`}
                      >
                        {isPending ? (
                          <Loader2 className="h-2.5 w-2.5 animate-spin" />
                        ) : (
                          <Icon className="h-2.5 w-2.5" />
                        )}
                        {meta.label}
                      </span>
                      <span className="font-mono text-[10px] text-[var(--ink-3)] shrink-0">
                        {isLatest ? "Latest" : formatRelativeResumeTime(item.updatedAt)}
                      </span>
                    </div>

                    <p className="text-xs font-extrabold text-[var(--ink)] leading-snug line-clamp-1">
                      {item.title}
                    </p>
                    <p className="text-[10.5px] text-[var(--ink-2)] truncate">
                      {item.subtitle}
                    </p>
                  </div>

                  <div className="space-y-1 pt-0.5">
                    <div className="flex items-center justify-between gap-2 text-[10.5px]">
                      <span className="font-mono text-[var(--ink-3)] truncate">
                        {item.progressLabel}
                      </span>
                      <span className="inline-flex items-center gap-0.5 font-mono font-extrabold text-[var(--ink)] tabular-nums shrink-0">
                        {item.percent}%
                        <ArrowRight className="h-2.5 w-2.5 text-[#4F46E5] transition-transform group-hover:translate-x-0.5" />
                      </span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-[var(--line-soft)] overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${meta.barClass}`}
                        style={{ width: `${item.percent}%` }}
                      />
                    </div>
                  </div>
                </Link>
              );
            })
          : STARTER_BUILDER_PATH.map((step) => (
              <Link
                key={step.href}
                href={step.href}
                onClick={() => handleTap(step.href, step.href)}
                className="group snap-start shrink-0 w-[210px] lg:w-auto rounded-xl border border-[var(--line-soft)] bg-[var(--paper)] hover:border-[#4F46E5]/35 p-2.5 flex flex-col justify-between gap-1.5 no-underline transition-colors"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex h-5 w-5 items-center justify-center rounded-md bg-[#4F46E5]/10 font-mono text-[10px] font-extrabold text-[#4F46E5] dark:text-[#A5B4FC]">
                    {pendingId === step.href ? (
                      <Loader2 className="h-3 w-3 animate-spin" />
                    ) : (
                      step.step
                    )}
                  </span>
                  <ArrowRight className="h-3 w-3 text-[var(--ink-3)] group-hover:text-[#4F46E5] transition-colors" />
                </div>
                <div>
                  <p className="text-xs font-extrabold text-[var(--ink)] truncate">
                    {step.title}
                  </p>
                  <p className="text-[10.5px] text-[var(--ink-2)] truncate">
                    {step.subtitle}
                  </p>
                </div>
              </Link>
            ))}
      </div>
    </section>
  );
}
