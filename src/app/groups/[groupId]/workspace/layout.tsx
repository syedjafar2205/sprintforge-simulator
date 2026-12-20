import type { Metadata } from "next";
import React from "react";

export const metadata: Metadata = {
  title: "Team Sprint Workspace — RoleLoop",
  description:
    "Collaborate on daily sprint deliverables, code checks, standups, and quality gates with your RoleLoop project team.",
  robots: { index: false, follow: false },
};

export default function GroupWorkspaceLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return children;
}
