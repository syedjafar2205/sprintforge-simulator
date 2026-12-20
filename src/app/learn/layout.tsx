import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Visual Learning Studio — 582 Lessons, 18 Tracks | RoleLoop",
  description:
    "Learn SQL, Java DSA, Python, System Design, Backend APIs, React, DevOps, Cloud, and ML through 582 interactive visual lessons across 18 structured engineering tracks.",
  alternates: { canonical: "https://www.roleloop.in/learn" },
};

export default function LearnLayout({ children }: { children: ReactNode }) {
  return children;
}
