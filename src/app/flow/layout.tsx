import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Team Workflow — Sprint Delivery Blueprints | RoleLoop",
  description:
    "Explore end-to-end sprint delivery flows and collaboration blueprints across 14 simulated software roles and 125 real-world projects.",
  alternates: { canonical: "https://www.roleloop.in/flow" },
};

export default function FlowLayout({ children }: { children: ReactNode }) {
  return children;
}
