"use client";

import React from "react";
import { AppShell } from "../../components/roleloop/AppShell";
import { FresherInterviewHub } from "../../components/interview/FresherInterviewHub";

export default function FresherInterviewsPage() {
  return (
    <AppShell groupName="Fresher Interview Prep" phaseNumber={1} sprintNumber={1}>
      <FresherInterviewHub />
    </AppShell>
  );
}
