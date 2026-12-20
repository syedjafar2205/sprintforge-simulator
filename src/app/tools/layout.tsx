import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Company Tools — Simulated Engineering Workbench | RoleLoop",
  description:
    "Practice daily engineering workflows with simulated company tools including DB Studio, API testing, content management, and team collaboration boards.",
  alternates: { canonical: "https://www.roleloop.in/tools" },
};

export default function ToolsLayout({ children }: { children: ReactNode }) {
  return children;
}
