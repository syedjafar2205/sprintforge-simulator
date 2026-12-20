import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Project Workspace — 125 Projects & 14 Roles | RoleLoop",
  description:
    "Ship realistic sprint deliverables across 125 guided projects and 14 engineering roles inside RoleLoop's simulated workplace environment.",
  alternates: { canonical: "https://www.roleloop.in/workspace" },
  robots: { index: false, follow: false },
};

export default function WorkspaceLayout({ children }: { children: ReactNode }) {
  return children;
}
