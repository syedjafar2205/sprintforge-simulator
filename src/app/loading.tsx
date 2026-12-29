import React from "react";

/**
 * Neutral hairline loading shell — never flashes a dark app sidebar or wrong
 * colors on unauthenticated public routes (like `/`) before hydration.
 */
export default function GlobalLoading() {
  return (
    <div
      className="min-h-dvh bg-[var(--paper)] text-[var(--ink)] flex flex-col"
      aria-busy="true"
    >
      <div
        aria-hidden="true"
        className="fixed top-0 left-0 right-0 z-[120] h-[2px] pointer-events-none overflow-hidden bg-transparent"
      >
        <div className="screen-loader-progress" />
      </div>
    </div>
  );
}
