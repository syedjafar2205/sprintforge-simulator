"use client";

import React, { useEffect, useRef } from "react";

/**
 * Progressive rubber-band damping formula:
 * `(overshoot * dim * 0.55) / (dim + 0.55 * Math.abs(overshoot))`
 */
export function computeRubberBand(overshoot: number, dimension: number, c = 0.55): number {
  const safeDim = Math.max(120, dimension);
  const abs = Math.abs(overshoot);
  const damped = (abs * safeDim * c) / (safeDim + c * abs);
  return overshoot < 0 ? -damped : damped;
}

export interface ElasticScrollAreaProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode;
}

/**
 * Vertical scroll container with progressive rubber-band overscroll on touch/drag
 * and critically damped spring return via WAAPI. Never mutates parent CSS variables.
 */
export function ElasticScrollArea({
  children,
  className = "",
  ...rest
}: ElasticScrollAreaProps) {
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const contentRef = useRef<HTMLDivElement | null>(null);
  const touchStartYRef = useRef<number | null>(null);
  const stretchRef = useRef(0);
  const activeAnimRef = useRef<Animation | null>(null);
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

  const settleBack = () => {
    const el = contentRef.current;
    const current = stretchRef.current;
    stretchRef.current = 0;
    if (!el || Math.abs(current) < 0.5) {
      if (el) el.style.transform = "";
      return;
    }
    activeAnimRef.current?.cancel();
    if (reducedMotionRef.current || typeof el.animate !== "function") {
      el.style.transform = "";
      return;
    }
    activeAnimRef.current = el.animate(
      [
        { transform: `translate3d(0, ${current}px, 0)` },
        { transform: "translate3d(0, 0, 0)" },
      ],
      {
        duration: 350,
        easing: "cubic-bezier(0.23, 1, 0.32, 1)",
        fill: "forwards",
      }
    );
    activeAnimRef.current.onfinish = () => {
      el.style.transform = "";
      activeAnimRef.current?.cancel();
      activeAnimRef.current = null;
    };
  };

  return (
    <div
      ref={scrollRef}
      className={`overflow-y-auto overscroll-contain ${className}`.trim()}
      onTouchStart={(e) => {
        if (reducedMotionRef.current) return;
        activeAnimRef.current?.cancel();
        touchStartYRef.current = e.touches[0]?.clientY ?? null;
      }}
      onTouchMove={(e) => {
        if (reducedMotionRef.current) return;
        const scroller = scrollRef.current;
        const content = contentRef.current;
        const startY = touchStartYRef.current;
        if (!scroller || !content || startY === null) return;
        const curY = e.touches[0]?.clientY ?? startY;
        const delta = curY - startY;
        const atTop = scroller.scrollTop <= 0;
        const atBottom =
          scroller.scrollTop + scroller.clientHeight >= scroller.scrollHeight - 1;

        if ((atTop && delta > 0) || (atBottom && delta < 0)) {
          const damped = computeRubberBand(delta, scroller.clientHeight);
          stretchRef.current = damped;
          content.style.transform = `translate3d(0, ${damped}px, 0)`;
        } else if (stretchRef.current !== 0) {
          stretchRef.current = 0;
          content.style.transform = "";
        }
      }}
      onTouchEnd={() => {
        touchStartYRef.current = null;
        settleBack();
      }}
      onTouchCancel={() => {
        touchStartYRef.current = null;
        settleBack();
      }}
      {...rest}
    >
      <div ref={contentRef}>{children}</div>
    </div>
  );
}
