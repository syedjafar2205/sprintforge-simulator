"use client";

import React from "react";

export interface SkeletonTransitionProps {
  loading: boolean;
  skeleton: React.ReactNode;
  children: React.ReactNode;
  /** Optional stagger index (0-based) for non-uniform 30-60ms list entrances */
  staggerIndex?: number;
  className?: string;
}

const NON_UNIFORM_DELAYS_MS = [0, 35, 65, 105, 140, 185, 225, 270];

/**
 * CLS-zero skeleton-to-content cross-fade using GPU translateX shimmer
 * and subtle opacity + translateY(6px -> 0) + blur(2px -> 0) handoff.
 */
export function SkeletonTransition({
  loading,
  skeleton,
  children,
  staggerIndex,
  className = "",
}: SkeletonTransitionProps) {
  if (loading) {
    return (
      <div aria-busy="true" className={className}>
        {skeleton}
      </div>
    );
  }

  const delayMs =
    typeof staggerIndex === "number"
      ? NON_UNIFORM_DELAYS_MS[staggerIndex % NON_UNIFORM_DELAYS_MS.length]
      : 0;

  return (
    <div
      className={`rl-content-handoff ${className}`.trim()}
      style={delayMs > 0 ? { animationDelay: `${delayMs}ms` } : undefined}
    >
      {children}
    </div>
  );
}

export function SkeletonBlock({
  className = "",
}: {
  className?: string;
}) {
  return (
    <div
      aria-hidden="true"
      className={`rl-skeleton-block rounded-lg ${className}`.trim()}
    />
  );
}
