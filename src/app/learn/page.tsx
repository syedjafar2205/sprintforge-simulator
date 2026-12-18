"use client";

import React, { Suspense } from "react";
import dynamic from "next/dynamic";
import { useSearchParams } from "next/navigation";

const VisualStudioShell = dynamic(
  () => import("../../components/learn/VisualStudioShell").then((m) => m.VisualStudioShell),
  {
    ssr: false,
    loading: () => (
      <div className="min-h-dvh bg-[var(--paper)] p-4 sm:p-6 space-y-4" aria-busy="true">
        <div className="h-12 rounded-xl bg-[var(--paper-2)] animate-pulse" />
        <div className="h-64 rounded-2xl bg-[var(--surface)] border border-[var(--line-soft)] animate-pulse" />
      </div>
    ),
  }
);

function LearningHubRouteInner() {
  const searchParams = useSearchParams();
  return (
    <VisualStudioShell
      initialTrackParam={searchParams.get("track")}
      initialPhaseParam={
        searchParams.get("module") ?? searchParams.get("phase")
      }
    />
  );
}

export default function LearningHubPage() {
  return (
    <Suspense
      fallback={<div className="min-h-dvh bg-[var(--paper)]" aria-hidden="true" />}
    >
      <LearningHubRouteInner />
    </Suspense>
  );
}
