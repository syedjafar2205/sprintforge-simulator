import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Reset Password | RoleLoop",
  description:
    "Securely reset the password for your RoleLoop student or institute account.",
  alternates: { canonical: "https://www.roleloop.in/reset-password" },
  robots: { index: false, follow: false },
};

export default function ResetPasswordLayout({ children }: { children: ReactNode }) {
  return children;
}
