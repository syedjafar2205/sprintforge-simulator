import React from "react";

/**
 * Quiet hairline app-shell placeholder matching the exact RoleLoop layout (CLS = 0).
 * Keeps navigation calm and never blocks the screen with heavy borders or full-page spinners.
 */
export default function GlobalLoading() {
  return (
    <div className="min-h-dvh bg-[var(--paper)] text-[var(--ink)] flex overflow-x-clip" aria-busy="true">
      <aside
        className="hidden lg:block shrink-0 pl-2.5 py-2.5 bg-[var(--paper)]"
        style={{ width: "calc(var(--sidebar-width) + 10px)" }}
      >
        <div className="sticky top-2.5 h-[calc(100dvh-20px)] rounded-2xl bg-[var(--sidebar-bg)] p-3.5 space-y-3">
          <div className="h-8 w-32 rounded-lg bg-white/10" />
          <div className="space-y-1.5 pt-2">
            <div className="h-9 rounded-full bg-white/10" />
            <div className="h-9 rounded-lg bg-white/5" />
            <div className="h-9 rounded-lg bg-white/5" />
            <div className="h-9 rounded-lg bg-white/5" />
            <div className="h-9 rounded-lg bg-white/5" />
          </div>
        </div>
      </aside>
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="h-[56px] border-b border-[var(--line-soft)] bg-[var(--surface)] px-4 sm:px-6 flex items-center justify-between gap-3">
          <div className="h-6 w-36 rounded-md bg-[var(--paper-2)]" />
          <div className="h-8 w-24 rounded-full bg-[var(--paper-2)]" />
        </header>
        <div className="flex-1 px-4 sm:px-6 py-5 sm:py-6">
          <div className="mx-auto max-w-[1160px] space-y-5">
            <div className="rl-skeleton-block h-28 rounded-2xl border border-[var(--line-soft)]" />
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <div className="rl-skeleton-block h-32 rounded-2xl border border-[var(--line-soft)]" />
              <div className="rl-skeleton-block h-32 rounded-2xl border border-[var(--line-soft)]" />
              <div className="rl-skeleton-block h-32 rounded-2xl border border-[var(--line-soft)]" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
