"use client";

import React from "react";
import { ChevronDown } from "lucide-react";

export interface TrackPickerItem {
  id: string;
  label: string;
  pillLabel?: string;
  ariaLabel?: string;
  dotTitle?: string;
  locked?: boolean;
  icon?: React.ReactNode;
}

export interface TrackPickerGroup {
  label: string;
  items: TrackPickerItem[];
}

export interface TrackPickerBarProps {
  activeId: string;
  onSelect: (id: string) => void;
  groups: TrackPickerGroup[];
  desktopItems?: TrackPickerItem[];
  ariaLabel: string;
  dataTour?: string;
  sticky?: boolean;
  trailing?: React.ReactNode;
  className?: string;
}

export function TrackPickerBar({
  activeId,
  onSelect,
  groups,
  desktopItems,
  ariaLabel,
  dataTour,
  sticky = true,
  trailing,
  className = "",
}: TrackPickerBarProps) {
  const pills = desktopItems ?? groups.flatMap((g) => g.items);
  const useOptGroups = groups.length > 1;

  return (
    <div
      data-tour={dataTour}
      className={`${sticky ? "rl-sticky-stable sticky top-[calc(var(--header-height)+env(safe-area-inset-top,0px))] z-30 " : ""}rounded-[var(--r-lg)] border border-[var(--line-mid)] bg-[var(--surface)] px-3 py-2 shadow-[var(--sh-sm)] ${className}`.trim()}
    >
      <div className="flex items-center justify-between gap-2 min-w-0">
        {/* Mobile (<md): Full-width native select — zero clipping, reaches every track */}
        <div className="relative flex-1 min-w-0 md:hidden">
          <select
            aria-label={ariaLabel}
            value={activeId}
            onChange={(e) => onSelect(e.target.value)}
            className="min-h-[44px] w-full rounded-[8px] border border-[var(--line-mid)] bg-[var(--paper)] pl-3 pr-9 text-base font-bold text-[var(--ink)] appearance-none focus:border-[var(--accent)] focus:outline-none cursor-pointer"
          >
            {useOptGroups
              ? groups.map((group) => (
                  <optgroup key={group.label} label={group.label}>
                    {group.items.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.label}
                        {item.locked ? " (Pro)" : ""}
                      </option>
                    ))}
                  </optgroup>
                ))
              : groups.flatMap((g) => g.items).map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.label}
                    {item.locked ? " (Pro)" : ""}
                  </option>
                ))}
          </select>
          <ChevronDown
            className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--ink-2)]"
            aria-hidden="true"
          />
        </div>

        {/* Desktop (md+): Horizontal pill strip with subtle right-edge fade */}
        <div className="relative hidden md:flex items-center min-w-0 flex-1">
          <div
            role="tablist"
            aria-label={ariaLabel}
            className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5 pr-7 min-w-0 flex-1"
          >
            {pills.map((item) => {
              const isActive = item.id === activeId;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  aria-label={item.ariaLabel ?? item.label}
                  onClick={() => onSelect(item.id)}
                  className={`inline-flex items-center gap-1.5 h-9 px-3 rounded-[8px] border text-xs whitespace-nowrap transition-colors duration-150 shrink-0 cursor-pointer ${
                    isActive
                      ? "border-[var(--accent)] bg-[var(--accent)]/12 text-[var(--accent)] font-extrabold shadow-xs"
                      : "border-[var(--line-soft)] bg-[var(--surface)] text-[var(--ink-2)] hover:border-[var(--line-mid)] hover:text-[var(--ink)] font-semibold"
                  }`}
                >
                  {item.icon}
                  <span>{item.pillLabel ?? item.label}</span>
                  {item.dotTitle && !isActive && (
                    <span
                      title={item.dotTitle}
                      className="h-1.5 w-1.5 rounded-full bg-[var(--accent)] shrink-0"
                    />
                  )}
                </button>
              );
            })}
          </div>
          <div
            aria-hidden="true"
            className="pointer-events-none absolute right-0 top-0 bottom-0 w-8 bg-gradient-to-l from-[var(--surface)] to-transparent"
          />
        </div>

        {trailing && (
          <div className="flex items-center gap-1.5 shrink-0 pl-1.5 border-l border-[var(--line-soft)]">
            {trailing}
          </div>
        )}
      </div>
    </div>
  );
}
