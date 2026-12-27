"use client";

import { useRef } from "react";

interface SwipeHandlers {
  onTouchStart: (ev: React.TouchEvent) => void;
  onTouchEnd: (ev: React.TouchEvent) => void;
}

/**
 * Non-blocking horizontal swipe detector for mobile step/lesson navigation.
 * Ignores vertical scrolls, multi-touch pinch, and drags starting inside editable controls.
 */
export function useHorizontalSwipe({
  onSwipeLeft,
  onSwipeRight,
  thresholdPx = 64,
}: {
  onSwipeLeft?: () => void;
  onSwipeRight?: () => void;
  thresholdPx?: number;
}): SwipeHandlers {
  const startRef = useRef<{ x: number; y: number; active: boolean }>({
    x: 0,
    y: 0,
    active: false,
  });

  return {
    onTouchStart(ev) {
      if (ev.touches.length !== 1) {
        startRef.current.active = false;
        return;
      }
      const target = ev.target as HTMLElement | null;
      if (
        target?.closest("input, textarea, select, [data-swipe-ignore='true'], .overflow-x-auto")
      ) {
        startRef.current.active = false;
        return;
      }
      const t = ev.touches[0]!;
      startRef.current = { x: t.clientX, y: t.clientY, active: true };
    },
    onTouchEnd(ev) {
      const st = startRef.current;
      if (!st.active || ev.changedTouches.length !== 1) return;
      st.active = false;
      const t = ev.changedTouches[0]!;
      const dx = t.clientX - st.x;
      const dy = t.clientY - st.y;
      if (Math.abs(dx) < thresholdPx) return;
      // Preserve vertical page scroll when gesture is mostly vertical
      if (Math.abs(dy) > Math.abs(dx) * 0.75) return;
      if (dx < 0) onSwipeLeft?.();
      else onSwipeRight?.();
    },
  };
}
