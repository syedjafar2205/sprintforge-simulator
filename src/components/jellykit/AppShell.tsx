"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Award,
  Kanban,
  Layers,
  Menu,
  MessageSquare,
  Users,
  X,
} from "lucide-react";
import { Label, Mark, ThemeToggle } from "./ui";

export interface AppShellProps {
  groupId?: string;
  groupName?: string;
  phaseNumber?: number;
  sprintNumber?: number;
  activeRoleLabel?: string;
  activeRoleColor?: string;
  portfolioUsername?: string;
  children: React.ReactNode;
}

export function AppShell({
  groupId = "group-alpha",
  groupName = "Squad Alpha · ShopFast",
  phaseNumber = 1,
  sprintNumber = 1,
  activeRoleLabel,
  activeRoleColor = "yellow",
  portfolioUsername = "aarav_fe",
  children,
}: AppShellProps) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  const navItems = [
    { href: "/", label: "Cohort Lobby", icon: Layers, color: "yellow" },
    {
      href: `/groups/${groupId}/workspace`,
      label: "Sprint Workspace",
      icon: Kanban,
      color: "blue",
    },
    {
      href: `/groups/${groupId}/roles`,
      label: "Role Rotation (10 Phases)",
      icon: Users,
      color: "lavender",
    },
    {
      href: `/groups/${groupId}/workspace?tab=standups`,
      label: "Daily Standup & Retro",
      icon: MessageSquare,
      color: "mint",
    },
    {
      href: `/portfolio/${portfolioUsername}`,
      label: "Proof Portfolio",
      icon: Award,
      color: "acid",
    },
  ];

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between p-4">
      <div className="space-y-6">
        <Link href="/" className="flex items-center gap-2.5 no-underline">
          <span className="mark text-base font-black tracking-tight px-2 py-1">
            SPRINTFORGE
          </span>
          <span className="label text-[10px]">SIMULATOR</span>
        </Link>

        <div className="card-flat p-3 space-y-1.5">
          <Label>Active Squad</Label>
          <p className="text-sm font-extrabold leading-snug">{groupName}</p>
          <div className="flex flex-wrap gap-1.5 pt-1">
            <Mark color="yellow" className="text-[11px]">
              Phase {phaseNumber}/10
            </Mark>
            <Mark color="cyan" className="text-[11px]">
              Sprint {sprintNumber}/100
            </Mark>
          </div>
        </div>

        <nav className="space-y-1.5" aria-label="Main navigation">
          <Label className="px-1">Navigation</Label>
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive =
              item.href === "/"
                ? pathname === "/"
                : pathname.startsWith(item.href.split("?")[0]);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className={`press flex items-center gap-2.5 rounded-[var(--r)] border-2 px-3 py-2 text-xs font-bold transition-all ${
                  isActive
                    ? "border-[var(--ink)] bg-[var(--surface)] shadow-[var(--sh-sm)]"
                    : "border-transparent hover:border-[var(--ink)] hover:bg-[var(--surface)]"
                }`}
              >
                <span
                  className="flex h-6 w-6 items-center justify-center rounded-[var(--r-sm)] border-2 border-[var(--ink)]"
                  style={{ backgroundColor: `var(--${item.color})`, color: "#111" }}
                >
                  <Icon className="h-3.5 w-3.5" />
                </span>
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>
      </div>

      <div className="card-flat p-3 space-y-1">
        <Label>2-Week Sprint Cadence</Label>
        <p className="text-xs text-[var(--ink-2)]">
          10 Phases × 10 Sprints = 100 Sprints until graduation.
        </p>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[var(--paper)] text-[var(--ink)] flex">
      {/* Desktop 248px Sidebar */}
      <aside
        className="hidden lg:block shrink-0 border-r-2 border-[var(--ink)] bg-[var(--surface)]"
        style={{ width: "var(--sidebar-width)" }}
      >
        <div className="sticky top-0 h-screen overflow-y-auto">{sidebarContent}</div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/40"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 w-[248px] border-r-2 border-[var(--ink)] bg-[var(--surface)]">
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              className="btn press absolute right-3 top-3 !h-8 !px-2"
              aria-label="Close navigation"
            >
              <X className="h-4 w-4" />
            </button>
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Sticky 56px Header */}
        <header
          className="sticky top-0 z-30 flex items-center justify-between border-b-2 border-[var(--ink)] bg-[var(--surface)] px-4 lg:px-6"
          style={{ height: "var(--header-height)" }}
        >
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="btn press lg:hidden !h-9 !px-2.5"
              aria-label="Open navigation"
            >
              <Menu className="h-4 w-4" />
            </button>
            <span className="label hidden sm:inline">
              End-to-End Company Workflow
            </span>
            {activeRoleLabel && (
              <Mark color={activeRoleColor} className="text-xs">
                Role: {activeRoleLabel}
              </Mark>
            )}
          </div>

          <div className="flex items-center gap-2.5">
            <Link
              href={`/groups/${groupId}/workspace`}
              className="btn btn-primary press !h-9 text-xs"
            >
              Open Sprint Board
            </Link>
            <ThemeToggle />
          </div>
        </header>

        <main className="flex-1 p-4 lg:p-6 max-w-7xl w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
