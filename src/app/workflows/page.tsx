"use client";

import React from "react";
import dynamic from "next/dynamic";
import { AppShell } from "../../components/roleloop/AppShell";

const WorkflowBuilderShell = dynamic(
  () =>
    import("../../components/workflows/WorkflowBuilderShell").then(
      (m) => m.WorkflowBuilderShell
    ),
  {
    ssr: false,
    loading: () => (
      <div className="p-4 sm:p-6 space-y-3" aria-busy="true">
        <div className="h-12 rounded-xl bg-[var(--paper-2)] animate-pulse" />
        <div className="h-[65dvh] rounded-2xl border border-[var(--line-soft)] bg-[var(--surface)] animate-pulse" />
      </div>
    ),
  }
);

export default function WorkflowsPage() {
  return (
    <AppShell groupName="AI Workflows Builder" phaseNumber={1} sprintNumber={1}>
      <WorkflowBuilderShell />
    </AppShell>
  );
}
