import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "AI Agent Guide — Architecture & Tool-Use Patterns | RoleLoop",
  description:
    "Learn how production AI agents plan, call tools, manage memory, and stay reliable with RoleLoop's interactive Agent Guide.",
  alternates: { canonical: "https://www.roleloop.in/agent-guide" },
};

export default function AgentGuideLayout({ children }: { children: ReactNode }) {
  return children;
}
