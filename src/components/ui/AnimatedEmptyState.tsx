"use client";

import React from "react";

export interface AnimatedEmptyStateProps {
  icon?: React.ReactNode;
  title: string;
  description?: string;
  action?: React.ReactNode;
  className?: string;
}

/**
 * Staggered empty-state reveal bridging `items.length: 1 -> 0` and `0 -> 1`.
 * Uses opacity + translateY(8px -> 0) + scale(0.98 -> 1) with 30-60ms stagger;
 * CTA remains immediately interactive.
 */
export function AnimatedEmptyState({
  icon,
  title,
  description,
  action,
  className = "",
}: AnimatedEmptyStateProps) {
  return (
    <div
      className={`flex flex-col items-center gap-1.5 py-4 px-2 text-center ${className}`.trim()}
    >
      {icon && (
        <div className="rl-empty-stagger" style={{ animationDelay: "0ms" }}>
          {icon}
        </div>
      )}
      <p
        className="rl-empty-stagger text-xs font-semibold text-[var(--ink-2)]"
        style={{ animationDelay: "40ms" }}
      >
        {title}
      </p>
      {description && (
        <p
          className="rl-empty-stagger text-[11.5px] text-[var(--ink-3)] max-w-[30ch]"
          style={{ animationDelay: "75ms" }}
        >
          {description}
        </p>
      )}
      {action && (
        <div className="rl-empty-stagger pt-1" style={{ animationDelay: "115ms" }}>
          {action}
        </div>
      )}
    </div>
  );
}
