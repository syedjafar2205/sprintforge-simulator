"use client";

import React from "react";
import { AppShell } from "../../components/roleloop/AppShell";
import { WorkflowBuilderShell } from "../../components/workflows/WorkflowBuilderShell";

export default function WorkflowsPage() {
  return (
    <AppShell groupName="AI Workflows Builder" phaseNumber={1} sprintNumber={1}>
      <WorkflowBuilderShell />
    </AppShell>
  );
}
