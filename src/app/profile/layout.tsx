import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Study Profile & Year Roadmap | RoleLoop",
  description:
    "Set your program (B.Tech or Degree), current year, and goal roadmap so RoleLoop organizes lessons, coding practice, projects, and mocks cleanly without clutter.",
};

export default function ProfileLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
