import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Home Dashboard — Interactive Map & Quick Launch | RoleLoop",
  description:
    "Your visual RoleLoop command center: jump straight to AI Studio, Visual Learning Hub, Coding Arena, 125 real projects, Qualifier mocks, and Portfolio.",
  robots: { index: false, follow: false },
};

export default function HomeLayout({ children }: { children: ReactNode }) {
  return children;
}
