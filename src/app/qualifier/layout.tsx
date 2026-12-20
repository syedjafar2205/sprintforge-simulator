import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Placement Qualifier — 10 Timed Mock Tests | RoleLoop",
  description:
    "Practice campus and off-campus placement rounds with 10 full-length Qualifier mocks featuring aptitude and coding MCQs, countdown timers, weekly fresh drops, and step-by-step solutions.",
  alternates: { canonical: "https://www.roleloop.in/qualifier" },
};

export default function QualifierLayout({ children }: { children: ReactNode }) {
  return children;
}
