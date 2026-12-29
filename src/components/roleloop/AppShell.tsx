"use client";

import React, { Suspense, useEffect, useLayoutEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { ArrowUpRight, Award, Bell, BookOpen, Bot, Briefcase, ChevronDown, ChevronRight, ClipboardCheck, Clock, Code2, Download, FolderKanban, GraduationCap, HelpCircle, Home, KeyRound, Layers, Loader2, Lock, LogOut, Mail, Menu, Mic, PanelLeftClose, PanelLeftOpen, Puzzle, Search, ShieldCheck, Sparkles, Terminal, Trophy, User as UserIcon, Users, Workflow, Wrench, X } from "lucide-react";
import { getUserPlanStatus, type UserPlanStatus } from "../../domain/plans";
import { shouldShowVoiceTeacher, VOICE_TEACHER_NAME } from "../../domain/voice-teacher";
import { SESSION_ACTIVITY_EVENT } from "./SessionGuard";
import { TOTAL_VISUAL_LESSONS, VISUAL_TRACK_CATALOG } from "../../domain/visual-syllabus/catalog";
import {
  formatIdleCountdown,
  getIdleWarningRemainingMs,
  IDLE_HEARTBEAT_INTERVAL_MS,
  IDLE_TIMEOUT_MS,
  IDLE_WARNING_GRACE_MS,
  isPublicUnauthenticatedPath,
  shouldAutoLogoutFromIdleWarning,
  shouldTriggerIdleLogout,
} from "../../domain/session-idle";
import type { AppNotification, User } from "../../domain/types";
import { clearAllClientSessionData } from "@/lib/client-logout-cleanup";
import { BackButton } from "./BackButton";
import { PWA_INSTALL_TRIGGER_EVENT } from "./PwaInstallPrompt";
import {
  checkPwaInstalledAsync,
  isPwaInstalledSync,
  PWA_INSTALLED_EVENT,
} from "@/lib/pwa-install-state";
import { RoleLoopBrand } from "./RoleLoopLogo";
import type { IsoIconName } from "./RoleLoopIsoIcon";
import { AppIconTile, type AppIconName } from "./AppIconTile";
import { AnimatedEmptyState } from "../ui/AnimatedEmptyState";
import { ElasticScrollArea } from "../ui/ElasticScrollArea";
import { SwipeActionRow } from "../ui/SwipeActionRow";
import {
  getRoadmapGateCopy,
  isRoadmapGatedPath,
  OPEN_ROADMAP_PICKER_EVENT,
  RoadmapGateModal,
} from "./RoadmapGateModal";
import { OPEN_SMART_SEARCH_EVENT } from "./SmartSearchPalette";
import { filterRoleLoopCatalog, type SearchCatalogItem } from "@/lib/smart-search";
import { useScreenTransition } from "./ScreenLoader";
import { SESSION_AUTH_EVENT } from "./SessionGuard";
import { useDialogFocusTrap } from "./useDialogFocusTrap";
import { ThemeToggle, Label, Mark } from "./ui";
import {
  formatStudyYearLabel,
  getRoadmapTrack,
  inferStudyProfile,
  readLocalStudyProfile,
  STUDY_PROFILE_UPDATED_EVENT,
  type StudyProfile,
} from "../../domain/year-roadmaps";
import {
  AI_KEY_UPDATED_EVENT,
  OPEN_AI_KEY_MODAL_EVENT,
  type PersonalAiKeyMetaClient,
} from "./PersonalAiKeyModal";

const VOICE_TEACHER_TOGGLE_EVENT = "roleloop:toggle-voice-teacher";
const SIDEBAR_SCROLL_STORAGE_KEY = "roleloop_sidebar_scroll_top";
export const SET_SIDEBAR_HIDDEN_EVENT = "roleloop:set-sidebar-hidden";
export const SIDEBAR_STATE_EVENT = "roleloop:sidebar-state";

const ContactFormClient = dynamic(
  () => import("../landing/ContactFormClient").then((m) => m.ContactFormClient),
  { ssr: false }
);
const PricingPlansSection = dynamic(
  () => import("./PricingPlansSection").then((m) => m.PricingPlansSection),
  { ssr: false }
);
const PersonalAiKeyModal = dynamic(
  () => import("./PersonalAiKeyModal").then((m) => m.PersonalAiKeyModal),
  { ssr: false }
);
const DataPrivacyModal = dynamic(
  () => import("./DataPrivacyModal").then((m) => m.DataPrivacyModal),
  { ssr: false }
);

const AUTH_CACHE_TTL_MS = 45_000;
const NOTIFS_CACHE_TTL_MS = 45_000;
let authVerifyCache: { ts: number; user: User | null } | null = null;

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
  isoIcon?: IsoIconName;
  color: string;
  section: NavSection;
  badge?: string;
  locked?: boolean;
}

function rowCentre(list: HTMLElement, key: string | null): number | null {
  if (!key) return null;
  const escaped =
    typeof CSS !== "undefined" && typeof CSS.escape === "function"
      ? CSS.escape(key)
      : key.replace(/(["\\])/g, "\\$1");
  const row = list.querySelector<HTMLElement>(`[data-nav-key="${escaped}"]`);
  if (!row || !row.offsetHeight) return null;
  return row.getBoundingClientRect().top - list.getBoundingClientRect().top + row.offsetHeight / 2;
}

function getCatalogPathScore(
  query: string,
  item: NavItem,
  catalogItems: SearchCatalogItem[],
  negatedTokens: string[],
  terms: string[]
): number {
  const labelLower = item.label.toLowerCase();
  const qLower = query.trim().toLowerCase();
  const baseHref = item.href.split("?")[0];

  if (negatedTokens.some((tok) => labelLower.includes(tok))) {
    return -1;
  }

  let score = 0;
  if (labelLower === qLower) score += 20;
  else if (labelLower.startsWith(qLower)) score += 14;
  else if (labelLower.includes(qLower)) score += 10;

  const catalogIdx = catalogItems.findIndex(
    (c) =>
      c.href === item.href ||
      (c.href.split("?")[0] === baseHref &&
        !c.href.includes("?track=") &&
        !c.href.includes("?tool="))
  );
  if (catalogIdx !== -1) {
    score += Math.max(2, 12 - catalogIdx);
  }

  if (score === 0 && terms.length > 0) {
    if (terms.every((t) => labelLower.includes(t))) {
      score += 5;
    }
  }

  return score;
}

function SidebarNavLinks({
  navItems,
  pendingKey,
  onNavigate,
  searchQuery = "",
  onClearSearch,
  isProLocked = false,
  onFirstMatchChange,
}: {
  navItems: NavItem[];
  pendingKey?: string | null;
  onNavigate: (href: string, key?: string) => void | boolean;
  searchQuery?: string;
  onClearSearch?: () => void;
  isProLocked?: boolean;
  onFirstMatchChange?: (href: string | null) => void;
}) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const tabParam = searchParams.get("tab");

  const learnHrefs = new Set(["/learn", "/ai-academy", "/playground"]);
  const practiceHrefs = new Set([
    "/workspace",
    "/workspace?tab=roadmap",
    "/challenges",
    "/tools",
    "/flow",
  ]);
  const createHrefs = new Set(["/ai-studio", "/workflows", "/agent-guide"]);

  const learnOrder = [
    "Visual Learning Hub",
    "Coding Playground",
    "AI & Agentic AI",
  ];
  const learnLinks = navItems
    .filter((item) => learnHrefs.has(item.href) || learnOrder.includes(item.label))
    .sort((a, b) => {
      const ia = learnOrder.indexOf(a.label);
      const ib = learnOrder.indexOf(b.label);
      return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
    });
  const practiceOrder = [
    "My Projects",
    "My Team",
    "My Work",
    "Coding Arena",
    "Work Tools",
  ];
  const practiceLinks = navItems
    .filter(
      (item) =>
        practiceHrefs.has(item.href) ||
        practiceOrder.includes(item.label)
    )
    .sort((a, b) => {
      const ia = practiceOrder.indexOf(a.label);
      const ib = practiceOrder.indexOf(b.label);
      return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
    });
  const createOrder = ["AI Studio", "AI Workflows", "Agent Guide"];
  const createLinks = navItems
    .filter(
      (item) => createHrefs.has(item.href) || createOrder.includes(item.label)
    )
    .sort((a, b) => {
      const ia = createOrder.indexOf(a.label);
      const ib = createOrder.indexOf(b.label);
      return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
    });
  const hiredOrder = ["Qualifier Test", "Live Interview", "My Portfolio"];
  const hiredLinks = navItems
    .filter(
      (item) =>
        !learnLinks.includes(item) &&
        !practiceLinks.includes(item) &&
        !createLinks.includes(item) &&
        item.href !== "/pricing"
    )
    .sort((a, b) => {
      const ia = hiredOrder.indexOf(a.label);
      const ib = hiredOrder.indexOf(b.label);
      return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
    });

  const isHrefActive = (href: string) =>
    href === "/"
      ? pathname === "/"
      : href === "/workspace?tab=roadmap"
        ? pathname === "/workspace" && tabParam === "roadmap"
        : href === "/workspace"
          ? pathname === "/workspace" && tabParam !== "roadmap"
          : pathname.startsWith(href);

  const groups: Array<{
    label: string;
    Icon: React.ElementType;
    tone: string;
    links: NavItem[];
  }> = [
    {
      label: "Learn",
      Icon: BookOpen,
      tone: "#38bdf8",
      links: learnLinks,
    },
    {
      label: "Practice",
      Icon: Puzzle,
      tone: "#34d399",
      links: practiceLinks,
    },
    {
      label: "AI Suite",
      Icon: Sparkles,
      tone: "#a78bfa",
      links: createLinks,
    },
    {
      label: "Get Hired",
      Icon: Briefcase,
      tone: "#fbbf24",
      links: hiredLinks,
    },
  ];

  const HOME_TONE = "#818cf8";
  const toneOf = new Map<string, string>([["Home", HOME_TONE]]);
  for (const grp of groups) {
    for (const item of grp.links) {
      toneOf.set(item.label, grp.tone);
    }
  }

  const routeActiveKey =
    pathname === "/home"
      ? "Home"
      : groups.flatMap((g) => g.links).find((item) => isHrefActive(item.href))?.label ?? null;
  const activeKey = pendingKey ?? routeActiveKey;

  const [lastKey, setLastKey] = useState<string | null>(activeKey);
  const [flash, setFlash] = useState(0);
  if (lastKey !== activeKey) {
    setLastKey(activeKey);
    setFlash((n) => n + 1);
  }

  const listRef = useRef<HTMLDivElement | null>(null);
  const [dotPos, setDotPos] = useState<{ y: number; visible: boolean; animate: boolean }>({
    y: 0,
    visible: false,
    animate: false,
  });
  const hasShownDotRef = useRef(false);
  const activeKeyRef = useRef<string | null>(activeKey);
  activeKeyRef.current = activeKey;

  useLayoutEffect(() => {
    const list = listRef.current;
    if (!list) return;
    const y = rowCentre(list, activeKey);
    if (y === null) {
      hasShownDotRef.current = false;
      setDotPos((prev) => (prev.visible ? { ...prev, visible: false } : prev));
      return;
    }
    const shouldAnimate = hasShownDotRef.current;
    hasShownDotRef.current = true;
    setDotPos({ y, visible: true, animate: shouldAnimate });
  }, [activeKey, navItems.length]);

  useEffect(() => {
    const list = listRef.current;
    if (!list || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => {
      const y = rowCentre(list, activeKeyRef.current);
      if (y !== null) {
        hasShownDotRef.current = true;
        setDotPos({ y, visible: true, animate: false });
      }
    });
    ro.observe(list);
    return () => ro.disconnect();
  }, []);

  const activeTone = (activeKey && toneOf.get(activeKey)) || HOME_TONE;

  const renderLink = (item: NavItem, tone: string) => {
    const isActive = item.label === activeKey;
    const isPending = pendingKey === item.label;
    return (
      <Link
        key={item.href + item.label}
        href={item.href}
        data-nav-key={item.label}
        onClick={(e) => {
          if (onNavigate(item.href, item.label) === false) {
            e.preventDefault();
          }
        }}
        aria-current={isHrefActive(item.href) ? "page" : undefined}
        className={`group relative -ml-[11px] flex h-[34px] items-center justify-between gap-2 rounded-full pl-[24px] pr-3 text-[13px] leading-tight no-underline transition-[background-color,border-color,color,box-shadow] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] focus-visible:outline-2 focus-visible:outline-white/70 focus-visible:outline-offset-[-2px] ${
          isActive
            ? "border border-white/[0.18] bg-white/[0.11] font-semibold text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.18),0_4px_14px_-6px_rgba(0,0,0,0.45)] backdrop-blur-md"
            : "border border-transparent bg-transparent font-normal text-white/65 hover:bg-white/[0.05] hover:text-white"
        }`}
      >
        <span className="flex min-w-0 flex-1 items-center gap-2">
          <span className="relative min-w-0 truncate">
            {item.label}
            {isActive && flash > 0 && (
              <span
                key={flash}
                aria-hidden="true"
                className="nav-flash pointer-events-none absolute inset-0 truncate"
                style={{ color: tone }}
              >
                {item.label}
              </span>
            )}
          </span>
          {isPending && (
            <Loader2
              aria-hidden="true"
              className="h-3 w-3 shrink-0 animate-spin text-white/80"
            />
          )}
        </span>
        {item.locked && (
          <Lock
            aria-label="Pro feature"
            className={`h-3 w-3 shrink-0 ${
              isActive ? "text-white/70" : "text-white/40 group-hover:text-white/70"
            }`}
          />
        )}
      </Link>
    );
  };

  const isHomeSelected = activeKey === "Home";
  const isHomePending = pendingKey === "Home";
  const trimmedQuery = searchQuery.trim();
  const isFiltering = trimmedQuery.length > 0;

  const filterResult = isFiltering ? filterRoleLoopCatalog(trimmedQuery) : null;
  const negatedTokens =
    filterResult?.parsed.chips
      .filter((c) => c.negated)
      .map((c) => c.value.toLowerCase()) ?? [];
  const queryTerms = filterResult?.parsed.terms ?? [];
  const catalogMatches = filterResult?.items ?? [];

  const homeMatchScore = isFiltering
    ? getCatalogPathScore(
        trimmedQuery,
        {
          href: "/home",
          label: "Home",
          icon: Home,
          color: "indigo",
          section: "HOME",
        },
        catalogMatches,
        negatedTokens,
        queryTerms
      )
    : 1;

  const filteredGroups = isFiltering
    ? groups
        .map((grp) => ({
          ...grp,
          links: grp.links
            .map((item) => ({
              item,
              score: getCatalogPathScore(
                trimmedQuery,
                item,
                catalogMatches,
                negatedTokens,
                queryTerms
              ),
            }))
            .filter((entry) => entry.score > 0)
            .sort((a, b) => b.score - a.score)
            .map((entry) => entry.item),
        }))
        .filter((grp) => grp.links.length > 0)
    : groups;

  const pricingItem = navItems.find((item) => item.href === "/pricing");
  const showPricingMatch =
    isFiltering && pricingItem
      ? getCatalogPathScore(
          trimmedQuery,
          pricingItem,
          catalogMatches,
          negatedTokens,
          queryTerms
        ) > 0
      : false;

  const qWordBoundary = isFiltering
    ? new RegExp(`\\b${trimmedQuery.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i")
    : null;

  const extraSubMatches = isFiltering
    ? catalogMatches
        .filter((c) => {
          if (c.group !== "Visual Tracks" && c.group !== "Work Tools") return false;
          const lower = trimmedQuery.toLowerCase();
          const titleHit =
            c.title.toLowerCase().includes(lower) ||
            (qWordBoundary ? qWordBoundary.test(c.title) : false);
          const exactKeyword = c.keywords.some((k) => k.toLowerCase() === lower);
          return titleHit || exactKeyword;
        })
        .slice(0, 3)
        .map((c) => {
          const isFreeSql = c.id === "tr-sql";
          const locked = isProLocked && !isFreeSql;
          return {
            ...c,
            resolvedHref: locked ? "/pricing?upgrade=pro" : c.href,
            locked,
          };
        })
    : [];

  const showHomeInResults = !isFiltering || homeMatchScore > 0;
  const firstMatchHref = isFiltering
    ? (() => {
        const candidates: Array<{ href: string; score: number }> = [];
        if (homeMatchScore > 0) {
          candidates.push({ href: "/home", score: homeMatchScore });
        }
        for (const grp of groups) {
          for (const item of grp.links) {
            const score = getCatalogPathScore(
              trimmedQuery,
              item,
              catalogMatches,
              negatedTokens,
              queryTerms
            );
            if (score > 0) candidates.push({ href: item.href, score });
          }
        }
        if (showPricingMatch && pricingItem) {
          candidates.push({
            href: pricingItem.href,
            score: getCatalogPathScore(
              trimmedQuery,
              pricingItem,
              catalogMatches,
              negatedTokens,
              queryTerms
            ),
          });
        }
        for (const sub of extraSubMatches) {
          candidates.push({ href: sub.resolvedHref, score: 6 });
        }
        candidates.sort((a, b) => b.score - a.score);
        return candidates[0]?.href ?? null;
      })()
    : null;

  useEffect(() => {
    onFirstMatchChange?.(firstMatchHref);
  }, [firstMatchHref, onFirstMatchChange]);

  const totalMatches =
    (showHomeInResults ? 1 : 0) +
    filteredGroups.reduce((sum, g) => sum + g.links.length, 0) +
    (showPricingMatch ? 1 : 0) +
    extraSubMatches.length;

  const showGroupDot = dotPos.visible && !isHomeSelected && !isFiltering;

  return (
    <div ref={listRef} className="relative flex flex-col pb-4">
      {/* Single travelling glowing section dot aligned dead-center on the 19.5px guide rail */}
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute left-[16.5px] top-[-3.5px] z-10 h-[7px] w-[7px] rounded-full ${
          dotPos.animate
            ? "transition-[transform,opacity,background-color,box-shadow] duration-250 ease-[cubic-bezier(0.23,1,0.32,1)]"
            : "transition-[opacity,background-color,box-shadow] duration-150"
        }`}
        style={{
          transform: `translate3d(0, ${dotPos.y}px, 0) scale(${showGroupDot ? 1 : 0.4})`,
          opacity: showGroupDot ? 1 : 0,
          backgroundColor: activeTone,
          boxShadow: `0 0 10px ${activeTone}`,
        }}
      />

      {showHomeInResults && (
        <div role="group" aria-label="Overview" className="flex flex-col">
          <Link
            href="/home"
            data-nav-key="Home"
            onClick={() => onNavigate("/home", "Home")}
            aria-current={pathname === "/home" ? "page" : undefined}
            className={`group flex h-9 items-center gap-2.5 rounded-full px-3 text-[15px] font-bold tracking-[-0.01em] leading-tight no-underline transition-[background-color,border-color,color,box-shadow] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] focus-visible:outline-2 focus-visible:outline-white/70 focus-visible:outline-offset-[-2px] ${
              isHomeSelected
                ? "border border-white/[0.18] bg-white/[0.11] text-[#e0e7ff] shadow-[inset_0_1px_0_rgba(255,255,255,0.18),0_4px_14px_-6px_rgba(0,0,0,0.45)] backdrop-blur-md"
                : "border border-transparent bg-transparent text-[#a5b4fc] hover:bg-white/[0.05] hover:text-[#c7d2fe]"
            }`}
          >
            {isHomePending ? (
              <Loader2
                aria-hidden="true"
                className="h-[16px] w-[16px] shrink-0 animate-spin text-[#c7d2fe]"
              />
            ) : (
              <Home
                aria-hidden="true"
                className={`h-[16px] w-[16px] shrink-0 ${
                  isHomeSelected ? "text-[#a5b4fc]" : "text-[#818cf8] group-hover:text-[#a5b4fc]"
                }`}
              />
            )}
            <span className="relative min-w-0 truncate">
              Home
              {isHomeSelected && flash > 0 && (
                <span
                  key={flash}
                  aria-hidden="true"
                  className="nav-flash pointer-events-none absolute inset-0 truncate"
                  style={{ color: HOME_TONE }}
                >
                  Home
                </span>
              )}
            </span>
          </Link>
        </div>
      )}

      {filteredGroups.map((grp, grpIdx) => {
        if (grp.links.length === 0) return null;
        const GroupIcon = grp.Icon;
        return (
          <div
            key={grp.label}
            role="group"
            aria-label={grp.label}
            className={`${!showHomeInResults && grpIdx === 0 ? "mt-1" : "mt-5"} flex flex-col`}
          >
            <div className="mb-1 flex h-8 items-center gap-2.5 px-3 text-[15px] font-bold tracking-[-0.01em] text-white">
              <GroupIcon
                aria-hidden="true"
                className="h-[16px] w-[16px] shrink-0"
                style={{ color: grp.tone }}
              />
              <span className="truncate">{grp.label}</span>
            </div>
            <div className="relative ml-[19.5px] flex flex-col gap-0.5 border-l border-white/[0.10] pl-3">
              {grp.links.map((item) => renderLink(item, grp.tone))}
            </div>
          </div>
        );
      })}

      {isFiltering && showPricingMatch && pricingItem && (
        <div role="group" aria-label="Account" className="mt-5 flex flex-col">
          <div className="mb-1 flex h-8 items-center gap-2.5 px-3 text-[15px] font-bold tracking-[-0.01em] text-white">
            <Sparkles aria-hidden="true" className="h-[16px] w-[16px] shrink-0 text-[#fbbf24]" />
            <span className="truncate">Billing</span>
          </div>
          <div className="relative ml-[19.5px] flex flex-col gap-0.5 border-l border-white/[0.10] pl-3">
            {renderLink(pricingItem, "#fbbf24")}
          </div>
        </div>
      )}

      {isFiltering && extraSubMatches.length > 0 && (
        <div role="group" aria-label="Matching topics and tools" className="mt-5 flex flex-col">
          <div className="mb-1 flex h-8 items-center gap-2.5 px-3 text-[13px] font-bold tracking-[-0.01em] text-white/80">
            <Search aria-hidden="true" className="h-[14px] w-[14px] shrink-0 text-[#818cf8]" />
            <span className="truncate">Topics &amp; Tools</span>
          </div>
          <div className="relative ml-[19.5px] flex flex-col gap-0.5 border-l border-white/[0.10] pl-3">
            {extraSubMatches.map((sub) => (
              <Link
                key={sub.id}
                href={sub.resolvedHref}
                onClick={() => onNavigate(sub.resolvedHref)}
                className="group relative -ml-[11px] flex h-[34px] items-center justify-between gap-2 rounded-full border border-transparent bg-transparent pl-[24px] pr-3 text-[13px] font-normal leading-tight text-white/75 no-underline transition-[background-color,color] duration-150 hover:bg-white/[0.06] hover:text-white focus-visible:outline-2 focus-visible:outline-white/70 focus-visible:outline-offset-[-2px]"
              >
                <span className="min-w-0 truncate">{sub.title}</span>
                {sub.locked ? (
                  <Lock aria-label="Pro feature" className="h-3 w-3 shrink-0 text-white/45" />
                ) : sub.badge ? (
                  <span className="shrink-0 rounded-full bg-white/10 px-1.5 py-0.5 font-mono text-[9.5px] font-semibold text-white/75">
                    {sub.badge}
                  </span>
                ) : null}
              </Link>
            ))}
          </div>
        </div>
      )}

      {isFiltering && totalMatches === 0 && (
        <div className="mx-1 mt-4 rounded-xl border border-white/10 bg-white/[0.04] px-3 py-4 text-center">
          <p className="text-[12.5px] font-semibold text-white/80">
            No menu items match &ldquo;{trimmedQuery}&rdquo;
          </p>
          <p className="mt-1 text-[11px] text-white/50">
            Try sql, java, ai studio, jira, or resume
          </p>
          {onClearSearch && (
            <button
              type="button"
              onClick={onClearSearch}
              className="mt-3 inline-flex h-8 items-center rounded-full border border-white/15 bg-white/10 px-3 text-[11.5px] font-semibold text-white hover:bg-white/15 cursor-pointer"
            >
              Clear search
            </button>
          )}
        </div>
      )}
    </div>
  );
}

function ScrollToTopOnRouteChange() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const key = `${pathname}?${searchParams.toString()}`;

  useEffect(() => {
    if (typeof window === "undefined") return;
    window.scrollTo({ top: 0, left: 0, behavior: "instant" as ScrollBehavior });
    document.documentElement.scrollTop = 0;
    document.body.scrollTop = 0;
  }, [key]);

  return null;
}

function getFallbackRouteForPath(pathname: string): string {
  if (pathname.startsWith("/flow") || pathname.startsWith("/tools")) {
    return "/workspace";
  }
  return "/workspace";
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
  const router = useRouter();
  const { triggerScreenLoad } = useScreenTransition();
  const [savedUser, setSavedUser] = useState<User | null>(() =>
    readCachedUserAfterHydration()
  );
  const [mobileOpen, setMobileOpen] = useState(false);
  const [keyboardOpen, setKeyboardOpen] = useState(false);
  const [isStandaloneApp, setIsStandaloneApp] = useState(false);
  const [sidebarHidden, setSidebarHidden] = useState(false);

  // Hide mobile bottom tab bar & floating voice pill while a virtual keyboard is open
  // so fixed bars never float mid-screen above the iOS/Android keyboard.
  useEffect(() => {
    if (typeof window === "undefined") return;
    const isEditable = (el: Element | null): boolean => {
      if (!el || !(el instanceof HTMLElement)) return false;
      if (el.isContentEditable) return true;
      const tag = el.tagName;
      if (tag === "TEXTAREA") return true;
      if (tag === "INPUT") {
        const type = (el as HTMLInputElement).type.toLowerCase();
        return !["checkbox", "radio", "button", "submit", "reset", "file", "range", "color"].includes(type);
      }
      return false;
    };
    const update = (open: boolean) => {
      const next = open && window.innerWidth < 1024;
      setKeyboardOpen(next);
      window.dispatchEvent(
        new CustomEvent("roleloop:mobile-keyboard-state", { detail: { open: next } })
      );
    };
    const onFocusIn = (e: FocusEvent) => {
      if (isEditable(e.target as Element | null)) update(true);
    };
    const onFocusOut = () => {
      window.setTimeout(() => update(isEditable(document.activeElement)), 80);
    };
    const onResize = () => {
      if (window.innerWidth >= 1024) update(false);
    };
    document.addEventListener("focusin", onFocusIn, true);
    document.addEventListener("focusout", onFocusOut, true);
    window.addEventListener("resize", onResize);
    return () => {
      document.removeEventListener("focusin", onFocusIn, true);
      document.removeEventListener("focusout", onFocusOut, true);
      window.removeEventListener("resize", onResize);
      window.dispatchEvent(
        new CustomEvent("roleloop:mobile-keyboard-state", { detail: { open: false } })
      );
    };
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;
    setIsStandaloneApp(isPwaInstalledSync());
    void checkPwaInstalledAsync().then((installed) => {
      if (installed) setIsStandaloneApp(true);
    });
    const onInstalled = () => setIsStandaloneApp(true);
    window.addEventListener(PWA_INSTALLED_EVENT, onInstalled);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener(PWA_INSTALLED_EVENT, onInstalled);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);
  const [navigating, setNavigating] = useState(false);
  const [pendingNavHref, setPendingNavHref] = useState<string | null>(null);
  const [pendingNavKey, setPendingNavKey] = useState<string | null>(null);
  const [actionBusy, setActionBusy] = useState(false);
  const [networkState, setNetworkState] = useState<"online" | "offline" | "reconnected">("online");
  const [signingOut, setSigningOut] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [headerStudyProfile, setHeaderStudyProfile] = useState<StudyProfile | null>(null);
  const [hasSavedRoadmap, setHasSavedRoadmap] = useState(true);
  const [roadmapChecked, setRoadmapChecked] = useState(false);
  const [homeGateDismissed, setHomeGateDismissed] = useState(false);
  const [gateTriggerHref, setGateTriggerHref] = useState<string | null>(null);
  const accountMenuRef = useRef<HTMLDivElement | null>(null);
  const notifMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    let cancelled = false;
    const sync = () => {
      try {
        const rawU = localStorage.getItem("roleloop_user");
        const u = rawU ? (JSON.parse(rawU) as User) : null;
        if (!u?.id) {
          setRoadmapChecked(true);
          setHasSavedRoadmap(true);
          return;
        }
        const lp = readLocalStudyProfile(u.id);
        setHeaderStudyProfile(
          inferStudyProfile({
            studyProgram: lp?.studyProgram,
            studyYear: lp?.studyYear,
            roadmapTrackId: lp?.roadmapTrackId,
            graduationYear: u.graduationYear,
          })
        );
        if (u.userType !== "student") {
          setHasSavedRoadmap(true);
          setRoadmapChecked(true);
          return;
        }
        if (lp?.roadmapTrackId) {
          setHasSavedRoadmap(true);
          setRoadmapChecked(true);
          return;
        }
        // Check server workspace before locking so returning users on a new device never see a false gate
        setHasSavedRoadmap(false);
        void fetch("/api/tools/state", { cache: "no-store" })
          .then((r) => (r.ok ? r.json() : null))
          .then((d: { workspace?: { roadmapTrackId?: string } } | null) => {
            if (cancelled) return;
            const serverTrack = d?.workspace?.roadmapTrackId;
            if (serverTrack) {
              setHasSavedRoadmap(true);
              setGateTriggerHref(null);
            } else {
              setHasSavedRoadmap(false);
            }
            setRoadmapChecked(true);
          })
          .catch(() => {
            if (!cancelled) setRoadmapChecked(true);
          });
      } catch {
        setRoadmapChecked(true);
      }
    };
    const onUpdate = (e: Event) => {
      const detail = (e as CustomEvent<StudyProfile>).detail;
      if (detail?.studyProgram && detail?.studyYear && detail?.roadmapTrackId) {
        setHeaderStudyProfile(detail);
        setHasSavedRoadmap(true);
        setRoadmapChecked(true);
        setGateTriggerHref(null);
        setHomeGateDismissed(false);
      } else {
        sync();
      }
    };
    sync();
    window.addEventListener(STUDY_PROFILE_UPDATED_EVENT, onUpdate);
    window.addEventListener("storage", sync);
    return () => {
      cancelled = true;
      window.removeEventListener(STUDY_PROFILE_UPDATED_EVENT, onUpdate);
      window.removeEventListener("storage", sync);
    };
  }, []);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [dismissedNotifIds, setDismissedNotifIds] = useState<string[]>([]);
  const visibleNotifications = notifications.filter((n) => !dismissedNotifIds.includes(n.id));

  useEffect(() => {
    if (!accountMenuOpen && !notifOpen) return;
    function onOutside(e: MouseEvent) {
      if (accountMenuOpen && accountMenuRef.current && !accountMenuRef.current.contains(e.target as Node)) {
        setAccountMenuOpen(false);
      }
      if (notifOpen && notifMenuRef.current && !notifMenuRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setAccountMenuOpen(false);
        setNotifOpen(false);
      }
    }
    document.addEventListener("mousedown", onOutside);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onOutside);
      window.removeEventListener("keydown", onKey);
    };
  }, [accountMenuOpen, notifOpen]);
  const [upgradeModalOpen, setUpgradeModalOpen] = useState(false);
  const [upgradePricingCtx, setUpgradePricingCtx] = useState<{
    planStatus?: UserPlanStatus;
    razorpayConfigured?: boolean;
  } | null>(null);
  const [helpModalOpen, setHelpModalOpen] = useState(false);
  const [aiKeyModalOpen, setAiKeyModalOpen] = useState(false);
  const [privacyModalOpen, setPrivacyModalOpen] = useState(false);
  const [sidebarSearchQuery, setSidebarSearchQuery] = useState("");
  const [headerSearchOpen, setHeaderSearchOpen] = useState(false);
  const [focusSearchPending, setFocusSearchPending] = useState(false);
  const desktopSearchInputRef = useRef<HTMLInputElement | null>(null);
  const mobileSearchInputRef = useRef<HTMLInputElement | null>(null);
  const headerSearchBoxRef = useRef<HTMLDivElement | null>(null);
  const firstSearchMatchRef = useRef<string | null>(null);
  const sidebarScrollRef = useRef<HTMLDivElement | null>(null);
  const mobileSidebarScrollRef = useRef<HTMLDivElement | null>(null);

  const openAndFocusSidebarSearch = () => {
    if (typeof window !== "undefined" && window.innerWidth < 1024) {
      setMobileOpen(true);
    } else {
      setHeaderSearchOpen(true);
    }
    setFocusSearchPending(true);
  };

  useEffect(() => {
    if (!focusSearchPending) return;
    const raf = window.requestAnimationFrame(() => {
      const isMobile = window.innerWidth < 1024;
      const target = isMobile ? mobileSearchInputRef.current : desktopSearchInputRef.current;
      if (target) {
        target.focus();
        target.select();
      }
      setFocusSearchPending(false);
    });
    return () => window.cancelAnimationFrame(raf);
  }, [focusSearchPending, mobileOpen, headerSearchOpen]);

  useEffect(() => {
    if (!headerSearchOpen) return;
    function onOutside(e: MouseEvent) {
      if (headerSearchBoxRef.current && !headerSearchBoxRef.current.contains(e.target as Node)) {
        setHeaderSearchOpen(false);
      }
    }
    document.addEventListener("mousedown", onOutside);
    return () => document.removeEventListener("mousedown", onOutside);
  }, [headerSearchOpen]);

  useEffect(() => {
    const onOpen = () => openAndFocusSidebarSearch();
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        openAndFocusSidebarSearch();
        return;
      }
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName;
      if (
        e.key === "/" &&
        !e.metaKey &&
        !e.ctrlKey &&
        !e.altKey &&
        tag !== "INPUT" &&
        tag !== "TEXTAREA" &&
        tag !== "SELECT" &&
        !target?.isContentEditable
      ) {
        e.preventDefault();
        openAndFocusSidebarSearch();
      }
    };
    window.addEventListener(OPEN_SMART_SEARCH_EVENT, onOpen);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener(OPEN_SMART_SEARCH_EVENT, onOpen);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, []);

  // Restore saved sidebar scroll offset BEFORE paint so clicking bottom menu items
  // (like Live Interview or My Portfolio) never jumps the sidebar back to the top.
  useLayoutEffect(() => {
    const scroller = mobileOpen ? mobileSidebarScrollRef.current : sidebarScrollRef.current;
    if (!scroller) return;
    try {
      const raw = window.sessionStorage.getItem(SIDEBAR_SCROLL_STORAGE_KEY);
      if (raw !== null) {
        const saved = Number(raw);
        if (Number.isFinite(saved) && saved >= 0) {
          scroller.scrollTop = saved;
        }
      }
    } catch {
      // ignore storage errors
    }
    const activeEl = scroller.querySelector<HTMLElement>('[aria-current="page"]');
    if (activeEl) {
      const sRect = scroller.getBoundingClientRect();
      const aRect = activeEl.getBoundingClientRect();
      if (aRect.height > 0 && sRect.height > 0) {
        if (aRect.top < sRect.top + 8 || aRect.bottom > sRect.bottom - 8) {
          activeEl.scrollIntoView({ block: "nearest" });
          try {
            window.sessionStorage.setItem(SIDEBAR_SCROLL_STORAGE_KEY, String(scroller.scrollTop));
          } catch {
            // ignore storage errors
          }
        }
      }
    }
  }, [pathname, sidebarHidden, mobileOpen]);

  useEffect(() => {
    const scroller = mobileOpen ? mobileSidebarScrollRef.current : sidebarScrollRef.current;
    if (!scroller) return;
    const updateFade = () => {
      scroller.toggleAttribute("data-fade-top", scroller.scrollTop > 2);
      scroller.toggleAttribute(
        "data-fade-bottom",
        scroller.scrollTop + scroller.clientHeight < scroller.scrollHeight - 2
      );
    };
    const onScroll = () => {
      updateFade();
      try {
        window.sessionStorage.setItem(SIDEBAR_SCROLL_STORAGE_KEY, String(scroller.scrollTop));
      } catch {
        // ignore storage errors
      }
    };
    updateFade();
    scroller.addEventListener("scroll", onScroll, { passive: true });
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(updateFade) : null;
    ro?.observe(scroller);
    return () => {
      scroller.removeEventListener("scroll", onScroll);
      ro?.disconnect();
    };
  }, [sidebarHidden, mobileOpen]);
  const [aiKeyMeta, setAiKeyMeta] = useState<PersonalAiKeyMetaClient>({
    configured: false,
    provider: null,
    maskedHint: null,
    updatedAt: null,
  });
  const [idleWarningOpen, setIdleWarningOpen] = useState(false);
  const [idleRemainingMs, setIdleRemainingMs] = useState(IDLE_WARNING_GRACE_MS);
  const [idleRefreshing, setIdleRefreshing] = useState(false);
  const upgradeDialogRef = useRef<HTMLDivElement | null>(null);
  const helpDialogRef = useRef<HTMLDivElement | null>(null);
  const idleDialogRef = useRef<HTMLDivElement | null>(null);
  const idleWarningOpenRef = useRef(false);
  idleWarningOpenRef.current = idleWarningOpen;
  const idleWarningOpenedAtRef = useRef<number | null>(null);
  const idleLoggingOutRef = useRef(false);
  const lastActivityRef = useRef<number>(Date.now());
  const lastServerRefreshRef = useRef<number>(Date.now());

  useDialogFocusTrap(upgradeModalOpen, upgradeDialogRef, undefined, () => setUpgradeModalOpen(false));
  useDialogFocusTrap(helpModalOpen, helpDialogRef, undefined, () => setHelpModalOpen(false));
  useDialogFocusTrap(idleWarningOpen, idleDialogRef);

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
    if (!mobileOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [mobileOpen]);

  useEffect(() => {
    try {
      const hidden = localStorage.getItem("roleloop_sidebar_hidden") === "1";
      setSidebarHidden(hidden);
      window.dispatchEvent(new CustomEvent(SIDEBAR_STATE_EVENT, { detail: { hidden } }));
    } catch {
      // ignore storage errors
    }
  }, [pathname]);

  useEffect(() => {
    const onSetHidden = (event: Event) => {
      const custom = event as CustomEvent<{ hidden?: boolean }>;
      const next = Boolean(custom.detail?.hidden);
      setSidebarHidden(next);
      try {
        localStorage.setItem("roleloop_sidebar_hidden", next ? "1" : "0");
      } catch {
        // ignore storage errors
      }
      window.dispatchEvent(new CustomEvent(SIDEBAR_STATE_EVENT, { detail: { hidden: next } }));
    };
    window.addEventListener(SET_SIDEBAR_HIDDEN_EVENT, onSetHidden);
    return () => window.removeEventListener(SET_SIDEBAR_HIDDEN_EVENT, onSetHidden);
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;
    window.dispatchEvent(
      new CustomEvent("roleloop:mobile-nav-state", { detail: { open: mobileOpen } })
    );
  }, [mobileOpen]);

  function toggleDesktopSidebar() {
    setSidebarHidden((prev) => {
      const next = !prev;
      try {
        localStorage.setItem("roleloop_sidebar_hidden", next ? "1" : "0");
      } catch {
        // ignore storage errors
      }
      window.dispatchEvent(new CustomEvent(SIDEBAR_STATE_EVENT, { detail: { hidden: next } }));
      return next;
    });
  }

  // Subtle global in-flight micro-loader: any real API request or tab action shows a 2px progress bar + tiny header spinner
  useEffect(() => {
    if (typeof window === "undefined") return;
    let inFlight = 0;
    let showTimer: ReturnType<typeof setTimeout> | null = null;
    let pulseTimer: ReturnType<typeof setTimeout> | null = null;

    const scheduleShow = () => {
      if (showTimer) return;
      showTimer = setTimeout(() => {
        showTimer = null;
        if (inFlight > 0) setActionBusy(true);
      }, 60);
    };

    const maybeHide = () => {
      if (inFlight <= 0) {
        inFlight = 0;
        if (showTimer) {
          clearTimeout(showTimer);
          showTimer = null;
        }
        setActionBusy(false);
      }
    };

    const nativeFetch = window.fetch.bind(window);
    const trackedFetch: typeof window.fetch = async (...args) => {
      inFlight += 1;
      scheduleShow();
      try {
        return await nativeFetch(...args);
      } finally {
        inFlight = Math.max(0, inFlight - 1);
        maybeHide();
      }
    };
    window.fetch = trackedFetch;

    const onActionPulse = () => {
      setActionBusy(true);
      if (pulseTimer) clearTimeout(pulseTimer);
      pulseTimer = setTimeout(() => {
        if (inFlight === 0) setActionBusy(false);
      }, 320);
    };
    window.addEventListener("roleloop:action-pulse", onActionPulse);

    return () => {
      if (window.fetch === trackedFetch) {
        window.fetch = nativeFetch;
      }
      window.removeEventListener("roleloop:action-pulse", onActionPulse);
      if (showTimer) clearTimeout(showTimer);
      if (pulseTimer) clearTimeout(pulseTimer);
    };
  }, []);

  // Native mobile/web connectivity banner (only visible while offline or briefly after reconnecting)
  useEffect(() => {
    if (typeof window === "undefined") return;
    let resetTimer: ReturnType<typeof setTimeout> | null = null;
    if (navigator.onLine === false) {
      setNetworkState("offline");
    }
    const onOffline = () => {
      if (resetTimer) clearTimeout(resetTimer);
      setNetworkState("offline");
    };
    const onOnline = () => {
      setNetworkState("reconnected");
      if (resetTimer) clearTimeout(resetTimer);
      resetTimer = setTimeout(() => setNetworkState("online"), 2200);
    };
    window.addEventListener("offline", onOffline);
    window.addEventListener("online", onOnline);
    return () => {
      window.removeEventListener("offline", onOffline);
      window.removeEventListener("online", onOnline);
      if (resetTimer) clearTimeout(resetTimer);
    };
  }, []);

  useEffect(() => {
    appShellMountedOnce = true;
    setNavigating(false);
    setPendingNavHref(null);
    setPendingNavKey(null);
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
    const handleAuthEvent = () => {
      authVerifyCache = null;
      syncSavedUser();
    };
    window.addEventListener(SESSION_AUTH_EVENT, handleAuthEvent);

    const nowMs = Date.now();
    if (!currentUser) {
      const hasFreshAuthCache =
        authVerifyCache !== null && nowMs - authVerifyCache.ts < AUTH_CACHE_TTL_MS;
      if (hasFreshAuthCache && authVerifyCache) {
        setSavedUser(authVerifyCache.user);
      } else {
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
                authVerifyCache = { ts: Date.now(), user: authData.user };
                setSavedUser(authData.user);
                try {
                  localStorage.setItem("roleloop_user", JSON.stringify(authData.user));
                } catch {
                  // ignore storage errors
                }
              } else if (authData.authenticated === false) {
                authVerifyCache = { ts: Date.now(), user: null };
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
    }

    try {
      const cachedRaw = window.sessionStorage.getItem("roleloop_notifs_cache");
      if (cachedRaw) {
        const parsed = JSON.parse(cachedRaw) as { ts: number; items: AppNotification[] };
        if (nowMs - parsed.ts < NOTIFS_CACHE_TTL_MS) {
          setNotifications(parsed.items ?? []);
          return () => {
            cancelled = true;
            window.removeEventListener(SESSION_AUTH_EVENT, handleAuthEvent);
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
      window.removeEventListener(SESSION_AUTH_EVENT, handleAuthEvent);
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

  async function handleUniversalSignOut(reason?: "expired") {
    if (idleLoggingOutRef.current) return;
    idleLoggingOutRef.current = true;
    setSigningOut(true);
    authVerifyCache = null;
    clearAllClientSessionData();
    window.dispatchEvent(new Event(SESSION_AUTH_EVENT));
    try {
      await fetch("/api/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "logout" }),
      });
    } finally {
      window.location.href = reason === "expired" ? "/?session=expired" : "/";
    }
  }

  const effectiveUser = currentUser ?? savedUser;

  useEffect(() => {
    const onOpenModal = () => setAiKeyModalOpen(true);
    const onKeyUpdated = (ev: Event) => {
      const custom = ev as CustomEvent<PersonalAiKeyMetaClient>;
      if (custom.detail) {
        setAiKeyMeta(custom.detail);
        try {
          window.sessionStorage.setItem(
            "roleloop_ai_key_cache",
            JSON.stringify({ ts: Date.now(), data: custom.detail })
          );
        } catch {
          // ignore storage errors
        }
      }
    };
    window.addEventListener(OPEN_AI_KEY_MODAL_EVENT, onOpenModal);
    window.addEventListener(AI_KEY_UPDATED_EVENT, onKeyUpdated);
    if (effectiveUser?.id) {
      const AI_KEY_CACHE_TTL_MS = 60_000;
      let cacheHit = false;
      try {
        const raw = window.sessionStorage.getItem("roleloop_ai_key_cache");
        if (raw) {
          const parsed = JSON.parse(raw) as { ts: number; data: PersonalAiKeyMetaClient };
          if (Date.now() - parsed.ts < AI_KEY_CACHE_TTL_MS && parsed.data) {
            setAiKeyMeta(parsed.data);
            cacheHit = true;
          }
        }
      } catch {
        // ignore storage errors
      }
      if (!cacheHit) {
        fetch("/api/ai-key", { cache: "no-store" })
          .then((res) => (res.ok ? res.json() : null))
          .then((data: PersonalAiKeyMetaClient | null) => {
            if (data) {
              setAiKeyMeta(data);
              try {
                window.sessionStorage.setItem(
                  "roleloop_ai_key_cache",
                  JSON.stringify({ ts: Date.now(), data })
                );
              } catch {
                // ignore storage errors
              }
            }
          })
          .catch(() => {});
      }
    }
    return () => {
      window.removeEventListener(OPEN_AI_KEY_MODAL_EVENT, onOpenModal);
      window.removeEventListener(AI_KEY_UPDATED_EVENT, onKeyUpdated);
    };
  }, [effectiveUser?.id]);
  const isAuthenticatedShell =
    Boolean(effectiveUser) && !isPublicUnauthenticatedPath(pathname);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const win = window as Window & {
      __roleloopIdlePopupManaged?: boolean;
      __roleloopIdleDialogOpen?: boolean;
    };
    win.__roleloopIdleDialogOpen = idleWarningOpen;
    return () => {
      win.__roleloopIdleDialogOpen = false;
    };
  }, [idleWarningOpen]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const win = window as Window & {
      __roleloopIdlePopupManaged?: boolean;
      __roleloopIdleDialogOpen?: boolean;
    };
    if (!isAuthenticatedShell) {
      win.__roleloopIdlePopupManaged = false;
      setIdleWarningOpen(false);
      return;
    }

    win.__roleloopIdlePopupManaged = true;
    const nowInit = Date.now();
    try {
      const existing = Number(localStorage.getItem("roleloop_last_active") || "0");
      if (Number.isFinite(existing) && existing > 0) {
        lastActivityRef.current = existing;
      } else {
        lastActivityRef.current = nowInit;
        localStorage.setItem("roleloop_last_active", String(nowInit));
      }
    } catch {
      lastActivityRef.current = nowInit;
    }

    let lastScrollWriteTs = 0;
    const handleActivity = (ev?: Event) => {
      if (idleWarningOpenRef.current) return;
      const now = Date.now();
      lastActivityRef.current = now;
      if (ev?.type === "scroll") {
        if (now - lastScrollWriteTs < 5_000) return;
        lastScrollWriteTs = now;
      }
      try {
        localStorage.setItem("roleloop_last_active", String(now));
      } catch {
        // ignore storage errors
      }
      // Session renewal is owned by SessionGuard to avoid duplicate /api/auth heartbeat storms
      if (now - lastServerRefreshRef.current >= IDLE_HEARTBEAT_INTERVAL_MS) {
        lastServerRefreshRef.current = now;
      }
    };

    const events: Array<keyof WindowEventMap> = [
      "pointerdown",
      "keydown",
      "touchstart",
      "click",
    ];
    for (const ev of events) {
      window.addEventListener(ev, handleActivity, { passive: true });
    }
    window.addEventListener("scroll", handleActivity, {
      passive: true,
      capture: true,
    });
    window.addEventListener(SESSION_ACTIVITY_EVENT, handleActivity);

    const intervalId = window.setInterval(() => {
      if (idleWarningOpenRef.current) return;
      const now = Date.now();
      let storedTs = 0;
      try {
        storedTs = Number(localStorage.getItem("roleloop_last_active") || "0");
      } catch {
        storedTs = 0;
      }
      const lastActivityMs =
        Number.isFinite(storedTs) && storedTs > 0
          ? storedTs
          : lastActivityRef.current;

      if (
        shouldTriggerIdleLogout({
          serverAuthenticated: true,
          nowMs: now,
          lastActivityMs,
          idleTimeoutMs: IDLE_TIMEOUT_MS,
        })
      ) {
        const openedAt = Date.now();
        idleWarningOpenedAtRef.current = openedAt;
        setIdleRemainingMs(IDLE_WARNING_GRACE_MS);
        setIdleWarningOpen(true);
      }
    }, 10_000);

    // Sync cross-tab Continue Session / activity so other tabs dismiss the popup immediately
    const onStorageSync = (ev: StorageEvent) => {
      if (ev.key !== "roleloop_last_active" || !ev.newValue) return;
      const nextTs = Number(ev.newValue);
      if (Number.isFinite(nextTs) && nextTs > 0) {
        lastActivityRef.current = nextTs;
        if (idleWarningOpenRef.current && Date.now() - nextTs < IDLE_TIMEOUT_MS) {
          idleWarningOpenedAtRef.current = null;
          setIdleWarningOpen(false);
          setIdleRemainingMs(IDLE_WARNING_GRACE_MS);
        }
      }
    };
    window.addEventListener("storage", onStorageSync);

    return () => {
      win.__roleloopIdlePopupManaged = false;
      for (const ev of events) {
        window.removeEventListener(ev, handleActivity);
      }
      window.removeEventListener("scroll", handleActivity, {
        capture: true,
      });
      window.removeEventListener(SESSION_ACTIVITY_EVENT, handleActivity);
      window.removeEventListener("storage", onStorageSync);
      window.clearInterval(intervalId);
    };
  }, [isAuthenticatedShell, pathname]);

  // 2-minute timestamp-based countdown while the idle warning popup is open
  // (catches up immediately if the device slept or the browser throttled the tab)
  useEffect(() => {
    if (!idleWarningOpen || !isAuthenticatedShell) return;
    if (!idleWarningOpenedAtRef.current) {
      idleWarningOpenedAtRef.current = Date.now();
    }

    const syncCountdown = () => {
      const openedAt = idleWarningOpenedAtRef.current ?? Date.now();
      const now = Date.now();
      const remaining = getIdleWarningRemainingMs({
        warningOpenedAtMs: openedAt,
        nowMs: now,
        graceMs: IDLE_WARNING_GRACE_MS,
      });
      setIdleRemainingMs(remaining);
      if (
        shouldAutoLogoutFromIdleWarning({
          warningOpenedAtMs: openedAt,
          nowMs: now,
          graceMs: IDLE_WARNING_GRACE_MS,
        })
      ) {
        void handleUniversalSignOut("expired");
      }
    };

    syncCountdown();
    const timerId = window.setInterval(syncCountdown, 1_000);
    const onVisibility = () => {
      if (document.visibilityState === "visible") {
        syncCountdown();
      }
    };
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      window.clearInterval(timerId);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [idleWarningOpen, isAuthenticatedShell]);

  async function handleContinueSession() {
    if (idleRefreshing || idleLoggingOutRef.current) return;
    setIdleRefreshing(true);
    try {
      const res = await fetch("/api/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "refresh_session" }),
      });
      if (res.status === 401) {
        await handleUniversalSignOut("expired");
        return;
      }
      const now = Date.now();
      lastActivityRef.current = now;
      lastServerRefreshRef.current = now;
      idleWarningOpenedAtRef.current = null;
      try {
        localStorage.setItem("roleloop_last_active", String(now));
      } catch {
        // ignore storage errors
      }
      setIdleRemainingMs(IDLE_WARNING_GRACE_MS);
      setIdleWarningOpen(false);
    } catch {
      const now = Date.now();
      lastActivityRef.current = now;
      idleWarningOpenedAtRef.current = null;
      try {
        localStorage.setItem("roleloop_last_active", String(now));
      } catch {
        // ignore storage errors
      }
      setIdleRemainingMs(IDLE_WARNING_GRACE_MS);
      setIdleWarningOpen(false);
    } finally {
      setIdleRefreshing(false);
    }
  }

  const effectivePortfolioUsername =
    portfolioUsername !== "priya_strict"
      ? portfolioUsername
      : effectiveUser?.githubUsername ?? portfolioUsername;

  const { planStatus: savedPlanStatus, isProLocked } =
    resolveAppShellPlanState(effectiveUser);

  const starterVisualAllowed = Boolean(savedPlanStatus?.canUseStarterVisualTrack);
  const sqlTrackLessonCount =
    VISUAL_TRACK_CATALOG.find((t) => t.id === "sql")?.lessonCount ?? 57;
  const lockedVisualLessonCount = Math.max(0, TOTAL_VISUAL_LESSONS - sqlTrackLessonCount);

  const navItems: NavItem[] = [
    {
      href: !isProLocked || starterVisualAllowed ? "/learn" : "/pricing?upgrade=pro",
      label: "Visual Learning Hub",
      icon: Layers,
      isoIcon: "visual_hub",
      color: "pink",
      section: "LEARN & BUILD LABS",
      locked: isProLocked && !starterVisualAllowed,
      badge: isProLocked
        ? starterVisualAllowed
          ? `Track 1 Free (${sqlTrackLessonCount} Lessons)`
          : `${lockedVisualLessonCount} Lessons Locked`
        : undefined,
    },
    {
      href: "/ai-academy",
      label: "AI & Agentic AI",
      icon: Bot,
      isoIcon: "ai_academy",
      color: "lavender",
      section: "LEARN & BUILD LABS",
      locked: false,
      badge: isProLocked ? "5 Free · 176 Lessons" : undefined,
    },
    {
      href: "/challenges",
      label: "Coding Arena",
      icon: Trophy,
      isoIcon: "coding_arena",
      color: "cyan",
      section: "LEARN & BUILD LABS",
      locked: false,
      badge: isProLocked ? "15 Free · 360 Pro" : undefined,
    },
    {
      href: "/playground",
      label: "Coding Playground",
      icon: Terminal,
      isoIcon: "playground",
      color: "cyan",
      section: "LEARN & BUILD LABS",
      badge: isProLocked ? "Browser IDE Free" : undefined,
    },
    {
      href: "/workspace?tab=roadmap",
      label: "My Projects",
      icon: FolderKanban,
      isoIcon: "projects",
      color: "orange",
      section: "MY WORK & REPORTS",
      locked: isProLocked,
      badge: isProLocked ? "Project 1 Free · 2–125 Pro" : undefined,
    },
    {
      href: isProLocked ? "/pricing?upgrade=pro" : "/flow",
      label: "My Team",
      icon: Users,
      isoIcon: "team",
      color: "lavender",
      section: "MY WORK & REPORTS",
      locked: isProLocked,
      badge: isProLocked ? "14-Role Team Locked" : undefined,
    },
    {
      href: "/workspace",
      label: "My Work",
      icon: Code2,
      isoIcon: "my_work",
      color: "blue",
      section: "HOME",
      badge: isProLocked ? "Project 1 · Days 1–5" : undefined,
    },
    {
      href: isProLocked ? "/pricing?upgrade=pro" : "/tools",
      label: "Work Tools",
      icon: Wrench,
      isoIcon: "work_tools",
      color: "blue",
      section: "LEARN & BUILD LABS",
      locked: isProLocked,
      badge: isProLocked ? "Tools Lab Locked" : undefined,
    },
    {
      href: "/ai-studio",
      label: "AI Studio",
      icon: Sparkles,
      isoIcon: "ai_academy",
      color: "violet",
      section: "LEARN & BUILD LABS",
      locked: false,
    },
    {
      href: isProLocked ? "/pricing?upgrade=pro" : "/workflows",
      label: "AI Workflows",
      icon: Workflow,
      isoIcon: "workflows",
      color: "violet",
      section: "LEARN & BUILD LABS",
      locked: isProLocked,
      badge: isProLocked ? "Pro" : undefined,
    },
    {
      href: "/agent-guide",
      label: "Agent Guide",
      icon: GraduationCap,
      isoIcon: "agent_guide",
      color: "blue",
      section: "LEARN & BUILD LABS",
    },
    {
      href: isProLocked ? "/pricing?upgrade=pro" : "/qualifier",
      label: "Qualifier Test",
      icon: ClipboardCheck,
      isoIcon: "qualifier",
      color: "mint",
      section: "MY WORK & REPORTS",
      locked: isProLocked,
      badge: isProLocked ? "Pro" : undefined,
    },
    {
      href: isProLocked ? "/pricing?upgrade=pro" : "/interviews",
      label: "Live Interview",
      icon: Mic,
      isoIcon: "interviews",
      color: "blue",
      section: "MY WORK & REPORTS",
      locked: isProLocked,
      badge: isProLocked ? "Pro" : "Live AI · Tech & HR",
    },
    {
      href: isProLocked ? "/portfolio/priya_strict" : `/portfolio/${effectivePortfolioUsername}`,
      label: "My Portfolio",
      icon: Award,
      isoIcon: "portfolio",
      color: "acid",
      section: "MY WORK & REPORTS",
      locked: false,
      badge: isProLocked ? "Sample Preview" : undefined,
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

  const needsRoadmapGate =
    roadmapChecked &&
    !hasSavedRoadmap &&
    effectiveUser?.userType === "student" &&
    !isPublicUnauthenticatedPath(pathname) &&
    pathname !== "/pricing" &&
    !pathname.startsWith("/onboarding");
  const isOnHome = pathname === "/home";
  const shouldInterceptHref = (href: string): boolean => {
    if (!needsRoadmapGate) return false;
    const clean = href.split("?")[0] || "";
    if (clean === "/home" || clean === "/pricing" || clean === "/profile") return false;
    if (isOnHome) return true;
    return isRoadmapGatedPath(clean);
  };
  const showRoadmapGate =
    needsRoadmapGate &&
    (gateTriggerHref !== null ||
      isRoadmapGatedPath(pathname) ||
      (isOnHome && !homeGateDismissed));
  const roadmapGateCopy = getRoadmapGateCopy(gateTriggerHref ?? pathname);

  const handleChooseRoadmap = () => {
    setGateTriggerHref(null);
    setMobileOpen(false);
    if (isOnHome) {
      setHomeGateDismissed(true);
      window.dispatchEvent(new Event(OPEN_ROADMAP_PICKER_EVENT));
      return;
    }
    router.push("/home?chooseRoadmap=1");
  };

  // Capture clicks on any gated link (including Home shortcut cards) so users cannot skip roadmap selection
  useEffect(() => {
    if (!needsRoadmapGate || showRoadmapGate) return;
    const onDocClickCapture = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      const anchor = target?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!anchor) return;
      const rawHref = anchor.getAttribute("href") || "";
      if (!rawHref.startsWith("/")) return;
      if (shouldInterceptHref(rawHref)) {
        e.preventDefault();
        e.stopPropagation();
        setMobileOpen(false);
        setSidebarSearchQuery("");
        setGateTriggerHref(rawHref);
      }
    };
    document.addEventListener("click", onDocClickCapture, true);
    return () => document.removeEventListener("click", onDocClickCapture, true);
  });

  const handleSidebarNavigate = (href: string, key?: string): boolean => {
    if (shouldInterceptHref(href)) {
      setMobileOpen(false);
      setSidebarSearchQuery("");
      setGateTriggerHref(href);
      return false;
    }
    const activeScroller = mobileOpen
      ? mobileSidebarScrollRef.current
      : sidebarScrollRef.current;
    try {
      if (activeScroller) {
        window.sessionStorage.setItem(
          SIDEBAR_SCROLL_STORAGE_KEY,
          String(activeScroller.scrollTop)
        );
      }
      window.sessionStorage.setItem("roleloop_has_navigated", "1");
    } catch {
      // ignore storage errors
    }
    setMobileOpen(false);
    setSidebarSearchQuery("");
    const targetPath = href.split("?")[0];
    if (targetPath !== pathname) {
      setPendingNavHref(href);
      setPendingNavKey(key ?? null);
      setNavigating(true);
      triggerScreenLoad();
    }
    return true;
  };

  const renderSidebarContent = (isMobileDrawer: boolean) => (
    <div className="flex h-full flex-col bg-[var(--sidebar-bg)] text-white">
      <div className="h-[60px] px-4 border-b border-white/10 flex items-center justify-between gap-2 shrink-0">
        <Link href="/home" className="flex items-center no-underline shrink-0" aria-label="RoleLoop Home">
          <RoleLoopBrand size={32} variant="dark" />
        </Link>
        <button
          type="button"
          onClick={toggleDesktopSidebar}
          className="hidden lg:inline-flex items-center justify-center h-8 w-8 rounded-lg text-white/70 hover:text-white hover:bg-white/10 transition-colors cursor-pointer shrink-0"
          aria-label="Hide menu"
          title="Hide sidebar"
        >
          <PanelLeftClose className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="inline-flex lg:hidden items-center justify-center min-h-[40px] min-w-[40px] h-11 w-11 rounded-lg text-white/80 hover:text-white hover:bg-white/10 active:scale-95 transition-[background-color,color,transform] cursor-pointer shrink-0"
          aria-label="Close navigation"
          title="Close navigation"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Inline Sidebar Menu Search — mobile drawer only (desktop search lives cleanly in the top header bar) */}
      {isMobileDrawer && (
        <div className="px-3 pt-3 shrink-0">
          <div className="flex h-11 w-full items-center gap-2 rounded-full border border-white/15 bg-white/[0.08] px-3 transition-colors duration-150 focus-within:border-[#818cf8]/75 focus-within:bg-white/[0.13] focus-within:ring-2 focus-within:ring-[#818cf8]/25">
            <Search className="h-3.5 w-3.5 shrink-0 text-white/70" aria-hidden="true" />
            <input
              ref={mobileSearchInputRef}
              type="search"
              value={sidebarSearchQuery}
              onChange={(e) => setSidebarSearchQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Escape") {
                  e.preventDefault();
                  setSidebarSearchQuery("");
                  e.currentTarget.blur();
                } else if (e.key === "Enter" && firstSearchMatchRef.current) {
                  e.preventDefault();
                  const targetHref = firstSearchMatchRef.current;
                  handleSidebarNavigate(targetHref);
                  router.push(targetHref);
                }
              }}
              placeholder="Search menu..."
              aria-label="Search menu"
              autoComplete="off"
              spellCheck={false}
              className="min-w-0 flex-1 bg-transparent text-[13px] font-medium text-white placeholder:text-white/55 focus:outline-none [&::-webkit-search-cancel-button]:hidden"
            />
            {sidebarSearchQuery && (
              <button
                type="button"
                onClick={() => {
                  setSidebarSearchQuery("");
                  mobileSearchInputRef.current?.focus();
                }}
                aria-label="Clear search"
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/15 text-white/85 hover:bg-white/25 hover:text-white cursor-pointer"
              >
                <X className="h-3 w-3" />
              </button>
            )}
          </div>
        </div>
      )}

      <div
        ref={isMobileDrawer ? mobileSidebarScrollRef : sidebarScrollRef}
        className="rl-sidebar-scroll scroll-fade-y flex-1 overflow-y-auto overscroll-contain px-2.5 py-3.5 min-h-0"
      >
        <nav
          data-tour="tour-sidebar-nav"
          className="flex flex-col min-h-0"
          aria-label="Main navigation"
        >
          <Suspense fallback={null}>
            <SidebarNavLinks
              navItems={navItems}
              pendingKey={pendingNavKey}
              searchQuery={isMobileDrawer ? sidebarSearchQuery : ""}
              isProLocked={isProLocked}
              onClearSearch={() => {
                setSidebarSearchQuery("");
                mobileSearchInputRef.current?.focus();
              }}
              onFirstMatchChange={(href) => {
                firstSearchMatchRef.current = href;
              }}
              onNavigate={handleSidebarNavigate}
            />
          </Suspense>
        </nav>
      </div>

      {/* Highlighted footer: crisp student identity + vivid plan badge */}
      <div className="shrink-0 border-t border-white/15 bg-[#121338] px-3.5 py-3 flex items-center justify-between gap-2 text-xs">
        <span className="flex items-center gap-2 min-w-0">
          <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#6366F1] to-[#4F46E5] text-[11px] font-extrabold text-white ring-1 ring-white/25">
            {(effectiveUser?.name || "S").trim().charAt(0).toUpperCase()}
          </span>
          <span className="truncate font-bold text-white">
            {effectiveUser?.name || "Student"}
          </span>
        </span>
        {effectiveUser && (
          <span
            className={`shrink-0 rounded-full px-2.5 py-0.5 font-mono text-[10px] font-extrabold uppercase tracking-wider shadow-xs ${
              isProLocked
                ? "bg-white/15 text-indigo-100 ring-1 ring-white/25"
                : "bg-gradient-to-r from-[#10B981] to-[#059669] text-white ring-1 ring-[#6EE7B7]/60"
            }`}
          >
            {isProLocked ? "Starter" : "Pro"}
          </span>
        )}
      </div>
    </div>
  );

  return (
    <div className="min-h-dvh bg-[var(--paper)] text-[var(--ink)] flex overflow-x-clip">
      <Suspense fallback={null}>
        <ScrollToTopOnRouteChange />
      </Suspense>
      {/* Floating Detached Midnight Indigo Sidebar */}
      {!sidebarHidden && (
        <aside
          className="hidden lg:block print:hidden shrink-0 pl-2.5 py-2.5 bg-[var(--paper)]"
          style={{ width: "calc(var(--sidebar-width) + 10px)" }}
        >
          <div className="sticky top-2.5 h-[calc(100dvh-20px)] overflow-hidden rounded-2xl border border-white/15 bg-[var(--sidebar-bg)] shadow-[0_14px_38px_-14px_rgba(14,16,48,0.58)]">
            {renderSidebarContent(false)}
          </div>
        </aside>
      )}

      {/* Mobile & Tablet Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-[115] flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/50 backdrop-blur-[2px]"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="rl-drawer-enter relative z-10 w-[min(308px,86vw)] h-dvh overscroll-contain border-r border-white/10 bg-[var(--sidebar-bg)] pt-[env(safe-area-inset-top,0px)] pb-[env(safe-area-inset-bottom,0px)] shadow-2xl">
            {renderSidebarContent(true)}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col relative">
        {(navigating || actionBusy) && (
          <div
            aria-hidden="true"
            className="fixed top-0 left-0 right-0 z-[95] h-[2.5px] bg-[#4F46E5]/15 overflow-hidden pointer-events-none"
          >
            <div className="h-full w-1/2 bg-gradient-to-r from-[#4F46E5] via-[#7C3AED] to-[#06B6D4] animate-pulse motion-reduce:animate-none rounded-r-full" />
          </div>
        )}
        {networkState !== "online" && (
          <div
            aria-live="polite"
            className={`max-lg:fixed max-md:bottom-[calc(132px+env(safe-area-inset-bottom,0px))] md:max-lg:bottom-[calc(70px+env(safe-area-inset-bottom,0px))] max-lg:left-3 max-lg:right-3 max-lg:rounded-xl max-lg:shadow-lg max-lg:z-[45] print:hidden px-3 py-1.5 text-center text-[11.5px] font-bold lg:pt-[max(0.375rem,env(safe-area-inset-top,0px))] ${
              networkState === "offline"
                ? "bg-amber-500 text-[#111]"
                : "bg-emerald-600 text-white"
            }`}
          >
            {networkState === "offline"
              ? "Offline — changes will save once you reconnect"
              : "Back online"}
          </div>
        )}
        {/* Native fixed header on mobile (<lg) matching the rock-solid bottom tab bar; sticky on desktop (lg+) */}
        <header
          className={`fixed top-0 left-0 right-0 lg:sticky lg:top-0 lg:left-auto lg:right-auto ${notifOpen || accountMenuOpen ? "z-[100]" : "z-40"} print:hidden flex flex-nowrap items-center justify-between gap-2 border-b border-[var(--line-soft)] bg-[var(--surface)] px-3 sm:px-6 h-[calc(56px+env(safe-area-inset-top,0px))] pt-[env(safe-area-inset-top,0px)]`}
        >
          <div className="flex items-center gap-2 min-w-0 flex-1">
            <button
              type="button"
              onClick={() => {
                setNotifOpen(false);
                setAccountMenuOpen(false);
                setMobileOpen(true);
              }}
              className="inline-flex lg:hidden items-center justify-center min-h-[40px] min-w-[40px] h-11 w-11 -ml-1.5 rounded-lg text-[var(--ink)] hover:bg-[var(--paper-2)] active:scale-95 transition-[background-color,color,transform] cursor-pointer shrink-0"
              aria-label="Open navigation"
              title="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            {sidebarHidden && (
              <button
                type="button"
                onClick={toggleDesktopSidebar}
                className="btn press hidden lg:inline-flex !h-9 !px-2.5 shrink-0"
                aria-label="Show menu"
                title="Show menu"
              >
                <PanelLeftOpen className="h-4 w-4" />
              </button>
            )}
            {pathname !== "/" && pathname !== "/home" && (
              <div className="hidden lg:inline-flex shrink-0">
                <BackButton
                  fallbackHref={getFallbackRouteForPath(pathname)}
                  label="Back"
                  hideLabelOnMobile
                />
              </div>
            )}
            <Link
              href="/home"
              className={`${sidebarHidden ? "inline-flex" : "lg:hidden inline-flex"} items-center min-h-[44px] sm:min-h-0 no-underline shrink-0`}
              aria-label="RoleLoop Home"
            >
              <span className="inline-flex sm:hidden">
                <RoleLoopBrand size={28} compact />
              </span>
              <span className="hidden sm:inline-flex">
                <RoleLoopBrand size={32} />
              </span>
            </Link>
            {activeRoleLabel && (
              <span className="hidden lg:inline-flex items-center rounded-md border border-[var(--line-soft)] bg-[var(--paper)] px-2.5 py-1 text-xs font-semibold text-[var(--ink-2)] whitespace-nowrap truncate max-w-[240px]">
                {activeRoleLabel}
              </span>
            )}
            {(navigating || actionBusy) && (
              <span
                aria-hidden="true"
                data-inline-spinner="true"
                className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--accent)] shrink-0"
              >
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              </span>
            )}
          </div>

          <div className="flex items-center justify-end gap-1.5 sm:gap-2 min-w-0 shrink-0 lg:shrink lg:flex-1 relative">
            {headerRight}
            {/* Desktop Command Search Bar (moved cleanly out of dark sidebar into top header) */}
            <div ref={headerSearchBoxRef} className="hidden lg:block relative min-w-[140px] max-w-[240px] flex-1 mr-1">
              <div className="flex h-9 w-full items-center gap-2 rounded-full border border-[var(--line-mid)] bg-[var(--paper-2)] px-3 transition-[border-color,background-color,box-shadow] duration-150 focus-within:border-[#4F46E5] focus-within:bg-[var(--surface)] focus-within:ring-2 focus-within:ring-[#4F46E5]/15">
                <Search className="h-3.5 w-3.5 shrink-0 text-[var(--ink-3)]" aria-hidden="true" />
                <input
                  ref={desktopSearchInputRef}
                  type="search"
                  value={sidebarSearchQuery}
                  onFocus={() => setHeaderSearchOpen(true)}
                  onChange={(e) => {
                    setSidebarSearchQuery(e.target.value);
                    setHeaderSearchOpen(true);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Escape") {
                      e.preventDefault();
                      setSidebarSearchQuery("");
                      setHeaderSearchOpen(false);
                      e.currentTarget.blur();
                    } else if (e.key === "Enter") {
                      const trimmed = sidebarSearchQuery.trim();
                      const firstCatalog = trimmed ? filterRoleLoopCatalog(trimmed).items[0] : undefined;
                      const firstNav = trimmed
                        ? navItems.find((n) => n.label.toLowerCase().includes(trimmed.toLowerCase()))
                        : undefined;
                      const targetHref = firstCatalog?.href ?? firstNav?.href;
                      if (targetHref) {
                        e.preventDefault();
                        setHeaderSearchOpen(false);
                        setSidebarSearchQuery("");
                        router.push(targetHref);
                      }
                    }
                  }}
                  placeholder="Search menu..."
                  aria-label="Search menu"
                  autoComplete="off"
                  spellCheck={false}
                  className="min-w-0 flex-1 bg-transparent text-xs font-medium text-[var(--ink)] placeholder:text-[var(--ink-3)] focus:outline-none [&::-webkit-search-cancel-button]:hidden"
                />
                {sidebarSearchQuery ? (
                  <button
                    type="button"
                    onClick={() => {
                      setSidebarSearchQuery("");
                      desktopSearchInputRef.current?.focus();
                    }}
                    aria-label="Clear search"
                    className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[var(--surface)] border border-[var(--line-soft)] text-[var(--ink-2)] hover:text-[var(--ink)] cursor-pointer"
                  >
                    <X className="h-3 w-3" />
                  </button>
                ) : (
                  <kbd className="inline-flex items-center rounded border border-[var(--line-mid)] bg-[var(--surface)] px-1.5 py-0.5 font-mono text-[9.5px] font-bold text-[var(--ink-3)] leading-none shrink-0">
                    Ctrl K
                  </kbd>
                )}
              </div>
              {headerSearchOpen && sidebarSearchQuery.trim().length > 0 && (() => {
                const trimmed = sidebarSearchQuery.trim();
                const matches = filterRoleLoopCatalog(trimmed).items.slice(0, 7);
                return (
                  <div
                    role="listbox"
                    aria-label="Search results"
                    className="rl-popover-enter absolute right-0 top-[calc(100%+8px)] z-[110] w-[320px] rounded-2xl border border-[var(--line-mid)] bg-[var(--surface)] p-1.5 shadow-[var(--sh-xl)]"
                  >
                    {matches.length === 0 ? (
                      <div className="px-3 py-4 text-center text-xs font-medium text-[var(--ink-3)]">
                        No matches for &ldquo;{trimmed}&rdquo;
                      </div>
                    ) : (
                      matches.map((item) => (
                        <Link
                          key={`${item.href}-${item.title}`}
                          href={item.href}
                          onClick={() => {
                            setHeaderSearchOpen(false);
                            setSidebarSearchQuery("");
                          }}
                          className="flex items-start justify-between gap-2 rounded-xl px-3 py-2 text-left no-underline transition-colors hover:bg-[var(--paper-2)]"
                        >
                          <div className="min-w-0">
                            <p className="truncate text-xs font-bold text-[var(--ink)]">
                              {item.title}
                            </p>
                            {item.subtitle && (
                              <p className="truncate text-[11px] text-[var(--ink-3)]">
                                {item.subtitle}
                              </p>
                            )}
                          </div>
                          <span className="shrink-0 rounded-full bg-[var(--paper-2)] px-2 py-0.5 font-mono text-[9.5px] font-bold uppercase tracking-wider text-[var(--ink-3)]">
                            {item.group}
                          </span>
                        </Link>
                      ))
                    )}
                  </div>
                );
              })()}
            </div>
            {/* Mobile compact search icon */}
            <button
              type="button"
              onClick={openAndFocusSidebarSearch}
              aria-label="Search menu"
              title="Search menu (Ctrl K)"
              className="inline-flex lg:hidden btn press min-h-[44px] min-w-[44px] !h-11 !w-11 !p-0 md:!w-auto md:!px-2.5 items-center justify-center gap-1.5 !border-[var(--line-mid)] !bg-[var(--paper-2)] hover:!border-[#4F46E5]/45 text-xs font-semibold text-[var(--ink-2)] hover:text-[var(--ink)] active:scale-95 transition-transform"
            >
              <Search className="h-3.5 w-3.5 shrink-0" />
              <span className="hidden md:inline">Search</span>
            </button>
            {aiKeyMeta.configured && (
              <button
                type="button"
                onClick={() => setAiKeyModalOpen(true)}
                aria-label="My AI Key"
                title="Manage Personal AI API Key"
                className={`hidden sm:inline-flex btn press !h-11 lg:!h-9 !px-2.5 text-xs font-bold items-center gap-1.5 tabular-nums ${
                  aiKeyMeta.keys?.[0]?.quota?.status === "cooldown"
                    ? "!border-rose-500/45 !bg-rose-500/12 !text-rose-700 dark:!text-rose-300"
                    : aiKeyMeta.keys?.[0]?.quota?.status === "low"
                      ? "!border-amber-500/45 !bg-amber-500/12 !text-amber-700 dark:!text-amber-300"
                      : "!border-emerald-600/40 !bg-emerald-500/12 !text-emerald-700 dark:!text-emerald-300"
                }`}
              >
                <KeyRound className="h-3.5 w-3.5 shrink-0" />
                <span>
                  {aiKeyMeta.keys?.[0]?.quota
                    ? aiKeyMeta.keys[0].quota.status === "cooldown"
                      ? "0%"
                      : `${aiKeyMeta.keys[0].quota.remainingPct}%`
                    : "Ready"}
                </span>
              </button>
            )}
            <div ref={notifMenuRef} className="relative">
              <button
                type="button"
                onClick={() => {
                  setAccountMenuOpen(false);
                  void handleToggleNotif();
                }}
                className="btn press min-h-[44px] min-w-[44px] !h-11 !w-11 !p-0 lg:!h-9 lg:!w-auto lg:!px-2.5 relative !border-[var(--line-mid)] !bg-[var(--paper-2)] hover:!border-[#4F46E5]/40 !text-[var(--ink)] active:scale-95 transition-transform"
                aria-label="Notifications"
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 rounded-full bg-[#dc2626] text-white px-1 min-w-[16px] h-[16px] text-[10px] leading-[16px] font-bold tabular-nums">
                    {unreadCount}
                  </span>
                )}
              </button>
              {notifOpen && (
                <div className="card max-sm:fixed max-sm:left-3 max-sm:right-3 max-sm:top-[calc(62px+env(safe-area-inset-top,0px))] sm:absolute sm:right-0 sm:top-11 sm:w-80 p-4 space-y-2.5 z-50 origin-top-right rl-sheet-enter">
                  <div className="flex items-center justify-between gap-2">
                    <Label>Notifications</Label>
                    {dismissedNotifIds.length > 0 && visibleNotifications.length === 0 && (
                      <button
                        type="button"
                        onClick={() => setDismissedNotifIds([])}
                        className="text-[11px] font-semibold text-[var(--accent)] hover:underline cursor-pointer"
                      >
                        Restore
                      </button>
                    )}
                  </div>
                  <ElasticScrollArea className="max-h-[calc(100dvh-11rem-env(safe-area-inset-top,0px)-env(safe-area-inset-bottom,0px))] space-y-2 pr-0.5">
                    {visibleNotifications.length === 0 ? (
                      <AnimatedEmptyState
                        icon={<AppIconTile name="empty_inbox" size={44} />}
                        title="No notifications yet."
                        description="Updates about tasks, PR reviews, and interviews will appear here."
                        action={
                          dismissedNotifIds.length > 0 ? (
                            <button
                              type="button"
                              onClick={() => setDismissedNotifIds([])}
                              className="rounded-lg border border-[var(--line-mid)] bg-[var(--surface)] px-3 py-1.5 text-[11px] font-semibold text-[var(--ink)] hover:bg-[var(--paper-2)] cursor-pointer"
                            >
                              Show dismissed
                            </button>
                          ) : undefined
                        }
                      />
                    ) : (
                      <div className="space-y-2">
                        {visibleNotifications.slice(0, 5).map((n) => (
                          <SwipeActionRow
                            key={n.id}
                            actionLabel="Dismiss"
                            actionIcon={<X className="h-3.5 w-3.5" />}
                            onAction={() =>
                              setDismissedNotifIds((prev) =>
                                prev.includes(n.id) ? prev : [...prev, n.id]
                              )
                            }
                          >
                            <div className="flex items-start justify-between gap-2 rounded-lg border border-[var(--line-soft)] bg-[var(--paper)] p-3 text-xs">
                              <div className="min-w-0 space-y-0.5">
                                <p className="font-bold text-[var(--ink)]">{n.title}</p>
                                <p className="text-[var(--ink-2)]">{n.message}</p>
                              </div>
                              <button
                                type="button"
                                aria-label={`Dismiss notification: ${n.title}`}
                                onClick={() =>
                                  setDismissedNotifIds((prev) =>
                                    prev.includes(n.id) ? prev : [...prev, n.id]
                                  )
                                }
                                className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-[var(--ink-3)] hover:bg-[var(--paper-2)] hover:text-[var(--ink)] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--focus)]"
                              >
                                <X className="h-3.5 w-3.5" aria-hidden="true" />
                              </button>
                            </div>
                          </SwipeActionRow>
                        ))}
                      </div>
                    )}
                  </ElasticScrollArea>
                </div>
              )}
            </div>

            {/* Single Unified Account Menu holding Theme, Plan & Billing, Install App, Copilot, Support, Privacy & Log Out */}
            <div ref={accountMenuRef} className="relative">
              <button
                type="button"
                onClick={() => {
                  setNotifOpen(false);
                  setAccountMenuOpen((v) => !v);
                }}
                aria-expanded={accountMenuOpen}
                aria-haspopup="menu"
                aria-label="Account menu"
                className="btn press min-h-[44px] min-w-[44px] !h-11 !px-2.5 lg:!h-9 lg:!px-2.5 gap-1.5 text-xs font-bold !border-[#4F46E5]/30 !bg-[#EEF2FF]/80 hover:!border-[#4F46E5]/55 dark:!border-[#818CF8]/35 dark:!bg-[#4F46E5]/18 active:scale-95 transition-transform"
              >
                <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-[#4F46E5] text-white shrink-0 shadow-xs">
                  <UserIcon className="h-3 w-3" />
                </span>
                <span className="hidden md:inline max-w-[110px] truncate">
                  {effectiveUser?.name?.split(" ")[0] || "Account"}
                </span>
                <ChevronDown
                  className={`h-3.5 w-3.5 text-[var(--ink-3)] transition-transform duration-150 ${
                    accountMenuOpen ? "rotate-180" : ""
                  }`}
                />
              </button>

              {accountMenuOpen && (
                <div
                  role="menu"
                  aria-label="Account actions"
                  className="fixed sm:absolute max-sm:left-3 max-sm:right-3 max-sm:w-auto sm:right-0 top-[calc(62px+env(safe-area-inset-top,0px))] sm:top-11 z-50 sm:w-[272px] rounded-2xl border border-[var(--line-mid)] bg-[var(--surface)] shadow-[var(--sh-xl)] p-1.5 space-y-1 origin-top-right rl-sheet-enter max-h-[calc(100dvh-7rem-env(safe-area-inset-top,0px)-env(safe-area-inset-bottom,0px))] overflow-y-auto no-scrollbar"
                >
                  <div className="px-2.5 py-2 border-b border-[var(--line-soft)] flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-[var(--ink)] truncate">
                        {effectiveUser?.name || "Student Account"}
                      </p>
                      <p className="text-[11px] text-[var(--ink-3)] truncate">
                        {effectiveUser?.email || (isProLocked ? "Free Starter" : "RoleLoop Pro")}
                      </p>
                    </div>
                    <span className="shrink-0 rounded-md border border-[var(--line-soft)] bg-[var(--paper-2)] px-1.5 py-0.5 font-mono text-[9.5px] font-bold uppercase text-[var(--ink-2)]">
                      {savedPlanStatus?.tier === "pro" ? "Pro" : "Starter"}
                    </span>
                  </div>

                  <Link
                    href="/profile"
                    role="menuitem"
                    onClick={() => setAccountMenuOpen(false)}
                    className="w-full flex items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-semibold text-[var(--ink)] hover:bg-[var(--hover)] no-underline transition-colors"
                  >
                    <GraduationCap className="h-3.5 w-3.5 shrink-0 text-[var(--accent)]" />
                    <span>Study Profile &amp; Year</span>
                  </Link>

                  {effectiveUser?.userType === "student" && savedPlanStatus?.tier !== "pro" ? (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setAccountMenuOpen(false);
                        void openUpgradeModal();
                      }}
                      className="w-full flex items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-xs font-bold text-[var(--accent)] hover:bg-[var(--hover)] cursor-pointer transition-colors"
                    >
                      <span className="flex items-center gap-2">
                        <Sparkles className="h-3.5 w-3.5 shrink-0" />
                        <span>Upgrade to Pro</span>
                      </span>
                      <span className="font-mono text-[10px] opacity-80">₹199/mo</span>
                    </button>
                  ) : (
                    <Link
                      href="/pricing"
                      role="menuitem"
                      onClick={() => setAccountMenuOpen(false)}
                      className="w-full flex items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-semibold text-[var(--ink)] hover:bg-[var(--hover)] no-underline transition-colors"
                    >
                      <Sparkles className="h-3.5 w-3.5 shrink-0 text-[var(--accent)]" />
                      <span>Plan &amp; Billing</span>
                    </Link>
                  )}

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setAccountMenuOpen(false);
                      setAiKeyModalOpen(true);
                    }}
                    className="sm:hidden w-full flex items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-xs font-semibold text-[var(--ink)] hover:bg-[var(--hover)] cursor-pointer transition-colors"
                  >
                    <span className="flex items-center gap-2">
                      <KeyRound className="h-3.5 w-3.5 shrink-0 text-[var(--ink-2)]" />
                      <span>My AI Key</span>
                    </span>
                    <span className="font-mono text-[10px] text-[var(--ink-3)] tabular-nums">
                      {!aiKeyMeta.configured
                        ? "Add"
                        : aiKeyMeta.keys?.[0]?.quota
                          ? `${aiKeyMeta.keys[0].quota.remainingPct}%`
                          : "On"}
                    </span>
                  </button>

                  <div className="px-2.5 py-1.5 flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[var(--ink-2)]">Theme</span>
                    <ThemeToggle className="!h-8 !px-2 text-xs" />
                  </div>

                  {!isStandaloneApp && (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setAccountMenuOpen(false);
                        window.dispatchEvent(new Event(PWA_INSTALL_TRIGGER_EVENT));
                      }}
                      className="lg:hidden w-full flex items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-semibold text-[var(--ink)] hover:bg-[var(--hover)] cursor-pointer transition-colors"
                    >
                      <Download className="h-3.5 w-3.5 shrink-0 text-[var(--ink-2)]" />
                      <span>Install App</span>
                    </button>
                  )}

                  {shouldShowVoiceTeacher(pathname) && (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setAccountMenuOpen(false);
                        window.dispatchEvent(new Event(VOICE_TEACHER_TOGGLE_EVENT));
                      }}
                      className="w-full flex items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-semibold text-[var(--ink)] hover:bg-[var(--hover)] cursor-pointer transition-colors"
                    >
                      <GraduationCap className="h-3.5 w-3.5 shrink-0 text-[var(--ink-2)]" />
                      <span>{VOICE_TEACHER_NAME} (AI)</span>
                    </button>
                  )}

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setAccountMenuOpen(false);
                      setHelpModalOpen(true);
                    }}
                    className="w-full flex items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-semibold text-[var(--ink)] hover:bg-[var(--hover)] cursor-pointer transition-colors"
                  >
                    <HelpCircle className="h-3.5 w-3.5 shrink-0 text-[var(--ink-2)]" />
                    <span>Help &amp; Support</span>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setAccountMenuOpen(false);
                      setPrivacyModalOpen(true);
                    }}
                    className="w-full flex items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-semibold text-[var(--ink)] hover:bg-[var(--hover)] cursor-pointer transition-colors"
                  >
                    <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-[var(--ink-2)]" />
                    <span>Privacy &amp; Data</span>
                  </button>

                  {pathname !== "/" && (
                    <div className="pt-1 mt-1 border-t border-[var(--line-soft)]">
                      <button
                        type="button"
                        role="menuitem"
                        disabled={signingOut}
                        onClick={() => {
                          setAccountMenuOpen(false);
                          void handleUniversalSignOut();
                        }}
                        className="w-full flex items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-semibold text-[var(--danger)] hover:bg-rose-500/10 cursor-pointer disabled:opacity-60 transition-colors"
                      >
                        <LogOut className="h-3.5 w-3.5 shrink-0" />
                        <span>{signingOut ? "Logging Out…" : "Log Out"}</span>
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </header>

        <main
          id="main-content"
          key={pathname}
          className={`flex-1 w-full mx-auto min-w-0 overflow-x-clip ${
            pathname.startsWith("/ai-studio")
              ? `flex flex-col max-w-none p-0 h-dvh max-h-dvh overflow-hidden max-lg:pt-[calc(56px+env(safe-area-inset-top,0px))] ${
                  keyboardOpen
                    ? "max-lg:pb-0"
                    : "max-lg:pb-[calc(62px+env(safe-area-inset-bottom,0px))]"
                } lg:h-[calc(100dvh-var(--header-height))] lg:max-h-[calc(100dvh-var(--header-height))]`
              : pathname.startsWith("/workflows")
                ? `flex flex-col max-w-[1480px] p-2 sm:p-2.5 lg:py-2 lg:px-3 max-lg:pt-[calc(56px+env(safe-area-inset-top,0px)+0.5rem)] ${
                    keyboardOpen
                      ? "pb-3"
                      : "pb-[calc(62px+env(safe-area-inset-bottom,0px)+1rem)]"
                  } lg:pb-2`
                : `max-w-[1480px] p-3 max-lg:pt-[calc(56px+env(safe-area-inset-top,0px)+0.75rem)] ${
                    keyboardOpen
                      ? "pb-4 sm:pb-6"
                      : "pb-[calc(5.75rem+env(safe-area-inset-bottom,0px))] sm:pb-[calc(5.75rem+env(safe-area-inset-bottom,0px))]"
                  } sm:p-5 sm:max-lg:pt-[calc(56px+env(safe-area-inset-top,0px)+1.25rem)] lg:p-6 lg:pb-20`
          }`}
        >
          {children}
        </main>

        {/* Native Android / iOS Portrait Bottom Tab Bar (5 crisp primary destinations) */}
        <nav
          aria-label="Mobile app navigation"
          className={`rl-mobile-tabbar fixed bottom-0 left-0 right-0 z-[50] lg:hidden print:hidden border-t border-[var(--line-soft)] ${
            keyboardOpen ? "hidden" : ""
          }`}
        >
          <div className="grid grid-cols-5 h-[62px] max-w-lg mx-auto px-1">
            {[
              {
                href: "/home",
                label: "Home",
                icon: Home,
                active: pathname === "/home",
              },
              {
                href: !isProLocked || starterVisualAllowed ? "/learn" : "/pricing?upgrade=pro",
                label: "Learn",
                icon: BookOpen,
                active: pathname.startsWith("/learn") || pathname.startsWith("/ai-academy"),
              },
              {
                href: "/playground",
                label: "Code",
                icon: Terminal,
                active: pathname.startsWith("/playground") || pathname.startsWith("/challenges"),
              },
              {
                href: "/workspace",
                label: "Work",
                icon: Code2,
                active: pathname.startsWith("/workspace") || pathname.startsWith("/tools") || pathname.startsWith("/flow"),
              },
              {
                href: "/qualifier",
                label: "Tests",
                icon: ClipboardCheck,
                active: pathname.startsWith("/qualifier") || pathname.startsWith("/interviews"),
              },
            ].map((tab) => {
              const TabIcon = tab.icon;
              const isTabPending = pendingNavHref === tab.href;
              return (
                <Link
                  key={tab.label}
                  href={tab.href}
                  prefetch={true}
                  onClick={(e) => {
                    if (shouldInterceptHref(tab.href)) {
                      e.preventDefault();
                      setGateTriggerHref(tab.href);
                      return;
                    }
                    try {
                      navigator.vibrate?.(6);
                    } catch {
                      // Haptics unavailable
                    }
                    window.scrollTo({ top: 0, left: 0, behavior: "instant" as ScrollBehavior });
                    const targetPath = tab.href.split("?")[0];
                    if (targetPath !== pathname) {
                      setPendingNavHref(tab.href);
                      setNavigating(true);
                      triggerScreenLoad();
                    }
                  }}
                  aria-current={tab.active ? "page" : undefined}
                  className={`rl-mobile-tab-item relative flex flex-col items-center justify-center gap-0.5 rounded-xl my-1 px-1 no-underline min-h-[44px] ${
                    tab.active || isTabPending
                      ? "text-[#1B1B4B] dark:text-white font-bold"
                      : "text-[var(--ink-3)] font-medium"
                  }`}
                >
                  <span
                    className={`rl-mobile-tab-pill flex items-center justify-center rounded-full px-3 py-1 ${
                      tab.active || isTabPending
                        ? "bg-[var(--accent)] text-[var(--accent-fg)] shadow-xs"
                        : "bg-transparent"
                    }`}
                  >
                    {isTabPending ? (
                      <Loader2 className="h-[18px] w-[18px] animate-spin text-white" />
                    ) : (
                      <TabIcon
                        className="h-[18px] w-[18px]"
                        strokeWidth={tab.active ? 2.25 : 1.75}
                      />
                    )}
                  </span>
                  <span className="text-[10.5px] leading-none tracking-tight">{tab.label}</span>
                </Link>
              );
            })}
          </div>
        </nav>
      </div>

      <RoadmapGateModal
        open={showRoadmapGate}
        title={roadmapGateCopy.title}
        message={roadmapGateCopy.message}
        dismissible={isOnHome}
        onClose={
          isOnHome
            ? () => {
                setHomeGateDismissed(true);
                setGateTriggerHref(null);
              }
            : undefined
        }
        onChooseRoadmap={handleChooseRoadmap}
      />

      {upgradeModalOpen && (
        <div
          ref={upgradeDialogRef}
          tabIndex={-1}
          role="dialog"
          aria-modal="true"
          aria-label="Upgrade to RoleLoop Pro"
          className="fixed inset-0 z-[90] flex items-start sm:items-center justify-center bg-black/55 backdrop-blur-md p-2.5 sm:p-5 pt-[max(0.75rem,env(safe-area-inset-top,0px))] pb-[max(0.75rem,env(safe-area-inset-bottom,0px))] overflow-y-auto"
          onClick={(e) => {
            if (e.target === e.currentTarget) setUpgradeModalOpen(false);
          }}
        >
          <div className="rl-sheet-enter w-full max-w-4xl rounded-[var(--r-lg)] border-2 border-[var(--ink)] bg-[var(--paper)] p-3.5 sm:p-5 pb-[calc(1rem+env(safe-area-inset-bottom,0px))] shadow-[var(--sh-xl)] space-y-3 my-auto overscroll-contain">
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-[var(--line-soft)]">
              <Mark color="yellow">Switch to RoleLoop Pro · Razorpay Checkout</Mark>
              <button
                type="button"
                onClick={() => setUpgradeModalOpen(false)}
                aria-label="Close upgrade popup"
                className="btn press !h-10 !w-10 sm:!h-8 sm:!w-8 !p-0"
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
          className="fixed inset-0 z-[90] flex items-start sm:items-center justify-center bg-black/55 backdrop-blur-md p-2.5 sm:p-5 pt-[max(0.75rem,env(safe-area-inset-top,0px))] pb-[max(0.75rem,env(safe-area-inset-bottom,0px))] overflow-y-auto"
          onClick={(e) => {
            if (e.target === e.currentTarget) setHelpModalOpen(false);
          }}
        >
          <div className="rl-sheet-enter relative w-full max-w-2xl rounded-[var(--r-lg)] border border-[var(--line-mid)] bg-[var(--paper)] shadow-2xl overflow-hidden my-auto overscroll-contain">
            <div className="flex items-start justify-between gap-4 border-b border-[var(--line-soft)] bg-[var(--paper-2)] px-4 sm:px-6 py-4">
              <div className="space-y-1 min-w-0">
                <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                  Support desk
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
                className="btn press !h-10 !w-10 sm:!h-8 sm:!w-8 !p-0 shrink-0"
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
      {idleWarningOpen && (() => {
        const ratio = Math.max(0, Math.min(1, idleRemainingMs / IDLE_WARNING_GRACE_MS));
        const urgent = idleRemainingMs <= 30_000;
        const warning = idleRemainingMs <= 60_000 && !urgent;
        const formatted = formatIdleCountdown(idleRemainingMs);
        return (
          <div
            ref={idleDialogRef}
            tabIndex={-1}
            role="dialog"
            aria-modal="true"
            aria-labelledby="rl-idle-dialog-title"
            aria-describedby="rl-idle-dialog-desc"
            className="fixed inset-0 z-[120] flex items-center justify-center bg-black/65 backdrop-blur-md p-4 pt-[max(1rem,env(safe-area-inset-top,0px))] pb-[max(1rem,env(safe-area-inset-bottom,0px))]"
          >
            <div className="rl-sheet-enter w-full max-w-[400px] overflow-hidden rounded-[22px] border border-[var(--line-mid)] bg-[var(--surface)] shadow-[var(--sh-xl)]">
              <div className="p-5 sm:p-6 space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#4F46E5]/10 text-[#4F46E5] dark:text-[#A5B4FC]">
                    <Clock className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <span
                    aria-live="polite"
                    className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-mono text-[11px] font-extrabold tabular-nums ${
                      urgent
                        ? "border-rose-500/40 bg-rose-500/12 text-rose-700 dark:text-rose-300"
                        : warning
                          ? "border-amber-500/40 bg-amber-500/12 text-amber-800 dark:text-amber-300"
                          : "border-[#4F46E5]/30 bg-[#4F46E5]/10 text-[#4F46E5] dark:text-[#A5B4FC]"
                    }`}
                  >
                    Auto-logout in {formatted}
                  </span>
                </div>

                <div className="space-y-1.5">
                  <h2
                    id="rl-idle-dialog-title"
                    className="text-lg font-extrabold tracking-tight text-[var(--ink)]"
                  >
                    Still working?
                  </h2>
                  <p
                    id="rl-idle-dialog-desc"
                    className="text-sm font-medium leading-relaxed text-[var(--ink-2)]"
                  >
                    You&rsquo;ve been inactive for 5 minutes. Continue to stay signed in, or we&rsquo;ll log you out safely when the timer reaches 00:00.
                  </p>
                </div>

                <div
                  aria-hidden="true"
                  className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--paper-2)]"
                >
                  <div
                    className={`h-full w-full origin-left rounded-full transition-transform duration-1000 ease-linear motion-reduce:transition-none ${
                      urgent
                        ? "bg-rose-500"
                        : warning
                          ? "bg-amber-500"
                          : "bg-[#4F46E5]"
                    }`}
                    style={{ transform: `scaleX(${ratio})` }}
                  />
                </div>

                <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2.5 pt-1">
                  <button
                    type="button"
                    onClick={() => void handleUniversalSignOut()}
                    className="min-h-[48px] sm:min-h-[40px] w-full sm:w-auto rounded-xl border border-[var(--line-mid)] bg-[var(--paper-2)] hover:bg-[var(--surface)] px-4 text-sm font-bold text-[var(--ink)] transition-colors cursor-pointer"
                  >
                    Log Out Now
                  </button>
                  <button
                    type="button"
                    disabled={idleRefreshing}
                    onClick={() => void handleContinueSession()}
                    className="min-h-[48px] sm:min-h-[40px] w-full sm:w-auto rounded-xl bg-[#4F46E5] hover:bg-[#4338CA] px-5 text-sm font-bold text-white shadow-sm transition-colors cursor-pointer disabled:opacity-60"
                  >
                    {idleRefreshing ? "Continuing..." : "Continue Session"}
                  </button>
                </div>
              </div>
            </div>
          </div>
        );
      })()}
      <PersonalAiKeyModal
        open={aiKeyModalOpen}
        onClose={() => setAiKeyModalOpen(false)}
        isPro={!isProLocked}
        onChanged={setAiKeyMeta}
      />
      <DataPrivacyModal
        open={privacyModalOpen}
        onClose={() => setPrivacyModalOpen(false)}
      />
    </div>
  );
}
