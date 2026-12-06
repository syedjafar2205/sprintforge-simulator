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
        x="14"
        y="14"
        width="228"
        height="228"
        rx="48"
        fill="#fadd7c"
        stroke="#2b2a27"
        strokeWidth="18"
      />
      <path
        d="M 68 122 A 62 62 0 0 1 174 82"
        fill="none"
        stroke="#2b2a27"
        strokeWidth="26"
        strokeLinecap="round"
      />
      <path d="M 192 64 L 192 114 L 146 98 Z" fill="#2b2a27" />
      <path
        d="M 188 134 A 62 62 0 0 1 82 174"
        fill="none"
        stroke="#3554f5"
        strokeWidth="26"
        strokeLinecap="round"
      />
      <path d="M 64 192 L 64 142 L 110 158 Z" fill="#3554f5" />
      <circle cx="128" cy="128" r="16" fill="#2b2a27" />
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
