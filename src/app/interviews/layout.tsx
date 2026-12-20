import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Fresher Interview Prep — 40 Timed Exams & Guides | RoleLoop",
  description:
    "Prepare for fresher and technical interviews with 40 timed exams, role-based question banks across 14 engineering roles, and structured answer practice.",
  alternates: { canonical: "https://www.roleloop.in/interviews" },
};

export default function InterviewsLayout({ children }: { children: ReactNode }) {
  return children;
}
