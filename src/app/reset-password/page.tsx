"use client";

import React, { Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ResetPasswordCard } from "../../components/auth/ResetPasswordCard";
import { RoleLoopBrand } from "../../components/roleloop/RoleLoopLogo";
import { useScreenReady } from "../../components/roleloop/ScreenLoader";
import { ThemeToggle } from "../../components/roleloop/ui";

function ResetPasswordInner() {
  const searchParams = useSearchParams();
  const initialEmail = searchParams.get("email") ?? "";
  const portalParam = searchParams.get("portal");
  const accountType = portalParam === "institute" ? "institute" : "student";
  const returnHref =
    accountType === "institute" ? "/?portal=institute" : "/?login=required";

  useScreenReady(true, "Loading password reset...");

  return (
    <div className="min-h-screen bg-[var(--paper)] flex flex-col">
      <header className="w-full max-w-5xl mx-auto px-4 sm:px-6 py-4 flex items-center justify-between gap-4">
        <Link href="/" className="inline-flex items-center">
          <RoleLoopBrand size={26} />
        </Link>
        <ThemeToggle />
      </header>
      <main className="flex-1 flex items-center justify-center px-4 pb-12 pt-4">
        <ResetPasswordCard
          initialEmail={initialEmail}
          accountType={accountType}
          returnHref={returnHref}
          showBrandHeader={false}
        />
      </main>
    </div>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[var(--paper)]" aria-hidden="true" />
      }
    >
      <ResetPasswordInner />
    </Suspense>
  );
}
