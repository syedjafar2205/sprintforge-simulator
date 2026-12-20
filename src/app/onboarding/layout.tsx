import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Onboarding — Pick Your Career Track | RoleLoop",
  description:
    "Set up your RoleLoop profile, graduation year, and target career track across 14 engineering roles to personalize your workspace.",
  alternates: { canonical: "https://www.roleloop.in/onboarding" },
  robots: { index: false, follow: false },
};

export default function OnboardingLayout({ children }: { children: ReactNode }) {
  return children;
}
