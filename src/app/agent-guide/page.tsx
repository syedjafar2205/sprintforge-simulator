"use client";

import React from "react";
import { AppShell } from "../../components/roleloop/AppShell";
import { AgentGuideShell } from "../../components/workflows/AgentGuideShell";

export default function AgentGuidePage() {
  return (
    <AppShell groupName="Agent Guide" phaseNumber={1} sprintNumber={1}>
      <AgentGuideShell />
    </AppShell>
  );
}
