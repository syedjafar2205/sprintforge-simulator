"use client";

import React from "react";
import { AppShell } from "../../components/roleloop/AppShell";
import { InteractiveHomeHub } from "../../components/home/InteractiveHomeHub";

export default function HomeDashboardPage() {
  return (
    <AppShell groupName="Home Dashboard" phaseNumber={1} sprintNumber={1}>
      <InteractiveHomeHub />
    </AppShell>
  );
}
