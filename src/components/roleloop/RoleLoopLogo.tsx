import React from "react";

export function RoleLoopLogo({
  size = 24,
  className = "",
}: {
  size?: number;
  className?: string;
}) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 256 256"
      width={size}
      height={size}
      aria-hidden="true"
      className={`shrink-0 ${className}`}
    >
      <rect
        x="12"
        y="12"
        width="232"
        height="232"
        rx="52"
        fill="#fadd7c"
        stroke="#2b2a27"
        strokeWidth="18"
      />
      <path
        d="M 80.9 114.49 A 14 14 0 0 1 53.98 106.78 A 77 77 0 0 1 182.45 73.55 L 189.52 66.48 L 201.94 112.85 L 155.58 100.42 L 162.65 93.35 A 49 49 0 0 0 80.9 114.49 Z"
        fill="#2b2a27"
      />
      <path
        d="M 175.1 141.51 A 14 14 0 0 1 202.02 149.22 A 77 77 0 0 1 73.55 182.45 L 66.48 189.52 L 54.06 143.15 L 100.42 155.58 L 93.35 162.65 A 49 49 0 0 0 175.1 141.51 Z"
        fill="#3554f5"
      />
      <circle cx="128" cy="128" r="17" fill="#2b2a27" />
    </svg>
  );
}

export function RoleLoopWordmark({
  compact = false,
  className = "",
  hideOnXs = false,
}: {
  compact?: boolean;
  className?: string;
  hideOnXs?: boolean;
}) {
  return (
    <span
      className={`${
        hideOnXs ? "hidden min-[420px]:inline-flex" : "inline-flex"
      } items-center rounded-[var(--r-sm)] border-2 border-[var(--ink)] bg-[#fadd7c] font-sans font-black tracking-tight leading-none shrink-0 ${
        compact ? "px-1.5 py-1 text-xs" : "px-2 py-1 text-sm"
      } ${className}`}
    >
      <span className="text-[#181816]">Role</span>
      <span className="text-[#2645e8]">Loop</span>
    </span>
  );
}

export function RoleLoopBrand({
  size = 24,
  compact = false,
  className = "",
  hideWordmarkOnXs = false,
}: {
  size?: number;
  compact?: boolean;
  className?: string;
  hideWordmarkOnXs?: boolean;
}) {
  return (
    <span className={`inline-flex items-center gap-1.5 sm:gap-2 shrink-0 ${className}`}>
      <RoleLoopLogo size={size} />
      <RoleLoopWordmark compact={compact} hideOnXs={hideWordmarkOnXs} />
    </span>
  );
}
