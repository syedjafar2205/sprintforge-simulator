import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Coding Arena — 360 Interview Problems & Drills | RoleLoop",
  description:
    "Sharpen coding speed in the RoleLoop Coding Arena with 360 curated DSA, SQL, Java, Python, and technical interview questions with instant checks and structured hints.",
  alternates: { canonical: "https://www.roleloop.in/challenges" },
};

export default function ChallengesLayout({ children }: { children: ReactNode }) {
  return children;
}
