"use client";

import React from "react";
import {
  Basket,
  Branches,
  Cabinet,
  Dish,
  Drawer,
  Elevator,
  Exploded,
  Format,
  Hub,
  Keyboard,
  Laptop,
  Lockers,
  Loupe,
  Padlock,
  Patch,
  Phone,
  Phosphor,
  Plot,
  Plug,
  Query,
  Rail,
  Rebuild,
  Relay,
  Riffle,
  Router,
  Settle,
  Sieve,
  Slow,
  Stack,
  Terminal,
  Terrain,
  Turntable,
  Vault,
} from "@lucasmarkes/hairline/react";

const FIGURES = {
  basket: Basket,
  branches: Branches,
  cabinet: Cabinet,
  dish: Dish,
  drawer: Drawer,
  elevator: Elevator,
  exploded: Exploded,
  format: Format,
  hub: Hub,
  keyboard: Keyboard,
  laptop: Laptop,
  lockers: Lockers,
  loupe: Loupe,
  padlock: Padlock,
  patch: Patch,
  phone: Phone,
  phosphor: Phosphor,
  plot: Plot,
  plug: Plug,
  query: Query,
  rail: Rail,
  rebuild: Rebuild,
  relay: Relay,
  riffle: Riffle,
  router: Router,
  settle: Settle,
  sieve: Sieve,
  slow: Slow,
  stack: Stack,
  terminal: Terminal,
  terrain: Terrain,
  turntable: Turntable,
  vault: Vault,
} as const;

export type HairlineFigureName = keyof typeof FIGURES;

export interface HairlineFigureProps {
  name: HairlineFigureName;
  label: string;
  size?: "sm" | "md" | "lg";
  intensity?: number;
  play?: boolean;
  theme?: "auto" | "light" | "dark";
  plateColor?: string;
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<HairlineFigureProps["size"]>, string> = {
  sm: "w-[180px] sm:w-[200px]",
  md: "w-[220px] sm:w-[260px]",
  lg: "w-[260px] sm:w-[320px]",
};

/**
 * Thin theme-aware wrapper around @lucasmarkes/hairline/react.
 * Matches RoleLoop's html[data-theme="dark"] automatically via theme="auto"
 * and keeps reserved layout bounds to prevent CLS.
 */
export function HairlineFigure({
  name,
  label,
  size = "md",
  intensity = 0.5,
  play = true,
  theme = "auto",
  plateColor,
  className = "",
}: HairlineFigureProps) {
  const Component = FIGURES[name];
  const style = plateColor
    ? ({ "--hairline-plate": plateColor } as React.CSSProperties)
    : undefined;
  return (
    <div
      className={`mx-auto aspect-[4/3] max-w-full select-none ${SIZE_CLASSES[size]} ${className}`}
    >
      <Component
        intensity={intensity}
        play={play}
        theme={theme}
        label={label}
        style={style}
        className="h-full w-full"
      />
    </div>
  );
}
