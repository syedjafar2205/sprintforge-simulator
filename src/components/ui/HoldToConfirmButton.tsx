"use client";

import React, { useEffect, useRef, useState } from "react";
import { Check } from "lucide-react";

export interface HoldToConfirmButtonProps {
  label: string;
  holdingLabel?: string;
  doneLabel?: string;
  holdMs?: number;
  disabled?: boolean;
  onConfirm: (el: HTMLButtonElement | null) => void;
  icon?: React.ReactNode;
  className?: string;
}

/**
 * Destructive/high-stakes Hold-to-Confirm button with `clip-path` linear fill,
 * 200ms snap-back on early release, Space/Enter keyboard hold support,
 * optional `navigator.vibrate(10)` feedback, and ARIA live status announcement.
 */
export function HoldToConfirmButton({
  label,
  holdingLabel = "Keep holding…",
  doneLabel = "Confirmed",
  holdMs = 1500,
  disabled = false,
  onConfirm,
  icon,
  className = "",
}: HoldToConfirmButtonProps) {
  const btnRef = useRef<HTMLButtonElement | null>(null);
  const timerRef = useRef<number | null>(null);
  const [holding, setHolding] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const [statusAnnouncement, setStatusAnnouncement] = useState("");

  const clearHold = (announceCancel = false) => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    setHolding(false);
    if (announceCancel) {
      setStatusAnnouncement("Hold canceled");
    }
  };

  useEffect(() => () => clearHold(false), []);

  const startHold = () => {
    if (disabled || confirmed || timerRef.current !== null) return;
    setHolding(true);
    setStatusAnnouncement(`Holding to confirm. Keep holding for ${(holdMs / 1000).toFixed(1)} seconds.`);
    timerRef.current = window.setTimeout(() => {
      timerRef.current = null;
      setHolding(false);
      setConfirmed(true);
      setStatusAnnouncement(doneLabel);
      try {
        navigator.vibrate?.(10);
      } catch {
        // Vibration not supported
      }
      onConfirm(btnRef.current);
    }, holdMs);
  };

  return (
    <div className="relative w-full">
      <button
        ref={btnRef}
        type="button"
        disabled={disabled}
        data-holding={holding ? "true" : "false"}
        aria-label={label}
        onPointerDown={(e) => {
          if (e.pointerType === "mouse" && e.button !== 0) return;
          startHold();
        }}
        onPointerUp={() => {
          if (holding) clearHold(true);
        }}
        onPointerLeave={() => {
          if (holding) clearHold(true);
        }}
        onPointerCancel={() => {
          if (holding) clearHold(true);
        }}
        onKeyDown={(e) => {
          if ((e.key === " " || e.key === "Enter") && !e.repeat) {
            e.preventDefault();
            startHold();
          }
        }}
        onKeyUp={(e) => {
          if (e.key === " " || e.key === "Enter") {
            if (holding) clearHold(true);
          }
        }}
        onBlur={() => {
          if (holding) clearHold(true);
        }}
        className={`rl-hold-btn w-full min-h-[42px] inline-flex items-center justify-center gap-2 rounded-xl border border-red-600/70 bg-red-600/12 px-3 py-2 text-xs font-bold text-red-700 dark:text-red-300 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed select-none ${className}`.trim()}
      >
        <span
          aria-hidden="true"
          className="rl-hold-fill bg-red-600"
          style={{
            transitionDuration: holding ? `${holdMs}ms` : "200ms",
            transitionTimingFunction: holding ? "linear" : "cubic-bezier(0.23, 1, 0.32, 1)",
          }}
        />
        <span
          className={`relative z-10 inline-flex items-center gap-2 transition-colors duration-150 ${
            holding || confirmed ? "text-white" : ""
          }`}
        >
          {confirmed ? (
            <>
              <Check className="h-4 w-4 shrink-0" strokeWidth={2.5} aria-hidden="true" />
              <span>{doneLabel}</span>
            </>
          ) : (
            <>
              {icon}
              <span>{holding ? holdingLabel : label}</span>
            </>
          )}
        </span>
      </button>
      <span role="status" aria-live="polite" className="sr-only">
        {statusAnnouncement}
      </span>
    </div>
  );
}
