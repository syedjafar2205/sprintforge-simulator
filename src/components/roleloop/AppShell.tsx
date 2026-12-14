"use client";

import React, { Suspense, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { ArrowUpRight, Award, Bell, BookOpen, Bot, Briefcase, ChevronDown, ClipboardCheck, Code2, GitBranch, Kanban, Layers, Loader2, Lock, LogOut, Mail, Map, Menu, PanelLeftClose, PanelLeftOpen, Sparkles, Terminal, Wrench, X } from "lucide-react";
import { getUserPlanStatus, type UserPlanStatus } from "../../domain/plans";
import type { AppNotification, User } from "../../domain/types";
import { LEARNER_STAGE_LIST, useLearnerStage } from "../../lib/learner-stage";
import { ContactFormClient } from "../landing/ContactFormClient";
import { BackButton } from "./BackButton";
import { ExploreMenu } from "./ExploreMenu";
import { PricingPlansSection } from "./PricingPlansSection";
import { RoleLoopGuideAgent } from "./RoleLoopGuideAgent";
import { RoleLoopBrand } from "./RoleLoopLogo";
import { useScreenTransition } from "./ScreenLoader";
import { SESSION_AUTH_EVENT } from "./SessionGuard";
import { useDialogFocusTrap } from "./useDialogFocusTrap";
import { RoleLoopSticker } from "./RoleLoopSticker";
import { ThemeToggle, Label, Mark } from "./ui";

function getMainProjectName(raw: string): string {
  const strippedPrefix = raw.replace(/^Project\s+\d+\/\d+\s*[·\-]\s*/i, "").trim();
  const afterSquad =
    /\bSquad\b/i.test(strippedPrefix) && strippedPrefix.includes("·")
      ? strippedPrefix.split("·").slice(1).join("·").trim()
      : strippedPrefix;
  const mainName = afterSquad.split(/\s*(?::|—)\s*/)[0]?.trim();
  return mainName || strippedPrefix || raw;
}

let appShellMountedOnce = false;

function readCachedUserAfterHydration(): User | null {
  if (!appShellMountedOnce || typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem("roleloop_user");
    return raw ? (JSON.parse(raw) as User) : null;
  } catch {
    return null;
  }
}

export function resolveAppShellPlanState(user: User | null | undefined): {
  planStatus: UserPlanStatus | null;
  isProLocked: boolean;
} {
  if (!user) {
    return { planStatus: null, isProLocked: true };
  }
  const planStatus = getUserPlanStatus(user);
  return {
    planStatus,
    isProLocked: !planStatus.hasProAccess,
  };
}

export interface AppShellProps {
  groupId?: string;
  groupName?: string;
  phaseNumber?: number;
  sprintNumber?: number;
  activeRoleLabel?: string;
  activeRoleColor?: string;
  portfolioUsername?: string;
  currentUser?: User | null;
  headerRight?: React.ReactNode;
  children: React.ReactNode;
}

type NavSection =
  | "HOME"
  | "MY WORK & REPORTS"
  | "LEARN & BUILD LABS"
  | "ACCOUNT & BILLING";

interface NavItem {
  href: string;
  label: string;
  icon: React.ElementType;
  color: string;
  section: NavSection;
  badge?: string;
  locked?: boolean;
}

function SidebarNavLinks({
  navItems,
  moreOpen,
  onToggleMore,
  onNavigate,
}: {
  navItems: NavItem[];
  moreOpen: boolean;
  onToggleMore: () => void;
  onNavigate: (href: string) => void;
}) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const tabParam = searchParams.get("tab");
  const { stage, setStage, meta } = useLearnerStage();

  const coreHrefs = new Set(meta.coreHrefs);
  const isCoreItem = (href: string) =>
    coreHrefs.has(href) ||
    (coreHrefs.has("/portfolio") && href.startsWith("/portfolio/"));
  const primaryLinks = navItems.filter((item) => isCoreItem(item.href));
  const advancedLinks = navItems.filter((item) => !isCoreItem(item.href));

  const renderLink = (item: NavItem) => {
    const Icon = item.icon;
    const isActive =
      item.href === "/"
        ? pathname === "/"
        : item.href === "/workspace?tab=roadmap"
          ? pathname === "/workspace" && tabParam === "roadmap"
          : item.href === "/workspace"
            ? pathname === "/workspace" && tabParam !== "roadmap"
            : pathname.startsWith(item.href);
    return (
      <Link
        key={item.href + item.label}
        href={item.href}
        onClick={() => onNavigate(item.href)}
        className={`flex items-center gap-2.5 rounded-[var(--r)] border-2 px-3 py-1.5 text-[13.5px] font-bold transition-colors no-underline ${
          isActive
            ? "border-[var(--ink)] bg-[var(--paper)] shadow-[var(--sh-sm)]"
            : "border-transparent hover:border-[var(--ink)] hover:bg-[var(--paper)] hover:shadow-[var(--sh-sm)]"
        }`}
      >
        <span
          className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-[var(--r-sm)] border transition-colors ${
            isActive
              ? "border-[var(--ink)] bg-[var(--accent)] text-white"
              : "border-[var(--line-mid)] bg-[var(--paper-2)] text-[var(--ink-2)]"
          }`}
        >
          <Icon className="h-4 w-4" />
        </span>
        <span className="min-w-0 flex-1 leading-snug">
          <span className="flex items-center justify-between gap-1.5">
            <span className="block truncate">{item.label}</span>
            {item.locked && (
              <span className="inline-flex items-center gap-0.5 rounded bg-[var(--paper-2)] border border-[var(--line-mid)] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[var(--ink-2)] shrink-0">
                <Lock className="h-3 w-3" />
                Pro
              </span>
            )}
          </span>
          {item.badge && (
            <span className="block font-mono text-[10.5px] font-bold text-[var(--ink-3)] truncate mt-0.5">
              {item.badge}
            </span>
          )}
        </span>
      </Link>
    );
  };

  return (
    <div className="space-y-2">
      {/* 3-Stage Adaptive Mode Switcher */}
      <div className="space-y-1">
        <p className="px-2.5 pt-0.5 text-[10px] font-extrabold uppercase tracking-wider text-[var(--ink-3)]">
          YOUR STAGE
        </p>
        <div
          role="tablist"
          aria-label="Learner stage mode"
          className="grid grid-cols-3 gap-1 rounded-[var(--r)] border border-[var(--line-mid)] bg-[var(--paper-2)] p-1"
        >
          {LEARNER_STAGE_LIST.map((s) => {
            const active = stage === s.id;
            return (
              <button
                key={s.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setStage(s.id)}
                className={`h-7 rounded-[var(--r-sm)] text-[10.5px] font-extrabold transition-colors cursor-pointer ${
                  active
                    ? "bg-[var(--accent)] text-white"
                    : "text-[var(--ink-2)] hover:text-[var(--ink)] hover:bg-[var(--surface)]"
                }`}
              >
                {s.shortLabel}
              </button>
            );
          })}
        </div>
      </div>

      <p className="px-2.5 pt-1 text-[10.5px] font-extrabold uppercase tracking-wider text-[var(--ink-3)]">
        RECOMMENDED FOR YOU
      </p>
      <div className="space-y-0.5">{primaryLinks.map(renderLink)}</div>

      <div className="pt-1.5 border-t border-[var(--line-soft)]">
        <button
          type="button"
          onClick={onToggleMore}
          aria-expanded={moreOpen}
          className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-[var(--r-sm)] text-[11px] font-extrabold uppercase tracking-wider text-[var(--ink-2)] hover:bg-[var(--paper)] cursor-pointer"
        >
          <span>All Other Tools ({advancedLinks.length})</span>
          <ChevronDown
            className={`h-3.5 w-3.5 transition-transform ${moreOpen ? "rotate-180" : ""}`}
          />
        </button>
        {moreOpen && <div className="mt-1 space-y-0.5">{advancedLinks.map(renderLink)}</div>}
      </div>
    </div>
  );
}

function getFallbackRouteForPath(pathname: string): string {
  if (pathname.startsWith("/flow") || pathname.startsWith("/tools")) {
    return "/workspace";
  }
  return "/";
}

export function AppShell({
  groupId = "group-alpha",
  groupName = "Squad Alpha · ShopFast",
  phaseNumber = 1,
  sprintNumber = 1,
  activeRoleLabel,
  activeRoleColor = "yellow",
  portfolioUsername = "priya_strict",
  currentUser,
  headerRight,
  children,
}: AppShellProps) {
  const pathname = usePathname();
  const { triggerScreenLoad } = useScreenTransition();
  const [savedUser, setSavedUser] = useState<User | null>(() =>
    readCachedUserAfterHydration()
  );
  const [mobileOpen, setMobileOpen] = useState(false);
  const [sidebarHidden, setSidebarHidden] = useState(false);
  const [moreToolsOpen, setMoreToolsOpen] = useState<boolean>(() => {
    if (!appShellMountedOnce || typeof window === "undefined") return false;
    try {
      const saved = window.sessionStorage.getItem("roleloop_more_tools_open");
      if (saved === "1") return true;
      const p = window.location.pathname;
      const t = new URLSearchParams(window.location.search).get("tab");
      return (
        p.startsWith("/flow") ||
        p.startsWith("/tools") ||
        (p === "/workspace" && t === "roadmap")
      );
    } catch {
      return false;
    }
  });
  const [navigating, setNavigating] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [upgradeModalOpen, setUpgradeModalOpen] = useState(false);
  const [upgradePricingCtx, setUpgradePricingCtx] = useState<{
    planStatus?: UserPlanStatus;
    razorpayConfigured?: boolean;
  } | null>(null);
  const [helpModalOpen, setHelpModalOpen] = useState(false);
  const upgradeDialogRef = useRef<HTMLDivElement | null>(null);
  const helpDialogRef = useRef<HTMLDivElement | null>(null);

  useDialogFocusTrap(upgradeModalOpen, upgradeDialogRef, undefined, () => setUpgradeModalOpen(false));
  useDialogFocusTrap(helpModalOpen, helpDialogRef, undefined, () => setHelpModalOpen(false));

  async function openUpgradeModal() {
    setUpgradeModalOpen(true);
    try {
      const res = await fetch("/api/pricing", { cache: "no-store" });
      if (res.ok) {
        const json = (await res.json()) as {
          planStatus?: UserPlanStatus;
          razorpayConfigured?: boolean;
        };
        setUpgradePricingCtx({
          planStatus: json.planStatus,
          razorpayConfigured: json.razorpayConfigured,
        });
      }
    } catch {
      // Keep fallback status from localStorage user
    }
  }

  useEffect(() => {
    try {
      setSidebarHidden(localStorage.getItem("roleloop_sidebar_hidden") === "1");
      const savedMore = window.sessionStorage.getItem("roleloop_more_tools_open");
      const t = new URLSearchParams(window.location.search).get("tab");
      const onAdvancedRoute =
        pathname.startsWith("/flow") ||
        pathname.startsWith("/tools") ||
        (pathname === "/workspace" && t === "roadmap");
      if (onAdvancedRoute) {
        setMoreToolsOpen(true);
        window.sessionStorage.setItem("roleloop_more_tools_open", "1");
      } else if (savedMore === "1") {
        setMoreToolsOpen(true);
      }
    } catch {
      // ignore storage errors
    }
  }, [pathname]);

  function toggleMoreTools() {
    const next = !moreToolsOpen;
    setMoreToolsOpen(next);
    try {
      window.sessionStorage.setItem("roleloop_more_tools_open", next ? "1" : "0");
    } catch {
      // ignore storage errors
    }
  }

  function toggleDesktopSidebar() {
    setSidebarHidden((prev) => {
      const next = !prev;
      try {
        localStorage.setItem("roleloop_sidebar_hidden", next ? "1" : "0");
      } catch {
        // ignore storage errors
      }
      return next;
    });
  }

  useEffect(() => {
    appShellMountedOnce = true;
    setNavigating(false);
    let cancelled = false;
    const syncSavedUser = () => {
      if (currentUser) {
        setSavedUser(currentUser);
        try {
          localStorage.setItem("roleloop_user", JSON.stringify(currentUser));
        } catch {
          // ignore storage errors
        }
        return;
      }
      try {
        const saved = localStorage.getItem("roleloop_user");
        const parsed = saved ? (JSON.parse(saved) as User) : null;
        setSavedUser(parsed);
      } catch {
        localStorage.removeItem("roleloop_user");
        setSavedUser(null);
      }
    };
    syncSavedUser();
    window.addEventListener(SESSION_AUTH_EVENT, syncSavedUser);

    if (!currentUser) {
      void fetch("/api/auth", { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : null))
        .then(
          (
            authData: {
              authenticated?: boolean;
              type?: string;
              user?: User;
            } | null
          ) => {
            if (cancelled || !authData) return;
            if (authData.authenticated && authData.type === "student" && authData.user) {
              setSavedUser(authData.user);
              try {
                localStorage.setItem("roleloop_user", JSON.stringify(authData.user));
              } catch {
                // ignore storage errors
              }
            } else if (authData.authenticated === false) {
              try {
                localStorage.removeItem("roleloop_user");
              } catch {
                // ignore storage errors
              }
              setSavedUser(null);
            }
          }
        )
        .catch(() => {});
    }

    const nowMs = Date.now();
    try {
      const cachedRaw = window.sessionStorage.getItem("roleloop_notifs_cache");
      if (cachedRaw) {
        const parsed = JSON.parse(cachedRaw) as { ts: number; items: AppNotification[] };
        if (nowMs - parsed.ts < 15_000) {
          setNotifications(parsed.items ?? []);
          return () => {
            cancelled = true;
            window.removeEventListener(SESSION_AUTH_EVENT, syncSavedUser);
          };
        }
      }
    } catch {
      // ignore storage errors
    }

    void fetch("/api/notifications", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { notifications?: AppNotification[] } | null) => {
        if (!cancelled && d) {
          const items = d.notifications ?? [];
          setNotifications(items);
          try {
            window.sessionStorage.setItem(
              "roleloop_notifs_cache",
              JSON.stringify({ ts: Date.now(), items })
            );
          } catch {
            // ignore storage errors
          }
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
      window.removeEventListener(SESSION_AUTH_EVENT, syncSavedUser);
    };
  }, [pathname, currentUser]);

  const unreadCount = notifications.filter((n) => !n.read).length;

  async function handleToggleNotif() {
    const next = !notifOpen;
    setNotifOpen(next);
    if (next && unreadCount > 0) {
      const res = await fetch("/api/notifications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      if (res.ok) {
        const d = (await res.json()) as { notifications?: AppNotification[] };
        setNotifications(d.notifications ?? []);
      }
    }
  }

  async function handleUniversalSignOut() {
    localStorage.removeItem("roleloop_user");
    localStorage.removeItem("roleloop_institute");
    localStorage.removeItem("roleloop_last_active");
    try {
      window.sessionStorage.removeItem("roleloop_workspace_cache_v1");
      window.sessionStorage.removeItem("roleloop_notifs_cache");
    } catch {
      // ignore storage errors
    }
    window.dispatchEvent(new Event(SESSION_AUTH_EVENT));
    await fetch("/api/auth", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "logout" }),
    });
    window.location.href = "/";
  }

  const effectiveUser = currentUser ?? savedUser;

  const effectivePortfolioUsername =
    portfolioUsername !== "priya_strict"
      ? portfolioUsername
      : effectiveUser?.githubUsername ?? portfolioUsername;

  const { planStatus: savedPlanStatus, isProLocked } =
    resolveAppShellPlanState(effectiveUser);

  const starterVisualAllowed = Boolean(savedPlanStatus?.canUseStarterVisualTrack);

  const navItems: NavItem[] = [
    { href: "/", label: "Lobby", icon: Layers, color: "yellow", section: "HOME" },
    {
      href: !isProLocked || starterVisualAllowed ? "/learn" : "/pricing?upgrade=pro",
      label: "Visual Learning Hub",
      icon: BookOpen,
      color: "pink",
      section: "LEARN & BUILD LABS",
      locked: isProLocked && !starterVisualAllowed,
      badge: isProLocked
        ? starterVisualAllowed
          ? "Track 1 Free (57 Lessons)"
          : "430 Lessons Locked"
        : undefined,
    },
    {
      href: "/ai-academy",
      label: "AI & Agentic AI",
      icon: Bot,
      color: "lavender",
      section: "LEARN & BUILD LABS",
      locked: false,
      badge: isProLocked ? "4 Free · 40 Lessons" : undefined,
    },
    {
      href: "/challenges",
      label: "Coding Arena",
      icon: Terminal,
      color: "cyan",
      section: "LEARN & BUILD LABS",
      locked: false,
      badge: isProLocked ? "15 Free · 360 Pro" : undefined,
    },
    {
      href: "/playground",
      label: "Coding Playground",
      icon: Code2,
      color: "cyan",
      section: "LEARN & BUILD LABS",
      badge: isProLocked ? "Browser IDE Free" : undefined,
    },
    {
      href: "/workspace",
      label: "My Role Workspace",
      icon: Kanban,
      color: "blue",
      section: "HOME",
      badge: isProLocked ? "Project 1 · Days 1–5" : undefined,
    },
    {
      href: isProLocked ? "/portfolio/priya_strict" : `/portfolio/${effectivePortfolioUsername}`,
      label: "Verified Portfolio",
      icon: Award,
      color: "acid",
      section: "MY WORK & REPORTS",
      locked: false,
      badge: isProLocked ? "Sample Preview" : undefined,
    },
    {
      href: isProLocked ? "/pricing?upgrade=pro" : "/flow",
      label: "Team Workflow",
      icon: GitBranch,
      color: "lavender",
      section: "MY WORK & REPORTS",
      locked: isProLocked,
      badge: isProLocked ? "14-Role Workflow Locked" : undefined,
    },
    {
      href: "/workspace?tab=roadmap",
      label: "125 Real Projects",
      icon: Map,
      color: "orange",
      section: "MY WORK & REPORTS",
      locked: isProLocked,
      badge: isProLocked ? "Project 1 Free · 2–125 🔒 Pro" : undefined,
    },
    {
      href: isProLocked ? "/pricing?upgrade=pro" : "/tools",
      label: "Company Tools",
      icon: Wrench,
      color: "blue",
      section: "LEARN & BUILD LABS",
      locked: isProLocked,
      badge: isProLocked ? "Tools Lab Locked" : undefined,
    },
    {
      href: "/interviews",
      label: "Fresher Interviews",
      icon: Briefcase,
      color: "blue",
      section: "MY WORK & REPORTS",
      badge: "4 Rounds · Tech to HR",
    },
    {
      href: "/qualifier",
      label: "Qualifier Test",
      icon: ClipboardCheck,
      color: "mint",
      section: "MY WORK & REPORTS",
      locked: isProLocked,
      badge: undefined,
    },
    {
      href: "/pricing",
      label: "Plan & Billing",
      icon: Sparkles,
      color: "yellow",
      section: "ACCOUNT & BILLING",
      badge: savedPlanStatus?.badgeLabel,
    },
  ];

  const sidebarContent = (
    <div className="flex h-full flex-col">
      <div className="h-[56px] px-3.5 border-b-2 border-[var(--ink)] flex items-center justify-between gap-2 shrink-0">
        <Link href="/" className="flex items-center no-underline shrink-0" aria-label="RoleLoop Home">
          <RoleLoopBrand size={28} />
        </Link>
        <button
          type="button"
          onClick={toggleDesktopSidebar}
          className="btn press hidden lg:inline-flex !h-9 !w-9 !p-0 shrink-0"
          aria-label="Hide menu"
          title="Hide menu"
        >
          <PanelLeftClose className="h-4.5 w-4.5" />
        </button>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="btn press lg:hidden !h-9 !w-9 !p-0 shrink-0"
          aria-label="Close navigation"
          title="Close navigation"
        >
          <X className="h-4.5 w-4.5" />
        </button>
      </div>

      <div className="rl-sidebar-scroll flex-1 overflow-y-auto overscroll-contain p-3 flex flex-col justify-between gap-2.5">
        <div className="space-y-2.5">
          <div className="rounded-[var(--r)] border border-[var(--line-mid)] bg-[var(--paper-2)] p-2.5 space-y-1">
            <div className="flex items-center justify-between gap-1.5">
              <Label className="!text-[10px]">Active Track</Label>
              <span className="inline-flex items-center gap-1 font-mono text-[10.5px] font-black text-[var(--ink-2)] whitespace-nowrap">
                {phaseNumber === 1 && sprintNumber === 1
                  ? "Project 1 · Week 1"
                  : `Project ${phaseNumber} · Week ${sprintNumber}`}
              </span>
            </div>
            <p
              className="text-[13.5px] font-extrabold leading-tight truncate text-[var(--ink)]"
              title={groupName}
            >
              {getMainProjectName(groupName)}
            </p>
          </div>

          <nav
            data-tour="tour-sidebar-nav"
            className="space-y-1.5"
            aria-label="Main navigation"
          >
            <Suspense fallback={null}>
              <SidebarNavLinks
                navItems={navItems}
                moreOpen={moreToolsOpen}
                onToggleMore={toggleMoreTools}
                onNavigate={(href) => {
                  setMobileOpen(false);
                  try {
                    window.sessionStorage.setItem("roleloop_has_navigated", "1");
                    const isAdvanced =
                      href.startsWith("/qualifier") ||
                      href.startsWith("/flow") ||
                      href.startsWith("/tools") ||
                      href.startsWith("/pricing") ||
                      href.includes("tab=roadmap");
                    if (isAdvanced) {
                      setMoreToolsOpen(true);
                      window.sessionStorage.setItem("roleloop_more_tools_open", "1");
                    }
                  } catch {
                    // ignore storage errors
                  }
                  const targetPath = href.split("?")[0];
                  if (targetPath !== pathname) {
                    setNavigating(true);
                    triggerScreenLoad();
                    setTimeout(() => setNavigating(false), 600);
                  }
                }}
              />
            </Suspense>
          </nav>
        </div>
      </div>

      {/* Pinned footer Need Help trigger -> opens in-app Contact Support popup without bottom dead gap */}
      <div className="shrink-0 border-t border-[var(--line-mid)] bg-[var(--surface)] p-3">
        <button
          type="button"
          onClick={() => {
            setMobileOpen(false);
            setHelpModalOpen(true);
          }}
          className="w-full flex items-center justify-between gap-2.5 rounded-[var(--r)] border border-[var(--line-mid)] bg-[var(--surface)] px-3 py-2 text-left hover:border-[var(--ink)] hover:bg-[var(--paper-2)] transition-colors cursor-pointer"
          aria-label="Need Help? Open Contact Support dialog"
        >
          <span className="flex items-center gap-2.5 min-w-0">
            <span className="relative flex h-2.5 w-2.5 shrink-0 items-center justify-center" aria-hidden="true">
              <span className="rl-help-dot-ring absolute inset-0 rounded-full bg-emerald-600" />
              <span className="rl-help-dot relative h-2.5 w-2.5 rounded-full bg-emerald-600" />
            </span>
            <span className="truncate text-[13px] font-black text-[var(--ink)]">Need Help?</span>
          </span>
          <span className="shrink-0 rounded-md border border-[var(--line-mid)] bg-[var(--paper-2)] px-2 py-0.5 font-mono text-[10px] font-black uppercase tracking-wider text-[var(--ink-2)]">
            Contact
          </span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-dvh bg-[var(--paper)] text-[var(--ink)] flex overflow-x-clip">
      {/* Desktop 264px Sidebar (collapsible via sidebar header Hide button) */}
      {!sidebarHidden && (
        <aside
          className="hidden lg:block print:hidden shrink-0 border-r-2 border-[var(--ink)] bg-[var(--surface)]"
          style={{ width: "var(--sidebar-width)" }}
        >
          <div className="sticky top-0 h-dvh">
            {sidebarContent}
          </div>
        </aside>
      )}

      {/* Mobile & Tablet Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/40"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 w-[min(312px,86vw)] h-dvh border-r-2 border-[var(--ink)] bg-[var(--surface)] pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col relative">
        {navigating && (
          <div className="fixed top-0 left-0 right-0 z-50 h-1 bg-[var(--accent)] animate-pulse" />
        )}
        {/* Sticky Responsive Header (56px single row across Mobile, Tablet & Desktop) */}
        <header
          className="sticky top-0 z-40 print:hidden flex flex-nowrap items-center justify-between gap-1.5 sm:gap-2 border-b-2 border-[var(--ink)] bg-[var(--surface)] px-2 sm:px-6 h-[56px] pt-[env(safe-area-inset-top)]"
        >
          <div className="flex items-center gap-1 sm:gap-2.5 min-w-0 flex-1">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="btn press lg:hidden !h-8 sm:!h-10 !px-2 sm:!px-3 shrink-0"
              aria-label="Open navigation"
            >
              <Menu className="h-4 w-4 sm:h-4.5 sm:w-4.5" />
            </button>
            {sidebarHidden && (
              <button
                type="button"
                onClick={toggleDesktopSidebar}
                className="btn press hidden lg:inline-flex !h-10 !px-3 shrink-0"
                aria-label="Show menu"
                title="Show menu"
              >
                <PanelLeftOpen className="h-4.5 w-4.5" />
              </button>
            )}
            {pathname !== "/" && (
              <BackButton
                fallbackHref={getFallbackRouteForPath(pathname)}
                label="Back"
                hideLabelOnMobile
              />
            )}
            <Link
              href="/"
              className={`${sidebarHidden ? "inline-flex" : "lg:hidden inline-flex"} items-center no-underline shrink-0`}
              aria-label="RoleLoop Home"
            >
              <RoleLoopBrand
                size={22}
                compact
                hideWordmarkOnXs
              />
            </Link>
            <ExploreMenu
              portfolioHref={
                isProLocked ? "/portfolio/priya_strict" : `/portfolio/${effectivePortfolioUsername}`
              }
            />
            {activeRoleLabel && (
              <Mark color={activeRoleColor} className="hidden lg:inline-flex !text-[12px] !py-1.5 !px-3 whitespace-nowrap truncate max-w-[260px]">
                {activeRoleLabel}
              </Mark>
            )}
            {navigating && (
              <span className="inline-flex items-center gap-1.5 text-[13px] font-bold text-[var(--accent)] shrink-0">
                <Loader2 className="h-4 w-4 animate-spin" />
                <span className="hidden sm:inline">Loading...</span>
              </span>
            )}
          </div>

          <div className="flex items-center gap-1 sm:gap-2 shrink-0 relative">
            {effectiveUser && effectiveUser.userType === "student" && (
              savedPlanStatus?.tier === "pro" ? (
                <Link
                  href="/pricing"
                  className="hidden sm:inline-flex items-center gap-1.5 rounded-[var(--r-sm)] border border-[#12804a]/40 bg-[#12804a]/10 px-2.5 py-1.5 text-[12px] font-black text-[#12804a] dark:text-[#6ee7b7] hover:bg-[#12804a]/15 no-underline whitespace-nowrap shrink-0"
                >
                  <Sparkles className="h-3.5 w-3.5 shrink-0" />
                  <span>Pro Active ✓</span>
                </Link>
              ) : (
                <button
                  type="button"
                  onClick={() => void openUpgradeModal()}
                  aria-label="Switch to Pro Paid Plan"
                  className="press inline-flex items-center gap-1 rounded-[var(--r-sm)] border-2 border-[var(--ink)] bg-[var(--yellow)] px-2 sm:px-2.5 py-1 text-[11px] sm:text-[12px] font-black text-[#111] whitespace-nowrap shrink-0 !h-8 sm:!h-10 hover:opacity-95"
                >
                  <Sparkles className="h-3.5 w-3.5 sm:h-4 sm:w-4 shrink-0" />
                  {savedPlanStatus?.tier === "free_trial" && (
                    <span className="hidden lg:inline">
                      {savedPlanStatus.trialDaysLeft}d Trial ·
                    </span>
                  )}
                  <span className="hidden min-[440px]:inline">Switch to Pro</span>
                  <span className="min-[440px]:hidden">Pro</span>
                </button>
              )
            )}
            {headerRight}
            <button
              type="button"
              onClick={() => void handleToggleNotif()}
              className="btn press !h-8 sm:!h-10 !px-2 sm:!px-3 relative"
              aria-label="Notifications"
            >
              <Bell className="h-4.5 w-4.5" />
              {unreadCount > 0 && (
                <span className="ml-1 rounded-full bg-[#d4291b] text-white px-1.5 text-[11px] font-black">
                  {unreadCount}
                </span>
              )}
            </button>
            {notifOpen && (
              <div className="card max-sm:fixed max-sm:left-4 max-sm:right-4 max-sm:top-16 sm:absolute sm:right-0 sm:top-12 sm:w-80 p-3.5 space-y-2 z-50">
                <Label>Notifications</Label>
                {notifications.length === 0 ? (
                  <div className="flex flex-col items-center gap-2 py-3 text-center">
                    <RoleLoopSticker name="empty-inbox" size={52} />
                    <p className="text-xs font-semibold text-[var(--ink-3)]">No notifications yet.</p>
                  </div>
                ) : (
                  notifications.slice(0, 5).map((n) => (
                    <div
                      key={n.id}
                      className="rounded-[var(--r-sm)] border border-[var(--line-mid)] bg-[var(--paper)] p-2.5 text-xs space-y-0.5"
                    >
                      <p className="font-extrabold">{n.title}</p>
                      <p className="text-[var(--ink-2)]">{n.message}</p>
                    </div>
                  ))
                )}
              </div>
            )}
            <ThemeToggle className="!h-8 sm:!h-10 !px-2 sm:!px-3 text-xs sm:text-[13px]" />
            {pathname !== "/" && (
              <button
                type="button"
                onClick={() => void handleUniversalSignOut()}
                className="btn press !h-8 sm:!h-10 !px-2 sm:!px-3 text-xs sm:text-[13px] font-bold"
                title="Sign Out"
                aria-label="Sign Out"
              >
                <LogOut className="h-4 w-4 shrink-0" />
                <span className="hidden lg:inline">Sign Out</span>
              </button>
            )}
          </div>
        </header>

        <main key={pathname} className="rl-page-enter flex-1 p-3 pb-24 sm:p-4 sm:pb-24 lg:p-5 lg:pb-24 max-w-[1480px] w-full mx-auto min-w-0">
          {children}
        </main>
      </div>

      {upgradeModalOpen && (
        <div
          ref={upgradeDialogRef}
          tabIndex={-1}
          role="dialog"
          aria-modal="true"
          aria-label="Upgrade to RoleLoop Pro"
          className="fixed inset-0 z-[90] flex items-start sm:items-center justify-center bg-[var(--ink)]/45 backdrop-blur-md p-2.5 sm:p-5 overflow-y-auto"
          onClick={(e) => {
            if (e.target === e.currentTarget) setUpgradeModalOpen(false);
          }}
        >
          <div className="w-full max-w-4xl rounded-[var(--r-lg)] border-2 border-[var(--ink)] bg-[var(--paper)] p-3.5 sm:p-5 shadow-[var(--sh-xl)] space-y-3 my-auto">
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-[var(--line-soft)]">
              <Mark color="yellow">Switch to RoleLoop Pro · Razorpay Checkout</Mark>
              <button
                type="button"
                onClick={() => setUpgradeModalOpen(false)}
                aria-label="Close upgrade popup"
                className="btn press !h-7 !w-7 !p-0"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <PricingPlansSection
              compactHeader
              highlightPro
              currentUser={savedUser}
              planStatus={upgradePricingCtx?.planStatus ?? savedPlanStatus}
              razorpayConfigured={upgradePricingCtx?.razorpayConfigured ?? true}
              redirectPathAfterUpgrade={null}
              onPaymentSuccess={(updatedUser, nextStatus) => {
                if (updatedUser) setSavedUser(updatedUser);
                if (nextStatus) {
                  setUpgradePricingCtx((prev) => ({
                    razorpayConfigured: prev?.razorpayConfigured ?? true,
                    planStatus: nextStatus,
                  }));
                }
                if (updatedUser) {
                  window.setTimeout(() => {
                    window.location.reload();
                  }, 650);
                }
              }}
            />
          </div>
        </div>
      )}

      {helpModalOpen && (
        <div
          ref={helpDialogRef}
          tabIndex={-1}
          role="dialog"
          aria-modal="true"
          aria-label="Contact RoleLoop Support"
          className="fixed inset-0 z-[90] flex items-start sm:items-center justify-center bg-[var(--ink)]/45 backdrop-blur-md p-2.5 sm:p-5 overflow-y-auto"
          onClick={(e) => {
            if (e.target === e.currentTarget) setHelpModalOpen(false);
          }}
        >
          <div className="relative w-full max-w-2xl rounded-[var(--r-lg)] border-2 border-[var(--ink)] bg-[var(--paper)] shadow-2xl overflow-hidden my-auto">
            <div className="flex items-start justify-between gap-4 border-b border-[var(--line)] bg-[var(--paper-2)] px-4 sm:px-6 py-4">
              <div className="space-y-1">
                <span className="inline-flex items-center gap-2 font-mono text-[11px] font-black uppercase tracking-wider text-emerald-700">
                  <span className="h-2 w-2 rounded-full bg-emerald-600" />
                  Support Desk
                </span>
                <h2 className="text-lg sm:text-xl font-extrabold text-[var(--ink)] tracking-tight">
                  Contact RoleLoop Support
                </h2>
                <p className="text-xs text-[var(--ink-2)] flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span>Questions, bug reports, or college billing? Email</span>
                  <a
                    href="mailto:support@roleloop.in"
                    className="inline-flex items-center gap-1 font-extrabold text-[var(--ink)] underline hover:text-[var(--accent)]"
                  >
                    <Mail className="h-3.5 w-3.5 shrink-0" />
                    support@roleloop.in
                  </a>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setHelpModalOpen(false)}
                className="btn-ghost !p-2 shrink-0"
                aria-label="Close contact support modal"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="p-4 sm:p-6 max-h-[75dvh] overflow-y-auto rl-sidebar-scroll space-y-4">
              <ContactFormClient />
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs text-[var(--ink-3)]">
                <span>Usually responds within 1 business day.</span>
                <Link
                  href="/contact"
                  onClick={() => setHelpModalOpen(false)}
                  className="inline-flex items-center gap-1 font-bold text-[var(--ink)] hover:text-[var(--accent)] no-underline"
                >
                  Open full Contact page
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      )}
      <RoleLoopGuideAgent
        userContext={{
          studentName: effectiveUser?.name,
          activeRoleName: activeRoleLabel,
          projectNumber: phaseNumber,
          isPro: !isProLocked,
        }}
        onOpenSupport={() => setHelpModalOpen(true)}
        onOpenPricing={() => void openUpgradeModal()}
      />
    </div>
  );
}
