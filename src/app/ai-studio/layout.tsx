import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "AI Studio — Project Architecture, DB & Code Blueprints | RoleLoop",
  description:
    "Full-screen ChatGPT and Artifacts-style AI Studio inside RoleLoop powered by your personal API key or Pro Shared Cloud Pool for project ideas, system design, PostgreSQL schemas, API contracts, and runnable starter code.",
  alternates: { canonical: "https://www.roleloop.in/ai-studio" },
};

export default function AiStudioLayout({ children }: { children: ReactNode }) {
  return children;
}
