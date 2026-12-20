import type { Metadata } from "next";
import React from "react";

export const metadata: Metadata = {
  title: "Super-Admin Console — RoleLoop",
  description:
    "Restricted RoleLoop administrative console for campus approvals, institution provisioning, customer plans, and readiness checks.",
  robots: { index: false, follow: false },
};

export default function AdminLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return children;
}
