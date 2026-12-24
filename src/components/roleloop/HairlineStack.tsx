"use client";

import React, { useState } from "react";

const STAGES = ["learn", "code", "build", "test", "ship"] as const;
const REST_ACTIVE = 2; // Composed rest pose highlights the middle "build" plate

/**
 * Monochrome isometric Hairline stack (5 stepped rounded plates).
 * Follows Hairline rules: stroke-only highlight, rest-band hit testing,
 * distance-staggered 700ms ease-out lift, and zero text inside the SVG.
 */
export function HairlineStack({
  className = "",
  compact = true,
}: {
  className?: string;
  compact?: boolean;
}) {
  const [hovered, setHovered] = useState<number | null>(null);
  const active = hovered ?? REST_ACTIVE;

  const plates = STAGES.map((stage, i) => {
    // Fixed resting geometry so pointer hit bands never move (rule 01)
    const restX = 48 + i * 24;
    const restY = 74 - i * 10;
    const isHi = i === active;
    const lift = hovered === null ? (i === REST_ACTIVE ? -6 : 0) : i === hovered ? -12 : 0;
    const shiftX = hovered === null ? 0 : i < hovered ? -4 : i > hovered ? 4 : 0;
    const delayMs = Math.abs(i - active) * 42;
    return { stage, i, restX, restY, isHi, lift, shiftX, delayMs };
  });

  return (
    <div
      className={`relative select-none ${compact ? "w-[180px] h-[96px]" : "w-[260px] h-[140px]"} ${className}`}
      onMouseLeave={() => setHovered(null)}
    >
      <svg
        viewBox="0 0 220 116"
        className="w-full h-full block overflow-visible"
        role="img"
        aria-label="RoleLoop five-stage learning stack"
      >
        {plates.map(({ stage, i, restX, restY, isHi, lift, shiftX, delayMs }) => (
          <g key={stage}>
            {/* Stationary transparent hit zone (rule 01: hit areas never move) */}
            <polygon
              points={`${restX - 24},${restY} ${restX + 6},${restY - 15} ${restX + 36},${restY} ${restX + 6},${restY + 15}`}
              fill="transparent"
              className="cursor-pointer"
              onMouseEnter={() => setHovered(i)}
            />
            {/* Moving rounded isometric plate (hull + single inner crease, rule 09) */}
            <g
              className="hairline-plate-group pointer-events-none"
              style={{
                transform: `translate3d(${shiftX}px, ${lift}px, 0)`,
                transitionDelay: `${delayMs}ms`,
              }}
            >
              {/* Soft base rim */}
              <path
                d={`M ${restX - 22} ${restY + 3} L ${restX - 22} ${restY + 7} Q ${restX + 6} ${restY + 23} ${restX + 34} ${restY + 7} L ${restX + 34} ${restY + 3} Q ${restX + 6} ${restY + 19} ${restX - 22} ${restY + 3} Z`}
                fill="var(--paper-2)"
                stroke="var(--line-mid)"
                strokeWidth="0.9"
                strokeLinejoin="round"
              />
              {/* Top plate hull */}
              <path
                d={`M ${restX - 20} ${restY} Q ${restX + 6} ${restY - 14} ${restX + 32} ${restY} Q ${restX + 6} ${restY + 14} ${restX - 20} ${restY} Z`}
                className={`hairline-plate-sil${isHi ? " hi" : ""}`}
              />
              {/* Single dim front crease */}
              <path
                d={`M ${restX - 13} ${restY + 1} Q ${restX + 6} ${restY + 10.5} ${restX + 25} ${restY + 1}`}
                className="hairline-plate-cr"
              />
              {/* Stage dot code (rule 10: geometry carries identity) */}
              {Array.from({ length: 5 }).map((_, dIdx) => (
                <circle
                  key={dIdx}
                  cx={restX - 8 + dIdx * 6.5}
                  cy={restY}
                  r={1.35}
                  fill={
                    dIdx <= i
                      ? isHi
                        ? "var(--ink)"
                        : "var(--ink-3)"
                      : "var(--line-mid)"
                  }
                />
              ))}
            </g>
          </g>
        ))}
      </svg>
      {hovered !== null && (
        <span className="pointer-events-none absolute right-0.5 bottom-0 font-mono text-[11px] font-medium tracking-wide text-[var(--ink-3)]">
          {`0${hovered + 1} · ${STAGES[hovered]}`}
        </span>
      )}
    </div>
  );
}
