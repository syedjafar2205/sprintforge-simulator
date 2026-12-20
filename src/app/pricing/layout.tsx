import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Pricing — Free Plan & RoleLoop Pro (₹199/mo) | RoleLoop",
  description:
    "Compare RoleLoop Free and Pro plans. Unlock 582 visual lessons across 18 tracks, 176 AI lessons + 25 labs, 125 projects across 14 roles, 360 Coding Arena Qs, 40 timed exams, and 10 Qualifier mocks for ₹199/mo.",
  alternates: { canonical: "https://www.roleloop.in/pricing" },
};

export default function PricingLayout({ children }: { children: ReactNode }) {
  return children;
}
