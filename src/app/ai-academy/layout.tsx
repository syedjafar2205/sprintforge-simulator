import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "AI Academy — 176 AI Lessons & 25 Live Labs | RoleLoop",
  description:
    "Build practical AI engineering skills with 176 visual AI lessons and 25 hands-on browser labs covering LLMs, RAG, prompt engineering, guardrails, and evaluations.",
  alternates: { canonical: "https://www.roleloop.in/ai-academy" },
};

export default function AiAcademyLayout({ children }: { children: ReactNode }) {
  return children;
}
