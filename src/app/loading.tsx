import React from "react";

export default function GlobalLoading() {
  return (
    <div className="min-h-dvh bg-[var(--paper)] text-[var(--ink)] flex overflow-x-clip" aria-busy="true">
      <aside className="hidden lg:flex w-[264px] shrink-0 border-r-2 border-[var(--ink)] bg-[var(--surface)] flex-col p-3 gap-3">
        <div className="h-9 w-36 rounded-[var(--r-sm)] bg-[var(--paper-2)] animate-pulse" />
        <div className="h-14 rounded-[var(--r)] border border-[var(--line-mid)] bg-[var(--paper-2)] animate-pulse" />
        <div className="space-y-2 pt-2">
          <div className="h-9 rounded-[var(--r)] bg-[var(--paper-2)] animate-pulse" />
          <div className="h-9 rounded-[var(--r)] bg-[var(--paper-2)] animate-pulse" />
          <div className="h-9 rounded-[var(--r)] bg-[var(--paper-2)] animate-pulse" />
          <div className="h-9 rounded-[var(--r)] bg-[var(--paper-2)] animate-pulse" />
          <div className="h-9 rounded-[var(--r)] bg-[var(--paper-2)] animate-pulse" />
        </div>
      </aside>
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="h-[56px] border-b-2 border-[var(--ink)] bg-[var(--surface)] px-4 sm:px-6 flex items-center justify-between gap-3">
          <div className="h-7 w-40 rounded-[var(--r-sm)] bg-[var(--paper-2)] animate-pulse" />
          <div className="h-8 w-28 rounded-[var(--r-sm)] bg-[var(--paper-2)] animate-pulse" />
        </header>
        <main className="flex-1 px-4 sm:px-6 py-4 sm:py-6">
          <div className="mx-auto max-w-[1440px] space-y-4">
            <div className="h-24 rounded-[var(--r-lg)] border-2 border-[var(--ink)] bg-[var(--surface)] animate-pulse" />
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
              <div className="lg:col-span-5 h-72 rounded-[var(--r-lg)] border-2 border-[var(--ink)] bg-[var(--surface)] animate-pulse" />
              <div className="lg:col-span-7 h-72 rounded-[var(--r-lg)] border-2 border-[var(--ink)] bg-[var(--surface)] animate-pulse" />
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
