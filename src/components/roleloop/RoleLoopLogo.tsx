import React from "react";

export type RoleLoopLogoVariant = "auto" | "dark" | "light";

export function RoleLoopLogo({
  size = 32,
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
        x="8"
        y="8"
        width="240"
        height="240"
        rx="56"
        fill="#fadd7c"
        stroke="#181816"
        strokeWidth="12"
      />
      <g transform="translate(128 128) scale(1.08) translate(-128 -128)">
        <path
          d="M 80.9 114.49 A 14 14 0 0 1 53.98 106.78 A 77 77 0 0 1 182.45 73.55 L 189.52 66.48 L 201.94 112.85 L 155.58 100.42 L 162.65 93.35 A 49 49 0 0 0 80.9 114.49 Z"
          fill="#181816"
        />
        <path
          d="M 175.1 141.51 A 14 14 0 0 1 202.02 149.22 A 77 77 0 0 1 73.55 182.45 L 66.48 189.52 L 54.06 143.15 L 100.42 155.58 L 93.35 162.65 A 49 49 0 0 0 175.1 141.51 Z"
          fill="#2645e8"
        />
        <circle cx="128" cy="128" r="19" fill="#181816" />
      </g>
    </svg>
  );
}

function resolveWordmarkFontSize(size: number, compact: boolean): number {
  if (compact) return Math.max(15, Math.round(size * 0.54));
  return Math.max(17, Math.min(30, Math.round(size * 0.58)));
}

export function RoleLoopWordmark({
  compact = false,
  className = "",
  hideOnXs = false,
  size = 32,
  variant = "auto",
}: {
  compact?: boolean;
  className?: string;
  hideOnXs?: boolean;
  size?: number;
  variant?: RoleLoopLogoVariant;
}) {
  const fontSize = resolveWordmarkFontSize(size, compact);
  const roleClass =
    variant === "dark"
      ? "text-white"
      : variant === "light"
        ? "text-[#141628]"
        : "text-[var(--ink)]";
  const loopClass =
    variant === "dark"
      ? "text-[#fde047]"
      : variant === "light"
        ? "text-[#2645e8]"
        : "text-[#2645e8] dark:text-[#93a8ff]";

  return (
    <span
      style={{ fontSize: `${fontSize}px` }}
      className={`${
        hideOnXs ? "hidden min-[420px]:inline-flex" : "inline-flex"
      } items-baseline font-sans font-black tracking-[-0.03em] leading-none shrink-0 ${className}`}
    >
      <span className={roleClass}>Role</span>
      <span className={loopClass}>Loop</span>
    </span>
  );
}

export function RoleLoopBrand({
  size = 32,
  compact = false,
  className = "",
  hideWordmarkOnXs = false,
  variant = "auto",
}: {
  size?: number;
  compact?: boolean;
  className?: string;
  hideWordmarkOnXs?: boolean;
  variant?: RoleLoopLogoVariant;
}) {
  return (
    <span
      className={`inline-flex items-center shrink-0 ${
        compact ? "gap-1.5" : "gap-2 sm:gap-2.5"
      } ${className}`}
    >
      <RoleLoopLogo size={size} />
      <RoleLoopWordmark
        compact={compact}
        hideOnXs={hideWordmarkOnXs}
        size={size}
        variant={variant}
      />
    </span>
  );
}
