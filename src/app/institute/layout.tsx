import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Institute Dashboard — Cohorts & Placement Readiness | RoleLoop",
  description:
    "Track student cohort progress across 125 real-world projects, 582 visual lessons, 360 Coding Arena Qs, and 10 Qualifier mocks from the RoleLoop Institute Portal.",
  alternates: { canonical: "https://www.roleloop.in/institute" },
  robots: { index: false, follow: false },
};

export default function InstituteLayout({ children }: { children: ReactNode }) {
  return children;
}
