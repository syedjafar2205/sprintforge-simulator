"use client";

import React from "react";

export interface StackPreviewItem {
  id: string;
  label: string;
}

export interface SelectionStackPreviewProps {
  items: StackPreviewItem[];
  className?: string;
}

const FAN_SLOTS = [
  { tx: 0, ty: 0, rot: 0, scale: 1, opacity: 1, z: 3 },
  { tx: -8, ty: 4, rot: -4, scale: 0.96, opacity: 0.85, z: 2 },
  { tx: 9, ty: 6, rot: 4.5, scale: 0.92, opacity: 0.72, z: 1 },
];

/**
 * Compact multi-selection stack preview fanning 2+ selected items with
 * independent translate/rotate/scale transforms and a tabular count badge.
 */
export function SelectionStackPreview({
  items,
  className = "",
}: SelectionStackPreviewProps) {
  if (items.length < 2) return null;
  const visible = items.slice(0, 3);

  return (
    <div
      aria-label={`${items.length} items stacked`}
      className={`relative inline-flex items-center gap-3 ${className}`.trim()}
    >
      <div className="relative h-8 w-24 shrink-0">
        {visible.map((item, idx) => {
          const slot = FAN_SLOTS[idx] ?? FAN_SLOTS[2];
          return (
            <div
              key={item.id}
              title={item.label}
              className="rl-stack-card absolute inset-0 flex items-center rounded-lg border border-[var(--line-mid)] bg-[var(--surface)] px-2 text-[10px] font-semibold text-[var(--ink)] shadow-[var(--sh-sm)]"
              style={{
                zIndex: slot.z,
                opacity: slot.opacity,
                transform: `translate3d(${slot.tx}px, ${slot.ty}px, 0) rotate(${slot.rot}deg) scale(${slot.scale})`,
              }}
            >
              <span className="truncate">{item.label}</span>
            </div>
          );
        })}
        <span className="rl-stack-card absolute -right-2 -top-2 z-10 inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-[var(--accent)] px-1 text-[10px] font-bold text-[var(--accent-fg)] tabular-nums shadow-xs">
          {items.length}
        </span>
      </div>
    </div>
  );
}
