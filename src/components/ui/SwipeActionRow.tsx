"use client";

import React, { useEffect, useRef, useState } from "react";
import { computeRubberBand } from "./ElasticScrollArea";

export interface SwipeActionRowProps {
  actionLabel: string;
  actionIcon?: React.ReactNode;
  onAction: () => void;
  children: React.ReactNode;
  className?: string;
}

const DIRECTION_LOCK_PX = 10;
const ACTION_REVEAL_PX = 84;
const COMMIT_DISTANCE_PX = 76;
const COMMIT_VELOCITY = 0.11;

/**
 * Pointer-Events horizontal swipe row with `setPointerCapture`,
 * ~10px direction-lock hysteresis, 1:1 grab-offset tracking, velocity commit,
 * rubber-band resistance past max travel, and accessible non-swipe button fallback.
 */
export function SwipeActionRow({
  actionLabel,
  actionIcon,
  onAction,
  children,
  className = "",
}: SwipeActionRowProps) {
  const surfaceRef = useRef<HTMLDivElement | null>(null);
  const pointerIdRef = useRef<number | null>(null);
  const startXRef = useRef(0);
  const startYRef = useRef(0);
  const startTimeRef = useRef(0);
  const lockedAxisRef = useRef<"none" | "x" | "y">("none");
  const currentOffsetRef = useRef(0);
  const [swiping, setSwiping] = useState(false);
  const [revealed, setRevealed] = useState(false);
  const reducedMotionRef = useRef(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => {
      reducedMotionRef.current = mq.matches;
    };
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  const applyTransform = (x: number, animate = false) => {
    const el = surfaceRef.current;
    if (!el) return;
    currentOffsetRef.current = x;
    el.style.transition =
      animate && !reducedMotionRef.current
        ? "transform 240ms cubic-bezier(0.23, 1, 0.32, 1)"
        : "none";
    el.style.transform = `translate3d(${x}px, 0, 0)`;
  };

  const resetRow = () => {
    setSwiping(false);
    setRevealed(false);
    applyTransform(0, true);
  };

  const commitAction = () => {
    setSwiping(false);
    if (!reducedMotionRef.current && surfaceRef.current) {
      surfaceRef.current.style.transition =
        "transform 200ms cubic-bezier(0.23, 1, 0.32, 1), opacity 180ms cubic-bezier(0.23, 1, 0.32, 1)";
      surfaceRef.current.style.transform = "translate3d(-100%, 0, 0)";
      surfaceRef.current.style.opacity = "0";
      window.setTimeout(onAction, 180);
    } else {
      onAction();
    }
  };

  return (
    <div className={`relative overflow-hidden rounded-lg ${className}`.trim()}>
      {/* Revealed action slot */}
      <div
        className={`absolute inset-y-0 right-0 flex w-[84px] items-center justify-center bg-[var(--danger)] transition-opacity duration-150 ${
          swiping || revealed ? "opacity-100" : "opacity-0 pointer-events-none"
        }`}
      >
        <button
          type="button"
          onClick={commitAction}
          aria-label={actionLabel}
          className="flex h-full w-full flex-col items-center justify-center gap-0.5 text-[11px] font-semibold text-white cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-white"
        >
          {actionIcon}
          <span>{actionLabel}</span>
        </button>
      </div>

      {/* Draggable foreground surface */}
      <div
        ref={surfaceRef}
        className="rl-swipe-row-surface relative bg-[var(--paper)]"
        onPointerDown={(e) => {
          if (e.pointerType === "mouse" && e.button !== 0) return;
          if ((e.target as HTMLElement | null)?.closest("button, a")) return;
          pointerIdRef.current = e.pointerId;
          startXRef.current = e.clientX - currentOffsetRef.current;
          startYRef.current = e.clientY;
          startTimeRef.current = Date.now();
          lockedAxisRef.current = "none";
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          if (pointerIdRef.current !== e.pointerId) return;
          const dx = e.clientX - startXRef.current;
          const dy = e.clientY - startYRef.current;

          if (lockedAxisRef.current === "none") {
            if (Math.abs(dx) < DIRECTION_LOCK_PX && Math.abs(dy) < DIRECTION_LOCK_PX) {
              return;
            }
            lockedAxisRef.current = Math.abs(dx) > Math.abs(dy) ? "x" : "y";
            if (lockedAxisRef.current === "x") {
              setSwiping(true);
            }
          }

          if (lockedAxisRef.current !== "x") return;
          if (dx > 0) {
            applyTransform(computeRubberBand(dx, 240, 0.25), false);
            return;
          }
          if (dx < -ACTION_REVEAL_PX) {
            const over = dx + ACTION_REVEAL_PX;
            applyTransform(-ACTION_REVEAL_PX + computeRubberBand(over, 200), false);
            return;
          }
          applyTransform(dx, false);
        }}
        onPointerUp={(e) => {
          if (pointerIdRef.current !== e.pointerId) return;
          pointerIdRef.current = null;
          if (lockedAxisRef.current !== "x") {
            setSwiping(false);
            return;
          }
          const elapsed = Math.max(16, Date.now() - startTimeRef.current);
          const offset = currentOffsetRef.current;
          const velocity = offset / elapsed;

          if (offset <= -COMMIT_DISTANCE_PX || velocity < -COMMIT_VELOCITY) {
            commitAction();
            return;
          }
          if (offset <= -42) {
            setSwiping(false);
            setRevealed(true);
            applyTransform(-ACTION_REVEAL_PX, true);
            return;
          }
          resetRow();
        }}
        onPointerCancel={() => {
          pointerIdRef.current = null;
          resetRow();
        }}
      >
        {children}
      </div>
    </div>
  );
}
