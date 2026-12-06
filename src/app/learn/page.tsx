"use client";

import React, { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { VisualStudioShell } from "../../components/learn/VisualStudioShell";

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
      fallback={<div className="min-h-screen bg-[var(--paper)]" aria-hidden="true" />}
    >
      <LearningHubRouteInner />
    </Suspense>
  );
}
