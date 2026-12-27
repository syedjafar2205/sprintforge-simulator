"use client";

import React, { useEffect, useRef } from "react";
import { X } from "lucide-react";

interface MobileBottomSheetProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  maxHeightClassName?: string;
}

/**
 * Lightweight, zero-dependency bottom sheet with 1:1 pointer drag-to-dismiss,
 * backdrop opacity tracking, Escape close, body scroll lock, and safe-area padding.
 */
export function MobileBottomSheet({
  open,
  onClose,
  title,
  subtitle,
  children,
  maxHeightClassName = "max-h-[82dvh]",
}: MobileBottomSheetProps) {
  const sheetRef = useRef<HTMLDivElement | null>(null);
  const backdropRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<{
    active: boolean;
    startY: number;
    lastY: number;
    lastTime: number;
    velocityY: number;
  }>({ active: false, startY: 0, lastY: 0, lastTime: 0, velocityY: 0 });

  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (ev: KeyboardEvent) => {
      if (ev.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKey);
    };
  }, [open, onClose]);

  if (!open) return null;

  function resetDragStyles() {
    if (sheetRef.current) {
      sheetRef.current.style.transition = "transform 280ms cubic-bezier(0.32, 0.72, 0, 1)";
      sheetRef.current.style.transform = "translate3d(0, 0, 0)";
    }
    if (backdropRef.current) {
      backdropRef.current.style.transition = "opacity 240ms ease";
      backdropRef.current.style.opacity = "1";
    }
  }

  function handlePointerDown(ev: React.PointerEvent<HTMLDivElement>) {
    if (ev.button !== 0 && ev.pointerType === "mouse") return;
    ev.currentTarget.setPointerCapture?.(ev.pointerId);
    const now = performance.now();
    dragRef.current = {
      active: true,
      startY: ev.clientY,
      lastY: ev.clientY,
      lastTime: now,
      velocityY: 0,
    };
    if (sheetRef.current) sheetRef.current.style.transition = "none";
    if (backdropRef.current) backdropRef.current.style.transition = "none";
  }

  function handlePointerMove(ev: React.PointerEvent<HTMLDivElement>) {
    const st = dragRef.current;
    if (!st.active) return;
    const now = performance.now();
    const dt = Math.max(1, now - st.lastTime);
    st.velocityY = (ev.clientY - st.lastY) / dt;
    st.lastY = ev.clientY;
    st.lastTime = now;

    const rawDy = ev.clientY - st.startY;
    // Rubber-band upward drag instead of hitting a hard stop
    const dy = rawDy < 0 ? rawDy * 0.2 : rawDy;
    if (sheetRef.current) {
      sheetRef.current.style.transform = `translate3d(0, ${dy}px, 0)`;
    }
    if (backdropRef.current) {
      const h = sheetRef.current?.offsetHeight || 360;
      const opacity = Math.max(0.15, 1 - Math.max(0, dy) / h);
      backdropRef.current.style.opacity = String(opacity);
    }
  }

  function handlePointerUp() {
    const st = dragRef.current;
    if (!st.active) return;
    st.active = false;
    const dy = st.lastY - st.startY;
    const h = sheetRef.current?.offsetHeight || 360;
    if (dy > Math.min(120, h * 0.3) || st.velocityY > 0.55) {
      if (sheetRef.current) {
        sheetRef.current.style.transition = "transform 220ms cubic-bezier(0.32, 0.72, 0, 1)";
        sheetRef.current.style.transform = "translate3d(0, 100%, 0)";
      }
      if (backdropRef.current) {
        backdropRef.current.style.transition = "opacity 200ms ease";
        backdropRef.current.style.opacity = "0";
      }
      window.setTimeout(onClose, 180);
      return;
    }
    resetDragStyles();
  }

  return (
    <div
      className="fixed inset-0 z-[135] flex items-end justify-center"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div
        ref={backdropRef}
        onClick={onClose}
        className="absolute inset-0 bg-[#0b0d1f]/50 backdrop-blur-[2px] transition-opacity duration-200 motion-reduce:transition-none"
      />
      <div
        ref={sheetRef}
        className={`relative z-10 w-full max-w-lg rounded-t-[20px] border-t border-x border-[var(--line-mid)] bg-[var(--surface)] shadow-[0_-12px_36px_rgba(11,13,31,0.28)] flex flex-col ${maxHeightClassName} rl-bottom-sheet-in pb-[max(1rem,env(safe-area-inset-bottom,0px))]`}
      >
        <div
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          style={{ touchAction: "none" }}
          className="flex flex-col items-center pt-2.5 pb-2 px-4 border-b border-[var(--line-soft)] cursor-grab active:cursor-grabbing select-none shrink-0"
        >
          <span className="h-1.5 w-10 rounded-full bg-[var(--line-mid)] mb-2.5" aria-hidden="true" />
          <div className="w-full flex items-center justify-between gap-2">
            <div className="min-w-0">
              <h2 className="headline text-sm sm:text-base text-[var(--ink)] truncate">{title}</h2>
              {subtitle && <p className="text-[11px] text-[var(--ink-3)] truncate">{subtitle}</p>}
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label={`Close ${title}`}
              className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[var(--line-soft)] bg-[var(--paper-2)] text-[var(--ink-2)] active:scale-95 transition-transform cursor-pointer shrink-0"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
        <div className="overflow-y-auto overscroll-contain px-4 pt-3 pb-2 flex-1 min-h-0">
          {children}
        </div>
      </div>
    </div>
  );
}
