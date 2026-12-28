"use client";

import React from "react";
import { Check } from "lucide-react";

export interface ConnectedStepItem {
  id: string;
  label: string;
}

export interface ConnectedStepperProps {
  steps: ConnectedStepItem[];
  activeIndex: number;
  onSelect?: (index: number) => void;
  ariaLabel?: string;
  className?: string;
}

/**
 * Multi-step connected progress indicator using GPU-composited `scaleX`
 * line fills from `transform-origin: left` synced with node check/ring state.
 * Interruptible CSS transitions handle rapid forward/back step jumps cleanly.
 */
export function ConnectedStepper({
  steps,
  activeIndex,
  onSelect,
  ariaLabel = "Step progress",
  className = "",
}: ConnectedStepperProps) {
  const count = steps.length;
  if (count === 0) return null;
  const clamped = Math.max(0, Math.min(count - 1, activeIndex));
  const progress = count > 1 ? clamped / (count - 1) : 1;

  return (
    <div
      role="group"
      aria-label={ariaLabel}
      className={`relative flex items-center ${className}`.trim()}
      style={{ minWidth: Math.min(180, Math.max(88, count * 28)) }}
    >
      {/* Track background */}
      <div
        aria-hidden="true"
        className="absolute left-2.5 right-2.5 top-1/2 -translate-y-1/2 h-[2px] rounded-full bg-[var(--line-soft)]"
      />
      {/* Active GPU scaleX fill */}
      <div
        aria-hidden="true"
        className="rl-stepper-fill absolute left-2.5 right-2.5 top-1/2 -translate-y-1/2 h-[2px] rounded-full bg-[var(--accent)]"
        style={{ transform: `scaleX(${progress})` }}
      />

      <div className="relative flex w-full items-center justify-between gap-2">
        {steps.map((step, idx) => {
          const isComplete = idx < clamped;
          const isActive = idx === clamped;
          const commonClass = `rl-stepper-node relative inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full border text-[10px] font-bold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus)] ${
            isActive
              ? "border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-fg)] shadow-xs"
              : isComplete
                ? "border-[var(--accent)] bg-[var(--surface)] text-[var(--accent)]"
                : "border-[var(--line-mid)] bg-[var(--surface)] text-[var(--ink-3)]"
          }`;

          const content = isComplete ? (
            <Check className="h-3 w-3" strokeWidth={3} aria-hidden="true" />
          ) : (
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                isActive ? "bg-[var(--accent-fg)]" : "bg-[var(--line-mid)]"
              }`}
              aria-hidden="true"
            />
          );

          if (!onSelect) {
            return (
              <span
                key={step.id}
                aria-current={isActive ? "step" : undefined}
                aria-label={`Step ${idx + 1}: ${step.label}`}
                className={commonClass}
              >
                {content}
              </span>
            );
          }

          return (
            <button
              key={step.id}
              type="button"
              onClick={() => onSelect(idx)}
              aria-current={isActive ? "step" : undefined}
              aria-label={`Go to step ${idx + 1}: ${step.label}`}
              title={step.label}
              className={`${commonClass} cursor-pointer`}
            >
              {content}
            </button>
          );
        })}
      </div>
    </div>
  );
}
