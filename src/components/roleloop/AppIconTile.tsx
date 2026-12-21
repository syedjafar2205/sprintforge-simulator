import React from "react";
import {
  Activity,
  Award,
  BadgeCheck,
  Bell,
  Bot,
  Briefcase,
  CheckCircle2,
  ClipboardCheck,
  Code2,
  Database,
  FileText,
  Flame,
  FolderKanban,
  GitMerge,
  GraduationCap,
  Hand,
  Home,
  Inbox,
  Kanban,
  Layers,
  LayoutGrid,
  Mic,
  Palette,
  Rocket,
  SearchX,
  ShieldCheck,
  Sparkles,
  Table2,
  Terminal,
  Trophy,
  UserCheck,
  Users,
  Workflow,
  Wrench,
  AlertTriangle,
  TrendingUp,
  MessageSquareText,
} from "lucide-react";

export type AppIconName =
  // Navigation & Core Product
  | "home"
  | "dashboard"
  | "visual_hub"
  | "ai_academy"
  | "playground"
  | "ai_studio"
  | "workflows"
  | "agent_guide"
  | "my_work"
  | "coding_arena"
  | "projects"
  | "team"
  | "work_tools"
  | "qualifier"
  | "interviews"
  | "portfolio"
  // Category Tabs
  | "cat_all"
  | "cat_learn"
  | "cat_ai_suite"
  | "cat_practice"
  | "cat_hired"
  // 7 Work Tools
  | "api_sandbox"
  | "db_studio"
  | "pr_gate"
  | "sprint_board"
  | "ui_spec"
  | "copy_studio"
  | "bug_monitor"
  // Status, Empty States & Misc
  | "deploy"
  | "security"
  | "empty_inbox"
  | "no_results"
  | "error_404"
  | "email_verified"
  | "welcome_wave"
  | "learning_streak"
  | "quiz_answer"
  | "candidate_match"
  | "badge_unlocked"
  | "step_progress"
  | "bell_ring"
  | "ai_chat";

interface IconTileSpec {
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
  bg: string;
  fg?: string;
}

/**
 * Brand-colored rounded-square icon specs matching RoleLoop's Screenshot 2 pill style
 * (solid saturated fill + crisp white glyph for instant scanability across Light/Dark UI).
 */
const APP_ICON_SPECS: Record<AppIconName, IconTileSpec> = {
  // Core Navigation
  home: { icon: Home, bg: "bg-[#4F46E5]" },
  dashboard: { icon: Home, bg: "bg-[#4F46E5]" },
  visual_hub: { icon: Layers, bg: "bg-[#0284C7]" },
  ai_academy: { icon: Bot, bg: "bg-[#7C3AED]" },
  playground: { icon: Terminal, bg: "bg-[#0F766E]" },
  ai_studio: { icon: Sparkles, bg: "bg-[#6D28D9]" },
  workflows: { icon: Workflow, bg: "bg-[#9333EA]" },
  agent_guide: { icon: GraduationCap, bg: "bg-[#2563EB]" },
  my_work: { icon: Code2, bg: "bg-[#059669]" },
  coding_arena: { icon: Trophy, bg: "bg-[#D97706]" },
  projects: { icon: FolderKanban, bg: "bg-[#EA580C]" },
  team: { icon: Users, bg: "bg-[#0EA5E9]" },
  work_tools: { icon: Wrench, bg: "bg-[#1E293B]" },
  qualifier: { icon: ClipboardCheck, bg: "bg-[#0D9488]" },
  interviews: { icon: Mic, bg: "bg-[#E11D48]" },
  portfolio: { icon: Award, bg: "bg-[#4338CA]" },

  // Home Category Tabs
  cat_all: { icon: LayoutGrid, bg: "bg-[#1E293B]" },
  cat_learn: { icon: Layers, bg: "bg-[#0284C7]" },
  cat_ai_suite: { icon: Sparkles, bg: "bg-[#7C3AED]" },
  cat_practice: { icon: Briefcase, bg: "bg-[#059669]" },
  cat_hired: { icon: Trophy, bg: "bg-[#D97706]" },

  // 7 Work Tools
  sprint_board: { icon: Kanban, bg: "bg-[#2563EB]" },
  pr_gate: { icon: GitMerge, bg: "bg-[#DC2626]" },
  ui_spec: { icon: Palette, bg: "bg-[#9333EA]" },
  copy_studio: { icon: FileText, bg: "bg-[#0284C7]" },
  db_studio: { icon: Table2, bg: "bg-[#0F766E]" },
  api_sandbox: { icon: Database, bg: "bg-[#EA580C]" },
  bug_monitor: { icon: Activity, bg: "bg-[#E11D48]" },

  // Status & Empty States
  deploy: { icon: Rocket, bg: "bg-[#4F46E5]" },
  security: { icon: ShieldCheck, bg: "bg-[#059669]" },
  empty_inbox: { icon: Inbox, bg: "bg-[#4F46E5]" },
  no_results: { icon: SearchX, bg: "bg-[#475569]" },
  error_404: { icon: AlertTriangle, bg: "bg-[#EA580C]" },
  email_verified: { icon: CheckCircle2, bg: "bg-[#059669]" },
  welcome_wave: { icon: Hand, bg: "bg-[#FACC15]", fg: "text-[#16182E]" },
  learning_streak: { icon: Flame, bg: "bg-[#EA580C]" },
  quiz_answer: { icon: CheckCircle2, bg: "bg-[#0284C7]" },
  candidate_match: { icon: UserCheck, bg: "bg-[#0F766E]" },
  badge_unlocked: { icon: BadgeCheck, bg: "bg-[#D97706]" },
  step_progress: { icon: TrendingUp, bg: "bg-[#2563EB]" },
  bell_ring: { icon: Bell, bg: "bg-[#7C3AED]" },
  ai_chat: { icon: MessageSquareText, bg: "bg-[#6D28D9]" },
};

export interface AppIconTileProps {
  name: AppIconName;
  /** Square tile size in CSS pixels. Defaults to 24px (clean match for pills & sidebar). */
  size?: number;
  label?: string;
  decorative?: boolean;
  className?: string;
}

/**
 * Unified RoleLoop icon badge: crisp solid brand-colored rounded square with a
 * centered white vector glyph (matching LanguageIconBar / Screenshot 2 style).
 */
export function AppIconTile({
  name,
  size = 24,
  label,
  decorative = true,
  className = "",
}: AppIconTileProps) {
  const spec = APP_ICON_SPECS[name] ?? APP_ICON_SPECS.visual_hub;
  const Icon = spec.icon;
  const radius = Math.max(5, Math.round(size * 0.25));
  const glyphSize = Math.max(11, Math.round(size * 0.56));
  const strokeWidth = size >= 40 ? 2 : 2.2;

  return (
    <span
      role={decorative ? undefined : "img"}
      aria-label={decorative ? undefined : label ?? name.replace(/_/g, " ")}
      aria-hidden={decorative ? "true" : undefined}
      style={{
        width: size,
        height: size,
        borderRadius: `${radius}px`,
      }}
      className={`inline-flex shrink-0 items-center justify-center select-none shadow-xs ${spec.bg} ${spec.fg ?? "text-white"} ${className}`}
    >
      <span
        style={{ width: glyphSize, height: glyphSize }}
        className="inline-flex items-center justify-center"
      >
        <Icon className="h-full w-full" strokeWidth={strokeWidth} />
      </span>
    </span>
  );
}
