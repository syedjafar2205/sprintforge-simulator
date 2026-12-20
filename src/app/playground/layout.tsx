import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Code Playground — Browser IDE, Git & Bug Drills | RoleLoop",
  description:
    "Write and run Python, JavaScript, TypeScript, HTML/CSS, and SQL in a zero-install browser playground alongside Git/Linux labs and production bug drills.",
  alternates: { canonical: "https://www.roleloop.in/playground" },
};

export default function PlaygroundLayout({ children }: { children: ReactNode }) {
  return children;
}
