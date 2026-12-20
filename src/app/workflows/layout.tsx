import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "AI Workflows Builder — Visual Agent Pipelines | RoleLoop",
  description:
    "Design, inspect, and test multi-step AI workflows and agent pipelines visually inside RoleLoop's interactive workflow builder.",
  alternates: { canonical: "https://www.roleloop.in/workflows" },
};

export default function WorkflowsLayout({ children }: { children: ReactNode }) {
  return children;
}
