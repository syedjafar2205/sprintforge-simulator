import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Institution Portal · RoleLoop",
  description:
    "College TPO, Placement Cell, and HOD sign-in and Campus Pilot registration for RoleLoop.",
  robots: { index: true, follow: true },
};

export default function InstitutionLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
