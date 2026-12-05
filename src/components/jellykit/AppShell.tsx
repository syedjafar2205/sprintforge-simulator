"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Award, Kanban, Layers, Map, Menu, Wrench, X } from "lucide-react";
import { Label, Mark, ThemeToggle } from "./ui";

export interface AppShellProps {
  groupId?: string;
  groupName?: string;
  phaseNumber?: number;
  sprintNumber?: number;
  activeRoleLabel?: string;
  activeRoleColor?: string;
  portfolioUsername?: string;
  headerRight?: React.ReactNode;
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
  headerRight,
  children,
}: AppShellProps) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  const navItems = [
    { href: "/", label: "Lobby", icon: Layers, color: "yellow" },
    {
      href: "/workspace",
      label: "My Role Workspace",
      icon: Kanban,
      color: "blue",
    },
    {
      href: "/workspace?tab=roadmap",
      label: "100-Project Roadmap",
      icon: Map,
      color: "lavender",
    },
    {
      href: "/tools",
      label: "Company Tools",
      icon: Wrench,
      color: "orange",
    },
    {
      href: `/portfolio/${portfolioUsername}`,
      label: "Proof Portfolio",
      icon: Award,
      color: "acid",
    },
  ];

  const sidebarContent = (
    <div className="flex h-full flex-col p-4 gap-6">
      <Link href="/" className="flex items-center gap-2 no-underline">
        <span className="mark text-sm font-black tracking-tight px-2 py-1">
          SPRINTFORGE
        </span>
        <span className="label text-[10px]">100 SPRINTS</span>
      </Link>

      <div className="card-flat p-3 space-y-2">
        <Label>Active Squad</Label>
        <p className="text-sm font-extrabold leading-snug">{groupName}</p>
        <div className="flex flex-wrap gap-1.5">
          <Mark color="yellow" className="text-[10px]">
            Project {phaseNumber}/100
          </Mark>
          <Mark color="cyan" className="text-[10px]">
            Sprint {sprintNumber}/5
          </Mark>
        </div>
      </div>

      <nav className="space-y-1.5" aria-label="Main navigation">
        <Label className="px-1">Workspace</Label>
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive =
            item.href === "/"
              ? pathname === "/"
              : pathname.startsWith(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setMobileOpen(false)}
              className={`press flex items-center gap-2.5 rounded-[var(--r)] border-2 px-3 py-2.5 text-xs font-bold transition-all no-underline ${
                isActive
                  ? "border-[var(--ink)] bg-[var(--paper)] shadow-[var(--sh-sm)]"
                  : "border-transparent hover:border-[var(--ink)] hover:bg-[var(--paper)]"
              }`}
            >
              <span
                className="flex h-6 w-6 shrink-0 items-center justify-center rounded-[var(--r-sm)] border-2 border-[var(--ink)]"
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
  );

  return (
    <div className="min-h-screen bg-[var(--paper)] text-[var(--ink)] flex">
      {/* Desktop 248px Sidebar */}
      <aside
        className="hidden lg:block shrink-0 border-r-2 border-[var(--ink)] bg-[var(--surface)]"
        style={{ width: "var(--sidebar-width)" }}
      >
        <div className="sticky top-0 h-screen overflow-y-auto">
          {sidebarContent}
        </div>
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
          className="sticky top-0 z-30 flex items-center justify-between border-b-2 border-[var(--ink)] bg-[var(--surface)] px-4 lg:px-8"
          style={{ height: "var(--header-height)" }}
        >
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="btn press lg:hidden !h-9 !px-2.5"
              aria-label="Open navigation"
            >
              <Menu className="h-4 w-4" />
            </button>
            <span className="label hidden sm:inline truncate">
              {groupName}
            </span>
            {activeRoleLabel && (
              <Mark color={activeRoleColor} className="text-xs">
                {activeRoleLabel}
              </Mark>
            )}
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {headerRight}
            <ThemeToggle />
          </div>
        </header>

        <main className="flex-1 p-4 lg:p-8 max-w-6xl w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
