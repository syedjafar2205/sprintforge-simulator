import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Company Tools — Simulated Engineering Workbench | RoleLoop",
  description:
    "Practice daily coding workflows with realistic tools: Task Board, Database Lab, API Tester, Design Spec, Copy Studio, and Code Review.",
  alternates: { canonical: "https://www.roleloop.in/tools" },
};

export default function ToolsLayout({ children }: { children: ReactNode }) {
  return children;
}
