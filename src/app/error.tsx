"use client";

import React, { useEffect } from "react";
import Link from "next/link";
import { AlertTriangle, Home, RotateCcw } from "lucide-react";

export default function AppError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("RoleLoop route error:", error?.digest || error?.message);
  }, [error]);

  return (
    <main className="min-h-dvh bg-[var(--paper)] text-[var(--ink)] flex items-center justify-center px-4 py-12 pt-[max(3rem,env(safe-area-inset-top,0px))] pb-[max(3rem,env(safe-area-inset-bottom,0px))]">
      <div className="w-full max-w-md rounded-[var(--r-lg)] border-2 border-[var(--ink)] bg-[var(--surface)] p-6 sm:p-8 shadow-[var(--sh-lg)] text-center space-y-4">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl border border-[var(--line-mid)] bg-[var(--paper-2)] text-[var(--coral)]">
          <AlertTriangle className="h-6 w-6" aria-hidden="true" />
        </div>
        <div className="space-y-1.5">
          <h1 className="headline text-xl font-extrabold">Something went wrong</h1>
          <p className="text-sm text-[var(--ink-2)] leading-relaxed">
            This screen hit an unexpected error. Your saved progress is safe — try reloading or head back home.
          </p>
          {error?.digest && (
            <p className="text-[11px] font-mono text-[var(--ink-3)]">
              Ref: {error.digest}
            </p>
          )}
        </div>
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-2.5 pt-2">
          <button
            type="button"
            onClick={() => reset()}
            className="btn btn-primary press inline-flex items-center justify-center gap-2 !min-h-[42px] px-4"
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            Try Again
          </button>
          <Link
            href="/"
            className="btn press inline-flex items-center justify-center gap-2 !min-h-[42px] px-4"
          >
            <Home className="h-4 w-4" aria-hidden="true" />
            Go Home
          </Link>
        </div>
      </div>
    </main>
  );
}
