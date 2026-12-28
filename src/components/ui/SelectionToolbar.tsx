"use client";

import React, { useEffect } from "react";
import { X } from "lucide-react";

export interface SelectionToolbarAction {
  id: string;
  label: string;
  icon?: React.ReactNode;
  onClick: () => void;
  variant?: "default" | "primary" | "danger";
}

export interface SelectionToolbarProps {
  count: number;
  unitLabel?: string;
  actions: SelectionToolbarAction[];
  onDismiss: () => void;
  position?: "bottom" | "top";
  className?: string;
}

/**
 * Selection-aware floating toolbar with frosted blur (`prefers-reduced-transparency`
 * fallback), `tabular-nums` live count, viewport-safe anchoring, and Escape dismiss.
 */
export function SelectionToolbar({
  count,
  unitLabel = "selected",
  actions,
  onDismiss,
  position = "bottom",
  className = "",
}: SelectionToolbarProps) {
  const open = count > 0;

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onDismiss();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onDismiss]);

  return (
    <div
      role="toolbar"
      aria-label="Selection actions"
      aria-hidden={!open}
      className={`fixed left-1/2 z-[95] flex max-w-[calc(100%-1.5rem)] items-center gap-2 rounded-full px-3 py-1.5 rl-selection-toolbar ${
        position === "top"
          ? "top-[calc(var(--header-height)+12px+env(safe-area-inset-top,0px))]"
          : "bottom-[calc(var(--mobile-tabbar-height)+14px+env(safe-area-inset-bottom,0px))] lg:bottom-6"
      } ${className}`.trim()}
      style={{
        transform: open
          ? "translate3d(-50%, 0, 0) scale(1)"
          : position === "top"
            ? "translate3d(-50%, -12px, 0) scale(0.95)"
            : "translate3d(-50%, 12px, 0) scale(0.95)",
        opacity: open ? 1 : 0,
        pointerEvents: open ? "auto" : "none",
      }}
    >
      <span
        aria-live="polite"
        className="whitespace-nowrap pl-1 pr-1 text-xs font-semibold text-[var(--ink)] tabular-nums"
      >
        {count} {unitLabel}
      </span>

      <span aria-hidden="true" className="h-4 w-px bg-[var(--line-soft)] shrink-0" />

      <div className="flex items-center gap-1">
        {actions.map((action) => (
          <button
            key={action.id}
            type="button"
            tabIndex={open ? 0 : -1}
            onClick={action.onClick}
            className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-full px-3 text-xs font-semibold whitespace-nowrap cursor-pointer transition-[transform,opacity,background-color] duration-150 active:scale-[0.96] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus)] ${
              action.variant === "primary"
                ? "bg-[var(--accent)] text-[var(--accent-fg)]"
                : action.variant === "danger"
                  ? "bg-[var(--danger)] text-white"
                  : "text-[var(--ink)] hover:bg-[var(--hover)]"
            }`}
          >
            {action.icon}
            <span>{action.label}</span>
          </button>
        ))}
      </div>

      <button
        type="button"
        tabIndex={open ? 0 : -1}
        onClick={onDismiss}
        aria-label="Clear selection"
        className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[var(--ink-3)] hover:bg-[var(--hover)] hover:text-[var(--ink)] cursor-pointer transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus)]"
      >
        <X className="h-3.5 w-3.5" aria-hidden="true" />
      </button>
    </div>
  );
}
