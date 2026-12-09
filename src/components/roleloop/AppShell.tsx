"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { ArrowUpRight, Award, Bell, BookOpen, ChevronDown, Code2, GitBranch, Kanban, Layers, Loader2, Lock, LogOut, Mail, Map, Menu, PanelLeftClose, PanelLeftOpen, Sparkles, Wrench, X } from "lucide-react";
import { getUserPlanStatus, type UserPlanStatus } from "../../domain/plans";
import type { AppNotification, User } from "../../domain/types";
import { ContactFormClient } from "../landing/ContactFormClient";
import { BackButton } from "./BackButton";
import { PricingPlansSection } from "./PricingPlansSection";
import { RoleLoopBrand } from "./RoleLoopLogo";
import { useScreenTransition } from "./ScreenLoader";
import { SESSION_AUTH_EVENT } from "./SessionGuard";
import { Label, Mark, ThemeToggle } from "./ui";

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
  viewMode,
  moreOpen,
  onToggleMore,
  onNavigate,
}: {
  navItems: NavItem[];
  viewMode: "simple" | "full";
  moreOpen: boolean;
  onToggleMore: () => void;
  onNavigate: (href: string) => void;
}) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const tabParam = searchParams.get("tab");

  if (viewMode === "simple") {
    const coreHrefs = new Set([
      "/",
      "/learn",
      "/playground",
      "/workspace",
      "/portfolio",
    ]);
    const isCoreItem = (href: string) =>
      coreHrefs.has(href) || href.startsWith("/portfolio/");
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
          prefetch={false}
          onClick={() => onNavigate(item.href)}
          className={`press flex items-center gap-2.5 rounded-[var(--r)] border-2 px-3 py-1.5 text-[13.5px] font-bold transition-colors no-underline ${
            isActive
              ? "border-[var(--ink)] bg-[var(--paper)] shadow-[var(--sh-sm)]"
              : "border-transparent hover:border-[var(--ink)] hover:bg-[var(--paper)]"
          }`}
        >
          <span
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[var(--r-sm)] border-2 border-[var(--ink)]"
            style={{ backgroundColor: `var(--${item.color})`, color: "#111" }}
          >
            <Icon className="h-4 w-4" />
          </span>
          <span className="min-w-0 flex-1 leading-snug">
            <span className="flex items-center justify-between gap-1.5">
              <span className="block truncate">{item.label}</span>
              {item.locked && (
                <span className="inline-flex items-center gap-0.5 rounded bg-[var(--yellow)] border border-[var(--ink)] px-1.5 py-0.5 font-mono text-[10px] font-black text-[#111] shrink-0">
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
      <div className="space-y-1.5">
        <p className="px-2.5 pt-0.5 text-[10.5px] font-extrabold uppercase tracking-wider text-[var(--ink-3)]">
          ESSENTIAL 5 STEPS
        </p>
        <div className="space-y-0.5">{primaryLinks.map(renderLink)}</div>

        <div className="pt-1.5 border-t border-[var(--line-soft)]">
          <button
            type="button"
            onClick={onToggleMore}
            aria-expanded={moreOpen}
            className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-[var(--r-sm)] text-[11px] font-extrabold uppercase tracking-wider text-[var(--ink-2)] hover:bg-[var(--paper)] cursor-pointer"
          >
            <span>More Company Tools ({advancedLinks.length})</span>
            <ChevronDown
              className={`h-3.5 w-3.5 transition-transform ${moreOpen ? "rotate-180" : ""}`}
            />
          </button>
          {moreOpen && <div className="mt-1 space-y-0.5">{advancedLinks.map(renderLink)}</div>}
        </div>
      </div>
    );
  }

  const sections: NavSection[] = [
    "HOME",
    "MY WORK & REPORTS",
    "LEARN & BUILD LABS",
    "ACCOUNT & BILLING",
  ];

  return (
    <div className="space-y-1.5">
      {sections.map((sectionName) => {
        const group = navItems.filter((item) => item.section === sectionName);
        if (group.length === 0) return null;
        return (
          <div key={sectionName} className="space-y-0.5">
            <p className="px-2.5 pt-0.5 text-[10.5px] font-extrabold uppercase tracking-wider text-[var(--ink-3)]">
              {sectionName}
            </p>
            {group.map((item) => {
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
                  key={item.href}
                  href={item.href}
                  prefetch={false}
                  onClick={() => onNavigate(item.href)}
                  className={`press flex items-center gap-2.5 rounded-[var(--r)] border-2 px-3 py-1.5 text-[13.5px] font-bold transition-colors no-underline ${
                    isActive
                      ? "border-[var(--ink)] bg-[var(--paper)] shadow-[var(--sh-sm)]"
                      : "border-transparent hover:border-[var(--ink)] hover:bg-[var(--paper)]"
                  }`}
                >
                  <span
                    className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[var(--r-sm)] border-2 border-[var(--ink)]"
                    style={{ backgroundColor: `var(--${item.color})`, color: "#111" }}
                  >
                    <Icon className="h-4 w-4" />
                  </span>
                  <span className="min-w-0 flex-1 leading-snug">
                    <span className="flex items-center justify-between gap-1.5">
                      <span className="block truncate">{item.label}</span>
                      {item.locked && (
                        <span className="inline-flex items-center gap-0.5 rounded bg-[var(--yellow)] border border-[var(--ink)] px-1.5 py-0.5 font-mono text-[10px] font-black text-[#111] shrink-0">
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
            })}
          </div>
        );
      })}
    </div>
  );
}

export function AppShell({
  groupId = "group-alpha",
  groupName = "Squad Alpha · ShopFast",
  phaseNumber = 1,
  sprintNumber = 1,
  activeRoleLabel,
  activeRoleColor = "yellow",
  portfolioUsername = "aarav_fe",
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
  const [viewMode, setViewMode] = useState<"simple" | "full">("simple");
  const [moreToolsOpen, setMoreToolsOpen] = useState(false);
  const [navigating, setNavigating] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [upgradeModalOpen, setUpgradeModalOpen] = useState(false);
  const [upgradePricingCtx, setUpgradePricingCtx] = useState<{
    planStatus?: UserPlanStatus;
    razorpayConfigured?: boolean;
  } | null>(null);
  const [helpModalOpen, setHelpModalOpen] = useState(false);

  useEffect(() => {
    if (!upgradeModalOpen && !helpModalOpen) return;
    function onEsc(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setUpgradeModalOpen(false);
        setHelpModalOpen(false);
      }
    }
    window.addEventListener("keydown", onEsc);
    return () => window.removeEventListener("keydown", onEsc);
  }, [upgradeModalOpen, helpModalOpen]);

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
      const savedMode = localStorage.getItem("roleloop_view_mode");
      if (savedMode === "simple" || savedMode === "full") {
        setViewMode(savedMode);
      }
    } catch {
      // ignore storage errors
    }
    const syncViewMode = () => {
      try {
        const m = localStorage.getItem("roleloop_view_mode");
        if (m === "simple" || m === "full") setViewMode(m);
      } catch {
        // ignore
      }
    };
    window.addEventListener("roleloop:view-mode", syncViewMode);
    return () => window.removeEventListener("roleloop:view-mode", syncViewMode);
  }, []);

  function switchViewMode(nextMode: "simple" | "full") {
    setViewMode(nextMode);
    try {
      localStorage.setItem("roleloop_view_mode", nextMode);
    } catch {
      // ignore storage errors
    }
    window.dispatchEvent(new Event("roleloop:view-mode"));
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

    void fetch("/api/notifications", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { notifications?: AppNotification[] } | null) => {
        if (!cancelled && d) setNotifications(d.notifications ?? []);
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
    portfolioUsername !== "aarav_fe"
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
          : "414 Lessons Locked"
        : undefined,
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
      label: "Delivery Flow",
      icon: GitBranch,
      color: "lavender",
      section: "MY WORK & REPORTS",
      locked: isProLocked,
      badge: isProLocked ? "14-Role Pipeline Locked" : undefined,
    },
    {
      href: "/workspace?tab=roadmap",
      label: "100-Project Roadmap",
      icon: Map,
      color: "orange",
      section: "MY WORK & REPORTS",
      locked: isProLocked,
      badge: isProLocked ? "Project 1 Free · 2–100 🔒 Pro" : undefined,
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
          <div className="rounded-[var(--r)] border border-[var(--line-mid)] bg-[var(--paper-2)] p-2.5 space-y-1.5">
            <div className="flex items-center justify-between gap-1.5">
              <Label className="!text-[10px]">Active Track</Label>
              <span className="inline-flex items-center gap-1 font-mono text-[10.5px] font-black text-[var(--ink-2)] whitespace-nowrap">
                {viewMode === "simple"
                  ? phaseNumber === 1 && sprintNumber === 1
                    ? "Project 1 · Week 1"
                    : `Project ${phaseNumber} · Week ${sprintNumber}`
                  : `P${phaseNumber}/100 · S${sprintNumber}/5`}
              </span>
            </div>
            <p
              className="text-[13.5px] font-extrabold leading-tight truncate text-[var(--ink)]"
              title={groupName}
            >
              {getMainProjectName(groupName)}
            </p>
            <div className="grid grid-cols-2 gap-1 pt-0.5" role="group" aria-label="Sidebar View Mode">
              <button
                type="button"
                onClick={() => switchViewMode("simple")}
                className={`rounded-[var(--r-sm)] border px-1.5 py-1 text-[10px] font-extrabold transition-colors cursor-pointer ${
                  viewMode === "simple"
                    ? "border-[var(--ink)] bg-[var(--yellow)] text-[#111]"
                    : "border-[var(--line-mid)] bg-[var(--surface)] text-[var(--ink-2)]"
                }`}
              >
                Simple View
              </button>
              <button
                type="button"
                onClick={() => switchViewMode("full")}
                className={`rounded-[var(--r-sm)] border px-1.5 py-1 text-[10px] font-extrabold transition-colors cursor-pointer ${
                  viewMode === "full"
                    ? "border-[var(--ink)] bg-[var(--ink)] text-[var(--surface)]"
                    : "border-[var(--line-mid)] bg-[var(--surface)] text-[var(--ink-2)]"
                }`}
              >
                Full Company View
              </button>
            </div>
          </div>

          <nav
            data-tour="tour-sidebar-nav"
            className="space-y-1.5"
            aria-label="Main navigation"
          >
            <Suspense fallback={null}>
              <SidebarNavLinks
                navItems={navItems}
                viewMode={viewMode}
                moreOpen={moreToolsOpen}
                onToggleMore={() => setMoreToolsOpen((v) => !v)}
                onNavigate={(href) => {
                  setMobileOpen(false);
                  try {
                    window.sessionStorage.setItem("roleloop_has_navigated", "1");
                  } catch {
                    // ignore storage errors
                  }
                  const targetPath = href.split("?")[0];
                  if (targetPath !== pathname) {
                    setNavigating(true);
                    triggerScreenLoad();
                    setTimeout(() => setNavigating(false), 1800);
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
          className="press w-full flex items-center justify-between gap-2.5 rounded-[var(--r)] border-2 border-[var(--ink)] bg-[var(--yellow)] px-3 py-2 text-left shadow-[2px_2px_0_var(--ink)] transition-transform cursor-pointer"
          aria-label="Need Help? Open Contact Support dialog"
        >
          <span className="flex items-center gap-2.5 min-w-0">
            <span className="relative flex h-2.5 w-2.5 shrink-0 items-center justify-center" aria-hidden="true">
              <span className="rl-help-dot-ring absolute inset-0 rounded-full bg-emerald-600" />
              <span className="rl-help-dot relative h-2.5 w-2.5 rounded-full bg-emerald-600" />
            </span>
            <span className="truncate text-[13px] font-black text-[#111]">Need Help?</span>
          </span>
          <span className="shrink-0 rounded-md border border-[var(--ink)] bg-[var(--paper)] px-2 py-0.5 font-mono text-[10px] font-black uppercase tracking-wider text-[var(--ink)]">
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
          <div className="flex items-center gap-1 sm:gap-2.5 min-w-0 flex-1 overflow-hidden">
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
                fallbackHref={pathname === "/workspace" ? "/" : "/workspace"}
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
                  className="hidden sm:inline-flex items-center gap-1.5 rounded-[var(--r-sm)] border-2 border-[var(--ink)] bg-[var(--acid)] px-2.5 py-1.5 text-[12px] font-black text-[#111] no-underline whitespace-nowrap shrink-0"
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
                  <p className="text-xs text-[var(--ink-3)]">No notifications yet.</p>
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
            <ThemeToggle className="!h-9 sm:!h-10 !px-3 text-[13px]" />
            {pathname !== "/" && (
              <button
                type="button"
                onClick={() => void handleUniversalSignOut()}
                className="btn press !h-9 sm:!h-10 !px-2.5 sm:!px-3 text-[13px] font-bold"
                title="Sign Out"
                aria-label="Sign Out"
              >
                <LogOut className="h-4 w-4 shrink-0" />
                <span className="hidden lg:inline">Sign Out</span>
              </button>
            )}
          </div>
        </header>

        <main className="flex-1 p-3 sm:p-4 lg:p-5 max-w-[1480px] w-full mx-auto min-w-0">
          {children}
        </main>
      </div>

      {upgradeModalOpen && (
        <div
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
                if (updatedUser && !updatedUser.isSandboxTester && !updatedUser.isDemoAdvanceEnabled) {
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
    </div>
  );
}
