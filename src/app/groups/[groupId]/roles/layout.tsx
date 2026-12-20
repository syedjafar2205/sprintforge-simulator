import type { Metadata } from "next";
import React from "react";

export const metadata: Metadata = {
  title: "Team Role Selection — RoleLoop",
  description:
    "Inspect squad slots and pick your active engineering role inside your simulated RoleLoop project team.",
  robots: { index: false, follow: false },
};

export default function GroupRolesLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return children;
}
