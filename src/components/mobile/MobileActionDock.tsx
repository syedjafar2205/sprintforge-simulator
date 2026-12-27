"use client";

import React from "react";

interface MobileActionDockProps {
  children: React.ReactNode;
  className?: string;
  ariaLabel?: string;
}

/**
 * Compact thumb-zone dock positioned directly above AppShell's 62px mobile tab bar.
 * Hidden automatically on lg+ desktop screens.
 */
export function MobileActionDock({
  children,
  className = "",
  ariaLabel = "Quick actions",
}: MobileActionDockProps) {
  return (
    <div
      role="region"
      aria-label={ariaLabel}
      className={`lg:hidden fixed left-0 right-0 bottom-[calc(var(--mobile-tabbar-height,62px)+env(safe-area-inset-bottom,0px))] z-[45] px-3 py-2 border-t border-[var(--line-soft)] bg-[var(--surface)]/95 backdrop-blur-md shadow-[0_-4px_16px_rgba(22,24,46,0.08)] print:hidden ${className}`}
    >
      <div className="max-w-lg mx-auto flex items-center gap-2">{children}</div>
    </div>
  );
}
