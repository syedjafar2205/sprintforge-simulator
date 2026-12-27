import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Live Interview — Real-Time AI Interviewer | RoleLoop",
  description:
    "Practice realistic 10-minute spoken Technical and HR interviews with live AI coaching, instant mistake tracking, and model answers for every missed question.",
  alternates: { canonical: "https://www.roleloop.in/interviews" },
};

export default function InterviewsLayout({ children }: { children: ReactNode }) {
  return children;
}
